using System.Numerics;
using LockNine;

internal static class FootballChecks
{
    public static void Run()
    {
        OpeningKick();
        DepthCharts();
        PassingWindows();
        SafetyHelp();
        ChangeSides();
        HarborPick();
        GroundGame();
        Sideline();
        KickingGame();
        Touchdowns();
        Techniques();
        ContestPass();
        FinalTry();
        FullGame();
        Console.WriteLine("PASS: 11v11 depth charts, routes, catches, tackles, returns, special teams, scoring, downs and deterministic football finish/reset.");
    }

    private static FootballGame Harbor(bool college = false)
    {
        var game = new FootballGame(college);
        Action(game);
        Whistle(game);
        Check(game.Result == FootballResult.KickReturn && game.Returning && !game.HomeOffense,
            $"Opening kick wasn't returned: {game.Result} at {game.BallX}, {game.BallZ}");
        Action(game);
        return game;
    }

    private static void OpeningKick()
    {
        var game = new FootballGame(false);
        Check(game is { Phase: FootballPhase.Ready, Play: FootballPlay.Kickoff, HomeOffense: false, LineX: 65 },
            "Expected Mesa to kick to Harbor from the 35");
        game.Step(0, 0, 6, true, false, power: 1, aim: 1);
        var kicker = game.Players[11];
        Wait(game, 12);
        Check(kicker is { Pose: FootballPose.Kick, PoseTick: 12 } && game.BallY > 1 &&
            game.TargetX is > 3 and < 7 && game.TargetZ == 0 && game.Carrier < 0,
            "CPU opening kick didn't travel down the middle to the five");
        float catchX = game.TargetX;
        FieldBall(game);
        Check(game.Returning && game.Controlled == game.Carrier && game.Players[game.Carrier].Home &&
            MathF.Abs(game.BallX - catchX) < .2f, "Harbor did not field the kick cleanly");
        Wait(game, 45);
        Check(game.Phase == FootballPhase.Live && game.Gain > 3, "No time to steer the opening return");
        Whistle(game);
        float end = game.BallX;
        Check(game.Gain == (int)MathF.Round(end - catchX), "Kick return used the kicking team's line for gain");
        Action(game);
        Check(game is { HomeOffense: true, Down: 1, Returning: false } && game.LineX == end,
            "Kick return did not give Harbor a new series at the spot");
    }

    private static void FieldBall(FootballGame game)
    {
        for (int i = 0; i < 360 && !game.Returning && game.Phase == FootballPhase.Live; i++) Wait(game, 1);
        Check(game is { Returning: true, Phase: FootballPhase.Live, Carrier: >= 0, TargetId: -1 },
            $"No playable {game.Play} return ({game.Result})");
    }

    // Finish the opening return at a chosen sideline spot without bypassing the rules for the next snap.
    private static FootballGame AtLine(float x, bool college = false)
    {
        var game = new FootballGame(college);
        Action(game);
        FieldBall(game);
        var runner = game.Players[game.Carrier];
        runner.Position = new(x, 26.65f);
        runner.Velocity = new(0, 8);
        game.Step(0, 1, 0, false, true);
        Action(game);
        Check(game.HomeOffense && game.LineX == x, "Wrong sideline spot");
        return game;
    }

