using System.ComponentModel.DataAnnotations;

namespace HazardRiskExplorer.Api.Models;

public sealed class AuditLog
{
    [Key]
    public long Id { get; set; }

    public DateTime TimestampUtc { get; set; } = DateTime.UtcNow;

    [Required, MaxLength(200)]
    public string ActorEmail { get; set; } = string.Empty;

    [Required, MaxLength(140)]
    public string ActorName { get; set; } = string.Empty;

    [Required, MaxLength(24)]
    public string ActorRole { get; set; } = string.Empty;

    [Required, MaxLength(64)]
    public string Action { get; set; } = string.Empty;

    [Required, MaxLength(64)]
    public string EntityType { get; set; } = string.Empty;

    [Required, MaxLength(100)]
    public string EntityId { get; set; } = string.Empty;

    [Required, MaxLength(500)]
    public string Summary { get; set; } = string.Empty;

    public string? DetailsJson { get; set; }

    [MaxLength(64)]
    public string? IpAddress { get; set; }
}
