# caching/replication-failover-tiering: review

Reviewer: independent review against `docs/REVIEW.md`, `docs/GROUND-TRUTH.md`, `docs/AUTHORING.md`, `content/caching/facts/caching-2026.json`, `notes/caching/lab.md`, and `content/caching/subject.js`.

## Checks after final edit

- `npm run validate -- caching/replication-failover-tiering`: 11 steps · 0 errors · 0 warnings
- `npm run content -- caching/replication-failover-tiering --all`: 1 lesson · 0 likely mistakes (!) · 0 to review (·) (no `checks.ignore` needed)
- `npm run facts -- caching`: 269 mentions of known names · 0 names not in `caching/facts/caching-2026.json`
- Screenshots inspected (`read_file`) and deleted from `shots/`: desktop (`1–11` before edits; `4, 5, 6, 7, 9, 10, 11` after edits) and phone (`6, 9, 10 --size 390x844`). Zero overlaps, clean link routing, mobile viewport zooms cleanly on changed shard/NVMe nodes.

## Facts & live probes verified

- **Valkey `9.2.2` (`docker run --rm valkey/valkey:9`):**
  - Verified defaults via `CONFIG GET`: `cluster-node-timeout = 15000`, `replica-read-only = yes`, `min-replicas-to-write = 0`, `repl-diskless-sync = yes`, `forkless-policy = require-fork`, `repl-compression = no`, `rdbcompression = yes`. `forkless-infrastructure-enabled` defaults to `no` (`caching-2026.json`), is immutable at runtime (`ERR CONFIG SET failed ... - can't set immutable config`), and accepts startup flag `--forkless-infrastructure-enabled yes` (documented +4 B/key overhead on Valkey 9.2 docs).
  - Verified `forkless-policy prefer-forkless` + `BGSAVE` recorded `rdb_last_bgsave_type:forkless` in `INFO persistence`.
  - Verified `repl-compression` valid options (`no, yes, lz4, zstd`) and `rdbcompression` valid options (`no, yes, lzf, lz4, zstd`), both accepting `zstd`.
  - Measured RDB size on 5,000 JSON product keys in Valkey 9.2.2: `rdbcompression no` = `572,881 B`, `yes` (LZF) = `572,881 B`, `zstd` = `25,779 B`.
- **Memcached `1.6.46` (`docker run --rm memcached:1.6-alpine` & `memcached/memcached@1.6.46/storage.c`):**
  - Verified via `memcached -h` and live `stats settings` with `-o ext_path=/tmp/ext:128M`: `ext_item_size = 512`, `ext_max_frag = 0.80`, `ext_compact_under` default `1` (1% of pages).
  - Verified `storage.c`: `slabs_clsid(settings.ext_item_size)` selects slab classes eligible to flush values out while keeping headers/keys in RAM; compaction runs when `buk->pages_free < settings.ext_compact_under` and only defrags pages with `bytes_used < page_size * ext_max_frag` (`< 80%` full).
- **Garnet Tsavorite:** Hybrid log spanning RAM + SSD/NVMe with in-memory hash index and lock-free epoch protection (`microsoft.github.io/garnet`).
- **Step 11 `next` callout:** Exact match to `content/caching/subject.js`: `Multi-Tier L1 + L2 (HybridCache, Caffeine & Moka)`.

## Arithmetic recomputed (`node -e`)

- Step 1 / 2 / 3: `100 / 2 = 50×` DB load on cold miss; `2 × $1,200 = $2,400/mo`.
- Step 4: `15000 ms / 1000 + 1 s = 16 s` failover vs `300 s` cold rebuild.
- Step 6: `128 + 128 × 0.75 = 128 + 96 = 224 GiB > 192 GiB` host RAM.
- Step 7: `250,000,000 × 4 B / 1024^3 = 0.931 GiB`; `128 + 0.931 ≈ 129 GiB` (~550 B avg per entry in 128 GiB).
- Step 8: `8 × 128 = 1,024 GiB (1 TiB)`; `8 × $2,400 = $19,200/mo`; `160 + 864 = 1,024 GiB`.
- Step 9: `160 + 32 = 192 GiB` (`24 GiB × 8`, `-81.25%` RAM); `16 × $300 = $4,800/mo` (`-75%` cost).

## Edits in this review

- **Legend / Steps 9–11:** Changed NVMe tier I/O packet kind from `http` (`sq`, teal — identical in legend to `repl`) to `batch` (`big`, blue) so `replication / sync` and `NVMe tier I/O` are visually distinct.
- **#2 callout:** `losing a cold single-node cache` → `losing the cache and restarting cold`.
- **#3 body:** Removed duplicate `to a standby replica` phrase across consecutive sentences.
- **#4–#6 metrics/text:** Removed `Sentinel` from the `cluster-node-timeout` sentence (`Sentinel or cluster quorum` → `Cluster quorum`), since Sentinel uses `down-after-milliseconds` rather than `cluster-node-timeout`. Changed unexplained Step 4–5 `p99Ms: 0.6` (which flashed `READ P99` red on the recovery step) to `0.5` and updated Steps 4 and 6 `changes`.
- **#5 body:** Removed duplicate `<span class="term">split-brain</span>` on sentence 1 so `<span class="term">split-brain</span>` appears once in the sentence defining it.
- **#7 body:** Marked `~60%` sync bandwidth reduction as workload-dependent (`~60% on compressible payloads`).
- **#9 body:** Clarified Memcached `extstore` keeps keys, headers, and small items in RAM while spilling cold values past `ext_item_size` (`512` bytes default).
- **#10–#11 body/metrics:** Replaced inaccurate `NVMe is 10–30× slower than DRAM` (raw NVMe vs DRAM is ~500–1,000×; networked hit ratio here is ~3.6×) with microsecond flash + queuing explanation and marked `~1.8 ms` illustrative. Corrected `ext_max_frag` phrasing (`When free flash pages drop low, Memcached compacts pages less full than ext_max_frag`). Added explicit `tone: 'good'` on `forkRam: 192` and `costMonth: 4800` in Steps 10–11 so `MONTHLY COST` stays green when navigating non-sequentially.
- **Quiz:** Balanced option character lengths (`Q2` ratio `1.40 → 1.13`, `Q3` `1.51 → 1.16`), replaced `Cold misses` with `Reads for cold items` in `Q4` `why`, and aligned `Q4` `why` with `ext_compact_under`/`ext_max_frag` behavior.

## Learnability & open doubts

- Body word counts: 46–89 words across all 11 steps; max sentence length: 23 words; 4 quiz questions with balanced lengths and answers across indices `1, 0, 3, 2`.
- **Open doubts:**
  - `forkless snapshot` is wrapped in `<span class="term">` in both `modern-cache-engines` (#5) and this lesson (#7); `glossary.js` keeps the first occurrence (`modern-cache-engines`), while #7 keeps the inline term highlight where the mechanism is explained in detail.
  - The `NVMe flash` node sits outside `8 shards` as an aggregate tier diagram representing local NVMe across the 16 hosts rather than shared storage.
