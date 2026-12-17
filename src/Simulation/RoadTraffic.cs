namespace LockNine;

public sealed record TrafficCar(double Offset, double Width, double Length, double Height = 1.55, double DoorZ = .35)
{
    internal const double MaxWidth = 2.2;
    internal bool Valid => double.IsFinite(Offset) && Offset >= 0 && Width is >= .5 and <= MaxWidth &&
        Length >= Width && Length <= 9 && Height is > .6 and <= 4 && Math.Abs(DoorZ) <= Length / 2;
}

public sealed record ParkedCar(double X, double Z, double Yaw, TrafficCar Size, bool Occupied = false)
{
    internal bool Valid(HeightField? terrain) => terrain != null && double.IsFinite(X) && double.IsFinite(Z)
        && double.IsFinite(Yaw) && Size is { Valid: true, Offset: 0 } && double.IsFinite(terrain.At(X, Z));
}
public sealed record TrafficLane(double[][] Path, double Speed, TrafficCar[] Cars)
{
    internal int PointCount => Path.Length - (Path[0].SequenceEqual(Path[^1]) ? 1 : 0);

    internal bool Valid(HeightField? terrain) =>
        terrain != null && double.IsFinite(Speed) && Speed > 0 &&
        Path is { Length: >= 3 } && Path.All(p => p is { Length: 2 } && p.All(double.IsFinite)
            && double.IsFinite(terrain.At(p[0], p[1]))) && PointCount >= 3 &&
        Path.Zip(Path.Skip(1)).All(edge => !edge.First.SequenceEqual(edge.Second)) &&
        Cars != null && Cars.All(c => c is { Valid: true });

    internal bool Matches(TrafficLane other) => Speed == other.Speed && Cars.SequenceEqual(other.Cars) &&
        Path.Length == other.Path.Length && Path.Zip(other.Path).All(p => p.First.SequenceEqual(p.Second));
}

public sealed partial class RoadTraffic
{
    private const double Acceleration = 2.2, Deceleration = 3.5, Headway = .8;
    private const double CarHeight = 1.8;
    private readonly TrafficLane[] plans;
    private readonly ParkedCar[] parking;
    private readonly double minZ;
    private readonly List<Car> cars = [];
    private readonly List<Car> nearby = [];
    private readonly List<int> taken = [];
    private readonly List<Body> obstacles = [];
    private readonly Transit? transit;
    internal bool Playing => arcade != Arcade.Off;
    private double nearX, nearZ;

    // One capsule for either a pedestrian or the scooter, including both axles.
    private readonly record struct Body(double X, double Y, double Z, double Radius, double AxleX = 0, double AxleZ = 0,
        double TravelX = 0, double TravelZ = 0)
    {
        public static Body Bike(Transform pose, double travel = 0)
        {
            var (sin, cos) = Math.SinCos(pose.Yaw);
            return new(pose.X, pose.Y, pose.Z, Scooter.Radius, Scooter.Axle * sin, -Scooter.Axle * cos,
                travel * sin, -travel * cos);
        }

        public double Extent(double x, double z) => Math.Abs(x * AxleX + z * AxleZ);
    }

    internal readonly record struct Motion(double Distance, double Speed, Transform Pose, bool Braking = false, bool Taken = false);
    internal sealed record Snapshot(TrafficLane[] Plans, ParkedCar[] Parking, Motion[] Cars,
        Dictionary<int, VehicleDamage> Damage);
    internal Transform PoseOf(int id) => cars[id].Current.Pose;
    private readonly record struct Segment(double X, double Z, double Dx, double Dz, double Length);

    private sealed class Lane
    {
        private readonly HeightField terrain;
        private readonly Segment[] segments;
        private readonly double[] starts;
        public readonly double Length, Speed;

        public Lane(TrafficLane plan, HeightField terrain)
        {
            this.terrain = terrain;
            Speed = plan.Speed;
            segments = new Segment[plan.PointCount];
            starts = new double[segments.Length];
            for (var i = 0; i < segments.Length; i++)
            {
                var a = plan.Path[i];
                var b = plan.Path[(i + 1) % segments.Length];
                var dx = b[0] - a[0];
                var dz = b[1] - a[1];
                var length = double.Hypot(dx, dz);
                starts[i] = Length;
                segments[i] = new(a[0], a[1], dx / length, dz / length, length);
                Length += length;
            }
        }

        private int Index(double at)
        {
            var i = Array.BinarySearch(starts, at);
            return i >= 0 ? i : ~i - 1;
        }

        private (double X, double Z) Point(double at)
        {
            at %= Length;
            if (at < 0) at += Length;
            var i = Index(at);
            var s = segments[i];
            var d = at - starts[i];
            return (s.X + d * s.Dx, s.Z + d * s.Dz);
        }

