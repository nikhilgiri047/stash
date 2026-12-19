<div align="center">
  <img src="docs/banner.svg" alt="Stash banner" width="100%" />
</div>

<p align="center">
  <a href="https://github.com/nikhilgiri047/stash/actions/workflows/ci.yml"><img src="https://github.com/nikhilgiri047/stash/actions/workflows/ci.yml/badge.svg" alt="CI status" /></a>
  <a href="https://github.com/nikhilgiri047/stash/releases"><img src="https://img.shields.io/github/v/release/nikhilgiri047/stash?color=7c3aed&label=release" alt="Latest release" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-22c55e.svg" alt="MIT license" /></a>
  <img src="https://img.shields.io/badge/runtime-Node.js%2018%2B-339933?logo=node.js&logoColor=white" alt="Node.js 18+" />
  <a href="https://github.com/nikhilgiri047/stash/stargazers"><img src="https://img.shields.io/github/stars/nikhilgiri047/stash?style=social" alt="GitHub stars" /></a>
</p>

<h3 align="center">A cache eviction laboratory: ten policies, miss-ratio curves, and a size recommendation.</h3>

<p align="center">Offline cache eviction laboratory: simulate 10 eviction policies, draw miss-ratio curves, and recommend the best policy and size.</p>

<p align="center">
  <a href="#quick-start"><strong>Quick start</strong></a> &middot;
  <a href="#key-features"><strong>Features</strong></a> &middot;
  <a href="#how-it-works"><strong>How it works</strong></a> &middot;
  <a href="https://github.com/nikhilgiri047/stash/discussions"><strong>Discussions</strong></a>
</p>

<p align="center">
  <img src="docs/screenshots/overview.png" alt="Stash dashboard" width="100%" />
</p>

## Why Stash?

Choosing a cache size and eviction policy is usually guesswork: pick a round number, ship, and wait for complaints. Stash makes it measurable. Feed it a trace and it replays the same arrivals through ten policies side by side, reports hit rates, draws the miss-ratio curve, and recommends the policy and size with the gap to Belady's optimal.

| | Stash | Typical alternative |
| --- | :---: | :---: |
| Ten policies replayed on the same trace | Yes | One policy per library |
| Miss-ratio curve in one pass | Yes | Rarely |
| Recommends policy and size with gap to optimal | Yes | No |

## Who it's for

- Engineers choosing cache configurations
- SREs measuring eviction policy impact
- Researchers comparing replacement algorithms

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

```bash
npm install
npm start
# open http://127.0.0.1:8030
```

A local dashboard with cache vault, miss-ratio curve, and policy recommendations.

## Usage

```bash
node src/cli.js serve --port 8030
npm test
```

## How it works

The analysis is deterministic and explainable. Core building blocks:

- Mattson stack algorithm for miss-ratio curves
- Belady optimal replacement bound
- Policy simulation on identical arrival traces

Every result is computed locally. No cloud calls, no telemetry, no hidden heuristics.

## Documentation

- [`docs/`](docs/) — architecture, API, and benchmarks (API.md, ARCHITECTURE.md, BENCHMARKS.md, DESIGN.md)
- [PRIOR_ART.md](PRIOR_ART.md) — prior art and where this project adds value
- [SECURITY.md](SECURITY.md) — how to report a vulnerability
- [CONTRIBUTING.md](CONTRIBUTING.md) — development setup and pull request rules
- [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) — community standards

## Contributing

Issues and pull requests are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) first, run the test suite, and keep changes focused.

## License

MIT &copy; [nikhilgiri047](https://github.com/nikhilgiri047/stash). See [LICENSE](LICENSE).
