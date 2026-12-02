import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// The cast: regional/global checkout apps on the left, Cloud Spanner splits/replicas on the right.
const chk = (y = 180, o = {}) => box(96, y, 'Global Checkout', { icon: 'service', tone: 'blue', ...o });

export default {
  id: 'cloud-spanner',
  title: 'Cloud Spanner: Global ACID',
  summary: 'Scale relational ACID tables globally using Paxos splits, TrueTime, interleaved schemas, and spread PKs.',
  minutes: 11,
  level: 'intermediate',
  metrics: [
    { key: 'regions', label: 'Write scope' },
    { key: 'consistency', label: 'Consistency' },
    { key: 'writeMs', label: 'Write p99', unit: 'ms', better: 'lower' },
    { key: 'splits', label: 'Split load' },
  ],
  legend: [
    ['http', 'SQL txn / write'],
    ['fetch', 'SQL read / join'],
    ['repl', 'Paxos quorum'],
    ['commit', 'TrueTime commit'],
    ['ack', 'ACID committed'],
    ['denied', 'hot-spot / WAN lag'],
    ['fail', 'region ceiling'],
  ],
  goals: [
    { text: 'Why single-primary regional databases hit write scaling and cross-ocean limits', step: 1 },
    { text: 'How Cloud Spanner shards tables into Paxos-replicated range splits', step: 2 },
    { text: 'How TrueTime bounded clock uncertainty gives external consistency globally', step: 4 },
    { text: 'How multi-region configs trade write latency for whole-region survival', step: 6 },
    { text: 'Why interleaved tables and spread PKs beat hot-spots, and when Cloud SQL suffices', step: 8 },
  ],
  quiz: [
    {
      q: 'Why does Cloud Spanner use GPS receivers and atomic clocks via TrueTime instead of relying solely on standard NTP clocks?',
      options: [
        'NTP drifts unpredictably, whereas TrueTime bounds clock skew tightly',
        'TrueTime automatically translates MySQL dialects into PostgreSQL SQL',
        'Atomic clocks eliminate all network round trips across regional Paxos',
      ],
      answer: 0,
      why: 'TrueTime exposes a tight bounded time interval using GPS and atomic clocks so leaders wait out uncertainty and guarantee global external consistency.',
    },
    {
      q: 'Nimbus Shop switches a write-heavy Spanner instance from <code>europe-west1</code> to <code>nam-eur-asia1</code>. What changes for every write transaction?',
      options: [
        'Writes execute strictly in Tokyo memory without notifying European voters',
        'Write p99 rises because Paxos quorums must cross distant regions',
        'Spanner drops ACID guarantees and reverts to eventual consistency',
      ],
      answer: 1,
      why: 'Multi-region configurations distribute voting replicas across regions so surviving a whole region outage requires cross-region Paxos consensus round trips.',
    },
    {
      q: 'An engineer defines Spanner table <code>Orders</code> with a sequential timestamp primary key. Why does scaling nodes fail to speed up inserts?',
      options: [
        'Spanner forbids inserting more than 1,000 rows per table per minute',
        'Sequential keys route every new insert into the single trailing split',
        'Paxos disables replication whenever primary keys use integer columns',
      ],
      answer: 1,
      why: 'Lexicographically increasing primary keys pin all new inserts onto one split at the tail of the key range. Use UUIDv4 or bit-reversed integers instead.',
    },
    {
      q: 'A single-region e-commerce store holds 1.5 TB of relational data and relies on PostgreSQL extensions. Should it migrate to Cloud Spanner?',
      options: [
        'Yes: Spanner is always cheaper and faster than Cloud SQL for 1 TB',
        'Only if you first turn off transactions across child order-item tables',
        'No: Cloud SQL or AlloyDB costs far less for < 10 TB inside one region',
      ],
      answer: 2,
      why: 'Cloud Spanner shines past ~10 TB or for multi-region horizontal ACID scale. Under 10 TB in one region, Cloud SQL or AlloyDB is simpler and much cheaper.',
    },
  ],
  steps: [
    {
      short: 'SQL ceiling',
      chapter: 'problem',
      title: 'A single regional primary hits write walls and WAN latency',
      body: [
        'Nimbus Shop now processes orders across Europe, North America, and Asia. One regional SQL primary in Belgium hits CPU and WAL limits under global checkout volume.',
        'Cross-ocean writes from US and Asian storefronts pay roughly 140 ms WAN round trips (illustrative) and stop outright if that single region degrades.',
      ],
      callout: { kind: 'warn', text: 'Sharding single-primary databases manually across regions turns multi-row joins and global consistency into fragile app code.' },
      metrics: { regions: '1 region', consistency: 'single primary', writeMs: { v: 140, tone: 'bad' }, splits: { v: '1 primary wall!', tone: 'bad' } },
      scene: scene(
        {
          eu: box(96, 114, 'EU Checkout', { icon: 'service', tone: 'blue', sub: 'high write load' }),
          us: box(96, 246, 'US / Asia Checkout', { icon: 'service', tone: 'orange', sub: 'cross-ocean RTT' }),
          reg: zone(555, 180, 390, 232, 'Cloud SQL (europe-west1)', { tone: 'red', sub: '1 primary ceiling' }),
          sqlPri: box(555, 184, 'Single Primary SQL', { icon: 'db', tone: 'red', state: 'hot', load: 0.96, sub: 'write lock & WAN wall', tags: [tag('140 ms WAN!', 'red')] }),
          wallPanel: panel(400, 405, 'Regional single-primary limits', [
            '! one writer VM caps horizontal write throughput',
            '! distant regions suffer 140 ms RTT & zero region DR',
          ], { w: 545 }),
        },
        {
          wEu: link('eu', 'sqlPri', { fromSide: 'r', toSide: 'l', toShift: -12, tone: 'red', label: 'write lock', mid: 0.45 }),
          wUs: link('us', 'sqlPri', { fromSide: 'r', toSide: 'l', toShift: 12, style: 'fail', label: '140 ms / fail', mid: 0.45 }),
        },
        [
          { path: ['wEu'], kind: 'denied', rate: 0.9 },
          { path: ['wUs'], kind: 'fail', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Key splits',
      chapter: 'solution',
      title: 'Cloud Spanner partitions tables horizontally into range splits',
      body: [
        'Move the global ledger to <span class="term">Cloud Spanner</span> (<code>spanner.googleapis.com</code>, accessed via <code>roles/spanner.databaseUser</code>), Google Cloud’s horizontally scalable ACID relational database.',
        'Spanner partitions tables by primary-key range into contiguous <span class="term">splits</span>, moving and subdividing key ranges across servers automatically with full SQL support.',
      ],
      callout: { kind: 'insight', text: 'Spanner scales writes and storage across machines automatically while preserving relational schemas, secondary indexes, and foreign keys.' },
      changes: [
        '+ Global Checkout, Cloud Spanner Instance zone, Split A, Split B, Split C & Horizontal SQL range splits panel',
        '− EU Checkout, US / Asia Checkout, Cloud SQL zone, Single Primary SQL & Regional limits panel removed',
        '~ Write scope 1 region → regional · Consistency single primary → ACID splits · Write p99 140 → 12 · Split load 1 primary wall! → 3 splits',
      ],
      metrics: { regions: 'regional', consistency: 'ACID splits', writeMs: { v: 12, tone: 'good' }, splits: { v: '3 splits', tone: 'good' } },
      scene: scene(
        {
          chk: chk(180, { sub: 'spanner.googleapis.com' }),
          spZone: zone(555, 180, 410, 268, 'Cloud Spanner Instance', { tone: 'violet', sub: 'roles/spanner.databaseUser' }),
          s1: box(555, 102, 'Split A [0000..5555]', { icon: 'layers', tone: 'teal', sub: 'Paxos group 1' }),
          s2: box(555, 178, 'Split B [5556..AAAA]', { icon: 'layers', tone: 'teal', sub: 'Paxos group 2' }),
          s3: box(555, 254, 'Split C [AAAB..FFFF]', { icon: 'layers', tone: 'teal', sub: 'Paxos group 3' }),
          splitPanel: panel(400, 414, 'Horizontal SQL range splits (no app sharding)', [
            '+ tables shard automatically by primary-key range',
            '+ hot splits migrate & split dynamically across nodes',
            '# SQL joins & ACID transactions work across splits',
          ], { w: 560 }),
        },
        {
          l1: link('chk', 's1', { fromSide: 'r', toSide: 'l', fromShift: -14, tone: 'blue', label: '0000..', mid: 0.55, labelAt: 0.72 }),
          l2: link('chk', 's2', { fromSide: 'r', toSide: 'l', fromShift: 0, tone: 'blue', label: '5556..', mid: 0.55, labelAt: 0.72 }),
          l3: link('chk', 's3', { fromSide: 'r', toSide: 'l', fromShift: 14, tone: 'blue', label: 'AAAB..', mid: 0.55, labelAt: 0.72 }),
        },
        [{ paths: [['l1'], ['l2'], ['l3']], kind: 'http', bounce: true, back: 'ack', rate: 1.2 }],
      ),
    },
    {
      short: 'Paxos group',
      chapter: 'technique',
      title: 'Each split runs a multi-zone Paxos consensus group',
      body: [
        'Every range split forms its own <span class="term">Paxos</span> consensus group across three or more zones, electing one leader replica to coordinate writes.',
        'The leader replicates mutations to follower zones in parallel. Once a majority quorum persists the log entry, the transaction commits cleanly even if one zone goes down.',
      ],
      callout: { kind: 'tip', text: 'If a zone fails, remaining replicas still form a majority quorum and elect a new split leader automatically.' },
      changes: [
        '+ Split B Paxos Group zone, Zone b · Leader, Zone a · Replica, Zone c · Replica & Paxos consensus panel',
        '− Cloud Spanner Instance zone, Split A, Split B, Split C & Horizontal SQL range splits panel removed',
        '~ Write scope regional → 3 zones (1 reg) · Consistency ACID splits → Paxos quorum',
      ],
      metrics: { regions: '3 zones (1 reg)', consistency: 'Paxos quorum', writeMs: 12, splits: '3 splits' },
      scene: scene(
        {
          chk: chk(180, { sub: 'commits to leader' }),
          paxZone: zone(540, 180, 456, 260, 'Split B Paxos Group (3 Zones)', { tone: 'violet', sub: 'majority quorum 2/3' }),
          leader: box(420, 184, 'Zone b · Leader', { icon: 'db', tone: 'violet', sub: 'proposes txn', tags: [tag('Paxos leader', 'green')] }),
          folA: box(666, 114, 'Zone a · Replica', { icon: 'db', tone: 'teal', sub: 'votes + logs' }),
          folC: box(666, 250, 'Zone c · Replica', { icon: 'db', tone: 'teal', sub: 'votes + logs' }),
          paxPanel: panel(400, 412, 'Paxos consensus per split', [
            '+ Leader sends write mutations to zone replicas',
            '+ 2-of-3 quorum commits synchronously (RPO = 0)',
            '# zone failure triggers automatic leader re-election',
          ], { w: 555 }),
        },
        {
          tx: link('chk', 'leader', { tone: 'blue', label: 'SQL txn' }),
          p1: link('leader', 'folA', { fromSide: 'r', toSide: 'l', fromShift: -10, tone: 'teal', label: 'Paxos vote', mid: 0.45 }),
          p2: link('leader', 'folC', { fromSide: 'r', toSide: 'l', fromShift: 10, tone: 'teal', label: 'Paxos vote', mid: 0.45 }),
        },
        [
          { path: ['tx'], kind: 'http', bounce: true, back: 'ack', rate: 0.8 },
          { path: ['p1'], kind: 'repl', bounce: true, back: 'commit', rate: 0.8 },
          { path: ['p2'], kind: 'repl', bounce: true, back: 'commit', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'TrueTime',
      chapter: 'technique',
      title: 'TrueTime orders global commits without central lock servers',
      body: [
        'Distributed databases struggle to order writes across continents because commodity clocks drift. Spanner solves this with <span class="term">TrueTime</span>, a clock API backed by GPS receivers and atomic clocks in Google datacenters.',
        'TrueTime exposes a tiny bounded clock-uncertainty window. Leaders wait out that short interval before releasing commits, guaranteeing <span class="term">external consistency</span> where later reads everywhere see earlier commits.',
      ],
      callout: { kind: 'insight', text: 'Waiting out a few milliseconds of bounded clock uncertainty replaces fragile central timestamp lock servers.' },
      changes: [
        '+ TrueTime Clocks, Global Commit Ordering zone, Split A Leader, Split B Leader, External Order & TrueTime panel',
        '− Global Checkout, Split B Paxos Group zone, Zone b · Leader, Zone a · Replica, Zone c · Replica & Paxos consensus panel removed',
        '~ Consistency Paxos quorum → external ACID · Write p99 12 → 14',
      ],
      metrics: { regions: '3 zones (1 reg)', consistency: { v: 'external ACID', tone: 'good' }, writeMs: 14, splits: '3 splits' },
      scene: scene(
        {
          clk: box(96, 180, 'TrueTime Clocks', { icon: 'clock', tone: 'amber', sub: 'GPS + atomic', tags: [tag('bounded skew', 'green')] }),
          spZone: zone(540, 180, 456, 250, 'Global Commit Ordering', { tone: 'violet', sub: 'no global lock server' }),
          lA: box(420, 118, 'Split A Leader', { icon: 'db', tone: 'violet', sub: 'commit-wait 2ε' }),
          lB: box(420, 246, 'Split B Leader', { icon: 'db', tone: 'violet', sub: 'commit-wait 2ε' }),
          order: box(666, 182, 'External Order', { icon: 'shield', tone: 'green', sub: 't1 < t2 globally', tags: [tag('external ACID', 'green')] }),
          ttPanel: panel(400, 414, 'TrueTime bounded uncertainty & commit-wait', [
            '+ TrueTime gives [earliest, latest] within a few ms',
            '+ leader waits out 2ε uncertainty before unlocking commit',
            '+ if txn2 starts after txn1 finishes, t2 > t1 everywhere',
          ], { w: 565 }),
        },
        {
          t1: link('clk', 'lA', { fromSide: 'r', toSide: 'l', fromShift: -10, tone: 'amber', label: 'TT.now()', mid: 0.45 }),
          t2: link('clk', 'lB', { fromSide: 'r', toSide: 'l', fromShift: 10, tone: 'amber', label: 'TT.now()', mid: 0.45 }),
          c1: link('lA', 'order', { fromSide: 'r', toSide: 'l', toShift: -12, tone: 'violet', label: 'commit t1', mid: 0.45 }),
          c2: link('lB', 'order', { fromSide: 'r', toSide: 'l', toShift: 12, tone: 'violet', label: 'commit t2', mid: 0.45 }),
        },
        [
          { path: ['t1', 'c1'], kind: 'commit', rate: 0.7 },
          { path: ['t2', 'c2'], kind: 'commit', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Read any',
      chapter: 'insight',
      title: 'TrueTime enables lock-free snapshot reads from nearest replicas',
      body: [
        'Because every Spanner commit carries a globally consistent TrueTime timestamp, read-only queries pick a safe timestamp and execute lock-free at any nearby replica.',
        'Storefront instances in Tokyo read consistent catalog snapshots straight from an Asian read-only replica without blocking European writes or acquiring cross-ocean locks.',
      ],
      callout: { kind: 'tip', text: 'Adding a slight bounded staleness (such as 15 seconds) lets distant readers query local replicas with zero leader round trips.' },
      changes: [
        '+ EU Checkout, Tokyo Storefront, Cloud Spanner Replicas zone, EU Paxos Leader, Asia Read Replica & Lock-free reads panel',
        '− TrueTime Clocks, Global Commit Ordering zone, Split A Leader, Split B Leader, External Order & TrueTime panel removed',
        '~ Write scope 3 zones (1 reg) → multi-region · Consistency external ACID → lock-free reads · Split load 3 splits → read local',
      ],
      metrics: { regions: 'multi-region', consistency: 'lock-free reads', writeMs: 14, splits: 'read local' },
      scene: scene(
        {
          euChk: box(96, 114, 'EU Checkout', { icon: 'service', tone: 'blue', sub: 'ACID writes' }),
          jpStore: box(96, 246, 'Tokyo Storefront', { icon: 'cart', tone: 'orange', sub: 'local catalog read' }),
          spZone: zone(555, 180, 396, 250, 'Cloud Spanner Replicas', { tone: 'violet', sub: 'TrueTime snapshot reads' }),
          euLead: box(555, 114, 'EU Paxos Leader', { icon: 'db', tone: 'violet', sub: 'writes + strong read' }),
          asiaRep: box(555, 246, 'Asia Read Replica', { icon: 'db', tone: 'teal', sub: 'lock-free snapshot', tags: [tag('0 cross-ocean locks', 'green')] }),
          readPanel: panel(400, 412, 'Lock-free snapshot reads at nearby replicas', [
            '+ TrueTime timestamps make replica snapshots consistent',
            '+ Tokyo Storefront reads Asia replica without locks',
            '# bounded staleness skips leader checks completely',
          ], { w: 560 }),
        },
        {
          wr: link('euChk', 'euLead', { tone: 'blue', label: 'ACID write' }),
          rep: link('euLead', 'asiaRep', { fromSide: 'b', toSide: 't', tone: 'teal', label: 'Paxos sync' }),
          rd: link('jpStore', 'asiaRep', { tone: 'green', label: 'local read' }),
        },
        [
          { path: ['wr'], kind: 'http', bounce: true, back: 'commit', rate: 0.8 },
          { path: ['rep'], kind: 'repl', rate: 0.6 },
          { path: ['rd'], kind: 'fetch', bounce: true, back: 'ack', rate: 1.0 },
        ],
      ),
    },
    {
      short: 'Quorum cost',
      chapter: 'tradeoff',
      title: 'Multi-region configs trade higher write latency for continent survival',
      body: [
        'Predict first: if Nimbus Shop switches from a regional config to multi-region <code>nam-eur-asia1</code>, what happens to write latency? Every write must reach a cross-region Paxos quorum.',
        'Surviving a whole-region outage raises illustrative write p99 from 14 ms to 85 ms across ocean links. Keep write-heavy tables regional unless region-loss survival is mandatory.',
      ],
      callout: { kind: 'warn', text: 'Multi-region configurations also incur cross-region network egress and residency constraints under <code>constraints/gcp.resourceLocations</code>.' },
      changes: [
        '+ Global Checkout, Multi-Region: nam-eur-asia1 zone, US Leader, EU Voter, Witness / Asia & Multi-region latency panel',
        '− EU Checkout, Tokyo Storefront, Cloud Spanner Replicas zone, EU Paxos Leader, Asia Read Replica & Lock-free reads panel removed',
        '~ Write scope multi-region → nam-eur-asia1 · Consistency lock-free reads → external ACID · Write p99 14 → 85 · Split load read local → multi-region',
      ],
      metrics: { regions: { v: 'nam-eur-asia1', tone: 'warn' }, consistency: 'external ACID', writeMs: { v: 85, tone: 'warn' }, splits: 'multi-region' },
      scene: scene(
        {
          chk: chk(180, { sub: 'multi-region write' }),
          mrZone: zone(540, 180, 456, 256, 'Multi-Region: nam-eur-asia1', { tone: 'amber', sub: 'cross-region Paxos' }),
          rUs: box(420, 114, 'US Leader (nam)', { icon: 'db', tone: 'violet', sub: 'RW leader' }),
          rEu: box(666, 114, 'EU Voter (eur)', { icon: 'db', tone: 'amber', sub: 'WAN quorum vote' }),
          rAs: box(543, 248, 'Witness / Asia', { icon: 'db', tone: 'slate', sub: 'quorum tie-break', tags: [tag('~85 ms write p99', 'amber')] }),
          mrPanel: panel(400, 414, 'Regional vs Multi-region write latency trade-off', [
            '+ Regional (europe-west1)     : ~14 ms p99 (1 metro)',
            '! Multi-region (nam-eur-asia1): ~85 ms WAN Paxos quorum',
            '# choose multi-region only when whole-region DR is needed',
          ], { w: 565 }),
        },
        {
          wr: link('chk', 'rUs', { fromSide: 'r', toSide: 'l', tone: 'amber', label: 'write txn', mid: 0.45 }),
          q1: link('rUs', 'rEu', { tone: 'red', label: 'WAN vote' }),
          q2: link('rUs', 'rAs', { fromSide: 'b', toSide: 'l', tone: 'red', label: 'WAN vote', mid: 0.5 }),
        },
        [
          { path: ['wr'], kind: 'http', rate: 0.7 },
          { path: ['q1'], kind: 'denied', rate: 0.8 },
          { path: ['q2'], kind: 'denied', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'PK hotspot',
      chapter: 'problem',
      title: 'Sequential primary keys pin all inserts onto one hot split',
      body: [
        'Returning to a regional Spanner instance, an engineer defines <code>Orders</code> with a sequential integer or timestamp primary key (<code>OrderId = 2001, 2002...</code>).',
        'Every new order hits the tail range on Split C, saturating one server at 180 ms write p99 while Splits A and B sit idle.',
      ],
      callout: { kind: 'warn', text: 'Monotonically increasing primary keys destroy horizontal Spanner scaling exactly like monotonic row keys hurt Bigtable.' },
      changes: [
        '+ Cloud Spanner (Regional) zone, Splits A, B, C & Sequential PK panel',
        '− Multi-Region: nam-eur-asia1 zone, US Leader, EU Voter, Witness / Asia & Multi-region latency panel removed',
        '~ Write scope nam-eur-asia1 → regional · Write p99 85 → 180 · Split load multi-region → 1 split hot!',
      ],
      metrics: { regions: 'regional', consistency: 'external ACID', writeMs: { v: 180, tone: 'bad' }, splits: { v: '1 split hot!', tone: 'bad' } },
      scene: scene(
        {
          chk: chk(180, { sub: 'INSERT Orders (id++)' }),
          spZone: zone(555, 180, 410, 272, 'Cloud Spanner (Regional)', { tone: 'red', sub: 'sequential PK hotspot!' }),
          s1: box(555, 102, 'Split A [1..1000]', { icon: 'layers', tone: 'slate', state: 'dim', sub: '0 writes/s idle', load: 0.02 }),
          s2: box(555, 174, 'Split B [1001..2000]', { icon: 'layers', tone: 'slate', state: 'dim', sub: '0 writes/s idle', load: 0.02 }),
          s3: box(555, 250, 'Split C [2001..+inf]', { icon: 'layers', tone: 'red', state: 'hot', sub: '100% inserts · 180 ms', load: 0.96, tags: [tag('PK hot-spot!', 'red')] }),
          pkPanel: panel(400, 416, 'Why sequential primary keys stall Spanner', [
            '! AUTO_INCREMENT / timestamps always hit the max key edge',
            '! every insert piles onto Split C while A & B sit idle',
            '# fix: UUIDv4 or bit-reversed sequence PKs spread writes',
          ], { w: 560 }),
        },
        {
          l1: link('chk', 's1', { fromSide: 'r', toSide: 'l', fromShift: -14, style: 'off', label: '0 ops', mid: 0.55, labelAt: 0.72 }),
          l2: link('chk', 's2', { fromSide: 'r', toSide: 'l', fromShift: 0, style: 'off', label: '0 ops', mid: 0.55, labelAt: 0.72 }),
          l3: link('chk', 's3', { fromSide: 'r', toSide: 'l', fromShift: 14, tone: 'red', label: 'id=2001++', mid: 0.55, labelAt: 0.72 }),
        },
        [{ path: ['l3'], kind: 'denied', rate: 1.4 }],
      ),
    },
    {
      short: 'Interleave',
      chapter: 'solution',
      title: 'Spread primary keys with UUIDv4 and interleave child tables',
      body: [
        'Switch <code>Orders</code> to UUIDv4 or bit-reversed sequence primary keys so Checkout inserts distribute uniformly across every split, dropping write p99 back to 12 ms.',
        'Declare child <code>OrderItems</code> as <span class="term">interleaved tables</span> (<code>INTERLEAVE IN PARENT Orders</code>) so child rows physically co-locate beside their parent order row and eliminate cross-split joins.',
      ],
      callout: { kind: 'insight', text: 'Interleaving physically clusters parent and child rows inside one split, turning parent-child order joins into fast local reads.' },
      changes: [
        '+ Spread PKs & interleaved child tables panel',
        '− Why sequential primary keys stall Spanner panel removed',
        '~ Splits A, B & C balanced with co-located Order + OrderItems',
        '~ Write p99 180 → 12 · Split load 1 split hot! → 3 balanced',
      ],
      metrics: { regions: 'regional', consistency: 'external ACID', writeMs: { v: 12, tone: 'good' }, splits: { v: '3 balanced', tone: 'good' } },
      scene: scene(
        {
          chk: chk(180, { sub: 'UUIDv4 + interleaved' }),
          spZone: zone(555, 180, 410, 272, 'Cloud Spanner (Regional)', { tone: 'violet', sub: 'co-located splits' }),
          s1: box(555, 102, 'Split A [00..55]', { icon: 'layers', tone: 'teal', sub: 'Order + OrderItems', load: 0.45 }),
          s2: box(555, 174, 'Split B [56..AA]', { icon: 'layers', tone: 'teal', sub: 'Order + OrderItems', load: 0.45 }),
          s3: box(555, 250, 'Split C [AB..FF]', { icon: 'layers', tone: 'teal', sub: 'Order + OrderItems', load: 0.45, tags: [tag('zero join hops', 'green')] }),
          ddPanel: panel(400, 416, 'Spread PKs & interleaved child tables', [
            '+ Orders PK  : UUIDv4 or BIT_REVERSED_POSITIVE',
            '+ OrderItems : INTERLEAVE IN PARENT Orders',
            '+ parent + child rows co-locate inside the same split',
          ], { w: 560 }),
        },
        {
          l1: link('chk', 's1', { fromSide: 'r', toSide: 'l', fromShift: -14, tone: 'green', label: 'uuid 12..', mid: 0.55, labelAt: 0.72 }),
          l2: link('chk', 's2', { fromSide: 'r', toSide: 'l', fromShift: 0, tone: 'green', label: 'uuid 7f..', mid: 0.55, labelAt: 0.72 }),
          l3: link('chk', 's3', { fromSide: 'r', toSide: 'l', fromShift: 14, tone: 'green', label: 'uuid e4..', mid: 0.55, labelAt: 0.72 }),
        },
        [{ paths: [['l1'], ['l2'], ['l3']], kind: 'commit', bounce: true, back: 'ack', rate: 1.2 }],
      ),
    },
    {
      short: 'Right size',
      chapter: 'tradeoff',
      title: 'Keep single-region stores under 10 TB on Cloud SQL or AlloyDB',
      body: [
        'Cloud Spanner’s global TrueTime and multi-node Paxos architecture carries higher baseline cost and stricter schema rules than traditional Postgres engines.',
        'For regional workloads under 10 TB, Cloud SQL or AlloyDB stays simpler, supports full Postgres extensions, and costs far less. Reserve Spanner for massive scale or global ACID writes.',
      ],
      callout: { kind: 'tip', text: 'Revisit Cloud SQL and AlloyDB first for regional apps; step up to Cloud Spanner only when horizontal writes or multi-region ACID demand it.' },
      changes: [
        '+ Regional Shop (under 10 TB), Cloud SQL / AlloyDB, Global Ledger (10+ TB), Cloud Spanner & selector panel',
        '− Global Checkout, Cloud Spanner (Regional) zone, Splits A, B, C & Spread PKs panel removed',
        '~ Write scope regional → workload-fit · Consistency external ACID → right-sized · Split load 3 balanced → matched tier',
      ],
      metrics: { regions: 'workload-fit', consistency: { v: 'right-sized', tone: 'good' }, writeMs: 12, splits: { v: 'matched tier', tone: 'good' } },
      scene: scene(
        {
          app1: box(134, 96, 'Regional Shop (under 10 TB)', { icon: 'cart', tone: 'orange', sub: '1 region · Postgres' }),
          db1: box(612, 96, 'Cloud SQL / AlloyDB', { icon: 'db', tone: 'teal', sub: 'lower $ · full Postgres', tags: [tag('simpler default', 'green')] }),
          app2: box(134, 240, 'Global Ledger (10+ TB)', { icon: 'service', tone: 'blue', sub: 'multi-continent ACID' }),
          db2: box(612, 240, 'Cloud Spanner', { icon: 'db', tone: 'violet', sub: 'spanner.googleapis.com', tags: [tag('horizontal ACID', 'green')] }),
          fitPanel: panel(400, 405, 'When simpler Cloud SQL stays the smarter choice', [
            '+ < 10 TB, 1 region : Cloud SQL or AlloyDB saves cost',
            '+ > 10 TB / global  : Cloud Spanner scales ACID writes',
            '# match database engine to real scale & RPO needs',
          ], { w: 560 }),
        },
        {
          r1: link('app1', 'db1', { tone: 'green', label: 'regional SQL' }),
          r2: link('app2', 'db2', { tone: 'violet', label: 'global ACID' }),
        },
        [
          { path: ['r1'], kind: 'fetch', bounce: true, back: 'ack', rate: 0.9 },
          { path: ['r2'], kind: 'commit', bounce: true, back: 'ack', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap',
      body: [
        `<ul class="takeaways">
          <li><b>Cloud Spanner</b> (<code>spanner.googleapis.com</code>) shards SQL tables into <b>Paxos</b>-replicated <b>splits</b>.</li>
          <li><b>TrueTime</b> GPS and atomic clocks give global <b>external consistency</b> and lock-free snapshot reads.</li>
          <li>Multi-region configs survive region outages but add cross-region Paxos write latency.</li>
          <li>Use UUIDv4 or bit-reversed PKs plus <b>interleaved tables</b> to avoid hot-spots and distributed joins.</li>
          <li>Keep regional databases under 10 TB on <b>Cloud SQL</b> or <b>AlloyDB</b> to save cost.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Pub/Sub: Topics, Subscriptions & Fan-Out</b>. Decoupling Checkout asynchronously with global topics and subscriptions.' },
      metrics: { regions: 'workload-fit', consistency: { v: 'right-sized', tone: 'good' }, writeMs: 12, splits: { v: 'matched tier', tone: 'good' } },
      scene: scene(
        {
          app1: box(134, 96, 'Regional Shop (under 10 TB)', { icon: 'cart', tone: 'orange', sub: '1 region · Postgres' }),
          db1: box(612, 96, 'Cloud SQL / AlloyDB', { icon: 'db', tone: 'teal', sub: 'lower $ · full Postgres', tags: [tag('simpler default', 'green')] }),
          app2: box(134, 240, 'Global Ledger (10+ TB)', { icon: 'service', tone: 'blue', sub: 'multi-continent ACID' }),
          db2: box(612, 240, 'Cloud Spanner', { icon: 'db', tone: 'violet', sub: 'spanner.googleapis.com', tags: [tag('horizontal ACID', 'green')] }),
          fitPanel: panel(400, 405, 'When simpler Cloud SQL stays the smarter choice', [
            '+ < 10 TB, 1 region : Cloud SQL or AlloyDB saves cost',
            '+ > 10 TB / global  : Cloud Spanner scales ACID writes',
            '# match database engine to real scale & RPO needs',
          ], { w: 560 }),
        },
        {
          r1: link('app1', 'db1', { tone: 'green', label: 'regional SQL' }),
          r2: link('app2', 'db2', { tone: 'violet', label: 'global ACID' }),
        },
        [
          { path: ['r1'], kind: 'fetch', bounce: true, back: 'ack', rate: 0.9 },
          { path: ['r2'], kind: 'commit', bounce: true, back: 'ack', rate: 0.8 },
        ],
      ),
    },
  ],
};
