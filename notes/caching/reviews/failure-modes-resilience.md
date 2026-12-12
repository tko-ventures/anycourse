# Review: `caching/failure-modes-resilience`

Reviewed against `docs/REVIEW.md`, `docs/GROUND-TRUTH.md`, `docs/AUTHORING.md`, `content/caching/facts/caching-2026.json`, and `content/caching/subject.js`.

## 1. Facts & Arithmetic Verified

- **HTTP Standards (`caching-2026.json` + IETF RFCs):**
  - `stale-if-error` → `RFC 5861` (serves stale responses on `500`/`502`/`503`/`504` or origin connection failure for `stale-if-error` seconds past expiration).
  - `CDN-Cache-Control` → `RFC 9213` (targeted cache control read by CDNs/edge caches).
  - `next` callout on Step 10 → `'Whole System: Global E-Commerce Caching Stack'`, exact match with `content/caching/subject.js` (`design-ecommerce-platform`).
- **Recomputed arithmetic (`node -e`):**
  - Step 1: `20,000 / 40 = 500 req/s` per server; `20,000 × 0.05 = 1,000 q/s` DB misses; `500 × 0.004 s = 2` busy threads of `200` (`99%` free).
  - Step 2: `500 / 3 = 166.7` (`167`) req/s to shard 1; `166.7 × 30 = 5,000` (`167 × 30 = 5,010`) threads needed; `200 / 166.7 = 1.2 s` fill time.
  - Step 3: `167 × 0.05 = 8.35` (`8.4`) stalled threads/server + `~1.33` healthy ≈ `9.7/200` (`~190/200` = `95%` free); `2/3 × 1,000 = 667 q/s` DB load; `33%` error, `67%` availability.
  - Step 4: `<1 ms` open-breaker fail frees pools to `~99.2%` (`99%` free).
  - Step 5: `20,000 / 1,000 = 20×` normal DB load; `20,000 / 2,500 = 8×` DB ceiling; `4%` availability, `96%` error, `25%` threads free.
  - Step 6: `20,000 × 3 = 60,000 q/s`.
  - Step 8: `2,000 / 20,000 = 10%` availability, `18,000 / 20,000 = 90%` error, `98%` threads free.
  - Step 9: `(16,600 + 1,000 + 2,000) / 20,000 = 98%` availability (`400 / 20,000 = 2%` shed/error); `20,000 - 16,600 = 3,400` to origin (`c2a`), `3,400 - 1,000 = 2,400` to Origin Guard (`a2g`), `2,000` to DB (`g2d`), `400` shed.

## 2. Fixes Made (`content/caching/lessons/failure-modes-resilience.js`)

- **#step 2 (`Gray failure`)**: `At 167 req/s per server…` → defined `<span class="term">Little’s Law</span>` (`concurrency = rate × wait time`) inline so the `Gray failure: Little’s Law pileup` panel title is introduced in text.
- **#step 3 (`50 ms cap`)**: `a2v` link label `'67% hit · 33% 50 ms'` → `'63% hit · 33% 50 ms'` (matches `0.63` Valkey hit / `0.04` DB miss / `0.33` fail weights and `667 q/s` on `a2d`).
- **#step 4 (`Breaker`)**: Rewrote the `<span class="term">circuit breaker</span>` sentence so `engine/digest.js` extracts a self-contained glossary definition, and trimmed the second sentence from 25–26 words down to 22 words.
- **#step 5 (`Avalanche`)**: Merged the `<span class="term">cache avalanche</span>` definition into a single 23-word sentence (previously `digest.js` extracted `"That triggers a cache avalanche."`), clarified open-breaker fail-over to DB, and changed `'8× past its 2,500 q/s ceiling'` → `'8× its 2,500 q/s ceiling'`.
- **#step 7 (`Backoff`)**:
  - Removed duplicate `<span class="term">` around `jitter` (already defined in `stampedes` step 8) and defined `<span class="term">exponential backoff</span>` in its own sentence.
  - Consistency fix: `appThreadsFree: 30` (`load: 0.7`) → `25` (`load: 0.75`) so `20,000 q/s` DB saturation without retries matches Step 5 (`25%` free, `96%` error, `4%` availability); updated Step 7 text/changes and Step 8 `changes` (`25 → 98%`).
- **#step 8 (`Load shed`)**: Changed `'18,000 q/s fail fast'` → `'18,000 req/s fail fast'` to match HTTP 503 responses and the info panel.
- **#step 9 (`Edge grace`)**:
  - Removed duplicate `<span class="term">` around `stale-if-error` (already defined in `modern-cdn-standards` step 5), made `<span class="term">origin protection</span>` glossary-complete, and clarified that CDN serves stored catalog pages when revalidation hits 503.
  - Diagram (`protectedScene`): added `tags: [tag('1k/s degraded', 'amber')]` on `Product page`, changed `a2b` link label `'degraded'` → `'OPEN'` so it matches Steps 6–8, and added `'~ Valkey L2 begins warming up (still bypassed)'` to Step 9 `changes`.
- **#step 10 (`Recap`)**: `'Gray failures beat crashes:'` → `'Gray failures hurt worse than crashes:'`.
- **Quiz**: Replaced weak/implausible distractors (shared DB/Valkey TCP port, 30 s timeout + 3 retries, 20k DB threads) in Q1–Q4 with plausible misconceptions while preserving option length balance (`83–110` chars) and varied answers (`0, 2, 1, 3`).

## 3. Verification (after final edit)

- `npm run validate -- caching/failure-modes-resilience`: `0 errors · 0 warnings`.
- `npm run content -- caching/failure-modes-resilience --all`: `0 likely mistakes (!) · 0 to review (·)`.
- `npm run facts -- caching`: `742 mentions of known names · 0 names not in caching/facts/caching-2026.json`.
- Visual inspection: Inspected desktop PNGs (`1280×800`) for all changed/busiest steps (`2,3,4,5,6,7,8,9,10`) and phone PNG (`390×844` for step `6`); no overlaps, clipped text, or crossed tags. Deleted all `shots/caching--failure-modes-resilience--*.png` files afterward.

## 4. Open Doubts

- None. Note that in Step 7, the `≤10%` client retry budget assumes failure rate caps retries near base traffic (`20,000 q/s`) after stripping DB fallback retries; if all `20,000` were retried once by 10% of clients, transient load could briefly reach `~22,000 q/s` before load shedding.
