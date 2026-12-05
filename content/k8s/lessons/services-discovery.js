import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// The cast: Harbor Shop's Storefront and three Checkout Pods on node-1 / node-2 (same IPs as
// pod-networking-cni), the checkout Service (VIP 10.96.42.10), the EndpointSlice controller,
// kube-proxy on each node, a cloud load balancer, shoppers, and the Orders DB StatefulSet.
const nodeZone = (x, y, w, h, name, o = {}) => zone(x, y, w, h, name, { tone: 'slate', ...o });
const storefront = (x, y, o = {}) => box(x, y, 'Storefront', { icon: 'cart', tone: 'orange', h: 52, ...o });
const checkout = (x, y, sub, o = {}) => box(x, y, 'Checkout', { icon: 'service', tone: 'blue', sub, h: 52, ...o });
const svcBox = (o = {}) => box(400, 190, 'checkout Service', { icon: 'split', tone: 'blue', sub: 'ClusterIP 10.96.42.10', h: 52, ...o });
const sliceCtl = (o = {}) => box(400, 62, 'Slice controller', { icon: 'controller', tone: 'blue', sub: 'kube-controller-manager', h: 48, ...o });
const kubeProxy = (x, y, sub, o = {}) => box(x, y, 'kube-proxy', { icon: 'filter', tone: 'blue', sub, h: 48, ...o });
const shoppers = (o = {}) => box(70, 190, 'Shoppers', { icon: 'users', tone: 'slate', sub: '198.51.100.7', h: 52, ...o });
const cloudLb = (o = {}) => box(222, 190, 'Cloud LB', { icon: 'globe', tone: 'blue', sub: '203.0.113.10', h: 52, ...o });
const bottomPanel = (title, lines, o = {}) => panel(400, 436, title, lines, { w: 520, ...o });

// Steps 1–5: Storefront on node-1 calls three Checkout Pods spread over two nodes.
const cluster = ({ nodes = {}, links = {}, flows = [], A = {}, B = {}, C = {}, sf = {} } = {}) => scene(
  {
    node1: nodeZone(140, 185, 240, 310, 'node-1', { sub: '10.244.1.0/24' }),
    storefront: storefront(140, 100, { sub: '10.244.1.5 · prod', ...sf }),
    checkoutA: checkout(140, 280, '10.244.1.9:8080', A),
    node2: nodeZone(660, 185, 240, 310, 'node-2', { sub: '10.244.2.0/24' }),
    checkoutB: checkout(660, 100, '10.244.2.8:8080', B),
    checkoutC: checkout(660, 280, '10.244.2.19:8080', C),
    ...nodes,
  },
  links,
  flows,
);

// Storefront → Service → each Checkout Pod (steps 3–4).
const viaSvc = (o = {}) => ({
  toSvc: link('storefront', 'svc', { fromSide: 'r', toSide: 'l', label: 'checkout:80', tone: 'blue' }),
  svcA: link('svc', 'checkoutA', { fromSide: 'b', toSide: 'r', label: '.1.9', tone: 'blue' }),
  svcB: link('svc', 'checkoutB', { fromSide: 'r', toSide: 'l', fromShift: -10, label: '.2.8', tone: 'blue', ...o.svcB }),
  svcC: link('svc', 'checkoutC', { fromSide: 'r', toSide: 'l', fromShift: 10, label: '.2.19', tone: 'blue' }),
});

// Steps 6–8: shoppers reach Storefront (2 Pods, both on node-1) through a cloud LB and NodePort 30080.
const edge = ({ nodes = {}, links = {}, flows = [], sf = {}, kp1 = {}, kp2 = {} } = {}) => scene(
  {
    shoppers: shoppers(),
    lb: cloudLb(),
    node1: nodeZone(555, 100, 450, 150, 'node-1', { sub: '10.0.1.11' }),
    kp1: kubeProxy(430, 110, 'NodePort :30080', kp1),
    storefront: storefront(660, 110, { sub: '2 Pods · .1.5 .1.6', ...sf }),
    node2: nodeZone(555, 290, 450, 150, 'node-2', { sub: '10.0.1.12' }),
    kp2: kubeProxy(430, 300, 'NodePort :30080', kp2),
    ...nodes,
  },
  {
    in: link('shoppers', 'lb', { tone: 'slate' }),
    ...links,
  },
  flows,
);

