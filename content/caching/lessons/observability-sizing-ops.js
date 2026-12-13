import { box, log, zone, panel, link, tag, mark, scene } from '../../../engine/kit.js';

// Shared cast: Shoppers, 40 app servers (Product page), Ops Monitor, Valkey/Redis cache, and Database.
const shoppers = (o = {}) => box(66, 310, 'Shoppers', { icon: 'users', tone: 'orange', sub: 'browsers', ...o });
const app = (o = {}) => box(240, 310, 'Product page', { icon: 'service', tone: 'blue', sub: '40 app servers', ...o });
const ops = (o = {}) => box(125, 58, 'Ops Monitor', { icon: 'chart', tone: 'amber', sub: 'INFO & CLI', ...o });
const db = (o = {}) => box(725, 310, 'Database', { icon: 'db', tone: 'violet', sub: 'products', ...o });

// Single primary Valkey/Redis cluster view (Steps 1-7)
const cache = (o = {}) => zone(515, 146, 310, 196, 'Valkey / Redis', { tone: 'teal', sub: '3 shards · 4M keys', ...o });
const imgLog = (o = {}) => log(508, 94, 'img:*', { slots: 4, to: 4, keys: ['I1', 'I2', 'I3', 'I4'], offsets: false, tone: 'teal', ...o });
const prodLog = (o = {}) => log(508, 152, 'product:*', { slots: 4, to: 4, keys: ['A', 'B', 'C', 'D'], offsets: false, tone: 'teal', ...o });
const apiLog = (o = {}) => log(508, 212, 'checkout:*', { slots: 4, to: 4, keys: ['C1', 'C2', 'C3', 'C4'], offsets: false, tone: 'teal', ...o });

// Blue/Green cutover view (Steps 8-10)
const blue = (o = {}) => zone(400, 160, 206, 162, 'Blue cluster', { tone: 'teal', sub: '4 GiB · live', ...o });
const blueLog = (o = {}) => log(400, 172, 'working set', { slots: 4, to: 4, keys: ['A', 'B', 'C', 'D'], offsets: false, labelAt: 'top', tone: 'teal', ...o });
const green = (o = {}) => zone(670, 160, 214, 162, 'Green cluster', { tone: 'teal', sub: '0% warm', ...o });
const greenLog = (to, keys, o = {}) => log(670, 172, 'warmed keys', { slots: 4, to, ...(keys ? { keys } : {}), offsets: false, labelAt: 'top', tone: 'teal', ...o });

const info = (title, lines, o = {}) => panel(488, 426, title, lines, { w: 340, ...o });

// Links for Steps 1-7
const singleLinks = ({ toCache = {}, toOps = {}, toDb = {} } = {}) => ({
  req: link('shoppers', 'app', { label: 'GET' }),
  toCache: link('app', 'cache', { fromSide: 't', toSide: 'l', toShift: 35, label: 'look up', labelAt: 0.45, ...toCache }),
  toOps: link('ops', 'cache', { fromSide: 'r', toSide: 'l', toShift: -48, label: 'INFO', labelAt: 0.35, ...toOps }),
  toDb: link('app', 'db', { label: 'on a miss', labelAt: 0.5, ...toDb }),
});

// Links for Steps 8-10
const bgLinks = ({ toBlue = null, toGreen = null, warm = null, toOps = null, toDb = {} } = {}) => ({
  req: link('shoppers', 'app', { label: 'GET' }),
  ...(toBlue ? { toBlue: link('app', 'blue', { fromSide: 't', toSide: 'b', mid: 0.6, label: 'read', labelAt: 0.55, ...toBlue }) } : {}),
  ...(toGreen ? { toGreen: link('app', 'green', { fromSide: 't', fromShift: 26, toSide: 'b', mid: 0.3, label: 'shadow', labelAt: 0.55, ...toGreen }) } : {}),
  ...(warm ? { warm: link('blue', 'green', { fromSide: 'r', toSide: 'l', label: 'warm', ...warm }) } : {}),
  ...(toOps ? { toOps: link('ops', 'green', { fromSide: 'r', toSide: 't', label: 'prefill', labelAt: 0.45, ...toOps }) } : {}),
  toDb: link('app', 'db', { label: 'on a miss', labelAt: 0.5, ...toDb }),
});

