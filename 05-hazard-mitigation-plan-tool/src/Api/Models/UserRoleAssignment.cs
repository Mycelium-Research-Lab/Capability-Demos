using System.ComponentModel.DataAnnotations;

namespace HazardRiskExplorer.Api.Models;

public sealed class UserRoleAssignment
{
    [Key]
    public Guid Id { get; set; } = Guid.NewGuid();

    [Required, MaxLength(200)]
    public string Email { get; set; } = string.Empty;

    [Required, MaxLength(140)]
    public string DisplayName { get; set; } = string.Empty;

    [MaxLength(64)]
    public string? EntraObjectId { get; set; }

    [Required, MaxLength(24)]
    public string Role { get; set; } = "Viewer";

    [Required, MaxLength(120)]
    public string Department { get; set; } = "NC Emergency Management";

    public bool IsActive { get; set; } = true;
    public DateTime UpdatedAtUtc { get; set; } = DateTime.UtcNow;
}
