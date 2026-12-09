# API

All endpoints under `/api/v1`. Errors: `{"error":{"code","message"}}`.

| Method | Path | Purpose |
|---|---|---|
| GET | `/health` | liveness, version, policy count |
| GET | `/policies` | list policy names |
| GET | `/sse` | SSE stream |
| POST | `/trace/generate` | `{kind, n, opts}` -> `{trace, n}` |
| POST | `/simulate` | `{trace, capacity, policies}` -> results |
| POST | `/mrc` | `{trace, maxSize, target}` -> `{sizes, missRates, recommended}` |
| POST | `/stack-distances` | `{trace}` -> `{distances}` |
| POST | `/recommend` | `{trace, maxSize, target}` -> recommendation |
