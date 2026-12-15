# Demo 3 Recovery Sequence Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a local app that turns the Demo 2 inventory into a recovery order, names cycles, and lists technical weaknesses.

**Architecture:** A pure function topologically sorts systems so dependencies recover first, assigns the demo RTO/RPO tier from criticality, and flags outdated operating systems, blank vendors, and blank locations. A localhost page renders that plan. The existing Demo 1 accessibility checks stay in place.

**Tech Stack:** Node.js ESM, `node:test`, `node:http`. No new packages.

**Spec:** `docs/superpowers/specs/2026-12-11-ncdit-41-900311-demo-spec.md`

Build this only after Demo 1's `npm test` passes. Do not edit `05-hazard-mitigation-plan-tool/`. Load inventory from `01-statewide-inventory/reports/normalized-inventory.json`.

---

## Chunk 1: Recovery planner and local page

### Task 1: Failing recovery test and planner

**Files:**
- Create: `03-security-accessibility-pipeline/src/recovery.mjs`
- Create: `03-security-accessibility-pipeline/tests/recovery.test.mjs`
- Test: `03-security-accessibility-pipeline/tests/recovery.test.mjs`

- [ ] **Step 1: Write the failing test**

Create `03-security-accessibility-pipeline/tests/recovery.test.mjs`:

```javascript
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildRecoveryPlan } from '../src/recovery.mjs';

const inventory = {
  disclaimer: 'Capability demo.',
  totalRows: 9,
  entities: [],
  quarantined: [],
  systems: [
    { systemId: 'SYS-DIR', systemName: 'Sample Identity Directory', entityId: 'ENT-COAST', processName: 'Issue sample public alerts', criticality: 'Mission-essential', businessOwnerRole: 'Sample alerting lead', vendor: 'Sample Vendor North', location: 'Sample Raleigh hall', staffRole: 'Sample operator', infrastructure: 'Windows Server 2022', dependsOn: [] },
    { systemId: 'SYS-ALERT', systemName: 'Sample Alert Gateway', entityId: 'ENT-COAST', processName: 'Issue sample public alerts', criticality: 'Mission-essential', businessOwnerRole: 'Sample alerting lead', vendor: 'Sample Vendor North', location: 'Sample Raleigh hall', staffRole: 'Sample operator', infrastructure: 'Windows Server 2022', dependsOn: ['SYS-DIR'] },
    { systemId: 'SYS-PAY', systemName: 'Sample Payment Ledger', entityId: 'ENT-COAST', processName: 'Pay sample vendors', criticality: 'Important', businessOwnerRole: 'Sample finance lead', vendor: 'Sample Vendor East', location: 'Sample Charlotte hall', staffRole: 'Sample accountant', infrastructure: 'Windows Server 2012', dependsOn: ['SYS-DIR'] },
    { systemId: 'SYS-LIC', systemName: 'Sample License Registry', entityId: 'ENT-PIED', processName: 'License sample facilities', criticality: 'Mission-essential', businessOwnerRole: 'Sample licensing lead', vendor: 'Sample Vendor West', location: 'Sample Greensboro hall', staffRole: 'Sample clerk', infrastructure: 'Ubuntu 24.04', dependsOn: ['SYS-DIR'] },
    { systemId: 'SYS-SHELTER', systemName: 'Sample Shelter Roster', entityId: 'ENT-MTN', processName: 'Coordinate sample shelters', criticality: 'Mission-essential', businessOwnerRole: 'Sample shelter lead', vendor: 'Sample Vendor North', location: 'Sample Asheville hall', staffRole: 'Sample shelter lead', infrastructure: 'Windows Server 2022', dependsOn: ['SYS-CYCLE-A'] },
    { systemId: 'SYS-CYCLE-A', systemName: 'Sample Supply Node A', entityId: 'ENT-MTN', processName: 'Track sample supplies', criticality: 'Important', businessOwnerRole: 'Sample logistics lead', vendor: 'Sample Vendor North', location: 'Sample Asheville hall', staffRole: 'Sample logistics lead', infrastructure: 'Windows Server 2022', dependsOn: ['SYS-CYCLE-B'] },
    { systemId: 'SYS-CYCLE-B', systemName: 'Sample Supply Node B', entityId: 'ENT-MTN', processName: 'Track sample supplies', criticality: 'Important', businessOwnerRole: 'Sample logistics lead', vendor: 'Sample Vendor North', location: 'Sample Asheville hall', staffRole: 'Sample logistics lead', infrastructure: 'Windows Server 2022', dependsOn: ['SYS-CYCLE-A'] },
    { systemId: 'SYS-FORM', systemName: "'=CMD|calc", entityId: 'ENT-MTN', processName: 'Publish sample status', criticality: 'Deferrable', businessOwnerRole: 'Sample communications lead', vendor: 'Sample Vendor North', location: 'Sample Asheville hall', staffRole: 'Sample communications lead', infrastructure: 'Windows Server 2022', dependsOn: ['SYS-DIR'] },
    { systemId: 'SYS-GHOST', systemName: 'Sample Ghost System', entityId: 'ENT-MTN', processName: 'Coordinate sample shelters', criticality: 'Mission-essential', businessOwnerRole: 'Sample shelter lead', vendor: '', location: 'Sample Asheville hall', staffRole: 'Sample shelter lead', infrastructure: 'Windows Server 2008', dependsOn: ['SYS-DIR'] }
  ]
};

test('orders dependencies first and parks cyclic systems', () => {
  const plan = buildRecoveryPlan(inventory);
  assert.deepEqual(plan.sequence.map((row) => row.systemId), [
    'SYS-DIR',
    'SYS-ALERT',
    'SYS-FORM',
    'SYS-GHOST',
    'SYS-LIC',
    'SYS-PAY'
  ]);
  assert.deepEqual(
    plan.cycles.map((row) => row.systemId).sort(),
    ['SYS-CYCLE-A', 'SYS-CYCLE-B', 'SYS-SHELTER']
  );
  const alert = plan.sequence.find((row) => row.systemId === 'SYS-ALERT');
  assert.equal(alert.tier, 1);
  assert.equal(alert.rtoHours, 4);
  assert.equal(alert.rpoHours, 1);
  assert.equal(alert.order, 2);
  assert.match(alert.restorationSteps[0], /SYS-DIR/);
  assert.match(plan.methodology, /not an approved business impact analysis/i);
});

test('flags outdated operating systems and blank vendors', () => {
  const plan = buildRecoveryPlan(inventory);
  const pay = plan.gaps.find((gap) => gap.systemId === 'SYS-PAY');
  assert.equal(pay.kind, 'Outdated operating system');
  const ghost = plan.gaps.filter((gap) => gap.systemId === 'SYS-GHOST').map((gap) => gap.kind).sort();
  assert.deepEqual(ghost, ['Missing vendor', 'Outdated operating system']);
  assert.equal(plan.gaps.some((gap) => gap.systemId === 'SYS-DIR'), false);
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `node --test tests/recovery.test.mjs`

Working directory: `03-security-accessibility-pipeline`

Expected: FAIL because `../src/recovery.mjs` cannot be resolved.

- [ ] **Step 3: Write the planner**

Create `03-security-accessibility-pipeline/src/recovery.mjs`:

```javascript
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const demoRoot = path.resolve(__dirname, '..');

