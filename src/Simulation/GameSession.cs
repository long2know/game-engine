using System.Text.Json;

namespace LockNine;

[Flags]
public enum Buttons { None = 0, Use = 1, Light = 2 }

public readonly record struct TickInput(double Strafe, double Forward, double Yaw, double Pitch, Buttons Buttons);

public sealed class LastShiftMode(World world, Relay relay)
{
    private const double WalkSpeed = 2.45;

    public bool PumpOn { get; private set; }
    public bool Flashlight { get; private set; }
    public int RelayTick { get; private set; } = -1;

    public bool CanUse
    {
        get
        {
            if (PumpOn) return false;
            var p = world.Player;
            var dx = relay.At[0] - p.X;
            var dy = relay.At[1] - p.Y - World.EyeHeight;
            var dz = relay.At[2] - p.Z;
            var distance = Math.Sqrt(dx * dx + dy * dy + dz * dz);
            var aim = Math.Cos(p.Pitch) * (Math.Sin(p.Yaw) * dx - Math.Cos(p.Yaw) * dz)
                + Math.Sin(p.Pitch) * dy;
            return distance <= relay.Reach && -dz > 0 && aim >= distance * 0.91;
        }
    }

    public void Reset() => (PumpOn, Flashlight, RelayTick) = (false, false, -1);

    public void Step(int tick, double dt, TickInput input)
    {
        world.Look(input.Yaw, input.Pitch);
        var p = world.Player;
        var speed = WalkSpeed * dt / Math.Max(1, Math.Sqrt(input.Strafe * input.Strafe + input.Forward * input.Forward));
        var cos = Math.Cos(p.Yaw);
        var sin = Math.Sin(p.Yaw);
        world.Move(speed * (input.Strafe * cos + input.Forward * sin),
            speed * (input.Strafe * sin - input.Forward * cos), dt);

        if ((input.Buttons & Buttons.Light) != 0) Flashlight = !Flashlight;
        if ((input.Buttons & Buttons.Use) == 0 || !CanUse) return;
        PumpOn = true;
        RelayTick = tick;
        world.Emit(tick, relay.Id, relay.Event);
    }
}

public sealed class GameSession
{
    public const int TickRate = 60;
    private const double Dt = 1.0 / TickRate;
    private readonly Scene scene;
    private readonly List<double[]> recorded = [];
    private Replay? replay;
    private int replayIndex;
    private int inRun;
    private double accumulator;
    private double yawQueue;
    private double pitchQueue;
    private Buttons actionQueue;
    private string start;

    public World World { get; }
    public LastShiftMode Mode { get; }
    public Transform Previous { get; private set; }
    public int Tick { get; private set; }
    public bool Paused { get; private set; }
    public bool ReplayDone { get; private set; }
    public double Alpha => accumulator / Dt;

    public GameSession(Scene scene)
    {
        this.scene = scene;
        World = new World(scene);
        Mode = new LastShiftMode(World, scene.Relay);
        start = scene.Entrance;
        Reset(start);
    }

    public void Reset(string pose)
    {
        World.Spawn(scene.FindPose(pose));
        start = pose;
        Mode.Reset();
        Previous = World.Player;
        Tick = 0;
        Paused = false;
        replay = null;
        replayIndex = inRun = 0;
        ReplayDone = false;
        recorded.Clear();
        ClearClock();
    }

    public void Pause(bool value)
    {
        if (Paused == value) return;
        Paused = value;
        Previous = World.Player;
        ClearClock();
    }

    public void LoadReplay(Replay file)
    {
        Reset(file.Start);
        replay = file;
    }

    public void Advance(double seconds, TickInput input)
    {
        if (Paused || ReplayDone) return;
        accumulator += Math.Clamp(seconds, 0, 0.2);
        yawQueue += input.Yaw;
        pitchQueue += input.Pitch;
        actionQueue |= input.Buttons;
        var steps = (int)((accumulator + 1e-10) / Dt);
        if (steps == 0) return;
        var yaw = yawQueue / steps;
        var pitch = pitchQueue / steps;
        for (var index = 0; index < steps; index++)
        {
            if (replay is { } file)
            {
                if (replayIndex >= file.Inputs.Length)
                {
                    ReplayDone = true;
                    Previous = World.Player;
                    ClearClock();
                    break;
                }
                var run = file.Inputs[replayIndex];
                Step(new(run[1], run[2], run[3], run[4], (Buttons)(int)run[5]));
                if (++inRun == (int)run[0])
                {
                    inRun = 0;
                    replayIndex++;
                }
            }
            else
            {
                Step(input with { Yaw = yaw, Pitch = pitch, Buttons = index == 0 ? actionQueue : Buttons.None });
            }
            accumulator = Math.Max(0, accumulator - Dt);
        }
        yawQueue = pitchQueue = 0;
        actionQueue = Buttons.None;
    }

    public string InputLog() => JsonSerializer.Serialize(new Replay(1, scene.Zone, start, [.. recorded]), GameJson.Default.Replay);

    private void Step(TickInput input)
    {
        Previous = World.Player;
        Mode.Step(++Tick, Dt, input);
        if (recorded.Count > 0 && recorded[^1] is var last && last[1] == input.Strafe && last[2] == input.Forward
            && last[3] == input.Yaw && last[4] == input.Pitch && last[5] == (int)input.Buttons)
            last[0]++;
        else
            recorded.Add([1, input.Strafe, input.Forward, input.Yaw, input.Pitch, (int)input.Buttons]);
    }

    private void ClearClock()
    {
        accumulator = yawQueue = pitchQueue = 0;
        actionQueue = Buttons.None;
    }
}
