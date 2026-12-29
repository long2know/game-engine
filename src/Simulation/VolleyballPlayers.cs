using System.Numerics;

namespace LockNine;

public enum VolleyballPose { Guard, Move, Hold, Serve, Pass, Set, Spike, Block, Dig, Cheer }

public sealed class VolleyballPlayer(int id)
{
    internal Vector2 Position, Velocity;
    internal int Direction => Home ? 1 : -1;
    public int Id { get; } = id;
    public int Number => Id % 2 + 1;
    public bool Home => Id < 2;
    public float X => Position.X;
    public float Z => Position.Y;
    public float Vx => Velocity.X;
    public float Vz => Velocity.Y;
    public float Stride { get; internal set; }
    public float Yaw { get; internal set; }
    public VolleyballPose Pose { get; private set; }
    public int PoseTick { get; internal set; }

    internal void Animate(VolleyballPose pose, int tick = 0)
    {
        Pose = pose;
        PoseTick = tick;
    }
}

public sealed partial class VolleyballGame
{
    private float Timing => 1 - .06f * Math.Max(0, Math.Abs(lead - 6) - 5);

    private int Nearest(bool home, Vector2 spot)
    {
        int a = home ? 0 : 2;
        return Vector2.DistanceSquared(players[a].Position, spot) <=
            Vector2.DistanceSquared(players[a + 1].Position, spot) ? a : a + 1;
    }

    private void ReadPlay(Vector2 stick, VolleyballInput input)
    {
        if (Committed) return;
        VolleyballInput button = Cue switch
        {
            VolleyballCue.Pass or VolleyballCue.Dig => input & VolleyballInput.Pass,
            VolleyballCue.Set => input & (VolleyballInput.Set | VolleyballInput.Pass),
            VolleyballCue.Spike => input & (VolleyballInput.Spike | VolleyballInput.Pass),
            VolleyballCue.Block => input & VolleyballInput.Block,
            _ => 0,
        };
        if (button == 0) return;
        if (ContactTicks > Window)
        {
            Report(VolleyballEvent.Early);
            return;
        }
        queued = button;
        lead = ContactTicks;
        aim = stick;
    }

    private void Contact()
    {
        var p = players[Target];
        bool assist = p.Home && !Committed && Ball == VolleyballBall.Pass;
        if (p.Home && !Committed && !assist) return;
        float miss = Vector2.Distance(p.Position, approach);
        float reach = p.Home ? 1.02f : Ball == VolleyballBall.Spike ? .65f : .84f;
        if (miss > reach)
        {
            if (p.Home) Report(VolleyballEvent.Reach);
            return;
        }
        float touch = p.Home ? assist ? .48f : Timing : .62f + .33f * random.NextSingle();
        touch = Math.Clamp(touch - .42f * miss * miss, .1f, 1);
        if (assist)
        {
            aim = default;
            Report(VolleyballEvent.Assist);
        }
        else if (p.Home && touch > .93f) Report(VolleyballEvent.Perfect);
        if (Ball == VolleyballBall.Set || Ball == VolleyballBall.Pass && queued.HasFlag(VolleyballInput.Pass))
            Attack(p, touch, tip || queued.HasFlag(VolleyballInput.Pass));
        else if (Ball == VolleyballBall.Pass) Set(p, touch);
        else Pass(p, touch);
    }

    private Vector2 PositionFor(VolleyballPlayer p)
    {
        if (AtWall && p.Id == blocker) return wall;
        if (p.Id == Target) return approach;
        if (p.Home != HomePossession)
        {
            float lane = Ball == VolleyballBall.Pass ? players[Target ^ 1].Z : approach.Y;
            return p.Id == front ? new(-1.1f * p.Direction, lane * .51f) : new(-5.1f * p.Direction, lane * -.26f);
        }
        // The receiver's partner breaks to the setting pocket; after passing,
        // the first player cuts down the opposite lane for a three-step approach.
        float side = approach.Y > 0 ? -1 : 1;
        return Ball switch
        {
            VolleyballBall.Pass => new(-2.82f * p.Direction, side * 1.87f),
            VolleyballBall.Set => new(-3.6f * p.Direction, side * 1.35f),
            _ => new(-3.05f * p.Direction, side * 1.24f),
        };
    }

    private void MovePlayers(Vector2 stick, bool sprint)
    {
        foreach (var p in players)
        {
            p.PoseTick++;
            if (Ball == VolleyballBall.Toss) continue;
            bool controlled = p.Id == Controlled;
            bool manual = controlled && stick != default && !Committed && (Cue == VolleyballCue.Watch || ContactTicks > Window);
            var delta = PositionFor(p) - p.Position;
            float speed = controlled && sprint ? 7.28f : p.Home ? 5.96f : 5.36f;
            if (p.Id == Target && elapsed < readDelay) speed = 0;
            var wish = manual ? stick * speed : delta * MathF.Min(9, speed / MathF.Max(.01f, delta.Length()));
            var change = wish - p.Velocity;
            p.Velocity += change * MathF.Min(1, .58f / MathF.Max(.01f, change.Length()));
            var next = p.Position + p.Velocity / Hz;
            next.X = -p.Direction * Math.Clamp(-p.Direction * next.X, .35f, 9.7f);
            next.Y = Math.Clamp(next.Y, -5.4f, 5.4f);
            p.Stride += Vector2.Distance(p.Position, next);
            p.Position = next;

            bool receiving = p.Id == Target;
            float yaw = receiving || AtWall && p.Id == blocker ? MathF.Atan2(.12f * delta.Y, p.Direction) :
                MathF.Atan2(BallPosition.Z - p.Z, BallPosition.X - p.X);
            p.Yaw += Math.Clamp(MathF.IEEERemainder(yaw - p.Yaw, MathF.Tau), -.24f, .24f);
            if (p.Pose >= VolleyballPose.Serve && p.PoseTick is >= 0 and < 18) continue;
            if (AtWall && p.Id == blocker && BlockTicks <= 20 && (p.Home ? Committed : cpuBlock))
                p.Animate(VolleyballPose.Block, 1 - BlockTicks);
            else if (receiving && arrival - elapsed <= 21 && delta.LengthSquared() < 2)
            {
                var pose = Ball switch
                {
                    VolleyballBall.Set when !tip && !queued.HasFlag(VolleyballInput.Pass) => VolleyballPose.Spike,
                    VolleyballBall.Pass or VolleyballBall.Set => VolleyballPose.Set,
                    VolleyballBall.Spike or VolleyballBall.Block => VolleyballPose.Dig,
                    _ => VolleyballPose.Pass,
                };
                int tick = elapsed + 1 - arrival;
                if (p.Home && !Committed && Ball != VolleyballBall.Pass) tick = Math.Min(-8, tick);
                p.Animate(pose, tick);
            }
            else p.Animate(p.Velocity.LengthSquared() > 1.4f ? VolleyballPose.Move : VolleyballPose.Guard);
        }
    }
}
