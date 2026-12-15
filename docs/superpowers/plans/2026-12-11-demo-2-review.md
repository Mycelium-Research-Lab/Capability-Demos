# Demo 2 review for Antigravity

> **For Antigravity:** Fix Demo 2, then stop. Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Show the NCEM legacy-migration proof on a localhost page, and keep the data rules that already pass.

**Folder:** `02-legacy-data-migration` only. Leave `01-statewide-inventory`, `03-security-accessibility-pipeline`, `04-offline-plan-assistant`, and `05-hazard-mitigation-plan-tool` unchanged.

**After this review:** Do not start another demo. The next new demo is the recovery sequence, and it waits until Joey says so.

**Do not commit. Do not push.** ASCII hyphen only. No new npm packages. No React. Sample rows only.

`parseCsv` and `sanitizeText` are imported by Demo 1. Do not change those two functions. Do not change `migrateLegacyExtract` unless a new benchmark test fails.

---

## What already passes

Measured on 11 December 2026 with Node on this repo, after a warmup call:

| Extract | Accepted plans | Runs | Time |
|---|---:|---:|---:|
| Sample CSV, 8 rows | 2 plans, 2 actions | 1000 | 37.6 ms total |
| Synthetic independent plans, 2000 | 2000 | 1 | 18.5 ms |

`npm test` is 3 passing tests. The same extract is idempotent. Quarantine is 4 of 8:

| Line | Legacy ID | Reason |
|---:|---|---|
| 4 | LEG-003 | Invalid North Carolina FIPS '99999' |
| 7 | LEG-006 | Invalid estimated_cost_usd '-50000' |
| 8 | LEG-007 | Invalid adoption or expiration date |
| 9 | LEG-005 | Duplicate or missing legacy_id |

`npm run migrate` prints `Migrated 2 plans, 2 actions, quarantined 4 rows.` Formula text on `LEG-004` is `'=CMD|' /C calc'!A0 Elevation Project`. `LEG-002` status is `Under Review`. County FIPS `37021` is trimmed.

Keep those results.

---

## Critique

A reviewer has no page. The proof is a CLI print and `reports/validation-report.md`. The report has the first disclaimer sentence and does not state that plans plus actions plus quarantined equals source rows. The README still says this output matches Demo 1's SQL Server schema. The mapped tables are Demo 5 `CountyPlans` and `MitigationProjects`.

The function maps the fields this sample contains: county FIPS, plan title, plan status, adoption date, expiration date, action title, hazard type, funding program, action status, estimated cost, and benefit-cost ratio. Demo 5 requires more columns than this extract contains. Leave them unset. Do not invent a coordinator, an executive summary, an email, a project code, a description, a federal share, a percent complete, or a lead agency.

That meets the first data plan. It does not meet the review bar for showing the work:

1. The page must load the sample extract when it opens. The button reloads it. Serve it at `http://127.0.0.1:4175`.
2. A summary must show source rows, plans, actions, and quarantined rows as visible numbers: 8, 2, 2, and 4.
3. The quarantine table must be on the page, with line, legacy id, and reason. The same four sample reasons stay visible.
4. Each status cell must keep the words Approved, Under Review, or In Progress, and use a class so the tier is visible. Color alone is not the label.
5. The page must say this is a sample of eight legacy rows, so it is not mistaken for a past-performance migration.
6. The page must list the Demo 5 columns that are mapped and the Demo 5 columns that are not in this sample extract.
7. If `/api/report` fails, `#status` says `The sample extract did not load.`
8. The page must say plans plus actions plus quarantined equals source rows, with the value `true`.
9. Both disclaimer sentences stay in the footer, the README, and the Markdown report. Keep the existing console line.
10. Keep a skip link, table captions, `th scope="col"`, and `aria-live="polite"`. On focus, the skip link is on screen with a visible outline.
11. Wrap wide tables so the columns scroll instead of overflowing the window.
12. Text on a colored header or status chip must keep a contrast of at least 4.5. Prefer near-black text on a light background. Style the reload button with `#111` text on a `#fff` background and `color-scheme: light`.

Out of scope: loading rows into SQL Server, Entra sign-in, a component library, and any edit under `05-hazard-mitigation-plan-tool`.

---

## Chunk 1: Failing tests, then the page

### Task 1: Add the review tests

