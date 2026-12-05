import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// The cast: Harbor Shop's Orders DB (Postgres) on three nodes, ordered by ordinal left to right:
// node-2 holds orders-db-0 (10.244.2.12, as in services-discovery), node-1 holds orders-db-1,
// node-3 holds orders-db-2. Checkout writes; the StatefulSet object and the headless Service sit on top.
// From step 8 a fourth column, node-4, takes over orders-db-0 when node-2 dies.
const X3 = { n2: 160, n1: 400, n3: 640 };
const X4 = { n2: 103, n1: 301, n3: 499, n4: 697 };
const W3 = 220;
const W4 = 188;

const nodeZone = (x, w, name, o = {}) => zone(x, 250, w, 200, name, { tone: 'slate', ...o });
const zones3 = (o = {}) => ({
  n2: nodeZone(X3.n2, W3, 'node-2', { sub: '10.244.2.0/24', ...o.n2 }),
  n1: nodeZone(X3.n1, W3, 'node-1', { sub: '10.244.1.0/24', ...o.n1 }),
  n3: nodeZone(X3.n3, W3, 'node-3', { sub: '10.244.3.0/24', ...o.n3 }),
});
const zones4 = (o = {}) => ({
  ...(o.n2 === false ? {} : { n2: nodeZone(X4.n2, W4, 'node-2', { sub: '.2.0/24', ...o.n2 }) }),
  n1: nodeZone(X4.n1, W4, 'node-1', { sub: '.1.0/24', ...o.n1 }),
  n3: nodeZone(X4.n3, W4, 'node-3', { sub: '.3.0/24', ...o.n3 }),
  n4: nodeZone(X4.n4, W4, 'node-4', { sub: '.4.0/24', ...o.n4 }),
});

const dbPod = (x, name, sub, o = {}) => box(x, 205, name, { icon: 'db', tone: 'violet', sub, h: 50, ...o });
const disk = (x, name, sub, o = {}) => box(x, 296, name, { icon: 'disk', tone: 'teal', sub, h: 46, ...o });
const checkout = (o = {}) => box(70, 62, 'Checkout', { icon: 'service', tone: 'blue', sub: 'prod', h: 48, ...o });
const stsBox = (o = {}) => box(400, 62, 'StatefulSet', { icon: 'controller', tone: 'blue', sub: 'orders-db · replicas: 3', h: 48, ...o });
const headless = (o = {}) => box(680, 62, 'orders-db Service', { icon: 'split', tone: 'blue', sub: 'clusterIP: None', h: 48, ...o });
const bottom = (title, lines, o = {}) => panel(400, 432, title, lines, { w: 560, ...o });

// The three StatefulSet Pods and their disks, in the 3-column layout.
const pods3 = (o = {}) => ({
  db0: dbPod(X3.n2, 'orders-db-0', '10.244.2.12', o.db0),
  db1: dbPod(X3.n1, 'orders-db-1', '10.244.1.21', o.db1),
  db2: dbPod(X3.n3, 'orders-db-2', '10.244.3.7', o.db2),
});
const disks3 = (o = {}) => ({
  d0: disk(X3.n2, 'data-orders-db-0', '20Gi · RWO', o.d0),
  d1: disk(X3.n1, 'data-orders-db-1', '20Gi · RWO', o.d1),
  d2: disk(X3.n3, 'data-orders-db-2', '20Gi · RWO', o.d2),
});
const mounts = (tone = 'teal') => ({
  m0: link('db0', 'd0', { fromSide: 'b', toSide: 't', tone, heads: 'none' }),
  m1: link('db1', 'd1', { fromSide: 'b', toSide: 't', tone, heads: 'none' }),
  m2: link('db2', 'd2', { fromSide: 'b', toSide: 't', tone, heads: 'none' }),
});
const writes = (o = {}) => link('checkout', 'db0', { fromSide: 'b', toSide: 't', tone: 'blue', label: ':5432', ...o });

// From step 8: four columns. orders-db-0 lives on node-2, then on node-4.
const pods4 = (o = {}) => ({
  db0: dbPod(o.db0At ?? X4.n2, 'orders-db-0', o.db0Sub ?? '10.244.2.12', { w: 150, ...o.db0 }),
  db1: dbPod(X4.n1, 'orders-db-1', '10.244.1.21', { w: 150, ...o.db1 }),
  db2: dbPod(X4.n3, 'orders-db-2', '10.244.3.7', { w: 150, ...o.db2 }),
});
const disks4 = (o = {}) => ({
  d0: disk(o.d0At ?? X4.n2, 'data-orders-db-0', '20Gi · RWO', { w: 172, ...o.d0 }),
  d1: disk(X4.n1, 'data-orders-db-1', '20Gi · RWO', { w: 172, ...o.d1 }),
  d2: disk(X4.n3, 'data-orders-db-2', '20Gi · RWO', { w: 172, ...o.d2 }),
});

