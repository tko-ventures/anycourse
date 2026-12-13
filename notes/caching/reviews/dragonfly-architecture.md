# Review: `caching/dragonfly-architecture`

Reviewed independently against `docs/REVIEW.md`, `docs/GROUND-TRUTH.md`, `docs/AUTHORING.md`, `content/caching/facts/caching-2026.json`, `content/caching/subject.js`, `notes/caching/lab.md`, `notes/caching/dragonfly-architecture.md`, live Docker runs (`docker.dragonflydb.io/dragonflydb/dragonfly:latest`), and Dragonfly documentation.

## 1. Facts & Live Evidence

### Live Container & Primary-Doc Verification (`df-v2.2.0`)
- **Version & I/O stack (`INFO server`):** `dragonfly_version: df-v2.2.0`, `redis_version: 7.4.0`, `multiplexing_api: iouring`.
- **Startup flags (`dragonfly --helpfull`):**
  - `--proactor_threads` default `0` (auto-sizes to host CPU count), `--cache_mode` default `false`, `--tiered_prefix` default `""`, `--memcached_port` default `0`, `--cluster_mode` default `""` (possible values `'emulated'`, `'yes'`, or `''`), `--snapshot_cron` default empty, `--df_snapshot_format` default `true`.
  - `--table_growth_margin` default `0.15` (Dash table growth guard), `--max_segment_to_consider` default `4` (*heartbeat-based eviction* segment scan cap, not table growth), `--rss_oom_deny_ratio` default `1.25`, `--enable_heartbeat_eviction` default `true`, `--pipeline_squash` default `1`, `--replica_partial_sync` default `true`.
  - Tiering flags: `--tiered_min_value_size` default `64`, `--tiered_offload_threshold` default `0.5` (free/max memory ratio below which offloading starts), `--tiered_min_ttl_to_offload_ms` default `5000`, `--backing_file_direct` default `true`.
- **Cache mode & eviction behavior (live `docker run` probes):**
  - Default start: `INFO memory` reports `cache_mode:store`, `maxmemory_policy:noeviction`; `CONFIG SET maxmemory-policy allkeys-lru` fails (`ERR Unknown option or number of arguments for CONFIG SET - 'maxmemory-policy'`).
  - `--cache_mode=true`: `INFO memory` reports `cache_mode:cache`, `maxmemory_policy:eviction`. Primary docs confirm Dash segments contain 56 regular buckets + 4 stash buckets (14 ranked slots each); stash slots serve as 2Q probation and hits promote/swap slots without LRU list locks.
- **Dash table 50k tiny-key memory probe (live `50,000` `16 B` keys + `20 B` values + `EX 60`):**
  - Measured `74.75 B/key` (`table_used_memory = 34.26 B`, `object_used_memory = 40.00 B`, `+0.49 B` allocator/shard metadata → `74.8 B/key`, `34.3 B` table + `40.0 B` object + `0.5 B` meta).
- **Forkless `.dfs` & dual API & parity (live probes):**
  - `SAVE` writes per-shard `dump-...-0000.dfs`, `dump-...-0001.dfs`, and `dump-...-summary.dfs` files.
  - Memcached `ms lab:ac:df:mc 5 T60` (`24.90`) on port `11211` read back `"24.90"` via RESP `GET` on `6379`.
  - `--cluster_mode=emulated` returns `0 16383 127.0.0.1 6379` for `CLUSTER SLOTS`.
  - `COMMAND` returned `328` entries: `HEXPIRE`, `HTTL`, `DELEX`, `JSON.SET`, `FT.SEARCH`, `FT.HYBRID`, `BF.RESERVE`, `SADDEX`, `HSETEX` present; `VADD`, `VSIM`, `HOTKEYS` absent.
  - RESP3 `HELLO 3`: `CLIENT TRACKING ON` → `OK`, `CLIENT TRACKING ON OPTIN` → `OK`, `CLIENT TRACKING ON BCAST` → `ERR syntax error`.
