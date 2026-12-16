namespace LockNine;

public sealed record TransitStop(string Id, double[] At, double Yaw, int[] Links, bool Platform, double? ArrivalYaw = null);
public sealed record TransitLine(string Kind, int[] Stops, double[][] Path, double[] Calls, int[][] Runs,
    int? Turnaround = null);
public sealed record TransitPlan(int Start, TransitStop[] Stops, TransitLine[] Lines)
{
    internal void Validate(HeightField? terrain)
    {
        if (Start is < 0 or >= 86400 || Stops is not { Length: > 0 } || Lines is not { Length: > 0 } ||
            Stops.Any(s => s == null || string.IsNullOrWhiteSpace(s.Id) || s.At is not { Length: 3 } ||
                !s.At.All(double.IsFinite) || !double.IsFinite(s.Yaw) || !double.IsFinite(s.ArrivalYaw ?? 0) || s.Links == null ||
                s.Links.Any(i => i < 0 || i >= Stops.Length)) || Stops.DistinctBy(s => s.Id).Count() != Stops.Length)
            throw new InvalidDataException("Invalid transit stops.");
        foreach (var line in Lines)
        {
            if (line == null || line.Kind is not ("bus" or "metro" or "express") ||
                line.Stops is not { Length: >= 2 } || line.Stops.Any(i => i < 0 || i >= Stops.Length ||
                    Stops[i].Platform != (line.Kind != "bus")) ||
                line.Path is not { Length: >= 2 } || line.Path.Any(p => p is not { Length: 2 } || !p.All(double.IsFinite) ||
                    line.Kind == "bus" && (terrain == null || !double.IsFinite(terrain.At(p[0], p[1])))) ||
                line.Calls == null || line.Calls.Length != line.Stops.Length || line.Calls[0] != 0 ||
                line.Calls.Zip(line.Calls.Skip(1)).Any(p => !(p.Second > p.First)) ||
                line.Turnaround is int via && (via < 1 || via >= line.Stops.Length - 1) ||
                line.Kind != "bus" && line.Path.Any(p => p[0] != line.Path[0][0]) ||
                line.Runs is not { Length: > 0 } || line.Runs.Any(r => r == null || r.Length != line.Stops.Length ||
                    r[0] < -86400 || r[^1] > 259200 || r.Zip(r.Skip(1)).Any(p => (long)p.Second - p.First <= 16)))
                throw new InvalidDataException("Invalid transit line or schedule.");
            var track = new Transit.Track(line);
            if (Math.Abs(track.Length - line.Calls[^1]) > .01)
                throw new InvalidDataException("The last stop is not at the end of the track.");
            for (var i = 0; i < line.Stops.Length; i++)
            {
                var stop = Stops[line.Stops[i]].At;
                var (x, z) = track.Point(line.Calls[i]);
                if (double.Hypot(x - stop[0], z - stop[2]) > 7)
                    throw new InvalidDataException("A stop is out of reach of its track.");
            }
        }
        for (var i = 0; i < Stops.Length; i++)
        {
            var choices = Stops[i].Links.Length + Lines.Sum(line => line.Stops[..^1].Count(s => s == i));
            if (choices is < 1 or > 3) throw new InvalidDataException("Invalid number of transit connections.");
        }
    }
}

// The clock is a replayable service day, not the browser's wall clock. GTFS
// times past 24:00 remain ordered relative to the preceding evening.
public sealed class Transit
{
    internal sealed class Track
    {
        private readonly double[][] points;
        private readonly double[] distances;
        internal double Length => distances[^1];

        internal Track(TransitLine line)
        {
            points = line.Path;
            distances = new double[points.Length];
            for (var i = 1; i < points.Length; i++)
            {
                var a = points[i - 1];
                var b = points[i];
                var length = double.Hypot(b[0] - a[0], b[1] - a[1]);
                if (!double.IsFinite(length) || length < .001) throw new InvalidDataException("Invalid track segment.");
                distances[i] = distances[i - 1] + length;
            }
        }

        internal (double X, double Z) Point(double d)
        {
            var index = Array.BinarySearch(distances, d);
            var i = Math.Clamp(index < 0 ? ~index : index, 1, distances.Length - 1);
            var t = Math.Clamp((d - distances[i - 1]) / (distances[i] - distances[i - 1]), 0, 1);
            var a = points[i - 1];
            var b = points[i];
            return (double.Lerp(a[0], b[0], t), double.Lerp(a[1], b[1], t));
        }
    }

