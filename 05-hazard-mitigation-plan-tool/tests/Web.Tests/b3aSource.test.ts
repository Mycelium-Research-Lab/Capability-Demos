import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { getRiskTier } from '../../src/Web/src/utils/formatters';

const repoRoot = path.resolve(__dirname, '../..');
const b3aCss = fs.readFileSync(path.join(repoRoot, '../shared/b3a/b3a.css'), 'utf8');
const appCss = fs.readFileSync(path.join(repoRoot, 'src/Web/src/styles.css'), 'utf8');
const indexHtml = fs.readFileSync(path.join(repoRoot, 'src/Web/index.html'), 'utf8');
const mapSrc = fs.readFileSync(path.join(repoRoot, 'src/Web/src/components/NorthCarolinaMap.tsx'), 'utf8');

const forbidden = /Georgia|Times New Roman|Arial|Helvetica|Segoe UI|ui-monospace|fonts\.googleapis|Roboto|system-ui/i;

describe('B3-A type and selection lock', () => {
  it('self-hosts IBM Plex only in shared and Demo 5 stylesheets', () => {
    expect(b3aCss).toMatch(/--font-sans: 'IBM Plex Sans'/);
    expect(b3aCss).toMatch(/--font-mono: 'IBM Plex Mono'/);
    expect(b3aCss).toMatch(/font-display: block/);
    expect(b3aCss).toMatch(/::selection/);
    expect(b3aCss).not.toMatch(forbidden);
    expect(appCss).toMatch(/var\(--font-sans\)/);
    expect(appCss).toMatch(/var\(--font-mono\)/);
    expect(appCss).toMatch(/option:checked/);
    expect(appCss).not.toMatch(forbidden);
    expect(indexHtml).not.toMatch(forbidden);
    expect(indexHtml).not.toMatch(/fonts\.google/i);
  });

  it('map paints selected counties on top with cyan/white selection and ink strokes', () => {
    expect(mapSrc).not.toContain('url(#risk-vh-hatch)');
    expect(mapSrc).toContain('var(--map-stroke)');
    expect(mapSrc).toContain('var(--map-select)');
    expect(mapSrc).toContain('className="county-label"');
    expect(b3aCss).not.toMatch(/purple/i);
    expect(appCss).not.toMatch(/purple/i);
  });

  it('locks GovCon print, tabular numerals, and classification chrome', () => {
    expect(b3aCss).toMatch(/font-variant-numeric: tabular-nums/);
    expect(b3aCss).toMatch(/@media print/);
    expect(b3aCss).toMatch(/\.error-banner/);
    expect(b3aCss).toMatch(/\.empty-state/);
    expect(b3aCss).toMatch(/\.govcon-dialog/);
    expect(appCss).toMatch(/font-variant-numeric: tabular-nums/);
    expect(appCss).toMatch(/@media print/);
    expect(appCss).toMatch(/\.class-strip/);
  });

  it('separates Very High and Relatively High badge treatments', () => {
    const vh = getRiskTier(90);
    const rh = getRiskTier(70);
    expect(vh.label).toBe('Very High');
    expect(rh.label).toBe('Relatively High');
    expect(vh.badgeBg).not.toBe(rh.badgeBg);
    expect(vh.fill).not.toBe(rh.fill);
  });
});
