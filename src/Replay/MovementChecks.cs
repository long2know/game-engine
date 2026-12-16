using LockNine;

internal static class MovementChecks
{
    private const double Dt = 1.0 / GameSession.TickRate;

    public static void Run(Scene scene)
    {
        CheckJump(scene);
        CheckCrouch(scene);
        CheckSprint(scene);
        CheckDiagonalStep(scene);
        CheckSidewalks();
        CheckStreetGrade();
        CheckUnevenGround();
        CheckSunkenCourt();
        CheckWalkOffPlinth();
        if (scene.Hydraulics is not null) CheckBasin(scene);
        Console.WriteLine("PASS: queued jump, ceiling and floor contacts, held crouch and sprint, sidewalk crossings on foot and both bikes, basin entry/exit, camera poses, and movement replay.");
    }

    private static void CheckSunkenCourt()
    {
        var court = new SteppedCourt(12, 1, Math.PI / 2, 2, 3, 4, .4, .15, 10);
        var terrain = new HeightField(-10, -10, 40, 2, [0, 0, 0, 0], Court: court);
        var start = new Pose("landing", [23, World.EyeHeight, 1], 0, 0);
        var world = new World(new Scene(1, "court", start.Id, "meters", [start], [], null,
            Rules: "exploration", Terrain: terrain));
        world.Spawn(start);
        for (var i = 0; i < 80; i++)
        {
            world.Move(i < 40 ? -.12 : .12, 0, Dt);
            Check(world.Grounded, "Lost footing on a courtyard stair");
            if (i == 39) Check(Math.Abs(world.Player.Y + 1.5) < 1e-6, "The lower walk is not below the street");
        }
        Check(world.Player.Y == 0 && terrain.At(11, 1) == 0, "The court did not rejoin street grade");
        Check(Math.Abs(terrain.At(18, 7) + 1.05) < 1e-6, "The curved treads do not match the straight flight");
    }

    private static void CheckUnevenGround()
    {
        const string source = """
            {"version":1,"zone":"street","rules":"exploration","units":"meters","entrance":"foot",
             "poses":[{"id":"foot","eye":[-2,1.65,1.5],"yaw":1.5707963267948966,"pitch":0}],
             "objects":[],"terrain":{"minX":-2,"minZ":0,"spacing":2,"columns":2,"heights":[0,0,0,0],
             "detail":{"tiles":2,"steps":2,"offsets":{"2":[-40],"3":[30]}}}}
            """;
        var scene = Scene.Load(source);
        var world = new World(scene);
        world.Spawn(scene.Poses[0]);
        foreach (var expected in new[] { -.02, -.04, -.02, 0, .015, .03, .015, 0 })
        {
            world.Move(.25, 0, Dt);
            Check(world.Grounded && Math.Abs(world.Player.Y - expected) < 1e-8,
                "The walker did not follow the broken pavement across its shared tile edge");
        }
        try
        {
            Scene.Load(source.Replace("[-40]", "[-40,1]"));
            throw new InvalidOperationException("Accepted the wrong number of pavement heights");
        }
        catch (InvalidDataException) { }
    }

    private static void CheckWalkOffPlinth()
    {
        var top = new Pose("top", [0, World.EyeHeight + .42, 0], 0, 0);
        var world = new World(new Scene(1, "ruins", "top", "meters", [top],
            [new("court", [0, -.1, 0], [10, .2, 10], true, false, 0),
             new("plinth", [0, .21, 0], [1, .42, 1], true, false, .31)], null, Rules: "exploration"));
        world.Spawn(top);
        for (var i = 0; i < 60; i++) world.Move(0, -2.45 * Dt, Dt);
        Check(world.Grounded && world.Player.Y == 0 && world.Player.Z < -2.4,
            "Walking off a jumpable plinth trapped the player inside its side");
    }

