using System.Numerics;
using LockNine;

internal static class SoccerChecks
{
    public static void Run()
    {
        Movement();
        FinishAndSwitch();
        Boundaries();
        Offside();
        Challenges();
        FullMatch();
        Console.WriteLine("PASS: soccer elevens, dribbling, passing, tackles, saves, goals, restarts and deterministic full time.");
    }

    private static SoccerGame Open()
    {
        var game = new SoccerGame();
        game.Step(0, 0, 1);
        int receiver = game.TargetId;
        Check(game is { Phase: SoccerPhase.Live, Owner: -1, TargetId: >= 0 } &&
            game.Players[game.LastTouch].Pose == SoccerPose.Kick, "Kickoff did not release the ball");
        for (int i = 0; i < 60 && game.Owner < 0; i++) game.Step(0, 0, 0);
        Check(game.Owner == receiver && game.Controlled == receiver, "Kickoff didn't transfer control on reception");
        return game;
    }

    private static void Movement()
    {
        var game = new SoccerGame();
        int duration = game.ClockTicks;
        Wait(game, 120);
        Check(game is { Phase: SoccerPhase.Ready, Restart: SoccerRestart.Kickoff, RestartHome: true, Players.Count: 22 } &&
            game.ClockTicks == duration && game.Players.Count(p => p.Home) == 11 &&
            game.Players.DistinctBy(p => (p.Home, p.Number)).Count() == 22 &&
            game.Players.Count(p => p.Role == SoccerRole.GK) == 2 &&
            game.Players.All(p => p.Home ? p.X <= 52.5f : p.X >= 52.5f), "Illegal or unpaused opening formation");

        var run = Open();
        var jog = Open();
        int clock = run.ClockTicks;
        for (int i = 0; i < 30; i++)
        {
            run.Step(1, 0, 16);
            jog.Step(1, 0, 0);
        }
        var p = run.Players[run.Controlled];
        Check(run.ClockTicks == clock - 30 && p.Pose == SoccerPose.Dribble && MathF.Sin(p.Yaw) > .99f &&
            run.BallX > p.X && p.X > jog.Players[jog.Controlled].X + .8f &&
            run.Players.Count(q => q.Stride > 1) > 12, "Sprint, facing, ball control or off-ball movement failed");
    }

    private static SoccerGame Breakaway()
    {
        var game = Open();
        for (int i = 0; i < 20; i++) game.Step(1, 0, 16);
        game.Step(1, 0, 4);
        int target = game.TargetId;
        Check(target >= 0 && game.BallVx > 10 && game.BallVy > 0, "No through ball into space");
        float start = game.Players[target].X;
        for (int i = 0; i < 60 && game.Owner < 0; i++) game.Step(0, 0, 0);
        Check(game.Owner == target && game.Players[target].X > start + 1, "Forward didn't run onto the through ball");
        for (int i = 0; i < 300 && game.BallX < 91; i++) game.Step(1, 0, 16);
        Check(game.Owner == target && game.BallX >= 91, "Couldn't sprint into shooting range");
        return game;
    }

    private static void FinishAndSwitch()
    {
        var game = Breakaway();
        game.Step(1, -1, 2);
        Check(game is { Shot: true, Owner: -1, BallVz: < 0, BallVy: > 0 }, "Aimed shot didn't leave the foot");
        for (int i = 0; i < 60 && game.Phase == SoccerPhase.Live; i++) game.Step(0, 0, 0);
        int clock = game.ClockTicks;
        Wait(game, 180);
        Check(game is { Phase: SoccerPhase.Goal, HomeScore: 1, AwayScore: 0, HomePossession: true, BallX: > 105 } &&
            game.ClockTicks == clock && game.Players[game.LastTouch].Pose == SoccerPose.Celebrate,
            "Goal didn't count once and hold for replay");
        game.Step(0, 0, 1);
        Check(game is { Phase: SoccerPhase.Ready, Restart: SoccerRestart.Kickoff, RestartHome: false },
            "Conceding team didn't get the kickoff");
        game.Step(0, 0, 1);
        int old = game.Controlled;
        game.Step(0, 1, 17);
        Check(game.Controlled != old && game.Players[game.Controlled] is { Home: true, Vz: > 0 },
            "Couldn't switch and steer a defender");
    }

