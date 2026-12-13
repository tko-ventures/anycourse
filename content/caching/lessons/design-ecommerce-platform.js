import { box, panel, link, tag, scene } from '../../../engine/kit.js';

// Shared world: Shoppers → Edge CDN + Origin Shield → Product page (App L1) →
// Valkey 9 L2 + Postgres DB, backed by CDC Bus, EU · AP Caches, and Guard / Breaker.
const shoppers = (o = {}) => box(66, 136, 'Shoppers', { icon: 'users', tone: 'orange', sub: '100k req/s', w: 124, ...o });
const edge = (o = {}) => box(238, 72, 'Edge CDN', { icon: 'globe', tone: 'teal', sub: '200 global PoPs', w: 146, ...o });
const shield = (o = {}) => box(238, 214, 'Origin Shield', { icon: 'layers', tone: 'teal', sub: 'collapsed fwd', w: 148, ...o });
const app = (o = {}) => box(472, 72, 'Product page', { icon: 'service', tone: 'blue', sub: '40 app servers', w: 146, ...o });
const guard = (o = {}) => box(472, 214, 'Guard / Breaker', { icon: 'shield', tone: 'amber', sub: '50 ms · limit 2k', w: 164, ...o });
const valkey = (o = {}) => box(716, 72, 'Valkey 9 L2', { icon: 'layers', tone: 'teal', sub: '16384 slots', w: 144, ...o });
const db = (o = {}) => box(716, 214, 'Postgres DB', { icon: 'db', tone: 'violet', sub: '~2,500 q/s max', w: 144, ...o });
const cdc = (o = {}) => box(598, 334, 'CDC Bus', { icon: 'stream', tone: 'pink', sub: 'WAL · Outbox', w: 134, ...o });
const regions = (o = {}) => box(712, 434, 'EU · AP Caches', { icon: 'layers', tone: 'teal', sub: 'regional L2', w: 156, ...o });
const info = (title, lines, o = {}) => panel(224, 428, title, lines, { w: 420, ...o });

const lShopEdge = (o = {}) => link('shoppers', 'edge', { fromSide: 't', toSide: 'l', label: 'GET', labelAt: 0.62, ...o });
const lEdgeShield = (o = {}) => link('edge', 'shield', { fromSide: 'b', toSide: 't', label: 'miss', labelAt: 0.62, ...o });
const lEdgeApp = (o = {}) => link('edge', 'app', { fromSide: 'r', toSide: 'l', toShift: -12, label: 'no-store', labelAt: 0.48, ...o });
const lShieldApp = (o = {}) => link('shield', 'app', { fromSide: 'r', toSide: 'l', toShift: 12, mid: 0.45, label: 'coalesced', labelAt: 0.38, ...o });
const lAppValkey = (o = {}) => link('app', 'valkey', { fromSide: 'r', fromShift: -10, toSide: 'l', label: 'RESP3', labelAt: 0.50, ...o });
const lAppDb = (o = {}) => link('app', 'db', { fromSide: 'r', fromShift: 12, toSide: 'l', toShift: -10, mid: 0.28, label: 'miss + write', labelAt: 0.62, ...o });
const lAppGuard = (o = {}) => link('app', 'guard', { fromSide: 'b', toSide: 't', label: 'guarded', labelAt: 0.64, ...o });
const lGuardValkey = (o = {}) => link('guard', 'valkey', { fromSide: 'r', fromShift: -14, toSide: 'l', toShift: 14, mid: 0.40, label: 'OPEN <1ms', labelAt: 0.36, ...o });
const lGuardDb = (o = {}) => link('guard', 'db', { fromSide: 'r', fromShift: 8, toSide: 'l', toShift: 8, label: '2k q/s cap', labelAt: 0.50, ...o });
const lDbCdc = (o = {}) => link('db', 'cdc', { fromSide: 'b', toSide: 'r', label: 'WAL', labelAt: 0.45, tone: 'pink', ...o });
const lCdcValkey = (o = {}) => link('cdc', 'valkey', { fromSide: 't', toSide: 'l', toShift: 14, label: 'min_ver', labelAt: 0.76, tone: 'amber', ...o });
const lCdcShield = (o = {}) => link('cdc', 'shield', { fromSide: 'l', toSide: 'b', label: 'purge', labelAt: 0.45, tone: 'amber', ...o });
const lCdcRegions = (o = {}) => link('cdc', 'regions', { fromSide: 'r', fromShift: 12, toSide: 't', label: 'DEL + warm', labelAt: 0.55, tone: 'amber', ...o });