    private static void DepthCharts()
    {
        foreach (bool college in new[] { false, true })
        {
            var game = new FootballGame(college);
            var replay = new FootballGame(college);
            foreach (bool home in new[] { true, false })
            {
                var team = game.Roster(home);
                Check(team.Count == (college ? 105 : 53) && team.SequenceEqual(replay.Roster(home)) &&
                    team.DistinctBy(p => p.Name).Count() == team.Count &&
                    team.DistinctBy(p => (p.Slot / 11, p.Number)).Count() == team.Count,
                    "Roster size, identity, jersey allocation or determinism failed");
                for (int slot = 0; slot < 22; slot++)
                {
                    var depth = team.Where(p => p.Slot == slot).ToArray();
                    Check(depth.Length >= 2 && depth[0].Number == game.Starter(home, slot) &&
                        depth[0].Pace != depth[1].Pace, "Missing starter or alternate at a position");
                }
            }
        }

        var fast = Harbor();
        var slow = Harbor();
        var wideouts = fast.Roster(true).Where(p => p.Slot == 2).OrderBy(p => p.Pace).ToArray();
        Reject<ArgumentOutOfRangeException>(() => fast.Substitute(22, 1));
        Reject<ArgumentOutOfRangeException>(() => fast.Substitute(2, fast.Starter(true, 0)));
        fast.Substitute(2, wideouts[^1].Number);
        slow.Substitute(2, wideouts[0].Number);
        foreach (var game in new[] { fast, slow }) game.Step(0, 0, (int)FootballPlay.Verticals, true, false);
        Reject<InvalidOperationException>(() => fast.Substitute(2, wideouts[0].Number));
        Wait(fast, 60);
        Wait(slow, 60);
        Check(fast.Players[2].Number == wideouts[^1].Number && fast.Players[2].X > slow.Players[2].X + 1 &&
            fast.RoutePoint(1, 1).X > slow.RoutePoint(1, 1).X + 1, "Substitution did not affect route and lead speed");

        var manual = Harbor();
        int back = manual.Roster(true).Last(p => p.Slot == 1).Number;
        manual.Substitute(1, back);
        manual.Step(0, 0, (int)FootballPlay.Dive, false, false);
        Check(manual.Starter(true, 1) == back && manual.Players[1].Number == back,
            "Power package replaced a manually selected back");
    }

    private static void Reject<T>(System.Action action) where T : Exception
    {
        try { action(); }
        catch (T) { return; }
        throw new InvalidOperationException("Accepted an invalid or unsafe substitution");
    }

    private static void PassingWindows()
    {
        var game = Harbor();
        Check(game is { HomeOffense: true, Down: 1, Phase: FootballPhase.Ready, Players.Count: 22 } &&
            game.Players.Count(p => p.Home) == 11, "Expected two elevens with Harbor breaking the huddle");
        foreach (var (play, read) in new[] { (FootballPlay.Cross, 1), (FootballPlay.Verticals, 2) })
        {
            var clock = game.ClockTicks;
            game.Step(0, 0, (int)play, false, false);
            var receiver = game.Players.Single(p => p.Target == read);
            var route = game.RoutePoint(read, 1);
            var qb = game.Players[game.Controlled];
            Check(game.Play == play && game.Players.Count(p => p.Target > 0) == 4, "Pass call lost a read");
            Action(game);
            Wait(game, 12);
            Check(qb.Vx < 0 && MathF.Sin(qb.Yaw) > .99f, "QB turned away during the drop");
            Wait(game, GameSession.TickRate - 12);
            Check(game.CanThrow && game.ClockTicks == clock - GameSession.TickRate &&
                game.Players.All(p => p.Stride > 0) && game.Players.Any(p => p.Pose == FootballPose.Block) &&
                Vector2.Distance(route, new(receiver.X, receiver.Z)) < 1, "Pocket or projected route broke down");
            float releaseX = receiver.X;
            game.Step(0, 0, read, false, false);
            Check(game.Carrier < 0 && game.TargetId == receiver.Id && qb.Pose == FootballPose.Throw &&
                MathF.Cos(qb.Yaw) * (receiver.Z - qb.Z) > 0, "Throw didn't face the intended side");
            var landing = new Vector2(game.TargetX, game.TargetZ);
            Wait(game, 10);
            Check(game.BallY > 2 && qb.PoseTick > 0, "Expected a visible pass in flight");
            for (int i = 0; i < 120 && game.Carrier < 0; i++) Wait(game, 1);
            Check(game.Phase == FootballPhase.Live && game.Controlled == receiver.Id &&
                game.Carrier == receiver.Id && game.BallX > releaseX + 2 &&
                Vector2.Distance(landing, receiver.Position) < 1.15f && game.TargetX == game.BallX &&
                game.TargetZ == game.BallZ, "No playable catch in stride");
            Whistle(game);
            Check(game.Result == FootballResult.FirstDown, "Open read did not move the chains");
            float end = game.BallX;
            Action(game);
            Check(game.Down == 1 && game.LineX == end && MathF.Abs(game.LineZ) is > 3 and < 3.1f,
                "Pro ball spot or new series was wrong");
        }
    }

