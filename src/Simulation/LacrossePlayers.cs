using System.Numerics;

namespace LockNine;

public sealed partial class LacrosseGame
{
    private static float Reach(LacrossePlayer p) => p.Role == LacrosseRole.Defense ? 2.32f : 1.58f;

    private int Closest(bool home, Vector2 spot, int except = -1)
    {
        float best = float.MaxValue;
        int id = -1;
        foreach (var p in players)
        {
            if (p.Home != home || p.Id == except || p.Role == LacrosseRole.Keeper) continue;
            var distance = Vector2.DistanceSquared(p.Position, spot);
            if (Vector2.DistanceSquared(Allowed(p, spot), spot) > 4) distance += 20000;
            if (distance >= best) continue;
            best = distance;
            id = p.Id;
        }
        return id;
    }

    // Four stay back, three stay up. Field players can run around either
    // cage, but not across the keeper's feet or through the bag of the net.
    private static Vector2 Allowed(LacrossePlayer p, Vector2 point)
    {
        float depth = Math.Clamp(Depth(p.Home, point.X), .28f, Length - .28f);
        if (p.Role == LacrosseRole.Attack) depth = MathF.Max(depth, Mid + .3f);
        if (p.Role == LacrosseRole.Defense) depth = MathF.Min(depth, Mid - .3f);
        point = At(p.Home, depth, Math.Clamp(point.Y, .28f - Width, Width - .28f));
        var goal = new Vector2(point.X < Mid ? Line : Length - Line, 0);
        var offset = point - goal;
        if (offset.LengthSquared() < (Crease + .19f) * (Crease + .19f))
            point = goal + (offset.LengthSquared() < .001f ? Vector2.UnitY : Unit(offset)) * (Crease + .19f);
        return point;
    }

    private void Opponent(LacrossePlayer p)
    {
        if (p.Role == LacrosseRole.Keeper)
        {
            if (held > 47) WindUp(p, false, default);
            return;
        }
        if (held < 19) return;
        var defender = players[Closest(true, p.Position)];
        bool close = Vector2.DistanceSquared(p.Position, defender.Position) < 9;
        if (p.X > Line + .85f && p.X < Line + 11.5f && MathF.Abs(p.Z) < 8 && held > 40)
        {
            float side = players[0].Z > 0 ? -1 : 1;
            if ((Tick / Hz + p.Number) % 3 == 0) side *= -1;
            WindUp(p, true, new(-1, side));
        }
        else if ((p.X < Line + 1 && held > 33) || (p.X > Mid - 1 && held > 66) ||
            (close && held > 49 && p.X > Line + 15))
            WindUp(p, false, default);
        else if (close && p.Cooldown == 0)
            Handle(p, p.Id % 2 == 0 ? Protect : Dodge, Unit(DriveTo(p) - p.Position));
    }

    private static Vector2 DriveTo(LacrossePlayer p)
    {
        float lane = p.Z > 0 ? 1 : -1;
        return At(p.Home, Length - Line - 5.5f, lane * (MathF.Abs(p.Z) > 12 ? 3 : 1.4f));
    }

    private Vector2 KeeperSpot(LacrossePlayer keeper)
    {
        float z = Ground.Y;
        float range = Depth(keeper.Home, Ground.X) - Line;
        float slide = Math.Clamp(z / MathF.Max(1, range) * 1.45f, -.72f, .72f);
        if (Ball == LacrosseBall.Shot && HomePossession != keeper.Home && flight >= 9)
            slide = Math.Clamp(landing.Y, -.76f, .76f);
        return At(keeper.Home, Line + .73f - .38f * MathF.Abs(slide), slide);
    }

