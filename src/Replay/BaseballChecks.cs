using LockNine;
using static LockNine.BaseballInput;

internal static class BaseballChecks
{
    private const BaseballInput Press = BaseballInput.Action;

    public static void Run()
    {
        Count();
        Contact();
        Pitching();
        Finish();
        Console.WriteLine("PASS: baseball counts, contact, throws, runners, pitching, two innings and rematch.");
    }

    private static void Pitch(BaseballGame game, int? timing = null, bool power = false, bool send = false, BaseballInput call = 0)
    {
        game.Step(0, 0, Press);
        for (int i = 0; i < 900 && game.Phase == BaseballPhase.Live; i++)
        {
            var input = game.PhaseTick + 1 == game.SwingAt + timing ? (power ? PowerOrFirst : Press) :
                game.PlayTick == 10 ? (send ? Press : call) : 0;
            game.Step(0, 0, input);
        }
        Check(game.Phase != BaseballPhase.Live, "A pitch never resolved");
    }

    private static void Count()
    {
        var g = new BaseballGame();
        for (int i = 0; i < 60; i++) g.Step(0, 0, 0);
        Check(g.Tick == 0 && g.Batting && g.Players.Count(p => p.Active) == 10, "Opening lineup changed before play");
        Pitch(g);
        Check(g is { Strikes: 1, Event: BaseballEvent.Strike }, "Taking a strike");
        Pitch(g);
        Check(g is { Balls: 1, Strikes: 1, Event: BaseballEvent.Ball }, "Taking a ball");
        Pitch(g, -11);
        Pitch(g, -11);
        Check(g is { Balls: 1, Strikes: 2, Outs: 0, Event: BaseballEvent.Foul }, "Foul on two strikes retired the batter");
        Pitch(g, -30);
        Check(g is { Balls: 0, Strikes: 0, Outs: 1, Event: BaseballEvent.Strikeout }, "Strikeout did not reset the count");
    }

    private static void Contact()
    {
        var g = new BaseballGame();
        int hitter = g.Players[9].Number;
        Pitch(g, 0);
        Check(g.Bases == 1 && g.Players[10].Number == hitter && g.Players[9].Number != hitter, "Single lost the runner or batting order");
        g = new BaseballGame();
        Pitch(g, 0, send: true);
        Check(g is { Outs: 1, Bases: 0, Event: BaseballEvent.TagOut }, "Extra base ignored a throw beating the runner");
        g = new BaseballGame();
        Pitch(g, -4, power: true, send: true);
        Check(g is { Outs: 0, Bases: 2, Event: BaseballEvent.Double }, "Deep drive could not be stretched into a double");
        g = new BaseballGame();
        Pitch(g, -7);
        Check(g is { Outs: 1, Bases: 0, Event: BaseballEvent.FlyOut }, "Fly catch didn't retire the batter");
        g = new BaseballGame();
        Pitch(g, 8);
        Check(g is { Outs: 1, Bases: 0, Event: BaseballEvent.ForceOut }, "Grounder was not fielded and thrown to first");
    }

    private static BaseballGame TakeMound()
    {
        var game = new BaseballGame();
        for (int i = 0; i < 9; i++) Pitch(game, -30);
        Check(game is { Phase: BaseballPhase.Change, Batting: false, Controlled: 0, Outs: 0, Bases: 0 },
            "Three outs didn't put Harbor on defense");
        return game;
    }

    private static void Pitching()
    {
        var g = TakeMound();
        int fastball = g.PlateTick;
        g.Step(1, 1, Second);
        Check(g.Pitch == BaseballPitch.Curve && g.PlateTick > fastball && g.AimZ > 0 && g.AimY > .96f,
            "Pitch selection and aim did not change the delivery");
        g.Step(0, 0, Home);
        Check(g.Pitch == BaseballPitch.Changeup, "Could not select a changeup");
        g.Step(0, 0, PowerOrFirst);
        for (int i = 0; i < 25 && g.AwayScore == 0; i++)
        {
            for (int j = 0; j < 42; j++) g.Step(1, 0, 0);
            Check(!g.InZone, "Couldn't aim outside");
            Pitch(g);
        }
        Check(g is { Bases: 7, Runs: 1, AwayScore: 1, Event: BaseballEvent.Walk }, "Bases-loaded walk did not force in exactly one run");

        var auto = TakeMound();
        var manual = TakeMound();
        for (int i = 0; i < 4; i++)
        {
            Pitch(auto);
            Pitch(manual, call: Home);
        }
        Check(auto.Phase == BaseballPhase.Change && manual is { Outs: 2, Bases: 1, Event: BaseballEvent.Single },
            "Calling home instead of first didn't change the play");
    }

    private static void Finish()
    {
        var a = new BaseballGame();
        var b = new BaseballGame();
        for (int i = 0; i < 180 * GameSession.TickRate && a.Phase != BaseballPhase.Final; i++)
        {
            var input = a.Phase != BaseballPhase.Live ? Press : !a.Batting ? 0 :
                a.HomeScore == 0 ? (a.PhaseTick + 1 == a.SwingAt ? PowerOrFirst : 0) : a.PhaseTick == 8 ? Press : 0;
            a.Step(0, 0, input);
            b.Step(0, 0, input);
            Check(a.Phase == b.Phase && a.BallPosition == b.BallPosition && a.Bases == b.Bases &&
                a.HomeScore == b.HomeScore && a.AwayScore == b.AwayScore, "Baseball replay diverged");
        }
        Check(a is { Inning: 2, Phase: BaseballPhase.Final, HomeScore: 1 }, "Opening homer did not survive the full match");
        a.Step(0, 0, Press);
        Check(a is { Phase: BaseballPhase.Ready, Tick: 0, Inning: 1, Batting: true, HomeScore: 0, AwayScore: 0, Bases: 0 },
            "Rematch retained the previous game");
    }

    private static void Check(bool value, string message)
    {
        if (!value) throw new InvalidOperationException(message);
    }
}
