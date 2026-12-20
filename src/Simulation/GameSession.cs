using System.Text.Json;

namespace LockNine;

[Flags]
public enum Buttons
{
    None = 0, Use = 1, Light = 2, Survey = 4, Jump = 8, Crouch = 16, Sprint = 32, Ride = 64,
    Car = 128, Attack = 256, Brawl = 512, Outbreak = 1024, Explore = 2048,
    Transit = 4096, Connect = 8192, Onward = 16384,
}

public readonly record struct TickInput(double Strafe, double Forward, double Yaw, double Pitch, Buttons Buttons);

public sealed class LastShiftMode(World world, Relay relay)
{
    public int RelayUses { get; private set; }
    public bool PumpOn => RelayUses > 0;
    public int RelayTick { get; private set; } = -1;

    public bool CanUse
    {
        get
        {
            if (PumpOn) return false;
            var p = world.Player;
            var dx = relay.At[0] - p.X;
            var dy = relay.At[1] - p.Y - world.CameraHeight;
            var dz = relay.At[2] - p.Z;
            var distance = Math.Sqrt(dx * dx + dy * dy + dz * dz);
            var aim = Math.Cos(p.Pitch) * (Math.Sin(p.Yaw) * dx - Math.Cos(p.Yaw) * dz)
                + Math.Sin(p.Pitch) * dy;
            return distance <= relay.Reach && -dz > 0 && aim >= distance * 0.91;
        }
    }

    public void Reset() => (RelayUses, RelayTick) = (0, -1);

    public bool Step(int tick, double dt, TickInput input)
    {
        var restore = (input.Buttons & Buttons.Use) != 0 && CanUse;
        if (restore)
        {
            RelayUses++;
            RelayTick = tick;
            world.Emit(tick, relay.Id, relay.Event);
            world.Activity.PowerOn();
        }
        if ((input.Buttons & Buttons.Survey) != 0) world.Activity.Launch(tick, world.Player, world.CameraHeight);
        world.Activity.Step(tick, (float)dt);
        return restore;
    }
}

public sealed class WalkMode(World world, Relay? relay)
{
    private const double WalkSpeed = 2.45;
    private const double CrouchSpeed = 1.4;
    private const double SprintSpeed = 4.05;
    private readonly LastShiftMode? shift = relay is null ? null : new(world, relay);

    public int RelayUses => shift?.RelayUses ?? 0;
    public int RelayTick => shift?.RelayTick ?? -1;
    public bool PumpOn => shift?.PumpOn == true;
    public bool CanUse => shift?.CanUse == true;
    public int DoorTarget => CanUse ? -1 : world.FindDoor();
    public bool Flashlight { get; private set; }
    public bool Sprinting { get; private set; }

    public void Reset()
    {
        shift?.Reset();
        Flashlight = Sprinting = false;
    }

    public void Step(int tick, double dt, TickInput input, StreetWalker[]? population = null)
    {
        var before = world.Player;
        var traffic = world.Traffic;
        traffic?.SyncPoses();
        var transit = world.Transit;
        var passenger = transit?.Step(world, tick, input.Buttons) == true;
        var street = !passenger && transit?.OnPlatform != true;
        var byCar = street && traffic?.Control(world, tick, dt, input, population) == true;
        var byScooter = street && !byCar && world.Scooter?.Step(tick, dt, input) == true;
        var riding = byCar || byScooter || passenger || world.Horse?.Step(dt, input) == true;
        world.Look(input.Yaw, input.Pitch);
        if (riding) Sprinting = false;
        else Walk(dt, input);
        transit?.Finish(world);
        traffic?.Step(tick, dt, riding ? world.Player : before, world.Player, world.Scooter);
        if (street) traffic?.Play(world, tick, input);

        if ((input.Buttons & Buttons.Light) != 0) Flashlight = !Flashlight;
        var consumed = shift?.Step(tick, dt, input) == true;
        world.StepDoors(tick, !consumed && (input.Buttons & Buttons.Use) != 0);
    }

    private void Walk(double dt, TickInput input)
    {
        world.UpdateCrouch((input.Buttons & Buttons.Crouch) != 0);
        var p = world.Player;
        var jump = (input.Buttons & Buttons.Jump) != 0;
        var sprint = input.Forward > 0 && (input.Buttons & Buttons.Sprint) != 0 && world.Grounded && !world.Crouched && !jump;
        var speed = (world.Crouched ? CrouchSpeed : sprint ? SprintSpeed : WalkSpeed) * dt
            / Math.Max(1, Math.Sqrt(input.Strafe * input.Strafe + input.Forward * input.Forward));
        var cos = Math.Cos(p.Yaw);
        var sin = Math.Sin(p.Yaw);
        world.Move(speed * (input.Strafe * cos + input.Forward * sin),
            speed * (input.Strafe * sin - input.Forward * cos), dt, jump);
        Sprinting = sprint && world.Grounded;
    }
}

