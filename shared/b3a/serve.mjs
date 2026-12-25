import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const b3aRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)));
const types = {
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8'
};

export function tryServeB3a(req, res) {
  const urlPath = decodeURIComponent((req.url || '').split('?')[0]);
  if (!urlPath.startsWith('/b3a/')) return false;
  const relative = urlPath.slice('/b3a/'.length);
  if (!relative || relative.includes('..')) {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Bad request');
    return true;
  }
  const file = path.resolve(b3aRoot, relative);
  if (!file.startsWith(b3aRoot) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not found');
    return true;
  }
  res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
  return true;
}
