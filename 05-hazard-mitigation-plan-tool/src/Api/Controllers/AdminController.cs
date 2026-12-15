using HazardRiskExplorer.Api.Auth;
using HazardRiskExplorer.Api.Data;
using HazardRiskExplorer.Api.Dtos;
using HazardRiskExplorer.Api.Models;
using HazardRiskExplorer.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace HazardRiskExplorer.Api.Controllers;

[ApiController]
[Route("api/admin")]
[Authorize(Policy = Policies.AdminOnly)]
public sealed class AdminController(
    HazardRiskDbContext db,
    IAuditService auditService) : ControllerBase
{
    [HttpGet("users")]
    public async Task<ActionResult<IEnumerable<UserRoleDto>>> GetUsers(CancellationToken ct)
    {
        var users = await db.UserRoleAssignments
            .AsNoTracking()
            .OrderBy(u => u.Role)
            .ThenBy(u => u.DisplayName)
            .Select(u => new UserRoleDto(u.Id, u.Email, u.DisplayName, u.Role, u.Department, u.IsActive, u.UpdatedAtUtc))
            .ToListAsync(ct);

        return Ok(users);
    }

    [HttpPut("users")]
    public async Task<ActionResult<UserRoleDto>> UpsertUserRole(
        [FromBody] UpsertUserRoleRequest request,
        CancellationToken ct)
    {
        if (!Roles.IsValid(request.Role))
        {
            return BadRequest(new { message = $"Role must be one of: {string.Join(", ", Roles.All)}." });
        }

        var normalizedEmail = request.Email.Trim().ToLowerInvariant();
        var existing = await db.UserRoleAssignments
            .FirstOrDefaultAsync(u => u.Email.ToLower() == normalizedEmail, ct);

        string actionName;
        if (existing is null)
        {
            existing = new UserRoleAssignment
            {
                Email = normalizedEmail,
                DisplayName = request.DisplayName.Trim(),
                Role = request.Role,
                Department = request.Department.Trim(),
                IsActive = request.IsActive,
                UpdatedAtUtc = DateTime.UtcNow
            };
            db.UserRoleAssignments.Add(existing);
            actionName = "UserRoleCreated";
        }
        else
        {
            existing.DisplayName = request.DisplayName.Trim();
            existing.Role = request.Role;
            existing.Department = request.Department.Trim();
            existing.IsActive = request.IsActive;
            existing.UpdatedAtUtc = DateTime.UtcNow;
            actionName = "UserRoleUpdated";
        }

        await db.SaveChangesAsync(ct);

        await auditService.RecordAsync(
            User,
            actionName,
            "UserRoleAssignment",
            existing.Email,
            $"Set role for {existing.Email} to {existing.Role} (Active: {existing.IsActive}).",
            new { existing.Email, existing.Role, existing.Department, existing.IsActive },
            HttpContext.Connection.RemoteIpAddress?.ToString(),
            ct);

        return Ok(new UserRoleDto(
            existing.Id,
            existing.Email,
            existing.DisplayName,
            existing.Role,
            existing.Department,
            existing.IsActive,
            existing.UpdatedAtUtc));
    }
}