const singleWorld = ({ a = {}, o = {}, c = {}, d = {}, img = {}, prod = {}, api = {}, extra = {} } = {}) => ({
  shoppers: shoppers(),
  app: app(a),
  ops: ops(o),
  cache: cache(c),
  imgLog: imgLog(img),
  prodLog: prodLog(prod),
  apiLog: apiLog(api),
  db: db(d),
  ...extra,
});

const bgWorld = ({ a = {}, o = {}, b = {}, bl = {}, g = {}, gTo = 0, gKeys = null, gl = {}, d = {}, extra = {} } = {}) => ({
  shoppers: shoppers(),
  app: app(a),
  ops: ops(o),
  blue: blue(b),
  blueLog: blueLog(bl),
  green: green(g),
  greenLog: greenLog(gTo, gKeys, gl),
  db: db(d),
  ...extra,
});

const warmedScene = scene(
  bgWorld({
    g: { sub: '96% warm' },
    gTo: 4,
    gKeys: ['A', 'B', 'C', 'D'],
    d: { load: 0.22, sub: '308 q/s' },
    extra: {
      panel: info('Safe blue/green cutover', [
        '+ shadow replay & dual-writes: 96% warm',
        '+ top-key prefill seeded from HOTKEYS',
        '+ Blue serves shoppers at 98% hit rate',
        '# shift traffic gradually: 10% -> 50% -> 100%',
      ]),
    },
  }),
  bgLinks({ toBlue: {}, toGreen: { style: 'dashed' }, warm: {}, toOps: {}, toDb: { label: '308/s miss' } }),
  [
    { path: ['req', 'toBlue'], kind: 'query', bounce: true, back: 'ack', rate: 2.2 },
    { path: ['req', 'toDb'], kind: 'query', bounce: true, back: 'ack', rate: 0.4 },
    { path: ['toGreen'], kind: 'repl', rate: 1.0 },
    { path: ['warm'], kind: 'repl', rate: 0.9 },
    { path: ['toOps'], kind: 'meta', rate: 0.45 },
  ],
);

