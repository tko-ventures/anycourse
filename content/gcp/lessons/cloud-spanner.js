import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// The cast: the EU checkout (Belgium) on the left, Cloud Spanner splits/replicas on the right.
// Write p99 is what this checkout sees, except in step 1 (the cross-ocean checkouts).
const chk = (y = 180, o = {}) => box(96, y, 'EU Checkout', { icon: 'service', tone: 'blue', ...o });

// Steps 9 and 10 show the same choice.
const fitScene = () =>
  scene(
    {
      app1: box(134, 96, 'Regional Shop (under 10 TB)', { icon: 'cart', tone: 'orange', sub: '1 region · PostgreSQL' }),
      db1: box(612, 96, 'Cloud SQL / AlloyDB', { icon: 'db', tone: 'teal', sub: 'PostgreSQL with extensions', tags: [tag('simpler default', 'green')] }),
      app2: box(134, 240, 'Global Ledger (10+ TB)', { icon: 'service', tone: 'blue', sub: 'writes beyond one primary' }),
      db2: box(612, 240, 'Cloud Spanner', { icon: 'db', tone: 'violet', sub: 'spanner.googleapis.com', tags: [tag('scales writes', 'green')] }),
      fitPanel: panel(400, 405, 'When simpler Cloud SQL stays the smarter choice', [
        '+ 1 region, writes fit 1 primary : Cloud SQL or AlloyDB',
        '+ more writes, or outlive a region : Cloud Spanner',
        '# about 10 TB is a rule of thumb, not a product limit',
      ], { w: 560 }),
    },
    {
      r1: link('app1', 'db1', { tone: 'green', label: 'regional SQL' }),
      r2: link('app2', 'db2', { tone: 'violet', label: 'global ACID' }),
    },
    [
      { path: ['r1'], kind: 'fetch', bounce: true, back: 'ack', rate: 0.9 },
      { path: ['r2'], kind: 'http', bounce: true, back: 'ack', rate: 0.8 },
    ],
  );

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
    { key: 'splits', label: 'Writes land on' },
  ],
  legend: [
    ['http', 'SQL write'],
    ['fetch', 'SQL read'],
    ['repl', 'Paxos replication'],
    ['commit', 'commit timestamp'],
    ['ack', 'vote / committed'],
  ],
  goals: [
    { text: 'Why single-primary regional databases hit write scaling and cross-ocean limits', step: 1 },
    { text: 'How Cloud Spanner cuts tables into range splits, each replicated with Paxos', step: 2 },
    { text: 'How TrueTime’s bounded clock uncertainty gives external consistency', step: 4 },
    { text: 'How multi-region configurations trade write latency for whole-region survival', step: 6 },
    { text: 'Why interleaved tables and spread PKs beat hot-spots, and when Cloud SQL suffices', step: 8 },
  ],
  quiz: [
    {
      q: 'Checkout A commits an order in Split A. A moment later Checkout B starts a transaction in Split B, on another machine. What makes sure B gets the later timestamp?',
      options: [
        'All servers share one exact clock, so their timestamps never disagree',
        'A’s leader waits out the TrueTime uncertainty before it confirms the commit',
        'Both leaders ask one central timestamp server that numbers every commit',
      ],
      answer: 1,
      why: 'TrueTime returns an interval that surely contains the real time. The leader confirms only when its commit timestamp is surely in the past, so anything that starts later gets a later timestamp. No clock is exact, and there is no central timestamp server.',
    },
    {
      q: 'Nimbus Shop moves its instance from <code>regional-europe-west1</code> to <code>nam-eur-asia1</code>. What changes for an order written by the EU checkout in Belgium?',
      options: [
        'It commits in Belgium at once and reaches the other continents afterwards',
        'It needs a quorum of one replica per continent: Iowa, Belgium and Taiwan',
        'It travels to the leader in Iowa and commits on a quorum of US regions',
      ],
      answer: 2,
      why: 'In <code>nam-eur-asia1</code> the replicas that vote are in Iowa, Oklahoma and South Carolina; Belgium and Taiwan hold read-only replicas. The write crosses the Atlantic to the leader, so it is slower. It is still synchronous: Spanner never commits locally and copies later.',
    },
    {
      q: 'An engineer keys <code>Orders</code> by a counter. Inserts are slow, so the team adds nodes. Why does that not help?',
      options: [
        'Every new key is the largest so far, so all inserts go to the last split',
        'New nodes hold only read-only replicas until the table is created again',
        'A table has one leader for all its rows, however many nodes there are',
      ],
      answer: 0,
      why: 'Splits are key ranges. A key that only grows always falls in the last range, so one split takes every insert. A UUIDv4 or a bit-reversed sequence spreads the inserts. Leaders are per split, not per table.',
    },
    {
      q: 'Checkout reads an order together with its items thousands of times a second. What does declaring <code>OrderItems</code> with <code>INTERLEAVE IN PARENT Orders</code> change?',
      options: [
        'Item keys are hashed, which spreads the item inserts over all the splits',
        'Items get a Paxos group of their own that replicates faster than orders',
        'Each order’s items are stored right after its row, normally in one split',
      ],
      answer: 2,
      why: 'Interleaving decides where rows are stored: child rows sit right after their parent row, so the read does not visit several splits. It does not change how keys are spread. That is the job of the UUIDv4 key.',
    },
    {
      q: 'A shop in one region has 1.5 TB of orders, a write load one primary handles easily, and uses PostgreSQL extensions. Should it move to Cloud Spanner?',
      options: [
        'Yes: only Spanner replicates synchronously across the zones of a region',
        'No: Cloud SQL fits, and Spanner’s PostgreSQL interface has no extensions',
        'Yes: past 1 TB a single Cloud SQL primary can no longer store the data',
      ],
      answer: 1,
      why: 'Nothing here needs Spanner: the writes fit one primary and the shop is in one region. Cloud SQL Regional HA already replicates synchronously to a second zone and stores up to 64 TB, and the extensions would not work on Spanner.',
    },
  ],
  steps: [
    {
      short: 'SQL ceiling',
      chapter: 'problem',
      title: 'One regional primary caps writes and sits an ocean away',
      body: [
        'Nimbus Shop now takes orders in Europe, North America and Asia. Every order is written to one Cloud SQL primary in Belgium, and a single machine can only write so fast.',
        'A checkout in Iowa is about 90 ms from Belgium per round trip, and Tokyo is further. In this example the cross-ocean write p99 (the time 99% of writes stay under) is 140 ms. If the region goes down, every checkout stops writing.',
      ],
      callout: { kind: 'warn', text: 'Splitting the data over several primaries by hand moves joins and consistency between them into fragile application code.' },
      metrics: { regions: '1 region', consistency: 'single primary', writeMs: { v: 140, tone: 'bad' }, splits: { v: '1 primary', tone: 'bad' } },
      scene: scene(
        {
          chk: chk(114, { sub: 'most of the orders' }),
          us: box(96, 246, 'US / Asia Checkout', { icon: 'service', tone: 'orange', sub: 'an ocean away' }),
          reg: zone(555, 180, 390, 232, 'Cloud SQL (europe-west1)', { tone: 'slate', sub: 'one writer' }),
          sqlPri: box(555, 184, 'Single Primary SQL', { icon: 'db', tone: 'red', state: 'hot', load: 0.96, sub: 'takes every write', tags: [tag('near its limit', 'red')] }),
          wallPanel: panel(400, 405, 'Regional single-primary limits', [
            '! one primary takes every write: a bigger VM is the only fix',
            '! Iowa and Tokyo pay an ocean round trip for each write',
            '! region down: every checkout stops writing',
          ], { w: 545 }),
        },
        {
          wEu: link('chk', 'sqlPri', { fromSide: 'r', toSide: 'l', toShift: -12, tone: 'blue', label: 'writes', mid: 0.45 }),
          wUs: link('us', 'sqlPri', { fromSide: 'r', toSide: 'l', toShift: 12, style: 'dashed', tone: 'amber', label: '140 ms p99', mid: 0.45 }),
        },
        [
          { path: ['wEu'], kind: 'http', bounce: true, back: 'ack', rate: 1.4 },
          { path: ['wUs'], kind: 'http', bounce: true, back: 'ack', rate: 0.5, speed: 90 },
        ],
      ),
    },
    {
      short: 'Key splits',
      chapter: 'solution',
      title: 'Cloud Spanner partitions tables horizontally into range splits',
      body: [
        'Move the orders to <span class="term">Cloud Spanner</span> (<code>spanner.googleapis.com</code>), a relational database that spreads one table over many machines.',
        'Spanner sorts rows by primary key and cuts them into contiguous ranges called <span class="term">splits</span>. It moves splits between servers and cuts a big or busy one in two by itself.',
        'Transactions stay <span class="term">ACID</span>: each applies completely or not at all, even across several splits.',
      ],
      callout: { kind: 'warn', text: 'This instance is regional, in Belgium. The illustrative 12 ms is the EU checkout’s write p99: Iowa and Tokyo are as far away as before.' },
      changes: [
        '+ Cloud Spanner Instance zone, Split A, Split B, Split C & Horizontal SQL range splits panel',
        '− US / Asia Checkout, Cloud SQL zone, Single Primary SQL & Regional limits panel removed',
        '~ EU Checkout now writes to three splits',
        '~ Consistency single primary → ACID across splits · Write p99 140 → 12 · Writes land on 1 primary → 3 splits',
      ],
      metrics: { regions: '1 region', consistency: { v: 'ACID across splits', tone: 'good' }, writeMs: { v: 12, tone: 'good' }, splits: { v: '3 splits', tone: 'good' } },
      scene: scene(
        {
          chk: chk(180, { sub: 'spanner.googleapis.com' }),
          spZone: zone(555, 180, 410, 268, 'Cloud Spanner Instance', { tone: 'violet', sub: 'regional · europe-west1' }),
          s1: box(555, 102, 'Split A [0000..5555]', { icon: 'layers', tone: 'teal', sub: 'one key range' }),
          s2: box(555, 178, 'Split B [5556..AAAA]', { icon: 'layers', tone: 'teal', sub: 'one key range' }),
          s3: box(555, 254, 'Split C [AAAB..FFFF]', { icon: 'layers', tone: 'teal', sub: 'one key range' }),
          splitPanel: panel(400, 414, 'Horizontal SQL range splits (no app sharding)', [
            '+ rows are sorted by primary key and cut into ranges',
            '+ Spanner cuts a big or busy split in two and moves it',
            '# still SQL: joins, indexes, foreign keys, transactions',
            '# Checkout reads and writes with roles/spanner.databaseUser',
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
      title: 'Each split is a Paxos group across three zones',
      body: [
        'Look inside Split B. A regional instance keeps three replicas of every split, one in each of three zones.',
        'The replicas agree on each write with <span class="term">Paxos</span>, a protocol in which a write counts once a majority has stored it. That majority is the <span class="term">quorum</span>.',
        'One replica is elected <span class="term">leader</span> and takes the writes. It sends each write to the other two and commits when two of the three have it.',
      ],
      callout: { kind: 'tip', text: 'If a zone fails, the other two replicas are still a majority. They elect a new leader if needed, and no committed write is lost.' },
      changes: [
        '+ Split B Paxos group zone, Zone b · Leader, Zone a · Replica, Zone c · Replica & Paxos per split panel',
        '− Cloud Spanner Instance zone, Split A, Split B, Split C & Horizontal SQL range splits panel removed',
        '~ Write scope 1 region → 3 zones',
      ],
      metrics: { regions: '3 zones', consistency: 'ACID across splits', writeMs: 12, splits: '3 splits' },
      scene: scene(
        {
          chk: chk(180, { sub: 'writes to the leader' }),
          paxZone: zone(540, 180, 456, 260, 'Split B: one Paxos group', { tone: 'violet', sub: 'quorum = 2 of 3' }),
          leader: box(420, 184, 'Zone b · Leader', { icon: 'db', tone: 'violet', sub: 'takes the writes', tags: [tag('elected', 'green')] }),
          folA: box(666, 114, 'Zone a · Replica', { icon: 'db', tone: 'teal', sub: 'stores + votes' }),
          folC: box(666, 250, 'Zone c · Replica', { icon: 'db', tone: 'teal', sub: 'stores + votes' }),
          paxPanel: panel(400, 412, 'Paxos per split', [
            '+ leader sends each write to the two other zones',
            '+ commit = stored by 2 of 3 (leader + one more)',
            '# zone lost: 2 of 3 remain, a new leader is elected',
          ], { w: 555 }),
        },
        {
          tx: link('chk', 'leader', { tone: 'blue', label: 'SQL txn' }),
          p1: link('leader', 'folA', { fromSide: 'r', toSide: 'l', fromShift: -10, tone: 'teal', label: 'replicate', mid: 0.45 }),
          p2: link('leader', 'folC', { fromSide: 'r', toSide: 'l', fromShift: 10, tone: 'teal', label: 'replicate', mid: 0.45 }),
        },
        [
          { path: ['tx'], kind: 'http', bounce: true, back: 'ack', rate: 0.8 },
          { path: ['p1'], kind: 'repl', bounce: true, back: 'ack', rate: 0.8 },
          { path: ['p2'], kind: 'repl', bounce: true, back: 'ack', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'TrueTime',
      chapter: 'technique',
      title: 'TrueTime orders commits without one central clock',
      body: [
        'Leaders on different machines must agree which commit came first, but server clocks drift. Spanner uses <span class="term">TrueTime</span>, a clock service fed by GPS receivers and atomic clocks.',
        'It returns an interval a few milliseconds wide that surely contains the real time. A leader stamps the commit, then waits until that timestamp is surely past: the <span class="term">commit wait</span>.',
        'The result is <span class="term">external consistency</span>: a transaction that starts after another has committed gets the later timestamp.',
      ],
      callout: { kind: 'insight', text: 'The wait usually overlaps with the Paxos round, so write p99 stays at 12 ms here.' },
      changes: [
        '+ TrueTime Clocks, Commit ordering zone, Split A Leader, Split B Leader, Commit Order & TrueTime panel',
        '− EU Checkout, Split B Paxos group zone, Zone b · Leader, Zone a · Replica, Zone c · Replica & Paxos per split panel removed',
        '~ Consistency ACID across splits → external',
      ],
      metrics: { regions: '3 zones', consistency: { v: 'external', tone: 'good' }, writeMs: 12, splits: '3 splits' },
      scene: scene(
        {
          clk: box(96, 180, 'TrueTime Clocks', { icon: 'clock', tone: 'amber', sub: 'GPS + atomic', tags: [tag('known error bound', 'green')] }),
          spZone: zone(540, 180, 456, 250, 'Commit ordering', { tone: 'violet', sub: 'no central timestamp server' }),
          lA: box(420, 118, 'Split A Leader', { icon: 'db', tone: 'violet', sub: 'stamp, then wait' }),
          lB: box(420, 246, 'Split B Leader', { icon: 'db', tone: 'violet', sub: 'stamp, then wait' }),
          order: box(666, 182, 'Commit Order', { icon: 'shield', tone: 'green', sub: 't1 < t2 everywhere', tags: [tag('external consistency', 'green')] }),
          ttPanel: panel(400, 414, 'TrueTime interval & commit wait', [
            '+ TT.now() returns [earliest, latest], a few ms apart',
            '+ leader stamps the commit, waits until it is surely past',
            '+ txn 2 starts after txn 1 commits → t2 > t1 everywhere',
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
      chapter: 'solution',
      title: 'Read-only replicas serve Tokyo from nearby, without locks',
      body: [
        'Nimbus Shop moves the instance to the multi-region configuration <code>nam-eur-asia1</code>. It has <span class="term">read-only replicas</span> in Belgium and Taiwan: full copies that serve reads but do not vote.',
        'Every commit has a TrueTime timestamp, so any replica can return the data as of one timestamp. Read-only transactions take no locks. The Tokyo storefront now reads the catalog from Taiwan.',
        'Predict: the leader is now in Iowa. What happens to an order written in Belgium?',
      ],
      callout: { kind: 'tip', text: 'A strong read still asks the leader for the latest timestamp. A <span class="term">stale read</span>, say 15 seconds old, needs only the nearest replica.' },
      changes: [
        '+ EU Checkout, Tokyo Storefront, nam-eur-asia1 zone, Leader · Iowa, Read-only · Taiwan & Reads at a timestamp panel',
        '− TrueTime Clocks, Commit ordering zone, Split A Leader, Split B Leader, Commit Order & TrueTime panel removed',
        '~ Write scope 3 zones → nam-eur-asia1 · Write p99 12 → not shown yet',
      ],
      metrics: { regions: 'nam-eur-asia1', consistency: 'external', writeMs: null, splits: '3 splits' },
      scene: scene(
        {
          chk: chk(114, { sub: 'writes orders' }),
          jpStore: box(96, 246, 'Tokyo Storefront', { icon: 'cart', tone: 'orange', sub: 'reads the catalog' }),
          mrZone: zone(555, 180, 396, 250, 'Cloud Spanner: nam-eur-asia1', { tone: 'violet', sub: 'multi-region' }),
          lead: box(555, 114, 'Leader · Iowa', { icon: 'db', tone: 'violet', sub: 'us-central1 · takes the writes' }),
          asiaRep: box(555, 246, 'Read-only · Taiwan', { icon: 'db', tone: 'teal', sub: 'asia-east1 · full copy, no vote', tags: [tag('no locks', 'green')] }),
          readPanel: panel(400, 412, 'Reads at a timestamp need no locks', [
            '+ every commit carries a TrueTime timestamp',
            '+ a replica returns the data as of one timestamp',
            '# strong read: replica asks the leader for the timestamp',
            '# stale read (15 s old): the nearest replica answers alone',
          ], { w: 560 }),
        },
        {
          wr: link('chk', 'lead', { tone: 'blue', label: 'write' }),
          rep: link('lead', 'asiaRep', { fromSide: 'b', toSide: 't', tone: 'teal', label: 'replicate' }),
          rd: link('jpStore', 'asiaRep', { tone: 'green', label: 'local read' }),
        },
        [
          { path: ['wr'], kind: 'http', bounce: true, back: 'ack', rate: 0.6 },
          { path: ['rep'], kind: 'repl', rate: 0.6 },
          { path: ['rd'], kind: 'fetch', bounce: true, back: 'ack', rate: 1.2 },
        ],
      ),
    },
    {
      short: 'Quorum cost',
      chapter: 'tradeoff',
      title: 'A multi-region configuration trades write latency for region survival',
      body: [
        'In <code>nam-eur-asia1</code> every replica that votes is in North America: Iowa (the leader), Oklahoma and South Carolina. The last is a <span class="term">witness</span>: it votes but holds no full copy.',
        'The instance now survives the loss of a region. But an order from Belgium first crosses the Atlantic to the leader, about 90 ms there and back. Then it waits for a quorum between US regions. Write p99 rises from 12 ms to an illustrative 115 ms.',
      ],
      callout: { kind: 'warn', text: 'Check where a configuration votes before you choose it. For writers in Europe, <code>eur3</code> votes in Belgium, the Netherlands and Finland.' },
      changes: [
        '+ Oklahoma, Witness · S. Carolina & Write path panel',
        '− Tokyo Storefront, Read-only · Taiwan & Reads at a timestamp panel removed',
        '~ nam-eur-asia1 zone now shows the replicas that vote',
        '~ Write scope nam-eur-asia1 → 3 US regions · Write p99 not shown → 115',
      ],
      metrics: { regions: { v: '3 US regions', tone: 'warn' }, consistency: 'external', writeMs: { v: 115, tone: 'warn' }, splits: '3 splits' },
      scene: scene(
        {
          chk: chk(180, { sub: 'order from Belgium' }),
          mrZone: zone(540, 180, 484, 256, 'nam-eur-asia1: replicas that vote', { tone: 'amber', sub: 'all in North America' }),
          lead: box(414, 114, 'Leader · Iowa', { icon: 'db', tone: 'violet', sub: 'us-central1 · 2 replicas' }),
          rOk: box(668, 114, 'Oklahoma', { icon: 'db', tone: 'teal', sub: 'us-central2 · 2 replicas' }),
          rWit: box(543, 248, 'Witness · S. Carolina', { icon: 'db', tone: 'slate', sub: 'us-east1 · votes, no full copy', tags: [tag('quorum = 3 of 5', 'amber')] }),
          mrPanel: panel(400, 414, 'What a write from Belgium pays in nam-eur-asia1', [
            '! Belgium → leader in Iowa and back: about 90 ms',
            '! then 3 of 5 votes, so a second US region must answer',
            '+ any one region can fail and writes continue',
            '# constraints/gcp.resourceLocations can forbid non-EU copies',
          ], { w: 565 }),
        },
        {
          wr: link('chk', 'lead', { fromSide: 'r', toSide: 'l', tone: 'amber', label: '≈ 90 ms', mid: 0.45 }),
          q1: link('lead', 'rOk', { tone: 'teal', label: 'vote' }),
          q2: link('lead', 'rWit', { fromSide: 'b', toSide: 'l', tone: 'teal', label: 'vote', mid: 0.5 }),
        },
        [
          { path: ['wr'], kind: 'http', bounce: true, back: 'ack', rate: 0.5, speed: 90 },
          { path: ['q1'], kind: 'repl', bounce: true, back: 'ack', rate: 0.8 },
          { path: ['q2'], kind: 'repl', bounce: true, back: 'ack', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'PK hotspot',
      chapter: 'problem',
      title: 'Sequential primary keys pin all inserts onto one hot split',
      body: [
        'Nimbus Shop writes mostly from Belgium, so the orders go back to the regional configuration. There an engineer gives <code>Orders</code> a counter as its primary key, <code>OrderId</code>: 2001, 2002 and so on.',
        'Splits are key ranges, so every new order lands at the end of the last one. Split C takes all the inserts and write p99 climbs to an illustrative 180 ms, while Splits A and B sit idle. Adding nodes does not help.',
      ],
      callout: { kind: 'warn', text: 'This is the hot-spot from <b>Firestore, Memorystore & Bigtable</b> again. A key that only grows, such as a counter or a timestamp, sends every insert to one place.' },
      changes: [
        '+ Cloud Spanner (Regional) zone, Splits A, B, C & Sequential PK panel',
        '− nam-eur-asia1 zone, Leader · Iowa, Oklahoma, Witness · S. Carolina & Write path panel removed',
        '~ Write scope 3 US regions → 3 zones · Write p99 115 → 180 · Writes land on 3 splits → 1 split',
      ],
      metrics: { regions: '3 zones', consistency: 'external', writeMs: { v: 180, tone: 'bad' }, splits: { v: '1 split', tone: 'bad' } },
      scene: scene(
        {
          chk: chk(180, { sub: 'INSERT, OrderId + 1' }),
          spZone: zone(555, 180, 410, 272, 'Cloud Spanner (Regional)', { tone: 'red', sub: 'one hot split' }),
          s1: box(555, 102, 'Split A [1..1000]', { icon: 'layers', tone: 'slate', state: 'dim', sub: 'no inserts', load: 0.02 }),
          s2: box(555, 174, 'Split B [1001..2000]', { icon: 'layers', tone: 'slate', state: 'dim', sub: 'no inserts', load: 0.02 }),
          s3: box(555, 250, 'Split C [2001..+inf]', { icon: 'layers', tone: 'red', state: 'hot', sub: 'all inserts · 180 ms', load: 0.96, tags: [tag('hot-spot', 'red')] }),
          pkPanel: panel(400, 416, 'Why sequential primary keys stall Spanner', [
            '! a counter or a timestamp only grows: always the last range',
            '! every insert piles onto Split C while A & B sit idle',
            '# more nodes do not help: the key decides the split',
          ], { w: 560 }),
        },
        {
          l1: link('chk', 's1', { fromSide: 'r', toSide: 'l', fromShift: -14, style: 'off', label: '0 ops', mid: 0.55, labelAt: 0.72 }),
          l2: link('chk', 's2', { fromSide: 'r', toSide: 'l', fromShift: 0, style: 'off', label: '0 ops', mid: 0.55, labelAt: 0.72 }),
          l3: link('chk', 's3', { fromSide: 'r', toSide: 'l', fromShift: 14, tone: 'red', label: '2001, 2002…', mid: 0.55, labelAt: 0.72 }),
        },
        [{ path: ['l3'], kind: 'http', bounce: true, back: 'ack', rate: 1.6 }],
      ),
    },
    {
      short: 'Interleave',
      chapter: 'solution',
      title: 'Spread primary keys with UUIDv4 and interleave child tables',
      body: [
        'Give <code>Orders</code> a key that does not grow: a random <span class="term">UUIDv4</span>, or a <span class="term">bit-reversed sequence</span>, a counter with its bits reversed. Inserts spread over all splits and write p99 returns to 12 ms.',
        'Then declare <code>OrderItems</code> as an <span class="term">interleaved table</span> (<code>INTERLEAVE IN PARENT Orders</code>). Spanner stores each order’s items right after the order row, so reading an order with its items normally stays in one split.',
      ],
      callout: { kind: 'insight', text: 'Keys Spanner generates itself (<code>IDENTITY</code>, <code>NEW_UUID()</code>) are already spread. The hot-spot comes from a counter or timestamp the application supplies.' },
      changes: [
        '+ Spread PKs & interleaved child tables panel',
        '− Why sequential primary keys stall Spanner panel removed',
        '~ Splits A, B & C each take a third of the inserts and hold orders with their items',
        '~ Write p99 180 → 12 · Writes land on 1 split → 3 splits',
      ],
      metrics: { regions: '3 zones', consistency: 'external', writeMs: { v: 12, tone: 'good' }, splits: { v: '3 splits', tone: 'good' } },
      scene: scene(
        {
          chk: chk(180, { sub: 'INSERT, OrderId = UUID' }),
          spZone: zone(555, 180, 410, 272, 'Cloud Spanner (Regional)', { tone: 'violet', sub: 'even load' }),
          s1: box(555, 102, 'Split A [00..55]', { icon: 'layers', tone: 'teal', sub: 'orders + their items', load: 0.45 }),
          s2: box(555, 174, 'Split B [56..AA]', { icon: 'layers', tone: 'teal', sub: 'orders + their items', load: 0.45 }),
          s3: box(555, 250, 'Split C [AB..FF]', { icon: 'layers', tone: 'teal', sub: 'orders + their items', load: 0.45, tags: [tag('items beside order', 'green')] }),
          ddPanel: panel(400, 416, 'Spread PKs & interleaved child tables', [
            '+ Orders     : OrderId = UUIDv4 or bit-reversed sequence',
            '+ OrderItems : PRIMARY KEY (OrderId, ItemId),',
            '+              INTERLEAVE IN PARENT Orders',
            '# an order and its items sit together in one split',
          ], { w: 560 }),
        },
        {
          l1: link('chk', 's1', { fromSide: 'r', toSide: 'l', fromShift: -14, tone: 'green', label: 'uuid 12..', mid: 0.55, labelAt: 0.72 }),
          l2: link('chk', 's2', { fromSide: 'r', toSide: 'l', fromShift: 0, tone: 'green', label: 'uuid 7f..', mid: 0.55, labelAt: 0.72 }),
          l3: link('chk', 's3', { fromSide: 'r', toSide: 'l', fromShift: 14, tone: 'green', label: 'uuid e4..', mid: 0.55, labelAt: 0.72 }),
        },
        [{ paths: [['l1'], ['l2'], ['l3']], kind: 'http', bounce: true, back: 'ack', rate: 1.2 }],
      ),
    },
    {
      short: 'Right size',
      chapter: 'tradeoff',
      title: 'Under about 10 TB in one region, stay on Cloud SQL or AlloyDB',
      body: [
        'Spanner has a price beyond the bill. Keys must be designed to spread, and its PostgreSQL interface is a subset: no extensions, no stored procedures. An application written for PostgreSQL needs rework.',
        'A store in one region, with writes that fit one primary, is simpler and usually cheaper on Cloud SQL or AlloyDB. About 10 TB is this course’s rule of thumb for looking again. It is not a limit: Cloud SQL stores up to 64 TB.',
      ],
      callout: { kind: 'tip', text: 'Choose Spanner for what only it does: more writes than one primary can take, or one consistent database that outlives a region.' },
      changes: [
        '+ Regional Shop (under 10 TB), Cloud SQL / AlloyDB, Global Ledger (10+ TB), Cloud Spanner & selector panel',
        '− EU Checkout, Cloud Spanner (Regional) zone, Splits A, B, C & Spread PKs panel removed',
        '~ Write scope 3 zones → by workload',
      ],
      metrics: { regions: 'by workload', consistency: 'external', writeMs: 12, splits: '3 splits' },
      scene: fitScene(),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap',
      body: [
        `<ul class="takeaways">
          <li><b>Cloud Spanner</b> cuts tables into <b>splits</b> by key range. Each split is a <b>Paxos</b> group.</li>
          <li><b>TrueTime</b> and the commit wait order commits the same everywhere: <b>external consistency</b>.</li>
          <li>Multi-region survives a region, but writes go to the leader region. Check where it votes.</li>
          <li>A key that only grows makes one hot split. Use UUIDv4 or bit-reversed keys; <b>interleave</b> child tables.</li>
          <li>One region, writes fit one primary: stay on <b>Cloud SQL</b> or <b>AlloyDB</b>.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Pub/Sub: Topics, Subscriptions & Fan-Out</b>. Decoupling Checkout asynchronously with global topics and subscriptions.' },
      metrics: { regions: 'by workload', consistency: 'external', writeMs: 12, splits: '3 splits' },
      scene: fitScene(),
    },
  ],
};
