import { box, log, panel, link, tag, scene } from '../../../engine/kit.js';

// The cast: Shoppers send HTTP to Checkout (top row); Checkout's Pods are a row of slots
// that fills as replicas are added. metrics-server and the HPA sit below, the VPA and
// later KEDA on the right, with the Orders queue and Fulfillment top right in steps 9–11.
// Traffic numbers are illustrative: one Checkout Pod (request = limit = 500m) serves
// about 400 req/s at 100% of its CPU request.
const shoppers = (o = {}) => box(92, 84, 'Shoppers', { icon: 'users', tone: 'slate', sub: '800 req/s', w: 164, ...o });
const checkout = (o = {}) => box(352, 84, 'Checkout', { icon: 'service', tone: 'blue', sub: 'req = lim 500m CPU', w: 200, ...o });
const pods = (n, o = {}) => log(372, 170, 'Pods', { slots: 10, to: n, offsets: false, tone: 'blue', ...o });
const metricsServer = (o = {}) => box(110, 290, 'metrics-server', { icon: 'chart', tone: 'pink', sub: 'metrics.k8s.io', w: 172, ...o });
const hpa = (o = {}) => box(372, 290, 'HPA', { icon: 'controller', tone: 'blue', sub: 'autoscaling/v2 · 50%', w: 186, ...o });
const vpa = (o = {}) => box(682, 160, 'VPA', { icon: 'controller', tone: 'blue', sub: 'autoscaling.k8s.io/v1', w: 180, ...o });
const keda = (o = {}) => box(572, 300, 'KEDA', { icon: 'controller', tone: 'blue', sub: 'ScaledObject', w: 160, ...o });
const queue = (n, o = {}) => log(700, 66, 'orders queue', { slots: 4, to: n, offsets: false, tone: 'amber', labelAt: 'top', ...o });
const fulfillment = (o = {}) => box(700, 196, 'Fulfillment', { icon: 'truck', tone: 'teal', w: 170, ...o });
const side = (title, lines, o = {}) => panel(656, 150, title, lines, { w: 232, ...o });
const bottom = (title, lines, o = {}) => panel(400, 428, title, lines, { w: 680, ...o });

const traffic = (o = {}) => link('shoppers', 'checkout', { label: 'HTTP', ...o });
const scrape = (o = {}) => link('pods', 'ms', { fromSide: 'l', toSide: 't', label: 'kubelet stats', ...o });
const read = (o = {}) => link('ms', 'hpa', { label: 'CPU per Pod', ...o });
const scale = (o = {}) => link('hpa', 'pods', { fromSide: 't', toSide: 'b', label: 'scale', ...o });
const tune = (o = {}) => link('vpa', 'pods', { fromSide: 'l', toSide: 'r', label: 'requests', ...o });

const http = (rate) => ({ path: ['traffic'], kind: 'http', rate });
const scrapeFlow = { path: ['scrape', 'read'], kind: 'watch', rate: 0.6 };
const scaleFlow = (rate = 0.6) => ({ path: ['scale'], kind: 'meta', rate });

// The HPA loop at its steady size: metrics-server feeding the HPA, which owns the replica count.
const hpaNodes = (n, o = {}) => ({
  shoppers: shoppers(o.shoppers),
  checkout: checkout(o.checkout),
  pods: pods(n, o.pods),
  ms: metricsServer(o.ms),
  hpa: hpa(o.hpa),
});
const hpaLinks = (o = {}) => ({ traffic: traffic(o.traffic), scrape: scrape(o.scrape), read: read(o.read), scale: scale(o.scale) });

// Steps 9–11: Checkout settled at 4 Pods; Fulfillment reads the orders queue.
const queueNodes = (workers, backlog, o = {}) => ({
  ...hpaNodes(4, {
    shoppers: { state: 'dim' },
    checkout: { state: 'dim', sub: '4 Pods · 50% CPU' },
    pods: { state: 'dim' },
    ms: { state: 'dim' },
    ...o.hpa,
  }),
  queue: queue(4, { cells: backlog ? { '0-3': 'hot' } : { '0-3': 'dim' }, sub: backlog ? `${backlog} waiting` : 'drained', ...o.queue }),
  fulfillment: fulfillment({ sub: `${workers} worker${workers === 1 ? '' : 's'}`, ...o.fulfillment }),
});

