# caching/cdc-invalidation: review

Reviewer: independent review against `docs/REVIEW.md`, `docs/GROUND-TRUTH.md`, `docs/AUTHORING.md`, `content/caching/facts/caching-2026.json`, `notes/caching/lab.md`, `notes/caching/stampedes.md`, and `content/caching/subject.js`.

## Checks after final edit

- `npm run validate -- caching/cdc-invalidation`: 10 steps · 0 errors · 0 warnings
- `npm run content -- caching/cdc-invalidation --all`: 1 lesson · 0 likely mistakes (!) · 0 to review (·) (no `checks.ignore` needed)
- `npm run facts -- caching`: 305 mentions of known names · 0 names not in `caching/facts/caching-2026.json`
- Screenshots inspected (`read_file`) and deleted from `shots/`: desktop (`1–10` before edits; `1, 5, 6, 7, 8, 9, 10` after edits) and phone (`6 --size 390x844` before and after edits). Clean spacing, link labels, tags, marks, and panel bounds on the 800×500 canvas.

## Facts & primary docs verified

- **Postgres WAL logical decoding (`wal_level = logical`, `pgoutput`, Debezium, replication slot, LSN):** `wal_level = logical` enables logical decoding; `pgoutput` is Postgres’s native logical decoding plugin used by Debezium; logical replication slots track `confirmed_flush_lsn` so Debezium resumes from the confirmed LSN in commit LSN order without losing deletes.
- **Transactional Outbox:** Updating `products` and inserting into an `outbox` table inside one ACID transaction guarantees durability of the invalidation event if the writer crashes right after `COMMIT`.
- **Valkey 9.2+ & Redis 8.4+ `DELEX` (`DELEX key IFEQ <val>`):** Verified against `content/caching/facts/caching-2026.json` (`DELEX`: conditional delete `IFEQ`/`IFNE` without Lua), `notes/caching/lab.md` (`DELEX(wrong)=0`, `DELEX(right)=1` on Valkey `9.2.2` and Redis `8.12.2`), and Valkey 9.2 / Redis 8.4 release notes. `DELEX` performs conditional **delete** (for lock release or deleting an expected value), not a monotonic `<` check on `SET`.
- **Facebook Memcache Leases (Nishtala et al., USENIX NSDI 2013 §3.2.1):** Verified 64-bit lease token issued on miss, invalidated on delete to block stale `SET`s, and rate-limited to at most one lease token per key every 10 s to curb thundering herds.
- **Step 10 `next` callout:** Exact match to `content/caching/subject.js`: `HTTP Caching (RFC 9111): Freshness, Validation & Vary`.

## Arithmetic recomputed (`node -e`)

- **Base DB load (Steps 1–8):** `600 * (1 - 0.95) = 30` miss q/s + `200 / 60 = 3.33` TTL reload q/s (`~3 q/s`) → `33.33 ≈ 33 q/s`.
- **TTL backstop lag (Steps 2, 5):** `60 * 1000 = 60000 ms` (`60K ms` HUD).
- **Monotonic version & session checks:** `41 < 42` (`true`, slow reader rejected against `min_ver = 42` floor while allowing `42 >= 42` refill in Step 6); `42 < 43` (`true`, stale cache skipped for Admin session `min_ver = 43` in Step 9).
- **Editor session bypass (Step 9):** `33 + 1 = 34 q/s`.

## Edits in this review

- **#1 body:** Clarified how `600 req/s` at `95%` hit rate (`30 miss q/s`) plus `~3 q/s` of `60 s` TTL reloads add up to `33 q/s` on Postgres (instead of leaving `600 × 5% = 30` vs `33` unexplained), split cleanly into ≤ 15-word sentences.
- **#2 `changes`:** Changed `+ Product A stale (24.90) in cache` → `~ Product A stays stale (24.90) in cache` (cell 0 changed state from `gone` to `hot`).
- **#3 body:** Specified that the async outbox relay *polls* committed outbox rows, connecting directly to #4’s opening (`Polling an outbox table adds query overhead`).
- **#4 callout:** Refined `last flushed LSN` → `last confirmed LSN` (`confirmed_flush_lsn`).
- **#5 diagram tag:** Changed `slow reader v41` → `slow reader (24.90)` so `v41` does not appear before #6 defines monotonic versions.
- **#6 body, callout, panel, `changes`, goal 4 & #10 recap (critical):**
  - Fixed `ver <= stored` / `41 <= 42` → `min_ver = 42` floor rejecting `41 < 42` (matching the diagram’s `'gone'` slot and `'min v42'` mark, so a fresh `v42` miss can refill the cache instead of being blocked by `42 <= 42`).
  - Removed misleading `# or DELEX key IFEQ <expected>` from the Lua `SET` guard panel and removed `and DELEX` from Goal 4; clarified in the `tip` callout and #10 recap that `DELEX` is for conditional **deletes** (releasing lock tokens or deleting only a superseded value) rather than blocking slow-reader `SET`s.
  - Clarified `monotonic version` definition (`a strictly increasing row counter or WAL LSN`).
- **#7 & #8 `<span class="term">` definitions:** Rewrote the sentences around `lease`, `lease token`, `invalidation lag`, and `read-your-own-write` so each single glossary sentence (`engine/digest.js`) stands alone as a definition.
- **`settledScene` (#9 & #10):** Renamed `cdcInval` link label from `DEL v43` → `guard v43` so CDC does not appear to delete the newly warmed `v43` entry.
- **Quiz Q2 & Q4:** Updated Q2 option 3 and `why` from `after CDC deletes v42; reject v41 <= v42` → `after CDC invalidates at v42; reject v41 < 42` (matching #6’s `min_ver = 42` floor), and tightened Q4 question wording (`blocking every shopper’s writes` → `blocking every update on cache acks`).

## Learnability & open doubts

- Body word counts: 49–71 words on steps 1–9, 89 on recap; max sentence length ≤ 24 words; all 10 glossary term extractions read cleanly standalone; 4 quiz questions balanced in option lengths (`ratio 1.05–1.19`) with answers at indices `1, 3, 0, 2`.
- **Open doubts:** None.
