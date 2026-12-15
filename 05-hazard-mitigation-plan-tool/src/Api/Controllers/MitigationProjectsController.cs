using HazardRiskExplorer.Api.Auth;
using HazardRiskExplorer.Api.Data;
using HazardRiskExplorer.Api.Dtos;
using HazardRiskExplorer.Api.Models;
using HazardRiskExplorer.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http.Features;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;
using Microsoft.EntityFrameworkCore;

namespace HazardRiskExplorer.Api.Controllers;

[ApiController]
[Route("api/mitigation-projects")]
public sealed class MitigationProjectsController(
    HazardRiskDbContext db,
    IAuditService auditService,
    StatewideReportCache reportCache) : ControllerBase
{
    private static readonly HashSet<string> ValidStatuses =
    [
        "Proposed", "Under Review", "Approved", "In Progress", "Completed", "On Hold"
    ];

    private static readonly SemaphoreSlim ProjectCodeLock = new(1, 1);

    [Authorize(Policy = Policies.ViewerOrAbove)]
    [HttpGet]
    public async Task<ActionResult<IEnumerable<MitigationProjectDto>>> GetProjects(
        [FromQuery] string? countyFips,
        [FromQuery] string? status,
        [FromQuery] string? program,
        [FromQuery] string? search,
        CancellationToken ct)
    {
        var query = db.MitigationProjects
            .AsNoTracking()
            .Include(p => p.County)
            .AsQueryable();

        if (!string.IsNullOrWhiteSpace(countyFips))
        {
            query = query.Where(p => p.CountyFips == countyFips);
        }

        if (!string.IsNullOrWhiteSpace(status) && !status.Equals("All", StringComparison.OrdinalIgnoreCase))
        {
            query = query.Where(p => p.Status == status);
        }

        if (!string.IsNullOrWhiteSpace(program) && !program.Equals("All", StringComparison.OrdinalIgnoreCase))
        {
            query = query.Where(p => p.FundingProgram == program);
        }

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLowerInvariant();
            query = query.Where(p =>
                p.Title.ToLower().Contains(term) ||
                p.ProjectCode.ToLower().Contains(term) ||
                p.LeadAgency.ToLower().Contains(term) ||
                (p.County != null && p.County.Name.ToLower().Contains(term)));
        }

        var items = await query
            .OrderByDescending(p => p.UpdatedAtUtc)
            .Select(p => ToDto(p, p.County != null ? p.County.Name : p.CountyFips))
            .ToListAsync(ct);

        return Ok(items);
    }

    [Authorize(Policy = Policies.AnalystOrAbove)]
    [HttpPost]
    [LimitRequestBody(65_536)]
    public async Task<ActionResult<MitigationProjectDto>> CreateProject(
        [FromBody] CreateMitigationProjectRequest request,
        CancellationToken ct)
    {
        if (!ValidStatuses.Contains(request.Status))
        {
            return BadRequest(new { message = $"Invalid status '{request.Status}'." });
        }

        var county = await db.Counties.FirstOrDefaultAsync(c => c.Fips == request.CountyFips, ct);
        if (county is null)
        {
            return BadRequest(new { message = $"Unknown NC county FIPS '{request.CountyFips}'." });
        }

        var project = new MitigationProject
        {
            CountyFips = request.CountyFips,
            Title = request.Title.Trim(),
            Description = request.Description.Trim(),
            HazardType = request.HazardType.Trim(),
            FundingProgram = request.FundingProgram.Trim(),
            Status = request.Status,
            EstimatedCostUsd = request.EstimatedCostUsd,
            FederalShareUsd = Math.Min(request.FederalShareUsd, request.EstimatedCostUsd),
            BenefitCostRatio = request.BenefitCostRatio,
            PercentComplete = request.Status == "Completed" ? 100 : request.PercentComplete,
            LeadAgency = request.LeadAgency.Trim(),
            TargetCompletionDateUtc = request.TargetCompletionDateUtc,
            CreatedByEmail = User.GetEmail(),
            CreatedAtUtc = DateTime.UtcNow,
            UpdatedAtUtc = DateTime.UtcNow
        };

        await ProjectCodeLock.WaitAsync(ct);
        var saved = false;
        try
        {
            const int maxAttempts = 8;
            for (var attempt = 1; attempt <= maxAttempts; attempt++)
            {
                project.ProjectCode = await NextProjectCodeAsync(project.FundingProgram, ct);
                db.MitigationProjects.Add(project);
                try
                {
                    await db.SaveChangesAsync(ct);
                    saved = true;
                    break;
                }
                catch (DbUpdateException ex) when (IsUniqueProjectCodeConflict(ex))
                {
                    db.Entry(project).State = EntityState.Detached;
                    project.Id = Guid.NewGuid();
                }
            }
        }
        finally
        {
            ProjectCodeLock.Release();
        }

        if (!saved)
        {
            return Conflict(new { message = "Could not allocate a unique mitigation project code. Retry the request." });
        }

        reportCache.Invalidate();

        await auditService.RecordAsync(
            User,
            "MitigationProjectCreated",
            "MitigationProject",
            project.ProjectCode,
            $"Created mitigation project '{project.Title}' in {county.Name} County ({project.FundingProgram}, ${project.EstimatedCostUsd:N0}).",
            new { project.Id, project.ProjectCode, project.CountyFips, project.Status, project.EstimatedCostUsd },
            HttpContext.Connection.RemoteIpAddress?.ToString(),
            ct);

        return CreatedAtAction(nameof(GetProjects), new { id = project.Id }, ToDto(project, county.Name));
    }

    [Authorize(Policy = Policies.AnalystOrAbove)]
    [HttpPut("{id:guid}")]
    [LimitRequestBody(65_536)]
    public async Task<ActionResult<MitigationProjectDto>> UpdateProject(
        Guid id,
        [FromBody] UpdateMitigationProjectRequest request,
        CancellationToken ct)
    {
        if (!ValidStatuses.Contains(request.Status))
        {
            return BadRequest(new { message = $"Invalid status '{request.Status}'." });
        }

        var project = await db.MitigationProjects
            .Include(p => p.County)
            .FirstOrDefaultAsync(p => p.Id == id, ct);

        if (project is null)
        {
            return NotFound(new { message = "Mitigation project not found." });
        }

        var previousStatus = project.Status;
        var previousPercent = project.PercentComplete;

        project.Title = request.Title.Trim();
        project.Description = request.Description.Trim();
        project.HazardType = request.HazardType.Trim();
        project.FundingProgram = request.FundingProgram.Trim();
        project.Status = request.Status;
        project.EstimatedCostUsd = request.EstimatedCostUsd;
        project.FederalShareUsd = Math.Min(request.FederalShareUsd, request.EstimatedCostUsd);
        project.BenefitCostRatio = request.BenefitCostRatio;
        project.PercentComplete = request.Status == "Completed" ? 100 : request.PercentComplete;
        project.LeadAgency = request.LeadAgency.Trim();
        project.TargetCompletionDateUtc = request.TargetCompletionDateUtc;
        project.UpdatedAtUtc = DateTime.UtcNow;

        await db.SaveChangesAsync(ct);
        reportCache.Invalidate();

        await auditService.RecordAsync(
            User,
            "MitigationProjectUpdated",
            "MitigationProject",
            project.ProjectCode,
            $"Updated '{project.ProjectCode}' ({previousStatus} {previousPercent}% -> {project.Status} {project.PercentComplete}%).",
            new { previousStatus, previousPercent, project.Status, project.PercentComplete, project.EstimatedCostUsd },
            HttpContext.Connection.RemoteIpAddress?.ToString(),
            ct);

        return Ok(ToDto(project, project.County?.Name ?? project.CountyFips));
    }

    [Authorize(Policy = Policies.AdminOnly)]
    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> DeleteProject(Guid id, CancellationToken ct)
    {
        var project = await db.MitigationProjects
            .Include(p => p.County)
            .FirstOrDefaultAsync(p => p.Id == id, ct);

        if (project is null)
        {
            return NotFound(new { message = "Mitigation project not found." });
        }

        var code = project.ProjectCode;
        var title = project.Title;
        var countyName = project.County?.Name ?? project.CountyFips;

        db.MitigationProjects.Remove(project);
        await db.SaveChangesAsync(ct);
        reportCache.Invalidate();

        await auditService.RecordAsync(
            User,
            "MitigationProjectDeleted",
            "MitigationProject",
            code,
            $"Deleted mitigation project '{title}' ({code}) in {countyName} County.",
            new { id, code, title },
            HttpContext.Connection.RemoteIpAddress?.ToString(),
            ct);

        return NoContent();
    }

    private async Task<string> NextProjectCodeAsync(string fundingProgram, CancellationToken ct)
    {
        var programSlug = new string(fundingProgram.Where(char.IsLetterOrDigit).ToArray()).ToUpperInvariant();
        if (string.IsNullOrEmpty(programSlug)) programSlug = "MIT";

        var prefix = $"NC-{programSlug}-{DateTime.UtcNow.Year}-";
        var existing = await db.MitigationProjects
            .AsNoTracking()
            .Where(p => p.ProjectCode.StartsWith(prefix))
            .Select(p => p.ProjectCode)
            .ToListAsync(ct);

        var max = 0;
        foreach (var code in existing)
        {
            if (code.Length > prefix.Length && int.TryParse(code[prefix.Length..], out var seq) && seq > max)
            {
                max = seq;
            }
        }

        return $"{prefix}{(max + 1):D3}";
    }

    private static bool IsUniqueProjectCodeConflict(DbUpdateException ex)
    {
        for (Exception? current = ex; current is not null; current = current.InnerException)
        {
            if (current.Message.Contains("UNIQUE", StringComparison.OrdinalIgnoreCase)
                || current.Message.Contains("duplicate key", StringComparison.OrdinalIgnoreCase))
            {
                return true;
            }
        }

        return false;
    }

    private static MitigationProjectDto ToDto(MitigationProject p, string countyName) => new(
        p.Id,
        p.ProjectCode,
        p.CountyFips,
        countyName,
        p.Title,
        p.Description,
        p.HazardType,
        p.FundingProgram,
        p.Status,
        p.EstimatedCostUsd,
        p.FederalShareUsd,
        p.BenefitCostRatio,
        p.PercentComplete,
        p.LeadAgency,
        p.TargetCompletionDateUtc,
        p.CreatedByEmail,
        p.CreatedAtUtc,
        p.UpdatedAtUtc);
}

[AttributeUsage(AttributeTargets.Class | AttributeTargets.Method)]
internal sealed class LimitRequestBodyAttribute(long maxBytes) : Attribute, IResourceFilter
{
    public void OnResourceExecuting(ResourceExecutingContext context)
    {
        var feature = context.HttpContext.Features.Get<IHttpMaxRequestBodySizeFeature>();
        if (feature is { IsReadOnly: false })
        {
            feature.MaxRequestBodySize = maxBytes;
        }

        if (context.HttpContext.Request.ContentLength > maxBytes)
        {
            context.Result = new StatusCodeResult(StatusCodes.Status413PayloadTooLarge);
        }
    }

    public void OnResourceExecuted(ResourceExecutedContext context)
    {
    }
}
