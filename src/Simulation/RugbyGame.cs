using System.Numerics;

namespace LockNine;

public enum RugbyPhase { Ready, Live, Touch, Try, Conversion, Result, Final }
public enum RugbyBall { Carry, Pass, Kickoff, Punt, Loose, Lineout, Ruck, Grounded, Conversion }
public enum RugbyPose { Ready, Run, Pass, Catch, Kick, Step, Tackle, Down, Bind, Dive, Cheer, ThrowIn, Jump }
public enum RugbyEvent { None, NoSupport, Break, Interception, Retained, Turnover }

public sealed class RugbyPlayer(int id)
{
    internal Vector2 Position, Velocity, Wish;
    internal int Action, Recovery;
    public int Id { get; } = id;
    public bool Home => Id < 7;
    public int Number => (Id % 7) switch { 0 => 7, 1 => 6, 2 => 1, 3 => 5, 4 => 2, 5 => 3, _ => 4 };
    public float X => Position.X;
    public float Z => Position.Y;
    public float Vx => Velocity.X;
    public float Vz => Velocity.Y;
    public float Yaw { get; internal set; }
    public float Stride { get; internal set; }
    public RugbyPose Pose { get; private set; }
    public int PoseTick { get; internal set; }
    public int Variant { get; internal set; }
    public int Cooldown => Recovery;

    internal void Animate(RugbyPose pose, int ticks = 0, int variant = 0)
    {
        if (Pose != pose || ticks > 0) PoseTick = 0;
        Pose = pose;
        Action = ticks;
        Variant = variant;
    }
}

public sealed partial class RugbyGame
{
    private const int Hz = GameSession.TickRate, Pass = 1, Engage = 2, Kick = 4, Skip = 8, Sprint = 16;
    private const float Length = 100, Width = 35, InGoal = 9, Post = 2.8f, Bar = 3, Radius = .115f;
    private readonly RugbyPlayer[] players = Enumerable.Range(0, 14).Select(i => new RugbyPlayer(i)).ToArray();
    private Random random = null!;
    private Vector2 ball, landing, velocity;
    private int aiChoice;

    public IReadOnlyList<RugbyPlayer> Players { get; }
    public RugbyPhase Phase { get; private set; }
    public RugbyBall Ball { get; private set; }
    public RugbyEvent Event { get; private set; }
    public int EventTicks { get; private set; }
    public int Tick { get; private set; }
    public int PhaseTick { get; private set; }
    public int BallTick { get; private set; }
    public int ClockTicks { get; private set; }
    public int HomeScore { get; private set; }
    public int AwayScore { get; private set; }
    public bool HomePossession { get; private set; }
    public bool Dropout { get; private set; }
    public int Controlled { get; private set; }
    public int Owner { get; private set; }
    public int LastTouch { get; private set; }
    public int Target { get; private set; }
    public float BallX => ball.X;
    public float BallY { get; private set; }
    public float BallZ => ball.Y;
    public float BallVx => velocity.X;
    public float BallVy { get; private set; }
    public float BallVz => velocity.Y;
    public float TargetX => landing.X;
    public float TargetZ => landing.Y;
    public int FlightTicks { get; private set; }
    public bool Made { get; private set; }
    public float Meter { get; private set; }
    public bool Locked { get; private set; }
    public float Window => Ball == RugbyBall.Ruck ? .35f : Phase == RugbyPhase.Conversion ? (Post - Radius) / aimRange : 0;

    private static int Direction(bool home) => home ? 1 : -1;
    private static float Depth(bool home, float x) => home ? x : Length - x;
    private static Vector2 At(bool home, float x, float z) => new(Depth(home, x), z);
    private static Vector2 Unit(Vector2 v) => v.LengthSquared() > .0001f ? Vector2.Normalize(v) : default;
    private static int Side(bool home) => home ? 0 : 7;

    public RugbyGame()
    {
        Players = Array.AsReadOnly(players);
        Reset();
    }

    private void Reset()
    {
        random = new(71);
        Tick = HomeScore = AwayScore = 0;
        ClockTicks = 180 * Hz;
        Kickoff(false);
    }

    private void Enter(RugbyPhase phase)
    {
        Phase = phase;
        PhaseTick = 0;
    }

    private void SetBall(RugbyBall state)
    {
        Ball = state;
        BallTick = 0;
        Target = -1;
        FlightTicks = 0;
        landing = velocity = default;
        BallVy = 0;
        Meter = 0;
        Locked = false;
    }

    private void Report(RugbyEvent what)
    {
        Event = what;
        EventTicks = what == RugbyEvent.None ? 0 : 64;
    }

    private void LineUp(bool home, RugbyPhase phase)
    {
        Enter(phase);
        Report(RugbyEvent.None);
        SetBall(RugbyBall.Carry);
        HomePossession = home;
        Made = false;
        offside = 0;
        foreach (var p in players)
        {
            p.Wish = p.Velocity = default;
            p.Stride = p.PoseTick = p.Recovery = 0;
            p.Yaw = p.Home ? 0 : MathF.PI;
            p.Animate(RugbyPose.Ready);
        }
    }

