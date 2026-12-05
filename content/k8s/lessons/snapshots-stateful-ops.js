import { box, log, zone, panel, link, tag, mark, scene } from '../../../engine/kit.js';

// The cast: Harbor Shop's Orders DB primary orders-db-0 (StatefulSet from the last lesson) on its
// claim data-orders-db-0, a gp3 EBS volume made by the ebs.csi.aws.com driver through the fast-ssd
// StorageClass (volumes lesson). Row A (y 62) holds control objects, row B (y 190) the data path,
// row C (y 300) whatever the step adds. Sizes, times and restore durations are illustrative.
const checkout = (o = {}) => box(75, 190, 'Checkout', { icon: 'service', tone: 'blue', sub: 'prod', h: 50, ...o });
const db = (o = {}) => box(255, 190, 'orders-db-0', { icon: 'db', tone: 'violet', sub: 'primary · Postgres', h: 50, ...o });
const claim = (x, y, name, o = {}) => box(x, y, name, { icon: 'file', tone: 'teal', h: 50, ...o });
const vol = (x, y, name, o = {}) => box(x, y, name, { icon: 'disk', tone: 'teal', h: 50, ...o });
const pvc = (o = {}) => claim(445, 190, 'data-orders-db-0', { sub: '20Gi · fast-ssd', ...o });
const ebs = (o = {}) => vol(655, 190, 'EBS volume', { sub: 'gp3 · 20 GiB', ...o });
const sc = (o = {}) => box(445, 62, 'fast-ssd', { icon: 'gear', tone: 'teal', sub: 'StorageClass', h: 48, ...o });
const csi = (o = {}) => box(655, 62, 'EBS CSI driver', { icon: 'controller', tone: 'blue', sub: 'ebs.csi.aws.com', h: 48, ...o });
const ops = (o = {}) => box(445, 300, 'Ops engineer', { icon: 'user', tone: 'slate', sub: 'kubectl patch', h: 48, ...o });
const bottom = (title, lines, o = {}) => panel(400, 432, title, lines, { w: 560, ...o });
// Hourly EBS snapshots, one cell per hour (10:00 … 14:00).
const snaps = (to, o = {}) => log(600, 305, 'snapshots', {
  slots: 6, to, keys: ['10', '11', '12', '13', '14', '15'].slice(0, to), offsets: false, tone: 'teal', ...o,
});

const sql = (o = {}) => link('checkout', 'db', { tone: 'blue', ...o });
const mount = (o = {}) => link('db', 'pvc', { tone: 'teal', heads: 'none', ...o });
const bound = (o = {}) => link('pvc', 'ebs', { tone: 'teal', heads: 'none', ...o });
const queries = (rate = 1.2) => ({ path: ['sql'], kind: 'query', bounce: true, back: 'ack', rate });
const writes = (rate = 1) => ({ path: ['mount', 'bound'], kind: 'repl', rate });

// Steps 1–4: the data path, the StorageClass and the driver.
const growScene = ({ nodes = {}, links = {}, flows = [], d = {}, c = {}, e = {}, s = {}, drv = {} } = {}) => scene(
  { checkout: checkout(), db: db(d), pvc: pvc(c), ebs: ebs(e), sc: sc(s), csi: csi(drv), ...nodes },
  { sql: sql(), mount: mount(), bound: bound(), prov: link('sc', 'csi', { tone: 'blue' }), ...links },
  [queries(), writes(), ...flows],
);

// Steps 6–8: the snapshot machinery replaces the StorageClass in row A.
const snapScene = ({ nodes = {}, links = {}, flows = [], d = {}, c = {}, e = {}, cron = {}, ctl = {}, row = snaps(5) } = {}) => scene(
  {
    checkout: checkout(),
    db: db(d),
    pvc: pvc({ sub: '40Gi · fast-ssd', ...c }),
    ebs: ebs({ sub: 'gp3 · 40 GiB', ...e }),
    cron: box(255, 62, 'snap-hourly', { icon: 'clock', tone: 'violet', sub: 'CronJob', h: 48, ...cron }),
    ctl: box(445, 62, 'snapshot-controller', { icon: 'controller', tone: 'blue', sub: 'CRDs + controller', h: 48, ...ctl }),
    csi: csi({ sub: '+ csi-snapshotter' }),
    snaps: row,
    ...nodes,
  },
  { sql: sql(), mount: mount(), bound: bound(), ...links },
  [queries(), writes(), ...flows],
);

