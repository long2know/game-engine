using System.Numerics;

namespace LockNine;

public sealed partial class LacrosseGame
{
    private int Receiver(LacrossePlayer passer, Vector2 stick)
    {
        int target = -1;
        float best = float.MinValue;
        var goal = At(passer.Home, Length - Line, 0);
        bool behind = Depth(passer.Home, passer.X) >= Length - Line - 1;
        var direction = stick != default ? Unit(stick) :
            behind ? Unit(goal - passer.Position - new Vector2(6 * Sign(passer.Home), 0)) :
            new Vector2(Sign(passer.Home), 0);
        foreach (var p in players)
        {
            if (p.Home != passer.Home || p == passer || p.Role == LacrosseRole.Keeper) continue;
            var route = p.Position - passer.Position;
            float range = route.Length();
            var heading = Unit(route);
            float score = Vector2.Dot(heading, direction) * (stick == default ? 26 : 60)
                - .29f * range - MathF.Max(0, range - 32) * 2.2f - MathF.Max(0, 4 - range) * 3;
            if (stick == default)
                score -= Vector2.Distance(p.Position, goal) * (behind ? .95f : .45f);
            foreach (var d in players)
            {
                if (p.Home == d.Home) continue;
                var toDefender = d.Position - passer.Position;
                float along = Vector2.Dot(toDefender, heading);
                if (along < 2 || along > range + 1) continue;
                float gap = (toDefender - heading * along).Length();
                if (gap < 1.25f && (along < 4 || along > range - 4 || range < 12)) score -= 12;
            }
            if (score <= best) continue;
            best = score;
            target = p.Id;
        }
        return target;
    }

    private void WindUp(LacrossePlayer p, bool shoot, Vector2 stick)
    {
        aim = stick;
        Target = shoot ? -1 : Receiver(p, stick);
        landing = shoot ? At(p.Home, Length - Line, 0) : players[Target].Position;
        p.Animate(shoot ? LacrossePose.Shoot : LacrossePose.Pass, shoot ? 25 : 18);
    }

    private void Release(LacrossePlayer p)
    {
        bool shot = p.Pose == LacrossePose.Shoot;
        float range = Vector2.Distance(landing, p.Position);
        float y = 1.52f;
        if (shot)
        {
            var keeper = players[p.Home ? 10 : 0];
            float side = MathF.Abs(aim.Y) > .18f ? MathF.Sign(aim.Y) :
                range < 8.5f ? -MathF.CopySign(1, keeper.Z) : 0;
            float error = Math.Clamp((range - 14) * .055f, 0, .8f);
            landing.Y = side * (.735f + error);
            y = (side < 0 ? 1.49f : side > 0 ? .38f : .95f) + 1.3f * error;
        }
        else
        {
            var runner = players[Target];
            landing = Allowed(runner, runner.Position + runner.Velocity * MathF.Min(.75f, range / 25f));
        }
        var direction = Unit(landing - p.Position);
        var origin = p.Position + direction * (p.Role == LacrosseRole.Defense ? 1.28f : .97f);
        BallPosition = new(origin.X, 1.7f, origin.Y);
        travel = Math.Max(3, (int)MathF.Ceiling(Vector2.Distance(origin, landing) * Hz / (shot ? 36 : 25)));
        float seconds = travel * Dt;
        BallVelocity = (new Vector3(landing.X, y, landing.Y) - BallPosition) / seconds
            + Vector3.UnitY * (4.905f * seconds);
        flight = 0;
        Owner = -1;
        Ball = shot ? LacrosseBall.Shot : LacrosseBall.Pass;
    }

    private void Loose(Vector3 position, Vector3 velocity)
    {
        Owner = Target = -1;
        flight = relay = 0;
        Ball = LacrosseBall.Loose;
        BallPosition = position;
        BallVelocity = velocity;
        Controlled = Closest(true, Ground);
    }

