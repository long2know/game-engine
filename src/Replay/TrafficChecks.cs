using System.Text.Json;
using LockNine;

internal static class TrafficChecks
{
    private const double Dt = 1.0 / GameSession.TickRate;
    private static readonly TickInput Ride = new(0, 0, 0, 0, Buttons.Ride);
    private static readonly TickInput Forward = new(0, 1, 0, 0, Buttons.None);

    public static void Run(Scene shift, Func<Scene, Replay, int, GameSession> play)
    {
        var street = Scene.Load("""
            {"version":1,"zone":"street","rules":"exploration","units":"meters","entrance":"cross",
             "poses":[{"id":"cross","eye":[0,1.65,0],"yaw":0,"pitch":0},
                      {"id":"ride","eye":[2,1.65,0],"yaw":0,"pitch":0},
                      {"id":"watch","eye":[-20,1.65,0],"yaw":0,"pitch":0}],
             "objects":[],"terrain":{"minX":-100,"minZ":-100,"spacing":200,"columns":2,"heights":[-5,-5,5,5]},
             "traffic":[{"path":[[0,15],[0,-30],[30,-30],[30,30],[0,30],[0,15]],"speed":6,
                "cars":[{"offset":179.95,"width":2,"length":4},{"offset":166,"width":2,"length":4},
                        {"offset":65,"width":1.8,"length":4.2}]}]}
            """);
        var lane = street.Traffic![0];
        Reject(shift with { Traffic = street.Traffic });
        Reject(street with { Traffic = [lane with { Speed = 0 }] });
        Reject(street with { Traffic = [lane with { Path = [[0, 1], [1, 2], [0, 101]] }] });
        Reject(street with { Traffic = [lane with { Cars = [new(-1, 2, 4)] }] });
        Reject(street with { Traffic = [lane with { Cars = [new(0, 2, 4, DoorZ: -2.1)] }] });
        Reject(street with { Parking = [new(400, 0, 0, new(0, 2, 4))] });
        Reject(street with { Parking = [new(0, 0, 0, new(0, 0, 4))] });
        CheckLoop(street);
        CheckWalker(street, play);
        CheckScooter(street);
        CheckFastApproach(street, play);
        CheckTakeover(street, play);
        CheckParking(street, play);
        CheckHandling(street, play);
        CheckDamage(street, play);
        CheckFractures(street, play);
        CheckPilot(street, play);
        CheckForwardCab(street);
        CheckOutbreak(street, play);
        Console.WriteLine("PASS: traffic yields, parking, takeovers, drift, crash damage, breakable walls, self-drive and arcade encounters at 30/144 Hz.");
    }

    private static void CheckForwardCab(Scene street)
    {
        var road = street with
        {
            Terrain = new(-100, -100, 200, 2, [0, 0, 0, 0]), Traffic = null,
            Poses = [new("cross", [1.03, 1.65, -3], Math.PI, 0)],
            Parking = [new(0, 0, Math.PI / 2, new(0, 2.1, 4.41, 1.94, DoorZ: -1.03))],
        };
        var post = new Placement("cab post", [1.03, 1, -1.36], [.12, 2, .12], true, false, 0);
        var door = new TickInput(0, 0, 0, 0, Buttons.Car);
        var blocked = new GameSession(road with { Objects = [post] });
        blocked.Advance(Dt, door);
        Check(!blocked.World.Traffic!.InCar, "A post beside the forward cab did not prevent entry");

        var clear = new GameSession(road with { Objects = [post with { At = [-.35, 1, -1.36] }] });
        clear.Advance(Dt, door);
        Repeat(clear, default, 54);
        Check(clear.World.Traffic!.Driving, "A post beside the passenger bench blocked the cab");
        clear.Advance(Dt, door);
        Repeat(clear, default, 54);
        Check(clear.World.Grounded && !clear.World.Traffic.InCar && Near(clear.World.Player.X, 1.03)
            && clear.World.Player.Z < -1.7, "Exited at the passenger bench instead of beside the driver");
    }

