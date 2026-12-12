# Review: caching/working-set-mrc

Reviewer: independent review agent (2026-12-12).

## Facts & Numbers Checked

- **Simulation outputs (`node content/caching/lab/run-experiments.mjs --sim-only` & `node -e` with `makeRng(7777)`, `120,000` trace, `92%` cyclic + `8%` `8,000`-item tail):**
  - `WS = 1,600`: `Cap=1900` → `LRU 90.3575%` (`90.4%`, `9.6%` miss, `96 q/s` DB).
  - `WS = 2,000` (verified in `run-experiments.mjs`): `Cap=1500` → `LRU 0.1%` (`99.9%` miss); `Cap=1900` → `LRU 0.2%` (`99.8%` miss, `998 q/s`); `Cap=2000` → `LRU 83.4%` (`16.6%` miss, `166 q/s`), `S3-FIFO 75.9%`; `Cap=2100` → `LRU 83.4%`, `S3-FIFO 81.8%`; `Cap=2500` → `LRU 90.7%` (`9.3%` miss, `93 q/s`), `S3-FIFO 89.2%`; `Cap=4000` → `LRU 92.1%` (`7.9%` miss, `79 q/s`).
  - `WS = 2,600`: `Cap=2500` → `LRU 0.2025%` (`0.2%`, `998 q/s`); `Cap=3000` → `LRU 87.6392%` (`87.6%`, `12.4%` miss, `124 q/s`), `S3-FIFO 88.1%`; `Cap=4000` → `LRU 91.1150%` (`91.1%`).
- **Ground truth (`content/caching/facts/caching-2026.json`) & primary docs:**
  - `hll-sparse-max-bytes` default `3000` verified (Valkey `9.2.2` & Redis `8.12.2`); dense HyperLogLog uses `16,384 × 6 bits = 12,288 B` (`~12 KiB`).
  - `maxmemory` verified (`valkey-redis-config`, default `0`); `maxmemory` evaluates `used_memory` (including key/dict metadata) while fragmentation (`used_memory_rss`) and buffers sit outside it.
  - `ext_item_size` default `512` verified (`memcached-setting`, Memcached `1.6.46`); cold items `≥ 512 B` are eligible for `extstore` while smaller items and key metadata remain in DRAM.
  - SHARDS (Waldspurger et al., FAST ’15) hashes keys and tracks reuse distances on a `0.1%` slice across the live key stream; Garnet uses `Tsavorite` for DRAM + NVMe SSD tiering.
- **Arithmetic recomputed (`node -e`):**
  - `1,000 × miss%` DB load (`96`, `998`, `166`, `93`, `79`, `124 q/s`), DB load ratios (`0.24`, `0.415`→`0.42`, `0.2325`→`0.23`, `0.1975`→`0.2`, `0.31`), `2,000 - 1,900 = 100` (`5%`), `2,000 × 1.25 = 2,500`, `2,500 → 4,000 = +60%`, `92.1 - 90.7 = +1.4%`, `93 - 79 = 14 q/s` (`14 / 93 = 15.1%` of remaining misses), `998 - 93 = 905 q/s`, cyclic eviction offset `2001 - 1901 = 100` items.
- **Next pointer:** `Consistent Hashing` matches `content/caching/subject.js` verbatim (`consistent-hashing`, Lesson 8).

## Errors & Learnability Fixes Applied

- **Diagram (`toProfiler` & `legend` & `toNvme`):** Added `labelAt: 0.28` on `toProfiler` so the yellow `meta` diamond no longer covered the `sample` label (`sa♦le`) in Steps 4–10. Added `['http', 'NVMe read']` to `legend` (Step 8 uses `kind: 'http'`) and changed `toNvme` label `'spill cold'` → `'tail read'` to match the `req → toNvme` `GET` bounce flow.
- **#step 2, #step 3, #step 4 (`entries` visual accuracy & callout):** Changed Step 2 `entries` cells `'0-5': 'gone'` → `'0-5': 'dim'` and Step 3–4 slot `0` `'gone'` → `'dim'` so a full thrashing cache no longer renders as empty dashed slots. Replaced `One <code>hit</code> counter` in Step 3 callout with `A single hit-rate counter`.
- **#step 4 (`ghost lists`, `HyperLogLog`, `changes`):** Split `<span class="term">ghost lists</span>` and `<span class="term">HyperLogLog</span>` into separate self-defining glossary sentences while fitting the 2-paragraph layout so Step 4's callout is not clipped at the bottom. Fixed `changes[0]` `'+ Profiler sampling misses'` → `'+ Profiler sampling 0.1% of key stream'` (SHARDS must sample all lookups in the hash slice, not only misses).
- **#step 6 (`knee` glossary sentence & `maxmemory` callout):** Moved the definition of `<span class="term">knee</span>` into its term sentence for `#/caching/glossary`. Corrected the `maxmemory` callout to distinguish per-key metadata budgeted inside `maxmemory` from host RAM headroom for fragmentation and buffers.
- **#step 8 (`NVMe tiering` glossary sentence & `ext_item_size` callout):** Made the `<span class="term">NVMe tiering</span>` sentence self-defining, and tightened `ext_item_size` callout to `cold items ≥ 512 B spill to NVMe while smaller items and key metadata stay in DRAM`.
- **#step 10 & Quiz Q3:** Clarified recap takeaway 4 (`in tiny metadata memory` instead of `in megabytes` to align with Step 4 `kilobytes`), and expanded Q3 `why` to note `14 of 93 q/s saved, only 15% of remaining misses` to refute the `"nearly half"` distractor directly.

## Verification

- `npm run validate -- caching/working-set-mrc` → `10 steps · 0 errors · 0 warnings`.
- `npm run content -- caching/working-set-mrc --all` → `0 likely mistakes (!) · 0 to review (·)` (keeps deliberate `checks.ignore: ['continuity@step 3']` for `ABCDEF` → `BCDEFG` cyclic churn).
- `npm run facts -- caching` → `174 mentions of known names · 0 names not in caching/facts/caching-2026.json`.
- Inspected all 10 desktop screenshots initially, re-captured and inspected `2,3,4,5,6,8,9,10` (`1440x900`) plus `5` and `8` (`--size 390x844`) after final edits; fixed Step 4 callout clipping and verified clean layout. Deleted all `shots/caching--working-set-mrc--*.png` files.

## Open Doubts

- As noted by the writer, `1,000 req/s` and `400 q/s` DB limit are illustrative and explicitly labeled so; in Steps 2–9 `WHAT CHANGED` scrolls inside the right card on `1440x900` desktop height (engine's standard card overflow behavior).
