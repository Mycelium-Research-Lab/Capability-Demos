# Sample Security & Accessibility Pipeline Report

> Capability demo.

- **NuGet Vulnerability Scan (`dotnet list --vulnerable --include-transitive`):** 0 Critical, 0 High, 0 Moderate
- **npm Production Audit (`npm audit --omit=dev`):** 0 vulnerabilities
- **Automated `@axe-core/playwright` (WCAG 2.1 A/AA + Section 508 tags):** 0 violations across Sign-In, 100-County Map, County Drawer, Accessible Table, Mitigation Tracker, Audit Log, and Role Admin (see `05-hazard-mitigation-plan-tool/BENCHMARK-FINDINGS.md`).
- **Static Accessibility Gate (`axe/check-a11y-rules.mjs`):** 7 / 7 checks passing.
