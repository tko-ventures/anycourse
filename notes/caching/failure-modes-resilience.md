# caching/failure-modes-resilience: writer's notes

10 steps (`level: 'intermediate'`, `minutes: 10`): healthy shop (`20,000 req/s`, `95%` Valkey L2 hit rate → `1,000 q/s` Database misses, ceiling ~`2,500 q/s`) → gray failure on Valkey L2 shard 1 (`30 s` timeout exhausts all 200 worker threads per server in `1.2 s`, crashing uncached checkout) → tight `50 ms` cache socket timeout (`App threads free` `0 → 95%`, `Availability` `0 → 67%`) → fast-open `Circuit Breaker` (`Closed → Open → Half-Open`, `<1 ms` fail-fast, `App threads free` `99%`) → cache avalanche (`100%` of `20,000 req/s` falls back to Database = `20×` normal load, `8×` ceiling) → blind client retry storm (`3×` attempts = `60,000 q/s`, `0%` availability) → kill cache-miss DB retries + exponential backoff with full jitter (`60,000 → 20,000 q/s`) → `Origin Guard` adaptive concurrency / token-bucket load shedding (`2,000 q/s` healthy DB admission, fast `503` shedding for excess) → RFC 5861 `stale-if-error=600` on `CDN Edge` (`16,600 req/s`) + degraded summary fallback (`1,000 req/s`, `98%` availability) → recap (`next` callout to `Whole System: Global E-Commerce Caching Stack`).

World: `Shoppers` (`users`, `orange`), `CDN Edge` (`globe`, `teal`), `Product page` (`service`, `blue`), `Circuit Breaker` (`shield`, `amber`), `Origin Guard` (`shield`, `amber`), `Valkey L2` (`layers`, `teal`), `Database` (`db`, `violet`), and `info` diagnostic panel. Uses custom `http` packet kind from `content/caching/subject.js`.

## Facts and how they were checked

- **HTTP `stale-if-error` (RFC 5861) and `CDN-Cache-Control` (RFC 9213):** Verified against `content/caching/facts/caching-2026.json` (`stale-if-error` → RFC 5861, `CDN-Cache-Control` → RFC 9213) and `npm run facts -- caching` (`744 mentions of known names · 0 names not in caching/facts/caching-2026.json`).
- **Gray failures, circuit breakers, retry storms, full jitter, and adaptive load shedding:** Grounded in Little’s Law (`L = λ × W`), 3-state circuit breakers (`Closed` / `Open` / `Half-Open`), AWS full jitter formula (`sleep = rand(0, min(cap, base × 2^attempt))`), and token-bucket / adaptive concurrency limiting below DB saturation (`2,000 q/s` inside `~2,500 q/s` ceiling).

## Numbers (`node -e` verified)

All traffic, thread-pool, and database capacity numbers are marked illustrative in Step 1:

- **Healthy baseline (Step 1):** `20,000 / 40 = 500 req/s` per server; `20,000 × (1 - 0.95) = 1,000 q/s` DB misses; average request `0.95 × 1 + 0.05 × 20 = 1.95 ms` (~`4 ms` total with rendering → `500 × 0.004 = 2` of `200` threads busy → `99%` free).
- **Gray failure (Step 2):** `1/3` shard traffic = `500 / 3 = 166.7 req/s` per server; `166.7 × 30 s = 5,000` (`167 × 30 = 5,010`) threads needed; `200 / 166.7 = 1.2 s` to fill `100%` of threads (`appThreadsFree: 0%`, `dbLoad: 0`, `availability: 0%`).
- **Tight 50 ms timeout (Step 3):** `167 × 0.05 s = 8.35` (`8.4`) stalled threads/server (`+ ~1.5` healthy ≈ `10/200` busy → `95%` free); `2/3` shards + checkout yield `2/3 × 1,000 = 667 q/s` DB load, `33%` error rate, `67%` availability.
- **Circuit Breaker (Step 4):** Open breaker fails shard-1 cache checks in `<1 ms` (`appThreadsFree: 99%`, `dbLoad: 667`, `errorPct: 33%`, `availability: 67%`).
- **Cache avalanche (Step 5):** `20,000 / 1,000 = 20×` normal DB load (`20,000 / 2,500 = 8×` ceiling); goodput collapses to `~4%` (`availability: 4%`, `errorPct: 96%`, `appThreadsFree: 25%`).
- **Retry storm (Step 6):** `20,000 × 3 = 60,000 q/s` (`appThreadsFree: 0%`, `errorPct: 100%`, `availability: 0%`).
- **Backoff + jitter (Step 7):** Removing `3×` multiplier restores `dbLoad: 20,000`, `appThreadsFree: 30%`, `errorPct: 96%`, `availability: 4%`.
- **Origin Guard load shedding (Step 8):** Caps DB at `2,000 q/s` (`10%` of `20,000`), shedding `18,000 req/s` (`90%`) fast with `503` (`appThreadsFree: 98%`, `availability: 10%`).
- **Edge `stale-if-error` + fallback (Step 9):** `16,600` CDN stale + `1,000` degraded summary + `2,000` admitted DB = `19,600 / 20,000 = 98%` availability, `2%` error rate, `99%` threads free, `2,000 q/s` DB load.

## Checks & visual inspection

- `npm run validate -- caching/failure-modes-resilience`: `0 errors · 0 warnings`.
- `npm run content -- caching/failure-modes-resilience --all`: `0 likely mistakes (!) · 0 to review (·)` (no `checks.ignore` needed).
- `npm run facts -- caching`: `744 mentions of known names · 0 names not in caching/facts/caching-2026.json`.
- Inspected all 10 desktop PNGs (`1280×800`) and mobile PNGs (`390×844` for steps 6 and 9): staggered `Shoppers` above `CDN Edge` (`x = 84`) so every horizontal link gets `57–85 px` of clean label room; moved Step 6/7 retry & backoff tags from `Shoppers` to `CDN Edge` so `s2c` never crosses a tag pill; moved Step 2 `a2v` `'30 s hang'` label (`labelAt: 0.26`) clear of the red `✕` badge; shortened Step 3 `short` label to `'50 ms cap'` so the timeline label never truncates. Deleted all `shots/caching--failure-modes-resilience--*.png` files afterwards.