**Files:**
- Create: `02-legacy-data-migration/tests/page.test.mjs`
- Create: `02-legacy-data-migration/tests/benchmark.test.mjs`
- Create: `02-legacy-data-migration/tests/server.test.mjs`
- Create: `02-legacy-data-migration/tests/report.test.mjs`
- Modify: `02-legacy-data-migration/tests/migrate.test.mjs`

- [ ] **Step 1: Add a static page test**

Create `02-legacy-data-migration/tests/page.test.mjs`:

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

test('migration page shows the proof, both disclaimers, and loads on open', () => {
  assert.match(html, /Sample of eight legacy rows/);
  assert.match(html, /id="counts"/);
  assert.match(html, /id="quarantine"/);
  assert.match(html, /Quarantined source rows/);
  assert.match(html, /County FIPS/);
  assert.match(html, /status-approved/);
  assert.match(html, /status-under-review/);
  assert.match(html, /status-in-progress/);
  assert.match(html, /The sample extract did not load/);
  assert.match(html, /document.addEventListener\('DOMContentLoaded'/);
  assert.match(html, /href="#main-content"/);
  assert.match(html, /id="main-content"/);
  assert.match(html, /aria-live="polite"/);
  assert.match(html, /<th scope="col">/);
  assert.match(html, /\.skip-link:focus/);
  assert.match(html, /Plans plus actions plus quarantined equals source rows/);
  assert.match(html, /Not in this sample extract/);
  assert.match(html, /Capability demo./);
  assert.match(html, /not affiliated with or endorsed by NCDIT or NCEM/);
});
```

- [ ] **Step 2: Add a benchmark ceiling**

Create `02-legacy-data-migration/tests/benchmark.test.mjs`:

```javascript
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { performance } from 'node:perf_hooks';
import { migrateLegacyExtract } from '../src/migrate.mjs';

const csv = fs.readFileSync(
  path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../sample-legacy-data/legacy_plans_and_actions.csv'),
  'utf8'
);

test('sample migration stays under the measured ceiling', () => {
  migrateLegacyExtract(csv);
  const start = performance.now();
  for (let i = 0; i < 1000; i++) migrateLegacyExtract(csv);
  const ms = performance.now() - start;
  assert.ok(ms < 200, '1000 sample runs took ' + ms.toFixed(1) + ' ms');
});

test('two thousand independent plans stay under 100 ms', () => {
  const header = csv.trim().split(/\r?\n/)[0];
  const lines = [header];
  for (let i = 0; i < 2000; i++) {
    lines.push('LEG-' + String(i).padStart(5, '0') + ',PLAN,37001,Sample,Sample Plan,Approved,2024-01-01,2029-01-01,,,,,');
  }
  const text = lines.join('\n');
  migrateLegacyExtract(text);
  const start = performance.now();
  const result = migrateLegacyExtract(text);
  const ms = performance.now() - start;
  assert.equal(result.plans.length, 2000);
  assert.ok(ms < 100, '2000-row run took ' + ms.toFixed(1) + ' ms');
});
```

- [ ] **Step 3: Prove idempotency**

In `02-legacy-data-migration/tests/migrate.test.mjs`, keep the three tests. Add:

```javascript
test('is idempotent for the same extract', () => {
  const csv = fs.readFileSync(
    path.resolve(__dirname, '../sample-legacy-data/legacy_plans_and_actions.csv'),
    'utf8'
  );
  assert.equal(JSON.stringify(migrateLegacyExtract(csv)), JSON.stringify(migrateLegacyExtract(csv)));
});
```

- [ ] **Step 4: Prove the Markdown report**

Create `02-legacy-data-migration/tests/report.test.mjs`:

```javascript
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { migrateLegacyExtract, writeMigrationReports } from '../src/migrate.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

test('validation report states equality and both disclaimers', () => {
  const csv = fs.readFileSync(
    path.resolve(__dirname, '../sample-legacy-data/legacy_plans_and_actions.csv'),
    'utf8'
  );
  const report = writeMigrationReports(migrateLegacyExtract(csv));
  assert.match(report, /Plans plus actions plus quarantined equals source rows: \*\*true\*\*/);
  assert.match(report, /Capability demo./);
  assert.match(report, /not affiliated with or endorsed by NCDIT or NCEM/);
});
```

- [ ] **Step 5: Prove the real report on localhost**

Create `02-legacy-data-migration/tests/server.test.mjs`:

```javascript
import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createMigrationServer } from '../src/server.mjs';

