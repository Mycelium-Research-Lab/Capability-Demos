using System.Net;
using System.Net.Http.Json;
using System.Text;
using HazardRiskExplorer.Api.Dtos;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.Configuration;
using Xunit;

[assembly: CollectionBehavior(DisableTestParallelization = true)]

namespace HazardRiskExplorer.Api.Tests;

public sealed class HazardRiskApiTests : IClassFixture<HazardRiskWebFactory>
{
    private readonly HazardRiskWebFactory _factory;

    public HazardRiskApiTests(HazardRiskWebFactory factory)
    {
        _factory = factory;
    }

    private HttpClient CreateClientAs(string? email)
    {
        var client = _factory.CreateClient();
        if (!string.IsNullOrEmpty(email))
        {
            client.DefaultRequestHeaders.Add("X-Dev-User-Email", email);
        }
        return client;
    }

    [Fact]
    public async Task Unauthenticated_Counties_Returns_401()
    {
        using var client = CreateClientAs(null);
        var resp = await client.GetAsync("/api/counties");
        Assert.Equal(HttpStatusCode.Unauthorized, resp.StatusCode);
    }

    [Fact]
    public async Task Viewer_Can_List_All_100_Counties_And_View_Detail()
    {
        using var client = CreateClientAs("viewer@ncem.gov");

        var counties = await client.GetFromJsonAsync<List<CountySummaryDto>>("/api/counties");
        Assert.NotNull(counties);
        Assert.Equal(100, counties.Count);

        var newHanover = await client.GetFromJsonAsync<CountyDetailDto>("/api/counties/37129");
        Assert.NotNull(newHanover);
        Assert.Equal("New Hanover", newHanover.Name);
        Assert.Equal(10, newHanover.Hazards.Count);
        Assert.NotEmpty(newHanover.Disasters);
    }

    [Fact]
    public async Task Rbac_Enforces_Viewer_Analyst_Admin_Boundaries()
    {
        var createPayload = new CreateMitigationProjectRequest(
            "37183",
            "Test Wake County Culvert Upgrade",
            "Replace undersized culvert in flood-prone watershed.",
            "Riverine Flooding",
            "BRIC",
            "Proposed",
            1250000m,
            937500m,
            2.4m,
            10,
            "Wake County Emergency Management",
            DateTime.UtcNow.AddYears(1));

        // Viewer cannot create project or read audit logs or admin users
        using var viewer = CreateClientAs("viewer@ncem.gov");
        var viewerCreate = await viewer.PostAsJsonAsync("/api/mitigation-projects", createPayload);
        Assert.Equal(HttpStatusCode.Forbidden, viewerCreate.StatusCode);

        var viewerAudit = await viewer.GetAsync("/api/audit-logs");
        Assert.Equal(HttpStatusCode.Forbidden, viewerAudit.StatusCode);

        var viewerAdmin = await viewer.GetAsync("/api/admin/users");
        Assert.Equal(HttpStatusCode.Forbidden, viewerAdmin.StatusCode);

        // Analyst CAN create and update project, and read audit logs, but CANNOT delete or access admin
        using var analyst = CreateClientAs("analyst@ncem.gov");
        var analystCreate = await analyst.PostAsJsonAsync("/api/mitigation-projects", createPayload);
        Assert.Equal(HttpStatusCode.Created, analystCreate.StatusCode);
        var created = await analystCreate.Content.ReadFromJsonAsync<MitigationProjectDto>();
        Assert.NotNull(created);

        var analystDelete = await analyst.DeleteAsync($"/api/mitigation-projects/{created.Id}");
        Assert.Equal(HttpStatusCode.Forbidden, analystDelete.StatusCode);

        var analystAdmin = await analyst.GetAsync("/api/admin/users");
        Assert.Equal(HttpStatusCode.Forbidden, analystAdmin.StatusCode);

        var analystAudit = await analyst.GetFromJsonAsync<List<AuditLogDto>>("/api/audit-logs");
        Assert.NotNull(analystAudit);
        Assert.Contains(analystAudit, a => a.Action == "MitigationProjectCreated" && a.EntityId == created.ProjectCode);

        // Admin CAN delete project and read admin users
        using var admin = CreateClientAs("admin@ncem.gov");
        var adminUsers = await admin.GetFromJsonAsync<List<UserRoleDto>>("/api/admin/users");
        Assert.NotNull(adminUsers);
        Assert.True(adminUsers.Count >= 3);

        var adminDelete = await admin.DeleteAsync($"/api/mitigation-projects/{created.Id}");
        Assert.Equal(HttpStatusCode.NoContent, adminDelete.StatusCode);
    }

