using System.Numerics;

namespace LockNine;

public enum VolleyballPhase { Ready, Live, Point, Final }
public enum VolleyballBall { Held, Toss, Serve, Pass, Set, Spike, Roll, Block }
public enum VolleyballCue { Watch, Serve, Pass, Set, Spike, Block, Dig }
public enum VolleyballEvent { None, Early, Perfect, Reach, Assist, Stuff, Ace, Kill, In, Out, Net, Down }

[Flags]
public enum VolleyballInput { Pass = 1, Spike = 2, Set = 4, Block = 8, Sprint = 16 }

public sealed partial class VolleyballGame
{
    private const int Hz = GameSession.TickRate, TossTicks = 42;
    private const float HalfLength = 8, HalfWidth = 4, Radius = .108f, Net = 2.43f, Gravity = 9.81f;
    public const int WinningScore = 7, Window = 24;
    private readonly VolleyballPlayer[] players = [new(0), new(1), new(2), new(3)];
    private Random random = null!;
    private int elapsed, arrival, blockAt, homeServer, awayServer, front, blocker, lead, readDelay, exchanges;
    private Vector3 origin, velocity;
    private Vector2 approach, wall, aim;
    private VolleyballInput queued;
    private float quality;
    private bool cpuBlock, sailingLong, tip;

    public IReadOnlyList<VolleyballPlayer> Players { get; }
    public VolleyballPhase Phase { get; private set; }
    public VolleyballBall Ball { get; private set; }
    public VolleyballEvent Event { get; private set; }
    public int EventTicks { get; private set; }
    public int Tick { get; private set; }
    public int PhaseTick { get; private set; }
    public int HomeScore { get; private set; }
    public int AwayScore { get; private set; }
    public int Server { get; private set; }
    public int Target { get; private set; }
    public int LastTouch { get; private set; }
    public int Touches { get; private set; }
    public bool SideOut { get; private set; }
    public Vector3 BallPosition { get; private set; }
    public bool HomePossession => Phase == VolleyballPhase.Live ? Target < 2 : Server < 2;
    public int Controlled => Phase != VolleyballPhase.Live ? Server < 2 ? Server : 0 :
        AtWall && blocker < 2 ? blocker : HomePossession ? Target : front;
    public bool Committed => queued != 0;
    public Vector2 Spot => Cue == VolleyballCue.Block ? wall : approach;
    public int ContactTicks => Cue == VolleyballCue.Block ? BlockTicks : arrival - elapsed;
    public VolleyballCue Cue => Phase switch
    {
        VolleyballPhase.Ready => VolleyballCue.Serve,
        VolleyballPhase.Live when AtWall && blocker < 2 => VolleyballCue.Block,
        VolleyballPhase.Live when HomePossession => Ball switch
        {
            VolleyballBall.Toss => VolleyballCue.Serve,
            VolleyballBall.Serve or VolleyballBall.Roll => VolleyballCue.Pass,
            VolleyballBall.Pass => VolleyballCue.Set,
            VolleyballBall.Set => VolleyballCue.Spike,
            _ => VolleyballCue.Dig,
        },
        _ => VolleyballCue.Watch,
    };
    private bool AtWall => Ball == VolleyballBall.Set && !tip || Ball == VolleyballBall.Spike && elapsed < blockAt;
    private int BlockTicks => Ball == VolleyballBall.Set ? arrival - elapsed + 9 : blockAt - elapsed;

    public VolleyballGame()
    {
        Players = Array.AsReadOnly(players);
        Reset();
    }

    private void Reset()
    {
        random = new(73);
        homeServer = Server = HomeScore = AwayScore = Tick = 0;
        awayServer = 3;
        LineUp();
    }

    private void LineUp()
    {
        Phase = VolleyballPhase.Ready;
        Ball = VolleyballBall.Held;
        PhaseTick = elapsed = arrival = Touches = EventTicks = exchanges = 0;
        Event = VolleyballEvent.None;
        SideOut = false;
        queued = 0;
        LastTouch = -1;
        front = Server < 2 ? 2 : 0;
        Target = Server;
        foreach (var p in players)
        {
            bool serving = p.Id == Server;
            float lane = p.Id % 2 == 0 ? 1 : -1;
            p.Position = serving ? new(-p.Direction * 8.74f, lane * 1.46f) :
                p.Id == (Server ^ 1) ? new(-p.Direction * 2.2f, lane * 1.72f) : new(-p.Direction * 5.15f, lane * 1.93f);
            p.Velocity = default;
            p.Stride = 0;
            p.Yaw = MathF.Atan2(serving ? .11f * p.Direction : -lane * .21f, p.Direction);
            p.Animate(serving ? VolleyballPose.Hold : VolleyballPose.Guard);
        }
        var server = players[Server];
        approach = server.Position;
        BallPosition = new(server.X + .58f * server.Direction, 1.41f, server.Z + .11f * server.Direction);
    }

