# Independent Review: `caching/observability-sizing-ops`

- **Lesson:** `Observability, Hot-Key Detection & Safe Warming` (`content/caching/lessons/observability-sizing-ops.js`, 10 steps, 4 quiz questions)
- **Reviewer:** Independent review against `docs/REVIEW.md`, `docs/GROUND-TRUTH.md`, `docs/AUTHORING.md`, `content/caching/facts/caching-2026.json`, `notes/caching/observability-sizing-ops.md`, and live ephemeral `valkey/valkey:9` (`9.2.2`) and `redis:8` (`8.12.2`) containers.

## 1. Empirical & Factual Checks

- **Valkey `9.2.2` (`valkey/valkey:9`, ephemeral container):**
  - `CONFIG GET "hotkeys-*"` → `hotkeys-sampling-percentage: 1`, `hotkeys-top-k: 0`, `hotkeys-window-seconds: 1` (matches `content/caching/facts/caching-2026.json`).
  - `COMMAND DOCS HOTKEYS` → `since: 9.2.0`; subcommands `GET`, `RESET`, `HELP` (`since: 9.2.0`).
  - `HOTKEYS HELP` confirms `GET` returns hottest keys of last completed window ordered by estimated QPS descending (`key`, `db`, `qps`), and `RESET` clears statistics. Verified live with `CONFIG SET hotkeys-top-k 5`, `CONFIG SET hotkeys-sampling-percentage 100`, 50 `GET prod:A` calls, `sleep 1.2` → `HOTKEYS GET` returned `key: prod:A`, `db: 0`, `qps: 46`.
- **Redis `8.12.2` (`redis:8`, ephemeral container):**
  - `COMMAND DOCS HOTKEYS` → `since: 8.6.0` (`START`, `STOP`, `GET`, `RESET`; `HELP` since `8.6.1`).
  - `HOTKEYS HELP` confirms `START <METRICS count [CPU] [NET]> [COUNT k] [DURATION duration] [SAMPLE ratio] [SLOTS count slot...]`, `STOP`, `GET`, `RESET`.
  - Verified live: `HOTKEYS START METRICS 2 CPU NET` → `OK`; after 20 `GET prod:A` calls, `HOTKEYS GET` returned `by-cpu-time-us` (`prod:A 63`) and `by-net-bytes` (`prod:A 677`); `HOTKEYS STOP` → `OK`.
- **Legacy `--hotkeys` under non-LFU eviction:**
  - Verified live in both `valkey-cli --hotkeys` and `redis-cli --hotkeys` after `SET prod:A 1` and `CONFIG SET maxmemory-policy allkeys-lru`: both ran `SCAN` and failed with `Error: ERR An LFU maxmemory policy is not selected, access frequency not tracked.`
- **`INFO stats`, `INFO memory`, `SCAN`, and `KEYS`:**
  - Verified against `caching-2026.json`, live `INFO stats`/`INFO memory` (`keyspace_hits`, `keyspace_misses`, `expired_keys`, `evicted_keys`, `mem_fragmentation_ratio` = `used_memory_rss / used_memory`, `activedefrag` default `no`), and `COMMAND DOCS SCAN KEYS` (`SCAN` `O(1)` per call / `O(N)` full iteration, `KEYS` `O(N)`).
  - Verified against Redis `SCAN` primary docs: `COUNT` (default 10) is a batch-work hint, whereas cursor iteration without a snapshot plus hash-table rehashing is why concurrent writes or resizing can duplicate or skip keys.

## 2. Recomputed Arithmetic, Text & Quiz Stats (`node -e`)

- **Traffic & hit-rate math:**
  - Steps 1–2: `15,800 × 0.99 + 1,000 × 0.15 = 15,642 + 150 = 15,792` hits; `15,792 / 16,800 = 94.00%` global hit rate. Misses: `158 + 850 = 1,008 q/s` (`load: 0.72` at 1,400 q/s capacity); `850 / 1,008 = 84.33%` (`84.3%`).
  - Step 3: `4.14 / 3.80 = 1.089` (`1.09`).
  - Step 5 & 9–10: `15,800 × 0.99 + 1,000 × 0.85 = 15,642 + 850 = 16,492` hits; `16,492 / 16,800 = 98.17%` (`98%`); misses = `158 + 150 = 308 q/s` (`308 / 1,400 = 0.22` load).
