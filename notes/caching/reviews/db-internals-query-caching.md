# Review: caching/db-internals-query-caching

Reviewed independently against `docs/REVIEW.md`, `docs/GROUND-TRUTH.md`, `docs/AUTHORING.md`, PostgreSQL documentation, MySQL 5.7/8.0/8.4 documentation, and ReadySet documentation (`docs.readyset.io`).

## Factual Fixes

- **#7, #8, #9, #10 (Noria vs. Differential Dataflow):** `built on the Noria engine and differential dataflow` / `Differential dataflow` → `Noria’s partially-stateful dataflow engine` / `Streaming dataflow` / `Incremental dataflow` (ReadySet builds on MIT’s Noria partially-stateful streaming dataflow architecture, whereas Differential Dataflow is Frank McSherry’s Timely Dataflow framework that Noria explicitly contrasts against in OSDI ’18).
- **#7 (ReadySet DDL command & storage backing):** `CREATE CACHE` → `CREATE DEEP CACHE`, and callout `in-memory view tables` → `materialized view tables` (ReadySet `--cache-mode` defaults to `shallow`, so `CREATE DEEP CACHE` explicitly compiles a WAL-backed dataflow graph, backed by memory and RocksDB).
- **#9, #10, `settledScene`, Quiz Q4 (ReadySet SQL support):** `window functions` / `window/NOW()` → `GROUP BY expressions` / `UNION` / `NOW()` (ReadySet `docs.readyset.io` Supported Queries explicitly lists window functions `OVER([PARTITION BY ..] [ORDER BY ..])` as supported, while `UNION`/`INTERSECT`/`EXCEPT`, scalar `SELECT` subqueries, `GROUP BY` expressions/positions, and non-deterministic functions like `NOW()` are unsupported).
- **#9 (ReadySet state location):** `hold base tables and indexes in RAM` → `hold base-table replicas and indexes` (ReadySet stores replicated base tables and intermediate operator state in RocksDB alongside RAM).
- **#4 (MySQL 5.x query cache key):** `hashes the exact SQL text and parameters` (`+ Key = exact SQL text + params`) → `hashes the exact SQL text byte-for-byte` (`+ Key = exact byte-for-byte SQL`) (MySQL 5.7 refman §8.10.3.1: query cache compares queries byte-for-byte before parsing).
- **#4, #5 (InnoDB disk page size in diagram):** `disk: disk()` (`8 KiB table pages`) → `disk: disk({ sub: '16 KiB table pages' })` (matches InnoDB’s default `innodb_page_size` of `16 KiB` shown on `InnoDB pool`).
- **#3 (Double-buffer copy order in diagram):** Swapped `osCache` (`copy 1: 8 KiB A, B, C`) and `sharedBuf` (`copy 2: 8 KiB A, B, C`) to match Disk → OS page cache → `shared_buffers`.

## Verified Defaults & Standards

- **PostgreSQL:** `BLCKSZ` = `8 KiB` (`8192` bytes); `shared_buffers` default `128MB` (commonly tuned to ~`25%` of RAM on dedicated servers); `effective_cache_size` default `4GB` (planner hint); `wal_level = logical` enables logical decoding tuples.
- **MySQL / InnoDB:** `innodb_flush_method = O_DIRECT` is the Linux default in MySQL `8.4` (up from `fsync` in `8.0`); default `innodb_page_size` = `16 KiB`; query cache deprecated in `5.7.20`, removed in `8.0` (`8.0.3`), contended on `Waiting for query cache lock`.

## Learnability & Quiz Edits

- **#1 (`buffer pool`, `OS page cache`):** Split into crisp ≤ 21-word sentences defining both terms directly at first use.
- **#5 (`mutex`, `table-level invalidation`):** Trimmed sentence length under 25 words and defined `<span class="term">mutex</span>` inline as `(mutual-exclusion lock: Waiting for query cache lock)`.
- **#6 (`incremental materialized view`):** Replaced `we need` with `the shop needs`, changed `blocks accurate row by row` to `8 KiB disk blocks accurate`, and defined the term as storing precomputed results while updating only the changed row.
- **#4 `changes`:** Added `~ Engine switches to MySQL 5.x InnoDB (16 KiB, O_DIRECT)` to reflect the diagram transition.
- **#10 (Recap):** Trimmed takeaways 2 and 5 under 25 words each; verified `next` callout matches `Multi-Region Caching, Invalidation Buses & Failover`.
- **Quiz Q4:** Replaced unsupported `window-function report` with unsupported `UNION report` in question and explanation. Option lengths remain balanced (`[62,69,66,66]`, `[57,62,61,61]`, `[69,70,69,70]`, `[68,70,72,71]`, answers `1, 3, 0, 2`).

## Calculations & Verification

- Recomputed via `node -e`: `summary` = `106` chars; step bodies `67–84` words (Step 10 recap `122` words, max sentence `24` words); Step 4 weights `0.92 + 0.08 = 1.00`; Step 9–10 weights `0.85 + 0.15 = 1.00`; `bufHit: 99` constant (`99% hit + 1% cold = 100%`); `cpuPct`: `28 → 84 → 84 → 16 → 91 → 84 → 12 → 12 → 22 → 22`; `queryMs`: `4 → 46 → 46 → 2 → 78 → 46 → 1 → 1 → 3 → 3`.
- `npm run validate -- caching/db-internals-query-caching`: `0 errors · 0 warnings`.
- `npm run content -- caching/db-internals-query-caching --all`: `0 likely mistakes (!) · 0 to review (·)`.
- `npm run facts -- caching`: `600 mentions of known names · 0 names not in caching/facts/caching-2026.json`.
- Inspected desktop PNGs (`1,3,4,5,7,8,9,10`) and phone PNG (`6 --size 390x844`) with zero overlaps or clipped labels; deleted all `shots/caching--db-internals-query-caching--*.png` files afterwards.

## Open Doubts

- None.
