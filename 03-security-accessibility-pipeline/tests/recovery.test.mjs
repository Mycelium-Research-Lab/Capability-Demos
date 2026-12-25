import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { buildRecoveryPlan } from '../src/recovery.mjs';
import { createRecoveryServer } from '../src/server.mjs';

const inventory = {
  disclaimer: 'Capability demo.',
  totalRows: 9,
  entities: [],
  quarantined: [],
  systems: [
    { systemId: 'SYS-DIR', systemName: 'Sample Identity Directory', entityId: 'ENT-COAST', processName: 'Issue sample public alerts', criticality: 'Mission-essential', businessOwnerRole: 'Sample alerting lead', vendor: 'Sample Vendor North', location: 'Sample Raleigh hall', staffRole: 'Sample operator', infrastructure: 'Windows Server 2022', dependsOn: [] },
    { systemId: 'SYS-ALERT', systemName: 'Sample Alert Gateway', entityId: 'ENT-COAST', processName: 'Issue sample public alerts', criticality: 'Mission-essential', businessOwnerRole: 'Sample alerting lead', vendor: 'Sample Vendor North', location: 'Sample Raleigh hall', staffRole: 'Sample operator', infrastructure: 'Windows Server 2022', dependsOn: ['SYS-DIR'] },
    { systemId: 'SYS-PAY', systemName: 'Sample Payment Ledger', entityId: 'ENT-COAST', processName: 'Pay sample vendors', criticality: 'Important', businessOwnerRole: 'Sample finance lead', vendor: 'Sample Vendor East', location: 'Sample Charlotte hall', staffRole: 'Sample accountant', infrastructure: 'Windows Server 2012', dependsOn: ['SYS-DIR'] },
    { systemId: 'SYS-LIC', systemName: 'Sample License Registry', entityId: 'ENT-PIED', processName: 'License sample facilities', criticality: 'Mission-essential', businessOwnerRole: 'Sample licensing lead', vendor: 'Sample Vendor West', location: 'Sample Greensboro hall', staffRole: 'Sample clerk', infrastructure: 'Ubuntu 24.04', dependsOn: ['SYS-DIR'] },
    { systemId: 'SYS-SHELTER', systemName: 'Sample Shelter Roster', entityId: 'ENT-MTN', processName: 'Coordinate sample shelters', criticality: 'Mission-essential', businessOwnerRole: 'Sample shelter lead', vendor: 'Sample Vendor North', location: 'Sample Asheville hall', staffRole: 'Sample shelter lead', infrastructure: 'Windows Server 2022', dependsOn: ['SYS-CYCLE-A'] },
    { systemId: 'SYS-CYCLE-A', systemName: 'Sample Supply Node A', entityId: 'ENT-MTN', processName: 'Track sample supplies', criticality: 'Important', businessOwnerRole: 'Sample logistics lead', vendor: 'Sample Vendor North', location: 'Sample Asheville hall', staffRole: 'Sample logistics lead', infrastructure: 'Windows Server 2022', dependsOn: ['SYS-CYCLE-B'] },
    { systemId: 'SYS-CYCLE-B', systemName: 'Sample Supply Node B', entityId: 'ENT-MTN', processName: 'Track sample supplies', criticality: 'Important', businessOwnerRole: 'Sample logistics lead', vendor: 'Sample Vendor North', location: 'Sample Asheville hall', staffRole: 'Sample logistics lead', infrastructure: 'Windows Server 2022', dependsOn: ['SYS-CYCLE-A'] },
    { systemId: 'SYS-FORM', systemName: "'=CMD|calc", entityId: 'ENT-MTN', processName: 'Publish sample status', criticality: 'Deferrable', businessOwnerRole: 'Sample communications lead', vendor: 'Sample Vendor North', location: 'Sample Asheville hall', staffRole: 'Sample communications lead', infrastructure: 'Windows Server 2022', dependsOn: ['SYS-DIR'] },
    { systemId: 'SYS-GHOST', systemName: 'Sample Ghost System', entityId: 'ENT-MTN', processName: 'Coordinate sample shelters', criticality: 'Mission-essential', businessOwnerRole: 'Sample shelter lead', vendor: '', location: 'Sample Asheville hall', staffRole: 'Sample shelter lead', infrastructure: 'Windows Server 2008', dependsOn: ['SYS-DIR'] }
  ]
};

test('orders dependencies first and parks cyclic systems', () => {
  const plan = buildRecoveryPlan(inventory);
  assert.deepEqual(plan.sequence.map((row) => row.systemId), [
    'SYS-DIR',
    'SYS-ALERT',
    'SYS-FORM',
    'SYS-GHOST',
    'SYS-LIC',
    'SYS-PAY'
  ]);
  assert.deepEqual(
    plan.cycles.map((row) => row.systemId).sort(),
    ['SYS-CYCLE-A', 'SYS-CYCLE-B', 'SYS-SHELTER']
  );
  const alert = plan.sequence.find((row) => row.systemId === 'SYS-ALERT');
  assert.equal(alert.tier, 1);
  assert.equal(alert.rtoHours, 4);
  assert.equal(alert.rpoHours, 1);
  assert.equal(alert.order, 2);
  assert.match(alert.restorationSteps[0], /SYS-DIR/);
  assert.match(plan.methodology, /not an approved business impact analysis/i);
});

test('flags outdated operating systems and blank vendors', () => {
  const plan = buildRecoveryPlan(inventory);
  const pay = plan.gaps.find((gap) => gap.systemId === 'SYS-PAY');
  assert.equal(pay.kind, 'Outdated operating system');
  const ghost = plan.gaps.filter((gap) => gap.systemId === 'SYS-GHOST').map((gap) => gap.kind).sort();
  assert.deepEqual(ghost, ['Missing vendor', 'Outdated operating system']);
  assert.equal(plan.gaps.some((gap) => gap.systemId === 'SYS-DIR'), false);
});

test('uses singular grammar for a single predecessor and plural for none', () => {
  const plan = buildRecoveryPlan(inventory);
  const dir = plan.sequence.find((row) => row.systemId === 'SYS-DIR');
  const alert = plan.sequence.find((row) => row.systemId === 'SYS-ALERT');
  assert.match(dir.restorationSteps[0], /no predecessor systems/);
  assert.match(alert.restorationSteps[0], /is online/);
});

test('serves Demo 5 static checks on /api/audit', async () => {
  const server = createRecoveryServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    const { port } = server.address();
    const checks = await (await fetch(`http://127.0.0.1:${port}/api/audit`)).json();
    assert.equal(checks.length, 9);
    assert.equal(checks.every((check) => check.pass === true), true);
  } finally {
    server.close();
  }
});
