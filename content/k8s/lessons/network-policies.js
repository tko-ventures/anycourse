import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// The cast: Harbor Shop's prod Namespace (Checkout, Storefront, Analytics, Orders DB),
// a stray Storefront in staging, CoreDNS in kube-system, and the node's CNI plugin.
// Four client paths lead to orders-db:5432; each step opens or closes some of them.
const prodZone = (o = {}) => zone(215, 180, 370, 290, 'prod', { tone: 'blue', sub: 'Namespace', ...o });
const stagingZone = (o = {}) => zone(110, 412, 160, 96, 'staging', { tone: 'teal', sub: 'Namespace', ...o });
const kubeSystem = (o = {}) => zone(630, 85, 300, 100, 'kube-system', { tone: 'teal', sub: 'DNS', ...o });
const checkout = (o = {}) => box(110, 95, 'Checkout', { icon: 'service', tone: 'blue', sub: 'app=checkout', h: 48, ...o });
const storefront = (o = {}) => box(110, 185, 'Storefront', { icon: 'cart', tone: 'orange', sub: 'app=storefront', h: 48, ...o });
const analytics = (o = {}) => box(110, 275, 'Analytics', { icon: 'chart', tone: 'violet', sub: 'app=analytics', h: 48, ...o });
const ordersDb = (o = {}) => box(320, 185, 'Orders DB', { icon: 'db', tone: 'violet', sub: 'app=orders-db', h: 52, ...o });
const stagingSf = (o = {}) => box(110, 424, 'Storefront', { icon: 'cart', tone: 'orange', sub: 'bad DB URL', h: 48, ...o });
const coreDns = (o = {}) => box(630, 97, 'CoreDNS', { icon: 'globe', tone: 'blue', sub: 'k8s-app=kube-dns · :53', h: 48, ...o });
const cni = (label, o = {}) => box(630, 196, label, { icon: 'split', tone: 'blue', h: 48, ...o });
const card = (title, lines) => panel(620, 350, title, lines, { w: 320 });

// One link per client into Orders DB. 'open' carries traffic, 'blocked' fails halfway,
// 'idle' is allowed by policy but unused (the client cannot resolve the name).
const pathStyle = (state) => (state === 'blocked' ? { style: 'fail' } : state === 'idle' ? { style: 'off' } : { tone: 'blue' });
const clientLinks = (s) => ({
  c2db: link('checkout', 'ordersDb', { fromSide: 'r', toSide: 'l', fromShift: 10, toShift: -14, ...pathStyle(s.checkout) }),
  s2db: link('storefront', 'ordersDb', { fromSide: 'r', toSide: 'l', ...pathStyle(s.storefront) }),
  a2db: link('analytics', 'ordersDb', { fromSide: 'r', toSide: 'l', toShift: 14, ...pathStyle(s.analytics) }),
  st2db: link('stagingSf', 'ordersDb', { fromSide: 'r', toSide: 'b', ...pathStyle(s.staging) }),
});
const clientFlows = (s) =>
  [['c2db', s.checkout, 1.1], ['s2db', s.storefront, 0.8], ['a2db', s.analytics, 0.6], ['st2db', s.staging, 0.7]].filter(([, state]) => state !== 'idle').map(
    ([id, state, rate]) => (state === 'blocked' ? { path: [id], kind: 'denied', rate } : { path: [id], kind: 'http', bounce: true, back: 'ack', rate }),
  );

const dnsLink = (ok, o = {}) =>
  link('checkout', 'coreDns', { fromSide: 'r', toSide: 'l', fromShift: -10, label: 'DNS :53', labelAt: 0.72, ...(ok ? { tone: 'violet' } : { style: 'fail' }), ...o });
const dnsFlow = (ok) => (ok ? { path: ['dns'], kind: 'query', bounce: true, back: 'ack', rate: 0.6 } : { path: ['dns'], kind: 'denied', rate: 0.9 });

// Assemble a step: which paths are open, whether DNS works, the CNI label, Orders DB tags, the card.
const world = ({ paths, dnsOk = true, cniBox, db = {}, check = {}, card: c, extra = {} }) =>
  scene(
    {
      prod: prodZone(),
      checkout: checkout(check),
      storefront: storefront(),
      analytics: analytics(),
      ordersDb: ordersDb(db),
      staging: stagingZone(),
      stagingSf: stagingSf(),
      kubeSystem: kubeSystem(),
      coreDns: coreDns(dnsOk ? {} : { state: 'dim' }),
      cni: cniBox,
      card: c,
    },
    { ...clientLinks(paths), dns: dnsLink(dnsOk), ...extra },
    [...clientFlows(paths), dnsFlow(dnsOk)],
  );

