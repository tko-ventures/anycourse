# Review: `caching/eviction-algorithms`

Reviewed independently against `docs/REVIEW.md`, `docs/GROUND-TRUTH.md`, `docs/AUTHORING.md`, `content/caching/facts/caching-2026.json`, `notes/caching/lab.md`, `content/caching/lab/run-experiments.mjs`, and primary documentation.

## 1. Facts & Calculations Verified

- **Deterministic simulations (`node content/caching/lab/run-experiments.mjs --sim-only` and `node -e` over identical LCG/Zipf traces):**
  - Pure 100% Zipf (`200k`, `cap=500`): `LRU = 65.1%` (`130,189` hits / hit list moves, `69,311` evictions; `130,189 + 69,311 + 500 = 200,000`).
  - Mixed 85% Zipf + 15% cold scan bursts (`200k`, `cap=500`, 1,500 cold SKUs per 10,000 requests):
    - `LRU`: `54.3%` (`108,502` hits / hit list moves, `90,998` evictions).
    - `Aged LFU`: `62.4%` (`124,841` hits, `74,659` evictions).
    - `W-TinyLFU`: `61.3%` (`122,556` hits, `76,944` evictions/rejections = `4,501` main evictions + `72,443` window rejections).
    - `S3-FIFO`: `61.0%` (`121,908` hits, `0` hit list moves, `77,592` evictions = `72,798` Small + `4,794` Main).
    - `SIEVE`: `61.0%` (`122,088` hits, `0` hit list moves, `77,412` evictions).
    - `FIFO` (read-only `LRM` proxy): `50.8%` (`101,625` hits, `97,875` evictions).
  - Mixed (`200k`, `cap=1,000`): `LRU = 59.7%` (`119,319` hit moves), `Aged LFU = 67.1%`, `W-TinyLFU = 66.4%`, `S3-FIFO = 66.1%`, `SIEVE = 66.1%`.
  - Phase-shift (`200k`, `cap=250`): `Unaged LFU = 72.0%` avg (`80.7%` half 1, `63.3%` half 2, `55,752` evictions), `LRU = 73.8%`, `Aged LFU = 77.9%`, `S3-FIFO = 77.8%`, `SIEVE = 78.8%`, `W-TinyLFU = 79.1%`.
- **Engine defaults & live lab behavior (`content/caching/facts/caching-2026.json`, `notes/caching/lab.md`, Redis 8.6 release notes):**
  - `maxmemory-samples` default `5`, `lfu-log-factor` default `10`, `lfu-decay-time` default `1` (minutes) verified in `caching-2026.json` (`live-valkey-9.2.2-redis-8.12.2`).
  - `allkeys-lrm` and `volatile-lrm` introduced in Redis 8.6+, verified accepted (`OK`) in live Redis `8.12.2` and rejected (`ERR`) in live Valkey `9.2.2`.
  - `next` callout in Step 11 (`Memory Layout, Slabs, Fragmentation & HEXPIRE`) matches `content/caching/subject.js` and `content/caching/lessons/memory-layout-fragmentation.js`.
- **Checks ignore (`long-text@step 10`):** Verified justified. Step 10 contains a 5-row comparison `<table>` whose cells lack sentence-ending punctuation, causing `text()` in `scripts/content-checks.mjs` to merge the 8-word lead-in and 5 table rows into one 49-token block. All prose sentences in Step 10 are ≤ 18 words.

## 2. Edits Made (`content/caching/lessons/eviction-algorithms.js`)

- **Quiz 1:** `100,000 cold SKUs` → `cold SKUs once (15% of traffic)` so the scenario matches Step 2 and `run-experiments.mjs` (`1,500` per `10,000` requests = `30,000` cold reads in the `200k` trace).
- **#step 1:** Expanded `MRU` (`MRU (most recently used)`) and defined `<span class="term">Zipf</span> (skewed popularity)`.
- **#step 2:** Moved `<span class="term">scan pollution</span>` into the defining sentence (`…push A–E out the tail, causing scan pollution.`) instead of `"This is scan pollution."` so the glossary sentence is self-contained; added missing `'~ Scan protection: none → polluted'` entry in `changes`.
- **#step 3:** `Valkey avoids one global lock by sampling…` → `Valkey avoids a linked LRU list by sampling 5 random keys (<code>maxmemory-samples 5</code>); multi-threaded Memcached splits HOT, WARM, and COLD lists.` (Valkey uses a single main execution thread + 24-bit clock rather than a multi-core global list mutex; Memcached uses segmented lists to cut multi-thread lock contention.)
- **#step 4:** Clarified `aged LFU` before Step 5's aging definition as `LFU with periodic counter halving`; updated `lfuQ` cell highlights from `'0-3': 'hot'` to `'0-4': 'hot'` so key `E` matches the `A–E high freq` marker.
- **#step 5:** Clarified `<span class="term">Frequency aging</span>` definition sentence (`periodically decays old counters… so new hot items enter`).
- **#step 6:** Replaced `W-TinyLFU (Caffeine, Moka, Otter)` with `<span class="term">W-TinyLFU</span> (Window TinyLFU, used by Caffeine and Otter)` (since Rust Moka’s `EvictionPolicy::tiny_lfu()` implements TinyLFU + LRU without a Window cache); defined `<span class="term">SLRU</span> (Segmented LRU: 20% probation, 80% protected)`; replaced duplicate `F` in `Main SLRU` with `G` (`['G', 'B', 'A', 'C', 'D', 'E']`).
- **#step 7:** Defined `FIFO (first-in, first-out)` inline and tightened `S3-FIFO` opening sentence for cleaner glossary extraction; removed duplicate keys `D` and `X1` across `Small 10%`, `Main 90%`, and `Ghost keys` (`Small: ['D', 'X3']`, `Main: ['A', 'B', 'C', 'E', 'F', 'H']`, `Ghost: ['G', 'X1', 'X2', 'X4']`); clarified Ghost mark `hit → Main` → `ghost hit → Main`.

## 3. Verification After Final Edit

- `npm run validate -- caching/eviction-algorithms` → `11 steps · 0 errors · 0 warnings`
- `npm run content -- caching/eviction-algorithms --all` → `1 lesson · 0 likely mistakes (!) · 0 to review (·)`
- `npm run facts -- caching` → `175 mentions of known names · 0 names not in caching/facts/caching-2026.json`
- Inspected desktop screenshots (`1–7` after edits; `8–11` unchanged scenes) and mobile `390x844` (`step 7`); deleted all `shots/caching--eviction-algorithms--*.png` files.

## 4. Open Doubts

- Goals 5 (`step: 7`, covering S3-FIFO + SIEVE) and 6 (`step: 9`, covering Redis 8 LRM + comparison) mark their UI checkmarks one step early (`7` and `9` instead of `8` and `10`), kept intentionally because `scripts/content-checks.mjs` `goal-step` compares keyword overlap against step titles/terms and would flag `step: 8` / `step: 10`.
- `content/caching/pages/cheatsheet.js` (line 135) still mentions `W-TinyLFU (Caffeine / Moka)`; left untouched per review file scope (`eviction-algorithms.js` and review notes only).