    public void Step(float x, float z, VolleyballInput input)
    {
        var stick = new Vector2(x, z);
        float length = stick.Length();
        stick = !float.IsFinite(length) || length < .1f ? default : stick / MathF.Max(1, length);
        if (Phase != VolleyballPhase.Live)
        {
            if (input.HasFlag(VolleyballInput.Pass))
            {
                if (Phase == VolleyballPhase.Final) { Reset(); return; }
                if (Phase == VolleyballPhase.Point) LineUp();
                Tick++;
                Phase = VolleyballPhase.Live;
                var server = players[Server];
                server.Animate(VolleyballPose.Serve, -TossTicks);
                aim = stick;
                Launch(VolleyballBall.Toss, server.Position + new Vector2(.34f, .13f) * server.Direction, 2.91f, TossTicks);
            }
            else if (Phase == VolleyballPhase.Point && PhaseTick < 90)
            {
                Tick++;
                PhaseTick++;
                Settle();
            }
            return;
        }

        Tick++;
        PhaseTick++;
        if (EventTicks > 0) EventTicks--;
        if (Ball == VolleyballBall.Toss && Server < 2 && stick != default) aim = stick;
        ReadPlay(stick, input);
        MovePlayers(stick, input.HasFlag(VolleyballInput.Sprint));

        var before = BallPosition;
        BallPosition = At(++elapsed);
        if (Ball == VolleyballBall.Toss)
        {
            if (elapsed == arrival) Serve();
            return;
        }
        if (before.X * BallPosition.X <= 0 && before.X != BallPosition.X)
        {
            var cross = At(elapsed - BallPosition.X * Hz / velocity.X);
            if (cross.Y < Net + Radius || Math.Abs(cross.Z) > HalfWidth)
            {
                BallPosition = cross;
                bool net = Math.Abs(cross.Z) <= HalfWidth;
                if (net) velocity.X *= -.13f;
                Point(LastTouch >= 2, net ? VolleyballEvent.Net : VolleyballEvent.Out);
                return;
            }
        }
        if (Ball == VolleyballBall.Spike && elapsed == blockAt && Block()) return;
        if (BallPosition.Y <= Radius)
        {
            // Evaluate the line at first ground contact, not one horizontal step later.
            BallPosition = At(Descend(Radius));
            bool outside = Math.Abs(BallPosition.X) > HalfLength + Radius || Math.Abs(BallPosition.Z) > HalfWidth + Radius;
            Point(outside ? LastTouch >= 2 : BallPosition.X > 0, outside ? VolleyballEvent.Out : Ball switch
            {
                VolleyballBall.Serve => VolleyballEvent.Ace,
                VolleyballBall.Spike => VolleyballEvent.Kill,
                VolleyballBall.Block => VolleyballEvent.Stuff,
                VolleyballBall.Pass or VolleyballBall.Set => VolleyballEvent.Down,
                _ => VolleyballEvent.In,
            });
        }
        else if (elapsed >= arrival && elapsed <= arrival + (HomePossession ? 5 : 0) && !sailingLong) Contact();
    }

    private Vector3 At(float ticks)
    {
        float t = ticks / Hz;
        return origin + velocity * t - Vector3.UnitY * (.5f * Gravity * t * t);
    }

    private float Descend(float height) =>
        Hz * (velocity.Y + MathF.Sqrt(velocity.Y * velocity.Y + 2 * Gravity * (origin.Y - height))) / Gravity;

    private void Launch(VolleyballBall ball, Vector2 end, float height, int ticks)
    {
        origin = BallPosition;
        float t = (float)ticks / Hz;
        velocity = (new Vector3(end.X, height, end.Y) - origin) / t + Vector3.UnitY * (.5f * Gravity * t);
        Ball = ball;
        arrival = ticks;
        elapsed = 0;
        readDelay = 0;
        sailingLong = false;
        if (queued != VolleyballInput.Block || ball != VolleyballBall.Spike) queued = 0;
    }

    private void Serve()
    {
        var server = players[Server];
        float depth = server.Home ? 6.3f + 1.4f * aim.X : 5.6f + random.NextSingle() * 1.75f;
        float lane = server.Home ? Math.Abs(aim.Y) > .1f ? 3.65f * aim.Y : -1.65f :
            3.25f * (2 * random.NextSingle() - 1);
        Across(server, VolleyballBall.Serve, depth, lane, 101);
    }

    private void Across(VolleyballPlayer p, VolleyballBall shot, float depth, float lane, int ticks)
    {
        LastTouch = p.Id;
        Touches = 0;
        Launch(shot, new(p.Direction * depth, lane), Radius, ticks);
        bool spike = shot == VolleyballBall.Spike;
        arrival = (int)MathF.Round(Descend(spike || shot == VolleyballBall.Block ? .98f : 1.16f));
        var point = At(arrival);
        approach = new(point.X + p.Direction * .57f, point.Z);
        front = shot == VolleyballBall.Serve ? p.Id ^ 1 : Nearest(p.Home, Vector2.Zero);
        Target = spike ? blocker ^ 1 : Nearest(!p.Home, approach);
        sailingLong = !HomePossession && depth > HalfLength + Radius;
        if (p.Home) readDelay = shot switch
        {
            VolleyballBall.Block => random.Next(10, 20),
            VolleyballBall.Spike => random.Next(4, 15),
            VolleyballBall.Roll => random.Next(13, 33) + Math.Min(22, exchanges * 2),
            _ => 0,
        };
        exchanges++;
        if (spike)
        {
            blockAt = (int)MathF.Round((p.Direction * .16f - origin.X) * Hz / velocity.X);
            wall.Y = At(blockAt).Z;
        }
    }

