import { describe, expect, it } from 'vitest';
import { buildCountyPlanDocx } from '../../src/Web/src/api/staticDocx';
import { buildCountyPdf, buildStatewidePdf } from '../../src/Web/src/api/staticPdf';
import { CountyDetail, CountyPlanDetail, CountySummary, DisasterDeclaration, MitigationProject } from '../../src/Web/src/types';

const disclaimer = 'Capability demo.';

const county: CountySummary = {
  fips: '37183',
  name: 'Wake',
  region: 'Piedmont',
  population: 1190275,
  buildingValueUsd: 1,
  areaSqMiles: 857,
  centroidLat: 35.8,
  centroidLng: -78.6,
  riskScore: 91.4,
  riskRating: 'Very High',
  expectedAnnualLossUsd: 125000000,
  socialVulnerability: 40,
  communityResilience: 70,
  primaryHazard: 'Severe Thunderstorm',
  disasterCount: 8,
  activeProjectCount: 1,
  selectedHazardScore: null
};

const project: MitigationProject = {
  id: 'HMGP-1',
  projectCode: 'HMGP-1',
  countyFips: '37183',
  countyName: 'Wake',
  title: 'Sample shelter retrofit',
  description: 'Sample project',
  hazardType: 'Severe Thunderstorm',
  fundingProgram: 'HMGP',
  status: 'In Progress',
  estimatedCostUsd: 2500000,
  federalShareUsd: 1800000,
  benefitCostRatio: 1.8,
  percentComplete: 40,
  leadAgency: 'Wake County',
  targetCompletionDateUtc: null,
  createdByEmail: 'analyst@ncem.gov',
  createdAtUtc: '2026-01-01T00:00:00.000Z',
  updatedAtUtc: '2026-01-01T00:00:00.000Z'
};

const disaster: DisasterDeclaration = {
  id: 1,
  disasterNumber: 4617,
  declarationType: 'DR',
  incidentType: 'Hurricane',
  title: 'Sample hurricane',
  declarationDateUtc: '2021-09-01T00:00:00.000Z',
  incidentBeginDateUtc: null,
  incidentEndDateUtc: null,
  ihProgramDeclared: false,
  iaProgramDeclared: false,
  paProgramDeclared: true,
  hmProgramDeclared: true,
  femaObligatedUsd: 1000000
};

const detail: CountyDetail = {
  ...county,
  hazards: [
    {
      id: 1,
      hazardType: 'Severe Thunderstorm',
      riskScore: 91.4,
      riskRating: 'Very High',
      expectedAnnualLossUsd: 125000000,
      annualizedFrequency: 1.2
    }
  ],
  disasters: [disaster],
  mitigationProjects: [project]
};

const plan: CountyPlanDetail = {
  id: 'plan-37183',
  countyFips: '37183',
  countyName: 'Wake',
  region: 'Piedmont',
  countyRiskScore: 91.4,
  countyRiskRating: 'Very High',
  expectedAnnualLossUsd: 125000000,
  primaryHazard: 'Severe Thunderstorm',
  planTitle: 'Wake County Hazard Mitigation Plan (5-Year Cycle)',
  status: 'Approved',
  adoptionDateUtc: '2024-01-15T00:00:00.000Z',
  expirationDateUtc: '2029-01-15T00:00:00.000Z',
  planCoordinator: 'Wake County Emergency Management',
  executiveSummary: 'Sample executive summary for Wake County.',
  updatedByEmail: 'analyst@ncem.gov',
  updatedAtUtc: '2026-12-11T00:00:00.000Z',
  hazardSections: detail.hazards,
  linkedMitigationActions: [project]
};

function text(bytes: Uint8Array): string {
  return new TextDecoder().decode(bytes);
}

describe('published Word and PDF exports', () => {
  it('builds a statewide PDF that names the county and the disclaimer', () => {
    const pdf = text(buildStatewidePdf([county], [project], 'Jordan Avery', '2026-12-14 17:00 UTC'));
    expect(pdf.startsWith('%PDF-1.4')).toBe(true);
    expect(pdf).toContain('Wake \\(37183\\)');
    expect(pdf).toContain(disclaimer);
    expect(pdf).toContain('%%EOF');
  });

  it('builds a county PDF with the hazard and disaster rows', () => {
    const pdf = text(buildCountyPdf(detail, 'Jordan Avery', '2026-12-14 17:00 UTC'));
    expect(pdf.startsWith('%PDF-1.4')).toBe(true);
    expect(pdf).toContain('WAKE COUNTY, NORTH CAROLINA');
    expect(pdf).toContain('Severe Thunderstorm');
    expect(pdf).toContain('DR-4617');
    expect(pdf).toContain(disclaimer);
  });

  it('builds a Word plan that Word can open', () => {
    const docx = text(buildCountyPlanDocx(plan, [disaster], 'Jordan Avery', '2026-12-14 17:00 UTC'));
    expect(docx.startsWith('PK')).toBe(true);
    expect(docx).toContain('word/document.xml');
    expect(docx).toContain('Wake County Hazard Mitigation Plan (5-Year Cycle)');
    expect(docx).toContain(disclaimer);
    expect(docx).toContain('Sample executive summary for Wake County.');
    expect(docx).toContain('DR-4617');
  });
});
