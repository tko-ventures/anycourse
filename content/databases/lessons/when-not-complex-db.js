import { box, log, zone, panel, note, link, tag, scene } from '../../../engine/kit.js';

// Shared Meridian Pay cast (icons & tones fixed per notes/databases/plan.md).
const users = (o = {}) =>
  box(o.x ?? 80, o.y ?? 120, 'Merchants', {
    icon: 'users',
    tone: 'slate',
    w: o.w ?? 148,
    sub: o.sub ?? '800 r/s · 60 w/s',
    ...o,
  });

const api = (o = {}) =>
  box(o.x ?? 80, o.y ?? 248, o.label ?? 'Invoicing API', {
    icon: 'card',
    tone: 'orange',
    w: o.w ?? 148,
    sub: o.sub ?? '15 GiB dataset',
    ...o,
  });

const pg = (o = {}) =>
  box(o.x ?? 474, o.y ?? 100, o.label ?? 'PostgreSQL 17.12', {
    icon: 'db',
    tone: 'violet',
    w: o.w ?? 208,
    sub: o.sub ?? '1 primary · ACID',
    ...o,
  });

const sqlite = (o = {}) =>
  box(o.x ?? 576, o.y ?? 178, o.label ?? 'SQLite 3.51.0', {
    icon: 'db',
    tone: 'violet',
    w: o.w ?? 184,
    sub: o.sub ?? '4 KiB pages',
    ...o,
  });

// Helper for the 6-engine polyglot scene (Steps 1 and 2).
function polyglotScene({ step = 1 } = {}) {
  const isProb = step === 2;
  const nodes = {
    users: users(),
    api: api({ sub: isProb ? '45 ms p99' : '15 GiB dataset' }),
    polyZone: zone(492, isProb ? 178 : 250, 592, isProb ? 304 : 444, '6-Engine Polyglot Stack', {
      tone: isProb ? 'red' : 'slate',
      sub: isProb ? 'dual-write drift · Raft RTT' : '$12,000/mo · 45 ms p99 (illus.)',
    }),
    distSql: box(284, isProb ? 104 : 114, 'Sharded SQL', {
      icon: 'db',
      tone: 'violet',
      w: 146,
      sub: isProb ? 'cross-AZ Raft' : 'Raft shards',
      ...(isProb ? { state: 'hot', tags: [tag('overkill RTT', 'red')] } : {}),
    }),
    docDb: box(492, isProb ? 104 : 114, 'Document DB', {
      icon: 'file',
      tone: 'teal',
      w: 146,
      sub: 'invoice JSON',
    }),
    searchDb: box(700, isProb ? 104 : 114, 'Full-Text DB', {
      icon: 'search',
      tone: 'blue',
      w: 146,
      sub: isProb ? 'missed update!' : 'search cluster',
      ...(isProb ? { state: 'hot', tags: [tag('sync drift', 'red')] } : {}),
    }),
    wcDb: box(284, isProb ? 234 : 254, 'Wide-Column', {
      icon: 'table',
      tone: 'orange',
      w: 146,
      sub: 'audit stream',
    }),
    graphDb: box(492, isProb ? 234 : 254, 'Graph DB', {
      icon: 'split',
      tone: 'blue',
      w: 146,
      sub: 'merchant links',
    }),
    redis: box(700, isProb ? 234 : 254, 'Redis Cache', {
      icon: 'layers',
      tone: 'teal',
      w: 146,
      sub: 'hot reads',
    }),
  };

  if (isProb) {
    nodes.realityPanel = panel(
      493,
      424,
      'Hardware reality check (illustrative)',
      [
        '+ 15 GiB working set fits in server RAM',
        '+ 60 writes/s uses < 1% of 1 NVMe drive',
        '! 6 engines add network hops + dual-writes',
        '! 14 failure modes with zero scale benefit',
      ],
      { w: 540 },
    );
  } else {
    nodes.sprawlNote = note(493, 412, '6 backup jobs · 6 schemas · 14 failure modes for 60 writes/s', {
      tone: 'slate',
    });
  }

  const links = {
    u2api: link('users', 'api', { fromSide: 'b', toSide: 't', label: 'HTTPS' }),
    api2dist: link('api', 'distSql', { fromSide: 'r', toSide: 'l', fromShift: -12, mid: 0.4 }),
    api2wc: link('api', 'wcDb', { fromSide: 'r', toSide: 'l', fromShift: 12, mid: 0.4 }),
    dist2doc: link('distSql', 'docDb', { fromSide: 'r', toSide: 'l', style: 'dashed', tone: 'amber', label: 'dual' }),
    doc2search: link('docDb', 'searchDb', {
      fromSide: 'r',
      toSide: 'l',
      style: isProb ? 'fail' : 'dashed',
      tone: isProb ? 'red' : 'amber',
      label: isProb ? 'drift!' : 'CDC',
    }),
    wc2gr: link('wcDb', 'graphDb', { fromSide: 'r', toSide: 'l', style: 'dashed', tone: 'amber', label: 'ETL' }),
    gr2red: link('graphDb', 'redis', { fromSide: 'r', toSide: 'l', style: 'dashed', tone: 'teal', label: 'warm' }),
  };

  const flows = [
    { path: ['u2api', 'api2dist'], kind: 'sql', keys: ['A', 'B'], rate: 1.2 },
    { path: ['dist2doc', 'doc2search'], kind: isProb ? 'fail' : 'record', keys: ['A'], rate: isProb ? 1.5 : 0.9 },
    { path: ['api2wc', 'wc2gr', 'gr2red'], kind: 'record', keys: ['C'], rate: 0.8 },
  ];

  return scene(nodes, links, flows);
}

