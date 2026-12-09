import { createPolicy } from './policies.js';

// Replay a trace through a set of policies, collect metrics.
// Returns { policyName: { hits, misses, evictions, hitRate, timeline: [hitRate over windows], decisions: sample } }
export function simulate(trace, capacity, policyNames) {
  const names = policyNames && policyNames.length ? policyNames : ['LRU','FIFO','LFU'];
  const results = {};
  for (const name of names) {
    const p = createPolicy(name, capacity, trace);
    const windowSize = Math.max(10, Math.floor(trace.length / 50));
    let windowHits = 0, windowTotal = 0;
    const timeline = []; // {i, hitRate}
    const decisions = []; // sample of first N
    let i = 0;
    for (const key of trace) {
      const r = p.access(key);
      if (r.hit) windowHits++;
      windowTotal++;
      if (decisions.length < 200) decisions.push({ i, key, hit: r.hit, evicted: r.evicted, reason: r.reason });
      if (windowTotal >= windowSize) {
        timeline.push({ i, hitRate: windowHits / windowTotal });
        windowHits = 0; windowTotal = 0;
      }
      i++;
    }
    if (windowTotal > 0) timeline.push({ i: trace.length - 1, hitRate: windowHits / windowTotal });
    results[name] = { ...p.stats(), timeline, decisions, finalSnapshot: p.snapshot() };
  }
  return results;
}

// Generate synthetic traces
export function generateTrace(kind, n, opts = {}) {
  const N = n || 1000;
  const out = [];
  switch (kind) {
    case 'uniform': {
      const K = opts.keys || 50;
      for (let i = 0; i < N; i++) out.push('k' + (Math.floor(Math.random() * K)));
      break;
    }
    case 'zipf': {
      const K = opts.keys || 200;
      // zipf: probability ~ 1/rank
      const ranks = Array.from({ length: K }, (_, r) => 1 / (r + 1));
      const sum = ranks.reduce((a, b) => a + b, 0);
      const cdf = []; let acc = 0;
      for (const r of ranks) { acc += r / sum; cdf.push(acc); }
      for (let i = 0; i < N; i++) {
        const u = Math.random();
        let idx = cdf.findIndex(c => u <= c);
        if (idx < 0) idx = K - 1;
        out.push('k' + idx);
      }
      break;
    }
    case 'loop': {
      const K = opts.keys || 20;
      for (let i = 0; i < N; i++) out.push('k' + (i % K));
      break;
    }
    case 'hotset-scan': {
      const hot = opts.hot || 20;
      const scan = opts.scan || 200;
      let i = 0;
      while (out.length < N) {
        if (Math.random() < 0.7) out.push('h' + (i++ % hot));
        else out.push('s' + (out.length % scan));
      }
      break;
    }
    case 'changing': {
      const K = opts.keys || 30;
      for (let i = 0; i < N; i++) {
        const phase = Math.floor(i / (N / 3));
        out.push('p' + phase + '_' + (i % K));
      }
      break;
    }
    case 'sequential': {
      for (let i = 0; i < N; i++) out.push('k' + i);
      break;
    }
    default: {
      for (let i = 0; i < N; i++) out.push('k' + (i % 20));
    }
  }
  return out.slice(0, N);
}
