import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// The cast: Harbor Shop's four worker nodes from the last lesson, zone-a (node-1, node-2) and
// zone-b (node-3, node-4), plus the new node-gpu in zone-b. Each node shows two Pod rows:
// row 1 its long-running tenant (or the taint on node-gpu), row 2 Checkout (or Analytics ML).
// Top row, steps 1–7: the Pod being placed, kube-scheduler, and ops running kubectl.
// Top row, steps 8–12: kubectl drain, kube-apiserver's Eviction API, and Checkout's PDB.
const NX = { n1: 86, n2: 236, n3: 410, n4: 560, gpu: 710 };
const ROW = [218, 296];

const topo = (o = {}) => ({
  za: zone(161, 241, 310, 242, 'zone-a', { tone: 'blue', ...o.za }),
  zb: zone(560, 241, 460, 242, 'zone-b', { tone: 'teal', ...o.zb }),
});
const NAMES = { n1: 'node-1', n2: 'node-2', n3: 'node-3', n4: 'node-4', gpu: 'node-gpu' };
const nodeZone = (id, o = {}) => zone(NX[id], 255, 140, 190, NAMES[id], { tone: 'slate', ...o });
const nodes = (o = {}) => Object.fromEntries(Object.keys(NX).map((id) => [id, nodeZone(id, o[id])]));
const CORDON = { sub: 'cordoned', dashed: true };

const podBox = (n, row, label, look, o = {}) => box(NX[n], ROW[row], label, { ...look, w: 134, h: 48, ...o });
const STORE = { icon: 'cart', tone: 'orange' };
const CHECK = { icon: 'service', tone: 'blue' };
const BILL = { icon: 'card', tone: 'green' };
const DB = { icon: 'db', tone: 'violet' };
const ML = { icon: 'chart', tone: 'violet' };

// Long-running tenants on row 1 (Storefront ×3 lands on node-2 once node-gpu evicts it, step 3).
const tenants = (o = {}, storeMoved = true) => ({
  sf1: podBox('n1', 0, 'Storefront', STORE, { sub: 'web', ...o.sf1 }),
  ...(storeMoved ? { sf2: podBox('n2', 0, 'Storefront', STORE, { sub: '×3 · off GPU', ...o.sf2 }) } : {}),
  db3: podBox('n3', 0, 'Orders DB', DB, { sub: '+ Billing #1', ...o.db3 }),
  bi4: podBox('n4', 0, 'Billing', BILL, { sub: 'replica 2', ...o.bi4 }),
});
const T2 = 'NoSched+NoExec';
const T3 = 'taints + label';
const taintBox = (sub, o = {}) => podBox('gpu', 0, 'gpu=true', { icon: 'lock', tone: 'amber' }, { sub, ...o });
const mlBox = (label, sub, o = {}) => podBox('gpu', 1, label, ML, { sub, ...o });
const co = (n, label = 'Checkout', o = {}) => podBox(n, 1, label, CHECK, { sub: 'app: checkout', ...o });

const waiting = (label, look, o = {}) => box(118, 62, label, { ...look, w: 216, h: 50, ...o });
const sched = (o = {}) => box(400, 62, 'kube-scheduler', { icon: 'controller', tone: 'blue', w: 180, h: 50, ...o });
const ops = (o = {}) => box(690, 62, 'Ops · kubectl', { icon: 'code', tone: 'slate', w: 180, h: 50, ...o });
const drainer = (o = {}) => box(118, 62, 'kubectl drain', { icon: 'code', tone: 'slate', w: 216, h: 50, ...o });
const evictApi = (o = {}) => box(400, 62, 'kube-apiserver', { icon: 'controller', tone: 'blue', sub: 'pods/eviction', w: 180, h: 50, ...o });
const pdb = (o = {}) => box(690, 62, 'checkout-pdb', { icon: 'shield', tone: 'amber', w: 180, h: 50, ...o });
const bottom = (title, lines, o = {}) => panel(400, 434, title, lines, { w: 640, ...o });

const SHIFT = { n1: -60, n2: -30, n3: 0, n4: 30, gpu: 60 };
const TO = { gpu: -20 };
const MID = { n1: 0.25, n2: 0.45, n3: 0.5, n4: 0.45, gpu: 0.25 };
const down = (from, n, o = {}) => link(from, n, { fromSide: 'b', toSide: 't', fromShift: SHIFT[n], toShift: TO[n] ?? 0, mid: MID[n], ...o });
const queue = (o = {}) => link('pod', 'sched', { label: 'queue', ...o });
const toGpu = (label, o = {}) => link('ops', 'gpu', { fromSide: 'b', toSide: 't', fromShift: 30, toShift: 40, label, labelAt: 0.3, ...o });
const evicts = (o = {}) => link('drain', 'evict', { label: 'evict', ...o });
const budget = (o = {}) => link('evict', 'pdb', { label: 'budget?', heads: 'both', ...o });

// Steps 12 and 13 share a scene: maxUnavailable: 0 and a drain that never finishes.
const strictScene = scene(
  {
    ...topo(),
    ...nodes({ n3: CORDON }),
    drain: drainer({ sub: 'node-3 · never finishes', state: 'hot' }),
    evict: evictApi({ sub: '429 Too Many Requests' }),
    pdb: pdb({ sub: 'maxUnavailable: 0', tone: 'red', tags: [tag('allowed: 0', 'red')] }),
    ...tenants(),
    co1: co('n1'),
    co2: co('n2'),
    co3: co('n3', 'Checkout', { tags: [tag('unevictable', 'red')] }),
    co4: co('n4'),
    taint: taintBox(T3),
    ml: mlBox('Analytics', 'ML ×4 · pinned'),
    rule: bottom('Eviction API: 429 TooManyRequests (response body)', [
      '! Cannot evict pod as it would violate the pod\'s disruption budget.',
      '# cause: checkout-pdb needs 4 healthy pods and has 4 currently',
      '# unready Pods: IfHealthyBudget (default) blocks · AlwaysAllow lets them go',
    ]),
  },
  {
    ev: evicts({ style: 'fail', label: 'retry 5 s' }),
    bg: budget({ tone: 'red' }),
    e3: down('evict', 'n3', { style: 'fail' }),
  },
  [
    { path: ['ev'], kind: 'denied', rate: 0.8 },
    { path: ['bg'], kind: 'meta', bounce: true, back: 'denied', rate: 0.6 },
  ],
);

