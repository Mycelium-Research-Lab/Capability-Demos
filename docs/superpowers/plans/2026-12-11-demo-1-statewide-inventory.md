# Demo 1 Statewide Inventory Implementation Plan

> **For Antigravity:** This is your only assignment. Build or verify Demo 1, then stop. Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A local app that turns a messy agency-system extract into NCDIT Deliverable 1: a prioritized inventory of critical processes and supporting systems, with a validation report.

**Architecture:** A pure function accepts or quarantines each CSV row. A report writer stores JSON and Markdown. A `127.0.0.1` page renders the report. Demo 3 and Demo 4 will read the JSON later. This session does not build them.

**Tech Stack:** Node.js ESM, `node:test`, `node:http`. No new npm packages. Reuse `parseCsv` and `sanitizeText` from `02-legacy-data-migration/src/migrate.mjs`.

**Spec:** `docs/superpowers/specs/2026-12-11-ncdit-41-900311-demo-spec.md`

**Code reference:** `docs/superpowers/plans/2026-12-11-demo-2-statewide-inventory.md` has the full source. Write every new file under `01-statewide-inventory`. That reference still says `02-legacy-data-migration` in its steps. Ignore those folder names. Follow the path table in this file.

---

## Chunk 1: Demo 1 only

### Task 1: Stay inside Demo 1

**Files:**
- Create or verify: `01-statewide-inventory/` only
- Read-only import: `02-legacy-data-migration/src/migrate.mjs`

- [ ] **Step 1: Lock the scope**

This session edits `01-statewide-inventory` only.

Leave these folders unchanged: `02-legacy-data-migration`, `03-security-accessibility-pipeline`, `04-offline-plan-assistant`, `05-hazard-mitigation-plan-tool`. Importing `parseCsv` and `sanitizeText` is allowed. Editing `migrate.mjs`, its tests, its README, or its `package.json` is not.

Leave the git index uncommitted. Do not push. Do not make the GitHub repo public.

Use sample entities only: Sample Coastal Board, Sample Piedmont Commission, Sample Mountain Agency. No real agency names. No real NCDIT system names. No pricing, E-Verify, Ariba, internal bid scores, or go/no-go notes.

ASCII hyphen only. No en-dash or em-dash.

Every page and report includes both sentences:

`Capability demo.`

`These are independent capability demonstrations. They are not affiliated with or endorsed by NCDIT or NCEM, and they don't use NCDIT or NCEM systems or data.`

- [ ] **Step 2: Run the suite before editing**

Working directory: `01-statewide-inventory`

```bash
npm test
npm run inventory
```

Expected when the demo is already complete:

- `npm test` exits 0 with 3 passing tests.
- `npm run inventory` prints `Accepted 9 systems, quarantined 3 rows.`
- `reports/inventory-validation-report.md` says accepted plus quarantined equals source rows is **true**.

If all three are true, stop. Report that Demo 1 already meets this plan. Do not rewrite passing files. Do not start Demo 3 or Demo 4.

If the folder is missing, or any check fails, continue to Task 2.

### Task 2: Build the inventory when the checks fail

**Files:**
- Create: `01-statewide-inventory/package.json`
- Create: `01-statewide-inventory/sample-agency-inventory/legacy_agency_systems.csv`
- Create: `01-statewide-inventory/src/inventory.mjs`
- Create: `01-statewide-inventory/src/server.mjs`
- Create: `01-statewide-inventory/public/index.html`
- Create: `01-statewide-inventory/tests/inventory.test.mjs`
- Create: `01-statewide-inventory/tests/server.test.mjs`
- Create: `01-statewide-inventory/README.md`
- Test: `01-statewide-inventory/tests/*.test.mjs`

- [ ] **Step 1: Translate paths from the reference plan**

| Reference plan path | Write it here |
|---|---|
| `02-legacy-data-migration/src/inventory.mjs` | `01-statewide-inventory/src/inventory.mjs` |
| `02-legacy-data-migration/src/server.mjs` | `01-statewide-inventory/src/server.mjs` |
| `02-legacy-data-migration/public/index.html` | `01-statewide-inventory/public/index.html` |
| `02-legacy-data-migration/tests/inventory.test.mjs` | `01-statewide-inventory/tests/inventory.test.mjs` |
| `02-legacy-data-migration/tests/server.test.mjs` | `01-statewide-inventory/tests/server.test.mjs` |
| `02-legacy-data-migration/sample-agency-inventory/legacy_agency_systems.csv` | `01-statewide-inventory/sample-agency-inventory/legacy_agency_systems.csv` |

Copy the CSV, tests, HTML, and server from the reference plan exactly, with those paths. The server listens on `127.0.0.1:4172`.

In `inventory.mjs`, replace `import { parseCsv, sanitizeText } from './migrate.mjs';` with:

```javascript
import { parseCsv, sanitizeText } from '../../02-legacy-data-migration/src/migrate.mjs';
```

`package.json`:

```json
{
  "name": "ncdit-statewide-inventory",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "scripts": {
    "inventory": "node src/inventory.mjs",
    "start": "node src/server.mjs",
    "test": "node --test tests/*.test.mjs"
  }
}
```

README title: `Demo 1: Statewide Prioritized Inventory`. State that this shows Deliverable 1 of NCDIT RFP Lite 41-900311, that the NCEM migrator stays in `02-legacy-data-migration`, and include both disclaimer sentences. Document `npm run inventory`, `npm start`, and `npm test`. `npm start` serves http://127.0.0.1:4172.

- [ ] **Step 2: Match these outcomes**

The sample CSV has 12 data rows and no commas inside fields.

Accepted system ids, sorted: `SYS-ALERT`, `SYS-CYCLE-A`, `SYS-CYCLE-B`, `SYS-DIR`, `SYS-FORM`, `SYS-GHOST`, `SYS-LIC`, `SYS-PAY`, `SYS-SHELTER`.

Quarantine exactly 3 rows:

- `SYS-NEWS` because process rank 6 is outside the top 5
- the second `SYS-ALERT` because the system id is a duplicate
- the blank system id row because `system_id` is missing

`SYS-FORM` system name is `'=CMD|calc` after formula sanitizing.

Sample Coastal Board (`ENT-COAST`) is a Board with 2 processes. Rank 1 is `Issue sample public alerts`.

`buildInventory` on the same CSV returns the same object twice.

The page has `Statewide prioritized inventory`, a skip link to `#main-content`, and both disclaimer sentences.

- [ ] **Step 3: Re-run and stop**

Working directory: `01-statewide-inventory`

```bash
npm test
npm run inventory
```

Expected: 3 tests pass, and the inventory command prints `Accepted 9 systems, quarantined 3 rows.`

Then run the NCEM migrator once, without editing it:

```bash
npm test
```

Working directory: `02-legacy-data-migration`

Expected: its existing tests still pass.

Stop. Do not build the recovery sequence or the roadmap in this session. Do not commit.

Reports for a later session:

- `01-statewide-inventory/reports/normalized-inventory.json`
- `01-statewide-inventory/reports/inventory-validation-report.md`
