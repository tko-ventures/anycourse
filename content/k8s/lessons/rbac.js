import { box, zone, panel, link, scene } from '../../../engine/kit.js';

// The cast: alice (a Checkout developer, already authenticated), kube-apiserver and its RBAC
// authorizer on the left; the prod and staging Namespaces on the right, each a column of
// resources whose second line says what alice may do there; Nodes (cluster-scoped) at the
// bottom right; alice's ClusterRoleBinding (when she has one) on the left. A zone's sub names
// alice's RoleBinding in that Namespace. Each step sends one or two of alice's requests
// through the authorizer to a resource: allowed (200) or denied (403).
const alice = (o = {}) => box(85, 70, 'alice', { icon: 'user', tone: 'slate', sub: 'Checkout dev', h: 48, ...o });
const api = (o = {}) => box(285, 70, 'kube-apiserver', { icon: 'controller', tone: 'blue', sub: 'AuthN ✓ alice', h: 48, ...o });
const rbac = (o = {}) => box(285, 190, 'RBAC', { icon: 'shield', tone: 'amber', sub: 'authorizer', h: 48, ...o });
const prodZone = (sub) => zone(610, 88, 290, 152, 'prod', { tone: 'blue', sub });
const stagingZone = (sub) => zone(610, 280, 290, 200, 'staging', { tone: 'teal', sub });
const res = (y, label, sub, o = {}) => box(610, y, label, { icon: 'box', tone: 'slate', sub, w: 230, h: 44, ...o });
const crbBox = (sub, o = {}) => box(112, 300, 'ClusterRoleBinding', { icon: 'key', tone: 'amber', sub, h: 48, ...o });
const card = (title, lines) => panel(200, 425, title, lines, { w: 370 });

// Rows: prod 64 / 122, staging 232 / 290 / 348, Nodes 440.
const ROWS = { pPods: 64, pSec: 122, sWork: 232, sSec: 290, s3: 348 };
const DEFAULT_RES = {
  pPods: ['Pods', 'alice: no access'],
  pSec: ['Secrets', 'alice: no access'],
  sWork: ['Deployments, Pods', 'alice: no access'],
  sSec: ['Secrets', 'alice: no access'],
};

// Assemble a step. `access` overrides a resource's [label, sub, opts]; `reqs` are alice's
// requests this step: { to, ok }. `row3` adds a third staging resource (RoleBindings, Orders).
const world = ({ prod = 'no RoleBinding', staging = 'no RoleBinding', access = {}, nodes = 'alice: no access', nodesO = {}, row3, crb, reqs, card: c }) => {
  const nodesList = {
    alice: alice(),
    api: api(),
    rbac: rbac(),
    prod: prodZone(prod),
    staging: stagingZone(staging),
  };
  for (const id of Object.keys(DEFAULT_RES)) {
    const [label, sub, o = {}] = access[id] || DEFAULT_RES[id];
    nodesList[id] = res(ROWS[id], label, sub, { state: sub.endsWith('no access') ? 'dim' : undefined, ...o });
  }
  if (row3) nodesList[row3.id] = res(ROWS.s3, row3.label, row3.sub, row3.o || {});
  nodesList.nodes = box(610, 440, 'Nodes', { icon: 'layers', tone: 'slate', sub: nodes, w: 230, h: 44, state: nodes.endsWith('no access') ? 'dim' : undefined, ...nodesO });
  if (crb) nodesList.crb = crbBox(crb.sub, crb.o || {});
  nodesList.card = c;

  const links = {
    req: link('alice', 'api', { fromSide: 'r', toSide: 'l', label: 'kubectl', tone: 'slate' }),
    authz: link('api', 'rbac', { fromSide: 'b', toSide: 't', label: 'allowed?', tone: 'amber' }),
  };
  const flows = [];
  for (const r of reqs) {
    const id = `to_${r.to}`;
    links[id] = link('rbac', r.to, { fromSide: 'r', toSide: 'l', ...(r.ok ? { tone: 'green' } : { style: 'fail' }) });
    flows.push(r.ok ? { path: ['req', 'authz', id], kind: 'http', bounce: true, back: 'ack', rate: 0.7 } : { path: ['req', 'authz', id], kind: 'denied', rate: 0.8 });
  }
  return scene(nodesList, links, flows);
};

