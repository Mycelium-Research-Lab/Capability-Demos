import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PAGES_BASE } from './pages-base.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const site = path.join(root, 'site');
const prefix = PAGES_BASE;
const types = {
  '.html': 'text/html; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.geojson': 'application/geo+json',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.map': 'application/json'
};

if (!fs.existsSync(site)) {
  console.error('Missing site/. Run: node scripts/build-pages-site.mjs');
  process.exit(1);
}

function serveFile(urlPath) {
  if (!urlPath.startsWith(prefix)) {
    return { status: 404, body: 'Not found', type: 'text/plain; charset=utf-8' };
  }
  let relative = urlPath.slice(prefix.length) || '/';
  if (relative.endsWith('/')) relative += 'index.html';
  const file = path.resolve(site, '.' + relative);
  if (!file.startsWith(site) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    return { status: 404, body: 'Not found', type: 'text/plain; charset=utf-8' };
  }
  return {
    status: 200,
    body: fs.readFileSync(file),
    type: types[path.extname(file)] || 'application/octet-stream',
    file
  };
}

const server = http.createServer((req, res) => {
  const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
  const result = serveFile(urlPath);
  res.writeHead(result.status, { 'Content-Type': result.type });
  res.end(result.body);
});

await new Promise((resolve) => server.listen(4182, '127.0.0.1', resolve));
const origin = `http://127.0.0.1:4182${prefix}`;

const seeds = [
  `${prefix}/`,
  `${prefix}/index.html`,
  `${prefix}/01/`,
  `${prefix}/01/index.html`,
  `${prefix}/01/data/report.json`,
  `${prefix}/02/`,
  `${prefix}/02/index.html`,
  `${prefix}/02/data/report.json`,
  `${prefix}/03/`,
  `${prefix}/03/index.html`,
  `${prefix}/03/data/plan.json`,
  `${prefix}/03/data/audit.json`,
  `${prefix}/04/`,
  `${prefix}/04/index.html`,
  `${prefix}/04/data/roadmap.json`,
  `${prefix}/04/data/recovery-plan.json`,
  `${prefix}/04/data/corpus.txt`,
  `${prefix}/04/data/draft.json`,
  `${prefix}/05/`,
  `${prefix}/05/index.html`,
  `${prefix}/05/static-demo/bundle.json`,
  `${prefix}/05/data/nc-counties.geojson`
];

const visited = new Set();
const queue = [...seeds];
const missing = [];
const ok = [];

function resolveUrl(fromPath, ref) {
  if (!ref || ref.startsWith('#') || ref.startsWith('data:') || ref.startsWith('mailto:') || ref.startsWith('javascript:')) {
    return null;
  }
  try {
    const base = new URL(fromPath, `http://pages.local${prefix}/`);
    const resolved = new URL(ref, base);
    if (resolved.protocol !== 'http:' && resolved.protocol !== 'https:') return null;
    if (resolved.hostname !== 'pages.local' && resolved.hostname !== '127.0.0.1') return null;
    return decodeURIComponent(resolved.pathname);
  } catch {
    return null;
  }
}

function extractRefs(pathname, body, contentType) {
  const text = Buffer.isBuffer(body) ? body.toString('utf8') : String(body);
  const refs = new Set();
  if (contentType.includes('html')) {
    for (const match of text.matchAll(/\b(?:href|src)\s*=\s*["']([^"']+)["']/gi)) {
      refs.add(match[1]);
    }
  }
  if (contentType.includes('css') || contentType.includes('html')) {
    for (const match of text.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/gi)) {
      refs.add(match[1]);
    }
  }
  if (contentType.includes('javascript')) {
    const escaped = prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    for (const match of text.matchAll(new RegExp(`["'](${escaped}\\/[^"']+)["']`, 'g'))) {
      refs.add(match[1]);
    }
    for (const match of text.matchAll(/["']((?:\.\.?\/|\/)[^"']+\.(?:js|css|json|geojson|woff2|svg|png|txt))["']/g)) {
      refs.add(match[1]);
    }
  }
  return [...refs].map((ref) => resolveUrl(pathname, ref)).filter(Boolean);
}

while (queue.length) {
  const pathname = queue.shift();
  if (visited.has(pathname)) continue;
  visited.add(pathname);
  const result = serveFile(pathname);
  if (result.status !== 200) {
    missing.push(pathname);
    continue;
  }
  ok.push(pathname);
  const type = result.type || '';
  if (type.includes('html') || type.includes('css') || type.includes('javascript')) {
    for (const next of extractRefs(pathname, result.body, type)) {
      if (!visited.has(next) && next.startsWith(prefix)) queue.push(next);
    }
  }
}

server.close();

const wrongCase = [...visited].filter((p) => p.toLowerCase().startsWith(prefix.toLowerCase()) && !p.startsWith(prefix));

if (missing.length || wrongCase.length) {
  console.error(JSON.stringify({ ok: false, missing, wrongCase, checked: visited.size }, null, 2));
  process.exit(1);
}

console.log(JSON.stringify({ ok: true, checked: visited.size, origin, pagesBase: prefix, sample: ok.slice(0, 12) }, null, 2));