test('serves the real sample migration and its quarantine reasons', async () => {
  const server = createMigrationServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address();
  const page = await fetch(`http://127.0.0.1:${port}/`);
  assert.match(await page.text(), /Sample of eight legacy rows/);
  const api = await fetch(`http://127.0.0.1:${port}/api/report`);
  const body = await api.json();
  assert.equal(body.totalRows, 8);
  assert.equal(body.plans.length, 2);
  assert.equal(body.actions.length, 2);
  assert.equal(body.quarantined.length, 4);
  assert.equal(body.plans[0].countyFips, '37183');
  assert.equal(body.plans[1].countyFips, '37021');
  assert.equal(body.plans[1].status, 'Under Review');
  assert.ok(body.actions[0].title.startsWith("'=CMD"));
  assert.equal(body.actions[1].estimatedCostUsd, 16400000);
  const reasons = body.quarantined.map((row) => row.reason);
  assert.ok(reasons.some((reason) => reason.includes("Invalid North Carolina FIPS '99999'")));
  assert.ok(reasons.some((reason) => reason.includes("Invalid estimated_cost_usd '-50000'")));
  assert.ok(reasons.some((reason) => reason.includes('Invalid adoption or expiration date')));
  assert.ok(reasons.some((reason) => reason.includes('Duplicate or missing legacy_id')));
  server.close();
});
```

- [ ] **Step 6: Run the new tests**

Working directory: `02-legacy-data-migration`

```bash
node --test tests/page.test.mjs tests/benchmark.test.mjs tests/report.test.mjs tests/server.test.mjs
```

Expected: the benchmark test passes with the current function. The idempotency test in `tests/migrate.test.mjs` passes when you run `npm test` after Step 3. The page test fails until Task 3. The report test fails until Task 2 exports `writeMigrationReports`. The server test fails until Task 3 creates `src/server.mjs`.

### Task 2: Write both sentences into the report

**Files:**
- Modify: `02-legacy-data-migration/src/migrate.mjs`

- [ ] **Step 1: Export the report writer**

Move the file-writing block out of the CLI. Do not change `migrateLegacyExtract`, `parseCsv`, `normalizeDate`, or `sanitizeText`. Add this export above the CLI check:

```javascript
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
```

The CLI becomes:

```javascript
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const input = fs.readFileSync(path.join(demoRoot, 'sample-legacy-data/legacy_plans_and_actions.csv'), 'utf8');
  const result = migrateLegacyExtract(input);
  writeMigrationReports(result);
  console.log(`Migrated ${result.plans.length} plans, ${result.actions.length} actions, quarantined ${result.quarantined.length} rows.`);
}
```

- [ ] **Step 2: Run the report test**

Working directory: `02-legacy-data-migration`

```bash
node --test tests/report.test.mjs
```

Expected: the report test passes. The console line stays `Migrated 2 plans, 2 actions, quarantined 4 rows.`

### Task 3: Serve the page

**Files:**
- Create: `02-legacy-data-migration/src/server.mjs`
- Create: `02-legacy-data-migration/public/index.html`
- Modify: `02-legacy-data-migration/package.json`
- Modify: `02-legacy-data-migration/README.md`

- [ ] **Step 1: Add the start script**

In `02-legacy-data-migration/package.json`, add `"start": "node src/server.mjs"` next to `migrate` and `test`. Add no dependency.

- [ ] **Step 2: Add the localhost server**

Create `02-legacy-data-migration/src/server.mjs`:

```javascript
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { migrateLegacyExtract, writeMigrationReports } from './migrate.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const demoRoot = path.resolve(__dirname, '..');
const pagePath = path.join(demoRoot, 'public/index.html');

