import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseCsv, sanitizeText } from '../../02-legacy-data-migration/src/migrate.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const demoRoot = path.resolve(__dirname, '..');

export const DISCLAIMER =
  'Capability demo.';

const CRITICALITY = new Set(['Mission-essential', 'Important', 'Deferrable']);
const ENTITY_TYPES = new Set(['Agency', 'Board', 'Commission']);

function quarantine(list, line, systemId, reason) {
  list.push({ line, systemId, reason });
}

export function buildInventory(csvText) {
  const rows = parseCsv(csvText);
  const seenSystems = new Set();
  const candidates = [];
  const quarantined = [];

  for (const row of rows) {
    const systemId = String(row.system_id || '').trim();
    if (!systemId) {
      quarantine(quarantined, row._line, '', 'Missing system_id');
      continue;
    }
    if (seenSystems.has(systemId)) {
      quarantine(quarantined, row._line, systemId, 'Duplicate system_id');
      continue;
    }
    const rank = Number(row.process_rank);
    if (!Number.isInteger(rank) || rank < 1 || rank > 5) {
      quarantine(quarantined, row._line, systemId, `Process rank '${row.process_rank}' is outside the top 5`);
      continue;
    }
    const criticality = String(row.criticality || '').trim();
    if (!CRITICALITY.has(criticality)) {
      quarantine(quarantined, row._line, systemId, `Unsupported criticality '${row.criticality}'`);
      continue;
    }
    const entityType = String(row.entity_type || '').trim();
    if (!ENTITY_TYPES.has(entityType)) {
      quarantine(quarantined, row._line, systemId, `Unsupported entity_type '${row.entity_type}'`);
      continue;
    }
    if (!String(row.entity_id || '').trim() || !String(row.process_name || '').trim() || !String(row.system_name || '').trim()) {
      quarantine(quarantined, row._line, systemId, 'Missing entity_id, process_name, or system_name');
      continue;
    }

    seenSystems.add(systemId);
    candidates.push({
      line: row._line,
      entityId: String(row.entity_id).trim(),
      entityName: sanitizeText(row.entity_name),
      entityType,
      processRank: rank,
      processName: sanitizeText(row.process_name),
      criticality,
      businessOwnerRole: sanitizeText(row.business_owner_role),
      systemId,
      systemName: sanitizeText(row.system_name),
      vendor: sanitizeText(row.vendor),
      location: sanitizeText(row.location),
      staffRole: sanitizeText(row.staff_role),
      infrastructure: sanitizeText(row.infrastructure),
      dependsOn: String(row.depends_on || '')
        .split('|')
        .map((part) => part.trim())
        .filter(Boolean)
    });
  }

  let pool = candidates;
  let changed = true;
  while (changed) {
    const known = new Set(pool.map((row) => row.systemId));
    const next = [];
    changed = false;
    for (const row of pool) {
      const missing = row.dependsOn.filter((id) => !known.has(id));
      if (missing.length) {
        quarantine(quarantined, row.line, row.systemId, `Unknown dependency '${missing.join(', ')}'`);
        changed = true;
      } else {
        next.push(row);
      }
    }
    pool = next;
  }

  const systems = pool
    .map((row) => ({
      entityId: row.entityId,
      processId: `${row.entityId}-R${row.processRank}`,
      processName: row.processName,
      criticality: row.criticality,
      businessOwnerRole: row.businessOwnerRole,
      systemId: row.systemId,
      systemName: row.systemName,
      vendor: row.vendor,
      location: row.location,
      staffRole: row.staffRole,
      infrastructure: row.infrastructure,
      dependsOn: row.dependsOn
    }))
    .sort((a, b) => a.systemId.localeCompare(b.systemId));

  const entityMap = new Map();
  for (const row of pool) {
    if (!entityMap.has(row.entityId)) {
      entityMap.set(row.entityId, {
        entityId: row.entityId,
        entityName: row.entityName,
        entityType: row.entityType,
        processes: []
      });
    }
    const entity = entityMap.get(row.entityId);
    const processId = `${row.entityId}-R${row.processRank}`;
    if (!entity.processes.some((process) => process.processId === processId && process.name === row.processName)) {
      entity.processes.push({
        processId,
        name: row.processName,
        rank: row.processRank,
        criticality: row.criticality,
        businessOwnerRole: row.businessOwnerRole
      });
    }
  }

  const entities = [...entityMap.values()]
    .map((entity) => ({
      ...entity,
      processes: entity.processes.sort((a, b) => a.rank - b.rank || a.name.localeCompare(b.name))
    }))
    .sort((a, b) => a.entityId.localeCompare(b.entityId));

  return {
    disclaimer: DISCLAIMER,
    totalRows: rows.length,
    entities,
    systems,
    quarantined
  };
}

export function writeInventoryReports(result, root = demoRoot) {
  const reportsDir = path.join(root, 'reports');
  fs.mkdirSync(reportsDir, { recursive: true });
  fs.writeFileSync(path.join(reportsDir, 'normalized-inventory.json'), JSON.stringify(result, null, 2));

  const report = [
    '# Statewide Inventory Validation Report',
    '',
    `> ${DISCLAIMER}`,
    '>',
    '> These are independent capability demonstrations. They are not affiliated with or endorsed by NCDIT or NCEM, and they don\'t use NCDIT or NCEM systems or data.',
    '',
    `- Total source rows: **${result.totalRows}**`,
    `- Accepted systems: **${result.systems.length}**`,
    `- Entities: **${result.entities.length}**`,
    `- Quarantined rows: **${result.quarantined.length}**`,
    `- Accepted plus quarantined equals source rows: **${result.systems.length + result.quarantined.length === result.totalRows}**`,
    '',
    '## Quarantined Records',
    '',
    '| Line | System ID | Reason |',
    '|---:|---|---|',
    ...result.quarantined.map((row) => `| ${row.line} | ${row.systemId || ''} | ${row.reason} |`),
    ''
  ].join('\n');
  fs.writeFileSync(path.join(reportsDir, 'inventory-validation-report.md'), report);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const input = fs.readFileSync(path.join(demoRoot, 'sample-agency-inventory/legacy_agency_systems.csv'), 'utf8');
  const result = buildInventory(input);
  writeInventoryReports(result);
  console.log(`Accepted ${result.systems.length} systems, quarantined ${result.quarantined.length} rows.`);
}
