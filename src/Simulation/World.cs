namespace LockNine;

public readonly record struct EntityId(string Zone, string Object);
public readonly record struct Transform(double X, double Y, double Z, double Yaw, double Pitch);
public readonly record struct WorldEvent(int Tick, EntityId Entity, string Kind);

public sealed class World(Scene scene)
{
    public const double EyeHeight = 1.65;
    private const double HeadHeight = 1.75;
    private const double Radius = 0.245;
    private const double MaxStep = 0.18;
    private const double Epsilon = 1e-6;
    private readonly Collider[] colliders = scene.Objects.Where(o => o.Solid).Select(o => new Collider(o)).ToArray();
    private readonly List<WorldEvent> events = [];
    private double fallSpeed;

    public EntityId PlayerId { get; } = new(scene.Zone, "operator");
    public Transform Player { get; private set; }
    public IReadOnlyList<WorldEvent> Events => events;

    public void Spawn(Pose pose)
    {
        Player = new Transform(pose.Eye[0], pose.Eye[1] - EyeHeight, pose.Eye[2], pose.Yaw, pose.Pitch);
        fallSpeed = 0;
        events.Clear();
    }

    public void Look(double yaw, double pitch) => Player = Player with
    {
        Yaw = Player.Yaw + yaw,
        Pitch = Math.Clamp(Player.Pitch + pitch, -1.42, 1.42),
    };

    public void Emit(int tick, string objectId, string kind) => events.Add(new(tick, new(scene.Zone, objectId), kind));

    public void Move(double dx, double dz, double dt)
    {
        var (x, y, z, _, _) = Player;
        TryMove(x + dx, z, ref x, ref y, ref z);
        TryMove(x, z + dz, ref x, ref y, ref z);

        var ground = double.NegativeInfinity;
        foreach (var collider in colliders)
        {
            if (collider.Top <= y + Epsilon && collider.Overlaps(x, z, collider.Step ? Radius : 0))
                ground = Math.Max(ground, collider.Top);
        }
        fallSpeed += 9.81 * dt;
        var dropped = y - fallSpeed * dt;
        if (dropped <= ground)
        {
            dropped = ground;
            fallSpeed = 0;
        }
        Player = Player with { X = x, Y = dropped, Z = z };
    }

    private void TryMove(double toX, double toZ, ref double x, ref double y, ref double z)
    {
        var raised = y;
        if (fallSpeed <= Epsilon)
        {
            foreach (var collider in colliders)
            {
                if (collider.Step && collider.Top <= y + MaxStep && collider.Overlaps(toX, toZ, Radius))
                    raised = Math.Max(raised, collider.Top);
            }
        }
        foreach (var collider in colliders)
        {
            if (collider.Top > raised + Epsilon && collider.Bottom < raised + HeadHeight - Epsilon
                && collider.Overlaps(toX, toZ, Radius))
                return;
        }
        (x, y, z) = (toX, raised, toZ);
    }

    private sealed class Collider(Placement box)
    {
        private readonly double cosine = Math.Cos(box.Yaw);
        private readonly double sine = Math.Sin(box.Yaw);

        public bool Step => box.Step;
        public double Bottom => box.At[1] - box.Size[1] / 2;
        public double Top => box.At[1] + box.Size[1] / 2;

        public bool Overlaps(double x, double z, double radius)
        {
            var dx = x - box.At[0];
            var dz = z - box.At[2];
            var edgeX = Math.Max(0, Math.Abs(dx * cosine - dz * sine) - box.Size[0] / 2);
            var edgeZ = Math.Max(0, Math.Abs(dx * sine + dz * cosine) - box.Size[2] / 2);
            return edgeX * edgeX + edgeZ * edgeZ <= radius * radius;
        }
    }
}
