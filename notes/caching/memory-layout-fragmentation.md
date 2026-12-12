# Notes: `caching/memory-layout-fragmentation`

Module 02, Lesson 2 of 3 (`level: 'intermediate'`, 10 steps, `minutes: 10`).

## Cast & Arc

- **Cast (shared world):** `Product page` (`service`, `blue`), `Admin` (`gear`, `amber`), `Cache` (`zone`, `teal`) showing string keys, Memcached slab classes (`class 1`, `class 3`), `jemalloc` 4 KiB pages (`pageA`, `pageB`), and packed `listpack` / `hashtable` hashes (`prod:bucket:1`), plus diagnostic `panel` below.
- **Arc:** `Tiny keys` (`setup`, 2M flags fit inside 1 GiB) → `6× overhead` (`problem`, 10M keys = 191 MiB payload burn 1,237 MiB RSS) → `Slab calcine` (`problem`, Memcached 1.6.46 Class 1 trapped pages vs starving Class 3) → `jemalloc frag` (`problem`, 40% deletes leave `used_memory_rss / used_memory` at `1.8×`) → `Defrag & move` (`solution`, `activedefrag` + `slab_automove`) → `Hash packing` (`solution`, 100k `listpack` hashes × 100 fields drop RSS to 329 MiB) → `Whole-key TTL` (`problem`, classic `EXPIRE` drops all fields in a hash) → `HEXPIRE` (`solution`, per-field TTLs on `stock` while `price` stays `-1`, +5 MiB) → `Listpack cap` (`tradeoff`, > 512 fields or > 64 B value triggers permanent `hashtable` fallback) → `Recap` (`next` callout to `Working Set Sizing, Cache Cliffs & Miss Ratio Curves`).

## Verified Facts & Live Measurements

- **Ground truth (`content/caching/facts/caching-2026.json` & `notes/caching/lab.md`):**
  - **Memcached `1.6.46`:** `growth_factor: 1.25`, `chunk_size: 48`, `item_size_max: 1048576` (1 MiB pages), `slab_reassign: yes`, `slab_automove: 1`, `maxbytes: 67108864` (64 MiB with `-m 64`). First 3 slab classes verified via `memcached -vv`: Class 1 = `96 B` (`10,922` slots/page), Class 2 = `120 B` (`8,738`), Class 3 = `152 B` (`6,898`).
  - **Valkey `9.2.2` / Redis `8.12.2`:** `mem_allocator: jemalloc-5.3.0`, `activedefrag: no`, `active-defrag-ignore-bytes: 104857600` (100 MiB), `active-defrag-threshold-lower: 10`, `hash-max-listpack-entries: 512`, `hash-max-listpack-value: 64`.
  - **Live `HEXPIRE` / `HTTL` verified in `notes/caching/lab.md`:** `HEXPIRE lab:ac:prod:A 60 FIELDS 1 stock` → `1`; `HTTL lab:ac:prod:A FIELDS 2 price stock` → `-1` / `60`.
- **Ephemeral Docker measurements (`valkey/valkey:9`, `redis:8`):**
  - `100,000` string keys (`16 B` key + `20 B` value + `60 s` TTL): **Redis `8.12.2`** used `12,235,920 B` (`122.36 B/key`, `6.12×` payload); **Valkey `9.2.2`** used `9,153,040 B` (`91.53 B/key`, `4.58×` payload).
  - Fragmentation (`60,000` × `800 B` keys, delete 80%): **Valkey `9.2.2`** `used_memory: 12.12 MiB`, `used_memory_rss: 69.50 MiB`, `mem_fragmentation_ratio: 5.75` (`allocator_active: 63.57 MiB` → `19.27 MiB` after `CONFIG SET active-defrag-ignore-bytes 1mb activedefrag yes`).
  - Packed hashes (`1,000` × `100` fields × `20 B`): **Valkey `9.2.2`** `3,195,056 B` (`listpack`), `3,245,784 B` after `HEXPIRE` (`+50.7 B/hash`); **Redis `8.12.2`** `3,142,928 B` (`listpack`), `3,193,512 B` after `HEXPIRE` (`listpackex`).
  - Threshold cliff (`500` vs `513` fields): **Redis `8.12.2`** `200 × 500` (`listpack`, `3,363,280 B`, `14,534 B/hash`) vs `195 × 513` (`hashtable`, `5,265,488 B`, `+56.6%` dataset RAM, `32,386 B/hash` = `2.23×`); **Valkey `9.2.2`** `3,359,920 B` → `5,000,144 B`. Verified `HDEL` of a `65 B` field leaves `OBJECT ENCODING` as `hashtable` (`4,664 B` vs `3,096 B` `listpack`).

## Recomputed Arithmetic (`node -e`)

- `2,000,000 × 20 B / 1,048,576 = 38.15 MiB` (`38 MiB`); `10,000,000 × 20 B / 1,048,576 = 190.73 MiB` (`191 MiB`); `6,000,000 × 20 B / 1,048,576 = 114.44 MiB` (`114 MiB`).
- Redis 8 string scaling: `2M × 122.36 B = 233.38 MiB` (`× 1.05 = 245 MiB` RSS); `10M × 122.36 B = 1,166.92 MiB` (`× 1.06 = 1,237 MiB` RSS). Valkey 9: `10M × 91.53 B = 872.90 MiB`.
- Step 3 Memcached slab calcination: `4M × 96 B + 1.2M × 152 B = 540.2 MiB` live slots inside `1,024 MiB` (`1,024 / 540.2 = 1.90×`); payload `4M × 20 B + 1.2M × 100 B = 190.7 MiB` (`191 MiB`).
- Step 4–5 jemalloc fragmentation & defrag: `1,152 / 640 = 1.80×`; `704 / 640 = 1.10×`.
- Step 6, 8, 9 hash scaling (`100×` the 1,000-hash / 200-hash measurements): `100k × 100` `listpack` = `304.7 MiB` (`× 1.08 = 329 MiB`); + `HEXPIRE` = `309.5 MiB` (`× 1.08 = 334 MiB`); `19.5k × 513` Redis `hashtable` = `502.2 MiB` (`× 1.08 = 542 MiB`).

## Checks & Visual Inspection

- `npm run validate -- caching/memory-layout-fragmentation` → `10 steps · 0 errors · 0 warnings`.
- `npm run content -- caching/memory-layout-fragmentation --all` → `0 likely mistakes (!) · 0 to review (·)`.
- `npm run facts -- caching` → `174 mentions of known names · 0 names not in caching/facts/caching-2026.json`.
- Inspected all 10 desktop (`1280×800`) screenshots and Step 6 mobile (`390×844`) screenshot via `read_file` and removed all PNGs from `shots/`. After the first inspection pass, tightened prose in Steps 2, 8, 9, and 10 so takeaways and callouts read without crowding above navigation controls, and updated Step 5 `pageA` empty slots to `gone` dashed cells instead of placeholder keys.
