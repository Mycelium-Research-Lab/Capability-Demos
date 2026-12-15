using System.Security.Claims;
using System.Text.Encodings.Web;
using HazardRiskExplorer.Api.Data;
using Microsoft.AspNetCore.Authentication;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace HazardRiskExplorer.Api.Auth;

/// <summary>
/// Development-only authentication handler that resolves a local test persona from the X-Dev-User-Email header.
/// Never registered in Production.
/// </summary>
public sealed class DevPersonaAuthHandler(
    IOptionsMonitor<AuthenticationSchemeOptions> options,
    ILoggerFactory logger,
    UrlEncoder encoder,
    HazardRiskDbContext db)
    : AuthenticationHandler<AuthenticationSchemeOptions>(options, logger, encoder)
{
    public const string SchemeName = "DevPersona";
    public const string HeaderName = "X-Dev-User-Email";

    protected override async Task<AuthenticateResult> HandleAuthenticateAsync()
    {
        if (!Request.Headers.TryGetValue(HeaderName, out var emailValues))
        {
            return AuthenticateResult.NoResult();
        }

        var email = emailValues.FirstOrDefault()?.Trim().ToLowerInvariant();
        if (string.IsNullOrWhiteSpace(email))
        {
            return AuthenticateResult.NoResult();
        }

        var assignment = await db.UserRoleAssignments
            .AsNoTracking()
            .FirstOrDefaultAsync(u => u.Email.ToLower() == email && u.IsActive);

        if (assignment is null)
        {
            return AuthenticateResult.Fail($"Unknown or inactive dev persona: {email}");
        }

        var claims = new List<Claim>
        {
            new(ClaimTypes.NameIdentifier, assignment.Id.ToString()),
            new(ClaimTypes.Email, assignment.Email),
            new(ClaimTypes.Name, assignment.DisplayName),
            new(ClaimTypes.Role, assignment.Role),
            new("department", assignment.Department),
            new("auth_mode", "DevPersona")
        };

        var identity = new ClaimsIdentity(claims, SchemeName);
        var principal = new ClaimsPrincipal(identity);
        var ticket = new AuthenticationTicket(principal, SchemeName);
        return AuthenticateResult.Success(ticket);
    }
}
