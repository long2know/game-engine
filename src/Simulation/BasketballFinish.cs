using System.Numerics;

namespace LockNine;

public sealed partial class BasketballGame
{
    private Vector2 approach, gatherOffset, sidestep, landing;
    private float gatherHeight;
    public BasketballFinish Preview { get; private set; }
    public BasketballFinish Finish { get; private set; }
    public int Finisher { get; private set; } = -1;
    public int FinishTick => Finisher < 0 ? 0 : players[Finisher].PoseTick;
    public int Takeoff { get; private set; }
    public int FinishRelease { get; private set; }
    public int FinishDuration { get; private set; }
    public int FinishHand { get; private set; }

    private BasketballFinish ChooseFinish(BasketballPlayer p, Vector2 stick, bool sprint)
    {
        var lane = Goal - p.Position;
        float range = lane.Length();
        if (range < 1.18f && (sprint || p.Role >= 3)) return BasketballFinish.Dunk;
        // A catch or a sliding stop is not a drive. The player has to be steering.
        if (range > 6.25f || stick.LengthSquared() < .04f || p.Velocity.LengthSquared() < 1.44f)
            return BasketballFinish.None;
        float toward = Vector2.Dot(Unit(stick), Unit(lane));
        if (toward < -.15f || (range > 1.6f && Vector2.Dot(p.Velocity, lane) < 0)) return BasketballFinish.None;
        if (range > 3.95f || (toward < .28f && range > 1.6f)) return BasketballFinish.Runner;
        return sprint && (toward > .48f || range < 1.45f) ? BasketballFinish.Dunk : BasketballFinish.Layup;
    }

    private bool TryFinish(BasketballPlayer p, Vector2 stick, bool sprint)
    {
        var kind = ChooseFinish(p, stick, sprint);
        if (kind == BasketballFinish.None) return false;

        Finish = kind;
        Finisher = shooter = p.Id;
        FinishHand = MathF.Abs(p.Z) > .22f ? Math.Sign(p.Z) * Direction : hand;
        gatherOffset = Ground - p.Position;
        gatherHeight = BallPosition.Y;
        cut = screen = Charge = 0;
        Target = -1;
        Face(p, Goal);
        var lane = Goal - p.Position;
        float range = lane.Length();
        float speed = Math.Clamp(p.Velocity.Length(), 3.5f, 7);
        var (pose, rise, follow, travel) = kind switch
        {
            BasketballFinish.Dunk => (BasketballPose.Dunk, 18, 27, Math.Max(0, range - .52f)),
            BasketballFinish.Layup => (BasketballPose.Layup, 15, 23, Math.Clamp(range - .85f, 0, 2.8f)),
            _ => (BasketballPose.Runner, 12, 19, Math.Min(speed * .32f, 1.72f))
        };
        var heading = kind == BasketballFinish.Runner ? Unit(stick) : Unit(lane);
        Takeoff = Math.Clamp((int)MathF.Round(travel * Hz / speed) - rise, 7, 19);
        FinishRelease = Takeoff + rise;
        FinishDuration = FinishRelease + follow;
        approach = heading * (travel * Hz / FinishRelease);
        landing = approach;
        if (kind == BasketballFinish.Dunk)
        {
            // The rim arrests forward motion. Swing the legs past the net, not the head through it.
            var outside = new Vector2(-heading.Y, heading.X) * FinishHand;
            landing = approach * .08f - outside * Math.Min(2.6f, approach.Length() * .48f);
        }
        var mark = players[Nearest(Defense, p.Position)];
        var gap = mark.Position - p.Position;
        var side = new Vector2(-heading.Y, heading.X);
        float offset = Vector2.Dot(gap, side);
        float ahead = Vector2.Dot(gap, heading);
        // Gather outside the defender's shoulder and push back toward the rim.
        sidestep = kind != BasketballFinish.Runner && ahead > .1f && ahead < travel && Math.Abs(offset) < .6f
            ? side * Math.Min(.56f, travel * .2f) * (Math.Abs(offset) < .15f ? FinishHand : -Math.Sign(offset))
            : default;
        p.Animate(pose, FinishDuration);
        return true;
    }

    private void EndFinish()
    {
        if (Finisher >= 0)
        {
            var p = players[Finisher];
            p.Animate(Ball == BasketballBall.Net ? BasketballPose.Celebrate : BasketballPose.Ready);
        }
        Finish = Preview = BasketballFinish.None;
        Finisher = -1;
        Takeoff = FinishRelease = FinishDuration = FinishHand = 0;
    }

    private void MoveFinish(BasketballPlayer p)
    {
        if (FinishTick >= FinishDuration)
        {
            p.Velocity = default;
            EndFinish();
            return;
        }
        if (FinishTick == 0) return;
        // Decelerate through the landing, including the dead-ball frames after a make.
        float follow = Math.Clamp((FinishTick - FinishRelease) / (.68f * (FinishDuration - FinishRelease)), 0, 1);
        float sweep = 0;
        if (FinishTick <= FinishRelease && sidestep != default)
        {
            float step = MathF.PI / FinishRelease;
            sweep = MathF.Sin(step * FinishTick) - MathF.Sin(step * (FinishTick - 1));
        }
        var velocity = FinishTick <= FinishRelease ? approach : landing;
        var next = Inside(p.Position + velocity * ((1 - follow) / Hz) + sidestep * sweep);
        p.Velocity = (next - p.Position) * Hz;
        p.Stride += Vector2.Distance(next, p.Position);
        p.Position = next;
        if (FinishTick <= FinishRelease) Face(p, Goal);
    }

    private void CarryFinish(BasketballPlayer p)
    {
        var forward = new Vector2(MathF.Cos(p.Yaw), MathF.Sin(p.Yaw));
        var outside = new Vector2(-forward.Y, forward.X) * FinishHand;
        float gather = Math.Min(1, (float)FinishTick / Takeoff);
        float rise = Math.Max(0, (float)(FinishTick - Takeoff) / (FinishRelease - Takeoff));
        float lift = rise * rise * (3 - 2 * rise);
        var pocket = forward * .36f + outside * .19f;
        var (reach, side, y) = Finish switch
        {
            BasketballFinish.Dunk => (.52f, .05f, 3.22f),
            BasketballFinish.Layup => (.55f, .23f, 2.62f),
            _ => (.41f, .13f, 2.55f)
        };
        var handAtRelease = forward * Math.Min(reach, Vector2.Distance(p.Position, Goal)) + outside * side;
        var offset = Vector2.Lerp(Vector2.Lerp(gatherOffset, pocket, gather), handAtRelease, lift);
        SetBall(p.Position + offset, float.Lerp(float.Lerp(gatherHeight, 1.28f, gather), y, lift));
        if (FinishTick == FinishRelease - 10)
        {
            // A help defender who reads the gather can meet the ball at its release.
            var mark = players[Nearest(Defense, p.Position)];
            var gap = mark.Position - p.Position;
            if (mark.Id != Controlled && mark.Recovery == 0 && gap.LengthSquared() < 2.56f &&
                Vector2.Dot(gap, forward) > .28f && (mark.Role >= 3 || random.Next(100) < 28))
            {
                mark.Animate(BasketballPose.Contest, 30);
                mark.Recovery = 42;
            }
        }
        if (FinishTick == FinishRelease) Shoot(p);
    }
}