- **Licensing (primary docs):** BSL 1.1 through `v2.0`; moved to DSAL in `v2.1+` (free non-prod, free prod up to `100` aggregate vCPUs without offering a competing hosted DBaaS).
- **Next lesson pointer (Step 11):** Exact match to `content/caching/subject.js`: `Replication, Failover, Forkless Sync & NVMe Tiering`. (Note: `modern-cache-engines.js` has not yet been updated to point to `dragonfly-architecture`; left untouched per review scope.)

### Factual & Diagram Fixes Made
- **#1 (`body`, `panel`, `dfZone`):** Changed `"multiplies per-key metadata overhead"` / `"! 16 processes bloat metadata RAM"` → `"still pays 122 B per 20-byte flag in Redis 8. It also duplicates process memory and breaks cross-slot commands."` / `"! 122 B/key + 16× process overhead"` (16 processes do not multiply per-key overhead; they pay `122 B/key` plus duplicated per-process overhead). Overrode Step 1 `dfZone` title to `'Cache · 64-core host'` so the single-loop Redis baseline is not labeled `DRAGONFLY · 64 CORES` before Dragonfly is introduced in Step 2.
- **#3 (`body`, `panel`):** Removed `max_segment_to_consider 4` from Step 3's Dash table resizing text and `Live 50k tiny-key lab` panel (`--helpfull` confirms `max_segment_to_consider` caps segments scanned during *heartbeat eviction*, not table growth/resizing), moving `max_segment_to_consider` (`4`) into Step 4 (`cache_mode` + heartbeat eviction) and adding `+ 39% < Redis 8 · 18% < Valkey 9` to Step 3's panel. Added `+ 0.5 B meta` to `34.3 B table, 40.0 B object` so the components sum to `74.8 B/key`.
- **#5 & Quiz Q3 (`Checkout` cast):** Replaced `Checkout` → `Product page` so Step 5 and Quiz Q3 stay consistent with this lesson's cast (`Shoppers`, `Admin`, `Product page`, `Database`).
- **#6 (`dashLog` marks):** Updated `marks` from `VLL key A` / `VLL key C` at offsets `1` and `3` (which pointed at slots `B` and `D` in `'ABCDEF'`) to `mark(1, 'VLL key B', 'teal', 'bottom')` and `mark(3, 'VLL key D', 'blue', 'bottom')`.
- **#7 & #8 (`metrics` tones & body alignment):** Added explicit `tone: 'none'` to Step 7 (`p99Ms: 0.6`, `throughput: 560`) and Step 8 (`throughput: 520`, keeping `p99Ms: { v: 1.4, tone: 'warn' }`) so non-failure solution/technique steps do not flash red HUD chips (`engine/main.js` auto-tones regressions red when `tone` is omitted). Added `560 k ops/s` to Step 7 body, `520 k ops/s` to Step 8 body, and `590 k ops/s` / `0.5 ms p99` to Step 9 body to match the HUD metrics.
- **#8 (`tiered_prefix` eligibility & latency delta, `storeBox`):** Clarified that offload starts below `tiered_offload_threshold` (`0.5`) for strings `≥ 64 B` (`tiered_min_value_size`) with TTL `≥ 5000 ms` (`tiered_min_ttl_to_offload_ms`). Fixed `"adding ~1.4 ms p99"` → `"lift p99 to ~1.4 ms"` (`0.6 → 1.4 ms` is `+0.8 ms`). Renamed `storeBox` from duplicate `'io_uring O_DIRECT'` to `'Tiering engine'` (`'min 64 B · free < 0.5'`, tag `'TTL ≥ 5000 ms'`).
- **#9 (`cluster_mode`):** Clarified `cluster_mode` (`""`, `emulated` for 1-node slots, or `yes`) instead of calling all three horizontal sharding.
- **#10 (`settledScene`):** Moved `74.8 B/key` tag onto `64 proactors` (`v2.2.0 · 74.8 B/key`) and gave `DSAL ≤ 100 vCPUs` the matching `v2.1+ · no DBaaS` tag.

## 2. Arithmetic Recomputed (`node -e`)

- Step 3 memory savings vs Redis 8 (`122 B`) and Valkey 9 (`91 B`):
  - `(122 - 74.8) / 122 = 38.69% → 39%`; `(91 - 74.8) / 91 = 17.80% → 18%`.
  - Components: `34.3 + 40.0 + 0.5 = 74.8 B/key` (live run: `34.26 + 40.00 + 0.49 = 74.75 B/key`).
