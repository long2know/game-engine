using System.Text.Json;
using LockNine;

internal static class TransitChecks
{
    public static void Run(Func<Scene, Replay, int, GameSession> play)
    {
        var scene = Scene.Load("""
            {"version":1,"zone":"transit","rules":"exploration","units":"meters","entrance":"bay",
             "poses":[{"id":"bay","eye":[3,1.65,50],"yaw":0,"pitch":0},
                      {"id":"away","eye":[18,1.65,50],"yaw":0,"pitch":0}],
             "objects":[{"id":"platform","at":[2004,0.55,-50],"size":[6,1,150],"solid":true}],
             "terrain":{"minX":-100,"minZ":-100,"spacing":200,"columns":2,"heights":[0,0,0,0]},
             "transit":{"start":100,"stops":[
                {"id":"a","at":[3,0,50],"links":[],"platform":false},
                {"id":"b","at":[3,0,0],"links":[],"platform":false},
                {"id":"c","at":[3,0,-50],"links":[3],"platform":false},
                {"id":"rail","at":[2004,1.05,0],"links":[2],"platform":true},
                {"id":"end","at":[2004,1.05,-100],"links":[],"platform":true}],
                "lines":[
                  {"kind":"bus","stops":[0,1,2],"path":[[0,50],[0,-50]],"calls":[0,50,100],"runs":[[140,200,260]]},
                  {"kind":"metro","stops":[3,4],"path":[[2000,0],[2000,-100]],"calls":[0,100],"runs":[[360,420]]},
                  {"kind":"metro","stops":[4,3],"path":[[2000,-100],[2000,0]],"calls":[0,100],"runs":[[460,520]]}
                ]}}
            """);
        var game = new GameSession(scene);
        var service = game.World.Transit!;
        var use = new TickInput(0, 0, 0, 0, Buttons.Transit);
        game.Reset("away");
        game.Advance(1.0 / 60, use);
        Check(service.Seconds < 101 && !service.Aboard && !game.World.Events.Any(), "Boarded away from a stop");
        game.Reset("bay");
        game.Advance(1.0 / 60, use);
        Check(service.Seconds == 125 && !service.Aboard && service.Vehicles is [{ Door: 1, Speed: 0 }],
            "Wait did not stop at the next open doors");
        game.Advance(1.0 / 60, use);
        for (int i = 0; i < 50; i++) game.Advance(.2, new(1, 1, 0, 0, Buttons.Jump | Buttons.Ride));
        Check(service.Aboard && game.World.Player is { X: 0, Z: > 0 and < 50 } && game.World.CameraHeight == 1.55,
            "Passenger did not follow the scheduled run");
        var p = game.World.Player;
        var time = service.Seconds;
        game.Pause(true);
        game.Advance(.2, use);
        Check(service.Seconds == time && game.World.Player == p, "Pause lost the passenger");

        double[] Tap(Buttons key) => [1, 0, 0, 0, 0, (int)key];
        double[] Rest(int n) => [n, 0, 0, 0, 0, 0];
        var via = Tap(Buttons.Transit);
        var skip = Tap(Buttons.Connect);
        var route = new Replay(1, scene.Zone, "bay",
            [via, via, Rest(240), via, skip, Rest(312), via, skip, Rest(312), via, via, via, skip, Rest(312)]);
        var a = play(scene, Replay.Load(JsonSerializer.Serialize(route, GameJson.Default.Replay), scene), 30);
        var b = play(scene, route, 144);
        Check(a.World.Events.SequenceEqual(b.World.Events) && a.World.Player == b.World.Player &&
            a.World.Transit!.Frame().SequenceEqual(b.World.Transit!.Frame()), "Render cadence changed the connection");
        Check(a.World.Player is { X: 2004, Z: -100 } && a.World.Grounded && !a.World.Mounted &&
            a.World.Events.Where(e => e.Kind == "alight").Select(e => e.Entity.Object).SequenceEqual(["b", "c", "end"]),
            "Missed a requested stop, transfer or terminus");
        var plan = scene.Transit!;
        var line = plan.Lines[0];
        var crossing = scene with
        {
            Poses = [new("bay", [0, 1.65, 32], 0, 0)],
            Traffic = [new([[15, 15], [15, -15], [20, -15]], 5, [])],
            Transit = plan with { Start = 140, Lines = [line with { Runs = [line.Runs[0], line.Runs[0]] }, .. plan.Lines[1..]] },
        };
        var pedestrian = new GameSession(crossing);
        for (int i = 0; i < 100; i++) pedestrian.Advance(.2, default);
        var stopped = pedestrian.World.Transit!.Vehicles.Single();
        Check(stopped.Speed == 0 && stopped.Pose.Z > pedestrian.World.Player.Z + 6,
            "Overlapping scheduled buses or a bus crossed the player");
        for (int i = 0; i < 10; i++) pedestrian.Advance(.2, new(1, 0, 0, 0, 0));
        Check(pedestrian.World.Transit.Vehicles.Single().Speed > 0, "Bus did not resume after a crossing");
        var convoy = new GameSession(crossing with
        {
            Poses = [new("bay", [-3, 1.65, 67], 0, 0)],
            Parking = [new(0, 67, 0, new(0, 2, 4))],
            Transit = plan with { Start = 125 },
        });
        convoy.Advance(1.0 / 60, new(0, 0, 0, 0, Buttons.Car));
        for (var i = 0; i < 5; i++) convoy.Advance(.2, default);
        Check(convoy.DriveRoute([0, 67, 0, -15]), "Could not join the bus lane");
        for (var i = 0; i < 330; i++) convoy.Advance(.2, default);
        Check(convoy.Pilot == PilotStatus.Yielding && convoy.World.Player.Z is > 8 and < 14,
            "Did not queue behind a bus during a scheduled stop");
        for (var i = 0; i < 235; i++) convoy.Advance(.2, default);
        Check(convoy.Pilot == PilotStatus.Arrived && convoy.World.Player.Z < -13 && convoy.World.Traffic!.DamageOf(0) == default,
            "Self-drive failed to pull away after a long stop or hit the bus");
        Reject(scene with { Transit = plan with { Lines = [line with { Runs = [[140, 130, 260]] }, .. plan.Lines[1..]] } });
        Reject(scene with { Transit = plan with { Lines = [line with { Calls = [0, 50, 97] }, .. plan.Lines[1..]] } });
        Reject(scene with { Transit = plan with { Stops = [plan.Stops[0] with { Links = [5] }, .. plan.Stops[1..]] } });
        Console.WriteLine("PASS: scheduled wait, passenger motion, requested stop, platform transfer and 30/144 Hz transit replay.");
    }

    private static void Reject(Scene invalid)
    {
        try { Scene.Load(JsonSerializer.Serialize(invalid, GameJson.Default.Scene)); }
        catch (InvalidDataException) { return; }
        throw new InvalidOperationException("Accepted invalid transit layout.");
    }

    private static void Check(bool ok, string reason)
    {
        if (!ok) throw new InvalidOperationException(reason);
    }
}
