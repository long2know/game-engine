namespace LockNine;

public readonly record struct EntityId(string Zone, string Object);
public readonly record struct Transform(double X, double Y, double Z, double Yaw, double Pitch);
public readonly record struct WorldEvent(int Tick, EntityId Entity, string Kind);

public sealed class World
{
    public const double EyeHeight = 1.65;
    private const double HeadHeight = 1.75;
    private const double CrouchEyeHeight = 1.05;
    private const double CrouchHeadHeight = 1.15;
    internal const double Radius = 0.245;
    private const double MaxStep = 0.18;
    private const double MaxCurb = .12;
    private const double CurbContact = .015;
    private const double JumpSpeed = 3.5;
    private const double Epsilon = 1e-6;
    private readonly DoorState[] doors;
    private Geometry geometry;
    private Transform? lastParking;
    private VehicleDamage lastBikeDamage;
    private RoadTraffic.Snapshot? lastTraffic;
    private long serviceOffset;
    private readonly List<WorldEvent> events = [];
    private double fallSpeed;

    public EntityId PlayerId { get; }
    public SurveyActivity Activity { get; }
    internal BikeProfile Bike { get; set; } = BikeProfile.Vespa;
    public Scooter? Scooter { get; private set; }
    public Horse? Horse { get; }
    public RoadTraffic? Traffic => geometry.Traffic;
    public Transit? Transit => geometry.Transit;
    internal Geometry Streets => geometry;
    public bool Mounted => Horse?.Riding == true || Scooter?.Riding == true || Traffic?.Driving == true || Transit?.Aboard == true;
    public IReadOnlyList<DoorState> Doors => doors;
    public Transform Player { get; private set; }
    public bool Crouched { get; private set; }
    public bool Grounded { get; private set; }
    public double CameraHeight => Transit?.Aboard == true ? 1.55 : Traffic is { Driving: true } car ? car.EyeHeight :
        Scooter?.Riding == true ? Scooter.EyeHeight : Horse?.Riding == true ? Horse.EyeHeight : Crouched ? CrouchEyeHeight : EyeHeight;
    public IReadOnlyList<WorldEvent> Events => events;
    private double BodyHeight => Crouched ? CrouchHeadHeight : HeadHeight;

    public World(Scene scene)
    {
        PlayerId = new(scene.Zone, "operator");
        Activity = new(scene);
        doors = scene.Doors?.Select(d => new DoorState(d)).ToArray() ?? [];
        geometry = new(scene, doors);
        if (scene.Scooter is { } spawn) Scooter = new(this, geometry, spawn);
        if (scene.Horse is { } horse) Horse = new(this, horse);
    }

    internal Geometry SwitchGeometry(Scene scene, Geometry? prepared, int tick)
    {
        if (Mounted || Traffic?.DoorBusy == true) throw new InvalidDataException("Dismount before changing scenery.");
        var traffic = Traffic?.Capture() ?? lastTraffic;
        var next = prepared ?? new Geometry(scene, doors);
        if (prepared != null || traffic != null) next.Traffic?.Reset(traffic);
        var (x, y, z, _, _) = Player;
        // Compare the floor under a jump, not the player's airborne foot height.
        var floor = next.GroundBelow(x, y, z);
        if (!double.IsFinite(floor) || Math.Abs(floor - geometry.GroundBelow(x, y, z)) > Epsilon
            || next.Blocked(x, y, z, BodyHeight))
            throw new InvalidDataException("The player is not in a shared walkable overlap.");
        var parking = Scooter?.Current ?? lastParking;
        var bikeDamage = Scooter?.Damage ?? lastBikeDamage;
        Scooter = scene.Scooter is { } spawn ? new(this, next, spawn, parking) : null;
        if (Scooter is { } bike) bike.Damage = bikeDamage;
        lastParking = parking;
        lastBikeDamage = bikeDamage;
        lastTraffic = next.Traffic == null ? traffic : null;
        if (Transit != null) serviceOffset = Transit.Elapsed - tick;
        var previous = geometry;
        geometry = next;
        Transit?.Reset(this, tick + serviceOffset);
        return previous;
    }