    private const int Hz = GameSession.TickRate;
    private readonly TransitPlan plan;
    private readonly Track[] tracks;
    private readonly HeightField? terrain;
    private readonly record struct Departure(int Line, int Trip, int Call, bool Ready = false);
    internal readonly record struct Vehicle(int Line, int Trip, int Call, Transform Pose,
        double Door, double Metres, double Speed, bool Bus)
    {
        internal double Separation(double x, double z, double radius, double axleX = 0, double axleZ = 0)
        {
            var (s, c) = Math.SinCos(Pose.Yaw);
            var dx = x - Pose.X;
            var dz = z - Pose.Z;
            return Math.Max(Math.Abs(dx * c + dz * s) - Math.Abs(axleX * c + axleZ * s) - 1.25,
                Math.Abs(dx * s - dz * c) - Math.Abs(axleX * s - axleZ * c) - 6) - radius;
        }

        internal bool SharesBay(Vehicle other)
        {
            if (!other.Bus || Math.Abs(Pose.X - other.Pose.X) > 13 || Math.Abs(Pose.Z - other.Pose.Z) > 13)
                return false;
            var (s, c) = Math.SinCos(other.Pose.Yaw);
            return Separation(other.Pose.X, other.Pose.Z, 1.25, 4.75 * s, -4.75 * c) < 0;
        }
    }
    private readonly List<Departure> choices = [];
    private readonly List<Vehicle> vehicles = [];
    private readonly Dictionary<(int Line, int Trip), Vehicle> yielding = [];
    private Departure? rider;
    private Vehicle cabin;
    private long clock;
    private int nearby = -1;
    private bool requested;
    private bool withinReach;
    private int blockedUntil;
    internal bool Jumped { get; private set; }
    internal IReadOnlyList<Vehicle> Vehicles => vehicles;
    public double Seconds => (double)clock / Hz;
    public bool Aboard => rider.HasValue;
    public bool OnPlatform => nearby >= 0 && plan.Stops[nearby].Platform;

    internal Transit(TransitPlan plan, HeightField? terrain)
    {
        this.plan = plan;
        this.terrain = terrain;
        tracks = plan.Lines.Select(l => new Track(l)).ToArray();
    }

    internal void Reset(World world, long elapsed = 0)
    {
        rider = null;
        requested = Jumped = false;
        blockedUntil = 0;
        yielding.Clear();
        clock = (long)plan.Start * Hz + elapsed;
        Refresh(world);
    }

    internal long Elapsed => clock - (long)plan.Start * Hz;
    private static double Arrival(TransitLine line, int trip, int call)
    {
        // Intermediate GTFS arrival and departure coincide. Reserve a gameplay
        // door window before departure; the final timestamp is the arrival.
        var dwell = call == line.Stops.Length - 1 ? 0 : line.Kind == "express" ? 60 : 16;
        return line.Runs[trip][call] - dwell;
    }

    private Transform RoadPose(Track track, double metres)
    {
        var (x, z) = track.Point(metres);
        var a = track.Point(metres - 3);
        var b = track.Point(metres + 3);
        var front = terrain!.At(b.X, b.Z);
        var back = terrain.At(a.X, a.Z);
        return new(x, (front + back) * .5, z, Math.Atan2(b.X - a.X, a.Z - b.Z),
            Math.Atan2(front - back, double.Hypot(b.X - a.X, b.Z - a.Z)));
    }

