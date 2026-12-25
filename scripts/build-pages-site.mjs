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
import { PAGES_BASE, VITE_PAGES_BASE } from './pages-base.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const site = path.join(root, 'site');
const webDir = path.join(root, '05-hazard-mitigation-plan-tool/src/Web');
const bundlePath = path.join(webDir, 'public/static-demo/bundle.json');

function writeFile(relativePath, contents) {
  const full = path.join(site, relativePath);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, contents);
}

function copyB3a(dest) {
  fs.cpSync(path.join(root, 'shared/b3a'), dest, { recursive: true });
}

function copyPage(demoDir, folder) {
  const html = fs.readFileSync(path.join(root, demoDir, 'public/index.html'), 'utf8');
  const withBase = html.replace(
    '<head>',
    `<head>\n  <base href="${PAGES_BASE}/${folder}/">`
  );
  writeFile(`${folder}/index.html`, withBase);
  copyB3a(path.join(site, folder, 'b3a'));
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
copyB3a(path.join(site, 'b3a'));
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
    VITE_BASE: VITE_PAGES_BASE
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
<html lang="en" data-theme="daylight">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Capability demos</title>
  <script>
    (function () {
      try {
        var t = localStorage.getItem('mycelium-b3a-theme');
        if (t !== 'command-dark') t = 'daylight';
        document.documentElement.setAttribute('data-theme', t);
        document.documentElement.style.colorScheme = t === 'command-dark' ? 'dark' : 'light';
      } catch (e) {
        document.documentElement.setAttribute('data-theme', 'daylight');
      }
    })();
  </script>
  <base href="${PAGES_BASE}/">
  <link rel="stylesheet" href="${PAGES_BASE}/b3a/b3a.css">
</head>
<body class="report-page">
  <a class="skip-link" href="#main-content">Skip to main content</a>
  <header class="command-bar">
    <div class="command-bar-brand">
      <span class="micro-label">MYC / NCDIT · NCEM</span>
      <strong>Capability demos</strong>
      <p class="command-bar-class">
        <span class="class-mark">SIMULATED DATA</span>
        <span aria-hidden="true">·</span>
        <span class="class-role">Capability Demo | Catalog View</span>
      </p>
    </div>
    <div class="command-bar-tools">
      <p class="sync-status" id="sync-status">Offline-ready</p>
    <div class="theme-switch" role="group" aria-label="Color theme">
      <button type="button" class="theme-opt" data-theme-set="daylight" aria-pressed="true" aria-label="Daylight Technical" title="Daylight Technical">
        <svg class="theme-icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="1.8"/><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="square" d="M12 2.75v1.8M12 19.45v1.8M2.75 12h1.8M19.45 12h1.8M5.22 5.22l1.27 1.27M17.51 17.51l1.27 1.27M5.22 18.78l1.27-1.27M17.51 6.49l1.27-1.27"/></svg>
      </button>
      <button type="button" class="theme-opt" data-theme-set="command-dark" aria-pressed="false" aria-label="Command Dark" title="Command Dark">
        <svg class="theme-icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" d="M15.35 3.9A8.5 8.5 0 1 0 20.1 14.2 6.7 6.7 0 0 1 15.35 3.9z"/></svg>
      </button>
    </div>
    </div>
  </header>
  <p id="theme-status" class="sr-only" aria-live="polite">Theme: Daylight Technical</p>
  <div class="wrap wrap-wide">
    <header class="page-hero">
      <p class="sim-banner">Simulated data. Not live agency data.</p>
      <p class="page-hero-meta">5 demos · Static GitHub Pages · WCAG 2.1 AA · Section 508</p>
      <h1>Capability demos</h1>
      <p>Sample and public data. These pages run from files in the browser.</p>
    </header>
    <main id="main-content">
      <ul class="hub-grid">
        <li>
          <a class="hub-card" href="${PAGES_BASE}/01/index.html">
            <span class="hub-card-index">01</span>
            <div class="hub-card-tags"><span class="hub-tag">Inventory</span><span class="hub-tag">NCDIT</span></div>
            <h2>Statewide prioritized inventory</h2>
            <p>Prioritized critical processes and supporting systems.</p>
            <div class="hub-card-stack"><span class="hub-stack">CSV</span><span class="hub-stack">Node</span></div>
          </a>
        </li>
        <li>
          <a class="hub-card" href="${PAGES_BASE}/02/index.html">
            <span class="hub-card-index">02</span>
            <div class="hub-card-tags"><span class="hub-tag">Migration</span><span class="hub-tag">NCEM</span></div>
            <h2>Legacy data migration</h2>
            <p>Normalizes county plan and mitigation-action rows.</p>
            <div class="hub-card-stack"><span class="hub-stack">ETL</span><span class="hub-stack">Quarantine</span></div>
          </a>
        </li>
        <li>
          <a class="hub-card" href="${PAGES_BASE}/03/index.html">
            <span class="hub-card-index">03</span>
            <div class="hub-card-tags"><span class="hub-tag">Recovery</span><span class="hub-tag">508 / WCAG</span></div>
            <h2>Recovery sequence and technical gaps</h2>
            <p>Cycle-free recovery order and gap flags.</p>
            <div class="hub-card-stack"><span class="hub-stack">Graph</span><span class="hub-stack">Axe</span></div>
          </a>
        </li>
        <li>
          <a class="hub-card" href="${PAGES_BASE}/04/index.html">
            <span class="hub-card-index">04</span>
            <div class="hub-card-tags"><span class="hub-tag">Roadmap</span><span class="hub-tag">Air-gap</span></div>
            <h2>Recovery roadmap and local questions</h2>
            <p>Gap closure actions and air-gapped Q&amp;A.</p>
            <div class="hub-card-stack"><span class="hub-stack">Offline</span><span class="hub-stack">Local files</span></div>
          </a>
        </li>
        <li>
          <a class="hub-card" href="${PAGES_BASE}/05/index.html">
            <span class="hub-card-index">05</span>
            <div class="hub-card-tags"><span class="hub-tag">Flagship</span><span class="hub-tag">100 Counties</span></div>
            <h2>Hazard Risk Explorer (Full Stack Demo)</h2>
            <p>This copy reads the public county seed. Word and PDF reports download in the browser. SQL Server, Entra ID, and edits run on the local stack.</p>
            <div class="hub-card-stack"><span class="hub-stack">React 18</span><span class="hub-stack">Bootstrap 5.3</span><span class="hub-stack">.NET 10</span></div>
          </a>
        </li>
      </ul>
    </main>
    <footer>
      <p>Capability demo.</p>
      <p>These are independent capability demonstrations. They are not affiliated with or endorsed by NCDIT or NCEM, and they don't use NCDIT or NCEM systems or data.</p>
    </footer>
  </div>
  <script src="${PAGES_BASE}/b3a/theme.js"></script>
  <script src="${PAGES_BASE}/b3a/govcon.js"></script>
</body>
</html>
`;
}
