namespace LockNine;

public sealed class DoorState(SlidingDoor door)
{
    private const double Depth = .10;
    private const double Reach = 2.4;
    private const int TravelTicks = 48;
    private readonly double cosine = Math.Cos(door.Yaw);
    private readonly double sine = Math.Sin(door.Yaw);
    private int travel;
    private bool NormalX => door.Axis == "x";

    public string Id => door.Id;
    public bool Open { get; private set; }
    public double Previous { get; private set; }
    public double Current { get; private set; }

    // Open is the destination. Reserve the whole sweep until both leaves have cleared it.
    internal bool Blocking => travel < TravelTicks;
    internal Placement Barrier => new(Id, [door.At[0], door.At[1] + door.Height / 2, door.At[2]],
        NormalX ? [Depth, door.Height, door.Width] : [door.Width, door.Height, Depth], true, false, door.Yaw);

    private (double Normal, double Lateral) ToLocal(double x, double z)
    {
        var localX = x * cosine - z * sine;
        var localZ = x * sine + z * cosine;
        return NormalX ? (localX, localZ) : (localZ, localX);
    }

    internal double? AimDistance(Transform player, double eyeHeight, double radius)
    {
        var (gap, offset) = ToLocal(door.At[0] - player.X, door.At[2] - player.Z);
        if (Math.Abs(gap) > Reach) return null;
        if (Open)
        {
            // Match the collider's rounded corners even mid-jump or on reversal.
            var depthGap = Math.Max(0, Math.Abs(gap) - Depth / 2);
            var sideGap = Math.Max(0, Math.Abs(offset) - door.Width / 2);
            if (depthGap * depthGap + sideGap * sideGap <= radius * radius) return null;
        }

        var horizontal = Math.Cos(player.Pitch);
        var (facing, across) = ToLocal(Math.Sin(player.Yaw) * horizontal, -Math.Cos(player.Yaw) * horizontal);
        if (Math.Abs(facing) < .5) return null;
        var distance = gap / facing;
        if (distance <= 0 || distance > Reach) return null;
        var lateral = offset - across * distance;
        var height = player.Y + eyeHeight + Math.Sin(player.Pitch) * distance - door.At[1];
        return Math.Abs(lateral) <= door.Width / 2 && height >= 0 && height <= door.Height ? distance : null;
    }

    internal void Reset() => (travel, Open, Previous, Current) = (0, false, 0, 0);
    internal void SyncPose() => Previous = Current;

    internal void Step(bool toggle)
    {
        SyncPose();
        if (toggle) Open = !Open;
        travel = Math.Clamp(travel + (Open ? 1 : -1), 0, TravelTicks);
        var t = (double)travel / TravelTicks;
        Current = t * t * (3 - 2 * t);
    }
}
