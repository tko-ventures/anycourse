# Review: `databases/replication-lag-failover`

Independent review of `content/databases/lessons/replication-lag-failover.js` against `docs/REVIEW.md`, `docs/AUTHORING.md`, `notes/databases/plan.md`, `content/databases/facts/db-reference.json`, `content/databases/lab/README.md`, Modules 01–05 lessons + `databases/replication-internals` + `databases/partitioning`, and desktop/phone screenshots.

## 1. Facts & Continuity Fixes

- **Goal step alignment (`goals[3]`)**: Moved `'Why hot standby conflicts trade query cancels for primary bloat'` from `step: 5` to `step: 6`, matching where `max_standby_streaming_delay` (`30 s`) vs `hot_standby_feedback` (`off` default) query cancels vs bloat are presented.
- **#2 (Illustrative lag labeling)**: Clarified in Step 2 body that Standby 1’s `200 ms` lag is illustrative (`(200 ms behind, illustrative)`), matching the `stale · lags 200ms` tag.
- **#3 (`monotonic reads` precision)**: Changed callout `'breaks monotonic reads across sessions'` → `'breaks monotonic reads for that user'`.
- **#5 (`Replay conflicts` counter semantics)**: Clarified in Step 5’s callout why `Replay conflicts` remains `0` while WAL replay pauses and `Stale reads` rises (`1`): PostgreSQL records a conflict once the delay expires and cancels the query (shown in Step 6). Added missing `Read Router routes Merchant A to Standby 2` entry to `changes`.
- **#6 (`30 s` formatting & `Primary` state accuracy)**: Changed `Primary` from `state: 'hot'` (`fb = on -> bloat`) to normal `violet` cast tone with `sub: 'bloats if fb = on'` and amber tag `fb = on bloat risk`, eliminating the visual contradiction of Primary flashing red while the active step metrics (`conflicts: 1`, `stale: 0`) depict the default `hot_standby_feedback = off` cancellation. Standardized `30 s` spacing in `infoPanel` and `rep2s1`.
- **#7–#10 (`changes` accuracy & internal coordinate removal)**:
  - #7: Added `'~ Read Router splits reads across Standby 1 and Standby 2'` to `changes`.
  - #8: Added `'~ Standby 2 streams timeline 2 WAL from New Primary'` to `changes`.
  - #9: Removed internal SVG coordinate leak `'~ Payment API moves to y=256 and writes timeline 2'` → `'~ Payment API writes timeline 2 (D) to New Primary'`.
  - #10: Added `'~ Isolated App blocked by Fence / Lease'` to `changes`; updated `a2s1` label (`writes t2 (D)` → `writes t2 (D, E)`) to match its `keys: ['D', 'E']` flow.
- **Verified defaults & continuity**: Checked `hot_standby = on`, `max_standby_streaming_delay = 30 s (30000 ms)`, `hot_standby_feedback = off`, `wal_log_hints = off`, `data_checksums = off`, `synchronous_commit = on`, `pg_is_in_recovery`, `pg_promote`, `pg_rewind`, `pg_basebackup`, `pg_current_wal_lsn`, `pg_wal_lsn_diff`, `pg_stat_replication`, and exact next-lesson title (`Table Partitioning & Data Lifecycle`) against `db-reference.json` and `content/databases/subject.js`. Zero duplicate `<span class="term">` tags across Modules 01–06.

## 2. Learnability, Glossary & Diagram Geometry Fixes

- **Glossary sentence self-containment (`engine/digest.js`)**: Rewrote `<span class="term">` definition of `read-your-own-writes` (#2) to remove the dangling `"That lag breaks..."` back-reference so the standalone Glossary entry defines the guarantee cleanly (`19` words). Verified all 5 `<span class="term">` definitions (`replication lag`, `read-your-own-writes`, `hot standby conflict`, `failover`, `split-brain`), 46–79 body words per step, 0 sentences > 25 words, and 0 em dashes.
- **Packet/label overlap mitigation (visual inspection)**: Shifted `p2s1` default `labelAt` (`0.72`) and Step 10 `s12p` `labelAt` (`0.35`) off `0.5` so moving packets (`WAL stream` / `pg_rewind blocks`) stay clear of link label pills in rendered frames.

## 3. Quiz Changes

- **Q3 (`Option 3` clarity)**: Refined `'The primary cannot vacuum newer dead tuples needed by Standby 1, causing bloat'` → `'The primary cannot vacuum dead tuples still visible to Standby 1, causing bloat'` (`79` chars, matching `75 / 78 / 80` distractor lengths) so the MVCC snapshot visibility reason is unambiguous.
- **Q1, Q2, Q4, Q5**: Verified scenario grounding, single defensible right answers, plausible distractors of balanced length (`74–85` chars), varied answer positions (`1, 2, 3, 0, 2`), and accurate `why` explanations.

## 4. Verification

- `npm run validate -- databases/replication-lag-failover` → `1 lessons checked, 11 steps · 0 errors · 0 warnings`
- `npm run facts -- databases` → `941 mentions of known names · 0 names not in databases/facts/db-reference.json`
- `npm run content -- databases/replication-internals databases/replication-lag-failover --all` → `2 lessons · 0 likely mistakes (!) · 0 to review (·)` (no `checks.ignore` needed)
- `engine/digest.js` & cross-module check → all 11 steps 46–79 words, 0 sentences > 25 words, 0 em dashes, 5 self-contained `<span class="term">` definitions, 0 duplicate terms across all 127 Modules 01–06 terms.
- Screenshots inspected across all 11 desktop steps (`1440×900`) and Step 6 (`390×844` phone), re-verified after final edits; `/tmp/shots-review-m06a` deleted afterwards.
