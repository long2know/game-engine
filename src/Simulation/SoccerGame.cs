using System.Numerics;

namespace LockNine;

public enum SoccerPhase { Ready, Live, Goal, Final }
public enum SoccerRestart { None, Kickoff, ThrowIn, GoalKick, Corner, FreeKick, Offside, Penalty }
public enum SoccerRole { GK, CB, FB, DM, CM, AM, WG, ST }
public enum SoccerPose { Idle, Move, Dribble, Kick, Tackle, Slide, Dive, Save, Fall, Throw, Header, Celebrate }

public sealed class SoccerPlayer
{
    internal Vector2 Position, Velocity, Wish;
    internal int ActionTicks, Cooldown;
    internal SoccerPlayer(int id) => Id = id;
    public int Id { get; }
    public bool Home => Id < 11;
    public int Number { get; internal set; }
    public SoccerRole Role { get; internal set; }
    public SoccerPose Pose { get; internal set; }
    public int PoseTick { get; internal set; }
    public float X => Position.X;
    public float Z => Position.Y;
    public float Vx => Velocity.X;
    public float Vz => Velocity.Y;
    public float Yaw { get; internal set; }
    public float Stride { get; internal set; }

    internal void Animate(SoccerPose pose, int ticks = 0)
    {
        if (Pose != pose || ticks != 0) PoseTick = 0;
        Pose = pose;
        ActionTicks = ticks;
    }
}

public sealed partial class SoccerGame
{
    private const int Hz = GameSession.TickRate, Pass = 1, Shoot = 2, Through = 4, Cross = 8, Sprint = 16;
    private const float Length = 105, HalfWidth = 34, Post = 3.66f, Bar = 2.44f, Radius = .11f;
    private readonly SoccerPlayer[] players = Enumerable.Range(0, 22).Select(id => new SoccerPlayer(id)).ToArray();
    private Vector2 ball, velocity, landing;
    private int touchTick, offsideMask, queuedKick, queueTicks;
    private Vector2 queuedAim;
    private bool inHands;
    private Random random = null!;

    public IReadOnlyList<SoccerPlayer> Players { get; }
    public SoccerPhase Phase { get; private set; }
    public SoccerRestart Restart { get; private set; }
    public bool RestartHome { get; private set; }
    // Last team in possession during flight; scoring side during a goal.
    public bool HomePossession { get; private set; }
    public int Tick { get; private set; }
    public int PhaseTick { get; private set; }
    public int ClockTicks { get; private set; }
    public int HomeScore { get; private set; }
    public int AwayScore { get; private set; }
    public int Controlled { get; private set; }
    public int Owner { get; private set; }
    public int LastTouch { get; private set; }
    public int TargetId { get; private set; }
    public bool Shot { get; private set; }
    public float BallX => ball.X;
    public float BallY { get; private set; }
    public float BallZ => ball.Y;
    public float BallVx => velocity.X;
    public float BallVy { get; private set; }
    public float BallVz => velocity.Y;

    public SoccerGame()
    {
        Players = Array.AsReadOnly(players);
        foreach (var p in players)
            (p.Role, p.Number, _, _) = Formation(p);
        Reset();
    }

    private static float Depth(bool home, float x) => home ? x : Length - x;
    private static Vector2 At(bool home, float depth, float z) => new(Depth(home, depth), z);
    private static int Direction(bool home) => home ? 1 : -1;
    private static Vector2 Unit(Vector2 v) => v.LengthSquared() > .0001f ? Vector2.Normalize(v) : default;
    private static Vector2 InField(Vector2 v, float margin = .15f) =>
        Vector2.Clamp(v, new(margin, margin - HalfWidth), new(Length - margin, HalfWidth - margin));
    private static bool InBox(bool home, Vector2 v) => Depth(home, v.X) <= 16.5f && MathF.Abs(v.Y) <= 20.16f;

    private void Reset()
    {
        random = new(21);
        Tick = HomeScore = AwayScore = 0;
        ClockTicks = 180 * Hz;
        Kickoff(true);
    }

    private void Enter(SoccerPhase phase)
    {
        Phase = phase;
        PhaseTick = 0;
        Restart = SoccerRestart.None;
    }

    // World-space X/Z. Pass/switch (1), shoot/tackle (2), through/slide (4)
    // and cross (8) are press edges; sprint (16) is held.
    public void Step(float moveX, float moveZ, int buttons)
    {
        int action = buttons & (Pass | Shoot | Through | Cross);
        if (Phase == SoccerPhase.Final)
        {
            if ((action & Pass) != 0) Reset();
            return;
        }
        Tick++;
        PhaseTick++;
        foreach (var p in players)
        {
            p.PoseTick++;
            if (p.ActionTicks > 0) p.ActionTicks--;
            if (p.Cooldown > 0) p.Cooldown--;
        }
        var stick = new Vector2(moveX, moveZ);
        float size = stick.LengthSquared();
        if (!float.IsFinite(size) || size < .01f) stick = default;
        else if (size > 1) stick = Unit(stick);

        if (Phase == SoccerPhase.Goal)
        {
            if ((action & Pass) != 0)
            {
                if (ClockTicks == 0) Enter(SoccerPhase.Final);
                else Kickoff(!HomePossession);
            }
            return;
        }
        if (Phase == SoccerPhase.Ready)
        {
            TakeRestart(action, stick);
            return;
        }

        if (ClockTicks > 0) ClockTicks--;
        touchTick++;
        if (queueTicks > 0 && --queueTicks == 0) queuedKick = 0;
        if (HomePossession && (Owner >= 0 || TargetId >= 0))
        {
            if (action != 0)
            {
                if (Owner >= 0) Kick(action, stick);
                else
                {
                    // A brief first-touch window also lets the receiver head a cross.
                    queuedKick = action;
                    queuedAim = stick;
                    queueTicks = 20;
                }
            }
            else if (inHands && touchTick >= 4 * Hz) Kick(Pass, default);
        }
        else
        {
            if ((action & Pass) != 0) Controlled = Nearest(true, ball + velocity * .25f, Controlled);
            if ((action & (Shoot | Through)) != 0)
                Challenge(players[Controlled], stick, (action & Through) != 0);
            if (Owner >= 0) MesaDecision(players[Owner]);
        }

        MovePlayers(stick, (buttons & Sprint) != 0);
        if (Owner < 0) Fly();
        else Dribble(players[Owner]);
        // Play out a shot already in the air at the whistle.
        if (ClockTicks == 0 && Phase != SoccerPhase.Goal && !Shot) Enter(SoccerPhase.Final);
    }

    private void Acquire(SoccerPlayer p, bool catchBall = false)
    {
        bool turnover = HomePossession != p.Home;
        Owner = LastTouch = p.Id;
        HomePossession = p.Home;
        TargetId = -1;
        Shot = false;
        inHands = catchBall;
        touchTick = offsideMask = queuedKick = 0;
        if (p.Home) Controlled = p.Id;
        else if (turnover || Vector2.DistanceSquared(players[Controlled].Position, ball) > 225)
            Controlled = Nearest(true, ball);
        if (catchBall)
        {
            p.Animate(SoccerPose.Save, 24);
            p.Velocity = default;
        }
        else if (p.ActionTicks == 0) p.Animate(SoccerPose.Dribble);
        BallY = catchBall ? 1.1f : Radius;
        BallVy = 0;
        velocity = p.Velocity;
    }
}
