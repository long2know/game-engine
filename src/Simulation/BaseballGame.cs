using System.Numerics;

namespace LockNine;

public enum BaseballPhase { Ready, Live, Call, Change, Final }
public enum BaseballBall { Set, Pitch, Taken, Foul, Hit, Gather, Throw, Covered, Caught, Walk, Homer }
public enum BaseballPitch { Fastball, Curve, Changeup }
public enum BaseballEvent { None, Ball, Strike, SwingingStrike, Foul, Strikeout, Walk, FlyOut, ForceOut, TagOut, Single, Double, HomeRun }

[Flags]
public enum BaseballInput { Action = 1, PowerOrFirst = 2, Second = 4, Home = 8 }

public sealed class BaseballPlayer(int id)
{
    internal Vector2 Position;
    internal int Start => Id - 9;
    internal float Progress;
    internal int Goal;
    public int Id { get; } = id;
    public int Number { get; internal set; }
    public bool Active => Number != 0;
    public float X => Position.X;
    public float Z => Position.Y;
    public float Vx { get; internal set; }
    public float Vz { get; internal set; }
    public float Yaw { get; internal set; }
    public float Stride { get; internal set; }
}

public sealed partial class BaseballGame
{
    public const int Windup = 42, Innings = 2, ContactWindow = 10, PowerWindow = 6;
    private const int Hz = GameSession.TickRate;
    private const float Middle = .96f;
    private static readonly int[][] Rosters = [[27, 8, 19, 5, 16, 6, 24, 10, 31], [44, 12, 18, 4, 26, 7, 32, 11, 39]];
    private static readonly int[] Order = [7, 5, 2, 8, 4, 6, 3, 1, 0];
    private readonly BaseballPlayer[] players = Enumerable.Range(0, 13).Select(i => new BaseballPlayer(i)).ToArray();
    private readonly int[] bases = new int[3], lineup = new int[2];
    private Random random = null!;
    private int cpuSwing, repeated;
    private BaseballPitch previous;
    private int Offense => Batting ? 0 : 1;

    public IReadOnlyList<BaseballPlayer> Players { get; }
    public int Tick { get; private set; }
    public BaseballPhase Phase { get; private set; }
    public int PhaseTick { get; private set; }
    public BaseballBall Ball { get; private set; }
    public int BallTick { get; private set; }
    public Vector3 BallPosition { get; private set; }
    public BaseballEvent Event { get; private set; }
    public int Inning { get; private set; }
    public bool Batting { get; private set; }
    public int HomeScore { get; private set; }
    public int AwayScore { get; private set; }
    public int Balls { get; private set; }
    public int Strikes { get; private set; }
    public int Outs { get; private set; }
    public int Runs { get; private set; }
    public int Bases => (bases[0] == 0 ? 0 : 1) | (bases[1] == 0 ? 0 : 2) | (bases[2] == 0 ? 0 : 4);
    public BaseballPitch Pitch { get; private set; }
    public float AimZ { get; private set; }
    public float AimY { get; private set; }
    public bool InZone => MathF.Abs(AimZ) <= .27f && AimY is >= .58f and <= 1.34f;
    public int PlateTick => Windup + (Pitch switch { BaseballPitch.Curve => 80, BaseballPitch.Changeup => 73, _ => 63 });
    public int SwingAt => PlateTick - 11;
    public int SwingTick { get; private set; }
    public bool Power { get; private set; }
    public int Timing { get; private set; }
    public int Controlled => Batting ? 9 : Receiver >= 0 ? Receiver : Fielder >= 0 ? Fielder : 0;

    public BaseballGame()
    {
        Players = Array.AsReadOnly(players);
        Reset();
    }

    private void Reset()
    {
        random = new(467);
        Inning = 1;
        Batting = true;
        Tick = HomeScore = AwayScore = Balls = Strikes = Outs = Runs = Timing = repeated = 0;
        Event = BaseballEvent.None;
        previous = Pitch = BaseballPitch.Fastball;
        Array.Clear(lineup);
        Array.Clear(bases);
        SetUp(BaseballPhase.Ready);
    }

    private void Track(BaseballBall ball)
    {
        Ball = ball;
        BallTick = 0;
    }

    private void SetUp(BaseballPhase phase)
    {
        Phase = phase;
        PhaseTick = 0;
        Track(BaseballBall.Set);
        SwingTick = cpuSwing = Fielder = Receiver = Retired = -1;
        Power = Sent = false;
        PlayTick = ThrowBase = ThrowTicks = 0;
        AimY = Middle;
        AimZ = 0;
        BallPosition = new(18.1f, 1.53f, 0);
        for (int i = 0; i < players.Length; i++)
        {
            var p = players[i];
            p.Position = i < 9 ? Defense[i] : i == 9 ? Box : Bag[p.Start];
            p.Number = i < 9 ? Rosters[1 - Offense][i] :
                i == 9 ? Rosters[Offense][Order[lineup[Offense]]] : bases[p.Start - 1];
            p.Progress = p.Goal = p.Start;
            p.Vx = p.Vz = p.Stride = 0;
            p.Yaw = i == 9 ? 1.32f : MathF.Atan2(-p.Z, -p.X);
        }
    }

