using Microsoft.AspNetCore.ResponseCompression;

const string defaultRoot = "wwwroot";
var builder = WebApplication.CreateBuilder(new WebApplicationOptions
{
    Args = args,
    WebRootPath = Environment.GetEnvironmentVariable("LOCK_NINE_WEBROOT") ?? defaultRoot,
});
var rawBase = Environment.GetEnvironmentVariable("BASE_URL") ?? "/";
var prefix = rawBase.TrimEnd('/');
if (!rawBase.StartsWith('/') || rawBase.StartsWith("//") || rawBase.Contains('\\') || rawBase.Contains("..")
    || rawBase.Any(c => !char.IsAsciiLetterOrDigit(c) && c is not ('/' or '-' or '_' or '.')))
    throw new InvalidOperationException($"BASE_URL must be an absolute request path: '{rawBase}'.");
builder.Services.AddResponseCompression(options =>
{
    options.MimeTypes = ResponseCompressionDefaults.MimeTypes.Concat(["application/wasm", "text/javascript"]);
});
var app = builder.Build();

if (prefix.Length > 0)
{
    app.Use(async (context, next) =>
    {
        if (!context.Request.Path.StartsWithSegments(prefix))
        {
            context.Response.StatusCode = StatusCodes.Status404NotFound;
            return;
        }
        if (context.Request.Path == prefix)
        {
            context.Response.Redirect(prefix + "/" + context.Request.QueryString);
            return;
        }
        await next();
    });
    app.UsePathBase(prefix);
}

app.UseResponseCompression();
app.UseRouting();
var titles = TitleMounts.Load();
app.MapGet("/healthz", () => Results.Json(new { game = titles.DefaultTitle, status = "ok" }));
titles.Mount(app);
app.Run();