    private static void SafetyHelp()
    {
        var game = Harbor();
        for (int snap = 0; snap < 2; snap++)
        {
            Action(game);
            Wait(game, GameSession.TickRate);
            game.Step(0, 0, 1, false, false);
            Whistle(game);
            if (snap == 0)
            {
                Check(game.Result == FootballResult.FirstDown, "Opening cross did not move the chains");
                Action(game);
            }
            else Check(game.Result != FootballResult.FirstDown, "Safety left the same crossing read open twice");
        }
    }

    private static FootballGame MesaPick()
    {
        var game = Harbor();
        Action(game);
        Wait(game, 30);
        game.Step(0, 0, 2, false, false);
        FieldBall(game);
        return game;
    }

    private static void ChangeSides()
    {
        var game = MesaPick();
        float caughtZ = game.BallZ;
        Wait(game, GameSession.TickRate);
        Check(game.Phase == FootballPhase.Live && game.HomeOffense && game.Gain > 5 &&
            MathF.Abs(game.BallZ - caughtZ) > .5f && game.Players[game.Controlled].Vx < 0,
            "Mesa's pick didn't leave room for a cut upfield and Harbor pursuit");
        Whistle(game);
        Check(game.Result == FootballResult.Interception && !game.Players[game.Carrier].Home,
            "An early throw into press coverage wasn't picked");
        Action(game);
        Check(!game.HomeOffense && game.Down == 1 && game.FirstDownX < game.LineX, "Mesa took over facing the wrong way");
        int edge = game.Starter(true, 18);
        game.Substitute(18, edge);
        Action(game);
        int defender = game.Controlled;
        game.Step(0, 1, 0, true, true);
        Check(game.Controlled != defender && game.Players[game.Controlled] is { Home: true, Vz: > 0 },
            "Could not switch and steer a defender");
        Whistle(game);
        Check(game.Players[game.Carrier].Role == FootballRole.RB, "CPU sweep didn't hand off");
        Action(game);
        Check(game.Players[7].Number == edge && game.Starter(true, 18) == edge, "Rotation displaced a pinned defender");
        var call = game.Play;
        var corner = game.Players.First(p => p.Home && p.Role == FootballRole.CB);
        float start = corner.X;
        game.Step(0, 0, (int)FootballDefense.Deep, false, false);
        Check(corner.X < start && game.Play == call && game.Phase == FootballPhase.Ready,
            "Deep coverage did not back up the corner or changed Mesa's play");
        game.Step(0, 0, (int)FootballDefense.Blitz, false, false);
        Check(game.Players[game.Controlled].Z < game.LineZ - 4, "The blitz never lined up outside the tackle");
        game.Step(0, 0, (int)FootballDefense.Match, false, false);
        Action(game);
        for (int i = 0; i < 180 && game.CanThrow; i++) Wait(game, 1);
        Check(game.Carrier < 0 && game.TargetId >= 11, "CPU QB didn't read the coverage");
        Whistle(game);
        Check(game.Carrier >= 11 && game.BallX < game.LineX, "Mesa's passing window was not playable");
    }

