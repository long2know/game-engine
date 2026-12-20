using System.Numerics;
using static LockNine.SoccerRole;
using static LockNine.SoccerRestart;

namespace LockNine;

public sealed partial class SoccerGame
{
    // Harbor's 4-3-3 and Mesa's 4-4-2, both measured from their own end.
    private static readonly (SoccerRole, int, float, float)[] Harbor =
    [
        (GK, 1, 4, 0),
        (FB, 2, 26, -23), (CB, 4, 22, -7), (CB, 5, 22, 7), (FB, 3, 26, 23),
        (DM, 6, 33, 0), (CM, 8, 40, -12), (AM, 10, 43, 10),
        (WG, 7, 49, -25), (ST, 9, 50, 0), (WG, 11, 49, 25)
    ];
    private static readonly (SoccerRole, int, float, float)[] Mesa =
    [
        (GK, 1, 4, 0),
        (FB, 3, 25, -23), (CB, 14, 21, -7), (CB, 4, 21, 7), (FB, 2, 25, 23),
        (WG, 17, 38, -24), (CM, 8, 37, -8), (DM, 6, 35, 8), (WG, 11, 38, 24),
        (ST, 9, 43, -10), (ST, 10, 43, 10)
    ];

    private static (SoccerRole Role, int Number, float X, float Z) Formation(SoccerPlayer p) =>
        p.Home ? Harbor[p.Id] : Mesa[p.Id - 11];

    private void Kickoff(bool home) => Ready(SoccerRestart.Kickoff, home, new(Length / 2, 0));

    private void Ready(SoccerRestart restart, bool home, Vector2 spot)
    {
        Enter(SoccerPhase.Ready);
        Restart = restart;
        HomePossession = RestartHome = home;
        Shot = inHands = false;
        TargetId = -1;
        touchTick = offsideMask = queuedKick = queueTicks = 0;
        float side = MathF.CopySign(1, spot.Y);
        ball = restart switch
        {
            ThrowIn => new(Math.Clamp(spot.X, .5f, Length - .5f), side * HalfWidth),
            GoalKick => At(home, 5.5f, side * 8),
            Corner => At(home, Length - .5f, side * (HalfWidth - .5f)),
            Penalty => At(home, Length - 11, 0),
            _ => InField(spot)
        };
        BallY = restart == ThrowIn ? 2.1f : Radius;
        BallVy = 0;
        velocity = default;

        foreach (var p in players)
        {
            p.Velocity = default;
            p.Animate(SoccerPose.Idle);
            p.PoseTick = p.Cooldown = 0;
            if (restart is not (SoccerRestart.Kickoff or GoalKick or Corner or Penalty)) continue;
            var (_, _, x, z) = Formation(p);
            p.Stride = 0;
            bool attacking = p.Home == home;
            p.Position = restart switch
            {
                Corner => CornerPosition(p, attacking, side),
                Penalty when !attacking && p.Role == GK => At(p.Home, .15f, 0),
                Penalty when p.Role != GK => At(home, (attacking ? 57 : 60) + p.Id % 11 * 2, z),
                GoalKick when attacking && p.Role != GK => At(p.Home, x - 7, z),
                GoalKick when !attacking && p.Role != GK => At(p.Home, x + 9, z),
                _ => At(p.Home, x, z)
            };
        }
        int first = home ? 0 : 11;
        Owner = LastTouch = restart switch
        {
            SoccerRestart.Kickoff or Penalty => first + 9,
            GoalKick => first,
            Corner => first + (home ? 7 : 6),
            _ => Nearest(home, ball)
        };
        var taker = players[Owner];
        if (restart == SoccerRestart.Kickoff)
            players[first + (home ? 7 : 10)].Position = At(home, 48, 4);
        if (restart is ThrowIn or Corner)
        {
            var shortOption = players[Nearest(home, ball, Owner)];
            shortOption.Position = InField(ball + new Vector2((ball.X < Length / 2 ? 6 : -6), -5 * side));
        }
        if (restart == FreeKick && Depth(!home, BallX) < 30) Wall(home);

        var facing = restart is ThrowIn or Corner
            ? Unit(new Vector2(restart == Corner ? -Direction(home) * .35f : 0, -side))
            : Unit(At(home, Length, 0) - ball);
        taker.Position = InField(ball - facing * .72f, 0);
        taker.Yaw = MathF.Atan2(facing.X, facing.Y);
        foreach (var p in players)
        {
            if (p == taker) continue;
            var gap = p.Position - ball;
            float clearance = p.Home == home ? 2 : restart == ThrowIn ? 2.1f : 9.15f;
            if (gap.LengthSquared() < clearance * clearance)
            {
                var away = gap.LengthSquared() < .01f ? new Vector2(Direction(home), 0) : Unit(gap);
                p.Position = InField(ball + away * clearance);
            }
            p.Yaw = MathF.Atan2(BallX - p.X, BallZ - p.Z);
        }
        Controlled = home ? Owner : Nearest(true, ball);
    }

    private static Vector2 CornerPosition(SoccerPlayer p, bool attacking, float side)
    {
        if (p.Role == GK) return At(p.Home, attacking ? 13 : 1, attacking ? 0 : 1.4f * side);
        int slot = p.Id % 11;
        if (attacking && slot <= 4) return At(p.Home, 55 + slot * 5, Formation(p).Z);
        if (!attacking && slot >= 8) return At(p.Home, 10 + slot * 2, Formation(p).Z * .65f);
        float depth = 6 + (slot % 3) * 3 + (attacking ? 1.5f : 0);
        return At(p.Home, attacking ? Length - depth : depth, (slot - (attacking ? 8 : 4)) * 3 * side);
    }

    private void Wall(bool home)
    {
        var toward = Unit(At(home, Length, 0) - ball);
        var across = new Vector2(-toward.Y, toward.X);
        int first = home ? 11 : 0;
        for (int i = -1; i <= 1; i++)
            players[first + 3 + i].Position = InField(ball + 9.3f * toward + .85f * i * across);
    }

    private void TakeRestart(int action, Vector2 stick)
    {
        if (!RestartHome)
        {
            if ((action & Pass) == 0) return;
            action = Restart switch
            {
                Corner => Cross,
                FreeKick when BallX < 25 => Shoot,
                _ => Pass
            };
            stick = default;
        }
        if (action == 0) return;
        if (Restart == SoccerRestart.Kickoff && (action & Pass) == 0) return;
        if (Restart == Penalty) action = Shoot;
        else if (Restart == SoccerRestart.Kickoff || action == Shoot && Restart != FreeKick) action = Pass;
        Kick(action, stick);
        Enter(SoccerPhase.Live);
    }

    private void Goal(bool home)
    {
        Enter(SoccerPhase.Goal);
        if (home) HomeScore++;
        else AwayScore++;
        HomePossession = home;
        Owner = TargetId = -1;
        Shot = false;
        velocity = default;
        BallVy = 0;
        foreach (var p in players)
        {
            p.Velocity = default;
            if (p.Home == home) p.Animate(SoccerPose.Celebrate);
            else if (p.Pose != SoccerPose.Dive) p.Animate(SoccerPose.Idle);
        }
    }
}