    internal void AddScenery(Placement[] objects) => geometry.AddScenery(objects, Player);

    public void Spawn(Pose pose)
    {
        foreach (var door in doors) door.Reset();
        geometry.Breakage?.Reset();
        Player = new Transform(pose.Eye[0], pose.Eye[1] - EyeHeight, pose.Eye[2], pose.Yaw, pose.Pitch);
        var (x, y, z, _, _) = Player;
        Crouched = geometry.Blocked(x, y, z, HeadHeight) && !geometry.Blocked(x, y, z, CrouchHeadHeight);
        Grounded = geometry.GroundBelow(x, y, z) >= y - Epsilon;
        fallSpeed = 0;
        events.Clear();
        Activity.Reset();
        lastParking = null;
        lastBikeDamage = default;
        lastTraffic = null;
        serviceOffset = 0;
        Scooter?.Reset();
        Horse?.Reset();
        Traffic?.Reset();
        Transit?.Reset(this);
    }

    internal void SetDown(Transform pose) => (Player, Crouched, Grounded, fallSpeed) = (pose, false, true, 0);

    public double[] Fractures() => geometry.Breakage?.Frame() ?? [];

    // Only a committed collision may change a part. Driving previews and
    // attempts to park use the same probes and must be side-effect free.
    internal double Crash(int tick, int id, Transform pose, VehicleContact contact, double vx, double vz)
    {
        var impact = contact.ClosingSpeed(vx, vz);
        if (impact < 3) return 0;
        var retained = 0d;
        if (contact.Part is { } part && geometry.Breakage is { } breakage)
        {
            var absorbed = Math.Min(impact, part.Remaining);
            breakage.Strike(this, tick, part, contact, impact);
            if (part.Broken) retained = 1 - .65 * absorbed / impact;
            impact = absorbed;
        }
        if (id < 0 && Scooter is { } bike)
            bike.Damage = bike.Damage.Strike(tick, pose, contact.X, contact.Z, impact, .8);
        else Traffic?.Strike(id, tick, pose, contact.X, contact.Z, impact, false);
        if (contact.Other >= 0 && Traffic is { } traffic)
            traffic.Strike(contact.Other, tick, traffic.PoseOf(contact.Other), -contact.X, -contact.Z, impact, true);
        else if (contact.Other == -1 && Scooter is { } parked)
            parked.Damage = parked.Damage.Strike(tick, parked.Current, -contact.X, -contact.Z, impact);
        if (retained > 0 && (id < 0 ? Scooter?.Damage.Wrecked : Traffic?.DamageOf(id).Wrecked) == true)
            return 0;
        return retained;
    }

    public double[] VehicleCondition()
    {
        var bike = Scooter?.Damage ?? default;
        var count = (Traffic?.DamageCount ?? 0) + (bike.HitTick > 0 ? 1 : 0);
        var values = new double[2 + VehicleDamage.Stride * count];
        values[0] = Scooter?.Drifting == true ? 1 : 0;
        values[1] = Traffic?.Drifting == true ? 1 : 0;
        var offset = 2;
        if (bike.HitTick > 0)
        {
            bike.Write(values.AsSpan(offset), -1);
            offset += VehicleDamage.Stride;
        }
        Traffic?.WriteDamage(values, offset);
        return values;
    }

    public void Look(double yaw, double pitch) => Player = Player with
    {
        Yaw = Player.Yaw + yaw,
        Pitch = Math.Clamp(Player.Pitch + pitch, -1.42, 1.42),
    };

    public void Emit(int tick, string objectId, string kind) => events.Add(new(tick, new(PlayerId.Zone, objectId), kind));

    internal int FindDoor()
    {
        if (Scooter?.Riding == true) return -1;
        var nearest = double.PositiveInfinity;
        var target = -1;
        for (var i = 0; i < doors.Length; i++)
        {
            if (doors[i].AimDistance(Player, CameraHeight, Radius) is not double distance || distance >= nearest) continue;
            nearest = distance;
            target = i;
        }
        return target;
    }

