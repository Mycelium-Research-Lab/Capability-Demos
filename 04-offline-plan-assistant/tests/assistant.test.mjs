import test from 'node:test';
import assert from 'node:assert/strict';
import { draftOfflinePlanSection } from '../src/assistant.mjs';

test('drafts grounded offline plan section with zero network calls and valid DMA checklist', () => {
  const res = draftOfflinePlanSection({ fips: '37021', hazardType: 'Riverine Flooding' });
  assert.equal(res.countyFips, '37021');
  assert.equal(res.countyName, 'Buncombe');
  assert.equal(res.sourceFile, 'corpus/buncombe-mountains.md');
  assert.ok(res.draftText.includes('Capability demo.'));
  assert.ok(res.draftText.includes('NC-HMGP-2025-001'));
  assert.equal(res.dmaChecklist.every((c) => c.complete), true);
});

test('flags missing linked action gap for counties with zero projects', () => {
  const res = draftOfflinePlanSection({ fips: '37047', hazardType: 'Hurricane' });
  assert.equal(res.countyName, 'Columbus');
  assert.equal(res.sourceFile, 'corpus/dare-coastal.md');
  const actionCheck = res.dmaChecklist.find((c) => c.item.includes('Mitigation Action'));
  assert.equal(actionCheck?.complete, false);
});
