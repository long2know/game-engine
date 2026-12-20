using System.Numerics;

namespace LockNine;

public sealed partial class FootballGame
{
    private int flightTick, flightTicks;
    private float loft;
    private Vector2 release, landing;

    // Pre-snap play art samples the very same X/Z path as the receiver and QB.
    public Vector2 RoutePoint(int target, float seconds)
    {
        if (!Pass || target is < 1 or > 4) throw new ArgumentOutOfRangeException(nameof(target));
        return Route(players[Offense + 1 + target], seconds);
    }

    private static float RouteSpeed(FootballPlayer receiver) =>
        receiver.Target switch { 1 => 8.9f, 2 => 8.6f, 3 => 8.4f, _ => 7.8f };

    private Vector2 Route(FootballPlayer receiver, float seconds)
    {
        float yards = MathF.Max(0, seconds) * RouteSpeed(receiver) * receiver.SpeedScale;
        (float stem, float forward, float across) = Play == FootballPlay.Cross ? receiver.Target switch
        {
            1 => (6, .5f, .87f), 2 => (11, .35f, -.94f),
            3 => (3, .1f, -.99f), _ => (3, .25f, -.97f)
        } : receiver.Target switch
        {
            3 => (4, .99f, .14f), 4 => (6, .93f, .37f), _ => (0, 1, 0)
        };
        float cut = MathF.Max(0, yards - stem);
        var aim = receiver.Start + new Vector2(Direction * (yards - cut + cut * forward), cut * across);
        aim.X = Math.Clamp(aim.X, -7, 107);
        return InField(aim);
    }

    private Vector2 Lead(FootballPlayer receiver)
    {
        var from = players[Offense].Position;
        var aim = receiver.Position;
        for (int i = 0; i < 3; i++)
        {
            float travel = MathF.Max(.28f, Vector2.Distance(from, aim) / 26);
            aim = Route(receiver, Seconds + travel);
        }
        return from + 48 * Limit((aim - from) / 48);
    }

    private int ReadCoverage()
    {
        int wait = (Play == FootballPlay.Cross ? 72 : 100) + 8 * (mesaSnaps % 4);
        if (PlayTick < wait) return 0;
        int best = 0;
        float bestScore = float.NegativeInfinity;
        for (int target = 1; target <= 4; target++)
        {
            var receiver = players[Offense + 1 + target];
            var aim = Lead(receiver);
            float space = 12;
            for (int i = 0; i < 11; i++)
                space = MathF.Min(space, Vector2.Distance(players[Defense + i].Position, aim));
            float gain = (aim.X - LineX) * Direction;
            float score = space + .45f * MathF.Min(gain, YardsToGo) - .3f * Vector2.Distance(aim, receiver.Position);
            if (score <= bestScore) continue;
            bestScore = score;
            best = target;
        }
        return best;
    }

    private void Throw(int targetId)
    {
        players[Offense].Technique = FootballPose.Set;
        release = players[Offense].Position;
        landing = Lead(players[targetId]);
        float distance = Vector2.Distance(release, landing);
        flightTick = 0;
        flightTicks = (int)MathF.Ceiling(Hz * MathF.Max(.28f, distance / 26));
        loft = .65f + .095f * distance;
        TargetId = targetId;
        Carrier = -1;
        if (HomeOffense) Controlled = TargetId;
    }

    private bool InBounds(Vector2 catchPoint)
    {
        // Room for two feet in Pro; one foot in College.
        float margin = College ? .1f : .45f;
        return MathF.Abs(catchPoint.Y) < HalfWidth - margin &&
            catchPoint.X > -10 + margin && catchPoint.X < 110 - margin;
    }

    private void Fly()
    {
        float t = (float)++flightTick / flightTicks;
        var at = Vector2.Lerp(release, landing, t);
        BallX = at.X;
        BallZ = at.Y;
        if (Kick)
        {
            FlyKick(t, at);
            return;
        }
        BallY = 1.8f - .32f * t + 4 * t * (1 - t) * loft;
        var receiver = players[TargetId];
        float reach = Vector2.Distance(receiver.Position, at);
        if (BallY < 3.8f && t > .2f)
        {
            foreach (var defender in players)
            {
                if (defender.Home == HomeOffense || defender.Pose == FootballPose.Down) continue;
                float gap = Vector2.DistanceSquared(defender.Position, at);
                if (defender.Pose == FootballPose.Dive)
                {
                    if (PlayTick - defender.TechniqueStart >= 18 || BallY >= 2.2f || gap > 1.7f * 1.7f) continue;
                    TargetId = -1;
                    landing = at;
                    BallY = .1f;
                    Finish(FootballResult.Incomplete, at);
                    return;
                }
                bool highPoint = defender.Pose == FootballPose.Jump &&
                    PlayTick - defender.TechniqueStart is >= 4 and < 22;
                if (highPoint ? gap > 1.4f * 1.4f : BallY >= 2.5f || gap > .78f) continue;
                if (defender.Pose != FootballPose.Jump) defender.Pose = FootballPose.Reach;
                if ((!highPoint && reach <= .9f) || !InBounds(defender.Position)) continue;
                BeginReturn(defender);
                return;
            }
        }
        if (flightTick < flightTicks) return;
        TargetId = -1;
        if (reach > 1.15f || !InBounds(receiver.Position))
        {
            BallY = .1f;
            Finish(FootballResult.Incomplete, at);
            return;
        }
        Carrier = receiver.Id;
    }
}