export default {
  id: 'taints-topology-pdb',
  title: 'Taints, Topology Spread & Disruption Budgets',
  summary: 'Keep Pods off special nodes, spread replicas across zones, and drain nodes without an outage.',
  minutes: 13,
  level: 'intermediate',
  metrics: [
    { key: 'intruders', label: 'Shop Pods on GPU', better: 'lower' },
    { key: 'pending', label: 'Pending Pods', better: 'lower' },
    { key: 'skew', label: 'Zone skew', better: 'lower' },
    { key: 'ready', label: 'Checkout Ready' },
    { key: 'drain', label: 'Drain' },
  ],
  legend: [
    ['meta', 'scheduler check / API call'],
    ['watch', 'scheduling queue'],
    ['fail', 'filtered out / refused'],
    ['denied', 'evicted'],
  ],
  goals: [
    { text: 'How taints repel Pods, and how NoSchedule, PreferNoSchedule and NoExecute differ', step: 3 },
    { text: 'Why a toleration lets a Pod in but never pulls it there, and how to dedicate a node', step: 5 },
    { text: 'How topologySpreadConstraints and maxSkew spread replicas across zones', step: 7 },
    { text: 'How a PodDisruptionBudget paces kubectl drain through the Eviction API', step: 9 },
    { text: 'How spread rules and budgets can block a drain, and what a PDB cannot stop', step: 11 },
  ],
  // Goal 2 spans steps 4–5 (the problem, then the dedicated node); goal 5 spans steps 10–12.
  // Step 2’s “long sentence” is its effects table, which the checker reads as one sentence.
  checks: { ignore: ['goal-step@goal 2', 'goal-step@goal 5', 'long-text@step 2'] },
  quiz: [
    {
      q: 'Three <code>Storefront</code> Pods run on <code>node-gpu</code>. Ops runs <code>kubectl taint nodes node-gpu gpu=true:NoSchedule</code>. What happens to those three Pods?',
      options: [
        'They are evicted at once and recreated on other nodes',
        'They keep running; only new Pods are kept off node-gpu',
        'They are evicted after the default 300 s toleration',
      ],
      answer: 1,
      why: '<code>NoSchedule</code> is checked only when a Pod is placed. Running Pods are left alone; only <code>NoExecute</code> evicts Pods that do not tolerate it.',
    },
    {
      q: '<code>Analytics ML</code> has <code>tolerations: [{ key: gpu, operator: Exists }]</code> and no affinity. It scales to 4. Where do its Pods run?',
      options: [
        'Only on node-gpu, because they tolerate its taint',
        'On node-gpu first, then on other nodes once it is full',
        'On any node that passes the filters, node-gpu included',
      ],
      answer: 2,
      why: 'A toleration only removes the taint filter for that node; it adds no preference for it. To keep the Pods on <code>node-gpu</code>, label the node and add required node affinity.',
    },
    {
      q: 'Checkout has <code>maxSkew: 1</code>, zone key, <code>DoNotSchedule</code>, and runs 3 Pods in zone-a and 2 in zone-b. Where can a sixth Pod go?',
      options: [
        'Only to zone-b, the zone with fewer Pods',
        'To either zone, since the skew is already 1',
        'Nowhere: it stays Pending until a Pod is removed',
      ],
      answer: 0,
      why: 'In zone-a it would make 4 against 2, a skew of 2. In zone-b it makes 3 and 3, a skew of 0, within <code>maxSkew</code>.',
    },
    {
      q: 'Checkout has 4 Ready Pods and a PDB with <code>maxUnavailable: 1</code>. Two drains start at once, each on a node with one Checkout Pod. What does the second eviction get?',
      options: [
        'Accepted, because each drain has its own budget of one',
        '429 from kube-apiserver; kubectl retries until it is allowed',
        'Accepted, then the first drain is cancelled to compensate',
      ],
      answer: 1,
      why: 'The budget belongs to the Pods, not to the drain. After one eviction 3 are Ready and 0 more disruptions are allowed, so kube-apiserver refuses with 429 and <code>kubectl drain</code> retries every 5 s until a replacement is Ready.',
    },
    {
      q: 'Two Checkout Pods run on <code>node-4</code>, which loses power. The PDB says <code>maxUnavailable: 1</code>. What happens?',
      options: [
        'The PDB lets only one Pod go and keeps the other running',
        'kube-apiserver refuses to mark node-4 NotReady until it is safe',
        'Both Pods are lost; the PDB only gates evictions, not failures',
      ],
      answer: 2,
      why: 'A PDB is checked by the Eviction API, so it limits voluntary disruptions only. A dead node is involuntary: both Pods go, and the loss counts against the budget, which now allows no evictions.',
    },
  ],
  steps: [
    {
      short: 'GPU node',
      chapter: 'setup',
      title: 'A new GPU node fills up with shop Pods',
      body: [
        'Harbor Shop adds <code>node-gpu</code> to <code>zone-b</code>: an expensive machine bought for <code>Analytics ML</code> training. To <code>kube-scheduler</code> it is just one more node with plenty of unrequested CPU. It scores well, and the next three <code>Storefront</code> Pods land on it.',
        'Nothing ties the training Pod to the GPU either: it was placed on <code>node-4</code> and trains on CPU. The scheduler never asked what either node was for.',
      ],
      callout: { kind: 'insight', text: 'The scheduler only sees what you tell it: requests, labels and rules. A node’s price or purpose means nothing to it until you write it down.' },
      metrics: { intruders: { v: 3, tone: 'bad' }, pending: 0, skew: 4, ready: '4/4', drain: null },
      scene: scene(
        {
          ...topo(),
          ...nodes(),
          pod: waiting('Storefront ×3', STORE, { sub: 'new replicas' }),
          sched: sched({ sub: 'most free CPU wins' }),
          ops: ops({ state: 'dim', sub: 'no rules yet' }),
          ...tenants({}, false),
          co1: co('n1', 'Checkout ×2'),
          co2: co('n2', 'Checkout ×2'),
          an4: podBox('n4', 1, 'Analytics', ML, { sub: 'ML on CPU', tags: [tag('no GPU', 'amber')] }),
          sfg: podBox('gpu', 1, 'Storefront', STORE, { sub: '×3 · free CPU', tags: [tag('not GPU work', 'red')] }),
          rule: bottom('Harbor Shop cluster (placements illustrative)', [
            '# zone-a: node-1, node-2 · zone-b: node-3, node-4, node-gpu (new)',
            '! node-gpu: 3 Storefront Pods, 0 GPU jobs',
            '# Checkout: 4 replicas, all in zone-a (comes back in step 6)',
          ]),
        },
        { q: queue(), sg: down('sched', 'gpu', { tone: 'orange' }) },
        [
          { path: ['q'], kind: 'watch', rate: 1 },
          { path: ['sg'], kind: 'meta', rate: 1.2 },
        ],
      ),
    },
    {
      short: 'NoSchedule',
      chapter: 'solution',
      title: 'A NoSchedule taint shuts the door, not the room',
      body: [
        'A <span class="term">taint</span> is a key, value and effect on a node that repels Pods: <code>kubectl taint nodes node-gpu gpu=true:NoSchedule</code>. The scheduler’s <code>TaintToleration</code> filter now drops <code>node-gpu</code> for every Pod that does not tolerate it. A Pod that could only go there reports <code>1 node(s) had untolerated taint(s)</code>.',
        `<table><tr><th>Effect</th><th>New Pods</th><th>Running Pods</th></tr>
        <tr><td><code>NoSchedule</code></td><td>kept off</td><td>stay</td></tr>
        <tr><td><code>PreferNoSchedule</code></td><td>avoided if possible</td><td>stay</td></tr>
        <tr><td><code>NoExecute</code></td><td>kept off</td><td>evicted</td></tr></table>`,
      ],
      callout: { kind: 'warn', text: 'The three <code>Storefront</code> Pods already on <code>node-gpu</code> keep running: <code>NoSchedule</code> is checked only when a Pod is placed.' },
      changes: [
        '+ Taint gpu=true:NoSchedule on node-gpu',
        '~ New Storefront Pods filtered away from node-gpu',
        '~ Storefront ×3 still running on node-gpu',
      ],
      metrics: { intruders: { v: 3, tone: 'bad' }, pending: 0, skew: 4, ready: '4/4', drain: null },
      scene: scene(
        {
          ...topo(),
          ...nodes({ gpu: { sub: 'tainted' } }),
          pod: waiting('Storefront #4', STORE, { sub: 'no toleration' }),
          sched: sched({ sub: 'TaintToleration' }),
          ops: ops({ sub: 'kubectl taint' }),
          ...tenants({}, false),
          co1: co('n1', 'Checkout ×2'),
          co2: co('n2', 'Checkout ×2'),
          an4: podBox('n4', 1, 'Analytics', ML, { sub: 'ML on CPU', tags: [tag('no GPU', 'amber')] }),
          taint: taintBox('NoSchedule'),
          sfg: podBox('gpu', 1, 'Storefront', STORE, { sub: 'still running', tags: [tag('not GPU work', 'red')] }),
          rule: bottom('A taint is key=value:effect on the node', [
            '> kubectl taint nodes node-gpu gpu=true:NoSchedule',
            '+ new Pods without a matching toleration skip node-gpu',
            '! Pods already running there are not touched',
          ]),
        },
        {
          q: queue(),
          tg: toGpu('taint', { tone: 'amber' }),
          sg: down('sched', 'gpu', { style: 'fail' }),
          s1: down('sched', 'n1', { tone: 'orange' }),
        },
        [
          { path: ['tg'], kind: 'meta', rate: 0.6 },
          { path: ['sg'], kind: 'fail', rate: 1 },
          { path: ['s1'], kind: 'meta', rate: 1 },
        ],
      ),
    },
    {
      short: 'NoExecute',
      chapter: 'solution',
      title: 'NoExecute evicts; a toleration lets Analytics ML in',
      body: [
        'Ops adds <code>gpu=true:NoExecute</code>. Pods that do not tolerate it are evicted at once. Each <code>Storefront</code> Pod gets a <code>TaintManagerEviction</code> event (“Marking for deletion Pod prod/storefront-…”), and its ReplicaSet recreates it on a CPU node.',
        '<code>Analytics ML</code> gets a <span class="term">toleration</span>, a Pod field that matches a taint: <code>{ key: gpu, operator: Exists }</code>. With no <code>effect</code> it matches both taints. Its rollout’s new Pod may now use <code>node-gpu</code>, the emptiest node, and lands there (illustrative).',
      ],
      callout: { kind: 'tip', text: 'A <code>NoExecute</code> toleration can set <code>tolerationSeconds</code>: the Pod stays that long after the taint appears, then is evicted (30 s in the lab). Pods get 300 s ones for node.kubernetes.io/not-ready and node.kubernetes.io/unreachable unless they set their own.' },
      changes: [
        '+ Taint gpu=true:NoExecute on node-gpu',
        '− Storefront ×3 evicted from node-gpu',
        '+ Storefront ×3 recreated on node-2',
        '+ Toleration on Analytics ML',
        '− Analytics ML Pod on node-4 (its new Pod lands on node-gpu)',
        '~ Shop Pods on node-gpu 3 → 0',
      ],
      metrics: { intruders: 0, pending: 0, skew: 4, ready: '4/4', drain: null },
      scene: scene(
        {
          ...topo(),
          ...nodes({ gpu: { sub: 'tainted' } }),
          pod: waiting('Analytics ML', ML, { sub: 'tolerates gpu' }),
          sched: sched({ sub: 'toleration matches' }),
          ops: ops({ sub: 'kubectl taint' }),
          ...tenants({ sf2: { tags: [tag('evicted, moved', 'amber')] } }),
          co1: co('n1', 'Checkout ×2'),
          co2: co('n2', 'Checkout ×2'),
          taint: taintBox(T2),
          ml: mlBox('Analytics', 'ML · tolerates', { tags: [tag('allowed in', 'green')] }),
          rule: bottom('Taints on node-gpu · toleration on Analytics ML', [
            '> gpu=true:NoSchedule  +  gpu=true:NoExecute',
            '+ tolerations: [{ key: gpu, operator: Exists }]  (any effect)',
            '! no toleration → evicted now (TaintManagerEviction)',
          ]),
        },
        {
          q: queue({ tone: 'violet' }),
          tg: toGpu('NoExecute', { tone: 'amber' }),
          sg: down('sched', 'gpu', { tone: 'green' }),
        },
        [
          { path: ['tg'], kind: 'denied', rate: 0.8 },
          { path: ['q'], kind: 'watch', rate: 0.8 },
          { path: ['sg'], kind: 'meta', rate: 1 },
        ],
      ),
    },
    {
      short: 'No pull',
      chapter: 'problem',
      title: 'A toleration lets a Pod in; it does not pull it there',
      body: [
        'For a big training run <code>Analytics ML</code> scales to 4. Only one Pod lands on <code>node-gpu</code>; the others go to <code>node-1</code>, <code>node-2</code> and <code>node-4</code> (the lab’s placement) and train on CPU.',
        'Nothing is broken. A toleration only removes the taint filter for that one node; it adds no score for it. In the docs’ words, tolerations “allow scheduling but don’t guarantee scheduling”. The taint keeps strangers out of <code>node-gpu</code>, but nothing yet keeps <code>Analytics ML</code> in.',
      ],
      callout: { kind: 'insight', text: 'Taints repel, affinity attracts. A dedicated node needs both, one from each side.' },
      changes: [
        '~ Analytics ML scaled 1 → 4',
        '+ Analytics ML Pods on node-1, node-2 and node-4',
        '~ node-gpu holds 1 of the 4',
      ],
      metrics: { intruders: 0, pending: 0, skew: 4, ready: '4/4', drain: null },
      scene: scene(
        {
          ...topo(),
          ...nodes({ gpu: { sub: 'tainted' } }),
          pod: waiting('Analytics ML ×4', ML, { sub: 'toleration only' }),
          sched: sched({ sub: 'any feasible node' }),
          ops: ops({ state: 'dim', sub: 'taints set' }),
          ...tenants({ sf1: { tags: [tag('+ ML Pod', 'amber')] }, sf2: { tags: [tag('+ ML Pod', 'amber')] } }),
          co1: co('n1', 'Checkout ×2'),
          co2: co('n2', 'Checkout ×2'),
          an4: podBox('n4', 1, 'Analytics', ML, { sub: 'ML on CPU', tags: [tag('not pinned', 'amber')] }),
          taint: taintBox(T2),
          ml: mlBox('Analytics', 'ML · 1 of 4'),
          rule: bottom('Where the 4 tolerating Pods went (lab run)', [
            '# node-gpu 1 · node-1 1 · node-2 1 · node-4 1',
            '+ toleration: node-gpu is allowed',
            '! nothing says node-gpu is required, or even preferred',
          ]),
        },
        {
          q: queue({ tone: 'violet' }),
          s1: down('sched', 'n1', { tone: 'violet' }),
          s2: down('sched', 'n2', { tone: 'violet' }),
          s4: down('sched', 'n4', { tone: 'violet' }),
          sg: down('sched', 'gpu', { tone: 'violet' }),
        },
        [
          { path: ['q'], kind: 'watch', rate: 0.8 },
          { paths: [['sg'], ['s1'], ['s2'], ['s4']], kind: 'meta', rate: 1.4 },
        ],
      ),
    },
    {
      short: 'Dedicated',
      chapter: 'solution',
      title: 'Taint plus label plus affinity: a dedicated node',
      body: [
        'Ops labels the node too: <code>kubectl label node node-gpu gpu=true</code>. <code>Analytics ML</code> keeps its toleration and adds required node affinity <code>gpu In [true]</code>, which filters out every node without the label.',
        'After the rollout all four Pods run on <code>node-gpu</code> (lab). The two halves now hold each other: the taint keeps every other Pod off the node, and the affinity keeps these Pods on it. This is the dedicated-nodes pattern from the Kubernetes docs.',
      ],
      callout: { kind: 'tip', text: 'A real GPU Pod also requests <code>nvidia.com/gpu</code>, a resource that only nodes running the GPU device plugin advertise. That request alone keeps it off CPU nodes. Label plus affinity works for any dedicated node, GPU or not.' },
      changes: [
        '+ Node label gpu=true on node-gpu',
        '+ Required node affinity gpu In [true] on Analytics ML',
        '− Analytics ML Pods on node-1, node-2 and node-4',
        '~ node-gpu holds Analytics ML ×4',
      ],
      metrics: { intruders: 0, pending: 0, skew: 4, ready: '4/4', drain: null },
      scene: scene(
        {
          ...topo(),
          ...nodes({ gpu: { sub: 'tainted' } }),
          pod: waiting('Analytics ML ×4', ML, { sub: 'toleration + affinity' }),
          sched: sched({ sub: 'NodeAffinity filter' }),
          ops: ops({ sub: 'kubectl label' }),
          ...tenants(),
          co1: co('n1', 'Checkout ×2'),
          co2: co('n2', 'Checkout ×2'),
          taint: taintBox(T3),
          ml: mlBox('Analytics', 'ML ×4 · pinned', { tags: [tag('dedicated', 'green')] }),
          rule: bottom('Dedicated node = keep others out + keep these in', [
            '+ node: taint gpu=true:NoSchedule/NoExecute · label gpu=true',
            '+ Pod: tolerations [{ key: gpu, operator: Exists }]',
            '+ Pod: nodeAffinity required… gpu In [true]',
          ]),
        },
        {
          q: queue({ tone: 'violet' }),
          tg: toGpu('label', { tone: 'slate' }),
          sg: down('sched', 'gpu', { tone: 'green' }),
          s1: down('sched', 'n1', { style: 'fail' }),
          s4: down('sched', 'n4', { style: 'fail' }),
        },
        [
          { path: ['q'], kind: 'watch', rate: 0.8 },
          { path: ['sg'], kind: 'meta', rate: 1.2 },
          { paths: [['s1'], ['s4']], kind: 'fail', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Zone trap',
      chapter: 'problem',
      title: 'One Checkout per zone: anti-affinity strands half the replicas',
      body: [
        'All four <code>Checkout</code> replicas run in <code>zone-a</code>; a zone outage would take Checkout down. Ops recreates the Deployment with required <code>podAntiAffinity</code> to <code>app: checkout</code> on <code>topology.kubernetes.io/zone</code>: no two replicas in one zone.',
        'With two zones, that means at most two Pods. One lands in each zone and the other two stay <code>Pending</code>, with every untainted node reporting “didn\'t match pod anti-affinity rules”. Spreading worked; scaling did not.',
      ],
      callout: { kind: 'warn', text: 'Required anti-affinity is a yes/no rule per domain. It cannot say “spread as evenly as you can”, so it caps replicas at the number of zones.' },
      changes: [
        '+ podAntiAffinity required, topologyKey topology.kubernetes.io/zone',
        '− Checkout ×2 on node-1 and Checkout ×2 on node-2',
        '+ Checkout recreated: 1 on node-1, 1 on node-4',
        '+ Checkout ×2 Pending (FailedScheduling)',
        '~ Pending Pods 0 → 2, Zone skew 4 → 0, Checkout Ready 4/4 → 2/4',
      ],
      metrics: { intruders: 0, pending: { v: 2, tone: 'bad' }, skew: 0, ready: { v: '2/4', tone: 'bad' }, drain: null },
      scene: scene(
        {
          ...topo(),
          ...nodes({ gpu: { sub: 'tainted' } }),
          pod: waiting('Checkout ×2', CHECK, { sub: 'Pending · FailedScheduling', tone: 'red' }),
          sched: sched({ sub: '0 feasible nodes', state: 'hot' }),
          ops: ops({ state: 'dim', sub: 'anti-affinity applied' }),
          ...tenants(),
          co1: co('n1', 'Checkout', { tags: [tag('zone-a: 1', 'green')] }),
          co4: co('n4', 'Checkout', { tags: [tag('zone-b: 1', 'green')] }),
          taint: taintBox(T3),
          ml: mlBox('Analytics', 'ML ×4 · pinned'),
          rule: bottom('Warning  FailedScheduling  default-scheduler', [
            '! 0/5 nodes are available: 1 node(s) had untolerated taint(s),',
            '!   4 node(s) didn\'t match pod anti-affinity rules.',
            '# required anti-affinity per zone → at most 1 Pod per zone',
          ]),
        },
        {
          q: queue({ style: 'fail', label: 'retry' }),
          s1: down('sched', 'n1', { style: 'fail' }),
          s2: down('sched', 'n2', { style: 'fail' }),
          s3: down('sched', 'n3', { style: 'fail' }),
          s4: down('sched', 'n4', { style: 'fail' }),
        },
        [
          { path: ['q'], kind: 'fail', rate: 0.6 },
          { paths: [['s1'], ['s2'], ['s3'], ['s4']], kind: 'fail', rate: 1.4 },
        ],
      ),
    },
    {
      short: 'Spread',
      chapter: 'solution',
      title: 'Topology spread: even counts per zone, any number of replicas',
      body: [
        'A <span class="term">topology spread constraint</span> counts matching Pods per domain instead of forbidding neighbours. Checkout sets <code>maxSkew: 1</code>, <code>topologyKey: topology.kubernetes.io/zone</code>, <code>whenUnsatisfiable: DoNotSchedule</code>. A Pod may go only where its zone’s count stays within 1 of the emptiest zone’s.',
        'The four replicas split 2 and 2 (lab: <code>node-1</code>, <code>node-2</code>, <code>node-3</code> ×2), a <span class="term">skew</span> of 0: the busiest zone minus the emptiest. A fifth makes 3 and 2, still allowed: unlike anti-affinity, there is no cap of one Pod per zone.',
      ],
      callout: { kind: 'tip', text: '<code>ScheduleAnyway</code> turns the rule into a score instead of a filter. Spread is checked only when a Pod is placed: a later scale-down can leave zones uneven, and nothing moves Pods back.' },
      changes: [
        '− podAntiAffinity on Checkout',
        '+ topologySpreadConstraints: maxSkew 1, zone, DoNotSchedule',
        '~ Checkout on node-1, node-2 and node-3 ×2',
        '~ Pending Pods 2 → 0, Checkout Ready 2/4 → 4/4',
      ],
      metrics: { intruders: 0, pending: 0, skew: 0, ready: '4/4', drain: null },
      scene: scene(
        {
          ...topo({ za: { sub: '2 Checkout' }, zb: { sub: '2 Checkout' } }),
          ...nodes({ gpu: { sub: 'tainted' } }),
          pod: waiting('Checkout ×4', CHECK, { sub: 'spread by zone · 0 Pending' }),
          sched: sched({ sub: 'PodTopologySpread' }),
          ops: ops({ state: 'dim', sub: 'spread applied' }),
          ...tenants(),
          co1: co('n1'),
          co2: co('n2'),
          co3: co('n3', 'Checkout ×2'),
          taint: taintBox(T3),
          ml: mlBox('Analytics', 'ML ×4 · pinned'),
          rule: bottom('spec.topologySpreadConstraints for Checkout', [
            '+ maxSkew: 1 · topologyKey: topology.kubernetes.io/zone',
            '+ whenUnsatisfiable: DoNotSchedule · labelSelector app: checkout',
            '# zone-a 2, zone-b 2 → skew 0 · a 5th → 3/2, skew 1: allowed',
          ]),
        },
        {
          q: queue({ style: 'off' }),
          s1: down('sched', 'n1', { tone: 'blue' }),
          s2: down('sched', 'n2', { tone: 'blue' }),
          s3: down('sched', 'n3', { tone: 'blue' }),
        },
        [{ paths: [['s1'], ['s3'], ['s2'], ['s3']], kind: 'meta', rate: 1.2 }],
      ),
    },
    {
      short: 'Two drains',
      chapter: 'problem',
      title: 'Patch night: two drains take three Checkout Pods at once',
      body: [
        '<span class="term">kubectl drain</span> cordons a node, then evicts its Pods so their controllers recreate them elsewhere. To patch faster, an engineer drains <code>node-2</code> and <code>node-3</code> in two terminals at once. Nothing limits how many Checkout Pods go together: three of the four are evicted in the same second.',
        'Their replacements start on <code>node-1</code> and <code>node-4</code> but take traffic only once their readiness probe passes. In the lab, with a 15 s readiness delay, one Pod carried all of Checkout for about 15 seconds.',
      ],
      callout: { kind: 'warn', text: 'Other Pods on those nodes are evicted too (Storefront, Orders DB). This lesson follows Checkout.' },
      changes: [
        '− Checkout ×4 (Pod being placed), kube-scheduler and Ops · kubectl',
        '+ kubectl drain on node-2 and node-3, kube-apiserver evictions',
        '~ node-2 and node-3 cordoned; their 3 Checkout Pods evicted',
        '+ Replacements starting on node-1 and node-4',
        '~ Checkout Ready 4/4 → 1/4',
      ],
      metrics: { intruders: 0, pending: 0, skew: 0, ready: { v: '1/4', tone: 'bad' }, drain: { v: 'unsafe', tone: 'bad' } },
      scene: scene(
        {
          ...topo(),
          ...nodes({ n2: CORDON, n3: CORDON, gpu: { sub: 'tainted' } }),
          drain: drainer({ sub: 'node-2 & node-3 at once' }),
          evict: evictApi({ sub: 'no budget to check' }),
          ...tenants({ sf2: { state: 'dim', sub: 'evicted too' }, db3: { state: 'dim', sub: 'evicted too' } }),
          co1: co('n1', 'Checkout ×2', { sub: 'one not Ready' }),
          co2: co('n2', 'Checkout', { state: 'dim', sub: 'evicted', tone: 'red' }),
          co3: co('n3', 'Checkout ×2', { state: 'dim', sub: 'evicted', tone: 'red' }),
          co4: co('n4', 'Checkout ×2', { sub: 'not Ready yet' }),
          taint: taintBox(T3),
          ml: mlBox('Analytics', 'ML ×4 · pinned'),
          rule: bottom('Two terminals, no PodDisruptionBudget', [
            '> kubectl drain node-2 --ignore-daemonsets',
            '> kubectl drain node-3 --ignore-daemonsets',
            '! pod/checkout-… evicted ×3 within a second → 1 of 4 Ready',
          ]),
        },
        {
          ev: evicts({ tone: 'red' }),
          e2: down('evict', 'n2', { tone: 'red' }),
          e3: down('evict', 'n3', { tone: 'red' }),
        },
        [
          { path: ['ev'], kind: 'meta', rate: 1.2 },
          { paths: [['e2'], ['e3']], kind: 'denied', rate: 1.6 },
        ],
      ),
    },
    {
      short: 'PDB',
      chapter: 'solution',
      title: 'A PodDisruptionBudget makes drains take turns',
      body: [
        'A <span class="term">PodDisruptionBudget</span> (PDB, <code>policy/v1</code>) limits voluntary disruption of the Pods its selector matches: <code>checkout-pdb</code> says <code>maxUnavailable: 1</code> (here the same as <code>minAvailable: 3</code>). Drain evicts through the <span class="term">Eviction API</span>, and kube-apiserver checks the budget before deleting anything.',
        'Same two drains: one eviction is allowed. The other gets 429, “Cannot evict pod as it would violate the pod\'s disruption budget.”, and kubectl retries every 5 s. Each eviction waits for the last replacement to be Ready. In the lab Checkout never fell below 3 Ready, and both drains took about a minute.',
      ],
      callout: { kind: 'tip', text: 'Prefer <code>maxUnavailable</code>: it follows the replica count when the Deployment scales. <code>kubectl get pdb</code> shows ALLOWED DISRUPTIONS, the evictions it would accept right now.' },
      changes: [
        '− Checkout ×2 on node-4: a second patch night starts again from 4 Ready',
        '+ checkout-pdb: maxUnavailable 1',
        '+ Budget check between kube-apiserver and checkout-pdb',
        '~ node-2 eviction allowed; node-3 evictions refused until a replacement is Ready',
        '~ Checkout Ready 1/4 → 3/4 (lowest point), Drain unsafe → paced',
      ],
      metrics: { intruders: 0, pending: 0, skew: 0, ready: { v: '3/4', tone: 'good' }, drain: { v: 'paced', tone: 'good' } },
      scene: scene(
        {
          ...topo(),
          ...nodes({ n2: CORDON, n3: CORDON, gpu: { sub: 'tainted' } }),
          drain: drainer({ sub: 'node-2 & node-3 at once' }),
          evict: evictApi({ sub: '1 allowed, rest 429' }),
          pdb: pdb({ sub: 'maxUnavailable: 1', tags: [tag('allowed: 0', 'amber')] }),
          ...tenants({ sf2: { state: 'dim', sub: 'evicted too' }, db3: { state: 'dim', sub: 'evicted too' } }),
          co1: co('n1', 'Checkout ×2', { sub: 'both Ready' }),
          co2: co('n2', 'Checkout', { state: 'dim', sub: 'evicted first', tone: 'red' }),
          co3: co('n3', 'Checkout ×2', { sub: 'waits its turn', tags: [tag('429, retry 5 s', 'amber')] }),
          taint: taintBox(T3),
          ml: mlBox('Analytics', 'ML ×4 · pinned'),
          rule: bottom('$ kubectl get pdb -n prod', [
            '# NAME          MIN AVAILABLE  MAX UNAVAILABLE  ALLOWED DISRUPTIONS',
            '> checkout-pdb  N/A            1                0',
            '! error when evicting … Cannot evict pod as it would violate the pod\'s disruption budget.',
          ]),
        },
        {
          ev: evicts(),
          bg: budget({ tone: 'amber' }),
          e2: down('evict', 'n2', { tone: 'red' }),
          e3: down('evict', 'n3', { style: 'fail' }),
        },
        [
          { path: ['ev'], kind: 'meta', rate: 1 },
          { path: ['bg'], kind: 'meta', bounce: true, back: 'meta', rate: 0.6 },
          { path: ['e3'], kind: 'fail', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Zone drain',
      chapter: 'tradeoff',
      title: 'Draining a whole zone: the spread rule and the budget lock each other',
      body: [
        'Next month zone-a’s rack needs work, so both <code>node-1</code> and <code>node-2</code> are drained. One Checkout Pod is evicted. Its replacement can only go to zone-b, which would then hold 3 against zone-a’s 1: skew 2. By default (<code>nodeTaintsPolicy: Ignore</code>) cordoned nodes still count, so zone-a’s 1 sets the minimum and the Pod stays <code>Pending</code>.',
        'With 3 Ready the budget allows no more evictions, so the last zone-a Pod is never evicted. <code>kubectl drain</code> retries for ever: its <code>--timeout</code> defaults to 0, no limit.',
      ],
      callout: { kind: 'tip', text: 'Fix: <code>nodeTaintsPolicy: Honor</code> on the constraint. A cordoned node carries the node.kubernetes.io/unschedulable taint, so it drops out of the count, and in the lab the same drain then finished.' },
      changes: [
        '~ Last drain done: Checkout ×2 on node-1, Checkout ×2 on node-4, none on node-3',
        '~ node-2 and node-3 uncordoned; node-1 and node-2 cordoned',
        '− Checkout evicted from node-1 (1 left there)',
        '+ Its replacement Pending: spread constraint',
        '~ Pending Pods 0 → 1, Zone skew 0 → 1, Drain → stuck',
      ],
      metrics: { intruders: 0, pending: { v: 1, tone: 'bad' }, skew: 1, ready: { v: '3/4', tone: 'warn' }, drain: { v: 'stuck', tone: 'bad' } },
      scene: scene(
        {
          ...topo({ za: { sub: 'rack work' } }),
          ...nodes({ n1: CORDON, n2: CORDON, gpu: { sub: 'tainted' } }),
          drain: drainer({ sub: 'node-1 & node-2 · retrying', state: 'hot' }),
          evict: evictApi({ sub: '429 Too Many Requests' }),
          pdb: pdb({ sub: 'maxUnavailable: 1', tags: [tag('allowed: 0', 'red')] }),
          ...tenants({ sf1: { state: 'dim', sub: 'evicted too' }, sf2: { state: 'dim', sub: 'evicted too' } }),
          co1: co('n1', 'Checkout', { sub: '1 of 2 left', tags: [tag('blocked by PDB', 'red')] }),
          co4: co('n4', 'Checkout ×2', { sub: 'zone-b' }),
          pend: box(98, 434, 'Checkout', { ...CHECK, sub: 'Pending · no node', tone: 'red', w: 172, h: 50, tags: [tag('skew would be 2', 'red')] }),
          taint: taintBox(T3),
          ml: mlBox('Analytics', 'ML ×4 · pinned'),
          rule: panel(490, 434, 'Warning  FailedScheduling  (lab, trimmed)', [
            '! 0/5 nodes are available: 1 node(s) had untolerated taint(s), 2 node(s)',
            '!   didn\'t match pod topology spread constraints, 2 node(s) were unschedulable.',
            '+ nodeTaintsPolicy: Honor → cordoned nodes leave the count → drain finishes',
          ], { w: 580 }),
        },
        {
          ev: evicts({ style: 'fail', label: 'retry 5 s' }),
          bg: budget({ tone: 'red' }),
          e1: down('evict', 'n1', { style: 'fail' }),
        },
        [
          { path: ['ev'], kind: 'fail', rate: 0.8 },
          { path: ['bg'], kind: 'meta', bounce: true, back: 'denied', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'Involuntary',
      chapter: 'insight',
      title: 'A budget gates evictions, not failures',
      body: [
        'With <code>Honor</code> set the zone-a drain finishes, and all four Checkout Pods run in zone-b, two per node here. Then <code>node-4</code> loses power, taking two at once. The PDB was never asked. It only gates the Eviction API, so it limits <span class="term">voluntary disruptions</span> (drains, autoscaler scale-down, upgrades). It cannot stop <span class="term">involuntary disruptions</span>: hardware failure, kernel panic, a lost network.',
        'Those still count against it: with 2 Ready the budget allows 0. And the lost Pods are not replaced at once: <code>node-4</code> gets the node.kubernetes.io/unreachable taint, and they wait out their 300 s toleration.',
      ],
      callout: { kind: 'warn', text: 'Some voluntary actions skip the budget too. In the lab, <code>kubectl delete pod</code> and a <code>NoExecute</code> taint both removed Checkout Pods under a <code>maxUnavailable: 0</code> PDB. Rolling updates are not limited by PDBs either.' },
      changes: [
        '+ nodeTaintsPolicy: Honor; the zone-a drain finished',
        '− Checkout (node-1, and the Pending one, now placed in zone-b) and Storefront Pods from zone-a',
        '~ Checkout ×2 on node-3 and ×2 on node-4',
        '~ node-4 down: its 2 Checkout Pods lost',
        '~ Checkout Ready 3/4 → 2/4, Zone skew 1 → 4',
      ],
      metrics: { intruders: 0, pending: 0, skew: { v: 4, tone: 'warn' }, ready: { v: '2/4', tone: 'bad' }, drain: 'done' },
      scene: scene(
        {
          ...topo({ za: { sub: 'drained' } }),
          ...nodes({ n1: CORDON, n2: CORDON, n4: { state: 'down', sub: 'NotReady' }, gpu: { sub: 'tainted' } }),
          drain: drainer({ sub: 'zone-a drained', state: 'dim' }),
          evict: evictApi({ sub: 'not involved' }),
          pdb: pdb({ sub: 'maxUnavailable: 1', tags: [tag('allowed: 0', 'amber')] }),
          db3: podBox('n3', 0, 'Orders DB', DB, { sub: '+ Billing #1' }),
          bi4: podBox('n4', 0, 'Billing', BILL, { sub: 'lost', state: 'down', w: 124 }),
          co3: co('n3', 'Checkout ×2', { sub: 'serving alone' }),
          co4: co('n4', 'Checkout', { sub: '×2 · lost', state: 'down', tone: 'red', w: 124 }),
          taint: taintBox(T3),
          ml: mlBox('Analytics', 'ML ×4 · pinned'),
          rule: bottom('What a PDB can and cannot stop', [
            '+ voluntary, via the Eviction API: kubectl drain, autoscaler scale-down',
            '! involuntary: power loss, kernel panic, network partition',
            '! skips it: kubectl delete pod, NoExecute taints, Deployment rollouts',
          ]),
        },
        {
          bg: budget({ style: 'off' }),
          e4: down('evict', 'n4', { style: 'fail', label: 'no eviction call' }),
        },
        [{ path: ['e4'], kind: 'fail', rate: 0.6 }],
      ),
    },
    {
      short: 'Too strict',
      chapter: 'tradeoff',
      title: 'A budget of zero blocks every drain',
      body: [
        'After the incident someone sets <code>maxUnavailable: 0</code> “to be safe”. That allows no voluntary eviction at all (as does <code>minAvailable</code> equal to the replica count or 100%). kube-apiserver answers each eviction with 429, and the next patch of <code>node-3</code> never completes.',
        'Unready Pods can block drains too. By default (<code>unhealthyPodEvictionPolicy: IfHealthyBudget</code>) a Running but not-Ready Pod may be evicted only while the app has its desired healthy count. A crash-looping app below that count stalls every drain. <code>AlwaysAllow</code> lets such Pods go: in the lab the same eviction flipped from 429 to accepted.',
      ],
      callout: { kind: 'tip', text: 'The Kubernetes docs recommend <code>unhealthyPodEvictionPolicy: AlwaysAllow</code>. Use <code>maxUnavailable: 1</code> (or a percentage) and run <code>kubectl drain --timeout</code> in automation, so a blocked drain fails loudly.' },
      changes: [
        '~ Everything uncordoned; Checkout back to one Pod per node',
        '+ Storefront back on node-1 and node-2',
        '~ checkout-pdb maxUnavailable 1 → 0',
        '+ kubectl drain node-3: every eviction refused',
        '~ Checkout Ready 2/4 → 4/4, Zone skew 4 → 0, Drain → blocked',
      ],
      metrics: { intruders: 0, pending: 0, skew: 0, ready: '4/4', drain: { v: 'blocked', tone: 'bad' } },
      scene: strictScene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Where Pods may run, how they spread, and how they leave',
      body: [
        `<ul class="takeaways">
          <li><b>Taints repel:</b> <code>NoSchedule</code> keeps new Pods off, <code>PreferNoSchedule</code> only discourages, <code>NoExecute</code> also evicts running Pods that do not tolerate it.</li>
          <li><b>Tolerations permit, never attract:</b> dedicate a node with a taint plus a label and required node affinity.</li>
          <li><b>Topology spread:</b> <code>maxSkew</code> bounds the gap between the busiest and emptiest zone, with no cap on replicas. Use <code>nodeTaintsPolicy: Honor</code> so cordoned or tainted nodes do not count.</li>
          <li><b>PodDisruptionBudget:</b> <code>kubectl drain</code> evicts through the Eviction API, which answers 429 while the budget is spent, so drains take turns.</li>
          <li><b>Limits of a PDB:</b> it cannot stop node failures, deletes or taint evictions. A budget of 0, or unready Pods under <code>IfHealthyBudget</code>, blocks drains for good.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>HPA, VPA &amp; Event-Driven Scaling</b>. Replica counts and requests that follow the load instead of being fixed by hand.' },
      metrics: { intruders: 0, pending: 0, skew: 0, ready: '4/4', drain: { v: 'blocked', tone: 'bad' } },
      scene: strictScene,
    },
  ],
};
