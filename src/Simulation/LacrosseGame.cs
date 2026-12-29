using System.Numerics;

namespace LockNine;

public enum LacrossePhase { Ready, Live, Goal, Out, Final }
public enum LacrosseBall { Draw, Carry, Pass, Shot, Loose, Net }
public enum LacrosseRole { Keeper, Defense, Midfield, Attack }
public enum LacrossePose { Ready, Faceoff, Run, Cradle, Protect, Dodge, Pass, Shoot, Check, Scoop, Receive, Save, Celebrate }
public enum LacrosseEvent { None, Draw, Check, Pickup, Intercept, Save, Pipe, Back, Backup, Out, Protected }

public sealed class LacrossePlayer(int id, int number)
{
    internal Vector2 Position, Velocity;
    internal int Acting, Pressure;
    public int Cooldown { get; internal set; }
    internal int Slot => Id % 10;
    public int Hand => Slot is 2 or 4 or 7 ? -1 : 1;
    public int Id { get; } = id;
    public int Number { get; } = number;
    public bool Home => Id < 10;
    public LacrosseRole Role => Slot switch
    {
        0 => LacrosseRole.Keeper, <= 3 => LacrosseRole.Defense, <= 6 => LacrosseRole.Midfield, _ => LacrosseRole.Attack
    };
    public float X => Position.X;
    public float Z => Position.Y;
    public float Vx => Velocity.X;
    public float Vz => Velocity.Y;
    public float Yaw { get; internal set; }
    public float Stride { get; internal set; }
    public LacrossePose Pose { get; private set; }
    public int PoseTick { get; internal set; }

    internal void Animate(LacrossePose pose, int ticks = 0)
    {
        if (Pose != pose || ticks > 0) PoseTick = 0;
        Pose = pose;
        Acting = ticks;
    }
}

public sealed partial class LacrosseGame
{
    private const int Hz = GameSession.TickRate, Pass = 1, Shoot = 2, Dodge = 4, Protect = 8, Sprint = 16;
    private const float Yard = .9144f, Length = 110 * Yard, Mid = Length / 2, Width = 30 * Yard;
    private const float Line = 15 * Yard, Crease = 3 * Yard, Post = Yard, Bar = 2 * Yard, Net = 2.1f;
    private const float Radius = .036f, Dt = 1f / Hz;
    private readonly LacrossePlayer[] players = new[] { 1, 24, 44, 32, 12, 8, 19, 5, 11, 7, 30, 3, 57, 22, 17, 10, 4, 28, 6, 9 }
        .Select((number, id) => new LacrossePlayer(id, number)).ToArray();
    private Vector2 aim, landing;
    private int held, flight, travel, relay;
    public IReadOnlyList<LacrossePlayer> Players { get; }
    public int Tick { get; private set; }
    public int PhaseTick { get; private set; }
    public int ClockTicks { get; private set; }
    public int HomeScore { get; private set; }
    public int AwayScore { get; private set; }
    public LacrossePhase Phase { get; private set; }
    public LacrosseBall Ball { get; private set; }
    public LacrosseEvent Event { get; private set; }
    public int EventTicks { get; private set; }
    public Vector3 BallPosition { get; private set; }
    public Vector3 BallVelocity { get; private set; }
    public bool HomePossession { get; private set; }
    public int Owner { get; private set; }
    public int Controlled { get; private set; }
    public int Target { get; private set; }
    public int LastTouch { get; private set; }
    public int DrawSide => (HomeScore + AwayScore) % 2 == 0 ? -1 : 1;
    private Vector2 Ground => new(BallPosition.X, BallPosition.Z);

    public LacrosseGame()
    {
        Players = Array.AsReadOnly(players);
        Reset();
    }

    private static float Depth(bool home, float x) => home ? x : Length - x;
    private static int Sign(bool home) => home ? 1 : -1;
    private static Vector2 At(bool home, float depth, float z) => new(Depth(home, depth), z);
    private static Vector2 Unit(Vector2 v) => v.LengthSquared() < .0001f ? default : Vector2.Normalize(v);
    private static Vector2 Forward(float yaw) => new(MathF.Cos(yaw), MathF.Sin(yaw));

