using System.Numerics;
using static LockNine.SoccerRestart;

namespace LockNine;

public sealed partial class SoccerGame
{
    private const float Gravity = 9.81f;
    private bool indirect;

    private void Kick(int action, Vector2 aim, float header = 0)
    {
        var kicker = players[Owner];
        Shot = (action & Shoot) != 0;
        bool cross = (action & Cross) != 0;
        bool through = (action & Through) != 0;
        bool throwing = Restart == ThrowIn || inHands && !cross && !Shot;
        indirect = Restart is ThrowIn or Offside;
        offsideMask = 0;
        if (Restart is not (ThrowIn or Corner or GoalKick))
        {
            // Freeze eligibility at release, not when a runner reaches the ball.
            float line = OffsideLine(kicker.Home);
            foreach (var p in players)
                if (p.Home == kicker.Home && p != kicker && Depth(p.Home, p.X) > line + .2f)
                    offsideMask |= 1 << p.Id;
        }

        BallY = throwing ? 2.1f : MathF.Max(Radius, header);
        TargetId = -1;
        if (Shot) ShootAtGoal(kicker, aim, header > 0);
        else
        {
            var receiver = PickPass(kicker, aim, through, cross);
            TargetId = receiver.Id;
            if (kicker.Home) Controlled = TargetId;
            float distance = Vector2.Distance(ball, receiver.Position);
            landing = receiver.Position + receiver.Velocity * MathF.Min(1, distance / 24);
            if (through)
            {
                var run = aim == default ? Unit(At(kicker.Home, Length, 0) - receiver.Position) : Unit(aim);
                landing = receiver.Position + run * Math.Clamp(distance * .37f, 4, 8);
            }
            if (cross && Depth(kicker.Home, BallX) > 62)
            {
                var toBox = At(kicker.Home, Length - 10, 0) - receiver.Position;
                landing = receiver.Position + Unit(toBox) * MathF.Min(7, toBox.Length() * .68f);
            }
            landing = InField(landing, 1.5f);
            var path = landing - ball;
            if (throwing || cross)
            {
                float time = Math.Clamp(.42f + path.Length() / 19, throwing ? .85f : 1.3f, 2.65f);
                velocity = path / time;
                BallVy = (.85f - BallY) / time + Gravity * time / 2;
            }
            else
            {
                velocity = Unit(path) * MathF.Min(27, (through ? 16 : 13) + path.Length() * .35f);
                BallVy = through ? MathF.Min(3, path.Length() * .11f) : 0;
            }
        }

        kicker.Yaw = MathF.Atan2(velocity.X, velocity.Y);
        kicker.Animate(throwing ? SoccerPose.Throw : header > 0 ? SoccerPose.Header : SoccerPose.Kick, 18);
        LastTouch = kicker.Id;
        Owner = -1;
        touchTick = queuedKick = 0;
        inHands = false;
    }

    private SoccerPlayer PickPass(SoccerPlayer passer, Vector2 aim, bool through, bool cross)
    {
        int best = -1;
        float high = float.NegativeInfinity;
        float preferred = cross ? 28 : through ? 21 : 12;
        bool directed = aim != default;
        var facing = directed ? Unit(aim) : new Vector2(Direction(passer.Home), 0);
        foreach (var p in players)
        {
            if (p.Home != passer.Home || p == passer || p.Role == SoccerRole.GK) continue;
            var pass = p.Position - ball;
            float length = pass.Length();
            float alignment = Vector2.Dot(Unit(pass), facing);
            float gain = pass.X * Direction(p.Home);
            float score = alignment * (directed ? cross ? 15 : 26 : 5) + .21f * gain - .62f * MathF.Abs(length - preferred);
            if (Restart == SoccerRestart.Kickoff) score -= length;
            if (length < (cross ? 12 : 3) || p.Pose == SoccerPose.Fall) score -= 20;
            if (!directed && (offsideMask & (1 << p.Id)) != 0) score -= 60;
            if (cross && Depth(passer.Home, BallX) > 62)
                score -= 1.35f * Vector2.Distance(At(p.Home, Length - 10, 0), p.Position);
            float space = 9;
            foreach (var opponent in players)
            {
                if (opponent.Home == p.Home) continue;
                space = MathF.Min(space, Vector2.Distance(opponent.Position, p.Position));
                if (cross || length < 1) continue;
                float t = Vector2.Dot(opponent.Position - ball, pass) / (length * length);
                if (t is > .05f and < .95f && Vector2.DistanceSquared(opponent.Position, ball + pass * t) < 4)
                    score -= directed ? 3 : 9;
            }
            score += space * (p.Home ? .35f : .8f);
            if (score <= high) continue;
            high = score;
            best = p.Id;
        }
        return players[best];
    }

    private void ShootAtGoal(SoccerPlayer kicker, Vector2 aim, bool header)
    {
        var keeper = players[kicker.Home ? 11 : 0];
        float range = Vector2.Distance(ball, At(kicker.Home, Length, 0));
        bool directed = MathF.Abs(aim.Y) > .2f;
        float side = directed ? MathF.Sign(aim.Y) : keeper.Z > 0 ? -1 : 1;
        float spread = .42f + MathF.Max(0, range - 14) * .09f;
        float z = side * (directed ? 3.05f : kicker.Home ? 2.8f : 2.58f) + (2 * random.NextSingle() - 1) * spread;
        var path = At(kicker.Home, Length + .2f, z) - ball;
        velocity = Unit(path) * (header ? 19 : 28.5f);
        float time = MathF.Max(.08f, path.Length() / velocity.Length());
        float height = 1.1f + (2 * random.NextSingle() - 1) * spread;
        BallVy = Math.Clamp((height - BallY) / time + Gravity * time / 2, -4, 8.8f);
    }