    private static void Boundaries()
    {
        var game = Open();
        for (int i = 0; i < 300 && game.Phase == SoccerPhase.Live; i++) game.Step(0, 1, 16);
        Check(game is { Restart: SoccerRestart.ThrowIn, RestartHome: false, BallZ: 34 }, "Bad touchline decision");
        game.Step(0, 0, 1);
        Check(game.BallY > 2 && game.BallVz < 0 && game.Players[game.LastTouch].Pose == SoccerPose.Throw,
            "Throw-in didn't re-enter the pitch from overhead");

        game = Breakaway();
        game.Step(0, 0, 2);
        bool parried = false;
        for (int i = 0; i < 120 && game.Phase == SoccerPhase.Live; i++)
        {
            game.Step(0, 0, 0);
            parried |= game.Players[game.LastTouch] is { Role: SoccerRole.GK, Pose: SoccerPose.Dive };
        }
        Check(parried && game is { Restart: SoccerRestart.Corner, RestartHome: true, HomeScore: 0 },
            "Keeper's parry didn't yield a corner");
        game.Step(0, 0, 1);
        for (int i = 0; i < 100 && game.Phase == SoccerPhase.Live; i++) game.Step(1, 0, 16);
        Check(game is { Restart: SoccerRestart.GoalKick, RestartHome: false, BallX: 99.5f } &&
            game.Players[game.Owner].Role == SoccerRole.GK, "Attacker dribbling over the end didn't yield a goal kick");
        game = Open();
        game.Step(0, -1, 8);
        Wait(game, 30);
        Check(game is { BallY: > 2, BallVz: < 0, Owner: -1 }, "Cross didn't lift toward the requested wing");
    }

    private static void Offside()
    {
        // Leave a runner beyond a pressing back line. Moving the last
        // defender after the pass must not change the ruling either way.
        foreach (bool legal in new[] { false, true })
        {
            var game = Open();
            foreach (var opponent in game.Players.Where(p => !p.Home && p.Role != SoccerRole.GK))
                opponent.Position = new(56, -25 + opponent.Id);
            var defender = game.Players[12];
            defender.Position = new(legal ? 70 : 56, 25);
            game.Players[9].Position = new(64, 4);
            game.Step(1, 0, 1);
            defender.Position = new(legal ? 56 : 70, 25);
            for (int i = 0; i < 100 && game.Owner < 0; i++) game.Step(0, 0, 0);
            Check(legal ? game.Owner == 9 : game is { Restart: SoccerRestart.Offside, RestartHome: false },
                "Offside was not judged at release");
        }
    }

    private static void Challenges()
    {
        foreach (bool late in new[] { false, true })
        {
            var game = Open();
            for (int i = 0; i < 180 && game.HomePossession; i++) game.Step(0, 0, 0);
            Check(game.Owner >= 11, "Mesa didn't press the idle dribbler");
            Wait(game, 10);
            var carrier = game.Players[game.Owner];
            var defender = game.Players[game.Controlled];
            var forward = Vector2.Normalize(new Vector2(game.BallX, game.BallZ) - carrier.Position);
            defender.Position = carrier.Position + forward * (late ? -.95f : 1.65f);
            game.Step(0, 0, late ? 4 : 2);
            Check(late ? game is { Restart: SoccerRestart.FreeKick, RestartHome: false } :
                game.Owner == defender.Id && defender.Pose == SoccerPose.Tackle, "Bad challenge outcome");
        }
    }

    private static void FullMatch()
    {
        var a = new SoccerGame();
        var b = new SoccerGame();
        int duration = a.ClockTicks;
        bool awayShot = false;
        for (int tick = 0; tick < duration + 600 && a.Phase != SoccerPhase.Final; tick++)
        {
            bool run = a.Phase == SoccerPhase.Live && a.HomePossession && a.Owner >= 0;
            float x = run ? 1 : 0, z = run ? -Math.Clamp(a.BallZ * .065f, -.7f, .7f) : 0;
            int action = a.Phase != SoccerPhase.Live ? 1 : !run ? 0 : a.Owner == 0 ? 1 : a.BallX > 88 ? 2 : 16;
            a.Step(x, z, action);
            b.Step(x, z, action);
            awayShot |= !a.HomePossession && a.Shot;
            Check(a.Phase == b.Phase && a.BallX == b.BallX && a.BallY == b.BallY && a.BallZ == b.BallZ &&
                a.Owner == b.Owner && a.Controlled == b.Controlled, "Soccer replay diverged");
        }
        Check(awayShot && a is { ClockTicks: 0, Phase: SoccerPhase.Final } && a.HomeScore == b.HomeScore &&
            a.AwayScore == b.AwayScore && a.Players.Select(p => (p.X, p.Z, p.Pose, p.Stride))
                .SequenceEqual(b.Players.Select(p => (p.X, p.Z, p.Pose, p.Stride))), "Match didn't finish reproducibly");
        a.Step(0, 0, 1);
        Check(a is { Phase: SoccerPhase.Ready, RestartHome: true, Tick: 0, HomeScore: 0, AwayScore: 0 } &&
            a.ClockTicks == duration, "Rematch retained match state");
    }

    private static void Wait(SoccerGame game, int ticks)
    {
        for (int i = 0; i < ticks; i++) game.Step(0, 0, 0);
    }

    private static void Check(bool ok, string message)
    {
        if (!ok) throw new InvalidOperationException(message);
    }
}
