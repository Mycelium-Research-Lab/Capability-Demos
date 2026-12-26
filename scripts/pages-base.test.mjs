import assert from 'node:assert/strict';
import test from 'node:test';
import { PAGES_BASE, PAGES_ORIGIN, PAGES_URL, VITE_PAGES_BASE } from './pages-base.mjs';

test('GitHub Pages path uses the exact repository casing', () => {
  assert.equal(PAGES_BASE, '/NCEM-Capability-Demos');
  assert.equal(VITE_PAGES_BASE, '/NCEM-Capability-Demos/05/');
  assert.equal(PAGES_ORIGIN, 'https://mycelium-research-lab.github.io');
  assert.equal(PAGES_URL, 'https://mycelium-research-lab.github.io/NCEM-Capability-Demos/');
});