const resilientScene = scene(
  {
    shoppers: shoppers(),
    edge: edge({ sub: 'stale-if-error', tags: [tag('94% grace hit', 'green')] }),
    shield: shield({ sub: 'NVS · collapsed' }),
    app: app({ load: 0.35, sub: 'L1 degraded', tags: [tag('threads 98% free', 'green')] }),
    guard: guard({ sub: 'OPEN · 2k q/s cap', tags: [tag('excess shed <1 ms', 'amber')] }),
    valkey: valkey({ state: 'down', tags: [tag('us-east L2 down', 'red')] }),
    db: db({ load: 0.80, tags: [tag('2,000 q/s healthy', 'green')] }),
    cdc: cdc({ sub: 'pgoutput 80 ms' }),
    regions: regions({ load: 0.55, tags: [tag('warm standby', 'green')] }),
    info: info('Layer 5: Survival under L2 outage', [
      '+ 50 ms timeout + breaker OPEN in <1 ms',
      '+ Edge stale-if-error=600: 94% hit rate',
      '+ DB adaptive limit caps origin at 2,000 q/s',
      '+ EU/AP warm standbys absorb graded traffic',
    ]),
  },
  {
    s2e: lShopEdge(),
    e2s: lEdgeShield({ label: 'miss' }),
    e2a: lEdgeApp({ label: 'private' }),
    s2a: lShieldApp({ label: '1k miss' }),
    a2g: lAppGuard({ label: '50 ms / shed' }),
    g2v: lGuardValkey({ style: 'fail', label: 'OPEN <1ms' }),
    g2d: lGuardDb({ tone: 'green' }),
    d2c: lDbCdc(),
    c2s: lCdcShield({ label: 'purge' }),
    c2r: lCdcRegions({ label: 'sync + warm' }),
  },
  [
    {
      paths: [
        { path: ['s2e'], weight: 0.86, back: 'http' },
        { path: ['s2e', 'e2s'], weight: 0.08, back: 'http' },
        { path: ['s2e', 'e2a'], weight: 0.05, back: 'http' },
        { path: ['s2e', 'e2s', 's2a'], weight: 0.01, back: 'http' },
      ],
      pick: 'weights',
      kind: 'query',
      bounce: true,
      rate: 3.4,
    },
    { path: ['a2g', 'g2d'], kind: 'query', bounce: true, back: 'ack', rate: 1.2 },
    { path: ['a2g'], kind: 'query', bounce: true, back: 'fail', rate: 0.45 },
    { path: ['g2v'], kind: 'fail', rate: 0.4 },
    { path: ['d2c'], kind: 'cdc', rate: 0.55 },
    { paths: [['c2s'], ['c2r']], kind: 'inval', rate: 0.85 },
  ],
);

