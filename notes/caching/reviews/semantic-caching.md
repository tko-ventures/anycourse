# Review: `caching/semantic-caching`

Reviewed against `docs/REVIEW.md`, `docs/GROUND-TRUTH.md`, `docs/AUTHORING.md`, `notes/caching/plan.md`, `notes/caching/semantic-caching.md`, `content/caching/subject.js`, `content/caching/facts/caching-2026.json`, `engine/digest.js`, `engine/pages/glossary.js`, and live `redis:8` (`8.12.2`) container probes plus Valkey Search documentation.

## 1. Facts & Arithmetic Verified

- **Redis `8.12.2` Vector Sets (`VADD`, `VSIM`, `VINFO`) & Search (`FT.HYBRID`, `FT.SEARCH`) — probed live on `redis:8` (`8.12.2`):**
  - `VADD vec:test VALUES 2 1.0 0.0 elem1 SETATTR '{"sku":"A","lang":"en"}'` + `VINFO vec:test` confirmed defaults: `quant-type: int8` (`Q8`), `hnsw-m: 16`, and `quant-type: f32` under `NOQUANT`.
  - `VSIM ... WITHSCORES` on `[1, 0]` (`cos=1.0`), `[0.92, 0.3919]` (`cos=0.92`), `[0.8, 0.6]` (`cos=0.80`), `[0, 1]` (`cos=0.0`), `[-1, 0]` (`cos=-1.0`) returned `1.0`, `0.96`, `0.90`, `0.50`, `0.0` (`(1 + cos) / 2`), and `EPSILON 0.04` filtered out `cos < 0.92`.
  - `VSIM ... COUNT 1 EPSILON 0.04 FILTER '.sku=="A" and .lang=="en"'` skipped a closer `sku: "B"` entry (`cos=1.0`) and returned `qa:skuA` (`0.98`).
  - `COMMAND DOCS FT.HYBRID` verified `FT.HYBRID` (`since 8.4.0`) in Redis `8.12.2` (`search` module `81201`), and live `FT.HYBRID` execution showed `VSIM ... FILTER` filters only the vector arm while the `SEARCH` arm still returns unfiltered text hits unless constrained too (whereas `FT.SEARCH` pre-filters `(@sku:{A} @lang:{en})=>[KNN ...]`).
- **Math recomputed (`node -e`):**
  - Vector memory (`100,000 × 1,536 dims`): FP32 (`4 B/dim`) = `614,400,000 B = 585.94 MiB` (`586 MiB`); `Q8` int8 (`1 B/dim`) = `153,600,000 B = 146.48 MiB` (`146 MiB`, 4× raw reduction before HNSW links).
  - Cost & latency (`10,000 q/hr`, `$0.004/call`, `900 ms` LLM, `2 ms` exact, `10 ms` embed, `25 ms` flat, `5 ms` HNSW, `5 ms` gate):
    - Step 1 (`70%` exact): `3,000 × $0.004 = $12/hr`, `0.70×2 + 0.30×902 = 272 ms`.
    - Step 2 (`8%` exact): `9,200 × $0.004 = $36.8/hr`, `0.08×2 + 0.92×902 = 830 ms`.
    - Step 3 (`58%` flat): `4,200 × $0.004 = $16.8/hr`, `0.58×35 + 0.42×935 = 413 ms`.
    - Step 4 (`62%` HNSW): `3,800 × $0.004 = $15.2/hr`, `0.62×15 + 0.38×915 = 357 ms`.
    - Step 5 (`58%` strict `0.92`): `4,200 × $0.004 = $16.8/hr`, `0.58×15 + 0.42×915 = 393 ms`.
    - Step 6 (`76%` loose `0.80`): `2,400 × $0.004 = $9.6/hr`, `0.76×15 + 0.24×915 = 231 ms`.
    - Step 7 (`56%` pre-filter): `4,400 × $0.004 = $17.6/hr`, `0.56×15 + 0.44×915 = 411 ms`.
    - Step 8 (`55%` hit, `30%` miss, `15%` bypass): `4,500 × $0.004 = $18/hr`, `0.55×20 + 0.30×920 + 0.15×905 = 422.75 → 423 ms` (fixed from `419 ms`).
    - Steps 9–10 (`52%` hit, `33%` miss, `15%` bypass): `4,800 × $0.004 = $19.2/hr`, `0.52×20 + 0.33×920 + 0.15×905 = 449.75 → 450 ms` (fixed from `446 ms`); embedder cost for `8,500` FAQs/hr = `$0.17/hr`.
  - Break-even (`15 ms` embed+HNSW): `15/900 = 1.67%` (`> 2%` vs 900 ms LLM); `15/30 = 50%` (vs 30 ms small model); Quiz 4 (`12%` of 30 ms) = `0.12×15 + 0.88×45 = 41.4 ms` (`3.6 ms` saved vs `15 ms` overhead).
