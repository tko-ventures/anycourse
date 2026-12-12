import { box, log, zone, panel, link, tag, mark, scene } from '../../../engine/kit.js';

// The cast: Shoppers and Product page on the left, Admin below for writes,
// optional SQL query cache (MySQL 5.x, inside Database) or ReadySet (external proxy),
// Database zone containing SQL engine, shared_buffers, OS page cache, and Disk,
// plus a diagnostic panel at the bottom-left.
const shoppers = (o = {}) => box(57, 86, 'Shoppers', { icon: 'users', tone: 'orange', sub: 'browsers', w: 114, ...o });
const app = (o = {}) => box(228, 86, 'Product page', { icon: 'service', tone: 'blue', sub: 'app server', w: 144, ...o });
const admin = (o = {}) => box(228, 270, 'Admin', { icon: 'gear', tone: 'amber', sub: 'catalog edits', w: 136, ...o });

const qcache = (o = {}) => box(454, 86, 'SQL query cache', { icon: 'table', tone: 'teal', sub: 'SQL text → rows', w: 164, ...o });
const qrows = (cells = {}, o = {}) =>
  log(454, 200, 'cached SQL', {
    slots: 4,
    to: 4,
    keys: ['A', 'B', 'C', 'D'],
    labelAt: 'top',
    offsets: false,
    tone: 'teal',
    cells,
    ...o,
  });

const readyset = (o = {}) => box(428, 86, 'ReadySet', { icon: 'layers', tone: 'teal', sub: 'SQL cache', w: 136, ...o });
const views = (cells = {}, o = {}) =>
  log(428, 200, 'cached views', {
    slots: 5,
    to: 5,
    keys: ['A', 'B', 'C', 'D', 'H'],
    labelAt: 'top',
    offsets: false,
    tone: 'teal',
    cells,
    ...o,
  });

const dbZone = (o = {}) => zone(686, 214, 220, 396, 'Database', { tone: 'violet', sub: 'Postgres · 8 KiB', ...o });
const dbWideZone = (o = {}) => zone(582, 214, 428, 396, 'Database', { tone: 'violet', sub: 'MySQL 5.x host', ...o });
const pg = (o = {}) => box(696, 86, 'Postgres', { icon: 'db', tone: 'violet', sub: 'joins · sort · JSON', w: 180, ...o });
const sharedBuf = (o = {}) => box(696, 180, 'shared_buffers', { icon: 'layers', tone: 'violet', sub: '8 KiB · 25% RAM', w: 180, ...o });
const osCache = (o = {}) => box(696, 274, 'OS page cache', { icon: 'layers', tone: 'violet', sub: '8 KiB · kernel copy', w: 180, ...o });
const disk = (o = {}) => box(696, 368, 'Disk', { icon: 'disk', tone: 'violet', sub: '8 KiB table pages', w: 180, ...o });

const info = (title, lines, o = {}) => panel(182, 434, title, lines, { w: 340, ...o });

// Shared internal DB links: SQL engine ↔ shared_buffers ↔ OS page cache ↔ Disk.
const dbInternalLinks = ({ pgBuf = {}, bufOs = {}, diskOs = {} } = {}) => ({
  pgBuf: link('pg', 'sharedBuf', { fromSide: 'b', toSide: 't', heads: 'both', label: '99% hit', ...pgBuf }),
  bufOs: link('osCache', 'sharedBuf', { fromSide: 't', toSide: 'b', label: '8 KiB page', ...bufOs }),
  diskOs: link('disk', 'osCache', { fromSide: 't', toSide: 'b', style: 'dashed', label: '1% cold', ...diskOs }),
});

