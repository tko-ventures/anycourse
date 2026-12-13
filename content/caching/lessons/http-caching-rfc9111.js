import { box, log, zone, panel, link, tag, mark, scene } from '../../../engine/kit.js';

// Shared world: Shoppers (Browsers zone + local cache log), CDN Edge (shared cache zone +
// edge log), Origin API (Product page), Admin (prices & headers), optional Shopper 2
// (steps 6–8 for multi-user /cart leak and Vary encoding variants), and a wire-header panel.
const browsersZone = (sub = 'private cache', o = {}) =>
  zone(116, 166, 214, 216, 'Browsers', { tone: 'orange', sub, ...o });
const shoppers = (o = {}) =>
  box(116, 114, 'Shoppers', { icon: 'users', tone: 'orange', sub: 'browser cache', ...o });
const browserLog = (keys, o = {}) =>
  log(134, 224, 'local', { slots: 3, to: keys.length, keys, offsets: false, tone: 'orange', ...o });

const cdnZone = (sub = 'shared cache', o = {}) =>
  zone(414, 166, 246, 216, 'CDN Edge', { tone: 'teal', sub, ...o });
const cdn = (o = {}) =>
  box(414, 114, 'CDN Edge', { icon: 'globe', tone: 'teal', sub: 'shared PoP', ...o });
const cdnLog = (keys, o = {}) =>
  log(432, 224, 'edge', { slots: 4, to: keys.length, keys, offsets: false, tone: 'teal', ...o });

const origin = (o = {}) =>
  box(702, 114, 'Product page', { icon: 'service', tone: 'blue', sub: 'Origin · 180 ms', w: 168, ...o });
const admin = (o = {}) =>
  box(702, 254, 'Admin', { icon: 'gear', tone: 'amber', sub: 'prices & policy', w: 168, ...o });
const shopper2 = (o = {}) =>
  box(116, 376, 'Shopper 2', { icon: 'user', tone: 'orange', sub: 'second user', ...o });
const info = (title, lines, o = {}) =>
  panel(528, 412, title, lines, { w: 460, ...o });

const directLink = (o = {}) => link('shoppers', 'origin', { label: 'GET /A · 180 ms', ...o });
const reqLink = (o = {}) => link('shoppers', 'cdn', { label: 'GET', labelAt: 0.5, ...o });
const origLink = (o = {}) => link('cdn', 'origin', { label: '180 ms', labelAt: 0.72, ...o });
const admLink = (o = {}) => link('admin', 'origin', { label: 'policy', fromSide: 't', toSide: 'b', ...o });
const s2Link = (o = {}) =>
  link('shopper2', 'cdn', {
    fromSide: 'r',
    toSide: 'l',
    toShift: 14,
    mid: 0.42,
    label: 'GET /cart',
    labelAt: 0.24,
    ...o,
  });

const edgeFlows = (hitWeight = 0.95, rate = 3.0) => ({
  paths: [
    { path: ['req'], weight: hitWeight },
    { path: ['req', 'orig'], weight: +(1 - hitWeight).toFixed(2) },
  ],
  pick: 'weights',
  kind: 'query',
  bounce: true,
  back: 'http',
  rate,
});

const settledScene = scene(
  {
    browsersZone: browsersZone('max-age 300 s'),
    shoppers: shoppers({ sub: 'Accept-Encoding: br', tags: [tag('32 ms avg TTFB', 'green')] }),
    browserLog: browserLog(['A'], { marks: [mark(0, 'max 300s', 'orange', 'bottom')] }),
    cdnZone: cdnZone('s-maxage 3600 s'),
    cdn: cdn({ sub: '88% overall hit', tags: [tag('must-revalidate', 'teal')] }),
    cdnLog: cdnLog(['A', 'A'], {
      marks: [mark(0, 'br', 'teal', 'bottom'), mark(1, 'gzip', 'teal', 'bottom')],
    }),
    origin: origin({ sub: 'Origin · 118/s', load: 0.12 }),
    admin: admin({ tags: [tag('/cart: private, no-store', 'green')] }),
    info: info('Steady RFC 9111 caching stack', [
      '+ /products/A: public, max-age=300, s-maxage=3600',
      '+   must-revalidate + ETag + Vary: Accept-Encoding',
      '+ /cart: private, no-store (never cached at edge)',
      '+ Origin egress: 100 → 3.5 MB/s (-96.5%)',
    ]),
  },
  { req: reqLink(), orig: origLink({ label: '118/s' }), adm: admLink() },
  [edgeFlows(0.88, 3.0)],
);

