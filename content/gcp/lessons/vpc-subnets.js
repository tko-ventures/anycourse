import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

const store = (x = 210, y = 148, o = {}) => box(x, y, 'Storefront', { icon: 'cart', tone: 'orange', sub: '10.10.0.2', ...o });
const chk = (x = 210, y = 262, o = {}) => box(x, y, 'Checkout API', { icon: 'service', tone: 'blue', sub: '10.10.0.3', ...o });
const fulfill = (x = 600, y = 205, o = {}) => box(x, y, 'Fulfillment', { icon: 'truck', tone: 'teal', sub: '10.20.0.2', ...o });

export default {
  id: 'vpc-subnets',
  title: 'Global VPC & Regional Subnets',
  summary: 'One global VPC, regional subnets: avoid CIDR clashes, widen a full subnet, add pod ranges, use APIs privately.',
  minutes: 10,
  level: 'beginner',
  metrics: [
    { key: 'ranges', label: 'IP ranges', better: 'higher' },
    { key: 'freeIps', label: 'EU free IPs', better: 'higher' },
    { key: 'hops', label: 'Network status' },
    { key: 'mode', label: 'VPC mode' },
  ],
  legend: [
    ['http', 'internal request'],
    ['ack', 'response'],
    ['token', 'private API call'],
    ['denied', 'CIDR clash'],
    ['fail', 'blocked path'],
  ],
  goals: [
    { text: 'How one global VPC connects regional subnets without manual peering', step: 1 },
    { text: 'Why auto-mode VPCs cause 10.128.0.0/9 CIDR collisions across networks', step: 2 },
    { text: 'How to expand a subnet primary range in place without downtime', step: 5 },
    { text: 'How secondary ranges and alias IPs give pods their own VPC addresses', step: 7 },
    { text: 'How Private Google Access reaches Google APIs without public IPs', step: 9 },
  ],
  quiz: [
    {
      q: 'Nimbus Shop places Checkout in <code>europe-west1</code> and Fulfillment in <code>us-central1</code> inside one custom VPC. How do their packets travel?',
      options: [
        'Privately over Google’s network, with no peering or VPN to set up',
        'Over the public internet, between the external IPs of both regions',
        'Through a VPC Network Peering link that joins the two regional subnets',
      ],
      answer: 0,
      why: 'A VPC network is global, while its subnets are regional. Subnets of one VPC route to each other privately by default. Peering joins two separate VPCs; it is not needed between regions of one.',
    },
    {
      q: 'The partner and warehouse teams each kept their project’s auto-mode <code>default</code> network. Why can those two VPCs not be peered?',
      options: [
        'Auto-mode networks only route between subnets of the same region',
        'Both hold the same /20 per region, cut from 10.128.0.0/9',
        'A default network is tied to its own project and cannot be peered',
      ],
      answer: 1,
      why: 'Every auto-mode VPC creates the same <code>/20</code> per region inside <code>10.128.0.0/9</code>, and peering fails when subnet ranges overlap. Auto-mode networks are global too; the mode only decides who picks the ranges.',
    },
    {
      q: 'During a sale, <code>eu-subnet</code> (<code>10.10.0.0/28</code>) has no free address left for a new VM. Which fix causes no downtime?',
      options: [
        'Shrink the larger us-subnet and hand its spare addresses to Europe',
        'Recreate the subnet as a /24 and move the twelve VMs across to it',
        'Expand the subnet’s primary range in place to /24, VMs untouched',
      ],
      answer: 2,
      why: 'A primary range can be widened in place while VMs keep running, as long as the wider range overlaps no other subnet. Recreating the subnet means deleting its VMs first, and no subnet can ever shrink.',
    },
    {
      q: 'Nimbus Shop adds a GKE cluster to <code>eu-subnet</code>. How do its pods get addresses that other VMs in the VPC can reach directly?',
      options: [
        'From a secondary range of the subnet, handed to each node as alias IPs',
        'From the primary range, where each pod takes one address like a VM does',
        'From a private range that exists only inside the cluster, behind node NAT',
      ],
      answer: 0,
      why: 'Pods draw from a secondary range of the subnet. Each node holds a slice of it as an alias IP range, so the VPC routes pod IPs natively and the primary range is spent only on nodes.',
    },
    {
      q: 'A Fulfillment VM with no external IP must upload receipts to Cloud Storage. What is the smallest change that makes the upload work?',
      options: [
        'Add a private DNS zone for private.googleapis.com in the VPC',
        'Turn on Private Google Access for the VM’s us-central1 subnet',
        'Convert nimbus-vpc from custom mode back to auto mode',
      ],
      answer: 1,
      why: 'Private Google Access is a per-subnet setting: once on, internal-only VMs reach Google APIs over Google’s network under the usual names. The <code>private.googleapis.com</code> zone is optional and does not help while the setting is off.',
    },
  ],
  steps: [
    {
      short: 'Global VPC',
      chapter: 'setup',
      title: 'One global VPC connects regional subnets without manual peering',
      body: [
        'Nimbus Shop creates <code>nimbus-vpc</code> through the Compute Engine API, <code>compute.googleapis.com</code>. A <span class="term">VPC network</span> (Virtual Private Cloud) is a private, software-defined network. It is global: one network spans every Google Cloud region.',
        'A <span class="term">subnet</span> is a regional slice of the VPC with its own IP range, usable from every zone of that region. <code>eu-subnet</code> in <code>europe-west1</code> (Belgium) and <code>us-subnet</code> in <code>us-central1</code> (Iowa) reach each other privately, with no peering or VPN.',
      ],
      callout: { kind: 'tip', text: 'Every subnet’s primary IPv4 range loses four addresses: the first two (network, gateway) and the last two (reserved, broadcast). A /24 keeps 252 usable; a /28 keeps 12.' },
      metrics: { ranges: 2, freeIps: 10, hops: '1 global VPC', mode: 'custom' },
      scene: scene(
        {
          vpc: zone(400, 190, 740, 290, 'Global VPC: nimbus-vpc', { tone: 'blue', sub: 'compute.googleapis.com' }),
          euSub: zone(210, 200, 330, 232, 'Subnet: europe-west1', { tone: 'teal', sub: '10.10.0.0/28' }),
          store: store(210, 148),
          chk: chk(210, 262),
          usSub: zone(600, 200, 310, 232, 'Subnet: us-central1', { tone: 'blue', sub: '10.20.0.0/24' }),
          fulfill: fulfill(600, 205, { tags: [tag('no peering needed', 'green')] }),
          info: panel(400, 418, 'Global VPC routing & reserved IPs', [
            '+ 10.10.0.0/28 <-> 10.20.0.0/24 : routed privately',
            '+ eu-subnet /28 : 16 - 4 reserved = 12 usable, 2 in use',
            '+ us-subnet /24 : 256 - 4 reserved = 252 usable',
            '# a subnet covers every zone of its region',
          ], { w: 540 }),
        },
        {
          sToC: link('store', 'chk', { fromSide: 'b', toSide: 't', label: 'local' }),
          cToF: link('chk', 'fulfill', { fromSide: 'r', toSide: 'l', label: 'global VPC route' }),
        },
        [
          { path: ['sToC'], kind: 'http', bounce: true, back: 'ack', rate: 0.7 },
          { path: ['cToF'], kind: 'http', bounce: true, back: 'ack', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Auto mode',
      chapter: 'problem',
      title: 'Auto-mode VPCs collide on 10.128.0.0/9 across networks',
      body: [
        'The partner team and the warehouse team each kept their project’s <code>default</code> network. It is an <span class="term">auto-mode VPC</span>: a network that creates one <code>/20</code> subnet in every region by itself, always inside <code>10.128.0.0/9</code>.',
        'So both networks own the same <span class="term">CIDR range</span> (an IP address block written as address/prefix length) in Belgium: <code>10.132.0.0/20</code>. When the teams try to join the two VPCs with VPC Network Peering, a private link between VPCs covered later, Google Cloud refuses.',
      ],
      callout: { kind: 'warn', text: 'Avoid auto-mode VPCs in production. Their ranges are the same in every project, so two of them can never peer, and they can clash with office ranges over VPN.' },
      changes: [
        '+ Auto VPC: partner-vpc, Auto VPC: warehouse-vpc, their Belgium subnets & Why auto-mode VPCs collide',
        '− Global VPC: nimbus-vpc, Subnet: europe-west1 & Subnet: us-central1 hidden',
        '− Storefront, Checkout API, Fulfillment & Global VPC routing & reserved IPs hidden',
        '~ EU free IPs 10 → — (nimbus-vpc is off screen) · Network status → CIDR clash! · VPC mode → auto',
      ],
      metrics: { ranges: 2, freeIps: null, hops: { v: 'CIDR clash!', tone: 'bad' }, mode: { v: 'auto', tone: 'warn' } },
      scene: scene(
        {
          autoA: zone(185, 190, 310, 232, 'Auto VPC: partner-vpc', { tone: 'red', sub: '10.128.0.0/9' }),
          autoSubA: box(185, 200, 'Partner EU subnet', { icon: 'layers', tone: 'red', sub: '10.132.0.0/20', tags: [tag('same IP block!', 'red')] }),
          autoB: zone(615, 190, 310, 232, 'Auto VPC: warehouse-vpc', { tone: 'red', sub: '10.128.0.0/9' }),
          autoSubB: box(615, 200, 'Warehouse EU subnet', { icon: 'layers', tone: 'red', sub: '10.132.0.0/20', tags: [tag('overlap!', 'red')] }),
          clashPanel: panel(400, 412, 'Why auto-mode VPCs collide', [
            '! both own 10.132.0.0/20 in europe-west1',
            '! peering fails when subnet ranges overlap',
            '! over VPN, a route into a local range is ignored',
            '# fix: plan ranges that never overlap',
          ], { w: 540 }),
        },
        {
          clash: link('autoSubA', 'autoSubB', { style: 'fail', label: 'peering refused' }),
        },
        [{ path: ['clash'], kind: 'denied', rate: 0.9 }],
      ),
    },
    {
      short: 'Custom mode',
      chapter: 'solution',
      title: 'Custom-mode VPCs reserve clean non-overlapping ranges',
      body: [
        '<code>nimbus-vpc</code> avoids the clash because it is a <span class="term">custom-mode VPC</span>: a network that starts with no subnets, where you choose each subnet’s region and range. Its admin holds <code>roles/compute.networkAdmin</code> and created it with <code>--subnet-mode=custom</code>. Without that flag, <code>gcloud</code> creates an auto-mode network.',
        'Europe got <code>10.10.0.0/28</code>, small on purpose to save addresses. The US got <code>10.20.0.0/24</code>, and <code>10.100.0.0/16</code> stays free for on-prem. No range overlaps another.',
      ],
      callout: { kind: 'insight', text: 'Plan a central IP address spreadsheet before creating production VPCs so regions, clouds and offices never overlap.' },
      changes: [
        '+ Custom VPC: nimbus-vpc, Subnet: europe-west1, Subnet: us-central1 & Disjoint custom IP plan',
        '− Auto VPC: partner-vpc, Partner EU subnet, Auto VPC: warehouse-vpc, Warehouse EU subnet & Why auto-mode VPCs collide',
        '~ EU free IPs — → 10 · Network status → 1 global VPC · VPC mode → custom',
      ],
      metrics: { ranges: 2, freeIps: 10, hops: '1 global VPC', mode: { v: 'custom', tone: 'good' } },
      scene: scene(
        {
          vpc: zone(400, 190, 740, 290, 'Custom VPC: nimbus-vpc', { tone: 'blue', sub: 'roles/compute.networkAdmin' }),
          euSub: zone(210, 200, 330, 232, 'Subnet: europe-west1', { tone: 'teal', sub: '10.10.0.0/28' }),
          store: store(210, 148),
          chk: chk(210, 262),
          usSub: zone(600, 200, 310, 232, 'Subnet: us-central1', { tone: 'blue', sub: '10.20.0.0/24' }),
          fulfill: fulfill(600, 205, { tags: [tag('disjoint CIDRs', 'green')] }),
          planPanel: panel(400, 418, 'Disjoint custom IP plan', [
            '+ europe-west1 : 10.10.0.0/28 (12 usable IPs)',
            '+ us-central1  : 10.20.0.0/24 (252 usable IPs)',
            '+ on-prem pool : 10.100.0.0/16 kept free',
          ], { w: 515 }),
        },
        {
          sToC: link('store', 'chk', { fromSide: 'b', toSide: 't', label: 'local' }),
          cToF: link('chk', 'fulfill', { fromSide: 'r', toSide: 'l', label: 'clean route' }),
        },
        [
          { path: ['sToC', 'cToF'], kind: 'http', bounce: true, back: 'ack', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'IP full',
      chapter: 'problem',
      title: 'A tight /28 subnet exhausts free IPs during traffic spikes',
      body: [
        'The small <code>eu-subnet</code> now bites. <code>10.10.0.0/28</code> holds 16 addresses, and 4 are reserved. That leaves only 12 usable host IPs.',
        'For Black Friday, Nimbus Shop grows Storefront and Checkout from 2 VMs to 12, and every usable IP is taken. Creating VM 13 fails at once with <code>IP_SPACE_EXHAUSTED</code>: the subnet has no address left to give.',
      ],
      callout: { kind: 'warn', text: 'Tiny /28 or /29 subnets run out fast: every VM and every internal load balancer address takes one IP from the subnet.' },
      changes: [
        '+ 12 Active VMs, Scale Instance #13 & Why /28 ran dry',
        '− Storefront, Checkout API & Disjoint custom IP plan',
        '~ EU free IPs 10 → 0 · Network status → subnet full',
      ],
      metrics: { ranges: 2, freeIps: { v: 0, tone: 'bad' }, hops: { v: 'subnet full', tone: 'bad' }, mode: 'custom' },
      scene: scene(
        {
          vpc: zone(400, 190, 740, 290, 'Custom VPC: nimbus-vpc', { tone: 'blue' }),
          euSub: zone(210, 200, 330, 232, 'Subnet: europe-west1', { tone: 'red', sub: '10.10.0.0/28 (full!)' }),
          usedVms: box(210, 148, '12 Active VMs', { icon: 'service', tone: 'orange', sub: '12 / 12 usable IPs' }),
          newVm: box(210, 262, 'Scale Instance #13', { icon: 'alert', tone: 'red', state: 'down', sub: 'no free IP!' }),
          usSub: zone(600, 200, 310, 232, 'Subnet: us-central1', { tone: 'blue', sub: '10.20.0.0/24' }),
          fulfill: fulfill(600, 205),
          fullPanel: panel(400, 418, 'Why /28 ran dry', [
            '! 10.10.0.0/28 = 16 total - 4 reserved = 12 usable',
            '! 12 running instances leave 0 free addresses',
            '! VM 13 is refused: IP_SPACE_EXHAUSTED',
          ], { w: 530 }),
        },
        {
          cToF: link('usedVms', 'fulfill', { fromSide: 'r', toSide: 'l', label: 'existing ok' }),
          failIp: link('usedVms', 'newVm', { fromSide: 'b', toSide: 't', style: 'fail', label: '0 free' }),
        },
        [
          { path: ['failIp'], kind: 'fail', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Expand CIDR',
      chapter: 'solution',
      title: 'Expand a primary subnet range in place without downtime',
      body: [
        'Nimbus Shop does not need a new subnet. Google Cloud can widen a subnet’s primary range in place: running VMs keep their IPs, and traffic is not interrupted.',
        '<code>gcloud compute networks subnets expand-ip-range</code> with <code>--prefix-length=24</code> grows <code>eu-subnet</code> from <code>10.10.0.0/28</code> to <code>10.10.0.0/24</code>, which has 252 usable IPs. VM 13 starts. Now 13 IPs are in use and 239 are free.',
      ],
      callout: { kind: 'tip', text: 'The wider range must not overlap any other subnet in this VPC or in a network peered with it. The change can take a few minutes.' },
      changes: [
        '+ In-place primary CIDR expansion replaces failure panel',
        '− Why /28 ran dry removed · Scale Instance #13 now running',
        '~ EU free IPs 0 → 239 · Network status → widened to /24',
      ],
      metrics: { ranges: 2, freeIps: { v: 239, tone: 'good' }, hops: { v: 'widened to /24', tone: 'good' }, mode: 'custom' },
      scene: scene(
        {
          vpc: zone(400, 190, 740, 290, 'Custom VPC: nimbus-vpc', { tone: 'blue' }),
          euSub: zone(210, 200, 330, 232, 'Subnet: europe-west1', { tone: 'teal', sub: '10.10.0.0/24 (widened)' }),
          usedVms: box(210, 148, '12 Active VMs', { icon: 'service', tone: 'blue', sub: '10.10.0.2–.13' }),
          newVm: box(210, 262, 'Scale Instance #13', { icon: 'service', tone: 'green', sub: '10.10.0.14', tags: [tag('zero downtime', 'green')] }),
          usSub: zone(600, 200, 310, 232, 'Subnet: us-central1', { tone: 'blue', sub: '10.20.0.0/24' }),
          fulfill: fulfill(600, 205),
          expPanel: panel(400, 418, 'In-place primary CIDR expansion', [
            '+ 10.10.0.0/28 -> 10.10.0.0/24 : 252 usable IPs',
            '+ 252 usable - 13 in use = 239 free host IPs',
            '> subnets expand-ip-range eu-subnet --prefix-length=24',
            '# existing VMs keep IPs and live sessions',
          ], { w: 515 }),
        },
        {
          cToF: link('usedVms', 'fulfill', { fromSide: 'r', toSide: 'l', toShift: -12, label: 'healthy' }),
          nToF: link('newVm', 'fulfill', { fromSide: 'r', toSide: 'l', toShift: 12, tone: 'green', label: 'new VM online' }),
        },
        [
          { path: ['nToF'], kind: 'http', rate: 0.8 },
          { path: ['cToF'], kind: 'http', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'No shrink',
      chapter: 'tradeoff',
      title: 'Subnets expand forward cleanly, never shrink back down',
      body: [
        'Before reading on, predict: Nimbus Shop later widens <code>eu-subnet</code> again, to <code>10.10.0.0/22</code> (1,020 usable IPs). Can it shrink back to <code>/24</code> if that proves too big?',
        'No. A primary range can only grow, to a shorter prefix such as <code>/24</code> → <code>/22</code>, and an expansion cannot be undone. Getting a smaller range means deleting the VMs in the subnet and recreating it.',
      ],
      callout: { kind: 'warn', text: 'Size subnets thoughtfully (such as /22 or /20). You can widen later only while the neighbouring addresses are unused, and you can never reclaim space in place.' },
      changes: [
        '+ EU VM fleet & One-way subnet sizing rule',
        '− 12 Active VMs, Scale Instance #13 & In-place primary CIDR expansion',
        '~ EU free IPs 239 → 1007 · Network status → /22, no shrink',
      ],
      metrics: { ranges: 2, freeIps: 1007, hops: { v: '/22, no shrink', tone: 'warn' }, mode: 'custom' },
      scene: scene(
        {
          vpc: zone(400, 190, 740, 290, 'Custom VPC: nimbus-vpc', { tone: 'blue' }),
          euSub: zone(210, 200, 330, 232, 'Subnet: europe-west1', { tone: 'amber', sub: '10.10.0.0/22' }),
          fleet: box(210, 200, 'EU VM fleet', { icon: 'service', tone: 'blue', sub: '13 VMs · 1,007 IPs free', tags: [tag('cannot shrink!', 'amber')] }),
          usSub: zone(600, 200, 310, 232, 'Subnet: us-central1', { tone: 'blue', sub: '10.20.0.0/24' }),
          fulfill: fulfill(600, 205),
          lockPanel: panel(400, 418, 'One-way subnet sizing rule', [
            '+ /28 -> /24 -> /22 : allowed in place',
            '! /22 -> /24        : blocked (must delete & rebuild)',
            '# start balanced (/22 or /20) before peering VPCs',
          ], { w: 540 }),
        },
        {
          fToU: link('fleet', 'fulfill', { fromSide: 'r', toSide: 'l', label: 'still routed' }),
        },
        [{ path: ['fToU'], kind: 'http', bounce: true, back: 'ack', rate: 0.7 }],
      ),
    },
    {
      short: 'Alias IPs',
      chapter: 'technique',
      title: 'Secondary ranges and alias IPs give pods their own VPC addresses',
      body: [
        'Nimbus Shop plans to run Kubernetes (GKE, a later module) in <code>europe-west1</code>. Each node VM hosts many pods, small groups of containers, and every pod needs its own IP. Taking those from the primary range would drain it again.',
        'So <code>eu-subnet</code> gets two <span class="term">secondary ranges</span>: extra CIDR blocks on the same subnet, one for pods and one for Services. Each node receives a slice of the pod range as an <span class="term">alias IP range</span>. These are extra addresses on the node’s network interface, and the VPC routes them straight to that VM.',
      ],
      callout: { kind: 'insight', text: 'Pod IPs are real VPC addresses: other VMs reach pods without extra routes or NAT, and firewall rules can target the pod range. Service IPs work only inside the cluster.' },
      changes: [
        '+ Primary: Nodes, Secondary: Pods, Secondary: Services & Secondary ranges on eu-subnet',
        '− EU VM fleet & One-way subnet sizing rule',
        '~ IP ranges 2 → 4 · Network status → pod IPs routable',
      ],
      metrics: { ranges: { v: 4, tone: 'good' }, freeIps: 1007, hops: { v: 'pod IPs routable', tone: 'good' }, mode: 'custom' },
      scene: scene(
        {
          vpc: zone(400, 190, 740, 290, 'Custom VPC: nimbus-vpc', { tone: 'blue' }),
          euSub: zone(210, 196, 338, 250, 'Subnet: europe-west1', { tone: 'teal', sub: 'primary + 2 secondaries' }),
          priRange: box(210, 128, 'Primary: Nodes', { icon: 'broker', tone: 'blue', sub: '10.10.0.0/22' }),
          podRange: box(210, 202, 'Secondary: Pods', { icon: 'layers', tone: 'orange', sub: '10.40.0.0/16' }),
          svcRange: box(210, 276, 'Secondary: Services', { icon: 'split', tone: 'teal', sub: '10.41.0.0/20' }),
          usSub: zone(600, 196, 310, 250, 'Subnet: us-central1', { tone: 'blue', sub: '10.20.0.0/24' }),
          fulfill: fulfill(600, 202, { tags: [tag('routes to pods', 'green')] }),
          aliasPanel: panel(400, 418, 'Secondary ranges on eu-subnet', [
            '+ Primary   : 10.10.0.0/22 (VMs & nodes)',
            '+ Pods      : 10.40.0.0/16 (alias IPs per node)',
            '+ Services  : 10.41.0.0/20 (cluster-internal)',
          ], { w: 505 }),
        },
        {
          pToF: link('podRange', 'fulfill', { fromSide: 'r', toSide: 'l', label: 'pod IP, no NAT' }),
        },
        [{ path: ['pToF'], kind: 'http', bounce: true, back: 'ack', rate: 0.8 }],
      ),
    },
    {
      short: 'No ext IP',
      chapter: 'problem',
      title: 'Private VMs without external IPs fail to reach Google APIs',
      body: [
        'An Organization Policy from the previous lesson now denies external IPs, so Fulfillment VMs in <code>us-central1</code> have internal addresses only. A Fulfillment worker tries to archive shipping manifests to <code>storage.googleapis.com</code>.',
        'That name resolves to a public Google address. The VPC has a route to the internet, but its default internet gateway only serves VMs that have an external IP. The upload times out.',
      ],
      callout: { kind: 'warn', text: 'Removing external IPs shrinks the attack surface, but it also cuts VMs off from Google APIs until the subnet is told otherwise.' },
      changes: [
        '+ EU Checkout, Cloud Storage & Private VM blocked from Google APIs',
        '− Primary: Nodes, Secondary: Pods, Secondary: Services & Secondary ranges on eu-subnet (still there, off screen)',
        '~ Network status → no API path',
      ],
      metrics: { ranges: 4, freeIps: 1007, hops: { v: 'no API path', tone: 'bad' }, mode: 'custom' },
      scene: scene(
        {
          vpc: zone(298, 190, 540, 276, 'Custom VPC: nimbus-vpc', { tone: 'blue' }),
          euSub: zone(156, 196, 224, 210, 'europe-west1', { tone: 'teal', sub: '10.10.0.0/22' }),
          fleet: box(156, 200, 'EU Checkout', { icon: 'service', tone: 'blue', sub: '10.10.0.2' }),
          usSub: zone(434, 196, 240, 210, 'us-central1', { tone: 'red', sub: 'internal IPs only' }),
          fulfill: fulfill(434, 200, { sub: 'no external IP', tags: [tag('isolated', 'red')] }),
          gcs: box(700, 196, 'Cloud Storage', { icon: 'disk', tone: 'teal', sub: 'storage.googleapis.com' }),
          noPgaPanel: panel(400, 412, 'Private VM blocked from Google APIs', [
            '! constraints/compute.vmExternalIpAccess: deny all',
            '! Fulfillment holds only 10.20.0.2 (no external IP)',
            '! the internet gateway only serves external IPs',
          ], { w: 545 }),
        },
        {
          internal: link('fleet', 'fulfill', { fromSide: 'r', toSide: 'l', label: 'ok' }),
          blockedApi: link('fulfill', 'gcs', { fromSide: 'r', toSide: 'l', style: 'fail', label: 'times out' }),
        },
        [
          { path: ['internal'], kind: 'http', rate: 0.5 },
          { path: ['blockedApi'], kind: 'fail', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Private APIs',
      chapter: 'solution',
      title: 'Private Google Access routes API traffic inside Google’s network',
      body: [
        'Nimbus Shop turns on <span class="term">Private Google Access</span> (PGA) for <code>us-subnet</code>: a per-subnet setting that lets VMs with only internal IPs reach Google APIs. The packets stay on Google’s network.',
        'Nothing else changes: <code>storage.googleapis.com</code> keeps its usual addresses, and the default route now carries the call. Optionally, private DNS can pin API names to a fixed address block. <code>private.googleapis.com</code> serves most Google APIs. <code>restricted.googleapis.com</code> serves only the APIs that VPC Service Controls, a later module, can protect.',
      ],
      callout: { kind: 'insight', text: 'Fulfillment keeps zero external IPs. The setting changes nothing for VMs that do have an external IP.' },
      changes: [
        '+ Private Google Access on us-subnet replaces failure panel',
        '− Private VM blocked from Google APIs removed',
        '~ us-central1 subnet: PGA on · Cloud Storage reached over Google’s network',
        '~ Network status → private API path',
      ],
      metrics: { ranges: 4, freeIps: 1007, hops: { v: 'private API path', tone: 'good' }, mode: 'custom' },
      scene: scene(
        {
          vpc: zone(298, 190, 540, 276, 'Custom VPC: nimbus-vpc', { tone: 'blue' }),
          euSub: zone(156, 196, 224, 210, 'europe-west1', { tone: 'teal', sub: '10.10.0.0/22' }),
          fleet: box(156, 200, 'EU Checkout', { icon: 'service', tone: 'blue', sub: '10.10.0.2' }),
          usSub: zone(434, 196, 240, 210, 'us-central1', { tone: 'blue', sub: 'PGA on' }),
          fulfill: fulfill(434, 200, { sub: 'no external IP', tags: [tag('PGA on', 'green')] }),
          gcs: box(700, 196, 'Cloud Storage', { icon: 'disk', tone: 'teal', sub: 'storage.googleapis.com', tags: [tag('zero internet', 'green')] }),
          pgaPanel: panel(400, 412, 'Private Google Access on us-subnet', [
            '> subnets update us-subnet --enable-private-ip-google-access',
            '+ default API names work as they are: no DNS change',
            '# optional fixed VIPs, set up with private DNS:',
            '+ private.googleapis.com    : 199.36.153.8/30 (most Google APIs)',
            '+ restricted.googleapis.com : 199.36.153.4/30 (VPC-SC APIs only)',
          ], { w: 590 }),
        },
        {
          internal: link('fleet', 'fulfill', { fromSide: 'r', toSide: 'l', label: 'ok' }),
          pgaPath: link('fulfill', 'gcs', { fromSide: 'r', toSide: 'l', tone: 'green', label: 'PGA' }),
        },
        [
          { path: ['internal'], kind: 'http', rate: 0.5 },
          { path: ['pgaPath'], kind: 'token', bounce: true, back: 'ack', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap',
      body: [
        `<ul class="takeaways">
          <li>A GCP <b>VPC network</b> is global while its <b>subnets</b> are regional; subnets in one VPC route privately without peering.</li>
          <li>Use <b>custom-mode VPCs</b> instead of <b>auto-mode</b> so overlapping <code>10.128.0.0/9</code> ranges never break peering or hybrid links.</li>
          <li>Every primary IPv4 range loses four addresses, can be widened in place without downtime, and can never shrink.</li>
          <li>A subnet’s <b>secondary ranges</b> hold pod and Service addresses; nodes get pod IPs as <b>alias IP ranges</b>, so node IPs are not used up.</li>
          <li><b>Private Google Access</b>, a per-subnet setting, lets internal-only VMs reach Google APIs over Google’s network, with no DNS change.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Firewalls, Routes & Cloud NAT</b>. Controlling packet flow, IAP tunnels without public IPs, and outbound NAT.' },
      metrics: { ranges: 4, freeIps: 1007, hops: { v: 'private API path', tone: 'good' }, mode: 'custom' },
      scene: scene(
        {
          vpc: zone(298, 190, 540, 276, 'Custom VPC: nimbus-vpc', { tone: 'blue' }),
          euSub: zone(156, 196, 224, 210, 'europe-west1', { tone: 'teal', sub: '10.10.0.0/22' }),
          fleet: box(156, 200, 'EU Checkout', { icon: 'service', tone: 'blue', sub: '10.10.0.2' }),
          usSub: zone(434, 196, 240, 210, 'us-central1', { tone: 'blue', sub: 'PGA on' }),
          fulfill: fulfill(434, 200, { sub: 'no external IP', tags: [tag('PGA on', 'green')] }),
          gcs: box(700, 196, 'Cloud Storage', { icon: 'disk', tone: 'teal', sub: 'storage.googleapis.com', tags: [tag('zero internet', 'green')] }),
          pgaPanel: panel(400, 412, 'Private Google Access on us-subnet', [
            '> subnets update us-subnet --enable-private-ip-google-access',
            '+ default API names work as they are: no DNS change',
            '# optional fixed VIPs, set up with private DNS:',
            '+ private.googleapis.com    : 199.36.153.8/30 (most Google APIs)',
            '+ restricted.googleapis.com : 199.36.153.4/30 (VPC-SC APIs only)',
          ], { w: 590 }),
        },
        {
          internal: link('fleet', 'fulfill', { fromSide: 'r', toSide: 'l', label: 'ok' }),
          pgaPath: link('fulfill', 'gcs', { fromSide: 'r', toSide: 'l', tone: 'green', label: 'PGA' }),
        },
        [
          { path: ['internal'], kind: 'http', rate: 0.5 },
          { path: ['pgaPath'], kind: 'token', bounce: true, back: 'ack', rate: 0.9 },
        ],
      ),
    },
  ],
};
