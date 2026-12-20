using System.Runtime.InteropServices.JavaScript;
using LockNine;

public static partial class BrowserBridge
{
    private static SoccerGame? soccer;

    [JSExport]
    [return: JSMarshalAs<JSType.Array<JSType.Number>>]
    public static double[] StartSoccer() => SoccerSnapshot(soccer = new SoccerGame());

    [JSExport]
    [return: JSMarshalAs<JSType.Array<JSType.Number>>]
    public static double[] SoccerTick(double x, double z, int buttons)
    {
        var game = soccer ?? throw new InvalidOperationException("No soccer game has started.");
        game.Step((float)x, (float)z, buttons);
        return SoccerSnapshot(game);
    }

    private static double[] SoccerSnapshot(SoccerGame game)
    {
        ReadOnlySpan<double> header = stackalloc double[]
        {
            game.Tick, GameSession.TickRate, (int)game.Phase, game.PhaseTick, game.ClockTicks,
            (int)game.Restart, game.RestartHome ? 1 : 0, game.HomePossession ? 1 : 0, game.HomeScore, game.AwayScore,
            game.Controlled, game.Owner, game.LastTouch, game.TargetId, game.Shot ? 1 : 0,
            game.BallX, game.BallY, game.BallZ, game.BallVx, game.BallVy, game.BallVz,
        };
        const int stride = 11;
        var frame = new double[header.Length + stride * game.Players.Count];
        header.CopyTo(frame);
        foreach (var p in game.Players)
        {
            var i = header.Length + stride * p.Id;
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
        }
        return frame;
    }
}
