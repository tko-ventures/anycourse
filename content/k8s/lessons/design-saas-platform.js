import { box, log, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// The cast: Shoppers → (per-app LBs, later one Gateway) → prod Namespace holding two rows of
// Pods (Storefront, Checkout; each cell is one Pod, its letter the zone it runs in) → Orders DB
// and CoreDNS on the right. Add-ons the platform team installs line up along the top as they
// arrive; Prometheus sits bottom right, the step's config card bottom left.
const shoppers = (o = {}) => box(70, 240, 'Shoppers', { icon: 'users', tone: 'slate', sub: 'harbor.shop', ...o });
const gateway = (o = {}) => box(212, 240, 'harbor-gw', { icon: 'globe', tone: 'blue', sub: 'Gateway · infra', ...o });
const lbSf = () => box(212, 190, 'LB storefront', { icon: 'split', tone: 'slate', sub: 'own IP + cert', h: 44 });
const lbCo = () => box(212, 290, 'LB checkout', { icon: 'split', tone: 'slate', sub: 'own IP + cert', h: 44 });
const prodZone = (sub) => zone(470, 240, 300, 220, 'prod', { tone: 'blue', sub });
const pods = (y, label, keys, o = {}) => log(470, y, label, { keys, from: 0, to: keys.length, slots: 6, labelAt: 'top', offsets: false, ...o });
const storefront = (keys, o = {}) => pods(190, 'Storefront Pods', keys, { tone: 'orange', ...o });
const checkout = (keys, o = {}) => pods(290, 'Checkout Pods', keys, o);
const ordersDb = (o = {}) => box(728, 240, 'Orders DB', { icon: 'db', tone: 'violet', sub: 'next lesson', ...o });
const coreDns = (o = {}) => box(722, 345, 'CoreDNS', { icon: 'globe', tone: 'blue', sub: 'kube-system', h: 44, ...o });
const card = (title, lines) => panel(250, 440, title, lines, { w: 470 });
const prometheus = (o = {}) => box(600, 445, 'Prometheus', { icon: 'bell', tone: 'pink', sub: '+ kube-state-metrics', ...o });

// Add-ons along the top, left to right in the order they never move.
const ADDONS = {
  karpenter: (o) => box(70, 52, 'Karpenter', { icon: 'controller', tone: 'blue', h: 40, ...o }),
  cni: (o) => box(215, 52, 'Calico/Cilium', { icon: 'split', tone: 'blue', h: 40, ...o }),
  eso: (o) => box(385, 52, 'External Secrets', { icon: 'key', tone: 'amber', h: 40, ...o }),
  admission: (o) => box(560, 52, 'Admission', { icon: 'shield', tone: 'amber', h: 40, ...o }),
  kubectl: (o) => box(722, 52, 'CI kubectl', { icon: 'gear', tone: 'slate', h: 40, ...o }),
  argo: (o) => box(722, 52, 'Argo CD', { icon: 'layers', tone: 'blue', h: 40, ...o }),
};

// Traffic paths. state: 'ok' carries requests, 'denied' fails halfway.
const style = (state, tone) => (state === 'denied' ? { style: 'fail' } : { tone });

function world({ edge = 'gw', gw = 'ok', sf, co, zoneSub, db = 'ok', dns = null, sfDb = false, top = {}, prom = null, c, extra = {} }) {
  const nodes = { shoppers: shoppers(), prod: prodZone(zoneSub), sf: storefront(...sf), co: checkout(...co), ordersDb: ordersDb() };
  const links = {};
  const flows = [];
  if (edge === 'lbs') {
    Object.assign(nodes, { lbSf: lbSf(), lbCo: lbCo() });
    links.s2lbs = link('shoppers', 'lbSf', { fromSide: 'r', toSide: 'l', tone: 'slate' });
    links.s2lbc = link('shoppers', 'lbCo', { fromSide: 'r', toSide: 'l', tone: 'slate' });
    links.lbs2sf = link('lbSf', 'sf', { tone: 'slate' });
    links.lbc2co = link('lbCo', 'co', { tone: 'slate' });
    flows.push({ path: ['s2lbs', 'lbs2sf'], kind: 'http', bounce: true, back: 'ack', rate: 0.8 });
    flows.push({ path: ['s2lbc', 'lbc2co'], kind: 'http', bounce: true, back: 'ack', rate: 0.6 });
  } else {
    nodes.gw = gateway(gw === 'denied' ? { tags: [tag('502 Bad Gateway', 'red')] } : {});
    links.s2g = link('shoppers', 'gw', { tone: 'blue' });
    links.g2sf = link('gw', 'sf', { fromSide: 'r', toSide: 'l', fromShift: -8, ...style(gw, 'blue') });
    links.g2co = link('gw', 'co', { fromSide: 'r', toSide: 'l', fromShift: 8, ...style(gw, 'blue') });
    if (gw === 'denied') {
      flows.push({ path: ['s2g'], kind: 'http', bounce: true, back: 'denied', rate: 0.8 });
      flows.push({ path: ['g2sf'], kind: 'denied', rate: 0.8 }, { path: ['g2co'], kind: 'denied', rate: 0.6 });
    } else {
      flows.push({ path: ['s2g', 'g2sf'], kind: 'http', bounce: true, back: 'ack', rate: 0.8 });
      flows.push({ path: ['s2g', 'g2co'], kind: 'http', bounce: true, back: 'ack', rate: 0.6 });
    }
  }
  links.co2db = link('co', 'ordersDb', { fromSide: 'r', toSide: 'l', fromShift: -6, toShift: 10, label: ':5432', ...style(db, 'violet') });
  flows.push(db === 'denied' ? { path: ['co2db'], kind: 'denied', rate: 0.6 } : { path: ['co2db'], kind: 'query', bounce: true, back: 'ack', rate: 0.6 });
  if (sfDb) {
    links.sf2db = link('sf', 'ordersDb', { fromSide: 'r', toSide: 'l', toShift: -10, style: 'fail' });
    flows.push({ path: ['sf2db'], kind: 'denied', rate: 0.5 });
  }
  if (dns) {
    nodes.coreDns = coreDns();
    links.co2dns = link('co', 'coreDns', { fromSide: 'r', toSide: 'l', fromShift: 6, label: ':53', ...style(dns, 'violet') });
    flows.push(dns === 'denied' ? { path: ['co2dns'], kind: 'denied', rate: 0.6 } : { path: ['co2dns'], kind: 'query', bounce: true, back: 'ack', rate: 0.5 });
  }
  for (const [id, o] of Object.entries(top)) nodes[id] = ADDONS[id](o);
  if (prom) {
    nodes.prom = prometheus(prom);
    links.scrape = link('prom', 'co', { fromSide: 't', toSide: 'b', style: 'dashed', tone: 'pink' });
    flows.push({ path: ['scrape'], kind: 'watch', bounce: true, back: 'watch', rate: 0.4 });
  }
  if (c) nodes.card = c;
  for (const [id, l] of Object.entries(extra.links ?? {})) links[id] = l;
  flows.push(...(extra.flows ?? []));
  return scene(nodes, links, flows);
}

// Pods: [keys, options]. Each letter is the zone a Pod runs in.
const SPREAD = ['abc', { sub: 'maxSkew 1 · PDB maxUnavailable 1' }];
const SALE = ['abcabc', { sub: 'HPA 3–12 · 50% CPU · sale: 6' }];
const SF3 = ['abc', { tone: 'orange', sub: 'maxSkew 1 · PDB maxUnavailable 1' }];
const ALL_TOP = { karpenter: {}, cni: {}, eso: {}, admission: {}, argo: {} };

const argoSync = {
  links: { sync: link('argo', 'admission', { tone: 'blue' }) },
  flows: [{ path: ['sync'], kind: 'watch', rate: 0.5 }],
};

const billScene = world({
  sf: SF3,
  co: SALE,
  zoneSub: 'hardened',
  dns: 'ok',
  top: {
    karpenter: { tags: [tag('upgrade', 'amber')] },
    cni: { tags: [tag('upgrade', 'amber')] },
    eso: { tags: [tag('upgrade', 'amber')] },
    admission: { tags: [tag('in API server', 'green')] },
    argo: { tags: [tag('upgrade', 'amber')] },
  },
  prom: { tags: [tag('upgrade', 'amber')] },
  c: card('Add-ons the platform team now runs', [
    '+ Gateway controller + CRDs · metrics-server',
    '+ Karpenter · Calico/Cilium · External Secrets',
    '+ Argo CD · Prometheus · kube-state-metrics',
    '# built in: probes, spread, PDB, HPA, PSA, VAP',
  ]),
  extra: argoSync,
});

export default {
  id: 'design-saas-platform',
  title: 'Design a Production SaaS Platform on Kubernetes',
  summary: 'Assemble Harbor Shop’s web tier from earlier lessons: edge, Pods, zones, scaling, policy, GitOps, the bill.',
  minutes: 12,
  level: 'advanced',
  checks: { ignore: ['continuity@step 4'] },
  metrics: [
    { key: 'zones', label: 'Zones used', better: 'higher' },
    { key: 'site', label: 'Shoppers' },
    { key: 'gaps', label: 'Open gaps', better: 'lower' },
    { key: 'addons', label: 'Add-ons to run', better: 'lower' },
  ],
  legend: [
    ['http', 'shopper request'],
    ['ack', 'response'],
    ['query', 'SQL / DNS query'],
    ['denied', 'blocked or failed'],
    ['watch', 'sync / scrape'],
  ],
  goals: [
    { text: 'How one Gateway with HTTPRoutes replaces a load balancer per app', step: 2 },
    { text: 'Which Pod settings keep rollouts and scale-downs from dropping requests', step: 3 },
    { text: 'How topology spread, a PDB, the HPA and Karpenter keep Checkout up through zone loss and sales', step: 5 },
    { text: 'Why a default-deny NetworkPolicy must ship with allow rules for the Gateway and DNS', step: 6 },
    { text: 'How built-in admission control locks down identities and images at no running cost', step: 8 },
    { text: 'How Secrets, GitOps and alerts close the last gaps, and what the add-ons cost', step: 11 },
  ],
  quiz: [
    {
      q: 'Harbor Shop applies <code>default-deny-all</code> to <code>prod</code>. Every Pod stays <code>1/1 Ready</code>, the EndpointSlices still list all Pod IPs, yet shoppers get <code>502</code>. Why?',
      options: [
        'Node-to-Pod traffic is always allowed; the Gateway’s proxy Pods are not',
        'Readiness probes are exempt from policies until each Pod restarts',
        'The EndpointSlice controller stops updating once a Namespace is isolated',
      ],
      answer: 0,
      why: 'Traffic between a Pod and its own node is always allowed, so kubelet probes keep passing. The proxy Pods in <code>infra</code> get no such exception: add an ingress rule for them (namespace AND Pod selector in one item).',
    },
    {
      q: 'zone-c loses power. Checkout had 2 Pods in each of three zones, with a PDB of <code>maxUnavailable: 1</code>. What keeps shoppers served?',
      options: [
        'The PDB refuses to let the zone’s Pods go until replacements are Ready',
        'Four Pods remain in zone-a and zone-b, and the HPA and Karpenter refill',
        'The Gateway pauses zone-c’s routes and queues requests until it returns',
      ],
      answer: 1,
      why: 'A PDB only gates the Eviction API (drains, consolidation). A power loss is involuntary, so it never asks. What survives is the spread: replicas already running in other zones, plus autoscaling to restore capacity.',
    },
    {
      q: 'During an incident an admin runs <code>kubectl scale deploy/checkout --replicas=20</code>. Seconds later Checkout is back at its old count. What is the durable fix?',
      options: [
        'Run the command again with <code>--force</code> so it sticks',
        'Turn off Argo CD’s <code>selfHeal</code> for the prod Application',
        'Raise <code>maxReplicas</code> on the HPA in Git and let Argo CD sync it',
      ],
      answer: 2,
      why: 'With <code>selfHeal: true</code>, Argo CD reverts live edits to match Git, and the HPA owns the replica count anyway. Change the HPA’s bounds in Git; the change is reviewed, versioned and survives the next sync.',
    },
    {
      q: 'A team wants every Pod in <code>prod</code> to use <code>registry.harbor.shop/</code> images with a tag other than <code>latest</code>. Why does Harbor Shop write a ValidatingAdmissionPolicy instead of installing a webhook engine?',
      options: [
        'Only a ValidatingAdmissionPolicy can inspect image tags in a Pod spec',
        'Its CEL runs inside kube-apiserver: no Pods to run, upgrade or fail',
        'Webhooks only see Deployments, not the Pods their ReplicaSets create',
      ],
      answer: 1,
      why: 'Webhook engines such as Kyverno or Gatekeeper can check tags too, but they run as Pods the API server must reach, and a dead one with <code>failurePolicy: Fail</code> blocks writes. A ValidatingAdmissionPolicy adds no add-on to run.',
    },
  ],
  steps: [
    {
      short: 'Start',
      chapter: 'setup',
      title: 'Harbor Shop’s web tier, before the design',
      body: [
        'Harbor Shop runs Storefront and Checkout as Deployments in <code>prod</code>, 2 replicas each, every Pod in zone-a. Each app has its own LoadBalancer Service, and CI jobs and people deploy with <code>kubectl apply</code>. Orders DB is the next lesson’s job.',
        'This lesson designs the stateless tier from parts earlier lessons built, one per step. Against a production checklist it has <b>8 open gaps</b>:',
        '<ul><li>Edge: one LB and certificate per app.</li><li>Pods: traffic reaches booting and stopping Pods.</li><li>Failure: one zone, fixed capacity.</li><li>Security: an open Pod network, root Pods with any image, Secrets in Git.</li><li>Operations: hand-run changes nobody watches.</li></ul>',
      ],
      callout: { kind: 'insight', text: 'Each fix also has a cost. The <b>Add-ons to run</b> metric counts <span class="term">add-ons</span>: components the platform team installs and upgrades itself. The bare cluster (control plane, CoreDNS, kube-proxy, a basic CNI) counts as 0.' },
      metrics: { zones: 1, site: 'served', gaps: { v: 8, tone: 'bad' }, addons: 0 },
      scene: world({
        edge: 'lbs',
        sf: ['aa', { tone: 'orange', sub: 'letter = zone' }],
        co: ['aa', { sub: 'letter = zone' }],
        zoneSub: 'zone-a only',
        c: card('Starting point', [
          '! 1 LoadBalancer + 1 cert per app',
          '! no probes, no requests, 1 zone',
          '! open network, root Pods, any image',
          '! Secrets in Git · kubectl by hand',
        ]),
      }),
    },
    {
      short: 'Gateway',
      chapter: 'solution',
      title: 'One Gateway, one certificate, routes per team',
      body: [
        'From <b>Ingress &amp; the Gateway API</b>: the platform team runs one <code>Gateway</code>, <code>harbor-gw</code> in <code>infra</code>. Its HTTPS listener takes its certificate from <code>certs</code> through a ReferenceGrant, and its <code>allowedRoutes</code> admits only Namespaces labelled for it.',
        'The app teams own their <code>HTTPRoute</code>s in <code>prod</code>: <code>/</code> goes to Storefront and <code>/api</code> to Checkout. A canary sends weight <code>10</code> to <code>checkout-v2</code> and <code>90</code> to <code>checkout-v1</code>. Both LoadBalancer Services become ClusterIP.',
      ],
      callout: { kind: 'tip', text: 'The Gateway controller and its CRDs are the first add-on. Pick one and check its conformance report for the features you use, such as weights and header matches.' },
      changes: ['+ Gateway harbor-gw with HTTPRoutes / and /api', '− LB storefront, LB checkout', '~ Open gaps 8 → 7 · Add-ons to run 0 → 1'],
      metrics: { zones: 1, site: 'served', gaps: 7, addons: 1 },
      scene: world({
        sf: ['aa', { tone: 'orange', sub: 'letter = zone' }],
        co: ['aa', { sub: 'letter = zone' }],
        zoneSub: 'zone-a only',
        c: card('HTTPRoute checkout (prod)', [
          '  parentRefs: [harbor-gw · infra]',
          '  path /api →',
          '+   checkout-v1  weight 90',
          '+   checkout-v2  weight 10',
        ]),
      }),
    },
    {
      short: 'Pod spec',
      chapter: 'solution',
      title: 'Pods that take traffic only when ready, and leave cleanly',
      body: [
        'From <b>Probes &amp; Graceful Shutdown</b>: a <code>startupProbe</code> covers slow boots. A <code>readinessProbe</code> keeps a warming Pod out of the EndpointSlice. The <code>livenessProbe</code> checks only the process itself, never Orders DB. <code>preStop: sleep 5</code> keeps the port open while endpoints update, inside the default 30 s grace period.',
        'From <b>Requests, Limits &amp; Pod QoS</b>: every container sets requests, which the scheduler and the HPA both need. Checkout sets limits equal to requests in every container, so it is <code>Guaranteed</code>. A trace agent rides along as a native sidecar (<b>Pods, Containers &amp; Sidecars</b>): it starts first and stops last.',
      ],
      callout: { kind: 'insight', text: 'In the rollout shown, the third Storefront Pod is Running but not Ready yet, so the Gateway only sends to the other two.' },
      changes: ['+ Probes, preStop, requests and a native sidecar on both Deployments', '+ Storefront Pod 3 warming (not Ready)', '~ Open gaps 7 → 6'],
      metrics: { zones: 1, site: 'served', gaps: 6, addons: 1 },
      scene: world({
        sf: ['aaa', { tone: 'orange', cells: { 2: 'dim' }, sub: 'Ready 2 of 3 · Pod 3 warming' }],
        co: ['aa', { sub: 'Guaranteed · requests = limits' }],
        zoneSub: 'zone-a only',
        c: card('Pod template (both apps)', [
          '+ startupProbe   12 × 5 s = 60 s budget',
          '+ readiness /readyz · liveness /healthz',
          '+ preStop sleep 5 · grace 30 s',
          '+ requests on every container',
        ]),
      }),
    },
    {
      short: 'Zones',
      chapter: 'solution',
      title: 'Spread across three zones, drain one node at a time',
      body: [
        'From <b>Taints, Topology Spread &amp; Disruption Budgets</b>: nodes now run in zone-a, zone-b and zone-c. Each Deployment adds a topology spread constraint with <code>maxSkew: 1</code> on <code>topology.kubernetes.io/zone</code> and <code>DoNotSchedule</code>. <code>nodeTaintsPolicy: Honor</code> keeps cordoned nodes from locking drains. Three replicas land one per zone.',
        'A <code>PodDisruptionBudget</code> with <code>maxUnavailable: 1</code> makes drains and upgrades evict one Pod at a time, and <code>unhealthyPodEvictionPolicy: AlwaysAllow</code> stops a crash-looping Pod from blocking them.',
      ],
      callout: { kind: 'warn', text: 'The budget only gates evictions. A zone outage is involuntary: it takes a third of the Pods at once, and the other two zones must absorb the load.' },
      changes: ['~ Storefront and Checkout spread a · b · c, 3 each', '+ PDB maxUnavailable: 1 on both', '~ Zones 1 → 3 · Open gaps 6 → 5'],
      metrics: { zones: { v: 3, tone: 'good' }, site: 'served', gaps: 5, addons: 1 },
      scene: world({
        sf: SF3,
        co: SPREAD,
        zoneSub: 'zones a·b·c',
        c: card('Checkout Deployment + PDB', [
          '+ maxSkew: 1 · zone · DoNotSchedule',
          '+ nodeTaintsPolicy: Honor',
          '+ PDB maxUnavailable: 1',
          '+ unhealthyPodEvictionPolicy: AlwaysAllow',
        ]),
      }),
    },
    {
      short: 'Scaling',
      chapter: 'solution',
      title: 'The HPA adds Pods, Karpenter adds the nodes they need',
      body: [
        'From <b>HPA, VPA &amp; Event-Driven Scaling</b>: metrics-server feeds an <code>autoscaling/v2</code> HPA on Checkout, <code>averageUtilization: 50</code>, <code>minReplicas: 3</code> (one per zone), <code>maxReplicas: 12</code>. A sale pins the 3 Pods at 100%: ceil(3 × 100 / 50) = 6, spread two per zone. Scale-down waits out the default 300 s window.',
        'From <b>Cluster Autoscaler, Karpenter &amp; Preemption</b>: Pods with nowhere to go are Pending, so Karpenter launches nodes that fit their requests and spread rules. Consolidation later removes idle nodes through the Eviction API, so the PDB holds. A <code>checkout-critical</code> PriorityClass lets Checkout preempt batch Pods.',
      ],
      callout: { kind: 'tip', text: 'New nodes take minutes; the 3-Pod floor carries the first ones. Replica counts here are illustrative. If you add a VPA, keep it off CPU: it and the HPA would fight.' },
      changes: ['+ HPA on Checkout (3–12) and Karpenter NodePool over a · b · c', '~ Checkout 3 → 6 Pods during the sale', '~ Open gaps 5 → 4 · Add-ons to run 1 → 3 (metrics-server, Karpenter)'],
      metrics: { zones: 3, site: 'served', gaps: 4, addons: 3 },
      scene: world({
        sf: SF3,
        co: SALE,
        zoneSub: 'zones a·b·c',
        top: { karpenter: { tags: [tag('+ 2 nodes', 'green')] } },
        c: card('HPA checkout (autoscaling/v2)', [
          '  target: 50% of CPU request',
          '  min 3 · max 12 · scale-down 300 s',
          '+ sale: ceil(3 × 100 / 50) = 6 Pods',
          '+ Pending Pods → Karpenter NodeClaims',
        ]),
      }),
    },
    {
      short: 'Deny all',
      chapter: 'problem',
      title: 'Default deny goes in, and the Gateway is locked out',
      body: [
        'From <b>NetworkPolicies &amp; Zero-Trust Traffic</b>: Harbor Shop moves to a CNI that enforces policy. It applies <code>default-deny-all</code> to <code>prod</code>: <code>podSelector: {}</code>, <code>policyTypes: [Ingress, Egress]</code>.',
        'Every Pod stays Ready: kubelet probes come from the node, and traffic between a Pod and its own node is always allowed. But the Gateway’s proxy Pods live in <code>infra</code>, so their connections are denied, and Checkout’s DNS lookups time out.',
      ],
      callout: { kind: 'warn', text: 'In a k3s v1.35 lab with Traefik as the proxy, every request returned <code>502 Bad Gateway</code>. Both Pods stayed 1/1 Ready, and the EndpointSlice still listed them.' },
      changes: ['+ Calico / Cilium and default-deny-all in prod', '+ CoreDNS shown: Checkout → :53 denied', '~ Gateway → Pods and Checkout → Orders DB denied', '~ Shoppers served → cut off · Add-ons to run 3 → 4'],
      metrics: { zones: 3, site: { v: 'cut off', tone: 'bad' }, gaps: 4, addons: 4 },
      scene: world({
        gw: 'denied',
        sf: ['abc', { tone: 'orange', sub: 'all Ready · probes pass' }],
        co: ['abcabc', { sub: 'all Ready · probes pass' }],
        zoneSub: 'default deny',
        db: 'denied',
        dns: 'denied',
        top: { karpenter: {}, cni: {} },
        c: card('NetworkPolicy default-deny-all', [
          '  podSelector: {}   # every Pod',
          '  policyTypes: [Ingress, Egress]',
          '! from infra (Gateway proxies): denied',
          '+ from own node (kubelet probes): allowed',
        ]),
      }),
    },
    {
      short: 'Allow list',
      chapter: 'solution',
      title: 'Allow exactly the paths the design draws',
      body: [
        'The deny ships together with allow rules. Storefront and Checkout accept connections from the Gateway’s proxy Pods: a <code>namespaceSelector</code> for <code>infra</code> AND a <code>podSelector</code> for the proxy, in <b>one</b> <code>from</code> item. Checkout may reach Orders DB on TCP <code>5432</code>. Every Pod may reach the <code>k8s-app: kube-dns</code> Pods in <code>kube-system</code> on UDP and TCP <code>53</code>.',
        'Nothing else opens. In the lab, adding the Gateway and DNS rules brought back <code>200 OK</code>, while a stray Pod in <code>prod</code> still could not reach Storefront.',
      ],
      callout: { kind: 'tip', text: 'Draw the arrows first, then write one rule per arrow. Any arrow you forget becomes an outage the moment default deny lands.' },
      changes: ['+ Allow: Gateway → Pods, Checkout → Orders DB :5432, all → DNS :53', '+ Storefront → Orders DB shown denied', '~ Shoppers cut off → served · Open gaps 4 → 3'],
      metrics: { zones: 3, site: { v: 'served', tone: 'good' }, gaps: 3, addons: 4 },
      scene: world({
        sf: SF3,
        co: SALE,
        zoneSub: 'allow list',
        dns: 'ok',
        sfDb: true,
        top: { karpenter: {}, cni: {} },
        c: card('Allow rules in prod', [
          '+ from infra AND proxy Pods → :8080',
          '+ checkout → orders-db :5432',
          '+ all → kube-dns :53 UDP + TCP',
          '! anything else: denied',
        ]),
      }),
    },
    {
      short: 'Guardrails',
      chapter: 'solution',
      title: 'Narrow identities, and admission that refuses bad Pods',
      body: [
        'From <b>Authentication &amp; ServiceAccounts</b> and <b>RBAC: Roles, Bindings &amp; Least Privilege</b>: neither app calls the API, so <code>automountServiceAccountToken: false</code>. Developers get <code>view</code> in <code>prod</code> through a RoleBinding: it reads Pods and logs, not Secrets.',
        'From <b>SecurityContexts &amp; Pod Security Admission</b>: <code>prod</code> enforces <code>restricted</code>, so only Pods that run non-root with every capability dropped are admitted. From <b>Admission Webhooks &amp; ValidatingAdmissionPolicy</b>: a CEL policy admits only <code>registry.harbor.shop/</code> images with a tag other than <code>latest</code>. A Pod from CI using <code>nginx:latest</code> is refused.',
      ],
      callout: { kind: 'insight', text: 'All four are built into kube-apiserver and the kubelet: no Pods, no webhook to fail. Add-ons stay at 4.' },
      changes: ['+ Admission (PSA restricted + ValidatingAdmissionPolicy)', '+ CI kubectl: nginx:latest denied', '~ Open gaps 3 → 2'],
      metrics: { zones: 3, site: 'served', gaps: 2, addons: 4 },
      scene: world({
        sf: ['abc', { tone: 'orange', sub: 'non-root · no token' }],
        co: ['abcabc', { sub: 'non-root · no token' }],
        zoneSub: 'restricted',
        dns: 'ok',
        top: { karpenter: {}, cni: {}, admission: {}, kubectl: { tags: [tag('nginx:latest', 'red')] } },
        c: card('prod guardrails', [
          '+ pod-security…/enforce=restricted',
          '+ VAP: registry.harbor.shop/, no latest',
          '+ automountServiceAccountToken: false',
          '+ RoleBinding: view for developers',
        ]),
        extra: {
          links: { apply: link('kubectl', 'admission', { style: 'fail' }) },
          flows: [{ path: ['apply'], kind: 'denied', rate: 0.6 }],
        },
      }),
    },
    {
      short: 'Secrets',
      chapter: 'solution',
      title: 'Config by name, Secrets from a store, etcd encrypted',
      body: [
        'From <b>ConfigMaps, Secrets &amp; Env Injection</b>: each release ships an <code>immutable: true</code> ConfigMap under a new name, such as <code>checkout-config-v2</code>. A config change is then an ordinary rollout, and undoing it an ordinary rollback.',
        'The payment key leaves Git. The repo holds an <code>ExternalSecret</code>, a pointer to the cloud secret store. The External Secrets operator copies the value into a Secret. The API server encrypts Secrets in etcd with a KMS v2 key kept outside the cluster.',
      ],
      callout: { kind: 'warn', text: 'The synced value is still a Secret in the cluster, so RBAC on <code>secrets</code> and encryption at rest still matter. Syncing now also depends on the operator and the cloud API.' },
      changes: ['+ External Secrets', '~ Checkout reads checkout-config-v2 (immutable)', '~ Open gaps 2 → 1 · Add-ons to run 4 → 5'],
      metrics: { zones: 3, site: 'served', gaps: 1, addons: 5 },
      scene: world({
        sf: ['abc', { tone: 'orange', sub: 'non-root · no token' }],
        co: ['abcabc', { sub: 'checkout-config-v2 · immutable' }],
        zoneSub: 'restricted',
        dns: 'ok',
        top: { karpenter: {}, cni: {}, eso: { tags: [tag('synced', 'green')] }, admission: {}, kubectl: {} },
        c: card('Committed to Git', [
          '+ ConfigMap checkout-config-v2',
          '+   immutable: true',
          '+ ExternalSecret checkout-payment-key',
          '! never: a raw Secret manifest',
        ]),
      }),
    },
    {
      short: 'GitOps',
      chapter: 'technique',
      title: 'Git is the only way in, and alerts watch the symptoms',
      body: [
        'From <b>Helm, Kustomize &amp; GitOps Controllers</b>: Argo CD in the cluster syncs <code>overlays/prod</code> with <code>selfHeal: true</code> and prune, and <code>Prune=false</code> guards anything stateful. CI no longer holds cluster credentials, and an admin’s <code>kubectl edit</code> is reverted within seconds.',
        'From <b>Logs, Prometheus Metrics &amp; Pod Debugging</b>: Prometheus scrapes app <code>/metrics</code>, the kubelet and kube-state-metrics. It pages on lasting symptoms such as the Gateway’s error rate, not on every restart. Logs go to stdout and off the node.',
      ],
      callout: { kind: 'tip', text: 'Every earlier step is now a file in Git: Gateway routes, probes, spread, PDB, HPA, policies, guardrails, ExternalSecrets. A review is the change process.' },
      changes: ['− CI kubectl', '+ Argo CD syncing prod, Prometheus scraping', '~ Open gaps 1 → 0 · Add-ons to run 5 → 8 (Argo CD, Prometheus, kube-state-metrics)'],
      metrics: { zones: 3, site: 'served', gaps: { v: 0, tone: 'good' }, addons: 8 },
      scene: world({
        sf: SF3,
        co: SALE,
        zoneSub: 'hardened',
        dns: 'ok',
        top: ALL_TOP,
        prom: { tags: [tag('0 firing', 'green')] },
        c: card('Argo CD Application prod', [
          '  source: overlays/prod (Kustomize)',
          '+ automated: selfHeal + prune',
          '+ Prune=false on stateful objects',
          '+ alerts: Gateway 5xx ratio, p99',
        ]),
        extra: argoSync,
      }),
    },
    {
      short: 'The bill',
      chapter: 'tradeoff',
      title: 'Zero gaps, eight add-ons to keep current',
      body: [
        'The checklist is closed, and the platform team now runs <b>8</b> add-ons beyond the bare cluster. Each has its own releases and CRDs or Helm chart, and must be checked against every new Kubernetes minor before the cluster upgrades. Some distributions bundle a few: k3s ships metrics-server and Traefik. The count is a floor: Alertmanager and a log agent, which most teams also run, are left out.',
        'The mechanisms that cost nothing to run are the built-in ones: probes, spread, PDBs, the HPA, the NetworkPolicy API, RBAC, PSA and ValidatingAdmissionPolicy. Prefer them when they do the job.',
      ],
      callout: { kind: 'insight', text: 'This is the tax a small team pays for Kubernetes. The last lesson weighs it against simpler runtimes.' },
      changes: ['~ Add-ons tagged: upgrade with the cluster', '~ Admission tagged: in API server', '~ Card: the add-on list'],
      metrics: { zones: 3, site: 'served', gaps: 0, addons: { v: 8, tone: 'warn' } },
      scene: billScene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Harbor Shop’s web tier, end to end',
      body: [
        `<ul class="takeaways">
          <li><b>Edge:</b> one Gateway owns the IP and certificate; app teams own HTTPRoutes with canary weights.</li>
          <li><b>Pods:</b> startup, readiness and local-only liveness probes, <code>preStop</code> inside the grace period, and requests on every container.</li>
          <li><b>Failure:</b> spread over three zones with <code>maxSkew: 1</code>, a PDB for drains, and HPA plus Karpenter to refill and absorb sales.</li>
          <li><b>Security:</b> default deny with one allow rule per drawn arrow (Gateway and DNS included), no tokens, <code>restricted</code>, and a CEL image policy.</li>
          <li><b>Operations:</b> Secrets from a store, Git as the only way in, alerts on symptoms, and an add-on bill to keep current.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Design Stateful Data &amp; Queue Workers on Kubernetes</b>. Orders DB, the fulfillment queue and nightly batch on the same platform.' },
      metrics: { zones: 3, site: 'served', gaps: 0, addons: { v: 8, tone: 'warn' } },
      scene: billScene,
    },
  ],
};
