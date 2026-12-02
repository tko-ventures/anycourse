import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// Five premature complexity traps on Nimbus Shop, and the simpler GCP choices that win until real scale hits.
const ask = (label, icon, tone, o = {}) => box(118, 174, label, { icon, tone, ...o });
const heavy = (label, icon, o = {}) => box(636, 102, label, { icon, tone: 'red', ...o });
const simple = (label, icon, tone, o = {}) => box(636, 246, label, { icon, tone, ...o });
const info = (title, lines, o = {}) => panel(400, 414, title, lines, { w: 590, ...o });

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
    ['denied', 'cost / ops tax'],
    ['fail', 'overbuilt choice'],
  ],
  goals: [
    { text: 'Why Cloud SQL Regional HA beats Cloud Spanner for single-region stores under 10 TB', step: 2 },
    { text: 'Why Cloud Run beats GKE clusters for stateless HTTP services', step: 3 },
    { text: 'Why BigQuery SQL and materialized views beat 24/7 Dataflow for hourly reports', step: 4 },
    { text: 'Why single-region multi-zone HA beats premature Active-Active multi-region', step: 5 },
    { text: 'Why clean Projects, IAM, and Org Policies come before VPC Service Controls', step: 6 },
    { text: 'How concrete scale thresholds show when to upgrade to complex GCP tools', step: 8 },
  ],
  quiz: [
    {
      q: 'Nimbus Shop stores 400 GB of relational order data in <code>europe-west1</code> and relies on PostgreSQL extensions. Why should it pick Cloud SQL Regional HA over Cloud Spanner?',
      options: [
        'Cloud SQL HA gives zero intra-region RPO at much lower cost',
        'Cloud Spanner cannot support SQL joins or foreign key constraints',
        'Cloud SQL replicates writes synchronously across three continents',
      ],
      answer: 0,
      why: 'Under 10 TB in one region, Cloud SQL Regional HA delivers synchronous intra-region RPO = 0 and PostgreSQL compatibility without Spanner node baseline costs.',
    },
    {
      q: 'A team runs three stateless HTTP APIs with light overnight traffic. Why does Cloud Run beat GKE Standard here?',
      options: [
        'GKE forbids running containerized REST endpoints over HTTPS',
        'Cloud Run scales containers to zero with no cluster or node ops',
        'Cloud Run gives direct root SSH access to custom Linux kernels',
      ],
      answer: 1,
      why: 'Cloud Run scales stateless containers from zero to peak automatically with zero cluster upgrades or node-pool sizing, whereas GKE brings Kubernetes ops overhead.',
    },
    {
      q: 'Finance only needs hourly sales summaries loaded into BigQuery. Why is a 24/7 Dataflow Streaming Engine job usually overkill?',
      options: [
        'Dataflow workers can only read Avro files from Compute Engine VMs',
        'BigQuery blocks running SQL aggregation queries on partitioned tables',
        'Scheduled BigQuery SQL and materialized views avoid 24/7 worker bills',
      ],
      answer: 2,
      why: 'Running Streaming Engine workers around the clock makes sense for second-level event-time windows. Hourly summaries run cheaply on BigQuery SQL alone.',
    },
    {
      q: 'Which rule best prevents premature GCP over-engineering across databases, compute, pipelines, DR, and security?',
      options: [
        'Deploy Active-Active Spanner, GKE, and VPC-SC on every new project',
        'Start with managed regional defaults and upgrade on real scale metrics',
        'Put every team, environment, and production key inside one project',
      ],
      answer: 1,
      why: 'Start lean with Cloud SQL HA, Cloud Run, BigQuery SQL, Multi-Zone HA, and clean IAM/Org Policies; step up only when data size, SLOs, or risk justify it.',
    },
  ],
  steps: [
    {
      short: 'Five traps',
      chapter: 'setup',
      title: 'Five complex architectures teams adopt too early on GCP',
      body: [
        'After reading about global scale, a team wants to launch Nimbus Shop with distributed databases, Kubernetes clusters, 24/7 streaming workers, active-active regions, and strict perimeters.',
        'Each tool solves a real problem at scale, yet premature <span class="term">over-engineering</span> inflates illustrative monthly spend to $9,200 and buries small teams in ops.',
      ],
      callout: { kind: 'insight', text: 'Enterprise GCP tools are easy to provision and expensive to maintain when simpler managed services already meet your SLOs.' },
      metrics: { cost: { v: '$9,200', tone: 'bad' }, ops: { v: 'high', tone: 'bad' }, fit: { v: 'overbuilt', tone: 'bad' } },
      scene: scene(
        {
          ask: ask('Launch App', 'cart', 'orange', { sub: '400 GB · EU launch' }),
          stack: box(622, 174, 'Full Enterprise Stack', { icon: 'broker', tone: 'red', sub: 'Spanner · GKE · Dataflow · Dual-Reg · VPC-SC', tags: [tag('$9,200/mo illustrative', 'red')] }),
          info: info('Five premature traps to test', [
            '! 1. Global SQL engine   2. Self-managed K8s nodes',
            '! 3. 24/7 stream cluster 4. Multi-continent active-active',
            '! 5. Strict API perimeters before fixing basic IAM',
          ]),
        },
        {
          inL: link('ask', 'stack', { tone: 'red', label: 'heavy launch' }),
        },
        [
          { path: ['inL'], kind: 'denied', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Spanner trap',
      chapter: 'problem',
      title: 'Cloud SQL Regional HA beats Cloud Spanner under 10 TB',
      body: [
        'Nimbus Shop’s launch catalog and orders total 400 GB inside <code>europe-west1</code> using PostgreSQL extensions.',
        'Cloud Spanner (<code>spanner.googleapis.com</code>) costs far more at small scale ($2,800/mo illustrative), while Cloud SQL <span class="term">Regional HA</span> (<code>sqladmin.googleapis.com</code>) delivers synchronous intra-region zero RPO for $420.',
      ],
      callout: { kind: 'tip', text: 'Save Cloud Spanner for workloads crossing roughly 10 TB or requiring active-active multi-region ACID transactions.' },
      changes: [
        '+ Cloud Spanner, Cloud SQL Regional HA and Trap 1: Global DB for a 400 GB EU store panel',
        '− Full Enterprise Stack and Five premature traps to test panel hidden',
        '~ Launch App routes 400 GB EU orders to Cloud SQL Regional HA',
        '~ Monthly $ $9,200 → $420 · Ops overhead high → low · Best fit overbuilt → Cloud SQL HA',
      ],
      metrics: { cost: { v: '$420', tone: 'good' }, ops: 'low', fit: 'Cloud SQL HA' },
      scene: scene(
        {
          ask: ask('400 GB Store', 'db', 'orange', { sub: 'europe-west1 · PG' }),
          heavy: heavy('Cloud Spanner', 'db', { state: 'dim', sub: '$2,800/mo · UUIDv4 PKs' }),
          simple: simple('Cloud SQL Regional HA', 'db', 'violet', { sub: '$420/mo · RPO 0 local', tags: [tag('fits < 10 TB', 'green')] }),
          info: info('Trap 1: Global DB for a 400 GB EU store', [
            '! Spanner shines > 10 TB or global writes; costly under 1 TB',
            '+ Cloud SQL Regional HA gives < 60 s failover + full Postgres',
          ]),
        },
        {
          no: link('ask', 'heavy', { fromSide: 'r', toSide: 'l', fromShift: -10, style: 'fail', label: 'overkill', mid: 0.45 }),
          yes: link('ask', 'simple', { fromSide: 'r', toSide: 'l', fromShift: 10, tone: 'green', label: '$420/mo', mid: 0.45 }),
        },
        [
          { path: ['no'], kind: 'fail', rate: 0.4 },
          { path: ['yes'], kind: 'ack', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'GKE trap',
      chapter: 'problem',
      title: 'Cloud Run beats GKE for stateless HTTP services',
      body: [
        'Three stateless REST microservices need HTTPS scaling with quiet nights and zero cluster customization.',
        'GKE Standard (<code>container.googleapis.com</code>) forces node upgrades and idle node VMs ($1,100/mo), whereas <span class="term">Cloud Run</span> (<code>run.googleapis.com</code>) scales containers to zero with zero node ops ($180/mo).',
      ],
      callout: { kind: 'warn', text: 'Kubernetes clusters buy portability and sidecar control at the price of cluster upgrades, Ingress wiring, and idle node capacity.' },
      changes: [
        '+ 3 HTTP APIs, GKE Standard, Cloud Run and Trap 2: Kubernetes cluster for 3 HTTP APIs panel',
        '− 400 GB Store, Cloud Spanner, Cloud SQL Regional HA and Trap 1: Global DB for a 400 GB EU store panel hidden',
        '~ Monthly $ $420 → $180 · Ops overhead low → minimal · Best fit Cloud SQL HA → Cloud Run',
      ],
      metrics: { cost: { v: '$180', tone: 'good' }, ops: { v: 'minimal', tone: 'good' }, fit: 'Cloud Run' },
      scene: scene(
        {
          ask: ask('3 HTTP APIs', 'service', 'orange', { sub: 'stateless OCI apps' }),
          heavy: heavy('GKE Standard', 'controller', { state: 'dim', sub: '$1,100/mo · node ops' }),
          simple: simple('Cloud Run', 'service', 'blue', { sub: '$180/mo · scale 0 -> N', tags: [tag('zero node ops', 'green')] }),
          info: info('Trap 2: Kubernetes cluster for 3 HTTP APIs', [
            '! GKE Standard requires node pools, Helm, and upgrade care',
            '+ Cloud Run runs containers serverlessly (or Autopilot if K8s)',
          ]),
        },
        {
          no: link('ask', 'heavy', { fromSide: 'r', toSide: 'l', fromShift: -10, style: 'fail', label: 'node toil', mid: 0.45 }),
          yes: link('ask', 'simple', { fromSide: 'r', toSide: 'l', fromShift: 10, tone: 'green', label: '$180/mo', mid: 0.45 }),
        },
        [
          { path: ['no'], kind: 'fail', rate: 0.4 },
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
        'Keeping 24/7 Dataflow Streaming Engine workers (<code>dataflow.googleapis.com</code>) alive burns $1,400/mo. BigQuery <span class="term">scheduled queries</span> and <span class="term">materialized views</span> compute hourly rollups in SQL for $95/mo.',
      ],
      callout: { kind: 'insight', text: 'Reserve 24/7 Dataflow Streaming Engine for sub-minute event-time windows, watermarks, and custom Beam transforms.' },
      changes: [
        '+ Hourly BI, Dataflow 24/7 Stream, BigQuery SQL + MVs and Trap 3: 24/7 stream workers for hourly SQL panel',
        '− 3 HTTP APIs, GKE Standard, Cloud Run and Trap 2: Kubernetes cluster for 3 HTTP APIs panel hidden',
        '~ Monthly $ $180 → $95 · Best fit Cloud Run → BigQuery SQL',
      ],
      metrics: { cost: { v: '$95', tone: 'good' }, ops: 'minimal', fit: 'BigQuery SQL' },
      scene: scene(
        {
          ask: ask('Hourly BI', 'chart', 'orange', { sub: '60-min freshness ok' }),
          heavy: heavy('Dataflow 24/7 Stream', 'split', { state: 'dim', sub: '$1,400/mo · Beam VMs' }),
          simple: simple('BigQuery SQL + MVs', 'chart', 'violet', { sub: '$95/mo · serverless SQL', tags: [tag('zero workers', 'green')] }),
          info: info('Trap 3: 24/7 stream workers for hourly SQL', [
            '! 24/7 Streaming Engine bills workers + state round the clock',
            '+ BigQuery scheduled SQL + MVs run serverless in slots',
          ]),
        },
        {
          no: link('ask', 'heavy', { fromSide: 'r', toSide: 'l', fromShift: -10, style: 'fail', label: '24/7 VMs', mid: 0.45 }),
          yes: link('ask', 'simple', { fromSide: 'r', toSide: 'l', fromShift: 10, tone: 'green', label: '$95/mo', mid: 0.45 }),
        },
        [
          { path: ['no'], kind: 'fail', rate: 0.4 },
          { path: ['yes'], kind: 'ack', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Region trap',
      chapter: 'problem',
      title: 'Single-region multi-zone HA beats premature Active-Active multi-region',
      body: [
        'Almost all Nimbus Shop buyers sit in Europe, where a 99.95% SLO tolerates brief disaster recovery rather than zero-second multi-continent failover.',
        'Active-Active duplicates compute and cross-ocean egress ($3,900/mo) and clashes with residency rules. Single-region <span class="term">multi-zone HA</span> plus cross-region GCS snapshots costs $150/mo.',
      ],
      callout: { kind: 'warn', text: 'Multi-zone failover within one region takes milliseconds over < 2 ms fiber without cross-ocean egress or split-brain risks.' },
      changes: [
        '+ EU Shoppers, Active-Active Dual-Reg, Multi-Zone HA + Backups and Trap 4: Active-Active when one region suffices panel',
        '− Hourly BI, Dataflow 24/7 Stream, BigQuery SQL + MVs and Trap 3: 24/7 stream workers for hourly SQL panel hidden',
        '~ Monthly $ $95 → $150 · Ops overhead minimal → low · Best fit BigQuery SQL → Multi-Zone HA',
      ],
      metrics: { cost: { v: '$150', tone: 'good' }, ops: 'low', fit: 'Multi-Zone HA' },
      scene: scene(
        {
          ask: ask('EU Shoppers', 'users', 'orange', { sub: '99.95% SLO · EU data' }),
          heavy: heavy('Active-Active Dual-Reg', 'globe', { state: 'dim', sub: '$3,900/mo · WAN egress' }),
          simple: simple('Multi-Zone HA + Backups', 'layers', 'teal', { sub: '$150/mo · 3 zones + GCS', tags: [tag('EU residency ok', 'green')] }),
          info: info('Trap 4: Active-Active when one region suffices', [
            '! dual-region doubles compute, WAN egress & residency complexity',
            '+ multi-zone HA survives zone outages (< 2 ms fiber) cleanly',
          ]),
        },
        {
          no: link('ask', 'heavy', { fromSide: 'r', toSide: 'l', fromShift: -10, style: 'fail', label: 'WAN $$', mid: 0.45 }),
          yes: link('ask', 'simple', { fromSide: 'r', toSide: 'l', fromShift: 10, tone: 'green', label: '$150/mo', mid: 0.45 }),
        },
        [
          { path: ['no'], kind: 'fail', rate: 0.4 },
          { path: ['yes'], kind: 'ack', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'VPC-SC trap',
      chapter: 'problem',
      title: 'Clean Projects, IAM, and Org Policies come before VPC Service Controls',
      body: [
        'Turning on strict VPC Service Controls via <code>accesscontextmanager.googleapis.com</code> across every team on day one breaks CI, Console tools, and partner jobs.',
        'Fix foundational hygiene first at $0 policy cost: isolated Projects, least-privilege Google Groups, keyless auth, and <span class="term">Org Policies</span> (<code>orgpolicy.googleapis.com</code>).',
      ],
      callout: { kind: 'tip', text: 'Save VPC Service Controls for high-sensitivity PII datasets once basic IAM, keyless CI, and dry-run testing are solid.' },
      changes: [
        '+ Team Security, Day-1 Strict VPC-SC, Projects + IAM + OrgPol and Trap 5: Strict VPC-SC before basic IAM hygiene panel',
        '− EU Shoppers, Active-Active Dual-Reg, Multi-Zone HA + Backups and Trap 4: Active-Active when one region suffices panel hidden',
        '~ Monthly $ $150 → $0 policy · Best fit Multi-Zone HA → IAM + OrgPol',
      ],
      metrics: { cost: { v: '$0 policy', tone: 'good' }, ops: 'low', fit: 'IAM + OrgPol' },
      scene: scene(
        {
          ask: ask('Team Security', 'shield', 'orange', { sub: 'small platform team' }),
          heavy: heavy('Day-1 Strict VPC-SC', 'lock', { state: 'dim', sub: 'blocks CI & Console jobs' }),
          simple: simple('Projects + IAM + OrgPol', 'shield', 'amber', { sub: '$0 · keyless + bans', tags: [tag('80/20 security win', 'green')] }),
          info: info('Trap 5: Strict VPC-SC before basic IAM hygiene', [
            '! enforcing VPC-SC early without dry-run stalls valid workflows',
            '+ Projects + Groups + keyless WIF + Org Policies cover basics first',
          ]),
        },
        {
          no: link('ask', 'heavy', { fromSide: 'r', toSide: 'l', fromShift: -10, style: 'fail', label: '403 CI breaks', mid: 0.45 }),
          yes: link('ask', 'simple', { fromSide: 'r', toSide: 'l', fromShift: 10, tone: 'green', label: 'clean base', mid: 0.45 }),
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
      callout: { kind: 'insight', text: 'Test every architecture decision against actual data volume, request shape, freshness SLA, and team ops capacity.' },
      changes: [
        '+ New EU Store, Heavy Stack A, Lean Stack B and Architectural decision check panel',
        '− Team Security, Day-1 Strict VPC-SC, Projects + IAM + OrgPol and Trap 5: Strict VPC-SC before basic IAM hygiene panel hidden',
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
          a: link('ask', 'heavy', { fromSide: 'r', toSide: 'l', fromShift: -10, style: 'dashed', label: 'option A', mid: 0.45 }),
          b: link('ask', 'simple', { fromSide: 'r', toSide: 'l', fromShift: 10, style: 'dashed', label: 'option B', mid: 0.45 }),
        },
        [
          { path: ['a'], kind: 'http', rate: 0.5 },
          { path: ['b'], kind: 'http', rate: 0.5 },
        ],
      ),
    },
    {
      short: 'Upgrade test',
      chapter: 'insight',
      title: 'Upgrade only when scale thresholds actually demand distributed complexity',
      body: [
        'Lean Stack B wins by a wide margin ($845/mo illustrative vs $9,200/mo). Complex GCP services earn their cost only past clear <span class="term">scale thresholds</span>.',
        'Upgrade when data exceeds ~10 TB, workloads need K8s CRDs, freshness drops to seconds, multi-continent RPO hits zero, or PII needs VPC-SC.',
      ],
      callout: { kind: 'insight', text: 'Every upgrade rule is measurable: never adopt distributed complexity ahead of the constraint that justifies it.' },
      changes: [
        '+ 5 Decision Axes, Lean Default Stack, Enterprise Upgrade and When to cross each GCP complexity threshold panel',
        '− New EU Store, Heavy Stack A, Lean Stack B and Architectural decision check panel hidden',
        '~ Monthly $ predict? → $845 · Ops overhead predict? → lean · Best fit check scale → simple',
      ],
      metrics: { cost: { v: '$845', tone: 'good' }, ops: { v: 'lean', tone: 'good' }, fit: 'simple' },
      scene: scene(
        {
          ask: ask('5 Decision Axes', 'split', 'blue', { sub: 'DB · Compute · BI · DR · Sec' }),
          simple: box(382, 174, 'Lean Default Stack', { icon: 'service', tone: 'green', sub: '$845/mo · 90% of teams', tags: [tag('start here', 'green')] }),
          heavy: box(682, 174, 'Enterprise Upgrade', { icon: 'layers', tone: 'violet', sub: 'when threshold hits', tags: [tag('proven need', 'amber')] }),
          info: info('When to cross each GCP complexity threshold', [
            '> Cloud SQL -> Spanner : > 10 TB or global active-active ACID',
            '> Cloud Run -> GKE     : sidecar mesh / custom K8s CRDs',
            '> BQ SQL    -> Dataflow: sub-minute windows + watermarks',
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
        'Combine all five lean picks in one Multi-Zone region: Cloud Run ($180), Cloud SQL HA ($420), backups ($150), and BigQuery SQL ($95).',
        'Together they run production cleanly for $845/mo illustrative, inside isolated Projects with Google Groups, keyless auth, and Org Policies.',
      ],
      callout: { kind: 'tip', text: 'Clean project and IAM boundaries let you swap in Spanner, GKE, Dataflow, or dry-run VPC-SC smoothly later without rewriting everything.' },
      changes: [
        '+ europe-west1 Multi-Zone HA zone, Cloud Run, Cloud SQL HA, BigQuery SQL + MVs, IAM + Org Policies and Lean GCP architecture ($845/mo vs $9,200/mo) panel',
        '− 5 Decision Axes, Lean Default Stack, Enterprise Upgrade and When to cross each GCP complexity threshold panel hidden',
      ],
      metrics: { cost: { v: '$845', tone: 'good' }, ops: { v: 'lean', tone: 'good' }, fit: { v: 'simple', tone: 'good' } },
      scene: scene(
        {
          regZone: zone(350, 172, 416, 240, 'europe-west1 (Multi-Zone HA)', { tone: 'blue', sub: 'Projects + IAM + OrgPol' }),
          run: box(224, 178, 'Cloud Run', { icon: 'service', tone: 'blue', sub: '$180 · 0 node ops' }),
          sql: box(444, 118, 'Cloud SQL HA', { icon: 'db', tone: 'violet', sub: '$420 · RPO 0 local' }),
          bq: box(444, 238, 'BigQuery SQL + MVs', { icon: 'chart', tone: 'teal', sub: '$95 · hourly BI' }),
          guard: box(688, 178, 'IAM + Org Policies', { icon: 'shield', tone: 'amber', sub: '$0 · keyless + GCS $150', tags: [tag('$845/mo total', 'green')] }),
          info: info('Lean GCP architecture ($845/mo vs $9,200/mo)', [
            '+ 420 + 180 + 95 + 150 = $845/mo illustrative (~10x leaner)',
            '+ clean Projects & IAM make future upgrades painless',
          ]),
        },
        {
          r2q: link('run', 'sql', { fromSide: 'r', toSide: 'l', fromShift: -10, mid: 0.45, tone: 'violet', label: 'ACID' }),
          r2b: link('run', 'bq', { fromSide: 'r', toSide: 'l', fromShift: 10, mid: 0.45, tone: 'teal', label: 'events' }),
          q2g: link('sql', 'guard', { fromSide: 'r', toSide: 'l', mid: 0.45, tone: 'amber', label: 'policy' }),
          b2g: link('bq', 'guard', { fromSide: 'r', toSide: 'l', mid: 0.45, tone: 'amber', label: 'audit' }),
        },
        [
          { path: ['r2q'], kind: 'http', bounce: true, back: 'ack', rate: 0.8 },
          { path: ['r2b'], kind: 'ack', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap',
      body: [
        `<ul class="takeaways">
          <li>Choose <b>Cloud SQL Regional HA</b> under ~10 TB in one region; reserve <b>Cloud Spanner</b> for massive scale or global active-active ACID.</li>
          <li>Default stateless HTTP services to <b>Cloud Run</b> instead of managing <b>GKE</b> clusters, node pools, and Ingress controllers early.</li>
          <li>Use <b>BigQuery</b> <b>scheduled queries</b> and <b>materialized views</b> for hourly analytics before paying for 24/7 <b>Dataflow</b> stream workers.</li>
          <li>Start in a single region with <b>multi-zone HA</b> and cross-region backups until global latency or zero-RTO requirements justify Active-Active.</li>
          <li>Nail isolated <b>Projects</b>, least-privilege <b>IAM</b>, keyless auth, and <b>Org Policies</b> first; add dry-run <b>VPC Service Controls</b> for sensitive PII later.</li>
        </ul>`,
      ],
      callout: { kind: 'insight', text: 'Pick the simplest managed GCP building block that satisfies today’s SLOs, and let real scale thresholds trigger every complex upgrade.' },
      metrics: { cost: { v: '$845', tone: 'good' }, ops: { v: 'lean', tone: 'good' }, fit: { v: 'simple', tone: 'good' } },
      scene: scene(
        {
          regZone: zone(350, 172, 416, 240, 'europe-west1 (Multi-Zone HA)', { tone: 'blue', sub: 'Projects + IAM + OrgPol' }),
          run: box(224, 178, 'Cloud Run', { icon: 'service', tone: 'blue', sub: '$180 · 0 node ops' }),
          sql: box(444, 118, 'Cloud SQL HA', { icon: 'db', tone: 'violet', sub: '$420 · RPO 0 local' }),
          bq: box(444, 238, 'BigQuery SQL + MVs', { icon: 'chart', tone: 'teal', sub: '$95 · hourly BI' }),
          guard: box(688, 178, 'IAM + Org Policies', { icon: 'shield', tone: 'amber', sub: '$0 · keyless + GCS $150', tags: [tag('$845/mo total', 'green')] }),
          info: info('Lean GCP architecture ($845/mo vs $9,200/mo)', [
            '+ 420 + 180 + 95 + 150 = $845/mo illustrative (~10x leaner)',
            '+ clean Projects & IAM make future upgrades painless',
          ]),
        },
        {
          r2q: link('run', 'sql', { fromSide: 'r', toSide: 'l', fromShift: -10, mid: 0.45, tone: 'violet', label: 'ACID' }),
          r2b: link('run', 'bq', { fromSide: 'r', toSide: 'l', fromShift: 10, mid: 0.45, tone: 'teal', label: 'events' }),
          q2g: link('sql', 'guard', { fromSide: 'r', toSide: 'l', mid: 0.45, tone: 'amber', label: 'policy' }),
          b2g: link('bq', 'guard', { fromSide: 'r', toSide: 'l', mid: 0.45, tone: 'amber', label: 'audit' }),
        },
        [
          { path: ['r2q'], kind: 'http', bounce: true, back: 'ack', rate: 0.8 },
          { path: ['r2b'], kind: 'ack', rate: 0.7 },
        ],
      ),
    },
  ],
};
