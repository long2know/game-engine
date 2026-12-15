using System.Numerics;

namespace LockNine;

public enum BodyKind { Drone, Roller, Probe, Marker }

public readonly record struct BodyPose(Vector3 Position, float Yaw, float Roll, float Phase);

public sealed class ActivityBody
{
    public int Id { get; }
    public EntityId Entity { get; }
    public BodyKind Kind { get; }
    public float Radius => Sphere.Radius;
    public BodyPose Previous { get; internal set; }
    public BodyPose Current => new(Sphere.Position, Yaw, Roll, Phase);
    internal SphereBody Sphere { get; }
    internal float Yaw { get; set; }
    internal float Roll { get; set; }
    internal float Phase { get; set; }
    internal bool Surveyed { get; set; }
    internal int Expires { get; }

    internal ActivityBody(int id, EntityId entity, BodyKind kind, Vector3 position, float radius, int expires = int.MaxValue)
    {
        Id = id;
        Entity = entity;
        Kind = kind;
        Expires = expires;
        const int droneLayer = 1, rollerLayer = 2, probeLayer = 4;
        var (inverseMass, restitution, layer, mask) = kind switch
        {
            BodyKind.Drone => (1f, 0f, droneLayer, 0),
            BodyKind.Roller => (.85f, .27f, rollerLayer, probeLayer),
            BodyKind.Probe => (1.7f, .52f, probeLayer, rollerLayer),
            BodyKind.Marker => (1.4f, .19f, rollerLayer, probeLayer),
            _ => throw new ArgumentOutOfRangeException(nameof(kind)),
        };
        Sphere = new(position, radius, inverseMass, restitution, layer, mask);
        Previous = Current;
    }
}

public sealed class SurveyActivity
{
    public const int MaxProbes = 4;
    private const int ProbeLifetime = 156;
    private const float ProbeRadius = .075f;
    private readonly ActivityPlan? plan;
    private readonly string zone;
    private readonly SphereCast staticWorld;
    private readonly SphereSolver solver;
    private readonly Action<SphereBody, SphereBody> onContact;
    private readonly Vector3[] patrol;
    private readonly Vector3 minimum, maximum;
    private readonly List<ActivityBody> bodies = new(3 + MaxProbes);
    private readonly List<SphereBody> spheres = new(3 + MaxProbes);
    private readonly int fixedBodyCount;
    private int nextHandle, waypoint, nextCast, currentTick, scanStarted, scanUntil;

    public IReadOnlyList<ActivityBody> Bodies => bodies;
    public int Launches { get; private set; }
    public int Contacts { get; private set; }
    public int LastContactTick { get; private set; } = -1;
    public int ScanTarget { get; private set; }
    public int ContactBudgetDrops { get; private set; }
    public float ScanWeight => MathF.Min(Math.Clamp((currentTick - scanStarted) / 10f, 0, 1),
        Math.Clamp((scanUntil - currentTick) / 23f, 0, 1));

    public SurveyActivity(Scene scene)
    {
        zone = scene.Zone;
        plan = scene.Activity;
        fixedBodyCount = plan?.Marker is null ? 2 : 3;
        staticWorld = new SphereCast(plan is null ? [] : scene.Objects);
        solver = new(staticWorld);
        onContact = OnContact;
        patrol = plan?.Patrol.Select(SphereCast.Coordinates).ToArray() ?? [];
        if (plan is not null)
        {
            if (scene.Bounds is not { } bounds) throw new InvalidDataException("Activity requires zone bounds.");
            minimum = SphereCast.Coordinates(bounds.Min);
            maximum = SphereCast.Coordinates(bounds.Max);
            CheckSpawn(plan.Drone);
            CheckSpawn(plan.Roller);
            if (plan.Marker is { } marker) CheckSpawn(marker);
            if (patrol.Any(p => !Contains(p, (float)plan.Drone.Radius) || staticWorld.Overlaps(p, (float)plan.Drone.Radius)))
                throw new InvalidDataException("The inspection drone's circuit intersects a collider or leaves the active zone.");
        }
        Reset();
    }

    private void CheckSpawn(ActorSpawn spawn)
    {
        var point = SphereCast.Coordinates(spawn.At);
        if (!Contains(point, (float)spawn.Radius) || staticWorld.Overlaps(point, (float)spawn.Radius))
            throw new InvalidDataException($"Actor '{spawn.Id}' spawns outside the zone or inside a collider.");
    }

    private bool Contains(Vector3 point, float radius)
    {
        var low = minimum + new Vector3(radius);
        var high = maximum - new Vector3(radius);
        return Vector3.Clamp(point, low, high) == point;
    }

    internal void Reset()
    {
        bodies.Clear();
        spheres.Clear();
        nextHandle = 1;
        waypoint = nextCast = currentTick = Launches = Contacts = ContactBudgetDrops = ScanTarget = 0;
        scanStarted = scanUntil = -1;
        LastContactTick = -1;
    }

    internal void SyncPoses()
    {
        foreach (var body in bodies) body.Previous = body.Current;
    }

    internal void PowerOn()
    {
        if (plan is null || bodies.Count > 0) return;
        Spawn(plan.Drone.Id, BodyKind.Drone, SphereCast.Coordinates(plan.Drone.At), (float)plan.Drone.Radius);
        Spawn(plan.Roller.Id, BodyKind.Roller, SphereCast.Coordinates(plan.Roller.At), (float)plan.Roller.Radius);
        if (plan.Marker is { } marker)
            Spawn(marker.Id, BodyKind.Marker, SphereCast.Coordinates(marker.At), (float)marker.Radius);
    }

