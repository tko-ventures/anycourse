import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// The cast: shoppers/probers on the left, Compute Engine zones/MIGs in the middle/right, disks on the right.
const shoppers = (y = 185, o = {}) => box(86, y, 'EU Shoppers', { icon: 'users', tone: 'slate', sub: 'HTTPS traffic', ...o });
const vm = (x, y, label, o = {}) => box(x, y, label, { icon: 'cart', tone: 'orange', ...o });
const worker = (x, y, label, o = {}) => box(x, y, label, { icon: 'truck', tone: 'teal', ...o });
const diskBox = (x, y, label, o = {}) => box(x, y, label, { icon: 'disk', tone: 'teal', ...o });

// Steps 9 and 10 show the same scene: Storefront on standard VMs, resize workers on Spot VMs.
const spotScene = () => scene(
  {
    shoppers: shoppers(114),
    stdMig: zone(500, 114, 464, 144, 'Storefront MIG (standard VMs)', { tone: 'orange', sub: 'never preempted' }),
    vm1: vm(380, 124, 'Storefront VM b', { sub: 'standard · $0.16/h', load: 0.34 }),
    vmC: vm(612, 124, 'Storefront VM c', { sub: 'standard · $0.16/h', load: 0.34 }),
    spotCtl: box(104, 288, 'Compute Engine', { icon: 'alert', tone: 'amber', sub: 'reclaims capacity' }),
    spotMig: zone(500, 290, 464, 134, 'Worker MIG (Spot VMs)', { tone: 'teal', sub: 'up to 91% off' }),
    w2: worker(380, 296, 'Resize Worker 1', { state: 'down', tone: 'red', sub: 'preempted' }),
    w1: worker(612, 296, 'Resize Worker 2', { sub: 'Spot · $0.03/h' }),
    spotPanel: panel(400, 432, 'Spot VMs vs standard VMs', [
      '+ Price      : $0.03/h here, against $0.16/h standard',
      '! Preemption : any time, at most 30 s to shut down',
      '# now: 2 × $0.16 + 1 running worker × $0.03 = $0.35/h',
    ], { w: 515 }),
  },
  {
    u1: link('shoppers', 'stdMig', { label: 'HTTPS' }),
    pre: link('spotCtl', 'w2', { tone: 'red', label: 'preempt' }),
    q1: link('vmC', 'w1', { fromSide: 'b', toSide: 't', style: 'dashed', tone: 'teal', label: 'resize jobs', labelAt: 0.34 }),
  },
  [
    { path: ['u1'], kind: 'http', bounce: true, back: 'ack', rate: 0.9 },
    { path: ['pre'], kind: 'fail', rate: 0.8 },
    { path: ['q1'], kind: 'event', rate: 0.7 },
  ],
);