    internal void StepDoors(int tick, bool use)
    {
        var target = use ? FindDoor() : -1;
        for (var i = 0; i < doors.Length; i++)
        {
            var door = doors[i];
            door.Step(i == target);
            if (i == target) Emit(tick, door.Id, door.Open ? "door-opening" : "door-closing");
        }
    }

    internal void SyncPoses()
    {
        foreach (var door in doors) door.SyncPose();
        Activity.SyncPoses();
        Scooter?.SyncPose();
        Horse?.SyncPose();
        Traffic?.SyncPoses();
    }

    internal void UpdateCrouch(bool held) =>
        Crouched = held || (Crouched && geometry.Blocked(Player.X, Player.Y, Player.Z, HeadHeight));

    public void Move(double dx, double dz, double dt, bool jump = false)
    {
        var (x, y, z, _, _) = Player;
        if (jump && Grounded)
        {
            fallSpeed = -JumpSpeed;
            Grounded = false;
        }
        TryMove(x + dx, z, ref x, ref y, ref z);
        TryMove(x, z + dz, ref x, ref y, ref z);

        fallSpeed += 9.81 * dt;
        var nextY = y - fallSpeed * dt;
        if (nextY > y)
        {
            var height = BodyHeight;
            foreach (var collider in geometry.Nearby(x, z))
            {
                var ceiling = collider.Bottom - height;
                if (ceiling < y - Epsilon || ceiling > nextY || !collider.Overlaps(x, z, Radius))
                    continue;
                nextY = Math.Max(y, ceiling);
                fallSpeed = 0;
            }
        }
        var ground = geometry.GroundBelow(x, y, z);
        // Follow a low sidewalk back down without an airborne tick that drops
        // sprint or prevents a shallow turn back onto the same kerb.
        var stepDown = Grounded && nextY > ground && Player.Y - ground <= MaxCurb + Epsilon && geometry.OnCurb(Player);
        Grounded = fallSpeed >= 0 && (nextY <= ground || stepDown);
        if (Grounded)
        {
            nextY = ground;
            fallSpeed = 0;
        }
        Player = Player with { X = x, Y = nextY, Z = z };
    }

    private void TryMove(double toX, double toZ, ref double x, ref double y, ref double z)
    {
        // Both axes start at the tick's foot height. The X move can graze a rotated
        // step that no longer supports the player after the Z move.
        var raised = Player.Y;
        if (Grounded)
        {
            var limit = raised + MaxStep;
            if (geometry.Terrain is { } terrain)
            {
                var surface = terrain.At(toX, toZ);
                if (surface > limit) return;
                if (surface > raised || (raised - surface <= MaxStep &&
                    Math.Abs(terrain.At(Player.X, Player.Z) - raised) <= Epsilon))
                    raised = surface;
            }
            foreach (var collider in geometry.Nearby(toX, toZ))
            {
                if (collider.Step && collider.Top <= limit && collider.SupportsFeet(toX, toZ))
                    raised = Math.Max(raised, collider.Top);
            }
        }
        if (!geometry.Blocked(toX, raised, toZ, BodyHeight) && Scooter?.BlocksWalk(toX, raised, toZ, BodyHeight, Radius) != true
            && Horse?.BlocksWalk(toX, raised, toZ, BodyHeight) != true && Traffic?.BlocksWalk(toX, raised, toZ, Player) != true)
            (x, y, z) = (toX, raised, toZ);
    }

    private static int Cell(double coordinate) => (int)Math.Floor(coordinate / 24);

    internal sealed class Geometry
    {
        private readonly Dictionary<(int, int), List<Collider>> cells = [];
        private readonly List<Collider> unindexed = [];
        private readonly double walkPadding;
        private readonly double indexPadding;
        private readonly bool boundToTerrain;
        public HeightField? Terrain { get; }
        public Breakage? Breakage { get; }
        public RoadTraffic? Traffic { get; }
        public Transit? Transit { get; }

