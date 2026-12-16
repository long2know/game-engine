using System.IO.Pipelines;
using System.Runtime.InteropServices.JavaScript;
using System.Text;
using LockNine;

public static partial class BrowserBridge
{
    private static Preparation? preparing;
    private static int generation;

    private sealed class Preparation
    {
        private static readonly UTF8Encoding Utf8 = new(false, true);

        // Consume each chunk on the calling WASM thread before returning to the frame loop.
        private readonly Pipe input = new(new PipeOptions(readerScheduler: PipeScheduler.Inline,
            writerScheduler: PipeScheduler.Inline, useSynchronizationContext: false));
        public readonly Task<Scene> Reading;

        public Preparation(double[] heights, int[] tiles, byte[] relief) => Reading = Read(heights, tiles, relief);

        private async Task<Scene> Read(double[] heights, int[] tiles, byte[] relief)
        {
            try
            {
                var scene = await Scene.LoadAsync(input.Reader, heights, tiles, relief);
                if (scene.Rules != "exploration") throw new InvalidDataException("Only exploration scenes can be staged.");
                return scene;
            }
            finally { input.Reader.Complete(); }
        }

        public async Task Append(string chunk, bool last)
        {
            var writer = input.Writer;
            writer.Advance(Utf8.GetBytes(chunk, writer.GetSpan(Utf8.GetMaxByteCount(chunk.Length))));
            if (last) writer.Complete();
            else await writer.FlushAsync();
            if (last || Reading.IsCompleted) await Reading;
        }

        public void Cancel() => input.Writer.Complete(Reading.IsCompleted ? null : new OperationCanceledException());
    }

    [JSExport]
    public static int BeginPreparation([JSMarshalAs<JSType.Array<JSType.Number>>] double[] heights,
        [JSMarshalAs<JSType.Array<JSType.Number>>] int[] tiles, [JSMarshalAs<JSType.Array<JSType.Number>>] byte[] relief)
    {
        Discard();
        preparing = new(heights, tiles, relief);
        return ++generation;
    }

    [JSExport]
    public static Task PreparePart(int id, string chunk, bool last) =>
        id == generation && preparing != null ? preparing.Append(chunk, last)
            : throw new InvalidOperationException("This scene preparation was discarded.");

    private static Scene Ready()
    {
        if (preparing?.Reading is not { IsCompletedSuccessfully: true } ready)
            throw new InvalidOperationException("No scene is ready.");
        preparing = null;
        return ready.Result;
    }

    [JSExport]
    public static void KeepNeighbour() => Game.PrepareNeighbour(Ready());

    [JSExport]
    public static void AddScenery(bool active)
    {
        var extra = Ready();
        if (active) Game.AddScenery(extra);
        else Game.PrepareNeighbour((Game.Neighbour ?? throw new InvalidOperationException("The district was released.")).WithScenery(extra));
    }

    [JSExport]
    public static void Activate(bool onFoot)
    {
        var scene = Game.Neighbour ?? throw new InvalidOperationException("No neighbouring district is ready.");
        if (onFoot) Game.SwitchScene(scene);
        else
        {
            var previous = Game.Scene;
            session = new GameSession(scene, Game.Bike);
            Game.PrepareNeighbour(previous);
        }
    }

    [JSExport]
    public static void ReleaseNeighbour() => Game.PrepareNeighbour(null);

    [JSExport]
    public static void Discard()
    {
        preparing?.Cancel();
        preparing = null;
    }
}
