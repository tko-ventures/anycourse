# caching/llm-kv-prefix-caching: writer's notes

11 steps (`level: 'intermediate'`, `minutes: 11`): AI Shopping Assistant prepends a 4,000-token system + catalog tool prefix before each 60-token shopper turn (`180 ms` TTFT, `2 GiB` HBM) → 24 concurrent shoppers force `96,000` redundant prefix tokens (`96%` compute, `1,450 ms` TTFT) → **prefill** computes Key & Value (`KV`) tensors once across prompt tokens while **decode** attends to stored `KV cache` tensors step by step → contiguous per-request `max_seq_len` buffers waste `62.5%` of GPU HBM (`64 GiB` reserved for `24 GiB` live KV) via **internal fragmentation** and **external fragmentation** → **PagedAttention** (vLLM, Kwon et al. SOSP 2023) splits KV caches into 16-token blocks via **block tables** (`64 → 24 GiB`, `<4%` waste) → **RadixAttention** (SGLang, Zheng et al. NeurIPS 2024) indexes KV blocks in a compressed **radix tree** (`Prefix Tree`) so concurrent shoppers and multi-turn threads share the `4,000`-token root (`96%` hit, `55 ms` TTFT, `6 GiB` HBM) → **leaf-first LRU eviction** with reference counts frees cold leaf branches as multi-turn history grows (`36 GiB`) while keeping the active root pinned (`94%` hit) → naive round-robin routing across `GPU Engine 1` + `GPU Engine 2` drops prefix hit rate (`94% → 48%`) → **prefix-aware load balancing** (`LLM Router` + shadow `Prefix Tree` + queue-depth guard) restores `95%` hits (`62 ms` TTFT) → exact-prefix trap: inserting a dynamic timestamp or unsorted tool JSON at token 10 breaks all `3,990` trailing tokens (`95% → 0%` hit, `1,380 ms` TTFT) → recap (`next` callout to `Distributed KV Pools, LMCache & Disaggregated Serving`, static-first ordering restored in `settledScene`).

World: `Shoppers` (`users`, orange), `AI Assistant` (`zap`, blue), `LLM Router` (`split`, blue, Steps 8–11), `GPU Engine 1` & `GPU Engine 2` (`zone` + `KV Engine` `broker` + `HBM KV` `log`, violet), `Contiguous Slab` (Step 4, red) / `Block Table` (Step 5, teal) / `Prefix Tree` (`layers`, teal), and `info` panel. Uses custom `kv` packet kind alongside `query`, `ack`, `meta`, and `fail`.

## Facts and how they were checked

- **PagedAttention (vLLM, Kwon et al., SOSP 2023):** Verified via primary paper summary (`search_web`) that contiguous KV pre-allocation suffers 60%–80% memory waste from internal reservation (`max_seq_len`) and external gaps, and that vLLM defaults to **16 tokens per block** mapped through a logical-to-physical block table, keeping internal fragmentation under 4%.
- **RadixAttention & SGLang Router (Zheng et al., NeurIPS 2024 / LMSYS):** Verified via paper summary and SGLang router docs (`search_web`) that RadixAttention stores KV blocks in a compressed radix tree, uses **leaf-first LRU eviction** with reference counts so active internal/root nodes stay pinned while unused leaf edges evict first, and uses `sgl-router` cache-aware routing (approximate shadow radix tree + queue-depth balance threshold) or leading-token prefix hashing.
- **Ground-truth names (`npm run facts -- caching`):** `0` unknown names (`600` verified mentions across `caching`; LLM terms do not conflict with Valkey/Redis/Memcached/HTTP ground truth).

## Numbers (`node -e` verified)

Traffic counts (`1 → 24 → 48` shoppers), TTFT latencies (`180 → 1,450 → 55 → 65 → 490 → 62 → 1,380 ms`), prefill loads, and HBM sizes (`80 GiB` GPU, `256 KiB/token`) are explicitly marked illustrative:

- **Illustrative KV size per token:** `64 layers * 8 KV heads * 128 dim * 2 (K&V) * 2 B = 262,144 B = 256 KiB/tok`.
- **Step 2 redundant compute:** `24 * 4000 = 96,000` redundant prefix tokens; `4000 / 4060 = 98.5%` repeated compute.
- **Step 4 contiguous fragmentation:** `4096 * 256 KiB / 1024 = 1024 MiB = 1 GiB` live per turn (`24 * 1 = 24 GiB`); `10240 * 256 KiB / 1024 = 2560 MiB = 2.5 GiB` reserved per slot (`24 * 2.5 = 60 GiB`, `+ 4 GiB` external gaps = `64 GiB`); `(64 - 24) / 64 = 62.5%` wasted.
- **Step 5 PagedAttention blocks:** `Math.ceil(4060 / 16) = 254` blocks (`4000 / 16 = 250` prefix blocks; `4` empty tail slots = `0.10%` tail waste on 4,060 tokens).

## Checks & visual inspection

- `npm run validate -- caching/llm-kv-prefix-caching`: `0 errors · 0 warnings`.
- `npm run content -- caching/llm-kv-prefix-caching --all`: `0 likely mistakes (!) · 0 to review (·)` (no `checks.ignore` needed).
- `npm run facts -- caching`: `600 mentions of known names · 0 names not in caching/facts/caching-2026.json`.
- Inspected all 11 desktop PNGs (`1440×900`) plus phone PNGs (`390×844` on Steps 6, 9, and 10):
  - Removed `'marker'` cell state on Steps 3, 6, and 7 so `S0`, `S1` stay labelled `S0`, `S1` instead of `C`, `C`.
  - Widened the `AI Assistant` → `GPU Engine 1` gap in Mode A (`x = 236` vs zone left `x = 405`) so `toGpu1` labels (`4k tok`, `2.5 GiB`, `root hit`) sit cleanly outside the zone border.
  - Removed the `tags` pill under `AI Assistant` on Step 10 so vertical `toRouter` (`ts@10!`) flows unobstructed.
  - Trimmed step bodies/callouts (~50–74 words on Steps 1–10) so callouts fit inside the right sidebar without clipping.
  - Deleted all `shots/caching--llm-kv-prefix-caching--*.png` screenshots afterwards.
