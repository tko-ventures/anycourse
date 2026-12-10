import { box, log, zone, panel, link, tag, mark, scene } from '../../../engine/kit.js';

// Shared Meridian Pay cast (icons & tones fixed per notes/databases/plan.md).
const checkout = (o = {}) =>
  box(o.x ?? 78, o.y ?? 56, 'Checkout', {
    icon: 'card',
    tone: 'orange',
    w: o.w ?? 152,
    sub: 'live payments',
    ...o,
  });

const workers = (o = {}) =>
  box(o.x ?? 78, o.y ?? 162, '2,000 Workers', {
    icon: 'service',
    tone: 'blue',
    w: o.w ?? 152,
    sub: 'serverless burst',
    ...o,
  });

const fraud = (o = {}) =>
  box(o.x ?? 78, o.y ?? 272, 'Fraud Scoring', {
    icon: 'shield',
    tone: 'amber',
    w: o.w ?? 152,
    sub: 'risk & vectors',
    ...o,
  });

const bi = (o = {}) =>
  box(o.x ?? 78, o.y ?? 418, 'Reporting BI', {
    icon: 'chart',
    tone: 'violet',
    w: o.w ?? 152,
    sub: 'dashboards',
    ...o,
  });

const pgbouncer = (o = {}) =>
  box(o.x ?? 266, o.y ?? 90, 'PgBouncer', {
    icon: 'controller',
    tone: 'blue',
    w: o.w ?? 136,
    sub: 'txn · pool 20',
    ...o,
  });

const pg = (o = {}) =>
  box(o.x ?? 464, o.y ?? 82, 'PostgreSQL 17.12', {
    icon: 'db',
    tone: 'violet',
    w: o.w ?? 172,
    sub: 'OLTP primary',
    ...o,
  });

const buffers = (o = {}) =>
  box(o.x ?? 378, o.y ?? 322, 'shared_buffers', {
    icon: 'layers',
    tone: 'teal',
    w: o.w ?? 200,
    sub: '128 MiB default',
    ...o,
  });

const parts = (o = {}) =>
  box(o.x ?? 464, o.y ?? 232, 'Monthly Partitions', {
    icon: 'table',
    tone: 'teal',
    w: o.w ?? 186,
    sub: 'pruning + detach',
    ...o,
  });

const vecReplica = (o = {}) =>
  box(464, 224, 'Vector Replica', {
    icon: 'db',
    tone: 'violet',
    w: 172,
    sub: 'pgvector HNSW · RAM',
    ...o,
  });

const cdcLog = (o = {}) =>
  log(o.x ?? 696, o.y ?? 152, o.label ?? 'CDC topic', {
    labelAt: 'top',
    slots: 5,
    to: 5,
    keys: 'ABACD',
    offsets: false,
    tone: 'orange',
    ...o,
  });

const secOps = (o = {}) =>
  box(696, 46, 'Security & Alerts', {
    icon: 'bell',
    tone: 'pink',
    w: 196,
    sub: 'RLS + KMS + signals',
    ...o,
  });

const lakeZone = (o = {}) =>
  zone(696, 348, 206, 250, 'Lakehouse', {
    tone: 'blue',
    sub: 'Parquet · sorted',
    ...o,
  });

const parquet = (o = {}) =>
  box(696, 290, 'Sorted Parquet', {
    icon: 'layers',
    tone: 'teal',
    w: 186,
    sub: 'zone maps · dict/RLE',
    ...o,
  });

const olap = (o = {}) =>
  box(696, 412, 'Vectorized OLAP', {
    icon: 'db',
    tone: 'violet',
    w: 186,
    sub: '320 MiB pruned scan',
    ...o,
  });

// Common links for the synthesized Steps 7-11 platform.
const platformLinks = (overrides = {}) => ({
  c2pool: link('checkout', 'pgbouncer', {
    label: 'SQL',
    fromSide: 'r',
    toSide: 'l',
    toShift: -10,
    mid: 0.45,
    labelAt: 0.22,
    ...overrides.c2pool,
  }),
  w2pool: link('workers', 'pgbouncer', {
    label: '2k',
    fromSide: 'r',
    toSide: 'l',
    toShift: 10,
    mid: 0.55,
    labelAt: 0.22,
    ...overrides.w2pool,
  }),
  pool2pg: link('pgbouncer', 'pg', {
    label: 'pool',
    fromSide: 'r',
    toSide: 'l',
    mid: 0.5,
    ...overrides.pool2pg,
  }),
  pg2vec: link('pg', 'vecReplica', {
    label: 'WAL repl',
    fromSide: 'b',
    toSide: 't',
    tone: 'teal',
    ...overrides.pg2vec,
  }),
  f2vec: link('fraud', 'vecReplica', {
    label: 'HNSW',
    fromSide: 'r',
    toSide: 'l',
    mid: 0.5,
    tone: 'amber',
    ...overrides.f2vec,
  }),
  pg2cdc: link('pg', 'cdcLog', {
    label: 'CDC',
    fromSide: 'r',
    toSide: 'l',
    fromShift: 12,
    mid: 0.45,
    labelAt: 0.56,
    tone: 'orange',
    ...overrides.pg2cdc,
  }),
  cdc2pq: link('cdcLog', 'parquet', {
    label: '5 s batch',
    fromSide: 'b',
    toSide: 't',
    tone: 'orange',
    ...overrides.cdc2pq,
  }),
  pq2olap: link('parquet', 'olap', {
    label: '320 MiB',
    fromSide: 'b',
    toSide: 't',
    tone: 'teal',
    ...overrides.pq2olap,
  }),
  bi2olap: link('bi', 'olap', {
    label: 'BI SQL',
    fromSide: 'r',
    toSide: 'l',
    mid: 0.5,
    labelAt: 0.25,
    tone: 'violet',
    ...overrides.bi2olap,
  }),
  ...(overrides.extra ?? {}),
});

