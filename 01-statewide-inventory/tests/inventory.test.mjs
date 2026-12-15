import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildInventory } from '../src/inventory.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const csvPath = path.resolve(__dirname, '../sample-agency-inventory/legacy_agency_systems.csv');

test('accepts in-range processes and quarantines bad ranks, duplicates, and blank ids', () => {
  const csv = fs.readFileSync(csvPath, 'utf8');
  const result = buildInventory(csv);

  assert.equal(result.totalRows, 12);
  assert.equal(result.systems.length, 9);
  assert.equal(result.quarantined.length, 3);
  assert.equal(result.systems.length + result.quarantined.length, result.totalRows);
  assert.equal(result.disclaimer, 'Capability demo.');

  const ids = result.systems.map((s) => s.systemId).sort();
  assert.deepEqual(ids, [
    'SYS-ALERT',
    'SYS-CYCLE-A',
    'SYS-CYCLE-B',
    'SYS-DIR',
    'SYS-FORM',
    'SYS-GHOST',
    'SYS-LIC',
    'SYS-PAY',
    'SYS-SHELTER'
  ]);

  const form = result.systems.find((s) => s.systemId === 'SYS-FORM');
  assert.equal(form.systemName, "'=CMD|calc");

  const reasons = result.quarantined.map((q) => q.reason);
  assert.ok(reasons.some((r) => r.includes('outside the top 5')));
  assert.ok(reasons.some((r) => r.includes('Duplicate system_id')));
  assert.ok(reasons.some((r) => r.includes('Missing system_id')));

  const coastal = result.entities.find((e) => e.entityId === 'ENT-COAST');
  assert.equal(coastal.entityType, 'Board');
  assert.equal(coastal.processes.length, 2);
  assert.equal(coastal.processes[0].rank, 1);
  assert.equal(coastal.processes[0].name, 'Issue sample public alerts');
});

test('is idempotent for the same extract', () => {
  const csv = fs.readFileSync(csvPath, 'utf8');
  assert.deepEqual(buildInventory(csv), buildInventory(csv));
});
