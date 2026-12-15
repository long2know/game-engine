namespace LockNine;

public sealed record HeightField(double MinX, double MinZ, double Spacing, int Columns, double[] Heights)
{
    internal void Validate()
    {
        if (!double.IsFinite(MinX) || !double.IsFinite(MinZ) || !double.IsFinite(Spacing) || Spacing <= 0 ||
            Columns < 2 || Heights is null || Heights.Length / Columns < 2 || Heights.Length % Columns != 0 ||
            !Heights.All(double.IsFinite))
            throw new InvalidDataException("Invalid exploration terrain grid.");
    }

    internal double At(double x, double z)
    {
        var u = (x - MinX) / Spacing;
        var v = (z - MinZ) / Spacing;
        var rows = Heights.Length / Columns;
        if (u < 0 || v < 0 || u > Columns - 1 || v > rows - 1) return double.NegativeInfinity;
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
        return u + v <= 1 ? a + u * (b - a) + v * (c - a)
            : d + (1 - u) * (c - d) + (1 - v) * (b - d);
    }
}
