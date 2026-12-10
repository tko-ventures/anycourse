# Review: `databases/index-design`

Independent review of `content/databases/lessons/index-design.js` against `docs/REVIEW.md`, `docs/AUTHORING.md`, `notes/databases/plan.md`, `content/databases/facts/db-reference.json`, `content/databases/lab/README.md`, `content/databases/subject.js`, Modules 01–02 lessons, and desktop/phone screenshots.

## 1. Facts & Continuity Fixes

- **#4 (Column order): `'scan all'` → `'walk time'`**. With `WHERE merchant_id = 1 AND created_at >= ... ORDER BY created_at DESC LIMIT 20`, a reversed `(created_at DESC, merchant_id)` index walks backward from recent timestamps skipping unrelated merchants until 20 Merchant A rows match (`1,850` buffers), rather than scanning all 5M rows.
- **#6 (Covering): `'Uncleaned pages'` → `'Pages not yet marked all-visible'` / `'! unvacuumed pages check heap'`**. Replaced informal `"uncleaned"` wording in prose and the `Covering INCLUDE index` panel with exact PostgreSQL visibility-map terminology setting up step 7.
- **#7 (Visibility): clarify `pg_visibility` role**. Changed `"Run VACUUM ANALYZE transactions so pg_visibility sees all-visible pages"` → `"Run VACUUM ANALYZE transactions to mark pages all-visible (inspectable via pg_visibility)"`, since `VACUUM` updates the visibility map while `pg_visibility` is an inspection extension. Verified PostgreSQL 17.12 lab output (`Heap Fetches: 0`, `Buffers: shared hit=4 read=2`, `0.074 ms` / `~0.07 ms`) against `content/databases/lab/README.md`.
- **#9 (Expr & sort): scale `LOWER(email)` size to the 5M-row table & clarify sort mismatch**. On this illustrative 5M-row table where one narrow `BIGINT` index (`(merchant_id)`) is `110 MiB` (#1), changed `LOWER(email)` from `20 MiB` (`175 MiB` total) to `120 MiB` (`155 + 120 = 275 MiB` total) to match `1.02× → 2.02×` write overhead consistently (`node -e "155+120"` → `275`). Clarified `"not mixed direction mismatches"` → `"not mixed (merchant_id ASC, created_at ASC)"`, and updated `#10` `changes` (`275 → 460 MiB`).
- **#10 (Index bloat): make the 4 full B+Trees explicit**. Updated `bloat3` from `'idx_tx_created + extras'` (`198 MiB · idx_scan = 0`) to `'idx_tx_created + 1 unused'` (`198 MiB · 2 trees, idx_scan=0`) so `1 + 1 + 2 = 4` full B+Trees matches `"update 4 full B+Trees"` and `4×` write overhead cleanly; updated `#10` and `#11` `changes` to match.
- **Verified defaults & continuity**: Confirmed `shared_buffers` (`128 MiB`), `pg_visibility`, `pg_stat_user_indexes`, and `pg_relation_size` against `content/databases/facts/db-reference.json`, exact next-lesson title (`Hash, GIN, GiST, BRIN & Full-Text Indexes`) against `content/databases/subject.js`, and zero re-wrapped `<span class="term">` terms from Modules 01–02.

## 2. Learnability, Glossary & Diagram Geometry Fixes

- **#7 (`v2vm` border crossing, visual inspection)**: In the initial `#7` screenshot, `marks clean` crossed directly over the left border of `Heap & Visibility Map`. Repositioned `vacuum` (`168, 306`) and `labPanel` (`y: 420`) and set `v2vm` `mid: 0.45, labelAt: 0.24` so `'marks clean'` sits cleanly outside the zone border.
- **#9 (`idxSort`, `matchRow`, `i2h` key alignment, visual inspection)**: `idxSort` (`['A9', 'A8', 'B9', 'B8', 'C9']`) previously highlighted `B9` (`0-2`) and linked `i2h` from `B9` to `C` (`fromCell: 2, toCell: 2`) while flow key `'A'` traveled to `matchRow` (`0-1`). Updated `idxSort` `cells: { '0-1': 'hot' }` (`A9`, `A8`) and `i2h` `fromCell: 0, toCell: 0` (`A9` → `A`).
- **#10 (`d2b` packet/label overlap, visual inspection)**: In the initial `#10` screenshot, the `page` flow packet sat directly over `'evicts hot'`. Shifted `bufPool` (`y: 298`), `bloatPanel`/`auditPanel` (`y: 426`), and `d2b` `labelAt: 0.72` so `'evicts hot'` renders cleanly.
- **Glossary & text checks (`engine/digest.js`)**: Verified all 11 steps are 59–77 body words, max sentence 25 words (`0` sentences > 25), `0` em dashes (`—`), `0` straight quotes in prose, and all 6 `<span class="term">` definitions (`composite index`, `selectivity`, `covering index`, `index-only scan`, `visibility map`, `partial index`) are self-contained.

## 3. Quiz Changes

- **Q5**: Refined Option 1 (`replace idx_tx_merchant using the composite prefix` → `drop idx_tx_merchant covered by the composite prefix`, plus `after checking all nodes` to align with #10's replica warning) and replaced Option 3 (`Lower shared_buffers to zero...`, invalid in PostgreSQL) with `'Disable autovacuum so unused B+Trees stop consuming write overhead and buffer memory on disk'`. Preserved balanced option lengths (`92 / 98 / 90 / 92` chars) and varied answer indices (`[1, 2, 0, 3, 1]`).

## 4. Verification

- `npm run validate -- databases/index-design` → `1 lessons checked, 11 steps · 0 errors · 0 warnings`
- `npm run facts -- databases` → `526 mentions of known names · 0 names not in databases/facts/db-reference.json`
- `npm run content -- databases/index-design databases/specialized-indexes --all` → `2 lessons · 0 likely mistakes (!) · 0 to review (·)`
- Screenshots inspected across steps 1–11 (`1440×900`) and step 7 (`390×844` phone), including re-inspection of steps 4, 6, 7, 9, 10, 11 after final edits; `/tmp/shots-review-m03a` deleted afterwards.
