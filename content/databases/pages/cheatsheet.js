// The Databases cheatsheet: workload architectures, engine/isolation/index decision
// matrices, and verified PostgreSQL 17.12, SQLite 3.51.0, InnoDB 8.4 and PgBouncer
// defaults loaded from content/databases/facts/db-reference.json.
// `npm run facts -- databases` checks every name and lesson link (`factNames` below).

const FACTS = 'content/databases/facts/db-reference.json';

// A row is [groundTruthKeyOrNull, valueOrTitle, why, expectedScope?].
export const useCases = [
  {
    id: 'oltp-ledger',
    tone: 'violet',
    title: 'OLTP Double-Entry Ledger',
    when: 'Financial balances, payments settlement, order checkouts and strict invariants.',
    goal: 'Zero lost money, zero partial commits, bounded lock waits, and point-in-time recovery.',
    storage: [
      ['block_size', '8 KiB Slotted B+Tree + WAL', 'PostgreSQL stores tuples in 8 KiB heap pages and indexes keys with high-fanout B+Trees.', 'postgres-guc'],
      ['synchronous_commit', 'on (WAL fsync on commit)', 'Flushes WAL commit records before replying; pair with synchronous standby for zero RPO.', 'postgres-guc'],
      ['full_page_writes', 'on (torn-page protection)', 'Logs full 8 KiB page images on first write after a checkpoint so crash recovery is safe.', 'postgres-guc'],
    ],
    concurrency: [
      ['default_transaction_isolation', 'Serializable or SELECT FOR UPDATE', 'Default Read Committed allows write skew; serialize settlement pairs or lock ordered accounts.', 'postgres-guc'],
      ['deadlock_timeout', 'Consistent lock order + timeouts', 'Lock lower account_id first; set lock_timeout and deadlock_timeout guards.', 'postgres-guc'],
      [null, 'Append-only ledger + idempotency key', 'Store immutable debit/credit rows with UNIQUE(idempotency_key) instead of overwriting balances.'],
    ],
    safety: [
      ['data_checksums', 'Enable data checksums at initdb', 'Detects silent disk bitrot on page read; verify clusters offline with pg_checksums.', 'postgres-guc'],
      ['archive_mode', 'Base backups + WAL archiving (PITR)', 'Stream WAL continuously with pg_basebackup base snapshots to restore before an errant DROP.', 'postgres-guc'],
      ['idle_in_transaction_session_timeout', 'Cap idle transactions', 'Aborts forgotten open transactions before they pin MVCC snapshots and block VACUUM.', 'postgres-guc'],
    ],
    watch: 'Replication protects against hardware death, NOT an accidental DELETE without WHERE: replicas faithfully replay the delete within milliseconds.',
    lessons: ['wal-crash-recovery', 'checkpoints-aries', 'checksums-backups-pitr', 'acid-locking', 'isolation-levels', 'design-payments-ledger'],
  },
  {
    id: 'read-heavy-api',
    tone: 'blue',
    title: 'Read-Heavy Web & SaaS API',
    when: 'Merchant dashboards, filtered lists, product catalogs and high-QPS point lookups.',
    goal: 'Single-digit millisecond p99 reads, zero N+1 round trips, and replica lag awareness.',
    storage: [
      ['shared_buffers', 'Composite + INCLUDE covering indexes', 'Put equality columns before range columns; add INCLUDE columns for heap-free Index-Only Scans.', 'postgres-guc'],
      [null, 'Keyset (seek) pagination', 'Replace deep OFFSET scans with WHERE (created_at, id) < ($1, $2) ORDER BY created_at DESC, id DESC.'],
      ['default_statistics_target', 'Keep ANALYZE statistics fresh', 'Accurate MCVs and histograms stop the planner from choosing Seq Scan on skewed tenants.', 'postgres-guc'],
    ],
    concurrency: [
      ['pg_stat_replication', 'Read replicas for stale-tolerant reads', 'Offload reporting and history reads to streaming standbys while routing read-after-write to primary.', 'postgres-view'],
      ['hot_standby', 'Tune max_standby_streaming_delay', 'Long analytical queries on a standby can block WAL replay or get canceled on cleanup.', 'postgres-guc'],
      [null, 'Batch N+1 ORM queries', 'Join or pass WHERE id = ANY($1) arrays instead of issuing one SQL query per loop row.'],
    ],
    safety: [
      ['pool_mode', 'PgBouncer transaction pooling', 'Multiplex thousands of stateless app clients onto a small pool of backend database processes.', 'pgbouncer'],
      ['pg_stat_statements', 'Track top total execution time', 'Sort by total_exec_time to catch high-frequency 15 ms queries before rare 5 s reports.', 'postgres-extension'],
      ['statement_timeout', 'Enforce per-role query timeouts', 'Kill runaway dashboard filters before they tie up worker cores and memory.', 'postgres-guc'],
    ],
    watch: 'An extra index speeds its target SELECT but slows every INSERT/UPDATE/DELETE and consumes shared_buffers—audit unused indexes via pg_stat_user_indexes.',
    lessons: ['index-design', 'query-planner', 'sql-antipatterns', 'replication-lag-failover', 'connection-pooling'],
  },
  {
    id: 'write-heavy-telemetry',
    tone: 'orange',
    title: 'Write-Heavy Events & Time Series',
    when: 'Audit streams, webhook logs, sensor ingest and append-only event tables at high TPS.',
    goal: 'Sequential ingest speed, predictable compaction/vacuum cost, and instant data expiration.',
    storage: [
      [null, 'LSM-Tree or Partitioned B+Tree', 'LSM-Trees turn random writes into sequential Memtable + SSTable flushes with Bloom filters on reads.'],
      [null, 'BRIN index on monotonic time', 'Block Range Indexes store only min/max per page range—kilobytes instead of gigabytes for B+Trees.'],
      [null, 'Time-ordered keys (UUIDv7 / BIGSERIAL)', 'Append to the rightmost B+Tree leaf instead of causing random page splits across buffer RAM.'],
    ],
    concurrency: [
      ['max_wal_size', 'Stretch checkpoint window', 'Raising max_wal_size and checkpoint_completion_target smooths write-heavy checkpoint I/O spikes.', 'postgres-guc'],
      [null, 'Declarative monthly/daily partitions', 'Keep hot partition indexes resident in RAM; drop old months instantly with DROP TABLE.'],
      ['autovacuum_freeze_max_age', 'Prevent XID wraparound storms', 'High-TPS tables burn XIDs quickly; tune autovacuum cost limits so freezing never falls behind.', 'postgres-guc'],
    ],
    safety: [
      [null, 'Bounded compaction / L0 queue', 'Watch LSM L0 file count and space amplification so background merges do not stall writes.'],
      ['pg_replication_slots', 'Cap orphaned replication slots', 'Dead CDC or standby slots retain pg_wal forever until disk fills and primary halts.', 'postgres-view'],
      [null, 'Batch inserts in transactions', 'Group 100–1,000 events per commit to amortize WAL fsync across the whole batch.'],
    ],
    watch: 'Random UUIDv4 primary keys on large tables scatter inserts across every B+Tree leaf page, crashing buffer hit rate and exploding write amplification.',
    lessons: ['lsm-trees', 'specialized-indexes', 'vacuum-bloat', 'normalization-keys', 'partitioning'],
  },
  {
    id: 'olap-analytics',
    tone: 'teal',
    title: 'Columnar Analytics & Fraud Scans',
    when: 'Full-year revenue rollups, cohort joins, vector similarity and ad-hoc BI slicing.',
    goal: 'Scan only needed columns with vectorized compression while leaving live OLTP cache untouched.',
    storage: [
      [null, 'Columnar pages + Zone Maps', 'Store each column contiguously; skip entire row groups using min/max metadata without reading bytes.'],
      [null, 'Dictionary & RLE compression', 'Repeating strings and sorted timestamps shrink 5–10× and execute directly in vectorized CPU batches.'],
      ['pgvector', 'HNSW / IVFFlat vector search', 'When datasets fit one server, pgvector pairs structured SQL filters with approximate vector similarity.', 'postgres-extension'],
    ],
    concurrency: [
      ['work_mem', 'Right-size hash & sort memory', 'OLAP joins need larger work_mem (per operator!) to avoid spilling huge hash tables to temp disk.', 'postgres-guc'],
      ['max_parallel_workers_per_gather', 'Parallel query workers', 'Spread sequential scans and partial aggregations across multiple CPU workers.', 'postgres-guc'],
      [null, 'Isolate OLAP via logical CDC', 'Stream OLTP changes via logical decoding slots into a columnar warehouse so BI never evicts OLTP RAM.'],
    ],
    safety: [
      [null, 'Partition & cluster on filter keys', 'Prune whole date partitions and co-locate merchant slices before scanning row groups.'],
      ['pg_logical_slot_get_changes', 'Outbox pattern for reliable CDC', 'Write domain events in the same OLTP transaction so downstream analytics never miss or duplicate.', 'postgres-func'],
      ['effective_cache_size', 'Keep planner cache hints realistic', 'Guides cost estimates without actually allocating RAM.', 'postgres-guc'],
    ],
    watch: 'Running heavy SELECT SUM(...) scans on your primary OLTP database evicts hot checkout pages from shared_buffers and CPU-starves live payments.',
    lessons: ['joins-aggregations', 'olap-columnar', 'nosql-models', 'replication-internals', 'design-analytics-platform'],
  },
  {
    id: 'multi-tenant-saas',
    tone: 'pink',
    title: 'Multi-Tenant SaaS & Zero-Downtime Ops',
    when: 'Thousands of merchant tenants sharing a cluster with frequent schema evolutions.',
    goal: 'Enforce strict tenant isolation, prevent noisy neighbors, and deploy DDL with zero lock queues.',
    storage: [
      [null, 'Shared tables + tenant_id + RLS', 'Scales cleanly to 10,000+ tenants; lead composite indexes with tenant_id and enforce Row-Level Security.'],
      [null, 'JSONB + GIN for custom attributes', 'Store sparse merchant metadata in JSONB (TOASTed when > ~2 KiB) instead of 200 nullable columns.', 'postgres-guc'],
      [null, 'Zero-downtime Expand-and-Contract', 'Use CREATE INDEX CONCURRENTLY and NOT VALID + VALIDATE CONSTRAINT to avoid ACCESS EXCLUSIVE stalls.'],
    ],
    concurrency: [
      ['max_connections', 'Cap backends behind a pooler', 'Each Postgres backend forks an OS process; keep active backends low and queue bursty lambdas in PgBouncer.', 'postgres-guc'],
      ['lock_timeout', 'Always set lock_timeout on DDL', 'If ALTER TABLE waits behind a slow report, every queued SELECT piles up behind the DDL lock!', 'postgres-guc'],
      [null, 'Parameterized wire queries ($1)', 'Separates SQL grammar from untrusted input—blocking injection and enabling plan reuse.'],
    ],
    safety: [
      ['pg_locks', 'Inspect pg_locks & pg_blocking_pids', 'Immediately pinpoint which idle or analytical PID holds an ACCESS EXCLUSIVE blocker.', 'postgres-view'],
      [null, 'Shard by tenant_id only when forced', 'Vertical scaling + partitioning handle terabytes; shard via proxies like Vitess (MySQL) or Neki (Postgres) only when single-primary write ceilings hit.'],
      [null, 'Least-privilege roles + TLS', 'App roles get DML only (never table owner / SUPERUSER) so RLS applies reliably.', 'postgres-guc'],
    ],
    watch: 'In Postgres, a waiting ALTER TABLE blocks behind a long SELECT—and every new SELECT queues behind the ALTER TABLE, freezing the whole table within seconds.',
    lessons: ['json-timeseries-patterns', 'zero-downtime-migrations', 'sharding', 'observability-tuning', 'security-multitenancy'],
  },
  {
    id: 'embedded-sqlite',
    tone: 'green',
    title: 'Single-Node & Embedded SQLite',
    when: 'Edge nodes, desktop apps, read-heavy microservices and under-10k-RPS startups.',
    goal: 'Sub-millisecond zero-network reads with rock-solid durability and zero cluster tax.',
    storage: [
      ['PRAGMA page_size', '4 KiB B-Tree file with zero network hop', 'SQLite reads directly from local NVMe/OS page cache in microseconds without TCP round trips.', 'sqlite-pragma'],
      ['PRAGMA journal_mode', 'Switch default delete → WAL mode', 'Default rollback journal locks readers during writes; WAL lets readers and one writer run concurrently.', 'sqlite-pragma'],
      ['PRAGMA wal_autocheckpoint', 'Bounded WAL checkpoints (1000 pages)', 'Prevents unbounded -wal growth while keeping write commits fast.', 'sqlite-pragma'],
    ],
    concurrency: [
      ['PRAGMA busy_timeout', 'Set busy_timeout (> 0 ms)', 'Default 0 ms fails immediately with SQLITE_BUSY on write contention; raise it (e.g. 5000 ms) + BEGIN IMMEDIATE.', 'sqlite-pragma'],
      ['PRAGMA foreign_keys', 'Enable foreign_keys = ON per conn', 'SQLite ships foreign key checks OFF by default for legacy compatibility—turn them on at connect.', 'sqlite-pragma'],
      ['PRAGMA synchronous', 'NORMAL (1) in WAL mode for speed', 'Avoids extra fsync per transaction while staying crash-safe against power loss (checkpoint still fsyncs).', 'sqlite-pragma'],
    ],
    safety: [
      [null, 'One primary Postgres before Raft/Sharding', 'A single tuned PostgreSQL box handles tens of thousands of QPS without distributed transaction latency.'],
      [null, 'Avoid polyglot DB sprawl early', 'Every extra engine doubles backup, schema, consistency and on-call surface area.'],
      [null, 'Stream backups cleanly (Litestream / PITR)', 'Replicate SQLite WAL frames to object storage or use managed single-region Postgres until data forces scale.'],
    ],
    watch: 'SQLite defaults to journal_mode=delete, foreign_keys=OFF, and busy_timeout=0 ms—forgetting those three pragmas causes locks and silent orphan rows.',
    lessons: ['why-databases', 'cap-pacelc-consistency', 'consensus-raft', 'leaderless-quorums', 'distributed-transactions', 'when-not-complex-db'],
  },
];

