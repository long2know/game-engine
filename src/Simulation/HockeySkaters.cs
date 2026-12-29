using System.Numerics;

namespace LockNine;

public sealed partial class HockeyGame
{
    private static Vector2 Unit(Vector2 direction) => direction / MathF.Max(.0001f, direction.Length());

    private static Vector2 Inside(Vector2 point, float margin)
    {
        // The two straight sections join at a quarter-circle, not a square corner.
        var core = new Vector2(Length - Corner, Width - Corner);
        var closest = Vector2.Clamp(point, -core, core);
        var delta = point - closest;
        float r = Corner - margin;
        return delta.LengthSquared() <= r * r ? point : closest + Unit(delta) * r;
    }

    private static Vector2 Go(HockeyPlayer p, Vector2 target, float speed)
    {
        // Steer around the cage when a loose puck settles behind it.
        if (!p.Goalie && MathF.Abs(p.Z) < Post + .8f)
        {
            float end = MathF.CopySign(1, p.X);
            float x = end * p.X, to = end * target.X;
            if (x < Line && to > Line + Net || x > Line + Net && to < Line)
                target = new(end * (x < Line ? Line - .7f : Line + Net + .7f),
                    MathF.CopySign(Post + 1.2f, p.Z + target.Y * .4f));
        }
        var delta = target - p.Position;
        return delta * MathF.Min(speed / MathF.Max(.01f, delta.Length()), 3.8f);
    }

    private int Nearest(bool home, Vector2 spot, int except = -1)
    {
        int selected = -1;
        float best = float.MaxValue;
        for (int i = home ? 0 : 6; i < (home ? 5 : 11); i++)
        {
            var p = players[i];
            float cost = Vector2.DistanceSquared(p.Position, spot) + (p.Recovery > 22 ? 6 : 0);
            if (i == except || cost >= best) continue;
            best = cost;
            selected = i;
        }
        return selected;
    }

    private Vector2 Shape(HockeyPlayer p)
    {
        int dir = p.Home ? 1 : -1, side = p.Role % 2 == 0 ? 1 : -1;
        float depth = dir * puck.X, x, z;
        if (p.Home == HomePossession)
        {
            // Wings stretch the zone, then cut across the slot for a one-timer.
            if (p.Role == 0)
            {
                x = Math.Clamp(depth + 3, -17, 22);
                z = -puck.Y * .24f;
            }
            else if (p.Role < 3)
            {
                x = Math.Clamp(depth + (side * puck.Y > 4 ? -2 : 5), -15, 23.6f);
                z = side * Math.Clamp(10.5f - depth * .32f, 3.1f, 8.2f) + puck.Y * .13f;
            }
            else
            {
                x = Math.Clamp(depth - (side * puck.Y > 0 ? 8 : 11), -23, 12);
                z = side * 6.25f + puck.Y * .21f;
            }
        }
        else
        {
            x = p.Role switch
            {
                0 => Math.Clamp(depth - 2.4f, -19, 14),
                1 or 2 => Math.Clamp(depth - .8f, -15, 15),
                _ => Math.Clamp(depth - 10, -23.4f, 5)
            };
            z = p.Role switch
            {
                0 => puck.Y * .65f,
                1 or 2 => side * 6.2f + puck.Y * .24f,
                _ => spacing * side * Math.Clamp(4.2f + depth * .13f, 2.1f, 6.3f) + puck.Y * .18f
            };
        }
        return Go(p, new(dir * x, z), p.Home ? 8.45f : 7.9f);
    }

    private Vector2 GoalieMove(HockeyPlayer p)
    {
        int dir = p.Home ? 1 : -1;
        float depth = Line + dir * puck.X;
        float lateral = puck.Y * 1.65f / MathF.Max(2.4f, depth);
        if (Puck == HockeyPuck.Shot && velocity.X * dir < -1)
        {
            // Set the pads at release, then react to the shot's crossing point.
            if (touchTicks <= 9) return default;
            lateral = puck.Y + velocity.Y * (p.X - puck.X) / velocity.X;
        }
        float advance = Math.Clamp(.28f + depth * .09f, .3f, 1.12f);
        return Go(p, new(dir * (advance - Line), Math.Clamp(lateral, -.94f, .94f)), 4.4f);
    }

    private Vector2 MesaSkate(HockeyPlayer p)
    {
        var lane = new Vector2(-7, -p.Z * .48f);
        var gap = players[Nearest(true, p.Position)].Position - p.Position;
        if (gap.X is > -5 and < .5f && MathF.Abs(gap.Y) < 2.6f)
            lane.Y -= MathF.CopySign(5 - MathF.Abs(gap.Y), gap.Y);
        if (p.X < -Line + 2.4f) lane.X = 4;
        return Unit(lane) * 7.8f;
    }

    private void MesaDecision(HockeyPlayer p)
    {
        if (touchTicks < 17 || touchTicks % 6 != 0) return;
        float distance = Vector2.Distance(puck, new(-Line, 0));
        float pressure = Vector2.Distance(players[Nearest(true, puck)].Position, puck);
        if (puck.X > -Line + .4f && distance < (pressure < 2.7f ? 11.7f : 9.6f))
            Shoot(p, default);
        else if (((pressure < 3.1f || touchTicks >= 110) && passes < 3) || p.X < -Line + 1)
            PassTo(p, Receiver(p, default));
        else if (pressure < 3.2f && p.Recovery == 0)
            Deke(p, default);
    }