    [Fact]
    public async Task Exports_Produce_Valid_Csv_And_Pdf_And_Record_Audit()
    {
        using var viewer = CreateClientAs("viewer@ncem.gov");

        var csvResp = await viewer.GetAsync("/api/exports/counties.csv");
        Assert.Equal(HttpStatusCode.OK, csvResp.StatusCode);
        Assert.Equal("text/csv", csvResp.Content.Headers.ContentType?.MediaType);
        var csvText = await csvResp.Content.ReadAsStringAsync();
        Assert.Contains("Alamance", csvText);
        Assert.Contains("Yancey", csvText);

        var pdfResp = await viewer.GetAsync("/api/exports/counties/37129/report.pdf");
        Assert.Equal(HttpStatusCode.OK, pdfResp.StatusCode);
        Assert.Equal("application/pdf", pdfResp.Content.Headers.ContentType?.MediaType);
        var pdfBytes = await pdfResp.Content.ReadAsByteArrayAsync();
        Assert.True(pdfBytes.Length > 1000);
        Assert.Equal("%PDF-", System.Text.Encoding.ASCII.GetString(pdfBytes, 0, 5));
    }

    [Fact]
    public async Task County_List_Projects_Hazard_Scores_Without_Loading_Details()
    {
        using var client = CreateClientAs("viewer@ncem.gov");

        var composite = await client.GetFromJsonAsync<List<CountySummaryDto>>("/api/counties");
        Assert.NotNull(composite);
        Assert.Equal(100, composite.Count);
        Assert.All(composite, county => Assert.Null(county.SelectedHazardScore));
        Assert.Contains(composite, county => county.DisasterCount > 0);

        var flooding = await client.GetFromJsonAsync<List<CountySummaryDto>>("/api/counties?hazard=Riverine%20Flooding");
        Assert.NotNull(flooding);
        Assert.Equal(100, flooding.Count);
        Assert.All(flooding, county => Assert.NotNull(county.SelectedHazardScore));
    }

    [Fact]
    public async Task Invalid_Fips_Is_Rejected()
    {
        using var viewer = CreateClientAs("viewer@ncem.gov");
        Assert.Equal(HttpStatusCode.NotFound, (await viewer.GetAsync("/api/counties/99999")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await viewer.GetAsync("/api/counties/ABCDE")).StatusCode);

        using var analyst = CreateClientAs("analyst@ncem.gov");
        var unknown = await analyst.PostAsJsonAsync("/api/mitigation-projects", SampleProject("00000", "Unknown county project"));
        Assert.Equal(HttpStatusCode.BadRequest, unknown.StatusCode);

        var shortFips = await analyst.PostAsJsonAsync("/api/mitigation-projects", SampleProject("12", "Short FIPS project"));
        Assert.Equal(HttpStatusCode.BadRequest, shortFips.StatusCode);

        var longFips = await analyst.PostAsJsonAsync("/api/mitigation-projects", SampleProject("371830", "Long FIPS project"));
        Assert.Equal(HttpStatusCode.BadRequest, longFips.StatusCode);
    }

    [Fact]
    public async Task Oversized_And_Overlong_Project_Payloads_Are_Rejected()
    {
        using var analyst = CreateClientAs("analyst@ncem.gov");
        var tooLong = SampleProject("37183", new string('A', 181));
        var lengthResp = await analyst.PostAsJsonAsync("/api/mitigation-projects", tooLong);
        Assert.Equal(HttpStatusCode.BadRequest, lengthResp.StatusCode);

        var huge = new StringContent(new string('x', 70_000), Encoding.UTF8, "application/json");
        var sizeResp = await analyst.PostAsync("/api/mitigation-projects", huge);
        Assert.Equal(HttpStatusCode.RequestEntityTooLarge, sizeResp.StatusCode);
    }

