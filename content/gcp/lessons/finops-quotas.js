import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// The cast: projects/workloads on left, Billing/CUDs/Quotas in center, BigQuery/Alerts on right.
const billing = (x = 382, y = 180, o = {}) => box(x, y, 'Cloud Billing', { icon: 'card', tone: 'green', sub: 'cloudbilling.googleapis.com', ...o });
const bqExport = (x = 678, y = 180, o = {}) => box(x, y, 'BigQuery Export', { icon: 'chart', tone: 'violet', sub: 'bigquery.googleapis.com', ...o });

export default {
  id: 'finops-quotas',
  title: 'Cost Control, CUDs & Quotas',
  summary: 'Attribute cloud bills in BigQuery, cut idle and egress waste, size CUDs, and guard peaks via Cloud Quotas.',
  minutes: 10,
  level: 'intermediate',
  metrics: [
    { key: 'spend', label: 'Monthly spend', unit: '$', better: 'lower' },
    { key: 'egress', label: 'Egress share', unit: '%', better: 'lower' },
    { key: 'headroom', label: 'Quota headroom', unit: '%', better: 'higher' },
    { key: 'discount', label: 'CUD coverage' },
  ],
  legend: [
    ['metric', 'billing / quota telemetry'],
    ['http', 'request / traffic'],
    ['ack', 'optimized / within cap'],
    ['denied', 'waste / budget alert'],
    ['fail', '429 quota wall'],
  ],
  goals: [
    { text: 'How BigQuery Billing Export and resource labels attribute monthly spend', step: 2 },
    { text: 'How zombie disks and cross-region egress drain monthly cloud budgets', step: 3 },
    { text: 'How co-locating workloads and Cloud CDN cut network egress share', step: 4 },
    { text: 'How Spend-based and Resource-based CUDs cover steady baseline traffic', step: 5 },
    { text: 'Why proactive Cloud Quotas headroom prevents 429 crashes when budgets only notify', step: 8 },
  ],
  quiz: [
    {
      q: 'Nimbus Shop’s monthly invoice spikes because <code>us-central1</code> Checkout queries <code>europe-west1</code> Cloud SQL while browsers pull uncached images directly from GCS. What cuts spend fastest?',
      options: [
        'Disable BigQuery Billing Export so SKU charges stop logging',
        'Ask billing viewers to refresh the invoice dashboard more often',
        'Co-locate compute with Cloud SQL and place Cloud CDN in front',
      ],
      answer: 2,
      why: 'Moving Cloud Run into the same region as Cloud SQL eliminates cross-region database egress, and Cloud CDN serves cached product images from edge PoPs instead of paying origin GCS egress.',
    },
    {
      q: 'How does a Spend-based Committed Use Discount (CUD) differ from a Resource-based CUD on Google Cloud?',
      options: [
        'Spend-based covers flexible Cloud Run spend; Resource-based commits VM specs',
        'Spend-based disables autoscaling during sales; Resource-based caps budgets',
        'Spend-based forces 3-year locks; Resource-based cancels automatically monthly',
      ],
      answer: 0,
      why: 'Spend-based CUDs commit an hourly dollar spend across flexible services like Cloud Run or Spanner, while Resource-based CUDs commit exact Compute Engine vCPU and RAM amounts.',
    },
    {
      q: 'Why should teams size 3-year CUD commitments to steady baseline usage (~65%) instead of 100% of Black Friday peak load?',
      options: [
        'Google Cloud rejects any CUD commitment covering more than 65% usage',
        'Over-committing peaks forces paying for unused capacity all year long',
        'Peaks covered by CUDs automatically trigger 429 Cloud Quotas errors',
      ],
      answer: 1,
      why: 'CUDs charge the committed hourly baseline whether you consume it or not. Sizing to steady baseline captures deep savings while letting seasonal spikes scale on-demand.',
    },
    {
      q: 'Nimbus Shop set a $10,000 Cloud Billing budget before Black Friday, yet Checkout still crashed with <code>429 QUOTA_EXCEEDED</code> at peak. Why did the budget not save them?',
      options: [
        'Budgets notify on spend only; Cloud Quotas guards capacity headroom',
        'Budgets take two full billing cycles before blocking API requests',
        'Cloud Billing budgets pause Cloud Run autoscaling right at 50% spend',
      ],
      answer: 0,
      why: 'Billing budgets only emit spend alerts via email or Pub/Sub. Preventing <code>429</code> outages requires monitoring utilization and requesting headroom via <code>cloudquotas.googleapis.com</code>.',
    },
  ],
  steps: [
    {
      short: 'Bill shock',
      chapter: 'problem',
      title: 'A surprise month-end bill leaves teams guessing who spent what',
      body: [
        'Nimbus Shop’s monthly invoice on Cloud Billing (<code>cloudbilling.googleapis.com</code>) jumps to $14,200, with 38% spent on network egress.',
        'Engineers holding <code>roles/billing.viewer</code> see the project total, yet unlabeled resources make it impossible to trace which team or service caused the surge.',
      ],
      callout: { kind: 'warn', text: 'Viewing a single lump-sum invoice at month end leaves teams blind to daily cost spikes and shared waste.' },
      metrics: { spend: { v: 14200, tone: 'bad' }, egress: { v: 38, tone: 'bad' }, headroom: 45, discount: '0% on-demand' },
      scene: scene(
        {
          projs: box(96, 180, 'Unlabeled Projects', { icon: 'layers', tone: 'slate', sub: 'nimbus-prod + dev' }),
          billing: billing(382, 180, { sub: 'roles/billing.viewer' }),
          invoice: box(678, 180, 'Month-End Bill', { icon: 'alert', tone: 'red', sub: '$14,200 · 38% egress', tags: [tag('who caused it?', 'red')] }),
          billPanel: panel(400, 412, 'Opaque lump-sum billing view', [
            '! Compute + Storage + Network : $14,200 total',
            '# zero team/env attribution -> every team points elsewhere',
          ], { w: 540 }),
        },
        {
          p2b: link('projs', 'billing', { label: 'raw SKUs' }),
          b2i: link('billing', 'invoice', { tone: 'red', label: '$14,200!' }),
        },
        [
          { path: ['p2b', 'b2i'], kind: 'denied', rate: 1.0 },
        ],
      ),
    },
    {
      short: 'BQ Export',
      chapter: 'solution',
      title: 'BigQuery Billing Export and labels attribute monthly spend',
      body: [
        'Turn on <span class="term">BigQuery Billing Export</span> (<code>bigquery.googleapis.com</code>) to stream hourly line-item SKU usage into a queryable warehouse table.',
        'Require <span class="term">resource labels</span> (<code>env=prod</code>, <code>team=checkout</code>) via Terraform so FinOps SQL attributes every dollar by team and environment.',
      ],
      callout: { kind: 'tip', text: 'Enforce mandatory labels early in IaC templates because labels only apply to billing rows from the day you attach them.' },
      changes: [
        '+ BigQuery Export, Team Breakdown and BigQuery SKU cost attribution panel',
        '− Unlabeled Projects, Month-End Bill and Opaque lump-sum billing view panel hidden',
        '~ CUD coverage 0% on-demand → attributed',
      ],
      metrics: { spend: 14200, egress: 38, headroom: 45, discount: 'attributed' },
      scene: scene(
        {
          billing: billing(104, 180, { sub: 'env + team labels' }),
          bq: bqExport(382, 180, { sub: 'hourly SKU export', tags: [tag('SQL ready', 'green')] }),
          teams: box(678, 180, 'Team Breakdown', { icon: 'table', tone: 'teal', sub: '58% checkout · 27% BI', tags: [tag('attributed', 'green')] }),
          attrPanel: panel(400, 412, 'BigQuery SKU cost attribution', [
            '+ SELECT labels.value AS team, SUM(cost) FROM billing_export',
            '> checkout (env=prod) : $8,236  | dev sandboxes : $3,100',
          ], { w: 560 }),
        },
        {
          b2q: link('billing', 'bq', { tone: 'violet', label: 'stream SKUs' }),
          q2t: link('bq', 'teams', { tone: 'teal', label: 'GROUP BY team' }),
        },
        [
          { path: ['b2q', 'q2t'], kind: 'metric', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Waste leak',
      chapter: 'problem',
      title: 'Zombie disks and cross-region egress drain the budget',
      body: [
        'Querying the export exposes two drains: idle dev VMs plus unattached Persistent Disks charging 24/7, and Checkout in <code>us-central1</code> querying Cloud SQL in <code>europe-west1</code>.',
        'Every database query pays <span class="term">cross-region egress</span> across the Atlantic, inflating network spend to 38% of the bill.',
      ],
      callout: { kind: 'warn', text: 'Deleting a Compute Engine VM leaves detached Persistent Disks and reserved external IPs billing unless auto-delete is set.' },
      changes: [
        '+ Zombie Dev Disks, US Checkout, EU Cloud SQL and Uncovering waste in BigQuery panel',
        '− Cloud Billing, BigQuery Export, Team Breakdown and BigQuery SKU cost attribution panel hidden',
      ],
      metrics: { spend: { v: 14200, tone: 'bad' }, egress: { v: 38, tone: 'bad' }, headroom: 45, discount: 'attributed' },
      scene: scene(
        {
          zombies: box(112, 114, 'Zombie Dev Disks', { icon: 'disk', tone: 'red', sub: 'unattached · $3,100/mo', tags: [tag('idle 24/7', 'red')] }),
          usRun: box(112, 246, 'US Checkout', { icon: 'service', tone: 'orange', sub: 'us-central1' }),
          euSql: box(678, 246, 'EU Cloud SQL', { icon: 'db', tone: 'violet', sub: 'europe-west1', tags: [tag('cross-ocean!', 'red')] }),
          wastePanel: panel(400, 412, 'Uncovering waste in BigQuery', [
            '! unattached disks + idle dev VMs : $3,100 / mo wasted',
            '! us-central1 <-> europe-west1 SQL : $5,400 / mo egress',
          ], { w: 560 }),
        },
        {
          u2e: link('usRun', 'euSql', { tone: 'red', label: 'transatlantic SQL egress (38%)' }),
        },
        [
          { path: ['u2e'], kind: 'denied', rate: 1.2 },
        ],
      ),
    },
    {
      short: 'Egress fix',
      chapter: 'solution',
      title: 'Prune idle disks, co-locate compute and cache via Cloud CDN',
      body: [
        'Delete unattached disks, auto-stop dev VMs nightly, and move Checkout into <code>europe-west1</code> alongside its Cloud SQL primary.',
        'Fronting GCS product images with <span class="term">Cloud CDN</span> serves hits from Google edge caches, cutting egress share from 38% to 9% and spend to $9,400.',
      ],
      callout: { kind: 'insight', text: 'Co-locating chatty compute and databases inside one region cuts network bills and query latency simultaneously.' },
      changes: [
        '+ Shoppers, Cloud CDN Edge, europe-west1 zone, EU Checkout, GCS Images and Waste & egress pruned panel',
        '− Zombie Dev Disks, US Checkout and Uncovering waste in BigQuery panel hidden',
        '~ Monthly spend 14200 → 9400 $ · Egress share 38 → 9%',
      ],
      metrics: { spend: { v: 9400, tone: 'good' }, egress: { v: 9, tone: 'good' }, headroom: 45, discount: 'attributed' },
      scene: scene(
        {
          shoppers: box(88, 134, 'Shoppers', { icon: 'users', tone: 'slate', sub: 'product photos' }),
          cdn: box(320, 134, 'Cloud CDN Edge', { icon: 'globe', tone: 'blue', sub: 'edge PoP cache', tags: [tag('90% cached', 'green')] }),
          euZone: zone(652, 194, 244, 232, 'europe-west1', { tone: 'blue', sub: 'co-located' }),
          euRun: box(652, 134, 'EU Checkout', { icon: 'service', tone: 'blue', sub: 'same region' }),
          euSql: box(652, 246, 'EU Cloud SQL', { icon: 'db', tone: 'violet', sub: 'zero egress fee' }),
          gcs: box(320, 278, 'GCS Images', { icon: 'disk', tone: 'teal', sub: 'origin fill only' }),
          fixPanel: panel(400, 412, 'Waste & egress pruned (-$4,800/mo)', [
            '+ deleted zombie disks + co-located Checkout & SQL',
            '+ Cloud CDN serves photos from edge -> egress 38% -> 9%',
          ], { w: 560 }),
        },
        {
          s2c: link('shoppers', 'cdn', { tone: 'green', label: 'hit' }),
          c2g: link('cdn', 'gcs', { fromSide: 'b', toSide: 't', style: 'dashed', label: 'rare fill' }),
          c2r: link('cdn', 'euRun', { tone: 'blue', label: 'API' }),
          r2q: link('euRun', 'euSql', { fromSide: 'b', toSide: 't', tone: 'green', label: 'local' }),
        },
        [
          { path: ['s2c', 'c2r'], kind: 'ack', rate: 0.8 },
          { path: ['r2q'], kind: 'ack', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'CUD types',
      chapter: 'technique',
      title: 'Committed Use Discounts cut 24/7 baseline compute spend',
      body: [
        'Nimbus Shop still pays full on-demand rates for steady 24/7 traffic. Purchasing a <span class="term">Committed Use Discount</span> (CUD) exchanges 1-year or 3-year commitments for steep discounts.',
        'Choose <span class="term">Spend-based CUDs</span> for flexible Cloud Run or Spanner dollar spend, and <span class="term">Resource-based CUDs</span> for predictable Compute Engine vCPU and RAM.',
      ],
      callout: { kind: 'tip', text: 'Spend-based CUDs let you shift regions or machine families freely, while Resource-based CUDs lock VM vCPU/RAM at deeper discounts.' },
      changes: [
        '+ Steady Workload, Spend-based CUD, Resource-based CUD and 1-yr vs 3-yr CUD comparison panel',
        '− Shoppers, Cloud CDN Edge, europe-west1 zone, EU Checkout, EU Cloud SQL, GCS Images and Waste & egress pruned panel hidden',
        '~ Monthly spend 9400 → 6900 $ · CUD coverage attributed → 1-yr CUDs',
      ],
      metrics: { spend: { v: 6900, tone: 'good' }, egress: 9, headroom: 45, discount: '1-yr CUDs' },
      scene: scene(
        {
          base: box(106, 180, 'Steady Workload', { icon: 'service', tone: 'blue', sub: '24/7 baseline' }),
          spendCud: box(586, 114, 'Spend-based CUD', { icon: 'card', tone: 'green', sub: 'Cloud Run / Spanner $/hr', tags: [tag('flexible', 'green')] }),
          resCud: box(586, 246, 'Resource-based CUD', { icon: 'card', tone: 'orange', sub: 'Compute VM vCPU + RAM', tags: [tag('deepest % off', 'amber')] }),
          cudPanel: panel(400, 412, '1-yr vs 3-yr CUD comparison', [
            '+ Spend-based    : commits $/hr across Run, GKE Autopilot, Spanner',
            '+ Resource-based : commits vCPU/RAM in a region (1-yr or 3-yr)',
          ], { w: 580 }),
        },
        {
          b2s: link('base', 'spendCud', { fromSide: 'r', toSide: 'l', fromShift: -10, mid: 0.4, tone: 'green', label: '1-yr commit' }),
          b2r: link('base', 'resCud', { fromSide: 'r', toSide: 'l', fromShift: 10, mid: 0.4, tone: 'orange', label: 'VM commit' }),
        },
        [
          { path: ['b2s'], kind: 'ack', rate: 0.8 },
          { path: ['b2r'], kind: 'ack', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Size CUDs',
      chapter: 'tradeoff',
      title: 'Cover steady baselines with CUDs so peaks scale on-demand',
      body: [
        'Committing 100% of Black Friday peak volume to a 3-year CUD wastes money whenever traffic drops back to normal.',
        'Size 3-year CUDs to cover ~65% of steady baseline load (dropping spend to $6,400/mo) and let unpredictable bursts scale elastically on-demand.',
      ],
      callout: { kind: 'warn', text: 'Over-committing a 3-year CUD locks in hourly charges even if a service scales down or gets retired.' },
      changes: [
        '+ Traffic Curve, 65% Baseline CUD, 35% On-Demand Peak and Baseline sizing vs peak trap panel',
        '− Steady Workload, Spend-based CUD, Resource-based CUD and 1-yr vs 3-yr CUD comparison panel hidden',
        '~ Monthly spend 6900 → 6400 $ · CUD coverage 1-yr CUDs → 65% baseline',
      ],
      metrics: { spend: { v: 6400, tone: 'good' }, egress: 9, headroom: 45, discount: { v: '65% baseline', tone: 'good' } },
      scene: scene(
        {
          traffic: box(106, 180, 'Traffic Curve', { icon: 'chart', tone: 'violet', sub: 'steady + seasonal burst' }),
          cud: box(586, 114, '65% Baseline CUD', { icon: 'card', tone: 'green', sub: '3-yr lock · always used', tags: [tag('no idle waste', 'green')] }),
          ondemand: box(586, 246, '35% On-Demand Peak', { icon: 'zap', tone: 'blue', sub: 'elastic flash sales', tags: [tag('pay per use', 'blue')] }),
          sizePanel: panel(400, 412, 'Baseline sizing vs peak trap', [
            '+ 65% CUD + 35% on-demand : $6,400/mo optimal mix',
            '! 100% 3-yr CUD peak lock : pays for empty off-season capacity',
          ], { w: 580 }),
        },
        {
          t2c: link('traffic', 'cud', { fromSide: 'r', toSide: 'l', fromShift: -10, mid: 0.4, tone: 'green', label: 'steady 65%' }),
          t2o: link('traffic', 'ondemand', { fromSide: 'r', toSide: 'l', fromShift: 10, mid: 0.4, tone: 'blue', label: 'burst 35%' }),
        },
        [
          { path: ['t2c'], kind: 'ack', rate: 0.9 },
          { path: ['t2o'], kind: 'http', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'Quota crash',
      chapter: 'problem',
      title: 'Black Friday bursts hit a regional quota ceiling with 429s',
      body: [
        'Black Friday arrives and Checkout surges past regional instance limits, hitting 0% quota headroom and returning <code>429</code> errors.',
        'Although a Billing Budget (<code>billingbudgets.googleapis.com</code>) was configured, budgets notify on spend only and neither prevent <code>429</code> crashes nor cap spend.',
      ],
      callout: { kind: 'warn', text: 'Cloud Billing budgets emit alerts only; they never enforce spend cutoffs or warn before API quotas exhaust.' },
      changes: [
        '+ Black Friday Burst, Cloud Run API, Quota Wall, Billing Budget and Budgets vs Quotas gap panel',
        '− Traffic Curve, 65% Baseline CUD, 35% On-Demand Peak and Baseline sizing vs peak trap panel hidden',
        '~ Quota headroom 45 → 0%',
      ],
      metrics: { spend: 6400, egress: 9, headroom: { v: 0, tone: 'bad' }, discount: '65% baseline' },
      scene: scene(
        {
          burst: box(112, 180, 'Black Friday Burst', { icon: 'users', tone: 'amber', sub: '4x shopper surge' }),
          runApi: box(382, 180, 'Cloud Run API', { icon: 'service', tone: 'red', state: 'hot', load: 1.0, sub: '0% quota headroom!' }),
          wall: box(678, 114, 'Quota Wall', { icon: 'lock', tone: 'red', state: 'down', sub: '429 QUOTA_EXCEEDED', tags: [tag('shoppers dropped', 'red')] }),
          budget: box(678, 246, 'Billing Budget', { icon: 'bell', tone: 'pink', sub: 'billingbudgets API', tags: [tag('notify only', 'amber')] }),
          qPanel: panel(400, 412, 'Budgets vs Quotas gap', [
            '! regional instance limit full -> 429 rejects live orders',
            '# budgets send spend alerts only, never monitor capacity',
          ], { w: 560 }),
        },
        {
          b2r: link('burst', 'runApi', { tone: 'amber', label: '4x traffic' }),
          r2w: link('runApi', 'wall', { fromSide: 'r', toSide: 'l', fromShift: -10, mid: 0.4, style: 'fail', label: '429 crash', labelAt: 0.72 }),
          r2b: link('runApi', 'budget', { fromSide: 'r', toSide: 'l', fromShift: 10, mid: 0.4, style: 'dashed', label: 'spend ping', labelAt: 0.72 }),
        },
        [
          { path: ['b2r', 'r2w'], kind: 'fail', rate: 1.3 },
        ],
      ),
    },
    {
      short: 'CloudQuotas',
      chapter: 'solution',
      title: 'Cloud Quotas alerts on headroom before 429 crashes hit',
      body: [
        'Enable <span class="term">Cloud Quotas</span> (<code>cloudquotas.googleapis.com</code>) alerts whenever project utilization exceeds 75% of any regional limit.',
        'Before big sales, engineers raise production ceilings proactively to maintain 55% headroom while keeping tight quotas in dev to catch runaway scripts early.',
      ],
      callout: { kind: 'tip', text: 'Track quota utilization metrics alongside SLOs so scaling limits get raised weeks before peak events.' },
      changes: [
        '+ Cloud Quotas, Headroom Alert and Proactive quota management panel',
        '− Black Friday Burst, Quota Wall, Billing Budget and Budgets vs Quotas gap panel hidden',
        '~ Cloud Run API recovers with 55% quota headroom',
        '~ Quota headroom 0 → 55%',
      ],
      metrics: { spend: 6400, egress: 9, headroom: { v: 55, tone: 'good' }, discount: '65% baseline' },
      scene: scene(
        {
          runApi: box(106, 180, 'Cloud Run API', { icon: 'service', tone: 'blue', load: 0.45, sub: '45% used · healthy', tags: [tag('55% headroom', 'green')] }),
          quotas: box(382, 180, 'Cloud Quotas', { icon: 'shield', tone: 'amber', sub: 'cloudquotas.googleapis.com', tags: [tag('raised pre-sale', 'green')] }),
          alert: box(678, 180, 'Headroom Alert', { icon: 'bell', tone: 'pink', sub: 'pages at > 75% used' }),
          cqPanel: panel(400, 412, 'Proactive quota management', [
            '+ prod : raised ceilings + alert at 75% -> 55% headroom',
            '+ dev  : tight quotas cap runaway test loops automatically',
          ], { w: 560 }),
        },
        {
          r2q: link('runApi', 'quotas', { tone: 'amber', label: '45% util' }),
          q2a: link('quotas', 'alert', { tone: 'pink', label: 'headroom ok' }),
        },
        [
          { path: ['r2q', 'q2a'], kind: 'metric', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'FinOps loop',
      chapter: 'technique',
      title: 'Combine billing exports, egress hygiene, CUDs and quotas',
      body: [
        'Run cost and capacity as one <span class="term">FinOps loop</span>: export labeled SKUs to BigQuery and prune idle or egress waste. Then cover baselines with CUDs and watch Cloud Quotas headroom.',
        'Cost stays predictable at $6,400/mo while Black Friday bursts scale cleanly without <code>429</code> surprises.',
      ],
      callout: { kind: 'insight', text: 'Cloud FinOps pairs architectural efficiency (co-location, CDN) with pricing locks (CUDs) and capacity safety rails (Quotas).' },
      changes: [
        '+ BigQuery Export, CDN + Co-Location, 65% Baseline CUD, Quotas + Budgets and Four-pillar FinOps loop panel',
        '− Cloud Run API, Cloud Quotas, Headroom Alert and Proactive quota management panel hidden',
      ],
      metrics: { spend: { v: 6400, tone: 'good' }, egress: { v: 9, tone: 'good' }, headroom: { v: 55, tone: 'good' }, discount: { v: '65% baseline', tone: 'good' } },
      scene: scene(
        {
          bq: bqExport(140, 114, { sub: 'labels + SKU query' }),
          cdn: box(140, 246, 'CDN + Co-Location', { icon: 'globe', tone: 'blue', sub: '9% egress share' }),
          cud: box(640, 114, '65% Baseline CUD', { icon: 'card', tone: 'green', sub: '$6,400 / mo target' }),
          qta: box(640, 246, 'Quotas + Budgets', { icon: 'bell', tone: 'pink', sub: '55% headroom + alerts' }),
          finPanel: panel(400, 412, 'Four-pillar FinOps loop', [
            '+ Attribute : BigQuery Billing Export + env/team labels',
            '+ Optimize  : prune zombie disks + co-locate + Cloud CDN',
            '+ Commit & Guard : 65% baseline CUDs + Cloud Quotas alerts',
          ], { w: 580 }),
        },
        {
          b2c: link('bq', 'cud', { fromSide: 'r', toSide: 'l', tone: 'green', label: 'size CUDs' }),
          n2q: link('cdn', 'qta', { fromSide: 'r', toSide: 'l', tone: 'pink', label: 'watch bursts' }),
        },
        [
          { path: ['b2c'], kind: 'ack', rate: 0.7 },
          { path: ['n2q'], kind: 'metric', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap',
      body: [
        `<ul class="takeaways">
          <li>Enable <b>BigQuery Billing Export</b> (<code>bigquery.googleapis.com</code>) and strict <b>resource labels</b> (<code>env</code>, <code>team</code>) to attribute spend.</li>
          <li>Prune idle VMs and unattached disks, co-locate compute with Cloud SQL, and add <b>Cloud CDN</b> to slash network egress.</li>
          <li>Buy 1-yr or 3-yr <b>Spend-based</b> or <b>Resource-based CUDs</b> for ~65% steady baseline load while letting peaks scale on-demand.</li>
          <li>Remember <b>Cloud Billing budgets</b> (<code>billingbudgets.googleapis.com</code>) notify only and never cap spend or stop <code>429</code> outages.</li>
          <li>Monitor utilization with <b>Cloud Quotas</b> (<code>cloudquotas.googleapis.com</code>) to keep peak headroom ready ahead of traffic bursts.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Multi-Region & Disaster Recovery</b>. Balancing RPO, RTO, and cost from cold backups to active-active.' },
      metrics: { spend: { v: 6400, tone: 'good' }, egress: { v: 9, tone: 'good' }, headroom: { v: 55, tone: 'good' }, discount: { v: '65% baseline', tone: 'good' } },
      scene: scene(
        {
          bq: bqExport(140, 114, { sub: 'labels + SKU query' }),
          cdn: box(140, 246, 'CDN + Co-Location', { icon: 'globe', tone: 'blue', sub: '9% egress share' }),
          cud: box(640, 114, '65% Baseline CUD', { icon: 'card', tone: 'green', sub: '$6,400 / mo target' }),
          qta: box(640, 246, 'Quotas + Budgets', { icon: 'bell', tone: 'pink', sub: '55% headroom + alerts' }),
          finPanel: panel(400, 412, 'Four-pillar FinOps loop', [
            '+ Attribute : BigQuery Billing Export + env/team labels',
            '+ Optimize  : prune zombie disks + co-locate + Cloud CDN',
            '+ Commit & Guard : 65% baseline CUDs + Cloud Quotas alerts',
          ], { w: 580 }),
        },
        {
          b2c: link('bq', 'cud', { fromSide: 'r', toSide: 'l', tone: 'green', label: 'size CUDs' }),
          n2q: link('cdn', 'qta', { fromSide: 'r', toSide: 'l', tone: 'pink', label: 'watch bursts' }),
        },
        [
          { path: ['b2c'], kind: 'ack', rate: 0.7 },
          { path: ['n2q'], kind: 'metric', rate: 0.7 },
        ],
      ),
    },
  ],
};
