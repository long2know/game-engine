using System.IO.Pipelines;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace LockNine;

public sealed record Scene(int Version, string Zone, string Entrance, string Units, Pose[] Poses, Placement[] Objects, Relay? Relay,
    SceneBounds? Bounds = null, ActivityPlan? Activity = null, Hydraulics? Hydraulics = null, SlidingDoor[]? Doors = null,
    string Rules = "last-shift", HeightField? Terrain = null, ScooterSpawn? Scooter = null, TrafficLane[]? Traffic = null,
    ParkedCar[]? Parking = null, StreetWalker[]? Population = null, TransitPlan? Transit = null,
    Breakable[]? Breakables = null, HorseSpawn? Horse = null)
{
    public static Scene Load(string json) => Validate(JsonSerializer.Deserialize(json, GameJson.Default.Scene));

    public static async Task<Scene> LoadAsync(PipeReader json, double[] heights, int[] tiles, byte[] relief)
    {
        var scene = await JsonSerializer.DeserializeAsync(json, GameJson.Default.Scene);
        if (heights.Length == 0 && tiles.Length == 0 && relief.Length == 0) return Validate(scene);
        if (scene?.Terrain is not { Heights.Length: 0, Detail: { Steps: >= 2 and <= 64, Offsets.Count: 0 } detail } terrain)
            throw new InvalidDataException("Terrain arrays require an empty ground grid.");
        var stride = (detail.Steps - 1) * (detail.Steps - 1);
        if ((long)stride * tiles.Length != relief.Length) throw new InvalidDataException("Missing ground samples.");
        for (var i = 0; i < tiles.Length; i++)
        {
            var samples = new sbyte[stride];
            Buffer.BlockCopy(relief, i * stride, samples, 0, stride);
            if (!detail.Offsets.TryAdd(tiles[i], samples)) throw new InvalidDataException("Repeated ground tile.");
        }
        return Validate(scene with { Terrain = terrain with { Heights = heights } });
    }

    private static Scene Validate(Scene? scene)
    {
        if (scene == null) throw new InvalidDataException("A scene definition is required.");
        if (scene.Version != 1 || scene.Units != "meters" || string.IsNullOrWhiteSpace(scene.Zone)
            || scene.Poses is null || scene.Objects is null
            || scene.Poses.Any(p => string.IsNullOrWhiteSpace(p.Id) || !IsVector(p.Eye) || !double.IsFinite(p.Yaw) || !double.IsFinite(p.Pitch))
            || scene.Poses.Select(p => p.Id).Distinct().Count() != scene.Poses.Length)
            throw new InvalidDataException("Invalid walk scene contract.");
        var ids = new HashSet<string>(scene.Objects.Length);
        foreach (var o in scene.Objects)
            if (string.IsNullOrWhiteSpace(o.Id) || !ids.Add(o.Id) || !IsVector(o.At) || !IsVector(o.Size)
                || o.Size[0] <= 0 || o.Size[1] <= 0 || o.Size[2] <= 0 || !double.IsFinite(o.Yaw)
                || o.Curb && (!o.Solid || !o.Step || o.DynamicSolid || scene.Rules != "exploration"))
                throw new InvalidDataException("Invalid walk scene contract.");
        if (scene.Breakables is { Length: > 0 }) Breakage.Validate(scene);
        if (scene.Horse is { } horse)
        {
            if (scene.Rules != "exploration" || scene.Terrain == null || scene.Scooter != null || scene.Transit != null ||
                scene.Traffic is { Length: > 0 } || scene.Parking is { Length: > 0 } || scene.Population is { Length: > 0 } ||
                scene.Doors is { Length: > 0 } || scene.Breakables is { Length: > 0 } || scene.Objects.Any(o => o.DynamicSolid))
                throw new InvalidDataException("A horse requires standalone, static exploration terrain.");
            if (!IsVector(horse.At) || !double.IsFinite(horse.Yaw))
                throw new InvalidDataException("Invalid horse placement.");
            if (horse.Mud == null || horse.Mud.Any(p => p is not { Valid: true }))
                throw new InvalidDataException("Mud patches need finite coordinates and positive radii.");
        }
        if (scene.Rules == "exploration")
        {
            if (scene.Relay != null || scene.Hydraulics != null || scene.Activity != null)
                throw new InvalidDataException("An exploration walk cannot specify pump or survey objectives.");
            if (scene.Scooter is { } scooter && (!IsVector(scooter.At) || !double.IsFinite(scooter.Yaw) ||
                scooter.MinZ is double minZ && (!double.IsFinite(minZ) || scooter.At[2] < minZ)))
                throw new InvalidDataException("Invalid scooter placement.");
            scene.Terrain?.Validate();
            scene.Transit?.Validate(scene.Terrain);
            if (scene.Traffic?.Any(lane => lane is null || !lane.Valid(scene.Terrain)) == true)
                throw new InvalidDataException("Invalid exploration traffic lane or car.");
            if (scene.Parking?.Any(car => car is null || !car.Valid(scene.Terrain)) == true)
                throw new InvalidDataException("Invalid street parking.");
            if (scene.Population is { } people && (people.Any(p => p is not { Valid: true }) ||
                people.Select(p => p.Id).Distinct().Count() != people.Length))
                throw new InvalidDataException("Invalid pedestrian paths.");
        }
        else if (scene.Terrain != null || scene.Scooter != null || scene.Traffic != null || scene.Parking != null || scene.Population != null || scene.Transit != null ||
            scene.Rules != "last-shift" || scene.Relay is not { } relay ||
            !scene.Objects.Any(o => o.Id == relay.Id) || !IsVector(relay.At) ||
            !double.IsFinite(relay.Reach) || relay.Reach <= 0 || string.IsNullOrWhiteSpace(relay.Event))
            throw new InvalidDataException("Invalid scene rules or pump relay.");
        scene.FindPose(scene.Entrance);
        if (scene.Activity is { } plan &&
            (scene.Bounds is not { } bounds || !IsVector(bounds.Min) || !IsVector(bounds.Max) ||
             bounds.Min.Zip(bounds.Max).Any(range => range.First >= range.Second) ||
             !ActorValid(plan.Drone) || !ActorValid(plan.Roller) || plan.Drone.Id == plan.Roller.Id ||
             (plan.Marker is { } marker && (!ActorValid(marker) || marker.Id == plan.Roller.Id || marker.Id == plan.Drone.Id)) ||
             plan.Patrol is not { Length: >= 2 and <= 24 } || plan.Patrol.Any(p => !IsVector(p))))
            throw new InvalidDataException("Invalid W1 activity bounds or actor placement.");
        if (scene.Hydraulics is { FillTicks: < 60 or > 3600 })
            throw new InvalidDataException("The inspection basin requires a fill time of 1–60 seconds.");
        if (scene.Doors is { } doors &&
            (doors.Any(d => d is null || string.IsNullOrWhiteSpace(d.Id) || !IsVector(d.At) || d.Axis is not ("x" or "z")
                || !double.IsFinite(d.Width) || d.Width <= 0 || !double.IsFinite(d.Height) || d.Height <= 0 || !double.IsFinite(d.Yaw))
             || doors.Select(d => d.Id).Distinct().Count() != doors.Length))
            throw new InvalidDataException("Invalid sliding door placement.");
        return scene;
    }

    public Pose FindPose(string id) => Array.Find(Poses, pose => pose.Id == id)
        ?? throw new InvalidDataException($"No pose '{Zone}/{id}'.");

    public Scene WithScenery(Scene extra)
    {
        if (Rules != "exploration" || extra.Rules != Rules || extra.Zone != Zone || Horse != null || extra.Horse != null
            || Doors is { Length: > 0 } || extra.Doors is { Length: > 0 } || extra.Terrain != null || extra.Scooter != null || extra.Traffic != null
            || extra.Parking != null || extra.Transit != null || extra.Objects.Any(o => o.DynamicSolid)
            || Breakables is { Length: > 0 } || extra.Breakables is { Length: > 0 })
            throw new InvalidDataException("Only static scenery can be added to a walk.");
        return Validate(this with { Objects = [.. Objects, .. extra.Objects], Population = extra.Population ?? Population });
    }

    private static bool IsVector(double[]? numbers) => numbers is { Length: 3 }
        && double.IsFinite(numbers[0]) && double.IsFinite(numbers[1]) && double.IsFinite(numbers[2]);
    private static bool ActorValid(ActorSpawn? actor) => actor is not null && !string.IsNullOrWhiteSpace(actor.Id) &&
        IsVector(actor.At) && actor.Radius is >= .05 and <= 1;
}

