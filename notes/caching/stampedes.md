# caching/stampedes: writer's notes

12 steps: setup → stampede → single-flight → lock in the cache → serve stale → XFetch →
keys expiring together → jitter → hot key → L1 → split copies → recap (`next` callout
to `2026 Engines: Valkey, Redis 8, Memcached, Dragonfly & Garnet`).

World: Shoppers, two of 40 "Product page" app servers, a Cache zone with three cache
servers drawn as log rows (`cache 1..3`, product A on cache 1), Database. Does not depend
on caching/consistent-hashing; it only says "each key lives on one server".

## Facts and how they were checked

- XFetch formula: read from the paper's PDF (Vattani, Chierichetti, Lowenstein, "Optimal
  Probabilistic Cache Stampede Prevention", PVLDB 8(8), 2015, Figure 3):
  `if !value or Time() − Δβ log(rand()) ≥ expiry then recompute`, Δ = measured
  recomputation time stored with the value, β defaults to 1, "can be increased … if
  earlier expirations are not a concern"; logs are natural; gap ~ Exp(1/β) scaled by Δ.
  Their intro example (10 req/s × 3 s recompute = 30 recomputes) is the source of
  "stampede size = rate × rebuild time".
- Go singleflight: pkg.go.dev/golang.org/x/sync/singleflight (v0.25.0 shown). `Do`
  "making sure that only one execution is in-flight for a given key at a time. If a
  duplicate comes in, the duplicate caller waits for the original to complete and receives
  the same results."
- Redis `SET … NX PX`: redis.io/docs/latest/commands/set: NX = only set if not exists,
  PX = expire in ms, returns nil when NX blocks the set; the doc itself shows
  `SET resource-name anystring NX EX max-lock-time` as a simple lock (and recommends
  Redlock for real mutual exclusion; for stampede protection a lost lock only costs a
  second rebuild, so the simple form is fine — my reasoning, not a doc quote).
- Facebook leases: Nishtala et al., "Scaling Memcache at Facebook", NSDI 2013, §3.2.1:
  token at most once every 10 s per key by default; waiters told to wait a short time;
  peak DB query rate 17K/s → 1.3K/s for keys susceptible to thundering herds.
- stale-while-revalidate: RFC 5861 (2010) §3, "caches MAY serve the response … after it
  becomes stale, up to the indicated number of seconds".
- Not used but checked: `redis-cli --hotkeys` only works when maxmemory-policy is *lfu.
- 2026+ ground truth (`content/caching/facts/caching-2026.json` and `notes/caching/lab.md`):
  - `DELEX` (`DELEX lock:A IFEQ <token>`): conditional delete (`IFEQ`/`IFNE`) without Lua, verified in both Valkey `9.2.2` and Redis `8.12.2` (`DELEX(wrong)=0`, `DELEX(right)=1`).
  - `HOTKEYS`: native hot-key tracking (`GET`/`RESET` in Valkey `9.2.2`; `START`/`STOP`/`GET` in Redis `8.12.2`), plus Valkey config defaults `hotkeys-sampling-percentage: 1`, `hotkeys-top-k: 0`, `hotkeys-window-seconds: 1`.

## 2026+ Refresh (2026-12-12)

Lightly refreshed without altering the 12 steps, core scenario, metrics, quiz, or diagram geometry:

- **Step 4 (`Lock`):** Updated `SET lock:A <token> NX PX 2000` wording to name Valkey or Redis, and noted that Valkey 9.2+ and Redis 8 add `DELEX` (`DELEX lock:A IFEQ <token>`) to delete a holder’s lock conditionally in one command without a Lua script.
- **Step 9 (`Hot key`):** Added a `tip` callout noting that spotting a hot key no longer relies only on LFU sampling (`--hotkeys`), since Valkey 9.2+ and Redis 8 add native `HOTKEYS` detection (covered deeply in Module 08).
- **Step 12 (`Recap`):** Verified the `next` callout names `2026 Engines: Valkey, Redis 8, Memcached, Dragonfly & Garnet` matching `content/caching/subject.js` verbatim, with a refined follow-on line.
- **Numbers recomputed (`node -e`):** `stampedeSize: 800`, `stampedeSec: 20`, `singleFlightSec: 1`, `togetherSec: 25`, `jitterPerSec: 16.67`, `cache1BasePct: 9`, `cache23BasePct: 5`, `hotKeyPct: 117`, `hotKeyOthersPct: 17`, `l1Pct: 17`, `copiesPct: 50`, `xfetchTheorySec: 1.34`.

## Numbers

All load numbers are illustrative (stated in step 1). Arithmetic via `node -e`:
4,000/s × 0.2 s = 800; 800 × 0.2 s / 8 = 20 s; 40 × 0.2 / 8 = 1 s; 1,000 × 0.2 / 8 = 25 s;
1,000 / 60 s ≈ 17/s; cache 1 at (4,000 + 16,000/3) / 100,000 = 9%; hot key
(100,000 + 16,667) / 100,000 = 117%; L1 (16,667 + 40) → 17%; three copies
(33,333 + 16,667) → 50%.

Simulated (throwaway discrete-event sim, not in the repo; DB = 8 workers FIFO, other
misses Poisson 100/s at 20 ms, A Poisson 4,000/s, rebuild 200 ms, 3 seeds):
plain 803–817 rebuilds, slowest read 19.9–20.4 s; single-flight with 40 apps 40 rebuilds,
slowest ~1.0 s; lock 1 rebuild, waiters ≤ 200 ms; XFetch β=1 (no lock): mean 2.6–2.7
recomputes per expiry (p99 ~10), median refresh 1.41 s before expiry (theory Δ·ln(800) ≈
1.34 s); jitter ±10% on 1,000 keys: peak 10–12 rebuilds outstanding, slowest rebuild
301–379 ms (median 331), no jitter: 1,000 at once, 25 s.

## Deliberate content-check ignores

- `metric-shape@metrics`: "Slowest read" is the string "timeouts" in step 9 (the queue
  at cache 1 grows without end, no single number is honest).
- `continuity@step 11`: cache 1's first cell changes from A to A1 on purpose (the copies).

## Doubts

- The 100,000 req/s per cache server and the DB's "8 at a time" are invented round numbers.
- Step 11's suffixed copies are assumed to land on three different servers; the callout
  says to check that.
- The 50% busiest in step 11 is toned "good" by hand (it rises from step 10's 17% because
  the L1 is removed; the copies are an alternative, not an addition).
