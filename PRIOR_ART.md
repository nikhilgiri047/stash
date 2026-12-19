# Prior Art and Gap Analysis: Stash

Stash sits next to established tools in this space. This page describes what common
alternatives cover and where Stash adds value.

## Capability comparison

| Capability | Stash | Typical alternative |
| --- | :---: | :---: |
| Ten policies replayed on the same trace | Yes | One policy per library |
| Miss-ratio curve in one pass | Yes | Rarely |
| Recommends policy and size with gap to optimal | Yes | No |

## The gap this project closes

Choosing a cache size and eviction policy is usually guesswork: pick a round number, ship, and wait for complaints. Stash makes it measurable. Feed it a trace and it replays the same arrivals through ten policies side by side, reports hit rates, draws the miss-ratio curve, and recommends the policy and size with the gap to Belady's optimal.

## What is intentionally out of scope

- No hosted service, user accounts, or cloud sync.
- No telemetry: all analysis runs locally on your machine.
- Input formats and languages are limited to those listed in the README.

## Status

This gap analysis is reviewed with each release. Comments and corrections are welcome in
[Discussions](https://github.com/nikhilgiri047/stash/discussions).