    private void Kickoff(bool home, bool dropout = false)
    {
        LineUp(home, RugbyPhase.Ready);
        Dropout = dropout;
        float mark = dropout ? 22 : 50;
        Owner = LastTouch = Side(home) + 3;
        Target = Side(!home) + 3;
        Controlled = home ? Owner : Target;
        foreach (var p in players)
        {
            int lane = p.Id % 7 - 3;
            p.Position = p.Home == home
                ? At(home, mark - (lane == 0 ? 0 : 1 + .55f * Math.Abs(lane)), lane * 7.7f)
                : At(home, mark + (dropout ? 25 : 21) + 1.25f * Math.Abs(lane), lane * 7.1f);
        }
        landing = players[Target].Position;
        Carry(players[Owner]);
    }

    private void Carry(RugbyPlayer p)
    {
        var nose = new Vector2(MathF.Cos(p.Yaw), MathF.Sin(p.Yaw));
        ball = p.Position + .32f * nose + .12f * new Vector2(-nose.Y, nose.X);
        velocity = p.Velocity;
        BallY = 1.19f;
    }

    private void Acquire(RugbyPlayer p)
    {
        bool airborne = Ball is RugbyBall.Kickoff or RugbyBall.Lineout;
        SetBall(RugbyBall.Carry);
        Owner = LastTouch = p.Id;
        HomePossession = p.Home;
        Controlled = p.Home ? Owner : Nearest(true, p.Position);
        offside = 0;
        aiChoice = random.Next(100);
        p.Animate(RugbyPose.Catch, 10, airborne ? 1 : 0);
        Carry(p);
    }

    // X/Z are world axes. Pass/switch, step/tackle/bind, punt and skip pass
    // are press edges. Only sprint is held across ticks.
    public void Step(float x, float z, int buttons)
    {
        bool advance = (buttons & Pass) != 0;
        if (Phase == RugbyPhase.Final)
        {
            if (advance) Reset();
            return;
        }
        if (Phase is RugbyPhase.Ready or RugbyPhase.Touch && !advance) return;
        Tick++;
        PhaseTick++;
        BallTick++;
        if (EventTicks > 0 && --EventTicks == 0) Report(RugbyEvent.None);
        foreach (var p in players)
        {
            p.PoseTick++;
            if (p.Action > 0) p.Action--;
            if (p.Recovery > 0) p.Recovery--;
        }
        switch (Phase)
        {
            case RugbyPhase.Ready:
                Enter(RugbyPhase.Live);
                Launch(RugbyBall.Kickoff, landing, Dropout ? 136 : 110, .28f, 1.51f, 5.8f, Target);
                return;
            case RugbyPhase.Touch:
                Enter(RugbyPhase.Live);
                Launch(RugbyBall.Lineout, landing, 48, 1.98f, 2.18f, 1.15f, Target);
                return;
            case RugbyPhase.Try:
            case RugbyPhase.Conversion:
            case RugbyPhase.Result:
                AfterTry(advance);
                return;
        }
        if (Ball == RugbyBall.Grounded)
        {
            FinishTry();
            return;
        }

        var stick = new Vector2(x, z);
        float size = stick.LengthSquared();
        if (!float.IsFinite(size) || size < .01f) stick = default;
        else if (size > 1) stick = Unit(stick);
        ClockTicks--;
        if (Ball == RugbyBall.Ruck) Contest((buttons & Engage) != 0);
        else
        {
            if (Ball == RugbyBall.Carry && HomePossession)
            {
                var carrier = players[Owner];
                if ((buttons & Kick) != 0) Punt(carrier, stick.Y);
                else if ((buttons & (Pass | Skip)) != 0)
                {
                    if (!Distribute(carrier, stick.Y, (buttons & Skip) != 0)) Report(RugbyEvent.NoSupport);
                }
                else if ((buttons & Engage) != 0) Sidestep(carrier, stick.Y);
            }
            else if (Ball is not (RugbyBall.Kickoff or RugbyBall.Lineout) &&
                     !(Ball == RugbyBall.Pass && HomePossession))
            {
                if (advance)
                {
                    int next = Nearest(true, ball + .22f * velocity, Controlled);
                    if (next >= 0) Controlled = next;
                }
                if (Owner >= 0)
                {
                    if ((buttons & Engage) != 0) Tackle(players[Controlled], players[Owner]);
                    Mesa(players[Owner]);
                }
            }

            MovePlayers(stick, (buttons & Sprint) != 0);
            if (Owner >= 0) Run(players[Owner]);
            else Fly();
        }
        if (ClockTicks == 0 && Ball != RugbyBall.Grounded) Enter(RugbyPhase.Final);
    }
}