export default {
  id: 'design-ecommerce-platform',
  title: 'Whole System: Global E-Commerce Caching Stack',
  summary: 'Layer Edge CDN, L1/RESP3, Valkey 9 L2, CDC multi-region sync, and resilience into one stack.',
  minutes: 11,
  level: 'advanced',
  metrics: [
    { key: 'p95Ms', label: 'Global p95', unit: 'ms', better: 'lower' },
    { key: 'edgeHit', label: 'Edge hit rate', unit: '%', better: 'higher' },
    { key: 'dbLoad', label: 'Origin DB load', unit: 'q/s', better: 'lower' },
    { key: 'staleWindowMs', label: 'Max stale lag', unit: 'ms', better: 'lower' },
  ],
  legend: [
    ['query', 'request'],
    ['http', 'HTTP / CDN response'],
    ['ack', 'DB / L2 reply'],
    ['record', 'DB write'],
    ['filter', 'bot probe'],
    ['dup', 'stampede'],
    ['cdc', 'CDC / WAL event'],
    'inval',
    ['fail', 'timeout / 503'],
  ],
  goals: [
    { text: 'Absorbing flash sales with Edge CDN and No-Vary-Search', step: 2 },
    { text: 'Coalescing misses at Origin Shield with Cache-Groups and private isolation', step: 3 },
    { text: 'Keeping in-process L1 caches fresh with RESP3 BCAST', step: 4 },
    { text: 'Stopping bot probes and stampedes with Bloom filters, XFetch, and DELEX', step: 7 },
    { text: 'Eliminating stale writes with Postgres WAL CDC and version floors', step: 8 },
    { text: 'Surviving a regional cache outage through defense in depth', step: 10 },
  ],
  quiz: [
    {
      q: 'During the 100,000 req/s flash sale, you configure <code>CDN-Cache-Control: max-age=3600</code> and <code>No-Vary-Search: key-order, params=("utm_source" "fbclid")</code> on catalog pages. Why must <code>/checkout</code> and <code>/account</code> still return <code>Cache-Control: private, no-store</code>?',
      options: [
        'Without private, no-store, No-Vary-Search strips session tokens from checkout URLs',
        'Origin Shield collapses concurrent POST requests into one shared checkout response',
        'Shared edge caches could store user PII or cart state and serve it across shoppers',
        'Browsers ignore CDN-Cache-Control unless private, no-store is also present on pages',
      ],
      answer: 2,
      why: '<code>CDN-Cache-Control</code> governs public catalog caching at the edge, while <code>Cache-Control: private, no-store</code> ensures shared Edge CDN and Origin Shield nodes never store user PII or cart state.',
    },
    {
      q: 'Product page servers hold an in-process W-TinyLFU L1 cache synced to Valkey 9 L2 via RESP3 <code>CLIENT TRACKING ON BCAST PREFIX prod:</code>. After a brief socket drop, an app server reconnects. What must it do before serving L1 hits again?',
      options: [
        'Flush its entire local L1 cache and re-subscribe, because Valkey never replays lost pushes',
        'Re-subscribe to BCAST so Valkey replays missed invalidations from its push buffer',
        'Read the tracking table via DELEX IFEQ so only modified product keys drop from L1',
        'Wait for HEXPIRE field TTLs to sync from Valkey L2 automatically on the new socket',
      ],
      answer: 0,
      why: 'Neither Valkey nor Redis buffers invalidations while a client socket is disconnected. Upon reconnecting (or receiving <code>["invalidate", null]</code>), the app must re-enable tracking and flush its entire L1 cache.',
    },
    {
      q: 'A scraper botnet probes 8,000 missing SKUs per second while Admin updates prices in Postgres. You guard lookups with a Bloom filter (0.83% false positives) and Postgres <code>wal_level = logical</code> CDC with a <code>min_ver</code> floor. What breaks if you drop <code>min_ver</code>?',
      options: [
        'The Bloom filter stops rejecting missing SKUs and lets 100% of bot probes reach Postgres',
        'Postgres logical decoding pauses WAL streaming whenever Valkey L2 runs HEXPIRE on hashes',
        'Cache-Group-Invalidation headers begin firing on safe GET requests across Origin Shield',
        'A slow miss reader that fetched v41 before CDC’s DEL can write stale data over v42',
      ],
      answer: 3,
      why: 'Even with reliable CDC deletes, a delayed reader that queried Postgres before the commit can wake up after CDC deletes the key and write stale <code>v41</code> back. A monotonic <code>min_ver</code> floor blocks <code>v41 &lt; 42</code>.',
    },
    {
      q: 'A regional outage drops Valkey 9 L2 during the flash sale. Why does survival require pairing 50 ms timeouts, circuit breakers, <code>stale-if-error</code>, and DB adaptive concurrency shedding rather than just failing open to Postgres?',
      options: [
        'Circuit breakers automatically warm empty Postgres shared_buffers across all shards',
        'Failing open floods the 2,500 q/s DB past its cliff; shedding and edge grace cap load',
        'Adaptive concurrency limits force Valkey L2 to replay missed RESP3 pushes to every app',
        'Edge stale-if-error routes POST /checkout writes through Origin Shield when DB is busy',
      ],
      answer: 1,
      why: 'A database sized for cached traffic collapses if misses fail open to origin. Tight 50 ms timeouts and open breakers free app threads, <code>stale-if-error</code> shields catalog reads at the edge, and adaptive shedding caps Postgres below its 2,500 q/s cliff.',
    },
  ],
  steps: [
    {
      short: 'Flash sale',
      chapter: 'problem',
      title: 'Uncached flash sale sends 100,000 req/s to origin',
      body: [
        'During a global flash sale across US, EU, and AP, shoppers send 100,000 req/s: 95,000 catalog views plus 5,000 private <code>/account</code> and <code>/checkout</code> requests.',
        'With no <span class="term">cache hierarchy</span> (layered edge, in-process, and distributed caches in front of origin), every request hits Product page and Postgres DB.',
        'Postgres DB saturates past ~2,500 q/s, queueing reads until Global p95 spikes to 4,200 ms. Live DB reads keep Max stale lag at 0 ms, yet pages time out.',
      ],
      callout: {
        kind: 'tip',
        text: 'Traffic volumes, latencies, and DB ceilings here are illustrative; HTTP headers, Valkey/Redis defaults, and Bloom filter error rates come from RFCs and live lab runs.',
      },
      metrics: {
        p95Ms: { v: 4200, tone: 'bad' },
        edgeHit: 0,
        dbLoad: { v: 100000, tone: 'bad' },
        staleWindowMs: 0,
      },
      scene: scene(
        {
          shoppers: shoppers(),
          app: app({ load: 1, state: 'hot', tags: [tag('100,000 req/s', 'red')] }),
          db: db({ load: 1, state: 'hot', tags: [tag('40× over capacity', 'red')] }),
          info: info('Uncached flash-sale baseline', [
            '! 95,000/s catalog + 5,000/s private',
            '! 100,000 q/s hits 2,500 q/s Postgres DB',
            '! queues push Global p95 to 4,200 ms',
            '# goal: layer 5 defenses step by step',
          ]),
        },
        {
          s2a: link('shoppers', 'app', { fromSide: 'r', toSide: 'l', label: '100k/s', tone: 'red' }),
          a2d: lAppDb({ label: '100,000 q/s', tone: 'red' }),
        },
        [
          { path: ['s2a', 'a2d'], kind: 'query', bounce: true, back: 'fail', rate: 3.8 },
        ],
      ),
    },
    {
      short: 'Edge & NVS',
      chapter: 'solution',
      title: 'Layer 1: Edge CDN and No-Vary-Search absorb catalog reads',
      body: [
        'Place Edge CDN (200 global PoPs) in front of origin. Browsers obey RFC 9111 <code>Cache-Control: public, max-age=60</code>. The CDN reads RFC 9213 <code>CDN-Cache-Control: max-age=3600, stale-while-revalidate=60</code> and logs RFC 9211 <code>Cache-Status</code>.',
        'Social campaigns append <code>?utm_source=ig&amp;fbclid=9</code>. Adding <code>No-Vary-Search: key-order, params=("utm_source" "fbclid")</code> collapses tracking URLs onto one cache key.',
        'Edge hits absorb 85,000 req/s (85%), cutting Origin DB load to 15,000 q/s and Global p95 to 340 ms. Without purges yet, 1 h TTLs risk 3,600,000 ms staleness.',
      ],
      changes: [
        '+ Edge CDN (200 PoPs) with CDN-Cache-Control & No-Vary-Search',
        '~ Edge hit rate 0 → 85%, Origin DB load 100,000 → 15,000 q/s',
        '~ Global p95 4,200 → 340 ms, Max stale lag 0 → 3,600,000 ms',
      ],
      metrics: {
        p95Ms: { v: 340, tone: 'warn' },
        edgeHit: 85,
        dbLoad: { v: 15000, tone: 'bad' },
        staleWindowMs: { v: 3600000, tone: 'bad' },
      },
      scene: scene(
        {
          shoppers: shoppers(),
          edge: edge({ sub: 'No-Vary-Search', tags: [tag('85% edge hit', 'teal')] }),
          app: app({ load: 0.72, state: 'hot' }),
          db: db({ load: 1, state: 'hot', tags: [tag('15,000 q/s overload', 'red')] }),
          info: info('Layer 1a: Targeted Edge & NVS', [
            '> Cache-Control: public, max-age=60',
            '> CDN-Cache-Control: max-age=3600,',
            '    stale-while-revalidate=60',
            '> No-Vary-Search: key-order, params=(…)',
            '! 200 PoPs still miss independently (15k/s)',
          ]),
        },
        {
          s2e: lShopEdge(),
          e2a: lEdgeApp({ label: '15k miss', tone: 'amber' }),
          a2d: lAppDb({ label: '15,000 q/s', tone: 'red' }),
        },
        [
          {
            paths: [
              { path: ['s2e'], weight: 0.85, back: 'http' },
              { path: ['s2e', 'e2a', 'a2d'], weight: 0.15, back: 'fail' },
            ],
            pick: 'weights',
            kind: 'query',
            bounce: true,
            rate: 3.4,
          },
        ],
      ),
    },
    {
      short: 'Shield & Tags',
      chapter: 'solution',
      title: 'Origin Shield, collapsed forwarding, and Cache-Groups',
      body: [
        'Insert Origin Shield between the 200 PoPs and Product page. Collapsed forwarding merges concurrent PoP misses into one origin fetch. Edge hit rate rises to 91%, cutting origin traffic to 9,000 q/s (180 ms Global p95).',
        'Tag catalog responses with RFC 9875 <code>Cache-Groups: "cat-shoes", "sale"</code>. Unsafe <code>PATCH</code> edits return <code>Cache-Group-Invalidation: "sale"</code> and purge in ~1,000 ms.',
        'Enforce <span class="term">private isolation</span>: mark <code>/checkout</code> and <code>/account</code> with <code>Cache-Control: private, no-store</code> so shared caches never store PII.',
      ],
      changes: [
        '+ Origin Shield with collapsed forwarding & RFC 9875 tags',
        '~ Edge hit rate 85 → 91%, Origin DB load 15,000 → 9,000 q/s',
        '~ Global p95 340 → 180 ms, Max stale lag 3,600,000 → 1,000 ms',
      ],
      metrics: {
        p95Ms: { v: 180, tone: 'warn' },
        edgeHit: 91,
        dbLoad: { v: 9000, tone: 'bad' },
        staleWindowMs: 1000,
      },
      scene: scene(
        {
          shoppers: shoppers(),
          edge: edge({ sub: 'NVS + tags', tags: [tag('91% edge+shield', 'teal')] }),
          shield: shield({ tags: [tag('collapsed + 1s purge', 'green')] }),
          app: app({ load: 0.60, state: 'hot' }),
          db: db({ load: 1, state: 'hot', tags: [tag('9,000 q/s overload', 'red')] }),
          info: info('Layer 1b: Shield, Tags & Private Bypass', [
            '+ Origin Shield coalesces 200 PoP misses',
            '+ Cache-Groups: "sale" → 1,000 ms purge',
            '+ /checkout & /account: private, no-store',
            '! 9,000 q/s still 3.6× over Postgres cap',
          ]),
        },
        {
          s2e: lShopEdge(),
          e2s: lEdgeShield({ label: 'catalog' }),
          e2a: lEdgeApp({ label: 'no-store' }),
          s2a: lShieldApp({ label: '4k miss' }),
          a2d: lAppDb({ label: '9,000 q/s', tone: 'red' }),
        },
        [
          {
            paths: [
              { path: ['s2e'], weight: 0.85, back: 'http' },
              { path: ['s2e', 'e2s'], weight: 0.06, back: 'http' },
              { path: ['s2e', 'e2a', 'a2d'], weight: 0.05, back: 'fail' },
              { path: ['s2e', 'e2s', 's2a', 'a2d'], weight: 0.04, back: 'fail' },
            ],
            pick: 'weights',
            kind: 'query',
            bounce: true,
            rate: 3.4,
          },
          { path: ['-s2a', '-e2s'], kind: 'inval', rate: 0.5 },
        ],
      ),
    },
    {
      short: 'App L1+RESP3',
      chapter: 'solution',
      title: 'Layer 2: In-process L1 caches kept fresh via RESP3 BCAST',
      body: [
        '9,000 req/s reach Product page: 4,000 catalog misses, 4,000 user-keyed <code>/account</code> reads, and 1,000 live <code>/checkout</code> writes. Each server runs a W-TinyLFU or SIEVE L1 (<code>Caffeine</code> / <code>Otter</code>), answering 75% of those 8,000 reads (6,000/s) in ~50 ns.',
        'The remaining 2,000 req/s hit Valkey 9 L2 (85% hit = 1,700/s, 300/s miss). Origin DB load drops to 1,300 q/s and Global p95 falls to 22 ms.',
        'Sockets run <code>HELLO 3</code> + <code>CLIENT TRACKING ON BCAST PREFIX prod: PREFIX acct: NOLOOP</code>. Apps flush L1 cleanly on reconnect so L1 never serves stale prices.',
      ],
      callout: {
        kind: 'tip',
        text: 'Valkey and Redis never replay invalidation pushes lost during a socket drop. Always flush the local L1 map on reconnect and on <code>["invalidate", null]</code>.',
      },
      changes: [
        '+ Valkey 9 L2 cache tier + RESP3 BCAST invalidations',
        '~ Product page upgraded with W-TinyLFU / SIEVE L1',
        '~ Origin DB load 9,000 → 1,300 q/s, Global p95 180 → 22 ms',
      ],
      metrics: {
        p95Ms: 22,
        edgeHit: 91,
        dbLoad: { v: 1300, tone: 'good' },
        staleWindowMs: 1000,
      },
      scene: scene(
        {
          shoppers: shoppers(),
          edge: edge({ sub: 'NVS + tags' }),
          shield: shield(),
          app: app({ load: 0.25, sub: 'L1 · RESP3', tags: [tag('75% L1 · reconnect flush', 'green')] }),
          valkey: valkey({ load: 0.22, tags: [tag('85% L2 · BCAST', 'teal')] }),
          db: db({ load: 0.52, tags: [tag('1,300 q/s healthy', 'green')] }),
          info: info('Layer 2: App L1 + RESP3 BCAST', [
            '+ L1 (Caffeine / Otter): 6,000/s in 50 ns',
            '+ HELLO 3 → CLIENT TRACKING ON BCAST',
            '+ PREFIX prod: PREFIX acct: NOLOOP',
            '+ 300 miss + 1,000 checkout = 1,300 q/s DB',
          ]),
        },
        {
          s2e: lShopEdge(),
          e2s: lEdgeShield({ label: 'catalog' }),
          e2a: lEdgeApp({ label: 'no-store' }),
          s2a: lShieldApp({ label: '4k miss' }),
          a2v: lAppValkey({ heads: 'both', label: 'RESP3' }),
          a2d: lAppDb({ label: '1,300 q/s' }),
        },
        [
          {
            paths: [
              { path: ['s2e'], weight: 0.85, back: 'http' },
              { path: ['s2e', 'e2s'], weight: 0.06, back: 'http' },
              { path: ['s2e', 'e2a'], weight: 0.04, back: 'http' },
              { path: ['s2e', 'e2s', 's2a'], weight: 0.03, back: 'http' },
              { path: ['s2e', 'e2a', 'a2v'], weight: 0.015, back: 'http' },
              { path: ['s2e', 'e2a', 'a2d'], weight: 0.005, back: 'http' },
            ],
            pick: 'weights',
            kind: 'query',
            bounce: true,
            rate: 3.4,
          },
          { path: ['-a2v'], kind: 'inval', rate: 0.8 },
          { path: ['a2d'], kind: 'record', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'Valkey 9 L2',
      chapter: 'technique',
      title: 'Layer 3a: Valkey 9 cluster slots and per-field HEXPIRE',
      body: [
        'Shard Valkey 9 L2 across 16384 hash slots with <code>maxmemory-policy</code> set to <code>allkeys-lfu</code> (the default <code>noeviction</code> refuses writes once full).',
        'To rebalance hot shards live, Valkey 9.0+ runs atomic <span class="term">slot migration</span> (moving whole hash slots cleanly via <code>CLUSTER MIGRATESLOTS</code> without stalling hot keys).',
        'Pack tiny SKU flags into compact listpack hashes (<code>hash-max-listpack-entries</code> defaults to 512) with per-field <code>HEXPIRE</code> TTLs. Saved RAM lifts L2 hits from 85% to 92%, trimming Origin DB load to 1,160 q/s and Global p95 to 18 ms.',
      ],
      changes: [
        '~ Valkey 9 L2 tuned with 16384 slots, allkeys-lfu & HEXPIRE',
        '~ Origin DB load 1,300 → 1,160 q/s, Global p95 22 → 18 ms',
      ],
      metrics: {
        p95Ms: 18,
        edgeHit: 91,
        dbLoad: 1160,
        staleWindowMs: 1000,
      },
      scene: scene(
        {
          shoppers: shoppers(),
          edge: edge({ sub: 'NVS + tags' }),
          shield: shield(),
          app: app({ load: 0.25, sub: 'L1 · RESP3' }),
          valkey: valkey({ load: 0.20, sub: '16384 · LFU', tags: [tag('92% L2 · HEXPIRE', 'green')] }),
          db: db({ load: 0.46, tags: [tag('1,160 q/s', 'green')] }),
          info: info('Layer 3a: Valkey 9.2 Cluster Internals', [
            '+ 16384 slots + CLUSTER MIGRATESLOTS',
            '+ maxmemory-policy = allkeys-lfu',
            '+ listpack hashes + per-field HEXPIRE',
            '+ L2 hit 85% → 92% (160 miss + 1k write)',
          ]),
        },
        {
          s2e: lShopEdge(),
          e2s: lEdgeShield({ label: 'catalog' }),
          e2a: lEdgeApp({ label: 'no-store' }),
          s2a: lShieldApp({ label: '4k miss' }),
          a2v: lAppValkey({ heads: 'both', label: 'HEXPIRE' }),
          a2d: lAppDb({ label: '1,160 q/s' }),
        },
        [
          {
            paths: [
              { path: ['s2e'], weight: 0.85, back: 'http' },
              { path: ['s2e', 'e2s'], weight: 0.06, back: 'http' },
              { path: ['s2e', 'e2s', 's2a', 'a2v'], weight: 0.04, back: 'http' },
              { path: ['s2e', 'e2a', 'a2d'], weight: 0.05, back: 'http' },
            ],
            pick: 'weights',
            kind: 'query',
            bounce: true,
            rate: 3.4,
          },
          { path: ['-a2v'], kind: 'inval', rate: 0.65 },
        ],
      ),
    },
    {
      short: 'Bots & herds',
      chapter: 'problem',
      title: 'Layer 3b: Bot probes and expiry stampedes spike DB load',
      body: [
        'Two origin spikes hit during the flash sale. A scraper botnet sprays 8,000 req/s of nonexistent SKUs directly against the uncached API route. L1 and L2 miss every random ID, passing 8,000 q/s to Postgres DB.',
        'Meanwhile, 1,000 batch-warmed sale products filled at 09:00 with a 300 s TTL expire together at 09:05, sending 1,000 concurrent stampede rebuilds.',
        'Combined load hits 10,160 q/s (4× Postgres capacity), pushing Global p95 back to 480 ms.',
      ],
      callout: {
        kind: 'warn',
        text: 'Normal cache-aside only caches hits. Without a negative filter or staggered expiries, missing-SKU floods and aligned TTLs bypass both L1 and L2.',
      },
      changes: [
        '~ Scraper bot probes (8,000/s) + 1,000 aligned expiries hit DB',
        '~ Origin DB load 1,160 → 10,160 q/s, Global p95 18 → 480 ms',
      ],
      metrics: {
        p95Ms: { v: 480, tone: 'bad' },
        edgeHit: 91,
        dbLoad: { v: 10160, tone: 'bad' },
        staleWindowMs: 1000,
      },
      scene: scene(
        {
          shoppers: shoppers({ sub: '108k w/ bots', tags: [tag('8k fake SKUs/s', 'red')] }),
          edge: edge({ sub: 'NVS + tags' }),
          shield: shield(),
          app: app({ load: 0.85, state: 'hot', sub: 'L1 · RESP3', tags: [tag('1k stampede miss', 'red')] }),
          valkey: valkey({ load: 0.70, state: 'hot', sub: '16384 · LFU', tags: [tag('1,000 TTLs expire', 'amber')] }),
          db: db({ load: 1, state: 'hot', tags: [tag('10,160 q/s overload', 'red')] }),
          info: info('Layer 3b: Penetration & Stampede', [
            '! 8,000/s random SKUs miss L1 + L2 → DB',
            '! 1,000 sale SKUs expire at 09:05 together',
            '! 1,160 + 8,000 + 1,000 = 10,160 q/s',
            '! Global p95 jumps 18 → 480 ms',
          ]),
        },
        {
          s2e: lShopEdge(),
          e2s: lEdgeShield({ label: 'catalog' }),
          e2a: lEdgeApp({ label: 'bots/priv', tone: 'red' }),
          s2a: lShieldApp({ label: 'stampede', tone: 'amber' }),
          a2v: lAppValkey({ heads: 'both', label: '0% bot hit' }),
          a2d: lAppDb({ label: '10,160 q/s', tone: 'red' }),
        },
        [
          {
            paths: [
              { path: ['s2e'], weight: 0.85, back: 'http' },
              { path: ['s2e', 'e2s'], weight: 0.06, back: 'http' },
              { path: ['s2e', 'e2a', 'a2d'], weight: 0.09, back: 'fail' },
            ],
            pick: 'weights',
            kind: 'query',
            bounce: true,
            rate: 3.4,
          },
          { path: ['s2e', 'e2a', 'a2d'], kind: 'filter', rate: 1.6 },
          { path: ['s2a', 'a2d'], kind: 'dup', rate: 1.2 },
        ],
      ),
    },
    {
      short: 'Bloom+XFetch',
      chapter: 'solution',
      title: 'Bloom filter, XFetch, DELEX, and TTL jitter stop origin spikes',
      body: [
        'Guard SKU lookups with a Bloom filter (or Redis 8 <code>BF.EXISTS</code> plus 15 s negative TTL sentinels). Lab runs on 10,000 real SKUs in 12.21 KiB show 0% false negatives and 0.83% false positives (~66 q/s pass to DB).',
        'Prevent expiry herds using XFetch probabilistic early refresh or distributed mutexes released atomically via <code>DELEX lock:A IFEQ &lt;token&gt;</code>.',
        'Add ±10% TTL jitter (270–330 s) so batch keys stagger. Origin DB load drops to 1,226 q/s and Global p95 returns to 18 ms.',
      ],
      changes: [
        '~ Bloom filter (BF.EXISTS / 15 s sentinel) blocks 99.17% of bots',
        '~ XFetch / DELEX + ±10% TTL jitter eliminate batch stampede',
        '~ Origin DB load 10,160 → 1,226 q/s, Global p95 480 → 18 ms',
      ],
      metrics: {
        p95Ms: { v: 18, tone: 'good' },
        edgeHit: 91,
        dbLoad: { v: 1226, tone: 'good' },
        staleWindowMs: 1000,
      },
      scene: scene(
        {
          shoppers: shoppers({ sub: '108k w/ bots' }),
          edge: edge({ sub: 'NVS + tags' }),
          shield: shield(),
          app: app({ load: 0.28, sub: 'Bloom · XFetch', tags: [tag('99.2% probes dropped', 'green')] }),
          valkey: valkey({ load: 0.22, sub: 'DELEX · jitter', tags: [tag('15 s neg TTL', 'teal')] }),
          db: db({ load: 0.49, tags: [tag('1,226 q/s safe', 'green')] }),
          info: info('Layer 3b: Filter & Stampede Control', [
            '+ Bloom (12.21 KiB, k=7): 0.83% FP (~66 q/s)',
            '+ 15 s negative TTL for retired SKUs',
            '+ XFetch / DELEX lock IFEQ <token>',
            '+ ±10% TTL jitter (270–330 s) staggers expiry',
          ]),
        },
        {
          s2e: lShopEdge(),
          e2s: lEdgeShield({ label: 'catalog' }),
          e2a: lEdgeApp({ label: 'bots/priv' }),
          s2a: lShieldApp({ label: '4k miss' }),
          a2v: lAppValkey({ heads: 'both', label: 'DELEX / 15s' }),
          a2d: lAppDb({ label: '1,226 q/s' }),
        },
        [
          {
            paths: [
              { path: ['s2e'], weight: 0.85, back: 'http' },
              { path: ['s2e', 'e2s'], weight: 0.06, back: 'http' },
              { path: ['s2e', 'e2s', 's2a', 'a2v'], weight: 0.05, back: 'http' },
              { path: ['s2e', 'e2a', 'a2d'], weight: 0.04, back: 'http' },
            ],
            pick: 'weights',
            kind: 'query',
            bounce: true,
            rate: 3.4,
          },
          { path: ['s2e', 'e2a'], kind: 'filter', bounce: true, back: 'fail', rate: 1.5 },
        ],
      ),
    },
    {
      short: 'CDC & min_ver',
      chapter: 'solution',
      title: 'Layer 4a: Postgres WAL CDC and monotonic version floors',
      body: [
        'Dual-writing SQL updates and cache <code>DEL</code> drops invalidations on pod crashes. Meanwhile, slow miss readers can overwrite fresh deletes with stale prices.',
        'Add CDC Bus: Postgres runs <code>wal_level = logical</code> (<code>pgoutput</code>) + Outbox as a <span class="term">coherence plane</span> (an async stream keeping caches synced). Ordered commit versions invalidate L2 and Origin Shield in ~80 ms.',
        'A monotonic <code>min_ver</code> floor rejects late <code>v41 &lt; 42</code> cache fills. Editor session tokens bypass stale entries (+4 q/s → 1,230 q/s), cutting Max stale lag to 80 ms.',
      ],
      changes: [
        '+ CDC Bus (Postgres wal_level = logical + Outbox)',
        '~ Monotonic min_ver floor & session bypass (+4 q/s)',
        '~ Origin DB load 1,226 → 1,230 q/s, Max stale lag 1,000 → 80 ms',
      ],
      metrics: {
        p95Ms: 18,
        edgeHit: 91,
        dbLoad: 1230,
        staleWindowMs: { v: 80, tone: 'good' },
      },
      scene: scene(
        {
          shoppers: shoppers({ sub: '100k req/s' }),
          edge: edge({ sub: 'NVS + tags' }),
          shield: shield({ sub: 'purge in 80 ms' }),
          app: app({ load: 0.28, sub: 'L1 · min_ver' }),
          valkey: valkey({ load: 0.22, sub: 'min_ver · LFU', tags: [tag('v41 < 42 rejected', 'green')] }),
          db: db({ load: 0.49, sub: 'WAL logical' }),
          cdc: cdc({ sub: 'pgoutput 80 ms' }),
          info: info('Layer 4a: WAL CDC & Version Floors', [
            '+ wal_level = logical + Outbox → CDC Bus',
            '+ Lua guard rejects slow reader v41 < 42',
            '+ session min_ver gives editors RYOW',
            '+ Max stale lag drops 1,000 → 80 ms',
          ]),
        },
        {
          s2e: lShopEdge(),
          e2s: lEdgeShield({ label: 'catalog' }),
          e2a: lEdgeApp({ label: 'no-store' }),
          s2a: lShieldApp({ label: '4k miss' }),
          a2v: lAppValkey({ heads: 'both', label: 'min_ver' }),
          a2d: lAppDb({ label: '1,230 q/s' }),
          d2c: lDbCdc(),
          c2v: lCdcValkey(),
          c2s: lCdcShield(),
        },
        [
          {
            paths: [
              { path: ['s2e'], weight: 0.85, back: 'http' },
              { path: ['s2e', 'e2s'], weight: 0.06, back: 'http' },
              { path: ['s2e', 'e2s', 's2a', 'a2v'], weight: 0.05, back: 'http' },
              { path: ['s2e', 'e2a', 'a2d'], weight: 0.04, back: 'http' },
            ],
            pick: 'weights',
            kind: 'query',
            bounce: true,
            rate: 3.4,
          },
          { path: ['d2c'], kind: 'cdc', rate: 0.65 },
          { paths: [['c2v'], ['c2s']], kind: 'inval', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Multi-region',
      chapter: 'technique',
      title: 'Layer 4b: Regional caches, async purge bus, and shadow warming',
      body: [
        'Pointing EU and AP apps at a US Valkey adds 140 ms ocean latency on misses. Deploy regional EU · AP Caches alongside read replicas for 5 ms local reads, cutting Global p95 to 14 ms.',
        'CDC Bus fans out 100 B invalidation keys and <code>min_ver</code> tags globally in ~200 ms. At 2,000 writes/s, that uses 0.2 vs 16 MB/s for 8 KB payloads (80× lighter).',
        'Shadow hot-key warming continuously replays the top 500 regional SKUs so backup regions never fail over cold.',
      ],
      callout: {
        kind: 'insight',
        text: 'Keep reads regional and invalidations asynchronous. Streaming tiny keys across continents avoids ocean bandwidth bloat and cold-failover DB storms.',
      },
      changes: [
        '+ EU · AP Caches with local read replicas & shadow warming',
        '~ Global p95 18 → 14 ms, Max stale lag 80 → 200 ms (cross-region)',
      ],
      metrics: {
        p95Ms: { v: 14, tone: 'good' },
        edgeHit: 91,
        dbLoad: 1230,
        staleWindowMs: 200,
      },
      scene: scene(
        {
          shoppers: shoppers({ sub: '100k req/s' }),
          edge: edge({ sub: 'NVS + tags' }),
          shield: shield(),
          app: app({ load: 0.25, sub: 'L1 · min_ver' }),
          valkey: valkey({ load: 0.22, sub: 'us-east · 16384' }),
          db: db({ load: 0.49, sub: 'Primary + repl' }),
          cdc: cdc({ sub: 'global 200 ms' }),
          regions: regions({ load: 0.24, tags: [tag('top-500 shadow warm', 'teal')] }),
          info: info('Layer 4b: Multi-Region Coherence', [
            '+ EU/AP regional L2s cut Global p95 → 14 ms',
            '+ 100 B DEL keys = 80× less WAN vs 8 KB JSON',
            '+ global async purge lands in ~200 ms',
            '+ shadow warming pre-loads top 500 SKUs',
          ]),
        },
        {
          s2e: lShopEdge(),
          e2s: lEdgeShield({ label: 'catalog' }),
          e2a: lEdgeApp({ label: 'no-store' }),
          s2a: lShieldApp({ label: '4k miss' }),
          a2v: lAppValkey({ heads: 'both', label: 'local 1 ms' }),
          a2d: lAppDb({ label: '1,230 q/s' }),
          d2c: lDbCdc(),
          c2v: lCdcValkey(),
          c2s: lCdcShield(),
          c2r: lCdcRegions(),
        },
        [
          {
            paths: [
              { path: ['s2e'], weight: 0.85, back: 'http' },
              { path: ['s2e', 'e2s'], weight: 0.06, back: 'http' },
              { path: ['s2e', 'e2s', 's2a', 'a2v'], weight: 0.05, back: 'http' },
              { path: ['s2e', 'e2a', 'a2d'], weight: 0.04, back: 'http' },
            ],
            pick: 'weights',
            kind: 'query',
            bounce: true,
            rate: 3.4,
          },
          { path: ['d2c'], kind: 'cdc', rate: 0.65 },
          { paths: [['c2v'], ['c2s'], ['c2r']], kind: 'inval', rate: 1.1 },
        ],
      ),
    },
    {
      short: 'Resilience',
      chapter: 'solution',
      title: 'Layer 5: Tight timeouts, circuit breakers, and load shedding',
      body: [
        'A power fault drops <code>us-east</code> Valkey 9 L2. Without <span class="term">defense in depth</span> (stacking timeouts, breakers, edge grace, and shedding), 30 s hangs freeze apps and fail-open reads crush Postgres DB.',
        'Guard / Breaker caps waits at 50 ms and trips Open in &lt;1 ms. DB adaptive concurrency shedding caps origin at 2,000 q/s (keeping <code>/checkout</code> healthy under 2,500 q/s).',
        'Edge CDN serves RFC 5861 <code>stale-if-error=600</code> (94% Edge hit rate; 600,000 ms grace). Warm EU · AP Caches absorb graded failover at 35 ms Global p95.',
      ],
      changes: [
        '+ Guard / Breaker (50 ms timeout, circuit breaker, DB shedding)',
        '~ Valkey 9 L2 regional outage bypassed in <1 ms',
        '~ Edge hit rate 91 → 94% (stale-if-error=600), Global p95 14 → 35 ms',
        '~ Origin DB load 1,230 → 2,000 q/s (capped), Max stale lag 200 → 600,000 ms',
      ],
      metrics: {
        p95Ms: { v: 35, tone: 'good' },
        edgeHit: { v: 94, tone: 'good' },
        dbLoad: { v: 2000, tone: 'good' },
        staleWindowMs: { v: 600000, tone: 'warn' },
      },
      scene: resilientScene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Five caching layers working as one global system',
      body: [
        `<ul class="takeaways">
          <li><b>Layer 1 (Edge CDN):</b> split TTLs via <code>CDN-Cache-Control</code>, strip ad queries with <code>No-Vary-Search</code>, shield misses, tag <code>Cache-Groups</code>, and set <code>private, no-store</code> on <code>/checkout</code>.</li>
          <li><b>Layer 2 (App L1 + RESP3):</b> serve hot reads in ~50 ns from W-TinyLFU / SIEVE L1s. Sync via <code>HELLO 3</code> + <code>CLIENT TRACKING ON BCAST PREFIX</code> and flush on reconnect.</li>
          <li><b>Layer 3 (Valkey 9 L2):</b> shard 16384 slots (<code>CLUSTER MIGRATESLOTS</code>) with <code>HEXPIRE</code>. Stop bots via Bloom filters; stop herds via XFetch, <code>DELEX</code>, and ±10% jitter.</li>
          <li><b>Layer 4 (Coherence &amp; Geo):</b> stream <code>wal_level = logical</code> CDC with <code>min_ver</code> floors, regional L2s, 100 B purges, and shadow warming.</li>
          <li><b>Layer 5 (Resilience):</b> pair 50 ms timeouts, circuit breakers, <code>stale-if-error</code>, and DB shedding so L2 outages keep checkout live.</li>
        </ul>`,
      ],
      callout: {
        kind: 'next',
        text: 'Next up: <b>Whole System: Production AI Assistant Caching Stack</b>. Apply multi-tier caching principles to LLM KV prefix trees, semantic vector caches, and tool-using AI agents.',
      },
      metrics: {
        p95Ms: { v: 35, tone: 'good' },
        edgeHit: { v: 94, tone: 'good' },
        dbLoad: { v: 2000, tone: 'good' },
        staleWindowMs: { v: 600000, tone: 'warn' },
      },
      scene: resilientScene,
    },
  ],
};
