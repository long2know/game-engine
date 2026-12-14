using System.Numerics;

internal sealed record Scene(int Version, Sun Sun, Basin Basin, Dictionary<string, Surface> Materials, Placement[] Objects, Sky? Sky = null);
internal sealed record Sun(float[] ToSun, float[] Color, float Intensity);
internal sealed record Basin(string Id, float[] Min, float[] Max, float Floor, float Level = -.04f);
internal sealed record Surface(float[] Albedo);
internal sealed record Placement(string Id, float[] At, float[] Size, string Material,
    float Yaw = 0, bool? Visible = null, bool Bake = false);

internal sealed class Box(Placement placement, Vector3 albedo, bool submerged = false)
{
    public string Id => placement.Id;
    public bool Receive => placement.Bake;
    public bool Submerged => submerged;
    public Vector3 Center { get; } = BakeGeometry.Vec(placement.At);
    public Vector3 Half { get; } = BakeGeometry.Vec(placement.Size) / 2;
    public Vector3 Albedo => albedo;
    private readonly float cos = MathF.Cos(placement.Yaw), sin = MathF.Sin(placement.Yaw);

    public Vector3 Direction(Vector3 p) => new(cos * p.X + sin * p.Z, p.Y, -sin * p.X + cos * p.Z);
    public Vector3 World(Vector3 p) => Center + Direction(p);
    private Vector3 LocalDirection(Vector3 p) => new(cos * p.X - sin * p.Z, p.Y, sin * p.X + cos * p.Z);
    private Vector3 Extent => new(MathF.Abs(cos) * Half.X + MathF.Abs(sin) * Half.Z, Half.Y,
        MathF.Abs(sin) * Half.X + MathF.Abs(cos) * Half.Z);
    public Vector3 Min => Center - Extent;
    public Vector3 Max => Center + Extent;

    public bool Contains(Vector3 p)
    {
        p = Vector3.Abs(LocalDirection(p - Center));
        return p.X < Half.X && p.Y < Half.Y && p.Z < Half.Z;
    }

    public bool Hits(Vector3 p, Vector3 direction, float far) =>
        BakeGeometry.HitsBounds(-Half, Half, LocalDirection(p - Center), LocalDirection(direction), far);
}

internal sealed class BakeGeometry
{
    private const float Near = .0001f;
    private readonly List<Node> nodes = [];
    private readonly Box[] ordered;
    public readonly Box[] Boxes;
    public readonly Vector3 ToSun;
    public readonly Vector3 Sunlight;

    public BakeGeometry(Scene scene) : this(scene.Sun, WithBasinFloor(scene)) { }

    private static IEnumerable<Box> WithBasinFloor(Scene scene)
    {
        var b = scene.Basin;
        var floor = new Placement($"{b.Id}-floor",
            [(b.Min[0] + b.Max[0]) / 2, b.Floor - .01f, (b.Min[1] + b.Max[1]) / 2],
            [b.Max[0] - b.Min[0], .02f, b.Max[1] - b.Min[1]], "tile", Bake: true);
        return scene.Objects.Where(o => o.Visible != false)
            .Select(o => new Box(o, Vec(scene.Materials[o.Material].Albedo)))
            .Append(new Box(floor, Vec(scene.Materials["tile"].Albedo), submerged: true));
    }

    public BakeGeometry(Sun sun, IEnumerable<Box> boxes)
    {
        Boxes = boxes.ToArray();
        ToSun = Vector3.Normalize(Vec(sun.ToSun));
        Sunlight = Vec(sun.Color) * sun.Intensity;
        ordered = (Box[])Boxes.Clone();
        Build(0, ordered.Length);
    }

    public static Vector3 Vec(float[] a) => new(a[0], a[1], a[2]);

    public bool Exposed(Vector3 p, Box? owner = null)
    {
        foreach (Box box in Boxes)
            if (box != owner && box.Contains(p)) return false;
        return true;
    }

    public bool Blocked(Vector3 origin, Vector3 direction, float far, Box? source = null, Box? target = null) =>
        Blocked(0, origin, direction, far, source, target);

    private bool Blocked(int index, Vector3 origin, Vector3 direction, float far, Box? source, Box? target)
    {
        Node n = nodes[index];
        if (!HitsBounds(n.Min, n.Max, origin, direction, far)) return false;
        if (n.Left >= 0)
            return Blocked(n.Left, origin, direction, far, source, target)
                || Blocked(n.Right, origin, direction, far, source, target);

        for (int i = n.Start; i < n.Start + n.Count; i++)
        {
            Box b = ordered[i];
            if (b != source && b != target && b.Hits(origin, direction, far)) return true;
        }
        return false;
    }

    internal static bool HitsBounds(Vector3 min, Vector3 max, Vector3 p, Vector3 d, float far)
    {
        float near = Near;
        for (int axis = 0; axis < 3; axis++)
        {
            if (MathF.Abs(d[axis]) < 1e-8f)
            {
                if (p[axis] < min[axis] || p[axis] > max[axis]) return false;
                continue;
            }
            float t0 = (min[axis] - p[axis]) / d[axis], t1 = (max[axis] - p[axis]) / d[axis];
            near = MathF.Max(near, MathF.Min(t0, t1));
            far = MathF.Min(far, MathF.Max(t0, t1));
            if (far < near) return false;
        }
        return true;
    }

    private int Build(int start, int count)
    {
        Vector3 min = ordered[start].Min, max = ordered[start].Max;
        for (int i = start + 1; i < start + count; i++)
        {
            min = Vector3.Min(min, ordered[i].Min);
            max = Vector3.Max(max, ordered[i].Max);
        }
        int index = nodes.Count;
        nodes.Add(new(min, max, start, count, -1, -1));
        if (count <= 4) return index;
        Vector3 span = max - min;
        int axis = span.X >= span.Y && span.X >= span.Z ? 0 : span.Y >= span.Z ? 1 : 2;
        Array.Sort(ordered, start, count, Comparer<Box>.Create((a, b) =>
        {
            int order = a.Center[axis].CompareTo(b.Center[axis]);
            return order != 0 ? order : string.CompareOrdinal(a.Id, b.Id);
        }));
        int half = count / 2;
        nodes[index] = new(min, max, start, count, Build(start, half), Build(start + half, count - half));
        return index;
    }

    private readonly record struct Node(Vector3 Min, Vector3 Max, int Start, int Count, int Left, int Right);
}
