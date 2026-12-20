namespace LockNine;

public sealed record HeightField(double MinX, double MinZ, double Spacing, int Columns, double[] Heights,
    GroundDetail? Detail = null, SteppedCourt? Court = null)
{
    internal void Validate()
    {
        if (!double.IsFinite(MinX) || !double.IsFinite(MinZ) || !double.IsFinite(Spacing) || Spacing <= 0 ||
            Columns < 2 || Heights is null || Heights.Length / Columns < 2 || Heights.Length % Columns != 0 ||
            !Heights.All(double.IsFinite))
            throw new InvalidDataException("Invalid exploration terrain grid.");
        Detail?.Validate(Columns - 1, Heights.Length / Columns - 1);
        Court?.Validate();
    }

    internal bool Contains(double x, double z, double radius) =>
        x - radius >= MinX && x + radius <= MinX + Spacing * (Columns - 1) &&
        z - radius >= MinZ && z + radius <= MinZ + Spacing * (Heights.Length / Columns - 1);

    internal double At(double x, double z)
    {
        var u = (x - MinX) / Spacing;
        var v = (z - MinZ) / Spacing;
        var rows = Heights.Length / Columns;
        if (u < 0 || v < 0 || u > Columns - 1 || v > rows - 1) return double.NegativeInfinity;
        var offset = Detail?.At(u, v, Columns - 1, rows - 1) ?? 0;
        var col = Math.Min((int)u, Columns - 2);
        var row = Math.Min((int)v, rows - 2);
        u -= col;
        v -= row;
        var i = row * Columns + col;
        var a = Heights[i];
        var b = Heights[i + 1];
        var c = Heights[i + Columns];
        var d = Heights[i + Columns + 1];
        // Match the two triangles of the visible mesh, including the shared diagonal.
        return Triangle(a, b, c, d, u, v) + offset - (Court?.Depth(x, z) ?? 0);
    }

    internal static double Triangle(double a, double b, double c, double d, double u, double v) =>
        u + v <= 1 ? a + u * (b - a) + v * (c - a) : d + (1 - u) * (c - d) + (1 - v) * (b - d);
}

// A 10 m terrain triangle cannot resolve small risers. Distance from the
// straight frontage or its two rounded ends selects the exact tread.
public sealed record SteppedCourt(double X, double Z, double Yaw, double Half, double Straight,
    double Radius, double Tread, double Rise, int Steps)
{
    internal void Validate()
    {
        if (!double.IsFinite(X) || !double.IsFinite(Z) || !double.IsFinite(Yaw)
            || !double.IsFinite(Half + Straight + Radius + Tread * Steps)
            || Half <= 0 || Straight <= 0 || Radius <= 0 || Tread < .2 || !(Rise > 0 && Rise <= .18)
            || Steps is < 1 or > 64)
            throw new InvalidDataException("Invalid stepped courtyard.");
    }

    internal double Depth(double x, double z)
    {
        var dx = x - X;
        var dz = z - Z;
        var reach = Half + Straight + Radius + Tread * Steps;
        if (Math.Abs(dx) > reach || Math.Abs(dz) > reach) return 0;
        var (sine, cosine) = Math.SinCos(Yaw);
        var along = sine * dx + cosine * dz;
        if (along < 0) return 0;
        var across = Math.Abs(cosine * dx - sine * dz);
        var r = double.Hypot(Math.Max(0, across - Half), Math.Max(0, along - Straight));
        var level = Math.Clamp(1 + Math.Floor((r - Radius) / Tread), 0, Steps);
        return Rise * (Steps - level);
    }
}

// Only disturbed tiles carry signed millimetres. Their implicit zero rim
// meets the unmodified DEM on all four sides.
public sealed record GroundDetail(int Tiles, int Steps, Dictionary<int, sbyte[]> Offsets)
{
    internal void Validate(int width, int depth)
    {
        var count = (double)width * depth * Tiles * Tiles;
        if (Tiles is < 1 or > 64 || Steps is < 2 or > 64 || count > int.MaxValue || Offsets is null ||
            Offsets.Any(p => p.Key < 0 || p.Key >= count || p.Value?.Length != (Steps - 1) * (Steps - 1)))
            throw new InvalidDataException("Invalid terrain detail grid.");
    }

    internal double At(double u, double v, int width, int depth)
    {
        if (u >= width || v >= depth) return 0;
        u *= Tiles;
        v *= Tiles;
        var col = (int)u;
        var row = (int)v;
        if (!Offsets.TryGetValue(row * width * Tiles + col, out var patch)) return 0;
        u = (u - col) * Steps;
        v = (v - row) * Steps;
        var x = (int)u;
        var z = (int)v;
        double Sample(int i, int j) => i == 0 || i >= Steps || j == 0 || j >= Steps
            ? 0 : patch[(j - 1) * (Steps - 1) + i - 1];
        return HeightField.Triangle(Sample(x, z), Sample(x + 1, z), Sample(x, z + 1), Sample(x + 1, z + 1),
            u - x, v - z) / 1000;
    }
}
