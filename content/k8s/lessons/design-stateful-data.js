import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// The cast. Top half: Orders DB, one Postgres instance per zone (zone-a, zone-b, zone-c), the
// operator top left, the backup bucket top right, Checkout on the left writing through the
// Service orders-db-rw (below the zones). Bottom half: the orders queue and the Fulfillment
// workers, the node pool Analytics runs on, and the step's config card bottom right.
const ZX = { 1: 270, 2: 435, 3: 600 };
const ZONE = { 1: 'zone-a', 2: 'zone-b', 3: 'zone-c' };
// orders-db-3 sits 1 px lower so a link from orders-db-1's top to its top can bridge over orders-db-2.
const DBY = { 1: 188, 2: 188, 3: 189 };

const operator = (o = {}) => box(82, 50, 'CloudNativePG', { icon: 'controller', tone: 'blue', sub: 'operator', h: 44, ...o });
const checkout = (o = {}) => box(80, 180, 'Checkout', { icon: 'service', tone: 'blue', sub: 'prod', ...o });
const backups = (o = {}) => box(715, 50, 'Backups', { icon: 'disk', tone: 'teal', sub: 'S3 · eu-central-1', h: 44, ...o });
const zoneOf = (i, o = {}) => zone(ZX[i], 180, 160, 150, ZONE[i], { tone: 'slate', ...o });
const db = (i, o = {}) => box(ZX[i], DBY[i], `orders-db-${i}`, { icon: 'db', tone: 'violet', h: 50, ...o });
const svc = (label, o = {}) => box(435, 298, label, { icon: 'split', tone: 'blue', sub: 'Service', h: 40, ...o });
const queue = (o = {}) => box(80, 355, 'orders queue', { icon: 'stream', tone: 'slate', sub: 'SQS', h: 44, ...o });
const fulfillment = (o = {}) => box(300, 355, 'Fulfillment', { icon: 'truck', tone: 'teal', ...o });
const pool = (label, o = {}) => zone(205, 455, 330, 70, label, { tone: 'slate', ...o });
const analytics = (o = {}) => box(205, 467, 'Analytics', { icon: 'chart', tone: 'violet', h: 40, ...o });
const card = (title, lines) => panel(600, 420, title, lines, { w: 380 });

const DOWN = { state: 'down', tone: 'red' };

// A replication link from the primary p to replica r; non-adjacent zones bridge over the middle one.
function replLink(p, r, sync) {
  const o = { tone: 'violet', style: sync ? 'solid' : 'dashed' };
  if (Math.abs(p - r) === 1) return link(`db${p}`, `db${r}`, { ...o, fromSide: p < r ? 'r' : 'l', toSide: p < r ? 'l' : 'r' });
  return link(`db${p}`, `db${r}`, { ...o, fromSide: 't', toSide: 't', fromShift: p < r ? 35 : -35, toShift: p < r ? -35 : 35, mid: -16, label: sync ? 'sync' : 'async' });
}

/**
 * dbs: { 1: opts, 2: opts, 3: opts } for the instances drawn; primary: which one Checkout writes to.
 * repl: [[from, to]], sync: whether those streams are synchronous. zones: per-zone options.
 */