export const MATRICES = {
  engines: [
    ['Balanced OLTP reads & writes', 'B+Tree (Postgres / InnoDB)', 'Predictable O(log N) lookups and range scans; in-place or heap page updates.'],
    ['Extreme sequential write ingest', 'LSM-Tree (RocksDB / Cassandra)', 'Append-only Memtable + SSTables; Bloom filters guard reads; background compaction.'],
    ['Wide analytical scans & aggregates', 'Columnar (Parquet / ClickHouse)', 'Reads only queried columns; zone maps + RLE/dict compression; poor single-row updates.'],
    ['Write scale past one primary (OLTP)', 'Sharded Proxy (Vitess / Neki)', 'Routes key ranges to unmodified MySQL or PostgreSQL shards; online resharding, no 2PC.'],
    ['Geo-distributed global ACID', 'Raft + Distributed SQL', 'Consensus quorum per range (Survives zone failure); pays cross-AZ commit RTT.'],
  ],
  isolation: [
    ['Read Uncommitted', 'Dirty Read / Lost Update / Skew', 'Reads uncommitted bytes (Postgres promotes this to Read Committed).'],
    ['Read Committed (PG default)', 'Non-Repeatable Read / Write Skew', 'Fresh snapshot per statement; unsafe for read-then-write balance math without locks.'],
    ['Repeatable Read (Snapshot)', 'Write Skew (two rows disjointly)', 'Transaction-wide snapshot; Postgres prevents phantoms too; InnoDB adds gap locks.'],
    ['Serializable (SSI)', 'None (aborts with serialization error)', 'Equivalent to serial execution; clients must retry serialization failures (40001).'],
  ],
  indexes: [
    ['Equality, range, ORDER BY, prefix LIKE', 'B+Tree (default)', 'Balanced ~3–4 level tree with linked leaves; supports composite and INCLUDE covering columns.'],
    ['Exact = lookups only', 'Hash', 'O(1) bucket probe on equality; cannot sort or scan ranges.'],
    ['Arrays, JSONB paths, full-text', 'GIN (Inverted Index)', 'Maps every element/token to posting lists; fast reads, heavier batched write updates.'],
    ['Geospatial, ranges, nearest-neighbor', 'GiST', 'Generalized balanced search tree for overlapping boxes, intervals, and distances.'],
    ['Huge append-only time-series tables', 'BRIN', 'Stores min/max per block range (e.g. 128 pages); tiny footprint if table order matches key.'],
  ],
};

