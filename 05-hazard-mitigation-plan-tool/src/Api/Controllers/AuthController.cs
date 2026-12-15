using HazardRiskExplorer.Api.Auth;
using HazardRiskExplorer.Api.Data;
using HazardRiskExplorer.Api.Dtos;
using HazardRiskExplorer.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace HazardRiskExplorer.Api.Controllers;

[ApiController]
[Route("api/auth")]
public sealed class AuthController(
    HazardRiskDbContext db,
    IAuditService auditService,
    IConfiguration configuration,
    IHostEnvironment environment) : ControllerBase
{
    [Authorize]
    [HttpGet("me")]
    public ActionResult<CurrentUserDto> GetCurrentUser()
    {
        return Ok(new CurrentUserDto(
            User.GetEmail(),
            User.GetDisplayName(),
            User.GetRole(),
            User.GetDepartment(),
            User.GetAuthMode()));
    }

    [Authorize]
    [HttpPost("session")]
    public async Task<ActionResult<CurrentUserDto>> RecordSessionSignIn(CancellationToken ct)
    {
        var dto = new CurrentUserDto(
            User.GetEmail(),
            User.GetDisplayName(),
            User.GetRole(),
            User.GetDepartment(),
            User.GetAuthMode());

        await auditService.RecordAsync(
            User,
            "UserSignedIn",
            "Session",
            dto.Email,
            $"{dto.DisplayName} ({dto.Role}) signed in via {dto.AuthMode}.",
            new { dto.Role, dto.AuthMode },
            HttpContext.Connection.RemoteIpAddress?.ToString(),
            ct);

        return Ok(dto);
    }

    [AllowAnonymous]
    [HttpGet("dev-personas")]
    public async Task<ActionResult<IEnumerable<UserRoleDto>>> GetDevPersonas(CancellationToken ct)
    {
        var enabled = environment.IsDevelopment() && configuration.GetValue<bool>("Auth:EnableDevBypass");
        if (!enabled)
        {
            return NotFound(new { message = "Development persona switching is disabled." });
        }

        var users = await db.UserRoleAssignments
            .AsNoTracking()
            .Where(u => u.IsActive)
            .OrderBy(u => u.Role)
            .ThenBy(u => u.DisplayName)
            .Select(u => new UserRoleDto(u.Id, u.Email, u.DisplayName, u.Role, u.Department, u.IsActive, u.UpdatedAtUtc))
            .ToListAsync(ct);

        return Ok(users);
    }
}
