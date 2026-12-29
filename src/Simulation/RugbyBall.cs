using System.Numerics;

namespace LockNine;

public sealed partial class RugbyGame
{
    private Vector2 launch;
    private float release, arrival, arc;
    private int offside;

    public bool CanReceive(RugbyPlayer p)
    {
        if (Phase != RugbyPhase.Live || Owner < 0 || p.Home != HomePossession ||
            p.Id == Owner || p.Pose is RugbyPose.Down or RugbyPose.Tackle) return false;
        var gap = p.Position - players[Owner].Position;
        return gap.X * Direction(p.Home) <= 0 && gap.LengthSquared() is >= 2 and <= 625;
    }

    private void Launch(RugbyBall state, Vector2 to, int ticks, float fromY, float toY, float loft, int target = -1)
    {
        var p = players[Owner];
        SetBall(state);
        LastTouch = Owner;
        Owner = -1;
        Target = target;
        landing = to;
        FlightTicks = ticks;
        launch = p.Position;
        if (state == RugbyBall.Pass)
        {
            if (p.Home) Controlled = target;
            p.Animate(RugbyPose.Pass, 18, MathF.Sign(to.Y - p.Z) * Direction(p.Home));
        }
        else if (state == RugbyBall.Lineout) p.Animate(RugbyPose.ThrowIn, 23);
        else
        {
            p.Yaw = MathF.Atan2(to.Y - p.Z, to.X - p.X);
            p.Animate(RugbyPose.Kick, 24, 1);
            launch += Unit(to - p.Position) * .56f;
        }
        ball = launch;
        velocity = (landing - launch) * Hz / ticks;
        BallY = release = fromY;
        arrival = toY;
        arc = loft;
        BallVy = (arrival - release + 4 * arc) * Hz / ticks;
    }

    private bool Distribute(RugbyPlayer carrier, float side, bool skip)
    {
        int dir = Direction(carrier.Home);
        float best = float.MaxValue;
        RugbyPlayer? mate = null;
        foreach (var p in players)
        {
            if (!CanReceive(p)) continue;
            var gap = p.Position - carrier.Position;
            float cost = MathF.Abs(MathF.Abs(gap.Y) - (skip ? 14 : 6)) + .44f * MathF.Abs(gap.X);
            if (MathF.Abs(side) > .3f && gap.Y * side <= 0) cost += 26;
            if (cost >= best) continue;
            best = cost;
            mate = p;
        }
        if (mate == null) return false;

        // Lead the runner, but never beyond the release line, even while sprinting.
        var to = mate.Position;
        float distance = Vector2.Distance(carrier.Position, to);
        to.X += dir * MathF.Min((carrier.X - mate.X) * dir, distance * .24f);
        int duration = Math.Clamp((int)(Vector2.Distance(carrier.Position, to) * 3.1f), 16, 68);
        Launch(RugbyBall.Pass, to, duration, 1.17f, 1.26f, .14f + .018f * distance, mate.Id);
        return true;
    }

    private void Punt(RugbyPlayer p, float side)
    {
        int dir = Direction(p.Home);
        float distance = Math.Clamp(Length - Depth(p.Home, p.X) - 4, 12, 34);
        var to = p.Position + new Vector2(dir * distance, side * distance * .58f);
        foreach (var q in players)
            if (q.Home == p.Home && (q.X - p.X) * dir > 0) offside |= 1 << q.Id;
        Launch(RugbyBall.Punt, to, 55 + (int)(distance * 2.25f), .27f, Radius, 1.9f + distance * .142f);
    }

    private void Flight()
    {
        float t = (float)BallTick / FlightTicks;
        ball = Vector2.Lerp(launch, landing, t);
        BallY = float.Lerp(release, arrival, t) + 4 * arc * t * (1 - t);
        BallVy = (arrival - release + 4 * arc * (1 - 2 * t)) * Hz / FlightTicks;
    }

    private void Fly()
    {
        if (Ball == RugbyBall.Loose)
        {
            ball += velocity / Hz;
            velocity *= .976f;
            BallVy -= 9.81f / Hz;
            BallY += BallVy / Hz;
            if (BallY < Radius)
            {
                BallY = Radius;
                BallVy = -BallVy * .43f;
            }
        }
        else Flight();

        if (MathF.Abs(BallZ) >= Width)
        {
            float x = BallX;
            if (Ball == RugbyBall.Punt && Depth(HomePossession, launch.X) > 22) x = launch.X;
            Touch(x, BallZ);
            return;
        }
        if (BallX < -InGoal || BallX > Length + InGoal)
        {
            Kickoff(BallX < 0, true);
            return;
        }

        if (Ball is RugbyBall.Kickoff or RugbyBall.Lineout)
        {
            if (BallTick == FlightTicks - 22) players[Target].Animate(RugbyPose.Jump, 40);
            if (BallTick >= FlightTicks) Acquire(players[Target]);
            return;
        }

        if (Ball == RugbyBall.Loose || BallTick >= 6 && BallY < 1.94f)
        {
            RugbyPlayer? catcher = null;
            float best = float.MaxValue;
            foreach (var p in players)
            {
                if ((offside & (1 << p.Id)) != 0 || p.Pose is RugbyPose.Down or RugbyPose.Tackle) continue;
                if (Ball != RugbyBall.Loose && p.Id == LastTouch) continue;
                if (Ball == RugbyBall.Pass && p.Home == HomePossession && p.Id != Target) continue;
                float range = p.Id == Target ? 1.35f : Ball == RugbyBall.Pass ? .88f : 1.13f;
                float distance = Vector2.DistanceSquared(p.Position, ball);
                if (distance > range * range || distance >= best) continue;
                best = distance;
                catcher = p;
            }
            if (catcher != null)
            {
                if (Depth(catcher.Home, BallX) <= 0) Kickoff(catcher.Home, true);
                else
                {
                    if (Ball == RugbyBall.Pass && catcher.Home != HomePossession) Report(RugbyEvent.Interception);
                    Acquire(catcher);
                    if (Depth(catcher.Home, catcher.X) >= Length) Ground(catcher);
                }
                return;
            }
        }
        if (Ball == RugbyBall.Loose || BallTick < FlightTicks) return;
        var bounce = velocity * .38f;
        SetBall(RugbyBall.Loose);
        velocity = bounce;
        BallVy = 3.4f;
        BallY = Radius;
    }

    private void Touch(float x, float z)
    {
        LineUp(!HomePossession, RugbyPhase.Touch);
        x = Math.Clamp(x, 5, Length - 5);
        int s = Math.Sign(z);
        Owner = LastTouch = Side(HomePossession) + 4;
        Target = Side(HomePossession) + 2;
        Controlled = HomePossession ? Target : 2;
        foreach (var p in players)
        {
            int slot = p.Id % 7;
            float d = slot switch { 2 => 1, 5 => 1.1f, 4 => 4, _ => 10 };
            float width = slot switch { 2 => 8, 5 => 11, 4 => 8, 3 => 16, 6 => 21, 1 => 28, _ => 39 };
            p.Position = new(Math.Clamp(x - Direction(p.Home) * d, 1, Length - 1), s * (Width - width));
            p.Yaw = -s * MathF.PI / 2;
        }
        var thrower = players[Owner];
        thrower.Position = ball = new(x, s * Width);
        thrower.Animate(RugbyPose.ThrowIn);
        BallY = 1.98f;
        landing = players[Target].Position;
    }
}
