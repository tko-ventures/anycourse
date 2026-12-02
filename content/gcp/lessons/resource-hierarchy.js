import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// The cast: developers/scripts on the left, the GCP resource hierarchy in the middle/right.
const dev = (y = 235, o = {}) => box(78, y, 'Dev engineer', { icon: 'user', tone: 'slate', sub: 'tests & scripts', ...o });
const admin = (y = 240, o = {}) => box(84, y, 'Platform admin', { icon: 'shield', tone: 'amber', sub: 'policies & billing', ...o });

const prodApi = (x = 415, y = 175, o = {}) => box(x, y, 'Prod Checkout', { icon: 'service', tone: 'blue', ...o });
const prodBucket = (x = 635, y = 175, o = {}) => box(x, y, 'Prod Invoices', { icon: 'disk', tone: 'teal', ...o });
const devApi = (x = 415, y = 305, o = {}) => box(x, y, 'Dev Test', { icon: 'code', tone: 'orange', ...o });

export default {
  id: 'resource-hierarchy',
  title: 'Organizations, Folders & Projects',
  summary: 'Every GCP resource lives in a project. Group projects in folders and an organization to isolate risk.',
  minutes: 10,
  level: 'beginner',
  metrics: [
    { key: 'projects', label: 'Projects' },
    { key: 'blast', label: 'Blast radius' },
    { key: 'sharedQuota', label: 'Shared quota' },
    { key: 'policyPts', label: 'Policy points', better: 'lower' },
  ],
  legend: [
    ['http', 'API call / traffic'],
    ['token', 'inherited policy'],
    ['fail', 'mistake / quota hit'],
  ],
  goals: [
    { text: 'Why every GCP resource belongs to a project, and what happens when dev shares prod’s project', step: 2 },
    { text: 'How separate projects isolate IAM, quotas, APIs and billing', step: 4 },
    { text: 'The difference between Project Name, Project ID and Project Number', step: 5 },
    { text: 'How Folders and an Organization enforce rules across dozens of projects', step: 8 },
    { text: 'How policy inheritance flows strictly downward from Org to Resource', step: 9 },
  ],
  checks: {
    ignore: ['changes-match-diff@step 5', 'changes-match-diff@step 6', 'changes-match-diff@step 9'],
  },
  quiz: [
    {
      q: 'Nimbus Shop puts dev and prod into one project. A dev load test sends 50,000 Compute API calls a minute. What happens to prod deployments?',
      options: [
        'Nothing: dev and prod apps get separate quotas by name',
        'Prod hits the same quota wall and starts getting throttled',
        'GCP moves dev workloads into a temporary project automatically',
      ],
      answer: 1,
      why: 'API quotas and rate limits are tracked per project, not per label or naming prefix. Exhausting an API quota in dev throttles production calls to that API in the same project.',
    },
    {
      q: 'A team wants to rename a project in Terraform without changing any IAM bindings or service endpoints. Which identifier can safely change?',
      options: [
        'Only the Project Name: ID and Number stay immutable',
        'Only the Project ID: the display name cannot be edited',
        'Both Project ID and Number update automatically together',
      ],
      answer: 0,
      why: 'The Project Name is just a mutable display label. The Project ID and system-generated Project Number are permanent once created.',
    },
    {
      q: 'An Organization Policy at the <code>Production</code> folder bans external VM IPs. Someone creates a new project inside that folder. What does it get?',
      options: [
        'Default allow rules until an admin copies policies into it',
        'An error unless the developer creates a billing account first',
        'The ban automatically, because policies inherit downward',
      ],
      answer: 2,
      why: 'Policy inheritance flows downward from Organization → Folder → Project → Resource. New projects inside a folder inherit its rules immediately.',
    },
    {
      q: 'A contractor creates a project using a personal Gmail account outside Nimbus Shop’s Organization, then leaves the company. What is the risk?',
      options: [
        'The project belongs to no Organization, so corporate admins cannot govern it',
        'No risk: Google moves personal projects into your Org automatically',
        'Personal projects can never enable billing or store customer data',
      ],
      answer: 0,
      why: 'Without an Organization root tied to Google Workspace or Cloud Identity, projects are owned by individual creators and sit outside central policies.',
    },
  ],
  steps: [
    {
      short: 'One project',
      chapter: 'setup',
      title: 'Every resource must live in a project',
      body: [
        'In Google Cloud, a server, database or bucket cannot float on its own. Every resource belongs to exactly one <span class="term">project</span>, the fundamental unit of ownership and billing.',
        'To move fast, Nimbus Shop launches a single project called <code>nimbus-all</code> and puts production Checkout, Invoice storage and Dev tests inside it.',
      ],
      callout: { kind: 'tip', text: 'Even a personal sandbox on Google Cloud creates a project first. Nothing runs outside one.' },
      metrics: { projects: 1, blast: 'all envs', sharedQuota: 'yes', policyPts: 1 },
      scene: scene(
        {
          dev: dev(240),
          proj: zone(525, 235, 450, 260, 'Project: nimbus-all', { tone: 'slate', sub: 'dev + prod mixed' }),
          prodApi: prodApi(415, 175, { sub: 'prod service' }),
          prodBucket: prodBucket(635, 175, { sub: 'prod bucket' }),
          devApi: devApi(415, 305, { sub: 'dev tests' }),
        },
        {
          d1: link('dev', 'devApi', { tone: 'orange', label: 'test traffic' }),
          p1: link('prodApi', 'prodBucket', { label: 'save PDF' }),
        },
        [
          { path: ['d1'], kind: 'http', rate: 0.8 },
          { path: ['p1'], kind: 'http', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Quota crash',
      chapter: 'problem',
      title: 'A dev load test starves production quota',
      body: [
        'An engineer runs a heavy load test against Dev, hammering Google Cloud APIs inside <code>nimbus-all</code>.',
        'Quotas belong to the project, not to individual services inside it. The dev test hits the project ceiling and blocks production saves and deployments too.',
      ],
      callout: { kind: 'warn', text: 'Services in the same project share one pool of API limits, rate quotas and billing alerts.' },
      changes: ['~ Dev test floods shared project API quota', '~ Prod Checkout throttled by shared limit', '~ Shared quota yes → exhausted'],
      metrics: { projects: 1, blast: 'all envs', sharedQuota: { v: 'exhausted', tone: 'bad' }, policyPts: 1 },
      scene: scene(
        {
          dev: dev(240, { tags: [tag('10× load test', 'red')] }),
          proj: zone(525, 235, 450, 260, 'Project: nimbus-all', { tone: 'red', sub: 'quota exhausted' }),
          prodApi: prodApi(415, 175, { state: 'hot', tags: [tag('throttled', 'red')] }),
          prodBucket: prodBucket(635, 175),
          devApi: devApi(415, 305, { state: 'hot', load: 1 }),
        },
        {
          d1: link('dev', 'devApi', { tone: 'red', label: 'flood' }),
          p1: link('prodApi', 'prodBucket', { style: 'fail', label: '429' }),
        },
        [
          { path: ['d1'], kind: 'fail', rate: 2.2 },
          { path: ['p1'], kind: 'fail', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Blast radius',
      chapter: 'problem',
      title: 'One cleanup script deletes prod data',
      body: [
        'Next, a developer holding editor access on <code>nimbus-all</code> runs a script that strips old buckets.',
        'Because IAM permissions on a project reach every resource inside it, the script deletes <code>Prod Invoices</code>. Sharing one <span class="term">blast radius</span>, the scope a single mistake can reach, lets dev errors wipe customer data.',
      ],
      callout: { kind: 'warn', text: 'A single project gives you a single failure boundary: access granted for dev work can touch production.' },
      changes: ['− Prod Invoices deleted by dev cleanup script', '~ Shared quota recovers, blast radius remains all envs'],
      metrics: { projects: 1, blast: { v: 'all envs', tone: 'bad' }, sharedQuota: 'yes', policyPts: 1 },
      scene: scene(
        {
          dev: dev(240, { tags: [tag('editor on project', 'red')] }),
          proj: zone(525, 235, 450, 260, 'Project: nimbus-all', { tone: 'red', sub: 'no isolation' }),
          prodApi: prodApi(415, 175),
          prodBucket: prodBucket(635, 175, { state: 'down', tags: [tag('deleted!', 'red')] }),
          devApi: devApi(415, 305),
        },
        {
          d1: link('dev', 'devApi', { tone: 'orange' }),
          oops: link('dev', 'prodBucket', { style: 'fail', label: 'rm bucket', fromSide: 'r', toSide: 'b' }),
        },
        [{ path: ['oops'], kind: 'fail', rate: 1.0 }],
      ),
    },
    {
      short: 'Projects',
      chapter: 'solution',
      title: 'Separate environments into their own projects',
      body: [
        'Nimbus Shop splits into three projects: <code>nimbus-prod</code>, <code>nimbus-dev</code> and <code>nimbus-analytics</code>.',
        'Each project now acts as a hard wall for IAM, APIs, quotas and cost tracking. Dev scripts have zero permissions inside <code>nimbus-prod</code>, so production stays untouched.',
      ],
      callout: { kind: 'insight', text: 'In GCP, projects are hard isolation boundaries, not cosmetic groups. Give each environment and team boundary its own project.' },
      changes: ['+ Split into nimbus-prod, nimbus-dev and nimbus-analytics', '− Project: nimbus-all retired', '~ Projects 1 → 3 · Blast radius all envs → per env', '~ Shared quota yes → isolated', '~ Policy points 1 → 3'],
      metrics: { projects: { v: 3, tone: 'good' }, blast: { v: 'per env', tone: 'good' }, sharedQuota: { v: 'isolated', tone: 'good' }, policyPts: { v: 3, tone: 'warn' } },
      scene: scene(
        {
          dev: dev(355),
          pProd: zone(505, 130, 500, 142, 'Project: nimbus-prod', { tone: 'blue', sub: 'prod IAM & quota' }),
          prodApi: prodApi(385, 142, { sub: 'prod service' }),
          prodBucket: prodBucket(620, 142, { sub: 'prod bucket', tags: [tag('protected', 'green')] }),
          pDev: zone(365, 355, 224, 142, 'Project: nimbus-dev', { tone: 'orange', sub: 'sandbox' }),
          devApi: devApi(365, 368, { sub: 'dev tests' }),
          pAna: zone(640, 355, 270, 142, 'Project: nimbus-analytics', { tone: 'violet', sub: 'BI team' }),
          anaBq: box(640, 368, 'Warehouse', { icon: 'chart', tone: 'violet' }),
        },
        {
          d1: link('dev', 'devApi', { tone: 'orange' }),
          p1: link('prodApi', 'prodBucket', { tone: 'teal', label: 'save PDF' }),
        },
        [
          { path: ['d1'], kind: 'http', rate: 1.0 },
          { path: ['p1'], kind: 'http', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Three IDs',
      chapter: 'technique',
      title: 'Every project has a Name, ID and Number',
      body: [
        'Zoom into <code>nimbus-prod</code> to inspect the three identifiers Google Cloud assigns every project.',
        'The <span class="term">Project Name</span> is a mutable display label. The <span class="term">Project ID</span> is a globally unique, immutable string for CLI flags and URLs. The <span class="term">Project Number</span> is a permanent system integer used in internal service identities.',
      ],
      callout: { kind: 'tip', text: 'Only the human-friendly <b>Project Name</b> can change later. Pick clear, durable Project IDs from day one.' },
      changes: ['+ Three project identifiers panel', '~ Zoom in on nimbus-prod', '− Dev and Analytics views hidden'],
      metrics: { projects: 3, blast: 'per env', sharedQuota: 'isolated', policyPts: 3 },
      scene: scene(
        {
          pProd: zone(400, 175, 520, 170, 'Project: nimbus-prod', { tone: 'blue', sub: 'identifiers' }),
          prodApi: prodApi(270, 185, { sub: 'uses Project ID' }),
          prodBucket: prodBucket(530, 185, { sub: 'global bucket host' }),
          ids: panel(400, 375, 'Three project identifiers', [
            '+ Name     Nimbus Production     (mutable label)',
            '> ID       nimbus-prod-4821      (global, immutable)',
            '# Number   904182735102          (system numeric ID)',
          ], { w: 460 }),
        },
        { p1: link('prodApi', 'prodBucket', { tone: 'teal', label: 'save PDF' }) },
        [{ path: ['p1'], kind: 'http', rate: 0.8 }],
      ),
    },
    {
      short: 'Sprawl',
      chapter: 'problem',
      title: 'Nine projects drift without a shared layer',
      body: [
        'Nimbus Shop grows to three teams across dev, staging and prod: nine separate projects. Now security rules must be copied onto every single one.',
        'A platform admin updates eight projects and misses the ninth. Without a shared parent layer, <span class="term">policy drift</span> happens as duplicated rules fall out of sync.',
      ],
      changes: ['− nimbus-prod view and Identifiers panel closed', '+ Platform admin manages policies across 9 projects', '~ Projects 3 → 9 · Policy points 3 → 9'],
      metrics: { projects: 9, blast: 'per env', sharedQuota: 'isolated', policyPts: { v: 9, tone: 'bad' } },
      scene: scene(
        {
          admin: admin(240),
          p1: box(370, 110, 'checkout-prod', { icon: 'service', tone: 'blue', w: 180, tags: [tag('policy v2', 'green')] }),
          p2: box(370, 240, 'billing-prod', { icon: 'card', tone: 'green', w: 180, tags: [tag('policy v2', 'green')] }),
          p3: box(370, 370, 'analytics-prod', { icon: 'chart', tone: 'violet', w: 180, tags: [tag('stale v1!', 'red')] }),
          p4: box(630, 110, 'checkout-dev', { icon: 'code', tone: 'orange', w: 196, tags: [tag('policy v2', 'green')] }),
          p5: box(630, 240, 'billing-dev', { icon: 'code', tone: 'orange', w: 196, tags: [tag('policy v2', 'green')] }),
          p6: box(630, 370, 'analytics-dev', { icon: 'code', tone: 'orange', w: 196, sub: '+ 3 staging projects', tags: [tag('copied 8×', 'amber')] }),
        },
        {
          a1: link('admin', 'p1', { fromShift: -10, mid: 0.3, tone: 'amber' }),
          a2: link('admin', 'p2', { tone: 'amber' }),
          a3: link('admin', 'p3', { fromShift: 10, style: 'fail', label: 'missed!' }),
        },
        [
          { path: ['a1'], kind: 'token', rate: 0.7 },
          { path: ['a2'], kind: 'token', rate: 0.7 },
          { path: ['a3'], kind: 'fail', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Folders',
      chapter: 'solution',
      title: 'Folders group projects by lifecycle or team',
      body: [
        'Nimbus Shop groups projects under <span class="term">Folders</span>, hierarchy containers for environments or teams such as <code>Production</code> and <code>Non-Prod</code>.',
        'Folders can even nest inside folders. Now one rule placed on <code>Production</code> applies to every production project below it, cutting manual drift.',
      ],
      changes: ['+ Production and Non-Prod folders group all 9 projects', '− analytics-prod and billing-dev collapsed into folder summary', '~ Policy points 9 → 2'],
      metrics: { projects: 9, blast: 'per env', sharedQuota: 'isolated', policyPts: 2 },
      scene: scene(
        {
          admin: admin(240),
          fProd: zone(505, 130, 440, 170, 'Folder: Production', { tone: 'blue', sub: 'strict rules' }),
          p1: box(395, 145, 'checkout-prod', { icon: 'service', tone: 'blue', w: 168 }),
          p2: box(615, 145, 'billing-prod', { icon: 'card', tone: 'green', w: 168, sub: '+ 1 more prod' }),
          fDev: zone(505, 345, 440, 170, 'Folder: Non-Prod', { tone: 'orange', sub: 'dev + staging' }),
          p4: box(395, 360, 'checkout-dev', { icon: 'code', tone: 'orange', w: 168 }),
          p6: box(615, 360, 'analytics-dev', { icon: 'chart', tone: 'violet', w: 168, sub: '+ 4 more non-prod' }),
        },
        {
          a1: link('admin', 'fProd', { tone: 'amber', label: 'strict', labelAt: 0.72 }),
          a2: link('admin', 'fDev', { tone: 'amber', label: 'sandbox', labelAt: 0.72 }),
        },
        [
          { path: ['a1'], kind: 'token', rate: 0.7 },
          { path: ['a2'], kind: 'token', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Organization',
      chapter: 'solution',
      title: 'Anchor the tree in one Organization',
      body: [
        'Folders require a top-level root, and without one, teams create standalone projects with no central owner. The <span class="term">Organization</span> is the top root node, tied to your Google Workspace or Cloud Identity domain, that owns every company project.',
        'Enforcing global guardrails at this root applies one company baseline across every folder and project below.',
      ],
      callout: { kind: 'insight', text: 'If an engineer leaves the company, projects inside the Organization stay owned by the company, never by a personal account.' },
      changes: ['+ Organization root wraps both folders', '~ Policy points 2 → 1'],
      metrics: { projects: 9, blast: 'per env', sharedQuota: 'isolated', policyPts: { v: 1, tone: 'good' } },
      scene: scene(
        {
          admin: admin(245),
          org: zone(515, 248, 480, 420, 'Organization: nimbus.shop', { tone: 'amber', sub: 'Cloud Identity root' }),
          fProd: zone(515, 165, 430, 142, 'Folder: Production', { tone: 'blue', sub: 'inherits Org + prod' }),
          p1: box(410, 180, 'checkout-prod', { icon: 'service', tone: 'blue', w: 168 }),
          p2: box(620, 180, 'billing-prod', { icon: 'card', tone: 'green', w: 168, sub: '+ 1 more prod' }),
          fDev: zone(515, 345, 430, 142, 'Folder: Non-Prod', { tone: 'orange', sub: 'inherits Org + dev' }),
          p4: box(410, 360, 'checkout-dev', { icon: 'code', tone: 'orange', w: 168 }),
          p6: box(620, 360, 'analytics-dev', { icon: 'chart', tone: 'violet', w: 168, sub: '+ 4 more non-prod' }),
        },
        {
          a1: link('admin', 'org', { tone: 'amber', label: 'org policy' }),
        },
        [{ path: ['a1'], kind: 'token', rate: 0.9 }],
      ),
    },
    {
      short: 'Inheritance',
      chapter: 'tradeoff',
      title: 'Policies inherit downward, resources stay put',
      body: [
        '<span class="term">Policy inheritance</span> flows downward: Organization → Folder → Project → Resource. Child IAM grants cannot bypass an upper constraint or deny policy.',
        'Projects stay rigid boundaries: moving a project between folders swaps its policies, while moving a database means migrating data.',
      ],
      callout: { kind: 'warn', text: 'Plan project boundaries early. Moving an existing database or VPC across projects later usually means rebuilding or migrating it.' },
      changes: ['+ Org → Folder → Project → Resource flow', '+ Inheritance & boundaries panel', '− Org, Folder grid & Platform admin hidden'],
      metrics: { projects: 9, blast: 'per env', sharedQuota: 'isolated', policyPts: 1 },
      scene: scene(
        {
          org: box(92, 185, 'Organization', { icon: 'bank', tone: 'amber', sub: 'nimbus.shop' }),
          folder: box(302, 185, 'Folder', { icon: 'layers', tone: 'blue', sub: 'Production' }),
          project: box(512, 185, 'Project', { icon: 'box', tone: 'teal', sub: 'checkout-prod' }),
          resource: box(712, 185, 'Resource', { icon: 'db', tone: 'violet', sub: 'Orders DB' }),
          rules: panel(400, 365, 'Inheritance & boundaries', [
            '+ policies flow down: Org → Folder → Project → Resource',
            '+ quotas, APIs & billing stay isolated per project',
            '! moving resources across projects requires migration',
          ], { w: 490 }),
        },
        {
          l1: link('org', 'folder', { tone: 'amber', label: 'rules' }),
          l2: link('folder', 'project', { tone: 'blue', label: 'rules' }),
          l3: link('project', 'resource', { tone: 'teal', label: 'holds' }),
        },
        [{ path: ['l1', 'l2', 'l3'], kind: 'token', rate: 0.9 }],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap',
      body: [
        `<ul class="takeaways">
          <li>Every Google Cloud resource lives inside one <b>project</b>, which isolates IAM, quotas, APIs and billing.</li>
          <li>Separate dev, staging and prod into separate projects to contain your <b>blast radius</b>.</li>
          <li><b>Project IDs</b> and <b>Project Numbers</b> are permanent; only the display Name can change later.</li>
          <li><b>Folders</b> group projects by team or lifecycle, and the <b>Organization</b> anchors company ownership.</li>
          <li><b>Policy inheritance</b> flows strictly downward from Organization to Resource.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Regions, Zones & Global Services</b>. Where resources physically run, and which ones span the globe.' },
      metrics: { projects: 9, blast: 'per env', sharedQuota: 'isolated', policyPts: 1 },
      scene: scene(
        {
          org: box(92, 185, 'Organization', { icon: 'bank', tone: 'amber', sub: 'nimbus.shop' }),
          folder: box(302, 185, 'Folder', { icon: 'layers', tone: 'blue', sub: 'Production' }),
          project: box(512, 185, 'Project', { icon: 'box', tone: 'teal', sub: 'checkout-prod' }),
          resource: box(712, 185, 'Resource', { icon: 'db', tone: 'violet', sub: 'Orders DB' }),
          rules: panel(400, 365, 'Inheritance & boundaries', [
            '+ policies flow down: Org → Folder → Project → Resource',
            '+ quotas, APIs & billing stay isolated per project',
            '! moving resources across projects requires migration',
          ], { w: 490 }),
        },
        {
          l1: link('org', 'folder', { tone: 'amber', label: 'rules' }),
          l2: link('folder', 'project', { tone: 'blue', label: 'rules' }),
          l3: link('project', 'resource', { tone: 'teal', label: 'holds' }),
        },
        [{ path: ['l1', 'l2', 'l3'], kind: 'token', rate: 0.7 }],
      ),
    },
  ],
};
