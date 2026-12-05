import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// The cast: Harbor Shop's Billing writes invoice PDFs for Checkout; Analytics claims space for
// reports. Volumes, PVs and disks are teal 'disk' boxes, claims are teal 'file' boxes, the
// StorageClass is a teal 'gear', and the EBS CSI driver and kube-scheduler are blue controllers.
// Zones zone-a / zone-b match the scheduling lessons. Names and sizes are illustrative.
const checkout = (o = {}) => box(110, 120, 'Checkout', { icon: 'service', tone: 'blue', sub: 'POST /invoices', h: 52, ...o });
const billing = (x, y, o = {}) => box(x, y, 'Billing', { icon: 'card', tone: 'green', h: 52, ...o });
const analytics = (x, y, o = {}) => box(x, y, 'Analytics', { icon: 'chart', tone: 'violet', h: 52, ...o });
const claim = (x, y, name, o = {}) => box(x, y, name, { icon: 'file', tone: 'teal', h: 52, ...o });
const pv = (x, y, name, o = {}) => box(x, y, name, { icon: 'disk', tone: 'teal', h: 52, ...o });
const ebs = (x, y, o = {}) => box(x, y, 'EBS volume', { icon: 'disk', tone: 'teal', h: 52, ...o });
const csi = (x, y, o = {}) => box(x, y, 'EBS CSI driver', { icon: 'controller', tone: 'blue', sub: 'ebs.csi.aws.com', h: 52, ...o });
const scheduler = (o = {}) => box(400, 62, 'kube-scheduler', { icon: 'controller', tone: 'blue', sub: 'picks a node', h: 48, ...o });
const bottomPanel = (title, lines, o = {}) => panel(400, 436, title, lines, { w: 540, ...o });

// Steps 1–3: one Billing Pod on node-1; where its files live changes.
const nodeScene = ({ nodes = {}, links = {}, flows = [], bill = {} }) => scene(
  {
    checkout: checkout(),
    node1: zone(505, 190, 530, 300, 'node-1', { tone: 'slate', sub: 'zone-a' }),
    pod: zone(470, 205, 400, 250, 'Pod billing-7d4f9', { tone: 'green', dashed: true }),
    billing: billing(400, 140, { sub: 'container billing', ...bill }),
    ...nodes,
  },
  {
    req: link('checkout', 'billing', { fromSide: 'r', toSide: 'l', label: 'invoice', labelAt: 0.3, tone: 'blue' }),
    ...links,
  },
  [{ path: ['req'], kind: 'http', bounce: true, back: 'ack', rate: 1 }, ...flows],
);

// Steps 4–6: claims on the left, PersistentVolumes in the middle, real disks on the right.
const claimScene = ({ nodes = {}, links = {}, flows = [] }) => scene(
  {
    billing: billing(90, 100, { sub: 'mounts /invoices' }),
    invoices: claim(300, 100, 'PVC invoices', { sub: '10Gi · RWO' }),
    pv1: pv(510, 100, 'invoices-pv-01', { sub: 'PV · 10Gi · RWO' }),
    disk1: ebs(705, 100, { sub: 'made by hand' }),
    ...nodes,
  },
  {
    use1: link('billing', 'invoices', { fromSide: 'r', toSide: 'l', tone: 'teal' }),
    bind1: link('invoices', 'pv1', { fromSide: 'r', toSide: 'l', label: 'Bound', tone: 'teal' }),
    back1: link('pv1', 'disk1', { fromSide: 'r', toSide: 'l', tone: 'teal' }),
    ...links,
  },
  [{ path: ['use1', 'bind1', 'back1'], kind: 'repl', rate: 0.8 }, ...flows],
);

// Steps 7–8: two zones, one node each; the disk can only attach in its own zone.
const zoneScene = ({ nodes = {}, links = {}, flows = [], disk, n1 = {}, n2 = {} }) => scene(
  {
    billing: billing(120, 62, { sub: 'needs 1 CPU · PVC invoices', h: 48 }),
    scheduler: scheduler(),
    zoneA: zone(200, 235, 370, 230, 'zone-a', { tone: 'teal' }),
    zoneB: zone(600, 235, 370, 230, 'zone-b', { tone: 'teal' }),
    node1: box(280, 180, 'node-1', { icon: 'layers', tone: 'slate', sub: 'CPU 95% requested', h: 52, ...n1 }),
    node2: box(520, 180, 'node-2', { icon: 'layers', tone: 'slate', sub: 'CPU free', h: 52, ...n2 }),
    disk,
    ...nodes,
  },
  {
    ask: link('billing', 'scheduler', { fromSide: 'r', toSide: 'l', tone: 'blue' }),
    ...links,
  },
  flows,
);

