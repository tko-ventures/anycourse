# caching/design-ecommerce-platform: writer’s notes

11 steps (`level: 'advanced'`, `minutes: 11`): uncached flash-sale baseline (`100,000 req/s` across US/EU/AP: `95,000` catalog + `5,000` private `/account` & `/checkout` saturating `Postgres DB` past `~2,500 q/s`, `4,200 ms` Global p95) → Layer 1a (`Edge CDN` 200 PoPs with RFC 9111 `Cache-Control`, RFC 9213 `CDN-Cache-Control: max-age=3600, stale-while-revalidate=60`, RFC 9211 `Cache-Status`, and `No-Vary-Search` collapsing `utm_source`/`fbclid` noise: `85%` edge hit, `15,000 q/s` DB, `340 ms` p95) → Layer 1b (`Origin Shield` collapsed forwarding + RFC 9875 `Cache-Groups` / `Cache-Group-Invalidation` purging in `~1,000 ms` + `Cache-Control: private, no-store` isolating `/checkout` and `/account`: `91%` edge hit, `9,000 q/s` DB, `180 ms` p95) → Layer 2 (in-process W-TinyLFU / SIEVE L1 on `Product page` via `Caffeine` / `HybridCache` synced to `Valkey 9 L2` via RESP3 `HELLO 3` + `CLIENT TRACKING ON BCAST PREFIX prod: NOLOOP` + reconnect L1 flush: `1,300 q/s` DB, `22 ms` p95) → Layer 3a (`Valkey 9 L2` across `16384` hash slots with `CLUSTER MIGRATESLOTS`, `allkeys-lfu`, and listpack hashes + per-field `HEXPIRE`: `1,160 q/s` DB, `18 ms` p95) → Layer 3b problem (`8,000/s` missing-SKU botnet probes + `1,000` aligned sale expiries spike DB to `10,160 q/s`, `480 ms` p95) → Layer 3b solution (Bloom filter `BF.EXISTS` / `12.21 KiB` bit array + `15 s` negative TTL + XFetch / `DELEX lock:A IFEQ <token>` + `±10%` TTL jitter: `1,226 q/s` DB, `18 ms` p95) → Layer 4a (`CDC Bus` on Postgres `wal_level = logical` `pgoutput` + Transactional Outbox + monotonic `min_ver` floors + session bypass tokens: `1,230 q/s` DB, `80 ms` stale lag) → Layer 4b (`EU · AP Caches` + local read replicas + `100 B` cross-region `DEL` fan-out in `~200 ms` + shadow hot-key warming: `14 ms` Global p95) → Layer 5 (`Guard / Breaker` with `50 ms` timeouts, fast-open circuit breaker `<1 ms`, RFC 5861 `stale-if-error=600`, DB adaptive concurrency shedding capped at `2,000 q/s`, and graded failover to warm `EU · AP Caches` during a `us-east` Valkey 9 L2 outage: `94%` edge hit, `35 ms` p95) → recap (`next` callout to `Whole System: Production AI Assistant Caching Stack`).

World: `Shoppers` (`users`, `orange`), `Edge CDN` (`globe`, `teal`), `Origin Shield` (`layers`, `teal`), `Product page` (`service`, `blue`), `Valkey 9 L2` (`layers`, `teal`), `Postgres DB` (`db`, `violet`), `CDC Bus` (`stream`, `pink`), `EU · AP Caches` (`layers`, `teal`), `Guard / Breaker` (`shield`, `amber`), and `info` diagnostic panel. Uses custom packet kinds `http`, `inval`, `cdc`, and `filter` from `content/caching/subject.js` and valid `engine/icons.js` glyphs only.

## Facts and how they were checked