function world({ dbs, primary, repl = [], sync = false, zones = {}, svcLabel = 'orders-db-rw', op = null, bk = {}, wal = false, dump = false, writes = 'ok', q, ful, pl = ['On-demand nodes', {}], an = {}, c }) {
  const nodes = { checkout: checkout(), za: zoneOf(1, zones[1]), zb: zoneOf(2, zones[2]), zc: zoneOf(3, zones[3]) };
  for (const [i, o] of Object.entries(dbs)) nodes[`db${i}`] = db(+i, o);
  nodes.svc = svc(svcLabel);
  if (op) nodes.operator = operator(op);
  nodes.backups = backups(bk);
  Object.assign(nodes, { queue: queue(q), ful: fulfillment(ful), pool: pool(...pl), analytics: analytics(an), card: c });

  const links = {
    c2svc: link('checkout', 'svc', { fromSide: 'b', toSide: 'l', fromShift: 25, tone: 'violet', label: ':5432', labelAt: 0.75 }),
    svc2db: link('svc', `db${primary}`, { fromSide: 't', toSide: 'b', ...(writes === 'ok' ? { tone: 'violet' } : { style: 'fail' }) }),
    c2q: link('checkout', 'queue', { fromSide: 'b', toSide: 't', fromShift: -30, toShift: -30, tone: 'slate' }),
    q2f: link('queue', 'ful', { tone: 'teal' }),
  };
  const flows = [
    writes === 'ok' ? { path: ['c2svc', 'svc2db'], kind: 'query', bounce: true, back: 'ack', rate: 0.7 } : { path: ['c2svc', 'svc2db'], kind: 'denied', rate: 0.6 },
    { path: ['c2q'], kind: 'record', rate: 0.8 },
    { path: ['q2f'], kind: 'record', rate: 0.6 },
  ];
  for (const [p, r] of repl) {
    links[`r${p}${r}`] = replLink(p, r, sync);
    flows.push(sync ? { path: [`r${p}${r}`], kind: 'repl', bounce: true, back: 'ack', rate: 0.6 } : { path: [`r${p}${r}`], kind: 'repl', rate: 0.6 });
  }
  if (wal) {
    links.wal = link(`db${primary}`, 'backups', { fromSide: 't', toSide: 'l', tone: 'teal', label: 'WAL', labelAt: 0.8 });
    flows.push({ path: ['wal'], kind: 'repl', rate: 0.5 });
  }
  if (dump) {
    links.dump = link(`db${primary}`, 'backups', { fromSide: 't', toSide: 'l', tone: 'teal', style: 'dashed', label: 'pg_dump 01:00', labelAt: 0.8 });
  }
  return scene(nodes, links, flows);
}

// Recurring pieces.
const Q_BACKLOG = { sub: '1,200 waiting', state: 'hot' };
const Q_OK = { sub: '40 waiting' };
const FUL_CPU = { sub: 'CPU HPA · 1 worker' };
const FUL_KEDA = { sub: 'KEDA 0–12 · now 8' };
const ON_DEMAND = ['On-demand nodes', { sub: 'nightly 02:00' }];
const SPOT = ['Spot nodes', { tone: 'orange', sub: 'Karpenter · tainted' }];
const AN_SPOT = { sub: 'CronJob · reads -ro' };
const REPLICA = { sub: 'replica' };
const PRIMARY = { sub: 'primary' };
const FINAL_DBS = { 1: { sub: 'primary' }, 2: REPLICA, 3: REPLICA };

const bucket = { tags: [tag('snapshots daily', 'teal')] };

const finalScene = (c, extra = {}) =>
  world({
    dbs: FINAL_DBS,
    primary: 1,
    repl: [[1, 2], [1, 3]],
    sync: true,
    op: {},
    bk: bucket,
    wal: true,
    q: Q_OK,
    ful: { sub: 'KEDA 0–12 · grace 120 s' },
    pl: SPOT,
    an: AN_SPOT,
    c,
    ...extra,
  });