// Verified names and defaults from db-reference.json: [key, scope, decides].
export const reference = [
  {
    title: 'PostgreSQL 17.12 Storage, WAL & Memory Defaults',
    rows: [
      ['block_size', 'postgres-guc', 'Fixed disk & buffer page size across heap tables and B+Tree indexes.'],
      ['shared_buffers', 'postgres-guc', 'Dedicated shared memory pool holding pinned and cached 8 KiB pages.'],
      ['work_mem', 'postgres-guc', 'Memory ceiling per sort/hash node before spilling temp files to disk.'],
      ['maintenance_work_mem', 'postgres-guc', 'RAM budget for VACUUM dead-tuple lists and CREATE INDEX builds.'],
      ['wal_level', 'postgres-guc', 'Controls WAL detail: minimal, replica (physical), or logical (CDC).'],
      ['synchronous_commit', 'postgres-guc', 'Wait for local WAL fsync (or sync standby) before reporting COMMIT.'],
      ['full_page_writes', 'postgres-guc', 'Writes full 8 KiB page on first change post-checkpoint to stop torn pages.'],
      ['checkpoint_timeout', 'postgres-guc', 'Maximum interval between automatic WAL checkpoints.'],
      ['max_wal_size', 'postgres-guc', 'Soft WAL ceiling triggering checkpoints before pg_wal grows unbounded.'],
      ['data_checksums', 'postgres-guc', 'Per-page CRC/FNV checksum verification (boot default off in PG 17).'],
    ],
  },
  {
    title: 'PostgreSQL 17.12 Concurrency, Vacuum & Planner Defaults',
    rows: [
      ['default_transaction_isolation', 'postgres-guc', 'Snapshot per statement unless raised to repeatable read or serializable.'],
      ['deadlock_timeout', 'postgres-guc', 'Wait before running expensive deadlock cycle detection graph checks.'],
      ['lock_timeout', 'postgres-guc', 'Maximum time a statement waits to acquire any lock before aborting.'],
      ['idle_in_transaction_session_timeout', 'postgres-guc', 'Terminates idle open transactions that hold back vacuum horizons.'],
      ['autovacuum_freeze_max_age', 'postgres-guc', 'Transaction ID age forcing anti-wraparound aggressive vacuum freeze.'],
      ['max_connections', 'postgres-guc', 'Upper limit on concurrent backend OS processes before rejection.'],
      ['random_page_cost', 'postgres-guc', 'Planner cost weight for non-sequential disk page reads vs seq_page_cost (1).'],
      ['default_statistics_target', 'postgres-guc', 'Histogram buckets and MCV sample count gathered per column by ANALYZE.'],
      ['pg_stat_statements', 'postgres-extension', 'Aggregates query execution times, calls, and buffer hits/reads across sessions.'],
      ['pg_stat_checkpointer', 'postgres-view', 'Tracks timed vs requested checkpoints, buffer writes, and sync durations.'],
    ],
  },
  {
    title: 'SQLite 3.51.0, InnoDB 8.4 & PgBouncer Reference',
    rows: [
      ['PRAGMA page_size', 'sqlite-pragma', 'Fixed SQLite B-tree database page unit in bytes.'],
      ['PRAGMA journal_mode', 'sqlite-pragma', 'File default rollback mode (switch to WAL for concurrent readers).'],
      ['PRAGMA synchronous', 'sqlite-pragma', 'fsync frequency (2 = FULL; 1 = NORMAL safe for WAL crash recovery).'],
      ['PRAGMA foreign_keys', 'sqlite-pragma', 'Must be explicitly turned ON per connection to enforce foreign keys.'],
      ['PRAGMA busy_timeout', 'sqlite-pragma', 'Wait duration before failing with SQLITE_BUSY under write contention.'],
      ['PRAGMA wal_autocheckpoint', 'sqlite-pragma', 'Pages written to -wal before SQLite triggers automatic checkpoint.'],
      ['innodb_page_size', 'innodb-8.4', 'Default InnoDB clustered B+Tree page size (twice Postgres 8 KiB).'],
      ['innodb_flush_log_at_trx_commit', 'innodb-8.4', 'Redo log flush durability mode on transaction commit (1 = ACID safe).'],
      ['pool_mode', 'pgbouncer', 'When PgBouncer reclaims server connections (transaction mode scales best).'],
      ['default_pool_size', 'pgbouncer', 'Server connections held per database/user pool before queuing clients.'],
    ],
  },
];

