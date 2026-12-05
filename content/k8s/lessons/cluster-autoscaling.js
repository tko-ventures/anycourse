import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// The cast: Harbor Shop's worker nodes in a row of up to five slots (4 vCPU allocatable each,
// illustrative), kube-scheduler top left above node-1, the Pods waiting for a node in the middle of
// the top row, the node autoscaler (Cluster Autoscaler, later Karpenter) and the cloud API top right.
// Every vCPU figure is illustrative. "CPU requested" = summed requests ÷ summed allocatable.
const SLOT = { n1: 81, n2: 239, n3: 397, n4: 555, n5: 713, n6: 713 };
const ROW = [212, 270];

const CHECK = { icon: 'service', tone: 'blue' };
const STORE = { icon: 'cart', tone: 'orange' };
const BILL = { icon: 'card', tone: 'green' };
const FULFIL = { icon: 'truck', tone: 'teal' };
const ANALYTICS = { icon: 'chart', tone: 'violet' };
const HOLD = { icon: 'box', tone: 'slate' };

const node = (id, name, sub, o = {}) => zone(SLOT[id], 244, 150, 176, name, { tone: 'slate', sub, ...o });
const pod = (id, row, label, look, sub, o = {}) => box(SLOT[id], ROW[row], label, { ...look, sub, w: 140, h: 46, ...o });

const sched = (o = {}) => box(92, 58, 'kube-scheduler', { icon: 'controller', tone: 'blue', w: 168, h: 50, ...o });
const pend = (label, sub, o = {}) => box(310, 58, label, { ...CHECK, sub, w: 212, h: 50, ...o });
const auto = (label, sub, o = {}) => box(540, 58, label, { icon: 'controller', tone: 'blue', sub, w: 196, h: 50, ...o });
const cloud = (sub, o = {}) => box(726, 58, 'Cloud API', { icon: 'cloud', tone: 'slate', sub, w: 140, h: 50, ...o });
const bottom = (title, lines, o = {}) => panel(400, 420, title, lines, { w: 700, ...o });

const queue = (o = {}) => link('pend', 'sched', { ...o });
const watch = (o = {}) => link('pend', 'auto', { ...o });
const call = (o = {}) => link('auto', 'cloud', { ...o });
const bind = (to, o = {}) => link('sched', to, { fromSide: 'b', toSide: 't', mid: 0.55, toShift: to === 'n5' || to === 'n6' ? -35 : 0, ...o });
const boot = (to, o = {}) => link('cloud', to, { fromSide: 'b', toSide: 't', toShift: 25, label: 'new VM', ...o });

// The three original nodes, steady state (3.5 of 4 vCPU requested each).
const n1 = (o = {}) => ({
  n1: node('n1', 'node-1', '3.5/4 vCPU', o.n1),
  s1: pod('n1', 0, 'Storefront', STORE, 'req 1.5 vCPU'),
  c1: pod('n1', 1, 'Checkout ×2', CHECK, '1 vCPU each', o.c1),
});
const n2 = (o = {}) => ({
  n2: node('n2', 'node-2', '3.5/4 vCPU', o.n2),
  b2: pod('n2', 0, 'Billing', BILL, 'req 1.5 vCPU'),
  c2: pod('n2', 1, 'Checkout ×2', CHECK, '1 vCPU each', o.c2),
});
const n3 = (o = {}) => ({
  n3: node('n3', 'node-3', '3.5/4 vCPU', o.n3),
  f3: pod('n3', 0, 'Fulfillment', FULFIL, 'req 1.5 vCPU'),
  a3: pod('n3', 1, 'Analytics ×2', ANALYTICS, '1 vCPU each', o.a3),
});
const base = (o = {}) => ({ ...n1(o), ...n2(o), ...n3(o) });

// node-4 from Cluster Autoscaler's scale-up, left with two Checkout Pods after scale-in.
const n4 = (sub, label, o = {}) => ({
  n4: node('n4', 'node-4', sub, o.zone),
  c4: pod('n4', 0, label, CHECK, '1 vCPU each', o.pod),
});

// After the flash sale lands (steps 9–12): node-3 runs Checkout instead of Analytics, node-4 is full.
const afterPreempt = (o = {}) => ({
  ...n1(),
  ...n2(),
  n3: node('n3', 'node-3', '3.5/4 vCPU', o.n3),
  f3: pod('n3', 0, 'Fulfillment', FULFIL, 'req 1.5 vCPU'),
  a3: pod('n3', 1, 'Checkout ×2', CHECK, '1 vCPU each', o.a3),
  ...n4('4/4 vCPU', 'Checkout ×4'),
});

