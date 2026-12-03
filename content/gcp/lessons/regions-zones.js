import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// The cast: shoppers on the left, load balancer / edge in the middle-left,
// regional zones & services on the right.
const euShoppers = (y = 185, o = {}) => box(76, y, 'EU shoppers', { icon: 'users', tone: 'slate', ...o });
const usShoppers = (y = 320, o = {}) => box(76, y, 'US shoppers', { icon: 'users', tone: 'slate', ...o });
const edgeLb = (y = 200, o = {}) => box(264, y, 'Global ALB', { icon: 'globe', tone: 'blue', sub: 'Anycast IP', ...o });

const chkB = (y = 165, o = {}) => box(476, y, 'Checkout B', { icon: 'service', tone: 'blue', sub: 'zone b', ...o });
const dbB = (y = 165, o = {}) => box(678, y, 'Orders DB', { icon: 'db', tone: 'violet', sub: 'primary · b', ...o });
const chkC = (y = 305, o = {}) => box(476, y, 'Checkout C', { icon: 'service', tone: 'blue', sub: 'zone c', ...o });
const dbC = (y = 305, o = {}) => box(678, y, 'Standby DB', { icon: 'db', tone: 'violet', sub: 'sync · c', ...o });

export default {
  id: 'regions-zones',
  title: 'Regions, Zones & Global Services',
  summary: 'Where GCP workloads live: zonal failure domains, regional HA, multi-regions and global services.',
  minutes: 10,
  level: 'beginner',
  metrics: [
    { key: 'zones', label: 'Healthy zones', better: 'higher' },
    { key: 'status', label: 'Shop status' },
    { key: 'rtt', label: 'Shopper RTT', unit: 'ms', better: 'lower' },
    { key: 'scope', label: 'Active scope' },
  ],
  legend: [
    ['http', 'shopper request'],
    ['ack', 'response'],
    ['repl', 'replication'],
    ['fail', 'outage / blocked'],
  ],
  goals: [
    { text: 'Why single-zone apps go down together when one zone loses power', step: 2 },
    { text: 'How multi-zone deployments survive a zone outage inside a region', step: 3 },
    { text: 'What cross-zone replication costs in latency and network egress', step: 4 },
    { text: 'Why multi-region adds global reach alongside data-residency trade-offs', step: 7 },
    { text: 'How GCP splits resources into zonal, regional, multi-regional and global scopes', step: 8 },
  ],
  checks: {
    ignore: ['changes-match-diff@step 8', 'continuity@step 8', 'changes-match-diff@step 9'],
  },
  quiz: [
    {
      q: 'Nimbus Shop places Checkout and Orders DB in <code>europe-west1-b</code> only. What happens when power fails in that zone?',
      options: [
        'Both go offline until power returns to zone b',
        'GCP moves the running VM to zone c automatically',
        'Only new writes fail while cached reads continue',
      ],
      answer: 0,
      why: 'A zone is an isolated failure domain with independent power, cooling and networking. Single-zone resources do not automatically migrate during an outage.',
    },
    {
      q: 'Checkout spreads across two zones inside <code>europe-west1</code> while Orders DB uses a synchronous standby. What is the ongoing trade-off?',
      options: [
        'Inter-zone latency jumps above 90 ms per query',
        'Cross-zone traffic bills egress and adds a write hop',
        'Each zone needs its own separate VPC network',
      ],
      answer: 1,
      why: 'Zones in the same region sit under 2 ms apart inside one VPC, yet cross-zone network traffic is metered and synchronous writes wait for the standby ack.',
    },
    {
      q: 'Which Google Cloud resource stays strictly <b>global</b> across every region without peering?',
      options: [
        'A Cloud SQL primary database instance',
        'A Persistent Disk attached to a Compute VM',
        'A Cloud Run service handling HTTP requests',
        'A VPC network spanning multiple regions',
      ],
      answer: 3,
      why: 'In GCP, the VPC network itself is global while subnets inside it are regional. Subnets in Belgium and Iowa talk privately inside the same VPC.',
    },
    {
      q: 'EU law requires Nimbus Shop customer records to stay inside the European Union. Why is a <code>US</code> multi-region bucket the wrong fit?',
      options: [
        'US buckets block EU shoppers from reading objects via HTTPS',
        'Multi-region buckets keep a hidden backup inside every continent',
        'Data replicates across US locations outside your EU legal boundary',
      ],
      answer: 2,
      why: 'Multi-region placement spreads copies across a broad geography such as the US or EU. Residency rules require choosing a region or multi-region inside that boundary.',
    },
  ],
  steps: [
    {
      short: 'One zone',
      chapter: 'setup',
      title: 'Start inside a single zone and region',
      body: [
        'Google Cloud organizes data centers into <span class="term">regions</span>, geographic areas such as <code>europe-west1</code> (Belgium). Each region holds three or more <span class="term">zones</span>, isolated failure domains with separate power, cooling and networking.',
        'Nimbus Shop deploys Checkout and Orders DB together in one zone, <code>europe-west1-b</code>. In this example, requests from nearby EU shoppers arrive in roughly 25 ms.',
      ],
      callout: { kind: 'tip', text: 'Think of a zone as one isolated failure domain inside a metropolitan region: independent power, cooling and networking keep faults contained.' },
      metrics: { zones: 1, status: 'online', rtt: 25, scope: 'zone' },
      scene: scene(
        {
          eu: euShoppers(200),
          reg: zone(560, 225, 430, 260, 'Region: europe-west1', { tone: 'blue', sub: 'Belgium' }),
          zb: zone(560, 225, 396, 175, 'Zone: europe-west1-b', { tone: 'slate', sub: 'single zone' }),
          chkB: chkB(225),
          dbB: dbB(225),
        },
        {
          inB: link('eu', 'chkB', { label: '25 ms' }),
          sqlB: link('chkB', 'dbB', { label: 'SQL' }),
        },
        [{ path: ['inB', 'sqlB'], kind: 'http', bounce: true, back: 'ack', rate: 0.9 }],
      ),
    },
    {
      short: 'Zone outage',
      chapter: 'problem',
      title: 'When one zone loses power, everything stops',
      body: [
        'A transformer fault hits <code>europe-west1-b</code>. Power and networking drop inside that single zone.',
        'Because both Checkout and Orders DB live in zone <code>b</code> alone, the whole shop goes dark. Nearby zones remain completely healthy, yet Nimbus Shop has nothing running there.',
      ],
      callout: { kind: 'warn', text: 'Putting both app and database in one zone avoids cross-zone fees, but leaves zero protection when that zone fails.' },
      changes: ['~ Zone europe-west1-b loses power', '~ Healthy zones 1 → 0 · Shop status online → down · Shopper RTT 25 → —'],
      metrics: { zones: { v: 0, tone: 'bad' }, status: { v: 'down', tone: 'bad' }, rtt: null, scope: 'zone' },
      scene: scene(
        {
          eu: euShoppers(200),
          reg: zone(560, 225, 430, 260, 'Region: europe-west1', { tone: 'blue', sub: 'zones c & d healthy' }),
          zb: zone(560, 225, 396, 175, 'Zone: europe-west1-b', { tone: 'red', sub: 'power lost', state: 'down' }),
          chkB: chkB(225, { state: 'down' }),
          dbB: dbB(225, { state: 'down', tags: [tag('unreachable', 'red')] }),
        },
        {
          inB: link('eu', 'chkB', { style: 'fail', label: 'timeout' }),
        },
        [{ path: ['inB'], kind: 'fail', rate: 1.1 }],
      ),
    },
    {
      short: 'Multi-zone',
      chapter: 'solution',
      title: 'Spread across zones inside the region',
      body: [
        'Nimbus Shop deploys Checkout into zones <code>b</code> and <code>c</code> behind a load balancer, and puts a synchronous database standby in zone <code>c</code>.',
        'Zones inside one region sit under 2 ms apart on private fiber. If zone <code>b</code> drops, traffic shifts to zone <code>c</code> and the shop stays online.',
      ],
      callout: { kind: 'insight', text: 'Multi-zone redundancy turns a single-zone fault into a minor failover, not an outage.' },
      changes: [
        '+ Regional LB, Zone c, Checkout C, Standby DB',
        '~ Zone b recovers · Healthy zones 0 → 2 · Shop status down → online',
        '~ Shopper RTT — → 25 · Active scope zone → region',
      ],
      metrics: { zones: { v: 2, tone: 'good' }, status: { v: 'online', tone: 'good' }, rtt: 25, scope: { v: 'region', tone: 'good' } },
      scene: scene(
        {
          eu: euShoppers(235),
          lb: edgeLb(235, { label: 'Regional LB', sub: 'health checks' }),
          reg: zone(576, 238, 424, 360, 'Region: europe-west1', { tone: 'blue', sub: '< 2 ms inter-zone' }),
          zb: zone(576, 154, 390, 126, 'Zone: europe-west1-b', { tone: 'slate' }),
          chkB: chkB(168),
          dbB: dbB(168),
          zc: zone(576, 336, 390, 126, 'Zone: europe-west1-c', { tone: 'slate' }),
          chkC: chkC(350),
          dbC: dbC(350),
        },
        {
          uLb: link('eu', 'lb', { label: '25 ms' }),
          toB: link('lb', 'chkB', { mid: 0.4 }),
          toC: link('lb', 'chkC', { mid: 0.4 }),
          sqlB: link('chkB', 'dbB'),
          sqlCB: link('chkC', 'dbB', { style: 'dashed', mid: 0.72, tone: 'blue' }),
          rep: link('dbB', 'dbC', { fromSide: 'b', toSide: 't', label: 'sync', labelAt: 0.42, tone: 'teal' }),
        },
        [
          { path: ['uLb', 'toB', 'sqlB'], kind: 'http', bounce: true, back: 'ack', rate: 0.9 },
          { path: ['uLb', 'toC', 'sqlCB'], kind: 'http', rate: 0.7 },
          { path: ['rep'], kind: 'repl', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Zone cost',
      chapter: 'tradeoff',
      title: 'Cross-zone hops carry latency and egress fees',
      body: [
        'Zone <code>c</code> protects uptime, yet every cross-zone packet crosses physical fiber between separate facilities.',
        'Synchronous database replication waits on that extra network round trip, and Google Cloud meters cross-zone egress between instances.',
      ],
      changes: ['+ Cross-zone trade-off panel compares hops and billing', '− Inner zone b and c frames simplified to zone labels'],
      metrics: { zones: 2, status: 'online', rtt: 25, scope: 'region' },
      scene: scene(
        {
          eu: euShoppers(180),
          lb: edgeLb(180, { label: 'Regional LB', sub: 'splits zones' }),
          reg: zone(576, 200, 424, 270, 'Region: europe-west1', { tone: 'blue', sub: 'cross-zone links' }),
          chkB: chkB(145, { sub: 'zone b' }),
          dbB: dbB(145, { sub: 'primary · b' }),
          chkC: chkC(265, { sub: 'zone c' }),
          dbC: dbC(265, { sub: 'standby · c', tags: [tag('sync wait', 'amber')] }),
          cost: panel(205, 405, 'Cross-zone trade-off', [
            '+ latency    < 2 ms between zones',
            '! sync write waits for zone c ack',
            '! egress     billed per GiB across zones',
          ], { w: 340 }),
        },
        {
          uLb: link('eu', 'lb'),
          toB: link('lb', 'chkB', { mid: 0.4 }),
          toC: link('lb', 'chkC', { mid: 0.4 }),
          sqlB: link('chkB', 'dbB'),
          sqlCB: link('chkC', 'dbB', { style: 'dashed', mid: 0.35, tone: 'amber' }),
          rep: link('dbB', 'dbC', { fromSide: 'b', toSide: 't', label: 'egress $', tone: 'amber' }),
        },
        [
          { path: ['uLb', 'toB', 'sqlB'], kind: 'http', bounce: true, back: 'ack', rate: 0.8 },
          { path: ['uLb', 'toC', 'sqlCB'], kind: 'http', rate: 0.6 },
          { path: ['rep'], kind: 'repl', rate: 1.0 },
        ],
      ),
    },
    {
      short: 'Region RTT',
      chapter: 'problem',
      title: 'One region leaves distant users far away',
      body: [
        'US shoppers now join Nimbus Shop. Even over Google fiber, crossing the Atlantic to <code>europe-west1</code> pushes US shopper round-trip time to roughly 95 ms here.',
        'Worse, every replica still lives in one country. If a region-wide failure hits Belgium, the entire shop stops together.',
      ],
      changes: ['+ US shoppers connect across the Atlantic', '− Cross-zone trade-off panel closed', '~ Shopper RTT 25 → 95 ms'],
      metrics: { zones: 2, status: 'online', rtt: { v: 95, tone: 'warn' }, scope: 'region' },
      scene: scene(
        {
          eu: euShoppers(155),
          us: usShoppers(305, { tags: [tag('across Atlantic', 'amber')] }),
          lb: edgeLb(220, { label: 'Regional LB', sub: 'europe-west1' }),
          reg: zone(576, 220, 424, 260, 'Region: europe-west1', { tone: 'blue', sub: 'single region' }),
          chkB: chkB(165),
          dbB: dbB(165),
          chkC: chkC(285),
          dbC: dbC(285),
        },
        {
          eIn: link('eu', 'lb', { label: '25 ms' }),
          uIn: link('us', 'lb', { label: '95 ms', tone: 'amber' }),
          toB: link('lb', 'chkB', { mid: 0.4 }),
          toC: link('lb', 'chkC', { mid: 0.4 }),
          sqlB: link('chkB', 'dbB'),
          sqlCB: link('chkC', 'dbB', { style: 'dashed', mid: 0.35, tone: 'blue' }),
          rep: link('dbB', 'dbC', { fromSide: 'b', toSide: 't', tone: 'teal' }),
        },
        [
          { path: ['eIn', 'toB', 'sqlB'], kind: 'http', bounce: true, back: 'ack', rate: 0.8 },
          { path: ['uIn', 'toC', 'sqlCB'], kind: 'http', speed: 110, rate: 0.8 },
          { path: ['rep'], kind: 'repl', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Multi-region',
      chapter: 'solution',
      title: 'Add a second region close to US shoppers',
      body: [
        'Nimbus Shop deploys a second active region in <code>us-central1</code> (Iowa), running across two zones there as well.',
        'A global external Application Load Balancer (Global ALB) steers EU users to Belgium and US users to Iowa, keeping RTT at 25 ms.',
      ],
      callout: { kind: 'insight', text: 'Multi-region adds both low global latency and survival when an entire region degrades.' },
      changes: [
        '+ us-central1 (US Checkout, US Data)',
        '− Checkout B/C & Orders/Standby DB merged into EU boxes',
        '~ Global ALB · Healthy zones 2 → 4 · Shopper RTT 95 → 25',
        '~ Active scope region → multi-region',
      ],
      metrics: { zones: { v: 4, tone: 'good' }, status: 'online', rtt: { v: 25, tone: 'good' }, scope: { v: 'multi-region', tone: 'good' } },
      scene: scene(
        {
          eu: euShoppers(125),
          us: usShoppers(370),
          lb: edgeLb(248, { sub: 'Anycast IP' }),
          reg: zone(576, 125, 412, 148, 'Region: europe-west1', { tone: 'blue', sub: 'zones b + c' }),
          euChk: box(476, 138, 'EU Checkout', { icon: 'service', tone: 'blue' }),
          euDb: box(678, 138, 'EU Data', { icon: 'db', tone: 'violet' }),
          usReg: zone(576, 370, 412, 148, 'Region: us-central1', { tone: 'teal', sub: 'zones a + b' }),
          usChk: box(476, 382, 'US Checkout', { icon: 'service', tone: 'teal' }),
          usDb: box(678, 382, 'US Data', { icon: 'db', tone: 'violet' }),
        },
        {
          eIn: link('eu', 'lb', { label: '25 ms' }),
          uIn: link('us', 'lb', { label: '25 ms' }),
          toEu: link('lb', 'euChk', { mid: 0.4, tone: 'blue' }),
          toUs: link('lb', 'usChk', { mid: 0.4, tone: 'teal' }),
          eSql: link('euChk', 'euDb'),
          uSql: link('usChk', 'usDb'),
          sync: link('euDb', 'usDb', { fromSide: 'b', toSide: 't', heads: 'both', style: 'dashed', tone: 'violet', label: 'async repl' }),
        },
        [
          { path: ['eIn', 'toEu', 'eSql'], kind: 'http', bounce: true, back: 'ack', rate: 0.9 },
          { path: ['uIn', 'toUs', 'uSql'], kind: 'http', bounce: true, back: 'ack', rate: 0.9 },
          { path: ['sync'], kind: 'repl', rate: 0.5 },
        ],
      ),
    },
    {
      short: 'Data laws',
      chapter: 'tradeoff',
      title: 'Cross-region sync hits physics and data law',
      body: [
        'Cross-ocean replication has a physics limit. A round trip between Iowa and Belgium takes roughly 90 ms in fiber, so synchronous writes across continents stall.',
        'Regulation matters too: EU <span class="term">data residency</span> rules often forbid copying personal customer rows outside Europe, even as a backup.',
      ],
      callout: { kind: 'warn', text: 'Store regulated data in a matching region or EU-only multi-region, not worldwide.' },
      changes: ['~ Cross-ocean link blocked by residency policy', '~ US Data becomes US Catalog (no EU PII)', '~ Active scope multi-region → EU + US split'],
      metrics: { zones: 4, status: 'online', rtt: 25, scope: { v: 'EU + US split', tone: 'warn' } },
      scene: scene(
        {
          eu: euShoppers(125),
          us: usShoppers(370),
          lb: edgeLb(248, { sub: 'Anycast IP' }),
          reg: zone(576, 125, 412, 148, 'Region: europe-west1', { tone: 'blue', sub: 'EU PII stays here' }),
          euChk: box(476, 138, 'EU Checkout', { icon: 'service', tone: 'blue' }),
          euDb: box(678, 138, 'EU Data', { icon: 'db', tone: 'violet', sub: 'EU residency' }),
          usReg: zone(576, 370, 412, 148, 'Region: us-central1', { tone: 'teal', sub: 'US storefront only' }),
          usChk: box(476, 382, 'US Checkout', { icon: 'service', tone: 'teal' }),
          usDb: box(678, 382, 'US Catalog', { icon: 'db', tone: 'violet' }),
        },
        {
          eIn: link('eu', 'lb'),
          uIn: link('us', 'lb'),
          toEu: link('lb', 'euChk', { mid: 0.4, tone: 'blue' }),
          toUs: link('lb', 'usChk', { mid: 0.4, tone: 'teal' }),
          eSql: link('euChk', 'euDb'),
          uSql: link('usChk', 'usDb'),
          blocked: link('euDb', 'usDb', { fromSide: 'b', toSide: 't', style: 'fail', label: '90 ms · EU law', labelAt: 0.36 }),
        },
        [
          { path: ['eIn', 'toEu', 'eSql'], kind: 'http', bounce: true, back: 'ack', rate: 0.8 },
          { path: ['uIn', 'toUs', 'uSql'], kind: 'http', bounce: true, back: 'ack', rate: 0.8 },
          { path: ['blocked'], kind: 'fail', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'Four scopes',
      chapter: 'insight',
      title: 'Every GCP resource has one of four scopes',
      body: [
        'Google Cloud assigns each resource one of four scopes: zonal (one failure domain), regional (three or more zones), multi-region or global.',
        'A <span class="term">multi-regional</span> resource such as an <code>EU</code> Cloud Storage bucket stores copies across regions inside one geography.',
        'A <span class="term">global service</span> such as IAM or a VPC network operates worldwide, so you never wire regions together manually.',
      ],
      changes: [
        '+ Zonal, Regional, Multi-Region and Global scope columns shown',
        '− Nimbus Shop EU/US deployment hidden for scope overview',
        '~ Active scope EU + US split → 4 scopes',
      ],
      metrics: { zones: 4, status: 'online', rtt: 25, scope: '4 scopes' },
      scene: scene(
        {
          sZone: zone(104, 235, 180, 290, 'Zonal', { tone: 'slate', sub: '1 zone' }),
          zVm: box(104, 180, 'Compute VM', { icon: 'broker', tone: 'slate' }),
          zDisk: box(104, 285, 'Zonal Disk', { icon: 'disk', tone: 'slate' }),
          sReg: zone(300, 235, 184, 290, 'Regional', { tone: 'blue', sub: '3+ zones' }),
          rSub: box(300, 180, 'VPC Subnet', { icon: 'layers', tone: 'blue' }),
          rRun: box(300, 285, 'Cloud Run', { icon: 'service', tone: 'blue' }),
          sMulti: zone(498, 235, 184, 290, 'Multi-Region', { tone: 'teal', sub: 'EU / US' }),
          mGcs: box(498, 180, 'GCS Bucket', { icon: 'box', tone: 'teal' }),
          mBq: box(498, 285, 'BigQuery', { icon: 'chart', tone: 'teal' }),
          sGlob: zone(696, 235, 180, 290, 'Global', { tone: 'violet', sub: 'worldwide' }),
          gVpc: box(696, 180, 'Global VPC', { icon: 'globe', tone: 'violet' }),
          gIam: box(696, 285, 'IAM & DNS', { icon: 'shield', tone: 'violet' }),
        },
        {},
        [],
      ),
    },
    {
      short: 'Global edge',
      chapter: 'technique',
      title: 'A global VPC and Anycast IP tie regions together',
      body: [
        'Global scope shows up directly in GCP networking. One global external Application Load Balancer exposes a single <span class="term">Anycast IP</span>, one address advertised worldwide. It steers every shopper to the closest healthy region.',
        'Inside, one global VPC network spans regional subnets in Belgium and Iowa with private routing and no manual peering.',
      ],
      changes: [
        '+ Global ALB and Global VPC network wrap restored EU and US subnets',
        '− Four-scope overview columns hidden',
        '~ Active scope 4 scopes → global',
      ],
      metrics: { zones: 4, status: 'online', rtt: 25, scope: { v: 'global', tone: 'good' } },
      scene: scene(
        {
          eu: euShoppers(166),
          us: usShoppers(342),
          lb: edgeLb(254, { sub: '1 global IP' }),
          vpc: zone(576, 250, 424, 376, 'Global VPC network: nimbus-vpc', { tone: 'violet', sub: 'private worldwide' }),
          euReg: zone(576, 166, 390, 128, 'Subnet: europe-west1', { tone: 'blue', sub: '10.10.0.0/28' }),
          euChk: box(476, 178, 'EU Checkout', { icon: 'service', tone: 'blue' }),
          euDb: box(678, 178, 'EU Data', { icon: 'db', tone: 'violet' }),
          usReg: zone(576, 342, 390, 128, 'Subnet: us-central1', { tone: 'teal', sub: '10.20.0.0/24' }),
          usChk: box(476, 354, 'US Checkout', { icon: 'service', tone: 'teal' }),
          usDb: box(678, 354, 'US Catalog', { icon: 'db', tone: 'violet' }),
        },
        {
          eIn: link('eu', 'lb', { label: 'same IP' }),
          uIn: link('us', 'lb', { label: 'same IP' }),
          toEu: link('lb', 'euChk', { mid: 0.4, tone: 'blue' }),
          toUs: link('lb', 'usChk', { mid: 0.4, tone: 'teal' }),
          eSql: link('euChk', 'euDb'),
          uSql: link('usChk', 'usDb'),
        },
        [
          { path: ['eIn', 'toEu', 'eSql'], kind: 'http', bounce: true, back: 'ack', rate: 0.9 },
          { path: ['uIn', 'toUs', 'uSql'], kind: 'http', bounce: true, back: 'ack', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap',
      body: [
        `<ul class="takeaways">
          <li>A <b>zone</b> is an isolated failure domain; a <b>region</b> groups three or more zones under 2 ms apart.</li>
          <li>Multi-zone setups survive single-zone outages at the cost of cross-zone egress and sync write hops.</li>
          <li>Adding a second region cuts user latency worldwide while introducing cross-ocean latency and <b>data residency</b> limits.</li>
          <li>Every GCP resource is <b>zonal</b>, <b>regional</b>, <b>multi-regional</b> or a <b>global service</b>.</li>
          <li>A global VPC connects regional workloads privately, and a single-IP Global ALB routes shoppers to the nearest region.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>APIs, Quotas & Billing</b>. How every tool calls Google APIs, and why budgets do not cap spend.' },
      metrics: { zones: 4, status: 'online', rtt: 25, scope: { v: 'global', tone: 'good' } },
      scene: scene(
        {
          eu: euShoppers(166),
          us: usShoppers(342),
          lb: edgeLb(254, { sub: '1 global IP' }),
          vpc: zone(576, 250, 424, 376, 'Global VPC network: nimbus-vpc', { tone: 'violet', sub: 'private worldwide' }),
          euReg: zone(576, 166, 390, 128, 'Subnet: europe-west1', { tone: 'blue', sub: '10.10.0.0/28' }),
          euChk: box(476, 178, 'EU Checkout', { icon: 'service', tone: 'blue' }),
          euDb: box(678, 178, 'EU Data', { icon: 'db', tone: 'violet' }),
          usReg: zone(576, 342, 390, 128, 'Subnet: us-central1', { tone: 'teal', sub: '10.20.0.0/24' }),
          usChk: box(476, 354, 'US Checkout', { icon: 'service', tone: 'teal' }),
          usDb: box(678, 354, 'US Catalog', { icon: 'db', tone: 'violet' }),
        },
        {
          eIn: link('eu', 'lb', { label: 'same IP' }),
          uIn: link('us', 'lb', { label: 'same IP' }),
          toEu: link('lb', 'euChk', { mid: 0.4, tone: 'blue' }),
          toUs: link('lb', 'usChk', { mid: 0.4, tone: 'teal' }),
          eSql: link('euChk', 'euDb'),
          uSql: link('usChk', 'usDb'),
        },
        [
          { path: ['eIn', 'toEu', 'eSql'], kind: 'http', bounce: true, back: 'ack', rate: 0.8 },
          { path: ['uIn', 'toUs', 'uSql'], kind: 'http', bounce: true, back: 'ack', rate: 0.8 },
        ],
      ),
    },
  ],
};
