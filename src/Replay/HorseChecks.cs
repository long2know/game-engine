using System.Text.Json;
using LockNine;

internal static class HorseChecks
{
    private const double Dt = 1.0 / GameSession.TickRate;
    private static readonly TickInput Ride = new(0, 0, 0, 0, Buttons.Ride);
    private static readonly TickInput Trot = new(0, 1, 0, 0, Buttons.None);
    private static readonly TickInput Gallop = Trot with { Buttons = Buttons.Sprint };
    private static readonly TickInput Brake = new(0, 0, 0, 0, Buttons.Jump);

    public static void Run(Scene shift, Func<Scene, Replay, int, GameSession> play)
    {
        var field = Scene.Load("""
            {"version":1,"zone":"country","rules":"exploration","units":"meters","entrance":"horse",
             "poses":[{"id":"horse","eye":[-1.9,1.65,704.2],"yaw":1.04,"pitch":-0.3},
                      {"id":"right","eye":[1.6,1.65,703],"yaw":0,"pitch":0}],
             "objects":[],"terrain":{"minX":-160,"minZ":544,"spacing":320,"columns":2,"heights":[0,0,0,0]},
             "horse":{"at":[0,0,703],"yaw":0,"mud":[{"x":0,"z":681,"rx":4.2,"rz":10,"yaw":0}]}}
            """);
        var horse = field.Horse!;
        Reject(shift with { Horse = horse });
        Reject(field with { Scooter = new([3, 0, 703], 0) });
        Reject(field with { Horse = horse with { Mud = [horse.Mud[0] with { Rx = 0 }] } });
        Reject(field with { Horse = horse with { At = [0, 0, 544] } });
        Reject(field with { Objects = [new("oak", [0, 1, 702], [.3, 3, .3], true, false, 0)] });

        var patch = new MudPatch(-3.3 * Math.Cos(.6), 703 - 3.3 * Math.Sin(.6), 4, 1, .6);
        var overlap = new GameSession(field with { Horse = horse with { Mud = [patch, new(.9, 703, 1, 1, 0)] } });
        Check(Math.Abs(overlap.World.Horse!.Mud - .5) < 1e-9, "Rotated mud edges did not take the strongest patch");
        Transfers(field);
        var dry = field with { Horse = horse with { Mud = [] } };
        Traction(field, dry, play);
        Terrain(dry);
        Console.WriteLine("PASS: horse transfers, gaits, mud, steering, slopes, obstacles, reset and 30/144 Hz replay.");
    }

    private static void Transfers(Scene field)
    {
        var fence = new Placement("rail", [-.65, .6, 703], [.01, 1.2, 8], true, false, 0);
        var game = new GameSession(field with { Objects = [fence] });
        var horse = game.World.Horse!;
        game.Advance(Dt, Ride);
        Check(!horse.CanMount && !horse.Riding, "Mounted through a thin rail");
        game.Reset("right");
        Repeat(game, new(-1, 0, 0, 0, Buttons.None), 60);
        Check(game.World.Player.X is > .7 and < .8 && horse.CanMount, "Walked through the parked horse");
        game.Advance(Dt, Ride);
        game.Advance(3 * Dt, Ride with { Buttons = Buttons.Ride | Buttons.Jump });
        Check(!horse.Riding && game.World.Player.X > 1 && horse.CanMount && game.World.Grounded &&
            game.World.CameraHeight == World.EyeHeight, "Dismount crossed a rail or the brake jumped on foot");
        Repeat(game, new(1, 0, 0, 0, Buttons.None), 60);
        Check(!horse.CanMount, "Could mount the horse from too far away");

        var left = fence with { At = [-.65, .6, 698] };
        game = new GameSession(field with { Objects = [left, left with { Id = "right", At = [.65, .6, 698] }] });
        game.Advance(Dt, Ride);
        Repeat(game, Trot, 65);
        Repeat(game, Brake, 35);
        game.Advance(Dt, Ride);
        Check(game.World.Horse is { Riding: true, Speed: 0, CanDismount: false }, "Parked through a blocked exit");
    }

