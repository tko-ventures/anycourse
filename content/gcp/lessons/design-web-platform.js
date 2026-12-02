import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// The cast: Shoppers on the left, edge/compute in center, state/events/observability on the right.
const shoppers = (x = 84, y = 180, o = {}) => box(x, y, 'Global Shoppers', { icon: 'users', tone: 'slate', ...o });
const gcsAssets = (x = 678, y = 264, o = {}) => box(x, y, 'Cloud Storage', { icon: 'disk', tone: 'teal', sub: 'assets + signed URLs', ...o });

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
    ['event', 'async order event'],
    ['metric', 'logs / trace / SLO'],
    ['denied', 'lag / uncached spike'],
    ['fail', 'blocked / outage'],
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
      q: 'Why does Nimbus Shop place Cloud Armor and Cloud CDN on a Global External ALB in front of Cloud Run?',
      options: [
        'To cache product images at PoPs and block L7 bots at the edge',
        'To replicate Cloud SQL transaction logs synchronously across oceans',
        'To replace VPC firewall health checks on internal database subnets',
      ],
      answer: 0,
      why: 'Terminating HTTPS at edge PoPs lets Cloud CDN serve static media locally and lets Cloud Armor drop L7 floods before traffic hits compute.',
    },
    {
      q: 'Shoppers upload 8 MB return photos directly to a private bucket without routing bytes through Checkout. Which pattern handles this?',
      options: [
        'Grant public write access on the bucket to allUsers indefinitely',
        'Mint short-lived V4 Signed URLs from Checkout for direct PUTs',
        'Embed a static service account JSON key inside browser scripts',
      ],
      answer: 1,
      why: 'A short-lived V4 Signed URL authorizes one specific HTTP PUT to Cloud Storage without exposing bucket credentials or proxying bytes through Cloud Run.',
    },
    {
      q: 'When Nimbus Shop expands Checkout active-active across Europe and the US, why does it move orders from Cloud SQL to Cloud Spanner?',
      options: [
        'Cloud SQL forbids storing JSON columns or relational foreign keys',
        'Cloud Spanner turns off ACID locking so cross-ocean writes stay local',
        'Cross-region Cloud SQL replicas lag asynchronously, risking RPO loss',
      ],
      answer: 2,
      why: 'Cross-region Cloud SQL read replicas replicate asynchronously, losing recent writes on sudden failover. Multi-region Cloud Spanner commits via Paxos quorums for zero RPO.',
    },
    {
      q: 'Why does Checkout publish an <code>order.created</code> event to Pub/Sub instead of calling Billing and Fulfillment synchronously?',
      options: [
        'Keeping downstream work async protects Checkout p99 and isolates failures',
        'Pub/Sub guarantees every subscriber processes events in under 1 millisecond',
        'Cloud Run instances cannot make outbound HTTPS calls inside a VPC',
      ],
      answer: 0,
      why: 'Publishing an event decouples Checkout latency from slower downstream jobs and gives Billing and Fulfillment independent retries and dead-letter queues.',
    },
  ],
  steps: [
    {
      short: 'Single reg',
      chapter: 'setup',
      title: 'Start with a clean single-region stack in Belgium',
      body: [
        'Nimbus Shop begins in <code>europe-west1</code> with one regional load balancer forwarding traffic to <span class="term">Cloud Run</span> (<code>run.googleapis.com</code>) containers.',
        'Storefront and Checkout share a <span class="term">Regional HA</span> Cloud SQL primary with standby failover inside Belgium and a regional asset bucket.',
      ],
      callout: { kind: 'tip', text: 'Starting in one region keeps architecture simple, local latency low, and write RPO at zero across zones.' },
      metrics: { avail: '99.9%', p99: '140 ms', rpo: '0 s' },
      scene: scene(
        {
          shoppers: shoppers(76, 180, { label: 'EU Shoppers', sub: 'EU users' }),
          lb: box(266, 180, 'Regional LB', { icon: 'split', tone: 'blue', sub: 'europe-west1' }),
          euZone: zone(588, 178, 396, 236, 'europe-west1 (Single Region)', { tone: 'blue', sub: 'multi-zone HA' }),
          run: box(480, 134, 'Cloud Run', { icon: 'service', tone: 'blue', sub: 'Store + Checkout' }),
          sql: box(696, 134, 'Cloud SQL HA', { icon: 'db', tone: 'violet', sub: 'primary+standby' }),
          gcs: gcsAssets(588, 248, { sub: 'product assets' }),
          basePanel: panel(400, 418, 'Single-region baseline', [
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
        ],
      ),
    },
    {
      short: 'Global lag',
      chapter: 'problem',
      title: 'Global traffic exposes regional latency and bot overload',
      body: [
        'As US and Asian shoppers arrive, crossing public internet hops to Belgium pushes global p99 latency to 320 ms.',
        'At the same time, bots flood search endpoints and browsers hammer origin Cloud Storage images, dragging regional availability down to 99.5%.',
      ],
      callout: { kind: 'warn', text: 'A single-region proxy terminates TLS far from overseas shoppers and passes every L7 flood straight to compute.' },
      changes: [
        '+ Bot Flood and Global expansion bottlenecks panel',
        '− Single-region baseline panel hidden',
        '~ Global Users face 320 ms cross-ocean p99 and origin overload',
        '~ Availability 99.9% → 99.5% · Global p99 140 ms → 320 ms',
      ],
      metrics: { avail: { v: '99.5%', tone: 'bad' }, p99: { v: '320 ms', tone: 'bad' }, rpo: '0 s' },
      scene: scene(
        {
          shoppers: shoppers(80, 114, { label: 'Global Users', sub: 'EU + US + Asia' }),
          bots: box(80, 246, 'Bot Flood', { icon: 'alert', tone: 'red', sub: 'L7 + SQLi' }),
          lb: box(296, 180, 'Regional LB', { icon: 'split', tone: 'red', sub: 'no WAF/CDN' }),
          euZone: zone(594, 178, 388, 236, 'europe-west1 (Overloaded)', { tone: 'red', sub: '320 ms global p99' }),
          run: box(490, 134, 'Cloud Run', { icon: 'service', tone: 'red', state: 'hot', load: 0.94, sub: 'overloaded' }),
          sql: box(698, 134, 'Cloud SQL HA', { icon: 'db', tone: 'violet', sub: 'pool full' }),
          gcs: gcsAssets(594, 248, { tone: 'red', sub: 'uncached egress!' }),
          probPanel: panel(400, 418, 'Global expansion bottlenecks', [
            '! US/Asia TLS handshakes cross public ocean hops (320 ms)',
            '! bots & uncached product images overload origin Cloud Run',
          ], { w: 575 }),
        },
        {
          s2l: link('shoppers', 'lb', { fromSide: 'r', toSide: 'l', fromShift: -8, tone: 'amber', label: '320 ms' }),
          b2l: link('bots', 'lb', { fromSide: 'r', toSide: 'l', fromShift: 8, tone: 'red', label: 'L7 flood' }),
          l2r: link('lb', 'run', { tone: 'red', label: 'flood' }),
          r2q: link('run', 'sql', { tone: 'amber', label: 'slow SQL' }),
          l2g: link('lb', 'gcs', { fromSide: 'b', toSide: 'l', tone: 'red', label: 'origin miss' }),
        },
        [
          { path: ['s2l', 'l2r'], kind: 'denied', rate: 0.9 },
          { path: ['b2l', 'l2r'], kind: 'fail', rate: 1.5 },
        ],
      ),
    },
    {
      short: 'Edge shield',
      chapter: 'solution',
      title: 'Global External ALB, Cloud Armor, and Cloud CDN shield the edge',
      body: [
        'Front Nimbus Shop with one <span class="term">Anycast IP</span> on a Global External ALB that terminates TLS at nearby Google edge PoPs.',
        '<span class="term">Cloud Armor</span> enforces edge rate limits and OWASP rules to drop bots, while <span class="term">Cloud CDN</span> caches Cloud Storage media globally.',
      ],
      callout: { kind: 'insight', text: 'Cloud CDN absorbs static catalog photos at PoPs while Cloud Armor drops bad traffic before it hits Cloud Run.' },
      changes: [
        '+ Google Edge (1 Anycast IP) zone, Global ALB, Cloud Armor and Cloud CDN',
        '− Regional LB, europe-west1 (Overloaded) zone, Cloud SQL HA and Global expansion bottlenecks panel hidden',
        '+ Edge defense & caching layer panel',
        '~ Availability 99.5% → 99.9% · Global p99 320 ms → 95 ms',
      ],
      metrics: { avail: '99.9%', p99: '95 ms', rpo: '0 s' },
      scene: scene(
        {
          shoppers: shoppers(80, 114, { label: 'Global Users', sub: 'EU + US + Asia' }),
          bots: box(80, 246, 'Bot Flood', { icon: 'alert', tone: 'red', sub: 'L7 attack' }),
          edgeZone: zone(378, 178, 336, 248, 'Google Edge (1 Anycast IP)', { tone: 'blue', sub: 'PoP TLS' }),
          alb: box(378, 114, 'Global ALB', { icon: 'globe', tone: 'blue', sub: 'URL map' }),
          armor: box(294, 238, 'Cloud Armor', { icon: 'shield', tone: 'amber', sub: 'OWASP WAF' }),
          cdn: box(458, 238, 'Cloud CDN', { icon: 'zap', tone: 'teal', sub: '85% hit' }),
          run: box(688, 114, 'Cloud Run', { icon: 'service', tone: 'blue', sub: 'clean API', tags: [tag('protected', 'green')] }),
          gcs: gcsAssets(688, 246, { sub: 'storage.googleapis.com' }),
          edgePanel: panel(400, 418, 'Edge defense & caching layer', [
            '+ Global External ALB : single Anycast IP, PoP TLS termination',
            '+ Cloud Armor + CDN   : drops bots at PoPs, caches static GCS',
          ], { w: 585 }),
        },
        {
          s2a: link('shoppers', 'alb', { fromSide: 'r', toSide: 'l', tone: 'blue', label: 'Anycast' }),
          b2w: link('bots', 'armor', { fromSide: 'r', toSide: 'l', style: 'fail', label: '403 drop' }),
          a2c: link('alb', 'cdn', { fromSide: 'b', toSide: 't', tone: 'teal', label: 'assets' }),
          a2r: link('alb', 'run', { tone: 'green', label: 'backbone' }),
          c2g: link('cdn', 'gcs', { fromSide: 'r', toSide: 'l', style: 'dashed', label: '15% fill' }),
        },
        [
          { path: ['s2a', 'a2r'], kind: 'http', bounce: true, back: 'ack', rate: 0.9 },
          { path: ['b2w'], kind: 'fail', rate: 1.0 },
          { path: ['s2a', 'a2c'], kind: 'ack', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Multi-Run',
      chapter: 'solution',
      title: 'Multi-region Cloud Run scales stateless storefronts near shoppers',
      body: [
        'Deploy Storefront and Checkout onto Cloud Run in both <code>europe-west1</code> and <code>us-central1</code> behind <span class="term">serverless NEGs</span> (Network Endpoint Groups).',
        'Edge PoPs route shoppers to the nearest healthy region over Google fiber, cutting global p99 to 45 ms and keeping warm <code>min-instances</code> ready.',
      ],
      callout: { kind: 'tip', text: 'If one region fails health checks, the Global External ALB shifts traffic automatically without any DNS propagation wait.' },
      changes: [
        '+ EU Cloud Run, US Cloud Run and Multi-region serverless compute panel',
        '− Bot Flood, Google Edge PoPs zone, Cloud Armor, Cloud CDN, Cloud Run, Cloud Storage and Edge defense & caching layer panel hidden',
        '~ Availability 99.9% → 99.95% · Global p99 95 ms → 45 ms',
      ],
      metrics: { avail: '99.95%', p99: '45 ms', rpo: '0 s' },
      scene: scene(
        {
          shoppers: shoppers(90, 180, { sub: 'EU + US + Asia' }),
          alb: box(344, 180, 'Global ALB', { icon: 'globe', tone: 'blue', sub: 'Armor + CDN + URL map', tags: [tag('serverless NEGs', 'green')] }),
          euRun: box(666, 112, 'EU Cloud Run', { icon: 'service', tone: 'blue', sub: 'europe-west1 · min=2', tags: [tag('warm EU', 'green')] }),
          usRun: box(666, 248, 'US Cloud Run', { icon: 'service', tone: 'teal', sub: 'us-central1 · min=2', tags: [tag('warm US', 'green')] }),
          runPanel: panel(400, 418, 'Multi-region serverless compute', [
            '+ URL map routes /api/* and /* across regional serverless NEGs',
            '+ scales up to 80 concurrent requests/container (up to 1000)',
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
      short: 'Cache + GCS',
      chapter: 'technique',
      title: 'Memorystore caching and Signed URLs offload databases and APIs',
      body: [
        'Add managed Redis in <span class="term">Memorystore</span> (<code>redis.googleapis.com</code>) inside each region’s VPC for sub-millisecond catalog reads, dropping Checkout p99 to 28 ms.',
        'For return photos and PDFs, Checkout mints short-lived V4 <span class="term">Signed URLs</span> so browsers upload straight to private Cloud Storage.',
      ],
      callout: { kind: 'tip', text: 'Cloud Run connects to Memorystore privately via Direct VPC Egress while Signed URLs keep large media uploads off API containers.' },
      changes: [
        '+ Memorystore Redis, Cloud Storage and In-region cache & direct object transfer panel',
        '− Global ALB, US Cloud Run and Multi-region serverless compute panel hidden',
        '~ Global p99 45 ms → 28 ms',
      ],
      metrics: { avail: '99.95%', p99: { v: '28 ms', tone: 'good' }, rpo: '0 s' },
      scene: scene(
        {
          shoppers: shoppers(88, 180, { sub: 'catalog + uploads' }),
          euRun: box(352, 126, 'EU Cloud Run', { icon: 'service', tone: 'blue', sub: 'Checkout + Catalog' }),
          redis: box(678, 126, 'Memorystore Redis', { icon: 'zap', tone: 'violet', sub: 'redis.googleapis.com', tags: [tag('< 1 ms catalog', 'green')] }),
          gcs: gcsAssets(678, 256, { sub: '15-min V4 PUT / GET', tags: [tag('private bucket', 'green')] }),
          cachePanel: panel(400, 418, 'In-region cache & direct object transfer', [
            '+ Memorystore : caches hot SKUs inside VPC (< 1 ms reads)',
            '+ Signed URLs : browsers transfer photos directly with GCS',
          ], { w: 580 }),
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
        'Multi-region compute now needs global order writes. Compare Cloud SQL Regional HA plus a cross-region <span class="term">async replica</span> against <span class="term">Cloud Spanner</span> (<code>spanner.googleapis.com</code>).',
        'Predict before stepping forward: if Belgium fails suddenly while using an async Cloud SQL replica in Iowa, what happens to recent orders?',
      ],
      callout: { kind: 'insight', text: 'Predict first: does promoting an async cross-region Cloud SQL replica guarantee zero RPO on sudden region loss?' },
      changes: [
        '+ EU Cloud SQL, US Async Replica, Cloud Spanner and Database multi-region trade-off panel',
        '− Global Shoppers, Memorystore Redis, Cloud Storage and In-region cache & direct object transfer panel hidden',
        '~ RPO 0 s → predict?',
      ],
      metrics: { avail: '99.95%', p99: '28 ms', rpo: { v: 'predict?', tone: 'warn' } },
      scene: scene(
        {
          euRun: box(106, 180, 'EU / US Cloud Run', { icon: 'service', tone: 'blue', sub: 'active-active compute' }),
          euSql: box(382, 114, 'EU Cloud SQL', { icon: 'db', tone: 'amber', sub: 'single primary' }),
          usSql: box(678, 114, 'US Async Replica', { icon: 'db', tone: 'red', sub: 'WAL lags seconds?', tags: [tag('predict RPO!', 'amber')] }),
          spanner: box(530, 248, 'Cloud Spanner', { icon: 'db', tone: 'violet', sub: 'nam-eur-asia1 quorum', tags: [tag('Paxos RPO = 0', 'green')] }),
          dbPanel: panel(400, 418, 'Database multi-region trade-off', [
            '? Option A : Cloud SQL + cross-region async read replica',
            '? Option B : Multi-region Cloud Spanner Paxos quorum',
          ], { w: 560 }),
        },
        {
          r2e: link('euRun', 'euSql', { fromSide: 'r', toSide: 'l', fromShift: -10, mid: 0.45, tone: 'amber', label: 'EU write' }),
          e2u: link('euSql', 'usSql', { tone: 'red', style: 'dashed', label: 'async WAL' }),
          r2s: link('euRun', 'spanner', { fromSide: 'r', toSide: 'l', fromShift: 10, mid: 0.35, tone: 'violet', label: 'global ACID' }),
        },
        [
          { path: ['r2e', 'e2u'], kind: 'denied', rate: 0.7 },
          { path: ['r2s'], kind: 'http', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Split data',
      chapter: 'solution',
      title: 'Cloud Spanner delivers global ACID where async Cloud SQL lags',
      body: [
        'Promoting an async Cloud SQL replica loses unshipped WAL writes during a sudden region outage (RPO above zero).',
        'Put tier-0 global orders on multi-region Cloud Spanner (<code>roles/spanner.databaseUser</code>) with UUIDv4 keys for zero RPO, keeping regional backoffice tables on Cloud SQL.',
      ],
      callout: { kind: 'tip', text: 'Avoid sequential integer or timestamp primary keys in Cloud Spanner; spread keys prevent single-split insert hot-spots.' },
      changes: [
        '+ Global Checkout, US Regional SQL and Right-sized global data tier panel',
        '− EU / US Cloud Run, EU Cloud SQL, US Async Replica and Database multi-region trade-off panel hidden',
        '~ Availability 99.95% → 99.99% · RPO predict? → 0 s',
      ],
      metrics: { avail: { v: '99.99%', tone: 'good' }, p99: '28 ms', rpo: { v: '0 s', tone: 'good' } },
      scene: scene(
        {
          chk: box(106, 180, 'Global Checkout', { icon: 'service', tone: 'blue', sub: 'multi-region Run' }),
          spanner: box(536, 114, 'Cloud Spanner', { icon: 'db', tone: 'violet', sub: 'Paxos quorum · UUIDv4 PKs', tags: [tag('global RPO = 0', 'green')] }),
          sql: box(536, 248, 'Regional Cloud SQL', { icon: 'db', tone: 'teal', sub: 'roles/cloudsql.client', tags: [tag('backoffice / regional', 'blue')] }),
          dataPanel: panel(400, 418, 'Right-sized global data tier', [
            '+ Cloud Spanner    : tier-0 global orders (RPO = 0, 99.999%)',
            '+ Cloud SQL HA     : regional admin & catalog source tables',
          ], { w: 580 }),
        },
        {
          c2s: link('chk', 'spanner', { fromSide: 'r', toSide: 'l', fromShift: -10, mid: 0.45, tone: 'violet', label: 'orders ACID' }),
          c2q: link('chk', 'sql', { fromSide: 'r', toSide: 'l', fromShift: 10, mid: 0.45, tone: 'teal', label: 'regional' }),
        },
        [
          { path: ['c2s'], kind: 'ack', rate: 0.9 },
          { path: ['c2q'], kind: 'http', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'Async Pub/Sub',
      chapter: 'solution',
      title: 'Pub/Sub decouples order side effects from checkout latency',
      body: [
        'After committing an order in Spanner, Checkout publishes an event to <span class="term">Pub/Sub</span> (<code>pubsub.googleapis.com</code>) using <code>roles/pubsub.publisher</code> and responds in 28 ms.',
        'Billing, Fulfillment, and Analytics pull independent subscriptions with a 10 s default ack deadline and a <span class="term">dead-letter topic</span> after 5 retries.',
      ],
      callout: { kind: 'insight', text: 'Independent subscriptions let Fulfillment catch up after partner API outages without slowing down live shopper payments.' },
      changes: [
        '+ Pub/Sub Topic, Billing, Fulfillment, Analytics and Async order fan-out panel',
        '− Regional Cloud SQL and Right-sized global data tier panel hidden',
      ],
      metrics: { avail: '99.99%', p99: '28 ms', rpo: '0 s' },
      scene: scene(
        {
          chk: box(94, 180, 'Global Checkout', { icon: 'service', tone: 'blue', sub: '28 ms commit + pub' }),
          spanner: box(94, 62, 'Cloud Spanner', { icon: 'db', tone: 'violet', h: 44 }),
          pubsub: box(356, 180, 'Pub/Sub Topic', { icon: 'layers', tone: 'green', sub: 'order.created · DLT=5', tags: [tag('10 s ack · 7 d keep', 'green')] }),
          billing: box(678, 86, 'Billing', { icon: 'card', tone: 'green', sub: 'roles/pubsub.subscriber' }),
          fulfill: box(678, 180, 'Fulfillment', { icon: 'truck', tone: 'teal', sub: 'async shipping' }),
          analytics: box(678, 274, 'Analytics', { icon: 'chart', tone: 'violet', sub: 'BigQuery stream' }),
          psPanel: panel(400, 418, 'Async order fan-out', [
            '+ Checkout writes Spanner + publishes event -> fast 28 ms reply',
            '+ 3 independent subscriptions isolate downstream retries + DLT',
          ], { w: 585 }),
        },
        {
          c2s: link('chk', 'spanner', { fromSide: 't', toSide: 'b', tone: 'violet', label: 'ACID' }),
          c2p: link('chk', 'pubsub', { tone: 'green', label: 'publish' }),
          p2b: link('pubsub', 'billing', { fromSide: 'r', toSide: 'l', fromShift: -12, mid: 0.45, tone: 'green', label: 'sub 1', labelAt: 0.72 }),
          p2f: link('pubsub', 'fulfill', { fromSide: 'r', toSide: 'l', tone: 'teal', label: 'sub 2', labelAt: 0.72 }),
          p2a: link('pubsub', 'analytics', { fromSide: 'r', toSide: 'l', fromShift: 12, mid: 0.45, tone: 'violet', label: 'sub 3', labelAt: 0.72 }),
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
      short: 'Observe SLO',
      chapter: 'technique',
      title: 'Cloud Logging, Monitoring SLOs, and Trace watch the whole platform',
      body: [
        'Every Cloud Run container and worker writes structured JSON logs to Cloud Logging, metrics to Cloud Monitoring, and spans to <span class="term">Cloud Trace</span> (<code>cloudtrace.googleapis.com</code>).',
        'Pre-ingest exclusion filters drop noisy debug entries while burn-rate alerts warn before a 99.99% <span class="term">error budget</span> runs out.',
      ],
      callout: { kind: 'tip', text: 'Bind the shared trace ID across Cloud ALB, Cloud Run, Spanner, and Pub/Sub so one slow order traces end to end.' },
      changes: [
        '+ Global Users, Edge + Cloud Run, Spanner + Redis + GCS, Pub/Sub Fan-Out, Observability and Global e-commerce reference architecture panel',
        '− Global Checkout, Cloud Spanner, Pub/Sub Topic, Billing, Fulfillment, Analytics and Async order fan-out panel hidden',
      ],
      metrics: { avail: { v: '99.99%', tone: 'good' }, p99: { v: '28 ms', tone: 'good' }, rpo: { v: '0 s', tone: 'good' } },
      scene: scene(
        {
          shoppers: shoppers(74, 176, { label: 'Global Users', sub: 'Anycast PoPs' }),
          edgeRun: box(284, 176, 'Edge + Cloud Run', { icon: 'globe', tone: 'blue', sub: 'ALB · Armor · CDN', tags: [tag('multi-region', 'green')] }),
          dataTier: box(506, 102, 'Spanner + Redis + GCS', { icon: 'db', tone: 'violet', sub: 'ACID · <1ms · Signed URL' }),
          eventsTier: box(506, 246, 'Pub/Sub Fan-Out', { icon: 'layers', tone: 'green', sub: 'Billing · Fulfill · BI' }),
          obsTier: box(710, 176, 'Observability', { icon: 'bell', tone: 'pink', sub: 'Logs · SLO · Trace', tags: [tag('99.99% SLO', 'green')] }),
          fullPanel: panel(400, 418, 'Global e-commerce reference architecture', [
            '+ Edge + Run : Global ALB + Armor + CDN -> Multi-region Cloud Run',
            '+ Data + Bus : Memorystore + Spanner (RPO 0) + GCS + Pub/Sub',
            '+ Operations : Logging exclusions + Monitoring SLOs + Cloud Trace',
          ], { w: 615 }),
        },
        {
          s2e: link('shoppers', 'edgeRun', { label: 'TLS' }),
          e2d: link('edgeRun', 'dataTier', { fromSide: 'r', toSide: 'l', fromShift: -10, mid: 0.4, tone: 'violet', label: 'R/W' }),
          e2p: link('edgeRun', 'eventsTier', { fromSide: 'r', toSide: 'l', fromShift: 10, mid: 0.4, tone: 'green', label: 'event' }),
          d2o: link('dataTier', 'obsTier', { fromSide: 'r', toSide: 't', tone: 'pink', label: 'traces', labelAt: 0.35 }),
          p2o: link('eventsTier', 'obsTier', { fromSide: 'r', toSide: 'b', tone: 'pink', label: 'SLOs', labelAt: 0.35 }),
        },
        [
          { path: ['s2e', 'e2d'], kind: 'http', rate: 0.9 },
          { path: ['e2p'], kind: 'event', rate: 0.8 },
          { path: ['d2o'], kind: 'metric', rate: 0.7 },
          { path: ['p2o'], kind: 'metric', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap',
      body: [
        `<ul class="takeaways">
          <li>Terminate TLS globally on a <b>Global External ALB</b> with <b>Cloud Armor</b> WAF and <b>Cloud CDN</b> at edge PoPs.</li>
          <li>Run stateless compute on multi-region <b>Cloud Run</b> behind <b>serverless NEGs</b> for automatic regional failover.</li>
          <li>Serve sub-millisecond reads from <b>Memorystore</b> and offload browser uploads/downloads to <b>Cloud Storage</b> via V4 <b>Signed URLs</b>.</li>
          <li>Choose multi-region <b>Cloud Spanner</b> for zero-RPO global ACID orders, and use <b>Pub/Sub</b> to decouple Billing, Fulfillment, and Analytics.</li>
          <li>Correlate structured logs, <b>SLO error budgets</b>, and <b>Cloud Trace</b> spans with <code>roles/logging.logWriter</code>, <code>roles/monitoring.metricWriter</code>, and <code>roles/cloudtrace.agent</code>.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next: Design a Real-Time Analytics Pipeline — how Nimbus Shop turns order and click events into live dashboards and ML features.' },
      metrics: { avail: { v: '99.99%', tone: 'good' }, p99: { v: '28 ms', tone: 'good' }, rpo: { v: '0 s', tone: 'good' } },
      scene: scene(
        {
          shoppers: shoppers(74, 176, { label: 'Global Users', sub: 'Anycast PoPs' }),
          edgeRun: box(284, 176, 'Edge + Cloud Run', { icon: 'globe', tone: 'blue', sub: 'ALB · Armor · CDN', tags: [tag('multi-region', 'green')] }),
          dataTier: box(506, 102, 'Spanner + Redis + GCS', { icon: 'db', tone: 'violet', sub: 'ACID · <1ms · Signed URL' }),
          eventsTier: box(506, 246, 'Pub/Sub Fan-Out', { icon: 'layers', tone: 'green', sub: 'Billing · Fulfill · BI' }),
          obsTier: box(710, 176, 'Observability', { icon: 'bell', tone: 'pink', sub: 'Logs · SLO · Trace', tags: [tag('99.99% SLO', 'green')] }),
          fullPanel: panel(400, 418, 'Global e-commerce reference architecture', [
            '+ Edge + Run : Global ALB + Armor + CDN -> Multi-region Cloud Run',
            '+ Data + Bus : Memorystore + Spanner (RPO 0) + GCS + Pub/Sub',
            '+ Operations : Logging exclusions + Monitoring SLOs + Cloud Trace',
          ], { w: 615 }),
        },
        {
          s2e: link('shoppers', 'edgeRun', { label: 'TLS' }),
          e2d: link('edgeRun', 'dataTier', { fromSide: 'r', toSide: 'l', fromShift: -10, mid: 0.4, tone: 'violet', label: 'R/W' }),
          e2p: link('edgeRun', 'eventsTier', { fromSide: 'r', toSide: 'l', fromShift: 10, mid: 0.4, tone: 'green', label: 'event' }),
          d2o: link('dataTier', 'obsTier', { fromSide: 'r', toSide: 't', tone: 'pink', label: 'traces', labelAt: 0.35 }),
          p2o: link('eventsTier', 'obsTier', { fromSide: 'r', toSide: 'b', tone: 'pink', label: 'SLOs', labelAt: 0.35 }),
        },
        [
          { path: ['s2e', 'e2d'], kind: 'http', rate: 0.9 },
          { path: ['e2p'], kind: 'event', rate: 0.8 },
          { path: ['d2o'], kind: 'metric', rate: 0.7 },
          { path: ['p2o'], kind: 'metric', rate: 0.7 },
        ],
      ),
    },
  ],
};
