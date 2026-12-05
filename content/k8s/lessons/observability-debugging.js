import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// The cast: Storefront calling the checkout Service, the on-call engineer's kubectl talking to
// kube-apiserver, three failing prod Pods (Checkout, Billing, Fulfillment), and from step 9 the
// observability stack (Prometheus, kube-state-metrics, a node log agent). Every step changes only what differs.
const storefront = (o = {}) => box(96, 80, 'Storefront', { icon: 'cart', tone: 'orange', sub: 'web · HTTP', w: 150, ...o });
const svc = (o = {}) => box(96, 200, 'checkout Service', { icon: 'split', tone: 'blue', sub: 'EndpointSlice', w: 172, ...o });

const nsZone = (o = {}) => zone(330, 192, 200, 330, 'prod namespace', { tone: 'slate', ...o });
const chk = (o = {}, name = 'checkout-7f9c') => box(330, 90, name, { icon: 'service', tone: 'blue', w: 176, h: 54, ...o });
const bil = (o = {}, name = 'billing-5b7x') => box(330, 192, name, { icon: 'card', tone: 'green', w: 176, h: 54, ...o });
const ful = (o = {}, name = 'fulfillment-8d2q') => box(330, 294, name, { icon: 'truck', tone: 'teal', w: 176, h: 54, ...o });

// Right column: what the on-call engineer looks through. kubectl → kube-apiserver in steps 1–8,
// the observability stack from step 9.
const kubectl = (o = {}) => box(700, 80, 'kubectl', { icon: 'code', tone: 'slate', sub: 'on-call', w: 172, ...o });
const api = (o = {}) => box(700, 220, 'kube-apiserver', { icon: 'controller', tone: 'blue', sub: 'Events · 1h TTL', w: 172, ...o });
const prom = (o = {}) => box(700, 90, 'Prometheus', { icon: 'chart', tone: 'pink', sub: 'scrapes · 15d', w: 186, ...o });
const ksm = (o = {}) => box(700, 192, 'kube-state-metrics', { icon: 'chart', tone: 'pink', sub: 'object state', w: 186, ...o });
const agent = (o = {}) => box(700, 294, 'Log agent', { icon: 'file', tone: 'pink', sub: 'DaemonSet', w: 186, ...o });

const out = (title, lines) => panel(400, 434, title, lines, { w: 560 });

const reqLink = (o = {}) => link('storefront', 'svc', { fromSide: 'b', toSide: 't', label: 'HTTP', tone: 'blue', ...o });
const toChk = (o = {}) => link('svc', 'chk', { fromSide: 'r', toSide: 'l', tone: 'blue', ...o });
const calls = (o = {}) => link('chk', 'bil', { fromSide: 'b', toSide: 't', tone: 'blue', ...o });
const kq = (o = {}) => link('kubectl', 'api', { fromSide: 'b', toSide: 't', tone: 'slate', ...o });
const aq = (to, o = {}) => link('api', to, { fromSide: 'l', toSide: 'r', tone: 'slate', ...o });
const scrape = (o = {}) => link('chk', 'prom', { fromSide: 'r', toSide: 'l', label: '/metrics', tone: 'pink', ...o });
const ksmLink = (o = {}) => link('ksm', 'prom', { fromSide: 't', toSide: 'b', tone: 'pink', ...o });
const ship = (o = {}) => link('ful', 'agent', { fromSide: 'r', toSide: 'l', label: 'stdout', tone: 'pink', ...o });

const okPods = {
  chk: chk({ sub: 'Running · Ready', tags: [tag('restarts 0', 'green')] }),
  bil: bil({ sub: 'Running · Ready' }),
  ful: ful({ sub: 'Running · Ready' }),
};
const laterPods = { ...okPods, ful: ful({ sub: 'Running · Ready' }, 'fulfillment-9k2x') };

const tunedScene = scene(
  {
    storefront: storefront(),
    svc: svc({ sub: 'endpoints ready' }),
    nsZone: nsZone(),
    ...laterPods,
    prom: prom({ sub: 'burn rate · 1 alert' }),
    ksm: ksm(),
    agent: agent(),
    alertPanel: out('Alert on symptoms and sustained states', [
      '+ checkout 5xx burn rate high (long + short window)',
      '+ CrashLoopBackOff for: 15m  (KubePodCrashLooping)',
      '+ Ready condition false for: 15m (KubePodNotReady)',
      '# single restarts → dashboard, not a page',
    ]),
  },
  {
    req: reqLink(),
    toChk: toChk(),
    calls: calls(),
    scrape: scrape(),
    ksmLink: ksmLink(),
    ship: ship(),
  },
  [
    { paths: [['req', 'toChk', 'calls']], kind: 'http', bounce: true, back: 'ack', rate: 1.4 },
    { path: ['-scrape'], kind: 'fetch', bounce: true, back: 'record', rate: 0.6 },
    { path: ['ksmLink'], kind: 'record', rate: 0.5 },
    { path: ['ship'], kind: 'record', rate: 0.8 },
  ],
);