    private static void CheckTakeover(Scene street, Func<Scene, Replay, int, GameSession> play)
    {
        var lane = street.Traffic![0] with { Cars = [new(15, 2, 4), new(6, 2, 4)] };
        var road = street with
        {
            Terrain = new(-100, -100, 200, 2, [0, 0, 0, 0]),
            Poses = [new("cross", [-2.8, 1.65, .35], Math.PI / 2, 0)], Traffic = [lane],
        };
        var game = new GameSession(road);
        var traffic = game.World.Traffic!;
        var door = new TickInput(0, 0, 0, 0, Buttons.Car);
        game.Advance(Dt, door);
        Check(!traffic.InCar && Cars(game)[4] > 0, "Exploration took over an occupied vehicle");
        foreach (var cancel in new[] { Buttons.Brawl, Buttons.Explore, Buttons.Outbreak })
        {
            var aborted = new GameSession(road);
            aborted.Advance(Dt, door with { Buttons = Buttons.Car | Buttons.Brawl });
            Repeat(aborted, default, 70);
            aborted.Advance(Dt, door with { Buttons = cancel });
            aborted.Advance(Dt, door);
            Repeat(aborted, default, 55);
            Check(!aborted.World.Traffic!.Driving, $"Switching modes ({cancel}) bypassed the driver challenge");
        }
        game.Advance(Dt, door with { Buttons = Buttons.Car | Buttons.Brawl });
        Repeat(game, default, 20);
        var opened = traffic.Controls(game.World);
        Check(traffic.DoorBusy && opened[5] == 1 && Cars(game)[4] == 0, "Moving driver did not stop and open the door");
        game.Pause(true);
        Repeat(game, Forward, 60);
        Check(traffic.Controls(game.World).SequenceEqual(opened), "Door progressed while paused");
        game.Pause(false);
        Repeat(game, default, 50);
        game.Advance(Dt, door);
        Check(!traffic.InCar && Cars(game)[9] > 4, "An unfinished challenge allowed entry or the queue ran through the car");
        Repeat(game, new(0, 0, 0, 0, Buttons.Attack), 66);
        Check(traffic.Encounter(game.Tick)[3] == 1, "The displaced driver did not finish the bout");
        game.Advance(Dt, door);
        Repeat(game, default, 55);
        Check(traffic.Driving, "The empty cabin was not accessible after the bout");
        Repeat(game, Forward, 104);
        var moving = Cars(game);
        Check(moving[2] < -9 && moving[4] > 10 && moving[9] < 7, "The driver or queue remained locked to the old position");
        game.Advance(Dt, door);
        Check(traffic.Driving, "Exit while moving was accepted");
        Repeat(game, new(0, 0, 0, 0, Buttons.Jump), 80);
        game.Advance(Dt, door);
        Repeat(game, default, 55);
        Check(!traffic.InCar && game.World.Grounded && game.World.Player.X < -1.3 && Cars(game)[4] == 0,
            "Failed to park and exit beside the original car");
        var log = game.InputLog();
        foreach (var hz in new[] { 30, 144 })
        {
            var copy = play(road, Replay.Load(log, road), hz);
            Check(copy.World.Player == game.World.Player && Cars(copy).SequenceEqual(Cars(game)) && copy.InputLog() == log,
                $"Takeover replay changed at {hz} Hz");
        }
        var parked = Cars(game);
        game.SwitchScene(road with { Traffic = null });
        game.SwitchScene(road);
        Check(Cars(game).SequenceEqual(parked), "District return lost the detached car or restarted a queue");
        game.Reset("cross");
        Check(Cars(game)[4] == 6 && game.World.Traffic!.Encounter(game.Tick).Length == 0, "Restart kept a takeover");
    }

    private static void CheckParking(Scene street, Func<Scene, Replay, int, GameSession> play)
    {
        var curb = new Placement("low sidewalk", [0, -.02, -7], [30, .2, 4], true, true, .1, Curb: true);
        var rail = new Placement("rail", [-1.36, 1, 0], [.045, 2, 6], true, false, 0);
        var road = street with
        {
            Terrain = new(-200, -200, 400, 2, [0, 0, 0, 0]), Objects = [curb],
            Poses = [new("cross", [-3, 1.65, 0], Math.PI / 2, 0)], Traffic = null,
            Parking = [new(0, 0, 0, new(0, 1.9, 4))],
        };
        var door = new TickInput(0, 0, 0, 0, Buttons.Car);
        var blocked = new GameSession(road with { Objects = [curb, rail] });
        blocked.Advance(Dt, door);
        Check(!blocked.World.Traffic!.InCar, "Entered a car through a rail");
        var game = new GameSession(road);
        game.Advance(Dt / 2, door);
        game.Advance(Dt / 2, default);
        Repeat(game, default, 55);
        var raised = false;
        for (var i = 0; i < 274; i++)
        {
            game.Advance(Dt, Forward);
            raised |= Near(game.World.Player.Y, .08);
        }
        Check(raised && game.World.Player.Y == 0 && Cars(game)[4] > 24, "A car failed to drive over a low curb");
        Repeat(game, new(1, 1, 0, 0, Buttons.None), 31);
        var traffic = game.World.Traffic!;
        Check(traffic.Controls(game.World)[8] < -1, "A hard car turn did not produce an outward slide");
        Repeat(game, new(0, 0, 0, 0, Buttons.Jump), 190);
        Check(game.World.Mounted && Cars(game)[4] == 0 && traffic.Controls(game.World)[8] == 0, "Handbrake left residual motion");
        var log = game.InputLog();
        var copy = play(road, Replay.Load(log, road), 30);
        Check(Cars(copy).SequenceEqual(Cars(game)), "Car drift changed at a different render rate");
    }

