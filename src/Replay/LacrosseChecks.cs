using System.Numerics;
using LockNine;

internal static class LacrosseChecks
{
    public static void Run()
    {
        FaceoffsAndChecks();
        PassingAndFinishing();
        AroundTheCage();
        FullMatch();
        Console.WriteLine("PASS: lacrosse faceoffs, checks, cradles, quick sticks, crease, saves, goals and rematch.");
    }

    private static LacrosseGame Draw(bool win = true)
    {
        var game = new LacrosseGame();
        game.Step(0, win ? -1 : 1, 1);
        Check(game is { Phase: LacrossePhase.Live, Ball: LacrosseBall.Draw, Owner: -1 }, "No contested faceoff");
        for (int i = 0; i < 30 && game.Owner < 0; i++) game.Step(0, 0, 0);
        Check(game.Owner >= 0 && game.HomePossession == win &&
            game.Players[game.Owner] is { Role: LacrosseRole.Midfield, Pose: LacrossePose.Scoop }, "Wrong faceoff winner");
        return game;
    }

    private static void FaceoffsAndChecks()
    {
        var game = new LacrosseGame();
        int duration = game.ClockTicks;
        for (int i = 0; i < 60; i++) game.Step(1, 0, 16);
        Check(game is { Phase: LacrossePhase.Ready, Players.Count: 20 } && game.ClockTicks == duration &&
            game.Players.GroupBy(p => p.Home).Count(team => team.Count() == 10 &&
                team.Count(p => p.Role == LacrosseRole.Keeper) == 1 && team.Select(p => p.Number).Distinct().Count() == 10) == 2,
            "Bad lineup or clock before the opening draw");

        game = Draw(false);
        int old = game.Controlled;
        game.Step(0, 0, 1);
        var defender = game.Players[game.Controlled];
        Check(defender.Home && old != defender.Id, "Switch did not select another defender");
        defender.Position = game.Players[game.Owner].Position - new Vector2(1.18f, 0);
        defender.Velocity = default;
        game.Step(0, 0, 2);
        Check(defender.Pose == LacrossePose.Check && game is { Ball: LacrosseBall.Loose, Owner: -1 },
            "Stick check did not knock the ball free");
        for (int i = 0; i < 20 && game.Owner < 0; i++) game.Step(0, 0, 0);
        Check(game.Owner == defender.Id && defender.Pose == LacrossePose.Scoop, "No pickup after the poke check");

        foreach (int action in new[] { 0, 4, 8 })
        {
            game = Draw();
            var carrier = game.Players[game.Owner];
            carrier.Velocity = default;
            game.Players[15].Position = carrier.Position + new Vector2(.9f, -.3f);
            for (int i = 0; i < 54; i++) game.Step(0, 0, i == 12 ? action : 0);
            Check(action switch
            {
                0 => !game.HomePossession,
                4 => game.Owner == carrier.Id && carrier.X > 52,
                _ => game.Owner == carrier.Id && game.Event == LacrosseEvent.Protected,
            }, "Dodge, protected cradle or defensive pressure did not affect a contested carry");
        }
    }

    private static void PassingAndFinishing()
    {
        foreach (bool quick in new[] { false, true })
        {
            var game = Draw();
            for (int i = 0; i < 22; i++) game.Step(1, 0, 16);
            var carrier = game.Players[game.Owner];
            Check(carrier.Pose == LacrossePose.Cradle && carrier.Vx > 7 && game.BallPosition.Y > 1.3f,
                "Sprint did not carry the ball in the crosse");
            game.Step(1, 0, 17);
            int receiver = game.Target;
            for (int i = 0; i < 12 && game.Owner >= 0; i++) game.Step(1, 0, 16);
            Check(game is { Ball: LacrosseBall.Pass, Owner: -1 } && game.BallVelocity is { X: > 15, Y: > 0 } &&
                game.Players[receiver].Role == LacrosseRole.Attack, "Aimed outlet did not launch downfield");
            if (quick) game.Step(1, -1, 2);
            for (int i = 0; i < 90 && game.Owner < 0; i++) game.Step(1, 0, 16);
            Check(game.Owner == receiver && game.Controlled == receiver, "No control transfer on catch");
            if (!quick) game.Step(1, 0, 2);
            bool shot = false;
            for (int i = 0; i < 60 && game.Phase == LacrossePhase.Live && game.HomePossession; i++)
            {
                game.Step(1, 0, 16);
                shot |= game.Ball == LacrosseBall.Shot;
            }
            Check(shot, "No overhand release");
            if (!quick)
            {
                Check(game is { HomeScore: 0, HomePossession: false, Event: LacrosseEvent.Save } &&
                    game.Players[game.Owner].Role == LacrosseRole.Keeper, "Keeper did not cover the middle");
                continue;
            }
            int clock = game.ClockTicks;
            for (int i = 0; i < 120; i++) game.Step(0, 0, 0);
            Check(game is { Phase: LacrossePhase.Goal, HomeScore: 1, AwayScore: 0, Ball: LacrosseBall.Net } &&
                game.ClockTicks == clock, "Aimed quick stick did not score once and stop the clock");
            game.Step(0, 0, 1);
            Check(game is { Phase: LacrossePhase.Ready, Owner: -1, Ball: LacrosseBall.Draw }, "Missing next faceoff");
        }

        var miss = Draw();
        miss.Step(1, -1, 2);
        for (int i = 0; i < 180 && miss.Phase == LacrossePhase.Live; i++) miss.Step(0, 0, 0);
        Check(miss is { Phase: LacrossePhase.Out, Event: LacrosseEvent.Backup, Owner: >= 0 }, "No backup on a missed shot");
        miss.Step(0, 0, 1);
        Check(miss is { Phase: LacrossePhase.Live, Ball: LacrosseBall.Carry }, "Failed to resume from the end line");
    }

