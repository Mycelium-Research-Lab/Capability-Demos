using HazardRiskExplorer.Api.Models;
using QuestPDF.Fluent;
using QuestPDF.Helpers;
using QuestPDF.Infrastructure;

namespace HazardRiskExplorer.Api.Services;

public interface IPdfExportService
{
    byte[] GenerateStatewideReport(
        IReadOnlyList<County> counties,
        IReadOnlyList<MitigationProject> projects,
        string requestedBy);

    byte[] GenerateCountyReport(County county, string requestedBy);
}

public sealed class PdfExportService : IPdfExportService
{
    private const string NavyHex = "#0B2545";
    private const string SlateHex = "#334E68";
    private const string BorderHex = "#D9E2EC";
    private const string LightBgHex = "#F4F7FA";

    public byte[] GenerateStatewideReport(
        IReadOnlyList<County> counties,
        IReadOnlyList<MitigationProject> projects,
        string requestedBy)
    {
        var ordered = counties.OrderByDescending(c => c.RiskScore).ToList();
        var totalPop = counties.Sum(c => (long)c.Population);
        var totalEal = counties.Sum(c => c.ExpectedAnnualLossUsd);
        var avgRisk = counties.Count > 0 ? counties.Average(c => c.RiskScore) : 0m;
        var veryHighCount = counties.Count(c => c.RiskRating == "Very High");
        var totalFunding = projects.Sum(p => p.EstimatedCostUsd);

        return Document.Create(container =>
        {
            container.Page(page =>
            {
                page.Size(PageSizes.Letter);
                page.Margin(36);
                page.DefaultTextStyle(x => x.FontSize(9.5f).FontColor("#102A43"));

                page.Header().Column(col =>
                {
                    col.Item().Row(row =>
                    {
                        row.RelativeItem().Column(left =>
                        {
                            left.Item().Text("NORTH CAROLINA HAZARD RISK EXPLORER")
                                .FontSize(14).Bold().FontColor(NavyHex);
                            left.Item().Text("Statewide 100-County FEMA Risk Index & Mitigation Summary")
                                .FontSize(10).FontColor(SlateHex);
                        });
                        row.ConstantItem(170).AlignRight().Column(right =>
                        {
                            right.Item().Text($"Generated: {DateTime.UtcNow:yyyy-MM-dd HH:mm} UTC").FontSize(8).FontColor(SlateHex);
                            right.Item().Text($"Prepared for: {requestedBy}").FontSize(8).FontColor(SlateHex);
                        });
                    });
                    col.Item().PaddingTop(6).LineHorizontal(1.5f).LineColor(NavyHex);
                });

                page.Content().PaddingTop(14).Column(col =>
                {
                    col.Spacing(14);

                    // KPI Summary Strip
                    col.Item().Row(row =>
                    {
                        row.Spacing(8);
                        KpiBox(row.RelativeItem(), "Counties Covered", $"{counties.Count} / 100", "Full NC Coverage");
                        KpiBox(row.RelativeItem(), "Very High Risk", $"{veryHighCount}", $"Avg Score: {avgRisk:F1}");
                        KpiBox(row.RelativeItem(), "Expected Annual Loss", FormatCurrency(totalEal), $"Pop: {totalPop:N0}");
                        KpiBox(row.RelativeItem(), "Mitigation Portfolio", $"{projects.Count} Projects", FormatCurrency(totalFunding));
                    });

                    // Regional Breakdown
                    col.Item().Text("Regional Risk Overview").FontSize(11.5f).Bold().FontColor(NavyHex);
                    col.Item().Table(table =>
                    {
                        table.ColumnsDefinition(c =>
                        {
                            c.RelativeColumn(2);
                            c.RelativeColumn(1);
                            c.RelativeColumn(1.2f);
                            c.RelativeColumn(1.5f);
                            c.RelativeColumn(1.5f);
                        });

                        TableHeader(table, "NC Region", "Counties", "Avg Risk Score", "Total Population", "Expected Annual Loss");

                        foreach (var grp in counties.GroupBy(c => c.Region).OrderByDescending(g => g.Average(x => x.RiskScore)))
                        {
                            TableCell(table, grp.Key, bold: true);
                            TableCell(table, grp.Count().ToString());
                            TableCell(table, $"{grp.Average(x => x.RiskScore):F1}");
                            TableCell(table, $"{grp.Sum(x => (long)x.Population):N0}");
                            TableCell(table, FormatCurrency(grp.Sum(x => x.ExpectedAnnualLossUsd)));
                        }
                    });

                    // Top 20 Highest Risk Counties
                    col.Item().Text("Top 20 Highest-Risk North Carolina Counties").FontSize(11.5f).Bold().FontColor(NavyHex);
                    col.Item().Table(table =>
                    {
                        table.ColumnsDefinition(c =>
                        {
                            c.ConstantColumn(28);
                            c.RelativeColumn(1.8f);
                            c.RelativeColumn(1.2f);
                            c.RelativeColumn(0.9f);
                            c.RelativeColumn(1.4f);
                            c.RelativeColumn(1.5f);
                            c.RelativeColumn(1.4f);
                        });

                        TableHeader(table, "#", "County", "Region", "Score", "Rating", "Primary Hazard", "Est. Annual Loss");

                        for (var i = 0; i < Math.Min(20, ordered.Count); i++)
                        {
                            var c = ordered[i];
                            var bg = i % 2 == 1 ? LightBgHex : "#FFFFFF";
                            TableCell(table, (i + 1).ToString(), bg: bg);
                            TableCell(table, $"{c.Name} ({c.Fips})", bold: true, bg: bg);
                            TableCell(table, c.Region, bg: bg);
                            TableCell(table, $"{c.RiskScore:F1}", bold: true, bg: bg);
                            TableCell(table, c.RiskRating, bg: bg);
                            TableCell(table, c.PrimaryHazard, bg: bg);
                            TableCell(table, FormatCurrency(c.ExpectedAnnualLossUsd), bg: bg);
                        }
                    });

                    // Active Mitigation Projects
                    col.Item().Text("Tracked Hazard Mitigation Projects").FontSize(11.5f).Bold().FontColor(NavyHex);
                    col.Item().Table(table =>
                    {
                        table.ColumnsDefinition(c =>
                        {
                            c.RelativeColumn(1.3f);
                            c.RelativeColumn(2.4f);
                            c.RelativeColumn(1);
                            c.RelativeColumn(1.1f);
                            c.RelativeColumn(1.1f);
                            c.RelativeColumn(0.7f);
                        });

                        TableHeader(table, "Code", "Project Title", "Program", "Status", "Est. Cost", "BCR");

                        foreach (var (p, idx) in projects.OrderBy(x => x.ProjectCode).Select((p, idx) => (p, idx)))
                        {
                            var bg = idx % 2 == 1 ? LightBgHex : "#FFFFFF";
                            TableCell(table, p.ProjectCode, bold: true, bg: bg);
                            TableCell(table, p.Title, bg: bg);
                            TableCell(table, p.FundingProgram, bg: bg);
                            TableCell(table, p.Status, bg: bg);
                            TableCell(table, FormatCurrency(p.EstimatedCostUsd), bg: bg);
                            TableCell(table, $"{p.BenefitCostRatio:F2}", bg: bg);
                        }
                    });
                });

                page.Footer().AlignCenter().Text(x =>
                {
                    x.Span("Hazard Risk Explorer (Full Stack Demo) • FEMA NRI & OpenFEMA Data • Page ");
                    x.CurrentPageNumber();
                    x.Span(" of ");
                    x.TotalPages();
                });
            });
        }).GeneratePdf();
    }

