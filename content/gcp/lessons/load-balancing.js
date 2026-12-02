import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

const euUsers = (y = 126, o = {}) => box(90, y, 'EU shoppers', { icon: 'users', tone: 'slate', ...o });
const usUsers = (y = 250, o = {}) => box(90, y, 'US shoppers', { icon: 'users', tone: 'slate', ...o });
const euReg = (y = 126, o = {}) => box(678, y, 'EU Backends', { icon: 'service', tone: 'blue', sub: 'europe-west1', ...o });
const usReg = (y = 250, o = {}) => box(678, y, 'US Backends', { icon: 'service', tone: 'teal', sub: 'us-central1', ...o });

export default {
  id: 'load-balancing',
  title: 'Global Load Balancing & Cloud CDN',
  summary: 'Terminate TLS at Anycast PoPs, route URL maps to NEGs, cache at the edge with Cloud CDN, and block attacks.',
  minutes: 11,
  level: 'intermediate',
  metrics: [
    { key: 'rtt', label: 'Shopper RTT', unit: 'ms', better: 'lower' },
    { key: 'cacheHit', label: 'Cache hit', unit: '%', better: 'higher' },
    { key: 'backends', label: 'Healthy regions', better: 'higher' },
    { key: 'edge', label: 'Edge layer' },
  ],
  legend: [
    ['http', 'HTTPS request'],
    ['ack', 'edge / origin ok'],
    ['beat', 'health probe'],
    ['denied', 'L7 flood'],
    ['fail', 'dropped at edge'],
  ],
  goals: [
    { text: 'How a Global External ALB terminates TLS at edge PoPs on one IP', step: 2 },
    { text: 'How a URL map routes paths across Network Endpoint Group backends', step: 3 },
    { text: 'How health checks trigger automatic cross-region failover', step: 5 },
    { text: 'How Cloud CDN edge caching cuts backend load and egress', step: 6 },
    { text: 'How Cloud Armor blocks floods before traffic reaches backends', step: 8 },
    { text: 'When to choose a Regional External ALB over global routing', step: 9 },
  ],
  quiz: [
    {
      q: 'Why do US shoppers experience noticeably lower TLS handshake latency through a Global External ALB than a regional proxy in Belgium?',
      options: [
        'Global ALB disables HTTPS encryption across transatlantic fiber links',
        'TLS terminates at the nearest US edge PoP before entering Google fiber',
        'Every US browser caches the shop’s private database tables locally',
      ],
      answer: 1,
      why: 'The Global External ALB advertises one Anycast IP worldwide, terminating TLS at the closest Google PoP and riding Google’s private backbone.',
    },
    {
      q: 'Nimbus Shop routes <code>/api/*</code> to Cloud Run Checkout and <code>/*</code> to Compute Engine Storefront VMs behind one load balancer. Which two pieces wire this up?',
      options: [
        'Two separate Anycast IP addresses plus manual client DNS round-robin',
        'An auto-mode VPC peering mesh bridging Belgium and Iowa subnets',
        'A URL map routing paths to a serverless NEG and an instance NEG',
      ],
      answer: 2,
      why: 'A URL map inspects HTTP paths and forwards requests to distinct backend services backed by serverless NEGs (Cloud Run) and instance NEGs.',
    },
    {
      q: 'An entire <code>europe-west1</code> backend pool fails during peak traffic. How does the Global External ALB recover EU shoppers?',
      options: [
        'Probes from 130.211.0.0/22 and 35.191.0.0/16 drain EU and route to US',
        'Clients wait up to 24 hours for global DNS TTL caches to expire first',
        'Cloud CDN serves live POST checkout mutations directly from edge RAM',
      ],
      answer: 0,
      why: 'Health checks continuously probe backends from Google ranges and steer edge PoPs immediately to healthy regions over Google’s backbone without DNS changes.',
    },
    {
      q: 'When would a team pick a Regional External ALB instead of the Global External ALB?',
      options: [
        'When the team wants one shared Anycast IP across Europe, US and Asia',
        'When strict compliance requires TLS termination inside one region only',
        'When Cloud CDN needs to cache static assets across worldwide edge PoPs',
      ],
      answer: 1,
      why: 'A Regional External ALB keeps proxy infrastructure, TLS termination and failure isolation strictly within a single region rather than distributing globally.',
    },
  ],
  steps: [
    {
      short: 'Regional LB',
      chapter: 'setup',
      title: 'A regional proxy leaves distant shoppers on slow public paths',
      body: [
        'Nimbus Shop starts with a regional Layer 7 load balancer inside <code>europe-west1</code>. EU shoppers reach Checkout in <code>25 ms</code>.',
        'US shoppers, however, cross the Atlantic over the public internet before terminating TLS in Belgium, seeing <code>115 ms</code> round-trip latency.',
      ],
      callout: { kind: 'tip', text: 'A single-region proxy keeps traffic simple, yet every distant user pays public internet round trips for TLS and TCP handshakes.' },
      metrics: { rtt: 115, cacheHit: 0, backends: 1, edge: 'regional proxy' },
      scene: scene(
        {
          eu: euUsers(126),
          us: usUsers(250, { tags: [tag('115 ms public hop', 'amber')] }),
          regLb: box(382, 184, 'Regional LB', { icon: 'split', tone: 'blue', sub: 'europe-west1 IP only' }),
          euReg: euReg(184, { tags: [tag('single region', 'amber')] }),
          info: panel(400, 404, 'Regional load balancer path', [
            '+ EU shoppers -> Belgium proxy (25 ms)',
            '! US shoppers -> Atlantic public internet -> Belgium (115 ms)',
          ], { w: 560 }),
        },
        {
          eIn: link('eu', 'regLb', { fromSide: 'r', toSide: 'l', label: '25 ms' }),
          uIn: link('us', 'regLb', { fromSide: 'r', toSide: 'l', tone: 'amber', label: '115 ms' }),
          toEu: link('regLb', 'euReg', { fromSide: 'r', toSide: 'l', label: 'regional proxy' }),
        },
        [
          { path: ['eIn', 'toEu'], kind: 'http', bounce: true, back: 'ack', rate: 0.7 },
          { path: ['uIn', 'toEu'], kind: 'http', speed: 115, rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Global ALB',
      chapter: 'solution',
      title: 'A Global External ALB terminates TLS at the nearest Google PoP',
      body: [
        'Upgrade to a <span class="term">Global External ALB</span>, Google Cloud’s global Layer 7 proxy load balancer fronted by one Anycast IP.',
        'Every shopper terminates TLS at the nearest Google edge Point of Presence (PoP). Requests then ride Google’s private backbone to the closest healthy region, cutting US RTT to <code>35 ms</code>.',
      ],
      callout: { kind: 'insight', text: 'Terminating TLS at a local PoP cuts three slow transatlantic handshake trips down to one fast local handshake.' },
      changes: [
        '+ Google Edge (1 Anycast IP), US Backends & Global External ALB edge termination',
        '− Regional LB & Regional load balancer path removed',
        '~ Shopper RTT 115 → 35 ms · Healthy regions 1 → 2 · Edge layer → Anycast PoPs',
      ],
      metrics: { rtt: { v: 35, tone: 'good' }, cacheHit: 0, backends: { v: 2, tone: 'good' }, edge: 'Anycast PoPs' },
      scene: scene(
        {
          eu: euUsers(126),
          us: usUsers(250),
          edge: zone(368, 188, 294, 250, 'Google Edge (1 Anycast IP)', { tone: 'blue', sub: 'TLS at PoP' }),
          euPop: box(368, 134, 'EU Edge PoP', { icon: 'globe', tone: 'blue', sub: 'local TLS' }),
          usPop: box(368, 254, 'US Edge PoP', { icon: 'globe', tone: 'blue', sub: 'local TLS' }),
          euReg: euReg(134),
          usReg: usReg(254),
          globPanel: panel(400, 404, 'Global External ALB edge termination', [
            '+ 1 global Anycast IP serves both EU and US shoppers',
            '+ TLS terminates at nearest PoP -> Google private backbone',
          ], { w: 560 }),
        },
        {
          eIn: link('eu', 'euPop', { fromSide: 'r', toSide: 'l', label: '12 ms' }),
          uIn: link('us', 'usPop', { fromSide: 'r', toSide: 'l', label: '14 ms' }),
          eBack: link('euPop', 'euReg', { fromSide: 'r', toSide: 'l', tone: 'blue', label: 'backbone' }),
          uBack: link('usPop', 'usReg', { fromSide: 'r', toSide: 'l', tone: 'teal', label: 'backbone' }),
        },
        [
          { path: ['eIn', 'eBack'], kind: 'http', bounce: true, back: 'ack', rate: 0.9 },
          { path: ['uIn', 'uBack'], kind: 'http', bounce: true, back: 'ack', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'URL maps',
      chapter: 'technique',
      title: 'URL maps route paths to serverless and instance NEGs',
      body: [
        'Inside the load balancer, a <span class="term">URL map</span> inspects hostnames and paths to split traffic across backend services.',
        'A <span class="term">Network Endpoint Group</span> (NEG) defines backend targets for those rules. Route <code>/api/*</code> to a Cloud Run serverless NEG, <code>/*</code> to a Storefront instance NEG, and <code>/assets/*</code> to Cloud Storage.',
      ],
      callout: { kind: 'tip', text: 'One global Anycast IP can unify Cloud Run services, Compute Engine VMs and Cloud Storage buckets behind clean URL routes.' },
      changes: [
        '+ Shoppers, URL Map, Storefront NEG, Checkout NEG, Media Bucket & Path-based routing with NEGs',
        '− EU shoppers, US shoppers, Google Edge (1 Anycast IP), EU Edge PoP, US Edge PoP, EU Backends, US Backends & Global External ALB edge termination',
        '~ Edge layer → URL map + NEGs',
      ],
      metrics: { rtt: 35, cacheHit: 0, backends: 2, edge: 'URL map + NEGs' },
      scene: scene(
        {
          users: box(82, 186, 'Shoppers', { icon: 'users', tone: 'slate', sub: 'nimbus.shop' }),
          urlMap: box(334, 186, 'URL Map', { icon: 'split', tone: 'blue', sub: 'host + path rules' }),
          storeNeg: box(656, 94, 'Storefront NEG', { icon: 'cart', tone: 'orange', sub: 'instance NEG (/*)' }),
          chkNeg: box(656, 188, 'Checkout NEG', { icon: 'service', tone: 'blue', sub: 'serverless NEG (/api/*)' }),
          gcsBk: box(656, 282, 'Media Bucket', { icon: 'disk', tone: 'teal', sub: 'GCS (/assets/*)' }),
          urlPanel: panel(400, 404, 'Path-based routing with NEGs', [
            '> /*        -> Storefront instance NEG (VMs / GKE)',
            '> /api/*    -> Checkout serverless NEG (Cloud Run)',
            '> /assets/* -> Cloud Storage backend bucket',
          ], { w: 540 }),
        },
        {
          uIn: link('users', 'urlMap', { fromSide: 'r', toSide: 'l', label: 'HTTPS' }),
          rWeb: link('urlMap', 'storeNeg', { fromSide: 'r', toSide: 'l', tone: 'orange', label: '/*' }),
          rApi: link('urlMap', 'chkNeg', { fromSide: 'r', toSide: 'l', tone: 'blue', label: '/api/*' }),
          rImg: link('urlMap', 'gcsBk', { fromSide: 'r', toSide: 'l', tone: 'teal', label: '/assets/*' }),
        },
        [
          { path: ['uIn', 'rWeb'], kind: 'http', rate: 0.7 },
          { path: ['uIn', 'rApi'], kind: 'http', bounce: true, back: 'ack', rate: 0.8 },
          { path: ['uIn', 'rImg'], kind: 'http', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'EU outage',
      chapter: 'problem',
      title: 'A regional outage stalls shoppers unless probes detect it',
      body: [
        'Now suppose <code>europe-west1</code> suffers a backend crash while Google’s edge probers are blocked or unconfigured.',
        'Without active probing reporting the failure back to edge PoPs, EU requests still route into the dead Belgian backend pool and fail with <code>502</code> errors.',
      ],
      callout: { kind: 'warn', text: 'Remember from firewalls: VPC rules must allow probe ranges 130.211.0.0/22 and 35.191.0.0/16 to reach backend ports.' },
      changes: [
        '+ EU shoppers, US shoppers, Global Edge, EU Backends, US Backends & Outage without active health-check failover',
        '− Shoppers, URL Map, Storefront NEG, Checkout NEG, Media Bucket & Path-based routing with NEGs',
        '~ Shopper RTT 35 → none · Healthy regions 2 → 1 · Edge layer → outage (502)',
      ],
      metrics: { rtt: null, cacheHit: 0, backends: { v: 1, tone: 'bad' }, edge: { v: 'outage (502)', tone: 'bad' } },
      scene: scene(
        {
          eu: euUsers(126),
          us: usUsers(250),
          edge: box(368, 188, 'Global Edge', { icon: 'globe', tone: 'blue', sub: 'Anycast PoPs' }),
          euReg: euReg(126, { state: 'down', sub: 'crashed · 502', tags: [tag('blackholed', 'red')] }),
          usReg: usReg(250, { tags: [tag('healthy', 'green')] }),
          outPanel: panel(400, 404, 'Outage without active health-check failover', [
            '! europe-west1 backend pool crashed',
            '! without healthy probing, edge keeps hitting EU (502)',
          ], { w: 545 }),
        },
        {
          eIn: link('eu', 'edge', { fromSide: 'r', toSide: 'l', label: 'HTTPS' }),
          uIn: link('us', 'edge', { fromSide: 'r', toSide: 'l', label: 'HTTPS' }),
          eFail: link('edge', 'euReg', { fromSide: 'r', toSide: 'l', style: 'fail', label: '502 drop' }),
          uOk: link('edge', 'usReg', { fromSide: 'r', toSide: 'l', tone: 'teal', label: 'ok' }),
        },
        [
          { path: ['eIn', 'eFail'], kind: 'fail', rate: 1.0 },
          { path: ['uIn', 'uOk'], kind: 'http', bounce: true, back: 'ack', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Failover',
      chapter: 'solution',
      title: 'Health checks drive automatic cross-region failover',
      body: [
        'Enable active <b>health checks</b>, continuous HTTP/TCP probes sent from <code>130.211.0.0/22</code> and <code>35.191.0.0/16</code>.',
        'When EU fails its probe threshold, the Global External ALB drains EU PoPs cleanly. It shifts European traffic over Google’s backbone to healthy <code>us-central1</code> with zero DNS delay.',
      ],
      callout: { kind: 'insight', text: 'Global failover happens at Google’s edge proxies in seconds rather than waiting on stale client DNS caches.' },
      changes: [
        '+ Automatic cross-region health-check failover replaces outage panel',
        '− Outage without active health-check failover removed',
        '~ EU shoppers steered over backbone to US Backends',
        '~ Shopper RTT none → 95 ms · Edge layer → auto failover',
      ],
      metrics: { rtt: { v: 95, tone: 'warn' }, cacheHit: 0, backends: 1, edge: { v: 'auto failover', tone: 'good' } },
      scene: scene(
        {
          eu: euUsers(126),
          us: usUsers(250),
          edge: box(368, 188, 'Global Edge', { icon: 'globe', tone: 'blue', sub: '130.211/22 + 35.191/16' }),
          euReg: euReg(126, { state: 'down', sub: 'drained by probes' }),
          usReg: usReg(250, { tags: [tag('absorbs EU + US', 'green')] }),
          hcPanel: panel(400, 404, 'Automatic cross-region health-check failover', [
            '+ probers (130.211.0.0/22, 35.191.0.0/16) detect EU down',
            '+ edge steers EU requests over backbone -> us-central1',
            '# zero DNS propagation wait; shoppers stay online',
          ], { w: 565 }),
        },
        {
          eIn: link('eu', 'edge', { fromSide: 'r', toSide: 'l', label: 'HTTPS' }),
          uIn: link('us', 'edge', { fromSide: 'r', toSide: 'l', label: 'HTTPS' }),
          hcProbe: link('edge', 'euReg', { fromSide: 'r', toSide: 'l', style: 'dashed', tone: 'amber', label: 'probe fail' }),
          failover: link('edge', 'usReg', { fromSide: 'r', toSide: 'l', tone: 'green', label: 'EU + US' }),
        },
        [
          { path: ['hcProbe'], kind: 'beat', rate: 0.7 },
          { path: ['eIn', 'failover'], kind: 'http', bounce: true, back: 'ack', rate: 0.9 },
          { path: ['uIn', 'failover'], kind: 'http', bounce: true, back: 'ack', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Cloud CDN',
      chapter: 'solution',
      title: 'Cloud CDN caches static assets right at Google edge PoPs',
      body: [
        'Belgium recovers, and a product launch triples asset traffic. Without edge caching, every photo and script traverses back to regional origins, burning compute and egress.',
        'Enable <span class="term">Cloud CDN</span>, Google Cloud’s distributed edge cache integrated directly into the Global External ALB. Static hits return in ~12 ms at the PoP (<code>78%</code> overall cache hit rate).',
      ],
      callout: { kind: 'tip', text: 'Caching product images and static bundles at PoPs cuts both origin backend load and regional internet egress charges.' },
      changes: [
        '+ Edge PoPs + Cloud CDN & Cloud CDN offload behavior panel added',
        '− Automatic cross-region health-check failover removed',
        '~ EU Backends recovered · Global Edge upgraded to Cloud CDN Cache',
        '~ Shopper RTT 95 → 18 ms · Cache hit 0 → 78% · Healthy regions 1 → 2 · Edge layer → Global ALB + CDN',
      ],
      metrics: { rtt: { v: 18, tone: 'good' }, cacheHit: { v: 78, tone: 'good' }, backends: { v: 2, tone: 'good' }, edge: 'Global ALB + CDN' },
      scene: scene(
        {
          eu: euUsers(126),
          us: usUsers(250),
          cdnZone: zone(368, 188, 280, 240, 'Edge PoPs + Cloud CDN', { tone: 'blue', sub: '78% cache hit' }),
          edge: box(368, 188, 'Cloud CDN Cache', { icon: 'globe', tone: 'blue', sub: 'static assets @ PoP', tags: [tag('~12 ms hits', 'green')] }),
          euReg: euReg(126, { sub: 'dynamic / miss only' }),
          usReg: usReg(250, { sub: 'dynamic / miss only' }),
          cdnPanel: panel(400, 404, 'Cloud CDN offload behavior', [
            '+ /assets/* & cacheable GETs served directly from PoP',
            '> /api/* checkout calls bypass cache to closest backend',
          ], { w: 550 }),
        },
        {
          eIn: link('eu', 'edge', { fromSide: 'r', toSide: 'l', label: 'GET asset' }),
          uIn: link('us', 'edge', { fromSide: 'r', toSide: 'l', label: 'GET /api' }),
          eMiss: link('edge', 'euReg', { fromSide: 'r', toSide: 'l', style: 'dashed', label: '22% miss' }),
          uDyn: link('edge', 'usReg', { fromSide: 'r', toSide: 'l', tone: 'teal', label: 'API call' }),
        },
        [
          { path: ['eIn'], kind: 'http', bounce: true, back: 'ack', rate: 1.1 },
          { path: ['uIn', 'uDyn'], kind: 'http', bounce: true, back: 'ack', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Bot flood',
      chapter: 'problem',
      title: 'Layer 7 bot floods hit origins unless filtered at the edge',
      body: [
        'A botnet floods <code>/api/checkout</code> with credential-stuffing POST requests. Because dynamic checkout calls must bypass the cache, Cloud CDN passes the flood straight through.',
        'Origin backends saturate and shopper latency jumps to <code>140 ms</code> while cache efficiency collapses.',
      ],
      callout: { kind: 'warn', text: 'Caching alone cannot shield dynamic POST or login APIs from Layer 7 bot floods and OWASP payloads.' },
      changes: [
        '+ Botnet Flood & Why dynamic floods pass CDN straight to backends added',
        '− US shoppers & Cloud CDN offload behavior removed',
        '~ EU Backends & US Backends overloaded',
        '~ Shopper RTT 18 → 140 ms · Cache hit 78 → 22% · Edge layer → L7 flood!',
      ],
      metrics: { rtt: { v: 140, tone: 'bad' }, cacheHit: { v: 22, tone: 'warn' }, backends: 2, edge: { v: 'L7 flood!', tone: 'bad' } },
      scene: scene(
        {
          eu: euUsers(118),
          bots: box(90, 248, 'Botnet Flood', { icon: 'alert', tone: 'red', sub: '10k POST /api' }),
          cdnZone: zone(368, 184, 280, 236, 'Edge PoPs + Cloud CDN', { tone: 'red', sub: 'no WAF filter' }),
          edge: box(368, 184, 'Cloud CDN Cache', { icon: 'globe', tone: 'red', sub: 'passes /api/* flood' }),
          euReg: euReg(118, { state: 'hot', tags: [tag('CPU 100%', 'red')] }),
          usReg: usReg(248, { state: 'hot', tags: [tag('saturated', 'red')] }),
          botPanel: panel(400, 404, 'Why dynamic floods pass CDN straight to backends', [
            '! POST /api/* & randomized query strings bypass cache',
            '! origin Cloud Run / VMs burn CPU & DB pools on bots',
          ], { w: 545 }),
        },
        {
          eIn: link('eu', 'edge', { fromSide: 'r', toSide: 'l', label: 'shoppers' }),
          bIn: link('bots', 'edge', { fromSide: 'r', toSide: 'l', tone: 'red', label: 'L7 flood' }),
          toEu: link('edge', 'euReg', { fromSide: 'r', toSide: 'l', tone: 'red', label: 'flooded' }),
          toUs: link('edge', 'usReg', { fromSide: 'r', toSide: 'l', tone: 'red', label: 'flooded' }),
        },
        [
          { path: ['bIn', 'toEu'], kind: 'denied', rate: 1.3 },
          { path: ['bIn', 'toUs'], kind: 'denied', rate: 1.2 },
          { path: ['eIn', 'toEu'], kind: 'http', rate: 0.5 },
        ],
      ),
    },
    {
      short: 'Cloud Armor',
      chapter: 'solution',
      title: 'Cloud Armor filters floods and OWASP attacks at the edge',
      body: [
        'Attach <span class="term">Cloud Armor</span>, Google Cloud’s edge Web Application Firewall and DDoS defense, directly to the Global External ALB backend service.',
        'Rate-limiting rules and preconfigured OWASP signatures drop abusive floods at Google’s edge PoPs before packets ever enter Nimbus Shop’s VPC backends.',
      ],
      callout: { kind: 'insight', text: 'Stopping floods at Google edge PoPs saves both origin CPU and cloud egress bills.' },
      changes: [
        '+ Google Edge PoPs, Cloud Armor WAF & Edge defense before VPC entry added',
        '− Edge PoPs + Cloud CDN, Cloud CDN Cache & Why dynamic floods pass CDN straight to backends removed',
        '~ Shopper RTT 140 → 18 ms · Cache hit 22 → 78% · Edge layer → Armor + CDN',
      ],
      metrics: { rtt: { v: 18, tone: 'good' }, cacheHit: { v: 78, tone: 'good' }, backends: 2, edge: { v: 'Armor + CDN', tone: 'good' } },
      scene: scene(
        {
          eu: euUsers(118),
          bots: box(90, 248, 'Botnet Flood', { icon: 'alert', tone: 'red', sub: '10k POST /api' }),
          edgeZ: zone(370, 184, 266, 240, 'Google Edge PoPs', { tone: 'amber', sub: 'WAF + CDN active' }),
          armor: box(370, 130, 'Cloud Armor WAF', { icon: 'shield', tone: 'amber', sub: 'rate limit + OWASP' }),
          cdn: box(370, 244, 'Cloud CDN Cache', { icon: 'globe', tone: 'blue', sub: '78% cache offload' }),
          euReg: euReg(118, { tags: [tag('clean traffic', 'green')] }),
          usReg: usReg(248, { tags: [tag('protected', 'green')] }),
          armPanel: panel(400, 404, 'Edge defense before VPC entry', [
            '+ Cloud Armor drops DDoS, bots & SQLi/XSS at PoP',
            '+ only legitimate requests cross backbone to backends',
          ], { w: 540 }),
        },
        {
          eIn: link('eu', 'armor', { fromSide: 'r', toSide: 'l', label: 'HTTPS' }),
          bBlk: link('bots', 'armor', { fromSide: 'r', toSide: 'l', style: 'fail', label: '429 / 403' }),
          aToC: link('armor', 'cdn', { fromSide: 'b', toSide: 't', label: 'clean' }),
          toEu: link('armor', 'euReg', { fromSide: 'r', toSide: 'l', tone: 'green', label: 'API ok' }),
          toUs: link('cdn', 'usReg', { fromSide: 'r', toSide: 'l', tone: 'teal', label: 'miss' }),
        },
        [
          { path: ['bBlk'], kind: 'fail', rate: 1.1 },
          { path: ['eIn', 'toEu'], kind: 'http', bounce: true, back: 'ack', rate: 0.9 },
          { path: ['eIn', 'aToC', 'toUs'], kind: 'ack', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'Trade-off',
      chapter: 'tradeoff',
      title: 'Regional External ALB trades global reach for strict regional isolation',
      body: [
        'Global routing is not always right. A <span class="term">Regional External ALB</span> keeps all Envoy proxies, TLS termination, and data paths strictly inside one GCP region.',
        'If regulated EU payments forbid edge TLS termination outside regional jurisdiction or require isolated regional failure domains, choose Regional External ALB with regional IPs.',
      ],
      callout: { kind: 'warn', text: 'Global External ALB terminates TLS at worldwide PoPs; pick Regional External ALB when compliance restricts proxy location.' },
      changes: [
        '+ Global External ALB, Regional External ALB, Regulated EU Pool & Choosing Global vs Regional External ALB',
        '− EU shoppers, Botnet Flood, Google Edge PoPs, Cloud Armor WAF, Cloud CDN Cache, US Backends & Edge defense before VPC entry',
        '~ Shopper RTT 18 → 25 ms · Cache hit 78 → 0% · Healthy regions 2 → 1 · Edge layer → regional vs global',
      ],
      metrics: { rtt: 25, cacheHit: 0, backends: 1, edge: 'regional vs global' },
      scene: scene(
        {
          globBox: box(160, 128, 'Global External ALB', { icon: 'globe', tone: 'blue', sub: '1 Anycast IP · PoPs + CDN' }),
          regBox: box(160, 248, 'Regional External ALB', { icon: 'split', tone: 'teal', sub: '1 regional IP · strict boundary' }),
          euReg: euReg(128, { x: 636, sub: 'multi-region failover' }),
          strictReg: box(636, 248, 'Regulated EU Pool', { icon: 'lock', tone: 'amber', sub: 'TLS stays in europe-west1', tags: [tag('data residency', 'green')] }),
          cmpPanel: panel(400, 404, 'Choosing Global vs Regional External ALB', [
            '+ Global   : lowest worldwide RTT, Anycast failover, Cloud CDN',
            '> Regional : strict regional TLS/proxy residency & blast isolation',
            '# both support URL maps, NEGs and Cloud Armor policies',
          ], { w: 580 }),
        },
        {
          gLink: link('globBox', 'euReg', { fromSide: 'r', toSide: 'l', tone: 'blue', label: 'global edge' }),
          rLink: link('regBox', 'strictReg', { fromSide: 'r', toSide: 'l', tone: 'amber', label: '1 region only' }),
        },
        [
          { path: ['gLink'], kind: 'http', bounce: true, back: 'ack', rate: 0.7 },
          { path: ['rLink'], kind: 'ack', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap',
      body: [
        `<ul class="takeaways">
          <li>A <b>Global External ALB</b> uses one Anycast IP to terminate TLS at Google edge PoPs and traverse Google fiber.</li>
          <li><b>URL maps</b> steer requests to backend services backed by instance <b>NEGs</b>, serverless <b>NEGs</b>, or GCS buckets.</li>
          <li><b>Health checks</b> (<code>130.211.0.0/22</code>, <code>35.191.0.0/16</code>) trigger automatic cross-region failover in seconds.</li>
          <li><b>Cloud CDN</b> caches static content at PoPs, while <b>Cloud Armor</b> drops Layer 7 floods and OWASP threats at the edge.</li>
          <li>Choose a <b>Regional External ALB</b> when compliance or isolation requires keeping proxies inside one region.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Shared VPC, Peering & Private Service Connect</b>. Connecting teams, managed databases, and on-prem networks.' },
      metrics: { rtt: 25, cacheHit: 0, backends: 1, edge: 'regional vs global' },
      scene: scene(
        {
          globBox: box(160, 128, 'Global External ALB', { icon: 'globe', tone: 'blue', sub: '1 Anycast IP · PoPs + CDN' }),
          regBox: box(160, 248, 'Regional External ALB', { icon: 'split', tone: 'teal', sub: '1 regional IP · strict boundary' }),
          euReg: euReg(128, { x: 636, sub: 'multi-region failover' }),
          strictReg: box(636, 248, 'Regulated EU Pool', { icon: 'lock', tone: 'amber', sub: 'TLS stays in europe-west1', tags: [tag('data residency', 'green')] }),
          cmpPanel: panel(400, 404, 'Choosing Global vs Regional External ALB', [
            '+ Global   : lowest worldwide RTT, Anycast failover, Cloud CDN',
            '> Regional : strict regional TLS/proxy residency & blast isolation',
            '# both support URL maps, NEGs and Cloud Armor policies',
          ], { w: 580 }),
        },
        {
          gLink: link('globBox', 'euReg', { fromSide: 'r', toSide: 'l', tone: 'blue', label: 'global edge' }),
          rLink: link('regBox', 'strictReg', { fromSide: 'r', toSide: 'l', tone: 'amber', label: '1 region only' }),
        },
        [
          { path: ['gLink'], kind: 'http', bounce: true, back: 'ack', rate: 0.7 },
          { path: ['rLink'], kind: 'ack', rate: 0.7 },
        ],
      ),
    },
  ],
};
