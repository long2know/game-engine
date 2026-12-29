using System.Numerics;
using static LockNine.BoxingInput;

namespace LockNine;

public sealed class Boxer(int id)
{
    internal Vector2 Position, Velocity, Aim;
    internal BoxingInput Queued;
    internal BoxingPunch Shot;
    internal int CounterTicks, RoundDowns, RoundPoints;
    internal float Force;
    internal bool Counter;
    internal bool Acting => PoseTick < Duration;
    public int Id { get; } = id;
    public float X => Position.X;
    public float Z => Position.Y;
    public float Vx => Velocity.X;
    public float Vz => Velocity.Y;
    public float Yaw { get; internal set; }
    public float Stride { get; internal set; }
    public BoxingPose Pose { get; private set; }
    public int PoseTick { get; internal set; }
    public int Duration { get; private set; }
    public int Contact { get; private set; }
    public bool Body { get; private set; }
    public int Side { get; private set; }
    public float Guard { get; internal set; }
    public float Health { get; internal set; } = 100;
    public float Stamina { get; internal set; } = 100;
    public int Stun => Pose == BoxingPose.Hurt ? Math.Max(0, Duration - PoseTick) : 0;
    public int Knockdowns { get; internal set; }
    public int Thrown { get; internal set; }
    public int Landed { get; internal set; }
    public int RoundLanded { get; internal set; }

    internal void Animate(BoxingPose pose, int duration = 0, int contact = 0, bool body = false, int side = -1)
    {
        if (pose != Pose || body != Body || duration != 0) PoseTick = 0;
        Pose = pose;
        Duration = duration;
        Contact = contact;
        Body = body;
        Side = side;
        Shot = BoxingPunch.None;
    }

    internal void Move(Vector2 next)
    {
        Velocity = (next - Position) * GameSession.TickRate;
        Stride += Vector2.Distance(Position, next);
        Position = next;
    }
}

public sealed partial class BoxingGame
{
    private const BoxingInput Actions = Jab | Cross | Hook | Uppercut | Slip;
    private const float Rope = 3.05f - .36f, Separation = .72f;
    private readonly record struct Blow(BoxingPose Pose, int Side, int Contact, int Duration, float Reach, float Cost, float Force);
    private static Blow Technique(BoxingPunch punch) => punch switch
    {
        BoxingPunch.Jab => new(BoxingPose.Jab, -1, 9, 21, 1.38f, 6, .26f),
        BoxingPunch.Cross => new(BoxingPose.Cross, 1, 14, 32, 1.29f, 11, .54f),
        BoxingPunch.Hook => new(BoxingPose.Hook, -1, 16, 36, 1.09f, 13, .65f),
        BoxingPunch.Uppercut => new(BoxingPose.Uppercut, 1, 18, 40, .94f, 15, .77f),
        _ => throw new ArgumentOutOfRangeException(nameof(punch))
    };

    private static BoxingPunch SelectPunch(BoxingInput input) =>
        input.HasFlag(Jab) ? BoxingPunch.Jab : input.HasFlag(Cross) ? BoxingPunch.Cross :
        input.HasFlag(Hook) ? BoxingPunch.Hook : input.HasFlag(Uppercut) ? BoxingPunch.Uppercut : BoxingPunch.None;

    private static Vector2 Across(Vector2 v) => new(-v.Y, v.X);
    private static Vector2 InRing(Vector2 v) => Vector2.Clamp(v, new(-Rope), new(Rope));

    private static bool Commit(Boxer p, Vector2 forward, Vector2 stick, BoxingInput input)
    {
        if (input.HasFlag(Slip) && p.Stamina >= 8)
        {
            p.Guard = 0;
            p.Stamina -= 8;
            p.Animate(BoxingPose.Slip, 24, side: Vector2.Dot(stick, Across(forward)) > 0 ? 1 : -1);
            return true;
        }
        var shot = SelectPunch(input);
        if (shot == BoxingPunch.None) return false;
        var blow = Technique(shot);
        bool loaded = input.HasFlag(BoxingInput.Power);
        float cost = blow.Cost * (loaded ? 1.65f : 1);
        if (p.Stamina < cost) return false;
        float fatigue = Math.Max(0, 1 - p.Stamina / 42);
        int delay = (loaded ? 4 : 0) + (int)(fatigue * 5);
        p.Animate(blow.Pose, blow.Duration + delay * 2, blow.Contact + delay, input.HasFlag(BoxingInput.Body), blow.Side);
        p.Shot = shot;
        p.Aim = forward;
        p.Counter = p.CounterTicks > 0;
        p.Guard = p.CounterTicks = 0;
        p.Thrown++;
        p.Stamina -= cost;
        p.Force = blow.Force * (loaded ? 1.36f : 1) * (1 - .45f * fatigue);
        return true;
    }

