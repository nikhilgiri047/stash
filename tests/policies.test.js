import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPolicy } from '../src/cache/policies.js';

test('LRU basic hit/miss', () => {
  const p = createPolicy('LRU', 2);
  assert.equal(p.access('a').hit, false);
  assert.equal(p.access('b').hit, false);
  assert.equal(p.access('a').hit, true);
  const r = p.access('c');
  assert.equal(r.hit, false);
  assert.equal(r.evicted, 'b');
});

test('FIFO evicts oldest', () => {
  const p = createPolicy('FIFO', 2);
  p.access('a'); p.access('b');
  const r = p.access('c');
  assert.equal(r.evicted, 'a');
});

test('Belady optimal >= LRU on loop', () => {
  const trace = [];
  for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) trace.push('k' + j);
  const lru = createPolicy('LRU', 2, trace);
  const opt = createPolicy('Belady-OPT', 2, trace);
  for (const k of trace) { lru.access(k); opt.access(k); }
  assert.ok(opt.stats().hitRate >= lru.stats().hitRate - 1e-9);
});

test('capacity never exceeded', () => {
  const trace = ['a','b','c','d','a','b','e'];
  for (const name of ['LRU','FIFO','LFU','CLOCK','2Q','ARC','SIEVE','S3-FIFO','TinyLFU']) {
    const p = createPolicy(name, 3, trace);
    for (const k of trace) { p.access(k); assert.ok(p.size() <= 3); }
  }
});

test('all policies handle single capacity', () => {
  for (const name of ['LRU','FIFO','LFU','CLOCK','2Q','ARC','SIEVE','S3-FIFO','TinyLFU']) {
    const p = createPolicy(name, 1);
    p.access('a'); p.access('b'); p.access('a');
    assert.ok(p.stats().total === 3);
  }
});