- **`next` callout:** Exact match to `Caching for RAG Pipelines & Multi-Step AI Agents` (`content/caching/subject.js`).

## 2. Fixes Made

- **Steps 8–10 (Intent gate latency math & embed RPC cost):** Fixed `avgMs` from `419 → 423 ms` in Step 8 and `446 → 450 ms` in Steps 9–10 (`body`, `changes`, and `metrics`), because the 5 ms `Intent Gate` sits ahead of the cache on all 100% of queries rather than only the 15% bypass. Updated `settledScene` `embedder` sub (`$0.20/hr → $0.17/hr` for 8.5k FAQs/hr) and `vecZone` (`146 MiB Q8 RAM → 146 MiB Q8 + HNSW`).
- **Step 7 (`FT.HYBRID` vs `FT.SEARCH` pre-filter accuracy):** Changed `(or FT.HYBRID ... FILTER)` → `(or pre-filtered FT.SEARCH / FT.HYBRID queries)` after live probing showed `FT.HYBRID`'s `VSIM ... FILTER` only constrains the vector arm unless `SEARCH` is also filtered. Unified `VADD`/`VSIM` examples in Steps 4 and 7 panels on `VALUES 1536` to match `Embedder` (`1536d`).
- **Steps 3, 5, 6, 7 (Learnability, glossary definitions, metric tones):**
  - Step 3: Explained the `1.2%` false-hit rate in body text and set `falseHit: { v: 1.2, tone: 'none' }` (preventing auto-red highlight on the Solution step).
  - Step 5: Clarified `'Setting a strict 0.92 cutoff instead of 0.90...'`.
  - Step 6: Set `semHit`, `llmCost`, and `avgMs` explicitly to `tone: 'none'` so stepping from Step 5 does not highlight loose-cutoff metrics green; renamed `<span class="term">false positives</span>` (already defined in `negative-caching-filters`) to `<span class="term">semantic false positives</span>` with an inline definition.
  - Steps 3, 4, 5, 7, 8: Rewrote single sentences containing `<span class="term">…</span>` (`semantic cache`, `cosine similarity`, `vector quantization`, `similarity threshold`, `metadata pre-filtering`, `intent guardrail`) so `engine/digest.js` extracts complete standalone definitions for the glossary.
  - Step 7: Noted `(same-SKU action collisions remain)` for the `1.8%` `falseHit`.
- **Quiz (`Q1`–`Q4`):** Tightened wrong distractors in `Q1`, `Q2`, and `Q3` (e.g., replacing `"thirty characters"` / `"slot zero"` and testing a `0.99` cutoff distractor against `cos = 1.00` in `Q3`); removed `"an intent guardrail,"` from `Q4`'s stem so `15 ms` lookup overhead is exact, and clarified `Q4`'s `why` (`avg 41.4 ms vs 30 ms direct`).

## 3. Checks & Screenshots

- `npm run validate -- caching/semantic-caching` → `10 steps · 0 errors · 0 warnings`.
- `npm run content -- caching/semantic-caching --all` → `0 likely mistakes (!) · 0 to review (·)` (0 `checks.ignore`).
- `npm run facts -- caching` → `629 mentions of known names · 0 names not in caching/facts/caching-2026.json`.
- Inspected all 10 desktop PNGs (`1440×900`, re-shooting Steps 3–10 after edits) and mobile Steps 6 and 9 (`390×844`): clean node spacing, legible link labels, no overlaps; deleted all `shots/caching--semantic-caching--*.png` files afterwards.

## 4. Open Doubts

- None. All traffic, cost, and latency numbers are marked `(illustrative)`, and Redis `8.12.2` Vector Set defaults and behavior were verified against a live container.
