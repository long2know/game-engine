namespace LockNine;

public sealed record HorseSpawn(double[] At, double Yaw, MudPatch[] Mud);

public sealed record MudPatch(double X, double Z, double Rx, double Rz, double Yaw)
{
    internal bool Valid => double.IsFinite(X) && double.IsFinite(Z) && double.IsFinite(Yaw) &&
        double.IsFinite(Rx) && double.IsFinite(Rz) && Rx > 0 && Rz > 0;

    internal double Strength(double x, double z)
    {
        var dx = x - X;
        var dz = z - Z;
        var extent = Math.Max(Rx, Rz);
        if (Math.Abs(dx) >= extent || Math.Abs(dz) >= extent) return 0;
        var (sin, cos) = Math.SinCos(Yaw);
        var u = (cos * dx + sin * dz) / Rx;
        var v = (-sin * dx + cos * dz) / Rz;
        var t = Math.Clamp((double.Hypot(u, v) - .65) / .35, 0, 1);
        return 1 - t * t * (3 - 2 * t);
    }
}

public sealed class Horse
{
    internal const double Radius = .48;
    internal const double EyeHeight = 2.26;
    private const double HalfLength = .95;
    private readonly World world;
    private readonly Transform start;
    private readonly MudPatch[] patches;
    private double previousDistance;
    private double reverseDelay;

    public Transform Previous { get; private set; }
    public Transform Current { get; private set; }
    public bool Riding { get; private set; }
    public double Speed { get; private set; }
    public double Turn { get; private set; }
    public double Distance { get; private set; }
    public double Mud => MudAt(Current.X, Current.Z);
    public double Slip { get; private set; }
    public bool Braking { get; private set; }
    public bool CanMount => !Riding && ClearPath(Current.X, Current.Z, out var ground) && Math.Abs(ground - Current.Y) < .01;
    public bool CanDismount => ExitPose() != null;

    internal Horse(World world, HorseSpawn spawn)
    {
        this.world = world;
        patches = spawn.Mud;
        if (!TryPose(spawn.At[0], spawn.At[1], spawn.At[2], spawn.Yaw, out start))
            throw new InvalidDataException("The horse needs clear, supported ground and room for the rider.");
        Reset();
    }

    internal void Reset()
    {
        Previous = Current = start;
        Riding = Braking = false;
        previousDistance = Distance = Speed = Turn = Slip = reverseDelay = 0;
    }

    internal void SyncPose() => (Previous, previousDistance) = (Current, Distance);

    public double[] Interpolate(double alpha)
    {
        var x = double.Lerp(Previous.X, Current.X, alpha);
        var z = double.Lerp(Previous.Z, Current.Z, alpha);
        return [Riding ? 1 : 0, CanMount ? 1 : 0, CanDismount ? 1 : 0, x, double.Lerp(Previous.Y, Current.Y, alpha), z,
            double.Lerp(Previous.Yaw, Current.Yaw, alpha), double.Lerp(Previous.Pitch, Current.Pitch, alpha),
            Speed, Turn, double.Lerp(previousDistance, Distance, alpha), MudAt(x, z), Slip, Braking ? 1 : 0];
    }

    private double MudAt(double x, double z)
    {
        var strength = 0d;
        foreach (var patch in patches) strength = Math.Max(strength, patch.Strength(x, z));
        return strength;
    }

    internal bool BlocksWalk(double x, double y, double z, double height)
    {
        if (Riding || y >= Current.Y + 2.1 || y + height <= Current.Y) return false;
        var (sin, cos) = Math.SinCos(Current.Yaw);
        double Gap(double u, double v)
        {
            var dx = u - Current.X;
            var dz = v - Current.Z;
            return double.Hypot(dx * cos + dz * sin, Math.Max(0, Math.Abs(dx * sin - dz * cos) - HalfLength));
        }
        var gap = Gap(x, z);
        return gap < Radius + World.Radius && gap < Gap(world.Player.X, world.Player.Z);
    }

    private bool ClearPath(double x, double z, out double ground)
    {
        var p = world.Player;
        ground = p.Y;
        var distance = double.Hypot(x - p.X, z - p.Z);
        if (!world.Grounded || world.Crouched || distance > 2.6) return false;
        var steps = Math.Max(1, (int)Math.Ceiling(distance / .14));
        for (var i = 0; i <= steps; i++)
        {
            var t = i / (double)steps;
            if (!world.Streets.TryRoad(double.Lerp(p.X, x, t), ground, double.Lerp(p.Z, z, t), .1, out ground))
                return false;
        }
        return true;
    }

    private Transform? ExitPose()
    {
        if (!Riding || Speed != 0 || Turn != 0) return null;
        var (sin, cos) = Math.SinCos(Current.Yaw);
        for (var side = -1; side <= 1; side += 2)
        {
            var x = Current.X + side * 1.2 * cos;
            var z = Current.Z + side * 1.2 * sin;
            if (ClearPath(x, z, out var y)) return world.Player with { X = x, Y = y, Z = z };
        }
        return null;
    }

