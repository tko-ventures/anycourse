# Review: `databases/design-payments-ledger`

Independent review of `content/databases/lessons/design-payments-ledger.js` against `docs/REVIEW.md`, `docs/AUTHORING.md`, `docs/GROUND-TRUTH.md`, `notes/databases/plan.md`, `content/databases/facts/db-reference.json`, live PostgreSQL 17.12 (`postgres:17-alpine`) verification, and desktop/phone/dark screenshots.

## 1. Facts & Continuity Fixes

- **PostgreSQL 17.12 & PgBouncer ground-truth verification**:
  - Verified against `content/databases/facts/db-reference.json` and live `PostgreSQL 17.12` (`postgres:17-alpine`): `default_transaction_isolation = read committed`, `deadlock_timeout = 1 s` (`1000 ms`), `synchronous_commit = on`, `synchronous_standby_names = ''` (empty default), `wal_level = replica`, `max_replication_slots = 10`, `block_size = 8192`, `pg_current_wal_lsn()`, `pg_replication_slots`, `pg_locks`, `pg_wal`, and PgBouncer `pool_mode = session` (`transaction` recommended) with `default_pool_size = 20`.
  - Empirically verified `UNIQUE (merchant_id, idempotency_key)` duplicate insert error `23505` (`duplicate key value violates unique constraint`) and transaction-abort state (`25P02`) inside `BEGIN...COMMIT` on `PostgreSQL 17.12`.
  - Confirmed arithmetic across Steps 1–10: `$900 + $1,100 + $800 + $1,400 = $4,200` drift → `$3,300` (Step 2) → `$2,200` (Step 3) → `$1,400` (Step 5) → `$0` (Step 6).
- **#1 (`Naive v1`): unit spacing in standby sublabel & panel alignment**: Standardized `'lag 12s'` → `'lag 12 s'` (Steps 1–4) and aligned `'! Dual-write HTTP split: -$1,400'` in the Step 1 breakdown panel.
- **#2 (`Idempotency`): PostgreSQL `23505` transaction-abort semantics**: Clarified that duplicate retries inside the transaction hit unique error `23505` (or `ON CONFLICT`), abort cleanly, and replay the stored receipt rather than continuing queries inside an aborted transaction (`25P02`).
- **#3 (`Double-entry`) & #8 (`Recon & DDL`): `CHECK (amount_cents > 0)` vs `SUM(delta_cents) = 0`**: Resolved the contradiction between `CHECK (amount_cents > 0)` and `SUM(amount) = 0` by scoping `CHECK (amount_cents > 0)` to `transfers` and signed `SUM(delta_cents) = 0` to `ledger_entries` (matching `json-timeseries-patterns` and the diagram’s `A -100` / `B +100` marks), and updated Step 8’s callout from `SUM(amount) = 0` to `SUM(delta_cents) = 0`.
- **#4 (`Locks & pool`): why append-only ledgers lock rows + `changes` clarity**: Explained that locking both involved accounts via `ORDER BY account_id FOR UPDATE` prevents overdrafts and deadlocks (alongside `SERIALIZABLE` retries for write skew), and clarified Step 4 `changes` (`'− Idempotency (kept inside DB tx)'`) so readers know idempotency moved off the middlebox rather than being dropped.
- **#5 (`Sync & fence`) & #7 (`Scale & parts`): `synchronous_commit = on` phrasing and LSN replay check**: Refined Step 5 to note `synchronous_commit = on` is the default and waits for standby flush once `synchronous_standby_names` lists a standby (with `14 ms RTT (illustrative)` marked). Updated Step 7 so `pg_current_wal_lsn()` read-your-own-writes explicitly states balance checks wait for standby replay (or hit primary), matching Step 5’s distinction between `on` and `remote_apply`, and clarified Step 7 `changes` off-canvas entries.
- **#9 (`Global vs hot`): WAN latency arithmetic (`+66 ms`) & shard contrast**: Fixed `EU-West (+64 ms)` → `EU-West (+66 ms)` so `12 ms + 66 ms = 78 ms` matches the metric (`12 → 78 ms`), marked `650 tps (illustrative)`, renamed `standby` to `WAN Standby`, and set `shardBox` `sub` to `'EU primary + sync'` so `EU Home Shard` clearly contrasts as an independent local shard.
- **Terms & exact `next` pointer**: Verified `<span class="term">Reconciliation</span>` (Step 8) and `<span class="term">Settlement finality</span>` (Step 9) are self-contained and do not duplicate any of the 173 terms in Modules 01–08. Verified Recap `{ kind: 'next' }` matches `content/databases/subject.js`: `Design a High-Scale Operational & Analytics Platform`.