    private void Deke(HockeyPlayer p, Vector2 stick)
    {
        float gap = p.Z - players[Nearest(!p.Home, p.Position)].Z;
        p.Cut = MathF.CopySign(1, MathF.Abs(stick.Y) > .18f ? stick.Y : gap);
        p.Recovery = 64;
        p.Animate(HockeyPose.Deke, 24);
        p.Velocity.Y += p.Cut * 4.7f;
    }

    private void Check(HockeyPlayer p)
    {
        if (p.Recovery > 0) return;
        var direction = Unit(puck - p.Position);
        p.Animate(HockeyPose.Check, 21);
        p.Recovery = 42;
        p.Velocity = p.Velocity * .62f + direction * 3.7f;
        p.Yaw = MathF.Atan2(direction.Y, direction.X);
    }

    private void MovePlayers(Vector2 stick, bool sprint)
    {
        if (stick != default) glide = 21;
        var chase = Inside(puck + velocity * (Owner >= 0 ? .1f : .21f), .42f);
        int forecheck = Nearest(!HomePossession, chase);
        int support = Puck is HockeyPuck.Loose or HockeyPuck.Shot ? Nearest(HomePossession, chase) : -1;
        foreach (var p in players)
        {
            if (p.Goalie) p.Wish = GoalieMove(p);
            else if (p.Id == Target) p.Wish = Go(p, destination, 9.7f);
            else if (p.Id == Controlled && (glide > 0 || p.Id == Owner))
                p.Wish = stick * (sprint ? 10.75f : 7.45f);
            else if (p.Id == Owner) p.Wish = MesaSkate(p);
            else if (p.Role == 0 && p.Recovery > 0 && PhaseTick < DrawTicks + 40)
                p.Wish = new(p.Home ? -2 : 2, drawSide * (p.Home ? 4 : -4));
            else if (p.Id == forecheck || p.Id == support)
                p.Wish = Go(p, chase, p.Home ? 8.6f : 8.1f);
            else p.Wish = Shape(p);
        }
        foreach (var p in players)
        {
            bool coast = p.Id == Controlled && stick == default && (p.Id == Owner || glide > 0) && p.Id != Target;
            Skate(p, coast);
        }

        for (int i = 0; i < players.Length; i++)
        for (int j = i + 1; j < players.Length; j++)
        {
            var a = players[i];
            var b = players[j];
            var gap = b.Position - a.Position;
            if (gap.LengthSquared() >= .81f) continue;
            var n = gap == default ? Vector2.UnitY : Unit(gap);
            var shift = n * (.9f - gap.Length());
            if (!a.Goalie) a.Position -= shift * (b.Goalie ? 1 : .5f);
            if (!b.Goalie) b.Position += shift * (a.Goalie ? 1 : .5f);
        }
        foreach (var p in players)
        {
            var next = Inside(p.Position, .39f);
            float depth = MathF.Abs(next.X) - Line;
            if (depth is > -.39f and < Net + .39f && MathF.Abs(next.Y) < Post + .39f)
            {
                float side = Post + .39f - MathF.Abs(next.Y);
                if (side < MathF.Min(depth + .39f, Net + .39f - depth))
                    next.Y = MathF.CopySign(Post + .39f, next.Y);
                else next.X = MathF.CopySign(Line + (depth < Net * .5f ? -.39f : Net + .39f), next.X);
            }
            if (next == p.Position) continue;
            var normal = Unit(p.Position - next);
            p.Velocity -= normal * (1.16f * MathF.Max(0, Vector2.Dot(p.Velocity, normal)));
            p.Position = next;
        }
    }

    private void Skate(HockeyPlayer p, bool coast)
    {
        if (p.Goalie) p.Velocity = Vector2.Lerp(p.Velocity, p.Wish, .36f);
        else if (p.Pose == HockeyPose.Stop)
            p.Velocity = Unit(p.Velocity) * MathF.Max(0, p.Velocity.Length() - 48f / Hz);
        else if (p.Pose == HockeyPose.Check && p.PoseTick < 9) p.Velocity *= .982f;
        else if (coast) p.Velocity *= .985f;
        else
        {
            // An edge can scrub sideways speed faster than a stride builds forward speed.
            var forward = p.Wish == default ? Unit(p.Velocity) : Unit(p.Wish);
            float along = Vector2.Dot(p.Velocity, forward);
            var slip = p.Velocity - forward * along;
            float push = Math.Clamp(p.Wish.Length() - along, -21f / Hz, (along < 0 ? 21f : 15.8f) / Hz);
            p.Velocity += forward * push - Unit(slip) * MathF.Min(slip.Length(), 17.8f / Hz);
        }
        if (p.Velocity.LengthSquared() < .0025f) p.Velocity = default;
        p.Position += p.Velocity / Hz;
        p.Stride += p.Velocity.Length() / Hz;
        if (p.Pose is HockeyPose.Shoot or HockeyPose.Pass or HockeyPose.Check) return;
        bool marking = p.Home != HomePossession && Vector2.DistanceSquared(p.Position, puck) < 144;
        var look = p.Goalie || marking || (p.Velocity.LengthSquared() < .2f && !coast)
            ? puck - p.Position : p.Velocity;
        if (p.Goalie) look.X = (p.Home ? 1 : -1) * MathF.Max(2.1f, MathF.Abs(look.X));
        if (look == default) return;
        float change = MathF.Atan2(look.Y, look.X) - p.Yaw;
        p.Yaw += Math.Clamp(MathF.Atan2(MathF.Sin(change), MathF.Cos(change)), -.17f, .17f);
    }
}
