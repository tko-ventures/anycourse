import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// Shared Meridian Pay cast (icons & tones fixed per notes/databases/plan.md).
const api = (o = {}) =>
  box(90, 100, 'Payment API', { icon: 'card', tone: 'orange', sub: '50k calls/min', ...o });

const admin = (o = {}) =>
  box(90, 266, 'Admin Report', { icon: 'chart', tone: 'violet', sub: 'rare 3 s query', ...o });

const pgZone = (o = {}) =>
  zone(356, 250, 208, 444, 'PostgreSQL 17', {
    tone: 'violet',
    sub: '32 GiB host',
    ...o,
  });

const backends = (o = {}) =>
  box(356, 108, 'Backend Procs', { icon: 'db', tone: 'violet', sub: 'active sessions', ...o });

const buffers = (o = {}) =>
  box(356, 246, 'shared_buffers', { icon: 'layers', tone: 'teal', sub: '128 MiB default', ...o });

const checkpointer = (o = {}) =>
  box(356, 392, 'Checkpointer', { icon: 'disk', tone: 'teal', sub: 'pg_wal + flush', ...o });

const telemetry = (o = {}) =>
  box(656, 76, 'Observability', { icon: 'bell', tone: 'pink', sub: 'DB stats views', ...o });

const diagPanel = (title, lines, o = {}) =>
  panel(656, 236, title, lines, { w: 276, ...o });

const disk = (o = {}) =>
  box(656, 412, 'NVMe SSD', { icon: 'disk', tone: 'teal', sub: 'heap + pg_wal', ...o });

// Common links routed around node borders and tags.
const api2db = (o = {}) =>
  link('api', 'backends', {
    label: '50k/min',
    fromSide: 'r',
    toSide: 'l',
    toShift: -8,
    ...o,
  });

const adm2db = (o = {}) =>
  link('admin', 'backends', {
    label: '1/hr',
    fromSide: 'r',
    toSide: 'l',
    toShift: 12,
    mid: 0.62,
    labelAt: 0.16,
    ...o,
  });

const db2buf = (o = {}) =>
  link('backends', 'buffers', {
    label: 'pages',
    fromSide: 'b',
    toSide: 't',
    heads: 'both',
    labelAt: 0.68,
    tone: 'teal',
    ...o,
  });

const buf2ckpt = (o = {}) =>
  link('buffers', 'checkpointer', {
    label: 'dirty',
    fromSide: 'b',
    toSide: 't',
    labelAt: 0.68,
    tone: 'teal',
    ...o,
  });

const db2tel = (o = {}) =>
  link('backends', 'telemetry', {
    label: 'stats',
    fromSide: 'r',
    toSide: 'l',
    mid: 0.42,
    labelAt: 0.72,
    tone: 'pink',
    ...o,
  });

const buf2disk = (o = {}) =>
  link('buffers', 'disk', {
    label: 'page I/O',
    fromSide: 'r',
    toSide: 'l',
    toShift: -14,
    mid: 0.24,
    labelAt: 0.8,
    tone: 'teal',
    ...o,
  });

const ckpt2disk = (o = {}) =>
  link('checkpointer', 'disk', {
    label: 'WAL + ckpt',
    fromSide: 'r',
    toSide: 'l',
    toShift: 14,
    mid: 0.36,
    labelAt: 0.72,
    tone: 'teal',
    ...o,
  });

const goldenSignalsScene = (panelTitle, panelLines, overrides = {}) =>
  scene(
    {
      api: api({ tags: [tag('sub-5 ms P99', 'green')], ...(overrides.api ?? {}) }),
      admin: admin({ ...(overrides.admin ?? {}) }),
      pgZone: pgZone(),
      backends: backends({
        sub: '0 blocked · healthy',
        load: 0.35,
        tags: [tag('CPU steady', 'green')],
        ...(overrides.backends ?? {}),
      }),
      buffers: buffers({
        sub: '8 GiB (25% of 32 GiB)',
        load: 0.42,
        tags: [tag('99% hit', 'green')],
        ...(overrides.buffers ?? {}),
      }),
      checkpointer: checkpointer({
        sub: '900 s · target 0.9',
        load: 0.16,
        tags: [tag('paced I/O', 'green')],
        ...(overrides.checkpointer ?? {}),
      }),
      telemetry: telemetry({
        label: '4 Golden Signals',
        sub: 'dashboards + alerts',
        tags: [tag('all healthy', 'green')],
        ...(overrides.telemetry ?? {}),
      }),
      diagPanel: diagPanel(panelTitle, panelLines),
      disk: disk({
        load: 0.2,
        sub: '12% checkpoint I/O',
        tags: [tag('low queue', 'green')],
        ...(overrides.disk ?? {}),
      }),
    },
    {
      api2db: api2db({ ...(overrides.api2db ?? {}) }),
      adm2db: adm2db(),
      db2buf: db2buf({ label: '99% hit' }),
      buf2ckpt: buf2ckpt({ label: 'trickle' }),
      db2tel: db2tel({ label: '4 signals' }),
      buf2disk: buf2disk({ label: '1% miss' }),
      ckpt2disk: ckpt2disk({ label: 'paced 0.9×' }),
    },
    [
      { path: ['api2db'], kind: 'sql', keys: ['A', 'B', 'C'], bounce: true, back: 'ack', rate: 2.2 },
      { path: ['adm2db'], kind: 'query', bounce: true, back: 'ack', rate: 0.35 },
      { path: ['db2buf'], kind: 'page', keys: ['A', 'B'], rate: 1.0 },
      { path: ['buf2ckpt', 'ckpt2disk'], kind: 'wal', rate: 0.6 },
      { path: ['db2tel'], kind: 'meta', rate: 0.8 },
    ],
  );

