# Review: `databases/zero-downtime-migrations`

Independent review of `content/databases/lessons/zero-downtime-migrations.js` against `docs/REVIEW.md`, `docs/AUTHORING.md`, `notes/databases/plan.md`, `content/databases/facts/db-reference.json`, `content/databases/lab/README.md`, `content/databases/subject.js`, `normalization-keys.js`, `json-timeseries-patterns.js`, Modules 01–04 lessons, live PostgreSQL 17.12 verification, and desktop/phone screenshots.

## 1. Facts & Continuity Fixes

- **Defaults & PostgreSQL 17.12 live checks**: Verified `lock_timeout = 0 ms`, `statement_timeout = 0 ms`, `pg_locks`, `pg_blocking_pids`, `pg_index`, and `pg_stat_statements` against `content/databases/facts/db-reference.json` and an ephemeral `postgres:17-alpine` container (`PostgreSQL 17.12`):
  - `SHOW lock_timeout;` → `0`; `SHOW statement_timeout;` → `0`.
  - `pg_relation_filenode` stayed `16384` for `ADD COLUMN ... DEFAULT 'USD'` and `DEFAULT now()`, rewrote (`16384 → 16394 → 16400`) for `DEFAULT random()` and `ALTER COLUMN amount_cents TYPE BIGINT`, and stayed `16400` on `DROP COLUMN code`.
  - Lock modes verified in `pg_locks`: plain `CHECK` (`AccessExclusiveLock`), `CHECK ... NOT VALID` (`AccessExclusiveLock`, no scan), `VALIDATE CONSTRAINT` (`ShareUpdateExclusiveLock`), plain `FOREIGN KEY` (`ShareRowExclusiveLock`), and `SET NOT NULL` after validated `CHECK (ref IS NOT NULL)` (`0.456 ms` vs `18.802 ms` without prior `CHECK` on 500,000 rows).
  - Concurrent `SELECT` (`AccessShareLock`) + waiting `ALTER TABLE` (`AccessExclusiveLock`) + queued `SELECT` (`AccessShareLock`): `pg_blocking_pids(ddl_pid)` returned the reporting PID while `pg_blocking_pids(queued_pid)` returned the DDL PID.
- **#2 (`pg_blocking_pids` precision)**: Updated `# pg_blocking_pids() shows Report` in `Diagnostics (pg_locks)` → `# pg_blocking_pids(ddl) → Report` so it explicitly names the stalled DDL PID rather than implying a queued reader PID points directly past the DDL waiter.
- **#5 & Quiz Q2 (`CREATE UNIQUE INDEX CONCURRENTLY` pass 2 failure)**: Empirical testing on `postgres:17-alpine` confirmed pass 1 duplicate failure leaves `indisvalid = f, indisready = f` while a pass-2 failure (after `indisready = t` flips during pass 1) leaves `indisvalid = f, indisready = t` where reads ignore the index yet writes still update it. Updated #5 body (`If pass 2 aborts, an invalid index (pg_index.indisvalid = false) remains, ignored by reads yet still maintained by writes. Drop or rebuild that invalid index with CONCURRENTLY.`) and Q2 stem/explanation (`CREATE UNIQUE INDEX CONCURRENTLY ... fails on pass 2 due to a concurrent duplicate insert`).
- **#7 (`Batch fill` valid PostgreSQL SQL & vacuum horizon)**: `UPDATE ... WHERE id > $last LIMIT 2000` is invalid syntax in PostgreSQL (which lacks `LIMIT` on `UPDATE`). Replaced with `WHERE id IN (SELECT id ... LIMIT 2000)` (`+ WHERE id IN (SELECT ... 2000)` in `Keyset Backfill Loop`), and updated the third paragraph and `Autovacuum` sublabel/panel to note that short commits keep the vacuum horizon unpinned rather than implying autovacuum wakes after every 2,000-row batch.
- **#8, #9, #10 (Lock wait metric alignment & `SET NOT NULL` wording)**: Added `(2 ms lock, illustrative)` / `(2 ms, illustrative)` in #8, #9, and #10 so text matches `lockMs: 2`; replaced `"apply SET NOT NULL instantaneously"` in #9 with `"apply SET NOT NULL without a full scan (2 ms, illustrative)"`; updated #9 panel line `+ 2. CHECK NOT NULL (NOT VALID)` and `Lock Manager` sublabel (`SUE · scan skipped`); clarified #10 `DROP COLUMN` marks metadata dropped without rewriting the table.
- **Term continuity & `next` callout**: Verified 108 unique `<span class="term">` definitions across all 19 existing lessons in Modules 01–05 with 0 duplicates (`table rewrite`, `concurrent index build`, `not-valid constraint`, `expand and contract` in `zero-downtime-migrations`; prior `lock queue`, `table lock`, `autovacuum`, `dead tuple`, `vacuum horizon` reused un-termed). Verified #11 `next` callout matches `Physical & Logical Replication` (`content/databases/subject.js`).

