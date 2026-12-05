import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// The cast, in three scenes.
// A (steps 1–3, 8): one cluster in eu-west-1, three zones. Each zone has a Checkout row (top), a
//   control-plane node (stacked etcd + kube-apiserver, middle) and an Orders DB row (bottom).
// B (steps 4–7): the prod namespace up close: checkout, orders-db-0, its claim and EBS volume, the
//   engineer on the left, and the backup machinery on the right (etcd snapshot, then Velero + bucket).
// C (steps 9–11): two clusters, prod-west and prod-central, behind a Route 53 failover record,
//   both synced from the Git repo harbor-deploy.
// Lab facts (etcd snapshot restore, Velero backup/restore, namespace mapping) were run on k3s
// v1.35.11 with embedded etcd 3.6.14 and Velero v1.19.0 (notes/k8s/ha-disaster-recovery.md).
// Outage times, restore times and the CNI incident are illustrative.
const clean = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v));
const DOWN = { state: 'down', tone: 'red' };
const bottom = (title, lines, o = {}) => panel(400, 440, title, lines, { w: 700, ...o });
const shoppers = (x, y, o = {}) => box(x, y, 'Shoppers', { icon: 'users', tone: 'slate', w: 132, h: 44, ...o });

// ---- Scene A: one region, three zones ----
const AZ = { a: 265, b: 470, c: 675 };
const ROW = { ck: 168, cp: 240, db: 314 };
const region = (o = {}) => zone(470, 225, 630, 300, 'eu-west-1', { tone: 'slate', sub: 'one cluster', ...o });
const az = (k, o = {}) => zone(AZ[k], 240, 190, 256, `zone-${k}`, { tone: 'blue', ...o });
const ck = (k, sub, o = {}) => box(AZ[k], ROW.ck, 'Checkout', { icon: 'service', tone: 'blue', sub, w: 164, h: 44, ...o });
const cp = (k, sub = 'etcd + apiserver', o = {}) => box(AZ[k], ROW.cp, `cp-${k}`, { icon: 'controller', tone: 'blue', sub, w: 164, h: 44, ...o });
const odb = (k, label, sub, o = {}) => box(AZ[k], ROW.db, label, { icon: 'db', tone: 'violet', sub, w: 176, h: 44, ...o });
const toCk = (k, o = {}) => link('shop', `c${k}`, { fromSide: 'b', toSide: 't', tone: 'slate', fromShift: { a: -30, b: 0, c: 30 }[k], ...o });
const dbRepl = (from, to, o = {}) => link(from, to, { tone: 'violet', fromSide: 'r', toSide: 'l', ...o });

const zonesScene = ({ nodes = {}, links = {}, flows = [], reg = {}, z = {} } = {}) => scene(
  clean({
    shop: shoppers(470, 38),
    region: region(reg),
    za: az('a', z.a),
    zb: az('b', z.b),
    zc: az('c', z.c),
    ...nodes,
  }),
  clean(links),
  flows,
);

// ---- Scene B: the prod namespace and its backups ----
const ops = (o = {}) => box(95, 60, 'Ops engineer', { icon: 'user', tone: 'slate', sub: 'kubectl', w: 150, h: 46, ...o });
const ns = (o = {}) => zone(290, 228, 300, 250, 'namespace prod', { tone: 'slate', ...o });
const deploy = (o = {}) => box(290, 165, 'checkout', { icon: 'service', tone: 'blue', sub: 'Deployment · 6 Pods', w: 190, h: 46, ...o });
const pg = (o = {}) => box(290, 240, 'orders-db-0', { icon: 'db', tone: 'violet', sub: 'Postgres primary', w: 190, h: 46, ...o });
const pvc = (o = {}) => box(290, 314, 'data-orders-db-0', { icon: 'file', tone: 'teal', sub: 'PVC · 40Gi', w: 190, h: 46, ...o });
const ebs = (o = {}) => box(600, 314, 'EBS volume', { icon: 'disk', tone: 'teal', sub: 'gp3 · zone-a', w: 180, h: 46, ...o });
const side = (label, o = {}) => box(600, 165, label, { w: 180, h: 46, ...o });
const bucket = (o = {}) => box(600, 58, 'S3 bucket', { icon: 'cloud', tone: 'teal', sub: 'harbor-backups', w: 180, h: 46, ...o });
const mount = (o = {}) => link('pvc', 'ebs', { tone: 'teal', heads: 'none', ...o });
const uses = (o = {}) => link('pg', 'pvc', { tone: 'teal', heads: 'none', fromSide: 'b', toSide: 't', ...o });

const nsScene = ({ nodes = {}, links = {}, flows = [], n = {}, d = {}, p = {}, c = {}, e = {} } = {}) => scene(
  clean({
    ops: ops(),
    ns: ns(n),
    deploy: deploy(d),
    pg: pg(p),
    pvc: pvc(c),
    ebs: ebs(e),
    ...nodes,
  }),
  clean({ uses: uses(), mount: mount(), ...links }),
  flows,
);