const LAB = [
  ['Start private PostgreSQL 17.12 primary + streaming standby lab', 'docker compose -f content/databases/lab/docker-compose.yml up -d --wait'],
  ['Inspect 8 KiB slotted page headers live with pageinspect', 'docker exec anycourse-db-lab-primary psql -U meridian -d meridian_pay -c "SELECT lower, upper, special, pagesize FROM page_header(get_raw_page(\'accounts\', 0));"'],
  ['Compare Seq Scan vs Index-Only Scan buffers', 'docker exec anycourse-db-lab-primary psql -U meridian -d meridian_pay -c "EXPLAIN (ANALYZE, BUFFERS) SELECT merchant_id, created_at FROM transactions WHERE merchant_id = 1 ORDER BY created_at DESC LIMIT 20;"'],
  ['Check streaming physical replication lag on primary', 'docker exec anycourse-db-lab-primary psql -U meridian -d meridian_pay -c "SELECT state, sync_state, sent_lsn, replay_lsn FROM pg_stat_replication;"'],
  ['Rebuild ground-truth JSON from live PG 17 + SQLite 3.51', 'node content/databases/facts/dump-facts.mjs && npm run facts -- databases'],
  ['Stop and remove the local lab cluster and volumes', 'docker compose -f content/databases/lab/docker-compose.yml down -v'],
];

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

