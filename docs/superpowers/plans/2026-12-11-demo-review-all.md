# Review of all five demos for Antigravity

> **For Antigravity:** Apply this review, then stop. Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Close the remaining gaps a reviewer can see, and leave the passing data rules and the shared report theme in place.

**Do not commit. Do not push.** ASCII hyphen only. No new npm packages. No React on Demos 1 through 4.

Demo 1 needs no code change. Demos 1, 2, 3, and 4 already share the report theme (`#f4f1ea` page, `#1d3b2d` headers, summary cards, light tier colors, dark-text buttons). Do not restyle them, and do not restyle Hazard Risk Explorer (Full Stack Demo) away from Bootstrap.

---

## What already passes

Leave these results in place:

- Demo 1: 9 accepted, 3 quarantined, both disclaimer sentences, page loads on open.
- Demo 2: 2 plans, 2 actions, 4 quarantined, formula title prefixed with a quote. `parseCsv`, `sanitizeText`, and `migrateLegacyExtract` stay unchanged.
- Demo 3: order `SYS-DIR`, `SYS-ALERT`, `SYS-FORM`, `SYS-GHOST`, `SYS-LIC`, `SYS-PAY`. Parked: `SYS-CYCLE-A`, `SYS-CYCLE-B`, `SYS-SHELTER`. Gaps: Windows Server 2008, blank vendor, Windows Server 2012. `npm run audit:static` still checks `05-hazard-mitigation-plan-tool/src/Web/src`.
- Demo 4: each technical gap has an owner and a milestone. The Paris question is refused. `roadmap.mjs` and `server.mjs` contain no `fetch(`, `https.request`, `net.connect`, `node:dns`, or `node:https`.
- Demo 5 disclaimer stays this exact sentence in `App.tsx` and `SignInScreen.tsx`: `Capability demo.`

Out of scope: a live Entra tenant, a Windows Server 2022 machine, an Acunetix scan, invented staff emails, and inserting incomplete rows into SQL Server.

---

## Critique

1. Demo 2 lists the columns that block a SQL insert, but only as one paragraph. A reviewer cannot see that each accepted row is blocked. Do not invent the missing values, and do not insert the rows.
2. Demo 3 says `Confirm SYS-DIR are online.` A single predecessor should use `is`. The accessibility checks and the Acunetix readiness note are off the page, so the recovery screen looks like the whole demo.
3. Demo 4's roadmap covers outdated operating systems and a blank vendor. It does not cover the three systems parked in a cycle. The county hazard draft still runs only from `npm run draft`, so the page never shows it.
4. Demo 5 is the full stack. The development persona buttons can be read as a live Entra sign-in. The web tests for the new name have not been run in this session because `src/Web/node_modules` is missing.

---

## Chunk 1: Demo 2 insert preview

**Folder:** `02-legacy-data-migration` only.

### Task 1: Show each blocked row

**Files:**
- Create: `02-legacy-data-migration/src/insert-preview.mjs`
- Create: `02-legacy-data-migration/tests/insert-preview.test.mjs`
- Modify: `02-legacy-data-migration/src/server.mjs`
- Modify: `02-legacy-data-migration/public/index.html`

- [ ] **Step 1: Add the preview function and test**

`insertPreview(result)` returns one entry per accepted plan and action. Every `insert` value is `false`. Plan entries use table `CountyPlans` and `missing` equal to `PlanCoordinator`, `ExecutiveSummary`, `UpdatedByEmail`. Action entries use table `MitigationProjects` and `missing` equal to `ProjectCode`, `Description`, `FederalShareUsd`, `PercentComplete`, `LeadAgency`, `CreatedByEmail`. The sample result has 2 plan entries and 2 action entries.

- [ ] **Step 2: Attach it to the report JSON**

In `createMigrationServer`, add `insertPreview` to the JSON from `insertPreview(result)`. Do not change `migrateLegacyExtract`.

- [ ] **Step 3: Render the table on the existing page**

Keep the current theme and the "Not in this sample extract" section. Under it, add a table captioned `Rows not inserted`. Columns: Legacy ID, Table, Insert, Missing columns. Fill it from `report.insertPreview`. The Insert cell text is `No`. Missing columns are joined with a comma and a space.

- [ ] **Step 4: Run**

Working directory: `02-legacy-data-migration`

```bash
npm test
```

Expected: the previous tests still pass, and the new preview test passes.

---

## Chunk 2: Demo 3 wording and visible checks

**Folder:** `03-security-accessibility-pipeline` only. Do not edit `05-hazard-mitigation-plan-tool`.

### Task 2: Singular predecessor, then show the static checks

**Files:**
- Modify: `03-security-accessibility-pipeline/src/recovery.mjs`
- Modify: `03-security-accessibility-pipeline/src/server.mjs`
- Modify: `03-security-accessibility-pipeline/public/index.html`
- Modify: `03-security-accessibility-pipeline/tests/recovery.test.mjs`

