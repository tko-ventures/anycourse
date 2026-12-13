import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// The cast: US & EU Shoppers on the left, US Region (top) & EU Region (bottom) zones,
// Admin (price writer) & AP Region (ap-south) on the right, Invalidation bus in the center.
const usShoppers = (o = {}) => box(68, 92, 'US Shoppers', { icon: 'users', tone: 'orange', sub: '5,000 req/s', w: 132, ...o });
const euShoppers = (o = {}) => box(68, 408, 'EU Shoppers', { icon: 'users', tone: 'orange', sub: '5,000 req/s', w: 132, ...o });

const usRegion = (o = {}) => zone(424, 90, 500, 172, 'US Region', { tone: 'slate', sub: 'us-east', ...o });
const usApp = (o = {}) => box(248, 86, 'Product page', { icon: 'service', tone: 'blue', sub: 'us-east', w: 142, ...o });
const usCache = (o = {}) => box(440, 110, 'Valkey', { icon: 'layers', tone: 'teal', sub: 'us-east', w: 120, ...o });
const usDb = (o = {}) => box(598, 62, 'Primary DB', { icon: 'db', tone: 'violet', sub: 'Postgres', w: 132, ...o });

const euRegion = (o = {}) => zone(424, 410, 500, 172, 'EU Region', { tone: 'blue', sub: 'eu-west', ...o });
const euApp = (o = {}) => box(248, 414, 'Product page', { icon: 'service', tone: 'blue', sub: 'eu-west', w: 142, ...o });
const euCache = (o = {}) => box(440, 380, 'Valkey', { icon: 'layers', tone: 'teal', sub: 'eu-west', w: 120, ...o });
const euDb = (o = {}) => box(590, 444, 'Read Replica', { icon: 'db', tone: 'violet', sub: 'Postgres', w: 146, ...o });

const admin = (o = {}) => box(738, 134, 'Admin', { icon: 'gear', tone: 'amber', sub: 'price writer', w: 124, ...o });
const invalBus = (o = {}) => box(440, 248, 'Invalidation bus', { icon: 'stream', tone: 'pink', sub: 'CDC fan-out', w: 176, ...o });
const apCache = (o = {}) => box(738, 270, 'AP Region', { icon: 'layers', tone: 'teal', sub: 'ap-south', w: 124, ...o });
const info = (title, lines, o = {}) => panel(254, 248, title, lines, { w: 188, ...o });

// Links: shoppers → regional product pages → caches / DBs; primary DB → replica & bus → caches.
const usReq = (o = {}) => link('usShoppers', 'usApp', { label: 'GET', ...o });
const euReqLocal = (o = {}) => link('euShoppers', 'euApp', { label: 'GET', ...o });
const euToUsApp = (o = {}) =>
  link('euShoppers', 'usApp', {
    fromSide: 'r',
    fromShift: -14,
    toSide: 'l',
    toShift: 14,
    mid: 0.28,
    label: '140 ms WAN',
    labelAt: 0.14,
    ...o,
  });
const euToAp = (o = {}) =>
  link('euShoppers', 'apCache', {
    fromSide: 'r',
    fromShift: 12,
    toSide: 'l',
    toShift: 26,
    mid: 0.03,
    label: '50% → ap-south',
    labelAt: 0.85,
    ...o,
  });

const usToCache = (o = {}) => link('usApp', 'usCache', { label: 'look up', fromSide: 'r', fromShift: 12, toSide: 'l', mid: 0.5, labelAt: 0.48, ...o });
const usToDb = (o = {}) => link('usApp', 'usDb', { label: '5% miss', fromSide: 'r', fromShift: -14, toSide: 'l', toShift: 10, mid: 0.5, labelAt: 0.5, ...o });
const euToCache = (o = {}) => link('euApp', 'euCache', { label: 'look up', fromSide: 'r', fromShift: -12, toSide: 'l', mid: 0.5, labelAt: 0.48, ...o });
const euToDb = (o = {}) => link('euApp', 'euDb', { label: '5% miss', fromSide: 'r', fromShift: 24, toSide: 'l', toShift: -6, mid: 0.5, labelAt: 0.16, ...o });
const euAppToUsCache = (o = {}) =>
  link('euApp', 'usCache', {
    fromSide: 'r',
    toSide: 'b',
    label: '140 ms WAN',
    labelAt: 0.56,
    tone: 'red',
    ...o,
  });

