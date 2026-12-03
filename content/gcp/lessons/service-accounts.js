import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// The cast: workloads and developers on the left, auth/token brokers in the middle,
// nimbus-prod resources on the right.
const checkout = (y = 140, o = {}) => box(112, y, 'Checkout API', { icon: 'service', tone: 'blue', sub: 'Cloud Run', ...o });
const worker = (y = 265, o = {}) => box(112, y, 'Label Worker', { icon: 'truck', tone: 'teal', sub: 'Compute VM', ...o });
const db = (y = 140, o = {}) => box(674, y, 'Orders DB', { icon: 'db', tone: 'violet', sub: 'Cloud SQL', ...o });
const invBucket = (y = 265, o = {}) => box(674, y, 'Prod Invoices', { icon: 'disk', tone: 'teal', sub: 'bucket', ...o });

export default {
  id: 'service-accounts',
  title: 'Service Accounts & Keyless Auth',
  summary: 'Give every workload its own service account and authenticate with short-lived tokens instead of JSON keys.',
  minutes: 10,
  level: 'beginner',
  metrics: [
    { key: 'keys', label: 'Static keys', better: 'lower' },
    { key: 'ttl', label: 'Credential TTL' },
    { key: 'auth', label: 'Auth path' },
    { key: 'scope', label: 'Identity scope' },
  ],
  legend: [
    ['http', 'API / SQL call'],
    ['token', 'short-lived token'],
    ['ack', 'authenticated'],
    ['denied', 'leaked / over-broad'],
  ],
  goals: [
    { text: 'Why service accounts act as both a principal and a resource', step: 1 },
    { text: 'Why each workload needs a dedicated service account instead of the default one', step: 3 },
    { text: 'How the Metadata Server at 169.254.169.254 issues short-lived tokens without keys', step: 5 },
    { text: 'How developers impersonate service accounts without downloading JSON key files', step: 6 },
    { text: 'How Workload Identity Federation authenticates GitHub Actions and GKE pods', step: 7 },
  ],
  quiz: [
    {
      q: 'Why can someone who has <code>roles/iam.serviceAccountUser</code> on <code>checkout-sa</code> effectively access <code>Orders DB</code>?',
      options: [
        'Because serviceAccountUser promotes the caller into an Organization Owner',
        'Because deploying a VM or Cloud Run job with that SA inherits its permissions',
        'Because Cloud SQL disables IAM checks whenever a service account is listed',
      ],
      answer: 1,
      why: 'Anyone allowed to attach a service account to compute workloads gains access to whatever permissions that service account holds.',
    },
    {
      q: 'A teammate suggests downloading a service account JSON key file so Cloud Run and GitHub Actions can both authenticate. What is the safer alternative?',
      options: [
        'Attach dedicated SAs inside GCP and use Workload Identity Federation for CI',
        'Store the JSON key inside a base64 environment variable in the Git repository',
        'Grant the default Compute Engine service account roles/owner across the project',
      ],
      answer: 0,
      why: 'Workloads on GCP receive 1-hour tokens from the Metadata Server, and external CI exchanges OIDC tokens through sts.googleapis.com without static keys.',
    },
    {
      q: 'An engineer on a laptop needs to reproduce a bug as <code>checkout-sa</code> without creating a static JSON key. Which role lets them mint a short-lived token via <code>iamcredentials.googleapis.com</code>?',
      options: [
        '<code>roles/browser</code> to inspect project hierarchy metadata',
        '<code>roles/iam.denyAdmin</code> to override project deny rules',
        '<code>roles/iam.serviceAccountTokenCreator</code> to mint tokens',
      ],
      answer: 2,
      why: 'Service account impersonation uses roles/iam.serviceAccountTokenCreator to mint 1-hour OAuth 2.0 tokens while audit logs record the human caller.',
    },
    {
      q: 'What happens during GitHub Actions OIDC authentication with Workload Identity Federation?',
      options: [
        'GitHub exports a permanent Google JSON private key file during every workflow run',
        'A GitHub JWT goes to sts.googleapis.com, then iamcredentials mints a 1-hour token',
        'A workflow skips all IAM checks completely whenever it targets iam.googleapis.com',
      ],
      answer: 1,
      why: 'sts.googleapis.com accepts the GitHub OIDC token. The federated token lasts only as long as that JWT. roles/iam.workloadIdentityUser then lets iamcredentials mint a 1-hour access token.',
    },
  ],
  steps: [
    {
      short: 'Workload ID',
      chapter: 'setup',
      title: 'A service account is both a principal and a resource',
      body: [
        'Checkout runs on Cloud Run and needs to connect to Cloud SQL without human passwords.',
        'Nimbus Shop creates a <span class="term">service account</span> (<code>checkout-sa</code>), a workload identity that holds roles as a principal and enforces attach permissions as a resource.',
      ],
      callout: { kind: 'tip', text: 'Because a service account is also a resource, you control exactly which humans or pools can use it.' },
      metrics: { keys: 0, ttl: '3600 s', auth: 'attached SA', scope: 'workload' },
      scene: scene(
        {
          checkout: checkout(140, { sub: 'runs as checkout-sa' }),
          sa: box(392, 140, 'checkout-sa', { icon: 'key', tone: 'amber', sub: 'SA identity' }),
          db: db(140),
          inv: invBucket(265, { state: 'dim' }),
          info: panel(400, 398, 'Dual nature of a service account', [
            '+ as Principal : holds roles/cloudsql.client on DB',
            '+ as Resource  : owns IAM policy (who may attach?)',
            '# address: checkout-sa@nimbus-prod.iam.gserviceaccount.com',
          ], { w: 530 }),
        },
        {
          l1: link('checkout', 'sa', { tone: 'amber', label: 'runs as' }),
          l2: link('sa', 'db', { tone: 'violet', label: 'connect SQL' }),
        },
        [
          { path: ['l1'], kind: 'token', rate: 0.7 },
          { path: ['l2'], kind: 'http', bounce: true, back: 'ack', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Default SA',
      chapter: 'problem',
      title: 'Shared default service accounts with Editor violate isolation',
      body: [
        'Another team deploys Label Worker on the shared default Compute Engine service account, which still holds <code>roles/editor</code> on this project.',
        'Organizations created after May 3, 2024 do not get that Editor grant automatically. Both workloads still share one identity, so one compromise can read <code>Orders DB</code> and overwrite <code>Prod Invoices</code>.',
      ],
      callout: { kind: 'warn', text: 'Attaching a service account grants every permission it owns. Sharing one over-privileged identity collapses service isolation.' },
      changes: [
        '+ Label Worker & Default Compute SA replace checkout-sa',
        '− checkout-sa removed · Orders DB & Prod Invoices exposed',
        '~ Auth path → default SA · Identity scope → shared editor',
      ],
      metrics: { keys: 0, ttl: '3600 s', auth: 'default SA', scope: { v: 'shared editor', tone: 'bad' } },
      scene: scene(
        {
          checkout: checkout(140),
          worker: worker(265, { tags: [tag('compromised?', 'red')] }),
          sa: box(392, 202, 'Default Compute SA', { icon: 'key', tone: 'red', sub: 'roles/editor!', tags: [tag('project-wide', 'red')] }),
          db: db(140, { state: 'hot', tags: [tag('exposed!', 'red')] }),
          inv: invBucket(265, { state: 'hot', tags: [tag('write exposed!', 'red')] }),
          info: panel(400, 405, 'Blast radius of one shared default SA', [
            '! Label Worker only needs to print shipping labels',
            '! roles/editor lets it reach Orders DB and buckets',
          ], { w: 485 }),
        },
        {
          c1: link('checkout', 'sa', { style: 'dashed' }),
          w1: link('worker', 'sa', { tone: 'red', label: 'hijack' }),
          s1: link('sa', 'db', { tone: 'red', label: 'SQL admin' }),
          s2: link('sa', 'inv', { tone: 'red', label: 'object admin' }),
        },
        [
          { path: ['w1', 's1'], kind: 'denied', rate: 0.9 },
          { path: ['w1', 's2'], kind: 'denied', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Dedicated',
      chapter: 'solution',
      title: 'Give every workload one dedicated service account',
      body: [
        'Split identities into <code>checkout-sa</code> (<code>roles/cloudsql.client</code> on Orders DB) and <code>worker-sa</code> (scoped strictly to its shipping queue).',
        'Deployers need <code>roles/iam.serviceAccountUser</code> to attach an identity onto a service, so grant attach rights per service account rather than project-wide.',
      ],
      callout: { kind: 'insight', text: 'Think of one service account per microservice, just like one database user per application.' },
      changes: [
        '+ checkout-sa & worker-sa replace Default Compute SA',
        '− Default Compute SA retired · resources isolated',
        '~ Auth path → dedicated SAs · Identity scope → per service',
      ],
      metrics: { keys: 0, ttl: '3600 s', auth: 'dedicated SAs', scope: { v: 'per service', tone: 'good' } },
      scene: scene(
        {
          checkout: checkout(136),
          worker: worker(268),
          cSa: box(392, 136, 'checkout-sa', { icon: 'key', tone: 'amber', sub: 'cloudsql.client' }),
          wSa: box(392, 268, 'worker-sa', { icon: 'key', tone: 'amber', sub: 'queue worker only' }),
          db: db(136, { tags: [tag('scoped SQL', 'green')] }),
          inv: invBucket(268, { state: 'dim', tags: [tag('protected', 'slate')] }),
          info: panel(400, 405, 'Dedicated workload identities', [
            '+ deployers hold roles/iam.serviceAccountUser per SA',
            '+ compromising worker-sa cannot touch Orders DB',
          ], { w: 485 }),
        },
        {
          c1: link('checkout', 'cSa', { tone: 'amber', label: 'attach' }),
          w1: link('worker', 'wSa', { tone: 'amber', label: 'attach' }),
          s1: link('cSa', 'db', { tone: 'green', label: 'SQL client' }),
        },
        [{ path: ['c1', 's1'], kind: 'ack', rate: 0.8 }],
      ),
    },
    {
      short: 'JSON key',
      chapter: 'problem',
      title: 'Static JSON keys turn temporary access into permanent risk',
      body: [
        'To test locally and deploy from CI, a developer downloads a private JSON key file for <code>checkout-sa</code> and commits it into a local script.',
        'User-managed JSON keys never expire by default. Once leaked in Git history, laptops, or image layers, the file mints new 3600 s tokens forever.',
      ],
      callout: { kind: 'warn', text: 'Static JSON private keys are the number-one credential leak on Google Cloud.' },
      changes: [
        '+ sa-key.json & Leaked copy added',
        '− Label Worker, checkout-sa, worker-sa, Invoices & identities',
        '~ Static keys → 1 · Credential TTL → no expiry',
        '~ Auth path → static key · Identity scope → leaked secret',
      ],
      metrics: { keys: 1, ttl: { v: 'no expiry', tone: 'bad' }, auth: { v: 'static key', tone: 'bad' }, scope: { v: 'leaked secret', tone: 'bad' } },
      scene: scene(
        {
          checkout: checkout(140, { sub: 'uses sa-key.json' }),
          keyFile: box(382, 140, 'sa-key.json', { icon: 'file', tone: 'red', sub: 'private RSA key', tags: [tag('never expires!', 'red')] }),
          db: db(140, { state: 'hot', tags: [tag('open to key holder', 'red')] }),
          attacker: box(112, 266, 'Leaked copy', { icon: 'alert', tone: 'red', sub: 'Git history / fork' }),
          warnCard: panel(400, 405, 'Why static JSON keys fail in production', [
            '! private key proves identity without expiry or device check',
            '! manual rotation breaks apps if forgotten',
          ], { w: 500 }),
        },
        {
          d1: link('checkout', 'keyFile', { tone: 'red', label: 'export JSON' }),
          a1: link('attacker', 'keyFile', { tone: 'red', label: 'stolen', fromSide: 'r', toSide: 'b' }),
          a2: link('keyFile', 'db', { tone: 'red', label: 'permanent access' }),
        },
        [{ path: ['a1', 'a2'], kind: 'denied', rate: 1.0 }],
      ),
    },
    {
      short: 'Metadata',
      chapter: 'solution',
      title: 'Inside GCP, the Metadata Server mints short-lived tokens',
      body: [
        'Workloads running on Compute Engine, Cloud Run or GKE never need a JSON key file.',
        'Application Default Credentials query the link-local <span class="term">Metadata Server</span> at <code>169.254.169.254</code> (header <code>Metadata-Flavor: Google</code>) to fetch 3600 s (1 hour) OAuth 2.0 tokens.',
      ],
      callout: { kind: 'insight', text: 'Nothing sits on disk: tokens live in memory, cover one hour, and rotate automatically before expiry.' },
      changes: [
        '+ Cloud Run / Compute VM host, Metadata Server & token panel',
        '− Leaked copy & sa-key.json removed',
        '~ Static keys → 0 · Credential TTL → 3600 s',
        '~ Auth path → Metadata Server · Identity scope → runtime host',
      ],
      metrics: { keys: 0, ttl: { v: '3600 s', tone: 'good' }, auth: { v: 'Metadata Server', tone: 'good' }, scope: { v: 'runtime host', tone: 'good' } },
      scene: scene(
        {
          hostZone: zone(246, 186, 412, 238, 'Cloud Run / Compute VM host', { tone: 'blue' }),
          checkout: checkout(140, { x: 162, sub: 'ADC client SDK' }),
          meta: box(348, 232, 'Metadata Server', { icon: 'lock', tone: 'amber', sub: '169.254.169.254', tags: [tag('zero keys on disk', 'green')] }),
          db: db(140, { tags: [tag('1 h OAuth token', 'green')] }),
          noteCard: panel(400, 405, 'Keyless local token request', [
            '+ GET http://169.254.169.254/.../token',
            '+ header: Metadata-Flavor: Google',
            '> returns short-lived token (3600 s TTL)',
          ], { w: 460 }),
        },
        {
          m1: link('checkout', 'meta', { tone: 'amber', label: 'ADC', fromSide: 'b', toSide: 'l' }),
          m2: link('checkout', 'db', { tone: 'green', label: 'Bearer token' }),
        },
        [
          { path: ['m1'], kind: 'token', bounce: true, back: 'token', rate: 0.7 },
          { path: ['m2'], kind: 'http', bounce: true, back: 'ack', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Impersonate',
      chapter: 'technique',
      title: 'Developers impersonate service accounts without key files',
      body: [
        'On a developer laptop, there is no GCP Metadata Server. Still, Nimbus Shop refuses static JSON keys.',
        'Instead, an engineer holding <code>roles/iam.serviceAccountTokenCreator</code> uses <span class="term">service account impersonation</span> via <code>iamcredentials.googleapis.com</code> to mint a 1-hour token.',
      ],
      callout: { kind: 'tip', text: 'Most Cloud Audit Logs show both the human caller and the impersonated service account.' },
      changes: [
        '+ Dev laptop & IAM Credentials added',
        '− Host zone, Checkout API, Metadata & token request panel',
        '~ Auth path → impersonation · Identity scope → audited human',
      ],
      metrics: { keys: 0, ttl: '3600 s', auth: 'impersonation', scope: 'audited human' },
      scene: scene(
        {
          dev: box(100, 140, 'Dev laptop', { icon: 'user', tone: 'slate', sub: 'maya@nimbus.shop' }),
          iamCred: box(392, 240, 'IAM Credentials', { icon: 'shield', tone: 'amber', sub: 'iamcredentials.googleapis.com', tags: [tag('tokenCreator', 'blue')] }),
          db: db(140, { x: 682, tags: [tag('reads audited', 'green')] }),
          cmdPanel: panel(400, 396, 'Keyless local impersonation', [
            '+ gcloud config set auth/impersonate_service_account \\',
            '>   checkout-sa@nimbus-prod.iam.gserviceaccount.com',
            '+ audit log records caller + target SA (1 h TTL)',
          ], { w: 530 }),
        },
        {
          l1: link('dev', 'iamCred', { tone: 'amber', label: '1 h token', fromSide: 'b', toSide: 'l' }),
          l2: link('dev', 'db', { tone: 'green', label: 'Bearer token' }),
        },
        [
          { path: ['l1'], kind: 'token', bounce: true, back: 'token', rate: 0.7 },
          { path: ['l2'], kind: 'http', bounce: true, back: 'ack', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Federation',
      chapter: 'solution',
      title: 'Workload Identity Federation replaces CI keys with OIDC',
      body: [
        'GitHub Actions runs outside Google Cloud, yet deploying Checkout still needs zero stored secrets.',
        '<span class="term">Workload Identity Federation</span> exchanges a short-lived GitHub OIDC token at <code>sts.googleapis.com</code>, then uses <code>roles/iam.workloadIdentityUser</code> on <code>checkout-sa</code> to mint a 1-hour Google token.',
      ],
      callout: { kind: 'insight', text: 'Set the provider attribute condition to your repo and branch so a fork cannot impersonate production.' },
      changes: [
        '+ GitHub CI, STS API, Cloud Run & CI token exchange panel',
        '− Dev laptop, Orders DB & impersonation panel removed',
        '~ Auth path → OIDC federation · Identity scope → repo + branch',
      ],
      metrics: { keys: 0, ttl: '3600 s', auth: { v: 'OIDC federation', tone: 'good' }, scope: { v: 'repo + branch', tone: 'good' } },
      scene: scene(
        {
          gh: box(100, 140, 'GitHub CI', { icon: 'code', tone: 'slate', sub: 'OIDC JWT' }),
          sts: box(306, 244, 'STS API', { icon: 'shield', tone: 'amber', sub: 'sts.googleapis.com' }),
          iamCred: box(548, 244, 'IAM Credentials', { icon: 'key', tone: 'amber', sub: 'workloadIdentityUser' }),
          run: box(690, 140, 'Cloud Run', { icon: 'service', tone: 'blue', sub: 'checkout' }),
          wifPanel: panel(400, 396, 'Keyless CI token exchange', [
            '+ 1. GitHub mints short-lived repo OIDC JWT',
            '+ 2. attribute condition checks repo and branch',
            '+ 3. iamcredentials issues 1 h checkout-sa token',
          ], { w: 500 }),
        },
        {
          l1: link('gh', 'sts', { tone: 'amber', label: 'OIDC JWT', fromSide: 'b', toSide: 'l' }),
          l2: link('sts', 'iamCred', { tone: 'amber', label: 'STS token' }),
          l3: link('gh', 'run', { tone: 'green', label: 'deploy (1 h)' }),
        },
        [
          { path: ['l1', 'l2'], kind: 'token', bounce: true, back: 'token', rate: 0.7 },
          { path: ['l3'], kind: 'http', bounce: true, back: 'ack', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'GKE pods',
      chapter: 'technique',
      title: 'GKE Workload Identity isolates every Kubernetes pod',
      body: [
        'On GKE, sharing the node’s Metadata Server would give every pod on that VM identical GCP permissions.',
        'Workload Identity intercepts those calls per pod. You bind each Kubernetes ServiceAccount to its own GCP service account with <code>roles/iam.workloadIdentityUser</code>.',
      ],
      callout: { kind: 'tip', text: 'Two pods sharing one GKE node still carry separate IAM identities without ever mounting a JSON secret.' },
      changes: [
        '+ GKE Node, Pods, GKE Metadata, Orders DB & Prod Invoices',
        '− GitHub CI, STS API, IAM Credentials, Cloud Run & exchange',
        '~ Auth path → GKE Workload ID · Identity scope → per pod',
      ],
      metrics: { keys: 0, ttl: '3600 s', auth: 'GKE Workload ID', scope: { v: 'per pod', tone: 'good' } },
      scene: scene(
        {
          nodeZ: zone(244, 182, 412, 238, 'GKE Node (169.254.169.254)', { tone: 'orange' }),
          cPod: box(134, 134, 'Checkout Pod', { icon: 'service', tone: 'blue', sub: 'K8s SA: checkout' }),
          bPod: box(134, 242, 'Billing Pod', { icon: 'card', tone: 'green', sub: 'K8s SA: billing' }),
          gkeMeta: box(356, 188, 'GKE Metadata', { icon: 'shield', tone: 'amber', sub: 'workloadIdentityUser' }),
          db: db(134, { x: 682, tags: [tag('checkout-sa', 'blue')] }),
          inv: invBucket(242, { x: 682, tags: [tag('billing-sa', 'green')] }),
          panelGke: panel(400, 398, 'Per-pod IAM without node bloat', [
            '+ Checkout Pod maps K8s SA → checkout-sa (SQL)',
            '+ Billing Pod maps K8s SA  → billing-sa (GCS)',
            '# node VM SA holds zero app data permissions',
          ], { w: 495 }),
        },
        {
          p1: link('cPod', 'gkeMeta', { tone: 'blue', label: 'JWT' }),
          p2: link('bPod', 'gkeMeta', { tone: 'green', label: 'JWT' }),
          t1: link('gkeMeta', 'db', { tone: 'blue', label: 'SQL token', fromShift: -10 }),
          t2: link('gkeMeta', 'inv', { tone: 'green', label: 'GCS token', fromShift: 10 }),
        },
        [
          { path: ['p1', 't1'], kind: 'token', rate: 0.7 },
          { path: ['p2', 't2'], kind: 'token', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Keyless ops',
      chapter: 'tradeoff',
      title: 'Keyless auth wins everywhere except legacy appliances',
      body: [
        'By default, short-lived tokens expire within one hour, rotate automatically, and remove credential rotation fire drills across Cloud Run, GKE, VMs, laptops and CI.',
        'The narrow exception: legacy third-party appliances that cannot speak OIDC or STS yet. Even there, prefer organization rules banning keys anywhere else.',
      ],
      callout: { kind: 'warn', text: 'Isolate any unavoidable legacy key in its own minimal project and rotate it on a strict schedule.' },
      changes: [
        '+ GCP Workloads, CI/Laptop, Token Issuers, Prod Resources & static key panel',
        '− GKE Node, Checkout & Billing Pods, GKE Metadata, Orders DB & Invoices',
        '~ Auth path → keyless stack · Identity scope → all envs',
      ],
      metrics: { keys: 0, ttl: '3600 s', auth: { v: 'keyless stack', tone: 'good' }, scope: 'all envs' },
      scene: scene(
        {
          gcpRun: box(122, 112, 'GCP Workloads', { icon: 'service', tone: 'blue', sub: 'attached SA / pod ID' }),
          ciRun: box(122, 224, 'CI / Laptop', { icon: 'code', tone: 'slate', sub: 'OIDC / impersonate' }),
          stsBox: box(414, 168, 'Token Issuers', { icon: 'shield', tone: 'amber', sub: 'Metadata, STS & IAM Creds' }),
          targets: box(690, 168, 'Prod Resources', { icon: 'db', tone: 'violet', sub: 'SQL, Buckets, Pub/Sub', tags: [tag('0 static keys', 'green')] }),
          tradePanel: panel(400, 386, 'When is a static JSON key ever justified?', [
            '+ Keyless everywhere : GCP compute, GKE, OIDC CI, CLI',
            '! Rare fallback      : legacy system lacking OIDC/STS',
            '# isolate fallback SAs in a separate restricted project',
          ], { w: 515 }),
        },
        {
          l1: link('gcpRun', 'stsBox', { tone: 'blue', label: 'Metadata', toShift: -12 }),
          l2: link('ciRun', 'stsBox', { tone: 'amber', label: 'OIDC / CLI', toShift: 12 }),
          l3: link('stsBox', 'targets', { tone: 'green', label: '1 h token' }),
        },
        [
          { path: ['l1', 'l3'], kind: 'token', rate: 0.7 },
          { path: ['l2', 'l3'], kind: 'ack', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap',
      body: [
        `<ul class="takeaways">
          <li>A <b>service account</b> holds roles as a principal and controls attach rights as a resource.</li>
          <li>Give each workload a dedicated service account; retire shared default Editor identities.</li>
          <li>Inside GCP, workloads fetch 3600 s tokens from the <b>Metadata Server</b> (<code>169.254.169.254</code>).</li>
          <li>Developers use <b>impersonation</b> via <code>roles/iam.serviceAccountTokenCreator</code> with full audit trails.</li>
          <li>GitHub CI calls <code>sts.googleapis.com</code>. GKE pods use the metadata server. Both keep zero keys.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Org Policies, Secrets & Cloud KMS</b>. Hard configuration guardrails, versioned secrets and customer-managed keys.' },
      metrics: { keys: 0, ttl: '3600 s', auth: { v: 'keyless stack', tone: 'good' }, scope: 'all envs' },
      scene: scene(
        {
          gcpRun: box(122, 112, 'GCP Workloads', { icon: 'service', tone: 'blue', sub: 'attached SA / pod ID' }),
          ciRun: box(122, 224, 'CI / Laptop', { icon: 'code', tone: 'slate', sub: 'OIDC / impersonate' }),
          stsBox: box(414, 168, 'Token Issuers', { icon: 'shield', tone: 'amber', sub: 'Metadata, STS & IAM Creds' }),
          targets: box(690, 168, 'Prod Resources', { icon: 'db', tone: 'violet', sub: 'SQL, Buckets, Pub/Sub', tags: [tag('0 static keys', 'green')] }),
          tradePanel: panel(400, 386, 'When is a static JSON key ever justified?', [
            '+ Keyless everywhere : GCP compute, GKE, OIDC CI, CLI',
            '! Rare fallback      : legacy system lacking OIDC/STS',
            '# isolate fallback SAs in a separate restricted project',
          ], { w: 515 }),
        },
        {
          l1: link('gcpRun', 'stsBox', { tone: 'blue', label: 'Metadata', toShift: -12 }),
          l2: link('ciRun', 'stsBox', { tone: 'amber', label: 'OIDC / CLI', toShift: 12 }),
          l3: link('stsBox', 'targets', { tone: 'green', label: '1 h token' }),
        },
        [
          { path: ['l1', 'l3'], kind: 'token', rate: 0.7 },
          { path: ['l2', 'l3'], kind: 'ack', rate: 0.7 },
        ],
      ),
    },
  ],
};