    private static void CheckSidewalks()
    {
        // A rotated lamp island from Via della Conciliazione. The street is
        // only 82 mm lower even though the slab extends 134 mm underground.
        const double street = -3.15, top = street + .082;
        var slab = new Placement("Via / marciapiede 1/2", [12.6176, -3.176, 335.83153],
            [2.68, .216, 17.16], true, true, .042, Curb: true);
        var (s, c) = Math.SinCos(slab.Yaw);
        var terrain = new HeightField(-20, 300, 80, 2, [street, street, street, street]);
        var forward = new TickInput(0, 1, 0, 0, Buttons.None);
        var ride = new TickInput(0, 0, 0, 0, Buttons.Ride);

        foreach (var angle in new[] { Math.PI / 2, Math.PI / 4, Math.PI / 9 })
        foreach (var mode in new[] { "walk", "sprint", "vespa", "sport" })
        {
            var heading = Math.PI - angle - slab.Yaw;
            var length = 2.6 / Math.Sin(angle);
            var x = slab.At[0] - length * Math.Sin(heading);
            var z = slab.At[2] + length * Math.Cos(heading);
            var start = new Pose("street", [x, street + World.EyeHeight, z], heading, 0);
            var bike = mode is "vespa" or "sport";
            var game = new GameSession(new Scene(1, "via", start.Id, "meters", [start], [slab], null,
                Rules: "exploration", Terrain: terrain, Scooter: bike ? new([x, street, z], heading) : null),
                bike ? mode : null);
            if (bike) game.Advance(Dt, ride);
            var input = mode == "sprint" ? forward with { Buttons = Buttons.Sprint } : forward;
            var crossed = false;
            var across = -2.6;
            for (var tick = 0; tick < 400 && across < 2.5; tick++)
            {
                game.Advance(Dt, input);
                var p = game.World.Player;
                across = (p.X - slab.At[0]) * c - (p.Z - slab.At[2]) * s;
                Check(game.World.Grounded && (mode != "sprint" || game.Mode.Sprinting),
                    $"{mode} lost contact stepping off the sidewalk");
                if (Math.Abs(across) < 1.3)
                {
                    crossed = true;
                    Check(Math.Abs(p.Y - top) < 1e-6, $"{mode} passed through the raised island");
                }
                if (Math.Abs(across) > 1.38)
                    Check(Math.Abs(p.Y - street) < 1e-6, $"{mode} floated beside the curb");
            }
            Check(crossed && across >= 2.5 && (!bike || game.World.Scooter is { Riding: true, Speed: > 0 }),
                $"{mode} was caught on the sidewalk at {angle} radians");
        }

        var foot = new Pose("street", [10, street + World.EyeHeight, 319], 0, 0);
        var via = new Scene(1, "via", foot.Id, "meters", [foot], [
            slab with { Id = "Via / marciapiede 1/0", At = [12.11, -3.176, 302], Yaw = 0 },
            slab with { Id = "Via / marciapiede 1/1", At = [12.11, -3.176, 319.17], Yaw = 0 },
            slab with { Id = "church stair", At = [18, -3.176, 319], Yaw = 0, Curb = false },
        ], null, Rules: "exploration", Terrain: terrain, Parking: []);
        var parked = new GameSession(via with { Scooter = new([11.2, top, 319], 0) });
        parked.Advance(Dt, ride);
        Check(parked.World.Scooter!.Riding, "Could not board across the curb");
        parked.Advance(Dt, default);
        parked.Advance(Dt, ride);
        Check(!parked.World.Scooter.Riding && parked.World.Grounded && parked.World.Player.Y == street,
            "Leaving the bike on the sidewalk did not put the player on clear street ground");

        var pavement = new World.Geometry(via, []);
        Check(pavement.TryRoad(12.11, top, 310.585, .08, out var joint) && Math.Abs(joint - top) < 1e-6,
            "A tire dropped into the centimetre joint between adjacent slabs");
        Check(pavement.TryRoad(13.53, top, 319, .08, out var ground, 1.1) && ground == street,
            "A car probe could not leave the raised island");
        Check(!pavement.TryRoad(18, street, 319, .16, out _, 1.1),
            "An equally low stair was mistaken for road paving");
        pavement.AddScenery([new("rail", [24.6, -2.65, 319], [.02, 1, 5], true, false, 0)],
            new(23.1, street, 319, 0, 0));
        Check(!pavement.TryRoad(23.6, street, 319, .08, out _, 1.1),
            "The wide car probe missed a thin rail across a cell boundary");
    }

