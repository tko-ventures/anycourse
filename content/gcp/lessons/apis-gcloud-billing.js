import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// The cast: clients on the left, Google Cloud API gateway / Service Usage in the middle,
// project resources & billing/alerts on the right.
const consoleUi = (o = {}) => box(76, 110, 'Cloud Console', { icon: 'globe', tone: 'slate', sub: 'browser UI', ...o });
const cli = (y = 225, o = {}) => box(76, y, 'gcloud CLI', { icon: 'code', tone: 'blue', sub: 'terminal', ...o });
const tf = (o = {}) => box(76, 340, 'Terraform', { icon: 'layers', tone: 'violet', sub: 'IaC', ...o });

const apiGw = (y = 225, o = {}) => box(282, y, 'API Gateway', { icon: 'filter', tone: 'blue', sub: '*.googleapis.com', ...o });
const runApi = (y = 165, o = {}) => box(610, y, 'Cloud Run API', { icon: 'service', tone: 'blue', sub: 'run.googleapis.com', ...o });
const sqlApi = (y = 285, o = {}) => box(610, y, 'Cloud SQL API', { icon: 'db', tone: 'violet', sub: 'sqladmin.googleapis.com', ...o });
const billingAcc = (x = 690, y = 230, o = {}) => box(x, y, 'Billing Account', { icon: 'card', tone: 'green', sub: 'pays invoice', ...o });