export function createMigrationServer({ loadReport } = {}) {
  const readReport = loadReport || (() => {
    const csv = fs.readFileSync(path.join(demoRoot, 'sample-legacy-data/legacy_plans_and_actions.csv'), 'utf8');
    const result = migrateLegacyExtract(csv);
    writeMigrationReports(result);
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
  const server = createMigrationServer();
  server.listen(4175, '127.0.0.1', () => {
    console.log('Migration demo at http://127.0.0.1:4175');
  });
}
```

- [ ] **Step 3: Replace `public/index.html`**

Use this page. The script loads `/api/report` on open and on the button. It sets `class` on the status cell from `status-` plus the lowercased status with spaces replaced by hyphens (`status-approved`, `status-under-review`, `status-in-progress`). It fills `#quarantine` from `report.quarantined`. On a failed fetch it sets the status text in the page test. Formula titles stay in `textContent`.

```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>Legacy plan and action migration</title>
  <style>
    body { font-family: Georgia, serif; margin: 0; line-height: 1.4; background: #f4f1ea; color: #111; color-scheme: light; }
    .wrap { max-width: 72rem; margin: 1.5rem; }
    h1 { margin: 0.2rem 0 0.6rem; }
    .skip-link { position: absolute; left: -999px; }
    .skip-link:focus { left: 1rem; top: 1rem; background: #fff; color: #111; outline: 2px solid #111; padding: 0.4rem; }
    .summary { display: flex; gap: 1rem; flex-wrap: wrap; }
    .summary p { background: #fff; border: 1px solid #1d3b2d; padding: 0.6rem 0.9rem; margin: 0; }
    .summary strong { display: block; font-size: 1.4rem; }
    button { margin: 1rem 0; background: #fff; color: #111; border: 1px solid #111; padding: 0.4rem 0.8rem; }
    button:focus-visible { outline: 2px solid #111; }
    .schema { background: #fff; border: 1px solid #1d3b2d; padding: 0.6rem 0.9rem; }
    .table-wrap { overflow: auto; }
    table { border-collapse: collapse; width: 100%; background: #fff; }
    th, td { border: 1px solid #2f2f2f; padding: 0.4rem; text-align: left; }
    th { background: #1d3b2d; color: #fff; }
    .status-approved { background: #c8d6c4; color: #111; }
    .status-under-review { background: #e4d2b4; color: #111; }
    .status-in-progress { background: #d4c8d6; color: #111; }
    .status-draft, .status-proposed, .status-completed, .status-on-hold { background: #ece8e2; color: #111; }
    footer { margin-top: 2rem; }
  </style>
</head>
<body>
  <a class="skip-link" href="#main-content">Skip to main content</a>
  <div class="wrap">
    <header>
      <p>Sample of eight legacy rows. Capability demo for NCEM plan and action migration.</p>
      <h1>Legacy plan and action migration</h1>
    </header>
    <main id="main-content">
      <div class="summary" id="counts" aria-live="polite">
        <p>Source rows</p>
        <p>Plans</p>
        <p>Actions</p>
        <p>Quarantined rows</p>
      </div>
      <button type="button" id="load-report">Reload sample extract</button>
      <div id="status" aria-live="polite"></div>
      <p id="balanced">Plans plus actions plus quarantined equals source rows.</p>
      <section class="schema">
        <h2>Mapped to Demo 5</h2>
        <p>This sample maps county FIPS, plan title, plan status, adoption date, expiration date, action title, hazard type, funding program, action status, estimated cost, and benefit-cost ratio.</p>
        <h2>Not in this sample extract</h2>
        <p>Demo 5 requires these columns. This extract leaves them unset: plan coordinator, executive summary, updated-by email, project code, description, federal share, percent complete, lead agency, and created-by email.</p>
      </section>
      <h2>County plans</h2>
      <div class="table-wrap">
        <table>
          <caption>Normalized county plans</caption>
          <thead>
            <tr>
              <th scope="col">Legacy ID</th>
              <th scope="col">County FIPS</th>
              <th scope="col">Title</th>
              <th scope="col">Status</th>
              <th scope="col">Adoption</th>
              <th scope="col">Expiration</th>
            </tr>
          </thead>
          <tbody id="plans"></tbody>
        </table>
      </div>
      <h2>Mitigation actions</h2>
      <div class="table-wrap">
        <table>
          <caption>Normalized mitigation actions</caption>
          <thead>
            <tr>
              <th scope="col">Legacy ID</th>
              <th scope="col">County FIPS</th>
              <th scope="col">Title</th>
              <th scope="col">Hazard</th>
              <th scope="col">Funding</th>
              <th scope="col">Status</th>
              <th scope="col">Estimated cost</th>
              <th scope="col">Benefit-cost ratio</th>
            </tr>
          </thead>
          <tbody id="actions"></tbody>
        </table>
      </div>
      <h2>Quarantined source rows</h2>
      <div class="table-wrap">
        <table>
          <caption>Rows that did not enter the import</caption>
          <thead>
            <tr>
              <th scope="col">Line</th>
              <th scope="col">Legacy ID</th>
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

    function statusClass(status) {
      return 'status-' + status.toLowerCase().replaceAll(' ', '-');
    }

    async function loadReport() {
      const status = document.getElementById('status');
      try {
        const report = await fetch('/api/report').then((res) => {
          if (!res.ok) throw new Error('report');
          return res.json();
        });
        status.textContent = 'Sample extract loaded. Capability demo.';
        document.getElementById('counts').replaceChildren(
          count('Source rows', report.totalRows),
          count('Plans', report.plans.length),
          count('Actions', report.actions.length),
          count('Quarantined rows', report.quarantined.length)
        );
        const balanced = report.plans.length + report.actions.length + report.quarantined.length === report.totalRows;
        document.getElementById('balanced').textContent = 'Plans plus actions plus quarantined equals source rows: ' + String(balanced);
        const plans = document.getElementById('plans');
        plans.replaceChildren();
        for (const plan of report.plans) {
          const tr = document.createElement('tr');
          cell(tr, plan.legacyId);
          cell(tr, plan.countyFips);
          cell(tr, plan.planTitle);
          cell(tr, plan.status, statusClass(plan.status));
          cell(tr, plan.adoptionDateUtc || '');
          cell(tr, plan.expirationDateUtc || '');
          plans.append(tr);
        }
        const actions = document.getElementById('actions');
        actions.replaceChildren();
        for (const action of report.actions) {
          const tr = document.createElement('tr');
          cell(tr, action.legacyId);
          cell(tr, action.countyFips);
          cell(tr, action.title);
          cell(tr, action.hazardType);
          cell(tr, action.fundingProgram);
          cell(tr, action.status, statusClass(action.status));
          cell(tr, String(action.estimatedCostUsd));
          cell(tr, String(action.benefitCostRatio));
          actions.append(tr);
        }
        const quarantine = document.getElementById('quarantine');
        quarantine.replaceChildren();
        for (const row of report.quarantined) {
          const tr = document.createElement('tr');
          cell(tr, String(row.line));
          cell(tr, row.legacyId || '');
          cell(tr, row.reason);
          quarantine.append(tr);
        }
      } catch (error) {
        status.textContent = 'The sample extract did not load.';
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

The status class is `status-` plus the lowercased status. Under Review already contains a space, so the class is `status-under-review`.

- [ ] **Step 4: Replace the README**

Replace `02-legacy-data-migration/README.md` with:

```markdown
# Demo 2: Legacy Data Migration

> Capability demo.
> These are independent capability demonstrations. They are not affiliated with or endorsed by NCDIT or NCEM, and they don't use NCDIT or NCEM systems or data.

Sample of eight legacy rows. Normalizes hazard mitigation plans and mitigation actions into the fields Demo 5 already has on `CountyPlans` and `MitigationProjects`.

This sample maps county FIPS, plan title, plan status, adoption and expiration dates, action title, hazard type, funding program, action status, estimated cost, and benefit-cost ratio. It quarantines an invalid North Carolina FIPS, a negative cost, an invalid date, and a duplicate legacy id.

Demo 5 requires more columns than this extract contains. This demo leaves them unset: plan coordinator, executive summary, updated-by email, project code, description, federal share, percent complete, lead agency, and created-by email.

## Run

```bash
npm test
npm run migrate
npm start
```

The page is http://127.0.0.1:4175. Reports land in `reports/normalized-import.json` and `reports/validation-report.md`.
```

- [ ] **Step 5: Run the full suite**

Working directory: `02-legacy-data-migration`

```bash
npm test
npm run migrate
```

Expected: every test passes, including the original 3, the idempotency test, the page test, the two benchmark ceilings, the report test, and the real-report localhost test. The migrate command still prints `Migrated 2 plans, 2 actions, quarantined 4 rows.` The Markdown report includes both disclaimer sentences and `Plans plus actions plus quarantined equals source rows: **true**`.

Then open http://127.0.0.1:4175. The summary numbers 8, 2, 2, and 4 appear without a click. The quarantine table lists line 4, line 7, line 8, and line 9. The action title for `LEG-004` starts with a quote. Buncombe status text is Under Review on a light background. Both footer sentences remain. The schema section says the coordinator, summary, email, project code, description, federal share, percent complete, and lead agency are unset.

Stop. Do not commit. Do not build the recovery demo. Do not edit `parseCsv` or `sanitizeText`. If those two functions change, stop and re-run `npm test` in `01-statewide-inventory`.