export default {
  id: 'observability-debugging',
  title: 'Logs, Prometheus Metrics & Pod Debugging',
  summary: 'Triage Pending, ImagePullBackOff and CrashLoopBackOff Pods, debug shell-less images, alert on what matters.',
  minutes: 12,
  level: 'intermediate',
  checks: { ignore: ['term-before-definition@step 1', 'long-text@step 10'] },
  metrics: [
    { key: 'triageMin', label: 'Triage time', unit: 'min', better: 'lower' },
    { key: 'alerts', label: 'Firing alerts' },
    { key: 'failing', label: 'Failing pods', better: 'lower' },
    { key: 'cause', label: 'Root cause' },
  ],
  legend: [
    ['http', 'HTTP traffic'],
    ['ack', 'response'],
    ['query', 'kubectl request'],
    ['fail', 'error'],
    ['fetch', 'scrape'],
    ['record', 'log line / metric'],
  ],
  goals: [
    { text: 'Read Events to explain a Pending or ImagePullBackOff Pod', step: 2 },
    { text: 'Find why a container crash-loops with logs --previous and Last State', step: 4 },
    { text: 'Spot a Service with Running Pods but an empty EndpointSlice', step: 5 },
    { text: 'Debug a distroless Pod with an ephemeral container', step: 7 },
    { text: 'Keep logs and metrics after Pods and Events are gone', step: 9 },
    { text: 'Alert on sustained symptoms instead of single restarts', step: 11 },
  ],
  quiz: [
    {
      q: '<code>checkout</code> shows <code>Running</code> with 4 restarts. <code>kubectl logs</code> prints only <code>listening on :8080</code>. Where is the crash message?',
      options: [
        'In the Pod’s Events, under the BackOff reason line',
        'In the previous container: kubectl logs --previous',
        'Nowhere: a restarted container keeps no old output',
      ],
      answer: 1,
      why: 'Plain <code>kubectl logs</code> reads the current container, which has just restarted and looks healthy. <code>--previous</code> reads the last terminated instance, and <code>describe</code> shows its <code>Last State</code> reason and exit code. Events only say a back-off happened, not why.',
    },
    {
      q: 'A new <code>fulfillment</code> Pod has been <code>Pending</code> for 20 minutes with no container logs. What do you check first?',
      options: [
        'kubectl logs, to read the scheduler’s message in the Pod',
        'The kubelet log on the node the Pod was assigned to',
        'kubectl describe pod: the FailedScheduling Event says why',
      ],
      answer: 2,
      why: 'A <code>Pending</code> Pod has no node and no container, so there are no logs. The scheduler records a <code>FailedScheduling</code> Event such as <code>0/3 nodes are available: 3 Insufficient memory.</code>, kept for one hour by default.',
    },
    {
      q: 'Every <code>checkout</code> Pod is <code>Running</code> and <code>Ready</code>, yet Storefront gets <code>Connection refused</code> from the Service. What is the likeliest cause?',
      options: [
        'The Service selector matches no Pods, so its EndpointSlice is empty',
        'The Pods are in CrashLoopBackOff between their probe checks',
        'kube-apiserver dropped the Service after the Events expired',
      ],
      answer: 0,
      why: 'A Service routes only to the Pods its selector matches and that are ready. <code>kubectl get endpointslices -l kubernetes.io/service-name=checkout</code> showing no endpoints points at a selector typo (or failing readiness), not at the Pods.',
    },
    {
      q: '<code>checkout</code> runs a distroless image and <code>kubectl exec -- sh</code> fails. Why does <code>kubectl debug --image=busybox:1.36 --target=checkout</code> still let you test its network path to Billing?',
      options: [
        'It restarts the Pod from a copy of the image that has a shell',
        'The ephemeral container joins the running Pod’s network namespace',
        'It opens an SSH session onto the node that runs the Pod',
      ],
      answer: 1,
      why: 'An ephemeral container is added to the existing Pod without a restart, so it shares the Pod’s IP and network namespace; <code>--target</code> also shares the app container’s process namespace so <code>ps</code> sees it. The image stays unchanged.',
    },
    {
      q: 'Harbor Shop pages on any increase of <code>kube_pod_container_status_restarts_total</code> and gets 9 pages a night. Which change keeps real outages paging?',
      options: [
        'Raise the scrape interval so short restarts are not seen',
        'Page on checkout error-budget burn and on states lasting 15 min',
        'Drop kube-state-metrics and watch Events with kubectl instead',
      ],
      answer: 1,
      why: 'Single restarts are often harmless (a rollout, one OOM). Paging on shopper-facing symptoms (SLO burn rate) and on sustained states such as <code>CrashLoopBackOff</code> for 15 minutes keeps signal and drops noise. Events expire after an hour and are no alerting system.',
    },
  ],
  steps: [
    {
      short: 'Bad release',
      chapter: 'setup',
      title: 'Three services fail after one release day',
      body: [
        'Shoppers report failed checkouts before any alert fires. <code>kubectl get pods -n prod</code> shows three Pods stuck in three different states.',
        'The on-call engineer restarts Pods and redeploys at random. Finding the cause takes 40 minutes (times, sizes and counts in this lesson are illustrative).',
        'A faster habit is <span class="term">triage</span>: a fixed order of checks that narrows the cause. Read the <code>STATUS</code>, then the Pod’s <span class="term">Events</span>, then its logs, then the Service’s endpoints. Events are short API records of what a component did or failed to do.',
      ],
      callout: {
        kind: 'insight',
        text: 'Each <code>STATUS</code> points to a different layer: <code>Pending</code> is the scheduler, <code>ImagePullBackOff</code> the registry, <code>CrashLoopBackOff</code> your code or config.',
      },
      metrics: { triageMin: { v: 40, tone: 'bad' }, alerts: 0, failing: { v: 3, tone: 'bad' }, cause: 'unknown' },
      scene: scene(
        {
          storefront: storefront(),
          svc: svc({ tone: 'red', sub: '0 ready endpoints' }),
          kubectl: kubectl({ sub: 'get pods' }),
          api: api(),
          nsZone: nsZone(),
          chk: chk({ tone: 'red', state: 'down', sub: 'CrashLoopBackOff', tags: [tag('0/1 · restarts 6', 'red')] }, 'checkout-5d8b'),
          bil: bil({ tone: 'red', state: 'down', sub: 'ImagePullBackOff', tags: [tag('0/1', 'red')] }, 'billing-7c9f'),
          ful: ful({ tone: 'amber', sub: 'Pending', tags: [tag('no node yet', 'amber')] }, 'fulfillment-6f4c'),
          getPanel: out('kubectl get pods -n prod', [
            '# NAME              READY  STATUS',
            '! checkout-5d8b     0/1    CrashLoopBackOff',
            '! billing-7c9f      0/1    ImagePullBackOff',
            '! fulfillment-6f4c  0/1    Pending',
          ]),
        },
        {
          req: reqLink({ style: 'fail', label: '503' }),
          kq: kq({ label: 'get pods' }),
        },
        [
          { path: ['req'], kind: 'fail', rate: 1.2 },
          { path: ['kq'], kind: 'query', bounce: true, back: 'ack', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Pending',
      chapter: 'technique',
      title: 'A Pending Pod has no logs, so read its Events',
      body: [
        '<code>Pending</code> means the scheduler found no node for the Pod, so no container exists and <code>kubectl logs</code> has nothing to show.',
        '<code>kubectl describe pod fulfillment-6f4c</code> lists the Pod’s Events. The scheduler wrote <code>FailedScheduling</code>: the release raised <code>requests.memory</code> to 12Gi, more than any 8 GiB node holds.',
        'Other messages name other causes: <code>didn’t match Pod’s node affinity/selector</code>, or <code>pod has unbound immediate PersistentVolumeClaims</code>. Restoring a 1Gi request rolls out a new Pod that schedules at once.',
      ],
      callout: {
        kind: 'warn',
        text: 'Events are deleted after one hour (<code>kube-apiserver --event-ttl</code>, default <code>1h0m0s</code>). Read them while the failure is fresh.',
      },
      changes: [
        '+ Events: kubectl describe pod fulfillment-6f4c panel',
        '− kubectl get pods -n prod panel',
        '~ kubectl describes fulfillment-6f4c through kube-apiserver',
        '~ fulfillment request 12Gi → 1Gi, new Pod fulfillment-8d2q Running',
        '~ Failing pods 3 → 2',
        '~ Triage time 40 → 3 min',
        '~ Root cause unknown → no memory',
      ],
      metrics: { triageMin: 3, alerts: 0, failing: { v: 2, tone: 'bad' }, cause: 'no memory' },
      scene: scene(
        {
          storefront: storefront(),
          svc: svc({ tone: 'red', sub: '0 ready endpoints' }),
          kubectl: kubectl({ sub: 'describe pod' }),
          api: api(),
          nsZone: nsZone(),
          chk: chk({ tone: 'red', state: 'down', sub: 'CrashLoopBackOff', tags: [tag('0/1 · restarts 6', 'red')] }, 'checkout-5d8b'),
          bil: bil({ tone: 'red', state: 'down', sub: 'ImagePullBackOff', tags: [tag('0/1', 'red')] }, 'billing-7c9f'),
          ful: ful({ sub: 'Running · 1Gi', tags: [tag('scheduled', 'green')] }),
          eventsPanel: out('Events: kubectl describe pod fulfillment-6f4c', [
            '! Warning  FailedScheduling  default-scheduler',
            '! 0/3 nodes are available: 3 Insufficient memory.',
            '# or: didn’t match node affinity/selector',
            '# or: pod has unbound immediate PVCs',
          ]),
        },
        {
          req: reqLink({ style: 'fail', label: '503' }),
          kq: kq({ label: 'describe' }),
          aq: aq('ful', { label: 'Events' }),
        },
        [
          { path: ['req'], kind: 'fail', rate: 1.2 },
          { path: ['kq', 'aq'], kind: 'query', bounce: true, back: 'record', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Pull backoff',
      chapter: 'technique',
      title: 'ImagePullBackOff: the Event quotes the registry’s answer',
      body: [
        '<code>billing-7c9f</code> was scheduled, but the node cannot fetch its image. The kubelet reports <code>ErrImagePull</code>, then waits and retries; the waiting state is <code>ImagePullBackOff</code>, with the delay growing to a 300 s cap.',
        'The <code>Failed</code> Event carries the registry’s reply. <code>not found</code> means a wrong name or tag: here <code>billing:1.42</code> instead of <code>1.4.2</code>. An auth error (<code>failed to authorize</code>, or Docker Hub’s <code>pull access denied</code>) means a private registry with no <code>imagePullSecrets</code> or node registry role.',
        'Fixing the tag in the Deployment rolls out a Pod that pulls cleanly.',
      ],
      callout: {
        kind: 'tip',
        text: 'Read the whole <code>Failed to pull image</code> line: “not found” and “failed to authorize” need different fixes, and <code>STATUS</code> shows neither.',
      },
      changes: [
        '+ Events: kubectl describe pod billing-7c9f panel',
        '− Events: kubectl describe pod fulfillment-6f4c panel',
        '~ kubectl describes billing-7c9f',
        '~ billing image tag 1.42 → 1.4.2, new Pod billing-5b7x Running',
        '~ Failing pods 2 → 1',
        '~ Triage time 3 → 2 min',
        '~ Root cause no memory → tag typo',
      ],
      metrics: { triageMin: 2, alerts: 0, failing: { v: 1, tone: 'bad' }, cause: 'tag typo' },
      scene: scene(
        {
          storefront: storefront(),
          svc: svc({ tone: 'red', sub: '0 ready endpoints' }),
          kubectl: kubectl({ sub: 'describe pod' }),
          api: api(),
          nsZone: nsZone(),
          chk: chk({ tone: 'red', state: 'down', sub: 'CrashLoopBackOff', tags: [tag('0/1 · restarts 6', 'red')] }, 'checkout-5d8b'),
          bil: bil({ sub: 'Running · 1.4.2', tags: [tag('pulled', 'green')] }),
          ful: ful({ sub: 'Running · Ready' }),
          pullPanel: out('Events: kubectl describe pod billing-7c9f', [
            '! Failed  Failed to pull image "…/billing:1.42":',
            '!         … billing:1.42: not found',
            '! Failed  Error: ErrImagePull → ImagePullBackOff',
            '# private repo, no pull secret: failed to authorize',
          ]),
        },
        {
          req: reqLink({ style: 'fail', label: '503' }),
          kq: kq({ label: 'describe' }),
          aq: aq('bil', { label: 'Events' }),
        },
        [
          { path: ['req'], kind: 'fail', rate: 1.2 },
          { path: ['kq', 'aq'], kind: 'query', bounce: true, back: 'record', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Crash loop',
      chapter: 'problem',
      title: 'CrashLoopBackOff: the crash is in the previous container',
      body: [
        '<code>checkout-5d8b</code> boots, logs <code>listening on :8080</code>, then panics seconds later. The kubelet restarts it after 10 s, 20 s, 40 s, doubling to a 5-minute cap by default. <span class="term">CrashLoopBackOff</span> is the wait between restarts.',
        'Once a restarted container is up, plain <code>kubectl logs</code> reads it, and it looks fine. <code>kubectl logs --previous</code> reads the one that died: <code>panic: PAYMENT_URL not set</code>. <code>describe</code> shows its <code>Last State</code>: <code>Error</code>, <code>Exit Code: 2</code>.',
        'Adding the missing variable rolls out <code>checkout-7f9c</code>, which stays up.',
      ],
      callout: {
        kind: 'tip',
        text: 'If <code>Last State</code> says <code>OOMKilled</code> with exit code 137, the logs just stop. The kernel killed the process at its memory limit (see <b>Requests, Limits &amp; Pod QoS</b>).',
      },
      changes: [
        '+ Current container vs the one that crashed panel',
        '− Events: kubectl describe pod billing-7c9f panel',
        '~ kubectl reads checkout-5d8b logs (current and previous)',
        '~ checkout gets PAYMENT_URL, new Pod checkout-7f9c stays Running',
        '~ Failing pods 1 → 0',
        '~ Triage time 2 → 6 min',
        '~ Root cause tag typo → env unset',
      ],
      metrics: { triageMin: 6, alerts: 0, failing: 0, cause: 'env unset' },
      scene: scene(
        {
          storefront: storefront(),
          svc: svc({ tone: 'red', sub: '0 ready endpoints' }),
          kubectl: kubectl({ sub: 'logs --previous' }),
          api: api({ sub: 'pods/log' }),
          nsZone: nsZone(),
          chk: chk({ sub: 'Running · env fixed', tags: [tag('was: exit 2 · back-off', 'amber')] }),
          bil: bil({ sub: 'Running · Ready' }),
          ful: ful({ sub: 'Running · Ready' }),
          logsPanel: out('Current container vs the one that crashed', [
            '> kubectl logs checkout-5d8b',
            '  listening on :8080',
            '> kubectl logs checkout-5d8b --previous',
            '! panic: PAYMENT_URL not set',
            '# Last State: Terminated · Reason: Error · Exit Code: 2',
          ]),
        },
        {
          req: reqLink({ style: 'fail', label: '503' }),
          kq: kq({ label: 'logs' }),
          aq: aq('chk', { label: '--previous' }),
        },
        [
          { path: ['req'], kind: 'fail', rate: 1.2 },
          { path: ['kq', 'aq'], kind: 'query', bounce: true, back: 'record', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Empty slice',
      chapter: 'problem',
      title: 'All Pods are Running, yet the Service refuses connections',
      body: [
        'Every Pod is <code>Running</code> and <code>Ready</code>, but Storefront still gets <code>Connection refused</code> from the checkout Service. Pod status cannot explain it: check what the Service routes to.',
        '<code>kubectl get endpointslices -l kubernetes.io/service-name=checkout</code> shows no endpoints. <code>describe svc</code> reveals the release’s selector <code>app: checkuot</code>, which matches no Pod. (A failing <code>readinessProbe</code> looks similar, but its endpoints appear with <code>ready: false</code>.)',
        'Fixing the selector fills the slice and traffic flows.',
      ],
      callout: {
        kind: 'insight',
        text: 'A Service with no ready endpoints answers <code>Connection refused</code> on its ClusterIP: the Pods are fine, the wiring is not.',
      },
      changes: [
        '+ Running Pods, empty EndpointSlice panel',
        '− Current container vs the one that crashed panel',
        '~ kubectl reads checkout EndpointSlice',
        '~ Service selector checkuot → checkout, endpoints filled',
        '~ Triage time 6 → 10 min',
        '~ Root cause env unset → selector typo',
      ],
      metrics: { triageMin: 10, alerts: 0, failing: 0, cause: 'selector typo' },
      scene: scene(
        {
          storefront: storefront(),
          svc: svc({ tone: 'red', sub: 'app: checkuot', tags: [tag('0 endpoints', 'red')] }),
          kubectl: kubectl({ sub: 'get endpointslices' }),
          api: api(),
          nsZone: nsZone(),
          ...okPods,
          slicePanel: out('Running Pods, empty EndpointSlice', [
            '> kubectl get endpointslices -l kubernetes.io/service-name=checkout',
            '! checkout-btr52  IPv4  PORTS <unset>  ENDPOINTS <unset>',
            '! Service selector: app=checkuot (Pods: app=checkout)',
            '+ fix selector → slice lists the Checkout Pod IPs',
          ]),
        },
        {
          req: reqLink({ label: 'refused', tone: 'red' }),
          toChk: toChk({ style: 'off', label: 'no match' }),
          kq: kq({ label: 'slices' }),
        },
        [
          { path: ['req'], kind: 'fail', rate: 1.2 },
          { path: ['kq'], kind: 'query', bounce: true, back: 'record', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'No shell',
      chapter: 'problem',
      title: 'Checkout cannot reach Billing, and its image has no shell',
      body: [
        'Shopper traffic reaches Checkout now, but its calls to Billing fail. Its logs say <code>dial tcp 10.43.136.155:8080: connect: connection refused</code>. Is it a policy, the billing Service, or Billing itself? The test has to run from inside Checkout’s own network.',
        'Checkout ships a <span class="term">distroless image</span>: only the app binary and its runtime files, no shell, <code>curl</code> or <code>nslookup</code>. That shrinks the attack surface, and <code>kubectl exec</code> has nothing to run.',
      ],
      callout: {
        kind: 'warn',
        text: 'Adding a shell to the production image to debug it undoes the hardening; rebuilding and redeploying also restarts the Pod you wanted to inspect.',
      },
      changes: [
        '+ kubectl exec -it checkout-7f9c -- sh panel',
        '− Running Pods, empty EndpointSlice panel',
        '~ Storefront traffic reaches checkout-7f9c',
        '~ checkout → billing calls fail',
        '~ Triage time 10 → 30 min',
        '~ Root cause selector typo → no shell',
      ],
      metrics: { triageMin: { v: 30, tone: 'bad' }, alerts: 0, failing: 0, cause: 'no shell' },
      scene: scene(
        {
          storefront: storefront(),
          svc: svc({ sub: 'endpoints ready' }),
          kubectl: kubectl({ tone: 'red', sub: 'exec fails' }),
          api: api({ sub: 'pods/exec' }),
          nsZone: nsZone(),
          chk: chk({ tone: 'amber', sub: 'distroless · no sh' }),
          bil: bil({ sub: 'Running · Ready' }),
          ful: ful({ sub: 'Running · Ready' }),
          execPanel: out('kubectl exec -it checkout-7f9c -- sh', [
            '! OCI runtime exec failed: exec failed: unable to',
            '! start container process: exec: "sh":',
            '! executable file not found in $PATH',
            '# image: app binary only, no sh, curl or nslookup',
          ]),
        },
        {
          req: reqLink(),
          toChk: toChk(),
          calls: calls({ style: 'fail' }),
          kq: kq({ label: 'exec', tone: 'red' }),
          aq: aq('chk', { style: 'fail' }),
        },
        [
          { path: ['req', 'toChk'], kind: 'http', bounce: true, back: 'ack', rate: 1.2 },
          { path: ['calls'], kind: 'fail', rate: 0.9 },
          { path: ['kq', 'aq'], kind: 'query', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'kubectl debug',
      chapter: 'solution',
      title: 'An ephemeral container brings the tools into the running Pod',
      body: [
        '<code>kubectl debug -it checkout-7f9c --image=busybox:1.36 --target=checkout</code> adds an <span class="term">ephemeral container</span> to the running Pod. It is a temporary container with no ports, probes or restarts, added through the <code>pods/ephemeralcontainers</code> subresource. The app keeps running; restarts stay at 0.',
        'It shares the Pod’s network, and <code>--target</code> also shares the app container’s processes. <code>nslookup billing</code> resolves, but connecting to <code>billing:8080</code> fails: the release’s <code>checkout-egress</code> NetworkPolicy allows only DNS. (k3s rejects it; many CNIs drop it, so it times out.) Adding an egress rule to Billing fixes it.',
      ],
      callout: {
        kind: 'tip',
        text: 'For node problems, <code>kubectl debug node/&lt;name&gt; -it --image=busybox:1.36</code> starts a Pod in the node’s network and PID namespaces with its filesystem at <code>/host</code>.',
      },
      changes: [
        '+ Inside Checkout’s network, no restart panel',
        '− kubectl exec -it checkout-7f9c -- sh panel',
        '~ busybox debugger joins checkout-7f9c without a restart',
        '~ checkout-egress allows billing:8080, calls succeed',
        '~ Triage time 30 → 5 min',
        '~ Root cause no shell → egress policy',
      ],
      metrics: { triageMin: 5, alerts: 0, failing: 0, cause: 'egress policy' },
      scene: scene(
        {
          storefront: storefront(),
          svc: svc({ sub: 'endpoints ready' }),
          kubectl: kubectl({ sub: 'debug --target' }),
          api: api({ sub: 'adds ephemeral' }),
          nsZone: nsZone(),
          chk: chk({ sub: 'Running · restarts 0', tags: [tag('+ debugger busybox', 'teal')] }),
          bil: bil({ sub: 'Running · Ready' }),
          ful: ful({ sub: 'Running · Ready' }),
          debugPanel: out('Inside Checkout’s network, no restart', [
            '> kubectl debug -it checkout-7f9c --image=busybox:1.36 --target=checkout',
            '+ nslookup billing → 10.43.136.155 (DNS fine)',
            '! wget billing:8080 → Connection refused',
            '# checkout-egress NetworkPolicy allowed port 53 only',
          ]),
        },
        {
          req: reqLink(),
          toChk: toChk(),
          calls: calls(),
          kq: kq({ label: 'debug' }),
          aq: aq('chk', { label: 'attach', tone: 'teal' }),
        },
        [
          { path: ['req', 'toChk', 'calls'], kind: 'http', bounce: true, back: 'ack', rate: 1.2 },
          { path: ['kq', 'aq'], kind: 'query', bounce: true, back: 'ack', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Evidence gone',
      chapter: 'problem',
      title: 'By morning, the Events and the logs are gone',
      body: [
        'At 03:10 Fulfillment crashed repeatedly. At 04:00 its node was drained, and a new Pod started on another node. At 09:00 the on-call engineer looks: the new Pod is healthy and knows nothing.',
        'The Events expired after one hour. The kubelet kept container logs only as files in <code>/var/log/pods</code> on the node, rotated at 10Mi and deleted with the Pod. <code>kubectl logs</code> on the old Pod returns <code>NotFound</code>.',
        '<code>kubectl</code> shows the cluster as it is now, not as it was at 03:10.',
      ],
      callout: {
        kind: 'warn',
        text: 'Logs and Events are kept in the cluster only for short-term debugging. Anything you need the next morning must leave the node.',
      },
      changes: [
        '+ 09:00, six hours after the crash panel',
        '− Inside Checkout’s network, no restart panel',
        '~ fulfillment-8d2q replaced by fulfillment-9k2x overnight, history lost',
        '~ Triage time 5 → 45 min',
        '~ Root cause egress policy → unknown',
      ],
      metrics: { triageMin: { v: 45, tone: 'bad' }, alerts: 0, failing: 0, cause: 'unknown' },
      scene: scene(
        {
          storefront: storefront(),
          svc: svc({ sub: 'endpoints ready' }),
          kubectl: kubectl({ sub: '09:00 · events' }),
          api: api({ sub: 'Events expired' }),
          nsZone: nsZone(),
          chk: chk({ sub: 'Running · Ready' }),
          bil: bil({ sub: 'Running · Ready' }),
          ful: ful({ tone: 'amber', sub: 'new Pod · 0 restarts', tags: [tag('03:10 crash? no trace', 'amber')] }, 'fulfillment-9k2x'),
          morningPanel: out('09:00, six hours after the crash', [
            '> kubectl events -n prod',
            '! No events found in prod namespace.',
            '> kubectl logs fulfillment-8d2q (the old Pod)',
            '! error: … pods "fulfillment-8d2q" not found',
          ]),
        },
        {
          req: reqLink(),
          toChk: toChk(),
          calls: calls(),
          kq: kq({ label: 'events' }),
          aq: aq('ful', { style: 'off', label: 'gone' }),
        },
        [
          { path: ['req', 'toChk', 'calls'], kind: 'http', bounce: true, back: 'ack', rate: 1.2 },
          { path: ['kq'], kind: 'query', bounce: true, back: 'fail', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Ship signals',
      chapter: 'solution',
      title: 'Ship logs and metrics off the node',
      body: [
        'Apps write structured JSON lines to <code>stdout</code>/<code>stderr</code>, never to files inside the container. A <span class="term">log agent</span>, a DaemonSet such as Fluent Bit or the OpenTelemetry Collector, tails <code>/var/log/pods</code> on every node and ships the lines to central storage.',
        '<span class="term">Prometheus</span> scrapes metrics on a schedule and keeps 15 days by default. It reads app <code>/metrics</code>, container usage from the kubelet’s cAdvisor, and <span class="term">kube-state-metrics</span>, which turns object state into series. Its last-terminated-reason series and cAdvisor’s memory working set show Fulfillment hit its memory limit at 03:10.',
      ],
      callout: {
        kind: 'insight',
        text: 'Logs say what the app thought; metrics say what the cluster saw. Keep both, labelled by namespace and Pod, outside the cluster.',
      },
      changes: [
        '+ Prometheus, kube-state-metrics and Log agent',
        '− kubectl and kube-apiserver',
        '+ Signals kept off the node panel',
        '− 09:00, six hours after the crash panel',
        '~ fulfillment root cause found in stored metrics',
        '~ Triage time 45 → 5 min',
        '~ Root cause unknown → OOM 137',
      ],
      metrics: { triageMin: 5, alerts: 0, failing: 0, cause: 'OOM 137' },
      scene: scene(
        {
          storefront: storefront(),
          svc: svc({ sub: 'endpoints ready' }),
          nsZone: nsZone(),
          chk: chk({ sub: 'Running · Ready' }),
          bil: bil({ sub: 'Running · Ready' }),
          ful: ful({ sub: 'Running · Ready', tags: [tag('03:10 OOMKilled', 'amber')] }, 'fulfillment-9k2x'),
          prom: prom(),
          ksm: ksm({ sub: 'Pod/Deploy state' }),
          agent: agent({ sub: 'DaemonSet · tails' }),
          shipPanel: out('Signals kept off the node', [
            '+ logs: JSON on stdout → node agent → log store',
            '+ kube-state-metrics: last_terminated_reason=OOMKilled',
            '+ cAdvisor: working set hit the 512Mi limit at 03:10',
            '# Prometheus local retention: 15d by default',
          ]),
        },
        {
          req: reqLink(),
          toChk: toChk(),
          calls: calls(),
          scrape: scrape(),
          ksmLink: ksmLink(),
          ship: ship(),
        },
        [
          { paths: [['req', 'toChk', 'calls']], kind: 'http', bounce: true, back: 'ack', rate: 1.2 },
          { path: ['-scrape'], kind: 'fetch', bounce: true, back: 'record', rate: 0.6 },
          { path: ['ksmLink'], kind: 'record', rate: 0.5 },
          { path: ['ship'], kind: 'record', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Alert noise',
      chapter: 'tradeoff',
      title: 'Paging on every restart buries the real alert',
      body: [
        'With metrics in hand, the team pages on any increase of <code>kube_pod_container_status_restarts_total</code> within 5 minutes. One night it fires 9 times (illustrative): a rollout, one OOM that recovered, a liveness blip.',
        'None of them hurt shoppers, so the on-call engineer starts muting the channel, and the next real outage pages into silence.',
      ],
      callout: {
        kind: 'warn',
        text: 'A restart is a cause, not a symptom. Kubernetes is built to absorb single failures; paging on each one turns self-healing into noise.',
      },
      changes: [
        '+ Restart alert rule panel',
        '− Signals kept off the node panel',
        '~ Prometheus fires on each restart',
        '~ Firing alerts 0 → 9',
        '~ Root cause OOM 137 → noise',
      ],
      metrics: { triageMin: 5, alerts: { v: 9, tone: 'bad' }, failing: 0, cause: 'noise' },
      scene: scene(
        {
          storefront: storefront(),
          svc: svc({ sub: 'endpoints ready' }),
          nsZone: nsZone(),
          chk: chk({ sub: 'Running · Ready', tags: [tag('1 restart · rollout', 'amber')] }),
          bil: bil({ sub: 'Running · Ready' }),
          ful: ful({ sub: 'Running · Ready', tags: [tag('1 OOM · recovered', 'amber')] }, 'fulfillment-9k2x'),
          prom: prom({ tone: 'red', state: 'hot', sub: 'restart rule · 9 pages' }),
          ksm: ksm(),
          agent: agent(),
          noisePanel: out('Alert: any restart in 5 minutes', [
            '! increase(kube_pod_container_status_restarts_total[5m]) > 0',
            '! fires on rollouts, single OOMs, probe blips',
            '! 9 pages, 0 shopper-facing errors',
          ]),
        },
        {
          req: reqLink(),
          toChk: toChk(),
          calls: calls(),
          scrape: scrape(),
          ksmLink: ksmLink(),
          ship: ship(),
        },
        [
          { paths: [['req', 'toChk', 'calls']], kind: 'http', bounce: true, back: 'ack', rate: 1.2 },
          { path: ['-scrape'], kind: 'fetch', bounce: true, back: 'record', rate: 0.6 },
          { path: ['ksmLink'], kind: 'record', rate: 0.5 },
          { path: ['ship'], kind: 'record', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Real alerts',
      chapter: 'solution',
      title: 'Alert on symptoms and on states that last',
      body: [
        'Page on what shoppers feel. An <span class="term">SLO burn rate</span> alert fires when checkout errors use up the month’s error budget too fast. It needs a long and a short window both burning: brief blips do not page, and it clears soon after a fix.',
        'For Kubernetes states, require them to last. The community kubernetes-mixin rules <code>KubePodCrashLooping</code> and <code>KubePodNotReady</code> fire only after 15 minutes in that state (<code>for: 15m</code>). Single restarts go to a dashboard. One alert fires, and it is real.',
      ],
      callout: {
        kind: 'tip',
        text: 'Every page should link a runbook that starts with the triage order: <code>STATUS</code> → Events → logs <code>--previous</code> → EndpointSlice → <code>kubectl debug</code>.',
      },
      changes: [
        '+ Alert on symptoms panel',
        '− Restart alert rule panel',
        '~ Prometheus pages on burn rate and 15-minute states',
        '~ Firing alerts 9 → 1',
        '~ Root cause noise → found fast',
      ],
      metrics: { triageMin: 5, alerts: 1, failing: 0, cause: 'found fast' },
      scene: tunedScene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'What a Kubernetes triage path gives you',
      body: [
        `<ul class="takeaways">
          <li><b>STATUS first</b>: <code>Pending</code> is scheduling, <code>ImagePullBackOff</code> the registry, <code>CrashLoopBackOff</code> the container.</li>
          <li><b>Events</b> (<code>kubectl describe</code>) explain scheduling and pull failures, but expire after one hour by default.</li>
          <li><b>logs --previous</b> and <code>Last State</code> show why the last container died; the current one has just restarted.</li>
          <li><b>Running Pods are not enough</b>: an empty EndpointSlice means the Service selector or readiness is wrong.</li>
          <li><b>kubectl debug</b> adds an ephemeral container to a running distroless Pod; ship logs and metrics off the node and page on lasting symptoms.</li>
        </ul>`,
      ],
      callout: {
        kind: 'next',
        text: 'Next up: <b>Node Drains, Skew Policy &amp; Zero-Downtime Upgrades</b>. How to upgrade the cluster underneath these Pods without dropping traffic.',
      },
      metrics: { triageMin: 5, alerts: 1, failing: 0, cause: 'found fast' },
      scene: tunedScene,
    },
  ],
};
