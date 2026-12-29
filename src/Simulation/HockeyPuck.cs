using System.Numerics;

namespace LockNine;

public sealed partial class HockeyGame
{
    private HockeyPlayer Receiver(HockeyPlayer passer, Vector2 aim)
    {
        int dir = passer.Home ? 1 : -1;
        float best = float.MinValue;
        var receiver = passer;
        foreach (var p in players)
        {
            if (p == passer || p.Goalie || p.Home != passer.Home) continue;
            var gap = p.Position - puck;
            float length = gap.Length();
            float score = aim == default
                ? dir * gap.X * .55f - length * .2f - MathF.Abs(p.Z) * .13f
                : Vector2.Dot(Unit(aim), Unit(gap)) * 15 - length * .09f;
            foreach (var defender in players)
            {
                if (defender.Home == p.Home) continue;
                var offset = defender.Position - puck;
                float along = Vector2.Dot(offset, gap) / MathF.Max(.01f, gap.LengthSquared());
                if (along is < .04f or > 1.16f) continue;
                float lane = (offset - gap * MathF.Min(1, along)).Length();
                score -= MathF.Max(0, 2.2f - lane) * (aim == default ? 3 : 1.1f);
            }
            if (score <= best) continue;
            best = score;
            receiver = p;
        }
        return receiver;
    }

    private void Release(HockeyPlayer p, HockeyPuck flight, float speed)
    {
        Puck = flight;
        velocity = Unit(destination - puck) * speed;
        lastTouch = p.Id;
        Owner = -1;
        touchTicks = 0;
        p.Yaw = MathF.Atan2(velocity.Y, velocity.X);
        p.Animate(flight == HockeyPuck.Pass ? HockeyPose.Pass : HockeyPose.Shoot, 19);
    }

    private void PassTo(HockeyPlayer passer, HockeyPlayer receiver)
    {
        Target = receiver.Id;
        if (receiver.Home) Controlled = Target;
        float lead = MathF.Min(.56f, Vector2.Distance(puck, receiver.Position) * .033f);
        destination = Inside(receiver.Position + receiver.Velocity * lead, .6f);
        passes++;
        Release(passer, HockeyPuck.Pass, 21.5f);
    }

    private void Shoot(HockeyPlayer shooter, Vector2 aim)
    {
        int dir = shooter.Home ? 1 : -1;
        var goalie = players[shooter.Home ? 11 : 5];
        float corner = MathF.CopySign(.92f, -goalie.Z);
        if (MathF.Abs(aim.Y) > .12f) corner = MathF.CopySign(.69f + .34f * MathF.Abs(aim.Y), aim.Y);
        float distance = Vector2.Distance(new(dir * Line, 0), puck);
        float gap = Vector2.Distance(players[Nearest(!shooter.Home, puck)].Position, puck);
        float spread = .08f + MathF.Max(0, distance - 9) * .055f + MathF.Max(0, 2 - gap) * .29f;
        if (!shooter.Home)
        {
            if (random.Next(3) == 0) corner = -corner;
            spread += .34f;
        }
        destination = new(dir * (Line + Radius), corner + (2 * random.NextSingle() - 1) * spread);
        Target = -1;
        float speed = 33 + MathF.Max(0, shooter.Vx * dir) * .4f;
        shotDuration = Math.Max(1, (int)(distance * Hz / speed));
        Release(shooter, HockeyPuck.Shot, speed);
    }

    private void Loose(HockeyEvent what)
    {
        Report(what);
        Puck = HockeyPuck.Loose;
        PuckY = Ice;
        Owner = Target = -1;
        queuedShot = 0;
    }

    private void Deflect(HockeyPlayer p)
    {
        float forward = p.Home ? 1 : -1;
        float across = MathF.CopySign(1, puck.Y - p.Z);
        if (p.Goalie)
        {
            p.Animate(HockeyPose.Save, 32);
            velocity = new(forward * 9.4f, across * 8.7f);
            Loose(HockeyEvent.Save);
        }
        else
        {
            velocity = new(forward * 5.1f, across * 5.8f);
            Loose(HockeyEvent.Block);
        }
        lastTouch = p.Id;
        touchTicks = 0;
    }