const walRepl = (o = {}) => link('usDb', 'euDb', { label: 'WAL', fromSide: 'b', toSide: 't', labelAt: 0.72, tone: 'violet', ...o });
const admWrite = (o = {}) => link('admin', 'usDb', { label: 'UPDATE A', fromSide: 't', toSide: 'r', labelAt: 0.46, ...o });
const dbToBus = (o = {}) => link('usDb', 'invalBus', { label: 'CDC', fromSide: 'l', fromShift: 14, toSide: 't', toShift: 78, labelAt: 0.80, tone: 'pink', ...o });
const busToUs = (o = {}) => link('invalBus', 'usCache', { label: 'DEL A', fromSide: 't', toSide: 'b', labelAt: 0.34, tone: 'amber', ...o });
const busToEu = (o = {}) => link('invalBus', 'euCache', { label: 'DEL A', fromSide: 'b', toSide: 't', labelAt: 0.52, tone: 'amber', ...o });
const busToAp = (o = {}) => link('invalBus', 'apCache', { label: 'DEL A', fromSide: 'r', toSide: 'l', toShift: -22, mid: 0.4, labelAt: 0.68, tone: 'amber', ...o });

const usReads = (missWeight = 0.05, rate = 2.4) => ({
  paths: [
    { path: ['usReq', 'usToCache'], weight: 1 - missWeight },
    { path: ['usReq', 'usToCache', '-usToCache', 'usToDb'], weight: missWeight },
  ],
  pick: 'weights',
  kind: 'query',
  bounce: true,
  back: 'ack',
  rate,
});

const euReads = (missWeight = 0.05, rate = 2.4) => ({
  paths: [
    { path: ['euReqLocal', 'euToCache'], weight: 1 - missWeight },
    { path: ['euReqLocal', 'euToCache', '-euToCache', 'euToDb'], weight: missWeight },
  ],
  pick: 'weights',
  kind: 'query',
  bounce: true,
  back: 'ack',
  rate,
});

const settledScene = scene(
  {
    usShoppers: usShoppers(),
    euShoppers: euShoppers(),
    usRegion: usRegion(),
    usApp: usApp(),
    usCache: usCache({ tags: [tag('v43 · top-500 warm', 'teal')] }),
    usDb: usDb({ load: 0.14 }),
    euRegion: euRegion(),
    euApp: euApp({ tags: [tag('min_ver=43 RYOW', 'green')] }),
    euCache: euCache({ tags: [tag('local 5 ms · v43', 'green')] }),
    euDb: euDb({ load: 0.12 }),
    admin: admin({ tags: [tag('cookie v43', 'green')] }),
    invalBus: invalBus(),
    apCache: apCache({ tags: [tag('warm standby', 'teal')] }),
    info: info('Lag & RYOW tokens', [
      '+ min_ver=43 blocks v42',
      '+ token skips stale copy',
      '+ shadow warm: 2 MB/s',
      '# 4.2 MB/s total WAN',
    ]),
  },
  {
    usReq: usReq(),
    euReqLocal: euReqLocal(),
    usToCache: usToCache(),
    usToDb: usToDb(),
    euToCache: euToCache(),
    euToDb: euToDb(),
    walRepl: walRepl(),
    admWrite: admWrite(),
    dbToBus: dbToBus(),
    busToUs: busToUs({ label: 'v43' }),
    busToEu: busToEu({ label: 'v43' }),
    busToAp: busToAp({ label: 'v43' }),
  },
  [
    usReads(0.05, 2.2),
    euReads(0.05, 2.2),
    { path: ['admWrite'], kind: 'record', rate: 0.45 },
    { path: ['walRepl'], kind: 'record', rate: 0.5 },
    { path: ['dbToBus'], kind: 'cdc', rate: 0.5 },
    { paths: [['busToUs'], ['busToEu'], ['busToAp']], kind: 'inval', rate: 1.1 },
  ],
);

