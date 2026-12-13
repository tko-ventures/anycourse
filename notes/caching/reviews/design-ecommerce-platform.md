# Review: `caching/design-ecommerce-platform`

Reviewed independently against `docs/REVIEW.md`, `docs/GROUND-TRUTH.md`, `docs/AUTHORING.md`, `content/caching/facts/caching-2026.json`, `notes/caching/lab.md`, `content/caching/lab/run-experiments.mjs`, and primary HTTP/Valkey/Redis/Postgres documentation.

## 1. Facts & Technical Claims Fixed

- **Step 2 (`Edge & NVS` panel):** `CDN-Cache-Control: max-age=3600, SWR=60` → wrapped `CDN-Cache-Control: max-age=3600,` / `stale-while-revalidate=60` (RFC 9213 / RFC 5861; `SWR` is not a valid HTTP directive name).
- **Step 4 (`App L1+RESP3` body & panel):** `W-TinyLFU or SIEVE L1 (Caffeine / HybridCache)` → `(Caffeine / Otter)` (.NET `HybridCache` delegates L1 to `IMemoryCache` priority/sliding-expiry compaction, not W-TinyLFU or SIEVE, whereas Caffeine and Otter implement W-TinyLFU). Also clarified the `9,000 req/s` split (`4,000 catalog misses, 4,000 user-keyed /account reads, and 1,000 live /checkout writes`) and added `PREFIX acct:` (`CLIENT TRACKING ON BCAST PREFIX prod: PREFIX acct: NOLOOP`, valid multi-prefix Valkey/Redis syntax) so L1/L2 invalidation covers both namespaces.
- **Step 7 (`Bloom+XFetch` diagram link `a2v`):** `'BF / DELEX'` → `'DELEX / 15s'` on the link to `Valkey 9 L2`, because `BF.EXISTS` is a Redis 8 / module command (`caching-2026.json`), not built into core Valkey 9.2.2; Bloom filtering stays clearly on `Product page` (`Bloom · XFetch`) and body notes `(or Redis 8 BF.EXISTS plus 15 s negative TTL sentinels)`.
- **Step 10 & 11 (`resilientScene` link `s2a` & flows):** `'6k/s'` (`e2a` weight `0.03`, `s2a` weight `0.03`) → `'1k miss'` (`e2a` weight `0.05`, `s2a` weight `0.01`), matching `94%` Edge+Shield hits (`94,000/s` of `95,000` catalog reads) + `5,000/s` private traffic on `e2a` + `1,000/s` catalog misses on `s2a`.

## 2. Verified Facts & Recomputed Math (`node -e`)

- **Ground truth & standards checked:**
  - RFC 9111 (`Cache-Control: public, max-age=60` and `private, no-store`), RFC 9211 (`Cache-Status`), RFC 9213 (`CDN-Cache-Control`), RFC 9875 (`Cache-Groups` and `Cache-Group-Invalidation` on unsafe methods like `PATCH`), RFC 5861 (`stale-while-revalidate`, `stale-if-error=600`), and `No-Vary-Search: key-order, params=("utm_source" "fbclid")` verified against `caching-2026.json` and RFC/spec docs.
  - Valkey 9.2.2 / Redis 8.12.2 verified against `caching-2026.json` and `notes/caching/lab.md`: `16384` hash slots, `CLUSTER MIGRATESLOTS` (Valkey 9.0+), `maxmemory-policy` defaults to `noeviction` (configured to `allkeys-lfu`), `hash-max-listpack-entries` defaults to `512`, `HEXPIRE` per-field TTL, `DELEX lock:A IFEQ <token>`, RESP3 `HELLO 3` + `CLIENT TRACKING ON BCAST PREFIX ... NOLOOP`.
  - Postgres `wal_level = logical` (`pgoutput`) CDC + Outbox verified.
- **Recomputed arithmetic (`node -e`):**
  - Step 1: `95,000 + 5,000 = 100,000 req/s` (`40×` over `2,500 q/s` DB cap).
  - Step 2: `85,000 / 100,000 = 85%` Edge hit; `100,000 - 85,000 = 15,000 q/s` DB; `3,600 s = 3,600,000 ms`.
  - Step 3: `91,000 / 100,000 = 91%` Edge+Shield hit; `100,000 - 91,000 = 9,000 q/s` DB (`4,000` catalog + `5,000` private; `3.6×` DB cap).
  - Step 4: `8,000 × 75% = 6,000/s` L1 hit → `2,000/s` L2 (`85%` hit = `1,700/s`, `300/s` miss) + `1,000/s` checkout = `1,300 q/s` DB.
  - Step 5: `2,000 × 8% = 160/s` L2 miss + `1,000/s` checkout = `1,160 q/s` DB.
  - Step 6: `1,160 + 8,000 + 1,000 = 10,160 q/s` (`4.064×` ≈ `4×` DB cap).
  - Step 7: `100,000 bits / 8 / 1024 = 12.21 KiB`; lab FP `825 / 100,000 = 0.825%` (`0.83%`); `8,000 × 0.00825 = 66 q/s` (`99.17%` blocked using `0.83%`, `99.2%` rounded); `1,160 + 66 = 1,226 q/s` DB; `300 s ±10% = 270–330 s`.
  - Step 8: `1,226 + 4 = 1,230 q/s` DB.
  - Step 9: `2,000 writes/s × 100 B = 0.2 MB/s` vs `2,000 × 8,000 B = 16 MB/s` (`80×` lighter).
  - Step 10: `stale-if-error=600` = `600,000 ms`.

## 3. Learnability & Quiz Edits

- **Step 8 (`coherence plane` term):** Defined `<span class="term">coherence plane</span>` explicitly inline as `(an async stream keeping caches synced)` so the Glossary entry explains the concept rather than only naming the Postgres implementation.
- **Quiz Q2 distractor (`[1]`):** Replaced command-soup option (`Replay missed keys from Postgres WAL directly over RESP3 using CLUSTER MIGRATESLOTS`) with a realistic misconception directly refuted by `why` (`Re-subscribe to BCAST so Valkey replays missed invalidations from its push buffer`, 81 chars).
- **Quiz Q4 answer (`[1]`):** Replaced unexplained `8,000+ q/s` with `Failing open floods the 2,500 q/s DB past its cliff; shedding and edge grace cap load` (86 chars, balanced across 83/86/86/86).
- **`next` callout:** Verified exact title match (`Whole System: Production AI Assistant Caching Stack`) in `content/caching/subject.js`.

## 4. Verification Results

- `npm run validate -- caching/design-ecommerce-platform` → `1 lessons checked, 11 steps · 0 errors · 0 warnings`
- `npm run content -- caching/design-ecommerce-platform --all` → `1 lesson · 0 likely mistakes (!) · 0 to review (·)`
- `npm run facts -- caching` → `848 mentions of known names · 0 names not in caching/facts/caching-2026.json`
- Inspected all 11 desktop screenshots (`1280×800`, re-inspecting edited/busy steps `2, 4, 7, 8, 9, 10, 11`) plus mobile (`390×844` on steps `7` and `10`); deleted all temporary `shots/caching--design-ecommerce-platform--*.png` files.
