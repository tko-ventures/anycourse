import { box, log, zone, panel, link, tag, mark, scene } from '../../../engine/kit.js';

// Shared Meridian Pay cast (icons & tones fixed per notes/databases/plan.md).
const workers = (o = {}) =>
  box(94, 114, 'Checkout Workers', {
    icon: 'service',
    tone: 'blue',
    w: 172,
    sub: '20 steady conns',
    ...o,
  });

const api = (o = {}) =>
  box(o.x ?? 92, o.y ?? 114, o.label ?? 'Payment API', {
    icon: 'card',
    tone: 'orange',
    w: o.w ?? 172,
    sub: o.sub ?? '500 pods × 4 = 2,000',
    ...o,
  });

const waiting = (o = {}) =>
  box(92, 250, o.label ?? 'Client #21+', {
    icon: 'users',
    tone: 'slate',
    w: 172,
    sub: o.sub ?? '1,980 stalled!',
    ...o,
  });

const poolZone = (o = {}) =>
  zone(362, 245, 236, 420, 'PgBouncer', {
    tone: 'blue',
    sub: '~2 KiB per client',
    ...o,
  });

const pooler = (o = {}) =>
  box(362, 114, o.label ?? 'Connection Pool', {
    icon: 'controller',
    tone: 'blue',
    w: 212,
    sub: o.sub ?? 'queues 2,000 → 20',
    ...o,
  });

const waitQueue = (o = {}) =>
  log(362, 250, 'wait queue', {
    labelAt: 'top',
    slots: 5,
    to: 5,
    offsets: false,
    tone: 'amber',
    ...o,
  });

const hostZone = (o = {}) =>
  zone(o.x ?? 656, 245, o.w ?? 264, 420, 'PostgreSQL 17.12', {
    tone: 'violet',
    sub: o.sub ?? '8 cores · 32 GiB',
    ...o,
  });

const pg = (o = {}) =>
  box(o.x ?? 656, 114, 'PostgreSQL 17.12', {
    icon: 'db',
    tone: 'violet',
    w: o.w ?? 236,
    sub: o.sub ?? 'max_connections = 100',
    ...o,
  });

const serverSlots = (o = {}) =>
  log(o.x ?? 656, 250, 'backend slots', {
    labelAt: 'top',
    slots: 6,
    to: 6,
    offsets: false,
    tone: 'violet',
    ...o,
  });

const ram = (o = {}) =>
  box(o.x ?? 656, o.y ?? 376, o.label ?? 'Server RAM & CPU', {
    icon: 'layers',
    tone: o.tone ?? 'teal',
    w: o.w ?? 236,
    sub: o.sub ?? '20 procs · ~200 MiB',
    ...o,
  });

const tunedScene = scene(
  {
    api: api({ sub: '500 pods × 1 = 500' }),
    poolZone: poolZone({ sub: 'burst + small pools' }),
    pooler: pooler({ sub: 'txn mode · pool = 16', tags: [tag('measured queue', 'green')] }),
    waitQueue: waitQueue({
      cells: { 0: 'hot', '1-4': 'gone' },
      sub: 'brief burst slot only',
    }),
    poolCfg: panel(
      362,
      376,
      'Sizing & pg_stat_activity',
      [
        '> default_pool_size = 16',
        '> reserve_pool_size = 4',
        '+ app pools: 4 → 1 / pod',
        '+ ~2× cores + spindles',
        '# check active vs idle',
      ],
      { w: 220 },
    ),
    hostZone: hostZone({ sub: '8 cores · NVMe' }),
    pg: pg({ sub: '16 active · pg_stat_activity', load: 0.52 }),
    serverSlots: serverSlots({
      cells: { '0-3': 'hot', '4-5': 'open' },
      sub: '16 steady + 4 burst slots',
    }),
    ram: ram({
      sub: '16 procs · ~160 MiB · 6 ms',
      load: 0.34,
      tags: [tag('no thrash', 'green')],
    }),
  },
  {
    api2pool: link('api', 'pooler', { label: '500 conns', fromSide: 'r', toSide: 'l', mid: 0.48 }),
    pool2pg: link('pooler', 'pg', { label: '16 + 4', fromSide: 'r', toSide: 'l', mid: 0.5, tone: 'green' }),
  },
  [
    { path: ['api2pool', 'pool2pg'], kind: 'sql', keys: ['A', 'B', 'C', 'D'], bounce: true, back: 'ack', rate: 2.6 },
  ],
);

