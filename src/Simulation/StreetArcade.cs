namespace LockNine;

public sealed record StreetWalker(int Id, double X, double Z, double Dx, double Dz, double Run, double Pace, double Delay,
    double Phase, double TurnRadius = 0)
{
    internal bool Valid => Id > 0 && double.IsFinite(X) && double.IsFinite(Z) && Math.Abs(Dx) <= 1 && Math.Abs(Dz) <= 1 &&
        Run is >= 0 and <= 1000 && Pace is > 0 and <= 10 && Delay is > 0 and <= 60 && Phase is >= 0 and <= 2 &&
        TurnRadius is >= 0 and <= 1 && (TurnRadius == 0 || Run > 0);

    // Match the stopping time and return leg of Footpaths.collect.
    internal (double X, double Z) At(double seconds)
    {
        if (Run == 0) return (X, Z);
        var duration = Run / Pace;
        var leg = duration + Delay;
        var phase = (seconds + Phase * leg) % (2 * leg);
        var back = phase >= leg;
        var clock = back ? phase - leg : phase;
        double advance;
        var across = 0d;
        if (TurnRadius > 0)
        {
            advance = back ? Math.Max(0, Run - clock * Pace) : Math.Min(Run, clock * Pace);
            var t = Math.Clamp((clock - duration) / Delay, 0, 1);
            var (sin, cos) = Math.SinCos(Math.PI * t);
            var r = back ? -TurnRadius : TurnRadius;
            advance += r * sin;
            across = r * cos;
        }
        else
        {
            // Integrate the smoothstep speed ramp from the nearer stop.
            var s = Math.Min(clock, duration - clock);
            var distance = 0d;
            if (s > 0)
            {
                var ramp = Math.Min(.42, .18 * duration);
                var speed = Run / (duration - ramp);
                var t = s / ramp;
                distance = speed * (s >= ramp ? s - ramp / 2 : ramp * t * t * t * (1 - .5 * t));
            }
            var nearEnd = (clock > duration / 2) != back;
            advance = nearEnd ? Run - distance : distance;
        }
        return (X + Dx * advance - Dz * across, Z + Dz * advance + Dx * across);
    }
}

public sealed partial class RoadTraffic
{
    private enum Arcade { Off, Brawl, Outbreak }
    private enum Result { Playing, Clear, Dazed, NoRoom }
    private enum Effect { None, Punch, Pulse, Cure }

    private sealed class Challenger(int id, Transform pose, int stamina, int ready)
    {
        public readonly int Id = id;
        public Transform Pose = pose;
        public int Stamina = stamina, Ready = ready, Swing = -100, Stun = -100, Stuck;
        public double Travel;
    }

    private Arcade arcade;
    private Result outcome;
    private readonly List<Challenger> crowd = [];
    private int vitality, cleared, total, lastSwing, lastHurt, lastEffect;
    private Effect effect;
    private Transform origin, target;
    private bool hit;
    private int contested = -1;
    private bool Lost => outcome == Result.Dazed;

    private void ResetArcade()
    {
        // Pulling a driver out stops the lane, but the car only changes
        // hands after the bout. A cancelled round returns it to the driver.
        if (contested >= 0)
        {
            if (!DamageOf(contested).Wrecked)
            {
                cars[contested].Current = cars[contested].Current with { Taken = false };
                taken.Remove(contested);
            }
            contested = -1;
        }
        arcade = Arcade.Off;
        outcome = Result.Playing;
        crowd.Clear();
        cleared = total = 0;
        vitality = 5;
        lastSwing = lastHurt = lastEffect = -100;
        effect = Effect.None;
        hit = false;
    }