public sealed class GameSession
{
    public const int TickRate = 60;
    private const double Dt = 1.0 / TickRate;
    private const Buttons HeldButtons = Buttons.Crouch | Buttons.Sprint;
    private readonly List<double[]> recorded = [];
    private readonly List<BikeChange> bikeChanges = [];
    private readonly RoadPilot pilot = new();
    private Replay? replay;
    private int replayIndex;
    private int replayBikeIndex;
    private int inRun;
    private double accumulator;
    private double yawQueue;
    private double pitchQueue;
    private Buttons actionQueue;
    private bool releasingBrake;
    private string start;
    private string startBike = BikeProfile.Vespa.Id;
    private (Scene Scene, World.Geometry Geometry)? neighbour;

    public Scene Scene { get; private set; }
    public Scene? Neighbour => neighbour?.Scene;
    public World World { get; }
    public string Bike => World.Bike.Id;
    public WalkMode Mode { get; }
    public Transform Previous { get; private set; }
    public double PreviousCameraHeight { get; private set; }
    public int Tick { get; private set; }
    public bool Paused { get; private set; }
    public bool ReplayDone { get; private set; }
    public double Alpha => accumulator / Dt;
    public PilotStatus Pilot => pilot.Status;
    public bool DriveRoute(double[] points) => replay == null && pilot.Engage(World, points);
    public void StopPilot() => pilot.Cancel();

    public GameSession(Scene scene, string? bike = null)
    {
        Scene = scene;
        World = new World(scene);
        Mode = new WalkMode(World, scene.Relay);
        start = scene.Entrance;
        Reset(start, BikeProfile.Initial(bike));
    }

    private void CheckNeighbour(Scene next)
    {
        static bool StaticWalk(Scene scene) => scene is
            { Rules: "exploration", Doors: null or [], Breakables: null or [], Relay: null, Activity: null, Hydraulics: null, Horse: null }
            && !scene.Objects.Any(o => o.DynamicSolid);

        if (Scene.Zone != next.Zone || !StaticWalk(Scene) || !StaticWalk(next))
            throw new InvalidDataException("Scene switching requires a static, doorless walk in the same zone.");
    }

    // Build spatial cells off the handoff frame. Keep at most one detached
    // index, and sample the current parking place and traffic only on entry.
    public void PrepareNeighbour(Scene? next)
    {
        if (next != null) CheckNeighbour(next);
        neighbour = next == null ? null : (next, new World.Geometry(next, []));
    }

    public void SwitchScene(Scene next)
    {
        var ready = ReferenceEquals(Neighbour, next) ? neighbour?.Geometry : null;
        if (ready == null) CheckNeighbour(next);
        next.FindPose(start);
        var previous = World.SwitchGeometry(next, ready, Tick);
        pilot.Cancel();
        neighbour = ready == null ? null : (Scene, previous);
        Scene = next;
    }

    public void AddScenery(Scene extra)
    {
        var next = Scene.WithScenery(extra);
        World.AddScenery(extra.Objects);
        Scene = next;
    }

    public bool ParkScooter(double x, double z, double yaw) =>
        (replay == null || ReplayDone) && ChangeBike(new(Tick, Bike, [x, z, yaw]));

    public bool SelectBike(string kind) => (replay == null || ReplayDone) && ChangeBike(new(Tick, kind));

    private bool ChangeBike(BikeChange change)
    {
        if (World.Transit is { Aboard: true } or { OnPlatform: true } || World.Traffic is { InCar: true } || World.Scooter is not { Riding: false } scooter ||
            BikeProfile.Find(change.Bike) is not { } bike) return false;
        if (change.Park is { } park && (park.Length != 3 || !scooter.Park(park[0], park[1], park[2]))) return false;
        World.Bike = bike;

        // A paused Guide can summon the chassis and change profiles between the same two ticks.
        if (Tick == 0) startBike = Bike;
        if (bikeChanges.Count > 0 && bikeChanges[^1].Tick == Tick)
        {
            if (change.Park == null) change = change with { Park = bikeChanges[^1].Park };
            bikeChanges.RemoveAt(bikeChanges.Count - 1);
        }
        if (change.Park != null || (bikeChanges.Count == 0 ? startBike : bikeChanges[^1].Bike) != Bike) bikeChanges.Add(change);
        return true;
    }

