# Review: `databases/sql-antipatterns`

Independent review of `content/databases/lessons/sql-antipatterns.js` against `docs/REVIEW.md`, `docs/AUTHORING.md`, `notes/databases/plan.md`, `content/databases/facts/db-reference.json`, `content/databases/lab/README.md`, `content/databases/lab/init.sql`, earlier Modules 01–03 lessons (`index-design`, `specialized-indexes`, `query-planner`, `joins-aggregations`), PostgreSQL 17.12 container tests, and desktop/phone screenshots.

## 1. Facts & Continuity Fixes

- **#1 & #7 (Schema continuity): `SELECT id, amount, created_at` → `SELECT tx_id, amount_cents, created_at`**. Aligned `transactions` column names in #1 and #7 `sqlPanel` with #5 (`(created_at, tx_id)`), `index-design`, `joins-aggregations`, and `content/databases/lab/init.sql`.
- **#6 & #7 (Sargability & `SELECT *` bridge): `WHERE merchant_id = $1 AND EXTRACT(...)` / `idx_tx_seek` → `SELECT * FROM transactions WHERE EXTRACT(YEAR FROM created_at) = 2026` / `idx_tx_created`**. Verified on `postgres:17-alpine` (`PostgreSQL 17.12`):
  - When a table only has `(merchant_id, created_at DESC)`, even a sargable `WHERE created_at >= '2026-01-01' AND created_at < '2027-01-01'` without `merchant_id` still falls back to `Seq Scan on tx` because of the leftmost prefix rule (`index-design`).
  - With an index on `(created_at) INCLUDE (tx_id, amount_cents)` (`idx_tx_created`), `WHERE EXTRACT(YEAR FROM created_at) = 2026` falls back to `Seq Scan on tx`, whereas the bare-column half-open range runs `Index Only Scan using idx_tx_created_inc` (`Heap Fetches: 0`).
  - Added `SELECT * FROM transactions` to #6’s `sqlPanel` so #7’s `"Also drop SELECT *"` follows directly from #6.
- **#8 (`plan_cache_mode = auto`): verified custom-to-generic switch on `PostgreSQL 17.12`**. Tested `PREPARE dash_q (int)` with skewed tenant counts (`95,000` vs `5,000`): executions 1–5 recorded `custom_plans = 5`, execution 6 switched to `generic_plans = 1` (`Seq Scan` even for `dash_q(5)`), and `SET plan_cache_mode = force_custom_plan` restored `Index Only Scan` for `dash_q(5)`. Updated #8 `sqlPanel` line 4 (`# runs 1-5 custom, 6+ generic plan` → `# 1-5 custom, 6+ generic if cheaper`).
- **#9 (`Generic trap`): `4.99M skipped` → `~5M rows skipped` and PgBouncer wording**. Since `5,000,000 − 50 = 4,999,950` rounds to `5M` (matching the `ROWS SKIPPED 5M` metric chip), updated `heapLog` sublabel from `4.99M skipped` to `~5M rows skipped`. Clarified the PgBouncer transaction-pooling callout (`drops session-level prepared statements across backend swaps unless protocol-level statement caching is explicitly configured`).
- **#10 (`recapScene`): keyset parameter numbering `($1, $2)` → `($2, $3)`**. Updated #10 `sqlPanel` (`+ keyset (ts, tx_id) < ($2, $3)`) to match #5 and #10’s takeaway bullet (`$1` is `merchant_id`). Added `~ Fast SQL Checklist summarizes fixes` to #10 `changes`.
- **Ground truth & continuity checks**: Confirmed `plan_cache_mode` (`auto`), `pg_toast` (`> ~2 KiB`), `pg_stat_statements`, `shared_buffers` (`128 MiB`), and `default_statistics_target` (`100`) against `content/databases/facts/db-reference.json`. Verified no re-wrapping of earlier Modules 01–03 Glossary terms (`sequential scan`, `composite index`, `selectivity`, `covering index`, `index-only scan`, `visibility map`, `full-text index`, `query planner`, `cardinality`, `extended statistics`, etc.), and verified #10’s `next` callout matches `ACID, Locks & Deadlocks` (`content/databases/subject.js`).

## 2. Learnability, Glossary & Diagram Geometry Fixes

