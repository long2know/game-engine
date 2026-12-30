using System.Numerics;
using LockNine;
using static LockNine.BasketballInput;

internal static class BasketballChecks
{
    public static void Run()
    {
        Possession();
        Shooting();
        Drives();
        BankLayup();
        DriveDefense();
        DriveClock();
        Defense();
        Finish();
        Console.WriteLine("PASS: basketball spacing, passing, defense, shot timing, runners, layups, dunks, rebounds, clocks and rematch.");
    }

    private static BasketballGame Open()
    {
        var game = new BasketballGame();
        Wait(game, 60);
        Check(game.Players.Count == 10 && game.Players.Count(p => p.Home) == 5 && game.ClockTicks == 180 * GameSession.TickRate,
            "Basketball opening lineup or clock");
        game.Step(0, 0, Pass);
        return game;
    }

    private static void Possession()
    {
        var game = Open();
        float high = 0, low = 2;
        for (int i = 0; i < 40; i++)
        {
            game.Step(0, 0, i == 0 ? Screen : 0);
            high = Math.Max(high, game.BallPosition.Y);
            low = Math.Min(low, game.BallPosition.Y);
        }
        Check(game.ScreenTicks > 0 && low < .2f && high > 1 && game.ShotTicks == 24 * GameSession.TickRate - 40,
            "Live dribble, screen or shot clock didn't advance");
        game.Step(0, -1, Pass);
        int target = game.Target;
        Check(game.Ball == BasketballBall.Pass && target > 0 && game.Players[target].Z < 0, "Pass ignored direction");
        for (int i = 0; i < 60 && game.Owner < 0; i++) game.Step(0, 0, 0);
        Check(game.Owner == target && game.Controlled == target && game.ShotTicks < 23 * GameSession.TickRate,
            "Pass failed to transfer control or incorrectly reset possession");
        for (int i = 0; i < 150 && game.Phase == BasketballPhase.Live; i++) game.Step(-1, 0, Sprint);
        Check(game is { Phase: BasketballPhase.Whistle, Event: BasketballEvent.Backcourt }, "Missed backcourt violation");
        game.Step(0, 0, Pass);
        Check(!game.HomePossession && game.Ball == BasketballBall.Pass && game.ShotTicks == 24 * GameSession.TickRate,
            "Wrong inbound after backcourt");

        game = Open();
        for (int i = 0; i < 90 && game.Phase == BasketballPhase.Live; i++) game.Step(0, 1, Sprint);
        Check(game is { Event: BasketballEvent.Out, Phase: BasketballPhase.Whistle }, "Dribbler walked through the sideline");
    }

    private static void Release(BasketballGame game, int ticks)
    {
        game.Step(0, 0, Shoot | Hold);
        Wait(game, ticks - 2, Hold);
        game.Step(0, 0, 0);
        Check(game.Ball == BasketballBall.Shot && game.Owner < 0, "Basketball did not leave the hand");
        for (int i = 0; i < 120 && game.Ball == BasketballBall.Shot; i++) game.Step(0, 0, 0);
    }

    private static void Shooting()
    {
        var game = Open();
        Release(game, BasketballGame.ReleaseTick);
        Check(game is { Phase: BasketballPhase.Basket, HomeScore: 3, AwayScore: 0 }, "Clean three didn't score");
        int clock = game.ClockTicks;
        Wait(game, 60);
        Check(game.HomeScore == 3 && game.ClockTicks == clock, "Score was counted twice or dead-ball clock ran");
        game.Step(0, 0, Pass);
        Check(game is { HomePossession: false, Phase: BasketballPhase.Live }, "Mesa didn't inbound after a make");

        game = Open();
        for (int i = 0; i < 17; i++) game.Step(1, 0, Sprint);
        Release(game, BasketballGame.ReleaseTick);
        Check(game.HomeScore == 2, "Inside-the-arc shot scored incorrectly");

        game = Open();
        Release(game, 21);
        Check(game is { Ball: BasketballBall.Loose, Phase: BasketballPhase.Live, HomeScore: 0 },
            "A short shot didn't bounce off the rim");
        for (int i = 0; i < 120 && game.Owner < 0; i++) game.Step(0, 0, 0);
        Check(game.Event == BasketballEvent.Rebound && game.Owner >= 0 &&
            game.ShotTicks == (game.HomePossession ? 14 : 24) * GameSession.TickRate, "Miss was not a live rebound");

        game = Open();
        game.Step(0, 0, Shoot | Hold);
        Wait(game, 15, Hold);
        game.Step(0, 0, Cancel);
        Check(game is { Charge: 0, Ball: BasketballBall.Handle }, "Cancel released a shot while pausing");
        game = Open();
        Wait(game, game.ShotTicks - BasketballGame.ReleaseTick - 1);
        Release(game, BasketballGame.ReleaseTick);
        Check(game is { HomeScore: 3, ShotTicks: 0, Phase: BasketballPhase.Basket },
            "A three released before the shot-clock buzzer was erased");
    }

