# Review: `databases/connection-pooling`

Independent review of `content/databases/lessons/connection-pooling.js` against `docs/REVIEW.md`, `docs/AUTHORING.md`, `docs/GROUND-TRUTH.md`, `notes/databases/plan.md`, `content/databases/facts/db-reference.json`, live PostgreSQL 17.12 (`postgres:17-alpine`) tests, and desktop/phone/dark screenshots.

## 1. Facts & Continuity Fixes

- **PostgreSQL 17.12 & PgBouncer ground-truth verification**:
  - Confirmed against `content/databases/facts/db-reference.json` (`live-postgres-17.12` and `pgbouncer-1.23-docs`) that `max_connections` defaults to `100`, `superuser_reserved_connections` defaults to `3`, `work_mem` defaults to `4 MiB` (`4096` kB), `pool_mode` defaults to `session`, `max_client_conn` defaults to `100`, `default_pool_size` defaults to `20`, `max_db_connections` defaults to `0` (unlimited), and `reserve_pool_size` defaults to `0`.
  - Confirmed `500 × 4 = 2,000`, `2,000 × 10 MiB = 20,000 MiB`, `500 × 1 = 500`, and `16 × 10 MiB = 160 MiB` arithmetic matches `metrics`, `changes`, and panels across Steps 1–10.
- **#2 (Exact `max_connections` vs `superuser_reserved_connections` `FATAL` errors)**: Empirically tested `max_connections = 4` with `superuser_reserved_connections = 3` on `postgres:17-alpine` (`PostgreSQL 17.12`). Non-superuser `appuser` hitting the non-superuser cap fails with `FATAL: remaining connection slots are reserved for roles with the SUPERUSER attribute`, while `FATAL: sorry, too many clients already` is only returned once all slots (including the 3 superuser slots) fill. Updated Step 2 body to distinguish non-superuser rejection past 97 slots from full 100-slot exhaustion (97 app + 3 admin), and replaced the non-GUC panel line `'! superuser_reserved = 3'` with `'! superuser_reserved_connections=3'` and `'! FATAL: reserved / too many'`.
- **#3 & #5 (Illustrative latency labeling)**: Added `(illustrative)` to Step 3’s `420 ms` P99 figure so all scenario latency/RAM figures are consistently marked illustrative.
- **#8 (SQL `PREPARE` vs protocol-level prepared statements + `SET LOCAL`)**: Refined Step 8 body to distinguish SQL-level `PREPARE` statements (which break across pooled backends) from PgBouncer 1.21+ protocol-level prepared-statement handling via `max_prepared_statements` (while session `SET` and temp tables still break), and noted `SET LOCAL` inside transactions in the Step 8 callout for continuity with `security-multitenancy`.
- **Verified continuity & exact `next` pointer**: Confirmed all 4 `<span class="term">` tags (`backend process`, `connection pool`, `session pooling`, `transaction pooling`) have 0 duplicates across all 173 terms in Modules 01–08. Verified exact `next` callout title (`Monitoring, Slow Queries & Core Tuning`) against `content/databases/subject.js` and `content/databases/lessons/observability-tuning.js`.

## 2. Learnability, Glossary & Diagram Geometry Fixes

- **Glossary `sentenceAt` self-containment (`engine/digest.js`)**: Verified all 4 `<span class="term">` sentences are self-contained (`22–25` words each), all 10 step bodies are `49–101` words, max sentence length is `≤ 25` words, `0` em dashes (`—`), and typographic `’ “ ”` throughout.
- **Steps 1–4 (`c2pg`) packet-on-label fix**: Visual inspection of Step 3 (`databases--connection-pooling--3.png`) showed the yellow `txn` packet at the elbow bend (`mid: 0.55`) overlapping the trailing `'s'` of `'2,000 active conns'`. Aligned `workers` (Step 1) and `api` (Steps 2–4) to `y: 114` (matching `pg` at `y: 114`) so `c2pg` renders straight horizontally with labels riding `-12 px` above the line (`labelAt: 0.28` in Step 2 to clear the `✕` mark).
- **Step 6 (`wait2q`) label clearance**: Aligned `waiting` from `y: 246` to `y: 250` (matching `waitQueue`) and set `labelAt: 0.28` on `wait2q` so `'blocked'` sits cleanly left of the `✕` marker and `PgBouncer` zone border on both desktop and phone views.

## 3. Quiz Changes

- **Q3**: Tightened option 3 (`'It loans a backend only between BEGIN and COMMIT, freeing it once the txn finishes'` → `'It loans a backend only during a transaction, freeing it on COMMIT or ROLLBACK'`, 78 chars) to match lesson terminology and keep options balanced (`76–82` chars).
- **Q1–Q5 audit**: Confirmed scenario-grounded questions, single unambiguous right answers, balanced option lengths (`75–88` chars across all questions), varied answer indices (`[2, 0, 3, 1, 2]`), and accurate `why` explanations.

## 4. Verification

- `npm run validate -- databases/connection-pooling` → `1 lessons checked, 10 steps · 0 errors · 0 warnings`
- `npm run facts -- databases` → `1296 mentions of known names · 0 names not in databases/facts/db-reference.json`
- `npm run content -- databases/connection-pooling --all` → `1 lesson · 0 likely mistakes (!) · 0 to review (·)` (no `checks.ignore` needed)
- Screenshots inspected across desktop (`1440×900` all 10 steps initially, then updated steps `1, 2, 3, 4, 6`), phone (`390×844` all 10 steps initially, then `3, 6`), and dark mode (`Step 6`); `/tmp/shots-review-m08b` removed afterwards.

## 5. Vitess & Neki Integration Addendum

- **#9 (`Pool sizing`) & #10 (`Recap`)**: Noted built-in connection multiplexing in sharded proxy/sidecar layers (**Vitess** `VTGate` + `VTTablet`, **Neki** router + sidecar) bounding shard connections without a separate PgBouncer hop.
- Verified with `npm run validate -- databases/connection-pooling` (`0` errors, `0` warnings), `npm run content -- databases/connection-pooling --all` (`0` `!`, `0` `·`), `npm run facts -- databases` (`0` unknown names), and Steps 9 & 10 screenshots (`shots/` cleaned).