    private static void HarborPick()
    {
        var game = Harbor();
        game.Step(0, 0, 5, true, false);
        Whistle(game);
        // Stay in Match through Mesa's sweep, cross and verticals.
        for (int i = 0; i < 3; i++)
        {
            Action(game);
            Action(game);
            if (i < 2) Whistle(game);
        }
        FieldBall(game);
        Check(game.Play == FootballPlay.Verticals && !game.HomeOffense && game.Controlled == game.Carrier &&
            game.Players[game.Carrier].Home, "An unassisted pick didn't give Harbor control");
        Wait(game, 30);
        float z = game.BallZ;
        for (int i = 0; i < 45; i++) game.Step(1, -1, 0, false, true);
        Check(game.Phase == FootballPhase.Live && game.Gain > 6 && game.BallZ < z - 2,
            "Harbor couldn't steer the interception up the sideline");
        Whistle(game);
        float end = game.BallX;
        Check(game.Result == FootballResult.Interception, "Mesa didn't pursue the interception return");
        Action(game);
        Check(game.HomeOffense && game.LineX == end && game.Down == 1, "Wrong spot after Harbor's interception");
    }

    private static void GroundGame()
    {
        var game = Harbor();
        game.Step(0, 0, (int)FootballPlay.Dive, true, false);
        Wait(game, 24);
        Check(game.Players[game.Controlled].Role == FootballRole.RB && game.Controlled == game.Carrier,
            "Dive didn't transfer control to the back");
        Whistle(game);
        Check(game.Gain > 0, "Dive failed to hit the gap");
        Action(game);
        game.Step(0, 0, (int)FootballPlay.Cross, true, false);
        for (int i = 0; i < 60 && game.CanThrow; i++) game.Step(1, 0, 0, false, true);
        game.Step(1, 0, 1, false, true);
        Check(game.Phase == FootballPhase.Live && !game.CanThrow && game.BallX > game.LineX &&
            game.Players[game.Carrier].Role == FootballRole.QB, "A scramble beyond the line allowed a forward pass");

        game = Harbor();
        for (int down = 1; down <= 4; down++)
        {
            Action(game);
            Whistle(game);
            Check(game.Down == down && game.Gain < 0 &&
                game.Result == (down == 4 ? FootballResult.Turnover : FootballResult.Sack), "Sack/downs accounting failed");
            Action(game);
        }
        Check(!game.HomeOffense && game.FirstDownX == 0 && game.Down == 1, "Turnover on downs didn't set up goal to go");
        game = Harbor();
        Action(game);
        for (int i = 0; i < 157; i++) game.Step(-1, 0, 0, false, true);
        Whistle(game);
        Check(game.Result == FootballResult.Safety && game.AwayScore == 2 && game.BallX is > -10 and < 0,
            "Sack in own end zone wasn't a safety");
        Action(game);
        Check(game is { Play: FootballPlay.Kickoff, HomeOffense: true, LineX: 20 },
            "The team conceding the safety didn't free kick from its twenty");
    }

    private static void Sideline()
    {
        foreach (bool college in new[] { false, true })
        {
            var game = Harbor(college);
            float line = game.LineX;
            Action(game);
            Wait(game, 100);
            game.Step(0, 0, 3, false, false);
            Whistle(game);
            Check(college ? game.Gain > 0 : game.Result == FootballResult.Incomplete, "Wrong feet-in-bounds rule");
            Action(game);
            Check(college ? game.LineZ < -6.6f : game.LineZ == 0 && game.LineX == line && game.Down == 2,
                "Sideline catch or incompletion spotted incorrectly");

            game = Harbor(college);
            Action(game);
            Wait(game, 100);
            game.Step(0, 0, 3, false, false);
            while (game.Carrier < 0 && game.Phase == FootballPhase.Live && DistanceToLanding(game) > .8f)
                Wait(game, 1);
            var corner = game.Players[11];
            corner.Position = new(game.TargetX, -26.45f);
            corner.Velocity = default;
            game.Players[game.TargetId].Position = new(game.TargetX, -21);
            Wait(game, 3);
            Check(college ? game.Returning && game.Carrier == corner.Id : game.Result == FootballResult.Incomplete,
                "Interceptions didn't use the same feet-in-bounds rule as receptions");
        }
    }

    private static float DistanceToLanding(FootballGame game) =>
        Vector2.Distance(new(game.BallX, game.BallZ), new(game.TargetX, game.TargetZ));

