using System.Buffers.Binary;
using System.Numerics;

internal sealed class ProbeVolume
{
    private readonly ushort[] blue, red;

    public ProbeVolume(ProbeGrid grid, BakeGeometry geometry, Daylight daylight,
        List<Patch> patches, LightingSolution blueSolution, LightingSolution? redSolution = null)
    {
        grid.Validate();
        int nx = grid.Size[0], ny = grid.Size[1], nz = grid.Size[2], count = nx * ny * nz;
        Vector3 min = BakeGeometry.Vec(grid.Min), span = BakeGeometry.Vec(grid.Max) - min;
        blue = new ushort[count * 6 * 4];
        Vector3[]? redFlux = redSolution?.Emitted;
        red = redFlux is null ? [] : new ushort[blue.Length];
        Parallel.For(0, count, new ParallelOptions { MaxDegreeOfParallelism = Math.Min(8, Environment.ProcessorCount) }, i =>
        {
            int x = i % nx, y = i / nx % ny, z = i / (nx * ny);
            Vector3 point = min + span * new Vector3(x / (float)(nx - 1), y / (float)(ny - 1), z / (float)(nz - 1));
            if (!geometry.Exposed(point)) return;
            Span<float> sky = stackalloc float[6];
            daylight.OnAxes(point, sky);
            Span<Vector3> diffuseBlue = stackalloc Vector3[6];
            Span<Vector3> diffuseRed = stackalloc Vector3[6];
            diffuseBlue.Clear();
            diffuseRed.Clear();
            for (int j = 0; j < patches.Count; j++)
            {
                Patch patch = patches[j];
                Vector3 delta = patch.Point - point;
                float square = delta.LengthSquared();
                float cosine = -Vector3.Dot(patch.Normal, delta);
                if (cosine <= 0 || square < .001f || patch.Area / square < 1e-4f ||
                    (blueSolution.Emitted[j].LengthSquared() == 0 && (redFlux is null || redFlux[j].LengthSquared() == 0))) continue;
                float distance = MathF.Sqrt(square);
                Vector3 direction = delta / distance;
                if (geometry.Blocked(point, direction, distance - .0003f, target: patch.Box)) continue;
                float factor = cosine / (distance * (square + patch.Area / MathF.PI));
                for (int axis = 0; axis < 3; axis++)
                {
                    float component = direction[axis];
                    int face = axis * 2 + (component < 0 ? 1 : 0);
                    float weight = MathF.Abs(component) * factor;
                    diffuseBlue[face] += weight * blueSolution.Emitted[j];
                    if (redFlux is not null) diffuseRed[face] += weight * redFlux[j];
                }
            }
            for (int face = 0; face < 6; face++)
            {
                int offset = (face * count + i) * 4;
                Store(blue, offset, diffuseBlue[face], sky[face]);
                if (redFlux is not null) Store(red, offset, diffuseRed[face], sky[face]);
            }
        });
    }

    public void Write(Stream stream, bool redVariant)
    {
        ushort[] values = redVariant ? red : blue;
        byte[] bytes = new byte[values.Length * sizeof(ushort)];
        for (int i = 0; i < values.Length; i++)
            BinaryPrimitives.WriteUInt16LittleEndian(bytes.AsSpan(i * sizeof(ushort)), values[i]);
        stream.Write(bytes);
    }

    private static void Store(ushort[] voxels, int offset, Vector3 radiance, float sky)
    {
        voxels[offset] = BitConverter.HalfToUInt16Bits((Half)radiance.X);
        voxels[offset + 1] = BitConverter.HalfToUInt16Bits((Half)radiance.Y);
        voxels[offset + 2] = BitConverter.HalfToUInt16Bits((Half)radiance.Z);
        voxels[offset + 3] = BitConverter.HalfToUInt16Bits((Half)sky);
    }
}