// Steps 9–10: data and WAL on two claims.
const twoScene = ({ nodes = {}, links = {}, flows = [], d = {} } = {}) => scene(
  {
    checkout: checkout(),
    db: db({ sub: 'PGDATA + pg_wal', ...d }),
    pvc: claim(445, 150, 'data-orders-db-0', { sub: '40Gi · data files' }),
    wal: claim(445, 260, 'wal-orders-db-0', { sub: '10Gi · pg_wal' }),
    ...nodes,
  },
  {
    sql: sql(),
    mount: link('db', 'pvc', { tone: 'teal', heads: 'none', fromSide: 'r', toSide: 'l', fromShift: -12 }),
    mountWal: link('db', 'wal', { tone: 'teal', heads: 'none', fromSide: 'r', toSide: 'l', fromShift: 12 }),
    ...links,
  },
  [queries(), ...flows],
);

// Steps 11–12: three ways to run Orders DB side by side.
const choiceScene = scene(
  {
    checkout: box(400, 62, 'Checkout', { icon: 'service', tone: 'blue', sub: 'needs an Orders DB', h: 48 }),
    zEbs: zone(135, 220, 250, 150, 'In cluster · EBS', { tone: 'slate' }),
    zNvme: zone(400, 220, 250, 150, 'In cluster · local NVMe', { tone: 'slate' }),
    zRds: zone(665, 220, 250, 150, 'Managed', { tone: 'teal' }),
    dbEbs: box(135, 205, 'orders-db', { icon: 'db', tone: 'violet', sub: 'operator + WAL archive', h: 50, tags: [tag('you run it', 'amber')] }),
    dbNvme: box(400, 205, 'orders-db', { icon: 'db', tone: 'violet', sub: 'local-path PVs', h: 50, tags: [tag('no snapshots', 'amber')] }),
    rds: box(665, 205, 'RDS for PostgreSQL', { icon: 'db', tone: 'violet', sub: 'AWS runs it', h: 50, tags: [tag('built-in PITR', 'green')] }),
    nvmePanel: bottom('VolumeSnapshot of a local-path PVC (lab)', [
      '! Failed to set default snapshot class',
      '!   snapshotting non-CSI volumes is',
      '!   not supported',
      '# local-path makes hostPath PVs, no CSI',
    ]),
  },
  {
    toEbs: link('checkout', 'dbEbs', { tone: 'blue', style: 'dashed', fromSide: 'l', toSide: 't', toShift: 55 }),
    toNvme: link('checkout', 'dbNvme', { tone: 'blue', style: 'dashed', fromSide: 'b', toSide: 't', fromShift: 60, toShift: 60 }),
    toRds: link('checkout', 'rds', { tone: 'blue', style: 'dashed', fromSide: 'r', toSide: 't' }),
  },
  [{ paths: [['toEbs'], ['toNvme'], ['toRds']], kind: 'query', bounce: true, back: 'ack', rate: 1.5 }],
);