    private void Pass(VolleyballPlayer p, float touch)
    {
        p.Animate(Ball is VolleyballBall.Spike or VolleyballBall.Block ? VolleyballPose.Dig : VolleyballPose.Pass);
        quality = touch;
        Touches = 1;
        LastTouch = p.Id;
        Target = p.Id ^ 1;
        float lane = p.Z > 0 ? -1.24f : 1.24f;
        var contact = new Vector2(-p.Direction * (2.65f + .9f * (1 - touch)), lane);
        approach = contact - new Vector2(.27f * p.Direction, 0);
        Launch(VolleyballBall.Pass, contact, 2.16f, 85);
    }

    private void Set(VolleyballPlayer p, float touch)
    {
        p.Animate(VolleyballPose.Set);
        quality = .38f * quality + .62f * touch;
        Touches = 2;
        LastTouch = p.Id;
        Target = p.Id ^ 1;
        blocker = front;
        float lane = p.Home && Math.Abs(aim.Y) > .15f ? aim.Y * 2.75f : players[Target].Z > 0 ? 1.82f : -1.82f;
        var contact = new Vector2(-p.Direction * (1.06f + .95f * (1 - quality)), lane);
        approach = contact - new Vector2(.25f, .14f) * p.Direction;
        wall = new(.51f * p.Direction, lane * .78f);
        cpuBlock = !players[blocker].Home && random.NextSingle() < .72f - .39f * quality;
        tip = !p.Home && exchanges >= 3 && random.NextSingle() < .41f;
        Launch(VolleyballBall.Set, contact, 3.02f, 76);
    }

    private void Attack(VolleyballPlayer p, float touch, bool roll)
    {
        p.Animate(roll ? VolleyballPose.Set : VolleyballPose.Spike);
        var back = players[front ^ 1];
        float strength = .6f * touch + .4f * quality;
        float depth = p.Home ? 5.94f + 1.82f * aim.X : 5.5f + 1.57f * random.NextSingle();
        float lane = p.Home ? Math.Abs(aim.Y) > .1f ? 3.65f * aim.Y : MathF.CopySign(1.46f + strength, -back.Z) :
            (random.NextSingle() * 2 - 1) * 2.93f;
        if (roll && (!p.Home || aim == default))
        {
            depth = 2.85f;
            lane = MathF.CopySign(3.51f, -players[front].Z);
        }
        if (strength < .4f) depth = 8.8f;
        int ticks = roll ? 79 : (int)(63 - (p.Home ? 23 : 14) * strength);
        Across(p, roll ? VolleyballBall.Roll : VolleyballBall.Spike, depth, lane, ticks);
    }

    private bool Block()
    {
        var p = players[blocker];
        bool jump = p.Home ? queued == VolleyballInput.Block : cpuBlock;
        queued = 0;
        if (!jump) return false;
        p.Animate(VolleyballPose.Block);
        float reach = p.Home ? .43f + .44f * Timing : .52f;
        if (BallPosition.Y > 3.09f || Vector2.Distance(p.Position, wall) > reach) return false;
        Report(VolleyballEvent.Stuff);
        float angle = p.Home && Math.Abs(aim.Y) > .1f ? aim.Y * 3.5f :
            wall.Y - MathF.CopySign(1.35f + .46f * random.NextSingle(), wall.Y);
        Across(p, VolleyballBall.Block, 2.4f, angle, 32);
        return true;
    }

    private void Report(VolleyballEvent what)
    {
        Event = what;
        EventTicks = 38;
    }

    private void Point(bool home, VolleyballEvent reason)
    {
        Report(reason);
        SideOut = home != (Server < 2);
        if (home)
        {
            HomeScore++;
            if (SideOut) homeServer ^= 1;
        }
        else
        {
            AwayScore++;
            if (SideOut) awayServer ^= 1;
        }
        Server = home ? homeServer : awayServer;
        Phase = Math.Max(HomeScore, AwayScore) >= WinningScore && Math.Abs(HomeScore - AwayScore) >= 2 ?
            VolleyballPhase.Final : VolleyballPhase.Point;
        PhaseTick = 0;
        queued = 0;
        velocity.Y -= Gravity * elapsed / Hz;
        foreach (var p in players)
        {
            p.Velocity = default;
            p.Animate(home == p.Home ? VolleyballPose.Cheer : VolleyballPose.Guard, Phase == VolleyballPhase.Final ? 28 : 0);
        }
    }

    private void Settle()
    {
        foreach (var p in players) p.PoseTick++;
        velocity.Y -= Gravity / Hz;
        var next = BallPosition + velocity / Hz;
        if (next.Y < Radius)
        {
            next.Y = Radius;
            velocity *= .54f;
            velocity.Y = Math.Abs(velocity.Y) * .46f;
        }
        BallPosition = next;
    }
}
