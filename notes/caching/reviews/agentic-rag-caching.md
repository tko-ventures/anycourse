# Review: `caching/agentic-rag-caching`

Reviewed against `docs/REVIEW.md`, `docs/GROUND-TRUTH.md`, `docs/AUTHORING.md`, `notes/caching/plan.md`, `notes/caching/lab.md`, `notes/caching/agentic-rag-caching.md`, `content/caching/subject.js`, `content/caching/facts/caching-2026.json`, `engine/digest.js`, and `engine/geometry.js`.

## 1. Facts & Arithmetic Verified

- **RAG & agent caching mechanics verified:**
  - Static-first prompt ordering places immutable system rules, canonically sorted tool schemas, and stable retrieved chunks from token 0 (`S0, TL, D1`) and moves dynamic timestamps, `turn_id`, and user queries to the tail (`TS, Q1`), preserving RadixAttention / LLM KV prefix matching across reasoning steps.
  - Deterministic embedding cache keys `(model_id, normalize(text))` collapse whitespace/casing differences without sharing incompatible vector spaces across models.
  - Retrieval result cache keys `(query_hash, index_version, filters)` store ordered top-k chunks, isolate region/category filters, and logically invalidate on index rebuilds without `KEYS *`.
  - Canonical tool-result cache keys `(tool_name, canonical_args, schema_version)` normalize argument key ordering and version tool payload schemas.
  - Mutability boundary keeps `get_cart`, `checkout`, and low-stock `check_stock` (`stock ≤ 5`) uncached on the live DB path while guarding ample-stock hints with a 5 s safety TTL + instant CDC `DEL` invalidation.
- **Stage latency sums & counts recomputed (`node -e`):**
  - Baseline (Step 1) & restored static-first (Step 3): `0.25 + 0.25 + 0.50 + 0.25 + 0.55 = 1.80 s` (`1.8 s`), `embedCalls = 120`, `toolHits = 0%`.
  - Token-12 prefix bust (Step 2): `0.25 + 0.25 + 0.50 + 0.25 + 2.95 = 4.20 s` (`4.2 s`).
  - Embedding cache @ 80% hit (Step 4): `120 × 0.20 = 24` calls/min; `0.05 + 0.25 + 0.50 + 0.25 + 0.55 = 1.60 s` (`1.6 s`).
  - Retrieval result cache @ 80% hit on 1/4 RAG+tool calls (Step 5): `0.05 + 0.05 + 0.50 + 0.25 + 0.55 = 1.40 s` (`1.4 s`), `toolHits = (1 × 80) / 4 = 20%`.
  - Canonical tool cache @ 80% hit on 2 static tools = 3/4 calls (Step 6): `0.05 + 0.05 + 0.10 + 0.25 + 0.55 = 1.00 s` (`1.0 s`), `toolHits = (3 × 80) / 4 = 60%`.
  - Unsafe 10-min cache on all tools @ 80% hit (Step 7): `0.05 + 0.05 + 0.10 + 0.05 + 0.55 = 0.80 s` (`0.8 s`), `toolHits = (4 × 80) / 4 = 80%`, `staleActions = 38/hr`.
  - Mutability split restoring live cart/stock (Step 8): `1.00 s` (`1.0 s`), `toolHits = 60%`, `staleActions = 0/hr`.
  - CDC `DEL` + 5 s TTL + `stock ≤ 5` bypass @ 40% stock-hint hit (Steps 9–10): `0.05 + 0.05 + 0.10 + 0.15 + 0.55 = 0.90 s` (`0.9 s`), `toolHits = (3 × 80 + 1 × 40) / 4 = 70%`, `staleActions = 0/hr`.
  - All latencies, rates, and hit percentages are explicitly labelled illustrative (`Step 1` callout; Valkey L2 ~1 ms reads noted).
