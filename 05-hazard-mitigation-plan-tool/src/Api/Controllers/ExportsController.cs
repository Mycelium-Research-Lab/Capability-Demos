using HazardRiskExplorer.Api.Auth;
using HazardRiskExplorer.Api.Data;
using HazardRiskExplorer.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace HazardRiskExplorer.Api.Controllers;

[ApiController]
[Route("api/exports")]
public sealed class ExportsController(
    HazardRiskDbContext db,
    ICsvExportService csvExport,
    IPdfExportService pdfExport,
    IWordExportService wordExport,
    IAuditService auditService,
    StatewideReportCache statewideReports) : ControllerBase
{
    [Authorize(Policy = Policies.ViewerOrAbove)]
    [HttpGet("counties.csv")]
    public async Task<IActionResult> ExportCountiesCsv(CancellationToken ct)
    {
        var counties = await db.Counties
            .AsNoTracking()
            .Include(c => c.Disasters)
            .ToListAsync(ct);

        var bytes = csvExport.ExportCountiesCsv(counties);

        await auditService.RecordAsync(
            User,
            "CsvExported",
            "CountyDataset",
            "NC-100",
            $"Exported 100-county risk summary CSV ({counties.Count} counties).",
            null,
            HttpContext.Connection.RemoteIpAddress?.ToString(),
            ct);

        return File(bytes, "text/csv; charset=utf-8", $"nc-hazard-risk-100-counties-{DateTime.UtcNow:yyyyMMdd}.csv");
    }

    [Authorize(Policy = Policies.ViewerOrAbove)]
    [HttpGet("counties/{fips}.csv")]
    public async Task<IActionResult> ExportCountyDetailCsv(string fips, CancellationToken ct)
    {
        var county = await db.Counties
            .AsNoTracking()
            .Include(c => c.Hazards)
            .Include(c => c.Disasters)
            .FirstOrDefaultAsync(c => c.Fips == fips, ct);

        if (county is null)
        {
            return NotFound();
        }

        var bytes = csvExport.ExportCountyDetailCsv(county);

        await auditService.RecordAsync(
            User,
            "CsvExported",
            "County",
            county.Fips,
            $"Exported {county.Name} County hazard & disaster history CSV.",
            null,
            HttpContext.Connection.RemoteIpAddress?.ToString(),
            ct);

        var slug = county.Name.ToLowerInvariant().Replace(' ', '-');
        return File(bytes, "text/csv; charset=utf-8", $"nc-{slug}-{county.Fips}-risk-profile.csv");
    }

    [Authorize(Policy = Policies.ViewerOrAbove)]
    [HttpGet("projects.csv")]
    public async Task<IActionResult> ExportProjectsCsv(CancellationToken ct)
    {
        var projects = await db.MitigationProjects
            .AsNoTracking()
            .Include(p => p.County)
            .ToListAsync(ct);

        var bytes = csvExport.ExportProjectsCsv(projects);

        await auditService.RecordAsync(
            User,
            "CsvExported",
            "MitigationProject",
            "ALL",
            $"Exported mitigation project tracker CSV ({projects.Count} projects).",
            null,
            HttpContext.Connection.RemoteIpAddress?.ToString(),
            ct);

        return File(bytes, "text/csv; charset=utf-8", $"nc-mitigation-projects-{DateTime.UtcNow:yyyyMMdd}.csv");
    }

    [Authorize(Policy = Policies.AnalystOrAbove)]
    [HttpGet("audit-logs.csv")]
    public async Task<IActionResult> ExportAuditLogsCsv(CancellationToken ct)
    {
        var logs = await db.AuditLogs
            .AsNoTracking()
            .OrderByDescending(a => a.TimestampUtc)
            .Take(1000)
            .ToListAsync(ct);

        var bytes = csvExport.ExportAuditLogsCsv(logs);

        await auditService.RecordAsync(
            User,
            "CsvExported",
            "AuditLog",
            "ALL",
            $"Exported audit log CSV ({logs.Count} entries).",
            null,
            HttpContext.Connection.RemoteIpAddress?.ToString(),
            ct);

        return File(bytes, "text/csv; charset=utf-8", $"nc-hazard-audit-log-{DateTime.UtcNow:yyyyMMdd}.csv");
    }

    [Authorize(Policy = Policies.ViewerOrAbove)]
    [HttpGet("statewide-report.pdf")]
    public async Task<IActionResult> ExportStatewidePdf(CancellationToken ct)
    {
        var requestedBy = User.GetDisplayName();
        var cacheKey = $"{User.GetEmail()}|{requestedBy}";
        var bytes = await statewideReports.GetOrCreateAsync(cacheKey, async token =>
        {
            var counties = await db.Counties.AsNoTracking().ToListAsync(token);
            var projects = await db.MitigationProjects.AsNoTracking().Include(p => p.County).ToListAsync(token);
            return pdfExport.GenerateStatewideReport(counties, projects, requestedBy);
        }, ct);

        await auditService.RecordAsync(
            User,
            "PdfExported",
            "StatewideReport",
            "NC-100",
            "Generated statewide 100-county FEMA Risk & Mitigation PDF report.",
            null,
            HttpContext.Connection.RemoteIpAddress?.ToString(),
            ct);

        return File(bytes, "application/pdf", $"nc-statewide-hazard-risk-report-{DateTime.UtcNow:yyyyMMdd}.pdf");
    }

    [Authorize(Policy = Policies.ViewerOrAbove)]
    [HttpGet("counties/{fips}/report.pdf")]
    public async Task<IActionResult> ExportCountyPdf(string fips, CancellationToken ct)
    {
        var county = await db.Counties
            .AsNoTracking()
            .Include(c => c.Hazards)
            .Include(c => c.Disasters)
            .Include(c => c.MitigationProjects)
            .FirstOrDefaultAsync(c => c.Fips == fips, ct);

        if (county is null)
        {
            return NotFound();
        }

        var bytes = pdfExport.GenerateCountyReport(county, User.GetDisplayName());

        await auditService.RecordAsync(
            User,
            "PdfExported",
            "CountyReport",
            county.Fips,
            $"Generated {county.Name} County Hazard & Disaster Profile PDF report.",
            null,
            HttpContext.Connection.RemoteIpAddress?.ToString(),
            ct);

        var slug = county.Name.ToLowerInvariant().Replace(' ', '-');
        return File(bytes, "application/pdf", $"nc-{slug}-{county.Fips}-risk-report.pdf");
    }

    [Authorize(Policy = Policies.ViewerOrAbove)]
    [HttpGet("counties/{fips}/plan.docx")]
    public async Task<IActionResult> ExportCountyPlanDocx(string fips, CancellationToken ct)
    {
        var plan = await db.CountyPlans
            .AsNoTracking()
            .Include(p => p.County!)
                .ThenInclude(c => c.Hazards)
            .Include(p => p.County!)
                .ThenInclude(c => c.Disasters)
            .Include(p => p.County!)
                .ThenInclude(c => c.MitigationProjects)
            .FirstOrDefaultAsync(p => p.CountyFips == fips, ct);

        if (plan?.County is null)
        {
            return NotFound();
        }

        var bytes = wordExport.GenerateCountyPlanDocx(plan.County, plan, User.GetDisplayName());

        await auditService.RecordAsync(
            User,
            "WordPlanExported",
            "CountyPlan",
            plan.County.Fips,
            $"Exported {plan.County.Name} County Hazard Mitigation Plan (.docx).",
            null,
            HttpContext.Connection.RemoteIpAddress?.ToString(),
            ct);

        var slug = plan.County.Name.ToLowerInvariant().Replace(' ', '-');
        return File(
            bytes,
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            $"nc-{slug}-{plan.County.Fips}-mitigation-plan.docx");
    }
}