    private static void CheckStreetGrade()
    {
        const string source = """
            {"version":1,"zone":"hill","rules":"exploration","units":"meters","entrance":"foot",
             "poses":[{"id":"foot","eye":[-26,1.85,4],"yaw":1.5707963267948966,"pitch":0}],
             "objects":[],"terrain":{"minX":-26,"minZ":2,"spacing":4,"columns":2,"heights":[0,0.4,0.4,1.2]}}
            """;
        var slope = Scene.Load(source);
        var game = new GameSession(slope);
        var climb = new TickInput(0, 1, 0, 0, Buttons.Sprint);
        Repeat(game, climb, 40);
        Check(game.World.Grounded && Math.Abs(game.World.Player.Y - .54) < 1e-6,
            "Climbing across the street mesh diagonal did not reach the upper triangle");
        for (var i = 0; i < 60; i++)
        {
            game.Advance(Dt, climb with { Forward = -1 });
            Check(game.World.Grounded, "Walking down a grade left the pavement");
        }
        Check(Math.Abs(game.World.Player.Y - .225) < 1e-6, "Descending the grade did not follow the lower triangle");

        // The entire pillar lies beyond the negative cell boundary; the player's radius reaches across it.
        var blocked = new GameSession(slope with
        {
            Objects = [new("pillar", [-23.9, 1, 4], [.1, 2, .1], true, false, Math.PI / 4)],
        });
        Repeat(blocked, climb, 45);
        Check(blocked.World.Grounded && blocked.World.Player.X is > -24.29 and < -24.21,
            "A rotated pillar in the next street cell did not stop the player");
        try
        {
            Scene.Load(source.Replace("[0,0.4,0.4,1.2]", "[0,0.4,0.4]"));
            throw new InvalidOperationException("Accepted an incomplete row of ground heights");
        }
        catch (InvalidDataException) { }
    }

