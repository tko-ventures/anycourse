import { box, log, zone, panel, link, mark, scene } from '../../../engine/kit.js';

// The cast: Shoppers on the left, App service and Admin in column 2,
// Cache zone (Valkey L2 + key slots) on top-center in Steps 1–7, replaced by
// the 5-question gate in Steps 8–10, and Database zone (Postgres + shared_buffers) on the right.
const shoppers = (o = {}) => box(64, 204, 'Shoppers', { icon: 'users', tone: 'orange', sub: 'requests', w: 124, ...o });
const app = (o = {}) => box(256, 204, 'Product page', { icon: 'service', tone: 'blue', sub: 'app service', w: 160, ...o });
const admin = (o = {}) => box(256, 312, 'Admin', { icon: 'gear', tone: 'amber', sub: 'writes · edits', w: 160, ...o });

const cacheZone = (o = {}) => zone(468, 91, 214, 176, 'Cache', { tone: 'teal', sub: 'Valkey L2', ...o });
const cacheLog = (keys, cells = {}, o = {}) =>
  log(468, 65, 'cached keys', {
    slots: 4,
    to: keys.length,
    keys,
    labelAt: 'top',
    offsets: false,
    tone: 'teal',
    cells,
    ...o,
  });
const cache = (o = {}) => box(468, 136, 'Valkey L2', { icon: 'layers', tone: 'teal', sub: 'cache-aside', w: 192, ...o });

const gate = (o = {}) => box(468, 92, '5-question gate', { icon: 'filter', tone: 'amber', sub: 'all 5 YES → cache', w: 196, ...o });

const dbZone = (o = {}) => zone(692, 237, 204, 294, 'Database', { tone: 'violet', sub: 'Postgres · 64 GiB', ...o });
const pg = (o = {}) => box(692, 204, 'Postgres', { icon: 'db', tone: 'violet', sub: 'ACID · SQL', w: 184, ...o });
const sharedBuf = (o = {}) => box(692, 344, 'shared_buffers', { icon: 'layers', tone: 'violet', sub: '16 GiB + OS cache', w: 184, ...o });

const info = (title, lines, o = {}) => panel(294, 434, title, lines, { w: 520, ...o });

const req = link('shoppers', 'app', { label: 'GET' });
const toCache = (o = {}) => link('app', 'cache', { label: '+0.8 ms hop', fromSide: 't', toSide: 'l', labelAt: 0.56, ...o });
const toPg = (o = {}) => link('app', 'pg', { label: 'fallback SQL', fromSide: 'r', toSide: 'l', ...o });
const adminToApp = (o = {}) => link('admin', 'app', { label: '500 w/s', fromSide: 't', toSide: 'b', ...o });
const adminToPg = (o = {}) => link('admin', 'pg', { label: 'UPDATE', fromSide: 'r', toSide: 'l', toShift: 14, labelAt: 0.22, ...o });
const pgBuf = (o = {}) => link('pg', 'sharedBuf', { fromSide: 'b', toSide: 't', heads: 'both', label: 'RAM page', labelAt: 0.78, ...o });
const gatePolicy = (o = {}) => link('gate', 'app', { label: 'skip if NO', fromSide: 'l', toSide: 't', style: 'dashed', tone: 'amber', labelAt: 0.42, ...o });

const settledScene = scene(
  {
    shoppers: shoppers(),
    app: app({ label: 'Checkout / PK', sub: 'direct to DB' }),
    admin: admin({ sub: 'live stock writes' }),
    gate: gate({ sub: 'split vs skip' }),
    db: dbZone(),
    pg: pg({ sub: 'ACID + indexed PK', load: 0.14 }),
    sharedBuf: sharedBuf({ sub: '15 GiB hot in RAM' }),
    info: info('Course playbook: fix shape or skip cache', [
      '+ Skip cache: UUIDs, stock, write churn, 0.4 ms PK',
      '+ Fix shape:  strip params (No-Vary-Search), static vs stock',
      '+ Cache when: skewed, read-heavy, stale-OK, bounded, slow DB',
      '# Simplicity beats an extra hop and second failure mode',
    ]),
  },
  {
    req,
    toPg: toPg({ label: '0.4 ms direct + ACID' }),
    adminToPg: adminToPg({ label: 'UPDATE stock' }),
    pgBuf: pgBuf({ label: '15 GiB fit' }),
    gatePolicy: gatePolicy(),
  },
  [
    { path: ['req', 'toPg'], kind: 'query', bounce: true, back: 'ack', rate: 2.2 },
    { path: ['adminToPg'], kind: 'txn', bounce: true, back: 'ack', rate: 0.8 },
    { path: ['pgBuf'], kind: 'meta', rate: 0.9 },
  ],
);

