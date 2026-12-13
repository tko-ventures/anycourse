# Review: `caching/design-ai-assistant-stack`

Reviewed against `docs/REVIEW.md`, `docs/GROUND-TRUTH.md`, `docs/AUTHORING.md`, `notes/caching/plan.md`, `notes/caching/lab.md`, `notes/caching/design-ai-assistant-stack.md`, `content/caching/facts/caching-2026.json`, `content/caching/subject.js`, Module 07 lessons/reviews, `engine/digest.js`, and primary documentation (`redis.io`, `lmcache.ai`, Mooncake `arxiv.org`).

## 1. Facts & Arithmetic Verified

- **AI Stack Components & Ground Truth:**
  - **Static-first prompts & RadixAttention:** Exact prefix matching starts at token 0; placing immutable rules, canonically sorted tool schemas, and retrieved docs ahead of dynamic timestamps/IDs prevents prefix divergence and matches `llm-kv-prefix-caching.js` and `agentic-rag-caching.js`.
  - **Redis 8 `VADD`/`VSIM` & `FT.HYBRID`:** Verified in `content/caching/facts/caching-2026.json` (`Redis 8.12.2 only`) and Redis 8 docs (`FT.HYBRID` top-level `FILTER` constrains both lexical and vector legs; `VADD`/`VSIM ... FILTER` constrains Vector Sets by `tenant`, `sku`, and `ver` with cosine ≥ 0.92).
  - **Valkey L2 & live DB bypass:** Deterministic `(model_id, normalize(text))` embed keys, `(query_hash, index_ver)` RAG chunk keys, and static spec tool caching match `agentic-rag-caching.js`; mutable `check_stock` and `checkout` bypass straight to `Stock & Checkout DB`.
  - **LMCache & Mooncake:** Verified `LMCACHE_CHUNK_SIZE=256` token offloading to CPU DRAM (`local_cpu`) and NVMe (`local_disk`), and Mooncake prefill/decode disaggregation over GPUDirect RDMA `Transfer Engine` with `~1k`-token recompute threshold (`lmcache.ai`, Mooncake FAST 2025).
  - **CDC & resilience:** Postgres WAL CDC `ver` bumping + targeted `DEL` purges and `25 ms` fail-open timeouts align with `cdc-invalidation.js` and `failure-modes-resilience.js`.
- **Recomputed Arithmetic (`node -e`, all workload values labelled illustrative):**
  - Step 1: `700 + 900 = 1,600 ms` TTFT (`+ 400 ms` decode = `2.0 s`), `18 USD / 1k`, `1,200 / 60 = 20/min`.
  - Step 2: `900 + 2,900 = 3,800 ms` TTFT (`+ 400 ms` = `4.2 s`), `10,000 / 60 = 167/min`, `18 USD / 1k`.
  - Step 3: `900 + 800 = 1,700 ms` TTFT, `12 USD / 1k`, `72%` KV hit.
  - Step 4 (fixed `5 ms` Intent & Policy gate inline ahead of `Vector Cache` on 100% of turns, matching `semantic-caching.js`): `45%` hits @ `20 ms` (`5 + 10 + 5`), `40%` misses @ `1,720 ms` (`20 + 1,700`), `15%` bypasses @ `1,705 ms` (`5 + 1,700`) → `0.45×20 + 0.40×1,720 + 0.15×1,705 = 952.75 → 953 ms` Avg TTFT; `0.55 × 12 = 6.6 USD / 1k`.
  - Step 5: `80%` Valkey L2 hit cuts `750 ms` cacheable lookups to `150 ms` (`+ 150 ms` live DB = `300 ms` pre-LLM; `1,100 ms` LLM-path) → `0.45×20 + 0.40×1,120 + 0.15×1,105 = 622.75 → 623 ms` Avg TTFT, `5.8 USD / 1k`.
  - Step 6: `300 + 1,520 = 1,820 ms` LLM-path → `0.45×20 + 0.40×1,840 + 0.15×1,825 = 1,018.75 → 1,019 ms`, `9.2 USD / 1k`, `34%` KV hit.
  - Step 7: `300 + 480 = 780 ms` LLM-path → `0.45×20 + 0.40×800 + 0.15×785 = 446.75 → 447 ms`, `4.8 USD / 1k`, `88%` KV hit.
  - Step 8: `300 + 300 = 600 ms` LLM-path → `0.45×20 + 0.40×620 + 0.15×605 = 347.75 → 348 ms`, `4.4 USD / 1k`, `84%` KV hit.
  - Step 9: `347.75 + 0.05×30,000 = 1,847.75 → 1,848 ms` Avg TTFT (`348 + 1,500 = 1,848 ms`), `28 /1k` stale risk.
  - Steps 10–11: `348 ms` Avg TTFT, `4.4 USD / 1k`, `84%` KV hit, `0 /1k` stale risk.
