# Review: `databases/why-databases`

Independent review of `content/databases/lessons/why-databases.js` against `docs/REVIEW.md`, `docs/AUTHORING.md`, `notes/databases/plan.md`, `content/databases/facts/db-reference.json`, `content/databases/lab/README.md`, `content/databases/lessons/pages-buffer-pool.js`, `content/databases/lessons/btrees.js`, and desktop/phone screenshots.

## 1. Facts & Continuity Fixes

- **#1 (Flat file) vs #2 (Growth scan) continuity**: Step 1 previously wrote that the API `"inspects every line in order until it finds A"`, while Step 2 wrote `"Even to read Merchant A on line one, the parser walks the whole 24 MiB file"`. Updated Step 1 to `"reads and scans the file line by line"` and `"parsing all 12 KiB"` so both steps consistently describe full-file CSV parsing.
- **#5 (Ad-hoc code) metric tone**: Changed `corrupt` from `{ v: 1, tone: 'bad' }` to `1` since Step 5 begins by restoring `balances.csv` from backup; this keeps the red metric focus on `Concurrent bugs: 3` while preserving `1` remaining unfixed crash-write vulnerability until Step 8 adds the recovery log.
- **#6 (Engine) `Concurrent bugs 3 → 1` clarity**: Rewrote the third paragraph into two crisp sentences clarifying that homegrown parser and lock-file bugs vanish (`3 → 1`), leaving one remaining lockless concurrency race until Step 8 introduces row locks and transactions.
- **#7 (Index lookup) exact cross-reference**: Updated the callout from `"Module 01 explains how B+Trees achieve this in 3–4 hops."` to `"Later in Module 01, <b>B+Trees: How Databases Find Rows Fast</b> shows how trees achieve this in 3–4 hops."` matching the exact lesson title and forward direction.
- **Verified arithmetic, defaults, versions, and next-lesson link**: `12 KiB` → `24,576 KiB` (`24 MiB`), `+ 5,120 KiB` index → `29,696 KiB`, `$500 - $100 = $400` / `$500 - $50 = $450`, `24,576 / 2 = 12,288 KiB` truncated flush, `PostgreSQL 17.12` and `SQLite 3.51.0` versions, and recap `next` callout (`Pages, Slotted Storage & the Buffer Pool`).

## 2. Learnability, Glossary & Diagram Geometry Fixes

- **Glossary sentence precision**: Generalized `<span class="term">sequential scan</span>` (#2) to `"reading every line or row from start to finish to find a match"` and `<span class="term">index</span>` (#7) to `"mapping keys like merchant_id straight to a row’s location"`. Confirmed zero term duplicates between `why-databases` and `pages-buffer-pool`.
- **#2 `changes` accuracy**: Added `~ Payment API CPU saturated` to `changes` to reflect `Payment API`'s overloaded badge and load bar.
- **#3, #4, #5 panel alignment & #8–#10 link label offsets (visual inspection)**: Centered `info` panels at `x = 635, y = 395` beneath `diskZone` across Steps 1–5 instead of jumping `635 → 520 → 520 → 565`, and shifted `e2l` (`lock A`) and `e2w` (`append`) `labelAt` to `0.35` so static labels are not obscured by midpoint packet markers.

## 3. Quiz Changes

- **Q1**: Replaced contrived distractors (`CSV files compress rows above 10,000 lines...`, `Operating systems block reads above 1 MiB...`) with realistic misconceptions about file-open overhead and per-row CSV locking at balanced lengths (`78 / 77 / 75` chars).
- **Q3**: Replaced off-topic distractors (`Storing merchant balances across more than one file...`, `Running two read-only reporting dashboards...`) with realistic confusions between recovery logging, lost updates, and sequential scans (`86 / 82 / 84` chars).
- **Q4**: Tightened option lengths (`82 / 77 / 77 / 76` chars, previously `89 / 83 / 88 / 101` chars) so the right answer (`3`) does not stand out by length.
- **Q1–Q4**: Verified single unambiguous answers and varied `answer` indices (`1, 2, 0, 3`).

## 4. Verification

- `npm run validate -- databases/why-databases` → `1 lessons checked, 10 steps · 0 errors · 0 warnings`
- `npm run facts -- databases` → `104 mentions of known names · 0 names not in databases/facts/db-reference.json`
- `npm run content -- databases/why-databases databases/pages-buffer-pool --all` → `2 lessons · 0 likely mistakes (!) · 0 to review (·)` (no `checks.ignore` needed)
- Digest/style check (`engine/digest.js`) → all 10 steps 55–70 body words, 0 sentences > 25 words, 0 em dashes, 0 straight quotes, all 5 `<span class="term">` glossary definitions verified.
- Screenshots inspected across steps 1–10 (`1440x900`) and step 8 (`390x844` phone), re-verified after final edits; `/tmp/shots-review-m01a` removed afterwards.