// alice's grants as they build up.
const PODS_READ = { pPods: ['Pods', 'alice: get · list · watch', { tone: 'green' }] };
const VIEW_STAGING = {
  sWork: ['Deployments, Pods', 'alice: read (view)', { tone: 'green' }],
  sSec: ['Secrets', 'alice: no access'],
};
const NODES_READ = { nodes: 'alice: get · list · watch', nodesO: { tone: 'green' } };
const NODE_CRB = { sub: 'alice → node-reader' };
const ADMIN_STAGING = {
  sWork: ['Deployments, Pods', 'alice: read/write + exec', { tone: 'amber' }],
  sSec: ['Secrets', 'alice: read/write', { tone: 'amber' }],
};

const aggScene = world({
  prod: 'alice: pod-reader',
  staging: 'alice: admin',
  access: { ...PODS_READ, ...ADMIN_STAGING },
  ...NODES_READ,
  crb: NODE_CRB,
  row3: { id: 'orders', label: 'Orders (CRD)', sub: 'alice: get · list · watch', o: { tone: 'green' } },
  reqs: [{ to: 'orders', ok: true }],
  card: card('ClusterRole harbor-orders-view', [
    '  labels: {…/aggregate-to-view: "true"}',
    '  rules:',
    '  - apiGroups: [shop.harbor.io]',
    '    resources: [orders]',
    '    verbs: [get, list, watch]',
    '+ merged into view, edit, admin',
  ]),
});

const canIScene = world({
  prod: 'alice: pod-reader',
  staging: 'alice: admin',
  access: { ...PODS_READ, ...ADMIN_STAGING },
  ...NODES_READ,
  crb: NODE_CRB,
  row3: { id: 'orders', label: 'Orders (CRD)', sub: 'alice: get · list · watch', o: { tone: 'green' } },
  reqs: [
    { to: 'pPods', ok: true },
    { to: 'pSec', ok: false },
    { to: 'nodes', ok: true },
  ],
  card: card('kubectl auth can-i … --as=alice', [
    '+ list pods -n prod              yes',
    '! get secrets -n prod            no',
    '+ list nodes                     yes',
    '+ create pods/exec -n staging    yes',
    '! create rolebindings -n prod    no',
    '# --as needs the impersonate verb',
  ]),
});

