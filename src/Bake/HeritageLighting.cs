using System.IO.Compression;
using System.Numerics;

internal sealed record Lamp(float[] At, float[] Tint);
internal sealed record Interior(float[] Min, float[] Max)
{
    public bool Contains(Vector3 p) => p.X >= Min[0] && p.Y >= Min[1] && p.Z >= Min[2]
        && p.X <= Max[0] && p.Y <= Max[1] && p.Z <= Max[2];
}

internal sealed record HeritageLighting(Placement[] Objects, Dictionary<string, float[]> Albedo,
    Aperture[] Openings, Lamp[] Lamps, ProbeGrid[] Grids, Interior[] Bounds)
{
    public byte[] Bake(Scene scene, int bounces)
    {
        var source = scene.Sky ?? throw new InvalidDataException("Sky illumination is required for the baths.");
        // Average glazing transmission is used for diffuse transport; direct sun resolves individual panes live.
        var geometry = new BakeGeometry(scene.Sun with { Intensity = scene.Sun.Intensity * .78f },
            Objects.Where(p => p.Visible != false).Select(p => new Box(p, BakeGeometry.Vec(Albedo[p.Material]))));
        var sky = source with { Openings = Openings, Radiance = source.Radiance * .50f };
        var daylight = new Daylight(geometry, sky, 0);
        var (patches, _) = Transport.Discretize(geometry, daylight, .80f);
        patches.RemoveAll(p => !Bounds.Any(room => room.Contains(p.Point)));
        for (int i = 0; i < patches.Count; i++)
        {
            Patch patch = patches[i];
            Vector3 flux = patch.Direct;
            foreach (Lamp lamp in Lamps)
            {
                Vector3 ray = BakeGeometry.Vec(lamp.At) - patch.Point;
                float distance = ray.Length();
                if (distance is < .001f or > 5) continue;
                ray /= distance;
                float facing = Vector3.Dot(ray, patch.Normal);
                if (facing <= 0 || geometry.Blocked(patch.Point, ray, distance, patch.Box)) continue;
                float falloff = 1 - distance * distance / 25;
                flux += BakeGeometry.Vec(lamp.Tint) * (2.4f * facing * falloff * falloff / (.68f + distance * distance));
            }
            patches[i] = patch with { Direct = flux };
        }
        var links = Transport.Connect(patches, geometry);
        var solution = Transport.Solve(patches, links, bounces);
        using MemoryStream result = new();
        using (var gzip = new GZipStream(result, CompressionLevel.SmallestSize, leaveOpen: true))
        {
            foreach (var grid in Grids)
                new ProbeVolume(grid, geometry, daylight, patches, solution).Write(gzip, redVariant: false);
        }
        Console.WriteLine($"Heritage: {patches.Count} interior patches, {links.Count} visible links, " +
            $"{bounces} bounces, {Grids.Length} directional volumes ({result.Length} bytes).");
        return result.ToArray();
    }
}
