import { box, log, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// The cast: global Shoppers on the left, optional intermediate Corp proxy above,
// CDN Edge zone (with Edge PoP box + edge cache entries log) in the middle,
// Origin API on the right, Admin price editor below it, and a diagnostic panel.
const shoppers = (o = {}) => box(76, 166, 'Shoppers', { icon: 'users', tone: 'orange', sub: 'browsers', ...o });
const corp = (o = {}) => box(212, 58, 'Corp proxy', { icon: 'layers', tone: 'slate', sub: 'shared proxy', ...o });
const edgeZone = (sub, o = {}) => zone(430, 200, 250, 188, 'CDN Edge', { tone: 'teal', sub, ...o });
const edgeNode = (o = {}) => box(430, 166, 'Edge PoP', { icon: 'globe', tone: 'teal', sub: 'global edge', ...o });
const entries = (keys, o = {}) =>
  log(430, 258, 'edge cache', {
    slots: 5,
    to: keys.length,
    keys,
    labelAt: 'top',
    offsets: false,
    tone: 'teal',
    ...o,
  });
const origin = (o = {}) => box(704, 166, 'Origin API', { icon: 'service', tone: 'blue', sub: 'catalog', ...o });
const admin = (o = {}) => box(704, 344, 'Admin', { icon: 'gear', tone: 'amber', sub: 'price editor', ...o });
const info = (title, lines, o = {}) => panel(266, 416, title, lines, { w: 420, ...o });

const baseLinks = ({ toEdge = {}, toOrigin = {} } = {}) => ({
  toEdge: link('shoppers', 'edgeNode', { label: 'GET', fromSide: 'r', toSide: 'l', labelAt: 0.38, ...toEdge }),
  toOrigin: link('edgeNode', 'origin', { label: 'on miss', fromSide: 'r', toSide: 'l', ...toOrigin }),
});

const proxyLinks = ({ toEdge = {}, toOrigin = {}, toCorp = {}, corpToEdge = {} } = {}) => ({
  toEdge: link('shoppers', 'edgeNode', { label: 'GET', fromSide: 'r', toSide: 'l', toShift: 10, labelAt: 0.36, ...toEdge }),
  toCorp: link('shoppers', 'corp', { label: 'via proxy', fromSide: 't', toSide: 'l', labelAt: 0.45, ...toCorp }),
  corpToEdge: link('corp', 'edgeNode', { fromSide: 'r', toSide: 'l', toShift: -14, mid: 0.22, ...corpToEdge }),
  toOrigin: link('edgeNode', 'origin', { label: 'on miss', fromSide: 'r', toSide: 'l', ...toOrigin }),
});

const edgeTraffic = (hitWeight = 0.95, { rate = 2.6, missBack = 'http', hitBack = 'http' } = {}) => ({
  paths: [
    { path: ['toEdge'], weight: hitWeight, back: hitBack },
    { path: ['toEdge', 'toOrigin'], weight: +(1 - hitWeight).toFixed(2), back: missBack },
  ],
  pick: 'weights',
  kind: 'query',
  bounce: true,
  rate,
});

const settledScene = scene(
  {
    shoppers: shoppers(),
    edgeZone: edgeZone('RFC 9211–9875'),
    edgeNode: edgeNode({ sub: 'tag index active', tags: [tag('group "sale" purged', 'green')] }),
    entries: entries(['A', 'S', 'C1', 'C2', 'Q'], { cells: { '0-4': 'gone' } }),
    origin: origin({ load: 0.06 }),
    admin: admin({ tags: [tag('PATCH /prices', 'amber')] }),
    info: info('RFC 9875 Cache-Groups & invalidation', [
      '  GET response:   Cache-Groups: "cat-shoes", "sale"',
      '> PATCH response: Cache-Group-Invalidation: "sale"',
      '+ 1 unsafe response purges all 400 tagged pages',
      '# caches ignore invalidation headers on safe GET',
    ]),
  },
  {
    toEdge: link('shoppers', 'edgeNode', { label: 'GET', fromSide: 'r', toSide: 'l' }),
    toOrigin: link('edgeNode', 'origin', { label: 'GET miss', fromSide: 'r', fromShift: -12, toSide: 'l', toShift: -12, labelAt: 0.36 }),
    edgePatchOrigin: link('edgeNode', 'origin', { label: 'PATCH', fromSide: 'r', fromShift: 12, toSide: 'l', toShift: 12, labelAt: 0.72 }),
    admToEdge: link('admin', 'edgeNode', { label: 'PATCH /prices', fromSide: 'l', toSide: 'r', toShift: 12, mid: 0.72, labelAt: 0.38 }),
  },
  [
    edgeTraffic(0.98, { rate: 2.6 }),
    { path: ['admToEdge', 'edgePatchOrigin'], kind: 'record', bounce: true, back: 'inval', rate: 0.7 },
  ],
);

export default {
  id: 'modern-cdn-standards',
  title: 'Modern Edge Standards: Targeted Control, Cache-Groups & No-Vary-Search',
  summary: 'Target edge TTLs, standardize Cache-Status, collapse tracking URLs, and purge by Cache-Groups.',
  minutes: 11,
  level: 'intermediate',
  metrics: [
    { key: 'edgeHit', label: 'Edge hit rate', unit: '%', better: 'higher' },
    { key: 'browserMaxAge', label: 'Browser TTL', unit: 's' },
    { key: 'purgeUrls', label: 'Purge targets', better: 'lower' },
    { key: 'originRps', label: 'Origin load', unit: 'req/s', better: 'lower' },
  ],
  legend: [
    ['query', 'HTTP request'],
    'http',
    'inval',
    ['record', 'PATCH write'],
    ['fail', 'miss / stale / 503'],
  ],
  goals: [
    { text: 'Why CDN-Cache-Control splits edge and browser policy cleanly', step: 3 },
    { text: 'Standardizing CDN diagnostics with RFC 9211 Cache-Status', step: 4 },
    { text: 'Serving stale copies during refreshes and origin outages', step: 5 },
    { text: 'Collapsing tracking query noise with No-Vary-Search', step: 8 },
    { text: 'Invalidating grouped pages with RFC 9875 Cache-Groups', step: 10 },
  ],
  quiz: [
    {
      q: 'Origin API sends <code>Cache-Control: public, max-age=60, s-maxage=3600</code>. After a flash-sale price drop, Ops purges the CDN, yet shoppers behind a corporate office network still see old prices for 45 minutes. Why, and what fixes it?',
      options: [
        'Browsers apply s-maxage ahead of max-age; lower max-age to 0',
        'The CDN ignores purge calls on s-maxage entries; switch to no-cache',
        'Corporate proxies obey s-maxage; move 3600 s into CDN-Cache-Control',
        'RFC 9111 requires Vary: Host alongside s-maxage; add Vary: User-Agent',
      ],
      answer: 2,
      why: 'Under RFC 9111, <code>s-maxage</code> applies to every shared cache, including corporate and ISP forward proxies outside your CDN purge API. Moving the 3,600 s TTL into RFC 9213 <code>CDN-Cache-Control</code> targets only the CDN while leaving browsers and intermediate proxies at <code>max-age=60</code>.',
    },
    {
      q: 'A product response arrives with <code>Cache-Status: edge; hit; ttl=-12</code>. What happened at the CDN edge?',
      options: [
        'It served an entry 12 s past expiry under stale-while-revalidate or stale-if-error',
        'It forwarded the request upstream and waited on Origin API for 12 ms',
        'It rejected the stored copy and set a negative 12 s blocklist entry',
        'It skipped the edge cache completely because of Cache-Control: no-store',
      ],
      answer: 0,
      why: 'In RFC 9211 <code>Cache-Status</code>, <code>hit</code> confirms the edge served from cache without waiting on origin, while a negative <code>ttl=-12</code> means the copy was 12 s stale, allowed by directives like <code>stale-while-revalidate</code> or <code>stale-if-error</code>.',
    },
    {
      q: 'Shoppers view paginated reviews at <code>/shoes/a?page=2&amp;utm_source=ig&amp;fbclid=9</code>. Which <code>No-Vary-Search</code> header collapses ad-click misses without returning page 1 for page 2?',
      options: [
        'No-Vary-Search: params, except=("utm_source")',
        'No-Vary-Search: key-order, params=("page")',
        'No-Vary-Search: params=("utm_source")',
        'No-Vary-Search: key-order, params, except=("page")',
      ],
      answer: 3,
      why: 'Bare <code>params</code> ignores all query parameters, and <code>except=("page")</code> keeps <code>page</code> in the cache key while stripping <code>utm_source</code>, <code>fbclid</code>, and parameter order (<code>key-order</code>). Listing <code>utm_source</code> in <code>except</code> does the opposite, and omitting <code>fbclid</code> leaves ad-click misses.',
    },
    {
      q: 'Origin API tags shoe pages with <code>Cache-Groups: "cat-shoes", "sale"</code>. To invalidate all 400 sale pages automatically when Admin edits a price, what must happen?',
      options: [
        'Any shopper GET response returns Cache-Group-Invalidation: "sale"',
        'Admin’s unsafe PATCH through the edge returns Cache-Group-Invalidation: "sale"',
        'Origin API sends unquoted Cache-Group-Invalidation: sale on PATCH',
        'Admin issues 400 individual GET requests carrying Cache-Control: no-cache',
      ],
      answer: 1,
      why: 'Under RFC 9875, caches only act on <code>Cache-Group-Invalidation</code> when returned on an unsafe method like <code>POST</code>, <code>PUT</code>, <code>PATCH</code>, or <code>DELETE</code>, and ignore it on safe <code>GET</code> requests. Group names must also be double-quoted Structured Fields strings.',
    },
  ],
  steps: [
    {
      short: 'One header',
      chapter: 'setup',
      title: 'One Cache-Control header sets both browser and CDN TTLs',
      body: [
        'Shoppers request catalog pages through a corporate proxy and a global CDN edge in front of Origin API.',
        'To avoid trapping old prices in browsers, Origin API compromises with <code>Cache-Control: public, max-age=300</code>. Both browsers and the CDN cache for five minutes.',
        'In this example, 1,000 req/s hit the edge. Five-minute expirations leave a 91% edge hit rate and send 90 req/s to Origin API.',
      ],
      metrics: { edgeHit: 91, browserMaxAge: 300, purgeUrls: null, originRps: 90 },
      scene: scene(
        {
          shoppers: shoppers(),
          corp: corp({ tags: [tag('300 s TTL', 'slate')] }),
          edgeZone: edgeZone('300 s TTL'),
          edgeNode: edgeNode({ sub: 'RFC 9111 baseline' }),
          entries: entries(['A', 'B', 'C']),
          origin: origin({ load: 0.25 }),
          info: info('Single Cache-Control compromise', [
            '> Cache-Control: public, max-age=300',
            '# browsers: 300 s (too stale on flash sales)',
            '# CDN edge: 300 s (too short for high offload)',
          ]),
        },
        proxyLinks(),
        [
          edgeTraffic(0.91, { rate: 2.6 }),
          { path: ['toCorp'], kind: 'query', bounce: true, back: 'http', rate: 0.8 },
        ],
      ),
    },
    {
      short: 's-maxage leak',
      chapter: 'problem',
      title: 'Raising s-maxage traps intermediate proxies',
      body: [
        'To give browsers fresher prices (60 s) while caching an hour at the edge, Ops switches to <code>Cache-Control: public, max-age=60, s-maxage=3600</code>.',
        'Edge hit rate rises to 95%, cutting Origin API load from 90 to 50 req/s. However, RFC 9111 defines <code>s-maxage</code> for every shared cache: corporate and ISP proxies as well as your CDN.',
        'When Ops purges the CDN after a price edit, the corporate proxy cannot be purged and serves stale prices for up to 3,600 s.',
      ],
      callout: {
        kind: 'warn',
        text: '<code>s-maxage</code> leaks to every shared proxy on the path. You cannot purge a corporate forward proxy or an ISP cache.',
      },
      changes: [
        '~ Browser TTL 300 → 60 s',
        '~ Edge hit rate 91 → 95%, Origin load 90 → 50 req/s',
        '~ Corp proxy locks in 3,600 s stale copies',
      ],
      metrics: { edgeHit: 95, browserMaxAge: 60, purgeUrls: null, originRps: 50 },
      scene: scene(
        {
          shoppers: shoppers(),
          corp: corp({ state: 'hot', tags: [tag('3600 s stale!', 'red')] }),
          edgeZone: edgeZone('3600 s TTL'),
          edgeNode: edgeNode({ sub: 's-maxage=3600' }),
          entries: entries(['A', 'B', 'C']),
          origin: origin({ load: 0.14 }),
          info: info('RFC 9111 s-maxage ambiguity', [
            '> Cache-Control: max-age=60, s-maxage=3600',
            '  browsers:   60 s',
            '! Corp proxy: 3600 s (unpurgeable!)',
            '  CDN edge:   3600 s',
          ]),
        },
        proxyLinks({ toCorp: { tone: 'red' } }),
        [
          edgeTraffic(0.95, { rate: 2.6 }),
          { path: ['toCorp'], kind: 'query', bounce: true, back: 'fail', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'RFC 9213',
      chapter: 'solution',
      title: 'RFC 9213 splits edge and browser policy',
      body: [
        'Origin API adopts <span class="term">targeted cache control</span> (RFC 9213: directives aimed at a specific cache tier, such as CDNs) via a separate <code>CDN-Cache-Control</code> header.',
        'Only CDNs read <code>CDN-Cache-Control: max-age=3600</code> (or vendor headers like <code>Cloudflare-CDN-Cache-Control</code>). Browsers and intermediate proxies ignore it and obey <code>Cache-Control: public, max-age=60</code>.',
        'CDN Edge stays at a 95% hit rate and 50 req/s origin load while Corp proxy drops safely back to 60 s.',
      ],
      changes: [
        '+ CDN-Cache-Control: max-age=3600',
        '~ Corp proxy drops 3,600 → 60 s',
      ],
      metrics: { edgeHit: 95, browserMaxAge: 60, purgeUrls: null, originRps: 50 },
      scene: scene(
        {
          shoppers: shoppers(),
          corp: corp({ tags: [tag('60 s TTL', 'green')] }),
          edgeZone: edgeZone('RFC 9213 · 3600 s'),
          edgeNode: edgeNode({ sub: 'CDN-Cache-Control' }),
          entries: entries(['A', 'B', 'C']),
          origin: origin({ load: 0.14 }),
          info: info('RFC 9213 Targeted Cache Control', [
            '  Cache-Control:     public, max-age=60',
            '> CDN-Cache-Control: max-age=3600',
            '+ browsers & Corp proxy: 60 s',
            '+ CDN edge:              3600 s (purgeable)',
          ]),
        },
        proxyLinks(),
        [
          edgeTraffic(0.95, { rate: 2.6 }),
          { path: ['toCorp', 'corpToEdge'], kind: 'query', bounce: true, back: 'http', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Cache-Status',
      chapter: 'technique',
      title: 'RFC 9211 standardizes Cache-Status diagnostics',
      body: [
        'Every CDN used to invent its own debug header, from <code>X-Cache: HIT</code> to <code>CF-Cache-Status: EXPIRED</code>, breaking cross-vendor observability.',
        'RFC 9211 defines <span class="term">Cache-Status</span> as a uniform response header reporting hit, TTL, and forwarding status per hop from origin-nearest to edge-nearest.',
        'Each cache hop appends standardized tokens: <code>hit</code>, remaining <code>ttl</code> in seconds, why a request forwarded (<code>fwd=miss</code> or <code>fwd=uri-miss</code>), and <code>fwd-status=200</code>.',
      ],
      changes: [
        '− Corp proxy from focus view',
        '+ RFC 9211 Cache-Status header panel',
      ],
      metrics: { edgeHit: 95, browserMaxAge: 60, purgeUrls: null, originRps: 50 },
      scene: scene(
        {
          shoppers: shoppers(),
          edgeZone: edgeZone('RFC 9211 telemetry'),
          edgeNode: edgeNode({ sub: 'Cache-Status', tags: [tag('hit; ttl=412', 'teal')] }),
          entries: entries(['A', 'B', 'C']),
          origin: origin({ load: 0.14 }),
          info: info('RFC 9211 Cache-Status examples', [
            '> Cache-Status: edge; hit; ttl=412',
            '  Cache-Status: edge; fwd=miss; fwd-status=200',
            '# multi-hop: origin-nearest → edge-nearest',
            '  shield; hit; ttl=900, edge; fwd=miss',
          ]),
        },
        baseLinks({ toEdge: { label: 'Cache-Status' } }),
        [edgeTraffic(0.95, { rate: 2.6 })],
      ),
    },
    {
      short: 'Stale rules',
      chapter: 'technique',
      title: 'Serve stale copies during background refresh or outage',
      body: [
        'When an entry expires at second 3,601, shoppers stall behind an origin fetch, or see errors if Origin API briefly returns <code>503</code>.',
        'RFC 5861 defines two resilience directives usable in <code>CDN-Cache-Control</code>: <span class="term">stale-while-revalidate</span> (<code>60</code>) serves an expired entry immediately while refreshing asynchronously.',
        '<span class="term">stale-if-error</span> (<code>600</code>) keeps serving cached pages for 10 minutes during <code>500–504</code> origin outages. Edge hits climb to 97% and origin load falls to 30 req/s.',
      ],
      callout: {
        kind: 'tip',
        text: 'RFC 9211 reports grace hits with a negative <code>ttl</code>: <code>Cache-Status: edge; hit; ttl=-12</code>.',
      },
      changes: [
        '+ stale-while-revalidate=60 & stale-if-error=600',
        '~ Edge hit rate 95 → 97%, Origin load 50 → 30 req/s',
      ],
      metrics: { edgeHit: 97, browserMaxAge: 60, purgeUrls: null, originRps: 30 },
      scene: scene(
        {
          shoppers: shoppers(),
          edgeZone: edgeZone('RFC 5861 grace'),
          edgeNode: edgeNode({ sub: 'SWR=60 · SIE=600', tags: [tag('ttl=-12 served', 'teal')] }),
          entries: entries(['A', 'B', 'C'], { cells: { 0: 'hot' } }),
          origin: origin({ load: 0.1, tags: [tag('503 shielded', 'amber')] }),
          info: info('RFC 5861 resilience directives', [
            '> CDN-Cache-Control: max-age=3600,',
            '    stale-while-revalidate=60,',
            '    stale-if-error=600',
            '# instant edge reply + async origin refresh',
          ]),
        },
        baseLinks({ toOrigin: { label: 'async / 503', style: 'dashed' } }),
        [
          { path: ['toEdge'], kind: 'query', bounce: true, back: 'http', rate: 2.8 },
          { path: ['toOrigin'], kind: 'query', bounce: true, back: 'fail', rate: 0.45 },
        ],
      ),
    },
    {
      short: 'Immutable',
      chapter: 'technique',
      title: 'Immutable bundles stop reload revalidations',
      body: [
        'Even with a long <code>max-age</code>, pressing Reload on a hashed script like <code>app.8f4c1a.js</code> triggers conditional <code>If-None-Match</code> requests and <code>304 Not Modified</code> round trips.',
        'Adding <span class="term">immutable</span> (RFC 8246) via <code>Cache-Control: public, max-age=31536000, immutable</code> tells browsers the hashed asset never changes while fresh.',
        'Browsers skip reload checks completely while product HTML stays at 60 s. Eliminating reload 304s raises edge hits to 98% and drops Origin API to 20 req/s.',
      ],
      changes: [
        '+ Hashed bundles use max-age=31536000, immutable',
        '~ Edge hit rate 97 → 98%, Origin load 30 → 20 req/s',
      ],
      metrics: { edgeHit: 98, browserMaxAge: 60, purgeUrls: null, originRps: 20 },
      scene: scene(
        {
          shoppers: shoppers({ tags: [tag('no 304 on reload', 'green')] }),
          edgeZone: edgeZone('RFC 9213 + 8246'),
          edgeNode: edgeNode({ sub: 'HTML 60s / JS 1yr' }),
          entries: entries(['A', 'B', 'C']),
          origin: origin({ load: 0.06 }),
          info: info('HTML vs hashed static bundles', [
            '  HTML: Cache-Control: public, max-age=60',
            '        CDN-Cache-Control: max-age=3600',
            '> JS:   Cache-Control: public,',
            '        max-age=31536000, immutable',
          ]),
        },
        baseLinks(),
        [edgeTraffic(0.98, { rate: 2.6 })],
      ),
    },
    {
      short: 'Query noise',
      chapter: 'problem',
      title: 'Ad tracking query parameters shatter the edge cache',
      body: [
        'A social campaign drives shoppers to <code>/shoe-a?utm_source=ig</code>, <code>?utm_source=fb&amp;fbclid=9</code>, and reordered copies like <code>?fbclid=9&amp;utm_source=fb</code>.',
        'Standard caches key on the full URL string, query parameters included. Every tracking tag splits one identical page across separate misses, causing <span class="term">cache key fragmentation</span>.',
        'Half of the incoming traffic now carries unique ad queries. Edge hits plunge from 98% to 49%, slamming Origin API with 510 req/s for the same page.',
      ],
      callout: {
        kind: 'warn',
        text: 'Query fragmentation wastes edge RAM too: five copies of shoe A evict other popular products.',
      },
      changes: [
        '~ Cache fills with duplicate shoe A variants',
        '~ Edge hit rate 98 → 49%',
        '~ Origin load 20 → 510 req/s',
      ],
      metrics: { edgeHit: { v: 49, tone: 'bad' }, browserMaxAge: 60, purgeUrls: null, originRps: { v: 510, tone: 'bad' } },
      scene: scene(
        {
          shoppers: shoppers({ tags: [tag('?utm_ & fbclid', 'red')] }),
          edgeZone: edgeZone('key fragmentation'),
          edgeNode: edgeNode({ sub: '5 keys for shoe A', tags: [tag('49% hit rate', 'red')] }),
          entries: entries(['A1', 'A2', 'A3', 'A4', 'A5'], { cells: { '0-4': 'hot' } }),
          origin: origin({ load: 0.92, state: 'hot', tags: [tag('510 req/s!', 'red')] }),
          info: info('Three URLs, one product, three misses', [
            '! /shoe-a?utm_source=ig          → miss',
            '! /shoe-a?utm_source=fb&fbclid=9 → miss',
            '! /shoe-a?fbclid=9&utm_source=fb → miss',
            '# identical response stored as separate keys',
          ]),
        },
        baseLinks({ toEdge: { label: 'GET ?utm_...' }, toOrigin: { label: '510 req/s', tone: 'red' } }),
        [edgeTraffic(0.49, { rate: 3.4, missBack: 'fail' })],
      ),
    },
    {
      short: 'Query keys',
      chapter: 'solution',
      title: 'No-Vary-Search strips tracking noise from the cache key',
      body: [
        'Origin API returns <span class="term">No-Vary-Search</span>, a Structured Fields header declaring which query parameters and parameter ordering caches can ignore.',
        '<code>No-Vary-Search: key-order, params=("utm_source" "fbclid")</code> ignores listed ad parameters and query parameter order. Every campaign click collapses onto one cached <code>/shoe-a</code> entry.',
        'Edge hit rate rebounds from 49% to 98%, cutting Origin API load back to 20 req/s. When only a few parameters matter, invert the rule: <code>params, except=("q" "page")</code>.',
      ],
      callout: {
        kind: 'warn',
        text: 'Never strip parameters that change content, such as <code>page</code>, <code>sort</code>, or <code>currency</code>: bare <code>params</code> without <code>except</code> serves page 1 everywhere.',
      },
      changes: [
        '+ No-Vary-Search collapses 5 variants → 1 entry',
        '~ Edge hit rate 49 → 98%, Origin load 510 → 20 req/s',
      ],
      metrics: { edgeHit: 98, browserMaxAge: 60, purgeUrls: null, originRps: 20 },
      scene: scene(
        {
          shoppers: shoppers(),
          edgeZone: edgeZone('normalized key'),
          edgeNode: edgeNode({ sub: 'No-Vary-Search', tags: [tag('1 shared key', 'green')] }),
          entries: entries(['A']),
          origin: origin({ load: 0.06 }),
          info: info('No-Vary-Search Structured Fields', [
            '> No-Vary-Search: key-order,',
            '    params=("utm_source" "fbclid")',
            '# or allowlist only semantic parameters:',
            '  No-Vary-Search: key-order, params,',
            '    except=("q" "page")',
          ]),
        },
        baseLinks({ toEdge: { label: 'GET ?utm_...' } }),
        [edgeTraffic(0.98, { rate: 2.6 })],
      ),
    },
    {
      short: 'Purge storm',
      chapter: 'problem',
      title: 'One price change leaves 400 cached URLs stale',
      body: [
        'Admin drops shoe A’s price in Origin API via <code>PATCH /prices</code>. That single price appears across the product page, category listings, search results, and sale banners: 400 cached URLs.',
        'Purging by URL forces Ops to track down and submit 400 separate invalidation requests, or run slow wildcard sweeps.',
        'Until every URL purge finishes, shoppers see different prices between the sale page and the product page.',
      ],
      changes: [
        '+ Admin price editor',
        '+ Purge targets: 400 stale pages across catalog',
      ],
      metrics: { edgeHit: 98, browserMaxAge: 60, purgeUrls: { v: 400, tone: 'bad' }, originRps: 20 },
      scene: scene(
        {
          shoppers: shoppers(),
          edgeZone: edgeZone('400 stale URLs'),
          edgeNode: edgeNode({ sub: 'URL-keyed only', tags: [tag('400 URLs stale', 'red')] }),
          entries: entries(['A', 'S', 'C1', 'C2', 'Q'], { cells: { '0-4': 'hot' } }),
          origin: origin({ load: 0.06 }),
          admin: admin({ tags: [tag('400× PURGE', 'red')] }),
          info: info('URL-based purge blast radius', [
            '  Admin edits shoe A price → 400 pages stale:',
            '! /shoe-a, /sale, /cat/shoes?page=1..12,',
            '! /search?q=running, /deals/weekend ...',
            '# requires 400 separate purge API calls',
          ]),
        },
        {
          ...baseLinks(),
          admWrite: link('admin', 'origin', { label: 'PATCH /prices', fromSide: 't', toSide: 'b' }),
          admPurge: link('admin', 'edgeNode', {
            label: '400× PURGE',
            fromSide: 'l',
            toSide: 'r',
            toShift: 12,
            mid: 0.72,
            labelAt: 0.42,
            style: 'dashed',
            tone: 'red',
          }),
        },
        [
          edgeTraffic(0.98, { rate: 2.4 }),
          { path: ['admWrite'], kind: 'record', rate: 0.45 },
          { path: ['admPurge'], kind: 'inval', rate: 2.6 },
        ],
      ),
    },
    {
      short: 'Cache-Groups',
      chapter: 'solution',
      title: 'RFC 9875 invalidates 400 URLs with one group tag',
      body: [
        '<span class="term">Cache-Groups</span> (RFC 9875) attaches logical tags to stored responses using Structured Fields double-quoted string lists: <code>Cache-Groups: "cat-shoes", "sale"</code>.',
        'When Admin routes an unsafe <code>PATCH /prices</code> through CDN Edge, Origin API replies with <span class="term">Cache-Group-Invalidation</span>: <code>"sale"</code> to purge every stored entry in that group.',
        'CDN Edge drops all 400 tagged pages in one operation, cutting purge targets from 400 to 1. Caches ignore invalidation headers on safe <code>GET</code> responses.',
      ],
      callout: {
        kind: 'tip',
        text: 'Group names are case-sensitive, scoped to one origin, and non-cascading. Caches ignore <code>Cache-Group-Invalidation</code> on safe methods like <code>GET</code> and <code>HEAD</code>.',
      },
      changes: [
        '+ Cache-Groups: "cat-shoes", "sale"',
        '+ Cache-Group-Invalidation: "sale" on PATCH',
        '~ Purge targets 400 URLs → 1 group',
      ],
      metrics: { edgeHit: 98, browserMaxAge: 60, purgeUrls: 1, originRps: 20 },
      scene: settledScene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Five standards that fix modern edge caching',
      body: [
        `<ul class="takeaways">
          <li><b>RFC 9213 <code>CDN-Cache-Control</code>:</b> decouple edge TTLs from browser <code>Cache-Control</code> without leaking <code>s-maxage</code> to corporate proxies.</li>
          <li><b>RFC 9211 <code>Cache-Status</code>:</b> replace vendor headers with standardized <code>hit</code>, <code>ttl</code>, <code>fwd</code>, and <code>fwd-status</code> hops.</li>
          <li><b>RFC 5861 &amp; 8246:</b> serve stale on refresh (<code>stale-while-revalidate</code>) or 500–504 outages (<code>stale-if-error</code>), and skip reload 304s with <code>immutable</code>.</li>
          <li><b><code>No-Vary-Search</code>:</b> strip ad-tracking parameters and query key order without dropping semantic parameters like <code>page</code>.</li>
          <li><b>RFC 9875 <code>Cache-Groups</code>:</b> tag pages with quoted string groups and purge hundreds of URLs via <code>Cache-Group-Invalidation</code> on unsafe writes.</li>
        </ul>`,
      ],
      callout: {
        kind: 'next',
        text: 'Next up: <b>CDN Topology: PoPs, Origin Shield &amp; Collapsed Forwarding</b>. How multi-tier edge networks absorb global cold misses before they reach origin.',
      },
      metrics: { edgeHit: 98, browserMaxAge: 60, purgeUrls: 1, originRps: 20 },
      scene: settledScene,
    },
  ],
};
