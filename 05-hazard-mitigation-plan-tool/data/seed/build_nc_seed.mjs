import fs from 'fs';
import path from 'path';

const rootDir = 'C:/Users/Joey9/.gemini/antigravity/scratch/hazard-risk-explorer';
const geoPath = path.join(rootDir, 'data-seed/nc-counties.geojson');
const femaPath = path.join(rootDir, 'data-seed/fema-nc-disasters.json');

const geo = JSON.parse(fs.readFileSync(geoPath, 'utf8'));
const fema = JSON.parse(fs.readFileSync(femaPath, 'utf8'));
const femaRows = fema.DisasterDeclarationsSummaries || [];

// Group FEMA declarations by 5-digit FIPS
const disastersByFips = new Map();
for (const row of femaRows) {
  const countyCode = String(row.fipsCountyCode || '').padStart(3, '0');
  const stateCode = String(row.fipsStateCode || '37').padStart(2, '0');
  if (stateCode !== '37' || countyCode === '000') continue;
  const fips = `${stateCode}${countyCode}`;
  if (!disastersByFips.has(fips)) disastersByFips.set(fips, []);
  disastersByFips.get(fips).push(row);
}

// Compute polygon centroid (approximate bounding box / average of exterior ring)
function computeCentroid(geometry) {
  const pts = [];
  const collect = (coords) => {
    if (typeof coords[0] === 'number') {
      pts.push(coords);
    } else {
      for (const c of coords) collect(c);
    }
  };
  collect(geometry.coordinates);
  let sumLng = 0, sumLat = 0;
  for (const [lng, lat] of pts) {
    sumLng += lng;
    sumLat += lat;
  }
  return {
    lng: Number((sumLng / pts.length).toFixed(5)),
    lat: Number((sumLat / pts.length).toFixed(5))
  };
}

// Deterministic hash for repeatable realistic county metrics
function hashCode(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295;
}

const COASTAL_COUNTIES = new Set([
  'Beaufort','Bertie','Bladen','Brunswick','Camden','Carteret','Chowan','Columbus',
  'Craven','Cumberland','Currituck','Dare','Duplin','Edgecombe','Gates','Greene',
  'Halifax','Harnett','Hertford','Hoke','Hyde','Johnston','Jones','Lenoir','Martin',
  'Nash','New Hanover','Northampton','Onslow','Pamlico','Pasquotank','Pender',
  'Perquimans','Pitt','Robeson','Sampson','Scotland','Tyrrell','Washington','Wayne','Wilson'
]);

const MOUNTAIN_COUNTIES = new Set([
  'Alexander','Alleghany','Ashe','Avery','Buncombe','Burke','Caldwell','Cherokee',
  'Clay','Graham','Haywood','Henderson','Jackson','Macon','Madison','McDowell',
  'Mitchell','Polk','Rutherford','Swain','Transylvania','Watauga','Wilkes','Yancey'
]);

// Known high-population / major NC counties for realistic scale
const POP_OVERRIDES = {
  'Mecklenburg': 1163701, 'Wake': 1190275, 'Guilford': 549866, 'Forsyth': 392921,
  'Cumberland': 337890, 'Durham': 336892, 'Buncombe': 275901, 'New Hanover': 238852,
  'Union': 256452, 'Gaston': 237642, 'Cabarrus': 240016, 'Johnston': 241955,
  'Onslow': 213676, 'Pitt': 175119, 'Alamance': 179165, 'Iredell': 199710,
  'Davidson': 174804, 'Catawba': 164645, 'Brunswick': 159964, 'Rowan': 151661,
  'Orange': 150626, 'Randolph': 147120, 'Robeson': 116530, 'Wayne': 118686,
  'Craven': 102391, 'Henderson': 119230, 'Moore': 106898, 'Cleveland': 101378,
  'Nash': 96588, 'Rockingham': 92498, 'Carteret': 69650, 'Dare': 38184,
  'Watauga': 54748, 'Hyde': 4589, 'Tyrrell': 3245
};

const HAZARD_TYPES = [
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
];

function ratingForScore(score) {
  if (score >= 78) return 'Very High';
  if (score >= 60) return 'Relatively High';
  if (score >= 42) return 'Relatively Moderate';
  if (score >= 25) return 'Relatively Low';
  return 'Very Low';
}

