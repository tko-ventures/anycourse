# caching/expiry-invalidation: writer's notes

Sequel to why-cache: same cast and positions (Shoppers, Product page, Cache zone with
`entries`, Database), plus an Admin box (`gear`, amber) at (90, 420) that changes prices
through the app. Starts from why-cache's last scene (A stale: database 19.90, cache 24.90;
E evicted, slot 4 empty). Arc: TTL → how Redis expires → TTL vs load → invalidate on write
→ delete not set → reader/writer race (TTL as backstop) → write-through → eviction ≠ expiry → recap.

## Facts and how they were checked

Lab: `redis:7.4` (7.4.12) in a private container `cw-exp-redis`, run from `/tmp/cw-exp-lab`,
removed afterwards (the pulled image was left in place).

- `SET k v EX 60` → `TTL` 60; plain `SET` on the key → `TTL` -1 (overwrite clears the TTL);
  `SET … KEEPTTL` keeps it; missing key → -2. A key set `EX 2` returned nil after 3 s.
- `CONFIG GET maxmemory-policy` → `noeviction`; `maxmemory` → 0 (no limit); `hz` 10,
  `maxmemory-samples` 5.
- With `maxmemory 2mb` and `noeviction`: 413 SETs OK, then 2587 × `OOM command not allowed
  when used memory > 'maxmemory'.` With `allkeys-lru`: all 3000 OK, `evicted_keys` rose.
  With `volatile-lru` and no TTL keys: same OOM errors as `noeviction`.
- `INFO stats` has separate `expired_keys` and `evicted_keys`.
- redis.io EXPIRE page ("How Redis expires keys"): passive expiry on access, plus periodic
  sampling of keys with an expire; SET/DEL clear the timeout. redis.io key-eviction page:
  policy names, default-limit behaviour, `volatile-*` act like `noeviction` with no TTL keys,
  LRU/LFU approximated. (Redis 8.6 adds `*-lrm` policies; the lesson names only policies
  that exist in 7.4 and later.)

Illustrative (said so in step 4's callout): 600 req/s, 200 hot products, each reloaded once
per TTL on top of 30 q/s ordinary misses: database = 30 + 200/TTL, hit = 1 − db/600.
`node -e`: TTL 1 → 230 / 61.7%; 5 → 70 / 88.3%; 60 → 33.3 / 94.4%; 300 → 30.7 / 94.9%.

The races (step 6: two writers that SET cross; step 7: a reader's late SET after the
writer's DEL) are reasoned from command order, not reproduced under load.

## 2026+ Refresh (2026-12-12)

Lightly refreshed without changing step count (10), metrics, cast, node geometry, or core scenario:

- **Valkey + Redis parity:** Updated Steps 2, 3, 9, 10 and Quiz 4–5 to name **Valkey** alongside **Redis** wherever TTL (`SET ... EX`, `EXPIRE`, `TTL`, passive + periodic sweep), `maxmemory` / `maxmemory-policy` (`noeviction`, `allkeys-lru`, `allkeys-lfu`, `volatile-*`), and `INFO stats` (`expired_keys`, `evicted_keys`) behave identically, verified against `content/caching/facts/caching-2026.json` (Valkey `9.2.2`, Redis `8.12.2`) and `notes/caching/lab.md`.
- **Per-field hash TTLs (`HEXPIRE`):** Added a concise tip callout in Step 2 noting that Valkey 9 and Redis 8 support per-field TTLs via `HEXPIRE` (covered in Module 02; verified `HEXPIRE=1`, `HTTL=-1/60` in `lab.md`).
- **Redis 8.6+ LRM policies:** Added a brief note in Step 9 that Redis 8.6+ (verified in `8.12.2`) also provides `allkeys-lrm` and `volatile-lrm` (Least Recently Modified, evicting oldest-written keys regardless of reads), while keeping focus on `allkeys-lru` / `allkeys-lfu`. (`lab.md` confirmed `allkeys-lrm` succeeds in Redis `8.12.2` and errors in Valkey `9.2.2`.)
- **Recap `next` callout:** Verified exact match with `content/caching/subject.js` (`Read-Through, Write-Behind & Refresh-Ahead`).
- **Numbers recomputed (`node -e`):** Step 4 `db = 30 + 200/TTL`, `hit = 1 − db/600` → TTL 1: `230.00 q/s` / `61.67%`; TTL 5: `70.00 q/s` / `88.33%`; TTL 60: `33.33 q/s` / `94.44%`; TTL 300: `30.67 q/s` / `94.89%`.

## Deliberate content-check ignores

- `metric-shape@metrics`: TTL and "Stale for up to" show `none`, `forever`, `< 1 s` as text.
- `continuity@step 9`: slot 4 changes from E (evicted in why-cache) to H, the new entry.
- `step-changes-something@recap`: the recap shows the settled state (A fresh, delete on write).

## Doubts

- Facebook's memcache paper (NSDI 2013) on delete-over-set and leases was not cited: the PDF
  could not be read here. A reviewer could add leases as a pointer if wanted.
- "Write-through" is described loosely (app or cache does both writes); terminology varies.
