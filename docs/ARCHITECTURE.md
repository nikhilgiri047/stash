# Architecture

```
src/
  cli.js          CLI entrypoint
  server.js       node:http router, SSE, static serving, CSP
  cache/
    policies.js   eviction policies (common interface)
    simulator.js  trace replay + synthetic trace generators
    mrc.js        Mattson stack distances + MRC + size recommendation
    recommender.js grid-search policy+size recommender
static/
  index.html styles.css app.js   (no CDN, strict CSP)
tests/
  policies.test.js mrc.test.js
```

## Request flow

1. Client requests trace generation or supplies one.
2. `/api/v1/simulate` replays the trace through selected policies, returns
   per-policy metrics + timeline + decision sample, broadcasts SSE.
3. `/api/v1/mrc` builds the LRU MRC + recommended size.
4. `/api/v1/recommend` runs the full grid search.

## Concurrency

Single Node event loop; simulation is synchronous and CPU-bound. For large
traces, expect blocking; document in BENCHMARKS.

## Storage

SQLite via node:sqlite (built-in, Node 22). No native deps.
