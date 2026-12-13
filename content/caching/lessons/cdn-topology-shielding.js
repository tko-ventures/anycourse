import { box, panel, link, tag, scene } from '../../../engine/kit.js';

// The cast: global shoppers, 200 edge PoPs grouped into 3 regions (US 70, EU 70, AP 60),
// an Origin Shield L2 cache, an optional Failover Shield, Admin tag purger, Origin API,
// and Postgres Database.
const shoppers = (o = {}) => box(64, 200, 'Shoppers', { icon: 'users', tone: 'orange', sub: 'browsers', ...o });
const popUs = (o = {}) => box(226, 76, 'US PoPs', { icon: 'globe', tone: 'teal', sub: '70 PoPs', ...o });
const popEu = (o = {}) => box(226, 200, 'EU PoPs', { icon: 'globe', tone: 'teal', sub: '70 PoPs', ...o });
const popAp = (o = {}) => box(226, 324, 'AP PoPs', { icon: 'globe', tone: 'teal', sub: '60 PoPs', ...o });
const shield = (o = {}) => box(416, 195, 'Origin Shield', { icon: 'layers', tone: 'teal', sub: 'L2 edge cache', ...o });
const shield2 = (o = {}) => box(416, 305, 'Failover Shield', { icon: 'layers', tone: 'teal', sub: '2 regional L2s', ...o });
const origin = (o = {}) => box(612, 118, 'Origin API', { icon: 'service', tone: 'blue', sub: 'renderers', ...o });
const db = (o = {}) => box(736, 248, 'Database', { icon: 'db', tone: 'violet', sub: 'products', ...o });
const admin = (o = {}) => box(416, 56, 'Admin', { icon: 'gear', tone: 'amber', sub: 'price edit', ...o });
const info = (title, lines, o = {}) => panel(568, 424, title, lines, { w: 360, ...o });

// Links: shoppers → PoPs; PoPs → origin (direct) or PoPs → shield → origin; origin → db.
const shopperLinks = ({ u = {} } = {}) => ({
  rUs: link('shoppers', 'popUs', { fromSide: 'r', fromShift: -12, toSide: 'l', mid: 0.36, label: 'GET', ...u }),
  rEu: link('shoppers', 'popEu', { fromSide: 'r', toSide: 'l' }),
  rAp: link('shoppers', 'popAp', { fromSide: 'r', fromShift: 12, toSide: 'l', mid: 0.36 }),
});

const directOriginLinks = (o = {}) => ({
  u2o: link('popUs', 'origin', { fromSide: 'r', toSide: 'l', toShift: -12, mid: 0.52, label: 'miss', ...o }),
  e2o: link('popEu', 'origin', { fromSide: 'r', toSide: 'l', toShift: 8, mid: 0.45, ...o }),
  a2o: link('popAp', 'origin', { fromSide: 'r', toSide: 'b', toShift: -16, mid: 0.72, ...o }),
  o2d: link('origin', 'db', { fromSide: 'r', toSide: 't', label: 'SQL', labelAt: 0.55 }),
});

const shieldLinks = ({ u = {}, e = {}, a = {}, s = {} } = {}) => ({
  u2s: link('popUs', 'shield', { fromSide: 'r', toSide: 'l', toShift: -14, mid: 0.45, label: 'miss', labelAt: 0.50, ...u }),
  e2s: link('popEu', 'shield', { fromSide: 'r', toSide: 'l', ...e }),
  a2s: link('popAp', 'shield', { fromSide: 'r', toSide: 'l', toShift: 14, mid: 0.45, ...a }),
  s2o: link('shield', 'origin', { fromSide: 'r', toSide: 'l', mid: 0.50, label: '1× fetch', labelAt: 0.50, ...s }),
  o2d: link('origin', 'db', { fromSide: 'r', toSide: 't', label: 'SQL', labelAt: 0.55 }),
});

const edgeHits = (rate = 2.6) => [
  {
    paths: [
      { path: ['rUs'], weight: 0.34 },
      { path: ['rEu'], weight: 0.34 },
      { path: ['rAp'], weight: 0.32 },
    ],
    pick: 'weights',
    kind: 'query',
    bounce: true,
    back: 'http',
    rate,
  },
];

