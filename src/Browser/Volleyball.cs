using System.Runtime.InteropServices.JavaScript;
using LockNine;

public static partial class BrowserBridge
{
    private static VolleyballGame? volleyball;

    [JSExport]
    [return: JSMarshalAs<JSType.Array<JSType.Number>>]
    public static double[] StartVolleyball() => VolleyballSnapshot(volleyball = new VolleyballGame());

    [JSExport]
    [return: JSMarshalAs<JSType.Array<JSType.Number>>]
    public static double[] VolleyballTick(double x, double z, int buttons)
    {
        var game = volleyball ?? throw new InvalidOperationException("No volleyball game has started.");
        game.Step((float)x, (float)z, (VolleyballInput)buttons);
        return VolleyballSnapshot(game);
    }

    private static double[] VolleyballSnapshot(VolleyballGame game)
    {
        var ball = game.BallPosition;
        ReadOnlySpan<double> header = stackalloc double[]
        {
            game.Tick, GameSession.TickRate, (int)game.Phase, game.PhaseTick, game.HomeScore, game.AwayScore,
            game.HomePossession ? 1 : 0, game.Controlled, game.Server, game.SideOut ? 1 : 0, game.Target,
            game.LastTouch, game.Touches, (int)game.Ball, ball.X, ball.Y, ball.Z, (int)game.Event, game.EventTicks,
            (int)game.Cue, game.ContactTicks, game.Committed ? 1 : 0, game.Spot.X, game.Spot.Y,
            VolleyballGame.WinningScore, VolleyballGame.Window,
        };
        const int stride = 10;
        var frame = new double[header.Length + stride * game.Players.Count];
        header.CopyTo(frame);
        foreach (var p in game.Players)
        {
            int i = header.Length + stride * p.Id;
            frame[i] = p.Home ? 1 : 0;
            frame[i + 1] = p.Number;
            frame[i + 2] = (int)p.Pose;
            frame[i + 3] = p.PoseTick;
            frame[i + 4] = p.X;
            frame[i + 5] = p.Z;
            frame[i + 6] = p.Vx;
            frame[i + 7] = p.Vz;
            frame[i + 8] = p.Yaw;
            frame[i + 9] = p.Stride;
        }
        return frame;
    }
}