    private void Reset()
    {
        Tick = HomeScore = AwayScore = 0;
        ClockTicks = 180 * Hz;
        Faceoff();
    }

    private void Enter(LacrossePhase phase)
    {
        Phase = phase;
        PhaseTick = 0;
    }

    private void Report(LacrosseEvent what)
    {
        Event = what;
        EventTicks = Hz;
    }

    private void Faceoff()
    {
        Enter(LacrossePhase.Ready);
        Ball = LacrosseBall.Draw;
        BallPosition = new(Mid, Radius, 0);
        BallVelocity = default;
        aim = default;
        Owner = LastTouch = Target = -1;
        Controlled = 6;
        HomePossession = true;
        Event = LacrosseEvent.None;
        held = flight = travel = EventTicks = relay = 0;
        foreach (var p in players)
        {
            int dir = Sign(p.Home);
            p.Position = p.Slot switch
            {
                0 => At(p.Home, Line + .7f, 0),
                <= 3 => At(p.Home, p.Slot == 2 ? 22 : 25, (p.Slot - 2) * 8),
                4 or 5 => At(p.Home, Mid - 1.6f, (p.Slot == 4 ? -1 : 1) * 20.4f * Yard),
                6 => At(p.Home, Mid - .97f, -.2f * dir),
                _ => At(p.Home, Length - 31, p.Slot == 9 ? 0 : p.Slot == 7 ? -10 : 10),
            };
            p.Yaw = p.Slot == 6 ? (p.Home ? 0 : MathF.PI) : MathF.Atan2(-p.Z, Mid - p.X);
            p.Velocity = default;
            p.Stride = p.PoseTick = p.Cooldown = p.Pressure = 0;
            p.Animate(p.Slot == 6 ? LacrossePose.Faceoff : LacrossePose.Ready);
        }
    }

    private void Draw(Vector2 stick)
    {
        if (PhaseTick <= 7 && stick.LengthSquared() > .04f) aim = stick;
        if (PhaseTick == 8)
        {
            HomePossession = MathF.Abs(aim.Y) > .35f ? aim.Y * DrawSide > 0 : DrawSide < 0;
            LastTouch = HomePossession ? 6 : 16;
            BallVelocity = new(-Sign(HomePossession) * 4, 1.2f, DrawSide * 3.1f);
        }
        if (PhaseTick >= 8)
        {
            BallPosition += BallVelocity * Dt;
            BallVelocity -= Vector3.UnitY * (9.81f * Dt);
        }
        if (PhaseTick >= 18)
        {
            var winner = players[LastTouch];
            var opponent = players[HomePossession ? 16 : 6];
            winner.Velocity = new(Sign(HomePossession) * 1.9f, DrawSide * 3.4f);
            opponent.Velocity = new(-Sign(HomePossession), -DrawSide * 4.1f);
            opponent.Cooldown = Hz;
            Acquire(winner, LacrossePose.Scoop);
            Report(LacrosseEvent.Draw);
        }
    }

