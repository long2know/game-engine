using LockNine;
using static LockNine.HockeyInput;

internal static class HockeyChecks
{
    public static void Run()
    {
        EdgesAndPassing();
        SaveAndCheck();
        GoalAndDraw();
        Finish();
        Console.WriteLine("PASS: hockey skating, passes, one-timers, saves, checks, boards, goals, faceoffs and rematch.");
    }

    private static HockeyGame Open()
    {
        var game = new HockeyGame();
        Wait(game, 30);
        Check(game.Phase == HockeyPhase.Ready && game.ClockTicks == GameSession.TickRate * 180 &&
            game.Players.Count(p => p.Home && !p.Goalie) == 5 && game.Players.Count(p => !p.Home && !p.Goalie) == 5 &&
            game.Players.Count(p => p.Goalie) == 2, "Hockey opening lineup or clock");
        game.Step(0, 0, Pass);
        int clock = game.ClockTicks;
        Wait(game, HockeyGame.DrawTicks);
        Check(game.Phase == HockeyPhase.Live && game.ClockTicks == clock && game.Owner == game.Controlled,
            "Opening draw did not give Harbor control before starting the clock");
        return game;
    }

    private static void EdgesAndPassing()
    {
        var game = Open();
        var p = game.Players[game.Controlled];
        for (int i = 0; i < 45; i++) game.Step(1, 0, Sprint);
        float speed = p.Vx, x = p.X;
        Wait(game, 12);
        Check(p.X > x + 1 && p.Vx < speed && p.Vx > speed * .7f, "A released stick did not glide");
        game.Step(0, 0, Stop);
        Wait(game, 15);
        Check(MathF.Abs(p.Vx) < .1f, "A hockey stop did not bite into the ice");

        game = Open();
        game.Step(0, -1, Pass);
        int receiver = game.Target;
        Check(game.Puck == HockeyPuck.Pass && receiver >= 0 && game.Players[receiver].Z < 0,
            "Pass ignored the indicated wing");
        for (int i = 0; i < 50 && game.Owner < 0; i++) game.Step(0, 0, 0);
        Check(game.Owner == receiver && game.Controlled == receiver, "Wing did not collect the pass");
        game.Step(0, 1, Deke);
        Check(game.Players[receiver].Vz > 3 && game.Owner == receiver, "Deke did not move the puck carrier laterally");

        game = Open();
        game.Step(0, 1, Pass);
        game.Step(1, 0, Shoot);
        for (int i = 0; i < 50 && game.Puck == HockeyPuck.Pass; i++) game.Step(0, 0, 0);
        Check(game is { Puck: HockeyPuck.Shot, Event: HockeyEvent.OneTimer, PuckVx: > 20 },
            "A queued shot did not release on the first touch");
    }

    private static HockeyGame Rush(float releaseX, float aimZ)
    {
        var game = Open();
        for (int i = 0; i < 180 && game.PuckX < releaseX; i++) game.Step(1, 0, Sprint);
        game.Step(1, aimZ, Shoot | Sprint);
        Check(game is { Puck: HockeyPuck.Shot, Owner: -1 }, "Shot failed to leave the stick");
        for (int i = 0; i < 50 && game.Puck == HockeyPuck.Shot; i++) game.Step(0, 0, 0);
        return game;
    }

    private static void SaveAndCheck()
    {
        var game = Rush(12, 0);
        Check(game is { Puck: HockeyPuck.Loose, Event: HockeyEvent.Save, PuckVx: < 0, HomeScore: 0 },
            "A long shot did not rebound off the goalie's pads");
        for (int i = 0; i < 90 && game.Owner < 0; i++) game.Step(0, 0, 0);
        Check(!game.HomePossession && game.Owner >= 0, "Mesa did not recover the rebound");
        int before = game.Controlled;
        game.Step(0, 0, Pass);
        var defender = game.Players[game.Controlled];
        Check(defender.Home && !defender.Goalie && defender.Id != before, "Switch did not select another skater");
        Wait(game, 10);
        defender.Position = new(game.PuckX, game.PuckZ + 1.1f);
        defender.Velocity = default;
        game.Step(0, 0, Shoot);
        Wait(game, 2);
        Check(game.Owner == defender.Id && game.Event == HockeyEvent.Check, "An in-range stick check did not win the puck");
    }

    private static void GoalAndDraw()
    {
        var game = Rush(19, -1);
        Check(game is { Phase: HockeyPhase.Goal, HomeScore: 1, AwayScore: 0 }, "Open wrist shot did not score");
        int clock = game.ClockTicks;
        Wait(game, 90);
        Check(game.ClockTicks == clock && game.HomeScore == 1, "Goal ran the clock or scored twice");
        game.Step(0, 0, Pass);
        Check(!game.HomePossession && game.Puck == HockeyPuck.Faceoff, "Mesa did not get the draw advantage");
        Wait(game, HockeyGame.DrawTicks - 4);
        game.Step(0, 0, Shoot);
        Wait(game, 3);
        Check(game.HomePossession && game.Owner == game.Controlled, "A timed draw did not win possession");
    }

    private static void Finish()
    {
        var game = Open();
        var replay = Open();
        bool rebound = false;
        for (int i = 0; i < 220 * GameSession.TickRate && game.Phase != HockeyPhase.Final; i++)
        {
            bool run = game.HomePossession && game.Owner >= 0;
            var buttons = game.Phase != HockeyPhase.Live ? Pass : !run ? 0 : game.PuckX > 17 ? Shoot : Sprint;
            game.Step(run ? 1 : 0, 0, buttons);
            replay.Step(run ? 1 : 0, 0, buttons);
            Check(game.PuckX == replay.PuckX && game.PuckZ == replay.PuckZ && game.Owner == replay.Owner &&
                game.HomeScore == replay.HomeScore && game.AwayScore == replay.AwayScore, "Hockey replay diverged");
            float x = MathF.Max(0, MathF.Abs(game.PuckX) - 22.5f), z = MathF.Max(0, MathF.Abs(game.PuckZ) - 6.5f);
            Check(x * x + z * z <= 7.5f * 7.5f, "Puck escaped the rounded rink");
            if (game is { Event: HockeyEvent.Boards, Puck: HockeyPuck.Loose } && z > 6.5f && game.PuckZ * game.PuckVz < 0)
                rebound = true;
        }
        Check(rebound && game is { Phase: HockeyPhase.Final, ClockTicks: 0, HomeScore: > 0, AwayScore: > 0 },
            "Missing board rebound, scoring threat or timed finish");
        game.Step(0, 0, Pass);
        Check(game is { Tick: 0, Phase: HockeyPhase.Ready, HomeScore: 0, AwayScore: 0, Owner: -1 },
            "Rematch kept the previous hockey game");
    }

    private static void Wait(HockeyGame game, int ticks)
    {
        for (int i = 0; i < ticks; i++) game.Step(0, 0, 0);
    }

    private static void Check(bool ok, string message)
    {
        if (!ok) throw new InvalidOperationException(message);
    }
}
