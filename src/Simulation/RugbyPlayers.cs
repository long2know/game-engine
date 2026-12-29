using System.Numerics;

namespace LockNine;

public sealed partial class RugbyGame
{
    private int Nearest(bool home, Vector2 spot, int except = -1)
    {
        int selected = -1;
        float best = float.MaxValue;
        foreach (var p in players)
        {
            if (home != p.Home || p.Id == except || (offside & (1 << p.Id)) != 0) continue;
            float cost = Vector2.DistanceSquared(p.Position, spot);
            if (p.Pose is RugbyPose.Tackle or RugbyPose.Down) cost += 140;
            if (p.Recovery > 0 && p.Home != HomePossession) cost += 70;
            if (cost >= best) continue;
            best = cost;
            selected = p.Id;
        }
        return selected;
    }

    private static Vector2 Go(RugbyPlayer p, Vector2 spot, float speed)
    {
        var delta = spot - p.Position;
        return delta * MathF.Min(3.8f, speed / MathF.Max(.01f, delta.Length()));
    }

    private static Vector2 Shape(RugbyPlayer p, Vector2 center, bool attack)
    {
        int lane = p.Id % 7 - 3;
        float width = attack ? 7.35f : 6.65f;
        float z = Math.Clamp(lane * width + center.Y * (attack ? .18f : .36f), -32, 32);
        float gap = MathF.Abs(z - center.Y);
        // Keep the attack staggered and leave a sweeper behind the defensive line.
        float depth = attack ? 1.8f + gap * .255f : lane == -2 ? 14 : 4.1f + .15f * gap;
        float x = Math.Clamp(Depth(p.Home, center.X) - depth, .8f, Length - .8f);
        return Go(p, At(p.Home, x, z), attack ? 8.65f : 7.4f);
    }

    private void MovePlayers(Vector2 stick, bool sprint)
    {
        if (Ball == RugbyBall.Lineout) return;
        bool open = Ball is RugbyBall.Punt or RugbyBall.Loose;
        bool kickoff = Ball == RugbyBall.Kickoff;
        var spot = Ball is RugbyBall.Punt or RugbyBall.Kickoff ? landing :
            ball + (Owner < 0 ? .17f : .23f) * velocity;
        if (offside != 0)
        {
            var kicker = players[LastTouch];
            foreach (var p in players)
                if ((p.X - kicker.X) * Direction(kicker.Home) <= 0) offside &= ~(1 << p.Id);
        }
        int close = Nearest(!HomePossession, spot);
        int chase = open ? Nearest(HomePossession, spot) : -1;
        foreach (var p in players)
        {
            if (p.Action > 0 && p.Pose is RugbyPose.Tackle or RugbyPose.Down or RugbyPose.Step) continue;
            if (p.Id == Owner) p.Wish = p.Home ? stick * (sprint ? 9.2f : 6.3f) : Attack(p);
            else if (p.Id == Target) p.Wish = Go(p, landing, 9.4f);
            else if (kickoff)
                p.Wish = p.Home == HomePossession ? new(Direction(p.Home) * 3.15f, 0) : default;
            else if ((offside & (1 << p.Id)) != 0)
                p.Wish = new(-Direction(p.Home) * 4.5f, 0);
            else if (p.Id == Controlled && stick != default)
                p.Wish = stick * (sprint ? 9.8f : 7.3f);
            else if (p.Id == close || p.Id == chase)
                p.Wish = Go(p, spot, open ? 9.1f : 7.8f);
            else p.Wish = Shape(p, open ? spot : ball, p.Home == HomePossession);
        }
        foreach (var p in players) Move(p);
        Separate();
    }

    private void Move(RugbyPlayer p)
    {
        if (p.Action > 0 && p.Pose is RugbyPose.Tackle or RugbyPose.Down)
            p.Velocity *= p.Pose == RugbyPose.Tackle && p.PoseTick < 11 ? .98f : .79f;
        else if (p.Action > 0 && p.Pose == RugbyPose.Step)
        {
            int dir = Direction(p.Home);
            p.Velocity = new(dir * (p.PoseTick < 13 ? 7.2f : 10.8f), dir * p.Variant * (p.PoseTick < 13 ? 8.9f : 3));
            p.Yaw = p.Home ? .18f * p.Variant : MathF.PI + .18f * p.Variant;
        }
        else
        {
            p.Velocity = Vector2.Lerp(p.Velocity, p.Wish, .17f);
            bool running = p.Velocity.LengthSquared() > .13f;
            if (p.Action == 0)
            {
                var look = running ? p.Velocity : ball - p.Position;
                if (p.Id != Owner || running) p.Yaw = MathF.Atan2(look.Y, look.X);
                p.Animate(running ? RugbyPose.Run : RugbyPose.Ready);
            }
        }
        var prior = p.Position;
        p.Position += p.Velocity / Hz;
        float margin = p.Id == Owner ? -.15f : .36f;
        p.Position = Vector2.Clamp(p.Position, new(-InGoal + 1, -Width + margin), new(Length + InGoal - 1, Width - margin));
        if (p.Id == Owner && Depth(p.Home, p.X) < .15f) p.Position.X = Depth(p.Home, .15f);
        if ((MathF.Abs(p.X) < .48f || MathF.Abs(p.X - Length) < .48f) && MathF.Abs(MathF.Abs(p.Z) - Post) < .48f)
            p.Position.Y = MathF.CopySign(Post + (MathF.Abs(p.Z) < Post ? -.48f : .48f), p.Z);
        p.Stride += Vector2.Distance(prior, p.Position);
    }