// Steps 10–11: someone deletes the invoices claim; what happens next depends on reclaimPolicy.
const reclaimScene = ({ nodes = {}, links = {}, flows = [], c = {}, p = {}, d = {}, bill = {}, pvName = 'pvc-0965630d…' }) => scene(
  {
    billing: billing(90, 110, { sub: 'Pod evicted', state: 'dim', ...bill }),
    invoices: claim(300, 110, 'PVC invoices', { sub: 'fast-ssd', state: 'down', tags: [tag('deleted', 'red')], ...c }),
    pv2: pv(510, 110, pvName, { sub: 'PV · 10Gi · zone-b', ...p }),
    disk: ebs(705, 110, { sub: 'gp3 · zone-b', ...d }),
    ...nodes,
  },
  {
    use: link('billing', 'invoices', { fromSide: 'r', toSide: 'l', style: 'off' }),
    bind: link('invoices', 'pv2', { fromSide: 'r', toSide: 'l', style: 'off' }),
    back: link('pv2', 'disk', { fromSide: 'r', toSide: 'l', tone: 'teal' }),
    ...links,
  },
  flows,
);

const retainScene = reclaimScene({
  pvName: 'pvc-7b2e41c9…',
  c: { tags: [tag('deleted', 'red')] },
  p: { sub: 'PV · Retain', tags: [tag('Released', 'amber')] },
  d: { sub: 'gp3 · zone-b', tags: [tag('invoices kept', 'green')] },
  nodes: {
    retry: claim(300, 260, 'PVC invoices', { sub: 'recreated', tags: [tag('Pending', 'amber')] }),
    platform: box(620, 260, 'Platform team', { icon: 'users', tone: 'slate', sub: 'clears claimRef', h: 52 }),
    retainPanel: bottomPanel('StorageClass fast-ssd-retain', [
      '  provisioner: ebs.csi.aws.com',
      '+ reclaimPolicy: Retain',
      '  volumeBindingMode: WaitForFirstConsumer',
      '# PVC deleted → PV Released, disk kept',
    ]),
  },
  links: {
    stale: link('retry', 'pv2', { fromSide: 'r', toSide: 'b', style: 'dashed', tone: 'amber', label: 'old claimRef', labelAt: 0.25 }),
  },
});

