import { box, log, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// The cast is the one from Why Cache: shoppers, the product page (an app server), the
// cache above it and the database to its right. This lesson adds the shop's admin, who
// changes prices. Every step is a small change to these.
const shoppers = (o = {}) => box(90, 260, 'Shoppers', { icon: 'users', tone: 'orange', sub: 'browsers', ...o });
const app = (o = {}) => box(290, 260, 'Product page', { icon: 'service', tone: 'blue', sub: 'app server', ...o });
const db = (o = {}) => box(690, 260, 'Database', { icon: 'db', tone: 'violet', sub: 'products', ...o });
const cache = (o = {}) => zone(500, 105, 300, 120, 'Cache', { tone: 'teal', sub: 'in memory', ...o });
const admin = (o = {}) => box(90, 420, 'Admin', { icon: 'gear', tone: 'amber', sub: 'price editor', ...o });
// Each cell is one cached product; the letter is the product.
const entries = (keys, o = {}) => log(545, 118, 'entries', { slots: 7, to: keys.length, keys: keys.split(''), offsets: false, tone: 'teal', ...o });
const info = (title, lines, o = {}) => panel(500, 420, title, lines, o);

const req = link('shoppers', 'app', { label: 'GET' });
const toDb = (o = {}) => link('app', 'db', { label: 'on a miss', ...o });
const toCache = link('app', 'cache', { label: 'look up', fromSide: 't', toSide: 'b', fromShift: -30, toShift: -60 });
const edit = link('admin', 'app', { label: 'new price', toSide: 'b' });
const inval = (label, o = {}) => link('app', 'cache', { label, fromSide: 't', toSide: 'b', fromShift: 30, toShift: 40, mid: 0.3, labelAt: 0.7, tone: 'amber', ...o });

// cache-aside reads, as in Why Cache: hits return from the cache, misses go on to the database
const hit = { path: ['req', 'toCache'], weight: 0.95 };
const miss = { path: ['req', 'toCache', '-toCache', 'toDb'], weight: 0.05 };
const reads = (missWeight = 0.05, rate = 3) => ({
  paths: [{ ...hit, weight: 1 - missWeight }, { ...miss, weight: missWeight }],
  pick: 'weights',
  kind: 'query',
  bounce: true,
  back: 'ack',
  rate,
});
// a price change: the admin's edit reaches the app, which writes the database
const write = { path: ['edit', 'toDb'], kind: 'record', rate: 0.5 };
// and then tells the cache (a delete, or a new value in write-through)
const tell = (kind = 'meta') => ({ path: ['inval'], kind, rate: 0.5 });

const base = (o = {}) => ({ shoppers: shoppers(), app: app(), cache: cache(), db: db({ load: 0.08 }), ...o });
const readLinks = { req, toCache, toDb: toDb() };

export default {
  id: 'expiry-invalidation',
  title: 'Expiry & Invalidation',
  summary: 'Copies go stale. Let them expire, delete them when the data changes, and know the races in between.',
  minutes: 10,
  level: 'beginner',
  metrics: [
    { key: 'ttl', label: 'TTL', unit: 's' },
    { key: 'window', label: 'Stale for up to', unit: 's', better: 'lower' },
    { key: 'stale', label: 'Stale entries', better: 'lower' },
    { key: 'db', label: 'Database load', unit: 'q/s', better: 'lower' },
    { key: 'hit', label: 'Hit rate', unit: '%', better: 'higher' },
  ],
  legend: [
    ['query', 'request'],
    ['ack', 'response'],
    ['record', 'price change'],
    ['meta', 'delete'],
    ['repl', 'new value'],
  ],
  // Deliberate: TTL and staleness show 'none', 'forever' or '< 1 s' as text; step 9 replaces
  // evicted slot 4 (E) with H; recap keeps the settled delete-on-write state.
  checks: { ignore: ['metric-shape@metrics', 'continuity@step 9', 'step-changes-something@recap'] },
  goals: [
    { text: 'TTL: how expiry bounds how long a copy can be wrong', step: 2 },
    { text: 'Choosing a TTL: freshness against database load', step: 4 },
    { text: 'Invalidation: delete the key after writing the database', step: 5 },
    { text: 'Why to delete rather than overwrite the cached copy', step: 6 },
    { text: 'The race that remains: a slow reader restores the old price', step: 7 },
    { text: 'Write-through, and why eviction is not expiry', step: 9 },
  ],
  quiz: [
    {
      q: 'Product A’s cache entry has a TTL of 60 s. Its price changes 10 s after the entry was stored. With no invalidation, how long can shoppers see the old price?',
      options: ['Until the cache is full and A is evicted', 'About 50 s more, until the entry expires', 'Not at all: the TTL restarts when the price changes'],
      answer: 1,
      why: 'The TTL counts from when the copy was stored, and the cache never hears about the change. The copy expires 60 s after it was stored, 50 s after the change; the next read then misses and loads 19.90.',
    },
    {
      q: 'Prices must update within a second, so someone proposes a 1 s TTL on every product. What does it cost?',
      options: ['Every hot product is reloaded each second, so the database load climbs', 'Nothing: entries are reloaded only when their price changes', 'The cache needs more memory to hold the extra copies'],
      answer: 0,
      why: 'Expiry does not know whether anything changed. With 200 hot products and a 1 s TTL, that is about 200 extra reads a second in this example. Deleting the key on each write gets the freshness without the load.',
    },
    {
      q: 'Two admins change A’s price at the same moment. Each app server writes the database, then puts its new price in the cache with SET. What can go wrong?',
      options: ['Nothing: the cache keeps the last SET, as the database keeps the last write', 'The second SET fails because the key already exists', 'The SETs can cross, leaving the cache on a price the database replaced'],
      answer: 2,
      why: 'The two writes reach the database and the cache in separate steps, and nothing keeps their order the same in both. A delete has no value to get wrong: whatever the order, the next read loads what the database holds.',
    },
    {
      q: 'The app deletes A from the cache after every price change. Why keep a TTL on the entries as well?',
      options: ['Valkey and Redis refuse to store a key with no TTL', 'A stale copy can slip back in; the TTL limits its life', 'The TTL makes each delete reach the cache sooner'],
      answer: 1,
      why: 'Invalidation can fail: the app crashes between the two writes, or a slow reader stores an old value after the delete. Without a TTL that copy stays wrong until it is evicted, which may be never.',
    },
    {
      q: 'Valkey or Redis runs with <code>maxmemory</code> set and the default <code>maxmemory-policy</code>. The cache fills up. What happens to the next SET?',
      options: ['It fails with an out-of-memory error', 'The least recently used key is evicted to make room', 'The key closest to expiring is removed first'],
      answer: 0,
      why: 'The default policy is <code>noeviction</code>: reads still work, but writes that add data are refused. A cache should choose an eviction policy such as <code>allkeys-lru</code>.',
    },
  ],
  steps: [
    {
      short: 'Stale',
      chapter: 'setup',
      title: 'The old price, for ever',
      body: [
        'We left the shop with a problem. The price of product A dropped to 19.90 in the database, but the cache still holds 24.90, and every hit on A returns it.',
        'Nothing in this cache ever removes A on its own. A is popular, so it is never the least recently used entry either. The wrong price could stay for days.',
      ],
      callout: { kind: 'warn', text: 'A copy needs a way out: either a time limit, or someone telling the cache that the original changed. This lesson does both.' },
      metrics: { ttl: 'none', window: { v: 'forever', tone: 'bad' }, stale: { v: 1, tone: 'bad' }, db: 30, hit: 95 },
      scene: scene(
        base({ entries: entries('ABCDEFG', { cells: { 0: 'hot', 4: 'gone' } }), panel: info('Price of product A', ['  database      19.90', '! cache         24.90', '# no expiry, no invalidation']) }),
        readLinks,
        [reads()],
      ),
    },
    {
      short: 'TTL',
      chapter: 'solution',
      title: 'Every copy gets a time to live',
      body: [
        'The app now stores each product with a <span class="term">TTL</span> (time to live): how long the copy may be served. In Valkey and Redis that is <code>SET product:A 24.90 EX 60</code>, or <code>EXPIRE</code> on an existing key. When the 60 s run out, the entry <span class="term">expires</span> and is gone.',
        'The next read of A misses, reads 19.90 from the database and stores it with a new 60 s TTL.',
        'A copy can still be wrong, but only until it expires: at most 60 s after it was stored.',
      ],
      callout: { kind: 'tip', text: '<code>SET … EX</code> and <code>EXPIRE</code> set a TTL on a whole key. Per-field hash TTLs (<code>HEXPIRE</code>, covered in Module 02) now let Valkey 9 and Redis 8 expire individual fields inside a hash.' },
      changes: ['~ Entries stored with a 60 s TTL', '~ A expired and reloaded at 19.90', '~ Stale entries 1 → 0', '~ Database 30 → 33 q/s, hit rate 95 → 94.4%'],
      metrics: { ttl: 60, window: 60, stale: 0, db: 33, hit: 94.4 },
      scene: scene(
        base({ entries: entries('ABCDEFG', { cells: { 0: 'hot', 4: 'gone' } }), panel: info('Price of product A', ['  database      19.90', '+ cache         19.90', '# reloaded after it expired']) }),
        { req, toCache, toDb: toDb({ label: 'reload A' }) },
        [reads(0.3, 2.5)],
      ),
    },
    {
      short: 'Lazy',
      chapter: 'technique',
      title: 'An expired entry is never served',
      body: [
        'Expiry does not need a timer per key. Valkey and Redis remove expired keys in two ways.',
        '<b>On access</b>: when a read finds a key past its time, Valkey or Redis deletes it and answers as a miss. <b>In the background</b>: it periodically tests a few random keys that have a TTL and deletes the expired ones. Keys nobody reads again do not pile up.',
        'Here C and F are past their TTL. F was already swept; C goes on the next read or sweep. Neither is ever returned.',
      ],
      changes: ['~ C expired, not yet removed', '− F removed by the background sweep', '~ Panel: how expired keys are removed'],
      metrics: { ttl: 60, window: 60, stale: 0, db: 33, hit: 94.4 },
      scene: scene(
        base({
          entries: entries('ABCDEFG', { cells: { 2: 'dim', 4: 'gone', 5: 'gone' } }),
          panel: info('Valkey & Redis: removing expired keys', ['  read finds it expired → delete', '  sweep: sample keys with a TTL', '+ expired keys are never served', '# TTL product:A → seconds left']),
        }),
        readLinks,
        [reads()],
      ),
    },
    {
      short: 'Pick a TTL',
      chapter: 'tradeoff',
      title: 'Short TTLs are fresh and expensive',
      body: [
        'Marketing wants price changes live within seconds, so the team tries a 5 s TTL.',
        'Expiry cannot tell a changed price from an unchanged one. Each of the 200 popular products is now reloaded every 5 s, whether it changed or not: 40 extra reads a second. Database load more than doubles, from 33 to 70.',
        'Long TTLs save the database, but serve old data longer. No TTL setting gives both freshness and low load.',
      ],
      callout: { kind: 'insight', text: 'All numbers here are illustrative: 600 req/s, 200 popular products, each reloaded once per TTL, on top of 30 q/s of ordinary misses.' },
      changes: ['~ TTL 60 → 5 s', '~ Panel: TTL against load', '~ Database 33 → 70 q/s, hit rate 94.4 → 88.3%'],
      metrics: { ttl: 5, window: 5, stale: 0, db: { v: 70, tone: 'warn' }, hit: 88.3 },
      scene: scene(
        base({
          db: db({ load: 0.18 }),
          entries: entries('ABCDEFG', { cells: { 0: 'dim', 3: 'dim', 4: 'gone', 6: 'dim' } }),
          panel: info('TTL against load (illustrative)', ['  TTL    stale up to   database', '  1 s    1 s          230 q/s', '> 5 s    5 s           70 q/s', '  60 s   60 s          33 q/s', '  5 min  5 min         31 q/s']),
        }),
        readLinks,
        [reads(0.12, 3)],
      ),
    },
    {
      short: 'Invalidate',
      chapter: 'solution',
      title: 'Delete the copy when the price changes',
      body: [
        'Instead of waiting for expiry, tell the cache. When the admin changes a price, the app first updates the database, then deletes the key: <code>DEL product:A</code>. This is <span class="term">invalidation</span>.',
        'The next read of A misses and loads 19.90, the same cache-aside path as any miss. Only changed products are reloaded, so the TTL can go back to 60 s.',
        'A price is now stale only for the moment between the database write and the delete.',
      ],
      changes: ['+ Admin changes prices through the app', '+ App deletes A after the database write', '~ TTL 5 → 60 s', '~ Stale for up to 5 s → under 1 s', '~ Database 70 → 33 q/s, hit rate 88.3 → 94.4%'],
      metrics: { ttl: 60, window: { v: '< 1 s', tone: 'good' }, stale: 0, db: 33, hit: 94.4 },
      scene: scene(
        base({
          admin: admin(),
          entries: entries('ABCDEFG', { cells: { 0: 'gone', 4: 'gone' } }),
          panel: info('On a price change', ['  1. UPDATE products … 19.90', '  2. DEL product:A', '+ next read of A: miss → 19.90']),
        }),
        { req, toCache, toDb: toDb({ label: 'write, miss' }), edit, inval: inval('DEL A') },
        [reads(), write, tell()],
      ),
    },
    {
      short: 'Delete',
      chapter: 'technique',
      title: 'Delete the key, do not overwrite it',
      body: [
        'Why not store the new price in the cache instead of deleting it? Because two writes can cross.',
        'Two admins change A at once. Each app server writes the database, then sets the cache. The database ends at 19.90, but the SETs arrive in the other order and the cache ends at 22.00. It stays wrong until the entry expires.',
        'A delete carries no value, so its order does not matter. Whoever deletes last, the next reader loads what the database holds.',
      ],
      changes: ['~ Panel: two writers that set the cache', '~ A reloaded at 19.90 after the delete'],
      metrics: { ttl: 60, window: { v: '< 1 s', tone: 'good' }, stale: 0, db: 33, hit: 94.4 },
      scene: scene(
        base({
          admin: admin(),
          entries: entries('ABCDEFG', { cells: { 0: 'hot', 4: 'gone' } }),
          panel: info('If writers SET the cache instead', ['  1  W1  database A = 22.00', '  2  W2  database A = 19.90', '  3  W2  SET A 19.90', '! 4  W1  SET A 22.00', '! database 19.90, cache 22.00']),
        }),
        { req, toCache, toDb: toDb({ label: 'write, miss' }), edit, inval: inval('DEL A') },
        [reads(), write, tell()],
      ),
    },
    {
      short: 'Race',
      chapter: 'problem',
      title: 'A slow reader can put the old price back',
      body: [
        'Deleting still leaves one race. A reader misses on A and reads 24.90 from the database. Before it stores that, the admin’s change lands: database 19.90, then <code>DEL</code>. Then the reader’s late SET puts 24.90 back.',
        'Nothing will delete it again. The stale copy lives until its TTL runs out.',
        'The window is narrow, a read that overlaps a write, but at 600 requests a second it will happen sooner or later. A crash between the database write and the delete leaves the same result.',
      ],
      callout: { kind: 'tip', text: 'Keep a TTL even when you invalidate. It is the backstop that bounds every copy invalidation misses: here, 60 s at worst.' },
      changes: ['~ A stale again: 24.90 stored after the delete', '~ Panel: the read that crossed a write', '~ Stale entries 0 → 1', '~ Stale for up to: under 1 s → 60 s'],
      metrics: { ttl: 60, window: { v: 60, tone: 'warn' }, stale: { v: 1, tone: 'bad' }, db: 33, hit: 94.4 },
      scene: scene(
        base({
          admin: admin(),
          entries: entries('ABCDEFG', { cells: { 0: 'hot', 4: 'gone' } }),
          panel: info('Reader R crosses writer W', ['  1  R  miss A, reads 24.90', '  2  W  database A = 19.90', '  3  W  DEL product:A', '! 4  R  SET A 24.90 EX 60', '! stale until the TTL runs out']),
        }),
        { req, toCache, toDb: toDb({ label: 'write, miss' }), edit, inval: inval('DEL A') },
        [reads(0.2, 2.5), write, tell()],
      ),
    },
    {
      short: 'Write-through',
      chapter: 'technique',
      title: 'Write-through: write the cache too',
      body: [
        'Another approach is <span class="term">write-through</span>: every write goes to the database and the cache together. The app can do both, or a cache can write the database for you. A read right after a change hits, with the new price. Keep the <code>EX</code>: a plain SET removes the key’s TTL.',
        'It costs a cache write on every change, even for products nobody views, and the cache fills with them. Done by two app servers at once, the two writes can still cross as in step 6.',
        'That is why a common choice is cache-aside reads, delete on write, and a TTL behind both.',
      ],
      changes: ['~ App sends the new value instead of DEL', '− Race panel', '+ Write-through panel', '~ Stale entries 1 → 0', '~ Stale for up to 60 s → under 1 s'],
      metrics: { ttl: 60, window: { v: '< 1 s', tone: 'good' }, stale: 0, db: 33, hit: 94.4 },
      scene: scene(
        base({
          admin: admin(),
          entries: entries('ABCDEFG', { cells: { 0: 'hot', 4: 'gone' } }),
          panel: info('Write-through', ['  1. UPDATE products … 19.90', '  2. SET product:A 19.90 EX 60', '+ next read of A: hit, 19.90', '# every write costs a cache write']),
        }),
        { req, toCache, toDb: toDb({ label: 'write, miss' }), edit, inval: inval('SET A') },
        [reads(), write, tell('repl')],
      ),
    },
    {
      short: 'Eviction',
      chapter: 'tradeoff',
      title: 'Eviction is not expiry',
      body: [
        'Memory still runs out. To store H, the full cache <em>evicts</em> its least recently used entry, D: a copy that was still correct, removed only to make room. Expiry removes a copy because it is too old.',
        'In Valkey and Redis, <code>maxmemory</code> caps memory and <code>maxmemory-policy</code> picks the victim: <code>allkeys-lru</code> or <code>allkeys-lfu</code>. Any <code>volatile-*</code> policy evicts only keys with a TTL. Redis 8.6+ also adds <code>allkeys-lrm</code> and <code>volatile-lrm</code> (Least Recently Modified), evicting oldest-written keys regardless of reads.',
        'The default is <code>noeviction</code>: when memory is full, writes fail with an out-of-memory error. Set a policy for a cache.',
      ],
      callout: { kind: 'tip', text: 'In both Valkey and Redis, <code>INFO stats</code> counts them apart: <code>expired_keys</code> and <code>evicted_keys</code>. Many evictions mean the cache is too small, not that the TTL is too short.' },
      changes: ['+ H cached', '− D evicted to make room', '~ Panel: Valkey & Redis memory settings', '− Write-through flow'],
      metrics: { ttl: 60, window: { v: '< 1 s', tone: 'good' }, stale: 0, db: 33, hit: 94.4 },
      scene: scene(
        base({
          admin: admin(),
          cache: cache({ sub: 'full' }),
          entries: entries('ABCDHFG', { cells: { 3: 'gone', 4: 'hot' } }),
          panel: info('Valkey & Redis memory settings', ['  maxmemory 100mb', '+ maxmemory-policy allkeys-lru', '# default policy: noeviction', '# → full cache refuses writes']),
        }),
        { req, toCache, toDb: toDb(), edit },
        [reads()],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Keeping copies right',
      body: [
        '<ul class="takeaways"><li>A TTL bounds how long a copy can be wrong: at most the TTL after it was stored.</li><li>Valkey and Redis never serve an expired key: they remove it on access, or in a background sweep.</li><li>Short TTLs are fresh but reload everything: the database pays for changes that never happened.</li><li>Invalidate on write: update the database, then delete the key. Delete, do not overwrite.</li><li>A slow reader or a crash can still leave a stale copy, so keep a TTL as the backstop.</li><li>Eviction makes room and expiry removes old copies. In Valkey and Redis, choose a <code>maxmemory-policy</code>.</li></ul>',
      ],
      callout: { kind: 'next', text: 'Next up: <b>Read-Through, Write-Behind &amp; Refresh-Ahead</b>. Who owns talking to the database when cache-aside is not enough?' },
      metrics: { ttl: 60, window: { v: '< 1 s', tone: 'good' }, stale: 0, db: 33, hit: 94.4 },
      scene: scene(
        base({
          admin: admin(),
          entries: entries('ABCDHFG', { cells: { 0: 'hot', 3: 'gone' } }),
          panel: info('Price of product A', ['  database      19.90', '+ cache         19.90', '# TTL 60 s, deleted on write']),
        }),
        { req, toCache, toDb: toDb({ label: 'write, miss' }), edit, inval: inval('DEL A') },
        [reads(), write, tell()],
      ),
    },
  ],
};
