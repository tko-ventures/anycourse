import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// The cast: shoppers on the left, Storefront / Google edge in the middle-left,
// compute & database inside the hosting zone on the right, and a panel below when needed.
const shoppers = (y = 185, label = 'EU shoppers', o = {}) =>
  box(78, y, label, { icon: 'users', tone: 'slate', ...o });
const usShoppers = (y = 300, o = {}) =>
  box(78, y, 'US shoppers', { icon: 'users', tone: 'slate', ...o });
const storefront = (y = 185, o = {}) =>
  box(262, y, 'Storefront', { icon: 'cart', tone: 'orange', sub: 'web edge', ...o });
const edgePop = (y = 300, o = {}) =>
  box(262, y, 'Google PoP', { icon: 'globe', tone: 'blue', sub: 'nearest edge', ...o });

const checkout = (y = 160, o = {}) =>
  box(470, y, 'Checkout', { icon: 'service', tone: 'blue', sub: '4 servers', ...o });
const burst = (x = 470, y = 262, o = {}) =>
  box(x, y, 'Scale pool', { icon: 'layers', tone: 'blue', sub: 'auto-added', ...o });
const ordersDb = (x = 682, y = 160, o = {}) =>
  box(x, y, 'Orders DB', { icon: 'db', tone: 'violet', sub: 'self-managed', ...o });

const hostZone = (label, sub, o = {}) =>
  zone(572, 200, 412, 240, label, { tone: 'slate', sub, ...o });

const req = (from, to, o = {}) => link(from, to, { tone: 'blue', ...o });

