import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { tryServeB3a } from '../../shared/b3a/serve.mjs';
import { buildRecoveryPlan, loadInventoryForRecovery, writeRecoveryReport } from './recovery.mjs';
import { runStaticAccessibilityChecks } from '../axe/check-a11y-rules.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const demoRoot = path.resolve(__dirname, '..');

export function createRecoveryServer({ loadPlan, loadAudit } = {}) {
  const readPlan = loadPlan || (() => {
    const plan = buildRecoveryPlan(loadInventoryForRecovery());
    writeRecoveryReport(plan);
    return plan;
  });
  const readAudit = loadAudit || runStaticAccessibilityChecks;
  return http.createServer((req, res) => {
    if (tryServeB3a(req, res)) return;
    if (req.url === '/api/plan') {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(readPlan()));
      return;
    }
    if (req.url === '/api/audit') {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(readAudit()));
      return;
    }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(fs.readFileSync(path.join(demoRoot, 'public/index.html')));
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const server = createRecoveryServer();
  server.listen(4173, '127.0.0.1', () => {
    console.log('Recovery demo at http://127.0.0.1:4173');
  });
}
