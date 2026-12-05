import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// The cast: Harbor Shop's Storefront, Checkout, Billing, Orders DB across node-1 and node-2,
// CNI datapath endpoints, CoreDNS (kube-dns in kube-system), checkout Service, and api.stripe.com.
const nodeZone = (x, y, w, h, name, o = {}) => zone(x, y, w, h, name, { tone: 'slate', ...o });
const storefront = (x, y, o = {}) => box(x, y, 'Storefront', { icon: 'cart', tone: 'orange', ...o });
const checkout = (x, y, o = {}) => box(x, y, 'Checkout', { icon: 'service', tone: 'blue', ...o });
const billing = (x, y, o = {}) => box(x, y, 'Billing', { icon: 'card', tone: 'green', ...o });
const ordersDb = (x, y, o = {}) => box(x, y, 'Orders DB', { icon: 'db', tone: 'violet', ...o });
const cniNode = (x, y, label, o = {}) => box(x, y, label, { icon: 'split', tone: 'blue', ...o });
const kubeSystem = (x, y, w, h, o = {}) => zone(x, y, w, h, 'kube-system', { tone: 'teal', sub: 'DNS', ...o });
const kubeDns = (x, y, o = {}) => box(x, y, 'CoreDNS', { icon: 'globe', tone: 'teal', sub: 'kube-dns · :53', ...o });
const checkoutSvc = (x, y, o = {}) => box(x, y, 'checkout Service', { icon: 'split', tone: 'blue', sub: 'VIP 10.96.42.10', ...o });

const dnsSceneBase = (extraNodes = {}, extraLinks = {}, overrides = {}) => ({
  nodes: {
    node1: nodeZone(98, 184, 176, 336, 'node-1', { sub: '10.244.1.0/24' }),
    storefront: storefront(98, 134, { sub: '10.244.1.5 · prod', h: 52, ...overrides.storefront }),
    kubeSystem: kubeSystem(292, 74, 188, 96),
    kubeDns: kubeDns(292, 86, { h: 48, ...overrides.kubeDns }),
    checkoutSvc: checkoutSvc(292, 244, { h: 52, ...overrides.checkoutSvc }),
    node2: nodeZone(492, 184, 180, 336, 'node-2', { sub: '10.244.2.0/24' }),
    checkout: checkout(492, 134, { sub: '10.244.2.19 · prod', h: 52, ...overrides.checkout }),
    billing: billing(492, 232, { sub: '10.244.2.7', h: 44, state: 'dim', ...overrides.billing }),
    ordersDb: ordersDb(492, 308, { sub: '10.244.2.12', h: 44, state: 'dim', ...overrides.ordersDb }),
    ...extraNodes,
  },
  links: {
    dnsQ: link('storefront', 'kubeDns', { fromSide: 't', toSide: 'l', label: 'DNS', tone: 'violet', ...overrides.dnsQ }),
    toSvc: link('storefront', 'checkoutSvc', { fromSide: 'b', toSide: 'l', label: '10.96.42.10', tone: 'blue', ...overrides.toSvc }),
    toPod: link('checkoutSvc', 'checkout', { fromSide: 'r', toSide: 'l', label: '10.244.2.19', tone: 'blue', mid: 0.5, ...overrides.toPod }),
    ...extraLinks,
  },
});

