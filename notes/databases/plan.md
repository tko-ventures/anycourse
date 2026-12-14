# Databases — Course Plan & Shared World

## Scope, Version & Empirical Ground Truth Plan
- **Version & empirical scope:** Deep general database internals and architecture, empirically grounded in **PostgreSQL 17.12** (`postgres:17-alpine` container image in a private Docker primary + streaming physical standby lab on `127.0.0.1:15432` and `127.0.0.1:15433`, dumping 385 `pg_settings` rows and `pg_catalog` entries into `content/databases/facts/db-reference.json`, plus live `EXPLAIN (ANALYZE, BUFFERS)`, `pageinspect`, MVCC tuple visibility, and lock experiments) and **SQLite 3.51.0** (local `sqlite3` CLI pragmas and WAL-mode verification). Where concepts span other engines, lessons explicitly contrast **MySQL / InnoDB 8.4** (clustered primary key index, undo rollback segment, `REPEATABLE READ` gap locking), **sharded proxy architectures** (**Vitess** `VTGate`/`VTTablet`/`VSchema`/`VReplication` on MySQL and **Neki** router/sidecar/`Replicator` on unmodified PostgreSQL), **LSM-trees** (RocksDB / Cassandra memtables, SSTables, Bloom filters, compaction), **columnar OLAP** (Parquet, DuckDB, ClickHouse), and **distributed consensus / NewSQL** (Raft, Google Spanner / CockroachDB, Dynamo-style quorums).
- **Audience:** Engineers comfortable with web services, basic SQL (`SELECT`, `INSERT`, `JOIN`), and Linux processes who want a rigorous, production-grade mental model of how database engines store bytes on disk, recover from crashes, plan queries, isolate concurrent transactions, scale across nodes, and fail in practice.
- **Structure:** 9 modules, 35 lessons (9–12 steps each), 1 interactive Cheatsheet (`content/databases/pages/cheatsheet.js`, added in Step 2), auto-generated Glossary (`#/databases/glossary`), ground-truth reference (`content/databases/facts/`), and private Docker primary + standby lab (`content/databases/lab/`).

---

## One Shared World: Meridian Pay

Every lesson follows **Meridian Pay**, a merchant payments and digital accounts platform growing from an early flat-file ledger script into a high-throughput, multi-region financial platform. Icons and tones stay fixed across all 35 lessons:

| Cast / Concept | Drawn as |
| --- | --- |
| Customers / App Callers / Readers | `icon: 'users'`, `tone: 'slate'` |
| Checkout / Payment API (`payments`) | `icon: 'card'`, `tone: 'orange'` |
| Settlement / Ledger / Wallet Service | `icon: 'bank'`, `tone: 'green'` |
| Fraud / Auth / Security / Governance | `icon: 'shield'`, `tone: 'amber'` |
| App Workers / Background Jobs | `icon: 'service'`, `tone: 'blue'` |
| Reporting / Analytics / BI | `icon: 'chart'`, `tone: 'violet'` |
| Database Engine / Primary / Node | `icon: 'db'`, `tone: 'violet'` |
| Disk / Storage / Checkpoint / Backup | `icon: 'disk'`, `tone: 'teal'` |
| WAL / Log / Flat File / SSTable | `icon: 'file'` or `log(...)`, `tone: 'orange'` |
| Buffer Pool / Memtable / Cache / Column Block | `icon: 'layers'`, `tone: 'teal'` |
| Query Planner / Index / Search | `icon: 'search'` or `icon: 'table'`, `tone: 'blue'` |
| Locks / Fencing / Isolation Gate | `icon: 'lock'`, `tone: 'amber'` |
| Consensus Leader / Coordinator / Pooler | `icon: 'controller'` or `icon: 'split'`, `tone: 'blue'` |
| Alerts / Slow-Query Telemetry | `icon: 'bell'`, `tone: 'pink'` |
| Vacuum / Compaction / Maintenance | `icon: 'gear'`, `tone: 'teal'` |
| Region / AZ / Shard / Page / Transaction Boundary | `zone(...)` in `slate`, `violet`, `blue`, or `amber` |
| Deadlock, Corruption, Split-Brain, Bloat, Outage | `tone: 'red'` / `state: 'down'` (failure only) |

Account / record keys are letters `A`…`F` (each key letter keeps a consistent color via `log(...)` and flow keys). Red is strictly reserved for errors, contention failures, rollbacks, corruption, and outages.

---

## Module & Lesson Map (9 Modules · 35 Lessons)

