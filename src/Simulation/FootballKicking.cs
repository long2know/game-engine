using System.Numerics;

namespace LockNine;

public sealed partial class FootballGame
{
    private const int StrikeTick = 8;
    private float kickHeight;

    private void Kickoff(int yard)
    {
        spot = new(HomeOffense ? yard : 100 - yard, 0);
        Ready(true, FootballPlay.Kickoff);
    }

    private (float Depth, float Width) KickAlignment(bool kicking, int slot)
    {
        if (Play == FootballPlay.Kickoff)
        {
            float lane = (slot % 2 == 0 ? 1 : -1) * ((slot + 1) / 2) * 4.4f;
            if (kicking) return (slot == 0 ? -.5f : -1, lane);
            if (slot == 5) return (55, 0);
            return (slot < 3 ? 34 : slot < 7 ? 26 : 12, lane);
        }
        if (Play == FootballPlay.Punt)
        {
            if (kicking && slot == 0) return (-9, 0);
            if (!kicking && slot == 5) return (40, 0);
            if (!kicking && slot is 4 or 6) return (23, slot == 4 ? 12 : -12);
        }
        else if (kicking)
        {
            if (slot == 0) return (-7, 0);
            if (slot == 1) return (-7, 1.1f);
            if (slot is >= 2 and <= 5) return (-1, (slot % 2 == 0 ? -1 : 1) * (slot < 4 ? 6 : 4.5f));
        }
        var (_, depth, width) = (kicking ? Attack : Guard)[slot];
        return (depth, width);
    }

    private void StartKick(float power, float aim)
    {
        if (!HomeOffense)
        {
            // The first kick is always fieldable, down the middle at about the five.
            (power, aim) = Play switch
            {
                FootballPlay.Kickoff => (.65f + .04f * (snaps % 5), .22f * ((snaps + 1) % 3 - 1)),
                FootballPlay.Punt => (.84f + .07f * (snaps % 3), .32f * (snaps % 3 - 1)),
                FootballPlay.ExtraPoint => (.82f, .1f),
                _ => (.9f + .025f * (snaps % 5), .14f * (snaps % 5 - 2))
            };
        }
        power = float.IsFinite(power) ? Math.Clamp(power, 0, 1) : 1;
        aim = float.IsFinite(aim) ? Math.Clamp(aim, -1, 1) : 0;
        release = Play == FootballPlay.Kickoff ? new(LineX, LineZ) : players[Offense].Position;
        Carrier = TargetId = -1;
        flightTick = 0;
        players[Offense].Pose = FootballPose.Kick;
        if (ReturnKick)
        {
            bool punt = Play == FootballPlay.Punt;
            float yards = punt ? 24 + 30 * power : 38 + 34 * power;
            landing = InField(new(LineX + Direction * yards, Direction * aim * 22));
            float hang = punt ? 2.3f + 1.4f * power : 2.1f + 1.9f * power;
            TargetId = Defense + 5;
            if (Vector2.Distance(landing, players[TargetId].Position) > 7 * hang)
            {
                for (int i = Defense; i < Defense + 11; i++)
                    if (Vector2.DistanceSquared(landing, players[i].Position) <
                        Vector2.DistanceSquared(landing, players[TargetId].Position)) TargetId = i;
            }
            // Even a reserve fielding a short, angled kick needs time to get underneath it.
            var returner = players[TargetId];
            float travel = Vector2.Distance(landing, returner.Position) / (9.5f * returner.SpeedScale);
            hang = MathF.Max(hang, travel + .35f);
            flightTicks = (int)MathF.Ceiling(hang * Hz);
            loft = 3.5f * hang;
            kickHeight = 1.2f;
            if (HomeOffense) SwitchDefender();
            else Controlled = TargetId;
            return;
        }

        // Aim is relative to the center of the uprights even from a wide hash.
        float postX = HomeOffense ? 110 : -10;
        float distance = KickDistance;
        float range = KickRange * power;
        var goal = new Vector2(postX, Direction * aim * distance * .2f);
        landing = Vector2.Lerp(release, goal, MathF.Min(1, range / distance));
        kickHeight = range >= distance ? 3.5f + (range - distance) * .16f : .1f;
        loft = MathF.Max(1, MathF.Min(range, distance) * .13f);
        flightTicks = (int)MathF.Ceiling(Hz * MathF.Max(.6f, MathF.Min(range, distance) / 24));
    }

    private void SnapKick()
    {
        var kicker = players[Offense];
        kicker.Yaw = MathF.Atan2(landing.X - kicker.X, landing.Y - kicker.Z);
        if (Play == FootballPlay.Kickoff) return;
        float t = (float)PlayTick / StrikeTick;
        BallX = LineX + t * (release.X - LineX);
        BallY = .18f + (Play == FootballPlay.Punt ? .82f * t : 0) + 2 * t * (1 - t);
    }

    private Vector2 KickMove(FootballPlayer p, int slot)
    {
        if (p.Id == Offense && PlayTick < 20)
        {
            p.Pose = FootballPose.Kick;
            return default;
        }
        if (!ReturnKick)
        {
            p.Pose = slot >= 7 ? FootballPose.Block : FootballPose.Set;
            return default;
        }
        if (p.Id == TargetId)
        {
            if (flightTicks - flightTick <= 14) p.Pose = FootballPose.Reach;
            return Go(p, landing, 9.5f);
        }
        float lane = p.Start.Y + (landing.Y - p.Start.Y) * .6f;
        if (p.Home == HomeOffense)
            return Go(p, new(landing.X, lane), slot == 0 ? 5.5f : 8.2f);
        return Go(p, InField(new(landing.X - Direction * 16, lane)), 7.6f);
    }

    private void FlyKick(float t, Vector2 at)
    {
        float start = Play == FootballPlay.Punt ? 1 : .18f;
        BallY = start + (kickHeight - start) * t + 4 * t * (1 - t) * loft;
        if (flightTick < flightTicks) return;
        if (!ReturnKick)
        {
            bool good = BallY > 10f / 3 && MathF.Abs(BallZ) < 37f / 12;
            Finish(!good ? FootballResult.MissedKick :
                Conversion ? FootballResult.ExtraPoint : FootballResult.FieldGoal, at);
            return;
        }
        if (HomeOffense ? at.X >= 100 : at.X <= 0)
        {
            TargetId = -1;
            BallY = .1f;
            Finish(FootballResult.Touchback, at);
            return;
        }
        BeginReturn(players[TargetId]);
    }
}
