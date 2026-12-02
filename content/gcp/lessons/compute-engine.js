import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// The cast: shoppers/probers on the left, Compute Engine zones/MIGs in the middle/right, disks on the right.
const shoppers = (y = 185, o = {}) => box(86, y, 'EU Shoppers', { icon: 'users', tone: 'slate', sub: 'HTTPS traffic', ...o });
const vm = (x, y, label, o = {}) => box(x, y, label, { icon: 'cart', tone: 'orange', ...o });
const worker = (x, y, label, o = {}) => box(x, y, label, { icon: 'truck', tone: 'teal', ...o });
const diskBox = (x, y, label, o = {}) => box(x, y, label, { icon: 'disk', tone: 'teal', ...o });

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
    ['repl', 'sync disk copy'],
    ['beat', 'health probe'],
    ['fail', 'outage / preempt'],
    ['denied', 'throttled / risk'],
  ],
  goals: [
    { text: 'How Compute Engine matches machine families to workload cost and throughput', step: 2 },
    { text: 'Why Hyperdisk decouples IOPS and throughput from disk capacity', step: 4 },
    { text: 'How a Regional Persistent Disk replicates synchronously across two zones', step: 6 },
    { text: 'How Instance Templates and Regional MIGs automate autoscaling and autohealing', step: 8 },
    { text: 'When Spot VMs save 60–91% despite a 30-second preemption signal', step: 9 },
  ],
  quiz: [
    {
      q: 'Storefront uses a 200 GB <code>pd-balanced</code> volume whose catalog reads hit the disk IOPS cap. How does switching to Hyperdisk solve this without waste?',
      options: [
        'Hyperdisk lets you raise provisioned IOPS and throughput without adding unneeded GB',
        'Hyperdisk automatically mirrors your local NVMe cache across every global region',
        'Hyperdisk removes all Compute Engine disk charges whenever CPU stays below half',
      ],
      answer: 0,
      why: 'Hyperdisk decouples capacity, IOPS, and throughput so you scale performance independently instead of over-provisioning gigabytes on Persistent Disk.',
    },
    {
      q: 'Nimbus Shop attaches a Regional Persistent Disk across <code>europe-west1-b</code> and <code>europe-west1-c</code>. What ongoing cost and latency trade-off applies?',
      options: [
        'Writes fail whenever the attached Compute VM sits inside either replica zone',
        'Automatic snapshots run only weekly unless you schedule Cloud Scheduler jobs',
        'Writes replicate synchronously across two zones, doubling GB cost with a hop',
      ],
      answer: 2,
      why: 'A Regional Persistent Disk writes synchronously to both replica zones for zero RPO, which doubles stored gigabytes and adds an inter-zone round trip.',
    },
    {
      q: 'A Regional MIG keeps recreating healthy Storefront VMs every few minutes even though shopper requests succeed. Which firewall miss commonly triggers this?',
      options: [
        'Blocking outbound traffic on port 22 from Cloud Build runners to Artifact Registry',
        'Blocking Google health-check probes from <code>130.211.0.0/22</code> and <code>35.191.0.0/16</code>',
        'Forgetting to attach a Cloud KMS customer-managed key to the Instance Template disk',
      ],
      answer: 1,
      why: 'Autohealing relies on Google Cloud health probers from 130.211.0.0/22 and 35.191.0.0/16. Blocking those CIDRs makes healthy VMs look dead and triggers rebuild loops.',
    },
    {
      q: 'Why should Nimbus Shop run stateless queue workers on Spot VMs while keeping live Storefront traffic on standard VMs?',
      options: [
        'Spot VMs save 60–91% on spare capacity, yet Compute Engine can preempt them on 30 s notice',
        'Standard VMs automatically migrate stateful local RAM across continents during an outage',
        'Spot VMs block all outbound VPC connections to Cloud SQL and Cloud Storage buckets',
      ],
      answer: 0,
      why: 'Spot VMs reclaim spare capacity after a best-effort 30-second ACPI shutdown notice. Stateless queue workers tolerate interruption well, whereas stateful web servers risk dropped sessions.',
    },
  ],
  steps: [
    {
      short: 'Single VM',
      chapter: 'setup',
      title: 'Start Storefront on one Compute Engine virtual machine',
      body: [
        'Nimbus Shop launches Storefront on <span class="term">Compute Engine</span> (<code>compute.googleapis.com</code>), Google Cloud’s virtual machine service managed by admins with <code>roles/compute.instanceAdmin.v1</code>.',
        'One <code>e2-standard-4</code> instance runs in <code>europe-west1-b</code> with a 200 GB network block disk attached over private fiber.',
      ],
      callout: { kind: 'tip', text: 'Compute Engine boot disks live over the network rather than soldered inside the physical host, making resizes and snapshots easy.' },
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
      short: 'VM families',
      chapter: 'technique',
      title: 'Match machine families to workload cost and speed',
      body: [
        'Compute Engine groups general-purpose VMs by <span class="term">machine family</span>, pairing processor generation, memory ratio, and pricing.',
        '<code>E2</code> optimizes steady web cost, and <code>N2</code> balances enterprise CPU and memory. Newer <code>N4</code> instances pair 5th-gen Xeon DDR5 with Titanium offload.',
      ],
      callout: { kind: 'insight', text: 'Pick E2 for cost-sensitive apps, and step up to N4 when higher per-core speed or network bandwidth lowers total spend.' },
      changes: [
        '+ General-purpose machine families panel',
        '− Compute Engine API & IAM panel removed',
        '~ Storefront VM upgraded to n4-standard-4',
        '~ CPU load 42 → 30 · Hourly cost 0.16 → 0.21',
      ],
      metrics: { vms: 1, load: 30, ha: 'single zone', cost: 0.21 },
      scene: scene(
        {
          shoppers: shoppers(185),
          zoneB: zone(504, 185, 472, 224, 'Zone: europe-west1-b', { tone: 'slate', sub: 'Compute Engine' }),
          vm1: vm(360, 195, 'Storefront VM', { sub: 'n4-standard-4', load: 0.30, tags: [tag('5th-gen Xeon', 'blue')] }),
          disk1: diskBox(632, 195, 'Catalog Disk', { sub: 'pd-balanced · 200 GB' }),
          familyPanel: panel(400, 405, 'General-purpose machine families', [
            '+ E2 : cost-optimized for steady web servers',
            '> N2 : balanced CPU & memory up to 128 vCPUs',
            '+ N4 : 5th-gen Xeon + DDR5 + Titanium offload',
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
      title: 'Persistent Disk couples IOPS and throughput to capacity',
      body: [
        'A flash sale hits the catalog index. On traditional <span class="term">Persistent Disk</span> (such as <code>pd-balanced</code>), allowed IOPS and throughput scale per gigabyte of provisioned size.',
        'Nimbus Shop only stores 200 GB of data, yet raising disk IOPS forces paying for empty terabytes.',
      ],
      callout: { kind: 'warn', text: 'Oversizing a Persistent Disk just to unlock higher IOPS leaves wasted storage billed every hour.' },
      changes: [
        '+ Coupled Persistent Disk scaling panel',
        '− General-purpose machine families panel removed',
        '~ Storefront VM and Catalog Disk hit IOPS cap',
        '~ CPU load 30 → 88',
      ],
      metrics: { vms: 1, load: { v: 88, tone: 'bad' }, ha: 'single zone', cost: 0.21 },
      scene: scene(
        {
          shoppers: shoppers(185),
          zoneB: zone(504, 185, 472, 224, 'Zone: europe-west1-b', { tone: 'slate', sub: 'I/O bottleneck' }),
          vm1: vm(360, 195, 'Storefront VM', { sub: 'n4-standard-4', state: 'hot', load: 0.88, tags: [tag('I/O stalled', 'red')] }),
          disk1: diskBox(632, 195, 'Catalog Disk', { tone: 'red', sub: 'pd-balanced · 200 GB', tags: [tag('IOPS capped', 'red')] }),
          pdPanel: panel(400, 405, 'Coupled Persistent Disk scaling', [
            '! pd-balanced ties IOPS & MB/s to provisioned GB',
            '! 200 GB disk throttles flash-sale catalog reads',
            '# unlocking more IOPS forces buying excess GB',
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
      title: 'Hyperdisk decouples IOPS and throughput from storage size',
      body: [
        'Migrate the volume to <span class="term">Hyperdisk</span> (<code>hyperdisk-balanced</code>), Google Cloud’s newer block storage powered by Titanium offload.',
        'Capacity, IOPS, and throughput scale as three independent dials. Nimbus Shop keeps 200 GB while dialing up 12,000 IOPS and 350 MiB/s online.',
      ],
      callout: { kind: 'insight', text: 'Hyperdisk lets you tune IOPS and throughput dynamically while the disk stays attached, with zero downtime.' },
      changes: [
        '+ Hyperdisk decoupled provisioning panel',
        '− Coupled Persistent Disk scaling panel removed',
        '~ Catalog Disk moved to hyperdisk-balanced (12k IOPS)',
        '~ CPU load 88 → 38 · Hourly cost 0.21 → 0.26',
      ],
      metrics: { vms: 1, load: { v: 38, tone: 'good' }, ha: 'single zone', cost: 0.26 },
      scene: scene(
        {
          shoppers: shoppers(185),
          zoneB: zone(504, 185, 472, 224, 'Zone: europe-west1-b', { tone: 'slate', sub: 'Titanium offload' }),
          vm1: vm(360, 195, 'Storefront VM', { sub: 'n4-standard-4', load: 0.38 }),
          disk1: diskBox(632, 195, 'Catalog Disk', { sub: 'hyperdisk-balanced', tags: [tag('12k IOPS · 200 GB', 'green')] }),
          hdPanel: panel(400, 405, 'Hyperdisk decoupled provisioning', [
            '+ Capacity   : 200 GB (sized for real data)',
            '+ IOPS       : 12,000 provisioned separately',
            '+ Throughput : 350 MiB/s tuned online',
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
      title: 'A zonal disk outage strands data inside the failed zone',
      body: [
        'Power drops in <code>europe-west1-b</code>, taking both the Storefront VM and its zonal disk offline.',
        'Healthy <code>europe-west1-c</code> stands ready with a standby VM, yet zonal disks live inside one building and cannot attach across zones.',
      ],
      callout: { kind: 'warn', text: 'A standby VM in another zone cannot mount a zonal disk left behind in an unreachable zone.' },
      changes: [
        '+ Region europe-west1, Zone c, Standby VM c & zonal failure panel',
        '− Hyperdisk decoupled provisioning panel removed',
        '~ Zone europe-west1-b & Catalog Disk go offline',
        '~ Active VMs 1 → 0 · CPU load → paused (outage) · Fault tolerance single zone → down (zonal)',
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
          vmC: vm(364, 272, 'Standby VM c', { state: 'dim', sub: 'no disk access' }),
          outagePanel: panel(400, 418, 'Why zonal disks fail across zones', [
            '! zonal disks live inside one failure domain',
            '! zone c standby cannot attach a disk from zone b',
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
      short: 'Regional PD',
      chapter: 'solution',
      title: 'Regional Persistent Disk replicates synchronously across two zones',
      body: [
        'Replace the zonal volume with a <span class="term">Regional Persistent Disk</span> spanning <code>europe-west1-b</code> and <code>europe-west1-c</code>.',
        'Every write commits synchronously to both zones before returning. When zone <code>b</code> fails, Standby VM <code>c</code> force-attaches Replica <code>c</code> with zero data loss, trading double storage cost and a slight write hop.',
      ],
      callout: { kind: 'insight', text: 'Regional Persistent Disk gives RPO = 0 across two zones, while Hyperdisk Balanced High Availability offers the same model on Hyperdisk.' },
      changes: [
        '+ Replica c & Regional PD trade-off panel added',
        '− Why zonal disks fail panel removed',
        '~ Standby VM c force-attaches Replica c online',
        '~ Active VMs 0 → 1 · CPU load → 44 · Fault tolerance → 2-zone disk · Hourly cost 0.26 → 0.34',
      ],
      metrics: { vms: 1, load: 44, ha: { v: '2-zone disk', tone: 'good' }, cost: 0.34 },
      scene: scene(
        {
          shoppers: shoppers(200),
          reg: zone(504, 194, 512, 322, 'Region: europe-west1', { tone: 'blue', sub: 'sync 2 zones' }),
          zoneB: zone(504, 128, 476, 118, 'Zone: europe-west1-b', { tone: 'red', state: 'down', sub: 'power lost' }),
          vm1: vm(364, 135, 'Storefront VM', { state: 'down', sub: 'offline' }),
          disk1: diskBox(632, 135, 'Replica b', { state: 'down', tone: 'red', sub: 'down with zone b' }),
          zoneC: zone(504, 268, 476, 128, 'Zone: europe-west1-c', { tone: 'blue', sub: 'failover target' }),
          vmC: vm(364, 272, 'Storefront VM c', { sub: 'force-attached', load: 0.44 }),
          diskC: diskBox(632, 272, 'Replica c', { sub: 'regional PD', tags: [tag('RPO = 0', 'green')] }),
          rpdPanel: panel(400, 424, 'Regional Persistent Disk trade-off', [
            '+ zero data loss across two zones (sync writes)',
            '! costs 2x disk GB + < 2 ms cross-zone write hop',
          ], { w: 495 }),
        },
        {
          inC: link('shoppers', 'vmC', { label: 'HTTPS', labelAt: 0.22 }),
          ioC: link('vmC', 'diskC', { tone: 'green', label: 'R/W' }),
          sync: link('diskC', 'disk1', { style: 'dashed', tone: 'teal', fromSide: 't', toSide: 'b', label: 'sync copy' }),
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
      title: 'Instance Templates turn VM setups into immutable blueprints',
      body: [
        'Failover on a single stateful disk still leaves Storefront capped at one VM. Move session state to an external store so Storefront VMs become stateless and horizontally scalable.',
        'Save the OS image, machine type, startup script, and service account as an <span class="term">Instance Template</span> to stamp identical VMs cleanly.',
      ],
      callout: { kind: 'tip', text: 'Instance Templates are immutable once created; updating your app creates a new template version for safe rollouts.' },
      changes: [
        '+ Instance Template, Session Store & immutable spec panel added',
        '− EU Shoppers, Zone b, Zone c, Replicas & Regional PD panel removed',
        '~ Storefront VM b and c stamped stateless across zones',
        '~ Active VMs 1 → 2 · CPU load 44 → 34 · Fault tolerance → 2-zone stateless · Hourly cost 0.34 → 0.32',
      ],
      metrics: { vms: { v: 2, tone: 'good' }, load: 34, ha: '2-zone stateless', cost: 0.32 },
      scene: scene(
        {
          tpl: box(108, 185, 'Instance Template', { icon: 'file', tone: 'blue', sub: 'e2-standard-4 + SA' }),
          reg: zone(512, 185, 456, 266, 'Region: europe-west1', { tone: 'blue', sub: 'zones b + c' }),
          vm1: vm(404, 128, 'Storefront VM b', { sub: 'stateless · zone b', load: 0.34 }),
          vmC: vm(404, 248, 'Storefront VM c', { sub: 'stateless · zone c', load: 0.34 }),
          extDb: box(648, 188, 'Session Store', { icon: 'db', tone: 'violet', sub: 'external state' }),
          tplPanel: panel(400, 405, 'Instance Template (immutable VM blueprint)', [
            '+ captures boot image, machine type, startup & SA',
            '+ VMs hold zero local state -> disposable replicas',
            '> edit config by publishing a new template version',
          ], { w: 505 }),
        },
        {
          t1: link('tpl', 'vm1', { style: 'dashed', tone: 'blue', label: 'stamp' }),
          t2: link('tpl', 'vmC', { style: 'dashed', tone: 'blue', label: 'stamp' }),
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
      title: 'Regional MIGs autoscale and autoheal VMs across zones',
      body: [
        'Wrap the template inside a <span class="term">Regional Managed Instance Group</span> (MIG) balancing VMs across zones <code>b</code>, <code>c</code>, and <code>d</code> behind a load balancer.',
        'Autoscaling adds instances on load spikes, while <span class="term">autohealing</span> uses health probes from <code>130.211.0.0/22</code> and <code>35.191.0.0/16</code> to recreate crashed VMs automatically.',
      ],
      callout: { kind: 'warn', text: 'Always allow firewall ingress from <code>130.211.0.0/22</code> and <code>35.191.0.0/16</code>, or autohealing marks live VMs unhealthy.' },
      changes: [
        '+ EU Shoppers, Regional LB, Health Prober, Regional MIG & Storefront d added',
        '− Instance Template, Region europe-west1, Session Store & template panel removed',
        '~ Active VMs 2 → 3 · CPU load 34 → 45 · Fault tolerance → autoheal + 3z · Hourly cost 0.32 → 0.48',
      ],
      metrics: { vms: { v: 3, tone: 'good' }, load: 45, ha: { v: 'autoheal + 3z', tone: 'good' }, cost: 0.48 },
      scene: scene(
        {
          shoppers: shoppers(132),
          prober: box(86, 266, 'Health Prober', { icon: 'bell', tone: 'pink', sub: '130.211.0.0/22' }),
          lb: box(274, 132, 'Regional LB', { icon: 'split', tone: 'blue', sub: 'balances 3 zones' }),
          mig: zone(576, 198, 368, 286, 'Regional MIG (europe-west1)', { tone: 'orange', sub: 'zones b · c · d' }),
          vm1: vm(576, 118, 'Storefront VM b', { sub: 'healthy', load: 0.45 }),
          vmC: vm(576, 194, 'Storefront VM c', { sub: 'healthy', load: 0.45 }),
          vmD: vm(576, 278, 'Storefront d', { sub: 'autoscaled', load: 0.45, tags: [tag('autohealed', 'green')] }),
          migPanel: panel(400, 418, 'Regional MIG autoscaling & autohealing', [
            '+ Autoscaler : stamps template VMs across zones b, c, d',
            '+ Autohealer : probes 130.211.0.0/22 & 35.191.0.0/16',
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
          { path: ['hc1'], kind: 'beat', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Spot VMs',
      chapter: 'tradeoff',
      title: 'Spot VMs cut compute cost 60–91% for stateless workers',
      body: [
        'Nimbus Shop also runs image-resizing workers. Moving those stateless workers onto <span class="term">Spot VMs</span> cuts VM compute charges by 60–91% using spare Google Cloud capacity.',
        'The trade-off: Compute Engine can reclaim any Spot VM after a 30-second preemption signal. Keep live Storefront on standard VMs while queue workers absorb restarts.',
      ],
      callout: { kind: 'tip', text: 'Configure a 30-second shutdown script on Spot VMs to checkpoint or requeue work before termination.' },
      changes: [
        '+ Standard MIG, Capacity Reclaim, Spot Worker MIG & Workers added',
        '− Regional LB, Health Prober, Regional MIG, Storefront d & MIG panel removed',
        '~ Two Spot workers run alongside standard Storefront (1 preempted)',
        '~ CPU load 45 → 38 · Fault tolerance autoheal + 3z → hybrid MIGs · Hourly cost 0.48 → 0.35',
      ],
      metrics: { vms: 3, load: 38, ha: 'hybrid MIGs', cost: { v: 0.35, tone: 'good' } },
      scene: scene(
        {
          shoppers: shoppers(114),
          stdMig: zone(500, 114, 464, 144, 'Standard MIG (Storefront)', { tone: 'orange', sub: 'no preemption' }),
          vm1: vm(380, 124, 'Storefront VM b', { sub: 'standard · $0.16/h', load: 0.38 }),
          vmC: vm(612, 124, 'Storefront VM c', { sub: 'standard · $0.16/h', load: 0.38 }),
          spotCtl: box(104, 288, 'Capacity Reclaim', { icon: 'alert', tone: 'amber', sub: '30 s ACPI signal' }),
          spotMig: zone(500, 290, 464, 134, 'Spot Worker MIG (60–91% off)', { tone: 'teal', sub: 'stateless queue' }),
          w2: worker(380, 296, 'Resize Worker 1', { state: 'down', tone: 'red', sub: '30 s preempted' }),
          w1: worker(612, 296, 'Resize Worker 2', { sub: 'Spot · $0.03/h' }),
          spotPanel: panel(400, 426, 'Spot VMs vs Standard VMs', [
            '+ Spot savings : 60–91% discount on spare capacity',
            '! Preemption   : 30 s notice -> stateless workers only',
          ], { w: 515 }),
        },
        {
          u1: link('shoppers', 'vm1', { label: 'HTTPS' }),
          u2: link('vm1', 'vmC', { style: 'dashed', tone: 'orange', label: 'peer' }),
          pre: link('spotCtl', 'w2', { style: 'fail', label: '30 s signal' }),
          q1: link('vmC', 'w1', { fromSide: 'b', toSide: 't', style: 'dashed', tone: 'teal', label: 'async work', labelAt: 0.34 }),
        },
        [
          { path: ['u1'], kind: 'http', bounce: true, back: 'ack', rate: 0.9 },
          { path: ['pre'], kind: 'fail', rate: 0.8 },
          { path: ['q1'], kind: 'ack', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap',
      body: [
        `<ul class="takeaways">
          <li>Pick Compute Engine <b>machine families</b> (E2, N2, N4) by price-performance and throughput requirements.</li>
          <li><b>Hyperdisk</b> decouples capacity, IOPS, and throughput so you tune storage speed without empty GBs.</li>
          <li><b>Regional Persistent Disks</b> replicate synchronously across two zones for zero RPO at double storage cost.</li>
          <li><b>Instance Templates</b> and <b>Regional MIGs</b> automate cross-zone scaling and probe-based <b>autohealing</b>.</li>
          <li><b>Spot VMs</b> save 60–91% for interruptible workers that handle 30-second preemption signals cleanly.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Cloud Run & Serverless Containers</b>. Running containers that scale to zero with zero VM management.' },
      metrics: { vms: 3, load: 38, ha: 'hybrid MIGs', cost: { v: 0.35, tone: 'good' } },
      scene: scene(
        {
          shoppers: shoppers(114),
          stdMig: zone(500, 114, 464, 144, 'Standard MIG (Storefront)', { tone: 'orange', sub: 'no preemption' }),
          vm1: vm(380, 124, 'Storefront VM b', { sub: 'standard · $0.16/h', load: 0.38 }),
          vmC: vm(612, 124, 'Storefront VM c', { sub: 'standard · $0.16/h', load: 0.38 }),
          spotCtl: box(104, 288, 'Capacity Reclaim', { icon: 'alert', tone: 'amber', sub: '30 s ACPI signal' }),
          spotMig: zone(500, 290, 464, 134, 'Spot Worker MIG (60–91% off)', { tone: 'teal', sub: 'stateless queue' }),
          w2: worker(380, 296, 'Resize Worker 1', { state: 'down', tone: 'red', sub: '30 s preempted' }),
          w1: worker(612, 296, 'Resize Worker 2', { sub: 'Spot · $0.03/h' }),
          spotPanel: panel(400, 426, 'Spot VMs vs Standard VMs', [
            '+ Spot savings : 60–91% discount on spare capacity',
            '! Preemption   : 30 s notice -> stateless workers only',
          ], { w: 515 }),
        },
        {
          u1: link('shoppers', 'vm1', { label: 'HTTPS' }),
          u2: link('vm1', 'vmC', { style: 'dashed', tone: 'orange', label: 'peer' }),
          pre: link('spotCtl', 'w2', { style: 'fail', label: '30 s signal' }),
          q1: link('vmC', 'w1', { fromSide: 'b', toSide: 't', style: 'dashed', tone: 'teal', label: 'async work', labelAt: 0.34 }),
        },
        [
          { path: ['u1'], kind: 'http', bounce: true, back: 'ack', rate: 0.9 },
          { path: ['pre'], kind: 'fail', rate: 0.8 },
          { path: ['q1'], kind: 'ack', rate: 0.7 },
        ],
      ),
    },
  ],
};
