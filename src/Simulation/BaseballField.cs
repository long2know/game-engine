using System.Numerics;

namespace LockNine;

public sealed partial class BaseballGame
{
    // Home is the origin; +X points to center field and +Z down the first-base side.
    private const float Corner = 19.4f, PathLength = 27.44f, Radius = .04f;
    private static readonly Vector2 Box = new(.12f, -.81f);
    private static readonly Vector2[] Bag = [default, new(Corner, Corner), new(2 * Corner, 0), new(Corner, -Corner), default];
    private static readonly Vector2[] Cover = [default, new(Corner, Corner - .48f), new(2 * Corner - .48f, 0),
        new(Corner, .48f - Corner), new(.48f, 0)];
    private static readonly Vector2[] Defense =
    [
        new(18.44f, 0), new(-1.27f, 0), new(23, 16.7f), new(32, 8), new(23, -16.7f),
        new(32, -8), new(58, -43), new(78, 0), new(58, 43)
    ];
    private Vector3 velocity, launch, destination;
    private Vector2 intercept;
    private int tagRunner;
    private bool bounced, force;
    private Vector2 Ground => new(BallPosition.X, BallPosition.Z);
    public int PlayTick { get; private set; }
    public int Fielder { get; private set; }
    public int Receiver { get; private set; }
    public int Retired { get; private set; }
    public int ThrowBase { get; private set; }
    public int ThrowTicks { get; private set; }
    public bool Sent { get; private set; }

    private void Contact(int window)
    {
        int error = Math.Abs(Timing);
        float angle = (Power ? -.08f : .18f) + Timing * (Power ? .104f : .058f) + AimZ * .64f;
        float edge = 6 * MathF.Abs(AimZ) + 4 * MathF.Abs(AimY - Middle);
        float pace = (Power ? 38.6f : 32.2f) - error * 1.48f - edge;
        float lift = Power ? 17.3f - 1.47f * error - .95f * Timing :
            8.8f + 1.65f * Math.Max(0, -Timing - 3) - 1.2f * Math.Max(0, Timing - 2);
        if (error > window) angle = MathF.CopySign(1.12f, Timing);
        BallPosition = new(.27f, AimY, AimZ);
        velocity = new(MathF.Cos(angle) * pace, Math.Clamp(lift - edge * (Power ? 1 : .4f), -2, 17.5f), MathF.Sin(angle) * pace);
        bounced = false;
        if (MathF.Abs(angle) > MathF.PI / 4)
        {
            Track(BaseballBall.Foul);
            return;
        }
        BeginRun(BaseballBall.Hit);
        PredictCatch();
    }

    private void BeginRun(BaseballBall ball)
    {
        Track(ball);
        force = false;
        tagRunner = -1;
        for (int i = 9; i < players.Length; i++)
        {
            var p = players[i];
            if (p.Active && (ball != BaseballBall.Walk || Forced(p))) p.Goal = p.Start + 1;
        }
    }

    private bool Forced(BaseballPlayer p)
    {
        int behind = (1 << p.Start) - 1;
        return (Bases & behind) == behind;
    }

    private static float Speed(int id) => id switch { 0 or 1 => 7.3f, < 6 => 8.6f, < 9 => 9.6f, _ => 9.9f };

    // The fielder's read and the live ball share the same bounce, drag and curved wall.
    private static bool Fly(ref Vector3 at, ref Vector3 v, ref bool down)
    {
        v.Y -= 9.81f / Hz;
        at += v / Hz;
        if (at.Y <= Radius)
        {
            down = true;
            at.Y = Radius;
            float drag = v.Y < -1.6f ? .71f : .985f;
            v = new(v.X * drag, v.Y < -1.6f ? -.33f * v.Y : 0, v.Z * drag);
        }
        float r = MathF.Sqrt(at.X * at.X + at.Z * at.Z);
        if (r < 88 || r < 106 - 35 * at.Z * at.Z / (r * r) || v.X * at.X + v.Z * at.Z <= 0) return false;
        if (!down && at.Y > 3.15f) return true;
        down = true;
        v.X *= -.38f;
        v.Z *= -.38f;
        return false;
    }