const fullPlatformScene = scene(
  {
    checkout: checkout({ y: 46, sub: '5 ms OLTP p99' }),
    workers: workers({ y: 138, sub: 'via PgBouncer' }),
    fraud: fraud({ y: 224, sub: 'HNSW isolated' }),
    bi: bi({ y: 416, sub: '5 s dashboards' }),
    pgbouncer: pgbouncer({ x: 266, y: 90, w: 140, sub: 'txn · SET LOCAL' }),
    pg: pg({
      x: 464,
      y: 82,
      w: 172,
      load: 0.26,
      sub: 'partitioned · 5 ms',
      tags: [tag('slot capped', 'green')],
    }),
    vecReplica: vecReplica({
      sub: 'HNSW · maint_mem ↑',
      tags: [tag('OLTP RAM safe', 'green')],
    }),
    secOps: secOps({
      tags: [tag('golden signals ok', 'green')],
    }),
    cdcLog: cdcLog({ x: 696, y: 152, sub: 'wal_level=logical' }),
    lakeZone: lakeZone({ sub: 'Parquet · tiered' }),
    parquet: parquet({
      label: 'Parquet + Cold',
      sub: 'compacted · 90d tier',
    }),
    olap: olap({
      sub: '320 MiB · zone maps',
      tags: [tag('5 s fresh · $12k', 'green')],
    }),
  },
  platformLinks({
    extra: {
      pg2sec: link('pg', 'secOps', {
        label: 'SLA',
        fromSide: 'r',
        toSide: 'l',
        fromShift: -14,
        toShift: -12,
        mid: 0.18,
        labelAt: 0.68,
        tone: 'pink',
      }),
      vec2sec: link('vecReplica', 'secOps', {
        label: 'lag',
        fromSide: 'r',
        toSide: 'l',
        toShift: 12,
        mid: 0.38,
        labelAt: 0.42,
        tone: 'pink',
      }),
    },
  }),
  [
    { path: ['c2pool', 'pool2pg'], kind: 'sql', keys: ['A', 'B'], bounce: true, back: 'ack', rate: 1.8 },
    { path: ['w2pool', 'pool2pg'], kind: 'sql', keys: ['C', 'D'], bounce: true, back: 'ack', rate: 1.4 },
    { path: ['f2vec'], kind: 'query', bounce: true, back: 'ack', rate: 1.3 },
    { path: ['pg2cdc', 'cdc2pq'], kind: 'record', keys: ['A', 'B', 'C'], rate: 1.2 },
    { path: ['bi2olap'], kind: 'query', bounce: true, back: 'ack', rate: 1.1 },
    { path: ['pg2sec'], kind: 'meta', rate: 0.6 },
  ],
);

