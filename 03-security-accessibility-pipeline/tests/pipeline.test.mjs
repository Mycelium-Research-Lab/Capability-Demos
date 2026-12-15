import test from 'node:test';
import assert from 'node:assert/strict';
import { runStaticAccessibilityChecks } from '../axe/check-a11y-rules.mjs';

test('all Section 508 / WCAG 2.1 AA and disclaimer structural invariants pass on Demo 5', () => {
  const results = runStaticAccessibilityChecks();
  assert.ok(results.length >= 7);
  for (const r of results) {
    assert.equal(r.pass, true, `Failed check: ${r.name}`);
  }
});
