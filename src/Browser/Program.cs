using System.Runtime.InteropServices.JavaScript;
using System.Runtime.Versioning;
using LockNine;

[SupportedOSPlatform("browser")]
public static partial class BrowserBridge
{
    private static Scene? scene;
    private static GameSession? session;
    private static GameSession Game => session ?? throw new InvalidOperationException("The scene is not loaded.");

    public static void Main() { }

    [JSExport]
    public static void Load(string data)
    {
        scene = Scene.Load(data);
        session = new GameSession(scene);
    }

    [JSExport]
    public static void Pause(bool paused) => Game.Pause(paused);

    [JSExport]
    public static void Reset() => Game.Reset(scene!.Entrance);

    [JSExport]
    public static void LoadReplay(string data) => Game.LoadReplay(Replay.Load(data, scene!));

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
        return [
            game.Tick, a.X, a.Y, a.Z, a.Yaw, a.Pitch, b.X, b.Y, b.Z, b.Yaw, b.Pitch, game.Alpha,
            game.Paused ? 1 : 0, game.Mode.CanUse ? 1 : 0, game.Mode.PumpOn ? 1 : 0, game.World.Events.Count,
            game.Mode.RelayTick, game.Mode.Flashlight ? 1 : 0, game.ReplayDone ? 1 : 0,
        ];
    }
}
