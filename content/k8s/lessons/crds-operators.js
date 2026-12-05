import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// The cast. Top row: kubectl → kube-apiserver → etcd. Second row: the on-call engineer (steps 1–4),
// the PostgresCluster CRD under the API server, the operator, and the stored orders-db object under etcd.
// Below: namespace prod with the three Orders DB Pods, the StatefulSet, Checkout, the primary Service and
// the backup CronJob. Bottom: one panel per step.
// The CRD, its schema, its CEL rule and every error message were created and captured on k3s v1.35.11
// (notes/k8s/crds-operators.md). Group shop.harbor.io is Harbor Shop's own, as in the rbac lesson.
const P = { db0: 100, db1: 280, db2: 460 };
const ROW1 = 258;
const ROW2 = 335;

const kubectl = (o = {}) => box(80, 50, 'kubectl', { icon: 'code', tone: 'slate', sub: 'platform team', w: 136, h: 48, ...o });
const api = (o = {}) => box(290, 50, 'kube-apiserver', { icon: 'controller', tone: 'blue', w: 170, h: 48, ...o });
const etcd = (o = {}) => box(495, 50, 'etcd', { icon: 'db', tone: 'violet', sub: 'stores objects', w: 140, h: 48, ...o });
const onCall = (o = {}) => box(80, 145, 'on-call', { icon: 'user', tone: 'slate', sub: 'runbook', w: 120, h: 48, ...o });
const crd = (o = {}) => box(290, 145, 'CRD', { icon: 'layers', tone: 'blue', sub: 'postgresclusters', w: 164, h: 48, ...o });
const operator = (o = {}) => box(690, 145, 'Operator', { icon: 'controller', tone: 'blue', sub: 'Postgres', w: 140, h: 48, ...o });
const cr = (o = {}) => box(495, 145, 'PostgresCluster', { icon: 'file', tone: 'violet', sub: 'orders-db', w: 176, h: 48, ...o });

const prod = (o = {}) => zone(400, 288, 760, 168, 'namespace prod', { tone: 'slate', ...o });
const pod = (id, sub, o = {}) => box(P[id], ROW1, `orders-db-${id.slice(2)}`, { icon: 'db', tone: 'violet', sub, w: 150, h: 48, ...o });
// o.v: Postgres version on every Pod; o.r0…r2: roles; o.db0…db2: box overrides.
const pods = (o = {}) => ({
  db0: pod('db0', `${o.r0 ?? 'primary'} · ${o.v ?? '17.6'}`, o.db0),
  db1: pod('db1', `${o.r1 ?? 'replica'} · ${o.v ?? '17.6'}`, o.db1),
  db2: pod('db2', `${o.r2 ?? 'replica'} · ${o.v ?? '17.6'}`, o.db2),
});
const sts = (o = {}) => box(690, ROW1, 'StatefulSet', { icon: 'controller', tone: 'blue', sub: 'orders-db · owned', w: 170, h: 48, ...o });
const checkout = (o = {}) => box(95, ROW2, 'Checkout', { icon: 'service', tone: 'blue', sub: 'prod', w: 130, h: 44, ...o });
const svc = (o = {}) => box(280, ROW2, 'Service', { icon: 'split', tone: 'blue', sub: 'orders-db · primary', w: 172, h: 44, ...o });
const cron = (o = {}) => box(690, ROW2, 'CronJob', { icon: 'clock', tone: 'violet', sub: 'logical backup', w: 170, h: 44, ...o });
const bottom = (title, lines, o = {}) => panel(400, 440, title, lines, { w: 560, ...o });
const half = (x, title, lines, o = {}) => panel(x, 440, title, lines, { w: 370, ...o });

const apply = (label, o = {}) => link('kubectl', 'api', { label, tone: 'slate', ...o });
const store = (o = {}) => link('api', 'etcd', { tone: 'violet', ...o });
const serves = (o = {}) => link('api', 'crd', { fromSide: 'b', toSide: 't', tone: 'blue', heads: 'none', ...o });
const stored = (o = {}) => link('cr', 'etcd', { fromSide: 't', toSide: 'b', tone: 'violet', style: 'dashed', ...o });
const watches = (o = {}) => link('op', 'cr', { tone: 'teal', ...o });
const owns = (o = {}) => link('op', 'sts', { fromSide: 'b', toSide: 't', tone: 'blue', ...o });
const toSvc = (o = {}) => link('checkout', 'svc', { tone: 'blue', ...o });
const svcTo = (target, o = {}) => link('svc', target, { fromSide: 't', toSide: 'b', tone: 'blue', ...o });
const repl = (from, to, o = {}) => link(from, to, { tone: 'violet', ...o });

