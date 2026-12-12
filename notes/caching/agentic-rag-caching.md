# `caching/agentic-rag-caching` — Verification & Author Notes

## Scope & Story
- **Lesson:** `Caching for RAG Pipelines & Multi-Step AI Agents` (`level: 'intermediate'`, `minutes: 10`, 10 steps, 4 metrics: `turnSec`, `embedCalls`, `toolHits`, `staleActions`).
- **Shared World Cast:** `Shoppers` (`users`, `orange`), `AI Agent` (`zap`, `blue`), `Valkey L2` (`layers`, `teal`), `Embedder` (`filter`, `teal`), `Vector DB` (`search`, `violet`), `Catalog & Stock DB` (`db`, `violet`), `LLM Engine` zone (`Prompt` log + `KV Prefill` box), and summary `panel`. Uses custom packet kinds `kv`, `http`, and `inval`.
- **Recap `next` callout:** Points to `Web Cache Poisoning, Cache Deception & Tenant Isolation`.

## Verified Facts & Arithmetic (`node -e`)
All turn latencies, request rates (120 shopper turns/min), and hit percentages are explicitly labelled as **illustrative** for an e-commerce AI assistant workload (with Valkey L2 reads adding ~1 ms each, negligible at tenth-of-a-second display scale). Recomputed exact values:

- **Stage latencies (uncached baseline / warm KV prefix):**
  - Embedder: `0.25 s` · Vector DB top-k: `0.25 s` · Catalog static tools (`get_product` + `check_shipping_zone`): `0.50 s` · Live `check_stock`: `0.25 s` · Warm LLM KV prefill+decode: `0.55 s` → **`1.80 s` (`1.8 s`)**.
- **Step 2 (Token-12 timestamp prefix bust):**
  - Busted LLM prefill+decode `0.55 → 2.95 s`: `0.25 + 0.25 + 0.50 + 0.25 + 2.95 = 4.20 s` (**`4.2 s`**).
- **Step 3 (Static-first prompt ordering):**
  - Restores warm KV prefix: **`1.8 s`**.
- **Step 4 (Deterministic embedding cache `(model_id, normalize(text))` at 80% hit):**
  - `embedCalls`: `120 × (1 − 0.80) = 24` calls/min.
  - Embed avg: `0.25 × 0.20 = 0.05 s` → total **`1.60 s` (`1.6 s`)**.
- **Step 5 (Retrieval result cache `(query_hash, index_version, filters)` at 80% hit):**
  - Vector DB avg: `0.25 × 0.20 = 0.05 s` → total **`1.40 s` (`1.4 s`)**.
  - `toolHits` (1 of 4 RAG+tool calls cached at 80%): `(1 × 80) / 4 = 20%`.
- **Step 6 (Canonical tool-result cache `(tool_name, canonical_args, schema_version)` at 80% hit on static tools):**
  - Static tools avg: `0.50 × 0.20 = 0.10 s` → total **`1.00 s` (`1.0 s`)**.
  - `toolHits` (3 of 4 calls at 80%): `(3 × 80) / 4 = 60%`.
- **Step 7 (Unsafe 10-min cache on `check_stock(A)` + `get_cart()` at 80% hit):**
  - Stock avg: `0.25 × 0.20 = 0.05 s` → total **`0.80 s` (`0.8 s`)**, `toolHits = 80%`, `staleActions = 38/hr`.
- **Step 8 (Mutability boundary split — carts, checkouts & live stock uncached):**
  - Returns cleanly to **`1.0 s`**, `toolHits = 60%`, `staleActions = 0/hr`.
- **Step 9 (5 s safety TTL + CDC `DEL` + `stock ≤ 5` bypass at 40% stock-hint hit):**
  - Stock avg: `0.25 × (1 − 0.40) = 0.15 s` → total **`0.90 s` (`0.9 s`)**.
  - `toolHits`: `(3 × 80 + 1 × 40) / 4 = 70%`, `staleActions = 0/hr`.

## Ground Truth & Checks Run
- `npm run validate -- caching/agentic-rag-caching`: **0 errors, 0 warnings** (10 steps, summary 109 chars, max `short` 12 chars, quiz answers `[1, 3, 0, 2]`).
- `npm run content -- caching/agentic-rag-caching --all`: **0 likely mistakes (!), 0 review items (·)**.
- `npm run facts -- caching`: **629 mentions of known names · 0 names not in `caching/facts/caching-2026.json`** (includes `no-store` HTTP/cache directive).
- Rendered all 10 desktop screenshots (`npm run shot -- caching/agentic-rag-caching all`) plus mobile `390x844` on Steps 6 and 9, visually inspected all PNGs, adjusted `toLlm` (`labelAt: 0.56`, `fromShift: -12`) and `cdcInval` (`toShift: -68`) for clean spacing, re-verified Steps 9 and 10, and deleted all temporary `shots/caching--agentic-rag-caching--*.png` files.