    private Vector2 Shape(LacrossePlayer p)
    {
        float depth = Depth(p.Home, Ground.X);
        float sway = MathF.Sin(Tick * .023f + p.Number);
        int flank = p.Slot is 1 or 4 or 7 ? -1 : p.Slot is 3 or 5 or 8 ? 1 : 0;
        float cage = Length - Line;
        if (p.Home != HomePossession)
        {
            float line = p.Role switch
            {
                LacrosseRole.Defense => Math.Clamp(Line + (depth - Line) * .32f, Line + 3.7f, Line + 10),
                LacrosseRole.Midfield => Math.Clamp(depth - 5, Line + 9, Mid + 11),
                _ => Math.Clamp(depth + 2, Mid + 9, cage - 6),
            };
            float width = p.Role == LacrosseRole.Defense ? 6.2f : 10;
            return At(p.Home, line + 1.4f * Math.Abs(flank), flank * width + Ground.Y * .31f + sway * .55f);
        }
        // The low attack works from X behind the cage. When the ball gets
        // there the other two attackers cut into opposite shooting lanes.
        bool behind = depth > cage - 1;
        return p.Slot switch
        {
            <= 3 => At(p.Home, Math.Clamp(depth - 9, Line + 5, Mid - 2), flank * 12 + Ground.Y * .18f),
            <= 6 => At(p.Home, Math.Clamp(depth + (flank == 0 ? -3 : 6), 24, cage - 14) + 1.7f * sway,
                flank * 13 + Ground.Y * .24f + 2.2f * sway),
            7 => At(p.Home, cage - (behind ? 4 : 7) + sway, behind ? -3.8f : -9 + sway),
            8 => At(p.Home, cage + (behind ? -3.5f : 4.7f), behind ? 5 : 2.5f + 2.8f * sway),
            _ => At(p.Home, cage - (behind ? 6 : 8.3f) + 1.6f * sway, behind ? 1.4f : 2.4f * sway),
        };
    }

    private static Vector2 Steer(LacrossePlayer p, Vector2 spot, float speed)
    {
        var goal = new Vector2(p.X < Mid ? Line : Length - Line, 0);
        var toGoal = goal - p.Position;
        var path = spot - p.Position;
        if (p.Role != LacrosseRole.Keeper && toGoal.LengthSquared() < 55 &&
            Vector2.Dot(path, toGoal) > toGoal.LengthSquared() &&
            MathF.Abs(Vector2.Dot(Unit(path), new(-toGoal.Y, toGoal.X))) < Crease + .35f)
        {
            float side = MathF.Abs(p.Z) < .4f ? MathF.CopySign(1, spot.Y) : MathF.CopySign(1, p.Z);
            path = goal + new Vector2(0, side * (Crease + 1)) - p.Position;
        }
        return Unit(path) * MathF.Min(speed, path.Length() * 4.6f);
    }

