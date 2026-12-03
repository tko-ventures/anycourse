import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// The cast: admins/shoppers on the left, GKE control plane / Gateway in the middle, pods/nodes/DB on the right.
const shoppers = (y = 165, o = {}) => box(78, y, 'EU Shoppers', { icon: 'users', tone: 'slate', sub: 'HTTPS traffic', ...o });
const db = (x = 672, y = 170, o = {}) => box(x, y, 'Orders DB', { icon: 'db', tone: 'violet', sub: 'Private VPC peer', ...o });

export default {
  id: 'gke-architecture',
  title: 'GKE: Control Plane, Nodes & Autopilot',
  summary: 'Run regional GKE control planes, VPC-native pod IPs, Autopilot scaling, Gateway, and Workload Identity.',
  minutes: 11,
  level: 'intermediate',
  metrics: [
    { key: 'pods', label: 'Active pods', better: 'higher' },
    { key: 'nodes', label: 'Worker nodes' },
    { key: 'cp', label: 'Control plane' },
    { key: 'ipMode', label: 'Pod networking' },
  ],
  legend: [
    ['http', 'pod / HTTP traffic'],
    ['ack', 'response'],
    ['token', 'Workload Identity'],
    ['meta', 'Kubernetes API / scale'],
    ['fail', 'outage / blocked'],
  ],
  goals: [
    { text: 'How GKE separates the Kubernetes control plane, worker nodes, and IAM roles', step: 1 },
    { text: 'Why a regional cluster keeps the Kubernetes API up when a zonal one loses it', step: 3 },
    { text: 'How a VPC-native cluster gives pods routable addresses from a subnet’s secondary range', step: 5 },
    { text: 'How GKE Autopilot removes node management and bills per pod request', step: 7 },
    { text: 'How HPA and cluster autoscaling add pods first and nodes second', step: 8 },
    { text: 'How GKE Gateway and Workload Identity Federation for GKE connect pods to the edge and to IAM', step: 9 },
  ],
  quiz: [
    {
      q: 'In a routes-based cluster, Checkout pods cannot reach Orders DB on its private IP across a VPC peering. Why does a VPC-native cluster fix this?',
      options: [
        'Pods share their node’s primary IP, which the peered network already knows',
        'Pod IPs come from a subnet secondary range, which peered networks can route to',
        'GKE adds one static route per node and exports each across the peering',
      ],
      answer: 1,
      why: 'In a VPC-native cluster, pod addresses are alias IPs from a secondary range of the subnet, so the VPC routes them like VM addresses, also across a peering. Pods do not share the node’s IP. One static route per node is the routes-based design, and a peering does not pass those routes on by default.',
    },
    {
      q: 'Three <code>e2-standard-4</code> nodes carry pods that request 3 of their 12 vCPU. What does Nimbus Shop pay for if the same pods run on GKE Autopilot?',
      options: [
        'The same 12 vCPU of nodes, which Google now patches and upgrades',
        'The CPU and memory the pods actually use, measured every second',
        'The 3 vCPU the pods request, and the memory and storage they request',
      ],
      answer: 2,
      why: 'Autopilot bills what running pods request, per second, not the nodes under them. It is the request that counts, not measured usage: an oversized request is still billed, so requests should be realistic.',
    },
    {
      q: 'Power fails in <code>europe-west1-b</code>. Pods in zones c and d keep serving, yet <code>kubectl</code> times out and a pod lost with its node is never replaced. What explains this?',
      options: [
        'A zonal cluster: its only control plane, scheduler included, ran in zone b',
        'A regional cluster: two of three control plane replicas cannot form a quorum',
        'A routes-based cluster: the static routes of zone b vanished with its node',
      ],
      answer: 0,
      why: 'A zonal cluster has one control plane in one zone, even when its nodes span three. Without it nothing schedules or replaces pods. In a regional cluster, two of three replicas are still a majority, so the API keeps answering.',
    },
    {
      q: 'Traffic triples during a sale and Checkout needs 8 more pods than the current nodes have room for. In what order do things happen?',
      options: [
        'Cluster autoscaling adds nodes as CPU rises, then HPA fills them with pods',
        'HPA creates the pods, they stay Pending, then cluster autoscaling adds nodes',
        'HPA raises the CPU request of the running pods until the load fits the nodes',
      ],
      answer: 1,
      why: 'HPA reacts to load by raising the replica count. Cluster autoscaling does not watch CPU: it reacts to pods that cannot be scheduled. Changing the requests of running pods is vertical scaling, a different tool.',
    },
    {
      q: 'A Checkout pod must call Google APIs as <code>checkout-sa</code>. Pods of two other teams run on the same node. What keeps their identities apart, without key files?',
      options: [
        'The node’s service account holds the roles of every pod scheduled on it',
        'Each pod mounts a Secret that holds a short-lived service account key',
        'Each pod’s Kubernetes ServiceAccount maps to its own IAM identity',
      ],
      answer: 2,
      why: 'Workload Identity Federation for GKE answers each pod’s token request according to its Kubernetes ServiceAccount, so two pods on one node get different tokens. Using the node’s service account would give every pod on that node the same permissions.',
    },
  ],
  steps: [
    {
      short: 'GKE split',
      chapter: 'setup',
      title: 'GKE manages the Kubernetes control plane above worker nodes',
      body: [
        'Nimbus Shop moves its microservices to <span class="term">Google Kubernetes Engine</span> (GKE, API <code>container.googleapis.com</code>), Google’s managed Kubernetes. Kubernetes runs containers in <span class="term">pods</span>: one or more containers that share an IP address.',
        'Google runs the <span class="term">control plane</span> (the Kubernetes API server, scheduler and controllers), here in <code>europe-west1-b</code>. Three <span class="term">nodes</span>, Compute Engine VMs in Nimbus Shop’s project, run the pods: one node each in zones <code>b</code>, <code>c</code> and <code>d</code>.',
        'Admins hold <code>roles/container.clusterAdmin</code>. App teams hold <code>roles/container.developer</code> and deploy with <code>kubectl</code>, the Kubernetes command line.',
      ],
      callout: { kind: 'tip', text: 'The developer role can change workloads but cannot create, resize or delete a cluster. The clusterAdmin role manages clusters but, by itself, cannot touch the workloads inside them.' },
      metrics: { pods: 4, nodes: 3, cp: 'zonal (1 zone)', ipMode: 'routes-based' },
      scene: scene(
        {
          admin: box(96, 110, 'Platform Admin', { icon: 'user', tone: 'slate', sub: 'clusterAdmin' }),
          dev: box(96, 228, 'App Deployer', { icon: 'code', tone: 'slate', sub: 'container.developer' }),
          cp: box(348, 170, 'Control Plane', { icon: 'controller', tone: 'blue', sub: 'zonal · zone b' }),
          nodePool: zone(634, 170, 278, 224, 'Worker Nodes', { tone: 'orange', sub: '3 VMs · zones b, c, d' }),
          podA: box(634, 126, 'Checkout Pods', { icon: 'service', tone: 'blue', sub: '2 replicas' }),
          podB: box(634, 222, 'Fulfillment Pods', { icon: 'truck', tone: 'teal', sub: '2 replicas' }),
          gkePanel: panel(400, 405, 'GKE API & separated IAM roles', [
            '+ API   : container.googleapis.com',
            '+ Admin : roles/container.clusterAdmin (cluster infra)',
            '+ Dev   : roles/container.developer (workloads & pods)',
          ], { w: 530 }),
        },
        {
          a1: link('admin', 'cp', { tone: 'amber', label: 'admin', toShift: -10 }),
          d1: link('dev', 'cp', { tone: 'blue', label: 'kubectl', toShift: 10 }),
          s1: link('cp', 'podA', { label: 'schedule', mid: 0.4 }),
          s2: link('cp', 'podB', { mid: 0.4 }),
        },
        [
          { path: ['d1', 's1'], kind: 'meta', rate: 0.8 },
          { path: ['d1', 's2'], kind: 'meta', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'Zonal API',
      chapter: 'problem',
      title: 'A zonal control plane goes dark during zone outages or upgrades',
      body: [
        'Power fails in <code>europe-west1-b</code>. The cluster’s only control plane goes down with the zone, and so does the node that ran there.',
        'Pods on the nodes in zones <code>c</code> and <code>d</code> keep serving. But nothing can change until zone <code>b</code> is back: <code>kubectl</code> deploys, rollbacks and scaling all time out. The Fulfillment pod that died with its node is not replaced, because the controllers that would recreate it are part of the control plane.',
      ],
      callout: { kind: 'warn', text: 'A control plane upgrade has the same effect on a zonal cluster while it runs: workloads keep serving, but the Kubernetes API does not answer.' },
      changes: [
        '+ Zonal control plane outage impact panel',
        '− GKE API & separated IAM roles panel removed',
        '~ Control Plane offline: zone b outage',
        '~ Worker Nodes 3 → 2 VMs · Fulfillment Pods 2 → 1, not replaced',
        '~ Active pods 4 → 3 · Worker nodes 3 → 2 · Control plane zonal (1 zone) → offline!',
      ],
      metrics: { pods: { v: 3, tone: 'bad' }, nodes: { v: 2, tone: 'bad' }, cp: { v: 'offline!', tone: 'bad' }, ipMode: 'routes-based' },
      scene: scene(
        {
          admin: box(96, 110, 'Platform Admin', { icon: 'user', tone: 'slate', sub: 'clusterAdmin' }),
          dev: box(96, 228, 'App Deployer', { icon: 'code', tone: 'slate', sub: 'container.developer' }),
          cp: box(348, 170, 'Control Plane', { icon: 'controller', tone: 'red', state: 'down', sub: 'zone b outage', tags: [tag('API blackout!', 'red')] }),
          nodePool: zone(634, 170, 278, 224, 'Worker Nodes', { tone: 'orange', sub: '2 VMs left · zones c, d' }),
          podA: box(634, 126, 'Checkout Pods', { icon: 'service', tone: 'blue', sub: '2 replicas · serving' }),
          podB: box(634, 222, 'Fulfillment Pods', { icon: 'truck', tone: 'teal', sub: '1 of 2 replicas', tags: [tag('not replaced', 'amber')] }),
          downPanel: panel(400, 405, 'Zonal control plane outage impact', [
            '! one control plane in one zone: zone b out, API gone',
            '! pods keep serving; no deploy, scaling or replacement',
          ], { w: 545 }),
        },
        {
          a1: link('admin', 'cp', { style: 'fail', toShift: -10 }),
          d1: link('dev', 'cp', { style: 'fail', label: 'timeout', labelAt: 0.3, toShift: 10 }),
          s1: link('cp', 'podA', { style: 'off', mid: 0.4 }),
          s2: link('cp', 'podB', { style: 'off', mid: 0.4 }),
        },
        [{ path: ['d1'], kind: 'fail', rate: 1.0 }],
      ),
    },
    {
      short: 'Region HA',
      chapter: 'solution',
      title: 'Regional clusters spread the control plane across three zones',
      body: [
        'A zonal cluster cannot be turned into a regional one. Nimbus Shop creates a new cluster in <code>europe-west1</code> and moves its workloads there.',
        'A <span class="term">regional cluster</span> runs three control plane replicas, one each in zones <code>b</code>, <code>c</code> and <code>d</code>. When one zone fails, or during a control plane upgrade, the remaining replicas keep the Kubernetes API answering. Each service also runs a third replica, one in each zone.',
      ],
      callout: { kind: 'insight', text: 'Use regional clusters for production. A zone outage still takes that zone’s nodes, but the control plane survives it and can start their pods again in the other zones.' },
      changes: [
        '+ Control Plane HA zone (Replica b, Replicas c + d) & resilience panel',
        '− Single Control Plane & zonal outage impact panel removed',
        '~ Worker Nodes back to 3 VMs · Checkout and Fulfillment Pods: 3 replicas each',
        '~ Active pods 3 → 6 · Worker nodes 2 → 3 · Control plane offline! → regional (3 zones)',
      ],
      metrics: { pods: { v: 6, tone: 'good' }, nodes: 3, cp: { v: 'regional (3 zones)', tone: 'good' }, ipMode: 'routes-based' },
      scene: scene(
        {
          admin: box(96, 110, 'Platform Admin', { icon: 'user', tone: 'slate', sub: 'clusterAdmin' }),
          dev: box(96, 228, 'App Deployer', { icon: 'code', tone: 'slate', sub: 'container.developer' }),
          cpZone: zone(356, 170, 206, 224, 'Control Plane HA', { tone: 'blue', sub: '3 zones' }),
          cpB: box(356, 126, 'Replica b', { icon: 'controller', tone: 'blue', sub: 'serves the API' }),
          cpC: box(356, 222, 'Replicas c + d', { icon: 'controller', tone: 'blue', sub: 'serve the API too' }),
          nodePool: zone(634, 170, 282, 224, 'Worker Nodes', { tone: 'orange', sub: '3 VMs · zones b, c, d' }),
          podA: box(634, 126, 'Checkout Pods', { icon: 'service', tone: 'blue', sub: '3 replicas' }),
          podB: box(634, 222, 'Fulfillment Pods', { icon: 'truck', tone: 'teal', sub: '3 replicas', tags: [tag('1 pod per zone', 'green')] }),
          haPanel: panel(400, 405, 'Regional GKE cluster resilience', [
            '+ control plane replicated across 3 zones (b, c, d)',
            '+ API stays up through a zone outage or an upgrade',
          ], { w: 545 }),
        },
        {
          a1: link('admin', 'cpB', { tone: 'amber', label: 'admin' }),
          d1: link('dev', 'cpC', { tone: 'blue', label: 'kubectl' }),
          s1: link('cpB', 'podA', { label: 'schedule' }),
          s2: link('cpC', 'podB'),
        },
        [
          { path: ['d1', 's2'], kind: 'meta', rate: 0.8 },
          { path: ['a1', 's1'], kind: 'meta', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Route cap',
      chapter: 'problem',
      title: 'A routes-based cluster spends a VPC route per node and stops at peerings',
      body: [
        'Nimbus Shop built its cluster the old way, as a <span class="term">routes-based cluster</span>. Each node gets a <code>/24</code> of pod addresses. For every node, GKE adds one custom static route to the VPC, pointing that range at the node VM.',
        'Two limits follow. Every node uses one entry of the VPC’s static route quota, so the quota caps the number of nodes. And a peered network does not learn custom routes by default. Orders DB is a Cloud SQL instance whose private IP sits behind a peering, so Checkout pods cannot reach it privately.',
      ],
      callout: { kind: 'warn', text: 'The network mode is chosen when the cluster is created. A routes-based cluster cannot be migrated to another mode later.' },
      changes: [
        '+ GKE Node 1, VPC Route Table, Orders DB & route limit panel added',
        '− Platform Admin, App Deployer, Control Plane HA, Replica b, Replicas c + d, Worker Nodes, Checkout Pods, Fulfillment Pods & resilience panel removed',
        '~ Pod networking routes-based → routes (capped)',
      ],
      metrics: { pods: 6, nodes: 3, cp: 'regional (3 zones)', ipMode: { v: 'routes (capped)', tone: 'bad' } },
      scene: scene(
        {
          node1: box(108, 170, 'GKE Node 1', { icon: 'broker', tone: 'orange', sub: 'pods: one /24' }),
          rt: box(392, 170, 'VPC Route Table', { icon: 'split', tone: 'amber', sub: 'routes-based mode', tags: [tag('1 static route per node', 'amber')] }),
          db: db(674, 170),
          rtPanel: panel(400, 405, 'Where routes-based networking stops', [
            '! one custom static route per node: route quota caps nodes',
            '! peered networks (Cloud SQL private IP) cannot reach pods',
          ], { w: 530 }),
        },
        {
          n1: link('node1', 'rt', { tone: 'amber', label: 'pod /24' }),
          n2: link('rt', 'db', { style: 'fail', label: 'not routable' }),
        },
        [
          { path: ['n1'], kind: 'http', rate: 0.8 },
          { path: ['n2'], kind: 'fail', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'VPC-native',
      chapter: 'solution',
      title: 'VPC-native clusters give pods addresses the VPC can route',
      body: [
        'Nimbus Shop builds the cluster once more, this time <span class="term">VPC-native</span>, which is the default for new GKE clusters.',
        'Pod addresses now come from a secondary range of <code>eu-subnet</code>, <code>10.40.0.0/16</code>. Each node takes a <code>/24</code> slice of it as an alias IP range on its network interface, as shown in Global VPC & Regional Subnets. The VPC routes pod addresses like VM addresses, with no static route per node, so Checkout pods reach Orders DB across the peering.',
      ],
      callout: { kind: 'tip', text: 'Size the pod range before you create the cluster: at a /24 per node, a /16 holds 256 nodes. Service addresses come from a separate range, by default GKE’s own 34.118.224.0/20, or a second secondary range.' },
      changes: [
        '+ eu-subnet zone, Checkout Pod & address ranges panel added',
        '− VPC Route Table & route limit panel removed',
        '~ GKE Node 1 gets an address and an alias range from eu-subnet',
        '~ Pod networking routes (capped) → VPC-native',
      ],
      metrics: { pods: 6, nodes: 3, cp: 'regional (3 zones)', ipMode: { v: 'VPC-native', tone: 'good' } },
      scene: scene(
        {
          subnet: zone(266, 170, 444, 212, 'eu-subnet + secondary range', { tone: 'blue', sub: '10.10.0.0/22 + 10.40.0.0/16' }),
          node1: box(142, 178, 'GKE Node 1', { icon: 'broker', tone: 'orange', sub: '10.10.1.2 · alias /24' }),
          podA: box(382, 178, 'Checkout Pod', { icon: 'service', tone: 'blue', sub: 'pod IP 10.40.0.5', tags: [tag('routable VPC IP', 'green')] }),
          db: db(678, 178),
          aliasPanel: panel(400, 405, 'Address ranges of the VPC-native cluster', [
            '+ primary 10.10.0.0/22   : node VMs',
            '+ secondary 10.40.0.0/16 : pods, a /24 alias range per node',
            '# Services : GKE-managed 34.118.224.0/20, or a 2nd range',
          ], { w: 515 }),
        },
        {
          np: link('node1', 'podA', { tone: 'blue', label: 'hosts' }),
          pd: link('podA', 'db', { tone: 'green', label: 'direct VPC' }),
        },
        [{ path: ['np', 'pd'], kind: 'http', bounce: true, back: 'ack', rate: 0.9 }],
      ),
    },
    {
      short: 'Node waste',
      chapter: 'problem',
      title: 'Standard node pools leave sizing, upgrades and idle VMs to you',
      body: [
        'This is a <span class="term">GKE Standard</span> cluster. Nimbus Shop picks the machine type and size of its <span class="term">node pool</span>, a group of identical node VMs, and pays for those VMs.',
        'In this example each <code>e2-standard-4</code> node has 4 vCPU, and its two pods request 1 vCPU between them. Nimbus Shop pays for 12 vCPU while its pods ask for 3, so 75% sits idle. Node auto-upgrade is on by default, but the team still owns maintenance windows, upgrade settings and node hardening.',
      ],
      callout: { kind: 'warn', text: 'Standard gives you full control of the nodes. The price is paying for whole VMs, however little the pods on them request.' },
      changes: [
        '+ GKE Standard node pool (Node VM 1, 2 and 3) & Standard overhead panel added',
        '− eu-subnet zone, GKE Node 1, Checkout Pod, Orders DB & address ranges panel removed',
        '~ Worker nodes 3 → 3 (75% idle)',
      ],
      metrics: { pods: 6, nodes: { v: '3 (75% idle)', tone: 'warn' }, cp: 'regional (3 zones)', ipMode: 'VPC-native' },
      scene: scene(
        {
          stdZone: zone(400, 175, 620, 212, 'GKE Standard node pool (you size and run it)', { tone: 'orange', sub: 'e2-standard-4 × 3 = 12 vCPU' }),
          n1: box(198, 180, 'Node VM 1', { icon: 'broker', tone: 'orange', sub: '2 pods · 1 of 4 vCPU', load: 0.25, tags: [tag('75% idle, paid', 'amber')] }),
          n2: box(400, 180, 'Node VM 2', { icon: 'broker', tone: 'orange', sub: '2 pods · 1 of 4 vCPU', load: 0.25, tags: [tag('upgrade window', 'amber')] }),
          n3: box(602, 180, 'Node VM 3', { icon: 'broker', tone: 'orange', sub: '2 pods · 1 of 4 vCPU', load: 0.25, tags: [tag('75% idle, paid', 'amber')] }),
          stdPanel: panel(400, 405, 'GKE Standard node management overhead', [
            '! billed per node VM, whether pods request 25% or 95%',
            '! team owns pool sizing, upgrade settings & node hardening',
          ], { w: 545 }),
        },
        {},
        [],
      ),
    },
    {
      short: 'Autopilot',
      chapter: 'solution',
      title: 'GKE Autopilot manages nodes and bills per pod request',
      body: [
        'Nimbus Shop moves the workloads to a cluster created in <span class="term">GKE Autopilot</span> mode.',
        'Google now provisions, patches, scales and secures the nodes. The bill follows the pods instead of the VMs. Nimbus Shop pays, per second, for the vCPU, memory and ephemeral storage that its running pods request. Here the CPU and memory are 3 vCPU and 6 GiB, not 12 vCPU of mostly idle nodes. Ephemeral storage left unset is billed at 1 GiB per container.',
      ],
      callout: { kind: 'insight', text: 'Autopilot clusters are always regional and VPC-native. The bill follows requests, not usage: a pod that requests more than it needs is still paid for in full.' },
      changes: [
        '+ GKE Autopilot zone, Checkout Pods, Fulfillment Pods, Billed Requests & comparison panel added',
        '− GKE Standard node pool, Node VM 1, 2 and 3 & Standard overhead panel removed',
        '~ Worker nodes 3 (75% idle) → managed',
      ],
      metrics: { pods: 6, nodes: { v: 'managed', tone: 'good' }, cp: 'regional (3 zones)', ipMode: 'VPC-native' },
      scene: scene(
        {
          apZone: zone(400, 175, 700, 212, 'GKE Autopilot (Google-managed regional nodes)', { tone: 'blue', sub: 'pay per pod request' }),
          podA: box(170, 180, 'Checkout Pods', { icon: 'service', tone: 'blue', sub: '3 × 0.75 vCPU · 1.5 GiB', tags: [tag('nodes auto-patched', 'green')] }),
          podB: box(400, 180, 'Fulfillment Pods', { icon: 'truck', tone: 'teal', sub: '3 × 0.25 vCPU · 0.5 GiB', tags: [tag('nodes auto-scaled', 'green')] }),
          bill: box(628, 180, 'Billed Requests', { icon: 'card', tone: 'green', sub: '3 vCPU · 6 GiB', tags: [tag('no idle node $', 'green')] }),
          apPanel: panel(400, 405, 'GKE Autopilot vs GKE Standard', [
            '+ Autopilot : Google runs & patches nodes; pay per pod request',
            '# unset ephemeral storage : 1 GiB per container, also billed',
            '> Standard  : when you need node control or privileged pods',
          ], { w: 545 }),
        },
        {},
        [],
      ),
    },
    {
      short: 'Autoscale',
      chapter: 'technique',
      title: 'HPA scales pod replicas while cluster autoscaling adds nodes',
      body: [
        'During a sale, two loops scale the cluster. The <span class="term">Horizontal Pod Autoscaler</span> (HPA) adds Checkout replicas when CPU use crosses its target: here from 3 pods to 11.',
        'The 8 new pods stay <b>Pending</b> until some node has room for them. <span class="term">Cluster autoscaling</span>, built into Autopilot, sees pods that fit nowhere and adds nodes for them.',
      ],
      callout: { kind: 'tip', text: 'HPA’s CPU target is a percentage of the pod’s CPU request, and Autopilot bills the request. Keep requests close to real use, or both go wrong.' },
      changes: [
        '+ HPA Controller, Node Autoscaler, Managed Capacity & Two-loop Kubernetes autoscaling panel added',
        '− Fulfillment Pods (3, still running, off screen), Billed Requests & Autopilot comparison panel removed',
        '~ Checkout Pods scaled from 3 to 11 replicas',
        '~ Active pods 6 → 14 · Worker nodes managed → auto-scaled',
      ],
      metrics: { pods: { v: 14, tone: 'good' }, nodes: { v: 'auto-scaled', tone: 'good' }, cp: 'regional (3 zones)', ipMode: 'VPC-native' },
      scene: scene(
        {
          hpa: box(106, 126, 'HPA Controller', { icon: 'chart', tone: 'pink', sub: 'watches CPU use' }),
          ca: box(106, 250, 'Node Autoscaler', { icon: 'zap', tone: 'amber', sub: 'cluster autoscaling' }),
          apZone: zone(528, 188, 434, 236, 'GKE Autopilot / Regional Cluster', { tone: 'blue', sub: '2-layer scaling' }),
          podA: box(420, 128, 'Checkout Pods', { icon: 'service', tone: 'blue', sub: '3 → 11 replicas', tags: [tag('HPA scaled', 'green')] }),
          nodePool: box(632, 238, 'Managed Capacity', { icon: 'broker', tone: 'orange', sub: 'auto-provisioned', tags: [tag('fits 8 pending', 'green')] }),
          scalePanel: panel(400, 418, 'Two-loop Kubernetes autoscaling', [
            '+ 1. HPA adds pod replicas when CPU use crosses the target',
            '+ 2. Cluster autoscaler adds node capacity for pending pods',
          ], { w: 545 }),
        },
        {
          h1: link('hpa', 'podA', { tone: 'pink', label: 'scale to 11' }),
          p1: link('podA', 'nodePool', { tone: 'blue', fromSide: 'r', toSide: 't', label: 'schedule' }),
          c1: link('ca', 'nodePool', { tone: 'amber', label: 'add nodes', labelAt: 0.25 }),
        },
        [
          { path: ['h1', 'p1'], kind: 'meta', rate: 0.9 },
          { path: ['c1'], kind: 'meta', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Gateway+ID',
      chapter: 'technique',
      title: 'GKE Gateway routes edge traffic and Workload Identity secures pods',
      body: [
        'At the edge, <span class="term">GKE Gateway</span> turns a Kubernetes Gateway resource into a Google Cloud Application Load Balancer. Its backends are NEGs that list pod IPs, so HTTPS requests go straight to the pods, with no extra hop through a node.',
        'For Google APIs, <span class="term">Workload Identity Federation for GKE</span> gives each Kubernetes ServiceAccount its own IAM identity. Checkout’s ServiceAccount impersonates <code>checkout-sa</code> through <code>roles/iam.workloadIdentityUser</code>. The pod asks the metadata server and receives 1-hour tokens. No JSON key exists.',
      ],
      callout: { kind: 'insight', text: 'Google’s current advice is to grant IAM roles directly to the Kubernetes ServiceAccount’s principal. Impersonating a service account, as here, is the alternative for APIs that need one.' },
      changes: [
        '+ Shoppers, GKE Gateway, Workload Identity, Orders DB & Gateway panel added',
        '− HPA Controller, Node Autoscaler, GKE Autopilot zone, Managed Capacity & Two-loop Kubernetes autoscaling panel removed',
        '~ Pod networking VPC-native → LB to pod IPs',
      ],
      metrics: { pods: 14, nodes: 'auto-scaled', cp: 'regional (3 zones)', ipMode: { v: 'LB to pod IPs', tone: 'good' } },
      scene: scene(
        {
          shoppers: shoppers(148, { x: 68, label: 'Shoppers', sub: 'HTTPS' }),
          gw: box(254, 148, 'GKE Gateway', { icon: 'globe', tone: 'blue', sub: 'Application LB' }),
          podA: box(476, 148, 'Checkout Pods', { icon: 'service', tone: 'blue', sub: 'pod IPs · K8s SA' }),
          wi: box(476, 286, 'Workload Identity', { icon: 'shield', tone: 'amber', sub: 'roles/iam.workloadIdentityUser' }),
          db: db(706, 148, { sub: 'Cloud SQL', tags: [tag('checkout-sa', 'green')] }),
          gwPanel: panel(400, 412, 'GKE Gateway & Workload Identity', [
            '+ GKE Gateway       : Application LB -> NEG -> pod IPs',
            '+ Workload Identity : K8s SA acts as checkout-sa (1 h tokens)',
          ], { w: 565 }),
        },
        {
          in1: link('shoppers', 'gw', { label: 'HTTPS' }),
          g1: link('gw', 'podA', { tone: 'blue', label: 'pod IP' }),
          w1: link('podA', 'wi', { tone: 'amber', fromSide: 'b', toSide: 't', label: 'metadata' }),
          d1: link('podA', 'db', { tone: 'green', label: 'token' }),
        },
        [
          { path: ['in1', 'g1', 'd1'], kind: 'http', bounce: true, back: 'ack', rate: 0.9 },
          { path: ['w1'], kind: 'token', bounce: true, back: 'token', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap',
      body: [
        `<ul class="takeaways">
          <li><b>GKE</b> (<code>container.googleapis.com</code>) runs the Kubernetes <b>control plane</b>. Nodes in your project run the pods.</li>
          <li>A <b>zonal cluster</b> has one control plane: lose its zone and the API is gone. A <b>regional cluster</b> has replicas in three zones.</li>
          <li><b>VPC-native</b> clusters take pod addresses from a subnet’s secondary range: no route per node, and reachable across a peering.</li>
          <li><b>GKE Autopilot</b> runs the nodes and bills per pod request. Choose <b>GKE Standard</b> when you need control of the nodes.</li>
          <li><b>HPA</b> adds pods, then <b>cluster autoscaling</b> adds nodes for the pods left pending.</li>
          <li><b>GKE Gateway</b> load-balances straight to pods. Workload Identity Federation for GKE gives pods IAM identities without keys.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Choosing Compute on GCP</b>. Matching Cloud Run, GKE, Compute Engine, and Batch to real workloads.' },
      metrics: { pods: 14, nodes: 'auto-scaled', cp: 'regional (3 zones)', ipMode: { v: 'LB to pod IPs', tone: 'good' } },
      scene: scene(
        {
          shoppers: shoppers(148, { x: 68, label: 'Shoppers', sub: 'HTTPS' }),
          gw: box(254, 148, 'GKE Gateway', { icon: 'globe', tone: 'blue', sub: 'Application LB' }),
          podA: box(476, 148, 'Checkout Pods', { icon: 'service', tone: 'blue', sub: 'pod IPs · K8s SA' }),
          wi: box(476, 286, 'Workload Identity', { icon: 'shield', tone: 'amber', sub: 'roles/iam.workloadIdentityUser' }),
          db: db(706, 148, { sub: 'Cloud SQL', tags: [tag('checkout-sa', 'green')] }),
          gwPanel: panel(400, 412, 'GKE Gateway & Workload Identity', [
            '+ GKE Gateway       : Application LB -> NEG -> pod IPs',
            '+ Workload Identity : K8s SA acts as checkout-sa (1 h tokens)',
          ], { w: 565 }),
        },
        {
          in1: link('shoppers', 'gw', { label: 'HTTPS' }),
          g1: link('gw', 'podA', { tone: 'blue', label: 'pod IP' }),
          w1: link('podA', 'wi', { tone: 'amber', fromSide: 'b', toSide: 't', label: 'metadata' }),
          d1: link('podA', 'db', { tone: 'green', label: 'token' }),
        },
        [
          { path: ['in1', 'g1', 'd1'], kind: 'http', bounce: true, back: 'ack', rate: 0.9 },
          { path: ['w1'], kind: 'token', bounce: true, back: 'token', rate: 0.7 },
        ],
      ),
    },
  ],
};