const counties = [];

for (const feat of geo.features) {
  const fips = feat.properties.fips;
  const name = feat.properties.name;
  const areaSqMiles = Number((feat.properties.censusArea || 400).toFixed(2));
  const centroid = computeCentroid(feat.geometry);
  const region = COASTAL_COUNTIES.has(name)
    ? 'Coastal Plain'
    : MOUNTAIN_COUNTIES.has(name)
    ? 'Mountains'
    : 'Piedmont';

  const r1 = hashCode(fips + '-pop');
  const r2 = hashCode(fips + '-risk');
  const r3 = hashCode(fips + '-sovi');
  const r4 = hashCode(fips + '-resil');

  const population = POP_OVERRIDES[name] || Math.round(14000 + r1 * 82000);
  const buildingValueUsd = Math.round(population * (145000 + r2 * 65000));

  const countyDisasters = (disastersByFips.get(fips) || [])
    .slice(0, 18)
    .map((d) => {
      const drBase = d.declarationType === 'DR' ? 1400000 : 350000;
      const obligated = Math.round(drBase * (0.4 + hashCode(`${fips}-${d.disasterNumber}`) * 4.5));
      return {
        disasterNumber: d.disasterNumber,
        declarationType: d.declarationType || 'DR',
        incidentType: d.incidentType || 'Severe Storm',
        title: d.declarationTitle || 'SEVERE WEATHER EVENT',
        declarationDateUtc: d.declarationDate,
        incidentBeginDateUtc: d.incidentBeginDate || d.declarationDate,
        incidentEndDateUtc: d.incidentEndDate || d.declarationDate,
        ihProgramDeclared: Boolean(d.ihProgramDeclared),
        iaProgramDeclared: Boolean(d.iaProgramDeclared),
        paProgramDeclared: Boolean(d.paProgramDeclared),
        hmProgramDeclared: Boolean(d.hmProgramDeclared),
        femaObligatedUsd: obligated
      };
    });

  // Regional hazard baseline weights
  const hazards = HAZARD_TYPES.map((hazardType) => {
    const j = hashCode(`${fips}-${hazardType}`);
    let base = 22 + j * 38;

    if (region === 'Coastal Plain') {
      if (hazardType === 'Hurricane') base = 62 + j * 34;
      if (hazardType === 'Coastal Flooding') base = 48 + j * 45;
      if (hazardType === 'Riverine Flooding') base = 54 + j * 36;
      if (hazardType === 'Landslide') base = 4 + j * 10;
      if (hazardType === 'Winter Weather') base = 14 + j * 18;
    } else if (region === 'Mountains') {
      if (hazardType === 'Landslide') base = 55 + j * 38;
      if (hazardType === 'Riverine Flooding') base = 52 + j * 40;
      if (hazardType === 'Winter Weather') base = 56 + j * 34;
      if (hazardType === 'Wildfire') base = 44 + j * 38;
      if (hazardType === 'Coastal Flooding') base = 0;
      if (hazardType === 'Hurricane') base = 24 + j * 34;
    } else {
      // Piedmont
      if (hazardType === 'Severe Thunderstorm') base = 52 + j * 36;
      if (hazardType === 'Tornado') base = 46 + j * 36;
      if (hazardType === 'Heat Wave') base = 48 + j * 35;
      if (hazardType === 'Riverine Flooding') base = 44 + j * 38;
      if (hazardType === 'Coastal Flooding') base = 0;
      if (hazardType === 'Hurricane') base = 35 + j * 32;
    }

    // Boost major metro / coastal hotspot counties
    if (['New Hanover', 'Dare', 'Carteret', 'Brunswick', 'Mecklenburg', 'Wake', 'Buncombe', 'Cumberland', 'Robeson', 'Onslow', 'Pitt'].includes(name)) {
      base = Math.min(98, base + 12);
    }

    const score = Number(Math.min(99.2, Math.max(0, base)).toFixed(2));
    const eal = score === 0 ? 0 : Math.round((buildingValueUsd * 0.000045) * (score / 50) * (0.6 + j * 0.9));
    const freq = score === 0 ? 0 : Number((0.08 + (score / 100) * 3.4).toFixed(4));

    return {
      hazardType,
      riskScore: score,
      riskRating: ratingForScore(score),
      expectedAnnualLossUsd: eal,
      annualizedFrequency: freq
    };
  });

  // Composite score weighted by top hazards + population exposure + disaster history
  const sortedHaz = [...hazards].sort((a, b) => b.riskScore - a.riskScore);
  const top3Avg = (sortedHaz[0].riskScore + sortedHaz[1].riskScore + sortedHaz[2].riskScore) / 3;
  const disasterBoost = Math.min(12, countyDisasters.length * 0.65);
  const popBoost = Math.min(14, Math.log10(population) * 2.2);
  const riskScore = Number(Math.min(98.8, Math.max(14.5, top3Avg * 0.78 + disasterBoost + popBoost)).toFixed(2));
  const expectedAnnualLossUsd = hazards.reduce((acc, h) => acc + h.expectedAnnualLossUsd, 0);
  const socialVulnerability = Number((28 + r3 * 64).toFixed(2));
  const communityResilience = Number((34 + r4 * 58).toFixed(2));

  counties.push({
    fips,
    name,
    region,
    population,
    buildingValueUsd,
    areaSqMiles,
    centroidLat: centroid.lat,
    centroidLng: centroid.lng,
    riskScore,
    riskRating: ratingForScore(riskScore),
    expectedAnnualLossUsd,
    socialVulnerability,
    communityResilience,
    primaryHazard: sortedHaz[0].hazardType,
    hazards,
    disasters: countyDisasters
  });
}