public sealed record Pose(string Id, double[] Eye, double Yaw, double Pitch);
public sealed record ScooterSpawn(double[] At, double Yaw, double? MinZ = null);
public sealed record Placement(string Id, double[] At, double[] Size, bool Solid, bool Step, double Yaw,
    bool DynamicSolid = false, bool Curb = false);
public sealed record Relay(string Id, double[] At, double Reach, string Event);
public sealed record SlidingDoor(string Id, double[] At, string Axis, double Width, double Height, double Yaw = 0);
public sealed record SceneBounds(double[] Min, double[] Max);
public sealed record ActorSpawn(string Id, double[] At, double Radius);
public sealed record ActivityPlan(ActorSpawn Drone, ActorSpawn Roller, double[][] Patrol, ActorSpawn? Marker = null);
public sealed record Hydraulics(int FillTicks)
{
    public double FillAt(int relayTick, int tick) =>
        relayTick < 0 ? 0 : Math.Clamp((tick - relayTick) / (double)FillTicks, 0, 1);
}
public sealed record BikeChange(int Tick, string Bike,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] double[]? Park = null);
public sealed record Replay(int Version, string Zone, string Start, double[][] Inputs,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] string? Bike = null,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] BikeChange[]? BikeChanges = null)
{
    public static Replay Load(string json, Scene scene)
    {
        var replay = JsonSerializer.Deserialize(json, GameJson.Default.Replay)
            ?? throw new InvalidDataException("A replay is required.");
        var buttons = Buttons.Use | Buttons.Light | Buttons.Survey | Buttons.Jump | Buttons.Crouch | Buttons.Sprint;
        if (scene.Scooter != null || scene.Horse != null || scene.Rules == "exploration" && scene.Zone == "vatican") buttons |= Buttons.Ride;
        if (scene.Rules == "exploration" && (scene.Traffic != null || scene.Parking != null || scene.Zone == "vatican"))
            buttons |= Buttons.Car | Buttons.Attack | Buttons.Brawl | Buttons.Outbreak | Buttons.Explore;
        if (scene.Rules == "exploration" && (scene.Transit != null || scene.Zone == "vatican"))
            buttons |= Buttons.Transit | Buttons.Connect | Buttons.Onward;
        if (replay.Version != 1 || replay.Zone != scene.Zone || replay.Inputs is null
            || replay.Inputs.Any(run => run is not { Length: 6 } || run.Any(n => !double.IsFinite(n))
                || run[0] != Math.Truncate(run[0]) || run[0] < 1 || run[0] > 216000
                || Math.Abs(run[1]) > 1 || Math.Abs(run[2]) > 1 || run[5] != Math.Truncate(run[5])
                || run[5] < 0 || run[5] > (int)buttons || ((int)run[5] & ~(int)buttons) != 0))
            throw new InvalidDataException("Invalid Lock Nine input replay.");
        var ticks = replay.Inputs.Sum(run => run[0]);
        if (ticks > 216000 || replay.Bike != null && (scene.Rules != "exploration" || BikeProfile.Find(replay.Bike) == null))
            throw new InvalidDataException("Invalid replay length or bike.");
        var previous = -1;
        foreach (var change in replay.BikeChanges ?? [])
        {
            if (change == null || change.Tick <= previous || change.Tick > ticks || scene.Rules != "exploration"
                || BikeProfile.Find(change.Bike) == null
                || change.Park is { } park && (park.Length != 3 || !park.All(double.IsFinite)))
                throw new InvalidDataException("Invalid bike change in replay.");
            previous = change.Tick;
        }
        scene.FindPose(replay.Start);
        return replay;
    }
}

[JsonSourceGenerationOptions(PropertyNamingPolicy = JsonKnownNamingPolicy.CamelCase)]
[JsonSerializable(typeof(Scene))]
[JsonSerializable(typeof(Replay))]
internal sealed partial class GameJson : JsonSerializerContext;
