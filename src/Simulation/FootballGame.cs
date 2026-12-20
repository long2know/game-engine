using System.Numerics;

namespace LockNine;

public enum FootballPhase { Ready, Live, Whistle, Final }
public enum FootballPlay { Cross = 1, Verticals, Sweep, Dive }
public enum FootballDefense { Match = 1, Blitz, Deep, Stack }
public enum FootballResult { None, Tackle, Out, Incomplete, Sack, FirstDown, Turnover, Interception, Touchdown, Safety }
public enum FootballRole { QB, RB, WR, TE, OL, DL, LB, CB, S }
public enum FootballPose { Set, Move, Block, Throw, Reach, Down, Carry }

public sealed class FootballPlayer
{
    internal Vector2 Start, Position, Velocity;
    internal FootballPose LastPose;
    internal float SpeedScale;

    internal FootballPlayer(int id) => Id = id;
    public int Id { get; }
    public bool Home => Id < 11;
    public int Number { get; internal set; }
    public FootballRole Role { get; internal set; }
    public FootballPose Pose { get; internal set; }
    public int PoseTick { get; internal set; }
    public float Stride { get; internal set; }
    public int Target { get; internal set; }
    public float X => Position.X;
    public float Z => Position.Y;
    public float Vx => Velocity.X;
    public float Vz => Velocity.Y;
    public float Yaw { get; internal set; }
}

public sealed partial class FootballGame
{
    private const int Hz = GameSession.TickRate;
    private const float HalfWidth = 80f / 3;
    private readonly FootballPlayer[] players = Enumerable.Range(0, 22).Select(id => new FootballPlayer(id)).ToArray();
    private FootballPlay homeCall;
    private int snaps, mesaSnaps, lastRead;
    private Vector2 spot;
    private bool scrambled;

    public bool College { get; }
    public IReadOnlyList<FootballPlayer> Players { get; }
    public FootballPhase Phase { get; private set; }
    public FootballPlay Play { get; private set; }
    public FootballDefense Coverage { get; private set; }
    public FootballResult Result { get; private set; }
    public bool HomeOffense { get; private set; }
    public int HomeScore { get; private set; }
    public int AwayScore { get; private set; }
    public int Tick { get; private set; }
    public int ClockTicks { get; private set; }
    public int PlayTick { get; private set; }
    public int Down { get; private set; }
    public int YardsToGo => Math.Max(1, (int)MathF.Round(MathF.Abs(FirstDownX - LineX)));
    public int Gain { get; private set; }
    public float LineX { get; private set; }
    public float LineZ { get; private set; }
    public float FirstDownX { get; private set; }
    public int Controlled { get; private set; }
    public int Carrier { get; private set; }
    public int TargetId { get; private set; }
    public bool CanThrow => Phase == FootballPhase.Live && Pass && Carrier == Offense && !scrambled;
    public float BallX { get; private set; }
    public float BallY { get; private set; }
    public float BallZ { get; private set; }

    private int Offense => HomeOffense ? 0 : 11;
    private int Defense => HomeOffense ? 11 : 0;
    private int Direction => HomeOffense ? 1 : -1;
    private bool Pass => Play is FootballPlay.Cross or FootballPlay.Verticals;
    private float Seconds => (float)PlayTick / Hz;
    private Vector2 At(float depth, float offset) => new(LineX + Direction * depth, LineZ + offset);

    public FootballGame(bool college)
    {
        College = college;
        Players = Array.AsReadOnly(players);
        harborRoster = BuildRoster(true, college);
        mesaRoster = BuildRoster(false, college);
        Restart();
    }

    private void Restart()
    {
        Tick = HomeScore = AwayScore = snaps = mesaSnaps = 0;
        lastRead = -1;
        ClockTicks = 180 * Hz;
        HomeOffense = true;
        homeCall = FootballPlay.Cross;
        Coverage = FootballDefense.Match;
        spot = new(25, 0);
        Ready(true);
    }

    // Selection and action are edges; movement is held in world-space X/Z.
    public void Step(float moveX, float moveZ, int selection, bool action, bool sprint)
    {
        if (Phase == FootballPhase.Final)
        {
            if (action) Restart();
            return;
        }
        Update(moveX, moveZ, selection, action, sprint);
        foreach (var p in players)
        {
            p.PoseTick = p.Pose == p.LastPose ? p.PoseTick + 1 : 0;
            p.LastPose = p.Pose;
        }
    }

