# Review: `databases/vacuum-bloat`

Independent review of `content/databases/lessons/vacuum-bloat.js` against `docs/REVIEW.md`, `docs/AUTHORING.md`, `notes/databases/plan.md`, `content/databases/facts/db-reference.json`, earlier lessons (`acid-locking.js`, `mvcc-snapshots.js`, `isolation-levels.js`, Modules 01–03), and desktop/phone screenshots.

## 1. Facts & Continuity Fixes

- **PostgreSQL 17.12 defaults & tools verified against `db-reference.json`**: Confirmed `autovacuum = on`, `autovacuum_freeze_max_age = 200000000`, `autovacuum_vacuum_threshold = 50`, `autovacuum_vacuum_scale_factor = 0.2`, `autovacuum_vacuum_cost_limit = -1` (inheriting `vacuum_cost_limit = 200`), `maintenance_work_mem = 64 MiB`, `idle_in_transaction_session_timeout = 0 ms`, `pg_stat_user_tables`, `pg_stat_progress_vacuum`, `pg_stat_activity`, `pg_freespacemap`, `pg_terminate_backend`, and `pg_repack`.
- **#2 (`Bloat buildup`)**: Clarified `dead tuples pile up across both 8 KiB heap pages and B+Tree Index leaves` → `dead tuples and stale pointers pile up across 8 KiB heap pages and B+Tree Index leaves` so heap row versions and B+Tree leaf pointers are distinguished accurately.
- **#4 (`Idle txn pin`)**: Specified `starts a transaction with an open snapshot` before `leaves it sitting IDLE IN TRANSACTION` (under default `READ COMMITTED`, `backend_xmin` is only held while a snapshot/cursor/XID remains active), and refined the `vacuum horizon` definition from `Every active snapshot sets a vacuum horizon...` to `PostgreSQL tracks a vacuum horizon, the oldest active snapshot transaction ID beyond which newer dead tuples cannot yet be removed.` (21 words).
- **#6 (`Wraparound`)**: Aligned `~2.14 billion` with `2^31 = 2,147,483,648` (`~2.15 billion` and `~2.15B`, matching `now 2.15B` in the panel), trimmed both 25-word sentences to 24 and 21 words (`transaction ID wraparound`), and added `+ Old live tuple A0 (xmin=100) in archive view` to `changes`.
- **#8–#10 (`VACUUM FULL` compaction & log continuity)**:
  - **#8**: Previously showed 5 empty `gone` gaps between `A0` and `C0` (`['A0', 'A1', 'B0', 'A2', 'A3', 'B1', 'C0']`) while claiming `compacted to 4% bloat`. Updated `heapLog` to `['A0', 'C0']` (`cells: { '0-1': 'hot' }`) and `visMap` to `to: 2` (`cells: { '0-1': 'hot' }`) so compaction visually eliminates dead slots. Added `checks: { ignore: ['continuity@step 8'] }` because shrinking `heapLog` (`7 → 2`) and `visMap` (`7 → 2`) is the physical behavior of `VACUUM FULL` / `pg_repack` being demonstrated.
  - **#9–#10**: Continued cleanly from the compacted heap to `['A0', 'C0', 'D0', 'E0', 'B1']` (`0-3` live, `4` dead `B1` at 25k dead in #9; `4` swept to `gone` in #10 `Recap`, matching `~ All dead tuples swept in recap view`) and added `+ New tuples D0, E0, and dead B1 added` to #9 `changes`.
- **Cross-lesson term & next-lesson continuity verified**: No previously defined terms (`dead tuple`, `HOT update`, `snapshot`, `visibility map`, `tuple`, `transaction ID`) are re-wrapped. Step 10 (`Recap`) `next` callout points to `Normalization, Keys & Referential Integrity`, matching `content/databases/subject.js`.

## 2. Learnability, Glossary & Diagram Geometry Fixes

- **Diagram border & label overlap fixes (Steps 2–10)**:
  - Shifted `heapZone` slightly right (`x: 636, w: 316`, left edge `478`) with `infoPanel` at `x: 636, w: 300`, creating a 69 px clear corridor between `db`/`vacuum` (`x1 = 409`) and `heapZone` (`x0 = 478`).
  - Routed `v2h` (`mid: 0.32, labelAt: 0.44`) and `v2vm` (`mid: 0.22, labelAt: 0.5`) completely outside `heapZone` so `reclaim`, `skipped`, `reclaim 4-5`, `overdue`, `freeze`, and `frequent` no longer straddle `heapZone`'s left border or collide with `set VM`.
  - Made `d2h` strictly horizontal (`fromShift: 6, toShift: -8`, `y = 206`, `labelAt: 0.34`) so its label (`append A2`, `420 pages`, `write`, `append C0`, `A0 hidden`, `A0 visible`, `rewrite`, `reuse FSM`, `write slot`) rides cleanly above the link outside `heapZone` (`level: true`), clear of moving packets.

## 3. Quiz Changes

- **Q1**: Refined option 1 (`'Dead slots are recorded in the free space map (pg_freespacemap); the OS file size stays fixed'` → `'Dead slots are freed in the free space map (pg_freespacemap) without compacting internal pages'`) and `why` to avoid implying regular `VACUUM` can never truncate trailing all-empty pages back to the OS (`vacuum_truncate`).
- **Q2–Q5**: Verified unambiguous single right answers, realistic distractors, balanced option lengths, varied `answer` indices (`1, 2, 0, 3, 1`), and accurate `why` explanations.

## 4. Verification

- `npm run validate -- databases/vacuum-bloat` → `1 lessons checked, 10 steps · 0 errors · 0 warnings`
- `npm run facts -- databases` → `671 mentions of known names · 0 names not in databases/facts/db-reference.json`
- `npm run content -- databases/isolation-levels databases/vacuum-bloat --all` → `2 lessons · 0 likely mistakes (!) · 0 to review (·)` (only deliberate `continuity@step 8` ignored for `VACUUM FULL` file compaction)
- `engine/digest.js` check → all 10 steps 64–104 body words, max sentence 24 words, 0 em dashes, all 6 `<span class="term">` glossary sentences lowercase mid-sentence and self-contained.
- Screenshots inspected across steps 1–10 (`1440×900`) and step 7 (`390×844` phone), re-verified after all edits; `/tmp/shots-review-m04b` deleted afterwards.