export default {
  id: 'when-not-to-cache',
  title: 'When Not to Cache',
  summary: 'Why blind caching adds latency, breaks invariants, and burns RAM, and five tests to decide when to skip it.',
  minutes: 10,
  level: 'intermediate',
  metrics: [
    { key: 'hit', label: 'Hit rate', unit: '%', better: 'higher' },
    { key: 'addedHopMs', label: 'Extra hop', unit: 'ms', better: 'lower' },
    { key: 'oversells', label: 'Oversells', better: 'lower' },
    { key: 'opsLayers', label: 'Ops layers', better: 'lower' },
  ],
  legend: [
    ['query', 'read lookup'],
    ['ack', 'response / commit'],
    ['record', 'write / update'],
    ['inval', 'cache DEL'],
    ['txn', 'ACID transaction'],
    ['fail', 'stale / oversell / evict'],
    ['meta', 'buffer-pool hit'],
  ],
  goals: [
    { text: 'Why uniform one-time keys make a cache slower than a direct DB lookup', step: 2 },
    { text: 'Why caching mutable stock or balances breaks strict invariants via stale reads', step: 3 },
    { text: 'How heavy write churn invalidates counters before reads arrive', step: 5 },
    { text: 'Why high personalized key cardinality triggers constant evictions', step: 6 },
    { text: 'When warm shared_buffers already beat adding an L2 cache hop', step: 7 },
    { text: 'How to apply the five-question caching gate before adding a cache', step: 8 },
  ],
  quiz: [
    {
      q: 'An auth service checks Valkey before Postgres for one-time email verification tokens (UUIDs). Hit rate is 3%, each Valkey check takes 0.8 ms, and a direct Postgres PK lookup takes 1.2 ms. What happens to average latency?',
      options: [
        'Caching speeds up the 3% hits enough to cut average latency in half',
        'Every request pays 0.8 ms in Valkey and 97% still query Postgres',
        'Valkey caches the 97% misses as hits, keeping latency near 0.8 ms',
        'Valkey forwards misses internally so average latency matches 1.2 ms',
      ],
      answer: 1,
      why: 'With uniform one-time keys, 97% of lookups miss. Average latency becomes 0.8 + 0.97 × 1.2 = 1.964 ms, adding ~0.76 ms compared to querying Postgres directly at 1.2 ms.',
    },
    {
      q: 'Checkout caches <code>stock:A = 1</code> in Valkey with a 15 s TTL to protect Postgres during a flash sale. Two shoppers hit “Buy” 40 ms apart before invalidation finishes. What is the safest fix?',
      options: [
        'Shorten the Valkey TTL from 15 s to 1 s so stale windows shrink',
        'Switch Checkout to read-through so Valkey fetches stock on miss',
        'Remove stock from Valkey and use atomic SQL decrements in Postgres',
        'Use stale-while-revalidate on Checkout so reads never wait on DB',
      ],
      answer: 2,
      why: 'Inventory and wallet balances enforce strict invariants that even a 1 s TTL or read-through breaks for buyers 40 ms apart. An atomic update (<code>WHERE stock &gt;= 1</code>) or <code>SELECT ... FOR UPDATE</code> in a Postgres ACID transaction guarantees zero oversells.',
    },
    {
      q: 'A telemetry pipeline records 500 heartbeats/s per device while dashboards read each device’s status 100 times/s. Under cache-aside with delete-on-write, why does Valkey stay under 8% hit rate?',
      options: [
        'Writes invalidate keys faster than reads arrive, creating churn',
        'Valkey drops read connections whenever writes exceed 100/s on a shard',
        'Delete-on-write flushes the entire table keyspace on each heartbeat',
        'Postgres logical WAL blocks cache reads during active transactions',
      ],
      answer: 0,
      why: 'At a 5:1 write-to-read ratio, most entries are invalidated or overwritten before any dashboard reads them. You pay invalidation CPU and network hops on every write with negligible read reuse.',
    },
    {
      q: 'A 15 GiB working set sits in RAM on a 64 GiB Postgres instance where PK lookups (<code>WHERE id = $1</code>) return in 0.4 ms from warm <code>shared_buffers</code>. Should you add a Valkey cache in front?',
      options: [
        'Yes: every production database table needs an L2 cache in front',
        'Yes: Valkey halves latency because Postgres still reads from disk',
        'No: Postgres automatically mirrors shared_buffers over RESP3',
        'No: the working set fits in RAM, so Valkey adds hops and complexity',
      ],
      answer: 3,
      why: 'When the working set fits inside warm <code>shared_buffers</code> and the OS page cache and the query uses a cheap indexed lookup, a pooled 0.4 ms DB read beats adding a 0.8 ms Valkey hop and a second operational layer.',
    },
  ],
  steps: [
    {
      short: 'Default',
      chapter: 'setup',
      title: 'Mandate: cache-aside in front of every endpoint',
      body: [
        'On skewed product pages (A, B, C, D), Valkey cache-aside achieves a 94% hit rate and skips heavy 3-way SQL joins. Thrilled with that win, the platform team mandates Valkey in front of <b>every</b> endpoint by default.',
        'That blanket rule sweeps in session tokens, checkout stock, telemetry counters, personalized filters, and primary-key lookups. Each path now carries 2 operational layers (Valkey plus Postgres).',
      ],
      callout: { kind: 'tip', text: 'All traffic, hit-rate, and millisecond figures in this lesson are illustrative, contrasting skewed catalog reads against five anti-patterns.' },
      metrics: { hit: 94, addedHopMs: 0, oversells: 0, opsLayers: 2 },
      scene: scene(
        {
          shoppers: shoppers(),
          app: app(),
          admin: admin({ state: 'dim' }),
          cacheZone: cacheZone(),
          cacheLog: cacheLog(['A', 'B', 'C', 'D']),
          cache: cache({ sub: '94% catalog hit' }),
          db: dbZone(),
          pg: pg({ load: 0.12 }),
          sharedBuf: sharedBuf(),
          info: info('Blanket mandate: cache-aside everywhere', [
            '+ Catalog A–D: 94% hit skips heavy SQL joins',
            '! Rule: put Valkey in front of every endpoint',
            '# Next: watch five workloads where this backfires',
          ]),
        },
        { req, toCache: toCache({ label: '94% hit' }), toPg: toPg({ label: '6% miss' }), pgBuf: pgBuf() },
        [
          {
            paths: [
              { path: ['req', 'toCache'], weight: 0.94 },
              { path: ['req', 'toCache', '-toCache', 'toPg'], weight: 0.06 },
            ],
            pick: 'weights',
            kind: 'query',
            bounce: true,
            back: 'ack',
            rate: 2.6,
          },
          { path: ['pgBuf'], kind: 'meta', rate: 0.4 },
        ],
      ),
    },
    {
      short: 'Uniform',
      chapter: 'problem',
      title: 'Case 1: One-time UUID lookups make the cache slower',
      body: [
        'First under the rule: one-time session tokens and email verification UUIDs. Unlike skewed product traffic, these follow <span class="term">uniform access</span>: reads spread evenly across a vast keyspace with almost no repeats.',
        'Hit rate plunges from 94% to 3%. Every check pays a 0.8 ms Valkey hop, and 97% still query Postgres (0.97 × 1.2 = 1.164 ms). Total average latency reaches 1.964 ms instead of 1.2 ms direct.',
      ],
      callout: { kind: 'warn', text: 'A cache with a 3% hit rate is pure latency tax: every lookup pays the Valkey round-trip, and 97% still hit Postgres.' },
      changes: [
        '~ Product page shifts to Session API (one-time UUIDs)',
        '~ Cached keys show cold random tokens U1–U4',
        '~ Hit rate 94% → 3%, Extra hop 0 → 0.8 ms',
      ],
      metrics: { hit: { v: 3, tone: 'bad' }, addedHopMs: { v: 0.8, tone: 'bad' }, oversells: 0, opsLayers: 2 },
      scene: scene(
        {
          shoppers: shoppers({ sub: 'random UUIDs' }),
          app: app({ label: 'Session API', sub: '1-time token check' }),
          admin: admin({ state: 'dim' }),
          cacheZone: cacheZone({ tone: 'red' }),
          cacheLog: cacheLog(['U1', 'U2', 'U3', 'U4'], { '0-3': 'dim' }),
          cache: cache({ state: 'hot', tone: 'red', sub: '3% hit · wasted hop' }),
          db: dbZone(),
          pg: pg({ load: 0.65 }),
          sharedBuf: sharedBuf(),
          info: info('Case 1: Uniform access (UUID tokens)', [
            '! One-time keys rarely repeat (3% hit rate)',
            '! Every call pays +0.8 ms Valkey lookup hop',
            '! 97% miss → still hits Postgres (1.964 vs 1.2 ms)',
          ]),
        },
        { req, toCache: toCache({ tone: 'red', label: '+0.8 ms hop' }), toPg: toPg({ tone: 'red', label: '97% miss' }), pgBuf: pgBuf() },
        [
          {
            paths: [
              { path: ['req', 'toCache'], weight: 0.03 },
              { path: ['req', 'toCache', '-toCache', 'toPg'], weight: 0.97 },
            ],
            pick: 'weights',
            kind: 'query',
            bounce: true,
            back: 'ack',
            rate: 2.8,
          },
          { path: ['pgBuf'], kind: 'meta', rate: 1.0 },
        ],
      ),
    },
    {
      short: 'Stale stock',
      chapter: 'problem',
      title: 'Case 2: Caching stock or balances breaks strict invariants',
      body: [
        'Next, Checkout caches <code>stock:A = 1</code> and wallet balances with a 30 s TTL (hit rate 82%). Inventory and money enforce a <span class="term">strict invariant</span>: a rule like <code>stock &gt;= 0</code> that must never break.',
        'Buyer 1 decrements <code>stock:A</code> to 0 in Postgres. Before invalidation arrives, Valkey still returns stale <code>stock:A = 1</code> to concurrent buyers, causing 4 oversold orders.',
      ],
      callout: { kind: 'warn', text: 'Eventual consistency in a cache cannot enforce inventory limits or financial ledgers: a 10 ms stale read window is enough to double-spend or oversell.' },
      changes: [
        '~ App shifts to Checkout (cached stock:A = 1)',
        '~ Admin shifts to Buyer 1 committing stock = 0 directly to Postgres',
        '~ Hit rate 3% → 82%, Extra hop 0.8 → 0 ms',
        '~ Oversells 0 → 4',
      ],
      metrics: { hit: 82, addedHopMs: 0, oversells: { v: 4, tone: 'bad' }, opsLayers: 2 },
      scene: scene(
        {
          shoppers: shoppers({ sub: 'fast buyers' }),
          app: app({ label: 'Checkout', sub: 'reads cached stock' }),
          admin: admin({ label: 'Buyer 1', sub: 'commits stock = 0' }),
          cacheZone: cacheZone({ tone: 'red' }),
          cacheLog: cacheLog(['A', 'B', 'C', 'D'], { 0: 'hot' }, { marks: [mark(0, 'stock=1 stale', 'red', 'bottom')] }),
          cache: cache({ state: 'hot', tone: 'red', sub: 'serves stale stock=1' }),
          db: dbZone(),
          pg: pg({ sub: 'stock:A = 0 saved', load: 0.4 }),
          sharedBuf: sharedBuf(),
          info: info('Case 2: Stale reads violate invariants', [
            '  Postgres: stock:A = 0 (last unit sold)',
            '! Valkey:   stock:A = 1 (stale copy for TTL)',
            '! Concurrent buyers pass check → 4 oversold orders',
          ]),
        },
        { req, toCache: toCache({ tone: 'red', label: 'stale stock=1' }), toPg: toPg({ style: 'dashed', label: 'miss / write' }), adminToPg: adminToPg({ label: 'stock=0' }), pgBuf: pgBuf() },
        [
          { path: ['req', 'toCache'], kind: 'fail', bounce: true, back: 'fail', rate: 2.6 },
          { path: ['adminToPg'], kind: 'record', rate: 0.9 },
          { path: ['pgBuf'], kind: 'meta', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'ACID DB',
      chapter: 'solution',
      title: 'Live inventory and balances need database transactions',
      body: [
        'Remove <code>stock</code> and <code>wallet_balance</code> from Valkey completely. Checkout now runs an <span class="term">ACID transaction</span> (atomic, consistent, isolated, durable work) directly on Postgres.',
        'Row locks (<code>SELECT ... FOR UPDATE</code>) or <code>SERIALIZABLE</code> isolation prevent concurrent races. An atomic <code>UPDATE products SET stock = stock - 1 WHERE id = $1 AND stock &gt;= 1</code> serializes buyers on the row lock. Oversells drop to 0 with 1 authoritative layer.',
      ],
      changes: [
        '~ Cache bypassed and dimmed for inventory and balances',
        '~ Checkout executes atomic SQL transactions directly on Postgres',
        '− Buyer 1 write link removed as Checkout serializes writes',
        '~ Oversells 4 → 0, Ops layers 2 → 1, Hit rate cleared',
      ],
      metrics: { hit: null, addedHopMs: 0, oversells: { v: 0, tone: 'good' }, opsLayers: { v: 1, tone: 'good' } },
      scene: scene(
        {
          shoppers: shoppers({ sub: 'fast buyers' }),
          app: app({ label: 'Checkout', sub: 'atomic SQL update' }),
          admin: admin({ state: 'dim', sub: 'serialized on lock' }),
          cacheZone: cacheZone({ state: 'dim', sub: 'bypassed for stock' }),
          cacheLog: cacheLog(['A', 'B', 'C', 'D'], { '0-3': 'dim' }),
          cache: cache({ state: 'dim', sub: 'not used for ACID' }),
          db: dbZone(),
          pg: pg({ sub: 'WHERE stock >= 1', load: 0.32 }),
          sharedBuf: sharedBuf(),
          info: info('Fix for invariants: single ACID source of truth', [
            '+ Bypass Valkey for mutable stock and balances',
            '+ SELECT ... FOR UPDATE or atomic WHERE stock >= 1',
            '+ 1 authoritative layer → 0 oversells guaranteed',
          ]),
        },
        { req, toCache: toCache({ style: 'off', label: 'bypassed' }), toPg: toPg({ tone: 'green', label: 'ACID txn' }), pgBuf: pgBuf() },
        [
          { path: ['req', 'toPg'], kind: 'txn', bounce: true, back: 'ack', rate: 2.2 },
          { path: ['pgBuf'], kind: 'meta', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Write churn',
      chapter: 'problem',
      title: 'Case 3: Write-heavy counters invalidate faster than reads',
      body: [
        'Next under the blanket mandate: live click counters and device heartbeats. Writers emit 500 writes/s against 100 reads/s: a 5:1 ratio causing <span class="term">write churn</span> (invalidating keys before reuse).',
        'Every write updates Postgres and deletes the key in Valkey before a reader arrives. Hit rate collapses to 5%, Extra hop climbs back to 0.8 ms, and Valkey wastes CPU on constant invalidation.',
      ],
      callout: { kind: 'insight', text: 'Caching trades memory and invalidation work for read reuse. When writes outpace reads, you pay invalidation cost on every write for near-zero payoff.' },
      changes: [
        '+ Telemetry writers blast 500 w/s through Telemetry API',
        '~ Cache reactivated under blanket mandate, keys flushed by DEL storm',
        '~ Hit rate → 5%, Extra hop 0 → 0.8 ms, Ops layers 1 → 2',
      ],
      metrics: { hit: { v: 5, tone: 'bad' }, addedHopMs: { v: 0.8, tone: 'bad' }, oversells: 0, opsLayers: 2 },
      scene: scene(
        {
          shoppers: shoppers({ sub: '100 reads/s' }),
          app: app({ label: 'Telemetry API', sub: 'writes + reads' }),
          admin: admin({ label: 'Writers', sub: '500 writes/s (5×)' }),
          cacheZone: cacheZone({ tone: 'red' }),
          cacheLog: cacheLog(['C1', 'C2', 'C3', 'C4'], { '0-3': 'gone' }, { marks: [mark(0, 'DEL storm', 'red', 'bottom')] }),
          cache: cache({ state: 'hot', tone: 'red', sub: '5% hit · DEL churn' }),
          db: dbZone(),
          pg: pg({ load: 0.72, sub: '500 w/s + misses' }),
          sharedBuf: sharedBuf(),
          info: info('Case 3: Write churn (5 writes : 1 read)', [
            '! 500 writes/s vs 100 reads/s invalidates before reuse',
            '! Every read pays +0.8 ms Valkey check → 95% miss',
            '! Valkey burns CPU processing continuous DEL storm',
          ]),
        },
        { req, adminToApp: adminToApp(), toCache: toCache({ tone: 'red', label: 'DEL +0.8 ms' }), toPg: toPg({ tone: 'red', label: 'writes + 95% miss' }), pgBuf: pgBuf() },
        [
          { path: ['adminToApp', 'toPg'], kind: 'record', rate: 2.8 },
          { path: ['adminToApp', 'toCache'], kind: 'inval', rate: 2.8 },
          {
            paths: [
              { path: ['req', 'toCache'], weight: 0.05 },
              { path: ['req', 'toCache', '-toCache', 'toPg'], weight: 0.95 },
            ],
            pick: 'weights',
            kind: 'query',
            bounce: true,
            back: 'ack',
            rate: 1.4,
          },
          { path: ['pgBuf'], kind: 'meta', rate: 1.1 },
        ],
      ),
    },
    {
      short: 'Key bloat',
      chapter: 'problem',
      title: 'Case 4: Personalized queries explode key cardinality',
      body: [
        'Case 4 hits personalized search and sorted feeds keyed by <code>user_id + price_min + sort + cursor + tz</code>. Every combination mints a unique key, causing unbounded <span class="term">key cardinality</span> (total distinct keys a workload generates).',
        'Millions of unique combinations exceed cache RAM and evict entries within seconds. Hit rate stays at 6% while every shopper still pays the 0.8 ms Valkey hop before hitting Postgres.',
      ],
      changes: [
        '~ App shifts to Filter API (personalized query strings)',
        '− Writers 500 w/s telemetry link stopped',
        '~ Cached keys churn through single-use filter hashes with constant evictions',
        '~ Hit rate 5% → 6%',
      ],
      metrics: { hit: { v: 6, tone: 'bad' }, addedHopMs: { v: 0.8, tone: 'bad' }, oversells: 0, opsLayers: 2 },
      scene: scene(
        {
          shoppers: shoppers({ sub: 'filter users' }),
          app: app({ label: 'Filter API', sub: 'user + sort + page' }),
          admin: admin({ state: 'dim' }),
          cacheZone: cacheZone({ tone: 'red' }),
          cacheLog: cacheLog(['F1', 'F2', 'F3', 'F4'], { '0-3': 'gone' }, { marks: [mark(0, 'evict thrash', 'red', 'bottom')] }),
          cache: cache({ state: 'hot', tone: 'red', sub: '6% hit · evict thrash' }),
          db: dbZone(),
          pg: pg({ load: 0.68, sub: '94% filter queries' }),
          sharedBuf: sharedBuf(),
          info: info('Case 4: Unbounded key cardinality', [
            '! Key = user + price_min + sort + cursor + timestamp',
            '! Unique keys exceed RAM → immediate evictions',
            '! 6% hit rate + 0.8 ms wasted hop on 94% misses',
          ]),
        },
        { req, toCache: toCache({ tone: 'red', label: '+0.8 ms hop' }), toPg: toPg({ tone: 'red', label: '94% miss' }), pgBuf: pgBuf() },
        [
          {
            paths: [
              { path: ['req', 'toCache'], weight: 0.06 },
              { path: ['req', 'toCache', '-toCache', 'toPg'], weight: 0.94 },
            ],
            pick: 'weights',
            kind: 'query',
            bounce: true,
            back: 'ack',
            rate: 2.8,
          },
          { path: ['pgBuf'], kind: 'meta', rate: 1.0 },
        ],
      ),
    },
    {
      short: 'Warm RAM',
      chapter: 'insight',
      title: 'Case 5: A warm buffer pool already answers in 0.4 ms',
      body: [
        'Case 5 covers simple primary-key lookups: <code>SELECT name, slug FROM products WHERE id = $1</code>. Here a 15 GiB working set fits inside Postgres’s <code>shared_buffers</code> (16 GiB, 25% of 64 GiB RAM) and OS page cache.',
        'Over a pooled connection, an indexed PK lookup has negligible CPU cost and returns from RAM in 0.4 ms. Bypassing Valkey avoids a 0.8 ms network hop and drops operational layers from 2 to 1.',
      ],
      callout: { kind: 'insight', text: 'Buffer pools cannot skip heavy 3-way joins, which burn CPU. For cheap indexed PK lookups whose working set fits in RAM, Postgres already acts as an in-memory store.' },
      changes: [
        '~ App shifts to Catalog PK API (indexed WHERE id = $1)',
        '~ Cache bypassed (0.8 ms network hop slower than 0.4 ms direct DB)',
        '~ shared_buffers highlights 15 GiB working set in 64 GiB RAM',
        '~ Extra hop 0.8 → 0 ms, Ops layers 2 → 1, Hit rate cleared',
      ],
      metrics: { hit: null, addedHopMs: 0, oversells: 0, opsLayers: { v: 1, tone: 'good' } },
      scene: scene(
        {
          shoppers: shoppers(),
          app: app({ label: 'Catalog PK API', sub: 'WHERE id = $1' }),
          admin: admin({ state: 'dim' }),
          cacheZone: cacheZone({ state: 'dim', sub: 'slower than DB' }),
          cacheLog: cacheLog(['A', 'B', 'C', 'D'], { '0-3': 'dim' }),
          cache: cache({ state: 'dim', sub: 'unneeded extra hop' }),
          db: dbZone(),
          pg: pg({ sub: '0.4 ms indexed PK', load: 0.12 }),
          sharedBuf: sharedBuf({ sub: '15 GiB in 64 GiB RAM' }),
          info: info('Case 5: Warm shared_buffers already wins', [
            '+ Working set (15 GiB) fits in 64 GiB Postgres RAM',
            '+ Pooled indexed PK query runs in ~0.4 ms directly',
            '! Adding Valkey adds +0.8 ms hop and 2nd failure mode',
          ]),
        },
        { req, toCache: toCache({ style: 'off', label: '0.8 ms slower' }), toPg: toPg({ tone: 'green', label: '0.4 ms direct' }), pgBuf: pgBuf({ label: '15 GiB fit' }) },
        [
          { path: ['req', 'toPg'], kind: 'query', bounce: true, back: 'ack', rate: 2.6 },
          { path: ['pgBuf'], kind: 'meta', rate: 1.2 },
        ],
      ),
    },
    {
      short: '5-rule gate',
      chapter: 'solution',
      title: 'The 5-question caching gate',
      body: [
        'Replace “cache every endpoint by default” with an explicit <span class="term">caching gate</span>: five checks every endpoint must pass before caching. An endpoint earns a cache only when access is skewed, reads exceed writes, and staleness is tolerable. Key cardinality must stay bounded, and origin CPU or disk work must be slow.',
        'If any check answers no, route straight to Postgres. You eliminate wasted hops (0 ms added), keep invariants intact (0 oversells), and run 1 operational layer.',
      ],
      changes: [
        '− Cache, Valkey L2, and cached keys removed from uncacheable paths',
        '+ 5-question gate installed ahead of cache adoption',
        '~ Info panel lists all five gate checks',
      ],
      metrics: { hit: null, addedHopMs: { v: 0, tone: 'good' }, oversells: 0, opsLayers: 1 },
      scene: scene(
        {
          shoppers: shoppers(),
          app: app({ label: 'App service', sub: 'checks 5 rules' }),
          admin: admin({ state: 'dim' }),
          gate: gate(),
          db: dbZone(),
          pg: pg({ sub: 'direct on any NO', load: 0.16 }),
          sharedBuf: sharedBuf({ sub: '15 GiB hot in RAM' }),
          info: info('5-question caching gate (all 5 YES → cache)', [
            '1. Skewed access?        (NO → uniform UUIDs)',
            '2. Reads >> writes?      (NO → 5:1 telemetry churn)',
            '3. Staleness tolerable?  (NO → stock & balances)',
            '4. Bounded cardinality?  (NO → raw per-user filters)',
            '5. Origin actually slow? (NO → 0.4 ms shared_buffers)',
          ], { y: 428 }),
        },
        { req, toPg: toPg({ tone: 'green', label: 'direct when any NO' }), pgBuf: pgBuf({ label: 'RAM page' }), gatePolicy: gatePolicy() },
        [
          { path: ['req', 'toPg'], kind: 'query', bounce: true, back: 'ack', rate: 2.4 },
          { path: ['pgBuf'], kind: 'meta', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Fix or skip',
      chapter: 'technique',
      title: 'Fix the workload shape, or skip caching altogether',
      body: [
        'Failing one gate check does not always ban caching forever: sometimes you reshape the workload instead. Strip tracking params with <code>No-Vary-Search</code> or quantize filter buckets to tame cardinality, and split static product specs (cacheable) from live <code>stock</code> (ACID Postgres).',
        'Where the shape stays uniform, write-heavy, strictly transactional, or already 0.4 ms in <code>shared_buffers</code>, skip the cache layer proudly. Every skipped cache removes an invalidation bug and an outage domain.',
      ],
      changes: [
        '~ App routes Checkout / PK directly to Postgres',
        '~ Admin actively updates live stock directly on Postgres',
        '~ Gate and info panel show split-vs-skip playbook',
      ],
      metrics: { hit: null, addedHopMs: 0, oversells: 0, opsLayers: 1 },
      scene: settledScene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'When not to cache, and the whole caching mindset',
      body: [
        '<ul class="takeaways"><li><b>Skip uniform one-time keys:</b> at 3% hit rate, checking a cache adds a 0.8 ms hop while 97% of lookups still hit the DB.</li><li><b>Never cache strict invariants:</b> inventory and balances belong in ACID transactions (<code>SELECT ... FOR UPDATE</code> or <code>WHERE stock &gt;= 1</code>), not TTL caches.</li><li><b>Avoid write-heavy churn:</b> when writes outpace reads 5:1, invalidation burns CPU before anyone reads the entry.</li><li><b>Guard key cardinality:</b> normalize parameters or skip caching unique per-user queries that thrash evictions.</li><li><b>Respect warm <code>shared_buffers</code>:</b> a 0.4 ms indexed RAM lookup inside Postgres beats an added L2 network hop and second failure mode.</li></ul>',
      ],
      callout: {
        kind: 'insight',
        text: '<b>Course complete (9 modules, 30 lessons):</b> Across L1 maps, Valkey/Redis/Memcached clusters, HTTP CDNs, CDC streams, and GPU KV pools, caching is never free. It trades memory and bounded staleness against slow origin work. Measure first, pass all five gate checks, and keep uncacheable paths simple.',
      },
      metrics: { hit: null, addedHopMs: 0, oversells: 0, opsLayers: 1 },
      scene: settledScene,
    },
  ],
};
