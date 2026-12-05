import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// The cast: Shoppers, Harbor Shop's public apps (Storefront, Checkout, Admin) in Namespace prod,
// the edge in front of them (cloud LBs → Ingress controller → Gateway in Namespace infra),
// the GatewayClass, and the security team's certs Namespace with the TLS Secret and a ReferenceGrant.
// Traffic flows top to bottom: edge in the middle row, apps in the bottom row (y = 318).
const APP_Y = 318;
const shoppers = (x, y, o = {}) => box(x, y, 'Shoppers', { icon: 'users', tone: 'slate', h: 46, ...o });
const prodNs = (o = {}) => zone(400, 310, 760, 130, 'prod', { tone: 'blue', ...o });
const storefront = (o = {}) => box(110, APP_Y, 'Storefront', { icon: 'cart', tone: 'orange', h: 52, ...o });
const checkout = (o = {}) => box(300, APP_Y, 'Checkout', { icon: 'service', tone: 'blue', h: 52, ...o });
const checkoutV2 = (o = {}) => box(500, APP_Y, 'checkout-v2', { icon: 'service', tone: 'blue', h: 52, ...o });
const admin = (o = {}) => box(690, APP_Y, 'Admin', { icon: 'gear', tone: 'slate', h: 52, ...o });
const cloudLb = (x, sub, o = {}) => box(x, 175, 'Cloud LB', { icon: 'globe', tone: 'blue', sub, h: 52, ...o });
const ingressCtl = (o = {}) => box(400, 175, 'Ingress controller', { icon: 'split', tone: 'blue', sub: 'Ingress-NGINX · 1 LB', h: 52, ...o });

// Gateway era (steps 4–11): Gateway in infra, centre top; GatewayClass top left.
const gwClass = (o = {}) => box(95, 40, 'GatewayClass', { icon: 'layers', tone: 'blue', sub: 'cluster-scoped', h: 44, ...o });
const infraNs = (o = {}) => zone(400, 107, 250, 150, 'infra', { tone: 'slate', sub: 'platform', ...o });
const gateway = (o = {}) => box(400, 115, 'Gateway harbor-gw', { icon: 'globe', tone: 'blue', sub: ':443 HTTPS · 1 IP', h: 56, ...o });
const oldIngress = (o = {}) => box(680, 107, 'Old Ingress', { icon: 'split', tone: 'slate', sub: 'serves shoppers · LB 2', h: 46, state: 'dim', ...o });
const certsNs = (o = {}) => zone(680, 113, 210, 170, 'certs', { tone: 'amber', sub: 'security', ...o });
const tlsSecret = (o = {}) => box(680, 80, 'harbor-shop-tls', { icon: 'key', tone: 'amber', sub: 'Secret', h: 40, ...o });
const grant = (o = {}) => box(680, 166, 'ReferenceGrant', { icon: 'shield', tone: 'amber', sub: 'from Gateway · infra', h: 40, ...o });

// Routes from the Gateway's bottom edge to each app, staggered so the elbows never cross.
const gwLinks = (o = {}) => ({
  in: link('shoppers', 'gateway', { fromSide: 'r', toSide: 'l', toShift: 14, label: 'HTTPS', tone: 'slate', ...o.in }),
  cls: link('gateway', 'gwClass', { fromSide: 'l', toSide: 'r', fromShift: -14, label: 'class', style: 'dashed', tone: 'blue', ...o.cls }),
  toStore: link('gateway', 'storefront', { fromSide: 'b', toSide: 't', fromShift: -45, mid: 0.42, label: '/', labelAt: 0.82, tone: 'orange', ...o.toStore }),
  toCheckout: link('gateway', 'checkout', { fromSide: 'b', toSide: 't', fromShift: -15, mid: 0.58, label: '/api', labelAt: 0.82, tone: 'blue', ...o.toCheckout }),
  toAdmin: link('gateway', 'admin', { fromSide: 'b', toSide: 't', fromShift: 45, mid: 0.42, label: '/admin', labelAt: 0.82, toShift: -30, tone: 'slate', ...o.toAdmin }),
});
const toV2 = (o = {}) => link('gateway', 'checkoutV2', { fromSide: 'b', toSide: 't', fromShift: 15, mid: 0.58, label: 'weight 10', labelAt: 0.82, tone: 'blue', ...o });