const step9Scene = scene(
  {
    node1: nodeZone(106, 186, 184, 336, 'node-1', { sub: 'VPC 10.0.1.0/24' }),
    storefront: storefront(106, 92, { sub: '10.0.1.15 · prod', h: 52 }),
    cni1: cniNode(106, 240, 'Native VPC/BGP', { tone: 'green', sub: 'CNI · 0 encap', h: 52 }),
    kubeSystem: kubeSystem(342, 74, 188, 96),
    kubeDns: kubeDns(342, 86, { h: 48 }),
    node2: nodeZone(626, 186, 316, 336, 'node-2', { sub: 'VPC 10.0.2.0/24' }),
    checkout: checkout(554, 92, { sub: '10.0.2.19 · prod', h: 52 }),
    cni2: cniNode(554, 240, 'Native VPC/BGP', { tone: 'green', sub: 'CNI · subnet IP', h: 52 }),
    billing: billing(710, 92, { sub: '10.0.2.7', h: 52, state: 'dim' }),
    ordersDb: ordersDb(710, 240, { sub: '10.0.2.12', h: 52, state: 'dim' }),
    tradePanel: panel(400, 428, 'Overlay vs native VPC / BGP CNI', [
      '> Overlay (VXLAN): portable, small MTU/encap tax',
      '+ Native VPC/BGP:  1 hop, full MTU, high throughput',
      '! VPC CNI catch:   Pods consume cloud subnet IPs',
    ], { w: 492 }),
  },
  {
    dnsQ: link('storefront', 'kubeDns', { fromSide: 'r', toSide: 'l', label: 'DNS', tone: 'violet', labelAt: 0.44 }),
    v1: link('storefront', 'cni1', { fromSide: 'b', toSide: 't', label: 'veth0', tone: 'green' }),
    direct: link('cni1', 'cni2', { fromSide: 'r', toSide: 'l', label: 'direct VPC / BGP (no encap)', tone: 'green' }),
    v2: link('cni2', 'checkout', { fromSide: 't', toSide: 'b', label: 'veth2', tone: 'green' }),
  },
  [
    { path: ['dnsQ'], kind: 'query', bounce: true, back: 'ack', rate: 0.7 },
    { path: ['v1', 'direct', 'v2'], kind: 'http', bounce: true, back: 'ack', rate: 1.2 },
  ],
);

