import { box, log, zone, panel, link, tag, mark, scene } from '../../../engine/kit.js';

// The cast: Shoppers and Admin on the left, Product page app servers feeding the
// Dragonfly v2.2.0 64-core host zone top-right (proactor shards, storage/VLL box,
// and Dash segments log), Database / Peer (Replica or NVMe) below, and info panel.
const shoppers = (o = {}) => box(66, 110, 'Shoppers', { icon: 'users', tone: 'orange', sub: 'browsers', ...o });
const admin = (o = {}) => box(66, 282, 'Admin', { icon: 'gear', tone: 'amber', sub: 'ops & writes', ...o });
const app = (o = {}) => box(228, 178, 'Product page', { icon: 'service', tone: 'blue', sub: '40 app servers', ...o });
const db = (o = {}) => box(148, 412, 'Database', { icon: 'db', tone: 'violet', sub: '10,000 SKUs', ...o });

const dfZone = (sub, o = {}) => zone(574, 152, 426, 282, o.label ?? 'Dragonfly · 64 cores', { tone: 'teal', sub, ...o });
const shardsBox = (label, sub, o = {}) => box(462, 76, label, { icon: 'layers', tone: 'teal', sub, ...o });
const storeBox = (label, sub, o = {}) => box(682, 76, label, { icon: 'broker', tone: 'teal', sub, ...o });
const dashLog = (label, o = {}) => log(506, 198, label, { labelAt: 'top', slots: 6, to: 6, keys: 'ABCDEF'.split(''), offsets: false, tone: 'teal', ...o });

const peer = (label, sub, o = {}) => box(710, 412, label, { icon: 'disk', tone: 'teal', sub, ...o });
const info = (title, lines, o = {}) => panel(420, 412, title, lines, { w: 328, ...o });

const world = (sub, { s = {}, a = {}, appO = {}, z = {}, shards, store, dash, dbO = {}, peerN, panelTitle, panelLines } = {}) => ({
  shoppers: shoppers(s),
  admin: admin(a),
  app: app(appO),
  df: dfZone(sub, z),
  shards,
  store,
  dash,
  db: db(dbO),
  ...(peerN ? { peer: peerN } : {}),
  info: info(panelTitle, panelLines),
});

const links = ({ req = {}, adm = {}, toCache = {}, pipe = {}, hasPipe = true, toDb = {}, toPeer } = {}) => ({
  req: link('shoppers', 'app', { fromSide: 'r', toSide: 'l', toShift: -12, labelAt: 0.45, ...req }),
  adm: link('admin', 'app', { label: 'SET', fromSide: 'r', toSide: 'l', toShift: 12, labelAt: 0.5, ...adm }),
  toCache: link('app', 'df', { label: 'RESP3', fromSide: 'r', fromShift: -10, toSide: 'l', toShift: -26, labelAt: 0.52, ...toCache }),
  ...(hasPipe ? { pipe: link('shards', 'store', { fromSide: 'r', toSide: 'l', ...pipe }) } : {}),
  toDb: link('app', 'db', { label: 'miss', fromSide: 'b', toSide: 't', labelAt: 0.55, ...toDb }),
  ...(toPeer ? { toPeer: link('df', 'peer', { fromSide: 'b', fromShift: 140, toSide: 't', labelAt: 0.5, ...toPeer }) } : {}),
});

const baseFlows = (rate = 2.6, pipeKind = 'meta') => [
  { path: ['req', 'toCache'], kind: 'query', bounce: true, back: 'ack', rate },
  { path: ['adm', 'toCache'], kind: 'record', bounce: true, back: 'ack', rate: 0.7 },
  ...(pipeKind ? [{ path: ['pipe'], kind: pipeKind, rate: 1.4 }] : []),
  { path: ['toDb'], kind: 'query', bounce: true, back: 'ack', rate: 0.35 },
];