    private static void CheckHandling(Scene street, Func<Scene, Replay, int, GameSession> play)
    {
        foreach (var (kind, height, limit) in new[] { ("car", 1.55, 35), ("van", 1.94, 28) })
        {
            var road = street with
            {
                Terrain = new(-300, -300, 600, 2, [0, 0, 0, 0]), Traffic = null,
                Poses = [new("cross", [-3, 1.65, 0], Math.PI / 2, 0)],
                Parking = [new(0, 0, 0, new(0, 1.9, 4, height))],
            };
            var game = new GameSession(road);
            var traffic = game.World.Traffic!;
            double Slip() => traffic.Controls(game.World)[8];
            game.Advance(Dt, new(0, 0, 0, 0, Buttons.Car));
            Repeat(game, default, 54);
            var city = Forward with { Forward = 8d / limit };
            Repeat(game, city, 120);
            var start = Cars(game);
            Repeat(game, city with { Strafe = -1 }, 54);
            var corner = Cars(game);
            Check(corner[3] < -Math.PI / 2 && corner[0] < -3 && start[2] - corner[2] < 5.5 && Slip() == 0,
                $"The {kind} could not turn a city corner at 8 m/s");

            Repeat(game, Forward, 420);
            var heading = Cars(game)[3];
            var turn = Forward with { Strafe = -1 };
            Repeat(game, turn, 6);
            Repeat(game, Forward, 12);
            Check(Cars(game)[4] == limit && heading - Cars(game)[3] is > 0 and < .025 && Slip() == 0,
                $"The {kind} overreacted to a steering tap at speed");

            Repeat(game, turn, 35);
            var power = Slip();
            Check(traffic.Drifting && power > 3, $"The {kind} could not slide under power");
            var skid = turn with { Buttons = Buttons.Jump };
            game.Advance(Dt, skid);
            Repeat(game, turn, 40);
            var slide = Slip();
            Check(traffic.Drifting && slide > 2 * power && Cars(game)[4] > limit - 2,
                $"The {kind} lost its slide after a handbrake tap");
            Repeat(game, Forward with { Strafe = 1 }, 9);
            Check(Slip() < slide && Slip() > 2, $"The {kind} did not progressively unwind under countersteer");
            Repeat(game, Forward, 45);
            Check(!traffic.Drifting && Slip() == 0, $"The {kind} did not recover grip");

            Repeat(game, skid, 89);
            var before = Cars(game);
            game.Advance(Dt, skid);
            var drifting = Cars(game);
            var (sin, cos) = Math.SinCos((before[3] + drifting[3]) / 2);
            var dx = drifting[0] - before[0];
            var dz = drifting[2] - before[2];
            Check(traffic.Drifting && drifting[4] > .6 * limit && Slip() > .5 * drifting[4],
                $"The {kind} failed to sustain a powered handbrake slide");
            Check(Math.Abs((dx * cos + dz * sin) / Dt - Slip()) < .01 && double.Hypot(dx, dz) <= drifting[4] * Dt,
                $"The {kind} slide did not resolve into sideways travel at the reported speed");
            var replay = Replay.Load(game.InputLog(), road);
            foreach (var hz in new[] { 30, 144 })
            {
                var copy = play(road, replay, hz);
                Check(copy.World.Traffic!.Drifting && Cars(copy).SequenceEqual(drifting)
                    && copy.World.Traffic.Controls(copy.World).SequenceEqual(traffic.Controls(game.World)),
                    $"The {kind} slide changed at {hz} Hz");
                copy.Reset(road.Entrance);
                Check(!copy.World.Traffic.Drifting, $"The {kind} retained drift after reset");
            }
            var reverse = Forward with { Forward = -1 };
            for (var i = 0; i < 210 && Cars(game)[4] > 0; i++) game.Advance(Dt, reverse);
            Repeat(game, reverse, 10);
            Check(Cars(game)[4] == 0 && !traffic.Drifting && Slip() == 0, $"The {kind} skipped the stop before reverse");
            Repeat(game, reverse with { Strafe = 1 }, 40);
            Check(Cars(game)[4] < -1 && Slip() == 0, $"The {kind} slid or could not reverse");
        }
    }

    private static Scene TestRoad(Scene street) => street with
    {
        Terrain = new(-250, -250, 500, 2, [0, 0, 0, 0]), Traffic = null,
        Poses = [new("cross", [-3, 1.65, 0], Math.PI / 2, 0)],
        Parking = [new(0, 0, 0, new(0, 1.9, 4))],
    };

