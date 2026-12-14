using System.Numerics;
using LockNine;

internal static class ActivityChecks
{
    public static void Run(Scene scene, Func<Scene, Replay, int, GameSession> play)
    {
        TestSweeps();
        var fixture = Replay.Load(File.ReadAllText("tests/activity-replay.json"), scene);
        var first = play(scene, fixture, 30);
        var second = play(scene, fixture, 144);
        var a = first.World.Activity;
        var b = second.World.Activity;
        Check(a.Launches == 1 && a.Contacts == 1 && a.LastContactTick > 449, "The recorded cast did not hit exactly once");
        Check(a.LastContactTick == b.LastContactTick && a.ContactBudgetDrops == 0 && b.ContactBudgetDrops == 0 &&
            a.Bodies.Select(x => (x.Entity, x.Current)).SequenceEqual(b.Bodies.Select(x => (x.Entity, x.Current))),
            "The same ticks produced different actor poses or exhausted the contact budget");
        int fixedBodies = scene.Activity?.Marker is null ? 2 : 3;
        Check(a.Bodies.Count == fixedBodies && a.Bodies[1].Current.Roll > .3f &&
            Vector3.Distance(a.Bodies[1].Current.Position, SphereCast.Coordinates(scene.Activity!.Roller.At)) > .1f &&
            Vector3.Distance(a.Bodies[0].Current.Position, SphereCast.Coordinates(scene.Activity.Drone.At)) > 1f,
            "The pulse must expire and transfer motion to the float while the drone flies its route");

        var session = new GameSession(scene);
        session.Advance(1.0 / 60, new(0, 0, 0, 0, Buttons.Survey));
        Check(session.World.Activity is { Launches: 0, Bodies.Count: 0 }, "A dormant zone launched or spawned actors");
        session.Reset("relay");
        session.Advance(1.0 / 60, new(0, 0, 0, 0, Buttons.Use));
        var activity = session.World.Activity;
        session.Pause(true);
        var paused = activity.Bodies[0].Current;
        session.Advance(.1, new(0, 0, 0, 0, Buttons.Survey));
        Check(activity.Bodies[0].Current == paused && activity.Launches == 0, "Physics advanced while paused");
        session.Pause(false);
        for (int tick = 0; tick < 120; tick++)
        {
            session.Advance(1.0 / 60, new(0, 0, 0, 0, Buttons.Survey));
            Check(activity.Bodies.Count <= fixedBodies + SurveyActivity.MaxProbes, "Survey activity exceeded the actor budget");
        }
        Check(activity.Launches == SurveyActivity.MaxProbes, "Repeated inputs did not fill and respect the probe budget");
        session.Reset(scene.Entrance);
        Check(activity is { Launches: 0, Contacts: 0, LastContactTick: -1, Bodies.Count: 0 },
            "Reset left stale actor state");
        if (scene.Activity?.Marker is not null)
        {
            activity.PowerOn();
            var marker = activity.Bodies.Single(body => body.Kind == BodyKind.Marker);
            var p = marker.Current.Position;
            activity.Launch(1, new(p.X, 0, p.Z + 2.03, 0, -.48), World.EyeHeight);
            for (int tick = 1; tick <= 36; tick++) activity.Step(tick, 1f / GameSession.TickRate);
            Check(activity.Contacts == 1 && activity.ScanTarget == marker.Id && marker.Current.Roll > .1f &&
                activity.Bodies[1].Current.Roll == 0, "The second target must respond independently to a survey cast");
        }
        if (scene.Hydraulics is { FillTicks: var fillTicks } basin)
        {
            Check(basin.FillAt(-1, 9999) == 0 && basin.FillAt(271, 270) == 0 &&
                basin.FillAt(271, 271 + fillTicks / 2) is > .45 and < .55 &&
                basin.FillAt(271, 271 + fillTicks + 60) == 1, "The pump must fill monotonically and clamp at recirculation height");
        }
        Console.WriteLine($"PASS: swept contacts, actor activation, bounded casts, pause/reset, and one survey contact at tick {a.LastContactTick} at both render rates.");
    }

    private static void TestSweeps()
    {
        var wall = new Placement("thin-wall", [0, 0, 0], [.10, 2, 2], true, false, 0);
        var cast = new SphereCast([wall with { Solid = false, DynamicSolid = true }]);
        var hit = cast.First(new(-4, .5f, 0), new(8, 0, 0), .075f);
        Check(hit is { } impact && MathF.Abs(impact.Fraction - .484375f) < .0001f &&
            Vector3.Distance(impact.Normal, -Vector3.UnitX) < .0001f, "Fast sphere tunneled through a thin wall");
        Check(cast.First(new(-4, 1.095f, 1.095f), new(8, 0, 0), .10f) is null,
            "Sphere incorrectly hit an empty rounded-box corner");
        Check(cast.First(new(-.125f, 0, 0), new(-4, 0, 0), .075f) is null,
            "Contact incorrectly blocked separating motion");
        var rotated = new SphereCast([wall with { Yaw = Math.PI / 2 }]);
        Check(rotated.First(new(0, 0, 4), new(0, 0, -8), .075f) is { } turned &&
            Vector3.Distance(turned.Normal, Vector3.UnitZ) < .0001f, "Swept contact was not transformed from local to world space");
        Check(SphereCast.Pair(new(-3, .16f, 0), new(10, 0, 0), .375f, .6f) is { } pair &&
            pair.Fraction is > .26f and < .28f && pair.Normal.Y > .4f, "Swept dynamic contact missed or had an incorrect normal");
        var space = new SphereSolver(new([]));
        var moving = new SphereBody(new(-1, 0, 0), .2f, 1, .3f, 1, 2) { Velocity = new(3, 0, 0) };
        var resting = new SphereBody(Vector3.Zero, .2f, .5f, .3f, 2, 1);
        var excluded = new SphereBody(new(-.5f, 0, 0), .2f, 1, .3f, 4, 1);
        int contacts = 0;
        Check(space.Advance([moving, resting, excluded], .5f, (_, _) => contacts++) &&
            contacts == 1 && resting.Velocity.X > 0 && excluded.Velocity == Vector3.Zero &&
            MathF.Abs(moving.Velocity.X + 2 * resting.Velocity.X - 3) < .0001f,
            "Contact layers or two-body momentum transfer were inconsistent");
    }

    private static void Check(bool success, string message)
    {
        if (!success) throw new InvalidOperationException(message);
    }
}