    private ActivityBody Spawn(string name, BodyKind kind, Vector3 position, float radius, int expires = int.MaxValue)
    {
        var body = new ActivityBody(nextHandle++, new(zone, name), kind, position, radius, expires);
        bodies.Add(body);
        spheres.Add(body.Sphere);
        return body;
    }

    internal void Launch(int tick, Transform player, double eyeHeight)
    {
        if (bodies.Count < fixedBodyCount || tick < nextCast || bodies.Count >= fixedBodyCount + MaxProbes) return;
        var aim = Vector3.Normalize(new(
            (float)(Math.Sin(player.Yaw) * Math.Cos(player.Pitch)), (float)Math.Sin(player.Pitch),
            (float)(-Math.Cos(player.Yaw) * Math.Cos(player.Pitch))));
        var hand = new Vector3((float)player.X, (float)(player.Y + eyeHeight - .12), (float)player.Z);
        var reach = .26f * aim;
        var point = hand + reach;
        if (!Contains(point, ProbeRadius) || staticWorld.Overlaps(hand, ProbeRadius) ||
            staticWorld.First(hand, reach, ProbeRadius) is not null ||
            bodies.Any(b => b.Kind is BodyKind.Roller or BodyKind.Marker &&
                Vector3.DistanceSquared(b.Current.Position, point) < MathF.Pow(b.Radius + ProbeRadius, 2))) return;
        var probe = Spawn($"survey-puck-{nextHandle}", BodyKind.Probe, point, ProbeRadius, tick + ProbeLifetime);
        probe.Sphere.Velocity = aim * 9.2f;
        probe.Yaw = (float)player.Yaw;
        probe.Phase = 1;
        probe.Previous = probe.Current;
        Launches++;
        nextCast = tick + 12;
        StartScan(tick, 45, bodies[1].Id);
    }

    internal void Step(int tick, float dt)
    {
        if (bodies.Count == 0) return;
        currentTick = tick;
        SyncPoses();
        foreach (var body in bodies)
        {
            var sphere = body.Sphere;
            if (body.Kind == BodyKind.Drone)
            {
                var towards = patrol[waypoint] - sphere.Position;
                if (towards.LengthSquared() < .18f)
                {
                    waypoint = (waypoint + 1) % patrol.Length;
                    towards = patrol[waypoint] - sphere.Position;
                }
                var target = ScanTarget == 3 && fixedBodyCount == 3 ? bodies[2] : bodies[1];
                var scanPoint = target.Current.Position + new Vector3(.36f, 1.18f, .26f);
                var scan = ScanWeight;
                if (scan > 0 && Contains(scanPoint, body.Radius) && !staticWorld.Overlaps(scanPoint, body.Radius))
                    towards = Vector3.Lerp(towards, scanPoint - sphere.Position, scan);
                float distance = towards.Length();
                var desired = distance < .001f ? Vector3.Zero : towards * (MathF.Min(1.38f + .29f * scan, 1.65f * distance) / distance);
                var difference = desired - sphere.Velocity;
                sphere.Velocity += difference * MathF.Min(1, 3.2f * dt / MathF.Max(.001f, difference.Length()));
            }
            else
            {
                float drag = MathF.Exp(-dt * (sphere.Grounded ? 1.68f : .19f));
                sphere.Velocity = drag * sphere.Velocity + new Vector3(0, -9.81f * dt, 0);
            }
            sphere.Grounded = false;
        }
        if (!solver.Advance(spheres, dt, onContact)) ContactBudgetDrops++;
        foreach (var body in bodies)
        {
            var travel = body.Sphere.Position - body.Previous.Position;
            float distance = Vector2.Distance(Vector2.Zero, new(travel.X, travel.Z));
            if (distance > .0003f) body.Yaw = MathF.Atan2(travel.X, -travel.Z);
            body.Phase = body.Kind == BodyKind.Drone ? (body.Phase + dt * 3.5f) % 1 :
                body.Kind == BodyKind.Probe ? Math.Clamp((float)(body.Expires - tick) / ProbeLifetime, 0, 1) : body.Surveyed ? 1 : 0;
            if (body.Kind is BodyKind.Roller or BodyKind.Marker) body.Roll += distance / body.Radius;
        }
        for (int i = bodies.Count - 1; i >= fixedBodyCount; i--)
        {
            if (tick >= bodies[i].Expires || !Contains(bodies[i].Current.Position, bodies[i].Radius))
            {
                bodies.RemoveAt(i);
                spheres.RemoveAt(i);
            }
        }
    }

    private void OnContact(SphereBody a, SphereBody b)
    {
        for (int i = fixedBodyCount; i < bodies.Count; i++)
        {
            var probe = bodies[i];
            if (probe.Sphere != a && probe.Sphere != b) continue;
            if (probe.Surveyed) return;
            probe.Surveyed = true;
            Contacts++;
            LastContactTick = currentTick;
            var target = probe.Sphere == a ? b : a;
            var floatBody = target == bodies[1].Sphere ? bodies[1] : bodies[2];
            floatBody.Surveyed = true;
            StartScan(currentTick, 150, floatBody.Id);
            return;
        }
    }

    private void StartScan(int tick, int duration, int target)
    {
        if (tick >= scanUntil) scanStarted = tick;
        scanUntil = Math.Max(scanUntil, tick + duration);
        ScanTarget = target;
    }
}
