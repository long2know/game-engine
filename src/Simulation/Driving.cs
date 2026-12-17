namespace LockNine;

public sealed partial class RoadTraffic
{
    private enum Action { Walking, Entering, Driving, Exiting, Pulling }
    private const int DoorTicks = 54, PullTicks = 68;
    private Action action;
    private int selected = -1, actionTicks;
    private Transform doorstep, rival;
    private double steering, slip, reverseDelay, throttle;
    private PlanarGrip grip;

    public bool Driving => action == Action.Driving;
    internal RoadPilot.Vehicle? Driver => Driving
        ? new(cars[selected].Current.Pose, cars[selected].Current.Speed, steering, grip, DamageOf(selected),
            false, cars[selected].Size.Height > 1.75, cars[selected].Size.Length, cars[selected].Size.Width) : null;
    internal bool Preview(World world, double x, double y, double z, double yaw, out Transform pose, out VehicleContact contact) =>
        RoadPose(world, cars[selected], x, y, z, yaw, out pose, out contact);
    internal bool Drifting => grip.Drifting;
    public bool DoorBusy => action is Action.Entering or Action.Exiting or Action.Pulling;
    public bool InCar => action != Action.Walking;
    public double EyeHeight => cars[selected].Size.Height - .25;
    private double Progress => DoorBusy ? (double)actionTicks / (action == Action.Pulling ? PullTicks : DoorTicks) : 0;

    private void ResetControls()
    {
        action = Action.Walking;
        selected = -1;
        actionTicks = 0;
        steering = slip = reverseDelay = throttle = 0;
        grip = default;
        ResetArcade();
    }

    private bool ClearFoot(World world, Car? ignore, double x, double y, double z, out double ground)
    {
        const double pad = World.Radius;
        return world.Streets.TryRoad(x, y, z, .16, out ground, pad)
            && !Blocks(new Body(x, ground, z, pad), ignore: ignore)
            && world.Scooter?.BlocksWalk(x, ground, z, World.EyeHeight, pad) != true;
    }

    // Trace the gap between the sill and the pavement, not just its end:
    // a short rail, queueing car or lamp can occupy the door sweep.
    private bool Doorway(World world, Car car, out Transform foot, double forward = 0, int side = -1)
    {
        var p = car.Current.Pose;
        var (s, c) = Math.SinCos(p.Yaw);
        var along = forward - car.Size.DoorZ;
        var ground = p.Y;
        foot = default;
        for (var i = 0; i <= 5; i++)
        {
            var d = side * (car.Size.Width * .5 + .12 + .127 * i);
            var x = p.X + c * d + s * along;
            var z = p.Z + s * d - c * along;
            if (z < minZ || !ClearFoot(world, car, x, ground, z, out ground)) return false;
            foot = new(x, ground, z, p.Yaw - side * Math.PI / 2, -.14);
        }
        return true;
    }

    private bool CanReach(World world, Car car, out Transform foot)
    {
        var p = world.Player;
        foot = default;
        if (!world.Grounded || world.Crouched || world.Scooter?.Riding == true ||
            !car.Near(p.X, p.Z, 2.5) || !Doorway(world, car, out foot)) return false;
        var dx = foot.X - p.X;
        var dz = foot.Z - p.Z;
        var distance = double.Hypot(dx, dz);
        if (distance > 2.45 || Math.Abs(p.Y - foot.Y) > .27) return false;
        var steps = Math.Max(1, (int)Math.Ceiling(distance / .14));
        var y = p.Y;
        for (var i = 1; i <= steps; i++)
            if (!ClearFoot(world, null, p.X + dx * i / steps, y, p.Z + dz * i / steps, out y)) return false;
        return true;
    }

    private int Nearest(World world, out Transform foot)
    {
        var index = -1;
        var nearest = double.PositiveInfinity;
        foot = default;
        if (world.Mounted || !world.Grounded || world.Crouched) return -1;
        for (var i = 0; i < cars.Count; i++)
        {
            if (DamageOf(i).Wrecked || !CanReach(world, cars[i], out var exit)) continue;
            var d = double.Hypot(exit.X - world.Player.X, exit.Z - world.Player.Z);
            if (d >= nearest) continue;
            (index, nearest, foot) = (i, d, exit);
        }
        return index;
    }

