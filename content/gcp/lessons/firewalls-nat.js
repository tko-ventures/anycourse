import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

const store = (x = 96, y = 175, o = {}) => box(x, y, 'Storefront', { icon: 'cart', tone: 'orange', sub: '10.10.0.2', ...o });
const fw = (x = 340, y = 175, o = {}) => box(x, y, 'VPC Firewall', { icon: 'shield', tone: 'amber', sub: 'priority 65535', ...o });
const chk = (x = 610, y = 175, o = {}) => box(x, y, 'Checkout VM', { icon: 'service', tone: 'blue', sub: '10.10.0.3 · :8080', ...o });

export default {
  id: 'firewalls-nat',
  title: 'Firewalls, Routes & Cloud NAT',
  summary: 'Filter traffic with stateful VPC firewalls, route packets cleanly, tunnel via IAP, and NAT private egress.',
  minutes: 10,
  level: 'beginner',
  metrics: [
    { key: 'publicIps', label: 'VM public IPs', better: 'lower' },
    { key: 'verdict', label: 'Firewall verdict' },
    { key: 'priority', label: 'Matched priority' },
    { key: 'egress', label: 'Egress path' },
  ],
  legend: [
    ['http', 'packet / traffic'],
    ['ack', 'allowed / stateful'],
    ['beat', 'health probe'],
    ['token', 'IAP tunnel'],
    ['denied', 'exposed / spoofed'],
    ['fail', 'blocked by rule'],
  ],
  goals: [
    { text: 'Why implied firewall rules deny ingress and allow egress', step: 1 },
    { text: 'How stateful firewall priorities decide packet verdicts', step: 2 },
    { text: 'Why service account targets beat mutable network tags', step: 3 },
    { text: 'Which probe ranges load balancer health checks need open', step: 5 },
    { text: 'How IAP tunnels allow SSH access with zero public IPs', step: 7 },
    { text: 'How Cloud NAT enables private outbound egress safely', step: 9 },
  ],
  quiz: [
    {
      q: 'A new custom VPC has zero user-created firewall rules. Storefront tries to call Checkout on port <code>8080</code> while Fulfillment uploads logs outbound. What happens?',
      options: [
        'Storefront ingress drops at priority 65535 while outbound egress succeeds',
        'Both internal ingress and outbound egress drop until explicit rules exist',
        'Internal VPC ingress succeeds automatically while outbound egress is denied',
      ],
      answer: 0,
      why: 'Every VPC has two implied priority 65535 rules: deny all ingress and allow all egress. Internal ingress still needs an explicit allow rule.',
    },
    {
      q: 'Why does Nimbus Shop target production firewall rules by service account instead of VM network tags?',
      options: [
        'Service account targets remove the need to pick priorities from 0 to 65535',
        'VM admins can edit network tags easily, whereas service accounts need IAM',
        'Network tags only filter UDP packets and ignore TCP web traffic on port 8080',
      ],
      answer: 1,
      why: 'Anyone holding roles/compute.instanceAdmin.v1 can attach network tags to a VM, while attaching a service account requires IAM permission.',
    },
    {
      q: 'Checkout VMs pass local curl checks on port <code>8080</code>, yet the Global Load Balancer marks every backend unhealthy. Which firewall range is missing?',
      options: [
        'Allow ingress from 35.235.240.0/20 on TCP port 22 for probes',
        'Allow egress to 199.36.153.8/30 for Private Google Access probes',
        'Allow ingress from 130.211.0.0/22 and 35.191.0.0/16 on port 8080',
      ],
      answer: 2,
      why: 'Google Cloud Load Balancer health checks probe backends from 130.211.0.0/22 and 35.191.0.0/16; implied deny drops them unless explicitly allowed.',
    },
    {
      q: 'Fulfillment VMs have no public IPs and reach a third-party shipping API through Cloud NAT. Can that external partner initiate a TCP connection back into a VM?',
      options: [
        'Yes: Cloud NAT assigns permanent inbound port forwarding to each private VM',
        'No: Cloud NAT translates outbound SNAT sessions only and blocks new inbound',
        'Only if the VM keeps an active IAP TCP tunnel open at the exact same time',
      ],
      answer: 1,
      why: 'Cloud NAT handles outbound source NAT (plus return packets of those outbound connections) and never allows unsolicited inbound internet connections.',
    },
  ],
  steps: [
    {
      short: 'Implied',
      chapter: 'setup',
      title: 'Implied firewall rules deny all ingress and allow all egress',
      body: [
        'Every <span class="term">VPC firewall</span> enforces distributed rules directly at each VM’s virtual network interface, managed via <code>roles/compute.securityAdmin</code>.',
        'Every new VPC starts with two <span class="term">implied rules</span> at <code>65535</code> priority: implied deny-all ingress and implied allow-all egress. Storefront cannot reach Checkout on port <code>8080</code> yet.',
      ],
      callout: { kind: 'tip', text: 'Implied 65535 rules cannot be deleted; only higher-precedence rules numbered from 0 up to 65534 can override them.' },
      metrics: { publicIps: 0, verdict: { v: 'deny ingress', tone: 'warn' }, priority: '65535 (implied)', egress: 'allow (65535)' },
      scene: scene(
        {
          vpc: zone(400, 184, 740, 250, 'Global VPC: nimbus-vpc', { tone: 'blue', sub: 'roles/compute.securityAdmin' }),
          store: store(126, 152),
          fw: fw(376, 190),
          chk: chk(638, 152, { tags: [tag('ingress blocked', 'red')] }),
          ext: box(638, 258, 'Outbound Log', { icon: 'globe', tone: 'teal', sub: 'egress ok' }),
          impPanel: panel(400, 404, 'Implied VPC firewall baseline', [
            '! priority 65535 ingress : deny 0.0.0.0/0 (all traffic)',
            '+ priority 65535 egress  : allow 0.0.0.0/0 (all traffic)',
          ], { w: 530 }),
        },
        {
          inReq: link('store', 'fw', { fromSide: 'r', toSide: 'l', label: ':8080' }),
          blkIn: link('fw', 'chk', { fromSide: 'r', toSide: 'l', style: 'fail', label: '65535 deny' }),
          outOk: link('fw', 'ext', { fromSide: 'r', toSide: 'l', tone: 'green', label: '65535 allow' }),
        },
        [
          { path: ['inReq', 'blkIn'], kind: 'fail', rate: 0.8 },
          { path: ['outOk'], kind: 'http', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Priorities',
      chapter: 'technique',
      title: 'Lower firewall priority numbers beat higher ones statefully',
      body: [
        'Rules rank from <code>0</code> to <code>65535</code> by priority, where lower numbers win and explicit rules default to <code>1000</code>. Adding <code>allow-storefront</code> at <code>1000</code> overrides the implied <code>65535</code> deny.',
        'GCP runs a <span class="term">stateful firewall</span>: once an ingress request is allowed, return response packets are permitted automatically without writing a matching egress rule.',
      ],
      callout: { kind: 'insight', text: 'Emergency block rules at rank 100 or 200 override normal allow rules at rank 1000 immediately.' },
      changes: [
        '+ Priority evaluation panel shows stateful return & override',
        '− Outbound Log & Implied VPC firewall baseline hidden',
        '~ VPC Firewall enforces allow-storefront (priority 1000)',
        '~ Firewall verdict → allow (1000) · Matched priority → 1000 < 65535 · Egress path → stateful return',
      ],
      metrics: { publicIps: 0, verdict: { v: 'allow (1000)', tone: 'good' }, priority: '1000 < 65535', egress: 'stateful return' },
      scene: scene(
        {
          vpc: zone(400, 184, 740, 250, 'Global VPC: nimbus-vpc', { tone: 'blue' }),
          store: store(126, 184),
          fw: fw(382, 184, { sub: 'priority 1000 allow' }),
          chk: chk(642, 184, { tags: [tag('return allowed', 'green')] }),
          prioPanel: panel(400, 404, 'Priority evaluation (0 to 65535)', [
            '> priority 200   : emergency deny (beats 1000)',
            '+ priority 1000  : allow-storefront TCP:8080 (default)',
            '# priority 65535 : implied deny-ingress / allow-egress',
          ], { w: 545 }),
        },
        {
          inReq: link('store', 'fw', { fromSide: 'r', toSide: 'l', label: 'SYN :8080' }),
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
        'Rule targets decide which Checkout VMs match. <span class="term">Network tags</span> are mutable string labels on a VM: anyone with <code>roles/compute.instanceAdmin.v1</code> can attach tag <code>checkout</code> to an unauthorized VM.',
        '<span class="term">Service account targets</span> tie firewall membership to IAM (<code>roles/iam.serviceAccountUser</code>). Remember: one rule cannot mix tags and service accounts.',
      ],
      callout: { kind: 'warn', text: 'Keep network tags for non-security grouping; use service account targets for production firewall boundaries.' },
      changes: [
        '+ Rogue Dev VM & Network tags vs Service Account targets panel',
        '− Priority evaluation panel removed',
        '~ Firewall verdict → SA-scoped · Matched priority → 1000 (SA match)',
      ],
      metrics: { publicIps: 0, verdict: { v: 'SA-scoped', tone: 'good' }, priority: '1000 (SA match)', egress: 'stateful return' },
      scene: scene(
        {
          vpc: zone(400, 184, 740, 260, 'Global VPC: nimbus-vpc', { tone: 'blue' }),
          store: store(120, 184),
          fw: fw(372, 184, { sub: 'target: checkout-sa' }),
          chk: chk(638, 128, { sub: 'checkout-sa', tags: [tag('IAM verified', 'green')] }),
          rogue: box(638, 250, 'Rogue Dev VM', { icon: 'alert', tone: 'red', sub: 'tag: checkout (no SA)', tags: [tag('spoofed tag!', 'red')] }),
          tgtPanel: panel(400, 404, 'Network tags vs Service Account targets', [
            '! Network tags   : VM editors can add tags anytime',
            '+ Service Account: guarded by iam.serviceAccountUser',
            '# cannot mix tags and service accounts in one rule',
          ], { w: 535 }),
        },
        {
          inReq: link('store', 'fw', { fromSide: 'r', toSide: 'l', label: ':8080' }),
          allowSa: link('fw', 'chk', { fromSide: 'r', toSide: 'l', tone: 'green', label: 'SA matched' }),
          spoof: link('fw', 'rogue', { fromSide: 'r', toSide: 'l', tone: 'red', label: 'if tag used!' }),
        },
        [
          { path: ['inReq', 'allowSa'], kind: 'ack', rate: 0.8 },
          { path: ['spoof'], kind: 'denied', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'LB probes',
      chapter: 'problem',
      title: 'Blocked probes mark backend pools unhealthy',
      body: [
        'Nimbus Shop places a Google proxy in front of Checkout. Seconds later, every Checkout VM reports unhealthy even though the app runs fine locally.',
        'Google’s distributed probers originate from <code>130.211.0.0/22</code> and <code>35.191.0.0/16</code>, not from user IPs. Without an explicit rule, implied <code>65535</code> drops every probe.',
      ],
      callout: { kind: 'warn', text: 'Forgetting Google probe source ranges is one of the most common causes of 502 errors on new backends.' },
      changes: [
        '+ Google Probers & probe failure panel added',
        '− Storefront, Rogue Dev VM & Network tags vs Service Account targets removed',
        '~ Checkout VM marked unhealthy (probes dropped)',
        '~ Firewall verdict → probes dropped! · Matched priority → 65535 (implied)',
      ],
      metrics: { publicIps: 0, verdict: { v: 'probes dropped!', tone: 'bad' }, priority: '65535 (implied)', egress: 'stateful return' },
      scene: scene(
        {
          probers: box(106, 184, 'Google Probers', { icon: 'globe', tone: 'blue', sub: '130.211/22 · 35.191/16' }),
          vpc: zone(520, 184, 510, 240, 'Global VPC: nimbus-vpc', { tone: 'blue' }),
          fw: fw(394, 184, { tone: 'red', sub: 'no probe rule' }),
          chk: chk(666, 184, { state: 'down', sub: 'marked unhealthy!', tags: [tag('502 no backend', 'red')] }),
          probePanel: panel(400, 404, 'Why Google backend probing failed', [
            '! probe sources : 130.211.0.0/22 and 35.191.0.0/16',
            '! implied 65535 : drops probes before Checkout sees them',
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
      title: 'Allow load balancer health check probe ranges 130.211.0.0/22 and 35.191.0.0/16',
      body: [
        'A <span class="term">health check</span> continuously probes backend ports from <code>130.211.0.0/22</code> and <code>35.191.0.0/16</code> to verify instance readiness. Add <code>allow-lb-health</code> at rank <code>1000</code> targeting <code>checkout-sa</code>.',
        'Google load balancer probes pass through immediately and receive <code>200 OK</code>. Backends flip healthy while remaining closed to general internet traffic.',
      ],
      callout: { kind: 'tip', text: 'Scope probe rules strictly to the target service account and exact health port instead of opening 0.0.0.0/0.' },
      changes: [
        '+ Required LB health-check firewall rule panel added',
        '− Why Google backend probing failed removed',
        '~ Checkout VM restored healthy',
        '~ Firewall verdict → probes healthy · Matched priority → 1000 (allow)',
      ],
      metrics: { publicIps: 0, verdict: { v: 'probes healthy', tone: 'good' }, priority: '1000 (allow)', egress: 'stateful return' },
      scene: scene(
        {
          probers: box(106, 184, 'Google Probers', { icon: 'globe', tone: 'blue', sub: '130.211/22 · 35.191/16' }),
          vpc: zone(520, 184, 510, 240, 'Global VPC: nimbus-vpc', { tone: 'blue' }),
          fw: fw(394, 184, { sub: 'priority 1000 probe allow' }),
          chk: chk(666, 184, { sub: 'checkout-sa · 200 OK', tags: [tag('healthy', 'green')] }),
          okPanel: panel(400, 404, 'Required LB health-check firewall rule', [
            '+ direction : INGRESS · priority 1000',
            '+ sources   : 130.211.0.0/22, 35.191.0.0/16',
            '+ target    : checkout-sa · TCP:8080',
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
        'To debug a Checkout bug, an engineer attaches a public IP to the VM and opens TCP port <code>22</code> to <code>0.0.0.0/0</code>.',
        'Automated internet scanners start pounding SSH within minutes. Even with key auth, public SSH ports expand attack surface and violate landing-zone guardrails.',
      ],
      callout: { kind: 'warn', text: 'Never leave TCP 22 or 3389 open to 0.0.0.0/0 on production VMs.' },
      changes: [
        '+ Internet Scanners, Dev Admin & public SSH risk panel added',
        '− Google Probers & Required LB health-check firewall rule removed',
        '~ Checkout VM gains public IP with TCP:22 open',
        '~ VM public IPs 0 → 1 · Firewall verdict → 0.0.0.0/0 :22! · Matched priority → 1000 (exposed) · Egress path → direct public IP',
      ],
      metrics: { publicIps: { v: 1, tone: 'bad' }, verdict: { v: '0.0.0.0/0 :22!', tone: 'bad' }, priority: '1000 (exposed)', egress: 'direct public IP' },
      scene: scene(
        {
          dev: box(106, 128, 'Dev Admin', { icon: 'user', tone: 'slate', sub: 'SSH :22' }),
          scanner: box(106, 246, 'Internet Scanners', { icon: 'alert', tone: 'red', sub: '0.0.0.0/0 bots' }),
          vpc: zone(510, 184, 514, 246, 'Global VPC: nimbus-vpc', { tone: 'red', sub: 'public IP attached' }),
          fw: fw(380, 184, { tone: 'red', sub: 'allow 0.0.0.0/0 :22' }),
          chk: chk(640, 184, { sub: 'public IP + 10.10.0.3', tags: [tag('SSH exposed!', 'red')] }),
          sshPanel: panel(400, 404, 'Why public SSH breaks security guardrails', [
            '! VM holds ephemeral public IP + open TCP:22',
            '! automated scanners hit SSH nonstop from internet',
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
      title: 'IAP TCP tunneling lets admins SSH with zero public IPs',
      body: [
        'Strip the public IP and enable <span class="term">Identity-Aware Proxy</span> (<code>iap.googleapis.com</code>), Google’s zero-trust proxy that checks IAM before forwarding TCP tunnels.',
        'Grant admins <code>roles/iap.tunnelResourceAccessor</code> and permit TCP <code>22</code> only from <code>35.235.240.0/20</code> (the Identity-Aware Proxy CIDR). Scanners are dropped cold.',
      ],
      callout: { kind: 'insight', text: 'Zero-trust tunneling checks IAM identity first, then forwards encrypted SSH/RDP packets over Google’s backbone to private VMs.' },
      changes: [
        '+ IAP Proxy & Zero-trust SSH without public IPs panel added',
        '− Why public SSH breaks security guardrails removed',
        '~ Internet Scanners blocked · Checkout VM public IP removed',
        '~ VM public IPs 1 → 0 · Firewall verdict → IAP 35.235.240.0/20 · Matched priority → 1000 (IAP) · Egress path → private VPC',
      ],
      metrics: { publicIps: { v: 0, tone: 'good' }, verdict: { v: 'IAP 35.235.240.0/20', tone: 'good' }, priority: '1000 (IAP)', egress: 'private VPC' },
      scene: scene(
        {
          dev: box(76, 126, 'Dev Admin', { icon: 'user', tone: 'slate', sub: 'gcloud ssh' }),
          iap: box(266, 126, 'IAP Proxy', { icon: 'lock', tone: 'amber', sub: '35.235.240.0/20' }),
          scanner: box(96, 248, 'Internet Scanners', { icon: 'alert', tone: 'red', sub: '0.0.0.0/0 bots' }),
          vpc: zone(578, 184, 408, 246, 'Global VPC: nimbus-vpc', { tone: 'blue' }),
          fw: fw(470, 184, { sub: '35.235.240.0/20' }),
          chk: chk(686, 184, { sub: 'private IP only', tags: [tag('0 public IPs', 'green')] }),
          iapPanel: panel(400, 404, 'Zero-trust SSH without public IPs', [
            '+ IAM role : roles/iap.tunnelResourceAccessor',
            '+ firewall : allow 35.235.240.0/20 TCP:22 (and 3389 RDP)',
            '# api: iap.googleapis.com · scanners hit nothing',
          ], { w: 565 }),
        },
        {
          dIap: link('dev', 'iap', { fromSide: 'r', toSide: 'l', label: 'SSH' }),
          iFw: link('iap', 'fw', { fromSide: 'r', toSide: 'l', tone: 'amber', label: 'IAP' }),
          sBlk: link('scanner', 'fw', { fromSide: 'r', toSide: 'l', style: 'fail', label: 'no route' }),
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
      title: 'VPC routes match longest prefix across system and custom paths',
      body: [
        'Firewalls permit or drop packets, while <span class="term">VPC routes</span> decide where packets go next using longest-prefix matching.',
        'Every VPC auto-creates local subnet routes plus a default <code>0.0.0.0/0</code> internet route, and admins add custom static routes for appliances. Yet without a public IP, Fulfillment still cannot reach external Stripe APIs.',
      ],
      callout: { kind: 'warn', text: 'A default 0.0.0.0/0 internet route only works for VMs that hold an external IP or pass through NAT.' },
      changes: [
        '+ Fulfillment VM, VPC Router, Custom Hop, Stripe / Carrier & System + custom VPC route table',
        '− Dev Admin, IAP Proxy, Internet Scanners, VPC Firewall, Checkout VM & Zero-trust SSH without public IPs',
        '~ Firewall verdict → IAP + local · Matched priority → longest prefix · Egress path → blocked (no IP)',
      ],
      metrics: { publicIps: 0, verdict: 'IAP + local', priority: 'longest prefix', egress: { v: 'blocked (no IP)', tone: 'bad' } },
      scene: scene(
        {
          vpc: zone(290, 184, 520, 246, 'Global VPC: nimbus-vpc', { tone: 'blue' }),
          ful: box(130, 184, 'Fulfillment VM', { icon: 'truck', tone: 'teal', sub: '10.20.0.2 (private)' }),
          rtr: box(400, 184, 'VPC Router', { icon: 'split', tone: 'blue', sub: 'route table lookup' }),
          wh: box(684, 124, 'Custom Hop', { icon: 'broker', tone: 'teal', sub: '10.200.0.0/16' }),
          stripe: box(684, 244, 'Stripe / Carrier', { icon: 'card', tone: 'red', sub: '0.0.0.0/0 ext API' }),
          rtPanel: panel(400, 404, 'System + custom VPC route table', [
            '+ 10.10.0.0/22   -> local VPC subnets (system)',
            '> 10.200.0.0/16  -> custom appliance next hop',
            '! 0.0.0.0/0      -> internet gateway (fails: no ext IP)',
          ], { w: 560 }),
        },
        {
          toRtr: link('ful', 'rtr', { fromSide: 'r', toSide: 'l', label: 'egress lookup' }),
          toWh: link('rtr', 'wh', { fromSide: 'r', toSide: 'l', tone: 'teal', label: '/16 custom' }),
          toExt: link('rtr', 'stripe', { fromSide: 'r', toSide: 'l', style: 'fail', label: 'no ext IP' }),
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
      title: 'Cloud NAT enables private outbound egress without inbound exposure',
      body: [
        'Attach <span class="term">Cloud NAT</span>, a regional software-defined network address translation gateway managed alongside Cloud Router.',
        'Fulfillment keeps zero public IPs while Cloud NAT rewrites outbound source addresses (SNAT) to predictable static NAT IPs for Stripe or Carrier APIs. Unsolicited inbound internet packets stay completely blocked.',
      ],
      callout: { kind: 'insight', text: 'Cloud NAT is outbound-only: external servers can reply to established sessions, never initiate new inbound connections.' },
      changes: [
        '+ Cloud NAT outbound SNAT properties panel replaces route table panel',
        '− System + custom VPC route table removed · VPC Router upgraded to Cloud NAT',
        '~ Stripe / Carrier reached via static NAT IP · Carrier Inbound blocked',
        '~ Firewall verdict → outbound SNAT · Matched priority → 1000 (NAT ok) · Egress path → Cloud NAT SNAT',
      ],
      metrics: { publicIps: 0, verdict: { v: 'outbound SNAT', tone: 'good' }, priority: '1000 (NAT ok)', egress: { v: 'Cloud NAT SNAT', tone: 'good' } },
      scene: scene(
        {
          vpc: zone(290, 184, 520, 246, 'Global VPC: nimbus-vpc', { tone: 'blue' }),
          ful: box(130, 184, 'Fulfillment VM', { icon: 'truck', tone: 'teal', sub: '10.20.0.2 (private)' }),
          rtr: box(400, 184, 'Cloud NAT', { icon: 'globe', tone: 'blue', sub: 'regional SNAT gateway', tags: [tag('outbound only', 'green')] }),
          wh: box(684, 120, 'Carrier Inbound', { icon: 'alert', tone: 'red', sub: 'new TCP inbound?' }),
          stripe: box(684, 246, 'Stripe / Carrier', { icon: 'card', tone: 'green', sub: 'sees static NAT IP', tags: [tag('allowlisted IP', 'green')] }),
          natPanel: panel(400, 404, 'Cloud NAT outbound SNAT properties', [
            '+ VMs keep zero external IPs (no inbound internet attack)',
            '+ assigns predictable static NAT IPs for partner allowlists',
            '! unsolicited inbound connections from internet dropped',
          ], { w: 580 }),
        },
        {
          toNat: link('ful', 'rtr', { fromSide: 'r', toSide: 'l', label: 'private src' }),
          outNat: link('rtr', 'stripe', { fromSide: 'r', toSide: 'l', tone: 'green', label: 'SNAT egress' }),
          inBlk: link('wh', 'rtr', { fromSide: 'l', toSide: 'r', style: 'fail', label: 'no inbound' }),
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
          <li>Every VPC has implied <code>65535</code> rules: deny-all ingress and allow-all egress; lower priority numbers win.</li>
          <li>VPC firewalls are stateful and should target IAM <b>service accounts</b> rather than mutable network tags.</li>
          <li>Always allow Google LB probe ranges (<code>130.211.0.0/22</code> and <code>35.191.0.0/16</code>) so health checks stay green.</li>
          <li>Use <b>Identity-Aware Proxy</b> (<code>35.235.240.0/20</code>) for SSH/RDP with zero public VM IPs.</li>
          <li><b>VPC routes</b> pick longest prefixes, while <b>Cloud NAT</b> provides outbound SNAT with zero inbound exposure.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Global Load Balancing & Cloud CDN</b>. Single Anycast IPs, edge caching, and cross-region failover.' },
      metrics: { publicIps: 0, verdict: { v: 'outbound SNAT', tone: 'good' }, priority: '1000 (NAT ok)', egress: { v: 'Cloud NAT SNAT', tone: 'good' } },
      scene: scene(
        {
          vpc: zone(290, 184, 520, 246, 'Global VPC: nimbus-vpc', { tone: 'blue' }),
          ful: box(130, 184, 'Fulfillment VM', { icon: 'truck', tone: 'teal', sub: '10.20.0.2 (private)' }),
          rtr: box(400, 184, 'Cloud NAT', { icon: 'globe', tone: 'blue', sub: 'regional SNAT gateway', tags: [tag('outbound only', 'green')] }),
          wh: box(684, 120, 'Carrier Inbound', { icon: 'alert', tone: 'red', sub: 'new TCP inbound?' }),
          stripe: box(684, 246, 'Stripe / Carrier', { icon: 'card', tone: 'green', sub: 'sees static NAT IP', tags: [tag('allowlisted IP', 'green')] }),
          natPanel: panel(400, 404, 'Cloud NAT outbound SNAT properties', [
            '+ VMs keep zero external IPs (no inbound internet attack)',
            '+ assigns predictable static NAT IPs for partner allowlists',
            '! unsolicited inbound connections from internet dropped',
          ], { w: 580 }),
        },
        {
          toNat: link('ful', 'rtr', { fromSide: 'r', toSide: 'l', label: 'private src' }),
          outNat: link('rtr', 'stripe', { fromSide: 'r', toSide: 'l', tone: 'green', label: 'SNAT egress' }),
          inBlk: link('wh', 'rtr', { fromSide: 'l', toSide: 'r', style: 'fail', label: 'no inbound' }),
        },
        [
          { path: ['toNat', 'outNat'], kind: 'http', bounce: true, back: 'ack', rate: 0.9 },
          { path: ['inBlk'], kind: 'fail', rate: 0.7 },
        ],
      ),
    },
  ],
};
