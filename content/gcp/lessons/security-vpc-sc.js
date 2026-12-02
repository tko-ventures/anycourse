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
    ['token', 'stolen token / VIP'],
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
      q: 'An attacker steals a valid OAuth token holding <code>roles/bigquery.dataViewer</code> on <code>nimbus-prod</code> and copies customer tables to <code>attacker-proj</code>. What blocks this?',
      options: [
        'A VPC Service Controls perimeter isolating nimbus-prod BigQuery APIs',
        'A stricter VPC firewall rule blocking TCP port 443 on Compute VMs',
        'Turning off Admin Activity audit logs on the production project',
      ],
      answer: 0,
      why: 'VPC firewalls only filter traffic inside VPC subnets, whereas a VPC Service Controls perimeter blocks unauthorized cross-project BigQuery and GCS API transfers even with valid IAM tokens.',
    },
    {
      q: 'Why can VPC firewall rules alone not stop SQL injection (SQLi) and Layer 7 floods hitting Nimbus Shop’s Global External ALB?',
      options: [
        'VPC firewalls drop all HTTPS traffic entering Google PoPs automatically',
        'Only Admin Activity audit logs inspect incoming browser HTTP headers',
        'VPC firewalls filter L3/L4 packets; Cloud Armor inspects L7 HTTP at edge PoPs',
      ],
      answer: 2,
      why: 'Firewall rules inspect IP addresses and ports at Layers 3 and 4. Cloud Armor sits at the edge load balancer to evaluate Layer 7 HTTP rate limits and OWASP SQLi/XSS rules.',
    },
    {
      q: 'Who ran <code>SetIamPolicy</code> yesterday is already recorded, yet security cannot see who queried BigQuery customer rows. Why?',
      options: [
        'BigQuery queries bypass Google APIs and skip logging permanently',
        'Admin Activity logs stay always on; Data Access logs require opt-in',
        'Cloud Audit Logs retain table read records for only five minutes',
      ],
      answer: 1,
      why: 'Admin Activity audit logs record config writes for free, whereas Data Access audit logs capturing table and object reads are off by default to control log volume.',
    },
    {
      q: 'Nimbus Shop wants to wrap <code>nimbus-prod</code> in VPC Service Controls without accidentally breaking legitimate cross-project analytics jobs on day one. What should you do first?',
      options: [
        'Grant every external developer owner permissions inside nimbus-prod',
        'Skip VPC-SC and rely strictly on Billing Account budget alerts instead',
        'Enable dry-run mode first and inspect logged violations in Audit Logs',
      ],
      answer: 2,
      why: 'Dry-run mode evaluates calls against the proposed perimeter and logs violations without dropping live traffic, letting teams tune ingress and egress rules safely before enforcing.',
    },
  ],
  steps: [
    {
      short: 'Admin audit',
      chapter: 'setup',
      title: 'Admin Activity audit logs record config writes for free',
      body: [
        'Security must answer who modified IAM policies or created buckets in <code>nimbus-prod</code>.',
        '<span class="term">Admin Activity audit logs</span> record control-plane API writes such as <code>SetIamPolicy</code>; they stay always on for free with 400-day retention and cannot be turned off.',
      ],
      callout: { kind: 'tip', text: 'Admin Activity logs are active on every GCP project from day one, giving an immutable baseline of administrative changes.' },
      metrics: { audit: 'admin only', edge: 'open ALB', exfil: 'unknown', mode: 'no perimeter' },
      scene: scene(
        {
          admin: box(96, 134, 'Admin Caller', { icon: 'user', tone: 'slate', sub: 'runs SetIamPolicy' }),
          api: box(374, 134, 'Control API', { icon: 'service', tone: 'blue', sub: 'resource config write' }),
          audit: auditLogs(678, 134, { sub: '400 d free · always on', tags: [tag('cannot disable', 'green')] }),
          dataReads: box(374, 248, 'BigQuery / GCS Reads', { icon: 'db', tone: 'slate', state: 'dim', sub: 'not logged yet' }),
          audPanel: panel(400, 412, 'Cloud Audit Logs: Admin Activity', [
            '+ Admin Activity : IAM edits, bucket/VM creates (free, 400 d)',
            '! Data Access    : table & object reads -> off by default',
          ], { w: 560 }),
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
      title: 'Enable Data Access audit logs for BigQuery and GCS reads',
      body: [
        'Because Admin Activity skips data reads, security enables opt-in <span class="term">Data Access audit logs</span> on BigQuery and Cloud Storage.',
        'Now every table query and invoice PDF download emits a caller record, though high read rates incur Cloud Logging ingestion charges with 30-day default retention.',
      ],
      callout: { kind: 'warn', text: 'Enable Data Access logs selectively on sensitive datasets and buckets so noisy read bursts do not spike logging bills.' },
      changes: [
        '+ Analyst Caller and Data Access audit logs panel',
        '− Admin Caller, Control API, BigQuery / GCS Reads and Cloud Audit Logs: Admin Activity panel hidden',
        '~ BigQuery Tables and GCS Buckets emit opt-in read audit records',
        '~ Audit trail admin only → admin + data · Exfil verdict unknown → monitored',
      ],
      metrics: { audit: { v: 'admin + data', tone: 'good' }, edge: 'open ALB', exfil: 'monitored', mode: 'no perimeter' },
      scene: scene(
        {
          analyst: box(96, 180, 'Analyst Caller', { icon: 'user', tone: 'slate', sub: 'reads PII & invoices' }),
          bq: bqBox(374, 126, { sub: 'Data Access: ON' }),
          gcs: gcsBox(374, 236, { sub: 'Data Access: ON' }),
          audit: auditLogs(678, 180, { sub: '30 d opt-in · billed', tags: [tag('read audit on', 'amber')] }),
          dataPanel: panel(400, 412, 'Data Access audit logs', [
            '+ logs bigquery.tables.getData & storage.objects.get',
            '! high-QPS buckets generate large Cloud Logging volume',
          ], { w: 540 }),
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
        'Botnets bombard Nimbus Shop’s Global External ALB with an L7 flood alongside automated SQL injection (<code>SQLi</code>) and cross-site scripting (<code>XSS</code>) probes.',
        'VPC firewalls only inspect Layer 3/4 IPs and ports, so the ALB passes malicious HTTP payloads straight into Checkout and stalls backends.',
      ],
      callout: { kind: 'warn', text: 'Network firewalls cannot parse HTTP query strings or SQLi payloads; Layer 7 threats need edge HTTP inspection.' },
      changes: [
        '+ Shoppers, Botnet Flood, Global ALB, Checkout API and Unfiltered Layer 7 attack panel',
        '− Analyst Caller, BigQuery Tables, GCS Buckets, Cloud Audit Logs and Data Access audit logs panel hidden',
        '~ Edge WAF open ALB → SQLi / flood!',
      ],
      metrics: { audit: 'admin + data', edge: { v: 'SQLi / flood!', tone: 'bad' }, exfil: 'monitored', mode: 'no perimeter' },
      scene: scene(
        {
          shoppers: box(96, 114, 'Shoppers', { icon: 'users', tone: 'slate', sub: 'legit orders' }),
          bots: box(96, 246, 'Botnet Flood', { icon: 'alert', tone: 'red', sub: 'DDoS + SQLi / XSS', tags: [tag('L7 attack', 'red')] }),
          alb: box(382, 180, 'Global ALB', { icon: 'globe', tone: 'blue', sub: 'no WAF policy' }),
          checkout: box(678, 180, 'Checkout API', { icon: 'service', tone: 'red', state: 'hot', load: 0.96, sub: 'CPU saturated!', tags: [tag('503 overload', 'red')] }),
          atkPanel: panel(400, 412, 'Unfiltered Layer 7 attack', [
            '! GET /search?q=1%27+OR+1=1 -> passes straight to Checkout',
            '! VPC firewalls allow TCP 443 and miss L7 payloads',
          ], { w: 560 }),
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
        'Attach a <span class="term">Cloud Armor</span> edge WAF policy directly to the Global External ALB backend service.',
        'Enforcing IP rate limits and preconfigured <span class="term">OWASP</span> rules drops DDoS floods, SQLi, and XSS at Google edge PoPs before packets ever enter your VPC.',
      ],
      callout: { kind: 'tip', text: 'Run new Cloud Armor rules in preview mode first so you verify logs before dropping real shopper requests.' },
      changes: [
        '+ Cloud Armor WAF and Cloud Armor edge protection panel',
        '− Global ALB and Unfiltered Layer 7 attack panel hidden',
        '~ Checkout API recovers to healthy serving',
        '~ Edge WAF SQLi / flood! → WAF active',
      ],
      metrics: { audit: 'admin + data', edge: { v: 'WAF active', tone: 'good' }, exfil: 'monitored', mode: 'no perimeter' },
      scene: scene(
        {
          shoppers: box(96, 114, 'Shoppers', { icon: 'users', tone: 'slate', sub: 'legit orders' }),
          bots: box(96, 246, 'Botnet Flood', { icon: 'alert', tone: 'red', sub: 'DDoS + SQLi / XSS' }),
          armor: box(382, 180, 'Cloud Armor WAF', { icon: 'shield', tone: 'amber', sub: 'Global ALB edge', tags: [tag('rate limit + OWASP', 'green')] }),
          checkout: box(678, 180, 'Checkout API', { icon: 'service', tone: 'blue', sub: 'healthy 28 ms', tags: [tag('protected', 'green')] }),
          wafPanel: panel(400, 412, 'Cloud Armor edge protection', [
            '+ dropped at Google edge PoPs before VPC entry',
            '+ rules: rate limiting + OWASP SQLi / XSS signatures',
          ], { w: 540 }),
        },
        {
          s2a: link('shoppers', 'armor', { fromSide: 'r', toSide: 'l', fromShift: -10, mid: 0.4, label: 'HTTPS' }),
          b2a: link('bots', 'armor', { fromSide: 'r', toSide: 'l', fromShift: 10, mid: 0.4, style: 'fail', label: '403 drop' }),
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
        'Cloud Armor protects web endpoints, not direct Google Cloud API calls. Suppose an attacker steals an engineer’s token holding <code>roles/bigquery.dataViewer</code> on <code>nimbus-prod</code>.',
        'Calling Google’s BigQuery API directly from outside, the attacker copies customer tables straight into <code>attacker-proj</code> over Google’s APIs.',
      ],
      callout: { kind: 'warn', text: 'IAM validates that the caller can read nimbus-prod; it never stops copying data outward to an attacker project.' },
      changes: [
        '+ Stolen Token, BigQuery API, nimbus-prod zone, BigQuery Tables, attacker-proj and Credential exfiltration risk panel',
        '− Shoppers, Botnet Flood, Cloud Armor WAF, Checkout API and Cloud Armor edge protection panel hidden',
        '~ Exfil verdict monitored → leaked!',
      ],
      metrics: { audit: 'admin + data', edge: 'WAF active', exfil: { v: 'leaked!', tone: 'bad' }, mode: 'no perimeter' },
      scene: scene(
        {
          attacker: box(118, 180, 'Stolen Token', { icon: 'key', tone: 'red', sub: 'roles/bigquery.dataViewer', tags: [tag('valid IAM!', 'amber')] }),
          api: box(408, 114, 'BigQuery API', { icon: 'service', tone: 'red', sub: 'public googleapis.com' }),
          prodZone: zone(670, 134, 212, 132, 'nimbus-prod', { tone: 'blue' }),
          bq: bqBox(670, 148, { sub: 'customer PII' }),
          evilProj: box(670, 290, 'attacker-proj', { icon: 'box', tone: 'red', sub: 'external GCP project', tags: [tag('data stolen!', 'red')] }),
          exfilPanel: panel(400, 424, 'Credential exfiltration risk', [
            '! attacker calls bq cp nimbus-prod.orders attacker-proj.leak',
            '! valid OAuth token passes IAM check over public API',
          ], { w: 560 }),
        },
        {
          t2a: link('attacker', 'api', { tone: 'red', label: 'valid token' }),
          a2b: link('api', 'bq', { tone: 'amber', label: 'read PII' }),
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
        'Why did both IAM and VPC firewalls miss this leak? IAM evaluates who holds <code>roles/bigquery.dataViewer</code>, regardless of which network or destination project receives the export.',
        'Stopping <span class="term">credential exfiltration</span> across Google-managed services requires an API-level boundary wrapped around the project itself.',
      ],
      callout: { kind: 'insight', text: 'Think of IAM as identity checks on each door, while VPC Service Controls draw a sealed fence around the building.' },
      changes: [
        '+ IAM Check, VPC Firewall and Why IAM + firewalls cannot stop API exfil panel',
        '− BigQuery API, nimbus-prod zone, attacker-proj and Credential exfiltration risk panel hidden',
        '~ Exfil verdict leaked! → IAM gap',
      ],
      metrics: { audit: 'admin + data', edge: 'WAF active', exfil: { v: 'IAM gap', tone: 'bad' }, mode: 'no perimeter' },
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
        'Create a <span class="term">VPC Service Controls</span> (VPC-SC) <span class="term">service perimeter</span> around <code>nimbus-prod</code> covering BigQuery and Cloud Storage via <code>accesscontextmanager.googleapis.com</code> in Access Context Manager.',
        'Now the perimeter blocks any cross-boundary copy to <code>attacker-proj</code> or calls from outside authorized VPCs, even with a valid stolen IAM token.',
      ],
      callout: { kind: 'tip', text: 'Explicitly authorize partner projects with scoped ingress or egress rules; all other cross-perimeter Google API calls fail.' },
      changes: [
        '+ VPC-SC Perimeter zone, Internal Checkout, GCS Buckets, attacker-proj and VPC Service Controls enforcement panel',
        '− IAM Check, VPC Firewall and Why IAM + firewalls cannot stop API exfil panel hidden',
        '~ Exfil verdict IAM gap → blocked! · Perimeter mode no perimeter → enforced',
      ],
      metrics: { audit: 'admin + data', edge: 'WAF active', exfil: { v: 'blocked!', tone: 'good' }, mode: 'enforced' },
      scene: scene(
        {
          attacker: box(92, 120, 'Stolen Token', { icon: 'key', tone: 'red', sub: 'outside perimeter' }),
          evilProj: box(92, 260, 'attacker-proj', { icon: 'box', tone: 'red', sub: 'outside perimeter' }),
          perim: zone(518, 174, 488, 260, 'VPC-SC Perimeter: nimbus-prod', { tone: 'amber', sub: 'accesscontextmanager.googleapis.com' }),
          checkout: box(382, 180, 'Internal Checkout', { icon: 'service', tone: 'blue', sub: 'inside perimeter', tags: [tag('allowed', 'green')] }),
          bq: bqBox(656, 134, { sub: 'perimeter protected' }),
          gcs: gcsBox(656, 236, { sub: 'perimeter protected' }),
          scPanel: panel(400, 424, 'VPC Service Controls enforcement', [
            '+ role : roles/accesscontextmanager.policyAdmin',
            '! external token & attacker-proj copy -> 403 VPC-SC denied',
          ], { w: 560 }),
        },
        {
          a2b: link('attacker', 'perim', { style: 'fail', label: '403 blocked' }),
          b2e: link('perim', 'evilProj', { style: 'fail', label: 'egress blocked' }),
          c2b: link('checkout', 'bq', { fromSide: 'r', toSide: 'l', fromShift: -10, mid: 0.4, tone: 'green', label: 'allow', labelAt: 0.72 }),
          c2g: link('checkout', 'gcs', { fromSide: 'r', toSide: 'l', fromShift: 10, mid: 0.4, tone: 'green', label: 'allow', labelAt: 0.72 }),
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
        'Inside your VPC, private workloads must call BigQuery and GCS without touching unguarded public Google API endpoints.',
        'Point private DNS to the <span class="term">restricted VIP</span> <code>restricted.googleapis.com</code> (<code>199.36.153.4/30</code>), routing VPC-SC supported APIs privately over Google’s backbone.',
      ],
      callout: { kind: 'insight', text: 'Unlike private.googleapis.com, restricted.googleapis.com exposes only VPC-SC supported APIs so unsupported services stay unreachable.' },
      changes: [
        '+ Restricted VIP, Public Google APIs and Private VIP routing inside VPC-SC panel',
        '− Stolen Token, attacker-proj and VPC Service Controls enforcement panel hidden',
        '~ Perimeter mode enforced → VIP + enforced',
      ],
      metrics: { audit: 'admin + data', edge: 'WAF active', exfil: 'blocked!', mode: 'VIP + enforced' },
      scene: scene(
        {
          perim: zone(400, 174, 720, 260, 'VPC-SC Perimeter: nimbus-prod', { tone: 'amber', sub: 'restricted.googleapis.com' }),
          checkout: box(142, 180, 'Internal Checkout', { icon: 'service', tone: 'blue', sub: 'private VPC subnet' }),
          vip: box(400, 128, 'Restricted VIP', { icon: 'split', tone: 'amber', sub: '199.36.153.4/30', tags: [tag('VPC-SC APIs only', 'green')] }),
          pub: box(400, 244, 'Public Google APIs', { icon: 'globe', tone: 'red', state: 'down', sub: 'unrestricted blocked' }),
          bq: bqBox(656, 134, { sub: 'private backbone' }),
          gcs: gcsBox(656, 236, { sub: 'private backbone' }),
          vipPanel: panel(400, 424, 'Private VIP routing inside VPC-SC', [
            '+ DNS *.googleapis.com -> 199.36.153.4/30 (restricted VIP)',
            '! non-VPC-SC APIs blocked from private perimeter subnets',
          ], { w: 560 }),
        },
        {
          c2v: link('checkout', 'vip', { fromSide: 'r', toSide: 'l', fromShift: -10, mid: 0.4, tone: 'amber', label: 'private VIP' }),
          c2p: link('checkout', 'pub', { fromSide: 'r', toSide: 'l', fromShift: 10, mid: 0.4, style: 'fail', label: 'blocked', labelAt: 0.72 }),
          v2b: link('vip', 'bq', { fromSide: 'r', toSide: 'l', mid: 0.4, tone: 'green', label: 'BQ ok', labelAt: 0.72 }),
          v2g: link('vip', 'gcs', { fromSide: 'r', toSide: 'l', mid: 0.4, tone: 'green', label: 'GCS ok', labelAt: 0.72 }),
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
        'Start in <span class="term">dry-run mode</span>: VPC-SC evaluates every call against the proposed boundary and logs violations to Cloud Audit Logs without dropping live traffic.',
      ],
      callout: { kind: 'warn', text: 'Inspect dry-run audit logs across a full weekly cycle and add required ingress/egress rules before enforcing.' },
      changes: [
        '+ Partner Analytics, Dry-Run Perimeter zone, Cloud Audit Logs and Dry-run rollout workflow panel',
        '− VPC-SC Perimeter zone, Internal Checkout, Restricted VIP, Public Google APIs, GCS Buckets and Private VIP routing inside VPC-SC panel hidden',
        '~ Exfil verdict blocked! → audit logged · Perimeter mode VIP + enforced → dry-run',
      ],
      metrics: { audit: 'admin + data', edge: 'WAF active', exfil: 'audit logged', mode: { v: 'dry-run', tone: 'good' } },
      scene: scene(
        {
          partner: box(96, 180, 'Partner Analytics', { icon: 'service', tone: 'orange', sub: 'cross-project job' }),
          dryZone: zone(400, 174, 240, 224, 'Dry-Run Perimeter', { tone: 'amber', dashed: true, sub: 'monitor only' }),
          bq: bqBox(400, 180, { sub: 'traffic still flows', tags: [tag('zero outage', 'green')] }),
          audit: auditLogs(682, 180, { sub: 'logs would-be deny', tags: [tag('tune rules', 'amber')] }),
          dryPanel: panel(400, 412, 'Dry-run rollout workflow', [
            '+ step 1 : attach dry-run perimeter -> zero broken pipelines',
            '+ step 2 : inspect Audit Logs -> add legit ingress/egress rules',
            '+ step 3 : enforce perimeter once dry-run violations hit zero',
          ], { w: 580 }),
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
          <li><b>Admin Activity audit logs</b> stay always on for free (400 days), while opt-in <b>Data Access</b> logs track BigQuery and GCS reads.</li>
          <li><b>Cloud Armor</b> enforces edge rate limits and OWASP SQLi/XSS rules on the Global External ALB before traffic enters VPCs.</li>
          <li>IAM authorizes callers, not API boundaries: stolen tokens can copy BigQuery/GCS data into external projects.</li>
          <li><b>VPC Service Controls</b> via <code>accesscontextmanager.googleapis.com</code> and <code>restricted.googleapis.com</code> (<code>199.36.153.4/30</code>) block cross-perimeter exfiltration.</li>
          <li>Roll out perimeters in <b>dry-run mode</b> first so Cloud Audit Logs reveal legitimate cross-project dependencies safely.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Cost Control, CUDs & Quotas</b>. Tracing billing exports, pruning egress leaks, and sizing CUD commitments.' },
      metrics: { audit: 'admin + data', edge: 'WAF active', exfil: 'audit logged', mode: { v: 'dry-run', tone: 'good' } },
      scene: scene(
        {
          partner: box(96, 180, 'Partner Analytics', { icon: 'service', tone: 'orange', sub: 'cross-project job' }),
          dryZone: zone(400, 174, 240, 224, 'Dry-Run Perimeter', { tone: 'amber', dashed: true, sub: 'monitor only' }),
          bq: bqBox(400, 180, { sub: 'traffic still flows', tags: [tag('zero outage', 'green')] }),
          audit: auditLogs(682, 180, { sub: 'logs would-be deny', tags: [tag('tune rules', 'amber')] }),
          dryPanel: panel(400, 412, 'Dry-run rollout workflow', [
            '+ step 1 : attach dry-run perimeter -> zero broken pipelines',
            '+ step 2 : inspect Audit Logs -> add legit ingress/egress rules',
            '+ step 3 : enforce perimeter once dry-run violations hit zero',
          ], { w: 580 }),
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