    private void PredictCatch()
    {
        var at = BallPosition;
        var v = velocity;
        bool down = false;
        for (int t = 1; ; t++)
        {
            bool clears = Fly(ref at, ref v, ref down);
            if (!clears && (at.Y > 2.13f || t < 10)) continue;
            intercept = new(at.X, at.Z);
            float best = float.MaxValue;
            for (int id = 0; id < 9; id++)
            {
                float travel = (Vector2.Distance(intercept, players[id].Position) - .48f) / Speed(id);
                if (travel < best && (clears || travel * Hz <= t - 9))
                {
                    best = travel;
                    Fielder = id;
                }
            }
            if (Fielder >= 0) return;
        }
    }

    private int Covers(int target) => target switch
    {
        1 => Fielder == 2 ? 0 : 2,
        2 => Fielder == 3 ? 5 : 3,
        3 => Fielder == 4 ? 5 : 4,
        _ => Fielder == 1 ? 0 : 1
    };

    private static void Move(BaseballPlayer p, Vector2 to, Vector2 face)
    {
        var delta = to - p.Position;
        p.Position = to;
        p.Vx = delta.X * Hz;
        p.Vz = delta.Y * Hz;
        p.Stride += delta.Length();
        var look = delta.LengthSquared() > .0001f ? delta : face - p.Position;
        if (look.LengthSquared() > .00001f) p.Yaw = MathF.Atan2(look.Y, look.X);
    }

    private void Fielders()
    {
        for (int i = 0; i < 9; i++)
        {
            var p = players[i];
            var to = p.Position;
            if (i == Fielder)
            {
                if (Ball == BaseballBall.Hit) to = intercept;
            }
            else if (i == Covers(1)) to = Cover[1];
            else if (i == Covers(2)) to = Cover[2];
            else if (i == Covers(3)) to = Cover[3];
            else if (i == Covers(4)) to = Cover[4];
            else if (i != 0) to = Vector2.Lerp(Defense[i], intercept, .24f);
            var delta = to - p.Position;
            float step = PlayTick < 10 ? 0 : Speed(i) / Hz;
            if (delta.LengthSquared() > step * step) to = p.Position + Vector2.Normalize(delta) * step;
            Move(p, to, i == Fielder && ThrowBase > 0 ? Bag[ThrowBase] : Ground);
        }
    }

    private bool Runners()
    {
        bool done = true;
        for (int i = 9; i < players.Length; i++)
        {
            var p = players[i];
            if (!p.Active) continue;
            if (i == Retired) { p.Vx = p.Vz = 0; continue; }
            if (i == 9 && PlayTick <= 13) { done = false; continue; }
            float goal = p.Goal;
            if (Ball == BaseballBall.Hit && !bounced && i != 9 && Outs < 2) goal = p.Start + .22f;
            float step = (Ball == BaseballBall.Homer ? 15 : Speed(i)) / PathLength / Hz;
            p.Progress += Math.Clamp(goal - p.Progress, -step, step);
            int leg = Math.Min(3, (int)p.Progress);
            var from = leg == 0 ? Box : Bag[leg];
            var at = Vector2.Lerp(from, Bag[leg + 1], p.Progress - leg);
            Move(p, at, Ground);
            if (tagRunner == i && p.Progress >= ThrowBase - .025f) Retired = i;
            if (p.Progress != p.Goal && i != Retired) done = false;
        }
        return done;
    }

    private int Flight(int target)
    {
        var bag = Bag[target];
        int cover = Covers(target);
        float delivery = Vector2.Distance(players[Fielder].Position, bag) / (Fielder >= 6 ? 25 : 32);
        float arrival = Vector2.Distance(players[cover].Position, Cover[target]) / Speed(cover);
        return Math.Max(9, (int)MathF.Ceiling(MathF.Max(delivery, arrival) * Hz));
    }

    private BaseballPlayer? Approaching(int target, int ticks)
    {
        for (int i = 12; i >= 9; i--)
        {
            var p = players[i];
            if (p.Active && p.Goal >= target && p.Progress + ticks * Speed(i) / (Hz * PathLength) < target) return p;
        }
        return null;
    }

    private void Relay()
    {
        if (ThrowBase == 0)
        {
            // With two away take the sure force; otherwise cut down the lead runner.
            ThrowBase = players[9].Goal;
            if (Outs == 2 && Approaching(1, Flight(1)) != null) ThrowBase = 1;
            else
                for (int target = 4; target >= 1; target--)
                    if (Approaching(target, Flight(target)) != null) { ThrowBase = target; break; }
        }
        Receiver = Covers(ThrowBase);
        ThrowTicks = Flight(ThrowBase);
        var p = players[Fielder];
        var bag = Bag[ThrowBase];
        launch = new(p.X, 1.65f, p.Z);
        destination = new(bag.X, 1.22f, bag.Y);
        Track(BaseballBall.Throw);
    }

