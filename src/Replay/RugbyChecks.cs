using System.Numerics;
using LockNine;

internal static class RugbyChecks
{
    public static void Run()
    {
        Passing();
        TackleAndContest();
        PuntAndTouch();
        TryAndConversion();
        FullTime();
        Console.WriteLine("PASS: rugby sevens, legal passing, rucks, kicks, tries, conversions and deterministic rematch.");
    }

    private static RugbyGame Receive()
    {
        var game = new RugbyGame();
        int clock = game.ClockTicks;
        Wait(game, 30);
        Check(game.Phase == RugbyPhase.Ready && game.ClockTicks == clock && game.Players.Count == 14 &&
            game.Players.Count(p => p.Home) == 7 && game.Players.DistinctBy(p => (p.Home, p.Number)).Count() == 14,
            "Bad sevens lineup or running pre-match clock");
        game.Step(0, 0, 1);
        int receiver = game.Target;
        Check(game is { Phase: RugbyPhase.Live, Ball: RugbyBall.Kickoff, Owner: -1, BallVx: < 0, BallVy: > 0 } &&
            game.TargetX < 40, "Mesa didn't kick beyond the 10 m line");
        Wait(game, game.FlightTicks);
        Check(game.Owner == receiver && game.Controlled == receiver && game.HomePossession,
            "Harbor failed to receive the kickoff");
        return game;
    }

    private static void Passing()
    {
        var shortPass = Receive();
        var skip = Receive();
        foreach (var game in new[] { shortPass, skip })
        {
            int passer = game.Owner;
            float line = game.Players[passer].X;
            game.Step(0, 1, game == skip ? 8 : 1);
            int target = game.Target;
            Check(game is { Ball: RugbyBall.Pass, Owner: -1, BallVx: <= 0, BallVz: > 0 } &&
                game.TargetX <= line && target != passer, "Forward pass or wrong wing");
            for (int i = 0; i < 75 && game.Owner < 0; i++) game.Step(0, 0, 0);
            Check(game.Owner == target && game.Controlled == target, "Pass didn't transfer control on the catch");
        }
        Check(skip.BallZ > shortPass.BallZ + 4, "Skip pass failed to find the wider runner");

        var blocked = Receive();
        int owner = blocked.Owner;
        foreach (var p in blocked.Players.Where(p => p.Home && p.Id != owner))
            p.Position.X = blocked.Players[owner].X + 1;
        blocked.Step(1, 0, 1);
        Check(blocked.Owner == owner && blocked.Event == RugbyEvent.NoSupport, "Could pass to an offside teammate");
    }

    private static void TackleAndContest()
    {
        foreach (bool secure in new[] { false, true })
        {
            var game = Receive();
            for (int i = 0; i < 120 && game.Owner >= 0; i++) game.Step(1, 0, 16);
            Check(game.Ball == RugbyBall.Ruck && game.Players[game.LastTouch].Pose == RugbyPose.Down &&
                game.Players.Any(p => p.Pose == RugbyPose.Tackle), "No tackle and contested breakdown");
            Wait(game, 46);
            if (secure) game.Step(0, 0, 2);
            for (int i = 0; i < 75 && game.Ball == RugbyBall.Ruck; i++) game.Step(0, 0, 0);
            Check(game.Owner >= 0 && game.HomePossession == secure &&
                game.Event == (secure ? RugbyEvent.Retained : RugbyEvent.Turnover), "Timed bind didn't decide the ruck");
            if (secure) continue;

            int old = game.Controlled;
            game.Step(0, 1, 1);
            Check(game.Controlled != old && game.Players[game.Controlled].Home, "Could not switch to another defender");
            Wait(game, 9);
            var carrier = game.Players[game.Owner];
            var defender = game.Players[game.Controlled];
            defender.Position = carrier.Position - new Vector2(1.75f, 0);
            defender.Recovery = 0;
            game.Step(0, 0, 2);
            Check(game.Ball == RugbyBall.Ruck && defender.Pose == RugbyPose.Tackle,
                "A well-timed defensive lunge didn't stop the ball carrier");
            Wait(game, 45);
            game.Step(0, 0, 2);
            Wait(game, 50);
            Check(game.HomePossession && game.Event == RugbyEvent.Turnover, "Couldn't steal the ball at the ruck");
        }
    }

