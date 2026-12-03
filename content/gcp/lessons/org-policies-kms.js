import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// The cast: engineer / Org Policy / API checks on the left, Secret Manager / KMS in center,
// Checkout & data stores in nimbus-prod on the right.
const admin = (y = 165, o = {}) => box(96, y, 'Project owner', { icon: 'user', tone: 'slate', sub: 'roles/owner in dev', ...o });
const apiGate = (y = 165, o = {}) => box(352, y, 'Org Policy Gate', { icon: 'shield', tone: 'amber', sub: 'orgpolicy.googleapis.com', ...o });
const checkout = (y = 140, o = {}) => box(642, y, 'Checkout API', { icon: 'service', tone: 'blue', sub: 'checkout-sa', ...o });

export default {
  id: 'org-policies-kms',
  title: 'Org Policies, Secrets & Cloud KMS',
  summary: 'Enforce company-wide configuration guardrails, version runtime secrets, and control Cloud KMS encryption keys.',
  minutes: 11,
  level: 'intermediate',
  metrics: [
    { key: 'blocked', label: 'Violations blocked', better: 'higher' },
    { key: 'secret', label: 'Secret version' },
    { key: 'keys', label: 'Key control' },
    { key: 'guardrail', label: 'Guardrail' },
  ],
  legend: [
    ['http', 'API / secret call'],
    ['token', 'policy / KMS key'],
    ['ack', 'compliant'],
    ['denied', 'blocked / destroyed'],
  ],
  goals: [
    { text: 'Why IAM alone cannot stop risky resource settings, and how Organization Policies block them', step: 2 },
    { text: 'Which landing-zone constraints block static keys, public IPs and personal accounts', step: 3 },
    { text: 'How Secret Manager stores immutable versions and trades off latest vs pinned versions', step: 5 },
    { text: 'How envelope encryption and Cloud KMS CMEK give you control over encryption keys', step: 8 },
    { text: 'Why destroying a KMS key version triggers cryptographic shredding after a scheduled wait', step: 9 },
  ],
  quiz: [
    {
      q: 'A team lead holds <code>roles/owner</code> on <code>nimbus-dev</code>. Management wants to guarantee no engineer can ever create a static JSON key or US-hosted bucket there. What enforces that?',
      options: [
        'Asking the project owner not to use Terraform when creating buckets',
        'Adding a Billing Account budget threshold on dev storage spending',
        'Enforcing Org Policy rules for keys and locations above the project',
      ],
      answer: 2,
      why: 'IAM controls who can call an API, whereas Organization Policies constrain what resource configurations any caller, even a project owner, is allowed to create.',
    },
    {
      q: 'Checkout needs to rotate its Stripe webhook secret without leaking keys in deployment YAML or breaking older running containers mid-rollout. Which approach fits best?',
      options: [
        'Add an immutable version 2 in Secret Manager and pin deploys',
        'Overwrite the existing Secret Manager version 1 payload in place',
        'Pass the secret through plain container environment variables on Cloud Run',
      ],
      answer: 0,
      why: 'Secret Manager versions are immutable, so version 1 cannot be overwritten. Adding version 2 and pinning the deploy avoids surprise changes in running instances; plain env vars would leak the key.',
    },
    {
      q: 'How does Customer-Managed Encryption Keys (CMEK) in Cloud KMS differ from Google’s default encryption at rest?',
      options: [
        'Default GCP storage leaves disks unencrypted unless Cloud KMS is turned on manually',
        'CMEK lets you control key rotation, IAM access and revocation of the Key Encryption Key',
        'CMEK copies your database rows inside Cloud HSM hardware instead of Cloud Storage',
      ],
      answer: 1,
      why: 'Google always encrypts data at rest using envelope encryption; Cloud KMS CMEK gives Nimbus Shop ownership over the wrapping Key Encryption Key.',
    },
    {
      q: 'An engineer schedules destruction on Cloud KMS key version <code>v1</code> protecting archived backups. When does data become permanently unrecoverable?',
      options: [
        'Never: Cloud KMS keeps a secret backup copy of destroyed customer keys forever',
        'Right after scheduling destruction, with zero recovery window available',
        'When the scheduled soft-delete duration (30 days by default) completes',
      ],
      answer: 2,
      why: 'Crypto calls fail as soon as destruction is scheduled, but the version can be restored until the window ends (30 days by default, 24 h to 120 d). Restore returns it to disabled, so you enable it again before the data is gone.',
    },
  ],
  steps: [
    {
      short: 'IAM gap',
      chapter: 'setup',
      title: 'IAM decides who calls an API, not which settings are allowed',
      body: [
        'A project owner in <code>nimbus-dev</code> can still export a static JSON key, launch a public VM, or create a US bucket.',
        'IAM answers “who may act?” It does not constrain how those resources are configured.',
      ],
      callout: { kind: 'warn', text: 'Project owners can always bypass local conventions unless a higher policy constrains the APIs themselves.' },
      metrics: { blocked: 0, secret: 'plaintext env', keys: 'Google-managed', guardrail: { v: 'IAM only', tone: 'warn' } },
      scene: scene(
        {
          admin: admin(188),
          proj: zone(632, 181, 276, 250, 'Project: nimbus-dev (owner)', { tone: 'red' }),
          badKey: box(632, 110, 'sa-key.json', { icon: 'key', tone: 'red', sub: 'static key exported' }),
          badBucket: box(632, 188, 'US Bucket', { icon: 'disk', tone: 'red', sub: 'wrong residency' }),
          badVm: box(632, 266, 'Public IP VM', { icon: 'globe', tone: 'red', sub: 'internet exposed' }),
          gapPanel: panel(400, 396, 'Why IAM alone has a configuration gap', [
            '+ IAM check passes : caller holds roles/owner',
            '! result: JSON keys, US buckets and public IPs allowed',
          ], { w: 495 }),
        },
        {
          k1: link('admin', 'badKey', { tone: 'red', label: 'create key', fromSide: 't', toSide: 'l' }),
          b1: link('admin', 'badBucket', { tone: 'red', label: 'us-east1' }),
          v1: link('admin', 'badVm', { tone: 'red', label: 'assign IP', fromSide: 'b', toSide: 'l' }),
        },
        [
          { path: ['k1'], kind: 'http', rate: 0.7 },
          { path: ['b1'], kind: 'http', rate: 0.7 },
          { path: ['v1'], kind: 'http', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Org Policy',
      chapter: 'solution',
      title: 'Organization Policies enforce config guardrails above every project',
      body: [
        'An <span class="term">Organization Policy</span> (<code>orgpolicy.googleapis.com</code>) sets programmatic constraints on Google Cloud resource settings and inherits downward from Organization → Folder → Project.',
        'Enforce disabling key creation and restricting resource locations to EU regions: even a project owner’s create call bounces immediately.',
      ],
      callout: { kind: 'insight', text: 'Org Policies guard resource shape at API write time; IAM grants cannot override them.' },
      changes: [
        '+ Org Policy Gate & constraints panel enforce EU & keyless rules',
        '− Public IP VM & configuration gap panel hidden',
        '~ Violations blocked → 2 · Guardrail → Org Policy',
      ],
      metrics: { blocked: 2, secret: 'plaintext env', keys: 'Google-managed', guardrail: { v: 'Org Policy', tone: 'good' } },
      scene: scene(
        {
          admin: admin(175, { x: 86 }),
          gate: apiGate(175, { x: 350 }),
          proj: zone(634, 175, 286, 224, 'Org → Folder → nimbus-dev', { tone: 'blue' }),
          badKey: box(634, 130, 'sa-key.json', { icon: 'key', tone: 'red', state: 'down', sub: 'blocked' }),
          badBucket: box(634, 232, 'US Bucket', { icon: 'disk', tone: 'red', state: 'down', sub: 'non-EU denied' }),
          polPanel: panel(400, 396, 'Organization Policy constraints enforced', [
            '+ constraints/iam.disableServiceAccountKeyCreation',
            '+ constraints/gcp.resourceLocations = ["in:eu-locations"]',
            '! blocks project owners at API creation time',
          ], { w: 530 }),
        },
        {
          req: link('admin', 'gate', { tone: 'slate', label: 'api write' }),
          blk1: link('gate', 'badKey', { style: 'fail', label: 'denied' }),
          blk2: link('gate', 'badBucket', { style: 'fail', label: 'denied' }),
        },
        [
          { path: ['req', 'blk1'], kind: 'denied', rate: 0.8 },
          { path: ['req', 'blk2'], kind: 'denied', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Guardrails',
      chapter: 'technique',
      title: 'Core landing-zone constraints lock down the baseline',
      body: [
        'Across the company, a handful of constraints block whole categories of misconfigurations: restricting IAM domains, blocking external VM IPs, and enforcing uniform bucket access.',
        'If a specific sandbox folder needs a temporary public bastion VM, override that rule narrowly on that folder rather than weakening the Organization.',
      ],
      callout: { kind: 'tip', text: 'Start strict at the Organization root and carve out explicit, audited exceptions only at a lower Folder.' },
      changes: [
        '+ Organization, Production, Sandbox Folder & Blocked Globally added',
        '− Project owner, Org Policy Gate, nimbus-dev, sa-key.json & US Bucket hidden',
        '~ Violations blocked → 5 · Guardrail → Org+Folder',
      ],
      metrics: { blocked: 5, secret: 'plaintext env', keys: 'Google-managed', guardrail: { v: 'Org+Folder', tone: 'good' } },
      scene: scene(
        {
          org: box(106, 170, 'Organization', { icon: 'bank', tone: 'amber', sub: 'nimbus.shop' }),
          prodF: box(382, 108, 'Production', { icon: 'layers', tone: 'blue', sub: 'inherits all bans' }),
          sbxF: box(382, 232, 'Sandbox Folder', { icon: 'layers', tone: 'orange', sub: '1 narrow override' }),
          enforce: box(672, 170, 'Blocked Globally', { icon: 'lock', tone: 'green', sub: '5 baseline rules', tags: [tag('org baseline', 'green')] }),
          listPanel: panel(400, 396, 'Baseline Organization Policy constraints', [
            '+ constraints/iam.allowedPolicyMemberDomains',
            '+ constraints/compute.vmExternalIpAccess',
            '+ constraints/storage.uniformBucketLevelAccess',
            '# plus the 2 rules from the previous step',
          ], { w: 495 }),
        },
        {
          l1: link('org', 'prodF', { tone: 'amber', label: 'inherit' }),
          l2: link('org', 'sbxF', { tone: 'orange', label: 'override IP' }),
          l3: link('prodF', 'enforce', { tone: 'green', label: 'all 5 on' }),
        },
        [{ path: ['l1', 'l3'], kind: 'token', rate: 0.8 }],
      ),
    },
    {
      short: 'Plain env',
      chapter: 'problem',
      title: 'Storing API secrets in plain env vars leaks credentials',
      body: [
        'While infrastructure stays locked down, Checkout still injects its Stripe webhook secret and DB password directly as plain environment variables in deploy configs.',
        'Anyone who reads CI manifests, container inspect screens, or debug env dumps sees raw production credentials.',
      ],
      callout: { kind: 'warn', text: 'Never put API tokens or database passwords in Git manifests or plain service env specs.' },
      changes: [
        '+ Deploy Config, Checkout API, Stripe API & plaintext env panel',
        '− Organization, Production, Sandbox & Blocked Globally hidden',
        '~ Guardrail → Org Policy',
      ],
      metrics: { blocked: 5, secret: { v: 'plaintext env', tone: 'bad' }, keys: 'Google-managed', guardrail: 'Org Policy' },
      scene: scene(
        {
          deploy: box(108, 178, 'Deploy Config', { icon: 'file', tone: 'red', sub: 'YAML env vars', tags: [tag('secret in Git!', 'red')] }),
          checkout: checkout(178, { x: 396, sub: 'reads process.env' }),
          stripe: box(682, 178, 'Stripe API', { icon: 'card', tone: 'green', sub: 'payments webhook' }),
          envPanel: panel(400, 386, 'Risk of plaintext environment variables', [
            '! STRIPE_KEY=sk_live_... visible in Console & Git',
            '! rotating requires editing and redeploying YAML',
          ], { w: 495 }),
        },
        {
          d1: link('deploy', 'checkout', { tone: 'red', label: 'raw key' }),
          s1: link('checkout', 'stripe', { tone: 'green', label: 'webhook' }),
        },
        [
          { path: ['d1'], kind: 'http', rate: 0.9 },
          { path: ['s1'], kind: 'http', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Secrets',
      chapter: 'solution',
      title: 'Secret Manager stores immutable versions with per-secret IAM',
      body: [
        'Move the Stripe key into <span class="term">Secret Manager</span> (<code>secretmanager.googleapis.com</code>), Google Cloud’s encrypted vault for runtime credentials.',
        'Updates create <span class="term">immutable versions</span> (<code>1</code>, <code>2</code>) instead of overwriting prior payloads. Grant <code>roles/secretmanager.secretAccessor</code> only to <code>checkout-sa</code> on that secret.',
      ],
      callout: { kind: 'insight', text: 'Updating a secret adds a new version instead of overwriting history, preserving clean audits and rollbacks.' },
      changes: [
        '+ Secret Manager replaces Deploy Config',
        '− Deploy Config & plaintext risk panel removed',
        '~ Secret version → v1 stored',
      ],
      metrics: { blocked: 5, secret: { v: 'v1 stored', tone: 'good' }, keys: 'Google-managed', guardrail: 'Org Policy' },
      scene: scene(
        {
          sm: box(112, 178, 'Secret Manager', { icon: 'lock', tone: 'amber', sub: 'secretmanager API · 1', tags: [tag('1 encrypted', 'green')] }),
          checkout: checkout(178, { x: 406, sub: 'secretAccessor' }),
          stripe: box(686, 178, 'Stripe API', { icon: 'card', tone: 'green', sub: 'verified caller' }),
          smPanel: panel(400, 386, 'Per-secret IAM + immutable versions', [
            '+ secret  : projects/nimbus-prod/secrets/stripe-key',
            '+ versions: 1 [enabled] (immutable payload)',
            '+ access  : checkout-sa holds secretAccessor on this secret',
          ], { w: 540 }),
        },
        {
          f1: link('sm', 'checkout', { tone: 'amber', label: 'versions/1' }),
          s1: link('checkout', 'stripe', { tone: 'green', label: 'webhook' }),
        },
        [
          { path: ['f1'], kind: 'token', rate: 0.7 },
          { path: ['s1'], kind: 'http', bounce: true, back: 'ack', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Pin version',
      chapter: 'tradeoff',
      title: 'Reference pinned secret versions rather than blindly floating latest',
      body: [
        'Secret Manager lets callers request <code>versions/latest</code> so new rotations flow out automatically. That convenience cuts both ways.',
        'If someone adds a broken version <code>2</code>, every new instance that resolves <code>latest</code> breaks on startup. Pinning <code>versions/2</code> ties the rollout to a tested deploy and a known rollback.',
      ],
      callout: { kind: 'tip', text: 'Pin production deploys to an explicit secret version, not the latest alias, so one bad rotation does not hit every new instance.' },
      changes: [
        '+ Canary Checkout & Floating Service added',
        '− Checkout API, Stripe API & per-secret IAM panel hidden',
        '~ Secret version → v2 pinned',
      ],
      metrics: { blocked: 5, secret: { v: 'v2 pinned', tone: 'good' }, keys: 'Google-managed', guardrail: 'Org Policy' },
      scene: scene(
        {
          sm: box(116, 178, 'Secret Manager', { icon: 'lock', tone: 'amber', sub: '1 ok · 2 canary · latest?' }),
          pinned: box(440, 114, 'Canary Checkout', { icon: 'service', tone: 'blue', sub: 'pinned: versions/2', tags: [tag('safe rollback', 'green')] }),
          floating: box(440, 244, 'Floating Service', { icon: 'service', tone: 'orange', sub: 'alias: versions/latest', tags: [tag('silent drift', 'amber')] }),
          verPanel: panel(400, 396, 'Pinned version vs latest alias', [
            '+ Pinned (versions/2) : controlled deploy & rollback',
            '! Floating (latest)   : instant pickup, wide failure risk',
            '# disable or destroy compromised versions without code edits',
          ], { w: 530 }),
        },
        {
          p1: link('sm', 'pinned', { tone: 'green', label: 'versions/2' }),
          f1: link('sm', 'floating', { tone: 'amber', label: 'latest' }),
        },
        [
          { path: ['p1'], kind: 'ack', rate: 0.7 },
          { path: ['f1'], kind: 'token', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Envelope',
      chapter: 'technique',
      title: 'GCP encrypts everything at rest using envelope encryption',
      body: [
        'Every disk, database, and bucket on Google Cloud is encrypted at rest by default, with zero toggles needed.',
        'Under the hood, <span class="term">envelope encryption</span> encrypts chunks with a Data Encryption Key (DEK), then wraps that DEK with a Google-managed Key Encryption Key (KEK).',
      ],
      callout: { kind: 'insight', text: 'Wrapping DEKs instead of re-encrypting terabytes makes key rotation fast and cheap.' },
      changes: [
        '+ Orders DB Data, DEK, Google KEK & envelope encryption panel',
        '− Secret Manager, Canary, Floating & pinned version panel',
      ],
      metrics: { blocked: 5, secret: 'v2 pinned', keys: 'Google-managed', guardrail: 'Org Policy' },
      scene: scene(
        {
          db: box(132, 176, 'Orders DB Data', { icon: 'db', tone: 'violet', sub: 'AES-256 encrypted' }),
          dek: box(400, 176, 'Data Key (DEK)', { icon: 'key', tone: 'teal', sub: 'stored wrapped' }),
          kek: box(668, 176, 'Google KEK', { icon: 'lock', tone: 'slate', sub: 'always on by default' }),
          envCard: panel(400, 386, 'Default envelope encryption (zero config)', [
            '+ Data chunks encrypted at rest with fast DEKs',
            '+ DEKs themselves wrapped by Google-managed KEKs',
            '# Google rotates KEKs transparently in the background',
          ], { w: 515 }),
        },
        {
          l1: link('db', 'dek', { tone: 'teal', label: 'encrypts data' }),
          l2: link('kek', 'dek', { tone: 'slate', label: 'wraps DEK' }),
        },
        [{ path: ['l2'], kind: 'token', rate: 0.6 }],
      ),
    },
    {
      short: 'Cloud KMS',
      chapter: 'solution',
      title: 'Cloud KMS CMEK puts the wrapping KEK under your control',
      body: [
        'Move wrapping keys into <span class="term">Cloud KMS</span> (<code>cloudkms.googleapis.com</code>), Google Cloud’s managed cryptographic key service, organized as Key Ring → Key → Key Version.',
        'With <span class="term">CMEK</span> (Customer-Managed Encryption Keys), you control key rotation and can revoke the DB service agent’s crypto role anytime.',
      ],
      callout: { kind: 'tip', text: 'Cloud KMS uses software keys by default, or FIPS 140-2 Level 3 Cloud HSM hardware when compliance requires it.' },
      changes: [
        '+ Cloud KMS, CMEK Key v1 & service agent IAM panel',
        '− Google KEK & default encryption panel replaced',
        '~ Key control → CMEK (KMS)',
      ],
      metrics: { blocked: 5, secret: 'v2 pinned', keys: { v: 'CMEK (KMS)', tone: 'good' }, guardrail: 'Org Policy' },
      scene: scene(
        {
          db: box(132, 176, 'Orders DB Data', { icon: 'db', tone: 'violet', sub: 'AES-256 encrypted' }),
          dek: box(326, 176, 'Data Key (DEK)', { icon: 'key', tone: 'teal', sub: 'wrapped by CMEK' }),
          kmsZone: zone(624, 176, 316, 198, 'Cloud KMS', { tone: 'amber', sub: 'cloudkms.googleapis.com' }),
          kek: box(624, 176, 'CMEK Key v1', { icon: 'lock', tone: 'amber', sub: 'your rotation & IAM', tags: [tag('customer owned', 'green')] }),
          kmsPanel: panel(400, 396, 'Service agent IAM on your KMS key', [
            '> Key Ring -> Crypto Key -> Key Version v1',
            '+ role: roles/cloudkms.cryptoKeyEncrypterDecrypter',
            '# granted to Cloud SQL service agent; revoking locks DB',
          ], { w: 540 }),
        },
        {
          l1: link('db', 'dek', { tone: 'teal', label: 'DEK' }),
          l2: link('kek', 'dek', { tone: 'amber', label: 'unwrap/wrap' }),
        },
        [{ path: ['l2'], kind: 'token', rate: 0.7 }],
      ),
    },
    {
      short: 'Destroy key',
      chapter: 'tradeoff',
      title: 'Destroying a KMS key version shreds every byte it protects',
      body: [
        'Before reading on, predict: if you schedule destruction on CMEK version <code>v1</code>, what happens to old backups wrapped by it?',
        'Reads fail immediately because the key stops unwrapping DEKs. Permanent <span class="term">cryptographic shredding</span> is the deletion of that key material, so ciphertext cannot be decrypted. It happens when the soft-delete window ends (30 days by default, 24 hours to 120 days).',
      ],
      callout: { kind: 'warn', text: 'Enforce minimum destroy windows (up to 120 days) via Org Policy so a single compromise cannot wipe backups overnight.' },
      changes: [
        '+ Cryptographic shredding panel',
        '− Service agent IAM panel replaced',
        '~ CMEK Key v1 scheduled for destruction (30 d window)',
        '~ Key control → destroy 30 d!',
      ],
      metrics: { blocked: 5, secret: 'v2 pinned', keys: { v: 'destroy 30 d!', tone: 'bad' }, guardrail: 'Org Policy' },
      scene: scene(
        {
          db: box(116, 176, 'Orders DB Data', { icon: 'db', tone: 'red', state: 'down', sub: 'unreadable' }),
          dek: box(326, 176, 'Locked DEK', { icon: 'key', tone: 'red', sub: 'cannot unwrap' }),
          kmsZone: zone(624, 176, 316, 198, 'Cloud KMS', { tone: 'red', sub: 'destruction scheduled' }),
          kek: box(624, 176, 'CMEK Key v1', { icon: 'lock', tone: 'red', sub: '30 d timer ticking' }),
          shredPanel: panel(400, 396, 'Cryptographic shredding & Org Policy guard', [
            '! default destroy window: 30 days (min 24 h, max 120 d)',
            '+ enforce: constraints/cloudkms.minimumDestroyScheduledDuration',
            '# restore returns disabled; enable it to read',
          ], { w: 575 }),
        },
        {
          l1: link('db', 'dek', { style: 'fail', label: 'locked' }),
          l2: link('kek', 'dek', { style: 'fail', label: 'no unwrap' }),
        },
        [{ path: ['l2'], kind: 'denied', rate: 0.8 }],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap',
      body: [
        `<ul class="takeaways">
          <li><b>IAM</b> governs who acts; <b>Organization Policies</b> enforce resource settings even owners cannot bypass.</li>
          <li>Core constraints ban static keys, non-EU locations, public IPs, legacy ACLs and outside IAM domains.</li>
          <li>Store secrets as immutable versions in <b>Secret Manager</b> and pin deploys instead of <code>latest</code>.</li>
          <li>GCP uses <b>envelope encryption</b> everywhere; <b>Cloud KMS CMEK</b> puts wrapping keys under your control.</li>
          <li>Destroying a KMS key version shreds data permanently after the 30-day default window.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Global VPC & Regional Subnets</b>. How GCP’s global software-defined network connects regions cleanly.' },
      metrics: { blocked: 5, secret: 'v2 pinned', keys: { v: 'destroy 30 d!', tone: 'bad' }, guardrail: 'Org Policy' },
      scene: scene(
        {
          db: box(116, 176, 'Orders DB Data', { icon: 'db', tone: 'red', state: 'down', sub: 'unreadable' }),
          dek: box(326, 176, 'Locked DEK', { icon: 'key', tone: 'red', sub: 'cannot unwrap' }),
          kmsZone: zone(624, 176, 316, 198, 'Cloud KMS', { tone: 'red', sub: 'destruction scheduled' }),
          kek: box(624, 176, 'CMEK Key v1', { icon: 'lock', tone: 'red', sub: '30 d timer ticking' }),
          shredPanel: panel(400, 396, 'Cryptographic shredding & Org Policy guard', [
            '! default destroy window: 30 days (min 24 h, max 120 d)',
            '+ enforce: constraints/cloudkms.minimumDestroyScheduledDuration',
            '# restore returns disabled; enable it to read',
          ], { w: 575 }),
        },
        {
          l1: link('db', 'dek', { style: 'fail', label: 'locked' }),
          l2: link('kek', 'dek', { style: 'fail', label: 'no unwrap' }),
        },
        [{ path: ['l2'], kind: 'denied', rate: 0.8 }],
      ),
    },
  ],
};
