using System.Numerics;

namespace LockNine;

public enum BasketballPhase { Ready, Live, Basket, Whistle, Final }
public enum BasketballBall { Handle, Pass, Shot, Loose, Net }
public enum BasketballPose { Ready, Move, Dribble, Gather, Shoot, Layup, Dunk, Pass, Guard, Steal, Contest, Rebound, Celebrate, Runner }
public enum BasketballEvent { None, Early, Late, Clean, Contested, Layup, Dunk, Block, Rebound, Steal, Out, ShotClock, Backcourt, Runner }
public enum BasketballFinish { None, Runner, Layup, Dunk }

[Flags]
public enum BasketballInput { Pass = 1, Shoot = 2, Cross = 4, Hold = 8, Sprint = 16, Screen = 32, Cancel = 64 }

public sealed class BasketballPlayer(int id, int number)
{
    internal Vector2 Position, Velocity, Wish;
    internal int Recovery, ActionTicks;
    public int Id { get; } = id;
    public int Number { get; } = number;
    public bool Home => Id < 5;
    public int Role => Id % 5;
    public float X => Position.X;
    public float Z => Position.Y;
    public float Vx => Velocity.X;
    public float Vz => Velocity.Y;
    public float Yaw { get; internal set; }
    public float Stride { get; internal set; }
    public BasketballPose Pose { get; private set; }
    public int PoseTick { get; internal set; }

    internal void Animate(BasketballPose pose, int ticks = 0)
    {
        if (Pose != pose || ticks != 0) PoseTick = 0;
        Pose = pose;
        ActionTicks = ticks;
    }
}

public sealed partial class BasketballGame
{
    private const int Hz = GameSession.TickRate;
    private const float Length = 28, HalfWidth = 7.5f, Hoop = 1.575f, Rim = 3.05f, Radius = .12f;
    public const int ReleaseTick = 36;
    private readonly BasketballPlayer[] players =
        new[] { 3, 11, 22, 34, 55, 4, 12, 21, 32, 44 }.Select((n, id) => new BasketballPlayer(id, n)).ToArray();
    private int held, elapsed, flight, hand, cut, cpuRelease, passes, screen;
    private bool frontcourt, rimHit, sprinting;
    private Vector2 inbound, launch, destination, screenAt;
    private Vector3 velocity;
    private float height, endHeight, loft;
    private Random random = null!;

    public IReadOnlyList<BasketballPlayer> Players { get; }
    public BasketballPhase Phase { get; private set; }
    public BasketballBall Ball { get; private set; }
    public BasketballEvent Event { get; private set; }
    public int EventTicks { get; private set; }
    public int Tick { get; private set; }
    public int PhaseTick { get; private set; }
    public int ClockTicks { get; private set; }
    public int ShotTicks { get; private set; }
    public int HomeScore { get; private set; }
    public int AwayScore { get; private set; }
    public bool HomePossession { get; private set; }
    public int Owner { get; private set; }
    public int Target { get; private set; }
    public int Controlled { get; private set; }
    public int Charge { get; private set; }
    public int Points { get; private set; }
    public int ScreenTicks => screen;
    public Vector3 BallPosition { get; private set; }
    private int Offense => HomePossession ? 0 : 5;
    private int Defense => HomePossession ? 5 : 0;
    private int Direction => HomePossession ? 1 : -1;
    private Vector2 Goal => At(Length - Hoop, 0);
    private Vector2 Ground => new(BallPosition.X, BallPosition.Z);
    private Vector2 At(float x, float z) => new(HomePossession ? x : Length - x, z);
    private float Depth(float x) => HomePossession ? x : Length - x;

    public BasketballGame()
    {
        Players = Array.AsReadOnly(players);
        Reset();
    }

    private void Reset()
    {
        random = new(42);
        Tick = HomeScore = AwayScore = 0;
        ClockTicks = 180 * Hz;
        Lineup(true, BasketballPhase.Ready);
    }

    private void Enter(BasketballPhase phase)
    {
        Phase = phase;
        PhaseTick = 0;
    }

