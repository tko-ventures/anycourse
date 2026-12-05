import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// The cast: Harbor Shop's cluster split into the control plane on top and two worker nodes below.
const cpZone = (o = {}) => zone(499, 116, 570, 212, 'Control Plane', { tone: 'blue', sub: 'decisions & API', ...o });
const etcd = (o = {}) => box(310, 66, 'etcd', { icon: 'db', tone: 'violet', sub: 'cluster store', ...o });
const apiserver = (o = {}) => box(310, 172, 'kube-apiserver', { icon: 'controller', tone: 'blue', sub: 'API hub', ...o });
const controller = (o = {}) => box(640, 66, 'kube-controller-manager', { icon: 'controller', tone: 'blue', sub: 'reconcile loops', ...o });
const scheduler = (o = {}) => box(640, 172, 'kube-scheduler', { icon: 'controller', tone: 'blue', sub: 'picks nodes', ...o });

const kubectl = (o = {}) => box(86, 56, 'kubectl', { icon: 'code', tone: 'slate', sub: 'checkout.yaml', ...o });
const storefront = (o = {}) => box(86, 170, 'Storefront', { icon: 'cart', tone: 'orange', sub: 'Harbor Shop web', ...o });

const node1 = (o = {}) => zone(204, 375, 376, 230, 'node-1', { tone: 'orange', sub: 'Ready · kube-proxy', ...o });
const node2 = (o = {}) => zone(596, 375, 376, 230, 'node-2', { tone: 'orange', sub: 'Ready · kube-proxy', ...o });
const kubelet1 = (o = {}) => box(96, 322, 'kubelet', { icon: 'gear', tone: 'teal', sub: 'node agent', ...o });
const kubelet2 = (o = {}) => box(488, 322, 'kubelet', { icon: 'gear', tone: 'teal', sub: 'node agent', ...o });
const containerd1 = (o = {}) => box(96, 428, 'containerd', { icon: 'box', tone: 'teal', sub: 'CRI runtime', ...o });
const containerd2 = (o = {}) => box(488, 428, 'containerd', { icon: 'box', tone: 'teal', sub: 'CRI runtime', ...o });

const pod = (x, y, name, o = {}) => box(x, y, name, { icon: 'service', tone: 'blue', sub: 'Running', h: 52, ...o });

// Shared link builders so arrows keep steady anchors across steps.
const applyLink = (o = {}) => link('kubectl', 'apiserver', { fromSide: 'r', toSide: 'l', mid: 0.42, tone: 'blue', label: 'apply', ...o });
const etcdLink = (o = {}) => link('apiserver', 'etcd', { fromSide: 't', toSide: 'b', tone: 'violet', ...o });
const ctrlLink = (o = {}) => link('controller', 'apiserver', { fromSide: 'l', toSide: 'r', mid: 0.5, toShift: -12, tone: 'teal', ...o });
const schedLink = (o = {}) => link('scheduler', 'apiserver', { fromSide: 'l', toSide: 'r', fromShift: 12, toShift: 12, tone: 'teal', ...o });
const k1Link = (o = {}) => link('kubelet1', 'apiserver', { fromSide: 't', toSide: 'b', toShift: -30, mid: 0.45, labelAt: 0.62, tone: 'teal', ...o });
const k2Link = (o = {}) => link('kubelet2', 'apiserver', { fromSide: 't', toSide: 'b', toShift: 30, mid: 0.45, labelAt: 0.62, tone: 'teal', ...o });
const cri1 = (o = {}) => link('kubelet1', 'containerd1', { fromSide: 'b', toSide: 't', tone: 'teal', label: 'CRI', ...o });
const cri2 = (o = {}) => link('kubelet2', 'containerd2', { fromSide: 'b', toSide: 't', tone: 'teal', label: 'CRI', ...o });
const run1A = (o = {}) => link('containerd1', 'podA', { fromSide: 'r', toSide: 'l', mid: 0.5, tone: 'blue', label: 'starts', ...o });
const run1C = (o = {}) => link('containerd1', 'podC', { fromSide: 'r', toSide: 'l', fromShift: 8, toShift: 10, tone: 'blue', label: 'starts', ...o });
const run2B = (o = {}) => link('containerd2', 'podB', { fromSide: 'r', toSide: 'l', mid: 0.5, tone: 'blue', label: 'starts', ...o });

