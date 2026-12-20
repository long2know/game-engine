using System.Numerics;

namespace LockNine;

public enum FootballPhase { Ready, Live, Whistle, Final }
public enum FootballPlay { Cross = 1, Verticals, Sweep, Dive, Punt, FieldGoal, Kickoff, ExtraPoint }
public enum FootballDefense { Match = 1, Blitz, Deep, Stack }
public enum FootballResult
{
    None, Tackle, Out, Incomplete, Sack, FirstDown, Turnover, Interception, Touchdown, Safety,
    Touchback, FieldGoal, MissedKick, ExtraPoint, TwoPoint, FailedTry, KickReturn, PuntReturn
}
public enum FootballRole { QB, RB, WR, TE, OL, DL, LB, CB, S }
public enum FootballPose { Set, Move, Block, Throw, Reach, Down, Carry, Juke, Dive, Jump, Kick }

public sealed class FootballPlayer
{
    internal Vector2 Start, Position, Velocity, Burst;
    internal FootballPose LastPose, Technique;
    internal int TechniqueStart, NextTechnique;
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
    public const float KickRange = 60;
    private const int Hz = GameSession.TickRate;
    private const float HalfWidth = 80f / 3;
    private readonly FootballPlayer[] players = Enumerable.Range(0, 22).Select(id => new FootballPlayer(id)).ToArray();
    private FootballPlay homeCall;
    private int snaps, mesaSnaps, lastRead, returnTick, beatenRead;
    private Vector2 spot, pickCut;
    private float returnX;
    private bool scrambled, canTouchback;

    public bool College { get; }
    public IReadOnlyList<FootballPlayer> Players { get; }
    public FootballPhase Phase { get; private set; }
    public FootballPlay Play { get; private set; }
    public FootballDefense Coverage { get; private set; }
    public FootballResult Result { get; private set; }
    public bool HomeOffense { get; private set; }
    public bool Returning { get; private set; }
    public bool Conversion { get; private set; }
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
    public int Cooldown => Math.Max(0, players[Controlled].NextTechnique - PlayTick);
    public int Carrier { get; private set; }
    public int TargetId { get; private set; }
    public bool CanThrow => Phase == FootballPhase.Live && Pass && Carrier == Offense && !scrambled;
    public float BallX { get; private set; }
    public float BallY { get; private set; }
    public float BallZ { get; private set; }
    public float TargetX => Carrier < 0 ? landing.X : BallX;
    public float TargetZ => Carrier < 0 ? landing.Y : BallZ;
    public float KickDistance => Play is FootballPlay.FieldGoal or FootballPlay.ExtraPoint ? ToUprights : 0;

