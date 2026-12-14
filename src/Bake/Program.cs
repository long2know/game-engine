using System.Numerics;
using System.Security.Cryptography;
using System.Text.Json;

const int bounces = 3;
var options = new JsonSerializerOptions(JsonSerializerDefaults.Web);
if (args is ["--self-test"])
{
    BakeChecks.Run();
    return 0;
}

bool verify = args is ["--verify"];
if (args.Length != 0 && !verify)
{
    Console.Error.WriteLine("Usage: npm run bake -- [--verify|--self-test]");
    return 2;
}

var input = File.ReadAllBytes("web/public/scene/w1.json");
var scene = JsonSerializer.Deserialize<Scene>(input, options)
    ?? throw new InvalidDataException("Missing W1 scene");
if (scene.Version != 1) throw new InvalidDataException("Unsupported W1 scene revision");

var geometry = new BakeGeometry(scene);
var (patches, faces) = Transport.Discretize(geometry);
var links = Transport.Connect(patches, geometry);
var redAlbedo = new Vector3(.60f, .12f, .035f);
var blue = Transport.Solve(patches, links, bounces);
var red = Transport.Solve(patches, links, bounces, redAlbedo);
var atlas = new Atlas(faces);
var layout = new
{
    version = 1,
    format = "gzip-rgba16f-le",
    sceneSha256 = Convert.ToHexStringLower(SHA256.HashData(input)),
    width = atlas.Size,
    height = atlas.Size,
    bounces,
    redAlbedo = new[] { redAlbedo.X, redAlbedo.Y, redAlbedo.Z },
    faces = atlas.Layout
};
const string output = "web/public/bake/";
if (!verify) Directory.CreateDirectory(output);
bool valid = true;
Save("blue.bin", atlas.Encode(blue));
Save("red.bin", atlas.Encode(red));
Save("layout.json", JsonSerializer.SerializeToUtf8Bytes(layout, options));

float donorFlux = patches.Where(p => p.Donor).Sum(p => p.Area * p.Direct.Length());
float stairDelta = faces.Where(f => f.Box.Id is "shade-stair-web" or "stair-canopy" or "stair-shade-baffle")
    .SelectMany(f => f.Patches).Where(i => i >= 0)
    .Select(i => Vector3.Distance(blue[i], red[i])).DefaultIfEmpty().Max();
Console.WriteLine($"{patches.Count} patches, {links.Count} visible links, {bounces} bounces, {atlas.Size}×{atlas.Size} indirect atlas.");
Console.WriteLine(FormattableString.Invariant($"Enamel direct flux (RGB norm × area): {donorFlux:G5}; peak stair irradiance variant delta: {stairDelta:G5}."));
if (donorFlux <= 1e-6f)
    Console.WriteLine("Geometry warning: the enamel donor is entirely occluded from the sun.");
return valid ? 0 : 1;

void Save(string path, byte[] bytes)
{
    path = output + path;
    if (!verify)
    {
        File.WriteAllBytes(path, bytes);
    }
    else if (!File.Exists(path) || !bytes.AsSpan().SequenceEqual(File.ReadAllBytes(path)))
    {
        Console.Error.WriteLine($"Stale or missing bake: {path}");
        valid = false;
    }
}