## 2. Learnability & Diagram Geometry Fixes

- **Link label & packet collision fixes across Steps 4, 6, 7, 8, 9, 10, 11**:
  - Step 4: set `db2led` `labelAt: 0.76` so the green `C` packet no longer overlaps `'ordered'`.
  - Steps 6 & 10: separated `db2out` (`toShift: -6`) and `out2k` (`fromShift: 6`) ports on `outbox` so entry/exit arrowheads do not collide; adjusted `primary` (`x: 492, w: 184`), `standby` (`x: 718`), `db2sby` (`labelAt: 0.68`, `speed: 95`), and `sby2rec` (`labelAt: 0.26`) so `'sync'` and `'audit sum'` stay unobstructed by moving packets.
  - Step 7: set `db2part` `labelAt: 0.28`, `db2sby` `labelAt: 0.68` (`speed: 95`), and `sby2rep` `labelAt: 0.76` so `'current'`, `'sync'`, and `'statements'` stay clear of packets and log labels.
  - Step 8: set `rec2bank` `labelAt: 0.76` so `'diff = $0'` stays clear of the `ack` dot.
  - Step 9: positioned `WAN Standby` at `x: 722` with `db2str` (`labelAt: 0.76`) and `db2sby` (`labelAt: 0.68`, `speed: 95`) so `'stripe N'` and `'78 ms'` clear both box borders and animated packets.

## 3. Quiz Changes

- **Q1**: Replaced implausible option 1 (`Kafka brokers reject JSON messages unless PostgreSQL sends them directly inside BEGIN`) with a realistic CDC misconception (`Publishing to Kafka after COMMIT only fails if the database disables wal_level = logical`).
- **Q3**: Replaced option 0 (`drops committed outbox events after deadlock_timeout`) with a realistic checkpoint-retention distractor (`PostgreSQL recycles unconsumed logical slot WAL at the next checkpoint to free disk`).
- **Q4**: Replaced option 3 (`Disable range partitions so partition pruning scans every monthly file...`) with `'Route both queries to an async replica and confirm external settlement via SUM(delta_cents) = 0'`.
- **Q5**: Replaced option 3 (`raise max_replication_slots above 10`) with `'Keep one US primary with async standbys and rely on PgBouncer to parallelize row A locks'`.
- Verified answer indices `[2, 0, 3, 1, 2]`, balanced option lengths (`78–95` chars), and accurate `why` explanations.

## 4. Verification

- `npm run validate -- databases/design-payments-ledger` → `1 lessons checked, 11 steps · 0 errors · 0 warnings`
- `npm run facts -- databases` → `1479 mentions of known names · 0 names not in databases/facts/db-reference.json`
- `npm run content -- databases/design-payments-ledger --all` → `1 lesson · 0 likely mistakes (!) · 0 to review (·)`
- Digest/text audit → Steps 1–10 body words `45–53` (recap `108`), max sentence `24` words, `0` em dashes, `0` unintended straight quotes, both glossary terms verified self-contained.
- Screenshots inspected across desktop (`1440×900` all 11 steps initially, then updated Steps `6, 7, 9, 10`, then Step `9` after final edit), phone (`390×844` all 11 steps initially, then `6, 9, 10`), and dark mode (`1, 6, 9, 10`); `/tmp/shots-review-m09a` removed afterwards.