    private static void CheckDamage(Scene street, Func<Scene, Replay, int, GameSession> play)
    {
        var road = TestRoad(street);
        var wall = new Placement("wall", [0, 1, -32], [40, 2, .02], true, false, 0);
        var door = new TickInput(0, 0, 0, 0, Buttons.Car);
        GameSession Crash(Scene scene)
        {
            var game = new GameSession(scene);
            game.Advance(Dt, door);
            Repeat(game, default, 55);
            for (var i = 0; i < 600 && game.World.Traffic!.DamageOf(0).HitTick == 0; i++) game.Advance(Dt, Forward);
            Check(Cars(game)[4] == 0 && game.World.Traffic!.DamageOf(0).HitTick == game.Tick,
                "Missed a swept impact or recorded damage before contact");
            return game;
        }

        var direct = Crash(road with { Objects = [wall] });
        var head = direct.World.Traffic!.DamageOf(0);
        var glance = Crash(road with { Objects = [wall with { Yaw = 1.1 }] }).World.Traffic!.DamageOf(0);
        Check(head is { Front: > 0, Left: 0, Rear: 0, Right: 0 } && glance is { Left: > 0, Front: 0 }
            && head.Damage > 2 * glance.Damage, "A grazing hit dealt head-on damage or crushed the wrong panel");
        Repeat(direct, Forward, 90);
        Check(direct.World.Traffic.DamageOf(0) == head, "Pushing a stationary car into a wall repeated its crash");
        Repeat(direct, Forward with { Forward = -1 }, 360);
        Repeat(direct, Forward, 320);
        var again = direct.World.Traffic.DamageOf(0);
        Check(again.Damage > head.Damage && again.HitTick > head.HitTick && !again.Wrecked &&
            again.Limit(Forward).Forward < 1, "Separate impacts failed to accumulate or limit the engine");

        var parked = road.Parking![0] with { Z = -175 };
        var smashed = Crash(road with { Parking = [road.Parking[0], parked] });
        var traffic = smashed.World.Traffic!;
        Check(traffic.DamageOf(0).Wrecked && traffic.DamageOf(1) is { Rear: > 0, Front: 0 },
            "A high-speed crash missed the parked car, damaged the wrong end or left the engine running");
        var stopped = Cars(smashed);
        Check(!smashed.DriveRoute([stopped[0], stopped[2], 0, 0]), "Self-drive started a wreck");
        Repeat(smashed, default, 55);
        Check(!traffic.InCar && smashed.World.Grounded, "The driver could not leave a wreck");
        smashed.Advance(Dt, door);
        Check(!traffic.InCar && Cars(smashed)[2] == stopped[2], "The wreck was driveable again");
        var condition = smashed.World.VehicleCondition();
        foreach (var hz in new[] { 30, 144 })
        {
            var copy = play(smashed.Scene, Replay.Load(smashed.InputLog(), smashed.Scene), hz);
            Check(copy.World.VehicleCondition().SequenceEqual(condition) && copy.World.Player == smashed.World.Player,
                $"Crash, ignition timing or driver exit changed at {hz} Hz");
        }
        var original = smashed.Scene;
        smashed.SwitchScene(road with { Parking = null });
        smashed.SwitchScene(original);
        Check(smashed.World.VehicleCondition().SequenceEqual(condition), "A district return repaired a wreck");
        smashed.Reset("cross");
        Check(smashed.World.Traffic!.DamageOf(0) == default && smashed.World.Traffic.DamageOf(1) == default,
            "Restart left a disabled car or debris");
    }

