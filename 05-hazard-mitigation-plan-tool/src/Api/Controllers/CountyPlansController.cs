using HazardRiskExplorer.Api.Auth;
using HazardRiskExplorer.Api.Data;
using HazardRiskExplorer.Api.Dtos;
using HazardRiskExplorer.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace HazardRiskExplorer.Api.Controllers;

[ApiController]
[Route("api/county-plans")]
public sealed class CountyPlansController(
    HazardRiskDbContext db,
    IAuditService auditService) : ControllerBase
{
    private static readonly HashSet<string> ValidStatuses = ["Draft", "Under Review", "Approved"];

    [Authorize(Policy = Policies.ViewerOrAbove)]
    [HttpGet]
    public async Task<ActionResult<IEnumerable<CountyPlanSummaryDto>>> GetPlans(
        [FromQuery] string? status,
        [FromQuery] string? search,
        CancellationToken ct)
    {
        var query = db.CountyPlans
            .AsNoTracking()
            .Include(p => p.County)
            .AsQueryable();

        if (!string.IsNullOrWhiteSpace(status) && !status.Equals("All", StringComparison.OrdinalIgnoreCase))
        {
            query = query.Where(p => p.Status == status);
        }

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLowerInvariant();
            query = query.Where(p =>
                p.PlanTitle.ToLower().Contains(term) ||
                p.CountyFips.Contains(term) ||
                (p.County != null && p.County.Name.ToLower().Contains(term)));
        }

        var plans = await query
            .OrderBy(p => p.County != null ? p.County.Name : p.CountyFips)
            .Select(p => new CountyPlanSummaryDto(
                p.Id,
                p.CountyFips,
                p.County != null ? p.County.Name : p.CountyFips,
                p.County != null ? p.County.Region : "",
                p.County != null ? p.County.RiskScore : 0m,
                p.County != null ? p.County.RiskRating : "",
                p.County != null ? p.County.PrimaryHazard : "",
                p.PlanTitle,
                p.Status,
                p.AdoptionDateUtc,
                p.ExpirationDateUtc,
                p.PlanCoordinator,
                p.County != null ? p.County.MitigationProjects.Count : 0,
                p.UpdatedAtUtc))
            .ToListAsync(ct);

        return Ok(plans);
    }

    [Authorize(Policy = Policies.ViewerOrAbove)]
    [HttpGet("{fips}")]
    public async Task<ActionResult<CountyPlanDetailDto>> GetPlan(string fips, CancellationToken ct)
    {
        var plan = await db.CountyPlans
            .AsNoTracking()
            .Include(p => p.County!)
                .ThenInclude(c => c.Hazards)
            .Include(p => p.County!)
                .ThenInclude(c => c.MitigationProjects)
            .FirstOrDefaultAsync(p => p.CountyFips == fips, ct);

        if (plan?.County is null)
        {
            return NotFound(new { message = $"Mitigation plan for county FIPS '{fips}' was not found." });
        }

        return Ok(ToDetailDto(plan, plan.County));
    }

    [Authorize(Policy = Policies.AnalystOrAbove)]
    [HttpPut("{fips}")]
    [LimitRequestBody(65_536)]
    public async Task<ActionResult<CountyPlanDetailDto>> UpdatePlan(
        string fips,
        [FromBody] UpdateCountyPlanRequest request,
        CancellationToken ct)
    {
        if (!ValidStatuses.Contains(request.Status))
        {
            return BadRequest(new { message = $"Plan status must be one of: {string.Join(", ", ValidStatuses)}." });
        }

        if (request.AdoptionDateUtc.HasValue && request.ExpirationDateUtc.HasValue
            && request.ExpirationDateUtc.Value <= request.AdoptionDateUtc.Value)
        {
            return BadRequest(new { message = "Plan expiration date must be after the adoption date." });
        }

        var plan = await db.CountyPlans
            .Include(p => p.County!)
                .ThenInclude(c => c.Hazards)
            .Include(p => p.County!)
                .ThenInclude(c => c.MitigationProjects)
            .FirstOrDefaultAsync(p => p.CountyFips == fips, ct);

        if (plan?.County is null)
        {
            return NotFound(new { message = $"Mitigation plan for county FIPS '{fips}' was not found." });
        }

        var prevStatus = plan.Status;
        plan.PlanTitle = request.PlanTitle.Trim();
        plan.Status = request.Status;
        plan.AdoptionDateUtc = request.AdoptionDateUtc;
        plan.ExpirationDateUtc = request.ExpirationDateUtc;
        plan.PlanCoordinator = request.PlanCoordinator.Trim();
        plan.ExecutiveSummary = request.ExecutiveSummary.Trim();
        plan.UpdatedByEmail = User.GetEmail();
        plan.UpdatedAtUtc = DateTime.UtcNow;

        await db.SaveChangesAsync(ct);

        await auditService.RecordAsync(
            User,
            "CountyPlanUpdated",
            "CountyPlan",
            plan.CountyFips,
            $"Updated {plan.County.Name} County mitigation plan ({prevStatus} -> {plan.Status}).",
            new { prevStatus, plan.Status, plan.AdoptionDateUtc, plan.ExpirationDateUtc },
            HttpContext.Connection.RemoteIpAddress?.ToString(),
            ct);

        return Ok(ToDetailDto(plan, plan.County));
    }

    private static CountyPlanDetailDto ToDetailDto(Models.CountyPlan plan, Models.County county) => new(
        plan.Id,
        plan.CountyFips,
        county.Name,
        county.Region,
        county.RiskScore,
        county.RiskRating,
        county.ExpectedAnnualLossUsd,
        county.PrimaryHazard,
        plan.PlanTitle,
        plan.Status,
        plan.AdoptionDateUtc,
        plan.ExpirationDateUtc,
        plan.PlanCoordinator,
        plan.ExecutiveSummary,
        plan.UpdatedByEmail,
        plan.UpdatedAtUtc,
        county.Hazards
            .OrderByDescending(h => h.RiskScore)
            .Select(h => new CountyHazardDto(h.Id, h.HazardType, h.RiskScore, h.RiskRating, h.ExpectedAnnualLossUsd, h.AnnualizedFrequency))
            .ToList(),
        county.MitigationProjects
            .OrderBy(p => p.ProjectCode)
            .Select(p => new MitigationProjectDto(
                p.Id,
                p.ProjectCode,
                p.CountyFips,
                county.Name,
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
                p.UpdatedAtUtc))
            .ToList());
}
