# stash

> **Most cache tools pick one policy. Stash picks the best one for your trace.**

Offline cache eviction laboratory: simulate 10 eviction policies, draw miss-ratio curves, and recommend the best policy and size. Zero dependencies. Runs entirely offline.

**Who it's for:** engineers choosing cache configurations, SREs measuring eviction policy impact, and researchers comparing replacement algorithms.

<p align="center">
  <a href="https://github.com/nikhilgiri047/stash/actions/workflows/ci.yml"><img src="https://github.com/nikhilgiri047/stash/actions/workflows/ci.yml/badge.svg" alt="CI status" /></a>
  <a href="https://github.com/nikhilgiri047/stash/releases"><img src="https://img.shields.io/github/v/release/nikhilgiri047/stash?color=7c3aed&label=release" alt="Latest release" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-22c55e.svg" alt="MIT license" /></a>
  <img src="https://img.shields.io/badge/runtime-Node.js%2018%2B-339933?logo=node.js&logoColor=white" alt="Node.js 18+" />
  <img src="https://img.shields.io/badge/dependencies-zero-0ea5e9" alt="Zero dependencies" />
</p>

<p align="center">
  <img src="docs/screenshots/overview.png" alt="Stash dashboard: cache vault, miss-ratio curve, and policy recommendations" width="100%" />
</p>

### The 3 analysis features

Feed stash a trace and receive:

- **Miss-ratio curve** — hit rate for every cache size in one pass
- **Policy recommendation** — best policy and size with justification and gap to Belady optimal
- **Per-request decision log** — hit, miss, and eviction for each request

### What you'll get

Simulate your cache and receive:

- **10 policies** — LRU, LFU, FIFO, CLOCK, 2Q, ARC, SIEVE, S3-FIFO, and more
- **Miss-ratio curve** for every cache size (Mattson stack algorithm)
- **Policy and size recommender** with justification and gap to Belady optimal
- **Per-request decision log** — hit, miss, eviction
- **Live cache vault canvas** — hit/miss colors and eviction animation
- **Hit-rate timeline** — ranked per policy
- **CLI** for terminals and scripts
- **Local dashboard** with cache vault and miss-ratio curve

## Contents

