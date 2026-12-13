# Review: `unix/throughput-latency`

Independent review of `content/unix/lessons/throughput-latency.js` against `docs/REVIEW.md`, `docs/AUTHORING.md`, `notes/unix/plan.md`, `content/unix/facts/unix-reference.json`, `taoup.pdf`, and desktop/phone screenshots.

## 1. Facts & Continuity Fixes

- **#2 vs Q1 wording alignment**: Step 2 previously stated `"The 20th thumbnail waits 20 × 125 = 2,500 ms"` (panel: `"item 20 wait 20 x 125 = 2500 ms"`), whereas Quiz Q1's `why` accurately notes `"Item 20 waits 19 × 125 ms in the queue before its own 125 ms upload starts"` (total end-to-end latency = `20 × 125 = 2,500 ms`). Updated Step 2 to `"The 20th thumbnail finishes at 20 × 125 = 2,500 ms"` (panel: `"item 20 total 20 x 125 = 2500 ms"`).
- **Verified arithmetic & TAOUP citations**:
  - **#1**: `5 + 120 = 125 ms`, `1,000 / 125 = 8 items/s`.
  - **#3**: `16 × 5 = 80 ms` + `170 ms` = `250 ms`, `16 / 0.25 = 64 items/s`, 20-item burst clears in `400 ms` (`250 ms` for 16 + `150 ms` for 4).
  - **#4**: `5 + 300 + 120 = 425 ms`.
  - **#5**: `8 / 0.125 = 64 items/s`, lone edit `125 ms`.
  - **#7**: `64 / 0.20 = 64 × 5 = 320 items/s` (80% hit rate).
  - **#8**: `0.80 × 20 = 16` stale hits.
  - Verified TAOUP Ch. 12 (pp. 331–334) strategies (batching, overlapping, caching) and `next` callout to `Composable Toolchains & Dependency DAGs`.

## 2. Learnability, Glossary & Visual Check

- **Glossary uniqueness & style**: Verified all 4 `<span class="term">` terms (`Latency` #1, `Throughput` #1, `batching` #3, `overlapping` #5) are unique against Modules 01–06 and earlier Module 07 lessons. All steps `56–72` body words, max sentence length `25` words, 0 em dashes, 0 straight quotes.
- **Visual inspection**: All 10 desktop steps (`1440x900`) and Step 7 (`--dark --size 390x844`) read cleanly with clear packet animations and no label/node collisions.

## 3. Quiz Review

- **Q1–Q4**: Verified scenario grounding, balanced option lengths (`59–75` chars), varied `answer` indices (`[1, 0, 2, 1]`), and accurate `why` explanations.

## 4. Verification

- `npm run validate -- unix/throughput-latency` → `0 errors · 0 warnings`
- `npm run content -- unix/throughput-latency --all` → `0 likely mistakes (!) · 0 to review (·)`
- `npm run facts -- unix` → `0 names not in unix/facts/unix-reference.json`
- Inspected all 10 steps (`1440x900`), Step 7 (`--dark --size 390x844`), and re-verified Step 2 after edit; temporary PNGs deleted from `shots/`.

## Second-Pass Review Fixes (2026-12-13)

Applied all findings from `notes/unix/second-pass/m07.md`:

- **#6, #7, & Q3 (Little's Law consistency for 64 in-flight at 40 items/s)**: Fixed impossible `900 ms` P99 latency under 64 in-flight uploads (`64 / 40 = 1.6 s` mean latency). Updated Step 6 body (`mean 1.6 s`, `about 2,000 ms` P99), metric (`p99Ms: 2000`), `changes`, trace panel (`! 64 -> 40 items/s (mean 1.6 s)` and `! P99 spikes 125 -> ~2,000 ms`), Step 7 `changes` (`2,000 → 125 ms`), and Q3 stem (`about 2,000 ms`).
- **#1 (TAOUP Ch. 12 citations & low-latency-first rule)**: Replaced Step 1 callout's attribution of batching/overlap/caching to the Rule of Optimization with accurate TAOUP Ch. 12 citations (`p. 328` measure before optimizing; `p. 332` three latency-reduction strategies: batching, overlap, and caching). Added TAOUP Ch. 12 `p. 331`'s rule of thumb (`design for low latency first; avoid round trips`) to Step 1 body.
- **Summary, #3, #4, & #8 (Framing & caching tradeoffs)**: Updated lesson `summary` and Step 3/4 framing to show how batching cuts burst latency (`2,500 → 400 ms`) by sharing round trips while flush timers add single-item wait latency under light load. Updated Step 8 callout to note TAOUP Ch. 12 (`pp. 333–334`)'s warning that caches violate SPOT (single point of truth), are hard to keep coherent, and should prompt asking whether a cache is needed first.
- **Verification**:
  - `npm run validate -- unix/throughput-latency` → `10 steps · 0 errors · 0 warnings`
  - `npm run facts -- unix` → `619 mentions of known names · 0 names not in unix/facts/unix-reference.json`
  - `npm run content -- unix/throughput-latency --all` → `1 lesson · 0 likely mistakes (!) · 0 to review (·)`
  - Visual inspection passed for desktop (`1440×900`) Steps 1, 6, 7, 8, 9 and phone (`390×844` dark) Step 6; temporary `shots/unix--throughput-latency--*.png` files deleted.
