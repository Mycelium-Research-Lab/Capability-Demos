import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { buildInventory } from '../01-statewide-inventory/src/inventory.mjs';
import { migrateLegacyExtract } from '../02-legacy-data-migration/src/migrate.mjs';
import { insertPreview } from '../02-legacy-data-migration/src/insert-preview.mjs';
import { buildRecoveryPlan } from '../03-security-accessibility-pipeline/src/recovery.mjs';
import { runStaticAccessibilityChecks } from '../03-security-accessibility-pipeline/axe/check-a11y-rules.mjs';
import { buildRoadmap } from '../04-offline-plan-assistant/src/roadmap.mjs';
import { draftOfflinePlanSection } from '../04-offline-plan-assistant/src/assistant.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const site = path.join(root, 'site');
const webDir = path.join(root, '05-hazard-mitigation-plan-tool/src/Web');
const bundlePath = path.join(webDir, 'public/static-demo/bundle.json');

function writeFile(relativePath, contents) {
  const full = path.join(site, relativePath);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, contents);
}

function copyPage(demoDir, folder) {
  fs.copyFileSync(
    path.join(root, demoDir, 'public/index.html'),
    path.join(site, folder, 'index.html')
  );
}

fs.rmSync(site, { recursive: true, force: true });
fs.mkdirSync(site, { recursive: true });

const inventory = buildInventory(
  fs.readFileSync(
    path.join(root, '01-statewide-inventory/sample-agency-inventory/legacy_agency_systems.csv'),
    'utf8'
  )
);
writeFile('01/data/report.json', JSON.stringify(inventory));
fs.mkdirSync(path.join(site, '01'), { recursive: true });
copyPage('01-statewide-inventory', '01');

const migrated = migrateLegacyExtract(
  fs.readFileSync(
    path.join(root, '02-legacy-data-migration/sample-legacy-data/legacy_plans_and_actions.csv'),
    'utf8'
  )
);
writeFile('02/data/report.json', JSON.stringify({ ...migrated, insertPreview: insertPreview(migrated) }));
fs.mkdirSync(path.join(site, '02'), { recursive: true });
copyPage('02-legacy-data-migration', '02');

const plan = buildRecoveryPlan(inventory);
writeFile('03/data/plan.json', JSON.stringify(plan));
writeFile('03/data/audit.json', JSON.stringify(runStaticAccessibilityChecks()));
fs.mkdirSync(path.join(site, '03'), { recursive: true });
copyPage('03-security-accessibility-pipeline', '03');

const roadmap = buildRoadmap(plan, inventory);
writeFile('04/data/roadmap.json', JSON.stringify(roadmap));
writeFile('04/data/recovery-plan.json', JSON.stringify(plan));
writeFile(
  '04/data/corpus.txt',
  fs.readFileSync(path.join(root, '04-offline-plan-assistant/corpus/recovery-method.md'), 'utf8')
);
writeFile(
  '04/data/draft.json',
  JSON.stringify(draftOfflinePlanSection({ fips: '37021', hazardType: 'Riverine Flooding' }))
);
fs.mkdirSync(path.join(site, '04'), { recursive: true });
copyPage('04-offline-plan-assistant', '04');

writeFile('index.html', hubPage());
writeFile('.nojekyll', '');

fs.mkdirSync(path.dirname(bundlePath), { recursive: true });
fs.copyFileSync(
  path.join(root, '05-hazard-mitigation-plan-tool/data/seed/nc_seed_data.json'),
  bundlePath
);

const build = spawnSync('npm', ['run', 'build'], {
  cwd: webDir,
  env: {
    ...process.env,
    VITE_STATIC_DEMO: 'true',
    VITE_BASE: '/capability-demos/05/'
  },
  stdio: 'inherit',
  shell: process.platform === 'win32'
});

fs.rmSync(bundlePath, { force: true });

if (build.status !== 0) {
  process.exit(build.status || 1);
}

fs.cpSync(path.join(webDir, 'dist'), path.join(site, '05'), { recursive: true });
console.log('Static site written to site/');

function hubPage() {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>Capability demos</title>
  <style>
    :root { color-scheme: light; }
    body { font-family: Georgia, serif; margin: 0; line-height: 1.4; background: #f4f1ea; color: #111; }
    .wrap { max-width: 72rem; margin: 1.5rem; }
    h1 { margin: 0.2rem 0 0.6rem; }
    .skip-link { position: absolute; left: -999px; }
    .skip-link:focus { left: 1rem; top: 1rem; background: #fff; color: #111; outline: 2px solid #111; padding: 0.4rem; }
    ul { padding-left: 1.2rem; }
    li { margin: 0.7rem 0; }
    a { color: #1d3b2d; }
    footer { margin-top: 2rem; }
  </style>
</head>
<body>
  <a class="skip-link" href="#main-content">Skip to main content</a>
  <div class="wrap">
    <header>
      <p>Sample and public data. These pages run from files in the browser.</p>
      <h1>Capability demos</h1>
    </header>
    <main id="main-content">
      <ul>
        <li><a href="01/index.html">Demo 1: Statewide prioritized inventory</a></li>
        <li><a href="02/index.html">Demo 2: Legacy data migration</a></li>
        <li><a href="03/index.html">Demo 3: Recovery sequence and technical gaps</a></li>
        <li><a href="04/index.html">Demo 4: Recovery roadmap and local questions</a></li>
        <li><a href="05/index.html">Demo 5: Hazard Risk Explorer (Full Stack Demo)</a>. This copy reads the public county seed. Word and PDF reports download in the browser. SQL Server, Entra ID, and edits run on the local stack.</li>
      </ul>
    </main>
    <footer>
      <p>Capability demo.</p>
      <p>These are independent capability demonstrations. They are not affiliated with or endorsed by NCDIT or NCEM, and they don't use NCDIT or NCEM systems or data.</p>
    </footer>
  </div>
</body>
</html>
`;
}