    private static void Drives()
    {
        var game = Open();
        for (int i = 1; i <= 74; i++) game.Step(1, 0, i == 3 ? Cross | Sprint : Sprint);
        game.Step(1, 0, Shoot | Sprint);
        Wait(game, 60);
        Check(game is { HomeScore: 2, Event: BasketballEvent.Dunk }, "The original crossover drive no longer dunks");

        foreach (var kind in new[] { BasketballFinish.Runner, BasketballFinish.Layup, BasketballFinish.Dunk })
        {
            game = Open();
            var p = game.Players[0];
            var speed = kind == BasketballFinish.Dunk ? Sprint : 0;
            for (int i = 0; i < 90 && game.Preview != kind; i++) game.Step(1, 0, speed);
            Check(game.Preview == kind && game.Owner == p.Id, $"Opening drive never offered a {kind}");
            float start = p.X;
            game.Step(1, 0, Shoot | speed | Hold);
            Check(game.Finish == kind && game.Finisher == p.Id && game.Charge == 0, $"Drive became a set shot instead of {kind}");
            int release = game.FinishRelease;
            Wait(game, game.Takeoff, Hold);
            Check(p.X > start + .2f && game.Owner == p.Id && game.BallPosition.Y < 1.7f,
                $"Stopped before takeoff or lost the ball during {kind}");
            float plant = p.X;
            game.Step(0, 0, Pass | Cross);
            Wait(game, release - game.FinishTick - 1);
            Check(game.Owner == p.Id && game.BallPosition.Y > 2.3f && game.HomeScore == 0,
                $"Early release, interruption or score on {kind}");
            game.Step(0, 0, 0);
            Check(game.Owner < 0 && game.Ball == BasketballBall.Shot && p.X > plant + .35f,
                $"No forward motion or release on {kind}");
            if (kind == BasketballFinish.Dunk)
            {
                Check(game.BallPosition.Y > 3.17f && Math.Abs(game.BallPosition.X - 26.425f) < .15f,
                    "Dunk did not reach the rim with the ball above it");
                Wait(game, 7);
                Check(game.HomeScore == 2 && game.BallPosition.Y < 3.05f && p.Pose == BasketballPose.Dunk,
                    "Dunker celebrated before landing or did not put the ball through");
                Check(Vector2.Distance(p.Position, new(26.425f, 0)) > .4f, "Dunker swung through the net");
            }
            Wait(game, 65);
            Check(game.Finisher == -1 && game.HomeScore is 0 or 2, $"Unfinished or incorrectly scored {kind}");
            if (kind == BasketballFinish.Layup)
                Check(game is { Event: BasketballEvent.Layup, HomeScore: 2 }, "A lane drive did not score a layup");
        }
    }

    private static void BankLayup()
    {
        foreach (var side in new[] { -1, 1 })
        {
            var game = Open();
            var p = game.Players[game.Owner];
            p.Position = new(24.4f, side * 2.8f);
            p.Velocity = new(3, -side * 3);
            foreach (var defender in game.Players.Where(other => !other.Home))
                defender.Position = new(15, defender.Id - 7);
            game.Step(1, -side, Shoot);
            Check(game.Finish == BasketballFinish.Layup && game.FinishHand == side, "Layup didn't use the outside hand");
            Wait(game, game.FinishRelease);
            float peak = game.BallPosition.X;
            for (int i = 0; i < 40 && game.Ball == BasketballBall.Shot; i++)
            {
                game.Step(0, 0, 0);
                peak = Math.Max(peak, game.BallPosition.X);
            }
            Check(peak is > 26.6f and <= 26.681f && game.BallPosition.X < peak && game.HomeScore == 2,
                $"Angled layup did not bank off the glass: side {side}, peak {peak}, result {game.Event}/{game.HomeScore}");
        }
    }

