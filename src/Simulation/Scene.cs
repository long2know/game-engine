using System.Text.Json;
using System.Text.Json.Serialization;

namespace LockNine;

public sealed record Scene(int Version, string Zone, string Entrance, string Units, Pose[] Poses, Placement[] Objects, Relay Relay)
{
    public static Scene Load(string json)
    {
        var scene = JsonSerializer.Deserialize(json, GameJson.Default.Scene)
            ?? throw new InvalidDataException("A scene definition is required.");
        if (scene.Version != 1 || scene.Units != "meters" || string.IsNullOrWhiteSpace(scene.Zone)
            || scene.Poses is null || scene.Objects is null || scene.Relay is null
            || scene.Poses.Any(p => string.IsNullOrWhiteSpace(p.Id) || !IsVector(p.Eye) || !double.IsFinite(p.Yaw) || !double.IsFinite(p.Pitch))
            || scene.Objects.Any(o => string.IsNullOrWhiteSpace(o.Id) || !IsVector(o.At) || !IsVector(o.Size)
                || o.Size.Any(n => n <= 0) || !double.IsFinite(o.Yaw))
            || scene.Poses.Select(p => p.Id).Distinct().Count() != scene.Poses.Length
            || scene.Objects.Select(o => o.Id).Distinct().Count() != scene.Objects.Length
            || !scene.Objects.Any(o => o.Id == scene.Relay.Id) || !IsVector(scene.Relay.At)
            || !double.IsFinite(scene.Relay.Reach) || scene.Relay.Reach <= 0 || string.IsNullOrWhiteSpace(scene.Relay.Event))
            throw new InvalidDataException("Invalid Lock Nine scene contract.");
        scene.FindPose(scene.Entrance);
        return scene;
    }

    public Pose FindPose(string id) => Array.Find(Poses, pose => pose.Id == id)
        ?? throw new InvalidDataException($"No pose '{Zone}/{id}'.");

    private static bool IsVector(double[]? numbers) => numbers is { Length: 3 } && numbers.All(double.IsFinite);
}

public sealed record Pose(string Id, double[] Eye, double Yaw, double Pitch);
public sealed record Placement(string Id, double[] At, double[] Size, bool Solid, bool Step, double Yaw);
public sealed record Relay(string Id, double[] At, double Reach, string Event);
public sealed record Replay(int Version, string Zone, string Start, double[][] Inputs)
{
    public static Replay Load(string json, Scene scene)
    {
        var replay = JsonSerializer.Deserialize(json, GameJson.Default.Replay)
            ?? throw new InvalidDataException("A replay is required.");
        if (replay.Version != 1 || replay.Zone != scene.Zone || replay.Inputs is null
            || replay.Inputs.Any(run => run is not { Length: 6 } || run.Any(n => !double.IsFinite(n))
                || run[0] != Math.Truncate(run[0]) || run[0] < 1 || run[0] > 216000
                || Math.Abs(run[1]) > 1 || Math.Abs(run[2]) > 1 || run[5] != Math.Truncate(run[5])
                || run[5] < 0 || run[5] > (int)(Buttons.Use | Buttons.Light))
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
