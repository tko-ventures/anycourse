import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// The cast: Harbor Shop's Storefront, checkout Service (EndpointSlice), kubelet on node-1,
// three Checkout Pods, and Orders DB. Every step changes only what differs.
const storefront = (o = {}) => box(68, 126, 'Storefront', { icon: 'cart', tone: 'orange', sub: 'web · HTTP', ...o });
const svc = (o = {}) => box(264, 126, 'checkout Service', { icon: 'split', tone: 'blue', sub: 'EndpointSlice', w: 176, ...o });
const kubelet = (o = {}) => box(264, 290, 'kubelet', { icon: 'gear', tone: 'teal', sub: 'node-1 agent', w: 176, ...o });

const podsZone = (o = {}) => zone(524, 186, 224, 336, 'Checkout Pods', { tone: 'blue', sub: 'node-1', ...o });
const pod = (y, name, o = {}) => box(524, y, name, { icon: 'service', tone: 'blue', w: 176, h: 54, ...o });
const ordersDb = (o = {}) => box(736, 186, 'Orders DB', { icon: 'db', tone: 'violet', sub: 'PostgreSQL', ...o });

const reqLink = (o = {}) => link('storefront', 'svc', { fromSide: 'r', toSide: 'l', label: 'HTTP', tone: 'blue', ...o });
const toPod = (to, shift, o = {}) =>
  link('svc', to, { fromSide: 'r', toSide: 'l', fromShift: shift, toShift: -8, mid: 0.48, tone: 'blue', ...o });
const dbLink = (from, shift, o = {}) =>
  link(from, 'ordersDb', { fromSide: 'r', toSide: 'l', toShift: shift, mid: 0.5, tone: 'violet', ...o });
const probeLink = (to, o = {}) =>
  link('kubelet', to, { fromSide: 'r', toSide: 'l', fromShift: 12, toShift: 12, labelAt: 0.5, ...o });

const steadyStep9Scene = scene(
  {
    storefront: storefront(),
    svc: svc({ sub: '2 endpoints' }),
    kubelet: kubelet({ sub: 'grace 90s (was 30)' }),
    podsZone: podsZone({ sub: '90s grace' }),
    pod1: pod(82, 'checkout-1', { sub: 'v3 · Running', tags: [tag('Ready', 'green')] }),
    pod2: pod(186, 'checkout-2', { sub: 'v3 · Running', tags: [tag('Ready', 'green')] }),
    pod3: pod(290, 'checkout-3', { tone: 'teal', sub: 'long stream drain', tags: [tag('grace 90s · safe', 'green')] }),
    ordersDb: ordersDb(),
    sigkillPanel: panel(400, 434, 'SIGKILL ceiling vs raised grace period', [
      '! 5 s + 45 s = 50 s > 30 s → SIGKILL (137)',
      '+ raise terminationGracePeriodSeconds: 90',
      '# trade-off: slower drains & node upgrades',
    ], { w: 440 }),
  },
  {
    req: reqLink(),
    toP1: toPod('pod1', -10),
    toP2: toPod('pod2', 0),
    toP3: toPod('pod3', 10, { style: 'off', label: 'removed', labelAt: 0.56 }),
    probe3: probeLink('pod3', { label: 'grace 90s', tone: 'teal' }),
    db1: dbLink('pod1', -10),
    db2: dbLink('pod2', 0, { label: 'SQL', labelAt: 0.45 }),
  },
  [
    { path: ['req'], kind: 'http', bounce: true, back: 'ack', rate: 1.5 },
    { paths: [['toP1', 'db1'], ['toP2', 'db2']], kind: 'http', bounce: true, back: 'ack', rate: 1.5 },
    { path: ['probe3'], kind: 'meta', rate: 0.5 },
  ],
);

