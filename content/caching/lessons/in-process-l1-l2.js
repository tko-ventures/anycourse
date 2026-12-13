import { box, log, zone, panel, link, tag, mark, scene } from '../../../engine/kit.js';

// The cast: shoppers on the left, two of the shop’s 40 app servers (each with an
// optional in-process L1 log inside its process zone), shared Valkey L2 in the middle,
// Database on the right, and a diagnostic panel below.
const shoppers = (o = {}) => box(64, 215, 'Shoppers', { icon: 'users', tone: 'orange', sub: 'browsers', ...o });
const app = (n, o = {}) => box(246, n === 1 ? 82 : 342, 'Product page', { icon: 'service', tone: 'blue', sub: `app ${n} of 40`, ...o });
const appZone = (n, sub, o = {}) => zone(256, n === 1 ? 112 : 372, 224, 180, `App ${n}`, { tone: 'blue', sub, ...o });
const l1Log = (n, o = {}) =>
  log(244, n === 1 ? 160 : 420, 'L1', {
    slots: 3,
    to: 3,
    keys: ['A', 'B', 'C'],
    offsets: false,
    tone: 'teal',
    ...o,
  });

const l2Zone = (sub, o = {}) => zone(515, 212, 224, 128, 'Valkey L2', { tone: 'teal', sub, ...o });
const l2Keys = (o = {}) =>
  log(515, 225, 'shared keys', {
    slots: 6,
    to: 6,
    keys: ['A', 'B', 'C', 'D', 'E', 'F'],
    labelAt: 'top',
    offsets: false,
    tone: 'teal',
    ...o,
  });
const db = (o = {}) => box(722, 212, 'Database', { icon: 'db', tone: 'violet', sub: 'SKUs & variants', ...o });
const info = (title, lines, o = {}) => panel(595, 432, title, lines, { w: 340, ...o });

const baseLinks = ({ r1 = {}, c1 = {}, c2 = {}, d1 = {}, d2 = {}, hasL1 = true, l1a = {}, l1b = {} } = {}) => ({
  r1: link('shoppers', 'app1', { label: 'GET', fromSide: 't', toSide: 'l', labelAt: 0.65, ...r1 }),
  r2: link('shoppers', 'app2', { fromSide: 'b', toSide: 'l' }),
  ...(hasL1
    ? {
        l1a: link('app1', 'l1_1', { fromSide: 'b', toSide: 't', heads: 'end', ...l1a }),
        l1b: link('app2', 'l1_2', { fromSide: 'b', toSide: 't', heads: 'end', ...l1b }),
      }
    : {}),
  c1: link('app1', 'l2Zone', { label: 'L2 GET', fromSide: 'r', fromShift: 12, toSide: 't', toShift: -50, labelAt: 0.48, ...c1 }),
  c2: link('app2', 'l2Zone', { fromSide: 'r', fromShift: -12, toSide: 'b', toShift: -50, ...c2 }),
  d1: link('app1', 'db', { label: 'on miss', fromSide: 'r', fromShift: -12, toSide: 't', labelAt: 0.88, ...d1 }),
  d2: link('app2', 'db', { fromSide: 'r', fromShift: 10, toSide: 'b', ...d2 }),
});

const l2OnlyFlows = (kind = 'query', back = 'ack', rate = 2.0) => [
  { path: ['r1', 'c1'], kind, bounce: true, back, rate },
  { path: ['r2', 'c2'], kind, bounce: true, back, rate },
  { path: ['d1'], kind: 'query', bounce: true, back: 'ack', rate: 0.3 },
];

const twoTierFlows = ({ l1Rate = 2.8, l2Rate = 0.8, dbRate = 0.25, l1Kind = 'query', l1Back = 'ack' } = {}) => [
  { path: ['r1', 'l1a'], kind: l1Kind, bounce: true, back: l1Back, rate: l1Rate },
  { path: ['r2', 'l1b'], kind: l1Kind, bounce: true, back: l1Back, rate: l1Rate },
  { path: ['r1', 'c1'], kind: 'query', bounce: true, back: 'ack', rate: l2Rate },
  { path: ['r2', 'c2'], kind: 'query', bounce: true, back: 'ack', rate: l2Rate },
  { path: ['d1'], kind: 'query', bounce: true, back: 'ack', rate: dbRate },
];