const settledScene = scene(
  world('BSL 1.1 / DSAL v2.1+', {
    shards: shardsBox('64 proactors', 'io_uring · 0 lock', {
      tags: [tag('v2.2.0 · 74.8 B/key', 'green')],
    }),
    store: storeBox('DSAL ≤ 100 vCPUs', 'free non-prod', {
      tone: 'amber',
      tags: [tag('v2.1+ · no DBaaS', 'amber')],
    }),
    dash: dashLog('Engine pick vs parity', {
      marks: [mark(0, 'Dragonfly 64c', 'teal', 'bottom'), mark(4, 'Valkey BSD-3', 'green', 'bottom')],
      badge: { text: 'workload fit', tone: 'teal' },
    }),
    dbO: { load: 0.08 },
    panelTitle: 'When Dragonfly v2.2.0 wins',
    panelLines: [
      '+ 64-core 1-node scale · 74.8 B/key',
      '+ forkless .dfs · RESP + Memcached',
      '! DSAL free ≤ 100 prod vCPUs total',
      '# BSD-3/Cluster → Valkey; VSet → Redis',
    ],
  }),
  links({ hasPipe: false }),
  baseFlows(2.8, null),
);

export default {
  id: 'dragonfly-architecture',
  title: 'Dragonfly: Shared-Nothing Shards, Dash Tables & Forkless Sync',
  summary: 'Inside Dragonfly v2.2.0: proactor threads, Dash tables, VLL fibers, .dfs sync, and DSAL limits.',
  minutes: 11,
  level: 'intermediate',
  metrics: [
    { key: 'coresUsed', label: 'CPU cores active' },
    { key: 'bytesPerKey', label: 'RAM / tiny key', unit: 'B', better: 'lower' },
    { key: 'p99Ms', label: 'Read p99', unit: 'ms', better: 'lower' },
    { key: 'throughput', label: 'Throughput', unit: 'k ops/s', better: 'higher' },
  ],
  legend: [
    ['query', 'read request'],
    ['record', 'write / sync'],
    ['ack', 'response'],
    ['meta', 'fiber / shard msg'],
    ['repl', '.dfs / stream'],
    ['batch', 'NVMe tier I/O'],
    ['fail', 'lock stall'],
  ],
  goals: [
    { text: 'Proactor threads and io_uring across 64 cores', step: 2 },
    { text: 'Dash table segment splits and 74.8 B/key RAM', step: 3 },
    { text: 'Startup cache_mode and lock-free 2Q eviction', step: 4 },
    { text: 'VLL fibers replacing coarse multi-key mutexes', step: 6 },
    { text: 'Forkless .dfs snapshots and multi-stream repl', step: 7 },
    { text: 'v2.2.0 parity gaps (BCAST, VADD) & DSAL', step: 9 },
  ],
  quiz: [
    {
      q: 'Admin runs one Redis-compatible process on a 64-core box at 100 k ops/s ceiling and switches to Dragonfly v2.2.0. Why can Dragonfly scale across all 64 cores inside a single process?',
      options: [
        'It shards keys across proactor threads over io_uring with fibers',
        'It allocates a global read-write mutex protecting one linked list',
        'It turns on sixteen io-threads while one main loop executes writes',
        'It splits the cache into 16 cluster processes on localhost ports',
      ],
      answer: 0,
      why: 'Dragonfly runs one shared-nothing proactor thread per core over Linux <code>io_uring</code>, giving each thread ownership of its key slice and cooperative fibers so single-key ops need no global mutex.',
    },
    {
      q: 'Your team launches Dragonfly v2.2.0 with defaults and tries <code>CONFIG SET maxmemory-policy allkeys-lru</code> as RAM fills. What happens and how do you enable eviction?',
      options: [
        'Dragonfly enables W-TinyLFU automatically on every default start',
        'Dragonfly rejects the command; start with --cache_mode=true instead',
        'Dragonfly switches to S3-FIFO once tracking_table_max_keys reaches zero',
        'Dragonfly accepts it online and switches shards to allkeys-lru',
      ],
      answer: 1,
      why: 'Verified live on Dragonfly v2.2.0: <code>cache_mode</code> defaults to <code>false</code> (<code>store</code> / <code>noeviction</code>) and <code>CONFIG SET maxmemory-policy</code> returns an error. Passing <code>--cache_mode=true</code> at startup enables bucket-local 2Q bump-up eviction.',
    },
    {
      q: 'During a flash sale, Product page runs multi-key transactions spanning three shards while .dfs snapshots and tiered SSD reads run concurrently. How does Dragonfly avoid stalling?',
      options: [
        'It pauses all 64 proactor threads behind one lock during fork()',
        'It drops multi-key Lua scripts in cluster_mode and skips SSD tiering',
        'It uses VLL fiber scheduling, forkless .dfs saves, and io_uring I/O',
        'It moves Dash tables to jemalloc and runs synchronous RDB forks',
      ],
      answer: 2,
      why: 'Very Lightweight Locking (VLL) schedules cross-shard fibers without blocking OS threads, forkless <code>.dfs</code> snapshots walk Dash segments per shard without <code>fork()</code> CoW spikes, and <code>tiered_prefix</code> uses <code>io_uring</code> <code>O_DIRECT</code>.',
    },
    {
      q: 'Your architecture relies on RESP3 <code>CLIENT TRACKING ON BCAST</code> and runs across 160 production vCPUs. Why should you check Dragonfly v2.2.0 before deploying?',
      options: [
        'Dragonfly drops RESP3 tracking completely and has zero JSON support',
        'Memcached protocol clients cannot read keys written over RESP3 ports',
        'Dash tables convert hashes to hashtables whenever keys hold EX 60',
        'BCAST errors on v2.2.0 and DSAL requires licensing over 100 vCPUs',
      ],
      answer: 3,
      why: 'In Dragonfly v2.2.0, default <code>CLIENT TRACKING ON</code> works, whereas <code>BCAST</code> returns <code>ERR syntax error</code> (and <code>VADD</code>/<code>HOTKEYS</code> are absent). DSAL also caps free production usage at 100 aggregate vCPUs.',
    },
  ],
  steps: [
    {
      short: '1-loop wall',
      chapter: 'setup',
      title: 'One event loop stalls while 63 cores idle',
      body: [
        'Product page runs on a 64-core server. A classic single-loop Redis process caps around 100 k ops/s (illustrative) at 12 ms p99 because one thread runs every command.',
        'Splitting into 16 cluster processes uses more cores, yet still pays 122 B per 20-byte flag in Redis 8. It also duplicates process memory and breaks cross-slot commands.',
      ],
      callout: { kind: 'tip', text: 'Throughput and latency numbers here are illustrative; versions, config defaults, command parity, and 74.8 B/key Dash overhead are live-verified on Dragonfly v2.2.0.' },
      metrics: { coresUsed: '1 / 64', bytesPerKey: 122, p99Ms: 12, throughput: 100 },
      scene: scene(
        world('1 thread active · 63 idle', {
          z: { label: 'Cache · 64-core host' },
          shards: shardsBox('1 event loop', 'core 0 at 100%', { tone: 'red', state: 'hot', load: 1 }),
          store: storeBox('Chained dict', '122 B / tiny key', { tone: 'amber', load: 0.85, tags: [tag('63 cores idle', 'red')] }),
          dash: dashLog('hash buckets', { cells: { '0-5': 'hot' }, badge: { text: '1-core wall', tone: 'red' } }),
          dbO: { load: 0.12 },
          panelTitle: 'Single-loop & sharding wall',
          panelLines: [
            '! 1 event loop caps ~100 k ops/s',
            '! 122 B/key + 16× process overhead',
            '! cross-shard MSET/Lua fails',
            '# need 1 process using 64 cores',
          ],
        }),
        links({ toCache: { label: 'slow', tone: 'red' }, pipe: { tone: 'red' } }),
        baseFlows(2.2, 'fail'),
      ),
    },
    {
      short: 'Proactors',
      chapter: 'solution',
      title: 'Shared-nothing proactor threads and io_uring scale all 64 cores',
      body: [
        'Admin switches to Dragonfly <code>v2.2.0</code>, using Linux <code>io_uring</code> (<code>multiplexing_api: iouring</code>) and <code>proactor_threads</code> (<code>0</code> default, auto-sizing to host cores).',
        'Each core runs one <span class="term">proactor thread</span>: a pinned async worker owning its key slice with lightweight user-space fibers. Zero cross-thread locks lift reads to 640 k ops/s (illustrative) at 0.3 ms p99.',
      ],
      changes: [
        '~ Swapped 1 event loop for 64 proactors + Shard slice',
        '~ CPU cores active 1 / 64 → 64 / 64',
        '~ Read p99 12 → 0.3 ms; Throughput 100 → 640 k ops/s',
      ],
      metrics: { coresUsed: { v: '64 / 64', tone: 'good' }, bytesPerKey: 122, p99Ms: { v: 0.3, tone: 'good' }, throughput: { v: 640, tone: 'good' } },
      scene: scene(
        world('64 proactors · io_uring', {
          shards: shardsBox('64 proactors', 'proactor_threads def 0', { tags: [tag('io_uring', 'green')], load: 0.35 }),
          store: storeBox('Shard slice', 'hash → 1 core owns key', { load: 0.35, tags: [tag('0 global locks', 'green')] }),
          dash: dashLog('per-core shards', { marks: [mark(0, 'core 0', 'teal', 'bottom'), mark(5, 'core 63', 'blue', 'bottom')], badge: { text: '64 cores', tone: 'green' } }),
          dbO: { load: 0.08 },
          panelTitle: 'Shared-nothing proactor pool',
          panelLines: [
            '+ 1 proactor thread per CPU core',
            '+ Linux io_uring (cq/sq rings)',
            '+ lightweight fibers multiplex clients',
            '+ 64 / 64 cores at 0.3 ms p99',
          ],
        }),
        links({ pipe: { tone: 'teal' } }),
        baseFlows(3.0, 'meta'),
      ),
    },
    {
      short: 'Dash tables',
      chapter: 'technique',
      title: 'Dash tables resize incrementally and trim memory to 74.8 B/key',
      body: [
        'Each shard replaces chained dictionaries with a <span class="term">Dash table</span>: an extendible array of segments holding dense fingerprints and stash slots (<code>table_growth_margin</code> <code>0.15</code>).',
        'Growth splits one segment at a time without stop-the-world rehashing. A 50,000-key lab test (16 B + 20 B, <code>EX 60</code>) measured 74.8 B/key: 34.3 B table, 40.0 B object, 0.5 B meta.',
      ],
      callout: { kind: 'insight', text: 'Per-key RAM drops 39% below Redis 8’s 122 B/key and 18% below Valkey 9’s 91 B/key for these EX 60 keys.' },
      changes: [
        '+ Dash table segments (fingerprints & stash)',
        '~ 1-segment splits (table_growth_margin 0.15)',
        '~ RAM / tiny key 122 → 74.8 B',
      ],
      metrics: { coresUsed: { v: '64 / 64', tone: 'good' }, bytesPerKey: { v: 74.8, tone: 'good' }, p99Ms: 0.3, throughput: 640 },
      scene: scene(
        world('Dash segments · 74.8 B/key', {
          shards: shardsBox('64 proactors', 'proactor_threads 0', { load: 0.35 }),
          store: storeBox('Dash segments', 'growth_margin 0.15', { icon: 'table', tags: [tag('1-segment split', 'teal')], load: 0.35 }),
          dash: dashLog('Dash table', {
            marks: [mark(0, 'fingerprints', 'teal', 'bottom'), mark(4, 'stash slots', 'blue', 'bottom')],
            badge: { text: '74.8 B/key', tone: 'green' },
          }),
          dbO: { load: 0.08 },
          panelTitle: 'Live 50k tiny-key lab (16B+20B EX60)',
          panelLines: [
            '+ Dragonfly v2.2.0: 74.8 B / key',
            '  (table 34.3 + obj 40.0 + 0.5 B)',
            '  Valkey 9: 91 B | Redis 8: 122 B',
            '+ 39% < Redis 8 · 18% < Valkey 9',
          ],
        }),
        links({ pipe: { tone: 'teal' } }),
        baseFlows(3.0, 'meta'),
      ),
    },
    {
      short: 'cache_mode',
      chapter: 'technique',
      title: 'Startup cache_mode enables lock-free 2Q bump-up eviction',
      body: [
        'By default, <code>cache_mode</code> is <code>false</code> (<code>INFO memory</code> shows <code>store</code> / <code>noeviction</code>), and runtime <code>CONFIG SET maxmemory-policy</code> errors.',
        'Passing <code>--cache_mode=true</code> enables <span class="term">2Q bump-up eviction</span>: stash slots act as probation and hits promote items via lock-free slot swaps. Heartbeat eviction (<code>enable_heartbeat_eviction</code> <code>true</code>, <code>max_segment_to_consider</code> <code>4</code>) and <code>rss_oom_deny_ratio</code> (<code>1.25</code>) guard RAM.',
      ],
      changes: [
        '+ --cache_mode=true enabled at startup',
        '~ Stash probation; hits bump slots up',
        '~ Heartbeat eviction (4 segs) + rss_oom 1.25',
      ],
      metrics: { coresUsed: { v: '64 / 64', tone: 'good' }, bytesPerKey: { v: 74.8, tone: 'good' }, p99Ms: 0.3, throughput: 640 },
      scene: scene(
        world('cache_mode=true · 2Q bump-up', {
          shards: shardsBox('64 proactors', '0 LRU list locks', { tags: [tag('heartbeat evict', 'green')], load: 0.35 }),
          store: storeBox('cache_mode true', 'def false (store)', { icon: 'filter', tags: [tag('rss_oom 1.25', 'teal')], load: 0.35 }),
          dash: dashLog('Dash 2Q slots', {
            cells: { '0-2': 'hot', 5: 'gone' },
            marks: [mark(0, 'home promoted', 'green', 'bottom'), mark(4, 'probation', 'amber', 'bottom')],
            badge: { text: '2Q evict', tone: 'green' },
          }),
          dbO: { load: 0.08 },
          panelTitle: 'Cache mode vs runtime policy',
          panelLines: [
            '! CONFIG SET maxmemory-policy → ERR',
            '+ start with --cache_mode=true',
            '+ hit bumps item slot up (no mutex)',
            '+ max_segment_to_consider = 4',
          ],
        }),
        links({ pipe: { tone: 'teal' } }),
        baseFlows(3.0, 'meta'),
      ),
    },
    {
      short: 'Lock stall',
      chapter: 'problem',
      title: 'Cross-shard transactions fail if protected by one global lock',
      body: [
        'Product page and Admin need atomic <code>MSET</code>, <code>MULTI</code>/<code>EXEC</code>, and Lua bundles touching keys owned by three different proactor threads.',
        'Wrapping every multi-key op in one coarse mutex stalls unrelated single-key traffic across all 64 shards. Throughput falls from 640 to 110 k ops/s (illustrative) at 8.5 ms p99.',
      ],
      changes: [
        '~ Multi-key MSET/Lua hits 3 shards under coarse mutex',
        '~ CPU cores active 64 / 64 → 64 (blocked)',
        '~ Read p99 0.3 → 8.5 ms',
        '~ Throughput 640 → 110 k ops/s',
      ],
      metrics: { coresUsed: { v: '64 (blocked)', tone: 'bad' }, bytesPerKey: 74.8, p99Ms: { v: 8.5, tone: 'bad' }, throughput: { v: 110, tone: 'bad' } },
      scene: scene(
        world('global mutex stalls shards', {
          z: { tone: 'red' },
          shards: shardsBox('64 proactors', 'waiting on lock', { tone: 'red', state: 'hot', load: 0.95 }),
          store: storeBox('Global mutex', 'blocks all shards', { icon: 'lock', tone: 'red', tags: [tag('multi-key stall', 'red')], load: 1 }),
          dash: dashLog('Dash 2Q slots', { cells: { '1-3': 'hot' }, marks: [mark(1, 'MSET locked', 'red', 'bottom')], badge: { text: 'stalled!', tone: 'red' } }),
          dbO: { load: 0.1 },
          panelTitle: 'Coarse multi-key locking trap',
          panelLines: [
            '! MSET / Lua spans shards 0, 19, 44',
            '! global lock stalls all 64 cores',
            '! throughput 640 → 110 k ops/s',
            '! read p99 jumps 0.3 → 8.5 ms',
          ],
        }),
        links({ toCache: { label: 'locked', tone: 'red' }, pipe: { tone: 'red' } }),
        baseFlows(2.0, 'fail'),
      ),
    },
    {
      short: 'VLL fibers',
      chapter: 'solution',
      title: 'Very Lightweight Locking schedules multi-key fibers without mutexes',
      body: [
        'Dragonfly handles multi-key transactions via <span class="term">Very Lightweight Locking</span> (VLL): coordinators stamp per-key intent counters and yield fibers instead of blocking OS threads.',
        'With <code>pipeline_squash</code> (<code>1</code> default) merging consecutive pipelined calls across shards, 64 cores sustain 590 k ops/s (illustrative) at 0.5 ms p99.',
      ],
      changes: [
        '− Global mutex stall',
        '+ VLL intent counters + fiber yield',
        '~ CPU cores active 64 (blocked) → 64 / 64',
        '~ Read p99 8.5 → 0.5 ms; Throughput 110 → 590 k',
      ],
      metrics: { coresUsed: { v: '64 / 64', tone: 'good' }, bytesPerKey: 74.8, p99Ms: { v: 0.5, tone: 'good' }, throughput: { v: 590, tone: 'good' } },
      scene: scene(
        world('VLL fibers · pipeline_squash 1', {
          shards: shardsBox('64 proactors', 'non-blocking fibers', { tags: [tag('pipeline_squash 1', 'green')], load: 0.38 }),
          store: storeBox('VLL coordinator', 'intent counters', { icon: 'split', tags: [tag('0 thread block', 'teal')], load: 0.4 }),
          dash: dashLog('Dash 2Q slots', {
            cells: { '1-3': 'hot' },
            marks: [mark(1, 'VLL key B', 'teal', 'bottom'), mark(3, 'VLL key D', 'blue', 'bottom')],
            badge: { text: 'fiber yield', tone: 'green' },
          }),
          dbO: { load: 0.08 },
          panelTitle: 'Very Lightweight Locking (VLL)',
          panelLines: [
            '+ stamps per-key intent counters',
            '+ non-conflicting fibers keep running',
            '+ conflicts yield fiber, not OS thread',
            '+ 590 k ops/s · 0.5 ms p99',
          ],
        }),
        links({ pipe: { tone: 'teal' } }),
        baseFlows(3.0, 'meta'),
      ),
    },
    {
      short: '.dfs & repl',
      chapter: 'solution',
      title: 'Forkless .dfs snapshots and parallel multi-stream replication',
      body: [
        'Admin sets <code>snapshot_cron</code> and adds a warm replica. Each shard walks Dash segments into a <span class="term">forkless .dfs snapshot</span> without OS <code>fork()</code> copy-on-write RAM doubling.',
        'Parallel per-shard TCP streams (<code>replica_partial_sync</code> defaults to <code>true</code>) eliminate single-stream lag at 560 k ops/s and 0.6 ms p99 (illustrative).',
      ],
      changes: [
        '+ Replica receiving 64 parallel shard streams',
        '~ Per-shard forkless .dfs (snapshot_cron)',
        '~ Read p99 0.5 → 0.6 ms; Throughput 590 → 560 k',
      ],
      metrics: { coresUsed: { v: '64 / 64', tone: 'good' }, bytesPerKey: 74.8, p99Ms: { v: 0.6, tone: 'none' }, throughput: { v: 560, tone: 'none' } },
      scene: scene(
        world('forkless .dfs + replica sync', {
          shards: shardsBox('64 proactors', '1 stream / shard', { tags: [tag('no fork() CoW', 'green')], load: 0.42 }),
          store: storeBox('.dfs serializer', 'snapshot_cron', { icon: 'copy', tags: [tag('partial_sync true', 'teal')], load: 0.45 }),
          dash: dashLog('Dash segments', {
            marks: [mark(0, 'per-shard save', 'teal', 'bottom'), mark(4, 'no RAM 2×', 'green', 'bottom')],
            badge: { text: '.dfs forkless', tone: 'green' },
          }),
          dbO: { load: 0.08 },
          peerN: peer('Replica', 'parallel streams', { icon: 'broker', tags: [tag('64 TCP streams', 'teal')] }),
          panelTitle: 'Forkless sync & multi-stream repl',
          panelLines: [
            '+ .dfs: no OS fork() CoW RAM doubling',
            '+ safe to run near 80–85% host RAM',
            '+ N shards stream to replica in parallel',
            '+ replica_partial_sync defaults true',
          ],
        }),
        links({ pipe: { tone: 'teal' }, toPeer: { label: '.dfs + repl', tone: 'teal' } }),
        [...baseFlows(2.8, 'repl'), { path: ['toPeer'], kind: 'repl', rate: 1.5 }],
      ),
    },
    {
      short: 'SSD & dual',
      chapter: 'technique',
      title: 'io_uring NVMe tiering and shared RESP3 + Memcached ports',
      body: [
        'For cold data, <code>--tiered_prefix</code> turns on <span class="term">SSD tiering</span>, spilling large values to NVMe via <code>io_uring</code> <code>O_DIRECT</code>. Offload starts below <code>tiered_offload_threshold</code> (<code>0.5</code>) for strings ≥ <code>64</code> B (<code>tiered_min_value_size</code>) with TTL ≥ <code>5000</code> ms (<code>tiered_min_ttl_to_offload_ms</code>). NVMe reads lift p99 to ~1.4 ms at 520 k ops/s (illustrative).',
        'With <code>--memcached_port=11211</code> (<code>0</code> default), Memcached <code>ms</code>/<code>mg</code> and RESP3 share one keyspace: our lab wrote on <code>11211</code> and read <code>"24.90"</code> on <code>6379</code>.',
      ],
      changes: [
        '~ Swapped Replica for NVMe flash (tiered_prefix)',
        '+ Memcached 11211 + RESP3 6379 dual API',
        '~ Read p99 0.6 → 1.4 ms; Throughput 560 → 520 k',
      ],
      metrics: { coresUsed: { v: '64 / 64', tone: 'good' }, bytesPerKey: 74.8, p99Ms: { v: 1.4, tone: 'warn' }, throughput: { v: 520, tone: 'none' } },
      scene: scene(
        world('tiered_prefix + MC port 11211', {
          appO: { sub: 'RESP3 + MC' },
          shards: shardsBox('64 proactors', 'RESP + MC ports', { tags: [tag('1 keyspace', 'green')], load: 0.45 }),
          store: storeBox('Tiering engine', 'min 64 B · free < 0.5', { icon: 'disk', tags: [tag('TTL ≥ 5000 ms', 'teal')], load: 0.45 }),
          dash: dashLog('Dash + cold ptrs', {
            cells: { '4-5': 'dim' },
            marks: [mark(0, 'RAM <64B', 'teal', 'bottom'), mark(4, 'NVMe ≥64B', 'violet', 'bottom')],
            badge: { text: 'dual API!', tone: 'green' },
          }),
          dbO: { load: 0.08 },
          peerN: peer('NVMe flash', 'io_uring O_DIRECT', { tags: [tag('tiered_prefix', 'teal')] }),
          panelTitle: 'SSD tiering & dual protocol (lab)',
          panelLines: [
            '+ MC port 11211 ms → RESP 6379 GET',
            '+ strings ≥ 64 B spill via io_uring',
            '+ tiered_min_ttl_to_offload_ms 5000',
            '  keeps tiny keys 74.8 B in Dash RAM',
          ],
        }),
        links({
          toCache: { label: 'dual' },
          pipe: { tone: 'teal' },
          toPeer: { label: 'cold ≥64B', style: 'dashed', tone: 'violet' },
        }),
        [...baseFlows(2.6, 'batch'), { path: ['toPeer'], kind: 'batch', bounce: true, back: 'ack', rate: 1.0 }],
      ),
    },
    {
      short: 'v2.2.0 parity',
      chapter: 'tradeoff',
      title: 'What works in v2.2.0 and where Redis/Valkey still differ',
      body: [
        'Lab probes on Dragonfly <code>v2.2.0</code> (328 <code>COMMAND</code> entries) verify native <code>HEXPIRE</code>, <code>HTTL</code>, <code>DELEX</code>, <code>JSON.SET</code>, <code>FT.SEARCH</code>, <code>FT.HYBRID</code>, <code>BF.RESERVE</code>, <code>SADDEX</code>, and <code>HSETEX</code>.',
        'RESP3 <code>CLIENT TRACKING ON</code> and <code>OPTIN</code> work, while <code>BCAST</code> returns <code>ERR syntax error</code>. <code>VADD</code>, <code>VSIM</code>, and <code>HOTKEYS</code> are absent; <code>cluster_mode</code> (<code>""</code>, <code>emulated</code> for 1-node slots, or <code>yes</code>) scales out at 590 k ops/s and 0.5 ms p99 (illustrative).',
      ],
      callout: { kind: 'warn', text: 'If your L1 relies on <code>CLIENT TRACKING ... BCAST</code> or <code>HOTKEYS</code>, switch to default/<code>OPTIN</code> tracking or external telemetry.' },
      changes: [
        '− NVMe flash; Product page back to RESP3',
        '~ Dash log & panel show v2.2.0 parity',
        '~ Read p99 1.4 → 0.5 ms; Throughput 520 → 590 k',
      ],
      metrics: { coresUsed: { v: '64 / 64', tone: 'good' }, bytesPerKey: 74.8, p99Ms: { v: 0.5, tone: 'good' }, throughput: { v: 590, tone: 'good' } },
      scene: scene(
        world('v2.2.0 · 328 cmds verified', {
          shards: shardsBox('Built-in core', 'JSON · Search · Bloom', { tags: [tag('HEXPIRE · DELEX', 'green')], load: 0.4 }),
          store: storeBox('Parity gaps', 'no BCAST/VADD/HOTKEYS', { tone: 'amber', tags: [tag('cluster_mode', 'amber')], load: 0.35 }),
          dash: dashLog('v2.2.0 parity', {
            cells: { '4-5': 'dim' },
            marks: [mark(0, 'OPTIN push', 'green', 'bottom'), mark(4, 'BCAST ERR', 'red', 'bottom')],
            badge: { text: '328 cmds', tone: 'teal' },
          }),
          dbO: { load: 0.08 },
          panelTitle: 'Dragonfly v2.2.0 parity (live lab)',
          panelLines: [
            '+ HEXPIRE, HTTL, DELEX, JSON.SET',
            '+ FT.SEARCH, FT.HYBRID, BF.RESERVE',
            '+ CLIENT TRACKING ON → invalidate push',
            '! BCAST → ERR | no VADD / HOTKEYS',
          ],
        }),
        links({ pipe: { tone: 'amber' } }),
        baseFlows(2.8, 'meta'),
      ),
    },
    {
      short: 'DSAL & fit',
      chapter: 'tradeoff',
      title: 'DSAL licensing and knowing when Dragonfly is the right bet',
      body: [
        'Dragonfly moved from <b>BSL 1.1</b> (≤ v2.0) to the <span class="term">Dragonfly Source-Available License</span> (<b>DSAL</b>, v2.1+): free in non-prod and up to <b>100 aggregate prod vCPUs</b>. Hosting a competing DBaaS still requires a commercial license.',
        'Pick Dragonfly for 64-core scale, 74.8 B/key RAM, forkless <code>.dfs</code>, or RESP+Memcached. Pick Valkey 9.2.2 for BSD-3 or BCAST, and Redis 8.12.2 for <code>VADD</code> or <code>allkeys-lrm</code>.',
      ],
      changes: [
        '~ Switched to DSAL & workload-fit view',
        '~ CPU cores active 64 / 64 → Workload fit',
        '− inter-box shard link',
      ],
      metrics: { coresUsed: { v: 'Workload fit', tone: 'good' }, bytesPerKey: 74.8, p99Ms: 0.5, throughput: 590 },
      scene: settledScene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'How Dragonfly works and when to choose it',
      body: [
        '<ul class="takeaways"><li><b>Shared-nothing proactors:</b> one thread per core over <code>io_uring</code> with user-space fibers removes single-loop ceilings.</li><li><b>Dash tables &amp; 2Q:</b> incremental segment splits cut 50k tiny <code>EX 60</code> keys to <b>74.8 B/key</b>; <code>--cache_mode=true</code> adds lock-free 2Q eviction.</li><li><b>VLL &amp; forkless .dfs:</b> VLL schedules cross-shard fibers without global mutexes; per-shard <code>.dfs</code> saves and streams avoid <code>fork()</code> OOMs.</li><li><b>NVMe &amp; dual protocol:</b> <code>--tiered_prefix</code> spills strings ≥ 64 B via <code>io_uring</code> <code>O_DIRECT</code>; <code>--memcached_port</code> shares one keyspace with RESP3.</li><li><b>Parity &amp; DSAL:</b> ships <code>HEXPIRE</code>, <code>DELEX</code>, <code>FT.HYBRID</code>, and <code>JSON.SET</code>, lacks <code>BCAST</code>/<code>HOTKEYS</code>/<code>VADD</code>, and caps free prod use at 100 aggregate vCPUs.</li></ul>',
      ],
      callout: { kind: 'next', text: 'Next up: <b>Replication, Failover, Forkless Sync &amp; NVMe Tiering</b>. Dive deeper into async failover, split-brain trades, Valkey forkless sync, and NVMe compaction.' },
      metrics: { coresUsed: { v: 'Workload fit', tone: 'good' }, bytesPerKey: 74.8, p99Ms: 0.5, throughput: 590 },
      scene: settledScene,
    },
  ],
};
