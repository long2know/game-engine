using System.Numerics;

namespace LockNine;

public sealed partial class RugbyGame
{
    private const int RuckTicks = 96, SweepTicks = 96;
    private Vector2 mark;
    private int tackler, homeBind, awayBind, cpuKick;
    private float advantage, aimRange = 8;

    private void Breakdown(RugbyPlayer carrier, RugbyPlayer defender, bool lunge)
    {
        int dir = Direction(carrier.Home);
        SetBall(RugbyBall.Ruck);
        Report(RugbyEvent.None);
        Owner = -1;
        LastTouch = carrier.Id;
        tackler = defender.Id;
        mark = carrier.Position;
        ball = mark;
        BallY = 1.15f;
        carrier.Position += new Vector2(-.27f * dir, .22f);
        carrier.Yaw = carrier.Home ? 0 : MathF.PI;
        carrier.Animate(RugbyPose.Down, RuckTicks);
        defender.Position = mark + new Vector2(.38f * dir, -.26f);
        defender.Yaw = defender.Home ? 0 : MathF.PI;
        defender.Animate(RugbyPose.Tackle, RuckTicks);
        defender.Velocity = carrier.Velocity = default;
        Controlled = homeBind = Nearest(true, mark, carrier.Home ? carrier.Id : defender.Id);
        awayBind = Nearest(false, mark, carrier.Home ? defender.Id : carrier.Id);

        // A close support runner has less ground to make up before the cleanout.
        float home = Vector2.Distance(players[homeBind].Position, mark);
        float away = Vector2.Distance(players[awayBind].Position, mark);
        advantage = Math.Clamp((away - home) * .08f, -.32f, .32f)
            + dir * .21f + (lunge ? .2f : 0) - .34f - random.NextSingle() * .23f;
    }

    private void Contest(bool bind)
    {
        if (!Locked)
        {
            Meter = (float)BallTick / RuckTicks;
            if (bind)
            {
                Locked = true;
                float error = MathF.Abs(Meter - .5f);
                advantage += error <= Window * .5f ? 1.2f : error <= .29f ? .42f : -.14f;
            }
        }
        float fall = Math.Clamp(BallTick / 23f, 0, 1);
        BallY = float.Lerp(1.15f, Radius, fall);
        ball = mark - new Vector2(Direction(HomePossession) * .83f * fall, 0);
        foreach (var p in players)
        {
            if (p.Id == LastTouch || p.Id == tackler) continue;
            bool first = p.Id == homeBind || p.Id == awayBind;
            var to = mark - new Vector2(Direction(p.Home) * .94f, .22f);
            p.Wish = first ? Go(p, to, 9.35f) : Shape(p, mark, p.Home == HomePossession);
            Move(p);
            if (first && Vector2.DistanceSquared(p.Position, to) < 1.44f)
            {
                if (p.Pose != RugbyPose.Bind) p.Animate(RugbyPose.Bind, RuckTicks);
                p.Yaw = p.Home ? 0 : MathF.PI;
            }
        }
        if (BallTick < RuckTicks) return;
        var winner = players[advantage > 0 ? homeBind : awayBind];
        Report(winner.Home == HomePossession ? RugbyEvent.Retained : RugbyEvent.Turnover);
        foreach (int id in new[] { homeBind, awayBind, LastTouch, tackler })
        {
            players[id].Animate(RugbyPose.Ready);
            players[id].Recovery = id == winner.Id ? 0 : 36;
        }
        if (Vector2.DistanceSquared(winner.Position, mark) < 6.25f) Acquire(winner);
        else
        {
            // An isolated runner can be brought down well ahead of both packs.
            SetBall(RugbyBall.Loose);
            velocity = Unit(winner.Position - ball) * 4;
        }
    }

    private void Ground(RugbyPlayer scorer)
    {
        SetBall(RugbyBall.Grounded);
        Report(RugbyEvent.None);
        Owner = -1;
        LastTouch = scorer.Id;
        mark = scorer.Position;
        scorer.Yaw = scorer.Home ? 0 : MathF.PI;
        scorer.Animate(RugbyPose.Dive, 42);
        foreach (var p in players)
        {
            p.Velocity = default;
            if (p != scorer && p.Home == scorer.Home) p.Animate(RugbyPose.Cheer, 60, p.Id % 3);
        }
    }

    private void FinishTry()
    {
        float t = BallTick / 42f;
        var scorer = players[LastTouch];
        scorer.Position = mark + new Vector2(Direction(scorer.Home) * 1.2f * t, 0);
        ball = scorer.Position + new Vector2(Direction(scorer.Home) * float.Lerp(.33f, 1.04f, t), 0);
        BallY = float.Lerp(1.15f, Radius, MathF.Max(0, 2 * t - 1));
        if (BallTick < 42) return;
        Enter(RugbyPhase.Try);
        if (scorer.Home) HomeScore += 5;
        else AwayScore += 5;
    }

    private void Conversion()
    {
        LineUp(HomePossession, RugbyPhase.Conversion);
        Owner = LastTouch = Side(HomePossession) + 3;
        Controlled = 3;
        float offset = MathF.Abs(mark.Y);
        aimRange = 7.7f + .145f * offset;
        cpuKick = (int)(SweepTicks * (.5f + (random.NextSingle() - .5f) * (.37f + offset * .004f)));
        foreach (var p in players)
            p.Position = At(HomePossession, p.Home == HomePossession ? 50 : 46, (p.Id % 7 - 3) * 6.8f);
        var kicker = players[Owner];
        kicker.Position = At(HomePossession, Length - 17 - .28f * offset, mark.Y);
        kicker.Yaw = MathF.Atan2(-mark.Y, Depth(HomePossession, Length) - kicker.X);
        Carry(kicker);
    }

    private void AfterTry(bool advance)
    {
        if (Phase == RugbyPhase.Try)
        {
            if (advance) Conversion();
            return;
        }
        if (Phase == RugbyPhase.Result)
        {
            if (advance)
            {
                if (ClockTicks == 0) Enter(RugbyPhase.Final);
                else Kickoff(HomePossession);
            }
            else if (BallY > Radius && MathF.Abs(BallX - Length / 2) < Length / 2 + InGoal)
            {
                ball += velocity / Hz;
                BallVy -= 9.81f / Hz;
                BallY = MathF.Max(Radius, BallY + BallVy / Hz);
            }
            return;
        }
        if (Owner >= 0)
        {
            Meter = 1 - MathF.Abs(1 - (float)(PhaseTick % (SweepTicks * 2)) / SweepTicks);
            if (HomePossession ? !advance && PhaseTick < 8 * Hz : PhaseTick < cpuKick) return;
            float aim = Meter;
            float miss = (2 * aim - 1) * aimRange * Direction(HomePossession);
            Launch(RugbyBall.Conversion, At(HomePossession, Length, miss),
                67 + (int)MathF.Abs(mark.Y), .21f, 5.2f, 2.25f);
            Locked = true;
            Meter = aim;
            return;
        }
        Flight();
        if (BallTick < FlightTicks) return;
        Enter(RugbyPhase.Result);
        Made = MathF.Abs(BallZ) + Radius <= Post && BallY - Radius > Bar;
        if (Made)
        {
            if (HomePossession) HomeScore += 2;
            else AwayScore += 2;
            players[LastTouch].Animate(RugbyPose.Cheer, 55, 1);
        }
    }
}
