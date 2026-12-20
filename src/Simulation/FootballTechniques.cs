using System.Numerics;

namespace LockNine;

public sealed partial class FootballGame
{
    private void Technique(FootballPlayer p, int choice, Vector2 input)
    {
        if (Kick && !Returning) return;
        if (choice == 1 && p.Id == Carrier && (Returning || Pass || p.Id != Offense))
        {
            float side = MathF.Abs(input.Y) > .15f ? input.Y : -p.Z;
            if (MathF.Abs(input.Y) <= .15f)
            {
                float closest = 16;
                foreach (var opponent in players)
                {
                    if (opponent.Home == p.Home) continue;
                    float gap = Vector2.DistanceSquared(p.Position, opponent.Position);
                    if (gap >= closest) continue;
                    closest = gap;
                    side = p.Z - opponent.Z;
                }
            }
            p.Burst = new(0, MathF.CopySign(10, side));
            p.Technique = FootballPose.Juke;
        }
        else if (p.Home != BallHome && choice == 2)
        {
            var target = Carrier < 0 ? PassAhead() : players[Carrier].Position + players[Carrier].Velocity * .13f;
            var direction = input.LengthSquared() > .01f ? input : target - p.Position;
            p.Burst = Limit(direction * 10) * 14;
            p.Technique = FootballPose.Dive;
        }
        else if (p.Home != BallHome && choice == 3) p.Technique = FootballPose.Jump;
        else return;
        p.TechniqueStart = PlayTick;
        p.NextTechnique = PlayTick + (p.Technique == FootballPose.Dive ? 72 : 60);
    }

    private Vector2 PassAhead() =>
        Vector2.Lerp(release, landing, MathF.Min(1, (float)(flightTick + 8) / flightTicks));

    private void AutoTechnique(FootballPlayer p)
    {
        if (Kick && !Returning || p.Pose is FootballPose.Block or FootballPose.Reach) return;
        if (p.Home == BallHome)
        {
            if (p.Home || p.Id != Carrier || CanThrow || p.Id == Offense) return;
            for (int i = 0; i < 11; i++)
            {
                var gap = players[i].Position - p.Position;
                if (gap.X * RunDirection < -.5f || gap.LengthSquared() > 2.5f * 2.5f) continue;
                Technique(p, 1, default);
                break;
            }
            return;
        }
        if (Carrier < 0)
        {
            if (flightTick > 6 && flightTicks - flightTick is >= 6 and <= 18 &&
                Vector2.DistanceSquared(p.Position, PassAhead()) < 1.25f * 1.25f)
                Technique(p, (p.Id + snaps) % 3 == 0 ? 2 : 3, default);
            return;
        }
        if (CanThrow || (p.Id + snaps) % 3 != 0) return;
        var runner = players[Carrier];
        var delta = runner.Position - p.Position;
        if (delta.LengthSquared() is > 2 and < 8 && Vector2.Dot(delta, runner.Velocity) > 0)
            Technique(p, 2, default);
    }

    private Vector2 TechniqueMove(FootballPlayer p, Vector2 wish)
    {
        int age = PlayTick - p.TechniqueStart;
        switch (p.Technique)
        {
            case FootballPose.Juke when age < 20:
                p.Pose = FootballPose.Juke;
                return wish * .85f + p.Burst * (age < 10 ? 1 : .25f);
            case FootballPose.Dive when age < 32:
                p.Pose = FootballPose.Dive;
                return age < 18 ? p.Burst : default;
            case FootballPose.Down when age < 26:
                p.Pose = FootballPose.Down;
                return default;
            case FootballPose.Jump when age < 26:
                p.Pose = FootballPose.Jump;
                return wish * .7f;
            case FootballPose.Dive when age < 38:
            case FootballPose.Jump when age < 34:
                return wish * .4f;
            default:
                return wish;
        }
    }

    private bool Tackles(FootballPlayer defender, FootballPlayer runner)
    {
        if (defender.Pose is FootballPose.Down or FootballPose.Jump or FootballPose.Reach) return false;
        var gap = runner.Position - defender.Position;
        bool diving = defender.Pose == FootballPose.Dive;
        if (diving && PlayTick - defender.TechniqueStart >= 18) return false;
        float reach = diving ? 1.7f : defender.Pose == FootballPose.Block ? .65f : 1.06f;
        if (gap.LengthSquared() > reach * reach || diving && Vector2.Dot(gap, defender.Burst) < 0) return false;
        // One cut beats one tackler during the burst, not a pile-up or late contact.
        if (runner.Pose != FootballPose.Juke || runner.Burst == default || PlayTick - runner.TechniqueStart >= 12)
            return true;
        runner.Burst = default;
        defender.Pose = defender.Technique = FootballPose.Down;
        defender.TechniqueStart = PlayTick;
        defender.NextTechnique = Math.Max(defender.NextTechnique, PlayTick + 26);
        defender.Velocity *= .3f;
        return false;
    }
}