### Module 01 · Foundations (`foundations` · `slate`)
1. `why-databases` — **Why Databases Exist** (`beginner` · 10 steps)
   - *Why here:* Starts with Meridian Pay storing merchant balances in plain CSV/JSON files and exposes the four structural problems databases solve: full-file scans, lost concurrent updates, partial-write corruption on crash, and duplicate code across callers.
   - *Metrics:* Read time (`readMs`, ms), Concurrent bugs (`races`), Corrupt writes (`corrupt`), File size (`sizeKb`, KiB).
2. `pages-buffer-pool` — **Pages, Slotted Storage & the Buffer Pool** (`beginner` · 10 steps)
   - *Why here:* Explains why engines never read or write single rows directly to disk; shows 8 KiB slotted pages (tuple pointers + free space + tuples), random vs sequential I/O, and the in-memory buffer pool with pinning and dirty-page eviction.
   - *Metrics:* Page size (`pageKb`, KiB), Buffer hit (`hit`, %), Disk reads (`reads`), Dirty pages (`dirty`).
3. `btrees` — **B+Trees: How Databases Find Rows Fast** (`beginner` · 11 steps)
   - *Why here:* Builds directly on fixed-size pages to show why balanced, high-fanout B+Trees locate any key in 3–4 page hops even across millions of rows, how range scans walk linked leaf siblings, and what page splits cost.
   - *Metrics:* Rows (`rows`), Pages read (`hops`), Tree height (`height`), Split cost (`splits`).
4. `lsm-trees` — **LSM-Trees, Memtables & Compaction** (`intermediate` · 11 steps)
   - *Why here:* Contrasts B+Tree in-place random page updates against append-only LSM-Trees: RAM memtable + WAL → immutable sorted SSTables → Bloom filters for missing-key reads → leveled/tiered compaction and write vs space amplification.
   - *Metrics:* Write amp (`writeAmp`, `×`), Read lookups (`readLookups`), SSTable levels (`levels`), Space amp (`spaceAmp`, `×`).

### Module 02 · Durability & Crash Recovery (`durability` · `orange`)
5. `wal-crash-recovery` — **Write-Ahead Logging & Crash Recovery** (`beginner` · 10 steps)
   - *Why here:* Resolves the buffer-pool durability gap (dirty pages in RAM vs `fsync` cost): explains appending sequential WAL records before flushing dirty data pages, group commit, and replaying the WAL after power loss.
   - *Metrics:* Commit latency (`commitMs`, ms), Dirty RAM pages (`dirty`), Data lost (`lost`), WAL LSN (`lsn`).
6. `checkpoints-aries` — **Checkpoints, Undo/Redo & ARIES Recovery** (`intermediate` · 11 steps)
   - *Why here:* Solves unbounded WAL growth via fuzzy checkpoints, full-page writes (torn-page protection), and the three ARIES recovery phases (Analysis, Redo, Undo) under steal/no-force buffer management.
   - *Metrics:* Recovery time (`recoveryS`, s), WAL retained (`walMb`, MiB), Torn pages (`torn`), Uncommitted undone (`undone`).
7. `checksums-backups-pitr` — **Checksums, Backups & Point-in-Time Recovery** (`intermediate` · 10 steps)
   - *Why here:* Shows why replication alone does not save Meridian Pay from `DROP TABLE` or silent disk bitrot; teaches page checksums, consistent physical base backups + archived WAL segments, RPO/RTO, and PITR restore drills.
   - *Metrics:* RPO (`rpo`, s), RTO (`rto`, min), Bitrot caught (`caught`), Restore point (`target`).

### Module 03 · Indexing & Query Execution (`queries` · `blue`)
8. `index-design` — **Composite, Covering & Partial Indexes** (`beginner` · 11 steps)
   - *Why here:* Extends single-column B+Tree lookups to real multi-predicate queries: leftmost prefix ordering, index-only scans with `INCLUDE` columns, partial indexes (`WHERE status = 'pending'`), and write/memory overhead per extra index.
   - *Metrics:* Buffers read (`buffers`), Query time (`queryMs`, ms), Write overhead (`writeAmp`, `×`), Index size (`idxMb`, MiB).
9. `specialized-indexes` — **Hash, GIN, GiST, BRIN & Full-Text Indexes** (`intermediate` · 10 steps)
   - *Why here:* Shows where B+Trees fall short (arrays, JSONB keys, text search, time-ordered multi-billion-row append logs, point equality) and matches Hash, GIN, GiST, and tiny block-range BRIN indexes to the right access pattern.
   - *Metrics:* Index size (`idxMb`, MiB), Rows scanned (`rows`), Query time (`queryMs`, ms), Maintenance cost (`maint`).
