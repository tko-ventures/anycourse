# Review: `databases/wal-crash-recovery`

Independent review of `content/databases/lessons/wal-crash-recovery.js` against `docs/REVIEW.md`, `docs/AUTHORING.md`, `notes/databases/plan.md`, `content/databases/facts/db-reference.json`, `content/databases/lab/README.md`, Module 01 lessons (`why-databases`, `pages-buffer-pool`, `btrees`, `lsm-trees`), and desktop/phone screenshots.

## 1. Facts & Continuity Fixes

- **#3 (Flush pages): `disk seeks` → `random writes`**. Replaced mechanical HDD wording (`disk seeks`) with `random writes` because the diagram and scenario model `NVMe SSD`.
- **#6 (fsync gate): `page_lsn` consistency across #5 → #6 → #7**. Step 6’s `pg_wal` showed records `100` (`A`), `101` (`B`), and `102` (`A`), while RAM frame `A` still displayed `p_lsn 100`. Updated frame `A`’s mark in #6 to `p_lsn 102`, added the corresponding update note in #6 body and `changes`, so #5 (`100`/`101`) → #6 (`102`/`101`, `synced 103`) → #7 (replaying `100..102`, `page_lsn = 102`) are strictly consistent.
- **Ground truth & continuity checks**: Verified `synchronous_commit` (`on`), `wal_sync_method` (`fdatasync`), `wal_segment_size` (`16777216 B` / 16 MiB), `commit_delay` (`0`), `commit_siblings` (`5`), `fsync` (`on`), `pg_current_wal_lsn`, `wal_buffers`, `innodb_flush_log_at_trx_commit` (`1`), `PRAGMA journal_mode` (`delete` default; `wal` tested live on `sqlite3` `3.51.0`), and `PRAGMA synchronous` (`2` / `FULL` default; `1` / `NORMAL` tested on `sqlite3` `3.51.0`). Confirmed `write-ahead log`, `LSN`, `fsync`, and `group commit` are first wrapped here without duplicating Module 01 terms, and confirmed Step 10’s `next` title matches `Checkpoints, Undo/Redo & ARIES Recovery` in `content/databases/subject.js`.

## 2. Learnability, Metrics & Diagram Geometry Fixes

- **Metric tone semantics (#4, #5, #8, #10)**: Because `dirty` and `commitMs` declare `better: 'lower'`, normal healthy steps (`dirty: 1` in #4, `dirty: 2` in #5, `dirty: 3` in #8, and returning to `commitMs: 2` in #10 Recap) auto-rendered red (`bad`) metric chips despite representing durable operation. Set explicit `tone: 'none'` on those healthy transitions so red stays reserved for failures (`#2`, `#3`, `#9`).
- **Link label placement & zone corridor (#1, #4–#10)**:
  - Opened a 43 px vertical corridor between `ramZone` (`y: 106, h: 206` → bottom `209`) and `diskZone` (`y: 374, h: 244` → top `252`), and moved `wb2w` (`fsync`) `labelAt` to `0.42` so `3. fsync` / `bg fsync` sits cleanly in open canvas instead of touching the `NVMe SSD` zone border and overlapping packets (#6, #8, #9, #10).
  - Moved `p2d` (`tx A`) and `s2d` (`tx B`) `labelAt` to `0.22` so labels ride above horizontal segments clear of flowing packets (#1, #4–#6, #8–#10).
  - Moved `w2p` (`replay`) `labelAt` to `0.72` so the replaying packet no longer obscures `replay` in #7.

## 3. Quiz Changes

- **Q1**: Replaced option 0 (`WAL records skip durability checks completely so writes only stay in RAM buffers`), which duplicated option 1’s “WAL stays in RAM” angle, with `'WAL records are tiny enough to bypass fsync altogether and still survive crashes'` (82 chars vs 86 / 94 / 83).
- **Q2–Q5**: Verified single unambiguous answers, balanced option lengths (`76–94` chars), varied `answer` indices (`2, 0, 3, 1, 2`), and accurate `why` explanations.

## 4. Verification

- `npm run validate -- databases/wal-crash-recovery` → `0 errors · 0 warnings`
- `npm run facts -- databases` → `0 unknown names` (`342 mentions of known names` across subject)
- `npm run content -- databases/wal-crash-recovery --all` → `0 likely mistakes (!) · 0 to review (·)`
- Digest & prose check → all 10 steps 51–87 words, 0 sentences > 25 words, 0 em dashes, 0 straight quotes, all 4 `<span class="term">` definitions (`write-ahead log`, `LSN`, `fsync`, `group commit`) verified self-contained.
- Screenshots inspected across steps 1–10 (`1440x900`) and step 7 (`390x844` phone), re-verified after final edits; `/tmp/shots-review-m02a` removed afterwards.
