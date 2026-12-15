# Hazard Risk Explorer (Full Stack Demo) - baseline findings

Measured on 11 Dec 2026 against the already-running servers:

- API `http://localhost:5080` — .NET 10.0.16, SQLite (`hazard-risk-dev.db`), dev persona bypass on
- Web `http://localhost:5173` — Vite dev server

Load tool: `autocannon@7`, 8 seconds, pipelining 1, header `X-Dev-User-Email: analyst@ncem.gov`. Autocannon's histogram exposes p90 and p97.5, not p95, so the load tables use p97.5 as the upper band. Single-request samples are 12 timed calls after 3 warmups.

Reproduce from a scratch folder (do not add these packages to the app):

```bash
npm install autocannon@7
node bench.mjs
```

## 1. API load

Seed behind this run: 100 counties, 1,000 hazard rows, 986 disaster rows, 8 mitigation projects. `GET /api/counties` includes all three child collections and then counts them in memory, so each call materializes about 1,994 child rows to build a 40.9 KB summary.

### Single request (warm)

| Endpoint | Bytes | min | p50 | slowest of 12 |
|---|---:|---:|---:|---:|
| `GET /api/counties` | 40,905 | 152 ms | 158 ms | 174 ms |
| `GET /api/counties/37129` | 7,106 | 3.7 ms | 4.8 ms | 9.1 ms |
| `GET /api/counties/stats` | 268 | 3.4 ms | 4.0 ms | 6.2 ms |
| `GET /api/exports/statewide-report.pdf` | 97,694 | 41 ms | 44 ms | 52 ms |

`GET /api/counties` p50 is 158 ms, above the 50 ms line, before any concurrency. The JSON is not large. The time is the eager load.

### Concurrent (8 s)

| Endpoint | Conns | req/s | p50 | p90 | p97.5 | p99 | errors |
|---|---:|---:|---:|---:|---:|---:|---:|
| `GET /api/counties` | 10 | 57.3 | 166 ms | 188 ms | 282 ms | 309 ms | 0 |
| `GET /api/counties` | 50 | 61.8 | 757 ms | 1,065 ms | 1,208 ms | 1,355 ms | 0 |
| `GET /api/counties` | 100 | 57.8 | 1,779 ms | 2,005 ms | 2,770 ms | 2,772 ms | 0 |
| `GET /api/counties/37129` | 10 | 1,048 | 5 ms | 17 ms | 30 ms | 45 ms | 0 |
| `GET /api/counties/37129` | 50 | 555 | 83 ms | 145 ms | 196 ms | 230 ms | 0 |
| `GET /api/counties/37129` | 100 | 391 | 249 ms | 338 ms | 403 ms | 433 ms | 0 |
| `GET /api/counties/stats` | 10 | 306 | 28 ms | 62 ms | 93 ms | 115 ms | 0 |
| `GET /api/counties/stats` | 50 | 270 | 169 ms | 289 ms | 390 ms | 436 ms | 0 |
| `GET /api/counties/stats` | 100 | 211 | 429 ms | 655 ms | 766 ms | 862 ms | 0 |
| statewide PDF | 10 | 114 | 50 ms | 212 ms | 361 ms | 438 ms | 0 |
| statewide PDF | 50 | 99.1 | 434 ms | 748 ms | 1,185 ms | 1,623 ms | 0 |
| statewide PDF | 100 | 99.1 | 899 ms | 1,490 ms | 1,748 ms | 2,121 ms | 0 |

County-list throughput stays near 58 req/s at 10, 50, and 100 connections. Extra connections only add queue time. Detail and stats stay fast for one caller and slow down as the pool queues. The PDF is about 45 ms for one caller and plateaus near 99 req/s once 50 connections are open, with p97.5 of 1.7 s at 100 connections. Every PDF response also writes an audit row.

### Project-code race

40 parallel `POST /api/mitigation-projects` as `analyst@ncem.gov`, all `FundingProgram=HMGP`, Wake County FIPS `37183`.

| Result | Count |
|---|---:|
| 201 Created | 9 |
| 500 Unique constraint | 31 |
| Duplicate codes saved | 0 |

`CreateProject` does `CountAsync() + 1` and then inserts. The unique index on `ProjectCode` holds, so codes are not duplicated, but the losers come back as HTTP 500 with the SQLite message `UNIQUE constraint failed` in the body.

## 2. Security and dependencies

`dotnet list backend/HazardRiskExplorer.sln package --vulnerable --include-transitive`:

- `Microsoft.Identity.Web` 3.8.4 — NU1902, moderate, [GHSA-699m-v2jh-245p](https://github.com/advisories/GHSA-699m-v2jh-245p) (CVE-2026-80092)
- No other vulnerable NuGet packages, including transitive

The advisory is about interactive sign-in plus delegated downstream API calls. This API uses `AddMicrosoftIdentityWebApi` (bearer tokens for an API). That flow is outside the affected path, so the running app is not in the vulnerable configuration. The package is still flagged. Patched versions are 3.16.0 and 4.16.1. Versions 4.0.0 through 4.16.0 are also affected, so a blind `4.*` float is not safe unless the resolved version is at least 4.16.1. No live Entra tenant is configured here (`entraConfigured: false` on `/api/health`).

`npm audit` in `frontend/`: 9 advisories (2 critical, 4 high, 3 moderate), all under devDependencies (`vitest` 2.x, `vite` 6, `esbuild`, `tinypool`, `@vitest/mocker`, `form-data`, `source-map-js`, `ws`). `npm audit --omit=dev` reports 0. The non-breaking fixes are available for some transitive packages. Clearing the critical vitest/tinypool findings requires vitest 5, a major bump.

CSV export already prefixes `=`, `+`, `-`, and `@` in `CsvExportService.Escape`. That behavior is not covered by a test yet. Invalid FIPS, inactive personas, and `Auth:EnableDevBypass` are implemented (`Program.cs` requires Development, and `DevPersonaAuthHandler` requires `IsActive`), and they are not covered by tests yet.

## 3. Frontend accessibility and layout

Lighthouse 13.8.0, headless, sign-in document only (personas require a click, so authenticated screens were measured with axe):

| Category | Score |
|---|---:|
| Accessibility | 1.00 |
| Performance | 0.49 |

FCP 0.6 s, Speed Index 1.3 s, CLS 0, TBT 630 ms, LCP 20.2 s. This is the Vite dev server, not `vite build`. LCP is dominated by waiting on the dev persona request after the earlier API stress, not by a large asset on the sign-in card.

`@axe-core/playwright` 4.10.1, tags `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, signed in as Admin:

| View | Violations |
|---|---|
| Sign-in | 0 |
| Map | 1 serious: `nested-interactive` |
| County drawer | same `nested-interactive` on the map SVG |
| Table | 0 |
| Mitigation tracker | 0 |
| Audit log | 0 |
| Role admin | 0 |

The map SVG is `role="img"` and contains 100 `role="button"` paths. An image must not contain interactive controls.

Keyboard: Tab walked all 100 county paths. Each stop stayed `role="button"` and each `aria-label` was unique (Alamance through the 100th path). Enter opened the drawer. Focus never moved into the drawer, so Escape "restored" the path only because focus had not left it.

Mitigation modal (`role="dialog"`):

- Focus did not move into the dialog on open
- 25 of 25 Tab presses left the dialog
- Escape left the dialog open

Narrow layout, `documentElement.scrollWidth` vs `clientWidth`:

| Viewport | County table page | Mitigation page |
|---|---|---|
| 390 px | overflows, 1,087 vs 390. `.table-scroll` grew to 1,063 px, so it never scrolled | overflows, 455 vs 390. The project table itself does scroll (344 vs 968) |
| 768 px | overflows, 1,087 vs 768 | no page overflow |
| 1,440 px | no page overflow | no page overflow |

`.explorer-single` uses `grid-template-columns: 1fr`, which will not shrink below the table's min-content. `.form-grid` stays two columns at every width. Contrast failures were not reported by axe or Lighthouse on these views.

## 4. SQL Server 2022 vs EF model

`db/init.sql` compared with `HazardRiskDbContext` and the `[Column]` / `[MaxLength]` annotations. There is no EF migrations folder. The running API uses `EnsureCreated` against SQLite, so this is a source diff, not a diff of the live database.

Aligned: decimal scales, string lengths (other than FIPS), unique `ProjectCode`, unique `(CountyFips, HazardType)`, unique email, indexes on region, project county, project status, and audit action, and `ON DELETE CASCADE` for hazards and disasters. Mitigation projects use `Restrict` in EF and omit `ON DELETE` in SQL, which is `NO ACTION`.

Drift:

| Item | `db/init.sql` | EF model |
|---|---|---|
| FIPS columns | `CHAR(5)` | `nvarchar(5)` via `MaxLength(5)` |
| Timestamps | `DATETIME2(3)` | `datetime2(7)` (EF default) |
| `IX_Counties_RiskScore` | descending | ascending |
| `IX_DisasterDeclarations_County_Date` | date descending | both ascending |
| `IX_AuditLogs_Timestamp` | descending | ascending |
| Defaults | `SYSUTCDATETIME()`, `NEWID()`, bit and department defaults | set in C# property initializers, not SQL defaults |

SQL defaults should stay out of the EF model while tests create the schema on SQLite. The column types and index direction can be expressed in `OnModelCreating` without breaking SQLite.

## After the fixes

Re-measured on the same host, same SQLite file, with the API restarted from the project directory so it kept the projects created during the baseline race. The county list is therefore slightly heavier than the baseline (more mitigation rows) and is still much faster. Autocannon 7, 8 seconds, pipelining 1, `X-Dev-User-Email: analyst@ncem.gov`. The load column labeled p97.5 is autocannon's p97.5, not a true p95.

`dotnet test` 11 passed (4 existing, 7 new). `npm test` 3 passed. `npm run build` succeeded. `dotnet list package --vulnerable --include-transitive` reports no vulnerable packages.

### County list

| | Baseline p50 / p97.5 | After p50 / p97.5 | Baseline req/s | After req/s |
|---|---|---|---:|---:|
| One caller | 158 ms / 174 ms | 10.5 ms / 13.1 ms | — | — |
| 10 connections | 166 ms / 282 ms | 10 ms / 31 ms | 57 | 796 |
| 50 connections | 757 ms / 1,208 ms | 42 ms / 86 ms | 62 | 1,094 |
| 100 connections | 1,779 ms / 2,770 ms | 77 ms / 130 ms | 58 | 1,252 |

Zero errors. The 10-connection p97.5 is under the 50 ms line. The response is still about 40.9 KB.

### Statewide PDF

One warm caller dropped from 44 ms to 9.5 ms because the second request is served from the 20-second cache. Concurrent throughput roughly doubled (114, 99, and 99 req/s became 243, 188, and 202). Median latency at 10 connections fell from 50 ms to 11 ms, and at 100 connections from 899 ms to 324 ms.

The upper tail did not fall by the same amount. At 100 connections p97.5 moved from 1.7 s to 2.1 s. The first request in a cold burst still renders QuestPDF, and every request still writes an audit row. Those writes queue on SQLite once many callers arrive together. The cache key includes the display name, so one user's report is not reused for another.

### Project codes

40 parallel HMGP creates: 40 responses were 201, 40 codes were unique, and none failed. The earlier run was 9 created and 31 HTTP 500s. The unique index is still there. Allocation is serialized in-process and retried if another instance wins the same code.

### Accessibility

`@axe-core/playwright` on the same views, after the focus and layout changes: 0 violations, including the map (the SVG is `role="group"`) and the audit log (the scrollable table is a tab stop). Tab still walks all 100 county paths. Escape from the drawer returns focus to the county that opened it. The mitigation dialog takes focus on open, holds all 25 Tab presses, closes on Escape, and returns focus to New Mitigation Project.

The page no longer grows past the viewport at 390, 768, or 1,440 px. The county table scrolls inside `.table-scroll` (at 390 px, 364 vs 1,139). The loaded project table does the same (at 390 px, 364 vs 1,495) while the page stays at 390 px. The earlier automated pass measured the project page while it was still loading, so that check was repeated after the table was on screen.

### Packages

`Microsoft.Identity.Web` is 4.19.0. That is on the patched 4.x line (4.16.1 and later). A floating `4.*` was not used, because 4.0.0 through 4.16.0 are inside GHSA-699m-v2jh-245p. 4.16.1 pulled `Microsoft.Bcl.Cryptography` 10.0.2, which is NU1903 (GHSA-jhxf-6qff-p2jg), so the API project references 10.0.16 directly. No Entra tenant is configured here, so interactive sign-in was not re-tested. `dotnet test` is the compatibility check that ran.

`npm audit` in the frontend dev tree is unchanged. The critical findings are in vitest 2 and its dependencies. Clearing them needs vitest 5. Production dependencies remain clean (`npm audit --omit=dev` was 0 before this work).

### Schema

EF now asks for `char(5)` FIPS columns, `datetime2` precision 3, and the descending indexes from `db/init.sql`. SQL defaults (`SYSUTCDATETIME()`, `NEWID()`) stay in `db/init.sql` only, so SQLite `EnsureCreated` used by the tests still builds. The database file already on disk is not rewritten. `EnsureCreated` does not alter an existing file, so a SQL Server database created from the old model needs a new database or a migration before those column types apply.

## Changes

1. Project `GET /api/counties` in SQL (`Count` and optional hazard score) so the 1,994 child rows are not loaded. Re-check p97.5 at 10 connections against the 50 ms line.
2. Allocate `NC-{PROGRAM}-{YEAR}-{SEQ}` under a lock and retry unique conflicts so a 40-wide burst does not return 500.
3. Single-flight a short cache for the statewide PDF so concurrent callers do not each render QuestPDF. Keep the per-request audit row.
4. Reference `Microsoft.Identity.Web` 4.16.1 (patched 4.x, not an open `4.*` range). Re-run the vulnerable-package scan and `dotnet test`. Entra sign-in cannot be exercised here because no tenant is configured.
5. Add integration tests for CSV formula prefixes, oversized bodies, invalid FIPS, inactive users, production rejection of `Auth:EnableDevBypass=true`, and the concurrent project-code burst.
6. Move focus into the mitigation dialog, trap Tab, close and restore focus on Escape. Move focus to the drawer close button and restore the county path on close. Change the map SVG from `role="img"` to `role="group"`.
7. Keep the county table inside the viewport at 390 px and 768 px, and stack the modal form to one column on a narrow pane.
8. Match EF column types and index direction to `db/init.sql`.
