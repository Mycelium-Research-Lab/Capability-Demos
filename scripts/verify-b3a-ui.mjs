/**
 * Playwright computed-style checks for IBM Plex + high-contrast selection.
 * Serves the built GitHub Pages site (or an existing preview) and fails if
 * any surface falls back to Georgia/Times/Arial/Helvetica/Segoe.
 */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { PAGES_BASE } from './pages-base.mjs';

let playwrightMod;
try {
  playwrightMod = await import('playwright');
} catch {
  const found = '/tmp/pw-tools/node_modules/playwright/index.mjs';
  if (!fs.existsSync(found)) throw new Error('playwright is not installed');
  playwrightMod = await import(pathToFileURL(found).href);
}
const { chromium } = playwrightMod.chromium ? playwrightMod : playwrightMod.default;

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const site = path.join(root, 'site');
const artifacts = '/opt/cursor/artifacts/polish';
const forbidden = ['georgia', 'times', 'arial', 'helvetica', 'segoe', 'roboto', 'ui-sans', 'ui-monospace'];
const prefix = PAGES_BASE;
const types = {
  '.html': 'text/html; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.geojson': 'application/geo+json',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
  '.ico': 'image/x-icon'
};

if (!fs.existsSync(site)) {
  console.error('Missing site/. Run: node scripts/build-pages-site.mjs');
  process.exit(1);
}

fs.mkdirSync(artifacts, { recursive: true });

const server = http.createServer((req, res) => {
  const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
  if (!urlPath.startsWith(prefix)) {
    res.writeHead(404).end('Not found');
    return;
  }
  let relative = urlPath.slice(prefix.length) || '/';
  if (relative.endsWith('/')) relative += 'index.html';
  const file = path.resolve(site, '.' + relative);
  if (!file.startsWith(site) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    res.writeHead(404).end('Not found');
    return;
  }
  res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});

await new Promise((resolve) => server.listen(4181, '127.0.0.1', resolve));
const origin = `http://127.0.0.1:4181${prefix}`;

const browser = await chromium.launch({ args: ['--font-render-hinting=none'] });
const report = [];
const failures = [];

async function setTheme(page, theme) {
  await page.addInitScript((t) => {
    localStorage.setItem('mycelium-b3a-theme', t);
  }, theme);
}

