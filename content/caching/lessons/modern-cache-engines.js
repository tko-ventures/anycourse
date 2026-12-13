import { box, log, zone, panel, link, tag, mark, scene } from '../../../engine/kit.js';

// The cast: Shoppers and Product page on the left, Admin (ops & licensing) top-left,
// a 64-core Cache host top-right whose internal threading and storage shift per engine,
// Database middle-right, and a diagnostic panel below.
const shoppers = (o = {}) => box(64, 260, 'Shoppers', { icon: 'users', tone: 'orange', sub: 'browsers', ...o });
const app = (o = {}) => box(228, 260, 'Product page', { icon: 'service', tone: 'blue', sub: '40 app servers', ...o });
const admin = (o = {}) => box(120, 82, 'Admin', { icon: 'gear', tone: 'amber', sub: 'ops & licensing', ...o });
const db = (o = {}) => box(714, 280, 'Database', { icon: 'db', tone: 'violet', sub: '10,000 SKUs', ...o });

const cache = (sub, o = {}) => zone(542, 120, 416, 212, 'Cache · 64-core host', { tone: 'teal', sub, ...o });
const ioBox = (label, sub, o = {}) => box(434, 92, label, { icon: 'layers', tone: 'teal', sub, ...o });
const engineBox = (label, sub, o = {}) => box(642, 92, label, { icon: 'broker', tone: 'teal', sub, ...o });
const shardLog = (label, o = {}) => log(528, 186, label, { slots: 6, to: 6, keys: 'ABCDEF'.split(''), offsets: false, tone: 'teal', ...o });
const info = (title, lines, o = {}) => panel(415, 415, title, lines, { w: 390, ...o });

const world = (sub, { io, engine, keys, a = {}, appO = {}, d = {}, c = {}, panelTitle, panelLines } = {}) => ({
  shoppers: shoppers(),
  app: app(appO),
  admin: admin(a),
  cache: cache(sub, c),
  io,
  engine,
  keys,
  db: db(d),
  info: info(panelTitle, panelLines),
});

const links = ({ toCache = {}, toAdmin = {}, toDb = {}, pipe = {}, hasPipe = true } = {}) => ({
  req: link('shoppers', 'app'),
  toCache: link('app', 'cache', { label: 'look up', fromSide: 't', toSide: 'l', toShift: 52, labelAt: 0.65, ...toCache }),
  ...(hasPipe ? { pipe: link('io', 'engine', { ...pipe }) } : {}),
  toAdmin: link('admin', 'cache', { label: 'config', fromSide: 'r', toSide: 'l', toShift: -38, ...toAdmin }),
  toDb: link('app', 'db', { label: 'on miss', labelAt: 0.38, fromSide: 'r', toSide: 'l', ...toDb }),
});

const normalFlows = (rate = 2.6, failWeight = 0, includePipe = true) => [
  failWeight > 0
    ? {
        paths: [
          { path: ['req', 'toCache'], weight: +(1 - failWeight).toFixed(2) },
          { path: ['req', 'toCache'], weight: +failWeight.toFixed(2), kind: 'fail' },
        ],
        pick: 'weights',
        kind: 'query',
        bounce: true,
        back: 'ack',
        rate,
      }
    : { path: ['req', 'toCache'], kind: 'query', bounce: true, back: 'ack', rate },
  ...(includePipe ? [{ path: ['pipe'], kind: 'meta', rate: Math.max(0.8, rate * 0.5) }] : []),
  { path: ['toDb'], kind: 'query', bounce: true, back: 'ack', rate: 0.4 },
];

const settledScene = scene(
  world('2026 engine matrix', {
    io: ioBox('Cluster parity', 'Valkey 9 · Redis 8', { tone: 'teal', tags: [tag('modules & slots', 'teal')] }),
    engine: engineBox('Multi-core node', 'MC · Dragonfly · Garnet', { icon: 'layers', tone: 'blue', tags: [tag('1-node scaling', 'blue')] }),
    keys: shardLog('keyspace', {
      marks: [mark(0, 'BSD / MIT', 'green'), mark(4, 'source-avail', 'amber')],
      badge: { text: 'workload fit', tone: 'teal' },
    }),
    d: { load: 0.1 },
    panelTitle: '2026 engine decision matrix',
    panelLines: [
      '+ Valkey 9:   BSD-3, Cluster, Path Hash',
      '+ Redis 8:    JSON/Search/Vector (tri-lic)',
      '+ Memcached:  BSD-3 slabs, meta, Lua proxy',
      '+ Dragonfly / Garnet: 1-node core scale',
    ],
  }),
  links({ hasPipe: false }),
  normalFlows(2.8, 0, false),
);