    private static void CheckFractures(Scene street, Func<Scene, Replay, int, GameSession> play)
    {
        var panel = new Placement("panel", [0, 1, -32], [3, 2, .1], true, false, 0);
        var road = TestRoad(street) with
        {
            Objects = [
                panel with { Id = "wing", At = [3, 2, -32], Size = [3, 4, .1] }, panel,
                panel with { Id = "cap", At = [0, 3, -32] },
                panel with { Id = "beam", At = [1.5, 4.5, -32], Size = [6, 1, .1] },
            ],
            Breakables = [new("panel", 22), new("wing", 22), new("cap", 22, ["panel"]), new("beam", 22, ["cap", "wing"])],
        };
        Reject(road with { Breakables = [new("missing", 22)] });
        Reject(road with { Breakables = [new("cap", 22, ["panel"]), new("panel", 22)] });
        road = Scene.Load(JsonSerializer.Serialize(road, GameJson.Default.Scene));
        var game = new GameSession(road);
        var other = new GameSession(road);
        var world = game.World;
        var intact = world.Fractures();
        game.Advance(Dt, new(0, 0, 0, 0, Buttons.Car));
        Repeat(game, default, 55);
        var gentle = Forward with { Forward = 7d / 35 };
        Repeat(game, gentle, 90);
        Check(!world.Traffic!.Preview(world, 0, 0, -31, 0, out _, out _) &&
            world.Fractures().SequenceEqual(intact) && world.Events.Count == 0, "A preview missed or damaged the wall");

        for (var i = 0; i < 300 && world.Events.Count == 0; i++) game.Advance(Dt, gentle);
        var cracked = world.Fractures();
        Check(cracked.Length == 16 && Near(cracked[0], 7d / 22) && cracked[1] == game.Tick &&
            Near(cracked[2], 0) && Near(cracked[3], -1) && Cars(game)[4] == 0 &&
            world.Events is [{ Kind: "cracked", Entity.Object: "panel" }], "The first impact did not crack and stop at the panel");
        game.Pause(true);
        game.Advance(.2, Forward);
        Check(game.Tick == cracked[1] && world.Fractures().SequenceEqual(cracked), "Pause changed a cracked panel");
        game.Pause(false);
        Repeat(game, Forward, 90);
        Check(world.Fractures().SequenceEqual(cracked) && world.Events.Count == 1, "Held throttle repeated a wall impact");

        Repeat(game, Forward with { Forward = -1 }, 360);
        for (var i = 0; i < 360 && world.Events.Count == 1; i++) game.Advance(Dt, Forward);
        var broken = world.Fractures();
        Check(broken[0] == 1 && broken[1] == game.Tick && Cars(game)[4] > 0, "The second impact failed to carry the car through");
        Check(broken[4] == 0 && broken[8] == 1 && broken[9] == game.Tick && broken[12] == 0 &&
            world.Events is [_, { Kind: "broken", Entity.Object: "panel" }, { Kind: "broken", Entity.Object: "cap" }],
            "The unsupported cap stayed up or the supported wing and beam fell");
        Repeat(game, Forward, 90);
        Check(world.Player.Z < -34 && !world.Streets.Blocked(0, 0, -32, World.EyeHeight) &&
            world.Streets.Blocked(3, 0, -32, World.EyeHeight), "The opening did not match the remaining wall");
        Check(other.World.Fractures().SequenceEqual(intact) && other.World.Streets.Blocked(0, 0, -32, World.EyeHeight),
            "Breaking a panel changed another session sharing its scene");

        var replay = Replay.Load(game.InputLog(), road);
        foreach (var hz in new[] { 30, 144 })
        {
            var copy = play(road, replay, hz);
            Check(copy.World.Fractures().SequenceEqual(broken) && copy.World.Events.SequenceEqual(world.Events) &&
                Cars(copy).SequenceEqual(Cars(game)) && copy.World.Player == world.Player, $"Wall breakthrough changed at {hz} Hz");
        }
        game.Reset(road.Entrance);
        Check(world.Fractures().SequenceEqual(intact) && world.Events.Count == 0 && world.Streets.Blocked(0, 0, -32, World.EyeHeight),
            "Reset left a damaged or passable wall");
    }

    private static void CheckPilot(Scene street, Func<Scene, Replay, int, GameSession> play)
    {
        var road = TestRoad(street) with { Objects = [new("block", [20, 1, -20], [24, 2, 25], true, false, 0)] };
        var game = new GameSession(road);
        double[] path = [0, 0, 0, -45, 42, -45];
        Check(!game.DriveRoute(path), "Self-drive started on foot");
        game.Advance(Dt, new(0, 0, 0, 0, Buttons.Car));
        Repeat(game, default, 55);
        Check(!game.DriveRoute([0, 0, double.NaN, 4]) && !game.DriveRoute([0, 0, 0, 0]) &&
            !game.DriveRoute([12, 0, 12, -5]) && game.DriveRoute(path), "Route validation accepted a bad origin or leg");
        game.Advance(Dt, new(0, 0, .61, 0, Buttons.None));
        Check(game.Pilot == PilotStatus.Driving && Near(Cars(game)[3], 0) && Near(game.World.Player.Yaw, .61),
            "Looking around steered the car or cancelled self-drive");
        var moving = Cars(game);
        game.Pause(true);
        Repeat(game, Forward, 20);
        Check(Cars(game).SequenceEqual(moving) && game.Pilot == PilotStatus.Driving, "Paused driver advanced or cancelled");
        game.Pause(false);
        for (var i = 0; i < 1800 && game.Pilot is PilotStatus.Driving or PilotStatus.Yielding; i++)
            game.Advance(Dt, default);
        var at = Cars(game);
        Check(game.Pilot == PilotStatus.Arrived && at[4] == 0 && double.Hypot(at[0] - 42, at[2] + 45) < 2 &&
            game.World.Traffic!.DamageOf(0) == default, "Pilot failed to turn and stop clear of the block");
        foreach (var hz in new[] { 30, 144 })
        {
            var copy = play(road, Replay.Load(game.InputLog(), road), hz);
            Check(Cars(copy).SequenceEqual(at) && copy.World.Player == game.World.Player && copy.Pilot == PilotStatus.Manual,
                $"Recorded driver inputs required the route planner at {hz} Hz");
        }
        Check(game.DriveRoute([at[0], at[2], 90, -45]), "Could not leave the first destination");
        Repeat(game, default, 40);
        var rolling = Cars(game)[4];
        game.Advance(Dt, new(0, 0, 0, 0, Buttons.Jump));
        Check(game.Pilot == PilotStatus.Manual && Cars(game)[4] < rolling, "The handbrake failed to take over immediately");
    }

