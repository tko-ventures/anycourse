import { box, panel, link, tag, scene } from '../../../engine/kit.js';

// The cast: shoppers → CDN Edge → Product page (40 app servers, 200 threads each) →
// Valkey L2 (3 shards) & Database (provisioned for 1,000 q/s, ceiling ~2,500 q/s),
// plus optional Circuit Breaker and Origin Guard shields.
const shoppers = (o = {}) => box(84, 92, 'Shoppers', { icon: 'users', tone: 'orange', sub: '20,000 req/s', ...o });
const cdn = (o = {}) => box(84, 260, 'CDN Edge', { icon: 'globe', tone: 'teal', sub: 'edge proxy', ...o });
const app = (o = {}) => box(294, 180, 'Product page', { icon: 'service', tone: 'blue', sub: '40 servers', ...o });
const breaker = (o = {}) => box(524, 92, 'Circuit Breaker', { icon: 'shield', tone: 'amber', sub: 'OPEN · <1 ms', ...o });
const guard = (o = {}) => box(524, 274, 'Origin Guard', { icon: 'shield', tone: 'amber', sub: 'limit 2,000 q/s', ...o });
const valkey = (o = {}) => box(726, 92, 'Valkey L2', { icon: 'layers', tone: 'teal', sub: '3 shards', ...o });
const db = (o = {}) => box(726, 274, 'Database', { icon: 'db', tone: 'violet', sub: '~2,500 q/s max', ...o });
const info = (title, lines, o = {}) => panel(404, 424, title, lines, { w: 460, ...o });

const ingressLinks = ({ s2c = {}, c2a = {} } = {}) => ({
  s2c: link('shoppers', 'cdn', { fromSide: 'b', toSide: 't', label: 'GET', ...s2c }),
  c2a: link('cdn', 'app', { fromSide: 'r', toSide: 'l', ...c2a }),
});

const directCacheLink = (o = {}) => ({
  a2v: link('app', 'valkey', { fromSide: 'r', fromShift: -12, toSide: 'l', label: '95% hit · 1 ms', labelAt: 0.5, ...o }),
});

const breakerCacheLinks = ({ a2b = {}, b2v = {} } = {}) => ({
  a2b: link('app', 'breaker', { fromSide: 'r', fromShift: -12, toSide: 'l', label: 'circuit check', labelAt: 0.5, ...a2b }),
  b2v: link('breaker', 'valkey', { fromSide: 'r', toSide: 'l', ...b2v }),
});

const directDbLink = (o = {}) => ({
  a2d: link('app', 'db', { fromSide: 'r', fromShift: 12, toSide: 'l', label: '5% miss · 1,000 q/s', labelAt: 0.5, ...o }),
});

const guardDbLinks = ({ a2g = {}, g2d = {} } = {}) => ({
  a2g: link('app', 'guard', { fromSide: 'r', fromShift: 12, toSide: 'l', label: '20k q/s', labelAt: 0.5, ...a2g }),
  g2d: link('guard', 'db', { fromSide: 'r', toSide: 'l', ...g2d }),
});

const protectedScene = scene(
  {
    shoppers: shoppers(),
    cdn: cdn({ sub: 'stale-if-error', tags: [tag('16.6k/s served stale', 'green')] }),
    app: app({ load: 0.08, tags: [tag('1k/s degraded', 'amber')] }),
    breaker: breaker({ sub: 'OPEN · <1 ms', tags: [tag('cache bypassed', 'amber')] }),
    guard: guard({ sub: 'limit 2,000 q/s', tags: [tag('400/s shed fast', 'amber')] }),
    valkey: valkey({ state: 'down', tags: [tag('warming up', 'red')] }),
    db: db({ load: 0.78, tags: [tag('2,000 q/s healthy', 'green')] }),
    info: info('Origin protection active (98% availability)', [
      '+ CDN stale-if-error=600: 16,600 req/s cached',
      '+ App degraded summary:    1,000 req/s (no reviews)',
      '+ Origin Guard DB budget:  2,000 q/s (checkout safe)',
      '# only 400 req/s (2%) heavy search sheds cleanly',
    ]),
  },
  {
    ...ingressLinks({ s2c: { label: '20k/s' }, c2a: { label: '3.4k/s', style: 'dashed' } }),
    ...breakerCacheLinks({ a2b: { label: 'OPEN', tone: 'amber' }, b2v: { style: 'off' } }),
    ...guardDbLinks({ a2g: { label: '2.4k/s', labelAt: 0.5 }, g2d: { label: '2k/s', tone: 'green' } }),
  },
  [
    { path: ['s2c'], kind: 'query', bounce: true, back: 'http', rate: 2.6 },
    { path: ['s2c', 'c2a'], kind: 'query', bounce: true, back: 'meta', rate: 0.7 },
    { path: ['s2c', 'c2a', 'a2g', 'g2d'], kind: 'query', bounce: true, back: 'ack', rate: 1.0 },
    { path: ['c2a', 'a2g'], kind: 'query', bounce: true, back: 'fail', rate: 0.35 },
  ],
);

