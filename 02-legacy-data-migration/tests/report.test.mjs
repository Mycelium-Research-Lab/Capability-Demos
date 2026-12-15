import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { migrateLegacyExtract, writeMigrationReports } from '../src/migrate.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

test('validation report states equality and both disclaimers', () => {
  const csv = fs.readFileSync(
    path.resolve(__dirname, '../sample-legacy-data/legacy_plans_and_actions.csv'),
    'utf8'
  );
  const report = writeMigrationReports(migrateLegacyExtract(csv));
  assert.match(report, /Plans plus actions plus quarantined equals source rows: \*\*true\*\*/);
  assert.match(report, /Capability demo./);
  assert.match(report, /not affiliated with or endorsed by NCDIT or NCEM/);
});
