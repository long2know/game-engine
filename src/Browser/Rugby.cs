using System.Runtime.InteropServices.JavaScript;
using LockNine;

public static partial class BrowserBridge
{
    private static RugbyGame? rugby;

    [JSExport]
    [return: JSMarshalAs<JSType.Array<JSType.Number>>]
    public static double[] StartRugby() => RugbySnapshot(rugby = new RugbyGame());

    [JSExport]
    [return: JSMarshalAs<JSType.Array<JSType.Number>>]
    public static double[] RugbyTick(double x, double z, int buttons)
    {
        var game = rugby ?? throw new InvalidOperationException("No rugby match has started.");
        game.Step((float)x, (float)z, buttons);
        return RugbySnapshot(game);
    }

    private static double[] RugbySnapshot(RugbyGame game)
    {
        ReadOnlySpan<double> header = stackalloc double[]
        {
            game.Tick, GameSession.TickRate, (int)game.Phase, game.PhaseTick, game.ClockTicks,
            game.HomeScore, game.AwayScore, game.HomePossession ? 1 : 0, game.Controlled,
            game.Owner, game.LastTouch, game.Target, (int)game.Ball, game.BallTick, game.FlightTicks,
            game.BallX, game.BallY, game.BallZ, game.BallVx, game.BallVy, game.BallVz,
            game.TargetX, game.TargetZ, (int)game.Event, game.Dropout ? 1 : 0, game.Made ? 1 : 0,
            game.Meter, game.Window, game.Locked ? 1 : 0,
        };
        const int stride = 13;
        var frame = new double[header.Length + stride * game.Players.Count];
        header.CopyTo(frame);
        foreach (var p in game.Players)
        {
            int i = header.Length + stride * p.Id;
            frame[i] = p.Home ? 1 : 0;
            frame[i + 1] = p.Number;
            frame[i + 2] = (int)p.Pose;
            frame[i + 3] = p.PoseTick;
            frame[i + 4] = p.Variant;
            frame[i + 5] = p.X;
            frame[i + 6] = p.Z;
            frame[i + 7] = p.Vx;
            frame[i + 8] = p.Vz;
            frame[i + 9] = p.Yaw;
            frame[i + 10] = p.Stride;
            frame[i + 11] = p.Cooldown;
            frame[i + 12] = game.CanReceive(p) ? 1 : 0;
        }
        return frame;
    }
}
