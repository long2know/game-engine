using System.Text.Json;
using LockNine;

internal static class DoorChecks
{
    private const double Dt = 1.0 / GameSession.TickRate;
    private static readonly TickInput Use = new(0, 0, 0, 0, Buttons.Use);
    private static readonly TickInput Sprint = new(0, 1, 0, 0, Buttons.Sprint);

    public static void Run(Scene source, Func<Scene, Replay, int, GameSession> play)
    {
        var walk = source with
        {
            Poses = [.. source.Poses, new("inside-gallery", [1.6, World.EyeHeight, 18.6], Math.PI / 2, 0),
                new("outside-baths", [0, World.EyeHeight, 47.7], 0, 0)],
            Objects = [.. source.Objects, new("threshold-deck", [2, -.1, 33], [12, .2, 38], true, false, 0)],
            Doors = [new("gallery-garden", [3.9, 0, 18.6], "x", 1.88, 2.42),
                new("baths-garden", [0, 0, 45.4], "z", 2.36, 2.6)],
        };
        var scene = Scene.Load(JsonSerializer.Serialize(walk, GameJson.Default.Scene));
        CheckPassage(scene, "inside-gallery", 0, play);
        CheckPassage(scene, "outside-baths", 1, play);
        CheckRotatedGate(play);

        // Overlap both targets deliberately: one Use must not consume two interactions.
        var at = source.Relay?.At ?? throw new InvalidDataException("Missing test relay.");
        var relay = new GameSession(source with { Doors = [new("near-relay", [at[0], 0, at[2]], "z", 2, 2.4)] });
        relay.Reset("relay");
        relay.Advance(3 * Dt, Use);
        Check(relay.Mode.PumpOn && !relay.World.Doors[0].Open && relay.Mode.DoorTarget == 0,
            "Restoring the relay also opened the door or disabled subsequent door use");
        relay.Advance(Dt, Use);
        Check(relay.World.Doors[0].Open && relay.Mode.RelayUses == 1 && relay.World.Events.Count == 2,
            "Door use changed the relay count");
        Console.WriteLine("PASS: two-way garden doors and rotated gate, mid-travel reversal, threshold safety, relay priority and 30/144 Hz replay.");
    }

    private static void CheckRotatedGate(Func<Scene, Replay, int, GameSession> play)
    {
        const double heading = Math.PI / 2 + .84;
        var (sin, cos) = Math.SinCos(.84);
        var terrace = new Scene(1, "terrace", "landing", "meters",
            [new("landing", [-2.3 * cos, 3 + World.EyeHeight, -2.3 * sin], heading, 0)],
            [new("deck", [0, 2.9, 0], [12, .2, 12], true, false, 0)], null,
            Doors: [new("gate", [0, 3, 0], "x", 2, 2.42, -.84)], Rules: "exploration");
        var json = JsonSerializer.Serialize(terrace, GameJson.Default.Scene);
        var scene = Scene.Load(json);
        CheckPassage(scene, "landing", 0, play);

        var gate = new DoorState(scene.Doors![0]);
        double? Aim(double gap, double side, double turn = 0, double pitch = 0) =>
            gate.AimDistance(new(-gap * cos - side * sin, 3, -gap * sin + side * cos, heading + turn, pitch),
                World.EyeHeight, .245);

        Check(Aim(2.3, .99) is > 2.29 and < 2.31 && Aim(2.3, 1.01) is null,
            "The rotated gate's usable width did not match its opening");
        Check(Aim(1.5, 0, pitch: .6) is null && Aim(1.5, 0, pitch: -.85) is null &&
            Aim(2.3, 0, pitch: .25) != null && Aim(2.3, 0, pitch: .3) is null,
            "The elevated gate ignored its vertical bounds or pitched reach");

        const double turn = -Math.PI / 4;
        Check(Aim(.20, 1.18, turn) != null, "The corner approach missed the gate");
        gate.Step(true);
        Check(Aim(.20, 1.18, turn) is null && Aim(.24, 1.18, turn) != null,
            "The gate could close on an occupied corner or stayed blocked after clearing it");

        try
        {
            Scene.Load(json.Replace("-0.84", "1e999"));
            throw new InvalidOperationException("Accepted a non-finite sliding door yaw");
        }
        catch (InvalidDataException) { }
    }