- **Text & quiz (`node -e`):**
  - `summary`: 109 chars (`≤ 110`); `short` labels: 5–12 chars (`≤ 13`); body word counts `[51, 72, 52, 47, 69, 82, 56, 64, 44, 79]`; max sentence lengths `19–24` words (`≤ 25`).
  - Quiz: 4 questions, answers `[0, 3, 1, 2]`, option lengths Q1 `[64, 66, 65, 64]` (1.03×), Q2 `[68, 64, 66, 69]` (1.08×), Q3 `[66, 66, 70, 66]` (1.06×), Q4 `[65, 68, 68, 68]` (1.05×).
  - Recap `next` callout matches `content/caching/subject.js` lesson 27 (`Cache Avalanches, Circuit Breakers & Origin Protection`).

## 3. Edits Made

- **Step #2 (`body` & `toDb` link):** Reworded sentence 3 (`"while those 850 checkout misses cause 84.3% of Database queries"`) so the subject of `84.3%` is explicit; relabeled `toDb` in Steps 2–4 `'850/s miss'` → `'850 api/s'` to match `Database` `850 api q/s` (distinguishing checkout API misses from `1,008 q/s` total misses).
- **Step #3 (`body`):** Clarified `mem_fragmentation_ratio` as `"physical RSS divided by allocated bytes (used_memory)"` (vs `allocator_allocated`, which feeds `allocator_frag_ratio`).
- **Step #4 (`body`):** Changed `"on a live shard"` → `"across the live shards"` so scanning `4 million keys` and stalling the whole `Valkey / Redis` zone match Step 1's `3 shards · 4M keys`.
- **Step #5 (`body`):** Fixed false causal wording (`"Note COUNT is only a hint, so concurrent writes..."` → `"COUNT is only a batch hint; live writes or rehashing can duplicate or skip keys."`).
- **Step #7 (`body`, `app`, `prodLog`):** Clarified `"L1"` → `"a 1 s L1 copy"`, expanded `app` tag `'L1: A (1 s) + CMS'` → `'L1: A (1 s) + sketch'`, and replaced `prodLog` `mark(1, 'prod:A', 'green')` (which sat on the boundary before `B`) with `badge: { text: 'A: 40/s', tone: 'green' }` mirroring Step 6 (`A: 95k/s`).
- **Steps #9–10 (`warmedScene`, takeaway #5):** Updated `warmedScene` `Database` sub to `'308 q/s'` and `toDb` to `'308/s miss'` to match Step 9 prose (`"while Database stays at 308 q/s"`). Tightened Step 10 takeaway #5 (`"Warm new clusters with shadow replay and hot-key prefill before shifting traffic."`) so it fits cleanly in two lines without clipping and avoids treating `~96%` as a universal threshold.
- **Quiz #2 & #3:** Changed Quiz #2 `why` `"RSS ratio"` → `"mem_fragmentation_ratio"`. Replaced Quiz #3 option 0 (`"It only scans Memcached slabs; run KEYS * during peak traffic instead"`) with a plausible distractor (`"It reads expired keys only; raise maxmemory-samples to 500 instead"`).

## 4. Verification Results (after final edit)

- `npm run validate -- caching/observability-sizing-ops`: **10 steps · 0 errors · 0 warnings**.
- `npm run content -- caching/observability-sizing-ops --all`: **1 lesson · 0 likely mistakes (!) · 0 to review (·)** (`checks.ignore` unused/empty).
- `npm run facts -- caching`: **744 mentions of known names · 0 names not in `caching/facts/caching-2026.json`**.
- Inspected desktop PNGs for all 10 steps (`1–10`, re-rendering `1–10` after edits and `10` after final takeaway line fix) plus mobile (`390x844`) Steps 6, 7, and 9 via `read_file`; caught and fixed Step 10 takeaway clipping. Deleted all `shots/caching--observability-sizing-ops--*.png` files afterward.

## 5. Open Doubts

- `Count-Min sketch` is tagged `<span class="term">` in Step 7 here as well as in `eviction-algorithms` Step 6 (`Count-Min Sketch`); `engine/pages/glossary.js` deduplicates by lowercase term and keeps the first lesson (`eviction-algorithms`), while keeping the tag in Step 7 helps readers entering Module 08 directly and satisfies `goal-step`.
- Illustrative scenario rates (`16,800 req/s`, `4,200 ms`, `85 ms`, `95,000 req/s`, `96%`) remain explicitly labeled illustrative in Step 1 (`INFO stats · cluster total (illustrative)`) and Step 2 (`Segmented hit rate (illustrative)`).
