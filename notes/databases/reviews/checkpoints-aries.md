# Review: `databases/checkpoints-aries`

Independent review of `content/databases/lessons/checkpoints-aries.js` against `docs/REVIEW.md`, `docs/AUTHORING.md`, `notes/databases/plan.md`, `content/databases/facts/db-reference.json`, `content/databases/lab/README.md`, earlier lessons, and desktop/phone screenshots.

## 1. Facts & Continuity Fixes

- **#6 & Quiz Q2 (`logical WAL deltas` → `incremental WAL deltas` / `incremental WAL delta records`)**: Normal PostgreSQL WAL records are physiological/page-based modifications assuming an intact 8 KiB page image, not SQL logical records. Aligned #6 body and Q2 stem/distractor 1 with Q2’s `why` explanation (`incremental delta`).
- **#8 & #9 (`pg_wal` cell `19` `'D'` → `'B'`)**: `wal` in #8 (`KABCBD`) and #9 (`KABCBBX` originally `KABCBDX`) showed an unexplained `'hot'` `D` entry at offset `19` after `T1` (`A`) committed at `17`, even though the scenario only involves `T1` (`A`) and uncommitted `T2` (`B`). Changed offset `19` to `'B'` (`'open'` in #8, `'abort'` in #9) so every uncommitted `T2` entry (`16`, `18`, `19`) is consistently rolled back by CLR `20`.
- **#9, #11 & Quiz Q4 (PostgreSQL `pg_xact` crash behavior)**: Refined wording from `marks T2 aborted in pg_xact bitmaps` to `leaves T2 uncommitted in pg_xact bitmaps so readers ignore it until vacuum` (`Q4`: `It leaves the XID uncommitted in pg_xact bitmaps and lets vacuum clean dead tuples`), accurately reflecting that PostgreSQL does not run a crash-time Undo pass to rewrite `pg_xact` for crashed transactions.
- **#3 (`changes`)**: Changed `~ pg_wal segments 0–4 recycled` to `~ pg_wal entries 0–4 recycled past REDO` so it matches the discrete LSN record cells `0–4` shown in `pg_wal`.
- **#7 (`FPW` acronym)**: Spelled out `<span class="term">full-page write</span> (FPW)` on first introduction in #7 so diagram labels (`8 KiB FPW`, `FPW active`, `high FPW churn`) and Quiz Q5 (`FPW tracking`) are defined in prose.
- **Ground truth & continuity checks**: Verified `checkpoint_timeout` (`300 s`), `checkpoint_completion_target` (`0.9`), `max_wal_size` (`1024 MiB`), `min_wal_size` (`80 MiB`), `full_page_writes` (`on`), `block_size` (`8192 B`), `shared_buffers` (`128 MiB`), `pg_stat_checkpointer`, and `pg_xact` against `content/databases/facts/db-reference.json`. Verified `checkpoint`, `fuzzy checkpoint`, `torn page`, `full-page write`, and `ARIES` are self-contained without duplicating earlier terms, and confirmed Step 11’s `next` title matches `Checksums, Backups & Point-in-Time Recovery` in `content/databases/subject.js`.

## 2. Learnability, Metrics & Diagram Geometry Fixes

- **Metric tone semantics (#5, #7, #11)**: Prevented healthy/trade-off steps (`#5` fuzzy checkpoint `25 s / 640 MiB`, `#7` FPW `896 MiB`, and `#11` Recap `25 s / 896 MiB`) from turning bright red (`bad`) via auto-comparison against `better: 'lower'`. Applied `tone: 'none'` for `25 s` recovery and `tone: 'warn'` for expected WAL retention (`640 MiB`, `896 MiB`), and explicitly stated `#5`’s `640 MiB / 25 s` values in the step prose.
- **Link label & zone border clearance (#1, #3–#5, #7–#11)**:
  - Moved `cp2wal` (`REDO LSN`) `labelAt` from `0.25` (which sat directly across the top border of `DISK · PG_WAL`) to `0.62` in the clean corridor between `walZone` and `infoPanel` (#3, #4, #5, #10, #11).
  - Moved `c2ram` (`RAM`, `labelAt: 0.22`), `ram2cp` (`dirty`/`paced`, `labelAt: 0.20`), `cp2ssd` (`flush`/`smooth I/O`, `labelAt: 0.68`), and `aries2ram` (`2. Redo`, `labelAt: 0.78`) away from packet midpoints (`0.5`) and zone boundaries.
  - Renamed `aries2ssd` in #9 from `3. Flush` to `write SSD` (`labelAt: 0.72`) so it never gets obscured by packets or confused with ARIES pass `3. Undo`.

## 3. Quiz Changes

- **Q1**: Replaced option 1 (`At the LSN when the checkpointer actually finishes its final fsync`, which could not happen since the stem states power failed halfway through) with `'At the LSN of the last dirty page flushed just before power cut'` (63 chars vs 70 / 65 / 69).
- **Q2**: Replaced `logical WAL delta records` / `Logical WAL deltas` with `incremental WAL delta records` / `Incremental WAL deltas`.
- **Q3**: Tightened option 3 (`physical or CLR Undo runs safely` → `'Repeating history restores exact page LSNs so Undo rolls back T2 cleanly'`).
- **Q4**: Refined option 1 and `why` for accurate PostgreSQL `pg_xact` behavior (`leaves the XID uncommitted in pg_xact bitmaps and lets vacuum clean dead tuples`).
- **Q5**: Verified balanced lengths (`74–83` chars), varied `answer` indices (`2, 0, 3, 1, 2`), and scenario alignment.

## 4. Verification

- `npm run validate -- databases/checkpoints-aries` → `0 errors · 0 warnings`
- `npm run facts -- databases` → `0 unknown names` (`342 mentions of known names` across subject)
- `npm run content -- databases/checkpoints-aries --all` → `0 likely mistakes (!) · 0 to review (·)`
- Digest & prose check → all 11 steps 48–84 words, 0 sentences > 25 words, 0 em dashes, 0 straight quotes, all 5 `<span class="term">` definitions (`checkpoint`, `fuzzy checkpoint`, `torn page`, `full-page write`, `ARIES`) verified self-contained.
- Screenshots inspected across steps 1–11 (`1440x900`) and step 9 (`390x844` phone), re-verified after final edits; `/tmp/shots-review-m02a` removed afterwards.
