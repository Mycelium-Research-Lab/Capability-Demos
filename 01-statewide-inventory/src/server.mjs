import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { tryServeB3a } from '../../shared/b3a/serve.mjs';
import { buildInventory, writeInventoryReports } from './inventory.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const demoRoot = path.resolve(__dirname, '..');
const pagePath = path.join(demoRoot, 'public/index.html');

export function createInventoryServer({ loadReport } = {}) {
  const readReport = loadReport || (() => {
    const csv = fs.readFileSync(path.join(demoRoot, 'sample-agency-inventory/legacy_agency_systems.csv'), 'utf8');
    const result = buildInventory(csv);
    writeInventoryReports(result);
    return result;
  });

  return http.createServer((req, res) => {
    if (tryServeB3a(req, res)) return;
    if (req.url === '/api/report') {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(readReport()));
      return;
    }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(fs.readFileSync(pagePath));
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const server = createInventoryServer();
  server.listen(4172, '127.0.0.1', () => {
    console.log('Inventory demo at http://127.0.0.1:4172');
  });
}
