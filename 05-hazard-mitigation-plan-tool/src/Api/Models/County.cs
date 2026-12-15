using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace HazardRiskExplorer.Api.Models;

public sealed class County
{
    [Key]
    [MaxLength(5)]
    public string Fips { get; set; } = string.Empty;

    [Required, MaxLength(100)]
    public string Name { get; set; } = string.Empty;

    [Required, MaxLength(40)]
    public string Region { get; set; } = string.Empty;

    public int Population { get; set; }

    [Column(TypeName = "decimal(18,2)")]
    public decimal BuildingValueUsd { get; set; }

    [Column(TypeName = "decimal(10,2)")]
    public decimal AreaSqMiles { get; set; }

    [Column(TypeName = "decimal(9,6)")]
    public decimal CentroidLat { get; set; }

    [Column(TypeName = "decimal(9,6)")]
    public decimal CentroidLng { get; set; }

    [Column(TypeName = "decimal(6,2)")]
    public decimal RiskScore { get; set; }

    [Required, MaxLength(32)]
    public string RiskRating { get; set; } = string.Empty;

    [Column(TypeName = "decimal(18,2)")]
    public decimal ExpectedAnnualLossUsd { get; set; }

    [Column(TypeName = "decimal(6,2)")]
    public decimal SocialVulnerability { get; set; }

    [Column(TypeName = "decimal(6,2)")]
    public decimal CommunityResilience { get; set; }

    [Required, MaxLength(64)]
    public string PrimaryHazard { get; set; } = string.Empty;

    public DateTime UpdatedAtUtc { get; set; } = DateTime.UtcNow;

    public ICollection<CountyHazard> Hazards { get; set; } = [];
    public ICollection<DisasterDeclaration> Disasters { get; set; } = [];
    public ICollection<MitigationProject> MitigationProjects { get; set; } = [];
    public CountyPlan? Plan { get; set; }
}