const ALL_OPEN = { checkout: 'open', storefront: 'open', analytics: 'open', staging: 'open' };
const ALL_BLOCKED = { checkout: 'blocked', storefront: 'blocked', analytics: 'blocked', staging: 'blocked' };
const ONLY_CHECKOUT = { checkout: 'open', storefront: 'blocked', analytics: 'blocked', staging: 'blocked' };
const ALL_PROD = { checkout: 'open', storefront: 'open', analytics: 'open', staging: 'blocked' };

const enforcing = (o = {}) => cni('Calico / Cilium', { tone: 'green', sub: 'CNI · enforces policy', ...o });
const enforceLink = { enforce: link('cni', 'ordersDb', { fromSide: 'l', toSide: 'r', label: 'enforces', tone: 'green', style: 'dashed', heads: 'end' }) };

const fixedCard = card('One item = AND', [
  '- from:',
  '  - namespaceSelector:',
  '      matchLabels: {…name: prod}',
  '    podSelector:       # same item',
  '      matchLabels: {app: checkout}',
  '+ prod AND app=checkout → 1 path',
]);

const l7Scene = world({
  paths: ONLY_CHECKOUT,
  cniBox: enforcing(),
  db: { tags: [tag('sees IP + port only', 'amber')] },
  check: { tags: [tag('any SQL on :5432', 'amber')] },
  card: card('What NetworkPolicy can match', [
    '+ L3: Pods, Namespaces, CIDRs',
    '+ L4: TCP / UDP / SCTP ports',
    '! L7: HTTP path, method: no',
    '! TLS or mTLS identity: no',
    '> L7 rules: Cilium policy or mesh',
  ]),
  extra: enforceLink,
});

