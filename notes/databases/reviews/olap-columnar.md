# Review: `databases/olap-columnar`

Independent review of `content/databases/lessons/olap-columnar.js` against `docs/REVIEW.md`, `docs/AUTHORING.md`, `docs/GROUND-TRUTH.md`, `notes/databases/plan.md`, `content/databases/facts/db-reference.json`, `content/databases/lessons/pages-buffer-pool.js`, `content/databases/lessons/nosql-models.js`, and desktop/phone/dark screenshots.

## 1. Facts & Continuity Fixes

- **PostgreSQL 17.12 ground-truth verification**: Confirmed against `content/databases/facts/db-reference.json` (`live-postgres-17.12` / `postgres-17.12-catalog-and-docs`) that `block_size` defaults to `8192 B (8 KiB)`, `shared_buffers` defaults to `128 MiB`, `wal_level` defaults to `replica` (with `logical` for CDC), and `pg_wal` stores 16 MiB WAL segment files.
- **#2 (Buffer cache scan-ring continuity)**: `pages-buffer-pool` (Lesson 2) already teaches that PostgreSQL confines a single sequential scan past `shared_buffers / 4` to a small ring buffer. Updated Step 2 body (`"Heavy scans and wide joins sweep hot merchant pages from the OS page cache and shared_buffers, saturating disk I/O"`) and panel (`! Cold I/O sweeps hot OLTP cache`) so Lesson 28 aligns cleanly with Lesson 2 without claiming a single `SeqScan` alone evicts `shared_buffers`.
- **#3–#9 (Live BI vs CDC diagram-to-text consistency)**: Steps 3, 4, 5, 6, and 8 previously kept `oltp` labeled `still hit by BI` / `needs CDC sync` and `oltpHit = 48%` while disconnecting `Reporting BI` from `PostgreSQL 17` in the diagram (and Step 9 wrote `"Moving Reporting BI off PostgreSQL restores OLTP cache hit to 99%"`). Added a dashed amber `live BI` link (`a2db`) from `Reporting BI` to `PostgreSQL 17` in Steps 3–6 and 8, clarified in Step 3 body that historical snapshots moved to columnar storage while live BI still hits PostgreSQL until CDC syncs new rows, and updated `changes` in Steps 3, 7, 8, and 9 accordingly.
- **#3, #4, #7, #9 (`colPayload` column-count math)**: Renamed `'payload (22+)'` to `'extra (22)'` (`amount_cents` + `currency` + `merchant_id` + `22` extra columns = `25` columns total; `1 + 22 = 23` unused columns skipped), matching Step 1–3 counts and updating `changes` in Steps 3, 7, 8, and 9.
- **#4 (`colAmount` encoding label)**: Changed `amount_cents` badge from `'delta+bit'` to `'bit-pack'` (`50, 82, 15, 90` are non-monotonic amounts, whereas monotonic `created_at` uses delta encoding as shown in the codecs panel) and explicitly explained bit-packing + delta encoding in Step 4 body.
- **#5 (5-row-group zone-map arithmetic)**: Step 5 previously showed 3 groups (`Group 0`, `Group 1`, `Group 2`) while claiming `40 → 8 MiB` (`1/5` of `40 MiB`, matching Quiz Q3's `5 row groups`). Updated zone sub to `'5 × 8 MiB'`, renamed the second pruned card to `'Groups 1–3 · max 420k'`, renamed the read card to `'Group 4 · min 421k / max 980k'` (`'1 of 5 groups → read 8 MiB'`), and updated `zmPanel` to `'+ Skips Groups 0–3 (32 MiB pruned)'` plus `changes` in Steps 5–6.
- **#7 (64 MiB rewrite vs 40 MiB scan math)**: Clarified in Step 7 body and `costPanel` that rewriting one full **25-column** compressed row group (`64 MiB`, illustrative) costs 420 ms—resolving why a single-row `UPDATE` rewrites 64 MiB when a 2-column scan of one group was only 8 MiB.
- **Verified continuity & exact `next` pointer**: Confirmed all 5 `<span class="term">` tags (`OLTP`, `OLAP`, `columnar storage`, `zone map`, `vectorized execution`) have 0 duplicates across all 173 terms in Modules 01–08. Verified exact `next` callout title (`Key-Value, Document, Wide-Column, Graph & Vector Stores`) against `content/databases/subject.js`.

## 2. Learnability, Glossary & Diagram Geometry Fixes

- **Glossary `sentenceAt` self-containment (`engine/digest.js`)**: Rewrote `<span class="term">` sentences for `OLTP` (#1, removed deictic `"Those"`), `OLAP` (#2, leading declarative definition), `zone map` (#5, added pruning purpose), and `vectorized execution` (#6, removed leading `"Instead,"`). All 10 step bodies stay within `57–93` words, max sentence length `25` words (`0` sentences `> 25`), `0` em dashes (`—`), and typographic `’ “ ”` throughout.
- **Diagram verification**: Verified `a2db` (`live BI`) in Steps 3–6 and 8 routes cleanly in the corridor between `Checkout`/`Reporting BI` and `PostgreSQL 17`/`Column Engine` without overlapping nodes or labels, and verified `'extra (22)'` sits comfortably inside `colZone` with clean link clearance.

## 3. Quiz Changes

- **Q1**: Updated option 1 (`'Row storage reads all 25 columns per tuple, saturating I/O and evicting hot OLTP cache'`, 86 chars) and `why` to match Step 2's cache and I/O explanation.
- **Q2**: Replaced contradictory distractor 0 (`'store all values as uncompressed text'`) with a realistic misconception (`'Columnar engines pack 64 MiB blocks instead of 8 KiB pages so gzip finds more matches'`, 85 chars) and contrasted block size vs same-type column locality in `why`.
- **Q4**: Rotated options so the right answer moves from index `2` to `3`, balancing answer indices across Q1–Q5 to `[1, 2, 0, 3, 2]` (every index `0–3` represented).

## 4. Verification

- `npm run validate -- databases/olap-columnar` → `1 lessons checked, 10 steps · 0 errors · 0 warnings`
- `npm run facts -- databases` → `1295 mentions of known names · 0 names not in databases/facts/db-reference.json`
- `npm run content -- databases/olap-columnar --all` → `1 lesson · 0 likely mistakes (!) · 0 to review (·)` (no `checks.ignore` needed)
- `engine/digest.js` audit → 5 unique terms (0 duplicates across all 173 terms in Modules 01–08), body `57–93` words, max sentence `25` words, `0` em dashes.
- Screenshots inspected across desktop (`1440×900` Steps 1–10), phone (`390×844` Steps 2, 3, 5, 7, 9, 10), and dark mode (`Step 9`); `/tmp/shots-review-m08a` deleted after verification.
