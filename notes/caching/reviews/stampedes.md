# caching/stampedes: review

Reviewer: independent 2026+ review against `docs/REVIEW.md`, `docs/GROUND-TRUTH.md`, `content/caching/facts/caching-2026.json`, `notes/caching/lab.md`, `content/caching/lab/run-experiments.mjs`, and `content/caching/subject.js`.

## Checks after final edit

- `npm run validate -- caching/stampedes`: 12 steps · 0 errors · 0 warnings
- `npm run content -- caching/stampedes --all`: 1 lesson · 0 likely mistakes (!) · 0 to review (·)
- `npm run facts -- caching`: 233 mentions of known names · 0 names not in `caching/facts/caching-2026.json`
- Screenshots inspected (`read_file`) and deleted from `shots/`: desktop (`2, 4, 6, 7, 9, 10, 12`) and phone (`4 --size 390x844`). Diagrams clean, no overlaps or crossed links; phone viewport zooms to top-left of changed region (engine behaviour).

## Facts & 2026+ updates verified

- **Step 4 (`SET lock:A <token> NX PX 2000`, `DELEX lock:A IFEQ <token>`):**
  - `SET … NX PX` and `DELEX` verified in `content/caching/facts/caching-2026.json` (`Valkey 9.2.2 & Redis 8.12.2`) and `content/caching/lab/run-experiments.mjs` (`DELEX(wrong)=0`, `DELEX(right)=1`).
  - Primary docs (`redis.io/docs/latest/commands/delex`, Valkey 9.2 release notes): `DELEX` shipped in Valkey 9.2 and Redis **8.4.0** (absent in Redis 8.0 / 8.2). Updated text from `Redis 8` to `Redis 8.4+`.
  - `Facebook’s memcache … leases` (Nishtala et al., NSDI 2013 §3.2.1): 1 token every 10 s per key, peak DB rate 17K/s → 1.3K/s verified.
- **Step 3 (`singleflight`):** `golang.org/x/sync/singleflight` `Group.Do(key, fn)` returning `(v, err, shared)` verified against `pkg.go.dev`.
- **Step 5 (`stale-while-revalidate`):** RFC 5861 §3 verified in `caching-2026.json` (`RFC 5861`).
- **Step 6 (XFetch):** Formula `now − Δ·β·ln(rand()) ≥ expiry` and `β` default `1` match PVLDB 8(8) 2015 Fig. 3.
- **Step 9 (`HOTKEYS`):**
  - `HOTKEYS` verified in `caching-2026.json` (`GET`/`RESET` in Valkey 9.2.2; `START`/`STOP`/`GET`/`RESET` in Redis 8.12.2).
  - Primary docs (`redis.io`, Valkey 9.2 release notes): `HOTKEYS` shipped in Valkey 9.2 and Redis **8.6.0** (absent in Redis 8.0–8.4). Updated callout from `Redis 8` to `Redis 8.6+`. Module 08 (`observability-sizing-ops`) matches `content/caching/subject.js`.
- **Step 12 (`next` callout):** Matches `content/caching/subject.js` verbatim: `2026 Engines: Valkey, Redis 8, Memcached, Dragonfly & Garnet` (next lesson in Module 03).

## Arithmetic & simulations recomputed (`node -e`)

- Step 1: `4,000 + (20,000 − 4,000) / 3 = 9,333.3` req/s → `9.33%` (`9%`); others `5,333.3` → `5%`.
- Step 2: `4,000 × 0.2 = 800` misses; `800 × 0.2 / 8 = 20 s`.
- Step 3: `800 / 40 = 20` misses/server; `40 × 0.2 / 8 = 1 s`.
- Step 6: XFetch Monte Carlo (`rate=4000`, `Δ=0.2`, `β=1`, 2,000 trials): mean `2.67` recomputes, median first refresh `1.42 s` before expiry (theory `0.2 × ln(800) ≈ 1.34 s`), matching `"about 3"` and `"some 1.4 s"`.
- Step 7: `1,000 × 0.2 / 8 = 25 s`.
- Step 8: `300 ± 10%` → `270–330 s` (`60 s` window); `1,000 / 60 = 16.67` (`~17/s`). Jitter Monte Carlo (200 trials, 8 FIFO DB workers + 100/s × 20 ms other misses): median peak `11` rebuilds (range `9–15`), median slowest `0.318 s` (range `0.275–0.434 s`), matching `"about 11"` and `"about 0.33 s"`.
- Step 9: `(150,000 − 100,000) / 3 = 16,666.7` (`17%`); cache 1 `(100,000 + 16,666.7) / 100,000 = 116.7%` (`117%`).
- Step 10: `16,666.7 + 40 = 16,706.7` (`17%`).
- Step 11: `100,000 / 3 = 33,333.3`; `33,333.3 + 16,666.7 = 50,000` (`50%`).

## Edits in this review

- `#4`: `Redis 8` → `Redis 8.4+` for `DELEX` (exact minor version introducing `DELEX`; absent in 8.0/8.2).
- `#6`: added `'~ Waiting on rebuild 0 → 3'` to `changes` so the `held: 0 → 3` metric jump (red chip in UI) is explicitly listed alongside `Rebuilds 1 → about 3`.
- `#9`: `Redis 8` → `Redis 8.6+` for `HOTKEYS` (exact minor version introducing `HOTKEYS`; absent in 8.0–8.4).

## Deliberate ignores & learnability / quiz

- `checks.ignore`: `metric-shape@metrics` (Step 9 `slowest: 'timeouts'`) and `continuity@step 11` (`A` replaced by `A1` copy) remain intentional and justified.
- Body word counts 57–100 w; max sentence length 25 w across Steps 1–11; all terms (`cache stampede`, `single-flight`, `probabilistic early expiration`, `jitter`, `hot key`, `L1 cache`) defined on first use.
- Quiz: 4 scenario questions, balanced option lengths, answers distributed (`1, 2, 0, 1`), accurate `why` explanations.

## Open doubts

- Step 10 resets `slowest` from `timeouts` back to baseline `0.2 s` while `burst` remains `11` from Step 8's jitter wave (Steps 9–11 focus on the hot key without an active expiry wave, though `burst: 11` stays on the HUD).
- Step 6 (`XFetch`) turns `burst` (`3`) and `held` (`3`) red relative to Step 5 (`1` and `0`) because it is an alternative rather than an add-on; accurate in context.
- `100,000 req/s` cache-server capacity and `8` concurrent DB queries remain flagged illustrative round numbers (Step 1).