- **Cross-lesson pointers:**
  - Step 2 correctly references earlier Lesson 21 (`LLM KV Cache & Prefix Caching (RadixAttention)`).
  - Step 10 `next` callout matches Lesson 25 (`Web Cache Poisoning, Cache Deception & Tenant Isolation`) in `content/caching/subject.js`.

## 2. Fixes Made

- **Diagram layout (`vkToEmbed`, `vkToVec`, `vkToCat`):**
  - Screenshots of Steps 5–10 revealed `vkToVec` (`fromSide: 'b', fromShift: 28`) and `vkToCat` (`fromSide: 'b', fromShift: -12`) cutting directly behind `Valkey L2`'s bottom tags (`index_version=18`, `schema_v3`, `stale check_stock!`, `no-store on cart/stock`, `CDC 5 s guard`), and `CDC DEL` crossing `vkToCat` in Steps 9–10.
  - Re-routed `vkToEmbed` (`fromShift: -12, toShift: -12`), `vkToVec` (`fromSide: 'r', fromShift: 4, toShift: -10, mid: 0.72, labelAt: 0.62`), and `vkToCat` (`fromSide: 'r', fromShift: 18, toShift: -16, mid: 0.16, labelAt: 0.62`) out of `Valkey L2`'s right edge. Re-inspection confirmed zero tag/link overlaps and clean `CDC DEL` spacing on desktop and mobile.
- **Metric tone signals (Steps 7–8):**
  - Set `turnSec` and `toolHits` to `tone: 'none'` in Step 7 (so broken correctness does not light latency/hits green) and Step 8 (so restoring `staleActions: 0` in green does not flash `turnSec: 1 s` and `toolHits: 60%` red on a `solution` step).
- **Learnability & Glossary sentences (Steps 1, 3, 4, 5, 6, 8):**
  - Split `RAG` and `agent loop` into standalone defining sentences in Step 1 (`engine/digest.js`).
  - Removed `"We fix"` / `"We place"` in Steps 3–4; expanded the `<span class="term">` sentences in Steps 4, 5, 6, and 8 (`embedding cache`, `retrieval result cache`, `tool-result cache`, `mutability boundary`) so each glossary entry defines the term cleanly on its own.
  - Clarified Step 6 `changes` for the new `Valkey L2 → Catalog & Stock DB` miss link vs live `check_stock`.
- **Quiz (`Q1`–`Q4`):**
  - `Q1`: Aligned prompt size to `4,000-token` (matching Step 1 `static 4k` and Step 2 `4,000+`) and made all four options parallel action fixes.
  - `Q2`: Replaced `"Skipping normalization..."` distractor `[0]` with `"Normalization trims key size while model_id lets upgraded embedders share old rows"`.
  - `Q3`: Replaced `"between each shopper turn"` in distractor `[3]` with `"on every rebuild, wiping warm embed and tool caches too"`.
  - `Q4`: Balanced option lengths (`71–82` chars, shrinking `[2]` from 94 → 79 chars) and replaced weak `[0]`/`[3]` distractors with plausible mistakes (`60 s blind TTL`, `user_id`-keyed 5-min cart cache) addressed in `why`.

## 3. Checks & Screenshots

- `npm run validate -- caching/agentic-rag-caching` → `10 steps · 0 errors · 0 warnings`.
- `npm run content -- caching/agentic-rag-caching --all` → `0 likely mistakes (!) · 0 to review (·)`.
- `npm run facts -- caching` → `629 mentions of known names · 0 names not in caching/facts/caching-2026.json`.
- Inspected all 10 desktop PNGs (`1440×900`), re-inspected Steps 4–10 desktop after edits plus Steps 6 and 9 at mobile `390×844`, and deleted all `shots/caching--agentic-rag-caching--*.png` files afterwards.

## 4. Open Doubts

- None. All latency, rate, and hit figures are explicitly labelled illustrative, and all RAG/agent key schemas and mutability splits match current production caching practice.
