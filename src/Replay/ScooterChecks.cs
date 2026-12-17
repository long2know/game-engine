using System.Text.Json;
using LockNine;

internal static class ScooterChecks
{
    private const double Dt = 1.0 / GameSession.TickRate;
    private static readonly TickInput Ride = new(0, 0, 0, 0, Buttons.Ride);
    private static readonly TickInput Forward = new(0, 1, 0, 0, Buttons.None);
    private static readonly TickInput Brake = new(0, 0, 0, 0, Buttons.Jump);
    private static readonly (string Kind, int Speed, int ThrottleTicks)[] Profiles = [("vespa", 31, 495), ("sport", 35, 400)];

    public static void Run(Scene shift, Func<Scene, Replay, int, GameSession> play)
    {
        var street = Scene.Load("""
            {"version":1,"zone":"tour","rules":"exploration","units":"meters","entrance":"avenue",
             "poses":[{"id":"avenue","eye":[0,-1.5,296],"yaw":3.110592653589793,"pitch":0.082},
                      {"id":"park","eye":[10,-1.5,345],"yaw":0,"pitch":0}],
             "objects":[],"terrain":{"minX":-200,"minZ":288,"spacing":400,"columns":2,"heights":[-3.15,-3.15,-3.15,-3.15]},
             "scooter":{"at":[-1.03,-3.15,297.23],"yaw":3.110592653589793,"minZ":295}}
            """);
        Reject(() => Scene.Load(JsonSerializer.Serialize(shift with { Scooter = street.Scooter }, GameJson.Default.Scene)));
        Reject(() => Replay.Load(JsonSerializer.Serialize(new Replay(1, shift.Zone, shift.Entrance, [[1, 0, 0, 0, 0, 64]]),
            GameJson.Default.Replay), shift));
        CheckParking(street);
        CheckControls(street, play);
        CheckAvenue(street, play);
        CheckSlides(street, play);
        CheckBikeReplay(street, play);
        CheckStreaming(street);
        CheckRoad();
        Console.WriteLine("PASS: Vespa and sport speeds, slides, countersteer, braking, parking, reverse, grade, impacts and 30/144 Hz replay.");
    }

    private static void CheckParking(Scene street)
    {
        var foot = street with { Scooter = null };
        var game = new GameSession(street);
        var control = new GameSession(foot);
        var start = game.World.Scooter!.Current;
        Check(game.Bike == "vespa" && game.World.Scooter.CanMount, "The Vespa wasn't available at the entrance");
        Repeat(game, Forward, 90);
        Repeat(control, Forward, 90);
        game.Advance(Dt, Ride);
        control.Advance(Dt, default);
        Check(game.World.Player == control.World.Player && !game.World.Scooter.Riding,
            "The parked scooter blocked the walk or could be mounted from a distance");

        game.Reset("park");
        Check(game.SelectBike("sport") && !game.SelectBike("unknown") && game.Bike == "sport"
            && game.World.Scooter.Current == start, "Selecting a bike from afar moved it or accepted an invalid profile");
        Check(!game.ParkScooter(0, 297, 0) && !game.ParkScooter(10, 345, 0) && !game.ParkScooter(11, 345, double.NaN)
            && game.World.Scooter.Current == start, "Invalid summons moved the scooter");
        Check(game.ParkScooter(11.5, 345, 0) && game.World.Scooter.CanMount, "A safe destination could not summon the scooter");
        var parking = game.World.Scooter.Current;
        var player = game.World.Player;
        game.SwitchScene(foot);
        Check(game.World.Scooter == null && !game.ParkScooter(11, 345, 0) && !game.SelectBike("vespa"),
            "A disabled scene still had a scooter");
        game.SwitchScene(street);
        Check(game.World.Player == player && game.World.Scooter?.Current == parking && game.Bike == "sport",
            "Walking back lost the parking place or bike");
        game.Advance(Dt, Ride);
        Reject(() => game.SwitchScene(foot));
        Check(game.Scene == street && game.World.Scooter!.Riding && !game.ParkScooter(11, 345, 1),
            "A scene swap or summon moved a mounted scooter");
        game.Reset(street.Entrance);
        Check(game.Bike == "sport" && game.World.Scooter is { Riding: false, CanMount: true } scooter && scooter.Current == start
            && scooter.Previous == start && game.World.Player == game.Previous, "Reset kept a rider or a stale vehicle pose");
        game.Advance(Dt, Forward with { Forward = -1, Buttons = Buttons.Ride });
        Check(game.World.Scooter!.Speed < 0, "S did not start backing up from rest");
        Repeat(game, Forward with { Forward = -1 }, 120);
        Check(game.World.Scooter!.Speed == 0 && game.World.Player.Z is >= 295 and < 296.1,
            "Reverse crossed the configured district boundary");
    }

