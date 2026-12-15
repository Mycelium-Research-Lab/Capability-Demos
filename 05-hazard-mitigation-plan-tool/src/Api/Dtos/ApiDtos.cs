using System.ComponentModel.DataAnnotations;

namespace HazardRiskExplorer.Api.Dtos;

public sealed record CurrentUserDto(
    string Email,
    string DisplayName,
    string Role,
    string Department,
    string AuthMode);

public sealed record CountySummaryDto(
    string Fips,
    string Name,
    string Region,
    int Population,
    decimal BuildingValueUsd,
    decimal AreaSqMiles,
    decimal CentroidLat,
    decimal CentroidLng,
    decimal RiskScore,
    string RiskRating,
    decimal ExpectedAnnualLossUsd,
    decimal SocialVulnerability,
    decimal CommunityResilience,
    string PrimaryHazard,
    int DisasterCount,
    int ActiveProjectCount,
    decimal? SelectedHazardScore);

public sealed record CountyHazardDto(
    int Id,
    string HazardType,
    decimal RiskScore,
    string RiskRating,
    decimal ExpectedAnnualLossUsd,
    decimal AnnualizedFrequency);

public sealed record DisasterDeclarationDto(
    int Id,
    int DisasterNumber,
    string DeclarationType,
    string IncidentType,
    string Title,
    DateTime DeclarationDateUtc,
    DateTime? IncidentBeginDateUtc,
    DateTime? IncidentEndDateUtc,
    bool IhProgramDeclared,
    bool IaProgramDeclared,
    bool PaProgramDeclared,
    bool HmProgramDeclared,
    decimal FemaObligatedUsd);

public sealed record MitigationProjectDto(
    Guid Id,
    string ProjectCode,
    string CountyFips,
    string CountyName,
    string Title,
    string Description,
    string HazardType,
    string FundingProgram,
    string Status,
    decimal EstimatedCostUsd,
    decimal FederalShareUsd,
    decimal BenefitCostRatio,
    int PercentComplete,
    string LeadAgency,
    DateTime? TargetCompletionDateUtc,
    string CreatedByEmail,
    DateTime CreatedAtUtc,
    DateTime UpdatedAtUtc);

public sealed record CountyDetailDto(
    string Fips,
    string Name,
    string Region,
    int Population,
    decimal BuildingValueUsd,
    decimal AreaSqMiles,
    decimal CentroidLat,
    decimal CentroidLng,
    decimal RiskScore,
    string RiskRating,
    decimal ExpectedAnnualLossUsd,
    decimal SocialVulnerability,
    decimal CommunityResilience,
    string PrimaryHazard,
    List<CountyHazardDto> Hazards,
    List<DisasterDeclarationDto> Disasters,
    List<MitigationProjectDto> MitigationProjects);

public sealed record CreateMitigationProjectRequest(
    [Required, MaxLength(5)] string CountyFips,
    [Required, MaxLength(180)] string Title,
    [Required, MaxLength(1000)] string Description,
    [Required, MaxLength(64)] string HazardType,
    [Required, MaxLength(40)] string FundingProgram,
    [Required, MaxLength(32)] string Status,
    [Range(1000, 1_000_000_000)] decimal EstimatedCostUsd,
    [Range(0, 1_000_000_000)] decimal FederalShareUsd,
    [Range(0.1, 100)] decimal BenefitCostRatio,
    [Range(0, 100)] int PercentComplete,
    [Required, MaxLength(120)] string LeadAgency,
    DateTime? TargetCompletionDateUtc);

public sealed record UpdateMitigationProjectRequest(
    [Required, MaxLength(180)] string Title,
    [Required, MaxLength(1000)] string Description,
    [Required, MaxLength(64)] string HazardType,
    [Required, MaxLength(40)] string FundingProgram,
    [Required, MaxLength(32)] string Status,
    [Range(1000, 1_000_000_000)] decimal EstimatedCostUsd,
    [Range(0, 1_000_000_000)] decimal FederalShareUsd,
    [Range(0.1, 100)] decimal BenefitCostRatio,
    [Range(0, 100)] int PercentComplete,
    [Required, MaxLength(120)] string LeadAgency,
    DateTime? TargetCompletionDateUtc);

