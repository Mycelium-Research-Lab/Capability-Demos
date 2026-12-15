# Monday 3-Minute Walkthrough Script

> Capability demo.

This script walks Demo 5, Hazard Risk Explorer (Full Stack Demo). The NCDIT inventory, recovery sequence, and roadmap are Demos 1, 3, and 4. See `docs/ncdit-41-900311-map.md`.

1. **0:00 - 0:30 | Sign-In & Disclaimer (`http://localhost:5173`)**
   - Point out the footer disclaimer (`Capability demo.`) and Microsoft Entra ID SSO readiness (`msal-react` + `Microsoft.Identity.Web` 4.19.0).
   - Sign in as **Analyst** (`Maya Lin`) or **Admin** (`David Vance`) to show role-based navigation.

2. **0:30 - 1:15 | 100-County Risk Map, Accessible Table & County Profile**
   - Switch **Risk Layer / Hazard** to `Hurricane` to highlight coastal counties.
   - Open **Wake** (`37183`) or **New Hanover** (`37129`): show the 10 FEMA hazards, historical OpenFEMA declarations (`Hurricane Helene`, `Hurricane Florence`), and toggle **Table (Accessible)** for Section 508 / WCAG 2.1 AA parity.

3. **1:15 - 2:05 | County Plan Workflow & Export to Word**
   - Click **County Plan** directly from the county drawer or top nav.
   - Show **Status** (`Draft`, `Under Review`, `Approved`), **Adoption Date**, **Expiration Date**, auto-populated **Hazard Profile Sections**, and **Linked Mitigation Actions** from the project tracker.
   - Update a plan status and click **Export plan to Word** to download the `.docx` package.

4. **2:05 - 2:40 | Mitigation Tracker, Append-Only Audit Log & Benchmarks**
   - Open **Mitigation Tracker** (show HMGP/BRIC/FMA projects and BCR) and **Append-Only Audit Log** (show the `CountyPlanUpdated` / `WordPlanExported` events just recorded).
   - Briefly reference `05-hazard-mitigation-plan-tool/BENCHMARK-FINDINGS.md` (`10.5 ms` county list, `40/40` parallel project creates, `0` axe-core violations).

5. **2:40 - 3:00 | Demos 2, 3 & 4 Tie-In**
   - Highlight `02-legacy-data-migration` (cleaning messy legacy plan/action exports), `03-security-accessibility-pipeline` (OWASP ZAP / Acunetix readiness / Section 508 VPAT), and `04-offline-plan-assistant` (offline DMA 2000 plan drafting).
