using System.Numerics;
using LockNine;
using static LockNine.BoxingInput;

internal static class BoxingChecks
{
    public static void Run()
    {
        MovementAndRange();
        Combinations();
        Defense();
        Knockdowns();
        Scorecards();
        Console.WriteLine("PASS: boxing footwork, punches, defense, counters, recovery, KO/TKO, judging and rematch.");
    }

    private static BoxingGame Start(int approach = 0)
    {
        var game = new BoxingGame();
        game.Step(0, 0, Jab);
        for (int i = 0; i < approach; i++) game.Step(1, 0, 0);
        return game;
    }

    private static BoxingGame Punch(int approach, BoxingInput input)
    {
        var game = Start(approach);
        game.Step(0, 0, input);
        Until(game, g => g.ImpactTick >= 0);
        Check(game.Attacker == 0, "Mesa beat the opening punch to contact");
        return game;
    }

    private static void MovementAndRange()
    {
        var g = new BoxingGame();
        g.Step(1, 1, Guard);
        var p = g.Players[0];
        Check(g.Tick == 0 && p.X < 0 && g.Players[1].X > 0 && p.Yaw == 0, "Ready stance moved before the bell");
        g.Step(0, 0, Jab);
        g.Step(float.NaN, float.PositiveInfinity, 0);
        for (int i = 0; i < 155; i++) g.Step(-1, 1, 0);
        Check(p.X < -2.5f && p.Z > 2.5f && p.Stride > 2 && p.Yaw < 0, "Could not circle back to the corner");

        var outside = Punch(0, Jab);
        var inside = Punch(38, Uppercut);
        Check(outside.Impact == BoxingImpact.Miss && outside.Players[1].Health == 100 &&
            outside.Players[0].Stamina < 100, "Whiff landed or cost no stamina");
        Check(Punch(24, Jab).Impact == BoxingImpact.Hit && Punch(24, Uppercut).Impact == BoxingImpact.Miss &&
            inside is { Impact: BoxingImpact.Hit, Punch: BoxingPunch.Uppercut }, "Reach did not favor the right punch");
        Check(Punch(36, Hook).Impact == BoxingImpact.Hit, "Hook missed inside its arc");
    }

    private static void Combinations()
    {
        var g = Start(30);
        var a = g.Players[0];
        var b = g.Players[1];
        g.Step(0, 0, Jab);
        Until(g, _ => a.PoseTick == a.Contact - 1);
        Check(b.Health == 100 && a.Landed == 0, "Jab scored during its wind-up");
        g.Step(0, 0, 0);
        Check(a.Landed == 1 && b.Stun > 0 && b.Health < 100, "Contact missed its animation tick");
        Until(g, _ => a.Duration - a.PoseTick == 7);
        g.Step(0, 0, Body | Cross);
        Check(a.Pose == BoxingPose.Jab && a.Thrown == 1, "Combination cancelled jab recovery");
        Until(g, _ => a.Landed == 2);
        Check(g is { Body: true, Punch: BoxingPunch.Cross } && a.Thrown == 2 && b.Stamina < 90,
            "Buffered body cross lost its target or had no effect on stamina");

        var normal = Punch(30, Cross);
        var loaded = Punch(30, Cross | Power);
        Check(loaded.Players[1].Health < normal.Players[1].Health && loaded.Players[0].Stamina < normal.Players[0].Stamina &&
            loaded.Players[0].Duration > normal.Players[0].Duration, "Power had no payoff or recovery cost");
        float spent = loaded.Players[0].Stamina;
        Until(loaded, s => s.Players[0].Stamina > spent + 5);
    }

    private static void Defense()
    {
        var high = Start();
        var low = Start();
        Until(high, g => g.ImpactTick >= 0, Guard);
        Until(low, g => g.ImpactTick >= 0, Guard | Body);
        Check(high.Impact == BoxingImpact.Block && high.Players[0].Health == 100 && high.Players[0].Stamina < 100,
            "Head guard did not absorb Mesa's jab");
        Check(low.Impact == BoxingImpact.Hit && low.Players[0].Health < 100, "Low guard also protected the head");

        var slip = Start();
        Until(slip, g => g.Players[1].Pose == BoxingPose.Jab);
        slip.Step(0, 0, Slip);
        Until(slip, g => g.ImpactTick >= 0);
        Check(slip.Impact == BoxingImpact.Slip && slip.Players[0].Health == 100, "Timed slip failed");
        slip.Step(0, 0, Cross);
        Until(slip, g => g.Attacker == 0);
        Check(slip.Impact == BoxingImpact.Counter && slip.Players[1].Stun > 0, "Slip did not open a counter");
    }