    private static void PuntAndTouch()
    {
        var game = Receive();
        game.Step(1, 0, 4);
        Check(game is { Ball: RugbyBall.Punt, Owner: -1, BallVx: > 10 }, "Punt stayed in hand");
        Wait(game, game.FlightTicks / 2);
        Check(game.BallY > 5, "Punt didn't clear the defensive line");
        for (int i = 0; i < 280 && game.Owner < 0; i++) game.Step(0, 0, 0);
        Check(game.Owner >= 0 && game.BallX > 50, "Neither side chased down the kick");

        game = Receive();
        game.Players[game.Owner].Position.Y = 34.98f;
        game.Step(0, 1, 16);
        Check(game is { Phase: RugbyPhase.Touch, HomePossession: false, BallZ: 35 },
            "Carrying over the sideline didn't concede a lineout");
        game.Step(0, 0, 1);
        int target = game.Target;
        Check(game is { Ball: RugbyBall.Lineout, BallVz: < 0, BallVy: > 0 }, "No lineout throw");
        Wait(game, game.FlightTicks);
        Check(game.Owner == target && !game.HomePossession && game.BallZ < 30, "Jumper failed to gather the throw");
    }

    private static void TryAndConversion()
    {
        foreach (bool center in new[] { false, true })
        {
            var game = Receive();
            for (int tick = 1; tick <= 650 && game.Phase == RugbyPhase.Live; tick++)
                game.Step(1, 0, 16 | (tick == 35 ? 1 : tick == 82 ? 2 : 0));
            Check(game is { Phase: RugbyPhase.Try, HomeScore: 5, BallX: > 100, BallY: < .2f },
                "Running onto a lateral pass and stepping inside didn't finish with a grounded try");
            int clock = game.ClockTicks;
            game.Step(0, 0, 1);
            if (center) Wait(game, 47);
            game.Step(0, 0, 1);
            Check(game is { Phase: RugbyPhase.Conversion, Ball: RugbyBall.Conversion, Owner: -1, Locked: true },
                "Conversion didn't leave the foot");
            Wait(game, game.FlightTicks);
            Check(game.Phase == RugbyPhase.Result && game.HomeScore == (center ? 7 : 5) &&
                game.Made == center && game.ClockTicks == clock && game.BallY > 3,
                "Conversion failed to test the posts or ran down the clock");
            game.Step(0, 0, 1);
            Check(game.Phase == RugbyPhase.Ready && game.HomePossession, "The scoring side didn't restart");
        }
    }

    private static void FullTime()
    {
        var a = new RugbyGame();
        var b = new RugbyGame();
        int duration = a.ClockTicks;
        bool passed = false;
        for (int tick = 0; tick < duration + 4800 && a.Phase != RugbyPhase.Final; tick++)
        {
            int input = a.Phase is RugbyPhase.Live or RugbyPhase.Conversion ? 0 : 1;
            a.Step(0, 0, input);
            b.Step(0, 0, input);
            passed |= !a.HomePossession && a.Ball == RugbyBall.Pass;
            Check(a.BallX == b.BallX && a.BallY == b.BallY && a.BallZ == b.BallZ && a.Phase == b.Phase &&
                a.Owner == b.Owner && a.ClockTicks == b.ClockTicks && a.AwayScore == b.AwayScore, "Rugby replay diverged");
        }
        Check(passed && a is { Phase: RugbyPhase.Final, ClockTicks: 0, AwayScore: >= 5 },
            "Mesa didn't convert possession into points or the match didn't finish");
        a.Step(0, 0, 1);
        Check(a is { Phase: RugbyPhase.Ready, Tick: 0, HomeScore: 0, AwayScore: 0, HomePossession: false } &&
            a.ClockTicks == duration, "Rematch retained the previous game");
    }

    private static void Wait(RugbyGame game, int ticks)
    {
        for (int i = 0; i < ticks; i++) game.Step(0, 0, 0);
    }

    private static void Check(bool ok, string message)
    {
        if (!ok) throw new InvalidOperationException(message);
    }
}
