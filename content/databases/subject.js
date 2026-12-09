// Databases, from disk pages, B+Trees and WAL crash recovery to MVCC, query planning,
// replication, distributed consensus, and whole systems: 9 modules, 35 lessons (planned).
// Everything about the subject lives in this folder: lessons/<id>.js, pages/*.js,
// facts/*, and lab/*.

export const meta = {
  id: 'databases', // the folder's name and the URL (#/databases); keep it stable once published (it keys saved progress)
  title: 'Databases',
  level: 'beginner', // where the subject starts: beginner, intermediate or advanced
  tone: 'violet', // slate blue green amber red violet teal orange pink
  blurb: 'Pages, B+Trees and LSM-Trees; WAL, ARIES recovery and PITR; indexes, query planning and joins; MVCC, isolation and vacuum; schema modeling, replication, partitioning, sharding, Raft, OLAP, operations, and when one boring database wins.',
  logo: `<svg class="logo" width="28" height="28" viewBox="0 0 32 32" aria-hidden="true">
  <ellipse cx="16" cy="8" rx="10" ry="4" fill="var(--violet-f)" stroke="currentColor" stroke-width="1.8"/>
  <path d="M6 8v16c0 2.2 4.5 4 10 4s10-1.8 10-4V8" fill="none" stroke="currentColor" stroke-width="1.8"/>
  <path d="M6 16c0 2.2 4.5 4 10 4s10-1.8 10-4" fill="none" stroke="currentColor" stroke-width="1.8"/>
  <circle cx="22.5" cy="13" r="1.6" fill="var(--accent)"/>
  <circle cx="22.5" cy="21" r="1.6" fill="var(--green-s)"/>
</svg>`,
};

// Modules, in the order a learner should take them. Lesson, module and page ids are
// unique within this subject (they are URLs: #/databases/<lesson>/<step>, #/databases/<page>).
export const modules = [
  {
    id: 'foundations',
    title: 'Foundations',
    tone: 'slate',
    blurb: 'Why databases exist, how rows live in disk pages and buffer pools, and the B+Tree vs LSM-Tree storage trade-off.',
    lessons: [
      { id: 'why-databases', title: 'Why Databases Exist', planned: true },
      { id: 'pages-buffer-pool', title: 'Pages, Slotted Storage & the Buffer Pool', planned: true },
      { id: 'btrees', title: 'B+Trees: How Databases Find Rows Fast', planned: true },
      { id: 'lsm-trees', title: 'LSM-Trees, Memtables & Compaction', planned: true },
    ],
  },
  {
    id: 'durability',
    title: 'Durability & Crash Recovery',
    tone: 'orange',
    blurb: 'How write-ahead logs, checkpoints, ARIES recovery, checksums and PITR survive power loss and human error.',
    lessons: [
      { id: 'wal-crash-recovery', title: 'Write-Ahead Logging & Crash Recovery', planned: true },
      { id: 'checkpoints-aries', title: 'Checkpoints, Undo/Redo & ARIES Recovery', planned: true },
      { id: 'checksums-backups-pitr', title: 'Checksums, Backups & Point-in-Time Recovery', planned: true },
    ],
  },
  {
    id: 'queries',
    title: 'Indexing & Query Execution',
    tone: 'blue',
    blurb: 'Designing composite, covering and specialized indexes, reading EXPLAIN plans, understanding joins, and avoiding query antipatterns.',
    lessons: [
      { id: 'index-design', title: 'Composite, Covering & Partial Indexes', planned: true },
      { id: 'specialized-indexes', title: 'Hash, GIN, GiST, BRIN & Full-Text Indexes', planned: true },
      { id: 'query-planner', title: 'The Query Planner, Statistics & EXPLAIN', planned: true },
      { id: 'joins-aggregations', title: 'Join Algorithms, Sorting & Parallel Queries', planned: true },
      { id: 'sql-antipatterns', title: 'N+1 Queries, Pagination & Parameterized Plans', planned: true },
    ],
  },
  {
    id: 'transactions',
    title: 'Transactions, Concurrency & MVCC',
    tone: 'green',
    blurb: 'Locks, deadlocks, multi-version snapshots, isolation anomalies, and paying the MVCC vacuum bill.',
    lessons: [
      { id: 'acid-locking', title: 'ACID, Locks & Deadlocks', planned: true },
      { id: 'mvcc-snapshots', title: 'MVCC: Readers Never Block Writers', planned: true },
      { id: 'isolation-levels', title: 'Isolation Levels & Concurrency Anomalies', planned: true },
      { id: 'vacuum-bloat', title: 'Vacuum, Bloat & Transaction ID Wraparound', planned: true },
    ],
  },
  {
    id: 'modeling',
    title: 'Schema & Data Modeling',
    tone: 'teal',
    blurb: 'Normalization, keys, constraints, semi-structured data, immutable ledgers, and zero-downtime schema changes.',
    lessons: [
      { id: 'normalization-keys', title: 'Normalization, Keys & Referential Integrity', planned: true },
      { id: 'json-timeseries-patterns', title: 'Semi-Structured Data, Enums & Append-Only Ledgers', planned: true },
      { id: 'zero-downtime-migrations', title: 'Zero-Downtime Schema Migrations', planned: true },
    ],
  },
  {
    id: 'scaling',
    title: 'Scaling Reads & Writes',
    tone: 'violet',
    blurb: 'Physical and logical replication, lag and failover, declarative table partitioning, and horizontal sharding.',
    lessons: [
      { id: 'replication-internals', title: 'Physical & Logical Replication', planned: true },
      { id: 'replication-lag-failover', title: 'Replication Lag, Consistency & Failover', planned: true },
      { id: 'partitioning', title: 'Table Partitioning & Data Lifecycle', planned: true },
      { id: 'sharding', title: 'Horizontal Sharding & Cross-Shard Queries', planned: true },
    ],
  },
  {
    id: 'distributed',
    title: 'Distributed Databases & Consensus',
    tone: 'amber',
    blurb: 'CAP and PACELC, Raft consensus, leaderless quorums and conflict resolution, and distributed transactions.',
    lessons: [
      { id: 'cap-pacelc-consistency', title: 'CAP, PACELC & Consistency Models', planned: true },
      { id: 'consensus-raft', title: 'Leader Election & Consensus with Raft', planned: true },
      { id: 'leaderless-quorums', title: 'Leaderless Replication, Quorums & Conflict Resolution', planned: true },
      { id: 'distributed-transactions', title: '2PC, Distributed SQL & Sagas', planned: true },
    ],
  },
  {
    id: 'engines-ops',
    title: 'Beyond OLTP & Production Operations',
    tone: 'pink',
    blurb: 'Columnar analytics, NoSQL and vector models, connection pooling, observability, tuning, and multi-tenant security.',
    lessons: [
      { id: 'olap-columnar', title: 'OLTP vs OLAP & Columnar Storage', planned: true },
      { id: 'nosql-models', title: 'Key-Value, Document, Wide-Column, Graph & Vector Stores', planned: true },
      { id: 'connection-pooling', title: 'Connections, Memory & Poolers (PgBouncer)', planned: true },
      { id: 'observability-tuning', title: 'Monitoring, Slow Queries & Core Tuning', planned: true },
      { id: 'security-multitenancy', title: 'Database Security, Encryption & Multi-Tenancy', planned: true },
    ],
  },
  {
    id: 'systems',
    title: 'Whole Systems',
    tone: 'red',
    blurb: 'Everything together: two production database architectures end to end, and when one boring database wins.',
    lessons: [
      { id: 'design-payments-ledger', title: 'Design a Global Double-Entry Payments Ledger', planned: true },
      { id: 'design-analytics-platform', title: 'Design a High-Scale Operational & Analytics Platform', planned: true },
      { id: 'when-not-complex-db', title: 'When One Boring Database (or SQLite) Wins', planned: true },
    ],
  },
];

