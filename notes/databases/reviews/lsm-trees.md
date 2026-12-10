# Review: `databases/lsm-trees`

Independent review of `content/databases/lessons/lsm-trees.js` against `docs/REVIEW.md`, `docs/AUTHORING.md`, `notes/databases/plan.md`, `content/databases/facts/db-reference.json`, `content/databases/lessons/why-databases.js`, `content/databases/lessons/pages-buffer-pool.js`, and desktop/phone screenshots.

## 1. Facts & Continuity Fixes

- **#9 (Trade-offs): clarify level-ratio sublabels**. Updated `l1` sublabel (`'10× disjoint tier'` → `'disjoint L1'`) and `l2` sublabel (`'100× disjoint tier'` → `'10× size of L1'`) so the diagram matches step 8 and the 10× per-level ratio accurately.
- **#10 (Write stall): fix stale `L1` sublabel**. Overrode `l1({ sub: 'waiting on L0' })` in step 10 so `L1 · disjoint` no longer displays `'clean · no B∅'` while tombstone `B∅` is still stuck in `L0 · SSTable 1`.
- **Verified defaults & continuity**: Confirmed PostgreSQL 17.12 (`block_size = 8192`), exact next-lesson title (`Write-Ahead Logging & Crash Recovery`), and zero re-wrapped terms from `why-databases`, `pages-buffer-pool`, or `btrees`.

## 2. Learnability, Glossary & Diagram Geometry Fixes

- **#1 (`Write amplification` → `write amplification`)**: Moved the term mid-sentence in lowercase (`"...drives <span class="term">write amplification</span>: the ratio of storage bytes written to application bytes written."`) for Glossary casing consistency alongside `space amplification` and earlier lessons.
- **#2 (`LSM-Tree` and `memtable` Glossary self-containment)**: Rewrote paragraphs 1–2 so `<span class="term">LSM-Tree</span>` defines what an LSM-Tree does (`"an append-based engine that buffers writes in memory and flushes sorted files sequentially"`) and `<span class="term">memtable</span>` sits in the sentence that actually defines it (`"a sorted in-memory structure that absorbs updates at RAM speed"`), rather than the following paragraph.
- **#3 (`SSTable`) & #8 (`compaction`)**: Clarified `SSTable` as an immutable sorted file on disk, and phrased `compaction` generally (`"merge-sorts overlapping SSTables on disk, keeping only the newest version of each key and dropping overwritten records"`) before detailing `L0 → L1 → L2` disjoint leveling, so it covers both Leveled and Size-Tiered compaction.
- **#10 (`write stall`)**: Wrapped `<span class="term">write stall</span>` in its defining sentence (`"throttling or pausing incoming writes until compaction catches up"`).
- **Diagram geometry fixes (visual inspection)**:
  - **#2–#11 (`p2w`, `r2m`, `r2b` routing)**: Changed `p2w` label `'WAL'` → `'1. WAL'` (matching `'2. RAM'`), set `p2w` `mid: 0.22, labelAt: 0.72`, `r2m` `mid: 0.66, labelAt: 0.80`, and `r2b` `mid: 0.62, labelAt: 0.50` so `GET X`, `1. mem`, `2. bits`, `2. filter`, `scan`, `bypass`, and `lookup` no longer cross `p2w`’s vertical line or crowd `Bloom Filters`’ pill.
  - **#7 (`L0 pileup costs` spacing)**: Shifted `l0a..l0d` from `x = 532` to `x = 508` and `pilePanel` from `x = 696` to `x = 686`, opening a clean aisle between `L0 · SSTable 1`/`2` and `pilePanel` with balanced right padding inside `Disk · SSTable Levels`.
  - **#8, #9, #11 (`l1`/`l2`/`compact` vertical spacing)**: Moved `l1` (`y = 195 → 158`), `l2` (`y = 295 → 280`), `compact` (`y = 395 → 402`), and `tradePanel` (`y = 396 → 402`), eliminating the `10× merge` overlap on `L2 · cold keys` in step 9 and giving `promote` breathing room in steps 8 and 11.

## 3. Quiz Changes

- **Q1**: Balanced all four option lengths (`81–84` chars, up from `66–88`) so the right answer (`2`) is not the longest choice.
- **Q2**: Fixed stem/option mismatch (`"What happens immediately on disk?"` vs a RAM memtable option) → `"How does the engine record the delete?"` with `"It appends a tombstone to the WAL and memtable, then flushes a newer SSTable"`, matching `why` and balancing option lengths (`76–80` chars).
- **Q3**: Replaced straight quotes in `"maybe present"` with typographic quotes `“maybe present”`.

## 4. Verification

- `npm run validate -- databases/lsm-trees` → `1 lessons checked, 11 steps · 0 errors · 0 warnings`
- `npm run facts -- databases` → `104 mentions of known names · 0 names not in databases/facts/db-reference.json`
- `npm run content -- databases/btrees databases/lsm-trees --all` → `2 lessons · 0 likely mistakes (!) · 0 to review (·)`
- `engine/digest.js` audit → all 11 steps 54–82 body words, 0 sentences > 25 words, 0 em dashes (`—`), 0 straight quotes in prose/quiz, all 9 glossary definitions (`write amplification`, `LSM-Tree`, `memtable`, `SSTable`, `tombstone`, `Bloom filter`, `space amplification`, `compaction`, `write stall`) self-contained.
- Screenshots inspected across steps 1–11 (`1440x900`) and step 8 (`390x844`), including re-verification after the final edit; `/tmp/shots-review-m01b` deleted afterwards.
