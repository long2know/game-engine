using System.Numerics;
using static LockNine.SoccerRole;
using static LockNine.SoccerPose;

namespace LockNine;

public sealed partial class SoccerGame
{
    private int Nearest(bool home, Vector2 point, int except = -1)
    {
        float best = float.MaxValue;
        int selected = -1;
        foreach (var p in players)
        {
            if (p.Home != home || p.Role == GK || p.Id == except) continue;
            float distance = Vector2.DistanceSquared(point, p.Position);
            if (p.Pose is Fall or Slide || p.Cooldown > 0) distance += 100;
            if (distance >= best) continue;
            best = distance;
            selected = p.Id;
        }
        return selected;
    }

    private float OffsideLine(bool attackingHome)
    {
        float last = 0, second = 0;
        foreach (var p in players)
        {
            if (p.Home == attackingHome) continue;
            float x = Depth(attackingHome, p.X);
            if (x > last) (second, last) = (last, x);
            else if (x > second) second = x;
        }
        return MathF.Max(Length / 2, MathF.Max(second, Depth(attackingHome, BallX)));
    }

    private static Vector2 Go(SoccerPlayer p, Vector2 point, float speed)
    {
        var delta = point - p.Position;
        return delta * (speed / MathF.Max(1.2f, delta.Length()));
    }

    private void MovePlayers(Vector2 stick, bool sprint)
    {
        var chase = InField(ball + velocity * (Owner < 0 ? .28f : .08f));
        int press = inHands ? -1 : Nearest(!HomePossession, chase);
        int support = Owner < 0 && TargetId < 0 ? Nearest(HomePossession, chase) : TargetId;
        float line = OffsideLine(HomePossession);
        // Resolve both sides' intentions before moving anyone.
        foreach (var p in players)
        {
            if (p.ActionTicks > 0 && p.Id != Owner) continue;
            if (p.Id == Owner)
                p.Wish = inHands ? default : p.Home ? stick * (sprint ? 8.15f : 5.7f) : MesaRun(p);
            else if (p.Id == TargetId)
                p.Wish = Go(p, landing, 8.4f);
            else if (p.Role == GK)
                p.Wish = KeeperMove(p);
            else if (p.Id == Controlled && stick != default)
                p.Wish = stick * (sprint ? 8.9f : 6.4f);
            else if (p.Id == press || p.Id == support)
                p.Wish = Go(p, chase, p.Home ? 7.45f : 6.85f);
            else
                p.Wish = Shape(p, line);
        }
        foreach (var p in players)
        {
            if (p.ActionTicks > 0 && p.Id == Owner && p.Pose == Tackle)
                p.Velocity = Vector2.Lerp(p.Velocity, p.Wish, .1f);
            else if (p.ActionTicks > 0)
                p.Velocity *= p.Pose switch { Slide => .95f, Dive => .98f, Tackle => .91f, _ => .83f };
            else
            {
                p.Velocity = Vector2.Lerp(p.Velocity, p.Wish, .19f);
                bool moving = p.Velocity.LengthSquared() > .15f;
                var look = moving && (p.Role != GK || Owner == p.Id) ? p.Velocity : ball - p.Position;
                if (p.Id != Owner || moving) p.Yaw = MathF.Atan2(look.X, look.Y);
                p.Animate(p.Id == Owner ? inHands ? Save : SoccerPose.Dribble : moving ? Move : Idle);
            }
            var previous = p.Position;
            p.Position = InField(p.Position + p.Velocity / Hz);
            p.Stride += Vector2.Distance(previous, p.Position);
        }
        Separate();
    }

    private void Separate()
    {
        for (int i = 0; i < players.Length; i++)
        for (int j = i + 1; j < players.Length; j++)
        {
            var a = players[i];
            var b = players[j];
            var gap = b.Position - a.Position;
            if (gap.LengthSquared() >= .64f || a.Pose is Slide or Dive || b.Pose is Slide or Dive) continue;
            var shift = gap.LengthSquared() > .0001f ? Unit(gap) * (.8f - gap.Length()) / 2 : new Vector2(0, .4f);
            a.Position = InField(a.Position - shift);
            b.Position = InField(b.Position + shift);
        }
    }

    private Vector2 Shape(SoccerPlayer p, float line)
    {
        bool attacking = p.Home == HomePossession;
        float progress = Depth(p.Home, BallX);
        // Leave the keeper room to distribute rather than chasing the ball
        // down to the six-yard line while it is safely in their hands.
        if (attacking) progress = MathF.Max(progress, inHands ? 36 : 25);
        else if (inHands) progress = MathF.Min(progress, 76);
        float x = p.Role switch
        {
            CB => progress * .64f - 9,
            FB => progress * .67f - (attacking ? 1 : 7),
            DM => progress * .72f + (attacking ? 4 : 1),
            CM => progress * .7f + (attacking ? 15 : 8),
            AM => progress * .7f + (attacking ? 23 : 13),
            WG => progress * .7f + (p.Home ? 28 : 19) - (attacking ? 0 : 10),
            _ => progress * .68f + (attacking ? 35 : 26)
        };
        if (attacking) x = MathF.Min(x, line - 1);
        float width = attacking ? .95f : .72f;
        if (progress > 80 && p.Role is WG or ST) width *= .62f;
        float z = Formation(p).Z * width + BallZ * .23f;
        var zone = At(p.Home, Math.Clamp(x, 5, 99), Math.Clamp(z, -30, 30));
        if (!attacking && p.Role is CB or FB or DM)
        {
            var mark = players[Nearest(!p.Home, zone)];
            if (Vector2.DistanceSquared(zone, mark.Position) < 144)
                zone = Vector2.Lerp(zone, mark.Position - new Vector2(Direction(p.Home) * 2, 0), .62f);
        }
        return Go(p, zone, attacking ? 6.25f : 6.8f);
    }

