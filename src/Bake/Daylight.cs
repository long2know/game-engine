using System.Numerics;

internal sealed record Sky(float[] Tint, float Radiance, Aperture[] Openings, ProbeGrid Probes);
internal sealed record Aperture(string Id, float[] At, float[] HalfU, float[] HalfV, float Rise = 0);
internal sealed record ProbeGrid(float[] Min, float[] Max, int[] Size)
{
    public void Validate()
    {
        if (Min.Length != 3 || Max.Length != 3 || Size.Length != 3 ||
            Enumerable.Range(0, 3).Any(i => Size[i] is < 2 or > 32 || !float.IsFinite(Min[i]) ||
                !float.IsFinite(Max[i]) || Max[i] <= Min[i]))
            throw new InvalidDataException("Invalid W1 daylight probe volume.");
    }
}

internal sealed class Daylight
{
    private readonly Sample[][] openings;
    private readonly BakeGeometry geometry;
    private readonly float radiance;
    private readonly float waterLevel;
    public Vector3 Tint { get; }

    public Daylight(BakeGeometry geometry, Sky sky, float waterLevel)
    {
        this.geometry = geometry;
        this.waterLevel = waterLevel;
        if (!IsVector(sky.Tint) || sky.Tint.Any(v => v < 0) || !float.IsFinite(sky.Radiance) || sky.Radiance <= 0 ||
            sky.Openings.Length == 0 || sky.Openings.Select(o => o.Id).Distinct(StringComparer.Ordinal).Count() != sky.Openings.Length)
            throw new InvalidDataException("Invalid W1 sky illumination.");
        Tint = BakeGeometry.Vec(sky.Tint);
        radiance = sky.Radiance;
        openings = sky.Openings.Select(SampleAperture).ToArray();
    }

    private static Sample[] SampleAperture(Aperture aperture)
    {
        if (string.IsNullOrWhiteSpace(aperture.Id) || !IsVector(aperture.At) || !IsVector(aperture.HalfU) || !IsVector(aperture.HalfV))
            throw new InvalidDataException($"Sky aperture '{aperture.Id}' requires three finite vectors.");
        var u = BakeGeometry.Vec(aperture.HalfU);
        var v = BakeGeometry.Vec(aperture.HalfV);
        var cross = Vector3.Cross(u, v);
        if (!float.IsFinite(cross.LengthSquared()) || cross.LengthSquared() < 1e-4f ||
            MathF.Abs(Vector3.Dot(u, v)) > 1e-4f)
            throw new InvalidDataException($"Sky aperture '{aperture.Id}' must be an oriented rectangle.");
        var normal = Vector3.Normalize(cross);
        var center = BakeGeometry.Vec(aperture.At);
        int nx = Math.Clamp((int)MathF.Ceiling(2 * u.Length() / .32f), 3, 24);
        int ny = Math.Clamp((int)MathF.Ceiling(2 * v.Length() / .32f), 3, 24);
        float area = 4 * cross.Length() / (nx * ny);
        if (!float.IsFinite(aperture.Rise) || aperture.Rise < 0 || aperture.Rise > 2 * v.Length())
            throw new InvalidDataException($"Invalid arch rise for '{aperture.Id}'.");
        List<Sample> samples = new(nx * ny);
        for (int j = 0; j < ny; j++)
        for (int i = 0; i < nx; i++)
        {
            float s = (i + .29f + .42f * ((j * 7) % 13) / 12) / nx * 2 - 1;
            float t = (j + .29f + .42f * ((i * 11) % 13) / 12) / ny * 2 - 1;
            if (aperture.Rise > 0 && (1 - t) * v.Length() < aperture.Rise * (1 - MathF.Sqrt(1 - s * s))) continue;
            samples.Add(new(center + s * u + t * v, normal, area));
        }
        return samples.ToArray();
    }

    private static bool IsVector(float[] v) => v.Length == 3 && v.All(float.IsFinite);

    public float OnSurface(Vector3 point, Vector3 normal, Box owner)
    {
        // The small basin gathers diffuse skylight through its opening. The separate
        // transmitted-sun path lives in the water renderer, not in this bake.
        if (owner.Submerged) point.Y = waterLevel + .002f;
        float irradiance = 0;
        foreach (Sample[] aperture in openings)
        {
            float sum = 0;
            foreach (Sample sample in aperture)
            {
                if (!Ray(sample, point, out var direction, out float distance, out float flux)) continue;
                float cosine = Vector3.Dot(normal, direction);
                if (cosine > 0 && !geometry.Blocked(point, direction, distance - .0003f, owner))
                    sum += cosine * flux;
            }
            irradiance += MathF.Min(MathF.PI, sum);
        }
        return irradiance * radiance * (owner.Submerged ? .78f : 1);
    }

    public void OnAxes(Vector3 point, Span<float> axes)
    {
        axes.Clear();
        foreach (Sample[] aperture in openings)
        foreach (Sample sample in aperture)
        {
            if (!Ray(sample, point, out var direction, out float distance, out float flux) ||
                geometry.Blocked(point, direction, distance - .0003f)) continue;
            for (int axis = 0; axis < 3; axis++)
            {
                float component = direction[axis];
                axes[axis * 2 + (component < 0 ? 1 : 0)] += MathF.Abs(component) * flux;
            }
        }
        for (int i = 0; i < axes.Length; i++)
            axes[i] = radiance * MathF.Min(MathF.PI, axes[i]);
    }

    private static bool Ray(Sample sample, Vector3 point, out Vector3 direction, out float distance, out float flux)
    {
        var delta = sample.Point - point;
        float square = delta.LengthSquared();
        distance = MathF.Sqrt(square);
        direction = distance > .001f ? delta / distance : Vector3.Zero;
        float cosine = Vector3.Dot(direction, sample.Out);
        if (cosine <= 0)
        {
            flux = 0;
            return false;
        }
        // Finite sample area bounds the estimate against the opening plane.
        flux = cosine * sample.Area / (square + cosine * sample.Area / MathF.PI);
        return true;
    }

    private readonly record struct Sample(Vector3 Point, Vector3 Out, float Area);
}
