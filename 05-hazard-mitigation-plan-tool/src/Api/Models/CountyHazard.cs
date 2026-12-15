using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace HazardRiskExplorer.Api.Models;

public sealed class CountyHazard
{
    [Key]
    public int Id { get; set; }

    [Required, MaxLength(5)]
    public string CountyFips { get; set; } = string.Empty;

    [Required, MaxLength(64)]
    public string HazardType { get; set; } = string.Empty;

    [Column(TypeName = "decimal(6,2)")]
    public decimal RiskScore { get; set; }

    [Required, MaxLength(32)]
    public string RiskRating { get; set; } = string.Empty;

    [Column(TypeName = "decimal(18,2)")]
    public decimal ExpectedAnnualLossUsd { get; set; }

    [Column(TypeName = "decimal(8,4)")]
    public decimal AnnualizedFrequency { get; set; }

    public County? County { get; set; }
}
