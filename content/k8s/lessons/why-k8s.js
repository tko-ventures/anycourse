import { box, zone, panel, link, scene } from '../../../engine/kit.js';

// The cast: Storefront on the left, 3 VMs / cluster nodes in the middle, Billing on the right.
const storefront = (o = {}) => box(86, 197, 'Storefront', { icon: 'cart', tone: 'orange', sub: 'web · docker', ...o });
const billing = (o = {}) => box(718, 197, 'Billing', { icon: 'card', tone: 'green', sub: 'pay · docker', ...o });

const vm = (n, y, ip, o = {}) => zone(405, y, 344, 90, `vm-${n}`, { tone: 'slate', sub: ip, ...o });
const cluster = (o = {}) => zone(405, 176, 382, 336, 'Kubernetes cluster', { tone: 'blue', sub: '3 nodes', ...o });
const kNode = (n, y, o = {}) => zone(405, y, 344, 88, `node-${n}`, { tone: 'slate', ...o });

const checkoutBox = (x, y, o = {}) => box(x, y, 'Checkout API', { icon: 'service', tone: 'blue', sub: 'v1.4 · :8080', ...o });

const c1 = (o = {}) => checkoutBox(405, 88, o);
const c2 = (o = {}) => checkoutBox(405, 195, o);
const c3 = (o = {}) => checkoutBox(405, 304, o);

const sLink = (to, o = {}) => link('storefront', to, { mid: 0.32, ...o });
const bLink = (from, o = {}) => link(from, 'billing', { mid: 0.68, ...o });

const healthyTraffic = (ids = ['1', '2', '3'], rate = 2.1) => ({
  paths: ids.map((id) => [`s${id}`, `b${id}`]),
  kind: 'http',
  bounce: true,
  back: 'ack',
  rate,
});

const steadyK8sNodes = {
  storefront: storefront({ sub: 'web · Pod' }),
  cluster: cluster(),
  node1: kNode(1, 79, { sub: 'ready' }),
  node2: kNode(2, 181, { sub: 'ready' }),
  node3: kNode(3, 289, { sub: 'ready' }),
  c1: checkoutBox(405, 92, { sub: 'v1.6 · :8080' }),
  c2: checkoutBox(405, 194, { sub: 'v1.6 · :8080' }),
  c3: checkoutBox(405, 302, { sub: 'v1.6 · :8080' }),
  billing: billing({ sub: 'pay · Pod' }),
  rollPanel: panel(148, 444, 'Rolling update: v1.5 → v1.6', [
    '+ swaps Pods one at a time',
    '+ 0% traffic dropped',
    '# rollback is one edit',
  ], { w: 236 }),
  cp: box(405, 446, 'Control Plane', { icon: 'controller', tone: 'blue', sub: 'kube-apiserver · loops' }),
  taxPanel: panel(662, 444, 'The operational tax', [
    '! kube-apiserver & kube-scheduler',
    '! kube-controller-manager & nodes',
    '# tiny 1-host apps need less',
  ], { w: 244 }),
};

const steadyK8sLinks = {
  s1: sLink('c1', { fromShift: -12, label: 'HTTP', labelAt: 0.14 }),
  s2: sLink('c2'),
  s3: sLink('c3', { fromShift: 12 }),
  b1: bLink('c1', { toShift: -12 }),
  b2: bLink('c2', { label: 'charge', labelAt: 0.72 }),
  b3: bLink('c3', { toShift: 12 }),
  ctl: link('cp', 'cluster', { fromSide: 't', toSide: 'b', heads: 'both', tone: 'teal', label: 'reconcile', labelAt: 0.28 }),
};

const steadyK8sFlows = [
  healthyTraffic(['1', '2', '3'], 2.1),
  { path: ['ctl'], kind: 'watch', rate: 0.8 },
];