    private static void CheckOutbreak(Scene street, Func<Scene, Replay, int, GameSession> play)
    {
        var walker = new StreetWalker(152, 0, -9, 1, 0, 4, 1, 1, 0, TurnRadius: .34);
        Check(Near(walker.At(2).Z, -8.66) && Near(walker.At(4.5).X, 4.34) &&
            Near(walker.At(7).Z, -9.34) && Near(walker.At(9.5).X, -.34),
            "A promenade encounter missed the returning lane or cut through its turnaround");
        var stopping = walker with { TurnRadius = 0 };
        const double halfRampTravel = 4 / 3.58 * .42 * 3 / 32;
        Check(Near(stopping.At(.21).X, halfRampTravel) && Near(stopping.At(3.79).X, 4 - halfRampTravel) &&
            Near(stopping.At(4.5).X, 4) && Near(stopping.At(5.21).X, 4 - halfRampTravel) &&
            Near(stopping.At(8.79).X, halfRampTravel) && Near(stopping.At(9.5).X, 0),
            "An outbreak handoff missed a pedestrian's eased start, stop or hold");
        var road = street with
        {
            Terrain = new(-100, -100, 200, 2, [0, 0, 0, 0]), Traffic = null,
            Parking = [new(0, 0, 0, new(0, 2, 4))], Poses = [new("cross", [-2, 1.65, 0], 0, 0)],
            Population = [stopping],
        };
        var game = new GameSession(road);
        var start = new TickInput(0, 0, 0, 0, Buttons.Outbreak);
        game.Advance(Dt, start);
        var traffic = game.World.Traffic!;
        var before = traffic.Encounter(game.Tick);
        Check(before[4] > 0 && before[16] == 152, "The encounter did not convert an existing pedestrian");
        Repeat(game, default, 1800);
        Check(traffic.Encounter(game.Tick)[2] == 0, "Unopposed zombies had no effect");
        game.Advance(Dt, start);
        Check(traffic.Encounter(game.Tick)[2] == 5, "A new round did not restore stamina");
        game.Advance(Dt, start);
        Check(traffic.Encounter(game.Tick).Length == 0, "Leaving outbreak kept the wave active");
        game.Reset("cross");
        game.Advance(Dt, start with { Buttons = Buttons.Car });
        Repeat(game, default, 54);
        game.Advance(Dt, start);
        Repeat(game, new(0, 0, .038, 0, Buttons.Attack), 600);
        var done = traffic.Encounter(game.Tick);
        Check(done[1] == 1 && done[3] == done[4] && done[2] > 0, "Could not clear the crowd with vehicle pulses");
        var log = game.InputLog();
        foreach (var hz in new[] { 30, 144 })
        {
            var copy = play(road, Replay.Load(log, road), hz);
            Check(done.SequenceEqual(copy.World.Traffic!.Encounter(copy.Tick)), $"Outbreak changed at {hz} Hz");
        }
        game.Advance(Dt, start with { Buttons = Buttons.Explore });
        Check(traffic.Driving && traffic.Encounter(game.Tick).Length == 0, "Leaving a completed round lost the vehicle");
    }

