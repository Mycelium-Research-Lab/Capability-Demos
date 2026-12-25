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

test('appends parked cycle systems as blocked roadmap items after gap items', () => {
  const cycleInventory = {
    ...inventory,
    systems: [
      ...inventory.systems,
      { systemId: 'SYS-CYCLE-A', businessOwnerRole: 'Sample logistics lead', dependsOn: ['SYS-CYCLE-B'] }
    ]
  };
  const cyclePlan = {
    ...recoveryPlan,
    cycles: [{ systemId: 'SYS-CYCLE-A', systemName: 'Sample Supply Node A', reason: 'Not reachable in a cycle-free recovery order' }]
  };
  const roadmap = buildRoadmap(cyclePlan, cycleInventory);
  assert.equal(roadmap.items.length, 4);
  const cycleItem = roadmap.items.find((item) => item.systemId === 'SYS-CYCLE-A');
  assert.equal(cycleItem.itemId, 'RD-004');
  assert.equal(cycleItem.gap, 'Recovery cycle');
  assert.equal(cycleItem.businessOwnerRole, 'Sample logistics lead');
  assert.match(cycleItem.closureAction, /cycle-free/);
  assert.equal(cycleItem.milestone, 'Blocked until a cycle-free recovery order exists.');
});
