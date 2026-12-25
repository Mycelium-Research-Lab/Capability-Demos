import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createInventoryServer } from '../src/server.mjs';

test('serves the inventory page and JSON report on localhost', async () => {
  const server = createInventoryServer({
    loadReport: () => ({
      disclaimer: 'Capability demo.',
      totalRows: 1,
      entities: [],
      systems: [],
      quarantined: []
    })
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address();

  const page = await fetch(`http://127.0.0.1:${port}/`);
  const html = await page.text();
  assert.equal(page.status, 200);
  assert.match(html, /Statewide prioritized inventory/);
  assert.match(html, /Capability demo./);
  assert.match(html, /href="#main-content"/);
  assert.match(html, /id="main-content"/);

  const api = await fetch(`http://127.0.0.1:${port}/api/report`);
  const body = await api.json();
  assert.equal(body.totalRows, 1);

  const css = await fetch(`http://127.0.0.1:${port}/b3a/b3a.css`);
  assert.equal(css.status, 200);
  assert.match(await css.text(), /--accent: #0369a1/);
  const themeJs = await fetch(`http://127.0.0.1:${port}/b3a/theme.js`);
  assert.equal(themeJs.status, 200);
  assert.match(await themeJs.text(), /mycelium-b3a-theme/);
  const govconJs = await fetch(`http://127.0.0.1:${port}/b3a/govcon.js`);
  assert.equal(govconJs.status, 200);
  assert.match(await govconJs.text(), /confirmDestructive/);
  const printCss = await fetch(`http://127.0.0.1:${port}/b3a/b3a.css`);
  assert.match(await printCss.text(), /@media print/);
  server.close();
});

test('serves the real sample inventory and its quarantine reasons', async () => {
  const server = createInventoryServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address();
  const api = await fetch(`http://127.0.0.1:${port}/api/report`);
  const body = await api.json();
  assert.equal(body.systems.length, 9);
  assert.equal(body.quarantined.length, 3);
  const reasons = body.quarantined.map((row) => row.reason);
  assert.ok(reasons.some((reason) => reason.includes('outside the top 5')));
  assert.ok(reasons.some((reason) => reason.includes('Duplicate system_id')));
  assert.ok(reasons.some((reason) => reason.includes('Missing system_id')));
  server.close();
});
