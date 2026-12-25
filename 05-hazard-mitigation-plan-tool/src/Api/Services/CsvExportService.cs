using System.Text;
using HazardRiskExplorer.Api.Models;

namespace HazardRiskExplorer.Api.Services;

public interface ICsvExportService
{
    byte[] ExportCountiesCsv(IEnumerable<County> counties);
    byte[] ExportCountyDetailCsv(County county);
    byte[] ExportProjectsCsv(IEnumerable<MitigationProject> projects);
    byte[] ExportAuditLogsCsv(IEnumerable<AuditLog> logs);
}

public sealed class CsvExportService : ICsvExportService
{
    public byte[] ExportCountiesCsv(IEnumerable<County> counties)
    {
        var sb = new StringBuilder();
        sb.AppendLine("FIPS,County,Region,Population,AreaSqMiles,BuildingValueUSD,RiskScore,RiskRating,ExpectedAnnualLossUSD,SocialVulnerability,CommunityResilience,PrimaryHazard,DisasterCount");

        foreach (var c in counties.OrderByDescending(x => x.RiskScore))
        {
            sb.AppendLine(string.Join(",",
                Escape(c.Fips),
                Escape(c.Name),
                Escape(c.Region),
                c.Population,
                c.AreaSqMiles,
                c.BuildingValueUsd,
                c.RiskScore,
                Escape(c.RiskRating),
                c.ExpectedAnnualLossUsd,
                c.SocialVulnerability,
                c.CommunityResilience,
                Escape(c.PrimaryHazard),
                c.Disasters.Count));
        }

        return EncodeWithBom(sb.ToString());
    }

    public byte[] ExportCountyDetailCsv(County county)
    {
        var sb = new StringBuilder();
        sb.AppendLine("Section,Item,MetricOrType,ScoreOrNumber,RatingOrStatus,FinancialUSD,DateOrFrequency");

        sb.AppendLine(string.Join(",",
            "Summary",
            Escape($"{county.Name} County ({county.Fips})"),
            Escape(county.Region),
            county.RiskScore,
            Escape(county.RiskRating),
            county.ExpectedAnnualLossUsd,
            Escape($"Pop: {county.Population:N0}")));

        foreach (var h in county.Hazards.OrderByDescending(x => x.RiskScore))
        {
            sb.AppendLine(string.Join(",",
                "Hazard",
                Escape(h.HazardType),
                "FEMA NRI",
                h.RiskScore,
                Escape(h.RiskRating),
                h.ExpectedAnnualLossUsd,
                h.AnnualizedFrequency));
        }

        foreach (var d in county.Disasters.OrderByDescending(x => x.DeclarationDateUtc))
        {
            sb.AppendLine(string.Join(",",
                "DisasterDeclaration",
                Escape($"{d.DeclarationType}-{d.DisasterNumber}"),
                Escape(d.IncidentType),
                d.DisasterNumber,
                Escape(d.Title),
                d.FemaObligatedUsd,
                d.DeclarationDateUtc.ToString("yyyy-MM-dd")));
        }

        return EncodeWithBom(sb.ToString());
    }

    public byte[] ExportProjectsCsv(IEnumerable<MitigationProject> projects)
    {
        var sb = new StringBuilder();
        sb.AppendLine("ProjectCode,CountyFIPS,CountyName,Title,HazardType,FundingProgram,Status,EstimatedCostUSD,FederalShareUSD,BenefitCostRatio,PercentComplete,LeadAgency,TargetCompletionDate,CreatedBy");

        foreach (var p in projects.OrderBy(x => x.ProjectCode))
        {
            sb.AppendLine(string.Join(",",
                Escape(p.ProjectCode),
                Escape(p.CountyFips),
                Escape(p.County?.Name ?? p.CountyFips),
                Escape(p.Title),
                Escape(p.HazardType),
                Escape(p.FundingProgram),
                Escape(p.Status),
                p.EstimatedCostUsd,
                p.FederalShareUsd,
                p.BenefitCostRatio,
                p.PercentComplete,
                Escape(p.LeadAgency),
                p.TargetCompletionDateUtc?.ToString("yyyy-MM-dd") ?? "",
                Escape(p.CreatedByEmail)));
        }

        return EncodeWithBom(sb.ToString());
    }

    public byte[] ExportAuditLogsCsv(IEnumerable<AuditLog> logs)
    {
        var sb = new StringBuilder();
        sb.AppendLine("Id,TimestampUTC,ActorEmail,ActorName,ActorRole,Action,EntityType,EntityId,Summary,IpAddress");

        foreach (var l in logs.OrderByDescending(x => x.TimestampUtc))
        {
            sb.AppendLine(string.Join(",",
                l.Id,
                l.TimestampUtc.ToString("O"),
                Escape(l.ActorEmail),
                Escape(l.ActorName),
                Escape(l.ActorRole),
                Escape(l.Action),
                Escape(l.EntityType),
                Escape(l.EntityId),
                Escape(l.Summary),
                Escape(l.IpAddress ?? "")));
        }

        return EncodeWithBom(sb.ToString());
    }

    private static string Escape(string? value)
    {
        if (string.IsNullOrEmpty(value)) return "";
        // Guard against spreadsheet formula injection
        var sanitized = value.StartsWith('=') || value.StartsWith('+') || value.StartsWith('-') || value.StartsWith('@')
            || value.StartsWith('\t') || value.StartsWith('\r')
            ? "'" + value
            : value;
        if (sanitized.Contains(',') || sanitized.Contains('"') || sanitized.Contains('\n') || sanitized.Contains('\r') || sanitized.Contains('\t'))
        {
            return $"\"{sanitized.Replace("\"", "\"\"")}\"";
        }
        return sanitized;
    }

    private static byte[] EncodeWithBom(string content)
    {
        var utf8 = new UTF8Encoding(encoderShouldEmitUTF8Identifier: true);
        return utf8.GetBytes(content);
    }
}
