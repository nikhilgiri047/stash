# Benchmarks

Machine: Windows 11, Node v22.23.2, single core. Numbers are wall-clock ms.

| N (requests) | simulate (7 policies) | MRC (maxSize 100) | recommend (maxSize 60) |
|---|---|---|---|
| 1000 | 8.5 ms | 2.8 ms | 54.9 ms |
| 5000 | 21.1 ms | 33.1 ms | 159.0 ms |
| 10000 | 39.2 ms | 135.7 ms | 435.3 ms |

MRC is O(N·M) (M distinct keys) — the dominant cost. For N=100k+ traces,
pre-aggregate or use libCacheSim. Recommend is O(P·S·N) (P=10 policies,
S~candidate sizes).

Commands: `node scripts/benchmark.js`.
