# RFI Requirements Map

> Capability demo.

| RFI Requirement | Proven By | Verification / Evidence |
|---|---|---|
| .NET 10 + EF Core 10 Web API | Demo 5 (`05-hazard-mitigation-plan-tool/src/Api`) | `dotnet test` (14/14 xUnit tests passing) |
| React 18 + TypeScript + Bootstrap 5.3.x UI | Demo 5 (`05-hazard-mitigation-plan-tool/src/Web`) | `npm run build` + `npm test` (3/3 Vitest tests) |
| SQL Server 2022 Schema & Constraints | Demo 5 (`db/init.sql`, `HazardRiskDbContext.cs`) | `CHAR(5)` FIPS, `DATETIME2(3)`, `DECIMAL(18,2)`, descending indexes |
| Windows Server 2022 & IIS On-Premises Hosting | Demo 5 (`deploy/iis/web.config`, `deploy/iis/README.md`) | `AspNetCoreModuleV2` `inprocess` config + security headers |
| Microsoft Entra ID Sign-In & RBAC (`Viewer`, `Analyst`, `Admin`) | Demo 5 (`Program.cs`, `AuthContext.tsx`, `AdminController.cs`) | Fail-closed prod guard + RBAC integration tests |
| 100-County Hazard Risk Map & Disaster History | Demo 5 (`NorthCarolinaMap.tsx`, `CountiesController.cs`) | 100 NC counties, 1,000 hazard rows, 986 OpenFEMA declarations |
| County Hazard Mitigation Plan Workflow (`Draft` / `Under Review` / `Approved`, Adoption/Expiration, Word Export) | Demo 5 (`CountyPlansController.cs`, `CountyPlanView.tsx`, `WordExportService.cs`) | Live UI edit workflow + `.docx` OOXML ZIP test |
| Mitigation Project Tracker & Append-Only Audit Log | Demo 5 (`MitigationProjectsController.cs`, `AuditLogsController.cs`) | Parallel code allocation (40/40 unique 201s) + audit records |
| Legacy Plan & Action Data Migration | Demo 2 (`02-legacy-data-migration`) | ETL normalization, bad-row quarantine, validation reports + tests |
| Security & Accessibility Pipeline (OWASP ZAP, Acunetix bar, Section 508 / NC Standard / WCAG 2.1 AA) | Demo 3 (`03-security-accessibility-pipeline`) + `docs/accessibility/vpat-draft.md` | `0` axe-core violations, `0` vulnerable prod packages |
| Offline / Air-Gapped Plan Drafting Assistant | Demo 4 (`04-offline-plan-assistant`) | Zero outbound network calls + grounded section drafting tests |

NCDIT RFP Lite 41-900311 is a separate buy. Its inventory, recovery order, and roadmap are mapped in `docs/ncdit-41-900311-map.md`.
