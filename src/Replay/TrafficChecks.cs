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
        CheckLoop(street);
        CheckWalker(street, play);
        CheckScooter(street);
        Console.WriteLine("PASS: lane interpolation, terrain, queue braking, walking and scooter clearance, reset and 30/144 Hz traffic replay.");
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
        game.SwitchScene(street with { Traffic = null });
        Check(game.Paused && game.World.Traffic == null && game.Tick == 1, "A district change kept traffic or resumed the clock");
        game.SwitchScene(Scene.Load(JsonSerializer.Serialize(street, GameJson.Default.Scene)));
        Check(game.World.Traffic!.Interpolate(game.Alpha).SequenceEqual(frozen), "Returning restarted traffic");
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
