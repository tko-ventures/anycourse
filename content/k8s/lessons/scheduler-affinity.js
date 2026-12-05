import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// The cast: Harbor Shop's four 8-vCPU worker nodes (illustrative size) in two topology zones,
// zone-a (node-1, node-2) and zone-b (node-3, node-4). The Pod being placed waits top left,
// kube-scheduler sits in the middle of the top row, kube-apiserver (binding) top right.
// Each node shows up to two Pod boxes: its long-running tenant on row 1, Checkout or a newcomer on row 2.
const NX = { n1: 106, n2: 296, n3: 504, n4: 694 };
const ROW = [218, 296];

const topo = (o = {}) => ({
  za: zone(201, 241, 382, 242, 'zone-a', { tone: 'blue', ...o.za }),
  zb: zone(599, 241, 382, 242, 'zone-b', { tone: 'teal', ...o.zb }),
});
const nodeZone = (id, name, sub, o = {}) => zone(NX[id], 255, 180, 190, name, { tone: 'slate', sub, ...o });
const nodes = (subs, o = {}) => ({
  n1: nodeZone('n1', 'node-1', subs.n1, o.n1),
  n2: nodeZone('n2', 'node-2', subs.n2, o.n2),
  n3: nodeZone('n3', 'node-3', subs.n3, o.n3),
  n4: nodeZone('n4', 'node-4', subs.n4, o.n4),
});

const podBox = (n, row, label, look, o = {}) => box(NX[n], ROW[row], label, { ...look, w: 164, h: 48, ...o });
const STORE = { icon: 'cart', tone: 'orange' };
const CHECK = { icon: 'service', tone: 'blue' };
const BILL = { icon: 'card', tone: 'green' };
const DB = { icon: 'db', tone: 'violet' };
const ANALYTICS = { icon: 'chart', tone: 'violet' };

const waiting = (label, look, o = {}) => box(118, 62, label, { ...look, w: 216, h: 50, ...o });
const sched = (o = {}) => box(400, 62, 'kube-scheduler', { icon: 'controller', tone: 'blue', w: 180, h: 50, ...o });
const api = (o = {}) => box(690, 62, 'kube-apiserver', { icon: 'controller', tone: 'blue', w: 180, h: 50, ...o });
const bottom = (title, lines, o = {}) => panel(400, 434, title, lines, { w: 640, ...o });

const queue = (o = {}) => link('pod', 'sched', { label: 'queue', ...o });
const bind = (o = {}) => link('sched', 'api', { label: 'bind', ...o });
const SHIFT = { n1: -45, n2: -15, n3: 15, n4: 45 };
const MID = { n1: 0.2, n2: 0.45, n3: 0.45, n4: 0.2 };
const check = (n, o = {}) => link('sched', n, { fromSide: 'b', toSide: 't', fromShift: SHIFT[n], mid: MID[n], ...o });

// Steady cluster after the right-sizing in step 5 (Checkout at 500m: three on node-1, three on node-2).
const sizedSubs = { n1: '4.5/8 vCPU req', n2: '3.5/8 vCPU req', n3: '7/8 vCPU req' };
const sizedPods = () => ({
  sf1: podBox('n1', 0, 'Storefront', STORE, { sub: 'req 3 vCPU' }),
  co1: podBox('n1', 1, 'Checkout ×3', CHECK, { sub: 'req 500m each' }),
  bi2: podBox('n2', 0, 'Billing ×2', BILL, { sub: 'req 1 vCPU each' }),
  co2: podBox('n2', 1, 'Checkout ×3', CHECK, { sub: 'req 500m each' }),
  db3: podBox('n3', 0, 'Orders DB', DB, { sub: 'req 7 vCPU' }),
});

const step11Scene = scene(
  {
    ...topo({ zb: { tone: 'amber', sub: 'both Billing replicas' } }),
    ...nodes({ n1: '4.5/8 vCPU req', n2: '1.5/8 vCPU req', n3: '8/8 vCPU req', n4: '1/8 vCPU req' }),
    pod: waiting('Billing #5', BILL, { sub: 'if scaled to 5 on 4 nodes', state: 'dim', tags: [tag('would stay Pending', 'red')] }),
    sched: sched({ sub: 'InterPodAffinity', state: 'hot' }),
    api: api({ state: 'dim', sub: 'no binding' }),
    sf1: podBox('n1', 0, 'Storefront', STORE, { sub: 'req 3 vCPU' }),
    co1: podBox('n1', 1, 'Checkout ×3', CHECK, { sub: 'req 500m each' }),
    co2: podBox('n2', 1, 'Checkout ×3', CHECK, { sub: 'req 500m each' }),
    db3: podBox('n3', 0, 'Orders DB', DB, { sub: 'app: orders-db' }),
    bi3: podBox('n3', 1, 'Billing', BILL, { sub: 'replica 1', tags: [tag('zone-b', 'amber')] }),
    bi4: podBox('n4', 1, 'Billing', BILL, { sub: 'replica 2', tags: [tag('zone-b', 'amber')] }),
    rule: bottom('What inter-pod affinity costs', [
      '! checks every node against Pods already running: slow in big clusters',
      '! required rules fail closed: a 5th replica on 4 nodes stays Pending',
      '! affinity pulled both replicas into zone-b: one zone outage = Billing down',
    ]),
  },
  {
    q: queue({ style: 'fail', label: 'retry' }),
    c3: check('n3', { style: 'off' }),
    c4: check('n4', { style: 'off' }),
  },
  [{ path: ['q'], kind: 'fail', rate: 0.6 }],
);