export default {
  id: 'network-policies',
  title: 'NetworkPolicies & Zero-Trust Traffic',
  summary: 'Close the open Pod network: enforce default deny, allow only needed paths, keep DNS, avoid OR selectors.',
  minutes: 10,
  level: 'intermediate',
  metrics: [
    { key: 'allowed', label: 'Open paths to DB' },
    { key: 'blocked', label: 'Blocked paths' },
    { key: 'dnsOk', label: 'Checkout DNS' },
    { key: 'gaps', label: 'Policy gaps', better: 'lower' },
  ],
  legend: [
    ['http', 'Pod traffic to :5432'],
    ['ack', 'response'],
    ['query', 'DNS query'],
    ['denied', 'blocked by policy'],
  ],
  goals: [
    { text: 'Why a NetworkPolicy does nothing unless the CNI plugin enforces it', step: 2 },
    { text: 'How selecting a Pod with an empty ingress list isolates it (default deny)', step: 3 },
    { text: 'How an ingress rule allows one source on one port', step: 4 },
    { text: 'Why egress lockdown breaks DNS, and how to allow port 53 to CoreDNS', step: 6 },
    { text: 'Why two from items mean OR and one item with two selectors means AND', step: 8 },
    { text: 'Where L3/L4 NetworkPolicy stops and L7 policy or a mesh takes over', step: 9 },
  ],
  quiz: [
    {
      q: 'Harbor Shop applies <code>orders-db-deny</code>. <code>kubectl get netpol -n prod</code> lists it, yet the <code>staging</code> Storefront still connects to <code>orders-db:5432</code>. What is the most likely cause?',
      options: [
        'The cluster’s CNI plugin does not implement NetworkPolicy',
        'Policies only take effect after the Orders DB Pod restarts',
        'NetworkPolicy never applies to traffic from another Namespace',
      ],
      answer: 0,
      why: 'The API server stores any valid NetworkPolicy, but only the network plugin turns it into packet filters. On a cluster that only routes packets (plain Flannel, or k3s started with <code>--disable-network-policy</code>), the policy has no effect.',
    },
    {
      q: 'After adding an egress policy to <code>Checkout</code> that allows only <code>app=orders-db</code> on TCP <code>5432</code>, Checkout logs “could not resolve orders-db.prod”. What fixes it with the least access?',
      options: [
        'Allow all egress from Checkout again and rely on ingress rules',
        'Allow egress on UDP and TCP 53 to kube-dns Pods in kube-system',
        'Add an ingress rule on Orders DB that allows port 53 from Checkout',
      ],
      answer: 1,
      why: 'Once a Pod is isolated for egress, its DNS queries to CoreDNS are denied like anything else. One extra egress rule to <code>k8s-app=kube-dns</code> Pods in <code>kube-system</code> on port <code>53</code> (UDP and TCP) restores lookups without opening anything else.',
    },
    {
      q: 'A rule on Orders DB reads <code>from: [ {namespaceSelector: prod}, {podSelector: app=checkout} ]</code>: two list items. Which <code>prod</code> Pods can now reach port <code>5432</code>?',
      options: [
        'Only Checkout: both selectors must match',
        'None: the two selectors contradict each other',
        'Every Pod in prod: either item is enough',
      ],
      answer: 2,
      why: 'Separate items in <code>from</code> are ORed. The <code>namespaceSelector</code> item alone admits every Pod in <code>prod</code>. Put both selectors in the <b>same</b> item to require both (AND).',
    },
    {
      q: 'Someone labels the <code>staging</code> Storefront Pod <code>app=checkout</code>. Orders DB’s policy in <code>prod</code> allows <code>from: - podSelector: {app: checkout}</code> only. Can the staging Pod connect?',
      options: [
        'Yes: the label matches, and labels are cluster-wide',
        'No: a podSelector alone only matches the policy’s Namespace',
        'Yes, but only until the policy controller resyncs',
      ],
      answer: 1,
      why: 'A <code>podSelector</code> without a <code>namespaceSelector</code> selects Pods in the same Namespace as the NetworkPolicy. In the lab, the relabelled staging Pod stayed blocked.',
    },
  ],
  steps: [
    {
      short: 'Wide open',
      chapter: 'setup',
      title: 'Every Pod can reach Orders DB',
      body: [
        'Harbor Shop’s flat Pod network routes any Pod to any other. Four clients can open <code>orders-db:5432</code>: Checkout, Storefront and Analytics in <code>prod</code>, plus a Storefront in <code>staging</code> with a copy-pasted database URL.',
        'Only Checkout needs the database. The other three paths are open because nothing says otherwise: with no policy selecting a Pod, all traffic to and from it is allowed.',
        'This lesson calls each open path that should not exist a <b>policy gap</b>: <code>3</code> here.',
      ],
      callout: {
        kind: 'insight',
        text: 'Namespaces separate names, RBAC and quotas, not packets. A compromised Analytics Pod could dump orders today.',
      },
      metrics: { allowed: 4, blocked: 0, dnsOk: 'yes', gaps: { v: 3, tone: 'bad' } },
      scene: world({
        paths: ALL_OPEN,
        cniBox: cni('Flannel', { tone: 'slate', sub: 'CNI · routes packets' }),
        card: card('Who reaches orders-db:5432?', [
          '+ prod/checkout       needs it',
          '! prod/storefront     no need',
          '! prod/analytics      no need',
          '! staging/storefront  no need',
          '# no policy selects orders-db',
        ]),
      }),
    },
    {
      short: 'No enforcer',
      chapter: 'problem',
      title: 'The policy is stored, and nothing changes',
      body: [
        'An admin applies a <span class="term">NetworkPolicy</span> (<code>networking.k8s.io/v1</code>). It picks Pods with a <code>podSelector</code> and lists the traffic allowed to or from them.',
        'This one selects <code>app=orders-db</code>, sets <code>policyTypes: [Ingress]</code> and an empty <code>ingress</code> list, meaning “allow nothing in”. <code>kubectl get netpol</code> shows it. Yet all <code>4</code> clients still connect.',
        'The API server only stores policies. The CNI plugin must enforce them, and plain Flannel only routes packets.',
      ],
      callout: {
        kind: 'warn',
        text: 'On a lab k3s started with <code>--disable-network-policy</code>, all 4 paths stayed open. The docs agree: “Creating a NetworkPolicy resource without a controller that implements it will have no effect.”',
      },
      changes: [
        '+ NetworkPolicy orders-db-deny applied',
        '~ Flannel marked as no policy support',
        '~ Orders DB tagged: policy ignored',
      ],
      metrics: { allowed: 4, blocked: { v: 0, tone: 'bad' }, dnsOk: 'yes', gaps: { v: 3, tone: 'bad' } },
      scene: world({
        paths: ALL_OPEN,
        cniBox: cni('Flannel', { tone: 'slate', sub: 'CNI · no policy support' }),
        db: { tags: [tag('policy ignored', 'red')] },
        card: card('NetworkPolicy orders-db-deny', [
          '  podSelector:',
          '    matchLabels: {app: orders-db}',
          '  policyTypes: [Ingress]',
          '  ingress: []   # allow nothing',
          '! CNI cannot enforce → no effect',
        ]),
      }),
    },
    {
      short: 'Default deny',
      chapter: 'solution',
      title: 'An enforcing CNI isolates Orders DB',
      body: [
        'Harbor Shop moves to a CNI that enforces policy, such as Calico or Cilium. The same <code>orders-db-deny</code> now takes effect.',
        'Once any policy with <code>Ingress</code> in <code>policyTypes</code> selects a Pod, that Pod is <span class="term">isolated</span> for ingress: only connections some policy allows get in. With an empty list, that is none, so all <code>4</code> paths are blocked.',
        'That includes Checkout. A <span class="term">default deny</span> closes everything first; the next step opens exactly what is needed.',
      ],
      callout: {
        kind: 'tip',
        text: '<code>kubectl describe netpol orders-db-deny</code> prints “Selected pods are isolated for ingress connectivity”. Apply the allow rule together with the deny in real changes.',
      },
      changes: [
        '~ Flannel → Calico / Cilium (enforces policy)',
        '~ All 4 paths to Orders DB blocked',
        '~ Orders DB tag: policy ignored → isolated for ingress',
        '~ Open paths 4 → 0, blocked 0 → 4, gaps 3 → 0',
      ],
      metrics: { allowed: { v: 0, tone: 'bad' }, blocked: 4, dnsOk: 'yes', gaps: { v: 0, tone: 'good' } },
      scene: world({
        paths: ALL_BLOCKED,
        cniBox: enforcing(),
        db: { tags: [tag('isolated for ingress', 'amber')] },
        card: card('kubectl describe netpol', [
          '  PodSelector: app=orders-db',
          '  Allowing ingress traffic:',
          '    <none> (Selected pods are',
          '    isolated for ingress …)',
          '! all 4 refused, Checkout too',
        ]),
        extra: enforceLink,
      }),
    },
    {
      short: 'Allow one',
      chapter: 'solution',
      title: 'One ingress rule lets Checkout back in',
      body: [
        'A second policy, <code>orders-db-from-checkout</code>, selects the same Pods. Its one rule allows <code>from</code> a <code>podSelector</code> matching <code>app=checkout</code>, on TCP <code>5432</code>. A rule allows traffic only when it matches both <code>from</code> and <code>ports</code>.',
        'Policies are additive: the allowed set is the union of every policy that selects the Pod. The deny-all and this allow sit side by side. Checkout connects; the other <code>3</code> stay blocked.',
      ],
      callout: {
        kind: 'insight',
        text: 'A <code>podSelector</code> alone matches Pods in the policy’s own Namespace. In the lab, relabelling the staging Pod <code>app=checkout</code> did not let it in.',
      },
      changes: [
        '+ Policy orders-db-from-checkout (TCP 5432)',
        '~ Checkout → Orders DB open again',
        '~ Open paths 0 → 1, blocked 4 → 3',
      ],
      metrics: { allowed: 1, blocked: 3, dnsOk: 'yes', gaps: 0 },
      scene: world({
        paths: ONLY_CHECKOUT,
        cniBox: enforcing(),
        db: { tags: [tag('1 source allowed', 'green')] },
        card: card('orders-db-from-checkout', [
          '- from:',
          '  - podSelector:',
          '      matchLabels: {app: checkout}',
          '  ports:',
          '  - {protocol: TCP, port: 5432}',
          '# podSelector alone: own Namespace',
        ]),
        extra: enforceLink,
      }),
    },
    {
      short: 'DNS blocked',
      chapter: 'problem',
      title: 'Locking down Checkout’s egress breaks DNS',
      body: [
        'To stop a hijacked Checkout from calling out, the team adds <code>checkout-egress</code>: <code>policyTypes: [Egress]</code>, allowing only <code>app=orders-db</code> on TCP <code>5432</code>. A connection needs egress allowed at the source and ingress allowed at the destination.',
        'Checkout is now isolated for <span class="term">egress</span>, the traffic a Pod sends. Its DNS queries to CoreDNS on port <code>53</code> are denied too, so <code>orders-db.prod</code> no longer resolves. The path to Orders DB is still allowed (dialling the Pod IP works), but Checkout cannot find it by name.',
      ],
      callout: {
        kind: 'warn',
        text: 'Kubernetes docs: “A default deny-all egress policy also blocks DNS traffic.” In the lab, <code>nslookup</code> from Checkout failed with “no servers could be reached”.',
      },
      changes: [
        '+ Policy checkout-egress (only to orders-db:5432)',
        '~ Checkout tagged: egress isolated',
        '~ Checkout → CoreDNS :53 denied',
        '~ Checkout → Orders DB idle: the name does not resolve',
        '~ Checkout DNS yes → no',
      ],
      metrics: { allowed: 1, blocked: 3, dnsOk: { v: 'no', tone: 'bad' }, gaps: 0 },
      scene: world({
        paths: { ...ONLY_CHECKOUT, checkout: 'idle' },
        dnsOk: false,
        cniBox: enforcing(),
        check: { tags: [tag('egress isolated', 'amber')] },
        card: card('checkout-egress', [
          '  PodSelector: app=checkout',
          '  Allowing egress traffic:',
          '    To Port: 5432/TCP',
          '    To: PodSelector: app=orders-db',
          '! UDP/TCP 53 to CoreDNS: denied',
        ]),
        extra: enforceLink,
      }),
    },
    {
      short: 'Allow DNS',
      chapter: 'solution',
      title: 'An explicit rule lets DNS out on port 53',
      body: [
        'The team adds a second egress rule to <code>checkout-egress</code>. Its <code>to</code> item holds a <code>namespaceSelector</code> for <code>kubernetes.io/metadata.name: kube-system</code> and, in the same item, a <code>podSelector</code> for <code>k8s-app: kube-dns</code>. Its ports are UDP <code>53</code> and TCP <code>53</code>.',
        'Lookups resolve again, Checkout still reaches only Orders DB, and every other destination stays closed.',
      ],
      callout: {
        kind: 'tip',
        text: 'Allow TCP <code>53</code> as well as UDP: resolvers retry over TCP when a reply is too big for UDP. Every Namespace gets the <code>kubernetes.io/metadata.name</code> label automatically.',
      },
      changes: [
        '+ Egress rule: kube-dns Pods in kube-system, UDP/TCP 53',
        '~ Checkout → CoreDNS :53 allowed',
        '~ Checkout → Orders DB carries traffic again',
        '~ Checkout DNS no → yes',
      ],
      metrics: { allowed: 1, blocked: 3, dnsOk: { v: 'yes', tone: 'good' }, gaps: 0 },
      scene: world({
        paths: ONLY_CHECKOUT,
        cniBox: enforcing(),
        check: { tags: [tag('egress: DB + DNS', 'green')] },
        card: card('checkout-egress · DNS rule', [
          '+ to: Namespace kube-system',
          '+     AND Pods k8s-app=kube-dns',
          '+ ports: 53/UDP, 53/TCP',
          '# TCP 53: retries of big replies',
        ]),
        extra: enforceLink,
      }),
    },
    {
      short: 'OR pitfall',
      chapter: 'problem',
      title: 'One extra dash turns AND into OR',
      body: [
        'A teammate “hardens” <code>orders-db-from-checkout</code> by pinning the Namespace. They add <code>- namespaceSelector</code> for <code>prod</code> as a new list item above <code>- podSelector</code>.',
        'Each item in <code>from</code> is a separate source, and sources are ORed. The <code>namespaceSelector</code> item alone admits every Pod in <code>prod</code>. Storefront and Analytics connect again: <code>3</code> open paths, <code>2</code> of them gaps. Staging stays blocked.',
      ],
      callout: {
        kind: 'warn',
        text: 'Tested in the lab: with two items, all 3 prod Pods reached port 5432. <code>kubectl describe</code> shows two separate “From:” blocks.',
      },
      changes: [
        '+ namespaceSelector prod added as its own from item',
        '~ Storefront and Analytics → Orders DB open',
        '~ Open paths 1 → 3, blocked 3 → 1, gaps 0 → 2',
      ],
      metrics: { allowed: 3, blocked: 1, dnsOk: 'yes', gaps: { v: 2, tone: 'bad' } },
      scene: world({
        paths: ALL_PROD,
        cniBox: enforcing(),
        db: { tags: [tag('all of prod allowed', 'red')] },
        card: card('Two items = OR', [
          '- from:',
          '  - namespaceSelector:  # item 1',
          '      matchLabels: {…name: prod}',
          '  - podSelector:        # item 2',
          '      matchLabels: {app: checkout}',
          '! any Pod in prod → 3 paths',
        ]),
        extra: enforceLink,
      }),
    },
    {
      short: 'AND fix',
      chapter: 'solution',
      title: 'Both selectors in one item mean AND',
      body: [
        'The fix is one character: replace the dash before <code>podSelector</code> with a space, keeping its indentation. Now <code>namespaceSelector</code> and <code>podSelector</code> sit in the <b>same</b> <code>from</code> item, and a source must match both: a Pod labelled <code>app=checkout</code> in a Namespace named <code>prod</code>.',
        'Storefront and Analytics are blocked again. Back to <code>1</code> open path and <code>0</code> gaps.',
      ],
      callout: {
        kind: 'tip',
        text: 'Review policies with <code>kubectl describe netpol</code>: one “From:” block listing both selectors means AND; two blocks mean OR.',
      },
      changes: [
        '~ podSelector moved into the namespaceSelector item',
        '~ Storefront and Analytics → Orders DB blocked',
        '~ Open paths 3 → 1, blocked 1 → 3, gaps 2 → 0',
      ],
      metrics: { allowed: 1, blocked: 3, dnsOk: 'yes', gaps: { v: 0, tone: 'good' } },
      scene: world({
        paths: ONLY_CHECKOUT,
        cniBox: enforcing(),
        db: { tags: [tag('prod AND checkout', 'green')] },
        card: fixedCard,
        extra: enforceLink,
      }),
    },
    {
      short: 'L4 vs L7',
      chapter: 'tradeoff',
      title: 'NetworkPolicy sees addresses and ports, not requests',
      body: [
        'NetworkPolicy filters at L3/L4: Pod and Namespace labels, CIDR blocks, and TCP, UDP or SCTP ports. Once Checkout may open <code>5432</code>, it may send any query on that connection.',
        'It cannot match an HTTP path or method, and it knows nothing of TLS. The docs list “Anything TLS related” as out of scope. A rule like “Checkout may only <code>POST /charges</code> to Billing” needs L7: <code>CiliumNetworkPolicy</code> HTTP rules, or a service mesh with mutual TLS identities.',
      ],
      callout: {
        kind: 'insight',
        text: 'Plain NetworkPolicy also has no explicit deny rules and no logging of blocked connections. Calico and Cilium add their own policy types with explicit deny rules.',
      },
      changes: [
        '~ Checkout tagged: any SQL on :5432',
        '~ Orders DB tagged: sees IP + port only',
        '+ What NetworkPolicy can match panel',
      ],
      metrics: { allowed: 1, blocked: 3, dnsOk: 'yes', gaps: 0 },
      scene: l7Scene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'What NetworkPolicies give you',
      body: [
        `<ul class="takeaways">
          <li>With no policy selecting a Pod, all traffic to and from it is allowed, across Namespaces too.</li>
          <li>A NetworkPolicy is only stored by the API server; the <b>CNI plugin</b> must enforce it, or it has no effect.</li>
          <li>A policy that selects a Pod with an empty <code>ingress</code> list makes it <b>isolated</b> (default deny). Allow rules are additive: the union of all policies.</li>
          <li>Egress isolation blocks DNS too: allow UDP and TCP <code>53</code> to <code>k8s-app=kube-dns</code> in <code>kube-system</code>.</li>
          <li>Separate <code>from</code> items are <b>OR</b>; selectors in one item are <b>AND</b>. A lone <code>podSelector</code> means the policy’s own Namespace.</li>
          <li>NetworkPolicy is L3/L4 only. HTTP paths and TLS identities need L7 CNI policy or a mesh.</li>
        </ul>`,
      ],
      callout: {
        kind: 'next',
        text: 'Next up: <b>ConfigMaps, Secrets &amp; Env Injection</b>. How Pods get configuration and credentials without baking them into images.',
      },
      metrics: { allowed: 1, blocked: 3, dnsOk: 'yes', gaps: 0 },
      scene: l7Scene,
    },
  ],
};
