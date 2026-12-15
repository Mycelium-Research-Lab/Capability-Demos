import {
  CountyDetail,
  CountyHazard,
  CountyPlanDetail,
  CountyPlanSummary,
  CountySummary,
  CurrentUser,
  DisasterDeclaration,
  MitigationProject,
  StatewideAnalytics,
  StatewideStats,
  UserRoleAssignment
} from '../types';
import { buildCountyPlanDocx } from './staticDocx';
import { buildCountyPdf, buildStatewidePdf } from './staticPdf';

export const STATIC_READ_ONLY =
  'This published copy is read-only. SQL Server, Entra ID, and edits run on the local stack.';

export function isStaticDemo(): boolean {
  return import.meta.env.VITE_STATIC_DEMO === 'true';
}

export const STATIC_PERSONAS: UserRoleAssignment[] = [
  {
    id: '11111111-1111-4111-8111-111111111111',
    email: 'viewer@ncem.gov',
    displayName: 'Jordan Avery (NCEM Viewer)',
    role: 'Viewer',
    department: 'NC Emergency Management - Public Risk Outreach',
    isActive: true,
    updatedAtUtc: '2026-12-11T00:00:00.000Z'
  },
  {
    id: '22222222-2222-4222-8222-222222222222',
    email: 'analyst@ncem.gov',
    displayName: 'Maya Lin (Hazard Mitigation Analyst)',
    role: 'Analyst',
    department: 'NC Emergency Management - Mitigation Division',
    isActive: true,
    updatedAtUtc: '2026-12-11T00:00:00.000Z'
  },
  {
    id: '33333333-3333-4333-8333-333333333333',
    email: 'admin@ncem.gov',
    displayName: 'David Vance (State Risk Administrator)',
    role: 'Admin',
    department: 'NC Department of Public Safety - Risk Governance',
    isActive: true,
    updatedAtUtc: '2026-12-11T00:00:00.000Z'
  }
];

export function staticUser(email: string): CurrentUser {
  const persona = STATIC_PERSONAS.find((item) => item.email === email) ?? STATIC_PERSONAS[0];
  return {
    email: persona.email,
    displayName: persona.displayName,
    role: persona.role,
    department: persona.department,
    authMode: 'PublishedSeed'
  };
}

interface SeedHazard {
  hazardType: string;
  riskScore: number;
  riskRating: string;
  expectedAnnualLossUsd: number;
  annualizedFrequency: number;
}

