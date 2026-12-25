import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { App } from '../../src/Web/src/App';
import { AuthProvider } from '../../src/Web/src/auth/AuthContext';

const mockCounties = [
  {
    fips: '37129',
    name: 'New Hanover',
    region: 'Coastal Plain',
    population: 238852,
    buildingValueUsd: 42000000000,
    areaSqMiles: 192.3,
    centroidLat: 34.18,
    centroidLng: -77.89,
    riskScore: 86.4,
    riskRating: 'Very High',
    expectedAnnualLossUsd: 28500000,
    socialVulnerability: 64.2,
    communityResilience: 68.1,
    primaryHazard: 'Hurricane',
    disasterCount: 16,
    activeProjectCount: 1,
    selectedHazardScore: null
  },
  {
    fips: '37183',
    name: 'Wake',
    region: 'Piedmont',
    population: 1190275,
    buildingValueUsd: 210000000000,
    areaSqMiles: 835.2,
    centroidLat: 35.79,
    centroidLng: -78.65,
    riskScore: 71.2,
    riskRating: 'Relatively High',
    expectedAnnualLossUsd: 31200000,
    socialVulnerability: 42.1,
    communityResilience: 78.5,
    primaryHazard: 'Severe Thunderstorm',
    disasterCount: 14,
    activeProjectCount: 0,
    selectedHazardScore: null
  }
];

const mockGeo = {
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      id: '37129',
      properties: { fips: '37129', name: 'New Hanover', lsad: 'County', censusArea: 192.3 },
      geometry: {
        type: 'Polygon',
        coordinates: [[[-77.95, 34.1], [-77.8, 34.1], [-77.8, 34.3], [-77.95, 34.3], [-77.95, 34.1]]]
      }
    }
  ]
};

