# Review: `databases/pages-buffer-pool`

Independent review of `content/databases/lessons/pages-buffer-pool.js` against `docs/REVIEW.md`, `docs/AUTHORING.md`, `notes/databases/plan.md`, `content/databases/facts/db-reference.json`, `content/databases/lab/README.md`, `content/databases/lessons/why-databases.js`, `content/databases/lessons/btrees.js`, and desktop/phone screenshots.

## 1. Facts & Continuity Fixes

- **#1 vs #10 block-size consistency**: Recap bullet 1 previously stated `4–16 KiB blocks`, conflicting with Step 1 and the `NVMe SSD` sublabel (`4–8 KiB`). Updated Recap bullet 1 to `fixed blocks (typically 4–8 KiB)`.
- **#3 `120` reads transition**: Split `, cutting reads to 120` out of the `pageinspect` sentence into `"Packing many rows per page drops our example’s disk reads from 1,000 down to 120."` so the jump from `1,000` unbatched I/Os to `120` page reads is clearly explained.
- **#9 `bgwriter_lru_maxpages` timing**: Clarified why 4 dirty pages still sit in RAM despite `bgwriter_lru_maxpages` defaulting to `100` (`"Even though the background writer can flush up to bgwriter_lru_maxpages (default 100) per sweep, dirty RAM pages always lag slightly behind commits."`).
- **Verified defaults, lab measurements, arithmetic & next-lesson link**:
  - PostgreSQL 17.12 (`db-reference.json`): `block_size = 8192 B (8 KiB)`, `shared_buffers = 128 MiB` (`16384 × 8kB`), `bgwriter_delay = 200 ms`, `bgwriter_lru_maxpages = 100`, `pageinspect` (`pg_buffercache`, `pg_freespacemap`, `lower = 48, upper = 7808, special = 8192`).
  - SQLite 3.51.0 (verified live via `sqlite3 :memory: "PRAGMA page_size; PRAGMA cache_size;"`): `4096` bytes and `2000` pages.
  - InnoDB 8.4 (`db-reference.json`): `innodb_page_size = 16 KiB`, `innodb_buffer_pool_size = 128 MiB`.
  - Arithmetic: `120 / 8192 = 1.46%` (`98.5%` discarded), `7808 - 48 = 7760 B` free space, `8192 - 7808 = 384 B`, `7688 - 52 = 7636 B`, `100 µs / 100 ns = 1,000×`, `1,000 × 100 µs = 100 ms`, `2% × 1,000 = 20`, `76% × 1,000 = 760`.
  - Exact next-lesson title: `B+Trees: How Databases Find Rows Fast`.

## 2. Learnability, Glossary & Diagram Fixes

- **Goal 6 accuracy**: Updated Goal 6 (`step: 8`) from `"Why clock sweep eviction, scan thrashing, and power loss matter"` to `"How clock sweep eviction works and why table scans thrash the buffer pool"` so Step 8 does not check off power loss before Step 9 introduces it.
- **Glossary uniqueness & self-containment**: Verified all 7 `<span class="term">` definitions (`page`, `slotted page`, `buffer pool`, `buffer hit`, `pin`, `dirty page`, `clock sweep`) have self-contained sentences ≤ 24 words and zero overlap with Lesson 1 (`why-databases`) or Lesson 3 (`btrees`).
- **Diagrams & `changes`**: Confirmed every step visually differentiates from the previous step, `frames` cells (`A`–`F`) match text and `Dirty pages` counts across Steps 6–9, and `changes` entries match all node/metric diffs.

## 3. Quiz Changes

- **Q3 option precision**: Updated option 1 from `"evict hot merchant frames back out to disk"` to `"evict hot merchant frames out of RAM"` since clean victim frames are discarded from RAM without writing to disk.
- **Q1–Q4**: Verified scenario-based questions, single defensible answers, balanced option lengths (`87/98/88`, `96/90/93`, `94/86/87`, `89/87/86`), varied `answer` indices (`1, 0, 1, 2`), and accurate `why` explanations.

## 4. Verification

- `npm run validate -- databases/pages-buffer-pool` → `1 lessons checked, 10 steps · 0 errors · 0 warnings`
- `npm run facts -- databases` → `104 mentions of known names · 0 names not in databases/facts/db-reference.json`
- `npm run content -- databases/why-databases databases/pages-buffer-pool --all` → `2 lessons · 0 likely mistakes (!) · 0 to review (·)` (no `checks.ignore` needed)
- Digest/style check (`engine/digest.js`) → all 10 steps 52–107 body words, 0 sentences > 25 words, 0 em dashes, 0 straight quotes, all 7 `<span class="term">` glossary definitions verified.
- Screenshots inspected across steps 1–10 (`1440x900`) and step 7 (`390x844` phone), re-verified after final edits; `/tmp/shots-review-m01a` removed afterwards.
