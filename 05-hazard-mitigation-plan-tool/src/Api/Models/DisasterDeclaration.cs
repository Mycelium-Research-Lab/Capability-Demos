using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace HazardRiskExplorer.Api.Models;

public sealed class DisasterDeclaration
{
    [Key]
    public int Id { get; set; }

    [Required, MaxLength(5)]
    public string CountyFips { get; set; } = string.Empty;

    public int DisasterNumber { get; set; }

    [Required, MaxLength(16)]
    public string DeclarationType { get; set; } = "DR";

    [Required, MaxLength(64)]
    public string IncidentType { get; set; } = string.Empty;

    [Required, MaxLength(200)]
    public string Title { get; set; } = string.Empty;

    public DateTime DeclarationDateUtc { get; set; }
    public DateTime? IncidentBeginDateUtc { get; set; }
    public DateTime? IncidentEndDateUtc { get; set; }

    public bool IhProgramDeclared { get; set; }
    public bool IaProgramDeclared { get; set; }
    public bool PaProgramDeclared { get; set; }
    public bool HmProgramDeclared { get; set; }

    [Column(TypeName = "decimal(18,2)")]
    public decimal FemaObligatedUsd { get; set; }

    public County? County { get; set; }
}
