import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// The cast: Harbor Shop's Storefront Pod, helpers (envoy, fluent-bit), init db-migrate,
// a shared /var/log emptyDir volume, Orders DB, and the Analytics batch Job.
const shoppers = (x, y, o = {}) => box(x, y, 'Shoppers', { icon: 'users', tone: 'slate', sub: 'HTTP clients', ...o });
const ordersDb = (x, y, o = {}) => box(x, y, 'Orders DB', { icon: 'db', tone: 'violet', sub: 'orders store', ...o });
const logSink = (x, y, o = {}) => box(x, y, 'Log Archive', { icon: 'bell', tone: 'pink', sub: 'central logs', ...o });
const volume = (x, y, o = {}) => box(x, y, '/var/log volume', { icon: 'disk', tone: 'teal', sub: 'emptyDir · shared', ...o });
const envoy = (x, y, o = {}) => box(x, y, 'envoy', { icon: 'globe', tone: 'blue', sub: 'sidecar · :443', ...o });
const fluentBit = (x, y, o = {}) => box(x, y, 'fluent-bit', { icon: 'file', tone: 'pink', sub: 'sidecar', ...o });
const storefront = (x, y, o = {}) => box(x, y, 'Storefront', { icon: 'cart', tone: 'orange', sub: 'app · :8080', ...o });

const coScheduleNodes = {
  shoppers: shoppers(68, 222, { sub: 'HTTPS' }),
  node1: zone(396, 114, 456, 150, 'node-1', { tone: 'orange', sub: '10.244.1.0/24 · Pod 1' }),
  pod1: zone(396, 126, 430, 108, 'Pod · storefront-a', { tone: 'blue', sub: '10.244.1.8 · 3 containers' }),
  envoy1: envoy(252, 138, { sub: 'sidecar' }),
  storefront1: storefront(396, 138, { sub: 'app :8080' }),
  fluent1: fluentBit(540, 138, { sub: 'sidecar' }),
  node2: zone(396, 282, 456, 150, 'node-2', { tone: 'orange', sub: '10.244.2.0/24 · Pod 2' }),
  pod2: zone(396, 294, 430, 108, 'Pod · storefront-b', { tone: 'blue', sub: '10.244.2.19 · 3 containers' }),
  envoy2: envoy(252, 306, { sub: 'sidecar' }),
  storefront2: storefront(396, 306, { sub: 'app :8080' }),
  fluent2: fluentBit(540, 306, { sub: 'sidecar' }),
  logSink: logSink(720, 222, { sub: 'central logs' }),
  ordersDbPod: zone(696, 426, 198, 106, 'Pod · orders-db', { tone: 'violet', sub: 'separate' }),
  ordersDb: ordersDb(696, 436, { sub: 'own Pod & scale' }),
  tradePanel: panel(375, 426, 'Co-scheduling trade-off', [
    '+ scale Storefront → sidecars scale 1:1',
    '! cannot split Pod across node-1/node-2',
    '# keep unrelated services in own Pods',
  ], { w: 365 }),
};

const coScheduleLinks = {
  req1: link('shoppers', 'envoy1', { fromSide: 'r', toSide: 'l', fromShift: -10, label: 'HTTPS', tone: 'blue', labelAt: 0.45 }),
  req2: link('shoppers', 'envoy2', { fromSide: 'r', toSide: 'l', fromShift: 10, tone: 'blue' }),
  loc1: link('envoy1', 'storefront1', { fromSide: 'r', toSide: 'l', tone: 'blue' }),
  log1: link('storefront1', 'fluent1', { fromSide: 'r', toSide: 'l', tone: 'pink' }),
  loc2: link('envoy2', 'storefront2', { fromSide: 'r', toSide: 'l', tone: 'blue' }),
  log2: link('storefront2', 'fluent2', { fromSide: 'r', toSide: 'l', tone: 'pink' }),
  ship1: link('fluent1', 'logSink', { fromSide: 'r', toSide: 'l', toShift: -10, tone: 'pink' }),
  ship2: link('fluent2', 'logSink', { fromSide: 'r', toSide: 'l', toShift: 10, label: 'logs', tone: 'pink', labelAt: 0.78 }),
};

const coScheduleFlows = [
  { path: ['req1', 'loc1'], kind: 'http', bounce: true, back: 'ack', rate: 0.9 },
  { path: ['req2', 'loc2'], kind: 'http', bounce: true, back: 'ack', rate: 0.9 },
  { path: ['log1', 'ship1'], kind: 'record', rate: 0.7 },
  { path: ['log2', 'ship2'], kind: 'record', rate: 0.7 },
];