// Step 10–11: 250 Checkout Pods, three EndpointSlices, two kube-proxy datapaths compared.
const sliceBox = (y, name, sub, o = {}) => box(400, y, name, { icon: 'table', tone: 'teal', sub, h: 48, ...o });
const scaleScene = scene(
  {
    pods: box(110, 190, 'Checkout ×250', { icon: 'service', tone: 'blue', sub: 'app: checkout', h: 52, tags: [tag('1 Pod replaced', 'amber')] }),
    slice1: sliceBox(80, 'checkout-7f2kq', '100 endpoints'),
    slice2: sliceBox(190, 'checkout-x9m4d', '100 · 1 changed', { tags: [tag('only this one sent', 'amber')] }),
    slice3: sliceBox(300, 'checkout-p3c8w', '50 endpoints'),
    ipt: kubeProxy(680, 120, 'iptables mode', { tags: [tag('O(n) rule walk', 'amber')] }),
    nft: kubeProxy(680, 270, 'nftables mode', { tone: 'green', tags: [tag('O(1) map lookup', 'green')] }),
    scalePanel: bottomPanel('iptables vs nftables at scale', [
      '! iptables: walk rules one by one',
      '! iptables: each update O(n) Services',
      '+ nftables: 1 verdict-map lookup',
      '+ nftables: send only what changed',
    ], { y: 440 }),
  },
  {
    p1: link('pods', 'slice1', { fromSide: 'r', toSide: 'l', tone: 'teal', fromShift: -12 }),
    p2: link('pods', 'slice2', { fromSide: 'r', toSide: 'l', tone: 'teal', label: 'writes' }),
    p3: link('pods', 'slice3', { fromSide: 'r', toSide: 'l', tone: 'teal', fromShift: 12 }),
    toIpt: link('slice2', 'ipt', { fromSide: 'r', toSide: 'l', tone: 'teal', fromShift: -10 }),
    toNft: link('slice2', 'nft', { fromSide: 'r', toSide: 'l', tone: 'teal', fromShift: 10 }),
  },
  [
    { paths: [['p1'], ['p2'], ['p3']], kind: 'watch', rate: 1.2 },
    { paths: [['toIpt'], ['toNft']], kind: 'watch', rate: 1.2 },
  ],
);