10. `query-planner` — **The Query Planner, Statistics & EXPLAIN** (`intermediate` · 11 steps)
    - *Why here:* Reveals how the cost-based optimizer uses histograms and MCVs (`ANALYZE`) to pick Sequential Scan vs Index Scan vs Bitmap Heap Scan, why stale stats or correlated columns break cardinality estimates, and how to read `EXPLAIN (ANALYZE, BUFFERS)`.
    - *Metrics:* Est rows (`estRows`), Actual rows (`actRows`), Buffers hit (`hit`), Execution time (`execMs`, ms).
11. `joins-aggregations` — **Join Algorithms, Sorting & Parallel Queries** (`intermediate` · 10 steps)
    - *Why here:* Explains the three physical join operators (Nested Loop, Hash Join, Merge Join), `work_mem` memory spills to temporary disk files during sorts/hashes, and parallel workers.
    - *Metrics:* Join time (`joinMs`, ms), Memory used (`memMb`, MiB), Temp disk spill (`spillMb`, MiB), Workers (`workers`).
12. `sql-antipatterns` — **N+1 Queries, Pagination & Parameterized Plans** (`beginner` · 10 steps)
    - *Why here:* Translates planner internals into day-to-day backend engineering fixes: batching N+1 round trips, replacing `OFFSET` deep scans with keyset (seek) pagination, avoiding non-sargable expressions on indexed columns, and bind-parameter plan caching.
    - *Metrics:* Round trips (`trips`), Rows skipped (`skipped`), P95 latency (`p95Ms`, ms), CPU load (`cpu`, %).

### Module 04 · Transactions, Concurrency & MVCC (`transactions` · `green`)
13. `acid-locking` — **ACID, Locks & Deadlocks** (`beginner` · 10 steps)
    - *Why here:* Defines Atomicity, Consistency, Isolation, and Durability operationally, walks through row-level vs table-level lock queues (`ACCESS SHARE` vs `ACCESS EXCLUSIVE` DDL traps), lock wait timeouts, and cycle-detected deadlocks (`deadlock_timeout`).
    - *Metrics:* Active txns (`txns`), Blocked queries (`blocked`), Deadlocks (`deadlocks`), Wait time (`waitMs`, ms).
14. `mvcc-snapshots` — **MVCC: Readers Never Block Writers** (`intermediate` · 11 steps)
    - *Why here:* Explains why Meridian Pay cannot let long reporting queries block live checkouts: tuple versions (`xmin`/`xmax`), transaction snapshots, visibility rules, and the critical contrast between Postgres append-new-tuple MVCC and InnoDB undo-log MVCC.
    - *Metrics:* Tuple versions (`versions`), Reader waits (`waits`), Write speed (`tps`), Snapshot ID (`xid`).
15. `isolation-levels` — **Isolation Levels & Concurrency Anomalies** (`intermediate` · 11 steps)
    - *Why here:* Demonstrates real bugs at each SQL isolation level using double-spend/ledger anomalies: Dirty Read, Non-Repeatable Read, Phantom Read, Lost Update, Write Skew, and how `Read Committed`, `Repeatable Read`, `SELECT ... FOR UPDATE`, and `Serializable` (SSI) stop them.
    - *Metrics:* Ledger drift (`drift`, $), Retries (`retries`), Aborts (`aborts`), Isolation (`level`).
16. `vacuum-bloat` — **Vacuum, Bloat & Transaction ID Wraparound** (`intermediate` · 10 steps)
    - *Why here:* Directly pays off Lesson 14: dead tuples stay on heap pages until `autovacuum` reclaims them; long-running `IDLE IN TRANSACTION` sessions pin the horizon, causing table bloat, HOT-update failures, and the 32-bit XID wraparound freeze cliff.
    - *Metrics:* Dead tuples (`dead`), Bloat (`bloat`, %), Oldest XID age (`xidAge`, M), Index scans (`scans`).

### Module 05 · Schema & Data Modeling (`modeling` · `teal`)
17. `normalization-keys` — **Normalization, Keys & Referential Integrity** (`beginner` · 10 steps)
    - *Why here:* Connects modeling choices to storage and anomalies: update anomalies in denormalized tables, 1NF–3NF/BCNF, natural vs UUIDv4 vs UUIDv7/BIGINT primary keys (and random B+Tree page-split locality), and foreign-key index costs.
    - *Metrics:* Update anomalies (`anomalies`), Leaf splits (`splits`), Row width (`rowBytes`, B), Integrity gaps (`gaps`).
