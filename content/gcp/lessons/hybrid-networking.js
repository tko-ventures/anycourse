import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

const store = (x = 136, y = 128, o = {}) => box(x, y, 'Storefront Proj', { icon: 'cart', tone: 'orange', sub: 'nimbus-store', ...o });
const chk = (x = 136, y = 248, o = {}) => box(x, y, 'Checkout Proj', { icon: 'service', tone: 'blue', sub: 'nimbus-checkout', ...o });
const analytics = (x = 656, y = 188, o = {}) => box(x, y, 'Analytics VPC', { icon: 'chart', tone: 'teal', sub: '10.20.0.0/16', ...o });

export default {
  id: 'hybrid-networking',
  title: 'Shared VPC, Peering & Private Service Connect',
  summary: 'Share VPCs across projects, bypass peering limits with Private Service Connect, and bridge on-prem cleanly.',
  minutes: 11,
  level: 'intermediate',
  metrics: [
    { key: 'conflicts', label: 'CIDR conflicts', better: 'lower' },
    { key: 'transitive', label: 'Transitive?' },
    { key: 'hops', label: 'Private hops' },
    { key: 'topology', label: 'Topology' },
  ],
  legend: [
    ['http', 'private traffic'],
    ['ack', 'routed ok'],
    ['token', 'BGP / endpoint'],
    ['denied', 'CIDR / drift risk'],
    ['fail', 'blocked / no transit'],
  ],
  goals: [
    { text: 'Why separate project VPCs drift and collide across teams', step: 2 },
    { text: 'How Shared VPC centralizes subnets and firewalls across projects', step: 3 },
    { text: 'Why VPC Network Peering is non-transitive and forbids CIDR overlap', step: 5 },
    { text: 'How Private Service Access connects managed DBs privately', step: 6 },
    { text: 'How Private Service Connect avoids CIDR overlaps across orgs', step: 8 },
    { text: 'How Cloud Router pairs HA VPN or Interconnect with BGP on-prem', step: 9 },
  ],
  quiz: [
    {
      q: 'Nimbus Shop separates Storefront, Checkout and Billing into three GCP projects for IAM and billing isolation, while NetOps owns one central firewall policy. Which pattern fits best?',
      options: [
        'Merge all three teams back into one single project and shared default VPC',
        'Enable auto-mode VPCs in every project and bridge them over public IPs',
        'Use Shared VPC with one NetOps Host Project and three Service Projects',
      ],
      answer: 2,
      why: 'Shared VPC lets NetOps administer central VPCs, subnets and firewalls in a Host Project while teams keep separate IAM and billing in Service Projects.',
    },
    {
      q: '<code>nimbus-vpc</code> peers with <code>analytics-vpc</code>, and <code>analytics-vpc</code> peers with <code>partner-bi-vpc</code>. Can Checkout in <code>nimbus-vpc</code> reach Partner BI?',
      options: [
        'No: VPC Network Peering is strictly non-transitive across hops',
        'Yes: peered networks advertise transitive BGP routes by default',
        'Only when all three VPC networks reuse the exact same CIDR range',
      ],
      answer: 0,
      why: 'VPC Network Peering never forwards traffic across a middle peered VPC (non-transitive) and rejects any overlapping CIDR blocks.',
    },
    {
      q: 'Nimbus Shop acquires a billing partner whose VPC also uses <code>10.10.0.0/16</code>. How can Checkout call that service privately without renumbering either network?',
      options: [
        'Switch both networks to auto-mode VPCs so Google merges routes',
        'Expose the service via Private Service Connect to a local endpoint IP',
        'Create a VPC Network Peering link and ignore the IP range warning',
      ],
      answer: 1,
      why: 'Private Service Connect maps a local consumer VPC IP endpoint through NAT at the producer boundary, working cleanly even when VPC CIDRs overlap.',
    },
    {
      q: 'Which hybrid option links Nimbus Shop’s physical warehouse to GCP with dedicated 10 Gbps fiber, predictable latency and dynamic BGP routing?',
      options: [
        'VPC Network Peering over public internet endpoints without a router',
        'Identity-Aware Proxy TCP tunneling over 35.235.240.0/20 only',
        'Cloud Interconnect paired with Cloud Router exchanging BGP routes',
      ],
      answer: 2,
      why: 'Cloud Interconnect delivers dedicated physical fiber (10/100 Gbps), while Cloud Router exchanges BGP routes dynamically between on-prem and VPC.',
    },
  ],
  steps: [
    {
      short: 'Split VPCs',
      chapter: 'setup',
      title: 'Separate team projects create isolated islands of VPCs',
      body: [
        'To isolate IAM and billing, Nimbus Shop separates Storefront (<code>nimbus-store</code>), Checkout (<code>nimbus-checkout</code>), and Analytics (<code>nimbus-data</code>) into distinct projects.',
        'By default, each project gets its own standalone VPC. Storefront and Checkout have no internal route to reach each other privately.',
      ],
      callout: { kind: 'tip', text: 'Project separation cleanly isolates IAM blast radius, yet it leaves each team running an isolated network island.' },
      metrics: { conflicts: 0, transitive: 'n/a', hops: 'public only', topology: 'isolated VPCs' },
      scene: scene(
        {
          sProj: zone(176, 124, 294, 124, 'Project: nimbus-store', { tone: 'orange', sub: '10.10.0.0/20' }),
          store: store(176, 136),
          cProj: zone(176, 282, 294, 124, 'Project: nimbus-checkout', { tone: 'blue', sub: '10.10.0.0/20' }),
          chk: chk(176, 294),
          aProj: zone(620, 202, 274, 160, 'Project: nimbus-data', { tone: 'teal', sub: '10.20.0.0/16' }),
          ana: analytics(620, 212),
          isoPanel: panel(400, 414, 'Default multi-project network layout', [
            '+ Storefront & Checkout stay isolated in separate VPCs',
            '# internal IPs are private inside each project boundary',
          ], { w: 540 }),
        },
        {
          noPath: link('store', 'chk', { fromSide: 'b', toSide: 't', style: 'fail', label: 'no private route' }),
        },
        [{ path: ['noPath'], kind: 'fail', rate: 0.7 }],
      ),
    },
    {
      short: 'Drift risk',
      chapter: 'problem',
      title: 'Separate project VPCs drift firewalls and collide on CIDRs',
      body: [
        'Each app team configures its own VPC independently. Storefront and Checkout both pick <code>10.10.0.0/20</code>, creating IP collisions that block future private links.',
        'Worse, NetOps has to duplicate firewall rules, Cloud NAT, and VPN tunnels across every project, so policies quickly drift out of sync.',
      ],
      callout: { kind: 'warn', text: 'Duplicating VPCs per microservice project multiplies firewall drift, NAT costs and IP overlaps.' },
      changes: [
        '+ Why per-project VPCs fail at scale replaces layout panel',
        '− Default multi-project network layout removed',
        '~ Storefront & Checkout overlap on 10.10.0.0/20 · Analytics firewall drifts',
        '~ CIDR conflicts 0 → 2 · Private hops → blocked overlap · Topology → drift + clash',
      ],
      metrics: { conflicts: { v: 2, tone: 'bad' }, transitive: 'n/a', hops: { v: 'blocked overlap', tone: 'bad' }, topology: { v: 'drift + clash', tone: 'bad' } },
      scene: scene(
        {
          sProj: zone(180, 122, 310, 144, 'Project: nimbus-store', { tone: 'red', sub: '10.10.0.0/20' }),
          store: store(180, 132, { tags: [tag('10.10.0.0/20!', 'red')] }),
          cProj: zone(180, 280, 310, 144, 'Project: nimbus-checkout', { tone: 'red', sub: '10.10.0.0/20' }),
          chk: chk(180, 290, { tags: [tag('10.10.0.0/20!', 'red')] }),
          aProj: zone(618, 202, 310, 160, 'Project: nimbus-data', { tone: 'amber', sub: 'drifted rules' }),
          ana: analytics(618, 212, { tags: [tag('policy drift', 'amber')] }),
          driftPanel: panel(400, 414, 'Why per-project VPCs fail at scale', [
            '! Storefront & Checkout picked identical 10.10.0.0/20 CIDRs',
            '! NetOps maintains 3 separate firewalls & NATs',
          ], { w: 560 }),
        },
        {
          clash1: link('store', 'chk', { fromSide: 'b', toSide: 't', style: 'fail', label: 'IP clash' }),
          driftLink: link('store', 'ana', { fromSide: 'r', toSide: 'l', tone: 'red', label: 'drifted rules' }),
        },
        [
          { path: ['clash1'], kind: 'denied', rate: 0.9 },
          { path: ['driftLink'], kind: 'denied', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'Shared VPC',
      chapter: 'solution',
      title: 'Shared VPC centralizes subnets and firewalls across projects',
      body: [
        'Enable <span class="term">Shared VPC</span>, a multi-project architecture where one <span class="term">Host Project</span> owns the central VPC, subnets, routes, and firewalls.',
        'Admins holding <code>roles/compute.xpnAdmin</code> attach workload teams as <span class="term">Service Projects</span>, letting them deploy apps into central subnets with isolated IAM.',
      ],
      callout: { kind: 'insight', text: 'Shared VPC separates network administration (Host Project) from application deployment (Service Projects).' },
      changes: [
        '+ Host Project: nimbus-net-host, Shared Subnet: store, Shared Subnet: checkout, Storefront Svc, Checkout Svc & Shared VPC ownership split',
        '− Project: nimbus-store, Storefront Proj, Project: nimbus-checkout, Checkout Proj, Project: nimbus-data, Analytics VPC & Why per-project VPCs fail at scale',
        '~ CIDR conflicts 2 → 0 · Private hops → 1 shared VPC · Topology → Shared VPC',
      ],
      metrics: { conflicts: { v: 0, tone: 'good' }, transitive: 'n/a', hops: '1 shared VPC', topology: { v: 'Shared VPC', tone: 'good' } },
      scene: scene(
        {
          hostZ: zone(400, 186, 750, 256, 'Host Project: nimbus-net-host (roles/compute.xpnAdmin)', { tone: 'blue', sub: 'central VPC + firewalls' }),
          subS: zone(196, 200, 290, 180, 'Shared Subnet: store', { tone: 'orange', sub: '10.10.0.0/24' }),
          svcS: box(196, 208, 'Storefront Svc', { icon: 'cart', tone: 'orange', sub: 'Service Proj: store' }),
          subC: zone(604, 200, 290, 180, 'Shared Subnet: checkout', { tone: 'blue', sub: '10.10.1.0/24' }),
          svcC: box(604, 208, 'Checkout Svc', { icon: 'service', tone: 'blue', sub: 'Service Proj: checkout' }),
          shPanel: panel(400, 408, 'Shared VPC ownership split', [
            '+ NetOps (Host)    : VPC, subnets, routes, firewalls, NAT',
            '+ App Teams (Svc)  : VMs, Cloud Run, GKE inside shared subnets',
          ], { w: 580 }),
        },
        {
          inVpc: link('svcS', 'svcC', { fromSide: 'r', toSide: 'l', tone: 'green', label: 'same VPC fiber' }),
        },
        [{ path: ['inVpc'], kind: 'http', bounce: true, back: 'ack', rate: 0.9 }],
      ),
    },
    {
      short: 'VPC Peering',
      chapter: 'technique',
      title: 'VPC Network Peering links independent VPCs privately',
      body: [
        'Analytics stays in its own independent VPC managed by the Data team. Connect it to Nimbus Shop’s Host VPC via <span class="term">VPC Network Peering</span>, private RFC 1918 routing between two separate VPCs.',
        'Both sides must hold matching peering configs and strictly non-overlapping CIDRs (<code>10.10.0.0/16</code> ↔ <code>10.20.0.0/16</code>). Traffic flows privately over Google’s backbone.',
      ],
      callout: { kind: 'tip', text: 'VPC Peering keeps separate network admins in control of each VPC while routing internal IPs without public gateways.' },
      changes: [
        '+ Analytics VPC, Analytics Jobs & VPC Network Peering rules added',
        '− Shared Subnet: store, Shared Subnet: checkout, Storefront Svc & Shared VPC ownership split',
        '~ Transitive? → no · Private hops → 1 peer hop · Topology → VPC Peering',
      ],
      metrics: { conflicts: 0, transitive: 'no', hops: '1 peer hop', topology: 'VPC Peering' },
      scene: scene(
        {
          hostZ: zone(184, 186, 300, 224, 'Host VPC: nimbus-net-host', { tone: 'blue', sub: '10.10.0.0/16' }),
          svcC: box(184, 196, 'Checkout Svc', { icon: 'service', tone: 'blue', sub: '10.10.1.5' }),
          anaZ: zone(616, 186, 300, 224, 'Analytics VPC', { tone: 'teal', sub: '10.20.0.0/16' }),
          ana: box(616, 196, 'Analytics Jobs', { icon: 'chart', tone: 'teal', sub: '10.20.0.8' }),
          peerPanel: panel(400, 408, 'VPC Network Peering rules', [
            '+ both VPC admins accept peering (mutual consent)',
            '+ disjoint CIDRs: 10.10.0.0/16 <-> 10.20.0.0/16',
          ], { w: 540 }),
        },
        {
          peer: link('svcC', 'ana', { fromSide: 'r', toSide: 'l', heads: 'both', tone: 'green', label: 'VPC Peering' }),
        },
        [{ path: ['peer'], kind: 'http', bounce: true, back: 'ack', rate: 0.8 }],
      ),
    },
    {
      short: 'No transit',
      chapter: 'problem',
      title: 'VPC Peering is non-transitive and rejects CIDR overlap',
      body: [
        'Analytics now peers with Partner BI (<code>10.30.0.0/16</code>). Checkout tries to reach Partner BI through Analytics, and packets drop immediately.',
        'VPC Network Peering is <span class="term">non-transitive</span>: if A peers with B and B peers with C, A cannot route to C. Worse, if Partner Warehouse also uses <code>10.10.0.0/16</code>, direct peering fails too.',
      ],
      callout: { kind: 'warn', text: 'Full-mesh peering grows quadratically (N*(N-1)/2) and breaks whenever two teams share RFC 1918 ranges.' },
      changes: [
        '+ Partner BI (C), Partner BI & Two hard limits of VPC Network Peering added',
        '− VPC Network Peering rules removed',
        '~ CIDR conflicts 0 → 1 · Private hops → blocked transit · Topology → peering wall',
      ],
      metrics: { conflicts: { v: 1, tone: 'bad' }, transitive: { v: 'no', tone: 'bad' }, hops: { v: 'blocked transit', tone: 'bad' }, topology: 'peering wall' },
      scene: scene(
        {
          hostZ: zone(124, 186, 214, 210, 'Host VPC (A)', { tone: 'blue', sub: '10.10.0.0/16' }),
          svcC: box(124, 172, 'Checkout', { icon: 'service', tone: 'blue', sub: '10.10.1.5' }),
          anaZ: zone(394, 186, 214, 210, 'Analytics (B)', { tone: 'teal', sub: '10.20.0.0/16' }),
          ana: box(394, 224, 'Analytics', { icon: 'chart', tone: 'teal', sub: '10.20.0.8' }),
          biZ: zone(670, 186, 236, 210, 'Partner BI (C)', { tone: 'red', sub: '10.30 / 10.10?' }),
          bi: box(670, 172, 'Partner BI', { icon: 'db', tone: 'red', sub: 'unreachable' }),
          ntPanel: panel(400, 408, 'Two hard limits of VPC Network Peering', [
            '! non-transitive : A <-> B and B <-> C does NOT connect A <-> C',
            '! zero overlap   : 10.10.0.0/16 collisions block direct peering',
          ], { w: 580 }),
        },
        {
          ab: link('svcC', 'ana', { fromSide: 'r', toSide: 'l', tone: 'green', label: 'A<->B ok' }),
          bc: link('ana', 'bi', { fromSide: 'r', toSide: 'l', tone: 'teal', label: 'B<->C ok' }),
          acBlk: link('svcC', 'bi', { fromSide: 't', toSide: 't', style: 'fail', label: 'A->C blocked!' }),
        },
        [
          { path: ['ab'], kind: 'http', rate: 0.6 },
          { path: ['acBlk'], kind: 'fail', rate: 1.0 },
        ],
      ),
    },
    {
      short: 'PSA DBs',
      chapter: 'technique',
      title: 'Private Service Access wires managed databases via Google peering',
      body: [
        'Checkout needs private access to managed Cloud SQL without public IPs. <span class="term">Private Service Access</span> connects your VPC privately to Google-managed services via <code>servicenetworking.googleapis.com</code>.',
        'You allocate an internal range (such as <code>10.50.0.0/20</code>) inside your VPC, and Google establishes a managed peering link into Google’s producer VPC.',
      ],
      callout: { kind: 'tip', text: 'Because Private Service Access uses VPC peering underneath, reserve a dedicated CIDR range that does not overlap on-prem.' },
      changes: [
        '+ Google Producer VPC, Orders Cloud SQL & Private Service Access (PSA) for managed DBs added',
        '− Analytics (B), Analytics Jobs, Partner BI (C), Partner BI & Two hard limits of VPC Network Peering',
        '~ CIDR conflicts 1 → 0 · Transitive? → no (PSA) · Private hops → managed peer · Topology → PSA peering',
      ],
      metrics: { conflicts: { v: 0, tone: 'good' }, transitive: 'no (PSA)', hops: 'managed peer', topology: 'PSA peering' },
      scene: scene(
        {
          hostZ: zone(196, 186, 356, 224, 'Host VPC: nimbus-net-host', { tone: 'blue', sub: '10.10.0.0/16 + PSA /20' }),
          svcC: box(196, 196, 'Checkout', { icon: 'service', tone: 'blue', sub: '10.10.1.5' }),
          dbZ: zone(598, 186, 380, 224, 'Google Producer VPC', { tone: 'violet', sub: 'servicenetworking.googleapis.com' }),
          db: box(598, 196, 'Orders Cloud SQL', { icon: 'db', tone: 'violet', sub: '10.50.0.3 (private)', tags: [tag('no public IP', 'green')] }),
          psaPanel: panel(400, 408, 'Private Service Access (PSA) for managed DBs', [
            '+ allocates unused range (e.g. 10.50.0.0/20) in your VPC',
            '+ pairs via servicenetworking.googleapis.com peering',
          ], { w: 560 }),
        },
        {
          psa: link('svcC', 'db', { fromSide: 'r', toSide: 'l', tone: 'violet', label: 'PSA peer' }),
        },
        [{ path: ['psa'], kind: 'http', bounce: true, back: 'ack', rate: 0.8 }],
      ),
    },
    {
      short: 'Peer limit',
      chapter: 'tradeoff',
      title: 'Peering limits break down across dozens of SaaS and acquired VPCs',
      body: [
        'Nimbus Shop now integrates third-party SaaS vendors and newly acquired subsidiaries, each reusing <code>10.10.0.0/16</code>.',
        'VPC peering hits both hard limits at once: overlapping CIDRs cannot peer, and wiring dozens of consumer VPCs runs straight into peering group quotas.',
      ],
      callout: { kind: 'warn', text: 'When connecting across separate companies or overlapping address spaces, VPC peering becomes a dead end.' },
      changes: [
        '+ Acquired Billing VPC, Partner SaaS Fleet & Where peering & PSA hit scaling walls added',
        '− Google Producer VPC, Orders Cloud SQL & Private Service Access (PSA) for managed DBs removed',
        '~ CIDR conflicts 0 → 3 · Transitive? → no · Private hops → CIDR blocked · Topology → mesh limit',
      ],
      metrics: { conflicts: { v: 3, tone: 'bad' }, transitive: 'no', hops: { v: 'CIDR blocked', tone: 'bad' }, topology: { v: 'mesh limit', tone: 'bad' } },
      scene: scene(
        {
          hostZ: zone(174, 186, 290, 224, 'Host VPC: nimbus-net-host', { tone: 'blue', sub: '10.10.0.0/16' }),
          svcC: box(174, 196, 'Checkout', { icon: 'service', tone: 'blue', sub: 'needs SaaS & Billing' }),
          acq: box(626, 126, 'Acquired Billing VPC', { icon: 'card', tone: 'red', sub: '10.10.0.0/16 overlap!' }),
          saas: box(626, 252, 'Partner SaaS Fleet', { icon: 'broker', tone: 'red', sub: '50+ tenant VPCs' }),
          limPanel: panel(400, 408, 'Where peering & PSA hit scaling walls', [
            '! acquired companies reuse 10.10.0.0/16 (renumbering hurts)',
            '! peering quotas cap max connected VPCs per network',
          ], { w: 560 }),
        },
        {
          b1: link('svcC', 'acq', { fromSide: 'r', toSide: 'l', style: 'fail', label: '10.10 clash' }),
          b2: link('svcC', 'saas', { fromSide: 'r', toSide: 'l', style: 'fail', label: 'peer cap' }),
        },
        [
          { path: ['b1'], kind: 'denied', rate: 0.8 },
          { path: ['b2'], kind: 'fail', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Private PSC',
      chapter: 'solution',
      title: 'Private Service Connect resolves overlapping CIDRs cleanly',
      body: [
        'Deploy <span class="term">Private Service Connect</span> (PSC), unidirectional consumer-to-producer connectivity using a local VPC endpoint IP.',
        'Checkout sends traffic to a private IP inside its own subnet (<code>10.10.5.10</code>). PSC NATs the connection into the producer’s Service Attachment, even when both VPCs use <code>10.10.0.0/16</code>.',
      ],
      callout: { kind: 'insight', text: 'PSC requires zero CIDR coordination across teams, scales to hundreds of VPCs, and enforces strict consumer-initiated access.' },
      changes: [
        '+ Consumer VPC, PSC Endpoint, Producer VPC, Billing Service & Why Private Service Connect (PSC) scales cleanly added',
        '− Acquired Billing VPC, Partner SaaS Fleet & Where peering & PSA hit scaling walls removed',
        '~ CIDR conflicts 3 → 0 · Transitive? → scoped · Private hops → 1 PSC endpoint · Topology → Private PSC',
      ],
      metrics: { conflicts: { v: 0, tone: 'good' }, transitive: 'scoped', hops: { v: '1 PSC endpoint', tone: 'good' }, topology: { v: 'Private PSC', tone: 'good' } },
      scene: scene(
        {
          hostZ: zone(206, 186, 388, 224, 'Consumer VPC (10.10.0.0/16)', { tone: 'blue' }),
          svcC: box(96, 196, 'Checkout', { icon: 'service', tone: 'blue', sub: '10.10.1.5' }),
          pscEp: box(316, 196, 'PSC Endpoint', { icon: 'split', tone: 'blue', sub: '10.10.5.10' }),
          prodZ: zone(616, 186, 332, 224, 'Producer VPC (10.10.0.0/16)', { tone: 'green', sub: 'overlap allowed!' }),
          svcAtt: box(616, 196, 'Billing Service', { icon: 'card', tone: 'green', sub: 'Service Attachment', tags: [tag('NAT boundary', 'green')] }),
          pscPanel: panel(400, 408, 'Why Private Service Connect (PSC) scales cleanly', [
            '+ Consumer uses local IP (10.10.5.10); producer sees PSC NAT',
            '+ works across overlapping 10.10.0.0/16 VPCs & separate orgs',
            '# unidirectional: consumer opens connections, not producer',
          ], { w: 585 }),
        },
        {
          toEp: link('svcC', 'pscEp', { fromSide: 'r', toSide: 'l', label: 'local IP' }),
          toProd: link('pscEp', 'svcAtt', { fromSide: 'r', toSide: 'l', tone: 'green', label: 'PSC NAT' }),
        },
        [{ path: ['toEp', 'toProd'], kind: 'token', bounce: true, back: 'ack', rate: 0.9 }],
      ),
    },
    {
      short: 'Hybrid BGP',
      chapter: 'solution',
      title: 'Cloud Router pairs HA VPN or Interconnect for on-prem BGP',
      body: [
        'Finally, bridge Nimbus Shop’s warehouse (<code>10.100.0.0/16</code>) into the Host VPC using <span class="term">Cloud Router</span>, a BGP control plane under <code>networkconnectivity.googleapis.com</code> for dynamic routes.',
        'Choose encrypted <b>HA VPN</b> tunnels over the internet (99.99% SLA) for fast setup, or <b>Cloud Interconnect</b> fiber (10/100 Gbps) for high throughput and lower egress.',
      ],
      callout: { kind: 'tip', text: 'Cloud Router automates BGP route updates across HA VPN and Cloud Interconnect without editing static routes by hand.' },
      changes: [
        '+ Cloud Router, On-Prem Warehouse, Warehouse ERP & HA VPN vs Cloud Interconnect (+ Cloud Router BGP) added',
        '− PSC Endpoint, Producer VPC, Billing Service & Why Private Service Connect (PSC) scales cleanly removed',
        '~ Transitive? → BGP dynamic · Private hops → 1 hybrid BGP · Topology → Hybrid + PSC',
      ],
      metrics: { conflicts: 0, transitive: 'BGP dynamic', hops: { v: '1 hybrid BGP', tone: 'good' }, topology: 'Hybrid + PSC' },
      scene: scene(
        {
          hostZ: zone(220, 186, 410, 224, 'Host VPC: nimbus-net-host', { tone: 'blue', sub: '10.10.0.0/16' }),
          svcC: box(102, 196, 'Checkout', { icon: 'service', tone: 'blue', sub: '10.10.1.5' }),
          router: box(334, 196, 'Cloud Router', { icon: 'globe', tone: 'blue', sub: 'BGP dynamic routes' }),
          onPrem: zone(654, 186, 248, 224, 'On-Prem Warehouse', { tone: 'slate', sub: '10.100.0.0/16' }),
          wh: box(654, 196, 'Warehouse ERP', { icon: 'truck', tone: 'teal', sub: 'BGP peer', tags: [tag('HA VPN / Interconnect', 'green')] }),
          hybPanel: panel(400, 408, 'HA VPN vs Cloud Interconnect (+ Cloud Router BGP)', [
            '+ HA VPN       : encrypted IPsec over internet (99.99% SLA)',
            '+ Interconnect : dedicated 10/100 Gbps fiber, lower egress',
            '# networkconnectivity.googleapis.com tracks hybrid spokes',
          ], { w: 585 }),
        },
        {
          toCr: link('svcC', 'router', { fromSide: 'r', toSide: 'l', label: 'VPC route' }),
          toWh: link('router', 'wh', { fromSide: 'r', toSide: 'l', heads: 'both', tone: 'green', label: 'BGP link' }),
        },
        [{ path: ['toCr', 'toWh'], kind: 'token', bounce: true, back: 'ack', rate: 0.8 }],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap',
      body: [
        `<ul class="takeaways">
          <li><b>Shared VPC</b> lets NetOps own central subnets and firewalls in a <b>Host Project</b> while teams run workloads in <b>Service Projects</b>.</li>
          <li><b>VPC Network Peering</b> connects independent VPCs privately, yet is strictly <b>non-transitive</b> and forbids overlapping CIDRs.</li>
          <li><b>Private Service Access</b> (<code>servicenetworking.googleapis.com</code>) peers managed databases like Cloud SQL privately.</li>
          <li><b>Private Service Connect</b> uses local VPC endpoints and NAT so services connect cleanly across overlapping CIDRs and orgs.</li>
          <li><b>Cloud Router</b> exchanges BGP routes dynamically over <b>HA VPN</b> or dedicated <b>Cloud Interconnect</b> fiber.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Compute Engine, Disks & MIGs</b>. Virtual machines, replicated storage, and autoscaling groups.' },
      metrics: { conflicts: 0, transitive: 'BGP dynamic', hops: { v: '1 hybrid BGP', tone: 'good' }, topology: 'Hybrid + PSC' },
      scene: scene(
        {
          hostZ: zone(220, 186, 410, 224, 'Host VPC: nimbus-net-host', { tone: 'blue', sub: '10.10.0.0/16' }),
          svcC: box(102, 196, 'Checkout', { icon: 'service', tone: 'blue', sub: '10.10.1.5' }),
          router: box(334, 196, 'Cloud Router', { icon: 'globe', tone: 'blue', sub: 'BGP dynamic routes' }),
          onPrem: zone(654, 186, 248, 224, 'On-Prem Warehouse', { tone: 'slate', sub: '10.100.0.0/16' }),
          wh: box(654, 196, 'Warehouse ERP', { icon: 'truck', tone: 'teal', sub: 'BGP peer', tags: [tag('HA VPN / Interconnect', 'green')] }),
          hybPanel: panel(400, 408, 'HA VPN vs Cloud Interconnect (+ Cloud Router BGP)', [
            '+ HA VPN       : encrypted IPsec over internet (99.99% SLA)',
            '+ Interconnect : dedicated 10/100 Gbps fiber, lower egress',
            '# networkconnectivity.googleapis.com tracks hybrid spokes',
          ], { w: 585 }),
        },
        {
          toCr: link('svcC', 'router', { fromSide: 'r', toSide: 'l', label: 'VPC route' }),
          toWh: link('router', 'wh', { fromSide: 'r', toSide: 'l', heads: 'both', tone: 'green', label: 'BGP link' }),
        },
        [{ path: ['toCr', 'toWh'], kind: 'token', bounce: true, back: 'ack', rate: 0.8 }],
      ),
    },
  ],
};
