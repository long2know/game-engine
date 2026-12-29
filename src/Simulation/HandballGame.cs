using System.Numerics;

namespace LockNine;

[Flags]
public enum HandballInput { Pass = 1, Shoot = 2, Jump = 4, Dribble = 8, Sprint = 16 }
public enum HandballPhase { Ready, Live, Goal, Whistle, Final }
public enum HandballBall { Held, Bounce, Pass, Shot, Loose, Net }
public enum HandballPose { Ready, Move, Guard, Carry, Dribble, Pass, Shoot, Jump, Steal, Block, Reach, Catch, Celebrate }
public enum HandballEvent { None, Steps, Time, DoubleDribble, Out, Steal, Interception, Block, Save, Wide }

public sealed class HandballPlayer(int id, int number)
{
    internal Vector2 Position, Velocity, Wish;
    internal int Recovery;
    public int Id { get; } = id;
    public int Number { get; } = number;
    public int Role => Id % 7;
    public bool Home => Id < 7;
    public bool Keeper => Role == 6;
    public float X => Position.X;
    public float Z => Position.Y;
    public float Vx => Velocity.X;
    public float Vz => Velocity.Y;
    public float Yaw { get; internal set; }
    public float Stride { get; internal set; }
    public HandballPose Pose { get; private set; }
    public int PoseTick { get; internal set; }
    public int Duration { get; private set; }
    internal bool Acting => PoseTick < Duration;
    internal bool Throwing => Acting && Pose is HandballPose.Pass or HandballPose.Shoot or HandballPose.Jump;
    public float Lift
    {
        get
        {
            if (Pose is not (HandballPose.Jump or HandballPose.Block)) return 0;
            float t = Math.Clamp((PoseTick / (float)Duration - .13f) / .74f, 0, 1);
            return 4 * t * (1 - t) * (Pose == HandballPose.Jump ? .68f : .53f);
        }
    }

    internal void Animate(HandballPose pose, int duration = 0)
    {
        if (Pose != pose || duration != 0) PoseTick = 0;
        Pose = pose;
        Duration = duration;
    }
}

public sealed partial class HandballGame
{
    private const int Hz = GameSession.TickRate, BounceTicks = 26;
    private const float Length = 40, HalfWidth = 10, Post = 1.5f, Radius = .1f;
    private readonly HandballPlayer[] players =
        new[] { 10, 8, 13, 7, 21, 18, 1, 9, 14, 6, 11, 17, 23, 16 }
            .Select((number, id) => new HandballPlayer(id, number)).ToArray();
    private int bounce, press, passes, elapsed, flight, thrower;
    private float distance;
    private Vector2 aim, queuedAim, destination;
    private HandballInput queued;
    private Vector3 launch, velocity;
    private Random random = null!;

    public IReadOnlyList<HandballPlayer> Players { get; }
    public HandballPhase Phase { get; private set; }
    public HandballBall Ball { get; private set; }
    public HandballEvent Event { get; private set; }
    public int EventTicks { get; private set; }
    public int Tick { get; private set; }
    public int PhaseTick { get; private set; }
    public int ClockTicks { get; private set; }
    public int HomeScore { get; private set; }
    public int AwayScore { get; private set; }
    public bool HomePossession { get; private set; }
    public int Owner { get; private set; }
    public int Target { get; private set; }
    public int Controlled { get; private set; }
    public int HeldTicks { get; private set; }
    public int Steps { get; private set; }
    public bool Dribbled { get; private set; }
    public int PressTicks => press;
    public Vector3 BallPosition { get; private set; }

    private int Attack => HomePossession ? 0 : 7;
    private int Defense => HomePossession ? 7 : 0;
    private int Direction => HomePossession ? 1 : -1;
    private Vector2 Ground => new(BallPosition.X, BallPosition.Z);
    private Vector2 Goal => At(Length, 0);
    private Vector2 At(float depth, float z) => new(Depth(depth), z);
    private float Depth(float x) => HomePossession ? x : Length - x;

    public HandballGame()
    {
        Players = Array.AsReadOnly(players);
        Reset();
    }

    private void Reset()
    {
        random = new(731);
        Tick = HomeScore = AwayScore = 0;
        ClockTicks = 180 * Hz;
        Lineup(true, true);
    }

    private void Enter(HandballPhase phase)
    {
        Phase = phase;
        PhaseTick = 0;
    }

