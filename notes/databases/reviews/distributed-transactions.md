# Review: `databases/distributed-transactions`

Independent review of `content/databases/lessons/distributed-transactions.js` against `docs/REVIEW.md`, `docs/AUTHORING.md`, `notes/databases/plan.md`, `content/databases/facts/db-reference.json`, `content/databases/lab/README.md`, Modules 01–07 lessons (including `cap-pacelc-consistency.js` and `consensus-raft.js`), and desktop/phone screenshots.

## 1. Facts & Continuity Fixes

- **PostgreSQL 17.12 ground-truth verification**: Confirmed against `content/databases/facts/db-reference.json` (`live-postgres-17.12` / `postgres-17.12-catalog-and-docs`) that `max_prepared_transactions` defaults to `0`, `wal_level` defaults to `replica`, and `pg_replication_slots` tracks physical and logical replication slots retaining WAL.
- **`legend` completeness**: Flows in Steps 1, 2, 3, 8, 10, and 11 use `kind: 'wal'`, which was missing from `legend`. Added `['wal', 'WAL / outbox flush']` to `legend` and verified clean 2-row legend wrapping in screenshots.
- **#3 (2PC Commit MVCC semantics): `writes a commit record, releases its row locks, and updates balances` → `logs the commit, makes updated balances visible, and releases its row locks`**. In PostgreSQL, `PREPARE TRANSACTION` writes the tuple updates and WAL changes during Phase 1; `COMMIT PREPARED` logs commit, marks the xid committed (making updates visible under MVCC), and releases locks.
- **#4 (`changes` em-dash removal)**: Replaced `'~ Commit RTT stalled (—)'` with `'~ Commit RTT stalled waiting for Phase 2'`, eliminating the lone em dash (`—`) from the file.
- **#5 (Consensus protocol accuracy for Spanner vs CockroachDB/TiDB/YugabyteDB)**: Separated Google Spanner (**Paxos** consensus groups) from CockroachDB, TiDB, and YugabyteDB (**Raft** consensus groups) in both body copy and `How NewSQL fixes 2PC blocking` panel (`+ CRDB, TiDB, YB (Raft), Spanner`) instead of implying Spanner uses Raft.
- **#6 (Clocks & HLC diagram-to-text consistency)**: Updated `c2s1` and `c2s2` link labels from `'ts 1042.1'` / `'ts 1042.2'` to `'read @ 1042.2'` so `Payment API` (`read @ 1042.2`), `Raft Coord` (`ts = 1042.2`), `info` panel (`+ Read @ 1042.2 sees 1042.1 & .2`), and `changes` (`~ Commit RTT 48 → 54 ms (TrueTime commit-wait, illus.)`) all consistently depict a snapshot read at `1042.2` across shards tagged at `1042.1` and `1042.2`.
- **#9 (Saga recovery terminology): `forward-recovery state machines` → `durable recovery state machines`**. Covers both compensating backward recovery (`C1`) and retry-based forward recovery accurately.
- **Verified continuity & exact `next` pointer**: Checked all 5 `<span class="term">` tags (`two-phase commit`, `distributed SQL`, `hybrid logical clock`, `saga`, `outbox pattern`) against all 149 unique terms across Modules 01–07 (`0` duplicates). Verified exact `next` callout title (`OLTP vs OLAP & Columnar Storage`) against `content/databases/subject.js`.

## 2. Learnability, Glossary & Diagram Geometry Fixes

- **#8 (Critical Glossary `sentenceAt` extraction fix for `saga`)**: Step 8’s opening sentence previously ended with a question mark (`...does not share Raft or 2PC?`), and `engine/digest.js`’s `sentenceAt()` splits only on `. `, causing the `saga` Glossary entry to sweep in the entire preceding question. Rewrote sentence 1 as a crisp declarative sentence ending with `.` (`"External partners like Fraud or Card APIs cannot join Meridian Pay’s internal Raft or 2PC protocols."`), yielding a clean standalone Glossary definition for `saga`.
- **Prose & sentence bounds (`engine/digest.js`)**: Verified all 11 steps remain `58–99` body words, max sentence length `24` words (`0` sentences `> 25`), `0` em dashes, and typographic `’ “ ”` throughout.

## 3. Quiz Changes

- Audited all 5 questions (`Q1–Q5`): verified scenario-grounded understanding (`max_prepared_transactions` blocking on coordinator crash, Raft-replicated transaction state recovery, HLC read restarts vs TrueTime, mid-flight saga visibility before compensation, outbox atomic local commit vs dual-write split), single unambiguous right answers, plausible distractors of balanced length (`69–93` chars), varied answer indices (`2, 0, 3, 1, 2`), and accurate `why` explanations.

## 4. Verification

- `npm run validate -- databases/distributed-transactions` → `1 lessons checked, 11 steps · 0 errors · 0 warnings`
- `npm run facts -- databases` → `954 mentions of known names · 0 names not in databases/facts/db-reference.json`
- `npm run content -- databases/leaderless-quorums databases/distributed-transactions --all` → `2 lessons · 0 likely mistakes (!) · 0 to review (·)` (no `checks.ignore` needed)
- `engine/digest.js` & cross-module audit → `149` unique terms across Modules 01–07 (`0` duplicates), body `58–99` words, max sentence `24` words, `0` em dashes, `0` straight quotes.
- Screenshots inspected across all 11 desktop steps (`1440×900`) and Step 4 phone size (`390×844`), including re-inspection of Steps 1, 4, 5, 6, 8, 9, 10 and phone Step 4 after edits; `/tmp/shots-review-m07b` deleted afterwards.

## 5. Vitess & Neki Integration Addendum

- **#8 (`Sagas`) & #11 (`Recap`)**: Contrasted Raft/Paxos distributed SQL against sharded vanilla engines (**Vitess** and **Neki**) that skip cross-shard 2PC by default (`__neki.tx_mode = 'single'` rejecting multi-shard writes with `NK313`), motivating local shard-key design plus Sagas/Outbox.
- Verified with `npm run validate -- databases/distributed-transactions` (`0` errors, `0` warnings), `npm run content -- databases/distributed-transactions --all` (`0` `!`, `0` `·`), `npm run facts -- databases` (`0` unknown names), and Steps 8 & 11 screenshots (`shots/` cleaned).
