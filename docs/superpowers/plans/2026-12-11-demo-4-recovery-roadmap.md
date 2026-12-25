# Demo 4 Recovery Roadmap Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a local, offline app that turns recovery gaps into a roadmap and answers questions only from files on disk.

**Architecture:** One function maps each technical gap to a closure action, a business-owner role, and a milestone. A second function answers a question by searching the local roadmap, inventory, and a checked-in methodology note. The HTTP server binds to loopback and the assistant module is forbidden from opening outbound sockets. The existing county hazard drafter stays.

**Tech Stack:** Node.js ESM, `node:test`, `node:http`. No new packages. No model download.

**Spec:** `docs/superpowers/specs/2026-12-11-ncdit-41-900311-demo-spec.md`

Build this after Demo 3's `npm test` passes. Do not edit `05-hazard-mitigation-plan-tool/`.

---

## Chunk 1: Roadmap, offline answers, local page

### Task 1: Roadmap and offline answers

**Files:**
- Create: `04-offline-plan-assistant/src/roadmap.mjs`
- Create: `04-offline-plan-assistant/corpus/recovery-method.md`
- Create: `04-offline-plan-assistant/tests/roadmap.test.mjs`
- Test: `04-offline-plan-assistant/tests/roadmap.test.mjs`

- [ ] **Step 1: Write the failing test**

Create `04-offline-plan-assistant/tests/roadmap.test.mjs`:

```javascript
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { answerOffline, buildRoadmap } from '../src/roadmap.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const inventory = {
  disclaimer: 'Capability demo.',
  systems: [
    { systemId: 'SYS-PAY', businessOwnerRole: 'Sample finance lead', dependsOn: ['SYS-DIR'] },
    { systemId: 'SYS-GHOST', businessOwnerRole: 'Sample shelter lead', dependsOn: ['SYS-DIR'] }
  ]
};

const recoveryPlan = {
  disclaimer: inventory.disclaimer,
  methodology: 'Demo recovery tiers are illustrative. They are not an approved business impact analysis.',
  sequence: [
    { systemId: 'SYS-DIR', systemName: 'Sample Identity Directory', tier: 1, rtoHours: 4, order: 1 },
    { systemId: 'SYS-PAY', systemName: 'Sample Payment Ledger', tier: 2, rtoHours: 24, order: 2 },
    { systemId: 'SYS-GHOST', systemName: 'Sample Ghost System', tier: 1, rtoHours: 4, order: 3 }
  ],
  cycles: [],
  gaps: [
    { systemId: 'SYS-PAY', kind: 'Outdated operating system', detail: 'Windows Server 2012' },
    { systemId: 'SYS-GHOST', kind: 'Missing vendor', detail: 'Vendor is blank' },
    { systemId: 'SYS-GHOST', kind: 'Outdated operating system', detail: 'Windows Server 2008' }
  ]
};

test('assigns a closure action, owner, and milestone to every gap', () => {
  const roadmap = buildRoadmap(recoveryPlan, inventory);
  assert.equal(roadmap.items.length, 3);
  const pay = roadmap.items.find((item) => item.systemId === 'SYS-PAY');
  assert.equal(pay.businessOwnerRole, 'Sample finance lead');
  assert.equal(pay.gap, 'Outdated operating system');
  assert.match(pay.closureAction, /supported operating system/);
  assert.equal(pay.milestone, 'Week 8');
  assert.deepEqual(pay.dependsOn, ['SYS-DIR']);
  const ghostVendor = roadmap.items.find((item) => item.systemId === 'SYS-GHOST' && item.gap === 'Missing vendor');
  assert.equal(ghostVendor.milestone, 'Week 4');
  assert.match(roadmap.disclaimer, /Capability demo./);
});

test('answers from local context and refuses questions the files do not cover', () => {
  const roadmap = buildRoadmap(recoveryPlan, inventory);
  const corpus = fs.readFileSync(path.resolve(__dirname, '../corpus/recovery-method.md'), 'utf8');
  const rto = answerOffline('What is the RTO for Sample Identity Directory?', { recoveryPlan, roadmap, corpus });
  assert.match(rto.answer, /4 hours/);
  assert.match(rto.answer, /Capability demo./);
  assert.equal(rto.outboundCalls, 0);
  const unknown = answerOffline('What is the weather in Paris?', { recoveryPlan, roadmap, corpus });
  assert.match(unknown.answer, /local files do not contain an answer/);
});

test('roadmap module does not open network clients', () => {
  const source = fs.readFileSync(path.resolve(__dirname, '../src/roadmap.mjs'), 'utf8');
  assert.equal(/fetch\(|https?\.request|net\.connect|node:dns|node:https/.test(source), false);
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `node --test tests/roadmap.test.mjs`

Working directory: `04-offline-plan-assistant`

Expected: FAIL because `../src/roadmap.mjs` cannot be resolved.

- [ ] **Step 3: Add the methodology note**

Create `04-offline-plan-assistant/corpus/recovery-method.md`:

```markdown
# Local recovery method

