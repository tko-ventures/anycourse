import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// The cast. Ids stay the same in every step: store, chk, ana, hostZ, and info (the panel under the diagram).
const store = (x, y, o = {}) => box(x, y, 'Storefront', { icon: 'cart', tone: 'orange', sub: 'store-vpc', ...o });
const chk = (x, y, o = {}) => box(x, y, 'Checkout', { icon: 'service', tone: 'blue', sub: '10.10.5.5', ...o });
const analytics = (x, y, o = {}) => box(x, y, 'Analytics', { icon: 'chart', tone: 'violet', sub: 'analytics-vpc', ...o });
const host = (x, y, w, h, o = {}) => zone(x, y, w, h, 'VPC: nimbus-vpc', { tone: 'blue', sub: 'subnets in 10.10.0.0/16', ...o });

// Steps 9 and 10 show the same scene: routes travel by BGP, packets through the tunnel or circuit.
const hybrid = () => scene(
  {
    hostZ: host(220, 186, 410, 224),
    chk: chk(102, 240),
    router: box(334, 136, 'Cloud Router', { icon: 'globe', tone: 'blue', sub: 'BGP: routes only' }),
    gw: box(334, 240, 'HA VPN gateway', { icon: 'lock', tone: 'blue', sub: 'or Interconnect' }),
    onPrem: zone(654, 186, 248, 224, 'On-prem warehouse', { tone: 'slate', sub: '10.100.0.0/16' }),
    whR: box(654, 136, 'Warehouse router', { icon: 'globe', tone: 'slate', sub: 'BGP peer' }),
    wh: box(654, 240, 'Warehouse ERP', { icon: 'truck', tone: 'teal', sub: '10.100.0.8' }),
    info: panel(400, 408, 'Routes by BGP, packets by tunnel or circuit', [
      '+ HA VPN       : IPsec tunnels over the internet',
      '+ Interconnect : private circuit, not over the internet',
      '# Cloud Router : BGP sessions only, forwards no packets',
    ], { w: 585 }),
  },
  {
    bgp: link('router', 'whR', { fromSide: 'r', toSide: 'l', heads: 'both', style: 'dashed', tone: 'amber', label: 'BGP session' }),
    toGw: link('chk', 'gw', { fromSide: 'r', toSide: 'l', label: 'to 10.100.0.8' }),
    tun: link('gw', 'wh', { fromSide: 'r', toSide: 'l', heads: 'both', tone: 'green', label: 'tunnel or circuit' }),
  },
  [
    { path: ['bgp'], kind: 'token', bounce: true, back: 'token', rate: 0.5 },
    { path: ['toGw', 'tun'], kind: 'http', bounce: true, back: 'ack', rate: 0.8 },
  ],
);