const step11Nodes = () => ({
  ...afterPreempt(),
  n5: node('n5', 'node-5', '4/4 vCPU'),
  h5: pod('n5', 0, 'Analytics ×2', ANALYTICS, 'Job Pods'),
  p5: pod('n5', 1, 'headroom ×2', HOLD, 'priority −10', { tags: [tag('evicted first', 'amber')] }),
});

const step11Scene = scene(
  {
    sched: sched({ sub: 'evicts −10 first' }),
    pend: pend('next Checkout spike', 'preempts headroom', { tags: [tag('starts in seconds', 'green')] }),
    auto: auto('Karpenter', 'refills headroom'),
    cloud: cloud('5 VMs'),
    ...step11Nodes(),
    rule: bottom('Overprovisioning with placeholder Pods', [
      '> PriorityClass overprovisioning: value -10',
      '> Deployment headroom: pause image, terminationGracePeriodSeconds: 0',
      '! cost: 2 vCPU always booked, never used',
    ]),
  },
  {
    b5: bind('n5', { tone: 'blue', mid: 0.3, style: 'dashed' }),
    w: watch({ style: 'dashed' }),
  },
  [{ path: ['b5'], kind: 'denied', rate: 0.5 }],
);

export default {
  id: 'cluster-autoscaling',
  title: 'Cluster Autoscaler, Karpenter & Preemption',
  summary: 'When Pods outgrow the nodes: add nodes, remove idle ones, and let critical Pods jump the queue.',
  minutes: 12,
  level: 'intermediate',
  metrics: [
    { key: 'pending', label: 'Pending Pods', better: 'lower' },
    { key: 'nodes', label: 'Worker nodes' },
    { key: 'util', label: 'CPU requested', unit: '%' },
    { key: 'preempted', label: 'Preempted Pods' },
  ],
  legend: [
    ['watch', 'autoscaler watch'],
    ['meta', 'API call / binding'],
    ['fail', 'unschedulable'],
    ['denied', 'preempted / evicted'],
  ],
  goals: [
    { text: 'Why node autoscalers react to Pending Pods, not to CPU usage', step: 3 },
    { text: 'When Cluster Autoscaler removes a node, and what blocks it', step: 4 },
    { text: 'Why fixed node groups strand Pods, and how Karpenter NodePools and NodeClaims pick machines', step: 6 },
    { text: 'How Karpenter consolidation and disruption budgets shrink the cluster safely', step: 7 },
    { text: 'How PriorityClass preemption lands critical Pods while new nodes boot', step: 9 },
    { text: 'How low-priority placeholder Pods buy headroom, and what that costs', step: 11 },
  ],
  // Goal 2 (scale-down) is taught in step 4; step 3 only covers scale-up.
  // Step 4 names the real annotation in full (cluster-autoscaler.kubernetes.io/safe-to-evict).
  checks: { ignore: ['goal-step@goal 2', 'long-text@step 4'] },
  quiz: [
    {
      q: 'Every <code>Checkout</code> Pod burns 90% of its CPU, the nodes are hot, yet nothing is <code>Pending</code>. What does Cluster Autoscaler do?',
      options: [
        'Adds a node, because average node CPU usage is above the threshold',
        'Nothing: it adds nodes only for Pods the scheduler could not place',
        'Raises the Pods’ CPU requests so that new nodes become necessary',
      ],
      answer: 1,
      why: 'Scale-up is triggered by unschedulable Pods, never by usage. Hot Pods are the HPA’s job: it adds replicas, and only if those cannot be placed does a node autoscaler add nodes.',
    },
    {
      q: '<code>node-4</code> has 1 of 4 vCPU requested for an hour, but Cluster Autoscaler never removes it. Its only Pod would fit elsewhere but has a 1 GiB <code>emptyDir</code> scratch volume. Why?',
      options: [
        'The node must stay below 50% for 24 hours before it is removed',
        'Nodes are only removed when completely empty of all Pods',
        'Pods with local storage block removal unless annotated safe to evict',
      ],
      answer: 2,
      why: 'Local storage (<code>emptyDir</code> not in memory, <code>hostPath</code>) blocks scale-down unless the Pod lists those volumes in the <code>cluster-autoscaler.kubernetes.io/safe-to-evict-local-volumes</code> annotation (or carries <code>safe-to-evict: "true"</code>). Underused non-empty nodes are removed after 10 minutes by default.',
    },
    {
      q: 'A 6-vCPU Pod stays Pending with “pod didn’t trigger scale-up (it wouldn’t fit if a new node is added)”. What would Karpenter do differently?',
      options: [
        'Launch an instance type big enough, if the NodePool allows one',
        'Add three 4-vCPU nodes and split the Pod’s request across them',
        'Wait until a 4-vCPU node frees 6 vCPU, then bind the Pod there',
      ],
      answer: 0,
      why: 'Cluster Autoscaler can only grow node groups whose machine shape is fixed. Karpenter sizes a NodeClaim from the Pending Pods and any instance type the NodePool’s requirements allow. A Pod always runs on one node; its request is never split.',
    },
    {
      q: '<code>Checkout</code> (priority 100000) is Pending; <code>Analytics</code> (priority 100) has a PDB with 0 disruptions allowed. What does kube-scheduler do?',
      options: [
        'Leaves Checkout Pending, since evicting Analytics would break its PDB',
        'Prefers victims whose PDB allows it, but preempts Analytics if needed',
        'Asks the autoscaler for a node first and preempts only if that fails',
      ],
      answer: 1,
      why: 'PDBs are respected on a best-effort basis during preemption. With no other victims, the lower-priority Pods are removed anyway; the autoscaler is not consulted.',
    },
  ],
  steps: [
    {
      short: 'Ceiling',
      chapter: 'setup',
      title: 'Three nodes, 88% of CPU already booked',
      body: [
        'Harbor Shop runs three worker nodes with 4 vCPU allocatable each (sizes illustrative). Their Pods request 10.5 of the 12 vCPU: 88% <b>CPU requested</b>, the number this lesson tracks. Four <code>Checkout</code> replicas each request 1 vCPU, and nightly <code>Analytics</code> batch Pods share <code>node-3</code>.',
        'A HorizontalPodAutoscaler watches <code>Checkout</code>. It adds Pods, but nothing yet adds <b>nodes</b>: the cluster is exactly as big as someone made it.',
      ],
      callout: { kind: 'insight', text: 'The scheduler places Pods by requests, not by usage. Every node here has 0.5 vCPU unrequested, whatever its real CPU load.' },
      metrics: { pending: 0, nodes: 3, util: 88, preempted: 0 },
      scene: scene(
        {
          sched: sched({ sub: 'queue empty' }),
          pend: pend('Checkout ×4', 'HPA: 4 replicas', { tags: [tag('all Running', 'green')] }),
          auto: auto('No node autoscaler', 'cluster size fixed', { state: 'dim' }),
          cloud: cloud('3 VMs', { state: 'dim' }),
          ...base(),
          rule: bottom('Harbor Shop workers (sizes illustrative)', [
            '# 3 nodes × 4 vCPU allocatable = 12 vCPU',
            '# requested: 3.5 + 3.5 + 3.5 = 10.5 vCPU → 88%',
            '> free per node: 0.5 vCPU · a Checkout Pod requests 1 vCPU',
          ]),
        },
        { b1: bind('n1', { style: 'off' }) },
        [],
      ),
    },
    {
      short: 'Wall',
      chapter: 'problem',
      title: 'The HPA asks for 10 Pods; six have nowhere to go',
      body: [
        'A sale starts. The HPA raises <code>Checkout</code> from 4 to 10 replicas, and the ReplicaSet creates six Pods. Each needs 1 vCPU, and every node has 0.5 left. Filtering rejects all three nodes, so the Pods stay <code>Pending</code> with a <code>FailedScheduling</code> event.',
        'CPU requested stays at 88%: a Pending Pod books nothing. The HPA did its job. The cluster has run out of room, and the scheduler can only retry.',
      ],
      callout: { kind: 'warn', text: 'All Pods here have the default priority, 0. The scheduler finds no lower-priority Pod to evict: “No preemption victims found for incoming pod”.' },
      changes: [
        '+ 6 Checkout Pods Pending with FailedScheduling',
        '~ HPA: 4 → 10 replicas',
        '~ Pending Pods 0 → 6',
      ],
      metrics: { pending: { v: 6, tone: 'bad' }, nodes: 3, util: 88, preempted: 0 },
      scene: scene(
        {
          sched: sched({ sub: '0/3 nodes fit', state: 'hot' }),
          pend: pend('Checkout ×6', 'Pending · req 1 vCPU each', { tone: 'red', tags: [tag('FailedScheduling', 'red')] }),
          auto: auto('No node autoscaler', 'cluster size fixed', { state: 'dim' }),
          cloud: cloud('3 VMs', { state: 'dim' }),
          ...base(),
          rule: bottom('Warning  FailedScheduling  default-scheduler', [
            '! 0/3 nodes are available: 3 Insufficient cpu.',
            '! preemption: … No preemption victims found for incoming pod.',
            '# 6 Pods × 1 vCPU wanted · 3 × 0.5 vCPU free, in pieces too small',
          ]),
        },
        { q: queue({ style: 'fail' }) },
        [{ path: ['q'], kind: 'fail', rate: 0.8 }],
      ),
    },
    {
      short: 'Scale up',
      chapter: 'solution',
      title: 'Cluster Autoscaler adds nodes for Pods that cannot be placed',
      body: [
        '<span class="term">Cluster Autoscaler</span> (CA) is a controller that resizes cloud node groups. Every 10 s (<code>--scan-interval</code>) it looks for Pods the scheduler marked unschedulable. A <span class="term">node group</span> is a cloud VM group of identical machines, here <code>workers-4cpu</code>. CA simulates the Pods on a template node of the group and sees they need two more. It asks the cloud to grow the group from 3 to 5.',
        'The two VMs boot and register, and <code>kube-scheduler</code> binds three Pods to each. CA does not place Pods itself.',
      ],
      callout: { kind: 'insight', text: 'CA ignores CPU usage. A busy cluster with nothing Pending gets no node; an idle one with a Pending Pod does. Its FAQ calls metric-based node-group autoscalers incompatible with it.' },
      changes: [
        '+ Cluster Autoscaler watching Pending Pods',
        '+ node-4 and node-5 from node group workers-4cpu, Checkout ×3 each',
        '~ Pending Pods 6 → 0, worker nodes 3 → 5',
        '~ CPU requested 88% → 83% (16.5 of 20 vCPU)',
      ],
      metrics: { pending: 0, nodes: 5, util: 83, preempted: 0 },
      scene: scene(
        {
          sched: sched({ sub: 'binds to new nodes' }),
          pend: pend('Checkout ×6', 'were Pending', { tags: [tag('TriggeredScaleUp', 'green')] }),
          auto: auto('Cluster Autoscaler', 'scan every 10 s'),
          cloud: cloud('group 3 → 5'),
          ...base(),
          n4: node('n4', 'node-4', '3/4 vCPU', { tone: 'green' }),
          c4: pod('n4', 0, 'Checkout ×3', CHECK, '1 vCPU each'),
          n5: node('n5', 'node-5', '3/4 vCPU', { tone: 'green' }),
          c5: pod('n5', 0, 'Checkout ×3', CHECK, '1 vCPU each'),
          rule: bottom('Scale-up, as Cluster Autoscaler does it', [
            '# 1. find Pods with PodScheduled=False, reason Unschedulable',
            '# 2. simulate them on a template node of each node group',
            '+ 3. resize the chosen group: 3 → 5 · 4. scheduler binds when nodes join',
          ]),
        },
        {
          w: watch(),
          api: call(),
          v4: boot('n4', { fromShift: -30, toShift: 30, label: undefined }),
          v5: boot('n5', { fromShift: 8 }),
          b4: bind('n4', { tone: 'blue', mid: 0.45, toShift: -30 }),
        },
        [
          { path: ['w'], kind: 'watch', rate: 1 },
          { path: ['api'], kind: 'meta', rate: 0.8 },
          { paths: [['v4'], ['v5']], kind: 'meta', rate: 0.8 },
          { path: ['b4'], kind: 'meta', rate: 1 },
        ],
      ),
    },
    {
      short: 'Scale down',
      chapter: 'technique',
      title: 'Removing a node is slow on purpose',
      body: [
        'The sale ends and the HPA scales <code>Checkout</code> to 6, leaving one Pod each on <code>node-4</code> and <code>node-5</code> (illustrative): 1 of 4 vCPU, 25%. CA marks a node unneeded when both its CPU and memory requests are below half its allocatable (<code>--scale-down-utilization-threshold</code> 0.5) and its Pods fit elsewhere.',
        'It waits until the node has been unneeded for 10 minutes (<code>--scale-down-unneeded-time</code>), and not within 10 minutes of a scale-up (<code>--scale-down-delay-after-add</code>). Then it evicts the Pods, respecting PodDisruptionBudgets, and deletes the VM. <code>node-4</code> now holds 2 of 4 vCPU, exactly 50%, so it stays.',
      ],
      callout: { kind: 'warn', text: 'A node also stays if a Pod has local storage, has no controller, has a PDB that allows no disruption, or carries <code>cluster-autoscaler.kubernetes.io/safe-to-evict: "false"</code>.' },
      changes: [
        '~ HPA: Checkout 10 → 6 replicas',
        '~ node-5 drained after 10 min unneeded, its Checkout Pod moved to node-4',
        '− node-5 deleted',
        '~ Worker nodes 5 → 4, CPU requested 83% → 78% (12.5 of 16 vCPU)',
      ],
      metrics: { pending: 0, nodes: 4, util: 78, preempted: 0 },
      scene: scene(
        {
          sched: sched({ sub: 'reschedules Pod' }),
          pend: pend('Checkout ×6', 'HPA scaled in', { state: 'dim' }),
          auto: auto('Cluster Autoscaler', 'node-5 unneeded 10 min'),
          cloud: cloud('group 5 → 4'),
          ...base(),
          ...n4('2/4 vCPU', 'Checkout ×2', { pod: { tags: [tag('50%: stays', 'amber')] } }),
          n5: node('n5', 'node-5', 'deleted', { state: 'down', dashed: true }),
          c5: pod('n5', 0, 'Checkout ×1', CHECK, 'evicted', { state: 'dim' }),
          rule: bottom('Scale-down defaults (Cluster Autoscaler FAQ)', [
            '# --scale-down-utilization-threshold 0.5 (requests ÷ allocatable)',
            '# --scale-down-unneeded-time 10m · --scale-down-delay-after-add 10m',
            '> non-empty nodes go one at a time; evictions respect PDBs',
          ]),
        },
        {
          api: call(),
          b4: bind('n4', { tone: 'blue', mid: 0.45 }),
        },
        [
          { path: ['api'], kind: 'meta', rate: 0.6 },
          { path: ['b4'], kind: 'meta', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Rigid groups',
      chapter: 'problem',
      title: 'A 6-vCPU Pod fits no node the group can make',
      body: [
        'The nightly <code>Analytics</code> report now runs as one Pod requesting 6 vCPU (illustrative). No node has room, so it is unschedulable. CA simulates a new <code>workers-4cpu</code> node, sees 6 vCPU will never fit on 4, and records <code>NotTriggerScaleUp</code> on the Pod. It stays Pending.',
        'With CA, every machine shape is a node group someone must create first: one per instance size, often one per zone and one for Spot. With several groups, an <span class="term">expander</span> picks which to grow; the default, <code>least-waste</code>, picks the one left with the least idle CPU.',
      ],
      callout: { kind: 'tip', text: 'Other expanders: <code>random</code>, <code>most-pods</code>, <code>price</code>, <code>priority</code> (your own ranking of groups). They choose among groups; none invents a new machine shape.' },
      changes: [
        '+ Analytics report Pod (6 vCPU) Pending with NotTriggerScaleUp',
        '− node-5 (deleted) and its evicted Checkout ×1',
        '~ Pending Pods 0 → 1',
      ],
      metrics: { pending: { v: 1, tone: 'bad' }, nodes: 4, util: 78, preempted: 0 },
      scene: scene(
        {
          sched: sched({ sub: '0/4 nodes fit', state: 'hot' }),
          pend: pend('Analytics report', 'Pending · req 6 vCPU', { ...ANALYTICS, tone: 'red', tags: [tag('NotTriggerScaleUp', 'red')] }),
          auto: auto('Cluster Autoscaler', 'no group fits', { state: 'hot' }),
          cloud: cloud('4-vCPU groups', { state: 'dim' }),
          ...base(),
          ...n4('2/4 vCPU', 'Checkout ×2'),
          rule: bottom('Normal  NotTriggerScaleUp  cluster-autoscaler', [
            '! pod didn’t trigger scale-up (it wouldn’t fit if a new node is added)',
            '# fix with CA: create another node group with bigger machines,',
            '# then let the expander (default least-waste) choose between groups',
          ]),
        },
        {
          q: queue({ style: 'fail' }),
          w: watch({ style: 'fail' }),
        },
        [
          { path: ['q'], kind: 'fail', rate: 0.6 },
          { path: ['w'], kind: 'fail', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'Karpenter',
      chapter: 'solution',
      title: 'Karpenter sizes a machine for the Pods that are waiting',
      body: [
        'Harbor Shop moves its workers to <span class="term">Karpenter</span>, a node autoscaler without node groups. A <span class="term">NodePool</span> (<code>karpenter.sh/v1</code>) lists what is allowed: instance types or families, zones, CPU architecture, Spot or on-demand, and <code>limits</code> on total size.',
        'Karpenter reads the Pending Pods’ requests, node selectors, affinities, tolerations and spread rules. It then creates a <span class="term">NodeClaim</span>: its request for one machine, mapped one-to-one to a cloud instance and a Node. Here it launches an 8-vCPU instance (illustrative) and <code>kube-scheduler</code> binds the report Pod there.',
      ],
      callout: { kind: 'tip', text: 'Karpenter is a library that cloud providers build on; the Kubernetes docs list AWS and Azure providers. Cluster Autoscaler supports many more clouds.' },
      changes: [
        '~ Cluster Autoscaler → Karpenter with NodePool default',
        '+ NodeClaim → node-6 (8 vCPU), Analytics report bound there',
        '~ Pending Pods 1 → 0, worker nodes 4 → 5',
        '~ CPU requested 78% → 77% (18.5 of 24 vCPU)',
      ],
      metrics: { pending: 0, nodes: 5, util: 77, preempted: 0 },
      scene: scene(
        {
          sched: sched({ sub: 'binds to node-6' }),
          pend: pend('Analytics report', 'was Pending · req 6 vCPU', { ...ANALYTICS, tags: [tag('fits node-6', 'green')] }),
          auto: auto('Karpenter', 'NodePool: default'),
          cloud: cloud('launch 8 vCPU'),
          ...base(),
          ...n4('2/4 vCPU', 'Checkout ×2'),
          n6: node('n6', 'node-6', '6/8 vCPU', { tone: 'green' }),
          r6: pod('n6', 0, 'Analytics', ANALYTICS, 'report · 6 vCPU'),
          rule: bottom('NodePool (karpenter.sh/v1) → NodeClaim', [
            '> requirements: karpenter.sh/capacity-type In [spot, on-demand]',
            '>   kubernetes.io/arch In [amd64, arm64] · zones · instance families',
            '+ NodeClaim sized from Pending Pods → instance type that fits',
          ]),
        },
        {
          w: watch(),
          api: call(),
          v6: boot('n6'),
          b6: bind('n6', { tone: 'blue', mid: 0.3 }),
        },
        [
          { path: ['w'], kind: 'watch', rate: 1 },
          { path: ['api'], kind: 'meta', rate: 0.8 },
          { path: ['v6'], kind: 'meta', rate: 0.8 },
          { path: ['b6'], kind: 'meta', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Consolidate',
      chapter: 'technique',
      title: 'Consolidation removes the node as soon as it is idle',
      body: [
        'The report finishes and <code>node-6</code> is empty. Karpenter’s <span class="term">consolidation</span> deletes empty nodes. It also removes or replaces underused ones when their Pods fit elsewhere or on one cheaper node. The defaults are <code>consolidationPolicy: WhenEmptyOrUnderutilized</code> and <code>consolidateAfter: 0s</code>: no 10-minute wait as with CA.',
        'A <span class="term">disruption budget</span> caps how many nodes it may disrupt at once (default <code>nodes: 10%</code>). Evictions go through the Eviction API, so PDBs hold. A Pod annotated <code>karpenter.sh/do-not-disrupt: "true"</code> keeps its node.',
      ],
      callout: { kind: 'tip', text: 'Karpenter also replaces nodes on purpose: <code>expireAfter</code> (default <code>720h</code>) retires old nodes, and drift detection replaces nodes that no longer match their NodePool.' },
      changes: [
        '− Analytics report (Job done)',
        '− node-6 consolidated: empty, deleted',
        '~ Worker nodes 5 → 4, CPU requested 77% → 78%',
      ],
      metrics: { pending: 0, nodes: 4, util: 78, preempted: 0 },
      scene: scene(
        {
          sched: sched({ sub: 'queue empty' }),
          pend: pend('Analytics report', 'Completed', { ...ANALYTICS, state: 'dim' }),
          auto: auto('Karpenter', 'consolidating'),
          cloud: cloud('delete node-6'),
          ...base(),
          ...n4('2/4 vCPU', 'Checkout ×2'),
          n6: node('n6', 'node-6', 'deleted', { state: 'down', dashed: true }),
          rule: bottom('NodePool spec.disruption (defaults)', [
            '> consolidationPolicy: WhenEmptyOrUnderutilized · consolidateAfter: 0s',
            '> budgets: [{ nodes: 10% }]',
            '# blocked by: PDBs, karpenter.sh/do-not-disrupt: "true" on a Pod',
          ]),
        },
        { api: call() },
        [{ path: ['api'], kind: 'meta', rate: 0.6 }],
      ),
    },
    {
      short: 'Boot lag',
      chapter: 'problem',
      title: 'A flash sale outruns the boot of a new node',
      body: [
        'A flash sale: the HPA takes <code>Checkout</code> from 6 to 10. Two new Pods fill <code>node-4</code>; two stay Pending. Karpenter launches a NodeClaim at once, but a VM needs time to boot, join and pass kubelet startup. The CA FAQ reports 3–4 minutes from request to schedulable on GCE; the shop loses sales meanwhile.',
        'It can be worse. If the cloud has no Spot capacity, Karpenter deletes the NodeClaim, marks that instance type unavailable for a while and tries another. CA backs off a failing node group, for up to 30 minutes. Account quotas block both.',
      ],
      callout: { kind: 'insight', text: 'Node autoscaling fixes capacity in minutes, not seconds. Something has to carry the first minutes of a spike.' },
      changes: [
        '+ 2 Checkout Pods on node-4 (now 4/4)',
        '+ 2 Checkout Pods Pending',
        '+ NodeClaim for node-5 launching',
        '− deleted node-6',
        '~ Pending Pods 0 → 2, CPU requested 78% → 91%',
      ],
      metrics: { pending: { v: 2, tone: 'bad' }, nodes: 4, util: 91, preempted: 0 },
      scene: scene(
        {
          sched: sched({ sub: '0/4 nodes fit', state: 'hot' }),
          pend: pend('Checkout ×2', 'Pending · req 1 vCPU each', { tone: 'red', tags: [tag('waiting for node', 'red')] }),
          auto: auto('Karpenter', 'NodeClaim launched'),
          cloud: cloud('VM booting…'),
          ...base(),
          ...n4('4/4 vCPU', 'Checkout ×4'),
          n5: node('n5', 'node-5', 'launching', { dashed: true }),
          v5b: pod('n5', 0, 'NodeClaim', { icon: 'clock', tone: 'slate' }, 'not Ready yet', { state: 'dim' }),
          rule: bottom('Why new capacity is slow (times illustrative)', [
            '# HPA reacts in about a minute · Karpenter or CA in seconds',
            '! VM boot + join + kubelet ready: minutes (CA FAQ: 3–4 min on GCE)',
            '! no Spot capacity or quota → retry another type or back off',
          ]),
        },
        {
          q: queue({ style: 'fail' }),
          w: watch(),
          api: call(),
          v5: boot('n5', { style: 'dashed' }),
        },
        [
          { path: ['q'], kind: 'fail', rate: 0.6 },
          { path: ['w'], kind: 'watch', rate: 0.8 },
          { path: ['v5'], kind: 'meta', rate: 0.4 },
        ],
      ),
    },
    {
      short: 'Preemption',
      chapter: 'solution',
      title: 'PriorityClass lets Checkout take Analytics’ place',
      body: [
        'A <span class="term">PriorityClass</span> (<code>scheduling.k8s.io/v1</code>) maps a name to an integer; Pods name it in <code>priorityClassName</code>, and Pods without one get 0. Harbor Shop adds <code>checkout-critical</code> (100000) and <code>analytics-batch</code> (100) to its Pod templates. Priority is set when a Pod is created, so only new Pods carry it.',
        'When a Pod cannot be placed, <code>kube-scheduler</code> looks for a node where removing lower-priority Pods would make it fit, and evicts them: <span class="term">preemption</span>. Both <code>Analytics</code> Pods on <code>node-3</code> go, and the two <code>Checkout</code> Pods land there within seconds. Their Job starts replacements, which now wait for <code>node-5</code>.',
      ],
      callout: { kind: 'tip', text: 'Values up to 1 billion are yours. <code>system-cluster-critical</code> and <code>system-node-critical</code> are built in, far above that, for components such as CoreDNS.' },
      changes: [
        '+ PriorityClasses checkout-critical (100000) and analytics-batch (100)',
        '− 2 Analytics Pods on node-3 preempted',
        '+ 2 Checkout Pods on node-3',
        '~ Pending: 2 Checkout → 2 Analytics replacements',
        '~ Preempted Pods 0 → 2',
      ],
      metrics: { pending: { v: 2, tone: 'warn' }, nodes: 4, util: 91, preempted: 2 },
      scene: scene(
        {
          sched: sched({ sub: 'preempts on node-3' }),
          pend: pend('Analytics ×2', 'Pending replacements', { ...ANALYTICS, tags: [tag('can wait', 'amber')] }),
          auto: auto('Karpenter', 'NodeClaim launched'),
          cloud: cloud('VM booting…'),
          ...afterPreempt({ a3: { tags: [tag('replaced Analytics', 'amber')] } }),
          n5: node('n5', 'node-5', 'launching', { dashed: true }),
          v5b: pod('n5', 0, 'NodeClaim', { icon: 'clock', tone: 'slate' }, 'not Ready yet', { state: 'dim' }),
          rule: bottom('Normal  Preempted  default-scheduler', [
            '! Preempted by pod <uid> on node node-3',
            '> checkout-critical: value 100000 · analytics-batch: value 100',
            '# no priorityClassName → priority 0 (unless a class sets globalDefault)',
          ]),
        },
        {
          b3: bind('n3', { tone: 'blue', mid: 0.4 }),
          v5: boot('n5', { style: 'dashed' }),
        },
        [
          { path: ['b3'], kind: 'meta', rate: 1 },
          { path: ['v5'], kind: 'meta', rate: 0.4 },
        ],
      ),
    },
    {
      short: 'Fine print',
      chapter: 'tradeoff',
      title: 'Preemption waits for graceful exit and may break a PDB',
      body: [
        'Victims get their full <code>terminationGracePeriodSeconds</code> to exit. Meanwhile the preemptor carries <code>status.nominatedNodeName</code> and may still land elsewhere if room appears first. A PodDisruptionBudget is honoured only on a best-effort basis: if no other victims exist, the lower-priority Pods go anyway.',
        'Minutes later <code>node-5</code> is Ready and the <code>Analytics</code> replacements land there. A class with <code>preemptionPolicy: Never</code> queues ahead of lower priorities but never evicts anyone: right for batch work that is merely more urgent.',
      ],
      callout: { kind: 'warn', text: 'If every team marks its Pods high priority, preemption protects nobody. Keep a few classes and reserve the top one for user-facing paths.' },
      changes: [
        '+ node-5 Ready, Analytics replacements bound there',
        '− NodeClaim placeholder and Pending Analytics',
        '~ Pending Pods 2 → 0, worker nodes 4 → 5',
        '~ CPU requested 91% → 83% (16.5 of 20 vCPU)',
      ],
      metrics: { pending: 0, nodes: 5, util: 83, preempted: 2 },
      scene: scene(
        {
          sched: sched({ sub: 'queue empty' }),
          pend: pend('Analytics ×2', 'bound to node-5', { ...ANALYTICS, state: 'dim' }),
          auto: auto('Karpenter', 'NodeClaim registered'),
          cloud: cloud('5 VMs'),
          ...afterPreempt(),
          n5: node('n5', 'node-5', '2/4 vCPU', { tone: 'green' }),
          h5: pod('n5', 0, 'Analytics ×2', ANALYTICS, 'Job Pods'),
          rule: bottom('Preemption fine print (kubernetes.io)', [
            '# victims get terminationGracePeriodSeconds, then are killed',
            '! PDB: best effort: violated if no other victims exist',
            '> preemptionPolicy: Never → waits in line, evicts nobody',
          ]),
        },
        {
          v5: boot('n5', { tone: 'green' }),
          b5: bind('n5', { tone: 'blue', mid: 0.3 }),
        },
        [{ path: ['b5'], kind: 'meta', rate: 0.8 }],
      ),
    },
    {
      short: 'Headroom',
      chapter: 'tradeoff',
      title: 'Placeholder Pods keep a warm node ready, for a price',
      body: [
        'To skip the boot wait entirely, Harbor Shop runs <span class="term">placeholder Pods</span>: a <code>headroom</code> Deployment of two <code>pause</code> containers requesting 1 vCPU each. Their PriorityClass <code>overprovisioning</code> has value −10, and <code>terminationGracePeriodSeconds: 0</code> lets them die instantly.',
        'In the next spike, <code>Checkout</code> preempts them and starts within seconds. The evicted placeholders go Pending, which makes the autoscaler add a node in the background. The cost: Harbor Shop pays for capacity that is always idle.',
      ],
      callout: { kind: 'tip', text: 'The CA FAQ picks −10 as the lowest priority that still triggers scale-up: CA ignores Pods below <code>--expendable-pods-priority-cutoff</code> (default −10). Any real Pod at priority 0 or more outranks them.' },
      changes: [
        '+ headroom Deployment: 2 placeholder Pods on node-5 (1 vCPU each)',
        '~ node-5 2/4 → 4/4 vCPU',
        '~ CPU requested 83% → 93% (18.5 of 20 vCPU)',
      ],
      metrics: { pending: 0, nodes: 5, util: 93, preempted: 2 },
      scene: step11Scene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Node capacity that follows the Pods',
      body: [
        `<ul class="takeaways">
          <li><b>Pending Pods drive node scaling:</b> Cluster Autoscaler and Karpenter add nodes for unschedulable Pods, never for CPU usage, and both size by requests.</li>
          <li><b>CA grows node groups:</b> it resizes pre-built groups of identical VMs. Scale-down waits 10 minutes below 50% requested and respects PDBs, local storage and <code>safe-to-evict</code>.</li>
          <li><b>Karpenter picks machines:</b> a <code>NodePool</code> sets the rules, a <code>NodeClaim</code> is one right-sized instance, and consolidation removes or replaces idle nodes within disruption budgets.</li>
          <li><b>New nodes take minutes:</b> boot time, Spot shortages and quotas leave Pods Pending meanwhile.</li>
          <li><b>Priority decides who waits:</b> <code>PriorityClass</code> preemption evicts lower-priority Pods (PDBs best effort), and −10 placeholder Pods buy instant headroom for a fixed cost.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>etcd, Raft Quorum &amp; the API Server</b>. Every Pending Pod, NodeClaim and preemption above is a write to one small replicated database.' },
      metrics: { pending: 0, nodes: 5, util: 93, preempted: 2 },
      scene: step11Scene,
    },
  ],
};
