using System.Numerics;

namespace LockNine;

public sealed partial class BasketballGame
{
    private int shooter;
    private bool driveLane, powerDrive;

    private void Possess(BasketballPlayer player)
    {
        EndFinish();
        if (HomePossession != player.Home)
        {
            HomePossession = player.Home;
            ShotTicks = 24 * Hz;
            passes = 0;
            frontcourt = Depth(player.X) >= Length / 2;
        }
        else if (rimHit) ShotTicks = 14 * Hz;
        rimHit = false;
        cut = Charge = held = screen = 0;
        hand = player.Home ? 1 : -1;
        driveLane = !player.Home && passes >= 2 && random.Next(3) != 0;
        powerDrive = driveLane && player.Role >= 2 && random.Next(2) == 0;
        Ball = BasketballBall.Handle;
        Owner = player.Id;
        Target = -1;
        Controlled = player.Home ? Owner : Nearest(0, player.Position);
        Face(player, Goal);
        player.Animate(BasketballPose.Dribble);
        SetBall(player.Position + new Vector2(.36f * Direction, .4f), 1.1f);
    }

    private void Handle(BasketballPlayer p, Vector2 stick, BasketballInput input)
    {
        held++;
        if (!p.Home)
        {
            MesaDecision(p);
            return;
        }
        if (input.HasFlag(BasketballInput.Cancel)) Charge = 0;
        if (input.HasFlag(BasketballInput.Pass))
        {
            PassTo(ChooseReceiver(p, stick));
            return;
        }
        if (input.HasFlag(BasketballInput.Shoot) || Charge > 0)
        {
            if (Charge == 0 && TryFinish(p, stick, sprinting)) return;
            Charge++;
            if (!input.HasFlag(BasketballInput.Hold) || Charge >= Hz) Shoot(p);
            return;
        }
        if (input.HasFlag(BasketballInput.Cross) && p.Recovery == 0)
        {
            hand = MathF.Abs(stick.Y) > .15f ? Math.Sign(stick.Y) : -hand;
            cut = 14;
            p.Recovery = 46;
        }
        if (input.HasFlag(BasketballInput.Screen) && screen == 0)
        {
            var mark = players[Nearest(Defense, p.Position)];
            screenAt = Inside(mark.Position + new Vector2(.2f, MathF.CopySign(.53f, stick.Y)));
            screen = 3 * Hz;
        }
    }

    private void Defend(Vector2 stick, BasketballInput input)
    {
        if (input.HasFlag(BasketballInput.Pass))
            Controlled = Nearest(0, Target < 0 ? Ground : players[Target].Position, Controlled);
        var p = players[Controlled];
        if (p.Recovery != 0 || p.ActionTicks > 0) return;
        if (input.HasFlag(BasketballInput.Shoot))
        {
            bool rebound = Ball == BasketballBall.Loose || Ball == BasketballBall.Shot && (HomePossession || elapsed > flight / 2);
            p.Animate(rebound ? BasketballPose.Rebound : BasketballPose.Contest, 30);
            p.Recovery = 43;
            Face(p, Ground);
        }
        else if (input.HasFlag(BasketballInput.Cross) && Ball is BasketballBall.Handle or BasketballBall.Pass)
        {
            p.Animate(BasketballPose.Steal, 17);
            p.Recovery = 42;
            p.Velocity = (stick == default ? Unit(Ground - p.Position) : stick) * 6;
            Face(p, Ground);
        }
    }