export default {
  id: 'why-k8s',
  title: 'Why Kubernetes Exists',
  summary: 'Static hosts and hand-run containers drift and fail; declarative desired state heals and places them.',
  minutes: 10,
  level: 'beginner',
  metrics: [
    { key: 'replicas', label: 'Healthy replicas', better: 'higher' },
    { key: 'dropped', label: 'Traffic dropped', unit: '%', better: 'lower' },
    { key: 'fixes', label: 'Manual fixes', better: 'lower' },
    { key: 'placement', label: 'Placement' },
  ],
  legend: [
    ['http', 'HTTP traffic'],
    ['ack', 'response'],
    ['fail', 'dropped request'],
    ['meta', 'apply manifest'],
    ['watch', 'watch / reconcile'],
  ],
  goals: [
    { text: 'Why a host crash on static VMs drops traffic', step: 2 },
    { text: 'Why fixed host ports cause port conflicts when moving containers', step: 4 },
    { text: 'How manual hotfixes create configuration drift across VMs', step: 5 },
    { text: 'How a declarative manifest states desired state for Pods', step: 6 },
    { text: 'How a control plane reconciliation loop keeps Pods isolated per node', step: 7 },
    { text: 'How self-healing reschedules missing Pods when a node dies', step: 8 },
  ],
  quiz: [
    {
      q: 'Harbor Shop runs three <code>Checkout API</code> containers across three static VMs with <code>docker run</code>. Why does a panic on <code>vm-2</code> drop a third of traffic?',
      options: [
        'Docker takes several minutes to migrate containers off a dead host',
        'Each VM knows only itself, so nothing replaces the lost container',
        'Docker pauses healthy replicas on vm-1 and vm-3 during a host panic',
      ],
      answer: 1,
      why: 'Plain <code>docker run</code> manages only the local machine, never migrating containers between hosts. When <code>vm-2</code> panics, nothing starts a replacement elsewhere, and <code>Storefront</code> keeps hitting a dead IP until someone intervenes.',
    },
    {
      q: 'Why can Kubernetes schedule two <code>Checkout</code> Pods listening on port <code>8080</code> onto <code>node-3</code> when two <code>docker run -p 8080:8080</code> containers clashed there?',
      options: [
        'Kubernetes rewrites each app binary to bind a random high port',
        'Each Pod joins a shared host network and shares one socket on 8080',
        'Each Pod gets its own IP address and network namespace, isolating ports',
      ],
      answer: 2,
      why: 'Publishing host port <code>8080</code> with <code>-p 8080:8080</code> allows only one listener on the VM’s network stack. Kubernetes gives each <b>Pod</b> its own IP address and network namespace, so two Pods on <code>node-3</code> can both bind <code>8080</code> without colliding.',
    },
    {
      q: 'An engineer SSHs into <code>vm-3</code> to patch a setting during an outage, forgetting <code>vm-1</code>. How does declarative Kubernetes prevent this drift?',
      options: [
        'One manifest defines the target state, and loops match all Pods to it',
        'Kubernetes locks configuration once three replicas are running',
        'Worker nodes copy environment variables from the oldest container',
      ],
      answer: 0,
      why: 'Imperative SSH fixes mutate one host at a time and cause <b>configuration drift</b>. A declarative <b>manifest</b> keeps one shared <b>desired state</b> so the control plane creates identical Pods everywhere.',
    },
    {
      q: 'A teammate wants to move a tiny low-traffic internal script onto a self-managed Kubernetes cluster. What is the main trade-off?',
      options: [
        'Kubernetes refuses to run any service with under three replicas',
        'Running the control plane and cluster loops adds ops overhead',
        'Kubernetes requires every container to bind public host ports',
      ],
      answer: 1,
      why: 'Kubernetes trades simplicity for automated recovery, placement, and <b>rolling updates</b>. Operating the control plane and node software is unnecessary work for a small single-host app.',
    },
  ],
  steps: [
    {
      short: 'Three hosts',
      chapter: 'setup',
      title: 'Three static VMs run Harbor Shop with docker run',
      body: [
        'Harbor Shop runs <code>Storefront</code>, <code>Checkout API</code>, and <code>Billing</code> with <code>docker run</code> across three static virtual machines: <code>vm-1</code>, <code>vm-2</code>, and <code>vm-3</code>.',
        'Each <code>Checkout API</code> runs in a <span class="term">container</span>, an isolated Linux process with its own filesystem and libraries. Three identical running copies, called <span class="term">replicas</span>, share incoming traffic, one per VM on host port <code>8080</code>.',
      ],
      callout: {
        kind: 'insight',
        text: 'Illustrative baseline: all three replicas are healthy, <code>Storefront</code> spreads requests evenly, and zero traffic is dropped.',
      },
      metrics: { replicas: 3, dropped: 0, fixes: 0, placement: 'static VMs' },
      scene: scene(
        {
          storefront: storefront(),
          vm1: vm(1, 75, '10.0.1.1'),
          c1: c1(),
          vm2: vm(2, 182, '10.0.1.2'),
          c2: c2(),
          vm3: vm(3, 291, '10.0.1.3'),
          c3: c3(),
          billing: billing(),
          runPanel: panel(405, 432, 'Manual startup on each VM', [
            '  vm-1: docker run -p 8080:8080',
            '  vm-2: docker run -p 8080:8080',
            '  vm-3: docker run -p 8080:8080',
          ], { w: 300 }),
        },
        {
          s1: sLink('c1', { fromShift: -12, label: 'HTTP', labelAt: 0.14 }),
          s2: sLink('c2'),
          s3: sLink('c3', { fromShift: 12 }),
          b1: bLink('c1', { toShift: -12 }),
          b2: bLink('c2', { label: 'charge', labelAt: 0.72 }),
          b3: bLink('c3', { toShift: 12 }),
        },
        [healthyTraffic()],
      ),
    },
    {
      short: 'Host crash',
      chapter: 'problem',
      title: 'A host dies in the night and drops a third of orders',
      body: [
        'At 3 AM, <code>vm-2</code> suffers a kernel panic. Its <code>Checkout API</code> container vanishes with the machine, leaving two healthy replicas.',
        'Each VM runs <code>docker run</code> alone, so nobody tells <code>Storefront</code> or restarts the lost replica. One in three requests fails to connect, dropping about <code>33%</code> of traffic.',
      ],
      callout: {
        kind: 'warn',
        text: 'Docker’s local <code>--restart</code> flags only help if the host is still alive. A dead VM takes its containers down with it.',
      },
      changes: [
        '~ vm-2 suffered a kernel panic (down)',
        '~ Checkout API on vm-2 unreachable',
        '~ Healthy replicas 3 → 2',
        '~ Traffic dropped 0 → 33%',
        '+ Host outage impact panel',
        '− Manual startup on each VM panel',
      ],
      metrics: { replicas: { v: 2, tone: 'bad' }, dropped: { v: 33, tone: 'bad' }, fixes: 0, placement: 'static VMs' },
      scene: scene(
        {
          storefront: storefront(),
          vm1: vm(1, 75, '10.0.1.1'),
          c1: c1(),
          vm2: vm(2, 182, 'kernel panic!', { tone: 'red', state: 'down' }),
          c2: c2({ tone: 'red', state: 'down', sub: 'unreachable' }),
          vm3: vm(3, 291, '10.0.1.3'),
          c3: c3(),
          billing: billing(),
          outagePanel: panel(405, 432, 'Host outage impact', [
            '! vm-2 down: 1 of 3 replicas lost',
            '! Storefront still dials 10.0.1.2',
            '# ~33% of checkout requests fail',
          ], { w: 300 }),
        },
        {
          s1: sLink('c1', { fromShift: -12, label: 'HTTP', labelAt: 0.14 }),
          s2: sLink('c2', { style: 'fail', label: 'unreachable', labelAt: 0.72 }),
          s3: sLink('c3', { fromShift: 12 }),
          b1: bLink('c1', { toShift: -12 }),
          b3: bLink('c3', { toShift: 12 }),
        },
        [
          healthyTraffic(['1', '3'], 1.4),
          { path: ['s2'], kind: 'fail', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'SSH rescue',
      chapter: 'tradeoff',
      title: 'On-call wakes at 3 AM to fix things by hand',
      body: [
        'An alert wakes the on-call engineer. First, they SSH into <code>Storefront</code> and remove dead <code>10.0.1.2</code> from the upstream list, stopping the dropped orders.',
        'Second, they update the ops runbook and restart <code>vm-3</code>’s container with extra workers for the load. Two manual fixes stop the bleeding, yet this approach collapses as services multiply.',
      ],
      callout: {
        kind: 'insight',
        text: 'Manual SSH rescues trade automation for heroics. Two remaining replicas now carry 100% of checkout load while waiting for a new VM.',
      },
      changes: [
        '+ On-call Ops engineer',
        '− Unreachable Checkout API box on vm-2',
        '~ Storefront removes dead vm-2 upstream',
        '~ Traffic dropped 33 → 0%',
        '~ Manual fixes 0 → 2',
        '~ Placement static VMs → manual SSH',
        '+ Manual SSH rescue panel',
        '− Host outage impact panel',
      ],
      metrics: { replicas: { v: 2, tone: 'warn' }, dropped: 0, fixes: { v: 2, tone: 'warn' }, placement: 'manual SSH' },
      scene: scene(
        {
          storefront: storefront({ sub: '2 upstreams' }),
          ops: box(86, 340, 'On-call Ops', { icon: 'user', tone: 'slate', sub: '3 AM SSH' }),
          vm1: vm(1, 75, '10.0.1.1'),
          c1: c1({ load: 0.8 }),
          vm2: vm(2, 182, 'kernel panic!', { tone: 'red', state: 'down' }),
          vm3: vm(3, 291, '10.0.1.3'),
          c3: c3({ load: 0.8 }),
          billing: billing(),
          sshPanel: panel(405, 432, 'Manual SSH rescue', [
            '+ 1. ssh storefront: drop 10.0.1.2',
            '+ 2. ssh vm-3: tune & edit runbook',
            '! only 2 replicas handle full load',
          ], { w: 300 }),
        },
        {
          s1: sLink('c1', { fromShift: -10, label: 'HTTP', labelAt: 0.14 }),
          s3: sLink('c3', { fromShift: 10 }),
          b1: bLink('c1', { toShift: -10 }),
          b3: bLink('c3', { toShift: 10 }),
          ssh1: link('ops', 'storefront', { style: 'dashed', tone: 'slate', label: 'edit', labelAt: 0.5 }),
          ssh2: link('ops', 'vm3', { style: 'dashed', tone: 'slate', label: 'SSH', labelAt: 0.45 }),
        },
        [healthyTraffic(['1', '3'], 2.1)],
      ),
    },
    {
      short: 'Port clash',
      chapter: 'problem',
      title: 'Static host ports clash on shared machines',
      body: [
        'To restore three-replica capacity before morning traffic, the engineer runs a second <code>Checkout API</code> container on surviving <code>vm-3</code>.',
        'Both containers use the same runbook command mapping host port <code>8080</code>. A <span class="term">port conflict</span> strikes immediately: only one listener can bind <code>vm-3:8080</code>, so the second container fails to start.',
      ],
      callout: {
        kind: 'warn',
        text: 'With <code>Storefront</code> expecting a third backend slot, requests sent to that missing container fail: dropped traffic jumps back to 33%.',
      },
      changes: [
        '+ Second Checkout API container fails to start on vm-3',
        '~ Storefront targets 3 backend slots',
        '~ Traffic dropped 0 → 33%',
        '+ Port 8080 bind conflict panel',
        '− Manual SSH rescue panel',
        '− On-call Ops',
      ],
      metrics: { replicas: { v: 2, tone: 'bad' }, dropped: { v: 33, tone: 'bad' }, fixes: { v: 2, tone: 'warn' }, placement: 'manual SSH' },
      scene: scene(
        {
          storefront: storefront({ sub: '3 backend slots' }),
          vm1: vm(1, 75, '10.0.1.1'),
          c1: c1(),
          vm2: vm(2, 182, 'kernel panic!', { tone: 'red', state: 'down' }),
          vm3: vm(3, 291, '10.0.1.3'),
          c3: checkoutBox(320, 304, { sub: 'v1.4 · :8080' }),
          c3b: checkoutBox(490, 304, { tone: 'red', state: 'down', sub: 'port 8080 used!' }),
          billing: billing(),
          portPanel: panel(405, 432, 'Port 8080 bind conflict', [
            '! container 1 holds vm-3:8080',
            '! container 2: address in use',
            '# manual host-port juggling fails',
          ], { w: 300 }),
        },
        {
          s1: sLink('c1', { fromShift: -12, label: 'HTTP', labelAt: 0.14 }),
          s3: sLink('c3', { fromShift: 12, mid: 0.52 }),
          s3b: link('storefront', 'c3b', { fromSide: 'b', fromShift: 14, toSide: 't', mid: 0.32, style: 'fail', label: 'crashed', labelAt: 0.24 }),
          b1: bLink('c1', { toShift: -12 }),
          b3: bLink('c3', { fromSide: 't', toSide: 'b', toShift: -14, mid: 0.78 }),
        },
        [
          healthyTraffic(['1', '3'], 1.4),
          { path: ['s3b'], kind: 'fail', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Config drift',
      chapter: 'problem',
      title: 'Emergency hotfixes leave hosts out of sync',
      body: [
        'The engineer invents a workaround: bind the second container on <code>vm-3</code> to port <code>8081</code> and push a hotfix image <code>v1.5</code> while there.',
        'By noon, three replicas serve traffic again, but <code>vm-1</code> still runs <code>v1.4</code> with yesterday’s tax setting. Three manual edits left hosts on mismatched versions and settings, a problem called <span class="term">configuration drift</span>.',
      ],
      callout: {
        kind: 'warn',
        text: 'One in three shoppers lands on <code>vm-1</code> and hits old checkout rules. Without a single source of truth, every hotfix widens the gap.',
      },
      changes: [
        '~ Second container on vm-3 moves to :8081 (v1.5)',
        '~ First container on vm-3 patched to v1.5',
        '~ vm-1 stays behind on v1.4',
        '~ Healthy replicas 2 → 3',
        '~ Traffic dropped 33 → 0%',
        '~ Manual fixes 2 → 3',
        '+ Configuration drift panel',
        '− Port 8080 bind conflict panel',
      ],
      metrics: { replicas: 3, dropped: 0, fixes: { v: 3, tone: 'bad' }, placement: 'manual SSH' },
      scene: scene(
        {
          storefront: storefront({ sub: '3 mixed slots' }),
          vm1: vm(1, 75, '10.0.1.1'),
          c1: c1({ tone: 'amber', sub: 'v1.4 · :8080' }),
          vm2: vm(2, 182, 'kernel panic!', { tone: 'red', state: 'down' }),
          vm3: vm(3, 291, '10.0.1.3'),
          c3: checkoutBox(320, 304, { sub: 'v1.5 · :8080' }),
          c3b: checkoutBox(490, 304, { sub: 'v1.5 · :8081' }),
          billing: billing(),
          driftPanel: panel(405, 432, 'Configuration drift across VMs', [
            '! vm-1: v1.4, :8080, old tax env',
            '+ vm-3: v1.5, :8080 & :8081',
            '# shoppers hit 2 app versions',
          ], { w: 300 }),
        },
        {
          s1: sLink('c1', { fromShift: -12, tone: 'amber', label: 'HTTP', labelAt: 0.14 }),
          s3: sLink('c3', { fromShift: 12, mid: 0.52 }),
          s3b: link('storefront', 'c3b', { fromSide: 'b', fromShift: 14, toSide: 't', mid: 0.32, label: ':8081', labelAt: 0.22 }),
          b1: bLink('c1', { toShift: -12 }),
          b3: bLink('c3', { fromSide: 't', toSide: 'b', toShift: -14, mid: 0.78 }),
          b3b: bLink('c3b', { toShift: 12, mid: 0.48 }),
        },
        [healthyTraffic(['1', '3', '3b'], 2.1)],
      ),
    },
    {
      short: 'Desired state',
      chapter: 'solution',
      title: 'Declare desired state with a Kubernetes manifest',
      body: [
        'Harbor Shop adopts <span class="term">Kubernetes</span> (1.35+ here), a container orchestrator that runs and heals workloads across machines. Instead of host SSH scripts, a <span class="term">manifest</span> file declares the <span class="term">desired state</span>: the target setup to maintain, here three <code>v1.5</code> replicas.',
        'This <span class="term">declarative</span> model states what should run, not step-by-step commands. Each replica runs in a <span class="term">Pod</span>, Kubernetes’ smallest deployable unit wrapping one or more containers.',
      ],
      callout: {
        kind: 'tip',
        text: 'One shared manifest wipes out version drift: every replica comes from the exact same Pod template.',
      },
      changes: [
        '+ Kubernetes cluster (node-1, node-2, node-3)',
        '− vm-1, vm-2, vm-3 static VMs',
        '− Second Checkout API container on vm-3 replaced by clean Pods',
        '+ checkout.yaml manifest & Kubernetes API',
        '+ Actual vs desired panel',
        '− Configuration drift panel',
        '~ Manual fixes 3 → 0',
        '~ Placement manual SSH → declared',
      ],
      metrics: { replicas: { v: 3, tone: 'good' }, dropped: 0, fixes: 0, placement: 'declared' },
      scene: scene(
        {
          storefront: storefront({ sub: 'web · Pod' }),
          cluster: cluster({ sub: '3 machines' }),
          node1: kNode(1, 79, { sub: 'ready' }),
          node2: kNode(2, 181, { sub: 'ready' }),
          node3: kNode(3, 289, { sub: 'ready' }),
          c1: checkoutBox(405, 92, { sub: 'Pod · v1.5' }),
          c2: checkoutBox(405, 194, { sub: 'Pod · v1.5' }),
          c3: checkoutBox(405, 302, { sub: 'Pod · v1.5' }),
          billing: billing({ sub: 'pay · Pod' }),
          manifest: panel(148, 444, 'checkout.yaml', [
            '> replicas: 3',
            '> image: checkout:v1.5',
            '# declared, not SSHed',
          ], { w: 226 }),
          cp: box(405, 446, 'Kubernetes API', { icon: 'controller', tone: 'blue', sub: 'stores desired state' }),
          statePanel: panel(662, 444, 'Actual vs desired', [
            '+ desired: 3 (v1.5)',
            '+ actual : 3 (v1.5)',
            '# zero manual SSH steps',
          ], { w: 226 }),
        },
        {
          s1: sLink('c1', { fromShift: -12, label: 'HTTP', labelAt: 0.14 }),
          s2: sLink('c2'),
          s3: sLink('c3', { fromShift: 12 }),
          b1: bLink('c1', { toShift: -12 }),
          b2: bLink('c2', { label: 'charge', labelAt: 0.72 }),
          b3: bLink('c3', { toShift: 12 }),
          apply: link('manifest', 'cp', { label: 'apply', tone: 'blue' }),
          place: link('cp', 'cluster', { fromSide: 't', toSide: 'b', tone: 'blue', label: 'place', labelAt: 0.5 }),
        },
        [
          healthyTraffic(['1', '2', '3'], 2.1),
          { path: ['apply', 'place'], kind: 'meta', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Reconcile',
      chapter: 'technique',
      title: 'A reconciliation loop keeps actual state equal to desired',
      body: [
        'Behind the API sits the <span class="term">control plane</span>: the cluster’s brain that places Pods onto worker machines called <span class="term">nodes</span>.',
        'Its controllers run a <span class="term">reconciliation loop</span>, continuously watching actual state and acting whenever it differs from desired state. Here, all three running Pods match desired state (<code>3</code>).',
        'Each Pod also gets its own IP and isolated network namespace, so two Pods on one node can both bind port <code>8080</code>.',
      ],
      callout: {
        kind: 'insight',
        text: 'Nothing runs once and stops. The reconciliation loop checks continuously whether reality still matches your manifest.',
      },
      changes: [
        '~ Kubernetes API becomes Control Plane with watch loop',
        '~ Pods show unique cluster IPs',
        '+ Per-Pod network panel',
        '− checkout.yaml manifest panel',
        '+ Reconciliation loop panel',
        '− Actual vs desired panel',
        '~ Placement declared → auto-placed',
      ],
      metrics: { replicas: 3, dropped: 0, fixes: 0, placement: 'auto-placed' },
      scene: scene(
        {
          storefront: storefront({ sub: 'web · Pod' }),
          cluster: cluster(),
          node1: kNode(1, 79, { sub: '10.244.1.0/24' }),
          node2: kNode(2, 181, { sub: '10.244.2.0/24' }),
          node3: kNode(3, 289, { sub: '10.244.3.0/24' }),
          c1: checkoutBox(405, 92, { sub: '10.244.1.4:8080' }),
          c2: checkoutBox(405, 194, { sub: '10.244.2.7:8080' }),
          c3: checkoutBox(405, 302, { sub: '10.244.3.5:8080' }),
          billing: billing({ sub: 'pay · Pod' }),
          netPanel: panel(148, 444, 'Per-Pod network', [
            '+ each Pod has its own IP',
            '+ port 8080 never clashes',
            '# safe to share one node',
          ], { w: 226 }),
          cp: box(405, 446, 'Control Plane', { icon: 'controller', tone: 'blue', sub: 'reconciliation loop' }),
          loopPanel: panel(662, 444, 'Reconciliation loop', [
            '> observe: actual = 3',
            '> compare: desired = 3',
            '+ match: no action needed',
          ], { w: 232 }),
        },
        {
          s1: sLink('c1', { fromShift: -12, label: 'HTTP', labelAt: 0.14 }),
          s2: sLink('c2'),
          s3: sLink('c3', { fromShift: 12 }),
          b1: bLink('c1', { toShift: -12 }),
          b2: bLink('c2', { label: 'charge', labelAt: 0.72 }),
          b3: bLink('c3', { toShift: 12 }),
          ctl: link('cp', 'cluster', { fromSide: 't', toSide: 'b', heads: 'both', tone: 'teal', label: 'reconcile', labelAt: 0.28 }),
        },
        [
          healthyTraffic(['1', '2', '3'], 2.1),
          { path: ['ctl'], kind: 'watch', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Self-heal',
      chapter: 'solution',
      title: 'When a node dies, Kubernetes reschedules the missing Pod',
      body: [
        'Now <code>node-2</code> suffers the same hardware failure. Once heartbeats and eviction timeouts expire, the control plane sees actual replicas fall from <code>3</code> to <code>2</code>.',
        'Instead of waking an engineer, the loop schedules a fresh <code>v1.5</code> Pod onto healthy <code>node-3</code> automatically: <span class="term">self-healing</span>. Because each Pod has its own IP, both replicas on <code>node-3</code> bind <code>8080</code> with zero conflict.',
      ],
      callout: {
        kind: 'tip',
        text: 'Once node heartbeats fail and endpoints update, Kubernetes stops routing traffic to the lost Pod automatically.',
      },
      changes: [
        '~ node-2 fails (NotReady · 0 Pods)',
        '− Checkout API Pod lost on node-2',
        '+ Replacement Checkout API Pod scheduled onto node-3',
        '+ Automatic self-healing & Isolated Pod IPs panels',
        '− Per-Pod network & Reconciliation loop panels',
        '~ Placement auto-placed → rescheduled',
      ],
      metrics: { replicas: { v: 3, tone: 'good' }, dropped: 0, fixes: 0, placement: 'rescheduled' },
      scene: scene(
        {
          storefront: storefront({ sub: 'web · Pod' }),
          cluster: cluster({ sub: '2 healthy nodes' }),
          node1: kNode(1, 79, { sub: '10.244.1.0/24' }),
          node2: kNode(2, 181, { tone: 'red', state: 'down', sub: 'NotReady · 0 Pods' }),
          node3: kNode(3, 289, { sub: '2 Pods · no clash' }),
          c1: checkoutBox(405, 92, { sub: '10.244.1.4:8080' }),
          c3: checkoutBox(320, 302, { sub: '10.244.3.5:8080' }),
          c3b: checkoutBox(490, 302, { sub: '10.244.3.9:8080' }),
          billing: billing({ sub: 'pay · Pod' }),
          healPanel: panel(148, 444, 'Automatic self-healing', [
            '! node-2 died: actual 3 → 2',
            '+ loop spots gap vs desired 3',
            '+ new Pod placed on node-3',
          ], { w: 236 }),
          cp: box(405, 446, 'Control Plane', { icon: 'controller', tone: 'blue', sub: 'reschedules Pod' }),
          ipPanel: panel(662, 444, 'Isolated Pod IPs', [
            '+ Pod 1: 10.244.3.5:8080',
            '+ Pod 2: 10.244.3.9:8080',
            '# same node, zero port clash',
          ], { w: 236 }),
        },
        {
          s1: sLink('c1', { fromShift: -12, label: 'HTTP', labelAt: 0.14 }),
          s3: sLink('c3', { fromShift: 12, mid: 0.52 }),
          s3b: link('storefront', 'c3b', { fromSide: 'b', fromShift: 14, toSide: 't', mid: 0.32, label: 'new Pod', labelAt: 0.22 }),
          b1: bLink('c1', { toShift: -12 }),
          b3: bLink('c3', { fromSide: 't', toSide: 'b', toShift: -14, mid: 0.78 }),
          b3b: bLink('c3b', { toShift: 12, mid: 0.48 }),
          ctl: link('cp', 'cluster', { fromSide: 't', toSide: 'b', heads: 'both', tone: 'teal', label: 'heal', labelAt: 0.28 }),
        },
        [
          healthyTraffic(['1', '3', '3b'], 2.1),
          { path: ['ctl'], kind: 'watch', rate: 1.0 },
        ],
      ),
    },
    {
      short: 'Rollout & tax',
      chapter: 'tradeoff',
      title: 'Declarative upgrades save toil, at the cost of a control plane',
      body: [
        'Deploying <code>v1.6</code> becomes one manifest change. Kubernetes performs a <span class="term">rolling update</span>, replacing Pods across nodes one by one without dropping live traffic or drifting out of sync.',
        'The trade-off is operational weight. You now run or pay for <code>kube-apiserver</code>, <code>kube-scheduler</code>, <code>kube-controller-manager</code>, cluster networking, and node upgrades instead of plain Docker hosts.',
      ],
      callout: {
        kind: 'insight',
        text: 'Use Kubernetes when multi-host recovery, zero-downtime rollouts, and team scale outweigh the machinery. A tiny single-server app does not need it.',
      },
      changes: [
        '~ node-2 replaced and ready',
        '− Extra Checkout API Pod on node-3 rotated after rollout',
        '~ All 3 Checkout Pods updated to v1.6',
        '+ Rolling update & operational tax panels',
        '− Automatic self-healing & Isolated Pod IPs panels',
        '~ Placement rescheduled → declarative',
      ],
      metrics: { replicas: 3, dropped: 0, fixes: 0, placement: 'declarative' },
      scene: scene(steadyK8sNodes, steadyK8sLinks, steadyK8sFlows),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'What Kubernetes solves, and what it costs',
      body: [
        `<ul class="takeaways">
          <li>Static hosts running <code>docker run</code> break silently when machines panic, ports clash, or SSH hotfixes diverge.</li>
          <li>A Kubernetes <b>manifest</b> states <b>desired state</b> declaratively (such as three <code>v1.6</code> replicas) instead of imperative steps.</li>
          <li>Each <b>Pod</b> receives its own IP address, letting multiple replicas share a <b>node</b> without port conflicts.</li>
          <li>The <b>control plane</b> runs a continuous <b>reconciliation loop</b> that reschedules lost Pods for <b>self-healing</b>.</li>
          <li>Automated <b>rolling updates</b> and recovery carry a tax: you must run or pay for control-plane machinery.</li>
        </ul>`,
      ],
      callout: {
        kind: 'next',
        text: 'Next up: <b>Control Plane, Nodes &amp; Desired State</b>. Trace <code>kubectl apply</code> step by step through <code>kube-apiserver</code>, <code>etcd</code>, <code>kube-scheduler</code>, and worker nodes.',
      },
      metrics: { replicas: 3, dropped: 0, fixes: 0, placement: 'declarative' },
      scene: scene(steadyK8sNodes, steadyK8sLinks, steadyK8sFlows),
    },
  ],
};
