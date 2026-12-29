using System.Numerics;

namespace LockNine;

public enum HockeyPhase { Ready, Live, Goal, Final }
public enum HockeyPuck { Faceoff, Stick, Pass, Shot, Loose, Net }
public enum HockeyPose { Skate, Pass, Shoot, Check, Deke, Stop, Save, Celebrate }
public enum HockeyEvent { None, Draw, Check, Intercept, Block, Save, Post, Boards, OneTimer }

[Flags]
public enum HockeyInput { Pass = 1, Shoot = 2, Deke = 4, Stop = 8, Sprint = 16 }

public sealed class HockeyPlayer(int id, int number)
{
    internal Vector2 Position, Velocity, Wish;
    internal int ActionTicks;
    internal float Cut;
    public int Id { get; } = id;
    public int Number { get; } = number;
    public int Role => Id % 6;
    public bool Home => Id < 6;
    public bool Goalie => Role == 5;
    public float X => Position.X;
    public float Z => Position.Y;
    public float Vx => Velocity.X;
    public float Vz => Velocity.Y;
    public float Yaw { get; internal set; }
    public float Stride { get; internal set; }
    public int Recovery { get; internal set; }
    public HockeyPose Pose { get; private set; }
    public int PoseTick { get; internal set; }

    internal void Animate(HockeyPose pose, int ticks = 0)
    {
        Pose = pose;
        PoseTick = 0;
        ActionTicks = ticks;
    }
}

public sealed partial class HockeyGame
{
    public const int DrawTicks = 27;
    private const int Hz = GameSession.TickRate;
    private const float Length = 30, Width = 14, Corner = 7.5f, Line = 27, Post = 1.22f, Net = 1.12f;
    private const float Radius = .105f, Ice = .045f;
    private readonly HockeyPlayer[] players = new[] { 19, 11, 88, 4, 22, 30, 9, 71, 16, 5, 44, 35 }
        .Select((number, id) => new HockeyPlayer(id, number)).ToArray();
    private Vector2 puck, velocity, destination, queuedAim;
    private int touchTicks, lastTouch, queuedShot, glide, passes, shotDuration;
    private int drawSide;
    private float spacing;
    private Random random = null!;

    public IReadOnlyList<HockeyPlayer> Players { get; }
    public HockeyPhase Phase { get; private set; }
    public HockeyPuck Puck { get; private set; }
    public HockeyEvent Event { get; private set; }
    public int EventTicks { get; private set; }
    public int Tick { get; private set; }
    public int PhaseTick { get; private set; }
    public int ClockTicks { get; private set; }
    public int HomeScore { get; private set; }
    public int AwayScore { get; private set; }
    public bool HomePossession { get; private set; }
    public int Controlled { get; private set; }
    public int Owner { get; private set; }
    public int Target { get; private set; }
    public float PuckX => puck.X;
    public float PuckY { get; private set; }
    public float PuckZ => puck.Y;
    public float PuckVx => velocity.X;
    public float PuckVz => velocity.Y;

    public HockeyGame()
    {
        Players = Array.AsReadOnly(players);
        Reset();
    }

    private void Reset()
    {
        Tick = HomeScore = AwayScore = 0;
        ClockTicks = 180 * Hz;
        random = new Random(47);
        Lineup(HockeyPhase.Ready, true);
    }

    private void Lineup(HockeyPhase phase, bool home)
    {
        Phase = phase;
        Puck = HockeyPuck.Faceoff;
        HomePossession = home;
        Event = HockeyEvent.None;
        PhaseTick = EventTicks = Controlled = glide = queuedShot = passes = touchTicks = 0;
        Owner = Target = lastTouch = -1;
        puck = velocity = default;
        PuckY = phase == HockeyPhase.Ready ? Ice : 1.04f;
        drawSide = HomeScore + AwayScore == 0 || random.Next(2) == 0 ? 1 : -1;
        spacing = HomeScore + AwayScore == 0 ? 1 : .68f + .49f * random.NextSingle();
        foreach (var p in players)
        {
            int dir = p.Home ? 1 : -1;
            p.Position = p.Role switch
            {
                0 => new(-dir * 1.25f, 0),
                1 or 2 => new(-dir * 1.85f, p.Role == 1 ? -5.7f : 5.7f),
                3 or 4 => new(-dir * 8.55f, p.Role == 3 ? -3.8f : 3.8f),
                _ => new(-dir * (Line - .86f), 0)
            };
            p.Stride = p.Cut = p.Recovery = 0;
            p.Velocity = p.Wish = default;
            p.Yaw = MathF.Atan2(-p.Z * .035f, dir);
            p.Animate(HockeyPose.Skate);
        }
    }