    private Vehicle Sample(int index, int trip, double now)
    {
        var line = plan.Lines[index];
        var times = line.Runs[trip];
        var call = 0;
        while (call < times.Length - 1 && now >= times[call]) call++;
        var arrive = Arrival(line, trip, call);
        var leave = times[call] + (call == times.Length - 1 ? 12 : 0);
        var door = Math.Clamp(Math.Min(now - arrive, leave - now), 0, 1);
        var metres = line.Calls[call];
        double speed = 0;
        if (now < arrive && call > 0)
        {
            var duration = arrive - times[call - 1];
            var remaining = arrive - now;
            var elapsed = duration - remaining;
            var ramp = Math.Min(duration * .32, line.Kind == "express" ? 70 : 10);
            var cruise = (metres - line.Calls[call - 1]) / (duration - ramp);
            speed = cruise * Math.Min(1, Math.Min(elapsed, remaining) / ramp);
            metres = remaining < ramp ? metres - .5 * speed * remaining :
                line.Calls[call - 1] + (elapsed < ramp ? .5 * speed * elapsed : cruise * (elapsed - .5 * ramp));
        }
        var track = tracks[index];
        if (line.Kind == "bus") return new(index, trip, call, RoadPose(track, metres), door, metres, speed, true);
        var (x, z) = track.Point(metres);
        var y = plan.Stops[line.Stops[0]].At[1] - (line.Kind == "metro" ? 1.05 : .8);
        if (call == 0 && now < arrive || call == times.Length - 1 && now > leave)
        {
            var t = call == 0 ? arrive - now : now - leave;
            var direction = Math.Sign(line.Path[0][1] - line.Path[^1][1]);
            var run = .45 * t * t * (call == 0 ? -1 : 1);
            z -= direction * run;
            speed = .9 * t;
            metres += run;
        }
        return new(index, trip, call, new(x, y, z, 0, 0), door, metres, speed, false);
    }

    private Vehicle Yield(World world, Vehicle bus)
    {
        // An obstructed scheduled bus can wait for a crossing, not move through
        // the player. Recover the lost distance gradually once the road clears.
        var key = (bus.Line, bus.Trip);
        var p = world.Player;
        var held = yielding.TryGetValue(key, out var previous);
        if (!held && (Math.Abs(bus.Pose.X - p.X) > 14 || Math.Abs(bus.Pose.Z - p.Z) > 14)) return bus;
        var radius = world.Traffic?.Driving == true ? 2.4 : world.Mounted ? 1.1 : World.Radius;
        bool Occupied(Vehicle v) => Math.Abs(p.Y - v.Pose.Y) < 3.3 && v.Separation(p.X, p.Z, radius) < .26;
        if (held)
        {
            var speed = Math.Min(Math.Max(bus.Speed * 1.5, 4), previous.Speed + 2.5 / Hz);
            var d = previous.Metres + speed / Hz;
            if (d < bus.Metres)
            {
                var candidate = bus with { Metres = d, Speed = speed, Door = 0, Pose = RoadPose(tracks[bus.Line], d) };
                return yielding[key] = Occupied(candidate) ? previous with { Speed = 0 } : candidate;
            }
            yielding.Remove(key);
        }
        if (bus.Speed > 0 && Occupied(bus))
            return yielding[key] = bus with { Speed = 0 };
        return bus;
    }

    private void AddBus(Vehicle bus)
    {
        // A pair of services can be timetabled at the same second. Render one
        // at the shared bay, prioritizing the player and boarding services.
        for (var i = 0; i < vehicles.Count; i++)
        {
            var other = vehicles[i];
            if (!bus.SharesBay(other)) continue;
            if ((!Aboard || i > 0) && bus.Door > other.Door) vehicles[i] = bus;
            return;
        }
        vehicles.Add(bus);
    }