    private static void CheckControls(Scene street, Func<Scene, Replay, int, GameSession> play)
    {
        var game = new GameSession(street);
        var scooter = game.World.Scooter!;
        game.Advance(.5 * Dt, Ride);
        game.Advance(3.5 * Dt, default);
        Check(scooter.Riding && scooter.CanDismount && game.World.CameraHeight < World.EyeHeight,
            "A queued Ride was lost or toggled twice");
        var heading = scooter.Current.Yaw;
        game.Advance(.2, new(0, 1, .38, .09, Buttons.Sprint | Buttons.Crouch | Buttons.Survey));
        Check(scooter.Speed is > .5 and < 1.5 && !game.Mode.Sprinting && !game.World.Crouched && scooter.Current.Yaw == heading
            && Math.Abs(game.World.Player.Yaw - heading - .38) < 1e-8, "Riding reused walk physics or mouse look steered the vehicle");
        game.Advance(Dt, Ride);
        Repeat(game, Forward, 450);
        var top = scooter.Speed;
        Check(scooter.Riding && !scooter.CanDismount && Math.Abs(top * 3.6 - 111.6) < .01, "Exit while moving or invalid top speed");
        game.Pause(true);
        game.Advance(.2, Brake);
        Check(scooter.Previous == scooter.Current && scooter.Speed == top, "Pausing moved the scooter");
        game.Pause(false);
        game.Advance(.2, default);
        Check(scooter.Speed > top - 1.5 && scooter.Speed < top, "The scooter did not coast");
        game.Advance(.2, Forward with { Strafe = 1 });
        Check(scooter.Current.Yaw - heading is > .02 and < .25 && scooter.Steering > 0
            && Math.Abs(game.World.Player.Yaw - scooter.Current.Yaw - .38) < 1e-8, "Steering lost the rider's view offset");
        var before = scooter.Speed;
        game.Advance(.2, Brake);
        Check(scooter.Braking && scooter.Speed < before - 1.8 && game.World.Grounded, "Space was not held for all ticks");
        Repeat(game, Forward with { Forward = -1 }, 245);
        Check(scooter.Speed is < -1 and > -3, "S did not brake to slow reverse");
        Repeat(game, Brake, 20);
        Check(scooter.CanDismount && scooter.Speed == 0, "Braking failed to stop reverse");
        var parked = scooter.Current;
        game.Advance(3 * Dt, Ride with { Buttons = Buttons.Jump | Buttons.Ride });
        game.Advance(Dt, Brake);
        Check(!scooter.Riding && scooter.CanMount && scooter.Current == parked && game.World.Grounded
            && game.World.CameraHeight == World.EyeHeight, "A dismount jumped or moved the parked scooter");
        game.Advance(Dt, default);
        game.Advance(Dt, Brake);
        Check(!game.World.Grounded, "Releasing and tapping Space after dismount did not jump");
        var log = game.InputLog();
        foreach (var hz in new[] { 30, 144 })
        {
            var copy = play(street, Replay.Load(log, street), hz);
            Check(copy.World.Player == game.World.Player && copy.InputLog() == log && copy.World.Scooter?.Current == parked
                && copy.World.Activity.Bodies.Count == 0 && copy.World.Activity.Launches == 0,
                $"Scooter playback varied with {hz} Hz rendering");
        }
        var held = new Replay(1, street.Zone, street.Entrance, [[1, 0, 0, 0, 0, 64], [1, 0, 0, 0, 0, 72], [4, 0, 0, 0, 0, 8]]);
        Check(play(street, held, 30).World.Grounded, "A held brake in a replay jumped on dismount");
    }

