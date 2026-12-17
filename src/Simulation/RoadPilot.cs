namespace LockNine;

public enum PilotStatus { Manual, Driving, Yielding, Arrived, Blocked, Impact }

// Route planning is done once on the city map. This controller only generates
// ordinary driver inputs; the replay stores those inputs, not the planner.
internal sealed class RoadPilot
{
    internal readonly record struct Vehicle(Transform Pose, double Speed, double Steering, PlanarGrip Grip,
        VehicleDamage Damage, bool Bike, bool Van, double Length, double Width);
    private readonly record struct Point(double X, double Z, double Distance);
    private Point[] path = [];
    private int segment, nextProbe, hitTick, waiting, reverseUntil, attempts, lastAdvance;
    private double along, steer, targetSpeed, progress, best;
    private bool queued;
    public PilotStatus Status { get; private set; }
    public bool Active => Status is PilotStatus.Driving or PilotStatus.Yielding;

    private static Vehicle? Driver(World world) => world.Scooter is { Riding: true } bike
        ? bike.Driver : world.Traffic?.Driver;

    public bool Engage(World world, double[] points)
    {
        if (Driver(world) is not { } car || car.Damage.Wrecked || world.Traffic?.Playing == true ||
            points.Length is < 4 or > 8192 || points.Length % 2 != 0 || !points.All(double.IsFinite)) return false;
        if (double.Hypot(car.Pose.X - points[0], car.Pose.Z - points[1]) > 4) return false;
        var route = new Point[points.Length / 2];
        route[0] = new(points[0], points[1], 0);
        for (var i = 1; i < route.Length; i++)
        {
            var p = route[i - 1];
            var x = points[i * 2];
            var z = points[i * 2 + 1];
            var d = double.Hypot(x - p.X, z - p.Z);
            if (d < .0001 || d > 2000) return false;
            route[i] = new(x, z, p.Distance + d);
        }
        path = route;
        hitTick = car.Damage.HitTick;
        segment = nextProbe = waiting = reverseUntil = attempts = lastAdvance = 0;
        along = progress = best = steer = targetSpeed = 0;
        queued = false;
        Status = PilotStatus.Driving;
        return true;
    }

    public void Cancel(PilotStatus status = PilotStatus.Manual)
    {
        path = [];
        Status = status;
    }

    // Only advance over nearby segments: another arm of a switchback or a
    // later crossing through the same junction must not skip the trip.
    private double Project(Transform pose)
    {
        var nearest = double.PositiveInfinity;
        var limit = along + 18;
        for (var i = segment; i + 1 < path.Length && path[i].Distance <= limit; i++)
        {
            var a = path[i];
            var b = path[i + 1];
            var length = b.Distance - a.Distance;
            var s = (b.X - a.X) / length;
            var c = (b.Z - a.Z) / length;
            var d = Math.Clamp((pose.X - a.X) * s + (pose.Z - a.Z) * c, 0, length);
            var delta = double.Hypot(pose.X - (a.X + s * d), pose.Z - (a.Z + c * d));
            if (delta >= nearest) continue;
            nearest = delta;
            along = a.Distance + d;
            segment = i;
        }
        return nearest;
    }

    private Point Target(double ahead)
    {
        var d = Math.Min(along + ahead, path[^1].Distance);
        var i = segment;
        while (i < path.Length - 2 && path[i + 1].Distance < d) i++;
        var a = path[i];
        var b = path[i + 1];
        var t = (d - a.Distance) / (b.Distance - a.Distance);
        return new(double.Lerp(a.X, b.X, t), double.Lerp(a.Z, b.Z, t), d);
    }

    private static double Bearing(Transform from, Point to) =>
        Math.IEEERemainder(Math.Atan2(to.X - from.X, from.Z - to.Z) - from.Yaw, Math.Tau);