export default {
  id: 'why-gcp',
  title: 'Why Google Cloud Exists',
  summary: 'Elastic compute, private global fiber and managed services: what GCP solves, and what you still own.',
  minutes: 10,
  level: 'beginner',
  metrics: [
    { key: 'servers', label: 'Active servers' },
    { key: 'idle', label: 'Idle capacity', unit: '%', better: 'lower' },
    { key: 'rtt', label: 'US shopper RTT', unit: 'ms', better: 'lower' },
    { key: 'lost', label: 'Orders dropped', better: 'lower' },
  ],
  legend: [
    ['http', 'shopper request'],
    ['ack', 'response'],
    ['token', 'API / policy'],
    ['fail', 'dropped / slow'],
  ],
  goals: [
    { text: 'Why fixed hardware racks sit idle most days yet fail during spikes', step: 2 },
    { text: 'How elastic compute scales out in seconds and scales down afterwards', step: 4 },
    { text: 'How Google’s private backbone fiber cuts long-distance latency', step: 6 },
    { text: 'What managed services remove, and what shared responsibility keeps on you', step: 8 },
    { text: 'Why variable cloud billing requires active cost discipline', step: 9 },
  ],
  checks: {
    ignore: ['changes-match-diff@step 8', 'continuity@step 8', 'changes-match-diff@step 9'],
  },
  quiz: [
    {
      q: 'Nimbus Shop buys 12 servers for peak holiday sales. In February, traffic needs only 3 servers. What is the real cost of owning the rack?',
      options: [
        'Only the electricity for the 3 busy servers',
        'Paying year-round for 9 servers sitting idle',
        'A slightly higher latency on quiet weekdays',
      ],
      answer: 1,
      why: 'Owned hardware is paid for upfront whether it runs at 90% or 10%. Cloud billing trades fixed upfront capacity for paying per second of active compute.',
    },
    {
      q: 'A shopper in Chicago hits Nimbus Shop’s service hosted in Belgium. How does a Google edge Point of Presence speed up the trip?',
      options: [
        'It puts traffic onto Google’s private fiber near the shopper',
        'It caches live checkout database writes locally at the edge',
        'It forwards requests through local ISP peering until Belgium',
      ],
      answer: 0,
      why: 'Traffic enters Google’s network at a nearby Point of Presence and rides private backbone fiber instead of crossing crowded public internet hops.',
    },
    {
      q: 'Nimbus Shop switches Orders DB to Cloud SQL, then a developer adds <code>0.0.0.0/0</code> to its authorized networks. Whose mistake is the exposure?',
      options: [
        'Google’s: managed databases block public traffic automatically',
        'Shared equally: Google approves every database network rule',
        'Nimbus Shop’s: network access and data remain the customer’s job',
      ],
      answer: 2,
      why: 'Under shared responsibility, Google secures the data centers, hardware and managed OS patching. Network rules, IAM access and data configuration stay yours.',
    },
    {
      q: 'After migrating to Google Cloud, why can Nimbus Shop’s monthly bill still end up higher than the old rack?',
      options: [
        'Cloud servers always cost more per hour than bare metal',
        'Idle test VMs and cross-region traffic keep running on the meter',
        'Google Cloud charges extra penalty fees whenever auto-scaling runs',
      ],
      answer: 1,
      why: 'Elasticity removes procurement lead time, not cost discipline. Resources that never scale down or clean up keep billing every hour.',
    },
  ],
  steps: [
    {
      short: 'Fixed rack',
      chapter: 'setup',
      title: 'A shop sized for an average Tuesday',
      body: [
        'Nimbus Shop runs in a rented colocation rack in Frankfurt. Four servers handle Checkout and the Orders database at about 30% load.',
        'That leaves 70% of the hardware sitting idle on normal days, just in case traffic rises. For an ordinary afternoon, everything is calm.',
      ],
      callout: { kind: 'tip', text: 'In this illustrative scenario, 4 servers absorb normal traffic comfortably, while US shoppers still cross the public internet to reach Europe.' },
      metrics: { servers: 4, idle: 70, rtt: 150, lost: 0 },
      scene: scene(
        {
          shoppers: shoppers(185),
          storefront: storefront(185),
          rack: hostZone('Colocation rack · Frankfurt', '4 fixed servers'),
          checkout: checkout(160, { load: 0.3 }),
          ordersDb: ordersDb(682, 160),
          note: panel(572, 395, 'Hardware math', ['  peak budget   4 servers', '  normal use    ~30% busy', '# 70% capacity sits idle']),
        },
        {
          s1: req('shoppers', 'storefront', { label: 'HTTPS' }),
          s2: req('storefront', 'checkout'),
          s3: req('checkout', 'ordersDb', { label: 'SQL' }),
        },
        [{ path: ['s1', 's2', 's3'], kind: 'http', bounce: true, back: 'ack', rate: 0.9 }],
      ),
    },
    {
      short: 'Sale spike',
      chapter: 'problem',
      title: 'Black Friday overwhelms the fixed rack',
      body: [
        'A holiday drop pushes orders to eight times normal traffic. All four servers hit 100% load and requests start timing out.',
        'Buying more servers takes weeks to ship, rack and wire. By the time new hardware arrives, the sale is over and 420 orders are lost.',
      ],
      callout: { kind: 'warn', text: 'Fixed capacity forces an ugly trade: overpay for hardware that idles all year, or drop customers during your biggest hour.' },
      changes: ['~ Traffic jumps 8× on the fixed rack', '~ Checkout overloaded at 100% load', '~ Idle capacity 70 → 0% · Orders dropped 0 → 420'],
      metrics: { servers: 4, idle: { v: 0, tone: 'warn' }, rtt: 150, lost: { v: 420, tone: 'bad' } },
      scene: scene(
        {
          shoppers: shoppers(185),
          storefront: storefront(185, { tags: [tag('8× traffic', 'amber')] }),
          rack: hostZone('Colocation rack · Frankfurt', 'saturated', { tone: 'red' }),
          checkout: checkout(160, { state: 'hot', load: 1, tags: [tag('100% · queues full', 'red')] }),
          ordersDb: ordersDb(682, 160, { state: 'hot', load: 0.92 }),
          note: panel(572, 395, 'Lead time trap', ['! hardware order: 4–6 weeks', '! requests drop at the queue', '# zero room to burst today']),
        },
        {
          s1: req('shoppers', 'storefront', { label: 'HTTPS', tone: 'amber' }),
          s2: req('storefront', 'checkout', { style: 'fail' }),
          s3: req('checkout', 'ordersDb', { label: 'SQL', tone: 'red' }),
        },
        [
          { path: ['s1'], kind: 'http', rate: 2.2 },
          { path: ['s2'], kind: 'fail', rate: 1.8 },
          { path: ['s3'], kind: 'http', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Elasticity',
      chapter: 'solution',
      title: 'Elastic compute adds capacity in seconds',
      body: [
        'Nimbus Shop moves to Google Cloud in Belgium (<code>europe-west1</code>). During the sale, <span class="term">elasticity</span> launches eight prebuilt servers in seconds.',
        'Twelve servers now share the load cleanly at around 80% utilization. Dropped orders return to zero without touching a screwdriver.',
      ],
      callout: { kind: 'insight', text: 'Cloud data centers hold vast shared pools of compute already wired and powered, so your capacity tracks real demand.' },
      changes: ['~ Rack replaced by Google Cloud (europe-west1)', '+ Scale pool adds 8 servers in seconds', '~ Servers 4 → 12 · Idle 0 → 20% · Dropped 420 → 0', '− Lead time trap panel closed'],
      metrics: { servers: { v: 12, tone: 'good' }, idle: { v: 20, tone: 'good' }, rtt: 150, lost: { v: 0, tone: 'good' } },
      scene: scene(
        {
          shoppers: shoppers(185),
          storefront: storefront(185, { tags: [tag('8× traffic', 'amber')] }),
          rack: hostZone('Google Cloud · europe-west1', 'elastic pool', { tone: 'blue' }),
          checkout: checkout(160, { load: 0.8 }),
          burst: burst(470, 260, { sub: '+8 servers', tags: [tag('added in seconds', 'green')] }),
          ordersDb: ordersDb(682, 160, { load: 0.68, sub: 'scaled tier' }),
        },
        {
          s1: req('shoppers', 'storefront', { label: 'HTTPS' }),
          s2: req('storefront', 'checkout', { fromShift: -8, mid: 0.38 }),
          s2b: req('storefront', 'burst', { fromSide: 'r', fromShift: 10, toSide: 'l', mid: 0.48 }),
          s3: req('checkout', 'ordersDb', { label: 'SQL' }),
          s3b: req('burst', 'ordersDb', { fromSide: 'r', toSide: 'b' }),
        },
        [
          { path: ['s1', 's2', 's3'], kind: 'http', bounce: true, back: 'ack', rate: 1.4 },
          { path: ['s1', 's2b', 's3b'], kind: 'http', bounce: true, back: 'ack', rate: 1.4 },
        ],
      ),
    },
    {
      short: 'Scale down',
      chapter: 'technique',
      title: 'Scale back down when the crowd leaves',
      body: [
        'Midnight arrives and traffic returns to normal. Google Cloud terminates the extra capacity automatically, leaving two right-sized servers running.',
        'With <span class="term">pay-as-you-go</span> billing, the meter stops the moment those instances terminate. You stop paying for Tuesday’s quiet hours.',
      ],
      changes: ['− Scale pool terminated after sale', '~ Active servers 12 → 2 · Idle capacity 20 → 40%', '+ Pay-as-you-go summary shown'],
      metrics: { servers: 2, idle: { v: 40, tone: 'good' }, rtt: 150, lost: 0 },
      scene: scene(
        {
          shoppers: shoppers(185),
          storefront: storefront(185),
          rack: hostZone('Google Cloud · europe-west1', '2 active servers', { tone: 'blue' }),
          checkout: checkout(160, { sub: '2 servers', load: 0.6, tags: [tag('auto-scaled', 'green')] }),
          ordersDb: ordersDb(682, 160, { load: 0.3 }),
          note: panel(572, 395, 'Pay-as-you-go', ['+ 12 servers during sale', '+ 2 servers at midnight', '# billed per second used']),
        },
        {
          s1: req('shoppers', 'storefront', { label: 'HTTPS' }),
          s2: req('storefront', 'checkout'),
          s3: req('checkout', 'ordersDb', { label: 'SQL' }),
        },
        [{ path: ['s1', 's2', 's3'], kind: 'http', bounce: true, back: 'ack', rate: 0.8 }],
      ),
    },
    {
      short: 'Public hops',
      chapter: 'problem',
      title: 'US shoppers wait on the public internet',
      body: [
        'US traffic grows, and North American shoppers still cross a dozen unrelated carrier networks before reaching Belgium.',
        'Each public handoff adds jitter and queueing delay. US shoppers see roughly 150 ms round-trip time just for network travel.',
      ],
      changes: ['+ US shoppers hit the European deployment', '~ Public internet path holds US shopper RTT at 150 ms', '− Pay-as-you-go summary closed'],
      metrics: { servers: 2, idle: 40, rtt: { v: 150, tone: 'warn' }, lost: 0 },
      scene: scene(
        {
          shoppers: shoppers(125),
          usShoppers: usShoppers(290, { tags: [tag('12 public hops', 'amber')] }),
          storefront: storefront(185),
          rack: hostZone('Google Cloud · europe-west1', '2 active servers', { tone: 'blue' }),
          checkout: checkout(160, { sub: '2 servers', load: 0.6 }),
          ordersDb: ordersDb(682, 160, { load: 0.35 }),
        },
        {
          s1: req('shoppers', 'storefront', { label: '25 ms' }),
          u1: req('usShoppers', 'storefront', { label: '150 ms', tone: 'amber' }),
          s2: req('storefront', 'checkout'),
          s3: req('checkout', 'ordersDb', { label: 'SQL' }),
        },
        [
          { path: ['s1', 's2', 's3'], kind: 'http', bounce: true, back: 'ack', rate: 0.8 },
          { path: ['u1', 's2', 's3'], kind: 'http', bounce: true, back: 'ack', speed: 85, rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Global fiber',
      chapter: 'solution',
      title: 'Ride Google’s private backbone early',
      body: [
        'Google operates over 200 edge <span class="term">Points of Presence</span> (PoPs) where user traffic enters its private subsea and terrestrial fiber.',
        'US requests enter Google’s network in North America, avoiding congested public peering. Pairing edge entry with a US backend cuts US shopper RTT from 150 ms to 45 ms.',
      ],
      callout: { kind: 'insight', text: 'Google Cloud runs workloads on the same private global network that powers Search and YouTube, not rented best-effort transit.' },
      changes: ['+ Google PoP brings US traffic onto private fiber', '~ Checkout spreads across EU + US backends', '~ US shopper RTT 150 → 45 ms'],
      metrics: { servers: 2, idle: 40, rtt: { v: 45, tone: 'good' }, lost: 0 },
      scene: scene(
        {
          shoppers: shoppers(125),
          usShoppers: usShoppers(290),
          storefront: storefront(125),
          edgePop: edgePop(290, { tags: [tag('private backbone', 'green')] }),
          rack: hostZone('Google Cloud · backbone + backends', 'private fiber', { tone: 'blue' }),
          checkout: checkout(195, { sub: 'EU + US backends', load: 0.6 }),
          ordersDb: ordersDb(682, 195, { load: 0.32 }),
        },
        {
          s1: req('shoppers', 'storefront', { label: '25 ms' }),
          u1: req('usShoppers', 'edgePop', { label: 'PoP' }),
          s2: req('storefront', 'checkout'),
          u2: req('edgePop', 'checkout', { label: '45 ms fiber', tone: 'green' }),
          s3: req('checkout', 'ordersDb', { label: 'SQL' }),
        },
        [
          { path: ['s1', 's2', 's3'], kind: 'http', bounce: true, back: 'ack', rate: 0.9 },
          { path: ['u1', 'u2', 's3'], kind: 'http', bounce: true, back: 'ack', rate: 1.1 },
        ],
      ),
    },
    {
      short: 'Managed',
      chapter: 'technique',
      title: 'Hand infrastructure toil to managed services',
      body: [
        'Running Checkout on VMs also meant patching Linux, rotating database disks and scripting manual failover. Every hour spent babysitting servers is an hour not spent on Nimbus Shop.',
        '<span class="term">Managed services</span> like Cloud Run and Cloud SQL run the underlying OS, backups and failover for you.',
      ],
      changes: ['~ Checkout moves to Cloud Run (managed)', '~ Orders DB moves to Cloud SQL (managed backups & failover)', '+ Platform panel compares what Google operates'],
      metrics: { servers: 2, idle: 40, rtt: 45, lost: 0 },
      scene: scene(
        {
          shoppers: shoppers(125),
          usShoppers: usShoppers(290),
          storefront: storefront(125),
          edgePop: edgePop(290),
          rack: hostZone('Google Cloud · managed platform', 'auto-patched', { tone: 'blue' }),
          checkout: checkout(160, { sub: 'Cloud Run · managed', tags: [tag('no OS patching', 'green')] }),
          ordersDb: ordersDb(682, 160, { sub: 'Cloud SQL · HA', tags: [tag('auto-backups', 'green')] }),
          note: panel(572, 395, 'Google operates', ['+ physical hosts & power', '+ hypervisor & kernel patches', '+ automatic DB standby failover']),
        },
        {
          s1: req('shoppers', 'storefront'),
          u1: req('usShoppers', 'edgePop'),
          s2: req('storefront', 'checkout'),
          u2: req('edgePop', 'checkout'),
          s3: req('checkout', 'ordersDb', { label: 'SQL' }),
        },
        [
          { path: ['s1', 's2', 's3'], kind: 'http', bounce: true, back: 'ack', rate: 0.9 },
          { path: ['u1', 'u2', 's3'], kind: 'http', bounce: true, back: 'ack', rate: 1.0 },
        ],
      ),
    },
    {
      short: 'Shared split',
      chapter: 'tradeoff',
      title: 'Cloud is shared responsibility, not zero risk',
      body: [
        'Under the <span class="term">shared responsibility</span> model, Google secures data centers, hardware and managed control planes while the customer secures configuration and data.',
        'Nimbus Shop still owns access rules, firewall ports, app code and data classification.',
      ],
      callout: { kind: 'warn', text: 'Cloud misconfigurations, such as public buckets or overly broad roles, are almost always customer errors, not outages.' },
      changes: ['− Deployment view hidden for security split', '+ Customer vs Google Cloud ownership zones'],
      metrics: { servers: 2, idle: 40, rtt: 45, lost: 0 },
      scene: scene(
        {
          customer: zone(200, 235, 340, 320, 'Nimbus Shop owns', { tone: 'amber', sub: 'configure & verify' }),
          custApp: box(200, 145, 'App code & secrets', { icon: 'code', tone: 'orange', w: 230 }),
          custIam: box(200, 225, 'IAM & access rules', { icon: 'shield', tone: 'amber', w: 230 }),
          custNet: box(200, 305, 'Firewalls & data rules', { icon: 'lock', tone: 'amber', w: 230 }),
          provider: zone(600, 235, 340, 320, 'Google Cloud owns', { tone: 'blue', sub: 'physical & platform' }),
          provNet: box(600, 145, 'Managed control plane', { icon: 'layers', tone: 'blue', w: 230 }),
          provHost: box(600, 225, 'Hypervisor & host OS', { icon: 'broker', tone: 'blue', w: 230 }),
          provPhys: box(600, 305, 'Data centers & fiber', { icon: 'globe', tone: 'blue', w: 230 }),
        },
        {
          boundary: link('custIam', 'provNet', { label: 'API boundary', heads: 'both', tone: 'slate' }),
        },
        [{ path: ['boundary'], kind: 'token', rate: 0.7 }],
      ),
    },
    {
      short: 'Bill shock',
      chapter: 'tradeoff',
      title: 'On-demand billing never sleeps on its own',
      body: [
        'Two weeks later a developer leaves 4 test VMs running all weekend and ships terabytes across regions. Monday brings a surprise invoice.',
        'Controlling variable spend takes <span class="term">FinOps</span>, cloud financial operations that pair cost visibility with quotas and billing alerts from day one.',
      ],
      callout: { kind: 'warn', text: 'Cloud does not automatically make workloads cheaper. It replaces capital wait time with continuous usage meters you must govern.' },
      changes: ['− Security split hidden', '+ Deployment view, 4 idle dev VMs & bill panel', '~ Active servers 2 → 6 · Idle 40 → 80%'],
      metrics: { servers: 6, idle: { v: 80, tone: 'bad' }, rtt: 45, lost: 0 },
      scene: scene(
        {
          shoppers: shoppers(160),
          storefront: storefront(160),
          rack: hostZone('Google Cloud · billing running', '6 active servers', { tone: 'amber' }),
          checkout: checkout(155, { sub: 'Cloud Run · 2 prod', load: 0.6 }),
          ordersDb: ordersDb(682, 155, { sub: 'Cloud SQL · HA', load: 0.3 }),
          waste: burst(470, 255, { label: 'Forgotten dev VMs', icon: 'alert', tone: 'red', sub: '4 idle · billing 24/7', tags: [tag('meter running', 'red')] }),
          meter: panel(572, 395, 'Unexpected weekend bill', ['! +4 test VMs left running', '! cross-region egress charges', '# meter runs whether traffic visits or not']),
        },
        {
          s1: req('shoppers', 'storefront'),
          s2: req('storefront', 'checkout'),
          s3: req('checkout', 'ordersDb', { label: 'SQL' }),
        },
        [{ path: ['s1', 's2', 's3'], kind: 'http', bounce: true, back: 'ack', rate: 0.8 }],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap',
      body: [
        `<ul class="takeaways">
          <li><b>Elasticity</b> trades fixed hardware wait times for capacity that scales out and down in seconds.</li>
          <li><b>Pay-as-you-go</b> stops billing when compute terminates, so idle resources must be turned off too.</li>
          <li>Google’s <b>private global fiber</b> brings traffic onto Google’s backbone near users via edge Points of Presence.</li>
          <li><b>Managed services</b> remove server patching and failover toil so teams focus on product code.</li>
          <li>Under <b>shared responsibility</b>, Google runs the physical and platform layers while you own IAM, network rules and data.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Organizations, Folders & Projects</b>. How Google Cloud isolates environments, permissions and bills.' },
      changes: ['− Forgotten dev VMs deleted · Unexpected weekend bill closed', '+ US shoppers, Google PoP and Cloud balance restored', '~ Active servers 6 → 2 · Idle capacity 80 → 40%'],
      metrics: { servers: 2, idle: 40, rtt: 45, lost: 0 },
      scene: scene(
        {
          shoppers: shoppers(125),
          usShoppers: usShoppers(290),
          storefront: storefront(125),
          edgePop: edgePop(290),
          rack: hostZone('Google Cloud · clean baseline', '2 active servers', { tone: 'blue' }),
          checkout: checkout(165, { x: 456, sub: 'Cloud Run', load: 0.6, tags: [tag('right-sized', 'green')] }),
          ordersDb: ordersDb(688, 165, { sub: 'Cloud SQL', load: 0.3 }),
          note: panel(572, 395, 'Cloud balance', ['+ elastic compute + private fiber', '+ managed database failover', '# IAM + budgets govern spend']),
        },
        {
          s1: req('shoppers', 'storefront'),
          u1: req('usShoppers', 'edgePop'),
          s2: req('storefront', 'checkout'),
          u2: req('edgePop', 'checkout'),
          s3: req('checkout', 'ordersDb', { label: 'SQL' }),
        },
        [
          { path: ['s1', 's2', 's3'], kind: 'http', bounce: true, back: 'ack', rate: 0.9 },
          { path: ['u1', 'u2', 's3'], kind: 'http', bounce: true, back: 'ack', rate: 1.0 },
        ],
      ),
    },
  ],
};