export default {
  id: 'volumes-pv-pvc',
  title: 'Volumes, PersistentVolumes & CSI',
  summary: 'Where a Pod’s files survive: emptyDir, PersistentVolumeClaims, StorageClasses with CSI, and zonal disks.',
  minutes: 12,
  level: 'intermediate',
  metrics: [
    { key: 'dataLost', label: 'Invoices lost on' },
    { key: 'pvs', label: 'Dynamic PVs' },
    { key: 'zoneMismatch', label: 'Zone mismatches', better: 'lower' },
    { key: 'bound', label: 'Claim state' },
  ],
  legend: [
    ['http', 'invoice request'],
    ['ack', 'response'],
    ['repl', 'file write'],
    ['watch', 'watch / reconcile'],
    ['meta', 'CSI call'],
    ['denied', 'cannot schedule'],
  ],
  goals: [
    { text: 'Why files in a container vanish on restart, and what emptyDir keeps', step: 3 },
    { text: 'How a PersistentVolumeClaim binds to a PersistentVolume', step: 4 },
    { text: 'How a StorageClass and a CSI driver provision disks on demand', step: 6 },
    { text: 'Why WaitForFirstConsumer prevents zone mismatches', step: 8 },
    { text: 'What the access modes RWO, RWX and RWOP allow', step: 9 },
    { text: 'What reclaimPolicy Delete and Retain do when a claim is deleted', step: 11 },
  ],
  quiz: [
    {
      q: '<code>Billing</code> writes invoices to an <code>emptyDir</code> volume. Which event deletes them?',
      options: [
        'The billing container is OOMKilled and restarted',
        'The Pod is deleted and its Deployment creates a new one',
        'A second container in the same Pod mounts the volume too',
      ],
      answer: 1,
      why: 'An <code>emptyDir</code> lives as long as the Pod on that node. A container crash does not remove the Pod, so the files survive a restart, but a replacement Pod gets a new, empty <code>emptyDir</code>.',
    },
    {
      q: 'A PVC asks for <code>20Gi</code> with <code>storageClassName: ""</code>. The only Available PV has <code>10Gi</code>. What happens?',
      options: [
        'It stays Pending until someone creates a PV of 20Gi or more',
        'It binds to the 10Gi PV and the volume grows to 20Gi later on',
        'The default StorageClass provisions a 20Gi disk for it at once',
      ],
      answer: 0,
      why: 'A claim binds only to a PV at least as large as it asks for. <code>storageClassName: ""</code> turns dynamic provisioning off for this claim, so it waits: <code>no persistent volumes available for this claim and no storage class is set</code>.',
    },
    {
      q: 'With <code>volumeBindingMode: Immediate</code>, Billing’s EBS volume was created in <code>zone-a</code>, and <code>zone-a</code> is full. Why does the Pod stay Pending although <code>node-2</code> in <code>zone-b</code> has free CPU?',
      options: [
        'kube-scheduler retries zone-a first and only checks zone-b after a timeout',
        'The PV has node affinity for zone-a, and an EBS volume cannot attach across zones',
        'The PVC is still Pending because the CSI driver has not created a volume yet',
      ],
      answer: 1,
      why: 'The provisioned PV carries node affinity for its zone, and the scheduler filters out every node that does not match it. <code>WaitForFirstConsumer</code> avoids this by letting the scheduler pick the node first, then creating the disk in that node’s zone.',
    },
    {
      q: '<code>Billing</code> and <code>Analytics</code> run on different nodes and must both write to one shared archive. Which volume fits?',
      options: [
        'An EBS-backed PVC with accessModes ReadWriteOnce',
        'An EBS-backed PVC with accessModes ReadWriteOncePod',
        'An EFS-backed PVC with accessModes ReadWriteMany',
      ],
      answer: 2,
      why: '<code>ReadWriteOnce</code> means read-write from one node (several Pods on that node may share it); <code>ReadWriteOncePod</code> is stricter, one Pod. Writers on several nodes need <code>ReadWriteMany</code>, which takes a shared file system such as EFS through <code>efs.csi.aws.com</code>.',
    },
    {
      q: 'Someone runs <code>kubectl delete pvc invoices</code>. The PV came from a StorageClass with no <code>reclaimPolicy</code> set. What happens to the EBS volume once no Pod uses the claim?',
      options: [
        'It is deleted together with the PV, because the default is Delete',
        'It is kept and the PV turns Released, because the default is Retain',
        'It is wiped and offered to the next claim, because the default is Recycle',
      ],
      answer: 0,
      why: 'A StorageClass without <code>reclaimPolicy</code> defaults to <code>Delete</code>, and its PVs inherit it: the provisioner deletes the volume and the PV. <code>Retain</code> must be set on purpose; <code>Recycle</code> is deprecated.',
    },
  ],
  checks: { ignore: ['long-text@step 6'] },
  steps: [
    {
      short: 'Local files',
      chapter: 'setup',
      title: 'Billing writes invoices inside its container',
      body: [
        '<code>Checkout</code> asks <code>Billing</code> for an invoice PDF on every order. <code>Billing</code> saves each one to <code>/tmp/invoices</code> and serves it again when a shopper downloads it.',
        'Nothing is mounted there, so the files land in the container’s <span class="term">writable layer</span>. That is the thin read-write layer the runtime adds on top of the image’s read-only layers for each new container.',
        'Three invoices so far. Every download works.',
      ],
      callout: { kind: 'insight', text: 'The writable layer belongs to one container instance, not to the Pod and not to the image.' },
      metrics: { dataLost: null, pvs: 0, zoneMismatch: null, bound: null },
      scene: nodeScene({
        nodes: {
          layer: box(400, 255, 'Writable layer', { icon: 'layers', tone: 'slate', sub: '/tmp/invoices · 3 PDFs', h: 52 }),
          lsPanel: bottomPanel('kubectl exec billing-7d4f9 -- ls /tmp/invoices', [
            '  inv-1041.pdf',
            '  inv-1042.pdf',
            '  inv-1043.pdf',
          ]),
        },
        links: { write: link('billing', 'layer', { fromSide: 'b', toSide: 't', label: 'write', tone: 'slate' }) },
        flows: [{ path: ['write'], kind: 'repl', rate: 0.8 }],
      }),
    },
    {
      short: 'Restart',
      chapter: 'problem',
      title: 'A container restart starts from an empty layer',
      body: [
        'A batch of large orders pushes <code>Billing</code> over its memory limit. The container is <code>OOMKilled</code> and the kubelet restarts it in the same Pod.',
        'A restarted container is a new container from the same image, so it gets a fresh writable layer. <code>/tmp/invoices</code> is empty and the three earlier PDFs are gone; shoppers who click “download” get a <code>404</code>.',
        'In the lab, stopping the container gave <code>RESTARTS 1</code> and an empty <code>ls</code> in the new one.',
      ],
      callout: { kind: 'warn', text: 'Anything written outside a volume lasts only as long as one container instance: crashes, OOM kills and liveness restarts all throw it away.' },
      changes: [
        '~ billing container OOMKilled and restarted (restarts 0 → 1)',
        '~ Writable layer: 3 PDFs → 0',
        '~ Invoices lost on — → restart',
        '~ ls panel shows an empty directory',
      ],
      metrics: { dataLost: { v: 'restart', tone: 'bad' }, pvs: 0, zoneMismatch: null, bound: null },
      scene: nodeScene({
        bill: { sub: 'restarts: 1', tags: [tag('OOMKilled → restarted', 'red')] },
        nodes: {
          layer: box(400, 255, 'Writable layer', { icon: 'layers', tone: 'slate', sub: 'new layer · 0 PDFs', h: 52, tags: [tag('3 PDFs gone', 'red')] }),
          lsPanel: bottomPanel('kubectl exec billing-7d4f9 -- ls /tmp/invoices', [
            '# (nothing: a fresh writable layer)',
            '! GET /invoices/inv-1041.pdf → 404',
          ]),
        },
        links: { write: link('billing', 'layer', { fromSide: 'b', toSide: 't', tone: 'slate' }) },
        flows: [{ path: ['write'], kind: 'repl', rate: 0.5 }],
      }),
    },
    {
      short: 'emptyDir',
      chapter: 'technique',
      title: 'An emptyDir volume outlives the container, not the Pod',
      body: [
        'A <span class="term">volume</span> is storage declared in the Pod spec and mounted into its containers. The simplest is an <span class="term">emptyDir</span>: an empty directory the kubelet creates on the node when the Pod lands there.',
        'Mounted at <code>/invoices</code>, it survives container restarts (the lab’s PDFs were still there), and every container in the Pod can share it. When the Pod is deleted or evicted, the directory goes with it.',
        '<code>medium: Memory</code> makes it a tmpfs in RAM; files written there count against the writing container’s memory limit.',
      ],
      callout: { kind: 'tip', text: 'Use <code>emptyDir</code> for scratch space, caches and files handed between containers of one Pod, never for data you must keep.' },
      changes: [
        '+ emptyDir volume scratch, mounted at /invoices',
        '− Writable layer',
        '~ Invoices lost on restart → Pod delete',
        '+ Pod spec (excerpt) panel',
        '− ls /tmp/invoices panel',
      ],
      metrics: { dataLost: { v: 'Pod delete', tone: 'warn' }, pvs: 0, zoneMismatch: null, bound: null },
      scene: nodeScene({
        bill: { sub: 'restarts: 1' },
        nodes: {
          scratch: pv(400, 255, 'emptyDir scratch', { sub: '/invoices · 3 PDFs', tags: [tag('kept on restart', 'green')] }),
          volPanel: bottomPanel('Pod spec (excerpt)', [
            '  volumes: [{ name: scratch, emptyDir: {} }]',
            '+ container restart → files kept',
            '! Pod deleted or evicted → files deleted',
          ]),
        },
        links: { write: link('billing', 'scratch', { fromSide: 'b', toSide: 't', label: 'mount', tone: 'teal' }) },
        flows: [{ path: ['write'], kind: 'repl', rate: 0.8 }],
      }),
    },
    {
      short: 'PV + PVC',
      chapter: 'solution',
      title: 'A claim binds Billing to a PersistentVolume',
      body: [
        'Invoices must outlive any Pod. An admin creates a <span class="term">PersistentVolume</span> (PV): a cluster object for a real piece of storage with a lifecycle of its own. Here it is a 10Gi EBS volume made by hand.',
        '<code>Billing</code> asks for storage with a <span class="term">PersistentVolumeClaim</span> (PVC) in <code>prod</code>: <code>10Gi</code>, <span class="term">ReadWriteOnce</span> (read-write from one node). A control-plane loop finds a matching PV and binds the two one to one.',
        'The Pod mounts the claim, not the disk. In the lab a new Pod on the same claim still listed the old PDFs.',
      ],
      callout: { kind: 'insight', text: 'The split is deliberate: the PVC says what an app needs, the PV says what storage exists. The app never names a disk.' },
      changes: [
        '+ PVC invoices (10Gi, RWO) in prod',
        '+ PV invoices-pv-01 and a hand-made EBS volume',
        '− node-1, Pod billing-7d4f9, Checkout and the emptyDir',
        '+ kubectl get pvc,pv panel',
        '− Pod spec panel',
        '~ Invoices lost on Pod delete → none',
        '~ Claim state — → Bound',
      ],
      metrics: { dataLost: { v: 'none', tone: 'good' }, pvs: 0, zoneMismatch: null, bound: { v: 'Bound', tone: 'good' } },
      scene: claimScene({
        nodes: {
          bindPanel: bottomPanel('kubectl get pvc,pv', [
            '+ pvc/invoices         Bound  invoices-pv-01',
            '+ pv/invoices-pv-01    Bound  prod/invoices',
            '# reclaim policy of a hand-made PV: Retain',
          ]),
        },
      }),
    },
    {
      short: 'PV backlog',
      chapter: 'problem',
      title: 'Hand-made PVs leave new claims Pending',
      body: [
        '<code>Analytics</code> needs <code>20Gi</code> for reports and creates the PVC <code>reports</code>. No Available PV is that large, and nothing in the cluster creates PVs on demand.',
        'The claim stays <code>Pending</code>. The PV controller’s event says why: <code>no persistent volumes available for this claim and no storage class is set</code>. It binds only when someone creates a PV of at least 20Gi.',
        'So every new claim becomes a ticket for the platform team, and every wrong size waits for a human.',
      ],
      callout: { kind: 'warn', text: 'A claim never binds to a smaller PV, and a bigger one is wasted: the whole PV goes to that one claim.' },
      changes: [
        '+ Analytics and PVC reports (20Gi)',
        '+ Platform team with a ticket',
        '~ Claim state Bound → Pending',
        '+ PVC events panel',
        '− kubectl get pvc,pv panel',
      ],
      metrics: { dataLost: { v: 'none', tone: 'good' }, pvs: 0, zoneMismatch: null, bound: { v: 'Pending', tone: 'warn' } },
      scene: claimScene({
        nodes: {
          analytics: analytics(90, 250, { sub: 'needs 20Gi' }),
          reports: claim(300, 250, 'PVC reports', { sub: '20Gi · RWO', tags: [tag('Pending', 'amber')] }),
          platform: box(600, 250, 'Platform team', { icon: 'users', tone: 'slate', sub: 'ticket: make a 20Gi PV', h: 52 }),
          eventPanel: bottomPanel('kubectl describe pvc reports', [
            '! FailedBinding  persistentvolume-controller',
            '! no persistent volumes available for',
            '!   this claim and no storage class is set',
          ]),
        },
        links: {
          use2: link('analytics', 'reports', { fromSide: 'r', toSide: 'l', tone: 'teal' }),
          wait: link('reports', 'platform', { fromSide: 'r', toSide: 'l', style: 'dashed', tone: 'amber', label: 'no PV' }),
        },
      }),
    },
    {
      short: 'StorageClass',
      chapter: 'solution',
      title: 'A StorageClass and a CSI driver create disks on demand',
      body: [
        'A <span class="term">StorageClass</span> names a kind of storage and who makes it: <code>fast-ssd</code> uses the provisioner <code>ebs.csi.aws.com</code>, the AWS EBS driver, which creates <code>gp3</code> volumes by default.',
        'The driver speaks the <span class="term">Container Storage Interface</span> (CSI), the standard plugin API storage vendors implement outside Kubernetes. Its external-provisioner sidecar watches PVCs, calls <code>CreateVolume</code>, then creates a PV already bound to the claim.',
        '<code>reports</code> now names <code>fast-ssd</code> and gets its own 20Gi PV within seconds.',
      ],
      callout: { kind: 'tip', text: 'Mark one class with the annotation <code>storageclass.kubernetes.io/is-default-class: "true"</code> and claims without a <code>storageClassName</code> use it.' },
      changes: [
        '+ StorageClass fast-ssd and the EBS CSI driver',
        '+ PV pvc-4f1c… and a 20Gi gp3 EBS volume',
        '− Platform team',
        '~ Claim state Pending → Bound',
        '~ Dynamic PVs 0 → 1',
        '− kubectl describe pvc reports panel',
      ],
      metrics: { dataLost: { v: 'none', tone: 'good' }, pvs: 1, zoneMismatch: null, bound: { v: 'Bound', tone: 'good' } },
      scene: claimScene({
        nodes: {
          analytics: analytics(90, 250, { sub: 'needs 20Gi' }),
          reports: claim(300, 250, 'PVC reports', { sub: '20Gi · fast-ssd' }),
          pvR: pv(510, 250, 'pvc-4f1c…', { sub: 'PV · 20Gi · Delete' }),
          diskR: ebs(705, 250, { sub: 'gp3 · 20Gi' }),
          sc: box(300, 400, 'fast-ssd', { icon: 'gear', tone: 'teal', sub: 'StorageClass', h: 52 }),
          csi: csi(600, 400),
        },
        links: {
          use2: link('analytics', 'reports', { fromSide: 'r', toSide: 'l', tone: 'teal' }),
          bindR: link('reports', 'pvR', { fromSide: 'r', toSide: 'l', label: 'Bound', tone: 'teal' }),
          backR: link('pvR', 'diskR', { fromSide: 'r', toSide: 'l', tone: 'teal' }),
          cls: link('reports', 'sc', { fromSide: 'b', toSide: 't', label: 'class', tone: 'teal' }),
          prov: link('sc', 'csi', { fromSide: 'r', toSide: 'l', label: 'provisioner', tone: 'blue' }),
          mkPv: link('csi', 'pvR', { fromSide: 't', toSide: 'b', fromShift: -30, label: 'PV', tone: 'blue' }),
          mkDisk: link('csi', 'diskR', { fromSide: 't', toSide: 'b', fromShift: 30, label: 'CreateVolume', tone: 'blue' }),
        },
        flows: [
          { path: ['cls', 'prov'], kind: 'watch', rate: 0.6 },
          { path: ['mkDisk'], kind: 'meta', rate: 0.6 },
          { path: ['mkPv'], kind: 'meta', rate: 0.6 },
        ],
      }),
    },
    {
      short: 'Wrong zone',
      chapter: 'problem',
      title: 'Immediate binding puts the disk in the wrong zone',
      body: [
        '<code>Billing</code> moves to a <code>fast-ssd</code> claim. With <code>volumeBindingMode</code> unset, the class uses <code>Immediate</code>: the driver creates the volume as soon as the PVC exists, before any Pod is scheduled. It lands in <code>zone-a</code>.',
        'An EBS volume can only attach to instances in its own Availability Zone. So the PV gets <span class="term">node affinity</span> for <code>zone-a</code>: only nodes in that zone may use it. But <code>node-1</code> is full, and <code>node-2</code> in <code>zone-b</code> fails the PV’s affinity.',
        'The Pod stays <code>Pending</code> even though the cluster has room.',
      ],
      callout: { kind: 'warn', text: 'Lab event, same setup: <code>0/2 nodes are available: 1 Insufficient cpu, 1 node(s) didn’t match PersistentVolume’s node affinity</code>.' },
      changes: [
        '+ zone-a and zone-b, one node each; kube-scheduler',
        '+ EBS volume for PVC invoices, created in zone-a',
        '~ Billing Pending: node-1 full, node-2 in the wrong zone',
        '~ Dynamic PVs 1 → 2',
        '~ Zone mismatches — → 1',
        '+ kubectl describe pod panel (FailedScheduling)',
        '− Analytics, PVC reports, invoices-pv-01, pvc-4f1c… and fast-ssd',
        '− PVC invoices box and both EBS volumes of steps 4–6',
        '~ EBS CSI driver moves up; it created the volume at once',
      ],
      metrics: { dataLost: { v: 'none', tone: 'good' }, pvs: 2, zoneMismatch: { v: 1, tone: 'bad' }, bound: { v: 'Bound', tone: 'warn' } },
      scene: zoneScene({
        n1: { tags: [tag('Insufficient cpu', 'red')] },
        n2: { tags: [tag('PV affinity: zone-a', 'red')] },
        disk: ebs(120, 285, { sub: 'PVC invoices · zone-a', tags: [tag('made at once', 'amber')] }),
        nodes: {
          csi: csi(660, 62, { h: 48 }),
          schedPanel: bottomPanel('kubectl describe pod billing-…  (Pending)', [
            '! FailedScheduling: 0/2 nodes are available',
            '!   node-1: Insufficient cpu',
            '!   node-2: didn’t match PV’s node affinity',
          ]),
        },
        links: {
          try1: link('scheduler', 'node1', { fromSide: 'b', toSide: 't', fromShift: -20, style: 'fail' }),
          try2: link('scheduler', 'node2', { fromSide: 'b', toSide: 't', fromShift: 20, style: 'fail' }),
          pin: link('disk', 'node1', { fromSide: 't', toSide: 'l', style: 'dashed', tone: 'teal', label: 'zone-a only' }),
        },
        flows: [
          { path: ['ask'], kind: 'watch', rate: 0.6 },
          { paths: [['try1'], ['try2']], kind: 'denied', rate: 1 },
        ],
      }),
    },
    {
      short: 'WaitForFirst',
      chapter: 'solution',
      title: 'WaitForFirstConsumer lets the scheduler choose first',
      body: [
        'Harbor Shop recreates <code>fast-ssd</code> with <code>volumeBindingMode: WaitForFirstConsumer</code> (the field cannot be edited in place), then the claim. The PVC now waits with the event <code>waiting for first consumer to be created before binding</code>.',
        'When <code>Billing</code>’s Pod appears, <code>kube-scheduler</code> picks <code>node-2</code>, the node with room, and records it on the claim. The driver then creates the volume in <code>zone-b</code> and the PV is pinned there.',
        'Zone mismatches: <code>0</code>. k3s’s own <code>local-path</code> class ships with this mode.',
      ],
      callout: { kind: 'tip', text: 'The volume now pins <code>Billing</code> to <code>zone-b</code>. If that zone goes down, the Pod cannot follow its data to <code>zone-a</code>; surviving a zone loss needs replication above the disk.' },
      changes: [
        '~ fast-ssd recreated: volumeBindingMode Immediate → WaitForFirstConsumer',
        '~ kube-scheduler picks node-2 before any disk exists',
        '~ EBS volume created in zone-b, attached to node-2',
        '~ Zone mismatches 1 → 0',
        '+ kubectl get events panel',
        '− kubectl describe pod panel',
      ],
      metrics: { dataLost: { v: 'none', tone: 'good' }, pvs: 2, zoneMismatch: { v: 0, tone: 'good' }, bound: { v: 'Bound', tone: 'good' } },
      scene: zoneScene({
        n1: { state: 'dim' },
        n2: { sub: 'runs Billing' },
        disk: ebs(680, 285, { sub: 'PVC invoices · zone-b', tags: [tag('made after scheduling', 'green')] }),
        nodes: {
          csi: csi(660, 62, { h: 48 }),
          eventPanel: bottomPanel('kubectl get events (PVC invoices)', [
            '  WaitForFirstConsumer  waiting for first consumer',
            '  Provisioning          ebs.csi.aws.com',
            '+ ProvisioningSucceeded  in zone-b',
          ]),
        },
        links: {
          place: link('scheduler', 'node2', { fromSide: 'b', toSide: 't', fromShift: 20, label: 'node-2', tone: 'blue' }),
          tell: link('scheduler', 'csi', { fromSide: 'r', toSide: 'l', label: 'selected node', tone: 'blue' }),
          make: link('csi', 'disk', { fromSide: 'b', toSide: 't', fromShift: 20, toShift: 0, label: 'CreateVolume', tone: 'blue' }),
          attach: link('disk', 'node2', { fromSide: 'l', toSide: 'r', tone: 'teal', label: 'attach' }),
        },
        flows: [
          { path: ['ask', 'place'], kind: 'watch', rate: 0.6 },
          { path: ['tell', 'make'], kind: 'meta', rate: 0.6 },
          { path: ['attach'], kind: 'repl', rate: 0.8 },
        ],
      }),
    },
    {
      short: 'Access modes',
      chapter: 'technique',
      title: 'Access modes say who may mount a volume, and how',
      body: [
        'An EBS volume is block storage: <code>ReadWriteOnce</code> (RWO) mounts it read-write on one node. Several Pods on that node may share it; in the lab a second Pod on the same node read the first one’s PDFs.',
        '<code>ReadOnlyMany</code> (ROX) allows many nodes, read-only. <span class="term">ReadWriteMany</span> (RWX) allows many nodes, read-write, which takes a shared file system: an EFS archive through <code>efs.csi.aws.com</code>, used by <code>Billing</code> and <code>Analytics</code>.',
        '<span class="term">ReadWriteOncePod</span> (RWOP) allows one Pod only; a second Pod stays Pending.',
      ],
      callout: { kind: 'insight', text: 'Access modes are matched when binding and checked when mounting; the driver decides which it supports. k3s’s local-path refused RWX: <code>NodePath only supports ReadWriteOnce and ReadWriteOncePod</code>.' },
      changes: [
        '+ node-1 (Analytics) and node-2 (2 Billing Pods)',
        '+ EFS archive (RWX) mounted on both nodes',
        '~ invoices EBS volume shown as RWO on node-2',
        '~ Dynamic PVs 2 → 3',
        '+ accessModes panel',
        '− zones, kube-scheduler, CSI driver and the events panel',
      ],
      metrics: { dataLost: { v: 'none', tone: 'good' }, pvs: 3, zoneMismatch: { v: 0, tone: 'good' }, bound: { v: 'Bound', tone: 'good' } },
      scene: scene(
        {
          node1: zone(180, 165, 320, 220, 'node-1', { tone: 'slate', sub: 'zone-a' }),
          analytics: analytics(180, 130, { sub: 'reads the archive' }),
          node2: zone(620, 165, 320, 220, 'node-2', { tone: 'slate', sub: 'zone-b' }),
          billing: billing(620, 110, { sub: '2 Pods on node-2' }),
          disk: ebs(620, 205, { sub: 'PVC invoices · RWO', tags: [tag('one node', 'teal')] }),
          efs: pv(400, 310, 'EFS archive', { sub: 'efs.csi.aws.com · RWX', tags: [tag('many nodes', 'teal')] }),
          modePanel: bottomPanel('accessModes', [
            '  RWO   read-write, one node',
            '  ROX   read-only, many nodes',
            '+ RWX   read-write, many nodes',
            '  RWOP  read-write, one Pod',
          ], { y: 438 }),
        },
        {
          rwo: link('billing', 'disk', { fromSide: 'b', toSide: 't', tone: 'teal' }),
          a2efs: link('analytics', 'efs', { fromSide: 'b', toSide: 'l', tone: 'teal' }),
          b2efs: link('billing', 'efs', { fromSide: 'l', toSide: 't', tone: 'teal' }),
        },
        [
          { path: ['rwo'], kind: 'repl', rate: 0.8 },
          { path: ['b2efs'], kind: 'repl', rate: 0.6 },
          { path: ['-a2efs'], kind: 'repl', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'Delete',
      chapter: 'tradeoff',
      title: 'Deleting the claim deletes the disk by default',
      body: [
        'A cleanup script meant for staging runs <code>kubectl delete pvc invoices</code> in <code>prod</code>. While <code>Billing</code> still uses it, the finalizer <code>kubernetes.io/pvc-protection</code> holds the claim in <code>Terminating</code>.',
        'A rollout cannot replace the Pod: the new one stays <code>Pending</code>, as the claim <code>is being deleted</code>. When a node drain evicts the old Pod, the claim goes. The PV’s <span class="term">reclaimPolicy</span> decides what follows. <code>fast-ssd</code> never set one, so it is <code>Delete</code>: the driver deletes the EBS volume, then the PV. Every invoice is gone.',
      ],
      callout: { kind: 'warn', text: 'In the lab, deleting a <code>Delete</code> claim removed the PV and the directory on the node within seconds of the last Pod stopping.' },
      changes: [
        '− node-1, node-2, Analytics, the EFS archive and the accessModes panel',
        '+ PV pvc-0965630d…, the invoices claim’s PV',
        '~ PVC invoices deleted (held in Terminating until the old Pod was evicted)',
        '~ PV and EBS volume deleted (reclaimPolicy: Delete)',
        '~ Dynamic PVs 3 → 2',
        '~ Invoices lost on none → PVC delete',
        '~ Claim state Bound → deleted',
        '+ Delete timeline panel',
      ],
      metrics: { dataLost: { v: 'PVC delete', tone: 'bad' }, pvs: 2, zoneMismatch: { v: 0, tone: 'good' }, bound: { v: 'deleted', tone: 'bad' } },
      scene: reclaimScene({
        p: { sub: 'PV · Delete', state: 'down', tags: [tag('deleted', 'red')] },
        d: { sub: 'gp3 · zone-b', state: 'down', tags: [tag('invoices gone', 'red')] },
        nodes: {
          delPanel: bottomPanel('kubectl delete pvc invoices', [
            '  pvc/invoices   Terminating  (pvc-protection)',
            '  new Pod Pending; old Pod evicted → claim gone',
            '! reclaimPolicy: Delete → DeleteVolume',
            '! PV and EBS volume deleted',
          ]),
        },
        links: { back: link('pv2', 'disk', { fromSide: 'r', toSide: 'l', style: 'fail' }) },
        flows: [{ path: ['back'], kind: 'denied', rate: 0.6 }],
      }),
    },
    {
      short: 'Retain',
      chapter: 'solution',
      title: 'reclaimPolicy: Retain keeps the disk after the claim',
      body: [
        '<code>Billing</code> regenerates the PDFs from the orders database onto a new claim in <code>fast-ssd-retain</code>, a class with <code>reclaimPolicy: Retain</code>.',
        'The script runs again. This time the PV only turns <code>Released</code> and the EBS volume keeps every invoice. A recreated <code>invoices</code> claim does not bind to it: the PV still points at the old claim. Once a Pod uses the new claim, the class even provisions a fresh, empty disk.',
        'So the platform team clears the PV’s <code>claimRef</code> first and recreates the claim with <code>volumeName</code> set to that PV. It binds, invoices intact.',
      ],
      callout: { kind: 'tip', text: 'Keep <code>Delete</code> for scratch and test claims, <code>Retain</code> for data you cannot recreate. Retained volumes still cost money until someone deletes them.' },
      changes: [
        '+ StorageClass fast-ssd-retain (reclaimPolicy: Retain)',
        '~ PV pvc-7b2e41c9… (Retain) turns Released; its EBS volume is kept',
        '+ Recreated PVC invoices, Pending',
        '+ Platform team clearing claimRef',
        '~ Dynamic PVs 2 → 3',
        '~ Invoices lost on PVC delete → none',
        '~ Claim state deleted → Pending (recreated claim)',
        '+ StorageClass panel',
        '− Delete timeline panel',
      ],
      metrics: { dataLost: { v: 'none', tone: 'good' }, pvs: 3, zoneMismatch: { v: 0, tone: 'good' }, bound: { v: 'Pending', tone: 'warn' } },
      scene: retainScene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Where a Pod’s files survive',
      body: [
        `<ul class="takeaways">
          <li>Files in a container’s <b>writable layer</b> die with the container; an <b>emptyDir</b> survives restarts but dies with the Pod.</li>
          <li>A <b>PVC</b> asks for size and access mode; a <b>PV</b> is the real storage. They bind one to one, and an unmatched claim waits <code>Pending</code>.</li>
          <li>A <b>StorageClass</b> names a <b>CSI</b> provisioner (<code>ebs.csi.aws.com</code>) that creates a volume and a PV for each claim.</li>
          <li>Zonal disks need <code>volumeBindingMode: WaitForFirstConsumer</code>, or the disk may land in a zone the Pod cannot use.</li>
          <li><b>RWO</b> is one node, <b>RWX</b> needs shared file storage, <b>RWOP</b> is one Pod. <code>reclaimPolicy</code> defaults to <code>Delete</code>; use <code>Retain</code> for data you must keep.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>StatefulSets &amp; Stable Identity</b>. One claim per Deployment breaks for a replicated database; each replica needs its own name and its own disk.' },
      metrics: { dataLost: { v: 'none', tone: 'good' }, pvs: 3, zoneMismatch: { v: 0, tone: 'good' }, bound: { v: 'Pending', tone: 'warn' } },
      scene: retainScene,
    },
  ],
};