const settledScene = scene(
  {
    shoppers: shoppers(),
    popUs: popUs({ tags: [tag('bypass POST/private', 'amber')] }),
    popEu: popEu({ tags: [tag('98% warm 18 ms', 'green')] }),
    popAp: popAp({ tags: [tag('98% warm 18 ms', 'green')] }),
    shield: shield({ tags: [tag('coalesce public only', 'teal')] }),
    origin: origin({ load: 0.16 }),
    db: db({ load: 0.12 }),
    info: info('Coalescing safety rules', [
      '+ GET public → collapse (1×)',
      '! POST / PUT → never collapse',
      '! private / no-store → bypass',
      '! Auth / Cookie → key or bypass',
    ]),
  },
  {
    ...shopperLinks({ u: { label: 'GET, POST', mid: 0.34, labelAt: 0.42 } }),
    ...shieldLinks({ s: { label: '1× public' } }),
    bypass: link('popUs', 'origin', {
      fromSide: 'r',
      fromShift: -10,
      toSide: 't',
      toShift: -16,
      style: 'dashed',
      tone: 'amber',
      label: 'POST / private',
      labelAt: 0.50,
    }),
  },
  [
    ...edgeHits(2.4),
    { path: ['rEu', 'e2s', 's2o'], kind: 'query', bounce: true, back: 'http', rate: 0.45 },
    { path: ['rUs', 'bypass'], kind: 'query', bounce: true, back: 'http', rate: 0.85 },
    { path: ['o2d'], kind: 'query', bounce: true, back: 'ack', rate: 0.6 },
  ],
);