export default {
  id: 'hybrid-networking',
  title: 'Shared VPC, Peering & Private Service Connect',
  summary: 'Share one VPC across projects, join networks by peering or Private Service Connect, and reach on-prem.',
  minutes: 11,
  level: 'intermediate',
  metrics: [
    { key: 'conflicts', label: 'CIDR conflicts', better: 'lower' },
    { key: 'transitive', label: 'Transitive?' },
    { key: 'hops', label: 'Private path' },
    { key: 'topology', label: 'Topology' },
  ],
  legend: [
    ['http', 'private traffic'],
    ['ack', 'reply'],
    ['token', 'BGP routes'],
    ['denied', 'peering refused'],
    ['fail', 'no private route'],
  ],
  goals: [
    { text: 'Why one VPC per project collides on ranges and drifts apart', step: 2 },
    { text: 'How Shared VPC lets one host project own the network for many projects', step: 3 },
    { text: 'Why VPC Network Peering is not transitive', step: 5 },
    { text: 'How private services access reaches Cloud SQL through a managed peering', step: 6 },
    { text: 'How Private Service Connect publishes one service across overlapping ranges', step: 8 },
    { text: 'How Cloud Router, HA VPN and Interconnect connect the on-prem warehouse', step: 9 },
  ],
  quiz: [
    {
      q: 'Nimbus Shop keeps Storefront, Checkout and Billing in three projects, for separate IAM and billing. NetOps wants one set of subnets and firewall rules for all three. Which design fits?',
      options: [
        'One VPC per project, joined by VPC Network Peering in a full mesh',
        'One project for all three teams, kept apart by network tags',
        'Shared VPC: one host project and three attached service projects',
      ],
      answer: 2,
      why: 'A Shared VPC host project owns the subnets, routes and firewall rules, while each service project keeps its own IAM and billing. A peering mesh still leaves three networks, each with its own firewall rules.',
    },
    {
      q: '<code>nimbus-vpc</code> peers with <code>analytics-vpc</code>, which peers with Partner BI. No ranges overlap. Can Checkout in <code>nimbus-vpc</code> reach Partner BI?',
      options: [
        'No: only directly peered networks can talk; it needs its own peering',
        'Yes: Analytics passes on the routes that it learned from Partner BI',
        'Yes, once Analytics allows the traffic in its own firewall rules',
      ],
      answer: 0,
      why: 'VPC Network Peering is not transitive: only directly peered networks can talk. <code>nimbus-vpc</code> never gets a route to Partner BI, and a firewall rule cannot create one.',
    },
    {
      q: 'Checkout reaches Cloud SQL from <code>nimbus-vpc</code> over private services access. <code>analytics-vpc</code> is peered with <code>nimbus-vpc</code>, and no ranges overlap. Why can an Analytics job not connect to the database’s internal IP?',
      options: [
        'A Cloud SQL instance accepts connections from one subnet only',
        'Private services access is a peering, and peering is not transitive',
        'The allocated range is visible only to VMs in the host project',
      ],
      answer: 1,
      why: 'Private services access is a VPC Network Peering that Google manages. Analytics → <code>nimbus-vpc</code> → Google’s service network is two peerings in a row, and traffic never crosses two.',
    },
    {
      q: 'Nimbus Shop buys a billing company whose subnets also use <code>10.10.0.0/16</code>. How can Checkout call the billing service privately without renumbering either network?',
      options: [
        'Publish it with Private Service Connect and call a local endpoint IP',
        'Peer the two VPCs and exchange only the routes that do not clash',
        'Use private services access with a new allocated range for billing',
      ],
      answer: 0,
      why: 'A Private Service Connect endpoint is an internal IP in Checkout’s own VPC, and addresses are translated on the way, so the two ranges never meet. A peering is refused as soon as any subnet ranges overlap, and private services access is a peering too.',
    },
    {
      q: 'The warehouse sends order data to <code>nimbus-vpc</code> all day, at several gigabits per second, and latency must not depend on the internet. Which design fits?',
      options: [
        'HA VPN tunnels, with Cloud Router exchanging routes by BGP',
        'VPC Network Peering between the warehouse and nimbus-vpc',
        'Dedicated Interconnect, with Cloud Router exchanging routes',
      ],
      answer: 2,
      why: 'A Dedicated Interconnect circuit carries 10 Gbps or more and does not cross the internet. HA VPN also gets its routes from Cloud Router, but its tunnels run over the internet. Peering joins VPC networks only.',
    },
  ],
  steps: [
    {
      short: 'Split VPCs',
      chapter: 'setup',
      title: 'Three projects, three VPCs',
      body: [
        'Nimbus Shop gives each team its own project to keep IAM and billing separate: <code>nimbus-store</code>, <code>nimbus-checkout</code> and, for Analytics, <code>nimbus-data</code>.',
        'A VPC network lives in one project. Each of these three has its own, so Storefront has no private route to Checkout: the only way across is the public internet.',
      ],
      callout: { kind: 'tip', text: 'Separate projects limit who can break what. They also leave three networks to run, and none of them can reach another privately.' },
      metrics: { conflicts: null, transitive: 'n/a', hops: 'none', topology: 'isolated VPCs' },
      scene: scene(
        {
          sProj: zone(176, 124, 294, 124, 'Project: nimbus-store', { tone: 'orange', sub: 'own VPC' }),
          store: store(176, 136),
          cProj: zone(176, 282, 294, 124, 'Project: nimbus-checkout', { tone: 'blue', sub: 'own VPC' }),
          chk: chk(176, 294, { sub: 'checkout-vpc' }),
          aProj: zone(620, 202, 274, 160, 'Project: nimbus-data', { tone: 'violet', sub: 'own VPC' }),
          ana: analytics(620, 212),
          info: panel(400, 414, 'Three projects, three networks', [
            '+ IAM and billing : separate for each team',
            '! networks        : separate too, no private path',
          ], { w: 540 }),
        },
        {
          noPath: link('store', 'chk', { fromSide: 'b', toSide: 't', style: 'fail', labelAt: 0.39, label: 'no private route' }),
        },
        [{ path: ['noPath'], kind: 'fail', rate: 0.7 }],
      ),
    },
    {
      short: 'Clash + drift',
      chapter: 'problem',
      title: 'Separate VPCs collide and drift',
      body: [
        'Each team chose its IP ranges alone. Storefront and Checkout both took <code>10.10.0.0/20</code>. Two networks with the same range cannot be joined privately: <code>10.10.0.5</code> would exist on both sides.',
        'NetOps also keeps three sets of firewall rules and three Cloud NAT gateways in step by hand. Analytics has already drifted.',
      ],
      callout: { kind: 'warn', text: 'One network per project means every firewall rule, NAT gateway and IP plan exists three times.' },
      changes: [
        '+ Ranges shown: Storefront and Checkout both use 10.10.0.0/20',
        '~ Analytics: firewall rules have drifted',
        '~ CIDR conflicts — → 1',
      ],
      metrics: { conflicts: { v: 1, tone: 'bad' }, transitive: 'n/a', hops: { v: 'none', tone: 'bad' }, topology: 'isolated VPCs' },
      scene: scene(
        {
          sProj: zone(180, 118, 310, 136, 'Project: nimbus-store', { tone: 'orange', sub: '10.10.0.0/20' }),
          store: store(180, 126, { tags: [tag('same range', 'red')] }),
          cProj: zone(180, 286, 310, 136, 'Project: nimbus-checkout', { tone: 'blue', sub: '10.10.0.0/20' }),
          chk: chk(180, 296, { sub: 'checkout-vpc', tags: [tag('same range', 'red')] }),
          aProj: zone(618, 202, 310, 160, 'Project: nimbus-data', { tone: 'amber', sub: '10.30.0.0/16' }),
          ana: analytics(618, 212, { tags: [tag('firewall drift', 'amber')] }),
          info: panel(400, 414, 'One VPC per project: what goes wrong', [
            '! store and checkout subnets: both 10.10.0.0/20',
            '! 3 firewall rule sets, 3 Cloud NAT gateways',
          ], { w: 560 }),
        },
        {
          noPath: link('store', 'chk', { fromSide: 'b', toSide: 't', style: 'fail', labelAt: 0.42, label: 'ranges overlap' }),
        },
        [{ path: ['noPath'], kind: 'fail', rate: 0.7 }],
      ),
    },
    {
      short: 'Shared VPC',
      chapter: 'solution',
      title: 'Shared VPC: one network, many projects',
      body: [
        'NetOps moves networking into one project, <code>nimbus-net-host</code>, and enables <span class="term">Shared VPC</span>, a way to share one VPC network with other projects. The <span class="term">host project</span>, <code>nimbus-net-host</code>, owns the shared network, its subnets, routes and firewall rules.',
        'Team projects attach as <span class="term">service projects</span>: their VMs stay in the team’s project and on its bill, but take internal IPs from a shared subnet.',
      ],
      callout: { kind: 'insight', text: 'Attaching projects takes <code>roles/compute.xpnAdmin</code> (Shared VPC Admin), granted on the organization or a folder.' },
      changes: [
        '+ Host project nimbus-net-host with two shared subnets',
        '− The three per-project VPCs · Analytics off screen for now',
        '~ CIDR conflicts 1 → 0 · Private path → same VPC · Topology → Shared VPC',
      ],
      metrics: { conflicts: { v: 0, tone: 'good' }, transitive: 'n/a', hops: { v: 'same VPC', tone: 'good' }, topology: { v: 'Shared VPC', tone: 'good' } },
      scene: scene(
        {
          hostZ: zone(400, 186, 750, 256, 'Host project: nimbus-net-host', { tone: 'blue', sub: 'owns nimbus-vpc and its firewall rules' }),
          subS: zone(196, 200, 290, 180, 'store-subnet', { tone: 'orange', sub: '10.10.4.0/24' }),
          store: store(196, 208, { sub: 'VM of nimbus-store' }),
          subC: zone(604, 200, 290, 180, 'checkout-subnet', { tone: 'blue', sub: '10.10.5.0/24' }),
          chk: chk(604, 208, { sub: 'VM of nimbus-checkout' }),
          info: panel(400, 408, 'Who owns what in a Shared VPC', [
            '+ host project     : VPC, subnets, routes, firewall, NAT',
            '+ service projects : VMs and GKE clusters, IAM, billing',
            '# a team can be limited to its own subnet',
          ], { w: 580 }),
        },
        {
          inVpc: link('store', 'chk', { fromSide: 'r', toSide: 'l', tone: 'green', label: 'internal IPs' }),
        },
        [{ path: ['inVpc'], kind: 'http', bounce: true, back: 'ack', rate: 0.9 }],
      ),
    },
    {
      short: 'VPC Peering',
      chapter: 'technique',
      title: 'Peering joins two separate VPCs',
      body: [
        'The Data team keeps Analytics in its own network, <code>analytics-vpc</code>. <span class="term">VPC Network Peering</span> joins two VPC networks: each learns the other’s subnet routes, and VMs talk over internal IPs.',
        'Each side creates its own half, and the peering turns active only when both match. It is refused if any subnet ranges overlap.',
      ],
      callout: { kind: 'tip', text: 'Peering shares routes, not firewall rules. Analytics still needs its own rule that allows ingress from <code>10.10.5.0/24</code>.' },
      changes: [
        '+ analytics-vpc (subnets in 10.30.0.0/16) peered with nimbus-vpc',
        '− Storefront and the two subnet outlines hidden',
        '~ Transitive? n/a → no · Private path → peering · Topology → VPC peering',
      ],
      metrics: { conflicts: 0, transitive: 'no', hops: 'peering', topology: 'VPC peering' },
      scene: scene(
        {
          hostZ: host(184, 186, 300, 224),
          chk: chk(184, 196),
          anaZ: zone(616, 186, 312, 224, 'VPC: analytics-vpc', { tone: 'violet', sub: 'subnets in 10.30.0.0/16' }),
          ana: analytics(616, 196, { sub: '10.30.0.8' }),
          info: panel(400, 408, 'VPC Network Peering rules', [
            '+ each side creates its half; both must match',
            '+ subnet ranges must not overlap',
            '# firewall rules stay separate on each side',
          ], { w: 540 }),
        },
        {
          peer: link('chk', 'ana', { fromSide: 'r', toSide: 'l', heads: 'both', tone: 'green', label: 'VPC Network Peering' }),
        },
        [{ path: ['peer'], kind: 'http', bounce: true, back: 'ack', rate: 0.8 }],
      ),
    },
    {
      short: 'No transit',
      chapter: 'problem',
      title: 'Peering is not transitive',
      body: [
        'Analytics also peers with a partner’s network, Partner BI (<code>10.60.0.0/16</code>). Checkout sends a request to Partner BI and expects Analytics to pass it on. The request never arrives.',
        'Peering is <span class="term">non-transitive</span>: only two networks that peer directly can talk. A peers with B, and B with C, yet A gets no route to C.',
      ],
      callout: { kind: 'warn', text: 'The fix is one more peering, A ↔ C. Joining every pair of 10 networks that way takes 45 peerings.' },
      changes: [
        '+ Partner BI (C), peered with Analytics only',
        '~ Private path → no route A → C · Topology → peering chain',
      ],
      metrics: { conflicts: 0, transitive: { v: 'no', tone: 'bad' }, hops: { v: 'no route A → C', tone: 'bad' }, topology: 'peering chain' },
      scene: scene(
        {
          hostZ: zone(124, 186, 230, 210, 'A: nimbus', { tone: 'blue', sub: 'subnets 10.10.0.0/16' }),
          chk: chk(124, 172),
          anaZ: zone(394, 186, 252, 210, 'B: analytics', { tone: 'violet', sub: 'subnets 10.30.0.0/16' }),
          ana: analytics(394, 224, { sub: '10.30.0.8' }),
          biZ: zone(670, 186, 258, 210, 'C: Partner BI', { tone: 'slate', sub: 'subnets 10.60.0.0/16' }),
          bi: box(670, 172, 'Partner BI', { icon: 'db', tone: 'slate', sub: '10.60.0.9', tags: [tag('no route from A', 'red')] }),
          info: panel(400, 408, 'Why A cannot reach C', [
            '+ A <-> B : peered, subnet routes exchanged',
            '+ B <-> C : peered, subnet routes exchanged',
            '! A  -> C : no peering, so no route',
          ], { w: 580 }),
        },
        {
          ab: link('chk', 'ana', { fromSide: 'r', toSide: 'l', heads: 'both', tone: 'green', label: 'peering' }),
          bc: link('ana', 'bi', { fromSide: 'r', toSide: 'l', heads: 'both', tone: 'green', label: 'peering' }),
          acBlk: link('chk', 'bi', { fromSide: 't', toSide: 't', style: 'fail', label: 'no route A → C' }),
        },
        [
          { path: ['ab'], kind: 'http', bounce: true, back: 'ack', rate: 0.6 },
          { path: ['acBlk'], kind: 'fail', rate: 1.0 },
        ],
      ),
    },
    {
      short: 'Managed DB',
      chapter: 'technique',
      title: 'Private services access: a peering Google manages',
      body: [
        'Checkout’s orders live in Cloud SQL. <span class="term">Private services access</span> (PSA) is a peering to the network where Google runs Cloud SQL, so the database needs no public IP.',
        'In the host project you reserve a range no subnet uses, such as <code>10.88.0.0/20</code>. A private connection, made through the Service Networking API (<code>servicenetworking.googleapis.com</code>), then peers Google’s network with <code>nimbus-vpc</code>.',
      ],
      callout: { kind: 'tip', text: 'Both peering rules apply: the range must not overlap anything, and Analytics cannot reach the database through <code>nimbus-vpc</code>.' },
      changes: [
        '+ Google service network with Cloud SQL at 10.88.0.3',
        '− analytics-vpc, Analytics and Partner BI hidden',
        '~ Private path → managed peering · Topology → PSA peering',
      ],
      metrics: { conflicts: 0, transitive: 'no', hops: 'managed peering', topology: 'PSA peering' },
      scene: scene(
        {
          hostZ: host(196, 186, 356, 224, { sub: 'PSA 10.88.0.0/20' }),
          chk: chk(196, 196),
          dbZ: zone(598, 186, 380, 224, 'Google service network', { tone: 'violet', sub: 'run by Google' }),
          db: box(598, 196, 'Cloud SQL: orders', { icon: 'db', tone: 'violet', sub: '10.88.0.3', tags: [tag('no public IP', 'green')] }),
          info: panel(400, 408, 'Private services access (PSA)', [
            '+ you reserve an unused range: 10.88.0.0/20',
            '+ Google peers its service network with your VPC',
            '# API: servicenetworking.googleapis.com',
          ], { w: 560 }),
        },
        {
          psa: link('chk', 'db', { fromSide: 'r', toSide: 'l', heads: 'both', tone: 'violet', label: 'managed peering' }),
        },
        [{ path: ['psa'], kind: 'http', bounce: true, back: 'ack', rate: 0.8 }],
      ),
    },
    {
      short: 'Peering wall',
      chapter: 'tradeoff',
      title: 'Where peering runs out',
      body: [
        'Nimbus Shop buys a billing company. Its subnets also use <code>10.10.0.0/16</code>, so a peering is refused, and renumbering a live network is slow and risky.',
        'Then, in this example, 30 partners each offer one service. A peering per partner would import every subnet route of 30 strangers, and each one counts against the quota of peerings per network.',
      ],
      callout: { kind: 'warn', text: 'Peering joins whole networks. Checkout needs one service from each partner, not their entire address space.' },
      changes: [
        '+ Acquired billing VPC (subnets in 10.10.0.0/16) and 30 partner VPCs',
        '− Google service network and Cloud SQL hidden',
        '~ CIDR conflicts 0 → 1 · Private path → refused · Topology → many peerings',
      ],
      metrics: { conflicts: { v: 1, tone: 'bad' }, transitive: 'no', hops: { v: 'refused', tone: 'bad' }, topology: { v: 'many peerings', tone: 'bad' } },
      scene: scene(
        {
          hostZ: host(174, 186, 290, 224),
          chk: chk(174, 196),
          acq: box(626, 126, 'Acquired billing VPC', { icon: 'card', tone: 'green', sub: 'subnets in 10.10.0.0/16', tags: [tag('same range', 'red')] }),
          saas: box(626, 262, 'Partner services', { icon: 'broker', tone: 'slate', sub: '30 separate VPCs', tags: [tag('30 peerings?', 'amber')] }),
          info: panel(400, 408, 'Three limits of peering', [
            '! overlap : 10.10.0.0/16 on both sides, refused',
            '! scale   : one peering per partner, quota per VPC',
            '! scope   : a peering imports every subnet route',
          ], { w: 560 }),
        },
        {
          b1: link('chk', 'acq', { fromSide: 'r', toSide: 'l', style: 'fail', fromShift: -10, label: 'peering refused' }),
          b2: link('chk', 'saas', { fromSide: 'r', toSide: 'l', style: 'dashed', tone: 'amber', fromShift: 10, label: 'one peering each' }),
        },
        [{ path: ['b1'], kind: 'denied', rate: 0.8 }],
      ),
    },
    {
      short: 'PSC',
      chapter: 'solution',
      title: 'Private Service Connect publishes one service',
      body: [
        '<span class="term">Private Service Connect</span> (PSC) connects a consumer to one service instead of joining two networks. The billing team publishes its internal load balancer as a <span class="term">service attachment</span>, the producer side of that one service.',
        'Nimbus Shop creates an <span class="term">endpoint</span>: an internal IP, <code>10.10.5.10</code>, in its own subnet. Checkout calls it, and Google translates addresses on the way (NAT). Neither side sees the other’s ranges, so both keep subnets in <code>10.10.0.0/16</code>.',
      ],
      callout: { kind: 'insight', text: 'Only the consumer opens connections, and only to that one service. The producer can require approval for each consumer project.' },
      changes: [
        '+ PSC endpoint 10.10.5.10 · Billing service behind a service attachment',
        '− Partner services hidden · Acquired billing VPC opens into a zone',
        '~ Private path → PSC endpoint · Topology → PSC',
      ],
      metrics: { conflicts: { v: 1, tone: 'bad' }, transitive: 'no', hops: { v: 'PSC endpoint', tone: 'good' }, topology: { v: 'PSC', tone: 'good' } },
      scene: scene(
        {
          hostZ: host(206, 186, 388, 224, { sub: 'consumer subnets · 10.10.0.0/16' }),
          chk: chk(96, 196),
          pscEp: box(316, 196, 'PSC endpoint', { icon: 'split', tone: 'blue', sub: '10.10.5.10' }),
          prodZ: zone(616, 186, 332, 224, 'VPC: acquired billing', { tone: 'green', sub: 'subnets · 10.10.0.0/16' }),
          svcAtt: box(616, 196, 'Billing service', { icon: 'card', tone: 'green', sub: 'service attachment', tags: [tag('NAT subnet', 'green')] }),
          info: panel(400, 408, 'Why the overlap no longer matters', [
            '+ Checkout calls a local address: 10.10.5.10',
            '+ the producer sees addresses from its NAT subnet',
            '# one-way: only the consumer opens connections',
          ], { w: 585 }),
        },
        {
          toEp: link('chk', 'pscEp', { fromSide: 'r', toSide: 'l', label: 'internal IP' }),
          toProd: link('pscEp', 'svcAtt', { fromSide: 'r', toSide: 'l', tone: 'green', label: 'PSC (NAT)' }),
        },
        [{ path: ['toEp', 'toProd'], kind: 'http', bounce: true, back: 'ack', rate: 0.9 }],
      ),
    },
    {
      short: 'Hybrid BGP',
      chapter: 'technique',
      title: 'Cloud Router trades routes with on-prem',
      body: [
        'Last, the warehouse network (<code>10.100.0.0/16</code>) must reach <code>nimbus-vpc</code>. <b>HA VPN</b> carries packets in encrypted IPsec tunnels over the internet. <b>Cloud Interconnect</b> is a private physical link: a dedicated circuit carries 10, 100 or 400 Gbps.',
        '<span class="term">Cloud Router</span> speaks BGP, the protocol routers use to announce reachable ranges, and it forwards no packets.',
      ],
      callout: { kind: 'tip', text: 'HA VPN has a 99.99% availability SLA with a tunnel on each of its two interfaces. Interconnect does not encrypt by default.' },
      changes: [
        '+ Cloud Router, HA VPN gateway and the on-prem warehouse with its router',
        '− PSC endpoint and the acquired billing VPC hidden',
        '~ CIDR conflicts 1 → 0 (billing overlap leaves the diagram) · Private path → VPN / Interconnect · Topology → hybrid',
      ],
      metrics: { conflicts: 0, transitive: 'no', hops: { v: 'VPN / Interconnect', tone: 'good' }, topology: 'hybrid' },
      scene: hybrid(),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap',
      body: [
        `<ul class="takeaways">
          <li><b>Shared VPC</b>: one <b>host project</b> owns the VPC, its subnets and firewall rules. <b>Service projects</b> run workloads in those subnets and keep their own IAM and billing.</li>
          <li><b>VPC Network Peering</b> joins two VPCs over internal IPs. It is refused when subnet ranges overlap, and it is <b>not transitive</b>.</li>
          <li><b>Private services access</b> (<code>servicenetworking.googleapis.com</code>) is a peering that Google manages, used to reach services such as Cloud SQL. The same two rules apply.</li>
          <li><b>Private Service Connect</b> gives the consumer an endpoint IP for one published service, with NAT in between, so it works across overlapping ranges and organizations.</li>
          <li><b>Cloud Router</b> exchanges routes with on-prem by BGP; <b>HA VPN</b> tunnels or a <b>Cloud Interconnect</b> circuit carry the packets.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Compute Engine, Disks & MIGs</b>. Virtual machines, their disks, and groups of VMs that scale and heal themselves.' },
      metrics: { conflicts: 0, transitive: 'no', hops: { v: 'VPN / Interconnect', tone: 'good' }, topology: 'hybrid' },
      scene: hybrid(),
    },
  ],
};
