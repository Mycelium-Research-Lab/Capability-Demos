import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const html = fs.readFileSync(
  path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../public/index.html'),
  'utf8'
);
const css = fs.readFileSync(
  path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../shared/b3a/b3a.css'),
  'utf8'
);
const govcon = fs.readFileSync(
  path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../shared/b3a/govcon.js'),
  'utf8'
);

test('inventory page shows the proof, both disclaimers, and loads on open', () => {
  assert.match(html, /Sample of three entities/);
  assert.match(html, /id="counts"/);
  assert.match(html, /id="quarantine"/);
  assert.match(html, /Quarantined source rows/);
  assert.match(html, /Entity type/);
  assert.match(html, /'criticality-' \+ process.criticality.toLowerCase\(\)/);
  assert.match(html, /The sample inventory did not load/);
  assert.match(html, /data\/report\.json/);
  assert.match(html, /document.addEventListener\('DOMContentLoaded'/);
  assert.match(html, /href="#main-content"/);
  assert.match(html, /id="main-content"/);
  assert.match(html, /aria-live="polite"/);
  assert.match(html, /<th scope="col">/);
  assert.match(html, /data-theme-set="daylight"/);
  assert.match(html, /data-theme-set="command-dark"/);
  assert.match(html, /aria-label="Daylight Technical"/);
  assert.match(html, /aria-label="Command Dark"/);
  assert.match(html, /<svg class="theme-icon"/);
  assert.match(html, /mycelium-b3a-theme/);
  assert.match(html, /b3a\/b3a\.css/);
  assert.match(css, /\.criticality-mission-essential/);
  assert.match(css, /\.criticality-important/);
  assert.match(css, /\.criticality-deferrable/);
  assert.match(css, /--crit-me-fg: #b91c1c/);
  assert.match(css, /--crit-imp-fg: #854d0e/);
  assert.match(css, /--crit-def-fg: #0369a1/);
  const meRule = css.match(/\.criticality-mission-essential\s*\{[^}]+\}/)[0];
  assert.doesNotMatch(meRule, /--green/);
  assert.match(html, /Capability demo./);
  assert.match(html, /not affiliated with or endorsed by NCDIT or NCEM/);
  assert.match(html, /SIMULATED DATA/);
  assert.match(html, /Capability Demo \| Analyst View/);
  assert.match(html, /id="sync-status"/);
  assert.match(html, /id="error-banner"/);
  assert.match(html, /b3a\/govcon\.js/);
  assert.match(html, /MyceliumGovCon\.confirmDestructive/);
  assert.match(css, /font-variant-numeric: tabular-nums/);
  assert.match(css, /@media print/);
  assert.match(css, /\.error-banner/);
  assert.match(css, /\.empty-state/);
  assert.match(css, /\.govcon-dialog/);
  assert.match(govcon, /In production this action is audit-logged/);
  assert.match(govcon, /Last synced/);
  assert.match(govcon, /REF-/);
});

test('B3-A stylesheet locks IBM Plex and high-contrast selection', () => {
  assert.match(css, /font-family: 'IBM Plex Sans'/);
  assert.match(css, /font-family: 'IBM Plex Mono'/);
  assert.match(css, /--font-sans: 'IBM Plex Sans'/);
  assert.match(css, /--font-mono: 'IBM Plex Mono'/);
  assert.match(css, /font-display: block/);
  assert.match(css, /::selection/);
  assert.match(css, /--selection-bg/);
  assert.match(css, /option:checked/);
  assert.doesNotMatch(css, /Georgia|Times New Roman|Arial|Helvetica|Segoe UI|ui-monospace|fonts\.googleapis|purple/i);
  assert.doesNotMatch(html, /Georgia|Times New Roman|fonts\.googleapis|Segoe UI/i);
});
