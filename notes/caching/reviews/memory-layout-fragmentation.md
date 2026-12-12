# Review: `caching/memory-layout-fragmentation`

Independent review of `content/caching/lessons/memory-layout-fragmentation.js` against `docs/REVIEW.md`, `docs/GROUND-TRUTH.md`, `docs/AUTHORING.md`, `content/caching/facts/caching-2026.json`, `notes/caching/lab.md`, `notes/caching/memory-layout-fragmentation.md`, and ephemeral local Docker runs (`valkey/valkey:9` `9.2.2`, `redis:8` `8.12.2`, `redis:7.4`, `memcached:1.6-alpine` `1.6.46`).

## 1. Factual & Arithmetic Fixes

- **Step 1 (`Tiny keys`):** `"Measured Redis 8 memory is 233 MiB (245 MiB resident RAM)"` → clarified that `233 MiB` (`245 MiB` resident RAM, or RSS) is scaled from the `122 B/key` Redis 8 measurement (callout updated to explain 16 B key / 20 B value measurement scaled to 2M–10M keys; live `redis:8` 100k-key check gave `110.9 B/key` post-rehash vs `122.36 B/key` in author notes during active dict growth).
- **Step 2 (`6× overhead`):** `"Each key’s memory overhead (...) totals 122 B"` → fixed to `"Each 20 B flag takes 122 B total in Redis 8, including ~86 B of memory overhead (dict slot, robj header, TTL entry, and padding)"`, because `122 B` includes the 16 B key and 20 B value (`2M × 122.36 B = 233.4 MiB`, `10M × 122.36 B = 1,166.9 MiB`, `122.36 / 20 = 6.12×`). Replaced `"hashtable slots"` in callout with `"hash-table slots"` to avoid confusion with Redis's Step 9 `hashtable` hash encoding.
- **Step 3 (`Slab calcine`):** Panel line `"! class 3 holds 540 MiB live / 1,024"` falsely attributed combined Class 1 + Class 3 live slots (`540 MiB`) to Class 3 alone, and the author notes assumed `100 B` payloads in Class 3 (`152 B` slots). Live `memcached:1.6-alpine` (`1.6.46`) tests showed a 16 B key + 100 B value lands in Class 4 (`192 B`), while 60–75 B values land in Class 3 (`152 B`). Updated scenario to `2.8M` 20 B flags in Class 1 (`96 B`) + `2.4M` 60 B JSON tags (~`132 B` total item) in Class 3 (`152 B`): `5.2M` keys, `(2.8M × 20 + 2.4M × 60) / 1,048,576 = 190.73 MiB` (`191 MiB`), `(2.8M × 96 + 2.4M × 152) / 1,048,576 = 604.25 MiB` live slots inside `1,024 MiB` (`1,024 / 604.25 = 1.695 ≈ 1.7×`). Updated Step 3 `fragRatio` `1.9 → 1.7` and Step 4 `changes`.
- **Step 5 (`Defrag & move`):** Title `"Compact live objects with activedefrag and slab_automove"` → `"Reclaim stranded pages with activedefrag and slab_automove"` (since `slab_automove` reassigns 1 MiB pages rather than compacting live objects inside pages).
- **Step 6 (`Hash packing`), Step 10 (`Recap`), Checklist Panel & Quiz Q1:** `"Under 512 fields"` → `"Up to 512 fields"` / `"within 512 fields"` / `"pack ≤ 512"` to match `hash-max-listpack-entries` (`512` stays `listpack`, `513` converts). Clarified Step 6 panel `122 B used` and `32 B used` vs RSS totals.
- **Step 8 (`HEXPIRE`):** Clarified that `+5 MiB` across 100k hashes (`329 → 334 MiB`) applies to adding per-field TTLs on `stock` (~17–51 B/hash for few fields); live tests on `valkey/valkey:9` and `redis:8` showed 50 expiring fields per 100-field hash add `+512–624 B` per hash (`MEMORY USAGE`).
- **Step 9 (`Listpack cap`):**
  - Panel `"500 → 513 fields: 14.5 → 32.4 KiB"` → `"14.2 → 31.6 KiB"` (author divided `14,534 B` and `32,386 B` by `1,000` instead of `1,024`: `14,534 / 1,024 = 14.19 KiB`, `32,386 / 1,024 = 31.63 KiB`).
  - Body `"jumps from 334 to 542 MiB (+57% dataset bytes)"` → `"Across 19.5k 513-field hashes, Redis 8 RSS jumps from 334 to 542 MiB (+62%; +57% past 500 fields)"` (`542 / 334 = +62.3%`, whereas `5,265,488 / 3,363,280 = +56.6%` compares 500 vs 513 fields). Updated layout box subtitle (`+62% RSS`) and tag (`stays hashtable`), and callout (`until deleted or rebuilt` instead of `forever`).