// From step 5: the operator owns orders-db.
const operated = ({ nodes = {}, links = {}, flows = [], pod: po = {}, crO = {}, opO = {}, crdO = {} } = {}) => scene(
  {
    kubectl: kubectl(),
    api: api(),
    etcd: etcd(),
    crd: crd({ tags: [tag('Established', 'green')], ...crdO }),
    op: operator(opO),
    cr: cr(crO),
    prod: prod(),
    ...pods(po),
    sts: sts(),
    checkout: checkout(),
    svc: svc(),
    cron: cron(),
    ...nodes,
  },
  {
    store: store(),
    serves: serves(),
    stored: stored(),
    watch: watches(),
    owns: owns(),
    w: toSvc(),
    s: svcTo('db0'),
    ...links,
  },
  flows,
);

const sql = { path: ['w', 's'], kind: 'query', bounce: true, back: 'ack', rate: 1.1 };

// From step 9 on: everything on 17.7, orders-db-2 is the primary.
const upgraded = { v: '17.7', r0: 'replica', r1: 'replica', r2: 'primary' };
const toDb2 = () => svcTo('db2');

const finalScene = operated({
  pod: upgraded,
  crdO: { sub: 'v1 · v2 not served' },
  crO: { sub: 'orders-db · v1', tags: [tag('Ready 3/3', 'green')] },
  links: { s: toDb2() },
  flows: [sql, { path: ['watch'], kind: 'watch', rate: 0.6 }],
  nodes: {
    recapPanel: bottom('PostgresCluster orders-db', [
      '  spec:   instances: 3, version: 17.7',
      '  status: readyInstances: 3',
      '+ written by people / GitOps → spec',
      '+ written by the operator  → status',
    ]),
  },
});

