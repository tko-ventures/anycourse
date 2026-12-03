import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// The cast: Shoppers on the left, edge/compute in center, state/events/observability on the right.
const shoppers = (x = 84, y = 180, o = {}) => box(x, y, 'Global Shoppers', { icon: 'users', tone: 'slate', ...o });
const gcsAssets = (x = 678, y = 264, o = {}) => box(x, y, 'Cloud Storage', { icon: 'disk', tone: 'teal', sub: 'assets + signed URLs', ...o });

function platformScene() {
  return scene(
    {
      shoppers: shoppers(72, 180, { label: 'Global Users', sub: 'Anycast PoPs' }),
      edgeRun: box(268, 180, 'Edge + Cloud Run', { icon: 'globe', tone: 'blue', sub: 'ALB · Armor · CDN', tags: [tag('multi-region', 'green')] }),
      dataTier: box(510, 92, 'Spanner + Redis + GCS', { icon: 'db', tone: 'violet', sub: 'ACID · <1 ms · V4 URLs' }),
      eventsTier: box(510, 268, 'Pub/Sub + Workers', { icon: 'layers', tone: 'green', sub: 'Billing · Fulfill · BI' }),
      obsTier: box(712, 180, 'Observability', { icon: 'bell', tone: 'pink', sub: 'Logs · SLO · Trace', tags: [tag('99.99% SLO', 'green')] }),
      info: panel(400, 418, 'Global e-commerce reference architecture', [
        '+ Edge + Run : Global ALB (CDN + Armor) → multi-region Cloud Run',
        '+ Data + Bus : Memorystore + Spanner (RPO 0) + GCS + Pub/Sub',
        '+ Operations : _Default exclusions + 99.99% SLO + Cloud Trace',
      ], { w: 615 }),
    },
    {
      s2e: link('shoppers', 'edgeRun', { label: 'TLS' }),
      e2d: link('edgeRun', 'dataTier', { fromSide: 'r', toSide: 'l', fromShift: -14, mid: 0.28, tone: 'violet', label: 'R/W', labelAt: 0.78 }),
      e2o: link('edgeRun', 'obsTier', { fromSide: 'r', toSide: 'l', tone: 'pink', label: 'logs + trace', labelAt: 0.5 }),
      e2p: link('edgeRun', 'eventsTier', { fromSide: 'r', toSide: 'l', fromShift: 14, mid: 0.28, tone: 'green', label: 'events', labelAt: 0.78 }),
      p2o: link('eventsTier', 'obsTier', { fromSide: 'r', toSide: 'b', tone: 'pink', label: 'worker SLOs', labelAt: 0.36 }),
    },
    [
      { path: ['s2e', 'e2d'], kind: 'http', bounce: true, back: 'ack', rate: 0.9 },
      { path: ['e2p'], kind: 'event', rate: 0.8 },
      { path: ['e2o'], kind: 'metric', rate: 0.8 },
      { path: ['p2o'], kind: 'metric', rate: 0.7 },
    ],
  );
}

