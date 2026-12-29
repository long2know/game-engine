using System.Numerics;
using LockNine;
using static LockNine.HandballInput;

internal static class HandballChecks
{
    public static void Run()
    {
        PassingAndFootwork();
        FinishingAndDefense();
        FullMatch();
        Console.WriteLine("PASS: team handball throws, steps, dribble, areas, saves, steals, blocks and rematch.");
    }

    private static HandballGame Open()
    {
        var game = new HandballGame();
        Wait(game, 5);
        Check(game.Phase == HandballPhase.Ready && game.ClockTicks == 180 * GameSession.TickRate &&
              game.Players.Count == 14 && game.Players.Count(p => p.Home) == 7 &&
              game.Players.Count(p => p.Keeper) == 2, "Handball opening lineup or stopped clock");
        game.Step(0, 0, Pass);
        return game;
    }

    private static void PassingAndFootwork()
    {
        var game = Open();
        game.Step(0, -1, Pass);
        int target = game.Target;
        Wait(game, 8);
        Check(game.Ball == HandballBall.Pass && game.Owner == -1 && target > 0 && game.Players[target].Z < 0,
            "Pass did not follow the requested lane");
        Wait(game, 25);
        Check(game.Owner == target && game.Controlled == target && game.BallPosition.Y > 1,
            "Receiver did not take control in hand");

        game = Open();
        for (int i = 0; i < 60 && game.Phase == HandballPhase.Live; i++) game.Step(-1, 0, Sprint);
        Check(game is { Phase: HandballPhase.Whistle, Event: HandballEvent.Steps }, "Carrying beyond three steps");
        game.Step(0, 0, Pass);
        Check(!game.HomePossession && game.Owner >= 7, "Steps failed to give Mesa the free throw");

        game = Open();
        game.Step(-1, 0, Dribble);
        float low = 2, high = 0;
        for (int i = 0; i < 70; i++)
        {
            game.Step(-1, 0, Sprint);
            low = Math.Min(low, game.BallPosition.Y);
            high = Math.Max(high, game.BallPosition.Y);
        }
        Check(low < .14f && high > 1.18f && game.Steps == 0 && game.Players[0].X < 23,
            "Dribble did not free the runner or reach the floor");
        game.Step(0, 0, Dribble);
        Wait(game, 26);
        Check(game.Ball == HandballBall.Held && game.Dribbled, "Didn't gather the bounce");
        game.Step(0, 0, Dribble);
        Check(game is { Phase: HandballPhase.Whistle, Event: HandballEvent.DoubleDribble }, "Illegal second dribble");

        game = Open();
        Wait(game, 3 * GameSession.TickRate);
        Check(game is { Phase: HandballPhase.Whistle, Event: HandballEvent.Time }, "No three-second violation");
    }

    private static void FinishingAndDefense()
    {
        var game = Open();
        game.Step(0, 0, Jump);
        Wait(game, 18);
        Check(game.Ball == HandballBall.Shot && game.Players[0].Lift > .55f && game.BallPosition.Y > 2.3f &&
              game.Players[0].X < 34, "Missing aerial release outside the goal area");
        Wait(game, 35);
        Check(game is { Phase: HandballPhase.Goal, HomeScore: 1, AwayScore: 0 }, "Open far-post shot didn't score");
        var clock = game.ClockTicks;
        Wait(game, 55);
        Check(game.HomeScore == 1 && game.ClockTicks == clock && game.BallPosition.Y < .2f,
            "Goal didn't settle with a stopped clock");
        game.Step(0, 0, Pass);
        int before = game.Controlled;
        game.Step(0, 0, Pass);
        Check(!game.HomePossession && game.Controlled != before, "Failed to switch on the throw-off");
        Wait(game, 6);
        var defender = game.Players[game.Controlled];
        defender.Position = new Vector2(game.BallPosition.X - .65f, game.BallPosition.Z);
        game.Step(0, 0, Shoot);
        Wait(game, 3);
        Check(game.Owner == defender.Id && game.HomePossession && game.Event == HandballEvent.Steal,
            "A timed steal at the ball failed");

        game = Open();
        game.Step(0, 0, Shoot);
        Wait(game, 42);
        Check(game.Event == HandballEvent.Save && game.Owner >= 0 && game.Players[game.Owner].Keeper,
            "Keeper failed to take the low shot");
        Wait(game, 65);
        Check(!game.HomePossession && game.Owner is >= 7 and < 13, "No outlet after keeper save");

        game = Open();
        game.Step(0, 0, Jump);
        Wait(game, 18);
        var blocker = game.Players[7];
        blocker.Position = new Vector2(game.BallPosition.X + .51f, game.BallPosition.Z);
        blocker.Animate(HandballPose.Block, 32);
        blocker.PoseTick = 15;
        game.Step(0, 0, 0);
        Check(game.Ball == HandballBall.Loose && game.Event == HandballEvent.Block,
            "Raised block didn't deflect the shot");
        Wait(game, 112);
        Check(game.Owner >= 0 && game.HomeScore == 0, "Deflection wasn't recovered");
    }

    private static void FullMatch()
    {
        var a = Open();
        var b = Open();
        for (int i = 0; i < 190 * GameSession.TickRate && a.Phase != HandballPhase.Final; i++)
        {
            bool harbor = a.HomePossession && a.Owner >= 0;
            bool run = harbor && a.Players[a.Owner].X < 29.5f;
            HandballInput input = a.Phase != HandballPhase.Live ? Pass : !harbor ? 0 :
                a.Players[a.Owner].Keeper ? Pass : !run ? Jump : a.Dribbled ? Sprint : Dribble;
            a.Step(run ? 1 : 0, 0, input);
            b.Step(run ? 1 : 0, 0, input);
            Check(a.BallPosition == b.BallPosition && a.Owner == b.Owner && a.HomeScore == b.HomeScore &&
                  a.AwayScore == b.AwayScore && a.ClockTicks == b.ClockTicks, "Handball replay diverged");
            foreach (var p in a.Players)
            {
                float x = Math.Min(p.X, 40 - p.X), z = Math.Max(0, Math.Abs(p.Z) - 1.5f);
                Check(p.Keeper ? x < 6 : x * x + z * z >= 36, "Illegal entry into the goal area");
            }
        }
        Check(a is { Phase: HandballPhase.Final, HomeScore: > 0, AwayScore: > 0, ClockTicks: 0 },
            "Match didn't finish or rival failed to score");
        a.Step(0, 0, Pass);
        Check(a is { Phase: HandballPhase.Ready, Tick: 0, HomeScore: 0, AwayScore: 0, Owner: 0, Steps: 0 },
            "Handball rematch retained previous play");
    }

    private static void Wait(HandballGame game, int ticks)
    {
        for (int i = 0; i < ticks; i++) game.Step(0, 0, 0);
    }

    private static void Check(bool ok, string message)
    {
        if (!ok) throw new InvalidOperationException(message);
    }
}