export default {
  id: 'crds-operators',
  title: 'Custom Resources & the Operator Pattern',
  summary: 'How a CRD adds a new kind to the Kubernetes API, and how an operator turns it into a running database.',
  minutes: 12,
  level: 'advanced',
  metrics: [
    { key: 'crds', label: 'CRD types' },
    { key: 'failoverSec', label: 'DB failover' },
    { key: 'manual', label: 'Manual steps', better: 'lower' },
    { key: 'synced', label: 'Spec vs status' },
  ],
  legend: [
    ['meta', 'API request'],
    ['watch', 'watch / reconcile'],
    ['fail', 'rejected request'],
    ['query', 'SQL query'],
    ['ack', 'result'],
    ['repl', 'WAL replication'],
  ],
  goals: [
    { text: 'What a CustomResourceDefinition adds to the API, and what it does not do', step: 2 },
    { text: 'How a structural schema and CEL rules reject bad objects at the API server', step: 4 },
    { text: 'What an operator is: a controller with application knowledge', step: 5 },
    { text: 'Why spec and status are written through separate endpoints', step: 6 },
    { text: 'How an operator handles failover and minor upgrades', step: 8 },
    { text: 'What CRDs cost: cluster scope, versions and conversion', step: 10 },
  ],
  // Group-qualified resource names (postgresclusters.shop.harbor.io) and the CEL rule are long on purpose: they are what readers type.
  checks: { ignore: ['long-text@step 2', 'long-text@step 4', 'long-text@step 10'] },
  quiz: [
    {
      q: 'Harbor Shop installs the <code>PostgresCluster</code> CRD but not the operator, then applies <code>orders-db</code>. What runs in <code>prod</code>?',
      options: [
        'A StatefulSet with three Postgres Pods',
        'Nothing new: the object is only stored',
        'One Postgres Pod, until an operator scales it',
      ],
      answer: 1,
      why: 'A CRD adds an API endpoint, a schema and storage in etcd. Nothing acts on the object until a controller watches it. In the lab, <code>kubectl get all -n prod</code> stayed empty.',
    },
    {
      q: '<code>orders-db</code> runs <code>17.7</code>. Someone applies a manifest with <code>version: "16.10"</code>. The CRD has the rule <code>int(self.split(\'.\')[0]) &gt;= int(oldSelf.split(\'.\')[0])</code>. What happens?',
      options: [
        'The operator receives it and refuses to downgrade',
        'The API server stores it with a warning',
        'The API server rejects it with 422; nothing is stored',
      ],
      answer: 2,
      why: 'CEL validation rules run in the API server, before anything is written. A rule that uses <code>oldSelf</code> is a transition rule: it compares the update with the stored object, and it never runs on create.',
    },
    {
      q: 'A script runs <code>kubectl patch pgc orders-db</code> to set <code>status.readyInstances: 3</code>. The CRD enables the status subresource. What changes?',
      options: [
        'Nothing: writes to the main resource ignore status',
        'status.readyInstances becomes 3 until the next reconcile',
        'The request fails with 403 Forbidden',
      ],
      answer: 0,
      why: 'With <code>subresources: status</code>, the main endpoint drops changes to <code>.status</code>: in the lab kubectl answered “patched (no change)”. Status is written only through <code>/status</code>, which RBAC grants separately.',
    },
    {
      q: 'The team adds <code>v2</code>, which renames <code>spec.instances</code> to <code>spec.replicas</code>, and keeps conversion <code>strategy: None</code>. What does a client reading through v2 see?',
      options: [
        'replicas: 3, copied from instances by the API server',
        'An error until every object is migrated to v2',
        'No replicas field, and instances pruned away',
      ],
      answer: 2,
      why: '<code>None</code> only rewrites <code>apiVersion</code>. Fields unknown to v2’s schema are pruned, so the value vanishes, and writing the object back through v2 erases it. Renames need a conversion webhook.',
    },
  ],
  steps: [
    {
      short: 'Runbook',
      chapter: 'setup',
      title: 'Orders DB runs, and a human runs it',
      body: [
        'Harbor Shop’s <code>Orders DB</code> is a StatefulSet: <code>orders-db-0</code> is the Postgres primary, <code>-1</code> and <code>-2</code> stream its WAL. Kubernetes keeps the names, disks and order stable.',
        'As the StatefulSets lesson warned, everything Postgres-specific is still a runbook for whoever is on call. Promote a replica when the primary dies, repoint <code>Checkout</code>, run the nightly dump, roll a minor upgrade one Pod at a time. Four procedures, each done by hand, each easy to get wrong at 3 a.m.',
      ],
      callout: { kind: 'insight', text: 'Kubernetes knows these are three Pods. It does not know which one is the primary, or what “promote” means.' },
      metrics: { crds: 0, failoverSec: { v: 'on-call', tone: 'bad' }, manual: { v: 4, tone: 'bad' }, synced: null },
      scene: scene(
        {
          kubectl: kubectl(),
          api: api(),
          etcd: etcd(),
          onCall: onCall(),
          prod: prod(),
          ...pods(),
          sts: sts({ sub: 'orders-db · by hand' }),
          checkout: checkout(),
          runbook: bottom('Runbook: Orders DB (by hand)', [
            '! 1. primary dead → pg_ctl promote',
            '! 2. repoint Checkout to new primary',
            '! 3. nightly pg_dump to object store',
            '! 4. minor upgrade, one Pod at a time',
          ]),
        },
        {
          store: store(),
          w: link('checkout', 'db0', { fromSide: 't', toSide: 'b', tone: 'blue' }),
          hand: link('onCall', 'db1', { fromSide: 'b', toSide: 't', tone: 'slate', style: 'dashed', label: 'promote by hand', mid: 0.45 }),
          r1: repl('db0', 'db1', { label: 'WAL' }),
        },
        [
          { path: ['w'], kind: 'query', bounce: true, back: 'ack', rate: 1.1 },
          { path: ['r1'], kind: 'repl', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'CRD',
      chapter: 'solution',
      title: 'A CRD teaches the API server a new kind',
      body: [
        'The platform team wants to write “a Postgres cluster, 3 instances, version 17.6” and have it mean something. Step one is the noun. They apply a <span class="term">CustomResourceDefinition</span> (CRD, <code>apiextensions.k8s.io/v1</code>): an object that adds a new resource type to the Kubernetes API, with no code and no restart.',
        'Theirs defines kind <code>PostgresCluster</code> in group <code>shop.harbor.io</code>, version <code>v1</code>, short name <code>pgc</code>. Seconds later the CRD is <code>Established</code> and <code>/apis/shop.harbor.io/v1</code> answers like any built-in API: <code>kubectl get pgc</code>, RBAC, watches.',
      ],
      callout: { kind: 'tip', text: 'An object of the new kind is a <span class="term">custom resource</span>. The CRD itself is always cluster-scoped; the kinds it defines can be <code>Namespaced</code>, like this one, or <code>Cluster</code>.' },
      changes: [
        '+ CRD postgresclusters.shop.harbor.io, Established',
        '~ kubectl applies crd.yaml',
        '~ CRD types 0 → 1',
        '+ CRD panel',
        '− Runbook panel',
      ],
      metrics: { crds: 1, failoverSec: { v: 'on-call', tone: 'bad' }, manual: { v: 4, tone: 'bad' }, synced: null },
      scene: scene(
        {
          kubectl: kubectl({ sub: 'crd.yaml' }),
          api: api(),
          etcd: etcd(),
          onCall: onCall(),
          crd: crd({ tags: [tag('Established', 'green')] }),
          prod: prod(),
          ...pods(),
          sts: sts({ sub: 'orders-db · by hand' }),
          checkout: checkout(),
          crdPanel: bottom('CRD postgresclusters.shop.harbor.io', [
            '  group: shop.harbor.io   scope: Namespaced',
            '  names: kind: PostgresCluster, short: pgc',
            '  versions: v1 (served, storage)',
            '  schema: openAPIV3Schema …',
          ]),
        },
        {
          apply: apply('apply'),
          store: store(),
          serves: serves({ label: 'new API' }),
          w: link('checkout', 'db0', { fromSide: 't', toSide: 'b', tone: 'blue' }),
          r1: repl('db0', 'db1', { label: 'WAL' }),
        },
        [
          { path: ['apply'], kind: 'meta', rate: 0.8 },
          { path: ['w'], kind: 'query', bounce: true, back: 'ack', rate: 1.1 },
        ],
      ),
    },
    {
      short: 'Just data',
      chapter: 'problem',
      title: 'A custom resource with no controller does nothing',
      body: [
        'They apply <code>orders-db</code>: a <code>PostgresCluster</code> in <code>prod</code> with <code>instances: 3</code> and <code>version: "17.6"</code>. The API server validates it, fills the schema’s default <code>storage: 20Gi</code>, and writes it to etcd.',
        'Then nothing happens. No Pod, no Service, no backup. In the lab, <code>kubectl get all -n prod</code> stayed empty and the <code>READY</code> column stayed blank, because nothing in the cluster watches this kind yet.',
      ],
      callout: { kind: 'warn', text: 'A CRD gives you an endpoint, a schema and storage. It does not give you behaviour: that needs a controller.' },
      changes: [
        '+ PostgresCluster orders-db stored in etcd',
        '~ kubectl applies orders-db.yaml',
        '~ Spec vs status — → no status',
        '+ kubectl get pgc panel',
        '− CRD postgresclusters panel',
      ],
      metrics: { crds: 1, failoverSec: { v: 'on-call', tone: 'bad' }, manual: { v: 4, tone: 'bad' }, synced: { v: 'no status', tone: 'bad' } },
      scene: scene(
        {
          kubectl: kubectl({ sub: 'orders-db.yaml' }),
          api: api(),
          etcd: etcd(),
          onCall: onCall(),
          crd: crd({ tags: [tag('Established', 'green')] }),
          cr: cr({ tags: [tag('no one watching', 'amber')] }),
          prod: prod(),
          ...pods(),
          sts: sts({ sub: 'orders-db · by hand' }),
          checkout: checkout(),
          getPanel: bottom('$ kubectl get pgc -n prod', [
            '  NAME       INSTANCES  VERSION  READY',
            '  orders-db  3          17.6',
            '# READY is blank: no one writes status',
            '! kubectl get all -n prod → no new objects',
          ]),
        },
        {
          apply: apply('apply'),
          store: store(),
          serves: serves(),
          stored: stored(),
          w: link('checkout', 'db0', { fromSide: 't', toSide: 'b', tone: 'blue' }),
          r1: repl('db0', 'db1', { label: 'WAL' }),
        },
        [
          { path: ['apply', 'store'], kind: 'meta', rate: 0.7 },
          { path: ['w'], kind: 'query', bounce: true, back: 'ack', rate: 1.1 },
        ],
      ),
    },
    {
      short: 'Validation',
      chapter: 'technique',
      title: 'The schema and CEL rules reject bad objects',
      body: [
        'What the API server does do is check. A CRD in <code>v1</code> must carry a <span class="term">structural schema</span>: an OpenAPI v3 schema that gives every field a type. Fields it does not list are pruned before storage, so typos never reach etcd.',
        'Theirs says <code>instances</code> is 1 to 5 and <code>version</code> matches <code>^1[6-8]\\.[0-9]+$</code>. A <span class="term">validation rule</span> in <code>x-kubernetes-validations</code> adds a CEL check (GA in 1.29). Because it reads <code>oldSelf</code>, it is a <span class="term">transition rule</span>: it compares each update with the stored object, so the major version can never go down.',
      ],
      callout: { kind: 'tip', text: 'Transition rules never run on create: in the lab a new cluster at <code>16.4</code> was accepted. Only moving an existing one from 17 to 16 is refused.' },
      changes: [
        '~ kubectl patches orders-db to version 16.10',
        '~ kube-apiserver rejects it: 422 Unprocessable Entity',
        '+ CEL rule and rejection panels',
        '− kubectl get pgc panel',
      ],
      metrics: { crds: 1, failoverSec: { v: 'on-call', tone: 'bad' }, manual: { v: 4, tone: 'bad' }, synced: { v: 'no status', tone: 'bad' } },
      scene: scene(
        {
          kubectl: kubectl({ sub: 'version: 16.10' }),
          api: api({ sub: '422 Unprocessable' }),
          etcd: etcd(),
          onCall: onCall(),
          crd: crd({ tags: [tag('schema + CEL', 'blue')] }),
          cr: cr({ sub: 'orders-db · 17.6', tags: [tag('unchanged', 'green')] }),
          prod: prod(),
          ...pods(),
          sts: sts({ sub: 'orders-db · by hand' }),
          checkout: checkout(),
          rule: half(210, 'spec.version (CRD schema)', [
            '  pattern: ^1[6-8]\\.[0-9]+$',
            '  x-kubernetes-validations:',
            '> - rule: int(self.split(\'.\')[0])',
            '>     >= int(oldSelf.split(\'.\')[0])',
          ], { w: 370 }),
          err: half(600, 'Lab: kubectl patch … 16.10', [
            '! The PostgresCluster "orders-db"',
            '!   is invalid: spec.version:',
            '!   Invalid value: "16.10":',
            '!   major version cannot go down',
          ], { w: 360 }),
        },
        {
          apply: apply('patch', { style: 'fail' }),
          store: store({ style: 'off' }),
          serves: serves(),
          stored: stored(),
          w: link('checkout', 'db0', { fromSide: 't', toSide: 'b', tone: 'blue' }),
        },
        [
          { path: ['apply'], kind: 'fail', rate: 0.8 },
          { path: ['w'], kind: 'query', bounce: true, back: 'ack', rate: 1.1 },
        ],
      ),
    },
    {
      short: 'Operator',
      chapter: 'solution',
      title: 'An operator turns the object into a database',
      body: [
        'Harbor Shop deploys a Postgres Operator: a controller that watches <code>PostgresCluster</code> objects and encodes what the runbook knew. Moving the old data across is a migration of its own, not shown.',
        'For each object it runs a reconcile loop, as built-in controllers do: read <code>spec</code>, compare, act. It creates the StatefulSet, the primary Service and a backup CronJob, each with an ownerReference to <code>orders-db</code>. Frameworks such as kubebuilder (on controller-runtime) give you a <code>Reconcile(ctx, req)</code> function to fill in.',
        'Mature operators ship their own CRD. Zalando’s <code>postgres-operator</code> defines kind <code>postgresql</code> in group <code>acid.zalan.do</code>; Harbor Shop’s stand-in plays its part here.',
      ],
      callout: { kind: 'insight', text: 'Operator = custom resource + custom controller. The resource is the user interface; the controller is the expertise.' },
      changes: [
        '+ Postgres Operator watching PostgresCluster',
        '~ StatefulSet now created and owned by the operator',
        '+ Service orders-db and backup CronJob, owned by orders-db',
        '− on-call runbook',
        '~ Checkout connects through the primary Service',
        '~ Manual steps 4 → 0; DB failover on-call → auto',
        '~ Spec vs status no status → in sync',
        '+ Reconcile panel',
        '− spec.version schema and kubectl patch panels',
      ],
      metrics: { crds: 1, failoverSec: 'auto', manual: 0, synced: { v: 'in sync', tone: 'good' } },
      scene: operated({
        crO: { tags: [tag('Ready 3/3', 'green')] },
        nodes: {
          recPanel: bottom('Reconcile(prod/orders-db)', [
            '  read spec: instances 3, version 17.6',
            '+ StatefulSet orders-db   (owned)',
            '+ Service orders-db, CronJob (owned)',
            '# write status, wait for the next event',
          ]),
        },
        flows: [
          { path: ['watch'], kind: 'watch', rate: 0.8 },
          { path: ['owns'], kind: 'watch', rate: 0.7 },
          sql,
        ],
      }),
    },
    {
      short: '/status',
      chapter: 'technique',
      title: 'Spec is what you want; status is what is true',
      body: [
        'The CRD enables the <span class="term">status subresource</span>, a separate <code>/status</code> endpoint. Writes to the main resource ignore <code>.status</code>; writes to <code>/status</code> ignore everything else. People and GitOps own <code>spec</code>, the operator owns <code>status</code>, and neither can overwrite the other’s half.',
        'RBAC treats <code>postgresclusters/status</code> as its own resource: in the lab, a role allowed to patch <code>postgresclusters</code> was refused <code>/status</code>.',
        'As in the Controllers lesson, the operator copies the <code>metadata.generation</code> it acted on into <code>status.observedGeneration</code>, so anyone can see whether status is current.',
      ],
      callout: { kind: 'tip', text: 'In kubebuilder this is one marker, <code>+kubebuilder:subresource:status</code>. Status updates from the operator then go through <code>/status</code>.' },
      changes: [
        '~ Operator writes /status: readyInstances 3, observedGeneration 1',
        '~ kubectl’s status patch is ignored (patched, no change)',
        '~ Spec vs status in sync → gen 1 = obs 1',
        '+ Lab: who may write what panel',
        '− Reconcile panel',
      ],
      metrics: { crds: 1, failoverSec: 'auto', manual: 0, synced: { v: 'gen 1 = obs 1', tone: 'good' } },
      scene: operated({
        crO: { sub: 'gen 1 · obs 1', tags: [tag('Ready 3/3', 'green')] },
        opO: { sub: 'writes /status' },
        nodes: {
          kubectl: kubectl({ sub: 'patch status?' }),
          statusPanel: bottom('Lab: who may write what', [
            '! kubectl patch pgc … {"status":…}',
            '#   → patched (no change)',
            '+ … --subresource=status → patched',
            '# generation: +1 per spec edit only',
          ]),
        },
        links: {
          apply: apply('patch'),
          watch: watches(),
        },
        flows: [
          { path: ['apply'], kind: 'meta', rate: 0.6 },
          { path: ['watch'], kind: 'watch', rate: 0.8 },
          sql,
        ],
      }),
    },
    {
      short: 'Failover',
      chapter: 'solution',
      title: 'The primary dies and nobody is paged',
      body: [
        '<code>orders-db-0</code>’s node fails. A replica, <code>orders-db-1</code>, is promoted, and the primary Service now leads to it. <code>Checkout</code> reconnects; no runbook step runs.',
        'How it happens depends on the operator. Zalando’s runs Patroni in every Pod; the primary holds a leader lock with a <code>ttl</code> of 30 seconds by default. When the lock expires, a replica takes over. In CloudNativePG, the operator’s own controller drives the failover.',
        'So expect tens of seconds of failed writes rather than the minutes a page takes. The operator updates <code>status</code> to name the new primary.',
      ],
      callout: { kind: 'warn', text: 'The ~30 s is an order of magnitude, not a measurement: the 30 s ttl, Patroni’s 10 s loop, then promotion. Clients still need to retry.' },
      changes: [
        '~ orders-db-0 down',
        '~ orders-db-1 promoted to primary',
        '~ Service now routes to orders-db-1; WAL flows 1 → 2',
        '~ PostgresCluster status: primaryPod orders-db-1',
        '~ DB failover auto → ~30 s',
        '+ Failover panel',
        '− Lab: who may write what panel',
      ],
      metrics: { crds: 1, failoverSec: { v: '~30 s', tone: 'good' }, manual: 0, synced: { v: 'gen 1 = obs 1', tone: 'good' } },
      scene: operated({
        pod: {
          r0: 'node lost', r1: 'promoted',
          db0: { state: 'down' },
          db1: { tone: 'green' },
        },
        crO: { sub: 'primary: orders-db-1', tags: [tag('Ready 2/3', 'amber')] },
        nodes: {
          foPanel: bottom('Failover, as Zalando’s operator does it', [
            '  Patroni ttl: 30   # leader lock, default',
            '! orders-db-0 stops renewing the lock',
            '+ orders-db-1 takes it and promotes',
            '+ primary Service → orders-db-1',
          ]),
        },
        links: {
          s: svcTo('db1'),
          r2: repl('db1', 'db2', { label: 'WAL' }),
        },
        flows: [sql, { path: ['r2'], kind: 'repl', rate: 0.8 }, { path: ['watch'], kind: 'watch', rate: 0.6 }],
      }),
    },
    {
      short: 'Upgrade',
      chapter: 'technique',
      title: 'A minor upgrade: replicas first, primary last',
      body: [
        '<code>orders-db-0</code> is back as a replica. Postgres <code>17.7</code> is out, so someone changes one field: <code>spec.version: "17.7"</code>. The transition rule allows it, since the major is still 17.',
        'The operator rolls the replicas first, <code>orders-db-2</code> then <code>orders-db-0</code>, each restarted on the new image and caught up. Then it does a <span class="term">switchover</span>, a planned hand-over of the primary role, to an upgraded replica, and restarts the old primary last. Zalando’s docs say the switch usually takes under 5 seconds; clients must reconnect.',
      ],
      callout: { kind: 'insight', text: 'This is the runbook’s step 4 as code. The order matters, and the operator knows it; a plain StatefulSet rolls by ordinal and knows nothing of roles.' },
      changes: [
        '~ spec.version 17.6 → 17.7 (generation 2)',
        '~ orders-db-0 back as a replica',
        '~ orders-db-2 and orders-db-0 restarted on 17.7',
        '~ Switchover: orders-db-2 becomes primary',
        '~ orders-db-1 upgraded last',
        '~ Spec vs status gen 1 = obs 1 → gen 2 = obs 2',
        '+ Rolling minor upgrade panel',
        '− Failover panel',
      ],
      metrics: { crds: 1, failoverSec: { v: '~30 s', tone: 'good' }, manual: 0, synced: { v: 'gen 2 = obs 2', tone: 'good' } },
      scene: operated({
        pod: {
          v: '17.7', r0: 'replica', r1: 'replica', r2: 'primary',
        },
        crO: { sub: 'version: 17.7', tags: [tag('Ready 3/3', 'green')] },
        nodes: {
          kubectl: kubectl({ sub: 'version: 17.7' }),
          upPanel: bottom('Rolling minor upgrade, 17.6 → 17.7', [
            '+ 1. orders-db-2 (replica) on 17.7',
            '+ 2. orders-db-0 (replica) on 17.7',
            '> 3. switchover: orders-db-2 primary',
            '+ 4. orders-db-1 (old primary) on 17.7',
          ]),
        },
        links: {
          apply: apply('patch'),
          s: toDb2(),
          r3: repl('db2', 'db1', { fromSide: 't', toSide: 't', label: 'WAL' }),
        },
        flows: [
          { path: ['apply'], kind: 'meta', rate: 0.6 },
          sql,
          { path: ['r3'], kind: 'repl', rate: 0.8 },
        ],
      }),
    },
    {
      short: 'Scope',
      chapter: 'tradeoff',
      title: 'One CRD per cluster, shared by every team',
      body: [
        'The CRD is a cluster-scoped object: one definition, one schema and one set of versions for every namespace. If the analytics team installs a newer operator release whose CRD changes the schema, <code>prod</code> gets it too. Two teams cannot each keep their own copy of the same CRD.',
        'Deleting a CRD deletes every object of its kind, in every namespace. In the lab, <code>kubectl delete crd</code> returned at once and both <code>PostgresCluster</code> objects were gone; recreating the CRD brought back an empty list.',
        'The operator usually holds cluster-wide permissions too, so one bug touches every database it manages.',
      ],
      callout: { kind: 'warn', text: 'Treat CRDs as cluster infrastructure: install and upgrade them deliberately, not as a side effect of one app’s chart.' },
      changes: [
        '~ CRD tagged cluster-scoped',
        '~ PostgresCluster tagged: deleted with the CRD',
        '~ Operator tagged: cluster-wide RBAC',
        '+ Lab: kubectl delete crd panel',
        '− Rolling minor upgrade panel',
      ],
      metrics: { crds: 1, failoverSec: { v: '~30 s', tone: 'good' }, manual: 0, synced: { v: 'gen 2 = obs 2', tone: 'good' } },
      scene: operated({
        pod: upgraded,
        crdO: { sub: 'cluster-scoped', tags: [tag('one per cluster', 'amber')] },
        crO: { tags: [tag('goes with the CRD', 'amber')] },
        opO: { tags: [tag('cluster-wide RBAC', 'amber')] },
        nodes: {
          blastPanel: bottom('Lab: kubectl delete crd postgresclusters…', [
            '! returned in 0.2 s, no confirmation',
            '! every PostgresCluster in every ns: gone',
            '# recreate the CRD → the list is empty',
            '# (owned objects follow via ownerRefs)',
          ]),
        },
        links: { s: toDb2() },
        flows: [sql, { path: ['watch'], kind: 'watch', rate: 0.6 }],
      }),
    },
    {
      short: 'Versions',
      chapter: 'tradeoff',
      title: 'Changing the API later needs conversion',
      body: [
        'The team wants to rename <code>instances</code> to <code>replicas</code>, so they add version <code>v2</code> and make it the <span class="term">storage version</span>, the one objects are written to etcd in. Both are served; <code>status.storedVersions</code> now lists <code>v1</code> and <code>v2</code>.',
        'With the default conversion <code>strategy: None</code>, the API server only rewrites <code>apiVersion</code>. In the lab, reading <code>orders-db</code> through v2 showed no <code>replicas</code>, and writing it back through v2 erased <code>instances</code> for good. <code>generation</code> did not even move.',
        'A schema change needs a <span class="term">conversion webhook</span>: an HTTPS service the API server calls to translate objects between versions.',
      ],
      callout: { kind: 'warn', text: 'Objects stay in the version they were written in. In the lab the API server refused to drop <code>v2</code> from the CRD: it must stay listed until a storage migration rewrites every object and removes it from <code>storedVersions</code>.' },
      changes: [
        '~ CRD serves v1 and v2 (storage: v2, conversion: None)',
        '~ orders-db written through v2: spec.instances lost',
        '~ Operator cannot read the instance count',
        '~ Spec vs status gen 2 = obs 2 → spec lost',
        '+ Lab: v2 renames panel',
        '− Lab: kubectl delete crd panel',
      ],
      metrics: { crds: 1, failoverSec: { v: '~30 s', tone: 'good' }, manual: 0, synced: { v: 'spec lost', tone: 'bad' } },
      scene: operated({
        pod: upgraded,
        crdO: { sub: 'v1 + v2 · None', tags: [tag('no webhook', 'amber')] },
        crO: { sub: 'orders-db · v2', tone: 'red', tags: [tag('instances lost', 'red')] },
        opO: { tags: [tag('spec.instances?', 'red')] },
        nodes: {
          kubectl: kubectl({ sub: 'replace via v2' }),
          verPanel: bottom('Lab: v2 renames instances → replicas', [
            '  conversion: { strategy: None }',
            '  storedVersions: [v1, v2]',
            '! get via v2:  {storage, version}',
            '! replace via v2 → v1 also lost instances',
          ]),
        },
        links: {
          apply: apply('replace'),
          s: toDb2(),
          watch: watches({ style: 'fail' }),
        },
        flows: [
          { path: ['apply'], kind: 'meta', rate: 0.6 },
          { path: ['watch'], kind: 'fail', rate: 0.6 },
          sql,
        ],
      }),
    },
    {
      short: 'Overkill?',
      chapter: 'tradeoff',
      title: 'When an operator is not worth it',
      body: [
        'The team makes <code>v1</code> the storage version again, stops serving <code>v2</code> (it must stay listed), and re-applies <code>orders-db</code> from Git. The rename waits for a conversion webhook. Next they are asked for an operator for <code>Checkout</code>, and the answer is no.',
        '<code>Checkout</code> is stateless: a Deployment, a Service and a Helm chart already say all there is to say. An operator is software you build, run, secure and upgrade, with a CRD that lives as long as the cluster.',
        'It earns its place when an app has operational knowledge to encode: roles, failover, backups, ordered upgrades. Even then, use a mature one, or a managed database, before writing your own.',
      ],
      callout: { kind: 'insight', text: 'Write an operator when the runbook is long, risky and repeated. Do not write one to avoid writing YAML.' },
      changes: [
        '~ CRD: v1 is the storage version again, v2 no longer served',
        '~ orders-db re-applied: spec.instances back',
        '~ Spec vs status spec lost → gen 3 = obs 3',
        '+ Operator or not? panel',
        '− Lab: v2 renames panel',
      ],
      metrics: { crds: 1, failoverSec: { v: '~30 s', tone: 'good' }, manual: 0, synced: { v: 'gen 3 = obs 3', tone: 'good' } },
      scene: operated({
        pod: upgraded,
        crdO: { sub: 'v1 · v2 not served' },
        crO: { sub: 'orders-db · v1', tags: [tag('Ready 3/3', 'green')] },
        nodes: {
          checkout: checkout({ sub: 'no operator' }),
          whenPanel: bottom('Operator or not?', [
            '+ roles, failover, backups: Orders DB',
            '+ ordered upgrades, data to protect',
            '! stateless Deployment: Checkout',
            '! “we want fewer YAML files”',
          ]),
        },
        links: { s: toDb2() },
        flows: [sql, { path: ['watch'], kind: 'watch', rate: 0.6 }],
      }),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'What custom resources and operators give you',
      body: [
        `<ul class="takeaways">
          <li>A <b>CRD</b> (<code>apiextensions.k8s.io/v1</code>) adds a kind to the API: endpoint, schema, RBAC, watches and storage in etcd. On its own it runs nothing.</li>
          <li>The <b>structural schema</b> types and prunes fields; <b>CEL rules</b> in <code>x-kubernetes-validations</code> reject bad values, and <code>oldSelf</code> rules guard transitions. Rejections are a 422 from the API server.</li>
          <li>An <b>operator</b> is a controller for a custom resource that encodes operational knowledge: create, fail over, back up, upgrade in the right order.</li>
          <li>The <b>status subresource</b> splits writes: <code>spec</code> for people and GitOps, <code>status</code> for the operator; <code>observedGeneration</code> says whether status is current.</li>
          <li>CRDs are <b>cluster-wide</b>: one schema for all teams, deleting one deletes every object, and schema changes across versions need a <b>conversion webhook</b>.</li>
        </ul>`,
      ],
      changes: ['+ PostgresCluster orders-db panel', '− Operator or not? panel', '~ Checkout back to its usual label'],
      callout: { kind: 'next', text: 'Next up: <b>Helm, Kustomize &amp; GitOps Controllers</b>. CRDs, operators and apps all arrive as manifests; next, how to package them and keep the cluster in step with Git.' },
      metrics: { crds: 1, failoverSec: { v: '~30 s', tone: 'good' }, manual: 0, synced: { v: 'gen 3 = obs 3', tone: 'good' } },
      scene: finalScene,
    },
  ],
};