export default {
  id: 'services-discovery',
  title: 'Services, EndpointSlices & kube-proxy',
  summary: 'How a Service gives rotating Pods one stable address, and how EndpointSlices and kube-proxy route to them.',
  minutes: 11,
  level: 'beginner',
  metrics: [
    { key: 'backends', label: 'Ready backends' },
    { key: 'slices', label: 'EndpointSlices' },
    { key: 'loss', label: 'Failed requests', unit: '%', better: 'lower' },
    { key: 'clientIp', label: 'Client IP kept' },
  ],
  legend: [
    ['http', 'HTTP request'],
    ['ack', 'response'],
    ['watch', 'watch / rule update'],
    ['query', 'DNS query'],
    ['fail', 'failed request'],
  ],
  goals: [
    { text: 'Why clients call a Service’s ClusterIP instead of Pod IPs', step: 3 },
    { text: 'How EndpointSlices track which Pods are ready', step: 4 },
    { text: 'How kube-proxy turns a ClusterIP into a Pod IP (DNAT)', step: 5 },
    { text: 'How NodePort and LoadBalancer Services take outside traffic', step: 6 },
    { text: 'What externalTrafficPolicy: Local keeps, and what it costs', step: 8 },
    { text: 'When a headless Service returns Pod IPs directly', step: 9 },
  ],
  quiz: [
    {
      q: 'A rollout replaces a <code>Checkout</code> Pod: <code>10.244.2.9</code> is gone and <code>10.244.2.19</code> is new. <code>Storefront</code> calls <code>http://checkout</code>. Why does nothing break?',
      options: [
        'CoreDNS moves the name checkout to the new Pod’s IP address',
        'The EndpointSlice changes and kube-proxy rewrites its rules',
        'The old Pod forwards its traffic to the new Pod until it exits',
      ],
      answer: 1,
      why: '<code>checkout</code> resolves to the ClusterIP <code>10.96.42.10</code>, which never changes. The EndpointSlice controller swaps the Pod IP in the slice, and <code>kube-proxy</code> on every node updates the DNAT rules behind that ClusterIP.',
    },
    {
      q: 'The <code>Checkout</code> Pod at <code>10.244.2.8</code> starts failing its <code>readinessProbe</code> but keeps running. What happens to it?',
      options: [
        'It stays in the slice as ready: false, and gets no new traffic',
        'The kubelet restarts the container until the probe passes again',
        'It is deleted from the cluster and a fresh Pod replaces it at once',
      ],
      answer: 0,
      why: 'Readiness only decides who gets traffic. The endpoint stays in the EndpointSlice with <code>ready: false</code>, and <code>kube-proxy</code> leaves it out of its rules. Restarts come from a failing <code>livenessProbe</code>, not readiness.',
    },
    {
      q: 'Behind a <code>LoadBalancer</code> Service with default settings, <code>Storefront</code> logs node IPs instead of shoppers’ IPs. Which change keeps the shopper’s IP?',
      options: [
        'Switch the Service to type NodePort and drop the cloud load balancer',
        'Set sessionAffinity: ClientIP so each shopper sticks to a single Pod',
        'Set externalTrafficPolicy: Local so nodes only use their own Pods',
      ],
      answer: 2,
      why: 'Under the default <code>externalTrafficPolicy: Cluster</code>, a node may forward to a Pod on another node, so it SNATs the packet to its own IP. <code>Local</code> only uses Pods on the receiving node, so no SNAT is needed and the source IP survives.',
    },
    {
      q: 'With <code>externalTrafficPolicy: Local</code>, <code>node-2</code> runs no <code>Storefront</code> Pod. Why does the cloud LB stop sending shoppers there?',
      options: [
        'kube-proxy on node-2 closes NodePort 30080 until a Pod arrives',
        'node-2’s health check node port answers 503: no local endpoints',
        'The Service controller removes node-2 from the Kubernetes API',
      ],
      answer: 1,
      why: 'A <code>Local</code> Service gets a <code>healthCheckNodePort</code>. <code>kube-proxy</code> answers it with <code>200</code> only on nodes that have a ready local endpoint, and with <code>503</code> elsewhere, so the load balancer marks those nodes unhealthy.',
    },
    {
      q: '<code>orders-db</code> is a headless Service (<code>clusterIP: None</code>). What does <code>Checkout</code> get when it looks up <code>orders-db.prod.svc.cluster.local</code>?',
      options: [
        'One A record per ready Pod, with no virtual IP or kube-proxy rule',
        'One virtual IP, which kube-proxy spreads across both database Pods',
        'NXDOMAIN, because a Service without a ClusterIP has no DNS name',
      ],
      answer: 0,
      why: 'A headless Service has no ClusterIP, so <code>kube-proxy</code> writes no rules for it. CoreDNS answers with the ready Pods’ own IPs, and each StatefulSet Pod also gets a name such as <code>orders-db-0.orders-db.prod.svc.cluster.local</code>.',
    },
  ],
  steps: [
    {
      short: 'Pod list',
      chapter: 'setup',
      title: 'Storefront keeps a list of Checkout Pod IPs',
      body: [
        'Harbor Shop scales <code>Checkout</code> to three replicas: <code>10.244.1.9</code> on <code>node-1</code>, and <code>10.244.2.8</code> and <code>10.244.2.9</code> on <code>node-2</code>.',
        'To spread the load, <code>Storefront</code> keeps all three Pod IPs in its config and takes turns, one request each. Every Pod is up, so every request succeeds.',
        'This works today because nothing has moved. The list is a copy of the cluster’s state taken at deploy time.',
      ],
      callout: { kind: 'insight', text: 'The previous lesson showed why one hardcoded Pod IP breaks. A list of three only breaks three times as often.' },
      metrics: { backends: 3, slices: null, loss: 0, clientIp: null },
      scene: cluster({
        C: { sub: '10.244.2.9:8080' },
        nodes: {
          listPanel: bottomPanel('Storefront config: CHECKOUT_HOSTS', [
            '  10.244.1.9:8080',
            '  10.244.2.8:8080',
            '  10.244.2.9:8080   # round robin',
          ]),
        },
        links: {
          sA: link('storefront', 'checkoutA', { fromSide: 'b', toSide: 't', label: '.1.9', tone: 'blue' }),
          sB: link('storefront', 'checkoutB', { fromSide: 'r', toSide: 'l', fromShift: -10, label: '.2.8', tone: 'blue' }),
          sC: link('storefront', 'checkoutC', { fromSide: 'r', toSide: 'l', fromShift: 10, label: '.2.9', tone: 'blue' }),
        },
        flows: [{ paths: [['sA'], ['sB'], ['sC']], kind: 'http', bounce: true, back: 'ack', rate: 1.5 }],
      }),
    },
    {
      short: 'Pod replaced',
      chapter: 'problem',
      title: 'One replaced Pod fails a third of the requests',
      body: [
        'A rollout replaces the <code>Checkout</code> Pod at <code>10.244.2.9</code>. Its successor comes up at <code>10.244.2.19</code>: a new Pod gets a new IP.',
        '<code>Storefront</code> still takes turns through its old list. Every third request goes to <code>10.244.2.9</code>, where no Pod answers, so one call in three (about <code>33%</code>) fails.',
        'Only two of the three entries still reach a live Pod. Fixing it means editing the list and redeploying <code>Storefront</code>, after every rollout of <code>Checkout</code>.',
      ],
      callout: { kind: 'warn', text: 'Scaling, rollouts, evictions and node failures all replace Pods. Any list of Pod IPs starts going stale the moment it is written.' },
      changes: [
        '~ Checkout 10.244.2.9 replaced by a new Pod at 10.244.2.19',
        '~ Storefront still sends every third request to 10.244.2.9',
        '~ Ready backends 3 → 2',
        '~ Failed requests 0 → 33%',
        '~ Config panel marks the stale entry',
      ],
      metrics: { backends: 2, slices: null, loss: { v: 33, tone: 'bad' }, clientIp: null },
      scene: cluster({
        C: { sub: '10.244.2.19 · new Pod', tags: [tag('not in the list', 'amber')] },
        nodes: {
          listPanel: bottomPanel('Storefront config: CHECKOUT_HOSTS', [
            '+ 10.244.1.9:8080',
            '+ 10.244.2.8:8080',
            '! 10.244.2.9:8080   # no Pod here now',
          ]),
        },
        links: {
          sA: link('storefront', 'checkoutA', { fromSide: 'b', toSide: 't', label: '.1.9', tone: 'blue' }),
          sB: link('storefront', 'checkoutB', { fromSide: 'r', toSide: 'l', fromShift: -10, label: '.2.8', tone: 'blue' }),
          sC: link('storefront', 'checkoutC', { fromSide: 'r', toSide: 'l', fromShift: 10, style: 'fail', label: '.2.9 gone' }),
        },
        flows: [
          { paths: [['sA'], ['sB']], kind: 'http', bounce: true, back: 'ack', rate: 1.2 },
          { path: ['sC'], kind: 'fail', rate: 0.6 },
        ],
      }),
    },
    {
      short: 'ClusterIP',
      chapter: 'solution',
      title: 'A ClusterIP Service gives Checkout one stable address',
      body: [
        'Harbor Shop creates a <span class="term">Service</span>: a named, stable front for every Pod matching a label selector, here <code>app: checkout</code>.',
        'Omit <code>type</code> and you get a <span class="term">ClusterIP</span> Service: a virtual IP, <code>10.96.42.10:80</code>, reachable only inside the cluster. Traffic to it goes to port <code>8080</code> on a matching Pod.',
        '<code>Storefront</code> now calls <code>http://checkout</code>, which CoreDNS resolves to that ClusterIP. The new Pod joins on its own, all three backends answer, and failures drop to <code>0%</code>.',
      ],
      callout: { kind: 'tip', text: 'The ClusterIP stays the same for the life of the Service. Delete and recreate the Service and it usually gets a different one, so clients should use the DNS name.' },
      changes: [
        '+ checkout Service (ClusterIP 10.96.42.10, selector app: checkout)',
        '~ Storefront calls checkout:80 instead of three Pod IPs',
        '~ Ready backends 2 → 3',
        '~ Failed requests 33% → 0%',
        '+ Service manifest panel',
        '− Storefront config panel',
      ],
      metrics: { backends: 3, slices: null, loss: 0, clientIp: null },
      scene: cluster({
        C: { sub: '10.244.2.19:8080' },
        nodes: {
          svc: svcBox(),
          svcPanel: bottomPanel('Service checkout (namespace prod)', [
            '  selector: app: checkout',
            '  ports: 80 → targetPort 8080',
            '+ type: ClusterIP (the default)',
          ]),
        },
        links: viaSvc(),
        flows: [{ paths: [['toSvc', 'svcA'], ['toSvc', 'svcB'], ['toSvc', 'svcC']], kind: 'http', bounce: true, back: 'ack', rate: 1.5 }],
      }),
    },
    {
      short: 'EndpointSlice',
      chapter: 'technique',
      title: 'EndpointSlices list each Pod and whether it is ready',
      body: [
        'The EndpointSlice controller in <code>kube-controller-manager</code> watches Pods matching <code>app: checkout</code>. It writes their IPs into an <span class="term">EndpointSlice</span> (<code>discovery.k8s.io/v1</code>) labelled <code>kubernetes.io/service-name: checkout</code>.',
        'Each endpoint carries conditions. When <code>10.244.2.8</code> fails its <code>readinessProbe</code>, it stays listed with <code>ready: false</code> and only <code>2</code> backends get traffic. One slice holds up to <code>100</code> endpoints by default.',
      ],
      callout: { kind: 'insight', text: 'The older <code>v1</code> Endpoints API is deprecated since Kubernetes 1.33. <code>kubectl get endpoints</code> still works but prints a warning pointing to EndpointSlice.' },
      changes: [
        '+ EndpointSlice controller writing the checkout slice',
        '~ Checkout 10.244.2.8 fails readiness: ready: false',
        '~ Service stops sending to 10.244.2.8',
        '~ Ready backends 3 → 2',
        '~ EndpointSlices — → 1',
        '+ EndpointSlice panel',
        '− Service manifest panel',
      ],
      metrics: { backends: 2, slices: 1, loss: 0, clientIp: null },
      scene: cluster({
        B: { sub: '10.244.2.8 · not ready', state: 'dim', tags: [tag('ready: false', 'amber')] },
        nodes: {
          svc: svcBox(),
          ctl: sliceCtl(),
          slicePanel: bottomPanel('EndpointSlice checkout-jbqgh', [
            '+ 10.244.1.9:8080    ready: true',
            '! 10.244.2.8:8080    ready: false',
            '+ 10.244.2.19:8080   ready: true',
          ]),
        },
        links: {
          ...viaSvc({ svcB: { style: 'off' } }),
          publish: link('ctl', 'svc', { fromSide: 'b', toSide: 't', label: 'slice', tone: 'teal' }),
        },
        flows: [
          { paths: [['toSvc', 'svcA'], ['toSvc', 'svcC']], kind: 'http', bounce: true, back: 'ack', rate: 1.4 },
          { path: ['publish'], kind: 'watch', rate: 0.6 },
        ],
      }),
    },
    {
      short: 'kube-proxy',
      chapter: 'technique',
      title: 'kube-proxy rewrites the ClusterIP to a Pod IP',
      body: [
        'No process listens on <code>10.96.42.10</code>. On every node, <span class="term">kube-proxy</span> watches Services and EndpointSlices and writes kernel rules for them.',
        'When <code>Storefront</code> sends to the ClusterIP, a rule on <code>node-1</code> picks a ready Pod at random and rewrites the destination address: <span class="term">DNAT</span>. With <code>10.244.2.8</code> ready again, each of the <code>3</code> Pods gets about a third.',
        'The default mode on Linux is <code>iptables</code>; <code>nftables</code> is GA since 1.33, and <code>ipvs</code> is deprecated since 1.35. Some CNIs, Cilium for one, replace kube-proxy with eBPF.',
      ],
      callout: { kind: 'tip', text: 'The pick happens once per connection. A long-lived keep-alive or gRPC connection stays on the Pod it first landed on.' },
      changes: [
        '+ kube-proxy on node-1 and node-2',
        '~ Checkout 10.244.2.8 ready again',
        '~ Packets DNAT on node-1 straight to a Pod IP',
        '~ checkout Service dimmed: it exists only as rules',
        '− Slice controller',
        '~ Ready backends 2 → 3',
        '+ iptables rules panel',
        '− EndpointSlice panel',
      ],
      metrics: { backends: 3, slices: 1, loss: 0, clientIp: null },
      scene: cluster({
        nodes: {
          svc: svcBox({ state: 'dim', sub: 'VIP · rules only' }),
          kp1: kubeProxy(140, 190, 'node-1 · iptables'),
          kp2: kubeProxy(660, 190, 'node-2 · same rules'),
          rulePanel: bottomPanel('node-1 rules for 10.96.42.10:80', [
            '> 1/3          → 10.244.1.9:8080',
            '> 1/2 of rest  → 10.244.2.8:8080',
            '> the rest     → 10.244.2.19:8080',
            '# random pick, then DNAT',
          ]),
        },
        links: {
          sKp: link('storefront', 'kp1', { fromSide: 'b', toSide: 't', label: 'dst .42.10', tone: 'blue' }),
          kpA: link('kp1', 'checkoutA', { fromSide: 'b', toSide: 't', label: 'DNAT', tone: 'blue' }),
          kpB: link('kp1', 'checkoutB', { fromSide: 'r', toSide: 'l', fromShift: -10, mid: 0.12, label: '→ .2.8', tone: 'blue' }),
          kpC: link('kp1', 'checkoutC', { fromSide: 'r', toSide: 'l', fromShift: 10, mid: 0.12, label: '→ .2.19', tone: 'blue' }),
        },
        flows: [{ paths: [['sKp', 'kpA'], ['sKp', 'kpB'], ['sKp', 'kpC']], kind: 'http', bounce: true, back: 'ack', rate: 1.5 }],
      }),
    },
    {
      short: 'NodePort, LB',
      chapter: 'solution',
      title: 'NodePort and LoadBalancer bring shoppers in',
      body: [
        'Shoppers live outside the cluster, so a ClusterIP is no use to them. Harbor Shop exposes <code>Storefront</code>, now <code>2</code> Pods on <code>node-1</code>.',
        'A <span class="term">NodePort</span> Service adds a port from <code>30000–32767</code> (here <code>30080</code>) that every node opens and forwards to the Service.',
        'A <span class="term">LoadBalancer</span> Service builds on that: it also gets a ClusterIP and a NodePort. The cloud provider’s controller then creates an L4 load balancer that spreads shoppers over the nodes’ NodePorts.',
      ],
      callout: { kind: 'tip', text: 'Asking for a node port outside the range fails at the API: <code>provided port is not in the valid range. The range of valid ports is 30000-32767</code>.' },
      changes: [
        '+ Shoppers and a cloud LB (203.0.113.10)',
        '+ NodePort 30080 on node-1 and node-2',
        '~ Storefront: 2 Pods, both on node-1',
        '~ Ready backends 3 → 2 (Storefront’s Pods)',
        '− Checkout Pods (zoomed to the edge)',
        '+ Service types panel',
        '− iptables rules panel',
      ],
      metrics: { backends: 2, slices: 1, loss: 0, clientIp: null },
      scene: edge({
        nodes: {
          typesPanel: bottomPanel('Service storefront: type LoadBalancer', [
            '  ClusterIP     inside the cluster',
            '  NodePort      :30080 on every node',
            '+ LoadBalancer  cloud L4 LB → NodePorts',
          ]),
        },
        links: {
          lb1: link('lb', 'kp1', { fromSide: 'r', toSide: 'l', label: ':30080', tone: 'blue' }),
          lb2: link('lb', 'kp2', { fromSide: 'r', toSide: 'l', label: ':30080', tone: 'blue' }),
          kp1Sf: link('kp1', 'storefront', { fromSide: 'r', toSide: 'l', tone: 'blue' }),
          kp2Sf: link('kp2', 'storefront', { fromSide: 'r', toSide: 'b', tone: 'blue', label: 'to node-1' }),
        },
        flows: [{ paths: [['in', 'lb1', 'kp1Sf'], ['in', 'lb2', 'kp2Sf']], kind: 'http', bounce: true, back: 'ack', rate: 1.4 }],
      }),
    },
    {
      short: 'SNAT',
      chapter: 'problem',
      title: 'Cross-node hops hide the shopper’s IP',
      body: [
        'The fraud team asks why every order in <code>Storefront</code>’s logs comes from a node address.',
        'The default <span class="term">externalTrafficPolicy</span> is <code>Cluster</code>: a node that receives a packet may forward it to a Pod on any node. Half the shoppers land on <code>node-2</code>, which has no <code>Storefront</code> Pod, and take an extra hop to <code>node-1</code>.',
        'So that replies return through the same node, kube-proxy also rewrites the source to one of the node’s own addresses: <span class="term">SNAT</span>. Under <code>Cluster</code> it does this to all outside traffic, so <code>198.51.100.7</code> is lost.',
      ],
      callout: { kind: 'insight', text: 'In the lab’s iptables rules, a <code>Cluster</code> Service marks all external traffic for masquerade (SNAT) before choosing a Pod.' },
      changes: [
        '~ node-2 forwards its half of the shoppers to node-1',
        '~ Source address rewritten to a node address (SNAT)',
        '~ Client IP kept — → lost',
        '+ Storefront access log panel',
        '− Service types panel',
      ],
      metrics: { backends: 2, slices: 1, loss: 0, clientIp: { v: 'lost', tone: 'bad' } },
      scene: edge({
        sf: { tags: [tag('src = a node address', 'red')] },
        kp2: { sub: 'SNAT + forward', tags: [tag('no Storefront Pod', 'amber')] },
        nodes: {
          logPanel: bottomPanel('Storefront access log', [
            '! src: node-1 address  POST /checkout',
            '! src: node-2 address  POST /checkout',
            '# shopper 198.51.100.7 never appears',
          ]),
        },
        links: {
          lb1: link('lb', 'kp1', { fromSide: 'r', toSide: 'l', label: ':30080', tone: 'blue' }),
          lb2: link('lb', 'kp2', { fromSide: 'r', toSide: 'l', label: ':30080', tone: 'blue' }),
          kp1Sf: link('kp1', 'storefront', { fromSide: 'r', toSide: 'l', tone: 'amber', label: 'SNAT' }),
          kp2Sf: link('kp2', 'storefront', { fromSide: 'r', toSide: 'b', tone: 'amber', label: 'extra hop + SNAT' }),
        },
        flows: [{ paths: [['in', 'lb1', 'kp1Sf'], ['in', 'lb2', 'kp2Sf']], kind: 'http', bounce: true, back: 'ack', rate: 1.4 }],
      }),
    },
    {
      short: 'Local policy',
      chapter: 'solution',
      title: 'externalTrafficPolicy: Local keeps the client IP',
      body: [
        'Harbor Shop sets <code>externalTrafficPolicy: Local</code>. Now a node sends outside traffic only to its own ready Pods, so it never needs SNAT. <code>Storefront</code> sees <code>198.51.100.7</code>.',
        'Kubernetes also gives the Service a <code>healthCheckNodePort</code>. kube-proxy answers it with <code>200</code> on nodes with a ready local Pod and <code>503</code> on the others. The cloud LB probes it and stops sending to <code>node-2</code>.',
      ],
      callout: { kind: 'warn', text: 'The LB splits traffic by node, not by Pod. A node with 1 Pod gets the same share as a node with 3. Spread replicas evenly (topology spread constraints), or that 1 Pod runs hot.' },
      changes: [
        '~ externalTrafficPolicy Cluster → Local',
        '~ node-2 fails the LB health check (503) and gets no shoppers',
        '~ Storefront sees the shopper’s IP',
        '~ Client IP kept lost → kept',
        '+ Local policy panel',
        '− Storefront access log panel',
      ],
      metrics: { backends: 2, slices: 1, loss: 0, clientIp: { v: 'kept', tone: 'good' } },
      scene: edge({
        sf: { tags: [tag('src 198.51.100.7', 'green')] },
        kp1: { sub: 'health 200' },
        kp2: { sub: 'health 503', state: 'dim', tags: [tag('0 local endpoints', 'amber')] },
        nodes: {
          localPanel: bottomPanel('externalTrafficPolicy: Local', [
            '+ node-1 /healthz → 200, localEndpoints 2',
            '! node-2 /healthz → 503, localEndpoints 0',
            '+ no SNAT: source 198.51.100.7 kept',
          ]),
        },
        links: {
          lb1: link('lb', 'kp1', { fromSide: 'r', toSide: 'l', label: ':30080', tone: 'blue' }),
          lb2: link('lb', 'kp2', { fromSide: 'r', toSide: 'l', label: 'health 503', style: 'off' }),
          kp1Sf: link('kp1', 'storefront', { fromSide: 'r', toSide: 'l', tone: 'green', label: 'no SNAT' }),
        },
        flows: [{ path: ['in', 'lb1', 'kp1Sf'], kind: 'http', bounce: true, back: 'ack', rate: 1.4 }],
      }),
    },
    {
      short: 'Headless',
      chapter: 'technique',
      title: 'A headless Service returns the Pods themselves',
      body: [
        '<code>Orders DB</code> runs as two Pods, <code>orders-db-0</code> (primary) and <code>orders-db-1</code> (replica). <code>Checkout</code> must write to the primary, not to a random one.',
        'Setting <code>clusterIP: None</code> makes a <span class="term">headless Service</span>: no virtual IP and no kube-proxy rules. CoreDNS answers <code>orders-db.prod.svc.cluster.local</code> with both Pod IPs.',
        '<code>Orders DB</code> is a <span class="term">StatefulSet</span>, a workload whose Pods keep fixed names (its own lesson comes later). So each Pod also gets a DNS name, and <code>Checkout</code> dials <code>orders-db-0.orders-db</code> directly.',
      ],
      callout: { kind: 'insight', text: 'The headless Service still has an EndpointSlice with both Pods. CoreDNS reads it to build the answers; there is just no VIP in front.' },
      changes: [
        '+ Checkout, CoreDNS and the orders-db Service (clusterIP: None)',
        '+ orders-db-0 and orders-db-1 Pods',
        '− Shoppers, cloud LB, node-1, node-2, kube-proxy and Storefront',
        '~ Client IP kept kept → —',
        '+ nslookup in a prod Pod panel',
        '− externalTrafficPolicy: Local panel',
      ],
      metrics: { backends: 2, slices: 1, loss: 0, clientIp: null },
      scene: scene(
        {
          checkout: checkout(130, 120, '10.244.1.9 · prod'),
          dns: box(400, 60, 'CoreDNS', { icon: 'globe', tone: 'teal', sub: 'kube-dns · :53', h: 48 }),
          headless: box(400, 300, 'orders-db Service', { icon: 'split', tone: 'blue', sub: 'clusterIP: None', h: 52, tags: [tag('no VIP · no rules', 'slate')] }),
          db0: box(670, 150, 'orders-db-0', { icon: 'db', tone: 'violet', sub: '10.244.2.12 · primary', h: 52 }),
          db1: box(670, 300, 'orders-db-1', { icon: 'db', tone: 'violet', sub: '10.244.1.14 · replica', h: 52 }),
          dnsPanel: bottomPanel('nslookup in a prod Pod', [
            '> orders-db.prod.svc.cluster.local',
            '+   10.244.2.12, 10.244.1.14',
            '> orders-db-0.orders-db.prod.svc…',
            '+   10.244.2.12',
          ], { y: 438 }),
        },
        {
          dnsQ: link('checkout', 'dns', { fromSide: 't', toSide: 'l', label: 'orders-db-0.orders-db', tone: 'violet' }),
          toDb0: link('checkout', 'db0', { fromSide: 'r', toSide: 'l', label: ':5432 direct', tone: 'violet' }),
          sel0: link('headless', 'db0', { fromSide: 't', toSide: 'b', style: 'dashed', tone: 'slate' }),
          sel: link('headless', 'db1', { fromSide: 'r', toSide: 'l', style: 'dashed', tone: 'slate', label: 'selects' }),
        },
        [
          { path: ['dnsQ'], kind: 'query', bounce: true, back: 'ack', rate: 0.6 },
          { path: ['toDb0'], kind: 'http', bounce: true, back: 'ack', rate: 1.2 },
        ],
      ),
    },
    {
      short: 'At scale',
      chapter: 'tradeoff',
      title: 'Thousands of Services strain iptables mode',
      body: [
        'For a sale, <code>Checkout</code> grows to <code>250</code> Pods. At <code>100</code> per slice that needs <code>3</code> EndpointSlices, so replacing one Pod rewrites one slice, not a list of all <code>250</code>.',
        'The node datapath is the next limit. In <code>iptables</code> mode the first packet of a connection walks Service rules one by one: <code>O(n)</code> in Services. Each rule update is also <code>O(n)</code>, even if one Service changed.',
        '<code>nftables</code> mode uses one verdict-map lookup, roughly <code>O(1)</code>, and sends only what changed. The difference shows at tens of thousands of Services.',
      ],
      callout: { kind: 'tip', text: '<code>iptables</code> is still the default mode. Set <code>mode: nftables</code> explicitly in the kube-proxy config (Linux kernel 5.13 or later) rather than wait for a default to change.' },
      changes: [
        '+ Checkout ×250 Pods and three EndpointSlices',
        '~ One Pod replaced: only checkout-x9m4d is resent',
        '+ kube-proxy in iptables mode and in nftables mode',
        '~ Ready backends 2 → 250',
        '~ EndpointSlices 1 → 3',
        '+ iptables vs nftables at scale panel',
        '− Checkout, CoreDNS, orders-db Service and its Pods',
        '− nslookup in a prod Pod panel',
      ],
      metrics: { backends: 250, slices: 3, loss: 0, clientIp: null },
      scene: scaleScene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'What Services, EndpointSlices and kube-proxy give you',
      body: [
        `<ul class="takeaways">
          <li>Pod IPs change whenever a Pod is replaced. Clients call a <b>Service</b> by name; a <b>ClusterIP</b> is a stable virtual IP inside the cluster.</li>
          <li>The <b>EndpointSlice</b> controller lists every matching Pod with <code>ready</code> conditions, up to <code>100</code> per slice. Only ready Pods get traffic.</li>
          <li><b>kube-proxy</b> on each node turns the ClusterIP into a Pod IP with <b>DNAT</b> rules (<code>iptables</code> by default, <code>nftables</code> for scale).</li>
          <li><b>NodePort</b> opens <code>30000–32767</code> on every node; <b>LoadBalancer</b> puts a cloud L4 LB in front. <code>externalTrafficPolicy: Local</code> keeps the client IP but splits load by node.</li>
          <li>A <b>headless Service</b> (<code>clusterIP: None</code>) skips the VIP: DNS returns Pod IPs and StatefulSet Pod names.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Ingress &amp; the Gateway API</b>. One LoadBalancer per Service gets expensive; one shared L7 entry point routes by host and path.' },
      metrics: { backends: 250, slices: 3, loss: 0, clientIp: null },
      scene: scaleScene,
    },
  ],
};