- **#5 (`Keyset pagination` → `keyset pagination`)**: Rewrote the defining sentence (`'Instead of counting offsets, <span class="term">keyset pagination</span> filters on the last seen sort keys so an index seeks directly to the next page.'`, 23 words) so Glossary casing matches all other non-acronym terms across the course.
- **#8 (`plan cache` Glossary self-containment)**: Replaced anaphoric `"stores that compiled query plan"` with `"stores a prepared statement’s compiled query plan"` so the extracted Glossary sentence stands on its own.
- **#1, #4, #5, #10 (`idxLog` → `heapLog` cell alignment, visual inspection)**:
  - **#1**: `i2h` previously linked cell `1` (`A`) to cell `1` (`C`), landing on a non-matching merchant; set `fromCell: 2, toCell: 2` (`A` → `A`).
  - **#4**: Set `i2h` `fromCell: 0, toCell: 0` (`A` → `A`), keeping `discard` cleanly separated from `keep 20` at slot 4.
  - **#5**: `i2h` previously left dimmed slot `1` (`A`) for non-hot cell `1` (`C`); set `fromCell: 4, toCell: 4` so the arrow drops directly from `seek anchor` slot `4` (`A`) to hot slot `4` (`A`).
  - **#10 (`recapScene`)**: `idxLog` used `MIX_IDX_KEYS` (`['A', 'A', 'B', 'C', 'D']`, highlighting `'D'` at slot 4 while querying tenant `'E'`), and `i2h` linked slot `1` (`A`) to slot `1` (`A`) instead of highlighted `'E'` (slot 3). Switched `idxLog` to `RECAP_IDX_KEYS = ['A', 'B', 'C', 'D', 'E']` (`cells: { 4: 'hot' }`) and `i2h` to `fromCell: 4, toCell: 3` (`E` → `E`).
- **#6, #7, #9 (Link labels & zone spacing, visual inspection)**:
  - **#7**: `'0 fetches'` touched the bottom border of `COVERING INDEX (INCLUDE)`. Adjusted `idxZone` (`y: 116, h: 184`), `idxLog` (`y: 130`), `heapZone` (`y: 376, h: 216`), `heapLog` (`y: 332`), and `i2h` (`labelAt: 0.48`) so `'0 fetches'` floats centered in the aisle and `'TOAST skipped'` keeps clean margin inside `heapZone`.
  - **#6 & #9**: Moved `d2h` `labelAt` to `0.78` so `'seq scan'` sits on the horizontal segment instead of straddling the bottom elbow corner.

## 3. Quiz Changes

- **Q1**: Replaced unrealistic `OFFSET 50 LIMIT 1` distractor with a plausible read-replica misconception (`'Route the 50-query merchant loop to a read replica to keep primary CPU load near zero'`, 85 chars), tightened Option 0 (`'Raise shared_buffers so all 50 individual merchant lookups stay cached in RAM cleanly'`, 85 chars), and expanded `why` to explain why caching RAM pages or routing to replicas still pays 51 round trips.
- **Q2**: Replaced less realistic engine-magic distractors (`pg_toast` page caching, `hash index` conversion) with Module-03-grounded misconceptions (`internal B+Tree nodes` row counts, `MVCC tuple visibility` skipping, `plan cache` page caching) at balanced lengths (`92–100` chars).
- **Q3**: Corrected stem index from `(merchant_id, created_at DESC)` to `(created_at)` so rewriting `EXTRACT(YEAR FROM created_at) = 2026` as a bare-column range genuinely fixes the sequential scan under PostgreSQL 17.12’s leftmost prefix rule; balanced options (`92–96` chars).
- **Q4 & Q5**: Verified unambiguous single right answers, realistic distractors (`84–92` chars), varied `answer` indices (`[2, 0, 3, 1, 2]`), and accurate `why` explanations.

## 4. Verification

- `npm run validate -- databases/sql-antipatterns` → `1 lessons checked, 10 steps · 0 errors · 0 warnings`
- `npm run facts -- databases` → `524 mentions of known names · 0 names not in databases/facts/db-reference.json`
- `npm run content -- databases/sql-antipatterns --all` → `1 lesson · 0 likely mistakes (!) · 0 to review (·)`
- Digest & prose check → all 10 steps 59–71 body words, max sentence length 13–24 words (≤ 25), 0 em dashes, 0 straight quotes in prose, all 5 `<span class="term">` Glossary entries (`N+1 query`, `keyset pagination`, `sargable`, `prepared statement`, `plan cache`) verified self-contained.
- Screenshots inspected across steps 1–10 (`1440×900`, including re-inspection of steps 1, 4, 5, 6, 7, 8, 9, 10 after final edits) and step 5 (`390×844` phone); `/tmp/shots-review-m03c` deleted afterwards.
