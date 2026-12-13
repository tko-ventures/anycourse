import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// The cast: shoppers, admin price writer, Product page app server, Database,
// Shard 1 (Primary + optional Replica), optional NVMe flash tier, and info panel.
const shoppers = (o = {}) => box(72, 125, 'Shoppers', { icon: 'users', tone: 'orange', sub: 'browsers', ...o });
const admin = (o = {}) => box(72, 305, 'Admin', { icon: 'gear', tone: 'amber', sub: 'price writer', ...o });
const app = (o = {}) => box(220, 215, 'Product page', { icon: 'service', tone: 'blue', sub: 'app server', ...o });
const db = (o = {}) => box(220, 410, 'Database', { icon: 'db', tone: 'violet', sub: 'products', ...o });

const shard = (label, sub, o = {}) => zone(434, 185, 206, 288, label, { tone: 'teal', sub, ...o });
const primary = (o = {}) => box(434, 108, 'Primary', { icon: 'broker', tone: 'teal', sub: '128 GiB RAM', ...o });
const replica = (o = {}) => box(434, 266, 'Replica', { icon: 'broker', tone: 'teal', sub: 'read-only standby', ...o });
const nvme = (o = {}) => box(684, 165, 'NVMe flash', { icon: 'disk', tone: 'teal', sub: '864 GiB cold tail', ...o });

const info = (y, title, lines, o = {}) => panel(674, y, title, lines, { w: 248, ...o });

// Links: shoppers & admin → app → primary / replica / db; primary ↔ replica; nodes → nvme.
const req = (o = {}) => link('shoppers', 'app', { label: 'GET', fromSide: 'b', toSide: 'l', toShift: -12, labelAt: 0.28, ...o });
const adm = (o = {}) => link('admin', 'app', { label: 'write', fromSide: 't', toSide: 'l', toShift: 12, labelAt: 0.28, ...o });
const toDb = (o = {}) => link('app', 'db', { label: '2% miss', fromSide: 'b', toSide: 't', ...o });
const toPrimary = (o = {}) => link('app', 'primary', { label: 'read / write', fromSide: 'r', fromShift: -12, toSide: 'l', mid: 0.48, ...o });
const toReplica = (o = {}) => link('app', 'replica', { label: 'active', fromSide: 'r', fromShift: 12, toSide: 'l', mid: 0.52, ...o });
const repl = (o = {}) => link('primary', 'replica', { label: 'async repl', fromSide: 'b', toSide: 't', labelAt: 0.64, ...o });
const pNvme = (o = {}) => link('primary', 'nvme', { label: 'spill', fromSide: 'r', toSide: 'l', toShift: -12, mid: 0.72, labelAt: 0.30, ...o });
const rNvme = (o = {}) => link('replica', 'nvme', { label: 'tail', fromSide: 'r', toSide: 'l', toShift: 12, mid: 0.72, labelAt: 0.30, ...o });

const baseReads = (target = 'toPrimary', rate = 2.2) => [
  { path: ['req', target], kind: 'query', bounce: true, back: 'ack', rate },
  { path: ['adm', target], kind: 'query', bounce: true, back: 'ack', rate: 0.5 },
  { path: ['req', target, `-${target}`, 'toDb'], kind: 'query', bounce: true, back: 'ack', rate: 0.3 },
];

