using System.Numerics;

namespace LockNine;

public sealed partial class HandballGame
{
    private static Vector2 Unit(Vector2 v) => v / MathF.Max(.0001f, v.Length());
    private static Vector2 Run(HandballPlayer p, Vector2 to, float speed)
    {
        var delta = to - p.Position;
        return delta * (speed / MathF.Max(.85f, delta.Length()));
    }

    private static void Face(HandballPlayer p, Vector2 to)
    {
        var d = to - p.Position;
        if (d.LengthSquared() > .001f) p.Yaw = MathF.Atan2(d.Y, d.X);
    }

    // The six-metre line is the offset of the entire goal mouth, not a semicircle.
    private static Vector2 InCourt(Vector2 point)
    {
        point = Vector2.Clamp(point, new(.25f, -9.75f), new(Length - .25f, 9.75f));
        var foot = new Vector2(point.X < 20 ? 0 : Length, Math.Clamp(point.Y, -Post, Post));
        var normal = point - foot;
        const float limit = 6.17f;
        return normal.LengthSquared() < limit * limit ? foot + Unit(normal) * limit : point;
    }

    private int Nearest(int team, Vector2 point, int except = -1)
    {
        int best = -1;
        float distance = float.MaxValue;
        for (int i = team; i < team + 6; i++)
        {
            float d = Vector2.DistanceSquared(players[i].Position, point);
            if (i == except || d >= distance) continue;
            distance = d;
            best = i;
        }
        return best;
    }

    // Centre, two backs, two wings, pivot. The defence slides as a six-player arc.
    private static Vector2 Formation(int role, bool attacking) => (role, attacking) switch
    {
        (0, true) => new(29.5f, -1.35f),
        (1 or 2, true) => new(30.4f, role == 1 ? -4.91f : 4.75f),
        (3 or 4, true) => new(35.7f, role == 3 ? -8.65f : 8.65f),
        (5, true) => new(32.55f, 1.22f),
        (0, false) => new(32.92f, -1.58f),
        (1 or 2, false) => new(33.9f, role == 1 ? -4.62f : 4.62f),
        (3 or 4, false) => new(36.43f, role == 3 ? -7.04f : 7.04f),
        _ => new(33.53f, 1.67f),
    };

    private void Defend(HandballInput input)
    {
        if (input.HasFlag(HandballInput.Pass))
        {
            Controlled = Nearest(0, Target >= 0 ? players[Target].Position : Ground, Controlled);
            press = 0;
        }
        var p = players[Controlled];
        if (input.HasFlag(HandballInput.Dribble)) press = 55;
        if (p.Recovery != 0 || p.Acting) return;
        if (input.HasFlag(HandballInput.Jump)) Challenge(p, true);
        else if (input.HasFlag(HandballInput.Shoot)) Challenge(p, false);
    }

    private void Challenge(HandballPlayer p, bool block)
    {
        p.Animate(block ? HandballPose.Block : HandballPose.Steal, block ? 32 : 18);
        p.Recovery = block ? 47 : 39;
        Face(p, Ground);
    }

    private Vector2 KeepGoal(HandballPlayer p)
    {
        if (p.Home == HomePossession)
            return p.Id == Owner || p.Throwing ? default : Run(p, At(1.1f, 0), 3.4f);
        if (Ball == HandballBall.Shot)
        {
            if (elapsed < 11) return default;
            if (!p.Acting) p.Animate(HandballPose.Reach, 26);
            return Run(p, At(39.1f, Math.Clamp(destination.Y, -1.32f, 1.32f)), 4.1f);
        }
        float angle = Ground.Y / MathF.Max(3, Length - Depth(Ground.X));
        return Run(p, At(38.9f, Math.Clamp(angle * 2.7f, -1.27f, 1.27f)), 4.5f);
    }

    private Vector2 AttackMove(HandballPlayer p, HandballPlayer holder)
    {
        if (p == holder)
        {
            if (p.Home) return default;
            float lane = Math.Clamp(p.Z * .52f + drive, -4.1f, 4.1f);
            var gap = players[Nearest(Defense, p.Position)].Position - p.Position;
            if (gap.LengthSquared() < 6 && Direction * gap.X > 0) lane -= MathF.CopySign(2, gap.Y);
            return Run(p, At(32.45f, lane), Depth(p.X) < 26 ? 6.35f : 4.35f);
        }
        var slot = Formation(p.Role, true);
        float cut = MathF.Sin(.031f * PhaseTick + p.Role * 1.85f);
        float advance = p.Role switch { 0 => 1.4f, 1 or 2 => 3.35f, _ => 6.7f };
        float x = MathF.Min(Depth(holder.X) + advance, slot.X + cut * .58f);
        float z = slot.Y + cut * (p.Role == 5 ? 2.15f : .54f);
        var spot = At(x, z);
        if (Vector2.DistanceSquared(spot, holder.Position) < 5)
            spot = At(x - 2.3f, z > 0 ? z - 2 : z + 2);
        return Run(p, InCourt(spot), 6.08f);
    }