    private static void DriveDefense()
    {
        foreach (bool timely in new[] { false, true })
        {
            var game = Open();
            for (int i = 0; i < 48; i++) game.Step(1, 0, Sprint);
            game.Step(1, 0, Sprint | Shoot);
            Wait(game, game.FinishRelease);
            // The center is on the ball's line. Only a jump already near its peak can reach it.
            var center = game.Players[9];
            center.Position = new(game.BallPosition.X + .24f, game.BallPosition.Z);
            center.Animate(BasketballPose.Contest, 30);
            center.PoseTick = timely ? 13 : 0;
            game.Step(0, 0, 0);
            if (timely)
            {
                Check(game is { Ball: BasketballBall.Loose, Event: BasketballEvent.Block, HomeScore: 0 },
                    "A timed rim contest couldn't block the dunk");
                for (int i = 0; i < 150 && game.Owner < 0; i++) game.Step(0, 0, 0);
                Check(game.Owner >= 0 && game.Event == BasketballEvent.Rebound && game.Finisher < 0,
                    "Blocked dunk did not stay live for a rebound");
            }
            else
            {
                Wait(game, 10);
                Check(game.HomeScore == 2, "A late jump blocked a ball above the defender's reach");
                game.Step(0, 0, Pass);
                Check(game.Finish == BasketballFinish.None && !game.HomePossession && game.Ball == BasketballBall.Pass,
                    "Quick inbound kept the old dunk animation");
            }
        }
    }

    private static void DriveClock()
    {
        var game = Open();
        Wait(game, game.ShotTicks - 8);
        var p = game.Players[game.Owner];
        p.Position = new(23.5f, 0);
        p.Velocity = new(6, 0);
        game.Step(1, 0, Shoot | Sprint);
        Check(game.Finish == BasketballFinish.Dunk, "Did not begin a late drive");
        Wait(game, 10);
        Check(game is { Phase: BasketballPhase.Whistle, Event: BasketballEvent.ShotClock, Finisher: -1, HomeScore: 0 },
            "An unreleased gather survived the buzzer");
    }

    private static void Defense()
    {
        var game = Open();
        game.Step(0, -1, Cross);
        Wait(game, 8);
        Check(game.Players[game.Owner].Z < -.3f, "Crossover didn't change direction");
        for (int i = 0; i < 24 * GameSession.TickRate && game.Phase == BasketballPhase.Live; i++)
            game.Step(0, 0, 0);
        Check(game is { Event: BasketballEvent.ShotClock, Phase: BasketballPhase.Whistle }, "Shot clock didn't turn over possession");
        game.Step(0, 0, Pass);
        Wait(game, 30);
        int before = game.Controlled;
        game.Step(0, 0, Pass);
        Check(game.Controlled != before && game.Players[game.Controlled].Home, "Switch didn't pick another defender");
        var defender = game.Players[game.Controlled];
        defender.Position = new Vector2(game.BallPosition.X, game.BallPosition.Z + .6f);
        game.Step(0, 0, Cross);
        Check(game is { HomePossession: true, Event: BasketballEvent.Steal } && game.Owner == defender.Id,
            "A timed reach at the ball failed to steal");
    }

    private static void Finish()
    {
        var a = Open();
        var b = Open();
        for (int i = 0; i < 190 * GameSession.TickRate && a.Phase != BasketballPhase.Final; i++)
        {
            BasketballInput buttons = a.Phase != BasketballPhase.Live ? Pass :
                !a.HomePossession || a.Owner < 0 ? 0 :
                a.Charge == 0 ? Shoot | Hold : a.Charge < BasketballGame.ReleaseTick - 1 ? Hold : 0;
            a.Step(0, 0, buttons);
            b.Step(0, 0, buttons);
            Check(a.BallPosition == b.BallPosition && a.Owner == b.Owner && a.ClockTicks == b.ClockTicks &&
                a.HomeScore == b.HomeScore && a.AwayScore == b.AwayScore, "Basketball replay diverged");
        }
        Check(a is { Phase: BasketballPhase.Final, ClockTicks: 0, HomeScore: > 0, AwayScore: > 0 },
            $"Basketball didn't finish with both teams scoring: {a.HomeScore}-{a.AwayScore} {a.Phase}");
        a.Step(0, 0, Pass);
        Check(a is { Tick: 0, Phase: BasketballPhase.Ready, Owner: 0, HomeScore: 0, AwayScore: 0, Charge: 0 },
            "Basketball rematch retained a previous play");
    }

    private static void Wait(BasketballGame game, int ticks, BasketballInput buttons = 0)
    {
        for (int i = 0; i < ticks; i++) game.Step(0, 0, buttons);
    }

    private static void Check(bool ok, string message)
    {
        if (!ok) throw new InvalidOperationException(message);
    }
}
