import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { once } from 'node:events';
import { migrateLegacyExtract } from '../src/migrate.mjs';
import { insertPreview } from '../src/insert-preview.mjs';
import { createMigrationServer } from '../src/server.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const demoRoot = path.resolve(__dirname, '..');

test('insertPreview marks every accepted plan and action as blocked with required missing columns', () => {
  const csv = fs.readFileSync(path.join(demoRoot, 'sample-legacy-data/legacy_plans_and_actions.csv'), 'utf8');
  const result = migrateLegacyExtract(csv);
  const preview = insertPreview(result);

  assert.equal(preview.length, 4);
  const planRows = preview.filter((row) => row.table === 'CountyPlans');
  const actionRows = preview.filter((row) => row.table === 'MitigationProjects');
  assert.equal(planRows.length, 2);
  assert.equal(actionRows.length, 2);

  for (const row of preview) {
    assert.equal(row.insert, false);
  }
  for (const row of planRows) {
    assert.deepEqual(row.missing, ['PlanCoordinator', 'ExecutiveSummary', 'UpdatedByEmail']);
  }
  for (const row of actionRows) {
    assert.deepEqual(row.missing, [
      'ProjectCode',
      'Description',
      'FederalShareUsd',
      'PercentComplete',
      'LeadAgency',
      'CreatedByEmail'
    ]);
  }
});

test('server attaches insertPreview to /api/report and page renders Rows not inserted table', async () => {
  const server = createMigrationServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address();

  const html = await (await fetch(`http://127.0.0.1:${port}/`)).text();
  assert.match(html, /<caption>Rows not inserted<\/caption>/);
  assert.match(html, /id="insert-preview"/);
  assert.match(html, /Missing columns/);

  const body = await (await fetch(`http://127.0.0.1:${port}/api/report`)).json();
  assert.equal(body.insertPreview.length, 4);
  assert.equal(body.insertPreview.every((row) => row.insert === false), true);
  server.close();
});