const nvmeSettledScene = scene(
  {
    shoppers: shoppers(),
    admin: admin(),
    app: app(),
    db: db({ load: 0.08 }),
    shard: shard('8 shards', '1,024 GiB tiered'),
    primary: primary({ sub: '24 GiB RAM × 8', tags: [tag('92% RAM hit', 'green')] }),
    replica: replica({ sub: '24 GiB RAM × 8', tags: [tag('Zstd synced', 'green')] }),
    nvme: nvme({ sub: '864 GiB · compacting', tags: [tag('ext_max_frag 0.80', 'amber')] }),
    info: info(375, 'NVMe tiering tradeoffs', [
      '+ 92% hot RAM reads:   0.5 ms',
      '  8% cold NVMe reads:  1.8 ms',
      '! compact < 80% full:  3.6 ms p99',
      '# flash wears on rewrite churn',
    ]),
  },
  {
    req: req(),
    adm: adm(),
    toDb: toDb(),
    toPrimary: toPrimary(),
    repl: repl({ label: 'Zstd repl', tone: 'teal' }),
    pNvme: pNvme({ label: 'compact', style: 'dashed' }),
    rNvme: rNvme({ label: 'tail', style: 'dashed' }),
  },
  [
    ...baseReads('toPrimary', 2.2),
    { path: ['repl'], kind: 'repl', rate: 1.0 },
    { path: ['pNvme'], kind: 'batch', bounce: true, back: 'ack', rate: 0.8 },
    { path: ['rNvme'], kind: 'batch', bounce: true, back: 'ack', rate: 0.5 },
  ],
);