    private bool CanOpen(World world, int index, out Transform opponent)
    {
        opponent = default;
        if (index < 0 || contested >= 0 || Lost) return false;
        var car = cars[index];
        return !car.Occupied || (arcade != Arcade.Off && Doorway(world, car, out opponent, 1.17));
    }

    private bool Exit(World world, out Transform landing)
    {
        landing = default;
        if (!Driving || cars[selected].Current.Speed != 0) return false;
        return Doorway(world, cars[selected], out landing) ||
            DamageOf(selected).Wrecked && Doorway(world, cars[selected], out landing, side: 1);
    }

    internal bool Control(World world, int tick, double dt, TickInput input, StreetWalker[]? population)
    {
        if (!DoorBusy) ChangeMode(world, tick, input.Buttons, population);
        var interact = (input.Buttons & Buttons.Car) != 0;
        if (action == Action.Walking)
        {
            if (!interact) return false;
            var index = Nearest(world, out var foot);
            if (!CanOpen(world, index, out rival)) return false;
            selected = index;
            doorstep = foot;
            var car = cars[index];
            action = car.Occupied ? Action.Pulling : Action.Entering;
            if (!car.Current.Taken) taken.Add(index);
            car.Current = car.Current with { Speed = 0, Braking = false, Taken = true };
            actionTicks = 0;
            world.SetDown(foot);
        }
        if (Driving)
        {
            var condition = DamageOf(selected);
            if ((!interact && !condition.Wrecked) || !Exit(world, out doorstep))
            {
                if (!condition.Wrecked) Drive(world, tick, dt, condition.Limit(input));
                return true;
            }
            action = Action.Exiting;
            actionTicks = 0;
            steering = slip = throttle = reverseDelay = 0;
            grip = default;
            cars[selected].Current = cars[selected].Current with { Braking = false };
        }

        var duration = action == Action.Pulling ? PullTicks : DoorTicks;
        if (++actionTicks < duration) return true;
        if (action == Action.Entering)
        {
            action = Action.Driving;
            world.SetDown(cars[selected].Current.Pose with { Pitch = -.085 });
        }
        else if (action == Action.Pulling)
        {
            action = Action.Walking;
            world.SetDown(doorstep with { Yaw = cars[selected].Current.Pose.Yaw, Pitch = -.115 });
            StartRival(tick, selected, rival);
            selected = -1;
        }
        else
        {
            // Recheck when the door has opened: a passing car can now be alongside.
            action = Action.Driving;
            if (Exit(world, out var landing))
            {
                world.SetDown(landing);
                action = Action.Walking;
                selected = -1;
            }
        }
        return true;
    }

    private bool RoadPose(World world, Car car, double x, double y, double z, double yaw, out Transform pose,
        out VehicleContact contact)
    {
        pose = default;
        contact = default;
        var (s, c) = Math.SinCos(yaw);
        var radius = car.Size.Width * .5 - .065;
        var reach = Math.Max(0, car.Size.Length * .5 - radius);
        if (z - reach * Math.Abs(c) - radius < minZ ||
            !world.Streets.WheelProbe(x, y, z, .16, radius, out var ground, out contact)) return false;
        var samples = Math.Max(1, (int)Math.Ceiling(reach / radius));
        var front = ground;
        var rear = ground;
        for (var i = 1; i <= samples; i++)
        {
            var d = reach * i / samples;
            var tolerance = .14 + d * .24;
            if (!world.Streets.WheelProbe(x + s * d, ground, z - c * d, tolerance, radius, out front, out contact) ||
                !world.Streets.WheelProbe(x - s * d, ground, z + c * d, tolerance, radius, out rear, out contact)) return false;
        }
        pose = new(x, ground, z, yaw, Math.Atan2(front - rear, 2 * reach));
        if (world.Scooter is { } bike && car.Separation(pose, Body.Bike(bike.Current)) < 0)
        {
            contact = VehicleContact.Against(bike.Current, Scooter.Radius * 2, (Scooter.Radius + Scooter.Axle) * 2,
                x, z, s * reach, -c * reach, -1, 0);
            return false;
        }
        return !Blocks(new Body(x, ground, z, radius, s * reach, -c * reach), out contact, ignore: car);
    }