    private static void CheckPassage(Scene scene, string start, int index, Func<Scene, Replay, int, GameSession> play)
    {
        var game = new GameSession(scene);
        game.Reset(start);
        var door = game.World.Doors[index];
        var at = scene.Doors![index].At;
        var (sin, cos) = Math.SinCos(game.World.Player.Yaw);
        double Gap() => (at[0] - game.World.Player.X) * sin - (at[2] - game.World.Player.Z) * cos;
        void Move(int ticks, TickInput input)
        {
            for (int i = 0; i < ticks; i++) game.Advance(Dt, input);
        }

        Check(game.Mode.DoorTarget == index, "The facing door was not usable on approach");
        game.Advance(Dt, Use with { Yaw = Math.PI });
        Move(6, Sprint);
        game.Advance(Dt, Use with { Yaw = Math.PI });
        Check(game.Mode.DoorTarget == -1 && game.World.Events.Count == 0, "Used a distant door or one behind the player");
        Move(48, Sprint);
        game.Advance(Dt, Sprint with { Buttons = Buttons.Jump });
        Move(45, Sprint with { Buttons = Buttons.Crouch });
        Check(Gap() is > .29 and < .37 && game.World.Grounded, "Passed a closed door by sprinting, jumping or crouching");

        game.Advance(.5 * Dt, Use);
        game.Advance(7.5 * Dt, default);
        var partway = door.Current;
        Check(door.Open && partway is > 0 and < 1 && door.Previous < partway && game.World.Events.Count == 1,
            "A queued door press was lost, repeated, or snapped to the end");
        game.Pause(true);
        game.Advance(.2, Use);
        game.Pause(false);
        Check(door.Current == partway && door.Previous == partway, "Pause advanced or rewound a moving door");
        game.Advance(Dt, Use);
        Check(!door.Open && door.Current < partway && door.Current > 0, "Reversing an opening door snapped or stalled");
        game.Advance(Dt, default);
        game.Advance(Dt, Use);
        for (var i = 0; i < 60 && door.Current < 1; i++)
        {
            game.Advance(Dt, Sprint);
            Check(Gap() > .29, "Passed through the leaves before they cleared the opening");
        }
        Check(door.Current == 1 && game.World.Doors.All(d => d == door || !d.Open), "The selected door did not open independently");

        Move(3, Sprint);
        game.Advance(Dt, Use with { Buttons = Buttons.Use | Buttons.Crouch | Buttons.Jump });
        Check(Gap() is > 0 and < .25 && game.World.Crouched && !game.World.Grounded && door.Open,
            "A door closed on the jumping, crouched player");
        Move(5, Sprint);
        game.Advance(Dt, Use with { Yaw = Math.PI });
        Check(Gap() is < 0 and > -.25 && door.Open && game.Mode.DoorTarget == -1,
            "Turning mid-crossing allowed a door to close on the player");
        Move(19, new(0, -1, 0, 0, Buttons.None));
        game.Advance(Dt, Use);
        Move(24, Sprint);
        Check(Gap() < -.29 && door.Current is > 0 and < 1 && !door.Open, "Crossed a closing door from the far side");
        Move(24, Sprint);
        Check(door.Current == 0 && Gap() < -.29, "The door did not close on the far side");
        game.Advance(Dt, Use);
        Move(60, Sprint);
        Check(Gap() > .25, "Could not reopen and walk back through the same door");
        game.Advance(Dt, Use with { Yaw = Math.PI });
        Check(!door.Open && door.Current is > 0 and < 1 && game.World.Events.Count == 6 && game.Mode.RelayUses == 0,
            "A blocked use emitted an event, or a door activated the relay");

        var log = game.InputLog();
        var replay = Replay.Load(log, scene);
        foreach (var hz in new[] { 30, 144 })
        {
            var copy = play(scene, replay, hz);
            var end = copy.World.Doors[index];
            Check(copy.World.Player == game.World.Player && copy.InputLog() == log && copy.World.Events.SequenceEqual(game.World.Events)
                && end.Open == door.Open && end.Current == door.Current && end.Previous == end.Current,
                $"Door state or crossing depended on the {hz} Hz render clock");
        }
        game.Reset(start);
        Check(!door.Open && door.Current == 0 && door.Previous == 0 && game.World.Events.Count == 0,
            "Reset retained a moving door");
    }

    private static void Check(bool success, string message)
    {
        if (!success) throw new InvalidOperationException(message);
    }
}