const req = link('shoppers', 'app', { label: 'GET' });
const toPg = (o = {}) => link('app', 'pg', { label: 'SELECT join', fromSide: 'r', toSide: 'l', ...o });
const toQc = (o = {}) => link('app', 'qcache', { label: 'SELECT', fromSide: 'r', toSide: 'l', ...o });
const qcToPg = (o = {}) => link('qcache', 'pg', { label: 'miss', fromSide: 'r', fromShift: -12, toSide: 'l', toShift: -12, ...o });
const flushQc = (o = {}) => link('pg', 'qcache', { label: 'flush', fromSide: 'l', fromShift: 12, toSide: 'r', toShift: 12, tone: 'red', ...o });
const toRs = (o = {}) => link('app', 'readyset', { label: 'SELECT', fromSide: 'r', toSide: 'l', ...o });
const rsToPg = (o = {}) => link('readyset', 'pg', { label: 'snapshot', fromSide: 'r', fromShift: -16, toSide: 'l', toShift: -16, labelAt: 0.36, ...o });
const walCdc = (o = {}) => link('pg', 'readyset', { label: 'WAL cdc', fromSide: 'l', fromShift: 4, toSide: 'r', toShift: 10, labelAt: 0.64, tone: 'pink', ...o });
const writeDb = (o = {}) => link('admin', 'pg', { label: 'UPDATE H', fromSide: 'r', toSide: 'l', toShift: 20, mid: 0.82, labelAt: 0.24, ...o });

const settledScene = scene(
  {
    shoppers: shoppers(),
    app: app(),
    admin: admin(),
    readyset: readyset({ load: 0.72, tags: [tag('operator RAM · bypass SQL', 'amber')] }),
    views: views(),
    db: dbZone(),
    pg: pg({ load: 0.22, sub: 'SQL fallback + WAL' }),
    sharedBuf: sharedBuf(),
    osCache: osCache(),
    disk: disk(),
    info: info('ReadySet vs Valkey cache-aside', [
      '+ ReadySet: no rewrite, 1-row CDC',
      '! ReadySet: operator RAM + SQL',
      '+ Valkey:   app JSON & multi-API',
      '# UNION / NOW() proxy to Postgres',
    ]),
  },
  {
    req,
    toRs: toRs(),
    rsToPg: rsToPg({ style: 'dashed', tone: 'amber', label: '15% bypass' }),
    walCdc: walCdc(),
    writeDb: writeDb(),
    ...dbInternalLinks(),
  },
  [
    {
      paths: [
        { path: ['req', 'toRs'], weight: 0.85 },
        { path: ['req', 'toRs', 'rsToPg'], weight: 0.15 },
      ],
      pick: 'weights',
      kind: 'query',
      bounce: true,
      back: 'ack',
      rate: 2.8,
    },
    { path: ['writeDb'], kind: 'record', rate: 0.45 },
    { path: ['walCdc'], kind: 'cdc', rate: 0.45 },
    { path: ['pgBuf'], kind: 'meta', rate: 0.5 },
  ],
);