    private float ToUprights => (HomeOffense ? 100 - LineX : LineX) + 17;
    private int Offense => HomeOffense ? 0 : 11;
    private int Defense => HomeOffense ? 11 : 0;
    private int Direction => HomeOffense ? 1 : -1;
    private bool BallHome => Returning ? !HomeOffense : HomeOffense;
    private int RunDirection => BallHome ? 1 : -1;
    private bool Pass => Play is FootballPlay.Cross or FootballPlay.Verticals;
    private bool ReturnKick => Play is FootballPlay.Kickoff or FootballPlay.Punt;
    private bool Kick => ReturnKick || Play is FootballPlay.FieldGoal or FootballPlay.ExtraPoint;
    private bool Defending => ReturnKick ? HomeOffense : !BallHome;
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
        Array.Clear(selections);
        Tick = HomeScore = AwayScore = snaps = mesaSnaps = 0;
        lastRead = -1;
        ClockTicks = 180 * Hz;
        HomeOffense = false;
        homeCall = FootballPlay.Cross;
        Coverage = FootballDefense.Match;
        Kickoff(35);
    }

    // Selection, action and technique are edges; movement is held in world-space X/Z.
    public void Step(float moveX, float moveZ, int selection, bool action, bool sprint,
        int technique = 0, float power = 1, float aim = 0)
    {
        if (Phase == FootballPhase.Final)
        {
            if (action) Restart();
            return;
        }
        Update(moveX, moveZ, selection, action, sprint, technique, power, aim);
        foreach (var p in players)
        {
            p.PoseTick = p.Pose == p.LastPose ? p.PoseTick + 1 : 0;
            p.LastPose = p.Pose;
        }
    }

    private void Update(float moveX, float moveZ, int selection, bool action, bool sprint,
        int technique, float power, float aim)
    {
        Tick++;
        if (Phase == FootballPhase.Whistle)
        {
            if (action) Advance();
            return;
        }
        if (Phase == FootballPhase.Ready)
        {
            Select(selection);
            if (!action) return;
            Phase = FootballPhase.Live;
            if (Kick) StartKick(power, aim);
            else
            {
                snaps++;
                if (!HomeOffense) mesaSnaps++;
                Carry();
            }
            return;
        }

        PlayTick++;
        if (!Conversion && ClockTicks > 0) ClockTicks--;
        var stick = float.IsFinite(moveX) && float.IsFinite(moveZ) ? new Vector2(moveX, moveZ) : Vector2.Zero;
        if (Defending && action) SwitchDefender();
        if (Kick && PlayTick <= StrikeTick)
        {
            SnapKick();
            return;
        }
        if (CanThrow)
        {
            int target = HomeOffense ? selection : ReadCoverage();
            if (target is >= 1 and <= 4) Throw(Offense + 1 + target);
        }
        if (technique != 0 && Cooldown == 0) Technique(players[Controlled], technique, stick);
        MovePlayers(stick, sprint);
        if (Carrier < 0) Fly();
        else if (!Pass && !Kick && Carrier == Offense && PlayTick == 18)
        {
            Carrier = Offense + 1;
            if (HomeOffense) Controlled = Carrier;
        }
        if (Phase != FootballPhase.Live || Carrier < 0) return;
        if (CanThrow && (players[Carrier].X - LineX) * Direction >= 0) scrambled = true;
        Carry();
        CheckContact();
        // Let the last snap play out, but don't let a faster runner circle forever.
        if (Phase == FootballPhase.Live && (ClockTicks == 0 || Conversion) && PlayTick >= 20 * Hz)
            Finish(FootballResult.Tackle, players[Carrier].Position);
    }

    private void Ready(bool newSeries, FootballPlay? special = null)
    {
        Phase = FootballPhase.Ready;
        Result = FootballResult.None;
        PlayTick = Gain = 0;
        scrambled = Returning = canTouchback = false;
        Conversion = special == FootballPlay.ExtraPoint;
        float hash = College ? 20f / 3 : 37f / 12;
        LineX = Math.Clamp(spot.X, .1f, 99.9f);
        LineZ = Math.Clamp(spot.Y, -hash, hash);
        Down = newSeries ? 1 : Down + 1;
        if (newSeries) FirstDownX = Math.Clamp(LineX + Direction * 10, 0, 100);
        if (special != null) FirstDownX = HomeOffense ? 100 : 0;
        var play = special ?? (HomeOffense ? homeCall : MesaCall());
        if (Conversion && !HomeOffense && HomeScore - AwayScore is 2 or 5 or 8)
            play = mesaSnaps % 2 == 0 ? FootballPlay.Dive : FootballPlay.Cross;
        Call(play);
    }

    private void Select(int selection)
    {
        if (Play == FootballPlay.Kickoff) return;
        if (!HomeOffense)
        {
            if (!Kick && selection is >= 1 and <= 4 && (int)Coverage != selection)
            {
                Coverage = (FootballDefense)selection;
                Formation();
            }
            return;
        }
        if (selection is < 1 or > 6 || Conversion && selection == (int)FootballPlay.Punt) return;
        var play = Conversion && selection == (int)FootballPlay.FieldGoal
            ? FootballPlay.ExtraPoint : (FootballPlay)selection;
        if (play == Play) return;
        if (!Conversion && selection <= 4) homeCall = play;
        Call(play);
    }

    private void Call(FootballPlay play)
    {
        Play = play;
        if (Conversion)
        {
            int yards = College ? 3 : Play == FootballPlay.ExtraPoint ? 15 : 2;
            LineX = FirstDownX - Direction * yards;
            LineZ = 0;
        }
        Formation();
    }

    private FootballPlay MesaCall()
    {
        bool needTouchdown = ClockTicks < 30 * Hz && HomeScore - AwayScore > 3;
        if ((Down == 4 || ClockTicks <= 6 * Hz) && !needTouchdown && ToUprights <= KickRange - 1)
            return FootballPlay.FieldGoal;
        if (Down == 4 && YardsToGo > 1 && (ClockTicks >= 30 * Hz || HomeScore < AwayScore))
            return FootballPlay.Punt;
        if (YardsToGo <= 2) return FootballPlay.Dive;
        if (Down >= 3) return YardsToGo > 8 && LineX > 15 ? FootballPlay.Verticals : FootballPlay.Cross;
        return (mesaSnaps % 5) switch
        {
            0 => FootballPlay.Sweep, 2 => FootballPlay.Verticals, 4 => FootballPlay.Dive, _ => FootballPlay.Cross
        };
    }

    private void SwitchDefender(bool excludeCurrent = true)
    {
        int id = Carrier >= 0 ? Carrier : TargetId;
        var target = id >= 0 ? players[id].Position : new Vector2(BallX, BallZ);
        float best = float.MaxValue;
        for (int i = 0, previous = Controlled; i < 11; i++)
        {
            float distance = Vector2.DistanceSquared(players[i].Position, target);
            if (excludeCurrent && i == previous || distance >= best) continue;
            best = distance;
            Controlled = i;
        }
    }

    private void BeginReturn(FootballPlayer runner)
    {
        Returning = true;
        returnX = runner.X;
        returnTick = PlayTick;
        canTouchback = runner.Home ? runner.X <= 0 : runner.X >= 100;
        beatenRead = -1;
        if (Pass)
        {
            var receiver = players[TargetId];
            if (Vector2.DistanceSquared(receiver.Position, runner.Position) < 3.5f * 3.5f)
            {
                beatenRead = receiver.Id;
                receiver.Pose = FootballPose.Reach;
            }
            float side = runner.Z - (receiver.Z + receiver.Vz * .12f);
            if (MathF.Abs(side) < .25f || MathF.Abs(runner.Z) > HalfWidth - 4) side = -runner.Z;
            pickCut = new(6.8f * RunDirection, MathF.CopySign(4.8f, side));
            runner.Velocity = Vector2.Lerp(runner.Velocity, pickCut, .6f);
            runner.Yaw = MathF.Atan2(pickCut.X, pickCut.Y);
        }
        else runner.Velocity *= .35f;
        Carrier = runner.Id;
        TargetId = -1;
        runner.Technique = FootballPose.Set;
        if (runner.Home) Controlled = Carrier;
        else if (!ReturnKick) SwitchDefender(false);
    }

    private void Carry()
    {
        var runner = players[Carrier];
        if (runner.Pose != FootballPose.Juke) runner.Pose = FootballPose.Carry;
        BallX = runner.X;
        BallZ = runner.Z;
        BallY = 1.18f;
        if (Returning)
        {
            if (runner.X is > 0 and < 100) canTouchback = false;
            Gain = (int)MathF.Round((Math.Clamp(runner.X, 0, 100) - returnX) * RunDirection);
        }
    }

    private void CheckContact()
    {
        var runner = players[Carrier];
        if (BallHome ? runner.X >= 100 : runner.X <= 0)
        {
            Finish(FootballResult.Touchdown, runner.Position);
            return;
        }
        if (MathF.Abs(runner.Z) >= HalfWidth || runner.X is <= -10 or >= 110)
        {
            Finish(FootballResult.Out, runner.Position);
            return;
        }
        if (Returning && ReturnKick && PlayTick - returnTick < 8) return;
        foreach (var defender in players)
        {
            if (defender.Home == BallHome || !Tackles(defender, runner)) continue;
            runner.Pose = FootballPose.Down;
            if (defender.Pose != FootballPose.Dive) defender.Pose = FootballPose.Down;
            BallY = .4f;
            Finish(CanThrow ? FootballResult.Sack : FootballResult.Tackle, runner.Position);
            return;
        }
    }

    private void Finish(FootballResult result, Vector2 end)
    {
        spot = result == FootballResult.Incomplete ? new(LineX, LineZ) : end;
        if (!Returning && !Kick) Gain = (int)MathF.Round((Math.Clamp(spot.X, 0, 100) - LineX) * Direction);
        if (Conversion)
        {
            if (result == FootballResult.ExtraPoint) Score(HomeOffense, 1);
            else if (result == FootballResult.Touchdown)
            {
                Score(BallHome, 2);
                result = FootballResult.TwoPoint;
            }
            else result = FootballResult.FailedTry;
        }
        else if (result == FootballResult.Touchdown) Score(BallHome, 6);
        else if (result == FootballResult.FieldGoal) Score(HomeOffense, 3);
        else if (result == FootballResult.MissedKick)
        {
            float previous = College ? LineX : release.X;
            spot = new(HomeOffense ? MathF.Min(80, previous) : MathF.Max(20, previous), LineZ);
        }
        else if (result == FootballResult.Touchback || canTouchback)
        {
            int yards = Play == FootballPlay.Kickoff ? 25 : 20;
            spot = new(HomeOffense ? 100 - yards : yards, 0);
            result = FootballResult.Touchback;
            Gain = 0;
        }
        else if (BallHome ? spot.X <= 0 : spot.X >= 100)
        {
            Score(!BallHome, 2);
            result = FootballResult.Safety;
        }
        else if (Returning)
        {
            result = Play switch
            {
                FootballPlay.Kickoff => FootballResult.KickReturn,
                FootballPlay.Punt => FootballResult.PuntReturn,
                _ => FootballResult.Interception
            };
        }
        else if ((spot.X - FirstDownX) * Direction >= 0) result = FootballResult.FirstDown;
        else if (Down == 4) result = FootballResult.Turnover;
        Result = result;
        Phase = ClockTicks == 0 && result != FootballResult.Touchdown ? FootballPhase.Final : FootballPhase.Whistle;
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
        if (Conversion || Result == FootballResult.FieldGoal) Kickoff(35);
        else if (Result == FootballResult.Touchdown)
        {
            HomeOffense = BallHome;
            Ready(true, FootballPlay.ExtraPoint);
        }
        else if (Result == FootballResult.Safety)
        {
            HomeOffense = BallHome;
            Kickoff(20);
        }
        else
        {
            bool change = Returning || Kick || Result == FootballResult.Turnover;
            if (change) HomeOffense = !HomeOffense;
            Ready(change || Result == FootballResult.FirstDown);
        }
    }
}