    private static void KickingGame()
    {
        foreach (float aim in new[] { -1f, 1f })
        foreach (float power in new[] { 0f, 1f })
        {
            var game = AtLine(24, true);
            game.Step(0, 0, (int)FootballPlay.Punt, true, false, power: power, aim: aim);
            var target = new Vector2(game.TargetX, game.TargetZ);
            FieldBall(game);
            Check(game.HomeOffense && !game.Players[game.Carrier].Home && target.Y * aim > 20 &&
                (power == 0 ? target.X < 50 : target.X > 70) &&
                Vector2.Distance(target, new(game.BallX, game.BallZ)) < .2f,
                "An angled punt missed its power range or the returner couldn't get underneath it");
            int cover = game.Controlled;
            game.Step(0, -1, 0, true, true);
            Check(cover != game.Controlled && game.Players[game.Controlled].Home, "Couldn't switch punt coverage");
            Whistle(game);
            Check(game.Result == FootballResult.PuntReturn && game.Gain == (int)MathF.Round(target.X - game.BallX),
                $"Punt return credited the wrong yardage or team: {game.Result}, {game.Gain}");
            float spot = game.BallX;
            Action(game);
            Check(!game.HomeOffense && game.LineX == spot && game.Down == 1, "Punt didn't start a new Mesa series");
        }
        var punt = AtLine(60);
        punt.Step(0, 0, 5, true, false);
        Whistle(punt);
        Check(punt.Result == FootballResult.Touchback, "Punt through the end zone stayed live");
        Action(punt);
        Check(!punt.HomeOffense && punt.LineX == 80, "Punt touchback wasn't spotted at the twenty");

        foreach (var (power, aim, college) in new[] { (.8f, 0f, false), (.7f, 0f, false), (1f, -1f, true) })
        {
            var game = AtLine(70, college);
            game.Step(0, 0, 6, false, false);
            Check(game.KickDistance == 47 && game.Phase == FootballPhase.Ready, "Field goal distance missed the holder or end zone");
            game.Step(0, 0, 0, true, false, power: power, aim: aim);
            Whistle(game);
            bool good = power == .8f;
            Check(game.HomeScore == (good ? 3 : 0) && game.HomeOffense &&
                game.Result == (good ? FootballResult.FieldGoal : FootballResult.MissedKick),
                "Field goal didn't respect range and aim");
            Action(game);
            Check(good ? game is { HomeOffense: true, Play: FootballPlay.Kickoff, LineX: 35 } :
                !game.HomeOffense && game.LineX == (college ? 70 : 63) && game.Down == 1,
                "Wrong team or spot after field goal");
        }
        foreach (bool inRange in new[] { false, true })
        {
            var game = Mesa(inRange ? 24 : 70);
            for (int down = 1; down <= 3; down++) StopMesa(game);
            Check(game.Down == 4 && game.Play == (inRange ? FootballPlay.FieldGoal : FootballPlay.Punt),
                "Mesa didn't choose the right fourth-down kick");
            game.Step(0, 0, 1, true, false, power: 0, aim: 1);
            if (inRange)
            {
                Whistle(game);
                Check(game.AwayScore == 3 && game.Result == FootballResult.FieldGoal,
                    "CPU field goal was affected by the user's aim");
            }
            else
            {
                FieldBall(game);
                Check(game.Controlled == game.Carrier && game.Players[game.Carrier].Home,
                    "Harbor didn't get control on a Mesa punt");
            }
        }
    }

    private static FootballGame Mesa(float x)
    {
        var game = AtLine(x);
        game.Step(0, 0, 6, true, false, power: .1f);
        Whistle(game);
        Action(game);
        return game;
    }

    private static void StopMesa(FootballGame game)
    {
        Action(game);
        game.Players[game.Controlled].Position = game.Players[game.Carrier].Position;
        Wait(game, 1);
        Action(game);
    }

    private static void CrossGoal(FootballGame game)
    {
        var runner = game.Players[game.Carrier];
        runner.Position = new(runner.Home ? 99.95f : .05f, 0);
        runner.Velocity = new(runner.Home ? 8 : -8, 0);
        Wait(game, 1);
    }

