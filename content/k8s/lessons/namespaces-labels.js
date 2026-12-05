import { box, zone, panel, note, link, tag, scene } from '../../../engine/kit.js';

// The cast: Harbor Shop's Checkout, Billing, Storefront, and Orders DB moving from
// the default Namespace into prod and staging, then wired via Labels and Selectors.
const podBox = (x, y, name, o = {}) => box(x, y, name, { icon: 'service', tone: 'blue', ...o });
const dbBox = (x, y, name, o = {}) => box(x, y, name, { icon: 'db', tone: 'violet', ...o });
const billingBox = (x, y, o = {}) => box(x, y, 'billing', { icon: 'card', tone: 'green', sub: 'v1.2', ...o });
const storefrontBox = (x, y, o = {}) => box(x, y, 'storefront', { icon: 'cart', tone: 'orange', sub: 'staging', ...o });
const svcBox = (x, y, label, o = {}) => box(x, y, label, { icon: 'split', tone: 'blue', ...o });

const builtInRightColumn = (o = {}) => ({
  nsDefault: zone(692, 80, 194, 62, 'default', { tone: 'slate', sub: 'empty', ...o }),
  nsSystem: zone(692, 152, 194, 62, 'kube-system', { tone: 'teal', sub: 'CoreDNS', ...o }),
  nsPublic: zone(692, 224, 194, 62, 'kube-public', { tone: 'slate', sub: 'info', ...o }),
  nsLease: zone(692, 296, 194, 62, 'kube-node-lease', { tone: 'slate', sub: 'Lease', ...o }),
});

const step9Scene = scene(
  {
    nsProd: zone(204, 196, 396, 314, 'Namespaced · prod', { tone: 'blue', sub: 'scoped per NS' }),
    checkoutSvc: svcBox(108, 196, 'Service · checkout', { sub: 'selects 3 Pods' }),
    pod1: podBox(318, 108, 'checkout-7f9b2', { sub: 'stable · prod', h: 50 }),
    pod2: podBox(318, 196, 'checkout-9k4m1', { sub: 'stable · prod', h: 50 }),
    pod3: podBox(318, 284, 'checkout-3x8p4', { sub: 'stable · prod', h: 50 }),
    clusterScope: zone(604, 196, 372, 314, 'Cluster-scoped (no NS)', { tone: 'amber', dashed: true, sub: 'cluster-wide' }),
    node1: box(510, 130, 'Node · node-1', { icon: 'broker', tone: 'slate', sub: 'worker node' }),
    pv1: box(694, 130, 'PersistentVolume', { icon: 'disk', tone: 'teal', sub: 'pv-orders-01' }),
    clusterRole: box(510, 266, 'ClusterRole', { icon: 'shield', tone: 'amber', sub: 'cluster RBAC' }),
    nsObj: box(694, 266, 'Namespace', { icon: 'layers', tone: 'blue', sub: 'prod & staging' }),
    scopedPanel: panel(204, 422, 'Namespaced (kubectl -n <ns>)', [
      '+ Pod, Deployment, Service, Job',
      '+ ConfigMap, Secret, Role, PVC',
    ], { w: 396 }),
    clusterPanel: panel(604, 422, 'Cluster-scoped (no -n flag)', [
      '> Node, PersistentVolume, StorageClass',
      '> ClusterRole, Namespace itself',
    ], { w: 372 }),
  },
  {
    s1: link('checkoutSvc', 'pod1', { fromSide: 'r', toSide: 'l', fromShift: -12, tone: 'blue' }),
    s2: link('checkoutSvc', 'pod2', { fromSide: 'r', toSide: 'l', tone: 'blue' }),
    s3: link('checkoutSvc', 'pod3', { fromSide: 'r', toSide: 'l', fromShift: 12, tone: 'blue' }),
  },
  [{ paths: [['s1'], ['s2'], ['s3']], kind: 'http', bounce: true, back: 'ack', rate: 1.5 }],
);