        public Motion Sample(double distance, double speed, double previousYaw = 0)
        {
            var (x, z) = Point(distance);
            // A chord across the wheelbase smooths the tangent, including at the seam.
            var span = Math.Min(1.25, Length / 8);
            var a = Point(distance - span);
            var b = Point(distance + span);
            var yaw = Math.Atan2(b.X - a.X, a.Z - b.Z);
            yaw = previousYaw + Math.IEEERemainder(yaw - previousYaw, Math.Tau);
            return new(distance, speed, new(x, terrain.At(x, z), z, yaw, 0));
        }

        // Trace the braking corridor along the actual bends, not a forward ray.
        public double Room(double distance, double look, double halfWidth, double halfLength, Body body)
        {
            if (Math.Abs(body.Y - terrain.At(body.X, body.Z)) >= CarHeight) return double.PositiveInfinity;
            var at = distance % Length;
            var i = Index(at);
            var ahead = starts[i] - at;
            for (var n = 0; n <= segments.Length && ahead < look; n++)
            {
                var s = segments[i];
                var dx = body.X - s.X;
                var dz = body.Z - s.Z;
                var along = dx * s.Dx + dz * s.Dz;
                // Project the rider's next half-second onto this lane for braking only.
                // Keep the current centre for the front/back test: don't brake for a bike behind.
                var travel = body.TravelX * s.Dx + body.TravelZ * s.Dz;
                var nearest = along + Math.Min(0, travel);
                var across = (body.TravelX * s.Dz - body.TravelZ * s.Dx) / 2;
                var side = Math.Abs(dx * s.Dz - dz * s.Dx + across);
                var width = halfWidth + body.Extent(s.Dz, -s.Dx) + body.Radius + .3;
                if (ahead + along >= 0 && along + Math.Max(0, travel) >= -width && nearest <= s.Length + width
                    && side < width + Math.Abs(across))
                    return Math.Max(0, ahead + nearest - halfLength - body.Extent(s.Dx, s.Dz) - body.Radius - 1.4);
                ahead += s.Length;
                i = (i + 1) % segments.Length;
            }
            return double.PositiveInfinity;
        }
    }

    private sealed class Car(int id, TrafficCar spec, Motion initial, Lane? lane = null, bool attended = false)
    {
        private readonly double halfWidth = spec.Width / 2, halfLength = spec.Length / 2;
        private readonly double look = (lane?.Speed ?? 0) * (lane?.Speed ?? 0) / (2 * Deceleration) + spec.Length / 2 + 3;
        public double Start => spec.Offset % lane!.Length;
        public TrafficCar Size => spec;
        public int Id => id;
        public bool Occupied => !Current.Taken && (lane != null || attended);
        public bool InLane => lane != null && !Current.Taken;
        public Body Footprint
        {
            get
            {
                var p = Current.Pose;
                var (s, c) = Math.SinCos(p.Yaw);
                var extension = Math.Max(0, halfLength - halfWidth);
                return new(p.X, p.Y, p.Z, halfWidth, s * extension, -c * extension,
                    .36 * s * Current.Speed, -.36 * c * Current.Speed);
            }
        }
        public Car? Leader;
        public Motion Previous, Current;

        public void Reset(Motion? saved = null)
        {
            Previous = Current = saved ?? initial;
        }

        public bool Near(double x, double z, double range)
        {
            var reach = halfLength + halfWidth + range;
            return Math.Abs(x - Current.Pose.X) <= reach && Math.Abs(z - Current.Pose.Z) <= reach;
        }

        private double Room(Body body) => Near(body.X, body.Z, look + Math.Max(Math.Abs(body.TravelX), Math.Abs(body.TravelZ)))
            ? lane!.Room(Current.Distance, look, halfWidth, halfLength, body) : double.PositiveInfinity;

        public double Separation(Transform pose, Body body)
        {
            if (Math.Abs(body.Y - pose.Y) >= CarHeight) return double.PositiveInfinity;
            var (sin, cos) = Math.SinCos(pose.Yaw);
            var dx = body.X - pose.X;
            var dz = body.Z - pose.Z;
            var side = Math.Abs(dx * cos + dz * sin) - halfWidth - body.Extent(cos, sin);
            var along = Math.Abs(dx * sin - dz * cos) - halfLength - body.Extent(sin, -cos);
            return (side > 0 && along > 0 ? double.Hypot(side, along) : Math.Max(side, along)) - body.Radius;
        }