export default {
  id: 'observability-tuning',
  title: 'Monitoring, Slow Queries & Core Tuning',
  summary: 'Diagnosing PostgreSQL bottlenecks with wait events, pg_stat_statements, buffer hits, and WAL tuning.',
  minutes: 11,
  level: 'intermediate',
  metrics: [
    { key: 'dbTimeMs', label: 'Top query time', unit: 'ms', better: 'lower' },
    { key: 'hit', label: 'Buffer hit', unit: '%', better: 'higher' },
    { key: 'ckptPct', label: 'Checkpoint I/O', unit: '%', better: 'lower' },
    { key: 'waits', label: 'Blocked waits', better: 'lower' },
  ],
  legend: [
    ['sql', 'SQL query'],
    ['query', 'heavy report'],
    ['page', '8 KiB page I/O'],
    ['wal', 'WAL / checkpoint'],
    ['meta', 'telemetry sample'],
    ['ack', 'result'],
    ['fail', 'stall / burst'],
  ],
  goals: [
    { text: 'Why CPU alone misleads and how wait events expose real bottlenecks', step: 2 },
    { text: 'Why pg_stat_statements sorts by total_exec_time instead of single slowest calls', step: 3 },
    { text: 'How slow-query logs capture exact plans without flooding disk', step: 4 },
    { text: 'Fixing low buffer cache hit ratio with shared_buffers and memory knobs', step: 6 },
    { text: 'Stopping checkpoint storms with max_wal_size and checkpoint_timeout', step: 8 },
    { text: 'Monitoring the four golden database signals and avoiding tuning traps', step: 9 },
  ],
  quiz: [
    {
      q: 'Meridian Pay’s checkout P99 spikes to 480 ms on Friday, yet host CPU stays at 40%. Querying <code>pg_stat_activity</code> shows 12 backends active with <code>wait_event_type = IO</code> and <code>wait_event = DataFileRead</code>. What is slowing queries down?',
      options: [
        'Light CPU load means PostgreSQL needs more max_parallel_workers to speed up query execution',
        'Backends are waiting on disk page reads into shared_buffers rather than burning CPU',
        'Heavyweight relation locks from DDL migrations are holding open read transactions hostage',
        'WAL writer locks are blocking commits before data pages can finish sequential sorting',
      ],
      answer: 1,
      why: 'Host CPU stays idle while a backend waits on NVMe I/O or locks. Seeing <code>IO: DataFileRead</code> in <code>pg_stat_activity</code> pinpoints buffer-pool cache misses hitting storage rather than CPU saturation.',
    },
    {
      q: 'In <code>pg_stat_statements</code>, Query A runs in 14 ms at 50,000 calls/min (700 s/min total), while Query B runs in 3,000 ms once an hour. Which should you optimize first to relieve primary load?',
      options: [
        'Query B, because max_exec_time determines overall server saturation during spikes',
        'Neither query, because log_min_duration_statement at 200 ms hides Query A cleanly',
        'Query A, because sorting by total_exec_time targets the largest share of DB time',
        'Query B, because pg_stat_statements only measures I/O waits on calls above 1,000 ms',
      ],
      answer: 2,
      why: 'Rare slow outliers look scary in logs, yet high-frequency queries dominate total database work. Sorting <code>pg_stat_statements</code> by <code>total_exec_time</code> reveals where backends actually spend their time.',
    },
    {
      q: 'On a 32 GiB RAM primary serving OLTP transactions, why does setting <code>shared_buffers</code> to 8 GiB (25%) outperform setting it to 26 GiB (80%)?',
      options: [
        'PostgreSQL disables checkpoint_completion_target when shared_buffers exceeds half of RAM',
        'Leaving memory free avoids starving the OS page cache, backend procs, and work_mem',
        'Setting shared_buffers above 25% forces every query to bypass RAM and read NVMe SSD',
        'The OS kernel automatically pins shared_buffers at 128 MiB regardless of config',
      ],
      answer: 1,
      why: 'PostgreSQL relies on the OS filesystem cache alongside <code>shared_buffers</code>, plus per-backend memory and <code>work_mem</code> allocations. Giving 80% to <code>shared_buffers</code> double-buffers pages and starves the OS.',
    },
    {
      q: 'Friday writes trigger checkpoint I/O spikes every 45 seconds, and <code>pg_stat_checkpointer</code> shows <code>num_requested</code> far above <code>num_timed</code> even though <code>checkpoint_timeout</code> is 300 s. Which fix smooths checkpoints?',
      options: [
        'Raise max_wal_size (e.g., to 8192 MiB) and stretch checkpoint_timeout while keeping target 0.9',
        'Lower checkpoint_completion_target from 0.9 to 0.1 so checkpointer flushes faster',
        'Turn full_page_writes off during peak traffic so checkpoints skip writing page images',
        'Shrink max_wal_size below 1024 MiB so pg_wal segments recycle before filling disk',
      ],
      answer: 0,
      why: 'When <code>max_wal_size</code> fills in 45 s, PostgreSQL forces early requested checkpoints and fresh <code>full_page_writes</code> bursts. Raising <code>max_wal_size</code> and <code>checkpoint_timeout</code> lets <code>checkpoint_completion_target = 0.9</code> pace writes smoothly.',
    },
    {
      q: 'After raising <code>shared_buffers</code> and smoothing checkpoints, a merchant endpoint still takes 120 ms per request because an ORM fires 60 unindexed queries in a loop. What should come next?',
      options: [
        'Double effective_cache_size to 48 GiB so the planner caches ORM loops in memory',
        'Raise work_mem globally to 512 MiB so every tiny loop query runs faster in RAM',
        'Disable track_io_timing and log_min_duration_statement to cut telemetry overhead',
        'Fix the N+1 query and add the missing index, because knobs cannot fix bad SQL',
      ],
      answer: 3,
      why: 'Configuration parameters cannot rescue missing indexes or N+1 query loops. Always inspect <code>pg_stat_statements</code> and fix expensive SQL patterns before tuning memory knobs.',
    },
  ],
  steps: [
    {
      short: 'Blind dash',
      chapter: 'setup',
      title: 'CPU looks half-idle while Checkout stalls',
      body: [
        'Every Friday afternoon, Meridian Pay’s Payment API slows down for merchants.',
        'Host metrics show database CPU hovering around 40%, leaving engineers guessing blindly. Is the database waiting on locks, disk reads, or hidden background work?',
        'Without inspecting PostgreSQL’s internal telemetry views, every key performance indicator stays blank.',
      ],
      callout: {
        kind: 'insight',
        text: 'A database can be completely stalled at 40% CPU. Idle CPU often means backends are blocked waiting on locks or disk I/O.',
      },
      metrics: { dbTimeMs: null, hit: null, ckptPct: null, waits: null },
      scene: scene(
        {
          api: api({ sub: 'Friday slowdown', tags: [tag('P99 slow', 'red')] }),
          admin: admin(),
          pgZone: pgZone(),
          backends: backends({ sub: '40% CPU · stalls', load: 0.4 }),
          buffers: buffers(),
          checkpointer: checkpointer(),
          telemetry: telemetry({
            label: 'Blind Dashboard',
            tone: 'slate',
            state: 'dim',
            sub: 'CPU 40% only',
            tags: [tag('no DB metrics', 'amber')],
          }),
          diagPanel: diagPanel('Host CPU vs DB Mystery', [
            '  Host CPU:  40%  (looks fine!)',
            '! Checkout:  slow every Friday',
            '# CPU, locks, or disk guilty?',
            '# Query stats views to see why',
          ]),
          disk: disk(),
        },
        {
          api2db: api2db(),
          adm2db: adm2db(),
          db2buf: db2buf(),
          buf2ckpt: buf2ckpt(),
          db2tel: db2tel({ label: 'CPU only', style: 'dashed', tone: 'slate' }),
          buf2disk: buf2disk(),
          ckpt2disk: ckpt2disk(),
        },
        [
          { path: ['api2db'], kind: 'sql', keys: ['A', 'B'], bounce: true, back: 'fail', rate: 1.8 },
          { path: ['adm2db'], kind: 'query', bounce: true, back: 'ack', rate: 0.3 },
          { path: ['db2buf', 'buf2disk'], kind: 'page', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Wait events',
      chapter: 'solution',
      title: 'Wait events expose what backends wait on',
      body: [
        'Query <code>pg_stat_activity</code> for <code>state</code>, <code>wait_event_type</code>, and <code>wait_event</code>. A <span class="term">wait event</span> in <code>pg_stat_activity</code> names the exact resource a paused backend waits on, separating CPU work from locks and disk I/O.',
        'An <code>active</code> backend with a null wait event burns CPU. Other rows expose <code>Lock: relation</code>, <code>LWLock: WALWrite</code>, and <code>IO: DataFileRead</code> waits (14 blocked here, illustrative).',
      ],
      callout: {
        kind: 'tip',
        text: 'Filter <code>pg_stat_activity</code> by <code>state != \'idle\'</code> first so idle pooled connections do not hide blocked queries.',
      },
      changes: [
        '~ Observability now queries pg_stat_activity',
        '+ Exposed 14 wait events (Lock, LWLock, IO)',
        '~ Panel shows live pg_stat_activity snapshot',
        '~ Blocked waits: 14',
      ],
      metrics: { dbTimeMs: null, hit: null, ckptPct: null, waits: { v: 14, tone: 'bad' } },
      scene: scene(
        {
          api: api({ sub: 'Friday slowdown', tags: [tag('waiting on DB', 'amber')] }),
          admin: admin(),
          pgZone: pgZone(),
          backends: backends({
            sub: '14 blocked · 40% CPU',
            load: 0.4,
            tags: [tag('Lock: relation', 'red')],
          }),
          buffers: buffers({ tags: [tag('IO: DataFileRead', 'amber')] }),
          checkpointer: checkpointer({ tags: [tag('LWLock: WALWrite', 'amber')] }),
          telemetry: telemetry({
            label: 'pg_stat_activity',
            sub: 'wait_event_type',
            tags: [tag('14 waiting', 'red')],
          }),
          diagPanel: diagPanel('pg_stat_activity (live)', [
            '> PID 104: active   (null → CPU)',
            '! PID 118: Lock     (relation)',
            '! PID 125: LWLock   (WALWrite)',
            '! PID 132: IO       (DataFileRead)',
            '# 14 stalled while CPU is 40%',
          ]),
          disk: disk({ tags: [tag('DataFileRead', 'amber')] }),
        },
        {
          api2db: api2db(),
          adm2db: adm2db(),
          db2buf: db2buf(),
          buf2ckpt: buf2ckpt(),
          db2tel: db2tel({ label: 'wait_event' }),
          buf2disk: buf2disk({ label: 'DataFileRead', tone: 'amber' }),
          ckpt2disk: ckpt2disk({ label: 'WALWrite', tone: 'amber' }),
        },
        [
          { path: ['api2db'], kind: 'sql', keys: ['A', 'B'], bounce: true, back: 'fail', rate: 1.8 },
          { path: ['db2buf', 'buf2disk'], kind: 'page', rate: 1.2 },
          { path: ['db2tel'], kind: 'meta', rate: 1.0 },
        ],
      ),
    },
    {
      short: 'Total vs max',
      chapter: 'technique',
      title: 'Sort pg_stat_statements by total_exec_time',
      body: [
        'Enable <code>pg_stat_statements</code> via <code>shared_preload_libraries</code> and set <code>track_io_timing = on</code> (off by default) to separate disk wait from CPU.',
        'Sort by <code>total_exec_time</code>, not <code>max_exec_time</code>: a 14 ms query at 50,000 calls/min burns 700 s/min (illustrative), beating a rare 3,000 ms report.',
      ],
      callout: {
        kind: 'insight',
        text: 'High-frequency medium queries silently consume the cluster. Fix top <code>total_exec_time</code> callers first, not once-an-hour outliers.',
      },
      changes: [
        '~ Observability reads pg_stat_statements + track_io_timing',
        '~ Top query time measured: 14 ms (50k/min)',
        '~ Panel ranks queries by total_exec_time',
      ],
      metrics: { dbTimeMs: { v: 14, tone: 'warn' }, hit: null, ckptPct: null, waits: { v: 14, tone: 'bad' } },
      scene: scene(
        {
          api: api({ sub: '14 ms · 50k/min', tags: [tag('700 s/min total!', 'red')] }),
          admin: admin({ sub: '3,000 ms · 1/hr' }),
          pgZone: pgZone(),
          backends: backends({
            sub: 'pg_stat_statements',
            load: 0.45,
            tags: [tag('track_io_timing=on', 'blue')],
          }),
          buffers: buffers({ tags: [tag('IO: DataFileRead', 'amber')] }),
          checkpointer: checkpointer({ tags: [tag('LWLock: WALWrite', 'amber')] }),
          telemetry: telemetry({
            label: 'pg_stat_statements',
            sub: 'sort total_exec_time',
            tags: [tag('#1: 14 ms × 50k', 'amber')],
          }),
          diagPanel: diagPanel('pg_stat_statements (1 min)', [
            '! api_bal: 14 ms × 50k → 700 s',
            '  report:  3,000 ms × 1 → 3 s',
            '# Sort total_exec_time, not max',
            '> track_io_timing = on (PG 17)',
          ]),
          disk: disk({ tags: [tag('DataFileRead', 'amber')] }),
        },
        {
          api2db: api2db({ label: '14 ms · 50k', tone: 'orange' }),
          adm2db: adm2db({ label: '3 s · 1/hr' }),
          db2buf: db2buf(),
          buf2ckpt: buf2ckpt(),
          db2tel: db2tel({ label: 'total_exec' }),
          buf2disk: buf2disk({ label: 'DataFileRead', tone: 'amber' }),
          ckpt2disk: ckpt2disk({ label: 'WALWrite', tone: 'amber' }),
        },
        [
          { path: ['api2db'], kind: 'sql', keys: ['A', 'B', 'C'], bounce: true, back: 'ack', rate: 3.0 },
          { path: ['adm2db'], kind: 'query', bounce: true, back: 'ack', rate: 0.3 },
          { path: ['db2buf', 'buf2disk'], kind: 'page', rate: 1.2 },
          { path: ['db2tel'], kind: 'meta', rate: 1.0 },
        ],
      ),
    },
    {
      short: 'Slow log',
      chapter: 'technique',
      title: 'Capture slow outliers without flooding logs',
      body: [
        '<code>pg_stat_statements</code> hides bind parameters, so add a slow-query log. A <span class="term">slow-query log</span> records SQL text, parameters, and timing whenever one statement exceeds <code>log_min_duration_statement</code> (default <code>-1 ms</code>).',
        'Setting <code>200 ms</code> captures the 3,000 ms report and <code>auto_explain</code> plan without flooding disk.',
      ],
      callout: {
        kind: 'tip',
        text: 'Never set <code>log_min_duration_statement = 0</code> in high-QPS production: logging every query saturates disk.',
      },
      changes: [
        '~ Slow-query log threshold configured (200 ms)',
        '~ Admin Report (3,000 ms) captured cleanly',
        '~ Panel shows log_min_duration_statement + auto_explain',
      ],
      metrics: { dbTimeMs: { v: 14, tone: 'warn' }, hit: null, ckptPct: null, waits: { v: 14, tone: 'bad' } },
      scene: scene(
        {
          api: api({ sub: '14 ms (< 200 ms)' }),
          admin: admin({ sub: '3,000 ms (logged!)', tags: [tag('captured + plan', 'amber')] }),
          pgZone: pgZone(),
          backends: backends({
            sub: 'slow log ≥ 200 ms',
            load: 0.45,
            tags: [tag('auto_explain', 'blue')],
          }),
          buffers: buffers({ tags: [tag('IO: DataFileRead', 'amber')] }),
          checkpointer: checkpointer({ tags: [tag('LWLock: WALWrite', 'amber')] }),
          telemetry: telemetry({
            label: 'Slow-Query Log',
            sub: 'threshold: 200 ms',
            tags: [tag('report logged', 'amber')],
          }),
          diagPanel: diagPanel('log_min_duration_statement', [
            '# default: -1 ms (disabled)',
            '> set to:  200 ms (safe)',
            '+ 3,000 ms report: SQL + params',
            '+ auto_explain: logs slow plan',
            '  14 ms API calls: skipped',
          ]),
          disk: disk({ tags: [tag('DataFileRead', 'amber')] }),
        },
        {
          api2db: api2db({ label: '14 ms · skip' }),
          adm2db: adm2db({ label: '3 s · log!', tone: 'amber' }),
          db2buf: db2buf(),
          buf2ckpt: buf2ckpt(),
          db2tel: db2tel({ label: '≥ 200 ms' }),
          buf2disk: buf2disk({ label: 'DataFileRead', tone: 'amber' }),
          ckpt2disk: ckpt2disk({ label: 'WALWrite', tone: 'amber' }),
        },
        [
          { path: ['api2db'], kind: 'sql', keys: ['A', 'B'], bounce: true, back: 'ack', rate: 2.5 },
          { path: ['adm2db', 'db2tel'], kind: 'query', rate: 0.5 },
          { path: ['db2buf', 'buf2disk'], kind: 'page', rate: 1.2 },
        ],
      ),
    },
    {
      short: 'Hit ratio',
      chapter: 'problem',
      title: 'Tiny shared_buffers drops cache hits to 78%',
      body: [
        'Inspect <code>pg_stat_database</code>, <code>pg_stat_io</code>, and <code>pg_buffercache</code> to trace <code>IO: DataFileRead</code> waits. The <span class="term">buffer cache hit ratio</span> measures the share of 8 KiB reads served from <code>shared_buffers</code> rather than disk (<code>blks_hit / (blks_hit + blks_read)</code>).',
        'With <code>shared_buffers</code> still at its <code>128 MiB</code> default on a 32 GiB host, hits sink from 99% to 78% (illustrative).',
      ],
      callout: {
        kind: 'warn',
        text: 'For hot OLTP workloads, a buffer hit below ~99% forces constant SSD reads and turns fast index lookups into <code>DataFileRead</code> waits.',
      },
      changes: [
        '~ shared_buffers flagged thrashing at 128 MiB default',
        '~ NVMe SSD overloaded by 22% page misses',
        '~ Buffer hit: 78%',
        '~ Panel shows pg_stat_database & pg_stat_io counters',
      ],
      metrics: { dbTimeMs: { v: 14, tone: 'warn' }, hit: { v: 78, tone: 'bad' }, ckptPct: null, waits: { v: 14, tone: 'bad' } },
      scene: scene(
        {
          api: api({ sub: '14 ms · 50k/min', tags: [tag('slow on disk', 'red')] }),
          admin: admin(),
          pgZone: pgZone(),
          backends: backends({
            sub: 'DataFileRead waits',
            load: 0.45,
            tags: [tag('14 waiting', 'red')],
          }),
          buffers: buffers({
            sub: '128 MiB default!',
            state: 'hot',
            load: 0.96,
            tags: [tag('78% hit · thrash', 'red')],
          }),
          checkpointer: checkpointer(),
          telemetry: telemetry({
            label: 'pg_stat_database',
            sub: 'pg_stat_io + cache',
            tags: [tag('78% hit alarm', 'red')],
          }),
          diagPanel: diagPanel('Buffer hit ratio (32 GiB RAM)', [
            '! hit = blks_hit/(hit + read)',
            '! OLTP hit: 99% → 78% (low!)',
            '! shared_buffers: 128 MiB def',
            '! 22% misses → DataFileRead',
            '# pg_buffercache shows eviction',
          ]),
          disk: disk({
            state: 'hot',
            load: 0.85,
            sub: '22% SSD read flood',
            tags: [tag('DataFileRead!', 'red')],
          }),
        },
        {
          api2db: api2db({ label: '14 ms', tone: 'orange' }),
          adm2db: adm2db(),
          db2buf: db2buf({ label: '78% hit', tone: 'red' }),
          buf2ckpt: buf2ckpt(),
          db2tel: db2tel({ label: 'blks_read ↑' }),
          buf2disk: buf2disk({ label: '22% misses!', tone: 'red' }),
          ckpt2disk: ckpt2disk(),
        },
        [
          { path: ['api2db'], kind: 'sql', keys: ['A', 'B'], bounce: true, back: 'ack', rate: 2.5 },
          { path: ['db2buf', 'buf2disk'], kind: 'page', keys: ['A', 'B', 'C'], rate: 2.8 },
          { path: ['db2tel'], kind: 'meta', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Memory knobs',
      chapter: 'solution',
      title: 'Right-size shared_buffers and memory hints',
      body: [
        'Raise <code>shared_buffers</code> from 128 MiB to 8 GiB (~25% of 32 GiB RAM), leaving room for OS cache. Raise <code>effective_cache_size</code> from 4 GiB to 24 GiB as a planner hint.',
        'Raise <code>work_mem</code> (4 MiB → 16 MiB) and <code>maintenance_work_mem</code> (64 MiB → 512 MiB). Buffer hit jumps to 99%, dropping top query time to 2 ms.',
      ],
      callout: {
        kind: 'tip',
        text: '<code>effective_cache_size</code> allocates zero bytes: it only tells the query planner how much total RAM caches disk pages.',
      },
      changes: [
        '~ shared_buffers raised 128 MiB → 8 GiB',
        '~ NVMe SSD DataFileRead misses drop to 1%',
        '~ Buffer hit 78 → 99%',
        '~ Top query time 14 → 2 ms',
        '~ Blocked waits 14 → 6',
      ],
      metrics: { dbTimeMs: { v: 2, tone: 'good' }, hit: { v: 99, tone: 'good' }, ckptPct: null, waits: { v: 6, tone: 'warn' } },
      scene: scene(
        {
          api: api({ sub: '2 ms · 50k/min', tags: [tag('DataFileRead gone', 'green')] }),
          admin: admin(),
          pgZone: pgZone(),
          backends: backends({
            sub: '6 WAL/lock waits',
            load: 0.38,
            tags: [tag('work_mem 16 MiB', 'blue')],
          }),
          buffers: buffers({
            sub: '8 GiB (25% of 32 GiB)',
            load: 0.44,
            tags: [tag('99% hit', 'green')],
          }),
          checkpointer: checkpointer({ tags: [tag('6 WAL waits left', 'amber')] }),
          telemetry: telemetry({
            label: 'pg_stat_database',
            sub: 'hit ratio recovered',
            tags: [tag('99% hit', 'green')],
          }),
          diagPanel: diagPanel('Core memory tuning (32 GiB)', [
            '+ shared_buffers: 128 MiB → 8 GiB',
            '+ effective_cache_size: 4 → 24 GiB',
            '+ work_mem: 4 MiB → 16 MiB',
            '+ maintenance_work_mem: 64→512 MiB',
            '# leaves RAM for OS page cache',
          ]),
          disk: disk({
            load: 0.25,
            sub: '1% misses · calm reads',
            tags: [tag('99% RAM hit', 'green')],
          }),
        },
        {
          api2db: api2db({ label: '2 ms', tone: 'green' }),
          adm2db: adm2db(),
          db2buf: db2buf({ label: '99% hit' }),
          buf2ckpt: buf2ckpt(),
          db2tel: db2tel({ label: 'hit 99%' }),
          buf2disk: buf2disk({ label: '1% miss' }),
          ckpt2disk: ckpt2disk(),
        },
        [
          { path: ['api2db'], kind: 'sql', keys: ['A', 'B', 'C'], bounce: true, back: 'ack', rate: 2.4 },
          { path: ['db2buf'], kind: 'page', keys: ['A', 'B'], rate: 1.0 },
          { path: ['buf2disk'], kind: 'page', rate: 0.3 },
          { path: ['db2tel'], kind: 'meta', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Ckpt storm',
      chapter: 'problem',
      title: 'Small max_wal_size triggers checkpoint storms',
      body: [
        'Query PostgreSQL 17’s <code>pg_stat_checkpointer</code> view: <code>max_wal_size</code> stayed at <code>1024 MiB</code> (<code>checkpoint_timeout = 300 s</code>), so writes fill WAL every 45 s and trigger <code>num_requested</code> checkpoints.',
        'A <span class="term">checkpoint storm</span> occurs when rapid writes exhaust <code>max_wal_size</code>, forcing back-to-back checkpoints and <code>full_page_writes</code> bursts that flood disk I/O.',
      ],
      callout: {
        kind: 'warn',
        text: 'With <code>full_page_writes = on</code>, frequent checkpoints force full 8 KiB page images into WAL repeatedly, spiking disk I/O to 72%.',
      },
      changes: [
        '~ Checkpointer overloaded by requested checkpoints',
        '~ NVMe SSD hit by 72% checkpoint I/O burst',
        '+ Checkpoint I/O: 72%',
        '~ Top query time 2 → 18 ms',
        '~ Blocked waits 6 → 11 (WALWrite)',
      ],
      metrics: { dbTimeMs: { v: 18, tone: 'bad' }, hit: { v: 99, tone: 'good' }, ckptPct: { v: 72, tone: 'bad' }, waits: { v: 11, tone: 'bad' } },
      scene: scene(
        {
          api: api({ sub: 'write stalls 18 ms', tags: [tag('WALWrite stall', 'red')] }),
          admin: admin(),
          pgZone: pgZone(),
          backends: backends({
            sub: 'LWLock: WALWrite',
            load: 0.52,
            tags: [tag('11 waiting', 'red')],
          }),
          buffers: buffers({
            sub: '8 GiB (25% of 32 GiB)',
            load: 0.44,
            tags: [tag('99% hit', 'green')],
          }),
          checkpointer: checkpointer({
            sub: 'requested every 45 s!',
            state: 'hot',
            load: 0.94,
            tags: [tag('storm · 72% I/O', 'red')],
          }),
          telemetry: telemetry({
            label: 'pg_stat_checkpointer',
            sub: 'PG 17 checkpointer view',
            tags: [tag('ckpt storm!', 'red')],
          }),
          diagPanel: diagPanel('pg_stat_checkpointer (PG 17)', [
            '! max_wal_size: 1024 MiB default',
            '! checkpoint_timeout: 300 s',
            '! num_requested >> num_timed',
            '! full_page_writes burst: 72%',
            '# 45 s WAL fill forces ckpt',
          ]),
          disk: disk({
            state: 'hot',
            load: 0.9,
            sub: '72% checkpoint I/O',
            tags: [tag('FPW I/O burst', 'red')],
          }),
        },
        {
          api2db: api2db({ label: '18 ms', tone: 'red' }),
          adm2db: adm2db(),
          db2buf: db2buf({ label: '99% hit' }),
          buf2ckpt: buf2ckpt({ label: 'dirty flood', tone: 'red' }),
          db2tel: db2tel({ label: 'num_req ↑' }),
          buf2disk: buf2disk({ label: '1% miss' }),
          ckpt2disk: ckpt2disk({ label: '72% burst!', tone: 'red' }),
        },
        [
          { path: ['api2db'], kind: 'sql', keys: ['A', 'B'], bounce: true, back: 'fail', rate: 2.0 },
          { path: ['buf2ckpt', 'ckpt2disk'], kind: 'wal', rate: 3.0 },
          { path: ['ckpt2disk'], kind: 'page', rate: 2.2 },
          { path: ['db2tel'], kind: 'meta', rate: 1.0 },
        ],
      ),
    },
    {
      short: 'Smooth ckpts',
      chapter: 'solution',
      title: 'Stretch max_wal_size to smooth checkpoint I/O',
      body: [
        'Raise <code>max_wal_size</code> (1024 → 8192 MiB) and <code>checkpoint_timeout</code> (300 → 900 s), keeping <code>checkpoint_completion_target = 0.9</code> (default).',
        'Checkpointer now trickles dirty pages across 810 s while the background writer (<code>pg_stat_bgwriter</code>) handles ongoing LRU cleaning. Checkpoint I/O drops from 72% to 12%, clearing WAL waits.',
      ],
      callout: {
        kind: 'tip',
        text: 'Watch <code>pg_stat_checkpointer</code> until almost every checkpoint is <code>num_timed</code> rather than <code>num_requested</code>.',
      },
      changes: [
        '~ Checkpointer paced smoothly (max_wal_size 8192 MiB)',
        '~ NVMe SSD cooled from 72% burst to 12% steady I/O',
        '~ Checkpoint I/O 72 → 12%',
        '~ Top query time 18 → 2 ms',
        '~ Blocked waits 11 → 0',
      ],
      metrics: { dbTimeMs: { v: 2, tone: 'good' }, hit: { v: 99, tone: 'good' }, ckptPct: { v: 12, tone: 'good' }, waits: { v: 0, tone: 'good' } },
      scene: scene(
        {
          api: api({ sub: '2 ms · smooth P99', tags: [tag('steady writes', 'green')] }),
          admin: admin(),
          pgZone: pgZone(),
          backends: backends({
            sub: '0 blocked · calm',
            load: 0.35,
            tags: [tag('WALWrite clear', 'green')],
          }),
          buffers: buffers({
            sub: '8 GiB (25% of 32 GiB)',
            load: 0.42,
            tags: [tag('99% hit', 'green')],
          }),
          checkpointer: checkpointer({
            sub: '900 s · target 0.9',
            load: 0.16,
            tags: [tag('num_timed only', 'green')],
          }),
          telemetry: telemetry({
            label: 'pg_stat_checkpointer',
            sub: 'timed checkpoints',
            tags: [tag('12% ckpt I/O', 'green')],
          }),
          diagPanel: diagPanel('Tuned WAL & checkpoints', [
            '+ max_wal_size: 1024 → 8192 MiB',
            '+ checkpoint_timeout: 300 → 900 s',
            '+ completion_target: 0.9 (def)',
            '+ ckpt I/O: 72% → 12%, waits: 0',
            '# pg_stat_bgwriter + checkpointer',
          ]),
          disk: disk({
            load: 0.2,
            sub: '12% checkpoint I/O',
            tags: [tag('paced trickle', 'green')],
          }),
        },
        {
          api2db: api2db({ label: '2 ms', tone: 'green' }),
          adm2db: adm2db(),
          db2buf: db2buf({ label: '99% hit' }),
          buf2ckpt: buf2ckpt({ label: 'trickle' }),
          db2tel: db2tel({ label: 'num_timed' }),
          buf2disk: buf2disk({ label: '1% miss' }),
          ckpt2disk: ckpt2disk({ label: '12% paced' }),
        },
        [
          { path: ['api2db'], kind: 'sql', keys: ['A', 'B', 'C'], bounce: true, back: 'ack', rate: 2.3 },
          { path: ['db2buf'], kind: 'page', keys: ['A', 'B'], rate: 1.0 },
          { path: ['buf2ckpt', 'ckpt2disk'], kind: 'wal', rate: 0.6 },
          { path: ['db2tel'], kind: 'meta', rate: 0.8 },
        ],
      ),
    },
    {
      short: '4 Signals',
      chapter: 'technique',
      title: 'Monitor the four golden database signals',
      body: [
        'Once waits and storms settle, alert on four golden PostgreSQL 17 signals instead of host CPU alone.',
        '<ul><li><b>Waits:</b> count active versus blocked or <code>idle in transaction</code> sessions in <code>pg_stat_activity</code>.</li><li><b>I/O:</b> watch hit ratio and read timing in <code>pg_stat_database</code> and <code>pg_stat_io</code>.</li><li><b>WAL/Lag:</b> track <code>num_requested</code> checkpoints in <code>pg_stat_checkpointer</code> plus lag in <code>pg_stat_replication</code> and <code>pg_replication_slots</code>.</li><li><b>Locks &amp; bloat:</b> monitor lock chains in <code>pg_locks</code> and dead tuples in <code>pg_stat_user_tables</code>.</li></ul>',
      ],
      callout: {
        kind: 'insight',
        text: 'Alert on wait queues, low hit ratios, retained slots, and bloat instead of CPU%.',
      },
      changes: [
        '~ Observability consolidated into 4 Golden Signals',
        '~ Panel lists all four PG 17 signal views',
      ],
      metrics: { dbTimeMs: { v: 2, tone: 'good' }, hit: { v: 99, tone: 'good' }, ckptPct: { v: 12, tone: 'good' }, waits: { v: 0, tone: 'good' } },
      scene: goldenSignalsScene('4 Golden DB Signals (PG 17)', [
        '1. Conns/Wait: pg_stat_activity',
        '2. Buffer/IO:  pg_stat_io + hit %',
        '3. WAL/Lag:    checkpointer / repl',
        '4. Locks/Dead: pg_locks + tables',
        '# Watch pg_replication_slots lag',
      ]),
    },
    {
      short: 'Tuning traps',
      chapter: 'tradeoff',
      title: 'Avoid shotgun knobs and fix SQL first',
      body: [
        'Shotgun tuning causes outages. Setting <code>shared_buffers</code> to 80% of RAM double-buffers pages and starves the OS filesystem cache.',
        'Huge global <code>work_mem</code> multiplies per active sort or hash, risking Linux OOM crashes under load spikes.',
        'Knobs cannot rescue a missing index or N+1 loop: audit <code>pg_stat_statements</code> and fix SQL first.',
      ],
      callout: {
        kind: 'warn',
        text: 'Check <code>pg_settings</code> for boot defaults and apply large <code>work_mem</code> overrides per role or transaction (<code>SET LOCAL work_mem</code>) instead of globally.',
      },
      changes: [
        '~ Warning tags highlight 3 common tuning traps',
        '~ Panel contrasts safe bounds vs OOM / SQL traps',
      ],
      metrics: { dbTimeMs: { v: 2, tone: 'good' }, hit: { v: 99, tone: 'good' }, ckptPct: { v: 12, tone: 'good' }, waits: { v: 0, tone: 'good' } },
      scene: goldenSignalsScene(
        'Three common tuning traps',
        [
          '! shared_buffers 80% starves OS',
          '! huge global work_mem → OOM!',
          '! knobs cannot fix missing index',
          '> Check pg_stat_statements first',
          '# Audit defaults via pg_settings',
        ],
        {
          api: { tags: [tag('fix N+1 / index 1st', 'amber')] },
          backends: { tags: [tag('work_mem × conns!', 'amber')] },
          buffers: { tags: [tag('never 80% RAM!', 'amber')] },
          telemetry: { tags: [tag('fix SQL before GUCs', 'amber')] },
        },
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Monitoring, slow queries, and core tuning summed up',
      body: [
        '<ul class="takeaways">' +
          '<li>A <b>wait event</b> in <code>pg_stat_activity</code> separates active CPU work from <code>Lock</code>, <code>LWLock</code>, and <code>IO: DataFileRead</code> stalls when CPU looks idle.</li>' +
          '<li>Sort <code>pg_stat_statements</code> by <code>total_exec_time</code> with <code>track_io_timing = on</code>; pair with a <b>slow-query log</b> (<code>log_min_duration_statement</code>) for exact outliers.</li>' +
          '<li>Watch <b>buffer cache hit ratio</b> in <code>pg_stat_database</code> and <code>pg_stat_io</code>; tune <code>shared_buffers</code> (~25% RAM), <code>effective_cache_size</code>, <code>work_mem</code>, and <code>maintenance_work_mem</code>.</li>' +
          '<li>Inspect PostgreSQL 17’s <code>pg_stat_checkpointer</code> to stop <b>checkpoint storms</b> by raising <code>max_wal_size</code> and <code>checkpoint_timeout</code> around <code>checkpoint_completion_target = 0.9</code>.</li>' +
          '<li>Track the four golden signals and always fix missing indexes or N+1 SQL before tweaking server knobs.</li>' +
          '</ul>',
      ],
      callout: {
        kind: 'next',
        text: 'Next up: <b>Database Security, Encryption &amp; Multi-Tenancy</b>. Locking down roles, network auth, encryption keys, and noisy multi-tenant neighbors.',
      },
      changes: [
        '~ Restored healthy 4 Golden DB Signals view',
      ],
      metrics: { dbTimeMs: { v: 2, tone: 'good' }, hit: { v: 99, tone: 'good' }, ckptPct: { v: 12, tone: 'good' }, waits: { v: 0, tone: 'good' } },
      scene: goldenSignalsScene('4 Golden DB Signals (PG 17)', [
        '1. Conns/Wait: pg_stat_activity',
        '2. Buffer/IO:  pg_stat_io + hit %',
        '3. WAL/Lag:    checkpointer / repl',
        '4. Locks/Dead: pg_locks + tables',
        '# Watch pg_replication_slots lag',
      ]),
    },
  ],
};