describe('Hazard Risk Explorer (Full Stack Demo) frontend', () => {
  beforeEach(() => {
    sessionStorage.clear();
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        const headers = new Headers(init?.headers);
        const devEmail = headers.get('X-Dev-User-Email');

        if (url.includes('/data/nc-counties.geojson')) {
          return new Response(JSON.stringify(mockGeo), { status: 200 });
        }

        if (url.includes('/api/auth/dev-personas')) {
          return new Response(
            JSON.stringify([
              {
                id: '1',
                email: 'viewer@ncem.gov',
                displayName: 'Jordan Avery (NCEM Viewer)',
                role: 'Viewer',
                department: 'Outreach',
                isActive: true,
                updatedAtUtc: '2026-01-01T00:00:00Z'
              },
              {
                id: '2',
                email: 'analyst@ncem.gov',
                displayName: 'Maya Lin (Hazard Mitigation Analyst)',
                role: 'Analyst',
                department: 'Mitigation',
                isActive: true,
                updatedAtUtc: '2026-01-01T00:00:00Z'
              },
              {
                id: '3',
                email: 'admin@ncem.gov',
                displayName: 'David Vance (State Risk Administrator)',
                role: 'Admin',
                department: 'Governance',
                isActive: true,
                updatedAtUtc: '2026-01-01T00:00:00Z'
              }
            ]),
            { status: 200 }
          );
        }

        if (url.includes('/api/auth/session') || url.includes('/api/auth/me')) {
          const role =
            devEmail === 'admin@ncem.gov'
              ? 'Admin'
              : devEmail === 'analyst@ncem.gov'
              ? 'Analyst'
              : 'Viewer';
          return new Response(
            JSON.stringify({
              email: devEmail || 'viewer@ncem.gov',
              displayName: `${role} User`,
              role,
              department: 'NCEM',
              authMode: 'DevPersona'
            }),
            { status: 200 }
          );
        }

        if (url.includes('/api/counties/stats')) {
          return new Response(
            JSON.stringify({
              totalCounties: 100,
              totalPopulation: 10800000,
              totalExpectedAnnualLossUsd: 950000000,
              averageRiskScore: 54.3,
              veryHighRiskCounties: 14,
              relativelyHighRiskCounties: 28,
              totalDisasterDeclarations: 986,
              totalMitigationProjects: 8,
              totalMitigationFundingUsd: 81500000
            }),
            { status: 200 }
          );
        }

        if (url.includes('/api/county-plans/37183')) {
          return new Response(
            JSON.stringify({
              id: 'plan-37183',
              countyFips: '37183',
              countyName: 'Wake',
              region: 'Piedmont',
              countyRiskScore: 91.4,
              countyRiskRating: 'Very High',
              expectedAnnualLossUsd: 150170000,
              primaryHazard: 'Severe Thunderstorm',
              planTitle: 'Wake County Hazard Mitigation Plan (5-Year Cycle)',
              status: 'Approved',
              adoptionDateUtc: '2024-03-15T00:00:00Z',
              expirationDateUtc: '2029-03-15T00:00:00Z',
              planCoordinator: 'Wake County Emergency Management',
              executiveSummary: 'DMA 2000 multi-hazard mitigation plan.',
              updatedByEmail: 'analyst@ncem.gov',
              updatedAtUtc: '2026-01-01T00:00:00Z',
              hazardSections: [],
              linkedMitigationActions: []
            }),
            { status: 200 }
          );
        }

        if (url.includes('/api/county-plans')) {
          return new Response(
            JSON.stringify([
              {
                id: 'plan-37183',
                countyFips: '37183',
                countyName: 'Wake',
                region: 'Piedmont',
                countyRiskScore: 91.4,
                countyRiskRating: 'Very High',
                primaryHazard: 'Severe Thunderstorm',
                planTitle: 'Wake County Hazard Mitigation Plan (5-Year Cycle)',
                status: 'Approved',
                adoptionDateUtc: '2024-03-15T00:00:00Z',
                expirationDateUtc: '2029-03-15T00:00:00Z',
                planCoordinator: 'Wake County Emergency Management',
                linkedActionCount: 1,
                updatedAtUtc: '2026-01-01T00:00:00Z'
              }
            ]),
            { status: 200 }
          );
        }

        if (url.includes('/api/counties/analytics')) {
          return new Response(
            JSON.stringify({
              regions: [
                {
                  region: 'Coastal Plain',
                  countyCount: 41,
                  avgRiskScore: 76.2,
                  totalPopulation: 3200000,
                  totalExpectedAnnualLossUsd: 420000000,
                  totalDisasters: 480
                }
              ],
              topRiskCounties: mockCounties,
              disastersByYear: [{ year: 2024, declarationCount: 84, distinctDisasters: 3, totalObligatedUsd: 95000000 }],
              topIncidentTypes: [{ incidentType: 'Hurricane', declarationCount: 410, totalObligatedUsd: 510000000 }],
              mitigationByProgram: [{ fundingProgram: 'BRIC', projectCount: 3, totalCostUsd: 41350000, avgBenefitCostRatio: 2.78 }],
              mitigationByStatus: [{ status: 'In Progress', projectCount: 3, totalCostUsd: 28900000 }]
            }),
            { status: 200 }
          );
        }

        if (url.includes('/api/counties/compare')) {
          return new Response(
            JSON.stringify([
              {
                ...mockCounties[0],
                hazards: [
                  {
                    id: 1,
                    hazardType: 'Hurricane',
                    riskScore: 91.2,
                    riskRating: 'Very High',
                    expectedAnnualLossUsd: 16200000,
                    annualizedFrequency: 2.15
                  }
                ],
                disasters: [],
                mitigationProjects: []
              }
            ]),
            { status: 200 }
          );
        }

        if (url.includes('/api/counties/37129')) {
          return new Response(
            JSON.stringify({
              ...mockCounties[0],
              hazards: [
                {
                  id: 1,
                  hazardType: 'Hurricane',
                  riskScore: 91.2,
                  riskRating: 'Very High',
                  expectedAnnualLossUsd: 16200000,
                  annualizedFrequency: 2.15
                }
              ],
              disasters: [
                {
                  id: 10,
                  disasterNumber: 4393,
                  declarationType: 'DR',
                  incidentType: 'Hurricane',
                  title: 'HURRICANE FLORENCE',
                  declarationDateUtc: '2018-09-14T00:00:00Z',
                  incidentBeginDateUtc: '2018-09-07T00:00:00Z',
                  incidentEndDateUtc: '2018-09-29T00:00:00Z',
                  ihProgramDeclared: true,
                  iaProgramDeclared: true,
                  paProgramDeclared: true,
                  hmProgramDeclared: true,
                  femaObligatedUsd: 14500000
                }
              ],
              mitigationProjects: []
            }),
            { status: 200 }
          );
        }

        if (url.includes('/api/counties')) {
          return new Response(JSON.stringify(mockCounties), { status: 200 });
        }

        return new Response(JSON.stringify([]), { status: 200 });
      })
    );
  });

  it('renders Microsoft Sign-In and accessible role persona options when unauthenticated', async () => {
    render(
      <AuthProvider>
        <App />
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Hazard Risk Explorer \(Full Stack Demo\)/i })).toBeInTheDocument();
    });

    expect(screen.getByRole('button', { name: /Sign in with Microsoft/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Daylight Technical/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Command Dark/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Command Dark/i }));
    expect(document.documentElement.getAttribute('data-theme')).toBe('command-dark');
    expect(window.localStorage.getItem('mycelium-b3a-theme')).toBe('command-dark');
    fireEvent.click(screen.getByRole('button', { name: /Daylight Technical/i }));
    expect(document.documentElement.getAttribute('data-theme')).toBe('daylight');
    expect(window.localStorage.getItem('mycelium-b3a-theme')).toBe('daylight');
    expect(screen.getByText(/Development personas stand in for Microsoft Entra ID on this machine\./i)).toBeInTheDocument();
    expect(screen.getByText(/SIMULATED DATA/i)).toBeInTheDocument();
    expect(screen.getByText(/Capability Demo \| Sign-in/i)).toBeInTheDocument();
    expect(screen.getByText(/Capability demo\./i)).toBeInTheDocument();
    expect(screen.getByText(/Jordan Avery/i)).toBeInTheDocument();
    expect(screen.getByText(/Maya Lin/i)).toBeInTheDocument();
    expect(screen.getByText(/David Vance/i)).toBeInTheDocument();
  });

  it('supports Viewer sign-in, keyboard county inspection, and accessible table toggle while hiding privileged tabs', async () => {
    render(
      <AuthProvider>
        <App />
      </AuthProvider>
    );

    const viewerBtn = await screen.findByRole('button', { name: /Jordan Avery/i });
    fireEvent.click(viewerBtn);

    await waitFor(() => {
      expect(screen.getByText('100 / 100')).toBeInTheDocument();
    });

    expect(screen.getByText(/SIMULATED DATA/i)).toBeInTheDocument();
    expect(screen.getByText(/Capability Demo \| Viewer View/i)).toBeInTheDocument();
    expect(screen.getByText(/Offline-ready · Last synced/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Audit Log/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Role Admin/i })).not.toBeInTheDocument();

    const countyPath = await screen.findByRole('button', { name: /New Hanover County/i });
    fireEvent.keyDown(countyPath, { key: 'Enter' });

    await waitFor(() => {
      expect(screen.getByRole('dialog', { name: /New Hanover County Risk Profile/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('tab', { name: /Disasters/i }));
    expect(await screen.findByText(/HURRICANE FLORENCE/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Table \(Accessible\)/i }));
    expect(await screen.findByRole('table')).toBeInTheDocument();
  });

  it('shows Audit Log and Role Admin tabs for Admin persona', async () => {
    render(
      <AuthProvider>
        <App />
      </AuthProvider>
    );

    const adminBtn = await screen.findByRole('button', { name: /David Vance/i });
    fireEvent.click(adminBtn);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Audit Log/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Role Admin/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Analytics/i }));
    expect(await screen.findByText(/Top 10 Highest-Risk NC Counties/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Compare Counties/i }));
    expect(await screen.findByText(/10-Hazard Risk Score Matrix/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /^County Plan$/i }));
    expect(await screen.findByRole('heading', { name: /County Hazard Mitigation Plans/i })).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: /Export plan to Word/i })).toBeInTheDocument();
  });
});