    private void ChangeMode(World world, int tick, Buttons buttons, StreetWalker[]? population)
    {
        if (buttons.HasFlag(Buttons.Explore))
        {
            ResetArcade();
            return;
        }
        var requested = buttons.HasFlag(Buttons.Outbreak) ? Arcade.Outbreak
            : buttons.HasFlag(Buttons.Brawl) ? Arcade.Brawl : Arcade.Off;
        if (requested == Arcade.Off) return;
        var stop = arcade == requested && outcome == Result.Playing;
        ResetArcade();
        if (stop) return;
        arcade = requested;
        if (arcade != Arcade.Outbreak) return;
        var player = world.Player;
        var local = new List<(double Distance, int Id, Transform Pose)>();
        foreach (var walker in population ?? [])
        {
            var (x, z) = walker.At((tick - 1) / (double)GameSession.TickRate);
            var d = double.Hypot(player.X - x, player.Z - z);
            if (d is < 1.6 or > 24 || !ClearFoot(world, null, x, player.Y, z, out var y)) continue;
            var p = new Transform(x, y, z, Math.Atan2(player.X - x, z - player.Z), 0);
            if (ClearLine(world, player, p, true)) local.Add((d, walker.Id, p));
        }
        foreach (var (_, id, pose) in local.OrderBy(p => p.Distance).Take(20))
            crowd.Add(new Challenger(id, pose, 1, tick + 112 + crowd.Count * 4));
        for (var i = crowd.Count; i < 12; i++)
        {
            if (!SpawnNearby(world, i, out var pose)) continue;
            crowd.Add(new Challenger(7000 + i, pose, 1, tick + 112 + i * 4));
        }
        total = crowd.Count;
        if (total == 0) outcome = Result.NoRoom;
    }

    private void StartRival(int tick, int car, Transform at)
    {
        contested = car;
        if (arcade == Arcade.Brawl) crowd.Clear();
        crowd.Add(new Challenger(-1 - car, at, arcade == Arcade.Brawl ? 3 : 1, tick + 62));
        total++;
        outcome = Result.Playing;
    }

    private bool ClearLine(World world, Transform a, Transform b, bool pulse)
    {
        var n = (int)Math.Ceiling(double.Hypot(b.X - a.X, b.Z - a.Z) / .24);
        for (var i = 1; i < n; i++)
        {
            var t = (double)i / n;
            var x = double.Lerp(a.X, b.X, t);
            var y = double.Lerp(a.Y, b.Y, t);
            var z = double.Lerp(a.Z, b.Z, t);
            if (world.Streets.Blocked(x, y + .71, z, .55, .075) ||
                !pulse && Blocks(new Body(x, y, z, .07))) return false;
        }
        return true;
    }

    // Every participant needs a street, room to turn, and an initial line
    // of sight. A bounded search also works in a narrow lane or near a bridge.
    private bool SpawnNearby(World world, int slot, out Transform pose)
    {
        var p = world.Player;
        for (var i = 0; i < 28; i++)
        {
            var yaw = p.Yaw + slot * 2.4 + i * .873;
            var distance = 5.2 + (slot * 7 + i * 3) % 13;
            var x = p.X + Math.Sin(yaw) * distance;
            var z = p.Z - Math.Cos(yaw) * distance;
            if (z < minZ || !ClearFoot(world, null, x, p.Y, z, out var y)) continue;
            pose = new(x, y, z, yaw + Math.PI, 0);
            if (crowd.Any(q => double.Hypot(x - q.Pose.X, z - q.Pose.Z) < 1.4)) continue;
            if (ClearLine(world, p, pose, true)) return true;
        }
        pose = default;
        return false;
    }

    private void Attack(World world, int tick, bool pulse)
    {
        var p = world.Player;
        var (s, c) = Math.SinCos(p.Yaw);
        var reach = pulse ? 25 : 1.97;
        var best = double.PositiveInfinity;
        Challenger? closest = null;
        foreach (var opponent in crowd)
        {
            if (opponent.Stamina <= 0) continue;
            var q = opponent.Pose;
            var dx = q.X - p.X;
            var dz = q.Z - p.Z;
            var distance = double.Hypot(dx, dz);
            var alignment = (s * dx - c * dz) / Math.Max(.01, distance);
            if (distance > reach || Math.Abs(q.Y - p.Y) > 1 || alignment < (pulse ? .66 : .21)) continue;
            var score = distance + (1 - alignment) * reach;
            if (score < best && ClearLine(world, p, q, pulse)) (best, closest) = (score, opponent);
        }
        lastEffect = lastSwing = tick;
        hit = closest != null;
        effect = pulse ? Effect.Pulse : Effect.Punch;
        origin = p with { Y = p.Y + (pulse ? 1.34 : 1.29) };
        target = origin with { X = p.X + reach * s, Z = p.Z - reach * c };
        if (closest == null) return;
        target = closest.Pose with { Y = closest.Pose.Y + 1.218 };
        closest.Stun = tick;
        closest.Ready = tick + 45;
        if (--closest.Stamina != 0) return;
        if (closest.Id < 0) contested = -1;
        cleared++;
        if (!pulse) effect = Effect.Cure;
        if (arcade == Arcade.Outbreak && cleared == total) outcome = Result.Clear;
    }

