# Stash

![tests](https://img.shields.io/badge/tests-?%20passing-brightgreen)
![runtime deps](https://img.shields.io/badge/runtime%20deps-0-blue)
![network](https://img.shields.io/badge/network-offline-lightgrey)
![license](https://img.shields.io/badge/license-MIT-green)

**A cache eviction laboratory.** Simulate, compare, and auto-recommend cache
replacement policies — LRU, LFU, FIFO, CLOCK, 2Q, ARC, SIEVE, S3-FIFO,
TinyLFU, and Bélády's optimal — on a trace you control, with miss-ratio curves,
explainable per-request decisions, and a documented policy+size recommender.

One Node process, one SQLite file, one static page. No cloud, no CDN.

```
$ stash serve
# open http://127.0.0.1:8030
```

## Why

Choosing a cache size and eviction policy is usually guesswork: pick a round
number, ship, and wait for complaints. Stash makes it measurable. Feed it a
trace (real or synthetic), and it replays the *same* arrivals through ten
policies side by side, reports hit rates, draws the miss-ratio curve (MRC) for
every cache size in one pass (Mattson's stack algorithm), and runs a
documented search over (policy, size) to recommend the best configuration —
with the gap to Bélády's offline optimum shown honestly.

**World-first capability:** an automated, explainable policy+size recommender.
Existing simulators (libCacheSim, the academic web simulators) replay traces
and report miss ratios, but the operator still picks the policy and size by
hand. Stash searches the (policy, size) grid, ranks candidates, and returns
the winner with a justification, the MRC elbow, and the gap to optimal.
Scoped honestly: recommendation quality depends on trace representativeness;
it is a decision aid, not a guarantee.

## Quickstart

```bash
npm install
npm start
# or: node src/cli.js serve --port 8030
```

## UI

- **Cache vault** (canvas) — the cached keys as a live shelf; hit/miss colour
  coding, eviction events animated.
- **Miss-ratio curve** (canvas) — miss rate vs cache size for LRU, with the
  recommended size marked.
- **Hit-rate timeline** (canvas) — per-policy rolling hit rate over the trace.
- **Leaderboard** — policies ranked by hit rate.
- **Recommendation** — winner, justification, gap to Bélády.
- **Decision log** — per-request hit/miss/eviction sample.
- Keyboard: `g` generate, `r` run, `m` MRC, `a` recommend, `t` theme, `?` help, `Esc`.

Light + dark themes, `prefers-reduced-motion`, 360px, strict CSP, no CDNs.

## Algorithms

LRU, LFU (freq + recency tie-break), FIFO, CLOCK (second chance), 2Q, ARC,
SIEVE (NSDI 2024), S3-FIFO (SOSP 2023), TinyLFU/W-TinyLFU-style admission,
Bélády's optimal (offline). MRC via Mattson's stack algorithm in O(N·M).

## Research

See `docs/DESIGN.md`, `docs/PRIOR_ART.md`, `docs/BENCHMARKS.md`.

## Docker

```bash
docker compose up --build
```

## Licence

MIT.


## Contributing
See [CONTRIBUTING.md](CONTRIBUTING.md).

## Security
See [SECURITY.md](SECURITY.md).