export default {
  id: 'rbac',
  title: 'RBAC: Roles, Bindings & Least Privilege',
  summary: 'Grant exactly what each identity needs: Roles, bindings, scoping ClusterRoles, and the traps that leak more.',
  minutes: 12,
  level: 'intermediate',
  metrics: [
    { key: 'verdict', label: 'This request' },
    { key: 'nsScope', label: 'Namespaces open' },
    { key: 'secretRisk', label: 'Secrets readable' },
    { key: 'bindings', label: 'alice’s bindings' },
  ],
  legend: [
    ['http', 'alice’s API request'],
    ['ack', '200 OK'],
    ['denied', '403 Forbidden'],
  ],
  goals: [
    { text: 'Why an authenticated identity can do nothing until a binding grants it', step: 1 },
    { text: 'How a Role and a RoleBinding grant verbs on resources in one Namespace', step: 2 },
    { text: 'How a RoleBinding scopes a reusable ClusterRole to one Namespace, and when a ClusterRoleBinding is needed', step: 4 },
    { text: 'Why list on Secrets reveals their values, and why RBAC has no deny rules', step: 6 },
    { text: 'What view, edit, admin and cluster-admin grant, and how escalation is blocked', step: 9 },
    { text: 'How aggregated ClusterRoles grow and how to test access with kubectl auth can-i', step: 11 },
  ],
  checks: { ignore: ['long-text@step 8', 'long-text@step 10', 'long-text@step 11'] },
  quiz: [
    {
      q: 'alice has a RoleBinding in <code>staging</code> to the ClusterRole <code>view</code>. She runs <code>kubectl get nodes</code>. What happens?',
      options: [
        'It lists the nodes, because view is a ClusterRole',
        'Forbidden: a RoleBinding cannot grant access to Nodes',
        'It lists only the nodes that run staging Pods',
      ],
      answer: 1,
      why: 'A RoleBinding grants its role’s rules only inside its own Namespace, whatever kind of role it references. Nodes belong to no Namespace, so only a <b>ClusterRoleBinding</b> can grant them.',
    },
    {
      q: 'An auditor gets a Role with only <code>list</code> on <code>secrets</code> in <code>prod</code>, “so they can see the names”. What can they actually read?',
      options: [
        'Every Secret’s data, inside the list response',
        'The names only: values need the get verb',
        'Nothing: list on Secrets also requires get',
      ],
      answer: 0,
      why: 'A list response carries whole objects, data included. In the lab, <code>kubectl get secret orders-db</code> was forbidden while <code>kubectl get secrets -o yaml</code> printed the password. The same holds for <code>watch</code>.',
    },
    {
      q: 'The team wants alice to have <code>edit</code> in <code>prod</code> but never read Secrets there. Which approach works?',
      options: [
        'Bind edit, then add a Role that denies get on secrets',
        'Bind edit with a second RoleBinding of higher priority',
        'Write a custom Role listing only what she needs',
      ],
      answer: 2,
      why: 'RBAC rules only allow; there is no deny and no priority. Her access is the union of her bindings, so the only way to leave Secrets out is not to grant them. Even then, creating Pods lets her mount a Secret, so check which verbs she really needs.',
    },
    {
      q: 'alice is <code>admin</code> in <code>staging</code>. She runs <code>kubectl create rolebinding me-root -n staging --clusterrole=cluster-admin --user=alice</code>. What happens?',
      options: [
        'Created: admin may create RoleBindings in staging',
        'Created, and it is harmless because it stays in staging',
        'Forbidden: it would grant rights she does not hold',
      ],
      answer: 2,
      why: 'To bind a role you must already hold all of its permissions at that scope, or have the <code>bind</code> verb on that role. cluster-admin includes rights admin lacks (such as writing the Namespace or its quota), so the lab refused it: “attempting to grant RBAC permissions not currently held”.',
    },
    {
      q: 'Harbor Shop adds an <code>orders</code> custom resource. How should every holder of <code>view</code> get read access to it?',
      options: [
        'Create a ClusterRole for orders with the aggregate-to-view label',
        'Add the orders rule to the view ClusterRole with kubectl edit',
        'Create a RoleBinding for orders in every Namespace',
      ],
      answer: 0,
      why: '<code>view</code> is an aggregated ClusterRole: a controller rebuilds its rules from every ClusterRole carrying its label. Hand edits to its <code>rules</code> are overwritten; in the lab an added rule vanished within seconds.',
    },
  ],
  steps: [
    {
      short: '403',
      chapter: 'setup',
      title: 'alice is authenticated, and can do nothing',
      body: [
        'The previous lesson got alice, a Checkout developer, a verified identity. She runs <code>kubectl get pods -n prod</code> and gets <code>403 Forbidden</code>.',
        'Knowing who sent a request is <span class="term">authentication</span>. Deciding whether that identity may do it is <span class="term">authorization</span>. For every request, <code>kube-apiserver</code> asks: may this user perform this <b>verb</b> on this <b>resource</b> in this <b>Namespace</b>?',
        'The usual answer comes from <span class="term">RBAC</span> (role-based access control, <code>rbac.authorization.k8s.io/v1</code>). It allows only what some binding grants, and nothing names alice yet.',
      ],
      callout: {
        kind: 'insight',
        text: 'In the lab, a new user and a new ServiceAccount both got “no” for <code>list pods</code>. All they could do was discovery and health checks (<code>/version</code>, <code>/healthz</code>) and ask about their own access.',
      },
      metrics: { verdict: { v: '403', tone: 'bad' }, nsScope: 0, secretRisk: 'none', bindings: 0 },
      scene: world({
        reqs: [{ to: 'pPods', ok: false }],
        card: card('kubectl get pods -n prod', [
          '! Error from server (Forbidden):',
          '! pods is forbidden: User "alice"',
          '! cannot list resource "pods" in',
          '! API group "" in the namespace "prod"',
          '# no binding names alice',
        ]),
      }),
    },
    {
      short: 'Role',
      chapter: 'solution',
      title: 'A Role and a RoleBinding let alice read prod Pods',
      body: [
        'A <span class="term">Role</span> is a list of rules inside one Namespace. Each rule allows some <b>verbs</b> (<code>get</code>, <code>list</code>, <code>watch</code>, <code>create</code>…) on some <b>resources</b> in an API group. <code>pod-reader</code> allows reading Pods in <code>prod</code>.',
        'A <span class="term">RoleBinding</span> grants a role to <span class="term">subjects</span>: users, groups or ServiceAccounts. <code>alice-pod-reader</code> grants <code>pod-reader</code> to alice, in <code>prod</code> only.',
        'Her <code>list pods</code> now returns <code>200</code>. Deleting a Pod, or reading Pods in <code>staging</code>, is still forbidden.',
      ],
      callout: {
        kind: 'tip',
        text: 'Lab: after the binding, <code>kubectl auth can-i list pods -n prod --as=alice</code> said yes; the same in <code>staging</code>, or <code>delete pods</code> in <code>prod</code>, said no.',
      },
      changes: [
        '+ Role pod-reader in prod (get, list, watch pods)',
        '+ RoleBinding alice-pod-reader in prod',
        '~ prod Pods: no access → get · list · watch',
        '~ This request 403 → 200, Namespaces 0 → 1, bindings 0 → 1',
      ],
      metrics: { verdict: { v: '200', tone: 'good' }, nsScope: 1, secretRisk: 'none', bindings: 1 },
      scene: world({
        prod: 'alice: pod-reader',
        access: PODS_READ,
        reqs: [{ to: 'pPods', ok: true }],
        card: card('Role pod-reader · namespace: prod', [
          '  rules:',
          '  - apiGroups: [""]   # core group',
          '    resources: [pods]',
          '    verbs: [get, list, watch]',
          '+ RoleBinding alice-pod-reader',
          '+   subjects: [User alice]',
        ]),
      }),
    },
    {
      short: 'cluster-admin',
      chapter: 'problem',
      title: 'One ClusterRoleBinding hands alice the whole cluster',
      body: [
        'alice now needs to debug <code>staging</code> and look at Nodes. A busy admin runs <code>kubectl create clusterrolebinding alice-admin --clusterrole=cluster-admin --user=alice</code>.',
        'A <span class="term">ClusterRole</span> is a role that belongs to no Namespace. A <span class="term">ClusterRoleBinding</span> grants one in every Namespace and on cluster-scoped resources. <code>cluster-admin</code>’s rules are <code>*</code> verbs on <code>*</code> resources in <code>*</code> API groups.',
        'alice can now read every Secret in every Namespace, delete Namespaces and rewrite RBAC itself.',
      ],
      callout: {
        kind: 'warn',
        text: 'Lab: <code>kubectl auth can-i get secrets -A --as=alice</code> and <code>can-i \'*\' \'*\'</code> both said yes. By default <code>cluster-admin</code> is bound to the group <code>system:masters</code> only.',
      },
      changes: [
        '+ ClusterRoleBinding alice-admin → cluster-admin',
        '~ Every resource: all verbs for alice',
        '~ Requests: get Secrets in prod and staging',
        '~ Namespaces 1 → all, Secrets none → all',
      ],
      metrics: { verdict: { v: '200', tone: 'warn' }, nsScope: { v: 'all', tone: 'bad' }, secretRisk: { v: 'all', tone: 'bad' }, bindings: 2 },
      scene: world({
        prod: 'alice: pod-reader',
        access: {
          pPods: ['Pods', 'alice: all verbs', { tone: 'amber' }],
          pSec: ['Secrets', 'alice: all verbs', { tone: 'amber', state: 'hot' }],
          sWork: ['Deployments, Pods', 'alice: all verbs', { tone: 'amber' }],
          sSec: ['Secrets', 'alice: all verbs', { tone: 'amber', state: 'hot' }],
        },
        nodes: 'alice: all verbs',
        nodesO: { tone: 'amber' },
        crb: { sub: 'alice → cluster-admin', o: { state: 'hot' } },
        reqs: [
          { to: 'pSec', ok: true },
          { to: 'sSec', ok: true },
        ],
        card: card('ClusterRole cluster-admin', [
          '! - apiGroups: ["*"]',
          '!   resources: ["*"]',
          '!   verbs: ["*"]',
          '! - nonResourceURLs: ["*"]',
          '!   verbs: ["*"]',
          '# bound cluster-wide to alice',
        ]),
      }),
    },
    {
      short: 'Scope it',
      chapter: 'solution',
      title: 'A RoleBinding scopes the view ClusterRole to staging',
      body: [
        'The admin deletes <code>alice-admin</code> and runs <code>kubectl create rolebinding alice-view -n staging --clusterrole=view --user=alice</code>.',
        'A RoleBinding may reference a ClusterRole. Its rules then apply only inside the binding’s Namespace. One built-in <code>view</code> (read most objects) serves every team, bound one Namespace at a time.',
        'alice reads Deployments and Pods in <code>staging</code>, still only Pods in <code>prod</code>, and no Secrets anywhere.',
      ],
      callout: {
        kind: 'tip',
        text: 'Lab: <code>list deployments</code> said yes in <code>staging</code> and no in <code>prod</code>; <code>get secrets</code> said no in <code>staging</code>.',
      },
      changes: [
        '− ClusterRoleBinding alice-admin',
        '+ RoleBinding alice-view in staging → ClusterRole view',
        '~ staging Deployments, Pods: read; Secrets: no access',
        '~ Namespaces all → 2, Secrets all → none',
      ],
      metrics: { verdict: { v: '200', tone: 'good' }, nsScope: 2, secretRisk: { v: 'none', tone: 'good' }, bindings: 2 },
      scene: world({
        prod: 'alice: pod-reader',
        staging: 'alice: view',
        access: { ...PODS_READ, ...VIEW_STAGING },
        reqs: [{ to: 'sWork', ok: true }],
        card: card('RoleBinding alice-view · staging', [
          '  roleRef:',
          '    kind: ClusterRole',
          '    name: view',
          '  subjects: [User alice]',
          '+ rules apply in staging only',
        ]),
      }),
    },
    {
      short: 'Nodes',
      chapter: 'technique',
      title: 'Cluster-scoped resources need a ClusterRoleBinding',
      body: [
        '<code>kubectl get nodes</code> still fails. Nodes and PersistentVolumes belong to no Namespace, so no RoleBinding can grant them, whatever role it references.',
        'The admin writes a small ClusterRole, <code>node-reader</code> (<code>get</code>, <code>list</code>, <code>watch</code> on <code>nodes</code>), and grants it with a ClusterRoleBinding. That is the right use of one: a narrow role over cluster-scoped resources.',
      ],
      callout: {
        kind: 'insight',
        text: 'Lab: a RoleBinding to <code>node-reader</code> left <code>can-i list nodes</code> at no; a ClusterRoleBinding to it made it yes.',
      },
      changes: [
        '+ ClusterRole node-reader',
        '+ ClusterRoleBinding alice-nodes → node-reader',
        '~ Nodes: no access → get · list · watch',
        '~ alice’s bindings 2 → 3',
      ],
      metrics: { verdict: { v: '200', tone: 'good' }, nsScope: 2, secretRisk: 'none', bindings: 3 },
      scene: world({
        prod: 'alice: pod-reader',
        staging: 'alice: view',
        access: { ...PODS_READ, ...VIEW_STAGING },
        ...NODES_READ,
        crb: NODE_CRB,
        reqs: [{ to: 'nodes', ok: true }],
        card: card('ClusterRole node-reader', [
          '  rules:',
          '  - apiGroups: [""]',
          '    resources: [nodes]',
          '    verbs: [get, list, watch]',
          '+ ClusterRoleBinding alice-nodes',
        ]),
      }),
    },
    {
      short: 'List leaks',
      chapter: 'problem',
      title: 'list on Secrets returns their values',
      body: [
        'Debugging a missing mount, alice asks to see which Secrets exist in <code>prod</code>. The admin adds a Role <code>secret-lister</code> with only the <code>list</code> verb on <code>secrets</code>, assuming that without <code>get</code> the values stay hidden.',
        '<code>kubectl get secret orders-db</code> is indeed forbidden. But <code>kubectl get secrets -n prod -o yaml</code> works, and a list response carries whole objects: every Secret’s <code>data</code>, base64-encoded, not encrypted.',
      ],
      callout: {
        kind: 'warn',
        text: 'Kubernetes docs: “<code>list</code> and <code>watch</code> access also effectively allow for users to reveal the Secret contents.” The lab printed the password with list alone.',
      },
      changes: [
        '+ Role secret-lister + RoleBinding in prod (list secrets)',
        '~ prod Secrets: no access → list = every value',
        '~ Secrets none → prod, bindings 3 → 4',
      ],
      metrics: { verdict: { v: '200', tone: 'warn' }, nsScope: 2, secretRisk: { v: 'prod', tone: 'bad' }, bindings: 4 },
      scene: world({
        prod: 'alice: pod-reader + secret-lister',
        staging: 'alice: view',
        access: { ...PODS_READ, ...VIEW_STAGING, pSec: ['Secrets', 'alice: list = every value', { tone: 'amber', state: 'hot' }] },
        ...NODES_READ,
        crb: NODE_CRB,
        reqs: [{ to: 'pSec', ok: true }],
        card: card('alice in prod', [
          '$ kubectl get secret orders-db',
          '! Forbidden: cannot get "secrets"',
          '$ kubectl get secrets -o yaml',
          '! data: {password: czNjcjN0LXB3}',
          '# list returns whole objects',
        ]),
      }),
    },
    {
      short: 'No deny',
      chapter: 'insight',
      title: 'RBAC only adds: remove the grant, you cannot deny it',
      body: [
        'The tempting fix is “keep list, deny reading data”. RBAC has no deny. A rule has only <code>apiGroups</code>, <code>resources</code>, <code>resourceNames</code>, <code>verbs</code> and <code>nonResourceURLs</code>, and each one allows.',
        'What alice may do is the union of every role bound to her and to her groups. Nothing can subtract from it: you cannot grant <code>*</code> and carve out <code>secrets</code>. The only fix is to delete <code>secret-lister</code>.',
      ],
      callout: {
        kind: 'insight',
        text: 'Kubernetes docs: “Permissions are purely additive (there are no ‘deny’ rules).” For least privilege, start from nothing and add, rather than starting broad.',
      },
      changes: [
        '− Role secret-lister and its RoleBinding',
        '~ prod Secrets: no access again',
        '~ This request 200 → 403, Secrets prod → none, bindings 4 → 3',
      ],
      metrics: { verdict: { v: '403', tone: 'good' }, nsScope: 2, secretRisk: { v: 'none', tone: 'good' }, bindings: 3 },
      scene: world({
        prod: 'alice: pod-reader',
        staging: 'alice: view',
        access: { ...PODS_READ, ...VIEW_STAGING },
        ...NODES_READ,
        crb: NODE_CRB,
        reqs: [{ to: 'pSec', ok: false }],
        card: card('PolicyRule: every field allows', [
          '  apiGroups:       [""]',
          '  resources:       [secrets]',
          '  resourceNames:   [orders-db]',
          '  verbs:           [get]',
          '! no deny, no except, no priority',
        ]),
      }),
    },
    {
      short: 'Built-ins',
      chapter: 'tradeoff',
      title: 'edit reads Secrets and can act as any ServiceAccount',
      body: [
        'alice must now deploy to <code>staging</code>, so the admin swaps <code>view</code> for <code>edit</code>. A binding’s <code>roleRef</code> cannot change: the old RoleBinding is deleted and a new one created.',
        '<table><tr><th>ClusterRole</th><th>Grants in a Namespace</th></tr><tr><td><code>view</code></td><td>read most objects; no Secrets, no RBAC</td></tr><tr><td><code>edit</code></td><td>write most objects, Secrets, <code>pods/exec</code>; no RBAC</td></tr><tr><td><code>admin</code></td><td>edit plus Roles and RoleBindings</td></tr><tr><td><code>cluster-admin</code></td><td>everything</td></tr></table>',
        '<code>edit</code> can read every Secret, exec into Pods, and run Pods as any ServiceAccount in <code>staging</code>, gaining whatever those accounts may do.',
      ],
      callout: {
        kind: 'warn',
        text: 'Lab: <code>edit</code> allowed <code>get secrets</code>, <code>create pods/exec</code>, <code>create serviceaccounts/token</code> and <code>impersonate serviceaccounts</code>, but not <code>get roles</code>.',
      },
      changes: [
        '− RoleBinding alice-view',
        '+ RoleBinding alice-edit in staging → ClusterRole edit',
        '~ staging: read/write + exec, Secrets read/write',
        '~ This request 403 → 200, Secrets none → staging',
      ],
      metrics: { verdict: { v: '200', tone: 'warn' }, nsScope: 2, secretRisk: { v: 'staging', tone: 'warn' }, bindings: 3 },
      scene: world({
        prod: 'alice: pod-reader',
        staging: 'alice: edit',
        access: { ...PODS_READ, ...ADMIN_STAGING },
        ...NODES_READ,
        crb: NODE_CRB,
        reqs: [{ to: 'sSec', ok: true }],
        card: card('ClusterRole edit (lab)', [
          '+ deployments, pods: read/write',
          '! secrets: get list watch create…',
          '! pods/exec: create',
          '! serviceaccounts: impersonate',
          '# roles, rolebindings: none',
        ]),
      }),
    },
    {
      short: 'Escalation',
      chapter: 'technique',
      title: 'RBAC will not let alice grant what she lacks',
      body: [
        'alice becomes <code>admin</code> of <code>staging</code> so she can onboard teammates. She can now create RoleBindings there. She tries <code>kubectl create rolebinding alice-root -n staging --clusterrole=cluster-admin --user=alice</code>, and it is refused.',
        'You may create or update a role only if you already hold every permission in it, at that scope. You may bind a role only if you hold all of its permissions, or have the <code>bind</code> verb on that role. Binding <code>edit</code> to a teammate in <code>staging</code> works.',
      ],
      callout: {
        kind: 'warn',
        text: 'The bypasses are verbs: <code>escalate</code> on roles and <code>bind</code> on roles. <code>impersonate</code> on users, groups or ServiceAccounts lets one act as another identity. Grant all three as carefully as cluster-admin.',
      },
      changes: [
        '~ RoleBinding in staging: edit → admin',
        '+ staging RoleBindings: alice may create',
        '~ Request create rolebinding alice-root: 403',
      ],
      metrics: { verdict: { v: '403', tone: 'good' }, nsScope: 2, secretRisk: { v: 'staging', tone: 'warn' }, bindings: 3 },
      scene: world({
        prod: 'alice: pod-reader',
        staging: 'alice: admin',
        access: { ...PODS_READ, ...ADMIN_STAGING },
        ...NODES_READ,
        crb: NODE_CRB,
        row3: { id: 'rb', label: 'RoleBindings', sub: 'alice: create (with limits)', o: { tone: 'amber' } },
        reqs: [{ to: 'rb', ok: false }],
        card: card('create rolebinding alice-root', [
          '! forbidden: user "alice" is',
          '! attempting to grant RBAC',
          '! permissions not currently held:',
          '! {APIGroups:["*"], Resources:["*"],',
          '!  Verbs:["*"]}',
        ]),
      }),
    },
    {
      short: 'Aggregation',
      chapter: 'technique',
      title: 'Aggregated ClusterRoles pick up new resources',
      body: [
        'Harbor Shop adds an <code>orders</code> custom resource (API group <code>shop.harbor.io</code>). Built-in roles know nothing of it.',
        '<code>view</code>, <code>edit</code> and <code>admin</code> are <span class="term">aggregated ClusterRoles</span>: a controller fills each one’s rules from every ClusterRole carrying a matching label. The team creates <code>harbor-orders-view</code> labelled <code>rbac.authorization.k8s.io/aggregate-to-view: "true"</code>. <code>view</code> itself carries <code>aggregate-to-edit</code>, and <code>edit</code> carries <code>aggregate-to-admin</code>, so all three gain the read rule.',
      ],
      callout: {
        kind: 'tip',
        text: 'Never edit an aggregated role’s <code>rules</code>: the control plane overwrites them. In the lab, a rule added to <code>view</code> was gone within seconds.',
      },
      changes: [
        '− staging RoleBindings',
        '+ Orders (CRD) in staging',
        '+ ClusterRole harbor-orders-view (aggregate-to-view)',
        '~ Request list orders: 200',
      ],
      metrics: { verdict: { v: '200', tone: 'good' }, nsScope: 2, secretRisk: { v: 'staging', tone: 'warn' }, bindings: 3 },
      scene: aggScene,
    },
    {
      short: 'can-i',
      chapter: 'tradeoff',
      title: 'Test access with kubectl auth can-i, not by reading YAML',
      body: [
        'alice’s access now comes from three bindings, one of them to <code>admin</code>, which is assembled from many other ClusterRoles. Reading YAML by eye misses things, such as <code>edit</code>’s Secrets.',
        '<code>kubectl auth can-i &lt;verb&gt; &lt;resource&gt; -n &lt;ns&gt; --as=alice</code> asks the authorizer itself. <code>--list</code> prints every rule an identity holds in a Namespace. For a ServiceAccount, use <code>--as=system:serviceaccount:prod:checkout</code>.',
        'The cost: <code>--as</code> is impersonation, so only admins can check other identities; anyone may check themselves without it. Without the <code>impersonate</code> verb the lab answered “cannot impersonate resource "users"”.',
      ],
      callout: {
        kind: 'tip',
        text: 'Put a few <code>can-i</code> checks in CI next to the RBAC manifests: expected yes and expected no, such as <code>get secrets -n prod</code>.',
      },
      changes: [
        '+ can-i checks: prod Pods, prod Secrets, Nodes',
        '~ Requests: 2 allowed, 1 denied',
      ],
      metrics: { verdict: { v: '2 yes · 1 no', tone: 'good' }, nsScope: 2, secretRisk: { v: 'staging', tone: 'warn' }, bindings: 3 },
      scene: canIScene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'What RBAC gives you',
      body: [
        `<ul class="takeaways">
          <li>Authentication says who you are; RBAC then allows only what some binding grants. A new identity gets <code>403</code>.</li>
          <li>A <b>Role</b> lists verbs on resources; a <b>RoleBinding</b> grants it to users, groups or ServiceAccounts in one Namespace.</li>
          <li>Bind a reusable <b>ClusterRole</b> per Namespace with a RoleBinding. Keep ClusterRoleBindings for narrow roles over cluster-scoped resources.</li>
          <li>RBAC is additive: there is no deny. <code>list</code> or <code>watch</code> on Secrets reveals their values; <code>edit</code> reads Secrets and can act as any ServiceAccount.</li>
          <li>You cannot create or bind a role with rights you lack, unless you hold <code>escalate</code>, <code>bind</code> or <code>impersonate</code>.</li>
          <li>Extend <code>view</code>/<code>edit</code>/<code>admin</code> through aggregation labels, and verify access with <code>kubectl auth can-i</code>.</li>
        </ul>`,
      ],
      callout: {
        kind: 'next',
        text: 'Next up: <b>SecurityContexts &amp; Pod Security Admission</b>. RBAC limits what alice may ask the API for; next, what a Pod may do on its node.',
      },
      metrics: { verdict: { v: '2 yes · 1 no', tone: 'good' }, nsScope: 2, secretRisk: { v: 'staging', tone: 'warn' }, bindings: 3 },
      scene: canIScene,
    },
  ],
};