        public void Step(double dt, Body? walker, Body? crossing, Body? bike, List<Body> manual)
        {
            if (lane == null || Current.Taken) return;
            var room = walker is { } p ? Room(p) : double.PositiveInfinity;
            if (crossing is { } c) room = Math.Min(room, Room(c));
            if (bike is { } s) room = Math.Min(room, Room(s));
            foreach (var body in manual) room = Math.Min(room, Room(body));
            var stopping = room;
            var next = Leader;
            while (next?.Current.Taken == true) next = next.Leader;
            if (next != null && next != this)
            {
                var lead = next.Previous;
                var gap = (lead.Distance - Previous.Distance) % lane.Length;
                if (gap < 0) gap += lane.Length;
                gap = Math.Max(0, gap - halfLength - next.halfLength - 1.8);
                room = Math.Min(room, gap);
                // Leave a rolling headway even as the queue pulls away from a stop.
                var safe = gap - Headway * lead.Speed + lead.Speed * lead.Speed / (2 * Deceleration);
                stopping = Math.Min(stopping, Math.Max(0, safe));
            }
            var speed = Math.Min(lane.Speed, Previous.Speed + Acceleration * dt);
            speed = Math.Min(speed, Math.Sqrt(2 * Deceleration * stopping));
            speed = room < 1e-6 ? 0 : Math.Min(speed, room / dt);
            var candidate = speed == 0 ? Previous with { Speed = 0 }
                : lane.Sample(Previous.Distance + speed * dt, speed, Previous.Pose.Yaw);
            // A sudden cut-in or a sweeping corner can consume the entire braking gap in one tick.
            bool Hits(Body body) => Near(body.X, body.Z, speed * dt + 1) && Separation(candidate.Pose, body) < 0;
            var blocked = walker is { } person && Hits(person) || bike is { } scooter && Hits(scooter);
            foreach (var body in manual) blocked |= Hits(body);
            Current = blocked
                ? Previous with { Speed = 0, Braking = true }
                : candidate with { Braking = speed < Previous.Speed || speed == 0 };
        }
    }

    internal RoadTraffic(TrafficLane[] lanes, HeightField terrain, ParkedCar[] spots, Transit? transit = null)
    {
        this.transit = transit;
        plans = lanes;
        parking = spots;
        minZ = terrain.MinZ;
        foreach (var plan in lanes)
        {
            var lane = new Lane(plan, terrain);
            var group = plan.Cars.Select((spec, i) => new Car(cars.Count + i, spec, lane.Sample(spec.Offset, lane.Speed), lane)).ToArray();
            cars.AddRange(group);
            // No overtaking on authored, non-intersecting loops. Sort only the links, never the export.
            if (group.Length < 2) continue;
            Array.Sort(group, (a, b) => a.Start.CompareTo(b.Start));
            for (var i = 0; i < group.Length; i++) group[i].Leader = group[(i + 1) % group.Length];
        }
        foreach (var spot in spots)
        {
            var p = new Transform(spot.X, terrain.At(spot.X, spot.Z), spot.Z, spot.Yaw, 0);
            cars.Add(new Car(cars.Count, spot.Size, new Motion(0, 0, p), attended: spot.Occupied));
        }
        Reset();
    }

    // Retain the cars, not an unloaded district's terrain or spatial index.
    internal Snapshot Capture() => new(plans, parking, cars.Select((car, index) =>
        index == contested && !DamageOf(index).Wrecked ? car.Current with { Taken = false } : car.Current).ToArray(), new(damage));

    internal void Reset(Snapshot? saved = null)
    {
        if (saved != null && (!saved.Parking.SequenceEqual(parking) || saved.Plans.Length != plans.Length ||
            !plans.Zip(saved.Plans).All(p => p.First.Matches(p.Second))))
            saved = null;
        ResetControls();
        taken.Clear();
        damage.Clear();
        if (saved != null)
            foreach (var (id, state) in saved.Damage) damage.Add(id, state);
        for (var i = 0; i < cars.Count; i++)
        {
            cars[i].Reset(saved?.Cars[i]);
            if (cars[i].Current.Taken) taken.Add(i);
        }
        nearX = double.PositiveInfinity;
    }

    internal void SyncPoses()
    {
        foreach (var car in cars) car.Previous = car.Current;
    }

    internal double Pace(RoadPilot pilot, RoadPilot.Vehicle driver, double limit)
    {
        var p = driver.Pose;
        foreach (var car in cars)
            if (car.InLane && car.Near(p.X, p.Z, 40))
                limit = pilot.Follow(driver, car.Current.Pose, car.Size.Length, car.Size.Width, car.Current.Speed, limit);
        if (transit != null)
            foreach (var bus in transit.Vehicles)
                if (bus.Bus) limit = pilot.Follow(driver, bus.Pose, 12, 2.5, bus.Speed, limit);
        return limit;
    }