    private static void CheckLoop(Scene street)
    {
        var game = new GameSession(street);
        game.Reset("watch");
        var initial = Cars(game);
        game.Advance(1.5 * Dt, default);
        var frame = game.World.Traffic!.Interpolate(game.Alpha);
        Check(frame.Length == 21 && Near(frame[0], 0) && Near(frame[1], .75) && Near(frame[2], 15) &&
            Near(frame[3], 0) && Near(frame[6], 180) && Near(frame[9], 28.95) && Near(frame[17], Math.PI / 2),
            "Lane seam broke scene order, unwrapped wheel travel, heading or pavement interpolation");
        var frozen = Cars(game);
        game.Pause(true);
        game.Advance(.2, Forward);
        Check(game.World.Traffic.Interpolate(game.Alpha).SequenceEqual(frozen), "Pause left a stale traffic pose");
        var foot = street with { Traffic = null };
        game.PrepareNeighbour(foot);
        game.SwitchScene(foot);
        Check(game.Paused && game.World.Traffic == null && game.Tick == 1, "A district change kept traffic or resumed the clock");
        game.SwitchScene(street);
        Check(game.World.Traffic!.Interpolate(game.Alpha).SequenceEqual(frozen), "Returning restarted traffic");
        game.SwitchScene(foot);
        game.SwitchScene(Scene.Load(JsonSerializer.Serialize(street, GameJson.Default.Scene)));
        Check(game.World.Traffic!.Interpolate(game.Alpha).SequenceEqual(frozen), "Reloading restarted traffic");
        game.Reset("watch");
        Check(Cars(game).SequenceEqual(initial), "Reset retained traffic travel");

        var ring = Enumerable.Range(0, 32).Select(i => new[] { 5.45 * Math.Cos(i * Math.Tau / 32),
            5.45 * Math.Sin(i * Math.Tau / 32) }).ToArray();
        var loop = 32 * double.Hypot(ring[1][0] - ring[0][0], ring[1][1] - ring[0][1]);
        var turn = new GameSession(street with { Entrance = "watch", Traffic = [new(ring, 6, [new(loop - .05, 2, 4)])] });
        var yaw = Cars(turn)[3];
        turn.Advance(Dt, default);
        Check(Math.Abs(Cars(turn)[3] - yaw) < .04 && Cars(turn)[6] > loop, "The heading spun or wheels snapped at ±π");
    }

    private static void CheckWalker(Scene street, Func<Scene, Replay, int, GameSession> play)
    {
        var crossing = new GameSession(street with { Poses = [new("cross", [-6, 1.65, 0], 0, 0)] });
        Repeat(crossing, new(1, 0, 0, 0, Buttons.None), 149);
        var onRoad = Cars(crossing);
        Check(crossing.World.Player.X > 0 && onRoad[2] > 3 && onRoad[5] == 1,
            "The driver waited until the pedestrian reached the bumper to brake");
        Repeat(crossing, new(1, 0, 0, 0, Buttons.None), 148);
        Check(crossing.World.Player.X > 6 && Cars(crossing)[4] > 2, "Pedestrian crossing did not clear");

        var game = new GameSession(street);
        Repeat(game, default, 86);
        var slowing = Cars(game);
        Check(slowing[4] is > 0 and < 6 && slowing[5] == 1, "A car did not brake before reaching a walker");
        Repeat(game, default, 260);
        var stopped = Cars(game);
        Check(stopped[2] is > 3 and < 5 && stopped[4] == 0 && stopped[11] == 0 && stopped[9] - stopped[2] > 5,
            "A queued car crossed a pedestrian or the vehicle ahead");
        Repeat(game, Forward with { Forward = -1 }, 100);
        Check(game.World.Player.Z is > 1 and < 1.45, "The walker passed through the front bumper");
        Repeat(game, new(1, 0, 0, 0, Buttons.None), 85);
        Repeat(game, default, 130);
        var moving = Cars(game);
        Check(game.World.Player.X > 3 && moving[4] > 3 && moving[11] > 1, "A cleared queue could not restart");
        var log = game.InputLog();
        foreach (var hz in new[] { 30, 144 })
        {
            var copy = play(street, Replay.Load(log, street), hz);
            Check(copy.World.Player == game.World.Player && copy.World.Traffic!.Interpolate(copy.Alpha).SequenceEqual(moving),
                $"Traffic replay changed at {hz} Hz");
        }
        var overlap = new GameSession(street with { Traffic = null });
        overlap.SwitchScene(street with { Traffic = [street.Traffic![0] with { Cars = [new(15, 2, 4)] }] });
        Repeat(overlap, Forward, 75);
        Check(overlap.World.Player.Z < -2.9, "A district overlap trapped the walker inside a car");
    }

