# Review: `databases/btrees`

Independent review of `content/databases/lessons/btrees.js` against `docs/REVIEW.md`, `docs/AUTHORING.md`, `notes/databases/plan.md`, `content/databases/facts/db-reference.json`, `content/databases/lessons/why-databases.js`, `content/databases/lessons/pages-buffer-pool.js`, and desktop/phone screenshots.

## 1. Facts & Continuity Fixes

- **#3 (Sorted file): align `PAGES READ: 100K` metric with binary-search prose**. Text mentioned ~17 binary-search hops while `hops` remained `100,000` (`Pages read: 100K`). Clarified that inserting `B` into full Page 0 must `"read, shift, and rewrite up to 100,000 pages, stalling writes"`, and updated the `Sorted heap stalls writes` panel (`! reads & shifts 100k pages`), making the `100K` metric accurate before dropping to `3` in step 4.
- **#4 (B+Tree root): `(page, offset)` → `(page, slot)`**. Aligned both the step 4 body and `l2toHeap` link label with step 9 and `pages-buffer-pool` (`(page, slot)`), avoiding confusion between PostgreSQL’s 1-based slot index (`OffsetNumber`) and raw byte offsets.
- **#8 (Random keys): nuance split utilization vs steady state**. Updated `"keep leaf pages roughly 50% full"` → `"leave freshly split leaves roughly 50% full"` and callout `"~2× bloated tree size"` → `"up to ~2× larger, fragmented trees"`, matching both the 50%-filled split slots drawn in the diagram and Yao steady-state B+Tree fill behavior.
- **#10 (Write cost): clarify traversal wording**. Updated `"touches 12 index pages"` → `"walks 12 index pages plus the heap"` (`3 indexes × 4 hops = 12`).
- **Verified defaults & continuity**: Confirmed PostgreSQL 17.12 (`default_table_access_method = heap`, `block_size = 8192`, `shared_buffers = 128 MiB`, `pg_class`, `pg_index`, `pageinspect`), MySQL InnoDB 8.4 (`innodb_page_size = 16 KiB`), exact next-lesson title (`LSM-Trees, Memtables & Compaction`), and zero re-wrapped terms from `why-databases` or `pages-buffer-pool`.

## 2. Learnability, Glossary & Diagram Geometry Fixes

- **#9 (Clustered): remove duplicate `<span class="term">clustered index</span>`**. Previously wrapped `clustered index` twice across paragraphs 2 and 3, causing `engine/digest.js` to extract the non-defining first sentence (`"...uses a clustered index."`) for the Glossary. Rewrote paragraph 2 (`"...stores table rows directly inside the primary key tree."`) so `<span class="term">clustered index</span>` wraps only its first, self-contained definition sentence in paragraph 3 (`19` words).
- **#10 & #11 (`writeScene` link routing, visual inspection)**: In `databases--btrees--10.png` and `11.png`, the vertical drop of `dbIdx3` cut across the `"4."` of `"4. tree 3"`. Adjusted `mid: 0.28` and `labelAt` (`0.83`, `0.78`, `0.78`, `0.84`) across `dbHeap`, `dbIdx1`, `dbIdx2`, and `dbIdx3` so every label sits centered on its horizontal entry segment well clear of the corner.

## 3. Quiz Changes

- **Q3**: Replaced `"~50% fill, and cache misses"` with `"~50% split fill, and misses"` and tightened `why` to `"leaving newly split pages roughly half full"` for precision and balanced option length.
- **Q5**: Aligned stem with the 3-index scenario from step 10 (`Reporting adds two secondary B+Tree indexes alongside merchant_id...`), specified `"INSERT, DELETE, or indexed-column UPDATE"` (matching PostgreSQL HOT-update accuracy in step 10), balanced option lengths (`98–101` chars), and shifted `answer` from `0` to `1` (giving quiz answer distribution `1, 0, 2, 3, 1`).

## 4. Verification

- `npm run validate -- databases/btrees` → `1 lessons checked, 11 steps · 0 errors · 0 warnings`
- `npm run facts -- databases` → `104 mentions of known names · 0 names not in databases/facts/db-reference.json`
- `npm run content -- databases/btrees databases/lsm-trees --all` → `2 lessons · 0 likely mistakes (!) · 0 to review (·)`
- `engine/digest.js` audit → all 11 steps 51–93 body words, 0 sentences > 25 words, 0 em dashes (`—`), 0 straight quotes in prose/quiz, all 5 glossary definitions (`heap`, `B+Tree`, `fanout`, `page split`, `clustered index`) self-contained.
- Screenshots inspected across steps 1–11 (`1440x900`) and step 7 (`390x844`), including re-verification after the final edit; `/tmp/shots-review-m01b` deleted afterwards.
