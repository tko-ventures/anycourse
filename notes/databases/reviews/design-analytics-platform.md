# Review: `databases/design-analytics-platform`

Independent review of `content/databases/lessons/design-analytics-platform.js` against `docs/REVIEW.md`, `docs/AUTHORING.md`, `docs/GROUND-TRUTH.md`, `notes/databases/plan.md`, `content/databases/facts/db-reference.json`, live PostgreSQL 17.12 (`postgres:17-alpine`) verification, and desktop/phone/dark screenshots.

## 1. Facts & Continuity Fixes

- **PostgreSQL 17.12 & PgBouncer ground-truth verification**:
  - Verified against `content/databases/facts/db-reference.json` and live `PostgreSQL 17.12` (`postgres:17-alpine`): `max_connections = 100`, `superuser_reserved_connections = 3`, `shared_buffers = 128 MiB` (`16384 × 8kB`), `statement_timeout = 0 ms`, `wal_level = replica`, `max_replication_slots = 10`, `max_slot_wal_keep_size = -1` (`MB` unit), `maintenance_work_mem = 64 MiB` (`65536 kB`), `pg_current_wal_lsn()`, `pg_replication_slots`, `pg_stat_statements`, `pg_stat_checkpointer`, `pg_wal`, `pg_dump`, and PgBouncer `pool_mode = session` (`transaction` recommended) with `default_pool_size = 20`.
  - Empirically confirmed on `PostgreSQL 17.12` that `SET LOCAL` scopes session variables inside `BEGIN...COMMIT` (returning empty `''` after `COMMIT`, handled safely with `nullif(current_setting(..., true), '')::int`), and `max_slot_wal_keep_size` has `sighup` context (using PG `MB`/`GB` suffixes).
- **#3 (`Front door`) & #6 (`Columnar OLAP`): cost transition rationale**: Explained why monthly cost drops from `$20k` to `$17k` in Step 3 (shrinking active indexes lets Meridian Pay downsize primary RAM) and from `$19k` to `$17k` in Step 6 (replacing the row-oriented warehouse with columnar Parquet).
- **#4 (`Logical CDC`): standalone glossary definition**: Rewrote the `<span class="term">change data capture</span>` sentence (`Continuous change data capture (CDC) streams committed row changes from the write-ahead log without querying OLTP.`) so it reads cleanly standalone in the Glossary.
- **#5 (`WAL guard`): PostgreSQL GUC unit & slot invalidation accuracy**: Changed `20480 MiB` → `20480MB` (`20 GiB`, illustrative) to match valid `postgresql.conf` GUC syntax (`MB` is binary mebibytes in PostgreSQL), and changed `"drops the stalled slot"` → `"invalidates the stalled slot and recycles WAL"` to match PostgreSQL 17 `wal_status = 'lost'` behavior and Quiz Q2.
- **#7 (`Vector RAM`) & #10 (`Full platform`): exact GUC names & buffer warmth phrasing**: Replaced invented abbreviations `maint_work_mem` (`vecPanel`) and `maint_mem ↑` (`vecReplica`) with `# maintenance_work_mem: 64 MiB` (`w: 224`) and `'HNSW · build RAM ↑'`. Replaced `"pinned in primary RAM"` with `"kept warm in primary RAM"` so OS/buffer cache locality is not confused with PostgreSQL buffer pins.
- **#8 (`RLS & alerts`): prose formatting**: Removed `<code>` from English phrase `row-level security` while keeping SQL syntax (`SET LOCAL`, `pg_stat_statements`, `pg_stat_checkpointer`, `pg_replication_slots`) in `<code>`.
- **Terms & exact `next` pointer**: Verified `<span class="term">change data capture</span>` (Step 4) and `<span class="term">HTAP</span>` (Step 9) are self-contained and do not duplicate any of the 173 terms in Modules 01–08. Verified Recap `{ kind: 'next' }` matches `content/databases/subject.js`: `When One Boring Database (or SQLite) Wins`.

## 2. Learnability & Diagram Geometry Fixes

