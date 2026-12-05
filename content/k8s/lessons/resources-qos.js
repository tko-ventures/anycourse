import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// The cast: Storefront sending HTTP traffic, kube-scheduler / kube-apiserver and kubelet
// managing node-1 (4 vCPU, 8 GiB RAM), plus Checkout, Billing, Analytics, and Temp-Job Pods.
const storefront = (o = {}) => box(98, 96, 'Storefront', { icon: 'cart', tone: 'orange', sub: 'HTTP traffic', w: 172, ...o });
const scheduler = (o = {}) => box(98, 200, 'kube-scheduler', { icon: 'controller', tone: 'blue', sub: 'places Pods', w: 172, ...o });
const apiserver = (o = {}) => box(98, 200, 'kube-apiserver', { icon: 'controller', tone: 'blue', sub: 'PATCH /resize', w: 172, ...o });
const kubelet = (o = {}) => box(98, 304, 'kubelet', { icon: 'gear', tone: 'teal', sub: 'node-1 · cgroups', w: 172, ...o });

const node1 = (o = {}) => zone(510, 192, 528, 326, 'node-1', { tone: 'slate', sub: '4 vCPU · 8 GiB RAM', ...o });

const checkout = (o = {}) => box(372, 114, 'Checkout', { icon: 'service', tone: 'blue', w: 212, ...o });
const billing = (o = {}) => box(636, 114, 'Billing', { icon: 'card', tone: 'green', w: 212, ...o });
const analytics = (o = {}) => box(372, 250, 'Analytics', { icon: 'chart', tone: 'violet', w: 212, ...o });
const tempJob = (o = {}) => box(636, 250, 'Temp-Job', { icon: 'file', tone: 'slate', w: 212, ...o });

const reqLink = (o = {}) => link('storefront', 'checkout', { fromSide: 'r', toSide: 'l', toShift: -18, label: 'HTTP', tone: 'blue', ...o });
const schedCheckout = (o = {}) => link('scheduler', 'checkout', { fromSide: 'r', toSide: 'l', mid: 0.45, tone: 'blue', ...o });
const kubeCheckout = (o = {}) => link('kubelet', 'checkout', { fromSide: 'r', toSide: 'l', fromShift: -12, toShift: 12, mid: 0.3, ...o });
const kubeAnalytics = (o = {}) => link('kubelet', 'analytics', { fromSide: 'r', toSide: 'l', mid: 0.65, ...o });

const step9Scene = scene(
  {
    storefront: storefront(),
    scheduler: scheduler({ sub: '4/4 vCPU full' }),
    kubelet: kubelet({ sub: 'node-1 · 40% used' }),
    node1: zone(366, 192, 236, 326, 'node-1', { tone: 'amber', sub: '4/4 vCPU requested' }),
    checkout: checkout({ x: 366, w: 206, sub: 'req 2000m/3Gi · uses 15%', load: 0.15, tags: [tag('Guaranteed · idle', 'amber')] }),
    billing: billing({ x: 366, y: 250, w: 206, sub: 'req 2000m/3Gi · uses 25%', load: 0.25, tags: [tag('Guaranteed · idle', 'amber')] }),
    analytics: analytics({ x: 668, y: 114, w: 196, state: 'dim', sub: 'Pending · wants 500m', tags: [tag('0/1 nodes fit', 'red')] }),
    capPanel: panel(668, 260, 'Reserved vs actual use', [
      '! requested: 4.0 / 4.0 vCPU',
      '+ used now:  0.8 / 4.0 vCPU',
      '# 80% of CPU idle, node full',
    ], { w: 228 }),
    rulePanel: panel(400, 434, 'Sizing trade-off (requests vs real usage)', [
      '! oversized requests: bin-packing stalls and wastes cloud nodes',
      '! tiny requests: CPU starvation and first eviction under RAM pressure',
      '+ right-size requests from observed p95 CPU and working-set RAM',
    ], { w: 620 }),
  },
  {
    req: reqLink(),
    sch: link('scheduler', 'node1', { fromSide: 'r', toSide: 'l', toShift: 8, style: 'fail', label: 'full', labelAt: 0.45 }),
    blk: link('analytics', 'node1', { fromSide: 'l', toSide: 'r', toShift: -78, style: 'fail', label: '0/1 fit', labelAt: 0.5 }),
  },
  [
    { path: ['req'], kind: 'http', bounce: true, back: 'ack', rate: 1.5 },
    { path: ['blk'], kind: 'fail', rate: 0.6 },
  ],
);