export default {
  id: 'probes-lifecycle',
  title: 'Probes & Graceful Shutdown',
  summary: 'Keep traffic off booting or broken Pods with probes, and drain connections before SIGKILL cuts them.',
  minutes: 10,
  level: 'beginner',
  metrics: [
    { key: 'endpoints', label: 'Ready endpoints' },
    { key: 'errors', label: 'Traffic errors', unit: '%', better: 'lower' },
    { key: 'restarts', label: 'Liveness restarts', better: 'lower' },
    { key: 'grace', label: 'Shutdown delay', unit: 's' },
  ],
  legend: [
    ['http', 'HTTP traffic'],
    ['ack', 'response'],
    ['probe', 'kubelet probe'],
    ['query', 'DB query'],
    ['fail', 'error / timeout'],
    ['meta', 'SIGTERM / signal'],
  ],
  goals: [
    { text: 'How readinessProbe holds traffic back until warmup finishes', step: 2 },
    { text: 'How livenessProbe restarts a stuck container automatically', step: 4 },
    { text: 'How startupProbe shields slow cold boots from liveness kills', step: 5 },
    { text: 'Why checking a shared database in livenessProbe crashes every Pod', step: 6 },
    { text: 'How preStop holds the port open for graceful shutdown', step: 8 },
    { text: 'How exceeding terminationGracePeriodSeconds triggers SIGKILL', step: 9 },
  ],
  quiz: [
    {
      q: 'A new <code>Checkout</code> Pod enters <code>Running</code> while taking 20 s to warm caches. Which probe stops the Service from routing requests before warmup finishes without restarting the Pod?',
      options: [
        'Set a livenessProbe on /readyz with failureThreshold 3',
        'Set a readinessProbe on /readyz that returns 503 during warmup',
        'Set terminationGracePeriodSeconds to 20 so traffic waits',
      ],
      answer: 1,
      why: 'A <code>readinessProbe</code> controls <code>EndpointSlice</code> membership: returning <code>503</code> keeps the Pod’s IP out of Service routing without killing it. A <code>livenessProbe</code> restarts the container instead, while <code>terminationGracePeriodSeconds</code> only governs shutdown.',
    },
    {
      q: 'A new <code>Checkout</code> release needs 45 s to boot before serving, while its <code>livenessProbe</code> uses default <code>periodSeconds: 10</code> and <code>failureThreshold: 3</code>. Why does the Pod loop in restarts, and what fixes it?',
      options: [
        'Liveness fires in 30 s; add a startupProbe with a 60 s budget',
        'Readiness fires in 30 s; lower timeoutSeconds on /readyz',
        'EndpointSlice drops it; raise successThreshold to 5',
      ],
      answer: 0,
      why: 'Three default liveness checks fail in <code>3 × 10 s = 30 s</code>, killing the Pod before its 45 s boot completes. A <code>startupProbe</code> (such as <code>12 × 5 s = 60 s</code>) holds back both liveness and readiness probes until initialization passes.',
    },
    {
      q: 'During a 30 s <code>Orders DB</code> hiccup, every healthy <code>Checkout</code> Pod restarts at the same time and floods the database on reboot. What probe bug caused this?',
      options: [
        'readinessProbe tested Orders DB, so kubelet killed all Pods',
        'startupProbe stayed active after boot and checked Orders DB',
        'livenessProbe queried Orders DB inside /healthz on each Pod',
      ],
      answer: 2,
      why: 'Putting an external dependency check inside <code>livenessProbe</code> makes <code>kubelet</code> restart every Pod when that dependency stalls. Keep <code>livenessProbe</code> strictly local; check dependencies in <code>readinessProbe</code> only when removing Pods from Service rotation actually helps.',
    },
    {
      q: 'During a rolling deploy, a Pod with <code>preStop: sleep 5</code> needs 40 s to finish active WebSocket streams under default <code>terminationGracePeriodSeconds</code>. What happens on shutdown?',
      options: [
        'kubelet pauses the grace clock until every WebSocket closes',
        'At 30 s total, SIGKILL kills the container (exit code 137)',
        'preStop skips SIGTERM and waits the full 45 s drain safely',
      ],
      answer: 1,
      why: '<code>preStop</code> and <code>SIGTERM</code> draining share the single <code>terminationGracePeriodSeconds</code> clock (default 30 s). Because <code>5 s + 40 s = 45 s</code> exceeds 30 s, <code>kubelet</code> sends <code>SIGKILL</code> (exit code <code>137</code>); raise <code>terminationGracePeriodSeconds</code> for long drains.',
    },
  ],
  steps: [
    {
      short: 'No probes',
      chapter: 'setup',
      title: 'Running means the process started, not that it is ready',
      body: [
        'Harbor Shop rolls out a new <code>v2</code> Pod (<code>checkout-3</code>) beside two healthy <code>v1</code> Pods. The container enters <code>Running</code> at once, yet needs 20 s to load routes and warm caches.',
        'Because no health checks are configured, Kubernetes marks <code>checkout-3</code> ready immediately and places all three Pod IPs into the Service endpoints.',
        'Shopper requests hit the warming Pod before it can answer. In this example, traffic errors climb to 18% while the cache warms.',
      ],
      callout: {
        kind: 'warn',
        text: 'A Pod can be <code>Running</code> for many seconds before its HTTP server actually handles requests.',
      },
      metrics: { endpoints: 3, errors: { v: 18, tone: 'bad' }, restarts: 0, grace: null },
      scene: scene(
        {
          storefront: storefront(),
          svc: svc({ sub: '3 endpoints' }),
          kubelet: kubelet({ sub: 'no probes set', state: 'dim' }),
          podsZone: podsZone(),
          pod1: pod(82, 'checkout-1', { sub: 'v1 · Running', tags: [tag('Ready', 'green')] }),
          pod2: pod(186, 'checkout-2', { sub: 'v1 · Running', tags: [tag('Ready', 'green')] }),
          pod3: pod(290, 'checkout-3', { tone: 'amber', sub: 'v2 · warming 20s', tags: [tag('Ready? · errors', 'red')] }),
          ordersDb: ordersDb(),
          cfgPanel: panel(400, 434, 'No probes configured', [
            '+ PID 1 started → Pod is Running',
            '! added to Service before warmup',
            '! warming Pod drops requests (18%)',
          ], { w: 420 }),
        },
        {
          req: reqLink(),
          toP1: toPod('pod1', -10),
          toP2: toPod('pod2', 0),
          toP3: toPod('pod3', 10, { tone: 'red', label: '18% err', labelAt: 0.56 }),
          db1: dbLink('pod1', -10),
          db2: dbLink('pod2', 0, { label: 'SQL', labelAt: 0.45 }),
        },
        [
          { path: ['req'], kind: 'http', bounce: true, back: 'ack', rate: 1.5 },
          { paths: [['toP1', 'db1'], ['toP2', 'db2']], kind: 'http', bounce: true, back: 'ack', rate: 1.4 },
          { path: ['toP3'], kind: 'fail', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Readiness',
      chapter: 'solution',
      title: 'readinessProbe holds traffic back until warmup finishes',
      body: [
        'Harbor Shop adds a <span class="term">readinessProbe</span> to <code>Checkout</code>: an HTTP check on <code>/readyz</code> that gates whether a Pod receives Service traffic.',
        '<code>kubelet</code> polls <code>/readyz</code> every 10 s (<code>periodSeconds: 10</code>, default), with a 1 s timeout and <code>failureThreshold: 3</code>.',
        'While <code>checkout-3</code> warms caches, <code>/readyz</code> returns <code>503</code>, so its IP stays out of the Service endpoints. Traffic routes to the two ready Pods with 0% errors until warmup passes.',
      ],
      callout: {
        kind: 'tip',
        text: 'Failing a <code>readinessProbe</code> removes the Pod IP from Service routing without restarting the container.',
      },
      changes: [
        '+ readinessProbe (gates Service traffic) panel',
        '− No probes configured panel',
        '~ kubelet polls /readyz on checkout-3',
        '~ checkout-3 withheld from Service while warming (503)',
        '~ Ready endpoints 3 → 2',
        '~ Traffic errors 18 → 0%',
      ],
      metrics: { endpoints: 2, errors: 0, restarts: 0, grace: null },
      scene: scene(
        {
          storefront: storefront(),
          svc: svc({ sub: '2 endpoints' }),
          kubelet: kubelet({ sub: 'polls /readyz' }),
          podsZone: podsZone(),
          pod1: pod(82, 'checkout-1', { sub: 'v1 · Running', tags: [tag('Ready', 'green')] }),
          pod2: pod(186, 'checkout-2', { sub: 'v1 · Running', tags: [tag('Ready', 'green')] }),
          pod3: pod(290, 'checkout-3', { tone: 'amber', sub: 'v2 · warming 20s', tags: [tag('NotReady · 503', 'amber')] }),
          ordersDb: ordersDb(),
          readyPanel: panel(400, 434, 'readinessProbe (gates Service traffic)', [
            '> httpGet /readyz (periodSeconds: 10)',
            '+ 503 → NotReady (withheld, not killed)',
            '+ 200 → added to EndpointSlice',
          ], { w: 420 }),
        },
        {
          req: reqLink(),
          toP1: toPod('pod1', -10),
          toP2: toPod('pod2', 0),
          toP3: toPod('pod3', 10, { style: 'off', label: 'withheld', labelAt: 0.56 }),
          probe3: probeLink('pod3', { label: '/readyz', tone: 'amber' }),
          db1: dbLink('pod1', -10),
          db2: dbLink('pod2', 0, { label: 'SQL', labelAt: 0.45 }),
        },
        [
          { path: ['req'], kind: 'http', bounce: true, back: 'ack', rate: 1.5 },
          { paths: [['toP1', 'db1'], ['toP2', 'db2']], kind: 'http', bounce: true, back: 'ack', rate: 1.5 },
          { path: ['probe3'], kind: 'probe', bounce: true, back: 'fail', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Deadlock',
      chapter: 'problem',
      title: 'A deadlocked Pod hangs without exiting',
      body: [
        'Once warmed up, all three Pods serve traffic. Later, a lock bug deadlocks <code>checkout-3</code>’s payment worker pool.',
        'Incoming checkout requests hang and time out, yet PID 1 never crashes or exits, so Kubernetes keeps restart count at 0.',
        'A shallow <code>/readyz</code> handler on an idle thread still returns <code>200</code>, keeping all 3 endpoints active while errors hit 12% (illustrative).',
      ],
      callout: {
        kind: 'warn',
        text: 'A container that stays alive while frozen never triggers a crash restart on its own.',
      },
      changes: [
        '+ Hung deadlock (PID 1 never exits) panel',
        '− readinessProbe (gates Service traffic) panel',
        '~ checkout-3 workers deadlocked while shallow /readyz returns 200',
        '~ Ready endpoints 2 → 3',
        '~ Traffic errors 0 → 12%',
      ],
      metrics: { endpoints: 3, errors: { v: 12, tone: 'bad' }, restarts: 0, grace: null },
      scene: scene(
        {
          storefront: storefront(),
          svc: svc({ sub: '3 endpoints' }),
          kubelet: kubelet({ sub: '/readyz → 200' }),
          podsZone: podsZone(),
          pod1: pod(82, 'checkout-1', { sub: 'v2 · Running', tags: [tag('Ready', 'green')] }),
          pod2: pod(186, 'checkout-2', { sub: 'v2 · Running', tags: [tag('Ready', 'green')] }),
          pod3: pod(290, 'checkout-3', { tone: 'red', state: 'hot', sub: 'v2 · deadlock', tags: [tag('0 restarts · hung', 'red')] }),
          ordersDb: ordersDb(),
          deadlockPanel: panel(400, 434, 'Hung deadlock (PID 1 never exits)', [
            '! worker threads frozen on lock',
            '! shallow /readyz still replies 200',
            '! 3 endpoints active → 12% errors',
          ], { w: 420 }),
        },
        {
          req: reqLink(),
          toP1: toPod('pod1', -10),
          toP2: toPod('pod2', 0),
          toP3: toPod('pod3', 10, { tone: 'red', label: '12% err', labelAt: 0.56 }),
          probe3: probeLink('pod3', { label: '/readyz', tone: 'slate' }),
          db1: dbLink('pod1', -10),
          db2: dbLink('pod2', 0, { label: 'SQL', labelAt: 0.45 }),
        },
        [
          { path: ['req'], kind: 'http', bounce: true, back: 'ack', rate: 1.5 },
          { paths: [['toP1', 'db1'], ['toP2', 'db2']], kind: 'http', bounce: true, back: 'ack', rate: 1.4 },
          { path: ['toP3'], kind: 'fail', rate: 0.9 },
          { path: ['probe3'], kind: 'probe', bounce: true, back: 'ack', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'Liveness',
      chapter: 'solution',
      title: 'livenessProbe restarts a stuck container automatically',
      body: [
        'Harbor Shop adds a <span class="term">livenessProbe</span> on <code>/healthz</code>, a periodic check that restarts the container if its local worker loop wedges.',
        'After three consecutive failures (<code>failureThreshold: 3</code>, <code>periodSeconds: 10</code>), <code>kubelet</code> kills and restarts <code>checkout-3</code>.',
        'The deadlocked worker clears on restart, bringing restarts to 1, and healthy traffic resumes across all three Pods with 0% errors.',
      ],
      callout: {
        kind: 'insight',
        text: '<code>readinessProbe</code> controls <b>traffic</b> (EndpointSlice); <code>livenessProbe</code> controls <b>restarts</b> when a container is wedged.',
      },
      changes: [
        '+ livenessProbe (restarts stuck process) panel',
        '− Hung deadlock (PID 1 never exits) panel',
        '~ kubelet runs livenessProbe on /healthz and restarts checkout-3',
        '~ Traffic errors 12 → 0%',
        '~ Liveness restarts 0 → 1',
      ],
      metrics: { endpoints: 3, errors: 0, restarts: 1, grace: null },
      scene: scene(
        {
          storefront: storefront(),
          svc: svc({ sub: '3 endpoints' }),
          kubelet: kubelet({ sub: '/readyz + /healthz' }),
          podsZone: podsZone(),
          pod1: pod(82, 'checkout-1', { sub: 'v2 · Running', tags: [tag('Ready', 'green')] }),
          pod2: pod(186, 'checkout-2', { sub: 'v2 · Running', tags: [tag('Ready', 'green')] }),
          pod3: pod(290, 'checkout-3', { sub: 'v2 · restarted', tags: [tag('restarted · Ready', 'green')] }),
          ordersDb: ordersDb(),
          livePanel: panel(400, 434, 'livenessProbe (restarts stuck process)', [
            '> httpGet /healthz (3 × 10 s = 30 s)',
            '+ kills wedged PID 1 after 3 fails',
            '+ container restarts → deadlock gone',
          ], { w: 420 }),
        },
        {
          req: reqLink(),
          toP1: toPod('pod1', -10),
          toP2: toPod('pod2', 0),
          toP3: toPod('pod3', 10),
          probe3: probeLink('pod3', { label: '/healthz', tone: 'green' }),
          db1: dbLink('pod1', -10),
          db2: dbLink('pod2', 0, { label: 'SQL', labelAt: 0.45 }),
          db3: dbLink('pod3', 10),
        },
        [
          { path: ['req'], kind: 'http', bounce: true, back: 'ack', rate: 1.6 },
          { paths: [['toP1', 'db1'], ['toP2', 'db2'], ['toP3', 'db3']], kind: 'http', bounce: true, back: 'ack', rate: 1.8 },
          { path: ['probe3'], kind: 'probe', bounce: true, back: 'ack', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Startup',
      chapter: 'technique',
      title: 'startupProbe shields slow cold boots from liveness kills',
      body: [
        'Next, <code>checkout-3</code> deploys <code>v3</code>, whose cold boot takes 45 s. With defaults alone, <code>livenessProbe</code> fires after <code>3 × 10 s = 30 s</code> and traps the Pod in a restart loop.',
        'Adding a <span class="term">startupProbe</span> gives slow-booting containers a separate startup budget while holding back liveness and readiness checks until boot passes.',
        'Setting <code>failureThreshold: 12</code> and <code>periodSeconds: 5</code> provides a <code>12 × 5 s = 60 s</code> budget. Traffic stays on the two ready Pods with 0% errors and 1 restart.',
      ],
      callout: {
        kind: 'tip',
        text: 'Once <code>startupProbe</code> passes once (<code>successThreshold: 1</code>), it stops running and hands off to liveness and readiness.',
      },
      changes: [
        '+ startupProbe vs slow cold boot (45 s) panel',
        '− livenessProbe (restarts stuck process) panel',
        '~ checkout-3 rolls to v3 (45 s boot guarded by startupProbe)',
        '~ Ready endpoints 3 → 2',
      ],
      metrics: { endpoints: 2, errors: 0, restarts: 1, grace: null },
      scene: scene(
        {
          storefront: storefront(),
          svc: svc({ sub: '2 endpoints' }),
          kubelet: kubelet({ sub: 'startup · 5s tick' }),
          podsZone: podsZone(),
          pod1: pod(82, 'checkout-1', { sub: 'v2 · Running', tags: [tag('Ready', 'green')] }),
          pod2: pod(186, 'checkout-2', { sub: 'v2 · Running', tags: [tag('Ready', 'green')] }),
          pod3: pod(290, 'checkout-3', { tone: 'amber', sub: 'v3 · 45s cold boot', tags: [tag('booting 45s/60s', 'amber')] }),
          ordersDb: ordersDb(),
          startupPanel: panel(400, 434, 'startupProbe vs slow cold boot (45 s)', [
            '! without it: 3 × 10 s = 30 s → kill loop',
            '+ with it:   12 × 5 s = 60 s budget',
            '+ pauses liveness + readiness until boot',
          ], { w: 430 }),
        },
        {
          req: reqLink(),
          toP1: toPod('pod1', -10),
          toP2: toPod('pod2', 0),
          toP3: toPod('pod3', 10, { style: 'off', label: 'withheld', labelAt: 0.56 }),
          probe3: probeLink('pod3', { label: 'startup', tone: 'amber' }),
          db1: dbLink('pod1', -10),
          db2: dbLink('pod2', 0, { label: 'SQL', labelAt: 0.45 }),
        },
        [
          { path: ['req'], kind: 'http', bounce: true, back: 'ack', rate: 1.5 },
          { paths: [['toP1', 'db1'], ['toP2', 'db2']], kind: 'http', bounce: true, back: 'ack', rate: 1.5 },
          { path: ['probe3'], kind: 'probe', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'DB probe trap',
      chapter: 'problem',
      title: 'Checking a shared database in livenessProbe crashes every Pod',
      body: [
        'An engineer wires <code>/healthz</code> to query <code>Orders DB</code>. Later, <code>Orders DB</code> stalls for 30 s during a failover.',
        'Every <code>Checkout</code> Pod fails three liveness checks together (<code>3 × 10 s = 30 s</code>). <code>kubelet</code> kills and restarts all three replicas at once.',
        'Ready endpoints drop to 0, traffic errors hit 100%, and total restarts jump from 1 to 4 while Pods slam the recovering database.',
      ],
      callout: {
        kind: 'warn',
        text: 'Never check external databases inside <code>livenessProbe</code>: restarting a healthy app Pod cannot fix a database outage and creates a reconnect storm.',
      },
      changes: [
        '+ Rule: probe local health in liveness panel',
        '− startupProbe vs slow cold boot (45 s) panel',
        '~ Orders DB stalls 30 s and every Pod fails /healthz',
        '~ Ready endpoints 2 → 0',
        '~ Traffic errors 0 → 100%',
        '~ Liveness restarts 1 → 4',
      ],
      metrics: { endpoints: { v: 0, tone: 'bad' }, errors: { v: 100, tone: 'bad' }, restarts: { v: 4, tone: 'bad' }, grace: null },
      scene: scene(
        {
          storefront: storefront(),
          svc: svc({ tone: 'red', sub: '0 endpoints ready' }),
          kubelet: kubelet({ tone: 'red', sub: 'restarting all 3' }),
          podsZone: podsZone({ tone: 'red', sub: 'cascade' }),
          pod1: pod(82, 'checkout-1', { tone: 'red', state: 'down', sub: 'restarting', tags: [tag('liveness fail', 'red')] }),
          pod2: pod(186, 'checkout-2', { tone: 'red', state: 'down', sub: 'restarting', tags: [tag('liveness fail', 'red')] }),
          pod3: pod(290, 'checkout-3', { tone: 'red', state: 'down', sub: 'restarting', tags: [tag('liveness fail', 'red')] }),
          ordersDb: ordersDb({ tone: 'red', state: 'hot', sub: '30s stall', tags: [tag('DB unreachable', 'red')] }),
          cascadePanel: panel(400, 434, 'Rule: probe local health in liveness', [
            '! DB in /healthz → all Pods restart',
            '+ liveness: check local process only',
            '+ readiness: gate traffic if DB fails',
          ], { w: 430 }),
        },
        {
          req: reqLink({ style: 'fail', label: '503' }),
          k1: link('kubelet', 'pod1', { fromSide: 'r', toSide: 'l', fromShift: -10, mid: 0.45, tone: 'red' }),
          k2: link('kubelet', 'pod2', { fromSide: 'r', toSide: 'l', mid: 0.45, tone: 'red' }),
          k3: link('kubelet', 'pod3', { fromSide: 'r', toSide: 'l', fromShift: 10, mid: 0.45, label: 'kill ×3', labelAt: 0.36, tone: 'red' }),
          db1: dbLink('pod1', -10, { style: 'fail' }),
          db2: dbLink('pod2', 0, { style: 'fail' }),
          db3: dbLink('pod3', 10, { style: 'fail', label: 'DB err', labelAt: 0.28 }),
        },
        [
          { path: ['req'], kind: 'fail', rate: 1.2 },
          { paths: [['k1'], ['k2'], ['k3']], kind: 'meta', rate: 1.5 },
          { paths: [['db1'], ['db2'], ['db3']], kind: 'fail', rate: 1.5 },
        ],
      ),
    },
    {
      short: 'SIGTERM race',
      chapter: 'problem',
      title: 'Terminating Pods get SIGTERM before nodes drop their IP',
      body: [
        'After moving the DB check out of <code>/healthz</code>, Harbor Shop rolls an update and begins terminating <code>checkout-3</code>.',
        '<code>kubelet</code> sends <span class="term">SIGTERM</span>, the Linux termination signal asking a container process to shut down, while <code>EndpointSlice</code> updates still travel to every node’s <code>kube-proxy</code>.',
        '<code>checkout-3</code> closes its port on <code>SIGTERM</code> at once instead of using <code>terminationGracePeriodSeconds</code> (default 30 s), causing 4% errors (illustrative) on lagging nodes.',
      ],
      callout: {
        kind: 'warn',
        text: '<code>kubelet</code> termination and cluster-wide endpoint removal happen in parallel, not one after the other.',
      },
      changes: [
        '+ Shutdown race (parallel paths) panel',
        '− Rule: probe local health in liveness panel',
        '~ Orders DB recovered; checkout-1 and checkout-2 ready',
        '~ checkout-3 gets SIGTERM before EndpointSlice propagates',
        '~ Ready endpoints 0 → 2',
        '~ Traffic errors 100 → 4%',
        '~ Shutdown delay set to 30 s',
      ],
      metrics: { endpoints: 2, errors: { v: 4, tone: 'bad' }, restarts: 4, grace: 30 },
      scene: scene(
        {
          storefront: storefront(),
          svc: svc({ sub: 'kube-proxy lagging' }),
          kubelet: kubelet({ sub: 'sends SIGTERM' }),
          podsZone: podsZone({ sub: 'rolling' }),
          pod1: pod(82, 'checkout-1', { sub: 'v3 · Running', tags: [tag('Ready', 'green')] }),
          pod2: pod(186, 'checkout-2', { sub: 'v3 · Running', tags: [tag('Ready', 'green')] }),
          pod3: pod(290, 'checkout-3', { tone: 'red', state: 'down', sub: 'Terminating · shut', tags: [tag('conn refused', 'red')] }),
          ordersDb: ordersDb(),
          racePanel: panel(400, 434, 'Shutdown race (parallel paths)', [
            '> kubelet: sends SIGTERM at t = 0 s',
            '! EndpointSlice: ~1–2 s to propagate',
            '! stale packets hit closed port (4%)',
          ], { w: 430 }),
        },
        {
          req: reqLink(),
          toP1: toPod('pod1', -10),
          toP2: toPod('pod2', 0),
          toP3: toPod('pod3', 10, { style: 'fail', label: 'stale', labelAt: 0.56 }),
          probe3: probeLink('pod3', { label: 'SIGTERM', tone: 'amber' }),
          db1: dbLink('pod1', -10),
          db2: dbLink('pod2', 0, { label: 'SQL', labelAt: 0.45 }),
        },
        [
          { path: ['req'], kind: 'http', bounce: true, back: 'ack', rate: 1.5 },
          { paths: [['toP1', 'db1'], ['toP2', 'db2']], kind: 'http', bounce: true, back: 'ack', rate: 1.5 },
          { path: ['toP3'], kind: 'fail', rate: 0.6 },
          { path: ['probe3'], kind: 'meta', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'preStop',
      chapter: 'solution',
      title: 'preStop holds the port open for graceful shutdown',
      body: [
        'Harbor Shop achieves <span class="term">graceful shutdown</span>, draining in-flight requests without dropping new traffic during Pod termination.',
        'A <span class="term">preStop</span> hook runs before <code>SIGTERM</code> arrives, here running <code>sleep 5</code> so <code>checkout-3</code> stays listening while endpoints update.',
        'Once those 5 s pass, <code>kubelet</code> sends <code>SIGTERM</code>. The Pod drains remaining requests inside <code>terminationGracePeriodSeconds</code> (default 30 s). Traffic errors stay at 0%.',
      ],
      callout: {
        kind: 'insight',
        text: '<code>preStop</code> and <code>SIGTERM</code> share the same <code>terminationGracePeriodSeconds</code> clock; a 5 s <code>preStop</code> leaves 25 s for draining.',
      },
      changes: [
        '+ preStop + graceful shutdown (30 s budget) panel',
        '− Shutdown race (parallel paths) panel',
        '~ kubelet runs preStop (sleep 5) before SIGTERM',
        '~ EndpointSlice propagation drops checkout-3 IP on all nodes',
        '~ Traffic errors 4 → 0%',
      ],
      metrics: { endpoints: 2, errors: 0, restarts: 4, grace: 30 },
      scene: scene(
        {
          storefront: storefront(),
          svc: svc({ sub: '2 endpoints' }),
          kubelet: kubelet({ sub: 'preStop → SIGTERM' }),
          podsZone: podsZone({ sub: 'draining' }),
          pod1: pod(82, 'checkout-1', { sub: 'v3 · Running', tags: [tag('Ready', 'green')] }),
          pod2: pod(186, 'checkout-2', { sub: 'v3 · Running', tags: [tag('Ready', 'green')] }),
          pod3: pod(290, 'checkout-3', { tone: 'amber', sub: 'draining · 0 drops', tags: [tag('preStop 5s', 'teal')] }),
          ordersDb: ordersDb(),
          preStopPanel: panel(400, 434, 'preStop + graceful shutdown (30 s budget)', [
            '+ t=0s  preStop sleep 5 (port stays open)',
            '+ t=2s  EndpointSlice updates all nodes',
            '+ t=5s  SIGTERM → drain in 25 s left',
          ], { w: 430 }),
        },
        {
          req: reqLink(),
          toP1: toPod('pod1', -10),
          toP2: toPod('pod2', 0),
          toP3: toPod('pod3', 10, { style: 'off', label: 'removed', labelAt: 0.56 }),
          probe3: probeLink('pod3', { label: 'preStop 5s', tone: 'teal' }),
          db1: dbLink('pod1', -10),
          db2: dbLink('pod2', 0, { label: 'SQL', labelAt: 0.45 }),
        },
        [
          { path: ['req'], kind: 'http', bounce: true, back: 'ack', rate: 1.5 },
          { paths: [['toP1', 'db1'], ['toP2', 'db2']], kind: 'http', bounce: true, back: 'ack', rate: 1.5 },
          { path: ['probe3'], kind: 'meta', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'SIGKILL cap',
      chapter: 'tradeoff',
      title: 'Exceeding terminationGracePeriodSeconds triggers SIGKILL',
      body: [
        'The default 30 s window caps <code>preStop</code> and request draining combined. With a 5 s <code>preStop</code> and a 45 s WebSocket drain, <code>5 s + 45 s = 50 s</code> exceeds the limit.',
        'If draining runs past 30 s, <code>kubelet</code> sends <span class="term">SIGKILL</span>, a forced Linux kernel kill signal that terminates the process immediately.',
        '<code>SIGKILL</code> ends the container with exit code <code>137</code> (<code>128 + 9</code>), snapping streams mid-flight. Raise <code>terminationGracePeriodSeconds</code> to 90 s for long drains, accepting slower scale-downs and node drains.',
      ],
      callout: {
        kind: 'tip',
        text: 'Exiting cleanly on <code>SIGTERM</code> ends the Pod early; Kubernetes never waits the rest of the 90 s if draining finishes in 10 s.',
      },
      changes: [
        '+ SIGKILL ceiling vs raised grace period panel',
        '− preStop + graceful shutdown (30 s budget) panel',
        '~ checkout-3 raised to 90 s grace for 45 s WebSocket drains',
        '~ Shutdown delay 30 → 90 s',
      ],
      metrics: { endpoints: 2, errors: 0, restarts: 4, grace: 90 },
      scene: steadyStep9Scene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'What probes and graceful shutdown guarantee',
      body: [
        `<ul class="takeaways">
          <li><b>readinessProbe</b> gates Service traffic via <code>EndpointSlice</code> without restarting the container.</li>
          <li><b>livenessProbe</b> restarts wedged containers after <code>failureThreshold</code> fails; check local process health only, never external DBs.</li>
          <li><b>startupProbe</b> gives slow cold boots extra budget while holding back liveness and readiness checks.</li>
          <li><b>preStop</b> (such as <code>sleep 5</code>) keeps the listener open while <code>EndpointSlice</code> and <code>kube-proxy</code> update across nodes.</li>
          <li><b>preStop</b> and <b>SIGTERM</b> share <code>terminationGracePeriodSeconds</code> (default <code>30 s</code>); raise it for long drains to avoid <b>SIGKILL</b> (exit code <code>137</code>).</li>
        </ul>`,
      ],
      callout: {
        kind: 'next',
        text: 'Next up: <b>DaemonSets, Jobs &amp; CronJobs</b>. How Kubernetes runs one agent per node and schedules finite or recurring batch work.',
      },
      metrics: { endpoints: 2, errors: 0, restarts: 4, grace: 90 },
      scene: steadyStep9Scene,
    },
  ],
};