const gwTraffic = (canary = false) => [
  { path: ['in', 'toStore'], kind: 'http', bounce: true, back: 'ack', rate: 1.0 },
  canary
    ? { paths: [{ path: ['in', 'toCheckout'], weight: 0.9 }, { path: ['in', 'toV2'], weight: 0.1 }], pick: 'weights', kind: 'http', bounce: true, back: 'ack', rate: 1.6 }
    : { path: ['in', 'toCheckout'], kind: 'http', bounce: true, back: 'ack', rate: 1.2 },
  { path: ['in', 'toAdmin'], kind: 'http', bounce: true, back: 'ack', rate: 0.4 },
];

// Steps 8–11: cut over to the Gateway; the cert lives in certs, allowed by a ReferenceGrant.
const cutoverNodes = (o = {}) => ({
  shoppers: shoppers(80, 129, { sub: 'DNS → Gateway', ...o.shoppers }),
  gwClass: gwClass(o.gwClass),
  infra: infraNs(),
  gateway: gateway({ sub: ':443 · harbor-shop-tls', ...o.gateway }),
  certs: certsNs(),
  tlsSecret: tlsSecret(),
  grant: grant(),
  prod: prodNs({ sub: 'access: "true"' }),
  storefront: storefront({ sub: 'HTTPRoute /' }),
  checkout: checkout({ sub: 'v1 · weight 90' }),
  checkoutV2: checkoutV2({ sub: 'v2 · weight 10' }),
  admin: admin({ sub: 'HTTPRoute /admin' }),
});
const cutoverLinks = () => ({
  ...gwLinks({ toCheckout: { label: 'weight 90' } }),
  toV2: toV2(),
  certRef: link('gateway', 'tlsSecret', { fromSide: 'r', toSide: 'l', label: 'cert ref', tone: 'amber' }),
  allows: link('grant', 'tlsSecret', { fromSide: 't', toSide: 'b', label: 'allows', style: 'dashed', tone: 'amber' }),
});

const step10Scene = scene(
  {
    ...cutoverNodes({
      gwClass: { sub: 'CRDs v1.7.0' },
      gateway: { sub: 'proxy Pods · +1 L7 hop' },
    }),
    costPanel: panel(400, 440, 'What Gateway API costs', [
      '! CRDs to install and upgrade',
      '! controller proxy: +1 L7 hop',
      '! Core vs Extended: check conformance',
      '# ingress2gateway converts Ingress YAML',
    ], { w: 470 }),
  },
  cutoverLinks(),
  gwTraffic(true),
);

