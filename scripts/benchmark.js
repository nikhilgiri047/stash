import { generateTrace } from '../src/cache/simulator.js';
import { simulate } from '../src/cache/simulator.js';
import { buildMRC } from '../src/cache/mrc.js';
import { recommend } from '../src/cache/recommender.js';

const sizes = [1000, 5000, 10000];
for (const n of sizes) {
  const trace = generateTrace('zipf', n, { keys: Math.max(20, Math.floor(n / 10)) });
  const t0 = performance.now();
  simulate(trace, 50, ['LRU','FIFO','LFU','SIEVE','S3-FIFO','TinyLFU','ARC']);
  const t1 = performance.now();
  const m0 = performance.now();
  buildMRC(trace, 100);
  const m1 = performance.now();
  const r0 = performance.now();
  recommend(trace, { maxSize: 60 });
  const r1 = performance.now();
  console.log(`N=${n}: simulate=${(t1-t0).toFixed(1)}ms mrc=${(m1-m0).toFixed(1)}ms recommend=${(r1-r0).toFixed(1)}ms`);
}
