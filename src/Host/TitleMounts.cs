using System.Text;
using System.Text.Encodings.Web;
using System.Text.Json;
using Microsoft.AspNetCore.Http.Extensions;
using Microsoft.AspNetCore.StaticFiles;
using Microsoft.Extensions.FileProviders;

internal sealed record TitleMounts(string DefaultTitle, Dictionary<string, string> Titles)
{
    public static TitleMounts Load()
    {
        using var manifest = typeof(TitleMounts).Assembly.GetManifestResourceStream("titles.json")
            ?? throw new InvalidOperationException("Missing title catalog.");
        var catalog = JsonSerializer.Deserialize<TitleMounts>(manifest, JsonSerializerOptions.Web);
        if (catalog?.Titles is null || string.IsNullOrEmpty(catalog.DefaultTitle) || !catalog.Titles.ContainsKey(catalog.DefaultTitle))
            throw new InvalidOperationException("The default title must be registered.");
        return catalog;
    }

    public void Mount(WebApplication app)
    {
        var types = new FileExtensionContentTypeProvider();
        types.Mappings[".txt"] = "text/plain; charset=utf-8";
        types.Mappings[".wasm"] = "application/wasm";
        types.Mappings[".mjs"] = "text/javascript";
        types.Mappings[".webcil"] = "application/octet-stream";
        types.Mappings[".dat"] = "application/octet-stream";
        types.Mappings[".pdb"] = "application/octet-stream";

        var bundles = Titles.ToDictionary(
            title => title.Key,
            title => new StaticFileOptions
            {
                ContentTypeProvider = types,
                FileProvider = BundleFiles(app, title.Value),
                OnPrepareResponse = response =>
                {
                    if (response.File.Name is "index.html" or "version.json")
                        response.Context.Response.Headers.CacheControl = "no-store";
                },
            });
        var shared = new[] { "_framework", "assets" }.Select(directory => new StaticFileOptions
        {
            ContentTypeProvider = types,
            RequestPath = $"/{directory}",
            FileProvider = BundleFiles(app, directory),
        }).ToArray();
        foreach (var (slug, files) in bundles)
            app.Map($"/{slug}", branch =>
            {
                if (Titles[slug] == ".")
                {
                    // The default bundle lives at the web root alongside the other entries.
                    foreach (var directory in Titles.Values.Where(d => d != "."))
                        branch.Map($"/{directory}", other => other.Run(context =>
                        {
                            context.Response.StatusCode = StatusCodes.Status404NotFound;
                            return Task.CompletedTask;
                        }));
                }
                else
                {
                    foreach (var folder in shared) branch.UseStaticFiles(folder);
                }
                UseBundle(branch, files);
            });
        UseBundle(app, bundles[DefaultTitle]);
    }

    private static IFileProvider BundleFiles(WebApplication app, string directory)
    {
        if (directory == ".")
            return app.Environment.WebRootFileProvider;
        if (app.Environment.WebRootPath is not { } root)
            return new NullFileProvider();
        var bundle = Path.Combine(root, directory);
        if (!Directory.Exists(bundle))
            return new NullFileProvider();

        var provider = new PhysicalFileProvider(bundle);
        app.Lifetime.ApplicationStopped.Register(provider.Dispose);
        return provider;
    }

    private static void UseBundle(IApplicationBuilder app, StaticFileOptions files)
    {
        var index = files.FileProvider?.GetFileInfo("index.html");
        var document = index is { Exists: true, PhysicalPath: { } path } ? File.ReadAllText(path) : null;
        app.Use((context, next) =>
        {
            var request = context.Request;
            if (HttpMethods.IsGet(request.Method) || HttpMethods.IsHead(request.Method))
            {
                if (!request.Path.HasValue)
                {
                    context.Response.Redirect($"{request.PathBase}/{request.QueryString}");
                    return Task.CompletedTask;
                }
                if (request.Path == "/")
                    request.Path = "/index.html";
                if (request.Path == "/index.html" && document != null && request.Host.HasValue)
                {
                    // A crawler needs absolute card URLs before any JavaScript runs.
                    // PathBase already contains both BASE_URL and the selected title.
                    var scheme = request.Headers["X-Forwarded-Proto"] == "https" ? "https" : request.Scheme;
                    var entry = UriHelper.BuildAbsolute(scheme, request.Host, request.PathBase, "/");
                    if (!Uri.TryCreate(entry, UriKind.Absolute, out var uri))
                        return Results.BadRequest().ExecuteAsync(context);
                    // Loopback isn't shareable. Keep its frozen, portable file hashes intact.
                    if (!uri.IsLoopback)
                    {
                        var html = document.Replace("content=\"./", $"content=\"{HtmlEncoder.Default.Encode(entry)}");
                        var response = context.Response;
                        response.ContentType = "text/html; charset=utf-8";
                        response.ContentLength = Encoding.UTF8.GetByteCount(html);
                        response.Headers.CacheControl = "no-store";
                        return HttpMethods.IsHead(request.Method) ? Task.CompletedTask : response.WriteAsync(html);
                    }
                }
            }
            return next(context);
        });
        app.UseStaticFiles(files);
    }
}