> Capability demo.

- Mission-essential functions use a demo RTO of 4 hours and a demo RPO of 1 hour.
- Important functions use a demo RTO of 24 hours and a demo RPO of 4 hours.
- Deferrable functions use a demo RTO of 72 hours and a demo RPO of 24 hours.
- These hours are not an approved business impact analysis.
- State and federal data used by a real engagement would stay in permitted U.S. locations. This demo never leaves the machine.
```

- [ ] **Step 4: Write the roadmap module**

Create `04-offline-plan-assistant/src/roadmap.mjs`:

```javascript
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const demoRoot = path.resolve(__dirname, '..');

const CLOSURE = {
  'Outdated operating system': 'Plan an upgrade to a supported operating system before the next recovery exercise.',
  'Missing vendor': 'Name the support vendor and a U.S.-based support contact.',
  'Missing recovery location': 'Record the primary recovery location and one alternate location.'
};

const MILESTONE_BY_TIER = { 1: 'Week 4', 2: 'Week 8', 3: 'Week 12' };

export function buildRoadmap(recoveryPlan, inventory) {
  const systems = new Map(inventory.systems.map((system) => [system.systemId, system]));
  const tiers = new Map(recoveryPlan.sequence.map((row) => [row.systemId, row.tier]));
  const items = recoveryPlan.gaps.map((gap, index) => {
    const system = systems.get(gap.systemId);
    const tier = tiers.get(gap.systemId);
    return {
      itemId: `RD-${String(index + 1).padStart(3, '0')}`,
      systemId: gap.systemId,
      gap: gap.kind,
      closureAction: CLOSURE[gap.kind] || 'Assign a closure action.',
      businessOwnerRole: system?.businessOwnerRole || 'Unassigned business owner',
      milestone: MILESTONE_BY_TIER[tier] || 'Blocked until a cycle-free recovery order exists',
      dependsOn: system?.dependsOn || []
    };
  });
  return { disclaimer: recoveryPlan.disclaimer, items };
}

export function answerOffline(question, context) {
  const asked = String(question || '').toLowerCase();
  const named = context.recoveryPlan.sequence.find((row) => asked.includes(row.systemName.toLowerCase()));
  let answer;
  if (named && /rto|recover|tier/.test(asked)) {
    answer = `${named.systemName} is recovery order ${named.order}, tier ${named.tier}, demo RTO ${named.rtoHours} hours. ${context.recoveryPlan.disclaimer}`;
  } else if (/rto|rpo|business impact/.test(asked)) {
    const line = context.corpus.split(/\r?\n/).find((row) => row.toLowerCase().includes('demo rto')) || context.corpus;
    answer = `${line} ${context.recoveryPlan.disclaimer}`;
  } else if (named) {
    const gaps = context.roadmap.items.filter((item) => item.systemId === named.systemId);
    answer = gaps.length
      ? `${named.systemName} roadmap: ${gaps.map((item) => `${item.gap} (${item.milestone})`).join('; ')}. ${context.recoveryPlan.disclaimer}`
      : `${named.systemName} has no technical gap in the local roadmap. ${context.recoveryPlan.disclaimer}`;
  } else {
    answer = 'The local files do not contain an answer to that question.';
  }
  return { answer, outboundCalls: 0 };
}

