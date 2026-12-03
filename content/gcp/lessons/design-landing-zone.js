import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// The cast: Org/Identity/CI on left, Shared VPC/Guardrails in center, Team Projects/Ops on right.
const orgNode = (x = 98, y = 180, o = {}) => box(x, y, 'Organization', { icon: 'bank', tone: 'amber', sub: 'nimbus.shop', ...o });

export default {
  id: 'design-landing-zone',
  title: 'Design a Multi-Team Landing Zone',
  summary: 'Scale Org, Folders, Shared VPC, IAP, keyless CI/CD, Org Policies, and central Audit/Billing safely.',
  minutes: 11,
  level: 'advanced',
  metrics: [
    { key: 'teams', label: 'Teams isolated', better: 'higher' },
    { key: 'drift', label: 'Drift items', better: 'lower' },
    { key: 'keys', label: 'Keys', better: 'lower' },
  ],
  legend: [
    ['token', 'IAM / OIDC / policy'],
    ['http', 'VPC / IAP / deploy'],
    ['ack', 'allowed / reply'],
    ['metric', 'audit / billing'],
    ['fail', 'blocked / key leak'],
  ],
  goals: [
    { text: 'Why ad-hoc projects cause CIDR collisions, firewall drift, and static key leaks', step: 2 },
    { text: 'How Organization and Folders isolate Production and Non-Prod team projects', step: 3 },
    { text: 'How five Organization Policies lock domains, keys, external IPs, buckets, and EU regions', step: 4 },
    { text: 'How Shared VPC, Cloud NAT, restricted VIPs, and Identity-Aware Proxy secure networks', step: 5 },
    { text: 'How Workload Identity Federation and Cloud Deploy ship without static keys', step: 7 },
    { text: 'How aggregated audit sinks and BigQuery Billing Export centralize governance', step: 8 },
  ],
  quiz: [
    {
      q: 'Three Nimbus Shop teams create standalone VPCs, collide on <code>10.10.0.0/20</code>, and duplicate firewall rules. Which network layout fixes both?',
      options: [
        'Use VPC Network Peering with custom routes to merge overlapping CIDRs',
        'Put central subnets and firewalls in a Shared VPC Host Project',
        'Route team VPCs privately through Private Google Access restricted VIPs',
      ],
      answer: 1,
      why: 'Shared VPC centralizes subnets, Cloud NAT, and firewalls in a Host Project while keeping IAM, quotas, and billing isolated per team Service Project.',
    },
    {
      q: 'Platform engineers enforce <code>constraints/iam.disableServiceAccountKeyCreation</code> at the Organization root. Who can bypass it in a child project?',
      options: [
        'Any developer holding roles/owner on their own child team project',
        'Any workload running with roles/iam.serviceAccountTokenCreator',
        'Nobody unless an Org Policy Admin sets a scoped folder or project override',
      ],
      answer: 2,
      why: 'Organization Policies inherit downward across folders and projects, overriding even <code>roles/owner</code> unless an Org Policy Admin explicitly sets a scoped override.',
    },
    {
      q: 'An engineer needs emergency SSH access to a private VM with no public IP behind Shared VPC. Which rule allows Identity-Aware Proxy tunneling safely?',
      options: [
        'Allow TCP port 22 ingress strictly from 35.235.240.0/20 to the VM',
        'Allow TCP port 22 ingress from 199.36.153.4/30 (the Restricted VIP)',
        'Allow TCP port 22 ingress from 10.10.5.0/24 inside the Shared VPC',
      ],
      answer: 0,
      why: 'Identity-Aware Proxy forwards SSH/RDP tunnels from <code>35.235.240.0/20</code> after verifying <code>roles/iap.tunnelResourceAccessor</code>, while <code>199.36.153.4/30</code> is for VPC-SC Google APIs.',
    },
    {
      q: 'How does Nimbus Shop eliminate the final static JSON key from external CI/CD deployments across team projects?',
      options: [
        'Store one encrypted static JSON key inside each Git repository secret',
        'Fetch 1-hour tokens from the VM Metadata Server 169.254.169.254 in Git CI',
        'Exchange OIDC tokens at sts.googleapis.com via Workload Identity Federation',
      ],
      answer: 2,
      why: '<code>sts.googleapis.com</code> accepts the GitHub OIDC token, and that federated token lasts only as long as the JWT. <code>iamcredentials</code> then mints the 1-hour access token. A GitHub runner is outside GCP, so it has no metadata server at <code>169.254.169.254</code>.',
    },
    {
      q: 'Why does Nimbus Shop export Org Audit Logs via an aggregated sink into a locked <code>nimbus-ops</code> bucket instead of leaving logs only in team projects?',
      options: [
        'Individual projects discard Admin Activity audit logs after 24 hours',
        'Central locked retention prevents team project admins from altering logs',
        'Aggregated sinks automatically anonymize IAM tokens and billing SKUs',
      ],
      answer: 1,
      why: 'Admin Activity already stays 400 days in <code>_Required</code>, and that bucket cannot be edited. Shutting down the team project still deletes that copy. A retention-locked bucket in <code>nimbus-ops</code> keeps a copy team admins cannot shorten. A sink does not anonymize tokens or SKUs.',
    },
  ],
  steps: [
    {
      short: 'One project',
      chapter: 'setup',
      title: 'Startups outgrow one shared project quickly',
      body: [
        'Early on, Storefront, Checkout, and Analytics share one project (<code>nimbus-all</code>) without a <span class="term">landing zone</span>, a pre-configured foundation for IAM, networks, and billing.',
        'Personal user roles, public VM IPs, open bucket ACLs, and unpinned regions leave 4 drift items alongside 3 exported JSON keys.',
      ],
      callout: { kind: 'tip', text: 'One shared project moves fast on day one, yet a dev cleanup script or load test can hurt production.' },
      metrics: { teams: 0, drift: 4, keys: 3 },
      scene: scene(
        {
          teams: box(94, 180, '3 Product Teams', { icon: 'users', tone: 'slate', sub: 'personal IAM + keys' }),
          allProj: zone(530, 180, 476, 232, 'Single Project: nimbus-all', { tone: 'amber', sub: 'shared quotas + 3 SA keys' }),
          store: box(414, 126, 'Store + Checkout', { icon: 'cart', tone: 'orange', sub: 'public IP · personal editor' }),
          ana: box(648, 126, 'Analytics Jobs', { icon: 'chart', tone: 'violet', sub: 'competes for quota' }),
          keysBox: box(530, 250, '3 Static JSON Keys', { icon: 'key', tone: 'red', sub: 'exported to laptops' }),
          info: panel(400, 418, 'Single-project startup state', [
            '! zero isolation : dev tests share prod quotas and IAM scope',
            '! 3 exported JSON keys + 4 ad-hoc config drift items',
          ], { w: 580 }),
        },
        {
          t2p: link('teams', 'store', { fromSide: 'r', toSide: 'l', tone: 'amber', label: 'broad IAM', labelAt: 0.72 }),
          k2t: link('keysBox', 'teams', { fromSide: 'l', toSide: 'b', tone: 'red', label: 'sa-key.json', labelAt: 0.55 }),
        },
        [
          { path: ['t2p'], kind: 'http', rate: 0.7 },
          { path: ['k2t'], kind: 'fail', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Team sprawl',
      chapter: 'problem',
      title: 'Ad-hoc team projects trigger CIDR collisions and policy drift',
      body: [
        'Splitting teams into separate ad-hoc projects without central rules backfires: Storefront and Checkout both pick <code>10.10.0.0/20</code> and cannot peer privately.',
        'The 4 startup drift items remain. Copied firewalls and this CIDR clash join them. Drift items are now 6, and a 4th static JSON key leaks into CI logs.',
      ],
      callout: { kind: 'warn', text: 'Separate projects without shared hierarchy, network ownership, and guardrails trade one blast radius for unmanageable sprawl.' },
      changes: [
        '+ Store Project, Checkout Project, Analytics Project',
        '− 3 Product Teams, Single Project: nimbus-all, Store + Checkout, Analytics Jobs, 3 Static JSON Keys',
        '~ Teams isolated 0 → 3 (ad-hoc) · Drift items 4 → 6 · Keys 3 → 4',
      ],
      metrics: { teams: { v: '3 (ad-hoc)', tone: 'warn' }, drift: { v: 6, tone: 'bad' }, keys: { v: 4, tone: 'bad' } },
      scene: scene(
        {
          sProj: box(156, 108, 'Store Project', { icon: 'cart', tone: 'red', sub: '10.10.0.0/20 · key #1' }),
          cProj: box(156, 266, 'Checkout Project', { icon: 'service', tone: 'red', sub: '10.10.0.0/20 · key #2', tags: [tag('public VM IP', 'red')] }),
          aProj: box(636, 186, 'Analytics Project', { icon: 'chart', tone: 'violet', sub: '10.30.0.0/16 · keys #3–4', tags: [tag('6 drift items!', 'red')] }),
          info: panel(400, 418, 'Why ad-hoc multi-project splits fail', [
            '! overlapping 10.10.0.0/20 CIDRs block private team peering',
            '! duplicated IAM & firewalls = 6 drift items, 4 JSON keys',
          ], { w: 585 }),
        },
        {
          clash: link('sProj', 'cProj', { fromSide: 'b', toSide: 't', heads: 'both', style: 'fail', label: 'CIDR clash', labelAt: 0.76 }),
        },
        [
          { path: ['clash'], kind: 'fail', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Org+Folders',
      chapter: 'solution',
      title: 'Anchor teams under an Organization, Folders, and isolated Projects',
      body: [
        'Anchor teams under an Organization via <code>cloudresourcemanager.googleapis.com</code> and separate <code>Production</code> from <code>Non-Prod</code> Folders.',
        'Grant Google Groups least-privilege roles per project. That clears the one personal-IAM drift item. Drift items are now 5, and each project keeps its own quota.',
      ],
      callout: { kind: 'insight', text: 'Policies inherit downward from Organization to Folders to Projects, while each project isolates APIs, quotas, and blast radius.' },
      changes: [
        '+ Organization, Folder: Production, Folder: Non-Prod',
        '− Store Project, Checkout Project, Analytics Project',
        '~ Teams isolated 3 (ad-hoc) → 3 · Drift items 6 → 5',
      ],
      metrics: { teams: { v: 3, tone: 'good' }, drift: { v: 5, tone: 'warn' }, keys: { v: 4, tone: 'bad' } },
      scene: scene(
        {
          org: orgNode(98, 180),
          prodF: zone(508, 120, 416, 174, 'Folder: Production', { tone: 'blue', sub: 'strict inherit' }),
          p1: box(412, 98, 'store-prod', { icon: 'cart', tone: 'orange', h: 42 }),
          p2: box(602, 98, 'checkout-prod', { icon: 'service', tone: 'blue', h: 42 }),
          p3: box(508, 166, 'analytics-prod', { icon: 'chart', tone: 'violet', h: 42 }),
          nonProdF: zone(508, 276, 416, 100, 'Folder: Non-Prod', { tone: 'teal', sub: 'dev + staging' }),
          np1: box(508, 286, 'dev / staging sandboxes', { icon: 'layers', tone: 'teal', h: 42 }),
          info: panel(400, 418, 'Hierarchy & group isolation', [
            '+ Org → Folders (Prod / Non-Prod) → isolated team Projects',
            '+ roles/resourcemanager.projectCreator scoped per folder',
          ], { w: 590 }),
        },
        {
          o2p: link('org', 'prodF', { fromSide: 'r', toSide: 'l', fromShift: -10, mid: 0.45, labelAt: 0.74, tone: 'blue', label: 'prod' }),
          o2n: link('org', 'nonProdF', { fromSide: 'r', toSide: 'l', fromShift: 10, mid: 0.45, labelAt: 0.74, tone: 'teal', label: 'non-prod' }),
        },
        [
          { path: ['o2p'], kind: 'token', rate: 0.7 },
          { path: ['o2n'], kind: 'token', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'Org Policies',
      chapter: 'solution',
      title: 'Organization Policies lock domains, keys, IPs, buckets, and regions',
      body: [
        'Five Organization Policy constraints bind project owners from the Org root, through <code>orgpolicy.googleapis.com</code>.',
        'They block new keys, outside domains, public VM IPs, legacy ACLs, and locations outside <code>in:eu-locations</code>. Keys are now 1. Drift items are now 2.',
      ],
      callout: { kind: 'tip', text: 'A JSON key does not expire on its own, so delete the 3 app keys. Firewalls and the CIDR clash are the drift left.' },
      changes: [
        '+ Org Policy Gate, Non-Compliant Create, Compliant Teams',
        '− Folder: Production, prod projects, Folder: Non-Prod, dev / staging sandboxes',
        '~ Drift items 5 → 2 · Keys 4 → 1',
      ],
      metrics: { teams: 3, drift: { v: 2, tone: 'warn' }, keys: { v: 1, tone: 'warn' } },
      scene: scene(
        {
          org: orgNode(114, 180, { sub: 'orgpolicy.googleapis.com' }),
          gate: box(404, 180, 'Org Policy Gate', { icon: 'shield', tone: 'amber', sub: '5 baseline rules', tags: [tag('inherited downward', 'green')] }),
          badCall: box(684, 114, 'Non-Compliant Create', { icon: 'alert', tone: 'red', state: 'down', sub: 'JSON key / public IP' }),
          goodCall: box(684, 248, 'Compliant Teams', { icon: 'box', tone: 'green', sub: 'EU only · UBLA · keyless', tags: [tag('1 CI key left', 'amber')] }),
          info: panel(400, 404, 'Five Organization Policy constraints', [
            '+ constraints/iam.disableServiceAccountKeyCreation',
            '+ constraints/iam.allowedPolicyMemberDomains',
            '+ constraints/compute.vmExternalIpAccess',
            '+ constraints/storage.uniformBucketLevelAccess',
            '+ constraints/gcp.resourceLocations = in:eu-locations',
          ], { w: 560 }),
        },
        {
          o2g: link('org', 'gate', { tone: 'amber', label: 'enforce', labelAt: 0.45 }),
          g2b: link('gate', 'badCall', { fromSide: 'r', toSide: 'l', fromShift: -10, mid: 0.45, style: 'fail', label: 'blocked' }),
          g2g: link('gate', 'goodCall', { fromSide: 'r', toSide: 'l', fromShift: 10, mid: 0.45, tone: 'green', label: 'allowed' }),
        },
        [
          { path: ['o2g'], kind: 'token', rate: 0.8 },
          { path: ['g2g'], kind: 'ack', rate: 0.8 },
          { path: ['g2b'], kind: 'fail', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Shared VPC',
      chapter: 'solution',
      title: 'Shared VPC centralizes subnets, Cloud NAT, and restricted VIPs',
      body: [
        'Grant <code>roles/compute.xpnAdmin</code> at the Org or a Folder, not on the host project, so NetOps can enable Shared VPC on <code>nimbus-net-host</code>.',
        'Service projects use store-subnet <code>10.10.4.0/24</code> and checkout-subnet <code>10.10.5.0/24</code>. Host firewalls and Cloud NAT clear the copied rules and the clash. Drift items are now 0. API calls use <code>restricted.googleapis.com</code>.',
      ],
      callout: { kind: 'insight', text: 'Need separate VPCs instead of Shared VPC? Network Connectivity Center, <code>networkconnectivity.googleapis.com</code>, links them as hub spokes.' },
      changes: [
        '+ Host Project: nimbus-net-host, store-subnet, checkout-subnet, Cloud NAT, Restricted VIP, Google APIs',
        '− Organization, Org Policy Gate, Non-Compliant Create, Compliant Teams',
        '~ Drift items 2 → 0',
      ],
      metrics: { teams: 3, drift: { v: 0, tone: 'good' }, keys: { v: 1, tone: 'warn' } },
      scene: scene(
        {
          hostZ: zone(298, 178, 536, 250, 'Host Project: nimbus-net-host (Shared VPC)', { tone: 'blue', sub: 'nimbus-vpc · central NAT & rules' }),
          subS: box(154, 126, 'store-subnet', { icon: 'cart', tone: 'orange', sub: '10.10.4.0/24 · store-prod' }),
          subC: box(154, 244, 'checkout-subnet', { icon: 'service', tone: 'blue', sub: '10.10.5.0/24 · checkout-prod' }),
          nat: box(434, 126, 'Cloud NAT', { icon: 'globe', tone: 'teal', sub: 'outbound SNAT' }),
          vip: box(434, 244, 'Restricted VIP', { icon: 'split', tone: 'amber', sub: '199.36.153.4/30' }),
          extApis: box(690, 180, 'Google APIs', { icon: 'cloud', tone: 'green', sub: 'restricted.googleapis.com', tags: [tag('0 drift', 'green')] }),
          info: panel(400, 418, 'Central Shared VPC network', [
            '+ Org/Folder roles/compute.xpnAdmin attaches Service Projects',
            '+ restricted.googleapis.com routes VPC-SC APIs on backbone',
          ], { w: 615 }),
        },
        {
          s2n: link('subS', 'nat', { tone: 'teal', label: 'internet', labelAt: 0.48 }),
          c2v: link('subC', 'vip', { tone: 'amber', label: 'API VIP', labelAt: 0.48 }),
          v2a: link('vip', 'extApis', { fromSide: 'r', toSide: 'l', tone: 'green', label: 'private' }),
        },
        [
          { path: ['s2n'], kind: 'http', rate: 0.7 },
          { path: ['c2v', 'v2a'], kind: 'http', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'IAP SSH',
      chapter: 'technique',
      title: 'Identity-Aware Proxy grants SSH with zero public VM IPs',
      body: [
        'Without external VM IPs, operators reach private nodes safely through Identity-Aware Proxy (<code>iap.googleapis.com</code>).',
        'IAP verifies <code>roles/iap.tunnelResourceAccessor</code> first, then a Host VPC firewall rule allows TCP port 22 strictly from <code>35.235.240.0/20</code>.',
      ],
      callout: { kind: 'tip', text: 'Use <code>gcloud compute ssh --tunnel-through-iap</code> to drop bastion VMs and public SSH ports while auditing every tunnel.' },
      changes: [
        '+ Operator, IAP Tunnel Gate, Private Checkout VM',
        '− Host Project: nimbus-net-host, store-subnet, checkout-subnet, Cloud NAT, Restricted VIP, Google APIs',
      ],
      metrics: { teams: 3, drift: { v: 0, tone: 'good' }, keys: { v: 1, tone: 'warn' } },
      scene: scene(
        {
          admin: box(96, 180, 'Operator', { icon: 'user', tone: 'slate', sub: 'tunnel user IAM' }),
          iap: box(382, 180, 'IAP Tunnel Gate', { icon: 'shield', tone: 'amber', sub: '35.235.240.0/20 · IAM', tags: [tag('iap.googleapis.com', 'green')] }),
          vm: box(678, 180, 'Private Checkout VM', { icon: 'service', tone: 'blue', sub: '10.10.5.5 · 0 public IP', tags: [tag('SSH :22 via IAP', 'green')] }),
          info: panel(400, 412, 'Zero-bastion IAP SSH tunnel', [
            '+ firewall allow TCP:22 from 35.235.240.0/20 (IAP range)',
            '+ verifies roles/iap.tunnelResourceAccessor before tunnel',
          ], { w: 590 }),
        },
        {
          a2i: link('admin', 'iap', { tone: 'amber', label: 'HTTPS auth' }),
          i2v: link('iap', 'vm', { tone: 'green', label: 'TCP :22 tunnel' }),
        },
        [
          { path: ['a2i', 'i2v'], kind: 'http', bounce: true, back: 'ack', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Keyless CI',
      chapter: 'solution',
      title: 'Workload Identity Federation removes the last CI static key',
      body: [
        'GitHub sends its OIDC JWT to <code>sts.googleapis.com</code>. That token lasts only as long as the JWT. <code>iamcredentials.googleapis.com</code> then mints the 1-hour access token.',
        'A user-managed build account, <code>checkout-build</code>, holds <code>roles/logging.logWriter</code> and <code>roles/artifactregistry.writer</code>. It pushes scanned <code>@sha256</code> images for Cloud Deploy.',
      ],
      callout: { kind: 'insight', text: 'Scope Workload Identity Pool conditions to exact Git repositories and branches so forks never gain deploy tokens.' },
      changes: [
        '+ Git CI, STS + IAM Creds, Cloud Build + Reg, Cloud Deploy',
        '− Operator, IAP Tunnel Gate, Private Checkout VM',
        '~ Keys 1 → 0',
      ],
      metrics: { teams: 3, drift: 0, keys: { v: 0, tone: 'good' } },
      scene: scene(
        {
          git: box(96, 124, 'Git CI', { icon: 'code', tone: 'slate', sub: 'OIDC JWT' }),
          wif: box(228, 254, 'STS + IAM Creds', { icon: 'key', tone: 'amber', sub: 'JWT in, then 1h token', tags: [tag('repo-scoped', 'green')] }),
          ci: box(392, 124, 'Cloud Build + Reg', { icon: 'registry', tone: 'teal', sub: 'checkout-build · @sha256' }),
          cd: box(688, 124, 'Cloud Deploy', { icon: 'layers', tone: 'green', sub: 'canary → prod', tags: [tag('0 keys', 'green')] }),
          info: panel(400, 412, 'Keyless CI/CD pipeline (keys = 0)', [
            '+ sts.googleapis.com accepts the GitHub JWT',
            '+ iamcredentials mints the 1-hour token',
            '+ cloudbuild → artifactregistry (@sha256) → clouddeploy',
          ], { w: 615 }),
        },
        {
          g2w: link('git', 'wif', { fromSide: 'b', toSide: 'l', mid: 0.5, labelAt: 0.72, tone: 'amber', label: 'OIDC JWT' }),
          g2c: link('git', 'ci', { fromSide: 'r', toSide: 'l', tone: 'teal', label: 'trigger build' }),
          c2d: link('ci', 'cd', { fromSide: 'r', toSide: 'l', tone: 'green', label: 'promote @sha256' }),
        },
        [
          { path: ['g2w'], kind: 'token', bounce: true, back: 'ack', rate: 0.8 },
          { path: ['g2c', 'c2d'], kind: 'http', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Audit + Bill',
      chapter: 'technique',
      title: 'Centralize Audit Logs and Billing Export with an aggregated sink',
      body: [
        'An <span class="term">aggregated sink</span>, an Organization-level Cloud Logging sink with <code>--include-children</code>, copies Admin Activity logs into <code>nimbus-ops</code>. Data Access logs stay off by default except BigQuery.',
        'Export Cloud Billing (<code>cloudbilling.googleapis.com</code>) usage to BigQuery (<code>bigquery.googleapis.com</code>) with <code>env</code> and <code>team</code> labels.',
      ],
      callout: { kind: 'tip', text: 'Retention-locked GCS keeps the archive immutable, and <code>roles/billing.viewer</code> is console spend, not the BigQuery export.' },
      changes: [
        '+ Organization, Billing Account, Aggregated Sink, Project: nimbus-ops',
        '− Git CI, STS + IAM Creds, Cloud Build + Reg, Cloud Deploy',
      ],
      metrics: { teams: 3, drift: 0, keys: 0 },
      scene: scene(
        {
          org: orgNode(100, 118, { sub: 'folders + projects' }),
          bill: box(100, 248, 'Billing Account', { icon: 'card', tone: 'green', sub: 'cloudbilling · labels' }),
          sink: box(352, 118, 'Aggregated Sink', { icon: 'bell', tone: 'pink', sub: '--include-children' }),
          opsZ: zone(650, 180, 290, 244, 'Project: nimbus-ops', { tone: 'amber', sub: 'locked ops boundary' }),
          gcs: box(650, 118, 'GCS Audit Archive', { icon: 'disk', tone: 'teal', sub: 'locked retention (WORM)' }),
          bq: box(650, 248, 'BigQuery', { icon: 'chart', tone: 'violet', sub: 'audit + billing SKUs' }),
          info: panel(400, 418, 'Central audit & FinOps governance', [
            '+ Admin Activity: 400 d in _Required, copy in nimbus-ops',
            '+ Billing Export to BigQuery · labels env and team',
          ], { w: 615 }),
        },
        {
          o2s: link('org', 'sink', { fromSide: 'r', toSide: 'l', tone: 'pink', label: 'audit logs' }),
          s2g: link('sink', 'gcs', { fromSide: 'r', toSide: 'l', tone: 'teal', label: 'archive', labelAt: 0.45 }),
          s2b: link('sink', 'bq', { fromSide: 'r', toSide: 'l', toShift: -12, mid: 0.35, tone: 'violet', label: 'audit SQL', labelAt: 0.78 }),
          b2q: link('bill', 'bq', { fromSide: 'r', toSide: 'l', toShift: 12, tone: 'green', label: 'Billing Export', labelAt: 0.35 }),
        },
        [
          { path: ['o2s', 's2g'], kind: 'metric', rate: 0.7 },
          { path: ['o2s', 's2b'], kind: 'metric', rate: 0.7 },
          { path: ['b2q'], kind: 'metric', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Trade-offs',
      chapter: 'tradeoff',
      title: 'Balance central landing-zone guardrails with sandbox speed',
      body: [
        'A landing zone drives drift and static keys to zero, while centralizing Host VPC and Org Policy changes in a platform team.',
        'When researchers need an exception, an Org Policy Admin scopes a folder override onto <code>Sandbox</code> so <code>Production</code> inheritance stays locked.',
      ],
      callout: { kind: 'insight', text: 'Folder-scoped overrides let experimental sandboxes move fast without weakening guardrails inherited by Production.' },
      changes: [
        '+ Org + Policies, Shared VPC + IAP, Keyless CI/CD, Team Folders, Ops Governance',
        '− Organization, Billing Account, Aggregated Sink, Project: nimbus-ops, GCS Audit Archive, BigQuery',
      ],
      metrics: { teams: { v: 3, tone: 'good' }, drift: { v: 0, tone: 'good' }, keys: { v: 0, tone: 'good' } },
      scene: scene(
        {
          orgPol: box(100, 96, 'Org + Policies', { icon: 'bank', tone: 'amber', sub: '5 guardrails · folders' }),
          netHub: box(100, 188, 'Shared VPC + IAP', { icon: 'globe', tone: 'blue', sub: 'Host + NAT + VIP' }),
          ciHub: box(100, 280, 'Keyless CI/CD', { icon: 'registry', tone: 'teal', sub: 'WIF + Build + Deploy' }),
          teamsHub: box(402, 188, 'Team Folders', { icon: 'layers', tone: 'green', sub: 'Prod vs Sandbox override', tags: [tag('3 isolated teams', 'green')] }),
          opsHub: box(698, 188, 'Ops Governance', { icon: 'bell', tone: 'pink', sub: 'Audit Sink + Billing BQ', tags: [tag('drift 0 · keys 0', 'green')] }),
          info: panel(400, 418, 'Multi-team landing zone blueprint & trade-off', [
            '+ Security  : Org → Folders → Projects + Shared VPC + WIF CI',
            '> Trade-off : platform team owns Host VPC + Sandbox exceptions',
          ], { w: 625 }),
        },
        {
          o2t: link('orgPol', 'teamsHub', { fromSide: 'r', toSide: 'l', toShift: -14, mid: 0.6, labelAt: 0.35, tone: 'amber', label: 'guardrails' }),
          n2t: link('netHub', 'teamsHub', { fromSide: 'r', toSide: 'l', labelAt: 0.48, tone: 'blue', label: 'VPC+IAP' }),
          c2t: link('ciHub', 'teamsHub', { fromSide: 'r', toSide: 'l', toShift: 14, mid: 0.6, labelAt: 0.35, tone: 'teal', label: 'keyless CI' }),
          t2o: link('teamsHub', 'opsHub', { fromSide: 'r', toSide: 'l', labelAt: 0.5, tone: 'pink', label: 'logs/SKUs' }),
        },
        [
          { path: ['o2t'], kind: 'token', rate: 0.7 },
          { path: ['n2t'], kind: 'http', rate: 0.7 },
          { path: ['c2t'], kind: 'http', rate: 0.7 },
          { path: ['t2o'], kind: 'metric', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap',
      body: [
        `<ul class="takeaways">
          <li>Group projects under an <b>Organization</b> and <code>Production</code> / <code>Non-Prod</code> <b>Folders</b>.</li>
          <li>Enforce five <b>Organization Policies</b>, including domains and <code>in:eu-locations</code>.</li>
          <li>Centralize subnets, Cloud NAT, restricted VIPs, and <b>IAP</b> in <b>Shared VPC</b>.</li>
          <li>Ship with <b>Workload Identity Federation</b> and a user-managed build account. Keep 0 keys.</li>
          <li>Centralize <b>aggregated sinks</b> and <b>Billing Export</b> in <code>nimbus-ops</code>.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>When Not to Over-Engineer on GCP</b>. Match GCP complexity to real scale.' },
      metrics: { teams: { v: 3, tone: 'good' }, drift: { v: 0, tone: 'good' }, keys: { v: 0, tone: 'good' } },
      scene: scene(
        {
          orgPol: box(100, 96, 'Org + Policies', { icon: 'bank', tone: 'amber', sub: '5 guardrails · folders' }),
          netHub: box(100, 188, 'Shared VPC + IAP', { icon: 'globe', tone: 'blue', sub: 'Host + NAT + VIP' }),
          ciHub: box(100, 280, 'Keyless CI/CD', { icon: 'registry', tone: 'teal', sub: 'WIF + Build + Deploy' }),
          teamsHub: box(402, 188, 'Team Folders', { icon: 'layers', tone: 'green', sub: 'Prod vs Sandbox override', tags: [tag('3 isolated teams', 'green')] }),
          opsHub: box(698, 188, 'Ops Governance', { icon: 'bell', tone: 'pink', sub: 'Audit Sink + Billing BQ', tags: [tag('drift 0 · keys 0', 'green')] }),
          info: panel(400, 418, 'Multi-team landing zone blueprint & trade-off', [
            '+ Security  : Org → Folders → Projects + Shared VPC + WIF CI',
            '> Trade-off : platform team owns Host VPC + Sandbox exceptions',
          ], { w: 625 }),
        },
        {
          o2t: link('orgPol', 'teamsHub', { fromSide: 'r', toSide: 'l', toShift: -14, mid: 0.6, labelAt: 0.35, tone: 'amber', label: 'guardrails' }),
          n2t: link('netHub', 'teamsHub', { fromSide: 'r', toSide: 'l', labelAt: 0.48, tone: 'blue', label: 'VPC+IAP' }),
          c2t: link('ciHub', 'teamsHub', { fromSide: 'r', toSide: 'l', toShift: 14, mid: 0.6, labelAt: 0.35, tone: 'teal', label: 'keyless CI' }),
          t2o: link('teamsHub', 'opsHub', { fromSide: 'r', toSide: 'l', labelAt: 0.5, tone: 'pink', label: 'logs/SKUs' }),
        },
        [
          { path: ['o2t'], kind: 'token', rate: 0.7 },
          { path: ['n2t'], kind: 'http', rate: 0.7 },
          { path: ['c2t'], kind: 'http', rate: 0.7 },
          { path: ['t2o'], kind: 'metric', rate: 0.9 },
        ],
      ),
    },
  ],
};
