using LockNine;

internal static class MovementChecks
{
    private const double Dt = 1.0 / GameSession.TickRate;

    public static void Run(Scene scene)
    {
        CheckJump(scene);
        CheckCrouch(scene);
        if (scene.Hydraulics is not null) CheckBasin(scene);
        Console.WriteLine("PASS: queued jump, ceiling and floor contacts, held crouch, basin entry/exit, camera poses, and movement replay.");
    }

    private static void CheckJump(Scene scene)
    {
        var game = new GameSession(scene);
        var single = new GameSession(scene);
        var jump = new TickInput(0, 0, 0, 0, Buttons.Jump);
        var floor = game.World.Player.Y;
        Check(game.World.Grounded, "The entrance pose did not start grounded");
        game.Advance(Dt / 2, jump);
        Check(game.Tick == 0 && game.World.Player.Y == floor, "A jump ran before the next tick");
        game.Advance(3.5 * Dt, default);
        single.Advance(Dt, jump);
        single.Advance(3 * Dt, default);
        Check(game.Tick == 4 && !game.World.Grounded && game.World.Player.Y > floor &&
            game.InputLog() == single.InputLog(), "The jump edge was lost or repeated across a batch of ticks");

        for (var i = 0; i < GameSession.TickRate; i++)
        {
            game.Advance(Dt, i == 0 ? jump : default);
            single.Advance(Dt, default);
            Check(game.World.Player == single.World.Player && game.World.Player.Y >= floor,
                "A second jump changed the airborne path or the player fell through the floor");
        }
        Check(game.World.Grounded && game.World.Player.Y == floor, "The jump did not land back on the floor");
        game.Advance(Dt, jump);
        Check(!game.World.Grounded && game.World.Player.Y > floor, "A new jump was blocked after landing");
    }

    private static void CheckCrouch(Scene scene)
    {
        var testScene = scene with
        {
            Poses = [new(scene.Entrance, [0, World.EyeHeight, 0], 0, 0)],
            Objects = [
                new("floor", [0, -.05, -1.5], [4, .10, 6], true, false, 0),
                new("low-ceiling", [0, 1.41, -1.5], [3, .02, 1], true, false, 0),
            ],
            Activity = null,
        };
        var game = new GameSession(testScene);
        var crouch = new TickInput(0, 0, 0, 0, Buttons.Crouch);
        var walk = new TickInput(0, 1, 0, 0, Buttons.None);
        game.Advance(Dt / 2, crouch);
        game.Advance(Dt / 2, default);
        Check(!game.World.Crouched, "A crouch released before any tick was queued as an action");
        game.Advance(3 * Dt, crouch);
        Check(game.World.Crouched && game.World.CameraHeight < World.EyeHeight &&
            game.PreviousCameraHeight == game.World.CameraHeight, "A held crouch did not persist for every tick in the frame");
        game.Advance(Dt, default);
        Check(!game.World.Crouched && game.World.CameraHeight == World.EyeHeight &&
            game.PreviousCameraHeight < World.EyeHeight, "Standing did not retain the previous crouched camera height");
        game.Pause(true);
        Check(game.PreviousCameraHeight == game.World.CameraHeight, "Pause retained a stale camera height");
        game.Pause(false);

        Repeat(game, walk, 32);
        Check(game.World.Player.Z is > -1 and < -.6, "The standing player crossed the low opening");
        Repeat(game, walk with { Buttons = Buttons.Crouch }, 33);
        Check(game.World.Player.Z is > -2 and < -1, "The crouched player could not pass under the low ceiling");
        game.Advance(Dt, default);
        Check(game.World.Crouched, "Releasing crouch stood up into the ceiling");

        game.Advance(Dt, crouch with { Buttons = Buttons.Jump | Buttons.Crouch });
        Check(!game.World.Grounded && game.World.Player.Y > 0, "The crouched jump never lifted off");
        for (var i = 0; i < GameSession.TickRate; i++)
        {
            game.Advance(Dt, default);
            Check(game.World.Crouched && game.World.Player.Y >= 0 && game.World.Player.Y + game.World.CameraHeight < 1.40,
                "The crouched jump passed through the ceiling or the floor");
        }
        Repeat(game, walk, 55);
        Check(!game.World.Crouched && game.World.Grounded && game.World.Player.Z < -2,
            "The player did not stand up after clearing the ceiling");

        var log = game.InputLog();
        var playback = new GameSession(testScene);
        playback.LoadReplay(Replay.Load(log, testScene));
        for (var frame = 0; frame < 3 * game.Tick + 10 && !playback.ReplayDone; frame++)
            playback.Advance(1.0 / 144, crouch);
        Check(playback.ReplayDone && playback.Tick == game.Tick && playback.InputLog() == log &&
            playback.World.Player == game.World.Player && playback.World.CameraHeight == game.World.CameraHeight,
            "Jump and crouch replay changed when played at a different render rate");
    }

    private static void Repeat(GameSession game, TickInput input, int ticks)
    {
        for (var i = 0; i < ticks; i++) game.Advance(Dt, input);
    }

    private static void CheckBasin(Scene scene)
    {
        var fixture = Replay.Load(File.ReadAllText("tests/basin-traverse-replay.json"), scene);
        var game = new GameSession(scene);
        game.LoadReplay(fixture);
        for (int tick = 1; tick <= fixture.Inputs.Sum(run => run[0]); tick++)
        {
            game.Advance(Dt, default);
            var p = game.World.Player;
            if (tick == 42)
                Check(p.X is > 1.15 and < 1.24 && p.Y == 0, "Walking should stop against the visible west rim");
            if (tick == 112)
                Check(game.World.Grounded && p.X is > 1.95 and < 3.45 && Math.Abs(p.Y + .29) < .001,
                    "Jump-in should land on the submerged floor rather than an invisible blocker");
            if (tick == 152)
                Check(p.Z > .4 && Math.Abs(p.Y + .29) < .001, "The shallow basin floor must be walkable");
        }
        var end = game.World.Player;
        Check(game.World.Grounded && end.Z > 1.35 && end.Y == 0, "A jump should clear the south rim back onto the deck");
    }

    private static void Check(bool success, string message)
    {
        if (!success) throw new InvalidOperationException(message);
    }
}
