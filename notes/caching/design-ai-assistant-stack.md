# `caching/design-ai-assistant-stack` — Verification & Author Notes

## Scope & Story
- **Lesson:** `Whole System: Production AI Assistant Caching Stack` (`level: 'advanced'`, `minutes: 11`, 11 steps, 4 metrics: `ttftMs` / `Avg TTFT`, `costPer1k` / `Cost / 1k turns`, `kvHit` / `KV prefix hit`, `staleRisk` / `Stale risk`).
- **Shared World Cast:** `Shoppers` (`users`, `orange`), `AI Assistant` (`zap`, `blue`), `Intent & Policy` (`shield`, `amber`), `Vector Cache` (`search`, `teal`), `Valkey L2` (`layers`, `teal`), `GPU Cluster` (`zone`, `violet`) containing `Co-located GPUs` → split into `Prefill GPUs` & `Decode GPUs` (`broker`, `violet`), `KV Pool` (`disk`, `teal`), `Stock & Checkout DB` (`db`, `violet`), `Prompt` (`log`, Steps 1–3), and `info` summary `panel`. Uses custom packet kinds `kv`, `inval`, `cdc`, `http` and only valid `engine/icons.js` glyphs.
- **Recap `next` callout:** Points to `When Not to Cache`.

## Verified Facts & Ground Truth
- **Redis `8.12.2` commands & search names:** `VADD`, `VSIM`, and `FT.HYBRID` verified present in `content/caching/facts/caching-2026.json` (and verified earlier on live `redis:8` container in `notes/caching/lab.md` & `notes/caching/semantic-caching.md`).
- **KV & Disaggregated Architecture:** RadixAttention prefix trees (SGLang, NeurIPS 2024), LMCache 256-token `blake3` chunk offloading to CPU DRAM + NVMe, and Mooncake disaggregated prefill/decode nodes over RDMA `Transfer Engine` with `~1k`-token recompute threshold match `notes/caching/llm-kv-prefix-caching.md` and `notes/caching/distributed-kv-offloading.md`.
- **Resilience & CDC:** Postgres WAL CDC `ver` bumping + targeted `DEL` invalidation and tight `25 ms` fail-open timeouts match `notes/caching/cdc-invalidation.js` and `notes/caching/failure-modes-resilience.js`.

## Recomputed Arithmetic (`node -e`, all workload numbers labeled illustrative)
Illustrative workload: `1,200 turns/hr` (`20/min`) at launch → `10,000 turns/hr` (`~167/min`) at scale for a 70B-class GQA assistant (`400 ms` decode).
- **Step 1 (Launch baseline):** `700 ms` pre-LLM + `900 ms` unqueued prefill = **`1,600 ms` TTFT** (`2.0 s` turn), `18 USD / 1k`, `0%` KV hit, `0 /1k` stale risk.
- **Step 2 (10k/hr + token-12 `[TS]` prefix bust):** `900 ms` pre-LLM + `2,900 ms` queued prefill = **`3,800 ms` TTFT** (`4.2 s` turn), `18 USD / 1k`, `0%` KV hit.
- **Step 3 (Layer 1 — Static-first prompt + RadixAttention):** `900 ms` pre-LLM + `800 ms` prefill = **`1,700 ms` TTFT** (`2.1 s` turn), `12 USD / 1k`, `72%` KV hit.
- **Step 4 (Layer 2 — Intent gate + Vector Cache `VADD`/`VSIM`, `cos ≥ 0.92`, `tenant`/`sku`/`ver` pre-filter):** `45%` FAQ hit @ `15 ms`, `40%` miss @ `15 + 1,700 ms`, `15%` action bypass @ `5 + 1,700 ms` → `0.45×15 + 0.40×1,715 + 0.15×1,705 = 948.5` → **`949 ms` Avg TTFT**, `0.55 × 12 = 6.6 USD / 1k`.
- **Step 5 (Layer 3 — Valkey L2 deterministic cache + live DB bypass):** `80%` hit cuts embed (`250 → 50 ms`), RAG (`250 → 50 ms`), and static specs (`250 → 50 ms`), while live `check_stock` + `checkout` stay `150 ms` → `300 ms` pre-LLM (`1,100 ms` LLM-path TTFT). `0.45×15 + 0.40×1,115 + 0.15×1,105 = 618.5` → **`619 ms` Avg TTFT**, `5.8 USD / 1k`, `0 /1k` stale risk.
- **Step 6 (HBM cliff + co-located 64k stall):** `kvHit` drops `72 → 34%`, GPU wait rises `800 → 1,520 ms` (`1,820 ms` LLM-path) → `0.45×15 + 0.40×1,835 + 0.15×1,825 = 1,014.5` → **`1,015 ms` Avg TTFT**, `9.2 USD / 1k`.
- **Step 7 (Layer 4a — Prefix-aware routing + LMCache KV Pool):** `kvHit` jumps `34 → 88%`, GPU wait falls to `480 ms` (`780 ms` LLM-path) → `0.45×15 + 0.40×795 + 0.15×785 = 442.5` → **`443 ms` Avg TTFT**, `4.8 USD / 1k`.
- **Step 8 (Layer 4b — Mooncake P/D disaggregation + `<1k` recompute gate):** `kvHit` settles at intentional `84%` (`tone: 'none'`), GPU wait falls to `300 ms` (`600 ms` LLM-path) → `0.45×15 + 0.40×615 + 0.15×605 = 343.5` → **`344 ms` Avg TTFT**, `4.4 USD / 1k`.
- **Step 9 (Price edit staleness + 5% `30 s` silent cache shard hang):** `staleRisk` rises `0 → 28 /1k`; `343.5 + 0.05 × 30,000 = 1,843.5` → **`1,844 ms` Avg TTFT**.
- **Step 10–11 (Layer 5 — Postgres CDC `ver` purge + `25 ms` fail-open bypass & Recap):** `staleRisk` returns `28 → 0 /1k`, `Avg TTFT` returns `1,844 → 344 ms`, `4.4 USD / 1k`, `84%` KV hit.

## Checks & Screenshot Inspection
- `npm run validate -- caching/design-ai-assistant-stack`: **0 errors · 0 warnings** (11 steps, summary 98 chars, `short` ≤ 13 chars, quiz answers `[2, 0, 3, 1]`).
- `npm run content -- caching/design-ai-assistant-stack --all`: **0 likely mistakes (!) · 0 review items (·)** (`checks.ignore` not needed).
- `npm run facts -- caching`: **848 mentions of known names · 0 names not in `caching/facts/caching-2026.json`**.
- Inspected all 11 desktop screenshots (`1440×900`) plus mobile `390×844` on Steps 7 and 10: widened `policy`–`vector` corridor (`x = 268` vs `x = 498`) and nudged `assistant` to `x = 80`; moved bottom tags off nodes that have downward/passing links (`assistant`, `policy`, `valkey`, `vector`, and `coGpu` in Step 7) into concise `sub` lines so no vertical link or dashed `25ms fallback` link intersects a pill. Deleted all `shots/caching--design-ai-assistant-stack--*.png` files afterwards.
