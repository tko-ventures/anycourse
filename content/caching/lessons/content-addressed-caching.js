import { box, log, zone, panel, link, tag, mark, scene } from '../../../engine/kit.js';

// Shared world: Shoppers on the left, CDN & Browser (zone + edge/browser log) in center,
// Product page (serving index.html) and Deploy (releasing bundles) top-right, Artifact
// Store (zone + box + blobs log) middle-right, optional CI Runner (Steps 6–10) bottom-center,
// and an info panel along the bottom.
const shoppers = (o = {}) => box(68, 108, 'Shoppers', { icon: 'users', tone: 'orange', sub: 'browsers', ...o });

const cdnZone = (sub = 'max-age 1 d', o = {}) =>
  zone(262, 146, 226, 196, 'CDN & Browser', { tone: 'teal', sub, ...o });
const cdn = (o = {}) =>
  box(262, 106, 'CDN & Browser', { icon: 'globe', tone: 'teal', sub: 'shared + local', ...o });
const edgeLog = (keys, o = {}) =>
  log(262, 184, 'cached', { slots: 4, to: keys.length, keys, labelAt: 'top', offsets: false, tone: 'teal', ...o });

const origin = (o = {}) =>
  box(496, 74, 'Product page', { icon: 'service', tone: 'blue', sub: 'index.html', w: 146, ...o });
const deploy = (o = {}) =>
  box(734, 74, 'Deploy', { icon: 'gear', tone: 'amber', sub: 'release v1', ...o });

const storeZone = (sub = 'mutable assets', o = {}) =>
  zone(560, 242, 292, 192, 'Artifact Store', { tone: 'violet', sub, ...o });
const store = (o = {}) =>
  box(560, 206, 'Artifact Store', { icon: 'box', tone: 'violet', sub: 'JS, CSS & layers', ...o });
const blobs = (keys, o = {}) =>
  log(570, 282, 'blobs', { slots: 8, to: keys.length, keys, labelAt: 'top', offsets: false, tone: 'violet', ...o });

const ci = (o = {}) =>
  box(262, 300, 'CI Runner', { icon: 'code', tone: 'blue', sub: 'build + OCI', ...o });

const info = (title, lines, o = {}) => panel(420, 428, title, lines, { w: 460, ...o });

const req = (o = {}) => link('shoppers', 'cdn', { label: 'GET', fromSide: 'r', toSide: 'l', labelAt: 0.45, ...o });
const toOrigin = (o = {}) =>
  link('cdn', 'origin', { label: 'HTML', fromSide: 'r', fromShift: -10, toSide: 'l', mid: 0.45, labelAt: 0.78, ...o });
const toStore = (o = {}) =>
  link('cdn', 'store', {
    label: 'assets',
    fromSide: 'r',
    fromShift: 12,
    toSide: 'l',
    toShift: -10,
    mid: 0.42,
    labelAt: 0.84,
    ...o,
  });
const pushHtml = (o = {}) => link('deploy', 'origin', { label: 'HTML', fromSide: 'l', toSide: 'r', labelAt: 0.50, ...o });
const pushBlob = (o = {}) =>
  link('deploy', 'store', { label: 'push', fromSide: 'b', toSide: 'r', labelAt: 0.34, ...o });
const ciStore = (o = {}) =>
  link('ci', 'store', { label: 'digest', fromSide: 'r', toSide: 'l', toShift: 12, mid: 0.44, labelAt: 0.28, ...o });

const webFlows = (hitWeight = 0.96, { rate = 2.6, assetBack = 'http', htmlRate = 0.4 } = {}) => [
  {
    paths: [
      { path: ['req'], weight: hitWeight },
      { path: ['req', 'toStore'], weight: +(1 - hitWeight).toFixed(2) },
    ],
    pick: 'weights',
    kind: 'query',
    bounce: true,
    back: assetBack,
    rate,
  },
  { path: ['req', 'toOrigin'], kind: 'query', bounce: true, back: 'http', rate: htmlRate },
];

