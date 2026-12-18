# Stash

A cache eviction laboratory. Built for engineers who need to measure and compare cache replacement policies — with automated recommendations and miss-ratio curves.

![tests](https://img.shields.io/badge/tests-9%20passing-brightgreen)
![runtime deps](https://img.shields.io/badge/runtime%20deps-0-blue)
![network](https://img.shields.io/badge/network-offline-lightgrey)
![license](https://img.shields.io/badge/license-MIT-green)

A cache eviction laboratory. Simulate, compare, and auto-recommend cache replacement policies — LRU, LFU, FIFO, CLOCK, 2Q, ARC, SIEVE, S3-FIFO, TinyLFU, and Bélády's optimal — on a trace you control, with miss-ratio curves, explainable per-request decisions, and a documented policy+size recommender.

## Quickstart

```bash
npm install
npm start
# or: node src/cli.js serve --port 8030
```

Expected: a local dashboard opens with cache vault, miss-ratio curve, and policy recommendations.

## Why it exists

Choosing a cache size and eviction policy is usually guesswork: pick a round number, ship, and wait for complaints. Stash makes it measurable. Feed it a trace (real or synthetic), and it replays the *same* arrivals through ten policies side by side, reports hit rates, draws the miss-ratio curve (MRC) for every cache size in one pass (Mattson's stack algorithm), and runs a documented search over (policy, size) to recommend the best configuration — with the gap to Bélády's offline optimum shown honestly.

**World-first capability:** an automated, explainable policy+size recommender. Existing simulators (libCacheSim, the academic web simulators) replay traces and report miss ratios, but the operator still picks the policy and size by hand. Stash searches the (policy, size) grid, ranks candidates, and returns the winner with a justification, the MRC elbow, and the gap to optimal.

## Who it's for

- Engineers choosing cache configurations for production
- SREs measuring eviction policy impact
- Researchers comparing replacement algorithms
- Teams who need data-driven cache sizing decisions

## Key features

- Ten policies: LRU, LFU (freq + recency tie-break), FIFO, CLOCK (second chance), 2Q, ARC, SIEVE (NSDI 2024), S3-FIFO (SOSP 2023), TinyLFU/W-TinyLFU-style admission, Bélády's optimal (offline)
- Miss-ratio curve (MRC) for every cache size in one pass (Mattson's stack algorithm in O(N·M))
- Policy+size recommender with justification and gap to Bélády
- Per-request decision log (hit/miss/eviction)
- Live cache vault canvas with hit/miss colour coding and eviction events animated
- Miss-ratio curve canvas with recommended size marked
- Hit-rate timeline canvas per-policy ranked
- Leaderboard — policies ranked by hit rate
- Keyboard: `g` generate, `r` run, `m` MRC, `a` recommend, `t` theme, `?` help, `Esc`
- Light + dark themes, `prefers-reduced-motion`, 360px, strict CSP, no CDNs

## Documentation

- `docs/DESIGN.md` — algorithm design, research references
- `docs/PRIOR_ART.md` — prior art and gap analysis
- `docs/BENCHMARKS.md` — benchmark numbers

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).

## Security

See [SECURITY.md](SECURITY.md).


## Star History

[![Star History Chart](https://api.star-history.com/svg?repos=nikhilgiri047/stash&type=Date)](https://star-history.com/#nikhilgiri047/stash&Date)


## Badges

![stars](https://img.shields.io/github/stars/nikhilgiri047/stash?style=social)
![forks](https://img.shields.io/github/forks/nikhilgiri047/stash?style=social)
![license](https://img.shields.io/github/license/nikhilgiri047/stash)
## License

MIT