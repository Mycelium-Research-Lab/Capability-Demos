import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const demoRoot = path.resolve(__dirname, '..');

const TIERS = {
  'Mission-essential': { tier: 1, rtoHours: 4, rpoHours: 1 },
  Important: { tier: 2, rtoHours: 24, rpoHours: 4 },
  Deferrable: { tier: 3, rtoHours: 72, rpoHours: 24 }
};

const OUTDATED = /windows server 2003|windows server 2008|windows server 2012|windows 7/i;

export function buildRecoveryPlan(inventory) {
  const systems = inventory.systems;
  const byId = new Map(systems.map((system) => [system.systemId, system]));
  const indegree = new Map(systems.map((system) => [system.systemId, 0]));
  const dependents = new Map(systems.map((system) => [system.systemId, []]));

  for (const system of systems) {
    for (const dependencyId of system.dependsOn) {
      if (!byId.has(dependencyId)) continue;
      indegree.set(system.systemId, indegree.get(system.systemId) + 1);
      dependents.get(dependencyId).push(system.systemId);
    }
  }

  const queue = [...indegree.entries()]
    .filter(([, degree]) => degree === 0)
    .map(([systemId]) => systemId)
    .sort();
  const sequence = [];

  while (queue.length) {
    const systemId = queue.shift();
    const system = byId.get(systemId);
    const tier = TIERS[system.criticality];
    const predecessors = system.dependsOn.length ? system.dependsOn.join(', ') : 'no predecessor systems';
    const verb = system.dependsOn.length === 1 ? 'is' : 'are';
    sequence.push({
      order: sequence.length + 1,
      systemId,
      systemName: system.systemName,
      entityId: system.entityId,
      processName: system.processName,
      criticality: system.criticality,
      tier: tier.tier,
      rtoHours: tier.rtoHours,
      rpoHours: tier.rpoHours,
      dependsOn: system.dependsOn,
      restorationSteps: [
        `Confirm ${predecessors} ${verb} online.`,
        `Restore ${system.infrastructure} at ${system.location || 'an unnamed location'}.`,
        `Contact vendor ${system.vendor || 'unknown vendor'} and staff role ${system.staffRole || 'unassigned'}.`,
        `Return ${system.processName} to ${system.businessOwnerRole || 'the business owner'}.`
      ]
    });
    for (const childId of dependents.get(systemId)) {
      indegree.set(childId, indegree.get(childId) - 1);
      if (indegree.get(childId) === 0) {
        queue.push(childId);
        queue.sort();
      }
    }
  }

  const sequenced = new Set(sequence.map((row) => row.systemId));
  const cycles = systems
    .filter((system) => !sequenced.has(system.systemId))
    .map((system) => ({
      systemId: system.systemId,
      systemName: system.systemName,
      reason: 'Not reachable in a cycle-free recovery order'
    }))
    .sort((a, b) => a.systemId.localeCompare(b.systemId));

  const gaps = [];
  for (const system of systems) {
    if (OUTDATED.test(system.infrastructure || '')) {
      gaps.push({ systemId: system.systemId, kind: 'Outdated operating system', detail: system.infrastructure });
    }
    if (!system.vendor) {
      gaps.push({ systemId: system.systemId, kind: 'Missing vendor', detail: 'Vendor is blank' });
    }
    if (!system.location) {
      gaps.push({ systemId: system.systemId, kind: 'Missing recovery location', detail: 'Location is blank' });
    }
  }

  return {
    disclaimer: inventory.disclaimer,
    methodology:
      'Demo recovery tiers are illustrative: Mission-essential RTO 4 hours and RPO 1 hour, Important RTO 24 hours and RPO 4 hours, Deferrable RTO 72 hours and RPO 24 hours. They are not an approved business impact analysis.',
    sequence,
    cycles,
    gaps
  };
}

export function loadInventoryForRecovery() {
  const generated = path.resolve(demoRoot, '../01-statewide-inventory/reports/normalized-inventory.json');
  const fallback = path.join(demoRoot, 'fixtures/sample-inventory.json');
  const source = fs.existsSync(generated) ? generated : fallback;
  return JSON.parse(fs.readFileSync(source, 'utf8'));
}

export function writeRecoveryReport(plan, root = demoRoot) {
  const reportsDir = path.join(root, 'reports');
  fs.mkdirSync(reportsDir, { recursive: true });
  fs.writeFileSync(path.join(reportsDir, 'recovery-plan.json'), JSON.stringify(plan, null, 2));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const plan = buildRecoveryPlan(loadInventoryForRecovery());
  writeRecoveryReport(plan);
  console.log(`Sequenced ${plan.sequence.length} systems, parked ${plan.cycles.length}, gaps ${plan.gaps.length}.`);
}