// Velero (steps 6–7): objects through the API, volume data from the volume, both into the bucket.
const veleroLinks = (o = {}) => ({
  objs: link('velero', 'deploy', { tone: 'teal', label: 'objects', fromSide: 'l', toSide: 'r', heads: 'both', ...o }),
  data: link('velero', 'ebs', { tone: 'teal', label: 'volume data', fromSide: 'b', toSide: 't', heads: 'both', ...o }),
  upload: link('velero', 'bucket', { tone: 'teal', label: 'upload', fromSide: 't', toSide: 'b', ...o }),
});
const veleroFlows = [
  { path: ['-objs'], kind: 'repl', rate: 0.7 },
  { path: ['-data'], kind: 'repl', rate: 0.7 },
  { path: ['upload'], kind: 'repl', rate: 1 },
];
const velero = (o = {}) => side('Velero', { icon: 'copy', tone: 'teal', sub: 'backup controller', ...o });

// ---- Scene C: two clusters ----
const CX = { w: 335, c: 625 };
const cluster = (k, label, sub, o = {}) => zone(CX[k], 200, 230, 240, label, { tone: 'slate', sub, ...o });
const ck2 = (k, sub, o = {}) => box(CX[k], 140, 'Checkout', { icon: 'service', tone: 'blue', sub, w: 164, h: 44, ...o });
const db2 = (k, sub, o = {}) => box(CX[k], 256, 'Orders DB', { icon: 'db', tone: 'violet', sub, w: 196, h: 44, ...o });
const dns = (o = {}) => box(285, 42, 'Route 53', { icon: 'globe', tone: 'blue', sub: 'failover record', w: 150, h: 44, ...o });
const git = (o = {}) => box(480, 358, 'Git repo', { icon: 'code', tone: 'slate', sub: 'harbor-deploy · Argo CD', w: 196, h: 44, ...o });

const twoScene = ({ nodes = {}, links = {}, flows = [], w = {}, c = {} } = {}) => scene(
  clean({
    shop: shoppers(85, 42),
    dns: dns(),
    git: git(),
    west: cluster('w', 'prod-west', 'eu-west-1', w.zone),
    central: cluster('c', 'prod-central', 'eu-central-1', c.zone),
    ckw: ck2('w', 'active', w.ck),
    dbw: db2('w', 'primary', w.db),
    ckc: ck2('c', 'standby', c.ck),
    dbc: db2('c', 'async replica', c.db),
    ...nodes,
  }),
  clean({
    ask: link('shop', 'dns', { tone: 'slate' }),
    toW: link('dns', 'ckw', { tone: 'slate', fromSide: 'b', toSide: 't', mid: 0.15 }),
    toC: link('dns', 'ckc', { tone: 'slate', fromSide: 'r', toSide: 't', style: 'dashed', label: 'secondary' }),
    syncW: link('git', 'west', { tone: 'teal', fromSide: 'l', toSide: 'b', label: 'sync' }),
    syncC: link('git', 'central', { tone: 'teal', fromSide: 'r', toSide: 'b', label: 'sync' }),
    wal: link('dbw', 'dbc', { tone: 'violet', label: 'async WAL' }),
    ...links,
  }),
  flows,
);
const gitFlows = [
  { path: ['syncW'], kind: 'watch', rate: 0.5 },
  { path: ['syncC'], kind: 'watch', rate: 0.5 },
];

