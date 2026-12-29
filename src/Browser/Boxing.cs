using System.Runtime.InteropServices.JavaScript;
using LockNine;

public static partial class BrowserBridge
{
    private static BoxingGame? boxing;

    [JSExport]
    [return: JSMarshalAs<JSType.Array<JSType.Number>>]
    public static double[] StartBoxing() => BoxingSnapshot(boxing = new BoxingGame());

    [JSExport]
    [return: JSMarshalAs<JSType.Array<JSType.Number>>]
    public static double[] BoxingTick(double x, double z, int buttons)
    {
        var game = boxing ?? throw new InvalidOperationException("No boxing match has started.");
        game.Step((float)x, (float)z, (BoxingInput)buttons);
        return BoxingSnapshot(game);
    }

    private static double[] BoxingSnapshot(BoxingGame game)
    {
        ReadOnlySpan<double> header = stackalloc double[]
        {
            game.Tick, GameSession.TickRate, (int)game.Phase, game.PhaseTick, game.ClockTicks, game.Round,
            BoxingGame.Rounds, game.HomeScore, game.AwayScore, game.Winner, (int)game.Result, game.Down,
            game.Count, game.Recovery, game.ImpactTick, game.Attacker, (int)game.Impact, (int)game.Punch,
            game.Body ? 1 : 0, game.Power
        };
        const int stride = 20;
        var frame = new double[header.Length + stride * game.Players.Count];
        header.CopyTo(frame);
        foreach (var p in game.Players)
        {
            int i = header.Length + p.Id * stride;
            frame[i] = p.X;
            frame[i + 1] = p.Z;
            frame[i + 2] = p.Vx;
            frame[i + 3] = p.Vz;
            frame[i + 4] = p.Yaw;
            frame[i + 5] = p.Stride;
            frame[i + 6] = (int)p.Pose;
            frame[i + 7] = p.PoseTick;
            frame[i + 8] = p.Duration;
            frame[i + 9] = p.Contact;
            frame[i + 10] = p.Body ? 1 : 0;
            frame[i + 11] = p.Side;
            frame[i + 12] = p.Guard;
            frame[i + 13] = p.Health;
            frame[i + 14] = p.Stamina;
            frame[i + 15] = p.Stun;
            frame[i + 16] = p.Knockdowns;
            frame[i + 17] = p.Thrown;
            frame[i + 18] = p.Landed;
            frame[i + 19] = p.RoundLanded;
        }
        return frame;
    }
}