    private void Lineup(bool home, BasketballPhase phase)
    {
        EndFinish();
        Enter(phase);
        HomePossession = home;
        frontcourt = phase == BasketballPhase.Ready;
        rimHit = false;
        Points = passes = screen = EventTicks = 0;
        Event = BasketballEvent.None;
        ShotTicks = 24 * Hz;
        for (int slot = 0; slot < 5; slot++)
        {
            var attacker = players[Offense + slot];
            var defender = players[Defense + slot];
            attacker.Position = frontcourt ? Spacing(slot, 18.5f) : At(4 + 2.25f * slot, slot switch
            {
                0 => 1, 1 => -4, 2 => 5, 3 => -1, _ => 0
            });
            defender.Position = frontcourt ? Vector2.Lerp(attacker.Position, Goal, .25f) :
                At(11 + 1.7f * slot, attacker.Z * .8f);
        }
        foreach (var p in players)
        {
            p.Stride = p.Recovery = p.PoseTick = 0;
            p.Velocity = default;
            p.Yaw = p.Home ? 0 : MathF.PI;
            p.Animate(p.Home == home ? BasketballPose.Ready : BasketballPose.Guard);
        }
        if (frontcourt) Possess(players[Offense]);
        else
        {
            // Bring the ball back from the baseline or nearest sideline after a dead ball.
            var passer = players[Offense + 4];
            passer.Position = inbound;
            var guard = players[Offense];
            guard.Position = At(Math.Clamp(Depth(inbound.X) + 3, 3, 23), inbound.Y * .56f);
            Possess(passer);
            PassTo(guard);
        }
    }

    private void Report(BasketballEvent what)
    {
        Event = what;
        EventTicks = Hz;
    }

    private void Whistle(BasketballEvent reason)
    {
        EndFinish();
        Report(reason);
        Charge = 0;
        inbound = reason == BasketballEvent.Out && (Ground.X < 1 || Ground.X > Length - 1)
            ? new(Ground.X < 1 ? -.28f : Length + .28f, Math.Clamp(Ground.Y, -7, 7))
            : new(Math.Clamp(Ground.X, 1, Length - 1), MathF.CopySign(HalfWidth + .3f, Ground.Y));
        Enter(BasketballPhase.Whistle);
    }

    public void Step(float x, float z, BasketballInput input)
    {
        bool pass = input.HasFlag(BasketballInput.Pass);
        if (Phase == BasketballPhase.Final)
        {
            if (pass) Reset();
            return;
        }
        if ((Phase == BasketballPhase.Ready || Phase == BasketballPhase.Whistle) && !pass) return;
        Tick++;
        PhaseTick++;
        if (Phase != BasketballPhase.Live)
        {
            if (Phase == BasketballPhase.Basket)
            {
                DropThrough();
                foreach (var player in players) player.PoseTick++;
                if (Finisher >= 0) MoveFinish(players[Finisher]);
            }
            if (!pass) return;
            if (Phase == BasketballPhase.Ready)
            {
                Enter(BasketballPhase.Live);
                if (input.HasFlag(BasketballInput.Shoot)) Handle(players[Owner], default, input & ~BasketballInput.Pass);
            }
            else Lineup(!HomePossession, BasketballPhase.Live);
            return;
        }

        var stick = new Vector2(x, z);
        if (!float.IsFinite(stick.LengthSquared()) || stick.LengthSquared() < .01f) stick = default;
        else stick /= MathF.Max(1, stick.Length());
        sprinting = input.HasFlag(BasketballInput.Sprint);
        if (EventTicks > 0) EventTicks--;
        if (cut > 0) cut--;
        if (screen > 0) screen--;
        foreach (var p in players)
        {
            p.PoseTick++;
            if (p.ActionTicks > 0) p.ActionTicks--;
            if (p.Recovery > 0) p.Recovery--;
        }

        if (ClockTicks > 0) ClockTicks--;
        if (ShotTicks > 0) ShotTicks--;
        if (!HomePossession || Ball is BasketballBall.Shot or BasketballBall.Loose) Defend(stick, input);
        Preview = BasketballFinish.None;
        if (Owner >= 0 && Owner != Finisher) Handle(players[Owner], stick, input);
        MovePlayers(stick);
        if (Phase == BasketballPhase.Live)
        {
            if (Owner >= 0 && Owner == Finisher) CarryFinish(players[Owner]);
            else if (Owner >= 0)
            {
                Dribble(players[Owner]);
                if (Owner >= 0 && HomePossession && Charge == 0 && Phase == BasketballPhase.Live)
                    Preview = ChooseFinish(players[Owner], stick, sprinting);
            }
            else Fly();
        }

        // A released shot can still score after either buzzer.
        if (ClockTicks == 0 && Ball != BasketballBall.Shot)
        {
            EndFinish();
            Enter(BasketballPhase.Final);
        }
        else if (Phase == BasketballPhase.Live && ShotTicks == 0 && Ball != BasketballBall.Shot)
            Whistle(BasketballEvent.ShotClock);
    }
}
