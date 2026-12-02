import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// The cast: Global ALB/Shoppers on left or top, EU & US regional stacks side by side.
const alb = (x = 112, y = 180, o = {}) => box(x, y, 'Global External ALB', { icon: 'globe', tone: 'blue', sub: 'Anycast edge', ...o });
const euRun = (x = 368, y = 132, o = {}) => box(x, y, 'EU Cloud Run', { icon: 'service', tone: 'blue', sub: 'europe-west1', ...o });
const usRun = (x = 368, y = 246, o = {}) => box(x, y, 'US Cloud Run', { icon: 'service', tone: 'teal', sub: 'us-central1', ...o });

export default {
  id: 'multi-region-dr',
  title: 'Multi-Region & Disaster Recovery',
  summary: 'Trade RPO, RTO, and cost across Cold Backup, Pilot Light, Warm Standby, Active-Active, and DR game days.',
  minutes: 11,
  level: 'advanced',
  metrics: [
    { key: 'rpo', label: 'Write RPO' },
    { key: 'rto', label: 'Recovery RTO' },
    { key: 'cost', label: 'Idle cost' },
    { key: 'tier', label: 'DR pattern' },
  ],
  legend: [
    ['http', 'shopper traffic'],
    ['repl', 'cross-region copy'],
    ['ack', 'healthy failover'],
    ['beat', 'health probe / test'],
    ['fail', 'region outage / lag'],
  ],
  goals: [
    { text: 'How RPO and RTO measure data loss and downtime during a region outage', step: 1 },
    { text: 'How Cold Backup & Restore keeps idle cost low at the price of hours RTO', step: 3 },
    { text: 'How Pilot Light and Warm Standby trade standby compute for faster RTO', step: 5 },
    { text: 'How Active-Active with Global ALB and Cloud Spanner achieves near-zero RPO and RTO', step: 6 },
    { text: 'Why async Cloud SQL replication, residency constraints and untested DR plans break', step: 7 },
  ],
  quiz: [
    {
      q: 'Nimbus Shop’s internal back-office reporting tool tolerates 4 hours of outage downtime and 1 hour of recent data loss while demanding minimal idle spend. Which DR tier fits best?',
      options: [
        'Active-Active multi-region Cloud Spanner with full dual Cloud Run capacity',
        'Cold Backup & Restore shipping snapshots to a second-region GCS bucket',
        'Warm Standby keeping scaled-down containers and replicas hot all day',
      ],
      answer: 1,
      why: 'Cold Backup & Restore pays only for backup storage while keeping standby compute at zero, matching a 1-hour RPO and multi-hour RTO budget cleanly.',
    },
    {
      q: 'Why does promoting an asynchronous Cloud SQL cross-region read replica during a sudden Belgium outage risk data loss compared to multi-region Cloud Spanner?',
      options: [
        'Cloud SQL disables backups automatically whenever a second region exists',
        'Cloud Spanner never replicates across oceans and serves one region only',
        'Async Cloud SQL replicas lag behind, losing unshipped WAL transactions',
      ],
      answer: 2,
      why: 'Cross-region Cloud SQL replicas replicate asynchronously, so sudden primary failure loses transactions still in flight. Multi-region Spanner commits via cross-region Paxos quorums for RPO = 0.',
    },
    {
      q: 'Which disaster recovery tier keeps continuous database replication alive in <code>us-central1</code> while holding stateless Cloud Run at <code>min-instances = 0</code>?',
      options: [
        'Pilot Light scaling stateless containers only when failover triggers',
        'Cold Backup & Restore provisioning databases from nightly tape archives',
        'Active-Active splitting live shopper traffic equally across two continents',
      ],
      answer: 0,
      why: 'Pilot Light keeps data warm continuously for low RPO while leveraging serverless scale-to-zero Cloud Run to avoid paying for idle standby compute.',
    },
    {
      q: 'An engineering team sets up Warm Standby in <code>us-central1</code>, yet during a real EU outage all failover requests fail with <code>429</code> errors. What step did they skip?',
      options: [
        'Disabling Cloud Audit Logs inside the healthy US failover region',
        'Pointing Global External ALB at a static zonal IP instead of Anycast',
        'Running failover game days and verifying secondary Cloud Quotas headroom',
      ],
      answer: 2,
      why: 'Secondary regions often lack raised Cloud Quotas, updated IAM rules, or tested secrets unless teams verify failover regularly via scheduled game days.',
    },
  ],
  steps: [
    {
      short: 'RPO & RTO',
      chapter: 'setup',
      title: 'Define RPO and RTO clocks before picking a DR architecture',
      body: [
        'Every disaster recovery plan trades cost against two recovery clocks measured around a regional outage.',
        '<span class="term">RPO</span> (Recovery Point Objective) sets the maximum acceptable data loss back to the last durable write. <span class="term">RTO</span> (Recovery Time Objective) sets how quickly service must resume.',
      ],
      callout: { kind: 'tip', text: 'Shrinking RPO and RTO toward zero increases replication traffic, standby compute, and cross-region egress spend rapidly.' },
      metrics: { rpo: 'defined', rto: 'defined', cost: 'baseline', tier: '1 region' },
      scene: scene(
        {
          lastByte: box(106, 180, 'Last Durable Byte', { icon: 'db', tone: 'green', sub: 'snapshot / WAL sync' }),
          outage: box(382, 180, 'Region Outage', { icon: 'alert', tone: 'red', sub: 't = disaster hits' }),
          restored: box(678, 180, 'Service Restored', { icon: 'service', tone: 'blue', sub: 'traffic healthy again' }),
          clockPanel: panel(400, 412, 'Two disaster recovery clocks', [
            '<-- RPO : max data loss window before outage (bytes)',
            '--> RTO : max downtime window until recovery (time)',
          ], { w: 540 }),
        },
        {
          l2o: link('lastByte', 'outage', { tone: 'amber', label: 'RPO window' }),
          o2r: link('outage', 'restored', { tone: 'blue', label: 'RTO window' }),
        },
        [
          { path: ['l2o'], kind: 'repl', rate: 0.7 },
          { path: ['o2r'], kind: 'beat', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Region down',
      chapter: 'problem',
      title: 'A full region outage takes single-region Checkout offline',
      body: [
        'Regional HA survives a single zone failure, yet an entire regional outage in <code>europe-west1</code> disables Checkout and Cloud SQL together.',
        'With backups stored only inside Belgium and no secondary region prepared, shoppers hit errors and local snapshots stay stranded until the region recovers.',
      ],
      callout: { kind: 'warn', text: 'Single-region backups stored only in the same region cannot help if the entire region goes dark.' },
      changes: [
        '+ Global External ALB, europe-west1 zone, EU Cloud Run, EU Cloud SQL and Single-region outage failure panel',
        '− Last Durable Byte, Region Outage, Service Restored and Two disaster recovery clocks panel hidden',
        '~ Write RPO defined → hours lost! · Recovery RTO defined → unknown! · Idle cost baseline → $ · DR pattern 1 region → outage!',
      ],
      metrics: { rpo: { v: 'hours lost!', tone: 'bad' }, rto: { v: 'unknown!', tone: 'bad' }, cost: '$', tier: { v: 'outage!', tone: 'bad' } },
      scene: scene(
        {
          alb: alb(112, 180, { sub: 'no healthy target' }),
          euZone: zone(532, 180, 476, 224, 'europe-west1 (OFFLINE)', { tone: 'red', state: 'down', sub: 'no second region' }),
          euRun: euRun(394, 184, { state: 'down', tone: 'red', sub: 'region down' }),
          euSql: box(656, 184, 'EU Cloud SQL', { icon: 'db', tone: 'red', state: 'down', sub: 'local backups stuck' }),
          downPanel: panel(400, 412, 'Single-region outage failure', [
            '! full europe-west1 failure takes app + local backups down',
            '# zonal HA only protects inside one metro region',
          ], { w: 540 }),
        },
        {
          a2r: link('alb', 'euRun', { style: 'fail', label: '502 down' }),
          r2q: link('euRun', 'euSql', { style: 'fail', label: 'offline' }),
        },
        [
          { path: ['a2r'], kind: 'fail', rate: 1.0 },
        ],
      ),
    },
    {
      short: 'Cold backup',
      chapter: 'solution',
      title: 'Cold Backup ships snapshots cross-region for lowest idle cost',
      body: [
        'In <span class="term">Cold Backup & Restore</span>, hourly database snapshots copy asynchronously to Cloud Storage (<code>storage.googleapis.com</code>) in <code>us-central1</code>.',
        'Idle cost stays near zero with no standby compute running, though provisioning infrastructure and restoring terabytes during failure stretches RTO to 2–4 hours.',
      ],
      callout: { kind: 'insight', text: 'Cold Backup fits batch or back-office systems where multi-hour recovery beats paying for standby compute.' },
      changes: [
        '+ US GCS Backups, US Compute (0) and Tier 1: Cold Backup & Restore panel',
        '− Global External ALB, europe-west1 (OFFLINE) zone and Single-region outage failure panel hidden',
        '~ EU Cloud Run and EU Cloud SQL online in europe-west1 shipping snapshots to US',
        '~ Write RPO hours lost! → ~1 hour · Recovery RTO unknown! → 2-4 hours · Idle cost $ → $ (lowest) · DR pattern outage! → Cold Backup',
      ],
      metrics: { rpo: '~1 hour', rto: '2-4 hours', cost: { v: '$ (lowest)', tone: 'good' }, tier: 'Cold Backup' },
      scene: scene(
        {
          euRun: euRun(106, 126, { sub: 'serving live EU' }),
          euSql: box(106, 246, 'EU Cloud SQL', { icon: 'db', tone: 'violet', sub: 'hourly snapshot' }),
          usGcs: box(656, 246, 'US GCS Backups', { icon: 'disk', tone: 'teal', sub: 'us-central1 bucket', tags: [tag('1 h RPO', 'amber')] }),
          usCompute: box(656, 126, 'US Compute (0)', { icon: 'service', tone: 'slate', state: 'dim', sub: 'provision on DR' }),
          coldPanel: panel(400, 412, 'Tier 1: Cold Backup & Restore', [
            '+ idle cost : backup storage only (compute off)',
            '! recovery  : deploy infra + restore dump -> 2-4 h RTO',
          ], { w: 540 }),
        },
        {
          s2b: link('euSql', 'usGcs', { tone: 'teal', label: 'hourly dump' }),
          b2c: link('usGcs', 'usCompute', { fromSide: 't', toSide: 'b', style: 'dashed', label: 'restore on DR' }),
        },
        [
          { path: ['s2b'], kind: 'repl', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Pilot light',
      chapter: 'technique',
      title: 'Pilot Light replicates data live with scale-to-zero compute',
      body: [
        'In <span class="term">Pilot Light</span>, database changes stream continuously to a standby replica in <code>us-central1</code> while stateless Cloud Run (<code>run.googleapis.com</code>) stays deployed at <code>min-instances = 0</code>.',
        'On failover, Global External ALB shifts traffic and wakes Cloud Run containers immediately, cutting RPO to seconds and RTO to 5–15 minutes.',
      ],
      callout: { kind: 'tip', text: 'Cloud Run scale-to-zero makes Pilot Light much cheaper than keeping idle standby VMs booted all year.' },
      changes: [
        '+ Global External ALB, US DB Replica, US Cloud Run (0) and Tier 2: Pilot Light panel',
        '− US GCS Backups, US Compute (0) and Tier 1: Cold Backup & Restore panel hidden',
        '~ Write RPO ~1 hour → ~5 sec · Recovery RTO 2-4 hours → 5-15 min · Idle cost $ (lowest) → $$ (low) · DR pattern Cold Backup → Pilot Light',
      ],
      metrics: { rpo: { v: '~5 sec', tone: 'good' }, rto: '5-15 min', cost: '$$ (low)', tier: 'Pilot Light' },
      scene: scene(
        {
          alb: alb(112, 180, { sub: 'monitors EU / US' }),
          euRun: euRun(368, 114, { sub: '100% live traffic' }),
          euSql: box(678, 114, 'EU Primary DB', { icon: 'db', tone: 'violet', sub: 'europe-west1' }),
          usRun: usRun(368, 246, { state: 'dim', sub: 'min-instances = 0', tags: [tag('scale on failover', 'blue')] }),
          usDb: box(678, 246, 'US DB Replica', { icon: 'db', tone: 'violet', sub: 'live stream (~5 s)', tags: [tag('warm data', 'green')] }),
          plPanel: panel(400, 412, 'Tier 2: Pilot Light', [
            '+ data replicates continuously -> ~5 s RPO',
            '+ Cloud Run stays at min=0 -> wakes in minutes on DR',
          ], { w: 540 }),
        },
        {
          a2e: link('alb', 'euRun', { fromSide: 'r', toSide: 'l', fromShift: -10, mid: 0.4, tone: 'blue', label: '100%' }),
          a2u: link('alb', 'usRun', { fromSide: 'r', toSide: 'l', fromShift: 10, mid: 0.4, style: 'dashed', label: 'standby' }),
          e2q: link('euRun', 'euSql', { tone: 'violet', label: 'R/W' }),
          rep: link('euSql', 'usDb', { fromSide: 'b', toSide: 't', tone: 'teal', label: 'async ~5 s' }),
        },
        [
          { path: ['a2e', 'e2q'], kind: 'http', rate: 0.8 },
          { path: ['rep'], kind: 'repl', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'WarmStandby',
      chapter: 'technique',
      title: 'Warm Standby runs scaled-down live services ready to absorb traffic',
      body: [
        'With <span class="term">Warm Standby</span>, <code>us-central1</code> runs initialized Cloud Run <code>min-instances</code> alongside a warm DB replica serving synthetic probes and light read checks.',
        'Because connection pools and containers stay warm, Global ALB shifts 100% of shoppers in under a minute while autoscaling absorbs peak load.',
      ],
      callout: { kind: 'insight', text: 'Warm Standby pays modest 24/7 standby compute to dodge cold-start storms during emergency failover.' },
      changes: [
        '+ Tier 3: Warm Standby panel',
        '− Tier 2: Pilot Light panel hidden',
        '~ US Cloud Run runs warm min-instances taking synthetic traffic',
        '~ Recovery RTO 5-15 min → < 1 min · Idle cost $$ (low) → $$$ (medium) · DR pattern Pilot Light → Warm Standby',
      ],
      metrics: { rpo: '~5 sec', rto: { v: '< 1 min', tone: 'good' }, cost: '$$$ (medium)', tier: 'Warm Standby' },
      scene: scene(
        {
          alb: alb(112, 180, { sub: '95% EU / 5% probe' }),
          euRun: euRun(368, 114, { sub: '95% live traffic' }),
          euSql: box(678, 114, 'EU Primary DB', { icon: 'db', tone: 'violet', sub: 'europe-west1' }),
          usRun: usRun(368, 246, { sub: 'min-instances warm', tags: [tag('< 1 min failover', 'green')] }),
          usDb: box(678, 246, 'US DB Replica', { icon: 'db', tone: 'violet', sub: 'warm pool + reads' }),
          wsPanel: panel(400, 412, 'Tier 3: Warm Standby', [
            '+ warm containers + DB pool already serving probes',
            '+ ALB health checks shift traffic in < 1 min on outage',
          ], { w: 540 }),
        },
        {
          a2e: link('alb', 'euRun', { fromSide: 'r', toSide: 'l', fromShift: -10, mid: 0.4, tone: 'blue', label: '95%' }),
          a2u: link('alb', 'usRun', { fromSide: 'r', toSide: 'l', fromShift: 10, mid: 0.4, tone: 'teal', label: '5% warm' }),
          e2q: link('euRun', 'euSql', { tone: 'violet', label: 'R/W' }),
          u2q: link('usRun', 'usDb', { tone: 'teal', label: 'warm read' }),
          rep: link('euSql', 'usDb', { fromSide: 'b', toSide: 't', tone: 'teal', label: 'repl ~5 s' }),
        },
        [
          { path: ['a2e', 'e2q'], kind: 'http', rate: 0.9 },
          { path: ['a2u', 'u2q'], kind: 'beat', rate: 0.6 },
          { path: ['rep'], kind: 'repl', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Active-Act',
      chapter: 'solution',
      title: 'Active-Active serves global traffic with Cloud Spanner quorum',
      body: [
        'For tier-0 Checkout, <span class="term">Active-Active</span> runs full Cloud Run capacity behind Global External ALB with multi-region Cloud Spanner (<code>spanner.googleapis.com</code>) and dual-region GCS.',
        'Both EU and US serve nearby shoppers simultaneously; if one region drops, edge PoPs reroute cleanly with near-zero RPO and RTO.',
      ],
      callout: { kind: 'tip', text: 'Active-Active verifies secondary capacity daily because both regions continuously serve real customer requests.' },
      changes: [
        '+ Multi-Region Spanner, Dual-Region GCS and Tier 4: Active-Active Multi-Region panel',
        '− EU Primary DB, US DB Replica and Tier 3: Warm Standby panel hidden',
        '~ Write RPO ~5 sec → 0 (quorum) · Recovery RTO < 1 min → ~0 s · Idle cost $$$ (medium) → $$$$ (high) · DR pattern Warm Standby → Active-Active',
      ],
      metrics: { rpo: { v: '0 (quorum)', tone: 'good' }, rto: { v: '~0 s', tone: 'good' }, cost: { v: '$$$$ (high)', tone: 'warn' }, tier: 'Active-Active' },
      scene: scene(
        {
          alb: alb(112, 180, { sub: 'EU -> EU · US -> US' }),
          euRun: euRun(368, 114, { sub: '50% active · full cap', tags: [tag('live EU', 'green')] }),
          usRun: usRun(368, 246, { sub: '50% active · full cap', tags: [tag('live US', 'green')] }),
          spanner: box(678, 114, 'Multi-Region Spanner', { icon: 'db', tone: 'violet', sub: 'Paxos quorum RPO = 0', tags: [tag('spanner API', 'green')] }),
          dualGcs: box(678, 246, 'Dual-Region GCS', { icon: 'disk', tone: 'teal', sub: 'Turbo RPO 0 option' }),
          aaPanel: panel(400, 412, 'Tier 4: Active-Active Multi-Region', [
            '+ both regions serve live shoppers -> zero cold failover',
            '+ Spanner Paxos quorum keeps RPO = 0 across region loss',
          ], { w: 560 }),
        },
        {
          a2e: link('alb', 'euRun', { fromSide: 'r', toSide: 'l', fromShift: -10, mid: 0.4, tone: 'blue', label: 'EU 50%' }),
          a2u: link('alb', 'usRun', { fromSide: 'r', toSide: 'l', fromShift: 10, mid: 0.4, tone: 'teal', label: 'US 50%' }),
          e2s: link('euRun', 'spanner', { fromSide: 'r', toSide: 'l', fromShift: -6, mid: 0.4, tone: 'violet', label: 'ACID' }),
          u2s: link('usRun', 'spanner', { fromSide: 'r', toSide: 'l', fromShift: -6, mid: 0.6, tone: 'violet', label: 'ACID' }),
          u2g: link('usRun', 'dualGcs', { fromSide: 'r', toSide: 'l', fromShift: 8, mid: 0.4, tone: 'teal', label: 'objects' }),
        },
        [
          { path: ['a2e', 'e2s'], kind: 'ack', rate: 0.9 },
          { path: ['a2u', 'u2s'], kind: 'ack', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Async trap',
      chapter: 'tradeoff',
      title: 'Async Cloud SQL failover risks RPO loss and residency clashes',
      body: [
        'Active-Active carries real costs: higher cross-region write latency, continuous egress charges, and strict residency rules like <code>constraints/gcp.resourceLocations</code>.',
        'Cross-region Cloud SQL (<code>sqladmin.googleapis.com</code>) replicas replicate asynchronously, so sudden failover loses unshipped WAL writes. Worse, failing back carelessly risks <span class="term">split-brain</span> if both regions accept writes.',
      ],
      callout: { kind: 'warn', text: 'Only Cloud Spanner multi-region configs commit synchronously across regions; cross-region Cloud SQL replicas always have non-zero RPO.' },
      changes: [
        '+ EU SQL Primary, US Promoted Replica and Multi-region tradeoffs & async SQL trap panel',
        '− Global External ALB, EU Cloud Run, US Cloud Run, Multi-Region Spanner, Dual-Region GCS and Tier 4: Active-Active Multi-Region panel hidden',
        '~ Write RPO 0 (quorum) → async > 0! · Recovery RTO ~0 s → ~5 min · DR pattern Active-Active → async caveat',
      ],
      metrics: { rpo: { v: 'async > 0!', tone: 'bad' }, rto: '~5 min', cost: '$$$$ (high)', tier: 'async caveat' },
      scene: scene(
        {
          euSql: box(132, 180, 'EU SQL Primary', { icon: 'db', tone: 'red', state: 'down', sub: '5 s unshipped WAL!' }),
          usRep: box(656, 180, 'US Promoted Replica', { icon: 'db', tone: 'amber', sub: 'missing last 5 s txns!', tags: [tag('RPO > 0!', 'red')] }),
          trapPanel: panel(400, 412, 'Multi-region tradeoffs & async SQL trap', [
            '! Cloud SQL cross-region replica is async -> loses tail WAL',
            '! fence old primary to avoid split-brain on network heal',
            '> check constraints/gcp.resourceLocations for EU residency',
          ], { w: 580 }),
        },
        {
          lag: link('euSql', 'usRep', { style: 'fail', label: 'async link cut (5 s WAL lost)' }),
        },
        [
          { path: ['lag'], kind: 'fail', rate: 0.9 },
        ],
      ),
    },
    {
      short: '4 tiers',
      chapter: 'insight',
      title: 'Match each workload to the cheapest DR tier meeting its SLO',
      body: [
        'Putting every service on Active-Active multiplies infrastructure and egress bills needlessly.',
        'Pick per workload: Cold Backup for admin reports, Pilot Light for async Fulfillment, Warm Standby for Storefront catalog, and Active-Active Spanner strictly for Checkout payments.',
      ],
      callout: { kind: 'insight', text: 'Tiered DR concentrates expensive multi-region capacity on revenue-critical Checkout while keeping internal tools lean.' },
      changes: [
        '+ Admin Reports, Fulfillment, Storefront, Checkout, Cold Backup, Pilot Light, Warm Standby, Active-Active and Four DR tiers side by side panel',
        '− EU SQL Primary, US Promoted Replica and Multi-region tradeoffs & async SQL trap panel hidden',
        '~ Write RPO async > 0! → per tier · Recovery RTO ~5 min → per tier · Idle cost $$$$ (high) → right-sized · DR pattern async caveat → tiered DR',
      ],
      metrics: { rpo: 'per tier', rto: 'per tier', cost: { v: 'right-sized', tone: 'good' }, tier: 'tiered DR' },
      scene: scene(
        {
          w1: box(112, 66, 'Admin Reports', { icon: 'table', tone: 'slate', h: 42 }),
          w2: box(112, 134, 'Fulfillment', { icon: 'truck', tone: 'teal', h: 42 }),
          w3: box(112, 202, 'Storefront', { icon: 'cart', tone: 'orange', h: 42 }),
          w4: box(112, 270, 'Checkout', { icon: 'service', tone: 'blue', h: 42 }),
          t1: box(656, 66, 'Cold Backup', { icon: 'disk', tone: 'slate', sub: 'RPO 1 h · RTO 4 h · $' }),
          t2: box(656, 134, 'Pilot Light', { icon: 'zap', tone: 'teal', sub: 'RPO 5 s · RTO 15 m · $$' }),
          t3: box(656, 202, 'Warm Standby', { icon: 'layers', tone: 'amber', sub: 'RPO 5 s · RTO <1 m · $$$' }),
          t4: box(656, 270, 'Active-Active', { icon: 'globe', tone: 'green', sub: 'RPO 0 · RTO ~0 s · $$$$' }),
          matPanel: panel(400, 412, 'Four DR tiers side by side', [
            '+ right-size per SLA : pay Active-Active only for Checkout',
            '+ Pilot Light + Cloud Run gives low RPO without idle VMs',
          ], { w: 560 }),
        },
        {
          m1: link('w1', 't1', { tone: 'slate', label: 'reports' }),
          m2: link('w2', 't2', { tone: 'teal', label: 'async jobs' }),
          m3: link('w3', 't3', { tone: 'amber', label: 'catalog' }),
          m4: link('w4', 't4', { tone: 'green', label: 'tier-0 pay' }),
        },
        [
          { path: ['m1'], kind: 'repl', rate: 0.5 },
          { path: ['m2'], kind: 'ack', rate: 0.6 },
          { path: ['m3'], kind: 'ack', rate: 0.7 },
          { path: ['m4'], kind: 'ack', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Game days',
      chapter: 'technique',
      title: 'Run failover game days so backups and runbooks actually work',
      body: [
        'Untested disaster plans break on real outages from stale IAM bindings, expired secrets, or insufficient secondary-region quotas.',
        'Schedule <span class="term">failover game days</span> to drain a live region deliberately, confirm Cloud Quotas headroom handles 100% shifted traffic, and verify backups restore cleanly.',
      ],
      callout: { kind: 'tip', text: 'Size secondary-region Cloud Quotas for 100% peak traffic ahead of time, or emergency failover triggers immediate 429 failures.' },
      changes: [
        '+ Game-Day Drill, Global External ALB, EU Cloud Run, US Cloud Run, Multi-Region Spanner and Failover game-day checklist panel',
        '− Admin Reports, Fulfillment, Storefront, Checkout, Cold Backup, Pilot Light, Warm Standby, Active-Active and Four DR tiers side by side panel hidden',
        '~ Write RPO per tier → 0 (verified) · Recovery RTO per tier → < 30 s test · DR pattern tiered DR → game-day tested',
      ],
      metrics: { rpo: { v: '0 (verified)', tone: 'good' }, rto: { v: '< 30 s test', tone: 'good' }, cost: 'right-sized', tier: 'game-day tested' },
      scene: scene(
        {
          drill: box(96, 98, 'Game-Day Drill', { icon: 'gear', tone: 'amber', sub: 'scheduled drain test' }),
          alb: alb(112, 224, { sub: 'shifts 100% to US' }),
          euRun: euRun(382, 114, { state: 'dim', sub: 'drained cleanly' }),
          usRun: usRun(382, 246, { sub: '100% load · quotas ok', tags: [tag('drill passed', 'green')] }),
          spanner: box(678, 180, 'Multi-Region Spanner', { icon: 'db', tone: 'violet', sub: 'RPO = 0 verified', tags: [tag('runbook ok', 'green')] }),
          gdPanel: panel(400, 412, 'Failover game-day checklist', [
            '+ drain primary region via ALB & verify secondary Cloud Quotas',
            '+ test backup restores, IAM bindings & Secret Manager access',
          ], { w: 580 }),
        },
        {
          d2e: link('drill', 'euRun', { tone: 'amber', label: 'drain test' }),
          a2u: link('alb', 'usRun', { tone: 'green', label: '100% shift' }),
          u2s: link('usRun', 'spanner', { tone: 'violet', label: '0 RPO' }),
        },
        [
          { path: ['d2e'], kind: 'beat', rate: 0.6 },
          { path: ['a2u', 'u2s'], kind: 'ack', rate: 1.0 },
        ],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap',
      body: [
        `<ul class="takeaways">
          <li>Size every disaster plan by <b>RPO</b> (acceptable data loss) and <b>RTO</b> (acceptable recovery time) against idle cost.</li>
          <li><b>Cold Backup & Restore</b> minimizes spend (hours RTO); <b>Pilot Light</b> pairs live DB replication with scale-to-zero Cloud Run.</li>
          <li><b>Warm Standby</b> cuts failover under 1 minute; <b>Active-Active</b> pairs Global External ALB with multi-region Cloud Spanner for near-zero RPO/RTO.</li>
          <li>Cross-region Cloud SQL replicas replicate asynchronously (<code>RPO &gt; 0</code>) and require fencing against split-brain; enforce residency via Org Policy.</li>
          <li>Run scheduled <b>failover game days</b> to verify secondary quotas, IAM bindings, secrets, and backup restores under stress.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Design a Global E-Commerce Platform</b>. Putting edge networking, compute, databases, and events together.' },
      metrics: { rpo: { v: '0 (verified)', tone: 'good' }, rto: { v: '< 30 s test', tone: 'good' }, cost: 'right-sized', tier: 'game-day tested' },
      scene: scene(
        {
          drill: box(96, 98, 'Game-Day Drill', { icon: 'gear', tone: 'amber', sub: 'scheduled drain test' }),
          alb: alb(112, 224, { sub: 'shifts 100% to US' }),
          euRun: euRun(382, 114, { state: 'dim', sub: 'drained cleanly' }),
          usRun: usRun(382, 246, { sub: '100% load · quotas ok', tags: [tag('drill passed', 'green')] }),
          spanner: box(678, 180, 'Multi-Region Spanner', { icon: 'db', tone: 'violet', sub: 'RPO = 0 verified', tags: [tag('runbook ok', 'green')] }),
          gdPanel: panel(400, 412, 'Failover game-day checklist', [
            '+ drain primary region via ALB & verify secondary Cloud Quotas',
            '+ test backup restores, IAM bindings & Secret Manager access',
          ], { w: 580 }),
        },
        {
          d2e: link('drill', 'euRun', { tone: 'amber', label: 'drain test' }),
          a2u: link('alb', 'usRun', { tone: 'green', label: '100% shift' }),
          u2s: link('usRun', 'spanner', { tone: 'violet', label: '0 RPO' }),
        },
        [
          { path: ['d2e'], kind: 'beat', rate: 0.6 },
          { path: ['a2u', 'u2s'], kind: 'ack', rate: 1.0 },
        ],
      ),
    },
  ],
};
