import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// The cast: analyst/group on the left, IAM gate in the center, nimbus-prod resources on the right.
const analyst = (y = 185, o = {}) => box(96, y, 'Billing analyst', { icon: 'user', tone: 'slate', sub: 'maya@nimbus.shop', ...o });
const billingGrp = (y = 185, o = {}) => box(96, y, 'Billing Group', { icon: 'users', tone: 'slate', sub: 'billing@nimbus.shop', ...o });
const iamGate = (y = 185, o = {}) => box(338, y, 'IAM Gate', { icon: 'shield', tone: 'amber', sub: 'iam.googleapis.com', ...o });
const invBucket = (y = 136, o = {}) => box(632, y, 'Prod Invoices', { icon: 'disk', tone: 'teal', sub: 'prod-invoices', ...o });
const coreStack = (y = 242, o = {}) => box(632, y, 'Checkout & DB', { icon: 'db', tone: 'violet', sub: 'Cloud Run + SQL', ...o });

export default {
  id: 'iam-basics',
  title: 'Principals, Roles & Policy Inheritance',
  summary: 'Grant least-privilege roles to groups, inherit allow policies downward, and enforce hard IAM Deny guardrails.',
  minutes: 10,
  level: 'beginner',
  metrics: [
    { key: 'perms', label: 'Permissions' },
    { key: 'access', label: 'Effective access' },
    { key: 'risk', label: 'Blast risk' },
    { key: 'policy', label: 'Policy type' },
  ],
  legend: [
    ['http', 'API request'],
    ['token', 'IAM policy'],
    ['ack', 'allowed'],
    ['denied', 'denied / risky'],
  ],
  goals: [
    { text: 'How an IAM binding links a principal, a role and a resource', step: 1 },
    { text: 'Why basic roles are risky and how predefined roles enforce least privilege', step: 3 },
    { text: 'Why allow policies inherit downward and cannot subtract parent grants', step: 6 },
    { text: 'How IAM Deny policies override allow grants, and how conditions bound access', step: 7 },
    { text: 'The maintenance trade-off between predefined roles and custom roles', step: 9 },
  ],
  quiz: [
    {
      q: 'A billing analyst needs to download invoice PDFs from <code>prod-invoices</code> inside <code>nimbus-prod</code>. Which binding gives the safest access?',
      options: [
        'Grant <code>roles/editor</code> to the analyst email on <code>nimbus-prod</code>',
        'Bind <code>roles/storage.objectViewer</code> on <code>prod-invoices</code> to a billing group',
        'Attach <code>roles/viewer</code> at the Organization level so every project works',
      ],
      answer: 1,
      why: 'Least privilege uses the narrowest predefined role, the tightest resource scope (one bucket instead of the whole project), and a group instead of an individual email.',
    },
    {
      q: 'An engineer accidentally grants <code>roles/storage.objectAdmin</code> on the <code>Production</code> folder. Another admin removes delete access from the bucket’s allow policy. Can objects still be deleted?',
      options: [
        'No: resource allow policies always override ancestor folder grants',
        'Only when the requester authenticates via Console instead of gcloud',
        'Yes: allow policies add up downward and cannot subtract parent grants',
      ],
      answer: 2,
      why: 'Allow policies evaluate as the union of all inherited bindings. A child project or bucket cannot remove an allow permission granted at an ancestor folder or org.',
    },
    {
      q: 'Nimbus Shop attaches an IAM Deny policy on the <code>Production</code> folder blocking object deletion, while a developer still holds <code>roles/storage.objectAdmin</code> on a project inside it. What happens on delete?',
      options: [
        'The delete is denied, because deny policies evaluate before allow grants',
        'The delete succeeds, because project-level allow beats folder deny',
        'Google Cloud asks the project owner to approve each delete manually',
      ],
      answer: 0,
      why: 'IAM evaluates deny policies before allow policies. An explicit deny blocks the action even if an allow policy grants admin permissions.',
    },
    {
      q: 'When should a team create a custom IAM role instead of using a Google-maintained predefined role?',
      options: [
        'For every microservice so predefined roles are never used in production',
        'When no predefined role fits cleanly and you accept maintaining permission updates',
        'Whenever you want a child project to override a parent Organization Policy',
      ],
      answer: 1,
      why: 'Custom roles tighten permissions down to exact operations when predefined roles are too broad, at the cost of tracking new API permissions yourself.',
    },
  ],
  steps: [
    {
      short: 'IAM triple',
      chapter: 'setup',
      title: 'Every IAM rule binds a principal, role and resource',
      body: [
        'Billing analyst Maya needs to download customer PDFs from the <code>prod-invoices</code> bucket inside <code>nimbus-prod</code>.',
        'Google Cloud authorizes every request with an <span class="term">IAM binding</span> managed by <code>iam.googleapis.com</code>: a tuple of who (principal), what (role), and where (resource).',
      ],
      callout: { kind: 'tip', text: 'By default, every principal starts with zero permissions on any Google Cloud project or resource.' },
      metrics: { perms: { v: 'scoped', tone: 'good' }, access: 'planned', risk: { v: 'low', tone: 'good' }, policy: 'binding' },
      scene: scene(
        {
          analyst: analyst(185),
          iam: iamGate(185),
          proj: zone(632, 188, 276, 240, 'Project: nimbus-prod', { tone: 'blue' }),
          invoices: invBucket(136),
          core: coreStack(242, { state: 'dim' }),
          binding: panel(400, 398, 'IAM binding tuple (planned)', [
            '> principal : user:maya@nimbus.shop',
            '> role      : storage object viewer',
            '> resource  : bucket prod-invoices',
          ], { w: 420 }),
        },
        {
          req: link('analyst', 'iam', { label: 'get PDF' }),
          eval: link('iam', 'invoices', { label: 'check', tone: 'amber' }),
        },
        [
          { path: ['req'], kind: 'http', rate: 0.7 },
          { path: ['eval'], kind: 'token', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Basic role',
      chapter: 'problem',
      title: 'Basic roles grant far too much across the whole project',
      body: [
        'In a hurry, someone grants <code>roles/editor</code> directly on <code>nimbus-prod</code> so Maya can read invoices.',
        'Legacy <span class="term">basic roles</span> (<code>roles/owner</code>, <code>roles/editor</code>, <code>roles/viewer</code>) span almost every API in a project. Now Maya can also drop Cloud SQL tables or redeploy Checkout.',
      ],
      callout: { kind: 'warn', text: 'Never use basic roles like Editor or Owner for day-to-day humans or services in production.' },
      changes: [
        '~ Checkout & DB exposed to broad project edit',
        '~ Permissions → 5,000+ · Effective access → project admin',
        '~ Blast risk → high · Policy type → allow (basic)',
      ],
      metrics: { perms: { v: '5,000+', tone: 'bad' }, access: { v: 'project admin', tone: 'bad' }, risk: { v: 'high', tone: 'bad' }, policy: 'allow (basic)' },
      scene: scene(
        {
          analyst: analyst(185, { tags: [tag('roles/editor', 'red')] }),
          iam: iamGate(185, { tone: 'red', sub: 'too broad' }),
          proj: zone(632, 188, 276, 240, 'Project: nimbus-prod', { tone: 'red', sub: 'entire project!' }),
          invoices: invBucket(136, { tags: [tag('rw + delete!', 'red')] }),
          core: coreStack(242, { state: 'hot', tags: [tag('DB write exposed!', 'red')] }),
          binding: panel(400, 398, 'Why basic roles hurt', [
            '! roles/editor grants 5,000+ project permissions',
            '! bound at project level -> touches Cloud Run & SQL',
            '# goal: read prod-invoices objects only',
          ], { w: 440 }),
        },
        {
          req: link('analyst', 'iam', { tone: 'red', label: 'editor' }),
          inv: link('iam', 'invoices', { tone: 'red', label: 'rw+del' }),
          sql: link('iam', 'core', { tone: 'red', label: 'drop DB?' }),
        },
        [
          { path: ['req', 'inv'], kind: 'denied', rate: 0.9 },
          { path: ['req', 'sql'], kind: 'denied', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Predefined',
      chapter: 'solution',
      title: 'Predefined roles narrow permissions and resource scope',
      body: [
        'Replace <code>roles/editor</code> with a <span class="term">predefined role</span>, a Google-curated bundle for one service: attach <code>roles/storage.objectViewer</code> only on <code>prod-invoices</code>.',
        'That enforces <span class="term">least privilege</span>: grant only the minimal permissions required, at the lowest resource level that works.',
      ],
      callout: { kind: 'insight', text: 'Predefined roles are curated and maintained by Google per service so roles stay tight as new features launch.' },
      changes: [
        '~ Checkout & DB protected (no project access)',
        '~ Permissions → 2 perms · Effective access → read bucket',
        '~ Blast risk → minimal · Policy type → allow (predef)',
      ],
      metrics: { perms: { v: '2 perms', tone: 'good' }, access: { v: 'read bucket', tone: 'good' }, risk: { v: 'minimal', tone: 'good' }, policy: 'allow (predef)' },
      scene: scene(
        {
          analyst: analyst(185, { tags: [tag('objectViewer', 'green')] }),
          iam: iamGate(185, { tone: 'amber', sub: 'bucket check' }),
          proj: zone(632, 188, 276, 240, 'Project: nimbus-prod', { tone: 'blue' }),
          invoices: invBucket(136, { tags: [tag('read allowed', 'green')] }),
          core: coreStack(242, { state: 'dim', tags: [tag('no access', 'slate')] }),
          binding: panel(400, 398, 'Least-privilege binding', [
            '+ role     : roles/storage.objectViewer (2 perms)',
            '+ resource : bucket prod-invoices only',
            '+ Checkout & Cloud SQL stay unreachable',
          ], { w: 430 }),
        },
        {
          req: link('analyst', 'iam', { label: 'get PDF' }),
          inv: link('iam', 'invoices', { tone: 'green', label: 'allow' }),
        },
        [{ path: ['req', 'inv'], kind: 'ack', rate: 0.8 }],
      ),
    },
    {
      short: 'Groups',
      chapter: 'technique',
      title: 'Bind roles to Google Groups, not personal emails',
      body: [
        'Four more analysts join the team. Editing IAM policies across every project whenever someone joins or leaves does not scale.',
        'Bind <code>roles/storage.objectViewer</code> once to a Google Group (<code>billing@nimbus.shop</code>). Directory changes update effective GCP access automatically.',
      ],
      callout: { kind: 'tip', text: 'One group binding turns employee offboarding into a single directory change instead of an IAM hunt.' },
      changes: [
        '+ Billing Group replaces Billing analyst',
        '− Billing analyst removed',
        '~ Effective access → group synced · Policy type → allow (group)',
      ],
      metrics: { perms: '2 perms', access: { v: 'group synced', tone: 'good' }, risk: { v: 'minimal', tone: 'good' }, policy: 'allow (group)' },
      scene: scene(
        {
          analyst: billingGrp(185, { tags: [tag('5 analysts', 'blue')] }),
          iam: iamGate(185, { tone: 'amber', sub: 'group check' }),
          proj: zone(632, 188, 276, 240, 'Project: nimbus-prod', { tone: 'blue' }),
          invoices: invBucket(136, { tags: [tag('read allowed', 'green')] }),
          core: coreStack(242, { state: 'dim' }),
          binding: panel(400, 398, 'Group-based IAM policy', [
            '+ principal : group:billing@nimbus.shop',
            '+ role      : roles/storage.objectViewer',
            '# add/remove analysts in Cloud Identity directory',
          ], { w: 440 }),
        },
        {
          req: link('analyst', 'iam', { label: 'group auth' }),
          inv: link('iam', 'invoices', { tone: 'green', label: 'allow' }),
        },
        [{ path: ['req', 'inv'], kind: 'ack', rate: 0.8 }],
      ),
    },
    {
      short: 'Additive',
      chapter: 'technique',
      title: 'Allow policies inherit downward additively',
      body: [
        'Google Cloud evaluates <span class="term">allow policies</span> by taking the union of every grant from Organization down through Folder and Project to the Resource.',
        'Suppose someone accidentally binds <code>roles/storage.objectAdmin</code> on Folder <code>Production</code>, while the bucket policy grants only read. Before stepping forward, predict: can Maya in Billing Group delete an invoice?',
      ],
      callout: { kind: 'insight', text: 'Predict first: does a narrower allow policy on the child bucket remove a broader grant inherited from its folder?' },
      changes: [
        '+ Organization, Folder, Project & Prod Invoices hierarchy',
        '− IAM Gate, nimbus-prod, Prod Invoices, Checkout & Group policy',
        '~ Permissions → folder grant · Effective access → predict?',
        '~ Blast risk → uncertain · Policy type → inherited',
      ],
      metrics: { perms: { v: 'folder grant', tone: 'warn' }, access: { v: 'predict?', tone: 'warn' }, risk: { v: 'uncertain', tone: 'warn' }, policy: 'inherited' },
      scene: scene(
        {
          org: box(98, 108, 'Organization', { icon: 'bank', tone: 'amber', sub: 'nimbus.shop' }),
          folder: box(298, 108, 'Folder', { icon: 'layers', tone: 'amber', sub: 'Production', tags: [tag('objectAdmin', 'red')] }),
          project: box(498, 108, 'Project', { icon: 'box', tone: 'teal', sub: 'nimbus-prod' }),
          bucket: box(698, 108, 'Prod Invoices', { icon: 'disk', tone: 'teal', sub: 'bucket: viewer' }),
          analyst: billingGrp(292),
          evalBox: panel(500, 304, 'Effective allow policy (union)', [
            '> Folder allow  : roles/storage.objectAdmin',
            '> Bucket allow  : roles/storage.objectViewer',
            '# predict: can Billing Group delete invoices?',
          ], { w: 450 }),
        },
        {
          h1: link('org', 'folder', { tone: 'amber', label: 'inherits' }),
          h2: link('folder', 'project', { tone: 'red', label: 'admin' }),
          h3: link('project', 'bucket', { tone: 'red', label: 'admin' }),
        },
        [{ path: ['h2', 'h3'], kind: 'token', rate: 0.8 }],
      ),
    },
    {
      short: 'Stuck grant',
      chapter: 'problem',
      title: 'Child allow policies can never subtract parent grants',
      body: [
        'Yes, she can delete invoices. Allow policies are strictly additive: child resources inherit every parent binding and cannot revoke one.',
        'Deleting <code>roles/storage.objectViewer</code> on the bucket still leaves <code>roles/storage.objectAdmin</code> active from Folder <code>Production</code>.',
      ],
      callout: { kind: 'warn', text: 'Treat ancestor IAM bindings like permanent inheritance. Never solve an overly broad folder grant with a weaker child allow policy.' },
      changes: [
        '~ Billing Group reaches Prod Invoices with delete access',
        '~ Permissions → rw + delete · Effective access → inherited admin',
        '~ Blast risk → high · Policy type → allow union',
      ],
      metrics: { perms: { v: 'rw + delete', tone: 'bad' }, access: { v: 'inherited admin', tone: 'bad' }, risk: { v: 'high', tone: 'bad' }, policy: 'allow union' },
      scene: scene(
        {
          org: box(98, 108, 'Organization', { icon: 'bank', tone: 'amber', sub: 'nimbus.shop' }),
          folder: box(298, 108, 'Folder', { icon: 'layers', tone: 'red', sub: 'Production', tags: [tag('objectAdmin', 'red')] }),
          project: box(498, 108, 'Project', { icon: 'box', tone: 'teal', sub: 'nimbus-prod' }),
          bucket: box(698, 108, 'Prod Invoices', { icon: 'disk', tone: 'red', sub: 'delete exposed!', tags: [tag('rm allowed!', 'red')] }),
          analyst: billingGrp(292),
          evalBox: panel(500, 312, 'Why deletion succeeded', [
            '! effective = Org + Folder + Project + Bucket',
            '! Folder objectAdmin adds delete permission',
            '# allow policies have no subtract operator',
          ], { w: 450 }),
        },
        {
          h1: link('org', 'folder', { tone: 'amber', label: 'inherits' }),
          h2: link('folder', 'project', { tone: 'red', label: 'admin' }),
          h3: link('project', 'bucket', { tone: 'red', label: 'admin' }),
          del: link('analyst', 'bucket', { tone: 'red', label: 'delete PDF', fromSide: 't', toSide: 'b' }),
        },
        [
          { path: ['h2', 'h3'], kind: 'token', rate: 0.8 },
          { path: ['del'], kind: 'denied', rate: 1.0 },
        ],
      ),
    },
    {
      short: 'IAM Deny',
      chapter: 'solution',
      title: 'IAM Deny policies override inherited allow grants',
      body: [
        'To block dangerous permissions hard across an Org, Folder or Project, security attaches an <span class="term">IAM Deny policy</span> (managed via <code>roles/iam.denyAdmin</code>).',
        'Google Cloud evaluates deny policies before allow grants. Even with <code>roles/storage.objectAdmin</code> active on the folder, any delete call fails.',
      ],
      callout: { kind: 'insight', text: 'Deny policies evaluate first, inherit downward, and support optional exception principals such as backup jobs.' },
      changes: [
        '+ IAM Deny Policy attached to Production folder',
        '− Billing Group hidden for evaluation view',
        '~ Permissions → deny > allow · Effective access → read only',
        '~ Blast risk → blocked del · Policy type → allow + deny',
      ],
      metrics: { perms: 'deny > allow', access: { v: 'read only', tone: 'good' }, risk: { v: 'blocked del', tone: 'good' }, policy: 'allow + deny' },
      scene: scene(
        {
          org: box(98, 108, 'Organization', { icon: 'bank', tone: 'amber', sub: 'nimbus.shop' }),
          folder: box(298, 108, 'Folder', { icon: 'layers', tone: 'blue', sub: 'Production' }),
          project: box(498, 108, 'Project', { icon: 'box', tone: 'teal', sub: 'nimbus-prod' }),
          bucket: box(698, 108, 'Prod Invoices', { icon: 'disk', tone: 'teal', sub: 'delete blocked', tags: [tag('read ok · rm denied', 'green')] }),
          denyNode: box(160, 290, 'IAM Deny Policy', { icon: 'lock', tone: 'amber', sub: 'roles/iam.denyAdmin' }),
          evalBox: panel(525, 312, 'Evaluation order (deny beats allow)', [
            '+ 1. check IAM Deny: block storage.objects.delete',
            '>    (exempt: billing-backup-sa principal)',
            '+ 2. check Allow: storage.objects.get succeeds',
          ], { w: 465 }),
        },
        {
          h1: link('org', 'folder', { tone: 'amber', label: 'inherits' }),
          h2: link('folder', 'project', { tone: 'blue', label: 'allow' }),
          h3: link('project', 'bucket', { tone: 'blue', label: 'allow' }),
          d1: link('denyNode', 'folder', { tone: 'amber', label: 'deny rule' }),
        },
        [
          { path: ['d1', 'h2', 'h3'], kind: 'denied', rate: 0.7 },
          { path: ['h2', 'h3'], kind: 'ack', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Conditions',
      chapter: 'technique',
      title: 'IAM Conditions add time, prefix and attribute rules',
      body: [
        'External auditors need read access to Q1 2026 PDFs until <code>2026-06-30</code> without touching older years.',
        '<span class="term">IAM Conditions</span> add attribute rules to a binding, such as matching objects under <code>invoices/2026/</code> and expiring on <code>2026-06-30</code>.',
      ],
      callout: { kind: 'tip', text: 'Prefix conditions match individual object paths like <code>.../objects/invoices/2026/</code> on reads; time-boxed grants also expire automatically.' },
      changes: [
        '+ External auditor, IAM Gate & CEL condition panel',
        '− Organization, Folder, Project & IAM Deny Policy hidden',
        '~ Permissions → prefix + time · Effective access → scoped temp',
        '~ Blast risk → auto-expires · Policy type → conditional',
      ],
      metrics: { perms: 'prefix + time', access: { v: 'scoped temp', tone: 'good' }, risk: { v: 'auto-expires', tone: 'good' }, policy: 'conditional' },
      scene: scene(
        {
          auditor: box(96, 175, 'External auditor', { icon: 'user', tone: 'slate', sub: 'Q1 audit team' }),
          iam: iamGate(175, { tone: 'amber', sub: 'IAM Condition' }),
          bucket: box(632, 175, 'Prod Invoices', { icon: 'disk', tone: 'teal', sub: 'invoices/2026/ only', tags: [tag('prefix scoped', 'green')] }),
          cond: panel(400, 378, 'CEL condition expression', [
            '+ resource.name.startsWith(".../objects/invoices/2026/")',
            '+ && request.time < timestamp("2026-06-30T00:00:00Z")',
            '# outside prefix or past deadline -> denied',
          ], { w: 525 }),
        },
        {
          req: link('auditor', 'iam', { label: 'get 2026 PDF' }),
          allow: link('iam', 'bucket', { tone: 'green', label: 'matched' }),
        },
        [{ path: ['req', 'allow'], kind: 'ack', rate: 0.8 }],
      ),
    },
    {
      short: 'Custom',
      chapter: 'tradeoff',
      title: 'Custom roles trim excess permissions at a maintenance cost',
      body: [
        'What if an export job only needs <code>storage.objects.get</code> without permission to list objects?',
        'You can define a <span class="term">custom role</span>, a user-managed IAM bundle listing only exact permissions such as <code>storage.objects.get</code>. Unlike predefined roles, your team owns updating custom roles when GCP changes APIs.',
      ],
      callout: { kind: 'warn', text: 'Prefer predefined roles with IAM Conditions first; reserve custom roles for strict security requirements.' },
      changes: [
        '+ Export job, Predefined Role & Custom Role comparison',
        '− External auditor, IAM Gate & CEL condition hidden',
        '~ Permissions → exact list · Effective access → strictest',
        '~ Blast risk → maintenance · Policy type → custom role',
      ],
      metrics: { perms: 'exact list', access: { v: 'strictest', tone: 'good' }, risk: { v: 'maintenance', tone: 'warn' }, policy: 'custom role' },
      scene: scene(
        {
          job: box(96, 180, 'Export job', { icon: 'code', tone: 'orange', sub: 'reads known key' }),
          predef: box(366, 108, 'Predefined Role', { icon: 'shield', tone: 'blue', sub: 'get + list' }),
          custom: box(366, 248, 'Custom Role', { icon: 'key', tone: 'amber', sub: 'objects.get only' }),
          bucket: box(672, 180, 'Prod Invoices', { icon: 'disk', tone: 'teal', sub: 'prod-invoices' }),
          compare: panel(400, 396, 'Predefined vs Custom roles', [
            '+ Predefined : Google-maintained, low upkeep',
            '> Custom     : exact permission list, manual upkeep',
            '! both still inherit downward through hierarchy',
          ], { w: 495 }),
        },
        {
          l1: link('job', 'predef', { style: 'dashed', label: 'option A' }),
          l2: link('job', 'custom', { tone: 'amber', label: 'option B' }),
          l3: link('predef', 'bucket', { style: 'dashed', label: '2 perms' }),
          l4: link('custom', 'bucket', { tone: 'amber', label: '1 perm' }),
        },
        [{ path: ['l2', 'l4'], kind: 'token', rate: 0.7 }],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap',
      body: [
        `<ul class="takeaways">
          <li>Every <b>IAM binding</b> pairs a principal, a role and a resource; default access is zero.</li>
          <li>Avoid coarse <b>basic roles</b>; assign Google-maintained <b>predefined roles</b> to <b>groups</b> at the narrowest scope.</li>
          <li><b>Allow policies</b> inherit strictly downward and add together; child allow rules cannot subtract parent grants.</li>
          <li><b>IAM Deny policies</b> evaluate before allow grants and can block sensitive actions across whole folders.</li>
          <li><b>IAM Conditions</b> scope grants by time or resource prefix; reserve <b>custom roles</b> for genuine gaps.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Service Accounts & Keyless Auth</b>. How services authenticate without downloading static JSON keys.' },
      metrics: { perms: 'exact list', access: { v: 'strictest', tone: 'good' }, risk: { v: 'maintenance', tone: 'warn' }, policy: 'custom role' },
      scene: scene(
        {
          job: box(96, 180, 'Export job', { icon: 'code', tone: 'orange', sub: 'reads known key' }),
          predef: box(366, 108, 'Predefined Role', { icon: 'shield', tone: 'blue', sub: 'get + list' }),
          custom: box(366, 248, 'Custom Role', { icon: 'key', tone: 'amber', sub: 'objects.get only' }),
          bucket: box(672, 180, 'Prod Invoices', { icon: 'disk', tone: 'teal', sub: 'prod-invoices' }),
          compare: panel(400, 396, 'Predefined vs Custom roles', [
            '+ Predefined : Google-maintained, low upkeep',
            '> Custom     : exact permission list, manual upkeep',
            '! both still inherit downward through hierarchy',
          ], { w: 495 }),
        },
        {
          l1: link('job', 'predef', { style: 'dashed', label: 'option A' }),
          l2: link('job', 'custom', { tone: 'amber', label: 'option B' }),
          l3: link('predef', 'bucket', { style: 'dashed', label: '2 perms' }),
          l4: link('custom', 'bucket', { tone: 'amber', label: '1 perm' }),
        },
        [{ path: ['l2', 'l4'], kind: 'token', rate: 0.7 }],
      ),
    },
  ],
};
