using System.Runtime.InteropServices.JavaScript;
using LockNine;

public static partial class BrowserBridge
{
    private static LacrosseGame? lacrosse;

    [JSExport]
    [return: JSMarshalAs<JSType.Array<JSType.Number>>]
    public static double[] StartLacrosse() => LacrosseSnapshot(lacrosse = new LacrosseGame());

    [JSExport]
    [return: JSMarshalAs<JSType.Array<JSType.Number>>]
    public static double[] LacrosseTick(double x, double z, int buttons)
    {
        var game = lacrosse ?? throw new InvalidOperationException("No lacrosse game has started.");
        game.Step((float)x, (float)z, buttons);
        return LacrosseSnapshot(game);
    }

    private static double[] LacrosseSnapshot(LacrosseGame game)
    {
        var v = game.BallVelocity;
        var b = game.BallPosition;
        ReadOnlySpan<double> header = stackalloc double[]
        {
            game.Tick, GameSession.TickRate, (int)game.Phase, game.PhaseTick, game.ClockTicks,
            game.HomeScore, game.AwayScore, game.HomePossession ? 1 : 0, game.Controlled, game.Owner,
            game.Target, game.LastTouch, (int)game.Ball, (int)game.Event, game.EventTicks, game.DrawSide,
            b.X, b.Y, b.Z, v.X, v.Y, v.Z,
        };
        const int stride = 13;
        var frame = new double[header.Length + stride * game.Players.Count];
        header.CopyTo(frame);
        foreach (var p in game.Players)
        {
            int i = header.Length + stride * p.Id;
            frame[i] = p.Home ? 1 : 0;
            frame[i + 1] = p.Number;
            frame[i + 2] = (int)p.Role;
            frame[i + 3] = (int)p.Pose;
            frame[i + 4] = p.PoseTick;
            frame[i + 5] = p.X;
            frame[i + 6] = p.Z;
            frame[i + 7] = p.Vx;
            frame[i + 8] = p.Vz;
            frame[i + 9] = p.Yaw;
            frame[i + 10] = p.Stride;
            frame[i + 11] = p.Hand;
            frame[i + 12] = p.Cooldown;
        }
        return frame;
    }
}