    private static void Act(Boxer p, Vector2 forward, Vector2 stick, BoxingInput input)
    {
        p.PoseTick++;
        if (p.CounterTicks > 0) p.CounterTicks--;
        bool pressed = (input & Actions) != 0;
        if (!p.Acting || (p.Pose == BoxingPose.Slip && p.CounterTicks > 0 && pressed))
        {
            var command = pressed ? input : p.Queued;
            p.Queued = 0;
            if (!Commit(p, forward, stick, command))
            {
                bool guard = input.HasFlag(Guard), low = guard && input.HasFlag(BoxingInput.Body);
                if (p.Body != low) p.Guard = 0;
                p.Guard = guard ? Math.Min(1, p.Guard + .28f) : 0;
                p.Animate(guard ? BoxingPose.Guard : stick != default ? BoxingPose.Move : BoxingPose.Ready, body: low);
                float recovery = guard ? 6 : stick == default ? 18 : 13;
                p.Stamina = Math.Min(100, p.Stamina + recovery / Hz);
            }
        }
        else if (pressed && p.Duration - p.PoseTick <= 10) p.Queued = input;

        float speed = 2.23f * (.72f + .28f * p.Stamina / 100);
        if (Vector2.Dot(forward, stick) < 0) speed *= .78f;
        var wish = speed * stick;
        if (p.Pose == BoxingPose.Hurt) wish = default;
        else if (p.Pose == BoxingPose.Guard) wish *= .55f;
        else if (p.Pose == BoxingPose.Slip)
            wish = wish * .5f + Across(forward) * (p.Side * (p.PoseTick < 12 ? .64f : 0));
        else if (p.Shot != BoxingPunch.None)
            wish = wish * .26f + p.Aim * (p.PoseTick < p.Contact ? .5f : 0);
        p.Velocity = Vector2.Lerp(p.Velocity, wish, p.Stun > 0 ? .13f : .29f);
    }

    private void Footwork()
    {
        var a = InRing(Harbor.Position + Harbor.Velocity / Hz);
        var b = InRing(Mesa.Position + Mesa.Velocity / Hz);
        var gap = b - a;
        if (gap.LengthSquared() < Separation * Separation)
        {
            // Split the correction. At a rope the unpinned boxer takes the remainder.
            var offset = Vector2.Normalize(gap) * Separation;
            a = InRing((a + b - offset) * .5f);
            b = InRing(a + offset);
            a = b - offset;
        }
        Harbor.Move(a);
        Mesa.Move(b);
        foreach (var p in Players)
        {
            var line = p.Shot != BoxingPunch.None && p.PoseTick <= p.Contact ? p.Aim : Players[1 - p.Id].Position - p.Position;
            p.Yaw = MathF.Atan2(line.Y, line.X);
        }
    }

    private void Exchange()
    {
        static bool Due(Boxer p) => p.Shot != BoxingPunch.None && p.PoseTick == p.Contact;
        // On simultaneous contact the quicker hand has priority, not the human player.
        var (first, second) = (Harbor, Mesa);
        if (Due(Mesa) && Due(Harbor) && (Mesa.Contact < Harbor.Contact ||
            (Mesa.Contact == Harbor.Contact && random.Next(2) == 0))) (first, second) = (Mesa, Harbor);
        if (Due(first)) Strike(first, second);
        if (Due(second)) Strike(second, first);
    }

    private void Strike(Boxer from, Boxer to)
    {
        ImpactTick = Tick;
        Attacker = from.Id;
        Punch = from.Shot;
        Body = from.Body;
        var gap = to.Position - from.Position;
        float distance = gap.Length();
        bool straight = Punch is BoxingPunch.Jab or BoxingPunch.Cross;
        bool crowded = straight && distance < .87f;
        Power = Math.Min(1, from.Force * (from.Counter ? 1.35f : 1) * (crowded ? .68f : 1));
        bool close = distance <= Technique(Punch).Reach - (Body ? .05f : 0);
        bool evade = !Body && to.Pose == BoxingPose.Slip && to.PoseTick is >= 2 and <= 15;
        if (close && evade)
        {
            Impact = BoxingImpact.Slip;
            to.CounterTicks = 44;
            return;
        }
        if (!close || Vector2.Dot(from.Aim, gap / distance) < (straight ? .965f : .79f))
        {
            Impact = BoxingImpact.Miss;
            if (distance < 1.65f) to.CounterTicks = 24;
            return;
        }
        if (to.Guard >= .7f && to.Body == Body && to.Stamina >= 4)
        {
            Impact = BoxingImpact.Block;
            to.Stamina = Math.Max(0, to.Stamina - 3 - Power * 9);
            to.Velocity += from.Aim * (.52f * Power);
            return;
        }
        Impact = from.Counter ? BoxingImpact.Counter : BoxingImpact.Hit;
        from.Landed++;
        from.RoundLanded++;
        from.RoundPoints += 4 + (int)MathF.Round(Power * 10);
        to.Health = Math.Max(0, to.Health - Power * (Body ? 9 : 12));
        if (Body) to.Stamina = Math.Max(0, to.Stamina - Power * 23);
        to.Queued = 0;
        to.Guard = to.CounterTicks = 0;
        to.Velocity = from.Aim * (.46f + Power * 1.28f);
        if (to.Health == 0)
        {
            Fall(to, from);
            return;
        }
        int stun = 6 + (int)(Power * 14) + (from.Counter ? 6 : 0);
        if (!Body && Power >= .7f && (from.Counter || to.Health < 25)) stun += 13;
        to.Animate(BoxingPose.Hurt, stun, body: Body, side: from.Side);
    }
}
