# Prior art and research

## State of the art

- **libCacheSim** (cacheMon) — high-performance C cache simulator, 20M req/s,
  state-of-the-art algorithms (S3-FIFO, SIEVE, QDLP), trace analyzer, MRC
  construction. Gold standard for throughput; CLI/library, no auto-recommendation,
  no web UI. https://github.com/cacheMon/libCacheSim
- **webcachesim / webcachesim2** — C++ CDN cache simulator, many policies,
  Wikipedia traces. https://github.com/dasebe/webcachesim
- **semicolony.dev cache simulator** — browser-based, 8 policies, MRC-ish.
- **abc.tools cache replacement simulator** — browser-based, animation of
  evictions, capacity sweep.
- **theinfinity.dev** — browser simulators for cache and rate limiter.
- **Mattson et al. 1970** — stack algorithm / MRC. https://arxiv.org/abs/1804.01972
- **Zhang et al. NSDI 2024 — SIEVE** — https://www.usenix.org/publications/loginonline/sieve-cache-eviction-can-be-simple-effective-and-scalable
- **Yang et al. SOSP 2023 — S3-FIFO** — https://www.cs.cmu.edu/~rvinayak/papers/s3-fifo-sosp-2023-fifo-queues-are-all-you-need-for-cache-eviction.pdf
- **Einziger et al. 2017 — TinyLFU** — https://arxiv.org/html/1512.00727
- **Megiddo & Modha 2003 — ARC** — adaptive replacement cache.
- **O'Neil 1993 — 2Q**.
- **SHARDS (Waldspurger 2015)** — efficient MRC via sampling.
- **Kosmo (FAST 2024)** — online MRC generation.

## Gap Stash fills

Existing tools either (a) are CLI/C libraries requiring code (libCacheSim), or
(b) are browser toys with no persistence, API, auth, audit, or recommendation.
None automate the policy+size choice: the operator reads miss ratios and decides.
Stash adds: a self-hosted service with API + persistence + auth + audit + Docker,
and an automated, explainable (policy, size) recommender with gap-to-optimal.

## What we deliberately do NOT do

- We do not compete with libCacheSim on throughput (20M req/s). Stash targets
  traces up to ~100k requests in-browser-friendly time; for production trace
  analysis at scale, use libCacheSim and feed summaries to Stash.
- No ML-based eviction (LRB/LeCaR) — out of scope; could be added later.
