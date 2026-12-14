using System.Numerics;

namespace LockNine;

internal sealed class SphereBody(Vector3 position, float radius, float inverseMass, float restitution, int layer, int mask)
{
    public Vector3 Position { get; set; } = position;
    public Vector3 Velocity { get; set; }
    public bool Grounded { get; set; }
    public float Radius { get; } = radius;
    public float InverseMass { get; } = inverseMass;
    public float Restitution { get; } = restitution;
    public int Layer { get; } = layer;
    public int Mask { get; } = mask;
    public bool CanContact(SphereBody other) => (Mask & other.Layer) != 0 && (other.Mask & Layer) != 0;
}

internal sealed class SphereSolver(SphereCast staticWorld)
{
    private const float ContactSlack = .0004f;
    private const float TimeEpsilon = 1e-6f;

    public bool Advance(IReadOnlyList<SphereBody> bodies, float remaining, Action<SphereBody, SphereBody> onContact)
    {
        for (int iteration = 0; iteration < 16 && remaining > TimeEpsilon; iteration++)
        {
            Sweep? first = null;
            SphereBody? hitBody = null, other = null;
            for (int i = 0; i < bodies.Count; i++)
            {
                var a = bodies[i];
                if (staticWorld.First(a.Position, a.Velocity * remaining, a.Radius, first?.Fraction ?? 1) is { } hit &&
                    (first is null || hit.Fraction < first.Value.Fraction))
                    (first, hitBody, other) = (hit, a, null);
                for (int j = i + 1; j < bodies.Count; j++)
                {
                    var b = bodies[j];
                    if (!a.CanContact(b)) continue;
                    var diff = a.Position - b.Position;
                    var change = (a.Velocity - b.Velocity) * remaining;
                    if (SphereCast.Pair(diff, change, a.Radius + b.Radius, first?.Fraction ?? 1) is { } pair &&
                        (first is null || pair.Fraction < first.Value.Fraction))
                        (first, hitBody, other) = (pair, a, b);
                }
            }
            float moved = remaining * (first?.Fraction ?? 1);
            foreach (var body in bodies) body.Position += moved * body.Velocity;
            remaining -= moved;
            if (first is not { } contact || hitBody is null) return true;
            if (Resolve(hitBody, other, contact.Normal) && other is not null) onContact(hitBody, other);
        }
        return remaining <= TimeEpsilon;
    }

    private static bool Resolve(SphereBody a, SphereBody? b, Vector3 normal)
    {
        float relative = Vector3.Dot(a.Velocity - (b?.Velocity ?? Vector3.Zero), normal);
        if (relative >= 0) return false;
        if (b is null)
        {
            float restitution = relative < -.55f ? a.Restitution : 0;
            a.Grounded |= normal.Y > .6f;
            a.Velocity -= (1 + restitution) * relative * normal;
            a.Position += ContactSlack * normal;
        }
        else
        {
            float inverseMass = a.InverseMass + b.InverseMass;
            float impulse = -(1 + MathF.Min(a.Restitution, b.Restitution)) * relative / inverseMass;
            a.Velocity += impulse * a.InverseMass * normal;
            b.Velocity -= impulse * b.InverseMass * normal;
            a.Position += ContactSlack * (a.InverseMass / inverseMass) * normal;
            b.Position -= ContactSlack * (b.InverseMass / inverseMass) * normal;
        }
        return true;
    }
}
