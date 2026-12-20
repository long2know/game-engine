using System.Numerics;
using static LockNine.FootballRole;

namespace LockNine;

public sealed partial class FootballGame
{
    // Slots 2..5 are the four reads. Defensive slots 0..3 have their coverage.
    private static readonly (FootballRole Role, float Depth, float Width)[] Attack =
    [
        (QB, -4.1f, 0), (RB, -5.7f, -2.6f), (WR, -.3f, -18), (WR, -.3f, 18),
        (WR, -1.2f, -8), (TE, -.4f, 5), (OL, -.45f, -3), (OL, -.45f, -1.5f),
        (OL, -.45f, 0), (OL, -.45f, 1.5f), (OL, -.45f, 3)
    ];
    private static readonly (FootballRole Role, float Depth, float Width)[] Guard =
    [
        (CB, 4, -17), (CB, 5, 17), (CB, 4, -8), (LB, 4.3f, 6), (LB, 5, -.5f),
        (S, 12, -11), (S, 13, 11), (DL, .7f, -3.6f), (DL, .7f, -1.3f),
        (DL, .7f, 1.3f), (DL, .7f, 3.6f)
    ];
    private readonly Vector2[] wishes = new Vector2[22];
    private int press;
    private bool Running => !Pass || scrambled || Carrier > Offense;
    private int HelpSlot => lastRead < 0 ? -1 : Attack[lastRead].Width < 0 ? 5 : 6;

    private void Formation()
    {
        press = (snaps + 1) % 4;
        rotateEdge = snaps % 3 == 2;
        foreach (var p in players)
        {
            int slot = p.Id % 11;
            bool offense = p.Home == HomeOffense;
            var (role, depth, width) = (offense ? Attack : Guard)[slot];
            if (Kick) (depth, width) = KickAlignment(offense, slot);
            else
            {
                if (!offense && slot == press) depth -= 1.5f;
                if (!offense && slot == HelpSlot) (depth, width) = (8, Attack[lastRead].Width * .7f);
                if (!HomeOffense && p.Home)
                {
                    if (Coverage == FootballDefense.Blitz && slot == 4) (depth, width) = (2.5f, -5);
                    if (Coverage == FootballDefense.Deep && role is CB or S) depth += 3;
                    if (Coverage == FootballDefense.Stack && role == S) (depth, width) = (6, MathF.Sign(width) * 5);
                }
                if (!Pass && role == QB) depth = -2.2f;
                if (!Pass && role == RB) (depth, width) = (-5, Play == FootballPlay.Sweep ? .9f : 0);
            }
            p.Role = role;
            Dress(p, offense ? slot : slot + 11);
            p.Target = Pass && offense && slot is >= 2 and <= 5 ? slot - 1 : 0;
            p.Position = p.Start = InField(At(depth, width));
            p.Yaw = (offense ? Direction : -Direction) * MathF.PI / 2;
            p.Velocity = default;
            p.Pose = p.LastPose = p.Technique = FootballPose.Set;
            p.Stride = p.PoseTick = p.NextTechnique = 0;
        }
        Carrier = Kick ? -1 : Offense;
        TargetId = ReturnKick ? Defense + 5 : -1;
        Controlled = HomeOffense ? Offense : ReturnKick ? TargetId : Defense + 4;
        landing = new(LineX, LineZ);
        (BallX, BallY, BallZ) = (LineX, .18f, LineZ);
    }

    private static Vector2 InField(Vector2 at) =>
        Vector2.Clamp(at, new(-9.8f, -HalfWidth + .2f), new(109.8f, HalfWidth - .2f));

    private static Vector2 Limit(Vector2 v) => v / MathF.Max(1, v.Length());
    private static Vector2 Go(FootballPlayer p, Vector2 goal, float speed) => Limit(goal - p.Position) * speed;