    [Fact]
    public async Task Csv_Export_Neutralizes_Formula_Prefixes()
    {
        using var analyst = CreateClientAs("analyst@ncem.gov");
        foreach (var title in new[] { "=1+1", "+1", "-1", "@SUM" })
        {
            var created = await analyst.PostAsJsonAsync("/api/mitigation-projects", SampleProject("37183", title));
            Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        }

        var csvResp = await analyst.GetAsync("/api/exports/projects.csv");
        Assert.Equal(HttpStatusCode.OK, csvResp.StatusCode);
        var csv = await csvResp.Content.ReadAsStringAsync();
        Assert.Contains("'=1+1", csv);
        Assert.Contains("'+1", csv);
        Assert.Contains("'-1", csv);
        Assert.Contains("'@SUM", csv);
    }

    [Fact]
    public async Task Inactive_User_Is_Rejected()
    {
        using var admin = CreateClientAs("admin@ncem.gov");
        var upsert = await admin.PutAsJsonAsync("/api/admin/users", new UpsertUserRoleRequest(
            "inactive@ncem.gov",
            "Inactive Analyst",
            "Analyst",
            "North Carolina Emergency Management",
            false));
        Assert.Equal(HttpStatusCode.OK, upsert.StatusCode);

        using var inactive = CreateClientAs("inactive@ncem.gov");
        var counties = await inactive.GetAsync("/api/counties");
        Assert.Equal(HttpStatusCode.Unauthorized, counties.StatusCode);
    }

    [Fact]
    public async Task Parallel_Project_Creates_Receive_Unique_Codes()
    {
        using var analyst = CreateClientAs("analyst@ncem.gov");
        var tasks = Enumerable.Range(0, 12).Select(i =>
            analyst.PostAsJsonAsync("/api/mitigation-projects", SampleProject("37183", $"Parallel culvert {i} {Guid.NewGuid():N}")));

        var responses = await Task.WhenAll(tasks);
        Assert.All(responses, response => Assert.Equal(HttpStatusCode.Created, response.StatusCode));

        var codes = new List<string>();
        foreach (var response in responses)
        {
            var created = await response.Content.ReadFromJsonAsync<MitigationProjectDto>();
            Assert.NotNull(created);
            codes.Add(created.ProjectCode);
        }

        Assert.Equal(codes.Count, codes.Distinct(StringComparer.Ordinal).Count());
    }

    [Fact]
    public async Task Analytics_And_Compare_Endpoints_Return_Regional_And_County_Comparisons()
    {
        using var viewer = CreateClientAs("viewer@ncem.gov");

        var analytics = await viewer.GetFromJsonAsync<StatewideAnalyticsDto>("/api/counties/analytics");
        Assert.NotNull(analytics);
        Assert.Equal(3, analytics.Regions.Count);
        Assert.Equal(10, analytics.TopRiskCounties.Count);
        Assert.NotEmpty(analytics.DisastersByYear);
        Assert.NotEmpty(analytics.TopIncidentTypes);
        Assert.NotEmpty(analytics.MitigationByProgram);

        var compared = await viewer.GetFromJsonAsync<List<CountyDetailDto>>("/api/counties/compare?fips=37021,37055,37183");
        Assert.NotNull(compared);
        Assert.Equal(3, compared.Count);
        Assert.Equal(["37021", "37055", "37183"], compared.Select(c => c.Fips).ToArray());
    }

    [Fact]
    public async Task Statewide_Pdf_Cache_Invalidates_When_Mitigation_Project_Changes()
    {
        using var analyst = CreateClientAs("analyst@ncem.gov");
        using var admin = CreateClientAs("admin@ncem.gov");

        var pdfBefore = await analyst.GetByteArrayAsync("/api/exports/statewide-report.pdf");
        Assert.Equal("%PDF-", Encoding.ASCII.GetString(pdfBefore, 0, 5));

        var uniqueTitle = $"Cache Invalidation Floodgate {Guid.NewGuid():N}";
        var createResp = await analyst.PostAsJsonAsync("/api/mitigation-projects", SampleProject("37183", uniqueTitle));
        Assert.Equal(HttpStatusCode.Created, createResp.StatusCode);
        var created = await createResp.Content.ReadFromJsonAsync<MitigationProjectDto>();
        Assert.NotNull(created);

        var pdfAfter = await analyst.GetByteArrayAsync("/api/exports/statewide-report.pdf");
        Assert.False(pdfBefore.SequenceEqual(pdfAfter));

        var deleteResp = await admin.DeleteAsync($"/api/mitigation-projects/{created.Id}");
        Assert.Equal(HttpStatusCode.NoContent, deleteResp.StatusCode);
    }