export default {
  id: 'ingress-gateway-api',
  title: 'Ingress & the Gateway API',
  summary: 'From one cloud LB per Service to Ingress to Gateway API: one shared edge, canary weights, namespace consent.',
  minutes: 11,
  level: 'intermediate',
  // Goal 3 (annotations + retirement) is taught in step 3; the recap only repeats it.
  checks: { ignore: ['goal-step@goal 3'] },
  metrics: [
    { key: 'lbs', label: 'Public LBs', better: 'lower' },
    { key: 'routes', label: 'Routes attached', better: 'higher' },
    { key: 'canary', label: 'Canary v2 share', unit: '%' },
    { key: 'api', label: 'Routing API' },
  ],
  legend: [
    ['http', 'HTTPS request'],
    ['ack', 'response'],
    ['fail', '404: no route'],
  ],
  goals: [
    { text: 'Why one LoadBalancer Service per app gets expensive', step: 1 },
    { text: 'How an Ingress and its controller route by host and path', step: 2 },
    { text: 'Why annotations and the Ingress-NGINX retirement push teams to Gateway API', step: 3 },
    { text: 'Who owns GatewayClass, Gateway and HTTPRoute', step: 4 },
    { text: 'How allowedRoutes and ReferenceGrant gate cross-namespace references', step: 6 },
    { text: 'How HTTPRoute weights and header matches run a canary', step: 7 },
  ],
  quiz: [
    {
      q: 'The Checkout team’s HTTPRoute in <code>prod</code> names <code>parentRefs: infra/harbor-gw</code> and reports <code>Accepted: False</code>, reason <code>NotAllowedByListeners</code>. What fixes it?',
      options: [
        'A ReferenceGrant in prod that allows the Gateway in infra',
        'The listener’s allowedRoutes selecting the prod namespace',
        'Raising the backendRef weight on the Checkout Service',
      ],
      answer: 1,
      why: 'Route attachment is controlled by the Gateway’s listener: <code>allowedRoutes.namespaces.from</code> defaults to <code>Same</code>. A <code>Selector</code> (or <code>All</code>) lets <code>prod</code> attach. ReferenceGrant covers a different case: a reference to an object in another namespace, such as a Secret or a backend Service.',
    },
    {
      q: 'An HTTPRoute rule lists <code>checkout-v1</code> with <code>weight: 90</code> and <code>checkout-v2</code> with <code>weight: 30</code>. What share of requests reaches v2?',
      options: [
        '25%, since weights are divided by their sum',
        '30%, since each weight is a percentage',
        '10%, since weights above 100 total are capped',
      ],
      answer: 0,
      why: 'Weights are proportional, not percentages: v2 gets <code>30 / (90 + 30) = 25%</code>. The weights need not add up to 100.',
    },
    {
      q: 'The Gateway in <code>infra</code> points its HTTPS listener at Secret <code>harbor-shop-tls</code> in <code>certs</code>, and the listener reports <code>RefNotPermitted</code>. Where does the ReferenceGrant go?',
      options: [
        'In infra, next to the Gateway that makes the reference',
        'On the GatewayClass, so it applies to every Gateway',
        'In certs, created by the owner of the Secret',
      ],
      answer: 2,
      why: 'A ReferenceGrant lives in the namespace of the object being referenced, so that object’s owner consents. If the Gateway’s side could grant itself access, any team could read another team’s Secrets.',
    },
    {
      q: 'Harbor Shop’s canary ran on Ingress-NGINX. Why did it not carry over to another Ingress controller unchanged?',
      options: [
        'Ingress v1 allows only one Service behind each host name',
        'The weights lived in vendor annotations, not Ingress fields',
        'Canaries need a separate L4 load balancer per version',
      ],
      answer: 1,
      why: 'The Ingress spec has no field for weights or header matches, so each controller defines its own annotations, such as Ingress-NGINX’s <code>canary-weight</code>. Another controller ignores them. HTTPRoute makes <code>weight</code> and header <code>matches</code> part of the API.',
    },
  ],
  steps: [
    {
      short: 'LB sprawl',
      chapter: 'setup',
      title: 'One cloud load balancer per public app',
      body: [
        'Harbor Shop exposes three apps: <code>Storefront</code>, <code>Checkout</code> and <code>Admin</code>. Each has a Service of <code>type: LoadBalancer</code>, so the cloud provider creates one load balancer per Service.',
        'These are usually <span class="term">L4 load balancers</span>: they forward TCP connections by IP and port and never read the HTTP request. Each app terminates its own TLS, with its own hostname and certificate.',
        'Three apps mean three public IPs, three load balancers on the bill and three certificates to renew. Every new app adds one of each.',
      ],
      callout: {
        kind: 'insight',
        text: 'Nothing is broken yet. The cost simply grows with every app you publish, and so do the places where TLS is configured.',
      },
      metrics: { lbs: 3, routes: null, canary: null, api: 'Service LB' },
      scene: scene(
        {
          shoppers: shoppers(400, 58),
          lbStore: cloudLb(110, 'IP 1 · TLS'),
          lbCheckout: cloudLb(300, 'IP 2 · TLS'),
          lbAdmin: cloudLb(690, 'IP 3 · TLS'),
          prod: prodNs(),
          storefront: storefront({ sub: 'type: LoadBalancer' }),
          checkout: checkout({ sub: 'type: LoadBalancer' }),
          admin: admin({ sub: 'type: LoadBalancer' }),
          sprawlPanel: panel(400, 440, 'Service type: LoadBalancer × 3', [
            '! 3 public IPs · 3 cloud LBs billed',
            '! 3 TLS certificates in 3 apps',
            '# L4: forwards TCP, never reads HTTP',
          ], { w: 420 }),
        },
        {
          s1: link('shoppers', 'lbStore', { fromSide: 'b', toSide: 't', fromShift: -20, mid: 0.3, label: 'harbor.shop', tone: 'slate' }),
          s2: link('shoppers', 'lbCheckout', { fromSide: 'b', toSide: 't', fromShift: 0, mid: 0.65, label: 'api.harbor.shop', tone: 'slate' }),
          s3: link('shoppers', 'lbAdmin', { fromSide: 'b', toSide: 't', fromShift: 20, mid: 0.3, label: 'admin.harbor.shop', tone: 'slate' }),
          l1: link('lbStore', 'storefront', { fromSide: 'b', toSide: 't', label: 'TCP 443', tone: 'orange' }),
          l2: link('lbCheckout', 'checkout', { fromSide: 'b', toSide: 't', label: 'TCP 443', tone: 'blue' }),
          l3: link('lbAdmin', 'admin', { fromSide: 'b', toSide: 't', label: 'TCP 443', tone: 'slate' }),
        },
        [
          { path: ['s1', 'l1'], kind: 'http', bounce: true, back: 'ack', rate: 1.0 },
          { path: ['s2', 'l2'], kind: 'http', bounce: true, back: 'ack', rate: 1.2 },
          { path: ['s3', 'l3'], kind: 'http', bounce: true, back: 'ack', rate: 0.4 },
        ],
      ),
    },
    {
      short: 'Ingress',
      chapter: 'solution',
      title: 'One Ingress routes by host and path',
      body: [
        'An <span class="term">Ingress</span> (<code>networking.k8s.io/v1</code>) is a list of HTTP rules: host and path → Service. An <span class="term">Ingress controller</span>, here the community Ingress-NGINX, runs as Pods behind a single LoadBalancer Service and turns those rules into proxy config.',
        'Harbor Shop now serves <code>harbor.shop/</code>, <code>/api</code> and <code>/admin</code> from one IP. TLS ends at the controller with one certificate, and the three apps drop back to plain <code>ClusterIP</code> Services.',
      ],
      callout: {
        kind: 'warn',
        text: 'An Ingress does nothing on its own: without a controller watching it, no traffic moves. And Ingress only routes HTTP and HTTPS.',
      },
      changes: [
        '+ Ingress controller (Ingress-NGINX) behind one cloud LB',
        '− Three per-app cloud LBs',
        '~ Apps become ClusterIP Services',
        '~ Public LBs 3 → 1',
        '~ Routing API Service LB → Ingress v1',
        '+ Ingress harbor rules panel',
        '− Service type: LoadBalancer × 3 panel',
      ],
      metrics: { lbs: { v: 1, tone: 'good' }, routes: null, canary: null, api: 'Ingress v1' },
      scene: scene(
        {
          shoppers: shoppers(400, 58),
          ingress: ingressCtl(),
          prod: prodNs(),
          storefront: storefront({ sub: 'ClusterIP' }),
          checkout: checkout({ sub: 'ClusterIP' }),
          admin: admin({ sub: 'ClusterIP' }),
          ingressPanel: panel(400, 440, 'Ingress harbor · networking.k8s.io/v1', [
            '  host: harbor.shop   tls: harbor-tls',
            '+ /       → storefront:80',
            '+ /api    → checkout:80',
            '+ /admin  → admin:80',
          ], { w: 420 }),
        },
        {
          in: link('shoppers', 'ingress', { fromSide: 'b', toSide: 't', label: 'HTTPS harbor.shop', tone: 'slate' }),
          toStore: link('ingress', 'storefront', { fromSide: 'b', toSide: 't', fromShift: -40, mid: 0.26, label: '/', tone: 'orange' }),
          toCheckout: link('ingress', 'checkout', { fromSide: 'b', toSide: 't', fromShift: -10, mid: 0.43, label: '/api', tone: 'blue' }),
          toAdmin: link('ingress', 'admin', { fromSide: 'b', toSide: 't', fromShift: 40, mid: 0.26, label: '/admin', tone: 'slate' }),
        },
        [
          { path: ['in', 'toStore'], kind: 'http', bounce: true, back: 'ack', rate: 1.0 },
          { path: ['in', 'toCheckout'], kind: 'http', bounce: true, back: 'ack', rate: 1.2 },
          { path: ['in', 'toAdmin'], kind: 'http', bounce: true, back: 'ack', rate: 0.4 },
        ],
      ),
    },
    {
      short: 'Annotations',
      chapter: 'problem',
      title: 'Annotation soup, then a retired controller',
      body: [
        'Checkout wants a canary: 10% of requests to <code>checkout-v2</code>, and testers sent there by a header. The Ingress spec has no field for weights or header matches, so each controller invents <span class="term">annotations</span>: free-form strings on the object.',
        'On Ingress-NGINX that takes a second Ingress carrying <code>canary: "true"</code>, <code>canary-weight: "10"</code> and <code>canary-by-header</code> annotations. None of it ports to another controller, and the Kubernetes docs call the Ingress API frozen.',
        'In November 2025 Kubernetes announced Ingress-NGINX’s retirement: maintenance ended in March 2026, with no more releases or security fixes.',
      ],
      callout: {
        kind: 'warn',
        text: 'Existing Ingress-NGINX installs keep running, but new vulnerabilities stay unpatched. The announcement points to Gateway API as the modern replacement.',
      },
      changes: [
        '+ checkout-v2 behind a canary Ingress',
        '~ Ingress controller marked retired (Ingress-NGINX)',
        '~ Canary v2 share — → 10% (via annotations)',
        '~ Routing API Ingress v1 → annotations',
        '+ Ingress checkout-canary annotations panel',
        '− Ingress harbor rules panel',
      ],
      metrics: { lbs: 1, routes: null, canary: { v: 10, tone: 'warn' }, api: { v: 'annotations', tone: 'bad' } },
      scene: scene(
        {
          shoppers: shoppers(400, 58),
          ingress: ingressCtl({ sub: 'Ingress-NGINX · retired' }),
          prod: prodNs(),
          storefront: storefront({ sub: 'ClusterIP' }),
          checkout: checkout({ sub: 'v1 · 90%' }),
          checkoutV2: checkoutV2({ sub: 'canary Ingress · 10%' }),
          admin: admin({ sub: 'ClusterIP' }),
          annoPanel: panel(400, 440, 'Ingress checkout-canary (2nd object)', [
            '! …/canary: "true"',
            '! …/canary-weight: "10"',
            '! …/canary-by-header: x-canary',
            '# … = nginx.ingress.kubernetes.io',
          ], { w: 420 }),
        },
        {
          in: link('shoppers', 'ingress', { fromSide: 'b', toSide: 't', label: 'HTTPS harbor.shop', tone: 'slate' }),
          toStore: link('ingress', 'storefront', { fromSide: 'b', toSide: 't', fromShift: -40, mid: 0.26, label: '/', tone: 'orange' }),
          toCheckout: link('ingress', 'checkout', { fromSide: 'b', toSide: 't', fromShift: -10, mid: 0.43, label: '/api', tone: 'blue' }),
          toV2: link('ingress', 'checkoutV2', { fromSide: 'b', toSide: 't', fromShift: 10, mid: 0.43, tone: 'amber' }),
          toAdmin: link('ingress', 'admin', { fromSide: 'b', toSide: 't', fromShift: 40, mid: 0.26, label: '/admin', tone: 'slate' }),
        },
        [
          { path: ['in', 'toStore'], kind: 'http', bounce: true, back: 'ack', rate: 1.0 },
          { paths: [{ path: ['in', 'toCheckout'], weight: 0.9 }, { path: ['in', 'toV2'], weight: 0.1 }], pick: 'weights', kind: 'http', bounce: true, back: 'ack', rate: 1.6 },
          { path: ['in', 'toAdmin'], kind: 'http', bounce: true, back: 'ack', rate: 0.4 },
        ],
      ),
    },
    {
      short: 'Gateway API',
      chapter: 'solution',
      title: 'Gateway API splits the job across three roles',
      body: [
        '<span class="term">Gateway API</span> (<code>gateway.networking.k8s.io/v1</code>) replaces annotations with typed resources, one per role.',
        '<ul><li><span class="term">GatewayClass</span> (cluster-scoped): which controller implements Gateways, such as Envoy Gateway, Cilium or a cloud’s own.</li> <li><span class="term">Gateway</span>: the platform team’s listener in <code>infra</code>, with port, TLS and one IP.</li> <li><span class="term">HTTPRoute</span>: each app team’s paths, headers and weights, in its own namespace.</li></ul>',
        'Gateway API ships as CRDs; k3s v1.35.11, for example, installs v1.7.0. Until cutover the old Ingress keeps serving shoppers, so for now there are two LBs.',
      ],
      callout: {
        kind: 'insight',
        text: 'Each role edits only its own object. The Checkout team can change its routes without touching the listener, the certificate or another team’s paths.',
      },
      changes: [
        '+ GatewayClass (cluster-scoped)',
        '+ Gateway harbor-gw in Namespace infra',
        '+ HTTPRoutes for /, /api and /admin in prod (dashed: not tested yet)',
        '~ Ingress controller → Old Ingress, still serving shoppers',
        '− checkout-v2 (canary not ported yet)',
        '~ Public LBs 1 → 2 during migration',
        '~ Canary v2 share 10% → — (not on the Gateway yet)',
        '~ Routing API annotations → Gateway v1',
        '+ Who owns what panel',
        '− Ingress checkout-canary annotations panel',
      ],
      metrics: { lbs: { v: 2, tone: 'warn' }, routes: null, canary: null, api: 'Gateway v1' },
      scene: scene(
        {
          shoppers: shoppers(80, 129, { sub: 'test traffic' }),
          gwClass: gwClass(),
          infra: infraNs(),
          gateway: gateway(),
          oldIngress: oldIngress(),
          prod: prodNs(),
          storefront: storefront({ sub: 'HTTPRoute /' }),
          checkout: checkout({ sub: 'HTTPRoute /api' }),
          admin: admin({ sub: 'HTTPRoute /admin' }),
          rolesPanel: panel(400, 440, 'Who owns what', [
            '> GatewayClass  → infrastructure provider',
            '> Gateway       → platform team (infra)',
            '> HTTPRoute ×3  → app teams (prod)',
          ], { w: 420 }),
        },
        gwLinks({
          toStore: { style: 'dashed' },
          toCheckout: { style: 'dashed' },
          toAdmin: { style: 'dashed' },
        }),
        [],
      ),
    },
    {
      short: 'Refused',
      chapter: 'problem',
      title: 'The Gateway ignores routes from other namespaces',
      body: [
        'The app teams apply their HTTPRoutes in <code>prod</code>, each with <code>parentRefs</code> naming <code>harbor-gw</code> in <code>infra</code>. Before moving DNS, the platform team sends test requests to the Gateway: every path returns <code>404</code>.',
        'The Gateway’s status shows <code>attachedRoutes: 0</code>, and each route reports <code>Accepted: False</code>, reason <code>NotAllowedByListeners</code>. A listener’s <code>allowedRoutes</code> defaults to <code>from: Same</code>: only routes in the Gateway’s own namespace may attach.',
      ],
      callout: {
        kind: 'insight',
        text: 'Attachment is a handshake. The route names the Gateway it wants. The Gateway decides which namespaces it trusts, so no route can claim a public IP alone.',
      },
      changes: [
        '~ All three HTTPRoutes: Accepted: False',
        '~ Test requests sent: Gateway → apps links fail with 404',
        '~ Routes attached — → 0',
        '+ HTTPRoute status panel',
        '− Who owns what panel',
      ],
      metrics: { lbs: 2, routes: { v: 0, tone: 'bad' }, canary: null, api: 'Gateway v1' },
      scene: scene(
        {
          shoppers: shoppers(80, 129, { sub: 'test traffic' }),
          gwClass: gwClass(),
          infra: infraNs(),
          gateway: gateway({ sub: 'allowedRoutes: Same' }),
          oldIngress: oldIngress(),
          prod: prodNs(),
          storefront: storefront({ sub: 'HTTPRoute /', tags: [tag('not accepted', 'red')] }),
          checkout: checkout({ sub: 'HTTPRoute /api', tags: [tag('not accepted', 'red')] }),
          admin: admin({ sub: 'HTTPRoute /admin', tags: [tag('not accepted', 'red')] }),
          statusPanel: panel(400, 440, 'HTTPRoute status (prod)', [
            '! Accepted: False',
            '! reason: NotAllowedByListeners',
            '# listener default: allowedRoutes',
            '#   namespaces: { from: Same }',
          ], { w: 420 }),
        },
        gwLinks({
          toStore: { style: 'fail', label: '404' },
          toCheckout: { style: 'fail', label: '404' },
          toAdmin: { style: 'fail', label: '404' },
        }),
        [
          { path: ['in', 'toStore'], kind: 'fail', rate: 0.8 },
          { path: ['in', 'toCheckout'], kind: 'fail', rate: 0.9 },
          { path: ['in', 'toAdmin'], kind: 'fail', rate: 0.5 },
        ],
      ),
    },
    {
      short: 'allowedRoutes',
      chapter: 'solution',
      title: 'allowedRoutes opens the listener to labelled namespaces',
      body: [
        'The platform team edits one listener field: <code>allowedRoutes.namespaces.from: Selector</code>, matching namespaces labelled <code>harbor.shop/gateway-access: "true"</code>. They label <code>prod</code> and nothing else.',
        'All three routes turn <code>Accepted: True</code>, and the Gateway reports <code>attachedRoutes: 3</code>. A route from <code>staging</code> that names <code>harbor-gw</code> stays refused until its namespace gets the label.',
      ],
      callout: {
        kind: 'tip',
        text: '<code>from: All</code> also works, but then any namespace can publish paths on your public IP. A label selector keeps the platform team in charge of who may attach.',
      },
      changes: [
        '~ Gateway listener: allowedRoutes from Selector',
        '~ Namespace prod labelled gateway-access: "true"',
        '~ All three HTTPRoutes accepted, links carry traffic',
        '~ Routes attached 0 → 3',
        '+ Gateway harbor-gw listener panel',
        '− HTTPRoute status panel',
      ],
      metrics: { lbs: 2, routes: { v: 3, tone: 'good' }, canary: null, api: 'Gateway v1' },
      scene: scene(
        {
          shoppers: shoppers(80, 129, { sub: 'test traffic' }),
          gwClass: gwClass(),
          infra: infraNs(),
          gateway: gateway({ sub: 'allowedRoutes: Selector' }),
          oldIngress: oldIngress(),
          prod: prodNs({ sub: 'access: "true"' }),
          storefront: storefront({ sub: 'HTTPRoute /', tags: [tag('accepted', 'green')] }),
          checkout: checkout({ sub: 'HTTPRoute /api', tags: [tag('accepted', 'green')] }),
          admin: admin({ sub: 'HTTPRoute /admin', tags: [tag('accepted', 'green')] }),
          listenerPanel: panel(400, 440, 'Gateway harbor-gw · listener https', [
            '  allowedRoutes:',
            '    namespaces:',
            '+     from: Selector',
            '+     selector: gateway-access: "true"',
          ], { w: 420 }),
        },
        gwLinks(),
        gwTraffic(),
      ),
    },
    {
      short: 'Canary',
      chapter: 'technique',
      title: 'Canary weights and header matches are plain fields',
      body: [
        'The Checkout team edits only its own HTTPRoute. One rule lists two <code>backendRefs</code>: <code>checkout-v1</code> with <code>weight: 90</code> and <code>checkout-v2</code> with <code>weight: 10</code>. Weights are proportional, so v2 gets <code>10 / (90 + 10) = 10%</code>.',
        'A second rule also matches the header <code>x-canary: true</code> and sends testers to v2 every time: the more specific match wins.',
        'In a k3s v1.35 lab with Traefik 3.7 as Gateway controller, 1,000 requests split exactly 900 / 100. The spec allows some error, so other controllers may split less evenly.',
      ],
      callout: {
        kind: 'tip',
        text: 'Rolling back is one edit: set v2’s <code>weight</code> to <code>0</code>. Weights and header matches are fields of the standard API, not one vendor’s annotations.',
      },
      changes: [
        '+ checkout-v2 as a second backendRef',
        '~ /api split: weight 90 to v1, weight 10 to v2',
        '~ Canary v2 share — → 10%',
        '+ HTTPRoute checkout panel',
        '− Gateway harbor-gw listener panel',
      ],
      metrics: { lbs: 2, routes: 3, canary: { v: 10, tone: 'good' }, api: 'Gateway v1' },
      scene: scene(
        {
          shoppers: shoppers(80, 129, { sub: 'test traffic' }),
          gwClass: gwClass(),
          infra: infraNs(),
          gateway: gateway(),
          oldIngress: oldIngress(),
          prod: prodNs({ sub: 'access: "true"' }),
          storefront: storefront({ sub: 'HTTPRoute /' }),
          checkout: checkout({ sub: 'v1 · weight 90' }),
          checkoutV2: checkoutV2({ sub: 'v2 · weight 10' }),
          admin: admin({ sub: 'HTTPRoute /admin' }),
          routePanel: panel(400, 440, 'HTTPRoute checkout (prod)', [
            '+ /api + x-canary: true → v2',
            '> /api → checkout-v1  weight 90',
            '> /api → checkout-v2  weight 10',
            '# 10 / (90 + 10) = 10% of requests',
          ], { w: 420 }),
        },
        { ...gwLinks({ toCheckout: { label: 'weight 90' } }), toV2: toV2() },
        gwTraffic(true),
      ),
    },
    {
      short: 'RefGrant',
      chapter: 'technique',
      title: 'ReferenceGrant: the owner of the target must agree',
      body: [
        'Cutover needs the real certificate. The security team keeps Secret <code>harbor-shop-tls</code> in its own <code>certs</code> namespace, and the Gateway’s listener now points at it.',
        'A reference into another namespace is invalid by default: the listener reports <code>ResolvedRefs: False</code>, reason <code>RefNotPermitted</code>. So the security team adds a <span class="term">ReferenceGrant</span> in <code>certs</code>: from Gateways in <code>infra</code>, to that Secret.',
        'HTTPS now works, DNS moves to the Gateway, and the old Ingress and its LB are deleted.',
      ],
      callout: {
        kind: 'insight',
        text: 'The grant lives in the namespace being referenced, so its owner consents. The same rule applies when an HTTPRoute sends traffic to a Service in another namespace.',
      },
      changes: [
        '+ Namespace certs with Secret harbor-shop-tls',
        '+ ReferenceGrant in certs allowing Gateways from infra',
        '+ Gateway → Secret cert ref',
        '− Old Ingress and its LB',
        '~ Shoppers: DNS → Gateway',
        '~ Public LBs 2 → 1',
        '+ ReferenceGrant panel',
        '− HTTPRoute checkout panel',
      ],
      metrics: { lbs: { v: 1, tone: 'good' }, routes: 3, canary: 10, api: 'Gateway v1' },
      scene: scene(
        {
          ...cutoverNodes(),
          grantPanel: panel(400, 440, 'ReferenceGrant (namespace certs)', [
            '  from: Gateway · namespace infra',
            '  to:   Secret harbor-shop-tls',
            '+ listener ResolvedRefs: True',
            '+ DNS → Gateway · old Ingress deleted',
          ], { w: 420 }),
        },
        cutoverLinks(),
        gwTraffic(true),
      ),
    },
    {
      short: 'L4 vs L7',
      chapter: 'insight',
      title: 'An L4 load balancer moves bytes; a Gateway reads requests',
      body: [
        'Step back to where Harbor Shop started. A LoadBalancer Service works at L4: it sees only an IP and a port. So it needs one IP per app and leaves TLS to the app.',
        'A Gateway listener works at <span class="term">L7</span>: it terminates TLS, reads the host, path and headers, and picks a backend per request. That is what lets three apps, a canary and one certificate share a single IP.',
        'Gateway API is not HTTP-only: v1.7.0’s standard CRDs also include GRPCRoute, TLSRoute, TCPRoute and UDPRoute.',
      ],
      callout: {
        kind: 'tip',
        text: 'Keep a plain LoadBalancer Service when there is nothing to route: one non-HTTP app on one port needs no proxy in front of it.',
      },
      changes: [
        '~ Gateway highlighted: L7, TLS ends here',
        '+ L4 LB vs L7 Gateway panel',
        '− ReferenceGrant panel',
      ],
      metrics: { lbs: 1, routes: 3, canary: 10, api: 'Gateway v1' },
      scene: scene(
        {
          ...cutoverNodes({ gateway: { sub: 'L7 · TLS ends here', tone: 'green' } }),
          layerPanel: panel(400, 440, 'L4 LoadBalancer vs L7 Gateway', [
            '# L4 LB: IP + port · 1 IP per app',
            '# L4 LB: TLS passes through to app',
            '+ Gateway: host, path, header, weight',
            '+ Gateway: TLS at listener · 1 IP',
          ], { w: 420 }),
        },
        cutoverLinks(),
        gwTraffic(true),
      ),
    },
    {
      short: 'Costs',
      chapter: 'tradeoff',
      title: 'What Gateway API costs',
      body: [
        'Gateway API is not free. Its CRDs must be installed and upgraded with the cluster, unless your distribution ships them. A controller must be chosen and run. Most run proxy Pods in the cluster, an L7 hop that a plain L4 load balancer never added.',
        'Support is uneven: each feature is Core, Extended or implementation-specific. Request <code>timeouts</code>, for example, are Extended, so check your controller’s conformance report.',
        'Migration takes work too: <code>ingress2gateway</code> converts Ingress objects and common provider annotations, but its output needs review.',
      ],
      callout: {
        kind: 'insight',
        text: 'The payoff is portability and ownership: routes are standard YAML any team can read, and each team edits only its own objects.',
      },
      changes: [
        '~ GatewayClass: CRDs v1.7.0 to install and upgrade',
        '~ Gateway: proxy Pods, +1 L7 hop',
        '+ What Gateway API costs panel',
        '− L4 LoadBalancer vs L7 Gateway panel',
      ],
      metrics: { lbs: 1, routes: 3, canary: 10, api: 'Gateway v1' },
      scene: step10Scene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'What Ingress and Gateway API give Harbor Shop',
      body: [
        `<ul class="takeaways">
          <li>A LoadBalancer Service is <b>L4</b>: one IP, one cloud LB and one TLS setup per app. An L7 edge shares one IP across many apps.</li>
          <li><b>Ingress</b> routes HTTP by host and path, but only through a controller, and anything more (canaries, header matches) lives in vendor <b>annotations</b>. The Ingress API is frozen, and Ingress-NGINX was retired in March 2026.</li>
          <li><b>Gateway API</b> splits ownership: <b>GatewayClass</b> (provider), <b>Gateway</b> (platform team), <b>HTTPRoute</b> (app teams).</li>
          <li>Cross-namespace links need consent: a listener’s <code>allowedRoutes</code> (default <code>Same</code>) for route attachment, a <b>ReferenceGrant</b> in the target namespace for Secrets and Services.</li>
          <li>Canaries are proportional <code>weight</code> fields plus header <code>matches</code>, at the cost of CRDs, a controller and an extra L7 hop.</li>
        </ul>`,
      ],
      callout: {
        kind: 'next',
        text: 'Next up: <b>NetworkPolicies &amp; Zero-Trust Traffic</b>. Traffic now reaches the right Pods from outside; next, decide which Pods may talk to each other inside.',
      },
      metrics: { lbs: 1, routes: 3, canary: 10, api: 'Gateway v1' },
      scene: step10Scene,
    },
  ],
};