    private void Separate()
    {
        for (int i = 0; i < players.Length; i++)
        for (int j = i + 1; j < players.Length; j++)
        {
            var a = players[i];
            var b = players[j];
            if (i == Owner || j == Owner || a.Pose is RugbyPose.Down or RugbyPose.Tackle ||
                b.Pose is RugbyPose.Down or RugbyPose.Tackle) continue;
            var gap = b.Position - a.Position;
            if (gap.LengthSquared() >= .64f) continue;
            var shift = gap.LengthSquared() < .0001f ? new Vector2(0, .4f) : Unit(gap) * (.8f - gap.Length()) * .5f;
            a.Position -= shift;
            b.Position += shift;
        }
    }

    private Vector2 Attack(RugbyPlayer carrier)
    {
        float cut = -.1f * carrier.Z;
        foreach (var p in players)
        {
            var gap = p.Position - carrier.Position;
            if (p.Home && gap.X is > -6 and < .2f && MathF.Abs(gap.Y) < 4)
                cut -= MathF.CopySign(4 - MathF.Abs(gap.Y), gap.Y);
        }
        return Unit(new(-7.2f, Math.Clamp(cut, -4.8f, 4.8f))) * 8.15f;
    }

    private void Mesa(RugbyPlayer carrier)
    {
        if (BallTick < 15 || carrier.Pose == RugbyPose.Step || carrier.X < 2) return;
        var defender = players[Nearest(true, carrier.Position)];
        float pressure = Vector2.Distance(carrier.Position, defender.Position);
        if (pressure > 3.9f) return;
        if (carrier.X > 75 && aiChoice < 31) Punt(carrier, -carrier.Z * .026f);
        else if (aiChoice < 49)
        {
            Distribute(carrier, -MathF.Sign(carrier.Z), aiChoice < 13);
            aiChoice = 95;
        }
        else if (pressure < 2.9f && aiChoice < 74) Sidestep(carrier, 0);
    }

    private void Sidestep(RugbyPlayer p, float side)
    {
        if (p.Recovery != 0) return;
        if (MathF.Abs(side) < .3f)
        {
            var nearest = players[Nearest(!p.Home, p.Position)];
            side = MathF.Abs(p.Z) > 30 ? -p.Z : p.Z - nearest.Z;
        }
        p.Animate(RugbyPose.Step, 24, Direction(p.Home) * (side < 0 ? -1 : 1));
        p.Recovery = 95;
    }

    private static void Tackle(RugbyPlayer p, RugbyPlayer carrier)
    {
        if (p.Recovery > 0 || p.Action > 0) return;
        var direction = Unit(carrier.Position + carrier.Velocity * .1f - p.Position);
        p.Velocity = direction * 11.5f;
        p.Yaw = MathF.Atan2(direction.Y, direction.X);
        p.Animate(RugbyPose.Tackle, 37);
        p.Recovery = 52;
    }

    private void Run(RugbyPlayer carrier)
    {
        Carry(carrier);
        if (MathF.Abs(carrier.Z) >= Width) { Touch(carrier.X, carrier.Z); return; }
        if (Depth(carrier.Home, carrier.X) >= Length) { Ground(carrier); return; }
        if (BallTick < 9) return;

        foreach (var p in players)
        {
            if (p.Home == carrier.Home || p.Pose == RugbyPose.Down) continue;
            bool lunge = p.Pose == RugbyPose.Tackle && p.Variant == 0 && p.PoseTick < 14;
            if (!lunge && p.Recovery > 0) continue;
            float range = lunge ? 1.85f : p.Id == Controlled ? .83f : 1.21f;
            if (Vector2.DistanceSquared(p.Position, carrier.Position) > range * range) continue;
            if (carrier.Pose == RugbyPose.Step && carrier.PoseTick is >= 2 and <= 20 && !lunge)
            {
                Tackle(p, carrier);
                p.Variant = 1;
                p.Velocity *= .48f;
                Report(RugbyEvent.Break);
                continue;
            }
            Breakdown(carrier, p, lunge);
            return;
        }
    }
}