interface SeedDisaster {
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

interface SeedCounty {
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
  hazards: SeedHazard[];
  disasters: SeedDisaster[];
}

interface SeedProject {
  projectCode: string;
  countyFips: string;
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
}

interface SeedFile {
  counties: SeedCounty[];
  projects: SeedProject[];
}

let seedPromise: Promise<SeedFile> | null = null;

function loadSeed(): Promise<SeedFile> {
  if (!seedPromise) {
    const base = import.meta.env.BASE_URL || '/';
    seedPromise = fetch(`${base}static-demo/bundle.json`).then(async (res) => {
      if (!res.ok) throw new Error('The published county seed did not load.');
      return res.json() as Promise<SeedFile>;
    });
  }
  return seedPromise;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function countyName(seed: SeedFile, fips: string): string {
  return seed.counties.find((county) => county.fips === fips)?.name ?? '';
}

function projectsFor(seed: SeedFile): MitigationProject[] {
  return seed.projects
    .map((project) => ({
      id: project.projectCode,
      projectCode: project.projectCode,
      countyFips: project.countyFips,
      countyName: countyName(seed, project.countyFips),
      title: project.title,
      description: project.description,
      hazardType: project.hazardType,
      fundingProgram: project.fundingProgram,
      status: project.status,
      estimatedCostUsd: project.estimatedCostUsd,
      federalShareUsd: project.federalShareUsd,
      benefitCostRatio: project.benefitCostRatio,
      percentComplete: project.percentComplete,
      leadAgency: project.leadAgency,
      targetCompletionDateUtc: project.targetCompletionDateUtc,
      createdByEmail: project.createdByEmail,
      createdAtUtc: '2026-01-01T00:00:00.000Z',
      updatedAtUtc: '2026-01-01T00:00:00.000Z'
    }))
    .sort((a, b) => a.projectCode.localeCompare(b.projectCode));
}

function activeProjectCount(projects: MitigationProject[], fips: string): number {
  return projects.filter((project) => project.countyFips === fips && project.status !== 'Completed').length;
}

function hazardScore(county: SeedCounty, hazard: string | null): number | null {
  if (!hazard) return null;
  const match = county.hazards.find((item) => item.hazardType.toLowerCase() === hazard.toLowerCase());
  return match ? match.riskScore : 0;
}

function summaries(seed: SeedFile, params: URLSearchParams): CountySummary[] {
  const region = params.get('region');
  const search = (params.get('search') || '').trim().toLowerCase();
  const hazardParam = params.get('hazard');
  const hazard =
    !hazardParam || hazardParam.toLowerCase() === 'composite' ? null : hazardParam;
  const projects = projectsFor(seed);
  return seed.counties
    .filter((county) => {
      if (region && region.toLowerCase() !== 'all' && county.region !== region) return false;
      if (!search) return true;
      return county.name.toLowerCase().includes(search) || county.fips.includes(search);
    })
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((county) => ({
      fips: county.fips,
      name: county.name,
      region: county.region,
      population: county.population,
      buildingValueUsd: county.buildingValueUsd,
      areaSqMiles: county.areaSqMiles,
      centroidLat: county.centroidLat,
      centroidLng: county.centroidLng,
      riskScore: county.riskScore,
      riskRating: county.riskRating,
      expectedAnnualLossUsd: county.expectedAnnualLossUsd,
      socialVulnerability: county.socialVulnerability,
      communityResilience: county.communityResilience,
      primaryHazard: county.primaryHazard,
      disasterCount: county.disasters.length,
      activeProjectCount: activeProjectCount(projects, county.fips),
      selectedHazardScore: hazardScore(county, hazard)
    }));
}

function stats(seed: SeedFile): StatewideStats {
  const projects = projectsFor(seed);
  const counties = seed.counties;
  const totalPopulation = counties.reduce((sum, county) => sum + county.population, 0);
  const totalLoss = counties.reduce((sum, county) => sum + county.expectedAnnualLossUsd, 0);
  const average =
    counties.length === 0
      ? 0
      : round2(counties.reduce((sum, county) => sum + county.riskScore, 0) / counties.length);
  return {
    totalCounties: counties.length,
    totalPopulation,
    totalExpectedAnnualLossUsd: totalLoss,
    averageRiskScore: average,
    veryHighRiskCounties: counties.filter((county) => county.riskRating === 'Very High').length,
    relativelyHighRiskCounties: counties.filter((county) => county.riskRating === 'Relatively High').length,
    totalDisasterDeclarations: counties.reduce((sum, county) => sum + county.disasters.length, 0),
    totalMitigationProjects: projects.length,
    totalMitigationFundingUsd: projects.reduce((sum, project) => sum + project.estimatedCostUsd, 0)
  };
}

function toHazards(county: SeedCounty): CountyHazard[] {
  return county.hazards
    .map((hazard, index) => ({
      id: index + 1,
      hazardType: hazard.hazardType,
      riskScore: hazard.riskScore,
      riskRating: hazard.riskRating,
      expectedAnnualLossUsd: hazard.expectedAnnualLossUsd,
      annualizedFrequency: hazard.annualizedFrequency
    }))
    .sort((a, b) => b.riskScore - a.riskScore);
}

function toDisasters(county: SeedCounty): DisasterDeclaration[] {
  return county.disasters
    .map((disaster, index) => ({
      id: index + 1,
      disasterNumber: disaster.disasterNumber,
      declarationType: disaster.declarationType,
      incidentType: disaster.incidentType,
      title: disaster.title,
      declarationDateUtc: disaster.declarationDateUtc,
      incidentBeginDateUtc: disaster.incidentBeginDateUtc,
      incidentEndDateUtc: disaster.incidentEndDateUtc,
      ihProgramDeclared: disaster.ihProgramDeclared,
      iaProgramDeclared: disaster.iaProgramDeclared,
      paProgramDeclared: disaster.paProgramDeclared,
      hmProgramDeclared: disaster.hmProgramDeclared,
      femaObligatedUsd: disaster.femaObligatedUsd
    }))
    .sort((a, b) => b.declarationDateUtc.localeCompare(a.declarationDateUtc));
}

function detailFor(seed: SeedFile, fips: string): CountyDetail {
  const county = seed.counties.find((item) => item.fips === fips);
  if (!county) {
    throw new Error(`North Carolina county with FIPS '${fips}' was not found.`);
  }
  return {
    fips: county.fips,
    name: county.name,
    region: county.region,
    population: county.population,
    buildingValueUsd: county.buildingValueUsd,
    areaSqMiles: county.areaSqMiles,
    centroidLat: county.centroidLat,
    centroidLng: county.centroidLng,
    riskScore: county.riskScore,
    riskRating: county.riskRating,
    expectedAnnualLossUsd: county.expectedAnnualLossUsd,
    socialVulnerability: county.socialVulnerability,
    communityResilience: county.communityResilience,
    primaryHazard: county.primaryHazard,
    hazards: toHazards(county),
    disasters: toDisasters(county),
    mitigationProjects: projectsFor(seed).filter((project) => project.countyFips === fips)
  };
}

function compare(seed: SeedFile, fips: string): CountyDetail[] {
  const codes = [...new Set(fips.split(',').map((item) => item.trim()).filter(Boolean))].slice(0, 4);
  if (codes.length === 0) {
    throw new Error('Provide 1 to 4 comma-separated county FIPS codes.');
  }
  const rows = codes
    .filter((code) => seed.counties.some((county) => county.fips === code))
    .map((code) => detailFor(seed, code));
  if (rows.length === 0) {
    throw new Error('No matching North Carolina counties were found.');
  }
  return rows;
}

function analytics(seed: SeedFile): StatewideAnalytics {
  const rows = summaries(seed, new URLSearchParams());
  const regions = [...new Set(rows.map((row) => row.region))]
    .map((region) => {
      const group = rows.filter((row) => row.region === region);
      return {
        region,
        countyCount: group.length,
        avgRiskScore: round2(group.reduce((sum, row) => sum + row.riskScore, 0) / group.length),
        totalPopulation: group.reduce((sum, row) => sum + row.population, 0),
        totalExpectedAnnualLossUsd: group.reduce((sum, row) => sum + row.expectedAnnualLossUsd, 0),
        totalDisasters: group.reduce((sum, row) => sum + row.disasterCount, 0)
      };
    })
    .sort((a, b) => b.avgRiskScore - a.avgRiskScore);

  const disasters = seed.counties.flatMap((county) => county.disasters);
  const years = [...new Set(disasters.map((disaster) => disaster.declarationDateUtc.slice(0, 4)))].sort();
  const disastersByYear = years.map((year) => {
    const group = disasters.filter((disaster) => disaster.declarationDateUtc.startsWith(year));
    return {
      year: Number(year),
      declarationCount: group.length,
      distinctDisasters: new Set(group.map((disaster) => disaster.disasterNumber)).size,
      totalObligatedUsd: group.reduce((sum, disaster) => sum + disaster.femaObligatedUsd, 0)
    };
  });

  const incidentTypes = [...new Set(disasters.map((disaster) => disaster.incidentType))];
  const topIncidentTypes = incidentTypes
    .map((incidentType) => {
      const group = disasters.filter((disaster) => disaster.incidentType === incidentType);
      return {
        incidentType,
        declarationCount: group.length,
        totalObligatedUsd: group.reduce((sum, disaster) => sum + disaster.femaObligatedUsd, 0)
      };
    })
    .sort((a, b) => b.declarationCount - a.declarationCount)
    .slice(0, 8);

  const projects = projectsFor(seed);
  const programs = [...new Set(projects.map((project) => project.fundingProgram))];
  const mitigationByProgram = programs
    .map((fundingProgram) => {
      const group = projects.filter((project) => project.fundingProgram === fundingProgram);
      return {
        fundingProgram,
        projectCount: group.length,
        totalCostUsd: group.reduce((sum, project) => sum + project.estimatedCostUsd, 0),
        avgBenefitCostRatio: round2(
          group.reduce((sum, project) => sum + project.benefitCostRatio, 0) / group.length
        )
      };
    })
    .sort((a, b) => b.totalCostUsd - a.totalCostUsd);

  const statuses = [...new Set(projects.map((project) => project.status))];
  const mitigationByStatus = statuses
    .map((status) => {
      const group = projects.filter((project) => project.status === status);
      return {
        status,
        projectCount: group.length,
        totalCostUsd: group.reduce((sum, project) => sum + project.estimatedCostUsd, 0)
      };
    })
    .sort((a, b) => b.projectCount - a.projectCount);

  return {
    regions,
    topRiskCounties: [...rows].sort((a, b) => b.riskScore - a.riskScore || a.name.localeCompare(b.name)).slice(0, 10),
    disastersByYear,
    topIncidentTypes,
    mitigationByProgram,
    mitigationByStatus
  };
}

function planStatus(index: number): CountyPlanSummary['status'] {
  if (index % 7 === 0) return 'Under Review';
  if (index % 7 === 5) return 'Draft';
  return 'Approved';
}

function planDates(index: number, status: CountyPlanSummary['status']) {
  if (status === 'Draft') {
    const month = 5 + (index % 6);
    return {
      adoptionDateUtc: null,
      expirationDateUtc: new Date(Date.UTC(2027, month, 30)).toISOString()
    };
  }
  const adopted = new Date(Date.UTC(2022 + (index % 4), index % 12, 15));
  const expires = new Date(adopted);
  expires.setUTCFullYear(expires.getUTCFullYear() + 5);
  return {
    adoptionDateUtc: adopted.toISOString(),
    expirationDateUtc: expires.toISOString()
  };
}

function planRows(seed: SeedFile): CountyPlanDetail[] {
  const projects = projectsFor(seed);
  return [...seed.counties]
    .sort((a, b) => a.fips.localeCompare(b.fips))
    .map((county, index) => {
      const status = planStatus(index);
      const dates = planDates(index, status);
      return {
        id: `00000000-0000-4000-8000-${county.fips.padStart(12, '0')}`,
        countyFips: county.fips,
        countyName: county.name,
        region: county.region,
        countyRiskScore: county.riskScore,
        countyRiskRating: county.riskRating,
        expectedAnnualLossUsd: county.expectedAnnualLossUsd,
        primaryHazard: county.primaryHazard,
        planTitle: `${county.name} County Hazard Mitigation Plan (5-Year Cycle)`,
        status,
        adoptionDateUtc: dates.adoptionDateUtc,
        expirationDateUtc: dates.expirationDateUtc,
        planCoordinator: `${county.name} County Emergency Management`,
        executiveSummary: `FEMA DMA 2000-aligned mitigation plan for ${county.name} County (${county.region} Region), prioritizing ${county.primaryHazard} risk reduction, critical facility resilience, and grant readiness (Composite NRI Score ${county.riskScore.toFixed(1)}).`,
        updatedByEmail: 'analyst@ncem.gov',
        updatedAtUtc: '2026-12-11T00:00:00.000Z',
        hazardSections: toHazards(county),
        linkedMitigationActions: projects.filter((project) => project.countyFips === county.fips)
      };
    });
}

function planSummaries(seed: SeedFile, params: URLSearchParams): CountyPlanSummary[] {
  const status = params.get('status');
  const search = (params.get('search') || '').trim().toLowerCase();
  return planRows(seed)
    .filter((plan) => {
      if (status && status.toLowerCase() !== 'all' && plan.status !== status) return false;
      if (!search) return true;
      return (
        plan.planTitle.toLowerCase().includes(search) ||
        plan.countyName.toLowerCase().includes(search) ||
        plan.countyFips.includes(search)
      );
    })
    .map((plan) => ({
      id: plan.id,
      countyFips: plan.countyFips,
      countyName: plan.countyName,
      region: plan.region,
      countyRiskScore: plan.countyRiskScore,
      countyRiskRating: plan.countyRiskRating,
      primaryHazard: plan.primaryHazard,
      planTitle: plan.planTitle,
      status: plan.status,
      adoptionDateUtc: plan.adoptionDateUtc,
      expirationDateUtc: plan.expirationDateUtc,
      planCoordinator: plan.planCoordinator,
      linkedActionCount: plan.linkedMitigationActions.length,
      updatedAtUtc: plan.updatedAtUtc
    }));
}

function filteredProjects(seed: SeedFile, params: URLSearchParams): MitigationProject[] {
  const countyFips = params.get('countyFips');
  const status = params.get('status');
  const program = params.get('program');
  const search = (params.get('search') || '').trim().toLowerCase();
  return projectsFor(seed).filter((project) => {
    if (countyFips && project.countyFips !== countyFips) return false;
    if (status && status.toLowerCase() !== 'all' && project.status !== status) return false;
    if (program && program.toLowerCase() !== 'all' && project.fundingProgram !== program) return false;
    if (!search) return true;
    return (
      project.title.toLowerCase().includes(search) ||
      project.projectCode.toLowerCase().includes(search) ||
      project.countyName.toLowerCase().includes(search)
    );
  });
}

export async function staticApi(path: string, init?: RequestInit): Promise<unknown> {
  const method = (init?.method || 'GET').toUpperCase();
  if (method !== 'GET') {
    throw new Error(STATIC_READ_ONLY);
  }

  const url = new URL(path, 'http://static.local');
  const seed = await loadSeed();
  const pathname = url.pathname;

  if (pathname === '/api/counties/stats') return stats(seed);
  if (pathname === '/api/counties/analytics') return analytics(seed);
  if (pathname === '/api/counties/compare') return compare(seed, url.searchParams.get('fips') || '');
  if (pathname === '/api/counties') return summaries(seed, url.searchParams);

  const countyMatch = pathname.match(/^\/api\/counties\/(\d{5})$/);
  if (countyMatch) return detailFor(seed, countyMatch[1]);

  const planMatch = pathname.match(/^\/api\/county-plans\/(\d{5})$/);
  if (planMatch) {
    const plan = planRows(seed).find((item) => item.countyFips === planMatch[1]);
    if (!plan) throw new Error(`County plan for FIPS '${planMatch[1]}' was not found.`);
    return plan;
  }
  if (pathname === '/api/county-plans') return planSummaries(seed, url.searchParams);
  if (pathname === '/api/mitigation-projects') return filteredProjects(seed, url.searchParams);
  if (pathname === '/api/audit-logs') return [];
  if (pathname === '/api/admin/users') return STATIC_PERSONAS;
  if (pathname === '/api/auth/dev-personas') return STATIC_PERSONAS;
  if (pathname === '/api/auth/me') return staticUser(STATIC_PERSONAS[0].email);

  throw new Error('This published copy does not include that request.');
}

function publishedRequester(): string {
  try {
    const email = sessionStorage.getItem('hre_dev_user_email');
    return STATIC_PERSONAS.find((persona) => persona.email === email)?.displayName ?? 'Published seed viewer';
  } catch {
    return 'Published seed viewer';
  }
}

function generatedStamp(): string {
  return `${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC`;
}

function saveBytes(bytes: Uint8Array, filename: string, type: string) {
  const copy = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(copy).set(bytes);
  const blob = new Blob([copy], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export async function downloadStaticReport(path: string, filename: string): Promise<void> {
  const url = new URL(path, 'http://static.local');
  const seed = await loadSeed();
  const requestedBy = publishedRequester();
  const generatedAtUtc = generatedStamp();

  if (url.pathname === '/api/exports/statewide-report.pdf') {
    saveBytes(
      buildStatewidePdf(summaries(seed, new URLSearchParams()), projectsFor(seed), requestedBy, generatedAtUtc),
      filename,
      'application/pdf'
    );
    return;
  }

  const countyPdf = url.pathname.match(/^\/api\/exports\/counties\/(\d{5})\/report\.pdf$/);
  if (countyPdf) {
    saveBytes(buildCountyPdf(detailFor(seed, countyPdf[1]), requestedBy, generatedAtUtc), filename, 'application/pdf');
    return;
  }

  const planDocx = url.pathname.match(/^\/api\/exports\/counties\/(\d{5})\/plan\.docx$/);
  if (planDocx) {
    const plan = planRows(seed).find((item) => item.countyFips === planDocx[1]);
    if (!plan) throw new Error(`County plan for FIPS '${planDocx[1]}' was not found.`);
    const county = detailFor(seed, planDocx[1]);
    saveBytes(
      buildCountyPlanDocx(plan, county.disasters, requestedBy, generatedAtUtc),
      filename,
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    );
    return;
  }

  throw new Error(STATIC_READ_ONLY);
}

function csvCell(value: string | number): string {
  const text = String(value);
  if (/[",\n]/.test(text)) return `"${text.replaceAll('"', '""')}"`;
  return text;
}

export async function downloadStaticCountiesCsv(): Promise<void> {
  const seed = await loadSeed();
  const rows = summaries(seed, new URLSearchParams());
  const header = [
    'FIPS',
    'Name',
    'Region',
    'Population',
    'Risk score',
    'Risk rating',
    'Primary hazard',
    'Expected annual loss USD'
  ];
  const lines = [
    header.join(','),
    ...rows.map((row) =>
      [
        row.fips,
        row.name,
        row.region,
        row.population,
        row.riskScore,
        row.riskRating,
        row.primaryHazard,
        row.expectedAnnualLossUsd
      ]
        .map(csvCell)
        .join(',')
    )
  ];
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'nc-hazard-risk-100-counties.csv';
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
