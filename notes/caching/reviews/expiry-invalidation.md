# Review: caching/expiry-invalidation

Reviewer: independent review agent (2026-12-12 refresh review). Prior baseline review: 2026-12-05.

## Facts checked

- **Ground truth (`content/caching/facts/caching-2026.json` & `notes/caching/lab.md`):**
  - Valkey `9.2.2` and Redis `8.12.2` parity verified for `SET` (`EX`), `EXPIRE`, `TTL`, `DEL`, `HEXPIRE`, `HTTL`, `INFO` (`expired_keys`, `evicted_keys`), `maxmemory` (`0`), `maxmemory-policy` (`noeviction`, `allkeys-lru`, `allkeys-lfu`, `volatile-*`), `hz` (`10`), and `active-expire-effort` (`1`).
  - `HEXPIRE` (Step 2 callout): exists in both `Valkey 9.2.2` and `Redis 8.12.2`; Module 02 (`memory-layout-fragmentation`, *Memory Layout, Slabs, Fragmentation & HEXPIRE*) is later in `content/caching/subject.js`.
  - `allkeys-lrm` / `volatile-lrm` (Step 9): introduced in Redis 8.6+, supported in Redis `8.12.2`, rejected in Valkey `9.2.2`.
  - `next` callout (Step 10): matches `content/caching/subject.js` next lesson title verbatim (`Read-Through, Write-Behind & Refresh-Ahead`).
- **Live container experiments (throwaway `valkey/valkey:9` (`9.2.2`) & `redis:8` (`8.12.2`) containers, removed via `docker rm -f`):**
  - Both engines: `SET rev:a 24.90 EX 60` → `TTL` `60`; plain `SET rev:a 19.90` → `TTL` `-1`; `EXPIRE rev:a 60` → `TTL` `60`; `HEXPIRE rev:h 60 FIELDS 1 stock` → `1`, `HTTL` → `-1 60`; expired key returns empty on `GET` and increments `expired_keys:1`.
  - Both engines under `maxmemory 2mb` + `noeviction`: `SET` returns `OOM command not allowed when used memory > 'maxmemory'.` while `STRLEN` / `GET` still succeed; switching to `allkeys-lru` restores writes and increments `evicted_keys` (`12` in Valkey, `18` in Redis).
  - Redis `8.12.2` under `maxmemory 3mb`, `maxmemory-policy allkeys-lrm`, `maxmemory-samples 64`: wrote `rev:k0` first, then `rev:k1`..`rev:k500` while running `GET rev:k0` every 5 writes → `EXISTS rev:k0` = `0`, `EXISTS rev:k500` = `1`, `evicted_keys:359` (confirms oldest-written keys are evicted regardless of reads). Valkey `9.2.2` rejects `CONFIG SET maxmemory-policy allkeys-lrm` with `ERR CONFIG SET failed`.
- **Numbers recomputed (`node -e`):**
  - Formula `db = 30 + 200/TTL`, `hit = (1 - db/600) * 100`:
    - `TTL = 1`: `extra = 200`, `db = 230`, `hit = 61.67%` (panel `230 q/s`)
    - `TTL = 5`: `extra = 40`, `db = 70`, `hit = 88.33%` (panel `70 q/s`, metric `db: 70`, `hit: 88.3`, body `33` → `70` more than doubles)
    - `TTL = 60`: `extra = 3.33`, `db = 33.33` (rounded `33` in panel/metric), `hit = 94.44%` (metric `94.4`)
    - `TTL = 300` (`5 min`): `extra = 0.67`, `db = 30.67` (panel `31 q/s`), `hit = 94.89%`
  - Quiz 1: `60 - 10 = 50 s`. Quiz 2: `200 * (1 / 1) = 200` extra reads/s.

## Fixes made

- **Diagram (`inval` link helper):** Added `labelAt: 0.7` so `DEL A` (Steps 5, 6, 7, 10) and `SET A` (Step 8) sit cleanly in the open horizontal span instead of crossing `toCache`'s vertical riser at `x = 440` (observed in Steps 8 and 10 screenshots).
- **#step 8 scene:** `toDb: toDb({ label: 'write' })` → `toDb: toDb({ label: 'write, miss' })` (`reads()` still routes 5% cache misses over `toDb`, matching Steps 5, 6, 7, and 10).
- **#step 4 learnability:** `'Long TTLs save the database and serve old data longer. No TTL gives both.'` → `'Long TTLs save the database, but serve old data longer. No TTL setting gives both freshness and low load.'` Avoids confusion with `TTL: none` ("no TTL") from Step 1 and supplies explicit antecedents for `"both"`.
- **#step 9 prose:** Removed internal verification aside ` (verified in 8.12.2)` from learner text (`Redis 8.6+ also adds...`), trimming body from 102 to 99 words.

## Quiz & checks

- Quiz options balanced (`optLens` 36–75 chars, answer indices `1, 0, 2, 1, 0`), scenario-based, and `why` explanations accurate.
- Deliberate `checks.ignore` entries verified valid and documented: `metric-shape@metrics` (textual `none`, `forever`, `< 1 s`), `continuity@step 9` (slot 4 reused for `H` after `E` evicted in `why-cache`, `D` marked `gone`), `step-changes-something@recap` (recap omits `changes`).
- Final verification after last edit:
  - `npm run validate -- caching/expiry-invalidation` → `1 lessons checked, 10 steps · 0 errors · 0 warnings`
  - `npm run content -- caching/expiry-invalidation --all` → `1 lesson · 0 likely mistakes (!) · 0 to review (·)`
  - `npm run facts -- caching` → `84 mentions of known names · 0 names not in caching/facts/caching-2026.json`

## Screenshots

- Inspected desktop screenshots (`2, 4, 5, 8, 9, 10`) and phone screenshot (`9 --size 390x844`). Verified `DEL A` / `SET A` label clearance after `labelAt: 0.7` edit; phone layout pans cleanly to the cache entries and wraps HUD/timeline/body cleanly. All `shots/caching--expiry-invalidation--*.png` deleted afterwards.

## Open doubts

- Step 9 reuses slot 4 (`E`, evicted in `why-cache`) for `H` while marking `D` `gone`; kept as-is per existing `continuity@step 9` ignore.
- Step 9's `GOOD TO KNOW` callout still clips near its second sentence at 1440×900 inside the scrollable text card (standard engine scroll behavior, also seen on `WHAT CHANGED` in Steps 2/4/8).
- Step 2 uses `reads(0.3, 2.5)` and Step 7 uses `reads(0.2, 2.5)` for visual miss traffic while steady-state `hit` metric stays `94.4%`; intentional visual pacing.