const outageScene = scene(
  {
    kubectl: kubectl({ sub: 'scale to 3', state: 'dim' }),
    storefront: storefront(),
    cp: cpZone({ sub: 'API restarting' }),
    etcd: etcd({ state: 'dim', sub: 'state preserved' }),
    apiserver: apiserver({ tone: 'red', state: 'down', sub: 'restarting' }),
    controller: controller({ state: 'dim', sub: 'loops paused' }),
    scheduler: scheduler({ state: 'dim', sub: 'queue paused' }),
    node1: node1({ sub: 'Ready · kube-proxy' }),
    kubelet1: kubelet1(),
    containerd1: containerd1(),
    podA: pod(298, 330, 'checkout-a', { sub: 'Running', tags: [tag('serving', 'green')] }),
    podC: pod(298, 426, 'checkout-c', { sub: 'Running', tags: [tag('serving', 'green')] }),
    node2: node2({ tone: 'red', state: 'down', sub: 'NotReady · 0 pods' }),
    kubelet2: kubelet2({ tone: 'red', state: 'down', sub: 'offline' }),
    containerd2: containerd2({ tone: 'red', state: 'down' }),
  },
  {
    apply: applyLink({ style: 'fail', label: 'timeout', mid: 0.42, labelAt: 0.48 }),
    etcdLink: etcdLink({ style: 'off', heads: 'both' }),
    ctrl: ctrlLink({ style: 'off', heads: 'both' }),
    sched: schedLink({ style: 'off', heads: 'both' }),
    k1: k1Link({ style: 'off', heads: 'both' }),
    httpA: link('storefront', 'podA', { fromSide: 'r', toSide: 'l', fromShift: -8, mid: 0.36, tone: 'blue', label: 'HTTP', labelAt: 0.8 }),
    httpC: link('storefront', 'podC', { fromSide: 'r', toSide: 'l', fromShift: 10, mid: 0.28, tone: 'blue' }),
  },
  [
    { path: ['apply'], kind: 'fail', rate: 0.7 },
    { path: ['httpA'], kind: 'http', bounce: true, back: 'ack', rate: 1.1 },
    { path: ['httpC'], kind: 'http', bounce: true, back: 'ack', rate: 1.1 },
  ],
);

