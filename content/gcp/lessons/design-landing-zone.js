import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// The cast: Org/Identity/CI on left, Shared VPC/Guardrails in center, Team Projects/Ops on right.
const orgNode = (x = 92, y = 180, o = {}) => box(x, y, 'Organization', { icon: 'bank', tone: 'amber', sub: 'nimbus.shop', ...o });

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
    ['token', 'IAM / OIDC / Org Policy'],
    ['http', 'private VPC / IAP / deploy'],
    ['ack', 'isolated / verified'],
    ['metric', 'audit / billing export'],
    ['denied', 'CIDR clash / drift / key'],
    ['fail', 'blocked by policy'],
  ],
  goals: [
    { text: 'Why ad-hoc projects cause CIDR collisions, firewall drift, and static key leaks', step: 2 },
    { text: 'How Organization and Folders isolate Production and Non-Prod team projects', step: 3 },
    { text: 'How Organization Policy guardrails enforce keyless auth, residency, and private buckets', step: 4 },
    { text: 'How Shared VPC, Cloud NAT, restricted VIPs, and Identity-Aware Proxy secure networks', step: 5 },
    { text: 'How Workload Identity Federation and Cloud Deploy deliver keyless releases', step: 7 },
    { text: 'How Sandbox folder overrides balance central landing-zone guardrails with speed', step: 9 },
  ],
  quiz: [
    {
      q: 'Three Nimbus Shop teams create standalone VPCs, collide on <code>10.10.0.0/20</code>, and duplicate firewall rules. Which network layout fixes both?',
      options: [
        'Enable auto-mode VPCs in every project and peer all teams in a mesh',
        'Put central subnets and firewalls in a Shared VPC Host Project',
        'Merge Storefront, Checkout, and Analytics back into one shared project',
      ],
      answer: 1,
      why: 'Shared VPC centralizes subnets, Cloud NAT, and firewalls in a Host Project while keeping IAM, quotas, and billing isolated per team Service Project.',
    },
    {
      q: 'Platform engineers enforce <code>constraints/iam.disableServiceAccountKeyCreation</code> at the Organization root. Which team can bypass it in a child project?',
      options: [
        'Any developer holding roles/editor on their own team project',
        'Any service account created with Cloud Build builder permissions',
        'Nobody in a child project unless a parent folder grants an override',
      ],
      answer: 2,
      why: 'Organization Policies inherit downward across all folders and projects, overriding project owners unless an authorized admin explicitly configures a scoped override.',
    },
    {
      q: 'An engineer needs emergency SSH access to a private VM with no public IP behind Shared VPC. Which rule allows Identity-Aware Proxy tunneling safely?',
      options: [
        'Allow SSH ingress strictly from 35.235.240.0/20 on TCP port 22',
        'Attach an ephemeral public IP to the VM whenever debugging starts',
        'Open 0.0.0.0/0 TCP port 22 and filter traffic inside local bashrc',
      ],
      answer: 0,
      why: 'Identity-Aware Proxy forwards SSH/RDP tunnels from 35.235.240.0/20 after verifying IAM roles/iap.tunnelResourceAccessor, removing public VM IPs completely.',
    },
    {
      q: 'How does Nimbus Shop eliminate the final static JSON key from external CI/CD deployments across team projects?',
      options: [
        'Store one encrypted RSA JSON key inside every Git repository secret',
        'Use Workload Identity Federation via sts.googleapis.com with Cloud Deploy',
        'Grant allUsers invoke permissions on every staging and prod Cloud Run job',
      ],
      answer: 1,
      why: 'Workload Identity Federation exchanges GitHub OIDC tokens at sts.googleapis.com for 1-hour tokens, feeding immutable @sha256 digests through Cloud Build and Cloud Deploy.',
    },
  ],
  steps: [
    {
      short: 'One project',
      chapter: 'setup',
      title: 'Startups outgrow one shared project quickly',
      body: [
        'Early on, Storefront, Checkout, and Analytics share a single project (<code>nimbus-all</code>) without a formal <span class="term">landing zone</span>.',
        'Shared quotas, personal user bindings, public VM IPs, and 3 exported JSON service account keys sit together under one blast radius.',
      ],
      callout: { kind: 'tip', text: 'A single startup project moves fast on day one, yet a single dev cleanup script or load test can hurt production.' },
      metrics: { teams: 1, drift: 4, keys: 3 },
      scene: scene(
        {
          teams: box(104, 180, '3 Product Teams', { icon: 'users', tone: 'slate', sub: 'personal emails + keys' }),
          allProj: zone(528, 180, 468, 232, 'Single Project: nimbus-all', { tone: 'amber', sub: 'shared quotas + 3 SA keys' }),
          store: box(412, 126, 'Store + Checkout', { icon: 'cart', tone: 'orange', sub: 'public IP + editor' }),
          ana: box(646, 126, 'Analytics Jobs', { icon: 'chart', tone: 'violet', sub: 'competes for quota' }),
          keysBox: box(528, 250, '3 Static JSON Keys', { icon: 'key', tone: 'red', sub: 'on laptops & CI' }),
          basePanel: panel(400, 418, 'Single-project startup state', [
            '! zero isolation : dev tests share prod quotas and IAM scope',
            '! 3 exported JSON keys + 4 ad-hoc config drift items',
          ], { w: 580 }),
        },
        {
          t2p: link('teams', 'store', { fromSide: 'r', toSide: 'l', tone: 'amber', label: 'broad IAM' }),
          t2k: link('teams', 'keysBox', { fromSide: 'b', toSide: 'l', tone: 'red', label: 'sa-key.json' }),
        },
        [
          { path: ['t2p'], kind: 'http', rate: 0.7 },
          { path: ['t2k'], kind: 'denied', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Team sprawl',
      chapter: 'problem',
      title: 'Ad-hoc team projects trigger CIDR collisions and policy drift',
      body: [
        'Splitting teams into separate ad-hoc projects without central rules backfires: two teams both pick <code>10.10.0.0/20</code> and cannot link privately.',
        'Firewalls drift to 6 inconsistent rules, and another static JSON key leaks into CI logs (4 keys total).',
      ],
      callout: { kind: 'warn', text: 'Creating projects without shared hierarchy, network ownership, and guardrails trades one blast radius for unmanageable sprawl.' },
      changes: [
        '+ Store Project, Checkout Project, Analytics Project and Why ad-hoc multi-project splits fail panel',
        '− 3 Product Teams, Single Project: nimbus-all, Store + Checkout, Analytics Jobs, 3 Static JSON Keys and Single-project startup state panel hidden',
        '~ Drift items 4 → 6 · Keys 3 → 4',
      ],
      metrics: { teams: 1, drift: { v: 6, tone: 'bad' }, keys: { v: 4, tone: 'bad' } },
      scene: scene(
        {
          sProj: box(132, 114, 'Store Project', { icon: 'cart', tone: 'red', sub: '10.10.0.0/20 · key #1', tags: [tag('CIDR clash!', 'red')] }),
          cProj: box(132, 248, 'Checkout Project', { icon: 'service', tone: 'red', sub: '10.10.0.0/20 · key #2', tags: [tag('public VM IP', 'red')] }),
          aProj: box(666, 180, 'Analytics Project', { icon: 'chart', tone: 'amber', sub: 'drifted IAM · keys #3-4', tags: [tag('6 drift items!', 'red')] }),
          sprawlPanel: panel(400, 418, 'Why ad-hoc multi-project splits fail', [
            '! overlapping 10.10.0.0/20 CIDRs block private team peering',
            '! duplicated firewalls, public IPs, and 4 static JSON keys',
          ], { w: 585 }),
        },
        {
          clash: link('sProj', 'cProj', { fromSide: 'b', toSide: 't', style: 'fail', label: 'IP clash' }),
          drift: link('sProj', 'aProj', { fromSide: 'r', toSide: 'l', tone: 'red', label: 'drifted rules' }),
        },
        [
          { path: ['clash'], kind: 'fail', rate: 0.9 },
          { path: ['drift'], kind: 'denied', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Org+Folders',
      chapter: 'solution',
      title: 'Anchor teams under an Organization, Folders, and isolated Projects',
      body: [
        'Establish a company-owned <span class="term">Organization</span> via <code>cloudresourcemanager.googleapis.com</code> and group environments under <span class="term">Folders</span> (<code>Production</code> and <code>Non-Prod</code>).',
        'Assign Google Groups least-privilege roles per isolated team project, isolating all 3 teams with clean quota and IAM boundaries.',
      ],
      callout: { kind: 'insight', text: 'Policies inherit strictly downward from Organization to Folders to Projects, while projects isolate APIs, quotas, and blast radius.' },
      changes: [
        '+ Organization, Folder: Production, Folder: Non-Prod, store-prod, checkout-prod, analytics-prod, dev sandboxes, nimbus-ops and Hierarchy & group isolation panel',
        '− Store Project, Checkout Project, Analytics Project and Why ad-hoc multi-project splits fail panel hidden',
        '~ Teams isolated 1 → 3 · Drift items 6 → 4',
      ],
      metrics: { teams: { v: 3, tone: 'good' }, drift: 4, keys: 4 },
      scene: scene(
        {
          org: orgNode(88, 180),
          prodF: zone(392, 130, 320, 178, 'Folder: Production', { tone: 'blue', sub: 'strict inherit' }),
          p1: box(310, 108, 'store-prod', { icon: 'cart', tone: 'orange', h: 42 }),
          p2: box(470, 108, 'checkout-prod', { icon: 'service', tone: 'blue', h: 42 }),
          p3: box(392, 184, 'analytics-prod', { icon: 'chart', tone: 'violet', h: 42 }),
          nonProdF: zone(392, 286, 320, 100, 'Folder: Non-Prod', { tone: 'teal', sub: 'dev + stage' }),
          np1: box(392, 294, 'dev / staging sandboxes', { icon: 'layers', tone: 'teal', h: 42 }),
          opsProj: box(704, 180, 'nimbus-ops', { icon: 'shield', tone: 'amber', sub: 'audit + billing' }),
          orgPanel: panel(400, 420, 'Hierarchy & group isolation', [
            '+ Org -> Folders (Prod / Non-Prod) -> isolated team Projects',
            '+ roles/resourcemanager.projectCreator scoped per folder',
          ], { w: 590 }),
        },
        {
          o2p: link('org', 'prodF', { fromSide: 'r', toSide: 'l', fromShift: -10, mid: 0.45, tone: 'blue', label: 'prod' }),
          o2n: link('org', 'nonProdF', { fromSide: 'r', toSide: 'l', fromShift: 10, mid: 0.45, tone: 'teal', label: 'non-prod' }),
          p2o: link('prodF', 'opsProj', { fromSide: 'r', toSide: 'l', tone: 'amber', label: 'govern' }),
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
      title: 'Organization Policy guardrails lock keys, IPs, buckets, and regions',
      body: [
        'Enforce hard <span class="term">Organization Policy</span> constraints via <code>orgpolicy.googleapis.com</code> at the Org root so project admins cannot weaken security.',
        'Ban new static SA keys, block external VM IPs, require uniform bucket access, and pin regions via <code>constraints/gcp.resourceLocations</code>.',
      ],
      callout: { kind: 'tip', text: 'Org Policies govern allowed resource states; even a project owner cannot mint JSON keys or open legacy bucket ACLs.' },
      changes: [
        '+ Org Policy Gate, Non-Compliant Create, Compliant Teams and Org-wide policy guardrails panel',
        '− Folder: Production, Folder: Non-Prod, store-prod, checkout-prod, analytics-prod, dev sandboxes, nimbus-ops and Hierarchy & group isolation panel hidden',
        '~ Drift items 4 → 2 · Keys 4 → 1',
      ],
      metrics: { teams: 3, drift: 2, keys: 1 },
      scene: scene(
        {
          org: orgNode(114, 180, { sub: 'orgpolicy.googleapis.com' }),
          gate: box(404, 180, 'Org Policy Gate', { icon: 'shield', tone: 'amber', sub: '4 core guardrails', tags: [tag('inherited downward', 'green')] }),
          badCall: box(684, 114, 'Non-Compliant Create', { icon: 'alert', tone: 'red', state: 'down', sub: 'JSON key / public IP' }),
          goodCall: box(684, 248, 'Compliant Teams', { icon: 'box', tone: 'green', sub: 'EU/US · UBLA · keyless', tags: [tag('1 legacy CI key left', 'amber')] }),
          polPanel: panel(400, 412, 'Org-wide policy guardrails', [
            '+ constraints/iam.disableServiceAccountKeyCreation',
            '+ constraints/compute.vmExternalIpAccess & gcp.resourceLocations',
            '+ constraints/storage.uniformBucketLevelAccess',
          ], { w: 620 }),
        },
        {
          o2g: link('org', 'gate', { tone: 'amber', label: 'enforce' }),
          g2b: link('gate', 'badCall', { fromSide: 'r', toSide: 'l', fromShift: -10, mid: 0.45, style: 'fail', label: 'blocked' }),
          g2g: link('gate', 'goodCall', { fromSide: 'r', toSide: 'l', fromShift: 10, mid: 0.45, tone: 'green', label: 'allowed' }),
        },
        [
          { path: ['o2g', 'g2g'], kind: 'ack', rate: 0.8 },
          { path: ['g2b'], kind: 'fail', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Shared VPC',
      chapter: 'solution',
      title: 'Shared VPC centralizes subnets, Cloud NAT, and restricted VIPs',
      body: [
        'Move networking into one <span class="term">Host Project</span> (<code>nimbus-net-host</code>, <code>roles/compute.xpnAdmin</code>) running <span class="term">Shared VPC</span>.',
        'Attach team <span class="term">Service Projects</span> to disjoint subnets, give private VMs Cloud NAT for outbound SNAT, and route Google APIs via <code>restricted.googleapis.com</code>.',
      ],
      callout: { kind: 'insight', text: 'Shared VPC lets NetOps own CIDRs, firewalls, and Cloud NAT once while product teams deploy freely inside Service Projects.' },
      changes: [
        '+ Host Project: nimbus-net-host zone, Store Subnet, Checkout Subnet, Cloud NAT, Restricted VIP, Google APIs and Central Shared VPC network panel',
        '− Organization, Org Policy Gate, Non-Compliant Create, Compliant Teams and Org-wide policy guardrails panel hidden',
        '~ Drift items 2 → 0',
      ],
      metrics: { teams: 3, drift: { v: 0, tone: 'good' }, keys: 1 },
      scene: scene(
        {
          hostZ: zone(298, 178, 536, 250, 'Host Project: nimbus-net-host (Shared VPC)', { tone: 'blue', sub: 'roles/compute.xpnAdmin' }),
          subS: box(154, 126, 'Store Subnet', { icon: 'cart', tone: 'orange', sub: '10.10.0.0/22 · Svc Proj' }),
          subC: box(154, 244, 'Checkout Subnet', { icon: 'service', tone: 'blue', sub: '10.10.4.0/22 · Svc Proj' }),
          nat: box(434, 126, 'Cloud NAT', { icon: 'globe', tone: 'teal', sub: 'private egress SNAT' }),
          vip: box(434, 244, 'Restricted VIP', { icon: 'split', tone: 'amber', sub: '199.36.153.4/30' }),
          extApis: box(690, 180, 'Google APIs', { icon: 'cloud', tone: 'green', sub: 'restricted.googleapis.com', tags: [tag('0 drift', 'green')] }),
          vpcPanel: panel(400, 418, 'Central Shared VPC network', [
            '+ NetOps owns Host VPC, disjoint subnets, firewalls & Cloud NAT',
            '+ restricted.googleapis.com routes private API calls on backbone',
          ], { w: 615 }),
        },
        {
          s2n: link('subS', 'nat', { tone: 'teal', label: 'egress' }),
          c2v: link('subC', 'vip', { tone: 'amber', label: 'API' }),
          v2a: link('vip', 'extApis', { fromSide: 'r', toSide: 'l', tone: 'green', label: 'private' }),
        },
        [
          { path: ['s2n'], kind: 'http', rate: 0.7 },
          { path: ['c2v', 'v2a'], kind: 'token', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'IAP SSH',
      chapter: 'technique',
      title: 'Identity-Aware Proxy grants SSH with zero public VM IPs',
      body: [
        'Without external VM IPs, operators reach private nodes safely through <span class="term">Identity-Aware Proxy</span> (<code>iap.googleapis.com</code>).',
        'One Host VPC firewall rule allows TCP port 22 strictly from <code>35.235.240.0/20</code> (the Identity-Aware Proxy CIDR), checking caller IAM before opening tunnels.',
      ],
      callout: { kind: 'tip', text: 'Identity-Aware Proxy removes bastion VMs and public SSH ports while logging every tunnel session in Cloud Audit Logs.' },
      changes: [
        '+ Operator, IAP Tunnel Gate, Private Checkout VM and Zero-bastion IAP SSH tunnel panel',
        '− Host Project: nimbus-net-host zone, Store Subnet, Checkout Subnet, Cloud NAT, Restricted VIP, Google APIs and Central Shared VPC network panel hidden',
      ],
      metrics: { teams: 3, drift: 0, keys: 1 },
      scene: scene(
        {
          admin: box(96, 180, 'Operator', { icon: 'user', tone: 'slate', sub: 'tunnel user IAM' }),
          iap: box(382, 180, 'IAP Tunnel Gate', { icon: 'shield', tone: 'amber', sub: '35.235.240.0/20 · IAM', tags: [tag('iap.googleapis.com', 'green')] }),
          vm: box(678, 180, 'Private Checkout VM', { icon: 'service', tone: 'blue', sub: '10.10.4.8 · 0 public IP', tags: [tag('SSH :22 via IAP', 'green')] }),
          iapPanel: panel(400, 412, 'Zero-bastion IAP SSH tunnel', [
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
        'Replace the final CI JSON key with <span class="term">Workload Identity Federation</span>: external runners exchange OIDC tokens via <code>sts.googleapis.com</code> and <code>iamcredentials.googleapis.com</code>.',
        'Cloud Build (<code>cloudbuild.googleapis.com</code>) pushes scanned <code>@sha256</code> images to Artifact Registry, and Cloud Deploy promotes them to team Service Projects.',
      ],
      callout: { kind: 'insight', text: 'Scope Workload Identity Pool conditions to exact Git repositories and branches so forks never gain deploy tokens.' },
      changes: [
        '+ Git CI, STS + Creds, Build + Reg, Cloud Deploy and Keyless CI/CD pipeline (keys = 0) panel',
        '− Operator, IAP Tunnel Gate, Private Checkout VM and Zero-bastion IAP SSH tunnel panel hidden',
        '~ Keys 1 → 0',
      ],
      metrics: { teams: 3, drift: 0, keys: { v: 0, tone: 'good' } },
      scene: scene(
        {
          git: box(82, 180, 'Git CI', { icon: 'code', tone: 'slate', sub: 'OIDC JWT' }),
          wif: box(270, 180, 'STS + Creds', { icon: 'key', tone: 'amber', sub: '1h OIDC', tags: [tag('0 keys', 'green')] }),
          ci: box(478, 180, 'Build + Reg', { icon: 'registry', tone: 'teal', sub: '@sha256 scan' }),
          cd: box(696, 180, 'Cloud Deploy', { icon: 'layers', tone: 'green', sub: 'canary -> prod' }),
          ciPanel: panel(400, 412, 'Keyless CI/CD pipeline (keys = 0)', [
            '+ sts.googleapis.com + iamcredentials.googleapis.com (1h TTL)',
            '+ cloudbuild -> artifactregistry (@sha256) -> clouddeploy',
          ], { w: 615 }),
        },
        {
          g2w: link('git', 'wif', { tone: 'amber', label: 'OIDC' }),
          w2c: link('wif', 'ci', { tone: 'teal', label: 'build' }),
          c2d: link('ci', 'cd', { tone: 'green', label: 'promote' }),
        },
        [
          { path: ['g2w', 'w2c', 'c2d'], kind: 'token', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Audit + Bill',
      chapter: 'technique',
      title: 'Centralize Cloud Audit Logs and Billing Export in one ops project',
      body: [
        'Route organization-wide <span class="term">Admin Activity</span> and selected Data Access audit logs via Cloud Logging (<code>logging.googleapis.com</code>) into a dedicated <code>nimbus-ops</code> project.',
        'Enable Cloud Billing (<code>cloudbilling.googleapis.com</code>) <span class="term">Billing Export</span> to BigQuery (<code>bigquery.googleapis.com</code>) with mandatory <code>env</code> and <code>team</code> labels.',
      ],
      callout: { kind: 'tip', text: 'Isolating billing exports and immutable log archives inside nimbus-ops keeps security and finance data tamper-resistant from app admins.' },
      changes: [
        '+ Organization, Log Router + Billing, Project: nimbus-ops zone, BigQuery Export, GCS Audit Archive and Central audit & FinOps governance panel',
        '− Git CI, STS + Creds, Build + Reg, Cloud Deploy and Keyless CI/CD pipeline (keys = 0) panel hidden',
      ],
      metrics: { teams: 3, drift: 0, keys: 0 },
      scene: scene(
        {
          org: orgNode(96, 180, { sub: 'folders + projs' }),
          router: box(342, 180, 'Log Router + Billing', { icon: 'bell', tone: 'pink', sub: 'logging + cloudbilling' }),
          opsZ: zone(640, 180, 292, 240, 'Project: nimbus-ops', { tone: 'amber', sub: 'tamper-resistant' }),
          bq: box(640, 126, 'BigQuery Export', { icon: 'chart', tone: 'violet', sub: 'env + team SKUs + audit' }),
          gcs: box(640, 244, 'GCS Audit Archive', { icon: 'disk', tone: 'teal', sub: 'immutable compliance' }),
          govPanel: panel(400, 418, 'Central audit & FinOps governance', [
            '+ Admin Activity (always on, 400 d) + Billing Export -> BigQuery',
            '+ roles/billing.viewer gives finance team read-only SKU views',
          ], { w: 615 }),
        },
        {
          o2r: link('org', 'router', { tone: 'pink', label: 'stream' }),
          r2b: link('router', 'bq', { fromSide: 'r', toSide: 'l', fromShift: -10, mid: 0.45, tone: 'violet', label: 'SQL' }),
          r2g: link('router', 'gcs', { fromSide: 'r', toSide: 'l', fromShift: 10, mid: 0.45, tone: 'teal', label: 'archive' }),
        },
        [
          { path: ['o2r', 'r2b'], kind: 'metric', rate: 0.8 },
          { path: ['o2r', 'r2g'], kind: 'ack', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Trade-offs',
      chapter: 'tradeoff',
      title: 'Balance central landing-zone guardrails with sandbox speed',
      body: [
        'A multi-team landing zone drives drift and static keys to zero, while centralizing Host VPC and Org Policy stewardship in a platform team.',
        'When researchers need a brief exception, scope an Org Policy override strictly onto a <code>Sandbox</code> folder so <code>Production</code> inheritance stays locked.',
      ],
      callout: { kind: 'insight', text: 'Folder-scoped overrides let experimental sandboxes move fast without weakening guardrails inherited by Production.' },
      changes: [
        '+ Org + Policies, Shared VPC + IAP, Keyless CI/CD, Team Folders, Ops Governance and Multi-team landing zone blueprint & trade-off panel',
        '− Organization, Log Router + Billing, Project: nimbus-ops zone, BigQuery Export, GCS Audit Archive and Central audit & FinOps governance panel hidden',
      ],
      metrics: { teams: { v: 3, tone: 'good' }, drift: { v: 0, tone: 'good' }, keys: { v: 0, tone: 'good' } },
      scene: scene(
        {
          orgPol: box(104, 114, 'Org + Policies', { icon: 'bank', tone: 'amber', sub: '4 guardrails · folders' }),
          netHub: box(104, 248, 'Shared VPC + IAP', { icon: 'globe', tone: 'blue', sub: 'Host + NAT + VIP' }),
          ciHub: box(382, 114, 'Keyless CI/CD', { icon: 'registry', tone: 'teal', sub: 'WIF + Build + Deploy' }),
          teamsHub: box(382, 248, 'Team Folders', { icon: 'layers', tone: 'green', sub: 'Prod vs Sandbox override' }),
          opsHub: box(682, 180, 'Ops Governance', { icon: 'bell', tone: 'pink', sub: 'Audit Logs + Billing BQ', tags: [tag('drift 0 · keys 0', 'green')] }),
          lzPanel: panel(400, 418, 'Multi-team landing zone blueprint & trade-off', [
            '+ Security : Org -> Folders -> Projects + Shared VPC + WIF CI',
            '> Trade-off: platform team owns Host VPC + narrow Sandbox exceptions',
          ], { w: 625 }),
        },
        {
          o2c: link('orgPol', 'ciHub', { tone: 'amber', label: '0 keys' }),
          n2t: link('netHub', 'teamsHub', { tone: 'blue', label: 'subnets' }),
          c2o: link('ciHub', 'opsHub', { fromSide: 'r', toSide: 'l', mid: 0.45, tone: 'pink', label: 'audit' }),
          t2o: link('teamsHub', 'opsHub', { fromSide: 'r', toSide: 'l', mid: 0.45, tone: 'pink', label: 'SKUs' }),
        },
        [
          { path: ['o2c', 'c2o'], kind: 'token', rate: 0.8 },
          { path: ['n2t', 't2o'], kind: 'metric', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap',
      body: [
        `<ul class="takeaways">
          <li>Structure teams under an <b>Organization</b>, environment <b>Folders</b> (<code>Production</code> / <code>Non-Prod</code>), and isolated <b>Projects</b>.</li>
          <li>Enforce <b>Organization Policies</b> downward to ban static SA keys, external VM IPs, legacy bucket ACLs, and unapproved locations.</li>
          <li>Centralize subnets, firewalls, Cloud NAT, and <code>restricted.googleapis.com</code> in a <b>Shared VPC</b> <b>Host Project</b> with <b>Identity-Aware Proxy</b> SSH (<code>35.235.240.0/20</code>).</li>
          <li>Use <b>Workload Identity Federation</b> (<code>sts.googleapis.com</code>) with Cloud Build, Artifact Registry, and Cloud Deploy for keyless shipping.</li>
          <li>Aggregate Cloud Audit Logs and BigQuery <b>Billing Export</b> inside a tamper-resistant ops project, scoping any overrides to Sandbox folders.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next: When Not to Over-Engineer on GCP — knowing when simpler managed choices beat distributed complexity.' },
      metrics: { teams: { v: 3, tone: 'good' }, drift: { v: 0, tone: 'good' }, keys: { v: 0, tone: 'good' } },
      scene: scene(
        {
          orgPol: box(104, 114, 'Org + Policies', { icon: 'bank', tone: 'amber', sub: '4 guardrails · folders' }),
          netHub: box(104, 248, 'Shared VPC + IAP', { icon: 'globe', tone: 'blue', sub: 'Host + NAT + VIP' }),
          ciHub: box(382, 114, 'Keyless CI/CD', { icon: 'registry', tone: 'teal', sub: 'WIF + Build + Deploy' }),
          teamsHub: box(382, 248, 'Team Folders', { icon: 'layers', tone: 'green', sub: 'Prod vs Sandbox override' }),
          opsHub: box(682, 180, 'Ops Governance', { icon: 'bell', tone: 'pink', sub: 'Audit Logs + Billing BQ', tags: [tag('drift 0 · keys 0', 'green')] }),
          lzPanel: panel(400, 418, 'Multi-team landing zone blueprint & trade-off', [
            '+ Security : Org -> Folders -> Projects + Shared VPC + WIF CI',
            '> Trade-off: platform team owns Host VPC + narrow Sandbox exceptions',
          ], { w: 625 }),
        },
        {
          o2c: link('orgPol', 'ciHub', { tone: 'amber', label: '0 keys' }),
          n2t: link('netHub', 'teamsHub', { tone: 'blue', label: 'subnets' }),
          c2o: link('ciHub', 'opsHub', { fromSide: 'r', toSide: 'l', mid: 0.45, tone: 'pink', label: 'audit' }),
          t2o: link('teamsHub', 'opsHub', { fromSide: 'r', toSide: 'l', mid: 0.45, tone: 'pink', label: 'SKUs' }),
        },
        [
          { path: ['o2c', 'c2o'], kind: 'token', rate: 0.8 },
          { path: ['n2t', 't2o'], kind: 'metric', rate: 0.8 },
        ],
      ),
    },
  ],
};
