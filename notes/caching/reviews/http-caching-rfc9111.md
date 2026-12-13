# Review: `caching/http-caching-rfc9111`

Independent review against `docs/REVIEW.md`, `docs/GROUND-TRUTH.md`, `docs/AUTHORING.md`, `content/caching/facts/caching-2026.json`, `content/caching/subject.js` (`claims`), and RFC 9111 (*HTTP Caching*).

## Verdict

Passed after RFC 9111 precision fixes, panel arithmetic corrections, diagram log cleanup, glossary-sentence polish, and quiz distractor tightening.

## Factual & RFC Changes Made

- **Step 2 (`info` panel):** `# 950×12 + 50×180 = 20 ms avg TTFB` → `# (950×12 + 50×180)/1000 ≈ 20 ms TTFB` (missing `/1000` made the equation evaluate to `20,400` rather than `20`).
- **Step 5 (`shoppers` tag):** `'180 ms · 100 KB body'` → `'180 ms · edge reuses 100 KB'` so it is clear CDN Edge delivers the cached 100 KB representation after origin returns a 0.5 KB `304`.
- **Step 6 (`Cart leaked!`):** Dropped the parenthetical `(with ETag)` from the `Cache-Control: public, max-age=300, s-maxage=3600` rollout so the step focuses on a single directive change and aligns cleanly with the `10 × 100 KB = 1 MB/s` origin miss egress.
- **Step 7 (`private, no-store`):** Changed `'writing cart data to disk'` → `'saving cart data to memory or disk'` (RFC 9111 §5.2.2.5 covers both volatile and non-volatile storage), and fixed the `info` panel sum `# 99% catalog hit (891) + 100 /cart = 109/s` → `# 9 catalog misses + 100 /cart = 109 req/s`.
- **Step 9 (`Vary: User-Agent`):** Replaced ungrounded `cdnLog` mark `'9k+ UA shards'` with `'1,000s of shards'` matching `"thousands"` in the step text and panel; added an inline plain-language gloss for `"high-cardinality headers"` in the beginner callout.
- **Step 10 (`must-revalidate`, RFC 9111 §4.2.4, §5.2.2.2, §5.2.2.10):** Clarified that under RFC 9111 §5.2.2.10 `s-maxage` already incorporates `proxy-revalidate` semantics for shared caches while `must-revalidate` locks down **both** browsers and shared caches; switched the failure scenario from origin returning `502` to origin being unreachable (`Origin · down`, `timeout`, disconnected) because RFC 9111 §5.2.2.2 prescribes `504 Gateway Timeout` specifically when a disconnected cache cannot revalidate. Cleaned up `cdnLog` in Steps 10–11 to `['A', 'A']` (`br` + `gzip`) without the orphaned Step 7 `gone` `C` cell (kept in Step 8 for continuity with Step 7).
- **Step 11 (`settledScene` `info` panel):** `100 → 3.5 MB/s (-96%)` → `100 → 3.5 MB/s (-96.5%)` to match `(100 - 3.5) / 100 = 96.5%` (consistent with `-99.5%` on Step 5). Verified `next` callout matches `content/caching/subject.js` (`Modern Edge Standards: Targeted Control, Cache-Groups & No-Vary-Search`).

## Learnability & Glossary Fixes

- **Step 2 (`freshness lifetime`) & Step 4 (`revalidation`):** Rewrote the enclosing `<span class="term">` sentences so every extracted glossary definition stands alone cleanly (`freshness lifetime` had previously been defined in the following sentence rather than its own sentence). Every step body remains 54–96 words and every sentence ≤24 words.

## Quiz Fixes

- **Q1 (option 1):** `'CDN serves its cached copy, while the browser sees Age ≥ max-age'` → `'CDN serves its cached copy, while the browser treats its copy as stale'` (answers what both caches *do* without leaking the age comparison formula).
- **Q3 (options 1 & 3):** `'before caching /cart'` → `'before reusing /cart'` (more accurate for `no-cache`), and `'Add s-maxage=0 so shared browsers store /cart locally for 300 s'` → `'Add s-maxage=0 so CDNs expire /cart while browsers store it 300 s'` (removes awkward `"shared browsers"` phrasing; option lengths remain balanced at 63–70 chars and answers remain distributed `[1, 3, 0, 2]`).

## Arithmetic & Checks (`node -e` + CLI)

- Recomputed every step via `node -e` (`1,000 req/s`, `12 ms` edge hit, `180 ms` origin RTT, `100 KB` raw, `30 KB` compressed, `0.5 KB` `304`):
  - Step 1: `1000 * 0.1 = 100 MB/s`, `180 ms`.
  - Step 2 (`95%`): `50 req/s`, `5 MB/s`, `(950*12 + 50*180)/1000 = 20.4 → 20 ms`, `300 - 120 = 180 s`.
  - Step 3 & Step 6 (`99%`): `10 req/s`, `1 MB/s`, `(990*12 + 10*180)/1000 = 13.68 → 14 ms`.
  - Step 4: `1000 req/s`, `100 MB/s`, `180 ms`, `0%`.
  - Step 5 (`304`): `1000 req/s`, `1000 * 0.0005 = 0.5 MB/s` (`200×` cut, `-99.5%`), `180 ms`, `0%`.
  - Step 7 (`99%` of `900` + `100` `/cart`): `9 + 100 = 109 req/s`, `10.9 MB/s`, `(891*12 + 109*180)/1000 = 30.312 → 30 ms`, `89.1 → 89%`.
  - Step 8 & Step 11 (`98%` of `900` + `100` `/cart`, `30 KB`): `18 + 100 = 118 req/s`, `118 * 0.03 = 3.54 ≈ 3.5 MB/s`, `(882*12 + 118*180)/1000 = 31.824 → 32 ms`, `88.2 → 88%`.
  - Step 9 (`10%` of `900` + `100` `/cart`, `30 KB`): `810 + 100 = 910 req/s`, `910 * 0.03 = 27.3 MB/s`, `(90*12 + 910*180)/1000 = 164.88 → 165 ms`, `9%`.
  - Step 10: `0 req/s`, `0 MB/s`, `180 ms` (warning), `0%`.
- `npm run validate -- caching/http-caching-rfc9111`: 0 errors, 0 warnings.
- `npm run content -- caching/http-caching-rfc9111 --all`: 0 likely mistakes (`!`), 0 review items (`·`).
- `npm run facts -- caching`: 565 mentions of known names, 0 unknown names.
- Inspected all 11 desktop PNGs (`1280×800`) initially, `2,5,6,7,8,9,10,11` + `2,4` after edits, and phone `390×844` PNGs (`6, 10`); deleted all `shots/caching--http-caching-rfc9111--*.png` files.

## Open Doubts

- None. Note that all traffic (`1,000 req/s`), latencies (`12 ms` / `180 ms`), and payload sizes (`100 KB` / `30 KB` / `0.5 KB`) are clearly marked as illustrative in Step 1 (`body` and `callout`), while RFC 9111 directives and status rules follow the specification.
