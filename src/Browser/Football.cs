using System.Runtime.InteropServices.JavaScript;
using System.Text.Json;
using System.Text.Json.Serialization;
using LockNine;

internal sealed record DepthRow(int Slot, int Number, string Name, int Pace, bool Starter);

[JsonSourceGenerationOptions(PropertyNamingPolicy = JsonKnownNamingPolicy.CamelCase)]
[JsonSerializable(typeof(DepthRow[]))]
internal sealed partial class FootballJson : JsonSerializerContext;

public static partial class BrowserBridge
{
    private static FootballGame? match;
    private static FootballGame Football => match ?? throw new InvalidOperationException("No football game has started.");

    [JSExport]
    [return: JSMarshalAs<JSType.Array<JSType.Number>>]
    public static double[] StartFootball(bool college) => FootballSnapshot(match = new FootballGame(college));

    [JSExport]
    public static string FootballRoster(bool home)
    {
        var game = Football;
        var rows = game.Roster(home).Select(p => new DepthRow(p.Slot, p.Number, p.Name, p.Pace,
            game.Starter(home, p.Slot) == p.Number)).ToArray();
        return JsonSerializer.Serialize(rows, FootballJson.Default.DepthRowArray);
    }

    [JSExport]
    [return: JSMarshalAs<JSType.Array<JSType.Number>>]
    public static double[] FootballSubstitute(int slot, int number)
    {
        Football.Substitute(slot, number);
        return FootballSnapshot(Football);
    }

    [JSExport]
    [return: JSMarshalAs<JSType.Array<JSType.Number>>]
    public static double[] FootballTick(double x, double z, int selection, bool action, bool sprint,
        int technique, double power, double aim)
    {
        var game = Football;
        game.Step((float)x, (float)z, selection, action, sprint, technique, (float)power, (float)aim);
        return FootballSnapshot(game);
    }

    [JSExport]
    [return: JSMarshalAs<JSType.Array<JSType.Number>>]
    public static double[] FootballRoutes()
    {
        var game = Football;
        if (game.Phase != FootballPhase.Ready || !game.HomeOffense ||
            game.Play is not (FootballPlay.Cross or FootballPlay.Verticals)) return [];
        const int samples = 11;
        var points = new double[4 * samples * 2];
        int i = 0;
        for (int target = 1; target <= 4; target++)
        for (int sample = 0; sample < samples; sample++)
        {
            var p = game.RoutePoint(target, sample * .25f);
            points[i++] = p.X;
            points[i++] = p.Y;
        }
        return points;
    }

    private static double[] FootballSnapshot(FootballGame game)
    {
        ReadOnlySpan<double> header = stackalloc double[]
        {
            game.Tick, GameSession.TickRate, game.College ? 1 : 0, (int)game.Phase,
            game.HomeOffense || game.Play >= FootballPlay.Punt ? (int)game.Play : (int)game.Coverage,
            (int)game.Result, game.HomeOffense ? 1 : 0, game.HomeScore, game.AwayScore, game.ClockTicks,
            game.PlayTick, game.Down, game.YardsToGo, game.Gain, game.LineX, game.LineZ, game.FirstDownX,
            game.Controlled, game.Carrier, game.TargetId, game.CanThrow ? 1 : 0, game.BallX, game.BallY, game.BallZ,
            game.Returning ? 1 : 0, game.Conversion ? 1 : 0, game.Cooldown, game.KickDistance, FootballGame.KickRange,
            game.TargetX, game.TargetZ,
        };
        const int stride = 12;
        var frame = new double[header.Length + stride * game.Players.Count];
        header.CopyTo(frame);
        foreach (var p in game.Players)
        {
            var i = header.Length + stride * p.Id;
            frame[i] = p.Home ? 1 : 0;
            frame[i + 1] = p.Number;
            frame[i + 2] = (int)p.Role;
            frame[i + 3] = p.Target;
            frame[i + 4] = (int)p.Pose;
            frame[i + 5] = p.X;
            frame[i + 6] = p.Z;
            frame[i + 7] = p.Vx;
            frame[i + 8] = p.Vz;
            frame[i + 9] = p.Yaw;
            frame[i + 10] = p.Stride;
            frame[i + 11] = p.PoseTick;
        }
        return frame;
    }
}
