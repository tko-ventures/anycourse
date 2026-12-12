# caching/eviction-algorithms: writer’s notes

Module 02, Lesson 1 of 3 (`level: 'intermediate'`, 11 steps, `minutes: 11`).

Cast (from shared world in `notes/caching/plan.md`):
- `Shoppers` (`users`, `orange`) and `Analytics crawler` (`chart`, `amber`) on the left.
- `Product page` (`service`, `blue`, `app server`) in the middle.
- `Cache` (`zone`, `teal`) top-right, reconfiguring its internal queues across `LRU → LFU → W-TinyLFU (Window 1% + CM Sketch + Main SLRU) → S3-FIFO (Small 10% + Main 90% + Ghost keys) → SIEVE (1 FIFO + sweeping hand + 1 bit) → Redis 8.12.2 LRM`.
- `Database` (`db`, `violet`, `10,000 SKUs`) middle-right.
- Diagnostic `panel` bottom-center.

Arc:
1. `setup`: Clean Zipf reads under LRU (`cap=500`, `65.1%` hit rate, `130,189` hit list moves, `69,311` evictions).
2. `problem`: Nightly analytics crawler scans `15%` cold SKUs (1,500 cold keys every 10,000 requests), causing scan pollution in LRU (`54.3%` hits, `108,502` hit list moves, `90,998` evictions).
3. `insight`: Two flaws of textbook LRU: zero scan resistance and hit-path locking (`108,502` hit moves at `cap=500`; `119,319` at `cap=1,000`); contrast Valkey `maxmemory-samples` (`5`) and Memcached HOT/WARM/COLD lists.
4. `solution`: LFU frequency counts block one-hit scans (`62.4%` hits, `74,659` evictions on `cap=500`).
5. `tradeoff`: Pure unaged LFU clings to retired Sale 1 counts during Sale 2 phase shifts (`cap=250`: `80.7%` half 1 → `63.3%` half 2, `72.0%` avg vs `LRU 73.8%`), requiring frequency aging (`77.9%` with halving; Valkey/Redis `lfu-log-factor` default `10`, `lfu-decay-time` default `1`).
6. `technique`: W-TinyLFU (Caffeine / Moka / Otter): 1% Window LRU + decaying 4-bit Count-Min Sketch gate + 80%/20% Main SLRU (`61.3%` at `cap=500`, `66.4%` at `cap=1,000`, `79.1%` phase-shift, `76,944` evictions/rejections).
7. `technique`: S3-FIFO (SOSP ’23): Small 10% + Main 90% + key-only Ghost FIFO + 2-bit counter (`61.0%` at `cap=500`, `66.1%` at `cap=1,000`, `77.8%` phase-shift, `0` hit list moves, `77,592` evictions).
8. `technique`: SIEVE (NSDI ’24): single FIFO queue + sweeping hand + 1 `visited` bit (`61.0%` at `cap=500`, `66.1%` at `cap=1,000`, `78.8%` phase-shift, `0` hit list moves, `77,412` evictions).
9. `technique`: Redis 8.6+ LRM (`allkeys-lrm` / `volatile-lrm` verified in live Redis `8.12.2`; Valkey `9.2.2` returns `ERR`); updates age only on writes (`0` read hit moves; acts like FIFO at `50.8%` / `97,875` evictions on read-only `cap=500` catalog trace).
10. `insight`: Side-by-side measured simulator comparison (`<table>` + summary panel) + policy selection rule.
11. `recap`: 5 takeaways + `next` callout to `Memory Layout, Slabs, Fragmentation & HEXPIRE`.

## Facts and Numbers Checked

- **Ground truth (`content/caching/facts/caching-2026.json` & `notes/caching/lab.md`):**
  - `maxmemory-samples`: default `5` (`live-valkey-9.2.2-redis-8.12.2`).
  - `lfu-log-factor`: default `10`, `lfu-decay-time`: default `1` (`live-valkey-9.2.2-redis-8.12.2`).
  - `allkeys-lrm` & `volatile-lrm`: valid in Redis `8.12.2` (`CONFIG SET maxmemory-policy allkeys-lrm` → `OK`); unsupported in Valkey `9.2.2` (`ERR`).
  - `npm run facts -- caching`: `174 mentions of known names · 0 names not in caching/facts/caching-2026.json`.
- **Deterministic trace simulations (`node content/caching/lab/run-experiments.mjs --sim-only` and `node -e`):**
  - `cap=500` pure 100% Zipf (`200k` reqs): `LRU=65.1%` (`130,189` hits / hit list moves, `69,311` evictions).
  - `cap=500` mixed (`85%` Zipf + `15%` cold scans, `200k` reqs): `LRU=54.3%` (`108,502` hit list moves, `90,998` evictions) | `Aged LFU=62.4%` (`74,659` evictions) | `W-TinyLFU=61.3%` (`76,944` evictions) | `S3-FIFO=61.0%` (`hitListMoves=0`, `77,592` evictions) | `SIEVE=61.0%` (`hitListMoves=0`, `77,412` evictions) | `FIFO / write-only LRM=50.8%` (`97,875` evictions).
  - `cap=1000` mixed (`200k` reqs): `LRU=59.7%` (`119,319` hit list moves) | `Aged LFU=67.1%` | `W-TinyLFU=66.4%` | `S3-FIFO=66.1%` (`0` moves) | `SIEVE=66.1%` (`0` moves).
  - Phase-shift (`cap=250`, `200k` reqs): `Unaged LFU=72.0%` (`80.7%` half 1, `63.3%` half 2, `55,752` evictions) | `LRU=73.8%` | `Aged LFU=77.9%` | `S3-FIFO=77.8%` | `SIEVE=78.8%` | `W-TinyLFU=79.1%`.
- **Sizes & readability (`node -e`):**
  - `summary`: `92` chars (`≤ 110`).
  - Step body word counts: `56–92` words across all 11 steps (`≤ 110`).
  - Quiz answers: `[2, 0, 3, 1]`, balanced option lengths (`63–80` chars).

## Checks & Deliberate Ignores

- `checks: { ignore: ['long-text@step 10'] }`: Step 10 uses a compact 5-row comparison `<table>` whose HTML cells render without sentence-ending periods, which `long-text` joins into one synthetic sentence.
- `npm run validate -- caching/eviction-algorithms` → `11 steps · 0 errors · 0 warnings`.
- `npm run content -- caching/eviction-algorithms --all` → `0 likely mistakes (!) · 0 to review (·)`.
- `npm run facts -- caching` → `0 names not in caching/facts/caching-2026.json`.
- Inspected all 11 desktop screenshots + mobile (`390x844`) step 7 screenshot via `read_file`; tightened verbose step copy so callouts/tables/takeaways fit above the nav footer, fixed `panel` leading-space alignment on plain lines, changed S3-FIFO Ghost cells from `gone` to `dim` so keys `G, X1, X2, H` show visibly, and set explicit metric tones on Steps 2, 6, and 7. Deleted all `shots/caching--eviction-algorithms--*.png` files afterward.

## Doubts

- LRM (`50.8%`) on the read-only `cap=500` trace was simulated as FIFO-on-insert because cache-aside `GET` hits perform zero writes; on write-heavy workloads where keys are updated via `SET`, LRM retains actively modified keys rather than pure FIFO order.
