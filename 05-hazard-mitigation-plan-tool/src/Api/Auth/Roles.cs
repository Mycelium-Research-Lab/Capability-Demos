namespace HazardRiskExplorer.Api.Auth;

public static class Roles
{
    public const string Viewer = "Viewer";
    public const string Analyst = "Analyst";
    public const string Admin = "Admin";

    public static readonly string[] All = [Viewer, Analyst, Admin];

    public static bool IsValid(string? role) =>
        role is Viewer or Analyst or Admin;
}

public static class Policies
{
    public const string ViewerOrAbove = "ViewerOrAbove";
    public const string AnalystOrAbove = "AnalystOrAbove";
    public const string AdminOnly = "AdminOnly";
}
