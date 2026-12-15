using HazardRiskExplorer.Api.Auth;
using HazardRiskExplorer.Api.Data;
using HazardRiskExplorer.Api.Dtos;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace HazardRiskExplorer.Api.Controllers;

[ApiController]
[Route("api/counties")]
[Authorize(Policy = Policies.ViewerOrAbove)]
public sealed class CountiesController(HazardRiskDbContext db) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<IEnumerable<CountySummaryDto>>> GetCounties(
        [FromQuery] string? region,
        [FromQuery] string? hazard,
        [FromQuery] string? search,
        CancellationToken ct)
    {
        var query = db.Counties.AsNoTracking().AsQueryable();

        if (!string.IsNullOrWhiteSpace(region) && !region.Equals("All", StringComparison.OrdinalIgnoreCase))
        {
            query = query.Where(c => c.Region == region);
        }

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLowerInvariant();
            query = query.Where(c => c.Name.ToLower().Contains(term) || c.Fips.Contains(term));
        }

        var hazardKey = string.IsNullOrWhiteSpace(hazard) || hazard.Equals("Composite", StringComparison.OrdinalIgnoreCase)
            ? null
            : hazard.Trim().ToLowerInvariant();

        var ordered = query.OrderBy(c => c.Name);

        if (hazardKey is null)
        {
            var summaries = await ordered
                .Select(c => new CountySummaryDto(
                    c.Fips,
                    c.Name,
                    c.Region,
                    c.Population,
                    c.BuildingValueUsd,
                    c.AreaSqMiles,
                    c.CentroidLat,
                    c.CentroidLng,
                    c.RiskScore,
                    c.RiskRating,
                    c.ExpectedAnnualLossUsd,
                    c.SocialVulnerability,
                    c.CommunityResilience,
                    c.PrimaryHazard,
                    c.Disasters.Count,
                    c.MitigationProjects.Count(p => p.Status != "Completed"),
                    null))
                .ToListAsync(ct);

            return Ok(summaries);
        }

        var filtered = await ordered
            .Select(c => new CountySummaryDto(
                c.Fips,
                c.Name,
                c.Region,
                c.Population,
                c.BuildingValueUsd,
                c.AreaSqMiles,
                c.CentroidLat,
                c.CentroidLng,
                c.RiskScore,
                c.RiskRating,
                c.ExpectedAnnualLossUsd,
                c.SocialVulnerability,
                c.CommunityResilience,
                c.PrimaryHazard,
                c.Disasters.Count,
                c.MitigationProjects.Count(p => p.Status != "Completed"),
                c.Hazards
                    .Where(h => h.HazardType.ToLower() == hazardKey)
                    .Select(h => (decimal?)h.RiskScore)
                    .FirstOrDefault() ?? 0m))
            .ToListAsync(ct);

        return Ok(filtered);
    }

    [HttpGet("stats")]
    public async Task<ActionResult<StatewideStatsDto>> GetStatewideStats(CancellationToken ct)
    {
        var counties = await db.Counties.AsNoTracking().ToListAsync(ct);
        var totalDisasters = await db.DisasterDeclarations.AsNoTracking().CountAsync(ct);
        var projects = await db.MitigationProjects.AsNoTracking().ToListAsync(ct);

        var dto = new StatewideStatsDto(
            counties.Count,
            counties.Sum(c => (long)c.Population),
            counties.Sum(c => c.ExpectedAnnualLossUsd),
            counties.Count > 0 ? Math.Round(counties.Average(c => c.RiskScore), 2) : 0m,
            counties.Count(c => c.RiskRating == "Very High"),
            counties.Count(c => c.RiskRating == "Relatively High"),
            totalDisasters,
            projects.Count,
            projects.Sum(p => p.EstimatedCostUsd));

        return Ok(dto);
    }

    [HttpGet("analytics")]
    public async Task<ActionResult<StatewideAnalyticsDto>> GetStatewideAnalytics(CancellationToken ct)
    {
        var countyRows = await db.Counties
            .AsNoTracking()
            .Select(c => new CountySummaryDto(
                c.Fips,
                c.Name,
                c.Region,
                c.Population,
                c.BuildingValueUsd,
                c.AreaSqMiles,
                c.CentroidLat,
                c.CentroidLng,
                c.RiskScore,
                c.RiskRating,
                c.ExpectedAnnualLossUsd,
                c.SocialVulnerability,
                c.CommunityResilience,
                c.PrimaryHazard,
                c.Disasters.Count,
                c.MitigationProjects.Count(p => p.Status != "Completed"),
                null))
            .ToListAsync(ct);

        var regions = countyRows
            .GroupBy(c => c.Region)
            .Select(g => new RegionalRiskBreakdownDto(
                g.Key,
                g.Count(),
                Math.Round(g.Average(x => x.RiskScore), 2),
                g.Sum(x => (long)x.Population),
                g.Sum(x => x.ExpectedAnnualLossUsd),
                g.Sum(x => x.DisasterCount)))
            .OrderByDescending(r => r.AvgRiskScore)
            .ToList();

        var topRiskCounties = countyRows
            .OrderByDescending(c => c.RiskScore)
            .ThenBy(c => c.Name)
            .Take(10)
            .ToList();

        var disasters = await db.DisasterDeclarations
            .AsNoTracking()
            .Select(d => new { d.DeclarationDateUtc.Year, d.DisasterNumber, d.IncidentType, d.FemaObligatedUsd })
            .ToListAsync(ct);

        var disastersByYear = disasters
            .GroupBy(d => d.Year)
            .Select(g => new YearlyDisasterCountDto(
                g.Key,
                g.Count(),
                g.Select(x => x.DisasterNumber).Distinct().Count(),
                g.Sum(x => x.FemaObligatedUsd)))
            .OrderBy(y => y.Year)
            .ToList();

        var topIncidentTypes = disasters
            .GroupBy(d => d.IncidentType)
            .Select(g => new IncidentTypeSummaryDto(
                g.Key,
                g.Count(),
                g.Sum(x => x.FemaObligatedUsd)))
            .OrderByDescending(i => i.DeclarationCount)
            .Take(8)
            .ToList();

        var projects = await db.MitigationProjects
            .AsNoTracking()
            .Select(p => new { p.FundingProgram, p.Status, p.EstimatedCostUsd, p.BenefitCostRatio })
            .ToListAsync(ct);

        var mitigationByProgram = projects
            .GroupBy(p => p.FundingProgram)
            .Select(g => new ProgramFundingSummaryDto(
                g.Key,
                g.Count(),
                g.Sum(x => x.EstimatedCostUsd),
                Math.Round(g.Average(x => x.BenefitCostRatio), 2)))
            .OrderByDescending(p => p.TotalCostUsd)
            .ToList();

        var mitigationByStatus = projects
            .GroupBy(p => p.Status)
            .Select(g => new StatusCountDto(
                g.Key,
                g.Count(),
                g.Sum(x => x.EstimatedCostUsd)))
            .OrderByDescending(s => s.ProjectCount)
            .ToList();

        return Ok(new StatewideAnalyticsDto(
            regions,
            topRiskCounties,
            disastersByYear,
            topIncidentTypes,
            mitigationByProgram,
            mitigationByStatus));
    }

    [HttpGet("compare")]
    public async Task<ActionResult<IEnumerable<CountyDetailDto>>> CompareCounties(
        [FromQuery] string fips,
        CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(fips))
        {
            return BadRequest(new { message = "Provide 1 to 4 comma-separated county FIPS codes." });
        }

        var fipsList = fips
            .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .Distinct(StringComparer.Ordinal)
            .Take(4)
            .ToList();

        if (fipsList.Count == 0)
        {
            return BadRequest(new { message = "Provide 1 to 4 comma-separated county FIPS codes." });
        }

        var counties = await db.Counties
            .AsNoTracking()
            .Include(c => c.Hazards)
            .Include(c => c.Disasters)
            .Include(c => c.MitigationProjects)
            .Where(c => fipsList.Contains(c.Fips))
            .ToListAsync(ct);

        var lookup = counties.ToDictionary(c => c.Fips, StringComparer.Ordinal);
        var ordered = fipsList
            .Where(lookup.ContainsKey)
            .Select(code => ToDetailDto(lookup[code]))
            .ToList();

        if (ordered.Count == 0)
        {
            return NotFound(new { message = "No matching North Carolina counties were found." });
        }

        return Ok(ordered);
    }

    [HttpGet("{fips}")]
    public async Task<ActionResult<CountyDetailDto>> GetCountyDetail(string fips, CancellationToken ct)
    {
        var county = await db.Counties
            .AsNoTracking()
            .Include(c => c.Hazards)
            .Include(c => c.Disasters)
            .Include(c => c.MitigationProjects)
            .FirstOrDefaultAsync(c => c.Fips == fips, ct);

        if (county is null)
        {
            return NotFound(new { message = $"North Carolina county with FIPS '{fips}' was not found." });
        }

        return Ok(ToDetailDto(county));
    }

    private static CountyDetailDto ToDetailDto(Models.County county) => new(
        county.Fips,
        county.Name,
        county.Region,
        county.Population,
        county.BuildingValueUsd,
        county.AreaSqMiles,
        county.CentroidLat,
        county.CentroidLng,
        county.RiskScore,
        county.RiskRating,
        county.ExpectedAnnualLossUsd,
        county.SocialVulnerability,
        county.CommunityResilience,
        county.PrimaryHazard,
        county.Hazards
            .OrderByDescending(h => h.RiskScore)
            .Select(h => new CountyHazardDto(h.Id, h.HazardType, h.RiskScore, h.RiskRating, h.ExpectedAnnualLossUsd, h.AnnualizedFrequency))
            .ToList(),
        county.Disasters
            .OrderByDescending(d => d.DeclarationDateUtc)
            .Select(d => new DisasterDeclarationDto(
                d.Id,
                d.DisasterNumber,
                d.DeclarationType,
                d.IncidentType,
                d.Title,
                d.DeclarationDateUtc,
                d.IncidentBeginDateUtc,
                d.IncidentEndDateUtc,
                d.IhProgramDeclared,
                d.IaProgramDeclared,
                d.PaProgramDeclared,
                d.HmProgramDeclared,
                d.FemaObligatedUsd))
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