export default {
  id: 'pods-containers',
  title: 'Pods, Containers & Sidecars',
  summary: 'How containers share a Pod sandbox, order startup with initContainers, and exit cleanly as native sidecars.',
  minutes: 10,
  level: 'beginner',
  metrics: [
    { key: 'containers', label: 'Pod containers' },
    { key: 'ips', label: 'Shared IPs' },
    { key: 'sidecar', label: 'Sidecar ready' },
    { key: 'exits', label: 'Job exits cleanly' },
  ],
  legend: [
    ['http', 'HTTPS / HTTP traffic'],
    ['ack', 'response'],
    ['record', 'log stream'],
    ['query', 'DB migration'],
    ['fail', 'error / blocked'],
  ],
  goals: [
    { text: 'Why Kubernetes schedules Pods instead of bare containers', step: 1 },
    { text: 'How a Pod shares one network namespace and volumes across containers', step: 4 },
    { text: 'How initContainers run sequentially to exit 0 before main containers start', step: 6 },
    { text: 'How native sidecars start first and let batch Jobs finish cleanly', step: 8 },
    { text: 'Why co-scheduling forces containers in a Pod to scale on the same node', step: 9 },
  ],
  quiz: [
    {
      q: 'Harbor Shop runs <code>Storefront</code> on port <code>8080</code> and needs <code>envoy</code> for TLS and <code>fluent-bit</code> to read <code>/var/log</code>. Why put them as separate containers in one Pod?',
      options: [
        'Kubernetes schedules each container onto its own node automatically',
        'They share localhost and /var/log while keeping images independent',
        'Combining them into one Dockerfile lets each restart on its own',
      ],
      answer: 1,
      why: 'A <b>Pod sandbox</b> shares one <b>network namespace</b> (<code>localhost</code>) and mounted <b>volumes</b> across its containers while keeping each image and restart independent. Separate Pods lose <code>localhost</code> and disk sharing, while one Dockerfile couples every upgrade.',
    },
    {
      q: '<code>Storefront</code> enters <code>CrashLoopBackOff</code> on boot because <code>Orders DB</code> schema v2 is not ready yet. How does an <code>initContainer</code> fix this?',
      options: [
        'It runs in parallel and retries until Storefront connects to DB',
        'It pauses liveness probes while Storefront runs the migration',
        'It runs to exit 0 sequentially before any main container starts',
      ],
      answer: 2,
      why: 'Regular <code>initContainers</code> execute one after another and must reach <code>exit 0</code> before <code>kubelet</code> starts any container in <code>spec.containers</code>. Putting setup in regular <code>containers</code> launches everything concurrently and keeps the startup race.',
    },
    {
      q: 'A nightly <code>analytics-export</code> <code>Job</code> finishes with <code>exit 0</code>, yet the Pod stays <code>Running</code> forever. What caused the hang, and how do native sidecars fix it?',
      options: [
        'A regular sidecar stayed alive; move it to initContainers with restartPolicy: Always',
        'The Job controller kept polling emptyDir; remove the shared volume from the Pod',
        'kubelet waits for all initContainers to exit 0 after main containers finish work',
      ],
      answer: 0,
      why: 'A helper in regular <code>spec.containers</code> keeps running after <code>analytics-export</code> finishes, so the <code>Job</code> Pod never completes. Defining it as a <b>native sidecar</b> (<code>initContainers</code> with <code>restartPolicy: Always</code>, GA in 1.33+) lets <code>kubelet</code> stop it once main containers finish.',
    },
    {
      q: 'Harbor Shop puts <code>Orders DB</code> inside the <code>Storefront</code> Pod so queries use <code>localhost</code>. Why does this backfire when <code>Storefront</code> scales to four replicas?',
      options: [
        'Pods share one CPU limit, so four replicas starve Orders DB of disk',
        'Each Storefront Pod brings its own co-scheduled copy of Orders DB',
        'Kubernetes forbids scaling any Pod with more than one container',
      ],
      answer: 1,
      why: 'Because Kubernetes <b>co-schedules</b> all containers in a Pod as one unit, scaling <code>Storefront</code> to four Pods creates four separate <code>Orders DB</code> containers. Keep independent services in separate Pods behind a Service.',
    },
  ],
  steps: [
    {
      short: 'One Pod',
      chapter: 'setup',
      title: 'Kubernetes schedules Pods, not bare containers',
      body: [
        'Harbor Shop’s <code>Storefront</code> web app runs inside a single-container Pod on <code>node-1</code> at <code>10.244.1.8</code>. Kubernetes never schedules a bare container onto a node directly.',
        'Instead, <code>kube-scheduler</code> places a <b>Pod</b>: an execution envelope that can hold one container or several tightly coupled ones. Right now <code>Storefront</code> is alone, serving HTTP and querying <code>Orders DB</code>.',
      ],
      callout: {
        kind: 'insight',
        text: 'Most workloads start with one container per Pod. Extra containers only belong inside the same Pod when they must share its network or local files.',
      },
      metrics: { containers: 1, ips: 1, sidecar: null, exits: null },
      scene: scene(
        {
          shoppers: shoppers(76, 190),
          pod: zone(385, 195, 380, 220, 'Pod · storefront-7b9d', { tone: 'blue', sub: '10.244.1.8 · node-1' }),
          storefront: storefront(385, 190, { sub: '1 container · :8080', tags: [tag('Running', 'green')] }),
          ordersDb: ordersDb(712, 190),
          infoPanel: panel(385, 415, 'Pod boundary (smallest unit)', [
            '+ 1 Pod = 1 IP (10.244.1.8)',
            '+ wraps 1 or more containers',
            '# kube-scheduler places whole Pods',
          ], { w: 340 }),
        },
        {
          req: link('shoppers', 'storefront', { label: 'HTTP', tone: 'blue' }),
          dbLink: link('storefront', 'ordersDb', { label: 'SQL', tone: 'violet' }),
        },
        [{ path: ['req', 'dbLink'], kind: 'http', bounce: true, back: 'ack', rate: 1.0 }],
      ),
    },
    {
      short: 'Fat image',
      chapter: 'problem',
      title: 'Cramming helpers into one image couples everything',
      body: [
        'Harbor Shop needs TLS termination (<code>envoy</code>) and log shipping (<code>fluent-bit</code>) for <code>Storefront</code>. Packing all three binaries into one Docker image leaves just one big container.',
        'Now upgrading <code>envoy</code> forces rebuilding and restarting <code>Storefront</code> too. All three processes also share one container lifecycle (PID 1), so a <code>fluent-bit</code> crash can take the whole container down.',
      ],
      callout: {
        kind: 'warn',
        text: 'Containers work best with one main process per image. Bundling unrelated daemons entangles releases, logs, and memory limits.',
      },
      changes: [
        '~ Storefront container packs envoy and fluent-bit into one image',
        '+ Dockerfile (all-in-one anti-pattern) panel',
        '− Pod boundary (smallest unit) panel',
        '~ Sidecar ready set to coupled',
      ],
      metrics: { containers: 1, ips: 1, sidecar: { v: 'coupled', tone: 'bad' }, exits: null },
      scene: scene(
        {
          shoppers: shoppers(76, 190, { sub: 'HTTPS clients' }),
          pod: zone(385, 195, 380, 220, 'Pod · storefront-7b9d', { tone: 'red', sub: '10.244.1.8 · 1 fat image' }),
          storefront: storefront(385, 190, {
            label: 'Storefront + envoy + fluent-bit',
            tone: 'red',
            state: 'hot',
            sub: '1 container · shared PID 1',
            tags: [tag('rebuild all on update', 'red')],
          }),
          ordersDb: ordersDb(712, 190),
          fatPanel: panel(385, 415, 'Dockerfile (all-in-one anti-pattern)', [
            '! envoy upgrade restarts Storefront',
            '! fluent-bit crash kills container',
            '! 1 process supervisor as PID 1',
          ], { w: 340 }),
        },
        {
          req: link('shoppers', 'storefront', { label: 'HTTPS', tone: 'blue' }),
          dbLink: link('storefront', 'ordersDb', { label: 'SQL', tone: 'violet' }),
        },
        [{ path: ['req', 'dbLink'], kind: 'http', bounce: true, back: 'ack', rate: 0.9 }],
      ),
    },
    {
      short: 'Split Pods',
      chapter: 'problem',
      title: 'Separate Pods lose localhost and shared disk',
      body: [
        'Splitting <code>envoy</code>, <code>Storefront</code>, and <code>fluent-bit</code> into separate Pods restores clean images, yet breaks how they work together. The scheduler can place them on different nodes with separate Pod IPs.',
        'Here <code>envoy</code> lands on <code>node-1</code> (<code>10.244.1.8</code>) while <code>Storefront</code> lands on <code>node-2</code> (<code>10.244.2.14</code>). Proxy calls lose <code>localhost</code> and traverse the node network unencrypted, while <code>fluent-bit</code> cannot read <code>Storefront</code>’s local <code>/var/log</code> files.',
      ],
      callout: {
        kind: 'warn',
        text: 'By default, each Pod has its own IP and isolated disks. Separate Pods cannot share Pod <code>localhost</code> sockets or an <code>emptyDir</code> scratch disk.',
      },
      changes: [
        '+ node-1 and envoy Pod (10.244.1.8)',
        '+ node-2 and Storefront Pod (10.244.2.14)',
        '+ fluent-bit Pod (10.244.3.5, no /var/log access)',
        '− Unified Pod · storefront-7b9d',
        '+ Why separate Pods fail helpers panel',
        '− Dockerfile (all-in-one anti-pattern) panel',
        '~ Shared IPs 1 → 3',
        '~ Sidecar ready coupled → remote',
      ],
      metrics: { containers: 1, ips: { v: 3, tone: 'warn' }, sidecar: { v: 'remote', tone: 'bad' }, exits: null },
      scene: scene(
        {
          shoppers: shoppers(68, 114, { sub: 'HTTPS' }),
          node1: zone(320, 96, 290, 136, 'node-1', { tone: 'slate', sub: '10.244.1.0/24' }),
          envoyPod: zone(320, 108, 250, 92, 'Pod · envoy-4k2p', { tone: 'blue', sub: '10.244.1.8' }),
          envoy: envoy(320, 120, { sub: 'TLS proxy · :443' }),
          node2: zone(320, 288, 304, 168, 'node-2', { tone: 'slate', sub: '10.244.2.0/24' }),
          storefrontPod: zone(320, 298, 276, 126, 'Pod · storefront-7b9d', { tone: 'orange', sub: '10.244.2.14' }),
          storefront: storefront(320, 294, { sub: 'app :8080 · /var/log', tags: [tag('disk isolated', 'red')] }),
          fluentPod: zone(686, 114, 224, 112, 'Pod · fluent-bit', { tone: 'red', sub: '10.244.3.5' }),
          fluentBit: fluentBit(686, 126, { tone: 'red', state: 'down', sub: 'no /var/log access' }),
          ordersDb: ordersDb(686, 294),
          splitPanel: panel(400, 434, 'Why separate Pods fail helpers', [
            '! 3 Pod IPs instead of 1 shared IP',
            '! envoy → Storefront hops across nodes',
            '! fluent-bit cannot read /var/log',
          ], { w: 350 }),
        },
        {
          req: link('shoppers', 'envoy', { fromSide: 'r', toSide: 'l', label: 'HTTPS', tone: 'blue' }),
          hop: link('envoy', 'storefront', { fromSide: 'b', toSide: 't', fromShift: 38, toShift: 38, label: 'cross-node', labelAt: 0.31, tone: 'red', style: 'dashed' }),
          logFail: link('storefront', 'fluentBit', { fromSide: 'r', toSide: 'l', fromShift: -10, style: 'fail', label: 'no /var/log', mid: 0.56, labelAt: 0.67 }),
          dbLink: link('storefront', 'ordersDb', { fromSide: 'r', toSide: 'l', fromShift: 10, label: 'SQL', tone: 'violet', labelAt: 0.58 }),
        },
        [
          { path: ['req', 'hop', 'dbLink'], kind: 'http', bounce: true, back: 'ack', rate: 0.9 },
          { path: ['logFail'], kind: 'fail', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'Pod sandbox',
      chapter: 'solution',
      title: 'A Pod shares one network namespace and volumes',
      body: [
        'Wrapping <code>envoy</code> and <code>Storefront</code> inside one <span class="term">Pod sandbox</span> shares one Linux <span class="term">network namespace</span> (<code>10.244.1.8</code> and <code>localhost</code>). Containers can also share mounted <span class="term">volumes</span> such as an <code>emptyDir</code> disk at <code>/var/log</code>.',
        'Running a helper like <code>envoy</code> beside the main app in one Pod is the <span class="term">sidecar</span> pattern. Both run in regular <code>spec.containers</code>, keeping separate images and cgroup limits with no startup order yet.',
      ],
      callout: {
        kind: 'tip',
        text: 'Containers in a Pod also share an IPC namespace. Each keeps its own root filesystem, cgroups, and PID namespace unless <code>shareProcessNamespace: true</code> is set.',
      },
      changes: [
        '+ Pod · storefront-7b9d sandbox (10.244.1.8)',
        '+ /var/log volume (emptyDir)',
        '− Pod · envoy-4k2p and node-1',
        '− Pod · storefront-7b9d and node-2',
        '− Pod · fluent-bit',
        '+ Inside one Pod sandbox panel',
        '− Why separate Pods fail helpers panel',
        '~ Pod containers 1 → 2',
        '~ Shared IPs 3 → 1',
        '~ Sidecar ready remote → unordered',
      ],
      metrics: { containers: 2, ips: { v: 1, tone: 'good' }, sidecar: { v: 'unordered', tone: 'warn' }, exits: null },
      scene: scene(
        {
          shoppers: shoppers(68, 148, { sub: 'HTTPS' }),
          pod: zone(362, 200, 404, 260, 'Pod · storefront-7b9d', { tone: 'blue', sub: '10.244.1.8 · node-1' }),
          envoy: envoy(250, 148, { sub: 'sidecar · :443' }),
          storefront: storefront(466, 148, { sub: 'app · :8080' }),
          vol: volume(362, 272),
          ordersDb: ordersDb(716, 148),
          sandboxPanel: panel(362, 418, 'Inside one Pod sandbox', [
            '+ 1 network ns: localhost:8080',
            '+ shared emptyDir volume (/var/log)',
            '+ separate images & CPU/RAM limits',
          ], { w: 350 }),
        },
        {
          req: link('shoppers', 'envoy', { label: 'HTTPS', tone: 'blue' }),
          local: link('envoy', 'storefront', { label: 'localhost', tone: 'blue' }),
          envoyLog: link('envoy', 'vol', { fromSide: 'b', toSide: 't', toShift: -30, label: 'logs', tone: 'teal' }),
          writeLog: link('storefront', 'vol', { fromSide: 'b', toSide: 't', toShift: 30, label: 'logs', tone: 'teal' }),
          dbLink: link('storefront', 'ordersDb', { label: 'SQL', tone: 'violet' }),
        },
        [
          { path: ['req', 'local', 'dbLink'], kind: 'http', bounce: true, back: 'ack', rate: 1.0 },
          { path: ['envoyLog'], kind: 'record', rate: 0.5 },
          { path: ['writeLog'], kind: 'record', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Startup race',
      chapter: 'problem',
      title: 'App containers race ahead before DB schema is ready',
      body: [
        'Harbor Shop deploys an update needing schema v2 in <code>Orders DB</code>. Even if you add a migration container to <code>spec.containers</code>, Kubernetes starts all entries concurrently, so <code>Storefront</code> boots first.',
        'Its first query fails and the process exits non-zero. <code>kubelet</code> restarts it with exponential delay (10 s, 20 s, 40 s… up to 5 min), leaving the container stuck in <span class="term">CrashLoopBackOff</span>.',
      ],
      callout: {
        kind: 'warn',
        text: 'Putting a migration script inside regular <code>spec.containers</code> does not fix the race: regular containers launch in parallel with no startup ordering.',
      },
      changes: [
        '~ Storefront enters CrashLoopBackOff (exit 1)',
        '~ Orders DB marked as needs schema v2',
        '+ CrashLoopBackOff (concurrent start) panel',
        '− Inside one Pod sandbox panel',
      ],
      metrics: { containers: 2, ips: 1, sidecar: { v: 'unordered', tone: 'warn' }, exits: null },
      scene: scene(
        {
          shoppers: shoppers(68, 148, { sub: 'HTTPS', state: 'dim' }),
          pod: zone(362, 200, 404, 260, 'Pod · storefront-7b9d', { tone: 'red', sub: '10.244.1.8 · CrashLoopBackOff' }),
          envoy: envoy(250, 148, { sub: 'sidecar · :443', state: 'dim' }),
          storefront: storefront(466, 148, { tone: 'red', state: 'down', sub: 'CrashLoopBackOff', tags: [tag('exit 1', 'red')] }),
          vol: volume(362, 272, { state: 'dim' }),
          ordersDb: ordersDb(716, 148, { tone: 'amber', sub: 'needs schema v2', tags: [tag('not migrated', 'amber')] }),
          racePanel: panel(362, 418, 'CrashLoopBackOff (concurrent start)', [
            '! containers[] start in parallel',
            '! Storefront queries missing column',
            '! kubelet backs off: 10s → 20s → 40s',
          ], { w: 350 }),
        },
        {
          req: link('shoppers', 'envoy', { style: 'off' }),
          local: link('envoy', 'storefront', { style: 'off' }),
          dbLink: link('storefront', 'ordersDb', { style: 'fail', label: 'err', labelAt: 0.78 }),
        },
        [{ path: ['dbLink'], kind: 'fail', rate: 0.9 }],
      ),
    },
    {
      short: 'Init order',
      chapter: 'solution',
      title: 'initContainers run to exit 0 before main apps start',
      body: [
        'Harbor Shop adds <code>db-migrate</code> as an <span class="term">init container</span> under <code>spec.initContainers</code>. Kubernetes runs regular init containers sequentially, one at a time, and waits until each exits with code <code>0</code>.',
        'Only after <code>db-migrate</code> finishes schema v2 and exits <code>0</code> does <code>kubelet</code> launch <code>envoy</code> and <code>Storefront</code>. Now all three Pod containers start in the right order, and requests succeed.',
      ],
      callout: {
        kind: 'tip',
        text: 'If a regular <code>initContainer</code> exits non-zero, <code>kubelet</code> retries it until it succeeds (unless Pod <code>restartPolicy</code> is <code>Never</code>) and keeps main containers paused.',
      },
      changes: [
        '+ db-migrate initContainer (runs 1st → exit 0)',
        '~ Storefront recovers to Running (2nd)',
        '~ Orders DB schema v2 ready',
        '+ spec.initContainers (sequential) panel',
        '− CrashLoopBackOff (concurrent start) panel',
        '~ Pod containers 2 → 3',
        '~ Sidecar ready unordered → after init',
      ],
      metrics: { containers: 3, ips: 1, sidecar: 'after init', exits: null },
      scene: scene(
        {
          shoppers: shoppers(68, 148, { sub: 'HTTPS' }),
          pod: zone(362, 200, 404, 260, 'Pod · storefront-7b9d', { tone: 'blue', sub: '10.244.1.8 · init → main' }),
          envoy: envoy(250, 148, { sub: '2nd · :443' }),
          storefront: storefront(466, 148, { sub: '2nd · Running' }),
          vol: volume(250, 272, { sub: 'emptyDir' }),
          init: box(466, 272, 'db-migrate', { icon: 'gear', tone: 'teal', sub: 'init · exit 0' }),
          ordersDb: ordersDb(716, 148, { sub: 'schema v2 · ready' }),
          initPanel: panel(362, 418, 'spec.initContainers (sequential)', [
            '1. db-migrate runs → applies schema v2',
            '+ 2. exits 0 (blocks main apps until ok)',
            '3. envoy & Storefront start cleanly',
          ], { w: 350 }),
        },
        {
          req: link('shoppers', 'envoy', { label: 'HTTPS', tone: 'blue' }),
          local: link('envoy', 'storefront', { label: 'localhost', tone: 'blue' }),
          envoyLog: link('envoy', 'vol', { fromSide: 'b', toSide: 't', toShift: -28, label: 'logs', tone: 'teal' }),
          writeLog: link('storefront', 'vol', { fromSide: 'b', toSide: 't', toShift: 28, label: 'logs', tone: 'teal' }),
          dbLink: link('storefront', 'ordersDb', { label: 'SQL', tone: 'violet' }),
          migLink: link('init', 'ordersDb', { fromSide: 'r', toSide: 'b', label: '1. migrate', tone: 'teal', labelAt: 0.36 }),
        },
        [
          { path: ['migLink'], kind: 'query', rate: 0.5 },
          { path: ['req', 'local', 'dbLink'], kind: 'http', bounce: true, back: 'ack', rate: 0.9 },
          { path: ['envoyLog'], kind: 'record', rate: 0.4 },
          { path: ['writeLog'], kind: 'record', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'Job hangs',
      chapter: 'problem',
      title: 'A regular sidecar blocks a batch Job from finishing',
      body: [
        'Next, Harbor Shop runs a nightly <code>analytics-export</code> inside a <code>batch/v1</code> <span class="term">Job</span>, a finite workload meant to finish and exit. Suppose <code>fluent-bit</code> sits beside it in regular <code>spec.containers</code>.',
        '<code>analytics-export</code> finishes its export and exits <code>0</code>, yet the Pod never marks <code>Completed</code>. Because <code>fluent-bit</code> keeps tailing forever, Kubernetes considers the Pod still running and the Job hangs.',
      ],
      callout: {
        kind: 'warn',
        text: 'Putting a long-lived helper in regular <code>spec.containers</code> also breaks startup ordering and forces ugly PID-file kill scripts on batch Jobs.',
      },
      changes: [
        '+ Job loop (batch/v1) and Log Archive',
        '+ analytics-export (containers[0], exit 0) & fluent-bit (containers[1])',
        '− Shoppers, Storefront, envoy, db-migrate, Orders DB',
        '+ Legacy sidecar trap in Jobs panel',
        '− spec.initContainers (sequential) panel',
        '~ Pod containers 3 → 2',
        '~ Sidecar ready after init → never exits',
        '~ Job exits cleanly set to hung',
      ],
      metrics: { containers: 2, ips: 1, sidecar: { v: 'never exits', tone: 'bad' }, exits: { v: 'hung', tone: 'bad' } },
      scene: scene(
        {
          jobCtrl: box(68, 148, 'Job loop', { icon: 'controller', tone: 'blue', sub: 'batch/v1' }),
          pod: zone(395, 200, 416, 260, 'Job Pod · analytics-export-9m2x', { tone: 'red', sub: 'Running (never completes)' }),
          analytics: box(282, 148, 'analytics-export', { icon: 'chart', tone: 'slate', sub: 'containers[0] · exit 0' }),
          fluentBit: fluentBit(514, 148, { tone: 'red', state: 'hot', sub: 'containers[1] · up' }),
          vol: volume(395, 272, { sub: 'emptyDir' }),
          logSink: logSink(720, 148),
          hungPanel: panel(395, 418, 'Legacy sidecar trap in Jobs', [
            '+ analytics-export finishes (exit 0)',
            '! fluent-bit in containers[] stays up',
            '! Pod stays Running forever (hung)',
          ], { w: 355 }),
        },
        {
          watchJob: link('jobCtrl', 'pod', { fromSide: 'r', toSide: 'l', label: 'stuck', tone: 'red', style: 'dashed' }),
          writeLog: link('analytics', 'vol', { fromSide: 'b', toSide: 't', toShift: -28, style: 'off', tone: 'slate' }),
          tailLog: link('vol', 'fluentBit', { fromSide: 't', fromShift: 28, toSide: 'b', label: 'tail', tone: 'pink' }),
          ship: link('fluentBit', 'logSink', { label: 'logs', tone: 'pink' }),
        },
        [{ path: ['tailLog', 'ship'], kind: 'record', rate: 0.7 }],
      ),
    },
    {
      short: 'Native GA',
      chapter: 'solution',
      title: 'Native sidecars start first and stop last',
      body: [
        'In Kubernetes 1.33+, <span class="term">native sidecars</span> are GA: place <code>fluent-bit</code> inside <code>spec.initContainers</code> with <code>restartPolicy: Always</code>. That tells <code>kubelet</code> to run it for the Pod’s life, not exit before main containers start.',
        'It starts first and passes its <code>startupProbe</code> (if set) before <code>analytics-export</code> (or <code>Storefront</code>) runs. It restarts independently if it crashes, and stops after main containers exit so the Job finishes cleanly.',
      ],
      callout: {
        kind: 'insight',
        text: 'If you have multiple native sidecars, <code>kubelet</code> starts them in order and stops them in reverse order after every main container has stopped.',
      },
      changes: [
        '~ fluent-bit moved to initContainers with restartPolicy: Always',
        '~ Job Pod reaches Completed cleanly',
        '+ Native sidecar (K8s 1.33+ GA) panel',
        '− Legacy sidecar trap in Jobs panel',
        '~ Sidecar ready never exits → native GA',
        '~ Job exits cleanly hung → clean',
      ],
      metrics: { containers: 2, ips: 1, sidecar: { v: 'native GA', tone: 'good' }, exits: { v: 'clean', tone: 'good' } },
      scene: scene(
        {
          jobCtrl: box(68, 148, 'Job loop', { icon: 'controller', tone: 'blue', sub: 'batch/v1' }),
          pod: zone(395, 200, 416, 260, 'Job Pod · analytics-export-9m2x', { tone: 'green', sub: 'Completed · clean exit' }),
          analytics: box(282, 148, 'analytics-export', { icon: 'chart', tone: 'violet', sub: 'main · 2nd, exit 0' }),
          fluentBit: fluentBit(514, 148, { sub: 'init · Always' }),
          vol: volume(395, 272, { sub: 'emptyDir · flushed' }),
          logSink: logSink(720, 148, { sub: 'all logs shipped' }),
          nativePanel: panel(395, 418, 'Native sidecar (K8s 1.33+ GA)', [
            '> initContainers: restartPolicy: Always',
            '+ starts 1st, restarts independently',
            '+ stops AFTER main exits → Job Completed',
          ], { w: 365 }),
        },
        {
          watchJob: link('jobCtrl', 'pod', { fromSide: 'r', toSide: 'l', label: 'done', tone: 'green' }),
          readyOrder: link('fluentBit', 'analytics', { fromSide: 'l', toSide: 'r', label: 'ready 1st', tone: 'teal' }),
          writeLog: link('analytics', 'vol', { fromSide: 'b', toSide: 't', toShift: -28, label: 'write', tone: 'violet' }),
          tailLog: link('vol', 'fluentBit', { fromSide: 't', fromShift: 28, toSide: 'b', label: 'flush', tone: 'pink' }),
          ship: link('fluentBit', 'logSink', { label: 'logs', tone: 'pink' }),
        },
        [
          { path: ['writeLog', 'tailLog', 'ship'], kind: 'record', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Co-schedule',
      chapter: 'tradeoff',
      title: 'Containers in a Pod always scale and land together',
      body: [
        'Returning to <code>Storefront</code> with both <code>envoy</code> and <code>fluent-bit</code> as native sidecars shows the core Pod trade-off: <span class="term">co-scheduling</span>. Every container in a Pod always runs on the same node and scales as one unit.',
        'You cannot place <code>Storefront</code> on <code>node-1</code> and <code>envoy</code> on <code>node-2</code>, nor scale <code>Storefront</code> to two replicas without running two copies of every sidecar. Keep unrelated services like <code>Orders DB</code> in separate Pods.',
      ],
      callout: {
        kind: 'insight',
        text: 'Ask before adding a sidecar whether it must scale 1:1 with the app on one node. If not, use a separate Deployment or per-node DaemonSet.',
      },
      changes: [
        '+ node-1 & node-2 hosting 2 Storefront Pods (3 containers each)',
        '+ Pod · orders-db (scaled independently)',
        '+ Shoppers sending HTTPS to both Pods',
        '− Job loop, analytics-export, Job fluent-bit, /var/log volume',
        '+ Co-scheduling trade-off panel',
        '− Native sidecar (K8s 1.33+ GA) panel',
        '~ Pod containers 2 → 3',
      ],
      metrics: { containers: 3, ips: 1, sidecar: { v: 'native GA', tone: 'good' }, exits: { v: 'clean', tone: 'good' } },
      scene: scene(coScheduleNodes, coScheduleLinks, coScheduleFlows),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'What Pods, initContainers, and native sidecars solve',
      body: [
        `<ul class="takeaways">
          <li>A <b>Pod sandbox</b> shares one <b>network</b> and <b>IPC namespace</b> (<code>localhost</code>, one IP) and mounted <b>volumes</b> (<code>emptyDir</code>).</li>
          <li>Multi-container Pods isolate images and resource limits unlike cramming processes into one container.</li>
          <li>Regular <b>initContainers</b> run sequentially to <code>exit 0</code> before main apps start, preventing startup races.</li>
          <li><b>Native sidecars</b> (<code>restartPolicy: Always</code>, GA in K8s 1.33+) start first, restart on failure, and stop last so <b>Jobs</b> exit cleanly.</li>
          <li><b>Co-scheduling</b> puts all Pod containers on one node to scale 1:1; keep separate services in separate Pods.</li>
        </ul>`,
      ],
      callout: {
        kind: 'next',
        text: 'Next up: <b>Namespaces, Labels &amp; Selectors</b>. How teams isolate API names across environments and wire Services to rotating Pods.',
      },
      metrics: { containers: 3, ips: 1, sidecar: { v: 'native GA', tone: 'good' }, exits: { v: 'clean', tone: 'good' } },
      scene: scene(coScheduleNodes, coScheduleLinks, coScheduleFlows),
    },
  ],
};
