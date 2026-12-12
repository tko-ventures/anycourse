import { box, log, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// The cast: shoppers and a botnet on the left, the product page app server in the middle,
// the in-memory cache above, the Bloom filter below, and the database on the right.
const shoppers = (o = {}) => box(85, 165, 'Shoppers', { icon: 'users', tone: 'orange', sub: '200 req/s', ...o });
const bots = (sub, o = {}) => box(85, 315, 'Bot traffic', { icon: 'alert', tone: 'red', sub, ...o });
const app = (o = {}) => box(295, 235, 'Product page', { icon: 'service', tone: 'blue', sub: 'app server', ...o });
const cache = (o = {}) => zone(585, 95, 340, 120, 'Cache', { tone: 'teal', sub: 'in memory · 10 MiB', ...o });
const entries = (keys, o = {}) => log(615, 112, 'entries', { slots: 7, to: keys.length, keys: keys.split(''), offsets: false, tone: 'teal', ...o });
const bloom = (o = {}) => box(435, 315, 'Bloom filter', { icon: 'filter', tone: 'orange', sub: '12.21 KiB · k = 7', ...o });
const db = (o = {}) => box(720, 235, 'Database', { icon: 'db', tone: 'violet', sub: '10,000 SKUs', ...o });

const req = link('shoppers', 'app', { label: 'GET', fromSide: 'r', toSide: 'l', toShift: -10, labelAt: 0.45 });
const botReq = link('bots', 'app', { label: 'probes', tone: 'red', fromSide: 'r', toSide: 'l', toShift: 10, labelAt: 0.5 });
const toCache = (o = {}) => link('app', 'cache', { label: 'look up', fromSide: 't', toSide: 'l', labelAt: 0.72, ...o });
const toDb = (o = {}) => link('app', 'db', { label: 'on a miss', fromSide: 'r', toSide: 'l', ...o });
const toBloom = (o = {}) => link('app', 'bloom', { label: 'check', fromSide: 'b', toSide: 'l', labelAt: 0.72, ...o });

// Shoppers read via cache-aside: 95% hit in cache, 5% miss to the database (10 q/s of 200 req/s).
const shopperHit = { path: ['req', 'toCache'], weight: 0.95 };
const shopperMiss = { path: ['req', 'toCache', '-toCache', 'toDb'], weight: 0.05 };
const shopperReads = (rate = 1.6) => ({
  paths: [shopperHit, shopperMiss],
  pick: 'weights',
  kind: 'query',
  bounce: true,
  back: 'ack',
  rate,
});

// Bot probes passing straight through an unguarded cache to the database.
const botMissDb = (kind = 'filter', rate = 3.2) => ({
  path: ['botReq', 'toCache', '-toCache', 'toDb'],
  kind,
  bounce: true,
  back: 'fail',
  rate,
});

// Bot probes evaluated by the Bloom filter: 99.17% bounce as definite 404s; 0.83% reach DB.
const bloomFiltered = () => ({
  paths: [
    { path: ['botReq', 'toBloom'], weight: 0.99, kind: 'filter', bounce: true, back: 'ack' },
    { path: ['botReq', 'toBloom', '-toBloom', 'toDb'], weight: 0.01, kind: 'filter', bounce: true, back: 'fail' },
  ],
  pick: 'weights',
  rate: 3.4,
});

const bloomWorld = (o = {}) => ({
  shoppers: shoppers(),
  bots: bots('10k unique/s'),
  app: app(),
  cache: cache(),
  entries: o.entries ?? entries('ABCDXXX', { cells: { '4-6': 'gone' } }),
  bloom: bloom(o.bloom),
  db: db({ load: 0.09, ...o.db }),
  info: o.info,
});

const bloomLinks = (o = {}) => ({
  req,
  botReq,
  toCache: toCache(),
  toBloom: toBloom(),
  toDb: toDb({ label: '0.83% FP + misses', ...o.toDb }),
});

const defenseScene = scene(
  bloomWorld({
    entries: entries('ABCDXXX', { cells: { 4: 'tomb', '5-6': 'gone' } }),
    bloom: { tags: [tag('99.17% blocked', 'green')] },
    info: panel(665, 425, 'Defense in depth', [
      '+ filter drops 99.17% before RAM',
      '+ 15 s NULL stops FP key replays',
      '+ at most 1,245 NULLs (0.24 MiB)',
      '# new SKU: BF.ADD + DEL sentinel',
    ]),
  }),
  bloomLinks(),
  [shopperReads(1.5), bloomFiltered()],
);

export default {
  id: 'negative-caching-filters',
  title: 'Penetration, Negative Caching & Bloom Filters',
  summary: 'Nonexistent keys skip the cache straight to the database. Block them with negative TTLs and Bloom filters.',
  minutes: 10,
  level: 'beginner',
  metrics: [
    { key: 'botReq', label: 'Bot traffic', unit: 'req/s' },
    { key: 'db', label: 'Database load', unit: 'q/s', better: 'lower' },
    { key: 'cacheRam', label: 'Cache memory', unit: 'MiB', better: 'lower' },
    { key: 'falsePos', label: 'False positives', unit: '%', better: 'lower' },
  ],
  legend: [
    ['query', 'valid request'],
    ['ack', 'response'],
    'filter',
    ['fail', 'miss / DB overload'],
  ],
  goals: [
    { text: 'Cache penetration: why missing keys bypass the cache straight to the database', step: 2 },
    { text: 'Negative caching: storing short-TTL NOT_FOUND sentinels', step: 4 },
    { text: 'Why unique random IDs bloat memory and hide newly added products', step: 5 },
    { text: 'How an in-front Bloom filter stops definite misses with k hashes', step: 6 },
    { text: 'Zero false negatives vs false positives, and why Bloom filters cannot delete', step: 8 },
  ],
  quiz: [
    {
      q: 'Bots send 10,000 unique random nonexistent SKU IDs every second. Why does a 15 s negative cache still leave the database overloaded?',
      options: [
        'Each brand-new random ID misses on arrival before any sentinel is stored',
        'Redis deletes negative sentinels immediately on the first read',
        'A 15 s TTL forces the cache to query the database on every hit',
      ],
      answer: 0,
      why: 'Negative caching only catches repeats of the same key within its TTL. When every request invents an unseen ID, the first lookup still misses the cache and hits the database.',
    },
    {
      q: 'Your app caches <code>NOT_FOUND</code> for 15 s. At 12:00:00 a probe misses on <code>sku-777</code>. At 12:00:03 an admin creates <code>sku-777</code> in the database. What happens to shoppers at 12:00:05?',
      options: [
        'They see the new product because the database row exists',
        'They still get 404 until the negative sentinel expires or is deleted',
        'The cache extends the negative TTL by another 15 s on each read',
      ],
      answer: 1,
      why: 'The cache still holds the negative sentinel and answers without checking the database. Either accept that brief delay or delete the sentinel when inserting a new product.',
    },
    {
      q: 'Product <code>sku-50</code> is discontinued. Why can’t you reset its 7 bits back to <code>0</code> in a standard Bloom filter?',
      options: [
        'Bit arrays are read-only once created with BF.RESERVE',
        'Clearing a bit raises the false positive rate above 50%',
        'Active SKUs can share those bits, creating false negatives',
      ],
      answer: 2,
      why: 'Multiple keys map to overlapping bit positions. Clearing one of <code>sku-50</code>’s bits can flip an active product’s bit to <code>0</code>, making the filter wrongly reject a real product.',
    },
    {
      q: 'A Bloom filter blocks 99.17% of random probes, yet an attacker finds one colliding ID that passes the filter and replays it 10,000 times a second. What stops those repeats?',
      options: [
        'Increasing k from 7 to 70 hash functions on the same array',
        'Pairing the Bloom filter with a short negative TTL in the cache',
        'Switching from cache-aside reads to write-behind batching',
      ],
      answer: 1,
      why: 'A short negative TTL stores a sentinel only for keys that pass the Bloom filter and miss the database. Repeats of that colliding ID stop in the cache, while the filter keeps random junk out of RAM.',
    },
  ],
  steps: [
    {
      short: 'Normal reads',
      chapter: 'setup',
      title: 'Cache-aside protects the database on valid traffic',
      body: [
        'The shop sells 10,000 products. Shoppers send 200 requests a second, and 95% of them hit popular items in the 10 MiB cache.',
        'Only the remaining 5% miss and query the database, keeping database load relaxed at 10 queries a second.',
      ],
      metrics: { botReq: 0, db: 10, cacheRam: 10, falsePos: null },
      scene: scene(
        { shoppers: shoppers(), app: app(), cache: cache(), entries: entries('ABCD'), db: db({ load: 0.03 }) },
        { req, toCache: toCache(), toDb: toDb() },
        [shopperReads(1.8)],
      ),
    },
    {
      short: 'Penetration',
      chapter: 'problem',
      title: 'A botnet probes random nonexistent SKUs',
      body: [
        'A scraper sends 10,000 requests a second for fake product IDs such as <code>sku-948271</code> and <code>sku-103944</code>.',
        'Because none of those keys exist, every probe misses the cache and hits the database: a failure mode called <span class="term">cache penetration</span>.',
        'Database load jumps from 10 to 10,010 queries a second. Queues fill up, latency spikes, and real shoppers time out.',
      ],
      callout: { kind: 'warn', text: 'Unlike normal misses, missing-key probes never warm the cache. Even a huge cache offers zero protection.' },
      changes: ['+ Bot traffic: 10,000 probes/s', '~ Bot traffic 0 → 10,000 req/s', '~ Database load 10 → 10,010 q/s'],
      metrics: { botReq: 10000, db: { v: 10010, tone: 'bad' }, cacheRam: 10, falsePos: null },
      scene: scene(
        {
          shoppers: shoppers(),
          bots: bots('10k fake SKUs/s'),
          app: app(),
          cache: cache(),
          entries: entries('ABCD'),
          db: db({ load: 1, state: 'hot', tags: [tag('overloaded', 'red')] }),
        },
        { req, botReq, toCache: toCache(), toDb: toDb({ tone: 'red', label: '100% miss → DB' }) },
        [shopperReads(1.2), botMissDb('filter', 3.4)],
      ),
    },
    {
      short: 'Only hits',
      chapter: 'insight',
      title: 'Cache-aside only remembers what exists',
      body: [
        'Why did the cache fail to learn from the first wave of probes? Because ordinary cache-aside only writes an entry when the database finds a row.',
        'When the query returns zero rows, the app returns 404 and stores nothing. Every repeat probe for that same missing ID goes straight back to the database.',
      ],
      changes: ['+ Panel: why misses bypass cache'],
      metrics: { botReq: 10000, db: { v: 10010, tone: 'bad' }, cacheRam: 10, falsePos: null },
      scene: scene(
        {
          shoppers: shoppers(),
          bots: bots('10k fake SKUs/s'),
          app: app(),
          cache: cache(),
          entries: entries('ABCD'),
          db: db({ load: 1, state: 'hot', tags: [tag('overloaded', 'red')] }),
          info: panel(545, 415, 'Why misses bypass cache', [
            '  1. GET sku-948271 → cache miss',
            '  2. SELECT … WHERE id=948271 → 0 rows',
            '! 3. app returns 404, caches nothing',
            '! 4. next probe hits database again',
          ]),
        },
        { req, botReq, toCache: toCache(), toDb: toDb({ tone: 'red', label: '100% miss → DB' }) },
        [shopperReads(1.2), botMissDb('filter', 3.4)],
      ),
    },
    {
      short: 'Negative TTL',
      chapter: 'solution',
      title: 'Store a short-lived NOT_FOUND sentinel',
      body: [
        'Teach the cache to remember “no”. With <span class="term">negative caching</span>, an empty database lookup stores a small marker value, a <span class="term">sentinel</span> like <code>NULL</code> or <code>NOT_FOUND</code>, in the cache.',
        'Give that missing-key entry a short <span class="term">negative TTL</span> (time to live before it expires), such as 15 s. Suppose bots hammer 300 retired SKUs at 10,000 req/s.',
        'Repeat probes now hit the <code>∅</code> sentinel in memory. Each key refreshes once per 15 s (20 q/s), dropping database load to 30 q/s.',
      ],
      callout: { kind: 'tip', text: 'Keep negative TTLs short (10–30 s). Never reuse the multi-minute TTL you give real products.' },
      changes: ['+ Cache stores ∅ sentinels (15 s TTL)', '~ Bot traffic targets 300 retired SKUs', '~ Panel: negative cache command', '~ Database load 10,010 → 30 q/s'],
      metrics: { botReq: 10000, db: { v: 30, tone: 'good' }, cacheRam: 10, falsePos: null },
      scene: scene(
        {
          shoppers: shoppers(),
          bots: bots('300 retired SKUs'),
          app: app(),
          cache: cache(),
          entries: entries('ABCDXXX', { cells: { '4-6': 'tomb' } }),
          db: db({ load: 0.05 }),
          info: panel(545, 415, 'Negative cache (15 s TTL)', [
            '  1. DB returns 0 rows',
            '+ 2. SET sku:948271 "NULL" EX 15',
            '+ 3. repeat probes hit ∅ in cache',
            '# 300 keys ÷ 15 s = 20 q/s refresh',
          ]),
        },
        { req, botReq, toCache: toCache(), toDb: toDb({ label: 'misses + refresh' }) },
        [shopperReads(1.6), { path: ['botReq', 'toCache'], kind: 'filter', bounce: true, back: 'ack', rate: 3.0 }],
      ),
    },
    {
      short: 'Key bloat',
      chapter: 'tradeoff',
      title: 'Unique random IDs bloat memory and hide new SKUs',
      body: [
        'Now bots send 10,000 brand-new random SKUs every second. Each unseen key misses on arrival, pushing database load back to 10,010 q/s.',
        'Storing each miss for 15 s piles up 150,000 useless sentinels (~29 MiB at 200 B each). Cache memory swells to 39 MiB, evicting real products.',
        'Worse, a negative sentinel hides any real new product added during that 15 s window.',
      ],
      callout: { kind: 'warn', text: 'Illustrative: 10,000 unique misses/s × 15 s = 150,000 keys (~28.6 MiB), nearly 3× the 10 MiB catalog cache.' },
      changes: ['~ Bot probes: 10,000 unique/s', '~ Real products A, B & D evicted', '~ Panel: keyspace bloat & hidden SKUs', '~ Database load 30 → 10,010 q/s', '~ Cache memory 10 → 39 MiB'],
      metrics: { botReq: 10000, db: { v: 10010, tone: 'bad' }, cacheRam: { v: 39, tone: 'bad' }, falsePos: null },
      scene: scene(
        {
          shoppers: shoppers(),
          bots: bots('10k unique/s'),
          app: app(),
          cache: cache({ sub: 'full · evicted!' }),
          entries: entries('ABCDXXX', { cells: { '0-1': 'gone', '3-6': 'tomb' } }),
          db: db({ load: 1, state: 'hot', tags: [tag('overloaded', 'red')] }),
          info: panel(545, 415, 'Keyspace bloat & hidden SKUs', [
            '! 10k/s × 15 s = 150,000 NULL keys',
            '! +29 MiB RAM evicts real SKUs',
            '! new SKU-777 hidden for 15 s',
            '# negative cache alone fails',
          ]),
        },
        { req, botReq, toCache: toCache(), toDb: toDb({ tone: 'red', label: '100% miss → DB' }) },
        [shopperReads(1.2), botMissDb('filter', 3.4)],
      ),
    },
    {
      short: 'Bloom filter',
      chapter: 'solution',
      title: 'Put a Bloom filter in front of cache and DB',
      body: [
        'Instead of caching missing keys, index all 10,000 <em>real</em> SKUs in a <span class="term">Bloom filter</span>, a compact bit array tested with <code>k</code> hashes.',
        'At startup, each real SKU hashes <code>k = 7</code> times into 100,000 bits (12.21 KiB) and sets those bits to <code>1</code>.',
        'On any lookup, the app checks those 7 bits first. If any bit is <code>0</code>, the SKU is missing and gets a 404 right away, dropping database load to 93 q/s.',
      ],
      callout: { kind: 'tip', text: 'Redis 8 ships a built-in Bloom filter module: <code>BF.RESERVE</code>, <code>BF.ADD</code>, and <code>BF.EXISTS</code>.' },
      changes: ['+ Bloom filter (100,000 bits, k = 7)', '~ Real entries A, B & D restored in cache', '~ Panel: bit array check', '~ Database load 10,010 → 93 q/s', '~ Cache memory 39 → 10 MiB', '+ False positives: 0.83%'],
      metrics: { botReq: 10000, db: { v: 93, tone: 'good' }, cacheRam: { v: 10, tone: 'good' }, falsePos: 0.83 },
      scene: scene(
        bloomWorld({
          info: panel(665, 425, 'Bit array check (k = 7)', [
            '  bits: 0 1 0 1 1 0 1 0 0 1 …',
            '  sku-99 → hashes [1, 4, 2, …]',
            '! bit[2] = 0 → return 404 fast',
            '# BF.RESERVE / BF.ADD / BF.EXISTS',
          ]),
        }),
        bloomLinks(),
        [shopperReads(1.5), bloomFiltered()],
      ),
    },
    {
      short: 'False pos',
      chapter: 'technique',
      title: 'Zero false negatives, 0.83% false positives',
      body: [
        'Our lab test loaded 10,000 real SKUs into 100,000 bits (12.21 KiB) using 7 hashes, then fired 100,000 random missing-key probes.',
        'The run saw 0 <span class="term">false negatives</span> (wrongly rejecting a real key), because every valid SKU’s 7 bits stay <code>1</code>. Always call <code>BF.ADD</code> on inserts.',
        'Bit collisions caused 825 probes (0.83%) to match all <code>1</code>s: <span class="term">false positives</span> where missing keys look present. Those 83 q/s pass safely to the database and return 404.',
      ],
      callout: { kind: 'insight', text: '12.21 KiB is roughly 2,400× smaller than the 29 MiB of negative-cache keys we needed before.' },
      changes: ['+ Tag: 0% false neg', '~ Panel: lab measurement (100,000 probes)'],
      metrics: { botReq: 10000, db: 93, cacheRam: 10, falsePos: 0.83 },
      scene: scene(
        bloomWorld({
          bloom: { tags: [tag('0% false neg', 'green')] },
          info: panel(665, 425, 'Lab run: 10k SKUs, 100k bits', [
            '  memory     12.21 KiB (k = 7)',
            '+ false neg  0 / 10,000 (0%)',
            '! false pos  825 / 100k (0.83%)',
            '# 83/s of 10k/s pass to DB',
          ]),
        }),
        bloomLinks(),
        [shopperReads(1.5), bloomFiltered()],
      ),
    },
    {
      short: 'No deletes',
      chapter: 'tradeoff',
      title: 'Standard Bloom filters cannot delete cleanly',
      body: [
        'When the shop retires <code>sku-50</code>, you cannot flip its 7 bits back to <code>0</code>. Another active SKU can share one of those bits, turning it into a false negative.',
        'You have two choices. Periodically rebuild a fresh 12.21 KiB filter from the database and swap it in atomically.',
        'To support deletes, use a <span class="term">Counting Bloom filter</span> (counters per slot, ~4× RAM). A <span class="term">Cuckoo filter</span> stores short fingerprints in buckets and also supports deletion.',
      ],
      changes: ['~ Tag: 0% false neg → no delete', '~ Panel: why clearing a bit fails'],
      metrics: { botReq: 10000, db: 93, cacheRam: 10, falsePos: 0.83 },
      scene: scene(
        bloomWorld({
          bloom: { tags: [tag('no delete', 'amber')] },
          info: panel(665, 425, 'Why clearing a bit breaks SKU B', [
            '  SKU A bits   [1, 4, 7, …]',
            '  SKU B bits   [2, 4, 9, …]',
            '! clear bit 4 → SKU B fails!',
            '+ fix: rebuild / Counting / Cuckoo',
          ]),
        }),
        bloomLinks(),
        [shopperReads(1.5), bloomFiltered()],
      ),
    },
    {
      short: 'Filter + TTL',
      chapter: 'insight',
      title: 'Pair the Bloom filter with a short negative TTL',
      body: [
        'Each tool fixes the other’s blind spot. The Bloom filter rejects 99.17% of random missing keys at the door so they never touch cache memory.',
        'If a probe hits one of the 0.83% false positives, store a 15 s <code>∅</code> sentinel in the cache. Even if a bot replays a colliding ID 10,000 times a second, repeats stop at the cache.',
        'At most 83 × 15 = 1,245 sentinels (~0.24 MiB) sit in cache at once. When adding a real SKU, run <code>BF.ADD</code> and <code>DEL</code> any sentinel.',
      ],
      changes: ['+ Cache stores ∅ only for 0.83% false positives', '~ Tag: no delete → 99.17% blocked', '~ Panel: defense in depth'],
      metrics: { botReq: 10000, db: 93, cacheRam: 10, falsePos: 0.83 },
      scene: defenseScene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Stopping penetration without bloating RAM',
      body: [
        '<ul class="takeaways"><li>Cache penetration happens when missing keys skip the cache straight to the database.</li><li>Negative caching stores short-TTL <code>NOT_FOUND</code> sentinels (e.g., 15 s) for repeated misses.</li><li>Unique random IDs defeat negative caching by bloating memory and evicting real entries.</li><li>An in-front Bloom filter tracks real keys in kilobytes (12.21 KiB for 10,000 SKUs) with zero false negatives.</li><li>Standard Bloom filters cannot delete: rebuild periodically or use Counting or Cuckoo filters.</li><li>Pair a Bloom filter with a short negative TTL so false-positive replays also stop at the cache.</li></ul>',
      ],
      callout: {
        kind: 'next',
        text: 'Next up: <b>Beyond LRU: W-TinyLFU, S3-FIFO, SIEVE &amp; LRM</b>. Once missing-key probes stay out, how should the cache decide which real items stay in memory?',
      },
      metrics: { botReq: 10000, db: 93, cacheRam: 10, falsePos: 0.83 },
      scene: defenseScene,
    },
  ],
};
