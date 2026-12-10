# Review: `databases/observability-tuning`

Independent review of `content/databases/lessons/observability-tuning.js` against `docs/REVIEW.md`, `docs/AUTHORING.md`, `docs/GROUND-TRUTH.md`, `notes/databases/plan.md`, `content/databases/facts/db-reference.json`, live PostgreSQL 17.12 (`postgres:17-alpine`) catalog inspection, and desktop/phone/dark screenshots.

## 1. Facts & Continuity Fixes

- **PostgreSQL 17.12 ground-truth verification**:
  - Confirmed against `content/databases/facts/db-reference.json` (`live-postgres-17.12` / `postgres-17.12-catalog-and-docs`) that `shared_buffers = 128 MiB`, `effective_cache_size = 4 GiB`, `work_mem = 4 MiB`, `maintenance_work_mem = 64 MiB`, `max_wal_size = 1024 MiB`, `checkpoint_timeout = 300 s`, `checkpoint_completion_target = 0.9`, `full_page_writes = on`, `track_io_timing = off`, and `log_min_duration_statement = -1 ms`.
  - Empirically queried `postgres:17-alpine` (`PostgreSQL 17.12`) catalog views to confirm PostgreSQL 17’s split between `pg_stat_checkpointer` (`num_timed`, `num_requested`, `write_time`, `sync_time`, `buffers_written`, …) and `pg_stat_bgwriter` (`buffers_clean`, `maxwritten_clean`, `buffers_alloc`, `stats_reset`), plus `pg_stat_activity` (`wait_event_type`, `wait_event`, `state`), `pg_stat_statements` (`total_exec_time`, `max_exec_time`, `calls`), `pg_stat_io`, and `pg_stat_database` (`blks_hit`, `blks_read`).
- **Metrics label (`Lock waits` → `Blocked waits`)**: Step 2 counts 14 blocked backends spanning `Lock: relation`, `LWLock: WALWrite`, and `IO: DataFileRead`, and Step 6 reduces waits `14 → 6` by eliminating `IO: DataFileRead` misses. Renamed metric `waits` from `'Lock waits'` to `'Blocked waits'` (and updated Step 2, 6, 7, 8 `changes` plus `backends` sublabels in Step 8 and `goldenSignalsScene`) so I/O waits are not mislabeled as lock waits.
- **#3 (Illustrative marking)**: Marked `700 s/min` in Step 3 as `(illustrative)` while trimming phrasing to stay under 25 words.
- **#7 (`full_page_writes` wording)**: Replaced `'Early checkpoints reset full_page_writes = on'` in Step 7’s callout (which sounded like resetting the GUC itself) with `'With full_page_writes = on, frequent checkpoints force full 8 KiB page images into WAL repeatedly, spiking disk I/O to 72%.'`
- **#8 (Checkpointer vs background writer precision)**: Clarified that `Checkpointer` paces dirty checkpoint buffers across `900 s × 0.9 = 810 s` while the background writer (`pg_stat_bgwriter`) handles ongoing LRU cleaning.
- **Verified continuity & exact `next` pointer**: Confirmed all 4 `<span class="term">` tags (`wait event`, `slow-query log`, `buffer cache hit ratio`, `checkpoint storm`) have 0 duplicates across all 173 terms in Modules 01–08. Verified exact `next` callout title (`Database Security, Encryption & Multi-Tenancy`) against `content/databases/subject.js` and `content/databases/lessons/security-multitenancy.js`.

## 2. Learnability, Glossary & Diagram Geometry Fixes

- **Glossary `sentenceAt` self-containment (`engine/digest.js`)**:
  - Step 5 (`buffer cache hit ratio`): Clarified `'from shared_buffers rather than disk'` while keeping the sentence at 23 words.
  - Step 7 (`checkpoint storm`): Replaced deictic `'This checkpoint storm...'` with standalone `'A checkpoint storm occurs when rapid writes exhaust max_wal_size, forcing back-to-back checkpoints and full_page_writes bursts that flood disk I/O.'`
- **#9 (`4 Signals` expansion)**: Expanded Step 9 from a 19-word fragment list into concise bullet explanations (`~64` words) describing what to monitor in `pg_stat_activity`, `pg_stat_database`/`pg_stat_io`, `pg_stat_checkpointer`/`pg_stat_replication`/`pg_replication_slots`, and `pg_locks`/`pg_stat_user_tables`.
- **Link-label packet collision fixes (desktop & phone inspection)**: Initial screenshots showed `[A]` and heavy-report dot packets colliding with link labels on `api2db`, `adm2db`, `buf2disk`, and `ckpt2disk` because labels sat on vertical elbow segments (`level: false`).
  - Aligned `api` to `y: 100` (matching `backends` `y: 108` + `toShift: -8`) so `api2db` is completely horizontal (`level: true`).
  - Shifted `api`/`admin` to `x: 90` and `pgZone` (`w: 208`) + internal nodes to `x: 356`, routing `adm2db` with `mid: 0.62, labelAt: 0.16` onto its outer horizontal segment.
  - Routed `buf2disk` (`mid: 0.24, labelAt: 0.8`) and `ckpt2disk` (`mid: 0.36, labelAt: 0.72`, `disk` at `x: 656, y: 412`) onto their horizontal exit legs so every label rides `-12 px` above its link with zero packet overlap and zero node/border overlap.

## 3. Quiz Changes

- **Q1–Q5 audit**: Verified all 5 questions test scenario diagnosis rather than bare parameter recall (`wait_event_type = IO`, `pg_stat_statements` `total_exec_time` vs outlier, 25% `shared_buffers` vs OS cache, `pg_stat_checkpointer` `num_requested >> num_timed`, N+1 SQL before knobs), with single unambiguous answers, balanced option lengths (`77–94` chars), varied answer indices (`[1, 2, 1, 0, 3]`), and accurate `why` text.

## 4. Verification

- `npm run validate -- databases/observability-tuning` → `1 lessons checked, 11 steps · 0 errors · 0 warnings`
- `npm run facts -- databases` → `1296 mentions of known names · 0 names not in databases/facts/db-reference.json`
- `npm run content -- databases/observability-tuning --all` → `1 lesson · 0 likely mistakes (!) · 0 to review (·)` (no `checks.ignore` needed)
- Screenshots inspected across desktop (`1440×900` all 11 steps before and after geometry edits, plus final prose steps `3, 5, 9`), phone (`390×844` all 11 steps initially, then `1, 3, 7`, plus final step `9`), and dark mode (`Step 7`); `/tmp/shots-review-m08b` removed afterwards.
