# Draft Accessibility Conformance Report (VPAT 2.5 - Section 508 / NC Digital Accessibility Standard)

> Capability demo.

- **Product:** Hazard Risk Explorer (Full Stack Demo)
- **Standards Evaluated:** Revised Section 508, North Carolina Digital Accessibility and Usability Standard, WCAG 2.1 Level A and Level AA
- **Automated Tooling:** `@axe-core/playwright` 4.10.1 (`wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`), Lighthouse Accessibility

## Summary Findings

| Criterion | Status | Implementation Notes |
|---|---|---|
| 1.1.1 Non-text Content (A) | Supports | SVG choropleth map uses `role="group"` with descriptive `aria-label`; decorative icons use `aria-hidden="true"`. |
| 1.3.1 Info and Relationships (A) | Supports | Semantic `<header>`, `<nav>`, `<main>`, `<aside>`, `<footer>`, table `<thead>`/`<th scope="col">`, and `<dl>` metric pairs. |
| 1.4.1 Use of Color (A) | Supports | Risk tiers always pair color with numeric scores (`0-100`) and explicit text ratings (`Very High` through `Very Low`). |
| 1.4.3 Contrast (Minimum) (AA) | Supports | Navy (`#0B2545`) and dark ink (`#102A43`) on `#FFFFFF`/`#F4F7FA` exceed 4.5:1; 0 contrast violations reported by axe-core. |
| 2.1.1 Keyboard (A) | Supports | All 100 county SVG paths are Tab-reachable (`tabIndex={0}`, `Enter`/`Space` activation), plus 100% parity **Table (Accessible)** view. |
| 2.4.1 Bypass Blocks (A) | Supports | Includes `<a href="#main-content" class="skip-link">Skip to main content</a>`. |
| 2.4.3 Focus Order (A) | Supports | Mitigation dialog traps Tab/Shift+Tab and restores trigger focus; county drawer moves focus to Close and restores county focus on Escape. |
| 2.4.7 Focus Visible (AA) | Supports | High-contrast `#F59E0B` 3px `:focus-visible` outline across buttons, links, inputs, and map paths. |
| 1.4.10 Reflow (AA) | Supports | Verified at `390 px`, `768 px`, and `1440 px` with zero page-level horizontal overflow; wide tables scroll inside keyboard-focusable `.table-scroll` containers. |
| 4.1.2 Name, Role, Value (A) | Supports | Verified `0` `@axe-core/playwright` violations across Sign-In, Map, County Drawer, Table, Mitigation Tracker, Audit Log, and Role Admin views. |
