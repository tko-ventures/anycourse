# caching/semantic-caching: writer’s notes

10 steps (`level: 'intermediate'`, `minutes: 10`): exact SHA-256 prompt-hash baseline on preset FAQ chips (`70%` hit, `$12/hr`, `0%` false hits, `272 ms` avg latency at `10,000 q/hr` illustrative) → free-text paraphrasing collapses exact hits (`8%`, `$36.8/hr`, `830 ms` avg) → dense embeddings and cosine similarity (`58%` hit, `$16.8/hr`, `1.2%` false hits, `413 ms` avg with `25 ms` flat scan + `10 ms` embed RPC) → HNSW graph + Redis 8 Vector Sets (`VADD`, `VSIM`, `M=16`, `Q8` int8 quantization) / `FT.HYBRID` / Valkey Search (`62%` hit, `$15.2/hr`, `357 ms` avg at `15 ms` hit) → strict similarity threshold `cosine >= 0.92` (`distance <= 0.08`, `58%` hit, `$16.8/hr`, `0.4%` false hits, `393 ms` avg) → loose `0.80` cutoff hazard (`"Cancel my order #42"` hits `"Track my order #42"` at `0.84` cosine; `76%` hit, `14.5%` false hits, `$9.6/hr`, `231 ms` avg) → metadata pre-filtering (`VADD ... SETATTR` + `VSIM ... FILTER` on `tenant`, `sku`, `lang`, restoring `0.92`; `56%` hit, `1.8%` false hits, `$17.6/hr`, `411 ms` avg) → intent guardrail bypassing semantic cache on `order_write`/`account` (`15%` bypass; `55%` hit, `0.1%` false hits, `$18/hr`, `419 ms` avg) → embedding RPC + RAM + catalog version `ver=v42` trade-off (`52%` hit, `$19.2/hr`, `0%` false hits, `446 ms` avg) → recap (`next` callout to `Caching for RAG Pipelines & Multi-Step AI Agents`).

World: `Shoppers` (`users`, `orange`), `AI Assistant` (`zap`, `blue`), `Prompt Hash` (`layers`, `teal` inside `Exact Cache` `zone`), `Embedder` (`filter`, `blue`), `Meta Filter` & `Intent Gate` (`shield`, `amber`), `Vector Cache` (`zone`, `teal`) holding `Vector Index` (`search`, `teal`) and `cached Q&A` (`log`), and `LLM` (`broker`, `violet`), plus bottom `info` diagnostic panel. Uses custom `kv` (`big`, `violet`) and `filter` (`ring`, `orange`) kinds from `content/caching/subject.js` and valid `engine/icons.js` glyphs only.

## Facts and how they were checked

- **Redis `8.12.2` Vector Sets (`VADD`, `VSIM`, `VINFO`) & Search (`FT.HYBRID`) — verified directly against live `redis:8` (`8.12.2`) container:**
  - `VADD` defaults verified via `VINFO`: `quant-type: int8` (`Q8`) and `hnsw-m: 16`.
  - `VADD ... SETATTR '{"sku":"A","lang":"en"}'` + `VSIM ... WITHSCORES COUNT 3` + `VSIM ... EPSILON 0.04 FILTER '.sku == "A" and .lang == "en"'` executed cleanly on live `redis:8`.
  - Verified `VSIM` score scaling on live `redis:8`: `[1,0]` vs `[1,0]` (`cos=1.0`) returned `1.0`; `[1,0]` vs `[0.92,0.3919]` (`cos=0.92`) returned `0.96`; `[1,0]` vs `[0.8,0.6]` (`cos=0.80`) returned `0.90`; `[1,0]` vs `[0,1]` (`cos=0.0`) returned `0.50`; `[1,0]` vs `[-1,0]` (`cos=-1.0`) returned `0.0`. Thus Redis `VSIM` maps cosine `[-1, 1]` to `(1 + cos) / 2` and `EPSILON` bounds `1 - score` (`cos >= 0.92` ↔ `VSIM score >= 0.96`, `EPSILON 0.04`).
  - `COMMAND DOCS FT.HYBRID` and `COMMAND INFO FT.HYBRID` verified `FT.HYBRID` present in Redis `8.12.2` (`search` module `81201`), matching `content/caching/facts/caching-2026.json`.

