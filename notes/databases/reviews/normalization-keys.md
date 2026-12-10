# Review: `databases/normalization-keys`

Independent review of `content/databases/lessons/normalization-keys.js` against `docs/REVIEW.md`, `docs/AUTHORING.md`, `notes/databases/plan.md`, `content/databases/facts/db-reference.json`, `content/databases/lab/README.md`, Modules 01–04 (`btrees.js`, `pages-buffer-pool.js`, `acid-locking.js`), live `sqlite3` 3.51.0 checks, and desktop/phone screenshots.

## 1. Facts & Continuity Fixes

- **PostgreSQL 17.12 & SQLite 3.51.0 defaults verified**: Confirmed `block_size = 8192 B (8 KiB)` and `shared_buffers = 128 MiB` against `db-reference.json`. Tested `PRAGMA foreign_keys` live on `sqlite3` `3.51.0`: default is `0` (`OFF`), permitting orphan insert `INSERT INTO tx VALUES (1, 999);` (`orphan_count_when_0|1`), whereas setting `PRAGMA foreign_keys = 1;` enforces the constraint (`Error: stepping, FOREIGN KEY constraint failed (19)`).
- **#1 & #4 (`Flat table`, `Surrogate PK` — integrity-gap arithmetic)**: Clarified the baseline `3` integrity gaps in Step 1 (`missing an immutable row ID, parent link check, and positive-amount rule` without prematurely using `primary key` / `foreign key` before their definitions in Steps 4 and 7) and noted in Step 4 why switching to an immutable 8-byte `BIGINT` closes one gap (`3 → 2`), aligning the full `3 → 2 → 0 → 1 → 0` sequence across Steps 1–9.
- **#3 (`1NF–3NF`)**: Distinguished 2NF vs 3NF accurately (`1NF keeps values atomic, 2NF removes partial-key dependencies, and 3NF ties non-key columns solely to the key`), matching the 3NF callout (`“the key, the whole key, and nothing but the key”`) and keeping row-width arithmetic exact (`240 → 96 → 80 → 88 → 92 B`).
- **#5 (`UUIDv4 splits`) & `goals` alignment**: Matched Goal 4 (`step: 5`) to Step 5’s actual topic (`Why random UUIDv4 triggers B+Tree leaf splits and cache thrash`) so the learner is not marked as having learned UUIDv7 before Step 6 introduces it.
- **#8 (`FK index trap`)**: Replaced vague `triggers a lock and sequential scan` with `holds its parent row lock while running a sequential scan across 5M child rows`, matching PostgreSQL 17’s parent-row `DELETE` lock vs unindexed child `RI_FKey_check` scan and MySQL InnoDB 8.4’s automatic child FK indexing.
- **Cross-lesson term & next-lesson continuity verified**: Zero duplicate `<span class="term">` tags across Modules 01–05 (`108` unique terms). Step 10 (`Recap`) `next` callout points to `Semi-Structured Data, Enums & Append-Only Ledgers`, matching `content/databases/subject.js`.

## 2. Learnability, Glossary & Diagram Fixes

- **Glossary self-containment (`engine/digest.js`)**: Refined Step 7’s `<span class="term">foreign key</span>` (`constrains non-null values in a child column...`, accounting for nullable FKs) and `<span class="term">referential integrity</span>` (`Enforcing referential integrity guarantees every non-null child reference points to an existing parent row.`).
- **#5, #7, #8, #9 `changes` cleanup**: Removed redundant `− Removed ...` phrasing in `−` entries while keeping exact node/panel coverage so `changes-match-diff` passes with zero review items.
- **#9 & #10 (`Fee snapshot` & `Recap` metric chip tone)**: Updated `rowBytes` on Step 9 and Step 10 from bare `92` to `{ v: 92, tone: 'none' }` so intentional `+4 B` historical `snapshot_fee_bps` denormalization does not flash a red error chip (`bad` tone) on Step 9 while keeping Step 10 identical to Step 9.

## 3. Quiz Changes

- **Q2**: Trimmed option 0 from 106 to 89 chars (`'Random 128-bit keys scatter writes across B+Tree leaves, splitting pages and thrashing RAM'`) so all four options sit cleanly at 87–94 chars.
- **Q3**: Removed the em dash (`—`) in `why` (`while PostgreSQL does not—scanning all 5M child rows...` → `while PostgreSQL does not. Without a manual index on <code>transactions (merchant_id)</code>, PostgreSQL scans all 5M child rows.`).
- **Q1, Q4, Q5**: Verified unambiguous single right answers, realistic distractors, balanced lengths, and varied answer indices (`2, 0, 3, 1, 2`).

## 4. Verification

- `npm run validate -- databases/normalization-keys` → `1 lessons checked, 10 steps · 0 errors · 0 warnings`
- `npm run facts -- databases` → `756 mentions of known names · 0 names not in databases/facts/db-reference.json`
- `npm run content -- databases/normalization-keys databases/json-timeseries-patterns --all` → `2 lessons · 0 likely mistakes (!) · 0 to review (·)` (no `checks.ignore` needed)
- `engine/digest.js` check → all 10 steps 42–67 body words, max sentence 25 words, 0 em dashes, 0 straight quotes in prose, all 5 `<span class="term">` glossary definitions verified.
- Screenshots inspected across steps 1–10 (`1440×900`) and step 8 (`390×844` phone), including post-edit verification; temporary `/tmp/shots-review-m05a*` directories deleted afterwards.
