# caching/in-process-l1-l2: review

Reviewer: independent review against `docs/REVIEW.md`, `docs/GROUND-TRUTH.md`, `docs/AUTHORING.md`, `content/caching/facts/caching-2026.json`, `notes/caching/lab.md`, and `content/caching/subject.js`.

## Checks after final edit

- `npm run validate -- caching/in-process-l1-l2`: 10 steps · 0 errors · 0 warnings
- `npm run content -- caching/in-process-l1-l2 --all`: 1 lesson · 0 likely mistakes (!) · 0 to review (·) (no `checks.ignore` needed)
- `npm run facts -- caching`: 305 mentions of known names · 0 names not in `caching/facts/caching-2026.json`
- Screenshots inspected (`read_file`) and deleted from `shots/`: desktop (`1–10` before edits; `1, 2, 3, 8, 9, 10` after edits) and phone (`6 --size 390x844` before and after edits). Zero overlaps, clean link routing, and clean node bounds on the 800×500 canvas.

## Facts & primary APIs verified

- **Caffeine (`ben-manes/caffeine`):** Uses **W-TinyLFU** (Window LRU + TinyLFU Count-Min Sketch admission + Segmented LRU), `maximumSize(long)` for entry-count bounds, `expireAfterWrite(Duration)` for write-based TTL, and `LoadingCache` for single-flight coalescing on miss.
- **Otter (`maypok86/otter`):** Go in-memory cache; v1 used S3-FIFO and v2 replaced S3-FIFO with adaptive **W-TinyLFU**.
- **Moka (`moka-rs/moka`):** Rust concurrent cache whose default policy (`EvictionPolicy::tiny_lfu`) combines **TinyLFU** admission (Count-Min Sketch) with LRU eviction (not W-TinyLFU), bounded by `max_capacity(u64)` and coalescing via `get_with`.
- **.NET 9 `HybridCache` (`Microsoft.Extensions.Caching.Hybrid`):**
  - `GetOrCreateAsync` checks L1 (`IMemoryCache`-style local storage), falls back to L2 (`IDistributedCache`), executes the factory only on double misses, and provides built-in per-process single-flight stampede protection.
  - `HybridCacheEntryOptions` separates `Expiration` (overall/L2 distributed TTL) from `LocalCacheExpiration` (per-node L1 TTL, capped by remaining `Expiration`).
  - Uses buffer pooling (`ArrayPool<byte>` / `IBufferDistributedCache`) during L2 serialization and supports `[ImmutableObject(true)]` on `sealed` classes to reuse local object instances without per-read re-deserialization.
- **Off-heap vs Go `[]byte` slabs (`allegro/bigcache`, `coocood/freecache`):**
  - True **off-heap storage** allocates outside the GC-managed heap (e.g., JVM direct `ByteBuffer` / Chronicle Map).
  - Go's `BigCache` (`map[uint64]uint32` + `[]byte` blocks) and `FreeCache` (custom slot index + `[]byte` ring buffer) allocate **on the Go heap** using pointer-free types/slices so Go's GC marks them `noscan` and skips scanning entries.
- **Step 10 `next` callout:** Exact match to `content/caching/subject.js`: `RESP3 Client-Side Caching (CLIENT TRACKING & BCAST)`.

## Arithmetic recomputed (`node -e`)

- **Step 1:** `40,000 × (1 - 0.98) = 800 q/s` to DB; `39,200` L2 hits/s × `4 KB = 156.8 MB/s` (`40,000 × 4 KB = 160 MB/s` including 2% miss fills, ~160 MB/s).
- **Step 2:** `4 × 40,000 = 160,000 req/s` (`4,000 req/s` per server); `2%` DB miss = `3,200 q/s`; `160,000 × 4 KB = 640 MB/s` (~627.2 MB/s hits + 12.8 MB/s fills).
- **Step 3 / 4:** `160,000 × (1 - 0.80) = 32,000 req/s` (`32 k/s`, `-80%`) to L2; DB misses stay `3,200 q/s` (`3.2 k/s`).
- **Step 6:** `500 / 5 = 100` refreshes/s per server; `40 × 100 = 4,000/s` (`+4 k/s`); `32 + 4 = 36 k/s`; `60,000 → 5,000 ms` drift.
- **Step 8:** `2,000,000 × ~2 KB ≈ 4 GB` live heap; `160,000 × (1 - 0.95) = 8,000 req/s` (`8 k/s`) to L2.
- **Step 9 / 10:** `2,000 × 4 KB = 8,000 KB` (`~8 MB`); `160,000 × (1 - 0.85) = 24,000 req/s` (`24 k/s`, `-85%` vs `160 k/s`).

## Edits in this review

- **Cast (`db` node):** Changed `sub` from `'10,000 SKUs'` to `'SKUs & variants'` (and shifted `x: 728 → 722` to stay inside the 800 px canvas) so Step 8's `2,000,000 product-variant objects` does not contradict the database label.
- **#1–#2 body & panel:** Softened exact `160 MB/s` / `640 MB/s` wording to `nearly 160 MB/s` / `nears 640 MB/s` / `~640 MB/s` (accounting for 98% L2 hit rate vs 2% fills) and explicitly introduced `3,200 q/s` DB misses in #2 so #4's `3.2k/s` panel entry is grounded.
- **#3 title, body, callout & zones (critical):** Fixed inaccurate grouping that implied Rust `Moka` uses `W-TinyLFU` (`Put a small W-TinyLFU L1 cache...` / `W-TinyLFU · 500`). Separated **Caffeine** / **Otter** (`W-TinyLFU`) from **Moka** (`TinyLFU` admission), updated zone subtitles to `'L1 · 500 keys'`, and refined #10 recap bullet 2 to match.
- **#6 body:** Replaced pseudo-Java `expireAfterWrite(5s)` with `expireAfterWrite` set to `5 s`.
- **#8 body:** Updated `2,000,000 product objects` to `2,000,000 product-variant objects` and defined `stop-the-world GC pause` accurately without overclaiming that every scan phase freezes threads in modern collectors.
- **#9 body, `settledScene`, #10 recap & Q4 `why` (critical):** Fixed inaccurate grouping of Go's on-heap pointer-free `[]byte` slabs (`BigCache` / `FreeCache`) and `.NET HybridCache` buffer pooling under `<span class="term">off-heap storage</span>`. Defined `off-heap storage` as native memory outside the GC heap (e.g., JVM direct buffers) and separated pointer-free Go `[]byte` slabs, `.NET HybridCache` serialization buffer pooling, and GC-free Rust `Moka`. Updated `settledScene` labels from `2k slab · 0 GC` / `(~8 MB buffer)` to `2k head · 8 MB` / `(~8 MB)`.

## Learnability & open doubts

- Body word counts: 63–90 words across all 10 steps; max sentence length: 25 words; 4 quiz questions with balanced option lengths (`1.06–1.39`) and answers across indices `1, 2, 0, 3`.
- **Open doubts:** None.