// Steps 10–12: node-2 is gone, orders-db-0 runs on node-4, the StatefulSet object sits in the free left column.
const afterScene = ({ db = {}, dk = {}, sts = {}, nodes = {}, links = {}, flows = [] } = {}) => scene(
  {
    checkout: checkout(),
    ...zones4({ n2: false }),
    sts: box(103, 285, 'StatefulSet', { icon: 'controller', tone: 'blue', sub: 'orders-db', h: 48, ...sts }),
    ...pods4({ db0At: X4.n4, db0Sub: '10.244.4.9', ...db }),
    ...disks4({ d0At: X4.n4, ...dk }),
    ...nodes,
  },
  links,
  flows,
);

const operatorScene = afterScene({
  db: { db0: { tags: [tag('primary?', 'amber')] } },
  nodes: {
    operator: box(103, 175, 'Postgres Operator', { icon: 'controller', tone: 'blue', sub: 'custom resource', h: 48 }),
    opPanel: bottom('What each layer owns', [
      '+ StatefulSet: names, own PVCs, order',
      '+ headless Service: per-Pod DNS',
      '! Operator: which Pod is the primary',
      '! Operator: failover, promote a replica',
      '! Operator: backups, WAL archive, upgrades',
    ]),
  },
  links: {
    w: link('checkout', 'db0', { fromSide: 'b', toSide: 't', tone: 'blue', label: 'rw Service' }),
    manages: link('operator', 'sts', { fromSide: 'b', toSide: 't', tone: 'blue', label: 'manages' }),
    ...mounts(),
  },
  flows: [
    { path: ['w'], kind: 'query', bounce: true, back: 'ack', rate: 1.2 },
    { path: ['manages'], kind: 'watch', rate: 0.6 },
  ],
});