    private Vector2 Guard(HandballPlayer p, HandballPlayer holder, int first)
    {
        if (p.Id == Controlled && press > 0) return Run(p, Ground, 6.9f);
        var slot = Formation(p.Role, false);
        float shift = Math.Clamp(holder.Z * .21f, -1.5f, 1.5f);
        float depth = MathF.Min(slot.X, 22 + .43f * Depth(holder.X) + MathF.Abs(slot.Y) * .42f);
        var spot = At(depth, slot.Y + shift);
        if (p.Id == first && Owner >= 0 && !holder.Keeper)
        {
            var lane = holder.Position + Unit(Goal - holder.Position) * 1.05f;
            float distance = Vector2.Distance(p.Position, holder.Position);
            if (distance < 4.8f) spot = Vector2.Lerp(spot, lane, Dribbled ? .73f : .34f);
            if (p.Id != Controlled && p.Recovery == 0 && !p.Acting)
            {
                if (holder.Pose is HandballPose.Shoot or HandballPose.Jump && holder.PoseTick == 6 && distance < 2.4f)
                    Challenge(p, true);
                else if (!holder.Throwing && distance < 1.42f && (Dribbled || HeldTicks > 37) &&
                         (Tick + p.Id * 13) % 65 == 0)
                    Challenge(p, false);
            }
        }
        return Run(p, InCourt(spot), 5.72f);
    }

    private void MovePlayers(Vector2 stick, bool sprint)
    {
        var holder = players[Owner >= 0 ? Owner : Target >= 0 ? Target : thrower];
        int first = Nearest(Defense, holder.Position);
        var chase = InCourt(Ground + new Vector2(velocity.X, velocity.Z) * .15f);
        int homeChaser = Nearest(0, chase), awayChaser = Nearest(7, chase);
        foreach (var p in players)
        {
            if (p.Keeper) p.Wish = KeepGoal(p);
            else if (p.Throwing || p.Acting && p.Pose == HandballPose.Block)
                p.Wish = p.Pose == HandballPose.Jump ? Unit(Goal - p.Position) * 1.1f : default;
            else if (p.Acting && p.Pose == HandballPose.Steal && p.PoseTick < 9)
                p.Wish = Run(p, Ground, 6.4f);
            else if (p.Id == Target) p.Wish = Run(p, destination, 6.4f);
            else if (p.Id == Controlled && stick != default && (Owner == p.Id || !HomePossession || Ball == HandballBall.Loose))
                p.Wish = stick * (sprint ? 6.93f : 4.72f);
            else if (Ball == HandballBall.Loose && (p.Id == homeChaser || p.Id == awayChaser))
                p.Wish = Run(p, chase, 6.5f);
            else if (p.Home == HomePossession) p.Wish = AttackMove(p, holder);
            else p.Wish = Guard(p, holder, first);
        }
        foreach (var p in players)
        {
            p.Velocity = Vector2.Lerp(p.Velocity, p.Wish, .24f);
            var intended = p.Position + p.Velocity / Hz;
            var next = p.Keeper ? intended : InCourt(intended);
            float travel = Vector2.Distance(next, p.Position);
            if (p.Id == Owner && !p.Throwing && !p.Keeper)
            {
                if (Ball == HandballBall.Held)
                {
                    distance += travel;
                    Steps = (int)((distance + .64f) / 1.22f);
                    if (Steps > 3) Whistle(HandballEvent.Steps);
                }
                if (p.Home && (MathF.Abs(intended.Y) > 9.77f || intended.X < .23f || intended.X > 39.77f))
                    Whistle(HandballEvent.Out);
            }
            p.Stride += travel;
            p.Velocity = (next - p.Position) * Hz;
            p.Position = next;
        }
        for (int i = 0; i < players.Length; i++)
        for (int j = i + 1; j < players.Length; j++)
        {
            var a = players[i];
            var b = players[j];
            var gap = b.Position - a.Position;
            if (a.Keeper || b.Keeper || gap.LengthSquared() >= .74f * .74f) continue;
            var push = gap == default ? new Vector2(0, .37f) : Unit(gap) * ((.74f - gap.Length()) * .5f);
            a.Position = InCourt(a.Position - push);
            b.Position = InCourt(b.Position + push);
        }
        foreach (var p in players)
        {
            if (p.Acting) continue;
            bool moving = p.Velocity.LengthSquared() > .1f;
            if (p.Id == Owner)
            {
                Face(p, moving ? p.Position + p.Velocity : Goal);
                p.Animate(Ball == HandballBall.Bounce ? HandballPose.Dribble : HandballPose.Carry);
            }
            else
            {
                bool guard = p.Keeper || p.Home != HomePossession && p.Velocity.LengthSquared() < 14;
                Face(p, guard || !moving || p.Id == Target ? Ground : p.Position + p.Velocity);
                p.Animate(guard ? HandballPose.Guard : moving ? HandballPose.Move : HandballPose.Ready);
            }
        }
    }
}
