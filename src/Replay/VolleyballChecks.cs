using LockNine;
using static LockNine.VolleyballInput;

internal static class VolleyballChecks
{
    public static void Run()
    {
        BlockAndDig();
        SideOut();
        Finish();
        Console.WriteLine("PASS: beach volleyball contacts, blocks, rotations, deuce, deterministic rallies and rematch.");
    }

    private static VolleyballGame Serve()
    {
        var game = new VolleyballGame();
        for (int i = 0; i < 60; i++) game.Step(0, 0, 0);
        Check(game.Tick == 0 && game.Ball == VolleyballBall.Held && game.Players[game.Server].X < -8, "Opening serve");
        game.Step(0, 0, Pass);
        Check(game.Ball == VolleyballBall.Toss, "Missing service toss");
        Until(game, s => s.Ball == VolleyballBall.Serve);
        Check(game.BallPosition.Y > 2.5f && !game.HomePossession, "Serve never left the hand");
        return game;
    }

    private static void BlockAndDig()
    {
        var game = Serve();
        Until(game, s => s.Cue == VolleyballCue.Block);
        game.Step(0, 0, Block);
        Check(!game.Committed && game.Event == VolleyballEvent.Early, "Premature jump waited for an attack");
        Until(game, s => s.ContactTicks == 8);
        int blocker = game.Controlled;
        game.Step(0, 0, Block);
        Until(game, s => s.Ball == VolleyballBall.Block);
        Check(game.LastTouch == blocker && game.BallPosition.Y > 2.43f && !game.HomePossession, "Timed block failed");

        game = Serve();
        Until(game, s => s.Cue == VolleyballCue.Dig && s.ContactTicks == 8);
        int receiver = game.Controlled;
        game.Step(0, 0, Pass);
        Until(game, s => s.Cue == VolleyballCue.Set);
        Check(game.LastTouch == receiver && game.Controlled != receiver && game.Touches == 1, "Dig to teammate");
        Until(game, s => s.Cue == VolleyballCue.Spike);
        Check(game.Event == VolleyballEvent.Assist && game.Controlled == receiver && game.Touches == 2, "Partner set");
        Until(game, s => s.ContactTicks == 8);
        game.Step(0, 0, Pass);
        Until(game, s => s.Ball == VolleyballBall.Roll);
        Check(!game.HomePossession && game.Touches == 0, "Third contact did not return over the net");
    }

    private static void SideOut()
    {
        var game = Serve();
        Until(game, s => s.Phase == VolleyballPhase.Point);
        int server = game.Server;
        Check(game.SideOut && server >= 2 && game.AwayScore == 1, "Missed dig didn't change service");
        for (int i = 0; i < 120; i++) game.Step(0, 0, 0);
        Check(game.AwayScore == 1 && game.HomeScore == 0, "Dead ball scored again");
        game.Step(0, 0, Pass);
        Until(game, s => s.Cue == VolleyballCue.Pass && s.ContactTicks == 8);
        int receiver = game.Controlled;
        game.Step(0, 0, Pass);
        Until(game, s => s.Cue == VolleyballCue.Set && s.ContactTicks == 8);
        game.Step(0, 0, Set);
        Until(game, s => s.Cue == VolleyballCue.Spike && s.ContactTicks == 8);
        Check(game.LastTouch != receiver && game.Controlled == receiver && game.Event != VolleyballEvent.Assist,
            "Manual set didn't alternate players");
        game.Step(0, 1, Spike);
        Until(game, s => s.Ball == VolleyballBall.Spike);
        Check(game.Spot.Y > 2 && game.LastTouch == receiver && game.BallPosition.Y > 2.9f, "Spike ignored aim or jump");
    }

    private static void Finish()
    {
        var a = Serve();
        var b = Serve();
        bool deuce = false;
        int lastHome = 0, lastAway = 3;
        for (int i = 0; i < 180 * GameSession.TickRate && a.Phase != VolleyballPhase.Final; i++)
        {
            bool yieldPoint = a.AwayScore <= a.HomeScore && a.AwayScore < 6;
            VolleyballInput input = a.Phase != VolleyballPhase.Live ? Pass :
                yieldPoint || a.ContactTicks != 7 ? 0 : a.Cue switch
                {
                    VolleyballCue.Pass or VolleyballCue.Dig => Pass,
                    VolleyballCue.Set => Set,
                    VolleyballCue.Spike => Spike,
                    _ => 0,
                };
            a.Step(0, 0, input);
            b.Step(0, 0, input);
            Check(a.BallPosition == b.BallPosition && a.Controlled == b.Controlled &&
                a.HomeScore == b.HomeScore && a.AwayScore == b.AwayScore, "Volleyball replay diverged");
            if (a.Phase == VolleyballPhase.Live) continue;
            if (a.SideOut)
            {
                if (a.HomePossession) lastHome ^= 1;
                else lastAway ^= 1;
            }
            Check(a.Server == (a.HomePossession ? lastHome : lastAway), "Service order changed without a side-out");
            if (a is { HomeScore: 7, AwayScore: 6, Phase: VolleyballPhase.Point }) deuce = true;
        }
        Check(deuce && a is { HomeScore: 8, AwayScore: 6, Phase: VolleyballPhase.Final }, "Win by two");
        a.Step(0, 0, Pass);
        Check(a is { HomeScore: 0, AwayScore: 0, Phase: VolleyballPhase.Ready, Server: 0, Tick: 0 }, "Rematch");
    }

    private static void Until(VolleyballGame game, Func<VolleyballGame, bool> done)
    {
        for (int i = 0; i < 8 * GameSession.TickRate && !done(game); i++) game.Step(0, 0, 0);
        Check(done(game), $"Unexpected rally: {game.Phase}, {game.Ball}, {game.Event}");
    }

    private static void Check(bool valid, string message)
    {
        if (!valid) throw new InvalidOperationException(message);
    }
}
