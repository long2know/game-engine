namespace LockNine;

internal sealed record BikeProfile(string Id, double TopSpeed, double Acceleration, double Brake)
{
    public static readonly BikeProfile Vespa = new("vespa", 31, 5.5, 11);
    public static readonly BikeProfile Sport = new("sport", 35, 9, 14);

    public static BikeProfile? Find(string id) => id == Vespa.Id ? Vespa : id == Sport.Id ? Sport : null;

    public static BikeProfile Initial(string? id) =>
        id == null ? Vespa : Find(id) ?? throw new InvalidDataException("Unknown bike profile.");
}

public sealed class Scooter
{
    internal const double Radius = .37;
    internal const double EyeHeight = 1.46;
    internal const double Axle = .63;
    private const double Reach = 2.6;
    private const double ReverseSpeed = 2.2;
    private static readonly (double Side, double Forward)[] Exits = [(-.9, 0), (.9, 0), (0, -1.4), (0, 1.4)];
    private readonly World world;
    private readonly World.Geometry geometry;
    private readonly Transform start;
    private readonly double minZ;
    private double reverseDelay;
    private PlanarGrip grip;

    public Transform Previous { get; private set; }
    public Transform Current { get; private set; }
    public bool Riding { get; private set; }
    public VehicleDamage Damage { get; internal set; }
    internal RoadPilot.Vehicle Driver => new(Current, Speed, Steering, grip, Damage, true, false, 2 * (Axle + Radius), 2 * Radius);
    public double Speed { get; private set; }
    public double Slip { get; private set; }
    internal bool Drifting => grip.Drifting;
    public double Steering { get; private set; }
    public double Throttle { get; private set; }
    public bool Braking { get; private set; }
    public bool CanMount => !Riding && !Damage.Wrecked && ClearPath(Current.X, Current.Z, out var ground)
        && Math.Abs(ground - Current.Y) < .01
        && (world.Doors.Count == 0 || TryPose(Current.X, Current.Y, Current.Z, Current.Yaw, out _));
    public bool CanDismount => ExitPose() != null;

    internal Scooter(World world, World.Geometry geometry, ScooterSpawn spawn, Transform? parked = null)
    {
        this.world = world;
        this.geometry = geometry;
        minZ = spawn.MinZ ?? double.NegativeInfinity;
        if (!TryRoadPose(spawn.At[0], spawn.At[1], spawn.At[2], spawn.Yaw, out start, out _))
            throw new InvalidDataException("The scooter needs clear, supported ground.");
        if (parked is { } p && TryPose(p.X, p.Y, p.Z, p.Yaw, out var saved)) ParkAt(saved);
        else if (geometry.Traffic?.BlocksScooter(start) == true)
            throw new InvalidDataException("Traffic overlaps the scooter spawn.");
        else ParkAt(start);
    }

    internal void SyncPose() => Previous = Current;
    internal void Reset()
    {
        Damage = default;
        ParkAt(start);
    }

    private void ParkAt(Transform pose)
    {
        Previous = Current = pose;
        Riding = Braking = false;
        Speed = Slip = Steering = Throttle = reverseDelay = 0;
        grip = default;
    }

    internal bool Park(double x, double z, double yaw)
    {
        if (Riding || !double.IsFinite(x) || !double.IsFinite(z) || !double.IsFinite(yaw)
            || !ClearPath(x, z, out var ground) || !TryPose(x, ground, z, yaw, out var pose)
            || ChassisDistance(pose, world.Player.X, world.Player.Z) < .65) return false;
        ParkAt(pose);
        if (Damage.Wrecked) Damage = default;
        return true;
    }

    private static double ChassisDistance(Transform pose, double x, double z)
    {
        var (sin, cos) = Math.SinCos(pose.Yaw);
        var dx = x - pose.X;
        var dz = z - pose.Z;
        var along = Math.Clamp(dx * sin - dz * cos, -Axle, Axle);
        return double.Hypot(dx - along * sin, dz + along * cos);
    }

    internal bool BlocksWalk(double x, double y, double z, double height, double radius)
    {
        var reach = Axle + Radius + radius;
        if (Riding || Math.Abs(x - Current.X) > reach || Math.Abs(z - Current.Z) > reach
            || y >= Current.Y + 1.25 || y + height <= Current.Y) return false;
        var distance = ChassisDistance(Current, x, z);
        // A walkable scene overlap can put the player inside the parked bounds; always allow an escape.
        return distance < Radius + radius && distance < ChassisDistance(Current, world.Player.X, world.Player.Z);
    }

    // Check the whole transfer, not just its endpoints: a nearby seat or
    // empty patch of pavement may be on the other side of a railing.
    private bool ClearPath(double x, double z, out double ground)
    {
        var p = world.Player;
        ground = p.Y;
        var distance = double.Hypot(x - p.X, z - p.Z);
        if (!world.Grounded || z < minZ || distance > Reach) return false;
        var steps = Math.Max(1, (int)Math.Ceiling(distance / .14));
        for (var i = 0; i <= steps; i++)
        {
            var t = i / (double)steps;
            var u = p.X + (x - p.X) * t;
            var v = p.Z + (z - p.Z) * t;
            if (!geometry.TryRoad(u, ground, v, .08, out ground) || geometry.Traffic?.BlocksWalk(u, ground, v) == true)
                return false;
        }
        return true;
    }

