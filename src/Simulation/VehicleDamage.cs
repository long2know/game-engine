namespace LockNine;

public enum ImpactSide { Front, Rear, Left, Right }

// Normal points from the moving chassis into the surface it met. Unsupported
// terrain and the edge of a district stop travel but have no impact normal.
internal readonly record struct VehicleContact(double X, double Z, int Other = -2, double Approach = 0, Breakage.Part? Part = null)
{
    public static VehicleContact Against(Transform pose, double width, double length, double x, double z,
        double axleX, double axleZ, int other, double speed)
    {
        var (s, c) = Math.SinCos(pose.Yaw);
        var dx = pose.X - x;
        var dz = pose.Z - z;
        var side = dx * c + dz * s;
        var along = dx * s - dz * c;
        var gapX = Math.Abs(side) - width / 2 - Math.Abs(axleX * c + axleZ * s);
        var gapZ = Math.Abs(along) - length / 2 - Math.Abs(axleX * s - axleZ * c);
        if (gapX > gapZ) return new(Math.Sign(side) * c, Math.Sign(side) * s, other);
        return new(Math.Sign(along) * s, -Math.Sign(along) * c, other, -Math.Sign(along) * speed);
    }

    public double ClosingSpeed(double dx, double dz) => X * dx + Z * dz + Approach;
}

public readonly record struct VehicleDamage(double Damage, double Front, double Rear, double Left, double Right,
    int HitTick, double Impact, ImpactSide Side, Transform At, int WreckTick, double PreviousPanel)
{
    public bool Wrecked => WreckTick > 0;

    internal TickInput Limit(TickInput input) => Damage > .5 && input.Forward > 0
        ? input with { Forward = Math.Min(input.Forward, 1 - 1.18 * (Damage - .5)) }
        : input;

    internal VehicleDamage Strike(int tick, Transform at, double x, double z, double impact, double scale = 1)
    {
        if (Wrecked || impact < 3 || HitTick > 0 && tick - HitTick < 10) return this;
        var (s, c) = Math.SinCos(at.Yaw);
        var across = x * c + z * s;
        var along = x * s - z * c;
        var side = Math.Abs(across) > Math.Abs(along)
            ? across < 0 ? ImpactSide.Left : ImpactSide.Right
            : along < 0 ? ImpactSide.Rear : ImpactSide.Front;
        var loss = scale * (impact - 2.5) * (.012 + .0006 * impact);
        var damage = Math.Min(1, Damage + loss);
        var previous = side switch
        {
            ImpactSide.Front => Front, ImpactSide.Rear => Rear, ImpactSide.Left => Left, _ => Right,
        };
        double Panel(double current, ImpactSide zone) => zone == side ? Math.Min(1, current + 1.72 * loss) : current;
        return new(damage, Panel(Front, ImpactSide.Front), Panel(Rear, ImpactSide.Rear),
            Panel(Left, ImpactSide.Left), Panel(Right, ImpactSide.Right), tick, impact, side, at, damage >= 1 ? tick : 0, previous);
    }

    internal const int Stride = 15;
    internal void Write(Span<double> frame, int id)
    {
        frame[0] = id;
        frame[1] = Damage;
        frame[2] = Front;
        frame[3] = Rear;
        frame[4] = Left;
        frame[5] = Right;
        frame[6] = HitTick;
        frame[7] = Impact;
        frame[8] = (int)Side;
        frame[9] = At.X;
        frame[10] = At.Y;
        frame[11] = At.Z;
        frame[12] = At.Yaw;
        frame[13] = WreckTick;
        frame[14] = PreviousPanel;
    }
}

public sealed partial class RoadTraffic
{
    private readonly Dictionary<int, VehicleDamage> damage = [];
    public VehicleDamage DamageOf(int index) => damage.GetValueOrDefault(index);

    internal void Strike(int index, int tick, Transform pose, double x, double z, double impact, bool struck)
    {
        var state = DamageOf(index).Strike(tick, pose, x, z, impact, struck ? .82 : 1);
        if (state.HitTick != tick) return;
        damage[index] = state;
        var car = cars[index];
        if (state.Wrecked && !car.Current.Taken) taken.Add(index);
        car.Current = car.Current with { Speed = 0, Braking = true, Taken = state.Wrecked || car.Current.Taken };
    }

    internal int DamageCount => damage.Count;
    internal void WriteDamage(double[] frame, int offset)
    {
        foreach (var (id, state) in damage)
        {
            state.Write(frame.AsSpan(offset), id);
            offset += VehicleDamage.Stride;
        }
    }
}
