# Review: caching/negative-caching-filters

Reviewer: independent review agent (2026-12-12).

## Facts & Numbers Checked

- **Redis 8 Bloom module (`redis:8` / `8.12.2`) & ground truth (`content/caching/facts/caching-2026.json`):**
  - Confirmed `bf` (`81200`, `redisbloom.so`) in `caching-2026.json`, `notes/caching/lab.md`, and live throwaway container `cr-bf-rev2` (`docker run --rm --name cr-bf-rev2 -d redis:8`, stopped after test):
    - `MODULE LIST` includes `bf` (`81200`, `/usr/local/lib/redis/modules//redisbloom.so`) when started via default image entrypoint (note: plain `redis-server --daemonize yes` without default entrypoint config did not auto-load `redisbloom.so`).
    - `BF.RESERVE rev:bf 0.0083 10000` → `OK`; `BF.ADD rev:bf sku-1` → `1`; `BF.EXISTS rev:bf sku-1` → `1`; `BF.EXISTS rev:bf sku-missing` → `0`; `BF.INFO rev:bf` → `Capacity 10000`, `Size 14368` (bytes in RedisBloom vs `12.21 KiB` in the 100,000-bit Node lab simulation; lesson attributes `12.21 KiB` to the lab simulation rather than `BF.RESERVE`).
- **Deterministic Bloom simulation (`node content/caching/lab/run-experiments.mjs --sim-only`):**
  - Reproduced: `Real SKUs=10000, bits=100000 (12.21 KiB), hashes=7, falseNegatives=0, botProbes=100000, falsePositives=825 (0.83% reach DB)`.
- **Arithmetic recomputed (`node -e`):**
  - Step 1 normal misses: `200 * 0.05 = 10 q/s`.
  - Step 2 & 5 unguarded penetration: `10,000 + 10 = 10,010 q/s`.
  - Step 4 negative TTL on 300 retired SKUs (`15 s`): `300 / 15 = 20 q/s` + `10 q/s` = `30 q/s`.
  - Step 5 illustrative keyspace bloat: `10,000 * 15 = 150,000` keys; `150,000 * 200 / 1,048,576 = 28.6102 MiB` (`10 + 28.61 ≈ 39 MiB`).
  - Step 6–7 Bloom filter: `100,000 / 8 / 1,024 = 12.2070 KiB` (`12.21 KiB`); theoretical FP `(1 - exp(-7 * 10000 / 100000))^7 = 0.8194%`, measured `825 / 100,000 = 0.825%` (`0.83%`); `10,000 * 0.0083 = 83` FP/s + `10` misses = `93 q/s`.
  - Step 7 memory ratio: `(150,000 * 200) / (100,000 / 8) = 2400×`.
  - Step 9 max concurrent FP sentinels: `83 * 15 = 1,245` keys; `1,245 * 200 / 1,048,576 = 0.2375 MiB` (`0.24 MiB`).
- **Next pointer:** `Beyond LRU: W-TinyLFU, S3-FIFO, SIEVE & LRM` matches `content/caching/subject.js` verbatim.

## Errors & Learnability Fixes Applied

- **#step 2 (`cache penetration` glossary sentence):** `"This is cache penetration."` → `"Because none of those keys exist, every probe misses the cache and hits the database: a failure mode called cache penetration."` (`engine/digest.js` extracts only the term's sentence for `#/caching/glossary`, so the sentence itself now defines the term).
- **#step 4 (`negative TTL` glossary sentence & sentinel alignment):** Added explicit definition inside the `<span class="term">negative TTL</span>` sentence and aligned body `"sentinel like NULL or NOT_FOUND"` with panel `"SET sku:948271 \"NULL\" EX 15"`.
- **#step 5 & #step 6 `changes`:** Updated `"~ Real products A & B evicted"` → `"~ Real products A, B & D evicted"` and `"~ Real entries A–D restored in cache"` → `"~ Real entries A, B & D restored in cache"` to match slot 3 (`D`) changing to `∅` and back while `C` stays.
- **#step 6 (title, `Bloom filter` glossary sentence, panel):** Title `"Put a Bloom filter in front of the database"` → `"Put a Bloom filter in front of cache and DB"` (consistent with "checks those 7 bits first" and Step 9 "before RAM"); moved `100,000 bits (12.21 KiB)` and the `Bloom filter` definition into its `<span class="term">` sentence; updated panel hash list `[1, 4, 2]` → `[1, 4, 2, …]` to match `k = 7`.
- **#step 7 & #step 8 (`false negatives`, `false positives`, `Counting Bloom filter`, `Cuckoo filter`):** Made every `<span class="term">` sentence self-contained for `#/caching/glossary`; updated Step 8 panel bit lists to `[1, 4, 7, …]` / `[2, 4, 9, …]`.
- **#step 9 panel (`defenseScene`):** `"# new SKU: BF.ADD + DEL NULL"` → `"# new SKU: BF.ADD + DEL sentinel"` so it does not look like passing literal `"NULL"` as the key name to `DEL`.
- **Quiz 3:** `"Why cannot you reset…"` → `"Why can’t you reset…"`; verified all 4 questions test understanding, have balanced option lengths, varied answers (`0, 1, 2, 1`), and accurate explanations.

## Verification

- `npm run validate -- caching/negative-caching-filters` → `10 steps · 0 errors · 0 warnings`.
- `npm run content -- caching/negative-caching-filters --all` → `0 likely mistakes (!) · 0 to review (·)`.
- `npm run facts -- caching` → `84 mentions of known names · 0 names not in caching/facts/caching-2026.json`.
- Inspected desktop screenshots (`2,4,5,6,7,8,9,10`) and mobile `390x844` (`6,9`) after final edits; no overlaps, link crossings, or layout defects. Deleted all `shots/caching--negative-caching-filters--*.png`.

## Open Doubts

- Step 5 assumes an illustrative `200 B` per negative-cache key (`150,000 * 200 B ≈ 28.6 MiB`); explicitly marked `Illustrative:` in the callout.
- In Steps 4–6, the `WHAT CHANGED` list partially scrolls inside `.guide__content` on `1440x900` desktop height (engine's standard card scroll behavior).
