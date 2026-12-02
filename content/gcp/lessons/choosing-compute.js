import { box, panel, link, tag, scene } from '../../../engine/kit.js';

// The cast: Nimbus Shop workloads on the left, GCP compute runtimes on the right.
const wHttp = (x, y, o = {}) => box(x, y, 'Storefront HTTP', { icon: 'cart', tone: 'orange', sub: 'bursty web traffic', ...o });
const wGpu = (x, y, o = {}) => box(x, y, 'ML / GPU Pipeline', { icon: 'chart', tone: 'teal', sub: 'multi-day MPI batch', ...o });
const wMesh = (x, y, o = {}) => box(x, y, '15-Service Mesh', { icon: 'layers', tone: 'blue', sub: 'sidecars + Helm', ...o });
const wKernel = (x, y, o = {}) => box(x, y, 'License Daemon', { icon: 'gear', tone: 'slate', sub: 'custom Linux kernel', ...o });

export default {
  id: 'choosing-compute',
  title: 'Choosing Compute on GCP',
  summary: 'Match Cloud Run, Cloud Batch, GKE, and Compute Engine MIGs to workload state, scale, and ops budget.',
  minutes: 10,
  level: 'intermediate',
  metrics: [
    { key: 'ops', label: 'Ops overhead' },
    { key: 'idle', label: 'Idle cost' },
    { key: 'flex', label: 'Host control' },
    { key: 'fit', label: 'Best-fit runtime' },
  ],
  legend: [
    ['http', 'HTTP / API call'],
    ['event', 'batch / GPU task'],
    ['ack', 'clean fit'],
    ['meta', 'K8s / MIG ops'],
    ['fail', 'runtime mismatch'],
    ['denied', 'cost / ops toil'],
  ],
  goals: [
    { text: 'Why forcing every workload onto one compute service wastes money or fails constraints', step: 2 },
    { text: 'When stateless HTTP storefronts and APIs belong on Cloud Run Services', step: 3 },
    { text: 'How Cloud Run Jobs and Cloud Batch differ for finite tasks and GPU pipelines', step: 5 },
    { text: 'When microservices fit GKE Autopilot versus GKE Standard node pools', step: 7 },
    { text: 'When legacy daemons and custom kernels require Compute Engine Regional MIGs', step: 8 },
  ],
  quiz: [
    {
      q: 'An engineering group runs 18 interdependent microservices using Helm charts, service mesh sidecars, and Kubernetes CRDs with standard Linux containers. Which option minimizes ops toil?',
      options: [
        'Compute Engine Instance Templates stitched together manually with startup scripts',
        'GKE Standard clusters where your team patches and sizes every VM node pool',
        'GKE Autopilot, delivering Kubernetes APIs while Google manages and patches nodes',
      ],
      answer: 2,
      why: 'GKE Autopilot preserves full Kubernetes portability, CRDs, and sidecar patterns while letting Google manage node security, upgrades, and capacity.',
    },
    {
      q: 'Nimbus Shop builds a public webhook endpoint with sudden midday bursts and zero traffic overnight. Which compute runtime fits best?',
      options: [
        'Cloud Run Services, scaling instances from 0 to N with zero OS patching',
        'A GKE Standard cluster with three persistent e2-standard-4 node pools',
        'A Compute Engine Regional MIG running dedicated full-time VMs in three zones',
      ],
      answer: 0,
      why: 'Stateless HTTP endpoints with idle nights thrive on Cloud Run Services because containers scale to zero with zero VM or Kubernetes node upkeep.',
    },
    {
      q: 'A research team runs a 36-hour multi-node GPU embedding pipeline that uses Spot VMs and low-latency VPC networking. Which service matches best?',
      options: [
        'Cloud Run Services configured with a default 300 s HTTP request timeout cap',
        'Cloud Batch, which manages multi-day Compute Engine and Spot GPU VPC fleets',
        'One static e2-micro instance attached to a Regional Persistent Disk volume',
      ],
      answer: 1,
      why: 'Cloud Batch (batch.googleapis.com) manages multi-day, multi-node Compute Engine and Spot GPU fleets inside your VPC without HTTP timeout caps.',
    },
    {
      q: 'Why does a legacy vendor licensing daemon that loads a custom Linux kernel module stay on Compute Engine instead of moving to Cloud Run?',
      options: [
        'Compute Engine VMs automatically rewrite legacy C binaries into Go containers at boot',
        'Cloud Run blocks all outbound TCP traffic to private VPC subnets and Cloud SQL hosts',
        'Serverless container sandboxes block kernel modules, while MIG VMs give full OS access',
      ],
      answer: 2,
      why: 'Cloud Run abstracts away the host kernel for security and fast scaling. Custom kernel modules or OS-level daemons require full VMs inside a Regional MIG.',
    },
  ],
  steps: [
    {
      short: 'Four apps',
      chapter: 'setup',
      title: 'Nimbus Shop runs four distinct compute shapes in production',
      body: [
        'Not every service shares the same runtime shape. Nimbus Shop now operates a bursty HTTP Storefront, a multi-day GPU pipeline, a 15-service Kubernetes mesh, and a kernel-level licensing daemon.',
        'Picking the right GCP runtime balances operational effort, idle cost, container portability, and host OS control.',
      ],
      callout: { kind: 'tip', text: 'Start every compute choice from workload constraints (state, duration, kernel needs, team skills) rather than habits.' },
      metrics: { ops: 'mixed', idle: 'unmapped', flex: '4 shapes', fit: 'evaluating' },
      scene: scene(
        {
          wHttp: wHttp(104, 152),
          wGpu: wGpu(302, 152),
          wMesh: wMesh(500, 152),
          wKernel: wKernel(694, 152),
          axes: panel(400, 355, 'Four compute decision dimensions', [
            '+ 1. Statefulness : stateless HTTP vs stateful OS daemon',
            '+ 2. Idle pattern : zero overnight load vs steady 24/7',
            '+ 3. Ecosystem    : single container vs Helm & sidecars',
            '+ 4. Host control : standard OCI vs custom kernel / GPU',
          ], { w: 545 }),
        },
        {},
        [],
      ),
    },
    {
      short: 'One-size',
      chapter: 'problem',
      title: 'Forcing every workload onto one compute service wastes money or fails',
      body: [
        'Putting all four apps onto raw VMs forces OS patching and idle spend during quiet hours. Conversely, forcing a kernel daemon onto serverless containers fails outright.',
        'One compute choice cannot optimize both zero-ops HTTP scaling and custom kernel access.',
      ],
      callout: { kind: 'warn', text: 'Avoid defaulting every project to either raw VMs out of habit or Kubernetes before you actually need cluster APIs.' },
      changes: [
        '+ Single Compute Tier & mismatch trade-off panel added',
        '− Four compute decision dimensions panel removed',
        '~ All four workloads compressed into left column',
        '~ Ops overhead mixed → high toil · Idle cost unmapped → wasted VM $ · Host control 4 shapes → mismatched · Best-fit runtime evaluating → over-engineered',
      ],
      metrics: { ops: { v: 'high toil', tone: 'bad' }, idle: { v: 'wasted VM $', tone: 'bad' }, flex: 'mismatched', fit: { v: 'over-engineered', tone: 'bad' } },
      scene: scene(
        {
          wHttp: wHttp(112, 68),
          wGpu: wGpu(112, 138),
          wMesh: wMesh(112, 208),
          wKernel: wKernel(112, 278),
          oneTier: box(600, 173, 'Single Compute Tier', { icon: 'broker', tone: 'red', sub: 'all-VMs OR serverless-only', tags: [tag('mismatched!', 'red')] }),
          errPanel: panel(400, 424, 'Why one runtime fails across diverse workloads', [
            '! all-VM approach burns idle VM cost & OS patch toil on HTTP APIs',
            '! serverless-only approach hits HTTP timeouts & kernel limits',
          ], { w: 560 }),
        },
        {
          l1: link('wHttp', 'oneTier', { tone: 'red', label: 'idle $', toShift: -18, mid: 0.78, labelAt: 0.25 }),
          l2: link('wGpu', 'oneTier', { style: 'fail', label: 'timeout', toShift: -6, mid: 0.62, labelAt: 0.25 }),
          l3: link('wMesh', 'oneTier', { tone: 'red', label: 'ops toil', toShift: 6, mid: 0.62, labelAt: 0.25 }),
          l4: link('wKernel', 'oneTier', { style: 'fail', label: 'kernel fail', toShift: 18, mid: 0.78, labelAt: 0.25 }),
        },
        [
          { path: ['l1'], kind: 'denied', rate: 0.8 },
          { path: ['l2'], kind: 'fail', rate: 0.8 },
          { path: ['l3'], kind: 'denied', rate: 0.8 },
          { path: ['l4'], kind: 'fail', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Cloud Run',
      chapter: 'solution',
      title: 'Route stateless HTTP storefronts and APIs to Cloud Run Services',
      body: [
        'Deploy Storefront and standalone REST or webhook APIs onto <span class="term">Cloud Run Services</span>.',
        'Containers scale rapidly on incoming requests, bill per active request-second (or warm <code>min-instances</code>), and eliminate OS patching and cluster upgrades.',
      ],
      callout: { kind: 'insight', text: 'Default to Cloud Run for stateless HTTP services unless multi-service Kubernetes APIs or custom host needs prove otherwise.' },
      changes: [
        '+ EU Shoppers, Cloud Run Services & sweet-spot panel added',
        '− ML / GPU Pipeline, 15-Service Mesh, License Daemon, Single Compute Tier & Why one runtime fails panel removed',
        '~ Ops overhead high toil → minimal · Idle cost wasted VM $ → $0 (scale-to-0) · Host control mismatched → container HTTP · Best-fit runtime over-engineered → Cloud Run',
      ],
      metrics: { ops: { v: 'minimal', tone: 'good' }, idle: { v: '$0 (scale-to-0)', tone: 'good' }, flex: 'container HTTP', fit: { v: 'Cloud Run', tone: 'good' } },
      scene: scene(
        {
          shoppers: box(86, 170, 'EU Shoppers', { icon: 'users', tone: 'slate', sub: 'HTTPS bursts' }),
          wHttp: wHttp(326, 170, { sub: 'stateless OCI image' }),
          runSvc: box(616, 170, 'Cloud Run Services', { icon: 'service', tone: 'blue', sub: 'run.googleapis.com', tags: [tag('0 ops · scale 0', 'green')] }),
          runPanel: panel(400, 396, 'Cloud Run Services sweet spot', [
            '+ stateless HTTP/gRPC endpoints & webhooks',
            '+ scales 0 -> 1000+ instances with zero VM or K8s ops',
          ], { w: 530 }),
        },
        {
          u1: link('shoppers', 'wHttp', { label: 'HTTPS' }),
          u2: link('wHttp', 'runSvc', { tone: 'green', label: 'auto-scale' }),
        },
        [{ path: ['u1', 'u2'], kind: 'http', bounce: true, back: 'ack', rate: 1.0 }],
      ),
    },
    {
      short: 'Batch gap',
      chapter: 'problem',
      title: 'Long multi-node GPU pipelines outgrow HTTP containers',
      body: [
        'Now test Nimbus Shop’s 36-hour product-image embedding and demand-forecast pipeline on an HTTP service.',
        'Multi-day multi-node GPU jobs need direct VPC node networking, raw binaries or MPI clusters, and long uninterrupted runtimes that exceed HTTP service timeouts.',
      ],
      callout: { kind: 'warn', text: 'Do not force multi-day HPC or multi-node GPU jobs into synchronous HTTP endpoints.' },
      changes: [
        '+ ML / GPU Pipeline & heavy batch failure panel added',
        '− EU Shoppers, Storefront HTTP & sweet-spot panel removed',
        '~ Host control container HTTP → HTTP cap hit · Best-fit runtime Cloud Run → blocked',
      ],
      metrics: { ops: 'minimal', idle: '$0 (scale-to-0)', flex: { v: 'HTTP cap hit', tone: 'bad' }, fit: { v: 'blocked', tone: 'bad' } },
      scene: scene(
        {
          wGpu: wGpu(132, 170),
          runSvc: box(616, 170, 'Cloud Run Services', { icon: 'service', tone: 'red', state: 'down', sub: '3600 s max HTTP cap' }),
          gapPanel: panel(400, 396, 'Why heavy batch breaks HTTP services', [
            '! multi-day MPI & GPU jobs exceed HTTP request timeouts',
            '! needs direct multi-node VPC VMs & Spot GPU fleets',
          ], { w: 535 }),
        },
        {
          failB: link('wGpu', 'runSvc', { style: 'fail', label: 'timeout / no MPI' }),
        },
        [{ path: ['failB'], kind: 'fail', rate: 0.9 }],
      ),
    },
    {
      short: 'Jobs/Batch',
      chapter: 'solution',
      title: 'Split finite tasks between Cloud Run Jobs and Cloud Batch',
      body: [
        'Run short single-container tasks like nightly invoice PDFs on Cloud Run Jobs, which execute to completion and exit cleanly.',
        'For multi-day GPUs, raw executables, or multi-node VPC clusters, use <span class="term">Cloud Batch</span> (<code>batch.googleapis.com</code>) to queue work onto managed ephemeral Compute Engine and Spot VMs.',
      ],
      callout: { kind: 'tip', text: 'Cloud Batch charges zero scheduler fee; you pay only for the underlying Compute Engine VMs, GPUs, and disks while jobs run.' },
      changes: [
        '+ Invoice PDF Task, Cloud Run Jobs, Cloud Batch & comparison panel added',
        '− Cloud Run Services & heavy batch failure panel removed',
        '~ Ops overhead minimal → low (managed) · Idle cost $0 (scale-to-0) → pay per task · Host control HTTP cap hit → batch VM / GPU · Best-fit runtime blocked → Run Jobs / Batch',
      ],
      metrics: { ops: { v: 'low (managed)', tone: 'good' }, idle: { v: 'pay per task', tone: 'good' }, flex: 'batch VM / GPU', fit: { v: 'Run Jobs / Batch', tone: 'good' } },
      scene: scene(
        {
          wPdf: box(132, 114, 'Invoice PDF Task', { icon: 'file', tone: 'slate', sub: '45-min container' }),
          runJob: box(612, 114, 'Cloud Run Jobs', { icon: 'truck', tone: 'teal', sub: 'run.googleapis.com', tags: [tag('fast exit · $0 idle', 'green')] }),
          wGpu: wGpu(132, 248),
          batchSvc: box(612, 248, 'Cloud Batch', { icon: 'zap', tone: 'blue', sub: 'batch.googleapis.com', tags: [tag('Spot GPUs · VPC VMs', 'green')] }),
          batchPanel: panel(400, 405, 'Cloud Run Jobs vs Cloud Batch', [
            '+ Cloud Run Jobs : quick OCI tasks, zero VM setup',
            '+ Cloud Batch    : multi-day, MPI, raw binaries & Spot GPUs',
          ], { w: 550 }),
        },
        {
          j1: link('wPdf', 'runJob', { tone: 'teal', label: 'container task' }),
          b1: link('wGpu', 'batchSvc', { tone: 'blue', label: 'managed VMs' }),
        },
        [
          { path: ['j1'], kind: 'event', rate: 0.8 },
          { path: ['b1'], kind: 'event', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'GKE Auto',
      chapter: 'solution',
      title: 'Choose GKE Autopilot for multi-service meshes and portability',
      body: [
        'Nimbus Shop’s 15-microservice Checkout platform relies on Helm charts, sidecar proxies, and custom Kubernetes traffic policies.',
        '<span class="term">Kubernetes portability</span> and shared cluster tooling make GKE Autopilot the ideal fit, giving full Kubernetes APIs while Google patches and scales nodes.',
      ],
      callout: { kind: 'insight', text: 'GKE Autopilot lets teams standardize on Kubernetes manifests without paying a dedicated team to patch worker VMs.' },
      changes: [
        '+ 15-Service Mesh, GKE Autopilot & Autopilot fit panel added',
        '− Invoice PDF Task, Cloud Run Jobs, ML / GPU Pipeline, Cloud Batch & comparison panel removed',
        '~ Ops overhead low (managed) → low-medium · Idle cost pay per task → per pod · Host control batch VM / GPU → K8s pods · Best-fit runtime Run Jobs / Batch → GKE Autopilot',
      ],
      metrics: { ops: 'low-medium', idle: { v: 'per pod', tone: 'good' }, flex: 'K8s pods', fit: { v: 'GKE Autopilot', tone: 'good' } },
      scene: scene(
        {
          wMesh: wMesh(132, 170),
          gkeAuto: box(612, 170, 'GKE Autopilot', { icon: 'controller', tone: 'blue', sub: 'container.googleapis.com', tags: [tag('K8s · per pod bill', 'green')] }),
          gkePanel: panel(400, 396, 'When GKE Autopilot beats Cloud Run', [
            '+ sidecar meshes, DaemonSets, StatefulSets & custom CRDs',
            '+ multi-cloud Kubernetes portability with Google-managed nodes',
          ], { w: 560 }),
        },
        {
          k1: link('wMesh', 'gkeAuto', { tone: 'blue', label: 'Helm / K8s API' }),
        },
        [{ path: ['k1'], kind: 'meta', bounce: true, back: 'ack', rate: 0.9 }],
      ),
    },
    {
      short: 'GKE Std',
      chapter: 'tradeoff',
      title: 'Drop to GKE Standard only for specialized GPUs or node tuning',
      body: [
        'GKE Autopilot restricts privileged host kernel tweaks so Google can guarantee node security and automatic upgrades.',
        'When specialized inference pools demand pinned GPU topologies, custom kernel flags, or local NVMe RAIDs, step down to GKE Standard and accept node-pool ownership.',
      ],
      callout: { kind: 'warn', text: 'Only pay the operational tax of GKE Standard node pools when workloads actually hit Autopilot node restrictions.' },
      changes: [
        '+ Pinned GPU Pool, GKE Standard & Standard trade-off panel added',
        '− GKE Autopilot fit panel removed',
        '~ Ops overhead low-medium → medium (nodes) · Idle cost per pod → per node VM · Host control K8s pods → K8s + node OS · Best-fit runtime GKE Autopilot → GKE Standard',
      ],
      metrics: { ops: { v: 'medium (nodes)', tone: 'warn' }, idle: 'per node VM', flex: 'K8s + node OS', fit: 'GKE Standard' },
      scene: scene(
        {
          wMesh: wMesh(132, 114),
          gkeAuto: box(612, 114, 'GKE Autopilot', { icon: 'controller', tone: 'blue', sub: 'default K8s pick', tags: [tag('managed nodes', 'green')] }),
          wSpecial: box(132, 248, 'Pinned GPU Pool', { icon: 'zap', tone: 'orange', sub: 'NVMe + kernel flags' }),
          gkeStd: box(612, 248, 'GKE Standard', { icon: 'broker', tone: 'orange', sub: 'self-managed node pools', tags: [tag('node ops trade-off', 'amber')] }),
          stdPanel: panel(400, 405, 'GKE Autopilot vs GKE Standard trade-off', [
            '+ Autopilot : best default for 90% of Kubernetes fleets',
            '! Standard  : use only for specialized GPUs or node OS access',
          ], { w: 560 }),
        },
        {
          k1: link('wMesh', 'gkeAuto', { tone: 'blue', label: 'managed K8s' }),
          k2: link('wSpecial', 'gkeStd', { tone: 'amber', label: 'node control' }),
        },
        [
          { path: ['k1'], kind: 'meta', rate: 0.8 },
          { path: ['k2'], kind: 'meta', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'VM MIGs',
      chapter: 'solution',
      title: 'Keep legacy daemons and custom kernels on Compute Engine MIGs',
      body: [
        'The hardware-bound license daemon loads a custom Linux kernel module and stateful local service that cannot run unprivileged inside containers.',
        'Package the OS image into an Instance Template inside a Compute Engine Regional MIG with multi-zone autohealing.',
      ],
      callout: { kind: 'tip', text: 'Before keeping software on VMs permanently, evaluate containerizing the app over time to cut OS patching effort.' },
      changes: [
        '+ License Daemon, Compute Engine MIG & Regional MIG panel added',
        '− 15-Service Mesh, GKE Autopilot, Pinned GPU Pool, GKE Standard & Standard trade-off panel removed',
        '~ Ops overhead medium (nodes) → high (OS + patch) · Idle cost per node VM → per VM (24/7) · Host control K8s + node OS → full OS kernel · Best-fit runtime GKE Standard → Compute Engine MIG',
      ],
      metrics: { ops: { v: 'high (OS + patch)', tone: 'warn' }, idle: 'per VM (24/7)', flex: { v: 'full OS kernel', tone: 'good' }, fit: 'Compute Engine MIG' },
      scene: scene(
        {
          wKernel: wKernel(132, 170),
          ceMig: box(612, 170, 'Compute Engine MIG', { icon: 'broker', tone: 'orange', sub: 'compute.googleapis.com', tags: [tag('full OS · autoheal', 'amber')] }),
          vmPanel: panel(400, 396, 'When Compute Engine Regional MIGs win', [
            '+ custom Linux kernels, BYOL licenses & legacy OS daemons',
            '! highest ops burden: team owns OS patching & VM images',
          ], { w: 545 }),
        },
        {
          m1: link('wKernel', 'ceMig', { tone: 'orange', label: 'Instance Template' }),
        },
        [{ path: ['m1'], kind: 'meta', bounce: true, back: 'ack', rate: 0.8 }],
      ),
    },
    {
      short: 'Decision',
      chapter: 'insight',
      title: 'Pick the highest compute abstraction your workload allows',
      body: [
        'Each step down the <span class="term">compute abstraction</span> ladder trades lower idle cost and zero ops overhead for deeper host and cluster control.',
        'Containerizing legacy VMs onto Cloud Run or GKE Autopilot cuts OS toil and idle bills, though moving local state takes effort. Use Cloud Batch for GPU queues and MIGs for custom kernels.',
      ],
      callout: { kind: 'insight', text: 'Migrating legacy apps gradually from VMs toward containers lowers idle costs and frees teams from OS patching.' },
      changes: [
        '+ Storefront HTTP, Cloud Run Services, ML / GPU Pipeline, Run Jobs / Batch, 15-Service Mesh, GKE Autopilot & Abstraction panel added',
        '− When Compute Engine Regional MIGs win panel removed',
        '~ Ops overhead high (OS + patch) → right-sized · Idle cost per VM (24/7) → matched · Host control full OS kernel → 4-tier ladder · Best-fit runtime Compute Engine MIG → workload-driven',
      ],
      metrics: { ops: { v: 'right-sized', tone: 'good' }, idle: { v: 'matched', tone: 'good' }, flex: '4-tier ladder', fit: { v: 'workload-driven', tone: 'good' } },
      scene: scene(
        {
          wHttp: wHttp(136, 66, { sub: 'stateless web/API' }),
          runSvc: box(614, 66, 'Cloud Run Services', { icon: 'service', tone: 'blue', sub: '0 ops · scale-to-0' }),
          wGpu: wGpu(136, 146, { sub: 'finite tasks & MPI' }),
          batchSvc: box(614, 146, 'Run Jobs / Batch', { icon: 'zap', tone: 'teal', sub: 'exit or Spot GPUs' }),
          wMesh: wMesh(136, 226, { sub: 'Helm + sidecar mesh' }),
          gkeAuto: box(614, 226, 'GKE Autopilot', { icon: 'controller', tone: 'blue', sub: 'K8s · per pod bill' }),
          wKernel: wKernel(136, 306, { sub: 'custom OS kernel' }),
          ceMig: box(614, 306, 'Compute Engine MIG', { icon: 'broker', tone: 'orange', sub: 'full VM · Regional HA' }),
          mapPanel: panel(400, 424, 'Abstraction vs control & migration trade-offs', [
            '+ Serverless first : Cloud Run / Batch minimize ops & idle $',
            '> Containerize     : move VMs -> Run or GKE to drop OS toil',
          ], { w: 560 }),
        },
        {
          r1: link('wHttp', 'runSvc', { tone: 'green', label: 'stateless HTTP' }),
          r2: link('wGpu', 'batchSvc', { tone: 'teal', label: 'Jobs / Batch' }),
          r3: link('wMesh', 'gkeAuto', { tone: 'blue', label: 'Kubernetes' }),
          r4: link('wKernel', 'ceMig', { tone: 'orange', label: 'full OS VM' }),
        },
        [
          { path: ['r1'], kind: 'http', bounce: true, back: 'ack', rate: 0.9 },
          { path: ['r2'], kind: 'event', rate: 0.7 },
          { path: ['r3'], kind: 'meta', rate: 0.7 },
          { path: ['r4'], kind: 'ack', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap',
      body: [
        `<ul class="takeaways">
          <li>Pick the highest <b>compute abstraction</b> that meets workload constraints to cut OS toil and idle spend.</li>
          <li>Use <b>Cloud Run Services</b> for stateless HTTP APIs and <b>Cloud Run Jobs</b> for finite containers.</li>
          <li>Choose <b>Cloud Batch</b> (<code>batch.googleapis.com</code>) for multi-day pipelines, MPI clusters, and Spot GPUs.</li>
          <li>Use <b>GKE Autopilot</b> for Kubernetes fleets, dropping to <b>GKE Standard</b> only for custom node hardware.</li>
          <li>Keep <b>Compute Engine Regional MIGs</b> for custom Linux kernels, OS licensing, and legacy stateful daemons.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Cloud Storage: Buckets, Classes & Lifecycle</b>. Durable object storage, cost tiers, and automated lifecycles.' },
      metrics: { ops: { v: 'right-sized', tone: 'good' }, idle: { v: 'matched', tone: 'good' }, flex: '4-tier ladder', fit: { v: 'workload-driven', tone: 'good' } },
      scene: scene(
        {
          wHttp: wHttp(136, 66, { sub: 'stateless web/API' }),
          runSvc: box(614, 66, 'Cloud Run Services', { icon: 'service', tone: 'blue', sub: '0 ops · scale-to-0' }),
          wGpu: wGpu(136, 146, { sub: 'finite tasks & MPI' }),
          batchSvc: box(614, 146, 'Run Jobs / Batch', { icon: 'zap', tone: 'teal', sub: 'exit or Spot GPUs' }),
          wMesh: wMesh(136, 226, { sub: 'Helm + sidecar mesh' }),
          gkeAuto: box(614, 226, 'GKE Autopilot', { icon: 'controller', tone: 'blue', sub: 'K8s · per pod bill' }),
          wKernel: wKernel(136, 306, { sub: 'custom OS kernel' }),
          ceMig: box(614, 306, 'Compute Engine MIG', { icon: 'broker', tone: 'orange', sub: 'full VM · Regional HA' }),
          mapPanel: panel(400, 424, 'Abstraction vs control & migration trade-offs', [
            '+ Serverless first : Cloud Run / Batch minimize ops & idle $',
            '> Containerize     : move VMs -> Run or GKE to drop OS toil',
          ], { w: 560 }),
        },
        {
          r1: link('wHttp', 'runSvc', { tone: 'green', label: 'stateless HTTP' }),
          r2: link('wGpu', 'batchSvc', { tone: 'teal', label: 'Jobs / Batch' }),
          r3: link('wMesh', 'gkeAuto', { tone: 'blue', label: 'Kubernetes' }),
          r4: link('wKernel', 'ceMig', { tone: 'orange', label: 'full OS VM' }),
        },
        [
          { path: ['r1'], kind: 'http', bounce: true, back: 'ack', rate: 0.9 },
          { path: ['r2'], kind: 'event', rate: 0.7 },
          { path: ['r3'], kind: 'meta', rate: 0.7 },
          { path: ['r4'], kind: 'ack', rate: 0.6 },
        ],
      ),
    },
  ],
};