- Metrics progression across Steps 1–11:
  - `coresUsed`: `1 / 64` → `64 / 64` (#2–#4) → `64 (blocked)` (#5) → `64 / 64` (#6–#9) → `Workload fit` (#10–#11).
  - `bytesPerKey`: `122 B` (#1–#2) → `74.8 B` (#3–#11).
  - `p99Ms`: `12` → `0.3` (#2–#4) → `8.5` (#5) → `0.5` (#6) → `0.6` (#7) → `1.4` (#8) → `0.5` (#9–#11) ms.
  - `throughput`: `100` → `640` (#2–#4) → `110` (#5) → `590` (#6) → `560` (#7) → `520` (#8) → `590` (#9–#11) k ops/s.

## 3. Learnability & Viewport Edits

- **Self-contained glossary sentences (`engine/digest.js`):** Rewrote `<span class="term">` sentences for `proactor thread` (#2, also briefly glossing `user-space fibers`), `2Q bump-up eviction` (#4), `Very Lightweight Locking` (#6), `forkless .dfs snapshot` (#7), `SSD tiering` (#8), and `Dragonfly Source-Available License` (#10) so each extracted glossary sentence defines its term directly.
- **Viewport fit (`1440×900`) & prose tightening:**
  - Shortened `goals` so all 6 `YOU'LL LEARN` lines fit cleanly on single lines, expanding `.guide__content` height.
  - Removed Step 6's redundant `pipeline_squash` `callout` (already covered in `body[1]`) and tightened `body` + `changes` across Steps 2, 3, 4, 6, 7, 8, 9, and 10 so every `WHAT CHANGED` bullet and `callout` renders completely above `Back`/`Next` without mid-line clipping.
  - Split long sentences in Steps 3, 8, and 9; body lengths are `43–66` words (Steps 1–10) and `93` words (Step 11 recap), with max sentence length `≤ 25` words across all 11 steps.

## 4. Quiz Review & Edits

- **Q1 (`answer: 0`, lengths `[64, 65, 66, 64]`, ratio `1.03`):** Replaced implausible `PostgreSQL pool` distractor with `'It splits the cache into 16 cluster processes on localhost ports'`.
- **Q2 (`answer: 1`, lengths `[64, 67, 71, 62]`, ratio `1.15`):** Replaced awkward `'allkeys-lrm timing'` distractor with `'Dragonfly accepts it online and switches shards to allkeys-lru'` (common Redis/Valkey misconception).
- **Q3 (`answer: 2`, lengths `[63, 68, 67, 63]`, ratio `1.08`):** Replaced `Checkout` → `Product page` and `'forces synchronous syncs'` → `'runs synchronous RDB forks'`.
- **Q4 (`answer: 3`, lengths `[67, 68, 65, 65]`, ratio `1.05`):** Balanced and verified (`CLIENT TRACKING ON` works while `BCAST` fails with `ERR syntax error`; DSAL requires commercial licensing over 100 aggregate production vCPUs).

## 5. Verification

- `npm run validate -- caching/dragonfly-architecture` → `✓  caching/dragonfly-architecture (11 steps)`, `1 lessons checked, 11 steps · 0 errors · 0 warnings`.
- `npm run content -- caching/dragonfly-architecture --all` → `1 lesson · 0 likely mistakes (!) · 0 to review (·)` (no `checks.ignore` needed).
- `npm run facts -- caching` → `1008 mentions of known names · 0 names not in caching/facts/caching-2026.json`.
- Visual inspection (`read_file`) of desktop PNGs (`1440×900`) for all 11 steps (`1–11` initially, `1–11` after major edits, and `3, 9` after final edit) plus mobile dark Step 8 (`390×844`). Deleted all `shots/caching--dragonfly-architecture--*.png` files afterwards.
- **Open doubts:** `content/caching/lessons/modern-cache-engines.js` still points its `next` callout to `Replication, Failover, Forkless Sync & NVMe Tiering` and was left untouched per review scope.
