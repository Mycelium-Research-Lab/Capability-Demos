import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { performance } from 'node:perf_hooks';
import { migrateLegacyExtract } from '../src/migrate.mjs';

const csv = fs.readFileSync(
  path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../sample-legacy-data/legacy_plans_and_actions.csv'),
  'utf8'
);

test('sample migration stays under the measured ceiling', () => {
  migrateLegacyExtract(csv);
  const start = performance.now();
  for (let i = 0; i < 1000; i++) migrateLegacyExtract(csv);
  const ms = performance.now() - start;
  assert.ok(ms < 200, '1000 sample runs took ' + ms.toFixed(1) + ' ms');
});

test('two thousand independent plans stay under 100 ms', () => {
  const header = csv.trim().split(/\r?\n/)[0];
  const lines = [header];
  for (let i = 0; i < 2000; i++) {
    lines.push('LEG-' + String(i).padStart(5, '0') + ',PLAN,37001,Sample,Sample Plan,Approved,2024-01-01,2029-01-01,,,,,');
  }
  const text = lines.join('\n');
  migrateLegacyExtract(text);
  const start = performance.now();
  const result = migrateLegacyExtract(text);
  const ms = performance.now() - start;
  assert.equal(result.plans.length, 2000);
  assert.ok(ms < 100, '2000-row run took ' + ms.toFixed(1) + ' ms');
});