    private void MovePlayers(Vector2 stick, bool sprint)
    {
        // Make all decisions from the same tick, independent of which side has the ball.
        foreach (var p in players)
        {
            int slot = p.Id % 11;
            p.Pose = FootballPose.Move;
            var wish = Returning ? ReturnMove(p, slot) : Kick ? KickMove(p, slot) :
                p.Home == HomeOffense ? AttackMove(p, slot) : GuardMove(p, slot);
            bool manual = p.Id == Controlled && stick.LengthSquared() > .01f &&
                (Defending || p.Id == Carrier && (Returning || Pass || slot != 0));
            if (manual)
            {
                wish = Limit(stick) * (sprint ? p.Role == QB ? 8.4f : 9.6f : 6.8f);
                if (p.Pose == FootballPose.Block) wish.X = MathF.Min(wish.X, .6f);
            }
            if (p.Id != Controlled && p.NextTechnique <= PlayTick) AutoTechnique(p);
            wishes[p.Id] = TechniqueMove(p, wish);
        }
        foreach (var p in players)
        {
            var previous = p.Position;
            p.Velocity = Vector2.Lerp(p.Velocity, wishes[p.Id] * p.SpeedScale, .18f);
            p.Position += p.Velocity / Hz;
            if (p.Velocity.LengthSquared() > .15f)
                p.Yaw = MathF.Atan2(p.Vx, p.Vz);
            if (p.Role == QB && CanThrow) p.Yaw = Direction * MathF.PI / 2;
            if (p.Role == QB && Carrier < 0 && (!Kick || p.Pose == FootballPose.Kick))
                p.Yaw = MathF.Atan2(landing.X - p.X, landing.Y - p.Z);
            if (p.Pose == FootballPose.Block)
                p.Yaw = (p.Home ? 1 : -1) * MathF.PI / 2;
            if (p.Id != Carrier) p.Position = InField(p.Position);
            p.Stride += Vector2.Distance(previous, p.Position);
        }
    }

    private Vector2 AttackMove(FootballPlayer p, int slot)
    {
        if (!Pass && Carrier == Offense && slot <= 1)
            return Go(p, At(-3, Play == FootballPlay.Sweep ? .9f : 0), slot == 0 ? 5 : 8);
        if (p.Id == Carrier)
        {
            if (CanThrow) return Seconds < .5f ? Go(p, At(-5.3f, 0), 4) : default;
            if (scrambled && HomeOffense) return default;
            return RunLane(p);
        }
        if (slot == 0)
        {
            if (Carrier < 0 && flightTick < 16) p.Pose = FootballPose.Throw;
            return Pass ? default : Go(p, At(-4, -3), 4);
        }
        if (!Running && slot is >= 2 and <= 5)
        {
            if (p.Id == TargetId && flightTicks - flightTick < 14) p.Pose = FootballPose.Reach;
            return Go(p, Route(p, Seconds + .18f), RouteSpeed(p));
        }
        if (!Running && slot is 1 or 8)
            return Go(p, slot == 1 ? At(-2.4f, -2) : At(-1, 0), 5);
        int opponent = slot switch { 1 => 5, <= 5 => slot - 2, 6 or 7 => slot + 1, 8 => 4, _ => slot };
        var mark = players[Defense + opponent];
        if (Engaged(p, mark, opponent)) p.Pose = FootballPose.Block;
        return Go(p, mark.Position - new Vector2(.85f * Direction, 0), slot < 6 ? 7.6f : 5.6f);
    }

    private Vector2 RunLane(FootballPlayer runner)
    {
        float depth = (runner.X - LineX) * Direction;
        if (Play == FootballPlay.Sweep && depth < 2)
        {
            var edge = runner.Z - LineZ < 6 ? At(-2, 7) : At(5, 11);
            return Go(runner, edge, 8.6f);
        }
        if (Play == FootballPlay.Dive && depth < 2) return Go(runner, At(4, -.65f), 8);
        return OpenField(runner);
    }

    private Vector2 OpenField(FootballPlayer runner)
    {
        var goal = runner.Position + new Vector2(RunDirection * 6, 0);
        if (!runner.Home)
        {
            for (int i = 0; i < 11; i++)
            {
                var gap = players[i].Position - runner.Position;
                if (gap.X * RunDirection is > 0 and < 5 && MathF.Abs(gap.Y) < 3)
                    goal.Y -= MathF.CopySign(3 - MathF.Abs(gap.Y), gap.Y);
            }
        }
        return Go(runner, InField(goal), Returning ? 8.4f : runner.Home ? 7.4f : 8.1f);
    }

    private static Vector2 Pursue(FootballPlayer p, FootballPlayer runner, float speed)
    {
        float lead = MathF.Min(.75f, Vector2.Distance(runner.Position, p.Position) * .075f);
        return Go(p, runner.Position + runner.Velocity * lead, speed);
    }

