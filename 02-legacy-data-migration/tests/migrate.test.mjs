import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { migrateLegacyExtract, normalizeDate, sanitizeText } from '../src/migrate.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

test('normalizes MM/DD/YYYY and ISO dates while rejecting invalid calendar dates', () => {
  assert.equal(normalizeDate('08/15/2025'), '2025-08-15T00:00:00Z');
  assert.equal(normalizeDate('2024-05-01'), '2024-05-01T00:00:00Z');
  assert.equal(normalizeDate('2025-13-40'), 'INVALID');
});

test('neutralizes spreadsheet formula prefixes', () => {
  assert.equal(sanitizeText("=CMD|' /C calc'!A0"), "'=CMD|' /C calc'!A0");
  assert.equal(sanitizeText('+1+1'), "'+1+1");
  assert.equal(sanitizeText('-2+3'), "'-2+3");
  assert.equal(sanitizeText('@SUM(A1)'), "'@SUM(A1)");
  assert.equal(sanitizeText('\t=1+1'), "'=1+1");
  assert.equal(sanitizeText('\r=1+1'), "'=1+1");
  assert.equal(sanitizeText('Normal Title'), 'Normal Title');
});

test('migrates valid plans/actions and quarantines bad FIPS, dates, negative costs, and duplicates', () => {
  const csv = fs.readFileSync(
    path.resolve(__dirname, '../sample-legacy-data/legacy_plans_and_actions.csv'),
    'utf8'
  );
  const res = migrateLegacyExtract(csv);

  assert.equal(res.totalRows, 8);
  assert.equal(res.plans.length, 2);
  assert.equal(res.actions.length, 2);
  assert.equal(res.quarantined.length, 4);
  assert.equal(res.plans[1].status, 'Under Review');
  assert.ok(res.actions[0].title.startsWith("'=CMD"));
});

test('is idempotent for the same extract', () => {
  const csv = fs.readFileSync(
    path.resolve(__dirname, '../sample-legacy-data/legacy_plans_and_actions.csv'),
    'utf8'
  );
  assert.equal(JSON.stringify(migrateLegacyExtract(csv)), JSON.stringify(migrateLegacyExtract(csv)));
});
