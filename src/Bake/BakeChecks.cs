using System.Numerics;

internal static class BakeChecks
{
    public static void Run()
    {
        var source = new Placement("enamel-source", [0, 0, 0], [1, 1, 1], "blue");
        var relay = new Placement("relay", [3, 0, 0], [1, 1, 1], "white");
        var receiver = new Placement("receiver", [0, 2, 0], [1, 1, 1], "black");
        var blocker = new Placement("blocker", [1.5f, 0, 0], [.12f, .4f, .4f], "black");
        var scene = new Scene(1, new([1, 0, 0], [1, 1, 1], 2),
            new("test", [10, 10], [12, 12], -.29f),
            new() { ["blue"] = new([0, .1f, 1]), ["white"] = new([1, 1, 1]), ["black"] = new([0, 0, 0]), ["tile"] = new([.3f, .3f, .3f]) },
            [source, relay, receiver]);

        var geometry = new BakeGeometry(scene);
        var patches = TestPatches(geometry);
        var links = Transport.Connect(patches, geometry);
        var one = Transport.Solve(patches, links, 1).Indirect;
        var two = Transport.Solve(patches, links, 2).Indirect;
        var red = Transport.Solve(patches, links, 2, new(1, .1f, 0)).Indirect;
        Check(one[0] == Vector3.Zero, "Direct sunlight must not enter the indirect atlas");
        Check(one[1].Z > 0 && one[2] == Vector3.Zero, "First bounce reaches only the visible relay");
        Check(two[2].Z > 0 && two[2].X == 0, "Second bounce transports blue irradiance even onto a black receiver");
        Check(red[2].X > 0 && red[2].Z == 0, "Donor-only reflectance swap propagates to the second bounce");

        var occluded = new BakeGeometry(scene with { Objects = [source, relay, receiver, blocker] });
        var blockedPatches = TestPatches(occluded);
        var blocked = Transport.Solve(blockedPatches, Transport.Connect(blockedPatches, occluded), 2).Indirect;
        Check(blocked[1] == Vector3.Zero && blocked[2] == Vector3.Zero, "Occluder stops first and subsequent transport");
        var sky = new Sky([.77f, .89f, 1], 1.2f,
            [new("slot", [2.3f, 0, 0], [0, 0, -.14f], [0, .14f, 0])],
            new([0, 0, 0], [1, 1, 1], [2, 2, 2]));
        var daylight = new Daylight(geometry, sky, scene.Basin.Level);
        var shaded = new Daylight(occluded, sky, scene.Basin.Level);
        float lit = daylight.OnSurface(patches[0].Point, Vector3.UnitX, geometry.Boxes[0]);
        Check(lit > .02f && daylight.OnSurface(patches[0].Point, -Vector3.UnitX, geometry.Boxes[0]) == 0,
            "Sky irradiance comes through its oriented opening, not from behind a receiver");
        Check(shaded.OnSurface(patches[0].Point, Vector3.UnitX, occluded.Boxes[0]) == 0,
            "Direct diffuse sky does not pass through a blocker");
        Span<float> axes = stackalloc float[6];
        daylight.OnAxes(patches[0].Point, axes);
        Check(MathF.Abs(axes[0] - lit) < 1e-5f && axes[1] == 0,
            "Probe axes measure the same visible sky as surface receivers");
        var bay = new Aperture("bay", [2.3f, 0, 0], [0, 0, -.85f], [0, .95f, 0]);
        float WindowLight(float rise) => new Daylight(geometry, sky with { Openings = [bay with { Rise = rise }] },
            scene.Basin.Level).OnSurface(patches[0].Point, Vector3.UnitX, geometry.Boxes[0]);
        float arched = WindowLight(.85f);
        Check(arched > 0 && arched < WindowLight(0), "Arch shoulders must occlude sky without sealing the bay");
        Console.WriteLine("Bake checks passed: indirect-only separation, color variants, multiple bounces, and rectangular and arched skylight.");
    }

    private static List<Patch> TestPatches(BakeGeometry g) =>
    [
        new(g.Boxes[0], new(.501f, 0, 0), Vector3.UnitX, 1, new(2, 2, 2)),
        new(g.Boxes[1], new(2.499f, 0, 0), -Vector3.UnitX, 1, Vector3.Zero),
        new(g.Boxes[2], new(.501f, 2, 0), Vector3.UnitX, 1, Vector3.Zero),
    ];

    private static void Check(bool success, string message)
    {
        if (!success) throw new InvalidOperationException(message);
    }
}