public sealed record AuditLogDto(
    long Id,
    DateTime TimestampUtc,
    string ActorEmail,
    string ActorName,
    string ActorRole,
    string Action,
    string EntityType,
    string EntityId,
    string Summary,
    string? DetailsJson,
    string? IpAddress);

public sealed record UserRoleDto(
    Guid Id,
    string Email,
    string DisplayName,
    string Role,
    string Department,
    bool IsActive,
    DateTime UpdatedAtUtc);

public sealed record UpsertUserRoleRequest(
    [Required, EmailAddress, MaxLength(200)] string Email,
    [Required, MaxLength(140)] string DisplayName,
    [Required, MaxLength(24)] string Role,
    [Required, MaxLength(120)] string Department,
    bool IsActive);

public sealed record StatewideStatsDto(
    int TotalCounties,
    long TotalPopulation,
    decimal TotalExpectedAnnualLossUsd,
    decimal AverageRiskScore,
    int VeryHighRiskCounties,
    int RelativelyHighRiskCounties,
    int TotalDisasterDeclarations,
    int TotalMitigationProjects,
    decimal TotalMitigationFundingUsd);

public sealed record RegionalRiskBreakdownDto(
    string Region,
    int CountyCount,
    decimal AvgRiskScore,
    long TotalPopulation,
    decimal TotalExpectedAnnualLossUsd,
    int TotalDisasters);

public sealed record YearlyDisasterCountDto(
    int Year,
    int DeclarationCount,
    int DistinctDisasters,
    decimal TotalObligatedUsd);

public sealed record IncidentTypeSummaryDto(
    string IncidentType,
    int DeclarationCount,
    decimal TotalObligatedUsd);

public sealed record ProgramFundingSummaryDto(
    string FundingProgram,
    int ProjectCount,
    decimal TotalCostUsd,
    decimal AvgBenefitCostRatio);

public sealed record StatusCountDto(
    string Status,
    int ProjectCount,
    decimal TotalCostUsd);

public sealed record CountyPlanSummaryDto(
    Guid Id,
    string CountyFips,
    string CountyName,
    string Region,
    decimal CountyRiskScore,
    string CountyRiskRating,
    string PrimaryHazard,
    string PlanTitle,
    string Status,
    DateTime? AdoptionDateUtc,
    DateTime? ExpirationDateUtc,
    string PlanCoordinator,
    int LinkedActionCount,
    DateTime UpdatedAtUtc);

public sealed record CountyPlanDetailDto(
    Guid Id,
    string CountyFips,
    string CountyName,
    string Region,
    decimal CountyRiskScore,
    string CountyRiskRating,
    decimal ExpectedAnnualLossUsd,
    string PrimaryHazard,
    string PlanTitle,
    string Status,
    DateTime? AdoptionDateUtc,
    DateTime? ExpirationDateUtc,
    string PlanCoordinator,
    string ExecutiveSummary,
    string UpdatedByEmail,
    DateTime UpdatedAtUtc,
    List<CountyHazardDto> HazardSections,
    List<MitigationProjectDto> LinkedMitigationActions);

public sealed record UpdateCountyPlanRequest(
    [Required, MaxLength(180)] string PlanTitle,
    [Required, MaxLength(32)] string Status,
    DateTime? AdoptionDateUtc,
    DateTime? ExpirationDateUtc,
    [Required, MaxLength(140)] string PlanCoordinator,
    [Required, MaxLength(2000)] string ExecutiveSummary);

public sealed record StatewideAnalyticsDto(
    List<RegionalRiskBreakdownDto> Regions,
    List<CountySummaryDto> TopRiskCounties,
    List<YearlyDisasterCountDto> DisastersByYear,
    List<IncidentTypeSummaryDto> TopIncidentTypes,
    List<ProgramFundingSummaryDto> MitigationByProgram,
    List<StatusCountDto> MitigationByStatus);
