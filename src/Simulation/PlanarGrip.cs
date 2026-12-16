namespace LockNine;

internal static class PlanarGrip
{
    // Speed is signed travel speed. Turn is this tick's yaw in radians;
    // Forward and Slip resolve travel into chassis-forward and rightward m/s.
    public static (double Speed, double Turn, double Forward, double Slip) Step(
        double dt, double speed, double steering, double yawRate, bool brake, double slip)
    {
        var pace = Math.Clamp((speed - 9) / 16, 0, 1);
        if (pace == 0) return (speed, yawRate * dt, speed, 0);

        // Leave small corrections alone. Deep steering at speed rotates the
        // chassis faster than the tires can redirect its momentum.
        var deepSteer = Math.Max(0, 2 * Math.Abs(steering) - 1);
        var load = pace * deepSteer * deepSteer;
        var turn = (yawRate + steering * load * (brake ? 1 : .48)) * dt;
        var angle = Math.Asin(Math.Clamp(slip / speed, -1, 1)) - turn;

        // Countersteering unwinds the angle before grip pulls travel back in
        // line. The same lateral force scrubs speed instead of adding energy.
        var grip = 12 + 1.5 * Math.Abs(slip) - (brake ? 6 * load : 0);
        var maxAngle = .45 * Math.Min(1, 2 * pace);
        var slide = Math.Clamp(Math.Abs(angle) - grip * dt / speed, 0, maxAngle);
        if (slide == 0) return (speed, turn, speed, 0);
        var (side, forward) = Math.SinCos(Math.CopySign(slide, angle));
        speed -= Math.Abs(side) * grip * dt;
        return (speed, turn, speed * forward, speed * side);
    }
}