const settledScene = scene(
  {
    shoppers: shoppers(),
    app1Zone: appZone(1, '2k head · 8 MB'),
    app1: app(1, { load: 0.22 }),
    l1_1: l1Log(1, { badge: { text: '85% hit', tone: 'green' }, marks: [mark(0, 'bounded + inval', 'teal', 'bottom')] }),
    app2Zone: appZone(2, '2k head · 8 MB'),
    app2: app(2, { load: 0.22 }),
    l1_2: l1Log(2, { badge: { text: '85% hit', tone: 'green' }, marks: [mark(0, 'bounded + inval', 'teal', 'bottom')] }),
    l2Zone: l2Zone('24k/s · long tail'),
    l2Keys: l2Keys(),
    db: db({ load: 0.08 }),
    info: info('Healthy L1 + L2 profile', [
      '+ L1 head:  2k items (~8 MB)',
      '+ off-heap, []byte slab, or Moka',
      '+ push inval: ~25 ms cross-node drift',
      '+ L2 QPS:   160k → 24k/s (-85%)',
    ]),
  },
  baseLinks(),
  [
    ...twoTierFlows({ l1Rate: 2.8, l2Rate: 0.65, dbRate: 0.25 }),
    { path: ['-c2'], kind: 'inval', rate: 0.5 },
  ],
);

