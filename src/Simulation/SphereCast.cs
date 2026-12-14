using System.Numerics;

namespace LockNine;

internal readonly record struct Sweep(float Fraction, Vector3 Normal);

internal sealed class SphereCast
{
    private const float Eps = 1e-6f;
    private readonly Box[] solids;

    public SphereCast(IEnumerable<Placement> placements) =>
        solids = placements.Where(p => p.Solid || p.DynamicSolid).Select(p => new Box(p)).ToArray();

    public bool Overlaps(Vector3 center, float radius)
    {
        foreach (var solid in solids)
        {
            var p = solid.Local(center - solid.Center);
            if (Vector3.DistanceSquared(p, Vector3.Clamp(p, -solid.Half, solid.Half)) < radius * radius - Eps)
                return true;
        }
        return false;
    }

    public Sweep? First(Vector3 center, Vector3 delta, float radius, float until = 1)
    {
        Sweep? result = null;
        foreach (var solid in solids)
        {
            var p = solid.Local(center - solid.Center);
            var v = solid.Local(delta);
            var end = p + until * v;
            var expand = solid.Half + new Vector3(radius);
            var min = Vector3.Min(p, end);
            var max = Vector3.Max(p, end);
            if (min.X > expand.X || max.X < -expand.X || min.Y > expand.Y || max.Y < -expand.Y ||
                min.Z > expand.Z || max.Z < -expand.Z)
                continue;
            if (AgainstBox(p, v, solid.Half, radius, until) is not { } hit) continue;
            if (result is not null && hit.Fraction >= until) continue;
            result = new(hit.Fraction, solid.World(hit.Normal));
            until = hit.Fraction;
        }
        return result;
    }

    // Break the sweep at cube planes. Within each interval the nearest face,
    // edge or corner is fixed, so the exact sphere contact is a quadratic.
    private static Sweep? AgainstBox(Vector3 p, Vector3 v, Vector3 half, float radius, float until)
    {
        Span<float> splits = stackalloc float[8];
        splits[0] = 0;
        splits[1] = until;
        int count = 2;
        for (int axis = 0; axis < 3; axis++)
        {
            if (MathF.Abs(v[axis]) < Eps) continue;
            float a = (-half[axis] - p[axis]) / v[axis], b = (half[axis] - p[axis]) / v[axis];
            if (a > 0 && a < until) splits[count++] = a;
            if (b > 0 && b < until) splits[count++] = b;
        }
        splits[..count].Sort();
        for (int i = 1; i < count; i++)
        {
            float from = splits[i - 1], to = splits[i], mid = (from + to) / 2;
            Vector3 off = Vector3.Zero, change = Vector3.Zero;
            var midPoint = p + mid * v;
            var start = p + from * v;
            for (int axis = 0; axis < 3; axis++)
            {
                if (MathF.Abs(midPoint[axis]) <= half[axis]) continue;
                off[axis] = start[axis] - MathF.CopySign(half[axis], midPoint[axis]);
                change[axis] = v[axis];
            }
            if (FirstRoot(off, change, radius, to - from) is not float local) continue;
            var t = from + local;
            var contact = p + t * v;
            var gap = contact - Vector3.Clamp(contact, -half, half);
            var normal = gap.LengthSquared() > Eps * Eps ? Vector3.Normalize(gap) : InsideNormal(contact, half);
            if (Vector3.Dot(v, normal) < -Eps)
                return new(t, normal);
        }
        return null;
    }

    private static Vector3 InsideNormal(Vector3 p, Vector3 half)
    {
        var face = half - Vector3.Abs(p);
        int index = face.X <= face.Y && face.X <= face.Z ? 0 : face.Y <= face.Z ? 1 : 2;
        Vector3 normal = Vector3.Zero;
        normal[index] = MathF.CopySign(1, p[index]);
        return normal;
    }

    public static Sweep? Pair(Vector3 difference, Vector3 relativeDelta, float radius, float until)
    {
        if (FirstRoot(difference, relativeDelta, radius, until) is not float t) return null;
        var gap = difference + t * relativeDelta;
        return gap.LengthSquared() > Eps * Eps && Vector3.Dot(relativeDelta, gap) < -Eps
            ? new(t, Vector3.Normalize(gap)) : null;
    }

    private static float? FirstRoot(Vector3 p, Vector3 v, float radius, float until)
    {
        float c = p.LengthSquared() - radius * radius;
        if (c <= 0) return 0;
        float a = v.LengthSquared(), b = Vector3.Dot(p, v), discriminant = b * b - a * c;
        if (a < Eps * Eps || b >= 0 || discriminant < 0) return null;
        float t = c / (-b + MathF.Sqrt(discriminant));
        return t <= until ? t : null;
    }

    private sealed class Box(Placement placement)
    {
        private readonly float cos = (float)Math.Cos(placement.Yaw), sin = (float)Math.Sin(placement.Yaw);
        public Vector3 Center { get; } = Coordinates(placement.At);
        public Vector3 Half { get; } = Coordinates(placement.Size) / 2;
        public Vector3 Local(Vector3 p) => new(cos * p.X - sin * p.Z, p.Y, sin * p.X + cos * p.Z);
        public Vector3 World(Vector3 p) => new(cos * p.X + sin * p.Z, p.Y, -sin * p.X + cos * p.Z);
    }

    internal static Vector3 Coordinates(double[] point) => new((float)point[0], (float)point[1], (float)point[2]);
}
