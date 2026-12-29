using System.Numerics;

namespace LockNine;

public sealed partial class HandballGame
{
    private const float Gravity = 9.81f;

    private void Throw(HandballPlayer p)
    {
        launch = BallPosition;
        thrower = p.Id;
        Owner = -1;
        elapsed = Steps = HeldTicks = 0;
        float speed, height;
        if (p.Pose == HandballPose.Pass)
        {
            Ball = HandballBall.Pass;
            passes++;
            if (p.Home) Controlled = Target;
            height = 1.38f;
            speed = 17.5f;
        }
        else
        {
            Ball = HandballBall.Shot;
            bool jump = p.Pose == HandballPose.Jump;
            float range = Vector2.Distance(Ground, Goal);
            float post = MathF.Abs(aim.Y) > .24f ? MathF.Sign(aim.Y) : -MathF.CopySign(1, p.Z);
            if (!p.Home && random.Next(3) == 0) post = -post;
            float error = .09f + .13f * MathF.Max(0, range - 10) + .035f * MathF.Max(0, MathF.Abs(p.Z) - 5);
            destination = At(Length, post * 1.18f + error * (2 * random.NextSingle() - 1));
            height = MathF.Max(Radius, (jump ? 1.61f : .49f) + .65f * error * (2 * random.NextSingle() - 1));
            speed = jump ? 25.5f : 22;
        }
        flight = Math.Max(7, (int)MathF.Round(Vector2.Distance(Ground, destination) / speed * Hz));
        float duration = flight / (float)Hz;
        velocity = (new Vector3(destination.X, height, destination.Y) - launch) / duration;
        velocity.Y += .5f * Gravity * duration;
    }

    private void Fly()
    {
        elapsed++;
        if (Ball == HandballBall.Loose)
        {
            LooseBall();
            return;
        }
        var previous = Ground;
        float t = elapsed / (float)Hz;
        BallPosition = launch + velocity * t - Vector3.UnitY * (.5f * Gravity * t * t);
        var ray = Ground - previous;
        for (int i = Defense; i < Defense + 6; i++)
        {
            var p = players[i];
            bool block = p.Pose == HandballPose.Block && p.Acting;
            bool steal = p.Pose == HandballPose.Steal && p.PoseTick < 13;
            float reach = block ? .68f : steal ? .93f : .33f;
            float height = block ? 2.16f + p.Lift : steal ? 2 : 1.78f;
            float u = Math.Clamp(Vector2.Dot(p.Position - previous, ray) / MathF.Max(.0001f, ray.LengthSquared()), 0, 1);
            if (BallPosition.Y > height || Vector2.DistanceSquared(previous + ray * u, p.Position) > reach * reach)
                continue;
            if (Ball == HandballBall.Pass)
            {
                Acquire(p);
                Report(HandballEvent.Interception);
            }
            else
            {
                if (!block) p.Animate(HandballPose.Reach, 17);
                Report(HandballEvent.Block);
                Ball = HandballBall.Loose;
                velocity = new(-Direction * 4.6f, .81f, MathF.CopySign(3.4f, Ground.Y - p.Z));
                elapsed = 0;
                Controlled = Nearest(0, Ground);
            }
            return;
        }
        if (Ball == HandballBall.Pass)
        {
            if (elapsed >= flight) Acquire(players[Target]);
            return;
        }

        var keeper = players[Defense + 6];
        if (Depth(Ground.X) >= Depth(keeper.X) - .13f)
        {
            float reach = BallPosition.Y is < .68f or > 1.58f ? .57f : .75f;
            if (MathF.Abs(Ground.Y - keeper.Z) < reach && BallPosition.Y is >= 0 and < 2.03f)
            {
                Acquire(keeper);
                keeper.Animate(HandballPose.Catch, 16);
                Report(HandballEvent.Save);
                return;
            }
        }
        if (elapsed < flight) return;
        if (MathF.Abs(Ground.Y) <= Post - Radius && BallPosition.Y is >= Radius and <= 2 - Radius)
        {
            if (HomePossession) HomeScore++;
            else AwayScore++;
            Ball = HandballBall.Net;
            launch = BallPosition;
            Enter(HandballPhase.Goal);
        }
        else
        {
            Acquire(keeper);
            Report(HandballEvent.Wide);
        }
    }

    private void LooseBall()
    {
        velocity.Y -= Gravity / Hz;
        var next = BallPosition + velocity / Hz;
        if (next.Y < Radius)
        {
            next.Y = Radius;
            velocity *= .74f;
            velocity.Y = MathF.Abs(velocity.Y) * .64f;
        }
        BallPosition = next;
        if (next.X < 0 || next.X > Length || MathF.Abs(next.Z) > HalfWidth)
        {
            HomePossession = !HomePossession; // last touched by the blocker
            Whistle(HandballEvent.Out);
            return;
        }
        if (elapsed < 6 || next.Y > 1.61f) return;
        int best = Nearest(0, Ground), away = Nearest(7, Ground);
        if (Vector2.DistanceSquared(players[away].Position, Ground) <
            Vector2.DistanceSquared(players[best].Position, Ground)) best = away;
        if (Vector2.DistanceSquared(players[best].Position, Ground) < .85f || elapsed > 110)
            Acquire(players[best]);
    }

    private void SettleGoal()
    {
        if (PhaseTick > 100) return;
        float t = PhaseTick / (float)Hz;
        float push = MathF.Min(.82f, t * 21) + .24f * MathF.Sin(19 * t) * MathF.Exp(-4 * t);
        float fall = MathF.Max(0, t - .04f);
        float y = MathF.Max(Radius, launch.Y - fall * (2 + .5f * Gravity * fall));
        BallPosition = new(launch.X + Direction * push, y, launch.Z * (1 - .21f * MathF.Min(1, t)));
        foreach (var p in players)
        {
            p.PoseTick++;
            p.Velocity *= .84f;
            if (!p.Keeper) p.Position = InCourt(p.Position + p.Velocity / Hz);
            if (p.Acting || p.Pose == HandballPose.Celebrate) continue;
            if (p.Home == HomePossession) p.Animate(HandballPose.Celebrate, 80);
            else p.Animate(HandballPose.Ready);
        }
    }
}
