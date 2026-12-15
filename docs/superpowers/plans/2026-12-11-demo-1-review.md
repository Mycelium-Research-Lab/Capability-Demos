# Demo 1 review for Antigravity

> **For Antigravity:** Fix Demo 1, then stop. Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the statewide inventory page show the Deliverable 1 proof without a blank screen, and keep the data rules that already pass.

**Folder:** `01-statewide-inventory` only. Leave `02-legacy-data-migration`, `03-security-accessibility-pipeline`, `04-offline-plan-assistant`, and `05-hazard-mitigation-plan-tool` unchanged. The import of `parseCsv` and `sanitizeText` stays read-only.

**After this review:** Do not start another demo. Demo 2, the NCEM legacy migrator, is already in `02-legacy-data-migration`. The next new demo is the recovery sequence, and it waits until Joey says so.

**Do not commit. Do not push.** ASCII hyphen only. No new npm packages. No React. Sample entities only.

---

## What already passes

Measured on 11 December 2026 with Node on this repo, after a warmup call:

| Extract | Accepted | Runs | Time per run |
|---|---:|---:|---:|
| Sample CSV, 12 rows | 9 | 1000 | 0.053 ms |
| Synthetic independent rows, 500 | 500 | 50 | 1.576 ms |
| Synthetic independent rows, 2000 | 2000 | 20 | 6.989 ms |
| Synthetic independent rows, 8000 | 8000 | 5 | 34.598 ms |

`npm test` is 3 passing tests. Quarantine is 3 of 12. The validation report says accepted plus quarantined equals source rows is **true**, and it has both disclaimer sentences. Formula text on `SYS-FORM` is `'=CMD|calc`.

Keep those results. Do not change `buildInventory` unless a new benchmark test fails.

---

## Critique

A reviewer opening http://127.0.0.1:4172 sees an empty page until they click **Load sample inventory**. The Deliverable 1 proof is then two black-bordered tables in Georgia. Mission-essential, Important, and Deferrable rows look the same. The three quarantine reasons are only in `reports/inventory-validation-report.md`. The page shows one count sentence after the click.

That meets the first data plan. It does not meet the review bar for showing the work:

1. The page must load the sample inventory when it opens. The button reloads it.
2. A summary must show source rows, accepted systems, entities, and quarantined rows as visible numbers.
3. The quarantine table must be on the page, with line, system id, and reason. The same three sample reasons stay visible.
4. Each process row must include the entity type. Each criticality cell must keep the words Mission-essential, Important, or Deferrable, and use a class so the tier is visible. Color alone is not the label.
5. The page must say this is a sample of three entities, so it is not mistaken for a statewide past-performance inventory.
6. If `/api/report` fails, `#status` says `The sample inventory did not load.`
7. Both disclaimer sentences stay in the footer, the README, and the Markdown report.
8. Keep the skip link, table captions, `th scope="col"`, and `aria-live="polite"`. On focus, the skip link is on screen with a visible outline.
9. Wrap wide tables so the columns scroll instead of overflowing the window.
10. Text on a colored header or tier chip must keep a contrast of at least 4.5. Prefer near-black text on a light background.

Out of scope: recovery order, RTO, RPO, cycles, and a roadmap. Those are later demos. Do not add a map, Entra sign-in, or a component library.

---

## Chunk 1: Failing tests, then the page

### Task 1: Add the review tests

**Files:**
- Create: `01-statewide-inventory/tests/page.test.mjs`
- Create: `01-statewide-inventory/tests/benchmark.test.mjs`
- Modify: `01-statewide-inventory/tests/server.test.mjs`

- [ ] **Step 1: Add a static page test**

Create `01-statewide-inventory/tests/page.test.mjs`:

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

