import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// The cast: Global ALB on the left, EU & US Cloud Run in the middle, storage/DB on the right.
const alb = (x = 112, y = 180, o = {}) => box(x, y, 'Global External ALB', { icon: 'globe', tone: 'blue', sub: 'Anycast edge', ...o });
const euRun = (x = 368, y = 114, o = {}) => box(x, y, 'EU Cloud Run', { icon: 'service', tone: 'blue', sub: 'europe-west1', ...o });
const usRun = (x = 368, y = 246, o = {}) => box(x, y, 'US Cloud Run', { icon: 'service', tone: 'teal', sub: 'us-central1', ...o });

// Steps 9 and 10 share the tested failover game-day scene.
const gameDayScene = () =>
  scene(
    {
      drill: box(112, 106, 'Game-Day Drill', { icon: 'gear', tone: 'amber', sub: 'scheduled drain test' }),
      alb: alb(112, 246, { sub: 'shifts 100% to US' }),
      euRun: euRun(386, 106, { state: 'dim', sub: 'drained cleanly' }),
      usRun: usRun(386, 246, { sub: '100% load · quotas ok', tags: [tag('drill passed', 'green')] }),
      spanner: box(678, 176, 'Multi-Region Spanner', { icon: 'db', tone: 'violet', sub: 'RPO = 0 verified', tags: [tag('runbook ok', 'green')] }),
      info: panel(400, 412, 'Failover game-day checklist', [
        '+ drain primary region via ALB & verify secondary Cloud Quotas',
        '+ test backup restores, IAM bindings & Secret Manager access',
      ], { w: 580 }),
    },
    {
      d2e: link('drill', 'euRun', { tone: 'amber', label: 'drain test' }),
      a2u: link('alb', 'usRun', { tone: 'green', label: '100% shift' }),
      u2s: link('usRun', 'spanner', { fromSide: 'r', toSide: 'l', tone: 'violet', label: '0 RPO', mid: 0.45 }),
    },
    [
      { path: ['d2e'], kind: 'beat', rate: 0.6 },
      { path: ['a2u', 'u2s'], kind: 'http', bounce: true, back: 'ack', rate: 0.9 },
    ],
  );

