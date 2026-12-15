using System.Security.Claims;

namespace HazardRiskExplorer.Api.Auth;

public static class UserContextExtensions
{
    public static string GetEmail(this ClaimsPrincipal user) =>
        user.FindFirstValue(ClaimTypes.Email)
        ?? user.FindFirstValue("preferred_username")
        ?? user.FindFirstValue("upn")
        ?? "unknown@ncem.gov";

    public static string GetDisplayName(this ClaimsPrincipal user) =>
        user.FindFirstValue(ClaimTypes.Name)
        ?? user.FindFirstValue("name")
        ?? user.GetEmail();

    public static string GetRole(this ClaimsPrincipal user) =>
        user.FindFirstValue(ClaimTypes.Role)
        ?? user.FindFirstValue("roles")
        ?? Roles.Viewer;

    public static string GetDepartment(this ClaimsPrincipal user) =>
        user.FindFirstValue("department")
        ?? "NC Emergency Management";

    public static string GetAuthMode(this ClaimsPrincipal user) =>
        user.FindFirstValue("auth_mode")
        ?? "MicrosoftEntraId";
}