    private void Faceoff(HockeyInput input)
    {
        // The side that conceded has the advantage unless Harbor times the draw.
        if (PhaseTick >= 12 && input.HasFlag(HockeyInput.Shoot))
        {
            HomePossession = true;
            players[0].Velocity = new(1.8f, 0);
        }
        float drop = PhaseTick * PhaseTick / (float)(DrawTicks * DrawTicks);
        PuckY = Ice + .995f * (1 - drop);
        foreach (var p in players)
        {
            p.PoseTick++;
            if (p.Role == 0) p.Position.X = (p.Home ? -1 : 1) * (1.25f - .21f * drop);
        }
        if (PhaseTick < DrawTicks) return;
        var loser = players[HomePossession ? 6 : 0];
        loser.Recovery = 52;
        loser.Velocity = new(0, drawSide * (HomePossession ? -3.6f : 3.6f));
        Acquire(players[HomePossession ? 0 : 6]);
        Report(HockeyEvent.Draw);
    }

    private void Report(HockeyEvent what)
    {
        Event = what;
        EventTicks = 45;
    }

    private void Acquire(HockeyPlayer p)
    {
        if (p.Home != HomePossession) passes = 0;
        HomePossession = p.Home;
        Puck = HockeyPuck.Stick;
        Owner = lastTouch = p.Id;
        Target = -1;
        touchTicks = queuedShot = 0;
        velocity = p.Velocity;
        PuckY = Ice;
        if (p.Home) Controlled = p.Id;
        else if (Vector2.DistanceSquared(players[Controlled].Position, puck) > 144)
            Controlled = Nearest(true, puck);
    }

    public void Step(float x, float z, HockeyInput input)
    {
        bool pass = input.HasFlag(HockeyInput.Pass), shoot = input.HasFlag(HockeyInput.Shoot);
        if (Phase == HockeyPhase.Final)
        {
            if (pass) Reset();
            return;
        }
        if (Phase != HockeyPhase.Live)
        {
            if (!pass && Phase == HockeyPhase.Goal && PhaseTick < 90)
            {
                Tick++;
                PhaseTick++;
                foreach (var p in players) p.PoseTick++;
            }
            if (!pass) return;
            if (ClockTicks == 0) Phase = HockeyPhase.Final;
            else
            {
                Tick++;
                Lineup(HockeyPhase.Live, Phase == HockeyPhase.Ready || !HomePossession);
            }
            return;
        }

        Tick++;
        PhaseTick++;
        if (Puck == HockeyPuck.Faceoff)
        {
            Faceoff(input);
            return;
        }
        ClockTicks--;
        touchTicks++;
        if (EventTicks > 0) EventTicks--;
        if (queuedShot > 0) queuedShot--;
        if (glide > 0) glide--;
        foreach (var p in players)
        {
            p.PoseTick++;
            if (p.Recovery > 0) p.Recovery--;
            if (p.ActionTicks > 0 && --p.ActionTicks == 0) p.Animate(HockeyPose.Skate);
        }

        var stick = new Vector2(x, z);
        float length = stick.LengthSquared();
        if (!float.IsFinite(length) || length < .01f) stick = default;
        else if (length > 1) stick = Unit(stick);
        if (HomePossession && Owner >= 0)
        {
            var carrier = players[Owner];
            if (shoot) Shoot(carrier, stick);
            else if (pass) PassTo(carrier, Receiver(carrier, stick));
            else if (input.HasFlag(HockeyInput.Deke) && carrier.Recovery == 0)
                Deke(carrier, stick);
        }
        else if (HomePossession && Target >= 0)
        {
            if (shoot)
            {
                queuedShot = 27;
                queuedAim = stick;
            }
        }
        else
        {
            if (pass) Controlled = Nearest(true, puck + velocity * .16f, Controlled);
            if (shoot) Check(players[Controlled]);
            if (Owner >= 0) MesaDecision(players[Owner]);
        }
        if (input.HasFlag(HockeyInput.Stop) && players[Controlled].ActionTicks == 0)
            players[Controlled].Animate(HockeyPose.Stop, 16);
        MovePlayers(stick, input.HasFlag(HockeyInput.Sprint));
        if (Owner < 0) SlidePuck();
        else Carry(players[Owner]);

        if (ClockTicks == 0 && Phase == HockeyPhase.Live) Phase = HockeyPhase.Final;
    }
}