    private void Refresh(World world)
    {
        var p = world.Player;
        nearby = -1;
        withinReach = false;
        choices.Clear();
        vehicles.Clear();
        if (rider != null) vehicles.Add(cabin);
        else if (!world.Mounted && world.Traffic is not { InCar: true } and not { Playing: true })
        {
            var best = double.PositiveInfinity;
            for (var i = 0; i < plan.Stops.Length; i++)
            {
                var stop = plan.Stops[i];
                var dx = p.X - stop.At[0];
                var dz = p.Z - stop.At[2];
                var distance = dx * dx + dz * dz;
                if (distance >= best || distance > (stop.Platform ? 760 : 20) ||
                    Math.Abs(p.Y - stop.At[1]) > (stop.Platform ? 3.6 : 1)) continue;
                nearby = i;
                best = distance;
            }
            withinReach = best <= 22 && world.Grounded && !world.Crouched;
            if (withinReach && !plan.Stops[nearby].Platform)
            {
                var stop = plan.Stops[nearby];
                var (s, c) = Math.SinCos(stop.Yaw);
                withinReach = (p.X - stop.At[0]) * s - (p.Z - stop.At[2]) * c < 1.9;
            }
        }
        var now = Seconds;
        Vehicle? train = null;
        for (var i = 0; i < plan.Lines.Length; i++)
        {
            var line = plan.Lines[i];
            var bus = line.Kind == "bus";
            if (bus && !OnPlatform && (!Aboard || cabin.Bus) || OnPlatform && Math.Abs(line.Path[0][0] - p.X) < 32)
            {
                for (var j = 0; j < line.Runs.Length; j++)
                {
                    var times = line.Runs[j];
                    if (now < Arrival(line, j, 0) - (bus ? 0 : 22) || now >= times[^1] + (bus ? 6 : 34) ||
                        rider is { } r && r.Line == i && r.Trip == j) continue;
                    var vehicle = Sample(i, j, now);
                    if (bus && !Aboard) vehicle = Yield(world, vehicle);
                    if (Math.Abs(vehicle.Pose.X - p.X) > 215 || Math.Abs(vehicle.Pose.Z - p.Z) > 215) continue;
                    if (bus) AddBus(vehicle);
                    else if (train == null || Math.Abs(vehicle.Pose.Z - p.Z) < Math.Abs(train.Value.Pose.Z - p.Z)) train = vehicle;
                }
            }
            if (nearby < 0) continue;
            for (var call = 0; call < line.Stops.Length - 1; call++)
            {
                if (line.Stops[call] != nearby) continue;
                var trip = -1;
                for (var j = 0; j < line.Runs.Length; j++)
                {
                    var t = line.Runs[j][call];
                    if (t > now + .5 && (trip < 0 || t < line.Runs[trip][call])) trip = j;
                }
                var ready = trip >= 0 && now >= Arrival(line, trip, call) + .5 && !yielding.ContainsKey((i, trip));
                choices.Add(new(i, trip, call, ready));
                if (!bus && ready) train = Sample(i, trip, now);
            }
        }
        if (train != null) vehicles.Add(train.Value);
        if (nearby >= 0)
            foreach (var link in plan.Stops[nearby].Links) choices.Add(new(-1, -1, link));
    }

    private void Seek(double seconds)
    {
        yielding.Clear();
        clock = (long)Math.Round(seconds * Hz);
        Jumped = true;
    }

    private bool Land(World world, int tick, int index)
    {
        var stop = plan.Stops[index];
        var at = stop.At;
        // Search the immediate landing if a bike or car has occupied the stop.
        for (var i = 0; i < 9; i++)
        {
            var d = (i % 2 == 0 ? 1 : -1) * ((i + 1) / 2) * .67;
            var x = at[0] + d * Math.Cos(stop.Yaw);
            var z = at[2] + d * Math.Sin(stop.Yaw);
            var y = world.Streets.GroundBelow(x, at[1] + .5, z);
            if (Math.Abs(y - at[1]) > .5 || world.Streets.Blocked(x, y, z, 1.75) ||
                world.Traffic?.BlocksWalk(x, y, z) == true || world.Scooter?.BlocksWalk(x, y, z, 1.75, World.Radius) == true)
                continue;
            world.SetDown(new(x, y, z, Aboard ? stop.ArrivalYaw ?? stop.Yaw : stop.Yaw, -.08));
            world.Emit(tick, stop.Id, Aboard ? "alight" : "transfer");
            rider = null;
            requested = false;
            blockedUntil = 0;
            Jumped = true;
            return true;
        }
        if (blockedUntil <= tick) world.Emit(tick, stop.Id, "landing-blocked");
        blockedUntil = tick + 90;
        return false;
    }

    private void Board(World world, int tick, Departure d)
    {
        if (d.Line < 0) { Land(world, tick, d.Call); return; }
        var line = plan.Lines[d.Line];
        if (d.Trip < 0) { Seek(plan.Start); return; }
        var arrival = Arrival(line, d.Trip, d.Call);
        if (!d.Ready)
        {
            Seek(Math.Max(Seconds, arrival + 1));
            var stop = plan.Stops[nearby];
            if (stop.Platform) world.SetDown(world.Player with { Yaw = stop.Yaw, Pitch = -.065 });
            world.Emit(tick, plan.Stops[nearby].Id, "wait");
            return;
        }
        var departs = line.Runs[d.Trip][d.Call];
        Seek(Math.Max(Seconds, departs - 3));
        cabin = Sample(d.Line, d.Trip, Seconds);
        rider = d;
        world.Emit(tick, plan.Stops[nearby].Id, "board");
        var reverse = !cabin.Bus && line.Path[0][1] < line.Path[^1][1];
        Seat(world, cabin.Pose.Yaw + (reverse ? Math.PI - .99 : .99), -.09);
    }

