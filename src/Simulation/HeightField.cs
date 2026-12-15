namespace LockNine;

public sealed record HeightField(double MinX, double MinZ, double Spacing, int Columns, double[] Heights,
    GroundDetail? Detail = null)
{
    internal void Validate()
    {
        if (!double.IsFinite(MinX) || !double.IsFinite(MinZ) || !double.IsFinite(Spacing) || Spacing <= 0 ||
            Columns < 2 || Heights is null || Heights.Length / Columns < 2 || Heights.Length % Columns != 0 ||
            !Heights.All(double.IsFinite))
            throw new InvalidDataException("Invalid exploration terrain grid.");
        Detail?.Validate(Columns - 1, Heights.Length / Columns - 1);
    }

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
        return Triangle(a, b, c, d, u, v) + offset;
    }

    internal static double Triangle(double a, double b, double c, double d, double u, double v) =>
        u + v <= 1 ? a + u * (b - a) + v * (c - a) : d + (1 - u) * (c - d) + (1 - v) * (b - d);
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
