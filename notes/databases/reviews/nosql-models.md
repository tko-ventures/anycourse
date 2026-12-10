# Review: `databases/nosql-models`

Independent review of `content/databases/lessons/nosql-models.js` against `docs/REVIEW.md`, `docs/AUTHORING.md`, `docs/GROUND-TRUTH.md`, `notes/databases/plan.md`, `content/databases/facts/db-reference.json`, `content/databases/lessons/olap-columnar.js`, `content/databases/lessons/connection-pooling.js`, and desktop/phone/dark screenshots.

## 1. Facts & Continuity Fixes

- **PostgreSQL 17.12 & `pgvector` ground-truth verification**: Confirmed against `content/databases/facts/db-reference.json` (`live-postgres-17.12` / `postgres-17.12-catalog-and-docs`) that `maintenance_work_mem` defaults to `64 MiB` (`65536` kB) and `pgvector` provides the `vector` column type with `IVFFlat` and `HNSW` similarity indexes.
- **#5 (Title accuracy & 5-hop graph ring arithmetic)**:
  - Updated title from `'Graph databases walk multi-hop rings in constant time'` to `'Graph databases walk multi-hop rings without global scans'` (graph walks scale with local hop count and vertex degree rather than `O(1)`, while avoiding global index lookups).
  - Fixed an off-by-one mismatch where Step 5 claimed `5-hop rings` (`hops: 5`) across only 4 edges (`Merch A → Card C1 → Device D → IP 198.51 → Merch F` with edge 4 oddly labeled `'4→5 ring'`). Renamed `Merch F` to `Shell F`, changed edge 4 (`ip2m2`) label to `'4'`, added edge 5 (`m2m1`, `'5 (ring)'`) closing the cycle from `Shell F` back to `Merch A`, added `m2m1` to the animated flow path, and updated both Step 5 body and Quiz Q3 (`merchant → card → device → IP → shell → merchant`) so text, diagram, and metric all show a true 5-hop ring.
- **#6 (Binary `GiB` arithmetic for 10M × 768-d vectors)**: Recomputed `10,000,000 × 768 × 4 bytes = 30,720,000,000 B = 28.61 GiB` (`10M × 3 KiB ≈ 29 GiB`). Updated `'~30 GiB'` → `'~29 GiB'` in Step 6 body and `'10M × 3 KiB ≈ 30 GiB'` → `'10M × 3 KiB ≈ 29 GiB'` in `vecLog` sublabel.
- **#7 & #8 (Step-to-diagram alignment for `maintenance_work_mem`)**: Step 7 previously mentioned PostgreSQL 17.12's `maintenance_work_mem` (`64 MiB`) in both body and `comparePanel` even though `PostgreSQL` is dimmed as a separate DB in Step 7 (`Vector Engine` active), whereas Step 8 (`PostgreSQL + pgvector`) drew a `maintenance_work_mem` diagram box without mentioning it in Step 8's body. Moved the `maintenance_work_mem` (`64 MiB` default) HNSW build guidance into Step 8's body and updated Step 7's `comparePanel` line 3 to `'! HNSW builds need extra graph RAM'`.
- **Verified continuity & exact `next` pointer**: Confirmed all 6 `<span class="term">` tags (`key-value store`, `document store`, `wide-column store`, `graph database`, `vector index`, `HNSW`) have 0 duplicates across all 173 terms in Modules 01–08. Verified exact `next` callout title (`Connections, Memory & Poolers (PgBouncer)`) against `content/databases/subject.js` and `content/databases/lessons/connection-pooling.js`.

## 2. Learnability, Glossary & Diagram Geometry Fixes

- **Glossary `sentenceAt` self-containment (`engine/digest.js`)**: Rewrote `<span class="term">` sentences for `vector index` (#7, removed scenario preamble `'To skip full scans, Fraud builds...'`) and `HNSW` (#7, separated general HNSW RAM-vs-speed definition from the lesson's `4 layers · 8 ms · 97% recall` illustrative scenario numbers). All 10 step bodies stay within `55–76` words, max sentence length `24` words (`0` sentences `> 25`), `0` em dashes (`—`), and typographic `’ “ ”` throughout.
- **Diagram verification**: Confirmed Step 5's new closing edge `m2m1` (`5 (ring)`) routes cleanly vertically between `Shell F` and `Merch A` inside `graphZone` with crisp contrast in light and dark modes.

## 3. Quiz Changes

- **Q3**: Updated stem parenthetical from `(merchant → card → device → IP → merchant)` (4 arrows) to `(merchant → card → device → IP → shell → merchant)` (5 arrows) so it matches the 5-hop ring in Step 5.
- **Q1–Q5 audit**: Verified scenario-grounded stems, single unambiguous right answers, balanced option lengths (`75–98` chars across all questions), varied answer positions (`[1, 2, 0, 3, 1]`), and accurate `why` explanations.

## 4. Verification

- `npm run validate -- databases/nosql-models` → `1 lessons checked, 10 steps · 0 errors · 0 warnings`
- `npm run facts -- databases` → `1295 mentions of known names · 0 names not in databases/facts/db-reference.json`
- `npm run content -- databases/nosql-models --all` → `1 lesson · 0 likely mistakes (!) · 0 to review (·)` (no `checks.ignore` needed)
- `engine/digest.js` audit → 6 unique terms (0 duplicates across all 173 terms in Modules 01–08), body `55–76` words, max sentence `24` words, `0` em dashes.
- Screenshots inspected across desktop (`1440×900` Steps 1–10), phone (`390×844` Steps 1, 5, 7, 8, 9), and dark mode (`Step 5`); `/tmp/shots-review-m08a` deleted after verification.
