# Review: `databases/replication-internals`

Independent review of `content/databases/lessons/replication-internals.js` against `docs/REVIEW.md`, `docs/AUTHORING.md`, `notes/databases/plan.md`, `content/databases/facts/db-reference.json`, `content/databases/lab/README.md`, Modules 01–05 lessons (plus `databases/replication-lag-failover` for `next` continuity), and desktop/phone screenshots.

## 1. Facts & Continuity Fixes

- **#2–#3 (Async lag vs RPO arithmetic): `lagMs: 12, rpo: 1` → `lagMs: 20, rpo: 0.02`**. Step 2 previously reported `12 ms` lag alongside `1 s` RPO without explaining the ~83× mismatch before Step 3 jumped to `5000 ms` lag and `5 s` RPO. Updated Step 2 (`lagMs: 20`, `rpo: 0.02`) and Steps 2–3 body and `changes` so RPO matches replication lag arithmetically (`20 ms = 0.02 s` and `5000 ms = 5 s`).
- **#5 (`synchronous_commit` levels): `Four synchronous_commit levels…` → `Five synchronous_commit levels…`**. PostgreSQL 17.12 supports five `synchronous_commit` levels (`off`, `local`, `remote_write`, `on`, `remote_apply`), and Lesson 5 (`wal-crash-recovery`) already covered `off`. Updated Step 5 title, body, `levelsPanel`, and Step 10 recap to include `off` accurately alongside `local`, `remote_write`, `on` (default), and `remote_apply`.
- **#7 (Architecture wording): `OS architecture` → `CPU architecture`**. Aligned Step 7 body with the `Physical replication walls` panel (`CPU arch`) and PostgreSQL physical WAL layout requirements.
- **#8 (`changes` clarity for replica count)**: Clarified in Step 8 `changes` that `Replicas: 2` tracks `Standby 1 + PG 18 Target (plus Analytics CDC)`.
- **#9 (`wal_keep_size` context and em dash removal)**: Explained `wal_keep_size` (`0 MiB` default minimum floor in `db-reference.json`) in Step 9’s callout rather than referencing it without definition, and replaced the em dash in Step 9 `changes` (`crashed — slot` → `crashed: slot`).
- **Verified defaults & continuity**: Checked `wal_level = replica`, `max_wal_senders = 10`, `max_replication_slots = 10`, `max_slot_wal_keep_size = -1 MiB`, `synchronous_commit = on`, `synchronous_standby_names = (empty)`, `wal_keep_size = 0 MiB`, `pg_basebackup`, `pg_stat_replication`, `pg_replication_slots`, `pg_wal`, `pg_wal_lsn_diff`, `pg_logical_slot_get_changes`, `pg_is_in_recovery`, and exact next-lesson title (`Replication Lag, Consistency & Failover`) against `db-reference.json` and `content/databases/subject.js`. Zero duplicate `<span class="term">` tags across Modules 01–06.

## 2. Learnability, Glossary & Diagram Geometry Fixes

- **Glossary sentence self-containment (`engine/digest.js`)**: Rewrote `<span class="term">` sentences for `physical replication` (#2), `streaming replication` (#2), `synchronous replication` (#4), `logical replication` (#8), and `replication slot` (#9) so every extracted Glossary sentence stands alone as a crisp definition while keeping all body lengths at 53–77 words and 0 sentences over 25 words.
- **Diagram corridor & label routing (visual inspection)**:
  - Previously, `r2p` (`SELECT` in Step 1) straddled the left border of `primaryZone`, `w2s1` labels (`stream`, `lost`, `WAL+ACK`, `applied`, `no ACK`) touched the right border of `primaryZone`, and `w2cdc` (`stalled` in Step 9) crowded the bottom-right corner of `primaryZone`.
  - Adjusted cast positions (`payments`/`reporting` left `x = 74`, `primaryZone` `x = 298, w = 214`, `standby1`/`standby2`/`pg18`/`analytics` `x = 532`, `reporting` right `x = 724`) and tuned link `mid`/`labelAt` values (`r2p`, `w2s1`, `w2pg18`, `w2cdc`) so all labels and fail markers sit cleanly in open corridors without crossing zone borders.
  - Styled idle `w2s1` (`no new WAL`, dashed) and `w2pg18` (dashed) in Step 9 while the primary disk is halted.

## 3. Quiz Changes

- **Q5 (`pg_stat_replication` column precision)**: Updated the stem from `"received from the primary"` to `"sent by the primary"` so it matches `pg_wal_lsn_diff(sent_lsn, replay_lsn)` in the right option and Step 2’s callout (`sent_lsn` vs `replay_lsn`, rather than `write_lsn`/`flush_lsn`).
- **Q1–Q4**: Verified scenario grounding, single defensible right answers, plausible distractors of balanced length (`95–122` chars across options), varied answer positions (`0, 1, 2, 3, 0`), and accurate `why` explanations.

## 4. Verification

- `npm run validate -- databases/replication-internals` → `1 lessons checked, 10 steps · 0 errors · 0 warnings`
- `npm run facts -- databases` → `941 mentions of known names · 0 names not in databases/facts/db-reference.json`
- `npm run content -- databases/replication-internals databases/replication-lag-failover --all` → `2 lessons · 0 likely mistakes (!) · 0 to review (·)` (no `checks.ignore` needed)
- `engine/digest.js` & cross-module check → all 10 steps 53–77 words, 0 sentences > 25 words, 0 em dashes, 5 self-contained `<span class="term">` definitions, 0 duplicate terms across all 127 Modules 01–06 terms.
- Screenshots inspected across all 10 desktop steps (`1440×900`) and Step 9 (`390×844` phone), re-verified after final layout edits; `/tmp/shots-review-m06a` deleted afterwards.
