import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { once } from 'node:events';
import { createRoadmapServer } from '../src/server.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

test('answers on loopback and the server module has no outbound client', async () => {
  const source = fs.readFileSync(path.resolve(__dirname, '../src/server.mjs'), 'utf8');
  assert.equal(/fetch\(|https?\.request|net\.connect|node:dns|node:https/.test(source), false);

  const server = createRoadmapServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address();
  const response = await fetch(`http://127.0.0.1:${port}/api/ask`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ question: 'What is the weather in Paris?' })
  });
  const body = await response.json();
  assert.match(body.answer, /local files do not contain an answer/);
  assert.equal(body.outboundCalls, 0);

  const draftResponse = await fetch(`http://127.0.0.1:${port}/api/draft`);
  const draft = await draftResponse.json();
  assert.equal(draft.countyFips, '37021');
  assert.equal(draft.countyName, 'Buncombe');
  assert.equal(draft.hazardType, 'Riverine Flooding');
  assert.match(draft.draftText, /Buncombe/);

  const pageHtml = await (await fetch(`http://127.0.0.1:${port}/`)).text();
  assert.match(pageHtml, /Local county draft/);
  assert.match(pageHtml, /This draft is built from the local seed\. It does not call the network\./);
  assert.match(pageHtml, /Blocked/);
  server.close();
});