- **Cross-lesson pointer:** Recap `next` callout points to `When Not to Cache`, matching Lesson 30 in `content/caching/subject.js`.

## 2. Fixes Made (`content/caching/lessons/design-ai-assistant-stack.js`)

- **#4–#11 (Intent gate arithmetic consistency):** Added the `5 ms` `Intent & Policy` latency to the `85%` FAQ branch (`15 → 20 ms` hit, `1,715 → 1,720 ms` miss) rather than only the `15%` bypass (`1,705 ms`), updating `body`, `changes`, `metrics`, panels, and `settledScene` across Steps 4–11 (`949 → 953`, `619 → 623`, `1,015 → 1,019`, `443 → 447`, `344 → 348`, `1,844 → 1,848 ms`; Step 9 `assistant` sub `1.84 s → 1.85 s`).
- **#8–#11 (Diagram routing & metric chip tones):**
  - Re-routed `prefillToKv` (`spill`) from `Prefill GPUs`'s left side (`fromShift: 22`) to its bottom edge (`fromSide: 'b', fromShift: -42, toSide: 't', mid: 0.45, labelAt: 0.55`) so it no longer crosses `valkeyToPrefill` (`static-first`).
  - Normalized `settledScene` weighted flow paths to `0.45 + 0.44 + 0.11 = 1.00` with `req → liveDb` as a separate flow (matching Step 8; previously summed to `1.11`).
  - Set `kvHit: { v: 84, tone: 'none' }` on Steps 9–11 so jumping from Step 7 (`88%`) to Step 10 (`84%`) does not flash `KV prefix hit` red on a `solution` step.
  - Aligned `liveDb` link label in Steps 5–11 from `'live stock/cart'` to `'live stock/checkout'`.
- **#1–#3, #6–#8 (Learnability & terms):**
  - #1: Expanded `Retrieval-Augmented Generation (RAG)` and `time-to-first-token (TTFT)`.
  - #2: Fixed `'diverges before token 12'` → `'diverges at token 12'`.
  - #3: Added concise definition inside `<span class="term">RadixAttention</span>` (`a prefix radix tree of cached KV blocks`); updated prompt mark `'static 72%'` → `'prefix 72%'`.
  - #6: Expanded `high-bandwidth memory (HBM)` on first use and replaced undefined `decode TPOT` in the Step 6 panel with `decode streams`.
  - #7: Combined `LMCache` and `KV offloading` into one self-contained defining sentence (`22` words).
  - #8: Expanded `GPUDirect RDMA` and `time-per-output-token (TPOT)`.
- **Quiz (`Q1`–`Q4`):** Balanced all option lengths (`Q1`: `[77, 73, 76, 78]`; `Q2`: `[84, 87, 88, 84]`; `Q3`: `[77, 78, 75, 77]`; `Q4`: `[85, 87, 86, 86]`, eliminating the pattern where every correct option was longest) and replaced weak distractors in `Q2`–`Q4` with realistic mistakes (`0.99` cosine without filters, `60 s` blind TTL on `check_stock`/`checkout`, `SCAN`/30 s timeout distractors), updating `why` explanations accordingly.

## 3. Checks & Screenshots

- `npm run validate -- caching/design-ai-assistant-stack` → `11 steps · 0 errors · 0 warnings`
- `npm run content -- caching/design-ai-assistant-stack --all` → `0 likely mistakes (!) · 0 to review (·)`
- `npm run facts -- caching` → `848 mentions of known names · 0 names not in caching/facts/caching-2026.json`
- Visual inspection of desktop (`1440×900`, Steps 1–11 + re-shot Steps 3–11 after edits) and mobile (`390×844`, Steps 7 and 10): confirmed clean `spill` separation from `static-first`, neutral `KV prefix hit` chip on Step 10, crisp `live stock/checkout` label, and zero node/tag collisions. Deleted all temporary `shots/caching--design-ai-assistant-stack--*.png` files afterwards.

## 4. Open Doubts

- None. All traffic rates, latencies, costs, and hit percentages are explicitly marked illustrative for a 70B-class GQA assistant.