export default {
  id: 'statefulsets',
  title: 'StatefulSets & Stable Identity',
  summary: 'Why a replicated database needs Pods with fixed names, their own disks and a careful order.',
  minutes: 12,
  level: 'intermediate',
  metrics: [
    { key: 'replicas', label: 'Ready DB Pods', better: 'higher' },
    { key: 'dnsNames', label: 'Per-Pod DNS names' },
    { key: 'pvcs', label: 'Data PVCs' },
    { key: 'updated', label: 'On new image' },
    { key: 'splitRisk', label: 'Split-brain risk' },
  ],
  legend: [
    ['query', 'SQL query'],
    ['ack', 'result'],
    ['repl', 'replication'],
    ['watch', 'controller action'],
    ['fail', 'failed attach / write'],
  ],
  goals: [
    { text: 'How a StatefulSet gives each Pod a fixed name and its own PVC', step: 4 },
    { text: 'How a headless Service gives each Pod a stable DNS name', step: 5 },
    { text: 'Ordered start and stop, and when to use Parallel', step: 6 },
    { text: 'How a partition rolls a new image out to one Pod first', step: 7 },
    { text: 'Why a Pod on an unreachable node is never replaced on its own', step: 8 },
    { text: 'Why PVCs survive deleting the StatefulSet or scaling it down', step: 10 },
  ],
  // Full DNS names and the retention field name are long tokens on purpose: they are what readers type.
  checks: { ignore: ['long-text@step 5', 'long-text@step 10', 'long-text@step 12'] },
  quiz: [
    {
      q: 'Someone deletes the Pod <code>orders-db-1</code>. What does the StatefulSet controller create?',
      options: [
        'A Pod named orders-db-1 with a new IP, mounting data-orders-db-1',
        'A Pod named orders-db-3 with a new, empty PVC called data-orders-db-3',
        'A Pod named orders-db-1 with the same IP and a fresh empty disk',
      ],
      answer: 0,
      why: 'The ordinal is the identity: the replacement gets the same name, hostname and PVC. The IP still changes, which is why clients use the DNS name <code>orders-db-1.orders-db</code>, not the address.',
    },
    {
      q: '<code>orders-db</code> has 3 replicas and <code>partition: 2</code>. You change the image from <code>postgres:17.6</code> to <code>postgres:17.7</code>. What runs a few minutes later?',
      options: [
        'All three Pods on 17.7, replaced one at a time from orders-db-2 down',
        'orders-db-0 and orders-db-1 on 17.7, while orders-db-2 stays on 17.6',
        'orders-db-2 on 17.7, while orders-db-0 and orders-db-1 stay on 17.6',
      ],
      answer: 2,
      why: 'Only Pods with an ordinal greater than or equal to the partition are updated. Lowering <code>partition</code> to <code>0</code> later rolls the rest, highest ordinal first.',
    },
    {
      q: '<code>node-2</code> stops answering. Its <code>Checkout</code> Pod is replaced on another node within minutes, but <code>orders-db-0</code> sits in <code>Terminating</code>. Why?',
      options: [
        'StatefulSets wait for the PVC to be resized before rescheduling',
        'The old orders-db-0 may still be running; a second one could split-brain',
        'The scheduler cannot place Pods while one node is still NotReady',
      ],
      answer: 1,
      why: 'A StatefulSet promises at most one Pod per identity. Until the kubelet confirms the old Pod is gone, or an admin confirms the node is off (Node deleted, or tainted <code>node.kubernetes.io/out-of-service</code>), the name is not freed. A Deployment Pod has no identity to protect.',
    },
    {
      q: 'An engineer runs <code>kubectl delete statefulset orders-db</code> in <code>prod</code> by mistake, with default settings. What is left?',
      options: [
        'Nothing: the Pods and their PVCs are removed together',
        'The three PVCs; re-applying the StatefulSet reattaches them',
        'The Pods, which keep running until someone deletes them too',
      ],
      answer: 1,
      why: '<code>persistentVolumeClaimRetentionPolicy</code> defaults to <code>whenDeleted: Retain</code> and <code>whenScaled: Retain</code>. The Pods go; the claims stay, and a recreated StatefulSet with the same name and template finds <code>data-orders-db-0…2</code> again.',
    },
    {
      q: 'With the default <code>podManagementPolicy</code>, Harbor Shop scales <code>orders-db</code> from 3 to 2 replicas. Which Pod is removed?',
      options: [
        'orders-db-2, the highest ordinal',
        'orders-db-0, the oldest Pod',
        'Whichever Pod is least busy',
      ],
      answer: 0,
      why: 'Under <code>OrderedReady</code>, Pods start in order <code>0 → N-1</code> and stop in reverse. The lowest ordinals, often the primary, stay the longest.',
    },
  ],
  steps: [
    {
      short: 'One Pod',
      chapter: 'setup',
      title: 'One Orders DB Pod on one disk',
      body: [
        'Harbor Shop runs <code>Orders DB</code>, a Postgres server, as a <code>Deployment</code> with <code>replicas: 1</code>. Its Pod mounts one PersistentVolumeClaim, <code>orders-data</code>: a <code>20Gi</code> <code>ReadWriteOnce</code> disk (sizes in this lesson are illustrative).',
        '<code>Checkout</code> writes orders to it on port <code>5432</code>. The disk is attached to <code>node-2</code>, where the Pod runs, and every write lands.',
        'The team now wants two read replicas, so that losing one Pod no longer means losing the database.',
      ],
      metrics: { replicas: 1, dnsNames: 0, pvcs: 1, updated: null, splitRisk: null },
      scene: scene(
        {
          checkout: checkout(),
          ...zones3(),
          dep0: dbPod(X3.n2, 'orders-db', '…-7b9d4c8f6-x2kqz'),
          shared: disk(X3.n2, 'orders-data', '20Gi · RWO'),
          depPanel: bottom('Deployment orders-db (namespace prod)', [
            '  replicas: 1',
            '  image: postgres:17.6',
            '  volumes: claimName: orders-data',
          ]),
        },
        {
          w: link('checkout', 'dep0', { fromSide: 'b', toSide: 't', tone: 'blue', label: ':5432' }),
          mShared: link('dep0', 'shared', { fromSide: 'b', toSide: 't', tone: 'teal', heads: 'none' }),
        },
        [{ path: ['w'], kind: 'query', bounce: true, back: 'ack', rate: 1.2 }],
      ),
    },
    {
      short: 'Shared disk',
      chapter: 'problem',
      title: 'Three replicas, one disk, three random names',
      body: [
        'Someone sets <code>replicas: 3</code>. The new Pods land on <code>node-1</code> and <code>node-3</code> and hang in <code>ContainerCreating</code>. A <code>ReadWriteOnce</code> volume attaches to one node at a time, so they get <code>FailedAttachVolume</code>.',
        'Even if they started, all three would share one data directory. And their names, like <code>orders-db-7b9d4c8f6-x2kqz</code>, are new on every restart. A replica cannot be told “follow the primary” when no Pod keeps its name.',
      ],
      callout: { kind: 'warn', text: 'A Deployment’s replicas are interchangeable by design: same template, same volumes, any name. A database’s replicas are not.' },
      changes: [
        '+ Two more orders-db Pods on node-1 and node-3',
        '~ Both stuck in ContainerCreating: the disk is attached to node-2',
        '+ Failed attach links to orders-data',
        '~ Deployment panel shows replicas: 3 and the attach error',
      ],
      metrics: { replicas: { v: 1, tone: 'bad' }, dnsNames: 0, pvcs: 1, updated: null, splitRisk: null },
      scene: scene(
        {
          checkout: checkout(),
          ...zones3(),
          dep0: dbPod(X3.n2, 'orders-db', '…-7b9d4c8f6-x2kqz'),
          dep1: dbPod(X3.n1, 'orders-db-…-q8wlm', 'ContainerCreating', { tone: 'amber' }),
          dep2: dbPod(X3.n3, 'orders-db-…-hn5tc', 'ContainerCreating', { tone: 'amber' }),
          shared: disk(X3.n2, 'orders-data', '20Gi · RWO · node-2'),
          depPanel: bottom('kubectl describe pod orders-db-…-q8wlm', [
            '  replicas: 3, one claim: orders-data',
            '! Warning  FailedAttachVolume',
            '!   Volume is already used by pod(s)',
            '!   orders-db-7b9d4c8f6-x2kqz',
          ]),
        },
        {
          w: link('checkout', 'dep0', { fromSide: 'b', toSide: 't', tone: 'blue', label: ':5432' }),
          mShared: link('dep0', 'shared', { fromSide: 'b', toSide: 't', tone: 'teal', heads: 'none' }),
          a1: link('dep1', 'shared', { fromSide: 'b', toSide: 'r', toShift: -10, style: 'fail' }),
          a2: link('dep2', 'shared', { fromSide: 'b', toSide: 'r', toShift: 10, style: 'fail' }),
        },
        [
          { path: ['w'], kind: 'query', bounce: true, back: 'ack', rate: 1.2 },
          { paths: [['a1'], ['a2']], kind: 'fail', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'StatefulSet',
      chapter: 'solution',
      title: 'A StatefulSet names its Pods 0, 1 and 2',
      body: [
        'Harbor Shop moves <code>Orders DB</code> to a <span class="term">StatefulSet</span> (<code>apps/v1</code>): a workload controller whose Pods each keep a fixed identity.',
        'Each Pod gets an <span class="term">ordinal</span>, an index from <code>0</code> to <code>replicas − 1</code>, and is named <code>&lt;set&gt;-&lt;ordinal&gt;</code>: <code>orders-db-0</code>, <code>orders-db-1</code>, <code>orders-db-2</code>. The hostname inside the Pod is the same name, and the label <code>apps.kubernetes.io/pod-index</code> carries the number.',
        'For now the template mounts no volume: sharing <code>orders-data</code> would bring the attach error back. All three Pods start.',
      ],
      callout: { kind: 'insight', text: 'Replace a Pod and its successor gets the same name. Identity belongs to the slot, not to the Pod object that happens to fill it.' },
      changes: [
        '+ StatefulSet orders-db (replicas: 3)',
        '~ Pods renamed orders-db-0, orders-db-1, orders-db-2',
        '− The shared orders-data claim',
        '~ Ready DB Pods 1 → 3',
        '~ Data PVCs 1 → 0',
      ],
      metrics: { replicas: 3, dnsNames: 0, pvcs: { v: 0, tone: 'warn' }, updated: null, splitRisk: null },
      scene: scene(
        {
          checkout: checkout(),
          sts: stsBox(),
          ...zones3(),
          ...pods3({ db0: { tags: [tag('no data volume', 'amber')] }, db1: { sub: '10.244.1.14', tags: [tag('no data volume', 'amber')] }, db2: { tags: [tag('no data volume', 'amber')] } }),
          stsPanel: bottom('StatefulSet orders-db', [
            '  replicas: 3',
            '+ pods: orders-db-0, -1, -2',
            '+ label apps.kubernetes.io/pod-index',
            '# no volumeClaimTemplates yet',
          ]),
        },
        {
          c1: link('sts', 'db1', { fromSide: 'b', toSide: 't', tone: 'blue', label: 'creates' }),
          c2: link('sts', 'db2', { fromSide: 'r', toSide: 't', tone: 'blue' }),
          w: writes(),
        },
        [
          { paths: [['c1'], ['c2']], kind: 'watch', rate: 0.8 },
          { path: ['w'], kind: 'query', bounce: true, back: 'ack', rate: 1 },
        ],
      ),
    },
    {
      short: 'Own PVCs',
      chapter: 'solution',
      title: 'volumeClaimTemplates give each ordinal its own disk',
      body: [
        'The StatefulSet gets a <span class="term">volumeClaimTemplates</span> entry named <code>data</code>. For each ordinal the controller creates a PVC from it, named <code>&lt;template&gt;-&lt;set&gt;-&lt;ordinal&gt;</code>: <code>data-orders-db-0</code>, <code>-1</code> and <code>-2</code>.',
        'The binding is for life. When <code>orders-db-1</code> is deleted, its replacement is again <code>orders-db-1</code> and mounts <code>data-orders-db-1</code>, with the data it had. Only its IP changes, <code>10.244.1.14 → 10.244.1.21</code>.',
      ],
      callout: { kind: 'tip', text: '<code>volumeClaimTemplates</code> cannot be edited after creation: the API accepts changes only to <code>replicas</code>, <code>template</code>, <code>updateStrategy</code> and a few other fields.' },
      changes: [
        '+ volumeClaimTemplates: data (20Gi, ReadWriteOnce)',
        '+ PVCs data-orders-db-0, -1, -2, one per Pod',
        '~ orders-db-1 recreated: same name, same PVC, new IP',
        '~ Data PVCs 0 → 3',
        '+ volumeClaimTemplates panel',
        '− StatefulSet panel',
      ],
      metrics: { replicas: 3, dnsNames: 0, pvcs: 3, updated: null, splitRisk: null },
      scene: scene(
        {
          checkout: checkout(),
          sts: stsBox(),
          ...zones3(),
          ...pods3({ db1: { tags: [tag('recreated · same PVC', 'green')] } }),
          ...disks3(),
          vctPanel: bottom('spec.volumeClaimTemplates', [
            '  - metadata: { name: data }',
            '    accessModes: [ReadWriteOnce]',
            '    resources: storage: 20Gi',
            '+ → data-orders-db-<ordinal>',
          ]),
        },
        {
          c1: link('sts', 'db1', { fromSide: 'b', toSide: 't', tone: 'blue', label: 'recreates' }),
          w: writes(),
          ...mounts(),
        },
        [
          { path: ['c1'], kind: 'watch', rate: 0.8 },
          { path: ['w'], kind: 'query', bounce: true, back: 'ack', rate: 1 },
        ],
      ),
    },
    {
      short: 'Pod DNS',
      chapter: 'technique',
      title: 'A headless Service gives each Pod a DNS name',
      body: [
        'A StatefulSet needs a <span class="term">governing Service</span>: a headless Service (<code>clusterIP: None</code>) named in its <code>serviceName</code>. You create it yourself; here it is <code>orders-db</code>.',
        'CoreDNS then answers for every Pod: <code>orders-db-0.orders-db.prod.svc.cluster.local</code>, or <code>orders-db-0.orders-db</code> from inside <code>prod</code>. The name follows the Pod across restarts, so <code>orders-db-1</code>’s new IP resolves at once.',
        'Harbor Shop configures Postgres so that <code>orders-db-0</code> is the primary: <code>Checkout</code> writes to that name and the replicas stream from it.',
      ],
      callout: { kind: 'warn', text: 'Looking up a Pod before it exists caches the failure. The Kubernetes docs note CoreDNS caches answers for 30 seconds by default, so a freshly created Pod can stay unresolvable for a short while.' },
      changes: [
        '+ orders-db headless Service (clusterIP: None)',
        '~ Checkout connects to orders-db-0.orders-db',
        '+ orders-db-1 streams WAL from orders-db-0; both replicas tagged',
        '~ Per-Pod DNS names 0 → 3',
        '+ nslookup panel',
        '− volumeClaimTemplates panel',
      ],
      metrics: { replicas: 3, dnsNames: 3, pvcs: 3, updated: null, splitRisk: null },
      scene: scene(
        {
          checkout: checkout(),
          sts: stsBox(),
          svc: headless(),
          ...zones3(),
          ...pods3({ db0: { tags: [tag('primary', 'violet')] }, db1: { tags: [tag('replica', 'slate')] }, db2: { tags: [tag('replica', 'slate')] } }),
          ...disks3(),
          dnsPanel: bottom('nslookup in a prod Pod', [
            '> orders-db-0.orders-db.prod.svc…',
            '+   10.244.2.12',
            '> orders-db-1.orders-db.prod.svc…',
            '+   10.244.1.21   # the new IP',
          ]),
        },
        {
          w: writes({ label: 'orders-db-0.orders-db' }),
          sel: link('svc', 'db2', { fromSide: 'b', toSide: 't', style: 'dashed', tone: 'slate', label: 'selects' }),
          r1: link('db0', 'db1', { fromSide: 'r', toSide: 'l', tone: 'violet', label: 'WAL' }),
          ...mounts(),
        },
        [
          { path: ['w'], kind: 'query', bounce: true, back: 'ack', rate: 1.2 },
          { path: ['r1'], kind: 'repl', rate: 1 },
        ],
      ),
    },
    {
      short: 'Order',
      chapter: 'technique',
      title: 'Pods start in order and stop in reverse',
      body: [
        'The default <span class="term">podManagementPolicy</span> is <code>OrderedReady</code>. The controller creates <code>orders-db-0</code>, waits until it is Running and Ready, then creates <code>orders-db-1</code>, then <code>orders-db-2</code>. Scaling down goes the other way, <code>2 → 1 → 0</code>, each Pod fully gone before the next stops.',
        'That suits a database: the primary is up before any replica tries to copy it, and it is the last to go. <code>Parallel</code> starts or stops all Pods at once, for systems that sort out roles themselves.',
      ],
      callout: { kind: 'tip', text: 'Choose the policy up front: changing <code>podManagementPolicy</code> on an existing StatefulSet is rejected as a forbidden update.' },
      changes: [
        '+ Links 0 → 1 → 2: each waits for the one before to be Ready',
        '− The headless Service and Checkout’s writes (unchanged, hidden)',
        '~ StatefulSet shows OrderedReady',
        '+ Lab: creating orders-db panel',
        '− nslookup panel',
      ],
      metrics: { replicas: 3, dnsNames: 3, pvcs: 3, updated: null, splitRisk: null },
      scene: scene(
        {
          checkout: checkout({ state: 'dim' }),
          sts: stsBox({ sub: 'OrderedReady (default)' }),
          ...zones3(),
          ...pods3({ db0: { tags: [tag('1st', 'violet')] }, db1: { tags: [tag('2nd', 'violet')] }, db2: { tags: [tag('3rd', 'violet')] } }),
          ...disks3(),
          orderPanel: bottom('Lab: creating orders-db (k3s 1.35)', [
            '  orders-db-0  created  0s   Ready 15s',
            '  orders-db-1  created 15s   Ready 25s',
            '  orders-db-2  created 25s   Ready 35s',
            '# Parallel: all three created at 0s',
          ]),
        },
        {
          o1: link('db0', 'db1', { fromSide: 'r', toSide: 'l', tone: 'blue', label: 'Ready → next' }),
          o2: link('db1', 'db2', { fromSide: 'r', toSide: 'l', tone: 'blue', label: 'Ready → next' }),
          ...mounts(),
        },
        [{ path: ['o1', 'o2'], kind: 'watch', rate: 0.7 }],
      ),
    },
    {
      short: 'Partition',
      chapter: 'technique',
      title: 'A partition rolls the new image out to one Pod first',
      body: [
        'Postgres <code>17.7</code> is out. A StatefulSet’s <code>RollingUpdate</code> deletes and recreates one Pod at a time, from the highest ordinal down, each waiting for the last to be Ready. There is no surge Pod: two Pods can never hold one name.',
        'To try it on one replica first, Harbor Shop sets <code>partition: 2</code> under <code>updateStrategy.rollingUpdate</code>. Only Pods with an ordinal of at least <code>2</code> get the new template, so <code>orders-db-2</code> runs <code>17.7</code> and the rest stay on <code>17.6</code>.',
        'Lowering the partition to <code>0</code> then updates <code>orders-db-1</code>, and the primary last.',
      ],
      callout: { kind: 'warn', text: 'With <code>OrderedReady</code>, a new template that never becomes Ready stalls the rollout. Reverting the template is not enough: you must also delete the stuck Pod (the docs call this “forced rollback”).' },
      changes: [
        '~ Image postgres:17.6 → postgres:17.7 with partition: 2',
        '~ orders-db-2 recreated on 17.7, same PVC',
        '~ orders-db-0 and orders-db-1 stay on 17.6',
        '~ On new image — → 1',
        '+ updateStrategy panel',
        '− Lab: creating orders-db panel',
      ],
      metrics: { replicas: 3, dnsNames: 3, pvcs: 3, updated: 1, splitRisk: null },
      scene: scene(
        {
          checkout: checkout(),
          sts: stsBox({ sub: 'partition: 2' }),
          ...zones3(),
          ...pods3({
            db0: { tags: [tag('17.6', 'slate')] },
            db1: { tags: [tag('17.6', 'slate')] },
            db2: { tags: [tag('17.7 · canary', 'green')] },
          }),
          ...disks3(),
          updPanel: bottom('spec.updateStrategy', [
            '  type: RollingUpdate',
            '> rollingUpdate.partition: 2',
            '+ ordinal ≥ 2: new template',
            '# ordinal < 2: kept, even if recreated',
          ]),
        },
        {
          c2: link('sts', 'db2', { fromSide: 'r', toSide: 't', tone: 'blue', label: 'recreate' }),
          w: writes(),
          ...mounts(),
        },
        [
          { path: ['c2'], kind: 'watch', rate: 0.7 },
          { path: ['w'], kind: 'query', bounce: true, back: 'ack', rate: 1 },
        ],
      ),
    },
    {
      short: 'Node lost',
      chapter: 'problem',
      title: 'node-2 goes dark and orders-db-0 is stuck',
      body: [
        'The rollout finishes; all three Pods run <code>17.7</code>. Then <code>node-2</code>, home of the primary, stops reporting. It turns <code>NotReady</code>, and once the Pod’s default <code>300</code>-second toleration expires, <code>orders-db-0</code> is marked <code>Terminating</code>.',
        'Then nothing. The kubelet on <code>node-2</code> cannot confirm the Pod has stopped, so the API keeps its name, and the StatefulSet does not create another <code>orders-db-0</code>. Writes fail; the free <code>node-4</code> sits idle.',
        'In the lab, a Deployment Pod on the same frozen node was replaced at once, while the StatefulSet Pod stayed <code>Terminating</code> for minutes.',
      ],
      callout: { kind: 'insight', text: 'This is deliberate. If <code>node-2</code> is only cut off from the control plane, the old <code>orders-db-0</code> may still be accepting writes. A second one elsewhere would be two primaries: <span class="term">split-brain</span>, two copies of the data that each accept different writes.' },
      changes: [
        '+ node-4 (spare, Ready)',
        '~ node-2 NotReady; orders-db-0 stuck Terminating',
        '~ Checkout’s writes fail',
        '~ Ready DB Pods 3 → 2',
        '~ Split-brain risk — → blocked',
        '~ On new image 1 → 3',
        '+ kubectl get pods panel',
        '− updateStrategy panel',
      ],
      metrics: { replicas: { v: 2, tone: 'bad' }, dnsNames: 3, pvcs: 3, updated: 3, splitRisk: { v: 'blocked', tone: 'good' } },
      scene: scene(
        {
          checkout: checkout(),
          sts: stsBox(),
          ...zones4({ n2: { tone: 'red', sub: 'NotReady', dashed: true }, n4: { sub: 'spare · Ready' } }),
          ...pods4({ db0: { state: 'down', tags: [tag('Terminating', 'red')] } }),
          ...disks4({ d0: { state: 'dim', sub: 'attached to node-2' } }),
          podsPanel: bottom('kubectl get pods -o wide (prod)', [
            '! orders-db-0   Terminating   node-2',
            '+ orders-db-1   Running       node-1',
            '+ orders-db-2   Running       node-3',
            '# no new orders-db-0 is created',
          ]),
        },
        {
          w: link('checkout', 'db0', { fromSide: 'b', toSide: 't', style: 'fail' }),
          m0: link('db0', 'd0', { fromSide: 'b', toSide: 't', tone: 'teal', heads: 'none', style: 'off' }),
          m1: link('db1', 'd1', { fromSide: 'b', toSide: 't', tone: 'teal', heads: 'none' }),
          m2: link('db2', 'd2', { fromSide: 'b', toSide: 't', tone: 'teal', heads: 'none' }),
        },
        [{ path: ['w'], kind: 'fail', rate: 1 }],
      ),
    },
    {
      short: 'Confirm dead',
      chapter: 'solution',
      title: 'Confirm the node is off, then release the name',
      body: [
        'Someone has to know what Kubernetes cannot: is <code>node-2</code> really gone? The on-call engineer checks the cloud console. The VM is powered off.',
        'Now it is safe to free the name. They add the taint <code>node.kubernetes.io/out-of-service</code> (GA since <code>1.28</code>) to <code>node-2</code>. Kubernetes force-deletes its Pods and detaches their volumes. The StatefulSet creates <code>orders-db-0</code> on <code>node-4</code>, and it mounts <code>data-orders-db-0</code>.',
        'Deleting the Node object also frees the name. <code>kubectl delete pod --grace-period=0 --force</code> does too, but it asserts the old Pod will never run again.',
      ],
      callout: { kind: 'warn', text: 'Never force-delete a StatefulSet Pod on a hunch. If the “dead” node is only partitioned, you have just started a second primary. Remove the taint yourself once the node is repaired.' },
      changes: [
        '~ node-2 confirmed powered off and tainted out-of-service',
        '~ orders-db-0 recreated on node-4 (10.244.4.9)',
        '~ data-orders-db-0 detached from node-2, attached to node-4',
        '~ Checkout’s writes succeed again',
        '~ Ready DB Pods 2 → 3',
        '~ Split-brain risk blocked → none',
        '+ Recovering orders-db-0 panel',
        '− kubectl get pods panel',
      ],
      metrics: { replicas: 3, dnsNames: 3, pvcs: 3, updated: 3, splitRisk: { v: 'none', tone: 'good' } },
      scene: scene(
        {
          checkout: checkout(),
          sts: stsBox(),
          ...zones4({ n2: { tone: 'red', sub: 'powered off', dashed: true, state: 'down' }, n4: { sub: '10.244.4.0/24' } }),
          ...pods4({ db0At: X4.n4, db0Sub: '10.244.4.9', db0: { tags: [tag('same name, same PVC', 'green')] } }),
          ...disks4({ d0At: X4.n4 }),
          fixPanel: bottom('Recovering orders-db-0', [
            '+ 1. cloud console: node-2 powered off',
            '+ 2. taint node-2 out-of-service',
            '+ 3. Pod force-deleted, disk detached',
            '+ 4. orders-db-0 starts on node-4',
          ]),
        },
        {
          w: link('checkout', 'db0', { fromSide: 'b', toSide: 't', tone: 'blue', label: 'orders-db-0.orders-db' }),
          ...mounts(),
        },
        [{ path: ['w'], kind: 'query', bounce: true, back: 'ack', rate: 1.2 }],
      ),
    },
    {
      short: 'PVCs kept',
      chapter: 'technique',
      title: 'Deleting the StatefulSet keeps the disks',
      body: [
        'A cleanup script runs <code>kubectl delete statefulset orders-db</code> against <code>prod</code> by mistake. The three Pods go. The three PVCs stay <code>Bound</code>, data intact.',
        'That is <code>persistentVolumeClaimRetentionPolicy</code>, GA since <code>1.32</code>. Both fields default to <code>Retain</code>: <code>whenDeleted</code> (the StatefulSet is deleted) and <code>whenScaled</code> (a scale-down removes a Pod).',
        'Re-applying the same manifest recreates <code>orders-db-0…2</code>, and each finds its old claim. In the lab, the re-created Pods’ disks still held what they had written before.',
      ],
      callout: { kind: 'tip', text: 'Set <code>whenScaled: Delete</code> only for data you can rebuild. In the lab, scaling 3 → 2 with it deleted <code>data-orders-db-2</code> right away.' },
      changes: [
        '− node-2',
        '~ StatefulSet orders-db deleted; its three Pods removed',
        '~ PVCs data-orders-db-0, -1, -2 kept, still Bound',
        '~ Ready DB Pods 3 → 0',
        '~ Per-Pod DNS names 3 → 0 (no Pods to name)',
        '~ On new image 3 → — (no rollout running)',
        '~ StatefulSet moves to the left column',
        '+ persistentVolumeClaimRetentionPolicy panel',
        '− Recovering orders-db-0 panel',
      ],
      metrics: { replicas: { v: 0, tone: 'bad' }, dnsNames: 0, pvcs: { v: 3, tone: 'good' }, updated: null, splitRisk: { v: 'none', tone: 'good' } },
      scene: afterScene({
        sts: { state: 'dim', tags: [tag('deleted', 'red')] },
        db: { db0: { state: 'dim', sub: 'deleted' }, db1: { state: 'dim', sub: 'deleted' }, db2: { state: 'dim', sub: 'deleted' } },
        dk: { d0: { tags: [tag('kept', 'green')] }, d1: { tags: [tag('kept', 'green')] }, d2: { tags: [tag('kept', 'green')] } },
        nodes: {
          retPanel: bottom('spec.persistentVolumeClaimRetentionPolicy', [
            '+ whenDeleted: Retain   # default',
            '+ whenScaled:  Retain   # default',
            '# Delete: claims removed with their Pods',
          ]),
        },
      }),
    },
    {
      short: 'Operators',
      chapter: 'tradeoff',
      title: 'A StatefulSet is not a database operator',
      body: [
        'Re-applied, <code>orders-db</code> is back. But look at what Kubernetes knows: three Pods with names, disks and an order. It does not know which one is the primary.',
        'When <code>node-2</code> died, nothing promoted <code>orders-db-1</code>; writes waited for a human. Setting up replication, failover, backups and WAL archiving is Postgres work the StatefulSet never sees.',
        'An <span class="term">Operator</span> is a controller that encodes that knowledge. Zalando’s <code>postgres-operator</code>, for one, creates the StatefulSet and runs Patroni in each Pod. Patroni elects the primary, promotes a replica on failure and keeps a Service pointed at it. Many teams pick a managed database instead.',
      ],
      callout: { kind: 'insight', text: 'A StatefulSet gives a stateful app what it needs to be run safely: stable identity, storage and order. Running it well still needs something that understands the app.' },
      changes: [
        '~ StatefulSet re-applied; orders-db-0…2 back on their PVCs',
        '+ Postgres Operator managing the StatefulSet',
        '~ Checkout writes through the operator’s primary (rw) Service',
        '+ What each layer owns panel',
        '− persistentVolumeClaimRetentionPolicy panel',
        '~ Ready DB Pods 0 → 3',
        '~ Per-Pod DNS names 0 → 3',
      ],
      metrics: { replicas: 3, dnsNames: 3, pvcs: 3, updated: null, splitRisk: { v: 'none', tone: 'good' } },
      scene: operatorScene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'What StatefulSets give you',
      body: [
        `<ul class="takeaways">
          <li>A <b>StatefulSet</b> names its Pods <code>orders-db-0…N-1</code>. A replacement keeps the name and hostname; only the IP changes.</li>
          <li><b>volumeClaimTemplates</b> give each ordinal its own PVC (<code>data-orders-db-1</code>) that follows it for life.</li>
          <li>A <b>headless governing Service</b> gives each Pod a DNS name: <code>orders-db-0.orders-db.prod.svc.cluster.local</code>.</li>
          <li><code>OrderedReady</code> starts <code>0 → N-1</code> and stops in reverse. Rolling updates go one Pod at a time from the top; <code>partition</code> holds back the low ordinals.</li>
          <li>A Pod on an unreachable node is <b>never replaced automatically</b>: at most one Pod per name. Confirm the node is off, then taint it <code>node.kubernetes.io/out-of-service</code> or delete it.</li>
          <li>PVCs are <b>kept</b> on scale-down and delete by default. Failover, replication and backups need an Operator or a managed database.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Volume Snapshots, Expansion &amp; Stateful Trade-Offs</b>. The disks now outlive the Pods; next, growing them, snapshotting them and restoring them.' },
      metrics: { replicas: 3, dnsNames: 3, pvcs: 3, updated: null, splitRisk: { v: 'none', tone: 'good' } },
      scene: operatorScene,
    },
  ],
};
