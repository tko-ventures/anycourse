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
    { key: 'ipMode', label: 'Network mode' },
  ],
  legend: [
    ['http', 'pod / HTTP traffic'],
    ['ack', 'response / ready'],
    ['token', 'Workload Identity'],
    ['meta', 'Kubernetes API / scale'],
    ['fail', 'outage / blocked'],
    ['denied', 'route cap / waste'],
  ],
  goals: [
    { text: 'How GKE separates the Kubernetes control plane, worker nodes, and IAM roles', step: 1 },
    { text: 'Why Regional GKE clusters replicate the control plane across three zones', step: 3 },
    { text: 'How VPC-native Alias IPs give pods direct private routing across the VPC', step: 5 },
    { text: 'How GKE Autopilot removes node management and bills per pod request', step: 7 },
    { text: 'How HPA, cluster autoscaling, GKE Gateway, and Workload Identity work together', step: 9 },
  ],
  quiz: [
    {
      q: 'Why do modern GKE clusters use VPC-native Alias IPs instead of legacy routes-based networking?',
      options: [
        'Routes-based mode forbids assigning private internal IP addresses to worker nodes',
        'Alias IPs make pods routable VPC citizens without hitting static VPC route quotas',
        'VPC-native clusters remove the need for any secondary subnet IP ranges entirely',
      ],
      answer: 1,
      why: 'VPC-native clusters allocate pod and Service addresses from secondary subnet Alias IP ranges, avoiding VPC route caps and enabling native VPC peering.',
    },
    {
      q: 'Nimbus Shop runs 12 standard microservices with no custom OS or GPU hardware needs. Why choose GKE Autopilot over GKE Standard?',
      options: [
        'Autopilot forces you to manage node pool upgrades manually across every zone',
        'Standard clusters cannot run more than one container per Kubernetes deployment',
        'Autopilot manages, patches, and scales nodes while billing only per pod request',
      ],
      answer: 2,
      why: 'GKE Autopilot eliminates node pool operations and bills by pod resource requests. Reserve GKE Standard for specialized GPU topologies or kernel tuning.',
    },
    {
      q: 'During a power outage in <code>europe-west1-b</code>, a team notices running pods stay up, yet <code>kubectl</code> and pod rescaling fail. What caused this?',
      options: [
        'They deployed a zonal GKE cluster whose single control plane lived in zone b',
        'VPC-native Alias IPs automatically expire whenever any single VM reboots',
        'Workload Identity disables all Kubernetes API endpoints during zone maintenance',
      ],
      answer: 0,
      why: 'Zonal clusters place one control plane in one zone. Regional GKE clusters replicate the control plane across three zones to survive zone loss.',
    },
    {
      q: 'Traffic triples during a sale, creating 8 new pending pods that lack CPU capacity on existing nodes. What happens in sequence?',
      options: [
        'GKE Gateway drops all pending pods until an engineer manually edits the VPC route',
        'HPA creates pods first, then cluster autoscaling adds node capacity for pending pods',
        'Workload Identity grants extra vCPUs to running pods via roles/container.developer',
      ],
      answer: 1,
      why: 'Horizontal Pod Autoscaler scales replica counts on load, and cluster autoscaling (or Autopilot provisioning) adds compute when pending pods cannot schedule.',
    },
  ],
  steps: [
    {
      short: 'GKE split',
      chapter: 'setup',
      title: 'GKE manages the Kubernetes control plane above worker nodes',
      body: [
        'Nimbus Shop moves its growing microservice fleet to <span class="term">Google Kubernetes Engine</span> (<code>container.googleapis.com</code>).',
        'Google operates the Kubernetes <span class="term">control plane</span> (API server and scheduler) in <code>europe-west1-b</code>, while worker nodes run pods in your VPC. Cluster admins hold <code>roles/container.clusterAdmin</code> and app teams hold <code>roles/container.developer</code>.',
      ],
      callout: { kind: 'tip', text: 'Separating clusterAdmin from developer stops app deployments from altering cluster networking or IAM settings.' },
      metrics: { pods: 4, nodes: 3, cp: 'zonal (1 zone)', ipMode: 'routes-based' },
      scene: scene(
        {
          admin: box(96, 110, 'Platform Admin', { icon: 'user', tone: 'slate', sub: 'clusterAdmin' }),
          dev: box(96, 228, 'App Deployer', { icon: 'code', tone: 'slate', sub: 'container.developer' }),
          cp: box(348, 170, 'Control Plane', { icon: 'controller', tone: 'blue', sub: 'zonal · zone b' }),
          nodePool: zone(634, 170, 278, 224, 'Worker Pool (3 VMs)', { tone: 'orange', sub: 'runs pods' }),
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
        'Power drops inside <code>europe-west1-b</code>, taking down the single zonal control plane.',
        'Existing Checkout and Fulfillment pods in other zones keep serving open traffic, yet <code>kubectl</code> deploys, rollbacks, and pod scaling halt completely until zone <code>b</code> recovers.',
      ],
      callout: { kind: 'warn', text: 'Even single-zone control plane upgrades cause brief Kubernetes API blackouts on zonal clusters.' },
      changes: [
        '+ Zonal control plane risk panel',
        '− GKE API & separated IAM roles panel removed',
        '~ Control Plane goes offline in zone b outage',
        '~ Control plane zonal (1 zone) → offline!',
      ],
      metrics: { pods: 4, nodes: 3, cp: { v: 'offline!', tone: 'bad' }, ipMode: 'routes-based' },
      scene: scene(
        {
          admin: box(96, 110, 'Platform Admin', { icon: 'user', tone: 'slate', sub: 'clusterAdmin' }),
          dev: box(96, 228, 'App Deployer', { icon: 'code', tone: 'slate', sub: 'container.developer' }),
          cp: box(348, 170, 'Control Plane', { icon: 'controller', tone: 'red', state: 'down', sub: 'zone b outage', tags: [tag('API blackout!', 'red')] }),
          nodePool: zone(634, 170, 278, 224, 'Worker Pool (3 VMs)', { tone: 'orange', sub: 'frozen state' }),
          podA: box(634, 126, 'Checkout Pods', { icon: 'service', tone: 'blue', sub: 'serving existing reqs' }),
          podB: box(634, 222, 'Fulfillment Pods', { icon: 'truck', tone: 'teal', sub: 'cannot rescale', tags: [tag('no new deploys', 'amber')] }),
          downPanel: panel(400, 405, 'Zonal control plane outage impact', [
            '! zonal control plane has one single-zone API endpoint',
            '! zone failure or master upgrade blocks kubectl & autoscaling',
          ], { w: 545 }),
        },
        {
          a1: link('admin', 'cp', { style: 'fail', toShift: -10 }),
          d1: link('dev', 'cp', { style: 'fail', label: 'timeout', toShift: 10 }),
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
        'Deploy a <span class="term">Regional GKE cluster</span> in <code>europe-west1</code>.',
        'Google replicates the Kubernetes control plane across three zones (<code>b</code>, <code>c</code>, and <code>d</code>), giving zero API downtime during single-zone outages or rolling Kubernetes version upgrades.',
      ],
      callout: { kind: 'insight', text: 'Always choose regional clusters for production so one zone outage never blinds your cluster API.' },
      changes: [
        '+ Control Plane HA zone (API Server b & APIs c + d) & resilience panel',
        '− Single Control Plane & zonal outage impact panel removed',
        '~ Active pods 4 → 6 · Control plane offline! → regional (3 zones)',
      ],
      metrics: { pods: { v: 6, tone: 'good' }, nodes: 3, cp: { v: 'regional (3 zones)', tone: 'good' }, ipMode: 'routes-based' },
      scene: scene(
        {
          admin: box(96, 110, 'Platform Admin', { icon: 'user', tone: 'slate', sub: 'clusterAdmin' }),
          dev: box(96, 228, 'App Deployer', { icon: 'code', tone: 'slate', sub: 'container.developer' }),
          cpZone: zone(356, 170, 206, 224, 'Control Plane HA', { tone: 'blue', sub: '3 zones' }),
          cpB: box(356, 126, 'API Server b', { icon: 'controller', tone: 'blue', sub: 'active replica' }),
          cpC: box(356, 222, 'APIs c + d', { icon: 'controller', tone: 'blue', sub: 'quorum standby' }),
          nodePool: zone(634, 170, 282, 224, 'Worker Pool (3 VMs)', { tone: 'orange', sub: 'zones b · c · d' }),
          podA: box(634, 126, 'Checkout Pods', { icon: 'service', tone: 'blue', sub: '3 replicas' }),
          podB: box(634, 222, 'Fulfillment Pods', { icon: 'truck', tone: 'teal', sub: '3 replicas', tags: [tag('HA 3-zone API', 'green')] }),
          haPanel: panel(400, 405, 'Regional GKE cluster resilience', [
            '+ control plane replicated across 3 zones (b, c, d)',
            '+ survives single-zone outages & upgrades with zero blackout',
          ], { w: 545 }),
        },
        {
          a1: link('admin', 'cpB', { tone: 'amber', label: 'HA API' }),
          d1: link('dev', 'cpC', { tone: 'blue', label: 'kubectl' }),
          s1: link('cpB', 'podA', { label: 'schedule' }),
          s2: link('cpC', 'podB'),
        },
        [
          { path: ['d1', 's2'], kind: 'meta', rate: 0.8 },
          { path: ['a1', 's1'], kind: 'ack', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Route cap',
      chapter: 'problem',
      title: 'Legacy routes-based clusters hit VPC route limits and peering walls',
      body: [
        'Early GKE clusters routed pod traffic using static custom VPC routes pointing at each node VM.',
        'As Nimbus Shop scales nodes and connects to peered managed databases, static route tables hit hard quotas. Pods also cannot route natively across peered VPC networks.',
      ],
      callout: { kind: 'warn', text: 'Routes-based clusters consume a static VPC route per node and cannot expose pod IPs across VPC peering.' },
      changes: [
        '+ GKE Node 1, VPC Route Table, Orders DB & route limit panel added',
        '− Platform Admin, App Deployer, Control Plane HA, API Server b, APIs c + d, Worker Pool, Checkout Pods, Fulfillment Pods & resilience panel removed',
        '~ Network mode routes-based → routes (capped)',
      ],
      metrics: { pods: 6, nodes: 3, cp: 'regional (3 zones)', ipMode: { v: 'routes (capped)', tone: 'bad' } },
      scene: scene(
        {
          node1: box(108, 170, 'GKE Node 1', { icon: 'broker', tone: 'orange', sub: 'static /24 route' }),
          rt: box(392, 170, 'VPC Route Table', { icon: 'split', tone: 'red', sub: 'routes-based mode', tags: [tag('route cap hit!', 'red')] }),
          db: db(674, 170),
          rtPanel: panel(400, 405, 'Why routes-based networking breaks at scale', [
            '! creates one static VPC route per worker node',
            '! hits route limits and blocks native peered VPC routing',
          ], { w: 530 }),
        },
        {
          n1: link('node1', 'rt', { tone: 'red', label: 'pod CIDR' }),
          n2: link('rt', 'db', { style: 'fail', label: 'peering drop' }),
        },
        [
          { path: ['n1'], kind: 'denied', rate: 0.8 },
          { path: ['n2'], kind: 'fail', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'VPC-native',
      chapter: 'solution',
      title: 'VPC-native clusters assign Alias IPs straight to pods',
      body: [
        'Switch to a <span class="term">VPC-native</span> cluster, the modern GKE default.',
        'Each node allocates pod addresses from a subnet’s secondary <span class="term">Alias IP</span> range. Every pod gets a real routable VPC address that reaches Cloud SQL and peered VPCs directly.',
      ],
      callout: { kind: 'tip', text: 'Size your secondary pod Alias IP CIDR generously (such as a /14) at creation so cluster growth never runs out of pod IPs.' },
      changes: [
        '+ Subnet + Alias IPs zone, Checkout Pod & Alias IP panel added',
        '− VPC Route Table & route limit panel removed',
        '~ Network mode routes (capped) → VPC-native Alias',
      ],
      metrics: { pods: 6, nodes: 3, cp: 'regional (3 zones)', ipMode: { v: 'VPC-native Alias', tone: 'good' } },
      scene: scene(
        {
          subnet: zone(266, 170, 444, 212, 'VPC Subnet + Secondary Alias IPs', { tone: 'blue', sub: '10.10.0.0/20 + 10.40.0.0/14' }),
          node1: box(142, 178, 'GKE Node 1', { icon: 'broker', tone: 'orange', sub: 'node 10.10.0.2' }),
          podA: box(382, 178, 'Checkout Pod', { icon: 'service', tone: 'blue', sub: 'Alias 10.40.0.5', tags: [tag('routable VPC IP', 'green')] }),
          db: db(678, 178),
          aliasPanel: panel(400, 405, 'VPC-native Alias IP ranges', [
            '+ primary range   : 10.10.0.0/20 for worker node VMs',
            '+ secondary range : 10.40.0.0/14 for pods & Services',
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
      title: 'Standard node pools force manual patching and idle VM waste',
      body: [
        'In <span class="term">GKE Standard</span>, your team provisions and sizes the underlying Compute Engine node pools directly.',
        'During quiet weekday nights, pods consume only 35% of each node while Nimbus Shop still pays 100% of every VM and manages OS upgrades.',
      ],
      callout: { kind: 'warn', text: 'Standard node pools give full node control, yet under-packed nodes quietly burn steady idle compute spend.' },
      changes: [
        '+ GKE Standard Node Pool (3 VMs) & Standard trade-off panel added',
        '− Subnet + Alias IPs, GKE Node 1, Checkout Pod, Orders DB & Alias IP panel removed',
        '~ Worker nodes 3 → 3 (65% idle)',
      ],
      metrics: { pods: 6, nodes: { v: '3 (65% idle)', tone: 'warn' }, cp: 'regional (3 zones)', ipMode: 'VPC-native Alias' },
      scene: scene(
        {
          stdZone: zone(400, 175, 620, 212, 'GKE Standard Node Pool (manual sizing & OS)', { tone: 'orange', sub: 'e2-standard-4 x 3' }),
          n1: box(198, 180, 'Node VM 1', { icon: 'broker', tone: 'orange', sub: '2 pods · 35% used', load: 0.35, tags: [tag('65% idle paid', 'red')] }),
          n2: box(400, 180, 'Node VM 2', { icon: 'broker', tone: 'orange', sub: '2 pods · 35% used', load: 0.35, tags: [tag('manual patch', 'amber')] }),
          n3: box(602, 180, 'Node VM 3', { icon: 'broker', tone: 'orange', sub: '2 pods · 35% used', load: 0.35, tags: [tag('65% idle paid', 'red')] }),
          stdPanel: panel(400, 405, 'GKE Standard node management overhead', [
            '! billed per node VM whether pods fill 35% or 95%',
            '! team owns OS upgrades, security hardening & node drains',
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
        'Run the cluster in <span class="term">GKE Autopilot</span> mode instead.',
        'Google provisions, secures, patches, and packs regional VPC-native nodes automatically, and Nimbus Shop pays strictly for each pod’s requested vCPU, memory, and ephemeral storage.',
      ],
      callout: { kind: 'insight', text: 'Autopilot enforces regional HA and VPC-native Alias IPs by default while removing node pool maintenance.' },
      changes: [
        '+ GKE Autopilot zone, right-sized pods & comparison panel added',
        '− GKE Standard Node Pool & Standard overhead panel removed',
        '~ Worker nodes 3 (65% idle) → managed',
      ],
      metrics: { pods: 6, nodes: { v: 'managed', tone: 'good' }, cp: 'regional (3 zones)', ipMode: 'VPC-native Alias' },
      scene: scene(
        {
          apZone: zone(400, 175, 620, 212, 'GKE Autopilot (Google-managed regional nodes)', { tone: 'blue', sub: 'pay per pod request' }),
          podA: box(198, 180, 'Checkout Pods', { icon: 'service', tone: 'blue', sub: '0.5 vCPU · 1 GiB', tags: [tag('right-sized', 'green')] }),
          podB: box(400, 180, 'Fulfillment Pods', { icon: 'truck', tone: 'teal', sub: '0.25 vCPU · 512 Mi', tags: [tag('auto-patched', 'green')] }),
          podC: box(602, 180, 'Catalog Pods', { icon: 'cart', tone: 'orange', sub: '0.5 vCPU · 1 GiB', tags: [tag('no idle node $', 'green')] }),
          apPanel: panel(400, 405, 'GKE Autopilot vs GKE Standard', [
            '+ Autopilot : Google runs & patches nodes; pay per pod',
            '> Standard  : pick only for custom kernels or special GPUs',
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
        'During a sale, two loops scale the cluster cleanly. The <span class="term">Horizontal Pod Autoscaler</span> (HPA) adds Checkout pod replicas when CPU or request load crosses target thresholds.',
        'When pending pods cannot fit on existing VMs, <span class="term">cluster autoscaling</span> (automatic in Autopilot) provisions extra node capacity.',
      ],
      callout: { kind: 'tip', text: 'Set realistic pod CPU and memory requests so both HPA scaling and per-pod Autopilot billing match true demand.' },
      changes: [
        '+ HPA Controller, Node Autoscaler, Managed Capacity & Two-loop Kubernetes autoscaling panel added',
        '− Fulfillment Pods, Catalog Pods & Autopilot comparison panel removed',
        '~ Checkout Pods scaled from 6 to 14 replicas',
        '~ Active pods 6 → 14 · Worker nodes managed → auto-scaled',
      ],
      metrics: { pods: { v: 14, tone: 'good' }, nodes: { v: 'auto-scaled', tone: 'good' }, cp: 'regional (3 zones)', ipMode: 'VPC-native Alias' },
      scene: scene(
        {
          hpa: box(106, 126, 'HPA Controller', { icon: 'chart', tone: 'pink', sub: 'watches CPU / RPS' }),
          ca: box(106, 250, 'Node Autoscaler', { icon: 'zap', tone: 'amber', sub: 'cluster autoscaling' }),
          apZone: zone(528, 188, 434, 236, 'GKE Autopilot / Regional Cluster', { tone: 'blue', sub: '2-layer scaling' }),
          podA: box(420, 128, 'Checkout Pods', { icon: 'service', tone: 'blue', sub: '6 -> 14 replicas', tags: [tag('HPA scaled', 'green')] }),
          nodePool: box(632, 238, 'Managed Capacity', { icon: 'broker', tone: 'orange', sub: 'auto-provisioned', tags: [tag('fits pending', 'green')] }),
          scalePanel: panel(400, 418, 'Two-loop Kubernetes autoscaling', [
            '+ 1. HPA adds pod replicas when traffic or CPU spikes',
            '+ 2. Cluster autoscaler adds node capacity for pending pods',
          ], { w: 545 }),
        },
        {
          h1: link('hpa', 'podA', { tone: 'pink', label: 'scale 14' }),
          p1: link('podA', 'nodePool', { tone: 'blue', fromSide: 'r', toSide: 't', label: 'schedule' }),
          c1: link('ca', 'nodePool', { tone: 'amber', label: 'add nodes', labelAt: 0.25 }),
        },
        [
          { path: ['h1', 'p1'], kind: 'meta', rate: 0.9 },
          { path: ['c1'], kind: 'ack', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Gateway+ID',
      chapter: 'technique',
      title: 'GKE Gateway routes edge traffic and Workload Identity secures pods',
      body: [
        'At the edge, <span class="term">GKE Gateway</span> programs Google Cloud Load Balancing to send HTTPS requests straight to VPC-native pod Alias IPs with zero intermediate node hop.',
        'Inside each pod, GKE Workload Identity maps Kubernetes ServiceAccounts to GCP service accounts via <code>roles/iam.workloadIdentityUser</code> with zero JSON keys.',
      ],
      callout: { kind: 'insight', text: 'Container-native load balancing via GKE Gateway removes extra kube-proxy hops and preserves accurate per-pod health checks.' },
      changes: [
        '+ EU Shoppers, GKE Gateway, Workload Identity, Orders DB & Gateway panel added',
        '− HPA Controller, Node Autoscaler, GKE Autopilot zone, Managed Capacity & Two-loop Kubernetes autoscaling panel removed',
        '~ Network mode VPC-native Alias → Gateway + Alias',
      ],
      metrics: { pods: 14, nodes: 'auto-scaled', cp: 'regional (3 zones)', ipMode: { v: 'Gateway + Alias', tone: 'good' } },
      scene: scene(
        {
          shoppers: shoppers(148, { x: 68, label: 'Shoppers', sub: 'HTTPS' }),
          gw: box(254, 148, 'GKE Gateway', { icon: 'globe', tone: 'blue', sub: 'pod-native LB' }),
          podA: box(476, 148, 'Checkout Pods', { icon: 'service', tone: 'blue', sub: 'Alias IP · SA' }),
          wi: box(476, 286, 'Workload Identity', { icon: 'shield', tone: 'amber', sub: 'roles/iam.workloadIdentityUser' }),
          db: db(706, 148, { sub: 'Cloud SQL', tags: [tag('checkout-sa', 'green')] }),
          gwPanel: panel(400, 412, 'GKE Gateway & Workload Identity', [
            '+ GKE Gateway       : routes LB traffic straight to pod Alias IPs',
            '+ Workload Identity : binds K8s SA -> checkout-sa (1 h tokens)',
          ], { w: 565 }),
        },
        {
          in1: link('shoppers', 'gw', { label: 'HTTPS' }),
          g1: link('gw', 'podA', { tone: 'blue', label: 'pod IP' }),
          w1: link('podA', 'wi', { tone: 'amber', fromSide: 'b', toSide: 't', label: 'K8s JWT' }),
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
          <li><b>GKE</b> runs the Kubernetes <b>control plane</b> (<code>container.googleapis.com</code>) while separating clusterAdmin and developer roles.</li>
          <li><b>Regional GKE clusters</b> replicate the control plane across three zones for zero-downtime upgrades and zone resilience.</li>
          <li><b>VPC-native</b> clusters assign secondary <b>Alias IPs</b> directly to pods, avoiding route caps and enabling peering.</li>
          <li><b>GKE Autopilot</b> eliminates node pool ops and bills per pod; reserve <b>GKE Standard</b> for custom kernels or GPUs.</li>
          <li><b>HPA</b> scales pods, <b>cluster autoscaling</b> adds nodes, <b>GKE Gateway</b> routes to pods, and Workload Identity removes keys.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Choosing Compute on GCP</b>. Matching Cloud Run, GKE, Compute Engine, and Batch to real workloads.' },
      metrics: { pods: 14, nodes: 'auto-scaled', cp: 'regional (3 zones)', ipMode: { v: 'Gateway + Alias', tone: 'good' } },
      scene: scene(
        {
          shoppers: shoppers(148, { x: 68, label: 'Shoppers', sub: 'HTTPS' }),
          gw: box(254, 148, 'GKE Gateway', { icon: 'globe', tone: 'blue', sub: 'pod-native LB' }),
          podA: box(476, 148, 'Checkout Pods', { icon: 'service', tone: 'blue', sub: 'Alias IP · SA' }),
          wi: box(476, 286, 'Workload Identity', { icon: 'shield', tone: 'amber', sub: 'roles/iam.workloadIdentityUser' }),
          db: db(706, 148, { sub: 'Cloud SQL', tags: [tag('checkout-sa', 'green')] }),
          gwPanel: panel(400, 412, 'GKE Gateway & Workload Identity', [
            '+ GKE Gateway       : routes LB traffic straight to pod Alias IPs',
            '+ Workload Identity : binds K8s SA -> checkout-sa (1 h tokens)',
          ], { w: 565 }),
        },
        {
          in1: link('shoppers', 'gw', { label: 'HTTPS' }),
          g1: link('gw', 'podA', { tone: 'blue', label: 'pod IP' }),
          w1: link('podA', 'wi', { tone: 'amber', fromSide: 'b', toSide: 't', label: 'K8s JWT' }),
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