// Summary comparison scene shared by Steps 9 and 10 (recap).
const comparisonScene = scene(
  {
    cmpApp: box(400, 32, 'Choose by Workload', {
      icon: 'controller',
      tone: 'blue',
      w: 210,
    }),
    cmpZone1: zone(132, 294, 228, 368, '1. SQLite 3.51', {
      tone: 'slate',
      sub: '$20/mo',
    }),
    cmpSqlite: sqlite({
      x: 132,
      y: 178,
      w: 196,
      sub: '1 ms p99 · 2 modes',
      tags: [tag('1-node winner', 'green')],
    }),
    cmpSqlPanel: panel(
      132,
      362,
      'Profile & ceiling',
      [
        '+ 1 DB · 0 TCP · $20/mo',
        '+ WAL + synchronous = 1',
        '+ foreign_keys = ON',
        '! 1 writer · local FS',
      ],
      { w: 196 },
    ),
    cmpZone2: zone(400, 294, 228, 368, '2. Boring PG 17', {
      tone: 'violet',
      sub: '$350/mo',
    }),
    cmpPg: pg({
      x: 400,
      y: 178,
      w: 196,
      sub: '4 ms p99 · 3 modes',
      tags: [tag('most SaaS fit', 'green')],
    }),
    cmpPgPanel: panel(
      400,
      362,
      'Profile & ceiling',
      [
        '+ 1 DB · PgBouncer · $350',
        '+ JSONB + GIN + FTS',
        '+ Standby + PITR backup',
        '+ Multi-pod & RLS ready',
      ],
      { w: 196 },
    ),
    cmpZone3: zone(668, 294, 228, 368, '3. Polyglot (6)', {
      tone: 'amber',
      sub: '$12k/mo',
    }),
    cmpPoly: box(668, 178, '6-DB Cluster', {
      icon: 'split',
      tone: 'amber',
      w: 196,
      sub: '45 ms p99 · 14 modes',
      tags: [tag('earn last', 'amber')],
    }),
    cmpPolyPanel: panel(
      668,
      362,
      'Profile & cost',
      [
        '! 6 DBs · $12,000/mo',
        '! Dual-writes & sync lag',
        '! 6 backup/upgrade ops',
        '+ Only if scale forces',
      ],
      { w: 196 },
    ),
  },
  {
    app2sql: link('cmpApp', 'cmpZone1', { fromSide: 'l', toSide: 't', label: '1 node', tone: 'teal' }),
    app2pg: link('cmpApp', 'cmpZone2', { fromSide: 'b', toSide: 't', label: 'most SaaS', labelAt: 0.45, tone: 'violet' }),
    app2poly: link('cmpApp', 'cmpZone3', { fromSide: 'r', toSide: 't', label: 'last resort', tone: 'amber' }),
  },
  [
    { path: ['app2sql'], kind: 'sql', bounce: true, back: 'ack', rate: 1.0 },
    { path: ['app2pg'], kind: 'sql', bounce: true, back: 'ack', rate: 1.4 },
    { path: ['app2poly'], kind: 'meta', rate: 0.4 },
  ],
);