## Numbers (`node -e` verified)

- Traffic & LLM baseline (illustrative): `10,000 queries/hr`, `$0.004/call` (`$40/hr` uncached), `900 ms` LLM latency; exact cache `2 ms` hit (`902 ms` miss); embed RPC `10 ms` (`$0.00002/embed` = `$0.20/hr`), flat scan `25 ms` (`35 ms` hit / `935 ms` miss), HNSW `5 ms` (`15 ms` hit / `915 ms` miss), intent gate `5 ms` (`905 ms` bypass).
  - Step 1 (`70%` exact): `3,000 × $0.004 = $12.00/hr`, `0.70×2 + 0.30×902 = 272 ms`.
  - Step 2 (`8%` exact): `9,200 × $0.004 = $36.80/hr`, `0.08×2 + 0.92×902 = 830 ms`.
  - Step 3 (`58%` flat scan): `4,200 × $0.004 = $16.80/hr`, `0.58×35 + 0.42×935 = 413 ms`.
  - Step 4 (`62%` HNSW + Q8): `3,800 × $0.004 = $15.20/hr`, `0.62×15 + 0.38×915 = 357 ms`.
  - Step 5 (`58%` strict `0.92`): `4,200 × $0.004 = $16.80/hr`, `0.58×15 + 0.42×915 = 393 ms`.
  - Step 6 (`76%` loose `0.80`): `2,400 × $0.004 = $9.60/hr`, `0.76×15 + 0.24×915 = 231 ms`.
  - Step 7 (`56%` metadata pre-filter): `4,400 × $0.004 = $17.60/hr`, `0.56×15 + 0.44×915 = 411 ms`.
  - Step 8 (`55%` hit, `30%` miss, `15%` bypass): `4,500 × $0.004 = $18.00/hr`, `0.55×15 + 0.30×915 + 0.15×905 = 418.5 → 419 ms`.
  - Step 9–10 (`52%` hit, `33%` miss, `15%` bypass): `4,800 × $0.004 = $19.20/hr`, `0.52×15 + 0.33×915 + 0.15×905 = 445.5 → 446 ms`.
- Vector memory (`100,000 × 1,536 dims`): FP32 (`4 B/dim`) = `585.94 MiB` (`586 MiB`); `Q8` int8 (`1 B/dim`) = `146.48 MiB` (`146 MiB`), 4× reduction before HNSW graph links.
- Latency break-even: `915 − 900×h < 900` → `h > 15/900 = 1.67%` (`> 2%` vs 900 ms LLM); `45 − 30×h < 30` → `h > 15/30 = 50%` (vs 30 ms small model).

## Checks & visual inspection

- `npm run validate -- caching/semantic-caching`: `0 errors · 0 warnings`.
- `npm run content -- caching/semantic-caching --all`: `0 likely mistakes (!) · 0 to review (·)` (no `checks.ignore` needed).
- `npm run facts -- caching`: `627 mentions of known names · 0 names not in caching/facts/caching-2026.json`.
- Inspected all 10 desktop PNGs (`1440×900`) and mobile PNGs (`390×844` on steps 6 & 9): removed `cells: { '0-3': 'marker' }` which rendered `J1–J4` slots as Kafka `C` markers; moved `Shoppers` bottom tag pills to `sub` or onto `AI Assistant` so downward vertical link `ask` never cuts through a tag pill; adjusted `toVecDirect` (`mid: 0.30, labelAt: 0.50`) so pills sit flat and clear of `Vector Cache` borders; set intentional trade-off metric chips in Steps 5, 7, 8, 9, 10 to `tone: 'none'`. Deleted all `shots/caching--semantic-caching--*.png` files afterwards.