        public Geometry(Scene scene, DoorState[] doors)
        {
            Terrain = scene.Terrain;
            if (scene.Transit != null) Transit = new(scene.Transit, Terrain);
            if (scene.Traffic is { Length: > 0 } || scene.Parking is { Length: > 0 })
                Traffic = new(scene.Traffic ?? [], Terrain ?? throw new InvalidDataException("Traffic requires street terrain."),
                    scene.Parking ?? [], Transit);
            boundToTerrain = scene.Horse != null;
            walkPadding = scene.Horse != null ? Horse.Radius : scene.Scooter == null ? Radius : Scooter.Radius;
            indexPadding = scene.Parking == null && scene.Traffic == null ? walkPadding : TrafficCar.MaxWidth / 2;
            if (scene.Breakables is { Length: > 0 } plans) Breakage = new(plans);
            foreach (var box in scene.Objects)
                if (box.Solid) Index(new Collider(box, part: Breakage?.Find(box.Id)));
            foreach (var door in doors) Index(new Collider(door.Barrier, door));
        }

        // The road and its vehicles are already live. Index only the incoming
        // static layer; do not respawn or resample any moving body.
        public void AddScenery(Placement[] objects, Transform player)
        {
            var additions = new List<Collider>(objects.Length);
            foreach (var box in objects)
            {
                if (!box.Solid) continue;
                var collider = new Collider(box);
                if (collider.Overlaps(player.X, player.Z, walkPadding + Scooter.Axle))
                    throw new InvalidDataException("Scenery would intersect the active walk.");
                additions.Add(collider);
            }
            foreach (var collider in additions) Index(collider);
        }

        private void Index(Collider collider)
        {
            var (x0, z0, x1, z1) = collider.Coverage(indexPadding);
            // A very large support slab should not allocate a grid across an entire world.
            if (x0 == int.MinValue || x1 == int.MaxValue || z0 == int.MinValue || z1 == int.MaxValue ||
                (x1 - (double)x0 + 1) * (z1 - (double)z0 + 1) > 4096)
            {
                unindexed.Add(collider);
                foreach (var cell in cells.Values) cell.Add(collider);
                return;
            }
            for (var x = x0; x <= x1; x++)
                for (var z = z0; z <= z1; z++)
                {
                    if (!cells.TryGetValue((x, z), out var bucket))
                        cells[(x, z)] = bucket = [.. unindexed];
                    bucket.Add(collider);
                }
        }

        public List<Collider> Nearby(double x, double z) => cells.GetValueOrDefault((Cell(x), Cell(z))) ?? unindexed;

        public bool OnCurb(Transform foot)
        {
            foreach (var collider in Nearby(foot.X, foot.Z))
                if (collider.Curb && Math.Abs(collider.Top - foot.Y) <= Epsilon && collider.SupportsFeet(foot.X, foot.Z))
                    return true;
            return false;
        }

        public double GroundBelow(double x, double y, double z)
        {
            var ground = Terrain?.At(x, z) ?? double.NegativeInfinity;
            foreach (var collider in Nearby(x, z))
            {
                // A drop before the rear of the foot clears a ledge embeds the
                // player in the same solid that blocks the next horizontal move.
                if (collider.Top <= y + Epsilon && collider.SupportsFeet(x, z))
                    ground = Math.Max(ground, collider.Top);
            }
            return ground;
        }

        public bool TryRoad(double x, double y, double z, double tolerance, out double ground, double radius = Radius,
            double height = HeadHeight)
        {
            // The body may straddle the edge, but only a tyre on the paving
            // gains height. Keep the usual grade limit everywhere else.
            ground = Terrain?.At(x, z) ?? double.NegativeInfinity;
            var sidewalk = double.NegativeInfinity;
            var leaving = false;
            foreach (var collider in Nearby(x, z))
            {
                if (collider.Curb)
                {
                    if (collider.Overlaps(x, z, CurbContact)) sidewalk = Math.Max(sidewalk, collider.Top);
                    else if (Math.Abs(collider.Top - y) <= Epsilon && collider.Overlaps(x, z, radius)) leaving = true;
                }
                else if (!collider.Step && collider.Top <= y + tolerance + Epsilon && collider.Overlaps(x, z, 0))
                    ground = Math.Max(ground, collider.Top);
            }
            var onCurb = sidewalk > ground && sidewalk <= ground + MaxCurb + Epsilon;
            if (onCurb) ground = sidewalk;
            if (onCurb || leaving && y > ground) tolerance = Math.Max(tolerance, MaxCurb + Epsilon);
            return Math.Abs(ground - y) <= tolerance && !Blocked(x, ground, z, height, radius);
        }