export default {
  id: 'namespaces-labels',
  title: 'Namespaces, Labels & Selectors',
  summary: 'Scope API objects with Namespaces, group dynamic Pods with Labels and Selectors, and attach Annotations.',
  minutes: 10,
  level: 'beginner',
  metrics: [
    { key: 'namespaces', label: 'Namespaces' },
    { key: 'matched', label: 'Matched pods' },
    { key: 'collisions', label: 'Name collisions', better: 'lower' },
    { key: 'isolated', label: 'Network isolation' },
  ],
  legend: [
    ['http', 'Pod / HTTP traffic'],
    ['ack', 'response'],
    ['query', 'database query'],
    ['meta', 'kubectl apply'],
    ['watch', 'selector match'],
    ['fail', 'collision / miss'],
  ],
  goals: [
    { text: 'How four built-in Namespaces organize a fresh cluster', step: 1 },
    { text: 'How separate Namespaces prevent name collisions across environments', step: 3 },
    { text: 'Why Namespaces isolate API names without blocking Pod network traffic', step: 4 },
    { text: 'How Labels and Selectors match dynamic Pods across deployments', step: 7 },
    { text: 'When to use Annotations instead of Labels for extra metadata', step: 8 },
    { text: 'Which cluster-scoped resources live outside every Namespace', step: 9 },
  ],
  quiz: [
    {
      q: 'Harbor Shop deploys a staging <code>checkout</code> Deployment without passing <code>-n staging</code>, while production <code>checkout</code> already runs in <code>default</code>. What happens?',
      options: [
        'Kubernetes rejects the apply because checkout exists in default',
        'The staging Deployment overwrites production checkout in default',
        'Kubernetes creates checkout-2 beside checkout automatically',
      ],
      answer: 1,
      why: 'Object names must be unique per resource kind inside a Namespace. Without <code>-n staging</code>, <code>kubectl apply</code> targets <code>default</code> and updates the existing production <code>checkout</code> Deployment in place.',
    },
    {
      q: 'Harbor Shop separates <code>prod</code> and <code>staging</code> into two Namespaces, yet a <code>staging</code> Storefront Pod still connects to <code>orders-db.prod</code>. Why?',
      options: [
        'CoreDNS mirrors every Service name back into the default Namespace',
        'Pod IPs inside one node bypass Namespace firewalls automatically',
        'Namespaces scope API objects, RBAC, and quotas, not Pod networking',
      ],
      answer: 2,
      why: 'Namespaces partition API names, access rules, and resource quotas, not L3/L4 traffic. Blocking cross-Namespace Pod connections requires a CNI-enforced <code>NetworkPolicy</code>.',
    },
    {
      q: 'Harbor Shop runs three <code>track: stable</code> Pods and one <code>track: canary</code> Pod in <code>prod</code>, all labeled <code>app.kubernetes.io/name: checkout</code>. How should the production Service select only stable Pods?',
      options: [
        'Select app.kubernetes.io/name=checkout and track=stable together',
        'List the three current Pod names like checkout-7f9b2 explicitly',
        'Use set-based track notin (canary) in Service.spec.selector',
      ],
      answer: 0,
      why: 'Equality selectors in <code>Service.spec.selector</code> require every listed key-value pair to match. Listing Pod names breaks on rollouts, and <code>Service</code> does not support set-based <code>notin</code> selectors.',
    },
    {
      q: 'An engineer wants to attach each Pod’s full CI build URL and commit SHA, and check which Nodes have free capacity. Which setup works?',
      options: [
        'Put the build URL in labels and scope Node queries to -n prod',
        'Put the build URL in annotations and query Nodes cluster-wide',
        'Put the build URL in the Pod name and store Nodes in kube-system',
      ],
      answer: 1,
      why: 'Label values cap at 63 characters and forbid colons or slashes, so build URLs belong in <code>metadata.annotations</code>. <code>Node</code> is cluster-scoped, so <code>-n prod</code> cannot scope Nodes to one Namespace and Nodes do not live in <code>kube-system</code>.',
    },
  ],
  steps: [
    {
      short: 'Flat cluster',
      chapter: 'setup',
      title: 'Four built-in Namespaces organize a fresh cluster',
      body: [
        'A fresh Kubernetes cluster starts with four built-in partitions. A <span class="term">Namespace</span> is a virtual partition inside a cluster that scopes object names, access rules, and resource limits.',
        'Harbor Shop runs <code>checkout</code>, <code>billing</code>, and <code>orders-db</code> together inside <code>default</code>, where objects land when you omit a namespace flag.',
        'System addons like CoreDNS (<code>kube-dns</code>) and <code>kube-proxy</code> live in <code>kube-system</code>. Public cluster info sits in <code>kube-public</code>, while <code>kube-node-lease</code> holds node heartbeat <code>Lease</code> objects.',
      ],
      callout: {
        kind: 'insight',
        text: 'Putting every team and environment into <code>default</code> works on day one, until two engineers pick the same Deployment name.',
      },
      metrics: { namespaces: 4, matched: null, collisions: 0, isolated: null },
      scene: scene(
        {
          nsDefault: zone(235, 200, 442, 300, 'Namespace · default', { tone: 'blue', sub: 'Harbor Shop workloads' }),
          checkout: podBox(135, 136, 'checkout', { sub: 'v1.4 · prod' }),
          billing: billingBox(335, 136, { sub: 'v1.2 · prod' }),
          ordersDb: dbBox(235, 272, 'orders-db', { sub: 'Postgres · prod' }),
          nsSystem: zone(638, 120, 296, 140, 'kube-system', { tone: 'teal', sub: 'cluster addons' }),
          kubeDns: box(565, 134, 'kube-dns', { icon: 'globe', tone: 'teal', sub: 'CoreDNS :53' }),
          kubeProxy: box(711, 134, 'kube-proxy', { icon: 'split', tone: 'teal', sub: 'node rules' }),
          nsPublic: zone(638, 244, 296, 72, 'kube-public', { tone: 'slate', sub: 'readable by all' }),
          pubNote: note(638, 258, 'cluster-info · public ConfigMap', { tone: 'slate' }),
          nsLease: zone(638, 330, 296, 72, 'kube-node-lease', { tone: 'slate', sub: 'node Leases' }),
          leaseNote: note(638, 344, 'node-1 Lease · kubelet heartbeats', { tone: 'slate' }),
          flatPanel: panel(235, 424, 'Built-in Namespaces (4 total)', [
            '> default         apps when -n omitted',
            '  kube-system     CoreDNS & control plane',
            '  kube-public     readable cluster info',
            '  kube-node-lease node Lease heartbeats',
          ], { w: 442 }),
        },
        {
          pay: link('checkout', 'billing', { label: 'charge', tone: 'green' }),
          db: link('checkout', 'ordersDb', { fromSide: 'b', toSide: 'l', label: 'SQL', tone: 'violet', labelAt: 0.45 }),
        },
        [
          { path: ['pay'], kind: 'http', bounce: true, back: 'ack', rate: 0.8 },
          { path: ['db'], kind: 'query', bounce: true, back: 'ack', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Collision',
      chapter: 'problem',
      title: 'Shared Namespace causes a staging deploy to overwrite prod',
      body: [
        'A developer deploys a new staging build using <code>kubectl apply -f checkout-stg.yaml</code> without specifying a Namespace flag.',
        'Because the file omits <code>metadata.namespace</code>, <code>kubectl</code> targets <code>default</code>. Within one Namespace, names of the same resource kind must be unique.',
        'Instead of creating a second Deployment, Kubernetes updates production <code>checkout</code> in place with staging code and breaks database queries.',
      ],
      callout: {
        kind: 'warn',
        text: '<code>kubectl apply</code> is declarative by name: applying a manifest with an existing name in the same Namespace overwrites that live object.',
      },
      changes: [
        '+ kubectl applies staging manifest without -n flag',
        '~ checkout in default overwritten by staging v2',
        '+ Name collision in default panel',
        '− Built-in Namespaces (4 total) panel',
        '~ Name collisions 0 → 1',
      ],
      metrics: { namespaces: 4, matched: null, collisions: { v: 1, tone: 'bad' }, isolated: null },
      scene: scene(
        {
          nsDefault: zone(235, 200, 442, 300, 'Namespace · default', { tone: 'red', sub: 'name collision!' }),
          checkout: podBox(135, 136, 'checkout', { tone: 'red', state: 'hot', sub: 'staging v2!', tags: [tag('prod v1.4 lost', 'red')] }),
          billing: billingBox(335, 136, { state: 'dim', sub: 'v1.2 · prod' }),
          ordersDb: dbBox(235, 272, 'orders-db', { sub: 'Postgres · prod' }),
          nsSystem: zone(638, 120, 296, 140, 'kube-system', { tone: 'teal', state: 'dim', sub: 'cluster addons' }),
          kubeDns: box(565, 134, 'kube-dns', { icon: 'globe', tone: 'teal', state: 'dim', sub: 'CoreDNS :53' }),
          kubeProxy: box(711, 134, 'kube-proxy', { icon: 'split', tone: 'teal', state: 'dim', sub: 'node rules' }),
          nsPublic: zone(638, 244, 296, 72, 'kube-public', { tone: 'slate', state: 'dim', sub: 'readable by all' }),
          pubNote: note(638, 258, 'cluster-info · public ConfigMap', { tone: 'slate', state: 'dim' }),
          nsLease: zone(638, 330, 296, 72, 'kube-node-lease', { tone: 'slate', state: 'dim', sub: 'node Leases' }),
          leaseNote: note(638, 344, 'node-1 Lease · kubelet heartbeats', { tone: 'slate', state: 'dim' }),
          kubectl: box(64, 426, 'kubectl', { icon: 'code', tone: 'red', sub: 'no -n flag' }),
          colPanel: panel(306, 426, 'Name collision in default', [
            '! kubectl apply -f checkout-stg.yaml',
            '! omits -n → targets default',
            '! overwrote prod checkout Deployment',
          ], { w: 300 }),
        },
        {
          applyCol: link('kubectl', 'checkout', { fromSide: 't', toSide: 'l', tone: 'red', label: 'overwrites', labelAt: 0.34 }),
          db: link('checkout', 'ordersDb', { fromSide: 'r', fromShift: 12, toSide: 't', style: 'fail', label: 'schema err', labelAt: 0.65 }),
        },
        [
          { path: ['applyCol'], kind: 'meta', rate: 0.7 },
          { path: ['db'], kind: 'fail', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Namespaces',
      chapter: 'solution',
      title: 'Split prod and staging into separate Namespaces',
      body: [
        'Harbor Shop creates two dedicated Namespaces: <code>prod</code> and <code>staging</code>, bringing the cluster total to six alongside the four built-in ones.',
        'Resource names only have to be unique within their Namespace, so <code>checkout</code> in <code>prod</code> and <code>checkout</code> in <code>staging</code> coexist safely.',
        'Namespaces also anchor permissions and limits: role-based access control (<code>RBAC</code>) rules and <code>ResourceQuota</code> caps attach per Namespace.',
      ],
      callout: {
        kind: 'tip',
        text: 'Kubernetes adds <code>kubernetes.io/metadata.name</code> automatically on every Namespace so policies can match it reliably.',
      },
      changes: [
        '+ Namespace · prod and Namespace · staging',
        '+ staging storefront, checkout, and orders-db',
        '~ prod checkout restored to v1.4',
        '− kubectl, Name collision in default panel, kube-dns, kube-proxy, cluster-info, node-1 Lease',
        '+ Namespaces scope API names, RBAC & quotas panel',
        '~ Namespaces 4 → 6',
        '~ Name collisions 1 → 0',
      ],
      metrics: { namespaces: { v: 6, tone: 'good' }, matched: null, collisions: { v: 0, tone: 'good' }, isolated: null },
      scene: scene(
        {
          nsProd: zone(150, 190, 274, 292, 'Namespace · prod', { tone: 'blue', sub: 'RBAC + quota' }),
          checkout: podBox(150, 122, 'checkout', { sub: 'v1.4 · prod' }),
          billing: billingBox(82, 266),
          ordersDb: dbBox(218, 266, 'orders-db', { sub: 'Postgres' }),
          nsStaging: zone(442, 190, 274, 292, 'Namespace · staging', { tone: 'teal', sub: 'RBAC + quota' }),
          storefrontStg: storefrontBox(442, 122),
          checkoutStg: podBox(372, 266, 'checkout', { tone: 'teal', sub: 'v2' }),
          ordersDbStg: dbBox(512, 266, 'orders-db', { sub: 'staging' }),
          ...builtInRightColumn(),
          splitPanel: panel(296, 418, 'Namespaces scope API names, RBAC & quotas', [
            '+ prod/checkout and staging/checkout coexist cleanly',
            '+ RoleBinding & ResourceQuota attach per Namespace',
            '# 6 Namespaces total: prod, staging + 4 built-in',
          ], { w: 566 }),
        },
        {
          pay: link('checkout', 'billing', { fromSide: 'b', fromShift: -20, toSide: 't', label: 'pay', tone: 'green', labelAt: 0.55 }),
          db: link('checkout', 'ordersDb', { fromSide: 'b', fromShift: 20, toSide: 't', label: 'SQL', tone: 'violet', labelAt: 0.55 }),
          stgApi: link('storefrontStg', 'checkoutStg', { fromSide: 'b', fromShift: -16, toSide: 't', label: 'HTTP', tone: 'teal', labelAt: 0.55 }),
          stgDb: link('checkoutStg', 'ordersDbStg', { fromSide: 'r', toSide: 'l', tone: 'violet' }),
        },
        [
          { path: ['pay'], kind: 'http', bounce: true, back: 'ack', rate: 0.7 },
          { path: ['db'], kind: 'query', bounce: true, back: 'ack', rate: 0.7 },
          { path: ['stgApi', 'stgDb'], kind: 'http', bounce: true, back: 'ack', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Open traffic',
      chapter: 'problem',
      title: 'Namespaces isolate API names, not Pod network traffic',
      body: [
        'An engineer assumes separating <code>prod</code> and <code>staging</code> isolates their networks. Yet a misconfigured <code>storefront</code> Pod in <code>staging</code> dials <code>orders-db.prod</code> on port <code>5432</code> and connects immediately.',
        'By default, Kubernetes runs a flat Pod network: any Pod can reach any Pod or Service IP across Namespace borders.',
        'Namespaces isolate API scope, access permissions, and quotas only. Blocking traffic between Namespaces takes explicit <code>NetworkPolicy</code> rules enforced by the cluster’s CNI plugin.',
      ],
      callout: {
        kind: 'warn',
        text: 'Never rely on Namespaces alone as a security firewall. Cross-Namespace DNS names like <code>orders-db.prod.svc.cluster.local</code> resolve and route by default.',
      },
      changes: [
        '+ Cross-Namespace connection from staging storefront to prod orders-db',
        '+ Namespaces do NOT isolate Pod networking panel',
        '− Namespaces scope API names, RBAC & quotas panel',
        '~ Network isolation set to no',
      ],
      metrics: { namespaces: 6, matched: null, collisions: 0, isolated: { v: 'no', tone: 'bad' } },
      scene: scene(
        {
          nsProd: zone(150, 190, 274, 292, 'Namespace · prod', { tone: 'blue', sub: 'RBAC + quota' }),
          checkout: podBox(150, 122, 'checkout', { sub: 'v1.4 · prod' }),
          billing: billingBox(82, 266),
          ordersDb: dbBox(218, 266, 'orders-db', { tone: 'red', sub: 'Postgres', tags: [tag('reachable!', 'red')] }),
          nsStaging: zone(442, 190, 274, 292, 'Namespace · staging', { tone: 'teal', sub: 'RBAC + quota' }),
          storefrontStg: storefrontBox(442, 122, { tone: 'red', sub: 'calls prod DB!' }),
          checkoutStg: podBox(372, 266, 'checkout', { tone: 'teal', sub: 'v2', state: 'dim' }),
          ordersDbStg: dbBox(512, 266, 'orders-db', { sub: 'staging', state: 'dim' }),
          ...builtInRightColumn({ state: 'dim' }),
          openPanel: panel(296, 418, 'Namespaces do NOT isolate Pod networking', [
            '! staging Pod connects to orders-db.prod:5432',
            '! flat cluster network allows cross-NS packets',
            '+ blocking Pod traffic requires a NetworkPolicy',
          ], { w: 566 }),
        },
        {
          pay: link('checkout', 'billing', { fromSide: 'b', fromShift: -20, toSide: 't', label: 'pay', tone: 'green', labelAt: 0.55 }),
          db: link('checkout', 'ordersDb', { fromSide: 'b', fromShift: 20, toSide: 't', label: 'SQL', tone: 'violet', labelAt: 0.55 }),
          crossNs: link('storefrontStg', 'ordersDb', { fromSide: 'l', toSide: 'r', mid: 0.78, tone: 'red', label: 'orders-db.prod:5432', labelAt: 0.54 }),
        },
        [
          { path: ['pay'], kind: 'http', bounce: true, back: 'ack', rate: 0.6 },
          { path: ['db'], kind: 'query', bounce: true, back: 'ack', rate: 0.6 },
          { path: ['crossNs'], kind: 'query', bounce: true, back: 'ack', rate: 1.1 },
        ],
      ),
    },
    {
      short: 'Rigid names',
      chapter: 'problem',
      title: 'Generated Pod names break static targeting on every rollout',
      body: [
        'Suppose Harbor Shop’s <code>checkout</code> Service in <code>prod</code> tried to route traffic by naming a specific Pod, <code>checkout-4d2a1</code>.',
        'When a Deployment replaces Pods during a rollout or crash, Kubernetes generates fresh random suffixes like <code>checkout-7f9b2</code>, <code>checkout-9k4m1</code>, and <code>checkout-3x8p4</code>.',
        'Hardcoding Pod names drops traffic whenever replicas rotate. Static names also cannot group stable replicas apart from a canary Pod.',
      ],
      callout: {
        kind: 'warn',
        text: 'Pod names are ephemeral instance IDs, not stable identities. A Service needs a dynamic way to find whichever Pods belong together.',
      },
      changes: [
        '+ Service · checkout targeting terminated checkout-4d2a1',
        '+ Rotated Pods: checkout-7f9b2, checkout-9k4m1, checkout-3x8p4',
        '− checkout, billing, orders-db, storefront, Namespace · staging, and default, kube-system, kube-public, kube-node-lease',
        '− Namespaces do NOT isolate Pod networking panel',
        '+ Why Pod names break panel',
        '~ Matched pods set to 0',
      ],
      metrics: { namespaces: 6, matched: { v: 0, tone: 'bad' }, collisions: 0, isolated: 'no' },
      scene: scene(
        {
          nsProd: zone(252, 196, 468, 324, 'Namespace · prod', { tone: 'blue', sub: 'Deployment rotated Pods' }),
          checkoutSvc: svcBox(114, 196, 'Service · checkout', { sub: 'wants checkout-4d2a1' }),
          podOld: podBox(368, 96, 'checkout-4d2a1', { tone: 'red', state: 'down', sub: 'terminated · gone', h: 50 }),
          pod1: podBox(368, 166, 'checkout-7f9b2', { sub: 'rotated · unreached', h: 50 }),
          pod2: podBox(368, 236, 'checkout-9k4m1', { sub: 'rotated · unreached', h: 50 }),
          pod3: podBox(368, 306, 'checkout-3x8p4', { sub: 'rotated · unreached', h: 50 }),
          namePanel: panel(642, 196, 'Why Pod names break', [
            '! rollout replaces checkout-4d2a1',
            '! random suffixes change every time',
            '! names cannot split stable vs canary',
          ], { w: 282 }),
        },
        {
          miss: link('checkoutSvc', 'podOld', { fromSide: 'r', toSide: 'l', style: 'fail', label: '0 match', labelAt: 0.44 }),
        },
        [{ path: ['miss'], kind: 'fail', rate: 0.9 }],
      ),
    },
    {
      short: 'Labels',
      chapter: 'solution',
      title: 'Labels tag Pods with shared identifying attributes',
      body: [
        'Instead of relying on Pod names, Kubernetes attaches a <span class="term">label</span>: a key-value pair under <code>metadata.labels</code> used to identify and select objects.',
        'Each <code>checkout</code> Pod receives three labels: <code>app.kubernetes.io/name: checkout</code>, <code>env: prod</code>, and <code>track: stable</code>.',
        'When a Deployment replaces <code>checkout-7f9b2</code> with a new Pod, the new replica inherits the exact same labels so all three stay grouped.',
      ],
      callout: {
        kind: 'tip',
        text: 'Recommended keys like <code>app.kubernetes.io/name</code> let dashboards, GitOps tools, and CLI queries identify apps uniformly across teams.',
      },
      changes: [
        '− Terminated checkout-4d2a1 Pod',
        '~ checkout-7f9b2, checkout-9k4m1, checkout-3x8p4 tagged with Labels',
        '~ Service · checkout matches all 3 labeled Pods',
        '+ metadata.labels on each Pod panel',
        '− Why Pod names break panel',
        '~ Matched pods 0 → 3',
      ],
      metrics: { namespaces: 6, matched: { v: 3, tone: 'good' }, collisions: 0, isolated: 'no' },
      scene: scene(
        {
          nsProd: zone(252, 196, 468, 324, 'Namespace · prod', { tone: 'blue', sub: 'Pods carry Labels' }),
          checkoutSvc: svcBox(114, 196, 'Service · checkout', { sub: 'env=prod,track=stable' }),
          pod1: podBox(368, 108, 'checkout-7f9b2', { sub: 'app: checkout', h: 46, tags: [tag('env:prod', 'blue'), tag('track:stable', 'green')] }),
          pod2: podBox(368, 198, 'checkout-9k4m1', { sub: 'app: checkout', h: 46, tags: [tag('env:prod', 'blue'), tag('track:stable', 'green')] }),
          pod3: podBox(368, 288, 'checkout-3x8p4', { sub: 'app: checkout', h: 46, tags: [tag('env:prod', 'blue'), tag('track:stable', 'green')] }),
          labelsPanel: panel(642, 196, 'metadata.labels on each Pod', [
            '> app.kubernetes.io/name: checkout',
            '> env: prod',
            '> track: stable',
            '+ names rotate; labels stay identical',
          ], { w: 282 }),
        },
        {
          s1: link('checkoutSvc', 'pod1', { fromSide: 'r', toSide: 'l', fromShift: -12, tone: 'blue' }),
          s2: link('checkoutSvc', 'pod2', { fromSide: 'r', toSide: 'l', tone: 'blue', label: 'matches 3', labelAt: 0.45 }),
          s3: link('checkoutSvc', 'pod3', { fromSide: 'r', toSide: 'l', fromShift: 12, tone: 'blue' }),
        },
        [{ paths: [['s1'], ['s2'], ['s3']], kind: 'http', bounce: true, back: 'ack', rate: 1.8 }],
      ),
    },
    {
      short: 'Selectors',
      chapter: 'technique',
      title: 'Equality and set-based Selectors filter Pods dynamically',
      body: [
        'A <span class="term">label selector</span> is a query filter that dynamically matches objects by their labels instead of fixed names. Harbor Shop launches one canary Pod (<code>track: canary</code>) in <code>prod</code> beside a <code>staging</code> Pod.',
        'Equality selectors use <code>=</code> or <code>!=</code>: <code>env=prod,track=stable</code> matches the three stable Pods, while <code>track=canary</code> matches only the canary. <code>Service.spec.selector</code> supports equality maps only.',
        'Set-based selectors (<code>in</code>, <code>notin</code>, <code>exists</code>) work in controller <code>matchExpressions</code> inside a Namespace, or in cluster-wide <code>kubectl -A -l</code> queries.',
      ],
      callout: {
        kind: 'insight',
        text: 'Controllers and Services only select Pods inside their own Namespace. Cross-Namespace matching like <code>env in (prod, staging)</code> applies to cluster-wide <code>kubectl -A -l</code> queries or <code>NetworkPolicy</code>.',
      },
      changes: [
        '~ Service · checkout switched to Selector query targeting track=canary',
        '+ checkout-c2v8n canary Pod in prod',
        '+ Namespace · staging with checkout-s1m4q Pod',
        '+ Equality selectors (=, !=) and Set-based (in, notin, exists) panels',
        '− metadata.labels on each Pod panel',
        '~ Matched pods 3 → 1',
      ],
      metrics: { namespaces: 6, matched: 1, collisions: 0, isolated: 'no' },
      scene: scene(
        {
          nsProd: zone(252, 196, 468, 324, 'Namespace · prod', { tone: 'blue', sub: 'equality vs set-based' }),
          checkoutSvc: box(114, 196, 'Selector query', { icon: 'filter', tone: 'teal', sub: 'track=canary → 1' }),
          pod1: podBox(368, 96, 'checkout-7f9b2', { state: 'dim', sub: 'env:prod · track:stable', h: 46 }),
          pod2: podBox(368, 156, 'checkout-9k4m1', { state: 'dim', sub: 'env:prod · track:stable', h: 46 }),
          pod3: podBox(368, 216, 'checkout-3x8p4', { state: 'dim', sub: 'env:prod · track:stable', h: 46 }),
          podCanary: podBox(368, 290, 'checkout-c2v8n', { tone: 'teal', sub: 'env:prod · track:canary', h: 48, tags: [tag('matched!', 'green')] }),
          nsStaging: zone(642, 196, 282, 152, 'Namespace · staging', { tone: 'teal', sub: 'other NS' }),
          podStaging: podBox(642, 206, 'checkout-s1m4q', { tone: 'teal', state: 'dim', sub: 'env:staging · track:stable' }),
          eqPanel: panel(210, 424, 'Equality selectors (=, !=)', [
            '> env=prod,track=stable  → 3 Pods',
            '> track=canary           → 1 Pod',
            '# Service.spec.selector uses = only',
          ], { w: 368 }),
          setPanel: panel(598, 424, 'Set-based (in, notin, exists)', [
            '> env in (prod, staging) → 5 Pods',
            '> track notin (canary)   → 4 Pods',
            '# of 5 shown; matchExpressions / -l',
          ], { w: 368 }),
        },
        {
          s1: link('checkoutSvc', 'pod1', { fromSide: 'r', toSide: 'l', fromShift: -14, style: 'off' }),
          s2: link('checkoutSvc', 'pod2', { fromSide: 'r', toSide: 'l', fromShift: -4, style: 'off' }),
          s3: link('checkoutSvc', 'pod3', { fromSide: 'r', toSide: 'l', fromShift: 4, style: 'off' }),
          sCanary: link('checkoutSvc', 'podCanary', { fromSide: 'r', toSide: 'l', fromShift: 14, tone: 'teal', label: '1 match', labelAt: 0.45 }),
        },
        [{ path: ['sCanary'], kind: 'watch', rate: 1.0 }],
      ),
    },
    {
      short: 'Annotations',
      chapter: 'technique',
      title: 'Store non-identifying metadata in Annotations, not Labels',
      body: [
        'Label syntax is strict: keys allow an optional 253-character domain prefix and a 63-character name, while values cap at 63 characters. Neither accepts spaces, colons, or multi-line text, so full URLs do not fit.',
        'An <span class="term">annotation</span> stores non-identifying key-value metadata under <code>metadata.annotations</code> for tools and controllers rather than Pod selection.',
        'Harbor Shop attaches git commit SHAs, CI build URLs, and scrape flags as annotations. Total annotation size per object caps at <code>256 KiB</code>.',
      ],
      callout: {
        kind: 'insight',
        text: 'Rule of thumb: if a Service, controller, or <code>kubectl -l</code> query will filter by it, use a Label. Everything else belongs in Annotations.',
      },
      changes: [
        '~ Selector query restored to Service · checkout (3 stable Pods)',
        '− checkout-c2v8n canary Pod, Namespace · staging, and checkout-s1m4q',
        '− Equality selectors (=, !=) and Set-based (in, notin, exists) panels',
        '+ metadata.labels (for selection) and metadata.annotations (extra) panels',
        '~ Matched pods 1 → 3',
      ],
      metrics: { namespaces: 6, matched: { v: 3, tone: 'good' }, collisions: 0, isolated: 'no' },
      scene: scene(
        {
          nsProd: zone(252, 196, 468, 324, 'Namespace · prod', { tone: 'blue', sub: 'Labels select; Annotations describe' }),
          checkoutSvc: svcBox(114, 196, 'Service · checkout', { sub: 'env=prod,track=stable' }),
          pod1: podBox(368, 108, 'checkout-7f9b2', { sub: 'stable · annotated', h: 46, tags: [tag('env:prod', 'blue'), tag('track:stable', 'green')] }),
          pod2: podBox(368, 198, 'checkout-9k4m1', { sub: 'stable · annotated', h: 46, tags: [tag('env:prod', 'blue'), tag('track:stable', 'green')] }),
          pod3: podBox(368, 288, 'checkout-3x8p4', { sub: 'stable · annotated', h: 46, tags: [tag('env:prod', 'blue'), tag('track:stable', 'green')] }),
          labelsPanel: panel(642, 110, 'metadata.labels (for selection)', [
            '> app.kubernetes.io/name: checkout',
            '> env: prod   track: stable',
            '+ key ≤ 253/63, val ≤ 63; select',
          ], { w: 282 }),
          annotationsPanel: panel(642, 274, 'metadata.annotations (extra)', [
            '+ git-sha: 9f4c2a1e8d3b7f0...',
            '+ build-url: https://ci.harbor...',
            '+ prometheus.io/scrape: "true"',
            '# max 256 KiB total; no select',
          ], { w: 282 }),
        },
        {
          s1: link('checkoutSvc', 'pod1', { fromSide: 'r', toSide: 'l', fromShift: -12, tone: 'blue' }),
          s2: link('checkoutSvc', 'pod2', { fromSide: 'r', toSide: 'l', tone: 'blue', label: 'matches 3', labelAt: 0.45 }),
          s3: link('checkoutSvc', 'pod3', { fromSide: 'r', toSide: 'l', fromShift: 12, tone: 'blue' }),
        },
        [{ paths: [['s1'], ['s2'], ['s3']], kind: 'http', bounce: true, back: 'ack', rate: 1.5 }],
      ),
    },
    {
      short: 'Cluster scope',
      chapter: 'tradeoff',
      title: 'Cluster-scoped resources live outside any Namespace',
      body: [
        'Most workload objects are <span class="term">namespaced</span>: a Pod, Deployment, Service, or Role belongs inside one Namespace so teams can reuse names.',
        'However, shared infrastructure cannot belong to one team’s partition. A <span class="term">cluster-scoped</span> resource lives outside every Namespace, so its name must be unique cluster-wide.',
        '<code>Node</code>, <code>PersistentVolume</code>, <code>StorageClass</code>, <code>ClusterRole</code>, and <code>Namespace</code> itself belong to no Namespace: <code>kubectl</code> ignores <code>-n prod</code> and lists them cluster-wide.',
      ],
      callout: {
        kind: 'tip',
        text: 'Run <code>kubectl api-resources</code> to check the <code>NAMESPACED</code> column (<code>true</code> or <code>false</code>) for every object type in your cluster.',
      },
      changes: [
        '+ Cluster-scoped zone: Node, PersistentVolume, ClusterRole, Namespace',
        '+ Namespaced vs Cluster-scoped reference panels',
        '− metadata.labels and metadata.annotations panels',
      ],
      metrics: { namespaces: 6, matched: 3, collisions: 0, isolated: 'no' },
      scene: step9Scene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap',
      body: [
        `<ul class="takeaways">
          <li>Clusters start with four built-in <b>Namespaces</b> (<code>default</code>, <code>kube-system</code>, <code>kube-public</code>, <code>kube-node-lease</code>); split teams like <code>prod</code> and <code>staging</code> to avoid collisions.</li>
          <li>Namespaces isolate API names, RBAC, and resource quotas, <b>not</b> Pod network traffic (which requires a <code>NetworkPolicy</code>).</li>
          <li><b>Labels</b> (<code>metadata.labels</code>, keys up to 253/63 characters and values up to 63) identify rotating Pods independently of generated suffixes.</li>
          <li><b>Label selectors</b> match Pods dynamically using equality (<code>=</code>, <code>!=</code>) or set-based (<code>in</code>, <code>notin</code>, <code>exists</code>) rules inside a Namespace.</li>
          <li><b>Annotations</b> store non-identifying metadata (up to 256 KiB), while <b>cluster-scoped</b> objects (<code>Node</code>, <code>PersistentVolume</code>, <code>ClusterRole</code>, <code>Namespace</code>) live outside any Namespace.</li>
        </ul>`,
      ],
      callout: {
        kind: 'next',
        text: 'Next up: <b>ReplicaSets, Deployments &amp; Rollouts</b>. How controllers use label selectors to keep Pod replicas running and upgrade versions without downtime.',
      },
      metrics: { namespaces: 6, matched: 3, collisions: 0, isolated: 'no' },
      scene: step9Scene,
    },
  ],
};
