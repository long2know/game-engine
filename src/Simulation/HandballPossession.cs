using System.Numerics;
using static LockNine.HandballInput;

namespace LockNine;

public sealed partial class HandballGame
{
    private int touch;
    private float drive;

    private void Acquire(HandballPlayer p)
    {
        bool turnover = HomePossession != p.Home;
        bool receiving = Ball == HandballBall.Pass;
        if (turnover) passes = press = 0;
        if (turnover || Ball != HandballBall.Pass || p.Id != Target) queued = 0;
        HomePossession = p.Home;
        Owner = p.Id;
        Target = -1;
        Ball = HandballBall.Held;
        Dribbled = false;
        distance = touch = bounce = Steps = HeldTicks = 0;
        if (p.Home) Controlled = Owner;
        else
        {
            drive = 4 * random.NextSingle() - 2;
            if (turnover || players[Controlled].Keeper ||
                Vector2.DistanceSquared(players[Controlled].Position, p.Position) > 64)
                Controlled = Nearest(0, p.Position);
        }
        Face(p, Goal);
        if (receiving) p.Animate(HandballPose.Catch, 9);
        else p.Animate(HandballPose.Carry);
        BallPosition = HandPoint(p);
    }

    private HandballInput Mesa(HandballPlayer p)
    {
        float range = Vector2.Distance(Goal, p.Position);
        if (ClockTicks < 25 || range < 10.2f && touch > 22)
            return (p.Id + Tick / 41) % 3 == 0 ? Shoot : Jump;
        if ((touch >= 43 && passes < 2 && range > 13) || touch > 150) return Pass;
        if (!Dribbled && Steps >= 2) return Dribble;
        return 0;
    }

    private void Handle(HandballPlayer p, HandballInput action, Vector2 stick)
    {
        if (p.Throwing) return;
        touch++;
        if (!p.Home)
        {
            action = Mesa(p);
            stick = action == Pass ? new(-.77f, drive * .36f) : default;
        }
        if (p.Keeper)
        {
            if (touch > 40 || p.Home && action.HasFlag(Pass)) BeginPass(p, stick);
            return;
        }

        if (Ball == HandballBall.Bounce)
        {
            // The last bounce has to come back to the hand before a throw can start.
            bounce = (bounce + 1) % BounceTicks;
            if (action != 0) (queued, queuedAim) = (action, stick);
            if (queued == 0 || bounce is > 2 and < BounceTicks - 2) return;
            Ball = HandballBall.Held;
            queued &= ~Dribble;
            action = 0;
        }
        if (queued != 0)
        {
            (action, stick) = (queued, queuedAim);
            queued = 0;
        }
        HeldTicks++;
        if (action.HasFlag(Pass)) BeginPass(p, stick);
        else if ((action & (Jump | Shoot)) != 0)
        {
            aim = stick;
            Face(p, Goal);
            bool jump = action.HasFlag(Jump);
            p.Animate(jump ? HandballPose.Jump : HandballPose.Shoot, jump ? 36 : 20);
        }
        else if (action.HasFlag(Dribble))
        {
            if (Dribbled) Whistle(HandballEvent.DoubleDribble);
            else
            {
                Dribbled = true;
                Ball = HandballBall.Bounce;
                distance = bounce = Steps = HeldTicks = 0;
            }
        }
        else if (HeldTicks >= 3 * Hz) Whistle(HandballEvent.Time);
    }

    private void BeginPass(HandballPlayer from, Vector2 stick)
    {
        float best = float.NegativeInfinity;
        for (int i = Attack; i < Attack + 6; i++)
        {
            var p = players[i];
            if (p == from) continue;
            var gap = p.Position - from.Position;
            float room = Vector2.Distance(players[Nearest(Defense, p.Position)].Position, p.Position);
            float score = 14 * Vector2.Dot(stick, Unit(gap)) + .41f * Direction * gap.X
                          + .95f * MathF.Min(5, room) - .18f * gap.Length();
            if (score <= best) continue;
            best = score;
            Target = p.Id;
        }
        var receiver = players[Target];
        destination = InCourt(receiver.Position + receiver.Velocity * .32f);
        Face(from, destination);
        from.Animate(HandballPose.Pass, 17);
    }

    private static int Release(HandballPlayer p) => p.Pose switch
    {
        HandballPose.Pass => 7,
        HandballPose.Shoot => 9,
        _ => 18,
    };

    private Vector3 HandPoint(HandballPlayer p)
    {
        var forward = new Vector2(MathF.Cos(p.Yaw), MathF.Sin(p.Yaw));
        var right = new Vector2(-forward.Y, forward.X);
        float ahead = .38f, side = .31f, height = 1.33f + .036f * MathF.Sin(p.Stride * 3.8f);
        if (p.Throwing)
        {
            float t = p.PoseTick / (float)Release(p);
            float load = Math.Clamp(t / .53f, 0, 1), snap = Math.Clamp((t - .53f) / .47f, 0, 1);
            ahead -= .69f * load - .8f * snap;
            side += .054f * load - .15f * snap;
            height += .56f * load - (p.Pose == HandballPose.Jump ? .01f : .15f) * snap;
        }
        else if (Ball == HandballBall.Bounce)
        {
            float rise = MathF.Abs(MathF.Cos(MathF.PI * bounce / BounceTicks));
            height = Radius + (1.24f - Radius) * rise;
            ahead += .11f * (1 - rise);
            side += .12f;
        }
        var spot = p.Position + forward * ahead + right * side;
        return new Vector3(spot.X, height + p.Lift, spot.Y);
    }

    private void Carry(HandballPlayer p)
    {
        BallPosition = HandPoint(p);
        if (Phase != HandballPhase.Live) return;
        if (p.Throwing)
        {
            if (p.PoseTick == Release(p)) Throw(p);
            return;
        }
        if (p.Keeper || touch < 5) return;
        for (int i = Defense; i < Defense + 6; i++)
        {
            var defender = players[i];
            if (defender.Pose != HandballPose.Steal || defender.PoseTick is < 3 or > 12) continue;
            float reach = defender.Id == Controlled ? 1.38f : .89f;
            if (Vector2.DistanceSquared(Ground, defender.Position) > reach * reach) continue;
            Acquire(defender);
            Report(HandballEvent.Steal);
            return;
        }
    }
}
