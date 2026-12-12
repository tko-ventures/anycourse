# Review: `caching/modern-cache-engines`

Reviewed independently against `docs/REVIEW.md`, `docs/GROUND-TRUTH.md`, `docs/AUTHORING.md`, `content/caching/facts/caching-2026.json`, `notes/caching/lab.md`, live Docker containers (`valkey/valkey:9` `9.2.2`, `redis:8` `8.12.2`, `memcached:1.6-alpine` `1.6.46`), and primary documentation.

## 1. Factual Verification & Fixes

### Live Container & Primary-Doc Evidence
- **Valkey `9.2.2` (`valkey/valkey:9`):**
  - `CONFIG GET io-threads forkless-policy forkless-infrastructure-enabled hotkeys-sampling-percentage` → `1`, `require-fork`, `no`, `1` (matches `caching-2026.json`).
  - `valkey-server --io-threads 4` `/proc/$VPID/task/*/comm` → `valkey-server` main thread + `io_thd_1`, `io_thd_2`, `io_thd_3` (`1 + 3 I/O` verified).
  - `COMMAND INFO PHSET PHPATHSCAN HOTKEYS "ACL|SETROLE" "CLUSTER|MIGRATESLOTS" DELEX` + `ACL HELP` + `HOTKEYS HELP` → all present (`HOTKEYS` has `GET`/`RESET`; `PHSET` since `9.2.0`); `CONFIG SET maxmemory-policy allkeys-lrm` → `ERR`.
  - 130-member sorted set (`> zset-max-listpack-entries 128`) `OBJECT ENCODING` → `btree` (B+Tree `fbtree` verified). BSD-3-Clause verified via Valkey docs.
- **Redis `8.12.2` (`redis:8`):**
  - `MODULE LIST` → `search` (`81201`), `timeseries` (`81200`), `bf` (`81200`), `vectorset` (`1`), `ReJSON` (`81200`).
  - `CONFIG GET io-threads` → `1`; `redis-server --io-threads 4` `/proc/1/task/*/comm` → `redis-server` main + `io_thd_1`..`io_thd_3` (`1 + 3 I/O`).
  - `COMMAND INFO VADD VSIM FT.HYBRID BF.ADD HOTKEYS` + `HOTKEYS HELP` → all present (`HOTKEYS` has `START`/`STOP`/`GET`/`RESET`).
  - `CONFIG SET maxmemory-policy allkeys-lrm` and `volatile-lrm` → `OK`.
  - `ACL HELP` and `CLUSTER HELP` (with `--cluster-enabled yes`) confirm Redis 8 lacks Valkey's `ACL SETROLE`, `CLUSTER MIGRATESLOTS`, and `PHSET`. Tri-license `AGPLv3 / RSALv2 / SSPLv1` verified via Redis 8 docs.
- **Memcached `1.6.46` (`memcached:1.6-alpine`):**
  - `stats settings` and `memcached -h` → `num_threads 4`, `ext_item_size 512`, `proxy_enabled no` (`--enable-proxy` build flag), `meta` protocol (`mg`/`ms`/`md`), `extstore`. BSD-3-Clause verified in `memcached/memcached` `LICENSE`.
- **Dragonfly & Microsoft Garnet (primary docs):**
  - Dragonfly used `BSL 1.1` through `v2.0` (Sept 2026) and switched to `DSAL` (Dragonfly Source-Available License, free up to 100 vCPUs in production) starting `v2.1` (Nov 2026), with shared-nothing per-core threads, Dash tables, fibers, and forkless snapshots.
  - Microsoft Garnet (`MIT`) runs on `.NET` / `Tsavorite` with lock-free epoch-based protection and RAM + SSD tiering; it lacks native Redis C/module (`.so`) parity, though it includes preview DiskANN Vector Sets (`--enable-vector-set-preview`) and `.NET` modules (`GarnetJSON`).