    private static void CheckDiagonalStep(Scene scene)
    {
        var game = new GameSession(scene with
        {
            Poses = [new(scene.Entrance, [0, World.EyeHeight, 1.07], 3 * Math.PI / 4, 0)],
            Objects = [
                new("floor", [0, -.05, 0], [8, .10, 8], true, false, 0),
                new("riser", [0, .08, 0], [6, .16, 1], true, true, -Math.PI / 4),
            ],
            Activity = null,
        });
        var walk = new TickInput(0, 1, 0, 0, Buttons.None);
        // Walk parallel, just outside the edge, then turn slightly onto the tread.
        game.Advance(Dt, walk);
        Check(game.World.Grounded && game.World.Player.Y == 0 && game.World.Player.X > 0 && game.World.Player.Z > 1.07,
            "Grazing a diagonal step launched or stopped the player");
        game.Advance(Dt, walk with { Yaw = -Math.PI / 6 });
        Check(game.World.Grounded && game.World.Player.Y == .16, "Could not climb the step at a shallow angle");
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
        var noSprint = new GameSession(testScene);
        Repeat(noSprint, walk, 32);
        Repeat(noSprint, walk with { Buttons = Buttons.Crouch }, 33);
        Repeat(game, walk with { Buttons = Buttons.Crouch | Buttons.Sprint }, 33);
        Check(game.World.Player.Z is > -2 and < -1, "The crouched player could not pass under the low ceiling");
        Check(!game.Mode.Sprinting && game.World.Player == noSprint.World.Player, "Sprinting changed the held crouch pace");
        game.Advance(Dt, walk with { Buttons = Buttons.Sprint });
        noSprint.Advance(Dt, walk);
        Check(game.World.Crouched && !game.Mode.Sprinting && game.World.Player == noSprint.World.Player,
            "Sprinting after releasing crouch bypassed the low ceiling");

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

    private static void CheckSprint(Scene scene)
    {
        var testScene = scene with
        {
            Poses = [new(scene.Entrance, [0, World.EyeHeight, 0], 0, 0)],
            Objects = [
                new("floor", [0, -.05, -4], [20, .10, 18], true, false, 0),
                new("wall", [0, 1, -6], [10, 2, .07], true, false, 0),
            ],
            Activity = null,
        };
        var walk = new TickInput(0, 1, 0, 0, Buttons.None);
        var sprint = walk with { Buttons = Buttons.Sprint };
        var game = new GameSession(testScene);
        var single = new GameSession(testScene);
        game.Advance(Dt / 2, sprint);
        game.Advance(Dt / 2, walk);
        single.Advance(Dt, walk);
        var walkPace = -single.World.Player.Z;
        Check(!game.Mode.Sprinting && game.InputLog() == single.InputLog(),
            "A sprint released before a tick was queued as an action");

        game.Advance(6 * Dt, sprint);
        Repeat(single, sprint, 6);
        var sprintPace = (-game.World.Player.Z - walkPace) / 6;
        Check(game.Mode.Sprinting && sprintPace > walkPace * 1.4 &&
            game.World.Player == single.World.Player && game.InputLog() == single.InputLog(),
            "Holding sprint did not increase speed for every tick in the batch");
        var beforeRelease = game.World.Player.Z;
        game.Advance(Dt, walk);
        single.Advance(Dt, walk);
        Check(!game.Mode.Sprinting && Math.Abs(beforeRelease - game.World.Player.Z - walkPace) < 1e-10,
            "Releasing sprint did not restore walk pace on the next tick");

        var diagonal = new GameSession(testScene);
        diagonal.Advance(Dt, sprint with { Strafe = 1 });
        var p = diagonal.World.Player;
        Check(p.X > 0 && p.Z < 0 && Math.Abs(Math.Sqrt(p.X * p.X + p.Z * p.Z) - sprintPace) < 1e-10,
            "Diagonal sprint bypassed movement normalization");
        foreach (var (strafe, forward) in new (double, double)[] { (0, 0), (1, 0), (1, -1) })
        {
            var input = new TickInput(strafe, forward, 0, 0, Buttons.None);
            diagonal.Reset(testScene.Entrance);
            var basePace = new GameSession(testScene);
            diagonal.Advance(Dt, input with { Buttons = Buttons.Sprint });
            basePace.Advance(Dt, input);
            Check(!diagonal.Mode.Sprinting && diagonal.World.Player == basePace.World.Player,
                "Sprint changed stationary, lateral or backward movement");
        }

        game.Advance(Dt, sprint with { Buttons = Buttons.Sprint | Buttons.Jump });
        single.Advance(Dt, walk with { Buttons = Buttons.Jump });
        Check(!game.World.Grounded && game.World.Player == single.World.Player, "Sprint changed jump takeoff");
        for (var tick = 0; tick < GameSession.TickRate && !single.World.Grounded; tick++)
        {
            game.Advance(Dt, sprint);
            single.Advance(Dt, walk);
            Check(!game.Mode.Sprinting && game.World.Player == single.World.Player, "Sprint changed airborne movement");
        }
        Check(game.World.Grounded, "The sprint jump never landed");
        game.Advance(Dt, sprint);
        Check(game.Mode.Sprinting, "Holding sprint did not resume it after landing");

        var log = game.InputLog();
        var replay = Replay.Load(log, testScene);
        foreach (var hz in new[] { 30, 144 })
        {
            var playback = new GameSession(testScene);
            playback.LoadReplay(replay);
            for (var frame = 0; frame < 3 * game.Tick + 10 && !playback.ReplayDone; frame++)
                playback.Advance(1.0 / hz, walk);
            Check(playback.ReplayDone && playback.Tick == game.Tick && playback.InputLog() == log &&
                playback.World.Player == game.World.Player && playback.Mode.Sprinting == game.Mode.Sprinting,
                $"Sprint replay differed at {hz} Hz");
        }

        Repeat(game, sprint, 120);
        Check(game.World.Player.Z is > -5.8 and < -5.6, "The sprinting player crossed or never reached the wall");
        game.Reset(testScene.Entrance);
        Check(!game.Mode.Sprinting && game.World.Player.Z == 0, "Reset retained the sprint state");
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
