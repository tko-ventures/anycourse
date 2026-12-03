import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

const euUsers = (y = 126, o = {}) => box(90, y, 'EU shoppers', { icon: 'users', tone: 'slate', ...o });
const usUsers = (y = 250, o = {}) => box(90, y, 'US shoppers', { icon: 'users', tone: 'slate', ...o });
const euReg = (y = 126, o = {}) => box(678, y, 'EU Backends', { icon: 'service', tone: 'blue', sub: 'europe-west1', ...o });
const usReg = (y = 250, o = {}) => box(678, y, 'US Backends', { icon: 'service', tone: 'teal', sub: 'us-central1', ...o });

export default {
  id: 'load-balancing',
  title: 'Global Load Balancing & Cloud CDN',
  summary: 'One Anycast IP: TLS at edge PoPs, URL maps, health-check failover, Cloud CDN caching and Cloud Armor.',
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
    ['fail', 'failed / dropped'],
  ],
  goals: [
    { text: 'How a Global External ALB terminates TLS at edge PoPs on one IP', step: 2 },
    { text: 'How a URL map routes paths to backend services and their NEGs', step: 3 },
    { text: 'How health checks trigger automatic cross-region failover', step: 5 },
    { text: 'How Cloud CDN answers cacheable requests at the edge', step: 6 },
    { text: 'How Cloud Armor drops floods before they reach backends', step: 8 },
    { text: 'When to choose a Regional External ALB over global routing', step: 9 },
  ],
  quiz: [
    {
      q: 'Nimbus Shop moves from a regional load balancer in Belgium to a Global External ALB. Why do US shoppers’ connections open faster?',
      options: [
        'DNS now gives each US browser the address of a proxy in a US region',
        'TCP and TLS handshakes now end at a nearby US PoP, not in Belgium',
        'The Belgian proxy now skips the TLS handshake for returning browsers',
      ],
      answer: 1,
      why: 'The IP is the same everywhere (Anycast); the network delivers each shopper to the nearest PoP, where TLS terminates. DNS plays no part: there is one address, not one per region.',
    },
    {
      q: 'One load balancer must send <code>/api/*</code> to Checkout on Cloud Run and <code>/*</code> to Storefront VMs. What wires this up?',
      options: [
        'Two load balancers, one per path, published under one DNS name',
        'A Cloud CDN cache rule that forwards each path to its own origin',
        'A URL map that sends each path to a backend service with its own NEG',
      ],
      answer: 2,
      why: 'The URL map matches host and path and picks a backend service: a serverless NEG for Cloud Run, a zonal NEG for the VMs. DNS cannot route by path, and Cloud CDN only caches what a backend returns.',
    },
    {
      q: 'Every <code>europe-west1</code> backend crashes at peak. What brings EU shoppers back within seconds?',
      options: [
        'Health checks mark EU unhealthy, so EU PoPs forward to us-central1',
        'DNS drops the EU address, so browsers re-resolve to a US address',
        'Cloud CDN answers checkout calls from cache until Belgium recovers',
      ],
      answer: 0,
      why: 'After two failed probes the load balancer stops using the EU backends, and the same PoPs forward over the backbone to the US. The Anycast IP never changes, so nothing waits on DNS. Checkout POSTs are never cached.',
    },
    {
      q: 'Cloud CDN was serving 78% of requests from cache. A botnet then POSTs to <code>/api/checkout</code>. Why does the cache not absorb that flood?',
      options: [
        'The cache is keyed by client IP, and the bots use thousands of IPs',
        'The cache is full of product images and has no room for more',
        'Only GET responses are cached, so each POST goes to a backend',
      ],
      answer: 2,
      why: 'Cloud CDN caches responses to GET requests only. A POST always travels to a backend, which is why the flood needs a Cloud Armor rate-limit rule, not a bigger cache.',
    },
    {
      q: 'A regulator requires Nimbus Shop’s EU card traffic to be decrypted only inside <code>europe-west1</code>. Which change meets that?',
      options: [
        'Keep the global ALB and add a Cloud Armor rule denying non-EU clients',
        'Move that traffic to a Regional External ALB in europe-west1',
        'Keep the global ALB and remove the backends in us-central1',
      ],
      answer: 1,
      why: 'A global ALB terminates TLS at whichever PoP is nearest the shopper, wherever the backends are and whoever is allowed in. Only the regional load balancer keeps its proxies, and so TLS termination, inside one region.',
    },
  ],
  steps: [
    {
      short: 'Regional LB',
      chapter: 'setup',
      title: 'A regional load balancer is a long way from US shoppers',
      body: [
        'Nimbus Shop starts with a regional load balancer in <code>europe-west1</code>. It works at <span class="term">Layer 7</span>: it reads HTTP requests, not just IP addresses and ports. EU shoppers see a <code>25 ms</code> round-trip time (RTT) in this example.',
        'US shoppers must connect to that proxy in Belgium. On the default Premium Tier, each TCP and TLS round trip crosses the Atlantic on Google’s backbone. Their RTT in this example: <code>95 ms</code>.',
      ],
      callout: { kind: 'tip', text: 'A single-region proxy is simple, but distant shoppers pay a long round trip for every handshake step.' },
      metrics: { rtt: 95, cacheHit: 0, backends: 1, edge: 'regional proxy' },
      scene: scene(
        {
          eu: euUsers(126),
          us: usUsers(250, { tags: [tag('95 ms to Belgium', 'amber')] }),
          regLb: box(382, 184, 'Regional LB', { icon: 'split', tone: 'blue', sub: 'europe-west1 IP only' }),
          euReg: euReg(184, { tags: [tag('single region', 'amber')] }),
          info: panel(400, 404, 'Regional load balancer path', [
            '+ EU shoppers -> Belgium proxy (25 ms)',
            '! US shoppers -> across the Atlantic -> Belgium (95 ms)',
          ], { w: 560 }),
        },
        {
          eIn: link('eu', 'regLb', { fromSide: 'r', toSide: 'l', label: '25 ms' }),
          uIn: link('us', 'regLb', { fromSide: 'r', toSide: 'l', tone: 'amber', label: '95 ms' }),
          toEu: link('regLb', 'euReg', { fromSide: 'r', toSide: 'l', label: 'regional proxy' }),
        },
        [
          { path: ['eIn', 'toEu'], kind: 'http', bounce: true, back: 'ack', rate: 0.7 },
          { path: ['uIn', 'toEu'], kind: 'http', speed: 95, rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Global ALB',
      chapter: 'solution',
      title: 'A Global External ALB terminates TLS at the nearest Google PoP',
      body: [
        'Nimbus Shop adds backends in <code>us-central1</code>. A <span class="term">Global External ALB</span> (global external Application Load Balancer) now fronts both regions: a Layer 7 proxy on one Anycast IP.',
        'TLS now terminates (is decrypted) at a <span class="term">Point of Presence</span> (PoP) near each shopper: a site where Google’s network meets the internet. Requests ride Google’s backbone to the closest healthy region. US RTT in this example drops to <code>35 ms</code>.',
      ],
      callout: { kind: 'insight', text: 'A new HTTPS connection costs two or three round trips (TCP, then TLS) before any request. To a nearby PoP, each is short.' },
      changes: [
        '+ Google Edge (1 Anycast IP), EU Edge PoP, US Edge PoP, US Backends & Global External ALB edge termination',
        '− Regional LB & Regional load balancer path removed',
        '~ Shopper RTT 95 → 35 ms · Healthy regions 1 → 2 · Edge layer → Anycast PoPs',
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
            '# US: 14 ms to the PoP + backbone + backend = 35 ms',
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
      title: 'A URL map routes each path to its own backend',
      body: [
        'Inside the load balancer, a <span class="term">URL map</span> matches each request’s hostname and path to a backend service. A <span class="term">backend service</span> is a named group of backends plus their settings.',
        'A <span class="term">Network Endpoint Group</span> (NEG) lists the endpoints of a backend service. A serverless NEG points at a Cloud Run service; a zonal NEG lists VM addresses and ports. Static files need no NEG: <code>/assets/*</code> goes to a backend bucket in Cloud Storage.',
      ],
      callout: { kind: 'tip', text: 'One Anycast IP can front Cloud Run services, Compute Engine VMs and Cloud Storage buckets behind clean URL routes.' },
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
          storeNeg: box(656, 94, 'Storefront NEG', { icon: 'cart', tone: 'orange', sub: 'zonal NEG (/*)' }),
          chkNeg: box(656, 188, 'Checkout NEG', { icon: 'service', tone: 'blue', sub: 'serverless NEG (/api/*)' }),
          gcsBk: box(656, 282, 'Media Bucket', { icon: 'disk', tone: 'teal', sub: 'backend bucket (/assets/*)' }),
          urlPanel: panel(400, 404, 'Path-based routing with NEGs', [
            '> /*        -> Storefront zonal NEG (VM IP:port)',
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
      title: 'A regional outage fails EU requests until it is detected',
      body: [
        'Every backend in <code>europe-west1</code> crashes. For the first seconds the load balancer does not know.',
        'EU PoPs keep sending EU requests to the dead Belgian pool. Those requests fail with <code>503</code>, the status this load balancer returns when a backend drops the connection. US shoppers, served from <code>us-central1</code>, notice nothing.',
      ],
      callout: { kind: 'warn', text: 'Half the shop is down while the other half works: nothing has yet told the edge to stop using europe-west1.' },
      changes: [
        '+ EU shoppers, US shoppers, Global Edge, EU Backends, US Backends & Outage before health checks react',
        '− Shoppers, URL Map, Storefront NEG, Checkout NEG, Media Bucket & Path-based routing with NEGs',
        '~ Shopper RTT 35 → none · Healthy regions 2 → 1 · Edge layer → outage (503)',
      ],
      metrics: { rtt: null, cacheHit: 0, backends: { v: 1, tone: 'bad' }, edge: { v: 'outage (503)', tone: 'bad' } },
      scene: scene(
        {
          eu: euUsers(126),
          us: usUsers(250),
          edge: box(368, 188, 'Global Edge', { icon: 'globe', tone: 'blue', sub: 'Anycast PoPs' }),
          euReg: euReg(126, { state: 'down', sub: 'crashed · 503', tags: [tag('not detected yet', 'red')] }),
          usReg: usReg(250, { tags: [tag('healthy', 'green')] }),
          outPanel: panel(400, 404, 'Outage before health checks react', [
            '! europe-west1 backend pool crashed',
            '! not detected yet: edge still sends EU there (503)',
          ], { w: 545 }),
        },
        {
          eIn: link('eu', 'edge', { fromSide: 'r', toSide: 'l', label: 'HTTPS' }),
          uIn: link('us', 'edge', { fromSide: 'r', toSide: 'l', label: 'HTTPS' }),
          eFail: link('edge', 'euReg', { fromSide: 'r', toSide: 'l', style: 'fail', label: '503' }),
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
        'The backend service’s <span class="term">health check</span>, a probe of each VM backend, notices the crash. By default it runs every 5 seconds, and two failed probes in a row mark that backend unhealthy.',
        'About 10 seconds after the crash, EU PoPs stop using the EU backends and forward over the backbone to <code>us-central1</code>. The Anycast IP never changes, so nothing waits on DNS. In this example, EU RTT rises to <code>95 ms</code>.',
      ],
      callout: { kind: 'warn', text: 'From the firewalls lesson: allow 35.191.0.0/16 so probes arrive, and 130.211.0.0/22 as well, because proxied requests use both ranges.' },
      changes: [
        '+ Automatic cross-region health-check failover',
        '− Outage before health checks react',
        '~ EU Backends marked unhealthy · EU shoppers steered over backbone to US Backends',
        '~ Shopper RTT none → 95 ms · Edge layer → auto failover',
      ],
      metrics: { rtt: { v: 95, tone: 'warn' }, cacheHit: 0, backends: 1, edge: { v: 'auto failover', tone: 'good' } },
      scene: scene(
        {
          eu: euUsers(126),
          us: usUsers(250),
          edge: box(368, 188, 'Global Edge', { icon: 'globe', tone: 'blue', sub: 'Anycast PoPs' }),
          euReg: euReg(126, { state: 'down', sub: 'marked unhealthy' }),
          usReg: usReg(250, { tags: [tag('absorbs EU + US', 'green')] }),
          hcPanel: panel(400, 404, 'Automatic cross-region health-check failover', [
            '+ 2 failed probes, 5 s apart, mark EU unhealthy',
            '+ edge steers EU requests over backbone -> us-central1',
            '# same Anycast IP: no DNS change, shoppers stay online',
            '# Cloud Run (serverless NEG) backends are not probed',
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
        'Belgium recovers, and a product launch triples asset traffic. Every photo and script is still fetched from a backend.',
        'Enable <span class="term">Cloud CDN</span>, the cache at the load balancer’s edge, per backend service or backend bucket. A hit is answered at the PoP in about 12 ms; a miss still takes 35 ms. At a <code>78%</code> hit rate in this example, the average RTT is about <code>17 ms</code>.',
      ],
      callout: { kind: 'tip', text: 'In its default mode, CACHE_ALL_STATIC, Cloud CDN caches static files such as images, CSS and JavaScript, not HTML or API responses.' },
      changes: [
        '+ Edge PoPs + Cloud CDN & Cloud CDN offload behavior panel added',
        '− Automatic cross-region health-check failover removed',
        '~ EU Backends recovered · Global Edge upgraded to Cloud CDN Cache',
        '~ Shopper RTT 95 → 17 ms · Cache hit 0 → 78% · Healthy regions 1 → 2 · Edge layer → Global ALB + CDN',
      ],
      metrics: { rtt: { v: 17, tone: 'good' }, cacheHit: { v: 78, tone: 'good' }, backends: { v: 2, tone: 'good' }, edge: 'Global ALB + CDN' },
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
      title: 'A flood of POST requests goes straight through the cache',
      body: [
        'A botnet floods <code>/api/checkout</code> with 10,000 junk POST requests a second. Cloud CDN caches only responses to GET requests, so it passes every one of them to a backend.',
        'Backends saturate and shopper RTT jumps to <code>140 ms</code>. The share of requests answered from cache falls to <code>22%</code> in this example, because none of the flood can be cached.',
      ],
      callout: { kind: 'warn', text: 'A cache only helps with requests it can answer itself. Checkout, login and other dynamic calls always reach a backend.' },
      changes: [
        '+ Botnet Flood & Why dynamic floods pass CDN straight to backends added',
        '− US shoppers & Cloud CDN offload behavior removed',
        '~ EU Backends & US Backends overloaded',
        '~ Shopper RTT 17 → 140 ms · Cache hit 78 → 22% · Edge layer → L7 flood!',
      ],
      metrics: { rtt: { v: 140, tone: 'bad' }, cacheHit: { v: 22, tone: 'warn' }, backends: 2, edge: { v: 'L7 flood!', tone: 'bad' } },
      scene: scene(
        {
          eu: euUsers(118),
          bots: box(90, 248, 'Botnet Flood', { icon: 'alert', tone: 'red', sub: '10k POST/s' }),
          cdnZone: zone(368, 184, 280, 236, 'Edge PoPs + Cloud CDN', { tone: 'amber', sub: 'no filtering' }),
          edge: box(368, 184, 'Cloud CDN Cache', { icon: 'globe', tone: 'blue', sub: 'passes /api/* flood' }),
          euReg: euReg(118, { state: 'hot', tags: [tag('CPU 100%', 'red')] }),
          usReg: usReg(248, { state: 'hot', tags: [tag('saturated', 'red')] }),
          botPanel: panel(400, 404, 'Why dynamic floods pass CDN straight to backends', [
            '! POST /api/* is not cached',
            '! Checkout in both regions burns CPU',
          ], { w: 545 }),
        },
        {
          eIn: link('eu', 'edge', { fromSide: 'r', toSide: 'l', label: 'shoppers' }),
          bIn: link('bots', 'edge', { fromSide: 'r', toSide: 'l', tone: 'amber', label: 'L7 flood' }),
          toEu: link('edge', 'euReg', { fromSide: 'r', toSide: 'l', tone: 'amber', label: 'flooded' }),
          toUs: link('edge', 'usReg', { fromSide: 'r', toSide: 'l', tone: 'amber', label: 'flooded' }),
        },
        [
          { path: ['bIn', 'toEu'], kind: 'http', rate: 1.3 },
          { path: ['bIn', 'toUs'], kind: 'http', rate: 1.2 },
          { path: ['eIn', 'toEu'], kind: 'http', rate: 0.5 },
        ],
      ),
    },
    {
      short: 'Cloud Armor',
      chapter: 'solution',
      title: 'Cloud Armor drops the flood at the edge',
      body: [
        'Attach a security policy to the Checkout backend service. <span class="term">Cloud Armor</span> is Google Cloud’s web application firewall (WAF): rules at the edge that inspect HTTP requests before a backend sees them.',
        'A <code>throttle</code> rule caps the request rate per client IP and answers the excess with <code>429</code>. Preconfigured WAF rules reject attacks such as SQL injection with <code>403</code>.',
      ],
      callout: { kind: 'insight', text: 'Cache hits are answered before the policy runs: it checks only misses and dynamic calls. A dropped request costs no backend CPU.' },
      changes: [
        '+ Cloud Armor & Edge defense before backends',
        '− Why dynamic floods pass CDN straight to backends',
        '~ Botnet Flood blocked at Cloud Armor · EU Backends & US Backends recover',
        '~ Shopper RTT 140 → 17 ms · Cache hit 22 → 78% · Edge layer → CDN + Armor',
      ],
      metrics: { rtt: { v: 17, tone: 'good' }, cacheHit: { v: 78, tone: 'good' }, backends: 2, edge: { v: 'CDN + Armor', tone: 'good' } },
      scene: scene(
        {
          eu: euUsers(118),
          bots: box(90, 248, 'Botnet Flood', { icon: 'alert', tone: 'red', sub: '10k POST/s' }),
          cdnZone: zone(368, 184, 280, 236, 'Edge PoPs + Cloud CDN', { tone: 'amber', sub: 'Cloud Armor on' }),
          edge: box(368, 130, 'Cloud CDN Cache', { icon: 'globe', tone: 'blue', sub: '78% answered here' }),
          armor: box(368, 244, 'Cloud Armor', { icon: 'shield', tone: 'amber', sub: 'throttle + WAF rules' }),
          euReg: euReg(118, { tags: [tag('clean traffic', 'green')] }),
          usReg: usReg(248, { tags: [tag('protected', 'green')] }),
          armPanel: panel(400, 404, 'Edge defense before backends', [
            '+ cache hits are answered at the PoP',
            '+ misses and /api/* are checked before a backend',
            '+ flood over the rate limit gets 429, attacks 403',
          ], { w: 540 }),
        },
        {
          eIn: link('eu', 'edge', { fromSide: 'r', toSide: 'l', label: 'shoppers' }),
          bBlk: link('bots', 'armor', { fromSide: 'r', toSide: 'l', style: 'fail', label: '429 / 403' }),
          cToA: link('edge', 'armor', { fromSide: 'b', toSide: 't', label: 'miss + /api' }),
          toEu: link('armor', 'euReg', { fromSide: 'r', toSide: 'l', fromShift: -8, tone: 'green', label: 'clean' }),
          toUs: link('armor', 'usReg', { fromSide: 'r', toSide: 'l', fromShift: 8, tone: 'teal', label: 'clean' }),
        },
        [
          { path: ['bBlk'], kind: 'fail', rate: 1.1 },
          { path: ['eIn'], kind: 'http', bounce: true, back: 'ack', rate: 1.0 },
          { path: ['eIn', 'cToA', 'toEu'], kind: 'http', bounce: true, back: 'ack', rate: 0.6 },
          { path: ['eIn', 'cToA', 'toUs'], kind: 'http', bounce: true, back: 'ack', rate: 0.3 },
        ],
      ),
    },
    {
      short: 'Trade-off',
      chapter: 'tradeoff',
      title: 'A Regional External ALB trades reach for isolation',
      body: [
        'Global routing is not always right. A <span class="term">Regional External ALB</span> keeps its proxies, TLS termination and backends inside one region.',
        'Suppose a regulator requires EU card traffic to be decrypted only in <code>europe-west1</code>. A global ALB terminates TLS at whichever PoP is nearest the shopper. The regional one complies, at a price: no Anycast IP, no cross-region failover, no Cloud CDN.',
        'The numbers above describe that regional pool.',
      ],
      callout: { kind: 'warn', text: 'Global External ALB terminates TLS at worldwide PoPs; pick Regional External ALB when compliance restricts proxy location.' },
      changes: [
        '+ Global External ALB, Regional External ALB, Regulated EU Pool & Choosing Global vs Regional External ALB',
        '− EU shoppers, Botnet Flood, Edge PoPs + Cloud CDN, Cloud CDN Cache, Cloud Armor, US Backends & Edge defense before backends',
        '~ EU Backends → EU + US Backends (the global side)',
        '~ Shopper RTT 17 → 25 ms · Cache hit 78 → 0% · Healthy regions 2 → 1 · Edge layer → regional vs global',
      ],
      metrics: { rtt: 25, cacheHit: 0, backends: 1, edge: 'regional vs global' },
      scene: scene(
        {
          globBox: box(160, 128, 'Global External ALB', { icon: 'globe', tone: 'blue', sub: '1 Anycast IP · PoPs + CDN' }),
          regBox: box(160, 248, 'Regional External ALB', { icon: 'split', tone: 'teal', sub: '1 regional IP · strict boundary' }),
          euReg: euReg(128, { x: 636, label: 'EU + US Backends', sub: 'failover across regions' }),
          strictReg: box(636, 248, 'Regulated EU Pool', { icon: 'lock', tone: 'amber', sub: 'TLS stays in europe-west1', tags: [tag('TLS in-region', 'green')] }),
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
          { path: ['rLink'], kind: 'http', bounce: true, back: 'ack', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap',
      body: [
        `<ul class="takeaways">
          <li>A <b>Global External ALB</b> answers on one Anycast IP and terminates TLS at the PoP nearest each shopper, then uses Google’s backbone.</li>
          <li>A <b>URL map</b> sends each host and path to a backend service: a zonal <b>NEG</b> of VMs, a serverless <b>NEG</b>, or a backend bucket.</li>
          <li><b>Health checks</b> take a failed region out of rotation in seconds, with no DNS change. Allow <code>35.191.0.0/16</code> for probes and <code>130.211.0.0/22</code> so proxied requests get through.</li>
          <li><b>Cloud CDN</b> answers cacheable GET requests at the PoP; <b>Cloud Armor</b> rate-limits and filters what goes on to backends.</li>
          <li>Choose a <b>Regional External ALB</b> when compliance or isolation requires keeping proxies and TLS inside one region.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Shared VPC, Peering & Private Service Connect</b>. Connecting teams, managed databases, and on-prem networks.' },
      metrics: { rtt: 25, cacheHit: 0, backends: 1, edge: 'regional vs global' },
      scene: scene(
        {
          globBox: box(160, 128, 'Global External ALB', { icon: 'globe', tone: 'blue', sub: '1 Anycast IP · PoPs + CDN' }),
          regBox: box(160, 248, 'Regional External ALB', { icon: 'split', tone: 'teal', sub: '1 regional IP · strict boundary' }),
          euReg: euReg(128, { x: 636, label: 'EU + US Backends', sub: 'failover across regions' }),
          strictReg: box(636, 248, 'Regulated EU Pool', { icon: 'lock', tone: 'amber', sub: 'TLS stays in europe-west1', tags: [tag('TLS in-region', 'green')] }),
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
          { path: ['rLink'], kind: 'http', bounce: true, back: 'ack', rate: 0.7 },
        ],
      ),
    },
  ],
};
