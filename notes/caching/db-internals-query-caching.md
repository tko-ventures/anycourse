# caching/db-internals-query-caching: writer's notes

10 steps (`level: 'intermediate'`, `minutes: 10`): 99% warm 8 KiB buffer-pool baseline (80 req/s, 28% DB CPU, 4 ms) → 10× traffic spike (800 req/s) saturating DB CPU at 84% (46 ms) despite 99% RAM page hits → double buffering (`OS page cache` + `shared_buffers` vs InnoDB `O_DIRECT`) → naive in-engine SQL query cache (MySQL 5.x `query_cache_type`, 16% CPU / 2 ms on read bursts) → single-row `UPDATE products id=77` triggering table-level flush + global mutex contention (`Waiting for query cache lock`, 91% CPU, 78 ms) → disabling query cache drops lock contention (84% CPU) and motivates external incremental views → ReadySet incremental SQL cache (`CREATE CACHE`, logical WAL) dropping DB CPU to 12% (1 ms) → 1-row differential dataflow update from `wal_level = logical` CDC keeping A–D warm → trade-offs: stateful operator RAM + unsupported SQL (`window`, scalar `SELECT` subqueries, `UNION`, `NOW()`) proxying back to Postgres (`22%` CPU, `3 ms`) vs Valkey cache-aside → recap (`next` callout to `Multi-Region Caching, Invalidation Buses & Failover`).

World: `Shoppers` (`users`, orange), `Product page` (`service`, blue), `Admin` (`gear`, amber), `Database` (`zone` containing `Postgres` `db`, `shared_buffers` `layers`, `OS page cache` `layers`, `Disk` `disk`, violet; expanded in Steps 4–5 to include MySQL 5.x `SQL query cache` `table` + `cached SQL` `log`), `ReadySet` (`layers`, teal) + `cached views` (`log`, teal) fed by `WAL cdc` stream (`cdc` packet kind), and `info` diagnostic panel.

## Facts and how they were checked

- **PostgreSQL `BLCKSZ`, `shared_buffers`, `effective_cache_size`, and double buffering:** Verified against PostgreSQL documentation: default block/page size `BLCKSZ` is `8 KiB` (`8192` bytes); `shared_buffers` defaults to `128MB` (commonly tuned to ~`25%` of RAM on dedicated hosts because normal relation I/O uses buffered OS filesystem calls, placing hot pages in both the OS page cache and `shared_buffers`); `effective_cache_size` defaults to `4GB` as a query planner hint combining both tiers.
- **MySQL InnoDB `innodb_flush_method = O_DIRECT`:** Verified against MySQL 8.4 / Percona documentation: `O_DIRECT` bypasses the Linux OS page cache for InnoDB data files (default on Linux in MySQL 8.4, vs `fsync` in MySQL 8.0 and earlier), avoiding double buffering so buffer pools commonly take `70–80%` of RAM.
- **MySQL 5.x Query Cache removal:** Verified against MySQL documentation and Percona analyses: MySQL 5.x (`query_cache_type`) hashed exact SQL text + parameters, invalidated all cached queries touching a modified table on any `INSERT`/`UPDATE`/`DELETE`, and serialized reads/writes behind a single global mutex (`Waiting for query cache lock`); deprecated in MySQL 5.7.20 and removed completely in MySQL 8.0.
- **ReadySet / Noria / Differential Dataflow:** Verified against ReadySet documentation and Noria (MIT) design papers: sits as a Postgres/MySQL wire-compatible proxy answering parameterized prepared `SELECT`s (`CREATE CACHE`), tails Postgres `wal_level = logical` (or MySQL row binlog), propagates 1-row deltas incrementally using Noria's partially-stateful dataflow, consumes RAM for stateful join/aggregation operators, and transparently proxies unsupported SQL constructs (`SHOW PROXIED QUERIES`, e.g., window functions, scalar `SELECT` subqueries, `UNION`, `NOW()`) back to the primary DB.

## Numbers (`node -e` verified)

All traffic, CPU, and latency figures are marked illustrative in Step 1:

- **Traffic surge (Step 2):** `80 req/s × 10 = 800 req/s` (`bufHit: 99%` constant across all 10 steps to prove page-cache hits do not eliminate join/sort CPU saturation).
- **Read/bypass mix (Steps 9–10):** `0.85 + 0.15 = 1.00` (`85%` ReadySet hits + `15%` unsupported SQL bypass to Postgres).
- **Text & quiz balance (`node -e`):** `summary` = `106` chars (`≤ 110`); step 1–9 bodies = `67–82` words (`step 10` recap = `123` words); `short` labels = `5–13` chars; quiz option lengths `[62,69,66,66]`, `[57,62,61,61]`, `[69,70,69,70]`, `[68,70,72,71]` with answers at indices `1, 3, 0, 2`.

## Checks & visual inspection

- `npm run validate -- caching/db-internals-query-caching`: `0 errors · 0 warnings`.
- `npm run content -- caching/db-internals-query-caching --all`: `0 likely mistakes (!) · 0 to review (·)` (no `checks.ignore` needed).
- `npm run facts -- caching`: `0` unknown names in `caching/db-internals-query-caching` (the single reported `stale-replica` belongs to sibling `caching/multi-region-caching#9`).
- Visual inspection of all 10 desktop (`1280×800`) PNGs and phone (`390×844` on steps 5 and 6) PNGs: widened `sharedBuf`/`osCache`/`pg`/`disk` to `w: 180` for Step 3 sub-labels, moved `views` to `y = 200` with `mark(..., 'bottom')` to clear `readyset` tags in Step 8, shortened `flushQc`/`toRs` labels and shifted `readyset`/`views` left to `x = 428` with `rsToPg` (`labelAt: 0.36`) and `walCdc` (`labelAt: 0.64`) so link pills sit cleanly inside the `80 px` gap clear of the `Database` zone border, and shortened `invalScope` metric label to `'Invalidation'` for cleaner `390×844` HUD chips. Deleted all `shots/caching--db-internals-query-caching--*.png` files afterwards.