const settledScene = scene(
  {
    shoppers: shoppers({ tags: [tag('0% skew · 99% hit', 'green')] }),
    cdnZone: cdnZone('1 yr immutable'),
    cdn: cdn({ sub: 'HTML 304 · JS 1y' }),
    edgeLog: edgeLog(['J3', 'C3'], {
      marks: [mark(0, 'app.e51d', 'green', 'bottom'), mark(1, 'css.9b40', 'teal', 'bottom')],
    }),
    origin: origin({ sub: 'no-cache HTML', tags: [tag('atomic root', 'green')] }),
    deploy: deploy({ sub: 'live roots' }),
    storeZone: storeZone('28 GiB live'),
    store: store({ sub: 'GC swept' }),
    blobs: blobs(['L1', 'B1', 'J3'], {
      marks: [mark(0, 'OCI', 'violet', 'bottom'), mark(1, 'CI', 'blue', 'bottom'), mark(2, 'web', 'green', 'bottom')],
    }),
    ci: ci({ sub: 'Bazel / Nix · 2m', load: 0.14, tags: [tag('digest hit', 'green')] }),
    info: info('Steady content-addressed stack', [
      '+ index.html: Cache-Control: no-cache (atomic root)',
      '+ *.hash.js:  public, max-age=31536000, immutable',
      '+ CI + OCI:   digest reuse (18 → 2 min)',
      '+ Storage:    mark-and-sweep GC (480 → 28 GiB)',
    ]),
  },
  {
    req: req(),
    toOrigin: toOrigin({ label: '304?' }),
    toStore: toStore({ label: '1 yr' }),
    pushHtml: pushHtml({ label: 'v3 HTML' }),
    pushBlob: pushBlob({ label: 'v3' }),
    ciStore: ciStore({ label: 'digest hit' }),
  },
  [
    ...webFlows(0.99, { rate: 2.5, htmlRate: 0.45 }),
    { path: ['ciStore'], kind: 'query', bounce: true, back: 'ack', rate: 0.9 },
    { path: ['pushHtml'], kind: 'meta', rate: 0.3 },
  ],
);

