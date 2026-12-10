# Review: `databases/acid-locking`

Independent review of `content/databases/lessons/acid-locking.js` against `docs/REVIEW.md`, `docs/AUTHORING.md`, `notes/databases/plan.md`, `content/databases/facts/db-reference.json`, `content/databases/lab/README.md`, earlier Modules 01–03 lessons, live PostgreSQL 17.12 verification, and desktop/phone screenshots.

## 1. Facts & Continuity Fixes

- **Defaults & PostgreSQL 17.12 / InnoDB 8.4 verification**: Verified `deadlock_timeout = 1 s (1000 ms)`, `lock_timeout = 0 ms`, `pg_locks`, `pg_blocking_pids`, `pg_wal`, `innodb_deadlock_detect = ON`, and `innodb_lock_wait_timeout = 50 s` against `content/databases/facts/db-reference.json` and `postgres:17-alpine` (`SHOW deadlock_timeout;` → `1s`, `SHOW lock_timeout;` → `0`).
- **#1 & #2 (`pg_wal` clarity & WAL flow origin)**: Clarified #1 body (`"Both updates change A ($400) and B ($300) in the buffer pool and write pg_wal records, awaiting COMMIT."`) so it matches `# COMMIT awaiting WAL sync` and `uncommitted` / `pending` in the diagram instead of implying replies precede `COMMIT`. Fixed #1 and #2 `wal` flows (`['p2d', 'd2w']` → `['d2w']`) so WAL records originate from `DB Engine` rather than `Payment API`, and updated #2 callout (`commit marker` → `commit record (C)`).
- **#6 & #10 (Canonical lock ordering SQL accuracy)**: `ORDER BY account_id ASC` alone in PostgreSQL does not acquire row locks on a plain `SELECT`, and `UPDATE` does not support `ORDER BY`. Updated #6 body, #6 `Canonical Lock Order` panel, #10 recap bullet, and Quiz Q4 option/explanation to `SELECT ... ORDER BY account_id FOR UPDATE` (`SELECT ... ORDER BY id FOR UPDATE` in the panel).
- **#7, #10 & Quiz Q2 (Forward term continuity)**: Replaced `tuple` (`defined in mvcc-snapshots` #4) and `relation` with `row` / `table` in #7 (`"Row locks only protect individual rows, whereas schema changes acquire a table lock across the entire table."`), #10 recap bullet 2, and Quiz Q2 `why`. Verified no re-wrapping of any Module 01–03 terms, and confirmed #10’s `next` callout names `MVCC: Readers Never Block Writers` (`content/databases/subject.js`).
- **#4 & #7 (Wait time metrics grounded in text)**: Explicitly noted `(500 ms elapsed, illustrative)` in #4 and `(already waiting 3,500 ms, illustrative)` in #7 so the `Wait time` metric values align directly with the text.
- **#8 & #9 (`Active txns` arithmetic consistency)**: In #8 (`Lock queue`), `lockQueue` shows 5 transactions (`1 Report + 1 ALTER + 3 blocked SELECTs`), with `4` blocked (`1 ALTER + 3 SELECTs`). Corrected `Active txns` from `6` to `5` in #8 (`Active txns 3 → 5`) and #9 (`Active txns 5 → 4`, when `ALTER` aborts via `lock_timeout = '2s'`), matching `txns: 4` in #9/#10. Added quotes in #9’s `Safe DDL Guardrails` panel (`+ SET lock_timeout = '2s' (def 0)`) to match valid SQL syntax in the body.

## 2. Learnability, Glossary & Diagram Geometry Fixes

- **Glossary self-containment (`engine/digest.js`)**: Rewrote #3 `row lock` sentence (`"To stop lost updates, the database grants an exclusive row lock that guards one row until commit or rollback."`) to remove the scenario-specific `Tx 1` reference. All 5 `<span class="term">` entries (`ACID`, `row lock`, `deadlock`, `table lock`, `lock queue`) are self-contained, lowercase except the acronym `ACID`, ≤ 23 words, and distinct from Modules 01–03.
- **Steps 1–10 `accounts` label vs top `marks` (visual inspection)**: `accounts` previously used `labelAt: 'top'` with `sub: 'balance_cents >= 0'` and top `marks`, causing every top mark stem (`uncommitted`, `committed`, `Tx1 lock`, `Tx1 holds` / `Tx2 holds`, `Tx1 ok`, `1st: A` / `2nd: B`, `relation lock`, `frozen behind AE`, `AS shared`) to cut through the `accounts` label and subtext. Switched `accounts` to default left labels (`x: 696`, aligned cleanly above `pgWal` and `lockQueue` at `x: 681`) and adjusted left cast (`x: 84`), `db`/`locks` (`x: 330`), and `dbZone` (`x: 515, w: 558`) so all top marks and link labels sit with clean margin inside `dbZone`.
- **Steps 7–10 `migrator` vertical alignment & `q2a` routing (visual inspection)**: Aligned `migrator` to `y: 256` (matching `locks`) so `m2l` (`ALTER (AE)`, `ALTER waits`, `2s timeout`) renders strictly level with its label floating above packets instead of colliding (`ALTE◆(AE)`, `2s t■eout`). In #7 placed `Report` and `ALTER waits` on `'bottom'` with `q2a` (`fromCell: 0, toCell: 0`), and in #8–#10 routed `q2a` via `fromCell: 4, toCell: 4` so the link never crosses `Report`, `ALTER`, or `2s timeout` marks.

## 3. Quiz Changes

- **Q1**: Updated option 1 to `'Atomicity rolls back A to its prior balance because no COMMIT record was synced'` (79 chars, balanced against 83–87 chars) so the answer remains strictly accurate regardless of buffer pool steal writes.
- **Q2**: Replaced `specific tuple` with `specific row` in `why` to respect term order before `mvcc-snapshots`.
- **Q4**: Updated option 1 (`'Lock accounts in ascending key order using SELECT ... ORDER BY account_id FOR UPDATE'`, 86 chars) and `why` to require `FOR UPDATE` alongside `ORDER BY`.
- **Q3 & Q5**: Verified unambiguous single right answers, realistic distractors, balanced option lengths (`75–88` chars), and varied `answer` indices (`[1, 2, 0, 1, 3]`).

## 4. Verification

- `npm run validate -- databases/acid-locking` → `0 errors · 0 warnings` (10 steps)
- `npm run facts -- databases` → `670 mentions of known names · 0 names not in databases/facts/db-reference.json`
- `npm run content -- databases/acid-locking --all` → `0 likely mistakes (!) · 0 to review (·)`
- Digest & prose check → all 10 steps 44–85 body words, 0 sentences > 25 words, 0 em dashes, 0 straight quotes in prose, all 5 `<span class="term">` entries verified self-contained.
- Screenshots inspected across steps 1–10 (`1440×900`) and step 8 (`390×844` phone), re-verified after all edits; `/tmp/shots-review-m04a` deleted afterwards.