export default {
  id: 'ha-disaster-recovery',
  title: 'High Availability, Velero Backups & Multi-Cluster',
  summary: 'Survive a lost zone, a deleted namespace and a broken cluster: zones, Velero backups and a second region.',
  minutes: 14,
  level: 'advanced',
  metrics: [
    { key: 'rpoMin', label: 'Data lost (RPO)', unit: 'min', better: 'lower' },
    { key: 'rtoMin', label: 'Down for (RTO)', unit: 'min', better: 'lower' },
    { key: 'pvBacked', label: 'PV data backed up' },
    { key: 'blast', label: 'Blast radius' },
  ],
  legend: [
    ['http', 'shopper request'],
    ['meta', 'API request'],
    ['query', 'order write (SQL)'],
    ['repl', 'replication / backup copy'],
    ['watch', 'GitOps sync'],
    ['fail', 'failed / lost'],
  ],
  goals: [
    { text: 'Why a control plane that survives a zone does not keep the shop up', step: 2 },
    { text: 'How zones, topology spread and a database replica per zone give high availability', step: 3 },
    { text: 'Why an etcd snapshot brings back objects but not volume data', step: 5 },
    { text: 'How Velero backs up a namespace with its volume data, and how a Schedule sets the RPO', step: 7 },
    { text: 'When a second cluster limits the blast radius, and why the database is the hard part', step: 10 },
    { text: 'Why only a rehearsed restore tells you the real RTO', step: 11 },
  ],
  // RPO is sometimes a phrase (“all orders”, “< 1”), not a number. Goal 5 spans steps 8–10.
  checks: { ignore: ['metric-shape@metrics', 'goal-step@goal 5'] },
  quiz: [
    {
      q: 'Harbor Shop’s three control-plane nodes sit in zones a, b and c, but all workers are in zone-a. Zone-a loses power. What do shoppers see?',
      options: [
        'Nothing: the scheduler moves Checkout and its disks to zone-b',
        'Errors until zone-a returns: the API works, but no worker can run Pods',
        'Errors, because etcd needs all three members before it accepts writes',
      ],
      answer: 1,
      why: 'etcd keeps 2 of 3 members, a majority, so the API still works. But there is no worker outside zone-a to run Checkout, and Orders DB’s EBS volumes stay in zone-a. A control plane that survives only means you can still make changes.',
    },
    {
      q: 'Someone runs <code>kubectl delete namespace prod</code>. Ops restores an etcd snapshot from an hour earlier. What comes back?',
      options: [
        'prod’s objects, with claims pointing at volumes that were deleted',
        'prod’s objects and the Postgres data as it was an hour ago',
        'Only prod rewinds; the other namespaces keep the last hour',
      ],
      answer: 0,
      why: 'etcd holds the API objects, including the PV that describes the disk, not the disk. With <code>reclaimPolicy: Delete</code> the volume went with the claim: in the lab the restored Pod hung in <code>ContainerCreating</code> because the path did not exist. And a snapshot rewinds every namespace at once.',
    },
    {
      q: 'A Velero Schedule backs up <code>prod</code> with its volumes at the top of every hour. <code>prod</code> is deleted at 14:50 and restored from the 14:00 backup. What is lost?',
      options: [
        'Nothing: Velero replays the changes made since the backup',
        'Only object changes; volume data is restored up to 14:50',
        'Every change after 14:00, in objects and in volume data',
      ],
      answer: 2,
      why: 'A backup is one point in time, and the RPO is the time since the last one: 50 minutes here. To lose less, back up more often or archive the database’s WAL continuously, as in the snapshots lesson.',
    },
    {
      q: 'A CNI upgrade breaks Pod networking on every node in all three zones. Which design would have kept the shop up?',
      options: [
        'A fourth zone, so that a majority of zones always survives',
        'A second cluster that gets each change later, behind DNS failover',
        'A PodDisruptionBudget on every Deployment in the cluster',
      ],
      answer: 1,
      why: 'Zones protect against buildings failing, not against a change every node applies. A separate cluster, upgraded after the first, is a separate blast radius. A PDB only paces voluntary evictions.',
    },
    {
      q: 'eu-west-1 stops answering. Ops promotes the Orders DB replica in eu-central-1 while the old primary is, in fact, still taking some writes. What is the risk?',
      options: [
        'None: Postgres merges both sides when the link comes back',
        'Two primaries accept different orders, a split brain',
        'Kubernetes blocks it: a StatefulSet may run in one cluster only',
      ],
      answer: 1,
      why: 'Kubernetes knows nothing about the database in the other cluster. Promoting while the old primary still accepts writes gives two diverging histories. Confirm the old side is fenced off before you promote.',
    },
  ],
  steps: [
    {
      short: 'One zone',
      chapter: 'setup',
      title: 'The control plane spans three zones; the shop does not',
      body: [
        'Since the etcd lesson, Harbor Shop’s control plane runs on three nodes, one per zone of <code>eu-west-1</code>. Each runs <code>kube-apiserver</code>, the scheduler, the controller manager and an etcd member.',
        'But the four workers were all bought in <code>zone-a</code>. Every Checkout Pod and all of Orders DB, primary and replicas, run there. A <span class="term">failure zone</span> (on AWS, an Availability Zone) is a group of data centres that fails independently of the other zones in its region.',
      ],
      metrics: { rpoMin: null, rtoMin: null, pvBacked: null, blast: { v: 'whole shop', tone: 'warn' } },
      scene: zonesScene({
        nodes: {
          ca: ck('a', '4 workers · 6 Pods'),
          cpa: cp('a', 'etcd + apiserver'),
          cpb: cp('b', 'etcd + apiserver'),
          cpc: cp('c', 'etcd + apiserver'),
          da: odb('a', 'Orders DB', 'primary + 2 replicas'),
          where: bottom('Where Harbor Shop runs (eu-west-1)', [
            '  zone-a   cp-a · 4 workers · Checkout · Orders DB ×3',
            '  zone-b   cp-b',
            '  zone-c   cp-c',
          ]),
        },
        links: { ta: toCk('a') },
        flows: [{ path: ['ta'], kind: 'http', rate: 1.6 }],
      }),
    },
    {
      short: 'Zone down',
      chapter: 'problem',
      title: 'Zone-a goes dark: the API survives, the shop does not',
      body: [
        'At 09:00 zone-a loses power. (Times and durations in this lesson are illustrative.) etcd still has 2 of its 3 members, a majority. So the API keeps accepting writes, as in the etcd lesson.',
        'That does not help shoppers. Zone-b and zone-c have no workers, so recreated Checkout Pods would have nowhere to run. Orders DB is stuck too: an EBS volume lives in one zone by default. The shop is down until zone-a returns, three hours here, but no order is lost.',
        'The <span class="term">RTO</span> (recovery time objective) is how long a service may stay down. The RPO, from the snapshots lesson, is how much recent data it may lose.',
      ],
      callout: { kind: 'insight', text: 'A highly available control plane is not a highly available shop. It only means you can still change things while the shop is down.' },
      changes: ['− zone-a down: cp-a, Checkout, Orders DB', '~ cp-b, cp-c keep quorum, 2 of 3', '− Panel: where Harbor Shop runs', '+ Panel: during the zone-a outage', '~ Down for — → 180 min', '~ Data lost — → 0 min'],
      metrics: { rpoMin: { v: 0, tone: 'good' }, rtoMin: { v: 180, tone: 'bad' }, pvBacked: null, blast: { v: 'whole shop', tone: 'bad' } },
      scene: zonesScene({
        z: { a: { state: 'down', sub: 'power lost' } },
        nodes: {
          ca: ck('a', 'zone down', DOWN),
          cpa: cp('a', 'down', DOWN),
          cpb: cp('b', 'etcd · leader'),
          cpc: cp('c', 'etcd + apiserver'),
          da: odb('a', 'Orders DB', 'EBS stuck in zone-a', DOWN),
          why: bottom('During the zone-a outage', [
            '+ etcd: 2 of 3 members → API accepts writes',
            '! Checkout: no worker outside zone-a to run on',
            '! Orders DB: its EBS volumes live in zone-a only',
          ]),
        },
        links: {
          ta: toCk('a', { style: 'fail' }),
          etcd: link('cpb', 'cpc', { tone: 'violet', heads: 'both', label: 'Raft' }),
        },
        flows: [{ path: ['ta'], kind: 'fail', rate: 1.2 }, { path: ['etcd'], kind: 'repl', rate: 0.6 }],
      }),
    },
    {
      short: 'Three zones',
      chapter: 'solution',
      title: 'Workers, replicas and disks in every zone',
      body: [
        'Harbor Shop adds workers in zone-b and zone-c. As in the taints lesson, Checkout gets <code>topologySpreadConstraints</code> on <code>topology.kubernetes.io/zone</code>, two Pods per zone, and a PodDisruptionBudget.',
        'A zonal volume cannot follow its Pod, so Orders DB becomes three Postgres instances, one per zone, each on its own EBS volume. The primary streams to a synchronous replica in zone-b.',
        'Zone-a fails again. Two thirds of Checkout keep serving, and the Postgres operator promotes <code>orders-db-1</code> in about a minute. With synchronous replication, no committed order is lost.',
      ],
      callout: { kind: 'tip', text: 'kubeadm calls Harbor Shop’s control plane the <span class="term">stacked etcd topology</span>: each control-plane node runs an etcd member, so losing a node loses both. External etcd separates them, but needs at least six hosts instead of three.' },
      changes: ['+ Workers and Checkout Pods in zone-b and zone-c', '+ orders-db-1 (sync replica), orders-db-2', '− zone-a down again', '~ orders-db-1 promoted to primary', '~ Down for 180 → 1 min', '~ Blast radius whole shop → one zone'],
      metrics: { rpoMin: { v: 0, tone: 'good' }, rtoMin: { v: 1, tone: 'good' }, pvBacked: null, blast: { v: 'one zone', tone: 'good' } },
      scene: zonesScene({
        z: { a: { state: 'down', sub: 'power lost' } },
        nodes: {
          ca: ck('a', '2 Pods', DOWN),
          cb: ck('b', '2 Pods · spread'),
          cc: ck('c', '2 Pods · spread'),
          cpa: cp('a', 'down', DOWN),
          cpb: cp('b', 'etcd · leader'),
          cpc: cp('c', 'etcd + apiserver'),
          da: odb('a', 'orders-db-0', 'was primary', DOWN),
          db: odb('b', 'orders-db-1', 'promoted primary', { tags: [tag('no orders lost', 'green')] }),
          dc: odb('c', 'orders-db-2', 'replica'),
          spread: bottom('Checkout, and the rest of the plan', [
            '  topologySpreadConstraints: maxSkew 1 per zone',
            '  PodDisruptionBudget: maxUnavailable 1',
            '+ one Postgres instance and EBS volume per zone',
          ]),
        },
        links: {
          ta: toCk('a', { style: 'fail' }),
          tb: toCk('b'),
          tc: toCk('c'),
          r1: dbRepl('da', 'db', { style: 'fail' }),
          r2: dbRepl('db', 'dc', { label: 'WAL' }),
        },
        flows: [
          { paths: [['tb'], ['tc']], kind: 'http', rate: 1.8 },
          { path: ['ta'], kind: 'fail', rate: 0.5 },
          { path: ['r2'], kind: 'repl', rate: 0.8 },
        ],
      }),
    },
    {
      short: 'Wrong ns',
      chapter: 'problem',
      title: 'One command, replicated to every zone',
      body: [
        'Friday evening, an engineer cleans up a test namespace with the wrong kubeconfig context: <code>kubectl delete namespace prod</code>. The API accepts it, etcd commits it on a majority, and all three zones obey at once.',
        'The namespace controller deletes everything in <code>prod</code>, PVCs included. Their StorageClass says <code>reclaimPolicy: Delete</code>, so the EBS volumes go too. The hourly VolumeSnapshots lived in <code>prod</code> as well; with <code>deletionPolicy: Delete</code>, their EBS snapshots went with them.',
      ],
      callout: { kind: 'warn', text: 'High availability protects against a machine or a zone failing. Against a bad command, a bad deploy or a deleted namespace it does nothing: replication copies mistakes too.' },
      changes: ['+ Zoom into namespace prod: checkout, orders-db-0, PVC, EBS volume', '− Shoppers, eu-west-1, zone-a, zone-b, zone-c, cp-a, cp-b, cp-c', '+ Ops engineer: kubectl delete namespace prod', '− checkout, orders-db-0, its PVC and EBS volume deleted', '~ Data lost 0 → all orders', '~ Down for 1 → — min', '~ PV data backed up — → no', '~ Blast radius one zone → all zones'],
      metrics: { rpoMin: { v: 'all orders', tone: 'bad' }, rtoMin: null, pvBacked: { v: 'no', tone: 'bad' }, blast: { v: 'all zones', tone: 'bad' } },
      scene: nsScene({
        n: { state: 'down', sub: 'Terminating' },
        d: { ...DOWN, sub: 'deleted' },
        p: { ...DOWN, sub: 'deleted' },
        c: { ...DOWN, sub: 'deleted' },
        e: { ...DOWN, sub: 'reclaimPolicy: Delete' },
        nodes: {
          delPanel: bottom('kubectl delete namespace prod (wrong context)', [
            '! every object in prod: deleted, in every zone',
            '! PVs with reclaimPolicy: Delete → EBS volumes deleted',
            '! VolumeSnapshots in prod, deletionPolicy: Delete → gone',
          ]),
        },
        links: { del: link('ops', 'deploy', { style: 'fail', label: 'delete ns', fromSide: 'r', toSide: 't' }) },
        flows: [{ path: ['del'], kind: 'meta', rate: 0.8 }],
      }),
    },
    {
      short: 'etcd restore',
      chapter: 'problem',
      title: 'An etcd snapshot brings back the objects, not the orders',
      body: [
        'Ops has an <span class="term">etcd snapshot</span>, a copy of the whole etcd database, from before the delete. The lab replayed this on k3s v1.35 with etcd 3.6: <code>k3s etcd-snapshot save</code>, delete <code>prod</code>, restore with <code>--cluster-reset-restore-path</code>.',
        'The API came back with <code>prod</code>, its Deployment and the claim, <code>Bound</code> to its old PV. But <code>orders-db-0</code> hung in <code>ContainerCreating</code>: the storage behind the PV no longer existed. etcd holds the description of the disk, not the disk. And a restore rewinds every namespace: a ConfigMap created after the snapshot was gone.',
      ],
      callout: { kind: 'tip', text: 'Elsewhere: <code>etcdctl snapshot save</code>, then <code>etcdutl snapshot restore</code> with every kube-apiserver stopped. The etcdctl of etcd 3.6 has no restore at all. On EKS, AWS runs etcd in its own VPC, out of your reach: back up through the API instead, with Velero or AWS Backup.' },
      changes: ['+ etcd snapshot restored into the cluster', '− Panel: kubectl delete namespace prod', '~ prod, checkout, PVC back; PVC Bound to the old PV', '~ orders-db-0 stuck: FailedMount', '~ Blast radius all zones → every namespace'],
      metrics: { rpoMin: { v: 'all orders', tone: 'bad' }, rtoMin: null, pvBacked: { v: 'no', tone: 'bad' }, blast: { v: 'every namespace', tone: 'bad' } },
      scene: nsScene({
        p: { sub: 'ContainerCreating', tone: 'red' },
        c: { sub: 'Bound · old PV' },
        e: { ...DOWN, sub: 'no longer exists' },
        nodes: {
          snap: side('etcd snapshot', { icon: 'db', tone: 'violet', sub: 'before the delete' }),
          labPanel: bottom('lab: k3s etcd-snapshot, delete prod, cluster-reset restore', [
            '+ namespace/prod Active · deployment/checkout 2/2',
            '+ pvc/data-orders-db-0 Bound',
            '! pod/orders-db-0 ContainerCreating',
            '! FailedMount: path "…/pvc-408f…" does not exist',
          ]),
        },
        links: {
          restore: link('snap', 'deploy', { tone: 'violet', label: 'restore', fromSide: 'l', toSide: 'r' }),
          mount: mount({ style: 'fail' }),
        },
        flows: [{ path: ['restore'], kind: 'repl', rate: 0.8 }, { path: ['mount'], kind: 'fail', rate: 0.6 }],
      }),
    },
    {
      short: 'Velero',
      chapter: 'solution',
      title: 'Velero backs up a namespace and its volume data together',
      body: [
        '<span class="term">Velero</span> backs up through the API, not from etcd. It lists the objects you select, by namespace or label, and uploads them to object storage, its <span class="term">BackupStorageLocation</span>. Volume data goes one of two ways. Either the CSI driver takes VolumeSnapshots, as in the snapshots lesson, or Velero runs a <span class="term">file system backup</span>: Kopia copies files from the mounted volume.',
        'In the lab (Velero v1.19), backup <code>prod-1</code> held 29 objects and the orders file. After <code>prod</code> was deleted again, the restore rebuilt it in 8 seconds on a new volume, with orders 1001–1003. Order 1004, written after the backup, was lost. Harbor Shop’s 40 GiB database should take about 15 minutes (an estimate).',
      ],
      callout: { kind: 'warn', text: 'A CSI snapshot may sit in the same storage system as its volume, and Velero’s docs warn that some drivers do not make it durable. <code>--snapshot-move-data</code> copies its data into the backup bucket.' },
      changes: ['− etcd snapshot and the lab panel', '+ Velero and the S3 bucket harbor-backups', '~ prod restored from backup prod-1, on a new EBS volume', '~ PV data backed up no → yes', '~ Blast radius → one namespace'],
      metrics: { rpoMin: { v: 'since backup', tone: 'warn' }, rtoMin: 15, pvBacked: { v: 'yes', tone: 'good' }, blast: { v: 'one namespace', tone: 'good' } },
      scene: nsScene({
        n: { sub: 'restored' },
        e: { sub: 'new · restored data' },
        nodes: {
          ops: ops({ state: 'dim' }),
          velero: velero(),
          bucket: bucket(),
          vPanel: bottom('lab: back up prod, delete it, restore it', [
            '  velero backup create prod-1 --include-namespaces prod \\',
            '    --default-volumes-to-fs-backup          # 29 items',
            '+ velero restore create --from-backup prod-1  # 8 s',
            '! order-1004, written after the backup: missing',
          ]),
        },
        links: veleroLinks(),
        flows: veleroFlows,
      }),
    },
    {
      short: 'Schedule',
      chapter: 'technique',
      title: 'A Schedule sets the RPO; a bucket elsewhere keeps it',
      body: [
        'A manual backup is only as fresh as someone’s memory. A Velero <span class="term">Schedule</span> creates backups from a cron expression: <code>velero schedule create prod-hourly --schedule="0 * * * *" --include-namespaces prod --ttl 168h</code>. Without <code>--ttl</code>, backups expire after 30 days. In the lab, creating the Schedule started no backup: the first one waits for the next cron tick.',
        'Hourly backups lose up to 60 minutes of changes. The bucket lives in <code>eu-central-1</code>, so a disaster in eu-west-1 does not take the backups with it.',
      ],
      callout: { kind: 'tip', text: 'Orders DB can do better than an hour: the WAL archive from the snapshots lesson cuts its RPO to about a minute. Velero covers everything else in the namespace.' },
      changes: ['+ Schedule prod-hourly, TTL 168h', '− Panel: lab backup and restore', '~ S3 bucket in eu-central-1', '~ Data lost → 60 min'],
      metrics: { rpoMin: 60, rtoMin: 15, pvBacked: { v: 'yes', tone: 'good' }, blast: { v: 'one namespace', tone: 'good' } },
      scene: nsScene({
        e: { sub: 'gp3 · zone-a' },
        nodes: {
          ops: ops({ state: 'dim' }),
          velero: velero({ sub: 'Schedule prod-hourly', tags: [tag('0 * * * *', 'teal')] }),
          bucket: bucket({ sub: 'eu-central-1' }),
          sPanel: bottom('velero schedule create prod-hourly', [
            '  --schedule="0 * * * *"   # every hour',
            '  --include-namespaces prod --ttl 168h',
            '# no --ttl: 720h, 30 days (lab: prod-1 expiry)',
          ]),
        },
        links: veleroLinks(),
        flows: veleroFlows,
      }),
    },
    {
      short: 'One cluster',
      chapter: 'problem',
      title: 'One shared cluster is still one blast radius',
      body: [
        'In March the platform team upgrades the CNI plugin. The new version has a bug, and Pod networking fails on every node in all three zones at once. Zones protect against a building losing power or network, not against a change that every node applies.',
        'Velero could rebuild <code>prod</code>, but into what? The cluster itself is broken. Checkout is down until the rollback is done, two hours here. A bad CRD upgrade, an admission webhook rejecting every Pod, or a region-wide outage would do the same.',
      ],
      callout: { kind: 'insight', text: 'Every shared piece (the CNI, CoreDNS, the Gateway controller, admission webhooks, CRDs) can break everything in its cluster, however many zones the cluster spans.' },
      changes: ['~ Zoom back out to the three zones, all healthy', '+ Shoppers, eu-west-1 and its three zones', '− Ops engineer, namespace prod, checkout, orders-db-0, data-orders-db-0, EBS volume, Velero, S3 bucket, Schedule panel', '+ CNI upgrade on every node', '~ Checkout and Orders DB in all three zones: no Pod network', '~ Data lost 60 → 0 min', '~ Down for 15 → 120 min', '~ Blast radius → whole cluster'],
      metrics: { rpoMin: 0, rtoMin: { v: 120, tone: 'bad' }, pvBacked: 'yes', blast: { v: 'whole cluster', tone: 'bad' } },
      scene: zonesScene({
        reg: { sub: 'CNI v2 rolled out' },
        nodes: {
          ca: ck('a', 'no Pod network', DOWN),
          cb: ck('b', 'no Pod network', DOWN),
          cc: ck('c', 'no Pod network', DOWN),
          cpa: cp('a'),
          cpb: cp('b', 'etcd · leader'),
          cpc: cp('c'),
          da: odb('a', 'orders-db-0', 'offline · data safe', DOWN),
          db: odb('b', 'orders-db-1', 'offline · data safe', DOWN),
          dc: odb('c', 'orders-db-2', 'offline · data safe', DOWN),
          cni: box(95, 38, 'CNI upgrade', { icon: 'gear', tone: 'blue', sub: 'every node', w: 140, h: 44 }),
          cniPanel: bottom('One cluster, three zones, one bad change', [
            '+ zones: each survives the others losing power',
            '! CNI, CoreDNS, webhooks, CRDs: shared by all zones',
            '! a bad version reaches every node at once',
          ]),
        },
        links: {
          ta: toCk('a', { style: 'fail' }),
          tb: toCk('b', { style: 'fail' }),
          tc: toCk('c', { style: 'fail' }),
          r1: dbRepl('da', 'db', { style: 'fail' }),
          r2: dbRepl('db', 'dc', { style: 'fail' }),
        },
        flows: [
          { paths: [['ta'], ['tb'], ['tc']], kind: 'fail', rate: 1.5 },
        ],
      }),
    },
    {
      short: 'Two clusters',
      chapter: 'solution',
      title: 'A second cluster in another region, built from Git',
      body: [
        'Harbor Shop builds <code>prod-central</code> in <code>eu-central-1</code>: an independent cluster with its own control plane, CNI and upgrades. Argo CD deploys the same Git repository to both, as in the GitOps lesson. The standby’s Deployments, Services and policies match production without anyone copying them. Upgrades and risky changes roll out to one cluster first, then the other.',
        'Route 53 answers shoppers with a <span class="term">failover record</span>: the primary cluster while its health check passes, the secondary once it fails. When the next bad upgrade breaks <code>prod-west</code>, shoppers move to <code>prod-central</code> in about 15 minutes here. That covers health checks, DNS caching and restoring Orders DB from the bucket.',
      ],
      callout: { kind: 'tip', text: 'Git rebuilds what is declared: Deployments, Services, policies. It cannot rebuild orders. Data still comes from database replication or from Velero’s bucket.' },
      changes: ['~ Two clusters, prod-west and prod-central', '− eu-west-1, zone-a, zone-b, zone-c, cp-a, cp-b, cp-c, Checkout ×3, orders-db-0…2, CNI upgrade and its panel', '+ Route 53 failover record', '+ Git repo harbor-deploy, synced to both by Argo CD', '+ Orders DB in eu-central-1, restored from the bucket', '~ Down for 120 → 15 min', '~ Data lost 0 → 60 min', '~ Blast radius → one cluster'],
      metrics: { rpoMin: { v: 60, tone: 'warn' }, rtoMin: 15, pvBacked: 'yes', blast: { v: 'one cluster', tone: 'good' } },
      scene: twoScene({
        w: { zone: { state: 'down', sub: 'bad CNI upgrade' }, ck: { ...DOWN, sub: 'no Pod network' }, db: { sub: 'unreachable', state: 'dim' } },
        c: { ck: { sub: 'now serving', tags: [tag('failover', 'green')] }, db: { sub: 'restored from bucket' } },
        links: {
          wal: null,
          toW: link('dns', 'ckw', { style: 'fail', fromSide: 'b', toSide: 't', mid: 0.15 }),
          toC: link('dns', 'ckc', { tone: 'slate', fromSide: 'r', toSide: 't', label: 'secondary' }),
        },
        flows: [
          { path: ['ask', 'toC'], kind: 'http', rate: 1.6 },
          { path: ['toW'], kind: 'fail', rate: 0.5 },
          ...gitFlows,
        ],
      }),
    },
    {
      short: 'State',
      chapter: 'tradeoff',
      title: 'Checkout copies easily; Orders DB does not',
      body: [
        'Checkout is stateless, so it can run in both clusters at once: <span class="term">active-active</span>. Route 53 latency records now share the traffic instead of a failover pair. Orders DB cannot. Kubernetes has no volume that spans clusters: the standby needs its own Postgres, fed by streaming replication across regions.',
        'That replication is asynchronous, because a synchronous commit would add a cross-region round trip to every order. So a regional failover loses the last seconds of orders. And someone must decide that eu-west-1 is really gone before promoting. Promote while the old primary still takes writes, and you have two primaries: a <span class="term">split brain</span>.',
      ],
      callout: { kind: 'warn', text: 'Two clusters also mean two control planes to upgrade, two sets of dashboards and a standby that costs money while idle. Split when blast radius, a region outage or data-residency rules justify it.' },
      changes: ['~ prod-west healthy again', '~ Checkout active in both clusters', '~ Route 53 failover record → latency records', '+ Async WAL replication to the Orders DB in eu-central-1', '+ Writes from both Checkouts go to the west primary', '~ Data lost 60 → < 1 min'],
      metrics: { rpoMin: { v: '< 1', tone: 'warn' }, rtoMin: 15, pvBacked: 'yes', blast: { v: 'one cluster', tone: 'good' } },
      scene: twoScene({
        w: { ck: { sub: 'active' } },
        c: {
          ck: { sub: 'active' },
          db: { sub: 'async · seconds behind', tags: [tag('promote by hand', 'amber')] },
        },
        nodes: { dns: dns({ sub: 'latency records' }) },
        links: {
          toC: link('dns', 'ckc', { tone: 'slate', fromSide: 'r', toSide: 't', label: 'active' }),
          toW: link('dns', 'ckw', { tone: 'slate', fromSide: 'b', toSide: 't', mid: 0.15 }),
          writes: link('ckc', 'dbw', { tone: 'violet', style: 'dashed', label: 'writes go west', fromSide: 'b', toSide: 't', toShift: 40 }),
        },
        flows: [
          { paths: [['ask', 'toW'], ['ask', 'toC']], kind: 'http', rate: 2 },
          { path: ['writes'], kind: 'query', rate: 0.6 },
          { path: ['wal'], kind: 'repl', rate: 0.9 },
          ...gitFlows,
        ],
      }),
    },
    {
      short: 'Rehearse',
      chapter: 'insight',
      title: 'A backup you have never restored is a guess',
      body: [
        'Once a quarter, Harbor Shop restores the latest backup into <code>prod-central</code> under another name: <code>velero restore create --from-backup … --namespace-mappings prod:prod-drill</code>. In the lab, the drill copy came up beside the real <code>prod</code> with the same three orders.',
        'The first drill finds what the plan never showed. <code>prod-central</code> has no <code>fast-ssd</code> StorageClass; a Velero ConfigMap can map it to another. One image sits in a registry the region cannot pull from. And restoring Orders DB from the bucket takes 40 minutes, not the 15 planned. Now the RTO is a measurement.',
      ],
      callout: { kind: 'insight', text: 'Time the whole recovery, not only the restore command: installing Velero in an empty cluster, finding the bucket’s credentials, switching DNS.' },
      changes: ['− Git repo (not part of the drill)', '+ S3 bucket harbor-backups restores into prod-drill', '~ prod-central: Checkout and Orders DB restored as prod-drill', '− async WAL link (not part of the drill)', '+ Drill findings panel', '~ Down for 15 → 40 min (measured in the drill)'],
      metrics: { rpoMin: { v: '< 1', tone: 'warn' }, rtoMin: { v: 40, tone: 'warn' }, pvBacked: 'yes', blast: { v: 'one cluster', tone: 'good' } },
      scene: twoScene({
        c: {
          ck: { sub: 'prod-drill', tags: [tag('restored', 'green')] },
          db: { sub: 'prod-drill · 40 min', tags: [tag('slower than planned', 'amber')] },
        },
        nodes: {
          dns: dns({ sub: 'latency records' }),
          git: null,
          bucket: box(480, 358, 'S3 bucket', { icon: 'cloud', tone: 'teal', sub: 'velero restore from here', w: 196, h: 44 }),
          drill: bottom('First restore drill into prod-central', [
            '! StorageClass fast-ssd missing → map it',
            '! image only in a registry eu-central-1 cannot pull',
            '! Orders DB restore: 40 min, not the 15 planned',
          ]),
        },
        links: {
          syncW: null,
          syncC: null,
          wal: null,
          toC: link('dns', 'ckc', { tone: 'slate', fromSide: 'r', toSide: 't', label: 'active' }),
          restore: link('bucket', 'central', { tone: 'teal', fromSide: 'r', toSide: 'b' }),
        },
        flows: [
          { paths: [['ask', 'toW'], ['ask', 'toC']], kind: 'http', rate: 1.6 },
          { path: ['restore'], kind: 'repl', rate: 1 },
        ],
      }),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'What keeps Harbor Shop recoverable',
      body: [
        '<ul class="takeaways">' +
          '<li>Spread workers, the control plane and database replicas over three zones. A zonal disk cannot follow its Pod, so the database needs a replica per zone.</li>' +
          '<li>High availability copies mistakes: a deleted namespace is gone in every zone at once.</li>' +
          '<li>An etcd snapshot restores objects, not volume data, and rewinds the whole cluster. Restore with <code>etcdutl</code>, all API servers stopped.</li>' +
          '<li>Velero backs up a namespace and its volumes (CSI snapshots or Kopia) to a bucket in another region; a Schedule sets the RPO.</li>' +
          '<li>A second cluster, deployed from the same Git repo behind DNS failover, limits the blast radius; the database is the hard part. Rehearse restores to measure the RTO.</li>' +
          '</ul>',
      ],
      callout: { kind: 'next', text: 'Next up: <b>Design a Production SaaS Platform on Kubernetes</b>. Module 09 puts the pieces of this course together into one architecture.' },
      changes: ['~ Both clusters healthy, Checkout active-active', '− S3 bucket, drill namespace and findings', '+ Git repo back', '+ Panel: Harbor Shop’s recovery plan'],
      metrics: { rpoMin: { v: '< 1', tone: 'good' }, rtoMin: { v: 40, tone: 'warn' }, pvBacked: { v: 'yes', tone: 'good' }, blast: { v: 'one cluster', tone: 'good' } },
      scene: twoScene({
        w: { ck: { sub: 'active' } },
        c: { ck: { sub: 'active' } },
        nodes: {
          dns: dns({ sub: 'latency records' }),
          sum: bottom('Harbor Shop’s recovery plan', [
            '+ 3 zones per cluster · 2 clusters · 2 regions',
            '+ Velero hourly + WAL archive → bucket in eu-central-1',
            '+ restore drill every quarter: 40 min, measured',
          ]),
        },
        links: {
          toC: link('dns', 'ckc', { tone: 'slate', fromSide: 'r', toSide: 't', label: 'active' }),
          toW: link('dns', 'ckw', { tone: 'slate', fromSide: 'b', toSide: 't', mid: 0.15 }),
        },
        flows: [
          { paths: [['ask', 'toW'], ['ask', 'toC']], kind: 'http', rate: 2 },
          { path: ['wal'], kind: 'repl', rate: 0.8 },
          ...gitFlows,
        ],
      }),
    },
  ],
};