export default {
  id: 'autoscaling-hpa-vpa',
  title: 'HPA, VPA & Event-Driven Scaling',
  summary: 'Scale Pods out on CPU with the HPA, size them with the VPA, and scale queue workers on backlog with KEDA.',
  minutes: 11,
  level: 'intermediate',
  metrics: [
    { key: 'pods', label: 'Checkout Pods' },
    { key: 'cpuPct', label: 'Checkout CPU', unit: '%' },
    { key: 'lag', label: 'Queue backlog', unit: 'msgs', better: 'lower' },
    { key: 'state', label: 'Scale state' },
  ],
  legend: [
    ['http', 'HTTP traffic'],
    ['watch', 'metrics read'],
    ['meta', 'scale / resize'],
    ['record', 'queued order'],
    ['fail', 'throttled / dropped'],
  ],
  goals: [
    { text: 'How metrics-server feeds the HPA through the metrics.k8s.io API', step: 2 },
    { text: 'The HPA formula, its 10% tolerance, and why CPU utilization is a share of the request', step: 3 },
    { text: 'How maxReplicas and scale-up policies limit how far and how fast the HPA grows', step: 4 },
    { text: 'Why scale-down waits for a 300 s stabilization window', step: 6 },
    { text: 'What the VPA’s update modes do, and why VPA and HPA must not both act on CPU', step: 8 },
    { text: 'How KEDA scales queue workers on backlog, down to zero', step: 10 },
  ],
  // Steps 5, 7 and 9 scale Checkout down on purpose; steps 5–6 name the real behavior field and controller flag.
  checks: { ignore: ['continuity@step 5', 'continuity@step 7', 'continuity@step 9', 'long-text@step 5', 'long-text@step 6'] },
  quiz: [
    {
      q: '<code>Checkout</code> runs 6 Pods with an HPA target of 50% CPU. Average use is 80% of the request. How many replicas does the HPA ask for?',
      options: ['9 Pods', '10 Pods', '8 Pods', '6 Pods, inside the tolerance'],
      answer: 1,
      why: '<code>ceil(6 × 80 / 50) = ceil(9.6) = 10</code>. The ratio 1.6 is far outside the 0.1 tolerance, and the default scale-up policy allows +4 Pods or +100% per 15 s, so 6 → 10 happens in one step.',
    },
    {
      q: 'A new <code>Billing</code> Deployment has no <code>resources.requests</code>. Its HPA targets 50% CPU. Load triples. What does the HPA do?',
      options: [
        'Scales on raw CPU cores, treating one core as 100%',
        'Scales to maxReplicas, because utilization is unbounded',
        'Nothing: it reports a missing CPU request and cannot compute a ratio',
      ],
      answer: 2,
      why: 'Utilization is usage divided by request. With no request it is undefined: the lab HPA reported <code>missing request for cpu</code>, set <code>ScalingActive</code> to <code>False</code>, and left the replica count alone.',
    },
    {
      q: 'To cut cost, an engineer sets <code>scaleDown.stabilizationWindowSeconds: 0</code> on Checkout’s HPA. What is the most likely result?',
      options: [
        'Pods are removed seconds after any short dip, then re-added when load returns',
        'Scale-down is disabled, so the Deployment never shrinks below its peak',
        'Scale-up also loses its window and becomes slower to react to spikes',
      ],
      answer: 0,
      why: 'The window makes scale-down use the highest recommendation of the last N seconds. At 0 the HPA follows every dip; in the lab it went from 10 to 2 Pods 46 s after load stopped. Scale-up already defaults to a 0 s window.',
    },
    {
      q: 'Checkout has an HPA on CPU. The team also wants the VPA to right-size it automatically. Which setup is safe?',
      options: [
        'VPA in InPlaceOrRecreate on CPU and memory, because in-place resize avoids restarts',
        'VPA with controlledResources: ["memory"], HPA keeps scaling on CPU',
        'VPA in Recreate on CPU, with the HPA target raised from 50% to 80%',
      ],
      answer: 1,
      why: 'The VPA docs warn against VPA and HPA acting on the same resource. Lower CPU requests raise CPU utilization, which makes the HPA add Pods. Letting the VPA own memory and the HPA own CPU removes the loop; how a change is applied does not.',
    },
    {
      q: 'Fulfillment workers sit at 10% CPU while 1,200 orders wait in the queue. Which change makes them scale?',
      options: [
        'Lower the HPA CPU target from 50% to 10%',
        'Add a memory target next to the CPU target',
        'Scale on queue length, for example with a KEDA ScaledObject',
      ],
      answer: 2,
      why: 'The workers wait on I/O, so CPU says nothing about the backlog. A queue-length metric does: with 150 messages per worker as the target, 1,200 waiting asks for <code>ceil(1200 / 150) = 8</code> workers.',
    },
  ],
  steps: [
    {
      short: 'Fixed size',
      chapter: 'setup',
      title: 'Two Checkout Pods, pinned at their CPU limit',
      body: [
        'Harbor Shop runs <code>Checkout</code> as a Deployment with <code>replicas: 2</code>. Each Pod requests and is limited to <code>500m</code> CPU, and in this example one Pod handles about 400 req/s at full CPU.',
        'An evening promotion doubles traffic from 400 to 800 req/s. Both Pods now use their whole <code>500m</code>: 100% of their request. Above that the kernel throttles them, requests queue, and latency climbs.',
        'Nobody is awake to run <code>kubectl scale</code>. The replica count is a number someone typed weeks ago.',
      ],
      callout: { kind: 'insight', text: 'All traffic numbers in this lesson are illustrative. The scaling behaviour and the defaults were checked on a k3s v1.35 cluster.' },
      metrics: { pods: 2, cpuPct: { v: 100, tone: 'bad' }, lag: null, state: { v: 'saturated', tone: 'bad' } },
      scene: scene(
        {
          shoppers: shoppers(),
          checkout: checkout({ state: 'hot', load: 1, tags: [tag('CPU throttled', 'red')] }),
          pods: pods(2, { cells: { '0-1': 'hot' } }),
          note1: bottom('Checkout Deployment (fixed size)', [
            '# spec.replicas: 2   (typed by hand)',
            '! 800 req/s ÷ 2 Pods = 400 req/s each → 500m of 500m used',
            '! nothing watches CPU, so nothing adds Pods',
          ]),
        },
        { traffic: traffic({ tone: 'red' }) },
        [http(2.2), { path: ['traffic'], kind: 'fail', rate: 0.7 }],
      ),
    },
    {
      short: 'Add an HPA',
      chapter: 'solution',
      title: 'metrics-server measures, the HPA decides',
      body: [
        'The API server has no CPU numbers of its own. <span class="term">metrics-server</span> is an add-on that scrapes each kubelet. It serves current CPU and memory per Pod through the <code>metrics.k8s.io/v1beta1</code> API. <code>kubectl top</code> reads the same data. k3s bundles it, scraping every 15 s.',
        'A <span class="term">HorizontalPodAutoscaler</span> (HPA, <code>autoscaling/v2</code>) is a control loop in <code>kube-controller-manager</code>. Every 15 s by default it reads those metrics and sets the Deployment’s replica count. Checkout’s HPA aims for <code>averageUtilization: 50</code>, between <code>minReplicas: 2</code> and <code>maxReplicas: 10</code>.',
      ],
      callout: { kind: 'tip', text: 'Without metrics the HPA cannot act. Until the first scrape landed, the lab HPA logged <code>FailedGetResourceMetric</code>: “no metrics returned from resource metrics API”.' },
      changes: ['+ metrics-server reading kubelet stats', '+ HPA (autoscaling/v2, target 50%, 2–10 Pods)', '+ checkout HPA spec panel', '~ Bottom panel: the loop, every 15 s', '~ Scale state saturated → measuring'],
      metrics: { pods: 2, cpuPct: { v: 100, tone: 'bad' }, lag: null, state: 'measuring' },
      scene: scene(
        {
          ...hpaNodes(2, { checkout: { state: 'hot', load: 1 }, pods: { cells: { '0-1': 'hot' } } }),
          spec: side('checkout HPA', [
            'scaleTargetRef:',
            '  Deployment/checkout',
            'minReplicas: 2',
            'maxReplicas: 10',
            '> cpu averageUtilization: 50',
          ]),
          note1: bottom('The loop, every 15 s', [
            '# kubelet → metrics-server: CPU and memory per container',
            '# HPA reads metrics.k8s.io → computes replicas → updates Deployment scale',
          ]),
        },
        hpaLinks({ traffic: { tone: 'red' } }),
        [http(2.2), scrapeFlow],
      ),
    },
    {
      short: 'The formula',
      chapter: 'technique',
      title: 'Desired replicas: current × measured ÷ target',
      body: [
        'The HPA computes <code>desiredReplicas = ceil(currentReplicas × currentMetric / targetMetric)</code>. Here: <code>ceil(2 × 100 / 50) = 4</code>. Four Pods share 800 req/s at 200 each, which is 50% of the request.',
        '<span class="term">CPU utilization</span> in an HPA is usage divided by the container’s CPU request, not by the node’s cores. If the ratio is within the <span class="term">tolerance</span> (0.1 by default) of 1.0, the HPA does nothing. At 54% the ratio is 1.08 and 4 stays 4. At 56% it is 1.12 and <code>ceil(4 × 1.12) = 5</code>.',
      ],
      callout: { kind: 'warn', text: 'No CPU request, no utilization. In the lab an HPA on a Deployment without requests reported <code>missing request for cpu</code> and never scaled.' },
      changes: ['+ Checkout Pods 3 and 4', '+ HPA arithmetic panel', '− checkout HPA spec panel', '~ HPA sets replicas 2 → 4', '~ CPU 100 → 50%', '~ Scale state measuring → scaled up'],
      metrics: { pods: 4, cpuPct: 50, lag: null, state: 'scaled up' },
      scene: scene(
        {
          ...hpaNodes(4, { checkout: { load: 0.5, sub: '4 × 200 req/s' }, pods: { cells: { '2-3': 'hot' } }, hpa: { sub: 'wants 4 Pods' } }),
          math: side('HPA arithmetic', [
            '  ceil(2 × 100 / 50) = 4',
            '# tolerance 0.1: ratio 0.9–1.1',
            '  54% → 1.08 → stay at 4',
            '> 56% → 1.12 → ceil(4.48) = 5',
          ]),
          note1: bottom('Utilization is measured against the request', [
            '# 250m used ÷ 500m requested = 50%   (not 250m ÷ node cores)',
            '+ 4 Pods × 200 req/s = 800 req/s at the 50% target',
          ]),
        },
        hpaLinks({ scale: { label: '2 → 4' } }),
        [http(2.2), scrapeFlow, scaleFlow()],
      ),
    },
    {
      short: 'Speed limits',
      chapter: 'technique',
      title: 'A flash sale: scale-up is capped in size and speed',
      body: [
        'A flash sale sends 2,000 req/s. The four Pods are capped at their limit, so they report 100%: <code>ceil(4 × 100 / 50) = 8</code>. At 8 Pods each takes 250 req/s, 62.5%, so the next pass gives <code>ceil(8 × 62.5 / 50) = 10</code>, which is also <code>maxReplicas</code>.',
        'Each pass is limited by the default <span class="term">scale-up policy</span>: at most +4 Pods or +100% per 15 s, whichever is more. The lab cluster grew 2 → 3 → 6 → 10, one event every 15 s, then reported <code>ScalingLimited: TooManyReplicas</code>.',
      ],
      callout: { kind: 'insight', text: 'New Pods only help once they are Ready. The HPA treats Pods that are not yet Ready conservatively, so a slow-starting app damps its own scale-up.' },
      changes: ['+ Checkout Pods 5–10', '+ lab events panel', '− HPA arithmetic panel', '~ Traffic 800 → 2,000 req/s', '~ HPA replicas 4 → 8 → 10 (maxReplicas)', '~ Scale state scaled up → at max'],
      metrics: { pods: 10, cpuPct: 50, lag: null, state: { v: 'at max', tone: 'warn' } },
      scene: scene(
        {
          ...hpaNodes(10, {
            shoppers: { sub: '2,000 req/s' },
            checkout: { load: 0.5, sub: '10 × 200 req/s' },
            pods: { cells: { '4-9': 'hot' }, sub: 'max 10' },
            hpa: { sub: 'TooManyReplicas', tags: [tag('maxReplicas 10', 'amber')] },
          }),
          events: side('lab events, k3s v1.35', [
            '  22:18:57  New size: 3',
            '  22:19:12  New size: 6',
            '  22:19:27  New size: 10',
            '# reason: CPU above target',
          ]),
          note1: bottom('Default scale-up behavior (autoscaling/v2)', [
            '# policies: Pods 4 per 15 s, Percent 100 per 15 s · selectPolicy: Max',
            '# stabilizationWindowSeconds: 0  (scale up as soon as metrics say so)',
          ]),
        },
        hpaLinks({ scale: { label: '4 → 8 → 10' } }),
        [http(3.5), scrapeFlow, scaleFlow(1)],
      ),
    },
    {
      short: 'Flapping',
      chapter: 'problem',
      title: 'Scale down instantly, pay for it on the next burst',
      body: [
        'To save money, an engineer sets <code>behavior.scaleDown.<wbr>stabilizationWindowSeconds: 0</code>. During a 20-second lull traffic falls to 800 req/s, 20% per Pod. The HPA computes <code>ceil(10 × 20 / 50) = 4</code>. The default scale-down policy lets it remove up to 100% of Pods per 15 s.',
        'Then the sale resumes at 2,000 req/s. Four Pods would need 125% each, so they sit throttled at 100% while new Pods start. This <span class="term">flapping</span> repeats with every dip. In the lab, with the window at 0, the HPA went from 10 to 2 Pods 46 s after load stopped.',
      ],
      changes: ['− Checkout Pods 5–10', '~ scaleDown window 300 s → 0 s', '~ HPA replicas 10 → 4, then the burst returns', '~ CPU 50 → 100%', '~ Scale state at max → thrashing'],
      metrics: { pods: 4, cpuPct: { v: 100, tone: 'bad' }, lag: null, state: { v: 'thrashing', tone: 'bad' } },
      scene: scene(
        {
          ...hpaNodes(4, {
            shoppers: { sub: '2,000 req/s again' },
            checkout: { state: 'hot', load: 1, sub: '4 Pods for 2,000 req/s', tags: [tag('CPU throttled', 'red')] },
            pods: { cells: { '0-3': 'hot' } },
            hpa: { tone: 'amber', sub: 'window 0 s', tags: [tag('10 → 4 → 10', 'red')] },
          }),
          events: side('scaleDown with no window', [
            '! lull: 10 → 4 Pods in one pass',
            '! burst: 4 Pods pinned at 100%',
            '! new Pods start cold',
            '# lab: 10 → 2 Pods in 46 s',
          ]),
          note1: bottom('behavior.scaleDown (edited)', [
            '! stabilizationWindowSeconds: 0',
            '# policies: Percent 100 per 15 s   (default: may remove every extra Pod at once)',
          ]),
        },
        hpaLinks({ traffic: { tone: 'red' }, scale: { tone: 'amber', label: '10 → 4' } }),
        [http(3.5), { path: ['traffic'], kind: 'fail', rate: 1 }, scrapeFlow, scaleFlow(1)],
      ),
    },
    {
      short: 'Stabilize',
      chapter: 'solution',
      title: 'The stabilization window keeps the peak for 5 minutes',
      body: [
        'Removing the override restores the default. <code>behavior.scaleDown.<wbr>stabilizationWindowSeconds</code> defaults to 300: when scaling down, the HPA uses the <em>highest</em> recommendation it computed in the last 5 minutes. A 20-second lull recommends 4, but the window still holds 10, so all 10 Pods stay.',
        'Scale-up has no window by default, so the HPA reacts to spikes at once and to dips only after they last. In the lab, Checkout stayed at 10 Pods after load stopped, then dropped to 4 at 318 s and to 2 at 333 s.',
      ],
      callout: { kind: 'tip', text: 'The cluster-wide default comes from the <code>kube-controller-manager</code> flag <code>--horizontal-pod-autoscaler-<wbr>downscale-stabilization</code> (5m); set it per HPA in <code>behavior</code> instead.' },
      changes: ['+ Checkout Pods 5–10 kept through the lull', '~ scaleDown window 0 → 300 s', '~ CPU 100 → 20% during the lull', '~ Scale state thrashing → stabilized'],
      metrics: { pods: 10, cpuPct: 20, lag: null, state: { v: 'stabilized', tone: 'good' } },
      scene: scene(
        {
          ...hpaNodes(10, {
            shoppers: { sub: '800 req/s (lull)' },
            checkout: { load: 0.2, sub: '10 × 80 req/s' },
            pods: { cells: { '4-9': 'dim' }, sub: 'kept warm' },
            hpa: { sub: 'window 300 s', tags: [tag('max of last 5 min', 'green')] },
          }),
          events: side('lab: load stopped 22:21:24', [
            '  22:21:44  63% → still 10 Pods',
            '  22:22:44  0%  → still 10 Pods',
            '+ 22:26:42  New size: 4',
            '+ 22:26:57  New size: 2',
          ]),
          note1: bottom('Default scale-down behavior (autoscaling/v2)', [
            '+ stabilizationWindowSeconds: 300   (use the max recommendation of the last 5 min)',
            '# policies: Percent 100 per 15 s',
          ]),
        },
        hpaLinks({ scale: { style: 'off', label: 'hold 10' } }),
        [http(1.6), scrapeFlow],
      ),
    },
    {
      short: 'VPA',
      chapter: 'technique',
      title: 'The VPA sizes requests instead of counting Pods',
      body: [
        'After the sale Checkout settles at 4 Pods, each using about 250m of its 500m request. The request is a guess. The <span class="term">Vertical Pod Autoscaler</span> (VPA) learns from usage history and recommends requests per container. It is not built in. You install a CRD (<code>autoscaling.k8s.io/v1</code>), a recommender, an updater and an admission webhook from the Kubernetes autoscaler project.',
        'Its <code>updateMode</code> decides what happens next. <code>Off</code> only writes the recommendation into <code>status</code>. <code>Initial</code> applies it to new Pods. <code>Recreate</code> (the default) evicts Pods to apply it. <code>InPlaceOrRecreate</code> resizes Pods in place (GA in Kubernetes 1.35 and VPA 1.6) and evicts only if that fails.',
      ],
      callout: { kind: 'insight', text: 'In the lab a VPA in <code>Off</code> mode on Checkout reported <code>RecommendationProvided</code> about a minute after it was created; the Pods were not touched. <code>Auto</code> is deprecated since VPA 1.5 and behaves like <code>Recreate</code>.' },
      changes: ['+ VPA in Off mode, recommending 300m', '+ updateMode panel', '− lab: load stopped panel', '− Checkout Pods 5–10 (after 5 calm minutes)', '~ Traffic back to 800 req/s', '~ CPU 20 → 50%', '~ Scale state stabilized → steady'],
      metrics: { pods: 4, cpuPct: 50, lag: null, state: 'steady' },
      scene: scene(
        {
          ...hpaNodes(4, { checkout: { load: 0.5, sub: 'req 500m · uses ~250m' } }),
          vpa: vpa({ sub: 'updateMode: Off', tags: [tag('target cpu 300m', 'blue')] }),
          modes: side('updateMode', [
            '> Off: recommend only (status)',
            '  Initial: new Pods only',
            '  Recreate: evict, then apply',
            '  InPlaceOrRecreate: resize live',
          ], { y: 290 }),
          note1: bottom('VerticalPodAutoscaler status (illustrative numbers)', [
            '# recommendation.containerRecommendations[checkout]',
            '+ target cpu 300m   (request today 500m)',
          ]),
        },
        { ...hpaLinks(), tune: tune({ style: 'dashed' }) },
        [http(2.2), scrapeFlow],
      ),
    },
    {
      short: 'Tug of war',
      chapter: 'problem',
      title: 'VPA and HPA fight over the same CPU',
      body: [
        'Suppose the team switches the VPA to <code>InPlaceOrRecreate</code> (an illustration, not a lab run). It resizes Checkout’s CPU request from 500m to 300m. Usage is still 250m per Pod, so utilization jumps to 83%, and the HPA computes <code>ceil(4 × 83.3 / 50) = 7</code> Pods.',
        'Now each of 7 Pods uses about 143m. The VPA sees lower usage and shrinks the request again; utilization rises again; the HPA adds more Pods. Both controllers are right about their own number and wrong together.',
      ],
      callout: { kind: 'warn', text: 'The VPA docs say not to use it with an HPA on the same resource. Give each its own: <code>controlledResources: ["memory"]</code> for the VPA while the HPA scales on CPU, or the VPA in <code>Off</code> mode as advice.' },
      changes: ['+ Checkout Pods 5–7', '+ the loop panel', '− updateMode panel', '~ VPA Off → InPlaceOrRecreate', '~ CPU request 500m → 300m', '~ HPA replicas 4 → 7', '~ CPU 50 → 83 → 48%', '~ Scale state steady → tug of war'],
      metrics: { pods: { v: 7, tone: 'warn' }, cpuPct: 48, lag: null, state: { v: 'tug of war', tone: 'bad' } },
      scene: scene(
        {
          ...hpaNodes(7, {
            checkout: { tone: 'amber', sub: 'req 500m → 300m', load: 0.48 },
            pods: { cells: { '4-6': 'hot' } },
            hpa: { tone: 'amber', sub: '83% → wants 7', tags: [tag('adds Pods', 'amber')] },
          }),
          vpa: vpa({ tone: 'amber', sub: 'InPlaceOrRecreate', tags: [tag('shrinks CPU', 'amber')] }),
          loop: side('the loop', [
            '! VPA: 500m → 300m request',
            '! 250m ÷ 300m = 83% utilization',
            '! HPA: ceil(4 × 83.3 / 50) = 7',
            '! 143m/Pod → VPA shrinks again',
          ], { y: 290, w: 248 }),
          note1: bottom('Two controllers, one signal (illustrative numbers)', [
            '! VPA reads CPU usage and changes the request',
            '! HPA reads CPU usage ÷ request and changes the replica count',
          ]),
        },
        { ...hpaLinks({ scale: { tone: 'amber', label: '4 → 7' } }), tune: tune({ tone: 'amber' }) },
        [http(2.2), scrapeFlow, scaleFlow(0.9), { path: ['tune'], kind: 'meta', rate: 0.9 }],
      ),
    },
    {
      short: 'Blind spot',
      chapter: 'problem',
      title: 'Queue workers idle on CPU while orders pile up',
      body: [
        'With the VPA limited to memory, Checkout is back at 4 Pods. The next bottleneck is <code>Fulfillment</code>. One worker takes orders from a queue. It spends most of each order waiting on a carrier API and uses 10% of its CPU request.',
        'A CPU-based HPA on it computes <code>ceil(1 × 10 / 50) = 1</code>, and keeps computing 1 while 1,200 orders wait. CPU and memory measure how busy a Pod is, not how much work is waiting for it.',
      ],
      callout: { kind: 'insight', text: 'The HPA can also scale on custom metrics (per Pod or per object, <code>custom.metrics.k8s.io</code>) and external metrics (<code>external.metrics.k8s.io</code>). An adapter, such as one for Prometheus, has to serve them. The lab cluster served neither.' },
      changes: ['+ orders queue (1,200 waiting) and Fulfillment (1 worker)', '− VPA and the loop panel', '~ Checkout back to 4 Pods, dimmed', '~ HPA now also watches Fulfillment on CPU', '~ Scale state tug of war → blind on CPU'],
      metrics: { pods: 4, cpuPct: 50, lag: { v: 1200, tone: 'bad' }, state: { v: 'blind on CPU', tone: 'bad' } },
      scene: scene(
        {
          ...queueNodes(1, '1,200', {
            fulfillment: { load: 0.1, tags: [tag('CPU 10%', 'amber')] },
            hpa: { hpa: { tone: 'amber', sub: 'Fulfillment: 10% → 1', tags: [tag('no scale', 'red')] } },
          }),
          note1: bottom('Fulfillment HPA on CPU', [
            '! ceil(1 × 10 / 50) = 1 worker, whatever the backlog',
            '! 1,200 orders waiting; customers wait for shipping emails',
          ]),
        },
        {
          traffic: traffic({ style: 'off' }),
          consume: link('queue', 'fulfillment', { label: 'pull', fromSide: 'b', toSide: 't' }),
          watchF: link('hpa', 'fulfillment', { fromSide: 'r', toSide: 'l', style: 'dashed', label: 'CPU 10%' }),
        },
        [{ path: ['consume'], kind: 'record', rate: 0.5 }],
      ),
    },
    {
      short: 'KEDA',
      chapter: 'solution',
      title: 'KEDA scales the workers on queue length',
      body: [
        '<span class="term">KEDA</span> (Kubernetes Event-Driven Autoscaling) is an add-on. A <code>ScaledObject</code> (<code>keda.sh/v1alpha1</code>) names the Deployment and a trigger. Here the trigger is the queue, with a target of 150 messages per worker. KEDA creates an HPA (<code>keda-hpa-fulfillment</code>) and serves it the queue length as an external metric. Then <code>ceil(1200 / 150) = 8</code> workers.',
        'The HPA handles 1 ↔ N. KEDA itself handles 0 ↔ 1. With the default <code>minReplicaCount: 0</code>, it scales to zero once the queue stays empty for <code>cooldownPeriod</code> (300 s by default). It wakes a worker when a message arrives.',
      ],
      callout: { kind: 'tip', text: 'A plain HPA cannot do this on v1.35. The lab API server rejected <code>minReplicas: 0</code> with “must be greater than or equal to 1”. Scale to zero sits behind the <code>HPAScaleToZero</code> feature gate, which is off until it turns beta in v1.37.' },
      changes: ['+ KEDA ScaledObject (150 msgs per worker)', '− CPU-based HPA on Fulfillment', '~ Fulfillment workers 1 → 8', '~ Queue backlog 1,200 → 0', '~ Scale state blind on CPU → event-driven'],
      metrics: { pods: 4, cpuPct: 50, lag: 0, state: { v: 'event-driven', tone: 'good' } },
      scene: scene(
        {
          ...queueNodes(8, 0, {
            fulfillment: { load: 0.35 },
            hpa: { hpa: { sub: 'Checkout on CPU' } },
          }),
          keda: keda({ sub: '150 msgs / worker' }),
          note1: bottom('Fulfillment ScaledObject (KEDA 2.x defaults)', [
            '+ desired = ceil(queue length 1,200 ÷ 150) = 8 workers',
            '# KEDA: 0 ↔ 1 workers · HPA keda-hpa-fulfillment: 1 ↔ N',
            '# pollingInterval: 30 s · cooldownPeriod: 300 s · minReplicaCount: 0',
          ]),
        },
        {
          traffic: traffic({ style: 'off' }),
          consume: link('queue', 'fulfillment', { label: 'pull', fromSide: 'b', toSide: 't' }),
          lagRead: link('keda', 'queue', { fromSide: 't', toSide: 'l', label: 'length', labelAt: 0.3 }),
          kscale: link('keda', 'fulfillment', { fromSide: 'r', toSide: 'b', label: '1 → 8' }),
        },
        [{ path: ['consume'], kind: 'record', rate: 2.5 }, { path: ['lagRead'], kind: 'watch', rate: 0.5 }, { path: ['kscale'], kind: 'meta', rate: 0.8 }],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap: three autoscalers, three signals',
      body: [
        '<ul class="takeaways"><li>The HPA (<code>autoscaling/v2</code>) runs every 15 s and computes <code>ceil(current × metric / target)</code>, skipping changes within a 0.1 tolerance.</li><li>CPU utilization is usage ÷ request, read from metrics-server. No request, no scaling.</li><li>Scale-up is immediate but capped (+4 Pods or +100% per 15 s, and <code>maxReplicas</code>); scale-down waits a 300 s stabilization window.</li><li>The VPA changes requests (<code>Off</code>, <code>Initial</code>, <code>Recreate</code>, <code>InPlaceOrRecreate</code>). Never let it and the HPA both act on CPU.</li><li>Work waiting in a queue needs a queue metric: KEDA feeds it to an HPA and scales to zero.</li></ul>',
      ],
      changes: ['− ScaledObject panel', '~ Checkout loop and KEDA shown working side by side'],
      callout: { kind: 'next', text: 'Next up: <b>Cluster Autoscaler, Karpenter & Preemption</b>. The HPA asked for 10 Pods; what happens when no node has room for them.' },
      metrics: { pods: 4, cpuPct: 50, lag: 0, state: { v: 'event-driven', tone: 'good' } },
      scene: scene(
        {
          ...queueNodes(8, 0, {
            fulfillment: { load: 0.35 },
            hpa: { shoppers: {}, checkout: { sub: '4 Pods · 50% CPU' }, pods: {}, ms: {}, hpa: { sub: 'Checkout on CPU' } },
          }),
          keda: keda({ sub: 'queue length' }),
        },
        {
          traffic: traffic(),
          scrape: scrape(),
          read: read(),
          scale: scale(),
          consume: link('queue', 'fulfillment', { label: 'pull', fromSide: 'b', toSide: 't' }),
          lagRead: link('keda', 'queue', { fromSide: 't', toSide: 'l', label: 'length', labelAt: 0.3 }),
          kscale: link('keda', 'fulfillment', { fromSide: 'r', toSide: 'b', label: 'scale' }),
        },
        [http(2.2), scrapeFlow, { path: ['consume'], kind: 'record', rate: 1.5 }, { path: ['lagRead'], kind: 'watch', rate: 0.5 }],
      ),
    },
  ],
};
