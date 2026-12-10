# Review: `databases/mvcc-snapshots`

Independent review of `content/databases/lessons/mvcc-snapshots.js` against `docs/REVIEW.md`, `docs/AUTHORING.md`, `notes/databases/plan.md`, `content/databases/facts/db-reference.json`, `content/databases/lab/README.md`, earlier lessons (Modules 01–03 and `acid-locking`), live `postgres:17-alpine` (`PostgreSQL 17.12`) tests, and desktop/phone screenshots.

## 1. Facts & Continuity Fixes

- **Empirical PostgreSQL 17.12 snapshot verification (`pg_current_snapshot()` / `heap_page_items`)**: Tested live snapshots and HOT updates on `postgres:17-alpine`:
  - With no active writing transactions, `pg_current_snapshot()` returns `xmin = xmax` and an empty `xip` list (`739:739:`, `740:740:`, `741:741:`). When Tx `740` remained in-flight while Tx `741` committed, `pg_current_snapshot()` returned `740:742:740` (`xmin = 740, xmax = 742, active = [740]`).
  - Therefore **#5 (`Snapshots`), #6 (`Append update`), and Quiz Q2** could not have `xmin: 104, xmax: 105, active: [104]` (impossible when `xmax = latestCompletedXid + 1`) or `xmin = 104, xmax = 105` with no active XIDs. Updated Reporting’s snapshot in #5, #6, and Quiz Q2 to `xmin: 105, xmax: 105, active: []` (`105:105:`, matching `Snapshot 107` in #7), with `pg_xact` showing `100–104 = OK` and `Snapshot XID` metric `null → 105` (#5).
- **#5 (`pg_stat_activity` wording)**: Removed `"active in-flight XIDs from pg_stat_activity"` in #5 because PostgreSQL `GetSnapshotData()` reads backend transaction state in shared memory (`ProcArray`), not the monitoring view `pg_stat_activity`.
- **#4 (`block_size` & `shared_buffers`)**: Verified `block_size = 8192 B (8 KiB)` and `shared_buffers = 128 MiB` in `db-reference.json` and `SHOW` output; clarified that `shared_buffers` caches the 8 KiB pages rather than `block_size` living inside `shared_buffers`.
- **#7, #11, `recapScene` & Quiz Q5 (`pg_xact` two-bit status)**: #7 correctly stated that PostgreSQL flips two status bits per XID in `pg_xact`, while `recapScene` (`'+ Aborts: 1-bit pg_xact flip'`), #11 bullet 3 (`'flip one status bit'`), and Quiz Q5 (`'status bit'`) contradicted it. Updated `recapScene` (`'+ Aborts: 2-bit pg_xact mark'`), #11 bullet 3 (`'flip two status bits'`), and Quiz Q5 (`'status bits'`).
- **#10 (InnoDB 8.4 page size & secondary index precision)**: Verified `innodb_page_size = 16 KiB` in `db-reference.json`. Refined `"InnoDB avoids dead tuples and index bloat on updates"` to `"avoiding heap dead tuples"` (since secondary index updates in InnoDB still create delete-marked entries until purge), and tied both `Tuple versions: 2` (`2 live rows in its clustered leaf`) and illustrative `tps` values across #6–#10 to the prose.
- **#11 (`Recap` next-lesson pointer & term continuity)**: Verified no re-wrapping of Modules 01–03 or `acid-locking` terms, and verified #11’s `next` callout matches `Isolation Levels & Concurrency Anomalies` (`content/databases/subject.js`).

## 2. Learnability, Glossary & Diagram Geometry Fixes

- **Resolved all 4 `diagram-matches-text` review items (`scripts/content-checks.mjs`)**:
  - **#1 (`l2h`), #3 (`db2old`), #5 (`db2h`), #7 (`db2h`)**: Added `heads: 'both'` to all four bidirectional read links (`read A0`, `read A1,B1`, `read B1`), matching their `bounce: true, back: 'ack'` flows (query out, result rows back) and aligning with `isolation-levels.js`. All 4 review findings now resolve cleanly with zero `checks.ignore` overrides.
- **Glossary self-containment (`engine/digest.js`)**:
  - **#4 (`transaction ID`)**: Previously defined `xmin` more than `transaction ID`. Rewrote to: `'Every writing transaction receives a unique <span class="term">transaction ID</span> (<code>XID</code>) used to stamp tuple headers.'` (15 words), followed by the `xmin`/`xmax` sentence.
  - **#5 (`snapshot`)**: Generalized from `'When Reporting starts a query…'` to `'When a query starts, PostgreSQL takes a <span class="term">snapshot</span> recording <code>xmin</code> (oldest active XID), <code>xmax</code> (first unassigned XID), and active in-flight XIDs.'` (22 words).
  - Verified all 6 `<span class="term">` definitions (`MVCC`, `tuple`, `transaction ID`, `snapshot`, `dead tuple`, `HOT update`) are self-contained, ≤ 23 words, and distinct from earlier lessons.

## 3. Quiz Changes

- **Q2**: Fixed impossible snapshot `xmin = 104, xmax = 105, and no active in-flight XIDs` → `xmin = 105, xmax = 105, and no active in-flight XIDs`, updating option 0 (`snapshot 105`) and `why` (`101 < xmin (105)` and `105 >= xmax (105)`).
- **Q3**: Fixed misleading stem wording (`"while Checkout’s earlier update (XID 105) committed once all older queries finished"`, which implied commits wait on readers) → `"and all queries older than Checkout’s committed update (XID 105) have now finished"`.
- **Q5**: Fixed `'status bit'` → `'status bits'` in option 2 (`90` chars) to match `pg_xact`’s 2-bit-per-XID encoding.
- **Q1 & Q4**: Verified unambiguous single right answers, balanced option lengths (`85–98` chars), varied `answer` indices (`[2, 0, 3, 1, 2]`), and accurate `why` explanations.

## 4. Verification

- `npm run validate -- databases/mvcc-snapshots` → `0 errors · 0 warnings` (11 steps)
- `npm run facts -- databases` → `670 mentions of known names · 0 names not in databases/facts/db-reference.json`
- `npm run content -- databases/mvcc-snapshots --all` → `0 likely mistakes (!) · 0 to review (·)`
- Digest & prose check → all 11 steps 54–93 body words, 0 sentences > 25 words, 0 em dashes, 0 straight quotes in prose, all 6 `<span class="term">` entries verified self-contained.
- Screenshots inspected across steps 1–11 (`1440×900`, including re-inspection of steps 1, 3, 5, 6, 7, 10, 11 after edits) and step 6 (`390×844` phone); `/tmp/shots-review-m04a` deleted afterwards.
