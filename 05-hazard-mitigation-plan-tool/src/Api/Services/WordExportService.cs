using System.IO.Compression;
using System.Security;
using System.Text;
using HazardRiskExplorer.Api.Models;

namespace HazardRiskExplorer.Api.Services;

public interface IWordExportService
{
    byte[] GenerateCountyPlanDocx(County county, CountyPlan plan, string requestedBy);
}

/// <summary>
/// Generates a standards-compliant WordprocessingML (.docx) package directly using System.IO.Compression,
/// avoiding external binary dependencies while supporting Microsoft Word and LibreOffice cleanly.
/// </summary>
public sealed class WordExportService : IWordExportService
{
    public byte[] GenerateCountyPlanDocx(County county, CountyPlan plan, string requestedBy)
    {
        using var ms = new MemoryStream();
        using (var archive = new ZipArchive(ms, ZipArchiveMode.Create, leaveOpen: true))
        {
            WriteEntry(archive, "[Content_Types].xml", ContentTypesXml());
            WriteEntry(archive, "_rels/.rels", RootRelsXml());
            WriteEntry(archive, "word/_rels/document.xml.rels", DocumentRelsXml());
            WriteEntry(archive, "word/styles.xml", StylesXml());
            WriteEntry(archive, "word/document.xml", BuildDocumentXml(county, plan, requestedBy));
        }

        return ms.ToArray();
    }

    private static void WriteEntry(ZipArchive archive, string entryName, string xml)
    {
        var entry = archive.CreateEntry(entryName, CompressionLevel.Optimal);
        using var writer = new StreamWriter(entry.Open(), new UTF8Encoding(encoderShouldEmitUTF8Identifier: false));
        writer.Write(xml);
    }

    private static string BuildDocumentXml(County county, CountyPlan plan, string requestedBy)
    {
        var sb = new StringBuilder();
        sb.Append("""
            <?xml version="1.0" encoding="UTF-8" standalone="yes"?>
            <w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
              <w:body>
            """);

        AppendParagraph(sb, $"{county.Name} County Hazard Mitigation Plan", "Title");
        AppendParagraph(sb, plan.PlanTitle, "Subtitle");
        AppendParagraph(sb,
            $"Capability demo. Generated {DateTime.UtcNow:yyyy-MM-dd HH:mm} UTC for {requestedBy}.",
            "Caption");

        AppendParagraph(sb, "1. Plan Governance & Adoption Metadata", "Heading1");
        AppendTable(
            sb,
            ["Field", "Value"],
            [
                ["County & FIPS", $"{county.Name} County ({county.Fips}) - {county.Region} Region"],
                ["Plan Status", plan.Status],
                ["Adoption Date", plan.AdoptionDateUtc?.ToString("yyyy-MM-dd") ?? "Pending Adoption"],
                ["Expiration Date", plan.ExpirationDateUtc?.ToString("yyyy-MM-dd") ?? "TBD"],
                ["Plan Coordinator", plan.PlanCoordinator],
                ["FEMA NRI Composite Score", $"{county.RiskScore:F1} / 100 ({county.RiskRating})"],
                ["Expected Annual Loss", $"${county.ExpectedAnnualLossUsd:N0}"],
                ["Primary Hazard", county.PrimaryHazard],
                ["Last Updated", $"{plan.UpdatedAtUtc:yyyy-MM-dd HH:mm} UTC by {plan.UpdatedByEmail}"]
            ]);

        AppendParagraph(sb, "2. Executive Summary & Planning Strategy", "Heading1");
        AppendParagraph(sb, plan.ExecutiveSummary, "Normal");

        AppendParagraph(sb, "3. Hazard Identification & Risk Assessment Sections", "Heading1");
        AppendParagraph(sb,
            $"The following hazard profile sections are drawn from the county's FEMA National Risk Index model ({county.Hazards.Count} evaluated hazards):",
            "Normal");

        var hazardRows = county.Hazards
            .OrderByDescending(h => h.RiskScore)
            .Select(h => new[]
            {
                h.HazardType,
                $"{h.RiskScore:F1}",
                h.RiskRating,
                $"${h.ExpectedAnnualLossUsd:N0}",
                $"{h.AnnualizedFrequency:F2} / yr"
            })
            .ToList();

        AppendTable(sb, ["Hazard Type", "Risk Score", "Rating", "Expected Annual Loss", "Ann. Frequency"], hazardRows);

        AppendParagraph(sb, $"4. Linked Mitigation Actions ({county.MitigationProjects.Count} Tracked)", "Heading1");
        if (county.MitigationProjects.Count == 0)
        {
            AppendParagraph(sb, "No mitigation actions are currently linked from the project tracker for this county.", "Normal");
        }
        else
        {
            var projectRows = county.MitigationProjects
                .OrderBy(p => p.ProjectCode)
                .Select(p => new[]
                {
                    p.ProjectCode,
                    p.Title,
                    p.HazardType,
                    $"{p.FundingProgram} ({p.Status}, {p.PercentComplete}%)",
                    $"${p.EstimatedCostUsd:N0}",
                    $"{p.BenefitCostRatio:F2}"
                })
                .ToList();

            AppendTable(sb, ["Code", "Action Title", "Hazard", "Program & Status", "Est. Cost", "BCR"], projectRows);
        }

        AppendParagraph(sb, $"5. Historical FEMA Disaster Context ({county.Disasters.Count} Recorded)", "Heading1");
        if (county.Disasters.Count == 0)
        {
            AppendParagraph(sb, "No federal disaster declarations recorded in the current OpenFEMA feed for this county.", "Normal");
        }
        else
        {
            var disasterRows = county.Disasters
                .OrderByDescending(d => d.DeclarationDateUtc)
                .Take(12)
                .Select(d => new[]
                {
                    $"{d.DeclarationType}-{d.DisasterNumber}",
                    d.IncidentType,
                    d.Title,
                    d.DeclarationDateUtc.ToString("yyyy-MM-dd"),
                    $"${d.FemaObligatedUsd:N0}"
                })
                .ToList();

            AppendTable(sb, ["Declaration #", "Incident Type", "Title", "Date", "Est. Obligated"], disasterRows);
        }

        sb.Append("""
                <w:sectPr>
                  <w:pgSz w:w="12240" w:h="15840"/>
                  <w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440"/>
                </w:sectPr>
              </w:body>
            </w:document>
            """);

        return sb.ToString();
    }