    private void Drive(World world, int tick, double dt, TickInput input)
    {
        static double Approach(double value, double target, double amount) => value + Math.Clamp(target - value, -amount, amount);
        var car = cars[selected];
        var p = car.Current.Pose;
        var speed = car.Current.Speed;
        var pedal = Math.Clamp(input.Forward, -1, 1);
        var steer = Math.Clamp(input.Strafe, -1, 1);
        var handbrake = (input.Buttons & Buttons.Jump) != 0;
        reverseDelay = pedal >= 0 || handbrake ? 0 : speed > 0 ? .2 : Math.Max(0, reverseDelay - dt);
        var braking = handbrake || pedal * speed < 0 || reverseDelay > 0;
        throttle = braking ? 0 : Math.Max(0, pedal);
        var van = car.Size.Height > 1.75;
        var limit = van ? 28 : 35;
        if (braking) speed = Approach(speed, 0, (handbrake ? 13 * PlanarGrip.BrakeScale(speed, steer, pedal) : 10) * dt);
        else if (pedal < 0) speed = Approach(speed, 5 * pedal, 3.2 * dt);
        else if (pedal > 0) speed = Approach(speed, limit * pedal,
            ((van ? 5.3 : 7.2) * (1 - .41 * speed / limit) - 4 * Math.Sin(p.Pitch)) * dt);
        else speed = Approach(speed, 0, (1.29 + .0032 * speed * speed) * dt);
        var lockRate = PlanarGrip.LockRate(speed, false, van);
        var motion = grip.Step(dt, speed, steering, steer, lockRate, handbrake);
        steering = motion.Steering;
        speed = motion.Speed;
        slip = motion.Slip;
        var steps = Math.Max(1, (int)Math.Ceiling((Math.Abs(speed) * dt + car.Size.Length * .5 * Math.Abs(motion.Turn)) / .1));
        var distance = car.Current.Distance;
        for (var i = 0; i < steps && speed != 0; i++)
        {
            var turn = motion.Turn / steps;
            var (s, c) = Math.SinCos(p.Yaw + .5 * turn);
            var x = p.X + (s * motion.Forward + c * slip) * dt / steps;
            var z = p.Z + (s * slip - c * motion.Forward) * dt / steps;
            if (!RoadPose(world, car, x, p.Y, z, p.Yaw + turn, out var candidate, out var contact))
            {
                var retained = world.Crash(tick, selected, p, contact, s * motion.Forward + c * slip, s * slip - c * motion.Forward);
                if (retained > 0)
                {
                    speed *= retained;
                    slip *= retained;
                    break;
                }
                throttle = 0;
                braking = true;
                speed = slip = 0;
                grip = default;
                break;
            }
            distance += motion.Forward * dt / steps;
            p = candidate;
        }
        var look = world.Player;
        car.Current = new(distance, speed, p, braking, true);
        world.SetDown(p with { Yaw = look.Yaw + p.Yaw - car.Previous.Pose.Yaw, Pitch = look.Pitch });
    }

    // Keep the original seven-value traffic records and the scooter frame
    // stable. Only the interaction state and IDs of vacated cabins are extra.
    public double[] Controls(World world)
    {
        var id = InCar ? selected : Nearest(world, out _);
        var available = Driving ? Exit(world, out _) : !DoorBusy && CanOpen(world, id, out _);
        var progress = Progress;
        var door = Math.Clamp(Math.Min(progress, 1 - progress) * 4, 0, 1);
        var values = new double[12 + taken.Count];
        values[0] = world.Scooter?.Slip ?? 0;
        values[1] = (int)action;
        values[2] = id;
        values[3] = id >= 0 && (cars[id].Occupied || action == Action.Pulling) ? 1 : 0;
        values[4] = available ? 1 : 0;
        values[5] = door;
        values[6] = progress;
        values[7] = steering;
        values[8] = slip;
        values[9] = throttle;
        values[10] = id < 0 ? 0 : cars[id].Current.Speed;
        values[11] = id < 0 ? 0 : cars[id].Current.Pose.Pitch;
        for (var i = 0; i < taken.Count; i++) values[12 + i] = taken[i];
        return values;
    }
}
