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
        CheckForwardCab(street);
        CheckOutbreak(street, play);
        Console.WriteLine("PASS: lane interpolation, traffic yields, parking, takeovers, drift and arcade encounters at 30/144 Hz.");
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

    private static void CheckOutbreak(Scene street, Func<Scene, Replay, int, GameSession> play)
    {
        var road = street with
        {
            Terrain = new(-100, -100, 200, 2, [0, 0, 0, 0]), Traffic = null,
            Parking = [new(0, 0, 0, new(0, 2, 4))], Poses = [new("cross", [-2, 1.65, 0], 0, 0)],
            Population = [new(152, 0, -9, 1, 0, 4, 1, 1, 0)],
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
            var log = game.InputLog();
            foreach (var hz in new[] { 30, 144 })
            {
                var copy = play(road, Replay.Load(log, road), hz);
                Check(copy.World.Scooter?.Current == bike.Current && Cars(copy).SequenceEqual(stopped),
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
