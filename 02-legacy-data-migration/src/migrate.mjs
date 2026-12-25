import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const demoRoot = path.resolve(__dirname, '..');

const PLAN_STATUS_MAP = new Map([
  ['draft', 'Draft'],
  ['under review', 'Under Review'],
  ['pending review', 'Under Review'],
  ['in review', 'Under Review'],
  ['approved', 'Approved'],
  ['adopted', 'Approved']
]);

const ACTION_STATUS_MAP = new Map([
  ['proposed', 'Proposed'],
  ['under review', 'Under Review'],
  ['approved', 'Approved'],
  ['in progress', 'In Progress'],
  ['completed', 'Completed'],
  ['on hold', 'On Hold']
]);

export function sanitizeText(value) {
  const trimmed = String(value ?? '').trim();
  if (/^[=+\-@\t\r]/.test(trimmed)) {
    return `'${trimmed}`;
  }
  return trimmed;
}

export function normalizeDate(raw) {
  const val = String(raw ?? '').trim();
  if (!val) return null;

  const mmddyyyy = val.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (mmddyyyy) {
    const [, mm, dd, yyyy] = mmddyyyy;
    const iso = `${yyyy}-${mm}-${dd}`;
    const d = new Date(`${iso}T00:00:00Z`);
    if (!Number.isNaN(d.getTime()) && d.toISOString().startsWith(iso)) return `${iso}T00:00:00Z`;
    return 'INVALID';
  }

  const yyyymmdd = val.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (yyyymmdd) {
    const d = new Date(`${val}T00:00:00Z`);
    if (!Number.isNaN(d.getTime()) && d.toISOString().startsWith(val)) return `${val}T00:00:00Z`;
    return 'INVALID';
  }

  return 'INVALID';
}

export function parseCsv(text) {
  const lines = text.trim().split(/\r?\n/);
  const headers = lines[0].split(',').map((h) => h.trim());
  return lines.slice(1).map((line, index) => {
    const cols = line.split(',');
    const row = { _line: index + 2 };
    headers.forEach((h, i) => {
      row[h] = (cols[i] ?? '').trim();
    });
    return row;
  });
}

export function migrateLegacyExtract(csvText) {
  const rows = parseCsv(csvText);
  const seenIds = new Set();
  const plans = [];
  const actions = [];
  const quarantined = [];

  for (const row of rows) {
    const id = row.legacy_id;
    if (!id || seenIds.has(id)) {
      quarantined.push({ line: row._line, legacyId: id, reason: 'Duplicate or missing legacy_id' });
      continue;
    }
    seenIds.add(id);

    const fips = String(row.county_fips || '').trim();
    if (!/^37\d{3}$/.test(fips)) {
      quarantined.push({ line: row._line, legacyId: id, reason: `Invalid North Carolina FIPS '${fips}'` });
      continue;
    }

    if (row.record_type === 'PLAN') {
      const status = PLAN_STATUS_MAP.get(String(row.status || '').toLowerCase());
      if (!status) {
        quarantined.push({ line: row._line, legacyId: id, reason: `Unsupported plan status '${row.status}'` });
        continue;
      }
      const adoption = normalizeDate(row.adoption_date);
      const expiration = normalizeDate(row.expiration_date);
      if (adoption === 'INVALID' || expiration === 'INVALID') {
        quarantined.push({ line: row._line, legacyId: id, reason: 'Invalid adoption or expiration date' });
        continue;
      }
      plans.push({
        legacyId: id,
        countyFips: fips,
        planTitle: sanitizeText(row.title),
        status,
        adoptionDateUtc: adoption,
        expirationDateUtc: expiration
      });
    } else if (row.record_type === 'ACTION') {
      const status = ACTION_STATUS_MAP.get(String(row.status || '').toLowerCase());
      const cost = Number(row.estimated_cost_usd);
      const bcr = Number(row.bcr || 1);
      if (!status) {
        quarantined.push({ line: row._line, legacyId: id, reason: `Unsupported action status '${row.status}'` });
        continue;
      }
      if (!Number.isFinite(cost) || cost <= 0) {
        quarantined.push({ line: row._line, legacyId: id, reason: `Invalid estimated_cost_usd '${row.estimated_cost_usd}'` });
        continue;
      }
      actions.push({
        legacyId: id,
        countyFips: fips,
        title: sanitizeText(row.title),
        hazardType: sanitizeText(row.hazard_type),
        fundingProgram: sanitizeText(row.funding_program || 'HMGP'),
        status,
        estimatedCostUsd: cost,
        benefitCostRatio: bcr
      });
    } else {
      quarantined.push({ line: row._line, legacyId: id, reason: `Unknown record_type '${row.record_type}'` });
    }
  }

  return { totalRows: rows.length, plans, actions, quarantined };
}

export function writeMigrationReports(result) {
  const balanced = result.plans.length + result.actions.length + result.quarantined.length === result.totalRows;
  fs.mkdirSync(path.join(demoRoot, 'reports'), { recursive: true });
  fs.writeFileSync(
    path.join(demoRoot, 'reports/normalized-import.json'),
    JSON.stringify(result, null, 2)
  );

  const report = [
    '# Legacy Migration Validation Report',
    '',
    '> Capability demo.',
    '> These are independent capability demonstrations. They are not affiliated with or endorsed by NCDIT or NCEM, and they don\'t use NCDIT or NCEM systems or data.',
    '',
    `- Total source rows: **${result.totalRows}**`,
    `- Normalized County Plans: **${result.plans.length}**`,
    `- Normalized Mitigation Actions: **${result.actions.length}**`,
    `- Quarantined rows: **${result.quarantined.length}**`,
    `- Plans plus actions plus quarantined equals source rows: **${balanced}**`,
    '',
    '## Quarantined Records',
    '',
    '| Line | Legacy ID | Reason |',
    '|---:|---|---|',
    ...result.quarantined.map((q) => `| ${q.line} | ${q.legacyId} | ${q.reason} |`),
    ''
  ].join('\n');

  fs.writeFileSync(path.join(demoRoot, 'reports/validation-report.md'), report);
  return report;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const input = fs.readFileSync(path.join(demoRoot, 'sample-legacy-data/legacy_plans_and_actions.csv'), 'utf8');
  const result = migrateLegacyExtract(input);
  writeMigrationReports(result);
  console.log(`Migrated ${result.plans.length} plans, ${result.actions.length} actions, quarantined ${result.quarantined.length} rows.`);
}
