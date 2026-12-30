using System.Numerics;

namespace LockNine;

public sealed partial class BasketballGame
{
    private static Vector2 Unit(Vector2 v) => v / MathF.Max(.0001f, v.Length());
    private static Vector2 Inside(Vector2 p) => Vector2.Clamp(p, new(.38f, -7.1f), new(Length - .38f, 7.1f));
    private static Vector2 Go(BasketballPlayer p, Vector2 to, float speed)
    {
        var v = to - p.Position;
        return v * (speed / MathF.Max(1, v.Length()));
    }

    private static void Face(BasketballPlayer p, Vector2 to)
    {
        var v = to - p.Position;
        if (v.LengthSquared() > .001f) p.Yaw = MathF.Atan2(v.Y, v.X);
    }

    private int Nearest(int side, Vector2 point, int except = -1)
    {
        int best = -1;
        float distance = float.MaxValue;
        for (int i = side; i < side + 5; i++)
        {
            float d = Vector2.DistanceSquared(players[i].Position, point);
            if (i == except || d >= distance) continue;
            best = i;
            distance = d;
        }
        return best;
    }

    private Vector2 Spacing(int slot, float depth)
    {
        var spot = slot switch
        {
            0 => new Vector2(18.85f, 0),
            1 => new Vector2(21.1f, -5.4f),
            2 => new Vector2(25.3f, 6.82f),
            3 => new Vector2(24.1f, -2.7f),
            _ => new Vector2(22.7f, 2.55f),
        };
        // Fill both lanes in transition; leave a trailing guard for a kick-out.
        return At(MathF.Min(spot.X, depth + 2 + slot * 1.5f), spot.Y);
    }

    private Vector2 AttackMove(BasketballPlayer p, BasketballPlayer handler)
    {
        if (p == handler)
        {
            if (Charge > 0 || p.Home) return default;
            var lane = Goal - p.Position;
            var defender = players[Nearest(Defense, p.Position)];
            var gap = defender.Position - p.Position;
            if (gap.LengthSquared() < 5 && gap.X * Direction > 0)
                lane.Y -= MathF.CopySign(5, gap.Y);
            return Unit(lane) * (driveLane ? 6.25f : Depth(p.X) < 14 ? 5.4f : 3.8f);
        }
        bool screener = screen > 0 && p.Role == (handler.Role == 4 ? 3 : 4);
        if (screener)
            return Go(p, screen > 72 ? screenAt : Goal + new Vector2(-.8f, -.35f), 5.4f);
        var target = Spacing(p.Role, Depth(handler.X));
        float laneOffset = MathF.Sin(PhaseTick * .022f + p.Role * 2.1f);
        target.Y += laneOffset * .52f;
        if (p.Role == 3) target.X += 1.05f * laneOffset;
        if (Vector2.DistanceSquared(handler.Position, target) < 5)
            target = At(19, target.Y > 0 ? 4 : -4);
        return Go(p, Inside(target), 5.3f);
    }

    private Vector2 DefenseMove(BasketballPlayer p, BasketballPlayer handler)
    {
        var mark = players[Offense + p.Role];
        float gap = mark == handler ? Math.Clamp(Vector2.Distance(mark.Position, Goal) * .22f, .75f, 1.9f) : 1.45f;
        var guard = mark.Position + Unit(Goal - mark.Position) * gap;
        if (mark != handler && Vector2.DistanceSquared(handler.Position, Goal) < 13 && p.Role >= 3)
            guard = Vector2.Lerp(guard, handler.Position, .68f);
        if (mark == handler && screen > 72 && Vector2.DistanceSquared(p.Position, screenAt) < 1.4f)
            return Go(p, guard, 1.5f);
        return Go(p, guard, cut > 0 && mark == handler ? 2.7f : 5.1f);
    }

