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

test('migration page shows the proof, both disclaimers, and loads on open', () => {
  assert.match(html, /Sample of eight legacy rows/);
  assert.match(html, /id="counts"/);
  assert.match(html, /id="quarantine"/);
  assert.match(html, /Quarantined source rows/);
  assert.match(html, /County FIPS/);
  assert.match(html, /function statusClass\(status\)/);
  assert.match(css, /\.status-approved/);
  assert.match(css, /\.status-under-review/);
  assert.match(css, /\.status-in-progress/);
  assert.match(html, /The sample extract did not load/);
  assert.match(html, /data\/report\.json/);
  assert.match(html, /document.addEventListener\('DOMContentLoaded'/);
  assert.match(html, /href="#main-content"/);
  assert.match(html, /id="main-content"/);
  assert.match(html, /aria-live="polite"/);
  assert.match(html, /<th scope="col">/);
  assert.match(html, /data-theme-set="daylight"/);
  assert.match(html, /data-theme-set="command-dark"/);
  assert.match(html, /mycelium-b3a-theme/);
  assert.match(html, /b3a\/b3a\.css/);
  assert.match(html, /Plans plus actions plus quarantined equals source rows/);
  assert.match(html, /Not in this sample extract/);
  assert.match(html, /Capability demo./);
  assert.match(html, /not affiliated with or endorsed by NCDIT or NCEM/);
  assert.match(html, /SIMULATED DATA/);
  assert.match(html, /Capability Demo \| Analyst View/);
  assert.match(html, /id="sync-status"/);
  assert.match(html, /id="error-banner"/);
  assert.match(html, /b3a\/govcon\.js/);
  assert.match(html, /MyceliumGovCon\.formatUtc/);
  assert.match(html, /MyceliumGovCon\.confirmDestructive/);
});