    // Measure headway along the route rather than oscillating around a
    // slower vehicle. Ignore oncoming traffic and the parallel bus lane.
    internal double Follow(Vehicle driver, Transform leader, double length, double width, double speed, double limit)
    {
        if (Math.Abs(leader.Y - driver.Pose.Y) > 2.5) return limit;
        var (s, c) = Math.SinCos(leader.Yaw);
        for (var i = segment; i + 1 < path.Length && path[i].Distance < along + 42; i++)
        {
            var a = path[i];
            var b = path[i + 1];
            var d = b.Distance - a.Distance;
            var u = (b.X - a.X) / d;
            var v = (b.Z - a.Z) / d;
            if (s * u - c * v < .75) continue;
            var dx = leader.X - a.X;
            var dz = leader.Z - a.Z;
            var position = dx * u + dz * v;
            if (position < -.5 || position > d + .5 || Math.Abs(dx * v - dz * u) > (width + driver.Width) / 2 + .25) continue;
            var gap = a.Distance + position - along;
            if (gap <= 0) continue;
            gap -= (length + driver.Length) / 2;
            return Math.Clamp(speed + .53 * (gap - 2.1 - .87 * driver.Speed), 0, limit);
        }
        return limit;
    }

    // Test the length and both ends of the vehicle against the same road,
    // parked cars and current traffic as the manual physics. Never move it.
    private static double Room(World world, Vehicle car, double command, double horizon, bool reverse = false)
    {
        var pose = car.Pose;
        var speed = reverse ? -2 : Math.Max(1.6, car.Speed);
        var grip = car.Grip;
        var steering = car.Steering;
        var distance = 0.0;
        while (distance < horizon)
        {
            var dt = Math.Min(.08, (distance < .64 ? .088 : .29) / Math.Abs(speed));
            var motion = grip.Step(dt, speed, steering, command, PlanarGrip.LockRate(speed, car.Bike, car.Van), false);
            steering = motion.Steering;
            var (s, c) = Math.SinCos(pose.Yaw + motion.Turn / 2);
            var x = pose.X + (s * motion.Forward + c * motion.Slip) * dt;
            var z = pose.Z + (s * motion.Slip - c * motion.Forward) * dt;
            var yaw = pose.Yaw + motion.Turn;
            var ok = car.Bike ? world.Scooter!.Preview(x, pose.Y, z, yaw, out pose, out var hit)
                : world.Traffic!.Preview(world, x, pose.Y, z, yaw, out pose, out hit);
            if (!ok) return distance * Math.Abs(speed) / (Math.Abs(speed) + Math.Max(0, hit.Approach));
            distance += Math.Abs(speed) * dt;
        }
        return distance;
    }