async function inspectFonts(page, label) {
  await page.waitForLoadState('networkidle');
  await page.evaluate(() => document.fonts.ready);
  const result = await page.evaluate(() => {
    const forbiddenBits = ['georgia', 'times', 'arial', 'helvetica', 'segoe', 'roboto', 'ui-sans', 'ui-monospace'];
    const plexOk = (fam) => {
      const n = fam.replace(/["']/g, '').toLowerCase();
      return n.startsWith('ibm plex sans') || n.startsWith('ibm plex mono');
    };
    const loadedSans =
      document.fonts.check('400 16px "IBM Plex Sans"') ||
      document.fonts.check('500 16px "IBM Plex Sans"') ||
      document.fonts.check('600 16px "IBM Plex Sans"');
    const loadedMono =
      document.fonts.check('400 16px "IBM Plex Mono"') ||
      document.fonts.check('500 16px "IBM Plex Mono"');
    const offenders = [];
    const samples = [];
    const nodes = document.querySelectorAll('body, h1, h2, h3, p, button, a, td, th, label, select, input, span, strong, kbd, text, .micro-label, .mono, .theme-opt, .nav-btn');
    nodes.forEach((el) => {
      if (el.tagName === 'OPTION' || el.tagName === 'OPTGROUP') return;
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden') return;
      const fam = cs.fontFamily;
      const first = (fam.split(',')[0] || '').trim();
      const low = fam.toLowerCase();
      if (!plexOk(first)) {
        offenders.push({ tag: el.tagName, className: el.className?.toString?.() || '', fontFamily: fam });
      }
      for (const bit of forbiddenBits) {
        if (low.includes(bit)) {
          offenders.push({ tag: el.tagName, className: el.className?.toString?.() || '', fontFamily: fam, reason: bit });
        }
      }
    });
    const body = getComputedStyle(document.body);
    const selection = getComputedStyle(document.body, '::selection');
    samples.push({
      bodyFont: body.fontFamily,
      selectionBg: selection.backgroundColor,
      selectionFg: selection.color
    });
    return {
      loadedSans,
      loadedMono,
      bodyFont: body.fontFamily,
      selectionBg: selection.backgroundColor,
      selectionFg: selection.color,
      offenderCount: offenders.length,
      offenders: offenders.slice(0, 12)
    };
  });

  const row = { label, ...result };
  report.push(row);
  if (!result.loadedSans || !result.loadedMono) {
    failures.push(`${label}: IBM Plex not loaded (sans=${result.loadedSans} mono=${result.loadedMono})`);
  }
  const bodyLow = (result.bodyFont || '').toLowerCase();
  if (!bodyLow.includes('ibm plex sans')) {
    failures.push(`${label}: body font is ${result.bodyFont}`);
  }
  for (const bit of forbidden) {
    if (bodyLow.includes(bit)) failures.push(`${label}: body stack contains ${bit}: ${result.bodyFont}`);
  }
  if (result.offenderCount > 0) {
    failures.push(`${label}: ${result.offenderCount} elements with conflicting fonts: ${JSON.stringify(result.offenders.slice(0, 3))}`);
  }
  const selBg = result.selectionBg || '';
  if (!selBg || selBg === 'rgba(0, 0, 0, 0)' || selBg === 'transparent') {
    failures.push(`${label}: ::selection background is empty (${selBg})`);
  }
  return result;
}

async function inspectGovCon(page, label) {
  const result = await page.evaluate(() => {
    const skip = document.querySelector('a.skip-link[href="#main-content"]');
    const main = document.querySelector('#main-content');
    const text = document.body.innerText;
    const mark = /SIMULATED DATA/i.test(text);
    const role = /Capability Demo\s*\|/i.test(text);
    const sync = /Offline-ready/i.test(text);
    const live = document.querySelector('[aria-live="polite"]');
    const body = getComputedStyle(document.body);
    let printHidesTheme = false;
    for (const sheet of document.styleSheets) {
      try {
        for (const rule of sheet.cssRules) {
          if (rule instanceof CSSMediaRule && String(rule.conditionText).includes('print')) {
            printHidesTheme = [...rule.cssRules].some((inner) =>
              String(inner.cssText).includes('.theme-switch')
            );
          }
        }
      } catch {
        // Cross-origin or unreadable sheet.
      }
    }
    return {
      skip: Boolean(skip),
      main: Boolean(main),
      mark,
      role,
      sync,
      live: Boolean(live),
      tabular: body.fontVariantNumeric.includes('tabular-nums'),
      printHidesTheme
    };
  });
  if (!result.skip) failures.push(`${label}: missing skip-to-content link`);
  if (!result.main) failures.push(`${label}: missing #main-content`);
  if (!result.mark) failures.push(`${label}: missing SIMULATED DATA chrome`);
  if (!result.role) failures.push(`${label}: missing Capability Demo | role chrome`);
  if (!result.sync) failures.push(`${label}: missing Offline-ready / last synced`);
  if (!result.live) failures.push(`${label}: missing aria-live=polite`);
  if (!result.tabular) failures.push(`${label}: body is not tabular-nums (${result.tabular})`);
  if (!result.printHidesTheme) failures.push(`${label}: print stylesheet does not hide theme chrome`);
}

async function inspectCriticality(page, label, required = true) {
  if (required) {
    await page.locator('.criticality-mission-essential').first().waitFor({ timeout: 10000 });
  } else {
    const found = await page.locator('.criticality-mission-essential, .criticality-important, .criticality-deferrable').count();
    if (!found) return;
  }
  const result = await page.evaluate(() => {
    function parseRgb(c) {
      const m = String(c).match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
      return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
    }
    function lum([r, g, b]) {
      const lin = [r, g, b].map((v) => {
        const c = v / 255;
        return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
    }
    function ratio(fg, bg) {
      const [a, b] = [lum(fg), lum(bg)].sort((x, y) => y - x);
      return (a + 0.05) / (b + 0.05);
    }
    return ['criticality-mission-essential', 'criticality-important', 'criticality-deferrable'].map((cls) => {
      const el = document.querySelector('.' + cls);
      if (!el) return { cls, missing: true };
      const cs = getComputedStyle(el);
      const fg = parseRgb(cs.color);
      const bg = parseRgb(cs.backgroundColor);
      return {
        cls,
        color: cs.color,
        background: cs.backgroundColor,
        contrast: fg && bg ? ratio(fg, bg) : 0,
        fg,
        bg
      };
    });
  });
  for (const row of result) {
    if (row.missing) {
      if (required) failures.push(`${label}: missing .${row.cls}`);
      continue;
    }
    if (row.contrast < 4.5) {
      failures.push(`${label} ${row.cls} contrast ${row.contrast.toFixed(2)}:1 (${row.color} on ${row.background})`);
    }
  }
  const me = result.find((row) => row.cls === 'criticality-mission-essential');
  const imp = result.find((row) => row.cls === 'criticality-important');
  const def = result.find((row) => row.cls === 'criticality-deferrable');
  if (me?.fg && !(me.fg[0] > me.fg[1] && me.fg[0] > me.fg[2])) {
    failures.push(`${label}: mission-essential text is not red/crimson (${me.color})`);
  }
  if (imp?.fg && !(imp.fg[0] > imp.fg[2] && imp.fg[1] > imp.fg[2])) {
    failures.push(`${label}: important text is not yellow/ochre (${imp.color})`);
  }
  if (def?.fg && !(def.fg[2] > def.fg[0])) {
    failures.push(`${label}: deferrable text is not cyan/blue (${def.color})`);
  }
}

async function shot(page, name) {
  const file = path.join(artifacts, `${name}.png`);
  await page.screenshot({ path: file, fullPage: false });
  return file;
}

async function open(theme, pathSuffix) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 980 }, colorScheme: theme === 'command-dark' ? 'dark' : 'light' });
  await setTheme(context, theme);
  const page = await context.newPage();
  await page.goto(`${origin}${pathSuffix}`, { waitUntil: 'networkidle', timeout: 60000 });
  return { context, page };
}