    private static void AroundTheCage()
    {
        var goal = new Vector2(95 * .9144f, 0);
        foreach (bool pass in new[] { false, true })
        {
            var game = Draw();
            var carrier = game.Players[game.Owner];
            carrier.Position = new(82, 4);
            carrier.Velocity = default;
            for (int i = 0; i < 125; i++)
            {
                game.Step(i < 78 ? 1 : i < 112 ? 0 : -1, i >= 78 && i < 112 ? -1 : 0, 16);
                Check(Vector2.Distance(goal, carrier.Position) > 2.74f, "Carrier crossed the crease");
            }
            Check(game.Owner == carrier.Id && carrier.X > goal.X + 3 && MathF.Abs(carrier.Z) < 1,
                "Unable to take the ball behind the cage");
            game.Step(-1, pass ? -1 : 0, pass ? 1 : 2);
            int receiver = game.Target;
            for (int i = 0; i < 40 && game.Event != LacrosseEvent.Back && (!pass || game.Owner != receiver); i++)
                game.Step(0, 0, 0);
            Check(pass ? receiver >= 0 && game.Owner == receiver && game.Players[receiver].X < goal.X :
                game is { HomeScore: 0, Ball: LacrosseBall.Loose, Event: LacrosseEvent.Back },
                "Behind-goal feed or collision with the back mesh failed");
        }
    }

    private static void FullMatch()
    {
        var a = new LacrosseGame();
        var b = new LacrosseGame();
        int duration = a.ClockTicks;
        bool mesaShot = false;
        for (int i = 0; i < duration + 600 && a.Phase != LacrossePhase.Final; i++)
        {
            bool attack = a.Owner >= 0 && a.HomePossession;
            var p = a.Players[a.Controlled];
            int action = a.Phase != LacrossePhase.Live ? 1 : !attack ? 0 :
                p.X > 75 ? 2 : i % 24 == 0 || p.Role == LacrosseRole.Keeper ? 1 : 16;
            float x = attack ? 1 : 0, z = action == 2 ? -MathF.CopySign(1, p.Z) : 0;
            a.Step(x, z, action);
            b.Step(x, z, action);
            mesaShot |= !a.HomePossession && a.Ball == LacrosseBall.Shot;
            Check(a.Phase == b.Phase && a.Owner == b.Owner && a.BallPosition == b.BallPosition &&
                a.HomeScore == b.HomeScore && a.AwayScore == b.AwayScore, "Lacrosse replay diverged");
        }
        Check(mesaShot && a is { ClockTicks: 0, Phase: LacrossePhase.Final } &&
            a.Players.Select(p => (p.X, p.Z, p.Stride)).SequenceEqual(b.Players.Select(p => (p.X, p.Z, p.Stride))),
            "Match did not play to full time reproducibly");
        a.Step(0, 0, 1);
        Check(a is { Phase: LacrossePhase.Ready, Tick: 0, HomeScore: 0, AwayScore: 0 } && a.ClockTicks == duration,
            "Rematch retained previous match data");
    }

    private static void Check(bool ok, string message)
    {
        if (!ok) throw new InvalidOperationException(message);
    }
}