    public byte[] GenerateCountyReport(County county, string requestedBy)
    {
        return Document.Create(container =>
        {
            container.Page(page =>
            {
                page.Size(PageSizes.Letter);
                page.Margin(36);
                page.DefaultTextStyle(x => x.FontSize(9.5f).FontColor("#102A43"));

                page.Header().Column(col =>
                {
                    col.Item().Row(row =>
                    {
                        row.RelativeItem().Column(left =>
                        {
                            left.Item().Text($"{county.Name.ToUpperInvariant()} COUNTY, NORTH CAROLINA")
                                .FontSize(14).Bold().FontColor(NavyHex);
                            left.Item().Text($"FIPS {county.Fips} • {county.Region} Region • Hazard & Disaster Profile")
                                .FontSize(10).FontColor(SlateHex);
                        });
                        row.ConstantItem(170).AlignRight().Column(right =>
                        {
                            right.Item().Text($"Generated: {DateTime.UtcNow:yyyy-MM-dd HH:mm} UTC").FontSize(8).FontColor(SlateHex);
                            right.Item().Text($"Prepared for: {requestedBy}").FontSize(8).FontColor(SlateHex);
                        });
                    });
                    col.Item().PaddingTop(6).LineHorizontal(1.5f).LineColor(NavyHex);
                });

                page.Content().PaddingTop(14).Column(col =>
                {
                    col.Spacing(14);

                    col.Item().Row(row =>
                    {
                        row.Spacing(8);
                        KpiBox(row.RelativeItem(), "FEMA Risk Score", $"{county.RiskScore:F1} / 100", county.RiskRating);
                        KpiBox(row.RelativeItem(), "Expected Annual Loss", FormatCurrency(county.ExpectedAnnualLossUsd), $"Primary: {county.PrimaryHazard}");
                        KpiBox(row.RelativeItem(), "Social Vulnerability", $"{county.SocialVulnerability:F1}", $"Resilience: {county.CommunityResilience:F1}");
                        KpiBox(row.RelativeItem(), "Population", $"{county.Population:N0}", $"Area: {county.AreaSqMiles:N0} sq mi");
                    });

                    col.Item().Text("Hazard Breakdown (FEMA National Risk Index Model)").FontSize(11.5f).Bold().FontColor(NavyHex);
                    col.Item().Table(table =>
                    {
                        table.ColumnsDefinition(c =>
                        {
                            c.RelativeColumn(2);
                            c.RelativeColumn(1);
                            c.RelativeColumn(1.4f);
                            c.RelativeColumn(1.4f);
                            c.RelativeColumn(1.2f);
                        });

                        TableHeader(table, "Hazard Type", "Score", "Rating", "Expected Annual Loss", "Ann. Frequency");

                        foreach (var (h, idx) in county.Hazards.OrderByDescending(x => x.RiskScore).Select((h, idx) => (h, idx)))
                        {
                            var bg = idx % 2 == 1 ? LightBgHex : "#FFFFFF";
                            TableCell(table, h.HazardType, bold: true, bg: bg);
                            TableCell(table, $"{h.RiskScore:F1}", bg: bg);
                            TableCell(table, h.RiskRating, bg: bg);
                            TableCell(table, FormatCurrency(h.ExpectedAnnualLossUsd), bg: bg);
                            TableCell(table, $"{h.AnnualizedFrequency:F2} / yr", bg: bg);
                        }
                    });

                    col.Item().Text($"FEMA Disaster Declaration History ({county.Disasters.Count} Recorded)").FontSize(11.5f).Bold().FontColor(NavyHex);
                    if (county.Disasters.Count == 0)
                    {
                        col.Item().Text("No federal disaster declarations recorded in the current OpenFEMA feed.").Italic().FontColor(SlateHex);
                    }
                    else
                    {
                        col.Item().Table(table =>
                        {
                            table.ColumnsDefinition(c =>
                            {
                                c.ConstantColumn(62);
                                c.RelativeColumn(1.1f);
                                c.RelativeColumn(2.4f);
                                c.RelativeColumn(1.1f);
                                c.RelativeColumn(1.2f);
                            });

                            TableHeader(table, "DR #", "Incident Type", "Declaration Title", "Declared Date", "Est. Obligated");

                            foreach (var (d, idx) in county.Disasters.OrderByDescending(x => x.DeclarationDateUtc).Take(20).Select((d, idx) => (d, idx)))
                            {
                                var bg = idx % 2 == 1 ? LightBgHex : "#FFFFFF";
                                TableCell(table, $"{d.DeclarationType}-{d.DisasterNumber}", bold: true, bg: bg);
                                TableCell(table, d.IncidentType, bg: bg);
                                TableCell(table, d.Title, bg: bg);
                                TableCell(table, d.DeclarationDateUtc.ToString("yyyy-MM-dd"), bg: bg);
                                TableCell(table, FormatCurrency(d.FemaObligatedUsd), bg: bg);
                            }
                        });
                    }

                    col.Item().Text($"County Mitigation Projects ({county.MitigationProjects.Count})").FontSize(11.5f).Bold().FontColor(NavyHex);
                    if (county.MitigationProjects.Count == 0)
                    {
                        col.Item().Text("No active mitigation projects tracked for this county yet.").Italic().FontColor(SlateHex);
                    }
                    else
                    {
                        col.Item().Table(table =>
                        {
                            table.ColumnsDefinition(c =>
                            {
                                c.RelativeColumn(1.2f);
                                c.RelativeColumn(2.5f);
                                c.RelativeColumn(1);
                                c.RelativeColumn(1);
                                c.RelativeColumn(1.1f);
                            });

                            TableHeader(table, "Code", "Title", "Program", "Status", "Est. Cost");

                            foreach (var p in county.MitigationProjects.OrderBy(x => x.ProjectCode))
                            {
                                TableCell(table, p.ProjectCode, bold: true);
                                TableCell(table, p.Title);
                                TableCell(table, p.FundingProgram);
                                TableCell(table, $"{p.Status} ({p.PercentComplete}%)");
                                TableCell(table, FormatCurrency(p.EstimatedCostUsd));
                            }
                        });
                    }
                });

                page.Footer().AlignCenter().Text(x =>
                {
                    x.Span($"{county.Name} County Risk Profile • Hazard Risk Explorer (Full Stack Demo) • Page ");
                    x.CurrentPageNumber();
                    x.Span(" of ");
                    x.TotalPages();
                });
            });
        }).GeneratePdf();
    }

