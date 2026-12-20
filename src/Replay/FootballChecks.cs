using System.Numerics;
using LockNine;

internal static class FootballChecks
{
    public static void Run()
    {
        DepthCharts();
        PassingWindows();
        SafetyHelp();
        ChangeSides();
        GroundGame();
        Sideline();
        FullGame();
        Console.WriteLine("PASS: 11v11 depth charts, substitutions, routes, passing, defense, carries, downs, boundary rules and deterministic football finish/reset.");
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

        var fast = new FootballGame(false);
        var slow = new FootballGame(false);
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

        var manual = new FootballGame(false);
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
        var game = new FootballGame(false);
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
            Wait(game, 10);
            Check(game.BallY > 2 && qb.PoseTick > 0, "Expected a visible pass in flight");
            for (int i = 0; i < 120 && game.Carrier < 0; i++) Wait(game, 1);
            Check(game.Phase == FootballPhase.Live && game.Controlled == receiver.Id &&
                game.Carrier == receiver.Id && game.BallX > releaseX + 2, "No playable catch in stride");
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
        var game = new FootballGame(false);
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

    private static void ChangeSides()
    {
        var game = new FootballGame(false);
        int edge = game.Starter(true, 18);
        game.Substitute(18, edge);
        Action(game);
        Wait(game, 30);
        game.Step(0, 0, 2, false, false);
        Whistle(game);
        Check(game.Result == FootballResult.Interception && !game.Players[game.Carrier].Home,
            "An early throw into press coverage wasn't picked");
        Action(game);
        Check(!game.HomeOffense && game.Down == 1 && game.FirstDownX < game.LineX, "Mesa took over facing the wrong way");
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

    private static void GroundGame()
    {
        var game = new FootballGame(false);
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

        game = new(false);
        for (int down = 1; down <= 4; down++)
        {
            Action(game);
            Whistle(game);
            Check(game.Down == down && game.Gain < 0 &&
                game.Result == (down == 4 ? FootballResult.Turnover : FootballResult.Sack), "Sack/downs accounting failed");
            Action(game);
        }
        Check(!game.HomeOffense && game.FirstDownX == 0 && game.Down == 1, "Turnover on downs didn't set up goal to go");
        game = new(false);
        Action(game);
        for (int i = 0; i < 157; i++) game.Step(-1, 0, 0, false, true);
        Whistle(game);
        Check(game.Result == FootballResult.Safety && game.AwayScore == 2 && game.BallX is > -10 and < 0,
            "Sack in own end zone wasn't a safety");
    }

    private static void Sideline()
    {
        foreach (bool college in new[] { false, true })
        {
            var game = new FootballGame(college);
            Action(game);
            Wait(game, 100);
            game.Step(0, 0, 3, false, false);
            Whistle(game);
            Check(college ? game.Gain > 0 : game.Result == FootballResult.Incomplete, "Wrong feet-in-bounds rule");
            Action(game);
            Check(college ? game.LineZ < -6.6f : game.LineZ == 0 && game.LineX == 25 && game.Down == 2,
                "Sideline catch or incompletion spotted incorrectly");
        }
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
            int selection = snap ? 1 + snaps / 4 % 4 : a.PlayTick == 80 ? 1 + snaps % 4 : 0;
            a.Step(0, 0, selection, action, false);
            b.Step(0, 0, selection, action, false);
            if (a.Phase == FootballPhase.Whistle) snaps++;
            Check(a.Phase == b.Phase && a.Carrier == b.Carrier && a.BallX == b.BallX && a.BallZ == b.BallZ,
                "Identical football inputs diverged");
        }
        Check(a is { ClockTicks: 0, Phase: FootballPhase.Final, HomeScore: >= 7, AwayScore: >= 7 } &&
            a.HomeScore == b.HomeScore && a.AwayScore == b.AwayScore &&
            a.Players.Select(p => (p.X, p.Z, p.Pose)).SequenceEqual(b.Players.Select(p => (p.X, p.Z, p.Pose))),
            "The match didn't score and finish reproducibly at 0:00");
        Action(a);
        Check(a is { Phase: FootballPhase.Ready, HomeScore: 0, AwayScore: 0, HomeOffense: true, LineX: 25 } &&
            a.ClockTicks == duration, "Restart retained the previous match");
    }

    private static void Action(FootballGame game) => game.Step(0, 0, 0, true, false);

    private static void Wait(FootballGame game, int ticks)
    {
        for (int i = 0; i < ticks; i++) game.Step(0, 0, 0, false, false);
    }

    private static void Whistle(FootballGame game)
    {
        for (int i = 0; i < 600 && game.Phase == FootballPhase.Live; i++) Wait(game, 1);
        Check(game.Phase == FootballPhase.Whistle, "Play did not end");
    }

    private static void Check(bool success, string message)
    {
        if (!success) throw new InvalidOperationException(message);
    }
}
