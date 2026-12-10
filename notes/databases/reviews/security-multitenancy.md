# Review: `databases/security-multitenancy`

Independent review of `content/databases/lessons/security-multitenancy.js` against `docs/REVIEW.md`, `docs/AUTHORING.md`, `docs/GROUND-TRUTH.md`, `notes/databases/plan.md`, `content/databases/facts/db-reference.json`, live PostgreSQL 17.12 (`postgres:17-alpine`) verification, and desktop/phone/dark screenshots.

## 1. Facts & Continuity Fixes

- **PostgreSQL 17.12 & PgBouncer ground-truth verification**:
  - Confirmed against `content/databases/facts/db-reference.json` and live `PostgreSQL 17.12` (`postgres:17-alpine`): `ssl = off`, `ssl_min_protocol_version = TLSv1.2`, `password_encryption = scram-sha-256`, `statement_timeout = 0` (`0 ms`), `row_security = on`, `pg_hba.conf`, `pg_dump`, `pg_stat_statements`, `pg_class`, and PgBouncer `pool_mode = session` (`transaction` recommended).
  - Empirically verified `CREATE PUBLICATION whale_a FOR TABLE transactions WHERE (merchant_id = 1);` succeeds on `PostgreSQL 17.12` (`wal_level = logical`).
- **#1 (`Admin role`): `queries and credentials` → `queries and result rows`, `buffers` sublabel**: With `password_encryption = scram-sha-256`, SCRAM avoids sending raw passwords over the wire, whereas SQL queries and returned rows cross plain TCP unencrypted. Updated `buffers` helper default sublabel from `'decrypted 8 KiB pages'` to `'8 KiB RAM pages'` (since disk KMS encryption is introduced in Step 4).
- **#2 (`SQL injection`): explicit SQL opening quote in string concatenation template**: Replaced `'... WHERE code = ' + input` (which lacked the SQL opening quote inside the string literal and would produce an unterminated string with `' OR 1=1--`) with `"SELECT ... WHERE code = '" + input + "'"` (and updated `api` sublabel to `"WHERE code='" + input`), matching `! WHERE code='' OR 1=1--` in `sqliPanel`.
- **#3 (`Least priv`): opening action + `TLSv1.2` default minimum**: Rewrote Step 3’s first sentence to state the action directly (`Lock down transport and parsing using $1 parameter bindings, ssl = on (TLSv1.2 minimum default), and hostssl plus scram-sha-256 in pg_hba.conf`).
- **#4 (`Encryption`) & Q2: `pg_stat_statements` normalization vs slow-query logs (`log_min_duration_statement`)**:
  - Tested `pg_stat_statements` and `log_min_duration_statement = 0` on `PostgreSQL 17.12`: `pg_stat_statements` normalizes literals to `$1, $2` (`SELECT tax_id FROM merchants_test WHERE merchant_id = $1`) and does **not** leak tax IDs (matching Lesson 31 `observability-tuning`), whereas slow-query parameter logs (`DETAIL: Parameters: $1 = '1', $2 = 'SECRET-TAX-42'`), compromised SQL sessions, and logical `pg_dump` exports do expose plaintext values. Replaced `pg_stat_statements logs` with `slow-query logs (log_min_duration_statement)` in Step 4 body, `encPanel`, and Quiz Q2.
  - Clarified envelope encryption diagram labels: changed `api2tls` `'TLS + DEK'` → `'TLS + enc'`, `buffers` `'cipher cols stay opaque'`, `disk` `'disk KMS + wrapped DEKs'`, and Step 4 `changes` `'~ Storage / pg_dump holds ciphertext + wrapped DEKs'`.
- **#5 (`3 models`) & Q3: `DB-per-tenant` and `20 objects` consistency**:
  - Corrected Step 5 bullet 1 (`separate pools and buffers fail past ~100 tenants` → `separate connection pools and per-DB overhead fail to scale across thousands of tenants`, since logical databases in one PostgreSQL cluster share `shared_buffers`).
  - Aligned `10,000 schemas × 20 objects (tables + indexes) = 200,000 pg_class rows` with Meridian Pay’s 12 core tables + indexes/sequences across Step 5 and Q3.
  - Resolved Step 5’s `objects: 200000` (warn) vs `picks shared model` contradiction by framing Step 5 as weighing the 3 models (`weighs 3 models`, `12 objs` / `200k objs` / `10k DBs`, `1 pool`) before Step 6 adopts shared tables (`200000 → 12`), and removed reverse `3. / 2. / 1.` prefixes from node labels.
