import { box, panel, link, tag, scene } from '../../../engine/kit.js';

// The cast: Nimbus Shop workloads on the left, GCP compute runtimes on the right.
const wHttp = (x, y, o = {}) => box(x, y, 'Storefront HTTP', { icon: 'cart', tone: 'orange', sub: 'bursty web traffic', ...o });
const wGpu = (x, y, o = {}) => box(x, y, 'ML / GPU Pipeline', { icon: 'chart', tone: 'teal', sub: '36 h on GPU VMs', ...o });
const wMesh = (x, y, o = {}) => box(x, y, '15-Service Mesh', { icon: 'layers', tone: 'blue', sub: 'needs Kubernetes API', ...o });
const wKernel = (x, y, o = {}) => box(x, y, 'License Daemon', { icon: 'gear', tone: 'slate', sub: 'loads a kernel module', ...o });

// Steps 9 and 10 show the same picture: every workload on the runtime it ended up on.
const ladderScene = () => scene(
  {
    wHttp: wHttp(136, 66, { sub: 'stateless HTTP' }),
    runSvc: box(614, 66, 'Cloud Run Service', { icon: 'service', tone: 'blue', sub: 'no OS · scale-to-0' }),
    wGpu: wGpu(136, 146, { sub: '36 h · GPUs · MPI' }),
    batchSvc: box(614, 146, 'Jobs / Batch', { icon: 'zap', tone: 'teal', sub: 'runs and exits' }),
    wMesh: wMesh(136, 226, { sub: 'Helm + K8s API' }),
    gkeAuto: box(614, 226, 'GKE Autopilot', { icon: 'controller', tone: 'blue', sub: 'K8s API · per pod' }),
    wKernel: wKernel(136, 306, { sub: 'kernel module' }),
    ceMig: box(614, 306, 'Compute Engine MIG', { icon: 'broker', tone: 'orange', sub: 'whole VM · 2 zones' }),
    mapPanel: panel(400, 424, 'Start at the top, step down only when forced', [
      '+ top    : Cloud Run: least to operate, $0 when idle',
      '> bottom : Compute Engine: whole VM, most to operate',
    ], { w: 560 }),
  },
  {
    r1: link('wHttp', 'runSvc', { tone: 'green', label: 'HTTP requests' }),
    r2: link('wGpu', 'batchSvc', { tone: 'teal', label: 'MPI cluster' }),
    r3: link('wMesh', 'gkeAuto', { tone: 'blue', label: 'Kubernetes API' }),
    r4: link('wKernel', 'ceMig', { tone: 'orange', label: 'needs the kernel' }),
  },
  [
    { path: ['r1'], kind: 'http', bounce: true, back: 'ack', rate: 0.9 },
    { path: ['r2'], kind: 'event', rate: 0.7 },
    { path: ['r3'], kind: 'meta', rate: 0.7 },
    { path: ['r4'], kind: 'meta', rate: 0.6 },
  ],
);