    private void Fly()
    {
        var previous = BallPosition;
        flight++;
        BallPosition += BallVelocity * Dt - Vector3.UnitY * (4.905f * Dt * Dt);
        BallVelocity -= Vector3.UnitY * (9.81f * Dt);
        if (BallPosition.X < 0 || BallPosition.X > Length || MathF.Abs(BallPosition.Z) > Width)
        {
            OutOfBounds();
            return;
        }
        if (Cage(previous)) return;
        if (BallPosition.Y < Radius)
        {
            BallPosition = new(BallPosition.X, Radius, BallPosition.Z);
            float bounce = BallVelocity.Y < -1.5f ? -.41f * BallVelocity.Y : 0;
            var velocity = new Vector3(.944f * BallVelocity.X, bounce, .944f * BallVelocity.Z);
            if (Ball != LacrosseBall.Loose) Loose(BallPosition, velocity * .54f);
            else BallVelocity = velocity;
        }
        if (Ball == LacrosseBall.Pass)
        {
            var receiver = players[Target];
            if (flight >= travel - 3 && Vector2.DistanceSquared(receiver.Position, Ground) < 2.25f)
            {
                Acquire(receiver, LacrossePose.Receive);
                return;
            }
            foreach (var p in players)
            {
                if (p.Home == HomePossession || flight < 5 || BallPosition.Y > 2.04f ||
                    Vector2.DistanceSquared(p.Position, Ground) > .86f) continue;
                Acquire(p, LacrossePose.Receive);
                Report(LacrosseEvent.Intercept);
                return;
            }
            if (flight > travel) Loose(BallPosition, BallVelocity * .33f);
        }
        else if (Ball == LacrosseBall.Loose && flight > 8 && BallPosition.Y < .97f)
        {
            float best = float.MaxValue;
            LacrossePlayer? pickup = null;
            foreach (var p in players)
            {
                if (p.Pose == LacrossePose.Ready && p.Acting > 0) continue;
                float range = Vector2.Distance(p.Position, Ground);
                float reach = p.Role == LacrosseRole.Keeper ? 1.94f : Reach(p) * .76f;
                if (range > reach || range >= best) continue;
                pickup = p;
                best = range;
            }
            if (pickup != null)
            {
                Acquire(pickup, LacrossePose.Scoop);
                if (Event != LacrosseEvent.Check) Report(LacrosseEvent.Pickup);
            }
        }
    }

    private bool Cage(Vector3 previous)
    {
        bool right = BallPosition.X > Mid;
        int dir = Sign(right);
        float line = right ? Length - Line : Line;
        float depth = (BallPosition.X - line) * dir, before = (previous.X - line) * dir;
        if (depth < -2 || depth > Net + .3f) return false;
        var keeper = players[right ? 10 : 0];
        float guard = (keeper.X - line) * dir;
        if (Ball == LacrosseBall.Shot && before < guard && depth >= guard)
        {
            var at = Vector3.Lerp(previous, BallPosition, (guard - before) / (depth - before));
            if (at.Y < Bar + .18f && MathF.Abs(at.Z - keeper.Z) < .46f)
            {
                Acquire(keeper, LacrossePose.Save);
                Report(LacrosseEvent.Save);
                return true;
            }
        }
        // Only a front crossing scores. A pass from X can clear the roof,
        // but a low feed into the sloping rear mesh rebounds into play.
        if (before < 0 && depth >= 0)
        {
            var at = Vector3.Lerp(previous, BallPosition, -before / (depth - before));
            if (MathF.Abs(at.Z) < Post - Radius && at.Y <= Bar - Radius && at.Y >= 0)
            {
                HomePossession = right;
                if (right) HomeScore++;
                else AwayScore++;
                BallPosition = at + new Vector3(dir * .28f, 0, 0);
                BallVelocity = default;
                Ball = LacrosseBall.Net;
                Target = -1;
                Enter(LacrossePhase.Goal);
                if (players[LastTouch].Home == right) players[LastTouch].Animate(LacrossePose.Celebrate);
                return true;
            }
            if (MathF.Abs(at.Z) < Post + .1f && at.Y < Bar + .1f)
            {
                Loose(at - Vector3.UnitX * (dir * .12f), new(-dir * 7, 1.4f, at.Z * 6));
                Report(LacrosseEvent.Pipe);
                return true;
            }
        }
        if (before > 0 && depth < Net)
        {
            float taper = 1 - MathF.Max(0, depth) / Net;
            if (MathF.Abs(BallPosition.Z) < Post * taper + Radius && BallPosition.Y < Bar * taper + Radius)
            {
                Loose(previous, new(dir * 5, .9f, MathF.CopySign(3, previous.Z)));
                Report(LacrosseEvent.Back);
                return true;
            }
        }
        return false;
    }

    private void OutOfBounds()
    {
        var a = players[Closest(true, Ground)];
        var b = players[Closest(false, Ground)];
        bool shot = Ball == LacrosseBall.Shot;
        // The closest player backs up a missed shot, regardless of last touch.
        bool home = shot ? Vector2.DistanceSquared(a.Position, Ground) <= Vector2.DistanceSquared(b.Position, Ground)
            : !players[LastTouch].Home;
        var restart = home ? a : b;
        restart.Position = Allowed(restart, Ground);
        restart.Velocity = default;
        restart.Yaw = MathF.Atan2(-restart.Z, Mid - restart.X);
        Acquire(restart, LacrossePose.Cradle);
        Report(shot ? LacrosseEvent.Backup : LacrosseEvent.Out);
        Enter(LacrossePhase.Out);
    }
}
