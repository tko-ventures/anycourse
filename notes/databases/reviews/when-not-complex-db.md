# Review: `databases/when-not-complex-db`

Independent review of `content/databases/lessons/when-not-complex-db.js` (Lesson 35 of 35, final lesson of `databases`) against `docs/REVIEW.md`, `docs/AUTHORING.md`, `docs/GROUND-TRUTH.md`, `notes/databases/plan.md`, `content/databases/facts/db-reference.json`, live `SQLite 3.51.0` CLI verification, and desktop, phone (`390×844`), and dark-mode screenshots.

## 1. Facts & Continuity Fixes

- **SQLite 3.51.0, PostgreSQL 17.12 & PgBouncer ground-truth verification**:
  - Verified against `content/databases/facts/db-reference.json` and local `sqlite3 3.51.0` CLI (`2025-06-12`): `PRAGMA page_size = 4096` (`4096 B`), `PRAGMA journal_mode = delete`, `PRAGMA synchronous = 2` (`FULL`; `1` = `NORMAL` in `WAL`), `PRAGMA foreign_keys = 0` (`OFF` per connection), `PRAGMA busy_timeout = 0` ms (`SQLITE_BUSY`), `PRAGMA wal_autocheckpoint = 1000` pages, `PRAGMA cache_size = 2000` pages, and `PRAGMA auto_vacuum = 0`.
  - Verified `PostgreSQL 17.12` and `PgBouncer` reference entries in `db-reference.json`: `shared_buffers = 128 MiB`, `wal_level = replica`, `pg_basebackup`, `pg_trgm`, `pgvector`, `pool_mode = session` (`transaction` recommended), and `default_pool_size = 20`.
- **#3 (`One PG 17`): `changes` precision & panel clarity**:
  - Updated Step 3 `changes` to name the drawn `PostgreSQL 17.12 zone (PostgreSQL 17.12, Built-in capabilities)` instead of `(PG 17 Primary, Built-in capabilities)`, and normalized `$12,000 → $350`. Updated `pgFeatures` line 4 (`+ 1 backup & ACID snapshot` → `+ 1 backup & ACID txns`).
- **#5 (`SQLite traps`) & Q2: empirical SQLite 3.51.0 `delete`-mode locking & invalid `BEGIN WRITE` syntax**:
  - Tested `BEGIN WRITE;` on `sqlite3 3.51.0` → `Error: in prepare, near "WRITE": syntax error` (SQLite supports `BEGIN [DEFERRED | IMMEDIATE | EXCLUSIVE]`). Replaced `Writer Conn` sublabel `'BEGIN WRITE'` with `'COMMIT / flush'`.
  - Empirically tested two-connection `delete`-mode locking on `sqlite3 3.51.0`: an uncommitted `BEGIN IMMEDIATE` (`RESERVED`) allows concurrent `SELECT`, whereas escalating to `EXCLUSIVE` during `COMMIT` / cache-spill blocks `SELECT` with `database is locked` (`SQLITE_BUSY`), and open `SHARED` reads block `COMMIT`. Refined Step 5 (`blocks readers during every write` → `blocks readers during write commits`), Q2 stem (`during writes` → `during write commits`), and Q2 `why` (`during write commits`).
- **#9 (`Compare`) & `comparisonScene`: unmeasured `90%+` claim & PgBouncer phrasing**:
  - Replaced unmeasured `90%+` in Step 9 (`covers 90%+ of multi-container SaaS workloads`) and `comparisonScene` (`90%+ SaaS` / `90%+ SaaS fit`) with `most` (`fits most multi-container SaaS workloads` / `most SaaS` / `most SaaS fit`), matching Step 10 (`One boring PostgreSQL 17.12 fits most SaaS apps`) and labeling `$350/mo` as `(illustrative)`.
  - Clarified `PgBouncer, a streaming standby, and PITR stay built in` → `Pair it with PgBouncer, a streaming standby, and PITR backups` so PgBouncer is not misread as a built-in PostgreSQL feature rather than a companion pooler.
- **Continuity, Glossary terms & Final-lesson recap**:
  - Verified all 179 `<span class="term">` tags across all 35 lessons are unique (`0` duplicates, including Lesson 33’s `Reconciliation`, `Settlement finality`, Lesson 34’s `change data capture`, `HTAP`, and Lesson 35’s `Polyglot persistence`, `embedded database`).
  - Verified Step 10 (`recap`) uses `<ul class="takeaways">`, points back cleanly to Lesson 1 (`Why Databases Exist`, exact title in `content/databases/subject.js`), and has **no** `{ kind: 'next', ... }` callout because `when-not-complex-db` is the final lesson in `databases`.