export default {
  id: 'when-not-complex-db',
  title: 'When One Boring Database (or SQLite) Wins',
  summary: 'Strip away unnecessary engines and see when one PostgreSQL server or embedded SQLite outperforms a cluster.',
  minutes: 10,
  level: 'intermediate',
  metrics: [
    { key: 'dbs', label: 'DB engines', better: 'lower' },
    { key: 'p99Ms', label: 'P99 latency', unit: 'ms', better: 'lower' },
    { key: 'modes', label: 'Failure modes', better: 'lower' },
    { key: 'costUsd', label: 'Monthly cost', unit: '$', better: 'lower' },
  ],
  legend: [
    ['sql', 'SQL query / write'],
    ['record', 'CDC / sync event'],
    ['wal', 'WAL replication'],
    ['meta', 'control / architecture'],
    ['ack', 'response'],
    ['fail', 'lock / drift / error'],
  ],
  goals: [
    { text: 'What polyglot persistence across six engines costs in latency and failure modes', step: 1 },
    { text: 'How measuring dataset RAM fit and write rate exposes premature distribution', step: 2 },
    { text: 'How one PostgreSQL 17.12 primary with PgBouncer replaces six engines', step: 3 },
    { text: 'Why an embedded database like SQLite 3.51.0 eliminates TCP and pooler hops', step: 4 },
    { text: 'Which SQLite PRAGMAs fix default blocking, foreign key, and WAL traps', step: 6 },
    { text: 'Where SQLite stops winning and when to climb the scaling ladder', step: 7 },
  ],
  quiz: [
    {
      q: 'A team builds an internal invoicing service (15 GiB of data, 800 reads/s, 60 writes/s) using distributed SQL, a document store, a search cluster, and Redis. What happens if they collapse it onto one PostgreSQL 17.12 primary with JSONB, GIN, full-text search, and a streaming standby?',
      options: [
        'Full-text and JSONB queries fail because PostgreSQL requires separate search and document clusters',
        'The working set fits in server RAM, dropping cross-service network hops, failure modes, and cost',
        'Write latency rises sharply because one NVMe drive cannot sustain 60 writes/s with WAL enabled',
        'ACID transactions break across relational and JSONB columns unless two-phase commit runs',
      ],
      answer: 1,
      why: 'A 15 GiB dataset fits in one server’s RAM and 60 writes/s barely touches modern NVMe bandwidth. PostgreSQL handles relational tables, <code>JSONB</code> with <code>GIN</code>, and full-text search in one ACID transaction without dual-write drift.',
    },
    {
      q: 'An engineer ships a single-node SQLite 3.51.0 service without changing default PRAGMAs. Under light concurrency, readers stall during write commits, concurrent writes throw <code>SQLITE_BUSY</code> immediately, and deleted parent rows leave orphans. Which three defaults explain all three bugs?',
      options: [
        'PRAGMA page_size = 4096, PRAGMA cache_size = 2000, and PRAGMA auto_vacuum = 0',
        'PRAGMA journal_mode = WAL, PRAGMA synchronous = 1, and PRAGMA wal_autocheckpoint = 1000',
        'PRAGMA synchronous = 2, PRAGMA cache_size = 2000, and PRAGMA page_size = 4096',
        'PRAGMA journal_mode = delete, PRAGMA busy_timeout = 0, and PRAGMA foreign_keys = 0',
      ],
      answer: 3,
      why: 'Out of the box, SQLite uses rollback journal <code>delete</code> mode (blocking readers during write commits), waits <code>0 ms</code> on lock contention before raising <code>SQLITE_BUSY</code>, and leaves foreign key checks disabled (<code>0</code>) on every new connection.',
    },
    {
      q: 'After switching a single-node SQLite 3.51.0 service to <code>PRAGMA journal_mode = WAL</code> and setting <code>PRAGMA busy_timeout = 5000</code>, why do production setups commonly pair that with <code>PRAGMA synchronous = 1</code> (<code>NORMAL</code>)?',
      options: [
        'WAL commits append sequentially without per-commit fsync, cutting write latency while staying crash-safe',
        'Setting synchronous = 1 lets multiple writer threads bypass the single-writer lock simultaneously',
        'NORMAL mode disables WAL checkpoints so the -wal log grows forever without flushing to disk',
        'It turns SQLite into a network server so multiple Docker containers can share WAL safely',
      ],
      answer: 0,
      why: 'In WAL mode, <code>PRAGMA synchronous = 1</code> (<code>NORMAL</code>) skips an expensive <code>fsync</code> on every commit while checkpoints still <code>fsync</code> safely. App crashes never corrupt the database, though power loss could roll back the last uncheckpointed WAL commit.',
    },
    {
      q: 'Meridian Pay moves an embedded SQLite 3.51.0 tool from one VM onto three auto-scaling containers behind a load balancer, mounting the database file on shared NFS storage. Why is this dangerous?',
      options: [
        'SQLite refuses to execute SELECT statements whenever more than one TCP connection opens',
        'PRAGMA wal_autocheckpoint deletes committed rows if three containers read the same table',
        'Shared network filesystems break WAL file locking and risk corruption under multi-host writes',
        'NFS slows SQLite only by adding network latency while locking and WAL remain corruption-free',
      ],
      answer: 2,
      why: 'SQLite WAL relies on local shared memory (<code>-shm</code>) and POSIX file locks that fail across network filesystems like NFS. Multi-container web tiers need a networked database server like PostgreSQL.',
    },
    {
      q: 'An app running on one PostgreSQL 17.12 primary + PgBouncer sees OLTP P99 climb from 4 ms to 90 ms whenever analysts run wide full-year aggregations that evict <code>shared_buffers</code>. What is the next rung on the architectural ladder?',
      options: [
        'Replace the primary immediately with a 12-shard distributed SQL cluster across three continents',
        'Offload BI scans to a streaming read replica or stream logical CDC into a columnar OLAP store',
        'Raise max_connections to 5,000 and drop PgBouncer so analytics and checkout never share a pool',
        'Move the live multi-container SaaS database onto an embedded SQLite file shared over NFS',
      ],
      answer: 1,
      why: 'When heavy analytical scans trash OLTP buffer cache, isolate analytics onto a read replica or stream changes via logical CDC to columnar OLAP. Keep one primary for writes until measured write TPS or regional laws force sharding or distributed SQL.',
    },
  ],
  steps: [
    {
      short: '6-DB sprawl',
      chapter: 'setup',
      title: 'Polyglot persistence adds six engines for a tiny workload',
      body: [
        'Meridian Pay builds a new B2B merchant invoicing tool serving a 15 GiB working dataset at 800 reads/s and 60 writes/s (illustrative).',
        '<span class="term">Polyglot persistence</span> splits one application’s data across several specialized database engines instead of keeping everything in one store.',
        'Copying big-tech diagrams, the team wires up six engines: Distributed SQL, Document DB, Wide-Column, Redis, Graph DB, and a Search cluster. Cross-service hops push P99 latency to 45 ms, cost $12,000/mo, and create 14 failure modes (all illustrative).',
      ],
      callout: {
        kind: 'insight',
        text: 'Every extra engine in the diagram multiplies backup pipelines, schema contracts, network hops, and 3 AM paging surfaces.',
      },
      metrics: {
        dbs: { v: 6, tone: 'bad' },
        p99Ms: { v: 45, tone: 'warn' },
        modes: { v: 14, tone: 'bad' },
        costUsd: { v: 12000, tone: 'bad' },
      },
      scene: polyglotScene({ step: 1 }),
    },
    {
      short: 'Fake scale',
      chapter: 'problem',
      title: 'Measure dataset size and write rate against reality',
      body: [
        'Check the actual workload against single-server hardware. That entire 15 GiB working set fits comfortably in one server’s OS page cache and tuned <code>shared_buffers</code> (<code>128 MiB</code> default).',
        'Meanwhile, 60 writes/s uses under 1% of one modern NVMe drive. Yet cross-AZ Raft consensus adds tail latency, and dual-writes between Document DB and Search silently drift out of sync.',
        'The team is paying $12,000/mo and 45 ms P99 latency (illustrative) to solve scale bottlenecks that do not exist.',
      ],
      callout: {
        kind: 'warn',
        text: 'Distributed coordination cannot speed up a workload that fits inside one server’s RAM. It only adds network RTTs and split failure modes.',
      },
      changes: [
        '− 6 backup jobs caption',
        '+ Hardware reality check panel',
        '~ Sharded SQL and Full-Text DB flagged hot',
        '~ Document DB → Full-Text DB link failing (drift!)',
      ],
      metrics: {
        dbs: { v: 6, tone: 'bad' },
        p99Ms: { v: 45, tone: 'bad' },
        modes: { v: 14, tone: 'bad' },
        costUsd: { v: 12000, tone: 'bad' },
      },
      scene: polyglotScene({ step: 2 }),
    },
    {
      short: 'One PG 17',
      chapter: 'solution',
      title: 'One PostgreSQL 17.12 with PgBouncer replaces six engines',
      body: [
        'The team collapses all six engines into one boring PostgreSQL 17.12 primary. Relational tables handle invoices and ledger rows, <code>JSONB</code> with <code>GIN</code> holds variable payloads, and a built-in full-text index replaces Search.',
        'PgBouncer runs in front with <code>pool_mode = transaction</code> (default <code>session</code>) and <code>default_pool_size = 20</code>. One streaming standby (<code>wal_level = replica</code>) plus <code>pg_basebackup</code> PITR backups guard durability.',
        'DB engines drop from 6 to 1, P99 latency falls to 4 ms, failure modes drop to 3, and monthly cost falls to $350 (illustrative).',
      ],
      callout: {
        kind: 'tip',
        text: 'One well-indexed PostgreSQL server covers relational ACID, JSONB documents, full-text search, and even vector similarity via <code>pgvector</code>.',
      },
      changes: [
        '− 6-Engine Polyglot Stack (Sharded SQL, Document DB, Wide-Column, Graph DB, Redis, Full-Text DB) & Hardware reality check',
        '+ PgBouncer, PostgreSQL 17.12 zone (PostgreSQL 17.12, Built-in capabilities), Standby Replica, PITR Backups & One boring stack panel',
        '~ DB engines 6 → 1 · P99 latency 45 → 4 ms',
        '~ Failure modes 14 → 3 · Monthly cost $12,000 → $350',
      ],
      metrics: {
        dbs: { v: 1, tone: 'good' },
        p99Ms: { v: 4, tone: 'good' },
        modes: { v: 3, tone: 'good' },
        costUsd: { v: 350, tone: 'good' },
      },
      scene: scene(
        {
          users: users({ x: 74, y: 120, w: 146, sub: '800 r/s, 60 w' }),
          api: api({ x: 74, y: 256, w: 146, sub: '4 ms p99' }),
          pooler: box(252, 256, 'PgBouncer', {
            icon: 'controller',
            tone: 'blue',
            w: 140,
            sub: 'txn · pool = 20',
          }),
          pgZone: zone(478, 188, 228, 316, 'PostgreSQL 17.12', {
            tone: 'violet',
            sub: '1 primary',
          }),
          pg: pg({
            x: 478,
            y: 100,
            w: 206,
            load: 0.14,
            sub: '15 GiB in RAM · ACID',
            tags: [tag('4 ms p99', 'green')],
          }),
          pgFeatures: panel(
            478,
            256,
            'Built-in capabilities',
            [
              '+ Relational tables + FKs',
              '+ JSONB + GIN (no Doc DB)',
              '+ Full-text + pg_trgm search',
              '+ 1 backup & ACID txns',
            ],
            { w: 206 },
          ),
          standby: box(716, 100, 'Standby Replica', {
            icon: 'db',
            tone: 'violet',
            w: 164,
            sub: 'wal_level=replica',
          }),
          pitr: box(716, 256, 'PITR Backups', {
            icon: 'disk',
            tone: 'teal',
            w: 164,
            sub: 'pg_basebackup',
          }),
          pgConfigPanel: panel(
            478,
            428,
            'One boring stack ($350/mo illus.)',
            [
              '+ PgBouncer: pool_mode = transaction',
              '+ default_pool_size = 20 backends',
              '+ shared_buffers + OS cache hold 15 GiB',
            ],
            { w: 340 },
          ),
        },
        {
          u2api: link('users', 'api', { fromSide: 'b', toSide: 't', label: 'HTTPS' }),
          api2pool: link('api', 'pooler', { fromSide: 'r', toSide: 'l', label: 'SQL' }),
          pool2pg: link('pooler', 'pg', { fromSide: 'r', toSide: 'l', label: 'pool', tone: 'green', labelAt: 0.5 }),
          pg2sby: link('pg', 'standby', { fromSide: 'r', toSide: 'l', label: 'WAL', tone: 'violet' }),
          pg2pitr: link('pg', 'pitr', { fromSide: 'r', toSide: 'l', fromShift: 14, mid: 0.52, labelAt: 0.55, style: 'dashed', tone: 'teal', label: 'PITR' }),
        },
        [
          { path: ['u2api', 'api2pool', 'pool2pg'], kind: 'sql', keys: ['A', 'B', 'C'], bounce: true, back: 'ack', rate: 1.8 },
          { path: ['pg2sby'], kind: 'wal', keys: ['A', 'B'], rate: 1.1 },
        ],
      ),
    },
    {
      short: 'SQLite 3.51',
      chapter: 'technique',
      title: 'An embedded database cuts TCP and pooler hops',
      body: [
        'For single-node apps, local CLIs, edge caches, and desktop state, you can go simpler still.',
        'An <span class="term">embedded database</span> links storage directly into the application process as a library, reading local files without TCP sockets or a separate server.',
        'SQLite 3.51.0 reads <code>4096</code>-byte B-Tree pages (<code>PRAGMA page_size</code> defaults to 4096 bytes) straight from OS page cache. Eliminating TCP drops P99 latency to 1 ms, failure modes to 1, and host cost to $20/mo (illustrative).',
      ],
      callout: {
        kind: 'insight',
        text: 'With no database server process, there is no TCP serialization, no connection pooler to tune, and no network hop.',
      },
      changes: [
        '− PgBouncer, PostgreSQL 17.12, Built-in capabilities, Standby Replica, PITR Backups & One boring stack panel',
        '+ Single App Process, SQLite 3.51.0, invoicing.db, No Pooler / TCP & Embedded database wins panel',
        '~ P99 latency 4 → 1 ms · Failure modes 3 → 1 · Monthly cost 350 → $20',
      ],
      metrics: {
        dbs: { v: 1, tone: 'good' },
        p99Ms: { v: 1, tone: 'good' },
        modes: { v: 1, tone: 'good' },
        costUsd: { v: 20, tone: 'good' },
      },
      scene: scene(
        {
          users: users({ x: 80, y: 178, w: 142, sub: 'single-node app' }),
          appHost: zone(460, 214, 490, 326, 'Single App Process (Zero TCP)', {
            tone: 'blue',
            sub: 'CLI · edge · 1 VM',
          }),
          api: api({ x: 318, y: 178, w: 152, sub: 'links libsqlite3' }),
          sqlite: sqlite({
            x: 576,
            y: 178,
            w: 184,
            sub: '4 KiB B-Tree pages',
            tags: [tag('< 1 ms read', 'green')],
          }),
          noNetNote: box(318, 304, 'No Pooler / TCP', {
            icon: 'controller',
            tone: 'slate',
            state: 'dim',
            w: 174,
            sub: 'direct function call',
          }),
          sqliteFile: box(576, 304, 'invoicing.db', {
            icon: 'disk',
            tone: 'teal',
            w: 184,
            sub: 'local NVMe · OS cache',
          }),
          sqlitePanel: panel(
            460,
            434,
            'Embedded database wins ($20/mo illus.)',
            [
              '+ PRAGMA page_size defaults to 4096 bytes',
              '+ Zero TCP sockets or pooler hops',
              '+ Reads hit local OS page cache (< 1 ms)',
            ],
            { w: 420 },
          ),
        },
        {
          u2api: link('users', 'api', { fromSide: 'r', toSide: 'l', label: 'HTTPS' }),
          api2sql: link('api', 'sqlite', { fromSide: 'r', toSide: 'l', label: 'fn call', tone: 'green' }),
          sql2disk: link('sqlite', 'sqliteFile', { fromSide: 'b', fromShift: 64, toSide: 't', toShift: 64, label: '4 KiB', tone: 'teal' }),
        },
        [
          { path: ['u2api', 'api2sql'], kind: 'sql', keys: ['A', 'B', 'C'], bounce: true, back: 'ack', rate: 2.0 },
        ],
      ),
    },
    {
      short: 'SQLite traps',
      chapter: 'problem',
      title: 'Three SQLite defaults trigger locks and orphan rows',
      body: [
        'Out of the box, SQLite 3.51.0 ships with three defaults built for single-threaded legacy compatibility, not concurrent web services.',
        'First, <code>PRAGMA journal_mode</code> defaults to <code>delete</code>, whose rollback journal blocks readers during write commits. Second, <code>PRAGMA busy_timeout</code> defaults to <code>0</code> ms, failing concurrent writes with immediate <code>SQLITE_BUSY</code> errors.',
        'Third, <code>PRAGMA foreign_keys</code> defaults to <code>0</code> (<code>OFF</code>) per connection, silently allowing orphan rows. Contention errors push tail P99 to 85 ms and raise failure modes to 4 (illustrative).',
      ],
      callout: {
        kind: 'warn',
        text: 'Default SQLite settings hide data integrity bugs under <code>foreign_keys = 0</code> and break concurrent reads under rollback <code>delete</code> mode.',
      },
      changes: [
        '− Invoicing API, No Pooler / TCP, invoicing.db & Embedded database wins panel',
        '+ Writer Conn, Reader Conn, Rollback Journal & SQLite 3.51.0 out-of-the-box traps panel',
        '~ SQLite 3.51.0 hitting delete lock contention',
        '~ P99 latency 1 → 85 ms · Failure modes 1 → 4',
      ],
      metrics: {
        dbs: { v: 1, tone: 'good' },
        p99Ms: { v: 85, tone: 'bad' },
        modes: { v: 4, tone: 'bad' },
        costUsd: { v: 20, tone: 'good' },
      },
      scene: scene(
        {
          users: users({ x: 78, y: 200, w: 142, sub: 'concurrent reqs' }),
          appHost: zone(456, 200, 496, 316, 'Single App Process (Default PRAGMAs)', {
            tone: 'red',
            sub: 'blocking & silent drops',
          }),
          writer: box(312, 134, 'Writer Conn', {
            icon: 'service',
            tone: 'amber',
            w: 150,
            sub: 'COMMIT / flush',
            tags: [tag('blocks readers!', 'red')],
          }),
          reader: box(312, 274, 'Reader Conn', {
            icon: 'users',
            tone: 'slate',
            w: 150,
            sub: 'SELECT invoice',
            tags: [tag('SQLITE_BUSY!', 'red')],
          }),
          sqlite: sqlite({
            x: 578,
            y: 134,
            w: 184,
            tone: 'red',
            state: 'hot',
            load: 0.9,
            sub: 'journal_mode = delete',
          }),
          journalBox: box(578, 274, 'Rollback Journal', {
            icon: 'file',
            tone: 'orange',
            w: 188,
            sub: 'FK = OFF · timeout = 0',
          }),
          trapsPanel: panel(
            456,
            428,
            'Three SQLite 3.51.0 out-of-the-box traps',
            [
              '! PRAGMA journal_mode = delete (blocks reads)',
              '! PRAGMA foreign_keys = 0 (OFF by default)',
              '! PRAGMA busy_timeout = 0 ms (instant fail)',
            ],
            { w: 460 },
          ),
        },
        {
          u2w: link('users', 'writer', { fromSide: 'r', toSide: 'l', fromShift: -10, mid: 0.45, label: 'POST' }),
          u2r: link('users', 'reader', { fromSide: 'r', toSide: 'l', fromShift: 10, mid: 0.45, label: 'GET' }),
          w2db: link('writer', 'sqlite', { fromSide: 'r', toSide: 'l', fromShift: -12, toShift: -12, label: 'write lock', tone: 'amber' }),
          r2db: link('reader', 'sqlite', { fromSide: 'r', toSide: 'l', toShift: 16, mid: 0.45, labelAt: 0.5, style: 'fail', tone: 'red', label: 'blocked!' }),
          db2j: link('sqlite', 'journalBox', { fromSide: 'b', toSide: 't', label: 'delete mode', tone: 'orange' }),
        },
        [
          { path: ['u2w', 'w2db'], kind: 'sql', keys: ['A'], rate: 1.1 },
          { path: ['u2r', 'r2db'], kind: 'fail', keys: ['B'], rate: 1.7 },
        ],
      ),
    },
    {
      short: 'SQLite WAL',
      chapter: 'solution',
      title: 'Tune WAL and SQLite PRAGMAs for concurrent safety',
      body: [
        'Fix every trap with connection PRAGMAs. Switching <code>PRAGMA journal_mode</code> to <code>WAL</code> appends writes sequentially so readers never block writers, while <code>PRAGMA wal_autocheckpoint</code> (defaults to <code>1000</code> pages) bounds the <code>-wal</code> file.',
        'In WAL mode, set <code>PRAGMA synchronous = 1</code> (<code>NORMAL</code>, down from <code>2</code> = <code>FULL</code>) to skip per-commit <code>fsync</code> calls while staying crash-safe. Enable <code>PRAGMA foreign_keys = ON</code> on every connection.',
        'Set <code>PRAGMA busy_timeout = 5000</code> and tune <code>PRAGMA cache_size</code> (defaults to <code>2000</code> pages). P99 drops back to 1 ms and failure modes fall to 2 (illustrative).',
      ],
      callout: {
        kind: 'tip',
        text: 'Open write transactions with <code>BEGIN IMMEDIATE</code> alongside <code>PRAGMA busy_timeout = 5000</code> so concurrent writers queue cleanly instead of failing upgrades.',
      },
      changes: [
        '− Rollback Journal & Three SQLite 3.51.0 out-of-the-box traps panel',
        '+ -wal log & Production SQLite 3.51.0 PRAGMAs panel',
        '~ Reader Conn reads snapshots concurrently without blocking',
        '~ P99 latency 85 → 1 ms · Failure modes 4 → 2',
      ],
      metrics: {
        dbs: { v: 1, tone: 'good' },
        p99Ms: { v: 1, tone: 'good' },
        modes: { v: 2, tone: 'good' },
        costUsd: { v: 20, tone: 'good' },
      },
      scene: scene(
        {
          users: users({ x: 78, y: 192, w: 142, sub: 'concurrent reqs' }),
          appHost: zone(456, 192, 496, 306, 'Single App Process (Tuned SQLite)', {
            tone: 'blue',
            sub: 'WAL · concurrent reads',
          }),
          writer: box(312, 126, 'Writer Conn', {
            icon: 'service',
            tone: 'blue',
            w: 150,
            sub: 'BEGIN IMMEDIATE',
            tags: [tag('busy_timeout=5000', 'green')],
          }),
          reader: box(312, 266, 'Reader Conn', {
            icon: 'users',
            tone: 'slate',
            w: 150,
            sub: 'snapshot read',
            tags: [tag('never blocked', 'green')],
          }),
          sqlite: sqlite({
            x: 578,
            y: 126,
            w: 184,
            load: 0.2,
            sub: 'WAL · sync=NORMAL',
            tags: [tag('1 ms p99', 'green')],
          }),
          walLog: log(578, 266, '-wal', {
            labelAt: 'top',
            slots: 5,
            to: 5,
            keys: ['A', 'B', 'C', 'D', 'E'],
            offsets: false,
            tone: 'orange',
            sub: 'autochk 1000 pgs',
          }),
          tunedPanel: panel(
            456,
            424,
            'Production SQLite 3.51.0 PRAGMAs',
            [
              '+ PRAGMA journal_mode = WAL (def: delete)',
              '+ PRAGMA synchronous = 1 (NORMAL; def: 2)',
              '+ PRAGMA foreign_keys = ON (def: 0 OFF)',
              '+ PRAGMA busy_timeout = 5000 (def: 0 ms)',
              '# PRAGMA cache_size def: 2000 pages',
            ],
            { w: 450 },
          ),
        },
        {
          u2w: link('users', 'writer', { fromSide: 'r', toSide: 'l', fromShift: -10, mid: 0.45, label: 'POST' }),
          u2r: link('users', 'reader', { fromSide: 'r', toSide: 'l', fromShift: 10, mid: 0.45, label: 'GET' }),
          w2db: link('writer', 'sqlite', { fromSide: 'r', toSide: 'l', label: 'WAL append', tone: 'orange' }),
          r2wal: link('reader', 'walLog', { fromSide: 'r', toSide: 'l', label: 'snapshot', tone: 'green' }),
          db2wal: link('sqlite', 'walLog', { fromSide: 'b', fromShift: 60, toSide: 't', toCell: 4, label: 'frames', tone: 'orange' }),
        },
        [
          { path: ['u2w', 'w2db', 'db2wal'], kind: 'wal', keys: ['A', 'B'], rate: 1.0 },
          { path: ['u2r', 'r2wal'], kind: 'sql', keys: ['C', 'D'], bounce: true, back: 'ack', rate: 1.8 },
        ],
      ),
    },
    {
      short: 'SQLite wall',
      chapter: 'tradeoff',
      title: 'Where SQLite stops winning: locks, NFS, and multi-pod tiers',
      body: [
        'SQLite is not universal. Even in WAL mode, writes still serialize through one writer lock at a time. Sustained multi-client write bursts queue up, pushing P99 to 28 ms (illustrative).',
        'Never put SQLite WAL on a network filesystem like NFS: broken shared-memory and POSIX locks risk database corruption.',
        'When Meridian Pay scales horizontally across stateless containers or needs multi-tenant row-level security, move cleanly to one PostgreSQL 17.12 server.',
      ],
      callout: {
        kind: 'warn',
        text: 'One writer lock, local-disk-only WAL, and zero multi-container network protocol mark SQLite’s exact boundary.',
      },
      changes: [
        '− Merchants, Single App Process, Writer Conn, Reader Conn, SQLite 3.51.0, -wal & Production PRAGMAs panel',
        '+ Web Pod 1, Web Pod 2, Multi-Tenant, SQLite Ceiling (1 Writer Lock, SQLite on NFS), PostgreSQL 17.12 & Move to PostgreSQL panel',
        '~ P99 latency 1 → 28 ms · Failure modes 2 → 4',
      ],
      metrics: {
        dbs: { v: 1, tone: 'good' },
        p99Ms: { v: 28, tone: 'warn' },
        modes: { v: 4, tone: 'warn' },
        costUsd: { v: 20, tone: 'good' },
      },
      scene: scene(
        {
          pod1: box(84, 114, 'Web Pod 1', { icon: 'service', tone: 'blue', w: 140, sub: 'container A' }),
          pod2: box(84, 244, 'Web Pod 2', { icon: 'service', tone: 'blue', w: 140, sub: 'container B' }),
          rlsCaller: box(84, 376, 'Multi-Tenant', { icon: 'shield', tone: 'amber', w: 140, sub: 'needs RLS' }),
          sqliteFailZone: zone(332, 174, 272, 272, 'SQLite Ceiling', {
            tone: 'red',
            sub: '1 writer · local only',
          }),
          writerLock: box(332, 114, '1 Writer Lock', {
            icon: 'lock',
            tone: 'amber',
            w: 184,
            sub: 'writes queue (28 ms)',
          }),
          nfsTrap: box(332, 244, 'SQLite on NFS', {
            icon: 'disk',
            tone: 'red',
            state: 'down',
            w: 184,
            sub: 'WAL lock breaks!',
            tags: [tag('corrupts DB!', 'red')],
          }),
          limitPanel: panel(
            644,
            166,
            'Move to PostgreSQL when…',
            [
              '! Multi-container horizontal pods',
              '! High concurrent write burst',
              '! Multi-tenant row-level security',
              '! Shared network storage needed',
            ],
            { w: 268 },
          ),
          pg: pg({
            x: 644,
            y: 376,
            w: 204,
            sub: 'multi-pod + RLS ready',
            tags: [tag('clean graduation', 'green')],
          }),
        },
        {
          p1lock: link('pod1', 'writerLock', { fromSide: 'r', toSide: 'l', label: 'wait', tone: 'amber' }),
          p2nfs: link('pod2', 'nfsTrap', { fromSide: 'r', toSide: 'l', style: 'fail', tone: 'red', label: 'bad lock' }),
          rls2pg: link('rlsCaller', 'pg', { fromSide: 'r', toSide: 'l', label: 'RLS + multi-pod', tone: 'green' }),
        },
        [
          { path: ['p1lock'], kind: 'sql', keys: ['A'], rate: 1.0 },
          { path: ['p2nfs'], kind: 'fail', keys: ['B'], rate: 1.5 },
          { path: ['rls2pg'], kind: 'sql', keys: ['C'], bounce: true, back: 'ack', rate: 1.3 },
        ],
      ),
    },
    {
      short: 'Ladder',
      chapter: 'insight',
      title: 'Climb the scaling ladder only on measured limits',
      body: [
        'Start on Rung 1 (SQLite 3.51.0 WAL) for single-node apps. For multi-container SaaS, use Rung 2: one PostgreSQL 17.12 primary with PgBouncer ($350/mo, 4 ms P99, illustrative).',
        'Move to Rung 3 only when read CPU saturates or heavy BI scans evict OLTP <code>shared_buffers</code>. Then add read replicas or stream logical CDC (<code>wal_level = logical</code>) to columnar OLAP.',
        'Reach Rung 4 only when measured writes exceed one primary or sovereignty requires multi-region writes. Shard vanilla engines (Vitess, Neki) for local-shard ACID, or use Raft-backed distributed SQL for global active-active writes.',
      ],
      callout: {
        kind: 'insight',
        text: 'Every rung trades operational simplicity for a specific bottleneck. Never climb a rung before real metrics show you hit the ceiling below it.',
      },
      changes: [
        '− Web Pod 1, Web Pod 2, Multi-Tenant, SQLite Ceiling (1 Writer Lock, SQLite on NFS), PostgreSQL 17.12 & Move to PostgreSQL panel',
        '+ Architectural Graduation Ladder (SQLite, One Boring Postgres, Read Replica / OLAP, Shard / Distributed SQL, Measure First) & When each step is earned panel',
        '~ Target Rung 2 baseline: P99 latency 28 → 4 ms · Failure modes 4 → 3 · Monthly cost 20 → $350',
      ],
      metrics: {
        dbs: { v: 1, tone: 'good' },
        p99Ms: { v: 4, tone: 'good' },
        modes: { v: 3, tone: 'good' },
        costUsd: { v: 350, tone: 'good' },
      },
      scene: scene(
        {
          ladderZone: zone(397, 202, 744, 326, 'Architectural Graduation Ladder', {
            tone: 'slate',
            sub: 'climb only on proven limits',
          }),
          rung1: sqlite({
            x: 148,
            y: 108,
            w: 216,
            label: '1. SQLite 3.51 (WAL)',
            tone: 'teal',
            sub: '1 node · 1 ms · $20/mo',
          }),
          rung2: pg({
            x: 648,
            y: 108,
            w: 220,
            label: '2. One Boring Postgres',
            sub: 'PgBouncer + standby + PITR',
            tags: [tag('sweet spot · $350', 'green')],
          }),
          rung3: box(648, 300, '3. + Replica / OLAP', {
            icon: 'chart',
            tone: 'blue',
            w: 220,
            sub: 'logical CDC → Parquet',
          }),
          rung4: box(148, 300, '4. Shard / Dist SQL', {
            icon: 'split',
            tone: 'amber',
            w: 216,
            sub: 'last resort · cross-AZ RTT',
          }),
          measure: box(398, 206, 'Measure First', {
            icon: 'bell',
            tone: 'pink',
            w: 158,
            sub: 'IOPS · RAM · p99',
          }),
          ladderPanel: panel(
            397,
            434,
            'When each step is earned',
            [
              '+ 1 → 2: multi-container web tier or RLS',
              '+ 2 → 3: BI scans evict OLTP shared_buffers',
              '+ 3 → 4: single-primary write or region wall',
            ],
            { w: 540 },
          ),
        },
        {
          r1to2: link('rung1', 'rung2', { fromSide: 'r', toSide: 'l', label: 'multi-pod / RLS', tone: 'violet' }),
          r2to3: link('rung2', 'rung3', { fromSide: 'b', toSide: 't', label: 'BI scans', labelAt: 0.62, tone: 'blue' }),
          r3to4: link('rung3', 'rung4', { fromSide: 'l', toSide: 'r', label: 'write wall / geo', tone: 'amber' }),
        },
        [
          { path: ['r1to2'], kind: 'meta', rate: 0.7 },
          { path: ['r2to3'], kind: 'record', rate: 0.6 },
          { path: ['r3to4'], kind: 'meta', rate: 0.4 },
        ],
      ),
    },
    {
      short: 'Compare',
      chapter: 'insight',
      title: 'Compare SQLite, boring PostgreSQL, and polyglot clusters',
      body: [
        'Side by side, the numbers tell the story. SQLite 3.51.0 gives 1 ms P99, 2 failure modes, and a $20/mo footprint for single-host apps.',
        'One boring PostgreSQL 17.12 primary fits most multi-container SaaS workloads at 4 ms P99, 3 failure modes, and $350/mo (illustrative). Pair it with PgBouncer, a streaming standby, and PITR backups.',
        'Polyglot or distributed stacks multiply to 6 engines, 45 ms cross-service P99, 14 failure modes, and $12,000/mo (all illustrative). Pay that tax only when proven scale demands it.',
      ],
      callout: {
        kind: 'tip',
        text: 'Boring databases are not a compromise. They ship features faster because engineers debug product logic instead of cross-engine sync drift.',
      },
      changes: [
        '− Architectural Graduation Ladder (SQLite, One Boring Postgres, + Replica / OLAP, Shard / Dist SQL, Measure First) & When each step is earned panel',
        '+ Choose by Workload & 3-column comparison (1. SQLite 3.51, 2. Boring PG 17, 3. Polyglot (6))',
      ],
      metrics: {
        dbs: { v: 1, tone: 'good' },
        p99Ms: { v: 4, tone: 'good' },
        modes: { v: 3, tone: 'good' },
        costUsd: { v: 350, tone: 'good' },
      },
      scene: comparisonScene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Simple wins until real numbers prove otherwise',
      body: [
        `<ul class="takeaways">
          <li><b>Measure before adding engines:</b> check RAM fit, NVMe write IOPS, and access patterns before paying polyglot complexity.</li>
          <li><b>One boring PostgreSQL 17.12 fits most SaaS apps:</b> relational ACID, <code>JSONB</code>/<code>GIN</code>, full-text search, PgBouncer, standby failover, and PITR.</li>
          <li><b>SQLite 3.51.0 skips TCP on single nodes.</b> Fix its defaults first: <code>PRAGMA journal_mode = WAL</code>, <code>PRAGMA synchronous = 1</code>, <code>PRAGMA foreign_keys = ON</code>, and <code>PRAGMA busy_timeout = 5000</code>.</li>
          <li><b>Respect SQLite’s limits:</b> one writer lock at a time, local storage only (never WAL over NFS), and no multi-container sharing.</li>
          <li><b>Earn every layer of complexity.</b> Climb from SQLite → one Postgres → replicas and OLAP → sharding (Vitess, Neki) or distributed SQL only when metrics force it.</li>
        </ul>`,
      ],
      callout: {
        kind: 'insight',
        text: 'This course began in <b>Why Databases Exist</b> with flat files on one disk. Choose the simplest database that survives your real workload.',
      },
      metrics: {
        dbs: { v: 1, tone: 'good' },
        p99Ms: { v: 4, tone: 'good' },
        modes: { v: 3, tone: 'good' },
        costUsd: { v: 350, tone: 'good' },
      },
      scene: comparisonScene,
    },
  ],
};