const TIERS = {
  'Mission-essential': { tier: 1, rtoHours: 4, rpoHours: 1 },
  Important: { tier: 2, rtoHours: 24, rpoHours: 4 },
  Deferrable: { tier: 3, rtoHours: 72, rpoHours: 24 }
};

const OUTDATED = /windows server 2003|windows server 2008|windows server 2012|windows 7/i;

export function buildRecoveryPlan(inventory) {
  const systems = inventory.systems;
  const byId = new Map(systems.map((system) => [system.systemId, system]));
  const indegree = new Map(systems.map((system) => [system.systemId, 0]));
  const dependents = new Map(systems.map((system) => [system.systemId, []]));

  for (const system of systems) {
    for (const dependencyId of system.dependsOn) {
      if (!byId.has(dependencyId)) continue;
      indegree.set(system.systemId, indegree.get(system.systemId) + 1);
      dependents.get(dependencyId).push(system.systemId);
    }
  }

  const queue = [...indegree.entries()]
    .filter(([, degree]) => degree === 0)
    .map(([systemId]) => systemId)
    .sort();
  const sequence = [];

  while (queue.length) {
    const systemId = queue.shift();
    const system = byId.get(systemId);
    const tier = TIERS[system.criticality];
    const predecessors = system.dependsOn.length ? system.dependsOn.join(', ') : 'no predecessor systems';
    sequence.push({
      order: sequence.length + 1,
      systemId,
      systemName: system.systemName,
      entityId: system.entityId,
      processName: system.processName,
      criticality: system.criticality,
      tier: tier.tier,
      rtoHours: tier.rtoHours,
      rpoHours: tier.rpoHours,
      dependsOn: system.dependsOn,
      restorationSteps: [
        `Confirm ${predecessors} are online.`,
        `Restore ${system.infrastructure} at ${system.location || 'an unnamed location'}.`,
        `Contact vendor ${system.vendor || 'unknown vendor'} and staff role ${system.staffRole || 'unassigned'}.`,
        `Return ${system.processName} to ${system.businessOwnerRole || 'the business owner'}.`
      ]
    });
    for (const childId of dependents.get(systemId)) {
      indegree.set(childId, indegree.get(childId) - 1);
      if (indegree.get(childId) === 0) {
        queue.push(childId);
        queue.sort();
      }
    }
  }

  const sequenced = new Set(sequence.map((row) => row.systemId));
  const cycles = systems
    .filter((system) => !sequenced.has(system.systemId))
    .map((system) => ({
      systemId: system.systemId,
      systemName: system.systemName,
      reason: 'Not reachable in a cycle-free recovery order'
    }))
    .sort((a, b) => a.systemId.localeCompare(b.systemId));

  const gaps = [];
  for (const system of systems) {
    if (OUTDATED.test(system.infrastructure || '')) {
      gaps.push({ systemId: system.systemId, kind: 'Outdated operating system', detail: system.infrastructure });
    }
    if (!system.vendor) {
      gaps.push({ systemId: system.systemId, kind: 'Missing vendor', detail: 'Vendor is blank' });
    }
    if (!system.location) {
      gaps.push({ systemId: system.systemId, kind: 'Missing recovery location', detail: 'Location is blank' });
    }
  }

  return {
    disclaimer: inventory.disclaimer,
    methodology:
      'Demo recovery tiers are illustrative: Mission-essential RTO 4 hours and RPO 1 hour, Important RTO 24 hours and RPO 4 hours, Deferrable RTO 72 hours and RPO 24 hours. They are not an approved business impact analysis.',
    sequence,
    cycles,
    gaps
  };
}

