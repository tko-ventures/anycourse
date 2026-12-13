# Review: `caching/distributed-kv-offloading`

Reviewed against `docs/REVIEW.md`, `docs/GROUND-TRUTH.md`, `docs/AUTHORING.md`, `notes/caching/plan.md`, `content/caching/subject.js`, `content/caching/facts/caching-2026.json`, `engine/digest.js`, LMCache documentation (`docs.lmcache.ai`, `github.com/LMCache/LMCache`), and Mooncake (Qin et al., USENIX FAST 2025, `arXiv:2407.00079`).

## 1. Facts & Arithmetic Verified

- **LMCache tiers & config names:** Verified `LMCACHE_CHUNK_SIZE` (`256` tokens default), rolling `blake3` prefix chunk hashing, `local_cpu` (CPU DRAM), `local_disk` (local NVMe SSD), and remote shared backends (Redis, Valkey, S3, Mooncake Store) against LMCache docs.
- **Mooncake architecture:** Verified Qin et al. (USENIX FAST 2025 Best Paper) prefill/decode disaggregation, Transfer Engine (GPUDirect RDMA with TCP fallback), Conductor KV-aware scheduling, hot-prefix replication across pool nodes, prediction-based early rejection under overload, and recompute-vs-transfer break-even trade-off.
- **Math recomputed (`node -e`):**
  - `2 × 80 × 8 × 128 × 1 B = 163,840 B = 160 KiB/token` (FP8 KV for illustrative 70B-class GQA).
  - `50` tokens = `7.8125 MiB` (`~7.8 MiB`); `1,024` tokens = `160 MiB`; `32k` (`32,768`) = `5 GiB`; `64k` (`65,536`) = `10 GiB`.
  - HBM: `80 − 50 = 30 GiB` free; morning `4 × 5 = 20 GiB`; afternoon `12 × 5 = 60 GiB` (max `6` prefixes in HBM).
  - Tier sums: `30 + 256 + 2,048 = 2,334 GiB` (`2.28 ≈ 2.3 TiB`; `256 / 5 = 51` prefixes in DRAM); `+ 8,192 = 10,526 GiB` (`10.28 ≈ 10.3 TiB`, pool tiers `10,496 GiB = 10.25 TiB`); disaggregated fabric `1 TiB + 8 TiB + 7 TiB = 16 TiB` (`16,384 GiB`).
  - Transfer times (illustrative): `50` tok (`7.8125 MiB`) at `1.25 GB/s` TCP = `6.55 ms` wire time (`~6.6 ms`) + `~11 ms` lookup/PCIe overhead ≈ `18 ms > 6 ms` recompute; `1,024` tok (`160 MiB`) at `25 GB/s` RDMA = `6.71 ms` (`~7 ms`) vs `~110 ms` compute; `32k` (`5 GiB`) at `50 GB/s` RDMA = `107.4 ms` (`~107 ms`) vs `~3 s`.
- **`next` callout:** Exact match to `Semantic Caching with Embeddings & Vector Search` in `content/caching/subject.js`.

## 2. Fixes Made

- **Steps 5–6 (`kvZone` binary TiB):** `'10.5 TiB tiered'` → `'10.3 TiB tiered'` (`10,526 GiB / 1,024 = 10.28 TiB`; `10.5` had divided by `1,000` instead of `1,024`).
- **Steps 7–10 (`l4Shared` sum):** `'6+ TiB Redis / S3'` → `'7 TiB Redis / S3'` so `1 TiB (DRAM) + 8 TiB (NVMe) + 7 TiB (Redis / S3) = 16 TiB` (`16,384 GiB`) matches `kvZone` and `kvPoolGb`.
- **Step 8 (TCP timing breakdown):** Clarified `'Over 1.25 GB/s TCP, fetching 50 tokens takes ~18 ms...'` → `'Over 1.25 GB/s TCP, ~6.6 ms wire time plus ~11 ms lookup and PCIe overhead totals ~18 ms, slower than ~6 ms GPU recomputation.'` so readers verifying `7.8 MiB / 1.25 GB/s` see why total latency is `~18 ms`.
- **Steps 1, 4, 7 (Glossary & learnability):**
  - Step 1: Added `(Key-Value attention)` inside the `<span class="term">KV cache</span>` sentence.
  - Step 4: Split first sentence into two crisp sentences (15 and 16 words) defining `<span class="term">LMCache</span>` and `<span class="term">KV offloading</span>` upfront.
  - Step 7: Combined `disaggregated serving`, `prefill nodes`, and `decode nodes` into one 21-word sentence because `engine/digest.js` splits on `. ` and previously extracted `"Mooncake (Qin et al., FAST 2025) introduces KV-centric disaggregated serving."` without its definition.
- **Steps 2, 3, 4 (`changes` vs scene diff):**
  - Step 2: `'~ HBM holds E–F while A–B are evicted every 2 min'` → `'~ HBM adds E–F while A–B evict every 2 min'` (since C and D remain active in HBM).
  - Step 3: Added `'and evicts C from HBM'` to reflect `cells: { '0-1': 'gone' }` → `{ '0-2': 'gone' }`.
  - Step 4: `'~ HBM recovers evicted A–C blocks via DRAM'` → `'~ HBM offloads A–C blocks to DRAM instead of dropping them'` (matches `cells: { '0-2': 'dim' }`).
- **Quiz (`Q1[3]`):** Tightened grammar and option length (`94 → 86` chars): `'The engine pauses all incoming requests until one shopper finishes reading before loading next'` → `'The engine pauses incoming requests until one shopper finishes before loading the next'`.

## 3. Checks & Screenshots

- `npm run validate -- caching/distributed-kv-offloading` → `10 steps · 0 errors · 0 warnings`.
- `npm run content -- caching/distributed-kv-offloading --all` → `0 likely mistakes (!) · 0 to review (·)` (0 `checks.ignore` needed).
- `npm run facts -- caching` → `628 mentions of known names · 0 names not in caching/facts/caching-2026.json`.
- Inspected all 10 desktop PNGs (`1440×900`, plus re-shot Steps 5–10 after edits) and mobile Step 6 (`390×844`): clean spacing, no clipped labels or node overlaps; deleted all `shots/caching--distributed-kv-offloading--*.png` files afterwards.

## 4. Open Doubts

- None. All illustrative hardware budgets and network speeds are explicitly marked `(illustrative)` in the text and panels.