export default {
  id: 'design-analytics-platform',
  title: 'Design a High-Scale Operational & Analytics Platform',
  summary: 'Combine pooled partitioned OLTP, bounded logical CDC, columnar OLAP, and isolated fraud vectors at scale.',
  minutes: 11,
  level: 'advanced',
  metrics: [
    { key: 'oltpMs', label: 'OLTP p99', unit: 'ms', better: 'lower' },
    { key: 'freshS', label: 'Freshness', unit: 's', better: 'lower' },
    { key: 'scanMb', label: 'OLAP scan', unit: 'MiB', better: 'lower' },
    { key: 'costK', label: 'Monthly cost', unit: '$k', better: 'lower' },
  ],
  legend: [
    ['sql', 'OLTP query / write'],
    ['query', 'analytics / vector scan'],
    ['record', 'CDC WAL event'],
    ['batch', 'Parquet micro-batch'],
    ['meta', 'telemetry / policy'],
    ['ack', 'result / hit'],
    ['fail', 'stall / saturation'],
  ],
  goals: [
    { text: 'Why a shared primary chokes under mixed workloads and connections', step: 1 },
    { text: 'How a pooler, timeouts, and table partitioning stabilize OLTP p99', step: 3 },
    { text: 'How logical change data capture streams WAL commits in seconds', step: 4 },
    { text: 'Why unbounded replication slots fill pg_wal during consumer stalls', step: 5 },
    { text: 'How columnar Parquet, zone maps, and vectors prune OLAP scans', step: 6 },
    { text: 'How HTAP micro-batches, compaction, and cold storage balance cost', step: 9 },
  ],
  quiz: [
    {
      q: 'Two thousand serverless workers hit Meridian Pay’s PostgreSQL 17.12 primary (<code>max_connections = 100</code>) while long queries scan a 4 TB table. Which combination stabilizes Checkout OLTP p99?',
      options: [
        'Raise max_connections to 2,500 and keep PgBouncer in default session pooling mode',
        'Put PgBouncer in transaction mode, set statement_timeout, and partition the table monthly',
        'Disable shared_buffers caching so serverless workers share one OS pipe directly',
        'Set maintenance_work_mem to 2 GiB so all 2,000 backend processes merge locks faster',
      ],
      answer: 1,
      why: 'PgBouncer <code>pool_mode = transaction</code> multiplexes 2,000 bursty workers onto <code>default_pool_size = 20</code> server backends. Pair that with <code>statement_timeout</code> to kill runaways and monthly range partitioning so only the active month’s indexes stay hot in RAM.',
    },
    {
      q: 'Meridian Pay sets <code>wal_level = logical</code> to stream committed changes in 5 s, but leaves <code>max_slot_wal_keep_size = -1</code>. What fails if the analytics consumer stalls for hours?',
      options: [
        'PostgreSQL drops Checkout commits once ten WAL files queue in pg_wal',
        'The logical slot switches to running nightly pg_dump snapshots automatically',
        'The inactive replication slot retains pg_wal segments until primary disk fills',
        'PgBouncer pauses transaction pooling until the lagging slot catches up',
      ],
      answer: 2,
      why: 'Because <code>max_slot_wal_keep_size</code> defaults to <code>-1</code> (unbounded), a stalled slot forces PostgreSQL to retain every new <code>pg_wal</code> segment. Setting a finite cap protects primary uptime by invalidating a lagging slot before disk hits 100%.',
    },
    {
      q: 'Reporting sums two columns of a 25-column, 40,000 MiB payment history for last week. Why does sorted Parquet cut scanned bytes to ~320 MiB without touching OLTP?',
      options: [
        'Column pruning skips 23 fields, codecs shrink blocks, and zone maps prune cold groups',
        'Parquet splits every row into 8 KiB B+Tree heap pages inside OLTP shared_buffers',
        'Vectorized execution rewrites SQL into point lookups over primary OLTP indexes',
        'Logical replication streams compressed column blocks straight from pg_stat_statements',
      ],
      answer: 0,
      why: 'Columnar storage reads only the two requested column blocks, compresses homogeneous values with dictionary and RLE encoding, and checks min/max zone maps to skip older row groups entirely inside an isolated analytical engine.',
    },
    {
      q: 'Fraud runs <code>pgvector</code> <code>HNSW</code> similarity queries, while Checkout uses PgBouncer <code>pool_mode = transaction</code> with row-level security. How should Meridian Pay deploy both safely?',
      options: [
        'Keep HNSW on primary and set tenant context with session-level SET at login',
        'Isolate HNSW onto a read replica and apply tenant RLS with SET LOCAL per transaction',
        'Disable row-level security on shared tables whenever transaction pooling is enabled',
        'Store vector indexes in Parquet files and run HNSW builds inside statement_timeout',
      ],
      answer: 1,
      why: 'Isolating <code>pgvector</code> onto a dedicated replica (with higher <code>maintenance_work_mem</code>) keeps large <code>HNSW</code> graph RAM from evicting Checkout ledger pages. Using <code>SET LOCAL</code> scopes tenant IDs to one transaction so pooled connections never leak across merchants.',
    },
    {
      q: 'Streaming 5 s micro-batches into Parquet keeps dashboards fresh, yet analytics queries slow down after weeks and storage bills stay high. What fixes both?',
      options: [
        'Lower statement_timeout to 10 ms on OLAP and disable min/max zone maps',
        'Replace micro-batches with hourly pg_dump exports straight onto primary NVMe',
        'Increase default_pool_size to 500 so analysts read small streaming files in parallel',
        'Compact tiny Parquet files in the background and tier cold months to object storage',
      ],
      answer: 3,
      why: 'Frequent 5 s flushes create thousands of tiny Parquet files with high open-file and metadata overhead. Background compaction merges small files into large sorted row groups, while tiering 90+ day data to cheap object storage cuts monthly spend.',
    },
  ],
  steps: [
    {
      short: 'Mixed load',
      chapter: 'problem',
      title: 'Shared primary chokes under mixed workloads and connections',
      body: [
        'Checkout, Fraud scoring, 2,000 serverless workers, and Reporting BI all hit one PostgreSQL 17.12 primary. Connection limits collide at <code>max_connections = 100</code> (with <code>superuser_reserved_connections = 3</code> reserved).',
        'Meanwhile, analytical scans sweep 40,000 MiB (illustrative) across an unpartitioned 4 TB heap. Cold reads evict hot pages from <code>shared_buffers</code> (<code>128 MiB</code> default, scaled up here).',
        'OLTP p99 spikes to 380 ms (illustrative) on an expensive $18k/month host (illustrative), while live queries stay 1 s fresh.',
      ],
      callout: {
        kind: 'warn',
        text: 'Sharing one primary between bursty serverless connections and wide analytical scans destroys both connection slots and buffer cache locality.',
      },
      metrics: {
        oltpMs: { v: 380, tone: 'bad' },
        freshS: 1,
        scanMb: { v: 40000, tone: 'bad' },
        costK: 18,
      },
      scene: scene(
        {
          checkout: checkout({ x: 86, y: 56, w: 160, sub: '380 ms p99!' }),
          workers: workers({ x: 86, y: 174, w: 160, sub: 'max_conns = 100' }),
          fraud: fraud({ x: 86, y: 294, w: 160, sub: 'buffer hits ↓' }),
          bi: bi({ x: 86, y: 418, w: 160, sub: '40,000 MiB scan' }),
          pgZone: zone(378, 240, 290, 424, 'OLTP Primary Zone', {
            tone: 'violet',
            sub: 'max_connections = 100',
          }),
          pg: pg({
            x: 378,
            y: 130,
            w: 204,
            state: 'hot',
            load: 0.96,
            sub: '3 reserved superuser',
            tags: [tag('conn storm!', 'red')],
          }),
          buffers: buffers({
            x: 378,
            y: 322,
            w: 204,
            state: 'hot',
            load: 0.95,
            sub: '128 MiB def · evicting',
            tags: [tag('cache thrashed', 'red')],
          }),
          heap: box(672, 120, '4 TB Single Heap', {
            icon: 'disk',
            tone: 'teal',
            w: 212,
            sub: 'all months unpartitioned',
          }),
          infoPanel: panel(
            672,
            326,
            'Contention on 1 primary',
            [
              '! 2,000 workers vs max 100',
              '! 3 reserved for superuser',
              '! BI scans 40,000 MiB heap',
              '! OLTP p99 spikes → 380 ms',
            ],
            { w: 220 },
          ),
        },
        {
          c2pg: link('checkout', 'pg', { label: '380 ms', fromSide: 'r', toSide: 'l', toShift: -14, mid: 0.25, labelAt: 0.24, tone: 'red' }),
          w2pg: link('workers', 'pg', { label: '2,000!', fromSide: 'r', toSide: 'l', toShift: -4, mid: 0.45, labelAt: 0.24, tone: 'red' }),
          f2pg: link('fraud', 'pg', { label: 'vectors', fromSide: 'r', toSide: 'l', toShift: 6, mid: 0.65, labelAt: 0.24, tone: 'amber' }),
          bi2pg: link('bi', 'pg', { label: 'SELECT', fromSide: 'r', toSide: 'l', toShift: 16, mid: 0.85, labelAt: 0.24, tone: 'red' }),
          pg2buf: link('pg', 'buffers', { label: 'evicts', fromSide: 'b', toSide: 't', heads: 'both', tone: 'red' }),
          buf2heap: link('buffers', 'heap', { label: '40,000 MiB', fromSide: 'r', toSide: 'l', mid: 0.62, labelAt: 0.72, tone: 'red' }),
        },
        [
          { path: ['c2pg'], kind: 'fail', keys: ['A'], rate: 1.5 },
          { path: ['w2pg'], kind: 'fail', rate: 2.2 },
          { path: ['bi2pg', 'pg2buf', 'buf2heap'], kind: 'query', bounce: true, back: 'fail', rate: 1.5 },
        ],
      ),
    },
    {
      short: 'Nightly dump',
      chapter: 'tradeoff',
      title: 'Nightly pg_dump protects daytime OLTP but leaves BI 86,400 s stale',
      body: [
        'To stop daytime buffer thrashing, Meridian Pay offloads Reporting BI onto an overnight <code>pg_dump</code> snapshot loaded into a row-oriented warehouse.',
        'Removing live analytics calms <code>shared_buffers</code>, dropping OLTP p99 from 380 ms to 42 ms (illustrative). However, 2,000 worker connections and huge indexes still slow Checkout.',
        'Worse, merchants and Fraud see 86,400 s (24-hour) stale data, scans still read 40,000 MiB, and batch ETL raises cost to $20k/month (illustrative).',
      ],
      callout: {
        kind: 'warn',
        text: 'Nightly batch dumps rescue daytime OLTP buffers only by breaking real-time Fraud scoring and merchant visibility for 24 hours.',
      },
      changes: [
        '− Contention on 1 primary',
        '+ Batch Warehouse',
        '+ Midnight pg_dump tradeoff',
        '~ Reporting BI reads midnight dump instead of primary',
        '~ OLTP p99 380 → 42 ms',
        '~ Freshness 1 → 86,400 s',
        '~ Monthly cost 18 → $20k',
      ],
      metrics: {
        oltpMs: { v: 42, tone: 'warn' },
        freshS: { v: 86400, tone: 'bad' },
        scanMb: { v: 40000, tone: 'bad' },
        costK: 20,
      },
      scene: scene(
        {
          checkout: checkout({ x: 86, y: 56, w: 160, sub: '42 ms p99 (noisy)' }),
          workers: workers({ x: 86, y: 174, w: 160, sub: 'hits max 100' }),
          fraud: fraud({ x: 86, y: 294, w: 160, sub: 'day-old signals!' }),
          bi: bi({ x: 86, y: 418, w: 160, sub: 'midnight dump' }),
          pgZone: zone(378, 204, 290, 344, 'OLTP Primary Zone', {
            tone: 'violet',
            sub: 'max_connections = 100',
          }),
          pg: pg({
            x: 378,
            y: 114,
            w: 204,
            load: 0.72,
            sub: '2,000 workers collide',
            tags: [tag('max_conns risk', 'amber')],
          }),
          buffers: buffers({
            x: 378,
            y: 290,
            w: 204,
            load: 0.54,
            sub: 'calmer daytime cache',
          }),
          heap: box(672, 82, '4 TB Single Heap', {
            icon: 'disk',
            tone: 'teal',
            w: 212,
            sub: 'unpartitioned B+Trees',
          }),
          warehouse: box(672, 244, 'Batch Warehouse', {
            icon: 'db',
            tone: 'violet',
            w: 212,
            sub: '00:00 pg_dump copy',
            tags: [tag('86,400 s stale!', 'red')],
          }),
          infoPanel: panel(
            672,
            406,
            'Midnight pg_dump tradeoff',
            [
              '+ OLTP p99: 380 → 42 ms',
              '! 2,000 workers still collide',
              '! Freshness: 1 → 86,400 s',
              '! OLAP scans 40,000 MiB rows',
            ],
            { w: 220 },
          ),
        },
        {
          c2pg: link('checkout', 'pg', { label: '42 ms', fromSide: 'r', toSide: 'l', toShift: -12, mid: 0.35, labelAt: 0.28 }),
          w2pg: link('workers', 'pg', { label: '2,000!', fromSide: 'r', toSide: 'l', toShift: 0, mid: 0.55, labelAt: 0.28, tone: 'amber' }),
          f2pg: link('fraud', 'pg', { label: 'lookup', fromSide: 'r', toSide: 'l', toShift: 12, mid: 0.75, labelAt: 0.28 }),
          pg2buf: link('pg', 'buffers', { label: '96% hit', fromSide: 'b', toSide: 't', heads: 'both', tone: 'teal' }),
          buf2heap: link('buffers', 'heap', { label: 'OLTP I/O', fromSide: 'r', toSide: 'l', mid: 0.62, labelAt: 0.72, tone: 'teal' }),
          heap2wh: link('heap', 'warehouse', { label: '00:00 pg_dump', fromSide: 'b', toSide: 't', style: 'dashed', tone: 'amber' }),
          bi2wh: link('bi', 'warehouse', { label: 'stale BI', fromSide: 'r', toSide: 'l', toShift: 10, mid: 0.9, labelAt: 0.35, tone: 'violet' }),
        },
        [
          { path: ['c2pg'], kind: 'sql', keys: ['A', 'B'], bounce: true, back: 'ack', rate: 1.5 },
          { path: ['w2pg'], kind: 'fail', rate: 1.3 },
          { path: ['heap2wh'], kind: 'batch', rate: 0.4 },
          { path: ['bi2wh'], kind: 'query', bounce: true, back: 'ack', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Front door',
      chapter: 'solution',
      title: 'Pooler, timeouts, and table partitioning stabilize OLTP p99',
      body: [
        'First stabilize the OLTP front door. Put PgBouncer in front with <code>pool_mode = transaction</code> (overriding the <code>session</code> default) and <code>default_pool_size = 20</code> so 2,000 workers share 20 backend processes cleanly.',
        'Set <code>statement_timeout</code> (overriding the <code>0</code> ms disabled default) to cancel runaway queries, and add composite and covering indexes for hot lookups.',
        'Migrate the 4 TB table to monthly range table partitioning. Partition pruning keeps only the hot month’s indexes in RAM, and instant partition detach drops old months. OLTP p99 falls to 6 ms at $17k/month (illustrative).',
      ],
      callout: {
        kind: 'tip',
        text: 'Pool connections, cap query runtimes, and shrink active B+Trees to the current month before adding replicas or analytical pipelines.',
      },
      changes: [
        '− shared_buffers',
        '− 4 TB Single Heap',
        '− Midnight pg_dump tradeoff',
        '+ PgBouncer',
        '+ Monthly Partitions',
        '+ OLTP front door guards',
        '~ OLTP p99 42 → 6 ms',
        '~ Monthly cost 20 → $17k',
      ],
      metrics: {
        oltpMs: { v: 6, tone: 'good' },
        freshS: { v: 86400, tone: 'bad' },
        scanMb: { v: 40000, tone: 'bad' },
        costK: 17,
      },
      scene: scene(
        {
          checkout: checkout({ x: 80, y: 56, w: 152, sub: '6 ms p99' }),
          workers: workers({ x: 80, y: 174, w: 152, sub: 'pooled · 20 conns' }),
          fraud: fraud({ x: 80, y: 294, w: 152, sub: 'covered index' }),
          bi: bi({ x: 80, y: 422, w: 152, sub: '86,400 s stale' }),
          pgbouncer: pgbouncer({
            x: 262,
            y: 128,
            w: 132,
            tags: [tag('2,000 → 20', 'green')],
          }),
          pgZone: zone(468, 198, 212, 336, 'Primary OLTP', {
            tone: 'violet',
            sub: 'timeout = 2 s',
          }),
          pg: pg({
            x: 468,
            y: 108,
            w: 186,
            load: 0.28,
            sub: 'composite + covering',
            tags: [tag('6 ms p99', 'green')],
          }),
          parts: parts({
            x: 468,
            y: 268,
            w: 186,
            tags: [tag('hot month RAM', 'green')],
          }),
          oltpPanel: panel(
            690,
            134,
            'OLTP front door guards',
            [
              '+ pool_mode = transaction',
              '+ default_pool_size = 20',
              '+ statement_timeout caps SQL',
              '+ partition pruning + detach',
            ],
            { w: 210 },
          ),
          warehouse: box(688, 398, 'Batch Warehouse', {
            icon: 'db',
            tone: 'violet',
            w: 204,
            sub: '00:00 pg_dump copy',
            tags: [tag('86,400 s stale!', 'red')],
          }),
        },
        {
          c2pool: link('checkout', 'pgbouncer', { label: '6 ms', fromSide: 'r', toSide: 'l', toShift: -14, mid: 0.45, labelAt: 0.46, tone: 'green' }),
          w2pool: link('workers', 'pgbouncer', { label: '2k', fromSide: 'r', toSide: 'l', toShift: 0, mid: 0.58, labelAt: 0.48 }),
          f2pool: link('fraud', 'pgbouncer', { label: 'SQL', fromSide: 'r', toSide: 'l', toShift: 14, mid: 0.74, labelAt: 0.26 }),
          pool2pg: link('pgbouncer', 'pg', { label: 'pool', fromSide: 'r', toSide: 'l', mid: 0.5, tone: 'green' }),
          pg2parts: link('pg', 'parts', { label: 'prunes', fromSide: 'b', toSide: 't', heads: 'both', tone: 'teal' }),
          parts2wh: link('parts', 'warehouse', { label: '00:00 dump', fromSide: 'r', toSide: 'l', mid: 0.45, labelAt: 0.56, style: 'dashed', tone: 'amber' }),
          bi2wh: link('bi', 'warehouse', { label: 'stale BI', fromSide: 'r', toSide: 'l', toShift: 12, mid: 0.5, labelAt: 0.44, tone: 'violet' }),
        },
        [
          { path: ['c2pool', 'pool2pg'], kind: 'sql', keys: ['A', 'B'], bounce: true, back: 'ack', rate: 1.8 },
          { path: ['w2pool', 'pool2pg'], kind: 'sql', keys: ['C'], bounce: true, back: 'ack', rate: 1.2 },
          { path: ['parts2wh'], kind: 'batch', rate: 0.35 },
          { path: ['bi2wh'], kind: 'query', bounce: true, back: 'ack', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Logical CDC',
      chapter: 'solution',
      title: 'Logical CDC streams WAL commits in 5 s without OLTP scans',
      body: [
        'Nightly dumps must go. With <span class="term">change data capture</span> (CDC), a slot streams committed row changes continuously from the write-ahead log without querying OLTP.',
        'Set <code>wal_level = logical</code> (overriding PostgreSQL 17.12’s <code>replica</code> default) and open a logical replication slot within <code>max_replication_slots = 10</code>.',
        'Events flow into an ingestion topic as commits happen, cutting freshness from 86,400 s to 5 s at $19k/month (illustrative). Zero analytical <code>SELECT</code> queries touch OLTP.',
      ],
      callout: {
        kind: 'insight',
        text: 'Reading committed records from <code>pg_wal</code> decouples analytical ingestion from OLTP queries so Checkout keeps its 6 ms p99.',
      },
      changes: [
        '− OLTP front door guards',
        '+ CDC topic',
        '+ Continuous CDC stream',
        '~ Batch Warehouse becomes live Analytics Store',
        '~ Freshness 86,400 → 5 s',
        '~ Monthly cost 17 → $19k',
      ],
      metrics: {
        oltpMs: { v: 6, tone: 'good' },
        freshS: { v: 5, tone: 'good' },
        scanMb: { v: 40000, tone: 'bad' },
        costK: 19,
      },
      scene: scene(
        {
          checkout: checkout({ x: 80, y: 56, w: 152, sub: '6 ms p99' }),
          workers: workers({ x: 80, y: 174, w: 152, sub: 'pooled · 20 slots' }),
          fraud: fraud({ x: 80, y: 294, w: 152, sub: 'fresh risk feeds' }),
          bi: bi({ x: 80, y: 428, w: 152, sub: '5 s dashboards' }),
          pgbouncer: pgbouncer({ x: 262, y: 122, w: 132 }),
          pgZone: zone(468, 124, 212, 196, 'Primary OLTP', {
            tone: 'violet',
            sub: 'wal: logical',
          }),
          pg: pg({
            x: 468,
            y: 84,
            w: 186,
            load: 0.3,
            sub: 'logical slot active',
          }),
          parts: parts({
            x: 468,
            y: 178,
            w: 186,
            sub: 'commits → pg_wal',
          }),
          cdcLog: cdcLog({
            x: 458,
            y: 342,
            label: 'CDC topic',
            marks: [mark(5, '5 s lag', 'green', 'top')],
          }),
          cdcPanel: panel(
            689,
            134,
            'Continuous CDC stream',
            [
              '# default wal_level = replica',
              '> set wal_level = logical',
              '+ max_replication_slots = 10',
              '+ zero BI SELECTs on OLTP',
            ],
            { w: 216 },
          ),
          warehouse: box(694, 412, 'Analytics Store', {
            icon: 'db',
            tone: 'violet',
            w: 196,
            sub: 'ingests CDC stream',
            tags: [tag('5 s fresh', 'green')],
          }),
        },
        {
          c2pool: link('checkout', 'pgbouncer', { label: '6 ms', fromSide: 'r', toSide: 'l', toShift: -12, mid: 0.45, labelAt: 0.46, tone: 'green' }),
          w2pool: link('workers', 'pgbouncer', { label: '2k', fromSide: 'r', toSide: 'l', toShift: 0, mid: 0.58, labelAt: 0.48 }),
          f2pool: link('fraud', 'pgbouncer', { label: 'SQL', fromSide: 'r', toSide: 'l', toShift: 12, mid: 0.74, labelAt: 0.26 }),
          pool2pg: link('pgbouncer', 'pg', { label: 'pool', fromSide: 'r', toSide: 'l', mid: 0.5, tone: 'green' }),
          pg2parts: link('pg', 'parts', { label: 'writes', fromSide: 'b', toSide: 't', tone: 'teal' }),
          parts2cdc: link('parts', 'cdcLog', { label: 'pg_wal', toCell: 3, mid: 0.45, labelAt: 0.4, tone: 'orange' }),
          cdc2wh: link('cdcLog', 'warehouse', { label: '5 s', fromSide: 'r', toSide: 'l', toShift: -10, mid: 0.5, labelAt: 0.5, tone: 'orange' }),
          bi2wh: link('bi', 'warehouse', { label: 'BI SQL', fromSide: 'r', toSide: 'l', toShift: 12, mid: 0.5, labelAt: 0.42, tone: 'violet' }),
        },
        [
          { path: ['c2pool', 'pool2pg'], kind: 'sql', keys: ['A', 'B'], bounce: true, back: 'ack', rate: 1.7 },
          { path: ['parts2cdc', 'cdc2wh'], kind: 'record', keys: ['A', 'B', 'C'], rate: 1.4 },
          { path: ['bi2wh'], kind: 'query', bounce: true, back: 'ack', rate: 1.0 },
        ],
      ),
    },
    {
      short: 'WAL guard',
      chapter: 'problem',
      title: 'Unbounded replication slots fill pg_wal during consumer stalls',
      body: [
        'Three weeks later, the CDC consumer crashes overnight. Because <code>max_slot_wal_keep_size</code> defaults to <code>-1</code> (unbounded), the inactive slot retains every new WAL file inside <code>pg_wal</code>.',
        'Without a ceiling, <code>pg_wal</code> fills primary NVMe and halts Checkout writes.',
        'Monitor <code>pg_replication_slots</code> lag and set a finite <code>max_slot_wal_keep_size</code> (such as <code>20480 MiB</code>, illustrative). If freshness slips to 900 s (illustrative), the cap drops the stalled slot before OLTP disk hits 100%.',
      ],
      callout: {
        kind: 'warn',
        text: 'A capped slot trades automated snapshot resync on multi-hour outages for guaranteed OLTP primary disk safety.',
      },
      changes: [
        '− Continuous CDC stream',
        '+ Guard pg_wal from stalls',
        '~ Analytics Store consumer paused',
        '~ CDC topic warns of WAL retention buildup',
        '~ Freshness 5 → 900 s',
      ],
      metrics: {
        oltpMs: 6,
        freshS: { v: 900, tone: 'bad' },
        scanMb: { v: 40000, tone: 'bad' },
        costK: 19,
      },
      scene: scene(
        {
          checkout: checkout({ x: 80, y: 56, w: 152, sub: '6 ms · disk safe' }),
          workers: workers({ x: 80, y: 174, w: 152, sub: 'pooled · 20 slots' }),
          fraud: fraud({ x: 80, y: 294, w: 152, sub: '900 s lag' }),
          bi: bi({ x: 80, y: 428, w: 152, sub: 'stalled BI!' }),
          pgbouncer: pgbouncer({ x: 262, y: 122, w: 132 }),
          pgZone: zone(464, 124, 218, 196, 'Primary OLTP', {
            tone: 'amber',
            sub: 'pg_wal pressure',
          }),
          pg: pg({
            x: 464,
            y: 84,
            w: 186,
            state: 'hot',
            load: 0.78,
            sub: 'slot retains pg_wal!',
          }),
          parts: parts({
            x: 464,
            y: 178,
            w: 186,
            sub: 'commits pile up',
          }),
          cdcLog: cdcLog({
            x: 458,
            y: 342,
            label: 'CDC stall',
            cells: { '3-4': 'open' },
            marks: [mark(2, 'stalled', 'red', 'bottom')],
          }),
          walPanel: panel(
            689,
            134,
            'Guard pg_wal from stalls',
            [
              '! max_slot_wal_keep_size = -1',
              '! unbounded slot fills pg_wal',
              '+ watch pg_replication_slots',
              '+ cap size before 100% disk',
            ],
            { w: 216 },
          ),
          warehouse: box(694, 412, 'Analytics Store', {
            icon: 'db',
            tone: 'red',
            state: 'down',
            w: 196,
            sub: 'CDC consumer crashed',
            tags: [tag('900 s lag!', 'red')],
          }),
        },
        {
          c2pool: link('checkout', 'pgbouncer', { label: '6 ms', fromSide: 'r', toSide: 'l', toShift: -12, mid: 0.45, labelAt: 0.46, tone: 'green' }),
          w2pool: link('workers', 'pgbouncer', { label: '2k', fromSide: 'r', toSide: 'l', toShift: 0, mid: 0.58, labelAt: 0.48 }),
          f2pool: link('fraud', 'pgbouncer', { label: 'SQL', fromSide: 'r', toSide: 'l', toShift: 12, mid: 0.74, labelAt: 0.26 }),
          pool2pg: link('pgbouncer', 'pg', { label: 'pool', fromSide: 'r', toSide: 'l', mid: 0.5, tone: 'green' }),
          pg2parts: link('pg', 'parts', { label: 'writes', fromSide: 'b', toSide: 't', tone: 'teal' }),
          parts2cdc: link('parts', 'cdcLog', { label: 'WAL ↑', toCell: 3, mid: 0.45, labelAt: 0.4, tone: 'red' }),
          cdc2wh: link('cdcLog', 'warehouse', { label: 'stall', fromSide: 'r', toSide: 'l', toShift: -10, mid: 0.5, labelAt: 0.5, style: 'fail', tone: 'red' }),
          bi2wh: link('bi', 'warehouse', { label: 'stale!', fromSide: 'r', toSide: 'l', toShift: 12, mid: 0.5, labelAt: 0.42, style: 'dashed', tone: 'amber' }),
        },
        [
          { path: ['c2pool', 'pool2pg'], kind: 'sql', keys: ['A', 'B'], bounce: true, back: 'ack', rate: 1.7 },
          { path: ['parts2cdc'], kind: 'record', keys: ['D', 'E'], rate: 1.4 },
          { path: ['cdc2wh'], kind: 'fail', rate: 1.0 },
        ],
      ),
    },
    {
      short: 'Columnar OLAP',
      chapter: 'solution',
      title: 'Columnar Parquet, zone maps, and vectors prune OLAP scans',
      body: [
        'With the CDC consumer recovered and <code>max_slot_wal_keep_size</code> capped, streams now land in partitioned, sorted columnar Parquet row groups instead of a row-oriented warehouse.',
        'Column pruning reads only queried fields, dictionary and RLE encoding compress homogeneous blocks, and min/max zone maps skip cold row groups completely.',
        'Vectorized execution scans batches in CPU cache, cutting analytical scan volume from 40,000 MiB to 320 MiB at 5 s freshness and $17k/month (illustrative).',
      ],
      callout: {
        kind: 'tip',
        text: 'Sorting Parquet row groups by merchant and timestamp makes zone maps prune older time windows in microseconds.',
      },
      changes: [
        '− Primary OLTP',
        '− Monthly Partitions',
        '− Guard pg_wal from stalls',
        '− Analytics Store',
        '+ Lakehouse',
        '+ 40,000 → 320 MiB scan',
        '~ Freshness 900 → 5 s',
        '~ OLAP scan 40,000 → 320 MiB',
        '~ Monthly cost 19 → $17k',
      ],
      metrics: {
        oltpMs: { v: 6, tone: 'good' },
        freshS: { v: 5, tone: 'good' },
        scanMb: { v: 320, tone: 'good' },
        costK: 17,
      },
      scene: scene(
        {
          checkout: checkout({ y: 46, sub: '6 ms OLTP p99' }),
          workers: workers({ y: 138, sub: 'via PgBouncer' }),
          fraud: fraud({ y: 224, sub: 'ready for vectors' }),
          bi: bi({ y: 416, sub: '5 s vector SQL' }),
          pgbouncer: pgbouncer({ x: 266, y: 90, w: 136 }),
          pg: pg({
            x: 464,
            y: 82,
            w: 172,
            load: 0.28,
            sub: 'part + capped slot',
            tags: [tag('6 ms p99', 'green')],
          }),
          cdcLog: cdcLog({ x: 696, y: 148, sub: 'wal_level=logical' }),
          lakeZone: lakeZone(),
          parquet: parquet(),
          olap: olap({
            tags: [tag('320 MiB scan', 'green')],
          }),
          olapPanel: panel(
            464,
            304,
            '40,000 → 320 MiB scan',
            [
              '+ skips 23 unused cols',
              '+ zone maps prune blocks',
              '+ dict/RLE + vector CPU',
            ],
            { w: 196 },
          ),
        },
        {
          c2pool: link('checkout', 'pgbouncer', { label: 'SQL', fromSide: 'r', toSide: 'l', toShift: -10, mid: 0.45, labelAt: 0.22, tone: 'green' }),
          w2pool: link('workers', 'pgbouncer', { label: '2k', fromSide: 'r', toSide: 'l', toShift: 10, mid: 0.55, labelAt: 0.22 }),
          f2pool: link('fraud', 'pgbouncer', { label: 'SQL', fromSide: 'r', toSide: 'l', toShift: 16, mid: 0.72, labelAt: 0.28 }),
          pool2pg: link('pgbouncer', 'pg', { label: 'pool', fromSide: 'r', toSide: 'l', mid: 0.5, tone: 'green' }),
          pg2cdc: link('pg', 'cdcLog', { label: 'CDC', fromSide: 'r', toSide: 'l', mid: 0.45, labelAt: 0.56, tone: 'orange' }),
          cdc2pq: link('cdcLog', 'parquet', { label: '5 s batch', fromSide: 'b', toSide: 't', tone: 'orange' }),
          pq2olap: link('parquet', 'olap', { label: '320 MiB', fromSide: 'b', toSide: 't', tone: 'teal' }),
          bi2olap: link('bi', 'olap', { label: 'BI SQL', fromSide: 'r', toSide: 'l', mid: 0.5, labelAt: 0.25, tone: 'violet' }),
        },
        [
          { path: ['c2pool', 'pool2pg'], kind: 'sql', keys: ['A', 'B'], bounce: true, back: 'ack', rate: 1.8 },
          { path: ['pg2cdc', 'cdc2pq'], kind: 'record', keys: ['A', 'B', 'C'], rate: 1.3 },
          { path: ['bi2olap'], kind: 'query', bounce: true, back: 'ack', rate: 1.2 },
        ],
      ),
    },
    {
      short: 'Vector RAM',
      chapter: 'solution',
      title: 'Isolate pgvector HNSW similarity search onto a read replica',
      body: [
        'Fraud still runs real-time <code>pgvector</code> <code>HNSW</code> similarity lookups over embeddings. Leaving large vector graphs inside primary <code>shared_buffers</code> evicts hot Checkout ledger pages.',
        'Meridian Pay streams physical WAL to a dedicated read replica for Fraud. On that host, raising <code>maintenance_work_mem</code> (from PostgreSQL 17.12’s <code>64 MiB</code> default) speeds <code>HNSW</code> graph builds.',
        'Checkout p99 improves to 5 ms (illustrative) with hot ledger pages pinned in primary RAM, while adding the replica brings monthly spend to $20k (illustrative).',
      ],
      callout: {
        kind: 'insight',
        text: 'Moving vector graph memory onto a physical replica protects OLTP cache locality while reusing PostgreSQL backup and failover tooling.',
      },
      changes: [
        '− 40,000 → 320 MiB scan',
        '+ Vector Replica',
        '+ Isolate HNSW vector RAM',
        '~ Fraud Scoring routes HNSW queries to Vector Replica',
        '~ OLTP p99 6 → 5 ms',
        '~ Monthly cost 17 → $20k',
      ],
      metrics: {
        oltpMs: { v: 5, tone: 'good' },
        freshS: { v: 5, tone: 'good' },
        scanMb: { v: 320, tone: 'good' },
        costK: 20,
      },
      scene: scene(
        {
          checkout: checkout({ y: 46, sub: '5 ms OLTP p99' }),
          workers: workers({ y: 138, sub: 'via PgBouncer' }),
          fraud: fraud({ y: 224, sub: 'HNSW isolated' }),
          bi: bi({ y: 416, sub: '5 s vector SQL' }),
          pgbouncer: pgbouncer({ x: 266, y: 90, w: 136 }),
          pg: pg({
            x: 464,
            y: 82,
            w: 172,
            load: 0.25,
            sub: 'ledger buffers safe',
            tags: [tag('5 ms p99', 'green')],
          }),
          vecReplica: vecReplica({
            tags: [tag('isolated RAM', 'green')],
          }),
          vecPanel: panel(
            464,
            336,
            'Isolate HNSW vector RAM',
            [
              '# maint_work_mem 64 MiB def',
              '+ raise on vector replica',
              '+ primary keeps ledger RAM',
            ],
            { w: 204 },
          ),
          cdcLog: cdcLog({ x: 696, y: 148, sub: 'wal_level=logical' }),
          lakeZone: lakeZone(),
          parquet: parquet(),
          olap: olap({
            tags: [tag('320 MiB scan', 'green')],
          }),
        },
        platformLinks(),
        [
          { path: ['c2pool', 'pool2pg'], kind: 'sql', keys: ['A', 'B'], bounce: true, back: 'ack', rate: 1.8 },
          { path: ['f2vec'], kind: 'query', bounce: true, back: 'ack', rate: 1.4 },
          { path: ['pg2cdc', 'cdc2pq'], kind: 'record', keys: ['A', 'B', 'C'], rate: 1.2 },
          { path: ['bi2olap'], kind: 'query', bounce: true, back: 'ack', rate: 1.1 },
        ],
      ),
    },
    {
      short: 'RLS & alerts',
      chapter: 'technique',
      title: 'Enforce SET LOCAL row security, encryption, and golden signals',
      body: [
        'Under PgBouncer <code>pool_mode = transaction</code>, session variables persist across clients. Always apply <code>row-level security</code> tenant IDs with <code>SET LOCAL</code> inside each transaction so context resets automatically on commit.',
        'Wrap merchant PII with envelope encryption using KMS keys outside both PostgreSQL and Parquet dumps so analytical exports stay masked.',
        'Alert end to end on golden signals: <code>pg_stat_statements</code> total time, PostgreSQL 17’s <code>pg_stat_checkpointer</code>, <code>pg_replication_slots</code> lag, and OLTP/OLAP SLAs.',
      ],
      callout: {
        kind: 'warn',
        text: 'Never issue plain <code>SET</code> for tenant identity behind transaction pooling: the next merchant to borrow that backend inherits the prior tenant ID.',
      },
      changes: [
        '− Isolate HNSW vector RAM',
        '+ Security & Alerts',
        '+ RLS, KMS & golden signals',
      ],
      metrics: {
        oltpMs: { v: 5, tone: 'good' },
        freshS: { v: 5, tone: 'good' },
        scanMb: { v: 320, tone: 'good' },
        costK: 20,
      },
      scene: scene(
        {
          checkout: checkout({ y: 46, sub: '5 ms · RLS scoped' }),
          workers: workers({ y: 138, sub: 'via PgBouncer' }),
          fraud: fraud({ y: 224, sub: 'HNSW isolated' }),
          bi: bi({ y: 416, sub: 'masked PII' }),
          pgbouncer: pgbouncer({ x: 266, y: 90, w: 140, sub: 'txn · SET LOCAL' }),
          pg: pg({
            x: 464,
            y: 82,
            w: 172,
            load: 0.25,
            sub: 'RLS + envelope PII',
            tags: [tag('5 ms p99', 'green')],
          }),
          vecReplica: vecReplica({
            tags: [tag('isolated RAM', 'green')],
          }),
          secOps: secOps({
            tags: [tag('SLAs green', 'green')],
          }),
          secPanel: panel(
            464,
            340,
            'RLS, KMS & golden signals',
            [
              '+ SET LOCAL resets per txn',
              '+ KMS envelope masks PII',
              '+ pg_stat_statements + ckpt',
              '+ alert pg_replication_slots',
            ],
            { w: 206 },
          ),
          cdcLog: cdcLog({ x: 696, y: 152, sub: 'wal_level=logical' }),
          lakeZone: lakeZone(),
          parquet: parquet(),
          olap: olap({
            tags: [tag('320 MiB scan', 'green')],
          }),
        },
        platformLinks({
          extra: {
            pg2sec: link('pg', 'secOps', {
              label: 'SLA',
              fromSide: 'r',
              toSide: 'l',
              fromShift: -14,
              toShift: -12,
              mid: 0.18,
              labelAt: 0.68,
              tone: 'pink',
            }),
            vec2sec: link('vecReplica', 'secOps', {
              label: 'lag',
              fromSide: 'r',
              toSide: 'l',
              toShift: 12,
              mid: 0.38,
              labelAt: 0.42,
              tone: 'pink',
            }),
          },
        }),
        [
          { path: ['c2pool', 'pool2pg'], kind: 'sql', keys: ['A', 'B'], bounce: true, back: 'ack', rate: 1.8 },
          { path: ['f2vec'], kind: 'query', bounce: true, back: 'ack', rate: 1.3 },
          { path: ['pg2cdc', 'cdc2pq'], kind: 'record', keys: ['A', 'B', 'C'], rate: 1.2 },
          { path: ['bi2olap'], kind: 'query', bounce: true, back: 'ack', rate: 1.1 },
          { path: ['pg2sec'], kind: 'meta', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'HTAP & tier',
      chapter: 'tradeoff',
      title: 'Balance HTAP micro-batches, compaction, and cold object storage',
      body: [
        '<span class="term">HTAP</span> (hybrid transactional and analytical processing) serves live operational writes and fresh analytical queries together without either workload stalling the other.',
        'Streaming 5 s CDC micro-batches avoids the high cluster cost of sub-second streaming. However, it generates thousands of small Parquet files that slow scans until compaction merges them.',
        'Archiving 90+ day monthly partitions and old Parquet groups to cheap object storage cuts monthly cost from $20k to $12k (illustrative).',
      ],
      callout: {
        kind: 'insight',
        text: 'Most payment platforms need 5 s micro-batch freshness, background Parquet compaction, and cold object tiering rather than costly sub-second streaming everywhere.',
      },
      changes: [
        '− RLS, KMS & golden signals',
        '+ HTAP & tiering tradeoffs',
        '~ Sorted Parquet compacts small 5 s micro-files + cold tier',
        '~ Monthly cost 20 → $12k',
      ],
      metrics: {
        oltpMs: { v: 5, tone: 'good' },
        freshS: { v: 5, tone: 'good' },
        scanMb: { v: 320, tone: 'good' },
        costK: { v: 12, tone: 'good' },
      },
      scene: scene(
        {
          checkout: checkout({ y: 46, sub: '5 ms · RLS scoped' }),
          workers: workers({ y: 138, sub: 'via PgBouncer' }),
          fraud: fraud({ y: 224, sub: 'HNSW isolated' }),
          bi: bi({ y: 416, sub: '5 s dashboards' }),
          pgbouncer: pgbouncer({ x: 266, y: 90, w: 140, sub: 'txn · SET LOCAL' }),
          pg: pg({
            x: 464,
            y: 82,
            w: 172,
            load: 0.25,
            sub: 'partitioned · 5 ms',
            tags: [tag('slot capped', 'green')],
          }),
          vecReplica: vecReplica({
            tags: [tag('isolated RAM', 'green')],
          }),
          secOps: secOps({
            tags: [tag('SLAs green', 'green')],
          }),
          htapPanel: panel(
            464,
            338,
            'HTAP & tiering tradeoffs',
            [
              '+ 5 s batch vs 1 s stream',
              '+ compact tiny Parquet',
              '+ 90d+ cold → object tier',
              '~ cost: $20k → $12k / mo',
            ],
            { w: 204 },
          ),
          cdcLog: cdcLog({ x: 696, y: 152, sub: 'wal_level=logical' }),
          lakeZone: lakeZone({ sub: 'Parquet · tiered' }),
          parquet: parquet({
            label: 'Parquet + Cold',
            sub: 'compacted · 90d tier',
          }),
          olap: olap({
            sub: '320 MiB · zone maps',
            tags: [tag('5 s fresh · $12k', 'green')],
          }),
        },
        platformLinks({
          cdc2pq: { kind: 'batch', label: 'compact' },
          extra: {
            pg2sec: link('pg', 'secOps', {
              label: 'SLA',
              fromSide: 'r',
              toSide: 'l',
              fromShift: -14,
              toShift: -12,
              mid: 0.18,
              labelAt: 0.68,
              tone: 'pink',
            }),
            vec2sec: link('vecReplica', 'secOps', {
              label: 'lag',
              fromSide: 'r',
              toSide: 'l',
              toShift: 12,
              mid: 0.38,
              labelAt: 0.42,
              tone: 'pink',
            }),
          },
        }),
        [
          { path: ['c2pool', 'pool2pg'], kind: 'sql', keys: ['A', 'B'], bounce: true, back: 'ack', rate: 1.7 },
          { path: ['f2vec'], kind: 'query', bounce: true, back: 'ack', rate: 1.2 },
          { path: ['pg2cdc', 'cdc2pq'], kind: 'batch', rate: 1.1 },
          { path: ['bi2olap'], kind: 'query', bounce: true, back: 'ack', rate: 1.1 },
          { path: ['pg2sec'], kind: 'meta', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'Full platform',
      chapter: 'insight',
      title: 'Synthesized Meridian Pay operational and analytics platform',
      body: [
        'Every workload now lands on the engine built for its access pattern. Checkout holds 5 ms p99 behind PgBouncer <code>pool_mode = transaction</code> and monthly range partitions.',
        'Bounded logical CDC (<code>wal_level = logical</code>, capped <code>max_slot_wal_keep_size</code>) feeds compacted Parquet and cold object storage. That pipeline achieves 5 s freshness and 320 MiB pruned OLAP scans.',
        'Isolated <code>pgvector</code> <code>HNSW</code> search, <code>SET LOCAL</code> row security, envelope encryption, and golden-signal alerts keep total spend at $12k/month (all SLAs and prices illustrative).',
      ],
      callout: {
        kind: 'insight',
        text: 'Scale comes from isolating access patterns cleanly. Keep row pages for OLTP, WAL streams for CDC, compressed columns for OLAP, and dedicated RAM for HNSW vectors.',
      },
      changes: [
        '− HTAP & tiering tradeoffs',
        '~ Full platform SLAs healthy across all planes',
      ],
      metrics: {
        oltpMs: { v: 5, tone: 'good' },
        freshS: { v: 5, tone: 'good' },
        scanMb: { v: 320, tone: 'good' },
        costK: { v: 12, tone: 'good' },
      },
      scene: fullPlatformScene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Designing a high-scale operational and analytics platform',
      body: [
        '<ul class="takeaways">' +
          '<li><b>Isolate OLTP front doors:</b> PgBouncer <code>pool_mode = transaction</code>, <code>statement_timeout</code>, covering indexes, and monthly partitioning protect <code>max_connections</code> and hot RAM.</li>' +
          '<li><b>Stream via bounded logical CDC:</b> <code>wal_level = logical</code> delivers seconds-fresh changes off <code>pg_wal</code>. Capping <code>max_slot_wal_keep_size</code> stops consumer stalls from filling primary disk.</li>' +
          '<li><b>Prune OLAP in columnar storage:</b> sorted Parquet row groups, zone maps, dictionary/RLE codecs, and vectorized CPU scans replace terabyte row sweeps.</li>' +
          '<li><b>Protect OLTP RAM and tenants:</b> isolate <code>pgvector</code> <code>HNSW</code> search on a replica, apply RLS via <code>SET LOCAL</code>, and encrypt PII with KMS envelope keys.</li>' +
          '<li><b>Balance HTAP cost and observability:</b> compact micro-batch Parquet files, tier cold months to object storage, and monitor golden database signals.</li>' +
          '</ul>',
      ],
      callout: {
        kind: 'next',
        text: 'Next up: <b>When One Boring Database (or SQLite) Wins</b>. Knowing when a single tuned database outperforms multi-engine complexity.',
      },
      metrics: {
        oltpMs: { v: 5, tone: 'good' },
        freshS: { v: 5, tone: 'good' },
        scanMb: { v: 320, tone: 'good' },
        costK: { v: 12, tone: 'good' },
      },
      scene: fullPlatformScene,
    },
  ],
};