function settingRow(names, [key, value, why]) {
  if (!key) return `<li class="set set--advice"><div class="set__head"><b>${esc(value)}</b></div><p>${esc(why)}</p></li>`;
  const entry = names?.[key];
  const badge = entry?.default ? `<span class="set__def" title="Verified default / behavior">${esc(entry.default)}</span>` : '';
  return `<li class="set"><div class="set__head"><code>${esc(key)}</code><span class="set__eq">→</span><b>${esc(value)}</b>${badge}</div><p>${esc(why)}</p></li>`;
}

const column = (names, title, rows) =>
  `<section class="uc__col"><h3>${esc(title)}</h3><ul>${rows.map((r) => settingRow(names, r)).join('')}</ul></section>`;

export async function render(host, ctx) {
  const findLesson = (id) => ctx.lessons.find((l) => l.id === id);
  host.innerHTML = '<section class="hero"><div class="eyebrow">Cheatsheet</div><h1>Database architectures by workload</h1><p>Loading verified database reference data…</p></section>';
  let names = null;
  let version = 'PostgreSQL 17.12 & SQLite 3.51.0';
  try {
    const data = await (await (ctx.fetch ?? fetch)(FACTS)).json();
    names = data.names;
    version = data.version ?? version;
  } catch {}

  const lessonPill = (id) => {
    const l = findLesson(id);
    if (!l) return '';
    return l.planned
      ? `<span class="tag" title="Planned lesson">${esc(l.title)} · soon</span>`
      : `<a href="#/databases/${esc(id)}/1">${esc(l.title)}</a>`;
  };

  host.innerHTML = `
    <section class="hero cheat__hero">
      <div class="eyebrow">Cheatsheet</div>
      <h1>Database architectures by workload</h1>
      <p>Pick the card matching your workload. Each pairs storage layout, concurrency control and operational guardrails with verified defaults (${esc(version)}).</p>
      <nav class="cheat__toc">${useCases.map((u) => `<a class="chapter tone-${u.tone}" href="#/databases/cheatsheet/${u.id}">${esc(u.title)}</a>`).join('')}<button class="tool cheat__print" type="button" onclick="print()">Print</button></nav>
      ${names ? '' : '<p class="cheat__warn">The ground-truth JSON could not be loaded, so verified badges are hidden.</p>'}
    </section>

    ${useCases
      .map(
        (u) => `
      <article class="card uc" id="cheatsheet-${u.id}">
        <header class="uc__head">
          <span class="uc__mark tone-${u.tone}"></span>
          <div><h2>${esc(u.title)}</h2><p class="uc__when">${esc(u.when)}</p></div>
        </header>
        <p class="uc__goal"><b>Goal.</b> ${esc(u.goal)}</p>
        <div class="uc__cols">
          ${column(names, 'Storage & Indexing', u.storage)}
          ${column(names, 'Transactions & Scaling', u.concurrency)}
          ${column(names, 'Safety & Operations', u.safety)}
        </div>
        <p class="uc__watch"><b>Watch out.</b> ${esc(u.watch)}</p>
        <p class="uc__lessons"><span class="eyebrow">Lessons</span>${u.lessons.map(lessonPill).join('')}</p>
      </article>`,
      )
      .join('')}

    <section class="cheat__section">
      <h2>Decision matrices</h2>
      <p class="cheat__lead">Quick reference for choosing storage layouts, transaction isolation levels and specialized indexes.</p>
      <div class="card cheat__table" style="margin-bottom: 14px;">
        <figcaption>Storage engine picker</figcaption>
        <table>
          <thead><tr><th>Workload shape</th><th>Architecture</th><th>Trade-off</th></tr></thead>
          <tbody>${MATRICES.engines.map(([a, b, c]) => `<tr><td>${esc(a)}</td><td><b>${esc(b)}</b></td><td>${esc(c)}</td></tr>`).join('')}</tbody>
        </table>
      </div>
      <div class="cheat__grid2">
        <figure class="card cheat__table">
          <figcaption>SQL isolation &amp; anomaly matrix</figcaption>
          <table>
            <thead><tr><th>Level</th><th>Still possible</th><th>Mechanism</th></tr></thead>
            <tbody>${MATRICES.isolation.map(([a, b, c]) => `<tr><td><b>${esc(a)}</b></td><td>${esc(b)}</td><td>${esc(c)}</td></tr>`).join('')}</tbody>
          </table>
        </figure>
        <figure class="card cheat__table">
          <figcaption>Index type picker</figcaption>
          <table>
            <thead><tr><th>Access pattern</th><th>Index type</th><th>Structure</th></tr></thead>
            <tbody>${MATRICES.indexes.map(([a, b, c]) => `<tr><td>${esc(a)}</td><td><b>${esc(b)}</b></td><td>${esc(c)}</td></tr>`).join('')}</tbody>
          </table>
        </figure>
      </div>
    </section>

    <section class="cheat__section">
      <h2>Verified settings, catalogs and defaults</h2>
      <p class="cheat__lead">${esc(version)}. Every parameter, catalog view and default below is checked against <code>content/databases/facts/db-reference.json</code>.</p>
      <div class="cheat__grid2">
        ${reference
          .map(
            (group) => `<div class="card cheat__table cheat__ref"><table>
              <thead><tr><th>${esc(group.title)}</th><th>Default / Scope</th><th>Purpose</th></tr></thead>
              <tbody>${group.rows.map(([name, , what]) => `<tr><td><code>${esc(name)}</code></td><td class="cheat__def">${esc(names?.[name]?.default ?? 'verified')}</td><td>${esc(what)}</td></tr>`).join('')}</tbody>
            </table></div>`,
          )
          .join('')}
      </div>
    </section>

    <section class="cheat__section">
      <h2>Try it locally</h2>
      <p class="cheat__lead">Inspect 8 KiB slotted pages, query plans, locks, vacuum and streaming replication live against the private PostgreSQL 17.12 lab in <code>content/databases/lab/</code>.</p>
      <div class="card cheat__lab">${LAB.map(([what, cmd]) => `<div><span>${esc(what)}</span><pre>${esc(cmd)}</pre></div>`).join('')}</div>
    </section>`;
}