## 2. Learnability & Quiz Edits

- Defined `RSS` (resident set size) on first appearance in Step 1 (`resident RAM, or RSS`) and aligned `robj` in Step 2 body (`robj header`) with the diagram box.
- Removed first-person `"our live Valkey 9 container"` in Step 4 callout (`Measured in Valkey 9.2.2...`).
- Split sentences in Steps 1 and 5 so every sentence stays ≤ 25 words (`0` review warnings from `npm run content -- --all`).
- Updated Step 9 and Step 10 `changes` to accurately reflect `90 B` diagram write and restored `HEXPIRE`.
- Updated Quiz Q1 option 1 (`within 512 fields and 64 B values`) and Quiz Q4 `why` (`HDEL cannot shrink back` rather than `permanently`).

## 3. Empirical Checks & Experiments

- **Ground truth verified against `caching-2026.json`:** `growth_factor: 1.25`, `item_size_max: 1048576`, `slab_reassign: yes`, `slab_automove: 1`, `mem_allocator: jemalloc-5.3.0`, `activedefrag: no`, `active-defrag-ignore-bytes: 104857600`, `active-defrag-threshold-lower: 10`, `hash-max-listpack-entries: 512`, `hash-max-listpack-value: 64`.
- **Memcached `1.6.46` (`memcached:1.6-alpine`):** Verified via `memcached -vv` (`Class 1: 96 B × 10922`, `Class 2: 120 B × 8738`, `Class 3: 152 B × 6898`, `Class 4: 192 B × 5461`) and live `ms` writes with 16 B keys: `20 B` val → Class 1 (`96 B`), `40 B` val → Class 2 (`120 B`), `60–75 B` val → Class 3 (`152 B`), `80–100 B` val → Class 4 (`192 B`).
- **Valkey `9.2.2`, Redis `8.12.2`, Redis `7.4`:**
  - Verified `HEXPIRE`/`HTTL` on `redis:7.4` (`HEXPIRE` → `1`, `HTTL` → `-1 / 60`).
  - Verified 100k 16 B+20 B+EX60 strings: Valkey `9.2.2` `90.93 B/key`, Redis `8.12.2` `110.90 B/key` (settled).
  - Verified `60k × 800 B` keys + 80% `DEL` + `activedefrag yes` on Valkey `9.2.2`: `mem_fragmentation_ratio` `6.55` before → `5.02` (`allocator_active` `28.2 MB`) after 2 s defrag.
  - Verified `200×500` (`listpack`, Valkey `14,368 B`, Redis `14,038 B` `MEMORY USAGE`) vs `195×513` (`hashtable`, Valkey `24,992 B`, Redis `31,877 B`), and `HDEL` of 65 B value leaving `OBJECT ENCODING` as `hashtable`.

## 4. Verification Results

- `npm run validate -- caching/memory-layout-fragmentation`: `10 steps · 0 errors · 0 warnings`.
- `npm run content -- caching/memory-layout-fragmentation --all`: `0 likely mistakes (!) · 0 to review (·)`.
- `npm run facts -- caching`: `175 mentions of known names · 0 names not in caching/facts/caching-2026.json`.
- Inspected desktop screenshots (`1, 2, 3, 4, 5, 6, 8, 9, 10`) and mobile (`6 --size 390x844`) via `read_file`; deleted all `shots/caching--memory-layout-fragmentation--*.png`.

## 5. Open Doubts

- None. Notice that in `notes/caching/memory-layout-fragmentation.md` (not modified by this review), lines 26 and 28 retain the pre-review notes (`1.2M × 100 B` Class 3 assumption and `+56.6%` dataset scaling note); the lesson itself is internally consistent and empirically grounded.
