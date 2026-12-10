# Review: `databases/json-timeseries-patterns`

Independent review of `content/databases/lessons/json-timeseries-patterns.js` against `docs/REVIEW.md`, `docs/AUTHORING.md`, `notes/databases/plan.md`, `content/databases/facts/db-reference.json`, `content/databases/lab/README.md`, Modules 01–04 (`index-design.js`, `specialized-indexes.js`, `vacuum-bloat.js`), and desktop/phone screenshots.

## 1. Facts & Continuity Fixes

- **PostgreSQL 17.12 names & mechanics verified against `db-reference.json`**: Confirmed `block_size = 8192 B (8 KiB)`, `shared_buffers = 128 MiB`, `pg_toast` (`> ~2 KiB` out-of-line storage with 18-byte `varatt_external` heap pointers and ~2 KiB chunks), `pg_relation_size`, and `pg_total_relation_size`. Verified PostgreSQL 12+ `GENERATED ALWAYS AS (...) STORED`, PostgreSQL 12+ `ALTER TYPE ... ADD VALUE` transactional support vs table-rewrite requirement on value removal/reordering, and SQLSTATE `23505` (`unique_violation`).
- **#4 (`Slim selects`)**: Clarified the callout comparing `pg_relation_size` vs `pg_total_relation_size` so it reflects that `pg_total_relation_size` includes both `pg_toast` and index forks (`to see when hidden pg_toast and index storage outweighs the main heap`).
- **#9 (`Soft delete` SQL syntax in panel)**: Replaced invalid constraint syntax `+ fix: UNIQUE (code)` / `WHERE deleted_at IS NULL` in `Why Plain UNIQUE Fails` with valid PostgreSQL partial unique index syntax (`+ CREATE UNIQUE INDEX ON merchants` / `  (code) WHERE deleted_at IS NULL`), fitting cleanly within 34 characters.
- **#10 (`Recap` storage consistency)**: Aligned `sizeMb` from `298 MiB` to `302 MiB` (`~ Storage 306 → 302 MiB`) because Step 10’s scene displays both `ledger_entries` and `idempotency_keys` (matching Step 8’s `302 MiB` footprint once Step 9’s soft-delete bloat is removed).
- **Cross-lesson term & next-lesson continuity verified**: Zero duplicate `<span class="term">` tags across Modules 01–05 (`108` unique terms; `GIN` and `partial index` remain cleanly defined in Module 03 without re-wrapping). Step 10 (`Recap`) `next` callout points to `Zero-Downtime Schema Migrations`, matching `content/databases/subject.js`.

## 2. Learnability, Glossary & Diagram Fixes

- **Glossary self-containment (`engine/digest.js`)**:
  - **#2 (`JSONB`)**: Rewrote opening sentence from imperative advice (`Keep hot columns typed, and pack sparse fields into JSONB...`) to a standalone definition (`JSONB is PostgreSQL’s binary decomposed JSON format, storing pre-parsed keys without reparsing text and supporting GIN indexing.`).
  - **#3 (`TOAST`)**: Clarified `Past roughly 2 KiB per row` for tuple-size threshold clarity.
  - **#7 (`double-entry ledger`)**: Decoupled glossary sentence from Meridian Pay (`A double-entry ledger is an append-only accounting journal where every transfer writes balanced debit and credit rows summing to zero.`).
  - **#8 (`idempotency key`)**: Decoupled glossary sentence from Payment API (`An idempotency key is a client-generated unique token identifying one logical request so duplicate retries are detected and skipped.`).
- **#7 & #8 false red storage chips**: Added `tone: 'none'` on `sizeMb` (`298 MiB` in Step 7, `302 MiB` in Step 8) so healthy audit/idempotency storage additions do not render as red failure chips.
- **#7, #8, #10 `ledger_entries` mark alignment & link label**:
  - Updated `ledgerLog` default keys to `['A', 'B', 'C', 'D']` and moved `+$100 B` / `B +100` markers from `mark(2, ...)` (which sat under cell `C`) to `mark(1, ...)` directly over cell `B`, stacking cleanly via `markTiers` above `Double-Entry Journal` / `Schema Patterns Summary`.
  - Changed Step 8 `db2tbl` from dashed `'skip dup'` to solid green `'append once'` so the `commit` flow (`s2db → db2tbl`) matches the diagram label while `p2db → db2bot` (`retry K1 → UNIQUE check`) bounces duplicate retries back cleanly.

## 3. Quiz Changes

- Audited all 5 questions (`Q1–Q5`): verified scenario-based reasoning, unambiguous single right answers (`answer` indices `2, 0, 3, 1, 2`), balanced option lengths (`74–89` chars), realistic distractors (`ENUM` PG 12 `ADD VALUE`, external-cache race window, `block_size` / `shared_buffers`), and accurate `why` explanations. No edits needed.

## 4. Verification

- `npm run validate -- databases/json-timeseries-patterns` → `1 lessons checked, 10 steps · 0 errors · 0 warnings`
- `npm run facts -- databases` → `756 mentions of known names · 0 names not in databases/facts/db-reference.json`
- `npm run content -- databases/normalization-keys databases/json-timeseries-patterns --all` → `2 lessons · 0 likely mistakes (!) · 0 to review (·)` (no `checks.ignore` needed)
- `engine/digest.js` check → all 10 steps 51–78 body words, max sentence 25 words, 0 em dashes, 0 straight quotes in prose, all 5 `<span class="term">` glossary definitions verified.
- Screenshots inspected across steps 1–10 (`1440×900`) and step 7 (`390×844` phone), including post-edit verification; temporary `/tmp/shots-review-m05a*` directories deleted afterwards.