    private void Report(HandballEvent reason)
    {
        Event = reason;
        EventTicks = Hz;
    }

    private void Whistle(HandballEvent reason)
    {
        Report(reason);
        Enter(HandballPhase.Whistle);
    }

    private void Lineup(bool home, bool opening)
    {
        HomePossession = home;
        Enter(opening ? HandballPhase.Ready : HandballPhase.Live);
        Ball = HandballBall.Held;
        Event = HandballEvent.None;
        EventTicks = passes = press = 0;
        queued = 0;
        foreach (var p in players)
        {
            bool attacking = p.Home == home;
            var slot = Formation(p.Role, attacking);
            if (p.Keeper) p.Position = At(attacking ? 1.15f : 38.85f, attacking ? 0 : -.34f);
            else if (opening) p.Position = At(slot.X, slot.Y);
            else
            {
                float x = attacking
                    ? p.Role switch { 0 => 20, 1 or 2 => 16, _ => 19.25f }
                    : 27 + MathF.Abs(slot.Y) * .4f;
                p.Position = At(x, attacking && p.Role == 0 ? 0 : slot.Y);
            }
            p.Yaw = p.Home ? 0 : MathF.PI;
            p.Velocity = default;
            p.Stride = p.Recovery = p.PoseTick = 0;
            p.Animate(attacking || p.Keeper ? HandballPose.Ready : HandballPose.Guard);
        }
        Acquire(players[Attack]);
        if (!home) Controlled = Nearest(0, Ground);
        foreach (var p in players)
            if (p.Id != Owner) Face(p, Ground);
    }

    private void FreeThrow()
    {
        var spot = InCourt(Owner >= 0 ? players[Owner].Position : Ground);
        var receiver = players[Nearest(Defense, spot)];
        receiver.Position = spot;
        foreach (var p in players)
        {
            if (p.Home == HomePossession && !p.Keeper)
            {
                var gap = p.Position - spot;
                if (gap.LengthSquared() < 9)
                    p.Position = InCourt(spot + (gap == default ? new Vector2(-Direction, 0) : Unit(gap)) * 3);
            }
            p.Velocity = default;
            p.Recovery = 0;
            p.Animate(HandballPose.Ready);
        }
        EventTicks = 0;
        Enter(HandballPhase.Live);
        Acquire(receiver);
    }

    public void Step(float x, float z, HandballInput input)
    {
        bool advance = input.HasFlag(HandballInput.Pass);
        if (Phase == HandballPhase.Final)
        {
            if (advance) Reset();
            return;
        }
        if (Phase is HandballPhase.Ready or HandballPhase.Whistle && !advance) return;
        Tick++;
        PhaseTick++;
        if (Phase != HandballPhase.Live)
        {
            if (Phase == HandballPhase.Ready) Enter(HandballPhase.Live);
            else if (Phase == HandballPhase.Whistle) FreeThrow();
            else if (advance)
            {
                if (ClockTicks == 0) Enter(HandballPhase.Final);
                else Lineup(!HomePossession, false);
            }
            else SettleGoal();
            return;
        }

        var stick = new Vector2(x, z);
        if (!float.IsFinite(stick.LengthSquared()) || stick.LengthSquared() < .01f) stick = default;
        else if (stick.LengthSquared() > 1) stick = Unit(stick);
        if (ClockTicks > 0) ClockTicks--;
        if (EventTicks > 0) EventTicks--;
        if (press > 0) press--;
        foreach (var p in players)
        {
            p.PoseTick++;
            if (p.Recovery > 0) p.Recovery--;
        }

        if (!HomePossession || Ball == HandballBall.Loose) Defend(input);
        var action = input & ~HandballInput.Sprint;
        if (Owner >= 0) Handle(players[Owner], action, stick);
        else if (HomePossession && Ball == HandballBall.Pass && action != 0)
            (queued, queuedAim) = (action, stick);
        if (Phase == HandballPhase.Live)
        {
            MovePlayers(stick, input.HasFlag(HandballInput.Sprint));
            if (Owner >= 0) Carry(players[Owner]);
            else Fly();
        }
        // A throw released before the horn still counts.
        if (ClockTicks == 0 && Ball != HandballBall.Shot && Phase != HandballPhase.Goal)
            Enter(HandballPhase.Final);
    }
}