18. `json-timeseries-patterns` — **Semi-Structured Data, Enums & Append-Only Ledgers** (`intermediate` · 10 steps)
    - *Why here:* Shows when Meridian Pay should normalize columns vs store flexible merchant metadata in `JSONB` (with TOAST compression/out-of-line storage), model states without brittle migrations, and design double-entry append-only ledger rows instead of mutable balance counters.
    - *Metrics:* Query time (`queryMs`, ms), TOAST reads (`toastReads`), Audit gaps (`gaps`), Storage (`sizeMb`, MiB).
19. `zero-downtime-migrations` — **Zero-Downtime Schema Migrations** (`intermediate` · 11 steps)
    - *Why here:* Applies lock-queue lessons (Lesson 13) to live schema changes: why `ALTER TABLE` blocks traffic behind an `ACCESS EXCLUSIVE` lock, `CREATE INDEX CONCURRENTLY`, `NOT VALID` + `VALIDATE CONSTRAINT`, and the 4-step Expand-and-Contract pattern.
    - *Metrics:* Blocked requests (`blocked`), Lock wait (`lockMs`, ms), Rollout phase (`phase`), Failed writes (`errors`).

### Module 06 · Scaling Reads & Writes (`scaling` · `violet`)
20. `replication-internals` — **Physical & Logical Replication** (`intermediate` · 10 steps)
    - *Why here:* Shows how WAL (Module 02) leaves one machine: physical streaming WAL replication (byte-identical standbys, async vs `synchronous_commit` `remote_write`/`on`/`remote_apply`) vs logical decoding slots for cross-version upgrades and CDC.
    - *Metrics:* Write RTT (`writeMs`, ms), Replica lag (`lagMs`, ms), Replicas (`replicas`), RPO (`rpo`).
21. `replication-lag-failover` — **Replication Lag, Consistency & Failover** (`intermediate` · 11 steps)
    - *Why here:* Explores what breaks after adding read replicas: read-your-own-writes violations, stale replica reads, hot-standby replay conflicts (`max_standby_streaming_delay`), automatic failover, and fencing out a zombie primary (split-brain).
    - *Metrics:* Stale reads (`stale`), Replay conflicts (`conflicts`), Failover time (`rtoS`, s), Active primaries (`primaries`).
22. `partitioning` — **Table Partitioning & Data Lifecycle** (`intermediate` · 10 steps)
    - *Why here:* Fixes multi-terabyte ledger tables on a single server: range/hash declarative partitioning, partition pruning, index size reduction per hot partition, instant `DROP`/`DETACH` retention vs slow `DELETE`, and the partition-key/over-partitioning traps.
    - *Metrics:* Active index (`idxGb`, GiB), Partitions scanned (`scanned`), Purge time (`purgeMs`, ms), Planner ms (`planMs`, ms).
23. `sharding` — **Horizontal Sharding & Cross-Shard Queries** (`advanced` · 11 steps)
    - *Why here:* Moves beyond single-node write ceilings: hash vs range sharding across independent nodes, choosing a shard key (tenant ID vs timestamp), hotspot skew, scatter-gather queries, and why cross-shard joins and rebalancing are painful.
    - *Metrics:* Shard count (`shards`), Primary TPS (`tps`), Max shard load (`hotPct`, %), Cross-shard hops (`hops`).

### Module 07 · Distributed Databases & Consensus (`distributed` · `amber`)
24. `cap-pacelc-consistency` — **CAP, PACELC & Consistency Models** (`intermediate` · 10 steps)
    - *Why here:* Replaces sloppy "pick 2 of 3" folklore with real failure modes: during a network partition (`P`), choose consistency (`C`) or availability (`A`); in normal operation (`E`), trade latency (`L`) for consistency (`C`); plus linearizability vs sequential vs causal consistency.
    - *Metrics:* Network state (`net`), Write availability (`avail`, %), Read staleness (`staleMs`, ms), Cross-region RTT (`rtt`, ms).
25. `consensus-raft` — **Leader Election & Consensus with Raft** (`advanced` · 11 steps)
    - *Why here:* Explains how distributed databases agree on a single primary and ordered log without split-brain: terms, randomized election timeouts, `RequestVote` majority quorum, `AppendEntries` log replication, and surviving minority failures.
    - *Metrics:* Term (`term`), Quorum (`quorum`), Active leader (`leaders`), Committed index (`commitIdx`).