    private void Carry(HockeyPlayer carrier)
    {
        var forward = new Vector2(MathF.Cos(carrier.Yaw), MathF.Sin(carrier.Yaw));
        float across = .32f * MathF.Sin(carrier.Stride * 1.64f + touchTicks * .05f);
        if (carrier.Pose == HockeyPose.Deke)
            across = carrier.Cut * .64f * MathF.Sin(carrier.PoseTick * MathF.PI / 24);
        var blade = carrier.Position + forward * .94f + new Vector2(-forward.Y, forward.X) * across;
        var previous = puck;
        puck = Inside(Vector2.Lerp(puck, blade, .56f), Radius);
        velocity = carrier.Velocity;
        if (AtNet(previous)) return;

        foreach (var p in players)
        {
            if (p.Home == carrier.Home) continue;
            float distance = Vector2.Distance(p.Position, puck);
            if (p.Goalie)
            {
                if (distance > .75f) continue;
                Deflect(p);
                return;
            }
            if (touchTicks < 12 || carrier.Pose == HockeyPose.Deke) continue;
            bool manual = p.Id == Controlled;
            if (!manual && touchTicks > 22 && distance < 1.5f && p.ActionTicks == 0) Check(p);
            bool reaching = p.Pose == HockeyPose.Check && p.PoseTick is >= 1 and <= 11;
            if (!reaching && (p.Recovery > 0 || distance > .56f)) continue;
            if (distance > (manual ? 1.85f : 1.31f)) continue;
            carrier.Velocity *= .68f;
            carrier.Recovery = 35;
            Acquire(p);
            Report(HockeyEvent.Check);
            return;
        }
    }

    private void SlidePuck()
    {
        if (Puck == HockeyPuck.Shot)
            PuckY = Ice + .38f * MathF.Sin(MathF.PI * MathF.Min(1, .75f * touchTicks / shotDuration));
        // Subdivide fast shots so even the narrow red pipes remain solid at 60 Hz.
        int steps = Math.Max(1, (int)MathF.Ceiling(velocity.Length() / (Hz * .09f)));
        for (int i = 0; i < steps; i++)
        {
            var previous = puck;
            puck += velocity / (Hz * steps);
            var inside = Inside(puck, Radius);
            if (inside != puck)
            {
                Bounce(Unit(inside - puck), .84f, HockeyEvent.Boards);
                puck = inside;
            }
            if (AtNet(previous) && Phase == HockeyPhase.Goal) return;
            foreach (var p in players)
            {
                if (p.Id == lastTouch && touchTicks < 14) continue;
                float d = Vector2.DistanceSquared(p.Position, puck);
                if (p.Goalie)
                {
                    if (d > .46f) continue;
                    Deflect(p);
                }
                else if (Puck == HockeyPuck.Shot)
                {
                    if (d > .14f || p.Home == HomePossession) continue;
                    Deflect(p);
                }
                else
                {
                    if (Puck == HockeyPuck.Pass)
                    {
                        if (p.Id != Target && (p.Home == HomePossession || d > .38f)) continue;
                        if (d > 1.38f) continue;
                    }
                    else if (d > (p.Pose == HockeyPose.Check ? 2.25f : .96f)) continue;
                    bool oneTimer = queuedShot > 0 && p.Id == Target;
                    if (Puck == HockeyPuck.Pass && p.Home != HomePossession) Report(HockeyEvent.Intercept);
                    Acquire(p);
                    if (oneTimer)
                    {
                        Shoot(p, queuedAim);
                        Report(HockeyEvent.OneTimer);
                    }
                }
                return;
            }
        }
        velocity *= Puck == HockeyPuck.Loose ? .991f : .997f;
        if (Puck == HockeyPuck.Pass && Vector2.Dot(destination - puck, velocity) < 0)
            Loose(HockeyEvent.None);
    }

    private void Bounce(Vector2 normal, float restitution, HockeyEvent what)
    {
        float normalSpeed = MathF.Min(0, Vector2.Dot(velocity, normal));
        velocity -= (1 + restitution) * normalSpeed * normal;
        Loose(what);
    }

    private bool AtNet(Vector2 previous)
    {
        float x = MathF.Abs(puck.X), z = MathF.Abs(puck.Y);
        const float pipe = Radius + .055f;
        if (x < Line - pipe || x > Line + Net + pipe || z > Post + pipe) return false;
        float end = MathF.CopySign(1, puck.X), side = MathF.CopySign(1, puck.Y);
        var upright = new Vector2(end * Line, side * Post);
        if (Vector2.DistanceSquared(puck, upright) < pipe * pipe)
        {
            var normal = Unit(puck - upright);
            puck = upright + normal * pipe;
            Bounce(normal, .79f, HockeyEvent.Post);
            return true;
        }
        if (x < Line) return false;
        if (end * previous.X < Line && z < Post)
        {
            HomePossession = end > 0;
            if (HomePossession) HomeScore++;
            else AwayScore++;
            Phase = HockeyPhase.Goal;
            PhaseTick = 0;
            Owner = Target = -1;
            Puck = HockeyPuck.Net;
            puck.X = end * (Line + .76f);
            PuckY = Ice;
            velocity = default;
            foreach (var p in players)
            {
                p.Velocity = default;
                if (p.Home == HomePossession && !p.Goalie) p.Animate(HockeyPose.Celebrate);
            }
            return true;
        }
        // The net has a solid back and sides. A wraparound must enter from the ice.
        if (x - Line - Net > z - Post)
        {
            puck.X = end * (Line + Net + pipe);
            Bounce(new(end, 0), .37f, HockeyEvent.Boards);
        }
        else
        {
            puck.Y = side * (Post + pipe);
            Bounce(new(0, side), .46f, HockeyEvent.Boards);
        }
        return true;
    }
}
