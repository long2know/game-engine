using System.Text.Json;
using LockNine;

var scenePath = Option("--scene") ?? "web/public/scene/w1.json";
var scene = Scene.Load(File.ReadAllText(scenePath));
if (args.Contains("--self-test"))
{
    SelfTest(scene);
    return;
}

var inputPath = Option("--replay") ?? "tests/relay-replay.json";
var hz = int.Parse(Option("--render-hz") ?? "60");
if (hz is < 10 or > 360) throw new ArgumentOutOfRangeException(nameof(hz), "Choose a rate from 10 to 360 Hz.");
var replay = Replay.Load(File.ReadAllText(inputPath), scene);
var result = Play(scene, replay, hz);
Console.WriteLine(JsonSerializer.Serialize(new
{
    result.Tick,
    result.World.Player,
    result.Mode.PumpOn,
    result.Mode.RelayTick,
    result.Mode.RelayUses,
    result.World.Events,
    result.Mode.DoorTarget,
    Doors = result.World.Doors.Select(door => new { door.Id, door.Open, door.Current }),
    Activity = new
    {
        result.World.Activity.Launches,
        result.World.Activity.Contacts,
        result.World.Activity.LastContactTick,
        result.World.Activity.ContactBudgetDrops,
        Bodies = result.World.Activity.Bodies.Select(body => new { body.Entity, body.Kind,
            body.Current.Position.X, body.Current.Position.Y, body.Current.Position.Z, body.Current.Yaw, body.Current.Roll }),
    },
}));

string? Option(string name)
{
    var index = Array.IndexOf(args, name);
    if (index < 0) return null;
    if (index == args.Length - 1) throw new ArgumentException($"Missing {name} value.");
    return args[index + 1];
}

static GameSession Play(Scene scene, Replay replay, int hz)
{
    var sim = new GameSession(scene);
    sim.LoadReplay(replay);
    var limit = (int)Math.Ceiling((replay.Inputs.Sum(r => r[0]) + 3) * hz / GameSession.TickRate) + 2;
    for (var frame = 0; frame < limit && !sim.ReplayDone; frame++)
        sim.Advance(1.0 / hz, default);
    Check(sim.ReplayDone, "replay didn't finish");
    return sim;
}

static void SelfTest(Scene scene)
{
    var fixture = Replay.Load(File.ReadAllText("tests/relay-replay.json"), scene);
    var a = Play(scene, fixture, 30);
    var b = Play(scene, fixture, 144);
    Check(a.World.Player == b.World.Player && a.Tick == b.Tick && a.InputLog() == b.InputLog(), "render rate changed the replay");
    Check(a.Mode.RelayTick == b.Mode.RelayTick && a.World.Events.SequenceEqual(b.World.Events)
        && a.World.Events is [{ Kind: "pump-restored", Entity: { Zone: "lock-nine", Object: "relay-switch" } }],
        "relay must fire exactly once at the same tick");

    var game = new GameSession(scene);
    var start = game.World.Player;
    game.Pause(true);
    game.Advance(1, new(1, 1, 0, 0, Buttons.Use));
    Check(game.Tick == 0 && game.World.Player == start, "paused sim mutated");
    game.Pause(false);
    Repeat(game, new(1, 0, 0, 0, Buttons.None), 120);
    Check(game.World.Player.X is > 0.9 and < 1.02, "player crossed passage wall");
    game.Reset(scene.Entrance);
    Repeat(game, new(0, 1, 0, 0, Buttons.None), 180);
    Check(game.World.Player.Z < 2 && game.World.Player.Y >= 0, "could not walk from the passage into the hall");
    game.Reset("caustic-b");
    Repeat(game, new(0, 1, 0, 0, Buttons.None), 60);
    Check(game.World.Player.Z >= 1.04 && game.World.Player.Y >= 0, "player fell into the inspection basin");
    game.Reset("stair-foot");
    Repeat(game, new(0, 1, 0, 0, Buttons.None), 100);
    Check(game.World.Player.Y > 1.2 && game.World.Player.Z < -3.4, "could not climb to the stair landing");
    game.Reset("relay");
    game.Advance(0.005, new(0, 0, 0, 0, Buttons.Use));
    game.Advance(0.02, default);
    Check(game.Mode.PumpOn && game.Mode.RelayTick == 1, "an action before the first tick was lost");
    game.Reset(scene.Entrance);
    Check(!game.Mode.PumpOn && game.Tick == 0 && game.World.Events.Count == 0, "reset retained old state");
    ActivityChecks.Run(scene, (scene, route, hz) => Play(scene, route, hz));
    MovementChecks.Run(scene);
    DoorChecks.Run(scene, Play);
    ExplorationChecks();
    Console.WriteLine($"PASS: deterministic {a.Tick}-tick replay at 30 and 144 Hz, relay, wall, basin, action queuing, pause and reset.");
}

static void ExplorationChecks()
{
    const string walk = """
        {"version":1,"zone":"tour","rules":"exploration","units":"meters","entrance":"south",
         "poses":[{"id":"south","eye":[0,1.65,3],"yaw":0,"pitch":0},{"id":"east","eye":[3,1.65,0],"yaw":0,"pitch":0}],
         "objects":[{"id":"tiles","at":[0,-0.1,0],"size":[10,0.2,10],"solid":true},
                    {"id":"rail","at":[0,0.5,0],"size":[2,1,0.1],"solid":true}]}
        """;
    var session = new GameSession(Scene.Load(walk));
    Repeat(session, new(0, 1, 0, 0, Buttons.Sprint | Buttons.Survey | Buttons.Use), 60);
    Check(session.World.Grounded && session.World.Player.Z is > .29 and < .37 &&
        !session.Mode.CanUse && !session.Mode.PumpOn && session.World.Activity.Bodies.Count == 0 &&
        session.World.Events.Count == 0, "Exploration crossed a rail or started a Lock Nine objective");
    session.Reset("east");
    Repeat(session, new(0, 1, 0, 0, Buttons.None), 60);
    Check(session.World.Player.X == 3 && Math.Abs(session.World.Player.Z + 2.45) < .001,
        "A museum destination did not reset to a walkable pose");
    try
    {
        Scene.Load(walk.Replace("exploration", "last-shift"));
    }
    catch (InvalidDataException)
    {
        Console.WriteLine("PASS: exploration without relay or survey, shared collision and destination reset.");
        return;
    }
    throw new InvalidOperationException("A missing relay silently changed a Last Shift scene into an exploration walk");
}

static void Repeat(GameSession game, TickInput input, int ticks)
{
    for (var i = 0; i < ticks; i++) game.Advance(1.0 / GameSession.TickRate, input);
}

static void Check(bool success, string message)
{
    if (!success) throw new InvalidOperationException(message);
}
