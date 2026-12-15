import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const demoRoot = path.resolve(__dirname, '..');
const seedPath = path.resolve(demoRoot, '../05-hazard-mitigation-plan-tool/data/seed/nc_seed_data.json');

const REGION_CORPUS_FILE = {
  'Coastal Plain': 'dare-coastal.md',
  Mountains: 'buncombe-mountains.md',
  Piedmont: 'wake-piedmont.md'
};

export function loadLocalCorpus(region) {
  const file = REGION_CORPUS_FILE[region] || 'wake-piedmont.md';
  const fullPath = path.join(demoRoot, 'corpus', file);
  return {
    sourceFile: `corpus/${file}`,
    content: fs.readFileSync(fullPath, 'utf8')
  };
}

export function loadCountySeed(fips) {
  const raw = JSON.parse(fs.readFileSync(seedPath, 'utf8'));
  const county = raw.counties.find((c) => c.fips === fips);
  if (!county) {
    throw new Error(`County FIPS '${fips}' not found in local offline seed.`);
  }
  const linkedProjects = raw.projects.filter((p) => p.countyFips === fips);
  return { county, linkedProjects };
}

export function draftOfflinePlanSection({ fips, hazardType }) {
  const startNs = process.hrtime.bigint();
  const { county, linkedProjects } = loadCountySeed(fips);
  const targetHazard =
    county.hazards.find((h) => h.hazardType.toLowerCase() === String(hazardType || '').toLowerCase()) ||
    [...county.hazards].sort((a, b) => b.riskScore - a.riskScore)[0];

  const corpus = loadLocalCorpus(county.region);
  const corpusBullets = corpus.content
    .split(/\r?\n/)
    .filter((line) => line.startsWith('- '))
    .map((line) => line.slice(2));

  const dmaChecklist = [
    { item: 'Hazard Risk Assessment Quantified', complete: county.hazards.length === 10 },
    { item: 'Historical Disaster Context Cited', complete: county.disasters.length > 0 },
    { item: 'At Least One Mitigation Action Linked', complete: linkedProjects.length > 0 }
  ];

  const draftText = [
    `## ${county.name} County (${county.fips}) - ${targetHazard.hazardType} Mitigation Section`,
    '',
    `> Capability demo.`,
    '',
    `- **Region & Exposure:** ${county.region} Region | Population ${county.population.toLocaleString('en-US')} | Composite NRI ${county.riskScore.toFixed(1)} (${county.riskRating})`,
    `- **Target Hazard Metrics:** ${targetHazard.hazardType} Score ${targetHazard.riskScore.toFixed(1)} (${targetHazard.riskRating}), Expected Annual Loss $${targetHazard.expectedAnnualLossUsd.toLocaleString('en-US')}, Frequency ${targetHazard.annualizedFrequency.toFixed(2)} events/yr`,
    `- **Historical Declarations:** ${county.disasters.length} FEMA disaster records indexed locally`,
    `- **Grounded Regional Guidance (${corpus.sourceFile}):**`,
    ...corpusBullets.map((b) => `  - ${b}`),
    `- **Linked Tracker Actions (${linkedProjects.length}):** ${
      linkedProjects.length
        ? linkedProjects.map((p) => `${p.projectCode} (${p.title}, ${p.status})`).join('; ')
        : 'None linked yet - recommend adding an action in Mitigation Tracker.'
    }`
  ].join('\n');

  const elapsedMs = Number(process.hrtime.bigint() - startNs) / 1e6;

  return {
    countyFips: county.fips,
    countyName: county.name,
    hazardType: targetHazard.hazardType,
    sourceFile: corpus.sourceFile,
    dmaChecklist,
    elapsedMs: Number(elapsedMs.toFixed(2)),
    draftText
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const fipsIdx = args.indexOf('--fips');
  const hazIdx = args.indexOf('--hazard');
  const fips = fipsIdx >= 0 ? args[fipsIdx + 1] : '37183';
  const hazardType = hazIdx >= 0 ? args[hazIdx + 1] : 'Riverine Flooding';

  const result = draftOfflinePlanSection({ fips, hazardType });
  console.log(result.draftText);
  console.log(`\n[Offline Draft Time: ${result.elapsedMs} ms | Source: ${result.sourceFile}]`);
}
