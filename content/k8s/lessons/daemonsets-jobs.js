import { box, log, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// The cast: Harbor Shop's cluster nodes, fluent-bit log agents, Log Archive,
// invoice batch Pods, Orders DB, and Billing. Every step updates only what differs.
const appPod = (x, y, name, icon, tone, o = {}) =>
  box(x, y, name, { icon, tone, sub: 'writes logs', w: 132, h: 46, ...o });
const fluentBit = (x, y, o = {}) =>
  box(x, y, 'fluent-bit', { icon: 'file', tone: 'pink', sub: '1/node · ok', w: 136, h: 48, ...o });
const logArchive = (sub, o = {}) =>
  box(126, 432, 'Log Archive', { icon: 'bell', tone: 'pink', sub, w: 164, h: 52, ...o });

const dsCtrl = (sub, o = {}) =>
  box(264, 42, 'DaemonSet · fluent-bit', { icon: 'controller', tone: 'blue', sub, w: 236, h: 48, ...o });
const scheduler = (sub, o = {}) =>
  box(590, 42, 'kube-scheduler', { icon: 'filter', tone: 'teal', sub, w: 204, h: 48, ...o });

const ordersDb = (y, sub, o = {}) =>
  box(714, y, 'Orders DB', { icon: 'db', tone: 'violet', sub, w: 152, h: 54, ...o });
const billing = (y, sub, o = {}) =>
  box(714, y, 'Billing', { icon: 'card', tone: 'green', sub, w: 152, h: 54, ...o });

const step9Scene = scene(
  {
    cronCtrl: box(92, 188, 'CronJob', {
      icon: 'clock',
      tone: 'green',
      sub: '0 * * * * · Forbid',
      w: 160,
      h: 56,
      tags: [tag('no overlap', 'green')],
    }),
    jobRun: box(294, 122, 'Job · 02:00', { icon: 'controller', tone: 'green', sub: 'sole active Job', w: 144, h: 54 }),
    jobPod: box(480, 122, 'Pod · 02:00', { icon: 'chart', tone: 'green', sub: '1 active · ok', w: 146, h: 54 }),
    jobRun2: box(294, 254, '03:00 held', {
      icon: 'clock',
      tone: 'slate',
      state: 'dim',
      sub: 'starts at 03:10',
      w: 148,
      h: 54,
    }),
    ordersDb: ordersDb(122, 'read once'),
    billing: billing(254, 'no double-bill', { tags: [tag('safe · 1 active', 'green')] }),
    cronSafePanel: panel(400, 418, 'CronJob safety & history defaults', [
      '+ Forbid: hold 03:00 | Replace: cancel 02:00, start 03:00',
      '> startingDeadlineSeconds: drop ticks too late to start',
      '# history defaults: successful 3 · failed 1',
    ], { w: 560 }),
  },
  {
    spawns: link('cronCtrl', 'jobRun', { fromSide: 'r', toSide: 'l', fromShift: -10, label: '02:00', labelAt: 0.75, tone: 'green' }),
    spawns2: link('cronCtrl', 'jobRun2', { fromSide: 'r', toSide: 'l', fromShift: 10, style: 'off', label: 'held', labelAt: 0.75, tone: 'slate' }),
    creates: link('jobRun', 'jobPod', { tone: 'green' }),
    read1: link('jobPod', 'ordersDb', { fromSide: 'r', toSide: 'l', label: 'reads', tone: 'violet' }),
    bill1: link('jobPod', 'billing', { fromSide: 'b', toSide: 'l', label: 'bills once', labelAt: 0.72, tone: 'green' }),
  },
  [
    { path: ['spawns', 'creates'], kind: 'watch', rate: 0.7 },
    { path: ['read1'], kind: 'batch', rate: 0.7 },
    { path: ['bill1'], kind: 'record', rate: 0.7 },
  ],
);

export default {
  id: 'daemonsets-jobs',
  title: 'DaemonSets, Jobs & CronJobs',
  summary: 'Run one agent per node with DaemonSets, finite tasks with Jobs, and scheduled batches with CronJobs.',
  minutes: 10,
  level: 'beginner',
  metrics: [
    { key: 'agents', label: 'Node agents' },
    { key: 'done', label: 'Jobs completed' },
    { key: 'active', label: 'Active batch pods' },
    { key: 'failed', label: 'Failed runs', better: 'lower' },
  ],
  legend: [
    ['record', 'node logs / invoices'],
    ['watch', 'reconcile / schedule'],
    ['batch', 'invoice read'],
    ['dup', 'overlap / double-bill'],
    ['fail', 'crash / uncollected'],
  ],
  goals: [
    { text: 'How a DaemonSet places one Pod on every matching node', step: 2 },
    { text: 'How DaemonSet updates roll one node at a time with tolerations for taints', step: 3 },
    { text: 'Why a Job runs once to exit 0 and stops instead of restarting', step: 5 },
    { text: 'How completions, parallelism, and backoffLimit govern batch retries', step: 6 },
    { text: 'How Forbid and Replace stop overlapping CronJob runs', step: 9 },
  ],
  quiz: [
    {
      q: 'Harbor Shop runs a 3-replica <code>fluent-bit</code> Deployment across three nodes, yet <code>node-3</code> gets no collector while <code>node-1</code> gets two. How does switching to a <code>DaemonSet</code> fix this, and how are its Pods placed?',
      options: [
        'It bypasses kube-scheduler and writes containers onto kubelet directly',
        'It injects nodeAffinity per node so kube-scheduler binds one Pod each',
        'It raises Deployment replicas automatically as new Pods crash on boot',
      ],
      answer: 1,
      why: 'The <b>DaemonSet</b> controller sets per-node <code>spec.affinity.nodeAffinity</code> on each Pod so <code>kube-scheduler</code> binds one Pod onto every matching node while still honoring node taints.',
    },
    {
      q: 'Harbor Shop upgrades its <code>fluent-bit</code> <code>DaemonSet</code> and wants it on the tainted control-plane node too, without clashing on its host port. Which setup works?',
      options: [
        'Keep RollingUpdate defaults (maxSurge 0) and add the control-plane toleration',
        'Set maxSurge to 100% and switch Pod restartPolicy to OnFailure cluster-wide',
        'Remove the control-plane node label and scale a Deployment by one extra Pod',
      ],
      answer: 0,
      why: 'Control-plane nodes carry the <code>node-role.kubernetes.io/control-plane</code> <code>NoSchedule</code> taint, so a matching toleration is required. Default <code>RollingUpdate</code> (<code>maxUnavailable: 1</code>, <code>maxSurge: 0</code>) terminates the old Pod before starting the new one.',
    },
    {
      q: 'Harbor Shop runs a monthly billing <code>Job</code> with <code>completions: 6</code>, <code>parallelism: 2</code>, and default <code>backoffLimit</code>. Shard 6 crashes on corrupt data on every attempt. What happens?',
      options: [
        'The Job skips shard 6 after one crash and finishes with 5 shards complete',
        'Kubernetes launches all 6 shards at once so healthy workers unblock shard 6',
        'The controller runs 2 workers at once and marks the Job Failed after 6 retries',
      ],
      answer: 2,
      why: '<code>parallelism: 2</code> caps active batch Pods at 2 while working toward <code>completions: 6</code>. A poison shard retries with exponential backoff until hitting default <code>backoffLimit: 6</code>, when the Job is marked <code>Failed</code>.',
    },
    {
      q: 'An hourly Harbor Shop invoice <code>CronJob</code> occasionally takes 70 minutes and double-bills customers at the top of the next hour. Which change prevents overlapping billing runs?',
      options: [
        'Lower successfulJobsHistoryLimit to 1 so finished Jobs clear sooner',
        'Set concurrencyPolicy to Forbid so no new Job starts while one runs',
        'Keep concurrencyPolicy at Allow and switch Pod restartPolicy to Always',
      ],
      answer: 1,
      why: '<code>CronJob</code> defaults to <code>concurrencyPolicy: Allow</code>, which starts a new <code>Job</code> even while the prior one is running. <code>Forbid</code> starts no new Job while one is active; the missed tick runs afterwards unless <code>startingDeadlineSeconds</code> has passed. History limits only prune finished Jobs.',
    },
  ],
  steps: [
    {
      short: 'Deploy skew',
      chapter: 'setup',
      title: 'A Deployment leaves one node with no log agent',
      body: [
        'Harbor Shop runs <code>Storefront</code> and <code>Checkout</code> across three worker nodes. To collect host logs, ops creates a three-replica <code>Deployment</code> of <code>fluent-bit</code>.',
        'A <code>Deployment</code> promises a Pod count, not one Pod per host. Here <code>kube-scheduler</code> places two collectors on <code>node-1</code>, one on <code>node-2</code>, and none on busy <code>node-3</code>.',
        'Node coverage sits at 2/3, so <code>node-3</code> ships zero logs to <code>Log Archive</code>.',
      ],
      callout: {
        kind: 'warn',
        text: '<code>Deployment</code> and <code>ReplicaSet</code> count total Pods, not which nodes host them.',
      },
      metrics: { agents: { v: '2/3', tone: 'bad' }, done: null, active: null, failed: null },
      scene: scene(
        {
          deployCtrl: box(446, 38, 'Deployment · fluent-bit', {
            icon: 'controller',
            tone: 'blue',
            sub: 'replicas: 3 · apps/v1',
            w: 242,
            h: 48,
          }),
          node1: zone(172, 228, 308, 222, 'node-1', { tone: 'slate', sub: '2 agents (redundant)' }),
          app1: appPod(98, 178, 'Storefront', 'cart', 'orange', { w: 140 }),
          app2: appPod(246, 178, 'Checkout', 'service', 'blue', { w: 140 }),
          fb1: fluentBit(98, 278, { sub: 'agent 1 · ok', w: 140 }),
          fb1b: fluentBit(246, 278, { tone: 'amber', sub: 'agent 2 · extra', w: 140 }),
          node2: zone(446, 228, 180, 222, 'node-2', { tone: 'slate', sub: '1 agent' }),
          app3: appPod(446, 178, 'Storefront', 'cart', 'orange', { w: 140 }),
          fb2: fluentBit(446, 278, { sub: 'agent 3 · ok', w: 140 }),
          node3: zone(668, 228, 204, 222, 'node-3', { tone: 'red', sub: '0 agents · blind' }),
          app4: appPod(668, 178, 'Checkout', 'service', 'blue', { sub: 'busy · logs', w: 158 }),
          fb3: box(668, 278, 'no agent', { icon: 'alert', tone: 'red', state: 'down', sub: '0 pods placed', w: 158, h: 48 }),
          logArchive: logArchive('missing node-3'),
          deploySkewPanel: panel(512, 432, 'Deployment ignores per-node spread', [
            '+ 3 fluent-bit Pods exist (replicas: 3)',
            '! scheduler stacks 2 on node-1 (headroom)',
            '! node-3 logs never leave the node',
          ], { w: 516 }),
        },
        {
          d1: link('deployCtrl', 'node1', { fromSide: 'b', toSide: 't', fromShift: -50, label: '2 pods', tone: 'blue', labelAt: 0.42 }),
          d2: link('deployCtrl', 'node2', { fromSide: 'b', toSide: 't', label: '1 pod', tone: 'blue', labelAt: 0.5 }),
          d3: link('deployCtrl', 'node3', { fromSide: 'b', toSide: 't', fromShift: 50, style: 'fail', label: '0 pods', labelAt: 0.42 }),
          l1: link('fb1', 'logArchive', { fromSide: 'b', toSide: 't', toShift: -22, mid: 0.48, tone: 'pink', label: 'logs', labelAt: 0.25 }),
          l2: link('fb2', 'logArchive', { fromSide: 'b', toSide: 't', toShift: 14, mid: 0.56, tone: 'pink' }),
          l3: link('fb3', 'logArchive', { fromSide: 'b', toSide: 't', toShift: 46, mid: 0.64, style: 'fail', label: 'lost', labelAt: 0.35 }),
        },
        [
          { path: ['d1'], kind: 'watch', rate: 0.5 },
          { paths: [['l1'], ['l2']], kind: 'record', rate: 1.0 },
          { path: ['l3'], kind: 'fail', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'DaemonSet',
      chapter: 'solution',
      title: 'A DaemonSet ensures one Pod on every matching node',
      body: [
        'Ops replaces the Deployment with an <code>apps/v1</code> <span class="term">DaemonSet</span>, a controller that runs one copy of a Pod on every matching node.',
        'Each Pod still goes through <code>kube-scheduler</code>: the controller injects <code>spec.affinity.nodeAffinity</code> targeting one node, and the scheduler binds it there.',
        'When <code>node-4</code> joins the cluster, the controller adds a fourth <code>fluent-bit</code> Pod automatically, raising coverage to 4/4.',
      ],
      callout: {
        kind: 'tip',
        text: 'Use <code>nodeSelector</code> or <code>nodeAffinity</code> in the DaemonSet template to target a subset of nodes, such as GPU hosts only.',
      },
      changes: [
        '+ DaemonSet · fluent-bit replacing Deployment · fluent-bit',
        '+ kube-scheduler nodeAffinity binding',
        '− Deployment · fluent-bit and extra fluent-bit on node-1',
        '− Checkout on node-1 and no agent on node-3',
        '+ node-4 joins with Checkout and auto-added fluent-bit',
        '+ DaemonSet (apps/v1) lifecycle panel',
        '− Deployment ignores per-node spread panel',
        '~ Node agents 2/3 → 4/4',
      ],
      metrics: { agents: { v: '4/4', tone: 'good' }, done: null, active: null, failed: null },
      scene: scene(
        {
          dsCtrl: dsCtrl('apps/v1 · 1 per node'),
          sched: scheduler('nodeAffinity bind'),
          node1: zone(114, 226, 170, 226, 'node-1', { tone: 'slate', sub: '1 agent' }),
          app1: appPod(114, 172, 'Storefront', 'cart', 'orange', { w: 140 }),
          fb1: fluentBit(114, 274, { w: 140 }),
          node2: zone(304, 226, 170, 226, 'node-2', { tone: 'slate', sub: '1 agent' }),
          app3: appPod(304, 172, 'Storefront', 'cart', 'orange', { w: 140 }),
          fb2: fluentBit(304, 274, { w: 140 }),
          node3: zone(494, 226, 170, 226, 'node-3', { tone: 'slate', sub: '1 agent' }),
          app4: appPod(494, 172, 'Checkout', 'service', 'blue', { w: 140 }),
          fb3: fluentBit(494, 274, { w: 140 }),
          node4: zone(684, 226, 170, 226, 'node-4', { tone: 'teal', sub: 'joined' }),
          app5: appPod(684, 172, 'Checkout', 'service', 'blue', { w: 140 }),
          fb4: fluentBit(684, 274, { tone: 'teal', sub: 'auto-added', w: 140 }),
          logArchive: logArchive('4/4 nodes live'),
          dsPanel: panel(512, 432, 'DaemonSet (apps/v1) lifecycle', [
            '+ 1 fluent-bit Pod per matching node',
            '+ node-4 joins → agent added automatically',
            '# controller sets spec.affinity.nodeAffinity',
          ], { w: 516 }),
        },
        {
          dsToSched: link('dsCtrl', 'sched', { fromSide: 'r', toSide: 'l', label: 'nodeAffinity', tone: 'blue' }),
          s1: link('sched', 'node1', { fromSide: 'b', toSide: 't', fromShift: -36, mid: 0.48, tone: 'teal' }),
          s2: link('sched', 'node2', { fromSide: 'b', toSide: 't', fromShift: -12, mid: 0.54, tone: 'teal' }),
          s3: link('sched', 'node3', { fromSide: 'b', toSide: 't', fromShift: 12, mid: 0.54, tone: 'teal', label: 'bind', labelAt: 0.5 }),
          s4: link('sched', 'node4', { fromSide: 'b', toSide: 't', fromShift: 36, mid: 0.48, tone: 'teal' }),
          l1: link('fb1', 'logArchive', { fromSide: 'b', toSide: 't', toShift: -42, mid: 0.48, tone: 'pink', label: 'logs', labelAt: 0.25 }),
          l2: link('fb2', 'logArchive', { fromSide: 'b', toSide: 't', toShift: -14, mid: 0.54, tone: 'pink' }),
          l3: link('fb3', 'logArchive', { fromSide: 'b', toSide: 't', toShift: 14, mid: 0.6, tone: 'pink' }),
          l4: link('fb4', 'logArchive', { fromSide: 'b', toSide: 't', toShift: 42, mid: 0.66, tone: 'pink' }),
        },
        [
          { path: ['dsToSched'], kind: 'watch', rate: 0.7 },
          { paths: [['l1'], ['l2'], ['l3'], ['l4']], kind: 'record', rate: 1.6 },
        ],
      ),
    },
    {
      short: 'Roll & taint',
      chapter: 'technique',
      title: 'DaemonSets roll one node at a time and need tolerations for taints',
      body: [
        'Next, Harbor Shop rolls out <code>fluent-bit</code> v2. Its default <code>RollingUpdate</code> uses <code>maxUnavailable: 1</code> and <code>maxSurge: 0</code>, replacing one node’s Pod at a time so host ports never collide.',
        'Control-plane node <code>cp-1</code> carries a <code>NoSchedule</code> taint that blocks normal Pods. Adding a matching toleration lets <code>kube-scheduler</code> place a collector there too, bringing coverage to 5/5.',
      ],
      callout: {
        kind: 'insight',
        text: 'Setting <code>maxSurge: 1</code> requires <code>maxUnavailable: 0</code>. Never enable surge on Pods with a fixed <code>hostPort</code>, or the new Pod stays <code>Pending</code> on a port conflict.',
      },
      changes: [
        '+ cp-1 control-plane node covered via toleration',
        '~ node-1 swaps fluent-bit v1 → v2 one node at a time (node-2 ready)',
        '+ RollingUpdate & control-plane toleration panel',
        '− DaemonSet (apps/v1) lifecycle panel',
        '~ Node agents 4/4 → 5/5',
      ],
      metrics: { agents: { v: '5/5', tone: 'good' }, done: null, active: null, failed: null },
      scene: scene(
        {
          dsCtrl: dsCtrl('RollingUpdate · 1 max'),
          sched: scheduler('tolerates taint'),
          cp1: zone(88, 226, 142, 226, 'cp-1', { tone: 'amber', sub: 'NoSchedule' }),
          cpBox: box(88, 172, 'etcd + api', { icon: 'shield', tone: 'amber', sub: 'tainted', w: 126, h: 46 }),
          fbCp: fluentBit(88, 274, { sub: 'tolerated', w: 126 }),
          node1: zone(244, 226, 142, 226, 'node-1', { tone: 'blue', sub: 'updating' }),
          app1: appPod(244, 172, 'Storefront', 'cart', 'orange', { w: 126 }),
          fb1: fluentBit(244, 274, { tone: 'amber', sub: 'v1 → v2 swap', w: 126 }),
          node2: zone(400, 226, 142, 226, 'node-2', { tone: 'green', sub: 'v2 ready' }),
          app3: appPod(400, 172, 'Storefront', 'cart', 'orange', { w: 126 }),
          fb2: fluentBit(400, 274, { tone: 'green', sub: 'v2 · ok', w: 126 }),
          node3: zone(556, 226, 142, 226, 'node-3', { tone: 'slate', sub: 'queued' }),
          app4: appPod(556, 172, 'Checkout', 'service', 'blue', { w: 126 }),
          fb3: fluentBit(556, 274, { sub: 'v1 · waiting', w: 126 }),
          node4: zone(712, 226, 142, 226, 'node-4', { tone: 'slate', sub: 'queued' }),
          app5: appPod(712, 172, 'Checkout', 'service', 'blue', { w: 126 }),
          fb4: fluentBit(712, 274, { sub: 'v1 · waiting', w: 126 }),
          logArchive: logArchive('5/5 nodes covered'),
          rollPanel: panel(512, 432, 'RollingUpdate & control-plane toleration', [
            '> updateStrategy: RollingUpdate (maxUnavailable: 1, maxSurge: 0)',
            '+ node-1 swaps v1 → v2 one node at a time (no hostPort clash)',
            '+ toleration: node-role.kubernetes.io/control-plane (NoSchedule)',
          ], { w: 516 }),
        },
        {
          dsToSched: link('dsCtrl', 'sched', { fromSide: 'r', toSide: 'l', label: 'rollout', tone: 'blue' }),
          s0: link('sched', 'cp1', { fromSide: 'b', toSide: 't', fromShift: -44, mid: 0.44, tone: 'amber', label: 'toleration', labelAt: 0.88 }),
          s1: link('sched', 'node1', { fromSide: 'b', toSide: 't', fromShift: -22, mid: 0.5, tone: 'blue' }),
          s2: link('sched', 'node2', { fromSide: 'b', toSide: 't', fromShift: 0, mid: 0.56, tone: 'green' }),
          s3: link('sched', 'node3', { fromSide: 'b', toSide: 't', fromShift: 22, mid: 0.56, tone: 'slate' }),
          s4: link('sched', 'node4', { fromSide: 'b', toSide: 't', fromShift: 44, mid: 0.48, tone: 'slate' }),
          l0: link('fbCp', 'logArchive', { fromSide: 'b', toSide: 't', toShift: -48, mid: 0.46, tone: 'pink' }),
          l1: link('fb1', 'logArchive', { fromSide: 'b', toSide: 't', toShift: -24, mid: 0.52, tone: 'amber' }),
          l2: link('fb2', 'logArchive', { fromSide: 'b', toSide: 't', toShift: 0, mid: 0.58, tone: 'pink', label: 'logs', labelAt: 0.14 }),
          l3: link('fb3', 'logArchive', { fromSide: 'b', toSide: 't', toShift: 24, mid: 0.64, tone: 'pink' }),
          l4: link('fb4', 'logArchive', { fromSide: 'b', toSide: 't', toShift: 48, mid: 0.7, tone: 'pink' }),
        },
        [
          { path: ['dsToSched'], kind: 'watch', rate: 0.7 },
          { path: ['s0'], kind: 'watch', rate: 0.5 },
          { paths: [['l0'], ['l2'], ['l3'], ['l4']], kind: 'record', rate: 1.6 },
        ],
      ),
    },
    {
      short: 'Batch loop',
      chapter: 'problem',
      title: 'A Deployment restarts a finished batch script forever',
      body: [
        'Harbor Shop now adds a nightly <code>invoice-gen</code> script to read unbilled orders, write invoices once, and exit <code>0</code>.',
        'Ops wraps it in a <code>Deployment</code> by mistake. Because Pods default to <code>restartPolicy: Always</code>, every clean <code>exit 0</code> causes <code>kubelet</code> to restart the container again.',
        'The Pod keeps re-running forever (1 active Pod, 0 completed Jobs), billing customers repeatedly.',
      ],
      callout: {
        kind: 'warn',
        text: '<code>Deployment</code> is built for services that must stay alive, never finite tasks that are meant to stop.',
      },
      changes: [
        '+ Deployment, Pod · invoice-gen, Orders DB, and Billing (re-billed ×4)',
        '− DaemonSet · fluent-bit, kube-scheduler, cp-1, node-1..4, and Log Archive',
        '− Storefront, Checkout, and etcd + api boxes inside cluster nodes',
        '+ Why Deployments break finite tasks panel',
        '− RollingUpdate & control-plane toleration panel',
        '~ Jobs completed set to 0',
        '~ Active batch pods set to 1 (looping)',
        '~ Failed runs set to 0',
      ],
      metrics: { agents: '5/5', done: 0, active: { v: 1, tone: 'bad' }, failed: 0 },
      scene: scene(
        {
          deployCtrl: box(106, 188, 'Deployment', { icon: 'controller', tone: 'blue', sub: 'apps/v1 · Always', w: 180, h: 56 }),
          batchZone: zone(400, 188, 300, 160, 'Pod · invoice-gen', { tone: 'red', sub: 'restartPolicy: Always' }),
          invPod: box(400, 198, 'invoice-gen', {
            icon: 'chart',
            tone: 'red',
            state: 'hot',
            sub: 'exit 0 → restart ×4',
            w: 186,
            h: 56,
            tags: [tag('restarted endlessly', 'red')],
          }),
          ordersDb: ordersDb(128, 'unbilled orders', { w: 156 }),
          billing: billing(248, 're-billed ×4!', { tone: 'amber', w: 156, tags: [tag('duplicate invoices', 'red')] }),
          loopPanel: panel(400, 418, 'Why Deployments break finite tasks', [
            '! Pod default restartPolicy is Always',
            '! exit 0 triggers restart instead of Done',
            '+ switch to batch/v1 Job (Never / OnFailure)',
          ], { w: 480 }),
        },
        {
          own: link('deployCtrl', 'invPod', { fromSide: 'r', toSide: 'l', fromShift: 10, label: 'keeps 1 up', tone: 'red' }),
          readDb: link('invPod', 'ordersDb', { fromSide: 'r', toSide: 'l', fromShift: -10, mid: 0.35, label: 'reads', labelAt: 0.78, tone: 'violet' }),
          billOut: link('invPod', 'billing', { fromSide: 'r', toSide: 'l', fromShift: 10, mid: 0.35, label: 're-bills!', labelAt: 0.78, tone: 'red' }),
        },
        [
          { path: ['own'], kind: 'watch', rate: 0.7 },
          { path: ['readDb'], kind: 'batch', rate: 0.8 },
          { path: ['billOut'], kind: 'dup', rate: 1.0 },
        ],
      ),
    },
    {
      short: 'One-shot Job',
      chapter: 'solution',
      title: 'A Job runs once to exit 0 and stops cleanly',
      body: [
        'Ops moves <code>invoice-gen</code> into a <code>batch/v1</code> Job, which forbids <code>restartPolicy: Always</code> and requires <code>Never</code> or <code>OnFailure</code> instead.',
        'With <code>Never</code>, a crashed attempt stays visible for logs while a fresh Pod retries; <code>OnFailure</code> restarts the container inside the same Pod.',
        'Once <code>invoice-gen</code> exits <code>0</code>, its Pod stays <code>Completed</code>. Jobs completed reaches 1 and active batch pods drop to 0.',
      ],
      callout: {
        kind: 'tip',
        text: 'Completed Job Pods stay in the cluster so you can read <code>kubectl logs</code>. They stay until the Job is deleted, or until <code>ttlSecondsAfterFinished</code> expires if you set it.',
      },
      changes: [
        '+ Job · invoice-gen (batch/v1) replacing Deployment',
        '− Deployment',
        '~ Pod · invoice-gen reaches Completed (exit 0) and stops',
        '~ Billing settles with 1 clean batch',
        '+ Job (batch/v1) completion lifecycle panel',
        '− Why Deployments break finite tasks panel',
        '~ Jobs completed 0 → 1',
        '~ Active batch pods 1 → 0',
      ],
      metrics: { agents: '5/5', done: { v: 1, tone: 'good' }, active: 0, failed: 0 },
      scene: scene(
        {
          jobCtrl: box(106, 188, 'Job · invoice-gen', { icon: 'controller', tone: 'green', sub: 'batch/v1 · Never', w: 184, h: 56 }),
          batchZone: zone(400, 188, 300, 160, 'Pod · invoice-gen', { tone: 'green', sub: 'restartPolicy: Never' }),
          invPod: box(400, 198, 'invoice-gen', {
            icon: 'chart',
            tone: 'green',
            sub: 'Completed · exit 0',
            w: 186,
            h: 56,
            tags: [tag('stopped cleanly', 'green')],
          }),
          ordersDb: ordersDb(128, 'unbilled orders', { w: 156 }),
          billing: billing(248, '1 clean batch', { w: 156, tags: [tag('billed once', 'green')] }),
          jobPanel: panel(400, 418, 'Job (batch/v1) completion lifecycle', [
            '> restartPolicy: Never (or OnFailure)',
            '+ exits 0 → Pod stays Completed',
            '+ Jobs completed: 1 · active batch pods: 0',
          ], { w: 480 }),
        },
        {
          own: link('jobCtrl', 'invPod', { fromSide: 'r', toSide: 'l', fromShift: 10, label: 'Complete', tone: 'green' }),
          readDb: link('invPod', 'ordersDb', { fromSide: 'r', toSide: 'l', fromShift: -10, mid: 0.35, label: 'read once', labelAt: 0.78, tone: 'violet' }),
          billOut: link('invPod', 'billing', { fromSide: 'r', toSide: 'l', fromShift: 10, mid: 0.35, label: '1 pass', labelAt: 0.78, tone: 'green' }),
        },
        [
          { path: ['readDb'], kind: 'batch', rate: 0.6 },
          { path: ['billOut'], kind: 'record', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'Parallel Job',
      chapter: 'technique',
      title: 'Jobs fan out work with completions, parallelism, and backoffLimit',
      body: [
        'Monthly billing splits orders into six shards. Setting <span class="term">completions</span> (the number of successful Pod completions required) to <code>6</code> and <span class="term">parallelism</span> (the max Pods running concurrently) to <code>2</code> runs two workers at once.',
        'Three shards finish, two run actively (Jobs completed stays 1 until all 6 succeed), and poison shard 6 exits <code>1</code>. The <span class="term">backoffLimit</span> setting (default <code>6</code>) caps Pod failure retries with exponential delay (10 s, 20 s, 40 s…) before marking the Job <code>Failed</code>.',
      ],
      callout: {
        kind: 'warn',
        text: 'Set <code>completionMode: Indexed</code> so Kubernetes gives each Pod an index (<code>0</code>–<code>5</code>) for shards without a queue. <code>backoffLimit</code> counts failures across all Pods; Indexed Jobs can set <code>backoffLimitPerIndex</code> so a poison shard fails alone.',
      },
      changes: [
        '+ Job · monthly (comp: 6 · par: 2) and Parallel worker pool (worker-4, worker-5, worker-6)',
        '+ shards batch progress log',
        '− Job · invoice-gen, Pod · invoice-gen zone, and Billing',
        '+ Parallelism & backoffLimit (default 6) panel',
        '− Job (batch/v1) completion lifecycle panel',
        '~ Active batch pods 0 → 2',
        '~ Failed runs 0 → 1',
      ],
      metrics: { agents: '5/5', done: 1, active: { v: 2, tone: 'good' }, failed: { v: 1, tone: 'bad' } },
      scene: scene(
        {
          jobCtrl: box(82, 178, 'Job · monthly', { icon: 'controller', tone: 'blue', sub: 'comp: 6 · par: 2', w: 146, h: 56 }),
          poolZone: zone(344, 186, 266, 240, 'Parallel worker pool', { tone: 'blue', sub: 'parallelism: 2' }),
          worker1: box(344, 122, 'worker-4 (shard 4)', { icon: 'chart', tone: 'teal', sub: 'Running · active 1', w: 224, h: 48 }),
          worker2: box(344, 188, 'worker-5 (shard 5)', { icon: 'chart', tone: 'teal', sub: 'Running · active 2', w: 224, h: 48 }),
          worker3: box(344, 260, 'worker-6 (poison)', {
            icon: 'alert',
            tone: 'red',
            state: 'down',
            sub: 'exit 1 · backoffLimit 6',
            w: 224,
            h: 52,
          }),
          shardsLog: log(646, 134, 'shards', {
            slots: 6,
            to: 6,
            keys: ['S1', 'S2', 'S3', 'S4', 'S5', 'S6'],
            offsets: false,
            labelAt: 'top',
            tone: 'teal',
            sub: '3 done · 2 active · 1 fail',
            cells: { '0-2': 'dim', '3-4': 'hot', 5: 'abort' },
          }),
          ordersDb: ordersDb(246, '6 invoice shards', { w: 164, h: 52 }),
          parPanel: panel(400, 418, 'Parallelism & backoffLimit (default 6)', [
            '> completions: 6   parallelism: 2 (2 active)',
            '> backoffLimit: 6  retries 10s → 20s → 40s (max 6m)',
            '! 6 retries exhausted (7 failed Pods) → Job marked Failed',
          ], { w: 560 }),
        },
        {
          j1: link('jobCtrl', 'worker1', { fromSide: 'r', toSide: 'l', fromShift: -12, mid: 0.34, tone: 'teal' }),
          j2: link('jobCtrl', 'worker2', { fromSide: 'r', toSide: 'l', mid: 0.45, tone: 'teal', label: 'par 2', labelAt: 0.68 }),
          j3: link('jobCtrl', 'worker3', { fromSide: 'r', toSide: 'l', fromShift: 12, mid: 0.25, style: 'dashed', tone: 'red', label: 'retry', labelAt: 0.74 }),
          s4: link('worker1', 'shardsLog', { fromSide: 'r', toSide: 'l', toShift: -4, mid: 0.48, tone: 'teal' }),
          s5: link('worker2', 'shardsLog', { fromSide: 'r', toSide: 'l', toShift: 6, mid: 0.48, tone: 'teal' }),
          s6: link('worker3', 'ordersDb', { fromSide: 'r', toSide: 'l', style: 'fail', label: 'poison', labelAt: 0.68 }),
        },
        [
          { paths: [['j1', 's4'], ['j2', 's5']], kind: 'batch', rate: 1.2 },
          { path: ['j3', 's6'], kind: 'fail', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'CronJob',
      chapter: 'solution',
      title: 'A CronJob creates Jobs on a recurring schedule',
      body: [
        'Instead of applying a Job manually every night, ops creates a <code>batch/v1</code> <span class="term">CronJob</span>, a controller that creates Jobs on a cron schedule.',
        'With <code>schedule: "0 2 * * *"</code> (02:00 UTC daily), the CronJob creates <code>Job · 02:00</code>. That Job spawns one Pod that runs to <code>Completed</code>.',
        'Jobs completed reaches 2 with 0 active batch Pods and 0 failed runs.',
      ],
      callout: {
        kind: 'tip',
        text: 'Schedules default to the <code>kube-controller-manager</code> time zone (usually UTC). Set <code>spec.timeZone</code> when local business hours matter.',
      },
      changes: [
        '+ CronJob (0 2 * * *), Job · 02:00, Pod · 02:00, and Billing',
        '− Job · monthly, Parallel worker pool, and shards log',
        '+ CronJob → Job → Pod hierarchy panel',
        '− Parallelism & backoffLimit (default 6) panel',
        '~ Jobs completed 1 → 2',
        '~ Active batch pods 2 → 0',
        '~ Failed runs 1 → 0',
      ],
      metrics: { agents: '5/5', done: { v: 2, tone: 'good' }, active: 0, failed: 0 },
      scene: scene(
        {
          cronCtrl: box(92, 188, 'CronJob', { icon: 'clock', tone: 'blue', sub: '0 2 * * * · UTC', w: 160, h: 56 }),
          jobRun: box(294, 188, 'Job · 02:00', { icon: 'controller', tone: 'teal', sub: 'invoice-29939160', w: 150, h: 56 }),
          jobPod: box(480, 188, 'Pod · 02:00', {
            icon: 'chart',
            tone: 'green',
            sub: 'Completed · ok',
            w: 146,
            h: 56,
            tags: [tag('done in 15 min', 'green')],
          }),
          ordersDb: ordersDb(126, '02:00 snapshot'),
          billing: billing(250, '1 nightly run'),
          cronPanel: panel(400, 418, 'CronJob → Job → Pod hierarchy', [
            '> schedule: "0 2 * * *" (UTC by default)',
            '+ 02:00 triggers Job → Job spawns Pod',
            '+ finishes cleanly → Jobs completed: 2',
          ], { w: 480 }),
        },
        {
          spawns: link('cronCtrl', 'jobRun', { label: '02:00', tone: 'blue' }),
          creates: link('jobRun', 'jobPod', { label: 'runs', tone: 'teal' }),
          readDb: link('jobPod', 'ordersDb', { fromSide: 'r', toSide: 'l', fromShift: -10, mid: 0.42, label: 'read', labelAt: 0.76, tone: 'violet' }),
          billOut: link('jobPod', 'billing', { fromSide: 'r', toSide: 'l', fromShift: 10, mid: 0.42, label: 'bill', labelAt: 0.76, tone: 'green' }),
        },
        [
          { path: ['spawns', 'creates'], kind: 'watch', rate: 0.7 },
          { path: ['readDb'], kind: 'batch', rate: 0.6 },
          { path: ['billOut'], kind: 'record', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'Overlap Allow',
      chapter: 'problem',
      title: 'Default concurrencyPolicy: Allow lets slow runs double-bill',
      body: [
        'Harbor Shop moves billing to an hourly schedule (<code>0 * * * *</code>). During a flash sale, the 02:00 invoice run stretches to 70 minutes.',
        'The <span class="term">concurrencyPolicy</span> setting decides whether a CronJob permits overlapping Jobs, and it defaults to <code>Allow</code>.',
        'At 03:00, Kubernetes starts a second Job alongside the still-active 02:00 Pod. Both active batch pods read unbilled orders and double-bill shoppers.',
      ],
      callout: {
        kind: 'warn',
        text: 'Any batch job that is not idempotent will corrupt state when <code>concurrencyPolicy: Allow</code> overlaps two runs.',
      },
      changes: [
        '+ Job · 03:00 and Pod · 03:00 launched concurrently',
        '~ Job · 02:00 and Pod · 02:00 still running past 60 min',
        '~ Billing double-billed by overlapping runs',
        '+ Default concurrencyPolicy: Allow hazard panel',
        '− CronJob → Job → Pod hierarchy panel',
        '~ Active batch pods 0 → 2',
      ],
      metrics: { agents: '5/5', done: 2, active: { v: 2, tone: 'bad' }, failed: 0 },
      scene: scene(
        {
          cronCtrl: box(92, 188, 'CronJob', {
            icon: 'clock',
            tone: 'red',
            sub: '0 * * * * · Allow',
            w: 160,
            h: 56,
            tags: [tag('overlap allowed', 'red')],
          }),
          jobRun: box(294, 122, 'Job · 02:00', { icon: 'controller', tone: 'amber', sub: 'running 70m', w: 144, h: 54 }),
          jobPod: box(480, 122, 'Pod · 02:00', { icon: 'chart', tone: 'amber', sub: 'active · 60/70m', w: 146, h: 54 }),
          jobRun2: box(294, 254, 'Job · 03:00', { icon: 'controller', tone: 'red', sub: 'started on top', w: 148, h: 54 }),
          jobPod2: box(480, 254, 'Pod · 03:00', { icon: 'chart', tone: 'red', state: 'hot', sub: 'overlap run', w: 146, h: 54 }),
          ordersDb: ordersDb(122, 'read twice!'),
          billing: billing(254, 'double-billed!', { tone: 'red', state: 'hot', tags: [tag('duplicate charges', 'red')] }),
          allowPanel: panel(400, 418, 'Default concurrencyPolicy: Allow hazard', [
            '> default: Allow (concurrent Jobs permitted)',
            '! 02:00 run (70m) overlaps 03:00 run',
            '! both Jobs bill the same orders twice',
          ], { w: 480 }),
        },
        {
          spawns: link('cronCtrl', 'jobRun', { fromSide: 'r', toSide: 'l', fromShift: -10, label: '02:00', labelAt: 0.75, tone: 'amber' }),
          spawns2: link('cronCtrl', 'jobRun2', { fromSide: 'r', toSide: 'l', fromShift: 10, label: '03:00', labelAt: 0.75, tone: 'red' }),
          creates: link('jobRun', 'jobPod', { tone: 'amber' }),
          creates2: link('jobRun2', 'jobPod2', { tone: 'red' }),
          read1: link('jobPod', 'ordersDb', { fromSide: 'r', toSide: 'l', label: 'reads', tone: 'violet' }),
          read2: link('jobPod2', 'ordersDb', { fromSide: 'r', toSide: 'l', fromShift: -8, toShift: 12, mid: 0.30, tone: 'violet' }),
          bill1: link('jobPod', 'billing', { fromSide: 'r', toSide: 'l', fromShift: 10, toShift: -10, mid: 0.68, tone: 'red' }),
          bill2: link('jobPod2', 'billing', { fromSide: 'r', toSide: 'l', fromShift: 8, toShift: 8, label: 'dup!', labelAt: 0.62, tone: 'red' }),
        },
        [
          { path: ['spawns', 'creates', 'bill1'], kind: 'dup', rate: 0.9 },
          { path: ['spawns2', 'creates2', 'bill2'], kind: 'dup', rate: 1.0 },
        ],
      ),
    },
    {
      short: 'Forbid policy',
      chapter: 'solution',
      title: 'Forbid and Replace stop overlapping CronJob runs',
      body: [
        'Setting <code>concurrencyPolicy: Forbid</code> holds back the 03:00 tick while the 02:00 Job is still active, keeping active batch pods at 1. With no deadline set, the missed 03:00 run starts when 02:00 finishes, at 03:10.',
        'Setting <code>Replace</code> instead cancels the slow run and starts the new one.',
        'Add <code>startingDeadlineSeconds</code> to drop a missed tick that cannot start in time. By default, Kubernetes keeps 3 successful Jobs (<code>successfulJobsHistoryLimit: 3</code>) and 1 failed Job (<code>failedJobsHistoryLimit: 1</code>).',
      ],
      callout: {
        kind: 'insight',
        text: 'Pick <code>Forbid</code> for billing or migrations where finishing the active run matters; pick <code>Replace</code> for cache warmers where only fresh data counts.',
      },
      changes: [
        '~ CronJob switches from Allow to concurrencyPolicy: Forbid',
        '+ 03:00 held block (replaces Job · 03:00)',
        '− Job · 03:00 and Pod · 03:00',
        '~ Billing protected with single active run',
        '+ CronJob safety & history defaults panel',
        '− Default concurrencyPolicy: Allow hazard panel',
        '~ Active batch pods 2 → 1',
      ],
      metrics: { agents: '5/5', done: 2, active: { v: 1, tone: 'good' }, failed: 0 },
      scene: step9Scene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'When to pick DaemonSets, Jobs, and CronJobs',
      body: [
        `<ul class="takeaways">
          <li>A <b>DaemonSet</b> (<code>apps/v1</code>) schedules one Pod per matching node via injected <code>nodeAffinity</code> and covers joining nodes automatically.</li>
          <li>DaemonSet <b>RollingUpdate</b> defaults to <code>maxUnavailable: 1</code> and <code>maxSurge: 0</code>; add <b>tolerations</b> to run on tainted control-plane nodes.</li>
          <li>A <b>Job</b> (<code>batch/v1</code>) runs finite work to <code>exit 0</code> with <code>restartPolicy</code> set to <code>Never</code> or <code>OnFailure</code>, unlike a <code>Deployment</code>.</li>
          <li><b>completions</b> and <b>parallelism</b> control total and concurrent Pod runs, while <b>backoffLimit</b> (default <code>6</code>) bounds retries before <code>Failed</code>.</li>
          <li>A <b>CronJob</b> spawns Jobs on a schedule; switch default <code>concurrencyPolicy: Allow</code> to <code>Forbid</code> or <code>Replace</code> to prevent overlaps.</li>
        </ul>`,
      ],
      callout: {
        kind: 'next',
        text: 'Next up: <b>Requests, Limits &amp; Pod QoS</b>. Prevent noisy batch Jobs from starving Checkout CPU or triggering Linux <code>OOMKilled</code> (137) evictions.',
      },
      metrics: { agents: '5/5', done: 2, active: { v: 1, tone: 'good' }, failed: 0 },
      scene: step9Scene,
    },
  ],
};
