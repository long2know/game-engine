using System.Text.Json;
using System.Text.Json.Serialization;

namespace LockNine;

public sealed record Scene(int Version, string Zone, string Entrance, string Units, Pose[] Poses, Placement[] Objects, Relay? Relay,
    SceneBounds? Bounds = null, ActivityPlan? Activity = null, Hydraulics? Hydraulics = null, SlidingDoor[]? Doors = null,
    string Rules = "last-shift", HeightField? Terrain = null, ScooterSpawn? Scooter = null, TrafficLane[]? Traffic = null)
{
    public static Scene Load(string json)
    {
        var scene = JsonSerializer.Deserialize(json, GameJson.Default.Scene)
            ?? throw new InvalidDataException("A scene definition is required.");
        if (scene.Version != 1 || scene.Units != "meters" || string.IsNullOrWhiteSpace(scene.Zone)
            || scene.Poses is null || scene.Objects is null
            || scene.Poses.Any(p => string.IsNullOrWhiteSpace(p.Id) || !IsVector(p.Eye) || !double.IsFinite(p.Yaw) || !double.IsFinite(p.Pitch))
            || scene.Objects.Any(o => string.IsNullOrWhiteSpace(o.Id) || !IsVector(o.At) || !IsVector(o.Size)
                || o.Size.Any(n => n <= 0) || !double.IsFinite(o.Yaw))
            || scene.Poses.Select(p => p.Id).Distinct().Count() != scene.Poses.Length
            || scene.Objects.Select(o => o.Id).Distinct().Count() != scene.Objects.Length)
            throw new InvalidDataException("Invalid walk scene contract.");
        if (scene.Rules == "exploration")
        {
            if (scene.Relay != null || scene.Hydraulics != null || scene.Activity != null)
                throw new InvalidDataException("An exploration walk cannot specify pump or survey objectives.");
            if (scene.Scooter is { } scooter && (!IsVector(scooter.At) || !double.IsFinite(scooter.Yaw) ||
                scooter.MinZ is double minZ && (!double.IsFinite(minZ) || scooter.At[2] < minZ)))
                throw new InvalidDataException("Invalid scooter placement.");
            scene.Terrain?.Validate();
            if (scene.Traffic?.Any(lane => lane is null || !lane.Valid(scene.Terrain)) == true)
                throw new InvalidDataException("Invalid exploration traffic lane or car.");
        }
        else if (scene.Terrain != null || scene.Scooter != null || scene.Traffic != null ||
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

    private static bool IsVector(double[]? numbers) => numbers is { Length: 3 } && numbers.All(double.IsFinite);
    private static bool ActorValid(ActorSpawn? actor) => actor is not null && !string.IsNullOrWhiteSpace(actor.Id) &&
        IsVector(actor.At) && actor.Radius is >= .05 and <= 1;
}

public sealed record Pose(string Id, double[] Eye, double Yaw, double Pitch);
public sealed record ScooterSpawn(double[] At, double Yaw, double? MinZ = null);
public sealed record Placement(string Id, double[] At, double[] Size, bool Solid, bool Step, double Yaw, bool DynamicSolid = false);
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
public sealed record Replay(int Version, string Zone, string Start, double[][] Inputs)
{
    public static Replay Load(string json, Scene scene)
    {
        var replay = JsonSerializer.Deserialize(json, GameJson.Default.Replay)
            ?? throw new InvalidDataException("A replay is required.");
        var buttons = Buttons.Use | Buttons.Light | Buttons.Survey | Buttons.Jump | Buttons.Crouch | Buttons.Sprint;
        if (scene.Scooter != null) buttons |= Buttons.Ride;
        if (replay.Version != 1 || replay.Zone != scene.Zone || replay.Inputs is null
            || replay.Inputs.Any(run => run is not { Length: 6 } || run.Any(n => !double.IsFinite(n))
                || run[0] != Math.Truncate(run[0]) || run[0] < 1 || run[0] > 216000
                || Math.Abs(run[1]) > 1 || Math.Abs(run[2]) > 1 || run[5] != Math.Truncate(run[5])
                || run[5] < 0 || run[5] > (int)buttons)
            || replay.Inputs.Sum(run => run[0]) > 216000)
            throw new InvalidDataException("Invalid Lock Nine input replay.");
        scene.FindPose(replay.Start);
        return replay;
    }
}

[JsonSourceGenerationOptions(PropertyNamingPolicy = JsonKnownNamingPolicy.CamelCase)]
[JsonSerializable(typeof(Scene))]
[JsonSerializable(typeof(Replay))]
internal sealed partial class GameJson : JsonSerializerContext;
