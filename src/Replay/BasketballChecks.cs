using System.Numerics;
using LockNine;
using static LockNine.BasketballInput;

internal static class BasketballChecks
{
    public static void Run()
    {
        Possession();
        Shooting();
        Defense();
        Finish();
        Console.WriteLine("PASS: basketball spacing, passing, defense, shot timing, rebounds, clocks and rematch.");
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

        game = Open();
        for (int i = 1; i <= 74; i++) game.Step(1, 0, i == 3 ? Cross | Sprint : Sprint);
        game.Step(1, 0, Shoot | Sprint);
        Wait(game, 20);
        Check(game is { HomeScore: 2, Event: BasketballEvent.Dunk }, "An open sprint to the rim did not finish");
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
