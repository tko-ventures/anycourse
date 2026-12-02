import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// The cast: shoppers/callers on the left, Cloud Run Proxy/IAM in the middle, revisions/jobs on the right.
const shoppers = (y = 185, o = {}) => box(82, y, 'EU Shoppers', { icon: 'users', tone: 'slate', sub: 'HTTPS', ...o });
const proxy = (y = 185, o = {}) => box(316, y, 'Cloud Run Proxy', { icon: 'globe', tone: 'blue', sub: 'managed TLS', ...o });
const rev1 = (y = 195, o = {}) => box(610, y, 'Storefront rev-1', { icon: 'cart', tone: 'orange', ...o });

export default {
  id: 'cloud-run',
  title: 'Cloud Run & Serverless Containers',
  summary: 'Run stateless containers with request concurrency, scale-to-zero, canary revisions, and Cloud Run Jobs.',
  minutes: 10,
  level: 'beginner',
  metrics: [
    { key: 'inst', label: 'Instances' },
    { key: 'cold', label: 'Cold start', unit: 'ms', better: 'lower' },
    { key: 'conc', label: 'Concurrency' },
    { key: 'route', label: 'Traffic & auth' },
  ],
  legend: [
    ['http', 'HTTP request'],
    ['ack', 'response / ready'],
    ['token', 'IAM invoker token'],
    ['event', 'batch job run'],
    ['fail', 'timeout / blocked'],
    ['denied', 'waste / bottleneck'],
  ],
  goals: [
    { text: 'How Cloud Run runs stateless containers without managing VMs or clusters', step: 1 },
    { text: 'How request concurrency shares one container across 80 to 1000 requests', step: 3 },
    { text: 'Why scale-to-zero triggers cold starts and how min-instances avoids them', step: 5 },
    { text: 'How immutable revisions support canary splits and instant traffic rollbacks', step: 7 },
    { text: 'How Cloud Run Jobs run finite batch tasks and roles/run.invoker secures APIs', step: 9 },
  ],
  quiz: [
    {
      q: 'Overnight traffic drops to zero, and the first morning shopper hits an 850 ms boot delay. Which Cloud Run setting prevents that delay?',
      options: [
        'Lower the request timeout from 300 s down to 10 s on the proxy',
        'Set min-instances to 1 so at least one container stays warm in memory',
        'Grant roles/run.invoker to allUsers so IAM checks skip authentication',
      ],
      answer: 1,
      why: 'Setting min-instances above zero keeps warm containers resident to eliminate cold starts, trading a small idle fee for consistent morning latency.',
    },
    {
      q: 'A canary deploy sending 10% of traffic to <code>rev-2</code> begins throwing HTTP 500 errors. How do you restore production fastest on Cloud Run?',
      options: [
        'Delete the entire Cloud Run service and rebuild a fresh container image from Git',
        'SSH into the failing rev-2 container and patch the environment variables live',
        'Shift 100% of traffic back to the intact immutable rev-1 snapshot immediately',
      ],
      answer: 2,
      why: 'Cloud Run revisions are immutable snapshots of image and config. Routing 100% traffic back to rev-1 recovers production in seconds without rebuilding.',
    },
    {
      q: 'Storefront is an async I/O web app serving 80 simultaneous shoppers. Why does Cloud Run default concurrency to <code>80</code> instead of <code>1</code>?',
      options: [
        'One warm container handles up to 80 concurrent requests, cutting memory cost and boots',
        'Setting concurrency to 80 routes traffic directly to Compute Engine Spot VMs instead',
        'Cloud Run forbids containers from opening outbound connections when concurrency is 1',
      ],
      answer: 0,
      why: 'Multiplexing up to 80 concurrent requests (configurable up to 1000) inside one container avoids spinning up 80 separate instances and cold boots.',
    },
    {
      q: 'Nimbus Shop has an internal Checkout API and a 45-minute nightly invoice PDF batch script. Which Cloud Run pairing fits best?',
      options: [
        'Put the 45-minute PDF script on an unauthenticated Service with default 300 s timeout',
        'Deploy Checkout as a Service with roles/run.invoker and invoices as a Cloud Run Job',
        'Allow allUsers on Checkout and manually trigger curl against a sleeping web container',
      ],
      answer: 1,
      why: 'Cloud Run Services with roles/run.invoker enforce IAM on private HTTP APIs, while Cloud Run Jobs run finite batch tasks without HTTP timeout limits.',
    },
  ],
  steps: [
    {
      short: 'Container',
      chapter: 'setup',
      title: 'Deploy a stateless container onto Cloud Run',
      body: [
        'Nimbus Shop moves Storefront to <span class="term">Cloud Run</span> (<code>run.googleapis.com</code>), Google Cloud’s serverless platform for stateless containers.',
        'Push any OCI container listening on HTTP. Google manages servers, OS patches, TLS certificates, and regional scaling across zones.',
      ],
      callout: { kind: 'tip', text: 'Cloud Run runs standard containers, so the same image works locally, in CI, and on Kubernetes.' },
      metrics: { inst: 1, cold: 0, conc: '1 req/inst', route: '100% public' },
      scene: scene(
        {
          shoppers: shoppers(185),
          proxy: proxy(185),
          runZone: zone(610, 185, 310, 200, 'Cloud Run', { tone: 'blue', sub: 'run.googleapis.com' }),
          rev1: rev1(195, { sub: 'OCI container :8080' }),
          info: panel(400, 405, 'Serverless container runtime', [
            '+ artifact : standard OCI container on port 8080',
            '+ platform : managed HTTPS, TLS & multi-zone scale',
            '> zero VM OS patching or cluster upgrades',
          ], { w: 485 }),
        },
        {
          in1: link('shoppers', 'proxy', { label: 'HTTPS' }),
          in2: link('proxy', 'rev1', { label: 'port 8080' }),
        },
        [{ path: ['in1', 'in2'], kind: 'http', bounce: true, back: 'ack', rate: 0.9 }],
      ),
    },
    {
      short: '1-req cap',
      chapter: 'problem',
      title: 'One request per container wastes memory and spikes latency',
      body: [
        'Suppose Nimbus Shop restricts each container to 1 request at a time, mimicking old function-per-request behavior.',
        'When 80 shoppers load product pages together, Cloud Run must launch 80 separate containers at once, multiplying RAM bills and startup waits.',
      ],
      callout: { kind: 'warn', text: 'Limiting containers to 1 request each turns every traffic burst into dozens of redundant cold container boots.' },
      changes: [
        '+ Single-request overhead panel',
        '− Serverless container runtime panel removed',
        '~ Storefront rev-1 fans out to 80 containers',
        '~ Instances 1 → 80 · Cold start 0 → 650',
      ],
      metrics: { inst: 80, cold: { v: 650, tone: 'bad' }, conc: { v: '1 req/inst', tone: 'bad' }, route: '100% public' },
      scene: scene(
        {
          shoppers: shoppers(185),
          proxy: proxy(185),
          runZone: zone(610, 185, 310, 200, 'Cloud Run', { tone: 'red', sub: '80x container fan-out' }),
          rev1: rev1(195, { state: 'hot', load: 0.92, sub: '80 containers active', tags: [tag('1 req/container!', 'red')] }),
          capPanel: panel(400, 405, 'Single-request overhead', [
            '! 80 concurrent shoppers force 80 separate containers',
            '! wastes memory while waiting on downstream SQL/HTTP',
          ], { w: 505 }),
        },
        {
          in1: link('shoppers', 'proxy', { tone: 'red', label: 'burst 80' }),
          in2: link('proxy', 'rev1', { tone: 'red', label: '80 boots' }),
        },
        [{ path: ['in1', 'in2'], kind: 'denied', rate: 1.5 }],
      ),
    },
    {
      short: 'Concurrency',
      chapter: 'solution',
      title: 'Request concurrency shares one container across 80 requests',
      body: [
        'Restore Cloud Run’s default <span class="term">concurrency</span> of <code>80</code> (configurable up to <code>1000</code> concurrent requests per container instance).',
        'Because Storefront spends most of each request waiting on database or API I/O, one warm container multiplexes all 80 shoppers cleanly.',
      ],
      callout: { kind: 'insight', text: 'Raise concurrency for async I/O web apps, and lower it toward 1–10 only for heavy CPU-bound work.' },
      changes: [
        '+ Concurrency & timeout defaults panel',
        '− Single-request overhead panel removed',
        '~ Storefront rev-1 handles 80 concurrent requests',
        '~ Instances 80 → 1 · Cold start 650 → 0 · Concurrency 1 req/inst → 80 req/inst',
      ],
      metrics: { inst: 1, cold: 0, conc: { v: '80 req/inst', tone: 'good' }, route: '100% public' },
      scene: scene(
        {
          shoppers: shoppers(185),
          proxy: proxy(185),
          runZone: zone(610, 185, 310, 200, 'Cloud Run', { tone: 'blue', sub: 'multiplexed' }),
          rev1: rev1(195, { load: 0.35, sub: '80 concurrent reqs', tags: [tag('1 warm container', 'green')] }),
          concPanel: panel(400, 405, 'Concurrency & timeout defaults', [
            '+ concurrency : 80 default (up to 1000 per instance)',
            '+ timeout     : 300 s default (up to 3600 s max)',
          ], { w: 505 }),
        },
        {
          in1: link('shoppers', 'proxy', { label: '80 reqs' }),
          in2: link('proxy', 'rev1', { tone: 'green', label: 'multiplex' }),
        },
        [{ path: ['in1', 'in2'], kind: 'http', bounce: true, back: 'ack', rate: 1.1 }],
      ),
    },
    {
      short: 'Timeout',
      chapter: 'tradeoff',
      title: 'Request timeouts kill long work past 300 seconds',
      body: [
        'Storefront thrives at 80 concurrent requests, yet an engineer triggers a 45-minute catalog PDF export inside an HTTP handler.',
        'Cloud Run enforces a <code>300 s</code> default request timeout (configurable up to <code>3600 s</code> max) and aborts the connection mid-export.',
      ],
      callout: { kind: 'warn', text: 'HTTP request handlers are built for fast responses, not multi-hour background exports.' },
      changes: [
        '+ PDF Export HTTP & request timeout boundary panel',
        '− Concurrency & timeout defaults panel removed',
        '~ Instances 1 → 2 · Traffic & auth → 300 s timeout!',
      ],
      metrics: { inst: 2, cold: 0, conc: '80 req/inst', route: { v: '300 s timeout!', tone: 'bad' } },
      scene: scene(
        {
          shoppers: shoppers(196),
          proxy: proxy(196),
          runZone: zone(610, 196, 310, 276, 'Cloud Run', { tone: 'blue', sub: '300 s HTTP cap' }),
          rev1: rev1(130, { sub: 'fast web HTTP ok', load: 0.35 }),
          pdfReq: box(610, 260, 'PDF Export HTTP', { icon: 'file', tone: 'red', state: 'down', sub: 'aborted at 300 s' }),
          toPanel: panel(400, 420, 'Request timeout boundary', [
            '+ web pages   : finish in ~40 ms well under cap',
            '! 45-min task : killed at 300 s default (3600 s max)',
          ], { w: 505 }),
        },
        {
          in1: link('shoppers', 'proxy', { label: 'HTTPS' }),
          in2: link('proxy', 'rev1', { tone: 'green', label: '40 ms ok', mid: 0.4 }),
          inFail: link('proxy', 'pdfReq', { style: 'fail', label: '300 s cap', mid: 0.4 }),
        },
        [
          { path: ['in1', 'in2'], kind: 'http', bounce: true, back: 'ack', rate: 0.8 },
          { path: ['in1', 'inFail'], kind: 'fail', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Cold start',
      chapter: 'problem',
      title: 'Scale-to-zero saves idle spend but triggers cold starts',
      body: [
        'Overnight, Storefront traffic drops to zero. Because Cloud Run defaults to <code>min-instances = 0</code>, <span class="term">scale-to-zero</span> shuts every container down and stops billing.',
        'When the first morning shopper clicks, waiting to pull and boot a fresh container causes an 850 ms <span class="term">cold start</span>.',
      ],
      callout: { kind: 'insight', text: 'Scale-to-zero cuts dev and low-traffic bills to $0, yet heavy frameworks slow that first wake-up request.' },
      changes: [
        '+ Scale-to-zero cold start panel',
        '− PDF Export HTTP & request timeout boundary panel removed',
        '~ Storefront rev-1 scaled down to 0 idle instances',
        '~ Instances 2 → 0 · Cold start 0 → 850 · Traffic & auth → 0 to cold boot',
      ],
      metrics: { inst: 0, cold: { v: 850, tone: 'bad' }, conc: '80 req/inst', route: { v: '0 to cold boot', tone: 'warn' } },
      scene: scene(
        {
          shoppers: shoppers(185),
          proxy: proxy(185),
          runZone: zone(610, 185, 310, 200, 'Cloud Run', { tone: 'slate', sub: 'min-instances = 0' }),
          rev1: rev1(195, { state: 'dim', sub: 'scaled to 0 idle', tags: [tag('850 ms cold boot', 'red')] }),
          coldPanel: panel(400, 405, 'Scale-to-zero vs cold start latency', [
            '+ min-instances = 0 : $0 billed when overnight traffic is 0',
            '! first morning hit : waits 850 ms to start container',
          ], { w: 515 }),
        },
        {
          in1: link('shoppers', 'proxy', { label: '1st click' }),
          in2: link('proxy', 'rev1', { tone: 'red', label: 'boot 850 ms' }),
        },
        [{ path: ['in1', 'in2'], kind: 'http', rate: 0.6 }],
      ),
    },
    {
      short: 'Min warm',
      chapter: 'solution',
      title: 'Set min-instances to keep storefront containers warm',
      body: [
        'For latency-sensitive Storefront endpoints, set <code>min-instances = 1</code>.',
        'Cloud Run keeps one idle container resident in memory around the clock. Morning requests land with zero cold start, trading a modest idle fee.',
      ],
      callout: { kind: 'tip', text: 'Keep <code>min-instances = 0</code> in dev/staging and set <code>min-instances >= 1</code> only on customer-facing production services.' },
      changes: [
        '+ Warm instance trade-off panel',
        '− Scale-to-zero cold start panel removed',
        '~ Storefront rev-1 pinned warm with min-instances = 1',
        '~ Instances 0 → 1 · Cold start 850 → 0 · Traffic & auth → 100% warm',
      ],
      metrics: { inst: 1, cold: { v: 0, tone: 'good' }, conc: '80 req/inst', route: { v: '100% warm', tone: 'good' } },
      scene: scene(
        {
          shoppers: shoppers(185),
          proxy: proxy(185),
          runZone: zone(610, 185, 310, 200, 'Cloud Run', { tone: 'blue', sub: 'min-instances = 1' }),
          rev1: rev1(195, { load: 0.25, sub: 'always-warm container', tags: [tag('0 ms warm ready', 'green')] }),
          warmPanel: panel(400, 405, 'Warm instances eliminate cold boots', [
            '+ min-instances = 1 : container stays loaded in RAM',
            '> trade-off         : small idle fee replaces cold spikes',
          ], { w: 515 }),
        },
        {
          in1: link('shoppers', 'proxy', { label: 'HTTPS' }),
          in2: link('proxy', 'rev1', { tone: 'green', label: '0 ms ready' }),
        },
        [{ path: ['in1', 'in2'], kind: 'http', bounce: true, back: 'ack', rate: 0.9 }],
      ),
    },
    {
      short: 'Canary rev',
      chapter: 'technique',
      title: 'Immutable revisions split traffic for safe canary rollouts',
      body: [
        'Every deploy creates an <span class="term">immutable revision</span>, a frozen snapshot of container digest, environment variables, and scaling flags.',
        'Nimbus Shop deploys <code>rev-2</code> with zero downtime and routes 10% canary traffic to it while <code>rev-1</code> handles 90%.',
      ],
      callout: { kind: 'insight', text: 'Because revisions never mutate in place, traffic percentages can shift safely across versions in seconds.' },
      changes: [
        '+ Storefront rev-2 & canary split panel added',
        '− Warm instances panel removed',
        '~ Cloud Run Proxy splits 90% v1 and 10% v2',
        '~ Instances 1 → 2 · Traffic & auth → 90% v1 / 10% v2',
      ],
      metrics: { inst: 2, cold: 0, conc: '80 req/inst', route: '90% v1 / 10% v2' },
      scene: scene(
        {
          shoppers: shoppers(196),
          proxy: proxy(196, { icon: 'split', sub: 'traffic splitting' }),
          runZone: zone(610, 196, 310, 276, 'Cloud Run', { tone: 'blue', sub: '2 revisions live' }),
          rev1: rev1(130, { sub: '90% traffic · stable', tags: [tag('90% v1', 'green')] }),
          rev2: box(610, 260, 'Storefront rev-2', { icon: 'cart', tone: 'blue', sub: '10% canary deploy', tags: [tag('10% canary', 'blue')] }),
          revPanel: panel(400, 420, 'Immutable revisions & canary splits', [
            '+ deploy creates rev-2 without overwriting rev-1',
            '> shift 10% traffic first to verify errors & latency',
          ], { w: 505 }),
        },
        {
          in1: link('shoppers', 'proxy', { label: 'HTTPS' }),
          toV1: link('proxy', 'rev1', { tone: 'green', label: '90%', mid: 0.4 }),
          toV2: link('proxy', 'rev2', { tone: 'blue', label: '10%', mid: 0.4 }),
        },
        [
          { path: ['in1', 'toV1'], kind: 'http', bounce: true, back: 'ack', rate: 1.0 },
          { path: ['in1', 'toV2'], kind: 'http', bounce: true, back: 'ack', rate: 0.4 },
        ],
      ),
    },
    {
      short: 'Rollback',
      chapter: 'solution',
      title: 'Instant traffic rollback restores healthy revisions in seconds',
      body: [
        'Canary <code>rev-2</code> hits a bug and starts returning HTTP <code>500</code> errors.',
        'Because <code>rev-1</code> stayed frozen and ready, shifting 100% of traffic back to <code>rev-1</code> restores healthy Storefront service immediately without rebuilding containers.',
      ],
      callout: { kind: 'tip', text: 'Cloud Run keeps prior revisions ready for traffic routing so rollback is one traffic command, not a CI redeploy.' },
      changes: [
        '+ Instant revision rollback panel',
        '− Immutable revisions & canary splits panel removed',
        '~ Storefront rev-2 hits 500 errors and drops to 0% traffic',
        '~ Instances 2 → 1 · Traffic & auth → 100% v1 rollback',
      ],
      metrics: { inst: 1, cold: 0, conc: '80 req/inst', route: { v: '100% v1 rollback', tone: 'good' } },
      scene: scene(
        {
          shoppers: shoppers(196),
          proxy: proxy(196, { icon: 'split', sub: '100% -> rev-1' }),
          runZone: zone(610, 196, 310, 276, 'Cloud Run', { tone: 'blue', sub: 'rollback complete' }),
          rev1: rev1(130, { sub: '100% restored', tags: [tag('100% healthy', 'green')] }),
          rev2: box(610, 260, 'Storefront rev-2', { icon: 'cart', tone: 'red', state: 'down', sub: '500 errors · 0%' }),
          rbPanel: panel(400, 420, 'Instant revision rollback', [
            '! rev-2 threw HTTP 500s on 10% canary traffic',
            '+ routed 100% back to intact rev-1 in seconds',
          ], { w: 505 }),
        },
        {
          in1: link('shoppers', 'proxy', { label: 'HTTPS' }),
          toV1: link('proxy', 'rev1', { tone: 'green', label: '100%', mid: 0.4 }),
          toV2: link('proxy', 'rev2', { style: 'fail', label: '0% (500s)', mid: 0.4 }),
        },
        [
          { path: ['in1', 'toV1'], kind: 'http', bounce: true, back: 'ack', rate: 1.0 },
          { path: ['toV2'], kind: 'fail', rate: 0.5 },
        ],
      ),
    },
    {
      short: 'Jobs & IAM',
      chapter: 'technique',
      title: 'Run finite batch tasks as Jobs and gate APIs with IAM',
      body: [
        'Move the 45-minute PDF script into a <span class="term">Cloud Run Job</span>, which executes containerized batch tasks to completion and exits with no HTTP server.',
        'Lock internal Checkout services with Cloud Run IAM (<code>roles/run.invoker</code>) so Google’s proxy blocks unauthenticated callers before containers wake.',
      ],
      callout: { kind: 'insight', text: 'Only grant <code>roles/run.invoker</code> to <code>allUsers</code> on public edge services; internal APIs stay strictly IAM-authenticated.' },
      changes: [
        '+ Storefront SA, Public Caller, Batch Trigger, Run IAM Proxy, Checkout Service, PDF Invoice Job & panel added',
        '− EU Shoppers, Cloud Run Proxy, Storefront rev-1, Storefront rev-2 & rollback panel removed',
        '~ Instances 1 → 2 · Traffic & auth → IAM invoker + Job',
      ],
      metrics: { inst: 2, cold: 0, conc: '80 req/inst', route: { v: 'IAM invoker + Job', tone: 'good' } },
      scene: scene(
        {
          caller: box(92, 108, 'Storefront SA', { icon: 'cart', tone: 'orange', sub: 'signed OIDC token' }),
          anon: box(92, 214, 'Public Caller', { icon: 'user', tone: 'red', sub: 'no invoker role' }),
          cron: box(92, 326, 'Batch Trigger', { icon: 'clock', tone: 'slate', sub: 'nightly schedule' }),
          iamGate: box(348, 160, 'Run IAM Proxy', { icon: 'shield', tone: 'amber', sub: 'roles/run.invoker' }),
          runZone: zone(626, 222, 276, 316, 'Cloud Run (run.googleapis.com)', { tone: 'blue' }),
          checkoutSvc: box(626, 160, 'Checkout Service', { icon: 'service', tone: 'blue', sub: 'private HTTP API', tags: [tag('IAM protected', 'green')] }),
          pdfJob: box(626, 304, 'PDF Invoice Job', { icon: 'truck', tone: 'teal', sub: 'Cloud Run Job', tags: [tag('runs to exit', 'green')] }),
          jobPanel: panel(400, 440, 'Services with IAM vs Cloud Run Jobs', [
            '+ Checkout Service : blocks callers missing roles/run.invoker',
            '+ PDF Invoice Job  : runs finite batch tasks and exits cleanly',
          ], { w: 560 }),
        },
        {
          okIn: link('caller', 'iamGate', { tone: 'amber', label: 'OIDC', toShift: -12 }),
          badIn: link('anon', 'iamGate', { style: 'fail', label: '403 denied', toShift: 12 }),
          toSvc: link('iamGate', 'checkoutSvc', { tone: 'green', label: 'allowed' }),
          toJob: link('cron', 'pdfJob', { tone: 'teal', label: 'run job' }),
        },
        [
          { path: ['okIn', 'toSvc'], kind: 'token', bounce: true, back: 'ack', rate: 0.8 },
          { path: ['badIn'], kind: 'fail', rate: 0.7 },
          { path: ['toJob'], kind: 'event', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap',
      body: [
        `<ul class="takeaways">
          <li><b>Cloud Run</b> runs stateless OCI containers over HTTPS with managed TLS and regional scaling.</li>
          <li>Default <b>concurrency</b> (80, up to 1000) shares warm containers across requests; HTTP timeout defaults to 300 s.</li>
          <li><b>Scale-to-zero</b> (<code>min-instances = 0</code>) eliminates idle cost; set <code>min-instances >= 1</code> to prevent <b>cold starts</b>.</li>
          <li><b>Immutable revisions</b> let you split canary percentages and roll back traffic in seconds.</li>
          <li>Use a <b>Cloud Run Job</b> for finite tasks and <code>roles/run.invoker</code> to guard private APIs.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>GKE: Control Plane, Nodes & Autopilot</b>. Managed Kubernetes clusters, VPC-native pods, and hands-off node operations.' },
      metrics: { inst: 2, cold: 0, conc: '80 req/inst', route: { v: 'IAM invoker + Job', tone: 'good' } },
      scene: scene(
        {
          caller: box(92, 108, 'Storefront SA', { icon: 'cart', tone: 'orange', sub: 'signed OIDC token' }),
          anon: box(92, 214, 'Public Caller', { icon: 'user', tone: 'red', sub: 'no invoker role' }),
          cron: box(92, 326, 'Batch Trigger', { icon: 'clock', tone: 'slate', sub: 'nightly schedule' }),
          iamGate: box(348, 160, 'Run IAM Proxy', { icon: 'shield', tone: 'amber', sub: 'roles/run.invoker' }),
          runZone: zone(626, 222, 276, 316, 'Cloud Run (run.googleapis.com)', { tone: 'blue' }),
          checkoutSvc: box(626, 160, 'Checkout Service', { icon: 'service', tone: 'blue', sub: 'private HTTP API', tags: [tag('IAM protected', 'green')] }),
          pdfJob: box(626, 304, 'PDF Invoice Job', { icon: 'truck', tone: 'teal', sub: 'Cloud Run Job', tags: [tag('runs to exit', 'green')] }),
          jobPanel: panel(400, 440, 'Services with IAM vs Cloud Run Jobs', [
            '+ Checkout Service : blocks callers missing roles/run.invoker',
            '+ PDF Invoice Job  : runs finite batch tasks and exits cleanly',
          ], { w: 560 }),
        },
        {
          okIn: link('caller', 'iamGate', { tone: 'amber', label: 'OIDC', toShift: -12 }),
          badIn: link('anon', 'iamGate', { style: 'fail', label: '403 denied', toShift: 12 }),
          toSvc: link('iamGate', 'checkoutSvc', { tone: 'green', label: 'allowed' }),
          toJob: link('cron', 'pdfJob', { tone: 'teal', label: 'run job' }),
        },
        [
          { path: ['okIn', 'toSvc'], kind: 'token', bounce: true, back: 'ack', rate: 0.8 },
          { path: ['badIn'], kind: 'fail', rate: 0.7 },
          { path: ['toJob'], kind: 'event', rate: 0.7 },
        ],
      ),
    },
  ],
};
