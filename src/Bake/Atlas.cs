using System.Buffers.Binary;
using System.IO.Compression;
using System.Numerics;

internal sealed class Atlas
{
    private const int Padding = 1;
    private const float TexelsPerMeter = 16;
    private readonly Dictionary<Face, int[]> rects = [];
    private readonly record struct Sample(float Sky, float Contact);
    private Sample[] field = [];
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

    public void Prepare(BakeGeometry geometry, List<Patch> patches)
    {
        field = new Sample[Size * Size];
        var skylight = patches.Select(p => new Vector3(p.Sky)).ToArray();
        Parallel.ForEach(rects, new ParallelOptions { MaxDegreeOfParallelism = Math.Min(8, Environment.ProcessorCount) }, entry =>
        {
            var (face, rect) = entry;
            Vector3 n = face.Normal;
            Vector3 uDir = Vector3.Normalize(Vector3.Cross(n, MathF.Abs(n.Y) > .9f ? Vector3.UnitZ : Vector3.UnitY));
            Vector3 vDir = Vector3.Cross(n, uDir);
            Vector3[] rays = Enumerable.Range(0, 8).Select(i =>
            {
                float angle = i * MathF.Tau / 8;
                return .60f * n + .80f * (MathF.Cos(angle) * uDir + MathF.Sin(angle) * vDir);
            }).ToArray();
            int x = rect[0], y = rect[1], w = rect[2], h = rect[3];
            for (int j = -Padding; j < h + Padding; j++)
            for (int i = -Padding; i < w + Padding; i++)
            {
                float u = Texel(i, w), v = Texel(j, h);
                Vector3 point = face.Point(u, v) + .0025f * n;
                if (!geometry.Exposed(point, face.Box)) continue;
                int near = 0, middle = 0;
                foreach (Vector3 ray in rays)
                {
                    if (geometry.Blocked(point, ray, .18f, face.Box)) near++;
                    else if (geometry.Blocked(point, ray, .55f, face.Box)) middle++;
                }
                float contact = 1 - (.375f * near + .125f * middle) / rays.Length;
                float sky = Interpolate(face, skylight, u, v).X;
                field[(y + j) * Size + x + i] = new(sky * (.36f * contact + .64f), contact);
            }
        });
    }

    public byte[] Encode(Vector3[] irradiance, ProbeVolume probes, bool redVariant)
    {
        if (field.Length == 0) throw new InvalidOperationException("Prepare the lightmap field before encoding.");
        byte[] raw = new byte[Size * Size * 8];
        foreach (var (face, rect) in rects)
        {
            int x = rect[0], y = rect[1], w = rect[2], h = rect[3];
            for (int j = -Padding; j < h + Padding; j++)
            for (int i = -Padding; i < w + Padding; i++)
            {
                int index = (y + j) * Size + x + i;
                var sample = field[index];
                Vector3 value = sample.Contact * Interpolate(face, irradiance, Texel(i, w), Texel(j, h));
                Span<byte> pixel = raw.AsSpan(index * 8, 8);
                BinaryPrimitives.WriteHalfLittleEndian(pixel, (Half)value.X);
                BinaryPrimitives.WriteHalfLittleEndian(pixel[2..], (Half)value.Y);
                BinaryPrimitives.WriteHalfLittleEndian(pixel[4..], (Half)value.Z);
                BinaryPrimitives.WriteHalfLittleEndian(pixel[6..], (Half)sample.Sky);
            }
        }
        using MemoryStream result = new();
        using (var gzip = new GZipStream(result, CompressionLevel.SmallestSize, leaveOpen: true))
        {
            gzip.Write(raw);
            probes.Write(gzip, redVariant);
        }
        return result.ToArray();
    }

    private static float Texel(int index, int size) => (float)Math.Clamp(index, 0, size - 1) / (size - 1);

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
