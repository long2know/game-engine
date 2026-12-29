using System.Runtime.InteropServices.JavaScript;
using LockNine;

public static partial class BrowserBridge
{
    private static HandballGame? handball;

    [JSExport]
    [return: JSMarshalAs<JSType.Array<JSType.Number>>]
    public static double[] StartHandball() => HandballSnapshot(handball = new HandballGame());

    [JSExport]
    [return: JSMarshalAs<JSType.Array<JSType.Number>>]
    public static double[] HandballTick(double x, double z, int buttons)
    {
        var game = handball ?? throw new InvalidOperationException("No handball game has started.");
        game.Step((float)x, (float)z, (HandballInput)buttons);
        return HandballSnapshot(game);
    }

    private static double[] HandballSnapshot(HandballGame game)
    {
        var ball = game.BallPosition;
        ReadOnlySpan<double> header = stackalloc double[]
        {
            game.Tick, GameSession.TickRate, (int)game.Phase, game.PhaseTick, game.ClockTicks,
            game.HomeScore, game.AwayScore, game.HomePossession ? 1 : 0, game.Controlled, game.Owner, game.Target,
            (int)game.Ball, ball.X, ball.Y, ball.Z, game.Steps, game.HeldTicks, game.Dribbled ? 1 : 0,
            game.PressTicks, (int)game.Event, game.EventTicks,
        };
        const int stride = 13;
        var frame = new double[header.Length + stride * game.Players.Count];
        header.CopyTo(frame);
        foreach (var p in game.Players)
        {
            int i = header.Length + p.Id * stride;
            frame[i] = p.Home ? 1 : 0;
            frame[i + 1] = p.Number;
            frame[i + 2] = p.Role;
            frame[i + 3] = (int)p.Pose;
            frame[i + 4] = p.PoseTick;
            frame[i + 5] = p.Duration;
            frame[i + 6] = p.X;
            frame[i + 7] = p.Z;
            frame[i + 8] = p.Vx;
            frame[i + 9] = p.Vz;
            frame[i + 10] = p.Yaw;
            frame[i + 11] = p.Stride;
            frame[i + 12] = p.Lift;
        }
        return frame;
    }
}
