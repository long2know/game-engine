namespace LockNine;

internal struct PlanarGrip
{
    private double slipAngle, handbrakeTime;
    public bool Drifting { get; private set; }

    internal static double LockRate(double speed, bool bike, bool van) => (bike
        ? Math.Clamp(speed * .65, -1.1, 2.6)
        : Math.Clamp(speed * (van ? .32 : .39), -1.3, van ? 2.1 : 2.35)) / (1 + .0035 * speed * speed);

    private static double DeepSteer(double steer) => Math.Clamp(2 * Math.Abs(steer) - 1, 0, 1);

    // Preserve momentum in a committed handbrake turn, especially under
    // throttle. Straight braking, reversing and the end of a stop stay firm.
    public static double BrakeScale(double speed, double steer, double pedal) =>
        1 - (.2 + .6 * Math.Max(0, pedal)) * DeepSteer(steer) * Math.Clamp((speed - 6) / 5, 0, 1);

    // Speed is signed travel speed. Turn is this tick's yaw in radians;
    // Forward and Slip resolve travel into chassis-forward and rightward m/s.
    public (double Steering, double Speed, double Turn, double Forward, double Slip) Step(
        double dt, double speed, double steering, double steer, double lockRate, bool brake)
    {
        var counter = steer * slipAngle > 0;
        var change = (counter ? 10 : steer == 0 ? 8 : 5) * dt;
        steering += Math.Clamp(steer - steering, -change, change);
        if (speed <= 0)
        {
            this = default;
            return (steering, speed, steering * lockRate * dt, speed, 0);
        }

        // Remember even a one-tick tap while the wheel winds into the turn.
        // Releasing or reversing the steering ends the kick, not the slide.
        if (steer * steering <= 0 || counter) handbrakeTime = 0;
        else if (brake && DeepSteer(steer) > 0 && speed >= 8) handbrakeTime = 1;
        else handbrakeTime = Math.Max(0, handbrakeTime - dt);
        var kick = Math.Min(1, handbrakeTime / .4) * Math.Clamp((speed - 5) / 7, 0, 1);
        var deep = DeepSteer(steering);
        var turn = steering * (lockRate + deep * (.78 * Math.Min(1, speed / 18) + .6 * kick)) * dt;

        // The travel heading initially lags the chassis by a fraction of its
        // yaw. Bound that angle under power and wind it out progressively.
        var power = Math.Clamp((speed - 9) / 8, 0, 1);
        var target = -Math.CopySign(deep * Math.Max(.21 * power, .72 * kick), steering);
        if (counter || slipAngle * target < 0) target = 0;
        var step = Math.Abs(target) > Math.Abs(slipAngle)
            ? Math.Abs(turn) * (.6 + .28 * kick)
            : (.5 + Math.Abs(slipAngle) + (counter ? .6 : 0)) * dt;
        slipAngle += Math.Clamp(target - slipAngle, -step, step);
        var (side, forward) = Math.SinCos(slipAngle);
        speed -= .2 * Math.Abs(side) * speed * dt;
        var slip = speed * side;
        Drifting = Math.Abs(slip) > 1.5;
        return (steering, speed, turn, speed * forward, slip);
    }
}