    private void Fly()
    {
        var previous = ball;
        ball += velocity / Hz;
        BallY += (BallVy - Gravity / (2 * Hz)) / Hz;
        BallVy -= Gravity / Hz;
        if (BallY <= Radius)
        {
            BallY = Radius;
            if (BallVy < -1)
            {
                BallVy *= -.35f;
                velocity *= .89f;
            }
            else
            {
                BallVy = 0;
                velocity = Unit(velocity) * MathF.Max(0, velocity.Length() - 4.5f / Hz);
            }
        }
        if (Boundary(previous)) return;
        if (TargetId >= 0 && Vector2.Dot(velocity, ball - landing) > 0) TargetId = -1;
        if (Shot && (velocity.LengthSquared() < 49 || touchTick > 3 * Hz)) Shot = false;
        if (BallY > 2.5f) return;
        SoccerPlayer? first = null;
        float closest = float.MaxValue;
        foreach (var p in players)
        {
            if (p.Id == LastTouch && touchTick < 14 || p.Pose == SoccerPose.Fall) continue;
            if (touchTick < 8 && (p.Cooldown > 0 || p.Pose == SoccerPose.Kick)) continue;
            bool keeper = p.Role == SoccerRole.GK && InBox(p.Home, ball);
            bool header = BallY > 1.3f;
            if (!keeper && header && (BallY > 2.1f || BallVy > 0)) continue;
            float reach = keeper ? p.Pose == SoccerPose.Dive ? 1.26f : 1
                : Shot ? .55f : p.Id == TargetId ? 1.32f : .93f;
            float gap = Vector2.DistanceSquared(ball, p.Position);
            if (gap >= closest || gap > reach * reach) continue;
            closest = gap;
            first = p;
        }
        if (first != null) Receive(first);
    }

    private void Receive(SoccerPlayer p)
    {
        if ((offsideMask & (1 << p.Id)) != 0)
        {
            Ready(Offside, !p.Home, p.Position);
            return;
        }
        if (p.Role == SoccerRole.GK && InBox(p.Home, ball) && HomePossession != p.Home)
        {
            float offset = BallZ - p.Z;
            if (Shot && (MathF.Abs(offset) > .74f || BallY > 1.85f))
            {
                float x = Direction(p.Home) * (MathF.Abs(offset) > .9f ? -4 : 6);
                Deflect(p, new(x, MathF.CopySign(13, offset)), 3);
                if (p.Pose != SoccerPose.Dive) p.Animate(SoccerPose.Save, 24);
            }
            else Acquire(p, true);
            return;
        }
        if (Shot && velocity.LengthSquared() > 225)
        {
            Deflect(p, new(-velocity.X * .25f, MathF.CopySign(10, BallZ - p.Z)), 2.5f);
            return;
        }
        float header = BallY > 1.3f ? BallY : 0;
        int action = p.Home ? queuedKick : header > 0 && p.X < 18 ? Shoot : 0;
        Acquire(p);
        if (action != 0) Kick(action, p.Home ? queuedAim : default, header);
        else if (header > 0) p.Animate(SoccerPose.Header, 15);
    }

    private void Deflect(SoccerPlayer p, Vector2 rebound, float lift)
    {
        Owner = TargetId = -1;
        LastTouch = p.Id;
        HomePossession = p.Home;
        Shot = inHands = indirect = false;
        touchTick = offsideMask = queuedKick = 0;
        velocity = rebound;
        BallVy = lift;
        Controlled = Nearest(true, ball + velocity * .5f);
    }

    private bool Boundary(Vector2 previous)
    {
        bool overEnd = BallX < -Radius || BallX > Length + Radius;
        bool overSide = MathF.Abs(BallZ) > HalfWidth + Radius;
        if (!overEnd && !overSide) return false;
        // At a corner the whole ball can clear both lines in one step.
        bool right = BallX > Length;
        float end = overEnd ? ((right ? Length + Radius : -Radius) - previous.X) / (BallX - previous.X) : 2;
        float side = overSide ? (MathF.CopySign(HalfWidth + Radius, BallZ) - previous.Y) / (BallZ - previous.Y) : 2;
        if (side < end)
        {
            Ready(ThrowIn, !players[LastTouch].Home, Vector2.Lerp(previous, ball, side));
            return true;
        }
        float z = MathF.Abs(Vector2.Lerp(previous, ball, end).Y);
        float height = BallY - BallVy * (1 - end) / Hz;
        if (z < Post + .17f && height < Bar + .17f)
        {
            if (z > Post - .17f || height > Bar - .17f)
            {
                ball.X = right ? Length - .2f : .2f;
                velocity.X = -Direction(right) * MathF.Max(4, MathF.Abs(velocity.X) * .7f);
                if (height > Bar - .17f) BallVy = -MathF.Abs(BallVy) - 2;
                Shot = false;
                Owner = TargetId = -1;
                return true;
            }
            if (!indirect || Owner >= 0)
            {
                Goal(right);
                return true;
            }
        }
        if (players[LastTouch].Home == right) Ready(GoalKick, !right, ball);
        else Ready(Corner, right, ball);
        return true;
    }
}