    private Transform? ExitPose()
    {
        if (!Riding || Speed != 0) return null;
        var (sin, cos) = Math.SinCos(Current.Yaw);
        foreach (var (side, forward) in Exits)
        {
            var x = Current.X + side * cos + forward * sin;
            var z = Current.Z + side * sin - forward * cos;
            if (ClearPath(x, z, out var y)) return world.Player with { X = x, Y = y, Z = z };
        }
        return null;
    }

    internal bool Step(int tick, double dt, TickInput input)
    {
        SyncPose();
        var toggle = (input.Buttons & Buttons.Ride) != 0;
        var look = world.Player;
        if (!Riding)
        {
            if (!toggle || !CanMount) return false;
            Riding = true;
            look = Current with { Pitch = -.15 };
        }
        else if ((toggle || Damage.Wrecked) && ExitPose() is { } exit)
        {
            ParkAt(Current);
            world.SetDown(Damage.Wrecked ? exit with
                { Yaw = Math.Atan2(Current.X - exit.X, exit.Z - Current.Z), Pitch = -.51 } : exit);
            return true;
        }

        if (Damage.Wrecked) return true;
        Drive(tick, dt, Damage.Limit(input));
        // Steering turns the rider too, but looking around doesn't steer.
        world.SetDown(Current with { Yaw = look.Yaw + (Current.Yaw - Previous.Yaw), Pitch = look.Pitch });
        return true;
    }

    private static double Approach(double value, double target, double change) =>
        value + Math.Clamp(target - value, -change, change);

    private void Drive(int tick, double dt, TickInput input)
    {
        var bike = world.Bike;
        var pedal = Math.Clamp(input.Forward, -1, 1);
        var steer = Math.Clamp(input.Strafe, -1, 1);
        var brake = (input.Buttons & Buttons.Jump) != 0;
        if (pedal >= 0 || brake) reverseDelay = 0;
        else if (Speed > 0) reverseDelay = .2;
        else reverseDelay = Math.Max(0, reverseDelay - dt);
        Braking = brake || pedal * Speed < 0 || reverseDelay > 0;
        Throttle = Braking ? 0 : Math.Max(0, pedal);
        var grade = Math.Sin(Current.Pitch);
        if (Braking) Speed = Approach(Speed, 0, bike.Brake * (brake ? PlanarGrip.BrakeScale(Speed, steer, pedal) : .8) * dt);
        else if (pedal < 0) Speed = Approach(Speed, ReverseSpeed * pedal, 2.1 * dt);
        else if (pedal > 0) Speed = Approach(Speed, bike.TopSpeed * pedal,
            (bike.Acceleration * (1 - .4 * Speed / bike.TopSpeed) - 3 * grade) * dt);
        else Speed = Approach(Speed, 0, (1.1 + .005 * Speed * Speed + 2 * grade * Math.Sign(Speed)) * dt);

        var lockRate = PlanarGrip.LockRate(Speed, true, false);
        var motion = grip.Step(dt, Speed, Steering, steer, lockRate, brake);
        Steering = motion.Steering;
        Speed = motion.Speed;
        Slip = motion.Slip;
        if (Speed == 0) return;
        var distance = motion.Forward * Math.Cos(Current.Pitch) * dt;
        var drift = Slip * dt;
        // Bound the travel of both ends of the chassis, including the turn.
        var steps = (int)Math.Ceiling((Math.Abs(Speed) * dt + Axle * Math.Abs(motion.Turn)) / .1);
        for (var i = 0; i < steps; i++)
        {
            var yaw = Current.Yaw + motion.Turn / steps;
            var (sin, cos) = Math.SinCos((Current.Yaw + yaw) * .5);
            var x = Current.X + (sin * distance + cos * drift) / steps;
            var z = Current.Z + (sin * drift - cos * distance) / steps;
            if (!Preview(x, Current.Y, z, yaw, out var next, out var contact))
            {
                var retained = world.Crash(tick, -1, Current, contact, (sin * distance + cos * drift) / dt, (sin * drift - cos * distance) / dt);
                if (retained > 0)
                {
                    Speed *= retained;
                    Slip *= retained;
                    break;
                }
                Throttle = 0;
                Braking = true;
                Speed = Slip = 0;
                grip = default;
                break;
            }
            Current = next;
        }
    }

    private bool TryPose(double x, double y, double z, double yaw, out Transform pose) =>
        Preview(x, y, z, yaw, out pose, out _);

    internal bool Preview(double x, double y, double z, double yaw, out Transform pose, out VehicleContact contact) =>
        TryRoadPose(x, y, z, yaw, out pose, out contact) && geometry.Traffic?.BlocksScooter(pose, out contact) != true;

    private bool TryRoadPose(double x, double y, double z, double yaw, out Transform pose, out VehicleContact contact)
    {
        pose = default;
        contact = default;
        var (sin, cos) = Math.SinCos(yaw);
        if (z - Axle * Math.Abs(cos) - Radius < minZ ||
            !geometry.WheelProbe(x, y, z, .08, Radius, out var center, out contact))
            return false;
        // Overlapping circles cover the length of the scooter. Allow road
        // grade and small paving relief, but not a cliff under either wheel.
        bool Probe(double offset, out double level, out VehicleContact hit) => geometry.WheelProbe(x + offset * sin, center,
            z - offset * cos, .06 + .30 * Math.Abs(offset), Radius, out level, out hit);
        if (!Probe(Axle, out var front, out contact) || !Probe(-Axle, out var rear, out contact) ||
            !Probe(Axle / 2, out _, out contact) || !Probe(-Axle / 2, out _, out contact)) return false;
        pose = new(x, center, z, yaw, Math.Atan2(front - rear, 2 * Axle));
        return true;
    }
}
