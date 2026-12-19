'use strict';

function missRatioCurve(accesses, cacheSize) {
  const cache = new Set();
  const order = [];
  let misses = 0;
  const points = [];
  for (let i = 0; i < accesses.length; i++) {
    const item = accesses[i];
    if (cache.has(item)) {
      // Hit - move to front (LRU)
      order.splice(order.indexOf(item), 1);
      order.push(item);
    } else {
      misses++;
      if (cache.size >= cacheSize) {
        const evicted = order.shift();
        cache.delete(evicted);
      }
      cache.add(item);
      order.push(item);
    }
    if (i % Math.max(1, Math.floor(accesses.length / 20)) === 0) {
      points.push({ index: i, missRatio: misses / (i + 1) });
    }
  }
  return { missRatio: misses / accesses.length, misses, total: accesses.length, points };
}

function policyComparison(accesses, policies) {
  const results = {};
  for (const policy of policies) {
    let cache = new Map();
    let misses = 0;
    for (const item of accesses) {
      if (cache.has(item)) {
        if (policy === 'lru') { cache.delete(item); cache.set(item, true); }
      } else {
        misses++;
        if (cache.size >= 10) {
          const first = cache.keys().next().value;
          cache.delete(first);
        }
        cache.set(item, true);
      }
    }
    results[policy] = { missRatio: misses / accesses.length, misses };
  }
  const best = Object.entries(results).sort((a, b) => a[1].missRatio - b[1].missRatio)[0];
  return { results, best: best[0], bestMissRatio: best[1].missRatio };
}

function optimalCacheSize(accesses, maxSize) {
  const results = [];
  for (let size = 1; size <= maxSize; size++) {
    const r = missRatioCurve(accesses, size);
    results.push({ size, missRatio: r.missRatio });
  }
  // Find knee point
  let maxImprovement = 0, kneeSize = 1;
  for (let i = 1; i < results.length; i++) {
    const improvement = results[i-1].missRatio - results[i].missRatio;
    if (improvement > maxImprovement) { maxImprovement = improvement; kneeSize = results[i].size; }
  }
  return { results, kneeSize, kneeMissRatio: results[kneeSize - 1].missRatio };
}

export { missRatioCurve, policyComparison, optimalCacheSize };