export default {
  id: 'scheduler-affinity',
  title: 'How the Scheduler Picks a Node',
  summary: 'Filter, score, bind: how kube-scheduler places Pods by requests, node labels and other Pods.',
  minutes: 12,
  level: 'intermediate',
  metrics: [
    { key: 'candidates', label: 'Feasible nodes' },
    { key: 'pending', label: 'Pending Pods', better: 'lower' },
    { key: 'billing', label: 'Billing up' },
    { key: 'hosts', label: 'Billing nodes', better: 'higher' },
    { key: 'zones', label: 'Zones with Billing', better: 'higher' },
  ],
  legend: [
    ['meta', 'scheduler check / binding'],
    ['watch', 'scheduling queue'],
    ['fail', 'filtered out / unschedulable'],
  ],
  goals: [
    { text: 'How kube-scheduler filters, scores and binds each Pod', step: 3 },
    { text: 'Why Pods go Pending on requests, not real usage, and how to read FailedScheduling', step: 4 },
    { text: 'How nodeSelector pins Pods to labelled nodes', step: 6 },
    { text: 'How required and preferred node affinity differ, and what IgnoredDuringExecution means', step: 8 },
    { text: 'How podAffinity and podAntiAffinity use topologyKey to place Pods near or apart', step: 10 },
    { text: 'What inter-pod affinity costs', step: 11 },
  ],
  // Goal 1 (filter → score → bind) is taught in steps 2–3, though step 11 also mentions the scheduler.
  // Step 8 names the two real affinity fields in full; <wbr> lets them wrap in the text column.
  checks: { ignore: ['goal-step@goal 1', 'long-text@step 8'] },
  quiz: [
    {
      q: 'A new <code>Checkout</code> Pod is <code>Pending</code> with <code>0/4 nodes are available: 1 node(s) were unschedulable, 3 Insufficient cpu</code>, yet every node shows about 25% CPU in use. Why?',
      options: [
        'The scheduler adds up CPU requests, and they already fill the nodes',
        'The scheduler averages real CPU use and waits until it falls below 20%',
        'The kubelet refuses new Pods once any node passes its CPU threshold',
      ],
      answer: 0,
      why: 'The <code>NodeResourcesFit</code> filter compares the Pod’s request with the node’s allocatable minus the requests already booked. Real usage is not an input, so oversized requests strand idle CPU.',
    },
    {
      q: '<code>Analytics</code> runs on <code>node-4</code> through <code>nodeSelector: { disktype: ssd }</code>. Ops relabels <code>node-4</code> to <code>disktype=nvme</code>. What happens?',
      options: [
        'The running Pod is evicted at once and goes back to Pending',
        'The running Pod keeps running; the next new Pod stays Pending',
        'The scheduler follows the label and moves the Pod to a matching node',
      ],
      answer: 1,
      why: 'Node selection is checked only when a Pod is scheduled (<code>IgnoredDuringExecution</code>), so the running Pod stays. A new Pod matches no node and gets <code>didn\'t match Pod\'s node affinity/selector</code>.',
    },
    {
      q: 'A Pod has only <code>preferredDuringScheduling<wbr>IgnoredDuringExecution</code> node affinity for <code>disktype In [nvme]</code>, weight 50, and no node has that label. What happens?',
      options: [
        'It stays Pending until some node gets the disktype=nvme label',
        'It is rejected by kube-apiserver because no node matches the term',
        'It is scheduled on the best-scoring node that passes the filters',
      ],
      answer: 2,
      why: 'Preferred terms only add their weight to the score of nodes that match. They never filter, so with no match the Pod lands wherever the other scores put it.',
    },
    {
      q: 'Both <code>Billing</code> replicas ended up on <code>node-2</code> and went down together when it rebooted. Which rule stops two replicas from ever sharing a node?',
      options: [
        'Preferred podAffinity to app: billing with kubernetes.io/hostname',
        'Required podAntiAffinity to app: billing with kubernetes.io/hostname',
        'Required nodeAffinity with topology.kubernetes.io/zone In [zone-a]',
      ],
      answer: 1,
      why: 'Anti-affinity to the Pods’ own label with <code>topologyKey: kubernetes.io/hostname</code> filters out any node that already runs a <code>Billing</code> replica. Affinity would pull them together, and node affinity looks at node labels, not other Pods.',
    },
  ],
  steps: [
    {
      short: 'Pending',
      chapter: 'setup',
      title: 'Three Checkout Pods wait for a node',
      body: [
        'Harbor Shop scales <code>Checkout</code> to 3 replicas, each requesting 2 vCPU. The ReplicaSet creates three Pods with an empty <code>spec.nodeName</code>, so they are <code>Pending</code>. They wait in the <span class="term">scheduling queue</span>: the Pods <code>kube-scheduler</code> still has to place.',
        'The cluster has four worker nodes of 8 vCPU each (illustrative) in two zones. <code>node-4</code> is <span class="term">cordoned</span> for a kernel patch: <code>kubectl cordon</code> marks it unschedulable, while Pods already on it keep running.',
      ],
      callout: { kind: 'insight', text: 'Creating a Pod and placing it are separate steps. Until <code>kube-scheduler</code> writes a node name into the Pod, no kubelet will start it.' },
      metrics: { candidates: 4, pending: 3, billing: '2/2', hosts: 1, zones: 1 },
      scene: scene(
        {
          ...topo(),
          ...nodes({ n1: '3/8 vCPU req', n2: '2/8 vCPU req', n3: '7/8 vCPU req', n4: 'cordoned' }, { n4: { dashed: true } }),
          pod: waiting('Checkout ×3', CHECK, { sub: 'Pending · req 2 vCPU each' }),
          sched: sched({ sub: 'queue: 3 Pods' }),
          api: api({ sub: 'nodeName: (empty)', state: 'dim' }),
          sf1: podBox('n1', 0, 'Storefront', STORE, { sub: 'req 3 vCPU' }),
          bi2: podBox('n2', 0, 'Billing ×2', BILL, { sub: 'req 1 vCPU each' }),
          db3: podBox('n3', 0, 'Orders DB', DB, { sub: 'req 7 vCPU' }),
          rule: bottom('Harbor Shop cluster (sizes illustrative)', [
            '# 4 worker nodes × 8 vCPU · zone-a: node-1, node-2 · zone-b: node-3, node-4',
            '# numbers on each node: CPU requested by the Pods already placed there',
            '> 3 new Checkout Pods: requests.cpu: 2 · spec.nodeName empty → Pending',
          ]),
        },
        { q: queue() },
        [{ path: ['q'], kind: 'watch', rate: 1.2 }],
      ),
    },
    {
      short: 'Filter',
      chapter: 'technique',
      title: 'Filtering drops every node that cannot run the Pod',
      body: [
        'For each Pod, <code>kube-scheduler</code> first runs <span class="term">filtering</span>: plugins that each can veto a node. <code>NodeResourcesFit</code> checks the Pod’s 2 vCPU request against what is not yet requested. <code>node-3</code> has 7 of 8 booked, leaving 1: out. <code>NodeUnschedulable</code> drops cordoned <code>node-4</code>.',
        'The nodes that survive every filter are the <span class="term">feasible nodes</span>: here <code>node-1</code> and <code>node-2</code>. If none survive, the Pod stays <code>Pending</code>.',
      ],
      callout: { kind: 'tip', text: 'Other default filters check free host ports (<code>NodePorts</code>), node labels (<code>NodeAffinity</code>), volumes (<code>VolumeBinding</code>) and taints (<code>TaintToleration</code>, next lesson).' },
      changes: [
        '+ Filter checks from kube-scheduler to all four nodes',
        '~ node-3 out: Insufficient cpu (1 vCPU free)',
        '+ node-4 “no Pods” marker: unschedulable (cordoned)',
        '~ Feasible nodes 4 → 2',
      ],
      metrics: { candidates: 2, pending: 3, billing: '2/2', hosts: 1, zones: 1 },
      scene: scene(
        {
          ...topo(),
          ...nodes({ n1: '3/8 vCPU req', n2: '2/8 vCPU req', n3: '7/8 vCPU req', n4: 'cordoned' }, { n4: { dashed: true } }),
          pod: waiting('Checkout ×3', CHECK, { sub: 'Pending · req 2 vCPU each' }),
          sched: sched({ sub: 'filtering', state: 'hot' }),
          api: api({ sub: 'nodeName: (empty)', state: 'dim' }),
          sf1: podBox('n1', 0, 'Storefront', STORE, { sub: 'req 3 vCPU', tags: [tag('feasible', 'green')] }),
          bi2: podBox('n2', 0, 'Billing ×2', BILL, { sub: 'req 1 vCPU each', tags: [tag('feasible', 'green')] }),
          db3: podBox('n3', 0, 'Orders DB', DB, { sub: 'req 7 vCPU', tags: [tag('Insufficient cpu', 'red')] }),
          cord4: podBox('n4', 0, 'no Pods', { icon: 'lock', tone: 'slate' }, { sub: 'spec.unschedulable', state: 'dim', tags: [tag('unschedulable', 'red')] }),
          rule: bottom('Filter: 2 vCPU requested, per node', [
            '+ node-1: 8 − 3 = 5 vCPU unrequested → feasible',
            '+ node-2: 8 − 2 = 6 vCPU unrequested → feasible',
            '! node-3: 8 − 7 = 1 vCPU → NodeResourcesFit fails · node-4: cordoned',
          ]),
        },
        {
          q: queue(),
          c1: check('n1', { tone: 'green' }),
          c2: check('n2', { tone: 'green' }),
          c3: check('n3', { style: 'fail' }),
          c4: check('n4', { style: 'fail' }),
        },
        [
          { path: ['q'], kind: 'watch', rate: 0.8 },
          { paths: [['c1'], ['c2']], kind: 'meta', rate: 1.4 },
          { paths: [['c3'], ['c4']], kind: 'fail', rate: 1 },
        ],
      ),
    },
    {
      short: 'Score, bind',
      chapter: 'technique',
      title: 'Scoring ranks the survivors; binding records the choice',
      body: [
        'Next comes <span class="term">scoring</span>: plugins give each feasible node points. <code>NodeResourcesFit</code> defaults to <code>LeastAllocated</code> (more unrequested room ranks higher); others favour balanced use, cached images and spreading replicas. The highest total wins; ties are broken at random.',
        'Then <span class="term">binding</span>: the scheduler posts a Binding to <code>kube-apiserver</code>, which sets <code>spec.nodeName</code>, and that node’s kubelet starts the Pod. Pods go through one scheduling cycle at a time, each seeing the last placement: here <code>node-2</code>, <code>node-1</code>, <code>node-2</code> (illustrative).',
      ],
      callout: { kind: 'tip', text: '<code>kubectl describe pod</code> shows the result as a <code>Scheduled</code> event: “Successfully assigned prod/checkout-… to node-2”.' },
      changes: [
        '+ Checkout ×1 on node-1 and Checkout ×2 on node-2',
        '+ Binding from kube-scheduler to kube-apiserver',
        '− Filter checks to node-3 and node-4',
        '− node-4 “no Pods” marker',
        '~ node-1 3 → 5/8 and node-2 2 → 6/8 vCPU requested',
        '~ Pending Pods 3 → 0',
      ],
      metrics: { candidates: 2, pending: 0, billing: '2/2', hosts: 1, zones: 1 },
      scene: scene(
        {
          ...topo(),
          ...nodes({ n1: '5/8 vCPU req', n2: '6/8 vCPU req', n3: '7/8 vCPU req', n4: 'cordoned' }, { n4: { dashed: true } }),
          pod: waiting('Checkout ×3', CHECK, { sub: 'bound · Running', tags: [tag('0 Pending', 'green')] }),
          sched: sched({ sub: 'score → bind' }),
          api: api({ sub: 'sets spec.nodeName' }),
          sf1: podBox('n1', 0, 'Storefront', STORE, { sub: 'req 3 vCPU' }),
          co1: podBox('n1', 1, 'Checkout ×1', CHECK, { sub: 'req 2 vCPU' }),
          bi2: podBox('n2', 0, 'Billing ×2', BILL, { sub: 'req 1 vCPU each' }),
          co2: podBox('n2', 1, 'Checkout ×2', CHECK, { sub: 'req 2 vCPU each' }),
          db3: podBox('n3', 0, 'Orders DB', DB, { sub: 'req 7 vCPU' }),
          rule: bottom('One Pod per scheduling cycle (placements illustrative)', [
            '# Pod 1: node-2 (6 free) beats node-1 (5 free) → node-2',
            '# Pod 2: node-1 (5 free) beats node-2 (4 free) → node-1',
            '# Pod 3: node-2 (4 free) beats node-1 (3 free) → node-2',
          ]),
        },
        {
          q: queue({ style: 'off' }),
          bd: bind({ tone: 'blue' }),
          c1: check('n1', { tone: 'blue' }),
          c2: check('n2', { tone: 'blue' }),
        },
        [
          { path: ['bd'], kind: 'meta', rate: 1 },
          { paths: [['c2'], ['c1'], ['c2']], kind: 'meta', rate: 1.2 },
        ],
      ),
    },
    {
      short: 'Requests',
      chapter: 'problem',
      title: 'Six replicas: one Pending while the nodes sit idle',
      body: [
        'For a sale, <code>Checkout</code> goes to 6 replicas. Two more fit (<code>node-1</code> to 7/8, <code>node-2</code> to 8/8). The sixth finds 1, 0 and 1 vCPU unrequested, stays <code>Pending</code>, and the scheduler records a <span class="term">FailedScheduling</span> event explaining why, node by node.',
        'Yet real CPU use is about 25% (illustrative): each <code>Checkout</code> burns about 0.4 of its 2 requested vCPU. The scheduler adds up <b>requests</b>, never actual usage, so booked-but-idle CPU is still full.',
      ],
      callout: { kind: 'insight', text: 'The Pod’s <code>PodScheduled</code> condition turns <code>False</code> with reason <code>Unschedulable</code>. The scheduler retries on its own when the cluster changes: a node added or uncordoned, a Pod deleted, a label set.' },
      changes: [
        '+ Checkout #6 Pending with a FailedScheduling event',
        '~ node-1 Checkout ×1 → ×2 (7/8), node-2 Checkout ×2 → ×3 (8/8)',
        '~ Feasible nodes 2 → 0',
        '~ Pending Pods 0 → 1',
      ],
      metrics: { candidates: { v: 0, tone: 'bad' }, pending: { v: 1, tone: 'bad' }, billing: '2/2', hosts: 1, zones: 1 },
      scene: scene(
        {
          ...topo(),
          ...nodes({ n1: '7/8 vCPU req', n2: '8/8 vCPU req', n3: '7/8 vCPU req', n4: 'cordoned' }, { n4: { dashed: true } }),
          pod: waiting('Checkout #6', CHECK, { sub: 'Pending · req 2 vCPU', tone: 'red', tags: [tag('FailedScheduling', 'red')] }),
          sched: sched({ sub: '0 feasible nodes', state: 'hot' }),
          api: api({ state: 'dim', sub: 'no binding' }),
          sf1: podBox('n1', 0, 'Storefront', STORE, { sub: 'req 3 vCPU', load: 0.25 }),
          co1: podBox('n1', 1, 'Checkout ×2', CHECK, { sub: 'uses ~0.4 / 2 each', load: 0.2 }),
          bi2: podBox('n2', 0, 'Billing ×2', BILL, { sub: 'req 1 vCPU each', load: 0.3 }),
          co2: podBox('n2', 1, 'Checkout ×3', CHECK, { sub: 'uses ~0.4 / 2 each', load: 0.2 }),
          db3: podBox('n3', 0, 'Orders DB', DB, { sub: 'req 7 vCPU', load: 0.3 }),
          rule: bottom('Warning  FailedScheduling  default-scheduler', [
            '! 0/4 nodes are available: 1 node(s) were unschedulable,',
            '!   3 Insufficient cpu.',
            '# requested: 22 of 24 vCPU · in use: ~6 vCPU (illustrative)',
          ]),
        },
        {
          q: queue({ style: 'fail', label: 'retry' }),
          c1: check('n1', { style: 'fail' }),
          c2: check('n2', { style: 'fail' }),
          c3: check('n3', { style: 'fail' }),
          c4: check('n4', { style: 'fail' }),
        },
        [
          { path: ['q'], kind: 'fail', rate: 0.6 },
          { paths: [['c1'], ['c2'], ['c3'], ['c4']], kind: 'fail', rate: 1.4 },
        ],
      ),
    },
    {
      short: 'Right-size',
      chapter: 'solution',
      title: 'Requests that match real use let all six fit',
      body: [
        '<code>Checkout</code> steadily uses about 0.4 vCPU (illustrative, from its metrics), so its request drops from 2 to <code>500m</code>. The Deployment rolls out new Pods, and each one goes through filter and score again with the smaller request.',
        'All six now fit: three on <code>node-1</code>, three on <code>node-2</code> (illustrative), with room left. Requests are a booking the scheduler trusts; padding them blocks other Pods even when the CPU is idle.',
      ],
      callout: { kind: 'tip', text: '<code>kubectl describe node</code> shows “Allocated resources”: the summed requests the scheduler sees. <code>kubectl top node</code> shows real usage. Compare the two before buying nodes.' },
      changes: [
        '~ Checkout requests.cpu 2 → 500m, rolled out as 6 new Pods',
        '~ node-1 7 → 4.5/8 and node-2 8 → 3.5/8 vCPU requested',
        '− FailedScheduling event',
        '~ Feasible nodes 0 → 3, Pending Pods 1 → 0',
      ],
      metrics: { candidates: 3, pending: 0, billing: '2/2', hosts: 1, zones: 1 },
      scene: scene(
        {
          ...topo(),
          ...nodes({ ...sizedSubs, n4: 'cordoned' }, { n4: { dashed: true } }),
          pod: waiting('Checkout ×6', CHECK, { sub: 'req 500m · all Running', tags: [tag('0 Pending', 'green')] }),
          sched: sched({ sub: '3 feasible nodes' }),
          api: api({ sub: '6 bindings' }),
          ...sizedPods(),
          rule: bottom('Right-sized requests (numbers illustrative)', [
            '+ Checkout requests.cpu: 500m ≈ observed use, not the worst burst',
            '+ node-1 4.5/8 · node-2 3.5/8 · node-3 7/8 vCPU requested',
            '# a 500m Pod now fits node-1, node-2 and node-3',
          ]),
        },
        {
          q: queue({ style: 'off' }),
          bd: bind({ tone: 'blue' }),
          c1: check('n1', { tone: 'green' }),
          c2: check('n2', { tone: 'green' }),
          c3: check('n3', { tone: 'green' }),
        },
        [
          { path: ['bd'], kind: 'meta', rate: 0.8 },
          { paths: [['c1'], ['c2']], kind: 'meta', rate: 1.2 },
        ],
      ),
    },
    {
      short: 'nodeSelector',
      chapter: 'solution',
      title: 'nodeSelector pins Analytics to the SSD node',
      body: [
        '<code>node-4</code> is back from patching (<code>kubectl uncordon</code>) with a local SSD, and ops gives it the <span class="term">node label</span> <code>disktype=ssd</code>. The nightly <code>Analytics</code> Job needs fast scratch disk.',
        'Its Pod template sets <span class="term">nodeSelector</span> <code>{ disktype: ssd }</code>: the node must carry every listed label with exactly that value. The <code>NodeAffinity</code> filter drops the other three nodes, so the only feasible node is <code>node-4</code>.',
      ],
      callout: { kind: 'tip', text: 'Nodes also carry well-known labels: <code>kubernetes.io/hostname</code>, <code>kubernetes.io/os</code>, <code>kubernetes.io/arch</code>, and on clouds <code>topology.kubernetes.io/zone</code> (list them with <code>kubectl get nodes --show-labels</code>).' },
      changes: [
        '+ node-4 uncordoned and labelled disktype=ssd',
        '+ Analytics on node-4 (req 2 vCPU)',
        '~ Pod being placed: Checkout → Analytics',
        '~ Feasible nodes 3 → 1',
      ],
      metrics: { candidates: 1, pending: 0, billing: '2/2', hosts: 1, zones: 1 },
      scene: scene(
        {
          ...topo(),
          ...nodes({ ...sizedSubs, n4: 'disktype=ssd' }),
          pod: waiting('Analytics', ANALYTICS, { sub: 'nodeSelector disktype: ssd' }),
          sched: sched({ sub: 'NodeAffinity filter' }),
          api: api({ sub: 'binds to node-4' }),
          ...sizedPods(),
          an4: podBox('n4', 0, 'Analytics', ANALYTICS, { sub: 'req 2 vCPU', tags: [tag('label match', 'green')] }),
          rule: bottom('nodeSelector: exact labels, all of them', [
            '> kubectl label node node-4 disktype=ssd',
            '> spec.nodeSelector: { disktype: ssd }',
            '+ node-4 matches · node-1, node-2, node-3 lack the label → filtered',
          ]),
        },
        {
          q: queue({ tone: 'violet' }),
          bd: bind({ tone: 'blue' }),
          c1: check('n1', { style: 'off' }),
          c2: check('n2', { style: 'off' }),
          c3: check('n3', { style: 'off' }),
          c4: check('n4', { tone: 'green' }),
        },
        [
          { path: ['q'], kind: 'watch', rate: 0.8 },
          { path: ['c4'], kind: 'meta', rate: 1 },
        ],
      ),
    },
    {
      short: 'Too rigid',
      chapter: 'problem',
      title: 'An exact-match selector strands the job',
      body: [
        'Ops upgrades <code>node-4</code> to an NVMe disk and relabels it <code>disktype=nvme</code>. That night the Job’s new Pod needs <code>disktype: ssd</code>, and no node has it.',
        'It stays <code>Pending</code> while the fastest disk in the cluster sits idle. <code>nodeSelector</code> can only say “this label equals this value, and that one too”. It has no “ssd or nvme”, no “anything but spot”, and no “prefer this, but run anyway”.',
      ],
      callout: { kind: 'warn', text: 'Labels are free text. A renamed value or a typo in either the node label or the selector looks exactly like a cluster with no room.' },
      changes: [
        '~ node-4 relabelled disktype=ssd → disktype=nvme',
        '− Analytics Pod on node-4 (last night’s run finished)',
        '+ FailedScheduling: 4 nodes didn’t match the selector',
        '~ Feasible nodes 1 → 0, Pending Pods 0 → 1',
      ],
      metrics: { candidates: { v: 0, tone: 'bad' }, pending: { v: 1, tone: 'bad' }, billing: '2/2', hosts: 1, zones: 1 },
      scene: scene(
        {
          ...topo(),
          ...nodes({ ...sizedSubs, n4: 'disktype=nvme' }),
          pod: waiting('Analytics', ANALYTICS, { sub: 'Pending · wants ssd', tone: 'red', tags: [tag('FailedScheduling', 'red')] }),
          sched: sched({ sub: '0 feasible nodes', state: 'hot' }),
          api: api({ state: 'dim', sub: 'no binding' }),
          ...sizedPods(),
          free4: podBox('n4', 0, 'no Pods', { icon: 'disk', tone: 'teal' }, { sub: '8 vCPU free · NVMe', state: 'dim', tags: [tag('label mismatch', 'red')] }),
          rule: bottom('Warning  FailedScheduling  default-scheduler', [
            '! 0/4 nodes are available: 4 node(s) didn\'t match',
            '!   Pod\'s node affinity/selector.',
            '# nodeSelector can only AND exact key=value pairs',
          ]),
        },
        {
          q: queue({ style: 'fail', label: 'retry' }),
          c1: check('n1', { style: 'fail' }),
          c2: check('n2', { style: 'fail' }),
          c3: check('n3', { style: 'fail' }),
          c4: check('n4', { style: 'fail' }),
        },
        [
          { path: ['q'], kind: 'fail', rate: 0.6 },
          { paths: [['c1'], ['c2'], ['c3'], ['c4']], kind: 'fail', rate: 1.4 },
        ],
      ),
    },
    {
      short: 'nodeAffinity',
      chapter: 'solution',
      title: 'Node affinity: hard rules with operators, soft rules with weights',
      body: [
        '<span class="term">Node affinity</span> (<code>spec.affinity.nodeAffinity</code>) replaces the selector. Its <code>requiredDuringScheduling<wbr>IgnoredDuringExecution</code> part is a filter with operators (<code>In</code>, <code>NotIn</code>, <code>Exists</code>, <code>DoesNotExist</code>, <code>Gt</code>, <code>Lt</code>): <code>disktype In [ssd, nvme]</code> matches <code>node-4</code>.',
        'Its <code>preferredDuringScheduling<wbr>IgnoredDuringExecution</code> part only scores: a matching node gets the term’s weight (1–100) added, and nothing is ever filtered out. <span class="term">IgnoredDuringExecution</span> means labels are checked at scheduling only: relabelling a node later leaves its running Pods alone.',
      ],
      callout: { kind: 'insight', text: 'Several <code>nodeSelectorTerms</code> are ORed; expressions inside one term are ANDed. If a Pod has both <code>nodeSelector</code> and node affinity, both must match.' },
      changes: [
        '+ requiredDuringScheduling… disktype In [ssd, nvme]',
        '+ preferredDuringScheduling… weight 50: disktype In [nvme]',
        '+ Analytics on node-4 again',
        '− node-4 “no Pods” marker',
        '~ Feasible nodes 0 → 1, Pending Pods 1 → 0',
      ],
      metrics: { candidates: 1, pending: 0, billing: '2/2', hosts: 1, zones: 1 },
      scene: scene(
        {
          ...topo(),
          ...nodes({ ...sizedSubs, n4: 'disktype=nvme' }),
          pod: waiting('Analytics', ANALYTICS, { sub: 'nodeAffinity: ssd or nvme' }),
          sched: sched({ sub: 'filter + weight' }),
          api: api({ sub: 'binds to node-4' }),
          ...sizedPods(),
          an4: podBox('n4', 0, 'Analytics', ANALYTICS, { sub: 'req 2 vCPU', tags: [tag('In [ssd, nvme]', 'green')] }),
          rule: bottom('spec.affinity.nodeAffinity', [
            '+ required…: matchExpressions: disktype In [ssd, nvme]   (filter)',
            '+ preferred…: weight: 50 · disktype In [nvme]            (score only)',
            '# IgnoredDuringExecution: later label changes never evict the Pod',
          ]),
        },
        {
          q: queue({ tone: 'violet' }),
          bd: bind({ tone: 'blue' }),
          c1: check('n1', { style: 'off' }),
          c2: check('n2', { style: 'off' }),
          c3: check('n3', { style: 'off' }),
          c4: check('n4', { tone: 'green' }),
        },
        [
          { path: ['q'], kind: 'watch', rate: 0.8 },
          { path: ['c4'], kind: 'meta', rate: 1 },
          { path: ['bd'], kind: 'meta', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'One node',
      chapter: 'problem',
      title: 'Both Billing replicas die with one node',
      body: [
        '<code>node-2</code> kernel-panics and reboots. Both <code>Billing</code> replicas were on it. They were created when <code>node-2</code> was the only node with room, and the scheduler never moves a running Pod afterwards.',
        'Checkout keeps three replicas on <code>node-1</code>, but Billing is fully down. Its Pods are not recreated elsewhere for minutes: by default a Pod tolerates an unreachable node for 300 seconds (taints come next lesson). The default spreading score is only a preference, useless when one node fits.',
      ],
      callout: { kind: 'warn', text: 'Scoring spreads replicas when it can. Nothing in the default setup <b>guarantees</b> two replicas never share a node.' },
      changes: [
        '− Analytics (the night’s run finished)',
        '~ node-2 down: Billing ×2 and Checkout ×3 lost',
        '~ Billing up 2/2 → 0/2, Zones with Billing 1 → 0',
      ],
      metrics: { candidates: null, pending: 0, billing: { v: '0/2', tone: 'bad' }, hosts: { v: 1, tone: 'bad' }, zones: { v: 0, tone: 'bad' } },
      scene: scene(
        {
          ...topo(),
          ...nodes({ n1: '4.5/8 vCPU req', n2: 'NotReady', n3: '7/8 vCPU req', n4: 'disktype=nvme' }, { n2: { state: 'down' } }),
          pod: waiting('Billing', BILL, { sub: 'shoppers can’t pay', tone: 'red', tags: [tag('0/2 replicas up', 'red')] }),
          sched: sched({ sub: 'nothing to place' }),
          api: api({ sub: 'node-2 NotReady' }),
          sf1: podBox('n1', 0, 'Storefront', STORE, { sub: 'req 3 vCPU' }),
          co1: podBox('n1', 1, 'Checkout ×3', CHECK, { sub: 'still serving' }),
          bi2: podBox('n2', 0, 'Billing ×2', BILL, { sub: 'both replicas here', tone: 'red', state: 'down' }),
          co2: podBox('n2', 1, 'Checkout ×3', CHECK, { sub: 'lost', state: 'down' }),
          db3: podBox('n3', 0, 'Orders DB', DB, { sub: 'req 7 vCPU' }),
          rule: bottom('Why Billing was packed on node-2', [
            '! placed months ago when node-2 was the only node with room',
            '! the scheduler decides once; it never rebalances running Pods',
            '! replacements wait out the 300 s unreachable toleration',
          ]),
        },
        {
          bill: link('pod', 'n2', { fromSide: 'b', toSide: 't', toShift: 40, style: 'fail', label: 'down', mid: 0.6 }),
        },
        [{ path: ['bill'], kind: 'fail', rate: 0.8 }],
      ),
    },
    {
      short: 'Pod affinity',
      chapter: 'solution',
      title: 'Anti-affinity splits Billing; affinity keeps it near Orders DB',
      body: [
        '<span class="term">Inter-pod affinity</span> places a Pod by the labels of Pods already running in a domain, named by a <span class="term">topologyKey</span> node label. Billing adds required <code>podAntiAffinity</code> to <code>app: billing</code> with <code>kubernetes.io/hostname</code>: no node may hold two replicas.',
        'It also adds preferred <code>podAffinity</code> (weight 100) to <code>app: orders-db</code> with <code>topology.kubernetes.io/zone</code>: favour the zone where Orders DB runs. With <code>node-2</code> back, the rollout puts Billing on <code>node-3</code> and <code>node-4</code>, both in <code>zone-b</code>.',
      ],
      callout: { kind: 'tip', text: 'Without <code>namespaces</code> or <code>namespaceSelector</code>, the label selector only matches Pods in the Pod’s own namespace.' },
      changes: [
        '+ podAntiAffinity (required, kubernetes.io/hostname) on app: billing',
        '+ podAffinity (preferred, weight 100, zone) to app: orders-db',
        '− Billing ×2 from node-2',
        '~ node-2 back; Billing rescheduled to node-3 and node-4',
        '~ Billing up 0/2 → 2/2, Billing nodes 1 → 2, Zones with Billing 0 → 1 (zone-b)',
      ],
      metrics: { candidates: 2, pending: 0, billing: '2/2', hosts: 2, zones: 1 },
      scene: scene(
        {
          ...topo(),
          ...nodes({ n1: '4.5/8 vCPU req', n2: '1.5/8 vCPU req', n3: '8/8 vCPU req', n4: '1/8 vCPU req' }),
          pod: waiting('Billing ×2', BILL, { sub: 'apart, near Orders DB', tags: [tag('2/2 up', 'green')] }),
          sched: sched({ sub: 'InterPodAffinity' }),
          api: api({ sub: '2 bindings' }),
          sf1: podBox('n1', 0, 'Storefront', STORE, { sub: 'req 3 vCPU' }),
          co1: podBox('n1', 1, 'Checkout ×3', CHECK, { sub: 'req 500m each' }),
          co2: podBox('n2', 1, 'Checkout ×3', CHECK, { sub: 'req 500m each' }),
          db3: podBox('n3', 0, 'Orders DB', DB, { sub: 'app: orders-db' }),
          bi3: podBox('n3', 1, 'Billing', BILL, { sub: 'replica 1', tags: [tag('near Orders DB', 'green')] }),
          bi4: podBox('n4', 1, 'Billing', BILL, { sub: 'replica 2', tags: [tag('not with replica 1', 'green')] }),
          rule: bottom('spec.affinity for Billing', [
            '+ podAntiAffinity required: app=billing · kubernetes.io/hostname',
            '+ podAffinity preferred, weight 100: app=orders-db · topology.kubernetes.io/zone',
            '# replica 2: node-2 (old Pod), node-3 out → node-4 (zone-b) beats node-1',
          ]),
        },
        {
          bd: bind({ tone: 'blue' }),
          c3: check('n3', { tone: 'green' }),
          c4: check('n4', { tone: 'green' }),
        },
        [
          { paths: [['c3'], ['c4']], kind: 'meta', rate: 1.2 },
          { path: ['bd'], kind: 'meta', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'Costs',
      chapter: 'tradeoff',
      title: 'Inter-pod rules cost CPU, can strand Pods and fight each other',
      body: [
        'To check them, the scheduler must look at Pods already running on every node it considers. The Kubernetes docs warn this “can slow down scheduling in large clusters significantly” and advise against these rules in clusters larger than several hundred nodes.',
        'Required rules fail closed: with four nodes, a fifth Billing replica stays <code>Pending</code>, and every node with room reports <code>didn\'t match pod anti-affinity rules</code>. And the rules pull against each other: affinity put both replicas in <code>zone-b</code>, so one zone outage still takes Billing down.',
      ],
      callout: { kind: 'tip', text: 'Prefer <code>preferred…</code> anti-affinity unless two replicas on one node is truly unacceptable, and keep inter-pod rules for the few workloads that need them.' },
      changes: [
        '+ Billing #5 (if scaled to 5): no node passes the filters',
        '~ zone-b holds both Billing replicas (one zone outage = Billing down)',
        '~ Feasible nodes 2 → none (nothing placed), Zones with Billing flagged',
      ],
      metrics: { candidates: null, pending: 0, billing: '2/2', hosts: 2, zones: { v: 1, tone: 'warn' } },
      scene: step11Scene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'What decides where a Pod runs',
      body: [
        `<ul class="takeaways">
          <li><b>Filter → score → bind:</b> <code>kube-scheduler</code> drops nodes that cannot run the Pod and ranks the rest. The winner goes into <code>spec.nodeName</code>, one Pod per cycle.</li>
          <li><b>Requests, not usage:</b> <code>NodeResourcesFit</code> counts booked requests, so idle-but-requested CPU still yields <code>FailedScheduling</code> “Insufficient cpu”. Right-size requests first.</li>
          <li><b>nodeSelector:</b> exact node labels, all of them. Simple, but no OR, NOT or preference.</li>
          <li><b>Node affinity:</b> <code>required…</code> filters with operators, <code>preferred…</code> only adds weight (1–100). Both are <code>IgnoredDuringExecution</code>: running Pods stay put.</li>
          <li><b>Pod (anti-)affinity:</b> places by other Pods’ labels within a <code>topologyKey</code> domain. Use it sparingly: it is expensive and required rules can leave Pods Pending.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Taints, Topology Spread &amp; Disruption Budgets</b>. Keep Pods off special nodes, spread replicas evenly across zones, and drain nodes without an outage.' },
      metrics: { candidates: null, pending: 0, billing: '2/2', hosts: 2, zones: { v: 1, tone: 'warn' } },
      scene: step11Scene,
    },
  ],
};