export default {
  id: 'observability-sizing-ops',
  title: 'Observability, Hot-Key Detection & Safe Warming',
  summary: 'Segment cache hit rates, debug without KEYS * stalls, spot hot keys safely, and warm clusters before cutover.',
  minutes: 10,
  level: 'intermediate',
  metrics: [
    { key: 'globalHit', label: 'Global hit rate', unit: '%', better: 'higher' },
    { key: 'apiHit', label: 'Checkout API hit', unit: '%', better: 'higher' },
    { key: 'pauseMs', label: 'Max pause', unit: 'ms', better: 'lower' },
    { key: 'warmPct', label: 'Warm fill', unit: '%', better: 'higher' },
  ],
  legend: [
    ['query', 'read / request'],
    ['ack', 'response'],
    ['meta', 'INFO / SCAN / HOTKEYS'],
    ['repl', 'warm / replay'],
    ['fail', 'stall / miss storm'],
  ],
  goals: [
    { text: 'Why aggregate hit rate hides prefix misses, and how to segment by prefix', step: 2 },
    { text: 'Distinguishing evictions, TTL expiry, and fragmentation in INFO stats and memory', step: 3 },
    { text: 'Replacing blocking KEYS scans with cursor-based SCAN batches', step: 5 },
    { text: 'Detecting hot keys safely with native HOTKEYS or a Count-Min sketch', step: 7 },
    { text: 'Warming a green cluster with shadow replay and top-key prefill before cutover', step: 9 },
  ],
  quiz: [
    {
      q: 'Global <code>INFO stats</code> shows a 94% cache hit rate, yet Database CPU spikes during checkout. What should Ops inspect first?',
      options: [
        'Segment hit rates per key prefix such as img:* versus checkout:*',
        'Switch maxmemory-policy from allkeys-lru to noeviction immediately',
        'Run KEYS * across every shard to count how many keys exist in RAM',
        'Lower hotkeys-window-seconds from 1 to 0 in Valkey configuration',
      ],
      answer: 0,
      why: 'High-volume static hits easily mask broken API prefixes in global counters: 15,800/s at 99% plus 1,000/s at 15% still averages 94%. Segmenting hit rates by prefix exposes which endpoint floods the database.',
    },
    {
      q: 'On a 4 GiB Valkey 9 shard, <code>checkout:*</code> hits drop while <code>evicted_keys</code> climbs 420/s, <code>expired_keys</code> is 18/s, and <code>mem_fragmentation_ratio</code> is 1.09. What is the cause?',
      options: [
        'Short TTLs are expiring checkout keys seconds after they are written',
        'jemalloc external fragmentation has trapped most OS pages in RSS',
        'Active expiration sweeps are blocking the event loop on every tick',
        'Oversized data exceeds RAM, forcing active keys out before TTL expiry',
      ],
      answer: 3,
      why: 'Rising <code>evicted_keys</code> with low <code>expired_keys</code> and a healthy 1.09 <code>mem_fragmentation_ratio</code> means memory pressure is forcing active entries out early. Fragmentation would raise <code>mem_fragmentation_ratio</code> above 1.5.',
    },
    {
      q: 'Product page hits a hot-key stall on Shard 1 under <code>allkeys-lru</code>. Why does <code>redis-cli --hotkeys</code> fail, and what works safely?',
      options: [
        'It reads expired keys only; raise maxmemory-samples to 500 instead',
        'It needs an LFU policy; use Valkey or Redis native HOTKEYS instead',
        'It requires activedefrag enabled; switch to volatile-ttl first instead',
        'It blocks all shards for 4 s; set maxmemory to 0 before running it',
      ],
      answer: 1,
      why: '<code>--hotkeys</code> inspects LFU frequency counters via a full keyspace <code>SCAN</code> and aborts unless <code>allkeys-lfu</code> or <code>volatile-lfu</code> is active. Native <code>HOTKEYS</code> (Valkey 9.2+, Redis 8.6+) tracks hot keys directly without LFU or full scans.',
    },
    {
      q: 'Ops deploys a larger 8 GiB Green cluster to replace the 4 GiB Blue cluster. Which cutover plan avoids a cold-start database miss storm?',
      options: [
        'Flush the Blue cluster first so both clusters hold identical keys',
        'Flip 100% of DNS immediately so shoppers warm the Green cluster fast',
        'Shadow-replay live reads and prefill hot keys to 96% before shifting',
        'Set TTLs to 5 s on Blue so stale keys expire right after DNS cutover',
      ],
      answer: 2,
      why: 'Shifting live traffic onto an empty cache sends every request straight to the database. Shadow warming via mirrored reads, dual-writes, and <code>HOTKEYS</code> prefill builds hit rate safely before traffic moves.',
    },
  ],
  steps: [
    {
      short: 'Dashboard',
      chapter: 'setup',
      title: 'A 94% global hit rate hides a busy database',
      body: [
        'Product page’s 40 app servers share a 3-shard Valkey / Redis cluster holding 4 million keys under 16,800 illustrative requests a second.',
        'From <code>INFO stats</code>, Ops Monitor computes <code>keyspace_hits / (keyspace_hits + keyspace_misses)</code>. With 15,792 hits and 1,008 misses, overall hit rate reads 94%, yet Database load tops 70%.',
      ],
      callout: { kind: 'insight', text: 'Global hit rate weights every key equally. Busy static keys easily mask a broken API cache.' },
      metrics: { globalHit: 94, apiHit: null, pauseMs: 1, warmPct: null },
      scene: scene(
        singleWorld({
          d: { load: 0.72, sub: '1,008 q/s' },
          extra: {
            panel: info('INFO stats · cluster total (illustrative)', [
              '  keyspace_hits     15,792 /s',
              '  keyspace_misses    1,008 /s',
              '> global hit rate      94%',
              '! Database load       72% (climbing)',
            ]),
          },
        }),
        singleLinks(),
        [
          { path: ['req', 'toCache'], kind: 'query', bounce: true, back: 'ack', rate: 2.2 },
          { path: ['req', 'toDb'], kind: 'query', bounce: true, back: 'ack', rate: 1.2 },
          { path: ['toOps'], kind: 'meta', bounce: true, back: 'ack', rate: 0.35 },
        ],
      ),
    },
    {
      short: 'Masked miss',
      chapter: 'problem',
      title: '99% image hits mask a broken 15% checkout-API hit rate',
      body: [
        'Ops Monitor adds client-side prefix tracking for a <span class="term">segmented hit rate</span>, measuring hits and misses per key prefix rather than one cluster-wide average.',
        'Image lookups (<code>img:*</code>) get 15,800/s at 99% hits (158 misses). Checkout API calls (<code>checkout:*</code>) get 1,000/s at just 15% hits (850 misses).',
        'Together, 15,642 + 150 = 15,792 hits of 16,800 still averages 94%, while those 850 checkout misses cause 84.3% of Database queries.',
      ],
      changes: ['+ Segmented hit rate per prefix', '~ Checkout API hit revealed: 15%', '~ checkout:* shows missing entries'],
      metrics: { globalHit: 94, apiHit: { v: 15, tone: 'bad' }, pauseMs: 1, warmPct: null },
      scene: scene(
        singleWorld({
          api: { cells: { '1-3': 'gone' }, badge: { text: '15% hit', tone: 'red' } },
          d: { load: 0.72, sub: '850 api q/s', tags: [tag('84% from checkout:*', 'red')] },
          extra: {
            panel: info('Segmented hit rate (illustrative)', [
              '+ img:*       15,800/s · 99% ->  158 miss/s',
              '! checkout:*   1,000/s · 15% ->  850 miss/s',
              '# weighted total: 15,792 / 16,800 = 94%',
            ]),
          },
        }),
        singleLinks({ toDb: { tone: 'red', label: '850 api/s' } }),
        [
          { path: ['req', 'toCache'], kind: 'query', bounce: true, back: 'ack', rate: 1.8 },
          { path: ['req', 'toDb'], kind: 'query', bounce: true, back: 'ack', rate: 2.2 },
          { path: ['toOps'], kind: 'meta', bounce: true, back: 'ack', rate: 0.35 },
        ],
      ),
    },
    {
      short: 'INFO stats',
      chapter: 'technique',
      title: 'Read INFO stats and INFO memory before guessing',
      body: [
        'Ops checks <code>INFO stats</code> to separate small-RAM evictions from short TTLs. Rising <code>evicted_keys</code> (+420/s) with low <code>expired_keys</code> (+18/s) proves <code>maxmemory</code> is forcing keys out.',
        '<code>INFO memory</code> tracks the <span class="term">memory fragmentation ratio</span> (<code>mem_fragmentation_ratio</code>): physical RSS divided by allocated bytes (<code>used_memory</code>). At 1.09, memory is compact, so <code>activedefrag</code> stays off.',
      ],
      callout: { kind: 'tip', text: 'A ratio past ~1.5 flags jemalloc holes (turn on <code>activedefrag</code>); below 1.0 warns of OS swap.' },
      changes: ['+ INFO stats & INFO memory breakdown', '~ product:* flagged as oversized'],
      metrics: { globalHit: 94, apiHit: 15, pauseMs: 1, warmPct: null },
      scene: scene(
        singleWorld({
          prod: { cells: { '0-3': 'hot' }, badge: { text: 'bloated', tone: 'amber' } },
          api: { cells: { '1-3': 'gone' } },
          d: { load: 0.72, sub: '850 api q/s' },
          extra: {
            panel: info('INFO stats & INFO memory (4 GiB limit)', [
              '! evicted_keys            +420 /s (RAM full)',
              '  expired_keys             +18 /s (TTL ok)',
              '+ mem_fragmentation_ratio  1.09   (healthy)',
              '# culprit: large keys force checkout:* out',
            ]),
          },
        }),
        singleLinks({ toDb: { tone: 'red', label: '850 api/s' } }),
        [
          { path: ['req', 'toCache'], kind: 'query', bounce: true, back: 'ack', rate: 1.6 },
          { path: ['req', 'toDb'], kind: 'query', bounce: true, back: 'ack', rate: 2.0 },
          { path: ['toOps'], kind: 'meta', bounce: true, back: 'ack', rate: 0.45 },
        ],
      ),
    },
    {
      short: 'KEYS * stall',
      chapter: 'problem',
      title: 'Running KEYS product:* freezes the single-threaded loop',
      body: [
        'To see which oversized <code>product:*</code> entries fill RAM, an engineer runs <code>KEYS product:*</code> across the live shards.',
        'Each shard executes commands on one thread, so an <i>O</i>(<i>N</i>) scan across 4 million keys causes <span class="term">event-loop blocking</span>. All clients stall; Max pause hits 4,200 ms.',
      ],
      callout: { kind: 'warn', text: 'Never run <code>KEYS *</code> or huge <code>HGETALL</code> calls in production; one slow call blocks every client.' },
      changes: ['+ Blocking KEYS product:* executed', '~ Cache event loop stalled', '~ Max pause 1 → 4,200 ms'],
      metrics: { globalHit: 94, apiHit: 15, pauseMs: { v: 4200, tone: 'bad' }, warmPct: null },
      scene: scene(
        singleWorld({
          a: { state: 'hot', tags: [tag('timed out 4.2 s', 'red')] },
          c: { state: 'down', sub: 'blocked 4,200 ms' },
          prod: { cells: { '0-3': 'hot' }, badge: { text: 'KEYS *', tone: 'red' } },
          api: { cells: { '1-3': 'gone' } },
          d: { load: 0.72, sub: '850 api q/s' },
          extra: {
            panel: info('KEYS product:* stall (4M keys)', [
              '! O(N) full-dict pass in 1 blocking call',
              '! event loop frozen for 4,200 ms',
              '! 40 app servers queue & time out',
            ]),
          },
        }),
        singleLinks({ toCache: { style: 'fail', label: 'stalled' }, toOps: { tone: 'red', label: 'KEYS *' }, toDb: { tone: 'red', label: '850 api/s' } }),
        [
          { path: ['req', 'toCache'], kind: 'fail', rate: 2.5 },
          { path: ['toOps'], kind: 'fail', rate: 0.6 },
          { path: ['req', 'toDb'], kind: 'query', bounce: true, back: 'ack', rate: 1.5 },
        ],
      ),
    },
    {
      short: 'Use SCAN',
      chapter: 'solution',
      title: 'Cursor-based SCAN works in tiny batches without blocking',
      body: [
        'Ops switches to a <span class="term">cursor-based scan</span> (<code>SCAN</code>), stepping across small slices of the hash table so live traffic runs between batches.',
        '<code>SCAN 0 MATCH product:* COUNT 200</code> keeps Max pause at 2 ms. <code>COUNT</code> is only a batch hint; live writes or rehashing can duplicate or skip keys.',
        'Trimming bloated <code>product:*</code> JSON stops evictions: Checkout API hit jumps 15% → 85%, lifting Global hit rate to 98%.',
      ],
      changes: ['− Blocking KEYS * replaced by SCAN', '~ Max pause 4,200 → 2 ms', '~ Global hit 94 → 98%, Checkout API hit 15 → 85%'],
      metrics: { globalHit: { v: 98, tone: 'good' }, apiHit: { v: 85, tone: 'good' }, pauseMs: 2, warmPct: null },
      scene: scene(
        singleWorld({
          prod: { marks: [mark(1, 'cursor', 'amber')] },
          d: { load: 0.22, sub: '308 q/s' },
          extra: {
            panel: info('SCAN 0 MATCH product:* COUNT 200', [
              '+ ~200 buckets/call -> 2 ms max pause',
              '+ trimmed bloated product:* JSON blobs',
              '+ evicted_keys drops to 0/s; DB 308 q/s',
              '# global: (15,642 + 850) / 16,800 = 98%',
            ]),
          },
        }),
        singleLinks({ toOps: { label: 'SCAN' }, toDb: { label: '308/s miss' } }),
        [
          { path: ['req', 'toCache'], kind: 'query', bounce: true, back: 'ack', rate: 2.4 },
          { path: ['req', 'toDb'], kind: 'query', bounce: true, back: 'ack', rate: 0.5 },
          { path: ['toOps'], kind: 'meta', bounce: true, back: 'ack', rate: 0.45 },
        ],
      ),
    },
    {
      short: 'Blind spot',
      chapter: 'problem',
      title: 'One viral key floods Shard 1, and --hotkeys fails without LFU',
      body: [
        'A flash sale sends 95,000 requests a second to one unknown key on Shard 1. Queue latency spikes to 85 ms while Shards 2 and 3 stay idle.',
        'Ops runs <code>redis-cli --hotkeys</code> to identify the culprit, but it immediately errors out. Without <code>allkeys-lfu</code> or <code>volatile-lfu</code> eviction, no per-key LFU counters exist.',
        'Even under LFU, <code>--hotkeys</code> crawls every key with <code>SCAN</code>. Teams need non-blocking <span class="term">hot-key detection</span>, spotting single keys taking a disproportionate share of requests or bytes without scanning all keys.',
      ],
      changes: ['+ Flash-sale hot key on product:* A', '~ Max pause 2 → 85 ms', '~ Legacy --hotkeys rejected (LRU active)'],
      metrics: { globalHit: 98, apiHit: 85, pauseMs: { v: 85, tone: 'bad' }, warmPct: null },
      scene: scene(
        singleWorld({
          c: { sub: 'Shard 1 saturated' },
          prod: { cells: { 0: 'hot' }, badge: { text: 'A: 95k/s', tone: 'red' } },
          d: { load: 0.22, sub: '308 q/s' },
          extra: {
            panel: info('Legacy valkey-cli / redis-cli --hotkeys', [
              '! ERR: LFU policy not selected',
              '! (requires allkeys-lfu / volatile-lfu)',
              '! even with LFU, SCAN crawls all 4M keys',
              '# Shard 1 queue delay hits 85 ms',
            ]),
          },
        }),
        singleLinks({ toCache: { tone: 'red', label: '95k/s hot' }, toOps: { tone: 'red', label: '--hotkeys' }, toDb: { label: '308/s miss' } }),
        [
          { path: ['req', 'toCache'], kind: 'fail', rate: 3.0 },
          { path: ['toOps'], kind: 'fail', rate: 0.45 },
          { path: ['req', 'toDb'], kind: 'query', bounce: true, back: 'ack', rate: 0.4 },
        ],
      ),
    },
    {
      short: 'HOTKEYS',
      chapter: 'solution',
      title: 'Spot hot keys natively with HOTKEYS or a Count-Min sketch',
      body: [
        'Valkey 9.2+ tracks hot keys without LFU: raise <code>hotkeys-top-k</code> from 0 for <code>HOTKEYS GET</code> / <code>RESET</code> (<code>hotkeys-sampling-percentage</code> 1, <code>hotkeys-window-seconds</code> 1).',
        'Redis 8.6+ adds <code>HOTKEYS START</code>, <code>STOP</code>, and <code>GET</code>. In apps, a <span class="term">Count-Min sketch</span>, a fixed-memory counter array, finds hot keys; a 1 s L1 copy cuts Max pause to 2 ms.',
      ],
      callout: { kind: 'tip', text: 'Verified live: Valkey 9.2 reports QPS per 1 s window; Redis 8.12.2 tracks CPU &amp; net.' },
      changes: ['+ Native HOTKEYS & app L1 isolation', '~ Max pause 85 → 2 ms'],
      metrics: { globalHit: 98, apiHit: 85, pauseMs: 2, warmPct: null },
      scene: scene(
        singleWorld({
          a: { tags: [tag('L1: A (1 s) + sketch', 'teal')] },
          prod: { badge: { text: 'A: 40/s', tone: 'green' } },
          d: { load: 0.22, sub: '308 q/s' },
          extra: {
            panel: info('Safe hot-key detection (2026)', [
              '+ Valkey 9.2: hotkeys-top-k 5 -> HOTKEYS GET',
              '+ Redis 8.6+: HOTKEYS START METRICS 2 CPU NET',
              '+ App/proxy: Count-Min sketch + 1 s L1 copy',
              '# Shard 1 reads drop 95,000/s -> 40/s',
            ]),
          },
        }),
        singleLinks({ toOps: { label: 'HOTKEYS' }, toDb: { label: '308/s miss' } }),
        [
          { path: ['req'], kind: 'query', bounce: true, back: 'ack', rate: 2.6 },
          { path: ['req', 'toCache'], kind: 'query', bounce: true, back: 'ack', rate: 0.8 },
          { path: ['toOps'], kind: 'meta', bounce: true, back: 'ack', rate: 0.45 },
          { path: ['req', 'toDb'], kind: 'query', bounce: true, back: 'ack', rate: 0.4 },
        ],
      ),
    },
    {
      short: 'Cold cutover',
      chapter: 'problem',
      title: 'Shifting traffic to a cold green cluster slams the database',
      body: [
        'To give the working set permanent headroom, Ops provisions an 8 GiB Green cluster beside the 4 GiB Blue cluster.',
        'Flipping DNS straight onto the empty cluster skips <span class="term">cache warming</span>, pre-populating a fresh cache before routing live users there.',
        'With Warm fill at 0%, Global hit rate and Checkout API hit crash to 0%. All 16,800 requests a second slam Database at once.',
      ],
      changes: ['− Valkey / Redis rows: img:*, product:*, checkout:*', '+ Blue & cold Green cluster (0% warm)', '~ Global hit 98 → 0%, Checkout API hit 85 → 0%'],
      metrics: { globalHit: { v: 0, tone: 'bad' }, apiHit: { v: 0, tone: 'bad' }, pauseMs: 2, warmPct: { v: 0, tone: 'bad' } },
      scene: scene(
        bgWorld({
          g: { tone: 'red', sub: '0% warm' },
          gTo: 4,
          gKeys: ['A', 'B', 'C', 'D'],
          gl: { cells: { '0-3': 'gone' } },
          d: { load: 1, state: 'hot', sub: '16,800 q/s!', tags: [tag('miss storm', 'red')] },
          extra: {
            panel: info('Cold blue/green cutover', [
              '! traffic flipped to empty Green cluster',
              '! 0% warm -> 16,800 misses/s hit Database',
              '! retry queues pile up across 40 servers',
            ]),
          },
        }),
        bgLinks({ toGreen: { tone: 'red', label: 'cold 0%' }, toDb: { tone: 'red', label: '16.8k/s!' } }),
        [
          { path: ['req', 'toGreen'], kind: 'fail', rate: 2.6 },
          { path: ['req', 'toDb'], kind: 'fail', rate: 3.4 },
        ],
      ),
    },
    {
      short: 'Warming',
      chapter: 'solution',
      title: 'Shadow replay and top-key prefill warm Green to 96%',
      body: [
        'Ops keeps shoppers on Blue while running <span class="term">shadow warming</span>, replaying mirrored live reads and dual-writes into Green asynchronously.',
        'A worker also prefills top keys from <code>HOTKEYS GET</code> while Database stays at 308 q/s. At 96% Warm fill, Global hit rate holds at 98%.',
      ],
      callout: { kind: 'insight', text: 'Ramp traffic gradually (10%, 50%, 100%) and watch <code>evicted_keys</code> and segmented hits.' },
      changes: ['~ Traffic kept on Blue; shadow replay to Green', '~ Global 0 → 98%, Checkout API hit 0 → 85%', '~ Warm fill 0 → 96%'],
      metrics: { globalHit: 98, apiHit: 85, pauseMs: 2, warmPct: { v: 96, tone: 'good' } },
      scene: warmedScene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Operate caches by prefix, counters, and gradual warming',
      body: [
        '<ul class="takeaways"><li>Track a <b>segmented hit rate</b> per prefix so 99% image hits never hide a 15% API cache.</li><li>Use <code>INFO stats</code> (<code>evicted_keys</code> vs <code>expired_keys</code>) and <code>mem_fragmentation_ratio</code> to diagnose RAM, TTLs, and fragmentation.</li><li>Avoid blocking <code>KEYS *</code>; iterate production keyspaces with cursor-based <code>SCAN</code> batches.</li><li>Detect hot keys safely via Valkey 9.2+ <code>HOTKEYS GET</code>, Redis 8.6+ <code>HOTKEYS START</code>, or a Count-Min sketch.</li><li>Warm new clusters with shadow replay and hot-key prefill before shifting traffic.</li></ul>',
      ],
      callout: { kind: 'next', text: 'Next up: <b>Cache Avalanches, Circuit Breakers &amp; Origin Protection</b>. What happens when the cache fails outright, and how tight timeouts and load shedding keep the database alive.' },
      metrics: { globalHit: 98, apiHit: 85, pauseMs: 2, warmPct: { v: 96, tone: 'good' } },
      scene: warmedScene,
    },
  ],
};
