using System.ComponentModel.DataAnnotations;

namespace HazardRiskExplorer.Api.Models;

public sealed class CountyPlan
{
    [Key]
    public Guid Id { get; set; } = Guid.NewGuid();

    [Required, MaxLength(5)]
    public string CountyFips { get; set; } = string.Empty;

    [Required, MaxLength(180)]
    public string PlanTitle { get; set; } = string.Empty;

    [Required, MaxLength(32)]
    public string Status { get; set; } = "Draft"; // Draft | Under Review | Approved

    public DateTime? AdoptionDateUtc { get; set; }
    public DateTime? ExpirationDateUtc { get; set; }

    [Required, MaxLength(140)]
    public string PlanCoordinator { get; set; } = string.Empty;

    [Required, MaxLength(2000)]
    public string ExecutiveSummary { get; set; } = string.Empty;

    [Required, MaxLength(200)]
    public string UpdatedByEmail { get; set; } = string.Empty;

    public DateTime UpdatedAtUtc { get; set; } = DateTime.UtcNow;

    public County? County { get; set; }
}
