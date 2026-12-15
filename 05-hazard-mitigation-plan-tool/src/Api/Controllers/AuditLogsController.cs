using HazardRiskExplorer.Api.Auth;
using HazardRiskExplorer.Api.Data;
using HazardRiskExplorer.Api.Dtos;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace HazardRiskExplorer.Api.Controllers;

[ApiController]
[Route("api/audit-logs")]
[Authorize(Policy = Policies.AnalystOrAbove)]
public sealed class AuditLogsController(HazardRiskDbContext db) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<IEnumerable<AuditLogDto>>> GetAuditLogs(
        [FromQuery] string? action,
        [FromQuery] string? search,
        [FromQuery] int limit = 150,
        CancellationToken ct = default)
    {
        limit = Math.Clamp(limit, 1, 500);

        var query = db.AuditLogs.AsNoTracking().AsQueryable();

        if (!string.IsNullOrWhiteSpace(action) && !action.Equals("All", StringComparison.OrdinalIgnoreCase))
        {
            query = query.Where(a => a.Action == action);
        }

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLowerInvariant();
            query = query.Where(a =>
                a.ActorEmail.ToLower().Contains(term) ||
                a.ActorName.ToLower().Contains(term) ||
                a.EntityId.ToLower().Contains(term) ||
                a.Summary.ToLower().Contains(term));
        }

        var logs = await query
            .OrderByDescending(a => a.TimestampUtc)
            .Take(limit)
            .Select(a => new AuditLogDto(
                a.Id,
                a.TimestampUtc,
                a.ActorEmail,
                a.ActorName,
                a.ActorRole,
                a.Action,
                a.EntityType,
                a.EntityId,
                a.Summary,
                a.DetailsJson,
                a.IpAddress))
            .ToListAsync(ct);

        return Ok(logs);
    }
}