    private void Plan(World world, Vehicle car, int tick, double gap, double remaining)
    {
        var speed = Math.Max(0, car.Speed);
        var look = (car.Bike ? 1.9 : 3.1) + .37 * speed;
        var point = Target(look);
        var delta = Bearing(car.Pose, point);
        var span = double.Hypot(car.Pose.X - point.X, car.Pose.Z - point.Z);
        var v = Math.Max(2.5, speed);
        var lockRate = PlanarGrip.LockRate(v, car.Bike, car.Van);
        var arc = 2 * Math.Sin(Math.Clamp(delta, -Math.PI / 2, Math.PI / 2)) / Math.Max(1, span);
        var desired = Math.Clamp(arc * v / lockRate, -1, 1);
        if (Math.Abs(delta) > 1.05) desired = Math.Sign(delta);

        // Brake before a corner instead of aiming through the block.
        var far = Target(look + 19);
        var bend = Math.Abs(Math.IEEERemainder(Bearing(car.Pose, far) - delta, Math.Tau));
        var curve = Math.Max(Math.Abs(delta), 1.28 * bend);
        var cruise = Math.Clamp(15 - 16 * curve - 1.2 * gap, 2.8, car.Van ? 11 : 14);
        var speedLimit = world.Traffic?.Pace(this, car, cruise) ?? cruise;
        var following = speedLimit < cruise;
        cruise = speedLimit;
        var horizon = Math.Max(3.2, .68 * speed + speed * speed / 10 + 2);
        var room = Room(world, car, desired, horizon);
        steer = desired;
        // Holding a wheel angle for the entire braking distance often
        // intersects the *next* bend. Slow down for that, but only steer
        // around obstructions inside this turn's look-ahead.
        var avoid = Math.Max(3.2, look);
        if (room < .86 * avoid && !following)
        {
            var score = room;
            // A short arc around a queue or a parked car is preferable to
            // crossing the centre line repeatedly. Favour the last choice.
            var last = car.Steering;
            for (var i = -4; i <= 4; i++)
            {
                var choice = i * .25;
                var available = Room(world, car, choice, avoid);
                var cost = Math.Abs(desired - choice) * (1.69 + gap) + Math.Abs(choice - last) * .66;
                if (gap > 1.8 && choice * desired <= 0) continue;
                if (available - cost <= score) continue;
                score = available - cost;
                room = available;
                steer = choice;
            }
        }
        if (following || room < .86 * horizon)
            cruise = Math.Min(cruise, Math.Sqrt(10 * Math.Max(0, room - .87)));
        if (Math.Abs(steer) > .48) cruise = Math.Min(cruise, 6);
        targetSpeed = Math.Min(cruise, Math.Sqrt(9 * Math.Max(0, remaining - .85)));
        if (along > progress + 3) { progress = along; attempts = 0; }
        // A scheduled stop can last longer than the stuck timeout. Give the
        // driver a fresh chance to move when the queue starts rolling.
        var stoppedBehindTraffic = following && targetSpeed < .1;
        if (queued && !stoppedBehindTraffic) lastAdvance = tick;
        queued = stoppedBehindTraffic;
        if (lastAdvance != 0 && tick - lastAdvance > (queued ? 3000 : 840))
        {
            Cancel(PilotStatus.Blocked);
            return;
        }
        if (along > best + .62 || lastAdvance == 0) { best = along; lastAdvance = tick; }
        if (targetSpeed > .1 && tick - lastAdvance < 150 || speed > .05) waiting = 0;
        else if (waiting == 0) waiting = tick;
        if (waiting > 0 && tick - waiting > 84 && !following)
        {
            if (attempts++ >= 2) { Cancel(PilotStatus.Blocked); return; }
            steer = -Math.CopySign(1, desired);
            if (Room(world, car, steer, 2.4, true) < 2.1) steer = 0;
            if (Room(world, car, steer, 2.1, true) >= 2.1)
            {
                reverseUntil = tick + 62;
                lastAdvance = reverseUntil;
            }
            waiting = 0;
        }
    }

    public TickInput Control(World world, int tick, TickInput input)
    {
        if (!Active) return input;
        if (input.Strafe != 0 || input.Forward != 0 || input.Buttons != Buttons.None ||
            Driver(world) is not { } car || world.Traffic?.Playing == true)
        {
            Cancel();
            return input;
        }
        if (car.Damage.HitTick != hitTick || car.Damage.Wrecked)
        {
            Cancel(PilotStatus.Impact);
            return input;
        }
        if (reverseUntil > tick) return input with { Forward = -.39, Strafe = steer };
        var brake = input with { Buttons = Buttons.Jump };
        if (car.Speed < 0) return brake;
        var gap = Project(car.Pose);
        var remaining = Math.Max(path[^1].Distance - along, double.Hypot(car.Pose.X - path[^1].X, car.Pose.Z - path[^1].Z));
        if (remaining <= 1.7 || gap > 10)
        {
            if (car.Speed == 0) Cancel(gap > 10 ? PilotStatus.Blocked : PilotStatus.Arrived);
            return brake;
        }
        if (tick >= nextProbe)
        {
            Plan(world, car, tick, gap, remaining);
            nextProbe = tick + 4;
        }
        if (!Active) return brake;
        Status = waiting > 0 ? PilotStatus.Yielding : PilotStatus.Driving;
        if (targetSpeed < .1 || waiting > 0) return brake;
        var throttle = targetSpeed / (car.Bike ? world.Bike.TopSpeed : car.Van ? 28 : 35);
        // Service brake (S) while cornering: never initiate a handbrake drift.
        return input with { Strafe = Math.Round(steer, 3), Forward = car.Speed > targetSpeed + .3 ? -1 : Math.Round(throttle, 3) };
    }
}
