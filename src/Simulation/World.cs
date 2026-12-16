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
    private const double JumpSpeed = 3.5;
    private const double Epsilon = 1e-6;
    private readonly DoorState[] doors;
    private Geometry geometry;
    private Transform? lastParking;
    private RoadTraffic.Snapshot? lastTraffic;
    private readonly List<WorldEvent> events = [];
    private double fallSpeed;

    public EntityId PlayerId { get; }
    public SurveyActivity Activity { get; }
    internal BikeProfile Bike { get; set; } = BikeProfile.Vespa;
    public Scooter? Scooter { get; private set; }
    public RoadTraffic? Traffic => geometry.Traffic;
    public IReadOnlyList<DoorState> Doors => doors;
    public Transform Player { get; private set; }
    public bool Crouched { get; private set; }
    public bool Grounded { get; private set; }
    public double CameraHeight => Scooter?.Riding == true ? Scooter.EyeHeight : Crouched ? CrouchEyeHeight : EyeHeight;
    public IReadOnlyList<WorldEvent> Events => events;
    private double BodyHeight => Crouched ? CrouchHeadHeight : HeadHeight;

    public World(Scene scene)
    {
        PlayerId = new(scene.Zone, "operator");
        Activity = new(scene);
        doors = scene.Doors?.Select(d => new DoorState(d)).ToArray() ?? [];
        geometry = new(scene, doors);
        if (scene.Scooter is { } spawn) Scooter = new(this, geometry, spawn);
    }

    internal Geometry SwitchGeometry(Scene scene, Geometry? prepared)
    {
        if (Scooter?.Riding == true) throw new InvalidDataException("Dismount before changing scenery.");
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
        Scooter = scene.Scooter is { } spawn ? new(this, next, spawn, parking) : null;
        lastParking = parking;
        lastTraffic = next.Traffic == null ? traffic : null;
        var previous = geometry;
        geometry = next;
        return previous;
    }

    internal void AddScenery(Placement[] objects) => geometry.AddScenery(objects, Player);

    public void Spawn(Pose pose)
    {
        foreach (var door in doors) door.Reset();
        Player = new Transform(pose.Eye[0], pose.Eye[1] - EyeHeight, pose.Eye[2], pose.Yaw, pose.Pitch);
        var (x, y, z, _, _) = Player;
        Crouched = geometry.Blocked(x, y, z, HeadHeight) && !geometry.Blocked(x, y, z, CrouchHeadHeight);
        Grounded = geometry.GroundBelow(x, y, z) >= y - Epsilon;
        fallSpeed = 0;
        events.Clear();
        Activity.Reset();
        lastParking = null;
        lastTraffic = null;
        Scooter?.Reset();
        Traffic?.Reset();
    }

    internal void SetDown(Transform pose) => (Player, Crouched, Grounded, fallSpeed) = (pose, false, true, 0);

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
        Grounded = fallSpeed >= 0 && nextY <= ground;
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
                if (collider.Step && collider.Top <= limit && collider.Overlaps(toX, toZ, Radius))
                    raised = Math.Max(raised, collider.Top);
            }
        }
        if (!geometry.Blocked(toX, raised, toZ, BodyHeight) && Scooter?.BlocksWalk(toX, raised, toZ, BodyHeight, Radius) != true
            && Traffic?.BlocksWalk(toX, raised, toZ, Player) != true)
            (x, y, z) = (toX, raised, toZ);
    }

    private static int Cell(double coordinate) => (int)Math.Floor(coordinate / 24);

    internal sealed class Geometry
    {
        private readonly Dictionary<(int, int), List<Collider>> cells = [];
        private readonly List<Collider> unindexed = [];
        private readonly double padding;
        public HeightField? Terrain { get; }
        public RoadTraffic? Traffic { get; }

        public Geometry(Scene scene, DoorState[] doors)
        {
            Terrain = scene.Terrain;
            if (scene.Traffic is { Length: > 0 } lanes)
                Traffic = new(lanes, Terrain ?? throw new InvalidDataException("Traffic requires street terrain."), null);
            padding = scene.Scooter == null ? Radius : Scooter.Radius;
            foreach (var box in scene.Objects)
                if (box.Solid) Index(new Collider(box));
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
                if (collider.Overlaps(player.X, player.Z, padding + Scooter.Axle))
                    throw new InvalidDataException("Scenery would intersect the active walk.");
                additions.Add(collider);
            }
            foreach (var collider in additions) Index(collider);
        }

        private void Index(Collider collider)
        {
            var (x0, z0, x1, z1) = collider.Coverage(padding);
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

        public double GroundBelow(double x, double y, double z, bool road = false)
        {
            var ground = Terrain?.At(x, z) ?? double.NegativeInfinity;
            foreach (var collider in Nearby(x, z))
            {
                // A drop before the rear of the foot clears a ledge embeds the
                // player in the same solid that blocks the next horizontal move.
                if (collider.Top <= y + Epsilon && (!road || !collider.Step) && collider.Overlaps(x, z, road ? 0 : Radius))
                    ground = Math.Max(ground, collider.Top);
            }
            return ground;
        }

        public bool TryRoad(double x, double y, double z, double tolerance, out double ground, double radius = Radius)
        {
            // A tire needs support under its contact point. Steps are obstacles, never road.
            ground = GroundBelow(x, y + tolerance, z, road: true);
            return Math.Abs(ground - y) <= tolerance && !Blocked(x, ground, z, HeadHeight, radius);
        }

        public bool Blocked(double x, double y, double z, double height, double radius = Radius)
        {
            if (Terrain != null && Terrain.At(x, z) > y + Epsilon) return true;
            foreach (var collider in Nearby(x, z))
            {
                if (collider.Top > y + Epsilon && collider.Bottom < y + height - Epsilon
                    && collider.Overlaps(x, z, radius))
                    return true;
            }
            return false;
        }
    }

    internal sealed class Collider(Placement box, DoorState? door = null)
    {
        private readonly double cosine = Math.Cos(box.Yaw);
        private readonly double sine = Math.Sin(box.Yaw);

        public bool Step => box.Step;
        public double Bottom => box.At[1] - box.Size[1] / 2;
        public double Top => box.At[1] + box.Size[1] / 2;

        public (int, int, int, int) Coverage(double padding)
        {
            // Include the widest body so each trial needs just its own cell.
            var dx = (Math.Abs(cosine) * box.Size[0] + Math.Abs(sine) * box.Size[2]) / 2 + padding + Epsilon;
            var dz = (Math.Abs(sine) * box.Size[0] + Math.Abs(cosine) * box.Size[2]) / 2 + padding + Epsilon;
            return (Cell(box.At[0] - dx), Cell(box.At[2] - dz), Cell(box.At[0] + dx), Cell(box.At[2] + dz));
        }

        public bool Overlaps(double x, double z, double radius)
        {
            if (door is { Blocking: false }) return false;
            var dx = x - box.At[0];
            var dz = z - box.At[2];
            var edgeX = Math.Max(0, Math.Abs(dx * cosine - dz * sine) - box.Size[0] / 2);
            var edgeZ = Math.Max(0, Math.Abs(dx * sine + dz * cosine) - box.Size[2] / 2);
            return edgeX * edgeX + edgeZ * edgeZ <= radius * radius;
        }
    }
}