    private static void CheckScooter(Scene street)
    {
        var ride = street with { Entrance = "ride", Scooter = new([0, 0, 0], Math.PI) };
        var game = new GameSession(ride);
        Repeat(game, default, 240);
        var parked = Cars(game);
        Check(parked[2] is > 4 and < 5 && parked[4] == 0, "The parked scooter did not stop traffic");
        game.Advance(Dt, Ride);
        Repeat(game, Forward, 120);
        var z = game.World.Player.Z;
        Check(game.World.Scooter is { Riding: true, Speed: 0 } && z > 1 && z + 3 <= parked[2],
            "The scooter rode into a stopped car");
        Repeat(game, Forward with { Forward = -1 }, 90);
        Check(game.World.Player.Z < z - 1 && game.World.Scooter!.Speed < 0, "Bumper contact prevented reversing away");
        game.Reset("ride");
        game.Advance(Dt, Ride);
        Repeat(game, Forward, 180);
        var headOn = Cars(game);
        Check(headOn[5] == 1 && headOn[2] - game.World.Player.Z >= 3 && game.World.Scooter!.Speed == 0,
            "The moving scooter and oncoming car interpenetrated");
        var summon = new GameSession(street with { Scooter = new([2, 0, 0], 0) });
        Repeat(summon, default, 240);
        Check(!summon.ParkScooter(0, 1.35, 0), "Summoned the rear of the scooter into a car");

        game.Reset("ride");
        Check(game.ParkScooter(3.5, 0, 0), "Could not park clear of traffic");
        Repeat(game, default, 150);
        var passing = Cars(game);
        game.SwitchScene(street with { Traffic = null });
        game.SwitchScene(ride);
        Check(game.World.Scooter?.Current.X == 3.5 && Cars(game).SequenceEqual(passing),
            "A car passing over the original scooter spawn disturbed the saved parking place");
    }

    private static void CheckFastApproach(Scene street, Func<Scene, Replay, int, GameSession> play)
    {
        var road = street with
        {
            Entrance = "ride", Scooter = new([0, 0, 0], 0),
            Terrain = new(-250, -250, 500, 2, [0, 0, 0, 0]),
            Traffic = [new([[0, -230], [0, 20], [24, 20], [24, -230]], 6.5, [new(15, 2, 4)])],
        };
        foreach (var (kind, speed) in new[] { ("vespa", 31), ("sport", 35) })
        {
            var game = new GameSession(road, kind);
            var bike = game.World.Scooter!;
            game.Advance(Dt, Ride);
            var brakedEarly = false;
            double approach = 0;
            for (var i = 0; i < 720; i++)
            {
                game.Advance(Dt, Forward);
                var car = Cars(game);
                var gap = bike.Current.Z - car[2];
                Check(gap >= 3, $"The {kind} and oncoming car overlapped");
                brakedEarly |= car[5] == 1 && gap > 20;
                if (bike.Speed == 0) break;
                approach = bike.Speed;
            }
            var stopped = Cars(game);
            Check(brakedEarly && approach == speed && bike.Speed == 0 && stopped[4] == 0 && bike.Current.Z - stopped[2] < 3.1,
                $"Traffic failed to anticipate the {kind}, or failed to stop at full-speed contact");
            Check(bike.Damage.Front > 0 && game.World.Traffic!.DamageOf(0).Front > 0,
                $"The {kind} and opposing driver did not share a front impact");
            var log = game.InputLog();
            foreach (var hz in new[] { 30, 144 })
            {
                var copy = play(road, Replay.Load(log, road), hz);
                Check(copy.World.Scooter?.Current == bike.Current && Cars(copy).SequenceEqual(stopped) &&
                    copy.World.VehicleCondition().SequenceEqual(game.World.VehicleCondition()),
                    $"{kind} traffic contact changed at {hz} Hz");
            }
        }

        var crossing = new GameSession(road with
        {
            Traffic = [new([[-100, -187], [100, -187], [100, -165], [-100, -165]], 6.5, [new(50.8, 2, 4)])],
        }, "sport");
        crossing.Advance(Dt, Ride);
        Repeat(crossing, Forward, 430);
        var waiting = Cars(crossing);
        Check(waiting[0] < -2.4 && waiting[4] == 0 && waiting[5] == 1, "Cross traffic didn't yield to the approaching rider");
        Repeat(crossing, Forward, 60);
        Check(crossing.World.Scooter!.Speed == 35 && crossing.World.Player.Z < -200 && Cars(crossing)[4] > 0,
            "The bike hit the crossing car or the car stayed stopped after it passed");
    }

    private static double[] Cars(GameSession game) => game.World.Traffic!.Interpolate(1);
    private static bool Near(double a, double b) => Math.Abs(a - b) < 1e-8;

    private static void Repeat(GameSession game, TickInput input, int count)
    {
        for (var i = 0; i < count; i++) game.Advance(Dt, input);
    }

    private static void Reject(Scene scene)
    {
        try { Scene.Load(JsonSerializer.Serialize(scene, GameJson.Default.Scene)); }
        catch (InvalidDataException) { return; }
        throw new InvalidOperationException("Accepted an invalid traffic scene");
    }

    private static void Check(bool success, string message)
    {
        if (!success) throw new InvalidOperationException(message);
    }
}
