using System.Runtime.InteropServices.JavaScript;
using LockNine;

public static partial class BrowserBridge
{
    private static BasketballGame? basketball;

    [JSExport]
    [return: JSMarshalAs<JSType.Array<JSType.Number>>]
    public static double[] StartBasketball() => BasketballSnapshot(basketball = new BasketballGame());

    [JSExport]
    [return: JSMarshalAs<JSType.Array<JSType.Number>>]
    public static double[] BasketballTick(double x, double z, int buttons)
    {
        var game = basketball ?? throw new InvalidOperationException("No basketball game has started.");
        game.Step((float)x, (float)z, (BasketballInput)buttons);
        return BasketballSnapshot(game);
    }

    private static double[] BasketballSnapshot(BasketballGame game)
    {
        var ball = game.BallPosition;
        ReadOnlySpan<double> header = stackalloc double[]
        {
            game.Tick, GameSession.TickRate, (int)game.Phase, game.PhaseTick, game.ClockTicks, game.ShotTicks,
            game.HomePossession ? 1 : 0, game.HomeScore, game.AwayScore, game.Controlled, game.Owner, game.Target,
            (int)game.Ball, ball.X, ball.Y, ball.Z, game.Charge, BasketballGame.ReleaseTick, game.Points,
            (int)game.Event, game.EventTicks, game.ScreenTicks,
            (int)game.Finish, game.Finisher, game.FinishTick, game.Takeoff, game.FinishRelease,
            game.FinishDuration, game.FinishHand, (int)game.Preview,
        };
        const int stride = 11;
        var frame = new double[header.Length + stride * game.Players.Count];
        header.CopyTo(frame);
        foreach (var p in game.Players)
        {
            var i = header.Length + stride * p.Id;
            frame[i] = p.Home ? 1 : 0;
            frame[i + 1] = p.Number;
            frame[i + 2] = p.Role;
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