        public bool WheelProbe(double x, double y, double z, double tolerance, double radius,
            out double ground, out VehicleContact contact)
        {
            contact = default;
            if (TryRoad(x, y, z, tolerance, out ground, radius)) return true;
            foreach (var wall in Nearby(x, z))
            {
                if (wall.Curb || wall.Step || wall.Top <= y + Epsilon || wall.Bottom >= y + HeadHeight ||
                    !wall.Overlaps(x, z, radius)) continue;
                var candidate = wall.Contact(x, z);
                if (candidate.Part == null) { contact = candidate; break; }
                if (contact.Part == null || string.CompareOrdinal(candidate.Part.Id, contact.Part.Id) < 0)
                    contact = candidate;
            }
            return false;
        }

        public bool Blocked(double x, double y, double z, double height, double radius = Radius)
        {
            if (Terrain != null && (Terrain.At(x, z) > y + Epsilon || boundToTerrain && !Terrain.Contains(x, z, radius))) return true;
            foreach (var collider in Nearby(x, z))
            {
                if (collider.Top > y + Epsilon && collider.Bottom < y + height - Epsilon
                    && collider.Overlaps(x, z, collider.Curb && collider.Top <= y + MaxCurb + Epsilon ? CurbContact : radius))
                    return true;
            }
            return false;
        }
    }

    internal sealed class Collider(Placement box, DoorState? door = null, Breakage.Part? part = null)
    {
        private readonly double cosine = Math.Cos(box.Yaw);
        private readonly double sine = Math.Sin(box.Yaw);

        public bool Step => box.Step;
        public bool Curb => box.Curb;
        public double Bottom => box.At[1] - box.Size[1] / 2;
        public double Top => box.At[1] + box.Size[1] / 2;

        // A small contact patch spans paving joints, not the whole body radius.
        public bool SupportsFeet(double x, double z) => Overlaps(x, z, Curb ? CurbContact : Radius);

        public VehicleContact Contact(double x, double z)
        {
            var dx = x - box.At[0];
            var dz = z - box.At[2];
            var u = dx * cosine - dz * sine;
            var v = dx * sine + dz * cosine;
            var a = Math.Clamp(u, -box.Size[0] / 2, box.Size[0] / 2) - u;
            var b = Math.Clamp(v, -box.Size[2] / 2, box.Size[2] / 2) - v;
            var length = double.Hypot(a, b);
            return length < Epsilon ? default : new((a * cosine + b * sine) / length, (b * cosine - a * sine) / length, Part: part);
        }

        public (int, int, int, int) Coverage(double padding)
        {
            // Include the widest body so each trial needs just its own cell.
            var dx = (Math.Abs(cosine) * box.Size[0] + Math.Abs(sine) * box.Size[2]) / 2 + padding + Epsilon;
            var dz = (Math.Abs(sine) * box.Size[0] + Math.Abs(cosine) * box.Size[2]) / 2 + padding + Epsilon;
            return (Cell(box.At[0] - dx), Cell(box.At[2] - dz), Cell(box.At[0] + dx), Cell(box.At[2] + dz));
        }

        public bool Overlaps(double x, double z, double radius)
        {
            if (door is { Blocking: false } || part is { Broken: true }) return false;
            var dx = x - box.At[0];
            var dz = z - box.At[2];
            var edgeX = Math.Max(0, Math.Abs(dx * cosine - dz * sine) - box.Size[0] / 2);
            var edgeZ = Math.Max(0, Math.Abs(dx * sine + dz * cosine) - box.Size[2] / 2);
            return edgeX * edgeX + edgeZ * edgeZ <= radius * radius;
        }
    }
}