    private static void Traction(Scene wet, Scene dry, Func<Scene, Replay, int, GameSession> play)
    {
        var field = new GameSession(wet);
        var control = new GameSession(dry);
        var horse = field.World.Horse!;
        var other = control.World.Horse!;
        var start = horse.Current;
        var right = Gallop with { Strafe = 1 };
        foreach (var game in new[] { field, control })
        {
            game.Advance(.5 * Dt, Ride);
            game.Advance(3.5 * Dt, default);
            Check(game.World.Mounted && game.World.CameraHeight == 2.26 && game.World.Player is { Yaw: 0, Pitch: -.15 },
                "Queued mount did not align the saddle view");
            game.Advance(.2, new(0, 0, .4, .1, Buttons.Crouch));
            Repeat(game, Gallop, 175);
            game.Advance(Dt, Ride);
            Repeat(game, right, 20);
        }
        Check(horse.Riding && !horse.CanDismount && !field.Mode.Sprinting && !field.World.Crouched &&
            Math.Abs(field.World.Player.Yaw - horse.Current.Yaw - .4) < 1e-9, "Lost independent look or dismounted at speed");
        Check(other.Speed == 11 && other.Slip == 0 && horse.Speed is > 7 and < 9 && horse.Mud == 1 && horse.Slip < -1,
            "Fast turn did not slow and carry momentum to the outside in mud");
        var (sin, cos) = Math.SinCos((horse.Current.Yaw + horse.Previous.Yaw) / 2);
        var side = (horse.Current.X - horse.Previous.X) * cos + (horse.Current.Z - horse.Previous.Z) * sin;
        Check(Math.Abs(side / Dt - horse.Slip) < .001, "Slip did not match lateral travel");
        var before = horse.Distance;
        field.Advance(1.5 * Dt, right);
        var frame = horse.Interpolate(field.Alpha);
        Check(frame.Length == 14 && frame[0] == 1 && frame[3] > horse.Previous.X && frame[3] < horse.Current.X &&
            Math.Abs(2 * frame[10] - before - horse.Distance) < 1e-9 && frame[12] == horse.Slip,
            "The horse and signed travel did not interpolate together");
        var log = field.InputLog();
        foreach (var hz in new[] { 30, 144 })
        {
            var copy = play(wet, Replay.Load(log, wet), hz);
            Check(copy.World.Player == field.World.Player && copy.InputLog() == log &&
                copy.World.Horse!.Interpolate(copy.Alpha).SequenceEqual(horse.Interpolate(1)),
                $"Horse playback changed at {hz} Hz");
        }
        field.Pause(true);
        field.Advance(.2, Brake);
        Check(horse.Previous == horse.Current && horse.Interpolate(0)[10] == horse.Distance, "Pause rewound the stride");
        field.Pause(false);
        var speed = horse.Speed;
        field.Advance(.2, Brake);
        control.Advance(.2, Brake);
        Check(other.Speed < 9 && horse.Braking && horse.Speed > speed - 1 && horse.Slip < -.5, "Lost the skid under braking");
        Repeat(field, Brake, 150);
        Check(horse.CanDismount && horse.Speed == 0 && horse.Slip == 0, "Held Space did not stop the horse");
        field.Reset(wet.Entrance);
        Check(!horse.Riding && horse.CanMount && horse.Distance == 0 && horse.Current == start && horse.Previous == start &&
            !horse.Braking && field.World.Player == field.Previous, "Reset retained the rider or old stride");
        field.Advance(Dt, Ride);
        field.Advance(.2, new(-1, 0, 0, 0, Buttons.None));
        Check(horse.Current.Yaw < -.1 && horse.Turn < 0 && horse.Distance == 0, "Could not pivot without travelling");
    }

    private static void Terrain(Scene dry)
    {
        var hill = new GameSession(dry with { Entrance = "right", Terrain = new(-8, 695, 16, 2, [1.6, 1.6, -1.6, -1.6]) });
        hill.Advance(Dt, Ride);
        var mount = hill.World.Horse!;
        Repeat(hill, Trot with { Forward = .4 }, 30);
        Check(mount.Speed is > 1.5 and < 2, "Light stick input did not walk");
        Repeat(hill, Trot with { Buttons = Buttons.Crouch }, 30);
        Check(mount.Speed == 1.65 && !hill.World.Crouched, "The walking aid crouched the rider or broke into a trot");
        Repeat(hill, Trot, 60);
        var p = mount.Current;
        Check(mount.Speed == 4.7 && p.Pitch > .19 && p.Y > .7 && Math.Abs(p.Y - (703 - p.Z) * .2) < 1e-9,
            "Trot did not follow the rising ground");
        Repeat(hill, Gallop, 100);
        Check(mount.Speed == 0 && mount.Current.Z is > 696.4 and < 696.6, "Rode off the height field");
        hill.Reset("right");
        Repeat(hill, Trot, 240);
        Check(hill.World.Grounded && hill.World.Player.Z is > 695 and < 695.3, "Walked off the height field");

        foreach (var obstacle in new[] {
            new Placement("tree", [.4, 1, 680], [.2, 3, .2], true, false, 0),
            new Placement("rail", [0, .7, 680], [10, 1.4, .005], true, false, .3),
            new Placement("branch", [0, 2.2, 680], [3, .1, .1], true, false, 0),
        })
        {
            var game = new GameSession(dry with { Objects = [obstacle] });
            var horse = game.World.Horse!;
            game.Advance(Dt, Ride);
            Repeat(game, Gallop, 240);
            Check(horse.Speed == 0 && horse.Current.Z is > 681 and < 682, $"Galloped through the {obstacle.Id}");
            var distance = horse.Distance;
            Repeat(game, Trot with { Forward = -1 }, 60);
            Check(horse.Speed < -1 && horse.Distance < distance - 1, $"Failed to back away from the {obstacle.Id}");
        }
    }

    private static void Repeat(GameSession game, TickInput input, int count)
    {
        for (var i = 0; i < count; i++) game.Advance(Dt, input);
    }

    private static void Reject(Scene scene)
    {
        try { _ = new GameSession(Scene.Load(JsonSerializer.Serialize(scene, GameJson.Default.Scene))); }
        catch (InvalidDataException) { return; }
        throw new InvalidOperationException("Accepted an invalid horse scene");
    }

    private static void Check(bool success, string message)
    {
        if (!success) throw new InvalidOperationException(message);
    }
}
