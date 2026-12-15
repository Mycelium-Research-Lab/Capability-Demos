import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const demoRoot = path.resolve(__dirname, '..');

const CLOSURE = {
  'Outdated operating system': 'Plan an upgrade to a supported operating system before the next recovery exercise.',
  'Missing vendor': 'Name the support vendor and a U.S.-based support contact.',
  'Missing recovery location': 'Record the primary recovery location and one alternate location.',
  'Recovery cycle': 'Break the dependency cycle so a cycle-free recovery order can be sequenced.'
};

const MILESTONE_BY_TIER = { 1: 'Week 4', 2: 'Week 8', 3: 'Week 12' };

export function buildRoadmap(recoveryPlan, inventory) {
  const systems = new Map(inventory.systems.map((system) => [system.systemId, system]));
  const tiers = new Map(recoveryPlan.sequence.map((row) => [row.systemId, row.tier]));
  const gapItems = (recoveryPlan.gaps || []).map((gap, index) => {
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
  const cycleItems = (recoveryPlan.cycles || []).map((cycle, index) => {
    const systemId = typeof cycle === 'string' ? cycle : cycle.systemId;
    const system = systems.get(systemId);
    return {
      itemId: `RD-${String(gapItems.length + index + 1).padStart(3, '0')}`,
      systemId,
      gap: 'Recovery cycle',
      closureAction: CLOSURE['Recovery cycle'],
      businessOwnerRole: system?.businessOwnerRole || 'Unassigned business owner',
      milestone: 'Blocked until a cycle-free recovery order exists.',
      dependsOn: system?.dependsOn || []
    };
  });
  return { disclaimer: recoveryPlan.disclaimer, items: [...gapItems, ...cycleItems] };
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
