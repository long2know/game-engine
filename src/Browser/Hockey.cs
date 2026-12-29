using System.Runtime.InteropServices.JavaScript;
using LockNine;

public static partial class BrowserBridge
{
    private static HockeyGame? hockey;

    [JSExport]
    [return: JSMarshalAs<JSType.Array<JSType.Number>>]
    public static double[] StartHockey() => HockeySnapshot(hockey = new HockeyGame());

    [JSExport]
    [return: JSMarshalAs<JSType.Array<JSType.Number>>]
    public static double[] HockeyTick(double x, double z, int buttons)
    {
        var game = hockey ?? throw new InvalidOperationException("No hockey game has started.");
        game.Step((float)x, (float)z, (HockeyInput)buttons);
        return HockeySnapshot(game);
    }

    private static double[] HockeySnapshot(HockeyGame game)
    {
        ReadOnlySpan<double> header = stackalloc double[]
        {
            game.Tick, GameSession.TickRate, (int)game.Phase, game.PhaseTick, game.ClockTicks,
            game.HomePossession ? 1 : 0, game.HomeScore, game.AwayScore, game.Controlled, game.Owner, game.Target,
            (int)game.Puck, game.PuckX, game.PuckY, game.PuckZ, game.PuckVx, game.PuckVz,
            (int)game.Event, game.EventTicks, HockeyGame.DrawTicks
        };
        const int stride = 12;
        var data = new double[header.Length + game.Players.Count * stride];
        header.CopyTo(data);
        foreach (var p in game.Players)
        {
            int i = header.Length + p.Id * stride;
            data[i] = p.Home ? 1 : 0;
            data[i + 1] = p.Number;
            data[i + 2] = p.Role;
            data[i + 3] = (int)p.Pose;
            data[i + 4] = p.PoseTick;
            data[i + 5] = p.X;
            data[i + 6] = p.Z;
            data[i + 7] = p.Vx;
            data[i + 8] = p.Vz;
            data[i + 9] = p.Yaw;
            data[i + 10] = p.Stride;
            data[i + 11] = p.Recovery;
        }
        return data;
    }
}
