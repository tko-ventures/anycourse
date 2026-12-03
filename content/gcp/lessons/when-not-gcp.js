import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// Five premature complexity traps on Nimbus Shop, and the simpler GCP choices that win until real scale hits.
const ask = (label, icon, tone, o = {}) => box(118, 174, label, { icon, tone, ...o });
const heavy = (label, icon, o = {}) => box(636, 102, label, { icon, tone: 'amber', ...o });
const simple = (label, icon, tone, o = {}) => box(636, 246, label, { icon, tone, ...o });
const info = (title, lines, o = {}) => panel(400, 414, title, lines, { w: 590, ...o });

// Steps 9 and 10 share the lean multi-zone regional architecture.
const leanScene = () =>
  scene(
    {
      regZone: zone(306, 172, 466, 240, 'europe-west1 (Multi-Zone HA)', { tone: 'blue', sub: 'HA + EU backups $150' }),
      run: box(160, 178, 'Cloud Run', { icon: 'service', tone: 'blue', sub: '$180 · 0 node ops' }),
      sql: box(426, 118, 'Cloud SQL HA', { icon: 'db', tone: 'violet', sub: '$420 · RPO 0 local' }),
      bq: box(426, 238, 'BigQuery SQL + MVs', { icon: 'chart', tone: 'teal', sub: '$95 · hourly BI' }),
      guard: box(694, 178, 'IAM + Org Policies', { icon: 'shield', tone: 'amber', sub: '$0 policy · keyless + WIF', tags: [tag('$845/mo total', 'green')] }),
      info: info('Lean GCP architecture ($845/mo vs $9,200/mo)', [
        '+ 420 + 180 + 95 + 150 = $845/mo illustrative (~11× leaner)',
        '+ clean Projects & IAM make future upgrades painless',
      ]),
    },
    {
      r2q: link('run', 'sql', { fromSide: 'r', toSide: 'l', fromShift: -10, mid: 0.55, labelAt: 0.2, tone: 'violet', label: 'ACID' }),
      r2b: link('run', 'bq', { fromSide: 'r', toSide: 'l', fromShift: 10, mid: 0.55, labelAt: 0.2, tone: 'teal', label: 'events' }),
      q2g: link('sql', 'guard', { fromSide: 'r', toSide: 'l', toShift: -12, mid: 0.55, labelAt: 0.26, tone: 'amber', label: 'policy' }),
      b2g: link('bq', 'guard', { fromSide: 'r', toSide: 'l', toShift: 12, mid: 0.55, labelAt: 0.28, tone: 'amber', label: 'audit' }),
    },
    [
      { path: ['r2q'], kind: 'http', bounce: true, back: 'ack', rate: 0.8 },
      { path: ['r2b'], kind: 'ack', rate: 0.7 },
    ],
  );