export default {
  id: 'apis-gcloud-billing',
  title: 'APIs, Quotas & Billing',
  summary: 'Every tool calls a Google API. How service enablement, project quotas and billing budgets protect you.',
  minutes: 10,
  level: 'beginner',
  metrics: [
    { key: 'apis', label: 'APIs enabled' },
    { key: 'quota', label: 'Quota used', unit: '%', better: 'lower' },
    { key: 'spend', label: 'Monthly spend', unit: '$', better: 'lower' },
    { key: 'billing', label: 'Spend guard' },
  ],
  legend: [
    ['http', 'API call'],
    ['ack', 'allowed'],
    ['metric', 'budget alert'],
    ['fail', 'blocked / spike'],
  ],
  goals: [
    { text: 'How Console, gcloud and Terraform all call the same Google Cloud APIs', step: 1 },
    { text: 'Why service APIs start disabled per project, and how Service Usage enables them', step: 3 },
    { text: 'The difference between adjustable quotas and fixed system limits', step: 5 },
    { text: 'How Cloud Billing Accounts and labels attribute spend across projects', step: 6 },
    { text: 'Why budgets notify without capping spend automatically, and what actually limits runaway cost', step: 9 },
  ],
  quiz: [
    {
      q: 'An engineer creates <code>checkout-prod</code> and immediately runs <code>gcloud run deploy</code>, which fails with API not enabled. Why?',
      options: [
        'Only Console clicks can deploy the first service in a project',
        'Service APIs start disabled per project until explicitly enabled',
        'gcloud CLI uses a different backend than Terraform and Console',
      ],
      answer: 1,
      why: 'Every tool calls the same <code>*.googleapis.com</code> endpoints, and new projects keep service APIs disabled by default until Service Usage turns them on.',
    },
    {
      q: 'A traffic burst hits a project’s regional Cloud Run instance ceiling and returns quota errors. What can Nimbus Shop change before the next sale?',
      options: [
        'Request an increase on the adjustable quota through Cloud Quotas',
        'Switch from Terraform to Console to bypass project quotas',
        'Ask support to raise fixed architectural system limits',
      ],
      answer: 0,
      why: 'Quotas are adjustable safety limits per project and region. Only fixed architectural system limits cannot be raised.',
    },
    {
      q: 'Nimbus Shop sets a $500 monthly budget on its Billing Account. A runaway retry loop sends spend to $840 over the weekend. Why did GCP keep running?',
      options: [
        'Budgets take up to seven days before evaluating usage',
        'Billing accounts ignore weekend usage until Monday morning',
        'Budgets only send notifications and do not cap spend automatically',
      ],
      answer: 2,
      why: 'Cloud Billing budgets emit alerts via email or Pub/Sub when thresholds cross. They never shut down production or disable billing on their own.',
    },
    {
      q: 'Which automated spend guardrail risks causing an immediate production outage if triggered directly on <code>checkout-prod</code>?',
      options: [
        'Capping regional Cloud Run instances tightly in a separate dev project',
        'Automatically unlinking the project’s Billing Account on a budget alert',
        'Routing budget threshold notifications into an on-call Slack channel',
      ],
      answer: 1,
      why: 'Unlinking billing shuts off every billed resource in that project immediately. Use tight quotas and human alerts for production instead.',
    },
  ],
  steps: [
    {
      short: 'Three tools',
      chapter: 'setup',
      title: 'Every client hits the same Google Cloud APIs',
      body: [
        'Whether an engineer clicks in Cloud Console, types <code>gcloud</code> commands or applies Terraform, nothing special happens under the hood.',
        'All three tools send authenticated REST or gRPC calls to <span class="term">Google Cloud APIs</span> under <code>*.googleapis.com</code>.',
      ],
      callout: { kind: 'tip', text: 'If you know the API name, you know what every client touches, what IAM checks and what audit logs record.' },
      metrics: { apis: 0, quota: 0, spend: 0, billing: 'none' },
      scene: scene(
        {
          consoleUi: consoleUi(),
          cli: cli(),
          tf: tf(),
          apiGw: apiGw(),
          proj: zone(610, 225, 336, 280, 'Project: checkout-prod', { tone: 'slate', sub: 'new project' }),
          runApi: runApi(165, { state: 'dim', sub: 'disabled' }),
          sqlApi: sqlApi(285, { state: 'dim', sub: 'disabled' }),
        },
        {
          c1: link('consoleUi', 'apiGw', { mid: 0.4 }),
          c2: link('cli', 'apiGw'),
          c3: link('tf', 'apiGw', { mid: 0.4 }),
          toProj: link('apiGw', 'proj', { style: 'dashed', label: 'HTTPS' }),
        },
        [
          { path: ['c1', 'toProj'], kind: 'http', rate: 0.5 },
          { path: ['c2', 'toProj'], kind: 'http', rate: 0.6 },
          { path: ['c3', 'toProj'], kind: 'http', rate: 0.5 },
        ],
      ),
    },
    {
      short: 'Disabled',
      chapter: 'problem',
      title: 'New projects reject deploys until APIs turn on',
      body: [
        'An engineer runs <code>gcloud run deploy</code> to ship Checkout in the new project. The call bounces right back with a clear refusal: API not enabled.',
        'Google Cloud disables almost every service API by default in fresh projects so unused services cannot be spun up by accident.',
      ],
      changes: [
        '− Cloud Console and Terraform hidden to focus on gcloud',
        '~ gcloud CLI attempts Cloud Run deploy',
        '~ API call rejected because run.googleapis.com is disabled',
      ],
      metrics: { apis: 0, quota: 0, spend: 0, billing: 'none' },
      scene: scene(
        {
          cli: cli(225, { tags: [tag('deploy rejected', 'red')] }),
          apiGw: apiGw(225),
          proj: zone(610, 225, 336, 280, 'Project: checkout-prod', { tone: 'red', sub: 'APIs off' }),
          runApi: runApi(165, { state: 'down', sub: 'run.googleapis.com' }),
          sqlApi: sqlApi(285, { state: 'dim', sub: 'sqladmin.googleapis.com' }),
        },
        {
          c2: link('cli', 'apiGw', { tone: 'red', label: 'deploy' }),
          toRun: link('apiGw', 'runApi', { style: 'fail', label: 'API off' }),
        },
        [{ path: ['c2', 'toRun'], kind: 'fail', rate: 1.0 }],
      ),
    },
    {
      short: 'Enable APIs',
      chapter: 'solution',
      title: 'Enable only what the project needs via Service Usage',
      body: [
        'Platform engineers enable <code>run.googleapis.com</code> and <code>sqladmin.googleapis.com</code> through <code>serviceusage.googleapis.com</code>.',
        'The deploy succeeds while other APIs stay switched off, shrinking the attack surface. Baseline traffic uses 18% of regional quota at about $120 a month, with no spend guard set yet.',
      ],
      callout: { kind: 'insight', text: 'Every disabled API is a whole class of cloud resources and accidental bills nobody can create in that project.' },
      changes: [
        '+ Service Usage enables run.googleapis.com and sqladmin.googleapis.com',
        '~ APIs enabled 0 → 2 · Quota used 0 → 18% · Monthly spend 0 → 120 $',
        '~ Spend guard none → no budget',
      ],
      metrics: { apis: { v: 2, tone: 'good' }, quota: { v: 18, tone: 'none' }, spend: { v: 120, tone: 'none' }, billing: 'no budget' },
      scene: scene(
        {
          cli: cli(225, { tags: [tag('deployed', 'green')] }),
          apiGw: apiGw(225, { label: 'Service Usage', sub: 'serviceusage API' }),
          proj: zone(610, 225, 336, 280, 'Project: checkout-prod', { tone: 'blue', sub: '2 APIs enabled' }),
          runApi: runApi(165, { tags: [tag('enabled', 'green')] }),
          sqlApi: sqlApi(285, { tags: [tag('enabled', 'green')] }),
        },
        {
          c2: link('cli', 'apiGw', { tone: 'blue', label: 'enable' }),
          toRun: link('apiGw', 'runApi', { tone: 'green', mid: 0.4 }),
          toSql: link('apiGw', 'sqlApi', { tone: 'violet', mid: 0.4 }),
        },
        [
          { path: ['c2', 'toRun'], kind: 'http', bounce: true, back: 'ack', rate: 0.8 },
          { path: ['c2', 'toSql'], kind: 'http', bounce: true, back: 'ack', rate: 0.5 },
        ],
      ),
    },
    {
      short: 'Quota hit',
      chapter: 'problem',
      title: 'A flash drop slams into a regional quota wall',
      body: [
        'A flash sale hits Nimbus Shop. Cloud Run scales up rapidly until it hits its regional instance quota and returns 429 (<code>QUOTA_EXCEEDED</code>).',
        'Google Cloud sets <span class="term">quotas</span> per project (often per region) to shield you from runaway scripts and Google’s shared capacity from spikes.',
      ],
      callout: { kind: 'warn', text: 'Default quotas on new projects are deliberately modest. Check regional vCPU and instance quotas before launch day.' },
      changes: ['~ Traffic spike hits Cloud Run quota ceiling (Quota used 18 → 100%)', '~ Monthly spend rises 120 → 280 $'],
      metrics: { apis: 2, quota: { v: 100, tone: 'bad' }, spend: { v: 280, tone: 'warn' }, billing: 'no budget' },
      scene: scene(
        {
          cli: cli(225, { label: 'Traffic spike', icon: 'users', tone: 'amber', sub: 'flash drop' }),
          apiGw: apiGw(225, { label: 'Cloud Quotas', sub: 'enforces limits' }),
          proj: zone(610, 225, 336, 280, 'Project: checkout-prod', { tone: 'red', sub: '100% quota' }),
          runApi: runApi(165, { state: 'hot', load: 1, tags: [tag('QUOTA_EXCEEDED', 'red')] }),
          sqlApi: sqlApi(285, { load: 0.6 }),
        },
        {
          c2: link('cli', 'apiGw', { tone: 'amber', label: 'burst' }),
          toRun: link('apiGw', 'runApi', { style: 'fail', label: '429' }),
          toSql: link('apiGw', 'sqlApi', { mid: 0.4 }),
        },
        [
          { path: ['c2', 'toRun'], kind: 'fail', rate: 1.8 },
          { path: ['c2', 'toSql'], kind: 'http', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'Quotas',
      chapter: 'technique',
      title: 'Adjustable quotas vs fixed system limits',
      body: [
        'Nimbus Shop opens <code>cloudquotas.googleapis.com</code> and requests a higher Cloud Run instance quota for Belgium. Approval raises the cap, dropping utilization to 45%.',
        'Distinguish quotas from <span class="term">system limits</span>: quotas rise on request, while system limits such as Cloud Run’s 32 MiB HTTP/1 payload cap stay fixed.',
      ],
      changes: ['+ Quotas vs System Limits panel compares adjustable and fixed caps', '~ Quota used 100 → 45%'],
      metrics: { apis: 2, quota: { v: 45, tone: 'good' }, spend: 280, billing: 'no budget' },
      scene: scene(
        {
          cli: cli(175, { sub: 'requests raise' }),
          apiGw: apiGw(175, { label: 'Cloud Quotas', tone: 'amber', sub: 'cloudquotas API' }),
          proj: zone(605, 175, 336, 260, 'Project: checkout-prod', { tone: 'blue', sub: 'raised quota' }),
          runApi: runApi(130, { x: 605, load: 0.45, tags: [tag('45% used', 'green')] }),
          sqlApi: sqlApi(252, { x: 605, load: 0.4 }),
          panel: panel(400, 405, 'Quotas vs System Limits', [
            '+ Quota          per-project rail, adjustable via request',
            '! System limit   fixed (32 MiB HTTP/1 cap, 60 min timeout)',
            '# Set modest quotas in dev so runaway loops stop early',
          ], { w: 480 }),
        },
        {
          q1: link('cli', 'apiGw', { tone: 'amber' }),
          q2: link('apiGw', 'runApi', { tone: 'amber', label: 'raise cap', mid: 0.35 }),
        },
        [{ path: ['q1', 'q2'], kind: 'http', bounce: true, back: 'ack', rate: 0.8 }],
      ),
    },
    {
      short: 'Billing link',
      chapter: 'technique',
      title: 'Projects link to a Billing Account and track labels',
      body: [
        'Paid Google Cloud services require an active <span class="term">Cloud Billing Account</span> attached via <code>cloudbilling.googleapis.com</code>. Many projects can share one company billing account.',
        'Teams attach <span class="term">labels</span>, key-value pairs such as <code>env=prod</code> and <code>team=checkout</code>, to attribute spend in billing reports. They also set a $500 monthly alert threshold.',
      ],
      changes: [
        '+ Billing Account ($500 alert) and Resource labels shown',
        '− gcloud CLI, Cloud Quotas and Quotas vs System Limits panel hidden',
        '~ Spend guard no budget → alerts',
      ],
      metrics: { apis: 2, quota: 45, spend: 280, billing: 'alerts' },
      scene: scene(
        {
          proj: zone(235, 230, 412, 260, 'Project: checkout-prod', { tone: 'blue', sub: 'env=prod · team=checkout' }),
          runApi: runApi(185, { x: 138, sub: 'billed usage' }),
          sqlApi: sqlApi(185, { x: 332, sub: 'billed usage' }),
          labels: panel(235, 305, 'Resource labels', ['  env   = prod', '  team  = checkout'], { w: 280 }),
          billingAcc: billingAcc(655, 230, { sub: 'cloudbilling.googleapis.com', tags: [tag('$500 alert', 'green')] }),
        },
        {
          bill: link('proj', 'billingAcc', { tone: 'green', label: 'usage meter' }),
        },
        [{ path: ['bill'], kind: 'metric', rate: 0.9 }],
      ),
    },
    {
      short: 'Overrun',
      chapter: 'problem',
      title: 'A retry bug blows past the $500 budget',
      body: [
        'Friday night, a broken worker enters an infinite retry loop against paid APIs. Spend crosses the $500 <span class="term">budget</span> (an alerting threshold, not a hard cap) at 2 AM.',
        'By Saturday morning, the bill hits $840 and keeps climbing. The engineer assumed a $500 budget would stop usage at $500.',
      ],
      callout: { kind: 'warn', text: 'Cloud Billing budgets are alerting thresholds, never hard spending caps.' },
      changes: ['~ Runaway retry loop spikes Monthly spend 280 → 840 $', '~ Spend exceeds $500 budget threshold · Spend guard alerts → alerted'],
      metrics: { apis: 2, quota: 45, spend: { v: 840, tone: 'bad' }, billing: { v: 'alerted', tone: 'bad' } },
      scene: scene(
        {
          proj: zone(235, 230, 412, 260, 'Project: checkout-prod', { tone: 'red', sub: 'retry loop burning $' }),
          runApi: runApi(185, { x: 138, state: 'hot', tags: [tag('infinite retries', 'red')] }),
          sqlApi: sqlApi(185, { x: 332, state: 'hot' }),
          labels: panel(235, 305, 'Weekend usage spike', ['! budget target   $500', '! current spend   $840 and rising'], { w: 290 }),
          billingAcc: billingAcc(655, 230, { tone: 'red', sub: 'still billing!', tags: [tag('$840 > $500', 'red')] }),
        },
        {
          bill: link('proj', 'billingAcc', { tone: 'red', label: '$$$ climbing' }),
        },
        [{ path: ['bill'], kind: 'fail', rate: 1.9 }],
      ),
    },
    {
      short: 'Notify only',
      chapter: 'insight',
      title: 'Budgets emit notifications, never hard cutoffs',
      body: [
        'Under <code>billingbudgets.googleapis.com</code>, budgets evaluate actual or forecasted spend and fire alerts at thresholds such as 50%, 90% and 100%.',
        'Alerts go to email or <code>pubsub.googleapis.com</code>, never stopping live workloads automatically.',
      ],
      callout: { kind: 'insight', text: 'Billing data arrives with a delay too, so even automated budget responses cannot act like an instant circuit breaker.' },
      changes: [
        '+ Billing Budget, FinOps Email and Pub/Sub Topic shown',
        '− Cloud SQL API, Billing Account and Weekend usage spike panel hidden',
        '~ Spend guard alerted → notify-only',
      ],
      metrics: { apis: 2, quota: 45, spend: 840, billing: 'notify-only' },
      scene: scene(
        {
          proj: zone(150, 225, 224, 220, 'Project', { tone: 'amber', sub: 'usage meter' }),
          runApi: runApi(225, { x: 150, sub: 'billed compute' }),
          budget: box(435, 225, 'Billing Budget', { icon: 'bell', tone: 'pink', sub: 'billingbudgets API', tags: [tag('50% · 90% · 100%', 'amber')] }),
          email: box(685, 145, 'FinOps Email', { icon: 'mail', tone: 'slate', sub: 'human alert' }),
          pubsub: box(685, 305, 'Pub/Sub Topic', { icon: 'layers', tone: 'green', sub: 'pubsub.googleapis.com' }),
        },
        {
          b1: link('proj', 'budget', { tone: 'amber', label: 'spend' }),
          b2: link('budget', 'email', { mid: 0.4, tone: 'pink', label: 'alert' }),
          b3: link('budget', 'pubsub', { mid: 0.4, tone: 'green', label: 'event' }),
        },
        [
          { path: ['b1', 'b2'], kind: 'metric', rate: 0.8 },
          { path: ['b1', 'b3'], kind: 'metric', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Guardrails',
      chapter: 'solution',
      title: 'Pair tight quotas with scoped budget alerts',
      body: [
        'Real spend protection layers tight dev quotas to cap runaway loops with Pub/Sub budget alerts that page on-call engineers.',
        'Never auto-unlink billing on production, because cutting billing shuts down live customer databases and endpoints at once.',
      ],
      callout: { kind: 'warn', text: 'Keep production guarded by tight quotas and on-call alerts; reserve automated billing shutoffs strictly for disposable sandboxes.' },
      changes: [
        '+ Budget & Quotas, Prod/Dev guardrails, On-call Slack and Safe cost checklist shown',
        '− Project, Cloud Run API, Billing Budget, FinOps Email and Pub/Sub Topic hidden',
        '~ Monthly spend 840 → 280 $ · Spend guard notify-only → quota + alerts',
      ],
      metrics: { apis: 2, quota: 45, spend: { v: 280, tone: 'good' }, billing: { v: 'quota + alerts', tone: 'good' } },
      scene: scene(
        {
          budget: box(145, 200, 'Budget & Quotas', { icon: 'shield', tone: 'amber', sub: 'layered guardrails' }),
          prodRule: box(445, 130, 'Prod: alert only', { icon: 'bell', tone: 'blue', sub: 'keep shop online', tags: [tag('safe for prod', 'green')] }),
          devRule: box(445, 275, 'Dev: tight quota', { icon: 'lock', tone: 'orange', sub: 'cap max instances', tags: [tag('stops runaway loop', 'green')] }),
          oncall: box(695, 130, 'On-call Slack', { icon: 'mail', tone: 'pink', sub: 'investigate' }),
          capped: panel(445, 405, 'Safe cost checklist', [
            '+ disable unused *.googleapis.com APIs',
            '+ cap dev quotas + attach billing labels',
            '! never auto-unlink prod Billing Account',
          ], { w: 460 }),
        },
        {
          g1: link('budget', 'prodRule', { mid: 0.4, tone: 'blue' }),
          g2: link('budget', 'devRule', { mid: 0.4, tone: 'orange' }),
          g3: link('prodRule', 'oncall', { tone: 'pink', label: 'Pub/Sub' }),
        },
        [
          { path: ['g1', 'g3'], kind: 'metric', rate: 0.8 },
          { path: ['g2'], kind: 'ack', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap',
      body: [
        `<ul class="takeaways">
          <li>Cloud Console, <code>gcloud</code> and Terraform all call the same <b>Google Cloud APIs</b> (<code>*.googleapis.com</code>).</li>
          <li>New projects start with service APIs disabled; turn on only what you use via <b>Service Usage</b>.</li>
          <li><b>Quotas</b> are adjustable project safety rails, while <b>system limits</b> are fixed architectural caps.</li>
          <li>Link projects to a <b>Cloud Billing Account</b> and attach <b>labels</b> to attribute costs by team and environment.</li>
          <li><b>Budgets</b> send email or Pub/Sub notifications only; pair tight quotas with alerts rather than auto-killing prod billing.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Principals, Roles & Policy Inheritance</b>. Who is allowed to call those APIs, and how IAM decides.' },
      metrics: { apis: 2, quota: 45, spend: { v: 280, tone: 'good' }, billing: { v: 'quota + alerts', tone: 'good' } },
      scene: scene(
        {
          budget: box(145, 200, 'Budget & Quotas', { icon: 'shield', tone: 'amber', sub: 'layered guardrails' }),
          prodRule: box(445, 130, 'Prod: alert only', { icon: 'bell', tone: 'blue', sub: 'keep shop online', tags: [tag('safe for prod', 'green')] }),
          devRule: box(445, 275, 'Dev: tight quota', { icon: 'lock', tone: 'orange', sub: 'cap max instances', tags: [tag('stops runaway loop', 'green')] }),
          oncall: box(695, 130, 'On-call Slack', { icon: 'mail', tone: 'pink', sub: 'investigate' }),
          capped: panel(445, 405, 'Safe cost checklist', [
            '+ disable unused *.googleapis.com APIs',
            '+ cap dev quotas + attach billing labels',
            '! never auto-unlink prod Billing Account',
          ], { w: 460 }),
        },
        {
          g1: link('budget', 'prodRule', { mid: 0.4, tone: 'blue' }),
          g2: link('budget', 'devRule', { mid: 0.4, tone: 'orange' }),
          g3: link('prodRule', 'oncall', { tone: 'pink', label: 'Pub/Sub' }),
        },
        [
          { path: ['g1', 'g3'], kind: 'metric', rate: 0.7 },
          { path: ['g2'], kind: 'ack', rate: 0.6 },
        ],
      ),
    },
  ],
};
