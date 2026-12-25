# Demo 1 source listing (reference only)

> Antigravity executes `2026-12-11-demo-1-statewide-inventory.md`. This file is the source listing. Write files under `01-statewide-inventory`, not `02-legacy-data-migration`. The NCEM plan migrator stays in `02-legacy-data-migration`. Recovery and roadmap read `01-statewide-inventory/reports/normalized-inventory.json`.

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn a messy agency-system extract into a prioritized statewide inventory with a validation report and a local review page.

**Architecture:** Keep the existing hazard-plan migrator. Add a pure inventory builder that accepts or quarantines each source row, a sample CSV of fictional entities, a report writer, and a `127.0.0.1` page that renders the report. Demo 3 and Demo 4 will read the JSON this demo writes.

**Tech Stack:** Node.js ESM, `node:test`, `node:http`, existing `parseCsv` and `sanitizeText`. No new packages.

**Spec:** `docs/superpowers/specs/2026-12-11-ncdit-41-900311-demo-spec.md`

---

## Chunk 1: Inventory builder, sample extract, local page

### Task 1: Failing inventory tests

**Files:**
- Create: `02-legacy-data-migration/tests/inventory.test.mjs`
- Test: `02-legacy-data-migration/tests/inventory.test.mjs`

- [ ] **Step 1: Write the failing test**

```javascript
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildInventory } from '../src/inventory.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const csvPath = path.resolve(__dirname, '../sample-agency-inventory/legacy_agency_systems.csv');

test('accepts in-range processes and quarantines bad ranks, duplicates, and blank ids', () => {
  const csv = fs.readFileSync(csvPath, 'utf8');
  const result = buildInventory(csv);

  assert.equal(result.totalRows, 12);
  assert.equal(result.systems.length, 9);
  assert.equal(result.quarantined.length, 3);
  assert.equal(result.systems.length + result.quarantined.length, result.totalRows);
  assert.equal(result.disclaimer, 'Capability demo.');

  const ids = result.systems.map((s) => s.systemId).sort();
  assert.deepEqual(ids, [
    'SYS-ALERT',
    'SYS-CYCLE-A',
    'SYS-CYCLE-B',
    'SYS-DIR',
    'SYS-FORM',
    'SYS-GHOST',
    'SYS-LIC',
    'SYS-PAY',
    'SYS-SHELTER'
  ]);

  const form = result.systems.find((s) => s.systemId === 'SYS-FORM');
  assert.equal(form.systemName, "'=CMD|calc");

  const reasons = result.quarantined.map((q) => q.reason);
  assert.ok(reasons.some((r) => r.includes('outside the top 5')));
  assert.ok(reasons.some((r) => r.includes('Duplicate system_id')));
  assert.ok(reasons.some((r) => r.includes('Missing system_id')));

  const coastal = result.entities.find((e) => e.entityId === 'ENT-COAST');
  assert.equal(coastal.entityType, 'Board');
  assert.equal(coastal.processes.length, 2);
  assert.equal(coastal.processes[0].rank, 1);
  assert.equal(coastal.processes[0].name, 'Issue sample public alerts');
});

test('is idempotent for the same extract', () => {
  const csv = fs.readFileSync(csvPath, 'utf8');
  assert.deepEqual(buildInventory(csv), buildInventory(csv));
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `node --test tests/inventory.test.mjs`

Working directory: `02-legacy-data-migration`

Expected: FAIL because `../src/inventory.mjs` cannot be resolved.

- [ ] **Step 3: Add the sample extract**

Create `02-legacy-data-migration/sample-agency-inventory/legacy_agency_systems.csv` with this exact content, including the header row. Fields must not contain commas.

```csv
entity_id,entity_name,entity_type,process_rank,process_name,criticality,business_owner_role,system_id,system_name,vendor,location,staff_role,infrastructure,depends_on
ENT-COAST,Sample Coastal Board,Board,1,Issue sample public alerts,Mission-essential,Sample alerting lead,SYS-DIR,Sample Identity Directory,Sample Vendor North,Sample Raleigh hall,Sample operator,Windows Server 2022,
ENT-COAST,Sample Coastal Board,Board,1,Issue sample public alerts,Mission-essential,Sample alerting lead,SYS-ALERT,Sample Alert Gateway,Sample Vendor North,Sample Raleigh hall,Sample operator,Windows Server 2022,SYS-DIR
ENT-COAST,Sample Coastal Board,Board,2,Pay sample vendors,Important,Sample finance lead,SYS-PAY,Sample Payment Ledger,Sample Vendor East,Sample Charlotte hall,Sample accountant,Windows Server 2012,SYS-DIR
ENT-PIED,Sample Piedmont Commission,Commission,1,License sample facilities,Mission-essential,Sample licensing lead,SYS-LIC,Sample License Registry,Sample Vendor West,Sample Greensboro hall,Sample clerk,Ubuntu 24.04,SYS-DIR
ENT-PIED,Sample Piedmont Commission,Commission,6,Archive sample newsletters,Deferrable,Sample records lead,SYS-NEWS,Sample Newsletter Archive,Sample Vendor West,Sample Greensboro hall,Sample clerk,Ubuntu 24.04,SYS-DIR
ENT-MTN,Sample Mountain Agency,Agency,1,Coordinate sample shelters,Mission-essential,Sample shelter lead,SYS-ALERT,Duplicate Alert,Sample Vendor North,Sample Raleigh hall,Sample operator,Windows Server 2022,SYS-DIR
ENT-MTN,Sample Mountain Agency,Agency,1,Coordinate sample shelters,Mission-essential,Sample shelter lead,SYS-SHELTER,Sample Shelter Roster,Sample Vendor North,Sample Asheville hall,Sample shelter lead,Windows Server 2022,SYS-CYCLE-A
ENT-MTN,Sample Mountain Agency,Agency,2,Track sample supplies,Important,Sample logistics lead,SYS-CYCLE-A,Sample Supply Node A,Sample Vendor North,Sample Asheville hall,Sample logistics lead,Windows Server 2022,SYS-CYCLE-B
ENT-MTN,Sample Mountain Agency,Agency,2,Track sample supplies,Important,Sample logistics lead,SYS-CYCLE-B,Sample Supply Node B,Sample Vendor North,Sample Asheville hall,Sample logistics lead,Windows Server 2022,SYS-CYCLE-A
ENT-MTN,Sample Mountain Agency,Agency,3,Publish sample status,Deferrable,Sample communications lead,SYS-FORM,=CMD|calc,Sample Vendor North,Sample Asheville hall,Sample communications lead,Windows Server 2022,SYS-DIR
ENT-MTN,Sample Mountain Agency,Agency,1,Coordinate sample shelters,Mission-essential,Sample shelter lead,,Missing Id System,Sample Vendor North,Sample Asheville hall,Sample shelter lead,Windows Server 2022,
ENT-MTN,Sample Mountain Agency,Agency,1,Coordinate sample shelters,Mission-essential,Sample shelter lead,SYS-GHOST,Sample Ghost System,,Sample Asheville hall,Sample shelter lead,Windows Server 2008,SYS-DIR
```

- [ ] **Step 4: Write the inventory builder**

Create `02-legacy-data-migration/src/inventory.mjs`:

```javascript
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseCsv, sanitizeText } from './migrate.mjs';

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
```

- [ ] **Step 5: Run the inventory tests**

Run: `node --test tests/inventory.test.mjs`

Working directory: `02-legacy-data-migration`

Expected: PASS, 2 tests.

- [ ] **Step 6: Confirm the original migrator still passes**

Run: `npm test`

Working directory: `02-legacy-data-migration`

Expected: PASS, inventory tests and the existing `migrate.test.mjs` tests.

### Task 2: Local review page

**Files:**
- Create: `02-legacy-data-migration/public/index.html`
- Create: `02-legacy-data-migration/src/server.mjs`
- Create: `02-legacy-data-migration/tests/server.test.mjs`
- Modify: `02-legacy-data-migration/package.json`
- Modify: `02-legacy-data-migration/README.md`

- [ ] **Step 1: Write the failing server test**

Create `02-legacy-data-migration/tests/server.test.mjs`:

```javascript
import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createInventoryServer } from '../src/server.mjs';