    internal bool Step(double dt, TickInput input)
    {
        SyncPose();
        var toggle = (input.Buttons & Buttons.Ride) != 0;
        var look = world.Player;
        var mounting = !Riding;
        if (mounting)
        {
            if (!toggle || !CanMount) return false;
            Riding = true;
            look = Current with { Pitch = -.15 };
        }
        else if (toggle && ExitPose() is { } exit)
        {
            Riding = Braking = false;
            reverseDelay = 0;
            world.SetDown(exit);
            return true;
        }

        Ride(dt, input);
        world.SetDown(Current with { Yaw = look.Yaw + (Current.Yaw - Previous.Yaw), Pitch = look.Pitch });
        if (mounting) SyncPose();
        return true;
    }

    private static double Approach(double value, double target, double change) =>
        value + Math.Clamp(target - value, -change, change);

    private void Ride(double dt, TickInput input)
    {
        var mud = Mud;
        var forward = Math.Clamp(input.Forward, -1, 1);
        var stop = (input.Buttons & Buttons.Jump) != 0;
        if (forward >= 0 || stop) reverseDelay = 0;
        else if (Speed > 0) reverseDelay = .15;
        else reverseDelay = Math.Max(0, reverseDelay - dt);
        Braking = stop || forward * Speed < 0 || reverseDelay > 0;
        var walking = forward < 0 || (input.Buttons & Buttons.Crouch) != 0;
        var gait = walking ? 1.65 : (input.Buttons & Buttons.Sprint) != 0 ? 11 : 4.7;
        var target = Braking ? 0 : forward * gait * (1 - .3 * mud);
        var acceleration = Braking ? (stop ? 10.8 : 8.5) * (1 - .67 * mud)
            : Math.Abs(target) < Math.Abs(Speed) ? 4.6 * (1 - .48 * mud)
            : (forward < 0 ? 2.6 : 6.2 - 2 * Math.Sin(Current.Pitch)) * (1 - .4 * mud);
        Speed = Approach(Speed, target, acceleration * dt);
        Turn = Approach(Turn, Math.Clamp(input.Strafe, -1, 1), 6 * dt);
        var turn = Turn * (1.95 - .07 * Math.Abs(Speed)) * dt;

        // In mud the travel heading lags the turn. Keep the outward velocity
        // through a skid, resolving it from (not adding it to) travel speed.
        var loose = mud * Math.Clamp((Speed - 2) / 4, 0, 1);
        var grip = 13 - loose * (Braking ? 11.4 : 10.25);
        var limit = .7 * Math.Abs(Speed);
        Slip = Math.Clamp((Slip - loose * Speed * turn) / (1 + grip * dt), -limit, limit);
        if (Math.Abs(Slip) < .001) Slip = 0;
        var stride = Math.CopySign(Math.Sqrt(Speed * Speed - Slip * Slip), Speed) * Math.Cos(Current.Pitch) * dt;
        var drift = Slip * dt;
        var steps = (int)Math.Ceiling((Math.Abs(Speed) * dt + HalfLength * Math.Abs(turn)) / .1);
        for (var i = 0; i < steps; i++)
        {
            var yaw = Current.Yaw + turn / steps;
            var (sin, cos) = Math.SinCos((Current.Yaw + yaw) / 2);
            var dx = (stride * sin + drift * cos) / steps;
            var dz = (drift * sin - stride * cos) / steps;
            if (!TryPose(Current.X + dx, Current.Y, Current.Z + dz, yaw, out var next))
            {
                Speed = Slip = Turn = 0;
                Braking = true;
                break;
            }
            var dy = next.Y - Current.Y;
            Distance += Math.CopySign(Math.Sqrt(dx * dx + dy * dy + dz * dz), Speed);
            Current = next;
        }
    }

    private bool TryPose(double x, double y, double z, double yaw, out Transform pose)
    {
        pose = default;
        const double clearance = EyeHeight + .15;
        if (!world.Streets.TryRoad(x, y, z, .1, out var center, Radius, clearance)) return false;
        var (sin, cos) = Math.SinCos(yaw);
        bool Probe(double d, out double floor) => world.Streets.TryRoad(x + d * sin, center, z - d * cos,
            .06 + .6 * Math.Abs(d), out floor, Radius, clearance);
        if (!Probe(HalfLength, out var front) || !Probe(-HalfLength, out var rear) ||
            !Probe(HalfLength / 2, out _) || !Probe(-HalfLength / 2, out _)) return false;
        pose = new(x, center, z, yaw, Math.Atan2(front - rear, 2 * HalfLength));
        return true;
    }
}
