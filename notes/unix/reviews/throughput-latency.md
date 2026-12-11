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