    private static void CheckAvenue(Scene street, Func<Scene, Replay, int, GameSession> play)
    {
        var avenue = street with { Scooter = street.Scooter! with { At = [-.87, -3.15, 298.34] } };
        foreach (var (kind, speed, throttle) in Profiles)
        {
            var game = new GameSession(avenue);
            var scooter = game.World.Scooter!;
            var start = scooter.Current;
            var player = game.World.Player;
            game.Pause(true);
            Check(game.SelectBike(kind) && game.Paused && game.Tick == 0 && game.World.Player == player
                && scooter.Current == start && scooter.Previous == start && scooter.CanMount, "Guide moved the player or bike");
            game.Pause(false);
            game.Advance(Dt, Ride);
            Check(scooter.Riding && !game.SelectBike(kind == "sport" ? "vespa" : "sport") && game.Bike == kind,
                "The profile changed under a seated rider");
            Repeat(game, Forward, throttle - 60);
            var from = scooter.Current;
            Repeat(game, Forward, 60);
            var metres = double.Hypot(scooter.Current.X - from.X, scooter.Current.Z - from.Z);
            Check(Math.Abs(metres - speed) < .01 && scooter.Speed == speed && !scooter.CanDismount,
                $"{kind} did not sustain {speed * 3.6} km/h on the road");
            Repeat(game, new(-1, 0, 0, 0, Buttons.None), 15);
            from = scooter.Current;
            Repeat(game, Brake, 180);
            var stopping = double.Hypot(scooter.Current.X - from.X, scooter.Current.Z - from.Z);
            Check(scooter.Braking && scooter.Speed == 0 && scooter.CanDismount && stopping is > 36 and < 42,
                $"{kind} stopped in {stopping} m");
            Repeat(game, default, 20);
            game.Advance(Dt, Ride);
            Check(!scooter.Riding && scooter.CanMount && game.World.Grounded && game.World.Player.Z is > 490 and < 510
                && scooter.Current.Yaw < start.Yaw - .09, $"Could not steer, brake and park the {kind}");
            var log = game.InputLog();
            foreach (var hz in new[] { 30, 144 })
            {
                var copy = play(avenue, Replay.Load(log, avenue), hz);
                Check(copy.World.Player == game.World.Player && copy.World.Scooter?.Current == scooter.Current &&
                    copy.Bike == kind && copy.InputLog() == log, $"{kind} avenue replay changed at {hz} Hz");
            }
        }
    }