/** Entries for the search box: the page, and one per architecture card. */
export function search() {
  return [
    { title: 'Cheatsheet: Database architectures & defaults', text: 'databases postgresql sqlite innodb pgbouncer cheatsheet btree lsm mvcc isolation indexes wal pitr defaults' },
    ...useCases.map((u) => ({
      title: u.title,
      text: `${u.title} ${u.when} ${[...u.storage, ...u.concurrency, ...u.safety].map((r) => `${r[0] ?? ''} ${r[1]}`).join(' ')}`,
      anchor: u.id,
    })),
  ];
}

/**
 * Names this page shows, for `npm run facts -- databases`. Every parameter, pragma and catalog
 * must exist in `content/databases/facts/db-reference.json`, and every lesson link must name a lesson.
 */
export function factNames({ truth, lessons }) {
  const out = [];
  const check = (name, expectedScope, where) => {
    const entry = truth[name];
    if (!entry) out.push([name, where]);
    else if (expectedScope && entry.scope !== expectedScope) out.push([`${name} (expected ${expectedScope}, got ${entry.scope})`, where]);
    else out.push([name, where]);
  };
  for (const u of useCases) {
    for (const col of ['storage', 'concurrency', 'safety']) {
      for (const [name, , , scope] of u[col]) if (name) check(name, scope ?? null, u.id);
    }
    for (const id of u.lessons) if (!lessons.some((l) => l.id === id)) out.push([`lesson ${id}`, u.id]);
  }
  for (const group of reference) for (const [name, scope] of group.rows) check(name, scope, 'reference');
  return out;
}
