using System.Numerics;

namespace LockNine;

public sealed partial class BasketballGame
{
    private void SetBall(Vector2 ground, float y) => BallPosition = new(ground.X, y, ground.Y);

    private void Launch(BasketballBall mode, Vector2 target, float y, float seconds, float apex)
    {
        Ball = mode;
        Owner = -1;
        launch = Ground;
        height = BallPosition.Y;
        destination = target;
        endHeight = y;
        loft = apex;
        elapsed = 0;
        flight = (int)MathF.Ceiling(Hz * seconds);
    }

    private void Shoot(BasketballPlayer p)
    {
        shooter = p.Id;
        Target = -1;
        Face(p, Goal);
        float range = Vector2.Distance(Goal, p.Position);
        bool dunk = range < 1.18f && (sprinting && p.Home || p.Role >= 3);
        bool layup = !dunk && range < 2.6f;
        // The feet at release decide the value, including the straight corner segments.
        Points = range > 6.75f || MathF.Abs(p.Z) > 6.6f ? 3 : 2;
        float timing = Charge - ReleaseTick;
        var mark = players[Nearest(Defense, p.Position)];
        float gap = Vector2.Distance(mark.Position, p.Position);
        bool contest = mark.Pose == BasketballPose.Contest;
        float pressure = Math.Clamp((1.7f - gap) * .8f, 0, 1);
        if (!mark.Home && gap < 1.65f && mark.Recovery == 0)
        {
            mark.Animate(BasketballPose.Contest, 30);
            mark.Recovery = 42;
        }
        float error = MathF.Max(0, MathF.Abs(timing) - 2) * .014f;
        if (layup) error = MathF.Min(.046f, error * .19f);
        if (dunk) error = 0;
        error += pressure * (contest ? .24f : .08f) + MathF.Max(0, range - 8.6f) * .16f;
        var forward = Unit(Goal - p.Position);
        var side = new Vector2(-forward.Y, forward.X);
        float miss = MathF.CopySign(MathF.Min(error, 2.1f), timing);
        var aim = Goal + miss * (.84f * forward + (random.Next(2) == 0 ? .54f : -.54f) * side);
        if (timing > 0 && aim.X * Direction > Goal.X * Direction + .28f)
            aim.X = Goal.X + Direction * .28f;
        var pose = dunk ? BasketballPose.Dunk : layup ? BasketballPose.Layup : BasketballPose.Shoot;
        Report(dunk ? BasketballEvent.Dunk : layup ? BasketballEvent.Layup : pressure > .55f ?
            BasketballEvent.Contested : timing < -7 ? BasketballEvent.Early : timing > 7 ? BasketballEvent.Late : BasketballEvent.Clean);
        p.Animate(pose, 28);
        SetBall(p.Position + forward * MathF.Min(.41f, range), dunk ? 3.22f : 2.6f);
        Launch(BasketballBall.Shot, aim, Rim, dunk ? .16f : .45f + range * .062f, dunk ? .06f : .74f + range * .135f);
        Charge = cut = screen = 0;
    }

    private void Fly()
    {
        if (Ball == BasketballBall.Loose)
        {
            LooseBall();
            return;
        }
        float t = (float)++elapsed / flight;
        SetBall(Vector2.Lerp(launch, destination, t), height + t * (endHeight - height) + 4 * loft * t * (1 - t));
        if (Ball == BasketballBall.Pass)
        {
            if (t > .1f && t < .94f)
            {
                var defender = players[Nearest(Defense, Ground)];
                float reach = defender.Pose == BasketballPose.Steal ? 1.08f : .38f;
                if (Vector2.DistanceSquared(defender.Position, Ground) < reach * reach)
                {
                    Possess(defender);
                    Report(BasketballEvent.Steal);
                    return;
                }
            }
            if (t >= 1) Possess(players[Target]);
            return;
        }

        if (t < .32f && BallPosition.Y < 3.34f)
        {
            foreach (var p in players)
            {
                if (p.Home == HomePossession || p.Pose != BasketballPose.Contest || p.PoseTick is < 6 or > 21) continue;
                if (Vector2.DistanceSquared(Ground, p.Position) > .78f) continue;
                Ricochet(Unit(launch - destination), false);
                Report(BasketballEvent.Block);
                return;
            }
        }
        if (t < 1) return;
        var off = Ground - Goal;
        if (off.Length() <= .225f - Radius)
        {
            if (HomePossession) HomeScore += Points;
            else AwayScore += Points;
            Ball = BasketballBall.Net;
            inbound = new(HomePossession ? Length + .28f : -.28f, 1.8f);
            players[shooter].Animate(BasketballPose.Celebrate, Hz);
            Enter(BasketballPhase.Basket);
            return;
        }
        bool hit = off.Length() < .35f;
        if (off.X * Direction > .24f) off.X = -Direction * .21f;
        Ricochet(Unit(off), hit);
    }

    private void Ricochet(Vector2 direction, bool rim)
    {
        Ball = BasketballBall.Loose;
        rimHit = rim;
        if (rim) ShotTicks = 14 * Hz;
        float speed = rim ? 3.3f : 4.5f;
        velocity = new(direction.X * speed, rim ? 2 : -.8f, direction.Y * speed);
        if (players[Controlled].Pose != BasketballPose.Rebound)
            Controlled = Nearest(0, Ground + direction * 1.75f);
    }

    private void LooseBall()
    {
        velocity.Y -= 9.81f / Hz;
        BallPosition += velocity / Hz;
        if (Ground.X is < 0 or > Length || MathF.Abs(Ground.Y) > HalfWidth)
        {
            Whistle(BasketballEvent.Out);
            return;
        }
        if (BallPosition.Y <= Radius)
        {
            SetBall(Ground, Radius);
            velocity = new(velocity.X * .76f, MathF.Abs(velocity.Y) * .62f, velocity.Z * .76f);
        }
        if (BallPosition.Y > 3.08f) return;
        BasketballPlayer? closest = null;
        float best = float.MaxValue;
        foreach (var p in players)
        {
            if (p.ActionTicks > 0 && p.Id == shooter) continue;
            float gap = Vector2.Distance(p.Position, Ground);
            if (gap < 1.6f && p.Id != Controlled && p.Recovery == 0 && BallPosition.Y > 2.4f && velocity.Y < 0)
            {
                p.Animate(BasketballPose.Rebound, 30);
                p.Recovery = 40;
            }
            bool high = p.Pose is BasketballPose.Rebound or BasketballPose.Contest && p.PoseTick is >= 5 and < 23;
            if (gap >= best || gap > (high ? 1.25f : .85f) || !high && BallPosition.Y > 2.12f) continue;
            best = gap;
            closest = p;
        }
        if (closest == null) return;
        Possess(closest);
        Report(BasketballEvent.Rebound);
    }

    private void DropThrough()
    {
        float t = (float)PhaseTick / Hz;
        SetBall(Goal, MathF.Max(Radius, Rim - 3 * t - 4.9f * t * t));
    }
}