    // Buttons 1–8 are press edges. Movement and aim are in world X/Z.
    public void Step(float x, float z, int buttons)
    {
        bool pass = (buttons & Pass) != 0;
        if (Phase == LacrossePhase.Final)
        {
            if (pass) Reset();
            return;
        }
        if (Phase == LacrossePhase.Goal)
        {
            if (pass)
            {
                if (ClockTicks == 0) Enter(LacrossePhase.Final);
                else Faceoff();
                return;
            }
            PhaseTick++;
            foreach (var p in players) p.PoseTick++;
            return;
        }
        if (Phase != LacrossePhase.Live)
        {
            if (!pass) return;
            Enter(LacrossePhase.Live);
            buttons &= ~Pass;
            pass = false;
        }

        var stick = new Vector2(x, z);
        float length = stick.LengthSquared();
        if (!float.IsFinite(length) || length < .01f) stick = default;
        else if (length > 1) stick = Unit(stick);
        Tick++;
        PhaseTick++;
        if (ClockTicks > 0) ClockTicks--;
        if (EventTicks > 0 && --EventTicks == 0) Event = LacrosseEvent.None;
        foreach (var p in players)
        {
            p.PoseTick++;
            if (p.Acting > 0) p.Acting--;
            if (p.Cooldown > 0) p.Cooldown--;
        }
        if (Ball == LacrosseBall.Draw) Draw(stick);
        else
        {
            if (Owner >= 0) held++;
            if (HomePossession && Ball == LacrosseBall.Pass && (buttons & (Pass | Shoot)) != 0)
            {
                relay = buttons;
                aim = stick;
            }
            else if (!HomePossession || Ball == LacrosseBall.Loose)
            {
                if (pass) Controlled = Closest(true, Ground, Controlled);
                if ((buttons & Shoot) != 0 && Owner >= 0) Check(players[Controlled]);
            }
            if (Owner >= 0)
            {
                var p = players[Owner];
                if (p.Pose is not (LacrossePose.Shoot or LacrossePose.Pass))
                {
                    if (p.Home) Handle(p, buttons, stick);
                    else Opponent(p);
                }
            }
            MovePlayers(stick, (buttons & Sprint) != 0);
            if (Owner >= 0)
            {
                var p = players[Owner];
                Carry(p);
                if (p.Pose == LacrossePose.Pass && p.PoseTick == 5 ||
                    p.Pose == LacrossePose.Shoot && p.PoseTick == 8) Release(p);
            }
            else Fly();
        }
        if (ClockTicks == 0 && Ball != LacrosseBall.Shot && Phase != LacrossePhase.Goal)
            Enter(LacrossePhase.Final);
    }

    private void Handle(LacrossePlayer p, int buttons, Vector2 stick)
    {
        bool keeper = p.Role == LacrosseRole.Keeper;
        if ((buttons & Pass) != 0 || keeper && ((buttons & Shoot) != 0 || held > 2 * Hz))
            WindUp(p, false, stick);
        else if (!keeper && (buttons & Shoot) != 0) WindUp(p, true, stick);
        else if (!keeper && p.Cooldown == 0 && (buttons & (Dodge | Protect)) != 0)
        {
            bool dodge = (buttons & Dodge) != 0;
            p.Animate(dodge ? LacrossePose.Dodge : LacrossePose.Protect, dodge ? 24 : 48);
            p.Cooldown = 84;
            if (dodge) p.Velocity = (stick == default ? Forward(p.Yaw) : Unit(stick)) * 9.8f;
        }
    }

    private void Acquire(LacrossePlayer p, LacrossePose pose)
    {
        bool turnover = p.Home != HomePossession;
        int quickStick = p.Home && Target == p.Id ? relay : 0;
        relay = 0;
        HomePossession = p.Home;
        Ball = LacrosseBall.Carry;
        LastTouch = Owner = p.Id;
        Target = -1;
        held = 0;
        if (p.Home) Controlled = p.Id;
        else if (turnover || Vector2.DistanceSquared(players[Controlled].Position, p.Position) > 144)
            Controlled = Closest(true, p.Position);
        p.Animate(pose, pose == LacrossePose.Save ? 24 : 12);
        Carry(p);
        if (quickStick != 0) Handle(p, quickStick, aim);
    }

    private void Carry(LacrossePlayer p)
    {
        var forward = Forward(p.Yaw);
        var side = new Vector2(-forward.Y, forward.X) * p.Hand;
        float wave = MathF.Sin(Tick * .18f + p.Id);
        var point = p.Position + forward * .5f + side * (.52f + .09f * wave);
        float y = 1.68f + .06f * wave;
        if (p.Pose == LacrossePose.Scoop)
        {
            float t = Math.Clamp(p.PoseTick / 11f, 0, 1);
            point = Vector2.Lerp(p.Position + forward * .93f, point, t);
            y = float.Lerp(.09f, y, t);
        }
        BallPosition = new(point.X, y, point.Y);
        BallVelocity = new(p.Vx, 0, p.Vz);
    }
}