export default {
  id: 'connection-pooling',
  title: 'Connections, Memory & Poolers (PgBouncer)',
  summary: 'Why thousands of direct connections exhaust RAM and CPU, and how PgBouncer transaction pooling fixes it.',
  minutes: 10,
  level: 'intermediate',
  metrics: [
    { key: 'clients', label: 'Client conns' },
    { key: 'backends', label: 'Server procs', better: 'lower' },
    { key: 'ramMb', label: 'RAM used', unit: 'MiB', better: 'lower' },
    { key: 'p99Ms', label: 'P99 latency', unit: 'ms', better: 'lower' },
  ],
  legend: [
    ['sql', 'SQL query / txn'],
    ['ack', 'response'],
    ['txn', 'pinned / queued'],
    ['fail', 'rejected / error'],
  ],
  goals: [
    { text: 'Why serverless spikes hit max_connections', step: 2 },
    { text: 'Why raising max_connections forks backend processes that exhaust RAM and CPU', step: 3 },
    { text: 'Why queueing outside beats thrashing active backends', step: 4 },
    { text: 'Why session pooling stalls idle serverless sockets', step: 6 },
    { text: 'How transaction pooling shares backends per transaction and breaks session state', step: 7 },
    { text: 'How to size server pools using cores, IOPS, and pg_stat_activity', step: 9 },
  ],
  quiz: [
    {
      q: 'During a surge, 500 serverless pods open 2,000 connections and hit <code>max_connections = 100</code>. An engineer raises <code>max_connections</code> to <code>2,500</code>, and P99 latency jumps from 6 ms to 420 ms. Why?',
      options: [
        'PostgreSQL switches extra connections into read-only mode that waits on vacuum',
        'Raising max_connections forces sequential scans across every table in shared_buffers',
        '2,000 backend processes exhaust RAM and thrash CPU context switches across 8 cores',
        'PgBouncer blocks all client sockets whenever PostgreSQL holds over 100 sessions',
      ],
      answer: 2,
      why: 'Every PostgreSQL client connection forks an OS backend process with private memory and <code>work_mem</code> allocations. Running 2,000 processes across 8 cores saturates RAM and wastes CPU on context switches.',
    },
    {
      q: 'Meridian Pay adds PgBouncer with <code>max_client_conn = 2000</code> and <code>default_pool_size = 20</code>, leaving <code>pool_mode</code> at its compiled default (<code>session</code>). Idle pods still stall Client #21. Why?',
      options: [
        'Session pooling pins one backend process per TCP socket until the client disconnects',
        'Session pooling runs a full reset scan before Client #21 can send any query',
        'Default pool size limits PgBouncer itself to 20 total client TCP connections',
        'PostgreSQL ignores default_pool_size unless reserve_pool_size matches max_client_conn',
      ],
      answer: 0,
      why: 'In <code>session</code> mode, an idle serverless connection keeps its assigned backend process pinned between HTTP requests. Once 20 pods hold slots open, the 21st client waits even when no SQL is running.',
    },
    {
      q: 'Switching PgBouncer to <code>pool_mode = transaction</code> lets 20 backends serve 2,000 mostly idle Payment API connections at 8 ms P99 latency. How does it achieve that?',
      options: [
        'It merges all 2,000 client statements into one shared global write transaction',
        'It caches SQL result rows inside PgBouncer so SELECT queries skip PostgreSQL',
        'It converts each PostgreSQL backend process into a shared multithreaded worker',
        'It loans a backend only during a transaction, freeing it on COMMIT or ROLLBACK',
      ],
      answer: 3,
      why: 'Transaction pooling assigns a server backend only while a transaction executes. As soon as <code>COMMIT</code> or <code>ROLLBACK</code> completes, the backend returns to the pool for another waiting client.',
    },
    {
      q: 'After enabling <code>pool_mode = transaction</code>, a reporting job runs <code>SET work_mem</code> and <code>CREATE TEMP TABLE</code>, then fails intermittently on later statements. What went wrong?',
      options: [
        'Transaction pooling disables work_mem allocations inside every PostgreSQL backend',
        'Consecutive transactions can land on different backends, leaking or losing session state',
        'PgBouncer converts every CREATE TEMP TABLE command into an unlogged heap table',
        'PostgreSQL rejects SET commands whenever max_client_conn exceeds max_connections',
      ],
      answer: 1,
      why: 'Because each transaction can run on a different backend process, session-scoped state like <code>SET</code> GUCs, temporary tables, <code>LISTEN</code>/<code>NOTIFY</code>, and advisory session locks cannot follow a client across transactions.',
    },
    {
      q: 'An 8-core SSD PostgreSQL host still shows context-switch spikes and <code>idle in transaction</code> waits in <code>pg_stat_activity</code> behind PgBouncer. Which change helps most?',
      options: [
        'Raise default_pool_size to 500 so every serverless pod keeps a warm backend',
        'Grow per-container local pools from 4 to 20 so clients never queue in PgBouncer',
        'Size server pools near core and IOPS headroom, shrink app pools, and measure waits',
        'Set max_db_connections to 2000 while keeping pool_mode at session for compatibility',
      ],
      answer: 2,
      why: 'Adding more active backends past CPU and I/O capacity increases contention instead of throughput. Shrinking oversized app-side pools and sizing PgBouncer around <code>~2× cores + spindles</code> while inspecting <code>pg_stat_activity</code> avoids idle hoarding.',
    },
  ],
  steps: [
    {
      short: 'Steady',
      chapter: 'setup',
      title: 'Twenty steady workers connect straight to PostgreSQL',
      body: [
        'Meridian Pay starts with 20 steady Checkout workers, each opening one direct TCP connection straight to PostgreSQL 17.12.',
        'Out of the box, PostgreSQL defaults <code>max_connections</code> to <code>100</code>. With just 20 server procs active, memory stays near 200 MiB (illustrative) and P99 latency holds at a crisp 6 ms (illustrative).',
      ],
      callout: {
        kind: 'tip',
        text: 'Direct connections feel harmless when a small, fixed fleet of workers talks to one database.',
      },
      metrics: { clients: 20, backends: 20, ramMb: 200, p99Ms: 6 },
      scene: scene(
        {
          workers: workers(),
          hostZone: hostZone({ x: 622, w: 328, sub: '8 cores · 32 GiB RAM' }),
          pg: pg({ x: 622, w: 268, sub: 'max_connections = 100 (default)', load: 0.2 }),
          ram: ram({ x: 622, w: 268, y: 242, sub: '20 procs · ~200 MiB (illus.)', load: 0.16 }),
          infoPanel: panel(
            622,
            378,
            'Healthy direct baseline',
            [
              '+ 20 client conns = 20 procs',
              '+ ~10 MiB RAM each (illus.)',
              '+ 8 CPU cores mostly idle',
              '# max_connections = 100 default',
            ],
            { w: 288 },
          ),
        },
        {
          c2pg: link('workers', 'pg', { label: '20 direct conns', fromSide: 'r', toSide: 'l' }),
          pg2ram: link('pg', 'ram', { label: 'forks 20', fromSide: 'b', toSide: 't', heads: 'none', tone: 'teal' }),
        },
        [
          { path: ['c2pg'], kind: 'sql', keys: ['A', 'B', 'C'], bounce: true, back: 'ack', rate: 1.2 },
        ],
      ),
    },
    {
      short: 'Spike',
      chapter: 'problem',
      title: 'A serverless spike hits max_connections',
      body: [
        'During a flash sale, Meridian Pay replaces its steady workers with 500 serverless Payment API containers, each keeping a 4-connection local pool.',
        'That opens 500 × 4 = 2,000 client connections at once. PostgreSQL defaults <code>max_connections</code> to <code>100</code> and reserves 3 slots via <code>superuser_reserved_connections</code>. Past 97 app slots, non-superusers hit <code>FATAL: remaining connection slots are reserved...</code> (or <code>too many clients already</code> at 100).',
      ],
      callout: {
        kind: 'warn',
        text: 'Even idle serverless containers hold local pool sockets open, exhausting server slots before real query volume peaks.',
      },
      changes: [
        '− Checkout Workers',
        '+ Payment API (500 pods × 4 = 2,000)',
        '~ Client conns 20 → 2,000',
        '~ Server procs 20 → 100 (limit hit)',
        '~ RAM used 200 → 1,000 MiB',
        '~ P99 latency 6 → 180 ms',
      ],
      metrics: {
        clients: 2000,
        backends: { v: 100, tone: 'bad' },
        ramMb: { v: 1000, tone: 'bad' },
        p99Ms: { v: 180, tone: 'bad' },
      },
      scene: scene(
        {
          api: api({
            x: 94,
            y: 114,
            w: 172,
            sub: '500 pods × 4 = 2,000',
            tags: [tag('FATAL rejected!', 'red')],
          }),
          hostZone: hostZone({ x: 622, w: 328, sub: '8 cores · 32 GiB RAM' }),
          pg: pg({
            x: 622,
            w: 268,
            state: 'hot',
            load: 1,
            sub: '100 / 100 slots full!',
          }),
          ram: ram({
            x: 622,
            w: 268,
            y: 242,
            tone: 'red',
            load: 0.45,
            sub: '100 procs · ~1,000 MiB',
            tags: [tag('97 app + 3 admin', 'amber')],
          }),
          infoPanel: panel(
            622,
            378,
            'max_connections = 100 hit',
            [
              '! 500 × 4 = 2,000 client conns',
              '! superuser_reserved_connections=3',
              '! FATAL: reserved / too many',
              '# retries push P99 to 180 ms',
            ],
            { w: 288 },
          ),
        },
        {
          c2pg: link('api', 'pg', { label: '2,000 > 100 cap', fromSide: 'r', toSide: 'l', style: 'fail', tone: 'red', labelAt: 0.28 }),
          pg2ram: link('pg', 'ram', { label: 'capped at 100', fromSide: 'b', toSide: 't', heads: 'none', tone: 'red' }),
        },
        [
          { path: ['c2pg'], kind: 'fail', rate: 2.5 },
        ],
      ),
    },
    {
      short: 'Max 2,500',
      chapter: 'problem',
      title: 'Raising max_connections to 2,500 thrashes RAM and CPU',
      body: [
        'To stop rejections, someone bumps <code>max_connections</code> to <code>2,500</code>. Each PostgreSQL connection forks an OS <span class="term">backend process</span> with private RAM, unlike MySQL InnoDB’s thread-per-connection model (though both pay memory and context-switch costs).',
        'Now 2,000 procs × 10 MiB = 20,000 MiB of base RAM (illustrative), plus <code>work_mem</code> (4 MiB default) per active sort. Fighting over 8 CPU cores drives P99 latency to 420 ms (illustrative).',
      ],
      callout: {
        kind: 'warn',
        text: 'Raising <code>max_connections</code> trades crisp connection errors for an OOM kill risk and severe CPU thrashing.',
      },
      changes: [
        '~ max_connections raised 100 → 2,500',
        '~ Server procs 100 → 2,000',
        '~ RAM used 1,000 → 20,000 MiB',
        '~ P99 latency 180 → 420 ms',
      ],
      metrics: {
        clients: 2000,
        backends: { v: 2000, tone: 'bad' },
        ramMb: { v: 20000, tone: 'bad' },
        p99Ms: { v: 420, tone: 'bad' },
      },
      scene: scene(
        {
          api: api({
            x: 94,
            y: 114,
            w: 172,
            sub: '500 pods × 4 = 2,000',
            tags: [tag('all 2,000 open', 'amber')],
          }),
          hostZone: hostZone({ x: 622, w: 328, sub: '8 cores · thrashing!' }),
          pg: pg({
            x: 622,
            w: 268,
            state: 'hot',
            load: 1,
            sub: 'max_connections = 2500',
          }),
          ram: ram({
            x: 622,
            w: 268,
            y: 242,
            tone: 'red',
            state: 'hot',
            load: 0.96,
            sub: '20,000 MiB · CPU thrash!',
            tags: [tag('OOM & ctx switch', 'red')],
          }),
          infoPanel: panel(
            622,
            378,
            'Process-per-conn collapse',
            [
              '! 2,000 × ~10 MiB = 20,000 MiB',
              '! + work_mem (4 MiB) per sort',
              '! 2,000 procs fight 8 cores',
              '# MySQL threads still thrash',
            ],
            { w: 288 },
          ),
        },
        {
          c2pg: link('api', 'pg', { label: '2,000 active conns', fromSide: 'r', toSide: 'l', tone: 'red' }),
          pg2ram: link('pg', 'ram', { label: 'forks 2,000', fromSide: 'b', toSide: 't', heads: 'none', tone: 'red' }),
        },
        [
          { path: ['c2pg'], kind: 'sql', keys: ['A', 'B', 'C', 'D'], rate: 3.4 },
          { path: ['c2pg'], kind: 'txn', rate: 2.2 },
        ],
      ),
    },
    {
      short: 'Queueing',
      chapter: 'insight',
      title: 'Queueing outside beats thrashing 2,000 active backends',
      body: [
        'Running more active backend processes past CPU core and NVMe I/O saturation never finishes SQL faster. Instead, 2,000 active processes contend on CPU scheduler slices, buffer pool pins, and lock queues.',
        'Keep active backends near 16 to 40 on an 8-core host and place extra callers in a fast queue. That preserves cache locality and stops context-switch thrashing.',
      ],
      callout: {
        kind: 'insight',
        text: 'A short in-memory wait queue feeding 20 fast backends finishes a burst far sooner than 2,000 processes fighting for 8 cores.',
      },
      changes: [
        '+ Queueing vs thrashing comparison',
      ],
      metrics: {
        clients: 2000,
        backends: { v: 2000, tone: 'bad' },
        ramMb: { v: 20000, tone: 'bad' },
        p99Ms: { v: 420, tone: 'bad' },
      },
      scene: scene(
        {
          api: api({
            x: 94,
            y: 114,
            w: 172,
            sub: '500 pods × 4 = 2,000',
            tags: [tag('needs admission gate', 'amber')],
          }),
          queuePanel: panel(
            216,
            356,
            'Queueing vs thrashing (8-core host)',
            [
              '! 2,000 active → CPU & lock thrash',
              '! context switches waste core time',
              '+ ~16–40 active → full CPU + IOPS',
              '+ fast wait queue avoids thrashing',
              '# bound backends, never the queue',
            ],
            { w: 376 },
          ),
          hostZone: hostZone({ x: 622, w: 328, sub: '8 cores · saturated!' }),
          pg: pg({
            x: 622,
            w: 268,
            state: 'hot',
            load: 1,
            sub: '2,000 backends contending',
          }),
          ram: ram({
            x: 622,
            w: 268,
            y: 242,
            tone: 'red',
            state: 'hot',
            load: 0.96,
            sub: 'CPU + lock queue contention',
            tags: [tag('sweet spot: 16–40', 'amber')],
          }),
          infoPanel: panel(
            622,
            378,
            'Process-per-conn collapse',
            [
              '! 2,000 × ~10 MiB = 20,000 MiB',
              '! + work_mem (4 MiB) per sort',
              '! 2,000 procs fight 8 cores',
              '# MySQL threads still thrash',
            ],
            { w: 288 },
          ),
        },
        {
          c2pg: link('api', 'pg', { label: '2,000 unqueued', fromSide: 'r', toSide: 'l', tone: 'red' }),
          pg2ram: link('pg', 'ram', { label: 'thrashing', fromSide: 'b', toSide: 't', heads: 'none', tone: 'red' }),
        },
        [
          { path: ['c2pg'], kind: 'sql', keys: ['A', 'B', 'C', 'D'], rate: 3.4 },
          { path: ['c2pg'], kind: 'txn', rate: 2.2 },
        ],
      ),
    },
    {
      short: 'PgBouncer',
      chapter: 'solution',
      title: 'Put PgBouncer between 2,000 clients and PostgreSQL',
      body: [
        'Meridian Pay deploys PgBouncer as a <span class="term">connection pool</span>: a proxy that shares a bounded set of reusable backends across thousands of client sockets.',
        'Raising <code>max_client_conn</code> (defaults to <code>100</code>) to <code>2000</code> absorbs every serverless pod. PgBouncer’s <code>default_pool_size</code> defaults to <code>20</code> per user/db pair, and <code>max_db_connections</code> defaults to <code>0</code> (unlimited), bounding PostgreSQL to 20 procs and 200 MiB.',
      ],
      callout: {
        kind: 'tip',
        text: 'PgBouncer uses a single-threaded C event loop, costing only a few KiB per idle client connection instead of ~10 MiB.',
      },
      changes: [
        '− Queueing vs thrashing comparison',
        '− Process-per-conn collapse',
        '+ PgBouncer proxy (Connection Pool, wait queue, pgbouncer.ini)',
        '+ backend slots',
        '~ Server procs 2,000 → 20',
        '~ RAM used 20,000 → 200 MiB',
        '~ P99 latency 420 → 12 ms',
      ],
      metrics: {
        clients: 2000,
        backends: 20,
        ramMb: 200,
        p99Ms: 12,
      },
      scene: scene(
        {
          api: api({ sub: '500 pods × 4 = 2,000' }),
          poolZone: poolZone(),
          pooler: pooler({ sub: 'max 2,000 → pool 20' }),
          waitQueue: waitQueue({
            cells: { '0-4': 'gone' },
            sub: 'fast C event loop queue',
          }),
          poolCfg: panel(
            362,
            376,
            'pgbouncer.ini',
            [
              '> max_client_conn = 2000',
              '# default: 100',
              '> default_pool_size = 20',
              '# default: 20 per user/db',
              '# max_db_connections = 0',
            ],
            { w: 220 },
          ),
          hostZone: hostZone({ sub: '8 cores · 32 GiB' }),
          pg: pg({ sub: '20 backends (max = 100)', load: 0.3 }),
          serverSlots: serverSlots({
            cells: { '0-5': 'open' },
            sub: '20 backend procs ready',
          }),
          ram: ram({
            sub: '20 procs · ~200 MiB (illus.)',
            load: 0.18,
            tags: [tag('RAM recovered!', 'green')],
          }),
        },
        {
          api2pool: link('api', 'pooler', { label: '2k conns', fromSide: 'r', toSide: 'l', mid: 0.48 }),
          pool2pg: link('pooler', 'pg', { label: '20 procs', fromSide: 'r', toSide: 'l', mid: 0.5, tone: 'green' }),
        },
        [
          { path: ['api2pool', 'pool2pg'], kind: 'sql', keys: ['A', 'B', 'C'], bounce: true, back: 'ack', rate: 1.8 },
        ],
      ),
    },
    {
      short: 'Session mode',
      chapter: 'tradeoff',
      title: 'Session pooling pins idle sockets to all 20 server slots',
      body: [
        'PgBouncer’s compiled default for <code>pool_mode</code> is <code>session</code> (<span class="term">session pooling</span>), which keeps one backend process pinned to a client for its entire TCP connection lifetime.',
        'Because serverless Payment API pods stay idle between HTTP requests, 20 mostly idle sockets pin all 20 server slots. Client #21 queues up with 1,980 others, pushing P99 latency back to 260 ms (illustrative).',
      ],
      callout: {
        kind: 'warn',
        text: 'In <code>session</code> mode, idle application pools starve active callers because PgBouncer cannot reclaim a backend until TCP disconnect.',
      },
      changes: [
        '+ Client #21+ stalled',
        '~ API pods 1–20 hold idle TCP sockets',
        '~ wait queue fills up',
        '~ backend slots all pinned',
        '~ P99 latency 12 → 260 ms',
      ],
      metrics: {
        clients: 2000,
        backends: 20,
        ramMb: 200,
        p99Ms: { v: 260, tone: 'bad' },
      },
      scene: scene(
        {
          api: api({
            label: 'Idle Pods 1–20',
            sub: 'open between reqs',
            tags: [tag('pinning 20 slots', 'amber')],
          }),
          waiting: waiting({
            tags: [tag('stalled behind idle!', 'red')],
          }),
          poolZone: poolZone({ sub: 'pool_mode = session' }),
          pooler: pooler({
            sub: '0 free backends left!',
            tags: [tag('slot starvation', 'red')],
          }),
          waitQueue: waitQueue({
            cells: { '0-4': 'hot' },
            sub: 'Client #21+ waiting!',
          }),
          poolCfg: panel(
            362,
            376,
            'pgbouncer.ini (default)',
            [
              '! pool_mode = session',
              '# pins 1 slot per TCP conn',
              '! idle pods starve #21+',
              '> default_pool_size = 20',
              '# 200 MiB RAM · 260 ms P99',
            ],
            { w: 220 },
          ),
          hostZone: hostZone({ sub: '8 cores · idle' }),
          pg: pg({ sub: '20 idle sessions pinned', load: 0.12 }),
          serverSlots: serverSlots({
            cells: { '0-5': 'hot' },
            sub: 'all 20 pinned by idle TCP',
          }),
          ram: ram({
            sub: '20 procs · ~200 MiB · idle',
            load: 0.12,
            tags: [tag('idle yet blocked', 'amber')],
          }),
        },
        {
          api2pool: link('api', 'pooler', { label: 'idle pins', fromSide: 'r', toSide: 'l', tone: 'amber', mid: 0.48 }),
          wait2q: link('waiting', 'waitQueue', { label: 'blocked', fromSide: 'r', toSide: 'l', style: 'fail', tone: 'red', labelAt: 0.28 }),
          pool2pg: link('pooler', 'pg', { label: '20 pinned', fromSide: 'r', toSide: 'l', tone: 'amber', mid: 0.5 }),
        },
        [
          { path: ['api2pool', 'pool2pg'], kind: 'txn', rate: 0.8 },
          { path: ['wait2q'], kind: 'fail', rate: 2.2 },
        ],
      ),
    },
    {
      short: 'Txn pooling',
      chapter: 'solution',
      title: 'Transaction pooling assigns backends only during BEGIN to COMMIT',
      body: [
        'Switching <code>pool_mode</code> to <code>transaction</code> enables <span class="term">transaction pooling</span>: PgBouncer lends a backend process only while a SQL transaction runs, reclaiming it immediately on <code>COMMIT</code> or <code>ROLLBACK</code>.',
        'Idle serverless connections cost zero server slots between requests. Twenty active backends multiplex all 2,000 clients at 8 ms P99 latency while holding RAM at 200 MiB (illustrative).',
      ],
      callout: {
        kind: 'insight',
        text: 'Because most web connections spend 95%+ of their lifetime idle between requests, transaction pooling unlocks massive concurrency from 20 backends.',
      },
      changes: [
        '− Client #21+ stalled',
        '~ Payment API multiplexed cleanly',
        '~ pool_mode session → transaction',
        '~ wait queue drained',
        '~ backend slots freed on COMMIT',
        '~ P99 latency 260 → 8 ms',
      ],
      metrics: {
        clients: 2000,
        backends: 20,
        ramMb: 200,
        p99Ms: { v: 8, tone: 'good' },
      },
      scene: scene(
        {
          api: api({
            sub: '500 pods × 4 = 2,000',
            tags: [tag('shared across txns', 'green')],
          }),
          poolZone: poolZone({ sub: 'pool_mode = txn' }),
          pooler: pooler({
            sub: 'loan BEGIN → COMMIT only',
            tags: [tag('multiplexing', 'green')],
          }),
          waitQueue: waitQueue({
            cells: { '0-4': 'gone' },
            sub: 'idle pods hold 0 slots',
          }),
          poolCfg: panel(
            362,
            376,
            'pgbouncer.ini (txn mode)',
            [
              '+ pool_mode = transaction',
              '+ loan BEGIN → COMMIT only',
              '+ idle TCP holds 0 slots',
              '> default_pool_size = 20',
              '# 2,000 clients → 8 ms P99',
            ],
            { w: 220 },
          ),
          hostZone: hostZone({ sub: '8 cores · fast' }),
          pg: pg({ sub: '20 backends shared fast', load: 0.62 }),
          serverSlots: serverSlots({
            cells: { 0: 'hot', 1: 'hot', '2-5': 'open' },
            sub: 'freed on every COMMIT',
          }),
          ram: ram({
            sub: '20 procs · ~200 MiB · 8 ms',
            load: 0.42,
            tags: [tag('200 MiB steady', 'green')],
          }),
        },
        {
          api2pool: link('api', 'pooler', { label: '2k conns', fromSide: 'r', toSide: 'l', mid: 0.48 }),
          pool2pg: link('pooler', 'pg', { label: 'per txn', fromSide: 'r', toSide: 'l', tone: 'green', mid: 0.5 }),
        },
        [
          { path: ['api2pool', 'pool2pg'], kind: 'sql', keys: ['A', 'B', 'C', 'D', 'E', 'F'], bounce: true, back: 'ack', rate: 3.0 },
        ],
      ),
    },
    {
      short: 'State traps',
      chapter: 'tradeoff',
      title: 'Session-scoped features break under transaction pooling',
      body: [
        'Because transactions from different clients share backends, session-scoped features break or leak. Running <code>SET</code> GUCs, <code>CREATE TEMP TABLE</code>, <code>LISTEN</code>/<code>NOTIFY</code>, or session advisory locks vanishes or affects the next client.',
        'SQL-level <code>PREPARE</code> statements also fail across backends. PgBouncer 1.21+ handles protocol-level prepared statements via <code>max_prepared_statements</code>, while session <code>SET</code> and temp tables still break.',
      ],
      callout: {
        kind: 'warn',
        text: 'Never run session-level <code>SET</code>, temp tables, or <code>LISTEN</code> through a transaction pooler; use <code>SET LOCAL</code> inside transactions or route session jobs to a session pool.',
      },
      changes: [
        '+ Client B (reuses slot 0)',
        '− pgbouncer.ini (txn mode)',
        '+ Unsafe in txn mode panel',
        '~ Payment API → Client A (SET / TEMP)',
        '~ backend slots slot 0 leaked',
      ],
      metrics: {
        clients: 2000,
        backends: 20,
        ramMb: 200,
        p99Ms: 8,
      },
      scene: scene(
        {
          api: api({
            label: 'Client A',
            sub: 'SET work_mem / TEMP',
            tags: [tag('leaves dirty state', 'amber')],
          }),
          waiting: waiting({
            label: 'Client B',
            sub: 'runs next on slot 0!',
            tags: [tag('sees leaked SET!', 'red')],
          }),
          poolZone: poolZone({ sub: 'pool_mode = txn' }),
          pooler: pooler({
            sub: 'reuses slot 0 for A & B',
            tags: [tag('state mismatch!', 'red')],
          }),
          waitQueue: waitQueue({
            cells: { '0-4': 'gone' },
            sub: 'no wait, wrong state',
          }),
          trapPanel: panel(
            362,
            376,
            'Unsafe in txn mode',
            [
              '! SET GUCs leak to B',
              '! CREATE TEMP TABLE fails',
              '! LISTEN / NOTIFY breaks',
              '! session advisory locks',
              '+ max_prepared_statements',
            ],
            { w: 220 },
          ),
          hostZone: hostZone({ sub: '8 cores · drift' }),
          pg: pg({ sub: 'slot 0 carries A’s SET', load: 0.48 }),
          serverSlots: serverSlots({
            cells: { 0: 'hot', '1-5': 'open' },
            marks: [mark(0, 'A→B', 'red', 'bottom')],
            sub: 'slot 0 leaked state',
          }),
          ram: ram({
            sub: '20 procs · ~200 MiB',
            load: 0.36,
            tags: [tag('isolate LISTEN jobs', 'amber')],
          }),
        },
        {
          api2pool: link('api', 'pooler', { label: 'txn A', fromSide: 'r', toSide: 'l', toShift: -10, tone: 'amber', mid: 0.52 }),
          b2pool: link('waiting', 'pooler', { label: 'txn B', fromSide: 'r', toSide: 'l', toShift: 12, tone: 'red', mid: 0.36 }),
          pool2pg: link('pooler', 'pg', { label: 'slot 0', fromSide: 'r', toSide: 'l', tone: 'red', mid: 0.5 }),
        },
        [
          { path: ['api2pool', 'pool2pg'], kind: 'txn', keys: ['A'], rate: 1.0 },
          { path: ['b2pool', 'pool2pg'], kind: 'fail', keys: ['B'], rate: 1.1 },
        ],
      ),
    },
    {
      short: 'Pool sizing',
      chapter: 'technique',
      title: 'Size server and app pools by cores, IOPS, and pg_stat_activity',
      body: [
        'Size <code>default_pool_size</code> by active concurrency, starting near <code>(2 × CPU cores) + effective disk spindles</code> (~16 backends on an 8-core NVMe host). Tune empirically from <code>pg_stat_activity</code> active versus <code>idle in transaction</code> rows.',
        'Set <code>reserve_pool_size</code> (defaults to <code>0</code>) modestly for bursts. Shrink each container’s app pool from 4 to 1 (500 × 1 = 500 conns) so pods never hoard sockets.',
        'Sharded proxies like <b>Vitess</b> (<code>VTGate</code> + <code>VTTablet</code>) and <b>Neki</b> (router + sidecar) build multiplexing into the proxy tier, bounding shard connections without a separate pooler.',
      ],
      callout: {
        kind: 'tip',
        text: 'Shrinking per-container app pools cuts client socket overhead inside PgBouncer while <code>max_client_conn</code> still leaves headroom for traffic surges.',
      },
      changes: [
        '− Client B',
        '− Unsafe in txn mode panel',
        '~ Client A → Payment API (small app pools)',
        '+ Sizing & pg_stat_activity panel',
        '~ Client conns 2,000 → 500',
        '~ Server procs 20 → 16',
        '~ RAM used 200 → 160 MiB',
        '~ P99 latency 8 → 6 ms',
      ],
      metrics: {
        clients: 500,
        backends: { v: 16, tone: 'good' },
        ramMb: { v: 160, tone: 'good' },
        p99Ms: { v: 6, tone: 'good' },
      },
      scene: tunedScene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Connection pooling, summed up',
      body: [
        '<ul class="takeaways">' +
          '<li>Each PostgreSQL connection forks an OS <b>backend process</b> with private RAM plus <code>work_mem</code> (4 MiB default). Raising <code>max_connections</code> (100 default) into the thousands exhausts memory and CPU.</li>' +
          '<li>Past core and I/O saturation, adding active backends slows queries; queueing excess callers outside a small backend pool wins.</li>' +
          '<li>A <b>connection pool</b> like PgBouncer (<code>max_client_conn</code> 100 default, <code>default_pool_size</code> 20 default) decouples cheap client sockets from server procs. Sharded proxies like Vitess and Neki build this in.</li>' +
          '<li><b>Session pooling</b> (<code>pool_mode = session</code> default) pins slots until disconnect; <b>transaction pooling</b> frees backends on every <code>COMMIT</code>.</li>' +
          '<li>Transaction mode breaks <code>SET</code>, temp tables, and <code>LISTEN</code> (PgBouncer 1.21+ supports <code>max_prepared_statements</code>). Size pools using <code>pg_stat_activity</code> and <code>reserve_pool_size</code> (0 default).</li>' +
          '</ul>',
      ],
      callout: {
        kind: 'next',
        text: 'Next up: <b>Monitoring, Slow Queries &amp; Core Tuning</b>. Reading wait events, pg_stat_statements, and tuning checkpoints and memory knobs.',
      },
      metrics: {
        clients: 500,
        backends: { v: 16, tone: 'good' },
        ramMb: { v: 160, tone: 'good' },
        p99Ms: { v: 6, tone: 'good' },
      },
      scene: tunedScene,
    },
  ],
};