export default {
  id: 'design-web-platform',
  title: 'Design a Global E-Commerce Platform',
  summary: 'Combine Anycast edge, multi-region Cloud Run, Memorystore, Spanner, Pub/Sub, and SLOs for Nimbus Shop.',
  minutes: 11,
  level: 'advanced',
  metrics: [
    { key: 'avail', label: 'Availability' },
    { key: 'p99', label: 'Global p99' },
    { key: 'rpo', label: 'RPO' },
  ],
  legend: [
    ['http', 'HTTPS / API call'],
    ['ack', 'cache / healthy reply'],
    ['repl', 'async replication'],
    ['event', 'async order event'],
    ['metric', 'logs / trace / SLO'],
    ['fail', 'blocked / overload'],
  ],
  goals: [
    { text: 'Why single-region architectures struggle with global latency and bot floods', step: 2 },
    { text: 'How Global External ALB, Cloud Armor, and Cloud CDN accelerate and shield edge traffic', step: 3 },
    { text: 'How multi-region Cloud Run serves stateless requests near every shopper', step: 4 },
    { text: 'How Memorystore caching and Signed URLs offload databases and APIs', step: 5 },
    { text: 'How Cloud Spanner delivers global ACID writes while async replicas risk RPO loss', step: 7 },
    { text: 'How Pub/Sub events and Cloud Monitoring SLOs complete the production platform', step: 9 },
  ],
  quiz: [
    {
      q: 'Botnets flood <code>/api/search</code> on Nimbus Shop’s Global External ALB while shoppers browse product images. How do Cloud CDN and Cloud Armor interact?',
      options: [
        'Cloud Armor blocks every static image hit before Cloud CDN checks its cache',
        'Cloud CDN serves cached images at PoPs while Cloud Armor filters API calls',
        'Cloud CDN absorbs the POST search flood in PoP RAM without backend rules',
      ],
      answer: 1,
      why: 'Cloud CDN serves static GET hits straight from edge PoPs, while backend Cloud Armor security policies inspect misses and dynamic <code>/api/*</code> requests (rate-limiting floods with 429 and blocking WAF matches with 403).',
    },
    {
      q: 'Cloud Run in <code>europe-west1</code> begins returning HTTP 503 errors behind a Global External ALB. How does traffic shift to <code>us-central1</code>?',
      options: [
        'Active LB probes from 35.191.0.0/16 mark the serverless NEG unhealthy',
        'Cloud CDN updates public DNS records across PoPs after two failed GETs',
        'Outlier detection spots consecutive 5xx replies and ejects the EU backend',
      ],
      answer: 2,
      why: 'Serverless NEGs pointing to Cloud Run do not support active health checks. With outlier detection enabled, consecutive 5xx responses eject the failing region, with no DNS wait.',
    },
    {
      q: 'Shoppers upload 8 MB return photos straight to a private Cloud Storage bucket without hitting Cloud Run. Which setup handles this safely?',
      options: [
        'Mint 15-minute V4 Signed URLs via IAM and set bucket CORS for PUTs',
        'Route browser PUT uploads through Memorystore using Direct VPC egress',
        'Grant <code>allAuthenticatedUsers</code> the objectCreator role on the bucket',
      ],
      answer: 0,
      why: 'Checkout uses <code>roles/iam.serviceAccountTokenCreator</code> to mint short-lived V4 Signed URLs keyless, and bucket CORS allows browser PUTs. Memorystore is an internal cache, and <code>allAuthenticatedUsers</code> opens uploads to any Google account.',
    },
    {
      q: 'When Checkout expands active-active across Europe and the US, why move tier-0 orders from Cloud SQL to Cloud Spanner?',
      options: [
        'Cloud Spanner nam-eur-asia1 votes in Belgium so EU writes stay local',
        'Cloud SQL Regional HA cannot survive a single zone failure in Europe',
        'Cross-region Cloud SQL replicas lag asynchronously, risking RPO loss',
      ],
      answer: 2,
      why: 'Cross-region Cloud SQL replicas replicate asynchronously, losing recent writes on sudden failover. Multi-region Cloud Spanner commits via Paxos quorums for zero RPO, though in <code>nam-eur-asia1</code> all voters sit in North America so EU writes still cross to Iowa.',
    },
    {
      q: 'After Checkout commits an order and publishes to Pub/Sub, why inject <code>traceparent</code> into message attributes while excluding DEBUG logs?',
      options: [
        'Pub/Sub deletes unacked orders unless each message carries a trace ID',
        'Exclusion filters cut log billing while attributes link worker spans',
        'Cloud Trace automatically reads HTTP headers from Pub/Sub pull bodies',
      ],
      answer: 1,
      why: 'Exclusion filters on <code>_Default</code> drop noisy debug entries before storage billing, while passing trace context in Pub/Sub attributes lets async workers attach child spans to the same Cloud Trace waterfall.',
    },
  ],
  steps: [
    {
      short: 'Single reg',
      chapter: 'setup',
      title: 'Start with a clean single-region stack in Belgium',
      body: [
        'Nimbus Shop starts in <code>europe-west1</code> with a regional load balancer forwarding traffic to Cloud Run (<code>run.googleapis.com</code>) containers.',
        'Storefront and Checkout share a Regional HA Cloud SQL primary with synchronous zone failover and a regional Cloud Storage bucket.',
      ],
      callout: { kind: 'tip', text: 'In this example, starting in one region keeps ops simple, local p99 at 140 ms, and write RPO at zero across zones.' },
      metrics: { avail: '99.9%', p99: '140 ms', rpo: '0 s' },
      scene: scene(
        {
          shoppers: shoppers(76, 180, { label: 'EU Shoppers', sub: 'EU users' }),
          lb: box(266, 180, 'Regional LB', { icon: 'split', tone: 'blue', sub: 'europe-west1' }),
          euZone: zone(588, 178, 396, 236, 'europe-west1 (Single Region)', { tone: 'blue', sub: 'multi-zone HA' }),
          run: box(480, 134, 'Cloud Run', { icon: 'service', tone: 'blue', sub: 'Store + Checkout' }),
          sql: box(696, 134, 'Cloud SQL HA', { icon: 'db', tone: 'violet', sub: 'primary + standby' }),
          gcs: gcsAssets(588, 248, { sub: 'product assets' }),
          info: panel(400, 418, 'Single-region baseline', [
            '+ simple ops : Cloud Run + Regional Cloud SQL HA (RPO = 0 s)',
            '# fits European launch traffic before global expansion',
          ], { w: 560 }),
        },
        {
          s2l: link('shoppers', 'lb', { label: 'HTTP' }),
          l2r: link('lb', 'run', { tone: 'blue', label: 'route' }),
          r2q: link('run', 'sql', { tone: 'violet', label: 'SQL' }),
          r2g: link('run', 'gcs', { fromSide: 'b', toSide: 'l', tone: 'teal', label: 'assets' }),
        },
        [
          { path: ['s2l', 'l2r', 'r2q'], kind: 'http', bounce: true, back: 'ack', rate: 0.8 },
          { path: ['s2l', 'l2r', 'r2g'], kind: 'http', bounce: true, back: 'ack', rate: 0.4 },
        ],
      ),
    },
    {
      short: 'Global lag',
      chapter: 'problem',
      title: 'Global traffic exposes regional latency and bot overload',
      body: [
        'As US and Asian shoppers arrive, TLS handshakes and requests cross oceans to Belgium, pushing global p99 to 320 ms in this example.',
        'Meanwhile, bots flood search endpoints and browsers fetch uncached Cloud Storage images through origin compute, dropping availability to 99.5%.',
      ],
      callout: { kind: 'warn', text: 'A single-region proxy terminates TLS far from overseas shoppers and passes every L7 flood straight to compute.' },
      changes: [
        '+ Bot Flood hitting Regional LB and Cloud Run',
        '~ Cloud Run overloaded and Cloud Storage serving uncached images',
        '~ Availability 99.9% → 99.5% · Global p99 140 ms → 320 ms',
      ],
      metrics: { avail: { v: '99.5%', tone: 'bad' }, p99: { v: '320 ms', tone: 'bad' }, rpo: '0 s' },
      scene: scene(
        {
          shoppers: shoppers(80, 114, { label: 'Global Users', sub: 'EU + US + Asia' }),
          bots: box(80, 246, 'Bot Flood', { icon: 'alert', tone: 'red', sub: 'L7 + SQLi' }),
          lb: box(296, 180, 'Regional LB', { icon: 'split', tone: 'amber', sub: 'no WAF / CDN' }),
          euZone: zone(594, 178, 388, 236, 'europe-west1 (Overloaded)', { tone: 'red', sub: '320 ms global p99' }),
          run: box(476, 134, 'Cloud Run', { icon: 'service', tone: 'red', state: 'hot', load: 0.94, sub: 'overloaded' }),
          sql: box(688, 134, 'Cloud SQL HA', { icon: 'db', tone: 'violet', sub: 'pool full' }),
          gcs: gcsAssets(640, 248, { tone: 'amber', sub: 'uncached origin' }),
          info: panel(400, 418, 'Global expansion bottlenecks', [
            '! US/Asia TLS handshakes cross ocean hops (320 ms example)',
            '! bots & uncached product images overload origin Cloud Run',
          ], { w: 575 }),
        },
        {
          s2l: link('shoppers', 'lb', { fromSide: 'r', toSide: 'l', fromShift: -8, tone: 'amber', label: '320 ms' }),
          b2l: link('bots', 'lb', { fromSide: 'r', toSide: 'l', fromShift: 8, tone: 'red', label: 'L7 flood' }),
          l2r: link('lb', 'run', { tone: 'red', label: 'flood' }),
          r2q: link('run', 'sql', { tone: 'amber', label: 'slow SQL' }),
          r2g: link('run', 'gcs', { fromSide: 'b', toSide: 'l', tone: 'amber', label: 'origin miss', labelAt: 0.65 }),
        },
        [
          { path: ['s2l', 'l2r'], kind: 'http', bounce: true, back: 'ack', rate: 0.8 },
          { path: ['b2l', 'l2r'], kind: 'fail', rate: 1.5 },
          { path: ['s2l', 'l2r', 'r2g'], kind: 'http', rate: 0.5 },
        ],
      ),
    },
    {
      short: 'Edge WAF',
      chapter: 'solution',
      title: 'Global External ALB, Cloud Armor, and Cloud CDN shield the edge',
      body: [
        'Front Nimbus Shop with one Anycast IP on a Global External ALB that terminates TLS at nearby Google edge PoPs.',
        'Cloud CDN caches static Cloud Storage GETs at PoPs, while backend Cloud Armor rules rate-limit (429) and WAF-block (403) dynamic floods.',
      ],
      callout: { kind: 'insight', text: 'Cloud CDN answers static hits before backend security policies run; Cloud Armor still drops bots on cache misses and <code>/api/*</code> calls.' },
      changes: [
        '+ Google Edge (1 Anycast IP), Global ALB + CDN, and Cloud Armor',
        '− Regional LB, europe-west1 (Overloaded), and Cloud SQL HA',
        '~ Cloud Run protected behind Cloud Armor · Availability 99.5% → 99.9% · Global p99 320 ms → 95 ms',
      ],
      metrics: { avail: '99.9%', p99: '95 ms', rpo: '0 s' },
      scene: scene(
        {
          shoppers: shoppers(80, 114, { label: 'Global Users', sub: 'EU + US + Asia' }),
          bots: box(80, 244, 'Bot Flood', { icon: 'alert', tone: 'red', sub: 'L7 + SQLi' }),
          edgeZone: zone(378, 178, 336, 250, 'Google Edge (1 Anycast IP)', { tone: 'blue', sub: 'PoP TLS' }),
          alb: box(378, 114, 'Global ALB + CDN', { icon: 'globe', tone: 'blue', sub: 'PoP TLS · 85% cache hit' }),
          armor: box(378, 244, 'Cloud Armor', { icon: 'shield', tone: 'amber', sub: '429 throttle · 403 WAF' }),
          gcs: gcsAssets(688, 114, { sub: '15% miss fill' }),
          run: box(688, 244, 'Cloud Run', { icon: 'service', tone: 'blue', sub: 'clean /api/*', tags: [tag('protected', 'green')] }),
          info: panel(400, 418, 'Edge defense & caching layer', [
            '+ Global External ALB : single Anycast IP, PoP TLS termination',
            '+ Cloud CDN + Armor   : 85% static hits; 429/403 on /api/* & miss',
          ], { w: 585 }),
        },
        {
          s2a: link('shoppers', 'alb', { fromSide: 'r', toSide: 'l', tone: 'blue', label: 'Anycast' }),
          a2g: link('alb', 'gcs', { fromSide: 'r', toSide: 'l', style: 'dashed', tone: 'teal', label: '15% fill' }),
          a2w: link('alb', 'armor', { fromSide: 'b', toSide: 't', tone: 'amber', label: 'miss + /api' }),
          b2w: link('bots', 'armor', { fromSide: 'r', toSide: 'l', style: 'fail', label: '429 / 403', labelAt: 0.25 }),
          w2r: link('armor', 'run', { fromSide: 'r', toSide: 'l', tone: 'green', label: 'backbone' }),
        },
        [
          { path: ['s2a'], kind: 'http', bounce: true, back: 'ack', rate: 0.9 },
          { path: ['s2a', 'a2w', 'w2r'], kind: 'http', bounce: true, back: 'ack', rate: 0.6 },
          { path: ['b2w'], kind: 'fail', rate: 1.0 },
          { path: ['s2a', 'a2g'], kind: 'http', rate: 0.3 },
        ],
      ),
    },
    {
      short: 'Multi-Run',
      chapter: 'solution',
      title: 'Multi-region Cloud Run scales stateless storefronts near shoppers',
      body: [
        'Deploy Storefront and Checkout to Cloud Run in <code>europe-west1</code> and <code>us-central1</code> behind <span class="term">serverless NEGs</span>, Network Endpoint Groups targeting serverless services.',
        'Edge PoPs route shoppers to the closest region (45 ms p99 here), while ALB <span class="term">outlier detection</span> ejects a failing region on 5xx spikes.',
      ],
      callout: { kind: 'tip', text: 'Serverless NEGs are not probed, so enable outlier detection: 5xx spikes eject a region with no DNS change. <code>min-instances</code> keeps only those instances warm; a burst past them still cold-starts.' },
      changes: [
        '+ EU Cloud Run and US Cloud Run behind serverless NEGs',
        '− Bot Flood, Google Edge zone, Cloud Armor, Cloud Storage, and single Cloud Run',
        '~ Availability 99.9% → 99.95% · Global p99 95 ms → 45 ms',
      ],
      metrics: { avail: '99.95%', p99: '45 ms', rpo: '0 s' },
      scene: scene(
        {
          shoppers: shoppers(90, 180, { sub: 'EU + US + Asia' }),
          alb: box(344, 180, 'Global ALB', { icon: 'globe', tone: 'blue', sub: 'Armor + CDN + URL map', tags: [tag('outlier detection', 'green')] }),
          euRun: box(666, 112, 'EU Cloud Run', { icon: 'service', tone: 'blue', sub: 'europe-west1 · min=2', tags: [tag('warm EU', 'green')] }),
          usRun: box(666, 248, 'US Cloud Run', { icon: 'service', tone: 'teal', sub: 'us-central1 · min=2', tags: [tag('warm US', 'green')] }),
          info: panel(400, 418, 'Multi-region serverless compute', [
            '+ URL map routes /* and /api/* across regional serverless NEGs',
            '+ default concurrency 80/instance (max 1000); min-instances = 2',
            '# outlier detection shifts traffic on 5xx (no active probes)',
          ], { w: 590 }),
        },
        {
          s2a: link('shoppers', 'alb', { label: 'PoP TLS' }),
          a2e: link('alb', 'euRun', { fromSide: 'r', toSide: 'l', fromShift: -10, mid: 0.45, tone: 'blue', label: 'EU traffic' }),
          a2u: link('alb', 'usRun', { fromSide: 'r', toSide: 'l', fromShift: 10, mid: 0.45, tone: 'teal', label: 'US traffic' }),
        },
        [
          { path: ['s2a', 'a2e'], kind: 'http', bounce: true, back: 'ack', rate: 0.9 },
          { path: ['s2a', 'a2u'], kind: 'http', bounce: true, back: 'ack', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Offload',
      chapter: 'technique',
      title: 'Memorystore caching and Signed URLs offload databases and APIs',
      body: [
        'Cloud Run reaches peered Memorystore for Redis (<code>redis.googleapis.com</code>) via <span class="term">Direct VPC egress</span>, routing traffic straight into a VPC subnet.',
        'Sub-millisecond catalog reads drop p99 to 28 ms here, while 15-minute V4 Signed URLs let browsers upload photos straight to Cloud Storage.',
      ],
      callout: { kind: 'tip', text: 'Direct VPC egress needs a /26 or larger subnet. Keyless V4 signing requires <code>roles/iam.serviceAccountTokenCreator</code> plus bucket CORS for browser PUTs.' },
      changes: [
        '+ Memorystore Redis and Cloud Storage (V4 Signed URLs)',
        '− Global ALB and US Cloud Run (EU region shown)',
        '~ Global p99 45 ms → 28 ms',
      ],
      metrics: { avail: '99.95%', p99: { v: '28 ms', tone: 'good' }, rpo: '0 s' },
      scene: scene(
        {
          shoppers: shoppers(88, 180, { sub: 'catalog + uploads' }),
          euRun: box(352, 126, 'EU Cloud Run', { icon: 'service', tone: 'blue', sub: 'Direct VPC · signs URLs' }),
          redis: box(678, 126, 'Memorystore Redis', { icon: 'zap', tone: 'violet', sub: 'peered · redis API', tags: [tag('< 1 ms catalog', 'green')] }),
          gcs: gcsAssets(678, 256, { sub: '15-min V4 PUT + CORS', tags: [tag('private bucket', 'green')] }),
          info: panel(400, 418, 'In-region cache & direct object transfer', [
            '+ Memorystore : peered private IP via Direct VPC egress (< 1 ms)',
            '+ Signed URLs : 15-min V4 PUT via IAM + CORS (offloads API)',
          ], { w: 585 }),
        },
        {
          s2r: link('shoppers', 'euRun', { fromSide: 'r', toSide: 'l', tone: 'blue', label: 'API / sign' }),
          r2m: link('euRun', 'redis', { tone: 'violet', label: 'cache hit' }),
          s2g: link('shoppers', 'gcs', { fromSide: 'b', toSide: 'l', tone: 'teal', label: 'direct PUT' }),
        },
        [
          { path: ['s2r', 'r2m'], kind: 'http', bounce: true, back: 'ack', rate: 0.9 },
          { path: ['s2g'], kind: 'ack', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'DB choice',
      chapter: 'tradeoff',
      title: 'Predict what happens if a primary region drops with async SQL',
      body: [
        'Multi-region compute now needs global order writes. Compare Cloud SQL Regional HA plus a cross-region async replica against Cloud Spanner (<code>spanner.googleapis.com</code>).',
        'Predict before stepping forward: if Belgium fails suddenly while using an async Cloud SQL replica in Iowa, what happens to recent orders?',
      ],
      callout: { kind: 'insight', text: 'Predict first: does promoting an async cross-region Cloud SQL replica guarantee zero RPO on sudden region loss?' },
      changes: [
        '+ EU Cloud SQL, US Async Replica, and Cloud Spanner',
        '− Global Shoppers, Memorystore Redis, and Cloud Storage',
        '~ RPO 0 s → predict?',
      ],
      metrics: { avail: '99.95%', p99: '28 ms', rpo: { v: 'predict?', tone: 'warn' } },
      scene: scene(
        {
          euRun: box(106, 180, 'EU / US Cloud Run', { icon: 'service', tone: 'blue', sub: 'active-active compute' }),
          euSql: box(382, 114, 'EU Cloud SQL', { icon: 'db', tone: 'amber', sub: 'single primary' }),
          usSql: box(678, 114, 'US Async Replica', { icon: 'db', tone: 'amber', sub: 'WAL lags seconds?', tags: [tag('predict RPO!', 'amber')] }),
          spanner: box(530, 248, 'Cloud Spanner', { icon: 'db', tone: 'violet', sub: 'nam-eur-asia1 · US quorum', tags: [tag('Paxos RPO = 0', 'green')] }),
          info: panel(400, 418, 'Database multi-region trade-off', [
            '? Option A : Cloud SQL + async cross-region read replica',
            '? Option B : Cloud Spanner nam-eur-asia1 (US voters, RPO = 0)',
          ], { w: 560 }),
        },
        {
          r2e: link('euRun', 'euSql', { fromSide: 'r', toSide: 'l', fromShift: -10, mid: 0.35, tone: 'amber', label: 'EU write', labelAt: 0.74 }),
          e2u: link('euSql', 'usSql', { tone: 'amber', style: 'dashed', label: 'async WAL' }),
          r2s: link('euRun', 'spanner', { fromSide: 'r', toSide: 'l', fromShift: 10, mid: 0.35, tone: 'violet', label: 'global ACID' }),
        },
        [
          { path: ['r2e'], kind: 'http', bounce: true, back: 'ack', rate: 0.7 },
          { path: ['e2u'], kind: 'repl', rate: 0.6 },
          { path: ['r2s'], kind: 'http', bounce: true, back: 'ack', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Split data',
      chapter: 'solution',
      title: 'Cloud Spanner delivers global ACID where async Cloud SQL lags',
      body: [
        'Promoting an async Cloud SQL replica loses unshipped WAL writes during a sudden region outage, pushing RPO above zero.',
        'Move global orders to Cloud Spanner <code>nam-eur-asia1</code> (<code>roles/spanner.databaseUser</code>) with UUIDv4 keys for zero RPO, keeping regional backoffice tables on Cloud SQL.',
      ],
      callout: { kind: 'tip', text: 'In <code>nam-eur-asia1</code>, voters all sit in North America, so EU writes cross to Iowa. Stale reads can use the EU replica; a strong read still asks the leader. Avoid app sequential PKs.' },
      changes: [
        '+ Global Checkout and Regional Cloud SQL',
        '− EU / US Cloud Run, EU Cloud SQL, and US Async Replica',
        '~ Availability 99.95% → 99.99% · RPO predict? → 0 s',
      ],
      metrics: { avail: { v: '99.99%', tone: 'good' }, p99: '28 ms', rpo: { v: '0 s', tone: 'good' } },
      scene: scene(
        {
          chk: box(106, 180, 'Global Checkout', { icon: 'service', tone: 'blue', sub: 'multi-region Run' }),
          spanner: box(536, 114, 'Cloud Spanner', { icon: 'db', tone: 'violet', sub: 'US quorum · UUIDv4 PKs', tags: [tag('global RPO = 0', 'green')] }),
          sql: box(536, 248, 'Regional Cloud SQL', { icon: 'db', tone: 'teal', sub: 'roles/cloudsql.client', tags: [tag('backoffice / regional', 'blue')] }),
          info: panel(400, 418, 'Right-sized global data tier', [
            '+ Cloud Spanner : tier-0 orders (99.999% SLA, RPO = 0, US quorum)',
            '+ Cloud SQL HA  : regional admin & catalog source (RPO = 0 local)',
          ], { w: 590 }),
        },
        {
          c2s: link('chk', 'spanner', { fromSide: 'r', toSide: 'l', fromShift: -10, mid: 0.36, tone: 'violet', label: 'orders ACID', labelAt: 0.74 }),
          c2q: link('chk', 'sql', { fromSide: 'r', toSide: 'l', fromShift: 10, mid: 0.36, tone: 'teal', label: 'regional', labelAt: 0.74 }),
        },
        [
          { path: ['c2s'], kind: 'ack', rate: 0.9 },
          { path: ['c2q'], kind: 'http', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'Pub/Sub',
      chapter: 'solution',
      title: 'Pub/Sub decouples order side effects from checkout latency',
      body: [
        'After committing an order in Spanner, Checkout publishes to Pub/Sub (<code>pubsub.googleapis.com</code>) with <code>roles/pubsub.publisher</code> and returns without waiting on downstream work.',
        'Billing, Fulfillment, and Analytics pull separate subscriptions (10 s default ack deadline), routing poison pills to a dead-letter topic after 5 delivery attempts.',
      ],
      callout: { kind: 'insight', text: 'Five attempts mean one delivery plus four retries. Attach a subscription to the dead-letter topic, because a topic alone keeps no messages.' },
      changes: [
        '+ Pub/Sub Topic, Billing, Fulfillment, and Analytics',
        '− Regional Cloud SQL',
        '~ Global Checkout decoupled behind Pub/Sub fan-out',
      ],
      metrics: { avail: '99.99%', p99: '28 ms', rpo: '0 s' },
      scene: scene(
        {
          chk: box(94, 218, 'Global Checkout', { icon: 'service', tone: 'blue', sub: 'commit + publish' }),
          spanner: box(94, 58, 'Cloud Spanner', { icon: 'db', tone: 'violet', h: 44 }),
          pubsub: box(356, 218, 'Pub/Sub Topic', { icon: 'layers', tone: 'green', sub: 'order.created · 5 attempts', tags: [tag('10 s ack · 7 d keep', 'green')] }),
          billing: box(678, 84, 'Billing', { icon: 'card', tone: 'green', sub: 'roles/pubsub.subscriber' }),
          fulfill: box(678, 180, 'Fulfillment', { icon: 'truck', tone: 'teal', sub: 'async shipping' }),
          analytics: box(678, 276, 'Analytics', { icon: 'chart', tone: 'violet', sub: 'BigQuery stream' }),
          info: panel(400, 418, 'Async order fan-out', [
            '+ Checkout commits Spanner + publishes event → fast reply',
            '+ 3 subscriptions isolate retries + DLT (5 attempts + DLT sub)',
          ], { w: 585 }),
        },
        {
          c2s: link('chk', 'spanner', { fromSide: 't', toSide: 'b', tone: 'violet', label: 'ACID', labelAt: 0.72 }),
          c2p: link('chk', 'pubsub', { tone: 'green', label: 'publish' }),
          p2b: link('pubsub', 'billing', { fromSide: 'r', toSide: 'l', fromShift: -12, mid: 0.45, tone: 'green', label: 'sub 1', labelAt: 0.74 }),
          p2f: link('pubsub', 'fulfill', { fromSide: 'r', toSide: 'l', tone: 'teal', label: 'sub 2', labelAt: 0.74 }),
          p2a: link('pubsub', 'analytics', { fromSide: 'r', toSide: 'l', fromShift: 12, mid: 0.45, tone: 'violet', label: 'sub 3', labelAt: 0.74 }),
        },
        [
          { path: ['c2s'], kind: 'ack', rate: 0.8 },
          { path: ['c2p', 'p2b'], kind: 'event', rate: 0.8 },
          { path: ['c2p', 'p2f'], kind: 'event', rate: 0.8 },
          { path: ['c2p', 'p2a'], kind: 'event', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Observe',
      chapter: 'technique',
      title: 'Cloud Logging, Monitoring SLOs, and Trace watch the whole platform',
      body: [
        'Cloud Run and workers emit structured JSON logs to Cloud Logging, golden-signal metrics to Cloud Monitoring, and child spans to Cloud Trace (<code>cloudtrace.googleapis.com</code>).',
        'Exclusion filters on <code>_Default</code> drop debug noise before billing, while burn-rate alerts warn before a 99.99% SLO error budget runs out.',
      ],
      callout: { kind: 'tip', text: 'Cloud Run forwards <code>traceparent</code> on the request. Copy it into Pub/Sub attributes so worker spans join that same trace.' },
      changes: [
        '+ Global Users, Edge + Cloud Run, Spanner + Redis + GCS, Pub/Sub + Workers, and Observability',
        '− Global Checkout, Cloud Spanner, Pub/Sub Topic, Billing, Fulfillment, and Analytics',
      ],
      metrics: { avail: { v: '99.99%', tone: 'good' }, p99: { v: '28 ms', tone: 'good' }, rpo: { v: '0 s', tone: 'good' } },
      scene: platformScene(),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap',
      body: [
        `<ul class="takeaways">
          <li><b>Global External ALB</b> pairs <b>Cloud CDN</b> hits with <b>Cloud Armor</b> WAF and rate filters.</li>
          <li>Multi-region <b>Cloud Run</b> behind <b>serverless NEGs</b> fails over via <b>outlier detection</b>.</li>
          <li><b>Memorystore</b> via <b>Direct VPC egress</b> and IAM-signed <b>V4 Signed URLs</b> + CORS offload APIs.</li>
          <li><b>Cloud Spanner</b> (<code>nam-eur-asia1</code> US voters) keeps orders zero-RPO; <b>Pub/Sub</b> decouples workers.</li>
          <li>Link <code>traceparent</code> logs, <b>Cloud Trace</b>, and <b>SLO</b> burn alerts; exclude debug noise.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Design a Real-Time Analytics Pipeline</b>. Turning live order and click events into dashboards and ML features.' },
      metrics: { avail: { v: '99.99%', tone: 'good' }, p99: { v: '28 ms', tone: 'good' }, rpo: { v: '0 s', tone: 'good' } },
      scene: platformScene(),
    },
  ],
};
