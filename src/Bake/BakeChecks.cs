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
        var one = Transport.Solve(patches, links, 1);
        var two = Transport.Solve(patches, links, 2);
        var red = Transport.Solve(patches, links, 2, new(1, .1f, 0));
        Check(one[0] == Vector3.Zero, "Direct sunlight must not enter the indirect atlas");
        Check(one[1].Z > 0 && one[2] == Vector3.Zero, "First bounce reaches only the visible relay");
        Check(two[2].Z > 0 && two[2].X == 0, "Second bounce transports blue irradiance even onto a black receiver");
        Check(red[2].X > 0 && red[2].Z == 0, "Donor-only reflectance swap propagates to the second bounce");

        var occluded = new BakeGeometry(scene with { Objects = [source, relay, receiver, blocker] });
        var blockedPatches = TestPatches(occluded);
        var blocked = Transport.Solve(blockedPatches, Transport.Connect(blockedPatches, occluded), 2);
        Check(blocked[1] == Vector3.Zero && blocked[2] == Vector3.Zero, "Occluder stops first and subsequent transport");
        Console.WriteLine("Bake checks passed: indirect-only separation, color variants, multiple bounces, and visibility.");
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
