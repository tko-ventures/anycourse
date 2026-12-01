// Test fixture: a frozen copy of the sample site's content/caching/lessons/why-cache.js (see test/fixtures/sample.mjs).
// The framework's tests depend on it; change it only together with them.

import { box, log, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// The cast: shoppers, the product page (an app server), a cache above it and the
// database to its right. Every step is a small change to these.
const shoppers = (o = {}) => box(90, 260, 'Shoppers', { icon: 'users', tone: 'orange', sub: 'browsers', ...o });
const app = (o = {}) => box(290, 260, 'Product page', { icon: 'service', tone: 'blue', sub: 'app server', ...o });
const db = (o = {}) => box(690, 260, 'Database', { icon: 'db', tone: 'violet', sub: 'products', ...o });
const cache = (o = {}) => zone(500, 105, 300, 120, 'Cache', { tone: 'teal', sub: 'in memory', ...o });
// Each cell is one cached product; the letter is the product.
const entries = (keys, o = {}) => log(545, 118, 'entries', { slots: 7, to: keys.length, keys: keys.split(''), offsets: false, tone: 'teal', ...o });

const req = link('shoppers', 'app', { label: 'GET' });
const toDb = (o = {}) => link('app', 'db', { label: 'read', ...o });
const toCache = link('app', 'cache', { label: 'look up', fromSide: 't', toSide: 'b' });

// a request that goes to the database and comes back with the product
const direct = (rate) => ({ path: ['req', 'toDb'], kind: 'query', bounce: true, back: 'ack', rate });
// cache-aside: a hit returns from the cache; a miss comes back empty, reads the database, then answers
const hit = { path: ['req', 'toCache'], weight: 0.95 };
const miss = { path: ['req', 'toCache', '-toCache', 'toDb'], weight: 0.05 };

const staleScene = scene(
  {
    shoppers: shoppers(),
    app: app(),
    cache: cache(),
    entries: entries('ABCDEFG', { cells: { 0: 'hot', 4: 'gone' } }),
    db: db({ load: 0.08 }),
    price: panel(500, 420, 'Price of product A', ['  database      19.90', '! cache         24.90', '# shoppers see the cache']),
  },
  { req, toCache, toDb: toDb({ label: 'on a miss' }) },
  [{ paths: [hit, miss], pick: 'weights', kind: 'query', bounce: true, back: 'ack', rate: 3 }],
);

const top = panel(500, 420, 'Page views by product, one day', ['> top 20 products    80%', '  next 180           15%', '  other 9,800          5%']);

export default {
  id: 'why-cache',
  title: 'Why Cache',
  summary: 'Most reads ask for the same few things: keep those answers close and the database can breathe.',
  minutes: 8,
  level: 'beginner',
  metrics: [
    { key: 'traffic', label: 'Traffic', unit: 'req/s' },
    { key: 'db', label: 'Database load', unit: 'q/s', better: 'lower' },
    { key: 'latency', label: 'Avg read time', unit: 'ms', better: 'lower' },
    { key: 'hit', label: 'Hit rate', unit: '%', better: 'higher' },
    { key: 'stale', label: 'Stale entries', better: 'lower' },
  ],
  legend: [
    ['query', 'request'],
    ['ack', 'response'],
  ],
  goals: [
    { text: 'Why a database becomes the bottleneck as traffic grows', step: 2 },
    { text: 'Why caching works: reads are skewed towards a few items', step: 3 },
    { text: 'Cache-aside: look up, and on a miss read and store', step: 4 },
    { text: 'Hit rate, and how it sets the database load', step: 5 },
    { text: 'The two costs: limited memory, and stale answers', step: 6 },
  ],
  quiz: [
    {
      q: 'Traffic is 600 requests a second and the hit rate is 95%. How many reads a second reach the database?',
      options: ['570', '30', '600: the cache only saves time, not reads'],
      answer: 1,
      why: 'Only misses reach the database: 5% of 600 is 30. That is why a small change in hit rate moves database load so much: at 90% it would be 60.',
    },
    {
      q: 'A shop sells 10,000 products, but its cache only has room for 200. Why can the hit rate still be 95%?',
      options: ['The cache compresses entries, so it really holds most of them', 'Reads are skewed: those 200 products get 95% of the views', 'Misses are counted as hits once the database answers'],
      answer: 1,
      why: 'A cache works because a few items get most of the reads. Keep the popular ones and most requests hit, even though most products are not cached.',
    },
    {
      q: 'The price of product A drops in the database, and shoppers still see the old price. What went wrong?',
      options: ['The cache evicted product A too early', 'The database did not commit the change', 'The cache kept serving its copy: nobody told it A changed'],
      answer: 2,
      why: 'A cache holds a copy. When the original changes, the copy stays as it was until it expires or is removed. That is the next lesson.',
    },
  ],
  steps: [
    {
      short: 'Every read',
      chapter: 'setup',
      title: 'Every page view asks the database',
      body: [
        'An online shop shows a product page. For each view, the app server reads the product’s name, price and stock from the database.',
        'At 200 requests a second the database is relaxed. Each read takes about 20 ms.',
      ],
      metrics: { traffic: 200, db: 200, latency: 20, hit: null, stale: null },
      scene: scene({ shoppers: shoppers(), app: app(), db: db({ load: 0.5 }) }, { req, toDb: toDb() }, [direct(1)]),
    },
    {
      short: 'Sale',
      chapter: 'problem',
      title: 'A sale triples the traffic',
      body: [
        'A sale starts and traffic jumps to 600 requests a second. In this example the database can serve about 400 reads a second.',
        'The extra reads queue up. Each one now waits behind the others, and read times climb past half a second. Pages time out.',
      ],
      callout: { kind: 'warn', text: 'Past its limit, a server does not get a little slower. Queues grow every second, so delays grow without end.' },
      changes: ['~ Traffic 200 → 600 req/s', '~ Database overloaded', '~ Avg read time 20 → 500 ms'],
      metrics: { traffic: 600, db: 600, latency: { v: 500, tone: 'bad' }, hit: null, stale: null },
      scene: scene({ shoppers: shoppers(), app: app(), db: db({ load: 1, state: 'hot', tags: [tag('overloaded', 'red')] }) }, { req, toDb: toDb({ tone: 'red' }) }, [direct(3)]),
    },
    {
      short: 'Skew',
      chapter: 'insight',
      title: 'Most views are of a few products',
      body: [
        'The shop has 10,000 products, but the logs show that views are far from even. The 20 products on sale get 80% of them.',
        'So the database is answering the same few questions over and over, with the same answers.',
      ],
      callout: { kind: 'insight', text: 'Caching works because reads are <b>skewed</b>: a few items get most of them. With evenly spread reads, a cache helps far less.' },
      changes: ['+ Page views by product'],
      metrics: { traffic: 600, db: 600, latency: { v: 500, tone: 'bad' }, hit: null, stale: null },
      scene: scene({ shoppers: shoppers(), app: app(), db: db({ load: 1, state: 'hot', tags: [tag('overloaded', 'red')] }), top }, { req, toDb: toDb({ tone: 'red' }) }, [direct(3)]),
    },
    {
      short: 'Cache-aside',
      chapter: 'solution',
      title: 'Look in the cache first',
      body: [
        'A <span class="term">cache</span> is a fast store, here in memory, that keeps copies of recent answers.',
        'The app now looks there first. If the product is not there, a <span class="term">cache miss</span>, it reads the database and stores the answer in the cache. Filling the cache only on a miss like this is called <span class="term">cache-aside</span>.',
        'The cache starts empty, so at first every request is a miss.',
      ],
      changes: ['+ Cache, empty', '+ Look up before reading', '− Page views chart'],
      metrics: { traffic: 600, db: 600, latency: { v: 500, tone: 'bad' }, hit: 0, stale: null },
      scene: scene(
        { shoppers: shoppers(), app: app(), cache: cache(), entries: entries(''), db: db({ load: 1, state: 'hot' }) },
        { req, toCache, toDb: toDb({ label: 'on a miss' }) },
        [{ path: miss.path, kind: 'query', bounce: true, back: 'ack', rate: 2 }],
      ),
    },
    {
      short: 'Hits',
      chapter: 'technique',
      title: 'Popular products stay in memory',
      body: [
        'Within seconds, the popular products are in the cache. A request that finds its product there is a <span class="term">cache hit</span> and never reaches the database.',
        'The cache has room for 200 products. Those 200 get 95% of the views, so the <span class="term">hit rate</span> is 95%.',
        'Only misses reach the database: 5% of 600 is 30 reads a second. A hit takes about 1 ms, so the average read drops to 2 ms.',
      ],
      changes: ['+ Cache holds the popular products', '~ Hit rate 0 → 95%', '~ Database 600 → 30 q/s', '~ Avg read time 500 → 2 ms'],
      metrics: { traffic: 600, db: 30, latency: 2, hit: 95, stale: 0 },
      scene: scene(
        { shoppers: shoppers(), app: app(), cache: cache(), entries: entries('ABCDE'), db: db({ load: 0.08 }) },
        { req, toCache, toDb: toDb({ label: 'on a miss' }) },
        [{ paths: [hit, miss], pick: 'weights', kind: 'query', bounce: true, back: 'ack', rate: 3 }],
      ),
    },
    {
      short: 'Eviction',
      chapter: 'tradeoff',
      title: 'When memory is full, something goes',
      body: [
        'Memory is limited. When the cache is full and a new product G arrives, an old entry has to make room: an <span class="term">eviction</span>.',
        'Most caches evict the <span class="term">least recently used</span> entry (LRU). Here that is E, which nobody has viewed for a while.',
        'A product that drops out of favour leaves the cache on its own, so the space goes to what is popular now.',
      ],
      changes: ['+ G cached', '− E evicted (least recently used)'],
      metrics: { traffic: 600, db: 30, latency: 2, hit: 95, stale: 0 },
      scene: scene(
        { shoppers: shoppers(), app: app(), cache: cache(), entries: entries('ABCDEFG', { cells: { 4: 'gone' } }), db: db({ load: 0.08 }) },
        { req, toCache, toDb: toDb({ label: 'on a miss' }) },
        [{ paths: [hit, miss], pick: 'weights', kind: 'query', bounce: true, back: 'ack', rate: 3 }],
      ),
    },
    {
      short: 'Stale',
      chapter: 'problem',
      title: 'The price changed, the copy did not',
      body: [
        'The shop lowers the price of product A to 19.90 in the database. The cache still holds the old copy at 24.90.',
        'Every hit on A now returns the old price. The database is right, the page is wrong, and nothing in the cache knows.',
      ],
      callout: { kind: 'warn', text: 'A cache trades freshness for speed. Every cache needs an answer to “how does a copy get updated or removed?”' },
      changes: ['~ Price of A changed in the database', '+ Cached copy of A is stale', '~ Stale entries 0 → 1'],
      metrics: { traffic: 600, db: 30, latency: 2, hit: 95, stale: { v: 1, tone: 'bad' } },
      scene: staleScene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'What a cache buys, and what it costs',
      body: [
        '<ul class="takeaways"><li>A database has a limit; past it, queues and delays grow without end.</li><li>Reads are skewed: a few items get most of them, which is why caching works.</li><li>Cache-aside: look in the cache; on a miss, read the database and store the answer.</li><li>Only misses reach the database, so the hit rate sets its load: 95% of 600 leaves 30.</li><li>Memory is limited, so caches evict, usually the least recently used entry.</li><li>A cache holds copies, and copies go stale when the original changes.</li></ul>',
      ],
      callout: { kind: 'next', text: 'Next up: <b>Expiry &amp; Invalidation</b>. How stale copies get updated or removed, and what can go wrong while they do.' },
      metrics: { traffic: 600, db: 30, latency: 2, hit: 95, stale: { v: 1, tone: 'bad' } },
      scene: staleScene,
    },
  ],
};