    private void Update(float moveX, float moveZ, int selection, bool action, bool sprint)
    {
        Tick++;
        if (Phase == FootballPhase.Whistle)
        {
            if (action) Advance();
            return;
        }
        if (Phase == FootballPhase.Ready)
        {
            if (selection is >= 1 and <= 4 && selection != (HomeOffense ? (int)Play : (int)Coverage))
            {
                if (HomeOffense) Play = homeCall = (FootballPlay)selection;
                else Coverage = (FootballDefense)selection;
                Formation();
            }
            if (!action) return;
            Phase = FootballPhase.Live;
            snaps++;
            if (!HomeOffense) mesaSnaps++;
            Carry();
            return;
        }

        PlayTick++;
        if (ClockTicks > 0) ClockTicks--;
        var stick = float.IsFinite(moveX) && float.IsFinite(moveZ) ? new Vector2(moveX, moveZ) : Vector2.Zero;
        if (!HomeOffense && action) SwitchDefender();
        if (CanThrow)
        {
            int target = HomeOffense ? selection : ReadCoverage();
            if (target is >= 1 and <= 4) Throw(Offense + 1 + target);
        }
        MovePlayers(stick, sprint);
        if (Carrier < 0) Fly();
        else if (!Pass && Carrier == Offense && PlayTick == 18)
        {
            Carrier = Offense + 1;
            if (HomeOffense) Controlled = Carrier;
        }
        if (Phase != FootballPhase.Live || Carrier < 0) return;
        if (CanThrow && (players[Carrier].X - LineX) * Direction >= 0) scrambled = true;
        Carry();
        CheckContact();
        // Let the last snap play out, but don't let a faster runner circle forever.
        if (Phase == FootballPhase.Live && ClockTicks == 0 && PlayTick >= 20 * Hz)
            Finish(FootballResult.Tackle, players[Carrier].Position);
    }

    private void Ready(bool newSeries)
    {
        Phase = FootballPhase.Ready;
        Result = FootballResult.None;
        PlayTick = Gain = 0;
        scrambled = false;
        float hash = College ? 20f / 3 : 37f / 12;
        LineX = Math.Clamp(spot.X, .1f, 99.9f);
        LineZ = Math.Clamp(spot.Y, -hash, hash);
        Down = newSeries ? 1 : Down + 1;
        if (newSeries) FirstDownX = Math.Clamp(LineX + Direction * 10, 0, 100);
        Play = HomeOffense ? homeCall : MesaCall();
        Formation();
    }

    private FootballPlay MesaCall()
    {
        if (YardsToGo <= 2) return FootballPlay.Dive;
        if (Down >= 3) return YardsToGo > 8 && LineX > 15 ? FootballPlay.Verticals : FootballPlay.Cross;
        return (mesaSnaps % 5) switch
        {
            0 => FootballPlay.Sweep, 2 => FootballPlay.Verticals, 4 => FootballPlay.Dive, _ => FootballPlay.Cross
        };
    }

    private void SwitchDefender()
    {
        var target = players[Carrier >= 0 ? Carrier : TargetId].Position;
        float best = float.MaxValue;
        for (int i = 0, previous = Controlled; i < 11; i++)
        {
            float distance = Vector2.DistanceSquared(players[i].Position, target);
            if (i == previous || distance >= best) continue;
            best = distance;
            Controlled = i;
        }
    }

    private void Carry()
    {
        var runner = players[Carrier];
        runner.Pose = FootballPose.Carry;
        BallX = runner.X;
        BallZ = runner.Z;
        BallY = 1.18f;
    }

    private void CheckContact()
    {
        var runner = players[Carrier];
        if (HomeOffense ? runner.X >= 100 : runner.X <= 0)
        {
            Finish(FootballResult.Touchdown, runner.Position);
            return;
        }
        if (MathF.Abs(runner.Z) >= HalfWidth || runner.X is <= -10 or >= 110)
        {
            Finish(FootballResult.Out, runner.Position);
            return;
        }
        foreach (var defender in players)
        {
            if (defender.Home == HomeOffense) continue;
            float reach = defender.Pose == FootballPose.Block ? .65f : 1.06f;
            if (Vector2.DistanceSquared(runner.Position, defender.Position) > reach * reach) continue;
            runner.Pose = defender.Pose = FootballPose.Down;
            BallY = .4f;
            Finish(CanThrow ? FootballResult.Sack : FootballResult.Tackle, runner.Position);
            return;
        }
    }

    private void Finish(FootballResult result, Vector2 end)
    {
        spot = result == FootballResult.Incomplete ? new(LineX, LineZ) : end;
        Gain = (int)MathF.Round((Math.Clamp(spot.X, 0, 100) - LineX) * Direction);
        if (result == FootballResult.Touchdown) Score(HomeOffense, 7);
        else if (result != FootballResult.Interception)
        {
            if (HomeOffense ? spot.X <= 0 : spot.X >= 100)
            {
                Score(!HomeOffense, 2);
                result = FootballResult.Safety;
            }
            else if ((spot.X - FirstDownX) * Direction >= 0) result = FootballResult.FirstDown;
            else if (Down == 4) result = FootballResult.Turnover;
        }
        Result = result;
        Phase = ClockTicks == 0 ? FootballPhase.Final : FootballPhase.Whistle;
        foreach (var player in players) player.Velocity = default;
    }

    private void Score(bool home, int points)
    {
        if (home) HomeScore += points;
        else AwayScore += points;
    }

    // Keep the old line, down and personnel visible through the whistle.
    private void Advance()
    {
        // Mesa can shade the last receiver who moved the chains, not the next play call.
        lastRead = HomeOffense && Result == FootballResult.FirstDown && Carrier is >= 2 and <= 5 ? Carrier : -1;
        bool change = Result is FootballResult.Touchdown or FootballResult.Safety
            or FootballResult.Turnover or FootballResult.Interception;
        if (change) HomeOffense = !HomeOffense;
        if (Result is FootballResult.Touchdown or FootballResult.Safety ||
            Result == FootballResult.Interception && spot.X is <= 0 or >= 100)
            spot = new(HomeOffense ? 25 : 75, 0);
        Ready(change || Result == FootballResult.FirstDown);
    }
}
