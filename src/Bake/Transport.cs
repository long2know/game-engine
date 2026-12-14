using System.Numerics;

internal sealed class Face
{
    private readonly int axis, uAxis, vAxis, sign;
    public Box Box { get; }
    public int Index { get; }
    public Vector3 Normal { get; }
    public float Width { get; }
    public float Height { get; }
    public int Columns { get; }
    public int Rows { get; }
    public int[] Patches { get; }

    public Face(Box box, int index, float spacing)
    {
        Box = box;
        Index = index;
        axis = index / 2;
        sign = index % 2 == 0 ? 1 : -1;
        uAxis = axis == 0 ? 2 : 0;
        vAxis = axis == 1 ? 2 : 1;
        Normal = box.Direction(Vector3.Zero.WithElement(axis, sign));
        Width = box.Half[uAxis] * 2;
        Height = box.Half[vAxis] * 2;
        Columns = Math.Max(1, (int)MathF.Ceiling(Width / spacing));
        Rows = Math.Max(1, (int)MathF.Ceiling(Height / spacing));
        Patches = new int[Columns * Rows];
        Array.Fill(Patches, -1);
    }

    public Vector3 Point(float u, float v) => Box.World(Vector3.Zero
        .WithElement(axis, sign * Box.Half[axis])
        .WithElement(uAxis, (u - .5f) * Width)
        .WithElement(vAxis, (v - .5f) * Height));
}

internal readonly record struct Patch(Box Box, Vector3 Point, Vector3 Normal, float Area, Vector3 Direct, float Sky = 0)
{
    public bool Donor => Box.Id == "enamel-source";
}

internal readonly record struct Link(int A, int B, float Kernel);
internal readonly record struct LightingSolution(Vector3[] Indirect, Vector3[] Emitted);

internal static class Transport
{
    public static (List<Patch> Patches, List<Face> Faces) Discretize(BakeGeometry geometry, Daylight? daylight = null,
        float spacing = .52f)
    {
        const int subdivisions = 3;
        List<Patch> patches = [];
        List<Face> faces = [];
        foreach (Box box in geometry.Boxes)
        for (int i = 0; i < 6; i++)
        {
            if (box.Submerged && i != 2) continue;
            Face face = new(box, i, box.Id == "enamel-source" ? .16f : spacing);
            faces.Add(face);
            float cosine = Vector3.Dot(face.Normal, geometry.ToSun);
            Vector3 offset = .0015f * face.Normal;
            for (int row = 0; row < face.Rows; row++)
            for (int col = 0; col < face.Columns; col++)
            {
                int exposed = 0, sunlit = 0;
                Vector3 center = Vector3.Zero;
                for (int sy = 0; sy < subdivisions; sy++)
                for (int sx = 0; sx < subdivisions; sx++)
                {
                    Vector3 p = face.Point(
                        (col + (sx + .5f) / subdivisions) / face.Columns,
                        (row + (sy + .5f) / subdivisions) / face.Rows) + offset;
                    if (!geometry.Exposed(p, box)) continue;
                    exposed++;
                    center += p;
                    if (!box.Submerged && cosine > 0 && !geometry.Blocked(p, geometry.ToSun, float.PositiveInfinity, box))
                        sunlit++;
                }
                if (exposed == 0) continue;

                center /= exposed;
                float area = face.Width * face.Height * exposed /
                    (face.Columns * face.Rows * subdivisions * subdivisions);
                Vector3 direct = sunlit == 0 ? Vector3.Zero : geometry.Sunlight * (cosine * sunlit / exposed);
                float sky = daylight?.OnSurface(center, face.Normal, box) ?? 0;
                if (daylight is not null) direct += sky * daylight.Tint;
                face.Patches[row * face.Columns + col] = patches.Count;
                patches.Add(new(box, center, face.Normal, area, direct, sky));
            }
        }
        return (patches, faces);
    }

    public static List<Link> Connect(List<Patch> patches, BakeGeometry geometry)
    {
        List<Link> links = [];
        var rows = new float[patches.Count];
        for (int i = 0; i < patches.Count - 1; i++)
        {
            Patch a = patches[i];
            for (int j = i + 1; j < patches.Count; j++)
            {
                Patch b = patches[j];
                if (a.Box == b.Box) continue;
                Vector3 delta = b.Point - a.Point;
                float ca = Vector3.Dot(a.Normal, delta), cb = -Vector3.Dot(b.Normal, delta);
                if (ca <= 0 || cb <= 0) continue;
                float d2 = delta.LengthSquared();
                if (d2 < 1e-6f) continue;
                // Finite patch area regularizes the point form factor in the near field.
                float kernel = ca * cb / (d2 * (MathF.PI * d2 + (a.Area + b.Area) * .5f));
                if (kernel * MathF.Max(a.Area, b.Area) < 1e-5f) continue;
                float distance = MathF.Sqrt(d2);
                if (geometry.Blocked(a.Point, delta / distance, distance - .0003f, a.Box, b.Box)) continue;
                rows[i] += kernel * b.Area;
                rows[j] += kernel * a.Area;
                links.Add(new(i, j, kernel));
            }
        }

        // A reciprocal scale bounds energy in rows overestimated by center sampling.
        for (int i = 0; i < links.Count; i++)
        {
            Link link = links[i];
            links[i] = link with { Kernel = link.Kernel / MathF.Max(1, MathF.Max(rows[link.A], rows[link.B])) };
        }
        return links;
    }

    public static LightingSolution Solve(List<Patch> patches, List<Link> links, int bounces, Vector3? donor = null)
    {
        Vector3[] previous = patches.Select(p => p.Direct).ToArray();
        Vector3[] albedo = patches.Select(p => p.Donor && donor.HasValue ? donor.Value : p.Box.Albedo).ToArray();
        Vector3[] total = new Vector3[patches.Count], next = new Vector3[patches.Count];
        Vector3[] outgoing = new Vector3[patches.Count];
        for (int bounce = 0; bounce < bounces; bounce++)
        {
            for (int i = 0; i < patches.Count; i++)
                outgoing[i] = previous[i] * albedo[i] * patches[i].Area;
            foreach (Link l in links)
            {
                next[l.A] += l.Kernel * outgoing[l.B];
                next[l.B] += l.Kernel * outgoing[l.A];
            }
            for (int i = 0; i < patches.Count; i++) total[i] += next[i];
            (previous, next) = (next, previous);
            Array.Clear(next);
        }
        Vector3[] emitted = new Vector3[patches.Count];
        for (int i = 0; i < patches.Count; i++)
            emitted[i] = (patches[i].Direct + total[i] - previous[i]) * albedo[i] * patches[i].Area / MathF.PI;
        return new(total, emitted);
    }
}