    private static void KpiBox(IContainer container, string label, string value, string sub)
    {
        container.Border(1).BorderColor(BorderHex).Background(LightBgHex).Padding(8).Column(col =>
        {
            col.Item().Text(label).FontSize(7.5f).SemiBold().FontColor(SlateHex);
            col.Item().PaddingTop(2).Text(value).FontSize(12).Bold().FontColor(NavyHex);
            col.Item().PaddingTop(1).Text(sub).FontSize(7.5f).FontColor(SlateHex);
        });
    }

    private static void TableHeader(TableDescriptor table, params string[] headers)
    {
        table.Header(header =>
        {
            foreach (var h in headers)
            {
                header.Cell().Background(NavyHex).PaddingVertical(5).PaddingHorizontal(6)
                    .Text(h).FontSize(8.5f).Bold().FontColor("#FFFFFF");
            }
        });
    }

    private static void TableCell(TableDescriptor table, string text, bool bold = false, string bg = "#FFFFFF")
    {
        var cell = table.Cell().Background(bg).BorderBottom(0.5f).BorderColor(BorderHex)
            .PaddingVertical(4).PaddingHorizontal(6).Text(text).FontSize(8.5f);
        if (bold) cell.Bold();
    }

    private static string FormatCurrency(decimal amount) =>
        amount >= 1_000_000_000m ? $"${amount / 1_000_000_000m:F2}B"
        : amount >= 1_000_000m ? $"${amount / 1_000_000m:F2}M"
        : amount >= 1_000m ? $"${amount / 1_000m:F1}K"
        : $"${amount:N0}";
}