export default {
  id: 'failure-modes-resilience',
  title: 'Cache Avalanches, Circuit Breakers & Origin Protection',
  summary: 'Why a stalled cache freezes app threads, how circuit breakers fail fast, and how to save the database.',
  minutes: 10,
  level: 'intermediate',
  metrics: [
    { key: 'appThreadsFree', label: 'App threads free', unit: '%', better: 'higher' },
    { key: 'dbLoad', label: 'Database load', unit: 'q/s', better: 'lower' },
    { key: 'errorPct', label: 'Error rate', unit: '%', better: 'lower' },
    { key: 'availability', label: 'Availability', unit: '%', better: 'higher' },
  ],
  legend: [
    ['query', 'request'],
    ['http', 'HTTP / CDN response'],
    ['ack', 'cache / DB reply'],
    ['dup', 'retry storm'],
    ['meta', 'probe / degraded'],
    ['fail', 'timeout / 503'],
  ],
  goals: [
    { text: 'Why a gray failure on one cache shard exhausts every app thread', step: 2 },
    { text: 'Stopping thread pileups with tight timeouts and a circuit breaker', step: 4 },
    { text: 'How a cache avalanche and retry storm overwhelm the database', step: 6 },
    { text: 'Origin protection with load shedding, stale-if-error, and fallbacks', step: 9 },
  ],
  quiz: [
    {
      q: 'One of three Valkey L2 shards silently drops packets with a 30 s client read timeout. Why does uncached checkout on the same app servers crash too?',
      options: [
        'Each server’s 200 worker threads pile up waiting 30 s on dead cache sockets, leaving zero threads for checkout',
        'Valkey Cluster automatically pauses all uncached SQL writes in the database until shard 1 rejoins the cluster',
        'CDN Edge immediately drops POST /checkout traffic whenever any backend cache shard misses a single health ping',
        'Every uncached checkout query waits for Valkey shard 1 to warm a cold key before committing SQL',
      ],
      answer: 0,
      why: 'Slow or blackholed cache reads hold app worker threads hostage until the socket timeout expires. Once all 200 threads per server stall on hung Valkey sockets, uncached checkout requests cannot get a thread.',
    },
    {
      q: 'You cut the cache read timeout from 30 s to 50 ms, yet heavy traffic still saturates client pools and adds 50 ms stalls to errored requests. Why add a fast-open circuit breaker?',
      options: [
        'A circuit breaker automatically copies hot keys from Database into Valkey L2 while shard 1 is unreachable',
        'An open circuit breaker queues cache reads in app memory for up to 5 s until shard 1 responds again',
        'After consecutive timeouts, an open breaker fails fast in under 1 ms without opening dead sockets to Valkey',
        'An open circuit breaker retries shard 1 immediately on a fresh socket so packet loss never fails reads',
      ],
      answer: 2,
      why: 'Short timeouts cap each stall at 50 ms, but still waste 50 ms and connection slots on every request. An open circuit breaker rejects cache calls in <1 ms and uses periodic half-open probes to detect recovery.',
    },
    {
      q: 'A power outage wipes all three Valkey L2 shards, sending 20,000 req/s directly to a Database built for 1,000 q/s. Blind client retries triple load to 60,000 q/s. Why do exponential backoff and jitter alone still fail to restore Database?',
      options: [
        'Backoff keeps retrying failed calls in background threads, raising queue depth higher',
        'Removing retry amplification leaves 20,000 q/s, still 8× over the 2,500 q/s ceiling',
        'Jitter forces every shopper browser to reconnect simultaneously every 60 seconds in one wave',
        'CDN Edge ignores backoff headers and replays failed POST requests onto Valkey L2 shards',
      ],
      answer: 1,
      why: 'Stopping blind retries with backoff and jitter removes the 3× retry multiplier, cutting 60,000 q/s down to 20,000 q/s. Because Database saturates past ~2,500 q/s, you also need load shedding and edge fallbacks.',
    },
    {
      q: 'During a full Valkey L2 outage, which combination restores core browsing and checkout without crushing Database?',
      options: [
        'Wait for Valkey L2 to warm up while blocking catalog pages at CDN Edge and shedding checkout first',
        'Add exponential backoff with full jitter on client retries and fail open all breakers straight to Database',
        'Raise Database max_connections to 20,000 so Product page misses queue inside Postgres without 503 errors',
        'Cap DB admissions at ~2,000 q/s via Origin Guard, return degraded summaries, and serve CDN stale-if-error',
      ],
      answer: 3,
      why: 'Origin Guard load shedding keeps Database healthy at ~2,000 q/s for checkout and critical writes, degraded fallbacks avoid expensive joins, and RFC 5861 <code>stale-if-error</code> lets CDN Edge serve warm catalog pages during 503s.',
    },
  ],
  steps: [
    {
      short: 'Healthy',
      chapter: 'setup',
      title: 'At 95% hit rate, the database handles only 1,000 q/s',
      body: [
        'Our shop serves 20,000 req/s through CDN Edge to 40 Product page app servers, each with 200 worker threads (500 req/s per server).',
        'Valkey L2 answers 95% of lookups in 1 ms, leaving only 1,000 q/s of misses (5%) for Database. At ~4 ms average request time, only 2 of 200 threads per server stay busy (99% free).',
        'Database is provisioned comfortably for 1,000 q/s normal load with a hard ceiling near 2,500 q/s.',
      ],
      callout: {
        kind: 'tip',
        text: 'Traffic, thread pools, and capacities here are illustrative. Once you size Database for a 95% cache hit rate, the cache is critical infrastructure, not optional.',
      },
      metrics: { appThreadsFree: 99, dbLoad: 1000, errorPct: 0, availability: 100 },
      scene: scene(
        {
          shoppers: shoppers(),
          cdn: cdn(),
          app: app({ load: 0.05 }),
          valkey: valkey({ load: 0.25, tags: [tag('95% hit · 1 ms', 'green')] }),
          db: db({ load: 0.4, tags: [tag('1,000 q/s normal', 'green')] }),
          info: info('Healthy baseline (illustrative)', [
            '  Traffic      20,000 req/s (500/s per server)',
            '+ Valkey L2    95% hit (19,000 req/s @ 1 ms)',
            '+ Database     5% miss (1,000 q/s; max ~2,500)',
            '# App pool     2/200 threads busy (99% free)',
          ]),
        },
        { ...ingressLinks(), ...directCacheLink(), ...directDbLink() },
        [
          {
            paths: [
              { path: ['s2c', 'c2a', 'a2v'], weight: 0.95, back: 'http' },
              { path: ['s2c', 'c2a', 'a2d'], weight: 0.05, back: 'http' },
            ],
            pick: 'weights',
            kind: 'query',
            bounce: true,
            rate: 3.2,
          },
        ],
      ),
    },
    {
      short: 'Gray failure',
      chapter: 'problem',
      title: 'A hanging cache is worse than a dead cache',
      body: [
        'One of three Valkey L2 shards suffers silent packet loss: a <span class="term">gray failure</span> where a node stops answering without closing sockets.',
        'Without a TCP reset, the app client waits the full 30 s <span class="term">socket timeout</span> (how long a reader blocks waiting on a quiet socket).',
        'By <span class="term">Little’s Law</span> (concurrency = rate × wait time), 167 × 30 = 5,010 threads are needed. All 200 threads fill in 1.2 s, crashing checkout too.',
      ],
      callout: {
        kind: 'warn',
        text: 'A dead cache refuses TCP connections in under 1 ms. A blackholed cache holds every worker thread hostage until the socket timeout expires.',
      },
      changes: [
        '~ Valkey L2 shard 1 packet loss hangs reads (30 s timeout)',
        '~ App threads free 99 → 0% (checkout stalled)',
        '~ Database load 1,000 → 0 q/s (callers stuck before DB)',
        '~ Error rate 0 → 100%, Availability 100 → 0%',
      ],
      metrics: {
        appThreadsFree: { v: 0, tone: 'bad' },
        dbLoad: 0,
        errorPct: { v: 100, tone: 'bad' },
        availability: { v: 0, tone: 'bad' },
      },
      scene: scene(
        {
          shoppers: shoppers(),
          cdn: cdn(),
          app: app({ load: 1, state: 'hot', tags: [tag('0/200 threads free', 'red')] }),
          valkey: valkey({ load: 1, state: 'hot', tags: [tag('shard 1 hangs 30 s', 'red')] }),
          db: db({ load: 0, state: 'dim' }),
          info: info('Gray failure: Little’s Law pileup', [
            '! 1/3 traffic to shard 1 = 167 req/s per server',
            '! 167 req/s × 30 s timeout = 5,010 threads needed',
            '! 200 worker threads fill in 1.2 s → 0% free',
            '# uncached checkout dies waiting for a thread',
          ]),
        },
        {
          ...ingressLinks({ c2a: { tone: 'red', label: 'stalled' } }),
          ...directCacheLink({ style: 'fail', label: '30 s hang', labelAt: 0.26 }),
          ...directDbLink({ style: 'off', label: 'no free threads' }),
        },
        [
          { path: ['s2c', 'c2a'], kind: 'query', bounce: true, back: 'fail', rate: 2.8 },
          { path: ['a2v'], kind: 'fail', rate: 2.4 },
        ],
      ),
    },
    {
      short: '50 ms cap',
      chapter: 'solution',
      title: 'Cut cache timeouts to milliseconds so threads never pile up',
      body: [
        'Lower the Valkey connect and read socket timeout from 30 s to 50 ms (typical tight cache budgets are 20–50 ms).',
        'Hung calls to shard 1 now abort 600× sooner. Only 167 × 0.05 = 8.4 threads per server stall on timeouts, lifting App threads free to 95%.',
        'Healthy shards and uncached checkout resume (667 q/s DB misses, 67% availability), though shard 1 still burns 50 ms and sockets on every lookup.',
      ],
      changes: [
        '~ Cache socket timeout 30 s → 50 ms',
        '~ App threads free 0 → 95%, Database load 0 → 667 q/s',
        '~ Error rate 100 → 33%, Availability 0 → 67%',
      ],
      metrics: {
        appThreadsFree: 95,
        dbLoad: 667,
        errorPct: { v: 33, tone: 'warn' },
        availability: { v: 67, tone: 'warn' },
      },
      scene: scene(
        {
          shoppers: shoppers(),
          cdn: cdn(),
          app: app({ load: 0.12, tags: [tag('190/200 threads free', 'teal')] }),
          valkey: valkey({ load: 0.65, state: 'hot', tags: [tag('shard 1: 50 ms abort', 'amber')] }),
          db: db({ load: 0.28 }),
          info: info('Tight 50 ms cache timeouts', [
            '+ timeout 30 s → 50 ms (600× faster abort)',
            '+ 167 × 0.05 = 8.4 stalled threads → 95% free',
            '! shard 1 (33%) still stalls 50 ms every call',
            '# 2 healthy shards + checkout recover (67%)',
          ]),
        },
        {
          ...ingressLinks(),
          ...directCacheLink({ tone: 'amber', label: '63% hit · 33% 50 ms' }),
          ...directDbLink({ label: '667 q/s' }),
        },
        [
          {
            paths: [
              { path: ['s2c', 'c2a', 'a2v'], weight: 0.63, back: 'http' },
              { path: ['s2c', 'c2a', 'a2d'], weight: 0.04, back: 'http' },
              { path: ['s2c', 'c2a', 'a2v'], weight: 0.33, back: 'fail' },
            ],
            pick: 'weights',
            kind: 'query',
            bounce: true,
            rate: 3.0,
          },
        ],
      ),
    },
    {
      short: 'Breaker',
      chapter: 'technique',
      title: 'Add a circuit breaker to fail fast without waiting',
      body: [
        'To stop wasting 50 ms and sockets per failure, add a <span class="term">circuit breaker</span>: a guard that trips open after repeated errors.',
        'Normally <b>Closed</b>, it trips <b>Open</b> after consecutive timeouts (say, 5 in a row) and fails shard-1 calls in under 1 ms.',
        'App threads free climbs to 99%. Periodically it enters <b>Half-Open</b>, sending one probe to detect recovery automatically.',
      ],
      callout: {
        kind: 'insight',
        text: 'Three states: <b>Closed</b> forwards calls, <b>Open</b> fails fast in &lt;1 ms, and <b>Half-Open</b> tests one probe after a cooldown to heal safely.',
      },
      changes: [
        '+ Circuit Breaker in front of Valkey L2',
        '~ Shard 1 fails fast in <1 ms (OPEN state)',
        '~ App threads free 95 → 99%',
      ],
      metrics: {
        appThreadsFree: { v: 99, tone: 'good' },
        dbLoad: 667,
        errorPct: 33,
        availability: 67,
      },
      scene: scene(
        {
          shoppers: shoppers(),
          cdn: cdn(),
          app: app({ load: 0.05 }),
          breaker: breaker({ sub: 'OPEN · <1 ms', tags: [tag('Closed → Open → Half', 'amber')] }),
          valkey: valkey({ load: 0.4, state: 'hot', tags: [tag('shard 1 bypassed', 'amber')] }),
          db: db({ load: 0.28 }),
          info: info('Circuit breaker state machine', [
            '+ Closed:    normal calls to Valkey L2',
            '> Open:      5 timeouts → fail in <1 ms (99% free)',
            '+ Half-Open: 1 probe every 10 s tests recovery',
            '# stops dead sockets without waiting 50 ms',
          ]),
        },
        {
          ...ingressLinks(),
          ...breakerCacheLinks({ a2b: { label: 'OPEN <1 ms' }, b2v: { style: 'dashed' } }),
          ...directDbLink({ label: '667 q/s' }),
        },
        [
          {
            paths: [
              { path: ['s2c', 'c2a', 'a2b', 'b2v'], weight: 0.63, back: 'http' },
              { path: ['s2c', 'c2a', 'a2d'], weight: 0.04, back: 'http' },
              { path: ['s2c', 'c2a', 'a2b'], weight: 0.33, back: 'fail' },
            ],
            pick: 'weights',
            kind: 'query',
            bounce: true,
            rate: 3.0,
          },
          { path: ['b2v'], kind: 'meta', bounce: true, back: 'fail', rate: 0.35 },
        ],
      ),
    },
    {
      short: 'Avalanche',
      chapter: 'problem',
      title: 'If the whole cache fails open to DB, 20× load hits origin',
      body: [
        'If all Valkey L2 shards drop out, or open breakers fail over to Database, a <span class="term">cache avalanche</span> slams origin with full read traffic.',
        'Instead of 1,000 q/s, 100% of 20,000 req/s hits Database at once: 20× normal load and 8× its 2,500 q/s ceiling.',
        'Lock contention collapses throughput so only ~4% finish before timeout, pulling App threads free down to 25%.',
      ],
      callout: {
        kind: 'warn',
        text: 'Never treat a whole-cluster cache outage like a normal cache miss. A database built for 5% misses cannot absorb 100% of traffic.',
      },
      changes: [
        '~ Valkey L2 wiped · 100% miss fallback to DB',
        '~ Database load 667 → 20,000 q/s (20× normal!)',
        '~ App threads free 99 → 25%',
        '~ Error rate 33 → 96%, Availability 67 → 4%',
      ],
      metrics: {
        appThreadsFree: { v: 25, tone: 'bad' },
        dbLoad: { v: 20000, tone: 'bad' },
        errorPct: { v: 96, tone: 'bad' },
        availability: { v: 4, tone: 'bad' },
      },
      scene: scene(
        {
          shoppers: shoppers(),
          cdn: cdn(),
          app: app({ load: 0.75, state: 'hot', tags: [tag('fallback to DB', 'red')] }),
          breaker: breaker({ sub: 'OPEN · 100% bypass' }),
          valkey: valkey({ state: 'down', tags: [tag('cluster down', 'red')] }),
          db: db({ load: 1, state: 'hot', tags: [tag('20,000 q/s overload!', 'red')] }),
          info: info('Cache avalanche (20× database load)', [
            '! 95% hit rate → 0% hit rate (power loss / open)',
            '! 1,000 q/s → 20,000 q/s (8× over 2,500 ceiling)',
            '! DB queues thrash: only ~4% complete in time',
            '# app threads stall waiting on slow SQL queries',
          ]),
        },
        {
          ...ingressLinks({ c2a: { tone: 'red' } }),
          ...breakerCacheLinks({ a2b: { label: 'all OPEN', tone: 'amber' }, b2v: { style: 'fail' } }),
          ...directDbLink({ tone: 'red', label: '20,000 q/s (20×!)' }),
        },
        [
          { path: ['s2c', 'c2a', 'a2d'], kind: 'query', bounce: true, back: 'fail', rate: 3.6 },
        ],
      ),
    },
    {
      short: 'Retry storm',
      chapter: 'problem',
      title: 'Blind retries multiply the avalanche into a 3× storm',
      body: [
        'When Database queries time out, mobile clients and API gateways blindly retry each failed call twice with no delay: a <span class="term">retry storm</span>.',
        'One incoming request becomes three attempts, multiplying 20,000 × 3 = 60,000 q/s against the collapsed database.',
        'App threads free drops to 0% and Availability hits 0%. Even after Valkey L2 restarts, this storm keeps Database pinned down.',
      ],
      changes: [
        '+ Blind retries multiply traffic 3×',
        '~ Database load 20,000 → 60,000 q/s',
        '~ App threads free 25 → 0%',
        '~ Error rate 96 → 100%, Availability 4 → 0%',
      ],
      metrics: {
        appThreadsFree: { v: 0, tone: 'bad' },
        dbLoad: { v: 60000, tone: 'bad' },
        errorPct: { v: 100, tone: 'bad' },
        availability: { v: 0, tone: 'bad' },
      },
      scene: scene(
        {
          shoppers: shoppers(),
          cdn: cdn({ state: 'hot', tags: [tag('3× blind retries', 'red')] }),
          app: app({ load: 1, state: 'hot', tags: [tag('0/200 threads free', 'red')] }),
          breaker: breaker({ sub: 'OPEN · bypassed' }),
          valkey: valkey({ state: 'down', tags: [tag('cluster down', 'red')] }),
          db: db({ load: 1, state: 'hot', tags: [tag('60,000 q/s storm!', 'red')] }),
          info: info('Metastable retry storm', [
            '! 20,000 req/s × 3 attempts = 60,000 q/s',
            '! threads lock at 0% free; availability → 0%',
            '! storm persists even after Valkey restarts',
            '# retries amplify overload into total collapse',
          ]),
        },
        {
          ...ingressLinks({ s2c: { tone: 'red', label: '3× retry' }, c2a: { tone: 'red', label: '60k/s' } }),
          ...breakerCacheLinks({ a2b: { label: 'OPEN', tone: 'amber' }, b2v: { style: 'fail' } }),
          ...directDbLink({ tone: 'red', label: '60,000 q/s (3×!)' }),
        },
        [
          { path: ['s2c', 'c2a', 'a2d'], kind: 'dup', bounce: true, back: 'fail', rate: 4.5 },
        ],
      ),
    },
    {
      short: 'Backoff',
      chapter: 'solution',
      title: 'Kill fallback retries and spread idempotent retries with jitter',
      body: [
        'First, strip automatic retries from cache-miss DB fallbacks so one miss never spawns three SQL queries.',
        'For idempotent client calls, cap retries (≤10% budget) using <span class="term">exponential backoff</span> (doubling wait times after each failure) with randomized jitter.',
        'Removing the 3× multiplier cuts Database load from 60,000 back to 20,000 q/s and restores App threads free to 25%. Even so, 20,000 q/s still swamps a 2,500 q/s database.',
      ],
      callout: {
        kind: 'tip',
        text: 'Retry only once per layer and never amplify on cache misses. Use full jitter: <code>sleep = rand(0, min(cap, base × 2^attempt))</code>.',
      },
      changes: [
        '− Blind cache-miss retries removed',
        '+ Exponential backoff + jitter & retry budget',
        '~ Database load 60,000 → 20,000 q/s',
        '~ App threads free 0 → 25%, Error rate 100 → 96%, Availability 0 → 4%',
      ],
      metrics: {
        appThreadsFree: 25,
        dbLoad: { v: 20000, tone: 'bad' },
        errorPct: { v: 96, tone: 'bad' },
        availability: { v: 4, tone: 'bad' },
      },
      scene: scene(
        {
          shoppers: shoppers(),
          cdn: cdn({ tags: [tag('backoff + jitter', 'teal')] }),
          app: app({ load: 0.75, state: 'hot', tags: [tag('no DB retries', 'teal')] }),
          breaker: breaker({ sub: 'OPEN · bypassed' }),
          valkey: valkey({ state: 'down', tags: [tag('cluster down', 'red')] }),
          db: db({ load: 1, state: 'hot', tags: [tag('20,000 q/s still 8×', 'red')] }),
          info: info('Backoff + jitter stops 3× amplification', [
            '+ cache-miss DB retries disabled',
            '+ idempotent client retries use full jitter',
            '+ Database load 60,000 → 20,000 q/s',
            '! still 8× over DB ceiling (needs load shedding)',
          ]),
        },
        {
          ...ingressLinks({ s2c: { label: '20k/s' } }),
          ...breakerCacheLinks({ a2b: { label: 'OPEN', tone: 'amber' }, b2v: { style: 'fail' } }),
          ...directDbLink({ tone: 'red', label: '20,000 q/s' }),
        },
        [
          { path: ['s2c', 'c2a', 'a2d'], kind: 'query', bounce: true, back: 'fail', rate: 3.4 },
        ],
      ),
    },
    {
      short: 'Load shed',
      chapter: 'solution',
      title: 'Origin Guard sheds excess load to keep Database healthy',
      body: [
        'Place Origin Guard in front of Database for <span class="term">load shedding</span>: dropping excess work cheaply before queues collapse the origin.',
        'An adaptive concurrency limit (or token bucket) caps admissions at 2,000 q/s below the 2,500 q/s cliff, letting critical checkout and stock queries through.',
        'The remaining 18,000 req/s fail fast with HTTP 503 in <1 ms. Database recovers, App threads free hits 98%, and admitted calls succeed 100%.',
      ],
      callout: {
        kind: 'insight',
        text: 'Saying “no” in under 1 ms keeps Database at 15 ms instead of letting 20,000 queued queries crash all 100% of requests.',
      },
      changes: [
        '+ Origin Guard token-bucket load shedder',
        '~ Database load 20,000 → 2,000 q/s (healthy!)',
        '~ App threads free 25 → 98%',
        '~ Error rate 96 → 90%, Availability 4 → 10%',
      ],
      metrics: {
        appThreadsFree: { v: 98, tone: 'good' },
        dbLoad: { v: 2000, tone: 'warn' },
        errorPct: { v: 90, tone: 'warn' },
        availability: { v: 10, tone: 'warn' },
      },
      scene: scene(
        {
          shoppers: shoppers(),
          cdn: cdn(),
          app: app({ load: 0.08 }),
          breaker: breaker({ sub: 'OPEN · bypassed' }),
          guard: guard({ sub: 'limit 2,000 q/s', tags: [tag('18k/s fast 503', 'amber')] }),
          valkey: valkey({ state: 'down', tags: [tag('cluster down', 'red')] }),
          db: db({ load: 0.78, tags: [tag('2,000 q/s healthy', 'green')] }),
          info: info('Adaptive concurrency / token-bucket cap', [
            '+ Origin Guard admits 2,000 q/s (below 2,500 max)',
            '+ checkout & writes prioritized inside budget',
            '+ 18,000 req/s shed in <1 ms with HTTP 503',
            '# Database stays fast; 90% still see 503 errors',
          ]),
        },
        {
          ...ingressLinks({ s2c: { label: '20k/s' } }),
          ...breakerCacheLinks({ a2b: { label: 'OPEN', tone: 'amber' }, b2v: { style: 'fail' } }),
          ...guardDbLinks({ a2g: { label: '20k/s' }, g2d: { label: '2k/s', tone: 'green' } }),
        },
        [
          { path: ['s2c', 'c2a', 'a2g', 'g2d'], kind: 'query', bounce: true, back: 'ack', rate: 1.0 },
          { path: ['s2c', 'c2a', 'a2g'], kind: 'query', bounce: true, back: 'fail', rate: 2.6 },
        ],
      ),
    },
    {
      short: 'Edge grace',
      chapter: 'solution',
      title: 'Serve stale-if-error at the edge and degraded fallbacks at origin',
      body: [
        'Load shedding saves Database, yet shoppers still see 503s unless <span class="term">origin protection</span> pairs shedding with edge caching or degraded fallbacks.',
        'At CDN Edge, RFC 5861 <code>stale-if-error</code> (<code>CDN-Cache-Control: max-age=300, stale-if-error=600</code>) serves 16,600 req/s of stored catalog pages when revalidation hits 503.',
        'Product page serves a cached bestseller summary (1,000 req/s without live reviews) while Origin Guard protects checkout (2,000 q/s), restoring 98% availability.',
      ],
      callout: {
        kind: 'tip',
        text: 'Resilience layers stack: timeouts protect threads, circuit breakers protect pools, Origin Guard protects Database, and <code>stale-if-error</code> plus fallbacks protect shoppers.',
      },
      changes: [
        '+ CDN Edge stale-if-error=600 serves 16,600 req/s stale',
        '+ Product page degraded summary (1,000 req/s)',
        '~ Valkey L2 begins warming up (still bypassed)',
        '~ App threads free 98 → 99%',
        '~ Error rate 90 → 2%, Availability 10 → 98%',
      ],
      metrics: {
        appThreadsFree: { v: 99, tone: 'good' },
        dbLoad: { v: 2000, tone: 'good' },
        errorPct: { v: 2, tone: 'good' },
        availability: { v: 98, tone: 'good' },
      },
      scene: protectedScene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Keeping the shop alive when the cache dies',
      body: [
        `<ul class="takeaways">
          <li><b>High hit rates hide cliffs:</b> losing a 95% cache sends 20× load to a database sized for 5% misses.</li>
          <li><b>Gray failures hurt worse than crashes:</b> set 20–50 ms cache timeouts so worker pools never stall on packet loss.</li>
          <li><b>Circuit breakers save pools:</b> trip Open after consecutive timeouts to fail in &lt;1 ms, then probe Half-Open.</li>
          <li><b>Stop blind retries:</b> drop cache-miss DB retries, and add backoff with jitter so storms cannot multiply.</li>
          <li><b>Layer origin protection:</b> shed excess load at Origin Guard, return degraded fallbacks, and serve edge <code>stale-if-error</code>.</li>
        </ul>`,
      ],
      callout: {
        kind: 'next',
        text: 'Next up: <b>Whole System: Global E-Commerce Caching Stack</b>. Combining edge CDNs, L1/L2 caches, CDC invalidation, and origin protection in one stack.',
      },
      metrics: {
        appThreadsFree: { v: 99, tone: 'good' },
        dbLoad: { v: 2000, tone: 'good' },
        errorPct: { v: 2, tone: 'good' },
        availability: { v: 98, tone: 'good' },
      },
      scene: protectedScene,
    },
  ],
};