- **Valkey 9.2.2, Redis 8.12.2 & HTTP RFCs:** Verified against `content/caching/facts/caching-2026.json` via `npm run facts -- caching` (`848 mentions of known names · 0 names not in caching/facts/caching-2026.json`).
  - Note: In `caching-2026.json`, `BF.EXISTS` is `Redis 8.12.2 only` (not built into Valkey 9.2.2 core without a module), so Step 7 explicitly describes an in-memory Bloom filter (or Redis 8 `BF.EXISTS`) paired with 15 s negative TTL sentinels.
  - Defaults verified: `maxmemory-policy` defaults to `noeviction`; `hash-max-listpack-entries` defaults to `512`; Valkey 9.0+ `CLUSTER MIGRATESLOTS`, `HEXPIRE`, `DELEX ... IFEQ`, and RESP3 `HELLO 3` / `CLIENT TRACKING ON BCAST PREFIX` match live container outputs in `notes/caching/lab.md`.
- **Bloom filter false-positive rate (`0.83%`):** Taken directly from `notes/caching/lab.md` (`10,000` real SKUs in `100,000` bits = `12.21 KiB`, `k = 7`, `falseNegatives = 0`, `825 / 100,000 = 0.825% ≈ 0.83%`).

## Numbers (`node -e` verified)

All traffic, latency, and database capacities are explicitly labeled illustrative in Step 1:

- **Step 2 (`Edge & NVS`):** `85,000 / 100,000 = 85%` Edge hit rate; `(95,000 - 85,000) + 5,000 = 15,000 q/s` origin DB load.
- **Step 3 (`Shield & Tags`):** `91,000 / 100,000 = 91%` Edge hit rate; `(95,000 - 91,000) + 5,000 = 9,000 q/s` origin DB load.
- **Step 4 (`App L1+RESP3`):** `8,000` cacheable reads (`4,000` catalog misses + `4,000` `/account` lookups) + `1,000` live `/checkout` writes = `9,000 req/s`. `75%` L1 hit = `6,000/s`, leaving `2,000/s` to L2; `85%` L2 hit = `1,700/s`, `300/s` miss + `1,000` checkout = `1,300 q/s` DB load.
- **Step 5 (`Valkey 9 L2`):** `92%` L2 hit leaves `2,000 × 0.08 = 160` misses + `1,000` checkout = `1,160 q/s` DB load.
- **Step 6 (`Bots & herds`):** `1,160 + 8,000 + 1,000 = 10,160 q/s` (`~4.06×` of `2,500 q/s` DB ceiling).
- **Step 7 (`Bloom+XFetch`):** `8,000 × (825 / 100,000) = 66 q/s` false positives; `1,160 + 66 = 1,226 q/s` DB load.
- **Step 8 (`CDC & min_ver`):** `+4 q/s` editor session bypasses → `1,230 q/s` DB load.
- **Step 9 (`Multi-region`):** `2,000 writes/s × 100 B = 0.2 MB/s` vs `2,000 × 8,000 B = 16 MB/s` (`80×` lighter).

## Checks & visual inspection

- `npm run validate -- caching/design-ecommerce-platform`: `0 errors · 0 warnings`.
- `npm run content -- caching/design-ecommerce-platform --all`: `0 likely mistakes (!) · 0 to review (·)` (no `checks.ignore` needed).
- `npm run facts -- caching`: `848 mentions of known names · 0 names not in caching/facts/caching-2026.json`.
- Inspected all 11 desktop PNGs (`1280×800`) and mobile PNGs (`390×844` on steps 7 and 10): routed `Shoppers → Edge CDN` (`s2e`) from `t` to `l` (`labelAt: 0.62`) so `'GET'` sits cleanly in open space; shortened `a2v` label in Step 4 to `'RESP3'`; adjusted `a2d` (`mid: 0.28`) and `c2v` (`labelAt: 0.76`) so `'min_ver'` clears `'1,230 q/s'`; moved Step 8 and Step 10 `Origin Shield` metadata from bottom `tags` into `sub` so the bottom `CDC Bus → Origin Shield` `'purge'` arrowhead touches the box edge with zero tag overlap. Deleted all `shots/caching--design-ecommerce-platform--*.png` files afterwards.
