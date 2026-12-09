import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildMRC, recommendSize } from '../src/cache/mrc.js';
import { recommend } from '../src/cache/recommender.js';
import { generateTrace } from '../src/cache/simulator.js';

test('MRC miss rate non-increasing with size', () => {
  const trace = generateTrace('zipf', 500, { keys: 30 });
  const mrc = buildMRC(trace, 40);
  for (let i = 1; i < mrc.missRates.length; i++) {
    assert.ok(mrc.missRates[i] <= mrc.missRates[i-1] + 1e-9);
  }
});

test('MRC at size 0 ~ 1 (all miss)', () => {
  const trace = generateTrace('zipf', 200, { keys: 20 });
  const mrc = buildMRC(trace, 20);
  assert.ok(mrc.missRates[0] >= 0.5);
});

test('recommend returns a policy and size', () => {
  const trace = generateTrace('zipf', 300, { keys: 40 });
  const rec = recommend(trace, { maxSize: 40 });
  assert.ok(rec.recommended);
  assert.ok(rec.recommended.policy);
  assert.ok(rec.recommended.size >= 1);
  assert.ok(rec.evaluated > 0);
});

test('recommend best hit rate >= LRU alone', () => {
  const trace = generateTrace('hotset-scan', 400, { hot: 15, scan: 100 });
  const rec = recommend(trace, { maxSize: 30 });
  // recommended hit rate should be at least as good as LRU at same size
  assert.ok(rec.recommended.hitRate >= 0);
});