export default {
  id: 'db-internals-query-caching',
  title: 'DB Buffer Pools, OS Page Cache & Incremental SQL Caches',
  summary: 'Why 99% buffer-pool hits still burn DB CPU, why naive SQL caches fail, and how incremental views fix both.',
  minutes: 10,
  level: 'intermediate',
  metrics: [
    { key: 'bufHit', label: 'Buffer hit', unit: '%', constant: true },
    { key: 'cpuPct', label: 'DB CPU', unit: '%', better: 'lower' },
    { key: 'invalScope', label: 'Invalidation' },
    { key: 'queryMs', label: 'Query latency', unit: 'ms', better: 'lower' },
  ],
  legend: [
    ['query', 'SQL read'],
    ['ack', 'result rows'],
    ['record', 'SQL write'],
    ['cdc', 'WAL CDC delta'],
    ['inval', 'table flush'],
    ['fail', 'lock wait / miss'],
    ['meta', '8 KiB page hit'],
  ],
  goals: [
    { text: 'Why 99% buffer-pool hits still saturate DB CPU on complex joins', step: 2 },
    { text: 'Double buffering across shared_buffers and the OS page cache', step: 3 },
    { text: 'Why naive table-level SQL query caches collapse under writes', step: 5 },
    { text: 'How incremental SQL caches update single rows from WAL CDC', step: 8 },
    { text: 'Memory and SQL support trade-offs vs Valkey cache-aside', step: 9 },
  ],
  quiz: [
    {
      q: 'Product page sends 800 req/s of a three-table join to Postgres. Monitoring shows a 99% buffer-pool hit rate, yet DB CPU sits at 84% and latency climbs to 46 ms. Why is RAM not solving the slowdown?',
      options: [
        'Postgres always bypasses shared_buffers when queries use joins',
        'Page pools cache 8 KiB blocks, so Postgres still runs joins and sorts',
        'A 99% buffer hit rate forces every query through the OS page cache',
        'Buffer pools flush dirty pages synchronously on every SELECT query',
      ],
      answer: 1,
      why: 'Buffer pools and the OS page cache store raw 8 KiB table and index pages, avoiding disk reads. They do not cache computed results, so Postgres still executes joins, sorts, and JSON formatting on every request.',
    },
    {
      q: 'Why do PostgreSQL tuning guides often reserve ~25% of host RAM for <code>shared_buffers</code>, whereas MySQL InnoDB deployments commonly allocate 70–80% to <code>innodb_buffer_pool_size</code>?',
      options: [
        'Postgres uses 16 KiB pages while InnoDB uses 4 KiB blocks',
        'Postgres flushes shared_buffers completely on every checkpoint',
        'InnoDB cannot use Linux kernel memory for dirty write logging',
        'Postgres double-buffers in OS cache; InnoDB O_DIRECT skips it',
      ],
      answer: 3,
      why: 'Because Postgres uses buffered filesystem I/O, hot 8 KiB blocks sit in both the kernel OS page cache and <code>shared_buffers</code>. InnoDB with <code>innodb_flush_method = O_DIRECT</code> bypasses the OS page cache, eliminating the duplicate copy.',
    },
    {
      q: 'On a legacy MySQL 5.x server with the built-in query cache enabled, Admin updates a single unrelated product row (<code>id = 77</code>). Why does latency across all product pages immediately spike to 78 ms?',
      options: [
        'Table-level invalidation purges all products queries behind one mutex',
        'MySQL replays the full binary log across every client connection first',
        'InnoDB switches from O_DIRECT back to OS page buffering during writes',
        'The query cache converts every SELECT into a full sequential disk scan',
      ],
      answer: 0,
      why: 'MySQL 5.x’s query cache keyed raw SQL text, so any <code>UPDATE</code> on <code>products</code> invalidated every cached query referencing that table while threads serialized behind a single global mutex. MySQL 8.0 removed the query cache entirely.',
    },
    {
      q: 'Product page sits behind ReadySet reading Postgres’s logical WAL stream. Admin updates <code>id = 77</code>, and another shopper runs an unsupported <code>UNION</code> report. What happens to both workloads?',
      options: [
        'ReadySet purges all cached views and executes the report in dataflow',
        'ReadySet rejects the report with an error and blocks writes on id = 77',
        'ReadySet updates only row 77 in place and proxies the report to Postgres',
        'ReadySet routes both queries to Valkey and disables logical replication',
      ],
      answer: 2,
      why: 'ReadySet reads the WAL CDC tuple for <code>id = 77</code> and propagates a 1-row delta through its dataflow graph while leaving A–D warm. Unsupported SQL such as <code>UNION</code> queries transparently proxies to Postgres.',
    },
  ],
  steps: [
    {
      short: 'Buffer pool',
      chapter: 'setup',
      title: 'Hot 8 KiB pages already sit in RAM',
      body: [
        'Shoppers browse product pages backed by a three-table SQL join across <code>products</code>, <code>reviews</code>, and <code>inventory</code>. At 80 req/s (illustrative), Postgres runs the join, sorts reviews, and formats JSON in 4 ms.',
        'Postgres keeps hot 8 KiB table and index blocks (<code>BLCKSZ</code>) in RAM inside its <span class="term">buffer pool</span> (<code>shared_buffers</code>). The kernel also caches those disk blocks in its <span class="term">OS page cache</span>. With 99% of lookups hitting RAM, disk reads stay tiny and DB CPU sits at 28%.',
      ],
      callout: { kind: 'tip', text: 'Traffic, CPU, and latency figures in this lesson are illustrative, scaled for a single catalog database host.' },
      metrics: { bufHit: 99, cpuPct: 28, invalScope: null, queryMs: 4 },
      scene: scene(
        {
          shoppers: shoppers(),
          app: app(),
          db: dbZone(),
          pg: pg({ load: 0.28 }),
          sharedBuf: sharedBuf(),
          osCache: osCache(),
          disk: disk(),
          info: info('Warm page baseline (80 req/s)', [
            '  BLCKSZ:     8 KiB pages',
            '  shared_buf: 128MB def (→ 25%)',
            '+ 99% hits in RAM (minimal disk)',
            '+ 28% DB CPU · 4 ms query',
          ]),
        },
        { req, toPg: toPg(), ...dbInternalLinks() },
        [
          { path: ['req', 'toPg'], kind: 'query', bounce: true, back: 'ack', rate: 1.4 },
          { path: ['pgBuf'], kind: 'meta', rate: 1.2 },
        ],
      ),
    },
    {
      short: 'CPU wall',
      chapter: 'problem',
      title: '99% page hits still saturate DB CPU on joins',
      body: [
        'Traffic jumps 10× to 800 req/s (80 req/s × 10 = 800). Nearly every 8 KiB page is still cached in RAM (99% buffer hit), so Disk stays quiet.',
        'Yet DB CPU hits 84% and query latency climbs to 46 ms. Page pools cache raw 8 KiB disk blocks, not finished query answers. Postgres still repeats the three-way join, review sort, and JSON assembly 800 times a second.',
      ],
      callout: { kind: 'warn', text: 'A 99% buffer hit rate eliminates disk seeks, not per-query CPU work for joins, sorting, aggregations, or serialization.' },
      changes: [
        '~ Traffic surges 10× to 800 req/s',
        '~ Postgres CPU saturates (28% → 84%)',
        '~ Query latency 4 → 46 ms despite 99% buffer hit',
      ],
      metrics: { bufHit: 99, cpuPct: { v: 84, tone: 'bad' }, invalScope: null, queryMs: { v: 46, tone: 'bad' } },
      scene: scene(
        {
          shoppers: shoppers(),
          app: app(),
          db: dbZone(),
          pg: pg({ load: 0.84, state: 'hot', sub: '84% CPU · join/sort' }),
          sharedBuf: sharedBuf(),
          osCache: osCache(),
          disk: disk(),
          info: info('CPU-bound despite 99% buffer hit', [
            '+ Disk I/O: 99% pages in RAM',
            '! CPU 84%:  parse + 3-way join',
            '! CPU:      sort + build JSON',
            '! 800 req/s queues → 46 ms',
          ]),
        },
        { req, toPg: toPg({ tone: 'red' }), ...dbInternalLinks() },
        [
          { path: ['req', 'toPg'], kind: 'query', bounce: true, back: 'ack', rate: 3.2 },
          { path: ['pgBuf'], kind: 'meta', rate: 2.8 },
        ],
      ),
    },
    {
      short: 'Double buffer',
      chapter: 'insight',
      title: 'Double buffering copies 8 KiB pages twice',
      body: [
        'Inside the host, Postgres uses buffered filesystem I/O rather than <code>O_DIRECT</code> for relation reads. An 8 KiB block loads into the OS page cache first and then copies into <code>shared_buffers</code>: <span class="term">double buffering</span>.',
        'Storing two copies shrinks usable memory, so Postgres guides recommend ~25% of RAM for <code>shared_buffers</code> (<code>effective_cache_size</code> defaults to <code>4GB</code> as a planner hint). MySQL InnoDB sets <code>innodb_flush_method = O_DIRECT</code> (Linux default in MySQL 8.4) to skip the OS page cache.',
      ],
      callout: { kind: 'insight', text: 'Whether buffered twice in Postgres or once with <code>O_DIRECT</code> in InnoDB, page caches still hold disk blocks, never computed SQL rows.' },
      changes: [
        '~ shared_buffers & OS page cache highlight duplicate 8 KiB copies',
        '~ Diagnostic panel compares Postgres vs InnoDB O_DIRECT',
      ],
      metrics: { bufHit: 99, cpuPct: { v: 84, tone: 'bad' }, invalScope: null, queryMs: { v: 46, tone: 'bad' } },
      scene: scene(
        {
          shoppers: shoppers(),
          app: app(),
          db: dbZone(),
          pg: pg({ load: 0.84, state: 'hot', sub: '84% CPU · join/sort' }),
          sharedBuf: sharedBuf({ sub: 'copy 2: 8 KiB A, B, C' }),
          osCache: osCache({ sub: 'copy 1: 8 KiB A, B, C' }),
          disk: disk(),
          info: info('Double buffering (PG vs InnoDB)', [
            '! PG: Disk → OS → shared_buf',
            '# 2× RAM copy → shared_buf ~25%',
            '+ InnoDB: O_DIRECT skips OS',
            '# 1× copy → buffer pool 70–80%',
          ]),
        },
        { req, toPg: toPg({ tone: 'red' }), ...dbInternalLinks({ bufOs: { tone: 'amber', label: '2× RAM copy' } }) },
        [
          { path: ['req', 'toPg'], kind: 'query', bounce: true, back: 'ack', rate: 3.0 },
          { path: ['pgBuf'], kind: 'meta', rate: 2.4 },
          { path: ['bufOs'], kind: 'meta', rate: 1.0 },
        ],
      ),
    },
    {
      short: 'Query cache',
      chapter: 'solution',
      title: 'A naive SQL query cache skips joins on reads',
      body: [
        'To avoid recomputing joins, older engines added an in-process <span class="term">SQL query cache</span>, such as MySQL 5.x’s cache (<code>query_cache_type</code>). It hashes the exact SQL text byte-for-byte and stores finished result rows inside the database server.',
        'During a read-only burst, repeated identical <code>SELECT</code> statements hit the cache and skip joins completely. DB CPU drops to 16% and query latency drops to 2 ms, though invalidation operates at whole-table scope.',
      ],
      changes: [
        '+ SQL query cache & cached SQL log inside Database (MySQL 5.x host)',
        '~ Engine switches to MySQL 5.x InnoDB (16 KiB, O_DIRECT)',
        '~ DB CPU 84% → 16%, Query latency 46 → 2 ms',
        '~ Invalidation scope → whole table',
      ],
      metrics: { bufHit: 99, cpuPct: { v: 16, tone: 'good' }, invalScope: { v: 'whole table', tone: 'warn' }, queryMs: { v: 2, tone: 'good' } },
      scene: scene(
        {
          shoppers: shoppers(),
          app: app(),
          db: dbWideZone(),
          qcache: qcache(),
          qrows: qrows(),
          pg: pg({ label: 'MySQL 5.x', load: 0.16, sub: 'InnoDB · O_DIRECT' }),
          sharedBuf: sharedBuf({ label: 'InnoDB pool', sub: '16 KiB · 75% RAM' }),
          osCache: osCache({ state: 'dim', sub: 'bypassed (O_DIRECT)' }),
          disk: disk({ sub: '16 KiB table pages' }),
          info: info('In-engine SQL text cache', [
            '+ Key = exact byte-for-byte SQL',
            '+ Read burst hits A, B, C, D',
            '+ DB CPU: 84% → 16% (2 ms)',
            '! Scope: invalidates per table',
          ]),
        },
        {
          req,
          toQc: toQc(),
          qcToPg: qcToPg(),
          ...dbInternalLinks({ bufOs: { style: 'off', label: 'bypassed' } }),
        },
        [
          {
            paths: [
              { path: ['req', 'toQc'], weight: 0.92 },
              { path: ['req', 'toQc', 'qcToPg'], weight: 0.08 },
            ],
            pick: 'weights',
            kind: 'query',
            bounce: true,
            back: 'ack',
            rate: 3.0,
          },
          { path: ['pgBuf'], kind: 'meta', rate: 0.5 },
        ],
      ),
    },
    {
      short: 'Table flush',
      chapter: 'problem',
      title: 'One write flushes the whole table under one lock',
      body: [
        'Admin now edits one unrelated product: <code>UPDATE products SET stock = 9 WHERE id = 77</code> (product H). Keyed only by SQL text, it cannot isolate row 77 and triggers <span class="term">table-level invalidation</span>, wiping every cached query mentioning <code>products</code>.',
        'Worse, every read and write contends on one global <span class="term">mutex</span> (mutual-exclusion lock: <code>Waiting for query cache lock</code>). Hit rate collapses, threads queue behind that lock, DB CPU surges to 91%, and query latency hits 78 ms.',
      ],
      callout: { kind: 'warn', text: 'MySQL deprecated its query cache in 5.7 and removed it completely in MySQL 8.0 because global lock contention made multi-core servers slower.' },
      changes: [
        '+ Admin writes single-row UPDATE id=77 (H)',
        '~ SQL query cache flushes all entries (whole table) under global mutex',
        '~ DB CPU 16% → 91%, Query latency 2 → 78 ms',
      ],
      metrics: { bufHit: 99, cpuPct: { v: 91, tone: 'bad' }, invalScope: { v: 'whole table', tone: 'bad' }, queryMs: { v: 78, tone: 'bad' } },
      scene: scene(
        {
          shoppers: shoppers(),
          app: app(),
          admin: admin(),
          db: dbWideZone(),
          qcache: qcache({ state: 'hot', tags: [tag('mutex + table flush', 'red')] }),
          qrows: qrows({ '0-3': 'gone' }),
          pg: pg({ label: 'MySQL 5.x', load: 0.91, state: 'hot', sub: 'lock contention' }),
          sharedBuf: sharedBuf({ label: 'InnoDB pool', sub: '16 KiB · 75% RAM' }),
          osCache: osCache({ state: 'dim', sub: 'bypassed (O_DIRECT)' }),
          disk: disk({ sub: '16 KiB table pages' }),
          info: info('Why MySQL 8.0 dropped it', [
            '! 1 UPDATE flushes ALL products',
            '! Global mutex serializes cores',
            '! Waiting for query cache lock',
            '! Cache thrashes → 91% CPU, 78ms',
          ]),
        },
        {
          req,
          toQc: toQc({ tone: 'red' }),
          qcToPg: qcToPg({ tone: 'red', label: 'storm' }),
          flushQc: flushQc(),
          writeDb: writeDb({ mid: 0.88 }),
          ...dbInternalLinks({ bufOs: { style: 'off', label: 'bypassed' } }),
        },
        [
          { path: ['req', 'toQc', 'qcToPg'], kind: 'fail', bounce: true, back: 'fail', rate: 3.0 },
          { path: ['writeDb'], kind: 'record', rate: 0.7 },
          { path: ['flushQc'], kind: 'inval', rate: 0.8 },
          { path: ['pgBuf'], kind: 'meta', rate: 2.2 },
        ],
      ),
    },
    {
      short: 'Page vs view',
      chapter: 'insight',
      title: 'Why page pools and text caches both fall short',
      body: [
        'Turning off the legacy query cache removes global mutex contention right away. DB CPU drops back to 84% (46 ms), yet every join still recomputes from scratch.',
        'Page pools keep 8 KiB disk blocks accurate, while SQL text caches store join outputs but flush whole tables. To beat both, the shop needs an external <span class="term">incremental materialized view</span> that stores precomputed results and updates only the changed row.',
      ],
      changes: [
        '− SQL query cache & cached SQL log (disabled)',
        '~ Database returns to Postgres 8 KiB page pools',
        '~ DB CPU 91% → 84%, Query latency 78 → 46 ms, Invalidation scope cleared',
      ],
      metrics: { bufHit: 99, cpuPct: { v: 84, tone: 'warn' }, invalScope: null, queryMs: { v: 46, tone: 'warn' } },
      scene: scene(
        {
          shoppers: shoppers(),
          app: app(),
          admin: admin({ state: 'dim' }),
          db: dbZone(),
          pg: pg({ load: 0.84, state: 'hot', sub: '84% CPU · join/sort' }),
          sharedBuf: sharedBuf(),
          osCache: osCache(),
          disk: disk(),
          info: info('Page pool vs text cache vs IVM', [
            '  Page pool: 8 KiB (CPU hot)',
            '! Text cache: table flush + lock',
            '+ IVM view:  external, 1-row',
            '# keep pages in DB; views outside',
          ]),
        },
        { req, toPg: toPg({ tone: 'amber' }), ...dbInternalLinks() },
        [
          { path: ['req', 'toPg'], kind: 'query', bounce: true, back: 'ack', rate: 2.8 },
          { path: ['pgBuf'], kind: 'meta', rate: 2.2 },
        ],
      ),
    },
    {
      short: 'ReadySet',
      chapter: 'solution',
      title: 'Incremental SQL caches run dataflows outside the DB',
      body: [
        'ReadySet is an <span class="term">incremental SQL cache</span>: a wire-compatible proxy in front of Postgres that keeps precomputed query results current as rows change. Product page keeps sending prepared <code>SELECT</code> queries without rewriting app code into Valkey.',
        'Built on Noria’s <span class="term">partially-stateful dataflow</span> engine, ReadySet compiles <code>CREATE DEEP CACHE</code> queries into streaming operator graphs that cache only active rows. It loads an initial snapshot, tails Postgres’s logical WAL, answers reads in 1 ms, and drops DB CPU to 12%.',
      ],
      callout: { kind: 'insight', text: 'ReadySet speaks the Postgres and MySQL wire protocols, answering parameterized prepared statements directly from its materialized view tables.' },
      changes: [
        '+ ReadySet SQL cache proxy & cached views log outside Database',
        '+ WAL cdc stream from Postgres to ReadySet',
        '~ DB CPU 84% → 12%, Query latency 46 → 1 ms',
        '~ Invalidation scope → 1 row',
      ],
      metrics: { bufHit: 99, cpuPct: { v: 12, tone: 'good' }, invalScope: { v: '1 row', tone: 'good' }, queryMs: { v: 1, tone: 'good' } },
      scene: scene(
        {
          shoppers: shoppers(),
          app: app(),
          admin: admin(),
          readyset: readyset({ tags: [tag('1 ms prepared hits', 'green')] }),
          views: views(),
          db: dbZone(),
          pg: pg({ load: 0.12, sub: 'snapshot + WAL' }),
          sharedBuf: sharedBuf(),
          osCache: osCache(),
          disk: disk(),
          info: info('ReadySet incremental SQL cache', [
            '+ SQL wire proxy (no app rewrite)',
            '+ CREATE DEEP CACHE → dataflow',
            '+ Reads hit ReadySet in ~1 ms',
            '+ DB CPU drops 84% → 12%',
          ]),
        },
        {
          req,
          toRs: toRs(),
          rsToPg: rsToPg({ style: 'dashed' }),
          walCdc: walCdc(),
          ...dbInternalLinks(),
        },
        [
          { path: ['req', 'toRs'], kind: 'query', bounce: true, back: 'ack', rate: 3.0 },
          { path: ['walCdc'], kind: 'cdc', rate: 0.4 },
          { path: ['pgBuf'], kind: 'meta', rate: 0.4 },
        ],
      ),
    },
    {
      short: 'Row delta',
      chapter: 'technique',
      title: 'WAL CDC updates only the affected join row',
      body: [
        'Admin runs the same write: <code>UPDATE products SET stock = 9 WHERE id = 77</code> (product H). Postgres logs the row change in its WAL, and logical decoding emits just that one changed tuple over CDC.',
        'Streaming dataflow pushes only the delta for <code>id = 77</code> through ReadySet’s join and sort operators, updating slot H in place. Hot entries A–D stay warm at 1 ms with zero table flushes and zero global locks.',
      ],
      callout: { kind: 'tip', text: 'Postgres <code>wal_level = logical</code> (or MySQL row-based binlog) supplies exact before and after row tuples so join outputs update incrementally.' },
      changes: [
        '~ Admin sends UPDATE id=77 (H) to Postgres',
        '~ WAL CDC streams 1-row delta H → ReadySet updates slot H in place',
        '~ Products A–D remain hot in cached views',
      ],
      metrics: { bufHit: 99, cpuPct: 12, invalScope: { v: '1 row', tone: 'good' }, queryMs: 1 },
      scene: scene(
        {
          shoppers: shoppers(),
          app: app(),
          admin: admin(),
          readyset: readyset({ tags: [tag('1-row delta update', 'teal')] }),
          views: views({ 4: 'hot' }, { marks: [mark(4, '1-row delta', 'pink', 'bottom')] }),
          db: dbZone(),
          pg: pg({ load: 0.12, sub: 'WAL logical stream' }),
          sharedBuf: sharedBuf(),
          osCache: osCache(),
          disk: disk(),
          info: info('Incremental dataflow update', [
            '  Admin: UPDATE id=77 (H)',
            '> WAL CDC emits 1 row (logical)',
            '+ Dataflow updates H in place',
            '+ A–D stay warm at 1 ms',
          ]),
        },
        {
          req,
          toRs: toRs(),
          rsToPg: rsToPg({ style: 'dashed' }),
          walCdc: walCdc({ label: 'delta H' }),
          writeDb: writeDb(),
          ...dbInternalLinks(),
        },
        [
          { path: ['req', 'toRs'], kind: 'query', bounce: true, back: 'ack', rate: 2.8 },
          { path: ['writeDb'], kind: 'record', rate: 0.7 },
          { path: ['walCdc'], kind: 'cdc', rate: 0.8 },
          { path: ['pgBuf'], kind: 'meta', rate: 0.4 },
        ],
      ),
    },
    {
      short: 'Trade-offs',
      chapter: 'tradeoff',
      title: 'Trade-offs: operator RAM and unsupported SQL vs Valkey',
      body: [
        'Incremental dataflow carries real memory and storage costs. Even with Noria’s partial state and eviction, stateful join and aggregation operators hold base-table replicas and indexes, so memory grows as cached views multiply.',
        'Queries using <code>UNION</code>, scalar <code>SELECT</code> subqueries, <code>GROUP BY</code> expressions, or <code>NOW()</code> are unsupported and proxy to Postgres. That raises DB CPU to 22% and average query latency to 3 ms. Use Valkey cache-aside for pre-built JSON objects or multi-service responses.',
      ],
      callout: { kind: 'warn', text: 'Run <code>SHOW PROXIED QUERIES</code> in ReadySet to verify which statements are supported before rolling it out for tail-latency relief.' },
      changes: [
        '~ ReadySet shows operator memory load (72%) and bypass tag',
        '~ 15% unsupported SQL queries bypass ReadySet → Postgres',
        '~ Cached views delta highlight cleared',
        '~ DB CPU 12% → 22%, Query latency 1 → 3 ms',
      ],
      metrics: { bufHit: 99, cpuPct: { v: 22, tone: 'none' }, invalScope: { v: '1 row', tone: 'good' }, queryMs: { v: 3, tone: 'none' } },
      scene: settledScene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Buffer pools, query caches, and incremental SQL',
      body: [
        '<ul class="takeaways"><li><b>Page pools do not cache results:</b> a 99% buffer-pool hit rate eliminates disk seeks, yet Postgres still burns CPU recomputing joins, sorts, and JSON.</li><li><b>Double buffering copies pages twice:</b> Postgres caches 8 KiB blocks in OS cache and <code>shared_buffers</code>; InnoDB <code>O_DIRECT</code> skips the OS cache.</li><li><b>Naive SQL text caches fail under writes:</b> MySQL 5.x’s query cache flushed whole tables behind one global mutex and was removed in MySQL 8.0.</li><li><b>Incremental SQL caches update single rows:</b> ReadySet tails logical WAL or binlog CDC and propagates 1-row deltas via streaming dataflow for ~1 ms reads.</li><li><b>Balance state cost and SQL shape:</b> stateful operators use RAM and proxy <code>UNION</code> or <code>NOW()</code> to Postgres; use Valkey for app JSON.</li></ul>',
      ],
      callout: { kind: 'next', text: 'Next up: <b>Multi-Region Caching, Invalidation Buses &amp; Failover</b>. Scale regional caches across continents without cross-ocean reads or cold failover storms.' },
      metrics: { bufHit: 99, cpuPct: { v: 22, tone: 'none' }, invalScope: { v: '1 row', tone: 'good' }, queryMs: { v: 3, tone: 'none' } },
      scene: settledScene,
    },
  ],
};