    private void MovePlayers(Vector2 stick, bool sprint)
    {
        bool loose = Ball == LacrosseBall.Loose;
        var pressureAt = Owner < 0 ? Ground : players[Owner].Position + players[Owner].Velocity * .16f;
        int harbor = Closest(true, pressureAt), mesa = Closest(false, pressureAt);
        foreach (var p in players)
        {
            bool carrier = p.Id == Owner, keeper = p.Role == LacrosseRole.Keeper;
            bool chase = (loose || p.Home != HomePossession) && p.Id == (p.Home ? harbor : mesa);
            bool defense = !loose && !carrier && p.Home != HomePossession;
            bool receiver = Ball == LacrosseBall.Pass && p.Id == Target;
            bool manual = p.Id == Controlled && !keeper && (carrier || defense || loose);
            Vector2 wish;
            if (keeper) wish = carrier ? default : Steer(p, KeeperSpot(p), 2.75f);
            else if (p.Pose == LacrossePose.Dodge && p.Acting > 0) wish = Unit(p.Velocity) * 9.8f;
            else if (manual) wish = stick * (sprint ? 8.55f : 5.9f);
            else if (receiver) wish = Steer(p, landing, 7.8f);
            else if (carrier) wish = Steer(p, DriveTo(p), 7.25f);
            else if (chase) wish = Steer(p, pressureAt, 7.4f);
            else wish = Steer(p, Shape(p), defense ? 6.5f : 6.1f);

            if (p.Acting > 0) wish *= p.Pose switch
            {
                LacrossePose.Protect => .74f,
                LacrossePose.Ready => .2f,
                LacrossePose.Check => .52f,
                LacrossePose.Shoot or LacrossePose.Pass => .4f,
                _ => 1,
            };
            var change = wish - p.Velocity;
            float limit = Dt * (keeper ? 35 : 27);
            p.Velocity += change.LengthSquared() <= limit * limit ? change : Unit(change) * limit;
            p.Position += p.Velocity * Dt;
            p.Stride += p.Velocity.Length() * Dt;

            var face = keeper && !carrier || receiver || defense && Vector2.DistanceSquared(p.Position, Ground) < 25
                ? Ground - p.Position : p.Velocity;
            if (p.Pose is LacrossePose.Pass or LacrossePose.Shoot && p.Acting > 0)
                face = landing - p.Position;
            else if (face.LengthSquared() < .16f)
                face = carrier ? At(p.Home, Length - Line, 0) - p.Position : Ground - p.Position;
            if (face.LengthSquared() > .02f)
            {
                float delta = MathF.Atan2(face.Y, face.X) - p.Yaw;
                p.Yaw += Math.Clamp(MathF.Atan2(MathF.Sin(delta), MathF.Cos(delta)), -.29f, .29f);
            }
            if (p.Acting == 0) p.Animate(carrier ? LacrossePose.Cradle :
                p.Velocity.LengthSquared() > .05f ? LacrossePose.Run : LacrossePose.Ready);
        }
        for (int i = 0; i < players.Length; i++)
        {
            var p = players[i];
            if (p.Role == LacrosseRole.Keeper) continue;
            for (int j = i + 1; j < players.Length; j++)
            {
                var q = players[j];
                if (q.Role == LacrosseRole.Keeper) continue;
                var delta = p.Position - q.Position;
                float gap = p.Pose == LacrossePose.Dodge || q.Pose == LacrossePose.Dodge ? .47f : .72f;
                if (delta.LengthSquared() >= gap * gap) continue;
                var push = (delta == default ? Vector2.UnitY : Unit(delta)) * (.5f * (gap - delta.Length()));
                p.Position += push;
                q.Position -= push;
            }
            var allowed = Allowed(p, p.Position);
            var normal = Unit(allowed - p.Position);
            p.Velocity -= normal * MathF.Min(0, Vector2.Dot(p.Velocity, normal));
            p.Position = allowed;
        }
        foreach (var p in players)
        {
            if (Owner < 0 || p.Home == HomePossession || p.Id == Controlled || p.Role == LacrosseRole.Keeper ||
                players[Owner].Role == LacrosseRole.Keeper || p.Cooldown > 0 ||
                Vector2.Distance(p.Position, players[Owner].Position) > Reach(p) + .42f)
                p.Pressure = 0;
            else if (++p.Pressure >= 27 && held > (p.Home ? 23 : 37)) Check(p);
        }
    }

    private void Check(LacrossePlayer p)
    {
        if (p.Cooldown > 0 || p.Role == LacrosseRole.Keeper) return;
        var carrier = players[Owner];
        var delta = p.Position - carrier.Position;
        p.Cooldown = 42;
        p.Animate(LacrossePose.Check, 18);
        p.Yaw = MathF.Atan2(-delta.Y, -delta.X);
        if (delta.Length() > Reach(p) || carrier.Role == LacrosseRole.Keeper) return;
        if (carrier.Pose is LacrossePose.Dodge or LacrossePose.Protect)
        {
            Report(LacrosseEvent.Protected);
            return;
        }
        var direction = Unit(delta);
        var point = carrier.Position + direction * .6f;
        carrier.Animate(LacrossePose.Ready, 20);
        LastTouch = p.Id;
        Loose(new(point.X, 1.05f, point.Y), new(direction.X * 4.3f, -1.8f, direction.Y * 4.3f));
        Report(LacrosseEvent.Check);
    }
}
