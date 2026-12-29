using System.Numerics;

namespace LockNine;

[Flags]
public enum BoxingInput { Jab = 1, Cross = 2, Hook = 4, Uppercut = 8, Guard = 16, Body = 32, Power = 64, Slip = 128 }
public enum BoxingPhase { Ready, Live, Count, Break, Final }
public enum BoxingResult { None, Decision, KO, TKO, Draw }
public enum BoxingImpact { None, Miss, Block, Slip, Hit, Counter }
public enum BoxingPunch { None, Jab, Cross, Hook, Uppercut }
public enum BoxingPose { Ready, Move, Guard, Slip, Jab, Cross, Hook, Uppercut, Hurt, Down, Rise, Win, Lose }

public sealed partial class BoxingGame
{
    private const int Hz = GameSession.TickRate;
    public const int Rounds = 3, RoundTicks = 60 * Hz;
    private int taps, riseAt;
    private Random random = null!;
    private Boxer Harbor => Players[0];
    private Boxer Mesa => Players[1];

    public IReadOnlyList<Boxer> Players { get; private set; } = null!;
    public int Tick { get; private set; }
    public BoxingPhase Phase { get; private set; }
    public int PhaseTick { get; private set; }
    public int ClockTicks { get; private set; }
    public int Round { get; private set; }
    public int HomeScore { get; private set; }
    public int AwayScore { get; private set; }
    public int Winner { get; private set; }
    public BoxingResult Result { get; private set; }
    public int Down { get; private set; }
    public int Count { get; private set; }
    public float Recovery { get; private set; }
    public int ImpactTick { get; private set; }
    public int Attacker { get; private set; }
    public BoxingImpact Impact { get; private set; }
    public BoxingPunch Punch { get; private set; }
    public bool Body { get; private set; }
    public float Power { get; private set; }

    public BoxingGame() => Reset();

    private void Reset()
    {
        random = new(627);
        Players = [new(0), new(1)];
        Tick = HomeScore = AwayScore = 0;
        Winner = -1;
        Result = BoxingResult.None;
        Round = 1;
        ClockTicks = RoundTicks;
        Separate(BoxingPhase.Ready);
    }

    private void Enter(BoxingPhase phase)
    {
        Phase = phase;
        PhaseTick = 0;
    }

    private void Separate(BoxingPhase phase)
    {
        Enter(phase);
        Down = ImpactTick = Attacker = -1;
        Count = taps = 0;
        Recovery = Power = 0;
        Impact = BoxingImpact.None;
        Punch = BoxingPunch.None;
        Body = false;
        foreach (var p in Players)
        {
            p.Position = new(p.Id == 0 ? -1.28f : 1.28f, 0);
            p.Yaw = p.Id == 0 ? 0 : MathF.PI;
            p.Velocity = default;
            p.Stride = p.Guard = p.CounterTicks = 0;
            p.Queued = 0;
            p.Animate(BoxingPose.Ready);
        }
        OpeningPlan();
    }

    public void Step(float x, float z, BoxingInput input)
    {
        bool action = input.HasFlag(BoxingInput.Jab);
        if (Phase is BoxingPhase.Ready or BoxingPhase.Break or BoxingPhase.Final)
        {
            if (!action) return;
            if (Phase == BoxingPhase.Final) { Reset(); return; }
            Tick++;
            if (Phase == BoxingPhase.Break)
            {
                Round++;
                ClockTicks = RoundTicks;
                foreach (var p in Players)
                {
                    p.RoundLanded = p.RoundDowns = p.RoundPoints = 0;
                    p.Stamina = Math.Min(100, p.Stamina + 65);
                    p.Health = Math.Min(100, p.Health + 22);
                }
            }
            Separate(BoxingPhase.Live);
            return;
        }

        Tick++;
        PhaseTick++;
        if (Phase == BoxingPhase.Count)
        {
            CountOut(action);
            return;
        }

        ClockTicks--;
        var stick = new Vector2(x, z);
        float length = stick.Length();
        stick = !float.IsFinite(length) || length < .1f ? default : stick / Math.Max(1, length);
        var gap = Mesa.Position - Harbor.Position;
        var forward = Vector2.Normalize(gap);
        var (move, buttons) = Opponent(-forward, gap.Length());
        Act(Harbor, forward, stick, input);
        Act(Mesa, -forward, move, buttons);
        Footwork();
        Exchange();
        // The bell never cuts short a count, even on the last tick of round three.
        if (Phase == BoxingPhase.Live && ClockTicks == 0) Bell();
    }

