# Review: `databases/partitioning`

Independent review of `content/databases/lessons/partitioning.js` against `docs/REVIEW.md`, `docs/AUTHORING.md`, `notes/databases/plan.md`, `content/databases/facts/db-reference.json`, `content/databases/lab/README.md`, earlier lessons in Modules 01–06, and desktop/phone screenshots.

## 1. Facts & Continuity Fixes

- **#7 (Missing key): `sequentially` → `in turn`**. Replaced `"probes all 18 monthly B+Trees sequentially"` with `"probes all 18 monthly B+Trees in turn"` so learners do not confuse unpruned per-partition B+Tree index probes with a table-wide `Sequential Scan` (Module 01/03).
- **#9 (Too many) & Q5: `1 GiB` hourly index → `0.03 GiB (~30 MiB, illustrative)`**. With 1 month holding an `18 GiB` index (and the 18-month table totaling `4 TB` heap / `420 GiB` global index), `5,000` hourly partitions at `1 GiB` each would imply `5 TB` of index alone (`> 4 TB` heap). Dividing `18 GiB / 720 hours ≈ 0.025 GiB` gives `0.03 GiB (~30 MiB, illustrative)`, updated across Step 9 `body`, `metrics.idxGb` (`0.03`), child `sub` labels (`0.03 GiB · metadata lock` / `lock storm`), Step 9 `changes`, and Step 10 `changes`.
- **#9 & Q5: `AccessShareLock` → `ACCESS SHARE`**. Standardized lock-mode naming to match PostgreSQL DDL terminology used across Module 04 (`acid-locking.js`) and Module 05 (`zero-downtime-migrations.js`).
- **#9 `changes`: `5,000 hourly shards` → `5,000 hourly partitions`**. Kept single-host `partition` terminology distinct from multi-primary `shards` introduced in `databases/sharding`.
- **#10 (Recap): takeaway 5 precision & `changes` completeness**. Updated `"Global UNIQUE constraints"` → `"PRIMARY KEY and UNIQUE constraints"` to match Step 8; added `~ Retention Job resumes 12 ms DETACH / DROP` alongside `Active index 0.03 → 18 GiB` in `changes`. Verified `next` callout points accurately to **Horizontal Sharding & Cross-Shard Queries**.
- **Term & default verification**: Checked `enable_partition_pruning = on`, `enable_partitionwise_join = off`, `shared_buffers = 128 MiB`, `max_locks_per_transaction = 64`, `pg_partman`, and `pg_relation_size` against `content/databases/facts/db-reference.json`; verified zero duplicate `<span class="term">` tags across Modules 01–06 (`table partitioning`, `partition key`, `partition pruning`, `partition detach`).

## 2. Learnability, Glossary & Diagram Geometry Fixes

- **Glossary self-containment (`engine/digest.js`)**: Verified all 4 `<span class="term">` sentences (`table partitioning`, `partition key`, `partition pruning`, `partition detach`) are universal, self-contained definitions; all steps stay within 48–62 body words (Recap 92w), sentences ≤ 24 words, 0 em dashes, typographic quotes only.
- **Steps 1–10 link label placement (`storage` zone border clearance)**: Moving `btree`, `heap`, `pOld`, `pPrev`, and `pHot` centers from `x: 622, w: 240` to `x: 652, w: 224` (`targetLeft = 540`) widened the inside-zone aisle from `50 px` to `88 px` (`452..540`). Tuned `d2b`/`d2h`/`d2old`/`d2prev`/`d2hot` `mid` (`0.14–0.16`) and `labelAt` (`0.78–0.84`) so every label (`420 GiB`, `4 TB heap`, `WAL burst`, `dead tuples`, `cold`, `warm`, `route Dec`, `pruned`, `scan Dec`, `unlink`, `Dec only`, `time range`, `regions`, `hash(A)`, `probe 1..18`, `local idx`, `lock`, `lock+read`) clears both `zLeft = 452` and the target boxes cleanly.
- **Step 6 (`Hash & list`) zone subtitle**: Shortened `PARTITION MODES` right-aligned subtitle from `'Range, List, Hash'` to `'3 modes'` so it does not crowd the top-right rounded zone border.

## 3. Quiz Changes

- **Q4**: Refined option 2 (`answer: 2`) from `'Unique indexes are local per child table, so global checks need the partition key'` → `'Unique indexes live locally per child, so global uniqueness needs the partition key'` (83 chars; balanced with 86 / 81 / 89) to avoid implying a cross-partition check runs at query/insert time.
- **Q5**: Updated `AccessShareLock` → `ACCESS SHARE` in `why`.
- Verified scenario rigor, option length balance, and varied answer indices (`1, 3, 0, 2, 1`).

## 4. Verification

- `npm run validate -- databases/partitioning` → `1 lessons checked, 10 steps · 0 errors · 0 warnings`
- `npm run facts -- databases` → `941 mentions of known names · 0 names not in databases/facts/db-reference.json`
- `npm run content -- databases/partitioning databases/sharding --all` → `0 likely mistakes (!) · 0 to review (·)`
- Screenshots inspected across steps 1–10 (`1440x900`) and step 4 (`390x844` phone) after final edits; `/tmp/shots-review-m06b` deleted afterwards.
