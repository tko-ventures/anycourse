import { box, log, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// The cast: shoppers, two of the shop's 40 app servers (the product page), a cache of
// three servers in the middle and the database to the right. Product A is the sale's
// headline product; it lives on cache 1. Every step is a small change to these.
const shoppers = (o = {}) => box(75, 260, 'Shoppers', { icon: 'users', tone: 'orange', sub: 'browsers', ...o });
const app = (n, o = {}) => box(255, n === 1 ? 140 : 380, 'Product page', { icon: 'service', tone: 'blue', sub: `app server ${n}`, ...o });
const db = (o = {}) => box(705, 260, 'Database', { icon: 'db', tone: 'violet', sub: 'products', ...o });
const cache = (o = {}) => zone(490, 260, 240, 160, 'Cache', { tone: 'teal', sub: '3 servers', ...o });
// One row per cache server; each cell is one cached product, the letter is the product.
const server = (n, keys, o = {}) => log(495, 188 + 40 * n, `cache ${n}`, { slots: 3, to: keys.length, keys, offsets: false, tone: 'teal', ...o });
const KEYS = { 1: ['A', 'D'], 2: ['B', 'E'], 3: ['C', 'F'] };
// the three cache servers; `o[n]` overrides one of them
const servers = (o = {}) => Object.fromEntries([1, 2, 3].map((n) => [`s${n}`, server(n, o[n]?.keys ?? KEYS[n], o[n] ?? {})]));

// A whole scene: the cast, with overrides per node, plus any extra nodes (a panel).
const world = ({ a1 = {}, a2 = {}, d = {}, s = {}, extra = {} } = {}) => ({
  shoppers: shoppers(),
  app1: app(1, a1),
  app2: app(2, a2),
  cache: cache(),
  ...servers(s),
  db: db(d),
  ...extra,
});

const links = ({ d1 = {}, d2 = {}, c1 = {}, c2 = {} } = {}) => ({
  r1: link('shoppers', 'app1'),
  r2: link('shoppers', 'app2'),
  c1: link('app1', 'cache', { fromSide: 'r', fromShift: 12, toSide: 't', toShift: -50, label: 'look up', ...c1 }),
  c2: link('app2', 'cache', { fromSide: 'r', fromShift: -12, toSide: 'b', toShift: -50, ...c2 }),
  d1: link('app1', 'db', { fromSide: 'r', fromShift: -14, toSide: 't', label: 'on a miss', labelAt: 0.88, ...d1 }),
  d2: link('app2', 'db', { fromSide: 'r', fromShift: 14, toSide: 'b', ...d2 }),
});
const red = { tone: 'red' };

// hits: shopper → app → cache and back
const hits = (rate = 1.5) => [
  { path: ['r1', 'c1'], kind: 'query', bounce: true, back: 'ack', rate },
  { path: ['r2', 'c2'], kind: 'query', bounce: true, back: 'ack', rate },
];
// misses that each rebuild the page: shopper → app → cache (empty) → app → database
const rebuilds = (kind, rate) => [
  { path: ['r1', 'c1', '-c1', 'd1'], kind, bounce: true, back: 'ack', rate },
  { path: ['r2', 'c2', '-c2', 'd2'], kind, bounce: true, back: 'ack', rate },
];
// one database read from an app server
const dbRead = (id, rate = 0.5) => ({ path: [id], kind: 'query', bounce: true, back: 'ack', rate });

const top = (title, lines) => ({ info: panel(520, 58, title, lines, { w: 300 }) });

const replicaScene = scene(
  world({
    s: { 1: { keys: ['A1', 'D'] }, 2: { keys: ['A2', 'B', 'E'] }, 3: { keys: ['A3', 'C', 'F'] } },
    extra: top('Three copies of A', ['A#1 → cache 1    33,333 a second', 'A#2 → cache 2    33,333 a second', 'A#3 → cache 3    33,333 a second', '# each reader picks one at random']),
  }),
  links(),
  hits(3),
);

export default {
  id: 'stampedes',
  title: 'Stampedes & Hot Keys',
  summary: 'When a popular entry expires, or one key gets most of the traffic, the cache can make things worse.',
  minutes: 12,
  // deliberate: 'timeouts' has no number (cache 1's queue grows without end); step 11 replaces A with its copy A1
  checks: { ignore: ['metric-shape@metrics', 'continuity@step 11'] },
  level: 'intermediate',
  metrics: [
    { key: 'traffic', label: 'Traffic', unit: 'req/s' },
    { key: 'burst', label: 'Rebuilds at once', better: 'lower' },
    { key: 'held', label: 'Waiting on rebuild', better: 'lower' },
    { key: 'slowest', label: 'Slowest read', unit: 's', better: 'lower' },
    { key: 'busiest', label: 'Busiest cache', unit: '%', better: 'lower' },
  ],
  legend: [
    ['query', 'request'],
    ['ack', 'response'],
    ['dup', 'repeated rebuild'],
    ['meta', 'lock'],
    ['fail', 'timed out'],
  ],
  goals: [
    { text: 'What a cache stampede is, and why it lasts far longer than the gap that caused it', step: 2 },
    { text: 'Single-flight inside one app server, and a lock in the cache for the whole fleet', step: 4 },
    { text: 'Serving the old copy while one refresh runs, and refreshing early at random (XFetch)', step: 6 },
    { text: 'Why keys filled together expire together, and how jitter spreads them', step: 8 },
    { text: 'Hot keys: an in-process cache, or copies of the key on several servers', step: 11 },
  ],
  quiz: [
    {
      q: 'All 40 app servers wrap their cache misses in single-flight. Product A expires. How many times is A rebuilt from the database?',
      options: ['Once: single-flight covers the whole fleet', 'About 40: once per app server', 'About 800: single-flight only helps hits'],
      answer: 1,
      why: 'Single-flight shares one call among the requests <em>inside one process</em>. Each app server still makes its own read, so 40 servers make 40. A lock in the cache brings it down to one.',
    },
    {
      q: 'A job fills the cache with 1,000 products at 09:00, all with a 300 s TTL, and every key has a lock. What happens at 09:05?',
      options: ['Nothing: the locks keep each key to one rebuild', 'The cache evicts them a few at a time, so load stays smooth', '1,000 rebuilds start at once; random TTLs would spread them'],
      answer: 2,
      why: 'A lock stops many rebuilds of <em>one</em> key. Here 1,000 different keys expire in the same second, so the database still gets 1,000 rebuilds at once. Jitter makes them expire at different times.',
    },
    {
      q: 'Product A gets 100,000 requests a second and its cache server is at 117% while the other two sit at 17%. Which change helps?',
      options: ['Keep A in each app server’s memory for a second', 'Add a fourth cache server to the cache', 'Shorten A’s TTL so it is refreshed more often'],
      answer: 0,
      why: 'Every request for A goes to the one server that owns A, however many servers there are. Serving A from app memory (or from copies on several servers) takes that load off it. A shorter TTL only adds rebuilds.',
    },
    {
      q: 'With XFetch, a request finds A still cached, but the formula fires. What does that request do?',
      options: ['Deletes A, so that the next request rebuilds it', 'Rebuilds A now, while others keep reading the old copy', 'Takes a lock and waits for another server to rebuild A'],
      answer: 1,
      why: 'XFetch refreshes <em>before</em> expiry: the one request that draws an early time rebuilds A and writes it back, and everyone else keeps hitting the copy that is still there. No lock, no miss.',
    },
  ],
  steps: [
    {
      short: 'Sale',
      chapter: 'setup',
      title: 'A sale, and one product everyone wants',
      body: [
        'The shop has grown. 40 app servers (two are drawn) serve the product page, and the cache is spread over three servers. Each key lives on one of them: product A on cache 1.',
        'Product A, the sale’s headline, gets 4,000 of the 20,000 requests a second. Its cached page has a 300 s TTL. Rebuilding it takes 200 ms of database work.',
        'All numbers here are illustrative. Each cache server can answer about 100,000 requests a second, so cache 1 is at 9%.',
      ],
      metrics: { traffic: 20000, burst: null, held: null, slowest: 0.2, busiest: 9 },
      scene: scene(
        world({ extra: top('Product A (illustrative)', ['requests   4,000 a second', 'TTL        300 s', 'rebuild    200 ms of DB work']) }),
        links(),
        hits(),
      ),
    },
    {
      short: 'Stampede',
      chapter: 'problem',
      title: 'A expires, and 800 requests rebuild it',
      body: [
        'At 09:05:00, A’s TTL runs out. Until the first rebuild lands 200 ms later, every request for A misses. That is 4,000 a second × 0.2 s: about 800 requests, each rebuilding the same page.',
        'This is a <span class="term">cache stampede</span>: many requests miss on one popular key at once, and all go to the database. It is also called a dogpile or a thundering herd.',
        'The database runs 8 queries at a time here, so 800 rebuilds take about 20 s. Every other product’s misses wait behind them.',
      ],
      callout: { kind: 'insight', text: 'The stampede’s size is request rate × rebuild time. A popular key with a slow rebuild is the worst case, and a busy database makes the rebuild slower still.' },
      changes: ['− A expired from cache 1', '+ 800 rebuilds of A at the database', '~ Database overloaded', '~ Slowest read 0.2 → 20 s'],
      metrics: { traffic: 20000, burst: { v: 800, tone: 'bad' }, held: { v: 800, tone: 'bad' }, slowest: { v: 20, tone: 'bad' }, busiest: 9 },
      scene: scene(
        world({
          s: { 1: { cells: { 0: 'gone' } } },
          d: { load: 1, state: 'hot', sub: '800 queued' },
          extra: top('While A is missing (200 ms)', ['! 4,000/s × 0.2 s = 800 misses', '! 800 rebuilds of one page', '# the DB runs 8 at a time']),
        }),
        links({ d1: red, d2: red }),
        rebuilds('dup', 3),
      ),
    },
    {
      short: 'Single-flight',
      chapter: 'solution',
      title: 'One rebuild per key in each app server',
      body: [
        'The first fix lives in the app. If a rebuild of A is already running in the same process, a request that misses on A waits for it and shares its result. This is <span class="term">single-flight</span>, or request coalescing.',
        'Each app server now sends one rebuild, not 20. But there are 40 app servers, so 40 rebuilds still arrive together. That is about 1 s of database work, and reads of other products wait up to 1 s.',
      ],
      callout: { kind: 'tip', text: 'Go ships it as <code>golang.org/x/sync/singleflight</code>: <code>Group.Do(key, fn)</code> runs one call of <code>fn</code> per key at a time. Duplicate callers wait and get the same result.' },
      changes: ['+ Single-flight in each app server', '~ Rebuilds 800 → 40, one per app server', '~ Slowest read 20 → 1 s'],
      metrics: { traffic: 20000, burst: { v: 40, tone: 'warn' }, held: 800, slowest: { v: 1, tone: 'warn' }, busiest: 9 },
      scene: scene(
        world({
          s: { 1: { cells: { 0: 'gone' } } },
          a1: { tags: [tag('1 rebuild, rest wait', 'teal')] },
          a2: { tags: [tag('1 rebuild, rest wait', 'teal')] },
          d: { load: 0.7, sub: '40 rebuilds' },
          extra: top('Go: singleflight.Group', ['v, err, shared := g.Do("A", load)', '# one call of load per key at once', '# callers that join get the same v']),
        }),
        links(),
        [...hits(1), dbRead('d1'), dbRead('d2')],
      ),
    },
    {
      short: 'Lock',
      chapter: 'solution',
      title: 'A lock in the cache: one rebuild for the fleet',
      body: [
        'For one rebuild, the app servers must agree, and the cache is what they share. On a miss, each runs <code>SET lock:A &lt;token&gt; NX PX 2000</code> in Valkey or Redis. <code>NX</code> sets the key only if missing, so one gets <code>OK</code> and rebuilds A.',
        'The others get nothing back, wait 50 ms and look again. <code>PX 2000</code> ends the lock after 2 s if its holder crashes. A random token ensures a holder deletes only its own lock. Valkey 9.2+ and Redis 8.4+ add <code>DELEX</code> (<code>DELEX lock:A IFEQ &lt;token&gt;</code>) to delete it conditionally in one command without a Lua script.',
      ],
      callout: { kind: 'insight', text: 'Facebook’s memcache does this with <b>leases</b>: one token per key every 10 s. On keys prone to thundering herds, peak database load fell from 17K to 1.3K queries a second (Nishtala et al., NSDI 2013).' },
      changes: ['+ Lock key in the cache', '~ Rebuilds 40 → 1', '~ App server 2 waits and retries', '~ Slowest read 1 → 0.2 s'],
      metrics: { traffic: 20000, burst: 1, held: 800, slowest: 0.2, busiest: 9 },
      scene: scene(
        world({
          s: { 1: { cells: { 0: 'gone' } } },
          a1: { tags: [tag('holds the lock', 'green')] },
          a2: { tags: [tag('retries in 50 ms', 'amber')] },
          d: { load: 0.3 },
          extra: top('Lock in the cache', ['> SET lock:A t1 NX PX 2000', '+ app server 1: OK → rebuilds A', '! app server 2: nil → waits 50 ms', '# the lock ends itself after 2 s']),
        }),
        links(),
        [
          { path: ['c1'], kind: 'meta', bounce: true, back: 'meta', rate: 0.5 },
          { path: ['c2'], kind: 'meta', bounce: true, back: 'meta', rate: 1.5 },
          dbRead('d1', 0.6),
        ],
      ),
    },
    {
      short: 'Serve stale',
      chapter: 'technique',
      title: 'Serve the old copy while one refresh runs',
      body: [
        'Waiting 200 ms is still waiting, and 800 requests do it at every expiry. Most shops would rather show a price that is a fraction of a second old.',
        'So the cache keeps A past its TTL. The 300 s TTL now only marks A as due for a refresh; the entry itself stays another 60 s. Whoever gets the lock refreshes A in the background, and every request, the lock holder’s included, gets the old copy at once.',
      ],
      callout: { kind: 'tip', text: 'HTTP has the same idea: <code>Cache-Control: stale-while-revalidate=60</code> (RFC 5861). It lets a cache serve a stale response for up to 60 s while it fetches a fresh one.' },
      changes: ['+ A kept past its TTL, served stale', '~ Lock holder refreshes in the background', '~ Waiting on a rebuild 800 → 0'],
      metrics: { traffic: 20000, burst: 1, held: 0, slowest: 0.2, busiest: 9 },
      scene: scene(
        world({
          s: { 1: { cells: { 0: 'dim' } } },
          a1: { tags: [tag('refreshing A', 'green')] },
          d: { load: 0.3 },
          extra: top('Product A in the cache', ['  due for refresh  09:05:00', '  removed at       09:06:00', '> 09:05:00.1  old copy served', '+ one refresh in the background']),
        }),
        links(),
        [...hits(2), dbRead('d1', 0.6)],
      ),
    },
    {
      short: 'Early',
      chapter: 'technique',
      title: 'Refresh a little early, at random',
      body: [
        'A different fix needs no lock and no stale copy. With <span class="term">probabilistic early expiration</span>, each request may decide, by a small random chance, to refresh A before its TTL runs out.',
        'In XFetch (Vattani, Chierichetti and Lowenstein, VLDB 2015) the chance grows as expiry nears and with the rebuild time. In a small simulation of this example, about 3 requests refreshed A, some 1.4 s before expiry, instead of 800 after it.',
      ],
      callout: { kind: 'insight', text: 'The test pretends “now” is a random moment later. <code>−Δ·β·ln(rand())</code> is a random gap that averages Δ·β, where Δ is the last rebuild time. β defaults to 1; larger refreshes earlier.' },
      changes: ['− Lock and stale copy', '+ Each request may refresh A early', '~ A is never missing', '~ Rebuilds 1 → about 3', '~ Waiting on rebuild 0 → 3'],
      metrics: { traffic: 20000, burst: 3, held: 3, slowest: 0.2, busiest: 9 },
      scene: scene(
        world({
          s: { 1: { cells: { 0: 'hot' } } },
          a1: { tags: [tag('refreshes early', 'green')] },
          d: { load: 0.3 },
          extra: top('XFetch: refresh now if', ['  now − Δ·β·ln(rand()) ≥ expiry', '# Δ  last rebuild time, 200 ms', '# β  eagerness, default 1', '# rand() uniform in (0, 1]']),
        }),
        links(),
        [...hits(2), dbRead('d1', 0.4)],
      ),
    },
    {
      short: 'Together',
      chapter: 'problem',
      title: 'Keys filled together expire together',
      body: [
        'Every fix so far limits the rebuilds of <em>one</em> key. But at 09:00, as the sale went live, a job filled the cache with 1,000 sale products, all with a 300 s TTL.',
        'Say every key has a lock and serves its old copy, as in step 5. At 09:05:00 all 1,000 expire together. One rebuild each is still 1,000 rebuilds: at 8 at a time, about 25 s of database work. Shoppers get old copies, but other reads wait 25 s.',
      ],
      callout: { kind: 'warn', text: 'A cache server that restarts empty, or a deploy that flushes the cache, does the same. Everything is refilled at once, so it all expires at once.' },
      changes: ['+ 1,000 keys filled at 09:00', '~ All expire at 09:05:00', '~ Database overloaded again', '~ Slowest read 0.2 → 25 s', '~ Waiting on rebuild 3 → 0: old copies are served'],
      metrics: { traffic: 20000, burst: { v: 1000, tone: 'bad' }, held: 0, slowest: { v: 25, tone: 'bad' }, busiest: 9 },
      scene: scene(
        world({
          s: { 1: { cells: { 0: 'dim', 1: 'dim' } }, 2: { cells: { 0: 'dim', 1: 'dim' } }, 3: { cells: { 0: 'dim', 1: 'dim' } } },
          d: { load: 1, state: 'hot', sub: '1,000 rebuilds' },
          extra: top('Filled at 09:00, TTL 300 s', ['! 09:05:00  1,000 keys expire', '! 1,000 rebuilds × 200 ms', '# 8 at a time → about 25 s']),
        }),
        links({ d1: red, d2: red }),
        [dbRead('d1', 2.5), dbRead('d2', 2.5)],
      ),
    },
    {
      short: 'Jitter',
      chapter: 'solution',
      title: 'Add jitter: a slightly different TTL for each key',
      body: [
        'The fix is to stop the expiries lining up. Each key gets a TTL of 300 s plus or minus up to 10%, picked at random when it is written. This is <span class="term">jitter</span>.',
        'The 1,000 keys now expire between 09:04:30 and 09:05:30, about 17 a second. In the simulation, at most about 11 rebuilds were running at once, and no database read took longer than about 0.33 s.',
      ],
      callout: { kind: 'tip', text: 'Jitter costs nothing and needs no coordination: one random number per write. It suits any batch of keys written together.' },
      changes: ['~ TTL 300 s → 270 to 330 s, random per key', '~ Expiries spread over 60 s', '~ Rebuilds at once 1,000 → about 11', '~ Slowest read 25 → 0.33 s'],
      metrics: { traffic: 20000, burst: 11, held: 0, slowest: 0.33, busiest: 9 },
      scene: scene(
        world({
          s: { 1: { cells: { 1: 'dim' } }, 3: { cells: { 0: 'dim' } } },
          d: { load: 0.4 },
          extra: top('TTL = 300 s ± 10%, random', ['+ expiries 09:04:30 to 09:05:30', '+ about 17 a second', '# simulated peak: 11 at once']),
        }),
        links(),
        [...hits(2), dbRead('d1', 0.6), dbRead('d2', 0.6)],
      ),
    },
    {
      short: 'Hot key',
      chapter: 'problem',
      title: 'One key, one server, too much traffic',
      body: [
        'A TV advert shows product A. Traffic jumps to 150,000 requests a second, and 100,000 of them are for A.',
        'Nothing expires; the trouble is where A lives. Every request for A goes to cache 1, the one server that holds it. Cache 1 must answer 100,000 + 16,667 requests a second, 117% of what it can, while caches 2 and 3 sit at 17%. Requests to cache 1 queue and time out.',
        'A key that gets far more traffic than one server can serve is a <span class="term">hot key</span>. Adding servers does not help: A still lives on one.',
      ],
      callout: { kind: 'tip', text: 'Spotting a hot key no longer relies only on LFU sampling (<code>--hotkeys</code>). Valkey 9.2+ and Redis 8.6+ add native <code>HOTKEYS</code> detection, covered deeply in Module 08.' },
      changes: ['~ Traffic 20,000 → 150,000 req/s', '~ Cache 1 overloaded', '+ Requests to cache 1 time out', '~ Slowest read 0.33 s → timeouts'],
      metrics: { traffic: 150000, burst: 11, held: 0, slowest: { v: 'timeouts', tone: 'bad' }, busiest: { v: 117, tone: 'bad' } },
      scene: scene(
        world({
          s: { 1: { cells: { 0: 'hot' }, badge: { text: 'hot', tone: 'red' } } },
          extra: top('Cache server load (illustrative)', ['! cache 1  A 100,000 + 16,667', '  cache 2  16,667', '  cache 3  16,667', '# each can answer ~100,000/s']),
        }),
        links({ c1: red, c2: red }),
        [
          { paths: [{ path: ['r1', 'c1'], weight: 0.6 }, { path: ['r1', 'c1'], weight: 0.4, kind: 'fail' }], pick: 'weights', kind: 'query', bounce: true, back: 'ack', rate: 3.5 },
          { paths: [{ path: ['r2', 'c2'], weight: 0.6 }, { path: ['r2', 'c2'], weight: 0.4, kind: 'fail' }], pick: 'weights', kind: 'query', bounce: true, back: 'ack', rate: 3.5 },
        ],
      ),
    },
    {
      short: 'Local copy',
      chapter: 'solution',
      title: 'Keep the hot key in the app server’s memory',
      body: [
        'Each app server keeps A in its own memory for 1 s: a small <span class="term">L1 cache</span> in front of the shared one. Requests for A are answered without a network call.',
        'The 40 app servers now ask cache 1 for A 40 times a second in all, not 100,000. Cache 1 drops to 17%, like the others.',
      ],
      callout: { kind: 'warn', text: 'The cost: each app server’s copy can be up to 1 s old, and deleting A in the shared cache does not reach it. Keep it small, short-lived and for hot keys only.' },
      changes: ['+ L1 cache with A in each app server', '~ Cache 1 load 117 → 17%', '~ Slowest read timeouts → 0.2 s'],
      metrics: { traffic: 150000, burst: 11, held: 0, slowest: 0.2, busiest: 17 },
      scene: scene(
        world({
          a1: { tags: [tag('L1: A for 1 s', 'teal')] },
          a2: { tags: [tag('L1: A for 1 s', 'teal')] },
          extra: top('Cache 1 load', ['+ A from app memory, 1 s TTL', '+ 40 app servers → 40 reads/s', '  cache 1  16,667 + 40 a second']),
        }),
        links(),
        [
          { path: ['r1'], kind: 'query', bounce: true, back: 'ack', rate: 3 },
          { path: ['r2'], kind: 'query', bounce: true, back: 'ack', rate: 3 },
          ...hits(0.5),
        ],
      ),
    },
    {
      short: 'Copies',
      chapter: 'solution',
      title: 'Or split the hot key into copies',
      body: [
        'Instead of an L1, another fix keeps A in the shared cache, but under several names: <code>A#1</code>, <code>A#2</code>, <code>A#3</code>. Each name hashes to its own server, so the copies (drawn A1 to A3) land on all three. A reader picks a suffix at random.',
        'Each copy gets a third of A’s traffic, 33,333 requests a second. With its other keys, each server is at 50%. That is more than the L1’s 17%, because every request for A still reaches the cache, but far from 117%.',
      ],
      callout: { kind: 'warn', text: 'The cost: an update to A must now rewrite or delete every copy, and a reader may see an old copy until it does. Check that the suffixed names really land on different servers.' },
      changes: ['− L1 caches: the copies replace them', '+ Copies A#1, A#2, A#3 on all three servers', '~ Busiest cache server 17 → 50%'],
      metrics: { traffic: 150000, burst: 11, held: 0, slowest: 0.2, busiest: { v: 50, tone: 'good' } },
      scene: replicaScene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Popular keys need protecting',
      body: [
        '<ul class="takeaways"><li>When a popular key expires, every request in the rebuild window misses: a stampede of rate × rebuild time.</li><li>Single-flight makes it one rebuild per app server; a lock in the cache makes it one for the fleet.</li><li>Serving the old copy while one refresh runs means nobody waits; XFetch refreshes early, at random, with no lock.</li><li>Keys written together expire together: add jitter to their TTLs.</li><li>A hot key overloads the one server that owns it: keep it in app memory for a moment, or split it into copies.</li></ul>',
      ],
      callout: { kind: 'next', text: 'Next up: <b>2026 Engines: Valkey, Redis 8, Memcached, Dragonfly &amp; Garnet</b>. How modern cache engines scale across multi-core CPUs, and where their architectures and licenses differ.' },
      metrics: { traffic: 150000, burst: 11, held: 0, slowest: 0.2, busiest: { v: 50, tone: 'good' } },
      scene: replicaScene,
    },
  ],
};