    private bool Approach(World world, Challenger actor, double yaw, double step)
    {
        var p = actor.Pose;
        foreach (var turn in Detours)
        {
            var x = p.X + Math.Sin(yaw + turn) * step;
            var z = p.Z - Math.Cos(yaw + turn) * step;
            if (z < minZ || !ClearFoot(world, null, x, p.Y, z, out var y)) continue;
            var clear = true;
            foreach (var q in crowd)
                if (actor != q && q.Stamina > 0 && double.Hypot(x - q.Pose.X, z - q.Pose.Z) < .67)
                {
                    clear = false;
                    break;
                }
            if (!clear) continue;
            actor.Pose = new(x, y, z, yaw, 0);
            actor.Travel += step;
            return true;
        }
        return false;
    }

    private static readonly double[] Detours = [0, .67, -.67, 1.41, -1.41];

    internal void Play(World world, int tick, TickInput input)
    {
        if (arcade == Arcade.Off || outcome != Result.Playing || DoorBusy) return;
        var p = world.Player;
        var mounted = world.Mounted;
        if (input.Buttons.HasFlag(Buttons.Attack) && tick - lastSwing >= (mounted ? 17 : 25) &&
            tick - lastHurt > 10 && (!mounted || arcade == Arcade.Outbreak))
            Attack(world, tick, mounted);
        for (var i = 0; i < crowd.Count; i++)
        {
            var actor = crowd[i];
            if (actor.Stamina == 0 || tick - actor.Stun < 24) continue;
            var q = actor.Pose;
            var yaw = Math.Atan2(p.X - q.X, q.Z - p.Z);
            var d = double.Hypot(p.X - q.X, p.Z - q.Z);
            actor.Pose = q with { Yaw = yaw };
            if (arcade == Arcade.Outbreak && (d > 39 || actor.Stuck > 180) && SpawnNearby(world, i, out var at))
            {
                actor.Pose = at;
                actor.Ready = tick + 90;
                actor.Stuck = 0;
                continue;
            }
            if (d > (mounted ? 1.56 : 1.12))
            {
                var speed = mounted ? 2.66 : 1.17 + .07 * (i % 5);
                actor.Stuck = Approach(world, actor, yaw, speed / GameSession.TickRate) ? 0 : actor.Stuck + 1;
            }
            if (d > (mounted ? 2.7 : 1.46) || tick < actor.Ready || tick - lastHurt < 68 ||
                Math.Abs(q.Y - p.Y) > .53 || !ClearLine(world, q, p, mounted)) continue;
            if (tick - actor.Swing > 24) actor.Swing = tick;
            if (tick - actor.Swing < 12) continue;
            lastHurt = tick;
            actor.Ready = tick + 90;
            if (--vitality == 0)
            {
                outcome = Result.Dazed;
                break;
            }
        }
    }

    public double[] Encounter(int tick)
    {
        if (arcade == Arcade.Off) return [];
        var data = new double[16 + 9 * crowd.Count];
        data[0] = (int)arcade;
        data[1] = (int)outcome;
        data[2] = vitality;
        data[3] = cleared;
        data[4] = total;
        data[5] = Math.Clamp((tick - lastSwing) / 24d, 0, 1);
        data[6] = Math.Max(0, 1 - (tick - lastHurt) / 29d);
        data[7] = lastEffect;
        data[8] = (int)effect;
        data[9] = hit ? 1 : 0;
        data[10] = origin.X;
        data[11] = origin.Y;
        data[12] = origin.Z;
        data[13] = target.X;
        data[14] = target.Y;
        data[15] = target.Z;
        var k = 16;
        foreach (var actor in crowd)
        {
            data[k++] = actor.Id;
            data[k++] = actor.Pose.X;
            data[k++] = actor.Pose.Y;
            data[k++] = actor.Pose.Z;
            data[k++] = actor.Pose.Yaw;
            data[k++] = actor.Travel;
            data[k++] = actor.Stamina;
            data[k++] = Math.Clamp((tick - actor.Swing) / 24d, 0, 1);
            data[k++] = Math.Max(0, 1 - (tick - actor.Stun) / 25d);
        }
        return data;
    }
}
