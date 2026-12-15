using System.Security.Claims;
using System.Text.Json;
using HazardRiskExplorer.Api.Auth;
using HazardRiskExplorer.Api.Data;
using HazardRiskExplorer.Api.Models;

namespace HazardRiskExplorer.Api.Services;

public interface IAuditService
{
    Task RecordAsync(
        ClaimsPrincipal actor,
        string action,
        string entityType,
        string entityId,
        string summary,
        object? details = null,
        string? ipAddress = null,
        CancellationToken cancellationToken = default);
}

public sealed class AuditService(HazardRiskDbContext db) : IAuditService
{
    public async Task RecordAsync(
        ClaimsPrincipal actor,
        string action,
        string entityType,
        string entityId,
        string summary,
        object? details = null,
        string? ipAddress = null,
        CancellationToken cancellationToken = default)
    {
        var entry = new AuditLog
        {
            TimestampUtc = DateTime.UtcNow,
            ActorEmail = actor.GetEmail(),
            ActorName = actor.GetDisplayName(),
            ActorRole = actor.GetRole(),
            Action = action,
            EntityType = entityType,
            EntityId = entityId,
            Summary = summary.Length > 500 ? summary[..500] : summary,
            DetailsJson = details is null ? null : JsonSerializer.Serialize(details),
            IpAddress = ipAddress
        };

        db.AuditLogs.Add(entry);
        await db.SaveChangesAsync(cancellationToken);
    }
}
