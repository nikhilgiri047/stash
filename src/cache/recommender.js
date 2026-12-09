import { createPolicy } from './policies.js';
import { buildMRC, recommendSize } from './mrc.js';
import { simulate } from './simulator.js';

const ALL = ['FIFO','LRU','LFU','CLOCK','2Q','ARC','SIEVE','S3-FIFO','TinyLFU'];

export function recommend(trace, opts = {}) {
  const maxN = opts.maxSize || Math.min(100, Math.max(10, Math.floor(trace.length / 10)));
  const sizes = new Set();
  // candidate sizes: powers-ish + MRC elbow + a few
  for (let s = 1; s <= maxN; s = Math.ceil(s * 1.5) || s + 1) sizes.add(s);
  sizes.add(Math.min(maxN, 10));
  sizes.add(Math.min(maxN, 25));
  sizes.add(Math.min(maxN, 50));
  // MRC optimal
  const mrc = buildMRC(trace, maxN);
  const mrcRec = recommendSize(mrc, opts.target || 0.05);
  sizes.add(Math.min(maxN, mrcRec.size || 10));

  const candSizes = [...sizes].filter(s => s >= 1 && s <= maxN).sort((a, b) => a - b);
  // evaluate each policy at each size
  const rows = [];
  for (const policy of ALL) {
    for (const size of candSizes) {
      const p = createPolicy(policy, size, trace);
      for (const key of trace) p.access(key);
      const st = p.stats();
      rows.push({ policy, size, hitRate: st.hitRate, hits: st.hits, misses: st.misses, evictions: st.evictions });
    }
  }
  // best by hit rate, then smallest size
  rows.sort((a, b) => b.hitRate - a.hitRate || a.size - b.size);
  const best = rows[0];
  // top-3 distinct policies
  const seenP = new Set();
  const topPolicies = [];
  for (const r of rows) {
    if (!seenP.has(r.policy)) { seenP.add(r.policy); topPolicies.push(r); }
    if (topPolicies.length >= 4) break;
  }
  // per-policy best size
  const perPolicy = {};
  for (const policy of ALL) {
    const mine = rows.filter(r => r.policy === policy).sort((a, b) => b.hitRate - a.hitRate || a.size - b.size);
    perPolicy[policy] = mine[0];
  }
  // justification: compare best to Belady (optimal) if evaluated
  let beladyBest = rows.filter(r => r.policy === 'Belady-OPT').sort((a, b) => b.hitRate - a.hitRate)[0];
  const gap = beladyBest ? (beladyBest.hitRate - best.hitRate) : null;

  return {
    recommended: best,
    topPolicies,
    perPolicy,
    mrcRecommendedSize: mrcRec,
    optimalBelady: beladyBest || null,
    gapToOptimal: gap,
    justification: buildJustification(best, topPolicies, mrcRec, gap),
    evaluated: rows.length,
  };
}

function buildJustification(best, top, mrcRec, gap) {
  const lines = [];
  lines.push(`Recommended ${best.policy} at cache size ${best.size} (hit rate ${(best.hitRate * 100).toFixed(2)}%).`);
  lines.push(`MRC (LRU) suggests size ${mrcRec.size} with miss rate ${(mrcRec.missRate * 100).toFixed(2)}% (${mrcRec.method}).`);
  if (gap !== null) lines.push(`Gap to Belady optimal: ${(gap * 100).toFixed(2)} percentage points.`);
  lines.push(`Top alternatives: ${top.slice(1).map(r => `${r.policy}@${r.size} (${(r.hitRate * 100).toFixed(1)}%)`).join(', ')}.`);
  return lines.join(' ');
}