export default {
  id: 'when-not-gcp',
  title: 'When Not to Over-Engineer on GCP',
  summary: 'Choose Cloud SQL, Cloud Run, BigQuery SQL, Multi-Zone HA, and IAM before Spanner, GKE, Dataflow, or VPC-SC.',
  minutes: 10,
  level: 'intermediate',
  metrics: [
    { key: 'cost', label: 'Monthly $' },
    { key: 'ops', label: 'Ops overhead' },
    { key: 'fit', label: 'Best fit' },
  ],
  legend: [
    ['http', 'workload / query'],
    ['ack', 'lean fit'],
    ['token', 'IAM / guardrail'],
    ['txn', 'overbuilt / costly'],
    ['fail', '403 blocked'],
  ],
  goals: [
    { text: 'Why Cloud SQL Regional HA beats Cloud Spanner while writes fit one primary', step: 2 },
    { text: 'Why Cloud Run beats GKE clusters for stateless HTTP services', step: 3 },
    { text: 'Why BigQuery SQL and materialized views beat 24/7 Dataflow for hourly reports', step: 4 },
    { text: 'Why single-region multi-zone HA beats premature Active-Active multi-region', step: 5 },
    { text: 'Why clean Projects, IAM, and Org Policies come before VPC Service Controls', step: 6 },
    { text: 'How concrete scale thresholds show when to upgrade to complex GCP tools', step: 8 },
  ],
  quiz: [
    {
      q: 'Nimbus Shop launches in <code>europe-west1</code> with 400 GB of relational data and PostgreSQL extensions. Why pick Cloud SQL Regional HA over Cloud Spanner?',
      options: [
        'Cloud Spanner lacks any PostgreSQL wire interface, forcing custom RPC calls',
        'Cloud SQL gives intra-region RPO = 0, ~60 s failover, and Postgres extensions',
        'Cloud SQL Regional HA replicates writes synchronously across three continents',
      ],
      answer: 1,
      why: 'The shop is in one region, its writes fit one primary, and it needs PostgreSQL extensions, which Spanner’s interface does not have. Cloud SQL Regional HA keeps RPO at 0 in the region and fails over in about 60 seconds. About 10 TB is a rule of thumb, not a limit, and Regional HA does not span continents.',
    },
    {
      q: 'A team runs three stateless REST APIs with quiet nights. Why does Cloud Run fit better than GKE Standard, even if one API needs an OpenTelemetry sidecar?',
      options: [
        'Cloud Run exposes the Kubernetes API and schedules custom Helm CRDs natively',
        'GKE Standard waives cluster fees and bills zero when pods sit idle overnight',
        'Cloud Run supports sidecar containers and scales to zero without node-pool ops',
      ],
      answer: 2,
      why: 'Cloud Run runs sidecar containers and scales to zero, so a sidecar is not a reason to run GKE. GKE Standard still bills node VMs while they sit idle, and it does not waive the cluster management fee. What Cloud Run lacks is the Kubernetes API.',
    },
    {
      q: 'Merchandising refreshes sales dashboards every hour from orders already stored in BigQuery. Why beat 24/7 Dataflow Streaming Engine with BigQuery SQL?',
      options: [
        'Scheduled SQL and materialized views avoid paying for 24/7 Beam workers',
        'BigQuery scheduled queries run free of all byte-scan and slot charges',
        'BigQuery materialized views trigger full base-table scans on every read',
      ],
      answer: 0,
      why: 'Scheduled queries and materialized views run serverless inside BigQuery without 24/7 Dataflow worker or Streaming Engine bills. Scheduling itself is free (queries still bill bytes or slots), and materialized views update incrementally rather than rescanning the whole base table.',
    },
    {
      q: 'Nimbus Shop serves EU shoppers under a 99.95% SLO and EU data-residency rules. Why start with single-region multi-zone HA instead of Active-Active dual-region?',
      options: [
        'Multi-zone HA gives zero-second recovery when an entire GCP region goes down',
        'It survives zone outages without double compute, WAN egress, or residency risk',
        'Multi-zone HA eliminates cross-zone egress fees and keeps DB connections open',
      ],
      answer: 1,
      why: 'Single-region multi-zone HA survives zone outages without duplicating regional compute or crossing EU borders. It does not survive an entire region outage, and cross-zone traffic still bills intra-region egress while failover closes open DB connections.',
    },
    {
      q: 'A small platform team wants strong day-one security and a clear path to grow. Which rollout avoids premature complexity while keeping future upgrades clean?',
      options: [
        'Enforce strict VPC Service Controls on day one before cleaning up project IAM',
        'Start with Spanner and GKE now so future growth never hits migration thresholds',
        'Enforce Projects, IAM, and Org Policies first; add dry-run VPC-SC when needed',
      ],
      answer: 2,
      why: 'Clean Project isolation, least-privilege Google Groups, keyless auth, and Org Policies stop common mistakes without breaking CI. Enforce VPC Service Controls after testing in dry-run mode, and upgrade to Spanner or GKE only when measured thresholds justify them.',
    },
  ],
  steps: [
    {
      short: 'Five traps',
      chapter: 'setup',
      title: 'Five complex architectures teams adopt too early on GCP',
      body: [
        'After reading about global scale, a team wants to launch Nimbus Shop with distributed databases, Kubernetes, 24/7 streaming, active-active regions, and strict perimeters.',
        'Premature <span class="term">over-engineering</span> means adopting complex enterprise tools before scale requires them. Here it pushes illustrative spend to $9,200/mo and buries a small team in ops.',
      ],
      callout: { kind: 'insight', text: 'Enterprise GCP tools are easy to provision and expensive to maintain when simpler managed services already meet your SLOs.' },
      metrics: { cost: { v: '$9,200', tone: 'warn' }, ops: { v: 'high', tone: 'warn' }, fit: { v: 'overbuilt', tone: 'warn' } },
      scene: scene(
        {
          ask: ask('Launch App', 'cart', 'orange', { sub: '400 GB · EU launch' }),
          stack: box(622, 174, 'Full Enterprise Stack', { icon: 'broker', tone: 'amber', sub: 'Spanner · GKE · Dataflow · Dual-Reg · VPC-SC', tags: [tag('$9,200/mo illustrative', 'amber')] }),
          info: info('Five premature traps to test', [
            '> 1. Global SQL engine   2. Managed K8s node pools',
            '> 3. 24/7 stream cluster 4. Multi-continent active-active',
            '> 5. Strict API perimeters before fixing basic IAM',
          ]),
        },
        {
          inL: link('ask', 'stack', { tone: 'amber', label: 'heavy launch' }),
        },
        [
          { path: ['inL'], kind: 'txn', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'DB trap',
      chapter: 'problem',
      title: 'Cloud SQL Regional HA beats Cloud Spanner while writes fit one primary',
      body: [
        'Nimbus Shop’s launch catalog and orders total 400 GB inside <code>europe-west1</code> using PostgreSQL extensions.',
        'A multi-node Cloud Spanner setup (<code>spanner.googleapis.com</code>) is $2,800/mo in this example, and it omits PostgreSQL extensions. Cloud SQL Regional HA (<code>sqladmin.googleapis.com</code>) is $420/mo in this example, with synchronous intra-region zero RPO.',
      ],
      callout: { kind: 'tip', text: 'About 10 TB is a rule of thumb, not a limit. One node allots 10 TiB, and Cloud SQL stores up to 64 TB.' },
      changes: [
        '+ Cloud Spanner & Cloud SQL Regional HA',
        '− Full Enterprise Stack',
        '~ Launch App updates to 400 GB Store and Trap 1 panel',
        '~ Monthly $ $9,200 → $420 · Ops overhead high → low · Best fit overbuilt → Cloud SQL HA',
      ],
      metrics: { cost: { v: '$420', tone: 'good' }, ops: 'low', fit: 'Cloud SQL HA' },
      scene: scene(
        {
          ask: ask('400 GB Store', 'db', 'orange', { sub: 'europe-west1 · PG' }),
          heavy: heavy('Cloud Spanner', 'db', { state: 'dim', sub: '$2,800/mo · no PG ext' }),
          simple: simple('Cloud SQL Regional HA', 'db', 'violet', { sub: '$420/mo · RPO 0 local', tags: [tag('writes fit', 'green')] }),
          info: info('Trap 1: Global DB for a 400 GB EU store', [
            '# $2,800 and $420 are this example, not list prices',
            '> ~10 TB is a rule of thumb; Spanner PG has no extensions',
            '+ Cloud SQL Regional HA: ~60 s failover, full Postgres',
          ]),
        },
        {
          no: link('ask', 'heavy', { fromSide: 'r', toSide: 'l', fromShift: -10, style: 'dashed', tone: 'amber', label: 'overkill', mid: 0.45, labelAt: 0.76 }),
          yes: link('ask', 'simple', { fromSide: 'r', toSide: 'l', fromShift: 10, tone: 'green', label: '$420/mo', mid: 0.45, labelAt: 0.76 }),
        },
        [
          { path: ['no'], kind: 'txn', rate: 0.4 },
          { path: ['yes'], kind: 'ack', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'GKE trap',
      chapter: 'problem',
      title: 'Cloud Run beats GKE for stateless HTTP services',
      body: [
        'Three stateless REST microservices need HTTPS scaling with quiet nights and no Kubernetes manifests.',
        'GKE Standard (<code>container.googleapis.com</code>) bills its node VMs while they sit idle: $1,100/mo in this example. Cloud Run (<code>run.googleapis.com</code>) scales containers to zero with no node pools: $180/mo in this example.',
      ],
      callout: { kind: 'warn', text: 'Cloud Run supports sidecar containers too. Choose GKE for the Kubernetes API or custom resources, and Standard only for node access.' },
      changes: [
        '~ Trap shifts to 3 HTTP APIs: GKE Standard ($1,100/mo) vs Cloud Run ($180/mo)',
        '~ Monthly $ $420 → $180 · Ops overhead low → minimal · Best fit Cloud SQL HA → Cloud Run',
      ],
      metrics: { cost: { v: '$180', tone: 'good' }, ops: { v: 'minimal', tone: 'good' }, fit: 'Cloud Run' },
      scene: scene(
        {
          ask: ask('3 HTTP APIs', 'service', 'orange', { sub: 'stateless containers' }),
          heavy: heavy('GKE Standard', 'controller', { state: 'dim', sub: '$1,100/mo · idle VMs' }),
          simple: simple('Cloud Run', 'service', 'blue', { sub: '$180/mo · scale 0 → N', tags: [tag('zero node ops', 'green')] }),
          info: info('Trap 2: Kubernetes cluster for 3 HTTP APIs', [
            '> GKE Standard bills idle node VMs while pods sit idle',
            '+ Cloud Run runs sidecars and scales to zero (prices: this example)',
            '+ Autopilot for the K8s API; Standard only for node access',
          ]),
        },
        {
          no: link('ask', 'heavy', { fromSide: 'r', toSide: 'l', fromShift: -10, style: 'dashed', tone: 'amber', label: 'node toil', mid: 0.45, labelAt: 0.76 }),
          yes: link('ask', 'simple', { fromSide: 'r', toSide: 'l', fromShift: 10, tone: 'green', label: '$180/mo', mid: 0.45, labelAt: 0.76 }),
        },
        [
          { path: ['no'], kind: 'txn', rate: 0.4 },
          { path: ['yes'], kind: 'ack', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Stream trap',
      chapter: 'problem',
      title: 'BigQuery SQL and materialized views beat 24/7 Dataflow for hourly reports',
      body: [
        'Merchandising refreshes sales dashboards once an hour from order rows already landed in BigQuery (<code>bigquery.googleapis.com</code>).',
        'Keeping 24/7 Dataflow Streaming Engine workers (<code>dataflow.googleapis.com</code>) alive burns $1,400/mo in this example. Instead, BigQuery <span class="term">scheduled queries</span> (recurring SQL jobs on a timer) and materialized views compute hourly rollups for $95/mo in this example.',
      ],
      callout: { kind: 'insight', text: 'Reserve 24/7 Dataflow Streaming Engine for sub-minute event-time windows, watermarks, and custom Beam transforms.' },
      changes: [
        '~ Trap shifts to Hourly BI: Dataflow 24/7 ($1,400/mo) vs BigQuery SQL + MVs ($95/mo)',
        '~ Monthly $ $180 → $95 · Best fit Cloud Run → BigQuery SQL',
      ],
      metrics: { cost: { v: '$95', tone: 'good' }, ops: 'minimal', fit: 'BigQuery SQL' },
      scene: scene(
        {
          ask: ask('Hourly BI', 'chart', 'orange', { sub: '60-min freshness ok' }),
          heavy: heavy('Dataflow 24/7 Stream', 'split', { state: 'dim', sub: '$1,400/mo · Beam VMs' }),
          simple: simple('BigQuery SQL + MVs', 'chart', 'violet', { sub: '$95/mo · serverless SQL', tags: [tag('zero workers', 'green')] }),
          info: info('Trap 3: 24/7 stream workers for hourly SQL', [
            '> 24/7 Streaming Engine bills workers + state round the clock',
            '+ BigQuery scheduled SQL + MVs run serverless in slots',
          ]),
        },
        {
          no: link('ask', 'heavy', { fromSide: 'r', toSide: 'l', fromShift: -10, style: 'dashed', tone: 'amber', label: '24/7 VMs', mid: 0.45, labelAt: 0.76 }),
          yes: link('ask', 'simple', { fromSide: 'r', toSide: 'l', fromShift: 10, tone: 'green', label: '$95/mo', mid: 0.45, labelAt: 0.76 }),
        },
        [
          { path: ['no'], kind: 'txn', rate: 0.4 },
          { path: ['yes'], kind: 'ack', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Region trap',
      chapter: 'problem',
      title: 'Single-region multi-zone HA beats premature Active-Active multi-region',
      body: [
        'Almost all Nimbus Shop buyers sit in Europe, where a 99.95% SLO tolerates brief recovery rather than multi-region failover.',
        'Active-Active duplicates regional compute and cross-ocean egress ($3,900/mo in this example) and complicates EU residency. <span class="term">Multi-zone HA</span> (spreading compute and standby disks across zones in one region) plus EU backup storage adds $150/mo in this example.',
      ],
      callout: { kind: 'warn', text: 'Zones in one region sit under 2 ms apart on private fiber, so you skip cross-ocean egress and async replica split-brain.' },
      changes: [
        '~ Trap shifts to EU Shoppers: Active-Active Dual-Reg ($3,900/mo) vs Multi-Zone HA + Backups ($150/mo)',
        '~ Monthly $ $95 → $150 · Ops overhead minimal → low · Best fit BigQuery SQL → Multi-Zone HA',
      ],
      metrics: { cost: { v: '$150', tone: 'good' }, ops: 'low', fit: 'Multi-Zone HA' },
      scene: scene(
        {
          ask: ask('EU Shoppers', 'users', 'orange', { sub: '99.95% SLO · EU data' }),
          heavy: heavy('Active-Active Dual-Reg', 'globe', { state: 'dim', sub: '$3,900/mo · WAN egress' }),
          simple: simple('Multi-Zone HA + Backups', 'layers', 'teal', { sub: '$150/mo · zone failover + EU', tags: [tag('EU residency ok', 'green')] }),
          info: info('Trap 4: Active-Active when one region suffices', [
            '> dual-region doubles compute, WAN egress & residency complexity',
            '+ multi-zone HA survives zone outages (< 2 ms fiber) cleanly',
          ]),
        },
        {
          no: link('ask', 'heavy', { fromSide: 'r', toSide: 'l', fromShift: -10, style: 'dashed', tone: 'amber', label: 'WAN $$', mid: 0.45, labelAt: 0.76 }),
          yes: link('ask', 'simple', { fromSide: 'r', toSide: 'l', fromShift: 10, tone: 'green', label: '$150/mo', mid: 0.45, labelAt: 0.76 }),
        },
        [
          { path: ['no'], kind: 'txn', rate: 0.4 },
          { path: ['yes'], kind: 'ack', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'VPC-SC trap',
      chapter: 'problem',
      title: 'Clean Projects, IAM, and Org Policies come before VPC Service Controls',
      body: [
        'Enforcing VPC Service Controls via <code>accesscontextmanager.googleapis.com</code> across every team on day one breaks CI, Console tools, and partner jobs.',
        'Fix foundational hygiene first at $0 policy fee: isolated Projects, Google Groups, keyless auth, and Org Policies (<code>orgpolicy.googleapis.com</code>).',
      ],
      callout: { kind: 'tip', text: 'Both Org Policies and VPC-SC cost $0 in policy fees. Save VPC-SC for sensitive PII once IAM, keyless CI, and dry-run testing are solid.' },
      changes: [
        '~ Trap shifts to Team Security: Day-1 Strict VPC-SC (403 blocks) vs Projects + IAM + OrgPol',
        '~ Monthly $ $150 → $0 policy · Best fit Multi-Zone HA → IAM + OrgPol',
      ],
      metrics: { cost: { v: '$0 policy', tone: 'good' }, ops: 'low', fit: 'IAM + OrgPol' },
      scene: scene(
        {
          ask: ask('Team Security', 'shield', 'orange', { sub: 'small platform team' }),
          heavy: heavy('Day-1 Strict VPC-SC', 'lock', { tone: 'red', state: 'dim', sub: 'blocks CI & Console jobs' }),
          simple: simple('Projects + IAM + OrgPol', 'shield', 'amber', { sub: '$0 · keyless + bans', tags: [tag('80/20 security win', 'green')] }),
          info: info('Trap 5: Strict VPC-SC before basic IAM hygiene', [
            '! enforcing VPC-SC early without dry-run stalls valid workflows',
            '+ Projects + Groups + keyless WIF + Org Policies cover basics first',
          ]),
        },
        {
          no: link('ask', 'heavy', { fromSide: 'r', toSide: 'l', fromShift: -10, style: 'fail', label: '403 CI breaks', mid: 0.45, labelAt: 0.76 }),
          yes: link('ask', 'simple', { fromSide: 'r', toSide: 'l', fromShift: 10, tone: 'green', label: 'clean base', mid: 0.45, labelAt: 0.76 }),
        },
        [
          { path: ['no'], kind: 'fail', rate: 0.4 },
          { path: ['yes'], kind: 'token', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Predict fit',
      chapter: 'tradeoff',
      title: 'Predict which stack fits a regional 800 GB EU store',
      body: [
        'Suppose a new EU store launches with 800 GB of Postgres tables, 4 stateless HTTP APIs, hourly BI dashboards, and strict EU residency.',
        'Predict before stepping forward: should it start with Spanner + GKE + 24/7 Dataflow, or Cloud SQL HA + Cloud Run + BigQuery SQL?',
      ],
      callout: { kind: 'insight', text: 'Test every architecture decision against data volume, request shape, freshness SLO, and team ops capacity.' },
      changes: [
        '~ Scenario shifts to New EU Store: Heavy Stack A vs Lean Stack B',
        '~ Monthly $ $0 policy → predict? · Ops overhead low → predict? · Best fit IAM + OrgPol → check scale',
      ],
      metrics: { cost: 'predict?', ops: { v: 'predict?', tone: 'warn' }, fit: 'check scale' },
      scene: scene(
        {
          ask: ask('New EU Store', 'cart', 'orange', { sub: '800 GB · 4 APIs · 1h BI' }),
          heavy: heavy('Heavy Stack A', 'broker', { sub: 'Spanner + GKE + Stream', tags: [tag('predict?', 'amber')] }),
          simple: simple('Lean Stack B', 'service', 'blue', { sub: 'SQL HA + Run + BQ SQL', tags: [tag('predict?', 'amber')] }),
          info: info('Architectural decision check', [
            '? Stack A : global ACID + K8s + 24/7 stream workers',
            '? Stack B : single-region HA + serverless HTTP + SQL rollups',
          ]),
        },
        {
          a: link('ask', 'heavy', { fromSide: 'r', toSide: 'l', fromShift: -10, style: 'dashed', label: 'option A', mid: 0.45, labelAt: 0.76 }),
          b: link('ask', 'simple', { fromSide: 'r', toSide: 'l', fromShift: 10, style: 'dashed', label: 'option B', mid: 0.45, labelAt: 0.76 }),
        },
        [
          { path: ['a'], kind: 'http', rate: 0.5 },
          { path: ['b'], kind: 'http', rate: 0.5 },
        ],
      ),
    },
    {
      short: 'Thresholds',
      chapter: 'insight',
      title: 'Upgrade only when scale thresholds actually demand distributed complexity',
      body: [
        'Lean Stack B wins ($845/mo illustrative vs $9,200/mo). A <span class="term">scale threshold</span> is a concrete data, traffic, or SLO limit that justifies upgrading to a complex service.',
        'Upgrade when writes no longer fit one primary, or the database must outlive a region. Also upgrade for the Kubernetes API or custom resources, sub-minute windows, or a strict PII perimeter.',
      ],
      callout: { kind: 'insight', text: 'Every upgrade rule is measurable: never adopt distributed complexity ahead of the constraint that justifies it.' },
      changes: [
        '~ Decision view compares Lean Default Stack ($845/mo) and Enterprise Upgrade triggers',
        '~ Monthly $ predict? → $845 · Ops overhead predict? → lean · Best fit check scale → simple',
      ],
      metrics: { cost: { v: '$845', tone: 'good' }, ops: { v: 'lean', tone: 'good' }, fit: 'simple' },
      scene: scene(
        {
          ask: box(106, 174, '5 Decision Axes', { icon: 'split', tone: 'blue', sub: 'DB · App · BI · DR · Sec' }),
          simple: box(370, 174, 'Lean Default Stack', { icon: 'service', tone: 'green', sub: '$845/mo · start lean', tags: [tag('start here', 'green')] }),
          heavy: box(686, 174, 'Enterprise Upgrade', { icon: 'layers', tone: 'violet', sub: 'when threshold hits', tags: [tag('proven need', 'amber')] }),
          info: info('When to cross each GCP complexity threshold', [
            '> Cloud SQL → Spanner : past one primary, or outlive a region',
            '> Cloud Run → GKE     : K8s API, custom resources, node access',
            '> BQ SQL    → Dataflow: sub-minute windows + watermarks',
          ]),
        },
        {
          d2l: link('ask', 'simple', { tone: 'green', label: 'phase 1' }),
          l2e: link('simple', 'heavy', { style: 'dashed', tone: 'violet', label: 'scale trigger' }),
        },
        [
          { path: ['d2l'], kind: 'ack', rate: 0.9 },
          { path: ['l2e'], kind: 'token', rate: 0.4 },
        ],
      ),
    },
    {
      short: 'Lean stack',
      chapter: 'solution',
      title: 'Run Nimbus Shop cleanly on a lean, managed GCP foundation',
      body: [
        'In this example the parts are Cloud Run $180, Cloud SQL HA $420, backups $150, and BigQuery SQL $95.',
        'Together they run production cleanly for $845/mo illustrative, inside isolated Projects with Google Groups, keyless auth, and Org Policies.',
      ],
      callout: { kind: 'tip', text: 'Clean project and IAM boundaries let you swap in Spanner, GKE, Dataflow, or dry-run VPC-SC smoothly later without rewriting everything.' },
      changes: [
        '+ europe-west1 (Multi-Zone HA) zone, Cloud Run, Cloud SQL HA, BigQuery SQL + MVs & IAM + Org Policies',
        '− 5 Decision Axes, Lean Default Stack & Enterprise Upgrade',
        '~ Panel shows $845/mo lean total (~11× leaner)',
      ],
      metrics: { cost: { v: '$845', tone: 'good' }, ops: { v: 'lean', tone: 'good' }, fit: { v: 'simple', tone: 'good' } },
      scene: leanScene(),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap',
      body: [
        `<ul class="takeaways">
          <li><b>Cloud SQL</b> while writes fit one primary. <b>Spanner</b> when they do not, or to outlive a region.</li>
          <li><b>Cloud Run</b> for HTTP, sidecars included. <b>Autopilot</b> for the Kubernetes API; <b>Standard</b> for node access.</li>
          <li>Use <b>BigQuery</b> <b>scheduled queries</b> and <b>materialized views</b> before 24/7 <b>Dataflow</b>.</li>
          <li>Use single-region <b>multi-zone HA</b> and backups until global reach needs Active-Active.</li>
          <li>Enforce <b>Projects</b>, <b>IAM</b>, and <b>Org Policies</b> first; add dry-run <b>VPC-SC</b> later.</li>
        </ul>`,
      ],
      callout: { kind: 'insight', text: 'Pick the simplest managed GCP building block that satisfies today’s SLOs, and let real scale thresholds trigger every complex upgrade.' },
      metrics: { cost: { v: '$845', tone: 'good' }, ops: { v: 'lean', tone: 'good' }, fit: { v: 'simple', tone: 'good' } },
      scene: leanScene(),
    },
  ],
};
