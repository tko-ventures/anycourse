# Review: `databases/joins-aggregations`

Independent review of `content/databases/lessons/joins-aggregations.js` against `docs/REVIEW.md`, `docs/AUTHORING.md`, `notes/databases/plan.md`, `content/databases/facts/db-reference.json`, `content/databases/lab/README.md`, earlier lessons (`index-design`, `specialized-indexes`, `query-planner`, Modules 01–02), and desktop/phone screenshots.

## 1. Facts & Continuity Fixes

- **#5 (Temp disk spill): multi-batch Hash Join spill (`56 MiB` → `120 MiB`) & `log_temp_files` default**. Under `Batches: 16` for a `64 MiB` hash table, PostgreSQL partitions **both** the build input (`15/16 × 64 MiB = 60 MiB` spilled) and the matching probe batches to temporary files, so total spill cannot equal `64 - 8 = 56 MiB`. Updated body, `sqlPanel`, `tempDisk`, `h2disk`, `spillMb`, and #5–#6 `changes` to an illustrative `120 MiB` multi-batch spill across both inputs, and noted `log_temp_files` (`-1` default) in #5’s callout.
- **#7 (Merge join): panel typo (`unsort` → `unsorted`) & `changes` completeness**. Fixed `# Sort spills if unsort` → `# Sort spills if unsorted` and completed Step 7’s `changes` list (`− Session RAM, Hash Table, Global RAM Risk, Table Scans & unsorted transactions`, `+ Pre-Sorted Streams & tx sorted (A..C)`).
- **#9 (Parallel cost): explicit worker metric transition in `changes`**. Updated `~ Workers 1 & 2 expand to Workers 1–4 & 5–8 (3 → 8)` so the `3 → 8` worker increase is explicit.
- **Ground truth & continuity checks**: Verified `work_mem` (`4 MiB`), `hash_mem_multiplier` (`2`), `max_connections` (`100`), `max_parallel_workers_per_gather` (`2`), `max_parallel_workers` (`8`), `max_worker_processes` (`8`), `min_parallel_table_scan_size` (`8 MiB`), `parallel_leader_participation` (`on`), and `log_temp_files` (`-1`) against `content/databases/facts/db-reference.json`. Verified arithmetic (`4 × 2 = 8 MiB`, `200 × 64 MiB = 12,800 MiB`, `3 × 8 MiB = 24 MiB`, `8 × 64 MiB = 512 MiB`), verified no re-wrapping of earlier Glossary terms, and confirmed Step 10’s `next` callout matches `N+1 Queries, Pagination & Parameterized Plans` in `content/databases/subject.js`.

## 2. Learnability, Glossary & Diagram Geometry Fixes

- **Duplicate `<span class="term">` tags in #2, #4, #7 (`engine/pages/glossary.js`)**: `nested loop join` (#2), `hash join` (#4), and `merge join` (#7) were each wrapped twice in `<span class="term">`, causing the Glossary (`first occurrence wins`) to extract non-defining opening sentences (`"When a filter narrows transactions to 20 pending rows, the planner chooses a nested loop join."`, etc.). Removed the first `<span class="term">` wrapper in #2, #4, and #7 so each term is wrapped once on its self-contained defining sentence.
- **#6 (`Global RAM Risk` panel)**: Added explicit `MiB` unit on line 2 (`! 200 × 64 MiB = 12,800 MiB`).
- **#9 (Sentence length)**: Tightened the 25-word worker memory sentence (`Because each worker allocates its own work_mem...`) down to 21 words.
- **#4–#7 link & zone title overlap (visual inspection)**:
  - In #4–#7, the vertical link `d2h` / `d2z` (`db` → `hashTbl` / `mergeBox`) crossed straight through the zone title (`WORK_MEM · HASH`, `WORK_MEM LIMIT`, `SESSION WORK_MEM`, `MERGE ZIP · 2 PTRS`), colliding with flowing packets (`A`). Shortened zone headers (`work_mem`, `Session RAM`, `Merge Zip`) and shifted `d2h` / `d2z` (`fromShift: 32, toShift: 32`) so the vertical link and packets pass cleanly between the zone title and right-aligned `sub` text.
  - In #5, changed `db`’s tag from `Batches: 16 · Disk` to `spills to disk` to avoid repeating `Batches: 16` twice vertically right above `d2h`.
  - In #7, tightened `mergeZone` (`y: 282, h: 144`) and shifted `sqlPanel` (`106, 378`) to widen clearance between them.

## 3. Quiz Changes

- Verified Q1–Q5: every question tests operational understanding in Meridian Pay’s scenario (`Batches: 16` under `work_mem × hash_mem_multiplier`, global `work_mem` OOM math across `max_connections = 100`, pre-sorted merge joins, parallel OLTP contention), single unambiguous right answers, balanced option lengths (`90–107` chars), varied `answer` indices (`0, 2, 1, 3, 1`), and accurate `why` explanations. No quiz edits needed.

## 4. Verification

- `npm run validate -- databases/joins-aggregations` → `1 lessons checked, 10 steps · 0 errors · 0 warnings`
- `npm run facts -- databases` → `526 mentions of known names · 0 names not in databases/facts/db-reference.json`
- `npm run content -- databases/query-planner databases/joins-aggregations --all` → `2 lessons · 0 likely mistakes (!) · 0 to review (·)`
- Digest & prose check → all 10 steps 54–76 body words, max sentence length 18–24 words (≤ 25), 0 em dashes, 0 straight prose quotes, all 5 `<span class="term">` Glossary definitions (`nested loop join`, `hash join`, `disk spill`, `merge join`, `parallel query`) verified self-contained.
- Screenshots inspected across steps 1–10 (`1440x900`) and step 5 (`390x844` phone), re-verified after final edits; `/tmp/shots-review-m03b` removed afterwards.
