# Review: `databases/specialized-indexes`

Independent review of `content/databases/lessons/specialized-indexes.js` against `docs/REVIEW.md`, `docs/AUTHORING.md`, `notes/databases/plan.md`, `content/databases/facts/db-reference.json`, `content/databases/subject.js`, Modules 01–02 lessons + `index-design.js`, and desktop/phone screenshots.

## 1. Facts & Continuity Fixes

- **Added missing `#7 (Full-text)` step (`10 → 11` steps, `minutes: 10 → 11`)**: The lesson title (`Hash, GIN, GiST, BRIN & Full-Text Indexes`) promised full-text indexes, yet `tsvector` / `tsquery` / `@@` lexeme search was missing completely. Added `#7 (Full-text)`: defines `<span class="term">full-text index</span>`, contrasts `to_tsvector('english', note)` word stemming and stop-word removal against raw substring `pg_trgm` matching, and grounds `default_text_search_config` (`pg_catalog.simple` default in `db-reference.json`). Updated `summary`, `goals`, `#1` `workPanel`/body, `#8` `changes`, and `#11` Recap takeaways.
- **#3 (Hash index): remove `"fixed"` buckets & clarify size comparison**: Changed `"straight to fixed buckets"` → `"straight to buckets"` because PostgreSQL hash indexes dynamically split buckets as tables grow. Clarified `"38 MiB vs 64 MiB"` → `"stores only a 32-bit hash instead of 64-byte tokens (an illustrative 38 MiB here)"` so the comparison does not confuse the token hash index with #1's `merchant_id` B+Tree. Updated `#3` `changes` (`Hash Index · O(1) Buckets` → `Hash Index · O(1)`) to match the zone label.
- **#10 (BRIN blocks): clarify `1 MiB` heap block range vs BRIN size**: Updated `"128 pages (1 MiB at 8 KiB per page)"` → `"128 pages (1 MiB of heap per entry)"` (`128 × 8 KiB = 1 MiB`) so learners do not conflate one heap range's size with the `1 MiB` BRIN index.
- **Verified defaults & continuity**: Confirmed `gin_pending_list_limit` (`4 MiB` / `4096 KiB`), `default_text_search_config` (`pg_catalog.simple`), `shared_buffers` (`128 MiB`), `pg_trgm`, `pg_relation_size`, and `pg_stat_user_indexes` in `content/databases/facts/db-reference.json`; verified exact next-lesson title (`The Query Planner, Statistics & EXPLAIN`) against `content/databases/subject.js`; verified zero re-wrapped `<span class="term">` terms from earlier lessons.

## 2. Learnability, Metrics & Diagram Geometry Fixes

- **#2 (`db2heap` tag overlap, visual inspection)**: In the initial `#2` screenshot, `db2heap` (`seq scan`) exited `DB Engine` from `fromSide: 'b'` straight through its red `1M rows scanned` pill. Routed `db2heap` cleanly from `fromSide: 'r', fromShift: 14, toSide: 'l', mid: 0.28, labelAt: 0.68` down the empty corridor clear of both `1M rows scanned` and `db2idx`.
- **#3, #4, #5, #6 (`heapRow` highlighted cell alignment, visual inspection)**: `heapRow` keys are `['F', 'B', 'A', 'D', 'C', 'E']`. Aligned highlighted cells with each step's actual matching keys: `#3` `{ 3: 'hot' }` → `{ 4: 'hot' }` (`C`, matching `Hash buckets` cell 2 `C` and flow `C`); `#4` & `#5` `{ 0, 2, 3, 5 }` → `{ 0, 2, 3, 4 }` (`F, A, D, C`, matching `Posting list` `A, C, D, F`); `#6` `{ 0, 2, 4 }` → `{ 2, 4, 5 }` (`A, C, E`, matching `Candidate TIDs` `A, C, E`).
- **#4 & #10–#11 (Metric tone consistency, visual inspection)**: In `#4` (`GIN inverted`, `solution`), `better: 'lower'` auto-colored `140 MiB`, `120` rows, and `3 ms` all red against `#3`'s point-lookup hash index (`38 MiB / 1 / 1 ms`). Set `#4` metrics to `{ idxMb: { v: 140, tone: 'none' }, rows: { v: 120, tone: 'good' }, queryMs: { v: 3, tone: 'good' } }`. In `#10` (`BRIN blocks`, `solution`) and `#11` (`Recap`), set `rows: { v: 1024, tone: 'none' }` so scanning a contiguous 128-page range does not render as a red failure relative to `#9`'s `500` random TIDs.
- **Glossary & text checks (`engine/digest.js`)**: Verified all 11 steps are 53–70 body words, max sentence 24 words (`0` sentences > 25), `0` em dashes (`—`), `0` straight quotes in prose, and all 7 `<span class="term">` definitions (`hash index`, `GIN`, `posting list`, `trigram`, `full-text index`, `GiST`, `BRIN`) are self-contained.

## 3. Quiz Changes

- **Q3**: Replaced Option 0 (`BRIN`) with a realistic full-text misconception (`'A GIN full-text index with to_tsvector, which matches arbitrary substrings inside words'`) and updated `why` to contrast whole-word stemmed `to_tsvector` lexemes with 3-char `pg_trgm` substrings (`87 / 79 / 78 / 84` chars).
- **Q4**: Clarified in `why` that B+Tree `UNIQUE` constraints only catch identical ranges, unlike `EXCLUDE USING gist` with `&&`. Answer distribution stays varied at `[2, 0, 3, 1, 2]`.

## 4. Verification

- `npm run validate -- databases/specialized-indexes` → `1 lessons checked, 11 steps · 0 errors · 0 warnings`
- `npm run facts -- databases` → `526 mentions of known names · 0 names not in databases/facts/db-reference.json`
- `npm run content -- databases/index-design databases/specialized-indexes --all` → `2 lessons · 0 likely mistakes (!) · 0 to review (·)`
- Screenshots inspected across all steps (`1440×900`) and phone size (`390×844` on final step 10), including re-inspection of steps 1, 2, 3, 4, 5, 6, 7, 8, 10, 11 after edits; `/tmp/shots-review-m03a` deleted afterwards.