## 2. Learnability, Glossary & Diagram Geometry Fixes

- **#4 (`SQLite 3.51`): `sql2disk` routing clear of `< 1 ms read` tag**:
  - `sql2disk` previously dropped straight down at `x = 576`, running behind the `< 1 ms read` tag pill (`x ≈ 539–613`) and crowding the `4 KiB` label. Added `fromShift: 64, toShift: 64` (`x = 640`) so the `4 KiB` link sits cleanly beside the tag without overlap.
- **#6 (`SQLite WAL`): `db2wal` arrowhead overlap with `autochk 1000 pgs`**:
  - Visual inspection of desktop and dark-mode Step 6 showed `db2wal` (`toSide: 't'`) entering `walLog` at `x = 578` directly over the `autochk 1000 pgs` sublabel (`x ≈ 503–588`) and behind the `1 ms p99` tag. Routed `db2wal` with `fromShift: 60, toCell: 4` (`x = 638`), clearing both the `1 ms p99` tag and the `-wal` / `autochk 1000 pgs` text while pointing into the newest WAL frame (`E`).
- **Prose & Glossary extraction (`engine/digest.js`)**:
  - Confirmed all 10 steps fall within `68–86` words (`107` in recap), `0` sentences exceed `25` words (`maxSentWords` `19–25`), `0` em dashes, `0` unintended straight quotes, and both `<span class="term">` definitions (`Polyglot persistence` in Step 1, `embedded database` in Step 4) extract cleanly as standalone glossary sentences.

## 3. Quiz Changes

- **Q2**: Aligned stem and `why` with SQLite `delete`-mode commit/flush locking (`during write commits`).
- **Q4**: Replaced off-topic PostgreSQL distractor (`PostgreSQL forbids running JSONB queries unless data lives on an NFS network filesystem`) with a realistic SQLite-on-NFS misconception (`NFS slows SQLite only by adding network latency while locking and WAL remain corruption-free`, 92 chars, matching `87 / 88 / 93 / 92`).
- **Q5**: Tightened the right answer (`Stream committed WAL via logical CDC to a read replica or columnar OLAP store for BI scans` → `Offload BI scans to a streaming read replica or stream logical CDC into a columnar OLAP store`, 92 chars) so physical read replicas and logical CDC to OLAP are not conflated.
- **Q1 & Q3**: Verified unambiguous single right answers, balanced option lengths (`88–98` and `88–104` chars), varied `answer` indices (`[1, 3, 0, 2, 1]`), and accurate `why` explanations.

## 4. Verification

- `npm run validate -- databases/when-not-complex-db` → `1 lessons checked, 10 steps · 0 errors · 0 warnings`
- `npm run facts -- databases` → `1481 mentions of known names · 0 names not in databases/facts/db-reference.json`
- `npm run content -- databases/when-not-complex-db --all` → `1 lesson · 0 likely mistakes (!) · 0 to review (·)` (no `checks.ignore` needed)
- `sqlite3 3.51.0` empirical check: verified `page_size = 4096`, `journal_mode = delete`, `synchronous = 2`, `foreign_keys = 0`, `busy_timeout = 0`, `wal_autocheckpoint = 1000`, `cache_size = 2000`, `auto_vacuum = 0`, `BEGIN WRITE;` syntax error, and two-connection `delete` vs `WAL` lock behavior.
- Screenshots inspected across desktop (`1440×900` all 10 steps before and after edits), phone (`390×844` all 10 steps initially plus Step 6 after edits), and dark mode (Step 6 before and after edits); `/tmp/shots-review-m09b` deleted afterwards (`shots/` untouched).

## 5. Vitess & Neki Integration Addendum

- **#8 (`Ladder`) & #10 (`Recap`)**: Distinguished Rung 4 options between sharding unmodified engines (**Vitess**, **Neki**) for shard-local ACID vs Raft-backed distributed SQL for global multi-region active-active writes; also added the **Sharded Proxy (Vitess / Neki)** row to `content/databases/pages/cheatsheet.js`.
- Verified with `npm run validate -- databases/when-not-complex-db` (`0` errors, `0` warnings), `npm run content -- databases/when-not-complex-db --all` (`0` `!`, `0` `·`), `npm run facts -- databases` (`0` unknown names), and Step 8 + `databases/cheatsheet` screenshots (`shots/` cleaned).