    private void Fall(Boxer fallen, Boxer standing)
    {
        Enter(BoxingPhase.Count);
        Down = fallen.Id;
        fallen.Knockdowns++;
        fallen.RoundDowns++;
        fallen.Animate(BoxingPose.Down, 36, body: Body, side: standing.Side);
        standing.Animate(BoxingPose.Ready);
        fallen.Velocity = standing.Velocity = default;
        fallen.Guard = standing.Guard = 0;
        // A tired Mesa needs more of the count, especially after a repeat knockdown.
        riseAt = (int)(Hz * (6.1f + 1.6f * (fallen.Knockdowns - 1) + .018f * (100 - fallen.Stamina) + Power));
    }

    private void CountOut(bool tap)
    {
        var fallen = Players[Down];
        var standing = Players[1 - Down];
        fallen.PoseTick++;
        standing.PoseTick++;
        var corner = standing.Position - fallen.Position;
        var retreat = Math.Min(1.65f / Hz, Math.Max(0, 2.25f - corner.Length()));
        standing.Move(InRing(standing.Position + Vector2.Normalize(corner) * retreat));
        if (fallen.RoundDowns >= 3)
        {
            if (PhaseTick >= Hz) Finish(standing.Id, BoxingResult.TKO);
            return;
        }
        if (fallen.Pose == BoxingPose.Rise)
        {
            if (fallen.PoseTick < fallen.Duration) return;
            fallen.Health = fallen.Knockdowns == 1 ? 48 : 38;
            foreach (var p in Players) p.Stamina = Math.Min(100, p.Stamina + 48);
            Separate(BoxingPhase.Live);
            if (ClockTicks == 0) Bell();
            return;
        }
        Count = PhaseTick / Hz;
        if (Count == 10)
        {
            Finish(standing.Id, BoxingResult.KO);
            return;
        }
        if (tap) taps++;
        Recovery = Math.Min(1, Down == 0 ? taps / (fallen.Knockdowns == 1 ? 8f : 12f) : PhaseTick / (float)riseAt);
        if (Count >= 7 && Recovery >= 1) fallen.Animate(BoxingPose.Rise, Hz);
    }

    private void Bell()
    {
        // Ten-point rounds: net knockdowns take precedence over clean scoring blows.
        int falls = Mesa.RoundDowns - Harbor.RoundDowns;
        int edge = falls != 0 ? falls : Harbor.RoundPoints - Mesa.RoundPoints;
        int margin = 1 + Math.Abs(falls);
        HomeScore += edge < 0 ? 10 - margin : 10;
        AwayScore += edge > 0 ? 10 - margin : 10;
        foreach (var p in Players)
        {
            p.Velocity = default;
            p.Guard = 0;
            p.Animate(BoxingPose.Ready);
        }
        if (Round < Rounds) Enter(BoxingPhase.Break);
        else if (HomeScore == AwayScore) Finish(-1, BoxingResult.Draw);
        else Finish(HomeScore > AwayScore ? 0 : 1, BoxingResult.Decision);
    }

    private void Finish(int winner, BoxingResult result)
    {
        Enter(BoxingPhase.Final);
        Winner = winner;
        Result = result;
        foreach (var p in Players)
        {
            p.Velocity = default;
            if (winner >= 0 && p.Id != Down) p.Animate(p.Id == winner ? BoxingPose.Win : BoxingPose.Lose);
        }
    }
}