    private static void CheckSlides(Scene street, Func<Scene, Replay, int, GameSession> play)
    {
        var course = street with { Scooter = street.Scooter! with { Yaw = Math.PI } };
        var right = Forward with { Strafe = 1 };
        var left = Forward with { Strafe = -1 };
        foreach (var (kind, speed, throttle) in Profiles)
        {
            var game = new GameSession(course, kind);
            var bike = game.World.Scooter!;
            game.Advance(Dt, Ride);
            Repeat(game, right, 42);
            Check(bike.Speed is > 2 and < 7 && bike.Slip == 0 && bike.Current.Yaw > Math.PI, $"{kind} slid at low speed");
            game.Reset(course.Entrance);
            game.Advance(Dt, Ride);
            var city = Forward with { Forward = 8d / speed };
            Repeat(game, city, 120);
            var corner = bike.Current;
            Repeat(game, city with { Strafe = 1 }, 54);
            Check(bike.Current.Yaw - corner.Yaw > Math.PI / 2 && corner.X - bike.Current.X > 3
                && bike.Current.Z - corner.Z < 5.5 && bike.Slip == 0, $"{kind} could not turn a city corner at 8 m/s");

            game.Reset(course.Entrance);
            game.Advance(Dt, Ride);
            var cruise = Forward with { Forward = 16d / speed };
            Repeat(game, cruise, 240);
            var turn = cruise with { Strafe = 1 };
            game.Advance(Dt, turn with { Buttons = Buttons.Jump });
            Repeat(game, turn, 44);
            var slide = bike.Slip;
            Check(bike.Drifting && !bike.Braking && slide < -7 && bike.Speed > 15,
                $"{kind} failed to sustain a slide after a handbrake tap");
            CheckReplay(game);
            var from = bike.Current;
            Repeat(game, cruise with { Strafe = -1 }, 9);
            Check(bike.Steering < 0 && bike.Slip > slide && bike.Slip < -2
                && double.Hypot(bike.Current.X - from.X, bike.Current.Z - from.Z) > 2,
                $"{kind} lost momentum or flipped its slide under countersteer");
            Repeat(game, cruise, 45);
            Check(!bike.Drifting && bike.Slip == 0, $"{kind} did not hook up after countersteering");
            Repeat(game, right with { Buttons = Buttons.Jump }, 75);
            Check(bike.Drifting && bike.Braking && bike.Speed > 8 && bike.Slip < -.35 * bike.Speed,
                $"{kind} stopped sliding while holding throttle and handbrake");
            game.Reset(course.Entrance);
            Check(!bike.Drifting && bike.Slip == 0, $"{kind} retained a slide after reset");
            game.Advance(Dt, Ride);
            Repeat(game, Forward, throttle);
            Repeat(game, right, 6);
            Repeat(game, Forward, 12);
            Check(bike.Slip == 0 && bike.Speed == speed && bike.Current.Yaw - Math.PI is > 0 and < .025,
                $"{kind} overreacted to a steering tap");

            Repeat(game, right, 45);
            var slip = bike.Slip;
            var (sin, cos) = Math.SinCos((bike.Previous.Yaw + bike.Current.Yaw) / 2);
            var dx = bike.Current.X - bike.Previous.X;
            var dz = bike.Current.Z - bike.Previous.Z;
            Check(bike.Drifting && slip is < -3 and > -8 && Math.Abs((dx * cos + dz * sin) / Dt - slip) < .01
                && double.Hypot(dx, dz) <= speed * Dt, $"{kind} did not carry momentum to the outside of a fast turn");
            CheckReplay(game);
            Repeat(game, Forward, 12);
            var easing = bike.Slip;
            Check(easing > slip && easing < -1, $"{kind} snapped straight or kept sliding on release");
            Repeat(game, Forward, 40);
            Check(bike.Slip == 0 && bike.Speed == speed, $"{kind} failed to regain grip");
            CheckReplay(game);

            Repeat(game, right, 45);
            Repeat(game, left, 12);
            Check(Math.Abs(bike.Slip) < Math.Abs(easing), $"{kind} did not respond to countersteering");
            Repeat(game, left, 45);
            Check(bike.Slip > 3, $"{kind} could not transfer a slide into the opposite turn");
            Repeat(game, Forward, 50);
            var skid = Brake with { Strafe = 1 };
            Repeat(game, skid, 45);
            Check(bike.Slip < 1.5 * slip && bike.Speed > 15 && bike.Braking, $"{kind} did not skid under deliberate braking");
            for (var i = 0; i < 150 && bike.Speed > 0; i++)
            {
                var previous = bike.Slip;
                game.Advance(Dt, skid);
                Check(Math.Abs(bike.Slip - previous) < .75, $"{kind} snapped out of its skid at {bike.Speed} m/s");
            }
            Check(bike.Speed == 0 && bike.Slip == 0 && !bike.Drifting && bike.CanDismount, $"{kind} could not stop after skidding");
            game.Advance(Dt, Ride);
            Check(!bike.Riding && bike.CanMount, $"{kind} could not park after skidding");
            CheckReplay(game);

            var wall = new Placement("side", [-4, -2, 470], [.005, 3, 70], true, false, 0);
            var impact = new GameSession(course with { Objects = [wall] }, kind);
            var sliding = impact.World.Scooter!;
            impact.Advance(Dt, Ride);
            Repeat(impact, Forward, throttle);
            Repeat(impact, right, 30);
            Check(sliding.Slip < -2, $"{kind} did not slide into the wall");
            for (var i = 0; i < 30 && sliding.Speed > 0; i++) impact.Advance(Dt, right);
            var edge = sliding.Current.X - Scooter.Radius - Scooter.Axle * Math.Abs(Math.Sin(sliding.Current.Yaw));
            Check(edge is > -4 and < -3.9 && sliding.Speed == 0 && sliding.Slip == 0 && !sliding.Drifting,
                $"{kind} slid through a thin wall or retained a slide on impact");
            CheckReplay(impact);
        }

        void CheckReplay(GameSession game)
        {
            var replay = Replay.Load(game.InputLog(), game.Scene);
            var bike = game.World.Scooter!;
            foreach (var hz in new[] { 30, 144 })
            {
                var copy = play(game.Scene, replay, hz);
                var other = copy.World.Scooter!;
                Check(copy.World.Player == game.World.Player && other.Current == bike.Current
                    && other.Speed == bike.Speed && other.Slip == bike.Slip && other.Drifting == bike.Drifting,
                    $"{game.Bike} slide changed at {hz} Hz");
            }
        }
    }