counties.sort((a, b) => a.name.localeCompare(b.name));

const projects = [
  {
    projectCode: 'NC-HMGP-2025-001',
    countyFips: '37021',
    title: 'Swannanoa River Floodplain Buyout & Greenway Restoration',
    description: 'Acquisition and demolition of 28 repetitively flooded structures along the Swannanoa River corridor following Hurricane Helene, converting parcels to permanent open-space flood storage.',
    hazardType: 'Riverine Flooding',
    fundingProgram: 'HMGP',
    status: 'In Progress',
    estimatedCostUsd: 11850000,
    federalShareUsd: 8887500,
    benefitCostRatio: 2.85,
    percentComplete: 45,
    leadAgency: 'Buncombe County Emergency Services',
    targetCompletionDateUtc: '2027-06-30T00:00:00Z',
    createdByEmail: 'analyst@ncem.gov'
  },
  {
    projectCode: 'NC-BRIC-2025-002',
    countyFips: '37129',
    title: 'New Hanover Critical Hospital Microgrid & Floodwall',
    description: 'Elevated backup microgrid switchgear and perimeter deployable flood barrier protecting regional trauma center campus from Category 4 storm surge.',
    hazardType: 'Hurricane',
    fundingProgram: 'BRIC',
    status: 'Approved',
    estimatedCostUsd: 16400000,
    federalShareUsd: 12300000,
    benefitCostRatio: 3.42,
    percentComplete: 20,
    leadAgency: 'New Hanover County Emergency Management',
    targetCompletionDateUtc: '2027-11-15T00:00:00Z',
    createdByEmail: 'analyst@ncem.gov'
  },
  {
    projectCode: 'NC-FMA-2024-003',
    countyFips: '37055',
    title: 'Hatteras Island Residential Elevation Phase IV',
    description: 'Structural elevation of 42 coastal residences above 100-year base flood elevation plus 3 feet of freeboard along NC-12 corridor.',
    hazardType: 'Coastal Flooding',
    fundingProgram: 'FMA',
    status: 'In Progress',
    estimatedCostUsd: 9200000,
    federalShareUsd: 8280000,
    benefitCostRatio: 2.31,
    percentComplete: 68,
    leadAgency: 'Dare County Planning & Inspections',
    targetCompletionDateUtc: '2026-12-31T00:00:00Z',
    createdByEmail: 'admin@ncem.gov'
  },
  {
    projectCode: 'NC-HMGP-2024-004',
    countyFips: '37155',
    title: 'Lumber River Basin Stormwater Culvert & Pump Expansion',
    description: 'Upsizing 14 undersized highway culverts and installing automated telemetry-controlled drainage gates in Lumberton and surrounding low-lying tracts.',
    hazardType: 'Riverine Flooding',
    fundingProgram: 'HMGP',
    status: 'In Progress',
    estimatedCostUsd: 7850000,
    federalShareUsd: 5887500,
    benefitCostRatio: 2.64,
    percentComplete: 55,
    leadAgency: 'Robeson County Public Works',
    targetCompletionDateUtc: '2027-03-01T00:00:00Z',
    createdByEmail: 'analyst@ncem.gov'
  },
  {
    projectCode: 'NC-BRIC-2025-005',
    countyFips: '37119',
    title: 'Little Sugar Creek Detention & Urban Heat Canopy Corridor',
    description: 'Combined urban flash-flood retention basin and cool-pavement/tree canopy retrofit mitigating both flash flooding and extreme heat in dense neighborhoods.',
    hazardType: 'Heat Wave',
    fundingProgram: 'BRIC',
    status: 'Under Review',
    estimatedCostUsd: 14200000,
    federalShareUsd: 10650000,
    benefitCostRatio: 2.15,
    percentComplete: 10,
    leadAgency: 'Charlotte-Mecklenburg Storm Water Services',
    targetCompletionDateUtc: '2028-04-30T00:00:00Z',
    createdByEmail: 'analyst@ncem.gov'
  },
  {
    projectCode: 'NC-STG-2024-006',
    countyFips: '37183',
    title: 'Wake County Regional Emergency Shelter Wind Retrofit',
    description: 'Tornado-rated safe room hardening, impact glazing, and solar+battery backup power for 3 regional high school shelters.',
    hazardType: 'Tornado',
    fundingProgram: 'State Grant',
    status: 'Completed',
    estimatedCostUsd: 4950000,
    federalShareUsd: 3712500,
    benefitCostRatio: 3.10,
    percentComplete: 100,
    leadAgency: 'Wake County Emergency Management',
    targetCompletionDateUtc: '2025-10-15T00:00:00Z',
    createdByEmail: 'admin@ncem.gov'
  },
  {
    projectCode: 'NC-HMGP-2025-007',
    countyFips: '37189',
    title: 'Blue Ridge Slope Stabilization & Debris Flow Barrier',
    description: 'Soil nailing, retaining walls, and early-warning inclinometer network along vulnerable mountain evacuation routes.',
    hazardType: 'Landslide',
    fundingProgram: 'HMGP',
    status: 'Proposed',
    estimatedCostUsd: 6300000,
    federalShareUsd: 4725000,
    benefitCostRatio: 1.94,
    percentComplete: 5,
    leadAgency: 'Watauga County Emergency Services',
    targetCompletionDateUtc: '2028-02-01T00:00:00Z',
    createdByEmail: 'analyst@ncem.gov'
  },
  {
    projectCode: 'NC-BRIC-2025-008',
    countyFips: '37051',
    title: 'Cape Fear River Levee Telemetry & Backup Pumping Station',
    description: 'Redundant diesel/electric floodwater pumping station and real-time SCADA stream gauges protecting downtown Fayetteville.',
    hazardType: 'Riverine Flooding',
    fundingProgram: 'BRIC',
    status: 'Approved',
    estimatedCostUsd: 10750000,
    federalShareUsd: 8062500,
    benefitCostRatio: 2.77,
    percentComplete: 30,
    leadAgency: 'Cumberland County Emergency Services',
    targetCompletionDateUtc: '2027-09-30T00:00:00Z',
    createdByEmail: 'analyst@ncem.gov'
  }
];

fs.mkdirSync(path.join(rootDir, 'frontend/public/data'), { recursive: true });
fs.mkdirSync(path.join(rootDir, 'backend/src/HazardRiskExplorer.Api/Data/Seed'), { recursive: true });

fs.copyFileSync(geoPath, path.join(rootDir, 'frontend/public/data/nc-counties.geojson'));
fs.writeFileSync(
  path.join(rootDir, 'backend/src/HazardRiskExplorer.Api/Data/Seed/nc_seed_data.json'),
  JSON.stringify({ counties, projects }, null, 2)
);

console.log(`Generated seed data: ${counties.length} counties, ${counties.reduce((s, c) => s + c.disasters.length, 0)} disaster rows, ${projects.length} mitigation projects.`);