    private void Receive()
    {
        Track(BaseballBall.Covered);
        var runner = Approaching(ThrowBase, 0);
        if (runner is null) return;
        force = runner.Start + 1 == ThrowBase && Forced(runner);
        if (force) Retired = runner.Id;
        else tagRunner = runner.Id;
    }

    private void Settle()
    {
        Array.Clear(bases);
        for (int i = 9; i < players.Length; i++)
        {
            var p = players[i];
            if (!p.Active || i == Retired) continue;
            if (p.Goal < 4) bases[p.Goal - 1] = p.Number;
            else if (p.Progress >= 4) Runs++;
        }
        if (force && Outs == 2) Runs = 0;
        Finish(Ball switch
        {
            BaseballBall.Walk => BaseballEvent.Walk,
            BaseballBall.Homer => BaseballEvent.HomeRun,
            _ when Retired >= 0 => force ? BaseballEvent.ForceOut : BaseballEvent.TagOut,
            _ => Sent ? BaseballEvent.Double : BaseballEvent.Single
        });
    }

    private void PlayField(BaseballInput input)
    {
        if (Ball == BaseballBall.Foul)
        {
            velocity.Y -= 9.81f / Hz;
            BallPosition += velocity / Hz;
            if (BallTick >= 48 || BallPosition.Y < Radius) Finish(BaseballEvent.Foul);
            return;
        }
        PlayTick++;
        if (Ball is BaseballBall.Hit or BaseballBall.Gather)
        {
            if (!Sent && (Batting ? input.HasFlag(BaseballInput.Action) : intercept.Length() > 77))
            {
                Sent = true;
                for (int i = 9; i < players.Length; i++) players[i].Goal = Math.Min(4, players[i].Goal + 1);
            }
            if (!Batting)
            {
                if (input.HasFlag(BaseballInput.PowerOrFirst)) ThrowBase = 1;
                if (input.HasFlag(BaseballInput.Second)) ThrowBase = 2;
                if (input.HasFlag(BaseballInput.Action)) ThrowBase = 3;
                if (input.HasFlag(BaseballInput.Home)) ThrowBase = 4;
            }
        }
        if (Ball == BaseballBall.Hit)
        {
            var at = BallPosition;
            if (Fly(ref at, ref velocity, ref bounced))
            {
                Track(BaseballBall.Homer);
                for (int i = 9; i < players.Length; i++) players[i].Goal = 4;
            }
            BallPosition = at;
        }
        if (Ball != BaseballBall.Walk) Fielders();
        bool arrived = Retired >= 0 && Outs == 2 || Runners();
        switch (Ball)
        {
            case BaseballBall.Hit:
                if (BallPosition.Y > 2.13f || Vector2.DistanceSquared(Ground, players[Fielder].Position) > .64f) break;
                if (bounced) Track(BaseballBall.Gather);
                else
                {
                    Track(BaseballBall.Caught);
                    Retired = 9;
                    for (int i = 10; i < players.Length; i++) players[i].Goal = players[i].Start;
                }
                break;
            case BaseballBall.Gather:
                if (BallTick == 22) Relay();
                break;
            case BaseballBall.Throw:
                float t = (float)BallTick / ThrowTicks;
                BallPosition = Vector3.Lerp(launch, destination, t) + Vector3.UnitY * (4.9f * t * (1 - t) * MathF.Pow((float)ThrowTicks / Hz, 2));
                if (BallTick == ThrowTicks) Receive();
                break;
            case BaseballBall.Covered:
                if (BallTick >= 29 && arrived) Settle();
                break;
            case BaseballBall.Caught:
                if (BallTick >= 39) Finish(BaseballEvent.FlyOut);
                break;
            case BaseballBall.Homer:
                if (BallTick < 28)
                {
                    velocity.Y -= 9.81f / Hz;
                    BallPosition += velocity / Hz;
                }
                if (arrived) Settle();
                break;
            case BaseballBall.Walk:
                if (arrived) Settle();
                break;
        }
    }
}