- **Step 1 (`conn storm!` packet overlap)**: Moved `conn storm!` tag from `pg` bottom (where `pg2buf` exits downward with animated `fail` packets) to `workers` (`y: 170`), leaving `pg2buf` clear.
- **Steps 2 & 3 (`pg_dump` packet collisions)**: Set `heap2wh` `labelAt: 0.24` (Step 2) and `parts2wh` `labelAt: 0.34` (Step 3) so blue `batch` packets no longer land over `'00:00 pg_dump'` and `'00:00 dump'`; folded `6 ms p99` into `pg`’s `sub` (`'6 ms · covered idx'`) in Step 3 so `pg2parts` is unobstructed.
- **Steps 4 & 5 (`parts2cdc` & `cdcLog` clearance)**: Lowered `cdcLog` (`y: 342 → 356`), moved Step 4’s `'5 s lag'` mark to `'bottom'`, and set `parts2cdc` `mid: 0.55, labelAt: 0.62` so `'pg_wal'` clears the `Primary OLTP` zone border and incoming packets do not overlap `'5 s lag'`.
- **Steps 6–11 (`pool` label clearance, `pg` bottom tag, and crossing `vec2sec` removal)**:
  - Shifted `pgbouncer` (`x: 266 → 262`) and `pg` / `vecReplica` (`x: 464 → 468`) to widen the `pool2pg` gap from `42 px` to `50 px`, giving `'pool'` clean clearance from `PostgreSQL 17.12`’s left border.
  - Folded `5 ms p99` / `slot capped` into `pg`’s `sub` (`'5 ms · RAM safe'`, `'5 ms · RLS + KMS'`, `'5 ms · slot capped'`) so `pg2vec` (`WAL repl`) is never crossed by a bottom tag.
  - Removed the unused static `vec2sec` (`lag`) link in Steps 8–11 that crossed `pg2cdc` (`CDC`), moved `secOps` to `(702, 46)` (`w: 184`), and routed `pg2sec` (`label: 'SLAs'`, `mid: 0.18, labelAt: 0.68`, `speed: 95`) so `'CDC'` sits in open space and `'SLAs'` stays clear of the `meta` diamond.

## 3. Quiz Changes

- **Q1**: Replaced unrealistic option 2 (`Disable shared_buffers caching so serverless workers share one OS pipe directly`) and option 3 (`Set maintenance_work_mem to 2 GiB so all 2,000 backend processes merge locks faster`) with realistic misconceptions referencing nightly dumps without pooling and raising `work_mem` / `VACUUM FULL` without partitioning.
- **Q2**: Replaced option 1 (`switches to running nightly pg_dump snapshots automatically`) with `'Checkpoint cleans unconsumed WAL from pg_wal every 300 s, dropping CDC rows'`.
- **Q3**: Replaced OLTP-touching distractors in options 1–3 with realistic analytical/lakehouse misconceptions (`covering B+Tree index on every column inside the object store`, `caches all 40,000 MiB uncompressed in CPU L1`, `CDC logical replication pre-aggregates daily revenue inside pg_wal`).
- **Q4**: Replaced option 3 (`Store vector indexes in Parquet files...`) with `'Place HNSW on the primary with higher shared_buffers and rotate KMS keys per query'`.
- **Q5**: Replaced option 0 (`Lower statement_timeout to 10 ms on OLAP...`) with `'Switch from 5 s micro-batches to 100 ms streaming writes into uncompacted NVMe blocks'`.
- Verified answer indices `[1, 2, 0, 1, 3]`, balanced option lengths (`68–89` chars), and accurate `why` explanations.

## 4. Verification

- `npm run validate -- databases/design-analytics-platform` → `1 lessons checked, 11 steps · 0 errors · 0 warnings`
- `npm run facts -- databases` → `1479 mentions of known names · 0 names not in databases/facts/db-reference.json`
- `npm run content -- databases/design-analytics-platform --all` → `1 lesson · 0 likely mistakes (!) · 0 to review (·)`
- Digest/text audit → Steps 1–10 body words `65–90` (recap `106`), max sentence `24` words, `0` em dashes, `0` unintended straight quotes, both glossary terms verified self-contained.
- Screenshots inspected across desktop (`1440×900` all 11 steps initially, then updated Steps `1, 2, 3, 4, 5, 7, 8, 9, 10`), phone (`390×844` all 11 steps initially, then `8, 10`), and dark mode (`1, 5, 8, 10`); `/tmp/shots-review-m09a` removed afterwards.