    [Fact]
    public async Task County_Plan_Workflow_Updates_And_Exports_Valid_Docx()
    {
        using var viewer = CreateClientAs("viewer@ncem.gov");
        using var analyst = CreateClientAs("analyst@ncem.gov");

        var plans = await viewer.GetFromJsonAsync<List<CountyPlanSummaryDto>>("/api/county-plans");
        Assert.NotNull(plans);
        Assert.Equal(100, plans.Count);

        var detail = await viewer.GetFromJsonAsync<CountyPlanDetailDto>("/api/county-plans/37183");
        Assert.NotNull(detail);
        Assert.Equal("Wake", detail.CountyName);
        Assert.Equal(10, detail.HazardSections.Count);

        var viewerPut = await viewer.PutAsJsonAsync("/api/county-plans/37183", new UpdateCountyPlanRequest(
            detail.PlanTitle,
            "Approved",
            detail.AdoptionDateUtc,
            detail.ExpirationDateUtc,
            detail.PlanCoordinator,
            detail.ExecutiveSummary));
        Assert.Equal(HttpStatusCode.Forbidden, viewerPut.StatusCode);

        var analystPut = await analyst.PutAsJsonAsync("/api/county-plans/37183", new UpdateCountyPlanRequest(
            "Wake County Multi-Hazard Mitigation Plan 2026",
            "Under Review",
            new DateTime(2026, 1, 15, 0, 0, 0, DateTimeKind.Utc),
            new DateTime(2031, 1, 15, 0, 0, 0, DateTimeKind.Utc),
            "Wake County Emergency Management Planning Office",
            "Updated 5-year DMA 2000 hazard mitigation plan prioritizing riverine flood and severe storm resilience."));
        Assert.Equal(HttpStatusCode.OK, analystPut.StatusCode);
        var updated = await analystPut.Content.ReadFromJsonAsync<CountyPlanDetailDto>();
        Assert.NotNull(updated);
        Assert.Equal("Under Review", updated.Status);

        var docxResp = await viewer.GetAsync("/api/exports/counties/37183/plan.docx");
        Assert.Equal(HttpStatusCode.OK, docxResp.StatusCode);
        Assert.Equal("application/vnd.openxmlformats-officedocument.wordprocessingml.document", docxResp.Content.Headers.ContentType?.MediaType);
        var docxBytes = await docxResp.Content.ReadAsByteArrayAsync();
        Assert.True(docxBytes.Length > 1000);
        Assert.Equal("PK", Encoding.ASCII.GetString(docxBytes, 0, 2));

        using var ms = new MemoryStream(docxBytes);
        using var zip = new System.IO.Compression.ZipArchive(ms, System.IO.Compression.ZipArchiveMode.Read);
        var docEntry = zip.GetEntry("word/document.xml");
        Assert.NotNull(docEntry);
        using var reader = new StreamReader(docEntry.Open());
        var docXml = await reader.ReadToEndAsync();
        Assert.Contains("Wake County Hazard Mitigation Plan", docXml);
        Assert.Contains("Under Review", docXml);
    }

    private static CreateMitigationProjectRequest SampleProject(string fips, string title) => new(
        fips,
        title,
        "Replace undersized culvert in a flood-prone watershed.",
        "Riverine Flooding",
        "HMGP",
        "Proposed",
        1250000m,
        937500m,
        2.4m,
        10,
        "Wake County Emergency Management",
        DateTime.UtcNow.AddYears(1));
}

public sealed class ProductionDevBypassTests : IClassFixture<ProductionWebFactory>
{
    private readonly ProductionWebFactory _factory;

