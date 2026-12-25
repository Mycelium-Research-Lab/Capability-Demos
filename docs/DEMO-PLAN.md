# Master Demo Specification (DEMO-PLAN.md)

> Capability demo.

## Purpose
This workspace demonstrates technical depth, security rigor, accessibility compliance, and domain understanding for two related North Carolina buys.

The NCEM Hazard Mitigation Plan Tool RFI (19-RFI-2477608782-RMT) is shown by Demo 5, Hazard Risk Explorer (Full Stack Demo), Demo 2 (legacy migration), and the security, accessibility, and offline drafting tools in Demos 3 and 4.

NCDIT RFP Lite 41-900311 is an assessment, not a software build. Demo 1 is the statewide inventory. Demo 3 adds the recovery sequence. Demo 4 adds the gap roadmap. See `docs/ncdit-41-900311-map.md`.

## Core Principles
1. **Exact Target Stack:** `.NET 10` (`net10.0`), `EF Core 10`, `React 18`, `Bootstrap 5.3.x`, `SQL Server 2022`, `Microsoft Entra ID`, and `Windows Server 2022 + IIS` deployment support.
2. **Real Public Data & County Coverage:** All 100 North Carolina counties (`FIPS 37001-37199`), FEMA NRI-aligned hazard profiles, and 986 real OpenFEMA disaster declarations.
3. **Verifiable Quality:** Every demo includes automated tests (`xUnit`, `Vitest`, `node --test`), reproducible benchmark metrics (`05-hazard-mitigation-plan-tool/BENCHMARK-FINDINGS.md`), and zero unpinned high/critical package advisories.
4. **Standards Alignment:** Built for **Section 508**, the **North Carolina Digital Accessibility and Usability Standard**, **WCAG 2.1 AA**, and **Acunetix / OWASP ZAP** zero Critical/High findings readiness. Internal self-assessment: `docs/VPAT-ACR.md` (not a certified third-party ACR).
5. **Mandatory Disclaimer:** Every UI view, README, and exported Word plan carries `Capability demo.`
