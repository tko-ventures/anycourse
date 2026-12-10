# Review: `databases/query-planner`

Independent review of `content/databases/lessons/query-planner.js` against `docs/REVIEW.md`, `docs/AUTHORING.md`, `notes/databases/plan.md`, `content/databases/facts/db-reference.json`, `content/databases/lab/README.md`, Modules 01–02 and earlier Module 03 lessons (`index-design`, `specialized-indexes`), and desktop/phone screenshots.

## 1. Facts & Continuity Fixes

- **#1 (Planner): `parses the SQL` → `evaluates candidate access paths for a parsed query`**. In PostgreSQL’s pipeline, the parser parses SQL before the planner/optimizer evaluates candidate access paths for the parsed query.
- **#5 (Stale stats): clarify autovacuum analyze lag after 500k-row bulk load**. Replaced `"Autovacuum analyze has not triggered yet under defaults (autovacuum_analyze_threshold = 50, autovacuum_analyze_scale_factor = 0.1)"` with `"Background autovacuum (autovacuum_analyze_threshold = 50, autovacuum_analyze_scale_factor = 0.1, waking each autovacuum_naptime = 60 s) has not analyzed the batch yet"`, because `500,000` inserts far exceeds `50 + 0.1 × 100,000 = 10,050` rows once a worker wakes and runs.
- **#6 (EXPLAIN): PostgreSQL 17.12 `EXPLAIN ANALYZE` vs `BUFFERS` and `shared_buffers` math**.
  - Removed `buffer counts` from the `<span class="term">EXPLAIN ANALYZE</span>` definition sentence because PostgreSQL 17.12 requires `BUFFERS` explicitly (`EXPLAIN (ANALYZE, BUFFERS)`) to report buffer counters.
  - Changed `explainPanel` (`Plan Output (illustrative)`) from `Buffers: hit=4200 read=43800` to `Buffers: hit=43200 read=4800` (`43,200 + 4,800 = 48,000` total buffers accessed) and updated `heapZone` sublabel from `48,000 buffer hits` (which contradicted `hit=4200 read=43800` and confused total buffer reads with cache hits) to `43.2k hit + 4.8k read`. A 6,000-page table (`~47 MiB`) fits inside `shared_buffers = 128 MiB` (`16,384` pages), so repeated random probes register mostly as `hit` rather than 43,800 OS reads.
- **Ground truth & continuity checks**: Verified `seq_page_cost` (`1`), `random_page_cost` (`4`), `effective_cache_size` (`4 GiB`), `default_statistics_target` (`100`), `autovacuum_analyze_threshold` (`50`), `autovacuum_analyze_scale_factor` (`0.1`), `autovacuum_naptime` (`60 s`), `track_io_timing` (`off`), `pg_stats`, `pg_statistic`, and `shared_buffers` (`128 MiB`) against `content/databases/facts/db-reference.json`. Verified no re-wrapping of earlier Glossary terms (`sequential scan`, `index`, `B+Tree`, `heap`, `selectivity`, `visibility map`), verified arithmetic (`500,000 / 600,000 = 83%`, `0.2 × 0.2 = 0.04 = 24,000`, `3% × 600,000 = 18,000`), and verified Step 11’s `next` callout matches `Join Algorithms, Sorting & Parallel Queries` in `content/databases/subject.js`.

## 2. Learnability, Glossary & Diagram Geometry Fixes

- **#4 (`Cardinality` → `cardinality`) & `engine/digest.js` sentence extraction**: Previously, `'How does the planner know <code>pending</code> is 10% before executing? <span class="term">Cardinality</span> is ...'` caused `engine/digest.js` (which splits only on `. `) to extract the preceding question together with the definition, and capitalized `Cardinality` inconsistently in the Glossary. Rewrote as `'To pick the cheapest scan upfront, the planner estimates each step’s <span class="term">cardinality</span>: the expected row count returned by a filter or operator.'` (lowercase `cardinality`, 22-word self-contained definition).
- **#9 (`Extended statistics` → `extended statistics`)**: Rewrote `'PostgreSQL <span class="term">extended statistics</span> record multi-column correlations, functional dependencies, and joint MCVs via <code>CREATE STATISTICS</code> so the planner stops assuming column independence.'` so Glossary casing matches other non-acronym terms consistently.
- **#10–#11 (`ssdScene` key highlight)**: Switched `ssdScene` highlighted heap cell (`5 → 2`) and query key (`['F'] → ['C']`) so the 3% selective filter scenario does not reuse Merchant `F` (which owns 83% of rows in Steps 5–7).

## 3. Quiz Changes

- **Q5**: Refined option 1 (`align effective_cache_size with OS cache RAM` → `match effective_cache_size to OS plus PG cache`, 86 chars) to match Step 10’s accurate explanation (`OS cache plus shared_buffers`).
- **Q1–Q4**: Verified single unambiguous answers, realistic distractors of balanced length (`78–97` chars across all 5 questions), varied `answer` indices (`1, 0, 3, 2, 1`), and accurate `why` explanations.

## 4. Verification

- `npm run validate -- databases/query-planner` → `1 lessons checked, 11 steps · 0 errors · 0 warnings`
- `npm run facts -- databases` → `526 mentions of known names · 0 names not in databases/facts/db-reference.json`
- `npm run content -- databases/query-planner databases/joins-aggregations --all` → `2 lessons · 0 likely mistakes (!) · 0 to review (·)`
- Digest & prose check → all 11 steps 51–89 body words, max sentence length 17–24 words (≤ 25), 0 em dashes, 0 straight prose quotes, all 6 `<span class="term">` Glossary entries (`query planner`, `bitmap heap scan`, `cardinality`, `ANALYZE`, `EXPLAIN ANALYZE`, `extended statistics`) verified self-contained.
- Screenshots inspected across steps 1–11 (`1440x900`) and step 6 (`390x844` phone), re-verified after final edits; `/tmp/shots-review-m03b` removed afterwards.