export default {
  id: 'choosing-compute',
  title: 'Choosing Compute on GCP',
  summary: 'Match Cloud Run, Batch, GKE and Compute Engine to what each workload needs, with the least to operate.',
  minutes: 10,
  level: 'intermediate',
  metrics: [
    { key: 'ops', label: 'Ops overhead' },
    { key: 'idle', label: 'Idle cost' },
    { key: 'flex', label: 'Host control' },
    { key: 'fit', label: 'Best-fit runtime' },
  ],
  legend: [
    ['http', 'HTTP request'],
    ['event', 'task that runs and exits'],
    ['ack', 'response'],
    ['meta', 'deploy / manage'],
    ['txn', 'runs, but costly'],
    ['fail', 'cannot run'],
  ],
  goals: [
    { text: 'Why one compute service for every workload wastes money or cannot run it', step: 2 },
    { text: 'When a stateless HTTP service belongs on Cloud Run', step: 3 },
    { text: 'How Cloud Run Jobs and Batch differ for work that runs and exits', step: 5 },
    { text: 'When a Kubernetes workload fits GKE Autopilot, and when it needs Standard', step: 7 },
    { text: 'When a workload has to stay on Compute Engine VMs in a MIG', step: 8 },
  ],
  quiz: [
    {
      q: 'Nimbus Shop considers running all four workloads on Compute Engine VMs, to have one runtime. What goes wrong?',
      options: [
        'The GPU pipeline and the license daemon cannot run on plain VMs at all',
        'All four run, but Storefront pays for idle VMs and the team patches every OS',
        'VMs cannot sit behind a load balancer, so Storefront loses its HTTPS endpoint',
      ],
      answer: 1,
      why: 'A VM can run anything, so nothing fails. The price is idle machines at night and an OS to patch for every workload. The pipeline and the daemon are what the other single choice, Cloud Run, cannot run.',
    },
    {
      q: 'Nimbus Shop builds a public webhook endpoint with sudden midday bursts and no traffic overnight. Which runtime fits best?',
      options: [
        'A Cloud Run service, which adds instances in a burst and drops to zero at night',
        'A GKE Autopilot Deployment, since pods are billed only while requests arrive',
        'A regional MIG of two VMs, since autohealing removes the VMs when traffic stops',
      ],
      answer: 0,
      why: 'A stateless HTTP endpoint that is idle at night is the Cloud Run case: no instances, no bill. Autopilot bills the CPU and memory a running pod requests, with or without traffic. Autohealing replaces broken VMs; it never removes idle ones.',
    },
    {
      q: 'A research team must run a 36-hour job on four GPU VMs whose processes talk to each other over MPI. Which service fits?',
      options: [
        'A Cloud Run service with its request timeout raised to the 3600 s maximum',
        'A Cloud Run job with a GPU per task and <code>--task-timeout</code> raised to 36 h',
        'Batch, which creates the GPU VMs, runs the job on them and deletes them after',
      ],
      answer: 2,
      why: '36 hours is 36 times the longest request. A Cloud Run job fits no better: a GPU task may run 12 hours at most (in preview, 2026), and its tasks are independent, so they cannot form an MPI cluster. Batch runs the job on Compute Engine VMs you describe.',
    },
    {
      q: 'Which requirement moves a Kubernetes workload from GKE Autopilot to GKE Standard?',
      options: [
        'A pod that must run privileged, on the host network of its node',
        'A pod that requests an NVIDIA GPU to serve a machine-learning model',
        'A Helm chart that installs sidecar proxies and custom resources',
      ],
      answer: 0,
      why: 'Autopilot blocks SSH, and by default it blocks privileged containers and host networking, because Google manages the nodes. GPU pods, Helm charts, sidecars and custom resources all run on Autopilot.',
    },
    {
      q: 'What makes it impossible to move the vendor’s license daemon from Compute Engine to Cloud Run?',
      options: [
        'Cloud Run cannot reach private VPC subnets, where the daemon’s clients live',
        'Cloud Run has no privileged mode, so a container cannot load a kernel module',
        'Cloud Run removes idle instances, and a daemon must never be restarted',
      ],
      answer: 1,
      why: 'Loading a kernel module needs root powers over the host kernel, and Cloud Run has no privileged mode. Cloud Run can reach a VPC, and <code>min-instances</code> keeps an instance warm, so neither of those is the obstacle.',
    },
  ],
  steps: [
    {
      short: 'Four apps',
      chapter: 'setup',
      title: 'Nimbus Shop has four workloads with four different needs',
      body: [
        'Storefront answers bursty HTTP traffic. A product-image ML pipeline computes for 36 hours on several GPU machines. The Checkout platform is 15 services written for the Kubernetes API. A vendor’s license daemon needs its own <span class="term">kernel module</span>: code loaded into the Linux kernel itself.',
        'This module showed three places to run code: Compute Engine VMs, Cloud Run and GKE. Four questions decide which one each workload gets.',
      ],
      callout: { kind: 'tip', text: 'Choose from what the workload needs: its traffic, how long it runs, the API it is written for, and what it needs from the host. Not from habit.' },
      metrics: { ops: null, idle: null, flex: null, fit: 'not chosen' },
      scene: scene(
        {
          wHttp: wHttp(104, 152),
          wGpu: wGpu(302, 152),
          wMesh: wMesh(500, 152),
          wKernel: wKernel(694, 152),
          axes: panel(400, 355, 'Four questions for every workload', [
            '+ 1. Traffic : HTTP requests, or work that runs and exits?',
            '+ 2. Idle    : quiet at night, or busy around the clock?',
            '+ 3. API     : one container, or Kubernetes objects?',
            '+ 4. Host    : any Linux will do, or its own kernel?',
          ], { w: 545 }),
        },
        {},
        [],
      ),
    },
    {
      short: 'One-size',
      chapter: 'problem',
      title: 'One runtime for everything wastes money or cannot run the workload',
      body: [
        'Suppose one runtime serves all four. On VMs everything runs, but Storefront pays for idle machines every night and the team patches every operating system.',
        'On Cloud Run alone, the 36-hour pipeline outlives any request and the license daemon cannot load its kernel module. Each single choice is wrong for a different workload.',
      ],
      callout: { kind: 'warn', text: 'Two habits to avoid: VMs for everything, and Kubernetes before any workload needs its API.' },
      changes: [
        '+ One Runtime for All, one link per workload',
        '− Four questions panel',
        '~ Ops overhead → high · Idle cost → paid all night · Host control → all or nothing · Runtime → no single one',
      ],
      metrics: { ops: { v: 'high', tone: 'bad' }, idle: { v: 'paid all night', tone: 'bad' }, flex: 'all or nothing', fit: { v: 'no single one', tone: 'bad' } },
      scene: scene(
        {
          wHttp: wHttp(112, 68),
          wGpu: wGpu(112, 138),
          wMesh: wMesh(112, 208),
          wKernel: wKernel(112, 278),
          oneTier: box(620, 173, 'One Runtime for All', { icon: 'broker', tone: 'red', sub: 'only VMs, or only Cloud Run', tags: [tag('no single fit', 'red')] }),
          errPanel: panel(400, 424, 'Each single choice is wrong for a different workload', [
            '> only VMs       : all four run; idle VMs and OS patching',
            '! only Cloud Run : pipeline times out; no kernel module',
          ], { w: 560 }),
        },
        {
          l1: link('wHttp', 'oneTier', { tone: 'amber', label: 'on VMs: idle cost', toShift: -18, mid: 0.84, labelAt: 0.3 }),
          l2: link('wGpu', 'oneTier', { style: 'fail', label: 'on Cloud Run: timeout', toShift: -6, mid: 0.72, labelAt: 0.3 }),
          l3: link('wMesh', 'oneTier', { tone: 'amber', label: 'on VMs: ops toil', toShift: 6, mid: 0.72, labelAt: 0.3 }),
          l4: link('wKernel', 'oneTier', { style: 'fail', label: 'on Cloud Run: no module', toShift: 18, mid: 0.84, labelAt: 0.3 }),
        },
        [
          { path: ['l1'], kind: 'txn', rate: 0.8 },
          { path: ['l2'], kind: 'fail', rate: 0.8 },
          { path: ['l3'], kind: 'txn', rate: 0.8 },
          { path: ['l4'], kind: 'fail', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Cloud Run',
      chapter: 'solution',
      title: 'Stateless HTTP goes to a Cloud Run service',
      body: [
        'Storefront is stateless and speaks HTTP, so it goes on a <span class="term">Cloud Run service</span>: the Cloud Run resource that answers requests at an HTTPS endpoint.',
        'Instances follow the traffic, down to zero at night. With request-based billing, idle time costs nothing. Nobody patches an OS or upgrades a cluster.',
      ],
      callout: { kind: 'insight', text: 'Start here for every stateless HTTP service, API or webhook. Leave only when a requirement forces you.' },
      changes: [
        '+ EU Shoppers, Cloud Run Service & where-it-fits panel',
        '− ML / GPU Pipeline, 15-Service Mesh, License Daemon, One Runtime for All & single-choice panel',
        '~ Ops overhead → minimal · Idle cost → $0 (scale-to-0) · Host control → container only · Runtime → Cloud Run',
      ],
      metrics: { ops: { v: 'minimal', tone: 'good' }, idle: { v: '$0 (scale-to-0)', tone: 'good' }, flex: 'container only', fit: { v: 'Cloud Run', tone: 'good' } },
      scene: scene(
        {
          shoppers: box(86, 170, 'EU Shoppers', { icon: 'users', tone: 'slate', sub: 'HTTPS bursts' }),
          wHttp: wHttp(326, 170, { sub: 'stateless container' }),
          runSvc: box(616, 170, 'Cloud Run Service', { icon: 'service', tone: 'blue', sub: 'run.googleapis.com', tags: [tag('no OS · scales to 0', 'green')] }),
          runPanel: panel(400, 396, 'Cloud Run service: where it fits', [
            '+ stateless HTTP services, APIs and webhooks',
            '+ 0 → 100 instances by default (max-instances)',
          ], { w: 530 }),
        },
        {
          u1: link('shoppers', 'wHttp', { label: 'HTTPS' }),
          u2: link('wHttp', 'runSvc', { tone: 'green', label: 'runs on' }),
        },
        [{ path: ['u1', 'u2'], kind: 'http', bounce: true, back: 'ack', rate: 1.0 }],
      ),
    },
    {
      short: 'Batch gap',
      chapter: 'problem',
      title: 'A 36-hour GPU pipeline does not fit behind an HTTP request',
      body: [
        'Try the product-image pipeline on the same service. One run takes 36 hours: 129,600 seconds. A request may last 3,600 seconds, then Cloud Run returns HTTP <code>504</code>.',
        'It also spans several GPU machines that exchange data through <span class="term">MPI</span> (Message Passing Interface), a standard for one computation on many machines. A request-driven service cannot form such a cluster.',
      ],
      callout: { kind: 'warn', text: 'Never hide hours of work behind one HTTP request: the caller must wait on it.' },
      changes: [
        '+ ML / GPU Pipeline & “does not fit” panel',
        '− EU Shoppers, Storefront HTTP & where-it-fits panel',
        '~ Cloud Run Service answers 504 after 1 h',
        '~ Runtime Cloud Run → none yet',
      ],
      metrics: { ops: 'minimal', idle: '$0 (scale-to-0)', flex: 'container only', fit: { v: 'none yet', tone: 'bad' } },
      scene: scene(
        {
          wGpu: wGpu(132, 170),
          runSvc: box(616, 170, 'Cloud Run Service', { icon: 'service', tone: 'blue', sub: 'request ≤ 3600 s', tags: [tag('504 after 1 h', 'red')] }),
          gapPanel: panel(400, 396, 'Why the pipeline does not fit', [
            '! 36 h = 129,600 s; one request lasts ≤ 3,600 s',
            '! several GPU VMs must form one MPI cluster',
          ], { w: 535 }),
        },
        {
          failB: link('wGpu', 'runSvc', { style: 'fail', label: 'timeout · no MPI' }),
        },
        [{ path: ['failB'], kind: 'fail', rate: 0.9 }],
      ),
    },
    {
      short: 'Jobs/Batch',
      chapter: 'solution',
      title: 'Work that runs and exits goes to Cloud Run Jobs or Batch',
      body: [
        'The 45-minute invoice export already runs as a Cloud Run Job with <code>--task-timeout=60m</code>. The pipeline cannot follow. A job’s tasks are independent, each gets one GPU, and a GPU task may run 12 hours at most (in preview, 2026).',
        '<span class="term">Batch</span> (<code>batch.googleapis.com</code>, often written Cloud Batch) runs a job on Compute Engine VMs that it creates for the job and deletes afterwards. You choose machine types, GPUs and Spot VMs.',
      ],
      callout: { kind: 'tip', text: 'Batch adds no fee; you pay for its VMs. Spot VMs suit only jobs that can restart.' },
      changes: [
        '+ Invoice Export, Cloud Run Job, Batch & comparison panel',
        '− Cloud Run Service & “pipeline does not fit” panel',
        '~ Ops overhead → low · Idle cost → $0 between runs · Host control → VM type + GPU · Runtime → Jobs / Batch',
      ],
      metrics: { ops: { v: 'low', tone: 'good' }, idle: { v: '$0 between runs', tone: 'good' }, flex: 'VM type + GPU', fit: { v: 'Jobs / Batch', tone: 'good' } },
      scene: scene(
        {
          wPdf: box(132, 114, 'Invoice Export', { icon: 'file', tone: 'slate', sub: '45-min container' }),
          runJob: box(612, 114, 'Cloud Run Job', { icon: 'truck', tone: 'teal', sub: 'run.googleapis.com', tags: [tag('exits · $0 idle', 'green')] }),
          wGpu: wGpu(132, 248),
          batchSvc: box(612, 248, 'Batch', { icon: 'zap', tone: 'blue', sub: 'batch.googleapis.com', tags: [tag('GPU VMs · MPI', 'green')] }),
          batchPanel: panel(400, 405, 'Cloud Run Jobs vs Batch', [
            '+ Cloud Run Jobs : a container that exits; no VMs to manage',
            '+ Batch          : VMs per job: MPI, your GPUs, Spot, scripts',
          ], { w: 550 }),
        },
        {
          j1: link('wPdf', 'runJob', { tone: 'teal', label: 'container task' }),
          b1: link('wGpu', 'batchSvc', { tone: 'blue', label: 'job on its own VMs' }),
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
      title: 'An app written for the Kubernetes API goes to GKE Autopilot',
      body: [
        'Checkout’s 15 services are Kubernetes objects. They ship as <span class="term">Helm</span> charts: packaged Kubernetes manifests. Each has a <span class="term">sidecar</span>, a helper container beside it. Here the sidecars are proxies that form a service mesh.',
        'The manifests need a cluster. <span class="term">Kubernetes portability</span> means the same manifests run on any conformant cluster. GKE Autopilot serves the Kubernetes API while Google runs the nodes.',
      ],
      callout: { kind: 'insight', text: 'Sidecars alone do not force Kubernetes: Cloud Run runs sidecar containers too. Helm charts and custom resources do.' },
      changes: [
        '+ 15-Service Mesh, GKE Autopilot & Autopilot panel',
        '− Invoice Export, Cloud Run Job, Pipeline, Batch & comparison panel',
        '~ Ops overhead → low-medium · Idle cost → per pod · Host control → pods only · Runtime → GKE Autopilot',
      ],
      metrics: { ops: 'low-medium', idle: 'per pod', flex: 'pods only', fit: { v: 'GKE Autopilot', tone: 'good' } },
      scene: scene(
        {
          wMesh: wMesh(132, 170, { sub: 'Helm + K8s API' }),
          gkeAuto: box(612, 170, 'GKE Autopilot', { icon: 'controller', tone: 'blue', sub: 'container.googleapis.com', tags: [tag('K8s API · per pod bill', 'green')] }),
          gkePanel: panel(400, 396, 'When GKE Autopilot beats Cloud Run', [
            '+ the app is Kubernetes objects: Helm charts, custom resources',
            '+ same manifests on any Kubernetes; Google runs the nodes',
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
      title: 'Drop to GKE Standard only when a pod needs the node itself',
      body: [
        'Autopilot keeps the nodes to itself. It blocks SSH to nodes, and by default it blocks privileged containers (root powers over the node) and host networking. That lets Google patch and replace nodes for you.',
        'Nimbus Shop’s network probe must run privileged on the host network. It goes to GKE Standard, where you size node pools and pay per node VM. GPUs are no reason to leave: Autopilot runs GPU pods too.',
      ],
      callout: { kind: 'warn', text: 'Standard still upgrades and repairs nodes by default. You own sizing and idle capacity.' },
      changes: [
        '+ Network Probe, GKE Standard & trade-off panel',
        '− Autopilot panel',
        '~ GKE Autopilot labelled as the recommended mode',
        '~ Ops overhead → medium (nodes) · Idle cost → per node VM · Host control → pods + nodes · Runtime → GKE Standard',
      ],
      metrics: { ops: { v: 'medium (nodes)', tone: 'warn' }, idle: 'per node VM', flex: 'pods + nodes', fit: 'GKE Standard' },
      scene: scene(
        {
          wMesh: wMesh(132, 114, { sub: 'Helm + K8s API' }),
          gkeAuto: box(612, 114, 'GKE Autopilot', { icon: 'controller', tone: 'blue', sub: 'recommended mode', tags: [tag('Google runs nodes', 'green')] }),
          wSpecial: box(132, 248, 'Network Probe', { icon: 'shield', tone: 'orange', sub: 'privileged · host net' }),
          gkeStd: box(612, 248, 'GKE Standard', { icon: 'broker', tone: 'orange', sub: 'you manage node pools', tags: [tag('pay per node', 'amber')] }),
          stdPanel: panel(400, 405, 'GKE Autopilot vs GKE Standard', [
            '+ Autopilot : Google’s recommended mode; pay per pod',
            '> Standard  : privileged pods, node SSH, your node OS',
          ], { w: 560 }),
        },
        {
          k1: link('wMesh', 'gkeAuto', { tone: 'blue', label: 'managed K8s' }),
          k2: link('wSpecial', 'gkeStd', { tone: 'amber', label: 'node access' }),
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
      title: 'A kernel module keeps the license daemon on Compute Engine',
      body: [
        'The license daemon ships as a VM image and loads its kernel module at boot. Cloud Run has no privileged mode. The vendor ships no container, so GKE has nothing to schedule.',
        'Name the image in an instance template and let a regional MIG keep two VMs running in different zones. Autohealing recreates a VM whose daemon stops answering.',
      ],
      callout: { kind: 'tip', text: 'The most work of all: you patch the OS and pay for two VMs all day. A container helps only if the vendor drops the kernel module.' },
      changes: [
        '+ License Daemon, Compute Engine MIG & its panel',
        '− 15-Service Mesh, GKE Autopilot, Network Probe, GKE Standard & trade-off panel',
        '~ Ops overhead → high (patching) · Idle cost → per VM, 24/7 · Host control → whole VM · Runtime → VMs in a MIG',
      ],
      metrics: { ops: { v: 'high (patching)', tone: 'warn' }, idle: 'per VM, 24/7', flex: { v: 'whole VM', tone: 'good' }, fit: 'VMs in a MIG' },
      scene: scene(
        {
          wKernel: wKernel(132, 170),
          ceMig: box(612, 170, 'Compute Engine MIG', { icon: 'broker', tone: 'orange', sub: 'compute.googleapis.com', tags: [tag('whole VM · 2 zones', 'amber')] }),
          vmPanel: panel(400, 396, 'When Compute Engine wins', [
            '+ kernel modules, your own OS image, software sold as a VM',
            '! most ops work: you patch the OS and rebuild images',
          ], { w: 545 }),
        },
        {
          m1: link('wKernel', 'ceMig', { tone: 'orange', label: 'instance template' }),
        },
        [{ path: ['m1'], kind: 'meta', bounce: true, back: 'ack', rate: 0.8 }],
      ),
    },
    {
      short: 'Decision',
      chapter: 'insight',
      title: 'Pick the highest abstraction the workload allows',
      body: [
        'The four workloads now sit where they fit. <span class="term">Compute abstraction</span> is how much of the machine Google runs for you. Cloud Run hides everything except your container. Compute Engine hides only the hardware.',
        'Start at the top. Step down only when a requirement forces you: run time, the Kubernetes API, or the kernel. Stepping down trades a requirement you cannot meet for more to operate, or for paying while idle.',
      ],
      callout: { kind: 'insight', text: 'The ladder works upward too: when a VM workload loses the requirement that kept it there, move it up.' },
      changes: [
        '+ Storefront, Pipeline & Mesh, each on its runtime: Cloud Run Service, Jobs / Batch, GKE Autopilot',
        '+ “Start at the top” panel',
        '− Compute Engine panel',
        '~ Ops overhead & Idle cost → right-sized · Host control → when needed · Runtime → per workload',
      ],
      metrics: { ops: { v: 'right-sized', tone: 'good' }, idle: { v: 'right-sized', tone: 'good' }, flex: 'when needed', fit: { v: 'per workload', tone: 'good' } },
      scene: ladderScene(),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap',
      body: [
        `<ul class="takeaways">
          <li>Start at the highest <b>compute abstraction</b> the workload allows; step down only when forced.</li>
          <li>A <b>Cloud Run service</b> for stateless HTTP; a <b>Cloud Run Job</b> for a container that exits.</li>
          <li><b>Batch</b> (<code>batch.googleapis.com</code>) for jobs that need their own VMs: MPI clusters, chosen GPUs, Spot.</li>
          <li><b>GKE Autopilot</b> when the app is written for the Kubernetes API; <b>GKE Standard</b> only for access to the nodes.</li>
          <li>A <b>Compute Engine MIG</b> for kernel modules and software shipped as a VM image.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Cloud Storage: Buckets, Classes & Lifecycle</b>. Durable object storage, cost tiers, and automated lifecycles.' },
      metrics: { ops: { v: 'right-sized', tone: 'good' }, idle: { v: 'right-sized', tone: 'good' }, flex: 'when needed', fit: { v: 'per workload', tone: 'good' } },
      scene: ladderScene(),
    },
  ],
};