    private static void Touchdowns()
    {
        foreach (bool college in new[] { false, true })
        {
            var game = new FootballGame(college);
            Action(game);
            FieldBall(game);
            CrossGoal(game);
            Check(game is { HomeScore: 6, HomeOffense: false, Returning: true, Result: FootballResult.Touchdown },
                "Return touchdown went to the kicking team or bundled an extra point");
            int clock = game.ClockTicks;
            Action(game);
            game.Step(0, 0, 1, false, false);
            Check(game.HomeOffense && game.Conversion && game.Play == FootballPlay.Cross &&
                game.LineX == (college ? 97 : 98), "Two-point snap not available on the correct line");
            game.Step(0, 0, 6, true, false, power: college ? .1f : 1);
            Check(game.Play == FootballPlay.ExtraPoint && game.KickDistance == (college ? 20 : 32),
                "Extra point didn't restore the kick spot");
            Whistle(game);
            Check(game.ClockTicks == clock && game.HomeScore == (college ? 6 : 7) &&
                game.Result == (college ? FootballResult.FailedTry : FootballResult.ExtraPoint),
                "Try ran the clock or didn't award exactly one point on a make");
            Action(game);
            Check(game is { Play: FootballPlay.Kickoff, HomeOffense: true, Conversion: false }, "No kickoff after try");
            Action(game);
            Whistle(game);
            Check(game.Result == FootballResult.Touchback, "Deep kickoff didn't yield a touchback");
            Action(game);
            Check(!game.HomeOffense && game.LineX == 75 && game.Down == 1, "Wrong kickoff touchback spot");
        }
        var run = AtLine(98);
        run.Step(0, 0, 4, true, false);
        Whistle(run);
        Check(run.HomeScore == 6 && run.Result == FootballResult.Touchdown, "Goal-line run didn't score six");
        Action(run);
        run.Step(0, 0, 4, true, false);
        Whistle(run);
        Check(run.HomeScore == 8 && run.Result == FootballResult.TwoPoint, "Two-point run scored like a touchdown");
        Action(run);
        run.Step(0, 0, 0, true, false, power: .65f);
        FieldBall(run);
        CrossGoal(run);
        Check(run.AwayScore == 6 && run.HomeOffense && run.Returning, "Mesa return touchdown credited Harbor");
        Action(run);
        Check(!run.HomeOffense && run.Conversion && run.Play == FootballPlay.Dive, "Mesa didn't try to tie on the conversion");

        var retreat = new FootballGame(false);
        Action(retreat);
        FieldBall(retreat);
        for (int i = 0; i < 140 && retreat.Phase == FootballPhase.Live; i++) retreat.Step(-1, 0, 0, false, true);
        Check(retreat is { Result: FootballResult.Safety, HomeOffense: false, AwayScore: 2 },
            "A returner who retreated out the back escaped a safety");
        Action(retreat);
        Check(retreat.HomeOffense && retreat.LineX == 20, "Return safety selected the wrong free-kick team");
    }