export function loadInventoryForRecovery() {
  const generated = path.resolve(demoRoot, '../01-statewide-inventory/reports/normalized-inventory.json');
  const fallback = path.join(demoRoot, 'fixtures/sample-inventory.json');
  const source = fs.existsSync(generated) ? generated : fallback;
  return JSON.parse(fs.readFileSync(source, 'utf8'));
}

export function writeRecoveryReport(plan, root = demoRoot) {
  const reportsDir = path.join(root, 'reports');
  fs.mkdirSync(reportsDir, { recursive: true });
  fs.writeFileSync(path.join(reportsDir, 'recovery-plan.json'), JSON.stringify(plan, null, 2));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const plan = buildRecoveryPlan(loadInventoryForRecovery());
  writeRecoveryReport(plan);
  console.log(`Sequenced ${plan.sequence.length} systems, parked ${plan.cycles.length}, gaps ${plan.gaps.length}.`);
}
```

- [ ] **Step 4: Run the recovery test**

Run: `node --test tests/recovery.test.mjs`

Working directory: `03-security-accessibility-pipeline`

Expected: PASS, 2 tests.

### Task 2: Fixture, page, and preserved accessibility checks

**Files:**
- Create: `03-security-accessibility-pipeline/fixtures/sample-inventory.json`
- Create: `03-security-accessibility-pipeline/public/index.html`
- Create: `03-security-accessibility-pipeline/src/server.mjs`
- Create: `03-security-accessibility-pipeline/tests/page.test.mjs`
- Modify: `03-security-accessibility-pipeline/package.json`
- Modify: `03-security-accessibility-pipeline/README.md`

- [ ] **Step 1: Commit the fallback fixture**

Create `03-security-accessibility-pipeline/fixtures/sample-inventory.json` as the JSON form of the `inventory` constant in `tests/recovery.test.mjs` (same disclaimer and the same nine `systems`). `npm run recover` must work when Demo 2's report file is absent.

- [ ] **Step 2: Write the failing page test**

Create `03-security-accessibility-pipeline/tests/page.test.mjs`:

```javascript
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const html = fs.readFileSync(
  path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../public/index.html'),
  'utf8'
);