## 2. Learnability, Glossary & Diagram Geometry Fixes

- **Glossary self-containment (`engine/digest.js`)**: Rewrote all four `<span class="term">` sentences (`table rewrite` in #3, `concurrent index build` in #5, `not-valid constraint` in #6, `expand and contract` in #8) to be standalone, context-free definitions without leading `"Instead,"` or `"4 ms, illustrative"` parentheticals, keeping lowercase term casing throughout.
- **Sentence & recap tightening**: Trimmed #11 Recap bullet 1 from 25 to 20 words. All 11 steps measure 51–100 body words, max sentence length 23 words, 0 em dashes, 0 straight quotes in prose.
- **#2 `Lock queue` cell state & `q2tx` routing (visual inspection)**: Removed premature `abort` strike-through on waiting `AE` (`cells: { 0: 'hot', '1-4': 'open' }`, reserving `abort` for #4 when `2s timeout` fires). Re-routed `q2tx` (`AS active`) from `fromCell: 4` (back of the stalled queue) to `fromCell: 0, toCell: 0` (Reporting BI's active `AS` at the front), and moved `blocked by AE` mark on `txTable` to slot 2 so link and mark labels never cross.
- **#3 `Rewritten heap` link & sublabel (visual inspection)**: Expanded `AE held for min` → `AE held for minutes`, moved `tx2new` from empty slot 5 to populated cell 3 (`fromCell: 3, toCell: 3`), and set `labelAt: 0.32` so `copy pages` sits cleanly in the gap above the moving packet and `Rewritten heap` title.
- **#4 & #7 marker spacing (visual inspection)**: In #4, spaced `traffic ok` to slot 3 (`mark(1, '2s timeout', ...)`, `mark(3, 'traffic ok', ...)`) so marks sit cleanly side-by-side without vertical stacking. In #7, moved `cursor id` from `mark(2, ...)` to `mark(3, ...)` so the boundary sits directly between completed `0-2` cells and pending `3-5` cells.

## 3. Quiz Changes

- **Q2**: Updated stem from `CREATE INDEX CONCURRENTLY ... aborts halfway due to a duplicate row` to `CREATE UNIQUE INDEX CONCURRENTLY ... fails on pass 2 due to a concurrent duplicate insert` and aligned `why` with pass-2 invalid index maintenance (`pg_index.indisvalid = false`).
- **Q1, Q3, Q4, Q5**: Verified scenario-based stems, single unambiguous answers, balanced option lengths (`65–104` chars across questions), varied answer positions (`[1, 3, 0, 2, 1]`), and accurate `why` explanations.

## 4. Verification

- `npm run validate -- databases/zero-downtime-migrations` → `1 lessons checked, 11 steps · 0 errors · 0 warnings`
- `npm run facts -- databases` → `756 mentions of known names · 0 names not in databases/facts/db-reference.json`
- `npm run content -- databases/zero-downtime-migrations --all` → `1 lesson · 0 likely mistakes (!) · 0 to review (·)`
- Term & prose audit across all 19 Modules 01–05 lessons → `108` total `<span class="term">` tags, `0` duplicates; `zero-downtime-migrations` steps 51–100 body words, max sentence 23 words.
- Screenshots inspected across steps 1–11 (`1440×900`) and step 5 (`390×844` phone), including re-inspection of all edited steps; `/tmp/shots-review-m05b` deleted afterwards.

## 5. Vitess & Neki Integration Addendum

- **#10 (`Contract`) & #11 (`Recap`)**: Noted automated shadow-table Online DDL across shards via **Vitess** (`VReplication`) and **Neki** (`Replicator`) using binlog or logical replication before atomic cutover.
- Verified with `npm run validate -- databases/zero-downtime-migrations` (`0` errors, `0` warnings), `npm run content -- databases/zero-downtime-migrations --all` (`0` `!`, `0` `·`), `npm run facts -- databases` (`0` unknown names), and Steps 10 & 11 screenshots (`shots/` cleaned).