export default {
  id: 'replication-failover-tiering',
  title: 'Replication, Failover, Forkless Sync & NVMe Tiering',
  summary: 'Survive crashes with async failover, dodge fork() OOMs in Valkey 9.2, and cut costs via NVMe tiering.',
  minutes: 11,
  level: 'intermediate',
  metrics: [
    { key: 'failoverS', label: 'Recovery time', unit: 's', better: 'lower' },
    { key: 'forkRam', label: 'RAM used', unit: 'GiB', better: 'lower' },
    { key: 'costMonth', label: 'Monthly cost', unit: 'USD', better: 'lower' },
    { key: 'p99Ms', label: 'Read p99', unit: 'ms', better: 'lower' },
  ],
  legend: [
    ['query', 'request'],
    ['ack', 'response'],
    ['repl', 'replication / sync'],
    ['beat', 'heartbeat'],
    ['batch', 'NVMe tier I/O'],
    ['fail', 'error / dropped'],
  ],
  goals: [
    { text: 'Why a primary crash triggers a database miss storm without a replica', step: 2 },
    { text: 'How async replication and automatic failover keep recovery fast', step: 4 },
    { text: 'Why partitions risk split-brain writes and lost updates', step: 5 },
    { text: 'How Valkey 9.2 forkless snapshots and Zstd streaming avoid fork() OOM kills', step: 7 },
    { text: 'How Memcached extstore and Garnet Tsavorite spill cold values to NVMe', step: 9 },
    { text: 'Why NVMe tiering trades tail latency and compaction I/O for lower cost', step: 10 },
  ],
  quiz: [
    {
      q: 'During a network partition, Product page loses touch with the old primary, while Admin still writes A = 19.90 to it before cluster-node-timeout (15,000 ms) promotes the replica. What happens when the partition heals?',
      options: [
        'The cluster merges both keys and keeps A = 19.90 because its write is newer',
        'The old primary rejoins as a replica and drops its divergent A = 19.90 write',
        'The promoted replica steps down automatically so Admin’s write survives',
        'replica-read-only blocks all reads across the cluster until manual repair',
      ],
      answer: 1,
      why: 'Valkey and Redis Cluster replicate asynchronously rather than running per-write consensus. Once the replica is promoted, the isolated old primary rejoins as a replica, resyncs, and discards its split-brain writes.',
    },
    {
      q: 'A 128 GiB Valkey 9.2 cache on a 192 GiB host runs a full replica sync under heavy write traffic. Why can default forkless-policy (require-fork) trigger an OOM kill, and how do you fix it?',
      options: [
        'CoW copies dirty pages past 192 GiB; enable forkless-infrastructure-enabled and prefer-forkless',
        'Zstd streaming buffers the whole snapshot in RAM first; disable rdbcompression first',
        'Full sync queues all client writes in RAM; raise cluster-node-timeout past 60,000 ms',
        'The replica writes snapshots onto NVMe first; set replica-read-only to no on startup',
      ],
      answer: 0,
      why: 'With require-fork, fork() shares 128 GiB via copy-on-write, so write churn duplicates modified pages past 192 GiB. Enabling forkless-infrastructure-enabled yes at startup and forkless-policy prefer-forkless streams snapshots on a thread without duplicating pages.',
    },
    {
      q: 'An online shop stores 1 TiB of product payloads: 160 GiB of hot items get 92% of reads, and 864 GiB of cold ≥ 1 KiB blobs get 8%. How does NVMe tiering slash DRAM cost safely?',
      options: [
        'Move all keys, hash indexes, and hot values onto NVMe so shards need zero DRAM',
        'Drop standby replicas on cold shards so only hot 160 GiB shards replicate writes',
        'Raise ext_item_size to 1 MiB so every product payload stays pinned in DRAM',
        'Keep indexes and hot items in RAM; spill cold values to NVMe via extstore or Tsavorite',
      ],
      answer: 3,
      why: 'Memcached extstore (ext_item_size 512 B default) and Garnet Tsavorite keep indexes and hot values in DRAM while spilling cold payloads to NVMe flash. Putting indexes on disk or pinning everything in RAM loses speed or savings.',
    },
    {
      q: 'After enabling Memcached extstore, steady reads stay fast, yet heavy update churn fills SSD I/O and raises p99 read latency. Which mechanism causes this?',
      options: [
        'Memcached calls fork() every 60 s to flush dirty slabs, freezing worker threads',
        'replica-read-only bounces cold NVMe reads through the primary node twice',
        'NVMe tail reads plus background compaction of pages under ext_max_frag add SSD I/O',
        'ext_item_size compresses every 512-byte key on the CPU before reading DRAM',
      ],
      answer: 2,
      why: 'Reads for cold items fetch from NVMe instead of DRAM, adding ~1–2 ms tail latency. When free flash pages run low, background compaction rewrites live values out of pages less full than ext_max_frag (0.80 default), contending with SSD reads.',
    },
  ],
  steps: [
    {
      short: 'Single node',
      chapter: 'setup',
      title: 'One primary shard serves hot product reads',
      body: [
        'A <span class="term">primary shard</span> owns a key range and serves every read and write. Here one holds 128 GiB of hot product pages.',
        'It runs on one 192 GiB RAM host costing $1,200 a month (illustrative). Reads finish in 0.5 ms p99, and only 2% miss to the database.',
      ],
      metrics: { failoverS: null, forkRam: 128, costMonth: 1200, p99Ms: 0.5 },
      scene: scene(
        {
          shoppers: shoppers(),
          admin: admin(),
          app: app(),
          db: db({ load: 0.08 }),
          shard: shard('Shard 1', '192 GiB host'),
          primary: primary({ load: 0.35 }),
          info: info(185, 'Shard 1 baseline (illustrative)', [
            '  dataset:   128 GiB in RAM',
            '  host RAM:  192 GiB ($1,200/mo)',
            '+ p99 read:  0.5 ms',
            '+ DB load:   2% cache misses',
          ]),
        },
        { req: req(), adm: adm(), toDb: toDb(), toPrimary: toPrimary() },
        baseReads(),
      ),
    },
    {
      short: 'Cold crash',
      chapter: 'problem',
      title: 'Losing the only node triggers a database miss storm',
      body: [
        'A kernel panic reboots the primary host. Every cached product in RAM vanishes at once.',
        'While the host reboots and rewarms over roughly 300 s, 100% of requests miss straight into the database. Queues back up and p99 read latency jumps from 0.5 to 450 ms.',
      ],
      callout: { kind: 'warn', text: 'Once your database is sized for a 98% cache hit rate, losing the cache and restarting cold multiplies origin traffic by 50×.' },
      changes: ['~ Primary crashed; RAM used cleared (128 GiB lost)', '~ Recovery time 300 s cold rebuild', '~ Database overloaded by 100% misses', '~ Read p99 0.5 → 450 ms'],
      metrics: { failoverS: { v: 300, tone: 'bad' }, forkRam: null, costMonth: 1200, p99Ms: { v: 450, tone: 'bad' } },
      scene: scene(
        {
          shoppers: shoppers(),
          admin: admin(),
          app: app(),
          db: db({ load: 1, state: 'hot', tags: [tag('miss storm', 'red')] }),
          shard: shard('Shard 1', 'down', { state: 'down' }),
          primary: primary({ state: 'down', sub: '0 GiB · cold', tags: [tag('crashed', 'red')] }),
          info: info(185, 'Cold restart outage', [
            '! 128 GiB memory wiped',
            '! ~300 s reboot + rewarm',
            '! 100% reads hit database',
            '! read p99: 0.5 → 450 ms',
          ]),
        },
        { req: req(), adm: adm(), toDb: toDb({ label: '100% miss', tone: 'red' }), toPrimary: toPrimary({ style: 'fail' }) },
        [
          { path: ['req', 'toDb'], kind: 'fail', bounce: true, back: 'fail', rate: 2.8 },
          { path: ['adm', 'toDb'], kind: 'fail', bounce: true, back: 'fail', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'Async replica',
      chapter: 'solution',
      title: 'Add a warm replica with asynchronous replication',
      body: [
        'Pair the primary with a standby replica on a second 192 GiB host. In <span class="term">asynchronous replication</span>, the primary replies to clients immediately and streams writes to that standby in the background.',
        'Valkey 9 and Redis 8 default <code>replica-read-only</code> to <code>yes</code> so stray writes cannot diverge on the standby. Redundancy doubles monthly cost from $1,200 to $2,400.',
      ],
      changes: ['+ Standby replica receiving async stream', '~ Primary recovered (128 GiB warm)', '~ Recovery time cleared (standby ready)', '~ Monthly cost $1,200 → $2,400', '~ Read p99 450 → 0.5 ms'],
      metrics: { failoverS: null, forkRam: 128, costMonth: 2400, p99Ms: 0.5 },
      scene: scene(
        {
          shoppers: shoppers(),
          admin: admin(),
          app: app(),
          db: db({ load: 0.08 }),
          shard: shard('Shard 1', '2 × 192 GiB hosts'),
          primary: primary({ load: 0.35 }),
          replica: replica({ tags: [tag('replica-read-only: yes', 'teal')] }),
          info: info(185, 'Async primary-replica', [
            '+ primary acks writes first',
            '+ async stream to replica',
            '  replica-read-only = yes',
            '  fleet cost: $1,200 → $2,400/mo',
          ]),
        },
        { req: req(), adm: adm(), toDb: toDb(), toPrimary: toPrimary(), repl: repl() },
        [...baseReads(), { path: ['repl'], kind: 'repl', rate: 1.2 }],
      ),
    },
    {
      short: 'Auto failover',
      chapter: 'technique',
      title: 'Promote the replica when cluster heartbeats time out',
      body: [
        'Now the primary dies again. Peers stop receiving heartbeats and wait <code>cluster-node-timeout</code> (default <code>15000</code> ms in Valkey 9 and Redis 8) before declaring it down.',
        'Cluster quorum then runs an automatic <span class="term">failover</span>, promoting the warm replica in roughly 16 s instead of a 300 s cold rebuild. The database stays calm.',
      ],
      callout: { kind: 'tip', text: 'Setting <code>cluster-node-timeout</code> too low triggers false failovers on brief GC or network pauses; 15,000 ms trades a short pause for stability.' },
      changes: ['~ Primary down; replica promoted in 16 s', '~ Product page routes to promoted replica', '~ Recovery time 16 s vs 300 s cold rebuild'],
      metrics: { failoverS: { v: 16, tone: 'good' }, forkRam: 128, costMonth: 2400, p99Ms: 0.5 },
      scene: scene(
        {
          shoppers: shoppers(),
          admin: admin(),
          app: app(),
          db: db({ load: 0.09 }),
          shard: shard('Shard 1', 'failover complete'),
          primary: primary({ state: 'down', sub: 'unreachable', tags: [tag('down', 'red')] }),
          replica: replica({ sub: '128 GiB · promoted', tags: [tag('new primary', 'green')] }),
          info: info(185, 'Automatic failover (16 s)', [
            '  cluster-node-timeout = 15000 ms',
            '+ +1 s election & route update',
            '+ recovery: 16 s (was 300 s)',
            '+ DB shielded at 2% misses',
          ]),
        },
        {
          req: req(),
          adm: adm(),
          toDb: toDb(),
          toReplica: toReplica(),
          repl: repl({ label: 'beat lost', style: 'fail', labelAt: 0.75 }),
        },
        [...baseReads('toReplica'), { path: ['repl'], kind: 'beat', rate: 0.7 }],
      ),
    },
    {
      short: 'Split-brain',
      chapter: 'tradeoff',
      title: 'Network partitions risk split-brain writes and lost updates',
      body: [
        'Async replication skips cross-node waits, so an unshipped tail write on a crashing primary disappears.',
        'A network partition can also cause <span class="term">split-brain</span>, where two nodes accept writes as primary on opposite sides of the break. Here Admin’s stale write to the isolated primary vanishes once it rejoins as a replica.',
      ],
      callout: { kind: 'insight', text: 'Setting <code>min-replicas-to-write</code> (default <code>0</code>) makes an isolated primary reject writes once replicas disconnect, trading write availability for lower data loss.' },
      changes: ['~ Partition splits primary from replica', '~ Old primary accepts stale A = 19.90 write', '~ Recovery time 16 s warning window'],
      metrics: { failoverS: { v: 16, tone: 'warn' }, forkRam: 128, costMonth: 2400, p99Ms: 0.5 },
      scene: scene(
        {
          shoppers: shoppers(),
          admin: admin(),
          app: app(),
          db: db({ load: 0.09 }),
          shard: shard('Shard 1', 'partitioned'),
          primary: primary({ state: 'hot', sub: 'isolated primary', tags: [tag('stale: A=19.90', 'red')] }),
          replica: replica({ sub: 'promoted primary', tags: [tag('leader: A=24.90', 'green')] }),
          info: info(185, 'Async replication risks', [
            '! stale primary takes A = 19.90',
            '+ promoted node holds A = 24.90',
            '! rejoin wipes 19.90 & tail',
            '# min-replicas-to-write guards',
          ]),
        },
        {
          req: req(),
          adm: adm(),
          toDb: toDb(),
          toPrimary: toPrimary({ label: 'stale write', style: 'dashed', tone: 'red' }),
          toReplica: toReplica(),
          repl: repl({ label: 'partition!', style: 'fail', labelAt: 0.75 }),
        },
        [
          { path: ['req', 'toReplica'], kind: 'query', bounce: true, back: 'ack', rate: 2 },
          { path: ['adm', 'toPrimary'], kind: 'fail', bounce: true, back: 'fail', rate: 0.8 },
          { path: ['repl'], kind: 'fail', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'Fork() OOM',
      chapter: 'problem',
      title: 'Copy-on-write fork() doubles RAM under heavy write churn',
      body: [
        'After healing, a replacement replica requests a full sync (or <code>BGSAVE</code> runs). Even with <code>repl-diskless-sync</code> defaulting to <code>yes</code>, traditional snapshots call <code>fork()</code>.',
        'OS <span class="term">copy-on-write</span> shares pages between parent and child after <code>fork()</code>, copying each 4 KiB page only when a write modifies it. Under 75% write churn, RAM swells to 128 + 96 = 224 GiB on a 192 GiB host and triggers an OOM kill.',
      ],
      callout: { kind: 'warn', text: 'Teams using fork-based snapshots often over-provision 50–100% idle RAM per host just to survive write-heavy resyncs.' },
      changes: ['~ Heavy writes during fork() resync', '~ RAM used 128 → 224 GiB (OOM kill)', '~ Recovery time cleared; Read p99 0.5 → 450 ms'],
      metrics: { failoverS: null, forkRam: { v: 224, tone: 'bad' }, costMonth: 2400, p99Ms: { v: 450, tone: 'bad' } },
      scene: scene(
        {
          shoppers: shoppers(),
          admin: admin(),
          app: app(),
          db: db({ load: 1, state: 'hot', tags: [tag('OOM fallback', 'red')] }),
          shard: shard('Shard 1', '192 GiB host OOM'),
          primary: primary({ state: 'hot', sub: '224 GiB CoW spike', tags: [tag('OOM killed', 'red')] }),
          replica: replica({ state: 'dim', sub: 'full resync stalled', tags: [tag('waiting sync', 'amber')] }),
          info: info(185, 'fork() CoW memory spike', [
            '  dataset base:    128 GiB',
            '! 75% CoW dirty:   +96 GiB',
            '! peak RAM:        224 GiB',
            '! host limit:      192 GiB → OOM',
          ]),
        },
        {
          req: req(),
          adm: adm(),
          toDb: toDb({ label: 'OOM miss', tone: 'red' }),
          toPrimary: toPrimary({ style: 'fail' }),
          repl: repl({ label: 'sync aborted', style: 'fail', labelAt: 0.75 }),
        },
        [
          { path: ['req', 'toDb'], kind: 'fail', bounce: true, back: 'fail', rate: 2.6 },
          { path: ['adm', 'toPrimary'], kind: 'fail', rate: 1.4 },
          { path: ['repl'], kind: 'fail', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Forkless sync',
      chapter: 'solution',
      title: 'Valkey 9.2 forkless snapshots and Zstd streaming',
      body: [
        'A Valkey 9.2 <span class="term">forkless snapshot</span> walks key metadata on a background thread inside the same process instead of calling <code>fork()</code>. Enable <code>forkless-infrastructure-enabled</code> (<code>yes</code> at startup, ~4 bytes/key) and set <code>forkless-policy</code> to <code>prefer-forkless</code> (default <code>require-fork</code>).',
        'For 250M keys (~0.93 GiB metadata), RAM stays at 129 GiB with zero CoW spikes. Setting <code>repl-compression</code> and <code>rdbcompression</code> to <code>zstd</code> shrinks sync bandwidth (~60% on compressible payloads) for modest CPU.',
      ],
      callout: { kind: 'tip', text: 'Dragonfly v2.2.0 similarly avoids <code>fork()</code> CoW spikes via per-shard <code>.dfs</code> snapshots and parallel multi-stream replication (<code>replica_partial_sync</code>).' },
      changes: ['+ Valkey 9.2 prefer-forkless + Zstd sync', '~ RAM used 224 → 129 GiB (no CoW spike)', '~ Read p99 450 → 0.7 ms'],
      metrics: { failoverS: null, forkRam: { v: 129, tone: 'good' }, costMonth: 2400, p99Ms: 0.7 },
      scene: scene(
        {
          shoppers: shoppers(),
          admin: admin(),
          app: app(),
          db: db({ load: 0.08 }),
          shard: shard('Shard 1', 'Valkey 9.2 forkless'),
          primary: primary({ load: 0.45, sub: '129 GiB · no fork()', tags: [tag('prefer-forkless', 'green')] }),
          replica: replica({ sub: '128 GiB · Zstd sync', tags: [tag('Zstd synced', 'green')] }),
          info: info(185, 'Valkey 9.2 forkless + Zstd', [
            '+ forkless-infrastructure-enabled',
            '  = yes (startup, +4 B/key)',
            '+ forkless-policy prefer-forkless',
            '+ repl-compression zstd (~60% off)',
          ]),
        },
        {
          req: req(),
          adm: adm(),
          toDb: toDb(),
          toPrimary: toPrimary(),
          repl: repl({ label: 'Zstd sync', tone: 'teal' }),
        },
        [...baseReads(), { path: ['repl'], kind: 'repl', rate: 1.5 }],
      ),
    },
    {
      short: '1 TiB budget',
      chapter: 'problem',
      title: 'Scaling a 1 TiB cold tail purely in RAM breaks the budget',
      body: [
        'Catalog growth expands the cache 8× to 8 replicated shards holding 1,024 GiB (1 TiB) across 16 hosts. The monthly bill jumps from $2,400 to $19,200.',
        'Yet access logs remain skewed: 160 GiB of popular products serve 92% of reads. The 864 GiB cold tail gets just 8% of traffic.',
      ],
      changes: ['~ Cluster scaled 1 → 8 shards', '~ RAM used 129 → 1,024 GiB', '~ Monthly cost $2,400 → $19,200', '~ Read p99 0.7 → 0.5 ms'],
      metrics: { failoverS: null, forkRam: { v: 1024, tone: 'bad' }, costMonth: { v: 19200, tone: 'bad' }, p99Ms: 0.5 },
      scene: scene(
        {
          shoppers: shoppers(),
          admin: admin(),
          app: app(),
          db: db({ load: 0.08 }),
          shard: shard('8 shards', '1,024 GiB RAM'),
          primary: primary({ load: 0.35, sub: '128 GiB × 8 nodes' }),
          replica: replica({ sub: '128 GiB × 8 nodes' }),
          info: info(185, '1 TiB pure-DRAM fleet', [
            '  8 shards × 2 = 16 RAM hosts',
            '! RAM used:   1,024 GiB ($19,200)',
            '+ hot 160 GiB: 92% of all reads',
            '! cold 864 GiB: only 8% of reads',
          ]),
        },
        {
          req: req(),
          adm: adm(),
          toDb: toDb(),
          toPrimary: toPrimary(),
          repl: repl({ label: 'Zstd repl', tone: 'teal' }),
        },
        [...baseReads(), { path: ['repl'], kind: 'repl', rate: 1.2 }],
      ),
    },
    {
      short: 'NVMe tiering',
      chapter: 'solution',
      title: 'Keep hot keys in RAM; spill cold values to NVMe',
      body: [
        'Memcached <span class="term">extstore</span> keeps keys, headers, and small items in RAM while spilling cold values past <code>ext_item_size</code> (<code>512</code> bytes default) to NVMe flash. Garnet’s <span class="term">Tsavorite</span> engine spans RAM and SSD tiers in one lock-free hybrid log.',
        'The 8 shard pairs drop from 1,024 to 192 GiB of RAM (160 GiB hot values plus 32 GiB indexes). Moving 864 GiB to local NVMe cuts cost 75% to $4,800/month.',
      ],
      callout: { kind: 'insight', text: 'Dragonfly v2.2.0 (<code>--tiered_prefix</code>) also spills cold strings ≥ <code>64</code> B (<code>tiered_min_value_size</code>) via <code>io_uring</code> <code>O_DIRECT</code> when free RAM drops below <code>0.5</code>.' },
      changes: ['+ NVMe flash holding 864 GiB cold values', '~ RAM used 1,024 → 192 GiB (-81%)', '~ Monthly cost $19,200 → $4,800 (-75%)', '~ Read p99 0.5 → 1.8 ms (NVMe tail)'],
      metrics: { failoverS: null, forkRam: { v: 192, tone: 'good' }, costMonth: { v: 4800, tone: 'good' }, p99Ms: { v: 1.8, tone: 'warn' } },
      scene: scene(
        {
          shoppers: shoppers(),
          admin: admin(),
          app: app(),
          db: db({ load: 0.08 }),
          shard: shard('8 shards', '1,024 GiB tiered'),
          primary: primary({ sub: '24 GiB RAM × 8', tags: [tag('92% RAM hit', 'green')] }),
          replica: replica({ sub: '24 GiB RAM × 8', tags: [tag('Zstd synced', 'green')] }),
          nvme: nvme({ tags: [tag('ext_item_size 512', 'teal')] }),
          info: info(375, 'extstore & Tsavorite tiering', [
            '+ DRAM: 160 GiB hot + 32 GiB idx',
            '+ NVMe: 864 GiB cold values',
            '+ cost: 16 × $300 = $4,800/mo',
            '  8% tail: ~1.8 ms on NVMe',
          ]),
        },
        {
          req: req(),
          adm: adm(),
          toDb: toDb(),
          toPrimary: toPrimary(),
          repl: repl({ label: 'Zstd repl', tone: 'teal' }),
          pNvme: pNvme(),
          rNvme: rNvme({ style: 'dashed' }),
        },
        [
          ...baseReads(),
          { path: ['repl'], kind: 'repl', rate: 1.1 },
          { path: ['pNvme'], kind: 'batch', bounce: true, back: 'ack', rate: 0.6 },
          { path: ['rNvme'], kind: 'batch', bounce: true, back: 'ack', rate: 0.4 },
        ],
      ),
    },
    {
      short: 'Tail & wear',
      chapter: 'tradeoff',
      title: 'NVMe trades tail latency and compaction I/O for savings',
      body: [
        'Reading NVMe flash takes microseconds plus I/O queuing rather than nanoseconds in DRAM, lifting cold reads to ~1.8 ms (illustrative). As keys expire or update, flash pages leave holes and need background <span class="term">compaction</span>, copying live values to fresh pages and freeing fragmented blocks.',
        'When free flash pages drop low, Memcached compacts pages less full than <code>ext_max_frag</code> (<code>0.80</code> default = 80% full). Under heavy update churn, compaction I/O contends with reads, lifting p99 to 3.6 ms and wearing SSD flash.',
      ],
      callout: { kind: 'insight', text: 'Skip NVMe tiering when payloads are tiny (< 512 B, where indexes dominate RAM), writes churn constantly, or p99 must stay sub-millisecond.' },
      changes: ['~ Heavy writes trigger NVMe page compaction', '~ Read p99 1.8 → 3.6 ms under compaction I/O'],
      metrics: { failoverS: null, forkRam: { v: 192, tone: 'good' }, costMonth: { v: 4800, tone: 'good' }, p99Ms: { v: 3.6, tone: 'warn' } },
      scene: nvmeSettledScene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Surviving failures and scaling past RAM budgets',
      body: [
        '<ul class="takeaways"><li><b>Async replicas</b> prevent cold-restart database storms: <code>cluster-node-timeout</code> (<code>15000</code> ms) drives ~16 s failovers, while <code>replica-read-only</code> stays <code>yes</code>.</li><li>Network partitions risk lost tail writes and brief <b>split-brain</b> writes on an isolated old primary.</li><li><code>fork()</code> snapshots can double RAM via <b>copy-on-write</b>; Valkey 9.2 <code>forkless-policy</code> (<code>prefer-forkless</code>) and Zstd <code>repl-compression</code> prevent OOMs and cut sync traffic.</li><li>Memcached <b>extstore</b> (<code>ext_item_size</code> 512 B) and Garnet <b>Tsavorite</b> keep indexes and hot items in RAM while spilling cold tails to NVMe.</li><li>NVMe tiering slashes RAM cost, but adds tail latency and background <b>compaction</b> (<code>ext_max_frag</code> 0.80) under churn.</li></ul>',
      ],
      callout: { kind: 'next', text: 'Next up: <b>Multi-Tier L1 + L2 (HybridCache, Caffeine &amp; Moka)</b>. Cut network hops and serialization on hot keys by putting a fast L1 inside every app process.' },
      metrics: { failoverS: null, forkRam: { v: 192, tone: 'good' }, costMonth: { v: 4800, tone: 'good' }, p99Ms: { v: 3.6, tone: 'warn' } },
      scene: nvmeSettledScene,
    },
  ],
};