export default {
  id: 'compute-engine',
  title: 'Compute Engine, Disks & MIGs',
  summary: 'Scale from one Compute Engine VM to Hyperdisk, regional disks, autoscaling MIGs, and Spot workers.',
  minutes: 10,
  level: 'beginner',
  metrics: [
    { key: 'vms', label: 'Active VMs', better: 'higher' },
    { key: 'load', label: 'CPU load', unit: '%', better: 'lower' },
    { key: 'ha', label: 'Fault tolerance' },
    { key: 'cost', label: 'Hourly cost', unit: '$', better: 'lower' },
  ],
  legend: [
    ['http', 'HTTP traffic'],
    ['ack', 'response / ok'],
    ['fetch', 'block disk I/O'],
    ['beat', 'health probe'],
    ['event', 'queued job'],
    ['fail', 'outage / preempt'],
    ['denied', 'throttled'],
  ],
  goals: [
    { text: 'What a machine series (E2, N2, N4) decides', step: 2 },
    { text: 'Why Hyperdisk separates disk speed from size', step: 4 },
    { text: 'How a regional disk survives a zone outage', step: 6 },
    { text: 'How templates and MIGs scale and heal VMs', step: 8 },
    { text: 'What Spot VMs save, and what they risk', step: 9 },
  ],
  quiz: [
    {
      q: 'Storefront runs on <code>n2-standard-4</code> with a <code>pd-balanced</code> disk. An engineer changes the machine type to <code>n4-standard-4</code> and keeps the disk. What happens?',
      options: [
        'It works: every disk type attaches to every machine series in the same zone',
        'It fails: N4 attaches only Hyperdisk, so the data must move to a new volume',
        'It works, but the disk keeps the lower IOPS limit of the older N2 series',
      ],
      answer: 1,
      why: 'The machine series decides which disk types a VM can attach. N4 has no Persistent Disk support, so the catalog is restored from a snapshot onto a Hyperdisk volume.',
    },
    {
      q: 'The 200 GB <code>pd-balanced</code> catalog disk tops out at 4,200 IOPS, and the sale needs 12,000. What does <code>hyperdisk-balanced</code> change?',
      options: [
        'IOPS and throughput are set apart from size, so 200 GB can have 12,000 IOPS',
        'IOPS still follow size, but every GB of Hyperdisk yields three times as many',
        'IOPS stop being limited, because Hyperdisk stores data on the VM’s own host',
      ],
      answer: 0,
      why: 'On Persistent Disk the IOPS limit grows with size (3,000 + 6 per GB), so 12,000 IOPS means 1,500 GB. On Hyperdisk Balanced you provision size, IOPS and throughput separately. Both are network storage with limits.',
    },
    {
      q: 'Zone b fails while Storefront writes to a regional disk with replicas in zones b and c. What does the replica in zone c hold?',
      options: [
        'Everything up to a few seconds ago, because the copy to zone c is asynchronous',
        'All the data, but read-only until the replica in zone b is back and in sync',
        'Every acknowledged write, because a write returns only once both replicas have it',
      ],
      answer: 2,
      why: 'Replication is synchronous: a write is acknowledged when both replicas have it. A VM in zone c can force-attach the disk read-write straight away. You pay twice the price per GB for that.',
    },
    {
      q: 'A regional MIG deletes and recreates Storefront VMs every few minutes, yet the app answers when you <code>curl</code> it from another VM in the subnet. What is the likely cause?',
      options: [
        'The autoscaler’s CPU target is too low, so it keeps replacing VMs to rebalance zones',
        'A firewall rule blocks Google’s health-check ranges, so every autohealing probe fails',
        'The instance template was edited in place, so the group rolls the change out again',
      ],
      answer: 1,
      why: 'Autohealing recreates any VM that fails its health check. If the firewall drops probes from <code>130.211.0.0/22</code> and <code>35.191.0.0/16</code>, healthy VMs look dead. An autoscaler adds or removes VMs, it does not replace them, and a template cannot be edited.',
    },
    {
      q: 'Why do the resize workers run on Spot VMs while Storefront stays on standard VMs?',
      options: [
        'A preempted worker’s job can be queued again; a preempted web VM drops live requests',
        'Spot VMs run on older, slower hardware, which batch jobs tolerate and web requests do not',
        'Spot VMs cannot join a managed instance group, so nothing would replace a lost web VM',
      ],
      answer: 0,
      why: 'A Spot VM is the same hardware at a lower price, and a MIG can manage it. The difference is that Compute Engine can take it back at any time, with up to 30 seconds to shut down. Work that can be retried survives that; a shopper’s request does not.',
    },
  ],
  steps: [
    {
      short: 'Single VM',
      chapter: 'setup',
      title: 'Storefront starts on one Compute Engine VM',
      body: [
        'Nimbus Shop runs Storefront on <span class="term">Compute Engine</span> (<code>compute.googleapis.com</code>), Google Cloud’s virtual machine service. An admin with <code>roles/compute.instanceAdmin.v1</code> can create, change and delete its VMs.',
        'One <code>e2-standard-4</code> VM (4 vCPUs, 16 GB of memory) runs in <code>europe-west1-b</code>. Its 200 GB disk is a <span class="term">Persistent Disk</span>: block storage the VM reaches over Google’s network, not a drive inside the host.',
      ],
      callout: { kind: 'tip', text: 'Because the disk is not part of the host, you can resize it, snapshot it, or attach it to another VM in the same zone. Prices in this lesson are rounded examples.' },
      metrics: { vms: 1, load: 42, ha: 'single zone', cost: 0.16 },
      scene: scene(
        {
          shoppers: shoppers(185),
          zoneB: zone(504, 185, 472, 224, 'Zone: europe-west1-b', { tone: 'slate', sub: 'Compute Engine' }),
          vm1: vm(360, 195, 'Storefront VM', { sub: 'e2-standard-4', load: 0.42 }),
          disk1: diskBox(632, 195, 'Catalog Disk', { sub: 'pd-balanced · 200 GB' }),
          info: panel(400, 405, 'Compute Engine API & IAM', [
            '+ API  : compute.googleapis.com',
            '+ Role : roles/compute.instanceAdmin.v1',
            '> 1 VM in europe-west1-b serves Storefront',
          ], { w: 470 }),
        },
        {
          in1: link('shoppers', 'vm1', { label: 'HTTPS' }),
          io1: link('vm1', 'disk1', { label: 'block I/O' }),
        },
        [
          { path: ['in1'], kind: 'http', bounce: true, back: 'ack', rate: 0.8 },
          { path: ['io1'], kind: 'fetch', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'VM series',
      chapter: 'technique',
      title: 'A machine series sets the price, the speed and the disks',
      body: [
        'A machine type such as <code>e2-standard-4</code> belongs to a <span class="term">machine series</span>: a line of hardware with its own CPUs, sizes and prices. E2, N2 and N4 are general-purpose series.',
        'E2 is the cheapest. Nimbus Shop wants more speed per core and moves Storefront to <code>n2-standard-4</code>: CPU load falls to 30%, for $0.05 more an hour.',
      ],
      callout: { kind: 'insight', text: 'The series also decides which disks a VM can attach. E2 and N2 attach Persistent Disk. The newer N4 does not.' },
      changes: [
        '+ General-purpose machine series panel',
        '− Compute Engine API & IAM panel',
        '~ Storefront VM e2-standard-4 → n2-standard-4',
        '~ CPU load 42 → 30 · Cost 0.16 → 0.21',
      ],
      metrics: { vms: 1, load: 30, ha: 'single zone', cost: 0.21 },
      scene: scene(
        {
          shoppers: shoppers(185),
          zoneB: zone(504, 185, 472, 224, 'Zone: europe-west1-b', { tone: 'slate', sub: 'Compute Engine' }),
          vm1: vm(360, 195, 'Storefront VM', { sub: 'n2-standard-4', load: 0.30 }),
          disk1: diskBox(632, 195, 'Catalog Disk', { sub: 'pd-balanced · 200 GB' }),
          familyPanel: panel(400, 405, 'General-purpose machine series', [
            '+ E2 : lowest price, 2–32 vCPUs, Persistent Disk',
            '> N2 : Intel Xeon, 2–128 vCPUs, Persistent Disk',
            '+ N4 : 5th-gen Xeon, 2–80 vCPUs, no Persistent Disk',
          ], { w: 485 }),
        },
        {
          in1: link('shoppers', 'vm1', { label: 'HTTPS' }),
          io1: link('vm1', 'disk1', { label: 'block I/O' }),
        },
        [
          { path: ['in1'], kind: 'http', bounce: true, back: 'ack', rate: 0.8 },
          { path: ['io1'], kind: 'fetch', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Disk cap',
      chapter: 'problem',
      title: 'On Persistent Disk, more IOPS means buying more gigabytes',
      body: [
        'A flash sale brings more catalog reads than the disk can serve. Disk speed is counted in <span class="term">IOPS</span> (read or write operations per second) and in throughput (MB per second).',
        'A <code>pd-balanced</code> disk gets 3,000 IOPS plus 6 per GB: 4,200 for 200 GB. In this example the sale needs 12,000. That takes a 1,500 GB disk, 1,300 GB of it empty.',
      ],
      callout: { kind: 'warn', text: 'Requests pile up in Storefront while they wait for the disk. Oversizing it would work, and bill every hour for empty space.' },
      changes: [
        '+ Persistent Disk panel',
        '− Machine series panel',
        '~ Storefront VM and Catalog Disk hit the 4,200 IOPS cap',
        '~ CPU load 30 → 88',
      ],
      metrics: { vms: 1, load: { v: 88, tone: 'bad' }, ha: 'single zone', cost: 0.21 },
      scene: scene(
        {
          shoppers: shoppers(185),
          zoneB: zone(504, 185, 472, 224, 'Zone: europe-west1-b', { tone: 'slate', sub: 'I/O bottleneck' }),
          vm1: vm(360, 195, 'Storefront VM', { sub: 'n2-standard-4', state: 'hot', load: 0.88, tags: [tag('waiting on disk', 'red')] }),
          disk1: diskBox(632, 195, 'Catalog Disk', { tone: 'red', sub: 'pd-balanced · 200 GB', tags: [tag('4,200 IOPS cap', 'red')] }),
          pdPanel: panel(400, 405, 'Persistent Disk: speed follows size', [
            '! pd-balanced IOPS = 3,000 + 6 per GB',
            '! 200 GB -> 4,200 IOPS (the sale needs 12,000)',
            '# 12,000 IOPS would take a 1,500 GB disk',
          ], { w: 485 }),
        },
        {
          in1: link('shoppers', 'vm1', { tone: 'red', label: 'slow' }),
          io1: link('vm1', 'disk1', { tone: 'red', label: 'IOPS cap' }),
        },
        [
          { path: ['in1'], kind: 'http', rate: 1.4 },
          { path: ['io1'], kind: 'denied', rate: 1.4 },
        ],
      ),
    },
    {
      short: 'Hyperdisk',
      chapter: 'solution',
      title: 'Hyperdisk sets IOPS and throughput apart from size',
      body: [
        '<span class="term">Hyperdisk</span> is Google Cloud’s newer block storage. On a <code>hyperdisk-balanced</code> volume you set size, IOPS and throughput as three separate numbers.',
        'The newer N4 series attaches only Hyperdisk, so Storefront moves to <code>n4-standard-4</code>. The catalog is restored from a snapshot onto a 200 GB volume with 12,000 IOPS and 240 MiB/s.',
      ],
      callout: { kind: 'insight', text: 'IOPS and throughput can be changed while the disk is attached, once every 4 hours. The VM caps them too: <code>n4-standard-4</code> allows 240 MiB/s.' },
      changes: [
        '+ Hyperdisk panel',
        '− Persistent Disk panel',
        '~ Storefront VM → n4-standard-4',
        '~ Catalog Disk → hyperdisk-balanced, 12,000 IOPS',
        '~ CPU load 88 → 38 · Cost 0.21 → 0.26',
      ],
      metrics: { vms: 1, load: { v: 38, tone: 'good' }, ha: 'single zone', cost: 0.26 },
      scene: scene(
        {
          shoppers: shoppers(185),
          zoneB: zone(504, 185, 472, 224, 'Zone: europe-west1-b', { tone: 'slate', sub: 'Compute Engine' }),
          vm1: vm(360, 195, 'Storefront VM', { sub: 'n4-standard-4', load: 0.38 }),
          disk1: diskBox(632, 195, 'Catalog Disk', { sub: 'hyperdisk-balanced', tags: [tag('12k IOPS · 200 GB', 'green')] }),
          hdPanel: panel(400, 405, 'Hyperdisk: three separate settings', [
            '+ Size       : 200 GB (what the data needs)',
            '+ IOPS       : 12,000, set on its own',
            '+ Throughput : 240 MiB/s, changed while attached',
          ], { w: 485 }),
        },
        {
          in1: link('shoppers', 'vm1', { label: 'HTTPS' }),
          io1: link('vm1', 'disk1', { tone: 'green', label: '12k IOPS' }),
        },
        [
          { path: ['in1'], kind: 'http', bounce: true, back: 'ack', rate: 0.9 },
          { path: ['io1'], kind: 'fetch', bounce: true, back: 'ack', rate: 1.0 },
        ],
      ),
    },
    {
      short: 'Zone loss',
      chapter: 'problem',
      title: 'A zone outage takes the VM and its zonal disk together',
      body: [
        'Power fails in <code>europe-west1-b</code>. The Storefront VM and its disk are both zonal resources, so both go offline.',
        'Nimbus Shop starts a standby VM in <code>europe-west1-c</code>, but it has nothing to read. A zonal disk exists in one zone and attaches only to VMs in that zone.',
      ],
      callout: { kind: 'warn', text: 'A snapshot could be restored into zone c, but every write made after the snapshot would be missing.' },
      changes: [
        '+ Region frame, Zone c, Standby VM c, zonal disk panel',
        '− Hyperdisk panel',
        '~ Zone b, Storefront VM and Catalog Disk offline',
        '~ Active VMs 1 → 0 · CPU load 38 → none · Fault tolerance → down (zonal)',
      ],
      metrics: { vms: { v: 0, tone: 'bad' }, load: null, ha: { v: 'down (zonal)', tone: 'bad' }, cost: 0.26 },
      scene: scene(
        {
          shoppers: shoppers(195),
          reg: zone(504, 185, 512, 304, 'Region: europe-west1', { tone: 'blue', sub: 'zone b outage' }),
          zoneB: zone(504, 128, 476, 118, 'Zone: europe-west1-b', { tone: 'red', state: 'down', sub: 'power lost' }),
          vm1: vm(364, 135, 'Storefront VM', { state: 'down', sub: 'offline' }),
          disk1: diskBox(632, 135, 'Catalog Disk', { state: 'down', tone: 'red', sub: 'stranded in b' }),
          zoneC: zone(504, 264, 476, 118, 'Zone: europe-west1-c', { tone: 'slate', sub: 'healthy zone' }),
          vmC: vm(364, 272, 'Standby VM c', { state: 'dim', sub: 'no disk to read' }),
          outagePanel: panel(400, 418, 'A zonal disk stays in its zone', [
            '! the disk and its data exist only in zone b',
            '! a VM in zone c cannot attach a disk from zone b',
          ], { w: 495 }),
        },
        {
          in1: link('shoppers', 'vm1', { style: 'fail', label: 'down' }),
          mountFail: link('vmC', 'disk1', { style: 'fail', fromSide: 'r', toSide: 'b', label: 'wrong zone', labelAt: 0.35 }),
        },
        [
          { path: ['in1'], kind: 'fail', rate: 1.0 },
          { path: ['mountFail'], kind: 'fail', rate: 0.8 },
        ],
      ),
    },
    {
      short: '2-zone disk',
      chapter: 'solution',
      title: 'A regional disk keeps a synchronous copy in a second zone',
      body: [
        'Replay the outage with a <span class="term">regional disk</span>: one disk with replicas in zones b and c. On Hyperdisk it is called Hyperdisk Balanced High Availability.',
        'A write is acknowledged only when both replicas have it. So when zone b fails, the standby VM force-attaches the replica in zone c, and no acknowledged write is missing.',
      ],
      callout: { kind: 'insight', text: 'It costs twice as much per GB. E2 and N2 VMs get the same from a Regional Persistent Disk.' },
      changes: [
        '+ Replica c, regional disk panel',
        '− zonal disk panel',
        '~ Catalog Disk → regional disk, attached in zone c',
        '~ Active VMs 0 → 1 · CPU load 44 · Cost 0.26 → 0.34 · Fault tolerance → 2-zone disk',
      ],
      metrics: { vms: 1, load: 44, ha: { v: '2-zone disk', tone: 'good' }, cost: 0.34 },
      scene: scene(
        {
          shoppers: shoppers(200),
          reg: zone(504, 194, 512, 322, 'Region: europe-west1', { tone: 'blue', sub: 'regional disk' }),
          zoneB: zone(504, 128, 476, 118, 'Zone: europe-west1-b', { tone: 'red', state: 'down', sub: 'power lost' }),
          vm1: vm(364, 135, 'Storefront VM', { state: 'down', sub: 'offline' }),
          disk1: diskBox(632, 135, 'Replica b', { state: 'down', tone: 'red', sub: 'down with zone b' }),
          zoneC: zone(504, 268, 476, 128, 'Zone: europe-west1-c', { tone: 'blue', sub: 'failover target' }),
          vmC: vm(364, 272, 'Storefront VM c', { sub: 'force-attached', load: 0.44 }),
          diskC: diskBox(632, 272, 'Replica c', { sub: 'regional disk', tags: [tag('no write lost', 'green')] }),
          rpdPanel: panel(400, 424, 'Regional disk trade-off', [
            '+ survives one zone outage with no write lost',
            '! twice the cost per GB; a write waits for 2 zones',
          ], { w: 495 }),
        },
        {
          inC: link('shoppers', 'vmC', { label: 'HTTPS', labelAt: 0.22 }),
          ioC: link('vmC', 'diskC', { tone: 'green', label: 'R/W' }),
          sync: link('diskC', 'disk1', { style: 'dashed', tone: 'slate', fromSide: 't', toSide: 'b', label: 'sync paused', labelAt: 0.59 }),
        },
        [
          { path: ['inC'], kind: 'http', bounce: true, back: 'ack', rate: 0.9 },
          { path: ['ioC'], kind: 'fetch', bounce: true, back: 'ack', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Templates',
      chapter: 'technique',
      title: 'An instance template describes a VM so it can be copied',
      body: [
        'One VM with one disk cannot grow past one machine. Nimbus Shop moves catalog and sessions into a shared database, so Storefront VMs become <span class="term">stateless</span>: any of them can serve any request.',
        'An <span class="term">instance template</span> records the image, machine type, startup script and service account. Stateless VMs need no fast disk, so it names the cheaper <code>e2-standard-4</code>.',
      ],
      callout: { kind: 'tip', text: 'A template cannot be edited. To change the image or machine type, create a new template and move the VMs to it.' },
      changes: [
        '+ Instance Template, Shared database, panel',
        '− EU Shoppers, zones, replicas, disk panel',
        '~ Storefront VMs b and c: stateless copies',
        '~ Active VMs 1 → 2 · CPU load 44 → 34 · Cost 0.34 → 0.32 · Fault tolerance → 2-zone stateless',
      ],
      metrics: { vms: { v: 2, tone: 'good' }, load: 34, ha: '2-zone stateless', cost: 0.32 },
      scene: scene(
        {
          tpl: box(108, 185, 'Instance Template', { icon: 'file', tone: 'blue', sub: 'e2-standard-4 + SA' }),
          reg: zone(512, 185, 456, 266, 'Region: europe-west1', { tone: 'blue', sub: 'zones b + c' }),
          vm1: vm(404, 128, 'Storefront VM b', { sub: 'stateless · zone b', load: 0.34 }),
          vmC: vm(404, 248, 'Storefront VM c', { sub: 'stateless · zone c', load: 0.34 }),
          extDb: box(648, 188, 'Shared database', { icon: 'db', tone: 'violet', sub: 'catalog + sessions' }),
          tplPanel: panel(400, 405, 'Instance template (cannot be edited)', [
            '+ boot image, machine type, startup script, SA',
            '+ VMs keep no data -> any copy can be replaced',
            '> to change it: create a new template',
          ], { w: 505 }),
        },
        {
          t1: link('tpl', 'vm1', { style: 'dashed', tone: 'blue', label: 'copy' }),
          t2: link('tpl', 'vmC', { style: 'dashed', tone: 'blue', label: 'copy' }),
          d1: link('vm1', 'extDb', { tone: 'violet' }),
          d2: link('vmC', 'extDb', { tone: 'violet' }),
        },
        [
          { path: ['d1'], kind: 'http', bounce: true, back: 'ack', rate: 0.7 },
          { path: ['d2'], kind: 'http', bounce: true, back: 'ack', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Region MIG',
      chapter: 'solution',
      title: 'A regional MIG adds VMs under load and replaces broken ones',
      body: [
        'A <span class="term">managed instance group</span> (MIG) runs a set of VMs from one template. A regional MIG spreads them over zones b, c and d behind a load balancer.',
        'Traffic doubles. Two VMs would run near 68% CPU, over the autoscaler’s 60% target, so it adds a third. <span class="term">Autohealing</span> probes each VM with a health check and recreates one that stops answering.',
      ],
      callout: { kind: 'warn', text: 'Allow ingress from <code>130.211.0.0/22</code> and <code>35.191.0.0/16</code>, the ranges Google lists for these probes, or healthy VMs get rebuilt.' },
      changes: [
        '+ EU Shoppers, Regional LB, Health Prober, Regional MIG, VM d, MIG panel',
        '− Instance Template, Shared database, Region frame, template panel',
        '~ Active VMs 2 → 3 · CPU load 34 → 45 · Cost 0.32 → 0.48 · Fault tolerance → autoheal + 3z',
      ],
      metrics: { vms: { v: 3, tone: 'good' }, load: 45, ha: { v: 'autoheal + 3z', tone: 'good' }, cost: 0.48 },
      scene: scene(
        {
          shoppers: shoppers(132),
          prober: box(86, 266, 'Health Prober', { icon: 'bell', tone: 'pink', sub: 'Google ranges' }),
          lb: box(274, 132, 'Regional LB', { icon: 'split', tone: 'blue', sub: 'balances 3 zones' }),
          mig: zone(576, 198, 368, 286, 'Regional MIG (europe-west1)', { tone: 'orange', sub: 'zones b · c · d' }),
          vm1: vm(576, 118, 'Storefront VM b', { sub: 'healthy', load: 0.45 }),
          vmC: vm(576, 194, 'Storefront VM c', { sub: 'healthy', load: 0.45 }),
          vmD: vm(576, 278, 'Storefront VM d', { sub: 'healthy', load: 0.45, tags: [tag('autoscaled', 'green')] }),
          migPanel: panel(400, 424, 'Regional MIG: autoscaling and autohealing', [
            '+ Autoscaler  : 60% CPU target -> 3 VMs in zones b, c, d',
            '+ Autohealing : recreates a VM that fails its health check',
            '! Firewall    : allow 130.211.0.0/22 and 35.191.0.0/16',
          ], { w: 530 }),
        },
        {
          u1: link('shoppers', 'lb', { label: 'HTTPS' }),
          toB: link('lb', 'vm1', { mid: 0.4 }),
          toC: link('lb', 'vmC', { mid: 0.4 }),
          toD: link('lb', 'vmD', { mid: 0.4 }),
          hc1: link('prober', 'vmD', { tone: 'pink', label: 'health check', labelAt: 0.38 }),
        },
        [
          { path: ['u1', 'toB'], kind: 'http', bounce: true, back: 'ack', rate: 0.9 },
          { path: ['u1', 'toC'], kind: 'http', bounce: true, back: 'ack', rate: 0.9 },
          { path: ['u1', 'toD'], kind: 'http', bounce: true, back: 'ack', rate: 0.9 },
          { path: ['hc1'], kind: 'beat', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Spot VMs',
      chapter: 'tradeoff',
      title: 'Spot VMs cost far less, and can be taken away at any time',
      body: [
        'The sale ends and the autoscaler returns to two Storefront VMs. Nimbus Shop adds image-resize workers on <span class="term">Spot VMs</span>: spare capacity sold for up to 91% less.',
        'The catch: Compute Engine can preempt a Spot VM at any time. The VM gets a shutdown signal and at most 30 seconds. A queued resize job can wait. A shopper’s request cannot.',
      ],
      callout: { kind: 'tip', text: 'Give each worker a shutdown script that puts its unfinished job back on the queue within those 30 seconds.' },
      changes: [
        '+ Storefront MIG, Worker MIG with 2 Resize Workers, Compute Engine, Spot panel',
        '− Regional LB, Health Prober, Storefront VM d, MIG panel',
        '~ VMs: 2 Storefront + 1 worker · CPU load 45 → 34 · Cost 0.48 → 0.35 · Fault tolerance → autoheal + 2z',
      ],
      metrics: { vms: 3, load: 34, ha: 'autoheal + 2z', cost: { v: 0.35, tone: 'good' } },
      scene: spotScene(),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap',
      body: [
        `<ul class="takeaways">
          <li>A <b>machine series</b> (E2, N2, N4) sets a VM’s price and speed, and which disk types it can attach.</li>
          <li><b>Persistent Disk</b> ties IOPS to size. <b>Hyperdisk</b> lets you set size, IOPS and throughput separately.</li>
          <li>A zonal disk is lost with its zone. A <b>regional disk</b> writes to two zones before it acknowledges, at twice the cost per GB.</li>
          <li>An <b>instance template</b> and a <b>regional MIG</b> give stateless VMs autoscaling and <b>autohealing</b>. Let the health-check ranges through the firewall.</li>
          <li><b>Spot VMs</b> cost up to 91% less, but can be preempted at any time with at most 30 seconds to shut down.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Cloud Run & Serverless Containers</b>. Containers that scale to zero, with no VMs to manage.' },
      metrics: { vms: 3, load: 34, ha: 'autoheal + 2z', cost: { v: 0.35, tone: 'good' } },
      scene: spotScene(),
    },
  ],
};
