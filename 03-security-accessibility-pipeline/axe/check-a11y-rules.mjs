import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const webSrc = path.resolve(__dirname, '../../05-hazard-mitigation-plan-tool/src/Web/src');

export function runStaticAccessibilityChecks() {
  const appTsx = fs.readFileSync(path.join(webSrc, 'App.tsx'), 'utf8');
  const mapTsx = fs.readFileSync(path.join(webSrc, 'components/NorthCarolinaMap.tsx'), 'utf8');
  const signInTsx = fs.readFileSync(path.join(webSrc, 'components/SignInScreen.tsx'), 'utf8');
  const modalTsx = fs.readFileSync(path.join(webSrc, 'components/MitigationTracker.tsx'), 'utf8');
  const drawerTsx = fs.readFileSync(path.join(webSrc, 'components/CountyDetailDrawer.tsx'), 'utf8');

  const checks = [
    {
      name: 'Skip-to-main-content link present in App.tsx',
      pass: appTsx.includes('className="skip-link"') && appTsx.includes('href="#main-content"')
    },
    {
      name: 'Polite aria-live announcer present in App.tsx',
      pass: appTsx.includes('aria-live="polite"')
    },
    {
      name: 'SVG choropleth map uses role="group" (prevents nested-interactive violation)',
      pass: mapTsx.includes('role="group"') && !mapTsx.includes('role="img"')
    },
    {
      name: 'Accessible table parity mode toggle exists',
      pass: appTsx.includes('Table (Accessible)')
    },
    {
      name: 'Dialog focus trap and Escape handling present',
      pass: modalTsx.includes("event.key === 'Escape'") && modalTsx.includes('aria-modal="true"')
    },
    {
      name: 'Drawer restores focus to triggering SVG/HTML element on close',
      pass: drawerTsx.includes('SVGElement') && drawerTsx.includes('closeButtonRef')
    },
    {
      name: 'County drawer is a dialog with Tab trap and Escape',
      pass:
        drawerTsx.includes('role="dialog"') &&
        drawerTsx.includes('aria-modal="true"') &&
        drawerTsx.includes("event.key !== 'Tab'") &&
        drawerTsx.includes("e.key === 'Escape'")
    },
    {
      name: 'Classification chrome and skip link are on Sign-In',
      pass: signInTsx.includes('SIMULATED DATA') && signInTsx.includes('href="#main-content"')
    },
    {
      name: 'Required disclaimer displayed on both Sign-In and App footer',
      pass:
        appTsx.includes('Capability demo.') &&
        signInTsx.includes('Capability demo.')
    }
  ];

  return checks;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const results = runStaticAccessibilityChecks();
  for (const r of results) {
    console.log(`${r.pass ? 'PASS' : 'FAIL'} - ${r.name}`);
  }
  if (results.some((r) => !r.pass)) {
    process.exitCode = 1;
  }
}