26. `leaderless-quorums` — **Leaderless Replication, Quorums & Conflict Resolution** (`advanced` · 11 steps)
    - *Why here:* Contrasts Raft leader consensus with Dynamo-style leaderless clusters: `W + R > N` sloppy vs strict quorums, read repair, hinted handoff, and why Last-Write-Wins (LWW) drops data compared to version vectors / CRDTs.
    - *Metrics:* Quorum (`wPlusR`), Lost updates (`lost`), Read repair ops (`repairs`), Write availability (`avail`, %).
27. `distributed-transactions` — **2PC, Distributed SQL & Sagas** (`advanced` · 11 steps)
    - *Why here:* Tackles multi-shard/multi-service atomicity: Two-Phase Commit (prepare + commit), coordinator blocking risk, how Raft-backed Spanner/CockroachDB avoid single-coordinator stalls (and pay RTT costs via TrueTime / HLC), and compensating Sagas across services.
    - *Metrics:* Commit RTT (`rtt`, ms), Uncertain txns (`uncertain`), Active shards (`shards`), Ledger balance (`balanced`).

### Module 08 · Beyond OLTP & Production Operations (`engines-ops` · `pink`)
28. `olap-columnar` — **OLTP vs OLAP & Columnar Storage** (`intermediate` · 10 steps)
    - *Why here:* Explains why running Meridian Pay’s annual fraud/revenue scans on row-oriented OLTP trashes the buffer pool: row vs columnar page layouts, min/max zone maps, run-length/dictionary compression, vectorized execution, and HTAP/CDC separation.
    - *Metrics:* Bytes scanned (`scanMb`, MiB), Compression (`ratio`, `×`), Query time (`queryMs`, ms), OLTP cache hit (`oltpHit`, %).
29. `nosql-models` — **Key-Value, Document, Wide-Column, Graph & Vector Stores** (`intermediate` · 10 steps)
    - *Why here:* Maps access patterns to data models cleanly without vendor hype: Key-Value, Document, Wide-Column (partition + clustering keys), Graph (adjacency traversal vs SQL joins), and Vector similarity search (HNSW / IVFFlat recall vs latency vs `pgvector`).
    - *Metrics:* Lookup hops (`hops`), Recall (`recall`, %), Query time (`queryMs`, ms), Engine count (`engines`).
30. `connection-pooling` — **Connections, Memory & Poolers (PgBouncer)** (`intermediate` · 10 steps)
    - *Why here:* Fixes the classic production outage where 2,000 serverless app containers exhaust database RAM and CPU context-switching: process-per-connection vs thread-per-connection, queue-vs-pool math, session vs transaction pooling, and prepared-statement caveats.
    - *Metrics:* Client conns (`clients`), Server procs (`backends`), RAM used (`ramMb`, MiB), P99 latency (`p99Ms`, ms).
31. `observability-tuning` — **Monitoring, Slow Queries & Core Tuning** (`intermediate` · 11 steps)
    - *Why here:* Turns telemetry into diagnosis: the four golden DB signals (connections, buffer cache hit ratio, checkpoints/WAL/replication lag, lock waits + `pg_stat_statements` top total time), plus high-leverage knobs (`shared_buffers`, `work_mem`, `max_wal_size`, checkpoint tuning).
    - *Metrics:* Total DB time (`dbTimeMs`, ms), Buffer hit (`hit`, %), Checkpoint I/O (`ckptPct`, %), Lock waits (`waits`).
32. `security-multitenancy` — **Database Security, Encryption & Multi-Tenancy** (`intermediate` · 10 steps)
    - *Why here:* Covers least-privilege roles, TLS in transit vs at-rest/envelope encryption, SQL injection defense via parameterized wire bindings, and the three multi-tenancy patterns (shared table + Row-Level Security, schema-per-tenant, DB-per-tenant) with noisy-neighbor limits.
    - *Metrics:* Cross-tenant leaks (`leaks`), Schema objects (`objects`), TLS/Auth (`authn`), Noisy impact (`impactMs`, ms).

### Module 09 · Whole Systems (`systems` · `red`)
33. `design-payments-ledger` — **Design a Global Double-Entry Payments Ledger** (`advanced` · 11 steps)
    - *Why here:* Synthesizes Modules 01–07 end to end: immutable double-entry ledger, idempotency keys, serializable/row-locked settlement, `synchronous_commit`, outbox CDC to Kafka/analytics, read replicas for history, and zero-downtime migration path.
    - *Metrics:* Ledger drift (`drift`, $), Settlement RTT (`rttMs`, ms), RPO (`rpo`, s), Throughput (`tps`).