export default {
  id: 'snapshots-stateful-ops',
  title: 'Volume Snapshots, Expansion & Stateful Trade-Offs',
  summary: 'Growing a full PVC online, snapshotting and restoring it, and when a managed database is the better deal.',
  minutes: 13,
  level: 'intermediate',
  metrics: [
    { key: 'size', label: 'PVC size', unit: 'GiB' },
    { key: 'used', label: 'Disk used', unit: '%', better: 'lower' },
    { key: 'rpo', label: 'RPO (data loss)', unit: 'min', better: 'lower' },
    { key: 'down', label: 'Downtime', unit: 'min', better: 'lower' },
    { key: 'ops', label: 'Backup work', better: 'lower' },
  ],
  legend: [
    ['query', 'SQL query'],
    ['ack', 'result'],
    ['repl', 'disk write / copy'],
    ['watch', 'controller action'],
    ['fail', 'rejected / bad write'],
  ],
  goals: [
    { text: 'How a PVC grows online, and why it can never shrink', step: 3 },
    { text: 'VolumeSnapshot, VolumeSnapshotContent and VolumeSnapshotClass', step: 6 },
    { text: 'Restoring a StatefulSet’s claim from a snapshot with dataSource', step: 7 },
    { text: 'Why a crash-consistent snapshot is fine for one volume but not two', step: 9 },
    { text: 'Point-in-time recovery from archived WAL', step: 10 },
    { text: 'When local disks or a managed database are the better trade', step: 11 },
  ],
  // Goal 1 points at the step that grows the claim (step 2 only shows the refusal). Step 11's
  // long-text hit is its comparison table, read as one sentence.
  checks: { ignore: ['goal-step@goal 1', 'long-text@step 11'] },
  quiz: [
    {
      q: 'You raise <code>data-orders-db-0</code> to <code>40Gi</code> and get <code>only dynamically provisioned pvc can be resized and the storageclass that provisions the pvc must support resize</code>. What do you change?',
      options: [
        'Set allowVolumeExpansion: true on fast-ssd, then patch the PVC again',
        'Raise the size in the StatefulSet’s volumeClaimTemplates instead',
        'Delete orders-db-0 so the kubelet resizes the disk when it restarts',
      ],
      answer: 0,
      why: 'The admission check reads the claim’s StorageClass. <code>allowVolumeExpansion</code> is one of the few StorageClass fields you may edit in place. The StatefulSet’s <code>volumeClaimTemplates</code> cannot be edited, and restarting the Pod does not ask for a bigger volume.',
    },
    {
      q: 'After the sale, <code>orders-db-0</code> uses 12 GiB of its 40Gi claim. How do you get back to a 20Gi disk?',
      options: [
        'Patch the claim to 20Gi; the driver shrinks the EBS volume',
        'Patch the volume’s PV to 20Gi, then the claim to match',
        'Create a new 20Gi claim and copy the database into it',
      ],
      answer: 2,
      why: 'The API rejects a request below <code>status.capacity</code> (“field can not be less than status.capacity”). Kubernetes never shrinks a volume. Editing the PV’s capacity does not touch the disk, and can stop later resizes from happening. A smaller disk means a new claim and a copy, for example with <code>pg_dump</code> or a new replica.',
    },
    {
      q: 'Hourly snapshots run on the hour. A bad migration runs at 14:10 and is noticed at 14:30. Harbor Shop restores <code>orders-1400</code>. What is lost?',
      options: [
        'Nothing: Postgres replays the WAL up to 14:10 from the snapshot',
        'Every write after 14:00, the good orders from 14:00 to 14:10 included',
        'Only the rows the migration changed; the rest is merged back in',
      ],
      answer: 1,
      why: 'A snapshot is the disk as it was at 14:00, WAL included. Replay on start only uses the WAL on that disk. Anything later is gone unless the WAL was archived elsewhere, which is what point-in-time recovery adds.',
    },
    {
      q: 'Data files and <code>pg_wal</code> sit on two PVCs. A CronJob creates one VolumeSnapshot of each, seconds apart. Why is restoring the pair risky?',
      options: [
        'A snapshot of a volume in use is always corrupt, whatever the database',
        'The two copies are from different moments, and Postgres needs one moment',
        'Kubernetes allows only one VolumeSnapshot per Pod at a time',
      ],
      answer: 1,
      why: 'One volume’s snapshot is crash-consistent, and Postgres recovers from it as from a power cut. Across two volumes the moments differ; Postgres’s docs say such snapshots <em>must</em> be simultaneous. A VolumeGroupSnapshot (if the driver supports it), or <code>pg_backup_start</code>/<code>pg_backup_stop</code> plus archived WAL, fixes that.',
    },
    {
      q: 'For latency, a team puts <code>orders-db</code> on local NVMe through <code>local-path</code> PVs. What protects the data now?',
      options: [
        'Hourly VolumeSnapshots, the same as on EBS',
        'The node’s disk, which survives losing the node',
        'Postgres replicas on other nodes plus WAL archived off the node',
      ],
      answer: 2,
      why: '<code>local-path</code> PVs are not CSI volumes, so a VolumeSnapshot fails with “snapshotting non-CSI volumes is not supported”. A local disk also dies with its node. Durability has to come from the database: replicas elsewhere and archived WAL.',
    },
  ],
  steps: [
    {
      short: 'Disk full',
      chapter: 'setup',
      title: 'The holiday sale fills the disk',
      body: [
        '<code>orders-db-0</code>, the Postgres primary from the last lesson, keeps its data on the claim <code>data-orders-db-0</code>. It is <code>20Gi</code> from the <code>fast-ssd</code> StorageClass: a <code>gp3</code> volume made by the EBS CSI driver.',
        'The holiday sale writes orders faster than planned. The disk is at 95%: 19 of 20 GiB (sizes and times in this lesson are illustrative).',
        'Postgres’s docs are blunt about what comes next. A full data disk stops useful work; a full WAL disk can make the server panic and shut down.',
      ],
      callout: { kind: 'warn', text: 'Alert on disk use well before 95%. A volume that grows online still takes minutes, and the database may not have them.' },
      metrics: { size: 20, used: { v: 95, tone: 'bad' }, rpo: null, down: null, ops: null },
      scene: growScene({
        d: { tags: [tag('19 / 20 GiB', 'amber')] },
        e: { load: 0.95, state: 'hot' },
        nodes: {
          dfPanel: bottom('df -h in orders-db-0 (illustrative)', [
            '  Size  Used  Avail  Use%',
            '! 20G   19G   1.0G   95%',
            '#   /var/lib/postgresql/data',
          ]),
        },
      }),
    },
    {
      short: 'Refused',
      chapter: 'problem',
      title: 'The claim refuses to grow',
      body: [
        'An engineer raises the claim’s <code>spec.resources.requests.storage</code> from <code>20Gi</code> to <code>40Gi</code>. The API server refuses the patch.',
        'A claim may only grow if its StorageClass says so. <code>fast-ssd</code> never set <span class="term">allowVolumeExpansion</span>, so the admission check rejects every resize, however much room the cloud has.',
      ],
      callout: { kind: 'tip', text: 'The same message appears for a claim on a class that cannot resize at all, or on a hand-made PV: only dynamically provisioned claims grow.' },
      changes: [
        '+ Ops engineer patches the claim to 40Gi',
        '+ Rejected patch and its kubectl error',
        '~ fast-ssd tagged: no allowVolumeExpansion',
        '− df -h panel (illustrative)',
      ],
      metrics: { size: 20, used: { v: 95, tone: 'bad' }, rpo: null, down: null, ops: null },
      scene: growScene({
        d: { tags: [tag('19 / 20 GiB', 'amber')] },
        e: { load: 0.95, state: 'hot' },
        s: { tags: [tag('no allowVolumeExpansion', 'amber')] },
        nodes: {
          ops: ops(),
          errPanel: bottom('kubectl patch pvc data-orders-db-0', [
            '! Error from server (Forbidden):',
            '!   only dynamically provisioned pvc',
            '!   can be resized and the storageclass',
            '!   … must support resize',
          ]),
        },
        links: { patch: link('ops', 'pvc', { style: 'fail', label: '40Gi', fromSide: 't', toSide: 'b' }) },
        flows: [{ path: ['patch'], kind: 'fail', rate: 0.8 }],
      }),
    },
    {
      short: 'Grow',
      chapter: 'solution',
      title: 'Allow expansion, then ask for more',
      body: [
        'Unlike most StorageClass fields, <code>allowVolumeExpansion: true</code> can be set on the existing <code>fast-ssd</code>. The same patch now goes through.',
        'Growing has two halves. The driver’s <span class="term">external-resizer</span> sidecar sees the bigger request and grows the EBS volume (condition <code>Resizing</code>). Then the kubelet on the Pod’s node grows the file system while it is mounted (<code>FileSystemResizePending</code>, then the event <code>FileSystemResizeSuccessful</code>).',
        '<code>orders-db-0</code> never restarts. 19 GiB of 40 is 48%.',
      ],
      callout: { kind: 'warn', text: 'The StatefulSet’s <code>volumeClaimTemplates</code> still say <code>20Gi</code> and cannot be edited. A new replica starts at 20Gi: grow each claim yourself.' },
      changes: [
        '~ fast-ssd: allowVolumeExpansion: true',
        '~ Patch accepted: data-orders-db-0 20Gi → 40Gi',
        '+ Driver expands the EBS volume, kubelet the file system',
        '~ PVC size 20 → 40 GiB, disk used 95 → 48%',
        '+ kubectl describe pvc: resize conditions',
        '− Admission error (kubectl patch)',
      ],
      metrics: { size: 40, used: { v: 48, tone: 'good' }, rpo: null, down: { v: 0, tone: 'good' }, ops: null },
      scene: growScene({
        d: { tags: [tag('not restarted', 'green')] },
        c: { sub: '40Gi · fast-ssd' },
        e: { sub: 'gp3 · 40 GiB', load: 0.48 },
        s: { tags: [tag('allowVolumeExpansion', 'green')] },
        nodes: {
          ops: ops(),
          resizePanel: bottom('kubectl describe pvc (lab, in order)', [
            '  Resizing                 # driver',
            '  FileSystemResizePending  # kubelet',
            '+ FileSystemResizeSuccessful',
            '+ capacity: 40Gi, restarts: 0',
          ]),
        },
        links: {
          patch: link('ops', 'pvc', { tone: 'slate', label: '40Gi', fromSide: 't', toSide: 'b' }),
          grow: link('csi', 'ebs', { tone: 'blue', label: 'expand', fromSide: 'b', toSide: 't' }),
        },
        flows: [{ path: ['patch'], kind: 'watch', rate: 0.6 }, { path: ['grow'], kind: 'watch', rate: 0.6 }],
      }),
    },
    {
      short: 'No shrink',
      chapter: 'tradeoff',
      title: 'There is no way back down',
      body: [
        'In January the shop wants to stop paying for 40 GiB and patches the claim to <code>30Gi</code>. The API rejects it: a claim’s request may never go below <code>status.capacity</code>. Kubernetes does not shrink volumes.',
        'Getting smaller means a new, smaller claim and a copy of the database into it, by dump and restore or by building a new replica.',
        'The cloud adds its own limits. Since January 2026 an EBS volume accepts at most four changes (size, type, IOPS or throughput) in 24 hours.',
      ],
      callout: { kind: 'tip', text: 'Grow in generous steps and rarely. Each resize is one-way and counts against the cloud’s limit.' },
      changes: [
        '~ Ops engineer patches the claim to 30Gi',
        '+ Rejected patch and its validation error',
        '− kubectl describe pvc panel',
      ],
      metrics: { size: 40, used: 48, rpo: null, down: 0, ops: null },
      scene: growScene({
        c: { sub: '40Gi · fast-ssd' },
        e: { sub: 'gp3 · 40 GiB', load: 0.48 },
        s: { tags: [tag('allowVolumeExpansion', 'green')] },
        nodes: {
          ops: ops(),
          shrinkPanel: bottom('kubectl patch pvc … 30Gi', [
            '! spec.resources.requests.storage:',
            '!   Forbidden: field can not be',
            '!   less than status.capacity',
            '# new smaller claim + copy instead',
          ]),
        },
        links: { patch: link('ops', 'pvc', { style: 'fail', label: '30Gi', fromSide: 't', toSide: 'b' }) },
        flows: [{ path: ['patch'], kind: 'fail', rate: 0.8 }],
      }),
    },
    {
      short: 'Bad SQL',
      chapter: 'problem',
      title: 'A bigger disk does not undo bad SQL',
      body: [
        'At 14:10 a schema migration with a missing <code>WHERE</code> overwrites the status of every order. The replicas <code>orders-db-1</code> and <code>-2</code> stream the change within moments: replication copies mistakes too.',
        'The only backup is a nightly <code>pg_dump</code> at 01:00. Restoring it loses 13 hours of orders and, in this example, takes two hours.',
        'The <span class="term">RPO</span> (recovery point objective) is how much recent data, counted in time, a restore may lose. With nightly dumps it is up to 24 hours.',
      ],
      callout: { kind: 'insight', text: 'Replicas protect against losing a machine, not against a bad write. Only a copy from before the mistake helps.' },
      changes: [
        '+ migrate-v42 Job writes bad rows into orders-db-0',
        '+ Replicas orders-db-1, -2 receive the same rows',
        '+ Backups of orders-db: nightly pg_dump',
        '− fast-ssd, Ops engineer and the kubectl patch panel',
        '~ RPO — → 1440 min',
        '~ Restore downtime — → 120 min',
      ],
      metrics: { size: 40, used: 48, rpo: { v: 1440, tone: 'bad' }, down: { v: 120, tone: 'bad' }, ops: null },
      scene: scene(
        {
          checkout: checkout(),
          db: db({ tags: [tag('bad rows', 'red')] }),
          pvc: pvc({ sub: '40Gi · fast-ssd' }),
          ebs: ebs({ sub: 'gp3 · 40 GiB' }),
          job: box(255, 62, 'migrate-v42', { icon: 'code', tone: 'slate', sub: 'Job · 14:10', h: 48 }),
          csi: csi(),
          replicas: box(255, 300, 'orders-db-1, -2', { icon: 'db', tone: 'violet', sub: 'replicas', h: 48, tags: [tag('bad rows', 'red')] }),
          dumpPanel: bottom('Backups of orders-db', [
            '  pg_dump nightly at 01:00',
            '! migration at 14:10',
            '! restore loses 13 h of orders',
          ]),
        },
        {
          sql: sql(),
          mount: mount(),
          bound: bound(),
          bad: link('job', 'db', { tone: 'red', label: 'UPDATE orders', fromSide: 'b', toSide: 't' }),
          stream: link('db', 'replicas', { tone: 'violet', label: 'WAL stream', fromSide: 'b', toSide: 't' }),
        },
        [queries(), writes(), { path: ['bad'], kind: 'fail', rate: 1 }, { path: ['stream'], kind: 'fail', rate: 1 }],
      ),
    },
    {
      short: 'Snapshots',
      chapter: 'solution',
      title: 'A VolumeSnapshot every hour',
      body: [
        'A <span class="term">VolumeSnapshot</span> (<code>snapshot.storage.k8s.io/v1</code>) asks for a point-in-time copy of a claim, the way a PVC asks for a disk. The <span class="term">snapshot-controller</span> binds it to a cluster-wide <span class="term">VolumeSnapshotContent</span>; the driver’s <code>csi-snapshotter</code> sidecar calls <code>CreateSnapshot</code>, and AWS makes an incremental EBS snapshot, stored in S3.',
        'A <span class="term">VolumeSnapshotClass</span> names the driver and a required <code>deletionPolicy</code>. These are CRDs, not core API: the distribution installs them, and the k3s used to check this lesson had none. Kubernetes has no schedule, so a CronJob creates one snapshot an hour.',
      ],
      callout: { kind: 'tip', text: '<code>deletionPolicy: Retain</code> keeps the EBS snapshot when someone deletes the VolumeSnapshot. Choose it for snapshots you would miss.' },
      changes: [
        '+ snap-hourly CronJob and snapshot-controller',
        '~ EBS CSI driver gains csi-snapshotter',
        '+ Hourly snapshots 10:00 … 14:00',
        '+ VolumeSnapshot orders-1400 panel',
        '− migrate-v42 Job, replicas orders-db-1, -2 and backups panel',
        '~ RPO 1440 → 60 min',
      ],
      metrics: { size: 40, used: 48, rpo: 60, down: { v: 120, tone: 'bad' }, ops: null },
      scene: snapScene({
        nodes: {
          vsPanel: bottom('VolumeSnapshot orders-1400 (namespace prod)', [
            '  volumeSnapshotClassName: ebs-snap',
            '  source:',
            '    persistentVolumeClaimName:',
            '      data-orders-db-0',
            '+ status: readyToUse: true',
          ]),
        },
        links: {
          ask: link('cron', 'ctl', { tone: 'violet' }),
          content: link('ctl', 'csi', { tone: 'blue' }),
          take: link('csi', 'ebs', { tone: 'blue', label: 'CreateSnapshot', fromSide: 'b', toSide: 't' }),
          keep: link('ebs', 'snaps', { tone: 'teal', fromSide: 'b', toSide: 't' }),
        },
        flows: [
          { path: ['ask', 'content', 'take'], kind: 'watch', rate: 0.6 },
          { path: ['keep'], kind: 'repl', rate: 0.8 },
        ],
      }),
    },
    {
      short: 'Restore',
      chapter: 'technique',
      title: 'Restore: a new claim with a dataSource',
      body: [
        'A month later another migration breaks <code>orders</code> at 14:10. A StatefulSet finds its disk by claim name. So Harbor Shop switches the old PV to <code>Retain</code>, scales <code>orders-db</code> to 0 and deletes <code>data-orders-db-0</code>.',
        'It recreates the claim with a <code>dataSource</code>: the VolumeSnapshot <code>orders-1400</code>, asking for at least its <code>restoreSize</code>. Then it scales back up. Postgres starts as after a crash and replays its WAL. The replicas are rebuilt from the restored primary.',
        'The 10 minutes of orders after 14:00 are lost. The restored volume loads its blocks from S3 on first read, so it is slow at first.',
      ],
      callout: { kind: 'warn', text: 'Ask for less than <code>restoreSize</code> and provisioning fails. The lab said: “requested volume size … is less than the size … for the source snapshot”.' },
      changes: [
        '+ 14:10 bad SQL mark on the snapshots row',
        '~ data-orders-db-0 recreated from orders-1400',
        '~ EBS volume: new, lazy-loads from S3',
        '+ old EBS volume kept, Released',
        '+ Restore orders-db-0 in place panel',
        '− VolumeSnapshot orders-1400 panel',
        '~ Restore downtime 120 → 5 min',
      ],
      metrics: { size: 40, used: 48, rpo: 60, down: { v: 5, tone: 'good' }, ops: null },
      scene: snapScene({
        d: { sub: 'replaying WAL', tags: [tag('restored', 'green')] },
        c: { sub: 'from orders-1400' },
        e: { sub: 'new · lazy-loads from S3' },
        row: snaps(5, { cells: { 4: 'hot' }, marks: [mark(5, '14:10 bad SQL', 'red', 'bottom')] }),
        nodes: {
          old: vol(255, 300, 'old EBS volume', { sub: 'bad rows', state: 'dim', tags: [tag('Released · kept', 'slate')], h: 48 }),
          restorePanel: bottom('Restore orders-db-0 in place', [
            '  old PV → Retain; scale to 0',
            '  delete pvc data-orders-db-0',
            '+ recreate it, dataSource:',
            '+   VolumeSnapshot orders-1400',
            '  scale up; Postgres replays WAL',
          ]),
        },
        links: {
          restore: link('snaps', 'ebs', { tone: 'teal', fromCell: 4, toSide: 'b' }),
        },
        flows: [{ path: ['restore'], kind: 'repl', rate: 1 }],
      }),
    },
    {
      short: 'Test copy',
      chapter: 'technique',
      title: 'Rehearse the next migration on a copy',
      body: [
        'The real fix is to run migrations against a copy of production first. Any claim can start from a <code>dataSource</code>: a VolumeSnapshot, or another PVC for a <span class="term">clone</span>.',
        'A clone (<code>kind: PersistentVolumeClaim</code>) must be in the same namespace, at least as big as its source, and the driver must support it. The Kubernetes docs also want the source not in use, so Harbor Shop builds <code>orders-db-test</code> from the 15:00 snapshot instead, and runs <code>migrate-v43</code> against it.',
      ],
      callout: { kind: 'tip', text: 'Data sources stay inside one namespace. Pulling from another namespace needs the <code>CrossNamespaceVolumeDataSource</code> feature, alpha since 1.26.' },
      changes: [
        '+ orders-db-test claim from the 15:00 snapshot',
        '+ migrate-v43 test Job on the copy',
        '− old EBS volume and the Restore panel',
        '+ dataSource rules panel',
      ],
      metrics: { size: 40, used: 48, rpo: 60, down: 5, ops: null },
      scene: snapScene({
        row: snaps(6, { cells: { 5: 'hot' } }),
        nodes: {
          test: box(75, 300, 'migrate-v43', { icon: 'code', tone: 'slate', sub: 'test Job', h: 48 }),
          copy: claim(285, 300, 'orders-db-test', { sub: '40Gi · from 15:00', h: 48 }),
          clonePanel: bottom('dataSource rules (kubernetes.io)', [
            '  same namespace as the new claim',
            '  size ≥ source (restoreSize)',
            '  CSI driver must support it',
            '# clone: source PVC not in use',
          ]),
        },
        links: {
          seed: link('snaps', 'copy', { tone: 'teal', fromSide: 'l', toSide: 'r' }),
          use: link('test', 'copy', { tone: 'slate', heads: 'none' }),
        },
        flows: [{ path: ['seed'], kind: 'repl', rate: 0.8 }, { path: ['use'], kind: 'query', rate: 0.8 }],
      }),
    },
    {
      short: 'Two disks',
      chapter: 'problem',
      title: 'Two disks, two moments',
      body: [
        'A snapshot of one volume is <span class="term">crash-consistent</span>: it holds exactly what a power cut would have left. Postgres recovers from that by replaying its WAL, as long as the WAL is on the same snapshot.',
        'For more IOPS the team moves <code>pg_wal</code> to its own claim, <code>wal-orders-db-0</code>. The CronJob now creates two VolumeSnapshots, seven seconds apart. Data files from 14:00:00 and WAL from 14:00:07 do not describe one moment.',
        'Postgres’s docs: with data and WAL on different disks, the snapshots <em>must</em> be simultaneous. Until that is fixed, only the nightly <code>pg_dump</code> can be trusted.',
      ],
      callout: { kind: 'warn', text: 'Kubernetes does not pause or flush the application before a snapshot. Whatever consistency you need, the database or a hook has to provide.' },
      changes: [
        '+ wal-orders-db-0 claim holds pg_wal',
        '+ Two snapshots, orders-1400 and orders-1400-wal, 7 s apart',
        '+ PostgreSQL 17 docs panel',
        '− snap-hourly, snapshot-controller, EBS CSI driver, EBS volume, snapshots row',
        '− migrate-v43, orders-db-test and dataSource rules',
        '~ RPO 60 → 1440 min',
      ],
      metrics: { size: 40, used: 48, rpo: { v: 1440, tone: 'bad' }, down: 5, ops: null },
      scene: twoScene({
        nodes: {
          snapData: vol(660, 150, 'orders-1400', { sub: '14:00:00', h: 48 }),
          snapWal: vol(660, 260, 'orders-1400-wal', { sub: '14:00:07', h: 48, tags: [tag('7 s later', 'red')] }),
          pgPanel: bottom('PostgreSQL 17 docs, file system backup', [
            '# data files and WAL on different',
            '# disks: snapshot backup might not',
            '# be possible, because the',
            '! snapshots must be simultaneous',
          ]),
        },
        links: {
          s1: link('pvc', 'snapData', { tone: 'teal' }),
          s2: link('wal', 'snapWal', { tone: 'red' }),
        },
        flows: [{ path: ['s1'], kind: 'repl', rate: 0.8 }, { path: ['s2'], kind: 'repl', rate: 0.8 }],
      }),
    },
    {
      short: 'PITR',
      chapter: 'solution',
      title: 'Backup mode plus archived WAL',
      body: [
        'A <span class="term">VolumeGroupSnapshot</span> snapshots every claim matching a label selector at one instant. It is beta in 1.35 and GA in 1.36, but the driver must implement it, and the EBS CSI driver does not yet.',
        'So Postgres makes the pair safe. The CronJob calls <code>pg_backup_start</code>, takes both snapshots, then <code>pg_backup_stop</code>, and keeps the <code>backup_label</code> it returns. That is a <span class="term">base backup</span>, whatever the gap.',
        'Postgres also archives every finished WAL segment to S3 (<code>archive_timeout = 60s</code> caps how old unarchived WAL gets). Base backup plus archive allows <span class="term">point-in-time recovery</span>: replay to 14:09. The operator from the last lesson, or pgBackRest or WAL-G, wires this up.',
      ],
      callout: { kind: 'insight', text: 'Snapshots give a fast starting point; the WAL archive closes the gap. RPO drops from an hour to about a minute, but a restore now replays WAL, so it takes longer (here, 15 minutes).' },
      changes: [
        '~ Both snapshots taken between pg_backup_start and pg_backup_stop',
        '+ WAL in S3, recovery target 14:09',
        '− PostgreSQL 17 docs panel',
        '+ Panel: archiving, backup mode, then recovery',
        '~ RPO 1440 → 1 min',
        '~ Restore downtime 5 → 15 min',
        '~ Backup work — → high',
      ],
      metrics: { size: 40, used: 48, rpo: { v: 1, tone: 'good' }, down: 15, ops: { v: 'high', tone: 'warn' } },
      scene: twoScene({
        nodes: {
          snapData: vol(660, 150, 'orders-1400', { sub: '14:00:00', h: 48, tags: [tag('backup mode', 'green')] }),
          snapWal: vol(660, 260, 'orders-1400-wal', { sub: '14:00:07', h: 48, tags: [tag('backup mode', 'green')] }),
          archive: log(545, 62, 'WAL in S3', { slots: 8, to: 8, offsets: false, tone: 'violet', marks: [mark(7, '14:09', 'green')] }),
          walPanel: bottom('Archiving, backup mode, then recovery', [
            '  archive_mode = on; archive_timeout = 60s',
            '+ pg_backup_start → 2 snapshots → pg_backup_stop',
            "+ recovery_target_time = '… 14:09'",
          ]),
        },
        links: {
          g1: link('pvc', 'snapData', { tone: 'teal' }),
          g2: link('wal', 'snapWal', { tone: 'teal' }),
          ship: link('db', 'archive', { tone: 'violet', label: 'WAL segments', fromSide: 't', toSide: 'l' }),
        },
        flows: [
          { paths: [['g1'], ['g2']], kind: 'repl', rate: 0.8 },
          { path: ['ship'], kind: 'repl', rate: 1 },
        ],
      }),
    },
    {
      short: 'Who runs it',
      chapter: 'tradeoff',
      title: 'In the cluster, on local disks, or managed',
      body: [
        '<table><tr><th></th><th>EBS + operator</th><th>local NVMe</th><th>RDS</th></tr><tr><td>Snapshots</td><td>CSI, you schedule</td><td>none</td><td>automatic</td></tr><tr><td>PITR</td><td>you run it</td><td>you run it</td><td>built in</td></tr><tr><td>Survives node loss</td><td>yes</td><td>via replicas</td><td>yes</td></tr></table>',
        'Local NVMe is fastest, but <code>local-path</code> volumes are not CSI: in the lab a VolumeSnapshot failed at once. Durability then comes from replicas and archived WAL.',
        'Amazon RDS restores to a point in time as a new instance, uploading transaction logs to S3 every five minutes. Harbor Shop keeps <code>orders-db</code> in the cluster with its operator, and keeps paying for that work.',
      ],
      callout: { kind: 'insight', text: 'Kubernetes gives a database disks that grow, snapshots and identity. Backups, restores and upgrades stay your job unless you buy them.' },
      changes: [
        '+ In cluster · EBS, In cluster · local NVMe and Managed zones',
        '+ RDS for PostgreSQL next to two in-cluster orders-db',
        '+ VolumeSnapshot of a local-path PVC (lab) panel',
        '− orders-db-0, data-orders-db-0, wal-orders-db-0',
        '− Both orders-1400 snapshots, WAL in S3 and the backup panel',
        '~ Checkout moves to the top',
      ],
      metrics: { size: 40, used: 48, rpo: { v: 1, tone: 'good' }, down: 15, ops: { v: 'high', tone: 'warn' } },
      scene: choiceScene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Growing, snapshotting and restoring stateful data',
      body: [
        `<ul class="takeaways">
          <li>A claim grows online if its StorageClass has <b>allowVolumeExpansion: true</b>: the driver grows the volume, the kubelet the file system. It never shrinks.</li>
          <li><b>VolumeSnapshot</b> → <b>VolumeSnapshotContent</b> → a real snapshot, through a <b>VolumeSnapshotClass</b>. CRDs, controller and a capable CSI driver are required; the schedule is yours.</li>
          <li>A new claim with <b>dataSource</b> restores a snapshot or clones a claim, in the same namespace, at least as big as the source.</li>
          <li>One volume’s snapshot is <b>crash-consistent</b>. Data spread over volumes needs a group snapshot (if the driver has one) or the database’s own backup mode.</li>
          <li><b>Archived WAL</b> turns a snapshot into point-in-time recovery: minutes of loss instead of hours. Replicas copy mistakes; they are not backups.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Authentication &amp; ServiceAccounts</b>. Orders DB is safe from mistakes; next, who and what may talk to the Kubernetes API at all.' },
      metrics: { size: 40, used: 48, rpo: { v: 1, tone: 'good' }, down: 15, ops: { v: 'high', tone: 'warn' } },
      scene: choiceScene,
    },
  ],
};