    public void Step(float lateral, float up, BaseballInput input)
    {
        bool action = input.HasFlag(BaseballInput.Action);
        if (Phase == BaseballPhase.Final)
        {
            if (action) Reset();
            return;
        }
        if (Phase != BaseballPhase.Live)
        {
            if (!Batting)
            {
                if (float.IsFinite(lateral)) AimZ = Math.Clamp(AimZ + .014f * Math.Clamp(lateral, -1, 1), -.56f, .56f);
                if (float.IsFinite(up)) AimY = Math.Clamp(AimY + .017f * Math.Clamp(up, -1, 1), .27f, 1.65f);
                if (input.HasFlag(BaseballInput.PowerOrFirst)) Pitch = BaseballPitch.Fastball;
                if (input.HasFlag(BaseballInput.Second)) Pitch = BaseballPitch.Curve;
                if (input.HasFlag(BaseballInput.Home)) Pitch = BaseballPitch.Changeup;
            }
            if (!action) return;
            StartPitch();
            return;
        }

        Tick++;
        PhaseTick++;
        BallTick++;
        if (Ball is BaseballBall.Set or BaseballBall.Pitch) Deliver(input);
        else if (Ball == BaseballBall.Taken)
        {
            if (BallTick == 19)
            {
                if (SwingTick >= 0) Finish(BaseballEvent.SwingingStrike);
                else if (InZone) Finish(BaseballEvent.Strike);
                else if (Balls < 3) Finish(BaseballEvent.Ball);
                else BeginRun(BaseballBall.Walk);
            }
        }
        else PlayField(input);
    }

    private void StartPitch()
    {
        Phase = BaseballPhase.Live;
        Event = BaseballEvent.None;
        Timing = Runs = 0;
        if (Batting)
        {
            Pitch = BaseballPitch.Fastball;
            if (Tick == 0) return;
            Pitch = (BaseballPitch)random.Next(3);
            AimZ = (random.NextSingle() - .5f) * .49f;
            AimY = Middle + (random.NextSingle() - .5f) * .7f;
            if (random.NextSingle() < (Balls == 3 ? .16f : .31f))
            {
                if (random.Next(2) == 0) AimZ = MathF.CopySign(.32f + random.NextSingle() * .18f, AimZ);
                else AimY = random.Next(2) == 0 ? .38f : 1.51f;
            }
            return;
        }

        // A hitter sitting on a repeated pitch is harder to fool, especially down the middle.
        repeated = Pitch == previous ? Math.Min(3, repeated + 1) : 1;
        previous = Pitch;
        float edge = MathF.Max(MathF.Abs(AimZ) / .27f, MathF.Abs(AimY - Middle) / .38f);
        float chase = InZone ? .71f + .05f * repeated + .06f * Strikes : Math.Clamp(.62f - .31f * edge, .02f, .3f);
        if (random.NextSingle() >= chase) return;
        Power = InZone && random.NextSingle() < .12f * repeated;
        int spread = (int)(14 + edge * 5) - repeated * 2;
        int fooled = repeated == 1 && Pitch != BaseballPitch.Fastball ? -4 : 0;
        cpuSwing = SwingAt + random.Next(-spread, spread + 1) + fooled;
    }

    private void Deliver(BaseballInput input)
    {
        if (SwingTick < 0 && (Batting ? (input & (BaseballInput.Action | BaseballInput.PowerOrFirst)) != 0 : PhaseTick == cpuSwing))
        {
            if (Batting) Power = input.HasFlag(BaseballInput.PowerOrFirst);
            SwingTick = PhaseTick;
            Timing = SwingTick - SwingAt;
        }
        if (PhaseTick < Windup) return;
        if (PhaseTick == Windup) Track(BaseballBall.Pitch);

        float t = (PhaseTick - Windup) / (float)(PlateTick - Windup);
        float arc = 4 * t * (1 - t);
        float bend = Pitch switch { BaseballPitch.Curve => -.46f, BaseballPitch.Changeup => .16f, _ => .03f };
        BallPosition = new(float.Lerp(17.68f, .27f, t),
            float.Lerp(1.96f, AimY, t) + arc * (Pitch == BaseballPitch.Curve ? .48f : .21f),
            float.Lerp(-.22f, AimZ, t) + arc * bend);
        if (PhaseTick < PlateTick) return;
        int window = Power ? PowerWindow : ContactWindow;
        if (SwingTick >= 0 && Math.Abs(Timing) <= window + 5 && MathF.Abs(AimZ) < .45f && AimY is > .32f and < 1.57f)
        {
            Contact(window);
        }
        else if (PhaseTick >= PlateTick + 5)
        {
            Track(BaseballBall.Taken);
            BallPosition = new(-.77f, AimY, AimZ);
        }
    }

    private void Finish(BaseballEvent result)
    {
        if (result is BaseballEvent.Strike or BaseballEvent.SwingingStrike && ++Strikes == 3) result = BaseballEvent.Strikeout;
        if (result == BaseballEvent.Foul && Strikes < 2) Strikes++;
        if (result == BaseballEvent.Ball) Balls++;
        if (result is BaseballEvent.Strikeout or BaseballEvent.FlyOut or BaseballEvent.ForceOut or BaseballEvent.TagOut) Outs++;
        if (result is not (BaseballEvent.Strike or BaseballEvent.SwingingStrike or BaseballEvent.Foul or BaseballEvent.Ball))
        {
            Balls = Strikes = 0;
            lineup[Offense] = (lineup[Offense] + 1) % Order.Length;
        }
        Event = result;
        if (Batting) HomeScore += Runs;
        else AwayScore += Runs;
        // Harbor leads off. Mesa need not bat again with a lead, and can walk it off.
        if (Inning == Innings && ((!Batting && Outs == 3) || (AwayScore > HomeScore && (!Batting || Outs == 3))))
        {
            Phase = BaseballPhase.Final;
            return;
        }
        if (Outs < 3)
        {
            SetUp(BaseballPhase.Call);
            return;
        }
        if (!Batting) Inning++;
        Batting = !Batting;
        Pitch = BaseballPitch.Fastball;
        Outs = repeated = 0;
        Array.Clear(bases);
        SetUp(BaseballPhase.Change);
    }
}