export default {
  id: 'pod-networking-cni',
  title: 'Pod Networking, CNI & CoreDNS',
  summary: 'How every Pod gets a flat IP without NAT, how CNI routes across nodes, and how CoreDNS and ndots work.',
  minutes: 10,
  level: 'beginner',
  metrics: [
    { key: 'podIps', label: 'Pod IPs' },
    { key: 'dnsLookups', label: 'DNS lookups/req', better: 'lower' },
    { key: 'hops', label: 'East-west hops', better: 'lower' },
    { key: 'dnsMs', label: 'DNS latency', unit: 'ms', better: 'lower' },
  ],
  legend: [
    ['http', 'Pod HTTP traffic'],
    ['ack', 'response'],
    ['query', 'DNS query'],
    ['fail', 'failed / NXDOMAIN'],
  ],
  goals: [
    { text: 'Why every Pod gets a unique cluster IP without NAT', step: 1 },
    { text: 'How veth pairs and CNI plugins wire Pods on one node', step: 2 },
    { text: 'How overlay networks route Pod CIDRs across nodes', step: 3 },
    { text: 'How CoreDNS maps stable Service names to ClusterIPs', step: 5 },
    { text: 'How search domains resolve short Service names in /etc/resolv.conf', step: 6 },
    { text: 'Why default ndots: 5 amplifies external DNS queries and how to fix it', step: 7 },
  ],
  quiz: [
    {
      q: '<code>Storefront</code> caches <code>Checkout</code>’s Pod IP <code>10.244.2.4</code> in an env var. After a rollout replaces the <code>Checkout</code> Pod on <code>node-2</code>, requests start failing. Why?',
      options: [
        'CNI blocks cross-node Pod IPs once a rollout has started',
        'The new Checkout Pod got a fresh IP, so 10.244.2.4 is gone',
        'veth pairs drop TCP traffic until CoreDNS flushes its cache',
      ],
      answer: 1,
      why: 'Pod IPs are ephemeral: a replacement Pod gets a new IP from the CNI plugin (such as <code>10.244.2.19</code>). Only a container restart inside the same Pod keeps the old IP. Hardcoded Pod IPs quickly go stale, so clients should resolve a Service name through <code>CoreDNS</code> instead.',
    },
    {
      q: '<code>Storefront</code> in Namespace <code>prod</code> calls <code>http://checkout</code> without a namespace suffix. Why does CoreDNS still resolve it?',
      options: [
        'CNI rewrites HTTP host headers inside the veth pair automatically',
        'CoreDNS defaults every short hostname into the default Namespace',
        'Pod /etc/resolv.conf appends prod.svc.cluster.local first',
      ],
      answer: 2,
      why: 'Kubernetes configures <code>/etc/resolv.conf</code> with <code>search prod.svc.cluster.local svc.cluster.local cluster.local</code>. Because <code>checkout</code> has zero dots, the resolver tries the Pod’s own Namespace suffix first and matches immediately.',
    },
    {
      q: '<code>Checkout</code> calls external <code>api.stripe.com</code> and floods <code>CoreDNS</code> with <code>8</code> lookups per request (<code>A</code> + <code>AAAA</code>). What stops the extra lookups?',
      options: [
        'Append a trailing dot (api.stripe.com.) or set dnsConfig ndots: 2',
        'Set ndots: 5 so external hostnames skip all cluster search suffixes',
        'Remove prod.svc.cluster.local from CoreDNS so external calls stay fast',
      ],
      answer: 0,
      why: 'Under default <code>ndots: 5</code>, <code>api.stripe.com</code> (2 dots) walks all three search domains before querying the root. A trailing dot (<code>api.stripe.com.</code>) or Pod <code>dnsConfig</code> <code>ndots: 2</code> runs the root query immediately (<code>2</code> lookups).',
    },
    {
      q: 'Harbor Shop moves from a VXLAN overlay CNI to a native cloud VPC CNI. What new operational risk must the team plan for?',
      options: [
        'Same-node veth pairs stop forwarding traffic between containers',
        'Each Pod consumes a real cloud subnet IP, risking IP exhaustion',
        'CoreDNS stops resolving Services across different worker nodes',
      ],
      answer: 1,
      why: 'A native VPC CNI eliminates VXLAN encapsulation overhead and lowers east-west hops, at the cost of allocating every Pod IP directly from the cloud VPC subnet pool.',
    },
  ],
  steps: [
    {
      short: 'Flat network',
      chapter: 'setup',
      title: 'Every Pod gets a unique IP without NAT',
      body: [
        'Harbor Shop runs four Pods across two worker nodes. On <code>node-1</code>, <code>Storefront</code> sits at <code>10.244.1.5</code> beside <code>Checkout</code> at <code>10.244.1.9</code>. On <code>node-2</code>, <code>Billing</code> and <code>Orders DB</code> hold their own IPs.',
        'Kubernetes enforces a flat network rule: every Pod gets a cluster-unique IP, and any Pod can reach any other Pod IP directly without NAT.',
        'Because each Pod owns its own network namespace, containers bind ports like <code>8080</code> freely while <code>Storefront</code> connects straight to <code>10.244.1.9</code>.',
      ],
      callout: {
        kind: 'insight',
        text: 'Unlike bare <code>docker run</code> port mapping, Pods talk Pod-to-Pod directly without rewriting source or destination IP addresses.',
      },
      metrics: { podIps: 4, dnsLookups: null, hops: 1, dnsMs: null },
      scene: scene(
        {
          node1: nodeZone(200, 174, 348, 308, 'node-1', { sub: '10.244.1.0/24' }),
          storefront: storefront(200, 96, { sub: '10.244.1.5 · :8080', h: 54 }),
          checkout: checkout(200, 266, { sub: '10.244.1.9 · :8080', h: 54, tags: [tag('no NAT · direct IP', 'green')] }),
          node2: nodeZone(600, 174, 348, 308, 'node-2', { sub: '10.244.2.0/24' }),
          billing: billing(600, 96, { sub: '10.244.2.7 · :8080', h: 54 }),
          ordersDb: ordersDb(600, 266, { sub: '10.244.2.12 · :5432', h: 54 }),
          flatPanel: panel(400, 424, 'Kubernetes Pod networking invariants', [
            '+ 1 Pod = 1 cluster-unique IP (4 active)',
            '+ Pod-to-Pod packets travel without NAT',
            '# each node owns a Pod CIDR slice (/24)',
          ], { w: 436 }),
        },
        {
          sc: link('storefront', 'checkout', { fromSide: 'b', toSide: 't', label: '10.244.1.5 → .9', tone: 'blue' }),
          bo: link('billing', 'ordersDb', { fromSide: 'b', toSide: 't', label: '10.244.2.7 → .12', tone: 'violet' }),
        },
        [
          { path: ['sc'], kind: 'http', bounce: true, back: 'ack', rate: 1.2 },
          { path: ['bo'], kind: 'http', bounce: true, back: 'ack', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'Same-node',
      chapter: 'technique',
      title: 'veth pairs and CNI wire Pods on one node',
      body: [
        'A <span class="term">CNI</span> (Container Network Interface) plugin runs on every node to assign Pod IPs from that node’s subnet and wire traffic.',
        'To bridge each Pod’s network namespace into the host, CNI creates a <span class="term">veth</span> (virtual Ethernet) pair. One end sits inside the Pod as <code>eth0</code>, and the other plugs into the node’s CNI bridge or eBPF datapath.',
        'On <code>node-1</code>, packets leave <code>Storefront</code> across its <code>veth</code>, switch inside the CNI datapath, and reach <code>Checkout</code> in <code>1</code> hop.',
      ],
      callout: {
        kind: 'tip',
        text: 'Same-node traffic never leaves <code>node-1</code>’s kernel memory, so switching between <code>veth</code> pairs stays fast with minimal latency.',
      },
      changes: [
        '+ CNI bridge / eBPF datapath inside node-1',
        '~ Storefront and Checkout connected via veth pairs',
        '~ Billing and Orders DB dimmed on node-2',
        '+ Same-node veth + CNI wiring panel',
        '− Kubernetes Pod networking invariants panel',
      ],
      metrics: { podIps: 4, dnsLookups: null, hops: 1, dnsMs: null },
      scene: scene(
        {
          node1: nodeZone(200, 174, 348, 308, 'node-1', { sub: '10.244.1.0/24' }),
          storefront: storefront(200, 78, { sub: '10.244.1.5 · eth0', h: 50 }),
          cni1: cniNode(200, 182, 'CNI bridge / eBPF', { sub: 'node-1 root netns', h: 50 }),
          checkout: checkout(200, 286, { sub: '10.244.1.9 · eth0', h: 50 }),
          node2: nodeZone(600, 174, 348, 308, 'node-2', { sub: '10.244.2.0/24', state: 'dim' }),
          billing: billing(600, 96, { sub: '10.244.2.7 · :8080', h: 54, state: 'dim' }),
          ordersDb: ordersDb(600, 266, { sub: '10.244.2.12 · :5432', h: 54, state: 'dim' }),
          vethPanel: panel(400, 424, 'Same-node veth + CNI wiring', [
            '+ veth0: Storefront eth0 ↔ node-1 CNI',
            '+ veth1: node-1 CNI ↔ Checkout eth0',
            '# local kernel forward → 1 hop',
          ], { w: 436 }),
        },
        {
          v1: link('storefront', 'cni1', { fromSide: 'b', toSide: 't', label: 'veth0', tone: 'blue' }),
          v2: link('cni1', 'checkout', { fromSide: 'b', toSide: 't', label: 'veth1', tone: 'blue' }),
        },
        [{ path: ['v1', 'v2'], kind: 'http', bounce: true, back: 'ack', rate: 1.2 }],
      ),
    },
    {
      short: 'Cross-node',
      chapter: 'technique',
      title: 'Overlay networks route Pod CIDRs across nodes',
      body: [
        'Harbor Shop reschedules <code>Checkout</code> onto <code>node-2</code>, where the CNI plugin assigns it <code>10.244.2.4</code> from <code>node-2</code>’s <code>10.244.2.0/24</code> Pod range.',
        'Now CNI must carry packets from <code>10.244.1.5</code> to <code>10.244.2.4</code> across nodes. An <span class="term">overlay network</span> wraps Pod packets in outer VXLAN or Geneve UDP headers so physical switches only see node IPs.',
        'This lesson counts the tunnel’s encapsulate and decapsulate work as an extra hop: <code>2</code> hops here, versus <code>1</code> with native VPC or BGP routing.',
      ],
      callout: {
        kind: 'insight',
        text: 'Each node gets its own Pod IP slice (CIDR block), so routing tables stay tiny: one route per node instead of one per Pod.',
      },
      changes: [
        '~ Checkout moves to node-2 with IP 10.244.2.4',
        '+ CNI · node-2 tunnel endpoint',
        '~ CNI bridge / eBPF becomes CNI · node-1',
        '~ East-west hops 1 → 2',
        '+ Cross-node CNI overlay routing panel',
        '− Same-node veth + CNI wiring panel',
      ],
      metrics: { podIps: 4, dnsLookups: null, hops: 2, dnsMs: null },
      scene: scene(
        {
          node1: nodeZone(192, 174, 340, 308, 'node-1', { sub: '10.244.1.0/24' }),
          storefront: storefront(192, 92, { sub: '10.244.1.5 · eth0', h: 52 }),
          cni1: cniNode(192, 236, 'CNI · node-1', { sub: 'VXLAN / Geneve', h: 52 }),
          node2: nodeZone(590, 174, 376, 308, 'node-2', { sub: '10.244.2.0/24' }),
          checkout: checkout(500, 92, { sub: '10.244.2.4 · moved', h: 52 }),
          cni2: cniNode(500, 236, 'CNI · node-2', { sub: 'VXLAN / Geneve', h: 52 }),
          billing: billing(688, 92, { sub: '10.244.2.7', h: 52, state: 'dim' }),
          ordersDb: ordersDb(688, 236, { sub: '10.244.2.12', h: 52, state: 'dim' }),
          crossPanel: panel(400, 424, 'Cross-node CNI overlay routing', [
            '+ node-1 .1.0/24 ↔ node-2 .2.0/24',
            '> VXLAN/Geneve encap → 2 hops',
            '# native VPC / BGP routes direct → 1',
          ], { w: 436 }),
        },
        {
          v1: link('storefront', 'cni1', { fromSide: 'b', toSide: 't', label: 'veth0', tone: 'blue' }),
          tunnel: link('cni1', 'cni2', { fromSide: 'r', toSide: 'l', label: 'VXLAN tunnel', tone: 'blue' }),
          v2: link('cni2', 'checkout', { fromSide: 't', toSide: 'b', label: 'veth2', tone: 'blue' }),
        },
        [{ path: ['v1', 'tunnel', 'v2'], kind: 'http', bounce: true, back: 'ack', rate: 1.1 }],
      ),
    },
    {
      short: 'Stale Pod IP',
      chapter: 'problem',
      title: 'Hardcoded Pod IPs break when the Pod is replaced',
      body: [
        'To save setup time, <code>Storefront</code> hardcodes Checkout’s Pod IP (<code>10.244.2.4</code>) directly in an environment variable.',
        'Minutes later, a rollout replaces the <code>Checkout</code> Pod. The CNI plugin gives the new Pod a new IP: <code>10.244.2.19</code>.',
        'Packets from <code>Storefront</code> still target <code>10.244.2.4</code> and fail across the cluster, proving Pod IPs are too ephemeral for direct config.',
      ],
      callout: {
        kind: 'warn',
        text: 'Pod IPs belong to one Pod, not to the app. A container restart keeps the IP, but every replacement Pod (rollout, reschedule, eviction) gets a fresh one.',
      },
      changes: [
        '~ Replacement Checkout Pod receives new IP 10.244.2.19',
        '~ Storefront still sends packets to dead IP 10.244.2.4',
        '~ East-west hops 2 → —',
        '+ Ephemeral Pod IP failure panel',
        '− Cross-node CNI overlay routing panel',
      ],
      metrics: { podIps: 4, dnsLookups: null, hops: null, dnsMs: null },
      scene: scene(
        {
          node1: nodeZone(192, 174, 340, 308, 'node-1', { sub: '10.244.1.0/24' }),
          storefront: storefront(192, 92, { sub: '10.244.1.5 · dst .2.4', h: 52 }),
          cni1: cniNode(192, 236, 'CNI · node-1', { sub: 'routes to 10.244.2.4', h: 52 }),
          node2: nodeZone(590, 174, 376, 308, 'node-2', { sub: '10.244.2.0/24' }),
          checkout: checkout(500, 92, { sub: '10.244.2.19 · new IP', h: 52 }),
          cni2: cniNode(500, 236, 'CNI · node-2', { tone: 'red', sub: 'no Pod at .2.4', h: 52, tags: [tag('no Pod at .2.4', 'red')] }),
          billing: billing(688, 92, { sub: '10.244.2.7', h: 52, state: 'dim' }),
          ordersDb: ordersDb(688, 236, { sub: '10.244.2.12', h: 52, state: 'dim' }),
          stalePanel: panel(400, 424, 'Ephemeral Pod IP failure', [
            '! Storefront dials 10.244.2.4',
            '! new Checkout Pod at 10.244.2.19',
            '# never hardcode Pod IPs in configs',
          ], { w: 436 }),
        },
        {
          v1: link('storefront', 'cni1', { fromSide: 'b', toSide: 't', label: 'dst .2.4', tone: 'red' }),
          tunnel: link('cni1', 'cni2', { fromSide: 'r', toSide: 'l', label: 'VXLAN tunnel', tone: 'red' }),
          v2: link('cni2', 'checkout', { fromSide: 't', toSide: 'b', style: 'fail', label: '.2.4 unreachable' }),
        },
        [{ path: ['v1', 'tunnel', 'v2'], kind: 'fail', rate: 1.0 }],
      ),
    },
    {
      short: 'CoreDNS',
      chapter: 'solution',
      title: 'CoreDNS maps stable Service names to ClusterIPs',
      body: [
        'Kubernetes solves ephemeral Pod IPs with Services and <span class="term">CoreDNS</span>, the cluster’s DNS server running in <code>kube-system</code> behind the <code>kube-dns</code> Service.',
        'When Harbor Shop creates the <code>checkout</code> Service in Namespace <code>prod</code> (<code>10.96.42.10</code>), CoreDNS serves <code>checkout.prod.svc.cluster.local</code>.',
        '<code>Storefront</code> resolves that stable name via <code>kube-dns</code>, then routes across the overlay to whichever live <code>Checkout</code> Pod IP backs the Service.',
      ],
      callout: {
        kind: 'tip',
        text: 'CoreDNS watches <code>kube-apiserver</code> for Services; Pod IPs can rotate underneath without changing any client URL.',
      },
      changes: [
        '+ kube-system zone with CoreDNS (kube-dns Service)',
        '+ checkout Service (VIP 10.96.42.10)',
        '− CNI · node-1 and CNI · node-2 (zoomed to DNS)',
        '~ Pod IPs 4 → 5',
        '~ East-west hops — → 2',
        '+ CoreDNS Service name resolution panel',
        '− Ephemeral Pod IP failure panel',
      ],
      metrics: { podIps: 5, dnsLookups: null, hops: 2, dnsMs: null },
      scene: (() => {
        const base = dnsSceneBase({
          dnsPanel: panel(400, 428, 'CoreDNS Service name resolution', [
            '> query: checkout.prod.svc.cluster.local',
            '+ CoreDNS → 10.96.42.10 (ClusterIP)',
            '+ Service → 10.244.2.19 (live Pod IP)',
          ], { w: 460 }),
        });
        return scene(base.nodes, base.links, [
          { path: ['dnsQ'], kind: 'query', bounce: true, back: 'ack', rate: 0.7 },
          { path: ['toSvc', 'toPod'], kind: 'http', bounce: true, back: 'ack', rate: 1.1 },
        ]);
      })(),
    },
    {
      short: 'Search path',
      chapter: 'technique',
      title: 'Search domains turn short names into FQDNs',
      body: [
        'Inside <code>prod</code>, <code>Storefront</code> rarely writes the full cluster address. It simply calls <code>http://checkout</code>.',
        'Kubernetes fills each Pod’s <code>/etc/resolv.conf</code> with <span class="term">search domain</span> entries: <code>prod.svc.cluster.local</code>, <code>svc.cluster.local</code>, and <code>cluster.local</code>.',
        'The resolver tries the first suffix, <code>checkout.prod.svc.cluster.local</code>, and gets an instant match from CoreDNS. That costs <code>1 × 2 = 2</code> lookups (<code>A</code> and <code>AAAA</code>) and about <code>2 ms</code> (illustrative).',
      ],
      callout: {
        kind: 'tip',
        text: 'Same-Namespace lookups like <code>checkout</code> hit the very first suffix; cross-Namespace calls like <code>checkout.staging</code> hit the second.',
      },
      changes: [
        '~ Storefront resolves short name "checkout" via search domains',
        '~ DNS lookups/req — → 2',
        '~ DNS latency — → 2 ms',
        '+ /etc/resolv.conf in prod Pod panel',
        '− CoreDNS Service name resolution panel',
      ],
      metrics: { podIps: 5, dnsLookups: 2, hops: 2, dnsMs: 2 },
      scene: (() => {
        const base = dnsSceneBase(
          {
            resolvPanel: panel(400, 428, '/etc/resolv.conf in prod Pod', [
              '  nameserver 10.96.0.10',
              '  search prod.svc.cluster.local',
              '         svc.cluster.local cluster.local',
              '+ "checkout" hits suffix #1 (2 lookups)',
            ], { w: 460 }),
          },
          {},
          { dnsQ: { label: '2 queries', labelAt: 0.56 } },
        );
        return scene(base.nodes, base.links, [
          { path: ['dnsQ'], kind: 'query', bounce: true, back: 'ack', rate: 0.8 },
          { path: ['toSvc', 'toPod'], kind: 'http', bounce: true, back: 'ack', rate: 1.1 },
        ]);
      })(),
    },
    {
      short: 'ndots: 5 trap',
      chapter: 'problem',
      title: 'Default ndots: 5 multiplies external DNS lookups',
      body: [
        'Now <code>Checkout</code> calls an external payment API at <code>api.stripe.com</code>, which has only <code>2</code> dots.',
        'Kubernetes writes <span class="term">ndots</span> into <code>/etc/resolv.conf</code> with a default of <code>5</code>: names with fewer than <code>5</code> dots try every search suffix first.',
        'Because <code>2 &lt; 5</code>, the resolver queries all three cluster suffixes before trying <code>api.stripe.com.</code> at the root. With <code>A</code> and <code>AAAA</code> records, <code>4 × 2 = 8</code> lookups fire per call. Three wasted round trips (<code>3 × 2 ms</code>) plus the <code>4 ms</code> external lookup make <code>10 ms</code> (illustrative).',
      ],
      callout: {
        kind: 'warn',
        text: 'In clusters whose node <code>/etc/resolv.conf</code> also adds cloud VPC search domains, each external call can trigger even more than <code>8</code> queries.',
      },
      changes: [
        '+ External api.stripe.com endpoint',
        '~ Checkout queries CoreDNS 8 times per external request',
        '~ DNS lookups/req 2 → 8',
        '~ DNS latency 2 → 10 ms',
        '+ ndots: 5 search amplification (2 < 5) panel',
        '− /etc/resolv.conf in prod Pod panel',
      ],
      metrics: { podIps: 5, dnsLookups: { v: 8, tone: 'bad' }, hops: 2, dnsMs: { v: 10, tone: 'bad' } },
      scene: (() => {
        const base = dnsSceneBase(
          {
            stripe: box(708, 134, 'api.stripe.com', { icon: 'cloud', tone: 'slate', sub: '2 dots · ext', h: 52 }),
            ndotsPanel: panel(400, 428, 'ndots: 5 search amplification (2 < 5)', [
              '! 1. api.stripe.com.prod.svc… (NX)',
              '! 2. .svc.cluster…  3. .cluster…',
              '+ 4. api.stripe.com. → 4 × 2 = 8',
            ], { w: 460 }),
          },
          {
            extDns: link('checkout', 'kubeDns', { fromSide: 't', toSide: 'r', label: '8 DNS queries', tone: 'red', labelAt: 0.58 }),
            toStripe: link('checkout', 'stripe', { fromSide: 'r', toSide: 'l', label: 'HTTPS', tone: 'slate' }),
          },
          {
            dnsQ: { label: 'DNS', tone: 'slate', style: 'dashed' },
            toSvc: { style: 'dashed' },
          },
        );
        return scene(base.nodes, base.links, [
          { path: ['toSvc', 'toPod'], kind: 'http', bounce: true, back: 'ack', rate: 0.9 },
          { path: ['extDns'], kind: 'fail', bounce: true, back: 'ack', rate: 1.4 },
          { path: ['toStripe'], kind: 'http', bounce: true, back: 'ack', rate: 0.7 },
        ]);
      })(),
    },
    {
      short: 'Fix ndots',
      chapter: 'solution',
      title: 'Trailing dots or ndots: 2 stop wasted DNS lookups',
      body: [
        'Harbor Shop stops the external DNS flood in two ways. Appending a trailing dot (<code>api.stripe.com.</code>) tells the resolver the name is already complete, skipping all search suffixes.',
        'Or set <code>ndots: 2</code> in the Pod’s <code>dnsConfig</code> options so <code>api.stripe.com</code> (<code>2 ≥ 2</code>) jumps straight to the root lookup.',
        'Lookups drop from <code>8</code> to <code>2</code> (<code>1 × 2</code> for <code>A</code> and <code>AAAA</code>), cutting DNS latency to <code>4 ms</code> (illustrative).',
      ],
      callout: {
        kind: 'tip',
        text: 'Lowering <code>ndots</code> to <code>2</code> keeps single-word names like <code>checkout</code> working via search domains while shielding external APIs.',
      },
      changes: [
        '~ Checkout resolves api.stripe.com. in 2 lookups instead of 8',
        '~ api.stripe.com box gains its trailing dot (2 ≥ ndots: 2)',
        '~ DNS lookups/req 8 → 2',
        '~ DNS latency 10 → 4 ms',
        '+ Fix: trailing dot or dnsConfig ndots: 2 panel',
        '− ndots: 5 search amplification (2 < 5) panel',
      ],
      metrics: { podIps: 5, dnsLookups: 2, hops: 2, dnsMs: 4 },
      scene: (() => {
        const base = dnsSceneBase(
          {
            stripe: box(708, 134, 'api.stripe.com.', { icon: 'cloud', tone: 'slate', sub: '2 ≥ ndots: 2', h: 52 }),
            fixPanel: panel(400, 428, 'Fix: trailing dot or dnsConfig ndots: 2', [
              '+ call api.stripe.com. (trailing dot)',
              '+ or Pod dnsConfig: options ndots: "2"',
              '+ 2 ≥ 2 → 1 × 2 = 2 lookups (4 ms)',
            ], { w: 460 }),
          },
          {
            extDns: link('checkout', 'kubeDns', { fromSide: 't', toSide: 'r', label: '2 DNS queries', tone: 'violet', labelAt: 0.58 }),
            toStripe: link('checkout', 'stripe', { fromSide: 'r', toSide: 'l', label: 'HTTPS', tone: 'slate' }),
          },
          {
            dnsQ: { label: 'DNS', tone: 'slate', style: 'dashed' },
            toSvc: { style: 'dashed' },
          },
        );
        return scene(base.nodes, base.links, [
          { path: ['toSvc', 'toPod'], kind: 'http', bounce: true, back: 'ack', rate: 0.9 },
          { path: ['extDns'], kind: 'query', bounce: true, back: 'ack', rate: 0.8 },
          { path: ['toStripe'], kind: 'http', bounce: true, back: 'ack', rate: 1.0 },
        ]);
      })(),
    },
    {
      short: 'CNI trade-off',
      chapter: 'tradeoff',
      title: 'Overlay CNI portability vs native VPC or BGP routing',
      body: [
        'With DNS fixed, Harbor Shop weighs its CNI datapath. An overlay network (VXLAN or Geneve) works anywhere without router changes, at the cost of encapsulation headers, smaller MTU, and extra hops.',
        'A native CNI routes Pod IPs directly on the underlay, cutting east-west hops to <code>1</code>. Cloud VPC CNIs take Pod IPs from the VPC subnet; BGP CNIs advertise Pod CIDRs to routers.',
        'The catch with a VPC CNI is IP exhaustion: every Pod consumes a cloud subnet IP, which can cap large clusters.',
      ],
      callout: {
        kind: 'insight',
        text: 'Choose overlay CNI when IP conservation or portability matters most; choose native VPC or BGP CNI for lowest latency and zero encapsulation.',
      },
      changes: [
        '+ Native VPC/BGP CNI on node-1 and node-2',
        '~ Nodes and Pods renumbered into VPC subnets 10.0.1.0/24 and 10.0.2.0/24',
        '− External api.stripe.com. endpoint',
        '− checkout Service (zoomed to CNI datapath)',
        '~ East-west hops 2 → 1',
        '+ Overlay vs native VPC / BGP CNI panel',
        '− Fix: trailing dot or dnsConfig ndots: 2 panel',
      ],
      metrics: { podIps: 5, dnsLookups: 2, hops: { v: 1, tone: 'good' }, dnsMs: 4 },
      scene: step9Scene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'What Pod networking, CNI, and CoreDNS provide',
      body: [
        `<ul class="takeaways">
          <li>Every Pod receives a unique cluster IP and talks to any other Pod directly <b>without NAT</b>.</li>
          <li><b>CNI</b> plugins assign node Pod CIDRs and wire Pods locally via <b>veth</b> pairs. Across nodes, they route via an <b>overlay network</b> or native VPC/BGP.</li>
          <li>Pod IPs change whenever a Pod is replaced, so clients resolve Services through <b>CoreDNS</b> (<code>kube-dns</code> in <code>kube-system</code>) instead of hardcoding IPs.</li>
          <li>Pod <code>/etc/resolv.conf</code> appends three <b>search domain</b> suffixes when dots are below <b>ndots</b> (default <code>5</code>). That turns <code>api.stripe.com</code> into <code>8</code> lookups.</li>
          <li>Append a trailing dot (<code>api.stripe.com.</code>) or set <code>ndots: 2</code> to fix external DNS. Pick overlay vs native CNI for portability vs throughput and IP budget.</li>
        </ul>`,
      ],
      callout: {
        kind: 'next',
        text: 'Next up: <b>Services, EndpointSlices &amp; kube-proxy</b>. How virtual ClusterIPs, EndpointSlices, and node dataplanes route traffic across rotating Pod IPs.',
      },
      metrics: { podIps: 5, dnsLookups: 2, hops: { v: 1, tone: 'good' }, dnsMs: 4 },
      scene: step9Scene,
    },
  ],
};