export default {
  id: 'cdn-topology-shielding',
  title: 'CDN Topology: PoPs, Origin Shield & Collapsed Forwarding',
  summary: 'How 200 edge PoPs, Origin Shield, collapsed forwarding, and tag-based ISR stop origin overload.',
  minutes: 10,
  level: 'intermediate',
  metrics: [
    { key: 'pops', label: 'Edge PoPs', constant: true },
    { key: 'originRps', label: 'Origin load', unit: 'req/s', better: 'lower' },
    { key: 'missFanout', label: 'Miss fan-out', unit: '×', better: 'lower' },
    { key: 'p95Ms', label: 'p95 latency', unit: 'ms', better: 'lower' },
  ],
  legend: [
    ['query', 'HTTP request'],
    ['http', 'HTTP / CDN response'],
    ['dup', 'duplicate miss'],
    ['inval', 'purge / revalidate'],
    ['ack', 'SQL reply'],
    ['fail', 'failed / timeout'],
  ],
  goals: [
    { text: 'Why independent edge PoPs cause 200× miss amplification', step: 2 },
    { text: 'How an Origin Shield tier collapses 200 misses down to 1', step: 3 },
    { text: 'Stopping concurrent bursts with collapsed forwarding', step: 5 },
    { text: 'Hiding rebuilds with soft purge, SWR, and tag-based ISR', step: 7 },
    { text: 'Handling shield hop latency and health-checked failover', step: 8 },
    { text: 'Bypassing collapsed forwarding on private and POST requests', step: 9 },
  ],
  quiz: [
    {
      q: 'Admin purges 20 sale pages across 200 edge PoPs. With an Origin Shield L2 tier in place, PoPs miss over 2 seconds rather than the same millisecond. How many fetches reach Origin API for those 20 pages?',
      options: [
        '4,000 fetches: every PoP still fetches its own missing copy',
        '200 fetches: each PoP fetches once and shares with others',
        '20 fetches: the first miss fills the Shield, others hit it',
        '1 fetch: Origin Shield bundles all 20 URLs into one request',
      ],
      answer: 2,
      why: 'Each of the 20 pages misses at the Shield once on the first PoP’s request, so Origin renders 20 responses. The remaining 199 PoPs hit the Shield’s warm L2 cache instead of crossing to Origin.',
    },
    {
      q: 'A TV spot drives 5,000 requests for product A inside the 150 ms origin render window before Origin Shield fills. What does collapsed forwarding do at the Shield?',
      options: [
        'Holds 4,999 duplicate misses in flight and fans out 1 origin reply',
        'Drops 4,999 requests with HTTP 503 so Origin only sees one fetch',
        'Forwards all 5,000 misses to Origin and caches the fastest response',
        'Bypasses Origin Shield and routes callers directly to Origin API',
      ],
      answer: 0,
      why: 'Request coalescing registers the first in-flight miss for A and pauses the other 4,999 callers on that single in-flight fetch. When Origin replies once, Shield caches A and delivers that response to every waiter.',
    },
    {
      q: 'Admin lowers product A’s price via <code>PATCH</code> through the CDN, and Origin API replies with <code>Cache-Group-Invalidation: "sku-A"</code> for 3 linked pages out of 10,000. How do soft purge and <code>stale-while-revalidate</code> keep <code>p95 latency</code> near 18 ms?',
      options: [
        'PoPs hard-delete all 10,000 keys and warm them synchronously first',
        'PoPs block incoming shoppers for 185 ms while Origin rebuilds HTML',
        'PoPs ignore invalidation headers until the full 24-hour TTL ends',
        'PoPs mark only those 3 pages stale and refresh them asynchronously',
      ],
      answer: 3,
      why: 'Tag-based invalidation scopes the purge to the 3 pages tagged <code>"sku-A"</code>, leaving 9,997 warm. Soft purge with <code>stale-while-revalidate</code> serves the existing copy in 18 ms while background fetches update the edge.',
    },
    {
      q: 'Shoppers Alice and Bob hit <code>GET /account</code> (<code>Cache-Control: private, no-store</code>) within the same millisecond at a PoP. Why must the CDN disable collapsed forwarding here?',
      options: [
        'Private routes use GET, which CDNs cannot hold in memory queues',
        'Coalescing private responses can leak Alice’s account page to Bob',
        'Disabling coalescing removes the 25 ms regional Origin Shield hop',
        'Origin API rejects collapsed requests unless tagged Cache-Groups',
      ],
      answer: 1,
      why: 'Collapsed forwarding shares one upstream response across concurrent waiters. Requests carrying cookies, <code>Authorization</code>, unsafe methods like <code>POST</code>, or <code>private</code>/<code>no-store</code> routes must bypass coalescing so user data never crosses.',
    },
  ],
  steps: [
    {
      short: 'Edge PoPs',
      chapter: 'setup',
      title: '200 edge PoPs serve warm pages in 18 ms',
      body: [
        'Our shop serves 10,000 req/s globally through 200 <span class="term">edge PoPs</span> (Points of Presence: regional CDN servers placed near shoppers in the US, EU, and AP).',
        'Each PoP holds an independent local cache. At a 98% edge hit rate, shoppers receive warm product pages in 18 ms p95 while only 200 req/s of long-tail misses reach Origin API.',
      ],
      callout: { kind: 'tip', text: 'Traffic, latency, and capacity numbers in this lesson are illustrative, scaled for a single global online storefront.' },
      metrics: { pops: 200, originRps: 200, missFanout: 1, p95Ms: 18 },
      scene: scene(
        {
          shoppers: shoppers(),
          popUs: popUs({ tags: [tag('98% warm 18 ms', 'green')] }),
          popEu: popEu({ tags: [tag('98% warm 18 ms', 'green')] }),
          popAp: popAp({ tags: [tag('98% warm 18 ms', 'green')] }),
          origin: origin({ load: 0.14 }),
          db: db({ load: 0.10 }),
          info: info('Warm edge baseline (illustrative)', [
            '  Traffic      10,000 req/s (200 PoPs)',
            '  Edge hit     98% → 18 ms p95',
            '  Origin load  200 req/s (long tail)',
            '# each PoP caches independently',
          ]),
        },
        { ...shopperLinks(), ...directOriginLinks({ label: '2% miss', labelAt: 0.45 }) },
        [
          ...edgeHits(2.8),
          { path: ['rUs', 'u2o', 'o2d'], kind: 'query', bounce: true, back: 'http', rate: 0.5 },
        ],
      ),
    },
    {
      short: '200× fan-out',
      chapter: 'problem',
      title: 'Every PoP misses independently: 200× amplification',
      body: [
        'Admin launches a sale and purges 20 popular product pages. Because all 200 PoPs cache independently, every PoP misses on every purged page.',
        'That creates <span class="term">miss amplification</span>: one uncached item triggers one origin fetch per edge PoP. When all 200 PoPs miss inside one second, 20 × 200 = 4,000 extra fetches push Origin load to 4,200 req/s. That saturates an API built for 1,500 req/s and spikes p95 latency to 420 ms.',
      ],
      callout: { kind: 'warn', text: 'Adding more PoPs brings content closer to shoppers, yet multiplies cold-cache origin spikes linearly unless misses are consolidated.' },
      changes: [
        '~ 20 sale pages purged across 200 PoPs',
        '~ Miss fan-out 1× → 200×',
        '~ Origin load 200 → 4,200 req/s (overloaded)',
        '~ p95 latency 18 → 420 ms',
      ],
      metrics: { pops: 200, originRps: { v: 4200, tone: 'bad' }, missFanout: { v: 200, tone: 'bad' }, p95Ms: { v: 420, tone: 'bad' } },
      scene: scene(
        {
          shoppers: shoppers(),
          popUs: popUs({ tags: [tag('70 PoP misses', 'red')] }),
          popEu: popEu({ tags: [tag('70 PoP misses', 'red')] }),
          popAp: popAp({ tags: [tag('60 PoP misses', 'red')] }),
          origin: origin({ load: 1, state: 'hot', tags: [tag('4,200 req/s overload', 'red')] }),
          db: db({ load: 0.9, state: 'hot', sub: 'queued SQL' }),
          info: info('200× cold miss amplification', [
            '! 20 pages × 200 PoPs = 4,000',
            '! 200 base + 4,000 = 4,200 req/s',
            '! Origin limit: ~1,500 req/s',
            '# 200 PoPs fetch separately',
          ]),
        },
        { ...shopperLinks(), ...directOriginLinks({ tone: 'red', label: '200× miss' }) },
        [
          {
            paths: [
              { path: ['rUs', 'u2o'], weight: 0.34 },
              { path: ['rEu', 'e2o'], weight: 0.34 },
              { path: ['rAp', 'a2o'], weight: 0.32 },
            ],
            pick: 'weights',
            kind: 'dup',
            bounce: true,
            back: 'fail',
            rate: 3.4,
          },
          { path: ['o2d'], kind: 'dup', bounce: true, back: 'fail', rate: 2.4 },
        ],
      ),
    },
    {
      short: 'Origin Shield',
      chapter: 'solution',
      title: 'Origin Shield collapses 200 misses down to 1',
      body: [
        'Place an <span class="term">Origin Shield</span> between all 200 PoPs and Origin API: a shared regional L2 edge cache sitting close to origin. Every PoP now routes misses through that Shield.',
        'A US PoP misses first and pulls each purged page once (20 × 1 = 20 fetches, 220 req/s total). The other 199 PoPs hit the Shield’s L2 cache, cutting miss fan-out to 1× and p95 latency to 68 ms.',
      ],
      callout: { kind: 'insight', text: 'CDNs call this tiered caching (Cloudflare Tiered Cache, Fastly Shielding, CloudFront Origin Shield). Always place the Shield near your origin.' },
      changes: [
        '+ Origin Shield L2 cache between PoPs and Origin',
        '~ Remaining 199 PoPs hit Shield instead of Origin',
        '~ Miss fan-out 200× → 1×',
        '~ Origin load 4,200 → 220 req/s',
        '~ p95 latency 420 → 68 ms',
      ],
      metrics: { pops: 200, originRps: { v: 220, tone: 'good' }, missFanout: { v: 1, tone: 'good' }, p95Ms: 68 },
      scene: scene(
        {
          shoppers: shoppers(),
          popUs: popUs({ tags: [tag('1st fill', 'teal')] }),
          popEu: popEu({ tags: [tag('hit at Shield', 'green')] }),
          popAp: popAp({ tags: [tag('hit at Shield', 'green')] }),
          shield: shield({ tags: [tag('L2 hit for 199 PoPs', 'green')] }),
          origin: origin({ load: 0.16 }),
          db: db({ load: 0.12 }),
          info: info('Tiered L2 shielding', [
            '+ US miss fills Shield once (1×)',
            '+ EU & AP misses hit Shield L2',
            '+ 20 pages × 1 = 20 fetches',
            '# 200 base + 20 = 220 req/s',
          ]),
        },
        { ...shopperLinks(), ...shieldLinks() },
        [
          { path: ['rUs', 'u2s', 's2o', 'o2d'], kind: 'query', bounce: true, back: 'http', rate: 0.8 },
          { path: ['rEu', 'e2s'], kind: 'query', bounce: true, back: 'http', rate: 1.5 },
          { path: ['rAp', 'a2s'], kind: 'query', bounce: true, back: 'http', rate: 1.5 },
        ],
      ),
    },
    {
      short: 'Shield race',
      chapter: 'problem',
      title: '5,000 concurrent misses race through an empty Shield',
      body: [
        'Origin Shield stops sequential PoP misses across seconds, not simultaneous misses inside one render window. A TV spot sends 5,000 shoppers across 200 PoPs to new product A within 100 ms before the 150 ms origin render returns.',
        'When thousands of concurrent misses for one uncached item strike together before the cache fills, they trigger an <span class="term">edge stampede</span>. With A still absent from Shield, all 5,000 misses tunnel straight to Origin (5,200 req/s), driving p95 latency to 610 ms.',
      ],
      changes: [
        '~ Flash launch: 5,000 concurrent misses in 100 ms',
        '~ Uncached misses pass Shield to Origin',
        '~ Miss fan-out 1× → 5,000×',
        '~ Origin load 220 → 5,200 req/s',
        '~ p95 latency 68 → 610 ms',
      ],
      metrics: { pops: 200, originRps: { v: 5200, tone: 'bad' }, missFanout: { v: 5000, tone: 'bad' }, p95Ms: { v: 610, tone: 'bad' } },
      scene: scene(
        {
          shoppers: shoppers(),
          popUs: popUs({ tags: [tag('burst misses', 'red')] }),
          popEu: popEu({ tags: [tag('burst misses', 'red')] }),
          popAp: popAp({ tags: [tag('burst misses', 'red')] }),
          shield: shield({ state: 'hot', tags: [tag('5,000 misses pass', 'red')] }),
          origin: origin({ load: 1, state: 'hot', tags: [tag('5,200 req/s overload', 'red')] }),
          db: db({ load: 0.95, state: 'hot', sub: 'saturated' }),
          info: info('Intra-millisecond Shield race', [
            '! 5,000 hits in 100 ms (150 ms fill)',
            '! Shield has no cached A yet',
            '! 5,000 misses tunnel to Origin',
            '! 200 + 5,000 = 5,200 req/s',
          ]),
        },
        {
          ...shopperLinks(),
          ...shieldLinks({ u: { tone: 'red', label: '5k misses' }, e: { tone: 'red' }, a: { tone: 'red' }, s: { tone: 'red', label: '5,000×' } }),
        },
        [
          {
            paths: [
              { path: ['rUs', 'u2s', 's2o'], weight: 0.34 },
              { path: ['rEu', 'e2s', 's2o'], weight: 0.34 },
              { path: ['rAp', 'a2s', 's2o'], weight: 0.32 },
            ],
            pick: 'weights',
            kind: 'dup',
            bounce: true,
            back: 'fail',
            rate: 3.6,
          },
          { path: ['o2d'], kind: 'dup', bounce: true, back: 'fail', rate: 2.6 },
        ],
      ),
    },
    {
      short: 'Coalescing',
      chapter: 'solution',
      title: 'Collapsed forwarding holds 4,999 misses for 1 reply',
      body: [
        'Enable <span class="term">collapsed forwarding</span> (request coalescing), which merges concurrent misses for one key into a single origin fetch. When the first miss for <code>/products/A</code> hits the PoPs and Shield, Shield tracks that key in a wait table.',
        'The remaining 4,999 misses wait on that single in-flight fetch instead of hitting Origin. When Origin replies once, Shield caches A and fans out copies to all 5,000 waiters. Origin load drops to 201 req/s and cold burst p95 latency falls to 185 ms.',
      ],
      callout: { kind: 'tip', text: 'Enabling coalescing at each edge PoP bounds Shield traffic to 1 fetch per PoP per key. Shield then collapses those 200 down to 1.' },
      changes: [
        '+ Collapsed forwarding wait table at Shield',
        '~ 4,999 duplicate misses held for 1 reply',
        '~ Miss fan-out 5,000× → 1×',
        '~ Origin load 5,200 → 201 req/s',
        '~ p95 latency 610 → 185 ms',
      ],
      metrics: { pops: 200, originRps: { v: 201, tone: 'good' }, missFanout: { v: 1, tone: 'good' }, p95Ms: { v: 185, tone: 'good' } },
      scene: scene(
        {
          shoppers: shoppers(),
          popUs: popUs({ tags: [tag('coalesced wait', 'teal')] }),
          popEu: popEu({ tags: [tag('coalesced wait', 'teal')] }),
          popAp: popAp({ tags: [tag('coalesced wait', 'teal')] }),
          shield: shield({ tags: [tag('1 fetch · 4,999 held', 'teal')] }),
          origin: origin({ load: 0.14 }),
          db: db({ load: 0.10 }),
          info: info('Collapsed forwarding table', [
            '  key: GET /products/A',
            '> 1 in-flight fetch to Origin',
            '+ 4,999 callers wait in RAM',
            '+ 1 response fans out to all',
          ]),
        },
        { ...shopperLinks(), ...shieldLinks({ u: { label: 'coalesced' }, s: { label: '1× fetch', tone: 'teal' } }) },
        [
          {
            paths: [
              { path: ['rUs', 'u2s'], weight: 0.34 },
              { path: ['rEu', 'e2s'], weight: 0.34 },
              { path: ['rAp', 'a2s'], weight: 0.32 },
            ],
            pick: 'weights',
            kind: 'query',
            bounce: true,
            back: 'http',
            rate: 2.6,
          },
          { path: ['s2o', 'o2d'], kind: 'query', bounce: true, back: 'http', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'Soft purge',
      chapter: 'technique',
      title: 'Soft purge and stale-while-revalidate hide rebuild waits',
      body: [
        'A hard delete forces callers to wait 185 ms while Origin rebuilds HTML. Use a <span class="term">soft purge</span> to mark cached entries stale while keeping their bytes ready to serve.',
        'Pair that with <code>Cache-Control: s-maxage=300, stale-while-revalidate=60</code> (RFC 9111 / RFC 5861). When A turns stale, PoPs serve shoppers locally in 18 ms while one collapsed background revalidation updates Shield and PoPs asynchronously.',
      ],
      callout: { kind: 'tip', text: 'Use <code>CDN-Cache-Control</code> (RFC 9213) to apply <code>stale-while-revalidate</code> on edge tiers while keeping browser TTLs shorter.' },
      changes: [
        '+ Soft purge marks stale instead of deleting',
        '+ Background stale-while-revalidate fetch',
        '~ p95 latency 185 → 18 ms',
      ],
      metrics: { pops: 200, originRps: 201, missFanout: 1, p95Ms: { v: 18, tone: 'good' } },
      scene: scene(
        {
          shoppers: shoppers(),
          popUs: popUs({ tags: [tag('serve stale 18 ms', 'green')] }),
          popEu: popEu({ tags: [tag('serve stale 18 ms', 'green')] }),
          popAp: popAp({ tags: [tag('serve stale 18 ms', 'green')] }),
          shield: shield({ tags: [tag('1 async refresh', 'amber')] }),
          origin: origin({ load: 0.14 }),
          db: db({ load: 0.10 }),
          info: info('Soft purge + SWR (RFC 5861)', [
            '  s-maxage=300',
            '  stale-while-revalidate=60',
            '+ Shoppers: instant 18 ms hit',
            '+ Shield: 1 async background fill',
          ]),
        },
        { ...shopperLinks(), ...shieldLinks({ u: { style: 'dashed', label: 'async' }, e: { style: 'dashed' }, a: { style: 'dashed' }, s: { tone: 'amber', label: 'bg fill' } }) },
        [
          ...edgeHits(2.8),
          { path: ['s2o'], kind: 'inval', bounce: true, back: 'http', rate: 0.55 },
          { path: ['o2d'], kind: 'query', bounce: true, back: 'ack', rate: 0.45 },
        ],
      ),
    },
    {
      short: 'Tag-based ISR',
      chapter: 'technique',
      title: 'Tag-based ISR rebuilds only invalidated pages',
      body: [
        'Modern frameworks pair Origin Shield with <span class="term">Incremental Static Regeneration</span> (ISR), keeping pre-rendered pages at the edge and rebuilding them asynchronously on demand.',
        'Responses carry RFC 9875 <code>Cache-Groups: "sku-A", "shoes"</code> (surrogate keys). When Admin routes <code>PATCH /A</code> through Shield, Origin API returns <code>Cache-Group-Invalidation: "sku-A"</code> to soft-purge 3 linked pages. ISR rebuilds them asynchronously (203 req/s: 200 base + 3) while 9,997 SKUs stay warm at 18 ms.',
      ],
      changes: [
        '+ Admin PATCH → Origin returns Cache-Group-Invalidation',
        '+ 3 tagged pages rebuild asynchronously via ISR',
        '~ Origin load 201 → 203 req/s',
      ],
      metrics: { pops: 200, originRps: { v: 203, tone: 'none' }, missFanout: 1, p95Ms: 18 },
      scene: scene(
        {
          shoppers: shoppers(),
          popUs: popUs({ tags: [tag('9,997 SKUs warm', 'green')] }),
          popEu: popEu({ tags: [tag('9,997 SKUs warm', 'green')] }),
          popAp: popAp({ tags: [tag('9,997 SKUs warm', 'green')] }),
          admin: admin(),
          shield: shield({ tags: [tag('ISR 3 pages', 'amber')] }),
          origin: origin({ load: 0.15 }),
          db: db({ load: 0.11 }),
          info: info('Tag-based ISR (RFC 9875)', [
            '  Cache-Groups: "sku-A", "shoes"',
            '> PATCH → Cache-Group-Invalidation',
            '+ 3 pages rebuild async (SWR)',
            '+ 9,997 other SKUs stay 18 ms',
          ]),
        },
        {
          ...shopperLinks(),
          ...shieldLinks({ u: { style: 'dashed', label: 'async SWR' }, e: { style: 'dashed' }, a: { style: 'dashed' }, s: { tone: 'amber', label: '3× ISR' } }),
          a2sh: link('admin', 'shield', { fromSide: 'b', toSide: 't', toShift: 22, tone: 'amber', label: 'PATCH /A' }),
        },
        [
          ...edgeHits(2.8),
          { path: ['a2sh', 's2o'], kind: 'query', bounce: true, back: 'inval', rate: 0.55 },
          { path: ['s2o'], kind: 'inval', bounce: true, back: 'http', rate: 0.6 },
          { path: ['o2d'], kind: 'query', bounce: true, back: 'ack', rate: 0.5 },
        ],
      ),
    },
    {
      short: 'Shield cost',
      chapter: 'tradeoff',
      title: 'Trade-off: extra hop latency and shield failover',
      body: [
        'Origin Shield adds one regional hop (~15–30 ms, here 25 ms) on every cold miss and concentrates 200 PoPs onto one L2 cluster. Without active routing health checks, a saturated or offline Shield becomes a regional bottleneck.',
        'Prevent single points of failure with <span class="term">shield failover</span>: health probes automatically reroute PoPs to secondary regional backup shields. During cutover across 2 cold backup shields, 10 cold misses add 10 × 2 = 20 fetches (220 req/s). Cold fills plus the extra hop lift p95 latency to 95 ms.',
      ],
      callout: { kind: 'warn', text: 'Pair Origin Shield with <code>stale-if-error=300</code> (RFC 5861) so PoPs keep serving warm pages if a Shield or Origin briefly returns 500–504.' },
      changes: [
        '− Admin price edit',
        '+ Failover Shield · Primary Shield down',
        '~ Miss fan-out 1× → 2×, Origin load 203 → 220 req/s',
        '~ p95 latency 18 → 95 ms',
      ],
      metrics: { pops: 200, originRps: { v: 220, tone: 'warn' }, missFanout: { v: 2, tone: 'warn' }, p95Ms: { v: 95, tone: 'warn' } },
      scene: scene(
        {
          shoppers: shoppers(),
          popUs: popUs({ tags: [tag('rerouted to L2', 'amber')] }),
          popEu: popEu({ tags: [tag('rerouted to L2', 'amber')] }),
          popAp: popAp({ tags: [tag('rerouted to L2', 'amber')] }),
          shield: shield({ state: 'down', tags: [tag('unhealthy', 'red')] }),
          shield2: shield2({ tags: [tag('failover +25 ms hop', 'amber')] }),
          origin: origin({ load: 0.16 }),
          db: db({ load: 0.12 }),
          info: info('Shield trade-offs & failover', [
            '  Cold miss penalty: +25 ms hop',
            '! Single Shield = regional SPOF',
            '+ Health probes → 2 backup shields',
            '+ Miss fan-out bounded to 2×',
          ]),
        },
        {
          ...shopperLinks(),
          e2s: link('popEu', 'shield', { fromSide: 'r', toSide: 'l', style: 'fail' }),
          u2s2: link('popUs', 'shield2', { fromSide: 'r', toSide: 'l', toShift: -14, mid: 0.35, tone: 'amber', label: 'failover', labelAt: 0.38 }),
          e2s2: link('popEu', 'shield2', { fromSide: 'r', fromShift: 10, toSide: 'l', mid: 0.45, tone: 'amber' }),
          a2s2: link('popAp', 'shield2', { fromSide: 'r', toSide: 'l', toShift: 14, mid: 0.65, tone: 'amber' }),
          s22o: link('shield2', 'origin', { fromSide: 'r', toSide: 'b', mid: 0.55, label: '2× fetch', labelAt: 0.58 }),
          o2d: link('origin', 'db', { fromSide: 'r', toSide: 't', label: 'SQL', labelAt: 0.55 }),
        },
        [
          ...edgeHits(2.2),
          { path: ['e2s'], kind: 'fail', rate: 0.6 },
          {
            paths: [
              { path: ['rUs', 'u2s2', 's22o'], weight: 0.4 },
              { path: ['rEu', 'e2s2', 's22o'], weight: 0.3 },
              { path: ['rAp', 'a2s2', 's22o'], weight: 0.3 },
            ],
            pick: 'weights',
            kind: 'query',
            bounce: true,
            back: 'http',
            rate: 1.2,
          },
          { path: ['o2d'], kind: 'query', bounce: true, back: 'ack', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'Safe bypass',
      chapter: 'tradeoff',
      title: 'Never collapse private or unsafe requests',
      body: [
        'Primary Shield recovers, leaving one subtle hazard: coalescing across users. Suppose Alice and Bob hit <code>GET /account</code> or send <code>POST /checkout</code> in the same millisecond. Collapsing them could hand Alice’s private page to Bob or drop an order.',
        'Edges must disable collapsed forwarding for unsafe methods (<code>POST</code>, <code>PUT</code>) and uncacheable requests (cookies, <code>Authorization</code>, or <code>Cache-Control: private, no-store</code> responses). Passing 40 req/s uncached raises Origin load to 240 req/s (200 base + 40 bypass) while catalog p95 stays 18 ms.',
      ],
      callout: { kind: 'warn', text: 'Check <code>Cache-Status</code> (RFC 9211) headers in production to confirm private routes report <code>fwd=bypass</code> instead of <code>collapsed</code>.' },
      changes: [
        '− Failover Shield',
        '+ Private / POST bypass path straight to Origin',
        '~ Origin Shield healthy · Origin load 220 → 240 req/s',
        '~ Miss fan-out 2× → 1×, p95 latency 95 → 18 ms',
      ],
      metrics: { pops: 200, originRps: { v: 240, tone: 'none' }, missFanout: { v: 1, tone: 'good' }, p95Ms: { v: 18, tone: 'good' } },
      scene: settledScene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Coordinating global PoPs, shields, and origins',
      body: [
        '<ul class="takeaways"><li><b>200 independent PoPs amplify misses:</b> a purge or cold launch sends 200× duplicate fetches straight to your origin.</li><li><b>Origin Shield adds a shared L2 edge tier:</b> the first PoP fills the Shield once, and the remaining 199 PoPs hit the Shield.</li><li><b>Collapsed forwarding stops intra-millisecond stampedes:</b> concurrent misses for the same key wait on one in-flight origin fetch.</li><li><b>Soft purge and tag-based ISR keep p95 flat:</b> <code>stale-while-revalidate</code> plus RFC 9875 <code>Cache-Groups</code> rebuild invalidated pages asynchronously.</li><li><b>Respect shield trade-offs:</b> plan for +15–30 ms cold hop latency, health-checked shield failover, and bypassing coalescing on private or unsafe requests.</li></ul>',
      ],
      callout: { kind: 'next', text: 'Next up: <b>DB Buffer Pools, OS Page Cache &amp; Incremental SQL Caches</b>. Why database page caches alone cannot save join-heavy APIs, and how streaming SQL caches stay fresh.' },
      metrics: { pops: 200, originRps: { v: 240, tone: 'none' }, missFanout: { v: 1, tone: 'good' }, p95Ms: { v: 18, tone: 'good' } },
      scene: settledScene,
    },
  ],
};