export default {
  id: 'resources-qos',
  title: 'Requests, Limits & Pod QoS',
  summary: 'Size CPU and memory requests and limits to prevent throttling, OOMKills, and surprise Pod evictions.',
  minutes: 10,
  level: 'beginner',
  metrics: [
    { key: 'restarts', label: 'Pod restarts', better: 'lower' },
    { key: 'p99', label: 'p99 latency', unit: 'ms', better: 'lower' },
    { key: 'pressure', label: 'Node RAM pressure', unit: '%', better: 'lower' },
    { key: 'qos', label: 'Checkout QoS' },
  ],
  legend: [
    ['http', 'HTTP traffic'],
    ['ack', 'response'],
    ['meta', 'scheduler / resize'],
    ['fail', 'throttled / blocked'],
    ['denied', 'OOMKilled / evicted'],
  ],
  goals: [
    { text: 'Why tight CPU limits trigger CPU throttling latency spikes', step: 2 },
    { text: 'Why exceeding memory limits causes OOMKilled (exit code 137)', step: 3 },
    { text: 'How resource requests reserve capacity while resource limits cap usage', step: 4 },
    { text: 'How Kubernetes computes Guaranteed, Burstable, and BestEffort QoS classes', step: 5 },
    { text: 'How kubelet picks which Pods to evict under memory pressure', step: 7 },
    { text: 'How Kubernetes 1.35+ in-place resize updates resources without restarting Pods', step: 8 },
  ],
  quiz: [
    {
      q: '<code>Checkout</code> averages <code>150m</code> CPU with bursty shopper traffic, and an engineer sets <code>limits.cpu: 200m</code>. Latency jumps from <code>25 ms</code> to <code>380 ms</code> with zero restarts. Why?',
      options: [
        'kubelet restarts Checkout slowly whenever a burst exceeds 200m',
        'Linux CFS throttles bursts once they use the 20 ms period quota',
        'kube-scheduler moves Checkout to a slower node after throttling',
      ],
      answer: 1,
      why: 'CPU is compressible. With <code>limits.cpu: 200m</code>, the container gets <code>20 ms</code> of CPU per <code>100 ms</code> CFS period; bursts burn that quota early and stall until the next period without crashing.',
    },
    {
      q: '<code>Analytics</code> runs with <code>requests: 500m / 512Mi</code> and <code>limits: 2000m / 1Gi</code>. Its heap leaks past <code>1 GiB</code> while node RAM sits at <code>31%</code>. What happens first?',
      options: [
        'kubelet pauses Analytics threads until memory drops below 1Gi',
        'kubelet evicts Analytics because it is BestEffort on the node',
        'Linux kills the container with OOMKilled and exit code 137',
      ],
      answer: 2,
      why: 'Memory is incompressible and <code>Analytics</code> crossed its own <code>limits.memory: 1Gi</code>, so Linux triggers <b>OOMKilled</b> (exit code <code>137</code>). Its QoS class is <b>Burstable</b>, not <b>BestEffort</b>, and node pressure was not triggered.',
    },
    {
      q: '<code>node-1</code> hits <code>92%</code> RAM (<code>node.kubernetes.io/memory-pressure</code>). Which Pod does <code>kubelet</code> evict before a <code>Guaranteed</code> <code>Checkout</code> Pod?',
      options: [
        'Temp-Job with no requests/limits, then Burstable Pods above request',
        'Only Pods that omit limits.cpu, even if they stay below memory request',
        'Any Guaranteed Pod whose CPU usage exceeds 50% of its core limit',
      ],
      answer: 0,
      why: '<code>kubelet</code> evicts Pods whose memory use exceeds their request first, then by priority and by how far over they are. <b>BestEffort</b> Pods request nothing, so any use counts as over. <b>Guaranteed</b> Pods never exceed their requests, so they rank last.',
    },
    {
      q: '<code>Checkout</code> (<code>Guaranteed</code>, <code>1000m / 2Gi</code>) needs <code>1500m / 3Gi</code> on Kubernetes 1.35+ without dropping live shopper connections. What preserves both connections and <code>Guaranteed</code> QoS?',
      options: [
        'Delete the Pod and apply larger requests in a new Deployment revision',
        'Patch requests and limits equally via /resize with NotRequired policy',
        'Raise only requests.cpu via /resize while leaving limits.cpu at 1000m',
      ],
      answer: 1,
      why: 'Kubernetes 1.35+ <b>in-place resize</b> on <code>/resize</code> with <code>restartPolicy: NotRequired</code> updates cgroups live without restarting the container. Keeping <code>requests == limits</code> on CPU and memory preserves the Pod’s immutable <b>Guaranteed</b> QoS class.',
    },
  ],
  steps: [
    {
      short: 'No bounds',
      chapter: 'setup',
      title: 'Two Pods share node-1 with zero resource rules',
      body: [
        'Harbor Shop runs <code>Checkout</code> and <code>Analytics</code> together on <code>node-1</code> (4 vCPU, 8 GiB RAM). Neither Pod declares any CPU or memory bounds yet.',
        'Under normal traffic, <code>Checkout</code> uses 150m CPU (0.15 vCPU) and 512 MiB RAM, with illustrative 25 ms p99 latency. Node RAM sits at 25% (2.0 GiB of 8 GiB), and Kubernetes assigns zero scheduling guarantees.',
      ],
      callout: {
        kind: 'insight',
        text: 'CPU is measured in cores or millicores (<code>1000m = 1 vCPU</code>); memory uses binary units such as <code>MiB</code> and <code>GiB</code>.',
      },
      metrics: { restarts: 0, p99: 25, pressure: 25, qos: 'BestEffort' },
      scene: scene(
        {
          storefront: storefront(),
          scheduler: scheduler({ state: 'dim', sub: '0 req reserved' }),
          kubelet: kubelet({ state: 'dim', sub: 'no cgroup caps' }),
          node1: node1(),
          checkout: checkout({ sub: '0 req / 0 lim · 150m', load: 0.12, tags: [tag('no bounds', 'slate')] }),
          analytics: analytics({ sub: '0 req / 0 lim · 200m', load: 0.14, tags: [tag('no bounds', 'slate')] }),
          capPanel: panel(638, 192, 'node-1 capacity (unbounded)', [
            '+ CPU free: 3.65 / 4.00 vCPU',
            '+ RAM used: 2.0 / 8.0 GiB (25%)',
            '# system 1.0 + apps 1.0 GiB',
            '# 0m CPU / 0Mi RAM requested',
          ], { w: 244 }),
          rulePanel: panel(400, 434, 'Unbounded Pods (no CPU or memory rules)', [
            '# 1000m = 1 vCPU; 1Gi = 1024 MiB RAM',
            '+ both Pods share idle CPU and RAM freely at low traffic',
            '! zero scheduling reservations or protection when load spikes',
          ], { w: 580 }),
        },
        {
          req: reqLink(),
          ctl1: kubeCheckout({ style: 'off' }),
          ctl2: kubeAnalytics({ style: 'off' }),
        },
        [{ path: ['req'], kind: 'http', bounce: true, back: 'ack', rate: 1.5 }],
      ),
    },
    {
      short: 'CPU throttle',
      chapter: 'problem',
      title: 'CPU bursts stall under a tight CPU limit',
      body: [
        'First, <code>Analytics</code> runs a heavy report on all 4 vCPUs, and <code>Checkout</code> threads, with no CPU reserved, must fight it for every slice.',
        'To isolate <code>Checkout</code>, an engineer adds <code>limits.cpu: 200m</code> while average load is 150m. Linux enforces CPU quotas every 100 ms CFS period, allowing 20 ms of CPU per period.',
        'Because requests arrive in bursts, <code>Checkout</code> burns its 20 ms budget early and stalls until the next period. This <span class="term">CPU throttling</span> freezes workers mid-request and spikes p99 latency to 380 ms (illustrative).',
      ],
      callout: {
        kind: 'warn',
        text: 'CPU is <b>compressible</b>: hitting a CPU limit never kills a container, it pauses threads until the next 100 ms quota refills.',
      },
      changes: [
        '+ CFS quota throttling (100 ms) panel',
        '− Unbounded Pods (no CPU or memory rules) panel',
        '~ Checkout sets limits.cpu: 200m and suffers CPU throttling',
        '~ Analytics spikes CPU; node-1 capacity updated',
        '~ p99 latency 25 → 380 ms',
        '~ QoS class BestEffort → Burstable',
      ],
      metrics: { restarts: 0, p99: { v: 380, tone: 'bad' }, pressure: 25, qos: 'Burstable' },
      scene: scene(
        {
          storefront: storefront(),
          scheduler: scheduler({ state: 'dim', sub: '200m CPU req' }),
          kubelet: kubelet({ sub: 'enforcing 100ms CFS' }),
          node1: node1(),
          checkout: checkout({ tone: 'amber', state: 'hot', sub: 'lim 200m · avg 150m', load: 0.92, tags: [tag('CFS throttled', 'red')] }),
          analytics: analytics({ sub: 'bursting 3.6 vCPU', load: 0.95, tags: [tag('CPU hog', 'amber')] }),
          capPanel: panel(638, 192, 'node-1 CFS window (100 ms)', [
            '! Checkout cap: 20 ms / 100 ms',
            '! burst needs 60 ms → 80 ms wait',
            '+ RAM used: 2.0 / 8.0 GiB (25%)',
            '# CPU throttles; never kills Pod',
          ], { w: 244 }),
          rulePanel: panel(400, 434, 'CFS quota throttling (100 ms)', [
            '! limits.cpu: 200m caps bursts at 20 ms per 100 ms period',
            '! worker threads sleep 80 ms waiting for quota refill',
            '! p99 latency jumps 25 ms → 380 ms with 0 container restarts',
          ], { w: 580 }),
        },
        {
          req: reqLink({ tone: 'red', label: '380ms', labelAt: 0.45 }),
          ctl1: kubeCheckout({ tone: 'amber', label: '200m cap', labelAt: 0.62 }),
          ctl2: kubeAnalytics({ style: 'off' }),
        },
        [
          { path: ['req'], kind: 'fail', rate: 0.9 },
          { path: ['req'], kind: 'http', bounce: true, back: 'ack', rate: 0.7 },
          { path: ['ctl1'], kind: 'meta', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'OOMKilled',
      chapter: 'problem',
      title: 'Memory leaks hit limits.memory and trigger OOMKilled',
      body: [
        'Next, <code>Analytics</code> gets <code>limits.memory: 1Gi</code> to protect node RAM, then hits a query memory leak.',
        'Unlike CPU, RAM is <b>incompressible</b>: Linux cannot pause a process and wait for freed bytes once an allocation crosses the hard ceiling.',
        'Crossing 1 GiB triggers <span class="term">OOMKilled</span> (exit code 137): Linux kills the container at once, raising Pod restarts to 1 while node RAM hits 31%.',
      ],
      callout: {
        kind: 'tip',
        text: 'Exit code <code>137</code> is <code>128 + 9</code> (<code>SIGKILL</code>): inspect the previous run with <code>kubectl describe pod</code> or <code>kubectl logs --previous</code>.',
      },
      changes: [
        '+ OOMKilled (incompressible RAM) panel',
        '− CFS quota throttling (100 ms) panel',
        '~ Analytics leaks past limits.memory: 1Gi and is OOMKilled (137)',
        '~ Pod restarts 0 → 1',
        '~ Node RAM pressure 25 → 31%',
      ],
      metrics: { restarts: { v: 1, tone: 'bad' }, p99: { v: 380, tone: 'bad' }, pressure: 31, qos: 'Burstable' },
      scene: scene(
        {
          storefront: storefront(),
          scheduler: scheduler({ state: 'dim', sub: '1Gi RAM limit' }),
          kubelet: kubelet({ tone: 'red', sub: 'kernel OOM kill' }),
          node1: node1(),
          checkout: checkout({ tone: 'amber', state: 'hot', sub: 'lim 200m · avg 150m', load: 0.92, tags: [tag('CFS throttled', 'red')] }),
          analytics: analytics({ tone: 'red', state: 'down', sub: 'lim 1Gi · leaked >1Gi', load: 1, tags: [tag('OOMKilled · 137', 'red')] }),
          capPanel: panel(638, 192, 'node-1 RAM on OOM', [
            '+ system:    1.0 GiB',
            '+ Checkout:  0.5 GiB',
            '! Analytics: 1.0 GiB > lim 1Gi',
            '# total: 2.5 / 8.0 GiB (31%)',
          ], { w: 244 }),
          rulePanel: panel(400, 434, 'OOMKilled (incompressible RAM)', [
            '! RAM cannot pause like CPU: exceeding limits.memory kills PID 1',
            '! Linux kernel sends SIGKILL → OOMKilled with exit code 137',
            '# kubelet restarts container cleanly (Pod restarts: 0 → 1)',
          ], { w: 580 }),
        },
        {
          req: reqLink({ tone: 'red', label: '380ms', labelAt: 0.45 }),
          ctl1: kubeCheckout({ tone: 'amber', label: '200m cap', labelAt: 0.62 }),
          ctl2: kubeAnalytics({ style: 'fail', label: 'OOM 137', labelAt: 0.5 }),
        },
        [
          { path: ['req'], kind: 'fail', rate: 0.8 },
          { path: ['ctl1'], kind: 'meta', rate: 0.5 },
          { path: ['ctl2'], kind: 'denied', rate: 1.0 },
        ],
      ),
    },
    {
      short: 'Req vs limit',
      chapter: 'technique',
      title: 'Requests reserve capacity; limits set the ceiling',
      body: [
        'Kubernetes separates sizing into two controls. <span class="term">Resource requests</span> declare the minimum reserved CPU and memory for a container. <code>kube-scheduler</code> sums requests to pick a node, and Linux uses CPU requests to weight contention.',
        '<span class="term">Resource limits</span> declare the hard cgroup ceiling enforced on the node. Hitting a memory limit kills the container.',
        '<code>Checkout</code> gets <code>requests</code> of 1000m CPU and 2Gi memory with <code>limits.memory: 2Gi</code>. Dropping the tight CPU limit lets bursts use idle cores, restoring 25 ms p99 latency.',
      ],
      callout: {
        kind: 'tip',
        text: 'Many teams omit <code>limits.cpu</code> (or size it generously) to prevent CFS throttling, while always setting <code>limits.memory</code> to contain leaks.',
      },
      changes: [
        '+ Requests vs limits (cgroups & placement) panel',
        '− OOMKilled (incompressible RAM) panel',
        '~ kube-scheduler places using 1500m / 2.5Gi summed requests',
        '~ Checkout drops limits.cpu; Analytics redeployed at req 500m/512Mi, lim 3Gi',
        '~ p99 latency 380 → 25 ms',
        '~ Node RAM pressure 31 → 25%',
      ],
      metrics: { restarts: 1, p99: 25, pressure: 25, qos: 'Burstable' },
      scene: scene(
        {
          storefront: storefront(),
          scheduler: scheduler({ sub: 'reserves requests' }),
          kubelet: kubelet({ sub: 'CPU wt + mem cap' }),
          node1: node1(),
          checkout: checkout({ sub: 'req 1000m/2Gi · bursts', load: 0.35, tags: [tag('unthrottled', 'green')] }),
          analytics: analytics({ sub: 'req 500m/512Mi · lim 3Gi', load: 0.25, tags: [tag('fixed · 512Mi', 'violet')] }),
          capPanel: panel(638, 192, 'node-1 reserved vs used', [
            '+ CPU req:  1.50 / 4.00 vCPU',
            '+ RAM req:  2.50 / 8.00 GiB',
            '+ RAM used: 2.00 / 8.00 GiB (25%)',
            '# idle 2.5 vCPU shared cleanly',
          ], { w: 244 }),
          rulePanel: panel(400, 434, 'Requests vs limits (cgroups & placement)', [
            '+ requests: reserved by kube-scheduler + sets Linux CPU weights',
            '! limits: hard node cgroup cap (omit/size CPU high; always set RAM)',
            '+ Checkout bursts across idle cores → p99 drops 380 → 25 ms',
          ], { w: 580 }),
        },
        {
          req: reqLink(),
          sch1: schedCheckout({ label: '1000m/2Gi', labelAt: 0.56 }),
          ctl2: kubeAnalytics({ tone: 'violet', label: 'lim 3Gi', labelAt: 0.5 }),
        },
        [
          { path: ['req'], kind: 'http', bounce: true, back: 'ack', rate: 1.6 },
          { path: ['sch1'], kind: 'meta', rate: 0.5 },
        ],
      ),
    },
    {
      short: 'Pod QoS',
      chapter: 'technique',
      title: 'Kubernetes computes three Pod QoS classes',
      body: [
        'From those fields, Kubernetes computes each Pod’s <span class="term">QoS class</span> (Quality of Service) at admission.',
        '<span class="term">Guaranteed</span> applies when every container sets equal CPU and memory requests and limits (<code>requests == limits</code>). <span class="term">Burstable</span> applies when at least one container sets any request or limit without matching all four.',
        '<span class="term">BestEffort</span> applies when no container sets CPU or memory requests or limits, like Step 1. Harbor Shop sets <code>Checkout</code> and <code>Billing</code> to <code>Guaranteed</code>, leaving <code>Analytics</code> <code>Burstable</code> and <code>Temp-Job</code> <code>BestEffort</code>.',
      ],
      callout: {
        kind: 'insight',
        text: 'You never set <code>qosClass</code> in YAML: Kubernetes derives it from container requests and limits and keeps it immutable for the Pod’s life.',
      },
      changes: [
        '+ Billing (Guaranteed) and Temp-Job (BestEffort) on node-1',
        '+ Pod QoS classes (auto-computed) panel',
        '− node-1 reserved vs used panel',
        '− Requests vs limits (cgroups & placement) panel',
        '~ Checkout sets requests == limits (1000m / 2Gi) → Guaranteed',
        '~ Node RAM pressure 25 → 60%',
        '~ QoS class Burstable → Guaranteed',
      ],
      metrics: { restarts: 1, p99: 25, pressure: 60, qos: 'Guaranteed' },
      scene: scene(
        {
          storefront: storefront(),
          scheduler: scheduler({ sub: 'reserves 4.5Gi RAM' }),
          kubelet: kubelet({ sub: 'cgroups & QoS' }),
          node1: node1({ sub: '4 vCPU · 8 GiB RAM · 60%' }),
          checkout: checkout({ sub: 'req=lim 1000m / 2Gi', load: 0.45, tags: [tag('Guaranteed', 'green')] }),
          billing: billing({ sub: 'req=lim 1000m / 2Gi', load: 0.45, tags: [tag('Guaranteed', 'green')] }),
          analytics: analytics({ sub: 'req 500m/512Mi · lim 3Gi', load: 0.3, tags: [tag('Burstable', 'amber')] }),
          tempJob: tempJob({ sub: '0 req / 0 lim · 300Mi', load: 0.25, tags: [tag('BestEffort', 'slate')] }),
          rulePanel: panel(400, 434, 'Pod QoS classes (auto-computed)', [
            '+ Guaranteed: every container sets requests == limits for CPU and RAM',
            '# Burstable:  at least one CPU or RAM request/limit, not Guaranteed',
            '! BestEffort: zero CPU and RAM requests or limits anywhere',
          ], { w: 590 }),
        },
        {
          req: reqLink(),
          sch1: schedCheckout({ label: 'Guaranteed', labelAt: 0.56 }),
          ctl2: kubeAnalytics({ tone: 'amber', label: 'Burstable', labelAt: 0.5 }),
        },
        [
          { path: ['req'], kind: 'http', bounce: true, back: 'ack', rate: 1.6 },
          { path: ['sch1'], kind: 'meta', rate: 0.45 },
        ],
      ),
    },
    {
      short: 'RAM pressure',
      chapter: 'problem',
      title: 'Node RAM hits 92% and triggers memory pressure',
      body: [
        'A traffic wave fills <code>Checkout</code> and <code>Billing</code> to 2.0 GiB each. Meanwhile, <code>Analytics</code> surges to 1.04 GiB (above its 512 MiB request) and <code>Temp-Job</code> grows to 1.20 GiB.',
        'With 1.12 GiB used by node daemons, total node RAM reaches 7.36 GiB of 8 GiB (92%), leaving 0.64 GiB free. Harbor Shop’s <code>kubelet</code> evicts below 2 GiB free (<code>memory.available<2Gi</code>; the default is <code>100Mi</code>).',
        '<code>kubelet</code> reports <code>MemoryPressure</code>, and the control plane adds the <code>node.kubernetes.io/memory-pressure</code> taint, which keeps new <code>BestEffort</code> Pods off the node. Next, <code>kubelet</code> starts node-pressure eviction.',
      ],
      callout: {
        kind: 'warn',
        text: 'Container OOMKills fire when one container crosses its own <code>limits.memory</code>; node-pressure eviction fires when the whole node runs low on RAM.',
      },
      changes: [
        '+ node-1 memory pressure (7.36 / 8.0 GiB = 92%) panel',
        '− Pod QoS classes (auto-computed) panel',
        '~ Checkout (2.0 GiB), Billing (2.0 GiB), Analytics (1.04 GiB), Temp-Job (1.20 GiB) fill node-1',
        '~ node-1 tainted node.kubernetes.io/memory-pressure',
        '~ Node RAM pressure 60 → 92%',
      ],
      metrics: { restarts: 1, p99: 25, pressure: { v: 92, tone: 'bad' }, qos: 'Guaranteed' },
      scene: scene(
        {
          storefront: storefront(),
          scheduler: scheduler({ tone: 'red', sub: 'RAM pressure taint' }),
          kubelet: kubelet({ tone: 'red', sub: 'available RAM low!' }),
          node1: node1({ tone: 'red', sub: 'memory-pressure · 92% RAM' }),
          checkout: checkout({ sub: 'Guaranteed · uses 2.0Gi', load: 0.85, tags: [tag('within 2Gi req', 'green')] }),
          billing: billing({ sub: 'Guaranteed · uses 2.0Gi', load: 0.85, tags: [tag('within 2Gi req', 'green')] }),
          analytics: analytics({ tone: 'amber', state: 'hot', sub: 'uses 1.04Gi (req 512Mi)', load: 0.9, tags: [tag('0.54Gi over req', 'amber')] }),
          tempJob: tempJob({ tone: 'red', state: 'hot', sub: 'uses 1.20Gi (0 req)', load: 0.9, tags: [tag('BestEffort · over', 'red')] }),
          rulePanel: panel(400, 434, 'node-1 memory pressure (7.36 / 8.0 GiB = 92%)', [
            '! 0.64 GiB free < 2Gi eviction threshold → MemoryPressure',
            '! Checkout 2.0 + Billing 2.0 + sys 1.12 + Analytics 1.04 + Temp-Job 1.20',
            '# kubelet must reclaim RAM before kernel OOM-kills node daemons',
          ], { w: 620 }),
        },
        {
          req: reqLink(),
          ctl2: kubeAnalytics({ tone: 'amber', label: '+0.54Gi', labelAt: 0.5 }),
          ctl3: link('kubelet', 'tempJob', { fromSide: 'r', toSide: 'l', fromShift: 20, mid: 0.9, tone: 'red', label: '0 req', labelAt: 0.72 }),
        },
        [
          { path: ['req'], kind: 'http', bounce: true, back: 'ack', rate: 1.5 },
          { path: ['ctl2'], kind: 'meta', rate: 0.6 },
          { path: ['ctl3'], kind: 'fail', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Evict order',
      chapter: 'solution',
      title: 'kubelet evicts the Pods furthest over their requests first',
      body: [
        'To reclaim RAM, <code>kubelet</code> ranks Pods by whether usage exceeds requests, then Pod priority, then how far above request they run. QoS class is not an input, but it predicts the order.',
        '<code>Temp-Job</code> goes first: 1.20 GiB used against zero requested. Free RAM is then 1.84 GiB, still under 2 GiB, so <code>Analytics</code> (0.54 GiB above its 512 MiB request) goes second.',
        'Evicting both frees 2.24 GiB, dropping node RAM to 64% (5.12 GiB of 8 GiB). <code>Checkout</code> and <code>Billing</code> use no more than they request, so they keep serving.',
      ],
      callout: {
        kind: 'insight',
        text: '<code>Guaranteed</code> Pods can never use more memory than they request, so they always rank behind every Pod that does.',
      },
      changes: [
        '+ kubelet eviction ranking (node-pressure) panel',
        '− node-1 memory pressure (7.36 / 8.0 GiB = 92%) panel',
        '~ Temp-Job evicted first (1.20 GiB over request), Analytics second (0.54 GiB over)',
        '~ Checkout and Billing (Guaranteed) kept safe; node-1 pressure clears',
        '~ Node RAM pressure 92 → 64%',
      ],
      metrics: { restarts: 1, p99: 25, pressure: 64, qos: 'Guaranteed' },
      scene: scene(
        {
          storefront: storefront(),
          scheduler: scheduler({ sub: 'pressure cleared' }),
          kubelet: kubelet({ sub: 'evicts over-request' }),
          node1: node1({ sub: '4 vCPU · 8 GiB RAM · 64%' }),
          checkout: checkout({ sub: 'Guaranteed · uses 2.0Gi', load: 0.7, tags: [tag('Guaranteed · kept', 'green')] }),
          billing: billing({ sub: 'Guaranteed · uses 2.0Gi', load: 0.7, tags: [tag('Guaranteed · kept', 'green')] }),
          analytics: analytics({ tone: 'red', state: 'down', sub: 'Evicted · 0.54Gi over', load: 0, tags: [tag('2nd evicted', 'red')] }),
          tempJob: tempJob({ tone: 'red', state: 'down', sub: 'Evicted · 1.20Gi > 0', load: 0, tags: [tag('1st evicted', 'red')] }),
          rulePanel: panel(400, 434, 'kubelet eviction ranking (node-pressure)', [
            '! 1st: Temp-Job (BestEffort, 1.20 GiB over 0 req)',
            '! 2nd: Analytics (Burstable, +0.54 GiB; free still < 2 GiB)',
            '+ kept: Guaranteed Checkout + Billing (5.12 / 8 GiB = 64%)',
          ], { w: 590 }),
        },
        {
          req: reqLink(),
          ctl2: kubeAnalytics({ style: 'fail', label: '2nd evict', labelAt: 0.5 }),
          ctl3: link('kubelet', 'tempJob', { fromSide: 'r', toSide: 'l', fromShift: 20, mid: 0.9, style: 'fail', label: '1st evict', labelAt: 0.7 }),
        },
        [
          { path: ['req'], kind: 'http', bounce: true, back: 'ack', rate: 1.6 },
          { path: ['ctl3'], kind: 'denied', rate: 0.9 },
          { path: ['ctl2'], kind: 'denied', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Live resize',
      chapter: 'solution',
      title: 'In-place resize grows Checkout without restarting it',
      body: [
        'Checkout traffic climbs again and needs 1500m CPU and 3Gi RAM. Recreating the Pod would drop active shopper connections.',
        'In Kubernetes 1.35+ (GA), <span class="term">in-place resize</span> updates running container resources through the Pod <code>/resize</code> subresource without replacing the Pod.',
        'With the default <code>resizePolicy</code> (<code>restartPolicy: NotRequired</code>), <code>kubelet</code> updates cgroups live. Raising requests and limits together keeps <code>Guaranteed</code> QoS. Connections stay open, and p99 drops to 18 ms (illustrative).',
      ],
      callout: {
        kind: 'tip',
        text: 'Use <code>restartPolicy: RestartContainer</code> inside <code>resizePolicy</code> only for runtimes like a fixed-heap JVM that must reboot to see new memory limits.',
      },
      changes: [
        '+ kube-apiserver (PATCH /resize subresource)',
        '+ Live cgroup resize (K8s 1.35+ GA) panel',
        '+ In-place resize (/resize subresource) panel',
        '− kube-scheduler, Analytics, Temp-Job (evicted)',
        '− kubelet eviction ranking (node-pressure) panel',
        '~ Checkout resized live 1000m/2Gi → 1500m/3Gi (Guaranteed intact)',
        '~ p99 latency 25 → 18 ms',
        '~ Node RAM pressure 64 → 69%',
      ],
      metrics: { restarts: 1, p99: 18, pressure: 69, qos: 'Guaranteed' },
      scene: scene(
        {
          storefront: storefront(),
          apiserver: apiserver(),
          kubelet: kubelet({ sub: 'live cgroup resize' }),
          node1: node1({ sub: '4 vCPU · 8 GiB RAM · 69%' }),
          checkout: checkout({ sub: 'req=lim 1500m / 3Gi', load: 0.6, tags: [tag('live resized · 0 drops', 'green')] }),
          billing: billing({ sub: 'req=lim 1000m / 2Gi', load: 0.55, tags: [tag('Guaranteed · ok', 'green')] }),
          capPanel: panel(504, 250, 'Live cgroup resize (K8s 1.35+ GA)', [
            '+ spec: 1000m/2Gi → 1500m/3Gi',
            '+ restartPolicy: NotRequired',
            '+ RAM: 5.52 / 8.0 GiB (69%)',
          ], { w: 268 }),
          rulePanel: panel(400, 434, 'In-place resize (/resize subresource)', [
            '+ kubectl patch pod checkout --subresource=resize updates spec live',
            '+ kubelet mutates cgroups directly without killing PID 1 or sockets',
            '+ keep requests == limits so immutable Guaranteed QoS stays valid',
          ], { w: 610 }),
        },
        {
          req: reqLink({ label: '18ms', labelAt: 0.45 }),
          apiResize: link('apiserver', 'kubelet', { fromSide: 'b', toSide: 't', label: '/resize', tone: 'blue' }),
          ctl1: kubeCheckout({ tone: 'teal', mid: 0.4, label: 'resize', labelAt: 0.46 }),
        },
        [
          { path: ['req'], kind: 'http', bounce: true, back: 'ack', rate: 1.8 },
          { path: ['apiResize', 'ctl1'], kind: 'meta', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Sizing trap',
      chapter: 'tradeoff',
      title: 'Oversized requests waste nodes; tiny requests starve',
      body: [
        'Choosing requests is a balancing act. Huge <code>requests</code> (like 2000m CPU and 3Gi RAM for a 300m service) block <code>kube-scheduler</code> bin-packing and force extra cloud nodes.',
        'Two oversized Pods claim all 4 vCPUs on paper while 80% of the CPU sits idle, so <code>Analytics</code>, asking for 500m, stays <code>Pending</code>.',
        'Tiny <code>requests</code> create the reverse trap: Pods pack tightly, then starve for CPU shares under load and get evicted first under memory pressure.',
      ],
      callout: {
        kind: 'insight',
        text: 'Size <code>requests</code> from observed steady-state metrics such as p95 CPU and working-set RAM rather than worst-case spikes.',
      },
      changes: [
        '+ kube-scheduler (filters 4/4 vCPU full)',
        '+ Analytics (Pending — 0/1 nodes fit)',
        '+ Reserved vs actual use and Sizing trade-off panels',
        '− kube-apiserver',
        '− Live cgroup resize (K8s 1.35+ GA) panel',
        '− In-place resize (/resize subresource) panel',
        '~ Checkout and Billing oversized to 2000m / 3Gi (80% of CPU idle)',
        '~ Node RAM pressure 69 → 40%',
      ],
      metrics: { restarts: 1, p99: 18, pressure: 40, qos: 'Guaranteed' },
      scene: step9Scene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'What requests, limits, and Pod QoS decide',
      body: [
        `<ul class="takeaways">
          <li><b>Requests vs limits:</b> <code>requests</code> reserve node capacity for <code>kube-scheduler</code> and weight CPU sharing; <code>limits</code> enforce hard node cgroup ceilings.</li>
          <li><b>Compressible CPU vs incompressible RAM:</b> tight <code>limits.cpu</code> triggers 100 ms CFS <b>CPU throttling</b>; crossing <code>limits.memory</code> triggers <b>OOMKilled</b> (exit code <code>137</code>).</li>
          <li><b>Pod QoS classes:</b> <code>Guaranteed</code> (<code>requests == limits</code> on CPU and memory), <code>Burstable</code> (any request or limit), and <code>BestEffort</code> (none).</li>
          <li><b>Eviction order:</b> on <code>node.kubernetes.io/memory-pressure</code>, <code>kubelet</code> evicts Pods using more than they request first, so <code>BestEffort</code> usually goes first and <code>Guaranteed</code> last.</li>
          <li><b>Live resize and sizing:</b> Kubernetes 1.35+ GA <b>in-place resize</b> updates container resources via <code>/resize</code> (<code>restartPolicy: NotRequired</code>) without dropping connections; size requests from real metrics.</li>
        </ul>`,
      ],
      callout: {
        kind: 'next',
        text: 'Next up: <b>Pod Networking, CNI &amp; CoreDNS</b>. How every Pod gets a flat cluster IP and resolves Services without hitting the <code>ndots: 5</code> trap.',
      },
      metrics: { restarts: 1, p99: 18, pressure: 40, qos: 'Guaranteed' },
      scene: step9Scene,
    },
  ],
};
