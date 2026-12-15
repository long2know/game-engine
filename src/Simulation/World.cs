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
    private const double Radius = 0.245;
    private const double MaxStep = 0.18;
    private const double JumpSpeed = 3.5;
    private const double Epsilon = 1e-6;
    private readonly DoorState[] doors;
    private Geometry geometry;
    private readonly List<WorldEvent> events = [];
    private double fallSpeed;

    public EntityId PlayerId { get; }
    public SurveyActivity Activity { get; }
    public IReadOnlyList<DoorState> Doors => doors;
    public Transform Player { get; private set; }
    public bool Crouched { get; private set; }
    public bool Grounded { get; private set; }
    public double CameraHeight => Crouched ? CrouchEyeHeight : EyeHeight;
    public IReadOnlyList<WorldEvent> Events => events;
    private double BodyHeight => Crouched ? CrouchHeadHeight : HeadHeight;

    public World(Scene scene)
    {
        PlayerId = new(scene.Zone, "operator");
        Activity = new(scene);
        doors = scene.Doors?.Select(d => new DoorState(d)).ToArray() ?? [];
        geometry = new(scene, doors);
    }

    internal void SwitchGeometry(Scene scene)
    {
        var next = new Geometry(scene, doors);
        var (x, y, z, _, _) = Player;
        // Compare the floor under a jump, not the player's airborne foot height.
        var floor = next.GroundBelow(x, y, z);
        if (!double.IsFinite(floor) || Math.Abs(floor - geometry.GroundBelow(x, y, z)) > Epsilon
            || next.Blocked(x, y, z, BodyHeight))
            throw new InvalidDataException("The player is not in a shared walkable overlap.");
        geometry = next;
    }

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
    }

    public void Look(double yaw, double pitch) => Player = Player with
    {
        Yaw = Player.Yaw + yaw,
        Pitch = Math.Clamp(Player.Pitch + pitch, -1.42, 1.42),
    };

    public void Emit(int tick, string objectId, string kind) => events.Add(new(tick, new(PlayerId.Zone, objectId), kind));

    internal int FindDoor()
    {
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
        if (!geometry.Blocked(toX, raised, toZ, BodyHeight))
            (x, y, z) = (toX, raised, toZ);
    }

    private static int Cell(double coordinate) => (int)Math.Floor(coordinate / 24);

    private sealed class Geometry
    {
        private readonly Dictionary<(int, int), List<Collider>> cells = [];
        private readonly List<Collider> unindexed = [];
        public HeightField? Terrain { get; }

        public Geometry(Scene scene, DoorState[] doors)
        {
            Terrain = scene.Terrain;
            foreach (var box in scene.Objects)
                if (box.Solid) Index(new Collider(box));
            foreach (var door in doors) Index(new Collider(door.Barrier, door));
            foreach (var cell in cells.Values) cell.AddRange(unindexed);
        }

        private void Index(Collider collider)
        {
            var (x0, z0, x1, z1) = collider.Coverage();
            // A very large support slab should not allocate a grid across an entire world.
            if (x0 == int.MinValue || x1 == int.MaxValue || z0 == int.MinValue || z1 == int.MaxValue ||
                (x1 - (double)x0 + 1) * (z1 - (double)z0 + 1) > 4096)
            {
                unindexed.Add(collider);
                return;
            }
            for (var x = x0; x <= x1; x++)
                for (var z = z0; z <= z1; z++)
                {
                    if (!cells.TryGetValue((x, z), out var bucket)) cells[(x, z)] = bucket = [];
                    bucket.Add(collider);
                }
        }

        public List<Collider> Nearby(double x, double z) => cells.GetValueOrDefault((Cell(x), Cell(z))) ?? unindexed;

        public double GroundBelow(double x, double y, double z)
        {
            var ground = Terrain?.At(x, z) ?? double.NegativeInfinity;
            foreach (var collider in Nearby(x, z))
            {
                // A drop before the rear of the foot clears a ledge embeds the
                // player in the same solid that blocks the next horizontal move.
                if (collider.Top <= y + Epsilon && collider.Overlaps(x, z, Radius))
                    ground = Math.Max(ground, collider.Top);
            }
            return ground;
        }

        public bool Blocked(double x, double y, double z, double height)
        {
            if (Terrain != null && Terrain.At(x, z) > y + Epsilon) return true;
            foreach (var collider in Nearby(x, z))
            {
                if (collider.Top > y + Epsilon && collider.Bottom < y + height - Epsilon
                    && collider.Overlaps(x, z, Radius))
                    return true;
            }
            return false;
        }
    }

    private sealed class Collider(Placement box, DoorState? door = null)
    {
        private readonly double cosine = Math.Cos(box.Yaw);
        private readonly double sine = Math.Sin(box.Yaw);

        public bool Step => box.Step;
        public double Bottom => box.At[1] - box.Size[1] / 2;
        public double Top => box.At[1] + box.Size[1] / 2;

        public (int, int, int, int) Coverage()
        {
            // Pad both axes by the player radius so each trial needs just its own cell.
            var dx = (Math.Abs(cosine) * box.Size[0] + Math.Abs(sine) * box.Size[2]) / 2 + Radius + Epsilon;
            var dz = (Math.Abs(sine) * box.Size[0] + Math.Abs(cosine) * box.Size[2]) / 2 + Radius + Epsilon;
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
