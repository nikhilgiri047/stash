// Mattson's stack algorithm: compute reuse (stack) distances for an LRU cache,
// then build the MRC: missRate(size) = fraction of accesses with stack distance > size.
export function stackDistances(trace) {
  // returns array of distances (number of distinct items between this access and previous access to same key)
  // new items -> Infinity (represented as trace.length+1 or a large number)
  const lastPos = new Map();   // key -> last index
  const dists = [];
  // We need number of DISTINCT keys accessed between lastPos and current index.
  // Use a Fenwick/ordered set? For simplicity O(N * unique) but N moderate.
  // Implement using a set of keys seen in the window.
  for (let i = 0; i < trace.length; i++) {
    const key = trace[i];
    if (!lastPos.has(key)) {
      dists.push(Infinity);
    } else {
      const j = lastPos.get(key);
      // count distinct keys in (j, i)
      const seen = new Set();
      for (let t = j + 1; t < i; t++) seen.add(trace[t]);
      dists.push(seen.size);
    }
    lastPos.set(key, i);
  }
  return dists;
}

export function buildMRC(trace, maxSize) {
  const dists = stackDistances(trace);
  const N = trace.length;
  const maxD = Math.min(maxSize || Math.min(N, 200), N);
  // histogram of distances (cap at maxD+1 for "infinity")
  const hist = new Array(maxD + 2).fill(0);
  for (const d of dists) {
    const bucket = (d === Infinity || d > maxD) ? (maxD + 1) : d;
    hist[bucket]++;
  }
  // missRate(size) = sum_{d > size} hist[d] / N  (stack distance > size means miss)
  // Also include size 0: all misses
  const sizes = [];
  const missRates = [];
  let cumHits = 0; // hits for size s = sum_{d <= s} hist[d]
  // precompute prefix
  const prefix = [0];
  for (let s = 0; s <= maxD + 1; s++) prefix.push(prefix[prefix.length - 1] + hist[s]);
  for (let s = 0; s <= maxD; s++) {
    const hits = prefix[s + 1]; // distances <= s
    sizes.push(s);
    missRates.push(1 - hits / N);
  }
  return { sizes, missRates, dists };
}

// Recommend optimal cache size: smallest size where missRate <= target (default 0.05)
// or elbow (max second difference).
export function recommendSize(mrc, target = 0.05) {
  const { sizes, missRates } = mrc;
  // target-based
  for (let i = 0; i < sizes.length; i++) {
    if (missRates[i] <= target) return { size: sizes[i], missRate: missRates[i], method: 'target' };
  }
  // elbow: max (missRates[i-1]-missRates[i]) - (missRates[i]-missRates[i+1])
  let bestElbow = 1, bestVal = -Infinity;
  for (let i = 1; i < sizes.length - 1; i++) {
    const d1 = missRates[i - 1] - missRates[i];
    const d2 = missRates[i] - missRates[i + 1];
    const curvature = d1 - d2;
    if (curvature > bestVal) { bestVal = curvature; bestElbow = sizes[i]; }
  }
  const idx = sizes.indexOf(bestElbow);
  return { size: bestElbow, missRate: missRates[idx], method: 'elbow' };
}