export default {
  id: 'http-caching-rfc9111',
  title: 'HTTP Caching (RFC 9111): Freshness, Validation & Vary',
  summary: 'Control shared CDN and private browser caches with Cache-Control, Age, ETag 304 validation, and Vary.',
  minutes: 11,
  level: 'beginner',
  metrics: [
    { key: 'originRps', label: 'Origin traffic', unit: 'req/s', better: 'lower' },
    { key: 'egressMb', label: 'Origin egress', unit: 'MB/s', better: 'lower' },
    { key: 'ttfbMs', label: 'Shopper TTFB', unit: 'ms', better: 'lower' },
    { key: 'edgeHit', label: 'Edge hit rate', unit: '%', better: 'higher' },
  ],
  legend: [
    ['query', 'HTTP request'],
    'http',
    ['meta', 'conditional / 304'],
    ['fail', 'leak / error'],
  ],
  goals: [
    { text: 'How Cache-Control: public, max-age, and Age enable shared and private caching', step: 2 },
    { text: 'How s-maxage splits shared CDN Edge and private browser freshness lifetimes', step: 3 },
    { text: 'Why no-cache still stores entries for validation while no-store forbids storage', step: 4 },
    { text: 'How conditional ETag and If-None-Match return 304 Not Modified to cut egress', step: 5 },
    { text: 'Why public leaks /cart and how private, no-store protects user responses', step: 7 },
    { text: 'Why Vary: Accept-Encoding works while Vary: User-Agent shatters cache hit rate', step: 9 },
  ],
  quiz: [
    {
      q: 'Origin returns <code>Cache-Control: public, max-age=300, s-maxage=3600</code> on <code>/products/A</code>. At <code>Age: 600</code>, CDN Edge answers a shopper’s request. What do CDN Edge and the browser each do?',
      options: [
        'CDN fetches origin to refresh, and the browser stores it for 3,000 s',
        'CDN serves its cached copy, while the browser treats its copy as stale',
        'CDN drops the entry at 300 s, and the browser holds it for 3,600 s',
        'Both CDN and browser delete the entry once Age passes 300 seconds',
      ],
      answer: 1,
      why: 'Under RFC 9111, shared caches use <code>s-maxage</code> (3,600 s), so at <code>Age: 600</code> CDN Edge still serves a hit. Browsers ignore <code>s-maxage</code> and see <code>Age: 600 ≥ max-age: 300</code>, so the browser treats its copy as immediately stale.',
    },
    {
      q: 'Admin sets <code>Cache-Control: no-cache</code> and <code>ETag: "v1"</code> on a flash-sale page, assuming caches will never store it. When 1,000 shoppers load the unchanged page, what happens?',
      options: [
        'CDN stores nothing, so origin sends 1,000 full 100 KB responses',
        'CDN serves its stored copy locally for 300 s without calling origin',
        'CDN rejects conditional headers and returns 504 Gateway Timeout',
        'CDN stores it, sends If-None-Match, and reuses bytes on 304 replies',
      ],
      answer: 3,
      why: '<code>no-cache</code> allows storage in both CDN Edge and browsers, requiring origin validation before reuse. With an <code>ETag</code>, the cache sends <code>If-None-Match</code> and reuses the stored body after a tiny <code>304 Not Modified</code>.',
    },
    {
      q: 'Shopper 2 opens <code>/cart</code> and sees Shopper 1’s items because CDN Edge cached <code>/cart</code> under <code>Cache-Control: public, max-age=300</code>. Which header fix stops the leak and avoids disk storage too?',
      options: [
        'Set Cache-Control: private, no-store so no cache persists /cart',
        'Set Cache-Control: no-cache so CDN validates before reusing /cart',
        'Add Vary: Accept-Encoding so CDN keys /cart by compression type',
        'Add s-maxage=0 so CDNs expire /cart while browsers store it 300 s',
      ],
      answer: 0,
      why: '<code>private</code> forbids shared caches like CDN Edge from storing the response, and <code>no-store</code> forbids even private browser caches from saving sensitive cart data. <code>no-cache</code> without <code>private</code> can still store entries in shared caches.',
    },
    {
      q: 'To tune <code>/products/A</code>, a team deploys <code>Vary: User-Agent</code> and <code>Cache-Control: max-age=300, must-revalidate</code>. Edge hit rate falls to 9%, and Origin later goes down at <code>Age: 301</code>. What happens?',
      options: [
        'CDN merges User-Agent shards and serves stale copies during outages',
        'Hit rate stays 98%, and CDN serves the expired entry for 300 s more',
        'Thousands of UA shards crush hits, and CDN returns 504 on expiry',
        'Browsers ignore must-revalidate and extend local freshness using Age',
      ],
      answer: 2,
      why: 'Distinct <code>User-Agent</code> strings splinter one URL into thousands of cache shards, collapsing hit rate. Then <code>must-revalidate</code> forbids serving an expired copy when validation fails, forcing an error response like <code>504</code>.',
    },
  ],
  steps: [
    {
      short: 'Ocean reads',
      chapter: 'setup',
      title: 'Every product request crosses the ocean',
      body: [
        'Global shoppers request <code>/products/A</code> (100 KB) straight from the <span class="term">origin server</span> (the authoritative host building fresh HTTP responses). At 1,000 req/s (illustrative traffic; RFC 9111 rules are standard), no HTTP caching headers exist yet.',
        'Every view pays a 180 ms transatlantic round-trip for <span class="term">Time to First Byte</span> (TTFB: time from request sent until the first response byte arrives). Origin traffic hits 1,000 req/s and egress burns 100 MB/s.',
      ],
      callout: {
        kind: 'tip',
        text: 'Traffic rates and payload sizes in this lesson are illustrative. Every header name, directive, and status rule follows IETF HTTP Caching (RFC 9111).',
      },
      metrics: { originRps: 1000, egressMb: 100, ttfbMs: 180, edgeHit: null },
      scene: scene(
        {
          shoppers: shoppers({ sub: 'no local cache', tags: [tag('180 ms ocean RTT', 'amber')] }),
          origin: origin({ sub: 'Origin · 1,000/s', load: 0.85, tags: [tag('no Cache-Control', 'amber')] }),
          admin: admin(),
          info: info('Uncached HTTP response', [
            '  GET /products/A HTTP/1.1',
            '← 200 OK (100 KB payload)',
            '! no Cache-Control header',
            '# 1,000 req/s × 100 KB = 100 MB/s',
          ]),
        },
        { direct: directLink(), adm: admLink() },
        [{ path: ['direct'], kind: 'query', bounce: true, back: 'http', rate: 3.2 }],
      ),
    },
    {
      short: 'max-age=300',
      chapter: 'solution',
      title: 'Cache-Control: public, max-age=300 and Age',
      body: [
        'We put a <span class="term">shared cache</span> (CDN Edge serving many users) in front of origin and emit <code>Cache-Control: public, max-age=300</code>. Both CDN Edge and each browser’s <span class="term">private cache</span> (one user’s local store) store copies for 300 s.',
        'That 300 s <span class="term">freshness lifetime</span> is how many seconds a stored response stays reusable without asking origin. CDN Edge adds a ticking <code>Age</code> header (<code>Age: 120</code>), leaving browsers <code>300 − 120 = 180</code> s. At 95% edge hits (12 ms hit vs 180 ms miss), origin drops to 50 req/s (5 MB/s) and TTFB averages 20 ms.',
      ],
      changes: [
        '+ Browsers private cache zone + local log',
        '+ CDN Edge shared cache zone + edge log',
        '− Direct Shoppers → Product page link',
        '~ Origin traffic 1,000 → 50 req/s, Origin egress 100 → 5 MB/s',
        '~ Shopper TTFB 180 → 20 ms, Edge hit rate → 95%',
      ],
      metrics: { originRps: 50, egressMb: 5, ttfbMs: 20, edgeHit: 95 },
      scene: scene(
        {
          browsersZone: browsersZone('max-age 300 s'),
          shoppers: shoppers({ tags: [tag('20 ms avg TTFB', 'green')] }),
          browserLog: browserLog(['A'], { marks: [mark(0, '180s left', 'orange', 'bottom')] }),
          cdnZone: cdnZone('Age: 120 s'),
          cdn: cdn({ sub: '95% edge hit', tags: [tag('public, max-age=300', 'teal')] }),
          cdnLog: cdnLog(['A'], { marks: [mark(0, 'max 300s', 'teal', 'bottom')] }),
          origin: origin({ sub: 'Origin · 50/s', load: 0.08 }),
          admin: admin(),
          info: info('Shared + private freshness', [
            '+ Cache-Control: public, max-age=300',
            '+ Age: 120  (CDN held entry 120 s)',
            '+ Browser budget: 300 - 120 = 180 s left',
            '# (950×12 + 50×180)/1000 ≈ 20 ms TTFB',
          ]),
        },
        { req: reqLink(), orig: origLink({ label: '50/s' }), adm: admLink() },
        [edgeFlows(0.95, 3.0)],
      ),
    },
    {
      short: 's-maxage',
      chapter: 'technique',
      title: 's-maxage=3600 splits CDN and browser TTLs',
      body: [
        'A 300 s cap forces CDN Edge to re-fetch across the ocean every five minutes, even for unchanged pages. Adding <code>s-maxage=3600</code> overrides <code>max-age</code> in shared caches only, keeping CDN copies fresh for one hour.',
        'Private browsers ignore <code>s-maxage</code> and keep a 300 s local cap. When a browser’s copy expires, it rechecks with nearby CDN Edge in 12 ms instead of hitting origin. Edge hits reach 99%, leaving 10 req/s (1 MB/s) at origin and 14 ms average TTFB.',
      ],
      callout: {
        kind: 'insight',
        text: 'Watch out for <code>Age</code> interaction: once CDN <code>Age</code> exceeds <code>max-age=300</code>, browsers treat forwarded responses as immediately stale and check back with the CDN.',
      },
      changes: [
        '~ CDN Edge updated to s-maxage=3600 (1 hour)',
        '~ Origin traffic 50 → 10 req/s, Origin egress 5 → 1 MB/s',
        '~ Shopper TTFB 20 → 14 ms, Edge hit rate 95 → 99%',
      ],
      metrics: { originRps: 10, egressMb: 1, ttfbMs: 14, edgeHit: 99 },
      scene: scene(
        {
          browsersZone: browsersZone('max-age 300 s'),
          shoppers: shoppers({ tags: [tag('14 ms avg TTFB', 'green')] }),
          browserLog: browserLog(['A'], { marks: [mark(0, 'max 300s', 'orange', 'bottom')] }),
          cdnZone: cdnZone('s-maxage 3600 s'),
          cdn: cdn({ sub: '99% edge hit', tags: [tag('s-maxage=3600', 'teal')] }),
          cdnLog: cdnLog(['A'], { marks: [mark(0, 'CDN 3600s', 'teal', 'bottom')] }),
          origin: origin({ sub: 'Origin · 10/s', load: 0.04 }),
          admin: admin(),
          info: info('Split shared vs browser lifetime', [
            '+ Cache-Control: public, max-age=300,',
            '+   s-maxage=3600',
            '+ CDN Edge uses s-maxage (3,600 s)',
            '+ Browser ignores s-maxage (300 s)',
          ]),
        },
        { req: reqLink(), orig: origLink({ label: '10/s' }), adm: admLink() },
        [edgeFlows(0.99, 3.0)],
      ),
    },
    {
      short: 'no-cache trap',
      chapter: 'problem',
      title: 'no-cache still stores entries; no-store forbids storage',
      body: [
        'During a flash sale, Admin puts <code>Cache-Control: no-cache</code> on <code>/products/A</code>, assuming it stops caching. Under RFC 9111, <code>no-cache</code> <b>still stores</b> the response in CDN Edge and browsers, requiring <span class="term">revalidation</span> (checking freshness with the origin server) before every reuse.',
        'To forbid saving any copy anywhere (such as auth secrets), use <code>no-store</code> instead. Because origin sent no version validator yet, every check downloads all 100 KB again (1,000 req/s, 100 MB/s, 180 ms).',
      ],
      callout: {
        kind: 'warn',
        text: '<code>no-cache</code> means “store it, but always validate before reuse”. Only <code>no-store</code> forbids writing the response to memory or disk.',
      },
      changes: [
        '~ Admin applies Cache-Control: no-cache (without validator)',
        '~ CDN Edge and Browsers still store A, forcing checks',
        '~ Origin traffic 10 → 1,000 req/s, Origin egress 1 → 100 MB/s',
        '~ Shopper TTFB 14 → 180 ms, Edge hit rate 99 → 0%',
      ],
      metrics: {
        originRps: { v: 1000, tone: 'bad' },
        egressMb: { v: 100, tone: 'bad' },
        ttfbMs: { v: 180, tone: 'bad' },
        edgeHit: { v: 0, tone: 'bad' },
      },
      scene: scene(
        {
          browsersZone: browsersZone('still stored!'),
          shoppers: shoppers({ tags: [tag('180 ms every read', 'red')] }),
          browserLog: browserLog(['A'], { cells: { 0: 'hot' }, marks: [mark(0, 'stored', 'amber', 'bottom')] }),
          cdnZone: cdnZone('revalidates 100%'),
          cdn: cdn({ sub: 'no-cache · no validator', tags: [tag('no-cache ≠ no-store', 'amber')] }),
          cdnLog: cdnLog(['A'], { cells: { 0: 'hot' }, marks: [mark(0, 'stored!', 'amber', 'bottom')] }),
          origin: origin({ sub: 'Origin · 1,000/s', load: 0.9, state: 'hot' }),
          admin: admin({ tags: [tag('set no-cache', 'amber')] }),
          info: info('no-cache vs no-store (RFC 9111)', [
            '! no-cache  → stores copy, must check origin',
            '+ no-store  → forbids storing anywhere',
            '! no validator yet: pulls 100 KB every time',
            '! 1,000 req/s × 100 KB = 100 MB/s egress',
          ]),
        },
        { req: reqLink(), orig: origLink({ label: '1,000/s', tone: 'red' }), adm: admLink() },
        [edgeFlows(0, 3.2)],
      ),
    },
    {
      short: 'ETag & 304',
      chapter: 'solution',
      title: 'Conditional ETag + If-None-Match returns 304',
      body: [
        'Origin adds an <span class="term">ETag</span> (an opaque version string identifying a specific response representation), such as <code>ETag: "v1"</code>. Now CDN Edge sends a <span class="term">conditional request</span> (a lookup carrying a validator header) with <code>If-None-Match: "v1"</code>.',
        'While the price is unchanged, origin returns <code>304 Not Modified</code> (~0.5 KB headers, zero body), and CDN Edge reuses its stored 100 KB bytes. Every check still waits 180 ms across the ocean, yet origin egress plunges 200× from 100 MB/s down to 0.5 MB/s!',
      ],
      callout: {
        kind: 'tip',
        text: 'When Admin updates the price, origin bumps <code>ETag</code> to <code>"v2"</code>. The next <code>If-None-Match: "v1"</code> sees a mismatch and gets a fresh <code>200 OK</code>.',
      },
      changes: [
        '+ Origin emits ETag: "v1"',
        '~ CDN Edge sends conditional If-None-Match checks',
        '~ Origin egress 100 → 0.5 MB/s (304 skips 100 KB body)',
      ],
      metrics: {
        originRps: 1000,
        egressMb: { v: 0.5, tone: 'good' },
        ttfbMs: 180,
        edgeHit: 0,
      },
      scene: scene(
        {
          browsersZone: browsersZone('ETag "v1" cached'),
          shoppers: shoppers({ tags: [tag('180 ms · edge reuses 100 KB', 'teal')] }),
          browserLog: browserLog(['A'], { marks: [mark(0, 'v1', 'orange', 'bottom')] }),
          cdnZone: cdnZone('304 body reuse'),
          cdn: cdn({ sub: 'validates with ETag', tags: [tag('If-None-Match: "v1"', 'teal')] }),
          cdnLog: cdnLog(['A'], { marks: [mark(0, 'ETag "v1"', 'teal', 'bottom')] }),
          origin: origin({ sub: 'Origin · 304 ok', load: 0.22 }),
          admin: admin({ tags: [tag('bumps ETag on edit', 'amber')] }),
          info: info('Conditional validation (304 Not Modified)', [
            '> CDN → Origin: GET /products/A',
            '>               If-None-Match: "v1"',
            '+ Origin → CDN: 304 Not Modified (0.5 KB)',
            '+ Origin egress: 100 → 0.5 MB/s (-99.5%)',
          ]),
        },
        { req: reqLink(), orig: origLink({ label: '304?', tone: 'amber' }), adm: admLink() },
        [
          { path: ['req'], kind: 'query', bounce: true, back: 'http', rate: 3.0 },
          { path: ['orig'], kind: 'meta', bounce: true, back: 'meta', rate: 3.0 },
        ],
      ),
    },
    {
      short: 'Cart leaked!',
      chapter: 'problem',
      title: 'public on /cart leaks one shopper’s cart to another',
      body: [
        'To restore 12 ms edge speed, the team enables <code>Cache-Control: public, max-age=300, s-maxage=3600</code> across all API routes. That blanket rule covers 900 req/s of catalog reads and 100 req/s of <code>/cart</code>.',
        '<code>public</code> allows shared caches to store and reuse responses for any caller. Shopper 1 loads <code>/cart</code>, CDN Edge caches slot <code>C</code>, and seconds later serves Shopper 1’s private cart to Shopper 2!',
      ],
      callout: {
        kind: 'warn',
        text: 'Never apply a blanket <code>public</code> header or CDN cache rule across authenticated routes: shared caches do not isolate users unless keyed or forbidden.',
      },
      changes: [
        '+ Shopper 2 requests /cart and receives Shopper 1’s cart',
        '+ Edge slot C stores private /cart under public rule',
        '~ Origin traffic 1,000 → 10 req/s, Origin egress 0.5 → 1 MB/s',
        '~ Shopper TTFB 180 → 14 ms, Edge hit rate 0 → 99% (leaking /cart)',
      ],
      metrics: {
        originRps: { v: 10, tone: 'warn' },
        egressMb: { v: 1, tone: 'warn' },
        ttfbMs: { v: 14, tone: 'warn' },
        edgeHit: { v: 99, tone: 'bad' },
      },
      scene: scene(
        {
          browsersZone: browsersZone('Shopper 1'),
          shoppers: shoppers({ sub: 'Shopper 1', tags: [tag('loaded /cart', 'orange')] }),
          browserLog: browserLog(['A'], { marks: [mark(0, 'max 300s', 'orange', 'bottom')] }),
          cdnZone: cdnZone('cached /cart!'),
          cdn: cdn({ sub: '99% hit (unsafe)', tags: [tag('public cached /cart', 'red')] }),
          cdnLog: cdnLog(['A', 'C'], {
            cells: { 1: 'hot' },
            marks: [mark(0, 'A', 'teal', 'bottom'), mark(1, 'S1 /cart!', 'red', 'bottom')],
          }),
          origin: origin({ sub: 'Origin · 10/s', load: 0.04 }),
          admin: admin({ tags: [tag('blanket public rule', 'red')] }),
          shopper2: shopper2({ tags: [tag('sees S1 /cart!', 'red')] }),
          info: info('Shared-cache privacy leak', [
            '  1. Shopper 1: GET /cart → stored in C',
            '! 2. Shopper 2: GET /cart → CDN hit on C!',
            '! Shopper 2 sees Shopper 1 items + address',
            '! Cause: Cache-Control: public on /cart',
          ]),
        },
        {
          req: reqLink(),
          orig: origLink({ label: '10/s' }),
          adm: admLink(),
          s2: s2Link({ style: 'dashed', tone: 'red', label: 'leaks /cart' }),
        },
        [
          edgeFlows(0.99, 2.8),
          { path: ['s2'], kind: 'fail', bounce: true, back: 'fail', rate: 1.6 },
        ],
      ),
    },
    {
      short: 'private',
      chapter: 'solution',
      title: 'Cache-Control: private, no-store protects /cart',
      body: [
        'Admin splits policy: catalog pages keep <code>public, max-age=300, s-maxage=3600</code>, while <code>/cart</code> sends <code>Cache-Control: private, no-store</code>. <code>private</code> forbids shared caches like CDN Edge from storing the response at all.',
        'Adding <code>no-store</code> stops even browsers on shared devices from saving cart data to memory or disk. All 100 req/s for <code>/cart</code> reach origin directly. With 9 catalog misses, origin sees 109 req/s (10.9 MB/s), 30 ms average TTFB, and 89% edge hits.',
      ],
      changes: [
        '~ Admin protects /cart with private, no-store',
        '~ CDN slot C cleared; Shopper 2 reaches origin safely',
        '~ Origin traffic 10 → 109 req/s, Origin egress 1 → 10.9 MB/s',
        '~ Shopper TTFB 14 → 30 ms, Edge hit rate 99 → 89%',
      ],
      metrics: {
        originRps: { v: 109, tone: 'none' },
        egressMb: { v: 10.9, tone: 'none' },
        ttfbMs: { v: 30, tone: 'none' },
        edgeHit: { v: 89, tone: 'good' },
      },
      scene: scene(
        {
          browsersZone: browsersZone('S1 · private'),
          shoppers: shoppers({ sub: 'Shopper 1', tags: [tag('catalog from edge', 'green')] }),
          browserLog: browserLog(['A'], { marks: [mark(0, 'max 300s', 'orange', 'bottom')] }),
          cdnZone: cdnZone('89% total · 99% cat'),
          cdn: cdn({ sub: 'bypasses /cart', tags: [tag('private blocks edge', 'green')] }),
          cdnLog: cdnLog(['A', 'C'], {
            cells: { 1: 'gone' },
            marks: [mark(0, 'public', 'teal', 'bottom'), mark(1, 'no-store', 'green', 'bottom')],
          }),
          origin: origin({ sub: 'Origin · 109/s', load: 0.11 }),
          admin: admin({ tags: [tag('/cart: private, no-store', 'green')] }),
          shopper2: shopper2({ tags: [tag('own /cart via origin', 'green')] }),
          info: info('Private + no-store protection', [
            '+ /cart → Cache-Control: private, no-store',
            '+ private:  shared CDN never stores /cart',
            '+ no-store: browser never stores /cart',
            '# 9 catalog misses + 100 /cart = 109 req/s',
          ]),
        },
        {
          req: reqLink(),
          orig: origLink({ label: '109/s' }),
          adm: admLink(),
          s2: s2Link({ style: 'dashed', tone: 'blue', label: 'pass /cart' }),
        },
        [
          { path: ['req'], kind: 'query', bounce: true, back: 'http', rate: 2.8 },
          { path: ['req', 'orig'], kind: 'query', bounce: true, back: 'http', rate: 0.3 },
          { path: ['s2', 'orig'], kind: 'query', bounce: true, back: 'http', rate: 1.0 },
        ],
      ),
    },
    {
      short: 'Vary: gzip/br',
      chapter: 'technique',
      title: 'Vary: Accept-Encoding separates br and gzip safely',
      body: [
        'Origin compresses responses with Brotli (<code>br</code>) or <code>gzip</code> based on the client’s <code>Accept-Encoding</code> header, shrinking 100 KB responses to 30 KB. Without telling CDN Edge, storing one <code>br</code> copy could send unreadable Brotli bytes to a <code>gzip</code>-only client.',
        'Adding <code>Vary: Accept-Encoding</code> adds that request header to the cache’s <span class="term">secondary cache key</span> (extra dimensions stored alongside the URL). CDN Edge cleanly stores two variants (<code>br</code> and <code>gzip</code>), holding catalog hit rate at 98% while cutting egress to 3.5 MB/s.',
      ],
      changes: [
        '+ CDN edge slot A (gzip) alongside A (br)',
        '~ Shopper 1 (br) and Shopper 2 (gzip) keyed apart',
        '~ Origin traffic 109 → 118 req/s, Origin egress 10.9 → 3.5 MB/s',
        '~ Shopper TTFB 30 → 32 ms, Edge hit rate 89 → 88%',
      ],
      metrics: {
        originRps: { v: 118, tone: 'none' },
        egressMb: { v: 3.5, tone: 'good' },
        ttfbMs: { v: 32, tone: 'none' },
        edgeHit: { v: 88, tone: 'none' },
      },
      scene: scene(
        {
          browsersZone: browsersZone('br client'),
          shoppers: shoppers({ sub: 'Accept-Encoding: br', tags: [tag('gets br copy', 'teal')] }),
          browserLog: browserLog(['A'], { marks: [mark(0, 'br', 'orange', 'bottom')] }),
          cdnZone: cdnZone('2 variants per URL'),
          cdn: cdn({ sub: 'Vary: Accept-Encoding', tags: [tag('30 KB compressed', 'green')] }),
          cdnLog: cdnLog(['A', 'C', 'A'], {
            cells: { 1: 'gone' },
            marks: [mark(0, 'br', 'teal', 'bottom'), mark(2, 'gzip', 'teal', 'bottom')],
          }),
          origin: origin({ sub: 'Origin · 118/s', load: 0.12 }),
          admin: admin({ tags: [tag('Vary: Accept-Encoding', 'teal')] }),
          shopper2: shopper2({ sub: 'Accept-Encoding: gzip', tags: [tag('gets gzip copy', 'teal')] }),
          info: info('Safe Vary secondary keys', [
            '+ Vary: Accept-Encoding (only 2–3 values)',
            '+ Key 1: (/products/A, br)   → 30 KB',
            '+ Key 2: (/products/A, gzip) → 30 KB',
            '+ 118 req/s × 30 KB ≈ 3.5 MB/s egress',
          ]),
        },
        {
          req: reqLink({ label: 'GET (br)' }),
          orig: origLink({ label: '118/s' }),
          adm: admLink(),
          s2: s2Link({ label: 'GET (gzip)' }),
        },
        [
          { path: ['req'], kind: 'query', bounce: true, back: 'http', rate: 2.2 },
          { path: ['s2'], kind: 'query', bounce: true, back: 'http', rate: 1.6 },
          { path: ['req', 'orig'], kind: 'query', bounce: true, back: 'http', rate: 0.45 },
        ],
      ),
    },
    {
      short: 'Vary: UA trap',
      chapter: 'tradeoff',
      title: 'Vary: User-Agent shatters hit rate across shards',
      body: [
        'Next, a developer adds <code>Vary: User-Agent</code> to send slightly different markup by browser version. Unlike <code>Accept-Encoding</code>, browsers send thousands of distinct <code>User-Agent</code> strings across OS patches, mobile builds, and bots.',
        'CDN Edge splits <code>/products/A</code> into thousands of tiny shards that rarely repeat. Catalog hit rate crashes from 98% to 10% (810 misses + 100 <code>/cart</code> = 910 req/s to origin). Egress jumps to 27.3 MB/s, TTFB hits 165 ms, and overall edge hits fall to 9%.',
      ],
      callout: {
        kind: 'warn',
        text: 'Never put high-cardinality headers (ones with thousands of values, like <code>User-Agent</code> or <code>Cookie</code>) in <code>Vary</code>. Normalize device classes into a small header like <code>Device-Type: mobile|desktop</code> first.',
      },
      changes: [
        '− Shopper 2 node removed (focus on UA shard explosion)',
        '~ CDN edge splits A into thousands of UA shards (A1–A4)',
        '~ Origin traffic 118 → 910 req/s, Origin egress 3.5 → 27.3 MB/s',
        '~ Shopper TTFB 32 → 165 ms, Edge hit rate 88 → 9%',
      ],
      metrics: {
        originRps: { v: 910, tone: 'bad' },
        egressMb: { v: 27.3, tone: 'bad' },
        ttfbMs: { v: 165, tone: 'bad' },
        edgeHit: { v: 9, tone: 'bad' },
      },
      scene: scene(
        {
          browsersZone: browsersZone('thousands of UAs'),
          shoppers: shoppers({ sub: 'Chrome/131, Safari/18…', tags: [tag('165 ms avg TTFB', 'red')] }),
          browserLog: browserLog(['A'], { marks: [mark(0, '1 UA', 'orange', 'bottom')] }),
          cdnZone: cdnZone('9% edge hit!'),
          cdn: cdn({ sub: 'Vary: User-Agent', tags: [tag('shattered cache keys', 'red')] }),
          cdnLog: cdnLog(['A1', 'A2', 'A3', 'A4'], {
            cells: { '0-3': 'hot' },
            marks: [mark(0, '1,000s of shards', 'red', 'bottom')],
          }),
          origin: origin({ sub: 'Origin · 910/s', load: 0.91, state: 'hot' }),
          admin: admin({ tags: [tag('Vary: User-Agent', 'red')] }),
          info: info('High-cardinality Vary explosion', [
            '! Vary: User-Agent (thousands of strings)',
            '! Catalog hit rate: 98% → 10% (90 / 900)',
            '! Origin: 810 misses + 100 /cart = 910/s',
            '! Egress: 910 × 30 KB = 27.3 MB/s',
          ]),
        },
        { req: reqLink(), orig: origLink({ label: '910/s', tone: 'red' }), adm: admLink() },
        [edgeFlows(0.09, 3.2)],
      ),
    },
    {
      short: 'Must reval',
      chapter: 'technique',
      title: 'must-revalidate blocks stale reuse during origin errors',
      body: [
        'We drop <code>Vary: User-Agent</code> (back to <code>Vary: Accept-Encoding</code>) and add <code>must-revalidate</code>: <code>Cache-Control: public, max-age=300, s-maxage=3600, must-revalidate</code>.',
        'RFC 9111 lets caches serve stale copies when disconnected unless forbidden. Even though <code>s-maxage</code> already blocks shared caches, <code>must-revalidate</code> locks down browsers too. Once expired while origin is unreachable, caches fail closed with <code>504</code>.',
      ],
      callout: {
        kind: 'tip',
        text: 'Use <code>must-revalidate</code> when stale data is worse than an error (prices, stock limits). When uptime beats strict freshness, RFC 5861 adds <code>stale-if-error</code>.',
      },
      changes: [
        '~ Admin restores Vary: Accept-Encoding and adds must-revalidate',
        '~ Origin goes unreachable (timeout) just as entries expire',
        '~ Browsers and CDN refuse stale reuse and return 504 errors',
        '~ Origin traffic 910 → 0 req/s, Origin egress 27.3 → 0 MB/s',
        '~ Shopper TTFB 165 → 180 ms, Edge hit rate 9 → 0%',
      ],
      metrics: {
        originRps: { v: 0, tone: 'warn' },
        egressMb: { v: 0, tone: 'warn' },
        ttfbMs: { v: 180, tone: 'warn' },
        edgeHit: { v: 0, tone: 'warn' },
      },
      scene: scene(
        {
          browsersZone: browsersZone('block stale'),
          shoppers: shoppers({ sub: 'receives 504 error', tags: [tag('no stale price served', 'amber')] }),
          browserLog: browserLog(['A'], { cells: { 0: 'hot' }, marks: [mark(0, 'expired', 'red', 'bottom')] }),
          cdnZone: cdnZone('fail-closed on expiry'),
          cdn: cdn({ sub: 'must-revalidate active', tags: [tag('Age expired → 504', 'amber')] }),
          cdnLog: cdnLog(['A', 'A'], {
            cells: { 0: 'hot', 1: 'hot' },
            marks: [mark(0, 'expired', 'red', 'bottom')],
          }),
          origin: origin({ sub: 'Origin · down', state: 'down', load: 0 }),
          admin: admin({ tags: [tag('must-revalidate', 'amber')] }),
          info: info('must-revalidate during origin outage', [
            '> Entry expired (Age > max-age / s-maxage)',
            '! Origin unreachable (disconnected / timeout)',
            '! must-revalidate forbids serving stale copy',
            '+ Cache fails closed → 504 Gateway Timeout',
          ]),
        },
        { req: reqLink({ tone: 'amber' }), orig: origLink({ style: 'fail', label: 'timeout' }), adm: admLink() },
        [
          { path: ['req'], kind: 'query', bounce: true, back: 'fail', rate: 2.0 },
          { path: ['orig'], kind: 'fail', rate: 1.6 },
        ],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Standard HTTP caching from browser to edge',
      body: [
        '<ul class="takeaways"><li><b>Freshness &amp; Age:</b> <code>Cache-Control: public, max-age=300</code> caches in browsers and CDNs, while <code>s-maxage=3600</code> sets a longer shared TTL. Browsers subtract <code>Age</code> from <code>max-age</code>.</li><li><b>no-cache vs no-store:</b> <code>no-cache</code> still stores entries and requires validation before reuse; only <code>no-store</code> forbids storing anything anywhere.</li><li><b>Conditional 304:</b> <code>ETag</code> + <code>If-None-Match</code> validate unchanged payloads with tiny <code>304 Not Modified</code> headers, slashing egress.</li><li><b>Privacy &amp; Vary:</b> use <code>private, no-store</code> on <code>/cart</code>, key encodings with <code>Vary: Accept-Encoding</code>, and avoid high-cardinality <code>Vary: User-Agent</code>.</li><li><b>Strict expiry:</b> add <code>must-revalidate</code> when expired responses must fail closed instead of serving stale data during outages.</li></ul>',
      ],
      callout: {
        kind: 'next',
        text: 'Next up: <b>Modern Edge Standards: Targeted Control, Cache-Groups &amp; No-Vary-Search</b>. Replace coarse <code>Cache-Control</code> compromises with <code>CDN-Cache-Control</code>, <code>Cache-Status</code>, tag purges, and query normalization.',
      },
      changes: [
        '~ Origin recovers; steady RFC 9111 policy active',
        '~ Origin traffic 0 → 118 req/s, Origin egress 0 → 3.5 MB/s',
        '~ Shopper TTFB 180 → 32 ms, Edge hit rate 0 → 88%',
      ],
      metrics: {
        originRps: { v: 118, tone: 'none' },
        egressMb: { v: 3.5, tone: 'good' },
        ttfbMs: { v: 32, tone: 'good' },
        edgeHit: { v: 88, tone: 'good' },
      },
      scene: settledScene,
    },
  ],
};