34. `design-analytics-platform` — **Design a High-Scale Operational & Analytics Platform** (`advanced` · 11 steps)
    - *Why here:* Synthesizes OLTP + partitioning + logical CDC + columnar OLAP + connection pooling + vector fraud embeddings into a cohesive architecture where customer checkout stays sub-10 ms while analysts run petabyte queries.
    - *Metrics:* OLTP p99 (`oltpMs`, ms), Analytics freshness (`freshS`, s), OLAP scan (`scanMb`, MiB), Monthly cost (`costK`, `$k`).
35. `when-not-complex-db` — **When One Boring Database (or SQLite) Wins** (`intermediate` · 10 steps)
    - *Why here:* Grounds architectural judgment: shows when multi-shard NewSQL, premature microservices databases, or polyglot NoSQL stacks cause self-inflicted outages that a single well-indexed PostgreSQL instance (or embedded SQLite in WAL mode) handles at 10× lower cost and complexity.
    - *Metrics:* Services (`dbs`), P99 latency (`p99Ms`, ms), Failure modes (`modes`), Monthly cost (`costUsd`, $).

---

## Module 01 — Step-by-Step Storyboards

### 01 · `why-databases` (10 steps)
1. **Flat file (`setup`):** Meridian Pay stores merchant balances in a single `balances.csv` file; API reads scan lines sequentially in 2 ms with 100 merchants.
2. **Growth scan (`problem`):** At 200,000 merchants, every balance check parses the entire 24 MiB file from top to bottom; reads climb to 180 ms and saturate CPU.
3. **Race (`problem`):** Two payout workers read Merchant A’s balance (`$500`), subtract `$100` and `$50`, and overwrite the file; one update is silently lost (`$450` instead of `$350`).
4. **Power cut (`problem`):** The process crashes mid-write while rewriting `balances.csv`; half the file is flushed, leaving truncated JSON/CSV that fails to parse on reboot.
5. **Ad-hoc scripts (`problem`):** Fraud, Billing, and Reporting each write custom file parsers with slightly different rules and duplicate locking code.
6. **Engine (`solution`):** Meridian Pay puts a database engine in front of storage: callers send structured SQL over a single server boundary instead of touching files.
7. **Index lookup (`technique`):** Instead of scanning 24 MiB, the database jumps directly to Merchant A’s record in < 1 ms using an index.
8. **Locks & log (`technique`):** Concurrent payouts serialize cleanly via transactions and a write-ahead log, ending lost updates and half-written files.
9. **Overhead (`tradeoff`):** A database is not free: it adds network serialization, memory management, schema discipline, and operational care.
10. **Recap (`recap`):** Five takeaways + pointer to `Pages, Slotted Storage & the Buffer Pool`.

### 02 · `pages-buffer-pool` (10 steps)
1. **Disk blocks (`setup`):** Operating systems and disks transfer data in fixed blocks (4–8 KiB), never single 120-byte rows.
2. **Row hunt (`problem`):** If the engine fetched individual bytes off SSD for every row, 10,000 balance lookups would trigger 10,000 tiny random disk reads.
3. **Slotted page (`solution`):** Meridian Pay’s database packs tuples into fixed **8 KiB pages**: a 24-byte header, line pointers growing forward, free space in the middle, and variable-length rows growing backward.
4. **Update shift (`technique`):** Deleting or shrinking a row updates its line pointer without shifting every byte in the file immediately; free space stays tracked per page.
5. **Cold disk (`problem`):** Reading even an 8 KiB page from NVMe takes ~100 µs (vs ~100 ns in RAM); hot merchants like `A` would hit disk thousands of times a second.
6. **Buffer pool (`solution`):** The engine carves RAM into an array of 8 KiB **buffer frames** (`shared_buffers`), keeping hot pages in memory for a 99% buffer hit rate.
7. **Pin & dirty (`technique`):** Active queries **pin** a frame so it cannot be evicted mid-read; writes update the RAM frame, mark it **dirty**, and reply quickly without waiting to flush the whole 8 KiB heap page to SSD immediately.
8. **Eviction (`tradeoff`):** When the buffer pool fills, a clock-sweep / LRU policy evicts cold frames (flushing dirty ones first); an unindexed table scan can thrash hot frames out of RAM.
9. **Memory loss (`problem`):** Dirty pages sitting only in RAM vanish if power drops before flush, setting up why a sequential log is needed before modifying heap pages.
10. **Recap (`recap`):** Five takeaways + pointer to `B+Trees: How Databases Find Rows Fast`.

