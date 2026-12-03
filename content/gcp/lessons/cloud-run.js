import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// The cast: shoppers/callers on the left, the service's HTTPS endpoint (TLS, traffic split, IAM check) in the
// middle, revisions/jobs on the right. "HTTPS endpoint" is the docs' own name for a service's run.app URL.
const shoppers = (y = 185, o = {}) => box(82, y, 'EU Shoppers', { icon: 'users', tone: 'slate', sub: 'HTTPS', ...o });
const proxy = (y = 185, o = {}) => box(316, y, 'HTTPS endpoint', { icon: 'globe', tone: 'blue', sub: 'managed TLS', ...o });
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
    ['token', 'ID token'],
    ['event', 'job execution'],
    ['fail', 'cut off / denied'],
  ],
  goals: [
    { text: 'How Cloud Run runs stateless containers without managing VMs or clusters', step: 1 },
    { text: 'How request concurrency lets one container serve 80 requests at once', step: 3 },
    { text: 'Why scale-to-zero triggers cold starts and how min-instances avoids them', step: 5 },
    { text: 'How immutable revisions support canary splits and traffic rollbacks', step: 7 },
    { text: 'How Cloud Run Jobs run finite batch tasks and roles/run.invoker secures APIs', step: 9 },
  ],
  quiz: [
    {
      q: 'Overnight traffic drops to zero, and the first morning shopper waits 850 ms for a cold start. Which change removes that wait?',
      options: [
        'Raise concurrency from 80 to 1000 so one container takes the morning rush',
        'Set min-instances to 1 so that one container stays started all night',
        'Deploy a fresh revision every evening so its container is still running',
      ],
      answer: 1,
      why: 'The wait comes from starting a container after scale-to-zero. <code>min-instances = 1</code> keeps one started, for an idle fee. Concurrency only matters once an instance exists, and a new revision still scales to zero when idle.',
    },
    {
      q: 'A canary sends 10% of traffic to <code>rev-2</code>, which starts returning HTTP 500. What restores Storefront fastest?',
      options: [
        'Revert the commit, rebuild the image in CI and deploy it as a new revision',
        'Edit rev-2 in place so that it points back at the previous container image',
        'Send 100% of traffic back to rev-1, which the rev-2 deploy never changed',
      ],
      answer: 2,
      why: 'Revisions are immutable, so <code>rev-1</code> is still there exactly as it was, and one traffic change brings it back. A rebuild also works but takes a whole pipeline run. No revision can be edited in place.',
    },
    {
      q: 'Storefront waits on its database for most of each request, and 80 shoppers arrive at once. What does the default concurrency of 80 change compared with concurrency 1?',
      options: [
        'One instance can serve all 80 requests at once instead of starting 80',
        'One instance queues the 80 requests and serves them one after another',
        'Only 80 shoppers can be served at all, so the 81st request is refused',
      ],
      answer: 0,
      why: 'Concurrency is how many requests one instance handles at the same time. At 80 they overlap inside one container, which works because each mostly waits on I/O. An 81st request is not refused: Cloud Run starts another instance.',
    },
    {
      q: 'Nimbus Shop has an internal Checkout API and a nightly invoice PDF run that takes 45 minutes. Which Cloud Run setup fits both?',
      options: [
        'Checkout as a Service open to allUsers; invoices as a request with a 3600 s timeout',
        'Checkout as a Service that requires roles/run.invoker; invoices as a Cloud Run Job',
        'Checkout as a Job that is executed per order; invoices as a Service kept warm at night',
      ],
      answer: 1,
      why: 'An internal API should accept only callers that hold <code>roles/run.invoker</code>, not <code>allUsers</code>. The 45-minute run needs no HTTP server and no connection held open, which is what a Job is for. A Job cannot answer Checkout’s requests.',
    },
  ],
  steps: [
    {
      short: 'Container',
      chapter: 'setup',
      title: 'Deploy a stateless container onto Cloud Run',
      body: [
        'Nimbus Shop moves Storefront to <span class="term">Cloud Run</span> (<code>run.googleapis.com</code>), Google Cloud’s serverless platform for stateless containers.',
        'Give it a standard (OCI) container image that listens for HTTP on port 8080. Each running copy of the container is an <span class="term">instance</span>. Google runs and patches the servers, issues the TLS certificate, and spreads instances across the zones of one region.',
      ],
      callout: { kind: 'tip', text: 'Cloud Run runs standard containers, so the same image works locally, in CI, and on Kubernetes.' },
      metrics: { inst: 1, cold: 0, conc: '80 req/inst', route: '100% public' },
      scene: scene(
        {
          shoppers: shoppers(185),
          proxy: proxy(185),
          runZone: zone(610, 185, 310, 200, 'Cloud Run', { tone: 'blue', sub: 'run.googleapis.com' }),
          rev1: rev1(195, { sub: 'OCI container :8080' }),
          info: panel(400, 405, 'Serverless container runtime', [
            '+ artifact : standard OCI container on port 8080',
            '+ platform : HTTPS URL on run.app, TLS, multi-zone scale',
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
        'Suppose Nimbus Shop limits each instance to one request at a time, as older function platforms did.',
        'When 80 shoppers arrive together, Cloud Run needs 80 instances. Each new instance adds a <span class="term">cold start</span>: the wait while a container starts and begins listening on its port, 850 ms in this example.',
      ],
      callout: { kind: 'warn', text: 'One request per instance turns every traffic burst into a burst of cold starts, and each instance holds its memory for one shopper.' },
      changes: [
        '+ Single-request overhead panel',
        '− Serverless container runtime panel',
        '~ Storefront rev-1 runs as 80 instances',
        '~ Instances 1 → 80 · Cold start 0 → 850 · Concurrency 80 → 1 req/inst',
      ],
      metrics: { inst: 80, cold: { v: 850, tone: 'bad' }, conc: { v: '1 req/inst', tone: 'bad' }, route: '100% public' },
      scene: scene(
        {
          shoppers: shoppers(185),
          proxy: proxy(185),
          runZone: zone(610, 185, 310, 200, 'Cloud Run', { tone: 'amber', sub: '1 request per instance' }),
          rev1: rev1(195, { state: 'hot', load: 0.92, sub: '80 instances · 1 request each', tags: [tag('80 cold starts', 'amber')] }),
          capPanel: panel(400, 405, 'Single-request overhead', [
            '! 80 shoppers at once need 80 separate instances',
            '! each instance cold-starts, then serves one request',
          ], { w: 505 }),
        },
        {
          in1: link('shoppers', 'proxy', { tone: 'amber', label: 'burst 80' }),
          in2: link('proxy', 'rev1', { tone: 'amber', label: '+850 ms' }),
        },
        [{ path: ['in1', 'in2'], kind: 'http', bounce: true, back: 'ack', rate: 1.5 }],
      ),
    },
    {
      short: 'Concurrency',
      chapter: 'solution',
      title: 'Request concurrency shares one container across 80 requests',
      body: [
        '<span class="term">Concurrency</span> is the maximum number of requests one instance handles at the same time. Nimbus Shop had set <code>--concurrency=1</code>. The default is <code>80</code> and the ceiling is <code>1000</code>.',
        'Back on the default, one warm instance can serve all 80 shoppers at once, because Storefront spends most of each request waiting on its database.',
      ],
      callout: { kind: 'insight', text: 'Lower concurrency, down to 1, only when each request needs most of an instance’s CPU or memory.' },
      changes: [
        '+ Concurrency setting panel',
        '− Single-request overhead panel',
        '~ Storefront rev-1 serves 80 requests in 1 instance',
        '~ Instances 80 → 1 · Cold start 850 → 0 · Concurrency 1 → 80 req/inst',
      ],
      metrics: { inst: 1, cold: 0, conc: { v: '80 req/inst', tone: 'good' }, route: '100% public' },
      scene: scene(
        {
          shoppers: shoppers(185),
          proxy: proxy(185),
          runZone: zone(610, 185, 310, 200, 'Cloud Run', { tone: 'blue', sub: 'concurrency 80' }),
          rev1: rev1(195, { load: 0.35, sub: '80 requests at once', tags: [tag('1 warm instance', 'green')] }),
          concPanel: panel(400, 405, 'Concurrency setting', [
            '+ concurrency : default 80, maximum 1000 per instance',
            '> 80 requests at once fit in 1 instance, not 80',
          ], { w: 505 }),
        },
        {
          in1: link('shoppers', 'proxy', { label: '80 reqs' }),
          in2: link('proxy', 'rev1', { tone: 'green', label: 'shared' }),
        },
        [{ path: ['in1', 'in2'], kind: 'http', bounce: true, back: 'ack', rate: 1.1 }],
      ),
    },
    {
      short: 'Timeout',
      chapter: 'tradeoff',
      title: 'A request timeout closes the request at 300 seconds',
      body: [
        'An engineer adds the nightly invoice PDF export to Storefront as one more HTTP handler. The export needs 45 minutes.',
        'Every Cloud Run request has a <span class="term">request timeout</span>: <code>300 s</code> by default, <code>3600 s</code> at most. When it expires, Cloud Run closes the connection and returns HTTP <code>504</code>. The container may keep working after that.',
      ],
      callout: { kind: 'warn', text: 'A 3600 s timeout covers 45 minutes, but above 15 minutes the caller must hold the connection and tolerate reconnects. Long work belongs outside a request.' },
      changes: [
        '+ Export request & request timeout panel',
        '− Concurrency setting panel',
        '~ Traffic & auth → 504 at 300 s',
      ],
      metrics: { inst: 1, cold: 0, conc: '80 req/inst', route: { v: '504 at 300 s', tone: 'bad' } },
      scene: scene(
        {
          shoppers: shoppers(196),
          proxy: proxy(196),
          runZone: zone(610, 196, 310, 276, 'Cloud Run', { tone: 'blue', sub: 'request timeout 300 s' }),
          rev1: rev1(130, { sub: 'page request: 40 ms', load: 0.35 }),
          pdfReq: box(610, 260, 'Export request', { icon: 'file', tone: 'red', state: 'down', sub: '504 after 300 s' }),
          toPanel: panel(400, 420, 'Request timeout', [
            '+ page request  : ~40 ms here, far under the limit',
            '! 45-min export : 504 at 300 s; container may continue',
            '# --timeout : default 300 s, maximum 3600 s',
          ], { w: 505 }),
        },
        {
          in1: link('shoppers', 'proxy', { label: 'HTTPS' }),
          in2: link('proxy', 'rev1', { tone: 'green', label: '40 ms ok', mid: 0.4 }),
          inFail: link('proxy', 'pdfReq', { style: 'fail', label: '504 at 300 s', mid: 0.4 }),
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
        'Overnight, Storefront gets no requests. Cloud Run’s default is <code>min-instances = 0</code>, so within about 15 idle minutes it removes the last instance. That is <span class="term">scale-to-zero</span>: no instances, and nothing billed.',
        'The first morning shopper has to wait while Cloud Run starts a new instance. That cold start adds 850 ms to the request.',
      ],
      callout: { kind: 'insight', text: 'Scale-to-zero makes idle hours free, which suits dev and low-traffic services. The slower an app starts, the longer each cold start.' },
      changes: [
        '+ Scale-to-zero panel',
        '− Export request & request timeout panel',
        '~ Storefront rev-1 scaled to 0 instances',
        '~ Instances 1 → 0 · Cold start 0 → 850 · Traffic & auth → first hit waits',
      ],
      metrics: { inst: 0, cold: { v: 850, tone: 'bad' }, conc: '80 req/inst', route: { v: 'first hit waits', tone: 'warn' } },
      scene: scene(
        {
          shoppers: shoppers(185),
          proxy: proxy(185),
          runZone: zone(610, 185, 310, 200, 'Cloud Run', { tone: 'slate', sub: 'min-instances = 0' }),
          rev1: rev1(195, { state: 'dim', sub: '0 instances overnight', tags: [tag('cold start 850 ms', 'amber')] }),
          coldPanel: panel(400, 405, 'Scale-to-zero and the cold start', [
            '+ min-instances = 0     : no instances, $0 billed overnight',
            '! first morning request : waits 850 ms for a cold start',
          ], { w: 515 }),
        },
        {
          in1: link('shoppers', 'proxy', { label: '1st click' }),
          in2: link('proxy', 'rev1', { tone: 'amber', label: '+850 ms' }),
        },
        [{ path: ['in1', 'in2'], kind: 'http', bounce: true, back: 'ack', rate: 0.6 }],
      ),
    },
    {
      short: 'Min warm',
      chapter: 'solution',
      title: 'Set min-instances to keep one Storefront instance warm',
      body: [
        'Storefront faces customers, so set <code>min-instances = 1</code> on it.',
        'Cloud Run now keeps one instance started even when no requests arrive. The first morning request lands on it with no cold start. The price is an idle fee for that instance, every hour of the night.',
      ],
      callout: { kind: 'tip', text: 'Keep <code>min-instances = 0</code> in dev and staging. Set <code>min-instances ≥ 1</code> only on customer-facing production services.' },
      changes: [
        '+ Warm instance panel',
        '− Scale-to-zero panel',
        '~ Storefront rev-1 kept warm by min-instances = 1',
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
        'Every deploy creates an <span class="term">immutable revision</span>, a frozen snapshot of the container image, environment variables, and scaling settings.',
        'Nimbus Shop deploys <code>rev-2</code> with <code>--no-traffic</code>, then sends it 10% of requests. This is a <span class="term">canary</span>: a small share of real traffic that tests a new version. <code>rev-1</code> keeps the other 90%.',
      ],
      callout: { kind: 'insight', text: 'A revision never changes after it is created, so moving traffic between revisions always means moving between known versions.' },
      changes: [
        '+ Storefront rev-2 & canary panel',
        '− Warm instance panel',
        '~ HTTPS endpoint splits traffic 90% / 10%',
        '~ Instances 1 → 2 · Traffic & auth → 90% / 10% canary',
      ],
      metrics: { inst: 2, cold: 0, conc: '80 req/inst', route: '90% / 10% canary' },
      scene: scene(
        {
          shoppers: shoppers(196),
          proxy: proxy(196, { icon: 'split', sub: 'traffic split' }),
          runZone: zone(610, 196, 310, 276, 'Cloud Run', { tone: 'blue', sub: '2 revisions serving' }),
          rev1: rev1(130, { sub: '90% of traffic', tags: [tag('stable', 'green')] }),
          rev2: box(610, 260, 'Storefront rev-2', { icon: 'cart', tone: 'blue', sub: '10% of traffic', tags: [tag('canary', 'blue')] }),
          revPanel: panel(400, 420, 'Immutable revisions & canary split', [
            '+ the deploy adds rev-2 and leaves rev-1 untouched',
            '> send 10% first, watch errors and latency',
            '# real revision names start with the service name',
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
      title: 'A traffic rollback restores the healthy revision without a rebuild',
      body: [
        'Canary <code>rev-2</code> hits a bug and returns HTTP <code>500</code> to its 10% of shoppers.',
        '<code>rev-1</code> was never changed, so <code>gcloud run services update-traffic --to-revisions=rev-1=100</code> sends all traffic back. Requests already running finish, and nothing is rebuilt.',
      ],
      callout: { kind: 'tip', text: 'Old revisions stay available to receive traffic, so a rollback is a routing change, not a new build in CI.' },
      changes: [
        '+ Revision rollback panel',
        '− Immutable revisions & canary split panel',
        '~ Storefront rev-2 returns 500s, traffic 10% → 0%',
        '~ Instances 2 → 1 · Traffic & auth → 100% rev-1',
      ],
      metrics: { inst: 1, cold: 0, conc: '80 req/inst', route: { v: '100% rev-1', tone: 'good' } },
      scene: scene(
        {
          shoppers: shoppers(196),
          proxy: proxy(196, { icon: 'split', sub: '100% → rev-1' }),
          runZone: zone(610, 196, 310, 276, 'Cloud Run', { tone: 'blue', sub: 'rolled back' }),
          rev1: rev1(130, { sub: '100% of traffic', tags: [tag('healthy', 'green')] }),
          rev2: box(610, 260, 'Storefront rev-2', { icon: 'cart', tone: 'red', state: 'down', sub: 'returned 500s · 0%' }),
          rbPanel: panel(400, 420, 'Revision rollback', [
            '! rev-2 returned HTTP 500 to its 10% of requests',
            '+ update-traffic --to-revisions=rev-1=100',
            '# rev-1 was never changed, so nothing is rebuilt',
          ], { w: 505 }),
        },
        {
          in1: link('shoppers', 'proxy', { label: 'HTTPS' }),
          toV1: link('proxy', 'rev1', { tone: 'green', label: '100%', mid: 0.4 }),
          toV2: link('proxy', 'rev2', { style: 'off', label: '0%', mid: 0.4 }),
        },
        [{ path: ['in1', 'toV1'], kind: 'http', bounce: true, back: 'ack', rate: 1.0 }],
      ),
    },
    {
      short: 'Jobs & IAM',
      chapter: 'technique',
      title: 'Run finite batch tasks as Jobs and gate APIs with IAM',
      body: [
        'Move the invoice export into a <span class="term">Cloud Run Job</span>: a container that runs to completion and exits, with no HTTP server. Its limit is <code>--task-timeout</code>, 10 minutes by default, so set it to an hour.',
        'Checkout is internal. Storefront’s service account holds <code>roles/run.invoker</code> on it and sends an <span class="term">ID token</span>, a Google-signed proof of who is calling. Callers without one get <code>403</code> before reaching a container.',
      ],
      callout: { kind: 'insight', text: '<code>allUsers</code> means anyone, signed in or not. Grant it <code>roles/run.invoker</code> on a public service like Storefront, never on an internal API.' },
      changes: [
        '+ Storefront SA, Public Caller, Cloud Scheduler, Checkout Service, PDF Invoice Job & panel',
        '− EU Shoppers, Storefront rev-1 and rev-2, rollback panel',
        '~ HTTPS endpoint is now Checkout’s and checks IAM',
        '~ Instances 1 → 2 · Traffic & auth → IAM invoker + Job',
      ],
      metrics: { inst: 2, cold: 0, conc: '80 req/inst', route: { v: 'IAM invoker + Job', tone: 'good' } },
      scene: scene(
        {
          caller: box(92, 108, 'Storefront SA', { icon: 'cart', tone: 'orange', sub: 'has run.invoker' }),
          anon: box(92, 214, 'Public Caller', { icon: 'user', tone: 'red', sub: 'no ID token' }),
          cron: box(92, 326, 'Cloud Scheduler', { icon: 'clock', tone: 'slate', sub: 'nightly schedule' }),
          proxy: box(348, 160, 'HTTPS endpoint', { icon: 'shield', tone: 'amber', sub: 'IAM: roles/run.invoker' }),
          runZone: zone(626, 222, 276, 316, 'Cloud Run (run.googleapis.com)', { tone: 'blue' }),
          checkoutSvc: box(626, 160, 'Checkout Service', { icon: 'service', tone: 'blue', sub: 'private HTTP API', tags: [tag('1 instance', 'green')] }),
          pdfJob: box(626, 304, 'PDF Invoice Job', { icon: 'truck', tone: 'teal', sub: 'Cloud Run Job', tags: [tag('1 task · runs to exit', 'green')] }),
          jobPanel: panel(400, 440, 'A Service behind IAM, and a Cloud Run Job', [
            '+ Checkout Service : 403 unless caller has roles/run.invoker',
            '+ PDF Invoice Job  : runs 45 min, exits; --task-timeout=60m',
          ], { w: 560 }),
        },
        {
          okIn: link('caller', 'proxy', { tone: 'amber', label: 'ID token', toShift: -12 }),
          badIn: link('anon', 'proxy', { style: 'fail', label: '403 denied', toShift: 12 }),
          toSvc: link('proxy', 'checkoutSvc', { tone: 'green', label: 'allowed' }),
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
          <li><b>Cloud Run</b> runs stateless containers; Google runs the servers, TLS and scaling.</li>
          <li><b>Concurrency</b> (default 80, up to 1000) lets one instance serve many requests at once.</li>
          <li><b>Scale-to-zero</b> (<code>min-instances = 0</code>) makes idle time free; <code>min-instances ≥ 1</code> keeps that many warm, so they skip the <b>cold start</b>.</li>
          <li><b>Immutable revisions</b> allow canary splits, and a rollback that only moves traffic.</li>
          <li>Requests end at the <b>request timeout</b> (300 s default); long work runs as a <b>Cloud Run Job</b>.</li>
          <li><code>roles/run.invoker</code> gates private services.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>GKE: Control Plane, Nodes & Autopilot</b>. Managed Kubernetes clusters, VPC-native pods, and hands-off node operations.' },
      metrics: { inst: 2, cold: 0, conc: '80 req/inst', route: { v: 'IAM invoker + Job', tone: 'good' } },
      scene: scene(
        {
          caller: box(92, 108, 'Storefront SA', { icon: 'cart', tone: 'orange', sub: 'has run.invoker' }),
          anon: box(92, 214, 'Public Caller', { icon: 'user', tone: 'red', sub: 'no ID token' }),
          cron: box(92, 326, 'Cloud Scheduler', { icon: 'clock', tone: 'slate', sub: 'nightly schedule' }),
          proxy: box(348, 160, 'HTTPS endpoint', { icon: 'shield', tone: 'amber', sub: 'IAM: roles/run.invoker' }),
          runZone: zone(626, 222, 276, 316, 'Cloud Run (run.googleapis.com)', { tone: 'blue' }),
          checkoutSvc: box(626, 160, 'Checkout Service', { icon: 'service', tone: 'blue', sub: 'private HTTP API', tags: [tag('1 instance', 'green')] }),
          pdfJob: box(626, 304, 'PDF Invoice Job', { icon: 'truck', tone: 'teal', sub: 'Cloud Run Job', tags: [tag('1 task · runs to exit', 'green')] }),
          jobPanel: panel(400, 440, 'A Service behind IAM, and a Cloud Run Job', [
            '+ Checkout Service : 403 unless caller has roles/run.invoker',
            '+ PDF Invoice Job  : runs 45 min, exits; --task-timeout=60m',
          ], { w: 560 }),
        },
        {
          okIn: link('caller', 'proxy', { tone: 'amber', label: 'ID token', toShift: -12 }),
          badIn: link('anon', 'proxy', { style: 'fail', label: '403 denied', toShift: 12 }),
          toSvc: link('proxy', 'checkoutSvc', { tone: 'green', label: 'allowed' }),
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