    private static void AppendParagraph(StringBuilder sb, string text, string styleId)
    {
        sb.Append($"""
            <w:p>
              <w:pPr><w:pStyle w:val="{EscapeXml(styleId)}"/></w:pPr>
              <w:r><w:t xml:space="preserve">{EscapeXml(text)}</w:t></w:r>
            </w:p>
            """);
    }

    private static void AppendTable(StringBuilder sb, string[] headers, IReadOnlyList<string[]> rows)
    {
        sb.Append("""
            <w:tbl>
              <w:tblPr>
                <w:tblW w:w="9360" w:type="dxa"/>
                <w:tblBorders>
                  <w:top w:val="single" w:sz="4" w:space="0" w:color="BCCCDC"/>
                  <w:left w:val="single" w:sz="4" w:space="0" w:color="BCCCDC"/>
                  <w:bottom w:val="single" w:sz="4" w:space="0" w:color="BCCCDC"/>
                  <w:right w:val="single" w:sz="4" w:space="0" w:color="BCCCDC"/>
                  <w:insideH w:val="single" w:sz="4" w:space="0" w:color="D9E2EC"/>
                  <w:insideV w:val="single" w:sz="4" w:space="0" w:color="D9E2EC"/>
                </w:tblBorders>
              </w:tblPr>
            """);

        // Header row
        sb.Append("<w:tr>");
        foreach (var h in headers)
        {
            sb.Append($"""
                <w:tc>
                  <w:tcPr><w:shd w:val="clear" w:color="auto" w:fill="0B2545"/></w:tcPr>
                  <w:p><w:r><w:rPr><w:b/><w:color w:val="FFFFFF"/></w:rPr><w:t xml:space="preserve">{EscapeXml(h)}</w:t></w:r></w:p>
                </w:tc>
                """);
        }
        sb.Append("</w:tr>");

        foreach (var row in rows)
        {
            sb.Append("<w:tr>");
            foreach (var cell in row)
            {
                sb.Append($"""
                    <w:tc>
                      <w:p><w:r><w:t xml:space="preserve">{EscapeXml(cell)}</w:t></w:r></w:p>
                    </w:tc>
                    """);
            }
            sb.Append("</w:tr>");
        }

        sb.Append("</w:tbl>");
    }

    private static string EscapeXml(string? value) =>
        SecurityElement.Escape(value ?? string.Empty) ?? string.Empty;

    private static string ContentTypesXml() => """
        <?xml version="1.0" encoding="UTF-8" standalone="yes"?>
        <Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
          <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
          <Default Extension="xml" ContentType="application/xml"/>
          <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
          <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
        </Types>
        """;

    private static string RootRelsXml() => """
        <?xml version="1.0" encoding="UTF-8" standalone="yes"?>
        <Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
          <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
        </Relationships>
        """;

    private static string DocumentRelsXml() => """
        <?xml version="1.0" encoding="UTF-8" standalone="yes"?>
        <Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
          <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
        </Relationships>
        """;

    private static string StylesXml() => """
        <?xml version="1.0" encoding="UTF-8" standalone="yes"?>
        <w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
          <w:style w:type="paragraph" w:default="1" w:styleId="Normal">
            <w:name w:val="Normal"/>
            <w:pPr><w:spacing w:after="120"/></w:pPr>
            <w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri"/><w:sz w:val="22"/><w:color w:val="102A43"/></w:rPr>
          </w:style>
          <w:style w:type="paragraph" w:styleId="Title">
            <w:name w:val="Title"/>
            <w:pPr><w:spacing w:after="60"/></w:pPr>
            <w:rPr><w:b/><w:sz w:val="36"/><w:color w:val="0B2545"/></w:rPr>
          </w:style>
          <w:style w:type="paragraph" w:styleId="Subtitle">
            <w:name w:val="Subtitle"/>
            <w:pPr><w:spacing w:after="80"/></w:pPr>
            <w:rPr><w:sz w:val="24"/><w:color w:val="334E68"/></w:rPr>
          </w:style>
          <w:style w:type="paragraph" w:styleId="Caption">
            <w:name w:val="Caption"/>
            <w:pPr><w:spacing w:after="180"/></w:pPr>
            <w:rPr><w:i/><w:sz w:val="18"/><w:color w:val="486581"/></w:rPr>
          </w:style>
          <w:style w:type="paragraph" w:styleId="Heading1">
            <w:name w:val="Heading 1"/>
            <w:pPr><w:spacing w:before="220" w:after="100"/></w:pPr>
            <w:rPr><w:b/><w:sz w:val="28"/><w:color w:val="0B2545"/></w:rPr>
          </w:style>
        </w:styles>
        """;
}