export default {
  id: 'design-stateful-data',
  title: 'Design Stateful Data & Queue Workers on Kubernetes',
  summary: 'Orders DB, the fulfillment queue and nightly batch, built from earlier lessons: zones, backups, scaling, Spot.',
  minutes: 12,
  level: 'advanced',
  metrics: [
    { key: 'rpo', label: 'Restore RPO', unit: 'min', better: 'lower' },
    { key: 'zone', label: 'Zone failure' },
    { key: 'lag', label: 'Orders waiting', better: 'lower' },
    { key: 'savings', label: 'Batch saving', unit: '%', better: 'higher' },
  ],
  legend: [
    ['query', 'SQL write'],
    ['ack', 'commit / ack'],
    ['repl', 'WAL stream'],
    ['record', 'order message'],
    ['denied', 'failed or waiting'],
  ],
  goals: [
    { text: 'How an operator places one Postgres instance per zone on disks that stay put', step: 2 },
    { text: 'Why asynchronous failover loses orders, and what synchronous commit costs', step: 5 },
    { text: 'How the lease, the isolation check and synchronous commit prevent two primaries', step: 6 },
    { text: 'How snapshots plus archived WAL cut a restore’s data loss to about a minute', step: 7 },
    { text: 'Why queue workers scale on backlog and must finish their work on SIGTERM', step: 9 },
    { text: 'How to run batch work on Spot nodes, and when a managed database is the better buy', step: 11 },
  ],
  quiz: [
    {
      q: 'zone-b is cut off from the other zones but keeps running. Its primary, orders-db-2, still has Checkout connections from zone-b. Why are none of their orders confirmed?',
      options: [
        'Each commit waits for a standby in another zone, which it cannot reach',
        'Kubernetes deletes a Pod as soon as its node stops reporting',
        'The primary’s PodDisruptionBudget blocks writes while it is unhealthy',
      ],
      answer: 0,
      why: 'With <code>synchronous: {method: any, number: 1}</code>, a commit is confirmed only once one standby has it on disk. The partitioned primary reaches none, so its commits wait. Kubernetes cannot stop a Pod on a node it cannot reach, and a PDB only gates evictions.',
    },
    {
      q: 'At 14:10 a migration overwrites every order’s status. All three instances are healthy and in sync. How does Harbor Shop get the data back?',
      options: [
        'Fail over to a synchronous replica, which still has the old rows',
        'Restore the 01:00 snapshot and replay archived WAL to 14:09',
        'Restore last week’s base backup from the bucket, without WAL',
      ],
      answer: 1,
      why: 'Replicas copy the bad write within moments, so failing over changes nothing. A base backup (here the daily snapshot) plus the WAL archive allows recovery to just before the mistake; a base backup alone loses everything since it was taken.',
    },
    {
      q: 'After the evening rush, a few orders get two shipping labels. It happens only while KEDA is scaling Fulfillment down. What is the durable fix?',
      options: [
        'Set <code>minReplicaCount: 1</code> so the workers never scale to zero',
        'Scale on CPU again, so that scale-in happens less often',
        'Finish the order in hand on SIGTERM and make processing idempotent',
      ],
      answer: 2,
      why: 'You cannot choose which workers scale-in removes. A worker killed mid-order never deletes its message, so SQS delivers it again. Finishing on SIGTERM inside <code>terminationGracePeriodSeconds</code> fixes the usual case; idempotency by order id covers the rest, since delivery is at least once.',
    },
    {
      q: 'Four Spot reclaims in one night mark the nightly Analytics Job Failed with <code>backoffLimit: 3</code>. Which change keeps reclaims from using up its retries?',
      options: [
        'Raise <code>backoffLimit</code> to 100 so there are always retries left',
        'A <code>podFailurePolicy</code> rule that ignores Pods with the <code>DisruptionTarget</code> condition',
        'Switch the CronJob to <code>concurrencyPolicy: Replace</code>',
      ],
      answer: 1,
      why: 'Pods removed by a drain or by Pod garbage collection carry <code>DisruptionTarget</code>; an <code>Ignore</code> rule retries them without counting. A real bug still fails the Job once its 3 retries are used up. Raising the limit would also retry real bugs 100 times.',
    },
  ],
  steps: [
    {
      short: 'Start',
      chapter: 'setup',
      title: 'Three kinds of work, one Deployment habit',
      body: [
        'Harbor Shop’s web tier is designed. Three workloads behind it are not yet.',
        '<ul><li><b>Orders DB</b>: one Postgres Pod in a Deployment, on one 20Gi gp3 disk in zone-a, dumped with <code>pg_dump</code> at 01:00.</li><li><b>Fulfillment</b>: one worker on a CPU HPA, while 1,200 orders wait in an SQS queue.</li><li><b>Analytics</b>: a nightly CronJob at 02:00 on the same on-demand nodes as the shop.</li></ul>',
        'This lesson redesigns each from parts earlier lessons built. Sizes, counts, times and prices here are illustrative.',
      ],
      callout: { kind: 'insight', text: 'A zone-a outage takes Orders DB down: its disk cannot follow it to another zone (<b>High Availability, Velero Backups &amp; Multi-Cluster</b>). A restore from the nightly dump may lose up to 24 hours.' },
      metrics: { rpo: { v: 1440, tone: 'bad' }, zone: { v: 'DB down', tone: 'bad' }, lag: { v: 1200, tone: 'bad' }, savings: 0 },
      scene: world({
        dbs: { 1: { sub: '1 Pod · 20Gi gp3' } },
        primary: 1,
        svcLabel: 'orders-db',
        bk: { sub: 'S3 bucket' },
        dump: true,
        q: Q_BACKLOG,
        ful: FUL_CPU,
        pl: ON_DEMAND,
        c: card('Starting point', [
          '! orders-db: 1 Pod, 1 disk, zone-a',
          '! backup: pg_dump nightly at 01:00',
          '! Fulfillment: CPU HPA, 1 worker',
          '! Analytics: on-demand nodes',
        ]),
      }),
    },
    {
      short: 'Operator',
      chapter: 'solution',
      title: 'An operator runs three instances, one per zone',
      body: [
        'From <b>Custom Resources &amp; the Operator Pattern</b>: Harbor Shop installs <span class="term">CloudNativePG</span>, an open-source Postgres operator, and applies one <code>Cluster</code> (<code>postgresql.cnpg.io/v1</code>) named orders-db, <code>instances: 3</code>. Moving the data across is a migration of its own, not shown.',
        'Its disks come from fast-ssd-retain (<b>Volumes, PersistentVolumes &amp; CSI</b>). <code>WaitForFirstConsumer</code> makes each disk in its Pod’s zone, and <code>reclaimPolicy: Retain</code> keeps it if its claim is deleted. Required anti-affinity on <code>topology.kubernetes.io/zone</code> puts one instance in each zone.',
      ],
      callout: { kind: 'tip', text: 'In <b>Taints, Topology Spread &amp; Disruption Budgets</b>, required zone anti-affinity capped Checkout at one Pod per zone. For a three-instance database that cap is the point.' },
      changes: ['+ CloudNativePG operator', '+ orders-db-2 in zone-b, orders-db-3 in zone-c, streaming from orders-db-1', '~ Service orders-db → orders-db-rw', '~ Zone failure: DB down → fails over'],
      metrics: { rpo: { v: 1440, tone: 'bad' }, zone: { v: 'fails over', tone: 'warn' }, lag: { v: 1200, tone: 'bad' }, savings: 0 },
      scene: world({
        dbs: { 1: PRIMARY, 2: REPLICA, 3: REPLICA },
        primary: 1,
        repl: [[1, 2], [1, 3]],
        op: {},
        bk: { sub: 'S3 bucket' },
        dump: true,
        q: Q_BACKLOG,
        ful: FUL_CPU,
        pl: ON_DEMAND,
        c: card('Cluster orders-db (postgresql.cnpg.io/v1)', [
          '  instances: 3',
          '  storage: 20Gi · class fast-ssd-retain',
          '+ affinity.topologyKey: …/zone',
          '+ affinity.podAntiAffinityType: required',
        ]),
      }),
    },
    {
      short: 'No STS',
      chapter: 'technique',
      title: 'No StatefulSet underneath: the operator owns Pods and claims',
      body: [
        '<b>StatefulSets &amp; Stable Identity</b> gave Orders DB names, its own disks and an order. CloudNativePG does that work itself, without a StatefulSet. It creates Pods orders-db-1, -2 and -3, numbered from 1 where a StatefulSet starts at -0, and claims of the same names. It tracks which one is the primary.',
        'Knowing roles, it updates replicas before the primary. It also grows claims in place when the class allows it, with <code>allowVolumeExpansion: true</code> from <b>Volume Snapshots, Expansion &amp; Stateful Trade-Offs</b>. A StatefulSet’s fixed <code>volumeClaimTemplates</code> cannot. Checkout writes through the Service orders-db-rw, which always selects the primary.',
      ],
      callout: { kind: 'tip', text: 'It also creates two PodDisruptionBudgets: one for the primary, <code>minAvailable: 1</code>, and one for the replicas, <code>minAvailable: 1</code> of 2. Before a drain evicts the primary, the operator switches over: a replica is promoted first.' },
      changes: ['+ PDB and claim tags on each instance', '~ Card: what the operator created'],
      metrics: { rpo: { v: 1440, tone: 'bad' }, zone: { v: 'fails over', tone: 'warn' }, lag: { v: 1200, tone: 'bad' }, savings: 0 },
      scene: world({
        dbs: { 1: { ...PRIMARY, tags: [tag('PDB primary', 'green')] }, 2: { ...REPLICA, tags: [tag('PDB replicas', 'green')] }, 3: { ...REPLICA, tags: [tag('PDB replicas', 'green')] } },
        primary: 1,
        repl: [[1, 2], [1, 3]],
        op: {},
        bk: { sub: 'S3 bucket' },
        dump: true,
        q: Q_BACKLOG,
        ful: FUL_CPU,
        pl: ON_DEMAND,
        c: card('What the operator created (prod)', [
          '+ Pods + PVCs orders-db-1, -2, -3',
          '+ Services orders-db-rw, -ro, -r',
          '+ PDB orders-db-primary  minAvailable 1',
          '+ PDB orders-db (replicas) minAvailable 1',
          '# no StatefulSet',
        ]),
      }),
    },
    {
      short: 'Async loss',
      chapter: 'problem',
      title: 'Zone-a fails, and the newest orders vanish',
      body: [
        'At 21:00 zone-a loses power. The operator sees the primary fail, promotes orders-db-2 and points orders-db-rw at it. Checkout reconnects, and orders-db-3 now streams from orders-db-2.',
        'But replication was <span class="term">asynchronous</span>: orders-db-1 confirmed each commit to Checkout before its replicas had it. The last orders it confirmed never reached orders-db-2. Shoppers hold confirmation emails for orders the database no longer has.',
      ],
      callout: { kind: 'warn', text: 'CloudNativePG leaves synchronous replication off unless you configure it. A failover is only as complete as the replica that takes over.' },
      changes: ['~ zone-a down: orders-db-1 lost', '~ orders-db-2 promoted; orders-db-rw → orders-db-2', '~ Zone failure: fails over → loses orders'],
      metrics: { rpo: { v: 1440, tone: 'bad' }, zone: { v: 'loses orders', tone: 'bad' }, lag: { v: 1200, tone: 'bad' }, savings: 0 },
      scene: world({
        dbs: { 1: { ...DOWN, sub: 'power lost' }, 2: { ...PRIMARY, tags: [tag('promoted', 'amber')] }, 3: REPLICA },
        primary: 2,
        repl: [[2, 3]],
        zones: { 1: { state: 'down', sub: 'power lost' } },
        op: {},
        bk: { sub: 'S3 bucket' },
        dump: true,
        q: Q_BACKLOG,
        ful: FUL_CPU,
        pl: ON_DEMAND,
        c: card('Failover with asynchronous replication', [
          '! 21:00 zone-a down, orders-db-1 gone',
          '+ orders-db-2 promoted · -rw → it',
          '! its last commits never reached -2',
          '! confirmed orders: lost',
        ]),
      }),
    },
    {
      short: 'Sync',
      chapter: 'solution',
      title: 'Synchronous commit: another zone must have every order',
      body: [
        'Zone-a returns, and orders-db-1 restarts, finds it is no longer the primary and rejoins as a replica. Harbor Shop adds <code>postgresql.synchronous: {method: any, number: 1}</code>. The operator writes <code>synchronous_standby_names</code> as <code>ANY 1 (…)</code>.',
        'Now each commit waits until one standby has written it to disk, in another zone. With the default <code>dataDurability: required</code>, writes pause rather than go unprotected if no standby answers. Losing a zone now loses no confirmed order.',
      ],
      callout: { kind: 'insight', text: 'Every commit now pays a round trip to another zone. That is the price of a zone failure that loses nothing.' },
      changes: ['~ zone-a back; orders-db-1 rejoins as a replica', '+ Synchronous streams from orders-db-2 to both replicas', '~ Zone failure: loses orders → no loss'],
      metrics: { rpo: { v: 1440, tone: 'bad' }, zone: { v: 'no loss', tone: 'good' }, lag: { v: 1200, tone: 'bad' }, savings: 0 },
      scene: world({
        dbs: { 1: { ...REPLICA, tags: [tag('rejoined', 'green')] }, 2: PRIMARY, 3: REPLICA },
        primary: 2,
        repl: [[2, 1], [2, 3]],
        sync: true,
        op: {},
        bk: { sub: 'S3 bucket' },
        dump: true,
        q: Q_BACKLOG,
        ful: FUL_CPU,
        pl: ON_DEMAND,
        c: card('Cluster orders-db (excerpt)', [
          '+ postgresql.synchronous:',
          '+   method: any',
          '+   number: 1',
          '#   dataDurability: required (default)',
        ]),
      }),
    },
    {
      short: 'Partition',
      chapter: 'technique',
      title: 'Zone-b is cut off, not dead: still only one primary',
      body: [
        'Weeks later zone-b’s network is cut, but its machines run on. orders-db-2 is still a primary, and zone-b’s Checkout Pods still reach it. A StatefulSet avoided two primaries by refusing a second Pod (<b>StatefulSets &amp; Stable Identity</b>). The operator promotes an existing replica instead, so it needs other guards.',
        'Three hold. Commits on orders-db-2 wait for a standby it cannot reach, so none is confirmed. Only the holder of the <span class="term">primary lease</span>, a Lease object in the API, may promote. orders-db-2 cannot renew it, so after 15 s (the default) orders-db-1 takes it. And the <span class="term">isolation check</span> fails orders-db-2’s liveness probe, as it reaches neither the API nor a peer, so the kubelet restarts it.',
      ],
      callout: { kind: 'warn', text: 'That restart is a smart shutdown: open sessions may keep trying to commit for up to 180 s by default. Here synchronous commit keeps them from succeeding.' },
      changes: ['~ zone-b cut off: orders-db-2 isolated, its commits wait', '~ orders-db-1 promoted; orders-db-rw → orders-db-1', '+ Synchronous stream from orders-db-1 to orders-db-3'],
      metrics: { rpo: { v: 1440, tone: 'bad' }, zone: { v: 'no loss', tone: 'good' }, lag: { v: 1200, tone: 'bad' }, savings: 0 },
      scene: world({
        dbs: { 1: { ...PRIMARY, tags: [tag('lease holder', 'green')] }, 2: { sub: 'isolated', state: 'dim', tags: [tag('commits wait', 'red')] }, 3: REPLICA },
        primary: 1,
        repl: [[1, 3]],
        sync: true,
        zones: { 2: { dashed: true, sub: 'cut off' } },
        op: {},
        bk: { sub: 'S3 bucket' },
        dump: true,
        q: Q_BACKLOG,
        ful: FUL_CPU,
        pl: ON_DEMAND,
        c: card('Why orders-db-2 cannot fork the data', [
          '! commits wait: no standby reachable',
          '+ lease not renewed → 15 s → -1 takes it',
          '+ liveness: no API, no peer → restart',
          '# later: restarts, rejoins as replica',
        ]),
      }),
    },
    {
      short: 'Backups',
      chapter: 'solution',
      title: 'Snapshots for a fast start, archived WAL for the last minute',
      body: [
        'Replicas copy a bad migration within moments (<b>Volume Snapshots, Expansion &amp; Stateful Trade-Offs</b>), so a restore still means last night’s dump. The operator now does what that lesson did by hand.',
        'A <code>ScheduledBackup</code> takes a daily online <code>VolumeSnapshot</code>, by default from a standby, between <code>pg_backup_start</code> and <code>pg_backup_stop</code>. The Barman Cloud plugin archives WAL to the bucket in eu-central-1, with <code>archive_timeout</code> lowered from the operator’s 5min to 60s. A weekly base backup goes there too: WAL alone cannot be restored.',
      ],
      callout: { kind: 'tip', text: 'Use a VolumeSnapshotClass with <code>deletionPolicy: Retain</code> and keep the bucket in another region. The deleted namespace in <b>High Availability, Velero Backups &amp; Multi-Cluster</b> took its snapshots with it.' },
      changes: ['~ zone-b back; orders-db-2 rejoins as a replica', '+ Daily snapshots and WAL archiving to the bucket', '− pg_dump', '~ Restore RPO 1440 → 1 min'],
      metrics: { rpo: { v: 1, tone: 'good' }, zone: 'no loss', lag: { v: 1200, tone: 'bad' }, savings: 0 },
      scene: world({
        dbs: FINAL_DBS,
        primary: 1,
        repl: [[1, 2], [1, 3]],
        sync: true,
        op: {},
        bk: bucket,
        wal: true,
        q: Q_BACKLOG,
        ful: FUL_CPU,
        pl: ON_DEMAND,
        c: card('Backups for orders-db', [
          '+ ScheduledBackup "0 0 1 * * *" daily',
          '+   method: volumeSnapshot (online)',
          '+ ScheduledBackup weekly, method: plugin',
          '+ WAL → S3 · archive_timeout: 60s',
        ]),
      }),
    },
    {
      short: 'KEDA',
      chapter: 'solution',
      title: 'Fulfillment scales on the backlog, down to zero',
      body: [
        'From <b>HPA, VPA &amp; Event-Driven Scaling</b>: the CPU HPA kept one worker, idle on the carrier API, while orders piled up. A KEDA <code>ScaledObject</code> now scales Fulfillment on the queue’s length, 150 messages per worker: ceil(1,200 ÷ 150) = 8 workers, at most <code>maxReplicaCount: 12</code>.',
        'Within minutes 40 orders are left. With the default <code>minReplicaCount: 0</code>, KEDA removes the last worker after the queue stays empty for the 300 s <code>cooldownPeriod</code>. It starts one again when an order arrives.',
      ],
      callout: { kind: 'tip', text: 'New workers need room. Pending Pods bring Karpenter’s new nodes, as in <b>Cluster Autoscaler, Karpenter &amp; Preemption</b>.' },
      changes: ['~ Fulfillment: CPU HPA, 1 worker → KEDA, 8 workers', '~ Orders waiting 1,200 → 40'],
      metrics: { rpo: 1, zone: 'no loss', lag: { v: 40, tone: 'good' }, savings: 0 },
      scene: world({
        dbs: FINAL_DBS,
        primary: 1,
        repl: [[1, 2], [1, 3]],
        sync: true,
        op: {},
        bk: bucket,
        wal: true,
        q: Q_OK,
        ful: { ...FUL_KEDA, tags: [tag('8 workers', 'green')] },
        pl: ON_DEMAND,
        c: card('ScaledObject fulfillment (KEDA)', [
          '  trigger: SQS queue length, 150 each',
          '+ ceil(1,200 ÷ 150) = 8 workers',
          '  minReplicaCount 0 (default) · max 12',
          '# cooldownPeriod 300 s (default)',
        ]),
      }),
    },
    {
      short: 'Scale-in',
      chapter: 'technique',
      title: 'Scale-in must not cut an order in half',
      body: [
        'The backlog drains and KEDA’s HPA drops Fulfillment from 8 workers to ceil(40 ÷ 150) = 1. KEDA’s docs warn that you cannot choose which Pods go. One was halfway through order 1042: it ignored SIGTERM and was SIGKILLed when the default 30 s grace period ran out (<b>Probes &amp; Graceful Shutdown</b>).',
        'Its message was never deleted, so SQS delivered it again after its visibility timeout, and the remaining worker bought a second label. The fix: on SIGTERM a worker takes no new messages and finishes the one in hand. <code>terminationGracePeriodSeconds: 120</code> covers the slowest order, and orders are processed idempotently, by order id.',
      ],
      callout: { kind: 'insight', text: 'SQS delivers at least once, so a duplicate can arrive even without a kill. Idempotency is the real guarantee; the grace period only makes duplicates rare.' },
      changes: ['~ Fulfillment 8 → 1 worker, grace 120 s', '~ Card: shutdown and duplicate handling'],
      metrics: { rpo: 1, zone: 'no loss', lag: { v: 40, tone: 'good' }, savings: 0 },
      scene: world({
        dbs: FINAL_DBS,
        primary: 1,
        repl: [[1, 2], [1, 3]],
        sync: true,
        op: {},
        bk: bucket,
        wal: true,
        q: Q_OK,
        ful: { sub: 'KEDA 0–12 · grace 120 s', tags: [tag('1 worker', 'slate')] },
        pl: ON_DEMAND,
        c: card('Worker shutdown', [
          '! before: SIGKILL at 30 s, mid-order',
          '! message redelivered → 2 labels',
          '+ SIGTERM: stop polling, finish, delete',
          '+ grace 120 s · idempotent by order id',
        ]),
      }),
    },
    {
      short: 'Spot',
      chapter: 'solution',
      title: 'Analytics moves to Spot nodes, built to be interrupted',
      body: [
        'From <b>DaemonSets, Jobs &amp; CronJobs</b>: the Analytics CronJob keeps its 02:00 schedule, now with <code>concurrencyPolicy: Forbid</code>. From <b>Cluster Autoscaler, Karpenter &amp; Preemption</b>: a Karpenter NodePool makes tainted Spot nodes. The Job’s toleration and node affinity on <code>karpenter.sh/capacity-type: spot</code> keep it there. It reads orders-db-ro, never the primary.',
        'AWS can reclaim a Spot node with a two-minute warning; Karpenter, given its interruption queue, then drains it. A <code>podFailurePolicy</code> rule ignores Pods with the <code>DisruptionTarget</code> condition, so reclaims do not use up <code>backoffLimit: 3</code>.',
      ],
      callout: { kind: 'tip', text: 'AWS advertises Spot at up to 90% off On-Demand. Here Spot costs an illustrative 35% of the On-Demand price, so the batch costs 65% less. Set <code>activeDeadlineSeconds</code> so a night of reclaims still ends.' },
      changes: ['~ On-demand nodes → Spot nodes (Karpenter, tainted)', '~ Analytics: toleration, reads orders-db-ro', '~ Batch saving 0 → 65%'],
      metrics: { rpo: 1, zone: 'no loss', lag: 40, savings: { v: 65, tone: 'good' } },
      scene: world({
        dbs: FINAL_DBS,
        primary: 1,
        repl: [[1, 2], [1, 3]],
        sync: true,
        op: {},
        bk: bucket,
        wal: true,
        q: Q_OK,
        ful: { sub: 'KEDA 0–12 · grace 120 s' },
        pl: SPOT,
        an: AN_SPOT,
        c: card('CronJob analytics (batch/v1)', [
          '  schedule "0 2 * * *" · Forbid',
          '+ toleration + affinity: capacity-type spot',
          '+ podFailurePolicy: DisruptionTarget → Ignore',
          '  backoffLimit: 3 · restartPolicy: Never',
        ]),
      }),
    },
    {
      short: 'Managed',
      chapter: 'tradeoff',
      title: 'Or let a cloud provider run the database',
      body: [
        'Harbor Shop now runs the operator, its CRDs and backup plugin, the upgrades of each, and the restore drills. The operator has rights across the cluster, and its CRDs are shared by every team (<b>Custom Resources &amp; the Operator Pattern</b>).',
        'Amazon RDS sells the same shape. A Multi-AZ DB cluster has a writer and two readable standbys in three Availability Zones, and a commit needs one standby’s acknowledgement. AWS runs the failover and the backups, including point-in-time restores. Checkout would reach a DNS name outside the cluster. A NetworkPolicy egress rule allows it with an <code>ipBlock</code> for the database subnets’ CIDR (<b>NetworkPolicies &amp; Zero-Trust Traffic</b>).',
      ],
      callout: { kind: 'insight', text: 'Run Postgres in the cluster when you need what a managed service will not give you: particular versions or extensions, or one setup across clouds. Otherwise, buying it removes the riskiest work on this page.' },
      changes: ['~ Operator and Backups tagged: yours to run', '~ Card: in-cluster vs managed'],
      metrics: { rpo: 1, zone: 'no loss', lag: 40, savings: 65 },
      scene: finalScene(
        card('Who runs Orders DB?', [
          '#             CloudNativePG    RDS',
          '  failover    operator         AWS',
          '  backups     plugin + bucket  AWS',
          '  servers     your nodes       AWS',
          '  versions    your choice      AWS’s list',
        ]),
        { op: { tags: [tag('you run it', 'amber')] }, bk: { tags: [tag('you test restores', 'amber')] } },
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Harbor Shop’s data and workers, end to end',
      body: [
        `<ul class="takeaways">
          <li><b>Placement:</b> an operator runs one Postgres instance per zone, on <code>WaitForFirstConsumer</code> disks with <code>Retain</code>, guarded by its own PDBs.</li>
          <li><b>Failover:</b> asynchronous replication loses the newest commits; <code>synchronous: any 1</code> keeps every confirmed order in a second zone.</li>
          <li><b>One primary:</b> the lease, the isolation check and synchronous commit stop a cut-off primary from forking the data.</li>
          <li><b>Restores:</b> daily snapshots plus WAL archived every 60 s to another region bring a restore to about a minute of loss.</li>
          <li><b>Workers and batch:</b> KEDA scales on backlog, workers finish on SIGTERM and stay idempotent, and Spot batch ignores disruptions in its retry count.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>When Not to Use Kubernetes</b>. Everything in these two designs has a running cost; sometimes a simpler platform is the better design.' },
      changes: ['~ Card: the design'],
      metrics: { rpo: 1, zone: 'no loss', lag: 40, savings: 65 },
      scene: finalScene(
        card('Harbor Shop’s stateful design', [
          '+ CloudNativePG · 3 zones · sync any 1',
          '+ snapshots daily · WAL 60s · eu-central-1',
          '+ KEDA on queue length · grace 120 s',
          '+ Analytics on Spot · DisruptionTarget',
        ]),
      ),
    },
  ],
};