test('serves the inventory page and JSON report on localhost', async () => {
  const server = createInventoryServer({
    loadReport: () => ({
      disclaimer: 'Capability demo.',
      totalRows: 1,
      entities: [],
      systems: [],
      quarantined: []
    })
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address();

  const page = await fetch(`http://127.0.0.1:${port}/`);
  const html = await page.text();
  assert.equal(page.status, 200);
  assert.match(html, /Statewide prioritized inventory/);
  assert.match(html, /Capability demo./);
  assert.match(html, /href="#main-content"/);
  assert.match(html, /id="main-content"/);

  const api = await fetch(`http://127.0.0.1:${port}/api/report`);
  const body = await api.json();
  assert.equal(body.totalRows, 1);
  server.close();
});
```

- [ ] **Step 2: Run it and confirm failure**

Run: `node --test tests/server.test.mjs`

Working directory: `02-legacy-data-migration`

Expected: FAIL because `createInventoryServer` is not exported.

- [ ] **Step 3: Add the page**

Create `02-legacy-data-migration/public/index.html`:

```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>Statewide prioritized inventory</title>
  <style>
    body { font-family: Georgia, serif; margin: 2rem; line-height: 1.4; }
    .skip-link { position: absolute; left: -999px; }
    .skip-link:focus { left: 1rem; background: #fff; }
    table { border-collapse: collapse; width: 100%; }
    th, td { border: 1px solid #444; padding: 0.4rem; text-align: left; }
    footer { margin-top: 2rem; }
  </style>
</head>
<body>
  <a class="skip-link" href="#main-content">Skip to main content</a>
  <header>
    <h1>Statewide prioritized inventory</h1>
    <p>Sample entities only. This page shows how a legacy extract becomes Deliverable 1.</p>
  </header>
  <main id="main-content">
    <button type="button" id="load-report">Load sample inventory</button>
    <div id="status" aria-live="polite"></div>
    <h2>Entities and critical processes</h2>
    <table>
      <caption>Top critical processes by sample entity</caption>
      <thead>
        <tr>
          <th scope="col">Entity</th>
          <th scope="col">Rank</th>
          <th scope="col">Process</th>
          <th scope="col">Criticality</th>
          <th scope="col">Business owner role</th>
        </tr>
      </thead>
      <tbody id="processes"></tbody>
    </table>
    <h2>Supporting systems</h2>
    <table>
      <caption>Systems, vendors, locations, staff roles, and infrastructure</caption>
      <thead>
        <tr>
          <th scope="col">System</th>
          <th scope="col">Process</th>
          <th scope="col">Vendor</th>
          <th scope="col">Location</th>
          <th scope="col">Staff role</th>
          <th scope="col">Infrastructure</th>
          <th scope="col">Depends on</th>
        </tr>
      </thead>
      <tbody id="systems"></tbody>
    </table>
    <h2>Validation</h2>
    <p id="counts"></p>
  </main>
  <footer>
    <p>Capability demo.</p>
    <p>These are independent capability demonstrations. They are not affiliated with or endorsed by NCDIT or NCEM, and they don't use NCDIT or NCEM systems or data.</p>
  </footer>
  <script>
    document.getElementById('load-report').addEventListener('click', async () => {
      const status = document.getElementById('status');
      const report = await fetch('/api/report').then((res) => res.json());
      status.textContent = report.disclaimer;
      const processes = document.getElementById('processes');
      processes.replaceChildren();
      for (const entity of report.entities) {
        for (const process of entity.processes) {
          const tr = document.createElement('tr');
          for (const value of [entity.entityName, process.rank, process.name, process.criticality, process.businessOwnerRole]) {
            const td = document.createElement('td');
            td.textContent = String(value);
            tr.append(td);
          }
          processes.append(tr);
        }
      }
      const systems = document.getElementById('systems');
      systems.replaceChildren();
      for (const system of report.systems) {
        const tr = document.createElement('tr');
        for (const value of [system.systemName, system.processName, system.vendor, system.location, system.staffRole, system.infrastructure, system.dependsOn.join(', ')]) {
          const td = document.createElement('td');
          td.textContent = value;
          tr.append(td);
        }
        systems.append(tr);
      }
      document.getElementById('counts').textContent =
        'Source rows ' + report.totalRows + '. Accepted systems ' + report.systems.length + '. Quarantined ' + report.quarantined.length + '.';
    });
  </script>
</body>
</html>
```

- [ ] **Step 4: Add the server**

Create `02-legacy-data-migration/src/server.mjs`:

```javascript
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildInventory, writeInventoryReports } from './inventory.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const demoRoot = path.resolve(__dirname, '..');
const pagePath = path.join(demoRoot, 'public/index.html');

export function createInventoryServer({ loadReport } = {}) {
  const readReport = loadReport || (() => {
    const csv = fs.readFileSync(path.join(demoRoot, 'sample-agency-inventory/legacy_agency_systems.csv'), 'utf8');
    const result = buildInventory(csv);
    writeInventoryReports(result);
    return result;
  });

  return http.createServer((req, res) => {
    if (req.url === '/api/report') {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(readReport()));
      return;
    }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(fs.readFileSync(pagePath));
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const server = createInventoryServer();
  server.listen(4172, '127.0.0.1', () => {
    console.log('Inventory demo at http://127.0.0.1:4172');
  });
}
```

- [ ] **Step 5: Register scripts**

In `02-legacy-data-migration/package.json`, set `scripts` to:

```json
{
  "migrate": "node src/migrate.mjs",
  "inventory": "node src/inventory.mjs",
  "start": "node src/server.mjs",
  "test": "node --test tests/*.test.mjs"
}
```

Leave `name`, `version`, `private`, and `type` unchanged.

- [ ] **Step 6: Replace the Demo 2 README body**

Replace `02-legacy-data-migration/README.md` with:

```markdown
# Demo 2: Statewide Prioritized Inventory

> Capability demo.

Mycelium Research Lab built this working demonstration to show Deliverable 1 of NCDIT RFP Lite 41-900311: a messy system extract becomes a prioritized inventory of critical processes and supporting systems. The older county-plan migrator remains available through `npm run migrate`.

Sample entities are fictional. This demo is not affiliated with or endorsed by NCDIT or NCEM, and it doesn't use NCDIT or NCEM systems or data.

## Run
```bash
npm run inventory
npm start
npm test
```

`npm start` serves http://127.0.0.1:4172. Reports land in `reports/normalized-inventory.json` and `reports/inventory-validation-report.md`.

These are independent capability demonstrations. They are not affiliated with or endorsed by NCDIT or NCEM, and they don't use NCDIT or NCEM systems or data.
```

- [ ] **Step 7: Run the full Demo 2 suite**

Run: `npm test`

Working directory: `02-legacy-data-migration`

Expected: PASS. Then run `npm run inventory` and confirm both report files exist and the validation report says accepted plus quarantined equals source rows is **true**.

- [ ] **Step 8: Commit**

```bash
git add 02-legacy-data-migration
git commit -m "feat: add statewide inventory demo for NCDIT deliverable 1"
```