    internal void Step(int tick, double dt, Transform before, Transform player, Scooter? scooter)
    {
        Body? walker = Driving || scooter?.Riding == true ? null : new(player.X, player.Y, player.Z, World.Radius);
        // Yield to a pedestrian approaching the lane, not just someone already
        // in it. The predicted segment affects braking, never contact tests.
        Body? crossing = null;
        if (walker is { } foot && (player.X != before.X || player.Z != before.Z))
        {
            var dx = .8 * (player.X - before.X) / dt;
            var dz = .8 * (player.Z - before.Z) / dt;
            crossing = foot with { X = foot.X + dx, Z = foot.Z + dz, AxleX = dx, AxleZ = dz };
        }
        Body? bike = scooter == null ? null : Body.Bike(scooter.Current, .5 * scooter.Speed);
        obstacles.Clear();
        foreach (var i in taken) obstacles.Add(cars[i].Footprint);
        if (transit != null)
            foreach (var bus in transit.Vehicles)
            {
                if (!bus.Bus) continue;
                var p = bus.Pose;
                var (sin, cos) = Math.SinCos(p.Yaw);
                obstacles.Add(new(p.X, p.Y, p.Z, 1.25, 4.75 * sin, -4.75 * cos,
                    .36 * sin * bus.Speed, -.36 * cos * bus.Speed));
            }
        foreach (var car in cars)
        {
            if (damage.TryGetValue(car.Id, out var state) && (state.Wrecked || tick - state.HitTick < 90)) continue;
            car.Step(dt, walker, crossing, bike, obstacles);
        }
        nearX = double.PositiveInfinity;
    }

    internal bool BlocksWalk(double x, double y, double z, Transform? from = null) =>
        Blocks(new(x, y, z, World.Radius), from);

    internal bool BlocksScooter(Transform pose) => Blocks(Body.Bike(pose));
    internal bool BlocksScooter(Transform pose, out VehicleContact contact) => Blocks(Body.Bike(pose), out contact);

    private bool Blocks(Body body, Transform? from = null, Car? ignore = null) => Blocks(body, out _, from, ignore);

    private bool Blocks(Body body, out VehicleContact contact, Transform? from = null, Car? ignore = null)
    {
        contact = default;
        if (transit != null)
            foreach (var bus in transit.Vehicles)
            {
                var p = bus.Pose;
                if (!bus.Bus || Math.Abs(p.X - body.X) > 12 || Math.Abs(p.Z - body.Z) > 12 ||
                    Math.Abs(p.Y - body.Y) > 3.2) continue;
                var gap = bus.Separation(body.X, body.Z, body.Radius, body.AxleX, body.AxleZ);
                if (gap < 0 && (from == null || gap < bus.Separation(from.Value.X, from.Value.Z, body.Radius)))
                {
                    contact = VehicleContact.Against(p, 2.5, 12, body.X, body.Z, body.AxleX, body.AxleZ, -2, bus.Speed);
                    return true;
                }
            }
        // Reuse one neighbourhood across the walking axes, wheel substeps and transfer probes.
        const double margin = 4;
        if (Math.Abs(body.X - nearX) > margin || Math.Abs(body.Z - nearZ) > margin)
        {
            (nearX, nearZ) = (body.X, body.Z);
            nearby.Clear();
            foreach (var car in cars)
                if (car.Near(nearX, nearZ, margin + 5)) nearby.Add(car);
        }
        foreach (var car in nearby)
        {
            if (car == ignore) continue;
            var pose = car.Current.Pose;
            var separation = car.Separation(pose, body);
            if (separation >= 0) continue;
            // A district change can place the walker in a car's bounds. Permit movement out.
            if (from is not { } p || separation < car.Separation(pose, new(p.X, p.Y, p.Z, World.Radius)))
            {
                contact = VehicleContact.Against(pose, car.Size.Width, car.Size.Length, body.X, body.Z,
                    body.AxleX, body.AxleZ, car.Id, car.Current.Speed);
                return true;
            }
        }
        return false;
    }

    public double[] Interpolate(double alpha)
    {
        var frame = new double[cars.Count * 7];
        var i = 0;
        foreach (var car in cars)
        {
            var a = car.Previous;
            var b = car.Current;
            frame[i++] = double.Lerp(a.Pose.X, b.Pose.X, alpha);
            frame[i++] = double.Lerp(a.Pose.Y, b.Pose.Y, alpha);
            frame[i++] = double.Lerp(a.Pose.Z, b.Pose.Z, alpha);
            frame[i++] = double.Lerp(a.Pose.Yaw, b.Pose.Yaw, alpha);
            frame[i++] = double.Lerp(a.Speed, b.Speed, alpha);
            frame[i++] = b.Braking ? 1 : 0;
            frame[i++] = double.Lerp(a.Distance, b.Distance, alpha);
        }
        return frame;
    }
}
