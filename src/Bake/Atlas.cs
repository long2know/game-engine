using System.Buffers.Binary;
using System.IO.Compression;
using System.Numerics;

internal sealed class Atlas
{
    private const int Padding = 1;
    private const float TexelsPerMeter = 14;
    private readonly Dictionary<Face, int[]> rects = [];
    public Dictionary<string, int[]?[]> Layout { get; } = new(StringComparer.Ordinal);
    public int Size { get; }

    public Atlas(List<Face> faces)
    {
        var entries = faces.Where(f => f.Box.Receive).Select(f => (
            Face: f,
            Width: Math.Max(2, (int)MathF.Ceiling(f.Width * TexelsPerMeter)),
            Height: Math.Max(2, (int)MathF.Ceiling(f.Height * TexelsPerMeter))
        )).OrderByDescending(e => e.Height).ThenByDescending(e => e.Width).ToArray();
        for (int size = 256; size <= 2048; size *= 2)
        {
            int x = 0, y = 0, shelf = 0;
            rects.Clear();
            foreach (var e in entries)
            {
                int w = e.Width + 2 * Padding, h = e.Height + 2 * Padding;
                if (x + w > size) { x = 0; y += shelf; shelf = 0; }
                if (y + h > size || w > size) break;
                rects.Add(e.Face, [x + Padding, y + Padding, e.Width, e.Height]);
                x += w;
                shelf = Math.Max(shelf, h);
            }
            if (rects.Count != entries.Length) continue;
            Size = size;
            foreach (var (face, rect) in rects)
            {
                if (!Layout.TryGetValue(face.Box.Id, out var group)) Layout[face.Box.Id] = group = new int[]?[6];
                group[face.Index] = rect;
            }
            return;
        }
        throw new InvalidOperationException("W1 lightmap exceeds maximum atlas dimensions");
    }

    public byte[] Encode(Vector3[] irradiance)
    {
        byte[] raw = new byte[Size * Size * 8];
        foreach (var (face, rect) in rects)
        {
            int x = rect[0], y = rect[1], w = rect[2], h = rect[3];
            for (int j = -Padding; j < h + Padding; j++)
            for (int i = -Padding; i < w + Padding; i++)
            {
                float u = (float)Math.Clamp(i, 0, w - 1) / (w - 1), v = (float)Math.Clamp(j, 0, h - 1) / (h - 1);
                Vector3 value = Interpolate(face, irradiance, u, v);
                Span<byte> pixel = raw.AsSpan(((y + j) * Size + x + i) * 8, 8);
                BinaryPrimitives.WriteHalfLittleEndian(pixel, (Half)value.X);
                BinaryPrimitives.WriteHalfLittleEndian(pixel[2..], (Half)value.Y);
                BinaryPrimitives.WriteHalfLittleEndian(pixel[4..], (Half)value.Z);
                BinaryPrimitives.WriteHalfLittleEndian(pixel[6..], (Half)1);
            }
        }
        using MemoryStream result = new();
        using (var gzip = new GZipStream(result, CompressionLevel.SmallestSize, leaveOpen: true)) gzip.Write(raw);
        return result.ToArray();
    }

    private static Vector3 Interpolate(Face face, Vector3[] irradiance, float u, float v)
    {
        float x = u * face.Columns - .5f, y = v * face.Rows - .5f;
        int col = (int)MathF.Floor(x), row = (int)MathF.Floor(y);
        float fx = x - col, fy = y - row, sum = 0;
        Vector3 value = Vector3.Zero;
        for (int dy = 0; dy <= 1; dy++)
        for (int dx = 0; dx <= 1; dx++)
        {
            int c = Math.Clamp(col + dx, 0, face.Columns - 1), r = Math.Clamp(row + dy, 0, face.Rows - 1);
            int patch = face.Patches[r * face.Columns + c];
            if (patch < 0) continue;
            float weight = (dx == 0 ? 1 - fx : fx) * (dy == 0 ? 1 - fy : fy);
            sum += weight;
            value += weight * irradiance[patch];
        }
        return sum > 0 ? value / sum : value;
    }
}