    public void Reset(string pose) => Reset(pose, World.Bike);

    private void Reset(string pose, BikeProfile bike)
    {
        World.Spawn(Scene.FindPose(pose));
        pilot.Cancel();
        start = pose;
        World.Bike = bike;
        startBike = bike.Id;
        Mode.Reset();
        SyncPlayerPose();
        Tick = 0;
        Paused = false;
        replay = null;
        replayIndex = replayBikeIndex = inRun = 0;
        ReplayDone = false;
        recorded.Clear();
        bikeChanges.Clear();
        ClearClock();
    }

    public void Pause(bool value)
    {
        if (Paused == value) return;
        Paused = value;
        SyncPlayerPose();
        World.SyncPoses();
        ClearClock();
    }

    public void LoadReplay(Replay file)
    {
        Reset(file.Start, BikeProfile.Initial(file.Bike));
        replay = file;
        ReplayBikeChange(file);
    }

    private void ReplayBikeChange(Replay file)
    {
        if (file.BikeChanges is not { } changes || replayBikeIndex >= changes.Length || changes[replayBikeIndex].Tick != Tick)
            return;
        if (!ChangeBike(changes[replayBikeIndex++])) throw new InvalidDataException("Invalid parked bike change in replay.");
    }

    public void Advance(double seconds, TickInput input)
    {
        if (Paused || ReplayDone) return;
        accumulator += Math.Clamp(seconds, 0, 0.2);
        yawQueue += input.Yaw;
        pitchQueue += input.Pitch;
        var heldButtons = input.Buttons & HeldButtons;
        actionQueue |= input.Buttons & ~HeldButtons;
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
                    SyncPlayerPose();
                    World.SyncPoses();
                    ClearClock();
                    break;
                }
                var run = file.Inputs[replayIndex];
                Step(new(run[1], run[2], run[3], run[4], (Buttons)(int)run[5]));
                ReplayBikeChange(file);
                if (++inRun == (int)run[0])
                {
                    inRun = 0;
                    replayIndex++;
                }
            }
            else
            {
                // Space is a held brake only while mounted, never an auto-repeat jump.
                var actions = index == 0 ? actionQueue : Buttons.None;
                if (World.Mounted || releasingBrake) actions |= input.Buttons & Buttons.Jump;
                actions |= input.Buttons & Buttons.Attack;
                Step(input with { Yaw = yaw, Pitch = pitch, Buttons = heldButtons | actions });
            }
            accumulator = Math.Max(0, accumulator - Dt);
        }
        yawQueue = pitchQueue = 0;
        actionQueue = Buttons.None;
    }

    public string InputLog() => JsonSerializer.Serialize(new Replay(1, Scene.Zone, start, [.. recorded],
        startBike == BikeProfile.Vespa.Id ? null : startBike, bikeChanges.Count == 0 ? null : [.. bikeChanges]), GameJson.Default.Replay);

    private void Step(TickInput input)
    {
        if (pilot.Active) input = pilot.Control(World, Tick + 1, input);
        if (releasingBrake)
        {
            releasingBrake = (input.Buttons & Buttons.Jump) != 0;
            input = input with { Buttons = input.Buttons & ~Buttons.Jump };
        }
        SyncPlayerPose();
        var riding = World.Mounted;
        var inCar = World.Traffic?.InCar;
        Mode.Step(++Tick, Dt, input, Scene.Population);
        if (World.Mounted != riding || World.Traffic?.InCar != inCar || World.Transit?.Jumped == true)
        {
            releasingBrake = riding && (input.Buttons & Buttons.Jump) != 0;
            SyncPlayerPose();
        }
        if (recorded.Count > 0 && recorded[^1] is var last && last[1] == input.Strafe && last[2] == input.Forward
            && last[3] == input.Yaw && last[4] == input.Pitch && last[5] == (int)input.Buttons)
            last[0]++;
        else
            recorded.Add([1, input.Strafe, input.Forward, input.Yaw, input.Pitch, (int)input.Buttons]);
    }

    private void SyncPlayerPose() => (Previous, PreviousCameraHeight) = (World.Player, World.CameraHeight);

    private void ClearClock()
    {
        accumulator = yawQueue = pitchQueue = 0;
        actionQueue = Buttons.None;
        releasingBrake = false;
    }
}
