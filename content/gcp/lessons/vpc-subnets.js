import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

const store = (x = 210, y = 148, o = {}) => box(x, y, 'Storefront', { icon: 'cart', tone: 'orange', sub: '10.10.0.2', ...o });
const chk = (x = 210, y = 262, o = {}) => box(x, y, 'Checkout API', { icon: 'service', tone: 'blue', sub: '10.10.0.3', ...o });
const fulfill = (x = 600, y = 205, o = {}) => box(x, y, 'Fulfillment', { icon: 'truck', tone: 'teal', sub: '10.20.0.2', ...o });

export default {
  id: 'vpc-subnets',
  title: 'Global VPC & Regional Subnets',
  summary: 'Connect regional subnets in one global VPC, avoid CIDR clashes, add Alias IPs, and call APIs privately.',
  minutes: 10,
  level: 'beginner',
  metrics: [
    { key: 'ranges', label: 'IP ranges', better: 'higher' },
    { key: 'freeIps', label: 'EU free IPs', better: 'higher' },
    { key: 'hops', label: 'Network hops' },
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
    { text: 'How secondary Alias IP ranges separate pod and service traffic', step: 7 },
    { text: 'How Private Google Access reaches Google APIs without public IPs', step: 9 },
  ],
  quiz: [
    {
      q: 'Nimbus Shop places Checkout in <code>europe-west1</code> and Fulfillment in <code>us-central1</code> inside one custom VPC. How do their packets travel?',
      options: [
        'Privately over Google internal routing without peering or VPNs',
        'Over public internet gateways between each region’s edge firewall',
        'Through a mandatory Cloud NAT gateway attached to every regional subnet',
      ],
      answer: 0,
      why: 'A GCP VPC network is global, while its subnets are regional. Subnets in the same VPC route to each other privately by default.',
    },
    {
      q: 'Why does Nimbus Shop avoid default auto-mode VPCs when linking multiple projects or on-prem warehouses?',
      options: [
        'Auto-mode networks block traffic between subnets in different regions',
        'Every auto-mode VPC reuses 10.128.0.0/9 and collides on peering',
        'Auto-mode subnets charge extra hourly fees for internal IP routing',
      ],
      answer: 1,
      why: 'Auto-mode VPCs allocate identical regional /20 ranges out of 10.128.0.0/9, causing IP overlaps during VPC peering or hybrid VPN links.',
    },
    {
      q: 'Checkout’s primary subnet <code>10.10.0.0/28</code> runs out of host addresses during a sale. What is the clean zero-downtime fix?',
      options: [
        'Shrink an unused neighboring subnet back down to donate free blocks',
        'Create a second overlapping /28 range with identical gateway addresses',
        'Expand the primary subnet range in place to /24 without VM restarts',
      ],
      answer: 2,
      why: 'GCP lets you widen an existing primary CIDR range in place without downtime as long as it stays non-overlapping; shrinking is never supported.',
    },
    {
      q: 'A private Fulfillment VM with zero external IP needs to upload receipts to Cloud Storage. Which subnet setting enables this?',
      options: [
        'Attaching a temporary public IP so Cloud Storage accepts HTTPS calls',
        'Enabling Private Google Access to route via Google internal VIPs',
        'Switching the project VPC back from custom mode into auto mode',
      ],
      answer: 1,
      why: 'Private Google Access lets internal-only VMs reach Google APIs over Google’s backbone via private.googleapis.com or restricted.googleapis.com.',
    },
  ],
  steps: [
    {
      short: 'Global VPC',
      chapter: 'setup',
      title: 'One global VPC connects regional subnets without manual peering',
      body: [
        'Nimbus Shop creates <code>nimbus-vpc</code> via <code>compute.googleapis.com</code>. A <span class="term">VPC network</span> is a global software-defined virtual private network spanning every Google Cloud region.',
        'Regional <span class="term">subnets</span> assign IP ranges per region across all zones. Here <code>eu-subnet</code> in Belgium and <code>us-subnet</code> in Iowa route natively.',
      ],
      callout: { kind: 'tip', text: 'Every primary IPv4 subnet reserves four addresses (.0, .1 gateway, second-to-last, .255), leaving 252 usable IPs in a /24.' },
      metrics: { ranges: 2, freeIps: 252, hops: '1 global VPC', mode: 'custom' },
      scene: scene(
        {
          vpc: zone(400, 190, 740, 290, 'Global VPC: nimbus-vpc', { tone: 'blue', sub: 'compute.googleapis.com' }),
          euSub: zone(210, 200, 330, 232, 'Subnet: europe-west1', { tone: 'teal', sub: '10.10.0.0/24' }),
          store: store(210, 148),
          chk: chk(210, 262),
          usSub: zone(600, 200, 310, 232, 'Subnet: us-central1', { tone: 'blue', sub: '10.20.0.0/24' }),
          fulfill: fulfill(600, 205, { tags: [tag('no peering needed', 'green')] }),
          info: panel(400, 418, 'Global VPC routing & reserved IPs', [
            '+ 10.10.0.0/24 <-> 10.20.0.0/24 : direct private fiber',
            '+ usable IPs per /24 : 256 - 4 reserved = 252 hosts',
            '# subnets span all zones in a region automatically',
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
        'Another team launches a partner project using an <span class="term">auto-mode VPC</span>, a default network that automatically creates one <code>/20</code> subnet per region inside <code>10.128.0.0/9</code>.',
        'Both networks assign identical <span class="term">CIDR ranges</span> (IPv4 address blocks such as <code>10.132.0.0/20</code> in Belgium). When Nimbus Shop connects them, routing fails completely.',
      ],
      callout: { kind: 'warn', text: 'Avoid auto-mode VPCs in production: identical 10.128.0.0/9 blocks prevent peering and collide with on-prem ranges.' },
      changes: [
        '+ Auto VPC: partner-vpc, On-Prem / Auto VPC 2 & Why auto-mode VPCs collide',
        '− Global VPC: nimbus-vpc, Subnet: europe-west1 & Subnet: us-central1 hidden',
        '− Storefront, Checkout API, Fulfillment & Global VPC routing & reserved IPs hidden',
        '~ EU free IPs 252 → 0 · Network hops → CIDR clash! · VPC mode → auto (10.128/9)',
      ],
      metrics: { ranges: 2, freeIps: { v: 0, tone: 'bad' }, hops: { v: 'CIDR clash!', tone: 'bad' }, mode: { v: 'auto (10.128/9)', tone: 'warn' } },
      scene: scene(
        {
          autoA: zone(185, 190, 310, 232, 'Auto VPC: partner-vpc', { tone: 'red', sub: '10.128.0.0/9' }),
          autoSubA: box(185, 200, 'eu auto subnet', { icon: 'layers', tone: 'red', sub: '10.132.0.0/20', tags: [tag('same IP block!', 'red')] }),
          autoB: zone(615, 190, 310, 232, 'On-Prem / Auto VPC 2', { tone: 'red', sub: '10.128.0.0/9' }),
          autoSubB: box(615, 200, 'Warehouse LAN', { icon: 'layers', tone: 'red', sub: '10.132.0.0/20', tags: [tag('overlap!', 'red')] }),
          clashPanel: panel(400, 412, 'Why auto-mode VPCs collide', [
            '! both sides own 10.132.0.0/20 (from 10.128.0.0/9)',
            '! peering & hybrid VPN reject overlapping IP blocks',
            '# fix: plan disjoint custom blocks per environment',
          ], { w: 540 }),
        },
        {
          clash: link('autoSubA', 'autoSubB', { style: 'fail', label: 'overlap blocked' }),
        },
        [{ path: ['clash'], kind: 'denied', rate: 0.9 }],
      ),
    },
    {
      short: 'Custom mode',
      chapter: 'solution',
      title: 'Custom-mode VPCs reserve clean non-overlapping ranges',
      body: [
        'A network admin with <code>roles/compute.networkAdmin</code> creates a <span class="term">custom-mode VPC</span>, a network where you allocate exact regional IP blocks manually.',
        'Nimbus Shop assigns <code>10.10.0.0/24</code> to Europe, <code>10.20.0.0/24</code> to the US, and keeps <code>10.100.0.0/16</code> free for on-prem. Every route stays unambiguous.',
      ],
      callout: { kind: 'insight', text: 'Plan a central IP address spreadsheet before creating production VPCs so regions, clouds and offices never overlap.' },
      changes: [
        '+ Custom VPC: nimbus-vpc, Subnet: europe-west1, Subnet: us-central1 & Disjoint custom IP plan',
        '− Auto VPC: partner-vpc, eu auto subnet, On-Prem / Auto VPC 2, Warehouse LAN & Why auto-mode VPCs collide',
        '~ EU free IPs 0 → 252 · Network hops → 1 global VPC · VPC mode → custom',
      ],
      metrics: { ranges: 2, freeIps: { v: 252, tone: 'good' }, hops: '1 global VPC', mode: { v: 'custom', tone: 'good' } },
      scene: scene(
        {
          vpc: zone(400, 190, 740, 290, 'Custom VPC: nimbus-vpc', { tone: 'blue', sub: 'roles/compute.networkAdmin' }),
          euSub: zone(210, 200, 330, 232, 'Subnet: europe-west1', { tone: 'teal', sub: '10.10.0.0/24' }),
          store: store(210, 148),
          chk: chk(210, 262),
          usSub: zone(600, 200, 310, 232, 'Subnet: us-central1', { tone: 'blue', sub: '10.20.0.0/24' }),
          fulfill: fulfill(600, 205, { tags: [tag('disjoint CIDRs', 'green')] }),
          planPanel: panel(400, 418, 'Disjoint custom IP plan', [
            '+ europe-west1 : 10.10.0.0/24 (252 usable IPs)',
            '+ us-central1  : 10.20.0.0/24 (252 usable IPs)',
            '+ on-prem pool : 10.100.0.0/16 reserved cleanly',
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
        'To save address space, someone sized <code>eu-subnet</code> too tightly at <code>10.10.0.0/28</code>: 16 addresses minus 4 reserved leaves only 12 usable host IPs.',
        'All 12 IPs fill up across Storefront and Checkout. When Black Friday tries to launch a 13th backend instance, provisioning fails immediately.',
      ],
      callout: { kind: 'warn', text: 'Tiny /28 or /29 subnets run out fast once load balancers, health proxies or autoscalers claim addresses.' },
      changes: [
        '+ 12 Active VMs, Scale Instance #13 & Why /28 ran dry',
        '− Storefront, Checkout API & Disjoint custom IP plan',
        '~ EU free IPs 252 → 0 · Network hops → scale blocked · VPC mode → custom (/28)',
      ],
      metrics: { ranges: 2, freeIps: { v: 0, tone: 'bad' }, hops: { v: 'scale blocked', tone: 'bad' }, mode: 'custom (/28)' },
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
        'Instead of draining VMs into a brand-new subnet, GCP lets you widen a primary subnet range in place without restarting running workloads.',
        'Nimbus Shop expands <code>eu-subnet</code> from <code>10.10.0.0/28</code> to <code>10.10.0.0/24</code> (252 usable IPs minus 12 running = 240 free). Scaling resumes instantly.',
      ],
      callout: { kind: 'tip', text: 'In-place subnet expansion keeps existing VM IPs and active TCP connections untouched.' },
      changes: [
        '+ In-place primary CIDR expansion replaces failure panel',
        '− Why /28 ran dry removed · Scale Instance #13 now running',
        '~ EU free IPs 0 → 240 · Network hops → 1 global VPC · VPC mode → expanded /24',
      ],
      metrics: { ranges: 2, freeIps: { v: 240, tone: 'good' }, hops: '1 global VPC', mode: { v: 'expanded /24', tone: 'good' } },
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
            '+ 252 usable - 12 active = 240 free host IPs',
            '# existing VMs keep IPs and live sessions',
          ], { w: 515 }),
        },
        {
          cToF: link('usedVms', 'fulfill', { fromSide: 'r', toSide: 'l', label: 'healthy' }),
          nToF: link('newVm', 'fulfill', { fromSide: 'r', toSide: 'l', tone: 'green', label: 'new VM online' }),
        },
        [
          { path: ['nToF'], kind: 'ack', rate: 0.8 },
          { path: ['cToF'], kind: 'http', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'No shrink',
      chapter: 'tradeoff',
      title: 'Subnets expand forward cleanly, never shrink back down',
      body: [
        'Before reading on, predict: after widening <code>eu-subnet</code> to <code>10.10.0.0/22</code> (1,020 usable IPs), can you shrink it back to <code>/24</code> later?',
        'No. GCP subnets can only expand to a larger mask; shrinking or renaming a prefix requires deleting every resource inside and recreating the subnet.',
      ],
      callout: { kind: 'warn', text: 'Size subnets thoughtfully (such as /22 or /20): you can widen later, but never reclaim over-allocated space in place.' },
      changes: [
        '+ EU Checkout Fleet & One-way subnet sizing rule',
        '− 12 Active VMs, Scale Instance #13 & In-place primary CIDR expansion',
        '~ EU free IPs 240 → 1008 · VPC mode → locked /22',
      ],
      metrics: { ranges: 2, freeIps: 1008, hops: '1 global VPC', mode: { v: 'locked /22', tone: 'warn' } },
      scene: scene(
        {
          vpc: zone(400, 190, 740, 290, 'Custom VPC: nimbus-vpc', { tone: 'blue' }),
          euSub: zone(210, 200, 330, 232, 'Subnet: europe-west1', { tone: 'amber', sub: '10.10.0.0/22' }),
          fleet: box(210, 200, 'EU Checkout Fleet', { icon: 'service', tone: 'blue', sub: '1,008 free / 1,020', tags: [tag('cannot shrink!', 'amber')] }),
          usSub: zone(600, 200, 310, 232, 'Subnet: us-central1', { tone: 'blue', sub: '10.20.0.0/24' }),
          fulfill: fulfill(600, 205),
          lockPanel: panel(400, 418, 'One-way subnet sizing rule', [
            '+ /28 -> /24 -> /22 : allowed in place anytime',
            '! /22 -> /24        : blocked (must delete & rebuild)',
            '# start balanced (/22 or /20) before peering VPCs',
          ], { w: 540 }),
        },
        {
          fToU: link('fleet', 'fulfill', { fromSide: 'r', toSide: 'l', label: '10.10.0.0/22' }),
        },
        [{ path: ['fToU'], kind: 'http', bounce: true, back: 'ack', rate: 0.7 }],
      ),
    },
    {
      short: 'Alias IPs',
      chapter: 'technique',
      title: 'Secondary Alias IP ranges separate pod and service traffic',
      body: [
        'Nimbus Shop plans to run Kubernetes pods alongside VMs in <code>europe-west1</code> without burning primary VM addresses.',
        'Add secondary <span class="term">Alias IP ranges</span>, extra non-overlapping CIDR blocks attached to one subnet for container pods and services, making pods natively routable inside the VPC.',
      ],
      callout: { kind: 'insight', text: 'Alias IPs give every container pod a real VPC address, avoiding overlay NAT and letting firewalls filter pods directly.' },
      changes: [
        '+ Primary: Nodes, Alias: Pods, Alias: Services & VPC-native secondary Alias IP ranges',
        '− EU Checkout Fleet & One-way subnet sizing rule',
        '~ IP ranges 2 → 4 · Network hops → VPC-native · VPC mode → primary + alias',
      ],
      metrics: { ranges: { v: 4, tone: 'good' }, freeIps: 1008, hops: 'VPC-native', mode: { v: 'primary + alias', tone: 'good' } },
      scene: scene(
        {
          vpc: zone(400, 190, 740, 290, 'Custom VPC: nimbus-vpc', { tone: 'blue' }),
          euSub: zone(210, 196, 338, 250, 'Subnet: europe-west1', { tone: 'teal', sub: 'primary + 2 secondaries' }),
          priRange: box(210, 128, 'Primary: Nodes', { icon: 'broker', tone: 'blue', sub: '10.10.0.0/22' }),
          podRange: box(210, 202, 'Alias: Pods', { icon: 'layers', tone: 'orange', sub: '10.40.0.0/16' }),
          svcRange: box(210, 276, 'Alias: Services', { icon: 'split', tone: 'teal', sub: '10.41.0.0/20' }),
          usSub: zone(600, 196, 310, 250, 'Subnet: us-central1', { tone: 'blue', sub: '10.20.0.0/24' }),
          fulfill: fulfill(600, 202, { tags: [tag('routes to pods', 'green')] }),
          aliasPanel: panel(400, 418, 'VPC-native secondary Alias IP ranges', [
            '+ Primary   : 10.10.0.0/22 (VM & node hosts)',
            '+ Pods      : 10.40.0.0/16 (native pod IPs)',
            '+ Services  : 10.41.0.0/20 (ClusterIP block)',
          ], { w: 505 }),
        },
        {
          pToF: link('podRange', 'fulfill', { fromSide: 'r', toSide: 'l', label: 'native pod IP' }),
        },
        [{ path: ['pToF'], kind: 'http', bounce: true, back: 'ack', rate: 0.8 }],
      ),
    },
    {
      short: 'No ext IP',
      chapter: 'problem',
      title: 'Private VMs without external IPs fail to reach Google APIs',
      body: [
        'Org Policy strips public IPs from Fulfillment VMs in <code>us-central1</code>. Now a private Fulfillment worker tries to archive shipping manifests to <code>storage.googleapis.com</code>.',
        'Because the worker has only an internal IP and no internet route, outbound packets to Google’s public API endpoints drop silently.',
      ],
      callout: { kind: 'warn', text: 'Removing external VM IPs blocks internet-bound API calls unless the subnet enables an internal API route.' },
      changes: [
        '+ EU Checkout, Cloud Storage & Private VM blocked from Google APIs',
        '− Primary: Nodes, Alias: Pods, Alias: Services & VPC-native secondary Alias IP ranges',
        '~ IP ranges 4 → 2 · Network hops → no API path · VPC mode → private only',
      ],
      metrics: { ranges: 2, freeIps: 1008, hops: { v: 'no API path', tone: 'bad' }, mode: 'private only' },
      scene: scene(
        {
          vpc: zone(298, 190, 540, 276, 'Custom VPC: nimbus-vpc', { tone: 'blue' }),
          euSub: zone(156, 196, 224, 210, 'europe-west1', { tone: 'teal', sub: '10.10.0.0/22' }),
          fleet: box(156, 200, 'EU Checkout', { icon: 'service', tone: 'blue', sub: '10.10.0.2' }),
          usSub: zone(434, 196, 240, 210, 'us-central1', { tone: 'red', sub: 'PGA off · private' }),
          fulfill: fulfill(434, 200, { sub: 'no public IP', tags: [tag('isolated', 'red')] }),
          gcs: box(700, 196, 'Cloud Storage', { icon: 'disk', tone: 'teal', sub: 'storage.googleapis.com' }),
          noPgaPanel: panel(400, 412, 'Private VM blocked from Google APIs', [
            '! Fulfillment holds only 10.20.0.2 (no external IP)',
            '! default internet gateway drops packets with private src',
          ], { w: 545 }),
        },
        {
          internal: link('fleet', 'fulfill', { fromSide: 'r', toSide: 'l', label: 'ok' }),
          blockedApi: link('fulfill', 'gcs', { fromSide: 'r', toSide: 'l', style: 'fail', label: 'no ext IP' }),
        },
        [
          { path: ['internal'], kind: 'http', rate: 0.5 },
          { path: ['blockedApi'], kind: 'fail', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Private PGA',
      chapter: 'solution',
      title: 'Private Google Access routes API traffic inside Google’s network',
      body: [
        'Enable <span class="term">Private Google Access</span> on the subnet, a toggle allowing VMs with only private internal IPs to reach Google APIs over Google’s internal network.',
        'Point DNS to <code>private.googleapis.com</code> (<code>199.36.153.8/30</code>) for broad Google APIs, or <code>restricted.googleapis.com</code> (<code>199.36.153.4/30</code>) to permit only VPC Service Controls APIs.',
      ],
      callout: { kind: 'insight', text: 'Traffic stays off the public internet while Fulfillment keeps zero external IPs.' },
      changes: [
        '+ Private Google Access VIP options replaces failure panel',
        '− Private VM blocked from Google APIs removed',
        '~ Cloud Storage reached internally via Google VIP',
        '~ Network hops → internal VIP · VPC mode → PGA enabled',
      ],
      metrics: { ranges: 2, freeIps: 1008, hops: { v: 'internal VIP', tone: 'good' }, mode: { v: 'PGA enabled', tone: 'good' } },
      scene: scene(
        {
          vpc: zone(298, 190, 540, 276, 'Custom VPC: nimbus-vpc', { tone: 'blue' }),
          euSub: zone(156, 196, 224, 210, 'europe-west1', { tone: 'teal', sub: '10.10.0.0/22' }),
          fleet: box(156, 200, 'EU Checkout', { icon: 'service', tone: 'blue', sub: '10.10.0.2' }),
          usSub: zone(434, 196, 240, 210, 'us-central1', { tone: 'blue', sub: 'PGA enabled' }),
          fulfill: fulfill(434, 200, { sub: 'no public IP', tags: [tag('PGA on', 'green')] }),
          gcs: box(700, 196, 'Cloud Storage', { icon: 'disk', tone: 'teal', sub: 'internal VIP', tags: [tag('zero internet', 'green')] }),
          pgaPanel: panel(400, 412, 'Private Google Access VIP options', [
            '+ private.googleapis.com    : 199.36.153.8/30 (all Google APIs)',
            '+ restricted.googleapis.com : 199.36.153.4/30 (VPC-SC APIs only)',
            '# traffic traverses Google internal backbone only',
          ], { w: 590 }),
        },
        {
          internal: link('fleet', 'fulfill', { fromSide: 'r', toSide: 'l', label: 'ok' }),
          pgaPath: link('fulfill', 'gcs', { fromSide: 'r', toSide: 'l', tone: 'green', label: 'PGA VIP' }),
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
          <li>Every primary IPv4 subnet reserves four addresses, expands cleanly in place, and can never shrink after allocation.</li>
          <li>Secondary <b>Alias IP ranges</b> allocate VPC-native blocks for container pods and services without eating node IPs.</li>
          <li><b>Private Google Access</b> lets internal-only VMs reach Google APIs over <code>199.36.153.8/30</code> or <code>199.36.153.4/30</code>.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Firewalls, Routes & Cloud NAT</b>. Controlling packet flow, IAP tunnels without public IPs, and outbound NAT.' },
      metrics: { ranges: 2, freeIps: 1008, hops: { v: 'internal VIP', tone: 'good' }, mode: { v: 'PGA enabled', tone: 'good' } },
      scene: scene(
        {
          vpc: zone(298, 190, 540, 276, 'Custom VPC: nimbus-vpc', { tone: 'blue' }),
          euSub: zone(156, 196, 224, 210, 'europe-west1', { tone: 'teal', sub: '10.10.0.0/22' }),
          fleet: box(156, 200, 'EU Checkout', { icon: 'service', tone: 'blue', sub: '10.10.0.2' }),
          usSub: zone(434, 196, 240, 210, 'us-central1', { tone: 'blue', sub: 'PGA enabled' }),
          fulfill: fulfill(434, 200, { sub: 'no public IP', tags: [tag('PGA on', 'green')] }),
          gcs: box(700, 196, 'Cloud Storage', { icon: 'disk', tone: 'teal', sub: 'internal VIP', tags: [tag('zero internet', 'green')] }),
          pgaPanel: panel(400, 412, 'Private Google Access VIP options', [
            '+ private.googleapis.com    : 199.36.153.8/30 (all Google APIs)',
            '+ restricted.googleapis.com : 199.36.153.4/30 (VPC-SC APIs only)',
            '# traffic traverses Google internal backbone only',
          ], { w: 590 }),
        },
        {
          internal: link('fleet', 'fulfill', { fromSide: 'r', toSide: 'l', label: 'ok' }),
          pgaPath: link('fulfill', 'gcs', { fromSide: 'r', toSide: 'l', tone: 'green', label: 'PGA VIP' }),
        },
        [
          { path: ['internal'], kind: 'http', rate: 0.5 },
          { path: ['pgaPath'], kind: 'token', bounce: true, back: 'ack', rate: 0.9 },
        ],
      ),
    },
  ],
};