    private static void Knockdowns()
    {
        var g = Start();
        Until(g, s => s.Phase == BoxingPhase.Count);
        int clock = g.ClockTicks;
        Check(g.Down == 0 && g.Players[0].Knockdowns == 1, "Mesa failed to punish an idle player");
        Until(g, s => s.Count == 9);
        Check(g.ClockTicks == clock && g.Recovery == 0, "Count ran the round clock or recovered on its own");
        Until(g, s => s.Phase == BoxingPhase.Final);
        Check(g is { Result: BoxingResult.KO, Winner: 1, Count: 10 }, "Missed count did not end the bout");
        g.Step(0, 0, Jab);
        Check(g is { Tick: 0, Phase: BoxingPhase.Ready, Down: -1, ImpactTick: -1, Winner: -1 } &&
            g.Players.All(p => p.Health == 100 && p.Thrown == 0 && p.Knockdowns == 0), "Rematch retained damage or stats");
        g.Step(0, 0, Jab);
        for (int fall = 1; fall <= 2; fall++)
        {
            Until(g, s => s.Phase == BoxingPhase.Count);
            Check(fall > 1 || g.ClockTicks == clock, "The same opening inputs diverged on rematch");
            clock = g.ClockTicks;
            for (int i = 0; i < 300; i++) g.Step(0, 0, i % 22 == 0 ? Jab : 0);
            Check(g.Phase == BoxingPhase.Count && g.Recovery == 1, "Recovery ignored taps or skipped the mandatory count");
            Until(g, s => s.Players[0].Pose == BoxingPose.Rise);
            Until(g, s => s.Phase == BoxingPhase.Live);
            Check(g.ClockTicks == clock && g.Players[0].Health > 0, "Round did not resume after standing up");
        }
        Until(g, s => s.Phase == BoxingPhase.Final);
        Check(g.Result == BoxingResult.TKO && g.Players[0].Knockdowns == 3, "Third knockdown was not a stoppage");
    }

    private static void Scorecards()
    {
        var g = Start();
        var replay = Start();
        var a = g.Players[0];
        var b = g.Players[1];
        bool lowBlock = false;
        for (int i = 0; i < 4 * BoxingGame.RoundTicks && g.Phase != BoxingPhase.Final; i++)
        {
            var move = Vector2.Zero;
            BoxingInput input = b.PoseTick > 0 && b.PoseTick < b.Contact ? Guard | (b.Body ? Body : 0) : 0;
            if (g.Phase == BoxingPhase.Break) input = Jab;
            else if (g.Phase == BoxingPhase.Live)
            {
                // Win the first with a knockdown, concede the second, edge the third with a jab.
                if (g.Round == 1 && b.Knockdowns == 0)
                {
                    var gap = b.Position - a.Position;
                    if (gap.Length() > .87f) move = gap;
                    if (g.ImpactTick == g.Tick && g.Attacker == 1) input = Uppercut;
                }
                if (g.Round == 2 && b.RoundLanded == 0) input = 0;
                if (g.Round == 3 && g.PhaseTick < 28) move = Vector2.UnitX;
                if (g.Round == 3 && g.PhaseTick == 28) input = Jab;
            }
            g.Step(move.X, move.Y, input);
            replay.Step(move.X, move.Y, input);
            Check(g.Phase == replay.Phase && g.ImpactTick == replay.ImpactTick && a.Position == replay.Players[0].Position &&
                b.Position == replay.Players[1].Position && b.Health == replay.Players[1].Health, "Boxing replay diverged");
            Check(Vector2.Distance(a.Position, b.Position) >= .71f && g.Players.All(p => Math.Abs(p.X) < 3.05f && Math.Abs(p.Z) < 3.05f),
                "Boxers overlapped or crossed the ropes");
            if (g.Impact == BoxingImpact.Block && g.Body && g.Attacker == 1) lowBlock = true;
            if (g.Phase == BoxingPhase.Break && g.Round == 1)
                Check(g.HomeScore == 10 && g.AwayScore == 8 && b.Knockdowns == 1, "Knockdown missing from the first card");
        }
        Check(lowBlock && g is { Result: BoxingResult.Decision, Round: 3, Winner: 0, ClockTicks: 0, HomeScore: 29, AwayScore: 27 },
            "Three rounds of clean punches and low blocks were not judged correctly");
    }

    private static void Until(BoxingGame game, Func<BoxingGame, bool> done, BoxingInput input = 0)
    {
        for (int i = 0; i < BoxingGame.RoundTicks && !done(game); i++) game.Step(0, 0, input);
        Check(done(game), $"Unexpected bout: {game.Phase}, {game.Impact} at {game.Tick}");
    }

    private static void Check(bool ok, string message)
    {
        if (!ok) throw new InvalidOperationException(message);
    }
}
