import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { performance } from 'node:perf_hooks';
import { buildInventory } from '../src/inventory.mjs';

const csv = fs.readFileSync(
  path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../sample-agency-inventory/legacy_agency_systems.csv'),
  'utf8'
);

test('sample inventory stays under the measured ceiling', () => {
  buildInventory(csv);
  const start = performance.now();
  for (let i = 0; i < 1000; i++) buildInventory(csv);
  const ms = performance.now() - start;
  assert.ok(ms < 200, '1000 sample runs took ' + ms.toFixed(1) + ' ms');
});

test('two thousand independent rows stay under 100 ms', () => {
  const header = csv.trim().split(/\r?\n/)[0];
  const row = 'ENT-COAST,Sample Coastal Board,Board,1,Issue sample public alerts,Mission-essential,Sample alerting lead,SYS-X,Sample System,Sample Vendor North,Sample Raleigh hall,Sample operator,Windows Server 2022,';
  const lines = [header];
  for (let i = 0; i < 2000; i++) lines.push(row.replace('SYS-X', 'SYS-' + String(i).padStart(5, '0')));
  const text = lines.join('\n');
  buildInventory(text);
  const start = performance.now();
  const result = buildInventory(text);
  const ms = performance.now() - start;
  assert.equal(result.systems.length, 2000);
  assert.ok(ms < 100, '2000-row run took ' + ms.toFixed(1) + ' ms');
});
