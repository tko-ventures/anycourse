import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// The cast: actors/attackers on the left, Armor/IAM/VPC-SC guardrails in center, nimbus-prod data on the right.
const auditLogs = (x = 678, y = 180, o = {}) => box(x, y, 'Cloud Audit Logs', { icon: 'bell', tone: 'pink', sub: 'logging.googleapis.com', ...o });
const bqBox = (x = 668, y = 148, o = {}) => box(x, y, 'BigQuery Tables', { icon: 'chart', tone: 'violet', sub: 'customer PII', ...o });
const gcsBox = (x = 668, y = 248, o = {}) => box(x, y, 'GCS Buckets', { icon: 'disk', tone: 'teal', sub: 'prod-invoices', ...o });

export default {
  id: 'security-vpc-sc',
  title: 'Audit Logs, Cloud Armor & VPC Service Controls',
  summary: 'Audit API calls, block floods with Cloud Armor, and stop exfiltration via VPC Service Controls.',
  minutes: 11,
  level: 'intermediate',
  metrics: [
    { key: 'audit', label: 'Audit trail' },
    { key: 'edge', label: 'Edge WAF' },
    { key: 'exfil', label: 'Exfil verdict' },
    { key: 'mode', label: 'Perimeter mode' },
  ],
  legend: [
    ['http', 'API / web request'],
    ['token', 'IAM token / VIP'],
    ['metric', 'audit / dry-run log'],
    ['ack', 'allowed / verified'],
    ['denied', 'exfil risk / threat'],
    ['fail', 'blocked by WAF / VPC-SC'],
  ],
  goals: [
    { text: 'Which Cloud Audit Logs stay on free versus opt-in Data Access logs', step: 2 },
    { text: 'How Cloud Armor blocks DDoS floods and OWASP attacks at the edge', step: 4 },
    { text: 'Why stolen IAM tokens let attackers copy BigQuery data across projects', step: 5 },
    { text: 'How VPC Service Controls service perimeters and restricted VIPs stop exfiltration', step: 7 },
    { text: 'Why teams deploy VPC Service Controls in dry-run mode before enforcing', step: 9 },
  ],
  quiz: [
    {
      goal: 2,
      q: 'An attacker steals a valid OAuth token holding <code>roles/bigquery.dataViewer</code> on <code>nimbus-prod</code> and copies customer tables with a job in <code>attacker-proj</code>, where the attacker granted that identity <code>roles/bigquery.jobUser</code>. What blocks this?',
      options: [
        'Attaching a Cloud Armor security policy to the Global External ALB',
        'A VPC Service Controls perimeter isolating nimbus-prod BigQuery APIs',
        'Adding a VPC firewall rule blocking TCP port 443 egress on all VMs',
      ],
      answer: 1,
      why: 'Cloud Armor only filters HTTP traffic through the load balancer, and VPC firewalls only govern VM subnets. A VPC Service Controls perimeter blocks cross-project BigQuery and GCS copies even with valid IAM tokens.',
    },
    {
      goal: 1,
      q: 'Why can VPC firewall rules alone not stop SQL injection (SQLi) and Layer 7 floods hitting Nimbus Shop’s Global External ALB?',
      options: [
        'VPC firewalls only filter internal subnet traffic and skip public IPs',
        'VPC firewalls limit IP request rates but cannot parse SQL query text',
        'VPC firewalls filter L3/L4 IPs and ports; Cloud Armor checks L7 HTTP',
      ],
      answer: 2,
      why: 'VPC firewalls inspect IP addresses and ports at Layers 3 and 4. Stopping HTTP floods and SQLi requires a Cloud Armor security policy on the Global External ALB backend to rate-limit and run OWASP WAF rules at edge PoPs.',
    },
    {
      goal: 0,
      q: 'Security already sees who ran <code>SetIamPolicy</code> and who queried BigQuery tables yesterday, yet cannot see who downloaded PDFs from Cloud Storage. Why?',
      options: [
        'GCS Data Access logs start off by default; Admin and BigQuery stay on',
        'Cloud Storage bypasses Cloud Audit Logs and only writes bucket usage',
        'Admin Activity retention is 24 hours, so yesterday’s GCS reads expired',
      ],
      answer: 0,
      why: 'Admin Activity (400-day free in <code>_Required</code>) and BigQuery Data Access audit logs run by default, whereas Cloud Storage Data Access logs start disabled to avoid logging bills until enabled.',
    },
    {
      goal: 3,
      q: 'Inside a VPC Service Controls perimeter, private VMs still need BigQuery and GCS without leaking data via unsupported Google APIs. Which DNS target fits?',
      options: [
        'Point *.googleapis.com to private.googleapis.com (199.36.153.8/30)',
        'Leave public *.googleapis.com DNS and add a Cloud Armor edge policy',
        'Point *.googleapis.com to restricted.googleapis.com (199.36.153.4/30)',
      ],
      answer: 2,
      why: 'Unlike <code>private.googleapis.com</code>, which reaches most Google APIs including non-VPC-SC services, <code>restricted.googleapis.com</code> (<code>199.36.153.4/30</code>) exposes only VPC-SC supported APIs and blocks unsupported endpoints.',
    },
    {
      goal: 4,
      q: 'Nimbus Shop wants to wrap <code>nimbus-prod</code> in VPC Service Controls without breaking valid cross-project analytics jobs on day one. What should you do first?',
      options: [
        'Enforce the perimeter right away and grant extra IAM viewer bindings',
        'Run dry-run mode first and inspect Policy Denied audit logs for gaps',
        'Create a bridge perimeter with restricted-services left empty first',
      ],
      answer: 1,
      why: 'Dry-run mode (<code>gcloud access-context-manager perimeters dry-run</code>) evaluates calls and logs violations with <code>dryRun: true</code> without dropping live traffic, letting teams add access levels or ingress/egress rules before enforcing.',
    },
  ],
  steps: [
    {
      short: 'Admin audit',
      chapter: 'setup',
      title: 'Admin Activity audit logs record config writes for free',
      body: [
        '<span class="term">Admin Activity audit logs</span> record control-plane writes in <code>nimbus-prod</code>, such as <code>SetIamPolicy</code>, and stay free for 400 days in <code>_Required</code>.',
        '<span class="term">System Event</span> logs record Google-driven changes, such as autoscaling, and stay free for 400 days in <code>_Required</code>.',
        '<span class="term">Policy Denied</span> logs record security-policy denials and run by default in <code>_Default</code> (30 days, billable). Admin Activity does not record object reads.',
      ],
      callout: { kind: 'tip', text: 'Admin Activity and System Event logs cannot be disabled or excluded. Use them as an immutable baseline of administrative changes.' },
      metrics: { audit: 'defaults on', edge: 'open ALB', exfil: 'unknown', mode: 'no perimeter' },
      scene: scene(
        {
          admin: box(96, 134, 'Admin Caller', { icon: 'user', tone: 'slate', sub: 'runs SetIamPolicy' }),
          api: box(374, 134, 'Control API', { icon: 'service', tone: 'blue', sub: 'config write' }),
          audit: auditLogs(678, 134, { sub: '400 d free · _Required', tags: [tag('cannot disable', 'green')] }),
          gcs: gcsBox(374, 248, { state: 'dim', sub: 'object reads unlogged' }),
          audPanel: panel(400, 412, 'Cloud Audit Logs baseline defaults', [
            '+ Admin Activity & System Event : free, 400 d (_Required)',
            '+ Policy Denied & BigQuery data : default on, 30 d (_Default)',
            '! GCS / Cloud SQL data reads    : off by default -> opt-in',
          ], { w: 575 }),
        },
        {
          a2i: link('admin', 'api', { label: 'SetIamPolicy' }),
          i2l: link('api', 'audit', { tone: 'pink', label: 'audit record' }),
        },
        [
          { path: ['a2i', 'i2l'], kind: 'metric', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Data Access',
      chapter: 'technique',
      title: 'Enable opt-in Data Access audit logs for Cloud Storage reads',
      body: [
        '<span class="term">Data Access audit logs</span> capture API calls that read resource metadata or user data.',
        'BigQuery Data Access logs stay on and cannot be disabled. Cloud Storage starts off, and you enable it per service, not per bucket.',
        'Turning it on logs every bucket, including <code>prod-invoices</code>, into <code>_Default</code> (30 days, $0.50/GiB after 50 GiB free).',
      ],
      callout: { kind: 'warn', text: 'Enabling Cloud Storage Data Access logs every object read in the project, so a busy bucket can spike the logging bill.' },
      changes: [
        '+ Analyst Caller, BigQuery Tables and Data Access audit logs panel',
        '− Admin Caller, Control API and Cloud Audit Logs baseline defaults panel hidden',
        '~ Cloud Storage Data Access on project-wide; Cloud Audit Logs stores 30 d _Default',
        '~ Audit trail defaults on → all + GCS · Exfil verdict unknown → monitored',
      ],
      metrics: { audit: { v: 'all + GCS', tone: 'good' }, edge: 'open ALB', exfil: 'monitored', mode: 'no perimeter' },
      scene: scene(
        {
          analyst: box(96, 180, 'Analyst Caller', { icon: 'user', tone: 'slate', sub: 'reads PII & invoices' }),
          bq: bqBox(374, 126, { sub: 'default Data Access: ON' }),
          gcs: gcsBox(374, 236, { sub: 'service Data Access: ON' }),
          audit: auditLogs(678, 180, { sub: '30 d _Default · billed', tags: [tag('GCS audit on', 'amber')] }),
          dataPanel: panel(400, 412, 'Data Access audit logs', [
            '+ BigQuery : default on (JobService.InsertJob DATA_READ)',
            '+ GCS      : opt-in on (storage.objects.get)',
            '! _Default : 30-day retention · $0.50/GiB past 50 GiB/mo',
          ], { w: 565 }),
        },
        {
          u2b: link('analyst', 'bq', { fromSide: 'r', toSide: 'l', fromShift: -10, mid: 0.4, label: 'query' }),
          u2g: link('analyst', 'gcs', { fromSide: 'r', toSide: 'l', fromShift: 10, mid: 0.4, label: 'get PDF' }),
          b2a: link('bq', 'audit', { fromSide: 'r', toSide: 'l', mid: 0.4, tone: 'pink', label: 'read log' }),
          g2a: link('gcs', 'audit', { fromSide: 'r', toSide: 'l', mid: 0.4, tone: 'pink', label: 'read log' }),
        },
        [
          { path: ['u2b', 'b2a'], kind: 'metric', rate: 0.7 },
          { path: ['u2g', 'g2a'], kind: 'metric', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Edge attack',
      chapter: 'problem',
      title: 'DDoS floods and SQLi probes hit an unprotected Global ALB',
      body: [
        'Botnets hit Nimbus Shop’s Global External ALB with a Layer 7 flood, automated SQL injection (<code>SQLi</code>), and cross-site scripting (<code>XSS</code>) probes.',
        'VPC firewalls filter only Layer 3/4 IPs and ports, so the ALB forwards malicious HTTP payloads straight to Checkout and stalls backends.',
      ],
      callout: { kind: 'warn', text: 'Network firewalls cannot parse HTTP headers or SQLi strings; Layer 7 attacks require edge HTTP inspection.' },
      changes: [
        '+ Shoppers, Botnet Flood, Global ALB, Checkout API and Unfiltered Layer 7 attack panel',
        '− Analyst Caller, BigQuery Tables, GCS Buckets, Cloud Audit Logs and Data Access audit logs panel hidden',
        '~ Edge WAF open ALB → SQLi / flood!',
      ],
      metrics: { audit: 'all + GCS', edge: { v: 'SQLi / flood!', tone: 'bad' }, exfil: 'monitored', mode: 'no perimeter' },
      scene: scene(
        {
          shoppers: box(96, 114, 'Shoppers', { icon: 'users', tone: 'slate', sub: 'valid orders' }),
          bots: box(96, 246, 'Botnet Flood', { icon: 'alert', tone: 'red', sub: 'DDoS + SQLi / XSS', tags: [tag('L7 attack', 'red')] }),
          alb: box(382, 180, 'Global ALB', { icon: 'globe', tone: 'blue', sub: 'no security policy' }),
          checkout: box(678, 180, 'Checkout API', { icon: 'service', tone: 'red', state: 'hot', load: 0.96, sub: 'CPU saturated!', tags: [tag('stalled', 'red')] }),
          atkPanel: panel(400, 412, 'Unfiltered Layer 7 attack', [
            '! GET /search?q=1%27+OR+1=1 -> passes straight to Checkout',
            '! VPC firewalls inspect L3/L4 IPs/ports and miss HTTP payloads',
          ], { w: 580 }),
        },
        {
          s2a: link('shoppers', 'alb', { fromSide: 'r', toSide: 'l', fromShift: -10, mid: 0.4, label: 'HTTPS' }),
          b2a: link('bots', 'alb', { fromSide: 'r', toSide: 'l', fromShift: 10, mid: 0.4, tone: 'red', label: 'SQLi flood' }),
          a2c: link('alb', 'checkout', { tone: 'red', label: 'overwhelmed' }),
        },
        [
          { path: ['s2a', 'a2c'], kind: 'http', rate: 0.6 },
          { path: ['b2a', 'a2c'], kind: 'denied', rate: 1.8 },
        ],
      ),
    },
    {
      short: 'Cloud Armor',
      chapter: 'solution',
      title: 'Cloud Armor drops DDoS floods and OWASP threats at the edge',
      body: [
        'Attach a <span class="term">Cloud Armor</span> security policy (<code>compute.securityPolicies</code>) to the Global External ALB backend service. It runs on cache misses and dynamic calls. Cache hits are answered first.',
        'Per-IP rate limits answer excess with <code>429</code>. Preconfigured <span class="term">OWASP WAF rules</span> are Core Rule Set signatures for SQLi and XSS, and they answer with <code>403</code>.',
      ],
      callout: { kind: 'tip', text: 'Test new rules in preview mode (--preview) first, and enable Adaptive Protection to detect anomalous L7 DDoS floods with ML.' },
      changes: [
        '+ Cloud Armor WAF and Cloud Armor edge protection panel',
        '− Global ALB and Unfiltered Layer 7 attack panel hidden',
        '~ Checkout API recovers to healthy serving',
        '~ Edge WAF SQLi / flood! → WAF active',
      ],
      metrics: { audit: 'all + GCS', edge: { v: 'WAF active', tone: 'good' }, exfil: 'monitored', mode: 'no perimeter' },
      scene: scene(
        {
          shoppers: box(96, 114, 'Shoppers', { icon: 'users', tone: 'slate', sub: 'valid orders' }),
          bots: box(96, 246, 'Botnet Flood', { icon: 'alert', tone: 'red', sub: 'DDoS + SQLi / XSS' }),
          armor: box(382, 180, 'Cloud Armor WAF', { icon: 'shield', tone: 'amber', sub: 'backend securityPolicy', tags: [tag('rate limit + OWASP', 'green')] }),
          checkout: box(678, 180, 'Checkout API', { icon: 'service', tone: 'blue', sub: 'healthy 28 ms', tags: [tag('protected', 'green')] }),
          wafPanel: panel(400, 412, 'Cloud Armor edge protection', [
            '+ misses and dynamic calls dropped at the GFE, before the VPC',
            '+ throttle excess returns 429; OWASP CRS rules return 403',
            '+ Adaptive Protection: ML detects L7 DDoS and suggests rules',
          ], { w: 590 }),
        },
        {
          s2a: link('shoppers', 'armor', { fromSide: 'r', toSide: 'l', fromShift: -10, mid: 0.4, label: 'HTTPS' }),
          b2a: link('bots', 'armor', { fromSide: 'r', toSide: 'l', fromShift: 10, mid: 0.4, style: 'fail', label: '429 / 403 drop' }),
          a2c: link('armor', 'checkout', { tone: 'green', label: 'clean HTTP' }),
        },
        [
          { path: ['s2a', 'a2c'], kind: 'ack', rate: 0.8 },
          { path: ['b2a'], kind: 'fail', rate: 1.3 },
        ],
      ),
    },
    {
      short: 'Token theft',
      chapter: 'problem',
      title: 'A stolen IAM token still leaks BigQuery data across projects',
      body: [
        'Cloud Armor guards ALB HTTP endpoints, not direct Google Cloud API calls. Suppose an attacker steals a token holding <code>roles/bigquery.dataViewer</code> on <code>nimbus-prod</code>.',
        'The attacker owns <code>attacker-proj</code>, so they grant the stolen identity <code>roles/bigquery.jobUser</code> there. Calling Google’s public BigQuery API from outside, they run a copy job in <code>attacker-proj</code> that pulls customer tables straight out.',
      ],
      callout: { kind: 'warn', text: 'IAM checks whether the caller can read nimbus-prod; it never stops copying data outward to an attacker project.' },
      changes: [
        '+ Stolen Token, BigQuery API, nimbus-prod zone, BigQuery Tables, attacker-proj and Credential exfiltration risk panel',
        '− Shoppers, Botnet Flood, Cloud Armor WAF, Checkout API and Cloud Armor edge protection panel hidden',
        '~ Exfil verdict monitored → leaked!',
      ],
      metrics: { audit: 'all + GCS', edge: 'WAF active', exfil: { v: 'leaked!', tone: 'bad' }, mode: 'no perimeter' },
      scene: scene(
        {
          attacker: box(116, 180, 'Stolen Token', { icon: 'key', tone: 'red', sub: 'roles/bigquery.dataViewer', tags: [tag('valid IAM!', 'amber')] }),
          api: box(412, 114, 'BigQuery API', { icon: 'service', tone: 'red', sub: 'public googleapis.com' }),
          prodZone: zone(682, 134, 200, 132, 'nimbus-prod', { tone: 'blue' }),
          bq: bqBox(682, 148, { sub: 'customer PII' }),
          evilProj: box(682, 290, 'attacker-proj', { icon: 'box', tone: 'red', sub: 'external GCP project', tags: [tag('data stolen!', 'red')] }),
          exfilPanel: panel(400, 424, 'Credential exfiltration risk', [
            '! bq cp nimbus-prod:sales.orders attacker-proj:leak.orders',
            '! valid OAuth token passes IAM check over public API',
          ], { w: 580 }),
        },
        {
          t2a: link('attacker', 'api', { tone: 'red', label: 'valid token' }),
          a2b: link('api', 'bq', { tone: 'amber', label: 'read PII', labelAt: 0.30 }),
          b2e: link('api', 'evilProj', { fromSide: 'b', toSide: 'l', mid: 0.35, tone: 'red', label: 'copy out!' }),
        },
        [
          { path: ['t2a', 'a2b'], kind: 'token', rate: 0.7 },
          { path: ['t2a', 'b2e'], kind: 'denied', rate: 1.0 },
        ],
      ),
    },
    {
      short: 'IAM gap',
      chapter: 'insight',
      title: 'IAM authorizes callers, not API network or project boundaries',
      body: [
        'Why did both IAM and VPC firewalls miss this leak? IAM evaluates who holds <code>roles/bigquery.dataViewer</code>, regardless of network origin or destination project.',
        'Stopping <span class="term">credential exfiltration</span>, where stolen valid tokens copy data to unauthorized projects or networks, requires an API-level boundary around the project.',
      ],
      callout: { kind: 'insight', text: 'Think of IAM as identity checks on each door, while an API boundary draws a sealed fence around the building.' },
      changes: [
        '+ IAM Check, VPC Firewall and Why IAM + firewalls cannot stop API exfil panel',
        '− BigQuery API, nimbus-prod zone, attacker-proj and Credential exfiltration risk panel hidden',
        '~ Exfil verdict leaked! → IAM gap',
      ],
      metrics: { audit: 'all + GCS', edge: 'WAF active', exfil: { v: 'IAM gap', tone: 'bad' }, mode: 'no perimeter' },
      scene: scene(
        {
          attacker: box(96, 180, 'Stolen Token', { icon: 'key', tone: 'red', sub: 'outside corp VPC' }),
          iam: box(374, 114, 'IAM Check', { icon: 'shield', tone: 'green', sub: 'dataViewer = ALLOW', tags: [tag('passes!', 'amber')] }),
          fw: box(374, 246, 'VPC Firewall', { icon: 'lock', tone: 'slate', state: 'dim', sub: 'only checks VM subnets' }),
          bq: bqBox(670, 180, { tone: 'red', sub: 'exposed via API' }),
          gapPanel: panel(400, 412, 'Why IAM + firewalls cannot stop API exfil', [
            '+ IAM passes : stolen token really holds dataViewer',
            '! VPC rules  : bypassed because BigQuery runs outside VM NICs',
          ], { w: 560 }),
        },
        {
          t2i: link('attacker', 'iam', { fromSide: 'r', toSide: 'l', mid: 0.4, tone: 'amber', label: 'token' }),
          i2b: link('iam', 'bq', { fromSide: 'r', toSide: 'l', mid: 0.4, tone: 'red', label: 'exfil ok!' }),
          t2f: link('attacker', 'fw', { fromSide: 'r', toSide: 'l', mid: 0.4, style: 'dashed', label: 'bypassed' }),
        },
        [
          { path: ['t2i', 'i2b'], kind: 'denied', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'VPC-SC',
      chapter: 'solution',
      title: 'VPC Service Controls wrap projects in a service perimeter',
      body: [
        'A <span class="term">VPC Service Controls</span> <span class="term">service perimeter</span>, via <code>accesscontextmanager.googleapis.com</code>, limits which networks and identities can call BigQuery and GCS in <code>nimbus-prod</code>.',
        'It blocks copies to <code>attacker-proj</code> and untrusted external calls, even with a stolen token.',
        '<span class="term">Access levels</span> (IP, device, or identity) and <span class="term">ingress/egress rules</span> are the exception path for a trusted partner.',
      ],
      callout: { kind: 'tip', text: 'Grant Access Context Manager admin roles sparingly; VPC-SC denials return 403 and emit Policy Denied audit logs.' },
      changes: [
        '+ VPC-SC Perimeter zone, Internal Checkout, GCS Buckets, attacker-proj and VPC Service Controls enforcement panel',
        '− IAM Check, VPC Firewall and Why IAM + firewalls cannot stop API exfil panel hidden',
        '~ Exfil verdict IAM gap → blocked! · Perimeter mode no perimeter → enforced',
      ],
      metrics: { audit: 'all + GCS', edge: 'WAF active', exfil: { v: 'blocked!', tone: 'good' }, mode: 'enforced' },
      scene: scene(
        {
          attacker: box(86, 120, 'Stolen Token', { icon: 'key', tone: 'red', sub: 'outside perimeter' }),
          evilProj: box(86, 260, 'attacker-proj', { icon: 'box', tone: 'red', sub: 'outside perimeter' }),
          perim: zone(528, 174, 472, 260, 'VPC-SC Perimeter: nimbus-prod', { tone: 'amber', sub: 'accesscontextmanager.googleapis.com' }),
          checkout: box(392, 180, 'Internal Checkout', { icon: 'service', tone: 'blue', sub: 'inside perimeter', tags: [tag('allowed', 'green')] }),
          bq: bqBox(662, 134, { sub: 'perimeter protected' }),
          gcs: gcsBox(662, 236, { sub: 'perimeter protected' }),
          scPanel: panel(400, 424, 'VPC Service Controls enforcement', [
            '+ role : roles/accesscontextmanager.policyAdmin',
            '+ exceptions : access levels (IP/device/ID) + ingress/egress rules',
            '! external token & attacker-proj copy -> 403 PERMISSION_DENIED',
          ], { w: 610 }),
        },
        {
          a2b: link('attacker', 'perim', { fromSide: 'r', toSide: 'l', toShift: -54, style: 'fail', label: '403 ingress' }),
          b2e: link('perim', 'evilProj', { fromSide: 'l', toSide: 'r', fromShift: 86, style: 'fail', label: '403 egress' }),
          c2b: link('checkout', 'bq', { fromSide: 'r', toSide: 'l', fromShift: -12, mid: 0.35, tone: 'green', label: 'allow', labelAt: 0.72 }),
          c2g: link('checkout', 'gcs', { fromSide: 'r', toSide: 'l', fromShift: 12, mid: 0.35, tone: 'green', label: 'allow', labelAt: 0.72 }),
        },
        [
          { path: ['a2b'], kind: 'fail', rate: 0.9 },
          { path: ['c2b'], kind: 'ack', rate: 0.7 },
          { path: ['c2g'], kind: 'ack', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Restricted',
      chapter: 'technique',
      title: 'Pair perimeters with restricted.googleapis.com private VIPs',
      body: [
        'With Private Google Access enabled (seen in Global VPC & Regional Subnets), private VMs must still avoid unguarded Google API paths.',
        'Point private Cloud DNS to the <span class="term">restricted VIP</span> <code>restricted.googleapis.com</code> (<code>199.36.153.4/30</code>), routing only VPC-SC supported APIs privately over Google’s backbone.',
      ],
      callout: { kind: 'insight', text: 'Unlike private.googleapis.com (199.36.153.8/30), which reaches most APIs, restricted.googleapis.com blocks non-VPC-SC APIs so unsupported services stay unreachable.' },
      changes: [
        '+ Restricted VIP, Unsupported APIs and Private VIP routing inside VPC-SC panel',
        '− Stolen Token, attacker-proj and VPC Service Controls enforcement panel hidden',
        '~ Perimeter mode enforced → VIP + enforced',
      ],
      metrics: { audit: 'all + GCS', edge: 'WAF active', exfil: 'blocked!', mode: 'VIP + enforced' },
      scene: scene(
        {
          perim: zone(400, 174, 720, 260, 'VPC-SC Perimeter: nimbus-prod', { tone: 'amber', sub: 'restricted.googleapis.com' }),
          checkout: box(142, 180, 'Internal Checkout', { icon: 'service', tone: 'blue', sub: 'private VPC · PGA on' }),
          vip: box(400, 128, 'Restricted VIP', { icon: 'split', tone: 'amber', sub: '199.36.153.4/30', tags: [tag('VPC-SC APIs only', 'green')] }),
          pub: box(400, 244, 'Unsupported APIs', { icon: 'globe', tone: 'red', state: 'down', sub: 'non-VPC-SC blocked' }),
          bq: bqBox(656, 128, { sub: 'private backbone' }),
          gcs: gcsBox(656, 244, { sub: 'private backbone' }),
          vipPanel: panel(400, 424, 'Private VIP routing inside VPC-SC', [
            '+ DNS *.googleapis.com -> 199.36.153.4/30 (restricted VIP)',
            '! private.googleapis.com (199.36.153.8/30) allows non-VPC-SC APIs',
          ], { w: 600 }),
        },
        {
          c2v: link('checkout', 'vip', { fromSide: 'r', toSide: 'l', fromShift: -10, mid: 0.4, tone: 'amber', label: 'private VIP' }),
          c2p: link('checkout', 'pub', { fromSide: 'r', toSide: 'l', fromShift: 10, mid: 0.4, style: 'fail', label: 'blocked', labelAt: 0.72 }),
          v2b: link('vip', 'bq', { fromSide: 'r', toSide: 'l', tone: 'green', label: 'BQ ok' }),
          v2g: link('vip', 'gcs', { fromSide: 'r', toSide: 'l', mid: 0.72, tone: 'green', label: 'GCS ok', labelAt: 0.78 }),
        },
        [
          { path: ['c2v', 'v2b'], kind: 'token', rate: 0.8 },
          { path: ['c2v', 'v2g'], kind: 'token', rate: 0.8 },
          { path: ['c2p'], kind: 'fail', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'Dry-run',
      chapter: 'tradeoff',
      title: 'Roll out VPC Service Controls in dry-run mode first',
      body: [
        'Flipping a perimeter straight to enforced mode often breaks forgotten billing exports, CI runners, or cross-project dashboards.',
        'Start in <span class="term">dry-run mode</span> via <code>perimeters dry-run</code>: VPC-SC evaluates calls and logs Policy Denied events (<code>dryRun: true</code>) without dropping traffic.',
      ],
      callout: { kind: 'warn', text: 'Inspect dry-run audit logs over a full weekly cycle and add needed access levels or ingress/egress rules before running dry-run enforce.' },
      changes: [
        '+ Partner Analytics, Dry-Run Perimeter zone, Cloud Audit Logs and Dry-run rollout workflow panel',
        '− VPC-SC Perimeter zone, Internal Checkout, Restricted VIP, Unsupported APIs, GCS Buckets and Private VIP routing inside VPC-SC panel hidden',
        '~ Exfil verdict blocked! → audit logged · Perimeter mode VIP + enforced → dry-run',
      ],
      metrics: { audit: 'all + GCS', edge: 'WAF active', exfil: 'audit logged', mode: { v: 'dry-run', tone: 'good' } },
      scene: scene(
        {
          partner: box(96, 180, 'Partner Analytics', { icon: 'service', tone: 'orange', sub: 'cross-project job' }),
          dryZone: zone(400, 174, 240, 224, 'Dry-Run Perimeter', { tone: 'amber', dashed: true, sub: 'monitor only' }),
          bq: bqBox(400, 180, { sub: 'traffic still flows', tags: [tag('zero outage', 'green')] }),
          audit: auditLogs(682, 180, { sub: 'dryRun: true in _Default', tags: [tag('tune rules', 'amber')] }),
          dryPanel: panel(400, 412, 'Dry-run rollout workflow', [
            '> gcloud access-context-manager perimeters dry-run create / enforce',
            '+ inspect Policy Denied logs -> add valid ingress/egress rules',
            '+ enforce perimeter once dry-run violations drop to zero',
          ], { w: 605 }),
        },
        {
          p2b: link('partner', 'bq', { tone: 'amber', label: 'passes live' }),
          b2a: link('bq', 'audit', { tone: 'pink', label: 'dry-run log' }),
        },
        [
          { path: ['p2b'], kind: 'ack', rate: 0.8 },
          { path: ['b2a'], kind: 'metric', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap',
      body: [
        `<ul class="takeaways">
          <li><b>Admin Activity</b> & <b>System Event</b> stay free 400 d; <b>Policy Denied</b> & BigQuery log by default, GCS is opt-in.</li>
          <li><b>Cloud Armor</b> on a backend service checks misses and dynamic calls: excess is 429, OWASP rules are 403.</li>
          <li>IAM checks callers, not boundaries: stolen tokens copy BigQuery or GCS data across projects.</li>
          <li><b>VPC Service Controls</b>, access levels, and <code>restricted.googleapis.com</code> stop exfiltration.</li>
          <li>Test in <b>dry-run mode</b> first so Policy Denied logs reveal valid cross-project jobs safely.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Cost Control, CUDs & Quotas</b>. Tracing billing exports, pruning egress leaks, and sizing CUD commitments.' },
      metrics: { audit: 'all + GCS', edge: 'WAF active', exfil: 'audit logged', mode: { v: 'dry-run', tone: 'good' } },
      scene: scene(
        {
          partner: box(96, 180, 'Partner Analytics', { icon: 'service', tone: 'orange', sub: 'cross-project job' }),
          dryZone: zone(400, 174, 240, 224, 'Dry-Run Perimeter', { tone: 'amber', dashed: true, sub: 'monitor only' }),
          bq: bqBox(400, 180, { sub: 'traffic still flows', tags: [tag('zero outage', 'green')] }),
          audit: auditLogs(682, 180, { sub: 'dryRun: true in _Default', tags: [tag('tune rules', 'amber')] }),
          dryPanel: panel(400, 412, 'Dry-run rollout workflow', [
            '> gcloud access-context-manager perimeters dry-run create / enforce',
            '+ inspect Policy Denied logs -> add valid ingress/egress rules',
            '+ enforce perimeter once dry-run violations drop to zero',
          ], { w: 605 }),
        },
        {
          p2b: link('partner', 'bq', { tone: 'amber', label: 'passes live' }),
          b2a: link('bq', 'audit', { tone: 'pink', label: 'dry-run log' }),
        },
        [
          { path: ['p2b'], kind: 'ack', rate: 0.8 },
          { path: ['b2a'], kind: 'metric', rate: 0.8 },
        ],
      ),
    },
  ],
};