/** Extra pages of this subject, in the top bar and on its map: #/databases/<id>. */
export const pages = [
  {
    id: 'cheatsheet',
    title: 'Cheatsheet',
    icon: 'table',
    blurb: 'Workload architectures, storage/isolation/index pickers, and verified PostgreSQL 17.12, SQLite 3.51.0, InnoDB and PgBouncer defaults.',
    nav: true,
    card: true,
    load: () => import('./pages/cheatsheet.js'),
  },
  { builtin: 'glossary' },
];

/** Packet kinds this subject adds to (or relabels in) engine/kinds.js. */
export const kinds = {
  wal: { shape: 'sq', tone: 'orange', label: 'WAL record' },
  page: { shape: 'big', tone: 'violet', label: 'disk page' },
  lock: { shape: 'diamond', tone: 'amber', label: 'lock / fence' },
  sql: { shape: 'dot', tone: 'blue', label: 'SQL statement' },
  abort: { shape: 'sq', tone: 'red', label: 'rollback / conflict' },
};

/**
 * Ground truth for `npm run facts` and `npm run content`: live PostgreSQL 17.12 settings,
 * system catalogs/views/tools, SQLite 3.51.0 pragmas, and InnoDB 8.4 / PgBouncer reference
 * (content/databases/facts/dump-facts.mjs).
 */
export const facts = {
  source: 'facts/db-reference.json',
  pattern: 'pg_[a-z0-9_]+|innodb_[a-z0-9_]+|autovacuum_[a-z0-9_]+|bgwriter_[a-z0-9_]+|checkpoint_[a-z0-9_]+|wal_[a-z0-9_]+|vacuum_[a-z0-9_]+|hot_standby(?:_[a-z0-9_]+)?|archive_[a-z0-9_]+|synchronous_[a-z0-9_]+|deadlock_timeout|lock_timeout|statement_timeout|idle_in_transaction_[a-z0-9_]+|shared_buffers|work_mem|maintenance_work_mem|effective_(?:cache_size|io_concurrency)|random_page_cost|seq_page_cost|full_page_writes|default_(?:statistics_target|transaction_isolation|pool_size)|max_(?:connections|wal_size|wal_senders|replication_slots|parallel_workers[a-z0-9_]*|standby[a-z0-9_]*|worker_processes|client_conn|db_connections)|min_wal_size|track_io_timing|log_min_duration_statement|data_checksums|block_size|pool_mode|reserve_pool_size|PRAGMA\\s+[a-z_]+',
  allow: [],
  ignore: '^(?:pg_hba\\.conf|wal_events|wal_dir)$',
};

/** Canonical claims across lessons so defaults cannot drift apart (npm run content). */
export const claims = [
  { id: 'pg-block-size', pattern: 'block_size[^.\\n]{0,35}defaults? to\\s+(\\d+)\\s*bytes', value: '8192' },
  { id: 'pg-deadlock-timeout', pattern: 'deadlock_timeout[^.\\n]{0,35}defaults? to\\s+(\\d+\\s*s)\\b', value: '1 s' },
  { id: 'pg-freeze-max-age', pattern: 'autovacuum_freeze_max_age[^.\\n]{0,35}defaults? to\\s+(\\d+)\\b', value: '200000000' },
  { id: 'sqlite-page-size', pattern: 'PRAGMA page_size[^.\\n]{0,35}defaults? to\\s+(\\d+)\\s*bytes', value: '4096' },
  { id: 'innodb-page-size', pattern: 'innodb_page_size[^.\\n]{0,35}defaults? to\\s+(\\d+\\s*KiB)\\b', value: '16 KiB' },
];