### 03 · `btrees` (11 steps)
1. **Heap scan (`setup`):** A table’s 8 KiB heap pages hold rows in insertion order, not sorted by `merchant_id`.
2. **Full scan (`problem`):** Finding Merchant `D` across 100,000 heap pages requires reading every page (`100,000` I/Os) unless the engine knows which page holds `D`.
3. **Sorted array (`problem`):** Sorting the heap table itself breaks on inserts: shifting millions of rows to squeeze in a new merchant freezes writes.
4. **B+Tree root (`solution`):** Build a separate sorted **B+Tree** index of `(key, ctid/pointer)` pairs across 8 KiB index pages: root → internal separator pages → leaf pages.
5. **High fanout (`technique`):** Each 8 KiB page holds hundreds of separator keys (~300–500 fanout), so 100 million keys fit in a balanced tree just **3–4 levels deep** (`3–4` page hops).
6. **Range scan (`technique`):** B+Tree leaf pages link horizontally to their next/previous sibling; `BETWEEN` queries descend once and walk leaves sequentially.
7. **Leaf split (`tradeoff`):** Inserting into a full leaf page splits it into two half-full pages and pushes a separator key up to the parent (occasionally cascading to the root).
8. **Random keys (`problem`):** Random UUIDv4 keys scatter inserts across every leaf page, thrashing the buffer pool and causing 50%-full fragmented pages; sequential/time-ordered keys append neatly to the rightmost leaf.
9. **Clustered vs heap (`technique`):** Contrast Postgres (heap table + secondary B+Tree pointing to `(page, offset)`) vs MySQL InnoDB (rows stored directly inside the primary B+Tree leaves, making secondary lookups do two tree walks).
10. **Write cost (`tradeoff`):** Every index speeds reads for its key order, but every `INSERT`/`UPDATE`/`DELETE` must maintain every index’s B+Tree on disk.
11. **Recap (`recap`):** Five takeaways + pointer to `LSM-Trees, Memtables & Compaction`.

### 04 · `lsm-trees` (11 steps)
1. **Random I/O wall (`setup`):** Meridian Pay adds an audit-event stream writing 50,000 events/sec; B+Tree random leaf updates scatter small 8 KiB writes across SSD.
2. **Append buffer (`solution`):** An **LSM-Tree** (Log-Structured Merge-Tree) absorbs incoming writes in an in-memory sorted **Memtable** (backed by a sequential WAL for durability).
3. **Flush (`technique`):** Once the Memtable hits its size threshold (e.g., 64 MiB), it freezes and flushes sequentially to disk as an immutable sorted **SSTable** (`L0`).
4. **Deletes as tombstones (`technique`):** Because SSTables are immutable, updates write a newer version and deletes write a **tombstone** record instead of erasing old bytes in place.
5. **Read fanout (`problem`):** A point read (`GET key X`) may no longer check one place: `X` could be in the active Memtable, or any overlapping `L0` SSTable.
6. **Bloom filters (`solution`):** Each SSTable attaches an in-memory **Bloom filter** bitset; if the filter says “definitely not here”, the engine skips that SSTable’s disk read completely (with a small false-positive rate).
7. **L0 pileup (`problem`):** Overlapping `L0` files accumulate as writes keep arriving, slowing range scans and wasting space on overwritten keys and tombstones.
8. **Compaction (`solution`):** Background **compaction** merge-sorts SSTables from `L0 → L1 → L2…`, dropping overwritten values and expired tombstones.
9. **Amplification triangle (`tradeoff`):** Show the RUM/amplification trade-off: **Leveled compaction** (RocksDB default) lowers space/read amplification at higher write amplification; **Size-Tiered compaction** lowers write amplification at higher space/read amplification.
10. **Compaction storm (`problem`):** If foreground writes outpace background compaction, `L0` stalls writes (write stalls / latency spikes) or fills disk temporarily during large merges.
11. **Recap (`recap`):** Five takeaways + pointer to `Write-Ahead Logging & Crash Recovery` (Module 02).

---

## Module 02–09 Scenario Summaries

