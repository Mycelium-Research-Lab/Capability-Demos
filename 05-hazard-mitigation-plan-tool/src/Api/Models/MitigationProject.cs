using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace HazardRiskExplorer.Api.Models;

public sealed class MitigationProject
{
    [Key]
    public Guid Id { get; set; } = Guid.NewGuid();

    [Required, MaxLength(32)]
    public string ProjectCode { get; set; } = string.Empty;

    [Required, MaxLength(5)]
    public string CountyFips { get; set; } = string.Empty;

    [Required, MaxLength(180)]
    public string Title { get; set; } = string.Empty;

    [Required, MaxLength(1000)]
    public string Description { get; set; } = string.Empty;

    [Required, MaxLength(64)]
    public string HazardType { get; set; } = string.Empty;

    [Required, MaxLength(40)]
    public string FundingProgram { get; set; } = string.Empty;

    [Required, MaxLength(32)]
    public string Status { get; set; } = "Proposed";

    [Column(TypeName = "decimal(18,2)")]
    public decimal EstimatedCostUsd { get; set; }

    [Column(TypeName = "decimal(18,2)")]
    public decimal FederalShareUsd { get; set; }

    [Column(TypeName = "decimal(6,2)")]
    public decimal BenefitCostRatio { get; set; }

    public int PercentComplete { get; set; }

    [Required, MaxLength(120)]
    public string LeadAgency { get; set; } = string.Empty;

    public DateTime? TargetCompletionDateUtc { get; set; }

    [Required, MaxLength(200)]
    public string CreatedByEmail { get; set; } = string.Empty;

    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAtUtc { get; set; } = DateTime.UtcNow;

    public County? County { get; set; }
}
