import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

const store = (x = 96, y = 175, o = {}) => box(x, y, 'Storefront', { icon: 'cart', tone: 'orange', sub: '10.10.0.2', ...o });
const fw = (x = 340, y = 175, o = {}) => box(x, y, 'VPC Firewall', { icon: 'shield', tone: 'amber', sub: 'priority 65535', ...o });
const chk = (x = 610, y = 175, o = {}) => box(x, y, 'Checkout VM', { icon: 'service', tone: 'blue', sub: '10.10.0.3 · :8080', ...o });

export default {
  id: 'firewalls-nat',
  title: 'Firewalls, Routes & Cloud NAT',
  summary: 'Filter traffic with stateful VPC firewall rules, reach VMs through IAP, and give private VMs egress via NAT.',
  minutes: 10,
  level: 'beginner',
  metrics: [
    { key: 'publicIps', label: 'VM public IPs', better: 'lower' },
    { key: 'verdict', label: 'Firewall verdict' },
    { key: 'priority', label: 'Matched priority' },
    { key: 'egress', label: 'Egress' },
  ],
  legend: [
    ['http', 'packet / request'],
    ['ack', 'reply (allowed)'],
    ['beat', 'health probe'],
    ['token', 'IAP tunnel'],
    ['denied', 'hostile traffic'],
    ['fail', 'blocked'],
  ],
  goals: [
    { text: 'Why a new VPC denies ingress and allows egress', step: 1 },
    { text: 'How priority and state decide a packet’s fate', step: 2 },
    { text: 'Why service account targets beat network tags', step: 3 },
    { text: 'Which Google ranges LB backends must allow', step: 5 },
    { text: 'How IAP gives SSH access to VMs with no public IP', step: 7 },
    { text: 'How routes and Cloud NAT give private VMs egress', step: 9 },
  ],
  quiz: [
    {
      q: 'A new custom-mode VPC has no firewall rules of its own. Storefront calls Checkout on port <code>8080</code> and also sends a packet to an outside address. What does the firewall decide?',
      options: [
        'It drops the call at Checkout’s ingress and allows the outbound packet',
        'It drops both: with no rules, nothing may enter or leave any VM in the VPC',
        'It allows the call, since both VMs share a VPC, and drops the other',
      ],
      answer: 0,
      why: 'With no rules of your own, only the implied ones apply: deny all ingress, allow all egress. Sharing a VPC or a subnet exempts nobody, so the call needs an explicit ingress allow rule.',
    },
    {
      q: 'Why does Nimbus Shop target its production firewall rules by service account rather than by network tag?',
      options: [
        'A rule that targets a service account is always evaluated before a tag rule',
        'Anyone who can edit a VM can add a tag; a service account needs an IAM grant',
        'A tag rule covers one subnet, while a service account rule covers the VPC',
      ],
      answer: 1,
      why: 'A network tag is free text: whoever can edit the VM (for example with <code>roles/compute.instanceAdmin.v1</code>) can add it. Running a VM as a service account also needs <code>roles/iam.serviceAccountUser</code> on that account. Targets do not change evaluation order; the priority number does.',
    },
    {
      q: 'Checkout answers <code>curl</code> on port <code>8080</code> from inside the VM, yet the load balancer marks every backend unhealthy. Which firewall rule is missing?',
      options: [
        'Ingress from 35.235.240.0/20 on TCP 8080, the range health checks use',
        'Egress to 35.191.0.0/16 on TCP 8080, so replies can reach the probers',
        'Ingress from 35.191.0.0/16 and 130.211.0.0/22 on TCP 8080 to Checkout',
      ],
      answer: 2,
      why: 'Health check probes come from <code>35.191.0.0/16</code>, and a global external Application Load Balancer forwards requests from that range and <code>130.211.0.0/22</code>. The implied deny drops both until an ingress rule allows them. Replies need no egress rule (the firewall is stateful), and <code>35.235.240.0/20</code> is the IAP range.',
    },
    {
      q: 'Fulfillment VMs have no public IPs and call the carrier’s shipping API through Cloud NAT. Can the carrier open a new TCP connection to a Fulfillment VM?',
      options: [
        'Yes: Cloud NAT forwards a fixed port on the NAT IP to each private VM',
        'No: Cloud NAT translates only connections a VM opens, and their replies',
        'Only while that VM keeps an outbound connection to the carrier API open',
      ],
      answer: 1,
      why: 'Cloud NAT does source NAT for connections that start inside and lets their replies back in. It never accepts a connection started from outside; an open outbound connection lets in only its own reply packets.',
    },
  ],
  steps: [
    {
      short: 'Implied',
      chapter: 'setup',
      title: 'A new VPC denies all ingress and allows all egress',
      body: [
        'A <span class="term">VPC firewall</span> is the allow and deny rules of one VPC network, enforced at every VM’s network interface and managed with <code>roles/compute.securityAdmin</code>.',
        '<span class="term">Ingress</span> is traffic arriving at a VM; <span class="term">egress</span> is traffic leaving one. With no rules yet, <code>nimbus-vpc</code> has only two <span class="term">implied rules</span> at the lowest priority, <code>65535</code>: deny all ingress, allow all egress. Storefront cannot reach Checkout.',
      ],
      callout: { kind: 'tip', text: 'Implied rules cannot be deleted. They decide only when no rule of yours matches the packet.' },
      metrics: { publicIps: 0, verdict: { v: 'deny ingress', tone: 'warn' }, priority: '65535 (implied)', egress: 'allowed' },
      scene: scene(
        {
          vpc: zone(400, 184, 740, 250, 'Global VPC: nimbus-vpc', { tone: 'blue', sub: 'roles/compute.securityAdmin' }),
          store: store(126, 190),
          fw: fw(376, 190),
          chk: chk(638, 140, { tags: [tag('ingress blocked', 'red')] }),
          ext: box(638, 254, 'Egress verdict', { icon: 'filter', tone: 'teal', sub: 'allowed to leave' }),
          impPanel: panel(400, 404, 'Implied rules of every VPC network', [
            '! priority 65535 ingress : deny from 0.0.0.0/0 (all traffic)',
            '+ priority 65535 egress  : allow to 0.0.0.0/0 (all traffic)',
          ], { w: 530 }),
        },
        {
          inReq: link('store', 'fw', { fromSide: 'r', toSide: 'l', label: 'sends' }),
          blkIn: link('fw', 'chk', { fromSide: 'r', toSide: 'l', fromShift: -10, style: 'fail', label: 'deny', labelAt: 0.82 }),
          outOk: link('fw', 'ext', { fromSide: 'r', toSide: 'l', fromShift: 10, tone: 'green', label: 'allow', labelAt: 0.82 }),
        },
        [
          { path: ['inReq', 'blkIn'], kind: 'fail', rate: 0.8 },
          { path: ['inReq', 'outOk'], kind: 'http', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Priorities',
      chapter: 'technique',
      title: 'The lowest priority number wins; replies need no rule',
      body: [
        'Every rule carries a number from <code>0</code> to <code>65535</code>, its priority. The matching rule with the lowest number wins; the default is <code>1000</code>. Rule <code>allow-storefront</code> (ingress, TCP <code>8080</code>) beats the implied deny.',
        'Google Cloud runs a <span class="term">stateful firewall</span>: it tracks each allowed connection and lets its replies through. Checkout answers with no second rule.',
      ],
      callout: { kind: 'insight', text: 'A deny numbered 100 beats every allow numbered 1000. Keep low numbers free for emergencies.' },
      changes: [
        '+ Rule allow-storefront (1000) · priority panel',
        '− Egress verdict · implied rules panel',
        '~ Verdict deny → allow · priority 65535 → 1000',
      ],
      metrics: { publicIps: 0, verdict: { v: 'allow (1000)', tone: 'good' }, priority: '1000', egress: 'allowed' },
      scene: scene(
        {
          vpc: zone(400, 184, 740, 250, 'Global VPC: nimbus-vpc', { tone: 'blue' }),
          store: store(126, 184),
          fw: fw(382, 184, { sub: 'allow-storefront · 1000' }),
          chk: chk(642, 184, { tags: [tag('reply allowed', 'green')] }),
          prioPanel: panel(400, 404, 'Lowest matching priority number wins', [
            '# 200   : free for an emergency deny (would win)',
            '> 1000  : allow-storefront · ingress tcp:8080',
            '# 65535 : implied deny ingress / allow egress',
            '# same number: a deny beats an allow',
          ], { w: 545 }),
        },
        {
          inReq: link('store', 'fw', { fromSide: 'r', toSide: 'l', label: ':8080' }),
          allowIn: link('fw', 'chk', { fromSide: 'r', toSide: 'l', tone: 'green', label: '1000 allow' }),
        },
        [{ path: ['inReq', 'allowIn'], kind: 'http', bounce: true, back: 'ack', rate: 0.9 }],
      ),
    },
    {
      short: 'SA targets',
      chapter: 'tradeoff',
      title: 'Target rules by service account instead of network tags',
      body: [
        'A rule’s target says which VMs it applies to. <span class="term">Network tags</span> are free-text strings on a VM: anyone who can edit it (<code>roles/compute.instanceAdmin.v1</code>) can add the tag <code>checkout</code> to an unapproved VM.',
        '<span class="term">Service account targets</span> match VMs by the service account they run as. Attaching one needs <code>roles/iam.serviceAccountUser</code> on it, so IAM decides who joins. A rule cannot mix both.',
      ],
      callout: { kind: 'warn', text: 'Use tags for grouping only; draw production firewall boundaries with service accounts.' },
      changes: [
        '+ Rogue Dev VM (tag checkout, no SA) · targets panel',
        '− Priority panel',
        '~ Verdict → allow (SA target): the tag is ignored',
      ],
      metrics: { publicIps: 0, verdict: { v: 'allow (SA target)', tone: 'good' }, priority: '1000', egress: 'allowed' },
      scene: scene(
        {
          vpc: zone(400, 184, 740, 260, 'Global VPC: nimbus-vpc', { tone: 'blue' }),
          store: store(120, 184),
          fw: fw(372, 184, { sub: 'target: checkout-sa' }),
          chk: chk(638, 128, { sub: 'runs as checkout-sa', tags: [tag('rule applies', 'green')] }),
          rogue: box(638, 250, 'Rogue Dev VM', { icon: 'alert', tone: 'red', sub: 'tag: checkout (no SA)', tags: [tag('tag ignored', 'red')] }),
          tgtPanel: panel(400, 404, 'Rule targets: network tag vs service account', [
            '! tag target : whoever edits a VM can add the tag',
            '+ SA target  : needs iam.serviceAccountUser on the SA',
            '# one rule cannot mix tags and service accounts',
          ], { w: 535 }),
        },
        {
          inReq: link('store', 'fw', { fromSide: 'r', toSide: 'l', label: ':8080' }),
          allowSa: link('fw', 'chk', { fromSide: 'r', toSide: 'l', fromShift: -10, mid: 0.3, tone: 'green', label: 'SA ok', labelAt: 0.74 }),
          spoof: link('fw', 'rogue', { fromSide: 'r', toSide: 'l', fromShift: 10, mid: 0.3, style: 'fail', label: 'no SA', labelAt: 0.74 }),
        },
        [
          { path: ['inReq', 'allowSa'], kind: 'http', bounce: true, back: 'ack', rate: 0.8 },
          { path: ['inReq', 'spoof'], kind: 'fail', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'LB probes',
      chapter: 'problem',
      title: 'Blocked health checks make every backend look unhealthy',
      body: [
        'Nimbus Shop puts a load balancer, a Google-run proxy that spreads requests over the Checkout VMs, in front of Checkout. Its <span class="term">health check</span> probes port <code>8080</code> on each VM every few seconds; only VMs that answer get traffic.',
        'Probes come from Google’s range <code>35.191.0.0/16</code>. No rule allows it, so the implied deny drops them: Checkout runs fine, yet every VM is marked unhealthy.',
      ],
      callout: { kind: 'warn', text: 'With no healthy backend, a global external Application Load Balancer returns HTTP 503 to shoppers.' },
      changes: [
        '+ LB health check · “why it fails” panel',
        '− Storefront, Rogue Dev VM · targets panel',
        '~ Checkout VM marked unhealthy · verdict → probes denied · priority → 65535',
      ],
      metrics: { publicIps: 0, verdict: { v: 'probes denied', tone: 'bad' }, priority: '65535 (implied)', egress: 'allowed' },
      scene: scene(
        {
          probers: box(106, 184, 'LB health check', { icon: 'globe', tone: 'blue', sub: 'from 35.191.0.0/16' }),
          vpc: zone(520, 184, 510, 240, 'Global VPC: nimbus-vpc', { tone: 'blue' }),
          fw: fw(394, 184, { tone: 'red', sub: 'no rule for 35.191/16' }),
          chk: chk(666, 184, { sub: 'app up · checkout-sa', tags: [tag('marked unhealthy', 'red')] }),
          probePanel: panel(400, 404, 'Why the health check fails', [
            '! probe source  : 35.191.0.0/16 (Google, not Storefront)',
            '! no allow rule : implied deny (65535) drops every probe',
            '# shoppers get HTTP 503 from the load balancer',
          ], { w: 545 }),
        },
        {
          pReq: link('probers', 'fw', { fromSide: 'r', toSide: 'l', label: '/healthz' }),
          pDrop: link('fw', 'chk', { fromSide: 'r', toSide: 'l', style: 'fail', label: '65535 deny' }),
        },
        [{ path: ['pReq', 'pDrop'], kind: 'fail', rate: 1.0 }],
      ),
    },
    {
      short: 'Probe rule',
      chapter: 'solution',
      title: 'Allow Google’s load balancer ranges and backends turn healthy',
      body: [
        'Add <code>allow-lb-health</code>: ingress, TCP <code>8080</code>, target <code>checkout-sa</code>, sources <code>35.191.0.0/16</code> and <code>130.211.0.0/22</code>. Probes use the first range; a global external Application Load Balancer forwards shoppers’ requests from both.',
        'Probes now get <code>200 OK</code>, and after two passes in a row (the default) a VM counts as healthy. Checkout still accepts nothing straight from the internet.',
      ],
      callout: { kind: 'tip', text: 'Scope the rule to the service account and port. Never open 0.0.0.0/0 to pass a health check.' },
      changes: [
        '+ Rule allow-lb-health (1000) · rule panel',
        '− “Why the health check fails” panel',
        '~ Checkout VM: marked unhealthy → healthy',
        '~ Verdict → probes allowed · priority 65535 → 1000',
      ],
      metrics: { publicIps: 0, verdict: { v: 'probes allowed', tone: 'good' }, priority: '1000', egress: 'allowed' },
      scene: scene(
        {
          probers: box(106, 184, 'LB health check', { icon: 'globe', tone: 'blue', sub: 'from 35.191.0.0/16' }),
          vpc: zone(520, 184, 510, 240, 'Global VPC: nimbus-vpc', { tone: 'blue' }),
          fw: fw(394, 184, { sub: 'allow-lb-health · 1000' }),
          chk: chk(666, 184, { sub: 'app up · checkout-sa', tags: [tag('healthy', 'green')] }),
          okPanel: panel(400, 404, 'Firewall rule for load balancer backends', [
            '+ direction : INGRESS · priority 1000',
            '+ sources   : 35.191.0.0/16, 130.211.0.0/22',
            '+ target    : checkout-sa · tcp:8080',
            '# probes: 35.191/16 · app LB requests: both',
          ], { w: 495 }),
        },
        {
          pReq: link('probers', 'fw', { fromSide: 'r', toSide: 'l', label: '/healthz' }),
          pAllow: link('fw', 'chk', { fromSide: 'r', toSide: 'l', tone: 'green', label: '200 OK' }),
        },
        [{ path: ['pReq', 'pAllow'], kind: 'beat', bounce: true, back: 'ack', rate: 0.9 }],
      ),
    },
    {
      short: 'SSH risk',
      chapter: 'problem',
      title: 'Exposing port 22 on public IPs invites brute-force scans',
      body: [
        'To debug Checkout, an engineer gets an exception to the no-external-IP policy. The VM receives an external (public) IP, and a new rule opens TCP port <code>22</code> to <code>0.0.0.0/0</code>.',
        'Scanners sweep the whole IPv4 internet and soon start guessing logins. Key-only login stops the guessing, but the VM stays exposed to every SSH bug and stolen key.',
      ],
      callout: { kind: 'warn', text: 'Never leave TCP 22 (SSH) or 3389 (RDP) open to 0.0.0.0/0 on production VMs.' },
      changes: [
        '+ Dev Admin, Internet Scanners · public SSH exposure panel',
        '− LB health check · rule panel',
        '~ Checkout VM: public IP, tcp:22 open to all',
        '~ Public IPs 0 → 1 · verdict → allow any → :22 · egress → via public IP',
      ],
      metrics: { publicIps: { v: 1, tone: 'bad' }, verdict: { v: 'allow any → :22', tone: 'bad' }, priority: '1000', egress: 'via public IP' },
      scene: scene(
        {
          dev: box(106, 128, 'Dev Admin', { icon: 'user', tone: 'slate', sub: 'SSH :22' }),
          scanner: box(106, 246, 'Internet Scanners', { icon: 'alert', tone: 'red', sub: '0.0.0.0/0 bots' }),
          vpc: zone(510, 184, 514, 246, 'Global VPC: nimbus-vpc', { tone: 'red', sub: 'public IP attached' }),
          fw: fw(380, 184, { tone: 'red', sub: 'allow 0.0.0.0/0 :22' }),
          chk: chk(640, 184, { sub: 'public IP + 10.10.0.3', tags: [tag('SSH exposed!', 'red')] }),
          sshPanel: panel(400, 404, 'What a public IP plus open port 22 exposes', [
            '! VM has an external IP and tcp:22 open to 0.0.0.0/0',
            '! scanners reach sshd straight from the internet',
          ], { w: 530 }),
        },
        {
          dIn: link('dev', 'fw', { fromSide: 'r', toSide: 'l', label: 'SSH' }),
          sIn: link('scanner', 'fw', { fromSide: 'r', toSide: 'l', tone: 'red', label: 'brute force' }),
          fwd: link('fw', 'chk', { fromSide: 'r', toSide: 'l', tone: 'red', label: ':22 open' }),
        },
        [
          { path: ['dIn', 'fwd'], kind: 'http', rate: 0.5 },
          { path: ['sIn', 'fwd'], kind: 'denied', rate: 1.1 },
        ],
      ),
    },
    {
      short: 'IAP tunnel',
      chapter: 'solution',
      title: 'IAP tunnels SSH to a VM that has no public IP',
      body: [
        'Remove the public IP and connect through IAP. <span class="term">Identity-Aware Proxy</span> (<code>iap.googleapis.com</code>) is a Google-run proxy that checks your identity and IAM role before it forwards a TCP connection.',
        'Admins get <code>roles/iap.tunnelResourceAccessor</code>. The firewall allows TCP <code>22</code> only from <code>35.235.240.0/20</code>, the range IAP connects from. Scanners have no address left to hit.',
      ],
      callout: { kind: 'insight', text: 'Identity is checked first, the firewall second. The VM sees SSH from one Google range only.' },
      changes: [
        '+ IAP Proxy · IAP tunnel panel',
        '− Public SSH exposure panel',
        '~ Public IPs 1 → 0 · verdict → allow IAP → :22 · egress → internal only',
      ],
      metrics: { publicIps: { v: 0, tone: 'good' }, verdict: { v: 'allow IAP → :22', tone: 'good' }, priority: '1000', egress: 'internal only' },
      scene: scene(
        {
          dev: box(76, 126, 'Dev Admin', { icon: 'user', tone: 'slate', sub: 'gcloud CLI' }),
          iap: box(266, 126, 'IAP Proxy', { icon: 'lock', tone: 'amber', sub: '35.235.240.0/20' }),
          scanner: box(96, 248, 'Internet Scanners', { icon: 'alert', tone: 'red', sub: '0.0.0.0/0 bots' }),
          vpc: zone(578, 184, 408, 246, 'Global VPC: nimbus-vpc', { tone: 'blue' }),
          fw: fw(470, 184, { sub: '35.235.240.0/20' }),
          chk: chk(686, 184, { sub: 'private IP only', tags: [tag('0 public IPs', 'green')] }),
          iapPanel: panel(400, 404, 'SSH through an IAP tunnel, no public IP', [
            '+ IAM role : roles/iap.tunnelResourceAccessor',
            '+ firewall : allow 35.235.240.0/20 tcp:22 (3389 for RDP)',
            '# gcloud compute ssh VM --tunnel-through-iap',
          ], { w: 565 }),
        },
        {
          dIap: link('dev', 'iap', { fromSide: 'r', toSide: 'l', label: 'HTTPS' }),
          iFw: link('iap', 'fw', { fromSide: 'r', toSide: 'l', toShift: -10, tone: 'amber', label: 'tcp:22' }),
          sBlk: link('scanner', 'fw', { fromSide: 'r', toSide: 'l', toShift: 10, style: 'fail', label: 'no public IP' }),
          ok: link('fw', 'chk', { fromSide: 'r', toSide: 'l', tone: 'green', label: 'allow' }),
        },
        [
          { path: ['dIap', 'iFw', 'ok'], kind: 'token', bounce: true, back: 'ack', rate: 0.8 },
          { path: ['sBlk'], kind: 'fail', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'VPC routes',
      chapter: 'technique',
      title: 'Routes pick the next hop: the most specific prefix wins',
      body: [
        'A firewall only says yes or no. <span class="term">VPC routes</span> say where a packet goes next: the most specific matching range wins (longest prefix).',
        'Each VPC gets subnet routes and a default route, <code>0.0.0.0/0</code> to the default internet gateway. Fulfillment calls the carrier’s API: firewall and route both say yes, yet no packet gets out.',
      ],
      callout: { kind: 'warn', text: 'The internet gateway serves only VMs with an external IP or Cloud NAT.' },
      changes: [
        '+ Fulfillment VM, VPC routing, Partner network, Carrier API, routes panel',
        '− Checkout VM, VPC Firewall, IAP Proxy, Dev Admin, Internet Scanners, IAP tunnel panel',
        '~ Verdict → allow egress · priority → 65535 · egress → no external IP',
      ],
      metrics: { publicIps: 0, verdict: 'allow egress', priority: '65535 (implied)', egress: { v: 'no external IP', tone: 'bad' } },
      scene: scene(
        {
          vpc: zone(290, 184, 520, 246, 'Global VPC: nimbus-vpc', { tone: 'blue' }),
          ful: box(130, 184, 'Fulfillment VM', { icon: 'truck', tone: 'teal', sub: '10.20.0.2 (private)' }),
          rtr: box(400, 184, 'VPC routing', { icon: 'split', tone: 'blue', sub: 'most specific route' }),
          partner: box(684, 124, 'Partner network', { icon: 'broker', tone: 'teal', sub: '10.200.0.0/16' }),
          carrier: box(684, 244, 'Carrier API', { icon: 'cloud', tone: 'slate', sub: 'on the internet' }),
          rtPanel: panel(400, 404, 'Routes of nimbus-vpc', [
            '+ 10.10.0.0/22  → eu-subnet (subnet route)',
            '+ 10.20.0.0/24  → us-subnet (subnet route)',
            '> 10.200.0.0/16 → appliance VM (custom static)',
            '> 0.0.0.0/0     → default internet gateway',
          ], { w: 560 }),
        },
        {
          toRtr: link('ful', 'rtr', { fromSide: 'r', toSide: 'l', label: 'egress' }),
          toWh: link('rtr', 'partner', { fromSide: 'r', toSide: 'l', fromShift: -10, mid: 0.2, tone: 'teal', label: '/16 route', labelAt: 0.7 }),
          toExt: link('rtr', 'carrier', { fromSide: 'r', toSide: 'l', fromShift: 10, mid: 0.2, style: 'fail', label: 'no external IP', labelAt: 0.7 }),
        },
        [
          { path: ['toRtr', 'toWh'], kind: 'http', rate: 0.6 },
          { path: ['toRtr', 'toExt'], kind: 'fail', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Cloud NAT',
      chapter: 'solution',
      title: 'Cloud NAT lets private VMs call out, and nothing call in',
      body: [
        'Add <span class="term">Cloud NAT</span>, a managed regional service that lets VMs without external IPs open connections to the internet. It is configured on a Cloud Router, the regional resource that holds its settings, and needs no proxy VM.',
        'The firewall and the default route stay as they are. NAT rewrites the source from <code>10.20.0.2</code> to a NAT IP and maps replies back. Reserve a static NAT IP and the carrier can allowlist it.',
      ],
      callout: { kind: 'insight', text: 'Outbound only: outside servers can answer a VM’s connection, never start one.' },
      changes: [
        '+ Internet host · Cloud NAT panel',
        '− Partner network · routes panel',
        '~ Routing box → Cloud NAT; route and firewall stay · egress → via Cloud NAT',
      ],
      metrics: { publicIps: 0, verdict: 'allow egress', priority: '65535 (implied)', egress: { v: 'via Cloud NAT', tone: 'good' } },
      scene: scene(
        {
          vpc: zone(290, 184, 520, 246, 'Global VPC: nimbus-vpc', { tone: 'blue' }),
          ful: box(130, 184, 'Fulfillment VM', { icon: 'truck', tone: 'teal', sub: '10.20.0.2 (private)' }),
          rtr: box(400, 184, 'Cloud NAT', { icon: 'globe', tone: 'blue', sub: 'us-central1 · source NAT', tags: [tag('outbound only', 'green')] }),
          stranger: box(684, 120, 'Internet host', { icon: 'alert', tone: 'red', sub: 'opens a connection' }),
          carrier: box(684, 246, 'Carrier API', { icon: 'cloud', tone: 'green', sub: 'sees the NAT IP', tags: [tag('allowlisted IP', 'green')] }),
          natPanel: panel(400, 404, 'Cloud NAT gateway in us-central1', [
            '+ source 10.20.0.2 → NAT IP (static if you reserve it)',
            '+ replies to connections a VM opened come back in',
            '! connections started from the internet are dropped',
            '# Fulfillment VMs keep zero external IPs',
          ], { w: 580 }),
        },
        {
          toNat: link('ful', 'rtr', { fromSide: 'r', toSide: 'l', label: 'private IP' }),
          outNat: link('rtr', 'carrier', { fromSide: 'r', toSide: 'l', fromShift: 10, mid: 0.25, tone: 'green', label: 'NAT IP', labelAt: 0.75 }),
          inBlk: link('stranger', 'rtr', { fromSide: 'l', toSide: 'r', toShift: -10, mid: 0.75, style: 'fail', label: 'no inbound', labelAt: 0.25 }),
        },
        [
          { path: ['toNat', 'outNat'], kind: 'http', bounce: true, back: 'ack', rate: 0.9 },
          { path: ['inBlk'], kind: 'fail', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap',
      body: [
        `<ul class="takeaways">
          <li>A VPC’s implied rules deny all ingress and allow all egress; among your own rules the lowest priority number wins.</li>
          <li>VPC firewalls are stateful: replies follow an allowed connection. Target rules by <b>service account</b>, not by editable network tags.</li>
          <li>Allow <code>35.191.0.0/16</code> and <code>130.211.0.0/22</code> so a global external Application Load Balancer’s probes and forwarded requests reach its backends.</li>
          <li>Reach VMs over SSH or RDP through <b>Identity-Aware Proxy</b> (allow <code>35.235.240.0/20</code>) and keep them without public IPs.</li>
          <li><b>VPC routes</b> send a packet to the most specific matching prefix; <b>Cloud NAT</b> gives private VMs outbound access and accepts nothing inbound.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Global Load Balancing & Cloud CDN</b>. Single Anycast IPs, edge caching, and cross-region failover.' },
      metrics: { publicIps: 0, verdict: 'allow egress', priority: '65535 (implied)', egress: { v: 'via Cloud NAT', tone: 'good' } },
      scene: scene(
        {
          vpc: zone(290, 184, 520, 246, 'Global VPC: nimbus-vpc', { tone: 'blue' }),
          ful: box(130, 184, 'Fulfillment VM', { icon: 'truck', tone: 'teal', sub: '10.20.0.2 (private)' }),
          rtr: box(400, 184, 'Cloud NAT', { icon: 'globe', tone: 'blue', sub: 'us-central1 · source NAT', tags: [tag('outbound only', 'green')] }),
          stranger: box(684, 120, 'Internet host', { icon: 'alert', tone: 'red', sub: 'opens a connection' }),
          carrier: box(684, 246, 'Carrier API', { icon: 'cloud', tone: 'green', sub: 'sees the NAT IP', tags: [tag('allowlisted IP', 'green')] }),
          natPanel: panel(400, 404, 'Cloud NAT gateway in us-central1', [
            '+ source 10.20.0.2 → NAT IP (static if you reserve it)',
            '+ replies to connections a VM opened come back in',
            '! connections started from the internet are dropped',
            '# Fulfillment VMs keep zero external IPs',
          ], { w: 580 }),
        },
        {
          toNat: link('ful', 'rtr', { fromSide: 'r', toSide: 'l', label: 'private IP' }),
          outNat: link('rtr', 'carrier', { fromSide: 'r', toSide: 'l', fromShift: 10, mid: 0.25, tone: 'green', label: 'NAT IP', labelAt: 0.75 }),
          inBlk: link('stranger', 'rtr', { fromSide: 'l', toSide: 'r', toShift: -10, mid: 0.75, style: 'fail', label: 'no inbound', labelAt: 0.25 }),
        },
        [
          { path: ['toNat', 'outNat'], kind: 'http', bounce: true, back: 'ack', rate: 0.9 },
          { path: ['inBlk'], kind: 'fail', rate: 0.7 },
        ],
      ),
    },
  ],
};
