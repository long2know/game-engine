namespace LockNine;

public sealed record Breakable(string Id, double Resistance, string[]? Supports = null);

// Plans may be shared by several sessions. Only these per-world records
// change; the spatial index keeps its references through damage and reset.
internal sealed class Breakage
{
    internal sealed class Part(Breakable plan, Part[] supports)
    {
        public string Id => plan.Id;
        public bool Broken => damage == 1;
        public double Remaining => (1 - damage) * plan.Resistance;
        public bool Unsupported => supports.Length > 0 && supports.All(s => s.Broken);
        private int lastTick;
        private double damage, dx, dz;

        public void Reset() => (damage, lastTick, dx, dz) = (0, 0, 0, 0);

        public void Hit(World world, int tick, VehicleContact contact, double impact)
        {
            var first = damage == 0;
            damage = impact >= Remaining ? 1 : Math.Min(1, damage + impact / plan.Resistance);
            (lastTick, dx, dz) = (tick, contact.X, contact.Z);
            if (Broken || first) world.Emit(tick, Id, Broken ? "broken" : "cracked");
        }

        public void Write(Span<double> frame)
        {
            frame[0] = damage;
            frame[1] = lastTick;
            frame[2] = dx;
            frame[3] = dz;
        }
    }

    private readonly Dictionary<string, Part> byId = new(StringComparer.Ordinal);
    private readonly Part[] parts;
    public Part? Find(string id) => byId.GetValueOrDefault(id);

    public static void Validate(Scene scene)
    {
        if (scene.Rules != "exploration" || scene.Breakables is not { Length: <= 256 } plans)
            throw new InvalidDataException("Breakable scenery requires an exploration scene with at most 256 parts.");
        var solids = scene.Objects.Where(o => o.Solid && !o.Step && !o.Curb && !o.DynamicSolid)
            .Select(o => o.Id).ToHashSet(StringComparer.Ordinal);
        var seen = new HashSet<string>(StringComparer.Ordinal);
        foreach (var plan in plans)
        {
            if (plan == null || !solids.Contains(plan.Id) || !(plan.Resistance is >= 3 and <= 35))
                throw new InvalidDataException("Invalid breakable placement or impact resistance.");
            // Earlier references only: one ordered pass resolves a whole
            // collapse on the impact tick, with no cycles or recursion.
            if (plan.Supports is { } ids && (ids.Length == 0 || ids.Length > seen.Count ||
                ids.Any(id => !seen.Contains(id)) || ids.Distinct().Count() != ids.Length))
                throw new InvalidDataException($"Invalid supports for '{plan.Id}'. Declare each support once, before its load.");
            if (!seen.Add(plan.Id)) throw new InvalidDataException($"Duplicate breakable '{plan.Id}'.");
        }
    }

    public Breakage(Breakable[] plans)
    {
        parts = new Part[plans.Length];
        for (var i = 0; i < plans.Length; i++)
        {
            var plan = plans[i];
            var part = new Part(plan, plan.Supports?.Select(id => byId[id]).ToArray() ?? []);
            byId.Add(plan.Id, part);
            parts[i] = part;
        }
    }

    public void Reset()
    {
        foreach (var part in parts) part.Reset();
    }

    public void Strike(World world, int tick, Part target, VehicleContact contact, double impact)
    {
        target.Hit(world, tick, contact, impact);
        if (!target.Broken) return;
        foreach (var part in parts)
            if (!part.Broken && part.Unsupported) part.Hit(world, tick, contact, part.Remaining);
    }

    public double[] Frame()
    {
        var frame = new double[parts.Length * 4];
        for (var i = 0; i < parts.Length; i++) parts[i].Write(frame.AsSpan(i * 4, 4));
        return frame;
    }
}