    private static void CheckBikeReplay(Scene street, Func<Scene, Replay, int, GameSession> play)
    {
        var game = new GameSession(street);
        game.Reset("park");
        Check(game.ParkScooter(11.5, 345, Math.PI) && game.SelectBike("sport"), "Could not summon and select the sport bike");
        foreach (var next in new[] { "vespa", "sport" })
        {
            game.Advance(Dt, Ride);
            Repeat(game, Forward, 100);
            Repeat(game, Brake, 80);
            game.Advance(Dt, Ride);
            var parked = game.World.Scooter!.Current;
            var previous = game.Bike;
            game.Pause(true);
            Check(game.SelectBike(next) && game.SelectBike(previous) && game.SelectBike(next) && game.World.Scooter.Current == parked,
                "Changing profiles at a stop moved the parked chassis");
            game.Pause(false);
        }
        var log = game.InputLog();
        foreach (var hz in new[] { 30, 144 })
        {
            var copy = play(street, Replay.Load(log, street), hz);
            Check(copy.World.Player == game.World.Player && copy.InputLog() == log && copy.Bike == game.Bike,
                $"Mixed bike replay changed at {hz} Hz");
        }
        var original = new Replay(1, street.Zone, street.Entrance, [[1, 0, 0, 0, 0, 64]]);
        game.LoadReplay(original);
        Check(game.Bike == "vespa" && !game.SelectBike("sport"), "A legacy replay inherited or allowed a different bike");
        Reject(() => Replay.Load(JsonSerializer.Serialize(original with { Bike = "unknown" }, GameJson.Default.Replay), street));
        Reject(() => Replay.Load(JsonSerializer.Serialize(original with { BikeChanges = [new(2, "sport")] }, GameJson.Default.Replay), street));
        Reject(() => play(street, original with { BikeChanges = [new(0, "sport", [10, 345, 0])] }, 30));
        Reject(() => play(street, original with { BikeChanges = [new(1, "sport")] }, 30));
    }

    private static void CheckStreaming(Scene street)
    {
        var wall = new Placement("corner", [0, -2, 352], [9, 3, .08], true, false, 0);
        var layer = street with { Scooter = null, Terrain = null, Objects = [wall] };
        var live = new GameSession(street, "sport");
        var complete = new GameSession(street.WithScenery(layer), "sport");
        foreach (var game in new[] { live, complete })
        {
            game.Advance(Dt, Ride);
            Repeat(game, Forward, 108);
        }
        var rider = live.World.Player;
        Reject(() => live.AddScenery(street));
        Reject(() => live.AddScenery(layer with { Objects = [wall, wall with { Id = "here", At = [rider.X, rider.Y, rider.Z] }] }));
        live.AddScenery(layer);
        Check(live.World.Player == rider && live.World.Scooter!.Riding && live.World.Scooter.Speed > 12,
            "Adding distant scenery disturbed the ride");
        foreach (var game in new[] { live, complete }) Repeat(game, Forward, 198);
        Check(live.World.Player == complete.World.Player && live.World.Player.Z is > 350 and < 352 &&
            live.World.Scooter!.Speed == 0 && live.InputLog() == complete.InputLog(), "Late scenery missed the bike or reset its clock");
    }