test('recovery page exposes the disclaimer, skip link, and a data table', () => {
  assert.match(html, /Statewide resiliency plan/);
  assert.match(html, /href="#main-content"/);
  assert.match(html, /id="main-content"/);
  assert.match(html, /aria-live="polite"/);
  assert.match(html, /<th scope="col">/);
  assert.match(html, /Capability demo./);
  assert.match(html, /not affiliated with or endorsed by NCDIT or NCEM/);
});
```

- [ ] **Step 3: Run it and confirm failure**

Run: `node --test tests/page.test.mjs`

Working directory: `03-security-accessibility-pipeline`

Expected: FAIL because `public/index.html` does not exist.

- [ ] **Step 4: Add the page and server**

Create `03-security-accessibility-pipeline/public/index.html`:

```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>Statewide resiliency plan</title>
  <style>
    body { font-family: Georgia, serif; margin: 2rem; line-height: 1.4; }
    .skip-link { position: absolute; left: -999px; }
    .skip-link:focus { left: 1rem; background: #fff; }
    table { border-collapse: collapse; width: 100%; }
    th, td { border: 1px solid #444; padding: 0.4rem; text-align: left; }
  </style>
</head>
<body>
  <a class="skip-link" href="#main-content">Skip to main content</a>
  <h1>Statewide resiliency plan</h1>
  <main id="main-content">
    <button type="button" id="load-plan">Load recovery plan</button>
    <div id="status" aria-live="polite"></div>
    <table>
      <caption>Cycle-free recovery order</caption>
      <thead>
        <tr>
          <th scope="col">Order</th>
          <th scope="col">System</th>
          <th scope="col">Tier</th>
          <th scope="col">RTO hours</th>
          <th scope="col">RPO hours</th>
          <th scope="col">First restoration step</th>
        </tr>
      </thead>
      <tbody id="sequence"></tbody>
    </table>
    <h2>Gaps and cycles</h2>
    <ul id="gaps"></ul>
  </main>
  <footer>
    <p>Capability demo.</p>
    <p>These are independent capability demonstrations. They are not affiliated with or endorsed by NCDIT or NCEM, and they don't use NCDIT or NCEM systems or data.</p>
  </footer>
  <script>
    document.getElementById('load-plan').addEventListener('click', async () => {
      const plan = await fetch('/api/plan').then((res) => res.json());
      document.getElementById('status').textContent = plan.methodology;
      const tbody = document.getElementById('sequence');
      tbody.replaceChildren();
      for (const row of plan.sequence) {
        const tr = document.createElement('tr');
        for (const value of [row.order, row.systemName, row.tier, row.rtoHours, row.rpoHours, row.restorationSteps[0]]) {
          const td = document.createElement('td');
          td.textContent = String(value);
          tr.append(td);
        }
        tbody.append(tr);
      }
      const gaps = document.getElementById('gaps');
      gaps.replaceChildren();
      for (const gap of plan.gaps) {
        const li = document.createElement('li');
        li.textContent = gap.systemId + ': ' + gap.kind + ' (' + gap.detail + ')';
        gaps.append(li);
      }
      for (const cycle of plan.cycles) {
        const li = document.createElement('li');
        li.textContent = cycle.systemId + ': ' + cycle.reason;
        gaps.append(li);
      }
    });
  </script>
</body>
</html>
```

Create `03-security-accessibility-pipeline/src/server.mjs`:

```javascript
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildRecoveryPlan, loadInventoryForRecovery, writeRecoveryReport } from './recovery.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const demoRoot = path.resolve(__dirname, '..');

export function createRecoveryServer({ loadPlan } = {}) {
  const readPlan = loadPlan || (() => {
    const plan = buildRecoveryPlan(loadInventoryForRecovery());
    writeRecoveryReport(plan);
    return plan;
  });
  return http.createServer((req, res) => {
    if (req.url === '/api/plan') {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(readPlan()));
      return;
    }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(fs.readFileSync(path.join(demoRoot, 'public/index.html')));
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const server = createRecoveryServer();
  server.listen(4173, '127.0.0.1', () => {
    console.log('Recovery demo at http://127.0.0.1:4173');
  });
}
```

- [ ] **Step 5: Register scripts without removing the accessibility audit**

Set `03-security-accessibility-pipeline/package.json` `scripts` to:

```json
{
  "audit:static": "node axe/check-a11y-rules.mjs",
  "recover": "node src/recovery.mjs",
  "start": "node src/server.mjs",
  "test": "node --test tests/*.test.mjs"
}
```

- [ ] **Step 6: Replace the Demo 3 README**

```markdown
# Demo 3: Recovery Sequence and Technical Gaps

> Capability demo.

This demonstration shows Deliverable 2 of NCDIT RFP Lite 41-900311 for the technical lane: dependency order, illustrative RTO/RPO tiers, restoration steps, and known weaknesses. The OWASP ZAP helper and the Demo 1 Section 508 checks remain in this folder.

Sample systems are fictional. This demo is not affiliated with or endorsed by NCDIT or NCEM, and it doesn't use NCDIT or NCEM systems or data.

## Run
```bash
npm run recover
npm start
npm test
npm run audit:static
```

`npm start` serves http://127.0.0.1:4173. The report is `reports/recovery-plan.json`.

These are independent capability demonstrations. They are not affiliated with or endorsed by NCDIT or NCEM, and they don't use NCDIT or NCEM systems or data.
```

- [ ] **Step 7: Run the full Demo 3 suite**

Run: `npm test` and `npm run audit:static`

Working directory: `03-security-accessibility-pipeline`

Expected: `npm test` PASS, including the original pipeline test and the new recovery and page tests. `npm run audit:static` still prints PASS for every Demo 1 check and exits 0.

- [ ] **Step 8: Commit**

```bash
git add 03-security-accessibility-pipeline
git commit -m "feat: add recovery sequence demo for NCDIT deliverable 2"
```
