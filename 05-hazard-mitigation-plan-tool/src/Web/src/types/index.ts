export type UserRole = 'Viewer' | 'Analyst' | 'Admin';

export interface CurrentUser {
  email: string;
  displayName: string;
  role: UserRole;
  department: string;
  authMode: string;
}

export interface UserRoleAssignment {
  id: string;
  email: string;
  displayName: string;
  role: UserRole;
  department: string;
  isActive: boolean;
  updatedAtUtc: string;
}

export interface CountySummary {
  fips: string;
  name: string;
  region: 'Coastal Plain' | 'Piedmont' | 'Mountains' | string;
  population: number;
  buildingValueUsd: number;
  areaSqMiles: number;
  centroidLat: number;
  centroidLng: number;
  riskScore: number;
  riskRating: string;
  expectedAnnualLossUsd: number;
  socialVulnerability: number;
  communityResilience: number;
  primaryHazard: string;
  disasterCount: number;
  activeProjectCount: number;
  selectedHazardScore: number | null;
}

export interface CountyHazard {
  id: number;
  hazardType: string;
  riskScore: number;
  riskRating: string;
  expectedAnnualLossUsd: number;
  annualizedFrequency: number;
}

export interface DisasterDeclaration {
  id: number;
  disasterNumber: number;
  declarationType: string;
  incidentType: string;
  title: string;
  declarationDateUtc: string;
  incidentBeginDateUtc: string | null;
  incidentEndDateUtc: string | null;
  ihProgramDeclared: boolean;
  iaProgramDeclared: boolean;
  paProgramDeclared: boolean;
  hmProgramDeclared: boolean;
  femaObligatedUsd: number;
}

export interface MitigationProject {
  id: string;
  projectCode: string;
  countyFips: string;
  countyName: string;
  title: string;
  description: string;
  hazardType: string;
  fundingProgram: string;
  status: string;
  estimatedCostUsd: number;
  federalShareUsd: number;
  benefitCostRatio: number;
  percentComplete: number;
  leadAgency: string;
  targetCompletionDateUtc: string | null;
  createdByEmail: string;
  createdAtUtc: string;
  updatedAtUtc: string;
}

export interface CountyDetail {
  fips: string;
  name: string;
  region: string;
  population: number;
  buildingValueUsd: number;
  areaSqMiles: number;
  centroidLat: number;
  centroidLng: number;
  riskScore: number;
  riskRating: string;
  expectedAnnualLossUsd: number;
  socialVulnerability: number;
  communityResilience: number;
  primaryHazard: string;
  hazards: CountyHazard[];
  disasters: DisasterDeclaration[];
  mitigationProjects: MitigationProject[];
}

export interface StatewideStats {
  totalCounties: number;
  totalPopulation: number;
  totalExpectedAnnualLossUsd: number;
  averageRiskScore: number;
  veryHighRiskCounties: number;
  relativelyHighRiskCounties: number;
  totalDisasterDeclarations: number;
  totalMitigationProjects: number;
  totalMitigationFundingUsd: number;
}

export interface RegionalRiskBreakdown {
  region: string;
  countyCount: number;
  avgRiskScore: number;
  totalPopulation: number;
  totalExpectedAnnualLossUsd: number;
  totalDisasters: number;
}

export interface YearlyDisasterCount {
  year: number;
  declarationCount: number;
  distinctDisasters: number;
  totalObligatedUsd: number;
}

export interface IncidentTypeSummary {
  incidentType: string;
  declarationCount: number;
  totalObligatedUsd: number;
}

export interface ProgramFundingSummary {
  fundingProgram: string;
  projectCount: number;
  totalCostUsd: number;
  avgBenefitCostRatio: number;
}

export interface StatusCount {
  status: string;
  projectCount: number;
  totalCostUsd: number;
}

export interface StatewideAnalytics {
  regions: RegionalRiskBreakdown[];
  topRiskCounties: CountySummary[];
  disastersByYear: YearlyDisasterCount[];
  topIncidentTypes: IncidentTypeSummary[];
  mitigationByProgram: ProgramFundingSummary[];
  mitigationByStatus: StatusCount[];
}

export type PlanStatus = 'Draft' | 'Under Review' | 'Approved';

export interface CountyPlanSummary {
  id: string;
  countyFips: string;
  countyName: string;
  region: string;
  countyRiskScore: number;
  countyRiskRating: string;
  primaryHazard: string;
  planTitle: string;
  status: PlanStatus;
  adoptionDateUtc: string | null;
  expirationDateUtc: string | null;
  planCoordinator: string;
  linkedActionCount: number;
  updatedAtUtc: string;
}

export interface CountyPlanDetail {
  id: string;
  countyFips: string;
  countyName: string;
  region: string;
  countyRiskScore: number;
  countyRiskRating: string;
  expectedAnnualLossUsd: number;
  primaryHazard: string;
  planTitle: string;
  status: PlanStatus;
  adoptionDateUtc: string | null;
  expirationDateUtc: string | null;
  planCoordinator: string;
  executiveSummary: string;
  updatedByEmail: string;
  updatedAtUtc: string;
  hazardSections: CountyHazard[];
  linkedMitigationActions: MitigationProject[];
}

export const PLAN_STATUSES: PlanStatus[] = ['Draft', 'Under Review', 'Approved'];

export interface AuditLogEntry {
  id: number;
  timestampUtc: string;
  actorEmail: string;
  actorName: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
  detailsJson: string | null;
  ipAddress: string | null;
}

export interface NcCountyFeature {
  type: 'Feature';
  id: string;
  properties: {
    fips: string;
    name: string;
    lsad: string;
    censusArea: number;
  };
  geometry: {
    type: 'Polygon' | 'MultiPolygon';
    coordinates: number[][][] | number[][][][];
  };
}

export interface NcCountyFeatureCollection {
  type: 'FeatureCollection';
  features: NcCountyFeature[];
}

export type MapMetric =
  | 'Composite'
  | 'SocialVulnerability'
  | 'CommunityResilience'
  | 'Hurricane'
  | 'Riverine Flooding'
  | 'Coastal Flooding'
  | 'Severe Thunderstorm'
  | 'Tornado'
  | 'Wildfire'
  | 'Winter Weather'
  | 'Heat Wave'
  | 'Drought'
  | 'Landslide';

export const HAZARD_OPTIONS = [
  'Hurricane',
  'Riverine Flooding',
  'Coastal Flooding',
  'Severe Thunderstorm',
  'Tornado',
  'Wildfire',
  'Winter Weather',
  'Heat Wave',
  'Drought',
  'Landslide'
] as const;

export const PROJECT_STATUSES = [
  'Proposed',
  'Under Review',
  'Approved',
  'In Progress',
  'Completed',
  'On Hold'
] as const;

export const FUNDING_PROGRAMS = [
  'HMGP',
  'BRIC',
  'FMA',
  'State Grant'
] as const;