    private Vector2 MesaRun(SoccerPlayer p)
    {
        var drive = new Vector2(-6, Math.Clamp(-p.Z * .28f, -4, 4));
        foreach (var opponent in players)
        {
            if (!opponent.Home) continue;
            var gap = opponent.Position - p.Position;
            if (gap.X is > -5 and < 1 && MathF.Abs(gap.Y) < 3)
                drive.Y -= MathF.CopySign(4 - MathF.Abs(gap.Y), gap.Y);
        }
        return Unit(drive) * 6.45f;
    }

    private void MesaDecision(SoccerPlayer p)
    {
        if (touchTick < 21) return;
        float pressure = Vector2.Distance(players[Nearest(true, ball)].Position, ball);
        if (p.Role == GK)
        {
            if (touchTick >= Hz) Kick(Pass, default);
        }
        else if (p.X < (pressure < 4 ? 23 : 17) && MathF.Abs(p.Z) < 13)
            Kick(Shoot, default);
        else if (p.X < 19 && MathF.Abs(p.Z) >= 13)
            Kick(Cross, default);
        else if (pressure < 3.3f || touchTick > 2 * Hz && p.X > 30)
            Kick(p.X > 35 && random.Next(3) == 0 ? Through : Pass, default);
    }

    private Vector2 KeeperMove(SoccerPlayer p)
    {
        float depth = Depth(p.Home, BallX);
        float advance = Math.Clamp(depth * .11f, 1.4f, 5);
        if (Shot && HomePossession != p.Home && velocity.X * Direction(p.Home) < -1)
        {
            float time = (p.X - BallX) / velocity.X;
            float offset = BallZ + velocity.Y * time - p.Z;
            if (touchTick >= 11 && time is > 0 and < .29f && MathF.Abs(offset) is > .65f and < 5.5f)
            {
                p.Animate(Dive, 30);
                p.Velocity = new(.35f * Direction(p.Home), Math.Clamp(offset * 5, -5.1f, 5.1f));
            }
            return default;
        }
        if (p.Id != LastTouch && (Owner < 0 || HomePossession != p.Home) && depth < 10 && MathF.Abs(BallZ) < 8)
            return Go(p, ball, 5.85f);
        float z = Math.Clamp(BallZ * advance / MathF.Max(1, depth), -3.15f, 3.15f);
        return Go(p, At(p.Home, advance, z), 5.5f);
    }

    private void Challenge(SoccerPlayer p, Vector2 stick, bool slide)
    {
        if (p.Cooldown > 0 || p.ActionTicks > 0) return;
        var direction = Unit(ball - p.Position);
        if (slide && stick != default && Vector2.DistanceSquared(ball, p.Position) > 5)
            direction = Unit(stick);
        p.Animate(slide ? Slide : Tackle, slide ? 43 : 16);
        p.Cooldown = slide ? 75 : 30;
        p.Velocity = direction * (slide ? 10 : 3.2f);
        p.Yaw = MathF.Atan2(direction.X, direction.Y);
    }

    private void Dribble(SoccerPlayer carrier)
    {
        var previous = ball;
        var forward = new Vector2(MathF.Sin(carrier.Yaw), MathF.Cos(carrier.Yaw));
        float touch = .61f + carrier.Velocity.Length() * (.03f + .018f * MathF.Sin(carrier.Stride * 3));
        ball = Vector2.Lerp(ball, carrier.Position + forward * (inHands ? .33f : touch), .45f);
        velocity = carrier.Velocity;
        if (Boundary(previous) || inHands || touchTick < 10) return;
        foreach (var p in players)
        {
            if (p.Home == carrier.Home || p.Pose == Fall) continue;
            float distance = Vector2.Distance(p.Position, ball);
            if (p.Role == GK && InBox(p.Home, ball) && distance < 1.23f)
            {
                Acquire(p, true);
                return;
            }
            if (p.ActionTicks == 0 && p.Cooldown == 0 && touchTick > 18 && distance < (p.Id == Controlled ? .8f : 1.09f))
                Challenge(p, default, p.Id != Controlled && distance > 1 && random.Next(7) == 0);
            bool slide = p.Pose == Slide && p.PoseTick < 19;
            bool tackle = p.Pose == Tackle && p.PoseTick < 10;
            if (!slide && !tackle && p.Cooldown > 0) continue;
            if (slide && distance > 1.05f && Vector2.DistanceSquared(p.Position, carrier.Position) < 1.15f)
            {
                Ready(InBox(p.Home, carrier.Position) ? SoccerRestart.Penalty : SoccerRestart.FreeKick,
                    carrier.Home, carrier.Position);
                return;
            }
            if (distance > (slide ? 1.38f : tackle ? 1.27f : .62f)) continue;
            carrier.Velocity *= .25f;
            carrier.Cooldown = 36;
            if (slide)
            {
                carrier.Animate(Fall, 36);
                Deflect(p, Unit(p.Velocity) * 7, 1.25f);
            }
            else Acquire(p);
            return;
        }
    }
}
