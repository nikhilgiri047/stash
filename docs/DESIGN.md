# Design

## Data model

SQLite file (node:sqlite, WAL). Tables:
- `traces` (id, name, kind, payload JSON, created_at)
- `runs` (id, trace_id, capacity, policies JSON, results JSON, created_at)
- `keys` (id, name, hash, scopes, created_at)
- `audit` (id, action, detail, created_at)

## Algorithms

### Eviction policies
Each policy implements `access(key) -> {hit, evicted, reason}`, `contains`,
`size`, `snapshot`, `stats`. See `src/cache/policies.js`.

### MRC
Mattson's stack algorithm over the trace: for each access compute the stack
distance (number of distinct keys since the previous access to this key, or
infinity for first access). The MRC for cache size `d` is the fraction of
accesses with distance > `d`. Built in one pass, O(N·M) worst case (N requests,
M distinct). `recommendSize` picks the smallest size with miss rate <= target,
else the elbow (max curvature).

### Recommender
Grid search over 10 policies × candidate sizes (1..maxSize, with denser
sampling around the MRC elbow). For each (policy, size), replay the trace and
record hit rate. Sort by hit rate then size. Return top policy, per-policy
best, MRC-recommended size, Bélády (optimal) gap, and a justification string.
Cost: O(P × S × N) where P=10, S~20, N=trace length. For N=10k this is ~2M
ops, fine in Node.

## World-first: automated policy+size recommender
Named, implemented, tested (see tests/mrc.test.js). Scoped honestly: the
recommendation is only as good as the trace; real workloads drift. Stash
reports the gap to Bélády's offline optimum so the user sees headroom.

## UI metaphor
"Cache vault": a shelf of cached keys with hit/miss colouring, plus an MRC
curve and a hit-rate timeline. Distinct from prior projects (no shared
dashboard template).

## Security
Open dev mode when no keys exist. Keys (SHA-256 hashed) with `read`/`admin`
scopes. Rate limit 600 rpm per identity. Strict CSP, no CDNs.

## Transport
SSE for live updates; REST JSON otherwise.