- [ ] **Step 1: Fix the first restoration step**

When `dependsOn` has one id, the first step is `Confirm SYS-DIR is online.` When it has several, use `are`. When it has none, keep `Confirm no predecessor systems are online.` Add a test that the alert row contains `is online` and the identity row still contains `no predecessor systems`.

- [ ] **Step 2: Serve the existing checker**

Add `GET /api/audit` on the recovery server. It returns the array from `runStaticAccessibilityChecks()` in `axe/check-a11y-rules.mjs`. Do not change those checks. The required NCEM disclaimer sentence stays exact.

- [ ] **Step 3: Add a section to the themed page**

Keep the recovery tables. Add a heading `Demo 5 static checks` and a table body `id="checks"` with columns Check and Result. Load it on open from `/api/audit`. Result text is `PASS` or `FAIL`. Above the table, include this sentence: `Static source checks for Hazard Risk Explorer (Full Stack Demo). This is not an Acunetix scan. Readiness notes are in docs/acunetix-readiness.md.`

- [ ] **Step 4: Run**

Working directory: `03-security-accessibility-pipeline`

```bash
npm test
npm run audit:static
npm run recover
```

Expected: tests pass, every audit line is PASS, and recover still prints `Sequenced 6 systems, parked 3, gaps 3.`

---

## Chunk 3: Demo 4 cycle rows and county draft

**Folder:** `04-offline-plan-assistant` only. Read the seed file. Do not edit it.

### Task 3: Put parked systems on the roadmap

**Files:**
- Modify: `04-offline-plan-assistant/src/roadmap.mjs`
- Modify: `04-offline-plan-assistant/tests/roadmap.test.mjs`
- Modify: `04-offline-plan-assistant/public/index.html`

- [ ] **Step 1: Add a failing test**

Build a plan whose `cycles` array has `SYS-CYCLE-A` and whose inventory has that system with `businessOwnerRole` `Sample logistics lead`. The roadmap item gap is `Recovery cycle`, the closure action matches `/cycle-free/`, and the milestone is `Blocked until a cycle-free recovery order exists.` The existing three-gap test stays at length 3 because its `cycles` array is empty.

- [ ] **Step 2: Append cycle items after gap items**

Use the next `RD-` id. Do not drop the gap items. `server.mjs` must still contain none of the outbound tokens listed above.

- [ ] **Step 3: Count blocked rows on the page**

The summary cards stay Roadmap items, Week 4, Week 8, and Week 12. Add a fifth card, Blocked, for items whose milestone is not Week 4, Week 8, or Week 12. The milestone cell already uses `milestone-blocked` for that text.

### Task 4: Show one local county draft

**Files:**
- Modify: `04-offline-plan-assistant/src/server.mjs`
- Modify: `04-offline-plan-assistant/public/index.html`
- Modify: `04-offline-plan-assistant/tests/offline-server.test.mjs`

- [ ] **Step 1: Add `GET /api/draft`**

Call `draftOfflinePlanSection({ fips: '37021', hazardType: 'Riverine Flooding' })` and return that object. Do not add an outbound client. The offline-server test must still find no outbound token in `server.mjs`.

- [ ] **Step 2: Add a panel on the themed page**

Heading: `Local county draft`. On open, fetch `/api/draft` and show the county name, the hazard, and the first line of `draftText`. Include the sentence `This draft is built from the local seed. It does not call the network.`

- [ ] **Step 3: Run**

Working directory: `04-offline-plan-assistant`

```bash
npm test
```

Expected: the county draft tests still pass, the new cycle test passes, and the server test still reports `outboundCalls` 0.

---

## Chunk 4: Demo 5 name check and persona label

**Folder:** `05-hazard-mitigation-plan-tool` only for this chunk. Do not change the disclaimer sentence. Do not change the SQL schema. Do not remove Bootstrap.

### Task 5: Run the renamed UI tests

- [ ] **Step 1: Install and test the web app if `src/Web/node_modules` is missing**

Working directory: `05-hazard-mitigation-plan-tool/src/Web`

```bash
npm ci
npm test
```

Working directory: `05-hazard-mitigation-plan-tool`

```bash
dotnet test
```

Expected: the sign-in heading test finds `Hazard Risk Explorer (Full Stack Demo)`. If a test fails only because it still expects the old title, update that expectation. Do not change passing behavior.

- [ ] **Step 2: Label the development personas**

In `SignInScreen.tsx`, above the persona buttons, add this sentence: `Development personas stand in for Microsoft Entra ID on this machine.` Leave the footer disclaimer sentence exact.

- [ ] **Step 3: Re-run the web test**

Working directory: `05-hazard-mitigation-plan-tool/src/Web`

```bash
npm test
```

Expected: pass. Then open the sign-in screen and confirm the new sentence and the exact disclaimer.

Stop. Do not commit. Do not open a sixth demo.