    private void Seat(World world, double yaw, double pitch)
    {
        var p = cabin.Pose;
        var (s, c) = Math.SinCos(p.Yaw);
        var floor = cabin.Bus ? .34 : plan.Lines[cabin.Line].Kind == "metro" ? 1.05 : .8;
        world.SetDown(new(p.X - 1.6 * s, p.Y + floor - 1.6 * Math.Sin(p.Pitch), p.Z + 1.6 * c, yaw, pitch));
    }

    private void Ride(World world, int tick, int action)
    {
        var line = plan.Lines[cabin.Line];
        var last = line.Stops.Length - 1;
        if (action == 0)
        {
            if (cabin.Door >= .5 && Land(world, tick, line.Stops[cabin.Call])) return;
            requested = !requested;
        }
        if (action is 1 or 2)
        {
            var next = Math.Min(last, cabin.Call + (cabin.Door > 0 ? 1 : 0));
            if (action == 2)
            {
                next = line.Turnaround is int via && next <= via ? via : last;
                requested = true;
            }
            var target = Arrival(line, cabin.Trip, next);
            if (target > Seconds) Seek(Math.Max(Seconds, target - 4));
        }
        var previous = cabin.Pose;
        cabin = Sample(cabin.Line, cabin.Trip, Seconds);
        if ((requested || cabin.Call == last) && Seconds >= Arrival(line, cabin.Trip, cabin.Call) + 1)
        {
            if (Land(world, tick, line.Stops[cabin.Call])) return;
            if (cabin.Call == last) Seek(line.Runs[cabin.Trip][last] + 1);
        }
        var delta = Math.IEEERemainder(cabin.Pose.Yaw - previous.Yaw, Math.Tau);
        Seat(world, world.Player.Yaw + delta, world.Player.Pitch);
    }

    internal bool Step(World world, int tick, Buttons buttons)
    {
        Jumped = false;
        clock += Aboard && cabin.Speed > 0 && buttons.HasFlag(Buttons.Sprint) ? 6 : 1;
        var action = buttons.HasFlag(Buttons.Transit) ? 0 : buttons.HasFlag(Buttons.Connect) ? 1 :
            buttons.HasFlag(Buttons.Onward) ? 2 : -1;
        var seated = Aboard;
        if (seated) Ride(world, tick, action);
        else if (action >= 0 && action < choices.Count && world.Grounded && !world.Crouched &&
            (choices[action].Line < 0 || withinReach))
            Board(world, tick, choices[action]);
        if (tick >= blockedUntil) blockedUntil = 0;
        return seated || Aboard || Jumped;
    }

    internal void Finish(World world) => Refresh(world);

    public double[] Frame()
    {
        // Departure records (line, trip, call, door availability) precede the visible coaches.
        var values = new double[7 + choices.Count * 4 + vehicles.Count * 11];
        values[0] = Seconds;
        values[1] = nearby;
        values[2] = Aboard ? 1 : 0;
        values[3] = requested ? 1 : 0;
        values[4] = choices.Count;
        values[5] = withinReach ? 1 : 0;
        values[6] = blockedUntil > 0 ? 1 : 0;
        var k = 7;
        foreach (var d in choices)
        {
            values[k++] = d.Line;
            values[k++] = d.Trip;
            values[k++] = d.Call;
            values[k++] = d.Ready ? 1 : 0;
        }
        foreach (var v in vehicles)
        {
            values[k++] = v.Line;
            values[k++] = v.Trip;
            values[k++] = v.Call;
            values[k++] = v.Pose.X;
            values[k++] = v.Pose.Y;
            values[k++] = v.Pose.Z;
            values[k++] = v.Pose.Yaw;
            values[k++] = v.Pose.Pitch;
            values[k++] = v.Door;
            values[k++] = v.Metres;
            values[k++] = v.Speed;
        }
        return values;
    }
}
