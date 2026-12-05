import { box, log, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// The cast: Shoppers on the left; the runtime in the middle (an EKS cluster, later one Compose VM,
// a Cloud Run region, then a shared cluster), holding Storefront → Checkout and, while it runs in
// the cluster, Orders DB; the add-ons as a row of cells under the control plane. The team sits top
// right, a managed Orders DB bottom right, the step's card bottom left.
const shoppers = (o = {}) => box(75, 262, 'Shoppers', { icon: 'users', tone: 'slate', sub: 'harbor.shop', ...o });
const runtime = (label, o = {}) => zone(400, 216, 430, 312, label, { tone: 'blue', ...o });
const cp = (o = {}) => box(400, 115, 'Control Plane', { icon: 'controller', tone: 'blue', sub: 'kube-apiserver · etcd', ...o });
const addons = (n, o = {}) => log(400, 190, 'add-ons', { from: 0, to: n, slots: 9, labelAt: 'top', offsets: false, tone: 'blue', ...o });
const storefront = (o = {}) => box(265, 262, 'Storefront', { icon: 'cart', tone: 'orange', sub: 'Deployment', ...o });
const checkout = (o = {}) => box(440, 262, 'Checkout API', { icon: 'service', tone: 'blue', sub: 'Deployment', ...o });
const dbIn = (o = {}) => box(440, 337, 'Orders DB', { icon: 'db', tone: 'violet', sub: 'via operator', ...o });
const dbOut = (o = {}) => box(720, 337, 'Orders DB', { icon: 'db', tone: 'violet', sub: 'managed Postgres', ...o });
const coreDns = (o = {}) => box(265, 337, 'CoreDNS', { icon: 'globe', tone: 'blue', sub: 'kube-system', h: 44, ...o });
const team = (o = {}) => box(720, 115, 'Team', { icon: 'user', tone: 'slate', sub: '3 engineers', ...o });
const card = (title, lines) => panel(250, 440, title, lines, { w: 440 });

// One Harbor Shop scene. kind: 'cluster' | 'vm' | 'run'. db: 'in' | 'out'.
function world({ kind = 'cluster', zoneLabel, zoneSub, zoneOpts = {}, n = 9, addonOpts = {}, cpOpts = {}, sf = {}, co = {}, db = 'in', dbOpts = {}, dns = null, teamOpts = {}, down = false, c }) {
  const label = zoneLabel ?? { cluster: 'EKS cluster', vm: 'vm-1', run: 'Cloud Run · region' }[kind];
  const tone = { cluster: 'blue', vm: 'slate', run: 'teal' }[kind];
  const nodes = {
    shoppers: shoppers(),
    rt: runtime(label, { tone, sub: zoneSub, ...zoneOpts }),
    sf: storefront(sf),
    co: checkout(co),
    db: db === 'in' ? dbIn(dbOpts) : dbOut(dbOpts),
    team: team(teamOpts),
  };
  if (kind === 'cluster') Object.assign(nodes, { cp: cp(cpOpts), addons: addons(n, addonOpts) });
  if (kind === 'vm') nodes.edge = box(400, 115, 'Caddy', { icon: 'globe', tone: 'blue', sub: 'auto-HTTPS · :443', ...(down ? { state: 'down' } : {}) });
  if (kind === 'run') nodes.edge = box(400, 115, 'HTTPS endpoint', { icon: 'globe', tone: 'blue', sub: 'TLS + URL by Google' });
  if (dns) nodes.dns = coreDns(dns === 'denied' ? { sub: 'lookups time out' } : {});
  if (c) nodes.card = c;

  const fail = down ? { style: 'fail' } : {};
  const links = {
    in: link('shoppers', 'sf', { label: 'HTTPS', ...fail }),
    api: link('sf', 'co', down ? { style: 'fail' } : {}),
    sql: db === 'in'
      ? link('co', 'db', { fromSide: 'b', toSide: 't', tone: 'violet' })
      : link('co', 'db', { fromSide: 'r', toSide: 'l', label: ':5432', tone: 'violet', ...fail }),
  };
  const flows = [];
  if (down) {
    flows.push({ path: ['in'], kind: 'denied', rate: 0.9 });
  } else {
    flows.push({ path: ['in', 'api'], kind: 'http', bounce: true, back: 'ack', rate: 1.2 });
    flows.push({ path: ['sql'], kind: 'query', bounce: true, back: 'ack', rate: 0.6 });
  }
  if (dns) {
    links.dnsq = link('co', 'dns', { fromSide: 'b', toSide: 't', fromShift: -40, ...(dns === 'denied' ? { style: 'fail' } : { tone: 'blue' }) });
    flows.push(dns === 'denied' ? { path: ['dnsq'], kind: 'denied', rate: 0.7 } : { path: ['dnsq'], kind: 'query', bounce: true, back: 'ack', rate: 0.5 });
  }
  return { nodes, links, flows };
}
const build = (o, extra = {}) => {
  const w = world(o);
  Object.assign(w.links, extra.links ?? {});
  w.flows.push(...(extra.flows ?? []));
  return scene(w.nodes, w.links, w.flows);
};

// Later: one shared cluster for many teams. Each cell is one service; its letter is the team.
const services = () => log(400, 285, 'services', { keys: 'SSCCBBFFAAAA', from: 0, to: 12, slots: 12, labelAt: 'top', offsets: false, sub: 'letter = team' });
function bigCluster({ zoneLabel, zoneSub, cpOpts = {}, c, teamOpts = {} }) {
  return scene(
    {
      shoppers: shoppers(),
      rt: runtime(zoneLabel, { tone: 'blue', sub: zoneSub }),
      cp: cp(cpOpts),
      addons: addons(8, { badge: { text: '8', tone: 'blue' } }),
      svc: services(),
      db: dbOut(),
      team: team({ sub: '4 app + platform', ...teamOpts }),
      card: c,
    },
    {
      in: link('shoppers', 'svc'),
      sql: link('svc', 'db', { fromSide: 'r', toSide: 'l', label: ':5432', tone: 'violet' }),
    },
    [
      { path: ['in'], kind: 'http', bounce: true, back: 'ack', rate: 1.6 },
      { path: ['sql'], kind: 'query', bounce: true, back: 'ack', rate: 0.8 },
    ],
  );
}

// Last: one image, three places it can run.
const portable = scene(
  {
    co: box(200, 230, 'Checkout API', { icon: 'service', tone: 'blue', sub: 'one image · v1.6' }),
    tCompose: box(620, 110, 'Compose VM', { icon: 'gear', tone: 'slate', sub: 'healthcheck /healthz' }),
    tRun: box(620, 230, 'Cloud Run', { icon: 'cloud', tone: 'teal', sub: 'probes · SIGTERM 10 s' }),
    tK8s: box(620, 350, 'Kubernetes', { icon: 'controller', tone: 'blue', sub: 'probes · preStop' }),
    card: card('The contract that travels', [
      '+ config from env · state in Orders DB',
      '+ /healthz (alive) · /readyz (ready)',
      '+ SIGTERM: stop taking work, drain, exit',
      '+ logs to stdout',
    ]),
  },
  {
    toCompose: link('co', 'tCompose', { fromSide: 't', toSide: 'l', label: 'today', labelAt: 0.75, tone: 'slate' }),
    toRun: link('co', 'tRun', { label: 'or', tone: 'teal' }),
    toK8s: link('co', 'tK8s', { fromSide: 'b', toSide: 'l', label: 'later', labelAt: 0.75, tone: 'blue' }),
  },
  [
    { path: ['toCompose'], kind: 'meta', rate: 0.5 },
    { path: ['toRun'], kind: 'meta', rate: 0.5 },
    { path: ['toK8s'], kind: 'meta', rate: 0.5 },
  ],
);

export default {
  id: 'when-not-k8s',
  title: 'When Not to Use Kubernetes',
  summary: 'Weigh Kubernetes’ tax against Compose, managed container platforms and databases, and when it pays.',
  minutes: 12,
  level: 'intermediate',
  checks: { ignore: ['continuity@step 5'] },
  metrics: [
    { key: 'addons', label: 'Add-ons to run', better: 'lower' },
    { key: 'fee', label: 'Cluster fee', unit: '$/mo', better: 'lower' },
    { key: 'ops', label: 'Ops load' },
    { key: 'site', label: 'Shoppers' },
    { key: 'fit', label: 'Best fit' },
  ],
  legend: [
    ['http', 'shopper request'],
    ['ack', 'response'],
    ['query', 'SQL / DNS query'],
    ['denied', 'failed request'],
    ['meta', 'deploy'],
  ],
  goals: [
    { text: 'What a full Kubernetes platform costs a small team in upgrades and expertise', step: 2 },
    { text: 'Why the database is usually the first thing to hand to a managed service', step: 5 },
    { text: 'What Docker Compose on one VM gives, and the failure it brings back', step: 7 },
    { text: 'What managed container platforms such as Cloud Run take off your hands, and what they cannot do', step: 8 },
    { text: 'The signs that Kubernetes pays for itself, and the managed middle ground', step: 10 },
    { text: 'Which app habits keep the choice of runtime cheap to change later', step: 11 },
  ],
  quiz: [
    {
      q: 'Harbor Shop has 3 engineers, Storefront and Checkout, and one Postgres. It must survive a machine failure without a page at 3 AM. Which setup fits best?',
      options: [
        'Docker Compose on one larger VM with <code>restart: unless-stopped</code>',
        'A managed container platform with a managed Postgres',
        'A self-run cluster with fewer add-ons and no operator',
      ],
      answer: 1,
      why: 'Compose manages one machine: if it dies, everything dies. A managed container platform runs the images on many machines and replaces lost ones, with no cluster to upgrade. A smaller cluster still leaves the control plane, nodes and upgrades with three people.',
    },
    {
      q: 'On the Compose VM, Checkout’s healthcheck has failed for ten minutes. It runs with <code>restart: unless-stopped</code>. What has Docker done?',
      options: [
        'Nothing: it is <code>unhealthy</code> but running, and restarts act on exits',
        'Restarted it after the third failed check, like a liveness probe',
        'Stopped it and waits for an operator to run <code>docker compose up</code>',
      ],
      answer: 0,
      why: 'A restart policy reacts to a container exiting, not to its health status. In a Docker 27.4 test, a container failing its healthcheck stayed <code>running</code> and <code>unhealthy</code> with 0 restarts. Kubernetes’ <code>livenessProbe</code> is what restarts on failed checks.',
    },
    {
      q: 'Which change is the strongest sign that Harbor Shop should now move to Kubernetes?',
      options: [
        'Storefront needs HTTPS and must scale up during sales',
        'Traffic grew tenfold and Checkout needs more replicas',
        'Four teams need self-service Namespaces, quotas and an operator',
      ],
      answer: 2,
      why: 'HTTPS, autoscaling and more replicas come with managed container platforms too. Many teams sharing one platform with RBAC, quotas, custom controllers and mixed workloads is where Kubernetes’ API pays back its add-ons and upgrades.',
    },
    {
      q: 'Harbor Shop starts on Cloud Run and may move to Kubernetes in two years. What keeps that move a deploy rather than a rewrite?',
      options: [
        'Read config from the platform’s own SDK so it is set up for you',
        'Config from env, <code>/healthz</code> and <code>/readyz</code>, drain on SIGTERM, stdout logs',
        'Run the Postgres operator now, so the database is ready to move',
      ],
      answer: 1,
      why: 'Cloud Run, Compose and Kubernetes all pass config as environment variables, send SIGTERM before stopping a container, collect stdout, and can probe the same HTTP endpoints. Platform SDKs tie the app to one runtime; an operator adds work with no benefit before the move.',
    },
  ],
  steps: [
    {
      short: 'Day one',
      chapter: 'setup',
      title: 'Three engineers copy the full platform',
      body: [
        'Rewind Harbor Shop to its first year: three engineers, Storefront and Checkout, one Postgres. They copy the design from <b>Design a Production SaaS Platform on Kubernetes</b> onto an EKS cluster.',
        'That design runs 8 add-ons: a Gateway controller, metrics-server, Karpenter, Calico or Cilium, External Secrets, Argo CD, Prometheus and kube-state-metrics. Orders DB runs in the cluster too, under a Postgres operator from <b>Custom Resources &amp; the Operator Pattern</b>: add-on 9.',
      ],
      callout: { kind: 'insight', text: 'An EKS control plane costs $0.10 an hour, about $73 a month (730 hours), before any node. <b>Ops load</b> and <b>Best fit</b> are judgements, not measurements; the other metrics are counts, list prices and whether shoppers are served.' },
      metrics: { addons: 9, fee: 73, ops: 'high', site: 'served', fit: null },
      scene: build({
        c: card('What runs before any order', [
          '  control plane: EKS',
          '  8 add-ons from the SaaS design',
          '+ 1 Postgres operator for Orders DB',
          '# 2 apps of their own',
        ]),
      }),
    },
    {
      short: 'Treadmill',
      chapter: 'problem',
      title: 'The upgrade treadmill never stops',
      body: [
        'Kubernetes ships a minor release about three times a year and patches each one for about a year. Each cluster upgrade is the routine from <b>Node Drains, Skew Policy &amp; Zero-Downtime Upgrades</b>. Find removed APIs, upgrade the control plane, then drain and upgrade every node.',
        'First, each of the 9 add-ons must be checked against the new minor, and some need their own upgrade. For three engineers that is days of platform work, several times a year, with no feature shipped.',
      ],
      callout: { kind: 'warn', text: 'EKS supports a minor for 14 months after it reaches EKS. A cluster still on it after that moves to extended support at $0.60 an hour: about $438 a month instead of $73.' },
      changes: ['~ All 9 add-ons and the control plane need an upgrade', '+ Team tagged: upgrading', '~ Ops load high → very high'],
      metrics: { addons: 9, fee: 73, ops: { v: 'very high', tone: 'bad' }, site: 'served', fit: null },
      scene: build(
        {
          addonOpts: { cells: { '0-8': 'hot' } },
          cpOpts: { sub: 'upgrade 1.35 → 1.36', tone: 'amber' },
          teamOpts: { tags: [tag('upgrading', 'amber')] },
          c: card('Before every minor upgrade', [
            '! check 9 add-ons against the new minor',
            '! find removed APIs in every manifest',
            '! control plane, then drain each node',
            '# about three times a year',
          ]),
        },
        {
          links: { up: link('team', 'cp', { style: 'dashed', tone: 'amber', label: 'upgrade' }) },
          flows: [{ path: ['up'], kind: 'meta', rate: 0.6 }],
        },
      ),
    },
    {
      short: 'Outage',
      chapter: 'problem',
      title: 'An outage only a Kubernetes expert can read',
      body: [
        'To protect the database, an engineer applies a default-deny NetworkPolicy to <code>prod</code> and forgets the DNS rule. Checkout’s lookups to CoreDNS time out, so it cannot find Orders DB, and every checkout fails. Every Pod stays Ready: the trap from <b>Design a Production SaaS Platform on Kubernetes</b>.',
        'Reading it takes CNI, CoreDNS and NetworkPolicy knowledge at 3 AM. So do a Pending Pod, a finalizer stuck in <code>Terminating</code> or an <code>ndots: 5</code> lookup storm. A team of three has to carry most of this course on call.',
      ],
      callout: { kind: 'insight', text: 'None of this is a Kubernetes bug. Every mechanism in this course is also something to understand when it misbehaves.' },
      changes: ['+ CoreDNS shown: Checkout → :53 times out', '~ Checkout → Orders DB fails', '~ Shoppers served → failing'],
      metrics: { addons: 9, fee: 73, ops: { v: 'very high', tone: 'bad' }, site: { v: 'failing', tone: 'bad' }, fit: null },
      scene: build(
        {
          dns: 'denied',
          co: { sub: 'Ready · lookups fail' },
          c: card('NetworkPolicy default-deny (prod)', [
            '  podSelector: {}',
            '  policyTypes: [Ingress, Egress]',
            '! no egress rule to kube-dns :53',
            '# every Pod still 1/1 Ready',
          ]),
        },
        {
          links: { sql: link('co', 'db', { fromSide: 'b', toSide: 't', style: 'fail' }) },
        },
      ),
    },
    {
      short: 'Needs',
      chapter: 'insight',
      title: 'Size the platform to the problem',
      body: [
        'They roll the policy back and list what the shop actually needs. Two stateless HTTP apps and one database. HTTPS, several deploys a day, quick rollback. Staying up when a machine dies.',
        'The rest of the cluster solves problems Harbor Shop does not have yet. Many teams sharing one API with RBAC and quotas. Custom controllers, per-node agents, GPU and batch work beside the web tier.',
      ],
      callout: { kind: 'tip', text: 'Ask what each component protects against, and whether that has happened or will happen within a year. Anything left over is cost.' },
      changes: ['− CoreDNS (policy rolled back)', '~ Control plane and add-ons dimmed: not needed yet', '~ Shoppers failing → served · Best fit → simpler'],
      metrics: { addons: 9, fee: 73, ops: 'very high', site: 'served', fit: 'simpler' },
      scene: build({
        cpOpts: { state: 'dim' },
        addonOpts: { state: 'dim' },
        c: card('What Harbor Shop needs today', [
          '+ 2 stateless HTTP apps · 1 Postgres',
          '+ HTTPS · deploys daily · fast rollback',
          '+ survive one machine dying',
          '# no tenants, operators, GPUs, agents',
        ]),
      }),
    },
    {
      short: 'Managed DB',
      chapter: 'solution',
      title: 'Hand the database to a managed service first',
      body: [
        'Orders DB moves to managed Postgres: Cloud SQL, Amazon RDS or Azure Database for PostgreSQL. Backups, point-in-time recovery and a standby for failover become settings, not an operator to run. <b>Volume Snapshots, Expansion &amp; Stateful Trade-Offs</b> weighed this already: a database is where mistakes cost data.',
        'The Postgres operator goes, and with it the add-on most likely to wake someone up.',
      ],
      callout: { kind: 'tip', text: 'This move pays off whatever runs the apps next. Many teams that stay on Kubernetes make it too.' },
      changes: ['~ Orders DB moves out of the cluster to managed Postgres', '− Postgres operator', '~ Add-ons to run 9 → 8 · Ops load very high → high'],
      metrics: { addons: 8, fee: 73, ops: 'high', site: 'served', fit: 'simpler' },
      scene: build({
        n: 8,
        db: 'out',
        dbOpts: { tags: [tag('backups · PITR', 'green')] },
        c: card('Orders DB, managed', [
          '+ automated backups · point-in-time',
          '+ standby replica for failover',
          '+ provider patches Postgres',
          '− operator, StatefulSet, PVCs',
        ]),
      }),
    },
    {
      short: 'Compose',
      chapter: 'solution',
      title: 'One VM, Docker Compose, and no cluster at all',
      body: [
        'For a shop this size, one VM can carry both apps. <span class="term">Docker Compose</span> starts a set of containers from one <code>compose.yaml</code> kept in Git. Caddy in front provisions and renews TLS certificates by itself. With <code>restart: unless-stopped</code>, Docker restarts a container that exits and brings them all back after a reboot.',
        'A deploy is <code>docker compose pull</code> then <code>docker compose up -d</code>. No control plane, no add-ons, no cluster fee.',
      ],
      callout: { kind: 'insight', text: 'Compared with <b>Why Kubernetes Exists</b>, the one file in Git fixes drift and one Caddy on :443 ends port juggling. The dead host is still a problem: next step.' },
      changes: ['~ EKS cluster → vm-1 running Docker Compose', '− Control plane and 8 add-ons', '+ Caddy (auto-HTTPS)', '~ Add-ons to run 8 → 0 · Cluster fee 73 → 0 · Ops load high → low', '~ Best fit simpler → Compose'],
      metrics: { addons: { v: 0, tone: 'good' }, fee: { v: 0, tone: 'good' }, ops: { v: 'low', tone: 'good' }, site: 'served', fit: 'Compose' },
      scene: build({
        kind: 'vm',
        zoneSub: 'docker compose',
        db: 'out',
        sf: { sub: 'container' },
        co: { sub: 'container' },
        c: card('compose.yaml (in Git)', [
          '  caddy:      ports 80, 443',
          '  storefront: restart: unless-stopped',
          '  checkout:   healthcheck /healthz',
          '  DATABASE_URL → managed Orders DB',
        ]),
      }, {
        links: { tls: link('edge', 'sf', { fromSide: 'b', toSide: 't', style: 'dashed', label: 'proxy', tone: 'blue' }) },
      }),
    },
    {
      short: 'Host dies',
      chapter: 'tradeoff',
      title: 'One host is one failure domain',
      body: [
        'Compose manages one machine. When <code>vm-1</code> dies, every container dies with it, and nothing starts them elsewhere. The 3 AM page from <b>Why Kubernetes Exists</b> is back. Docker’s restart policy acts on exits only. In a Docker 27.4 test, a container failing its healthcheck stayed <code>running</code> and <code>unhealthy</code>, with 0 restarts.',
        'Many shops accept this: the data is safe in the managed database, and a new VM rebuilds from Git. If they cannot, the next step is many machines, not yet a cluster.',
      ],
      callout: { kind: 'warn', text: '<code>docker compose up -d</code> stops a changed container before starting its replacement. A single-replica app is briefly down on every deploy.' },
      changes: ['~ vm-1 down: Caddy, Storefront, Checkout gone', '~ Shoppers served → down'],
      metrics: { addons: 0, fee: 0, ops: 'low', site: { v: 'down', tone: 'bad' }, fit: { v: 'Compose', tone: 'warn' } },
      scene: build({
        kind: 'vm',
        zoneSub: 'host failed',
        zoneOpts: { tone: 'red', state: 'down' },
        down: true,
        db: 'out',
        dbOpts: { tags: [tag('data safe', 'green')] },
        sf: { sub: 'container', state: 'down' },
        co: { sub: 'container', state: 'down' },
        teamOpts: { tags: [tag('paged 3 AM', 'red')] },
        c: card('What Compose does not do', [
          '! move containers off a dead host',
          '! restart on a failed healthcheck',
          '! roll a deploy without a gap',
          '+ rebuild: new VM + compose.yaml',
        ]),
      }),
    },
    {
      short: 'Platform',
      chapter: 'solution',
      title: 'A managed container platform runs the images on many machines',
      body: [
        'A <span class="term">managed container platform</span> takes a container image and runs it, with no nodes or control plane to upgrade. Cloud Run gives each service an HTTPS endpoint, replicates it across zones in its region and scales on requests, down to zero. On AWS, ECS Express Mode creates a Fargate service, a load balancer and autoscaling in one call. Azure Container Apps runs on Kubernetes but exposes no Kubernetes API.',
        'The give-up: no CRDs or operators, no DaemonSets, no custom CNI, and the platform’s limits.',
      ],
      callout: { kind: 'warn', text: 'AWS App Runner stopped taking new customers on April 30, 2026; AWS points new workloads to ECS Express Mode. Check a platform’s status before you build on it.' },
      changes: ['~ vm-1 → Cloud Run region', '~ Caddy → managed HTTPS endpoint', '~ Storefront and Checkout scale 0–N', '~ Shoppers down → served · Best fit Compose → managed'],
      metrics: { addons: 0, fee: 0, ops: { v: 'low', tone: 'good' }, site: { v: 'served', tone: 'good' }, fit: 'managed' },
      scene: build({
        kind: 'run',
        zoneSub: 'zones a·b·c',
        db: 'out',
        sf: { sub: 'service · 0–N' },
        co: { sub: 'service · 0–N' },
        teamOpts: { tags: [tag('ships features', 'green')] },
        c: card('gcloud run deploy checkout', [
          '+ image: checkout:v1.6',
          '+ HTTPS URL, TLS, zones: provider',
          '+ revisions: traffic split, rollback',
          '! no CRDs, DaemonSets or own CNI',
        ]),
      }, {
        links: { tls: link('edge', 'sf', { fromSide: 'b', toSide: 't', style: 'dashed', label: 'route', tone: 'blue' }) },
      }),
    },
    {
      short: 'K8s wins',
      chapter: 'insight',
      title: 'When Kubernetes earns its tax',
      body: [
        'Two years on (illustrative), Harbor Shop has four app teams and about a dozen services, nightly batch jobs and a GPU forecast model. Now the cluster’s extras are the point. Teams get self-service Namespaces with RBAC and quotas (<b>Multi-Tenancy, Resource Quotas &amp; Cost Allocation</b>). Operators, per-node agents and custom networking become possible. Web, batch and GPU work share one cluster, and one API spans clouds or on-premises.',
        'A platform team runs the add-ons, and their cost is spread over a dozen services instead of two.',
      ],
      callout: { kind: 'insight', text: 'The tax did not shrink; what it buys grew. Kubernetes pays when many teams need the same platform, not when one app needs more replicas.' },
      changes: ['~ Cloud Run → one shared cluster', '− Storefront, Checkout boxes and the HTTPS endpoint', '+ 12 services from 4 teams (letter = team)', '+ Control plane and 8 add-ons, run by a platform team', '~ Add-ons to run 0 → 8 · Cluster fee 0 → 73 · Ops load low → high', '~ Best fit managed → Kubernetes'],
      metrics: { addons: 8, fee: 73, ops: 'high', site: 'served', fit: { v: 'Kubernetes', tone: 'good' } },
      scene: bigCluster({
        zoneLabel: 'EKS cluster',
        zoneSub: 'shared · 4 teams',
        c: card('Signs a cluster pays for itself', [
          '+ many teams: Namespaces, RBAC, quotas',
          '+ operators and custom controllers',
          '+ node agents, GPU, batch beside web',
          '+ one API across clouds or on-premises',
        ]),
      }),
    },
    {
      short: 'Managed K8s',
      chapter: 'technique',
      title: 'Managed Kubernetes takes the machinery, not the API',
      body: [
        'On EKS, GKE and AKS the provider runs etcd and the control plane. GKE Autopilot also manages the nodes and bills Pods by their requests. Its fee is $0.10 an hour, like EKS’s. But GKE’s free tier gives each billing account $74.40 a month in credits, enough for one Autopilot or zonal cluster. EKS Auto Mode manages nodes too, for a charge on top of EC2.',
        'The team still owns the add-ons, the manifests and checking its APIs before each minor.',
      ],
      callout: { kind: 'tip', text: 'If you need Kubernetes, start managed and lean on built-in features. Run your own control plane only for a reason you can name.' },
      changes: ['~ EKS cluster → GKE Autopilot', '~ Control plane and nodes: run by Google', '~ Cluster fee 73 → 0 (free-tier credit) · Ops load high → medium', '~ Best fit Kubernetes → managed K8s'],
      metrics: { addons: 8, fee: { v: 0, tone: 'good' }, ops: 'medium', site: 'served', fit: 'managed K8s' },
      scene: bigCluster({
        zoneLabel: 'GKE Autopilot',
        zoneSub: 'nodes by Google',
        cpOpts: { sub: 'run by Google' },
        c: card('Who runs what (GKE Autopilot)', [
          '+ Google: control plane, etcd, nodes',
          '+ billing: Pod requests + cluster fee',
          '+ $74.40/mo credit covers one fee',
          '! you: add-ons, manifests, API checks',
        ]),
      }),
    },
    {
      short: 'Portable',
      chapter: 'technique',
      title: 'Build once, so the runtime stays a later decision',
      body: [
        'Back to the first year: whatever Harbor Shop runs on today, a few habits keep the next move cheap. One image per release. Config from environment variables and state in the managed database. Logs to stdout, <code>/healthz</code> and <code>/readyz</code>, and a clean exit on <code>SIGTERM</code>.',
        'A Compose healthcheck, Cloud Run’s probes and Kubernetes’ probes (<b>Probes &amp; Graceful Shutdown</b>) can all call the same endpoints. Cloud Run sends <code>SIGTERM</code> 10 s before <code>SIGKILL</code>. Moving to Kubernetes then means writing manifests, not rewriting Checkout.',
      ],
      callout: { kind: 'insight', text: 'The choice of runtime is reversible when the app keeps this contract. The database is the hard part to move, which is one more reason to keep it managed.' },
      changes: ['− Shoppers, GKE Autopilot, control plane, add-ons, services, team, Orders DB', '+ Checkout API as one image', '+ Three targets: Compose VM, Cloud Run, Kubernetes', '~ Back to today’s small shop: Add-ons to run 8 → 0 · Cluster fee stays 0 · Ops load medium → low', '~ Best fit managed K8s → portable'],
      metrics: { addons: 0, fee: 0, ops: 'low', site: 'served', fit: { v: 'portable', tone: 'good' } },
      scene: portable,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Orchestrate when the payoff exceeds the tax',
      body: [
        `<ul class="takeaways">
          <li>A full Kubernetes platform costs a small team <b>upgrades</b> (about three minors a year, every add-on checked), <b>expertise</b> on call, and a control-plane fee.</li>
          <li>Hand the <b>database</b> to a managed service first; it pays off on any runtime.</li>
          <li><b>Docker Compose</b> on one VM is enough for many small apps, as long as one host dying and a short gap per deploy are acceptable.</li>
          <li>A <b>managed container platform</b> (Cloud Run, ECS Express Mode on Fargate, Azure Container Apps) runs images on many machines with no cluster to upgrade.</li>
          <li>Kubernetes pays when many teams, operators and mixed workloads share one API. Start <b>managed</b>, and keep the app portable so the move is a deploy.</li>
        </ul>`,
      ],
      callout: { kind: 'insight', text: '<b>Why Kubernetes Exists</b> began with three VMs and <code>docker run</code>, and ended with a tax. That tax is worth paying exactly when the problems it solves are yours.' },
      metrics: { addons: 0, fee: 0, ops: 'low', site: 'served', fit: { v: 'portable', tone: 'good' } },
      scene: portable,
    },
  ],
};