    private void MovePlayers(Vector2 stick)
    {
        var handler = players[Owner >= 0 ? Owner : Target >= 0 ? Target : shooter];
        bool rebound = Ball is BasketballBall.Shot or BasketballBall.Loose;
        var chase = Ball == BasketballBall.Shot ? Goal : Inside(Ground + new Vector2(velocity.X, velocity.Z) * .16f);
        foreach (var p in players)
        {
            if (p.Id == Finisher) continue;
            bool manual = p.Id == Controlled && stick != default && p.Id != Target && (p.Id != Owner || Charge == 0);
            if (p.ActionTicks > 0 && p.Pose is BasketballPose.Shoot or BasketballPose.Dunk or BasketballPose.Layup)
                p.Wish = default;
            else if (manual)
            {
                p.Wish = stick * (sprinting ? 7 : 4.65f);
                if (cut > 0 && p.Id == Owner) p.Wish.Y += hand * 5.5f;
            }
            else if (p.Id == Target) p.Wish = Go(p, destination, 6);
            else if (rebound && (Ball == BasketballBall.Loose || p.Role >= 2))
            {
                var spread = new Vector2((p.Role - 2) * .5f, (p.Role % 2 == 0 ? 1 : -1) * (p.Home ? 1 : -1));
                p.Wish = Go(p, chase + spread * (Ball == BasketballBall.Loose ? .18f : .9f), 5.6f);
            }
            else if (rebound)
            {
                // Guards stay high for the outlet instead of packing ten bodies under the rim.
                var lane = p.Role == 0 ? -3.7f : 3.7f;
                p.Wish = Go(p, At(p.Home == HomePossession ? 18 : 20, lane), 4.7f);
            }
            else if (p.Home != HomePossession) p.Wish = DefenseMove(p, handler);
            else
            {
                p.Wish = AttackMove(p, handler);
                if (cut > 0 && p.Id == Owner) p.Wish.Y += hand * 6;
            }
        }
        foreach (var p in players)
        {
            if (p.Id == Finisher)
            {
                MoveFinish(p);
                continue;
            }
            p.Velocity = Vector2.Lerp(p.Velocity, p.Wish, .22f);
            var intended = p.Position + p.Velocity / Hz;
            var next = Inside(intended);
            p.Stride += Vector2.Distance(p.Position, next);
            p.Position = next;
            if (p.Home && p.Id == Owner && Vector2.Dot(intended - next, stick) > .005f)
                Whistle(BasketballEvent.Out);
        }
        // Keep a body-width of space, including when the ball handler uses a screen.
        for (int i = 0; i < players.Length; i++)
        for (int j = i + 1; j < players.Length; j++)
        {
            var a = players[i];
            var b = players[j];
            var gap = b.Position - a.Position;
            if (gap.LengthSquared() >= .49f) continue;
            var push = gap == default ? new Vector2(0, .35f) : Unit(gap) * ((.7f - gap.Length()) * .5f);
            // Don't move a planted or airborne shooter off the committed release line.
            if (a.Id != Finisher) a.Position = Inside(a.Position - push * (b.Id == Finisher ? 2 : 1));
            if (b.Id != Finisher) b.Position = Inside(b.Position + push * (a.Id == Finisher ? 2 : 1));
        }
        foreach (var p in players)
        {
            if (p.ActionTicks > 0) continue;
            bool running = p.Velocity.LengthSquared() > .2f;
            if (p.Id == Owner)
            {
                Face(p, Charge > 0 || !running ? Goal : p.Position + p.Velocity);
                p.Animate(Charge > 0 ? BasketballPose.Gather : BasketballPose.Dribble);
            }
            else
            {
                bool guarding = !rebound && p.Home != HomePossession && p.Velocity.LengthSquared() < 10;
                Face(p, guarding || !running ? Ground : p.Position + p.Velocity);
                p.Animate(guarding ? BasketballPose.Guard : running ? BasketballPose.Move : BasketballPose.Ready);
            }
        }
    }
}
