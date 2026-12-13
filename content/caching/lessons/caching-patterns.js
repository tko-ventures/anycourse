import { box, log, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// The cast: shoppers, Product page, Checkout, Admin, the Cache (with entries),
// an optional Write queue / Replica queue for write-behind, and Database.
const shoppers = (o = {}) => box(64, 220, 'Shoppers', { icon: 'users', tone: 'orange', sub: 'browsers', ...o });
const product = (o = {}) => box(240, 175, 'Product page', { icon: 'service', tone: 'blue', sub: 'reads', ...o });
const checkout = (o = {}) => box(240, 265, 'Checkout', { icon: 'service', tone: 'blue', sub: 'stock updates', ...o });
const admin = (o = {}) => box(240, 355, 'Admin', { icon: 'gear', tone: 'amber', sub: 'price editor', ...o });
const cache = (o = {}) => zone(495, 82, 260, 112, 'Cache', { tone: 'teal', sub: 'in memory', ...o });
const entries = (keys, o = {}) => log(526, 96, 'entries', { slots: 5, to: keys.length, keys: keys.split(''), offsets: false, tone: 'teal', ...o });
const queue = (o = {}) => box(525, 210, 'Write queue', { icon: 'stream', tone: 'pink', sub: 'dirty buffer', ...o });
const replica = (o = {}) => box(525, 310, 'Replica queue', { icon: 'layers', tone: 'teal', sub: 'standby node', ...o });
const db = (o = {}) => box(730, 225, 'Database', { icon: 'db', tone: 'violet', sub: 'products', ...o });
const info = (title, lines, o = {}) => panel(550, 435, title, lines, { w: 320, ...o });

// Links: shoppers into services, services into Cache / Database, Cache into Queue / Replica / Database.
const rProd = link('shoppers', 'product', { fromSide: 'r', fromShift: -12, toSide: 'l', label: 'GET' });
const rCheck = link('shoppers', 'checkout', { fromSide: 'r', fromShift: 12, toSide: 'l', label: 'buy' });

const pCache = (o = {}) => link('product', 'cache', { fromSide: 'r', toSide: 'l', toShift: 14, label: 'look up', ...o });
const chCache = (o = {}) => link('checkout', 'cache', { fromSide: 'r', fromShift: -10, toSide: 'b', toShift: -105, label: 'DEL', labelAt: 0.20, ...o });
const aCache = (o = {}) => link('admin', 'cache', { fromSide: 'r', fromShift: -10, toSide: 'b', toShift: -75, label: 'DEL', labelAt: 0.76, ...o });

const pDb = (o = {}) => link('product', 'db', { fromSide: 'r', fromShift: 12, toSide: 'l', toShift: -12, label: 'on a miss', labelAt: 0.65, ...o });
const chDb = (o = {}) => link('checkout', 'db', { fromSide: 'r', fromShift: 10, toSide: 'l', toShift: 10, label: 'write DB', labelAt: 0.55, ...o });
const aDb = (o = {}) => link('admin', 'db', { fromSide: 'r', fromShift: 8, toSide: 'b', toShift: 14, label: 'write DB', labelAt: 0.45, ...o });

const cDb = (o = {}) => link('cache', 'db', { fromSide: 'r', toSide: 't', label: 'miss load', labelAt: 0.35, ...o });
const cQueue = (o = {}) => link('cache', 'queue', { fromSide: 'b', fromShift: 30, toSide: 't', label: 'dirty', ...o });
const qDb = (o = {}) => link('queue', 'db', { fromSide: 'r', toSide: 'l', toShift: -15, label: 'batch', ...o });
const qRepl = (o = {}) => link('queue', 'replica', { fromSide: 'b', toSide: 't', label: 'replicate', ...o });
const rDb = (o = {}) => link('replica', 'db', { fromSide: 'r', toSide: 'b', style: 'dashed', label: 'failover', labelAt: 0.35, ...o });

const callers = ({ p = {}, ch = {}, a = {}, s = {} } = {}) => ({
  shoppers: shoppers(s),
  product: product(p),
  checkout: checkout(ch),
  admin: admin(a),
});

const cacheHitMiss = (missWeight = 0.05, rate = 2.4) => ({
  paths: [
    { path: ['rProd', 'pCache'], weight: 1 - missWeight },
    { path: ['rProd', 'pCache', 'cDb'], weight: missWeight },
  ],
  pick: 'weights',
  kind: 'query',
  bounce: true,
  back: 'ack',
  rate,
});

export default {
  id: 'caching-patterns',
  title: 'Read-Through, Write-Behind & Refresh-Ahead',
  summary: 'Move reads and writes behind the cache: read-through, write-through, write-behind batching, and refresh-ahead.',
  minutes: 10,
  level: 'beginner',
  metrics: [
    { key: 'writeLat', label: 'Write latency', unit: 'ms', better: 'lower' },
    { key: 'dbWrites', label: 'DB writes', unit: 'q/s', better: 'lower' },
    { key: 'dataLoss', label: 'Write loss risk', better: 'lower' },
    { key: 'staleReads', label: 'Stale risk', better: 'lower' },
    { key: 'dbReads', label: 'DB reads', unit: 'q/s', better: 'lower' },
  ],
  legend: [
    ['query', 'read request'],
    ['ack', 'response'],
    ['record', 'write / update'],
    ['inval', 'invalidation'],
    ['batch', 'coalesced batch'],
    ['repl', 'replicated / reload'],
    ['fail', 'lost write'],
  ],
  goals: [
    { text: 'Why duplicated cache-aside logic and flash-sale write spikes overload the database', step: 2 },
    { text: 'Read-through: how the cache loads misses without duplicated app code', step: 3 },
    { text: 'Write-through: keeping cache and database aligned synchronously on every write', step: 4 },
    { text: 'Write-behind: cutting write latency and database writes with coalesced batches', step: 5 },
    { text: 'Protecting dirty write-behind buffers with a replicated or persisted queue', step: 7 },
    { text: 'Refresh-ahead: reloading hot keys before expiry, and when it wastes reads', step: 8 },
  ],
  quiz: [
    {
      q: 'The team switches Product page, Checkout, and Admin from cache-aside to read-through, while keeping direct database writes. What improves right away?',
      options: [
        'Write latency drops to 1 ms because updates batch inside the cache',
        'Services drop their duplicated database-loading code on cache misses',
        'The cache automatically catches up on every price edit made by Admin',
        'Write spikes stop hitting the database during flash-sale checkouts',
      ],
      answer: 1,
      why: 'Read-through moves only the miss-loading path into the cache layer. Writes still go straight from services to the database until you also adopt write-through or write-behind.',
    },
    {
      q: 'During a sale, Checkout writes 400 stock updates a second across 40 hot SKUs using write-behind with a 1 s flush interval. Why do database writes drop to 40 a second?',
      options: [
        'Write-behind drops duplicate writes to the same SKU and keeps only the first',
        'The cache waits until reads arrive before writing any changed SKU to disk',
        'Coalescing merges repeated updates per SKU in each 1 s batch into one write',
        'Write-behind routes 90% of stock updates to read replicas instead of primary',
      ],
      answer: 2,
      why: 'Write coalescing combines repeated updates to the same key within each flush window, keeping the newest state so the database sees one update per active SKU instead of ten.',
    },
    {
      q: 'A write-behind cache returns <code>ack</code> in 1 ms using only local RAM and no replica. What happens if the cache node loses power 0.8 s after the last flush?',
      options: [
        'Acknowledged writes still in the dirty buffer are permanently lost',
        'The database automatically replays the missing writes from its WAL',
        'Checkout pauses and retries every acknowledged order transparently',
        'Nothing is lost because write-behind flushes synchronously before ack',
      ],
      answer: 0,
      why: 'Before the batch flushes, the cache node holds the only copy of those acknowledged writes, so neither the database WAL nor Checkout can replay them. A replicated dirty queue or durable logging is required to survive failure.',
    },
    {
      q: 'Refresh-ahead reloads any 60 s key accessed in its final 12 s. After a sale ends, 1,800 cooling items over 60 s each get one stray view near expiry. What happens?',
      options: [
        'Hot items stall for 25 ms because background refreshes block readers',
        'The cache stops refreshing keys until traffic returns to sale levels',
        'All 1,800 items stay pinned in memory forever without ever expiring',
        'Readers still get 1 ms hits, and the cache wastes 30 DB reads/s',
      ],
      answer: 3,
      why: 'Refresh-ahead predicts that a key read near expiry will be read again soon. Because each cooling key triggers one 60 s reload (1,800 ÷ 60 = 30/s) and then goes idle, those database reads are wasted.',
    },
  ],
  steps: [
    {
      short: 'Cache-aside',
      chapter: 'setup',
      title: 'Three callers, each talking to both stores',
      body: [
        'Three services share the shop: Product page (600 reads/s, 95% hit rate), Checkout (40 writes/s), and Admin (price edits).',
        'All three copy the same cache-aside code: read Cache first, load misses from Database, write changes straight to Database, and send <code>DEL</code>.',
        'All numbers here are illustrative. Normal writes take 25 ms, and Database serves 40 writes and 33 reads/s (30 misses plus ~3 TTL reloads). Copies stay fresh apart from rare races.',
      ],
      callout: { kind: 'tip', text: 'Cache-aside keeps the cache passive, which forces every service to copy the same miss-loading, TTL, and invalidation code.' },
      metrics: { writeLat: 25, dbWrites: 40, dataLoss: 'none', staleReads: 'race risk', dbReads: 33 },
      scene: scene(
        {
          ...callers(),
          cache: cache(),
          entries: entries('ABCDE'),
          db: db({ load: 0.18 }),
          info: info('Cache-aside in 3 callers', [
            '  Product page → Cache + DB read',
            '  Checkout     → Cache + DB write',
            '  Admin        → Cache + DB write',
            '# loader & DEL copied 3 times',
          ]),
        },
        { rProd, rCheck, pCache: pCache(), chCache: chCache(), aCache: aCache(), pDb: pDb(), chDb: chDb(), aDb: aDb() },
        [
          { paths: [{ path: ['rProd', 'pCache'], weight: 0.95 }, { path: ['rProd', 'pCache', '-pCache', 'pDb'], weight: 0.05 }], pick: 'weights', kind: 'query', bounce: true, back: 'ack', rate: 2.4 },
          { path: ['rCheck', 'chDb'], kind: 'record', bounce: true, back: 'ack', rate: 0.8 },
          { path: ['chCache'], kind: 'inval', rate: 0.6 },
          { path: ['aDb'], kind: 'record', rate: 0.4 },
          { path: ['aCache'], kind: 'inval', rate: 0.4 },
        ],
      ),
    },
    {
      short: 'Write spike',
      chapter: 'problem',
      title: 'Duplicated loaders and a flash-sale write spike',
      body: [
        'A flash sale hits. Checkout and Admin push 400 stock and price updates a second across 40 hot products directly to Database.',
        'Database can handle about 300 writes a second here. Extra writes queue behind locks, so write latency jumps from 25 to 180 ms.',
        'Meanwhile, three separate codebases duplicate cache loading and invalidation. If one service omits a <code>DEL</code> or two writers cross, stale prices stick around in Cache.',
      ],
      changes: ['~ Sale spike: 40 → 400 writes/s to Database', '~ Database overloaded (> 300 q/s ceiling)', '~ Write latency 25 → 180 ms', '~ Stale risk: race risk → high risk'],
      metrics: { writeLat: { v: 180, tone: 'bad' }, dbWrites: { v: 400, tone: 'bad' }, dataLoss: 'none', staleReads: { v: 'high risk', tone: 'bad' }, dbReads: 33 },
      scene: scene(
        {
          ...callers({ ch: { tags: [tag('waiting 180 ms', 'red')] } }),
          cache: cache(),
          entries: entries('ABCDE', { cells: { 0: 'hot' } }),
          db: db({ load: 1, state: 'hot', tags: [tag('write queue', 'red')] }),
          info: info('Under flash-sale write load', [
            '! 400 sync writes/s > 300/s limit',
            '! write latency spikes to 180 ms',
            '! 3 callers duplicate cache code',
            '# one missed DEL leaves stale data',
          ]),
        },
        { rProd, rCheck, pCache: pCache(), chCache: chCache(), aCache: aCache(), pDb: pDb(), chDb: chDb({ tone: 'red' }), aDb: aDb({ tone: 'red' }) },
        [
          { paths: [{ path: ['rProd', 'pCache'], weight: 0.95 }, { path: ['rProd', 'pCache', '-pCache', 'pDb'], weight: 0.05 }], pick: 'weights', kind: 'query', bounce: true, back: 'ack', rate: 2 },
          { path: ['rCheck', 'chDb'], kind: 'record', bounce: true, back: 'ack', rate: 3 },
          { path: ['chCache'], kind: 'inval', rate: 1.5 },
          { path: ['aDb'], kind: 'record', rate: 1 },
          { path: ['aCache'], kind: 'inval', rate: 1 },
        ],
      ),
    },
    {
      short: 'Read-through',
      chapter: 'solution',
      title: 'Read-through: let the cache load misses',
      body: [
        'Stop making every service fetch misses itself. With <span class="term">read-through</span>, a cache library or proxy owns the database loader.',
        'Read callers simply send <code>GET</code> to Cache. On a hit, Cache replies at once; on a miss, Cache reads Database, stores the key, and returns it.',
        'Duplicated miss-loading disappears from all callers. Writes still bypass Cache with separate <code>DEL</code> calls, so DB writes stay at 400 q/s, write latency stays 180 ms, and stale risk stays high.',
      ],
      callout: { kind: 'insight', text: 'Standalone stores like Valkey, Redis, and Memcached do not run SQL queries on their own. Read-through sits in a cache library (such as Caffeine) or a proxy.' },
      changes: ['− Direct miss link from Product page to Database', '+ Cache loads misses from Database directly'],
      metrics: { writeLat: { v: 180, tone: 'bad' }, dbWrites: { v: 400, tone: 'bad' }, dataLoss: 'none', staleReads: { v: 'high risk', tone: 'bad' }, dbReads: 33 },
      scene: scene(
        {
          ...callers(),
          cache: cache({ sub: 'read-through loader' }),
          entries: entries('ABCDE'),
          db: db({ load: 1, state: 'hot', tags: [tag('write queue', 'red')] }),
          info: info('Read-through read path', [
            '+ GET product:A → Cache only',
            '+ on miss, Cache loads from DB',
            '# zero miss-loader code in callers',
            '! writes still go straight to DB',
          ]),
        },
        { rProd, rCheck, pCache: pCache(), chCache: chCache(), aCache: aCache(), cDb: cDb(), chDb: chDb({ tone: 'red' }), aDb: aDb({ tone: 'red' }) },
        [
          cacheHitMiss(0.08, 2.2),
          { path: ['rCheck', 'chDb'], kind: 'record', bounce: true, back: 'ack', rate: 3 },
          { path: ['chCache'], kind: 'inval', rate: 1.5 },
          { path: ['aDb'], kind: 'record', rate: 1 },
          { path: ['aCache'], kind: 'inval', rate: 1 },
        ],
      ),
    },
    {
      short: 'Write-through',
      chapter: 'technique',
      title: 'Write-through: route writes through the cache too',
      body: [
        'Next, put writes behind the same boundary with <b>write-through</b>. Callers send updates to Cache, which synchronously writes Database and updates its own copy before replying <code>ack</code>.',
        'Every database read and write now goes through one layer. Because Cache updates its entry inline on every write, no service can forget a <code>DEL</code>, dropping stale risk to none.',
        'Even so, Database still runs all 400 writes synchronously one by one, so write latency stays stuck at 180 ms.',
      ],
      changes: ['− Direct write links from Checkout and Admin to Database', '+ Checkout and Admin write synchronously through Cache', '~ Stale risk high risk → none'],
      metrics: { writeLat: { v: 180, tone: 'bad' }, dbWrites: { v: 400, tone: 'bad' }, dataLoss: 'none', staleReads: { v: 'none', tone: 'good' }, dbReads: 33 },
      scene: scene(
        {
          ...callers(),
          cache: cache({ sub: 'read + write through' }),
          entries: entries('ABCDE', { cells: { 0: 'hot', 1: 'hot' } }),
          db: db({ load: 1, state: 'hot', tags: [tag('400 sync/s', 'red')] }),
          info: info('Write-through write path', [
            '+ callers only talk to Cache',
            '+ Cache updates self + DB together',
            '+ Stale risk eliminated',
            '! every write still waits on DB',
          ]),
        },
        {
          rProd,
          rCheck,
          pCache: pCache(),
          chCache: chCache({ label: 'write' }),
          aCache: aCache({ label: 'write' }),
          cDb: cDb({ label: 'sync read/write', tone: 'red' }),
        },
        [
          cacheHitMiss(0.05, 1.8),
          { path: ['rCheck', 'chCache', 'cDb'], kind: 'record', bounce: true, back: 'ack', rate: 2.6 },
          { path: ['aCache', 'cDb'], kind: 'record', bounce: true, back: 'ack', rate: 1.2 },
        ],
      ),
    },
    {
      short: 'Write-behind',
      chapter: 'solution',
      title: 'Write-behind: buffer writes and flush in batches',
      body: [
        'With <span class="term">write-behind</span> (write-back), Cache replies <code>ack</code> in 1 ms after updating memory and flushes writes to Database asynchronously. Cache queues each modified key as <span class="term">dirty</span> (changed in memory, not yet saved to Database).',
        'Every 1 s, a background flusher performs <span class="term">write coalescing</span>: merging repeated edits to each key in that window into one batched database write.',
        '400 writes a second across 40 hot SKUs collapse into 40 database writes a second (10× fewer). Write latency drops from 180 to 1 ms, though 1 s of unflushed writes sits only in RAM.',
      ],
      callout: { kind: 'tip', text: 'Reads through Cache see the newest value right away. Only a process querying Database directly sees up to 1 s of flush lag.' },
      changes: ['+ Write queue buffering dirty entries', '+ Coalesced batch flush every 1 s', '~ Write latency 180 → 1 ms', '~ DB writes 400 → 40 q/s', '~ Write loss risk none → 1 s window'],
      metrics: { writeLat: 1, dbWrites: 40, dataLoss: { v: '1 s window', tone: 'warn' }, staleReads: { v: 'none (cache)', tone: 'good' }, dbReads: 33 },
      scene: scene(
        {
          ...callers(),
          cache: cache({ sub: 'write-behind cache' }),
          entries: entries('ABCDE', { cells: { 0: 'hot', 1: 'hot' } }),
          queue: queue({ tags: [tag('1 s batch', 'pink')] }),
          db: db({ load: 0.2 }),
          info: info('Write coalescing (1 s window)', [
            '+ 400 app writes/s across 40 SKUs',
            '+ coalesced → 40 DB writes/s (10×)',
            '+ ack returned in 1 ms from RAM',
            '! unflushed buffer sits in memory',
          ]),
        },
        {
          rProd,
          rCheck,
          pCache: pCache(),
          chCache: chCache({ label: 'write' }),
          aCache: aCache({ label: 'write' }),
          cDb: cDb(),
          cQueue: cQueue(),
          qDb: qDb(),
        },
        [
          cacheHitMiss(0.05, 1.8),
          { path: ['rCheck', 'chCache'], kind: 'record', bounce: true, back: 'ack', rate: 2.6 },
          { path: ['aCache'], kind: 'record', bounce: true, back: 'ack', rate: 1.2 },
          { path: ['cQueue'], kind: 'record', rate: 2.2 },
          { path: ['qDb'], kind: 'batch', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Crash loss',
      chapter: 'problem',
      title: 'If the cache crashes, unflushed writes vanish',
      body: [
        'Replying <code>ack</code> in 1 ms carries a catch. Until the batch flushes, Cache and its in-memory Write queue hold the only copy of recent updates.',
        'Suppose the cache node loses power 0.8 s after the last flush. All 320 acknowledged stock updates in the buffer (400 × 0.8 = 320) vanish before reaching Database.',
        'Checkout already told 320 shoppers their orders succeeded, leaving inventory counts permanently wrong in Database.',
      ],
      changes: ['~ Cache and Write queue down before flush', '+ 320 acknowledged dirty writes lost', '~ DB writes 40 → 0 q/s', '~ Write loss risk 1 s window → 320 lost', '~ Stale risk none (cache) → DB stale'],
      metrics: { writeLat: null, dbWrites: { v: 0, tone: 'warn' }, dataLoss: { v: '320 lost', tone: 'bad' }, staleReads: { v: 'DB stale', tone: 'bad' }, dbReads: 33 },
      scene: scene(
        {
          ...callers({ ch: { tags: [tag('acked, now lost', 'red')] } }),
          cache: cache({ state: 'down', sub: 'node crashed' }),
          entries: entries('ABCDE', { state: 'down', cells: { 0: 'gone', 1: 'gone' } }),
          queue: queue({ state: 'down', tone: 'red', tags: [tag('320 lost', 'red')] }),
          db: db({ load: 0.05 }),
          info: info('Crash 0.8 s after last flush', [
            '! 400 writes/s × 0.8 s = 320 lost',
            '! ack already returned to Checkout',
            '! DB never received the batch',
            '# RAM-only queue is a single point',
          ]),
        },
        {
          rProd,
          rCheck,
          pCache: pCache({ label: '', style: 'fail' }),
          chCache: chCache({ label: '', style: 'fail' }),
          aCache: aCache({ label: '', style: 'fail' }),
          cQueue: cQueue({ label: '', style: 'fail' }),
          qDb: qDb({ label: '', style: 'fail' }),
        },
        [
          { path: ['rCheck', 'chCache'], kind: 'fail', rate: 1.8 },
          { path: ['cQueue', 'qDb'], kind: 'fail', rate: 1.6 },
        ],
      ),
    },
    {
      short: 'Durable queue',
      chapter: 'solution',
      title: 'Replicate or persist the dirty queue first',
      body: [
        'To keep write-behind safe, copy dirty writes to a durable Replica queue before returning <code>ack</code>. Cross-node replication adds 1 ms (write latency 2 ms) and removes single-node loss.',
        'If you rely on local disk persistence instead, check the defaults. Valkey and Redis turn off their <span class="term">AOF</span> (append-only file) disk log by default (<code>appendonly no</code>). Even with AOF on, <code>appendfsync</code> defaults to <code>everysec</code>, leaving up to 1 s exposed.',
        'With a replicated queue, even if the primary cache crashes, the standby flushes every coalesced batch.',
      ],
      changes: ['~ Cache and Write queue recovered', '+ Replica queue mirroring dirty writes before ack', '~ Write latency — → 2 ms', '~ DB writes 0 → 40 q/s', '~ Write loss risk 320 lost → protected', '~ Stale risk DB stale → none (cache)'],
      metrics: { writeLat: { v: 2, tone: 'good' }, dbWrites: { v: 40, tone: 'good' }, dataLoss: { v: 'protected', tone: 'good' }, staleReads: { v: 'none (cache)', tone: 'good' }, dbReads: 33 },
      scene: scene(
        {
          ...callers(),
          cache: cache({ sub: 'write-behind cache' }),
          entries: entries('ABCDE', { cells: { 0: 'hot', 1: 'hot' } }),
          queue: queue({ sub: 'replicated buffer' }),
          replica: replica({ sub: 'standby · synced' }),
          db: db({ load: 0.2 }),
          info: info('Durable write-behind options', [
            '+ replicate queue to standby (2 ms)',
            '# or synchronous disk append log',
            '! Valkey/Redis: appendonly is no',
            '! appendfsync defaults to everysec',
          ]),
        },
        {
          rProd,
          rCheck,
          pCache: pCache(),
          chCache: chCache({ label: 'write' }),
          aCache: aCache({ label: 'write' }),
          cDb: cDb(),
          cQueue: cQueue(),
          qDb: qDb(),
          qRepl: qRepl(),
          rDb: rDb(),
        },
        [
          cacheHitMiss(0.05, 1.8),
          { path: ['rCheck', 'chCache'], kind: 'record', bounce: true, back: 'ack', rate: 2.2 },
          { path: ['cQueue', 'qRepl'], kind: 'repl', bounce: true, back: 'ack', rate: 2 },
          { path: ['qDb'], kind: 'batch', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Refresh-ahead',
      chapter: 'technique',
      title: 'Refresh-ahead: reload hot keys before expiry',
      body: [
        'Writes are fast; now fix hot reads at expiry. With a 60 s TTL, an expiring hot entry forces the next shopper to wait 25 ms on Database.',
        'With <span class="term">refresh-ahead</span>, a hit near expiry returns at once in 1 ms and triggers a background reload before the key expires. Here, any read inside the final 12 s of a 60 s TTL refreshes the key.',
        'With a 60 s TTL, 200 hot keys already reload every 60 s (~3 q/s). Refreshing at 48 s shifts that to ~4 q/s, adding 1 query a second (33 → 34 q/s).',
      ],
      callout: { kind: 'tip', text: 'Refresh-ahead keeps popular TTL entries warm, though external Database writes outside the cache remain unseen until the background reload completes.' },
      changes: ['+ Async background reload in final 12 s of TTL', '~ Hot key A refreshed early before expiry', '~ DB reads 33 → 34 q/s'],
      metrics: { writeLat: 2, dbWrites: { v: 40, tone: 'none' }, dataLoss: { v: 'protected', tone: 'good' }, staleReads: { v: 'none (cache)', tone: 'good' }, dbReads: { v: 34, tone: 'none' } },
      scene: scene(
        {
          ...callers(),
          cache: cache({ sub: 'refresh-ahead (≤ 12 s left)' }),
          entries: entries('ABCDE', { cells: { 0: 'hot' } }),
          queue: queue({ sub: 'replicated buffer' }),
          replica: replica({ sub: 'standby · synced' }),
          db: db({ load: 0.22 }),
          info: info('Refresh-ahead (60 s TTL)', [
            '> read A at 50 s age (10 s left)',
            '+ return A in 1 ms immediately',
            '+ async reload A from DB in bg',
            '# 200 hot keys / 48 s ≈ 4 q/s',
          ]),
        },
        {
          rProd,
          rCheck,
          pCache: pCache(),
          chCache: chCache({ label: 'write' }),
          aCache: aCache({ label: 'write' }),
          cDb: cDb({ label: 'async refresh', tone: 'teal' }),
          cQueue: cQueue(),
          qDb: qDb(),
          qRepl: qRepl(),
          rDb: rDb(),
        },
        [
          { path: ['rProd', 'pCache'], kind: 'query', bounce: true, back: 'ack', rate: 3 },
          { path: ['cDb'], kind: 'query', bounce: true, back: 'repl', rate: 1.1 },
          { path: ['rCheck', 'chCache'], kind: 'record', bounce: true, back: 'ack', rate: 1.6 },
          { path: ['cQueue', 'qRepl'], kind: 'repl', rate: 1.4 },
          { path: ['qDb'], kind: 'batch', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'Idle waste',
      chapter: 'tradeoff',
      title: 'Refresh-ahead wastes reads on cooling keys',
      body: [
        'Refresh-ahead predicts that a key read near expiry will soon be read again. After the sale ends, that prediction fails on cooling products.',
        'Suppose over 60 s, 1,800 cooling items each get one stray view in their final 12 s window (1,800 ÷ 60 = 30/s). Nobody views them again.',
        'Cache fires 30 background database reloads a second for idle keys, raising DB reads from 34 to 64 q/s. Scope refresh-ahead tightly to hot keys.',
      ],
      changes: ['~ Cooling keys D and E trigger unused reloads', '+ 30 wasted background DB reads/s', '~ DB reads 34 → 64 q/s'],
      metrics: { writeLat: 2, dbWrites: 40, dataLoss: { v: 'protected', tone: 'good' }, staleReads: { v: 'none (cache)', tone: 'good' }, dbReads: { v: 64, tone: 'bad' } },
      scene: scene(
        {
          ...callers(),
          cache: cache({ sub: 'refresh-ahead · cooling keys' }),
          entries: entries('ABCDE', { cells: { 3: 'dim', 4: 'dim' } }),
          queue: queue({ sub: 'replicated buffer' }),
          replica: replica({ sub: 'standby · synced' }),
          db: db({ load: 0.45, tags: [tag('+30 wasted reads/s', 'amber')] }),
          info: info('When prediction fails', [
            '! 1,800 stray views over 60 s',
            '! 1,800 ÷ 60 s = 30 wasted/s',
            '# DB reads 34 → 64 q/s',
            '# scope refresh-ahead to hot keys',
          ]),
        },
        {
          rProd,
          rCheck,
          pCache: pCache(),
          chCache: chCache({ label: 'write' }),
          aCache: aCache({ label: 'write' }),
          cDb: cDb({ label: 'wasted reloads', tone: 'amber' }),
          cQueue: cQueue(),
          qDb: qDb(),
          qRepl: qRepl(),
          rDb: rDb(),
        },
        [
          { path: ['rProd', 'pCache'], kind: 'query', bounce: true, back: 'ack', rate: 2.2 },
          { path: ['cDb'], kind: 'query', bounce: true, back: 'repl', rate: 3 },
          { path: ['rCheck', 'chCache'], kind: 'record', bounce: true, back: 'ack', rate: 1.5 },
          { path: ['cQueue', 'qRepl'], kind: 'repl', rate: 1.2 },
          { path: ['qDb'], kind: 'batch', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Choosing who talks to the database',
      body: [
        '<ul class="takeaways"><li><b>Cache-aside</b> keeps the cache passive, copying loading and invalidation across callers.</li><li><b>Read-through</b> moves miss loading into the cache layer so callers only read the cache.</li><li><b>Write-through</b> updates cache and database synchronously together at database speed.</li><li><b>Write-behind</b> acks in RAM and batches writes, needing a durable queue against crashes.</li><li><b>Refresh-ahead</b> reloads hot keys before expiry, but wastes reads on cooling keys.</li></ul>',
      ],
      callout: { kind: 'next', text: 'Next up: <b>Penetration, Negative Caching &amp; Bloom Filters</b>. What happens when traffic asks for thousands of keys that do not exist?' },
      changes: ['~ Refresh-ahead scoped back to hot keys only', '~ DB reads 64 → 34 q/s', '~ Pattern summary panel'],
      metrics: { writeLat: 2, dbWrites: 40, dataLoss: { v: 'protected', tone: 'good' }, staleReads: { v: 'none (cache)', tone: 'good' }, dbReads: 34 },
      scene: scene(
        {
          ...callers(),
          cache: cache({ sub: 'read-through + refresh-ahead' }),
          entries: entries('ABCDE', { cells: { 0: 'hot' } }),
          queue: queue({ sub: 'replicated buffer' }),
          replica: replica({ sub: 'standby · synced' }),
          db: db({ load: 0.22 }),
          info: info('Pattern trade-offs', [
            '  Read-through   no app miss code',
            '  Write-through  sync, no drift',
            '  Write-behind   fast + coalesced',
            '  Refresh-ahead  zero expiry wait',
          ]),
        },
        {
          rProd,
          rCheck,
          pCache: pCache(),
          chCache: chCache({ label: 'write' }),
          aCache: aCache({ label: 'write' }),
          cDb: cDb({ label: 'load / refresh', tone: 'teal' }),
          cQueue: cQueue(),
          qDb: qDb(),
          qRepl: qRepl(),
          rDb: rDb(),
        },
        [
          { path: ['rProd', 'pCache'], kind: 'query', bounce: true, back: 'ack', rate: 2.6 },
          { path: ['cDb'], kind: 'query', bounce: true, back: 'repl', rate: 0.9 },
          { path: ['rCheck', 'chCache'], kind: 'record', bounce: true, back: 'ack', rate: 1.8 },
          { path: ['cQueue', 'qRepl'], kind: 'repl', rate: 1.5 },
          { path: ['qDb'], kind: 'batch', rate: 0.7 },
        ],
      ),
    },
  ],
};