export default {
  id: 'multi-region-dr',
  title: 'Multi-Region & Disaster Recovery',
  summary: 'Trade RPO, RTO, and cost across Cold Backup, Pilot Light, Warm Standby, Active-Active, and DR game days.',
  minutes: 11,
  level: 'advanced',
  metrics: [
    { key: 'rpo', label: 'RPO' },
    { key: 'rto', label: 'RTO' },
    { key: 'cost', label: 'Idle cost' },
    { key: 'tier', label: 'DR pattern' },
  ],
  legend: [
    ['http', 'shopper request'],
    ['ack', 'response / ok'],
    ['repl', 'replication / backup'],
    ['beat', 'probe / drain test'],
    ['fail', 'outage / severed'],
  ],
  goals: [
    { text: 'How RPO and RTO measure data loss and downtime during a region outage', step: 1 },
    { text: 'How Cold Backup & Restore keeps idle cost low at the price of hours RTO', step: 3 },
    { text: 'How Pilot Light and Warm Standby trade standby compute for faster RTO', step: 5 },
    { text: 'How Active-Active combines Global ALB, Spanner, and dual-region GCS', step: 6 },
    { text: 'Why async Cloud SQL failover risks data loss, split-brain, and residency clashes', step: 7 },
    { text: 'Why failover game days must verify secondary quotas, IAM, secrets, and restores', step: 9 },
  ],
  quiz: [
    {
      q: 'Nimbus Shop’s internal reporting tool tolerates 4 hours of downtime and 1 hour of data loss while demanding minimal idle spend. Which DR tier fits best?',
      options: [
        'Pilot Light keeping a live cross-region SQL replica running continuously',
        'Cold Backup & Restore copying hourly exports to a US Cloud Storage bucket',
        'Warm Standby running scaled-down containers and replicas hot all day',
      ],
      answer: 1,
      why: 'Cold Backup & Restore pays only for backup storage while keeping both standby compute and database instances off, fitting a 1-hour RPO and multi-hour RTO budget.',
    },
    {
      q: 'Fulfillment needs ~5-second RPO on its database, tolerates 10–15 minutes to recover, and wants zero idle Cloud Run spend overnight. Which tier fits?',
      options: [
        'Pilot Light with continuous DB replication and Cloud Run at min-instances = 0',
        'Cold Backup & Restore restoring hourly SQL exports into a newly built project',
        'Warm Standby keeping Cloud Run min-instances warm in us-central1 around the clock',
      ],
      answer: 0,
      why: 'Pilot Light keeps database replication alive for seconds RPO while Cloud Run stays at <code>min-instances = 0</code>. Warm Standby bills idle containers 24/7, and Cold Backup risks hourly data loss.',
    },
    {
      q: 'Active-Active Checkout uses Global ALB, <code>nam-eur-asia1</code> Cloud Spanner, and a <code>nam4</code> dual-region GCS bucket with Turbo replication. What holds during a sudden Belgium outage?',
      options: [
        'Both Spanner and dual-region GCS guarantee zero RPO via synchronous replication',
        'EU Checkout committed writes locally in Belgium before replicating across oceans',
        'Spanner keeps zero write RPO via US quorums, while GCS Turbo targets 15-minute RPO',
      ],
      answer: 2,
      why: 'In <code>nam-eur-asia1</code> the default leader is in Iowa, and you can move it only inside the US. Votes stay in North America, so EU writes cross the Atlantic and write RPO stays 0. Dual-region GCS gives <code>RTO = 0</code>, while Turbo replication targets a 15-minute RPO, never zero.',
    },
    {
      q: 'Why does promoting an async Cloud SQL cross-region replica during a sudden Belgium outage risk data loss and split-brain compared with Spanner?',
      options: [
        'Regional HA on a cross-region replica turns cross-ocean writes synchronous',
        'Unshipped WAL is lost on outage, and a healed old primary diverges if written to',
        'Promoting a replica pauses writes until the downed primary flushes its last WAL',
      ],
      answer: 1,
      why: 'Cross-region Cloud SQL replicas replicate asynchronously, so sudden primary loss drops tail WAL writes. When the old region heals, clients writing to it create split-brain unless it is fenced and retired.',
    },
    {
      q: 'During a real <code>europe-west1</code> outage, Global ALB shifts shoppers to <code>us-central1</code>, yet US Cloud Run fails to scale out and returns <code>429</code> errors. What step was skipped?',
      options: [
        'Lowering the Cloud DNS TTL so edge PoPs expire Belgium’s IP address faster',
        'Raising the Cloud Billing budget threshold in us-central1 so alerts stop',
        'Running failover game days to verify secondary Cloud Quotas headroom for 100% load',
      ],
      answer: 2,
      why: 'Anycast Global ALB never waits on DNS, and Billing budgets only send alerts without guarding capacity. Failover game days verify secondary-region Cloud Quotas can absorb 100% shifted traffic.',
    },
  ],
  steps: [
    {
      short: 'RPO & RTO',
      chapter: 'setup',
      title: 'Define RPO and RTO clocks before picking a DR architecture',
      body: [
        'Every disaster recovery plan trades cost against two clocks measured around a regional outage.',
        'From the Cloud SQL lesson, <b>RPO</b> (recovery point objective) sets acceptable data loss back to the last durable write. The <span class="term">RTO</span> (recovery time objective) sets how quickly service must resume.',
      ],
      callout: { kind: 'tip', text: 'Shrinking RPO and RTO toward zero increases replication traffic, standby compute, and cross-region egress spend rapidly.' },
      metrics: { rpo: 'defined', rto: 'defined', cost: 'baseline', tier: '1 region' },
      scene: scene(
        {
          lastByte: box(106, 180, 'Last Durable Sync', { icon: 'db', tone: 'green', sub: 'snapshot / WAL sync' }),
          outage: box(382, 180, 'Region Outage', { icon: 'alert', tone: 'red', sub: 't = disaster hits' }),
          restored: box(678, 180, 'Service Restored', { icon: 'service', tone: 'blue', sub: 'traffic healthy again' }),
          info: panel(400, 412, 'Two disaster recovery clocks', [
            '> RPO : max data loss window before outage (time)',
            '> RTO : max downtime window until recovery (time)',
          ], { w: 540 }),
        },
        {
          l2o: link('lastByte', 'outage', { tone: 'amber', label: 'RPO window' }),
          o2r: link('outage', 'restored', { tone: 'blue', label: 'RTO window' }),
        },
        [
          { path: ['l2o'], kind: 'repl', rate: 0.6 },
          { path: ['o2r'], kind: 'beat', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'Region down',
      chapter: 'problem',
      title: 'A full region outage takes single-region Checkout offline',
      body: [
        'Regional HA survives a single zone failure, yet an entire regional outage in <code>europe-west1</code> disables Checkout and Cloud SQL together.',
        'No second region is ready, so the Global External ALB returns HTTP 503 and pinned backups stay stranded.',
      ],
      callout: { kind: 'warn', text: 'Backups pinned to the same region as production cannot help if the entire region goes dark.' },
      changes: [
        '+ Global External ALB (HTTP 503), europe-west1 (OFFLINE) zone, EU Cloud Run, EU Cloud SQL and Single-region outage failure panel',
        '− Last Durable Sync, Region Outage, Service Restored and Two disaster recovery clocks panel removed',
        '~ RPO defined → hours lost! · RTO defined → unknown! · Idle cost baseline → $ · DR pattern 1 region → outage!',
      ],
      metrics: { rpo: { v: 'hours lost!', tone: 'bad' }, rto: { v: 'unknown!', tone: 'bad' }, cost: '$', tier: { v: 'outage!', tone: 'bad' } },
      scene: scene(
        {
          alb: alb(110, 180, { sub: 'no healthy target' }),
          euZone: zone(548, 180, 472, 224, 'europe-west1 (OFFLINE)', { tone: 'red', state: 'down', sub: 'no second region' }),
          euRun: euRun(396, 184, { state: 'down', tone: 'red', sub: 'region down' }),
          euSql: box(676, 184, 'EU Cloud SQL', { icon: 'db', tone: 'red', state: 'down', sub: 'backups stranded' }),
          info: panel(400, 412, 'Single-region outage failure', [
            '! full europe-west1 failure takes app + regional backups down',
            '# regional HA only protects inside one region',
          ], { w: 560 }),
        },
        {
          a2r: link('alb', 'euRun', { style: 'fail', label: '503', labelAt: 0.28 }),
          r2q: link('euRun', 'euSql', { style: 'fail', label: 'offline', labelAt: 0.28 }),
        },
        [
          { path: ['a2r'], kind: 'fail', rate: 1.0 },
        ],
      ),
    },
    {
      short: 'Cold backup',
      chapter: 'solution',
      title: 'Cold Backup ships exports cross-region for lowest idle cost',
      body: [
        '<span class="term">Cold Backup & Restore</span> stores periodic backups in another region while keeping standby compute and databases turned off until disaster strikes.',
        'Here, hourly SQL exports copy to Cloud Storage (<code>storage.googleapis.com</code>) in <code>us-central1</code>, about a one-hour RPO in this example. Idle cost stays near zero, though provisioning and restoring terabytes stretch RTO to 2–4 hours in this example.',
      ],
      callout: { kind: 'insight', text: 'Cold Backup fits batch or back-office systems where multi-hour recovery beats paying for standby compute.' },
      changes: [
        '+ US GCS Backups, US Compute (0) and Tier 1: Cold Backup & Restore panel',
        '− Global External ALB, europe-west1 (OFFLINE) zone and Single-region outage failure panel removed',
        '~ EU Cloud Run and EU Cloud SQL online in europe-west1 copying hourly exports to US',
        '~ RPO hours lost! → ~1 hour · RTO unknown! → 2–4 hours · Idle cost $ → $ (lowest) · DR pattern outage! → Cold Backup',
      ],
      metrics: { rpo: '~1 hour', rto: '2–4 hours', cost: { v: '$ (lowest)', tone: 'good' }, tier: 'Cold Backup' },
      scene: scene(
        {
          euRun: euRun(106, 98, { sub: 'serving live EU' }),
          euSql: box(106, 262, 'EU Cloud SQL', { icon: 'db', tone: 'violet', sub: 'hourly export' }),
          usGcs: box(656, 262, 'US GCS Backups', { icon: 'disk', tone: 'teal', sub: 'us-central1 bucket', tags: [tag('~1 h RPO', 'amber')] }),
          usCompute: box(656, 98, 'US Compute (0)', { icon: 'service', tone: 'slate', state: 'dim', sub: 'provision on DR' }),
          info: panel(400, 412, 'Tier 1: Cold Backup & Restore', [
            '+ idle cost : backup storage only (compute & standby DB off)',
            '! recovery  : deploy infra + restore dump → 2–4 h RTO',
          ], { w: 560 }),
        },
        {
          e2q: link('euRun', 'euSql', { fromSide: 'b', toSide: 't', tone: 'blue' }),
          s2b: link('euSql', 'usGcs', { tone: 'teal', label: 'hourly export' }),
          b2c: link('usGcs', 'usCompute', { fromSide: 't', toSide: 'b', style: 'dashed', label: 'restore on DR' }),
        },
        [
          { path: ['e2q'], kind: 'http', bounce: true, back: 'ack', rate: 0.7 },
          { path: ['s2b'], kind: 'repl', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Pilot light',
      chapter: 'technique',
      title: 'Pilot Light replicates data live with scale-to-zero compute',
      body: [
        '<span class="term">Pilot Light</span> keeps continuous data replication running in a second region while leaving stateless compute scaled to zero until failover.',
        'A Cloud SQL cross-region read replica in <code>us-central1</code> trails by ~5 s in this example. Meanwhile, Cloud Run (<code>run.googleapis.com</code>) stays at <code>min-instances = 0</code>, so promoting the replica and waking containers takes 10–15 minutes in this example.',
      ],
      callout: { kind: 'tip', text: 'Cloud Run scale-to-zero makes Pilot Light much cheaper than keeping idle standby VMs booted all year.' },
      changes: [
        '+ Global External ALB, US Read Replica, US Cloud Run (0) and Tier 2: Pilot Light panel',
        '− US GCS Backups, US Compute (0) and Tier 1: Cold Backup & Restore panel removed',
        '~ RPO ~1 hour → ~5 sec · RTO 2–4 hours → 10–15 min · Idle cost $ (lowest) → $$ (low) · DR pattern Cold Backup → Pilot Light',
      ],
      metrics: { rpo: { v: '~5 sec', tone: 'good' }, rto: '10–15 min', cost: '$$ (low)', tier: 'Pilot Light' },
      scene: scene(
        {
          alb: alb(112, 180, { sub: '100% EU · US ready' }),
          euRun: euRun(368, 114, { sub: '100% live traffic' }),
          euSql: box(678, 114, 'EU Primary DB', { icon: 'db', tone: 'violet', sub: 'europe-west1' }),
          usRun: usRun(368, 246, { state: 'dim', sub: 'min-instances = 0', tags: [tag('scale on failover', 'blue')] }),
          usDb: box(678, 246, 'US Read Replica', { icon: 'db', tone: 'violet', sub: 'async stream (~5 s)', tags: [tag('warm data', 'green')] }),
          info: panel(400, 412, 'Tier 2: Pilot Light', [
            '+ cross-region replica streams live → ~5 s RPO',
            '+ Cloud Run at min = 0 → promote DB + wake in 10–15 min',
          ], { w: 560 }),
        },
        {
          a2e: link('alb', 'euRun', { fromSide: 'r', toSide: 'l', fromShift: -10, mid: 0.4, tone: 'blue', label: '100%' }),
          a2u: link('alb', 'usRun', { fromSide: 'r', toSide: 'l', fromShift: 10, mid: 0.4, style: 'dashed', label: 'standby' }),
          e2q: link('euRun', 'euSql', { tone: 'violet', label: 'R/W' }),
          rep: link('euSql', 'usDb', { fromSide: 'b', toSide: 't', tone: 'teal', label: 'async ~5 s' }),
        },
        [
          { path: ['a2e', 'e2q'], kind: 'http', bounce: true, back: 'ack', rate: 0.8 },
          { path: ['rep'], kind: 'repl', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Warm DR',
      chapter: 'technique',
      title: 'Warm Standby keeps scaled-down live services hot for failover',
      body: [
        '<span class="term">Warm Standby</span> runs a scaled-down, live copy of the stack in a second region so containers and database pools stay warm.',
        'Here, <code>us-central1</code> keeps Cloud Run <code>min-instances ≥ 1</code> and a full-sized read replica answering synthetic read probes. On outage, ALB outlier detection shifts traffic while runbooks promote the replica, about 5 minutes in this example.',
      ],
      callout: { kind: 'insight', text: 'Warm Standby pays modest 24/7 compute to dodge cold-start storms. Unlike VMs, Cloud Run serverless NEGs are not load-balancer probed; this tier uses outlier detection.' },
      changes: [
        '+ Tier 3: Warm Standby panel',
        '− Tier 2: Pilot Light panel removed',
        '~ US Cloud Run keeps min-instances warm answering synthetic read probes',
        '~ RTO 10–15 min → ~5 min · Idle cost $$ (low) → $$$ (medium) · DR pattern Pilot Light → Warm Standby',
      ],
      metrics: { rpo: '~5 sec', rto: { v: '~5 min', tone: 'good' }, cost: '$$$ (medium)', tier: 'Warm Standby' },
      scene: scene(
        {
          alb: alb(112, 180, { sub: 'EU live · US probe' }),
          euRun: euRun(368, 114, { sub: 'live EU traffic' }),
          euSql: box(678, 114, 'EU Primary DB', { icon: 'db', tone: 'violet', sub: 'europe-west1' }),
          usRun: usRun(368, 246, { sub: 'min-instances ≥ 1', tags: [tag('~5 min failover', 'green')] }),
          usDb: box(678, 246, 'US Read Replica', { icon: 'db', tone: 'violet', sub: 'warm pool + reads' }),
          info: panel(400, 412, 'Tier 3: Warm Standby', [
            '+ warm containers (min ≥ 1) + DB pool handle probes',
            '+ ALB outlier detection shifts traffic; promote DB → ~5 min',
          ], { w: 560 }),
        },
        {
          a2e: link('alb', 'euRun', { fromSide: 'r', toSide: 'l', fromShift: -10, mid: 0.4, tone: 'blue', label: 'live' }),
          a2u: link('alb', 'usRun', { fromSide: 'r', toSide: 'l', fromShift: 10, mid: 0.4, tone: 'teal', label: 'probe' }),
          e2q: link('euRun', 'euSql', { tone: 'violet', label: 'R/W' }),
          u2q: link('usRun', 'usDb', { tone: 'teal', label: 'warm read' }),
          rep: link('euSql', 'usDb', { fromSide: 'b', toSide: 't', tone: 'teal', label: 'repl ~5 s' }),
        },
        [
          { path: ['a2e', 'e2q'], kind: 'http', bounce: true, back: 'ack', rate: 0.9 },
          { path: ['a2u', 'u2q'], kind: 'beat', rate: 0.6 },
          { path: ['rep'], kind: 'repl', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Active DR',
      chapter: 'solution',
      title: 'Active-Active serves global traffic with Cloud Spanner quorum',
      body: [
        'For tier-0 Checkout, <span class="term">Active-Active</span> runs full capacity in multiple regions that serve live traffic simultaneously behind Global External ALB.',
        'Cloud Spanner (<code>spanner.googleapis.com</code>) Paxos quorums give zero write RPO. In <code>nam-eur-asia1</code> the default leader is in Iowa, and you can move it inside the US, so EU writes still cross the Atlantic.',
        'In this example, Global External ALB outlier detection shifts a failed region in seconds.',
      ],
      callout: { kind: 'tip', text: 'A same-continent dual-region GCS bucket (like <code>nam4</code>) has RTO = 0; optional Turbo replication targets a 15-minute RPO, never zero.' },
      changes: [
        '+ Multi-Region Spanner, Dual-Region GCS and Tier 4: Active-Active Multi-Region panel',
        '− EU Primary DB, US Read Replica and Tier 3: Warm Standby panel removed',
        '~ RPO ~5 sec → 0 (Spanner) · RTO ~5 min → seconds · Idle cost $$$ (medium) → $$$$ (high) · DR pattern Warm Standby → Active-Active',
      ],
      metrics: { rpo: { v: '0 (Spanner)', tone: 'good' }, rto: { v: 'seconds', tone: 'good' }, cost: { v: '$$$$ (high)', tone: 'warn' }, tier: 'Active-Active' },
      scene: scene(
        {
          alb: alb(112, 180, { sub: 'EU → EU · US → US' }),
          euRun: euRun(368, 114, { sub: 'live EU · full cap', tags: [tag('active EU', 'green')] }),
          usRun: usRun(368, 246, { sub: 'live US · full cap', tags: [tag('active US', 'green')] }),
          spanner: box(678, 114, 'Spanner (nam-eur-asia1)', { icon: 'db', tone: 'violet', sub: 'Iowa default · RPO = 0', tags: [tag('spanner API', 'green')] }),
          dualGcs: box(678, 246, 'Dual-Region GCS (nam4)', { icon: 'disk', tone: 'teal', sub: 'RTO = 0 · Turbo 15m RPO' }),
          info: panel(400, 412, 'Tier 4: Active-Active Multi-Region', [
            '+ both regions serve live traffic → outlier detection in seconds',
            '+ default leader Iowa, movable in US; write RPO = 0',
            '+ Dual-Region GCS (same continent): Turbo targets 15 min RPO',
          ], { w: 580 }),
        },
        {
          a2e: link('alb', 'euRun', { fromSide: 'r', toSide: 'l', fromShift: -10, mid: 0.4, tone: 'blue', label: 'EU' }),
          a2u: link('alb', 'usRun', { fromSide: 'r', toSide: 'l', fromShift: 10, mid: 0.4, tone: 'teal', label: 'US' }),
          e2s: link('euRun', 'spanner', { fromSide: 'r', toSide: 'l', fromShift: -6, toShift: -6, tone: 'violet', label: 'to Iowa' }),
          u2s: link('usRun', 'spanner', { fromSide: 'r', toSide: 'l', fromShift: -8, toShift: 10, mid: 0.25, tone: 'violet', label: 'ACID' }),
          u2g: link('usRun', 'dualGcs', { fromSide: 'r', toSide: 'l', fromShift: 8, toShift: 8, tone: 'teal', label: 'objects', labelAt: 0.68 }),
        },
        [
          { path: ['a2e', 'e2s'], kind: 'http', bounce: true, back: 'ack', rate: 0.8 },
          { path: ['a2u', 'u2s'], kind: 'http', bounce: true, back: 'ack', rate: 0.8 },
          { path: ['u2g'], kind: 'repl', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'Async trap',
      chapter: 'tradeoff',
      title: 'Async Cloud SQL failover risks RPO loss and residency clashes',
      body: [
        'Cross-region Cloud SQL (<code>sqladmin.googleapis.com</code>) replicas replicate asynchronously, so an unplanned primary outage drops unshipped WAL writes (5 s in this example).',
        'Promoting the US replica takes minutes in this example via <code>promote-replica</code>. If the old primary later accepts writes, both sides diverge: <span class="term">split-brain</span>.',
      ],
      callout: { kind: 'warn', text: 'If EU data must stay in Europe, <code>constraints/gcp.resourceLocations</code> blocks US copies. Spanner’s Europe multi-region is <code>eur3</code>; dual-region GCS can use <code>eur4</code>.' },
      changes: [
        '+ EU SQL Primary, US Promoted Replica and Async SQL & residency tradeoffs panel',
        '− Global External ALB, EU Cloud Run, US Cloud Run, Spanner (nam-eur-asia1), Dual-Region GCS (nam4) and Active-Active panel removed',
        '~ RPO 0 (Spanner) → async > 0! · RTO seconds → ~5 min · Idle cost $$$$ (high) → $$$ (medium) · DR pattern Active-Active → async caveat',
      ],
      metrics: { rpo: { v: 'async > 0!', tone: 'bad' }, rto: '~5 min', cost: '$$$ (medium)', tier: 'async caveat' },
      scene: scene(
        {
          euSql: box(132, 180, 'EU SQL Primary', { icon: 'db', tone: 'red', state: 'down', sub: '5 s unshipped WAL!' }),
          usRep: box(656, 180, 'US Promoted Replica', { icon: 'db', tone: 'amber', sub: 'missing last 5 s txns!', tags: [tag('RPO > 0!', 'red')] }),
          info: panel(400, 412, 'Async Cloud SQL & residency tradeoffs', [
            '! async cross-region SQL replica → promote-replica loses tail WAL',
            '! fence and retire old primary to avoid split-brain on heal',
            '> enforce constraints/gcp.resourceLocations for EU residency',
          ], { w: 590 }),
        },
        {
          lag: link('euSql', 'usRep', { style: 'fail', label: 'async link cut (5 s WAL lost)', labelAt: 0.5 }),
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
        'Putting every service on Active-Active multiplies infrastructure, replication, and cross-region egress bills needlessly.',
        'Match each workload to its SLO: Cold Backup for admin reports, Pilot Light for Fulfillment, and Warm Standby for Storefront.',
        'Reserve Active-Active Cloud Spanner strictly for tier-0 Checkout payments. Aside from Spanner’s zero write RPO, the tier times are for this example.',
      ],
      callout: { kind: 'insight', text: 'Tiered DR concentrates expensive multi-region capacity on revenue-critical Checkout while keeping internal tools lean.' },
      changes: [
        '+ Admin Reports, Fulfillment, Storefront, Checkout, Cold Backup, Pilot Light, Warm Standby, Active-Active and Four DR tiers side by side panel',
        '− EU SQL Primary, US Promoted Replica and Async SQL & residency tradeoffs panel removed',
        '~ RPO async > 0! → per tier · RTO ~5 min → per tier · Idle cost $$$ (medium) → right-sized · DR pattern async caveat → tiered DR',
      ],
      metrics: { rpo: 'per tier', rto: 'per tier', cost: { v: 'right-sized', tone: 'good' }, tier: 'tiered DR' },
      scene: scene(
        {
          w1: box(112, 66, 'Admin Reports', { icon: 'table', tone: 'slate', h: 42 }),
          w2: box(112, 134, 'Fulfillment', { icon: 'truck', tone: 'teal', h: 42 }),
          w3: box(112, 202, 'Storefront', { icon: 'cart', tone: 'orange', h: 42 }),
          w4: box(112, 270, 'Checkout', { icon: 'service', tone: 'blue', h: 42 }),
          t1: box(656, 66, 'Cold Backup', { icon: 'disk', tone: 'slate', sub: 'RPO ~1 h · RTO 2–4 h · $' }),
          t2: box(656, 134, 'Pilot Light', { icon: 'zap', tone: 'teal', sub: 'RPO ~5 s · RTO 10–15 m · $$' }),
          t3: box(656, 202, 'Warm Standby', { icon: 'layers', tone: 'amber', sub: 'RPO ~5 s · RTO ~5 m · $$$' }),
          t4: box(656, 270, 'Active-Active', { icon: 'globe', tone: 'green', sub: 'RPO 0 · RTO secs · $$$$' }),
          info: panel(400, 412, 'Four DR tiers side by side', [
            '+ right-size per SLO : pay Active-Active only for Checkout',
            '+ Pilot Light + Cloud Run gives low RPO without idle compute',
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
        'Untested disaster plans fail during real outages from stale IAM bindings, un-replicated secrets, or exhausted secondary quotas.',
        'Schedule <span class="term">failover game days</span> to drain a live region deliberately, confirm Cloud Quotas headroom for 100% shifted load, and test restores. In this example that drain finishes in under 30 seconds.',
      ],
      callout: { kind: 'tip', text: 'Size secondary-region Cloud Quotas for 100% peak traffic ahead of time, or emergency failover hits immediate 429 limits.' },
      changes: [
        '+ Game-Day Drill, Global External ALB, EU Cloud Run, US Cloud Run, Multi-Region Spanner and Failover game-day checklist panel',
        '− Admin Reports, Fulfillment, Storefront, Checkout, Cold Backup, Pilot Light, Warm Standby, Active-Active and Four DR tiers side by side panel removed',
        '~ RPO per tier → 0 (verified) · RTO per tier → < 30 s drill · DR pattern tiered DR → game-day tested',
      ],
      metrics: { rpo: { v: '0 (verified)', tone: 'good' }, rto: { v: '< 30 s drill', tone: 'good' }, cost: 'right-sized', tier: 'game-day tested' },
      scene: gameDayScene(),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap',
      body: [
        `<ul class="takeaways">
          <li>Size DR tiers by <b>RPO</b> (data loss window) and <b>RTO</b> (recovery time) against idle cost.</li>
          <li><b>Cold Backup</b> cuts idle spend; <b>Pilot Light</b> pairs live DB replication with scale-to-zero Cloud Run.</li>
          <li><b>Warm Standby</b> cuts failover to minutes; <b>Active-Active</b> pairs Global ALB, Spanner (<code>RPO = 0</code>), and dual-region GCS (15m Turbo RPO).</li>
          <li>Async Cloud SQL replicas have <code>RPO &gt; 0</code> and risk <b>split-brain</b>; enforce residency via Org Policy.</li>
          <li>Run <b>failover game days</b> to verify secondary Cloud Quotas, IAM, secrets, and restores.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Design a Global E-Commerce Platform</b>. Putting edge networking, compute, databases, and events together.' },
      metrics: { rpo: { v: '0 (verified)', tone: 'good' }, rto: { v: '< 30 s drill', tone: 'good' }, cost: 'right-sized', tier: 'game-day tested' },
      scene: gameDayScene(),
    },
  ],
};
