# Review: `databases/checksums-backups-pitr`

Independent review of `content/databases/lessons/checksums-backups-pitr.js` against `docs/REVIEW.md`, `docs/AUTHORING.md`, `notes/databases/plan.md`, `content/databases/facts/db-reference.json`, `content/databases/lab/README.md`, `content/databases/subject.js`, earlier lessons (`wal-crash-recovery.js`, `checkpoints-aries.js`), PostgreSQL 17 documentation, and desktop/phone screenshots.

## 1. Facts & Continuity Fixes

- **#1, #5, Quiz 3 (`pg_dump` / `pg_restore` format consistency)**: Changed `dumpBox` sublabel (`SQL snapshot` → `custom archive`), Step 1 panel (`nightly 02:00 SQL` → `nightly 02:00 (-Fc)`), Step 5 panel (`replays logical SQL` → `reloads dump + DDL`), and Quiz 3 option/rationale (`replay every SQL INSERT statement` → `reload rows and rebuild indexes`). `pg_restore` only restores archive dumps (`-Fc`, `-Fd`, `-Ft`), whereas plain `.sql` exports require `psql`.
- **#2 (`data_checksums` panel label & bitrot flow direction)**: Replaced internal `pg_settings` column name `bootVal` with `(default)` in the Step 2 panel (`! data_checksums = off (default)`). Reversed the read failure flow (`['b2p', 'p2dump']` → `['-b2p', '-d2b']` + `['p2dump']`) so damaged page `D` flows upward from disk into `shared_buffers` → `Primary DB` and out to `02:00 pg_dump`; added the missing `~ 02:00 pg_dump copies corrupted page D` line to `changes`.
- **#3 (`pg_checksums`, `pg_basebackup`, `pg_stat_database`)**: Clarified that `pg_checksums` requires a clean server stop (`stopped cleanly`), split the 25-word read sentence into two crisp sentences, and updated the callout so `pg_basebackup` is accurately described as verifying checksums online *during each base backup* (not a read-only checker). Replaced `physical backup` in the Step 3 callout with `base backup` so no term appears before its definition in Step 6. Reversed the fail flow (`['b2p']` → `['-b2p']`) so reads travel upward from disk and fail at the `✕` before entering `shared_buffers`.
- **#5, #6, #7, #9, #10 (Time math `02:00 → 14:12`)**: Fixed `RPO` arithmetic from `43,200 s` (`12 h 00 m`) to `43,920 s` (`12 h 12 m`, verified with `node -e "(14*3600 + 12*60) - (2*3600)"` → `43920`) across metrics, bodies, panels, marks (`12 h 12 m lost`), and `changes`. Added the missing Step 6 `changes` transition (`~ Primary DB & Standby Replica back at 02:00 baseline`) and clarified Step 7 `changes` (`~ Base Backup moved into Object Storage`).
- **#7 (`archive_timeout` & mark alignment)**: Updated `quiet databases` → `low-write databases` (PostgreSQL `archive_timeout` only forces segment switches when WAL activity occurred). Aligned `wal` and `walArchive` marks to `mark(15, ...)` at the end of archived offset `14` (`F`), leaving `15` (`14:12 DEL`) unarchived.
- **#8 (`recovery_target_action = 'pause'` & PITR cutoff alignment)**: Clarified PostgreSQL 17 behavior where `recovery_target_action` (default `pause`) pauses at the target for inspection before promoting onto a fresh timeline once replay resumes. In `pitrScene` (Steps 8 & 10), dimmed archived offset `14` (`F`) past `mark(14, '14:11:55')` and updated `arch2rec` flow keys to `['B', 'C', 'E']`, matching `Recovery DB` tag `promoted · clean A–E`.
- **Continuity & next-lesson pointer**: Verified all 6 `<span class="term">` entries (`page checksum`, `logical backup`, `RPO`, `RTO`, `physical backup`, `point-in-time recovery`) are distinct from Module 01 and earlier Module 02 terms (`write-ahead log`, `LSN`, `fsync`, `group commit`, `checkpoint`, `fuzzy checkpoint`, `torn page`, `full-page write`, `ARIES`) and that the recap `next` callout matches `Composite, Covering & Partial Indexes` in `content/databases/subject.js`.

## 2. Learnability, Glossary & Diagram Geometry Fixes

- **Glossary & text checks (`engine/digest.js`)**: Verified every `<span class="term">` sentence is self-contained, all 10 step bodies are 49–85 words, all sentences across bodies and callouts are ≤ 23 words, zero em dashes (`—`), and typographic `’ “ ”` in prose.
- **Steps 2–3 `b2p` tag overlap**: In Steps 2 and 3, `b2p` (`fromShift: 48`) passed directly behind `shared_buffers` tags (`data_checksums = off` / `checksum mismatch!`), placing Step 3’s red `✕` on the tag’s corner. Shifted `buffers` up (`y: 74`) and `pages` down (`y: 210`), and moved `b2p` to `fromShift: 70, toShift: 70`, giving clean separation for both tags and `bad hash`.
- **Step 5 `dump2res` label**: Adjusted `dump2res` `labelAt: 0.4` → `0.56` so `pg_restore` centers cleanly away from `Restored DB`’s `180 min index rebuild` tag.
- **Steps 7–10 zone corridor & PITR link routing**: Widened the gap between `storageZone` (`x: 444, w: 220`, right `554`) and `archiveZone` (`x: 696, w: 200`, left `596`) from 18 px to 42 px, centering `w2arch` (`archive`) and `base2rec` (`base`, `mid: 0.48, labelAt: 0.78`) cleanly inside the corridor without crossing zone borders. Routed `arch2rec` (`fromSide: 'b', toSide: 'r', toShift: 10, labelAt: 0.36`) straight down from `walArchive` into `recoveryDb`, eliminating the Steps 8–10 `PRIMARY STORAGE` border crossing and the Step 9 `gap!` / `base2rec` label collision.

## 3. Quiz Changes

- **Q3**: Updated distractor 1 (`replay every SQL INSERT statement` → `reload rows and rebuild indexes`) and the `why` explanation to align with custom/archive `pg_dump` + `pg_restore` behavior (balanced option lengths `101/92/96/98`; answer indices across Q1–Q5 stay varied at `2, 0, 3, 1, 2`).

## 4. Verification

- `npm run validate -- databases/checksums-backups-pitr` → `1 lessons checked, 10 steps · 0 errors · 0 warnings`
- `npm run facts -- databases` → `341 mentions of known names · 0 names not in databases/facts/db-reference.json`
- `npm run content -- databases/checksums-backups-pitr --all` → `1 lesson · 0 likely mistakes (!) · 0 to review (·)`
- `engine/digest.js` & text check → all 10 steps 49–85 words, max sentence 23 words (≤ 25), 0 em dashes, all 6 `<span class="term">` sentences verified self-contained.
- Screenshots inspected across steps 1–10 (`1440×900`) and step 8 (`390×844` phone), plus re-verification of step 3 after final edit; `/tmp/shots-review-m02b*` deleted afterwards.