export default {
  id: 'cluster-architecture',
  title: 'Control Plane, Nodes & Desired State',
  summary: 'How kube-apiserver, etcd, controllers, scheduler, and kubelet turn YAML manifests into running Pods.',
  minutes: 11,
  level: 'beginner',
  metrics: [
    { key: 'pods', label: 'Running pods', better: 'higher' },
    { key: 'nodes', label: 'Healthy nodes', better: 'higher' },
    { key: 'desired', label: 'Desired' },
    { key: 'synced', label: 'State match' },
  ],
  legend: [
    ['meta', 'API write / bind'],
    ['watch', 'watch / reconcile'],
    ['beat', 'node heartbeat'],
    ['http', 'HTTP traffic'],
    ['ack', 'HTTP response'],
    ['fail', 'outage / timeout'],
  ],
  goals: [
    { text: 'How Kubernetes splits into a control plane and worker nodes', step: 1 },
    { text: 'Why only kube-apiserver talks to etcd while components open watch streams', step: 3 },
    { text: 'How kube-scheduler filters, scores, and binds Pending Pods to nodes', step: 5 },
    { text: 'How kubelet calls containerd over the Container Runtime Interface to start Pods', step: 6 },
    { text: 'How controllers replace lost Pods onto healthy nodes when a node fails', step: 8 },
    { text: 'Why running Pods keep serving in the data plane if kube-apiserver restarts', step: 9 },
  ],
  quiz: [
    {
      q: 'During a sale, Harbor Shop adds a custom autoscaler controller. How does it learn when new Checkout Pods appear?',
      options: [
        'It polls etcd directly every second for new Pod keys',
        'It opens a watch stream to kube-apiserver for Pod events',
        'It queries every node’s kubelet over CRI for container lists',
      ],
      answer: 1,
      why: 'Only <code>kube-apiserver</code> communicates directly with <code>etcd</code>. Controllers, <code>kube-scheduler</code>, and <code>kubelet</code> subscribe to watch streams on <code>kube-apiserver</code>, while CRI only manages node-local containers.',
    },
    {
      q: 'After running <code>kubectl apply</code> for Checkout, <code>checkout-a</code> stays stuck in <code>Pending</code>. Which component has not finished its work yet?',
      options: [
        'etcd, because the Deployment manifest was not saved',
        'kube-controller-manager, because it creates Running Pods',
        'kube-scheduler, because no node has been bound to the Pod',
      ],
      answer: 2,
      why: 'A <code>Pending</code> Pod is already saved in <code>etcd</code> and created by <code>kube-controller-manager</code>’s ReplicaSet loop. Until <code>kube-scheduler</code> binds <code>spec.nodeName</code> to a healthy node (and <code>kubelet</code> starts its containers), it stays <code>Pending</code>.',
    },
    {
      q: 'Power fails on <code>node-2</code> while Harbor Shop runs 2 Checkout Pods across <code>node-1</code> and <code>node-2</code>. After eviction removes the lost Pod, what restores the second replica?',
      options: [
        'kube-controller-manager creates a new Pod and kube-scheduler binds it to node-1',
        'kubelet on node-1 spots the missed Lease and launches a duplicate locally',
        'kube-proxy moves the missing Pod’s IP onto node-1 until node-2 reboots',
      ],
      answer: 0,
      why: 'Each <code>kubelet</code> only runs Pods bound to its own node, and <code>kube-proxy</code> only routes Service traffic. Restoring desired state takes <code>kube-controller-manager</code> creating a replacement Pod and <code>kube-scheduler</code> placing it on healthy <code>node-1</code>.',
    },
    {
      q: 'Harbor Shop’s <code>kube-apiserver</code> restarts for 45 seconds during maintenance while <code>checkout-a</code> and <code>checkout-c</code> run on <code>node-1</code>. What happens to live shoppers?',
      options: [
        'Existing Pods pause HTTP traffic until kube-apiserver restores watch streams',
        'Storefront still reaches Checkout Pods, while deploys and healing wait',
        'kubelet stops running containers as soon as its watch stream disconnects',
      ],
      answer: 1,
      why: 'Worker nodes run containers independently in the data plane once started. While <code>kube-apiserver</code> is down, <code>kubectl</code> updates and automatic rescheduling freeze, but already-running Pods keep serving live requests.',
    },
  ],
  steps: [
    {
      short: 'Cluster map',
      chapter: 'setup',
      title: 'Control plane thinks, worker nodes run',
      body: [
        'Harbor Shop’s Kubernetes cluster splits into two halves. The <span class="term">control plane</span> decides what should run: <code>kube-apiserver</code> fronts the cluster, <code>etcd</code> stores state, <code>kube-controller-manager</code> repairs drift, and <code>kube-scheduler</code> assigns nodes.',
        'Two <span class="term">worker nodes</span> (<code>node-1</code> and <code>node-2</code>) execute workloads. On each node, <span class="term">kubelet</span> acts as the node agent, <code>containerd</code> acts as the <span class="term">container runtime</span>, and <code>kube-proxy</code> maintains Service traffic rules.',
        'Both nodes are Ready: each <code>kubelet</code> sends periodic <span class="term">node heartbeat</span> updates (<code>Lease</code> objects) to <code>kube-apiserver</code>, with zero Pods deployed yet.',
      ],
      callout: {
        kind: 'insight',
        text: 'Control plane components record desired state and assign work. Worker nodes run containers and keep serving traffic even during brief control-plane hiccups.',
      },
      metrics: { pods: 0, nodes: 2, desired: 0, synced: null },
      scene: scene(
        {
          cp: cpZone(),
          etcd: etcd(),
          apiserver: apiserver(),
          controller: controller(),
          scheduler: scheduler(),
          node1: node1(),
          kubelet1: kubelet1(),
          containerd1: containerd1(),
          node2: node2(),
          kubelet2: kubelet2(),
          containerd2: containerd2(),
        },
        {
          k1: k1Link({ label: 'Lease' }),
          k2: k2Link({ label: 'Lease' }),
        },
        [
          { path: ['k1'], kind: 'beat', rate: 0.5 },
          { path: ['k2'], kind: 'beat', rate: 0.5 },
        ],
      ),
    },
    {
      short: 'Apply YAML',
      chapter: 'technique',
      title: 'kubectl apply writes desired state to etcd',
      body: [
        'An engineer runs <code>kubectl apply -f checkout.yaml</code> with an <code>apps/v1</code> <span class="term">Deployment</span>, a workload resource declaring 2 Checkout API replicas.',
        '<code>kubectl</code> sends the manifest over HTTPS to <code>kube-apiserver</code>, which authenticates the user, checks RBAC permissions, and runs admission and validation.',
        'Once accepted, <code>kube-apiserver</code> persists the desired state in <code>etcd</code>. Desired is now 2, running is 0, and no Pod exists yet.',
      ],
      changes: [
        '+ kubectl submits checkout.yaml (replicas: 2)',
        '+ Deployment stored in etcd',
        '~ Desired 0 → 2',
        '~ State match set to no',
      ],
      metrics: { pods: 0, nodes: 2, desired: 2, synced: { v: 'no', tone: 'warn' } },
      scene: scene(
        {
          kubectl: kubectl({ tags: [tag('replicas: 2', 'blue')] }),
          cp: cpZone(),
          etcd: etcd({ sub: 'Checkout desired: 2' }),
          apiserver: apiserver({ sub: 'auth · admit · save' }),
          controller: controller(),
          scheduler: scheduler(),
          node1: node1(),
          kubelet1: kubelet1(),
          containerd1: containerd1(),
          node2: node2(),
          kubelet2: kubelet2(),
          containerd2: containerd2(),
        },
        {
          apply: applyLink({ labelAt: 0.45 }),
          etcdLink: etcdLink({ label: 'persist' }),
          k1: k1Link({ label: 'Lease' }),
          k2: k2Link({ label: 'Lease' }),
        },
        [
          { path: ['apply', 'etcdLink'], kind: 'meta', rate: 0.9 },
          { path: ['k1'], kind: 'beat', rate: 0.4 },
          { path: ['k2'], kind: 'beat', rate: 0.4 },
        ],
      ),
    },
    {
      short: 'API→etcd',
      chapter: 'insight',
      title: 'Only kube-apiserver ever talks to etcd',
      body: [
        'No other component holds credentials or a direct connection to <code>etcd</code>. Not <code>kube-controller-manager</code>, not <code>kube-scheduler</code>, and not any node’s <code>kubelet</code>.',
        'Instead, every component opens a long-lived HTTP <span class="term">watch stream</span> to <code>kube-apiserver</code>. Whenever <code>etcd</code> commits a write, <code>kube-apiserver</code> pushes the change event to all matching watchers.',
        'Keeping storage behind one stateless API server guarantees every read and write goes through consistent validation and concurrency checks.',
      ],
      callout: {
        kind: 'insight',
        text: 'Components never poll etcd directly. Watching kube-apiserver lets each loop react in milliseconds without overloading the database.',
      },
      changes: [
        '+ Watch streams from controllers, scheduler, and kubelets to kube-apiserver',
        '~ kube-apiserver marked as the sole etcd client',
        '~ kubectl idle after apply',
      ],
      metrics: { pods: 0, nodes: 2, desired: 2, synced: { v: 'no', tone: 'warn' } },
      scene: scene(
        {
          kubectl: kubectl({ state: 'dim' }),
          cp: cpZone(),
          etcd: etcd({ sub: 'Checkout desired: 2' }),
          apiserver: apiserver({ sub: 'sole etcd client' }),
          controller: controller(),
          scheduler: scheduler(),
          node1: node1(),
          kubelet1: kubelet1(),
          containerd1: containerd1(),
          node2: node2(),
          kubelet2: kubelet2(),
          containerd2: containerd2(),
        },
        {
          apply: applyLink({ style: 'off', label: '' }),
          etcdLink: etcdLink({ label: 'etcd only', heads: 'both' }),
          ctrl: ctrlLink({ label: 'watch', heads: 'both' }),
          sched: schedLink({ label: 'watch', heads: 'both', labelAt: 0.35 }),
          k1: k1Link({ label: 'watch', heads: 'both' }),
          k2: k2Link({ label: 'watch', heads: 'both' }),
        },
        [
          { path: ['etcdLink'], kind: 'meta', bounce: true, back: 'meta', rate: 0.6 },
          { path: ['-ctrl'], kind: 'watch', rate: 0.8 },
          { path: ['-sched'], kind: 'watch', rate: 0.8 },
          { path: ['-k1'], kind: 'watch', rate: 0.6 },
          { path: ['-k2'], kind: 'watch', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'Controller',
      chapter: 'technique',
      title: 'Controllers notice drift and create Pending Pods',
      body: [
        'Inside <code>kube-controller-manager</code>, the Deployment and ReplicaSet <span class="term">controllers</span> run continuous reconciliation loops comparing actual cluster state against desired state.',
        'Seeing 2 desired replicas and 0 running Pods, the controller writes <code>checkout-a</code> and <code>checkout-b</code> through <code>kube-apiserver</code> into <code>etcd</code>.',
        'Both Pods sit in <code>Pending</code> phase with an empty <code>spec.nodeName</code>: they exist in cluster records, not on any node yet.',
      ],
      callout: {
        kind: 'tip',
        text: 'A Deployment manages ReplicaSets, and the ReplicaSet controller creates individual Pods. Both loops run inside kube-controller-manager.',
      },
      changes: [
        '+ checkout-a and checkout-b Pods created as Pending',
        '~ kube-controller-manager creates 2 Pending Pods',
      ],
      metrics: { pods: 0, nodes: 2, desired: 2, synced: { v: 'no', tone: 'warn' } },
      scene: scene(
        {
          kubectl: kubectl({ state: 'dim' }),
          podA: pod(86, 138, 'checkout-a', { tone: 'amber', sub: 'Pending · no node' }),
          podB: pod(86, 206, 'checkout-b', { tone: 'amber', sub: 'Pending · no node' }),
          cp: cpZone(),
          etcd: etcd({ sub: '2 Pending Pods' }),
          apiserver: apiserver(),
          controller: controller({ sub: '0 < 2: create Pods' }),
          scheduler: scheduler(),
          node1: node1(),
          kubelet1: kubelet1(),
          containerd1: containerd1(),
          node2: node2(),
          kubelet2: kubelet2(),
          containerd2: containerd2(),
        },
        {
          etcdLink: etcdLink({ label: 'save Pods' }),
          ctrl: ctrlLink({ label: 'create Pods', tone: 'blue' }),
          sched: schedLink({ label: 'watch', style: 'dashed' }),
          k1: k1Link({ label: 'Lease' }),
          k2: k2Link({ label: 'Lease' }),
        },
        [
          { path: ['ctrl', 'etcdLink'], kind: 'meta', rate: 0.9 },
          { path: ['k1'], kind: 'beat', rate: 0.4 },
          { path: ['k2'], kind: 'beat', rate: 0.4 },
        ],
      ),
    },
    {
      short: 'Scheduling',
      chapter: 'technique',
      title: 'kube-scheduler filters, scores, and binds nodeName',
      body: [
        'Watching <code>kube-apiserver</code>, <code>kube-scheduler</code> spots Pods with no assigned node. <b>Filter</b> drops nodes lacking capacity or failing constraints, and <b>Score</b> ranks the rest to spread replicas apart.',
        'Seeing two healthy nodes, <code>kube-scheduler</code> assigns <code>checkout-a</code> to <code>node-1</code> and <code>checkout-b</code> to <code>node-2</code> by writing <code>spec.nodeName</code> through <code>kube-apiserver</code> into <code>etcd</code>.',
        'Nothing runs on the nodes yet: <span class="term">scheduling</span> only records the placement decision in <code>etcd</code>.',
      ],
      changes: [
        '~ checkout-a bound to node-1, checkout-b to node-2',
        '~ kube-scheduler writes spec.nodeName via kube-apiserver',
      ],
      metrics: { pods: 0, nodes: 2, desired: 2, synced: { v: 'no', tone: 'warn' } },
      scene: scene(
        {
          kubectl: kubectl({ state: 'dim' }),
          podA: pod(86, 138, 'checkout-a', { tone: 'blue', sub: 'bound: node-1' }),
          podB: pod(86, 206, 'checkout-b', { tone: 'blue', sub: 'bound: node-2' }),
          cp: cpZone(),
          etcd: etcd({ sub: 'nodeName saved' }),
          apiserver: apiserver(),
          controller: controller(),
          scheduler: scheduler({ sub: 'Filter → Score → Bind' }),
          node1: node1(),
          kubelet1: kubelet1(),
          containerd1: containerd1(),
          node2: node2(),
          kubelet2: kubelet2(),
          containerd2: containerd2(),
        },
        {
          etcdLink: etcdLink({ label: 'save binding' }),
          ctrl: ctrlLink({ label: 'watch', style: 'dashed' }),
          sched: schedLink({ label: 'bind nodeName', tone: 'blue', labelAt: 0.38 }),
          k1: k1Link({ label: 'Lease' }),
          k2: k2Link({ label: 'Lease' }),
        },
        [
          { path: ['sched', 'etcdLink'], kind: 'meta', rate: 0.9 },
          { path: ['k1'], kind: 'beat', rate: 0.4 },
          { path: ['k2'], kind: 'beat', rate: 0.4 },
        ],
      ),
    },
    {
      short: 'Kubelet+CRI',
      chapter: 'technique',
      title: 'kubelet and containerd start the Pods via CRI',
      body: [
        'Each node’s <code>kubelet</code> watches <code>kube-apiserver</code> for Pods whose <code>spec.nodeName</code> matches its own node name.',
        'Seeing its assigned Pod, each <code>kubelet</code> calls <code>containerd</code> over the <span class="term">Container Runtime Interface</span> (CRI), the gRPC API for container runtimes. Then <code>containerd</code> pulls the image, sets up Linux isolation, and launches the container.',
        'Once containers start and pass health checks, <code>kubelet</code> reports <code>Running</code> and <code>Ready</code> back to <code>kube-apiserver</code>. Desired state now matches actual state.',
      ],
      changes: [
        '~ checkout-a starts on node-1 and checkout-b on node-2',
        '+ kubelet calls containerd over CRI on both nodes',
        '~ Running pods 0 → 2',
        '~ State match no → yes',
      ],
      metrics: { pods: { v: 2, tone: 'good' }, nodes: 2, desired: 2, synced: { v: 'yes', tone: 'good' } },
      scene: scene(
        {
          kubectl: kubectl({ state: 'dim' }),
          cp: cpZone(),
          etcd: etcd({ sub: '2 Running Pods' }),
          apiserver: apiserver(),
          controller: controller(),
          scheduler: scheduler(),
          node1: node1(),
          kubelet1: kubelet1(),
          containerd1: containerd1(),
          podA: pod(298, 330, 'checkout-a', { sub: 'Running', tags: [tag('Ready', 'green')] }),
          node2: node2(),
          kubelet2: kubelet2(),
          containerd2: containerd2(),
          podB: pod(690, 330, 'checkout-b', { sub: 'Running', tags: [tag('Ready', 'green')] }),
        },
        {
          etcdLink: etcdLink({ label: 'status', heads: 'both' }),
          ctrl: ctrlLink({ style: 'dashed' }),
          sched: schedLink({ style: 'dashed' }),
          k1: k1Link({ label: 'watch / status', heads: 'both', labelAt: 0.52 }),
          k2: k2Link({ label: 'watch / status', heads: 'both', labelAt: 0.52 }),
          c1: cri1(),
          c2: cri2(),
          p1A: run1A(),
          p2B: run2B(),
        },
        [
          { path: ['-k1', 'c1', 'p1A'], kind: 'watch', rate: 0.7 },
          { path: ['-k2', 'c2', 'p2B'], kind: 'watch', rate: 0.7 },
          { path: ['k1'], kind: 'beat', rate: 0.4 },
          { path: ['k2'], kind: 'beat', rate: 0.4 },
        ],
      ),
    },
    {
      short: 'Node crash',
      chapter: 'problem',
      title: 'node-2 loses power and goes NotReady',
      body: [
        'Power fails on <code>node-2</code>. Its <code>kubelet</code> stops renewing its <code>Lease</code> heartbeat (<code>coordination.k8s.io/v1</code>), normally updated every 10 s in <code>kube-node-lease</code>.',
        'After the 50 s monitor grace period, <code>kube-controller-manager</code> sets <code>node-2</code>’s <code>Ready</code> condition to <code>Unknown</code> (shown as <code>NotReady</code>) and adds the <code>node.kubernetes.io/unreachable</code> taint.',
        'Standard Pods tolerate that taint for 300 s before taint eviction deletes <code>checkout-b</code>. Only 1 of 2 Checkout Pods remains.',
      ],
      callout: {
        kind: 'warn',
        text: 'Waiting 50 s for NotReady and 300 s before Pod eviction avoids rescheduling storms during brief network blips, at the cost of slower failover.',
      },
      changes: [
        '~ node-2 powered off → NotReady',
        '~ checkout-b lost with node-2',
        '+ Node failure timers panel',
        '~ Running pods 2 → 1',
        '~ Healthy nodes 2 → 1',
        '~ State match yes → no',
      ],
      metrics: { pods: { v: 1, tone: 'bad' }, nodes: { v: 1, tone: 'bad' }, desired: 2, synced: { v: 'no', tone: 'bad' } },
      scene: scene(
        {
          kubectl: kubectl({ state: 'dim' }),
          failPanel: panel(86, 170, 'Node failure timers', ['# Lease renew: 10 s', '! 50 s → NotReady', '! +300 s → evicted'], { w: 156 }),
          cp: cpZone(),
          etcd: etcd({ sub: '1 of 2 Running' }),
          apiserver: apiserver(),
          controller: controller({ sub: 'marks NotReady' }),
          scheduler: scheduler(),
          node1: node1(),
          kubelet1: kubelet1(),
          containerd1: containerd1(),
          podA: pod(298, 330, 'checkout-a', { sub: 'Running', tags: [tag('Ready', 'green')] }),
          node2: node2({ tone: 'red', state: 'down', sub: 'NotReady · power lost' }),
          kubelet2: kubelet2({ tone: 'red', state: 'down', sub: 'heartbeat lost' }),
          containerd2: containerd2({ tone: 'red', state: 'down' }),
          podB: pod(690, 330, 'checkout-b', { tone: 'red', state: 'down', sub: 'evicted / lost', tags: [tag('unreachable', 'red')] }),
        },
        {
          etcdLink: etcdLink({ label: 'taint / evict' }),
          ctrl: ctrlLink({ label: '1 < 2', tone: 'red' }),
          sched: schedLink({ style: 'dashed' }),
          k1: k1Link({ label: 'Lease' }),
          k2: k2Link({ style: 'fail', label: 'no Lease' }),
          c1: cri1(),
          p1A: run1A(),
          c2: cri2({ style: 'off' }),
          p2B: run2B({ style: 'off' }),
        },
        [
          { path: ['k2'], kind: 'fail', rate: 0.9 },
          { path: ['k1'], kind: 'beat', rate: 0.5 },
          { path: ['ctrl', 'etcdLink'], kind: 'meta', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'Self-heal',
      chapter: 'solution',
      title: 'Controllers and scheduler replace the Pod on node-1',
      body: [
        'No human touches a terminal. Watching <code>kube-apiserver</code>, <code>kube-controller-manager</code> sees 1 Pod running against 2 desired and creates a replacement Pod, <code>checkout-c</code>.',
        '<code>kube-scheduler</code> filters healthy nodes, skips <code>NotReady</code> <code>node-2</code>, and binds <code>checkout-c</code> to <code>node-1</code>.',
        'On <code>node-1</code>, <code>kubelet</code> calls <code>containerd</code> over CRI to launch <code>checkout-c</code> beside <code>checkout-a</code>. Desired state is restored automatically.',
      ],
      changes: [
        '+ checkout-c scheduled and started on node-1',
        '− checkout-b removed after eviction',
        '− Node failure timers panel',
        '~ Running pods 1 → 2',
        '~ State match no → yes',
      ],
      metrics: { pods: { v: 2, tone: 'good' }, nodes: 1, desired: 2, synced: { v: 'yes', tone: 'good' } },
      scene: scene(
        {
          kubectl: kubectl({ state: 'dim' }),
          cp: cpZone(),
          etcd: etcd({ sub: '2 Running on node-1' }),
          apiserver: apiserver(),
          controller: controller({ sub: 'created checkout-c' }),
          scheduler: scheduler({ sub: 'bound → node-1' }),
          node1: node1(),
          kubelet1: kubelet1(),
          containerd1: containerd1(),
          podA: pod(298, 330, 'checkout-a', { sub: 'Running', tags: [tag('Ready', 'green')] }),
          podC: pod(298, 426, 'checkout-c', { sub: 'Running · healed', tags: [tag('Ready', 'green')] }),
          node2: node2({ tone: 'red', state: 'down', sub: 'NotReady · 0 pods' }),
          kubelet2: kubelet2({ tone: 'red', state: 'down', sub: 'offline' }),
          containerd2: containerd2({ tone: 'red', state: 'down' }),
        },
        {
          etcdLink: etcdLink({ label: 'save pod-c' }),
          ctrl: ctrlLink({ label: 'add pod-c', tone: 'blue' }),
          sched: schedLink({ label: 'bind node-1', tone: 'blue', labelAt: 0.38 }),
          k1: k1Link({ label: 'start pod-c', heads: 'both', labelAt: 0.55 }),
          c1: cri1(),
          p1A: run1A(),
          p1C: run1C(),
        },
        [
          { path: ['ctrl', 'etcdLink'], kind: 'meta', rate: 0.7 },
          { path: ['sched', 'etcdLink'], kind: 'meta', rate: 0.7 },
          { path: ['-k1', 'c1', 'p1C'], kind: 'watch', rate: 0.9 },
          { path: ['k1'], kind: 'beat', rate: 0.4 },
        ],
      ),
    },
    {
      short: 'API restarts',
      chapter: 'tradeoff',
      title: 'If kube-apiserver restarts, existing Pods keep serving',
      body: [
        'Suppose <code>kube-apiserver</code> crashes or restarts during maintenance. Now <code>kubectl</code> commands time out, and <code>kube-controller-manager</code> and <code>kube-scheduler</code> cannot read updates or write cluster state.',
        'Yet <code>Storefront</code> traffic still reaches <code>checkout-a</code> and <code>checkout-c</code> on <code>node-1</code> without dropping a request.',
        'Worker nodes form the <span class="term">data plane</span>: once <code>containerd</code> runs containers and <code>kube-proxy</code> sets Service rules, Pods serve traffic while control-plane changes wait.',
      ],
      callout: {
        kind: 'warn',
        text: 'A single control plane freezes self-healing during restarts. Production clusters run redundant kube-apiserver and etcd replicas across availability zones.',
      },
      changes: [
        '~ kube-apiserver offline (restarting)',
        '~ Control-plane loops and kubectl paused',
        '+ Storefront sends live HTTP traffic to Checkout Pods',
        '~ State match yes → frozen',
      ],
      metrics: { pods: 2, nodes: 1, desired: 2, synced: { v: 'frozen', tone: 'warn' } },
      scene: outageScene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap',
      body: [
        '<ul class="takeaways"><li><b>Control plane vs nodes:</b> the control plane stores and reconciles state, while worker nodes run containers in the data plane.</li><li><b>Single storage gatekeeper:</b> only <code>kube-apiserver</code> talks to <code>etcd</code>; controllers, <code>kube-scheduler</code>, and <code>kubelet</code> subscribe via HTTP watch streams.</li><li><b>Declare, reconcile, bind, run:</b> <code>kubectl apply</code> writes desired state, controllers create Pods, <code>kube-scheduler</code> binds <code>spec.nodeName</code>, and <code>kubelet</code> starts them via CRI.</li><li><b>Self-healing:</b> missed node <code>Lease</code> heartbeats trigger <code>NotReady</code> and eviction so controllers and scheduler replace lost Pods on healthy nodes.</li><li><b>Failure isolation:</b> if <code>kube-apiserver</code> restarts, deployments and healing freeze, while already-running Pods keep serving traffic.</li></ul>',
      ],
      callout: {
        kind: 'next',
        text: 'Next up: <b>Pods, Containers &amp; Sidecars</b>. Why Kubernetes wraps containers in a Pod sandbox and how native sidecars fix lifecycle bugs.',
      },
      metrics: { pods: 2, nodes: 1, desired: 2, synced: { v: 'frozen', tone: 'warn' } },
      scene: outageScene,
    },
  ],
};