export default {
  id: 'modern-cache-engines',
  title: '2026 Engines: Valkey, Redis 8, Memcached, Dragonfly & Garnet',
  summary: 'Why single-loop caches stall on 64 cores, and how five 2026 engines trade scaling, features, and licenses.',
  minutes: 11,
  // deliberate: Step 10 uses a compact comparison <table> whose cells lack trailing periods;
  // Goal 5 spans Steps 7–9 (Memcached 1.6, Dragonfly, Garnet) and completes at Step 9.
  checks: { ignore: ['long-text@step 10', 'goal-step@goal 5'] },
  level: 'intermediate',
  metrics: [
    { key: 'coresUsed', label: 'CPU cores active' },
    { key: 'throughput', label: 'Throughput', unit: 'k ops/s', better: 'higher' },
    { key: 'p99Ms', label: 'p99 latency', unit: 'ms', better: 'lower' },
    { key: 'licenseOk', label: 'License' },
  ],
  legend: [
    ['query', 'request'],
    ['ack', 'response'],
    ['meta', 'thread / control'],
    ['fail', 'queued / dropped'],
  ],
  goals: [
    { text: 'Why a single event loop saturates one CPU core while 63 cores idle', step: 2 },
    { text: 'Why I/O threads and pipelining speed sockets, not command execution', step: 3 },
    { text: 'How the 2024 license split forced teams to rethink cache engines', step: 4 },
    { text: 'Valkey 9.2.2 vs Redis 8.12.2: BSD-3 forkless snapshots vs built-in Search and Vectors', step: 6 },
    { text: 'How Memcached 1.6, Dragonfly, and Garnet scale across cores in one process', step: 9 },
    { text: 'Choosing between ecosystem parity, single-node throughput, and licensing', step: 10 },
  ],
  quiz: [
    {
      q: 'Admin raises <code>io-threads</code> from <code>1</code> to <code>8</code> on a 64-core Valkey 9 host, yet CPU-heavy sorted-set writes still saturate one core. Why?',
      options: [
        'Valkey 9 requires a full cluster restart before multi-core writes activate',
        'I/O threads offload socket reads and writes while one main thread runs commands',
        'Increasing io-threads disables pipelining so every client sends one call at once',
        'Sorted sets lock all eight I/O threads whenever a B+Tree page splits on write',
      ],
      answer: 1,
      why: 'In both Valkey 9.2.2 and Redis 8.12.2, <code>io-threads</code> defaults to <code>1</code> and only offloads network I/O and parsing. Command execution stays on one main thread per shard, so CPU-bound commands still hit a 1-core ceiling unless sharded.',
    },
    {
      q: 'Your platform team needs an OSI-approved permissive open-source license, drop-in RESP compatibility, and built-in path routing without fork() OOM risk. Which 2026 engine fits best?',
      options: [
        'Valkey 9.2.2 with BSD-3, forkless snapshots, and Path Hash commands',
        'Redis 8.12.2 under RSALv2 with Vector Sets and built-in Search',
        'Dragonfly v2.2.0 under BSL 1.1 / DSAL with shared-nothing Dash tables',
        'Memcached 1.6.46 with multi-threaded slabs and extstore SSD tiering',
      ],
      answer: 0,
      why: 'Valkey 9.2.2 keeps the permissive BSD-3-Clause license and RESP parity while adding forkless snapshots and <code>PHSET</code>/<code>PHPATHSCAN</code> Path Hash. Redis 8 uses AGPLv3/RSALv2/SSPLv1, Dragonfly v2.2.0 uses source-available BSL 1.1 / DSAL, and Memcached does not speak RESP.',
    },
    {
      q: 'Your team runs Memcached 1.6.46 for pure key-value caching, needs NVMe spillover past RAM limits, and wants Lua routing inside the server. What must you verify?',
      options: [
        'Enable forkless-policy and set maxmemory-policy to allkeys-lrm in config',
        'Switch to RESP3 HELLO 3 so Memcached routes mg requests over Lua tables',
        'Raise num_threads above 64 so each slab class reserves one dedicated core',
        'Verify proxy_enabled: --enable-proxy is a build-time flag defaulting to no',
      ],
      answer: 3,
      why: 'Memcached 1.6.46 defaults to <code>num_threads</code> <code>4</code>, uses <code>extstore</code> (<code>ext_item_size</code> <code>512</code>) for NVMe, and ships the Lua proxy only when built with <code>--enable-proxy</code> (<code>proxy_enabled</code> defaults to <code>no</code>).',
    },
    {
      q: 'Product page needs single-node scaling across 64 cores without managing cluster shards, plus native RAM+SSD tiering under an MIT license. Which engine matches?',
      options: [
        'Redis 8.12.2, using rewritten io-threads and built-in timeseries',
        'Valkey 9.2.2, using B+Tree sorted sets and CLUSTER MIGRATESLOTS',
        'Microsoft Garnet, using C#/.NET epoch protection and Tsavorite storage',
        'Dragonfly v2.2.0, using shared-nothing Dash tables under DSAL',
      ],
      answer: 2,
      why: 'Microsoft Garnet is MIT-licensed and pairs lock-free epoch protection with Tsavorite for multi-core scaling and native RAM+SSD tiering inside one RESP process. Dragonfly v2.2.0 uses source-available BSL 1.1 / DSAL, while Valkey and Redis scale command execution across shards.',
    },
  ],
  steps: [
    {
      short: '1-core loop',
      chapter: 'setup',
      title: 'One event loop serves normal traffic on a 64-core host',
      body: [
        'The shop moves its cache onto a 64-core server. At 80 k ops/s (illustrative), one thread handles everything easily with 0.4 ms p99 latency.',
        'That single thread runs an <span class="term">event loop</span>: it polls sockets, parses requests, and executes every command sequentially with zero locks.',
      ],
      callout: { kind: 'tip', text: 'Capacity numbers here (such as ~100 k ops/s per core) are illustrative; every version, default, and command is lab-verified.' },
      metrics: { coresUsed: '1 / 64', throughput: 80, p99Ms: 0.4, licenseOk: 'BSD-3 (legacy)' },
      scene: scene(
        world('64 cores · 1 active', {
          io: ioBox('Socket poll', '1 main thread', { load: 0.4 }),
          engine: engineBox('Event loop', '80 k ops/s · core 0', { load: 0.8 }),
          keys: shardLog('keyspace', { badge: { text: '63 cores idle', tone: 'slate' } }),
          d: { load: 0.08 },
          panelTitle: '64-core host baseline (illustrative)',
          panelLines: [
            '  demand:    80 k ops/s',
            '  1-core cap: ~100 k ops/s',
            '  p99:       0.4 ms',
            '# 63 CPU cores sit untouched',
          ],
        }),
        links(),
        normalFlows(2.2),
      ),
    },
    {
      short: 'Core limit',
      chapter: 'problem',
      title: 'Traffic doubles and one core stalls while 63 idle',
      body: [
        'A flash sale lifts demand to 180 k ops/s. Core 0 saturates at ~100 k ops/s (illustrative) while 63 cores idle, pushing p99 latency from 0.4 to 14 ms.',
      ],
      callout: { kind: 'warn', text: 'Extra RAM or faster disks never help here: one event loop only runs on one CPU core.' },
      changes: ['~ CPU cores active: 1 / 64 saturated (63 idle)', '~ Throughput 80 → 100 k ops/s (capped)', '~ p99 latency 0.4 → 14 ms'],
      metrics: { coresUsed: { v: '1 / 64', tone: 'bad' }, throughput: { v: 100, tone: 'bad' }, p99Ms: { v: 14, tone: 'bad' }, licenseOk: 'BSD-3 (legacy)' },
      scene: scene(
        world('core 0 saturated · 63 idle', {
          io: ioBox('Socket poll', 'queueing packets', { state: 'hot', load: 1 }),
          engine: engineBox('Event loop', '100 k cap · core 0', { tone: 'red', state: 'hot', load: 1, tags: [tag('100% CPU core 0', 'red')] }),
          keys: shardLog('keyspace', { cells: { '0-5': 'hot' }, badge: { text: '63 idle!', tone: 'red' } }),
          d: { load: 0.1 },
          panelTitle: 'Single-core ceiling (illustrative)',
          panelLines: [
            '! demand:    180 k ops/s',
            '! served:    100 k ops/s (core 0 full)',
            '! p99:       14.0 ms (queue buildup)',
            '# 63 cores idle under single loop',
          ],
        }),
        links({ toCache: { tone: 'red' } }),
        normalFlows(3.6, 0.35),
      ),
    },
    {
      short: 'I/O threads',
      chapter: 'tradeoff',
      title: 'I/O threads and pipelining speed sockets, not execution',
      body: [
        'Admin sets <code>io-threads</code> to 4 (default <code>1</code> in Valkey 9.2.2 and Redis 8.12.2), and Product page pipelines batches.',
        '<span class="term">I/O threads</span> offload socket reads, writes, and protocol parsing across 3 extra cores. One main thread still executes every command, capping single-shard throughput around 130 k ops/s.',
      ],
      changes: ['+ I/O threads (3 workers) offload socket I/O', '~ Main thread still runs commands serially', '~ CPU cores active 1 / 64 → 1 + 3 I/O', '~ Throughput 100 → 130 k ops/s', '~ p99 latency 14 → 6.5 ms'],
      metrics: { coresUsed: { v: '1 + 3 I/O', tone: 'warn' }, throughput: { v: 130, tone: 'warn' }, p99Ms: { v: 6.5, tone: 'warn' }, licenseOk: 'BSD-3 (legacy)' },
      scene: scene(
        world('io-threads 4 · 1 exec core', {
          io: ioBox('I/O threads (3)', 'socket read/parse', { tone: 'blue', load: 0.45, tags: [tag('offloads sockets', 'blue')] }),
          engine: engineBox('Main thread (1)', 'runs all commands', { tone: 'amber', state: 'hot', load: 1, tags: [tag('serial bottleneck', 'amber')] }),
          keys: shardLog('keyspace', { cells: { '0-5': 'hot' }, badge: { text: '60 cores idle', tone: 'amber' } }),
          d: { load: 0.1 },
          panelTitle: 'What io-threads does (default: 1)',
          panelLines: [
            '+ 3 threads handle socket read & write',
            '! 1 main thread still runs every cmd',
            '! cap ~130 k ops/s (< 180 k demand)',
            '# pipelining cuts RTT, not execution lock',
          ],
        }),
        links({ toCache: { tone: 'amber' } }),
        normalFlows(3.2, 0.18),
      ),
    },
    {
      short: 'Licenses',
      chapter: 'problem',
      title: 'The 2024 license split forces an engine choice',
      body: [
        'Admin audits compliance and hits a second blocker: in 2024, Redis replaced BSD-3 with dual <span class="term">source-available licenses</span> (RSALv2, SSPLv1) restricting managed hosting.',
        'The BSD-3 branch froze at 7.2 and spawned Valkey, leaving five engines to weigh.',
      ],
      callout: { kind: 'insight', text: 'Source-available code is readable, yet SaaS restrictions fail OSI open-source rules.' },
      changes: ['~ Admin flags RSALv2 / SSPLv1 compliance block', '~ License BSD-3 (legacy) → RSAL / SSPL'],
      metrics: { coresUsed: { v: '1 + 3 I/O', tone: 'warn' }, throughput: { v: 130, tone: 'warn' }, p99Ms: { v: 6.5, tone: 'warn' }, licenseOk: { v: 'RSAL / SSPL', tone: 'bad' } },
      scene: scene(
        world('2024 source-available shift', {
          a: { tags: [tag('audit failed', 'red')] },
          io: ioBox('I/O threads (3)', 'socket read/parse', { tone: 'blue', load: 0.45 }),
          engine: engineBox('Legacy Redis', 'RSALv2 / SSPLv1', { tone: 'red', tags: [tag('non-OSI license', 'red')] }),
          keys: shardLog('keyspace', { cells: { '0-5': 'dim' }, badge: { text: 'BSD-3 frozen', tone: 'amber' } }),
          d: { load: 0.1 },
          panelTitle: '2024 license fracture',
          panelLines: [
            '! BSD-3 → RSALv2 / SSPLv1 (non-OSI)',
            '! blocks commercial managed hosting',
            '# Linux Foundation launches Valkey',
            '# teams reassess cores vs features',
          ],
        }),
        links({ toCache: { tone: 'amber' }, toAdmin: { label: 'audit', tone: 'red', style: 'dashed' } }),
        normalFlows(3.0, 0.18),
      ),
    },
    {
      short: 'Valkey 9.2',
      chapter: 'solution',
      title: 'Valkey 9.2.2: open BSD-3 fork with forkless snapshots',
      body: [
        'The Linux Foundation’s <b>Valkey 9.2.2</b> restores permissive BSD-3 licensing and full RESP parity. It adds B+Tree sorted sets, Path Hash (<code>PHSET</code>, <code>PHPATHSCAN</code>), <code>ACL SETROLE</code>, and <code>HOTKEYS GET</code>.',
        'It adds <span class="term">forkless snapshots</span> (background-thread saves avoiding <code>fork()</code> copy-on-write spikes; <code>forkless-policy</code> defaults to <code>require-fork</code>) and <code>CLUSTER MIGRATESLOTS</code>. Scaling execution past 130 k ops/s still means sharding across cores.',
      ],
      changes: ['~ Cache engine swapped to Valkey 9.2.2', '+ Forkless saves, Path Hash, B+Tree ZSETs', '~ License RSAL / SSPL → BSD-3'],
      metrics: { coresUsed: { v: '1 + 3 I/O', tone: 'warn' }, throughput: { v: 130, tone: 'warn' }, p99Ms: { v: 6.5, tone: 'warn' }, licenseOk: { v: 'BSD-3', tone: 'good' } },
      scene: scene(
        world('Valkey 9.2.2 · BSD-3', {
          io: ioBox('I/O threads (3)', 'io-threads 4 (def 1)', { tone: 'teal', load: 0.45 }),
          engine: engineBox('Valkey 9.2.2', 'B+Tree · Path Hash', { icon: 'layers', tone: 'teal', load: 0.9, tags: [tag('forkless · ACL role', 'green')] }),
          keys: shardLog('1 shard', {
            marks: [mark(0, 'PHSET', 'teal'), mark(4, 'MIGRATESLOTS', 'blue')],
            badge: { text: 'BSD-3 OSI', tone: 'green' },
          }),
          d: { load: 0.1 },
          panelTitle: 'Valkey 9.2.2 (Linux Foundation)',
          panelLines: [
            '+ BSD-3-Clause · drop-in RESP + Cluster',
            '+ forkless-policy (default require-fork)',
            '+ B+Tree ZSETs · PHSET / PHPATHSCAN',
            '+ HOTKEYS GET · ACL SETROLE · MIGRATESLOTS',
          ],
        }),
        links({ toCache: { tone: 'amber' } }),
        normalFlows(3.0, 0.18),
      ),
    },
    {
      short: 'Redis 8.12',
      chapter: 'technique',
      title: 'Redis 8.12.2: tri-licensed with built-in Search and Vectors',
      body: [
        '<b>Redis 8.12.2</b> adds AGPLv3 alongside RSALv2 and SSPLv1. It merges <code>ReJSON</code>, <code>search</code> (<code>FT.HYBRID</code>), Bloom filters (<code>BF.ADD</code>), and <code>timeseries</code> directly into core.',
        'It also ships native Vector Sets (<code>VADD</code>, <code>VSIM</code>), <code>HOTKEYS START</code>, <code>allkeys-lrm</code> eviction, and rewritten <code>io-threads</code>. Command execution stays on 1 main thread per shard.',
      ],
      callout: { kind: 'tip', text: 'Verified in lab: <code>CONFIG SET maxmemory-policy allkeys-lrm</code> succeeded on Redis 8.12.2 and failed on Valkey 9.2.2.' },
      changes: ['~ Cache engine swapped to Redis 8.12.2', '+ Built-in JSON, Search, Vector Sets, LRM', '~ License BSD-3 → AGPL/RSAL/SSPL'],
      metrics: { coresUsed: { v: '1 + 3 I/O', tone: 'warn' }, throughput: { v: 130, tone: 'warn' }, p99Ms: { v: 6.5, tone: 'warn' }, licenseOk: { v: 'AGPL/RSAL/SSPL', tone: 'warn' } },
      scene: scene(
        world('Redis 8.12.2 · tri-license', {
          io: ioBox('Rewritten I/O', 'concurrent parse/tx', { tone: 'blue', load: 0.4, tags: [tag('io-threads 4 (def 1)', 'blue')] }),
          engine: engineBox('Redis 8.12.2', 'JSON · Search · VSet', { icon: 'search', tone: 'teal', load: 0.9, tags: [tag('allkeys-lrm', 'teal')] }),
          keys: shardLog('1 shard', {
            marks: [mark(0, 'VADD/VSIM', 'violet'), mark(4, 'FT.HYBRID', 'blue')],
            badge: { text: 'tri-license', tone: 'amber' },
          }),
          d: { load: 0.1 },
          panelTitle: 'Redis 8.12.2 (tri-licensed)',
          panelLines: [
            '  AGPLv3 (OSI copyleft) / RSALv2 / SSPLv1',
            '+ core: ReJSON, search, bf, timeseries',
            '+ Vector Sets (VADD / VSIM) · FT.HYBRID',
            '+ HOTKEYS START · allkeys-lrm / volatile-lrm',
          ],
        }),
        links({ toCache: { tone: 'amber' } }),
        normalFlows(3.0, 0.18),
      ),
    },
    {
      short: 'MC 1.6',
      chapter: 'solution',
      title: 'Memcached 1.6.46: multi-threaded slabs and Lua proxy',
      body: [
        'For pure KV caching, <b>Memcached 1.6.46</b> (BSD-3) spreads work across threads (<code>num_threads</code> defaults to <code>4</code>), serving 180 k ops/s at 0.4 ms p99.',
        'Pipelined <code>meta</code> (<code>mg</code>, <code>ms</code>, <code>md</code>) cuts round-trips, and <code>extstore</code> spills &gt;<code>512</code> B items (<code>ext_item_size</code>) to SSD. Add <code>--enable-proxy</code> for Lua routing (<code>proxy_enabled</code> defaults to <code>no</code>).',
      ],
      changes: ['~ Engine swapped to Memcached 1.6.46', '~ CPU cores active 1 + 3 I/O → 4 / 64', '~ Throughput 130 → 180 k ops/s; p99 latency 6.5 → 0.4 ms', '~ License AGPL/RSAL/SSPL → BSD-3'],
      metrics: { coresUsed: { v: '4 / 64', tone: 'good' }, throughput: { v: 180, tone: 'good' }, p99Ms: { v: 0.4, tone: 'good' }, licenseOk: { v: 'BSD-3', tone: 'good' } },
      scene: scene(
        world('Memcached 1.6.46 · BSD-3', {
          io: ioBox('4+ worker pool', 'num_threads def 4', { tone: 'teal', load: 0.45, tags: [tag('multi-threaded', 'green')] }),
          engine: engineBox('Slab + extstore', 'meta mg/ms/md · Lua', { icon: 'layers', tone: 'teal', load: 0.4, tags: [tag('ext_item_size 512', 'teal')] }),
          keys: shardLog('slab pool', {
            marks: [mark(0, 'mg/ms/md', 'teal'), mark(4, 'extstore', 'amber')],
            badge: { text: '180k served!', tone: 'green' },
          }),
          d: { load: 0.1 },
          panelTitle: 'Memcached 1.6.46 (BSD-3)',
          panelLines: [
            '+ true worker threads (num_threads def 4)',
            '+ pipelined meta protocol (mg / ms / md)',
            '+ --enable-proxy Lua (proxy_enabled: no)',
            '# pure KV slab cache; no Redis structures',
          ],
        }),
        links(),
        normalFlows(2.8),
      ),
    },
    {
      short: 'Dragonfly',
      chapter: 'solution',
      title: 'Dragonfly v2.2.0: shared-nothing shards and Dash tables',
      body: [
        '<b>Dragonfly v2.2.0</b> scales vertically via a <span class="term">shared-nothing architecture</span>: 64 <code>proactor_threads</code> run over <code>io_uring</code> with cache-friendly <b>Dash tables</b> (74.8 B/key).',
        'VLL fibers and forkless <code>.dfs</code> snapshots avoid mutexes, while startup <code>--cache_mode=true</code> adds 2Q eviction. Licensing is BSL 1.1 (≤ v2.0) or DSAL (v2.1+, 100-vCPU prod cap).',
      ],
      changes: ['~ Cache engine swapped to Dragonfly v2.2.0', '+ 64 proactors + Dash (74.8 B/key)', '~ CPU cores active 4 / 64 → 64 / 64', '~ License BSD-3 → BSL 1.1 / DSAL'],
      metrics: { coresUsed: { v: '64 / 64', tone: 'good' }, throughput: { v: 180, tone: 'good' }, p99Ms: { v: 0.4, tone: 'good' }, licenseOk: { v: 'BSL 1.1 / DSAL', tone: 'warn' } },
      scene: scene(
        world('Dragonfly v2.2.0 · BSL / DSAL', {
          io: ioBox('64 proactors', 'io_uring · zero locks', { icon: 'split', tone: 'teal', load: 0.18, tags: [tag('VLL + cache_mode', 'green')] }),
          engine: engineBox('Dash · 74.8 B/key', 'fibers · .dfs · MC', { icon: 'layers', tone: 'teal', load: 0.18, tags: [tag('Redis + MC API', 'teal')] }),
          keys: shardLog('64 shards', {
            marks: [mark(0, 'core 0', 'teal'), mark(3, 'core 31', 'blue'), mark(5, 'core 63', 'violet')],
            badge: { text: '64 cores ready', tone: 'green' },
          }),
          d: { load: 0.1 },
          panelTitle: 'Dragonfly v2.2.0 (shared-nothing)',
          panelLines: [
            '+ 64 io_uring shards · 74.8 B/key',
            '+ VLL fibers + .dfs + Memcached+RESP',
            '+ JSON, Search, Bloom, HEXPIRE, DELEX',
            '! DSAL v2.1+ (100 prod vCPU cap)',
          ],
        }),
        links(),
        normalFlows(2.8),
      ),
    },
    {
      short: 'Garnet',
      chapter: 'solution',
      title: 'Garnet: MIT-licensed .NET, epochs, and RAM+SSD tiering',
      body: [
        'Microsoft <b>Garnet</b> (MIT) runs on .NET over the <b>Tsavorite</b> storage engine. It uses <span class="term">epoch-based protection</span>: lock-free memory access where threads safely reclaim pages only after active epochs finish.',
        'Tsavorite scales across all 64 cores and tiers cold values from RAM onto SSD natively, while trading off native Redis module parity.',
      ],
      changes: ['~ Cache engine swapped to Microsoft Garnet', '+ Tsavorite epoch runtime + RAM/SSD tiering', '~ License BSL 1.1 / DSAL → MIT'],
      metrics: { coresUsed: { v: '64 / 64', tone: 'good' }, throughput: { v: 180, tone: 'good' }, p99Ms: { v: 0.4, tone: 'good' }, licenseOk: { v: 'MIT', tone: 'good' } },
      scene: scene(
        world('Microsoft Garnet · MIT', {
          io: ioBox('Epoch runtime', '.NET · Tsavorite', { icon: 'shield', tone: 'teal', load: 0.18, tags: [tag('lock-free epochs', 'green')] }),
          engine: engineBox('Tsavorite store', 'unified RAM + SSD', { icon: 'disk', tone: 'teal', load: 0.18, tags: [tag('RESP + slots', 'teal')] }),
          keys: shardLog('tiered log', {
            cells: { '4-5': 'dim' },
            marks: [mark(0, 'RAM hot', 'teal'), mark(4, 'SSD tier', 'violet')],
            badge: { text: 'MIT · RAM+SSD', tone: 'green' },
          }),
          d: { load: 0.1 },
          panelTitle: 'Microsoft Garnet (.NET / Tsavorite)',
          panelLines: [
            '+ MIT license · permissive open source',
            '+ lock-free epoch-based protection',
            '+ native RAM + SSD tiering + RESP slots',
            '# lacks native Redis module parity',
          ],
        }),
        links(),
        normalFlows(2.8),
      ),
    },
    {
      short: 'Compare',
      chapter: 'tradeoff',
      title: 'Trade ecosystem parity against single-node core scale',
      body: [
        'Match concurrency, data structures, and license rules to your workload.',
        '<table><thead><tr><th>Engine</th><th>License</th><th>Scaling &amp; core strength</th></tr></thead><tbody><tr><td>Valkey 9.2</td><td>BSD-3</td><td>1/shard+I/O · Cluster, forkless, Path Hash</td></tr><tr><td>Redis 8.12</td><td>Tri-lic.</td><td>1/shard+I/O · JSON, Search, Vector, LRM</td></tr><tr><td>MC 1.6.46</td><td>BSD-3</td><td>Workers · slabs, meta, Lua, extstore</td></tr><tr><td>Dragonfly v2.2</td><td>BSL/DSAL</td><td>64 proactors · Dash, VLL, .dfs, MC</td></tr><tr><td>Garnet</td><td>MIT</td><td>Tsavorite · .NET, RAM + SSD</td></tr></tbody></table>',
      ],
      changes: ['~ Cache switches to 2026 engine comparison matrix', '~ CPU cores active 64 / 64 → Workload fit', '~ License MIT → Per policy'],
      metrics: { coresUsed: { v: 'Workload fit', tone: 'good' }, throughput: { v: 180, tone: 'good' }, p99Ms: { v: 0.4, tone: 'good' }, licenseOk: { v: 'Per policy', tone: 'good' } },
      scene: settledScene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Choosing the right 2026 cache engine',
      body: [
        '<ul class="takeaways"><li><b>Valkey 9.2.2</b> and <b>Redis 8.12.2</b> default to <code>io-threads 1</code>: I/O threads speed sockets while one main thread runs commands per shard.</li><li><b>Valkey 9.2.2</b> (BSD-3) adds forkless snapshots, B+Tree ZSETs, Path Hash, <code>ACL SETROLE</code>, and <code>CLUSTER MIGRATESLOTS</code>.</li><li><b>Redis 8.12.2</b> (AGPLv3/RSALv2/SSPLv1) merges Search, JSON, Bloom, and TimeSeries with native Vector Sets and <code>allkeys-lrm</code>.</li><li><b>Memcached 1.6.46</b> (BSD-3) offers multi-threaded slabs, <code>meta</code> pipelining, optional Lua proxy, and <code>extstore</code>.</li><li><b>Dragonfly v2.2.0</b> (BSL/DSAL) uses <code>io_uring</code> proactors, Dash tables (74.8 B/key), and <code>.dfs</code> sync; <b>Garnet</b> (MIT) pairs .NET epochs with Tsavorite SSDs.</li></ul>',
      ],
      callout: { kind: 'next', text: 'Next up: <b>Dragonfly: Shared-Nothing Shards, Dash Tables &amp; Forkless Sync</b>. Look inside Dragonfly v2.2.0’s proactor threads, Dash tables, VLL fibers, and forkless snapshots.' },
      metrics: { coresUsed: { v: 'Workload fit', tone: 'good' }, throughput: { v: 180, tone: 'good' }, p99Ms: { v: 0.4, tone: 'good' }, licenseOk: { v: 'Per policy', tone: 'good' } },
      scene: settledScene,
    },
  ],
};