    private static void CheckRoad()
    {
        var deck = new Placement("deck", [0, -.1, -80], [30, .2, 180], true, false, 0);
        var road = new Scene(1, "street", "foot", "meters", [new("foot", [1.2, World.EyeHeight, 0], 0, 0)],
            [deck], null, Rules: "exploration", Scooter: new([0, 0, 0], 0));
        var fence = new Placement("rail", [.6, .5, 0], [.01, 1, 8], true, false, 0);
        var divided = new GameSession(road with { Objects = [deck, fence] });
        Check(!divided.World.Scooter!.CanMount && !divided.ParkScooter(-.6, 0, 0), "Transferred through a thin rail");
        var side = new GameSession(road with { Objects = [deck, fence with { At = [-.6, .5, 0] }] });
        Repeat(side, new(-1, 0, 0, 0, Buttons.None), 60);
        Check(side.World.Player.X is > .6 and < .67 && side.World.Scooter!.CanMount, "Walked through the parked chassis");
        side.Advance(Dt, Ride);
        Check(side.World.Scooter!.Riding, "Walking collision prevented boarding");
        side.Advance(Dt, Ride);
        Check(!side.World.Scooter.Riding && side.World.Grounded && side.World.Player.X > .7,
            "Dismount crossed the rail instead of using the clear side");

        foreach (var (kind, speed, throttle) in Profiles)
        foreach (var obstacle in new[] {
            new Placement("wall", [0, 1, -150], [8, 2, .005], true, false, .39),
            new Placement("stair", [0, .035, -150], [8, .07, .3], true, true, 0),
        })
        {
            var game = new GameSession(road with { Objects = [deck, obstacle] }, kind);
            game.Advance(Dt, Ride);
            Repeat(game, Forward, throttle - 60);
            Check(game.World.Scooter!.Speed == speed, $"The {kind} did not reach full speed before the barrier");
            Repeat(game, Forward, 240);
            Check(game.World.Scooter.Speed == 0 && game.World.Player.Z is > -149.2 and < -148.5 && game.World.Player.Y == 0,
                $"The {kind} rode over or tunneled through {obstacle.Id}");
            Repeat(game, Forward with { Forward = -1 }, 90);
            Check(game.World.Player.Z > -147.3 && game.World.Scooter.Speed < 0, $"The {kind} could not reverse away");
        }
        var hill = new GameSession(road with { Objects = [], Terrain = new(-10, -10, 20, 2, [1, 1, -1, -1]) });
        hill.Advance(Dt, Ride);
        Repeat(hill, Forward, 70);
        var pose = hill.World.Scooter!.Current;
        Check(pose.Y > .2 && Math.Abs(pose.Y + .1 * pose.Z) < 1e-8 && pose.Pitch > .09 && hill.World.Grounded,
            "The chassis did not follow a rising street");
        Repeat(hill, Forward, 110);
        Check(hill.World.Scooter.Speed == 0 && hill.World.Player.Z is > -9.4 and < -9.2 &&
            hill.World.Scooter.Damage == default, "An unsupported bank allowed travel or caused a false crash");
    }

    private static void Repeat(GameSession game, TickInput input, int count)
    {
        for (var i = 0; i < count; i++) game.Advance(Dt, input);
    }

    private static void Reject(Action action)
    {
        try { action(); }
        catch (InvalidDataException) { return; }
        throw new InvalidOperationException("Accepted an incompatible scooter scene, replay or district change");
    }

    private static void Check(bool success, string message)
    {
        if (!success) throw new InvalidOperationException(message);
    }
}