    public ProductionDevBypassTests(ProductionWebFactory factory)
    {
        _factory = factory;
    }

    [Fact]
    public async Task Dev_Bypass_Is_Rejected_When_Environment_Is_Production()
    {
        using var client = _factory.CreateClient();
        client.DefaultRequestHeaders.Add("X-Dev-User-Email", "admin@ncem.gov");

        var counties = await client.GetAsync("/api/counties");
        Assert.Equal(HttpStatusCode.Unauthorized, counties.StatusCode);

        var personas = await client.GetAsync("/api/auth/dev-personas");
        Assert.Equal(HttpStatusCode.NotFound, personas.StatusCode);
    }
}

public sealed class HazardRiskWebFactory : WebApplicationFactory<Program>
{
    private readonly string _dbPath = Path.Combine(Path.GetTempPath(), $"hre-test-{Guid.NewGuid():N}.db");

    public HazardRiskWebFactory()
    {
        TestHostEnvironment.Apply("Development", _dbPath, enableDevBypass: true);
    }

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Development");
        builder.ConfigureAppConfiguration((_, config) =>
        {
            config.AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Database:Provider"] = "Sqlite",
                ["ConnectionStrings:DefaultConnection"] = $"Data Source={_dbPath}",
                ["Auth:EnableDevBypass"] = "true",
                ["AzureAd:TenantId"] = "YOUR_TENANT_ID",
                ["AzureAd:ClientId"] = "YOUR_API_CLIENT_ID"
            });
        });
    }

    protected override void Dispose(bool disposing)
    {
        base.Dispose(disposing);
        TestHostEnvironment.Clear();
        if (disposing && File.Exists(_dbPath))
        {
            try { File.Delete(_dbPath); } catch { /* ignore */ }
        }
    }
}

public sealed class ProductionWebFactory : WebApplicationFactory<Program>
{
    private readonly string _dbPath = Path.Combine(Path.GetTempPath(), $"hre-prod-{Guid.NewGuid():N}.db");

    public ProductionWebFactory()
    {
        TestHostEnvironment.Apply("Production", _dbPath, enableDevBypass: true);
    }

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Production");
        builder.ConfigureAppConfiguration((_, config) =>
        {
            config.AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Database:Provider"] = "Sqlite",
                ["ConnectionStrings:DefaultConnection"] = $"Data Source={_dbPath}",
                ["Auth:EnableDevBypass"] = "true",
                ["AzureAd:TenantId"] = "YOUR_TENANT_ID",
                ["AzureAd:ClientId"] = "YOUR_API_CLIENT_ID"
            });
        });
    }

    protected override void Dispose(bool disposing)
    {
        base.Dispose(disposing);
        TestHostEnvironment.Clear();
        if (disposing && File.Exists(_dbPath))
        {
            try { File.Delete(_dbPath); } catch { /* ignore */ }
        }
    }
}

static class TestHostEnvironment
{
    public static void Apply(string environment, string dbPath, bool enableDevBypass)
    {
        Environment.SetEnvironmentVariable("ASPNETCORE_ENVIRONMENT", environment);
        Environment.SetEnvironmentVariable("Database__Provider", "Sqlite");
        Environment.SetEnvironmentVariable("ConnectionStrings__DefaultConnection", $"Data Source={dbPath}");
        Environment.SetEnvironmentVariable("Auth__EnableDevBypass", enableDevBypass ? "true" : "false");
        Environment.SetEnvironmentVariable("AzureAd__TenantId", "YOUR_TENANT_ID");
        Environment.SetEnvironmentVariable("AzureAd__ClientId", "YOUR_API_CLIENT_ID");
    }

    public static void Clear()
    {
        Environment.SetEnvironmentVariable("ASPNETCORE_ENVIRONMENT", null);
        Environment.SetEnvironmentVariable("Database__Provider", null);
        Environment.SetEnvironmentVariable("ConnectionStrings__DefaultConnection", null);
        Environment.SetEnvironmentVariable("Auth__EnableDevBypass", null);
        Environment.SetEnvironmentVariable("AzureAd__TenantId", null);
        Environment.SetEnvironmentVariable("AzureAd__ClientId", null);
    }
}
