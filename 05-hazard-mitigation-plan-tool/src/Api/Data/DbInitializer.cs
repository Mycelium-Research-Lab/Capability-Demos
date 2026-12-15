using System.Text.Json;
using HazardRiskExplorer.Api.Auth;
using HazardRiskExplorer.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace HazardRiskExplorer.Api.Data;

public static class DbInitializer
{
    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNameCaseInsensitive = true
    };

    public static async Task InitializeAsync(HazardRiskDbContext db, ILogger logger, string contentRootPath)
    {
        await db.Database.EnsureCreatedAsync();
        await EnsureCountyPlansTableAsync(db);

        if (!await db.UserRoleAssignments.AnyAsync())
        {
            db.UserRoleAssignments.AddRange(
                new UserRoleAssignment
                {
                    Email = "viewer@ncem.gov",
                    DisplayName = "Jordan Avery (NCEM Viewer)",
                    Role = Roles.Viewer,
                    Department = "NC Emergency Management - Public Risk Outreach"
                },
                new UserRoleAssignment
                {
                    Email = "analyst@ncem.gov",
                    DisplayName = "Maya Lin (Hazard Mitigation Analyst)",
                    Role = Roles.Analyst,
                    Department = "NC Emergency Management - Mitigation Division"
                },
                new UserRoleAssignment
                {
                    Email = "admin@ncem.gov",
                    DisplayName = "David Vance (State Risk Administrator)",
                    Role = Roles.Admin,
                    Department = "NC Department of Public Safety - Risk Governance"
                }
            );
            await db.SaveChangesAsync();
        }

        if (!await db.Counties.AnyAsync())
        {
            var seedPath = Path.Combine(contentRootPath, "Data", "Seed", "nc_seed_data.json");
            if (!File.Exists(seedPath))
            {
                seedPath = Path.Combine(AppContext.BaseDirectory, "Data", "Seed", "nc_seed_data.json");
            }

            if (!File.Exists(seedPath))
            {
                logger.LogWarning("Seed file not found at {SeedPath}; skipping NC county seed.", seedPath);
                return;
            }

            var json = await File.ReadAllTextAsync(seedPath);
            var payload = JsonSerializer.Deserialize<SeedRoot>(json, JsonOptions);
            if (payload is null)
            {
                return;
            }

            var counties = payload.Counties.Select(c => new County
            {
                Fips = c.Fips,
                Name = c.Name,
                Region = c.Region,
                Population = c.Population,
                BuildingValueUsd = c.BuildingValueUsd,
                AreaSqMiles = c.AreaSqMiles,
                CentroidLat = c.CentroidLat,
                CentroidLng = c.CentroidLng,
                RiskScore = c.RiskScore,
                RiskRating = c.RiskRating,
                ExpectedAnnualLossUsd = c.ExpectedAnnualLossUsd,
                SocialVulnerability = c.SocialVulnerability,
                CommunityResilience = c.CommunityResilience,
                PrimaryHazard = c.PrimaryHazard,
                Hazards = c.Hazards.Select(h => new CountyHazard
                {
                    CountyFips = c.Fips,
                    HazardType = h.HazardType,
                    RiskScore = h.RiskScore,
                    RiskRating = h.RiskRating,
                    ExpectedAnnualLossUsd = h.ExpectedAnnualLossUsd,
                    AnnualizedFrequency = h.AnnualizedFrequency
                }).ToList(),
                Disasters = c.Disasters.Select(d => new DisasterDeclaration
                {
                    CountyFips = c.Fips,
                    DisasterNumber = d.DisasterNumber,
                    DeclarationType = d.DeclarationType,
                    IncidentType = d.IncidentType,
                    Title = d.Title,
                    DeclarationDateUtc = d.DeclarationDateUtc,
                    IncidentBeginDateUtc = d.IncidentBeginDateUtc,
                    IncidentEndDateUtc = d.IncidentEndDateUtc,
                    IhProgramDeclared = d.IhProgramDeclared,
                    IaProgramDeclared = d.IaProgramDeclared,
                    PaProgramDeclared = d.PaProgramDeclared,
                    HmProgramDeclared = d.HmProgramDeclared,
                    FemaObligatedUsd = d.FemaObligatedUsd
                }).ToList()
            }).ToList();

            await db.Counties.AddRangeAsync(counties);
            await db.SaveChangesAsync();

            var projects = payload.Projects.Select(p => new MitigationProject
            {
                ProjectCode = p.ProjectCode,
                CountyFips = p.CountyFips,
                Title = p.Title,
                Description = p.Description,
                HazardType = p.HazardType,
                FundingProgram = p.FundingProgram,
                Status = p.Status,
                EstimatedCostUsd = p.EstimatedCostUsd,
                FederalShareUsd = p.FederalShareUsd,
                BenefitCostRatio = p.BenefitCostRatio,
                PercentComplete = p.PercentComplete,
                LeadAgency = p.LeadAgency,
                TargetCompletionDateUtc = p.TargetCompletionDateUtc,
                CreatedByEmail = p.CreatedByEmail
            }).ToList();

            await db.MitigationProjects.AddRangeAsync(projects);

            db.AuditLogs.Add(new AuditLog
            {
                TimestampUtc = DateTime.UtcNow,
                ActorEmail = "system@ncem.gov",
                ActorName = "System Seeder",
                ActorRole = Roles.Admin,
                Action = "DatabaseSeeded",
                EntityType = "System",
                EntityId = "NC-100",
                Summary = $"Seeded {counties.Count} North Carolina counties, OpenFEMA disaster declarations, and {projects.Count} mitigation projects.",
                IpAddress = "127.0.0.1"
            });

            await db.SaveChangesAsync();
            logger.LogInformation("Seeded {CountyCount} NC counties and {ProjectCount} mitigation projects.", counties.Count, projects.Count);
        }

        await SeedCountyPlansAsync(db, logger);
    }

    private static async Task EnsureCountyPlansTableAsync(HazardRiskDbContext db)
    {
        if (db.Database.IsSqlite())
        {
            await db.Database.ExecuteSqlRawAsync("""
                CREATE TABLE IF NOT EXISTS "CountyPlans" (
                    "Id" TEXT NOT NULL CONSTRAINT "PK_CountyPlans" PRIMARY KEY,
                    "CountyFips" TEXT NOT NULL,
                    "PlanTitle" TEXT NOT NULL,
                    "Status" TEXT NOT NULL,
                    "AdoptionDateUtc" TEXT NULL,
                    "ExpirationDateUtc" TEXT NULL,
                    "PlanCoordinator" TEXT NOT NULL,
                    "ExecutiveSummary" TEXT NOT NULL,
                    "UpdatedByEmail" TEXT NOT NULL,
                    "UpdatedAtUtc" TEXT NOT NULL,
                    CONSTRAINT "FK_CountyPlans_Counties_CountyFips" FOREIGN KEY ("CountyFips") REFERENCES "Counties" ("Fips") ON DELETE CASCADE
                );
                CREATE UNIQUE INDEX IF NOT EXISTS "IX_CountyPlans_CountyFips" ON "CountyPlans" ("CountyFips");
                CREATE INDEX IF NOT EXISTS "IX_CountyPlans_Status" ON "CountyPlans" ("Status");
                """);
        }
        else
        {
            await db.Database.ExecuteSqlRawAsync("""
                IF OBJECT_ID(N'dbo.CountyPlans', N'U') IS NULL
                BEGIN
                    CREATE TABLE [dbo].[CountyPlans] (
                        [Id]                UNIQUEIDENTIFIER NOT NULL PRIMARY KEY DEFAULT NEWID(),
                        [CountyFips]        CHAR(5)          NOT NULL UNIQUE,
                        [PlanTitle]         NVARCHAR(180)    NOT NULL,
                        [Status]            NVARCHAR(32)     NOT NULL,
                        [AdoptionDateUtc]   DATETIME2(3)     NULL,
                        [ExpirationDateUtc] DATETIME2(3)     NULL,
                        [PlanCoordinator]   NVARCHAR(140)    NOT NULL,
                        [ExecutiveSummary]  NVARCHAR(2000)   NOT NULL,
                        [UpdatedByEmail]    NVARCHAR(200)    NOT NULL,
                        [UpdatedAtUtc]      DATETIME2(3)     NOT NULL DEFAULT SYSUTCDATETIME(),
                        CONSTRAINT [FK_CountyPlans_Counties] FOREIGN KEY ([CountyFips])
                            REFERENCES [dbo].[Counties] ([Fips]) ON DELETE CASCADE
                    );
                    CREATE INDEX [IX_CountyPlans_Status] ON [dbo].[CountyPlans] ([Status]);
                END
                """);
        }
    }

    private static async Task SeedCountyPlansAsync(HazardRiskDbContext db, ILogger logger)
    {
        if (await db.CountyPlans.AnyAsync())
        {
            return;
        }

        var counties = await db.Counties
            .AsNoTracking()
            .OrderBy(c => c.Fips)
            .ToListAsync();

        if (counties.Count == 0)
        {
            return;
        }

        var plans = counties.Select((c, idx) =>
        {
            var status = (idx % 7) switch
            {
                0 => "Under Review",
                5 => "Draft",
                _ => "Approved"
            };
            var adopted = status == "Draft"
                ? (DateTime?)null
                : new DateTime(2022 + (idx % 4), 1 + (idx % 12), 15, 0, 0, 0, DateTimeKind.Utc);
            var expires = adopted?.AddYears(5)
                ?? new DateTime(2027, 6 + (idx % 6), 30, 0, 0, 0, DateTimeKind.Utc);

            return new CountyPlan
            {
                CountyFips = c.Fips,
                PlanTitle = $"{c.Name} County Hazard Mitigation Plan (5-Year Cycle)",
                Status = status,
                AdoptionDateUtc = adopted,
                ExpirationDateUtc = expires,
                PlanCoordinator = $"{c.Name} County Emergency Management",
                ExecutiveSummary = $"FEMA DMA 2000-aligned mitigation plan for {c.Name} County ({c.Region} Region), prioritizing {c.PrimaryHazard} risk reduction, critical facility resilience, and grant readiness (Composite NRI Score {c.RiskScore:F1}).",
                UpdatedByEmail = "analyst@ncem.gov",
                UpdatedAtUtc = DateTime.UtcNow
            };
        }).ToList();

        await db.CountyPlans.AddRangeAsync(plans);
        await db.SaveChangesAsync();
        logger.LogInformation("Seeded {PlanCount} NC county hazard mitigation plans.", plans.Count);
    }

    private sealed class SeedRoot
    {
        public List<SeedCounty> Counties { get; set; } = [];
        public List<SeedProject> Projects { get; set; } = [];
    }

    private sealed class SeedCounty
    {
        public string Fips { get; set; } = string.Empty;
        public string Name { get; set; } = string.Empty;
        public string Region { get; set; } = string.Empty;
        public int Population { get; set; }
        public decimal BuildingValueUsd { get; set; }
        public decimal AreaSqMiles { get; set; }
        public decimal CentroidLat { get; set; }
        public decimal CentroidLng { get; set; }
        public decimal RiskScore { get; set; }
        public string RiskRating { get; set; } = string.Empty;
        public decimal ExpectedAnnualLossUsd { get; set; }
        public decimal SocialVulnerability { get; set; }
        public decimal CommunityResilience { get; set; }
        public string PrimaryHazard { get; set; } = string.Empty;
        public List<SeedHazard> Hazards { get; set; } = [];
        public List<SeedDisaster> Disasters { get; set; } = [];
    }

    private sealed class SeedHazard
    {
        public string HazardType { get; set; } = string.Empty;
        public decimal RiskScore { get; set; }
        public string RiskRating { get; set; } = string.Empty;
        public decimal ExpectedAnnualLossUsd { get; set; }
        public decimal AnnualizedFrequency { get; set; }
    }

    private sealed class SeedDisaster
    {
        public int DisasterNumber { get; set; }
        public string DeclarationType { get; set; } = "DR";
        public string IncidentType { get; set; } = string.Empty;
        public string Title { get; set; } = string.Empty;
        public DateTime DeclarationDateUtc { get; set; }
        public DateTime? IncidentBeginDateUtc { get; set; }
        public DateTime? IncidentEndDateUtc { get; set; }
        public bool IhProgramDeclared { get; set; }
        public bool IaProgramDeclared { get; set; }
        public bool PaProgramDeclared { get; set; }
        public bool HmProgramDeclared { get; set; }
        public decimal FemaObligatedUsd { get; set; }
    }

    private sealed class SeedProject
    {
        public string ProjectCode { get; set; } = string.Empty;
        public string CountyFips { get; set; } = string.Empty;
        public string Title { get; set; } = string.Empty;
        public string Description { get; set; } = string.Empty;
        public string HazardType { get; set; } = string.Empty;
        public string FundingProgram { get; set; } = string.Empty;
        public string Status { get; set; } = string.Empty;
        public decimal EstimatedCostUsd { get; set; }
        public decimal FederalShareUsd { get; set; }
        public decimal BenefitCostRatio { get; set; }
        public int PercentComplete { get; set; }
        public string LeadAgency { get; set; } = string.Empty;
        public DateTime? TargetCompletionDateUtc { get; set; }
        public string CreatedByEmail { get; set; } = string.Empty;
    }
}
