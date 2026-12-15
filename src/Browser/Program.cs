using System.Runtime.InteropServices.JavaScript;
using System.Runtime.Versioning;
using LockNine;

[SupportedOSPlatform("browser")]
public static partial class BrowserBridge
{
    private static GameSession? session;
    private static GameSession Game => session ?? throw new InvalidOperationException("The scene is not loaded.");

    public static void Main() { }

    [JSExport]
    public static void Load(string data) => session = new GameSession(Scene.Load(data));

    [JSExport]
    public static void SwitchScene(string data) => Game.SwitchScene(Scene.Load(data));

    [JSExport]
    public static void Pause(bool paused) => Game.Pause(paused);

    [JSExport]
    public static void Reset() => Game.Reset(Game.Scene.Entrance);

    [JSExport]
    public static void Visit(string pose)
    {
        if (Game.Scene.Rules != "exploration") throw new InvalidOperationException("This walk has no destination menu.");
        Game.Reset(pose);
    }

    [JSExport]
    public static void LoadReplay(string data) => Game.LoadReplay(Replay.Load(data, Game.Scene));

    [JSExport]
    public static string InputLog() => Game.InputLog();

    [JSExport]
    [return: JSMarshalAs<JSType.Array<JSType.Number>>]
    public static double[] Frame(double elapsed, double strafe, double forward, double yaw, double pitch, int buttons)
    {
        var game = Game;
        game.Advance(elapsed, new(strafe, forward, yaw, pitch, (Buttons)buttons));
        var a = game.Previous;
        var b = game.World.Player;
        var activity = game.World.Activity;
        var doors = game.World.Doors;
        var hyd = game.Scene.Hydraulics;
        int previousTick = game.Paused || game.ReplayDone ? game.Tick : game.Tick - 1;
        Span<double> header = stackalloc double[]
        {
            game.Tick, a.X, a.Y, a.Z, a.Yaw, a.Pitch, b.X, b.Y, b.Z, b.Yaw, b.Pitch, game.Alpha,
            game.Paused ? 1 : 0, game.Mode.CanUse ? 1 : 0, game.Mode.PumpOn ? 1 : 0, game.Mode.RelayUses,
            game.Mode.RelayTick, game.Mode.Flashlight ? 1 : 0, game.ReplayDone ? 1 : 0,
            activity.Launches, activity.Contacts, activity.LastContactTick, activity.ScanWeight,
            game.World.Crouched ? 1 : 0, game.World.Grounded ? 1 : 0, game.PreviousCameraHeight, game.World.CameraHeight,
            hyd?.FillAt(game.Mode.RelayTick, previousTick) ?? 1, hyd?.FillAt(game.Mode.RelayTick, game.Tick) ?? 1, activity.ScanTarget,
            game.Mode.Sprinting && !game.Paused && !game.ReplayDone ? 1 : 0,
            game.Mode.DoorTarget, doors.Count,
        };
        const int doorStride = 3, actorStride = 15;
        var frame = new double[header.Length + doorStride * doors.Count + actorStride * activity.Bodies.Count];
        header.CopyTo(frame);
        var offset = header.Length;
        foreach (var door in doors)
        {
            frame[offset] = door.Previous;
            frame[offset + 1] = door.Current;
            frame[offset + 2] = door.Open ? 1 : 0;
            offset += doorStride;
        }
        foreach (var actor in activity.Bodies)
        {
            frame[offset] = actor.Id;
            frame[offset + 1] = (int)actor.Kind;
            frame[offset + 2] = actor.Radius;
            Pack(frame.AsSpan(offset + 3, 6), actor.Previous);
            Pack(frame.AsSpan(offset + 9, 6), actor.Current);
            offset += actorStride;
        }
        return frame;
    }

    private static void Pack(Span<double> into, BodyPose pose)
    {
        into[0] = pose.Position.X;
        into[1] = pose.Position.Y;
        into[2] = pose.Position.Z;
        into[3] = pose.Yaw;
        into[4] = pose.Roll;
        into[5] = pose.Phase;
    }
}
