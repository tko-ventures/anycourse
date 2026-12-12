# Review: `caching/llm-kv-prefix-caching`

**Status:** Approved with fixes applied (`content/caching/lessons/llm-kv-prefix-caching.js`).

## 1. Facts & Math Verification

Verified against primary papers/docs (`search_web`) and `node -e` arithmetic checks:
- **PagedAttention (Kwon et al., SOSP 2023):** Verified contiguous pre-allocation up to `max_seq_len` causes 60%–80% memory waste from internal and external fragmentation, vLLM defaults to `block_size = 16` tokens mapped via per-request block tables, and final-block internal waste stays under 4%.
- **RadixAttention (Zheng et al., NeurIPS 2024):** Verified compressed radix tree over KV sequences, leaf-first LRU eviction using reference counts (`ref_count > 0` pins active branches), and SGLang default `--page-size 1` (with larger paged block sizes like 16 configurable).
- **Cache-aware routing (`sgl-router`):** Verified `cache_aware` policy uses a per-worker approximate/shadow radix tree, prefix-match ratio threshold (`--cache-threshold 0.5`), periodic tree eviction (`--eviction-interval 60`), and queue-balance thresholds (`--balance-abs-threshold`, `--balance-rel-threshold`).
- **Arithmetic recomputed (`node -e`):**
  - `24 * 4000 = 96,000` redundant prefix tokens; `24 * 4060 = 97,440` (`97k tok`); `4000 / 4060 = 98.52%`.
  - `4096 * 256 KiB / 1024^2 = 1.0000 GiB`; `4060 * 256 KiB / 1024^2 = 0.9912 GiB`.
  - `10240 * 256 KiB / 1024^2 = 2.5000 GiB`; `24 * 2.5 = 60 GiB + 4 GiB gaps = 64 GiB`; `(64 - 24) / 64 = 62.50%` wasted.
  - `Math.ceil(4060 / 16) = 254` blocks (`254 * 16 = 4,064`, `4` tail empty); `4000 / 16 = 250` blocks (`250 * 16 * 256 KiB = 1000 MiB = 0.9766 GiB`).
  - Dual-GPU totals: Step 8 `40 + 36 = 76 GiB`; Step 9 & 11 `19 + 19 = 38 GiB`; Step 10 `48 + 48 = 96 GiB`.

## 2. Factual, Consistency & Visual Edits

- **#1 (`setup`):** `vramGb: 2` → `1` GiB across body, metric, `gpu1Zone`, and panel, plus `#2` `changes` (`2 → 24` → `1 → 24 GiB`), matching `~1 GiB` per 4k-token turn (`24 × ~1 GiB = 24 GiB` in `#2`–`#3`). Expanded `HBM` on first use (`high-bandwidth GPU memory (HBM)`).
- **#3 (`insight`):** Fixed misleading phrasing `24 turns share 24 GiB of identical prefix KV` → `24 unshared turns hold 24 GiB of near-identical prefix KV` (since sharing collapses copies rather than holding 24 GiB).
- **#6 (`solution`):** `indexes paged KV blocks` → `indexes KV cache entries` (plus plain definition `(a prefix tree keyed by token runs)`) so the lesson does not imply SGLang RadixAttention defaults to 16-token blocks (its default `--page-size` is `1`, while `250` 16-token blocks remains consistent with Step 5).
- **#7–#8, #10–#11 (`tradeoff` / `problem` / `recap`):** Reconciled HBM KV budget with Step 4's `64 GiB` KV ceiling (`#7`: `36` → `64 GiB`; `#8`: `52` → `76 GiB` [`40 + 36`]; `#10`: `74` → `96 GiB` [`48 + 48`]; `#11` `changes`: `74` → `96 GiB`).
- **#9 & #11 (`solution` / `recap`):** Replaced unexplained `R0, R1` cells on GPU 2 with `S0, S1` + `T2` branch (`Q1, T2, T4` in `#9`; `Q1, T2, TS` in `#11`), maintaining continuous log offsets from Step 8 and eliminating ambiguity.
- **Mode A geometry (`#1`–`#7`):** Aligned `shoppersA` and `assistantA` to `y = 108` matching `gpu1A` (`y = 108`) so `toGpu1A` is horizontal and labels (`4k tok`, `97k tok`, `prefill`, `2.5 GiB`, `paged`, `root hit`, `turns`) render above the line clear of packets instead of sitting inside the vertical elbow collision path.
- **#10 (`tradeoff`):** Removed `'0%'` label from `treeLookup` (`style: 'fail'`) because it collided with the red `✕` badge at `0.55`; `router` (`0% tree match`) and `routerTree` (`miss at tok 10`) already carry the state clearly.

## 3. Quiz & Learnability Edits

- **Quiz Q1:** `turns 2–24` → `shoppers 2–24` to match `24 concurrent shoppers` and `Each new shopper` in `why`.
- **Quiz Q3:** Replaced option 3 (`Only odd-numbered blocks in the shared root survive until all turns end`, implausible distractor) with `The shared root evicts as soon as the earliest shopper ends their session` (73 chars, testing reference-count intuition).
- **Quiz Q4:** Refined `why` (`diverges at the root` → `diverges there`, at token 10).
- **Next pointer:** Verified exact title match in `content/caching/subject.js` (`Distributed KV Pools, LMCache & Disaggregated Serving`, Lesson 22).

## 4. Verification Output

- `npm run validate -- caching/llm-kv-prefix-caching` → `1 lessons checked, 11 steps · 0 errors · 0 warnings`
- `npm run content -- caching/llm-kv-prefix-caching --all` → `1 lesson · 0 likely mistakes (!) · 0 to review (·)`
- `npm run facts -- caching` → `629 mentions of known names · 0 names not in caching/facts/caching-2026.json`
- Visual inspection of desktop (`1440×900`, Steps 1–11) and mobile (`390×844`, Steps 6 & 10): zero overlaps, clean horizontal labels above links, crisp fail marker on Step 10. All temporary `shots/caching--llm-kv-prefix-caching--*.png` files deleted.

## 5. Open Doubts

- None. All traffic, latency, and HBM figures are explicitly labelled illustrative (`80 GiB` GPU, `256 KiB/token`, 16 GiB model + 64 GiB KV headroom).