- [Why stash?](#why-stash)
- [Key features](#key-features)
- [Quick start](#quick-start)
- [Example output](#example-output)
- [The 3 analysis features](#the-3-analysis-features)
- [How it works](#how-it-works)
- [API](#api)
- [Dashboard](#dashboard)
- [Limitations](#limitations)
- [Documentation](#documentation)
- [FAQ](#faq)
- [Getting help](#getting-help)
- [Contributing](#contributing)
- [License](#license)
- [Roadmap](#roadmap)

## Why stash?

Choosing a cache size and eviction policy is usually guesswork: pick a round number, ship, and wait for complaints. Stash makes it measurable. Feed it a trace and it replays the same arrivals through ten policies side by side, reports hit rates, draws the miss-ratio curve, and recommends the policy and size with the gap to Belady's optimal.

| | Stash | Typical alternative |
| --- | :---: | :---: |
| Ten policies replayed on the same trace | Yes | One policy per library |
| Miss-ratio curve in one pass | Yes | Rarely |
| Recommends policy and size with gap to optimal | Yes | No |
| Per-request decision log | Yes | Aggregate only |

## Key features

- Ten policies: LRU, LFU, FIFO, CLOCK, 2Q, ARC, SIEVE, S3-FIFO, and more
- Miss-ratio curve for every cache size in one pass (Mattson stack algorithm)
- Policy and size recommender with justification and gap to Belady optimal
- Per-request decision log: hit, miss, eviction
- Live cache vault canvas with hit/miss colors and eviction animation
- Hit-rate timeline ranked per policy
- CLI and local dashboard; zero runtime dependencies

## Quick start

**Requirements:** Node.js 18+. Zero runtime dependencies.

1. Install:

   ```bash
   npm install
   ```

2. Start the dashboard:

   ```bash
   npm start
   ```

   A local dashboard opens on port 8030 with cache vault, miss-ratio curve, and policy recommendations.

3. Serve from CLI:

   ```bash
   node src/cli.js serve --port 8030
   ```

## Example output

```
Stash v1.0.0
Trace: 10,000 requests
Cache sizes tested: 100, 500, 1000, 5000

Policy comparison (cache size: 1000):
  LRU:    72.3% hit rate
  LFU:    68.1% hit rate
  ARC:    74.5% hit rate  ← BEST
  SIEVE:  71.2% hit rate
  Belady: 81.0% hit rate (optimal)

Recommendation:
  Policy: ARC
  Size: 1000
  Gap to optimal: 6.5% (room for improvement)

Miss-ratio curve:
  Size 100:  45.2% miss rate
  Size 500:  31.0% miss rate
  Size 1000: 25.5% miss rate
  Size 5000: 12.1% miss rate
```

## The 3 analysis features

**Miss-ratio curve** — hit rate for every cache size in one pass. Mattson stack algorithm computes all sizes simultaneously.

**Policy recommendation** — best policy and size with justification and gap to Belady optimal. Know exactly how much headroom you have.

**Per-request decision log** — hit, miss, and eviction for each request. Replay and inspect every decision.

## How it works

The analysis is deterministic and explainable. Core building blocks:

- Mattson stack algorithm for miss-ratio curves
- Belady optimal replacement bound
- Policy simulation on identical arrival traces
- Per-request decision logging

Every result is computed locally. No cloud calls, no telemetry, no hidden heuristics.

## API

```js
import { simulate, recommend, getDecisionLog } from 'stash';

const result = simulate(trace, { sizes: [100, 500, 1000, 5000] });
console.log(result.missRatioCurve, result.policyComparison);

const rec = recommend(result);
console.log(rec.policy, rec.size, rec.gapToOptimal);

const log = getDecisionLog(result);
console.log(log.hits, log.misses, log.evictions);
```

Advanced helpers are available on the same instance: `getHitRates, getMissRatios, getEvictionCounts, getTimeline`.

## Dashboard

The local dashboard (`ui/dashboard.html`) shows the cache vault, miss-ratio curve, and policy recommendations. It supports light and dark themes. It runs fully offline: no CDNs, no network calls.

## Limitations

- Input must be a cache access trace.
- Miss-ratio curve uses Mattson stack algorithm; other algorithms are not supported.
- Policy recommendation assumes uniform object sizes; variable-size objects are not modeled.
- The dashboard shows sample data; load your own trace to see real numbers.

## Documentation

- [`docs/`](docs/) — architecture, API, and benchmarks (API.md, ARCHITECTURE.md, BENCHMARKS.md, DESIGN.md)
- [PRIOR_ART.md](PRIOR_ART.md) — prior art and where this project adds value
- [SECURITY.md](SECURITY.md) — how to report a vulnerability
- [CONTRIBUTING.md](CONTRIBUTING.md) — development setup and pull request rules
- [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) — community standards

## FAQ

**Does it run in a browser?** The dashboard is plain HTML/CSS/JS and works offline. The stash engine runs on Node.js.

**Can I use it in CI?** Yes. Call the API functions in a Node script and fail the build on miss rates above threshold.

**Does it send data anywhere?** No. All computation runs on your machine.

**Why not just use a cache library?** Cache libraries pick one policy. Stash compares ten and recommends the best for your trace.

## Getting help

- Open an [issue](https://github.com/nikhilgiri047/stash/issues) for bugs or feature requests.
- Start a [discussion](https://github.com/nikhilgiri047/stash/discussions) for questions.
- See [SECURITY.md](SECURITY.md) to report a vulnerability privately.

## Contributing

Issues and pull requests are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) first, run the test suite, and keep changes focused.

```bash
npm install
npm test
```

## License

MIT &copy; [nikhilgiri047](https://github.com/nikhilgiri047/stash). See [LICENSE](LICENSE). This project is free to use, modify, and distribute.

## Roadmap

- [ ] GitHub Action for CI cache testing
- [ ] More cache policies (LIRS, MQ, etc.)
- [ ] VS Code extension with inline recommendations
- [ ] More trace formats (CSV, JSON lines)

## Star this repo

If stash helps you choose the right cache configuration, please star the repo. It helps others discover the project.

## Star history

<p align="center">
  <a href="https://star-history.com/#nikhilgiri047/stash&Date"><img src="https://api.star-history.com/svg?repos=nikhilgiri047/stash&type=Date" alt="Star history chart" width="600" /></a>
</p>