- **Module 02 (`durability`):** Meridian Pay experiences dirty-buffer data loss on power cut (`wal-crash-recovery`), bloated WAL startup and torn 8 KiB half-pages (`checkpoints-aries`), and an accidental `DELETE` without `WHERE` plus silent disk bitrot (`checksums-backups-pitr`).
- **Module 03 (`queries`):** Meridian Pay’s merchant dashboard slows down as columns/filters grow (`index-design`), adds JSONB webhooks, tags, and append-only audit timestamps (`specialized-indexes`), hits sudden sequential-scan regressions from skewed merchant sizes (`query-planner`), spills huge settlement hashes to temp disk (`joins-aggregations`), and crushes API latency with ORM N+1 loops and `OFFSET 100000` (`sql-antipatterns`).
- **Module 04 (`transactions`):** Concurrent settlements deadlock and `ALTER TABLE` queues behind a reporting query (`acid-locking`), long BI queries block checkouts until MVCC snapshots arrive (`mvcc-snapshots`), double-spend bugs break under `READ COMMITTED` and `REPEATABLE READ` write skew (`isolation-levels`), and a forgotten `IDLE IN TRANSACTION` laptop blocks `autovacuum` until table bloat explodes (`vacuum-bloat`).
- **Module 05 (`modeling`):** Duplicate merchant emails corrupt updates (`normalization-keys`), immutable ledger rows replace mutable balances (`json-timeseries-patterns`), and a naive `ADD COLUMN ... DEFAULT` / constraint lock outage teaches Expand-and-Contract (`zero-downtime-migrations`).
- **Module 06 (`scaling`):** Read replicas pull WAL streams and upgrade cleanly via logical decoding (`replication-internals`), users do not see their own newly created payouts on stale replicas (`replication-lag-failover`), a 4 TB events table migrates to monthly partitions (`partitioning`), and Meridian Pay splits merchants across shards, contrasts Vitess/Neki key-range routers and online resharding (`VReplication` / `Replicator`), and hits cross-shard join pain (`sharding`).
- **Module 07 (`distributed`):** Cross-region checkout balances availability vs strict ledger consistency during fiber cuts (`cap-pacelc-consistency`), nodes elect leaders safely with Raft (`consensus-raft`), a Dynamo-style risk cache resolves concurrent writes (`leaderless-quorums`), and multi-shard transfers compare 2PC, Raft/Paxos distributed SQL, sharded non-2PC proxies (Vitess/Neki), and Saga + Outbox compensation (`distributed-transactions`).
- **Module 08 (`engines-ops`):** Nightly revenue aggregations trash OLTP buffer frames until moved to columnar Parquet/OLAP (`olap-columnar`), fraud similarity and session state compare specialized models (`nosql-models`), serverless Lambda spikes overwhelm `max_connections` until PgBouncer transaction pooling stabilizes memory (`connection-pooling`), slow-query dashboards diagnose checkpoint I/O storms (`observability-tuning`), and multi-merchant isolation enforces RLS and envelope keys (`security-multitenancy`).
- **Module 09 (`systems`):** Capstone global double-entry ledger (`design-payments-ledger`), unified OLTP + CDC + OLAP + vector architecture (`design-analytics-platform`), and an honest architecture audit stripping out unnecessary distributed/NoSQL infrastructure in favor of one tuned Postgres instance or embedded SQLite (`when-not-complex-db`).

---

## Checkpointing & Progress-Saving Cadence

To ensure zero lost work across sessions or usage limits, every milestone is verified and committed to `feat/databases-course` before starting the next:

1. **Commit 1 — Plan & Scaffold (this step):** `content/databases/subject.js` (all 35 lessons `planned: true`), `content/site.js`, `notes/databases/plan.md`, `content/databases/banner.png`, `content/banner.png`, verified with `npm run check`.
2. **Commit 2 — Ground Truth, Lab & Cheatsheet:** `content/databases/lab/` (private Docker Compose PostgreSQL 17 primary + standby on `127.0.0.1:15432`/`15433`, SQLite 3.51 checks, reproducible experiment scripts), `content/databases/facts/dump-facts.mjs` + `db-reference.json`, `content/databases/subject.js` (`facts` + `claims` + `cheatsheet`), `content/databases/pages/cheatsheet.js`, verified with `npm run facts -- databases` and `npm run check`.
3. **Commits 3+ — Lesson Batches (2–3 lessons per batch, module by module):**
   - Author 2–3 lessons (each completed end-to-end: clear `planned: true` in `subject.js`, `npm run validate`, `npm run content`, `npm run facts`, `npm run shot -- databases/<id> all` desktop + phone inspection, delete PNGs from `shots/`, refresh `npm run banners -- databases site`, `npm run check -- --fast` / `npm run check`).
   - Commit immediately after each 2–3 lesson batch.
4. **Independent Review Commits (per `docs/REVIEW.md`):**
   - Review completed modules using a separate review pass/subagent against live lab evidence, recording findings in `notes/databases/reviews/<id>.md`, deleting `shots/` PNGs, running `npm run check`, and committing per module.
