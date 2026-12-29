using System.Runtime.InteropServices.JavaScript;
using LockNine;

public static partial class BrowserBridge
{
    private static BaseballGame? baseball;

    [JSExport]
    [return: JSMarshalAs<JSType.Array<JSType.Number>>]
    public static double[] StartBaseball() => BaseballSnapshot(baseball = new BaseballGame());

    [JSExport]
    [return: JSMarshalAs<JSType.Array<JSType.Number>>]
    public static double[] BaseballTick(double lateral, double up, int buttons)
    {
        var game = baseball ?? throw new InvalidOperationException("No baseball game has started.");
        game.Step((float)lateral, (float)up, (BaseballInput)buttons);
        return BaseballSnapshot(game);
    }

    private static double[] BaseballSnapshot(BaseballGame game)
    {
        var ball = game.BallPosition;
        ReadOnlySpan<double> header = stackalloc double[]
        {
            game.Tick, GameSession.TickRate, (int)game.Phase, game.PhaseTick, game.HomeScore, game.AwayScore,
            game.Inning, game.Batting ? 1 : 0, game.Balls, game.Strikes, game.Outs, game.Bases, game.Runs,
            (int)game.Event, game.Controlled, (int)game.Pitch, game.AimZ, game.AimY, game.InZone ? 1 : 0,
            BaseballGame.Windup, game.SwingAt, game.PlateTick, BaseballGame.ContactWindow, BaseballGame.PowerWindow,
            game.SwingTick, game.Power ? 1 : 0, game.Timing, (int)game.Ball, game.BallTick, game.PlayTick,
            ball.X, ball.Y, ball.Z, game.Fielder, game.Receiver, game.Retired, game.ThrowBase, game.ThrowTicks,
            game.Sent ? 1 : 0, BaseballGame.Innings
        };
        const int stride = 7;
        var frame = new double[header.Length + stride * game.Players.Count];
        header.CopyTo(frame);
        foreach (var p in game.Players)
        {
            int i = header.Length + p.Id * stride;
            frame[i] = p.Number;
            frame[i + 1] = p.X;
            frame[i + 2] = p.Z;
            frame[i + 3] = p.Vx;
            frame[i + 4] = p.Vz;
            frame[i + 5] = p.Yaw;
            frame[i + 6] = p.Stride;
        }
        return frame;
    }
}
