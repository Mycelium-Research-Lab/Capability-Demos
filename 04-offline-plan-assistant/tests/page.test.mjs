import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const html = fs.readFileSync(
  path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../public/index.html'),
  'utf8'
);

test('roadmap page uses the shared report theme and loads on open', () => {
  assert.match(html, /Recovery roadmap/);
  assert.match(html, /href="#main-content"/);
  assert.match(html, /id="main-content"/);
  assert.match(html, /aria-live="polite"/);
  assert.match(html, /<th scope="col">/);
  assert.match(html, /data-theme-set="daylight"/);
  assert.match(html, /data-theme-set="command-dark"/);
  assert.match(html, /mycelium-b3a-theme/);
  assert.match(html, /b3a\/b3a\.css/);
  assert.match(html, /id="counts"/);
  assert.match(html, /criticality-mission-essential/);
  assert.match(html, /criticality-important/);
  assert.match(html, /criticality-deferrable/);
  assert.match(html, /milestone-blocked/);
  assert.match(html, /document.addEventListener\('DOMContentLoaded'/);
  assert.match(html, /The roadmap did not load/);
  assert.match(html, /data\/roadmap\.json/);
  assert.match(html, /data\/draft\.json/);
  assert.match(html, /The local files do not contain an answer to that question/);
  assert.match(html, /Capability demo./);
  assert.match(html, /not affiliated with or endorsed by NCDIT or NCEM/);
  assert.match(html, /SIMULATED DATA/);
  assert.match(html, /Capability Demo \| Analyst View/);
  assert.match(html, /id="sync-status"/);
  assert.match(html, /id="error-banner"/);
  assert.match(html, /b3a\/govcon\.js/);
  assert.match(html, /data-govcon-unsaved/);
  assert.match(html, /MyceliumGovCon\.confirmDestructive/);
});
