# VPAT / Accessibility Conformance Report (internal self-assessment)

> Capability demo.

**This is an internal Mycelium Research Lab self-assessment for simulated capability demos. It is not a certified third-party Section 508 audit, not a VPAT 2.5 issued by an accredited tester, and not a claim of full production ACR coverage for a live agency system.**

| Field | Value |
| --- | --- |
| Product | Capability demos hub + Demos 01–05 (Statewide inventory, Legacy data migration, Security/accessibility pipeline, Offline plan assistant, Hazard Risk Explorer) |
| Version | GitHub Pages static snapshot + local Demo 5 stack |
| Date | 2026-12-25 |
| Standards | WCAG 2.1 Level A and AA; NC Digital Accessibility and Usability Standard; Revised Section 508 mapping |
| Method | Source review, unit tests, Playwright computed-style / keyboard checks, existing `@axe-core` static rules |
| Contact | Simulated operator chrome only (`Capability Demo \| Analyst View`) |

## Product description

The hub and five demos are **simulated-data** operator tools for NCDIT / NCEM capability demonstrations. They share IBM Plex Sans + IBM Plex Mono, Daylight Technical / Command Dark themes, skip-to-content (`#main-content`), and B3-A / GovCon chrome (`SIMULATED DATA`, last-synced UTC stamp, human-readable errors with reference IDs).

## Evaluation summary

| WCAG 2.1 | Conformance | Notes |
| --- | --- | --- |
| 1.1.1 Non-text Content (A) | Supports | Decorative icons `aria-hidden`; theme sun/moon labeled; Demo 5 map `role="group"` with county `aria-label`. |
| 1.3.1 Info and Relationships (A) | Supports | Semantic landmarks, table captions/`th scope="col"`, KPI labels paired with values. |
| 1.3.2 Meaningful Sequence (A) | Supports | Skip link → command bar → main. Drawers and dialogs trap Tab. |
| 1.4.1 Use of Color (A) | Supports | Risk and criticality always pair color with text labels. Operator semantics: crimson = critical, amber/yellow = caution, Orbital Cyan = deferrable/info, emerald = healthy/approved only. Demo 5 map keeps the 5-tier cartographic ramp. |
| 1.4.3 Contrast (Minimum) (AA) | Supports | Text targets 4.5:1+ in Daylight Technical and Command Dark; criticality chips verified in Playwright. |
| 1.4.4 Resize Text (AA) | Supports | Relative type; no viewport locking. |
| 1.4.10 Reflow (AA) | Partially supports | Hub and Demos 01–04 reflow. Demo 5 wide tables stay in `.table-scroll` rather than wrapping every column. |
| 1.4.11 Non-text Contrast (AA) | Supports | 3:1+ for focus rings, selected map halo, and active theme icons. |
| 1.4.13 Content on Hover or Focus (AA) | Supports | No persistent hover-only essential content. |
| 2.1.1 Keyboard (A) | Supports | Theme toggle, tables, Demo 5 map paths, dialogs, and drawer Close are keyboard operable. |
| 2.1.2 No Keyboard Trap (A) | Supports | Native `<dialog>` / custom Tab trap; Esc closes Demo 5 drawer, project modal, and GovCon confirms. |
| 2.2.1 Timing Adjustable (A) | Supports | 15-minute idle warning on form surfaces (Demo 4, Demo 5); operator can continue. Hub and Demos 01–03 are read-only snapshots. |
| 2.4.1 Bypass Blocks (A) | Supports | Skip to `#main-content` on hub, Demos 01–04, Demo 5 sign-in, loading shell, and explorer. |
| 2.4.3 Focus Order (A) | Supports | Dialogs restore trigger focus; drawer focuses Close then restores the county control. |
| 2.4.4 Link Purpose (A) | Supports | Hub cards and skip link have visible purpose. |
| 2.4.6 Headings and Labels (AA) | Supports | One h1 per view; form labels wrap controls. |
| 2.4.7 Focus Visible (AA) | Supports | 2px Orbital Cyan `outline` with 2px offset (`:focus-visible`). |
| 3.2.2 On Input (A) | Supports | Filters do not change context except in-page table/map update, announced via `aria-live="polite"`. |
| 3.3.1 Error Identification (A) | Supports | Human-readable banners with `REF-{prefix}-{4hex}`; no stack traces. |
| 3.3.2 Labels or Instructions (A) | Supports | Required fields labeled; empty states explain next action (Reset filters / Reload snapshot). |
| 4.1.2 Name, Role, Value (A) | Supports | Theme `aria-pressed`, drawer `role="dialog"` `aria-modal="true"`, live regions for status. |
| 4.1.3 Status Messages (AA) | Supports | `aria-live="polite"` for theme, load, filter empty, export, and Demo 5 toasts. |

## Known limitations (honest)

1. These pages are **capability demos with simulated data**, not a production NCEM / NCDIT deployment. Entra ID, SQL Server audit logging, and IIS hosting are demonstrated in Demo 5’s local stack, not in the GitHub Pages snapshot.
2. Native `<select>` option fonts remain OS-controlled; the rest of the UI is IBM Plex only.
3. Print styles force a light paper background and hide interactive chrome (theme toggle, filters, nav). Color-on-color map fills may still need a table export for a fully grayscale briefing packet.
4. Automated axe coverage in this repo is a **static source checklist** plus Playwright visual/font/contrast checks. It is not a full WCAG audit of every dynamic state.
5. Demo 2 has no approve/reject workflow in the UI; destructive coverage is the reload-snapshot confirm (audit-logged in production).

## Surfaces covered

| Surface | Skip link | Live status | Empty / error | Classification chrome |
| --- | --- | --- | --- | --- |
| Hub | Yes | Theme + last synced | N/A (catalog) | SIMULATED DATA · Catalog View |
| Demo 01 Inventory | Yes | Load / theme | Reload sample + REF-INV | Analyst View |
| Demo 02 Migration | Yes | Load / theme | Reload sample + REF-MIG | Analyst View |
| Demo 03 Recovery | Yes | Load / theme | Reload sample + REF-REC | Analyst View |
| Demo 04 Roadmap | Yes | Load / theme / ask | Reload sample + REF-RM / REF-ASK | Analyst View |
| Demo 05 Explorer | Yes | Toast + theme | Reset filters + REF-RISK/MAP/CSV/PDF | `{Role} View` + operator name |