export default {
  id: 'in-process-l1-l2',
  title: 'Multi-Tier L1 + L2 (HybridCache, Caffeine & Moka)',
  summary: 'Slash L2 traffic and CPU with an in-process L1 cache, bound cross-node drift, and dodge GC pauses.',
  minutes: 10,
  level: 'intermediate',
  metrics: [
    { key: 'p99Ms', label: 'Read p99', unit: 'ms', better: 'lower' },
    { key: 'l2Qps', label: 'L2 traffic', unit: 'k/s', better: 'lower' },
    { key: 'appCpu', label: 'App CPU', unit: '%', better: 'lower' },
    { key: 'driftMs', label: 'Max L1 drift', unit: 'ms', better: 'lower' },
  ],
  legend: [
    ['query', 'request'],
    ['ack', 'response'],
    ['beat', 'coalesced / TTL'],
    ['inval', 'invalidation'],
    ['fail', 'saturated / GC pause'],
  ],
  goals: [
    { text: 'Why fetching JSON over TCP from L2 burns app CPU and raises tail latency', step: 2 },
    { text: 'How an in-process L1 cache removes network hops and deserialization overhead', step: 3 },
    { text: 'How HybridCache unifies L1, L2, and single-flight request coalescing', step: 4 },
    { text: 'Why cross-node staleness leaves peer app servers serving old L1 copies', step: 5 },
    { text: 'How short L1 TTLs and invalidation signals bound cross-node drift', step: 7 },
    { text: 'Why millions of heap objects in L1 trigger stop-the-world GC pauses', step: 8 },
  ],
  quiz: [
    {
      q: 'During a flash sale, 40 app servers fetch a hot 4 KB JSON product from Valkey L2 at 160,000 req/s. Adding a bounded 500-key W-TinyLFU L1 cache cuts L2 traffic by 80%. Why does app CPU also plunge?',
      options: [
        'Valkey stops checking TTLs when fewer app servers query it',
        'Local L1 hits return native objects in RAM without TCP or JSON parsing',
        'W-TinyLFU compresses every JSON payload inside Valkey before replying',
        'L1 caches send all traffic directly to the database on every fifth read',
      ],
      answer: 1,
      why: 'Every network L2 hit forces the app to read sockets and deserialize 4 KB of JSON into heap objects. Serving hot hits as live objects from process RAM eliminates both socket I/O and repeated JSON decoding.',
    },
    {
      q: 'An online shop sets <code>Expiration</code> to 1 hour and <code>LocalCacheExpiration</code> to 5 seconds in .NET 9 <code>HybridCache</code>. When App 1 writes a new price to L2, what happens to App 2’s L1 copy without push invalidation?',
      options: [
        'HybridCache forces App 2 to flush its entire L1 on every L2 write',
        'App 2 bypasses its L1 automatically whenever L2 gets a newer write',
        'App 2 keeps serving its stale L1 copy for up to 5 seconds until expiry',
        'L2 blocks App 1’s write for 1 hour until every L1 copy expires together',
      ],
      answer: 2,
      why: 'Without an invalidation push, App 2 does not know App 1 updated L2. Setting <code>LocalCacheExpiration</code> to 5 seconds caps that cross-node stale window while keeping the 1-hour L2 copy intact.',
    },
    {
      q: 'On a busy App 1 node, a popular key’s 5-second L1 entry expires while 100 concurrent threads request it at once. How does <code>HybridCache.GetOrCreateAsync</code> handle the burst?',
      options: [
        'One thread fetches L2 and fills L1 while the other 99 await that result',
        'All 100 threads fetch L2 in parallel and keep whichever reply wins last',
        'It returns a null error immediately to 99 threads until L1 warms up',
        'It disables L1 for that key permanently and routes future hits to L2',
      ],
      answer: 0,
      why: '<code>HybridCache</code> provides built-in per-process stampede protection (single-flight coalescing). Only one caller invokes the factory or L2 fallback per key while concurrent callers share the single result.',
    },
    {
      q: 'A team expands a Java or Go on-heap L1 cache from 500 entries to 2,000,000 live object graphs (~4 GB heap). L2 QPS drops, yet p99 read latency jumps from 1.4 ms to 180 ms. Why?',
      options: [
        'Valkey throttles clients whose local hit rate exceeds 90%',
        'W-TinyLFU stops evicting entries once key counts cross one million',
        'TCP sockets close automatically when app servers read L2 less often',
        'The runtime garbage collector pauses threads while tracing millions of pointers',
      ],
      answer: 3,
      why: 'On-heap caches holding millions of live pointers force JVM and Go garbage collectors to scan massive object graphs, causing stop-the-world pauses. Keeping L1 bounded to the hot head, using off-heap storage or pointer-free byte slices (BigCache/FreeCache), or using Rust Moka avoids this.',
    },
  ],
  steps: [
    {
      short: 'L2 baseline',
      chapter: 'setup',
      title: 'Forty app servers fetch every cached read from Valkey L2',
      body: [
        'Our shop runs 40 Product page app servers (two are drawn) sharing one <b>Valkey L2</b> cluster. At 40,000 req/s (illustrative), 98% of reads hit Valkey L2 and 800 q/s miss to the database.',
        'Every L2 read pays a 1.2 ms network RTT, and hits decode a 4 KB JSON product payload. That burns nearly 160 MB/s of JSON parsing across the fleet, leaving app CPU at 28% and read p99 at 1.8 ms.',
      ],
      metrics: { p99Ms: 1.8, l2Qps: 40, appCpu: 28, driftMs: null },
      scene: scene(
        {
          shoppers: shoppers(),
          app1: app(1, { load: 0.28 }),
          app2: app(2, { load: 0.28 }),
          l2Zone: l2Zone('1.2 ms RTT · 40k/s'),
          l2Keys: l2Keys(),
          db: db({ load: 0.08 }),
          info: info('L2-only baseline (illustrative)', [
            '  fleet:     40 app servers',
            '  traffic:   40k req/s (4 KB JSON)',
            '  L2 RTT:    1.2 ms + JSON parse',
            '+ app CPU:   28% · p99 1.8 ms',
          ]),
        },
        baseLinks({ hasL1: false }),
        l2OnlyFlows('query', 'ack', 1.8),
      ),
    },
    {
      short: 'TCP & JSON',
      chapter: 'problem',
      title: 'Hot reads over TCP burn app CPU on JSON deserialization',
      body: [
        'A flash sale jumps traffic 4× to 160,000 req/s, skewed toward top products A–C. Without local memory caching, every server still queries Valkey L2 at 160 k/s, with 3,200 q/s missing to the database.',
        'Repeatedly allocating and parsing identical 4 KB JSON payloads creates heavy <span class="term">deserialization overhead</span>: CPU and memory work spent decoding bytes into objects. Fleet parsing nears 640 MB/s, driving app CPU to 86% and queuing read p99 to 9.4 ms.',
      ],
      callout: { kind: 'warn', text: 'Hot keys rarely change across thousands of reads a second. Paying a network hop and JSON parse per read wastes most of your app CPU.' },
      changes: [
        '~ Traffic 40k → 160k req/s across 40 servers',
        '~ App 1 and App 2 CPU overloaded (28 → 86%)',
        '~ Valkey L2 saturated at 160 k/s (3.2 k/s DB misses)',
        '~ Read p99 1.8 → 9.4 ms',
      ],
      metrics: { p99Ms: { v: 9.4, tone: 'bad' }, l2Qps: { v: 160, tone: 'bad' }, appCpu: { v: 86, tone: 'bad' }, driftMs: null },
      scene: scene(
        {
          shoppers: shoppers(),
          app1: app(1, { load: 0.86, state: 'hot', tags: [tag('86% CPU · JSON', 'red')] }),
          app2: app(2, { load: 0.86, state: 'hot', tags: [tag('86% CPU · JSON', 'red')] }),
          l2Zone: l2Zone('160k/s · saturated'),
          l2Keys: l2Keys({ cells: { 0: 'hot', 1: 'hot', 2: 'hot' } }),
          db: db({ load: 0.16 }),
          info: info('Sale spike bottleneck', [
            '! ~640 MB/s JSON (160k × 4 KB)',
            '! every read pays 1.2 ms TCP RTT',
            '! app CPU: 86% (GC + parse churn)',
            '! read p99: 1.8 → 9.4 ms',
          ]),
        },
        baseLinks({ hasL1: false, c1: { tone: 'red', label: '160k/s' }, c2: { tone: 'red' } }),
        [
          { path: ['r1', 'c1'], kind: 'fail', bounce: true, back: 'fail', rate: 3.4 },
          { path: ['r2', 'c2'], kind: 'fail', bounce: true, back: 'fail', rate: 3.4 },
          { path: ['d1'], kind: 'query', bounce: true, back: 'ack', rate: 0.4 },
        ],
      ),
    },
    {
      short: 'Add L1 cache',
      chapter: 'solution',
      title: 'Put a small L1 cache inside each app process',
      body: [
        'Add an <span class="term">in-process L1 cache</span> inside each server’s memory using <b>Caffeine</b> (Java) or <b>Otter</b> (Go) with W-TinyLFU, or <b>Moka</b> (Rust) with TinyLFU. It keeps ready-to-use objects in local RAM with zero network hops.',
        'Sized to 500 hot keys with frequency-filtered admission and a 60 s TTL, L1 absorbs 80% of reads in ~50 ns. L2 traffic drops 80% to 32 k/s, app CPU falls to 24%, and read p99 reaches 1.5 ms.',
      ],
      callout: { kind: 'tip', text: 'W-TinyLFU (Caffeine, Otter) and TinyLFU (Moka) filter out one-hit long-tail scans, keeping popular items A–C pinned in local RAM.' },
      changes: [
        '+ In-process L1 in App 1 and App 2',
        '~ L2 traffic 160 → 32 k/s (-80%)',
        '~ App CPU 86 → 24%',
        '~ Read p99 9.4 → 1.5 ms',
        '+ Max L1 drift 60,000 ms (60 s L1 TTL)',
      ],
      metrics: { p99Ms: { v: 1.5, tone: 'good' }, l2Qps: { v: 32, tone: 'good' }, appCpu: { v: 24, tone: 'good' }, driftMs: { v: 60000, tone: 'warn' } },
      scene: scene(
        {
          shoppers: shoppers(),
          app1Zone: appZone(1, 'L1 · 500 keys'),
          app1: app(1, { load: 0.24 }),
          l1_1: l1Log(1, { badge: { text: '80% hit', tone: 'green' }, marks: [mark(0, '60 s TTL', 'amber', 'bottom')] }),
          app2Zone: appZone(2, 'L1 · 500 keys'),
          app2: app(2, { load: 0.24 }),
          l1_2: l1Log(2, { badge: { text: '80% hit', tone: 'green' }, marks: [mark(0, '60 s TTL', 'amber', 'bottom')] }),
          l2Zone: l2Zone('32k/s · 20% miss'),
          l2Keys: l2Keys(),
          db: db({ load: 0.16 }),
          info: info('In-process L1 wins', [
            '+ 80% L1 hits: ~50 ns, zero JSON',
            '+ L2 QPS:   160k → 32k/s (-80%)',
            '+ app CPU:  86% → 24%',
            '  p99: 1.5 ms (20% L2 miss tail)',
          ]),
        },
        baseLinks(),
        twoTierFlows({ l1Rate: 2.8, l2Rate: 0.75, dbRate: 0.3 }),
      ),
    },
    {
      short: 'HybridCache',
      chapter: 'technique',
      title: 'Unify L1, L2, and single-flight coalescing with HybridCache',
      body: [
        'Modern libraries wire <span class="term">multi-tier caching</span> in one API, layering per-process L1 over shared L2 with miss coordination. In .NET 9, <code>HybridCache.GetOrCreateAsync</code> checks L1, falls back to L2, and calls the database only on double misses.',
        'When a hot key’s L1 entry expires under 100 concurrent threads in App 1, per-process single-flight lets one thread fetch L2 and fill L1. The other 99 callers await that result, just like Caffeine <code>LoadingCache</code> or Rust Moka <code>get_with</code>.',
      ],
      changes: [
        '~ App 1 and App 2 enable single-flight coalescing',
        '~ Coalesced L2 miss burst trims Read p99 1.5 → 1.4 ms',
      ],
      metrics: { p99Ms: { v: 1.4, tone: 'good' }, l2Qps: 32, appCpu: 24, driftMs: 60000 },
      scene: scene(
        {
          shoppers: shoppers(),
          app1Zone: appZone(1, 'HybridCache'),
          app1: app(1, { load: 0.24 }),
          l1_1: l1Log(1, { badge: { text: '1-flight', tone: 'teal' }, marks: [mark(0, 'GetOrCreateAsync', 'teal', 'bottom')] }),
          app2Zone: appZone(2, 'HybridCache'),
          app2: app(2, { load: 0.24 }),
          l1_2: l1Log(2, { badge: { text: '1-flight', tone: 'teal' }, marks: [mark(0, 'GetOrCreateAsync', 'teal', 'bottom')] }),
          l2Zone: l2Zone('32k/s · 1-flight'),
          l2Keys: l2Keys(),
          db: db({ load: 0.16 }),
          info: info('Unified L1 + L2 lookup flow', [
            '+ 1. check local L1 (~50 ns)',
            '+ 2. 1-flight lock → fetch L2 once',
            '+ 3. double miss → DB (3.2k/s)',
            '# .NET 9 HybridCache / Moka / Caffeine',
          ]),
        },
        baseLinks({ c1: { label: 'coalesced' } }),
        [
          ...twoTierFlows({ l1Rate: 2.6, l2Rate: 0.65, dbRate: 0.25 }),
          { path: ['c1'], kind: 'beat', bounce: true, back: 'ack', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Node drift',
      chapter: 'problem',
      title: 'App 1 updates L2, while App 2 serves stale L1 copies',
      body: [
        'Each app process holds its own private L1 map. Suppose App 1 lowers product A’s price from 24.90 to 19.90 in the database, writes 19.90 to Valkey L2, and updates its own L1.',
        'App 2 knows nothing about App 1’s write, creating <span class="term">cross-node staleness</span> (peer servers returning older local L1 values after another server updated L2). Shoppers hitting App 2 still see 24.90 for up to 60,000 ms until App 2’s L1 TTL runs out.',
      ],
      callout: { kind: 'warn', text: 'Deleting or updating a key in Valkey L2 does not clear copies trapped inside 39 other app servers’ L1 maps.' },
      changes: [
        '~ App 1 updates A = 19.90 in Database, Valkey L2, and its L1',
        '~ App 2 L1 still serves stale A = 24.90',
        '~ Max L1 drift 60,000 ms (unacceptable)',
      ],
      metrics: { p99Ms: 1.4, l2Qps: 32, appCpu: 24, driftMs: { v: 60000, tone: 'bad' } },
      scene: scene(
        {
          shoppers: shoppers(),
          app1Zone: appZone(1, 'writes A=19.90'),
          app1: app(1, { load: 0.24 }),
          l1_1: l1Log(1, { cells: { 0: 'hot' }, badge: { text: 'A=19.90', tone: 'green' }, marks: [mark(0, 'updated', 'green', 'bottom')] }),
          app2Zone: appZone(2, 'stale copy!'),
          app2: app(2, { load: 0.24 }),
          l1_2: l1Log(2, { cells: { 0: 'dim' }, badge: { text: 'A=24.90', tone: 'red' }, marks: [mark(0, 'stale 60 s', 'red', 'bottom')] }),
          l2Zone: l2Zone('A = 19.90 fresh'),
          l2Keys: l2Keys({ cells: { 0: 'hot' } }),
          db: db({ load: 0.16 }),
          info: info('Cross-node staleness split', [
            '+ Database & L2:  A = 19.90',
            '+ App 1 L1:       A = 19.90',
            '! App 2 L1:       A = 24.90 (60 s!)',
            '# L2 write never notifies App 2',
          ]),
        },
        baseLinks({ c1: { label: 'write 19.90', tone: 'green' }, d1: { label: 'commit 19.90', tone: 'green', labelAt: 0.85 } }),
        [
          { path: ['r1', 'l1a'], kind: 'query', bounce: true, back: 'ack', rate: 2.2 },
          { path: ['r2', 'l1b'], kind: 'fail', bounce: true, back: 'fail', rate: 2.2 },
          { path: ['d1'], kind: 'query', bounce: true, back: 'ack', rate: 0.5 },
          { path: ['c1'], kind: 'query', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Short L1 TTL',
      chapter: 'solution',
      title: 'Bound cross-node drift with a short L1 TTL',
      body: [
        'The simplest defense gives L1 a much shorter TTL than L2. In .NET 9 <code>HybridCacheEntryOptions</code>, set <code>LocalCacheExpiration</code> to 5 s while keeping L2 <code>Expiration</code> at 1 hour.',
        'Caffeine uses <code>expireAfterWrite</code> set to 5 s for the same cap, cutting App 2’s stale window from 60,000 ms to 5,000 ms. Refreshing 500 keys every 5 s adds 100 reads/s per server, or 40 × 100 = 4,000 reads/s across 40 servers.',
        'L2 traffic ticks up from 32 to 36 k/s, while app CPU holds steady near 24%.',
      ],
      changes: [
        '~ L1 TTL tightened 60 s → 5 s (L2 stays 1 h)',
        '~ Max L1 drift 60,000 → 5,000 ms',
        '~ L2 traffic 32 → 36 k/s (TTL refreshes)',
      ],
      metrics: { p99Ms: 1.4, l2Qps: { v: 36, tone: 'warn' }, appCpu: 24, driftMs: { v: 5000, tone: 'warn' } },
      scene: scene(
        {
          shoppers: shoppers(),
          app1Zone: appZone(1, '5 s L1 TTL'),
          app1: app(1, { load: 0.24 }),
          l1_1: l1Log(1, { badge: { text: '5 s TTL', tone: 'amber' }, marks: [mark(0, 'local 5 s', 'amber', 'bottom')] }),
          app2Zone: appZone(2, '5 s L1 TTL'),
          app2: app(2, { load: 0.24 }),
          l1_2: l1Log(2, { badge: { text: '5 s TTL', tone: 'amber' }, marks: [mark(0, 'local 5 s', 'amber', 'bottom')] }),
          l2Zone: l2Zone('1 h TTL · 36k/s'),
          l2Keys: l2Keys(),
          db: db({ load: 0.16 }),
          info: info('Asymmetric L1 vs L2 TTLs', [
            '+ LocalCacheExpiration: 5 s',
            '+ L2 Expiration:        1 h',
            '  extra L2 refreshes:   +4 k/s',
            '~ max L1 drift: 60 s → 5,000 ms',
          ]),
        },
        baseLinks({ c1: { label: '5 s refresh' } }),
        [
          ...twoTierFlows({ l1Rate: 2.6, l2Rate: 0.85, dbRate: 0.25 }),
          { path: ['c1'], kind: 'beat', bounce: true, back: 'ack', rate: 0.6 },
          { path: ['c2'], kind: 'beat', bounce: true, back: 'ack', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'Push inval',
      chapter: 'technique',
      title: 'Pair a short safety TTL with an invalidation signal',
      body: [
        'Five seconds can still sell mispriced items. Keep the 5 s L1 TTL as a safety net and add an invalidation signal from Valkey L2.',
        'When App 1 writes A = 19.90 to L2, L2 pushes an eviction notice to peer servers. App 2 drops A from L1 within ~25 ms and pulls 19.90 next read, cutting max L1 drift to 25 ms.',
      ],
      callout: { kind: 'insight', text: 'DIY Pub/Sub needs a separate channel and misses external writers. Next lesson covers RESP3 <code>CLIENT TRACKING</code>, where Valkey pushes invalidations over one command socket.' },
      changes: [
        '+ Invalidation signal from Valkey L2 to App 2 L1',
        '~ App 2 evicts stale A immediately',
        '~ Max L1 drift 5,000 → 25 ms',
      ],
      metrics: { p99Ms: 1.4, l2Qps: 36, appCpu: 24, driftMs: { v: 25, tone: 'good' } },
      scene: scene(
        {
          shoppers: shoppers(),
          app1Zone: appZone(1, 'writes + push'),
          app1: app(1, { load: 0.24 }),
          l1_1: l1Log(1, { cells: { 0: 'hot' }, badge: { text: 'A=19.90', tone: 'green' }, marks: [mark(0, '5 s safety', 'teal', 'bottom')] }),
          app2Zone: appZone(2, 'drops A (25 ms)'),
          app2: app(2, { load: 0.24 }),
          l1_2: l1Log(2, { cells: { 0: 'gone' }, badge: { text: '25 ms', tone: 'green' }, marks: [mark(0, 'inval A', 'amber', 'bottom')] }),
          l2Zone: l2Zone('36k/s · push inval'),
          l2Keys: l2Keys({ cells: { 0: 'hot' } }),
          db: db({ load: 0.16 }),
          info: info('Safety TTL + push invalidation', [
            '+ App 1 writes A=19.90 to L2',
            '+ L2 pushes invalidation (~25 ms)',
            '+ App 2 drops A → refetches 19.90',
            '# 5 s TTL remains if packet drops',
          ]),
        },
        baseLinks({ c1: { label: 'write A', tone: 'teal' }, c2: { label: 'push inval', tone: 'amber', heads: 'both', labelAt: 0.45 } }),
        [
          ...twoTierFlows({ l1Rate: 2.5, l2Rate: 0.75, dbRate: 0.25 }),
          { path: ['-c2'], kind: 'inval', rate: 1.1 },
        ],
      ),
    },
    {
      short: 'GC pause trap',
      chapter: 'problem',
      title: 'Millions of on-heap L1 objects trigger stop-the-world GC pauses',
      body: [
        'Seeing 80% L1 hits, the team grows each server’s Java or Go heap L1 to 2,000,000 product-variant objects (~4 GB live heap). L1 hits climb to 95%, cutting L2 traffic to 8 k/s.',
        'Tracing millions of live pointers triggers a <span class="term">stop-the-world GC pause</span> (an app-wide thread freeze while the garbage collector marks or reclaims memory). GC work pushes app CPU to 68% and spikes read p99 to 180 ms.',
      ],
      callout: { kind: 'warn', text: 'An unbounded in-process L1 cache moves memory pressure from Valkey straight into your application’s garbage collector.' },
      changes: [
        '~ On-heap L1 grown to 2,000,000 objects (~4 GB)',
        '~ L2 traffic 36 → 8 k/s (95% L1 hit)',
        '~ App CPU 24 → 68% (GC scanning)',
        '~ Read p99 1.4 → 180 ms (GC pauses)',
      ],
      metrics: { p99Ms: { v: 180, tone: 'bad' }, l2Qps: 8, appCpu: { v: 68, tone: 'bad' }, driftMs: 25 },
      scene: scene(
        {
          shoppers: shoppers(),
          app1Zone: appZone(1, '2M heap · GC!'),
          app1: app(1, { load: 0.68, state: 'hot' }),
          l1_1: l1Log(1, { cells: { '0-2': 'hot' }, badge: { text: '180ms GC', tone: 'red' }, marks: [mark(0, '2M objs · 4 GB', 'red', 'bottom')] }),
          app2Zone: appZone(2, '2M heap · GC!'),
          app2: app(2, { load: 0.68, state: 'hot' }),
          l1_2: l1Log(2, { cells: { '0-2': 'hot' }, badge: { text: '180ms GC', tone: 'red' }, marks: [mark(0, '2M objs · 4 GB', 'red', 'bottom')] }),
          l2Zone: l2Zone('8k/s · idle tail'),
          l2Keys: l2Keys(),
          db: db({ load: 0.16 }),
          info: info('On-heap GC pause trap', [
            '! 2,000,000 live heap object graphs',
            '! GC traces millions of pointers',
            '! app CPU: 24% → 68% (GC threads)',
            '! read p99: 1.4 → 180 ms STW pause',
          ]),
        },
        baseLinks({ r1: { tone: 'red', label: 'stalled' } }),
        [
          { path: ['r1', 'l1a'], kind: 'fail', bounce: true, back: 'fail', rate: 2.2 },
          { path: ['r2', 'l1b'], kind: 'fail', bounce: true, back: 'fail', rate: 2.2 },
          { path: ['r1', 'c1'], kind: 'query', bounce: true, back: 'ack', rate: 0.4 },
          { path: ['d1'], kind: 'query', bounce: true, back: 'ack', rate: 0.25 },
        ],
      ),
    },
    {
      short: 'Bound & slab',
      chapter: 'solution',
      title: 'Bound L1 to the hot head, or use off-heap and byte slabs',
      body: [
        'Keep L1 focused on the hot head, such as 2,000 entries (~8 MB, 85% hit rate), and leave the tail in Valkey L2. Always enforce entry limits like Caffeine <code>maximumSize</code> or Moka <code>max_capacity</code>.',
        'For larger local caches, avoid GC scans with <span class="term">off-heap storage</span> (native memory outside the GC heap, like JVM direct buffers) or pointer-free Go <code>[]byte</code> slabs. Go’s <code>BigCache</code> and <code>FreeCache</code> pack bytes this way, .NET <code>HybridCache</code> pools serialization buffers, and Rust <b>Moka</b> skips GC altogether. App CPU drops to 22% and read p99 returns to 1.4 ms.',
      ],
      changes: [
        '~ L1 bounded to 2,000 hot entries (~8 MB)',
        '~ Read p99 180 → 1.4 ms (zero GC stalls)',
        '~ L2 traffic 8 → 24 k/s (long tail stays in L2)',
        '~ App CPU 68 → 22%',
      ],
      metrics: { p99Ms: { v: 1.4, tone: 'good' }, l2Qps: { v: 24, tone: 'good' }, appCpu: { v: 22, tone: 'good' }, driftMs: { v: 25, tone: 'good' } },
      scene: settledScene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Fast local hits without stale drift or GC stalls',
      body: [
        '<ul class="takeaways"><li>Fetching hot keys over TCP burns network RTT and <b>deserialization overhead</b> on app CPUs.</li><li>A small <b>in-process L1 cache</b> with W-TinyLFU (Caffeine, Otter) or TinyLFU (Moka) cuts L2 QPS and CPU dramatically.</li><li><b>HybridCache</b> unifies L1, L2, and per-process single-flight coalescing under one <code>GetOrCreateAsync</code> API.</li><li>L1 introduces <b>cross-node staleness</b>: pair a short L1 TTL (<code>LocalCacheExpiration</code>) with push invalidation to bound drift.</li><li>Prevent <b>stop-the-world GC pauses</b> with bounded entry limits, off-heap storage, pointer-free <code>[]byte</code> slabs, or Rust Moka.</li></ul>',
      ],
      callout: {
        kind: 'next',
        text: 'Next up: <b>RESP3 Client-Side Caching (CLIENT TRACKING &amp; BCAST)</b>. Replace ad-hoc invalidation buses with server-assisted push tracking over one RESP3 socket.',
      },
      metrics: { p99Ms: { v: 1.4, tone: 'good' }, l2Qps: { v: 24, tone: 'good' }, appCpu: { v: 22, tone: 'good' }, driftMs: { v: 25, tone: 'good' } },
      scene: settledScene,
    },
  ],
};
