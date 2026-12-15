using System.Security.Claims;
using HazardRiskExplorer.Api.Auth;
using HazardRiskExplorer.Api.Data;
using HazardRiskExplorer.Api.Models;
using HazardRiskExplorer.Api.Services;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Microsoft.Identity.Web;
using Microsoft.IdentityModel.Tokens;
using QuestPDF.Infrastructure;

QuestPDF.Settings.License = LicenseType.Community;

var builder = WebApplication.CreateBuilder(args);

var dbProvider = builder.Configuration["Database:Provider"] ?? "SqlServer";
var connectionString = builder.Configuration.GetConnectionString("DefaultConnection")
    ?? "Server=localhost,1433;Database=HazardRiskExplorer;User Id=sa;Password=HazardRisk2022!StrongPwd;TrustServerCertificate=True;Encrypt=True;";

builder.Services.AddDbContext<HazardRiskDbContext>(options =>
{
    if (dbProvider.Equals("Sqlite", StringComparison.OrdinalIgnoreCase))
    {
        options.UseSqlite(connectionString);
    }
    else
    {
        options.UseSqlServer(connectionString, sql => sql.EnableRetryOnFailure(5));
    }
});

var azureTenantId = builder.Configuration["AzureAd:TenantId"];
var azureClientId = builder.Configuration["AzureAd:ClientId"];
var entraConfigured =
    !string.IsNullOrWhiteSpace(azureTenantId) &&
    !azureTenantId.StartsWith("YOUR_", StringComparison.OrdinalIgnoreCase) &&
    !string.IsNullOrWhiteSpace(azureClientId) &&
    !azureClientId.StartsWith("YOUR_", StringComparison.OrdinalIgnoreCase);

var devBypassAllowed =
    builder.Environment.IsDevelopment() &&
    builder.Configuration.GetValue<bool>("Auth:EnableDevBypass");

if (entraConfigured)
{
    builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
        .AddMicrosoftIdentityWebApi(options =>
        {
            builder.Configuration.Bind("AzureAd", options);
            options.Events = new JwtBearerEvents
            {
                OnTokenValidated = async ctx =>
                {
                    var principal = ctx.Principal;
                    if (principal is null) return;

                    var email = (principal.FindFirstValue("preferred_username")
                        ?? principal.FindFirstValue(ClaimTypes.Email)
                        ?? principal.FindFirstValue("upn"))?.Trim().ToLowerInvariant();

                    if (string.IsNullOrWhiteSpace(email)) return;

                    var db = ctx.HttpContext.RequestServices.GetRequiredService<HazardRiskDbContext>();
                    var assignment = await db.UserRoleAssignments
                        .FirstOrDefaultAsync(u => u.Email.ToLower() == email);

                    if (assignment is null)
                    {
                        assignment = new UserRoleAssignment
                        {
                            Email = email,
                            DisplayName = principal.FindFirstValue("name") ?? email,
                            EntraObjectId = principal.FindFirstValue("oid"),
                            Role = Roles.Viewer,
                            Department = "Microsoft Entra ID User",
                            IsActive = true
                        };
                        db.UserRoleAssignments.Add(assignment);
                        await db.SaveChangesAsync();
                    }

                    if (!assignment.IsActive)
                    {
                        ctx.Fail("Account is deactivated.");
                        return;
                    }

                    if (principal.Identity is ClaimsIdentity identity)
                    {
                        identity.AddClaim(new Claim(ClaimTypes.Role, assignment.Role));
                        identity.AddClaim(new Claim(ClaimTypes.Email, assignment.Email));
                        identity.AddClaim(new Claim("department", assignment.Department));
                        identity.AddClaim(new Claim("auth_mode", "MicrosoftEntraId"));
                    }
                }
            };
        }, options => builder.Configuration.Bind("AzureAd", options));
}
else if (devBypassAllowed)
{
    builder.Services.AddAuthentication(DevPersonaAuthHandler.SchemeName)
        .AddScheme<AuthenticationSchemeOptions, DevPersonaAuthHandler>(
            DevPersonaAuthHandler.SchemeName, _ => { });
}
else
{
    // Fail closed if neither Entra ID nor Development bypass is configured.
    // A local signing key rejects every bearer token without calling Entra metadata.
    builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
        .AddJwtBearer(options =>
        {
            options.TokenValidationParameters = new TokenValidationParameters
            {
                ValidateIssuer = true,
                ValidateAudience = true,
                ValidateLifetime = true,
                ValidateIssuerSigningKey = true,
                ValidIssuer = "unconfigured",
                ValidAudience = "unconfigured",
                IssuerSigningKey = new SymmetricSecurityKey(new byte[32])
            };
        });
}

builder.Services.AddAuthorizationBuilder()
    .AddPolicy(Policies.ViewerOrAbove, p => p.RequireRole(Roles.Viewer, Roles.Analyst, Roles.Admin))
    .AddPolicy(Policies.AnalystOrAbove, p => p.RequireRole(Roles.Analyst, Roles.Admin))
    .AddPolicy(Policies.AdminOnly, p => p.RequireRole(Roles.Admin));

var allowedOrigins = builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>()
    ?? ["http://localhost:5173", "http://127.0.0.1:5173"];

builder.Services.AddCors(options =>
{
    options.AddDefaultPolicy(policy =>
        policy.WithOrigins(allowedOrigins)
            .AllowAnyHeader()
            .AllowAnyMethod()
            .WithExposedHeaders("Content-Disposition"));
});

builder.Services.AddScoped<IAuditService, AuditService>();
builder.Services.AddScoped<ICsvExportService, CsvExportService>();
builder.Services.AddSingleton<IPdfExportService, PdfExportService>();
builder.Services.AddSingleton<IWordExportService, WordExportService>();
builder.Services.AddSingleton<StatewideReportCache>();

builder.Services.AddControllers();
builder.Services.AddOpenApi();

var app = builder.Build();

using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<HazardRiskDbContext>();
    var logger = scope.ServiceProvider.GetRequiredService<ILoggerFactory>().CreateLogger("DbInitializer");
    await DbInitializer.InitializeAsync(db, logger, app.Environment.ContentRootPath);
}

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}

app.UseCors();
app.UseAuthentication();
app.UseAuthorization();

app.MapGet("/api/health", () => Results.Ok(new
{
    status = "healthy",
    service = "HazardRiskExplorer.Api",
    dotnet = Environment.Version.ToString(),
    databaseProvider = dbProvider,
    entraConfigured,
    devBypassEnabled = devBypassAllowed,
    utc = DateTime.UtcNow
}));

app.MapControllers();

app.Run();

public partial class Program;
