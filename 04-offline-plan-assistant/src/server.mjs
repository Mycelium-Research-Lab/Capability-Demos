import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { tryServeB3a } from '../../shared/b3a/serve.mjs';
import { answerOffline, buildRoadmap, loadRoadmapInputs } from './roadmap.mjs';
import { draftOfflinePlanSection } from './assistant.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const demoRoot = path.resolve(__dirname, '..');

export function createRoadmapServer() {
  return http.createServer((req, res) => {
    if (tryServeB3a(req, res)) return;
    if (req.url === '/api/roadmap') {
      const { recoveryPlan, inventory } = loadRoadmapInputs();
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(buildRoadmap(recoveryPlan, inventory)));
      return;
    }
    if (req.url === '/api/draft') {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(draftOfflinePlanSection({ fips: '37021', hazardType: 'Riverine Flooding' })));
      return;
    }
    if (req.url === '/api/ask' && req.method === 'POST') {
      const chunks = [];
      req.on('data', (chunk) => chunks.push(chunk));
      req.on('end', () => {
        const { recoveryPlan, inventory, corpus } = loadRoadmapInputs();
        const roadmap = buildRoadmap(recoveryPlan, inventory);
        const payload = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
        const result = answerOffline(payload.question, { recoveryPlan, roadmap, corpus });
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify(result));
      });
      return;
    }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(fs.readFileSync(path.join(demoRoot, 'public/index.html')));
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const server = createRoadmapServer();
  server.listen(4174, '127.0.0.1', () => {
    console.log('Roadmap demo at http://127.0.0.1:4174');
  });
}
