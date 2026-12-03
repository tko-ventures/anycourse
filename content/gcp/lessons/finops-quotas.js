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
    ['metric', 'billing / quota'],
    ['http', 'request / traffic'],
    ['ack', 'optimized / ok'],
    ['fail', '429 / blocked'],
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
      q: 'Nimbus Shop enables Detailed BigQuery Billing Export and adds <code>env=prod</code> and <code>team=checkout</code> labels in Terraform today, yet last month’s charges and shared NAT egress still lack team labels. Why?',
      options: [
        'Standard SQL queries hide label fields unless Pricing Export is also turned on',
        'Labels apply only from attachment onward, and shared egress carries no labels',
        'Terraform resource labels take a full 30-day billing cycle to reach BigQuery',
      ],
      answer: 1,
      why: 'Resource labels never backfill past usage rows, and shared infrastructure such as Cloud NAT, network egress, or billing credits carries no user resource labels. Use Detailed usage cost exports, <code>UNNEST(labels)</code>, and project or proportional rules for shared spend.',
    },
    {
      q: 'Nimbus Shop’s monthly bill spikes because <code>us-central1</code> Checkout queries <code>europe-west1</code> Cloud SQL while browsers pull uncached photos directly from Cloud Storage. What cuts spend fastest?',
      options: [
        'Buy a 3-year Compute flexible CUD to discount transatlantic SQL network traffic',
        'Enable Cloud Storage Autoclass so product photos shift into Nearline storage',
        'Co-locate compute with Cloud SQL and place Cloud CDN in front of the bucket',
      ],
      answer: 2,
      why: 'CUDs never cover network egress, and Autoclass keeps hot product photos in Standard storage. Moving Cloud Run into <code>europe-west1</code> removes cross-region SQL egress, while Cloud CDN cuts origin photo egress at edge PoPs.',
    },
    {
      q: 'How does a Spend-based Committed Use Discount (CUD) differ from a Resource-based CUD on Google Cloud?',
      options: [
        'Spend-based commits hourly dollars across flexible services; Resource-based locks VM specs',
        'Spend-based applies to Spot VMs and egress; Resource-based covers Cloud Run and Cloud SQL',
        'Spend-based locks one region and machine series; Resource-based shifts across regions freely',
      ],
      answer: 0,
      why: 'Spend-based CUDs commit an hourly dollar spend across services like Cloud Run, GKE, Compute Engine (Compute flexible CUDs), Cloud SQL, or Spanner. Resource-based CUDs lock regional Compute Engine vCPUs, RAM, or GPUs at deeper discounts, and neither covers Spot VMs.',
    },
    {
      q: 'Why should teams size 3-year CUD commitments to steady baseline usage (~65%) instead of 100% of Black Friday peak load?',
      options: [
        '3-year commitments automatically convert peak overages into Spot VMs at discount',
        'Billing accounts refund unused commitment hours whenever workloads scale back down',
        'Over-committing peaks locks in hourly charges for unused capacity all year long',
      ],
      answer: 2,
      why: 'You pay the committed hourly rate whether you consume that capacity or not. Sizing to the steady baseline captures about 46–55% off that slice on common 3-year CUDs, while peaks stay on-demand.',
    },
    {
      q: 'Nimbus Shop set a $10,000 Cloud Billing budget before Black Friday, yet Checkout still crashed with <code>429</code> quota errors at peak. Why did the budget not prevent the outage?',
      options: [
        'Budgets only block new API requests after spend stays over 100% for 24 hours',
        'Budgets notify on spend only; Cloud Quotas and Monitoring guard capacity limits',
        'Cloud Billing budgets throttle Cloud Run autoscaling down once spend passes 80%',
      ],
      answer: 1,
      why: 'Cloud Billing budgets only emit email or Pub/Sub alerts and never cap spend or monitor capacity. Preventing <code>429</code> outages requires Cloud Monitoring utilization alerts (80–90%) and proactive limit increases via <code>cloudquotas.googleapis.com</code>.',
    },
  ],
  steps: [
    {
      short: 'Bill shock',
      chapter: 'problem',
      title: 'A surprise month-end bill leaves teams guessing who spent what',
      body: [
        'In this example, Nimbus Shop’s monthly Cloud Billing (<code>cloudbilling.googleapis.com</code>) invoice jumps to $14,200, with 38% spent on network egress.',
        'Engineers with <code>roles/billing.viewer</code> see totals per project and service, yet shared unlabeled resources hide which team or workload drove the surge.',
      ],
      callout: { kind: 'warn', text: 'Viewing a single lump-sum invoice at month end leaves teams blind to daily cost spikes and shared waste.' },
      metrics: { spend: { v: 14200, tone: 'bad' }, egress: { v: 38, tone: 'bad' }, headroom: 45, discount: '0% on-demand' },
      scene: scene(
        {
          projs: box(96, 180, 'Shared Projects', { icon: 'layers', tone: 'slate', sub: 'nimbus-prod + dev' }),
          billing: billing(382, 180, { sub: 'roles/billing.viewer' }),
          invoice: box(678, 180, 'Month-End Bill', { icon: 'alert', tone: 'amber', sub: '$14,200 · 38% egress', tags: [tag('who spent it?', 'amber')] }),
          info: panel(400, 412, 'Opaque lump-sum billing view', [
            '! Compute + Storage + Network : $14,200 total (example)',
            '# zero team/env attribution -> every team points elsewhere',
          ], { w: 540 }),
        },
        {
          p2b: link('projs', 'billing', { label: 'raw SKUs' }),
          b2i: link('billing', 'invoice', { tone: 'amber', label: '$14,200!' }),
        },
        [
          { path: ['p2b', 'b2i'], kind: 'metric', rate: 1.0 },
        ],
      ),
    },
    {
      short: 'BQ Export',
      chapter: 'solution',
      title: 'BigQuery Billing Export and labels attribute monthly spend',
      body: [
        'Turn on <span class="term">BigQuery Billing Export</span> (<code>bigquery.googleapis.com</code>), selecting Detailed usage cost to stream per-resource SKUs into BigQuery.',
        'Require <span class="term">resource labels</span>, key-value pairs such as <code>env=prod</code> and <code>team=checkout</code>, to attribute spend from the day you attach them. Attach them in Terraform. Shared egress and credits carry no labels, so allocate them by project.',
      ],
      callout: { kind: 'tip', text: 'Detailed export adds resource IDs to Standard export, while Pricing export lists SKU rates. Labels only tag usage from attachment onward.' },
      changes: [
        '+ BigQuery Export and Team Breakdown',
        '− Shared Projects and Month-End Bill',
      ],
      metrics: { spend: 14200, egress: 38, headroom: 45, discount: '0% on-demand' },
      scene: scene(
        {
          billing: billing(104, 180, { sub: 'env + team labels' }),
          bq: bqExport(382, 180, { sub: 'Detailed usage export', tags: [tag('SQL ready', 'green')] }),
          teams: box(678, 180, 'Team Breakdown', { icon: 'table', tone: 'teal', sub: '58% prod · 22% dev · 20% BI', tags: [tag('attributed', 'green')] }),
          info: panel(400, 412, 'BigQuery Detailed Billing Export + UNNEST(labels)', [
            '+ SELECT l.value, SUM(cost) FROM export, UNNEST(labels) l',
            '> prod $8,236 (58%) | dev $3,100 (22%) | BI $2,864 (20%)',
          ], { w: 560 }),
        },
        {
          b2q: link('billing', 'bq', { tone: 'violet', label: 'usage SKUs' }),
          q2t: link('bq', 'teams', { tone: 'teal', label: 'by label' }),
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
        'Querying the export exposes three drains: $2,000/mo on idle dev VMs and unattached Persistent Disks. Uncached GCS product images also pull $1,800/mo straight to shoppers.',
        'Worse, Checkout in <code>us-central1</code> queries Cloud SQL in <code>europe-west1</code>, paying $3,600/mo in <span class="term">cross-region egress</span> (traffic leaving one region for another).',
      ],
      callout: { kind: 'warn', text: 'Detached Persistent Disks and reserved static IPs keep billing after the VM is gone. Disks created with the VM auto-delete by default.' },
      changes: [
        '+ Zombie Disks + VMs, US Checkout, EU Cloud SQL, Shoppers and GCS Images',
        '− Cloud Billing, BigQuery Export and Team Breakdown',
      ],
      metrics: { spend: { v: 14200, tone: 'bad' }, egress: { v: 38, tone: 'bad' }, headroom: 45, discount: '0% on-demand' },
      scene: scene(
        {
          zombies: box(112, 74, 'Zombie Disks + VMs', { icon: 'disk', tone: 'amber', sub: 'unattached · $2,000/mo', tags: [tag('idle 24/7', 'amber')] }),
          usRun: box(112, 176, 'US Checkout', { icon: 'service', tone: 'orange', sub: 'us-central1' }),
          euSql: box(652, 176, 'EU Cloud SQL', { icon: 'db', tone: 'violet', sub: 'europe-west1', tags: [tag('$3,600/mo egress', 'amber')] }),
          shoppers: box(112, 284, 'Shoppers', { icon: 'users', tone: 'slate', sub: 'direct GCS pulls' }),
          gcs: box(452, 284, 'GCS Images', { icon: 'disk', tone: 'teal', sub: 'uncached · $1,800/mo', tags: [tag('origin egress', 'amber')] }),
          info: panel(400, 414, 'Uncovering waste and 38% egress ($5,400/mo)', [
            '! unattached disks + 24/7 dev VMs  : $2,000 / mo wasted',
            '! us-central1 <-> europe-west1 SQL : $3,600 / mo egress',
            '! uncached GCS photos to browsers  : $1,800 / mo egress',
          ], { w: 560 }),
        },
        {
          u2e: link('usRun', 'euSql', { tone: 'amber', label: 'transatlantic SQL ($3,600)' }),
          g2s: link('gcs', 'shoppers', { fromSide: 'l', toSide: 'r', tone: 'amber', label: 'direct ($1,800)' }),
        },
        [
          { path: ['u2e'], kind: 'http', rate: 1.0 },
          { path: ['g2s'], kind: 'http', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Egress fix',
      chapter: 'solution',
      title: 'Prune idle disks, co-locate compute and cache via Cloud CDN',
      body: [
        'Delete unattached disks and auto-stop dev VMs nightly (-$2,000/mo). Moving Checkout into <code>europe-west1</code> beside Cloud SQL removes the $3,600/mo SQL egress. Same-region Cloud SQL egress is free.',
        'Placing Cloud CDN in front of GCS product images serves 90% from edge caches (-$1,300/mo). That leaves $500 of egress, 7% of the $7,300 bill.',
      ],
      callout: { kind: 'insight', text: 'Co-locating chatty compute and databases inside one region cuts network bills and query latency simultaneously.' },
      changes: [
        '+ Cloud CDN Edge, europe-west1 zone and EU Checkout',
        '− Zombie Disks + VMs and US Checkout',
        '~ Monthly spend 14200 → 7300 $ · Egress share 38 → 7%',
      ],
      metrics: { spend: { v: 7300, tone: 'good' }, egress: { v: 7, tone: 'good' }, headroom: 45, discount: '0% on-demand' },
      scene: scene(
        {
          shoppers: box(88, 134, 'Shoppers', { icon: 'users', tone: 'slate', sub: 'product photos' }),
          cdn: box(320, 134, 'Cloud CDN Edge', { icon: 'globe', tone: 'blue', sub: 'edge PoP cache', tags: [tag('90% cached', 'green')] }),
          euZone: zone(652, 184, 244, 248, 'europe-west1', { tone: 'blue', sub: 'co-located' }),
          euRun: box(652, 118, 'EU Checkout', { icon: 'service', tone: 'blue', sub: 'same region' }),
          euSql: box(652, 252, 'EU Cloud SQL', { icon: 'db', tone: 'violet', sub: 'same-region: free' }),
          gcs: box(320, 278, 'GCS Images', { icon: 'disk', tone: 'teal', sub: 'origin fill only' }),
          info: panel(400, 414, 'Waste & egress pruned (-$6,900/mo)', [
            '+ idle dev VMs/disks pruned (-$2,000) + co-located SQL (-$3,600)',
            '+ Cloud CDN offloads GCS (-$1,300) -> $500 egress (7% of $7,300)',
          ], { w: 580 }),
        },
        {
          s2c: link('shoppers', 'cdn', { tone: 'green', label: 'hit' }),
          c2g: link('cdn', 'gcs', { fromSide: 'b', toSide: 't', style: 'dashed', label: '10% fill' }),
          c2r: link('cdn', 'euRun', { fromSide: 'r', toSide: 'l', tone: 'blue', label: 'API' }),
          r2q: link('euRun', 'euSql', { fromSide: 'b', toSide: 't', tone: 'green', label: 'local', labelAt: 0.72 }),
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
        'Nimbus Shop still pays on-demand rates on $3,900/mo of steady compute and Cloud SQL. A <span class="term">Committed Use Discount</span> (CUD) trades 1-year or 3-year terms for lower hourly rates.',
        'Pick <span class="term">Spend-based CUDs</span> for flexible hourly spend (Compute flexible, Cloud SQL, Spanner) and <span class="term">Resource-based CUDs</span> for Compute Engine vCPUs, RAM, or GPUs. In this example, one-year rates cut spend to about $6,200/mo. The $500 egress is unchanged, so its share is 8%.',
      ],
      callout: { kind: 'tip', text: 'Compute flexible CUDs span regions: common series are 28%/46%, and request-based Cloud Run is 17%. Resource-based CUDs lock one region and series; most billing accounts share them across projects.' },
      changes: [
        '+ Steady Baseline, Spend-based CUDs and Resource-based CUDs',
        '− Shoppers, Cloud CDN Edge, europe-west1 zone, EU Checkout, EU Cloud SQL and GCS Images',
        '~ Monthly spend 7300 → 6200 $ · Egress share 7 → 8% · CUD coverage 0% on-demand → 1-yr CUDs',
      ],
      metrics: { spend: { v: 6200, tone: 'good' }, egress: { v: 8, tone: 'good' }, headroom: 45, discount: '1-yr CUDs' },
      scene: scene(
        {
          base: box(106, 180, 'Steady Baseline', { icon: 'service', tone: 'blue', sub: '65% ($3,900/mo)' }),
          spendCud: box(586, 110, 'Spend-based CUDs', { icon: 'card', tone: 'green', sub: 'common 28%/46% · SQL 25%/52%', tags: [tag('billing account', 'green')] }),
          resCud: box(586, 246, 'Resource-based CUDs', { icon: 'card', tone: 'orange', sub: 'up to 37% / 55%', tags: [tag('1 region + series', 'amber')] }),
          info: panel(400, 414, '1-yr vs 3-yr CUDs & billing scope', [
            '+ Flex common series 28%/46%; request-based Cloud Run stays 17%',
            '+ SQL spend CUD is regional (25%/52%); VM CUD up to 37%/55% (mem 70%)',
            '# Spend CUDs sit on the billing account; most accounts share VM CUDs',
          ], { w: 620 }),
        },
        {
          b2s: link('base', 'spendCud', { fromSide: 'r', toSide: 'l', fromShift: -10, mid: 0.4, tone: 'green', label: '1-yr $/hr', labelAt: 0.76 }),
          b2r: link('base', 'resCud', { fromSide: 'r', toSide: 'l', fromShift: 10, mid: 0.4, tone: 'orange', label: '1-yr VM', labelAt: 0.76 }),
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
        'Committing 100% of Black Friday peak volume to a 3-year CUD wastes money whenever traffic returns to normal.',
        'Locking 3-year CUDs on the 65% steady baseline ($3,900/mo on-demand) cuts spend to about $5,600/mo. Bursts still scale on-demand and Spot batch workers stay separate. The $500 egress is unchanged, so its share is 9%.',
      ],
      callout: { kind: 'warn', text: 'CUDs charge every committed hour even if a service retires, and Spot VMs (already up to 91% off) never receive CUD discounts.' },
      changes: [
        '+ Traffic Curve, 65% Baseline CUD and 35% Burst + Spot',
        '− Steady Baseline, Spend-based CUDs and Resource-based CUDs',
        '~ Monthly spend 6200 → 5600 $ · Egress share 8 → 9% · CUD coverage 1-yr CUDs → 65% baseline',
      ],
      metrics: { spend: { v: 5600, tone: 'good' }, egress: { v: 9, tone: 'good' }, headroom: 45, discount: { v: '65% baseline', tone: 'good' } },
      scene: scene(
        {
          traffic: box(106, 180, 'Traffic Curve', { icon: 'chart', tone: 'violet', sub: 'steady + burst + batch' }),
          cud: box(586, 110, '65% Baseline CUD', { icon: 'card', tone: 'green', sub: '3-yr lock · $5,600/mo', tags: [tag('sized to baseline', 'green')] }),
          ondemand: box(586, 246, '35% Burst + Spot', { icon: 'zap', tone: 'blue', sub: 'on-demand + Spot batch', tags: [tag('Spot skips CUDs', 'blue')] }),
          info: panel(400, 414, 'Baseline sizing vs peak trap & Spot VMs', [
            '+ 65% 3-yr CUD + 35% elastic : $5,600/mo steady mix',
            '! 100% peak CUD : pays for empty off-season capacity all year',
            '# Spot VMs already discount spare capacity and never use CUDs',
          ], { w: 580 }),
        },
        {
          t2c: link('traffic', 'cud', { fromSide: 'r', toSide: 'l', fromShift: -10, mid: 0.4, tone: 'green', label: 'steady 65%', labelAt: 0.76 }),
          t2o: link('traffic', 'ondemand', { fromSide: 'r', toSide: 'l', fromShift: 10, mid: 0.4, tone: 'blue', label: 'burst 35%', labelAt: 0.76 }),
        },
        [
          { path: ['t2c'], kind: 'ack', rate: 0.9 },
          { path: ['t2o'], kind: 'http', rate: 0.6 },
        ],
      ),
    },
    {
      short: '429 crash',
      chapter: 'problem',
      title: 'Black Friday bursts hit a regional quota ceiling with 429s',
      body: [
        'Black Friday brings a 4× surge (220% of Checkout’s old regional limit), hitting 0% quota headroom and returning <code>429</code> errors.',
        'Even with a Billing Budget (<code>billingbudgets.googleapis.com</code>) active, budgets notify on spend only and never prevent <code>429</code> crashes or cap spend.',
      ],
      callout: { kind: 'warn', text: 'Cloud Billing budgets emit alerts only; they never enforce spend cutoffs or warn before API quotas exhaust.' },
      changes: [
        '+ Black Friday Burst, Cloud Run API, Quota Ceiling and Billing Budget',
        '− Traffic Curve, 65% Baseline CUD and 35% Burst + Spot',
        '~ Quota headroom 45 → 0%',
      ],
      metrics: { spend: 5600, egress: 9, headroom: { v: 0, tone: 'bad' }, discount: '65% baseline' },
      scene: scene(
        {
          burst: box(106, 180, 'Black Friday Burst', { icon: 'users', tone: 'amber', sub: '4x surge (220% cap)' }),
          runApi: box(382, 180, 'Cloud Run API', { icon: 'service', tone: 'red', state: 'hot', load: 1.0, sub: '0% quota headroom!' }),
          wall: box(678, 110, 'Quota Ceiling', { icon: 'lock', tone: 'red', sub: 'HTTP 429 · no instance', tags: [tag('shoppers dropped', 'red')] }),
          budget: box(678, 246, 'Billing Budget', { icon: 'bell', tone: 'pink', sub: 'billingbudgets API', tags: [tag('notify only', 'amber')] }),
          info: panel(400, 414, 'Budgets vs Quotas gap', [
            '! regional capacity limit full -> 429 drops live orders',
            '# budgets emit spend alerts only, never guard capacity',
          ], { w: 550 }),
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
      short: 'Quotas',
      chapter: 'solution',
      title: 'Cloud Quotas and Monitoring alert on headroom before 429 crashes',
      body: [
        '<span class="term">Cloud Quotas</span> (<code>cloudquotas.googleapis.com</code>) tracks usage against adjustable project limits and manages increase requests. Adjustable <span class="term">allocation quotas</span> cap how many resources you can hold, such as instances or vCPUs. <span class="term">Rate quotas</span> cap calls per minute, per 100 seconds, or per day. Fixed system limits never move.',
        'Pair Cloud Quotas with Cloud Monitoring (<code>monitoring.googleapis.com</code>) alerts you set at 80–90% utilization. Raising prod limits 5× before Black Friday keeps 56% headroom at peak while tight dev quotas catch runaway loops.',
      ],
      callout: { kind: 'tip', text: 'Track quota ratios in Cloud Monitoring (Active Assist also flags ≥ 80% usage) so ceilings rise weeks before major sales.' },
      changes: [
        '+ Cloud Quotas and Cloud Monitoring',
        '− Black Friday Burst, Quota Ceiling and Billing Budget',
        '~ Cloud Run API raised 5x (44% used at peak · Quota headroom 0 → 56%)',
      ],
      metrics: { spend: 5600, egress: 9, headroom: { v: 56, tone: 'good' }, discount: '65% baseline' },
      scene: scene(
        {
          runApi: box(106, 180, 'Cloud Run API', { icon: 'service', tone: 'blue', load: 0.44, sub: '44% used · 5x cap', tags: [tag('56% headroom', 'green')] }),
          quotas: box(382, 180, 'Cloud Quotas', { icon: 'shield', tone: 'amber', sub: 'cloudquotas.googleapis.com', tags: [tag('allocation + rate', 'green')] }),
          alert: box(678, 180, 'Cloud Monitoring', { icon: 'bell', tone: 'pink', sub: 'you set 80–90%', tags: [tag('monitoring API', 'pink')] }),
          info: panel(400, 414, 'Quotas, Monitoring & system limits', [
            '+ Allocation (instances/vCPU) and rate quotas rise on request',
            '+ Alerts you set at 80-90%; tight dev caps catch loops',
            '! System limits (e.g. 32 MiB HTTP/1 payload) stay fixed',
          ], { w: 580 }),
        },
        {
          r2q: link('runApi', 'quotas', { tone: 'amber', label: '44% used' }),
          q2a: link('quotas', 'alert', { tone: 'pink', label: 'headroom ok' }),
        },
        [
          { path: ['r2q', 'q2a'], kind: 'metric', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'FinOps',
      chapter: 'technique',
      title: 'Combine billing exports, egress hygiene, CUDs and quotas',
      body: [
        'Run cost and capacity as one <span class="term">FinOps loop</span>: export labeled SKUs to BigQuery and prune idle or egress waste. Next, commit steady baselines with CUDs and watch Cloud Quotas headroom.',
        'Steady monthly spend drops to about $5,600 while Black Friday bursts scale cleanly on-demand without <code>429</code> surprises.',
      ],
      callout: { kind: 'insight', text: 'Cloud FinOps pairs architectural efficiency (co-location, CDN) with pricing locks (CUDs) and capacity safety rails (Quotas).' },
      changes: [
        '+ BigQuery Export, CDN + Co-Location, 65% Baseline CUD and Quotas + Budgets',
        '− Cloud Run API, Cloud Quotas and Cloud Monitoring',
      ],
      metrics: { spend: { v: 5600, tone: 'good' }, egress: { v: 9, tone: 'good' }, headroom: { v: 56, tone: 'good' }, discount: { v: '65% baseline', tone: 'good' } },
      scene: scene(
        {
          bq: bqExport(140, 104, { sub: 'Detailed + UNNEST(labels)' }),
          cdn: box(140, 236, 'CDN + Co-Location', { icon: 'globe', tone: 'blue', sub: '9% egress share' }),
          cud: box(640, 104, '65% Baseline CUD', { icon: 'card', tone: 'green', sub: '$5,600 / mo steady' }),
          qta: box(640, 236, 'Quotas + Budgets', { icon: 'bell', tone: 'pink', sub: '56% headroom + alerts' }),
          info: panel(400, 406, 'Four-pillar FinOps loop', [
            '+ Attribute : Detailed BigQuery Export + labels (+ shared rules)',
            '+ Optimize  : prune zombie disks + co-locate + Cloud CDN',
            '+ Commit    : 65% steady CUDs (Spot & bursts stay elastic)',
            '+ Guard     : Cloud Quotas + Monitoring (80-90%) + budgets',
          ], { w: 590 }),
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
          <li>Export Detailed SKUs to <b>BigQuery</b> (<code>bigquery.googleapis.com</code>) with <b>labels</b>; split shared egress by project.</li>
          <li>Delete zombie disks, stop dev VMs nightly, co-locate with Cloud SQL, and add <b>Cloud CDN</b>.</li>
          <li>Buy 1-yr or 3-yr <b>Spend-based</b> or <b>Resource-based CUDs</b> for ~65% baselines; keep bursts and Spot VMs elastic.</li>
          <li><b>Cloud Billing budgets</b> (<code>billingbudgets.googleapis.com</code>) notify only; they never cap spend or <code>429</code>s.</li>
          <li>Alert at 80–90% in <b>Cloud Monitoring</b> and raise <b>Cloud Quotas</b> (<code>cloudquotas.googleapis.com</code>) early.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Multi-Region & Disaster Recovery</b>. Balancing RPO, RTO, and cost from cold backups to active-active.' },
      metrics: { spend: { v: 5600, tone: 'good' }, egress: { v: 9, tone: 'good' }, headroom: { v: 56, tone: 'good' }, discount: { v: '65% baseline', tone: 'good' } },
      scene: scene(
        {
          bq: bqExport(140, 104, { sub: 'Detailed + UNNEST(labels)' }),
          cdn: box(140, 236, 'CDN + Co-Location', { icon: 'globe', tone: 'blue', sub: '9% egress share' }),
          cud: box(640, 104, '65% Baseline CUD', { icon: 'card', tone: 'green', sub: '$5,600 / mo steady' }),
          qta: box(640, 236, 'Quotas + Budgets', { icon: 'bell', tone: 'pink', sub: '56% headroom + alerts' }),
          info: panel(400, 406, 'Four-pillar FinOps loop', [
            '+ Attribute : Detailed BigQuery Export + labels (+ shared rules)',
            '+ Optimize  : prune zombie disks + co-locate + Cloud CDN',
            '+ Commit    : 65% steady CUDs (Spot & bursts stay elastic)',
            '+ Guard     : Cloud Quotas + Monitoring (80-90%) + budgets',
          ], { w: 590 }),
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
