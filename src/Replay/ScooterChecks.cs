using System.Text.Json;
using LockNine;

internal static class ScooterChecks
{
    private const double Dt = 1.0 / GameSession.TickRate;
    private static readonly TickInput Ride = new(0, 0, 0, 0, Buttons.Ride);
    private static readonly TickInput Forward = new(0, 1, 0, 0, Buttons.None);
    private static readonly TickInput Brake = new(0, 0, 0, 0, Buttons.Jump);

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
        CheckRoad();
        Console.WriteLine("PASS: scooter transfers, held braking, reverse, grade, barriers, district limits and 30/144 Hz replay.");
    }

    private static void CheckParking(Scene street)
    {
        var foot = street with { Scooter = null };
        var game = new GameSession(street);
        var control = new GameSession(foot);
        var start = game.World.Scooter!.Current;
        Check(game.World.Scooter.CanMount, "The scooter wasn't available at the entrance");
        Repeat(game, Forward, 90);
        Repeat(control, Forward, 90);
        game.Advance(Dt, Ride);
        control.Advance(Dt, default);
        Check(game.World.Player == control.World.Player && !game.World.Scooter.Riding,
            "The parked scooter blocked the walk or could be mounted from a distance");

        game.Reset("park");
        Check(!game.ParkScooter(0, 297, 0) && !game.ParkScooter(10, 345, 0) && !game.ParkScooter(11, 345, double.NaN)
            && game.World.Scooter.Current == start, "Invalid summons moved the scooter");
        Check(game.ParkScooter(11.5, 345, 0) && game.World.Scooter.CanMount, "A safe destination could not summon the scooter");
        var parking = game.World.Scooter.Current;
        var player = game.World.Player;
        game.SwitchScene(foot);
        Check(game.World.Scooter == null && !game.ParkScooter(11, 345, 0), "A disabled scene still had a scooter");
        game.SwitchScene(street);
        Check(game.World.Player == player && game.World.Scooter?.Current == parking, "Walking back lost the parking place");
        game.Advance(Dt, Ride);
        Reject(() => game.SwitchScene(foot));
        Check(game.Scene == street && game.World.Scooter!.Riding && !game.ParkScooter(11, 345, 1),
            "A scene swap or summon moved a mounted scooter");
        game.Reset(street.Entrance);
        Check(game.World.Scooter is { Riding: false, CanMount: true } scooter && scooter.Current == start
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
        Repeat(game, Forward, 360);
        var top = scooter.Speed;
        Check(scooter.Riding && !scooter.CanDismount && top * 3.6 is > 60 and < 70, "Exit while moving or invalid top speed");
        game.Pause(true);
        game.Advance(.2, Brake);
        Check(scooter.Previous == scooter.Current && scooter.Speed == top, "Pausing moved the scooter");
        game.Pause(false);
        game.Advance(.2, default);
        Check(scooter.Speed > top - 1 && scooter.Speed < top, "The scooter did not coast");
        game.Advance(.2, Forward with { Strafe = 1 });
        Check(scooter.Current.Yaw - heading is > .02 and < .25 && scooter.Steering > 0
            && Math.Abs(game.World.Player.Yaw - scooter.Current.Yaw - .38) < 1e-8, "Steering lost the rider's view offset");
        var before = scooter.Speed;
        game.Advance(.2, Brake);
        Check(scooter.Braking && scooter.Speed < before - 1.8 && game.World.Grounded, "Space was not held for all ticks");
        Repeat(game, Forward with { Forward = -1 }, 230);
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

    private static void CheckRoad()
    {
        var deck = new Placement("deck", [0, -.1, -40], [30, .2, 100], true, false, 0);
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

        foreach (var obstacle in new[] {
            new Placement("wall", [0, 1, -68], [8, 2, .005], true, false, .39),
            new Placement("stair", [0, .035, -68], [8, .07, .3], true, true, 0),
        })
        {
            var game = new GameSession(road with { Objects = [deck, obstacle] });
            game.Advance(Dt, Ride);
            Repeat(game, Forward, 450);
            Check(game.World.Scooter!.Speed == 0 && game.World.Player.Z is > -67.2 and < -66.5 && game.World.Player.Y == 0,
                $"Rode over or tunneled through {obstacle.Id}");
        }
        var hill = new GameSession(road with { Objects = [], Terrain = new(-10, -10, 20, 2, [1, 1, -1, -1]) });
        hill.Advance(Dt, Ride);
        Repeat(hill, Forward, 70);
        var pose = hill.World.Scooter!.Current;
        Check(pose.Y > .2 && Math.Abs(pose.Y + .1 * pose.Z) < 1e-8 && pose.Pitch > .09 && hill.World.Grounded,
            "The chassis did not follow a rising street");
        Repeat(hill, Forward, 110);
        Check(hill.World.Scooter.Speed == 0 && hill.World.Player.Z is > -9.4 and < -9.2, "Rode off an unsupported bank");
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