    private Vector2 ReturnMove(FootballPlayer p, int slot)
    {
        var runner = players[Carrier];
        int elapsed = PlayTick - returnTick;
        if (p == runner)
            return Pass && elapsed < 24 ? Vector2.Lerp(pickCut, OpenField(p), elapsed / 24f) : OpenField(p);
        // A receiver still reaching for a contested pass carries through the catch point.
        if (p.Id == beatenRead && elapsed < 10)
        {
            p.Pose = FootballPose.Reach;
            return p.Velocity;
        }
        var blocker = players[Defense + slot];
        var chaser = players[Offense + slot];
        if (Engaged(blocker, chaser, slot))
        {
            p.Pose = FootballPose.Block;
            return new(RunDirection * .8f, MathF.Sign(p.Start.Y - LineZ));
        }
        if (p == blocker)
            return Go(p, chaser.Position - new Vector2(.85f * RunDirection, 0), 7.7f);
        return Pursue(p, runner, p.Role switch { OL => 6.7f, WR => 9.1f, RB => 8.6f, _ => 7.6f });
    }

    // A block needs actual contact and eventually sheds. Run blocks drive out
    // from the gap; pass protection yields ground to form a shrinking pocket.
    private bool Engaged(FootballPlayer blocker, FootballPlayer defender, int slot)
    {
        float release = (Running && !Returning ? 1.55f : 2.45f) + .24f * ((snaps + slot) % 4);
        float elapsed = Returning ? (float)(PlayTick - returnTick) / Hz : Seconds;
        return blocker.Id != Carrier && elapsed < release && (defender.X - blocker.X) * RunDirection > -.3f &&
            Vector2.DistanceSquared(defender.Position, blocker.Position) < 1.45f * 1.45f;
    }

    private Vector2 GuardMove(FootballPlayer p, int slot)
    {
        if (slot >= 7 || Running && slot <= 4)
        {
            int blocker = slot switch { <= 3 => slot + 2, 4 => 8, 7 or 8 => slot - 1, _ => slot };
            if (Engaged(players[Offense + blocker], p, slot))
            {
                p.Pose = FootballPose.Block;
                float side = MathF.Sign(p.Start.Y - LineZ);
                return Running ? new(Direction * .9f, 1.55f * side) : new(-Direction * .6f, .3f * side);
            }
        }
        float speed = p.Role switch { DL => 6, LB => 7.65f, S => 8.65f, _ => 8.25f };
        if (slot == HelpSlot && !Running)
        {
            var mark = players[lastRead];
            if (Carrier < 0 && flightTick > 9)
                return Go(p, Vector2.Lerp(landing, release, .07f), speed);
            return Go(p, new(MathF.Max(LineX + 8, mark.X + 1), mark.Z - MathF.Sign(mark.Start.Y - LineZ) * 3), speed);
        }
        if (p.Home && Coverage == FootballDefense.Blitz && slot == 4 && Carrier == Offense)
            return Go(p, p.X < LineX ? At(-.5f, -5) : players[Offense].Position, speed);
        if (p.Home && Coverage == FootballDefense.Stack && p.Role == S && Running && Carrier >= 0)
            return Go(p, players[Carrier].Position + players[Carrier].Velocity * .25f, speed);
        if (!Pass && (slot < 3 && Seconds < .7f || p.Role == S && Seconds < (Play == FootballPlay.Sweep ? .8f : .25f)))
            return Go(p, p.Start - new Vector2(2 * Direction, 0), 4);
        if (Carrier < 0 && flightTick > 16)
        {
            if (p.Home && Coverage == FootballDefense.Deep && slot < 4) return Go(p, landing, speed);
            if (slot == press && slot + Offense + 2 == TargetId)
                return Go(p, Vector2.Lerp(landing, release, .05f), speed);
            if (slot is >= 4 and <= 6) return Go(p, landing, speed);
        }
        if (Running || slot >= 7 || slot == 4 && Seconds > 2.5f)
        {
            var runner = players[Carrier < 0 ? TargetId : Carrier];
            return Pursue(p, runner, speed);
        }
        if (slot < 4)
        {
            if (p.Home && Coverage == FootballDefense.Deep)
                return Go(p, At(MathF.Min(23, 8 + Seconds * 5), p.Start.Y - LineZ), speed);
            var mark = players[Offense + slot + 2];
            float cushion = 1.9f + .6f * ((snaps + slot) % 3);
            var shade = new Vector2(cushion * Direction, MathF.Sign(mark.Start.Y - LineZ) * (slot == press ? -1 : 1.6f));
            return Go(p, mark.Position + shade, speed);
        }
        if (slot == 4) return Go(p, At(7, 0), 5);
        float deep = MathF.Min(30, 14 + 5 * Seconds);
        return Go(p, At(deep, slot == 5 ? -9 : 9), speed);
    }
}
