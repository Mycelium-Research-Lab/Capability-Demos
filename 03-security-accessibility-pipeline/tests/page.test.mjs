import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const html = fs.readFileSync(
  path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../public/index.html'),
  'utf8'
);
const css = fs.readFileSync(
  path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../shared/b3a/b3a.css'),
  'utf8'
);

function relLum(hex) {
  const n = hex.replace('#', '');
  const rgb = [0, 2, 4].map((i) => {
    const c = parseInt(n.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
}

function contrastRatio(fg, bg) {
  const [a, b] = [relLum(fg), relLum(bg)].sort((x, y) => y - x);
  return (a + 0.05) / (b + 0.05);
}

function themeTokens(block) {
  const pick = (name) => {
    const match = block.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`));
    assert.ok(match, `missing --${name}`);
    return match[1].toLowerCase();
  };
  return {
    meBg: pick('crit-me-bg'),
    meFg: pick('crit-me-fg'),
    impBg: pick('crit-imp-bg'),
    impFg: pick('crit-imp-fg'),
    defBg: pick('crit-def-bg'),
    defFg: pick('crit-def-fg')
  };
}

test('recovery page exposes the disclaimer, skip link, and a data table', () => {
  assert.match(html, /Statewide resiliency plan/);
  assert.match(html, /href="#main-content"/);
  assert.match(html, /id="main-content"/);
  assert.match(html, /aria-live="polite"/);
  assert.match(html, /<th scope="col">/);
  assert.match(html, /data-theme-set="daylight"/);
  assert.match(html, /data-theme-set="command-dark"/);
  assert.match(html, /mycelium-b3a-theme/);
  assert.match(html, /b3a\/b3a\.css/);
  assert.match(css, /\.criticality-mission-essential/);
  assert.match(html, /id="counts"/);
  assert.match(html, /'criticality-' \+ row.criticality.toLowerCase\(\)/);
  assert.match(html, /document.addEventListener\('DOMContentLoaded'/);
  assert.match(html, /The recovery plan did not load/);
  assert.match(html, /data\/plan\.json/);
  assert.match(html, /data\/audit\.json/);
  assert.match(html, /Capability demo./);
  assert.match(html, /not affiliated with or endorsed by NCDIT or NCEM/);
  assert.match(html, /SIMULATED DATA/);
  assert.match(html, /Capability Demo \| Analyst View/);
  assert.match(html, /id="sync-status"/);
  assert.match(html, /id="error-banner"/);
  assert.match(html, /b3a\/govcon\.js/);
  assert.match(html, /MyceliumGovCon\.confirmDestructive/);
});

test('criticality cells map urgency to crimson, yellow, and Orbital Cyan with AA contrast', () => {
  const meRule = css.match(/\.criticality-mission-essential\s*\{[^}]+\}/)[0];
  const impRule = css.match(/\.criticality-important\s*\{[^}]+\}/)[0];
  const defRule = css.match(/\.criticality-deferrable\s*\{[^}]+\}/)[0];
  const approvedRule = css.match(/\.status-approved\s*\{[^}]+\}/)[0];
  assert.match(meRule, /var\(--crit-me-bg\)/);
  assert.match(impRule, /var\(--crit-imp-bg\)/);
  assert.match(defRule, /var\(--crit-def-bg\)/);
  assert.doesNotMatch(meRule, /--green/);
  assert.doesNotMatch(impRule, /--green/);
  assert.doesNotMatch(defRule, /--green/);
  assert.match(approvedRule, /var\(--green-well\)/);

  const daylight = themeTokens(css.split("html[data-theme='command-dark']")[0]);
  const dark = themeTokens(css.split("html[data-theme='command-dark']")[1]);
  assert.equal(daylight.meFg, '#b91c1c');
  assert.equal(daylight.impFg, '#854d0e');
  assert.equal(daylight.defFg, '#0369a1');
  assert.equal(dark.meFg, '#fca5a5');
  assert.equal(dark.impFg, '#fde68a');
  assert.equal(dark.defFg, '#38bdf8');
  for (const [label, tokens] of [
    ['daylight', daylight],
    ['command-dark', dark]
  ]) {
    assert.ok(contrastRatio(tokens.meFg, tokens.meBg) >= 4.5, `${label} mission-essential contrast`);
    assert.ok(contrastRatio(tokens.impFg, tokens.impBg) >= 4.5, `${label} important contrast`);
    assert.ok(contrastRatio(tokens.defFg, tokens.defBg) >= 4.5, `${label} deferrable contrast`);
  }
});