const themes = ['daylight', 'command-dark'];
const staticPages = [
  { id: 'hub', path: '/' },
  { id: '01', path: '/01/' },
  { id: '02', path: '/02/' },
  { id: '03', path: '/03/' },
  { id: '04', path: '/04/' }
];

for (const theme of themes) {
  for (const pageDef of staticPages) {
    const { context, page } = await open(theme, pageDef.path);
    await inspectFonts(page, `${pageDef.id}/${theme}`);
    await inspectGovCon(page, `${pageDef.id}/${theme}`);
    if (pageDef.id !== 'hub') {
      await page.click('#load-report, #load-plan, #load-roadmap').catch(() => {});
      await page.waitForTimeout(400);
    }
    await page.locator('.theme-opt.is-active, .theme-opt[aria-pressed="true"]').first().waitFor();
    if (pageDef.id === '01' || pageDef.id === '03') {
      await inspectCriticality(page, `${pageDef.id}/${theme}`, true);
    } else if (pageDef.id === '04') {
      await inspectCriticality(page, `${pageDef.id}/${theme}`, false);
    }
    await shot(page, `${pageDef.id}-selected-${theme}`);
    await context.close();
  }
}

for (const theme of themes) {
  const { context, page } = await open(theme, '/05/');
  await page.getByRole('button', { name: /analyst/i }).first().click();
  await page.getByRole('button', { name: /100-County Risk Map/i }).waitFor({ timeout: 30000 });
  await page.locator('.county-path').first().waitFor({ timeout: 30000 });
  await inspectFonts(page, `05-map/${theme}`);
  await inspectGovCon(page, `05-map/${theme}`);

  await page.evaluate(() => {
    const paths = [...document.querySelectorAll('.county-path')];
    const target =
      paths.find((p) => (p.getAttribute('aria-label') || '').startsWith('Wake County')) || paths[0];
    target.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });
  await page.locator('.county-drawer').waitFor({ timeout: 15000 });
  await shot(page, `05-map-selected-${theme}`);

  await page.getByRole('button', { name: 'Close county detail panel' }).click();
  await page.getByRole('button', { name: /Table \(Accessible\)/i }).click();
  await page.getByRole('button', { name: 'Inspect' }).first().click();
  await page.locator('tr.selected-row').first().waitFor({ timeout: 10000 });
  await shot(page, `05-table-selected-${theme}`);

  await page.getByRole('button', { name: /Compare Counties/i }).click();
  await page.locator('select.compare-select').first().waitFor();
  await inspectFonts(page, `05-compare/${theme}`);
  await shot(page, `05-compare-selected-${theme}`);

  await page.getByRole('button', { name: /Analytics/i }).click();
  await page.locator('.chart-bar-btn, .analytics-card').first().waitFor({ timeout: 15000 });
  await shot(page, `05-analytics-${theme}`);
  await context.close();
}

await browser.close();
server.close();

fs.writeFileSync(path.join(artifacts, 'font-report.json'), JSON.stringify({ report, failures }, null, 2));
console.log(JSON.stringify({ ok: failures.length === 0, failures, pages: report.length }, null, 2));
if (failures.length) process.exit(1);
