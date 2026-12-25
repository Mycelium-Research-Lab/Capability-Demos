import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { tryServeB3a } from '../../shared/b3a/serve.mjs';
import { migrateLegacyExtract, writeMigrationReports } from './migrate.mjs';
import { insertPreview } from './insert-preview.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const demoRoot = path.resolve(__dirname, '..');
const pagePath = path.join(demoRoot, 'public/index.html');

export function createMigrationServer({ loadReport } = {}) {
  const readReport = loadReport || (() => {
    const csv = fs.readFileSync(path.join(demoRoot, 'sample-legacy-data/legacy_plans_and_actions.csv'), 'utf8');
    const result = migrateLegacyExtract(csv);
    writeMigrationReports(result);
    return result;
  });

  return http.createServer((req, res) => {
    if (tryServeB3a(req, res)) return;
    if (req.url === '/api/report') {
      const report = readReport();
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ...report, insertPreview: report.insertPreview ?? insertPreview(report) }));
      return;
    }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(fs.readFileSync(pagePath));
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const server = createMigrationServer();
  server.listen(4175, '127.0.0.1', () => {
    console.log('Migration demo at http://127.0.0.1:4175');
  });
}