- **#7 (`RLS gate`), Recap & Q4: `SUPERUSER` / `BYPASSRLS` vs `FORCE ROW LEVEL SECURITY` and `nullif(..., '')::int`**:
  - Empirically tested RLS on `PostgreSQL 17.12`: `ALTER TABLE transactions FORCE ROW LEVEL SECURITY` forces **table owners** (`migrator_ddl`) to obey RLS (`0` rows without `app.merchant_id`), whereas `SUPERUSER` and `BYPASSRLS` roles **always bypass RLS** even with `FORCE ROW LEVEL SECURITY` set (`count = 2`). Fixed Step 7 body, `rlsPanel`, Recap bullet 4, and Q4 `why` so readers are not misled into thinking `FORCE ROW LEVEL SECURITY` restricts `SUPERUSER`.
  - Empirically verified on `PostgreSQL 17.12` that after `COMMIT` with `SET LOCAL app.merchant_id = '1'`, `current_setting('app.merchant_id')` persists as `''` (throwing `invalid input syntax for type integer: ""`). Updated Step 7 body and `dbPanel` to show `current_setting('app.merchant_id', true)` wrapped in `nullif(..., '')::int` so unset/post-commit calls fail closed (`0` rows).
  - Unified `PgBouncer` sublabel in Step 7 (`SET LOCAL tenant_id` → `SET LOCAL per txn`).
- **#9 (`Guardrails`): `statement_timeout` enforcement attribution**: Corrected Step 9 `changes` (`'~ PgBouncer enforces statement_timeout 2 s'` → `'~ OLTP role enforces statement_timeout 2 s'`) and `pooler` sublabel (`'SET LOCAL + 2 s cap'` → `'SET LOCAL + rate cap'`), since `statement_timeout` is a PostgreSQL server GUC rather than a PgBouncer setting.
- **Verified continuity & exact `next` pointer**: Confirmed all 5 `<span class="term">` definitions (`SQL injection`, `envelope encryption`, `multi-tenancy`, `row-level security`, `noisy neighbor`) have 0 duplicates across all 173 terms in Modules 01–08. Verified exact `next` title (`Design a Global Double-Entry Payments Ledger`) against `content/databases/subject.js`.

## 2. Learnability, Glossary & Diagram Geometry Fixes

- **Prose & `long-text` check (`scripts/content-checks.mjs`)**: Split Step 5’s list lead-in sentence (`scale:` → `scale.`) so every sentence across all 10 steps is ≤ 25 words (`52–70` words per body step, `95` in recap). Phrased Step 7’s `current_setting('app.merchant_id', true)` + `nullif(..., '')::int` cleanly so no token exceeds 36 characters (`0` `long-text` items).
- **Step 4 (`wrap DEK` packet overlap)**: Set `kms2api` `labelAt: 0.34` so the moving `lock` diamond packet no longer sits directly over `wrap DEK` in desktop/phone renders.
- **Step 7 (`dbPanel` mid-identifier wrap)**: Refactored `dbPanel` (`w: 260`) lines so `current_setting('app.merchant_id', true)` never splits mid-identifier (`current_` / `setting`).
- **Step 9 (`logical CDC` label clearance)**: Adjusted `pgZone` (`y: 180, h: 292`), `silo` (`y: 412`), and `txns2silo` (`labelAt: 0.78`) so the `logical CDC` pill sits cleanly in the gap below `pgZone`’s bottom border instead of touching it.

## 3. Quiz Changes

- **Q2**: Replaced `pg_stat_statements` with `slow-query log` in stem, option 2 (`leaving older slow-query log entries unhashed`), and `why`; tightened option 0 length (`102 → 89` chars) to match options 1–3 (`86 / 84 / 81` chars).
- **Q3**: Updated `20 tables` → `20 objects` to stay consistent with Meridian Pay’s 12 core tables + indexes/sequences (`200,000` `pg_class` rows).
- **Q4**: Fixed `why` to clarify `FORCE ROW LEVEL SECURITY` restricts table owners while `SUPERUSER` and `BYPASSRLS` roles always bypass RLS.
- **Q1 & Q5**: Verified unambiguous single right answers, realistic distractors of balanced length (`75–89` chars), and varied answer indices (`[2, 0, 3, 1, 2]`).

## 4. Verification

- `npm run validate -- databases/security-multitenancy` → `1 lessons checked, 10 steps · 0 errors · 0 warnings`
- `npm run facts -- databases` → `1294 mentions of known names · 0 names not in databases/facts/db-reference.json`
- `npm run content -- databases/security-multitenancy --all` → `1 lesson · 0 likely mistakes (!) · 0 to review (·)` (no `checks.ignore` needed)
- `engine/digest.js` check → all 10 steps 52–95 words, 0 sentences > 25 words, 0 em dashes, 0 unintended straight quotes, all 5 `<span class="term">` glossary definitions verified self-contained.
- Screenshots inspected across desktop (`1440×900` all 10 steps before and after edits, plus Step 7 & Step 10 after final edit), phone (`390×844` all 10 steps initially, then `4, 7`), and dark mode (`Steps 7, 9`); `/tmp/shots-review-m08c` removed afterwards.