### Factual Edits Made
- **Step 4 (`Licenses`):** `splitting 2026 into five engines` → `and spawned Valkey, leaving five engines to weigh` (Memcached, Dragonfly, and Garnet did not split from Redis 7.2); diagram badge `fork triggered` → `BSD-3 frozen` to avoid colliding with Step 5's `fork()` OS syscall terminology.
- **Step 7 (`MC 1.6`):** `from ext_item_size 512 bytes` → `items >512 B (ext_item_size)` (matches `memcached -h`: "store items larger than this").
- **Step 8 (`Dragonfly`), Step 10 (`Compare`), Step 11 (`Recap`), Quiz Q2 & Q4:** `BSL 1.1` → `BSL 1.1 / DSAL` (with `BSL 1.1 through v2.0; DSAL from v2.1, free up to 100 vCPUs` in Step 8 body and `BSL/DSAL` in Step 10's compact table). Note: `content/caching/pages/cheatsheet.js` still prints `Dragonfly (BSL 1.1)` and was left untouched per review scope.
- **Step 9 (`Garnet`):** `Redis Stack module parity` / `lacks Redis Search / JSON / Vector Sets` → `native Redis module parity` / `# lacks native Redis module parity` (because Garnet offers preview Vector Sets and C# extensions, just not Redis `.so` modules).
- **Steps 10–11 (`settledScene`):** Removed the `pipe` link and `meta` packet flow between `Cluster parity` (`Valkey 9 · Redis 8`) and `Multi-core node` (`MC · Dragonfly · Garnet`), because those are two parallel engine categories rather than a dataflow pipeline.
- **Goals 4 & 5:** Updated milestone steps `5 → 6` (Valkey 9.2.2 vs Redis 8.12.2 completes after Redis 8 in Step 6) and `8 → 9` (Memcached 1.6, Dragonfly, and Garnet completes after Garnet in Step 9).
- **Next callout (Step 11):** Verified exact match to `content/caching/subject.js`: `Replication, Failover, Forkless Sync & NVMe Tiering`.

## 2. Learnability, Arithmetic & Quiz Edits

- **Glossary-ready `<span class="term">` definitions (`engine/digest.js`):**
  - Step 5 (`forkless snapshots`): Added `(background-thread saves avoiding fork() copy-on-write spikes; ...)` inside the tagged sentence so the glossary definition is self-contained.
  - Step 8 (`shared-nothing architecture`): Merged the explanation (`each of 64 threads owns a key slice inside cache-friendly Dash tables`) into the tagged sentence.
- **Sentence & viewport fit:**
  - Step 4: Tightened callout so both `WHAT CHANGED` lines render cleanly above `Back`/`Next` on 1280×800.
  - Step 7: Split the 31-word second sentence into two sentences (23 and 11 words) and trimmed so all four `WHAT CHANGED` lines fit above `Back`/`Next`.
  - Step 8: Tightened Step 8 sentences to 21 and 24 words (`≤ 25` words, resolving `long-text@step 8`) and keeping all four `WHAT CHANGED` lines unclipped.
  - Step 10: Compacted `Dragonfly` (`BSL/DSAL`) and `Garnet` (`Tsavorite · .NET, RAM + SSD`) table cells so all five comparison rows stay unclipped above `Back`/`Next`.
- **Arithmetic & metrics (`node -e`):** Recomputed core splits (`1 + 63 = 64`, `1 + 3 + 60 = 64`, `4 / 64`, `64 / 64`), throughput/latency transitions (`80 → 100 → 130 → 180 k ops/s`, `0.4 → 14 → 6.5 → 0.4 ms`), step body lengths (`29–90` words; all prose sentences `8–25` words), and quiz option lengths (`Q1: [74,79,80,77]`, `Q2: [67,62,62,67]`, `Q3: [72,71,73,74]`, `Q4: [64,63,70,64]`; answer indices `[1, 0, 3, 2]`).
- **Quiz Q3:** Tightened Option 3 (`81 → 74` chars) to balance option lengths (`1.04×`).

## 3. Checks & Deliberate Ignores

- `checks: { ignore: ['long-text@step 10', 'goal-step@goal 5'] }`:
  - `long-text@step 10`: Justified by the 5-row HTML comparison `<table>` whose cells lack trailing periods.
  - `goal-step@goal 5`: Goal 5 (`How Memcached 1.6, Dragonfly, and Garnet scale across cores in one process`) spans Steps 7–9 and genuinely completes at Step 9 (Garnet), whereas the keyword-overlap heuristic favored Step 7 (`Memcached 1.6`).
- `npm run validate -- caching/modern-cache-engines` → `11 steps · 0 errors · 0 warnings`.
- `npm run content -- caching/modern-cache-engines --all` → `0 likely mistakes (!) · 0 to review (·)`.
- `npm run facts -- caching` → `269 mentions of known names · 0 names not in caching/facts/caching-2026.json`.
- Inspected desktop PNGs for all 11 steps (`1–11`, re-shooting `4,5,7,8,9,10,11` after edits) plus mobile (`390x844`) PNGs for Steps `6`, `8`, and `10`, and deleted all `shots/caching--modern-cache-engines--*.png` files afterwards.

## 4. Open Doubts

- Rewritten `io-threads` in Redis 8 improves I/O-bound pipelined throughput over older Redis releases, though gains depend heavily on payload size and command mix; keeping the illustrative single-shard command-execution ceiling at `130 k ops/s` in Step 6 remains a clean pedagogical simplification.
- `content/caching/pages/cheatsheet.js` still labels Dragonfly `BSL 1.1` only (outside this lesson-only review scope).