    private static void Techniques()
    {
        var quarterback = Harbor();
        Action(quarterback);
        Wait(quarterback, 40);
        quarterback.Step(0, 1, 0, false, false, 1);
        Check(quarterback.CanThrow && quarterback.Players[0].Pose == FootballPose.Juke,
            "Evasion behind the line disabled the passing game");
        quarterback.Step(0, 0, 1, false, false);
        Check(quarterback.Carrier < 0 && quarterback.Players[0].Pose == FootballPose.Throw,
            "Throw did not release from the moving pocket");

        var game = new FootballGame(false);
        Action(game);
        FieldBall(game);
        Wait(game, 10);
        var runner = game.Players[game.Carrier];
        var tackler = game.Players[11];
        tackler.Position = runner.Position;
        game.Step(1, 0, 0, false, true, 1);
        Check(game.Phase == FootballPhase.Live && runner.Pose == FootballPose.Juke && tackler.Pose == FootballPose.Down,
            "A timed juke didn't shake a tackler");
        Wait(game, 20);
        int recovery = game.Cooldown;
        game.Step(0, 0, 0, false, false, 1);
        Check(recovery > 1 && game.Cooldown == recovery - 1 && runner.Pose == FootballPose.Carry,
            "Juke could be chained during recovery");
        Wait(game, game.Cooldown);
        game.Step(0, 1, 0, false, true, 1);
        Check(runner.Pose == FootballPose.Juke && runner.Vz > 0, "Juke didn't recover or follow the stick");

        game = Mesa(70);
        Action(game);
        var defender = game.Players[game.Controlled];
        game.Step(0, 1, 0, false, true, 2);
        Check(defender.Pose == FootballPose.Dive && defender.Vz > 0, "Defensive dive wasn't directional");
        Wait(game, 24);
        Check(defender is { Pose: FootballPose.Dive, PoseTick: 24 } && game.Cooldown > 0 && defender.Vz < 5,
            "Missed dive didn't require recovery");
        Action(game);
        defender = game.Players[game.Controlled];
        runner = game.Players[game.Carrier];
        defender.Position = runner.Position + new Vector2(1.5f, 0);
        defender.Velocity = default;
        game.Step(-1, 0, 0, false, true, 2);
        Check(game.Result == FootballResult.Tackle && defender.Pose == FootballPose.Dive,
            "Dive didn't extend the tackle radius");
    }

    private static void ContestPass()
    {
        foreach (int technique in new[] { 2, 3 })
        {
            var game = Mesa(70);
            StopMesa(game);
            Action(game);
            for (int i = 0; game.CanThrow && i < 180; i++) Wait(game, 1);
            Check(game.Carrier < 0 && game.TargetId >= 11, "Expected a Mesa pass");
            while (game.Carrier < 0 && game.Phase == FootballPhase.Live &&
                DistanceToLanding(game) > (technique == 3 ? 5.7f : 3.5f)) Wait(game, 1);
            var defender = game.Players[game.Controlled];
            var target = new Vector2(game.TargetX, game.TargetZ);
            var direction = Vector2.Normalize(target - new Vector2(game.BallX, game.BallZ));
            defender.Position = target - direction * 2.4f;
            defender.Velocity = default;
            game.Step(direction.X, direction.Y, 0, false, true, technique);
            Check(defender.Pose == (technique == 3 ? FootballPose.Jump : FootballPose.Dive),
                "The pass defender didn't start the requested move");
            if (technique == 2)
            {
                Whistle(game);
                Check(defender.Pose == FootballPose.Dive && game.Result == FootballResult.Incomplete,
                    "A diving defender didn't knock the pass away");
            }
            else
            {
                FieldBall(game);
                Check(!game.HomeOffense && game.Controlled == game.Carrier && game.Carrier == defender.Id,
                    "The jumping Harbor defender didn't secure the pick");
                CrossGoal(game);
                Check(game.HomeScore == 6 && game.Result == FootballResult.Touchdown, "Harbor's pick-six failed");
                Action(game);
                Check(game.Conversion && game.HomeOffense, "Wrong team lined up for the try after a pick-six");
            }
        }

        var pick = MesaPick();
        Wait(pick, 30);
        // Run the nearest pursuer out of the play, then switch to the next one.
        for (int i = 0; i < 60; i++) pick.Step(0, 1, 0, false, true);
        int cover = pick.Controlled;
        Action(pick);
        Check(pick.Controlled != cover && pick.Players[pick.Controlled].Home, "Couldn't switch on a pick return");
        Whistle(pick);
        Check(pick.AwayScore == 6 && pick.HomeOffense && pick.Returning, "Mesa's pick-six failed");
        Action(pick);
        pick.Step(0, 0, 1, true, false, power: 0, aim: 1);
        Whistle(pick);
        Check(pick.Result == FootballResult.ExtraPoint && pick.AwayScore == 7, "CPU didn't kick its own extra point");
        Action(pick);
        Check(!pick.HomeOffense && pick.Play == FootballPlay.Kickoff, "Mesa didn't kick after the try");
    }