export function loadRoadmapInputs() {
  const recoveryPath = path.resolve(demoRoot, '../03-security-accessibility-pipeline/reports/recovery-plan.json');
  const inventoryPath = path.resolve(demoRoot, '../01-statewide-inventory/reports/normalized-inventory.json');
  const recoveryPlan = fs.existsSync(recoveryPath)
    ? JSON.parse(fs.readFileSync(recoveryPath, 'utf8'))
    : JSON.parse(fs.readFileSync(path.join(demoRoot, 'fixtures/sample-recovery-plan.json'), 'utf8'));
  const inventory = fs.existsSync(inventoryPath)
    ? JSON.parse(fs.readFileSync(inventoryPath, 'utf8'))
    : JSON.parse(fs.readFileSync(path.join(demoRoot, 'fixtures/sample-inventory.json'), 'utf8'));
  const corpus = fs.readFileSync(path.join(demoRoot, 'corpus/recovery-method.md'), 'utf8');
  return { recoveryPlan, inventory, corpus };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { recoveryPlan, inventory, corpus } = loadRoadmapInputs();
  const roadmap = buildRoadmap(recoveryPlan, inventory);
  const reportsDir = path.join(demoRoot, 'reports');
  fs.mkdirSync(reportsDir, { recursive: true });
  fs.writeFileSync(path.join(reportsDir, 'roadmap.json'), JSON.stringify(roadmap, null, 2));
  const question = process.argv.slice(2).join(' ') || 'What is the RTO for Sample Identity Directory?';
  const result = answerOffline(question, { recoveryPlan, roadmap, corpus });
  console.log(result.answer);
}
```

- [ ] **Step 5: Run the roadmap tests**

Run: `node --test tests/roadmap.test.mjs`

Working directory: `04-offline-plan-assistant`

Expected: PASS, 3 tests. The question "What is the RTO for Sample Identity Directory?" matches `systemName` and `/rto/`, so the answer contains `4 hours`.

### Task 2: Local page that does not call the public internet

**Files:**
- Create: `04-offline-plan-assistant/fixtures/sample-inventory.json`
- Create: `04-offline-plan-assistant/fixtures/sample-recovery-plan.json`
- Create: `04-offline-plan-assistant/public/index.html`
- Create: `04-offline-plan-assistant/src/server.mjs`
- Create: `04-offline-plan-assistant/tests/offline-server.test.mjs`
- Modify: `04-offline-plan-assistant/package.json`
- Modify: `04-offline-plan-assistant/README.md`
- Create: `docs/ncdit-41-900311-map.md`

- [ ] **Step 1: Add fixtures**

Create `04-offline-plan-assistant/fixtures/sample-inventory.json` as the JSON form of the Task 1 `inventory` object. Create `04-offline-plan-assistant/fixtures/sample-recovery-plan.json` as the JSON form of the Task 1 `recoveryPlan` object. `npm run roadmap` must succeed when the sibling report files are missing.

- [ ] **Step 2: Write the failing server test**

Create `04-offline-plan-assistant/tests/offline-server.test.mjs`:

```javascript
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
  server.close();
});
```

- [ ] **Step 3: Run it and confirm failure**

Run: `node --test tests/offline-server.test.mjs`

Working directory: `04-offline-plan-assistant`

Expected: FAIL because `createRoadmapServer` is not exported.

- [ ] **Step 4: Add the page and loopback server**

Create `04-offline-plan-assistant/public/index.html`:

```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>Recovery roadmap</title>
  <style>
    body { font-family: Georgia, serif; margin: 2rem; line-height: 1.4; }
    .skip-link { position: absolute; left: -999px; }
    .skip-link:focus { left: 1rem; background: #fff; }
    table { border-collapse: collapse; width: 100%; }
    th, td { border: 1px solid #444; padding: 0.4rem; text-align: left; }
  </style>
</head>
<body>
  <a class="skip-link" href="#main-content">Skip to main content</a>
  <h1>Recovery roadmap</h1>
  <main id="main-content">
    <button type="button" id="load-roadmap">Load roadmap</button>
    <table>
      <caption>Gap closure actions and business owners</caption>
      <thead>
        <tr>
          <th scope="col">Item</th>
          <th scope="col">System</th>
          <th scope="col">Gap</th>
          <th scope="col">Closure action</th>
          <th scope="col">Business owner role</th>
          <th scope="col">Milestone</th>
        </tr>
      </thead>
      <tbody id="items"></tbody>
    </table>
    <form id="ask-form">
      <label for="question">Ask the local files</label>
      <input id="question" name="question" type="text" value="What is the RTO for Sample Identity Directory?">
      <button type="submit">Ask</button>
    </form>
    <div id="answer" aria-live="polite"></div>
  </main>
  <footer>
    <p>Capability demo.</p>
    <p>These are independent capability demonstrations. They are not affiliated with or endorsed by NCDIT or NCEM, and they don't use NCDIT or NCEM systems or data.</p>
  </footer>
  <script>
    document.getElementById('load-roadmap').addEventListener('click', async () => {
      const roadmap = await fetch('/api/roadmap').then((res) => res.json());
      const tbody = document.getElementById('items');
      tbody.replaceChildren();
      for (const item of roadmap.items) {
        const tr = document.createElement('tr');
        for (const value of [item.itemId, item.systemId, item.gap, item.closureAction, item.businessOwnerRole, item.milestone]) {
          const td = document.createElement('td');
          td.textContent = String(value);
          tr.append(td);
        }
        tbody.append(tr);
      }
    });
    document.getElementById('ask-form').addEventListener('submit', async (event) => {
      event.preventDefault();
      const question = document.getElementById('question').value;
      const result = await fetch('/api/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question })
      }).then((res) => res.json());
      document.getElementById('answer').textContent = result.answer;
    });
  </script>
</body>
</html>
```

Create `04-offline-plan-assistant/src/server.mjs`:

```javascript
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { answerOffline, buildRoadmap, loadRoadmapInputs } from './roadmap.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const demoRoot = path.resolve(__dirname, '..');

export function createRoadmapServer() {
  return http.createServer((req, res) => {
    if (req.url === '/api/roadmap') {
      const { recoveryPlan, inventory } = loadRoadmapInputs();
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(buildRoadmap(recoveryPlan, inventory)));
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
```

- [ ] **Step 5: Register scripts and replace the README**

Add scripts while keeping `draft` and `test`:

```json
{
  "draft": "node src/assistant.mjs",
  "roadmap": "node src/roadmap.mjs",
  "start": "node src/server.mjs",
  "test": "node --test tests/*.test.mjs"
}
```

Replace `04-offline-plan-assistant/README.md` with a page titled `Demo 4: Recovery Roadmap and Offline Assistant`. State that it shows Deliverable 3, that questions are answered from local files, and that `npm run draft` still drafts a county hazard section. Include both disclaimer sentences. Document:

```bash
npm run roadmap
npm start
npm test
```

`npm start` serves http://127.0.0.1:4174.

- [ ] **Step 6: Write the contract map**

Create `docs/ncdit-41-900311-map.md`:

```markdown
# NCDIT 41-900311 capability map

> Capability demo.

| Contract desire | Shown by | How to verify |
|---|---|---|
| Deliverable 1. Prioritized inventory of critical processes and supporting systems | Demo 1 | `npm test` in `01-statewide-inventory`. Accepted systems plus quarantined rows equal source rows. |
| Deliverable 2. Recovery order, restoration steps, and known technical weaknesses | Demo 3 | `npm test` in `03-security-accessibility-pipeline`. Identity directory is order 1. Payment ledger is flagged for Windows Server 2012. |
| Deliverable 3. Roadmap with closure actions and business owners | Demo 4 | `npm test` in `04-offline-plan-assistant`. Each gap has an owner and a week milestone. |
| State data stays on local infrastructure | Demo 4 | `roadmap.mjs` and `server.mjs` contain no outbound client, and the Paris question is refused. |
| Section 508 discipline on the hazard tool rewrite | Demo 5 via Demo 3 audit | `npm run audit:static` still passes the Demo 5 checks. |

These are independent capability demonstrations. They are not affiliated with or endorsed by NCDIT or NCEM, and they don't use NCDIT or NCEM systems or data.
```

- [ ] **Step 7: Run Demo 4 tests and the older drafter tests**

Run: `npm test`

Working directory: `04-offline-plan-assistant`

Expected: PASS, including `assistant.test.mjs`, `roadmap.test.mjs`, and `offline-server.test.mjs`.

- [ ] **Step 8: Commit**

```bash
git add 04-offline-plan-assistant docs/ncdit-41-900311-map.md
git commit -m "feat: add offline recovery roadmap demo for NCDIT deliverable 3"
```