    private void Dribble(BasketballPlayer p)
    {
        float depth = Depth(p.X);
        if (frontcourt && depth < 13.8f)
        {
            Whistle(BasketballEvent.Backcourt);
            return;
        }
        if (depth > 14.2f) frontcourt = true;
        var forward = new Vector2(MathF.Cos(p.Yaw), MathF.Sin(p.Yaw));
        var side = new Vector2(-forward.Y, forward.X);
        if (Charge > 0)
        {
            float lift = Math.Clamp((float)Charge / ReleaseTick, 0, 1);
            SetBall(p.Position + .36f * forward, 1.45f + .59f * lift);
        }
        else
        {
            float bounce = MathF.Abs(MathF.Cos(held * MathF.PI / 32));
            float offset = hand * (cut > 0 ? 1 - cut / 7f : 1);
            SetBall(p.Position + .36f * forward + .4f * offset * side, Radius + 1.02f * bounce);
        }
        if (held <= 12 || cut > 0) return;
        // A defender facing a downhill drive protects the rim instead of automatically
        // stripping the exposed dribble just as the handler reaches the paint.
        var lane = Goal - p.Position;
        bool driving = lane.LengthSquared() < 17 && Vector2.Dot(p.Velocity, Unit(lane)) > 1.8f;
        foreach (var defender in players)
        {
            if (defender.Home == p.Home) continue;
            float distance = Vector2.Distance(defender.Position, Ground);
            if (!driving && defender.Id != Controlled && defender.Recovery == 0 && distance < 1 &&
                held > 40 && Charge == 0 && (Tick + defender.Id * 13) % 70 == 0)
            {
                defender.Animate(BasketballPose.Steal, 17);
                defender.Recovery = Hz;
            }
            if (defender.Pose != BasketballPose.Steal || defender.PoseTick >= 12 ||
                distance > (defender.Id == Controlled ? 1.38f : .86f) || BallPosition.Y > 1.65f) continue;
            Possess(defender);
            Report(BasketballEvent.Steal);
            return;
        }
    }

    private BasketballPlayer ChooseReceiver(BasketballPlayer from, Vector2 stick)
    {
        float best = float.NegativeInfinity;
        BasketballPlayer chosen = from;
        foreach (var p in players)
        {
            if (p.Home != from.Home || p == from) continue;
            var gap = p.Position - from.Position;
            float space = Vector2.Distance(players[Nearest(Defense, p.Position)].Position, p.Position);
            float score = 14 * Vector2.Dot(stick, Unit(gap)) + space * 1.4f + .26f * Direction * gap.X;
            if (screen is > 0 and < 72 && p.Role == (from.Role == 4 ? 3 : 4)) score += 4;
            if (frontcourt && Depth(p.X) < 14) score -= 12;
            if (score <= best) continue;
            chosen = p;
            best = score;
        }
        return chosen;
    }

    private void PassTo(BasketballPlayer to)
    {
        var passer = players[Owner];
        var gap = to.Position - passer.Position;
        Face(passer, to.Position);
        passer.Animate(BasketballPose.Pass, 19);
        Target = to.Id;
        if (to.Home) Controlled = Target;
        Charge = cut = 0;
        passes++;
        SetBall(passer.Position + Unit(gap) * .42f, 1.43f);
        Launch(BasketballBall.Pass, Inside(to.Position + to.Velocity * .19f), 1.4f,
            Math.Clamp(gap.Length() / 16, .23f, .91f), .12f + .026f * gap.Length());
    }

    private void MesaDecision(BasketballPlayer p)
    {
        if (Charge > 0)
        {
            if (++Charge >= cpuRelease) Shoot(p);
            return;
        }
        float range = Vector2.Distance(Goal, p.Position);
        float space = Vector2.Distance(players[Nearest(Defense, p.Position)].Position, p.Position);
        if ((range < 3.25f || range < 5 && held > 85 && (!driveLane || space < 1)) &&
            TryFinish(p, Unit(p.Velocity), powerDrive)) return;
        if (driveLane && range < 9.5f && held < 140 && ShotTicks > 2 * Hz && ClockTicks > Hz)
        {
            if (space < 1.5f && p.Recovery == 0)
            {
                hand = p.Z < 0 ? 1 : -1;
                cut = 12;
                p.Recovery = 46;
            }
            return;
        }
        if (range < 2.25f || ShotTicks < 2 * Hz || ClockTicks < Hz || range < 7.6f && (held > 96 || passes >= 2 && held > 30))
        {
            Charge = 1;
            cpuRelease = Math.Min(ClockTicks, Math.Min(ShotTicks, ReleaseTick + random.Next(-12, 13)));
        }
        else if (held >= 45 && passes < 3 && (held % 90 == 45 && space < 2 || held == 120))
            PassTo(ChooseReceiver(p, default));
    }
}