export default {
  id: 'content-addressed-caching',
  title: 'Content-Addressed & Immutable Artifact Caching',
  summary: 'Key assets, build caches, and container layers by content hash so invalidation disappears.',
  minutes: 10,
  level: 'intermediate',
  // Steps 2–3 deliberately overwrite mutable edgeLog slots in place (v1 -> v2) to demonstrate skew and TTL expiry.
  checks: { ignore: ['continuity@step 2', 'continuity@step 3'] },
  metrics: [
    { key: 'versionSkew', label: 'Version skew', unit: '%', better: 'lower' },
    { key: 'assetHit', label: 'Asset hit rate', unit: '%', better: 'higher' },
    { key: 'buildMin', label: 'CI build time', unit: 'min', better: 'lower' },
    { key: 'garbageGb', label: 'Artifact store', unit: 'GiB' },
  ],
  legend: [
    ['query', 'request / lookup'],
    'http',
    ['ack', 'cached artifact'],
    ['meta', 'deploy / GC'],
    ['record', 'upload / write'],
    ['fail', 'skew / miss'],
  ],
  goals: [
    { text: 'Why deploying mutable app.js and styles.css causes version skew', step: 2 },
    { text: 'How content-addressed URLs and RFC 8246 immutable eliminate skew', step: 4 },
    { text: 'Why the HTML entrypoint stays mutable and revalidated with no-cache', step: 5 },
    { text: 'How remote build caches reuse action_digest keys and OCI stores sha256 layers', step: 7 },
    { text: 'How mark-and-sweep garbage collection sweeps unreachable blobs', step: 9 },
  ],
  quiz: [
    {
      q: 'The team switches <code>app.8f4c1a.js</code> to <code>Cache-Control: public, max-age=31536000, immutable</code>, and accidentally applies the same header to <code>index.html</code>. After deploying <code>app.c29b04.js</code>, what do returning shoppers experience?',
      options: [
        'Their browsers fetch app.c29b04.js right away and ignore index.html',
        'Their browsers keep serving cached index.html pointing at app.8f4c1a.js',
        'Their browsers send If-None-Match on every load and always get 304',
        'The CDN deletes app.8f4c1a.js automatically once v2 deploys',
      ],
      answer: 1,
      why: 'Because <code>index.html</code> was marked <code>max-age=31536000, immutable</code>, returning browsers reuse their cached copy locally for up to a year and keep loading <code>app.8f4c1a.js</code>. Keep the mutable entrypoint at <code>Cache-Control: no-cache</code> so browsers validate it before picking asset hashes.',
    },
    {
      q: 'A shopper presses the browser Reload button on the storefront while <code>styles.3d9e02.css</code> has <code>Cache-Control: public, max-age=31536000, immutable</code>. What happens on the wire?',
      options: [
        'The browser deletes the CSS entry and pulls a fresh 200 OK copy',
        'The browser appends a cache-busting query string and misses the CDN',
        'The browser sends If-None-Match and waits for a 304 Not Modified',
        'The browser skips If-None-Match validation and reads CSS from cache',
      ],
      answer: 3,
      why: 'Under RFC 8246, <code>immutable</code> tells browsers the response bytes at that URL cannot change during its freshness lifetime, so even an explicit user reload skips conditional <code>If-None-Match</code> (<code>304</code>) round trips.',
    },
    {
      q: 'CI builds drop from 18 min to 2 min with Bazel remote caching, until a PR adds a timestamp banner inside a shared header file and every target rebuilds. Why?',
      options: [
        'The timestamp alters input bytes, changing every downstream action_digest',
        'Remote caches expire all action_digest entries automatically every 24 h',
        'Bazel disables content addressing whenever two runners share one store',
        'OCI registries reject layer digests that match any earlier build run',
      ],
      answer: 0,
      why: 'Remote build caches like Bazel hash source bytes, compiler flags, and environment inputs into an <code>action_digest</code>. Injecting non-deterministic timestamps into shared inputs changes the hash on every build, forcing cold rebuilds across downstream targets.',
    },
    {
      q: 'The Artifact Store hits 480 GiB of old chunks and OCI layers. Ops proposes adding a 30-day TTL to auto-expire every blob. What goes wrong, and what works instead?',
      options: [
        'A 30-day TTL fails to free space; use LRU eviction on every CDN edge',
        'A 30-day TTL slows sha256 hashing; compress every blob with Brotli',
        'A 30-day TTL breaks active old layers; use mark-and-sweep from manifests',
        'A 30-day TTL deletes index.html only; overwrite old app.js files',
      ],
      answer: 2,
      why: 'Time-based expiry can delete a stable OCI base layer or rollback chunk that was built months ago but is still referenced by live deployments. Mark-and-sweep garbage collection walks live release manifests and active tags first, deleting only unreachable blobs.',
    },
  ],
  steps: [
    {
      short: 'Mutable URLs',
      chapter: 'setup',
      title: 'Mutable asset names cache cleanly until a deploy',
      body: [
        'The storefront serves <code>index.html</code> from Product page alongside mutable asset files <code>app.js</code> and <code>styles.css</code>.',
        'Both assets ship with <code>Cache-Control: public, max-age=86400</code>, caching them in browsers and the CDN for one full day.',
        'While nothing changes, 1,000 req/s (illustrative traffic) hit the edge at 96%, and every shopper runs matching v1 code.',
      ],
      callout: {
        kind: 'tip',
        text: 'Traffic rates, build durations, and storage sizes here are illustrative. HTTP directives follow RFC 9111 and RFC 8246.',
      },
      metrics: { versionSkew: 0, assetHit: 96, buildMin: null, garbageGb: 4 },
      scene: scene(
        {
          shoppers: shoppers({ sub: 'all on v1' }),
          cdnZone: cdnZone('max-age 86400 s'),
          cdn: cdn({ sub: '96% hit · mutable' }),
          edgeLog: edgeLog(['J1', 'C1'], {
            marks: [mark(0, 'app.js', 'orange', 'bottom'), mark(1, 'styles.css', 'teal', 'bottom')],
          }),
          origin: origin({ load: 0.08 }),
          deploy: deploy({ sub: 'release v1' }),
          storeZone: storeZone('mutable assets'),
          store: store({ sub: 'v1 live' }),
          blobs: blobs(['J1', 'C1'], {
            marks: [mark(0, 'app.js', 'slate', 'bottom'), mark(1, 'styles.css', 'slate', 'bottom')],
          }),
          info: info('Mutable URLs with 1-day TTL', [
            '  /app.js      → max-age=86400 (v1)',
            '  /styles.css  → max-age=86400 (v1)',
            '+ 96% hit rate while nothing changes',
            '# problem starts when Deploy pushes v2',
          ]),
        },
        { req: req(), toOrigin: toOrigin(), toStore: toStore(), pushHtml: pushHtml(), pushBlob: pushBlob() },
        webFlows(0.96, { rate: 2.6 }),
      ),
    },
    {
      short: 'Version skew',
      chapter: 'problem',
      title: 'Deploying new app.js and styles.css causes version skew',
      body: [
        'Deploy ships release <code>v2</code> by overwriting <code>app.js</code> and <code>styles.css</code> under the same filenames.',
        'Half of active shoppers still hold cached <code>app.js</code> (<code>v1</code>) under its <code>86,400</code> s TTL, while uncached or expired CSS fetches <code>v2</code>.',
        'This mismatch is <span class="term">version skew</span>: incompatible client versions running together. In this rollout, 50% of sessions break.',
      ],
      callout: {
        kind: 'warn',
        text: 'Overwriting mutable URLs lets different cache expiry times pair old JavaScript with new CSS or API schemas.',
      },
      changes: [
        '~ Deploy overwrites app.js and styles.css with v2',
        '~ CDN & Browser caches mix v1 app.js with v2 styles.css',
        '~ Version skew 0 → 50%',
      ],
      metrics: { versionSkew: { v: 50, tone: 'bad' }, assetHit: 96, buildMin: null, garbageGb: 4 },
      scene: scene(
        {
          shoppers: shoppers({ sub: 'broken UI!', tags: [tag('50% mixed v1+v2', 'red')] }),
          cdnZone: cdnZone('mixed v1/v2!'),
          cdn: cdn({ sub: 'stale JS + CSS' }),
          edgeLog: edgeLog(['J1', 'C2'], {
            cells: { '0-1': 'hot' },
            marks: [mark(0, 'v1 JS', 'red', 'bottom'), mark(1, 'v2 CSS', 'amber', 'bottom')],
          }),
          origin: origin({ load: 0.08 }),
          deploy: deploy({ sub: 'v2 pushed' }),
          storeZone: storeZone('mutable overwrite'),
          store: store({ sub: 'v2 overwrote v1' }),
          blobs: blobs(['J2', 'C2'], {
            cells: { '0-1': 'hot' },
            marks: [mark(0, 'v2 JS', 'amber', 'bottom'), mark(1, 'v2 CSS', 'amber', 'bottom')],
          }),
          info: info('Version skew across deploys', [
            '! Browser holds cached /app.js (v1)',
            '! Browser fetches new /styles.css (v2)',
            '! Old JS expects removed CSS classes',
            '! 50% of shoppers hit broken UI',
          ]),
        },
        {
          req: req({ tone: 'red' }),
          toOrigin: toOrigin(),
          toStore: toStore(),
          pushHtml: pushHtml(),
          pushBlob: pushBlob({ tone: 'amber' }),
        },
        [
          ...webFlows(0.96, { rate: 2.8, assetBack: 'fail' }),
          { path: ['pushBlob'], kind: 'record', rate: 0.5 },
        ],
      ),
    },
    {
      short: 'Short TTL',
      chapter: 'tradeoff',
      title: 'Short TTLs trade version skew for constant 304 checks',
      body: [
        'To shrink the broken window, Ops cuts freshness to <code>Cache-Control: public, max-age=60</code>. Shoppers now revalidate every minute.',
        'Expired caches send 360 req/s of <code>If-None-Match</code> checks and misses to the store. Asset hit rate drops from 96% to 64%.',
        'Even at 60 s, deployments still leave a 5% window of mixed versions during rollouts.',
      ],
      callout: {
        kind: 'insight',
        text: 'Mutable URLs force a painful trade-off: long TTLs raise version skew, while short TTLs destroy your cache hit rate.',
      },
      changes: [
        '~ Cache-Control lowered to public, max-age=60',
        '~ Conditional If-None-Match 304 traffic surges',
        '~ Version skew 50 → 5%, Asset hit rate 96 → 64%',
      ],
      metrics: { versionSkew: { v: 5, tone: 'warn' }, assetHit: { v: 64, tone: 'bad' }, buildMin: null, garbageGb: 4 },
      scene: scene(
        {
          shoppers: shoppers({ sub: '304 storms', tags: [tag('5% skew · 64% hit', 'amber')] }),
          cdnZone: cdnZone('max-age 60 s'),
          cdn: cdn({ sub: '36% revalidate' }),
          edgeLog: edgeLog(['J2', 'C2'], {
            marks: [mark(0, '60 s TTL', 'amber', 'bottom'), mark(1, '304 check', 'amber', 'bottom')],
          }),
          origin: origin({ load: 0.14 }),
          deploy: deploy({ sub: 'release v2' }),
          storeZone: storeZone('304 load spike'),
          store: store({ sub: '360 req/s checks', load: 0.65 }),
          blobs: blobs(['J2', 'C2'], {
            marks: [mark(0, 'app.js', 'slate', 'bottom'), mark(1, 'styles.css', 'slate', 'bottom')],
          }),
          info: info('Short TTL compromise', [
            '  Cache-Control: public, max-age=60',
            '! 360 req/s conditional If-None-Match',
            '! Asset hit rate drops 96% → 64%',
            '! 60 s window still leaks 5% skew',
          ]),
        },
        {
          req: req(),
          toOrigin: toOrigin(),
          toStore: toStore({ label: '304s', tone: 'amber' }),
          pushHtml: pushHtml(),
          pushBlob: pushBlob(),
        },
        webFlows(0.64, { rate: 3.0 }),
      ),
    },
    {
      short: 'Hashed URLs',
      chapter: 'solution',
      title: 'Content-addressed URLs and RFC 8246 immutable eliminate skew',
      body: [
        'With <span class="term">content-addressed caching</span>, the URL embeds a cryptographic digest of exact bytes, such as <code>sha256(bytes)</code> → <code>app.8f4c1a.js</code>.',
        'Changing one byte yields a brand-new key (<code>app.c29b04.js</code>). Because old and new hashes never collide, entries never need invalidation.',
        'We pair hashed chunks with <code>Cache-Control: public, max-age=31536000, immutable</code> (RFC 8246). Adding <code>immutable</code> promises bytes never change while fresh, skipping reload <code>304</code> checks and lifting hits to 99%.',
      ],
      changes: [
        '+ Hashed v2 blobs (app.c29b04.js) stored alongside v1',
        '~ Cache-Control set to max-age=31536000, immutable',
        '~ Version skew 5 → 0%, Asset hit rate 64 → 99%, Artifact store 4 → 8 GiB',
      ],
      metrics: { versionSkew: { v: 0, tone: 'good' }, assetHit: { v: 99, tone: 'good' }, buildMin: null, garbageGb: 8 },
      scene: scene(
        {
          shoppers: shoppers({ sub: 'no 304s', tags: [tag('0% skew · 99% hit', 'green')] }),
          cdnZone: cdnZone('1 yr immutable'),
          cdn: cdn({ sub: '1 yr immutable' }),
          edgeLog: edgeLog(['J1', 'C1', 'J2', 'C2'], {
            marks: [mark(0, 'v1 1 yr', 'teal', 'bottom'), mark(2, 'v2 1 yr', 'green', 'bottom')],
          }),
          origin: origin({ load: 0.06 }),
          deploy: deploy({ sub: 'v1 + v2' }),
          storeZone: storeZone('immutable blobs'),
          store: store({ sub: 'v1 + v2 coexist', load: 0.08 }),
          blobs: blobs(['J1', 'C1', 'J2', 'C2'], {
            marks: [mark(0, 'v1', 'slate', 'bottom'), mark(2, 'v2', 'green', 'bottom')],
          }),
          info: info('RFC 8246 content-addressed assets', [
            '+ sha256(bytes) → app.8f4c1a.js',
            '+ Cache-Control: public,',
            '    max-age=31536000, immutable',
            '+ 0% skew, 99% hit, zero invalidation',
          ]),
        },
        {
          req: req({ tone: 'green' }),
          toOrigin: toOrigin(),
          toStore: toStore({ label: '1 yr', tone: 'green' }),
          pushHtml: pushHtml(),
          pushBlob: pushBlob({ tone: 'green' }),
        },
        [
          ...webFlows(0.99, { rate: 2.6 }),
          { path: ['pushBlob'], kind: 'record', rate: 0.35 },
        ],
      ),
    },
    {
      short: 'Mutable index',
      chapter: 'technique',
      title: 'Keep the HTML entrypoint mutable and revalidated with no-cache',
      body: [
        'If <code>index.html</code> also lasted a year, shoppers would never see new hashes. Only the content-addressed chunks are immutable.',
        'The <span class="term">mutable entrypoint</span> (<code>index.html</code> or an asset manifest) keeps <code>Cache-Control: no-cache</code> so browsers validate it before picking asset URLs.',
        'Each new manifest flips JS and CSS hashes atomically, while existing <code>v1</code> blobs remain available for already open browser tabs.',
      ],
      callout: {
        kind: 'tip',
        text: 'For faster global HTML delivery, combine short edge TTLs with RFC 9875 <code>Cache-Group-Invalidation</code> on deploy while keeping browser <code>no-cache</code>.',
      },
      changes: [
        '~ Product page serves mutable index.html with no-cache',
        '~ CDN & Browser validate HTML, then fetch immutable chunks',
      ],
      metrics: { versionSkew: 0, assetHit: 99, buildMin: null, garbageGb: 8 },
      scene: scene(
        {
          shoppers: shoppers({ sub: 'atomic v2', tags: [tag('HTML checks ETag', 'teal')] }),
          cdnZone: cdnZone('split policy'),
          cdn: cdn({ sub: 'HTML + JS split' }),
          edgeLog: edgeLog(['J1', 'C1', 'J2', 'C2'], {
            marks: [mark(0, 'old tabs', 'slate', 'bottom'), mark(2, 'new HTML', 'green', 'bottom')],
          }),
          origin: origin({ sub: 'no-cache HTML', load: 0.08, tags: [tag('no-cache root', 'amber')] }),
          deploy: deploy({ sub: 'v2 index' }),
          storeZone: storeZone('immutable blobs'),
          store: store({ sub: 'serves v1 + v2', load: 0.08 }),
          blobs: blobs(['J1', 'C1', 'J2', 'C2'], {
            marks: [mark(0, 'v1 safe', 'slate', 'bottom'), mark(2, 'v2 active', 'green', 'bottom')],
          }),
          info: info('Mutable entrypoint + immutable chunks', [
            '> index.html: Cache-Control: no-cache',
            '    points to app.c29b04.js + css.7a11f0.css',
            '+ chunks:     max-age=31536000, immutable',
            '+ open tabs still resolve v1 blobs cleanly',
          ]),
        },
        {
          req: req(),
          toOrigin: toOrigin({ label: '304?', tone: 'amber' }),
          toStore: toStore({ label: '1 yr', tone: 'green' }),
          pushHtml: pushHtml({ label: 'manifest', tone: 'amber' }),
          pushBlob: pushBlob(),
        },
        [
          ...webFlows(0.99, { rate: 2.5, htmlRate: 0.7 }),
          { path: ['pushHtml'], kind: 'meta', rate: 0.45 },
        ],
      ),
    },
    {
      short: 'Slow CI build',
      chapter: 'problem',
      title: 'Without a build cache, CI runners recompile unchanged code',
      body: [
        'Content addressing goes far beyond browser JavaScript. Move upstream to CI Runner, where every commit builds bundles and OCI container images.',
        'Without a build cache, every runner compiles all 10 modules and 6 container layers from scratch, even for a one-line CSS fix.',
        'In this illustrative pipeline, cold builds take 18 min per commit while pushing redundant outputs into the Artifact Store (24 GiB).',
      ],
      changes: [
        '+ CI Runner compiles storefront bundles and OCI layers',
        '+ Build outputs B0 and L1 pushed without cache reuse',
        '~ CI build time → 18 min, Artifact store 8 → 24 GiB',
      ],
      metrics: { versionSkew: 0, assetHit: 99, buildMin: { v: 18, tone: 'bad' }, garbageGb: 24 },
      scene: scene(
        {
          shoppers: shoppers(),
          cdnZone: cdnZone('1 yr immutable'),
          cdn: cdn({ sub: 'HTML 304 · JS 1y' }),
          edgeLog: edgeLog(['J1', 'C1', 'J2', 'C2'], {
            marks: [mark(2, 'v2 1 yr', 'green', 'bottom')],
          }),
          origin: origin({ load: 0.06 }),
          deploy: deploy({ sub: 'release v2' }),
          storeZone: storeZone('24 GiB stored'),
          store: store({ sub: 'no build hits', load: 0.35 }),
          blobs: blobs(['J1', 'C1', 'J2', 'C2', 'B0', 'L1'], {
            marks: [mark(4, 'build', 'red', 'bottom'), mark(5, 'OCI', 'red', 'bottom')],
          }),
          ci: ci({ sub: 'cold rebuild · 18m', state: 'hot', load: 0.92, tags: [tag('18 min cold', 'red')] }),
          info: info('Uncached CI + OCI builds', [
            '! Every commit compiles all 10 modules',
            '! Rebuilds all 6 OCI container layers',
            '! Ignores identical base dependencies',
            '! CI build time: 18 min per commit',
          ]),
        },
        {
          req: req(),
          toOrigin: toOrigin({ label: '304?' }),
          toStore: toStore({ label: '1 yr' }),
          pushHtml: pushHtml(),
          pushBlob: pushBlob(),
          ciStore: ciStore({ label: 'upload all', tone: 'red' }),
        },
        [
          ...webFlows(0.99, { rate: 2.2 }),
          { path: ['ciStore'], kind: 'record', rate: 1.5 },
        ],
      ),
    },
    {
      short: 'Build & OCI',
      chapter: 'solution',
      title: 'Remote build caches and OCI layers reuse action_digest keys',
      body: [
        'Remote build caches like Bazel, Turborepo, and Nix reuse prebuilt artifacts. Each build step hashes source bytes, compiler flags, and environment variables into an <span class="term">action_digest</span> key.',
        'OCI container registries apply content addressing directly, keying each image layer by the <code>sha256</code> digest of its bytes.',
        'Caching shared targets across branches lifts the Artifact Store to 64 GiB, cutting CI build time from 18 min down to 2 min.',
      ],
      callout: {
        kind: 'warn',
        text: 'Build caches must keep inputs hermetic: leaking wall-clock timestamps or host paths into binaries changes the <code>action_digest</code> on every run.',
      },
      changes: [
        '+ Build output B1 added alongside cached OCI base layer L1',
        '~ CI Runner hits remote Bazel/Turborepo/Nix action_digest cache',
        '~ CI build time 18 → 2 min, Artifact store 24 → 64 GiB',
      ],
      metrics: { versionSkew: 0, assetHit: 99, buildMin: { v: 2, tone: 'good' }, garbageGb: 64 },
      scene: scene(
        {
          shoppers: shoppers(),
          cdnZone: cdnZone('1 yr immutable'),
          cdn: cdn({ sub: 'HTML 304 · JS 1y' }),
          edgeLog: edgeLog(['J1', 'C1', 'J2', 'C2'], {
            marks: [mark(2, 'v2 1 yr', 'green', 'bottom')],
          }),
          origin: origin({ load: 0.06 }),
          deploy: deploy({ sub: 'release v2' }),
          storeZone: storeZone('64 GiB stored'),
          store: store({ sub: '9/10 targets hit', load: 0.14 }),
          blobs: blobs(['J1', 'C1', 'J2', 'C2', 'B0', 'L1', 'B1'], {
            marks: [mark(5, 'OCI hit', 'green', 'bottom'), mark(6, 'B1 new', 'blue', 'bottom')],
          }),
          ci: ci({ sub: 'Bazel / Nix · 2m', load: 0.14, tags: [tag('2 min remote hit', 'green')] }),
          info: info('Remote build & OCI layer cache', [
            '+ action_digest = sha256(src + flags + env)',
            '+ Reuse 9/10 cached targets (B0, L1)',
            '+ OCI image reuses base layers (sha256:...)',
            '+ CI build time: 18 min → 2 min',
          ]),
        },
        {
          req: req(),
          toOrigin: toOrigin({ label: '304?' }),
          toStore: toStore({ label: '1 yr' }),
          pushHtml: pushHtml(),
          pushBlob: pushBlob(),
          ciStore: ciStore({ label: 'digest hit', tone: 'green' }),
        },
        [
          ...webFlows(0.99, { rate: 2.2 }),
          { path: ['ciStore'], kind: 'query', bounce: true, back: 'ack', rate: 1.4 },
        ],
      ),
    },
    {
      short: 'Store bloats',
      chapter: 'tradeoff',
      title: 'Immutable blobs never overwrite, so storage grows forever',
      body: [
        'Because content-addressed keys never overwrite earlier entries, every deploy and CI build only appends new blobs to the Artifact Store.',
        'Over weeks of commits, old bundles and superseded OCI layers pile up to 480 GiB, exhausting storage budgets.',
        'You cannot simply add a 30-day TTL: expiring an old but active OCI base layer or rollback bundle breaks production deploys.',
      ],
      callout: {
        kind: 'warn',
        text: 'Never apply blind time-based TTL expiry to an immutable store. Age does not distinguish a dead commit from a pinned base layer.',
      },
      changes: [
        '+ Store fills with unreferenced chunks and stale OCI layers (J3)',
        '~ Artifact Store hits 480 GiB capacity warning',
        '~ Artifact store 64 → 480 GiB',
      ],
      metrics: { versionSkew: 0, assetHit: 99, buildMin: 2, garbageGb: { v: 480, tone: 'bad' } },
      scene: scene(
        {
          shoppers: shoppers(),
          cdnZone: cdnZone('1 yr immutable'),
          cdn: cdn({ sub: 'HTML 304 · JS 1y' }),
          edgeLog: edgeLog(['J2', 'C2', 'J3', 'C3'], {
            marks: [mark(0, 'v2 1 yr', 'slate', 'bottom'), mark(2, 'v3 1 yr', 'green', 'bottom')],
          }),
          origin: origin({ load: 0.06 }),
          deploy: deploy({ sub: 'release v3' }),
          storeZone: storeZone('480 GiB full!'),
          store: store({ sub: 'monotonic growth', state: 'hot', load: 0.96 }),
          blobs: blobs(['J1', 'C1', 'J2', 'C2', 'B0', 'L1', 'B1', 'J3'], {
            cells: { '0-7': 'hot' },
            marks: [mark(5, 'pinned L1', 'amber', 'bottom'), mark(7, 'live J3', 'green', 'bottom')],
          }),
          ci: ci({ sub: 'Bazel / Nix · 2m', load: 0.14 }),
          info: info('Monotonic growth vs blind TTL', [
            '! Immutable keys never overwrite old keys',
            '! 30 days of deploys + CI = 480 GiB stored',
            '! Blind 30-day TTL deletes active base layer L1',
            '# need reachability check, not age expiry',
          ]),
        },
        {
          req: req(),
          toOrigin: toOrigin({ label: '304?' }),
          toStore: toStore({ label: '1 yr' }),
          pushHtml: pushHtml({ label: 'v3 HTML' }),
          pushBlob: pushBlob({ tone: 'amber' }),
          ciStore: ciStore({ label: 'digest hit' }),
        },
        [
          ...webFlows(0.99, { rate: 2.2 }),
          { path: ['ciStore'], kind: 'query', bounce: true, back: 'ack', rate: 1.0 },
          { path: ['pushBlob'], kind: 'record', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Mark & sweep',
      chapter: 'solution',
      title: 'Mark-and-sweep garbage collection sweeps unreachable blobs',
      body: [
        'Replace TTL expiry with <span class="term">mark-and-sweep garbage collection</span>, which traces reachable blobs from live roots first and sweeps everything else.',
        'Roots include active OCI tags, CI branch caches, and live release manifests. Every hash reachable from them stays, including old base layer <code>L1</code>.',
        'Sweeping unreachable blobs drops storage from 480 GiB to 28 GiB (-94%) while keeping active assets and rollback releases intact.',
      ],
      callout: {
        kind: 'tip',
        text: 'Keep the last N release manifests pinned in your root set so rollback deploys never hit missing chunks.',
      },
      changes: [
        '+ Mark-and-sweep GC traces active manifests and OCI tags',
        '− Unreachable J1, C1, J2, C2, and B0 swept from store',
        '~ Artifact store 480 → 28 GiB',
      ],
      metrics: { versionSkew: 0, assetHit: 99, buildMin: 2, garbageGb: { v: 28, tone: 'good' } },
      scene: scene(
        {
          shoppers: shoppers(),
          cdnZone: cdnZone('1 yr immutable'),
          cdn: cdn({ sub: 'HTML 304 · JS 1y' }),
          edgeLog: edgeLog(['J3', 'C3'], {
            marks: [mark(0, 'v3 1 yr', 'green', 'bottom')],
          }),
          origin: origin({ load: 0.06 }),
          deploy: deploy({ sub: 'live roots' }),
          storeZone: storeZone('GC mark & sweep'),
          store: store({ sub: 'swept 452 GiB', load: 0.10 }),
          blobs: blobs(['J1', 'C1', 'J2', 'C2', 'B0', 'L1', 'B1', 'J3'], {
            cells: { '0-4': 'gone' },
            marks: [mark(0, 'swept', 'slate', 'bottom'), mark(5, 'kept L1', 'green', 'bottom')],
          }),
          ci: ci({ sub: 'Bazel / Nix · 2m', load: 0.14 }),
          info: info('Mark-and-sweep garbage collection', [
            '> Mark roots: live manifests + OCI + CI',
            '+ Keep reachable: L1 (old base), B1, J3',
            '− Sweep unreachable: J1, C1, J2, C2, B0',
            '+ Storage reclaimed: 480 → 28 GiB (-94%)',
          ]),
        },
        {
          req: req(),
          toOrigin: toOrigin({ label: '304?' }),
          toStore: toStore({ label: '1 yr' }),
          pushHtml: pushHtml({ label: 'v3 HTML' }),
          pushBlob: pushBlob({ label: 'sweep', tone: 'amber', style: 'dashed' }),
          ciStore: ciStore({ label: 'digest hit' }),
        },
        [
          ...webFlows(0.99, { rate: 2.3 }),
          { path: ['ciStore'], kind: 'query', bounce: true, back: 'ack', rate: 1.0 },
          { path: ['pushBlob'], kind: 'meta', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Content addressing across browsers, builds, and containers',
      body: [
        `<ul class="takeaways">
          <li><b>Eliminate version skew:</b> mutable URLs (<code>app.js</code>) pair cached and deployed releases; naming chunks by <code>sha256(bytes)</code> removes collisions and invalidation.</li>
          <li><b>RFC 8246 <code>immutable</code>:</b> pair hashed bundles with <code>Cache-Control: public, max-age=31536000, immutable</code> so browsers skip conditional <code>304</code> checks even on reload.</li>
          <li><b>Mutable entrypoint:</b> keep <code>index.html</code> (or the manifest) at <code>Cache-Control: no-cache</code> so deploys flip asset hashes atomically while older blobs serve open tabs.</li>
          <li><b>Builds &amp; OCI layers:</b> Bazel, Turborepo, and Nix hash inputs, flags, and environment into <code>action_digest</code> keys, while OCI registries address layer bytes by <code>sha256</code>.</li>
          <li><b>Mark-and-sweep GC:</b> never run blind TTL expiry on immutable stores; trace live release manifests and active tags first, then sweep unreachable blobs.</li>
        </ul>`,
      ],
      callout: {
        kind: 'next',
        text: 'Next up: <b>LLM KV Cache &amp; Prefix Caching (RadixAttention)</b>. How AI assistants reuse computed key-value prefix tensors across multi-turn prompts.',
      },
      changes: ['~ Artifact Store compacted to live blobs L1, B1, and J3'],
      metrics: { versionSkew: 0, assetHit: 99, buildMin: 2, garbageGb: 28 },
      scene: settledScene,
    },
  ],
};
