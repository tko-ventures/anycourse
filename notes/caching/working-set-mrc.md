# caching/working-set-mrc: writer's notes

Module 02, Lesson 3 of 3 (`level: 'intermediate'`, 10 steps, `minutes: 10`).

Cast (from shared world in `notes/caching/plan.md`):
- `Shoppers` (`users`, `orange`, `1,000 req/s` illustrative) on the left.
- `Product page` (`service`, `blue`, `app server`) center-left.
- `Cache` (`zone`, `teal`) top-right containing `entries` (`log`, `slots: 6`).
- `NVMe tier` (`disk`, `teal`, `extstore · cold tail`) center-right in Step 8.
- `Database` (`db`, `violet`, `10,000 SKUs`, `400 q/s` safe ceiling) middle-right.
- `Profiler` (`chart`, `blue`, `SHARDS · ghost · HLL`) bottom-left (added Step 4).
- Diagnostic / MRC `panel` bottom-right.

Arc:
1. `setup` (`Healthy`): `1,600`-item active working set (`92%` cyclic) + `8,000`-item tail (`8%`) fits in `1,900` LRU items → `90.4%` hit (`96 q/s` DB).
2. `problem` (`Cache cliff`): Working set grows to `2,000` items; `1,900` cache is `5%` (`100` items) short → LRU hits drop to `0.2%` (`998 q/s` DB overload).
3. `insight` (`Thrashing`): Explains why cyclic reuse evicts item `#0` `100` reads before reuse (`thrashing`).
4. `technique` (`MRC sampling`): Introduces `Profiler` plotting an online **Miss Ratio Curve** via **SHARDS** (`0.1%` spatial sampling), **ghost lists**, and **HyperLogLog** counters.
5. `solution` (`At the cliff`): Stepping to `Cap = 2,000` crosses the cliff (`LRU 83.4%` / `166 q/s`, `S3-FIFO 75.9%` rising to `81.8%` at `2,100`), though tail churn leaves zero margin.
6. `solution` (`Size the knee`): Stepping to `Cap = 2,500` (`+25%` headroom) hits past the **knee** (`LRU 90.7%`, `S3-FIFO 89.2%`, `93 q/s` DB).
7. `tradeoff` (`Plateau`): Expanding `2,500 → 4,000` (`+60%`) gains only `+1.4%` hits (`90.7% → 92.1%`, `-14 q/s` DB) on the diminishing-returns **plateau**.
8. `technique` (`Tier the tail`): Return DRAM to `2,500` knee; leave light `93 q/s` tail at DB or spill cold/large items via **NVMe tiering** (`extstore` / Garnet Tsavorite, `ext_item_size` default `512` B) with size-aware admission.
9. `insight` (`Shift`): Seasonal surge shifts working set to `2,600` items (`Cap = 2,500` would cliff to `0.2%`); continuous MRC tracking scales DRAM to `3,000` items (`87.6%` LRU / `88.1%` S3-FIFO, `124 q/s`).
10. `recap` (`Recap`): 6 concise takeaways + `next` callout to **Consistent Hashing**.

## Facts and Numbers Checked

- **Ground truth (`content/caching/facts/caching-2026.json`):**
  - `hll-sparse-max-bytes` default `3000` verified (Valkey `9.2.2` & Redis `8.12.2`).
  - `maxmemory` verified (`valkey-redis-config`).
  - `ext_item_size` default `512` verified (Memcached `1.6.46`).
- **Measured MRC & cache cliff simulation (`node content/caching/lab/run-experiments.mjs --sim-only`, `120,000` trace, `92%` cyclic + `8%` `8,000`-item tail, seed `7777`):**
  - `WS = 2,000`: `Cap=1500` → `LRU 0.1%` (`99.9%` miss); `Cap=1900` → `LRU 0.2%` (`99.8%` miss); `Cap=2000` → `LRU 83.4%` (`16.6%` miss, `S3-FIFO 75.9%`); `Cap=2100` → `LRU 83.4%` (`S3-FIFO 81.8%`); `Cap=2500` → `LRU 90.7%` (`9.3%` miss, `S3-FIFO 89.2%`); `Cap=4000` → `LRU 92.1%` (`7.9%` miss).
  - Recomputed same RNG/workload for `WS = 1,600` (`Cap=1900` → `LRU 90.4%`, `9.6%` miss, `96 q/s` at `1,000 req/s`) and `WS = 2,600` (`Cap=2500` → `LRU 0.2%`; `Cap=3000` → `LRU 87.6%`, `S3-FIFO 88.1%`, `124 q/s`; `Cap=4000` → `LRU 91.1%`).
- **Recomputed arithmetic (`node -e`):**
  - At `1,000 req/s`: `9.6% → 96 q/s`, `99.8% → 998 q/s`, `16.6% → 166 q/s`, `9.3% → 93 q/s`, `7.9% → 79 q/s`, `12.4% → 124 q/s`.
  - Deltas: `2,500 → 4,000` is `+60%` capacity and `+1.4%` (`92.1 - 90.7`) hit rate (`93 - 79 = 14 q/s` saved vs `998 - 93 = 905 q/s` from `1,900 → 2,500`).
  - `summary`: `107` chars (`≤ 110`); `short` labels: `5–13` chars (`≤ 13`); step bodies: `45–72` words; quiz answers `[1, 3, 0, 2]` with balanced option lengths (`70–80` chars).

## Checks & Visual Inspection

- `npm run validate -- caching/working-set-mrc` → `10 steps · 0 errors · 0 warnings`.
- `npm run content -- caching/working-set-mrc --all` → `0 likely mistakes (!) · 0 to review (·)`.
- `checks.ignore`: `['continuity@step 3']` (deliberate: Step 3 shifts `entries` from `ABCDEF` to `BCDEFG` to visualize cyclic tail eviction `A` → `G`).
- `npm run facts -- caching` → `174 mentions of known names · 0 names not in caching/facts/caching-2026.json`.
- Inspected all 10 desktop screenshots (`npm run shot -- caching/working-set-mrc all`) and mobile (`5 --size 390x844`) via `read_file`; tightened Steps 4, 5, 8, and 10 prose/bullets so every callout and all 6 recap takeaways fit cleanly above navigation buttons without clipping, and marked Step 9/10 healthy metrics `tone: 'good'` so scaling up from `90.7%` to `87.6%` under a larger working set does not flash red. Deleted all `shots/caching--working-set-mrc--*.png` files.

## Doubts

- Traffic rate (`1,000 req/s`) and database safe ceiling (`400 q/s`) are explicitly labeled illustrative so the exact `120k`-trace simulated miss percentages map cleanly to integer DB QPS (`1,000 × miss%`).