test('inventory page shows the proof, both disclaimers, and loads on open', () => {
  assert.match(html, /Sample of three entities/);
  assert.match(html, /id="counts"/);
  assert.match(html, /id="quarantine"/);
  assert.match(html, /Quarantined source rows/);
  assert.match(html, /Entity type/);
  assert.match(html, /criticality-mission-essential/);
  assert.match(html, /criticality-important/);
  assert.match(html, /criticality-deferrable/);
  assert.match(html, /The sample inventory did not load/);
  assert.match(html, /document.addEventListener\('DOMContentLoaded'/);
  assert.match(html, /href="#main-content"/);
  assert.match(html, /id="main-content"/);
  assert.match(html, /aria-live="polite"/);
  assert.match(html, /<th scope="col">/);
  assert.match(html, /\.skip-link:focus/);
  assert.match(html, /Capability demo./);
  assert.match(html, /not affiliated with or endorsed by NCDIT or NCEM/);
});
```

- [ ] **Step 2: Add a benchmark ceiling**

Create `01-statewide-inventory/tests/benchmark.test.mjs`:

```javascript
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { performance } from 'node:perf_hooks';
import { buildInventory } from '../src/inventory.mjs';

const csv = fs.readFileSync(
  path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../sample-agency-inventory/legacy_agency_systems.csv'),
  'utf8'
);

test('sample inventory stays under the measured ceiling', () => {
  buildInventory(csv);
  const start = performance.now();
  for (let i = 0; i < 1000; i++) buildInventory(csv);
  const ms = performance.now() - start;
  assert.ok(ms < 200, '1000 sample runs took ' + ms.toFixed(1) + ' ms');
});

test('two thousand independent rows stay under 100 ms', () => {
  const header = csv.trim().split(/\r?\n/)[0];
  const row = 'ENT-COAST,Sample Coastal Board,Board,1,Issue sample public alerts,Mission-essential,Sample alerting lead,SYS-X,Sample System,Sample Vendor North,Sample Raleigh hall,Sample operator,Windows Server 2022,';
  const lines = [header];
  for (let i = 0; i < 2000; i++) lines.push(row.replace('SYS-X', 'SYS-' + String(i).padStart(5, '0')));
  const text = lines.join('\n');
  buildInventory(text);
  const start = performance.now();
  const result = buildInventory(text);
  const ms = performance.now() - start;
  assert.equal(result.systems.length, 2000);
  assert.ok(ms < 100, '2000-row run took ' + ms.toFixed(1) + ' ms');
});
```

- [ ] **Step 3: Prove the real report on localhost**

In `01-statewide-inventory/tests/server.test.mjs`, keep the stubbed test. Add:

```javascript
test('serves the real sample inventory and its quarantine reasons', async () => {
  const server = createInventoryServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address();
  const api = await fetch(`http://127.0.0.1:${port}/api/report`);
  const body = await api.json();
  assert.equal(body.systems.length, 9);
  assert.equal(body.quarantined.length, 3);
  const reasons = body.quarantined.map((row) => row.reason);
  assert.ok(reasons.some((reason) => reason.includes('outside the top 5')));
  assert.ok(reasons.some((reason) => reason.includes('Duplicate system_id')));
  assert.ok(reasons.some((reason) => reason.includes('Missing system_id')));
  server.close();
});
```

Add that import if `once` is already imported. `createInventoryServer()` with no options must read the sample CSV.

- [ ] **Step 4: Run the new tests**

Working directory: `01-statewide-inventory`

```bash
node --test tests/page.test.mjs tests/benchmark.test.mjs
```

Expected: the benchmark tests pass with the current function. The page test fails until Task 2 updates `public/index.html`.

### Task 2: Rebuild the page

**Files:**
- Modify: `01-statewide-inventory/public/index.html`

- [ ] **Step 1: Replace `public/index.html`**

Use this page. Keep the server at `127.0.0.1:4172`. The script loads `/api/report` on open and on the button. It sets `class` on the criticality cell from `criticality-` plus the lowercased tier with a hyphen between words (`criticality-mission-essential`, `criticality-important`, `criticality-deferrable`). It fills `#quarantine` from `report.quarantined`. On a failed fetch it sets the status text in the test.

```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>Statewide prioritized inventory</title>
  <style>
    body { font-family: Georgia, serif; margin: 0; line-height: 1.4; background: #f4f1ea; color: #111; }
    .wrap { max-width: 72rem; margin: 1.5rem; }
    h1 { margin: 0.2rem 0 0.6rem; }
    .skip-link { position: absolute; left: -999px; }
    .skip-link:focus { left: 1rem; top: 1rem; background: #fff; outline: 2px solid #111; padding: 0.4rem; }
    .summary { display: flex; gap: 1rem; flex-wrap: wrap; }
    .summary p { background: #fff; border: 1px solid #1d3b2d; padding: 0.6rem 0.9rem; margin: 0; }
    .summary strong { display: block; font-size: 1.4rem; }
    button { margin: 1rem 0; }
    .table-wrap { overflow: auto; }
    table { border-collapse: collapse; width: 100%; background: #fff; }
    th, td { border: 1px solid #2f2f2f; padding: 0.4rem; text-align: left; }
    th { background: #1d3b2d; color: #fff; }
    .criticality-mission-essential { background: #c8d6c4; }
    .criticality-important { background: #e4d2b4; }
    .criticality-deferrable { background: #ece8e2; }
    footer { margin-top: 2rem; }
  </style>
</head>
<body>
  <a class="skip-link" href="#main-content">Skip to main content</a>
  <div class="wrap">
    <header>
      <p>Sample of three entities. Capability demo for Deliverable 1.</p>
      <h1>Statewide prioritized inventory</h1>
    </header>
    <main id="main-content">
      <div class="summary" id="counts" aria-live="polite">
        <p>Source rows</p>
        <p>Accepted systems</p>
        <p>Entities</p>
        <p>Quarantined rows</p>
      </div>
      <button type="button" id="load-report">Reload sample inventory</button>
      <div id="status" aria-live="polite"></div>
      <h2>Entities and critical processes</h2>
      <div class="table-wrap">
        <table>
          <caption>Top critical processes by sample entity</caption>
          <thead>
            <tr>
              <th scope="col">Entity</th>
              <th scope="col">Entity type</th>
              <th scope="col">Rank</th>
              <th scope="col">Process</th>
              <th scope="col">Criticality</th>
              <th scope="col">Business owner role</th>
            </tr>
          </thead>
          <tbody id="processes"></tbody>
        </table>
      </div>
      <h2>Supporting systems</h2>
      <div class="table-wrap">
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
      </div>
      <h2>Quarantined source rows</h2>
      <div class="table-wrap">
        <table>
          <caption>Rows that did not enter the inventory</caption>
          <thead>
            <tr>
              <th scope="col">Line</th>
              <th scope="col">System ID</th>
              <th scope="col">Reason</th>
            </tr>
          </thead>
          <tbody id="quarantine"></tbody>
        </table>
      </div>
    </main>
    <footer>
      <p>Capability demo.</p>
      <p>These are independent capability demonstrations. They are not affiliated with or endorsed by NCDIT or NCEM, and they don't use NCDIT or NCEM systems or data.</p>
    </footer>
  </div>
  <script>
    function cell(row, text, className) {
      const td = document.createElement('td');
      td.textContent = text;
      if (className) td.className = className;
      row.append(td);
    }

    async function loadReport() {
      const status = document.getElementById('status');
      try {
        const report = await fetch('/api/report').then((res) => {
          if (!res.ok) throw new Error('report');
          return res.json();
        });
        status.textContent = 'Sample inventory loaded. ' + report.disclaimer;
        document.getElementById('counts').replaceChildren(
          count('Source rows', report.totalRows),
          count('Accepted systems', report.systems.length),
          count('Entities', report.entities.length),
          count('Quarantined rows', report.quarantined.length)
        );
        const processes = document.getElementById('processes');
        processes.replaceChildren();
        for (const entity of report.entities) {
          for (const process of entity.processes) {
            const tr = document.createElement('tr');
            cell(tr, entity.entityName);
            cell(tr, entity.entityType);
            cell(tr, String(process.rank));
            cell(tr, process.name);
            cell(tr, process.criticality, 'criticality-' + process.criticality.toLowerCase());
            cell(tr, process.businessOwnerRole);
            processes.append(tr);
          }
        }
        const systems = document.getElementById('systems');
        systems.replaceChildren();
        for (const system of report.systems) {
          const tr = document.createElement('tr');
          cell(tr, system.systemName);
          cell(tr, system.processName);
          cell(tr, system.vendor);
          cell(tr, system.location);
          cell(tr, system.staffRole);
          cell(tr, system.infrastructure);
          cell(tr, system.dependsOn.join(', ') || 'None');
          systems.append(tr);
        }
        const quarantine = document.getElementById('quarantine');
        quarantine.replaceChildren();
        for (const row of report.quarantined) {
          const tr = document.createElement('tr');
          cell(tr, String(row.line));
          cell(tr, row.systemId || '');
          cell(tr, row.reason);
          quarantine.append(tr);
        }
      } catch (error) {
        status.textContent = 'The sample inventory did not load.';
      }
    }

    function count(label, value) {
      const p = document.createElement('p');
      const strong = document.createElement('strong');
      strong.textContent = String(value);
      p.append(strong);
      p.append(label);
      return p;
    }

    document.getElementById('load-report').addEventListener('click', loadReport);
    document.addEventListener('DOMContentLoaded', loadReport);
  </script>
</body>
</html>
```

The criticality class is `criticality-` plus the lowercased tier. Mission-essential already contains a hyphen, so the class is `criticality-mission-essential`.

- [ ] **Step 2: Run the full suite**

Working directory: `01-statewide-inventory`

```bash
npm test
npm run inventory
```

Expected: every test passes, including the original 3, the page test, the two benchmark ceilings, and the real-report server test. The inventory command still prints `Accepted 9 systems, quarantined 3 rows.`

Then open http://127.0.0.1:4172. The summary numbers 12, 9, 3, and 3 appear without a click. The quarantine table lists rank 6, the duplicate `SYS-ALERT`, and the missing system id. Tier words remain visible on the light row colors. Both footer sentences remain.

Stop. Do not commit. Do not build the recovery demo.
