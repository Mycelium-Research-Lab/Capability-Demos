import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const html = fs.readFileSync(
  path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../public/index.html'),
  'utf8'
);

test('migration page shows the proof, both disclaimers, and loads on open', () => {
  assert.match(html, /Sample of eight legacy rows/);
  assert.match(html, /id="counts"/);
  assert.match(html, /id="quarantine"/);
  assert.match(html, /Quarantined source rows/);
  assert.match(html, /County FIPS/);
  assert.match(html, /status-approved/);
  assert.match(html, /status-under-review/);
  assert.match(html, /status-in-progress/);
  assert.match(html, /The sample extract did not load/);
  assert.match(html, /data\/report\.json/);
  assert.match(html, /document.addEventListener\('DOMContentLoaded'/);
  assert.match(html, /href="#main-content"/);
  assert.match(html, /id="main-content"/);
  assert.match(html, /aria-live="polite"/);
  assert.match(html, /<th scope="col">/);
  assert.match(html, /\.skip-link:focus/);
  assert.match(html, /Plans plus actions plus quarantined equals source rows/);
  assert.match(html, /Not in this sample extract/);
  assert.match(html, /Capability demo./);
  assert.match(html, /not affiliated with or endorsed by NCDIT or NCEM/);
});
