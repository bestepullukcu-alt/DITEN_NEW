using Asp.Versioning;
using Diten.Application;
using Diten.Persistence;
using Diten.WebUI.Services.EnterpriseStrategy;
using Diten.WebUI.Services.ManagementGovernance;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddControllersWithViews();

builder.Services.AddApplication();
builder.Services.AddPersistence();
builder.Services.AddScoped<IManagementGovernanceFrontendAdapter, MockManagementGovernanceFrontendAdapter>();
builder.Services.AddScoped<IEnterpriseStrategyFrontendAdapter, MockEnterpriseStrategyFrontendAdapter>();

builder.Services.AddApiVersioning(options =>
{
    options.DefaultApiVersion = new ApiVersion(1, 0);
    options.AssumeDefaultVersionWhenUnspecified = true;
    options.ReportApiVersions = true;
});

var app = builder.Build();

Directory.CreateDirectory(Path.Combine(app.Environment.ContentRootPath, "Data", "uploads"));

if (!app.Environment.IsDevelopment())
{
    app.UseExceptionHandler("/Home/Error");
    app.UseHsts();
}

if (!app.Environment.IsDevelopment())
{
    app.UseHttpsRedirection();
}

app.UseStaticFiles();
app.UseRouting();
app.UseAuthorization();

// Attribute-routed API controllers must be registered before the default MVC route.
app.MapControllers();
app.MapControllerRoute(
    name: "default",
    pattern: "{controller=Home}/{action=Index}/{id?}");

var seedTask = DbInitializer.SeedData(app.Services);
var completed = await Task.WhenAny(seedTask, Task.Delay(TimeSpan.FromSeconds(5)));
if (completed == seedTask)
{
    try
    {
        await seedTask;
    }
    catch (Exception ex)
    {
        app.Logger.LogWarning(ex, "Database seed skipped during startup.");
    }
}
else
{
    app.Logger.LogWarning("Database seed skipped due to startup timeout.");
}

app.Run();