export default {
  id: 'multi-region-caching',
  title: 'Multi-Region Caching, Invalidation Buses & Failover',
  summary: 'Scale reads globally with regional caches, async invalidation buses, shadow warming, and graded failover.',
  minutes: 10,
  level: 'advanced',
  metrics: [
    { key: 'euLatMs', label: 'EU read latency', unit: 'ms', better: 'lower' },
    { key: 'globalStaleMs', label: 'Max stale lag', unit: 'ms', better: 'lower' },
    { key: 'crossRgnTraffic', label: 'Cross-region', unit: 'MB/s', better: 'lower' },
    { key: 'usLoad', label: 'US cache/DB load', unit: '%', better: 'lower' },
  ],
  legend: [
    ['query', 'read request'],
    ['ack', 'response'],
    ['record', 'DB write / WAL'],
    ['cdc', 'CDC / shadow stream'],
    ['inval', 'invalidation'],
    ['fail', 'timeout / cold miss'],
  ],
  goals: [
    { text: 'Why remote cache lookups across an ocean stall regional app servers', step: 2 },
    { text: 'Cutting latency with a local regional cache and read replica', step: 3 },
    { text: 'Evicting stale copies globally via an async invalidation bus', step: 5 },
    { text: 'Why cold-region failover triggers miss storms and doubled US load', step: 6 },
    { text: 'Pre-warming backup caches with shadow hot-key warming', step: 7 },
    { text: 'Preserving cross-region read-your-own-write with session version tokens', step: 9 },
  ],
  quiz: [
    {
      q: 'The team deploys <code>Product page</code> servers in <code>eu-west</code>, but points them at the single <code>us-east</code> Valkey cluster over a 140 ms Atlantic link. What happens on a 95% cache hit rate?',
      options: [
        'EU latency drops to 5 ms because HTML rendering happens locally',
        'EU reads still stall at 140 ms because every lookup crosses the ocean',
        'Valkey mirrors hot keys to eu-west automatically when EU apps connect',
        'Only the 5% cache misses cross the ocean; hits stay inside eu-west',
      ],
      answer: 1,
      why: 'Moving compute without moving cache data still pays the 140 ms cross-Atlantic round trip on every cache lookup. You need a local Valkey cluster and read replica inside <code>eu-west</code> for 5 ms reads.',
    },
    {
      q: 'Admin edits product A’s price in <code>us-east</code>. Why does the async invalidation bus stream tiny <code>DEL product:A</code> metadata keys instead of pushing full 8 KB payloads to <code>eu-west</code> and <code>ap-south</code>?',
      options: [
        'Valkey clusters reject SET commands arriving from remote regions',
        'Deleting a key removes the need for any regional database read replica',
        'Full payloads cannot serialize cleanly across different DB versions',
        'Keys cut WAN bandwidth by ~80× and avoid pushing cold tail writes',
      ],
      answer: 3,
      why: 'Sending ~100-byte invalidations uses ~80× less WAN bandwidth than shipping 8 KB JSON values and avoids wasting ocean links on cold tail writes remote regions rarely read.',
    },
    {
      q: '<code>eu-west</code> goes offline completely, and DNS shifts 100% of its 5,000 req/s onto an un-warmed <code>us-east</code> cluster running at 45% load. Why can <code>us-east</code> still collapse?',
      options: [
        'Cold EU-only keys miss at once, spiking DB queries alongside 2× load',
        'US Product page retries failed calls to the dead EU replica for 60 s',
        'The invalidation bus stops deleting expired keys in us-east Valkey',
        'TTL timers reset to 60,000 ms globally whenever one region disconnects',
      ],
      answer: 0,
      why: 'Shifting 100% of EU traffic doubles request volume while regional EU SKUs miss in <code>us-east</code>, multiplying database misses. Shadow hot-key warming plus graded traffic shifting prevents both shocks.',
    },
    {
      q: 'In <code>eu-west</code>, a <code>DEL product:A (v43)</code> invalidation lands at 200 ms, while Postgres WAL lags at 250 ms. How do monotonic version floors and session version tokens keep reads safe?',
      options: [
        'Freeze all EU Valkey reads for 250 ms after every us-east price write',
        'Switch EU Product page to write updates directly into its read replica',
        'Reject cache fills under v43 and let session tokens skip stale copies',
        'Increase Valkey TTL to 300 s so misses never read the lagging replica',
      ],
      answer: 2,
      why: 'Enforcing a <code>min_ver = 43</code> floor prevents a miss against the lagging replica from re-caching v42, forcing a fresh primary lookup. Carrying <code>min_ver = 43</code> in the writer’s session token preserves read-your-own-write across regions.',
    },
  ],
  steps: [
    {
      short: 'Single region',
      chapter: 'setup',
      title: 'One US region serves shoppers across the Atlantic',
      body: [
        'Our shop serves 5,000 req/s in the US and 5,000 req/s in Europe from one <code>us-east</code> cluster. In this illustrative setup, cached product JSON averages 8 KB and local CDC clears <code>us-east</code> Valkey in 80 ms.',
        'US shoppers read cached products in 4 ms. EU shoppers cross the Atlantic on every request, paying 140 ms latency even on hits and pushing 40 MB/s across the ocean.',
      ],
      callout: { kind: 'tip', text: 'Traffic, latency, and bandwidth figures here are illustrative, extending our single-region online storefront globally.' },
      metrics: { euLatMs: 140, globalStaleMs: 80, crossRgnTraffic: 40, usLoad: 90 },
      scene: scene(
        {
          usShoppers: usShoppers(),
          euShoppers: euShoppers(),
          usRegion: usRegion(),
          usApp: usApp(),
          usCache: usCache({ tags: [tag('95% hit · 4 ms US', 'teal')] }),
          usDb: usDb({ load: 0.25 }),
          info: info(
            'Single-region baseline',
            [
              '  US: 5k req/s → 4 ms',
              '! EU: 5k req/s → 140 ms',
              '! WAN: 5k × 8 KB = 40 MB/s',
              '# US handles all 10k req/s',
            ],
            { x: 540, y: 374, w: 260 },
          ),
        },
        {
          usReq: usReq(),
          euToUsApp: euToUsApp(),
          usToCache: usToCache(),
          usToDb: usToDb(),
        },
        [
          usReads(0.05, 2.0),
          {
            paths: [
              { path: ['euToUsApp', 'usToCache'], weight: 0.95 },
              { path: ['euToUsApp', 'usToCache', '-usToCache', 'usToDb'], weight: 0.05 },
            ],
            pick: 'weights',
            kind: 'query',
            bounce: true,
            back: 'ack',
            rate: 2.0,
          },
        ],
      ),
    },
    {
      short: 'Remote cache',
      chapter: 'problem',
      title: 'EU app servers calling a US cache still stall',
      body: [
        'To speed up Europe, the team deploys <code>Product page</code> servers inside <code>eu-west</code>, while still pointing them at the remote <code>us-east</code> Valkey cluster.',
        'Moving compute without moving cache data fails. Every lookup still crosses the Atlantic (140 ms RTT), keeping 40 MB/s on the ocean link and US cache/DB load at 90%.',
      ],
      callout: { kind: 'warn', text: 'Never make synchronous cross-region cache lookups. A 140 ms ocean round trip turns a sub-millisecond cache hit into a slow WAN hop.' },
      changes: [
        '+ EU Region zone with EU Product page',
        '~ EU Shoppers route to eu-west Product page',
        '~ EU Product page calls us-east Valkey over WAN',
      ],
      metrics: { euLatMs: { v: 140, tone: 'bad' }, globalStaleMs: 80, crossRgnTraffic: { v: 40, tone: 'bad' }, usLoad: { v: 90, tone: 'warn' } },
      scene: scene(
        {
          usShoppers: usShoppers(),
          euShoppers: euShoppers(),
          usRegion: usRegion(),
          usApp: usApp(),
          usCache: usCache({ tags: [tag('remote EU hits 140 ms', 'amber')] }),
          usDb: usDb({ load: 0.25 }),
          euRegion: euRegion(),
          euApp: euApp({ tags: [tag('no local cache!', 'red')] }),
          info: info(
            'Anti-pattern: remote',
            [
              '+ EU HTML renders locally',
              '! Valkey GET crosses ocean',
              '! EU read latency: 140 ms',
              '! Cross-region: 40 MB/s',
            ],
            { x: 640, y: 244, w: 230 },
          ),
        },
        {
          usReq: usReq(),
          euReqLocal: euReqLocal(),
          usToCache: usToCache(),
          usToDb: usToDb(),
          euAppToUsCache: euAppToUsCache(),
        },
        [
          usReads(0.05, 2.0),
          { path: ['euReqLocal', 'euAppToUsCache'], kind: 'query', bounce: true, back: 'ack', rate: 2.2 },
        ],
      ),
    },
    {
      short: 'Local cache',
      chapter: 'solution',
      title: 'Regional read-aside caches cut EU reads to 5 ms',
      body: [
        'Put a <span class="term">regional cache</span> (a local Valkey cluster inside <code>eu-west</code> with a 60 s TTL) beside EU servers. Pair it with a <span class="term">read replica</span>: an async Postgres copy fed by the WAL so misses stay local.',
        'At a 95% hit rate, EU read latency drops to 5 ms. Only 2 MB/s of Postgres WAL replication crosses the ocean, halving US cache/DB load from 90% to 45%.',
      ],
      changes: [
        '+ EU Valkey (regional cache) and Read Replica',
        '− Remote EU → US Valkey lookup link',
        '~ EU read latency 140 → 5 ms',
        '~ Cross-region 40 → 2 MB/s, US cache/DB load 90 → 45%',
      ],
      metrics: { euLatMs: 5, globalStaleMs: 80, crossRgnTraffic: 2, usLoad: 45 },
      scene: scene(
        {
          usShoppers: usShoppers(),
          euShoppers: euShoppers(),
          usRegion: usRegion(),
          usApp: usApp(),
          usCache: usCache({ tags: [tag('95% hit · 4 ms', 'green')] }),
          usDb: usDb({ load: 0.14 }),
          euRegion: euRegion(),
          euApp: euApp(),
          euCache: euCache({ tags: [tag('95% hit · 5 ms', 'green')] }),
          euDb: euDb({ load: 0.12 }),
          info: info('Regional read-aside', [
            '+ EU hits in 5 ms',
            '+ 250 q/s → EU replica',
            '+ WAL only: 2 MB/s',
            '+ US load halved: 45%',
          ]),
        },
        {
          usReq: usReq(),
          euReqLocal: euReqLocal(),
          usToCache: usToCache(),
          usToDb: usToDb(),
          euToCache: euToCache(),
          euToDb: euToDb(),
          walRepl: walRepl(),
        },
        [usReads(0.05, 2.2), euReads(0.05, 2.2), { path: ['walRepl'], kind: 'record', rate: 0.6 }],
      ),
    },
    {
      short: 'Stale region',
      chapter: 'problem',
      title: 'US price edits leave EU Valkey stale for 60 s',
      body: [
        'Admin lowers product A from 24.90 to 19.90 in the <code>us-east</code> primary database. Local CDC invalidates <code>us-east</code> Valkey in 80 ms, so US shoppers see 19.90.',
        'Nothing tells <code>eu-west</code> Valkey that A changed. The EU read replica applies the WAL row ~250 ms later. Still, EU Valkey serves stale 24.90 until its 60 s TTL expires (60,000 ms).',
      ],
      changes: [
        '+ Admin price writer in us-east',
        '~ Admin updates product A in Primary DB',
        '~ EU Valkey stays stale at 24.90 until 60 s TTL',
        '~ Max stale lag 80 → 60,000 ms',
      ],
      metrics: { euLatMs: 5, globalStaleMs: { v: 60000, tone: 'bad' }, crossRgnTraffic: 2, usLoad: 45 },
      scene: scene(
        {
          usShoppers: usShoppers(),
          euShoppers: euShoppers(),
          usRegion: usRegion(),
          usApp: usApp(),
          usCache: usCache({ tags: [tag('A cleared (80 ms)', 'green')] }),
          usDb: usDb({ load: 0.14 }),
          euRegion: euRegion(),
          euApp: euApp(),
          euCache: euCache({ state: 'hot', tags: [tag('stale 24.90 (60 s)', 'red')] }),
          euDb: euDb({ load: 0.12 }),
          admin: admin(),
          info: info('Cross-region staleness', [
            '  Admin: A=19.90 in US',
            '+ US Valkey clears 80 ms',
            '! EU Valkey keeps 24.90',
            '! stale for 60,000 ms',
          ]),
        },
        {
          usReq: usReq(),
          euReqLocal: euReqLocal(),
          usToCache: usToCache(),
          usToDb: usToDb(),
          euToCache: euToCache(),
          euToDb: euToDb(),
          walRepl: walRepl(),
          admWrite: admWrite(),
        },
        [usReads(0.05, 2.0), euReads(0.05, 2.0), { path: ['admWrite'], kind: 'record', rate: 0.5 }, { path: ['walRepl'], kind: 'record', rate: 0.6 }],
      ),
    },
    {
      short: 'Inval bus',
      chapter: 'solution',
      title: 'Async invalidation bus fans out keys in 200 ms',
      body: [
        'Connect Postgres Outbox/CDC to an async <span class="term">invalidation bus</span>: a cross-region stream fanning out <code>DEL</code> keys and version metadata globally in ~200 ms. Here <code>DEL product:A</code> clears <code>eu-west</code> and <code>ap-south</code>.',
        'Why ship keys instead of full 8 KB values? At 2,000 writes/s, 100-byte invalidations take 0.2 MB/s instead of 16 MB/s (80× smaller), avoiding ocean transfers for cold writes nobody reads.',
      ],
      callout: { kind: 'insight', text: 'Ship tiny invalidation metadata globally, never bulky payloads. Remote caches reload updated keys lazily on demand.' },
      changes: [
        '+ Invalidation bus (CDC fan-out) and AP Region',
        '~ DEL product:A hits eu-west and ap-south in 200 ms',
        '~ Max stale lag 60,000 → 200 ms',
        '~ Cross-region 2 → 2.2 MB/s',
      ],
      metrics: { euLatMs: 5, globalStaleMs: 200, crossRgnTraffic: { v: 2.2, tone: 'none' }, usLoad: 45 },
      scene: scene(
        {
          usShoppers: usShoppers(),
          euShoppers: euShoppers(),
          usRegion: usRegion(),
          usApp: usApp(),
          usCache: usCache({ tags: [tag('DEL A (80 ms)', 'green')] }),
          usDb: usDb({ load: 0.14 }),
          euRegion: euRegion(),
          euApp: euApp(),
          euCache: euCache({ tags: [tag('DEL A (~200 ms)', 'green')] }),
          euDb: euDb({ load: 0.12 }),
          admin: admin(),
          invalBus: invalBus(),
          apCache: apCache({ tags: [tag('DEL A (~200 ms)', 'teal')] }),
          info: info('Keys vs full values', [
            '+ 2k/s × 100 B = 0.2 MB/s',
            '! vs 8 KB val  = 16 MB/s',
            '+ 80× less WAN traffic',
            '+ stale lag ≤ 200 ms',
          ]),
        },
        {
          usReq: usReq(),
          euReqLocal: euReqLocal(),
          usToCache: usToCache(),
          usToDb: usToDb(),
          euToCache: euToCache(),
          euToDb: euToDb(),
          walRepl: walRepl(),
          admWrite: admWrite(),
          dbToBus: dbToBus(),
          busToUs: busToUs(),
          busToEu: busToEu(),
          busToAp: busToAp(),
        },
        [
          usReads(0.05, 2.0),
          euReads(0.05, 2.0),
          { path: ['admWrite'], kind: 'record', rate: 0.45 },
          { path: ['walRepl'], kind: 'record', rate: 0.5 },
          { path: ['dbToBus'], kind: 'cdc', rate: 0.5 },
          { paths: [['busToUs'], ['busToEu'], ['busToAp']], kind: 'inval', rate: 1.2 },
        ],
      ),
    },
    {
      short: 'Cold failover',
      chapter: 'problem',
      title: 'Cold-region failover doubles US load and misses',
      body: [
        'Now <code>eu-west</code> fails completely. DNS shifts all 5,000 req/s of EU traffic onto an un-warmed <code>us-east</code> cache, causing a <span class="term">cold-region failover</span>.',
        'Traffic doubles to 10,000 req/s while EU-only SKUs miss in <code>us-east</code> Valkey. Hit rate falls from 95% to 75%, raising misses from 250 to 2,500 q/s. Overloaded DB queuing pushes US load to 105% and EU latency to 180 ms.',
      ],
      callout: { kind: 'warn', text: 'A cluster sized for 45% normal load cannot absorb 100% of a neighbor’s traffic plus a 10× cold-miss database storm.' },
      changes: [
        '− Admin price writer',
        '~ EU Region down · 100% EU traffic shifted to us-east',
        '~ EU read latency 5 → 180 ms, Cross-region 2.2 → 40 MB/s',
        '~ US cache/DB load 45 → 105% (cold EU misses)',
      ],
      metrics: { euLatMs: { v: 180, tone: 'bad' }, globalStaleMs: 200, crossRgnTraffic: { v: 40, tone: 'bad' }, usLoad: { v: 105, tone: 'bad' } },
      scene: scene(
        {
          usShoppers: usShoppers(),
          euShoppers: euShoppers(),
          usRegion: usRegion(),
          usApp: usApp({ load: 0.9, state: 'hot' }),
          usCache: usCache({ load: 0.9, state: 'hot', tags: [tag('75% hit · EU cold', 'red')] }),
          usDb: usDb({ load: 1, state: 'hot', tags: [tag('2,500 q/s overload', 'red')] }),
          euRegion: euRegion({ state: 'down' }),
          euApp: euApp({ state: 'down' }),
          euCache: euCache({ state: 'down' }),
          euDb: euDb({ state: 'down' }),
          invalBus: invalBus(),
          apCache: apCache({ state: 'dim' }),
          info: info('Cold failover trap', [
            '! EU down → 100% to US',
            '! 10k req/s + cold SKUs',
            '! hit rate 95% → 75%',
            '! DB 250 → 2,500 (105%)',
          ]),
        },
        {
          usReq: usReq(),
          euToUsApp: euToUsApp({ tone: 'red', label: '100% → us-east' }),
          usToCache: usToCache(),
          usToDb: usToDb({ label: '25% miss', tone: 'red' }),
          dbToBus: dbToBus(),
          busToUs: busToUs(),
          busToAp: busToAp(),
        },
        [
          usReads(0.05, 1.8),
          {
            paths: [
              { path: ['euToUsApp', 'usToCache'], weight: 0.55 },
              { path: ['euToUsApp', 'usToCache', '-usToCache', 'usToDb'], weight: 0.45 },
            ],
            pick: 'weights',
            kind: 'fail',
            bounce: true,
            back: 'ack',
            rate: 2.6,
          },
          { path: ['dbToBus'], kind: 'cdc', rate: 0.35 },
          { paths: [['busToUs'], ['busToAp']], kind: 'inval', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'Shadow warm',
      chapter: 'solution',
      title: 'Shadow hot-key warming stops the cold-miss storm',
      body: [
        'Prevent cold-miss storms with <span class="term">shadow hot-key warming</span>: continuously replaying each region’s top 500 hot keys (~90% of views) to backup caches while healthy.',
        'Here <code>us-east</code> and <code>ap-south</code> pre-warm EU’s working set before failure. When <code>eu-west</code> dies, hits stay at 95% (500 DB q/s), dropping US load to 90% and EU latency back to 140 ms.',
      ],
      changes: [
        '~ us-east Valkey pre-warmed with top 500 EU keys',
        '~ US cache/DB load 105 → 90% (DB storm stopped)',
        '~ EU read latency 180 → 140 ms',
      ],
      metrics: { euLatMs: { v: 140, tone: 'warn' }, globalStaleMs: 200, crossRgnTraffic: { v: 40, tone: 'warn' }, usLoad: { v: 90, tone: 'warn' } },
      scene: scene(
        {
          usShoppers: usShoppers(),
          euShoppers: euShoppers(),
          usRegion: usRegion(),
          usApp: usApp({ load: 0.88 }),
          usCache: usCache({ load: 0.88, tags: [tag('95% · EU top-500 warm', 'green')] }),
          usDb: usDb({ load: 0.28, tags: [tag('500 q/s · no storm', 'green')] }),
          euRegion: euRegion({ state: 'down' }),
          euApp: euApp({ state: 'down' }),
          euCache: euCache({ state: 'down' }),
          euDb: euDb({ state: 'down' }),
          invalBus: invalBus(),
          apCache: apCache({ tags: [tag('EU top-500 warm', 'teal')] }),
          info: info('Shadow hot-key warm', [
            '+ top 500 SKUs pre-warmed',
            '+ 95% hit holds (500 q/s)',
            '~ US load 105% → 90%',
            '! 100% EU still on US',
          ]),
        },
        {
          usReq: usReq(),
          euToUsApp: euToUsApp({ tone: 'amber', label: '100% → us-east' }),
          usToCache: usToCache(),
          usToDb: usToDb({ label: '5% miss' }),
          dbToBus: dbToBus(),
          busToUs: busToUs(),
          busToAp: busToAp(),
        },
        [
          usReads(0.05, 1.8),
          {
            paths: [
              { path: ['euToUsApp', 'usToCache'], weight: 0.95 },
              { path: ['euToUsApp', 'usToCache', '-usToCache', 'usToDb'], weight: 0.05 },
            ],
            pick: 'weights',
            kind: 'query',
            bounce: true,
            back: 'ack',
            rate: 2.2,
          },
          { path: ['dbToBus'], kind: 'cdc', rate: 0.35 },
          { paths: [['busToUs'], ['busToAp']], kind: 'inval', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'Graded shift',
      chapter: 'solution',
      title: 'Graded traffic shifting prevents single-region overload',
      body: [
        'Pre-warming eliminates cold misses, yet dumping 100% of EU traffic onto one neighbor still pushes <code>us-east</code> to 90% load.',
        'Use <span class="term">graded traffic shifting</span>: ramp weighted DNS in stages (10% → 25% → 50%) as autoscaling warms up. Splitting EU traffic 50/50 across <code>us-east</code> and <code>ap-south</code> drops US load to 68%.',
      ],
      callout: { kind: 'tip', text: 'Never flip failover DNS from 0% to 100% at once. Graded weights let autoscalers and connection pools absorb traffic safely.' },
      changes: [
        '+ EU failover link splitting 50% traffic to AP Region',
        '~ EU → us-east reduced from 100% to 50%',
        '~ US cache/DB load 90 → 68% (safe headroom)',
      ],
      metrics: { euLatMs: { v: 140, tone: 'warn' }, globalStaleMs: 200, crossRgnTraffic: { v: 40, tone: 'warn' }, usLoad: { v: 68, tone: 'good' } },
      scene: scene(
        {
          usShoppers: usShoppers(),
          euShoppers: euShoppers(),
          usRegion: usRegion(),
          usApp: usApp({ load: 0.68 }),
          usCache: usCache({ load: 0.68, tags: [tag('7.5k req/s · 68%', 'green')] }),
          usDb: usDb({ load: 0.2 }),
          euRegion: euRegion({ state: 'down' }),
          euApp: euApp({ state: 'down' }),
          euCache: euCache({ state: 'down' }),
          euDb: euDb({ state: 'down' }),
          invalBus: invalBus(),
          apCache: apCache({ load: 0.65, tags: [tag('50% EU · warm', 'green')] }),
          info: info(
            'Graded 50/50 failover',
            [
              '+ ramp 10% → 25% → 50%',
              '+ 2.5k req/s → ap-south',
              '+ US load 90% → 68%',
            ],
            { y: 226 },
          ),
        },
        {
          usReq: usReq(),
          euToUsApp: euToUsApp({ tone: 'amber', label: '50% → us-east' }),
          euToAp: euToAp({ tone: 'teal' }),
          usToCache: usToCache(),
          usToDb: usToDb(),
          dbToBus: dbToBus(),
          busToUs: busToUs(),
          busToAp: busToAp(),
        },
        [
          usReads(0.05, 1.8),
          {
            paths: [
              { path: ['euToUsApp', 'usToCache'], weight: 0.95 },
              { path: ['euToUsApp', 'usToCache', '-usToCache', 'usToDb'], weight: 0.05 },
            ],
            pick: 'weights',
            kind: 'query',
            bounce: true,
            back: 'ack',
            rate: 1.4,
          },
          { path: ['euToAp'], kind: 'query', bounce: true, back: 'ack', rate: 1.4 },
          { path: ['dbToBus'], kind: 'cdc', rate: 0.35 },
          { paths: [['busToUs'], ['busToAp']], kind: 'inval', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'Lag & RYOW',
      chapter: 'technique',
      title: 'Version guards and session tokens bridge async lag',
      body: [
        '<code>eu-west</code> recovers (5 ms reads, 4.2 MB/s WAN for WAL, invalidations, and shadow warming). Two async races remain across oceans.',
        'First, if a 200 ms <code>DEL</code> clears EU Valkey before a 250 ms WAL update hits the replica, a miss could re-cache 24.90. A monotonic <code>min_ver = 43</code> floor blocks <code>v42</code> and sends that miss to primary once. A <span class="term">session version token</span> solves the second race: it carries the writer’s commit version so apps skip stale copies for read-your-own-write (RYOW) across regions.',
      ],
      changes: [
        '+ Admin returns with session version token (cookie v43)',
        '− EU failover links to US and AP Region',
        '~ EU Region recovered · local 5 ms reads restored',
        '~ EU read latency 140 → 5 ms, Cross-region 40 → 4.2 MB/s',
        '~ US cache/DB load 68 → 45%',
      ],
      metrics: { euLatMs: 5, globalStaleMs: 200, crossRgnTraffic: 4.2, usLoad: 45 },
      scene: settledScene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Multi-region caching, invalidation, and safe failover',
      body: [
        '<ul class="takeaways"><li><b>Keep cache reads local:</b> remote Valkey calls pay full WAN latency (140 ms) on hits. Deploy regional caches and read replicas for 5 ms reads.</li><li><b>Stream tiny keys, not full payloads:</b> an async Outbox/CDC invalidation bus clears stale copies worldwide in ~200 ms. Keys cut WAN bandwidth ~80×.</li><li><b>Never fail over cold at 100%:</b> dumping a whole region onto an un-warmed neighbor compounds doubled traffic with cold-miss database storms.</li><li><b>Shadow-warm and shift gradually:</b> continuously replay top hot keys to backup caches and ramp weighted DNS across multiple regions.</li><li><b>Guard async lag with versions:</b> enforce monotonic <code>min_ver</code> floors against lagging replicas and pass session version tokens for cross-region edits.</li></ul>',
      ],
      callout: { kind: 'next', text: 'Next up: <b>Content-Addressed &amp; Immutable Artifact Caching</b>. Eliminate cache invalidation completely when every key is a cryptographic hash of immutable bytes.' },
      metrics: { euLatMs: 5, globalStaleMs: 200, crossRgnTraffic: 4.2, usLoad: 45 },
      scene: settledScene,
    },
  ],
};