    private static void FinalTry()
    {
        var game = Harbor();
        // Hold the rush off until the final half-second, then step out to set up one last snap.
        foreach (var p in game.Players.Where(p => !p.Home)) p.SpeedScale = 0;
        Action(game);
        Wait(game, game.ClockTicks - 31);
        var qb = game.Players[game.Carrier];
        qb.Position = new(90, 26.65f);
        qb.Velocity = new(0, 8);
        game.Step(0, 1, 0, false, true);
        Action(game);
        Action(game);
        Wait(game, 30);
        Check(game is { Phase: FootballPhase.Live, ClockTicks: 0 }, "Clock expiration killed a live play");
        CrossGoal(game);
        Check(game is { Phase: FootballPhase.Whistle, HomeScore: 6 }, "No try after the final touchdown");
        Action(game);
        Action(game);
        Wait(game, 120);
        Check(game is { Phase: FootballPhase.Final, Conversion: true, HomeScore: 7, ClockTicks: 0 },
            "An untimed try didn't end the game at 0:00");
    }

    private static void FullGame()
    {
        var a = new FootballGame(false);
        var b = new FootballGame(false);
        int duration = a.ClockTicks, snaps = 0;
        for (int tick = 0; tick < duration + 30 * GameSession.TickRate && a.Phase != FootballPhase.Final; tick++)
        {
            bool snap = a.Phase == FootballPhase.Ready;
            bool action = snap || a.Phase == FootballPhase.Whistle;
            int selection = 0;
            if (snap && a.HomeOffense)
            {
                if (a.Conversion) selection = 6;
                else if (a.Down == 4) selection = a.LineX > 57 ? 6 : 5;
                else selection = 1 + snaps / 4 % 4;
            }
            // Throw the early contested read on the first series, then wait for routes to develop.
            if (a.HomeOffense && a.CanThrow && a.PlayTick == (snaps == 1 ? 30 : 80)) selection = 1 + snaps % 4;
            a.Step(0, 0, selection, action, false);
            b.Step(0, 0, selection, action, false);
            if (a.Phase == FootballPhase.Whistle) snaps++;
            Check(a.Phase == b.Phase && a.Result == b.Result && a.ClockTicks == b.ClockTicks &&
                a.Carrier == b.Carrier && a.BallX == b.BallX && a.BallZ == b.BallZ && a.BallY == b.BallY,
                "Identical football inputs diverged");
        }
        Check(a is { ClockTicks: 0, Phase: FootballPhase.Final, HomeScore: >= 7, AwayScore: >= 7 } &&
            a.HomeScore == b.HomeScore && a.AwayScore == b.AwayScore &&
            a.Players.Select(p => (p.X, p.Z, p.Pose)).SequenceEqual(b.Players.Select(p => (p.X, p.Z, p.Pose))),
            $"The match didn't score and finish reproducibly at 0:00: {a.HomeScore}-{a.AwayScore} {a.Phase}");
        Wait(a, 3);
        Check(a.Tick == b.Tick && a.Phase == FootballPhase.Final, "Final state advanced without a restart");
        Action(a);
        Check(a is { Phase: FootballPhase.Ready, Tick: 0, Cooldown: 0, HomeScore: 0, AwayScore: 0, HomeOffense: false,
            LineX: 65, Play: FootballPlay.Kickoff, Returning: false, Conversion: false } &&
            a.ClockTicks == duration, "Restart retained the previous match");
    }

    private static void Action(FootballGame game) => game.Step(0, 0, 0, true, false);

    private static void Wait(FootballGame game, int ticks)
    {
        for (int i = 0; i < ticks; i++) game.Step(0, 0, 0, false, false);
    }

    private static void Whistle(FootballGame game)
    {
        for (int i = 0; i < 1400 && game.Phase == FootballPhase.Live; i++) Wait(game, 1);
        Check(game.Phase == FootballPhase.Whistle, "Play did not end");
    }

    private static void Check(bool success, string message)
    {
        if (!success) throw new InvalidOperationException(message);
    }
}
