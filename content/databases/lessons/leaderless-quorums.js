import { box, log, zone, panel, link, tag, mark, scene } from '../../../engine/kit.js';

// Shared Meridian Pay cast (icons & tones fixed per notes/databases/plan.md).
const api = (o = {}) =>
  box(106, 108, 'Payment API', { icon: 'card', tone: 'orange', w: 186, sub: 'writes A (W=2)', ...o });
const api2 = (o = {}) =>
  box(106, 238, 'Server 2 · Fraud', { icon: 'shield', tone: 'amber', w: 186, sub: 'concurrent edit', ...o });
const reader = (o = {}) =>
  box(106, 248, 'Fraud Reader', { icon: 'users', tone: 'slate', w: 186, sub: 'reads R=2', ...o });
const reader2 = (o = {}) =>
  box(106, 294, 'Reader 2', { icon: 'users', tone: 'slate', w: 186, sub: 't2: {N2,N3}', ...o });

const info = (title, lines, o = {}) =>
  panel(122, 414, title, lines, { w: 228, ...o });

const ring = (o = {}) =>
  zone(434, 250, 288, 456, 'Home Ring · N = 3', { tone: 'violet', sub: 'leaderless', ...o });

const n1 = (o = {}) =>
  box(368, 92, 'Node 1', { icon: 'db', tone: 'violet', w: 134, sub: 'AZ-a · home', ...o });
const n1Log = (to, keys, o = {}) =>
  log(508, 98, 'kv store', { slots: 4, to, keys, offsets: false, labelAt: 'top', tone: 'orange', ...o });

const n2 = (o = {}) =>
  box(368, 248, 'Node 2', { icon: 'db', tone: 'violet', w: 134, sub: 'AZ-b · home', ...o });
const n2Log = (to, keys, o = {}) =>
  log(508, 254, 'kv store', { slots: 4, to, keys, offsets: false, labelAt: 'top', tone: 'orange', ...o });

const n3 = (o = {}) =>
  box(368, 404, 'Node 3', { icon: 'db', tone: 'violet', w: 134, sub: 'AZ-c · home', ...o });
const n3Log = (to, keys, o = {}) =>
  log(508, 410, 'kv store', { slots: 4, to, keys, offsets: false, labelAt: 'top', tone: 'orange', ...o });

const rightPanel = (title, lines, o = {}) =>
  panel(696, 248, title, lines, { w: 196, ...o });

// Common links in Steps 1-9 routed clear of boxes, tags, and info panel.
const wToN1 = (o = {}) =>
  link('api', 'n1', { fromSide: 'r', fromShift: -12, toSide: 'l', toShift: -8, mid: 0.45, labelAt: 0.55, ...o });
const wToN2 = (o = {}) =>
  link('api', 'n2', { fromSide: 'r', fromShift: 0, toSide: 'l', toShift: -10, mid: 0.65, ...o });
const wToN3 = (o = {}) =>
  link('api', 'n3', { fromSide: 'r', fromShift: 12, toSide: 'l', toShift: -10, mid: 0.72, ...o });

// Step 10 & Recap scene: AP leaderless ring vs CP consensus SQL tier.
const finalScene = scene(
  {
    apZone: zone(200, 184, 376, 336, 'Leaderless Quorum Tier (AP)', { tone: 'amber', sub: 'W+R>N · uptime' }),
    apFraud: box(104, 108, 'Fraud Signals', { icon: 'shield', tone: 'amber', w: 152, sub: 'risk counters' }),
    apSession: box(104, 232, 'Session Cache', { icon: 'card', tone: 'orange', w: 152, sub: 'carts · limits' }),
    apRing: box(296, 170, 'Dynamo Ring', {
      icon: 'db',
      tone: 'violet',
      w: 152,
      sub: 'CRDTs · handoff',
      tags: [tag('100% write HA', 'green')],
    }),
    cpZone: zone(600, 184, 376, 336, 'Consensus / SQL Tier (CP)', { tone: 'blue', sub: 'Raft · multi-key' }),
    cpLedger: box(500, 108, 'Ledger Service', { icon: 'bank', tone: 'green', w: 164, sub: 'double-entry' }),
    cpLocks: box(500, 232, 'Serial Isolator', { icon: 'lock', tone: 'amber', w: 164, sub: 'balance rules' }),
    cpDb: box(696, 170, 'Raft / SQL DB', {
      icon: 'controller',
      tone: 'blue',
      w: 152,
      sub: 'ordered log',
      tags: [tag('multi-row ACID', 'blue')],
    }),
    apPanel: panel(200, 424, 'Where leaderless wins', [
      '+ Fraud flags, carts, rate limits',
      '+ Version vectors or CRDT merges',
      '+ Survives split via sloppy quorum',
    ], { w: 376 }),
    cpPanel: panel(600, 424, 'Where consensus is mandatory', [
      '! Never put money ledgers on AP',
      '+ Multi-key ACID transactions',
      '+ Strict balance invariants',
    ], { w: 376 }),
  },
  {
    lFraud: link('apFraud', 'apRing', { fromSide: 'r', toSide: 'l', toShift: -10, mid: 0.45, tone: 'amber' }),
    lSession: link('apSession', 'apRing', { fromSide: 'r', toSide: 'l', toShift: 10, mid: 0.45, tone: 'orange' }),
    lLedger: link('cpLedger', 'cpDb', { fromSide: 'r', toSide: 'l', toShift: -10, mid: 0.45, tone: 'green' }),
    lLocks: link('cpLocks', 'cpDb', { fromSide: 'r', toSide: 'l', toShift: 10, mid: 0.45, tone: 'blue' }),
  },
  [
    { path: ['lFraud'], kind: 'meta', keys: ['A'], bounce: true, back: 'ack', rate: 1.0 },
    { path: ['lSession'], kind: 'sql', keys: ['B'], bounce: true, back: 'ack', rate: 0.9 },
    { path: ['lLedger'], kind: 'sql', keys: ['C'], bounce: true, back: 'ack', rate: 0.8 },
    { path: ['lLocks'], kind: 'meta', keys: ['D'], bounce: true, back: 'ack', rate: 0.7 },
  ],
);

export default {
  id: 'leaderless-quorums',
  title: 'Leaderless Replication, Quorums & Conflict Resolution',
  summary: 'How leaderless clusters use W + R > N quorums, read repair, hinted handoff, and version vectors.',
  minutes: 11,
  level: 'advanced',
  metrics: [
    { key: 'wPlusR', label: 'Quorum W+R' },
    { key: 'lost', label: 'Lost updates', better: 'lower' },
    { key: 'repairs', label: 'Read repairs' },
    { key: 'avail', label: 'Write availability', unit: '%', better: 'higher' },
  ],
  legend: [
    ['sql', 'client write'],
    ['query', 'client read'],
    ['repl', 'repair / sync'],
    ['meta', 'handoff / version'],
    ['ack', 'ack / response'],
    ['abort', 'stale / lost write'],
    ['fail', 'blocked / unreachable'],
  ],
  goals: [
    { text: 'How leaderless replication skips a single leader bottleneck across N replicas', step: 1 },
    { text: 'Why strict quorum overlap W + R > N returns the newest write', step: 2 },
    { text: 'How read repair and Merkle anti-entropy heal stale replicas', step: 4 },
    { text: 'How sloppy quorum and hinted handoff preserve write availability during outages', step: 6 },
    { text: 'How a version vector keeps concurrent edits as mergeable siblings', step: 8 },
    { text: 'Why W + R > N quorums do not guarantee linearizability by themselves', step: 9 },
  ],
  quiz: [
    {
      q: 'Meridian Pay configures a 5-replica leaderless fraud cache (<code>N = 5</code>) with <code>W = 2</code> for fast writes. What minimum read quorum <code>R</code> ensures every read overlaps with at least one replica from the latest write?',
      options: [
        'R = 2, because matching W and R always guarantees quorum overlap',
        'R = 3, because W + R equals N so the sets meet at the boundary',
        'R = 4, because W + R > N forces at least one overlapping replica',
        'R = 5, because leaderless reads must query every surviving replica',
      ],
      answer: 2,
      why: 'Strict quorum intersection requires <code>W + R &gt; N</code>. With <code>N = 5</code> and <code>W = 2</code>, setting <code>R = 4</code> makes <code>2 + 4 = 6 &gt; 5</code>, whereas <code>R = 3</code> lets a 2-node write and 3-node read hit disjoint subsets.',
    },
    {
      q: 'During a brief outage on <code>Node 3</code>, millions of older merchant profiles fall out of date, yet most accounts are rarely read. Why is read repair alone insufficient here?',
      options: [
        'Read repair only fixes keys when clients query them, so cold keys need Merkle anti-entropy',
        'Read repair overwrites newer versions with older values whenever two nodes disagree',
        'Merkle trees only track write timestamps, whereas read repair syncs hot and cold keys',
        'Read repair requires halting all client writes across the cluster until Node 3 catches up',
      ],
      answer: 0,
      why: 'Read repair happens lazily on the read path. Unread cold keys stay stale indefinitely unless background anti-entropy exchanges Merkle hash trees between replicas to locate and sync missing ranges.',
    },
    {
      q: 'During a zone split isolating <code>Node 2</code> and <code>Node 3</code>, Payment API uses a sloppy quorum (<code>W = 2</code>) and writes a fraud flag to <code>Node 1</code> plus stand-in <code>Node 4</code> with a hinted handoff. What risk remains until handoff finishes?',
      options: [
        'Stand-in Node 4 immediately deletes the hinted write after returning ack to Payment API',
        'Payment API rejects all incoming writes until Node 2 and Node 3 rejoin the home ring',
        'Node 1 cannot answer local reads because hinted handoff freezes the entire home ring',
        'Reads reaching reconnected home nodes Node 2 and Node 3 can miss the write on Node 4',
      ],
      answer: 3,
      why: 'Sloppy quorums preserve write availability by accepting writes on non-home nodes outside the <code>N</code> home replicas. Until <code>Node 4</code> replays its hint to <code>Node 2</code>, a read quorum on home nodes may not intersect <code>Node 4</code>.',
    },
    {
      q: 'Two Meridian Pay servers update Merchant <code>A</code>’s risk flags concurrently. Why can Last-Write-Wins (<code>LWW</code>) lose one flag while a version vector avoids silent data loss?',
      options: [
        'LWW keeps both values as siblings forever, while version vectors pick the earliest NTP stamp',
        'LWW discards any update with a smaller wall-clock stamp, while version vectors keep siblings',
        'LWW locks every replica synchronously across regions, while version vectors skip coordination',
        'LWW merges sets automatically using CRDTs, while version vectors require manual SQL joins',
      ],
      answer: 1,
      why: 'Under NTP clock skew, a genuinely newer write can carry an earlier timestamp and get silently dropped by LWW. Version vectors track causal history per replica, preserving concurrent edits as siblings for clean app or CRDT merges.',
    },
    {
      q: 'Even with strict <code>W = 2, R = 2, N = 3</code>, Reader 1 observes a newly written risk score <code>v2</code> while Reader 2 starts right afterward and sees older <code>v1</code>. Why did linearizability fail?',
      options: [
        'Reader 2 queried only R = 1 replica because strict quorums automatically downgrade on load',
        'W + R > N quorums use wall clocks that always reverse time whenever NTP drifts by a millisecond',
        'An in-flight write reached one replica and Reader 1 returned v2 without sync repair first',
        'Version vectors delete intermediate states whenever two readers query overlapping replica sets',
      ],
      answer: 2,
      why: 'During an in-flight partial write, Reader 1 can see <code>v2</code> on <code>Node 1</code> and <code>v1</code> on <code>Node 2</code>. Unless Reader 1 writes <code>v2</code> back to quorum synchronously before returning, Reader 2 on <code>{N2, N3}</code> can read older <code>v1</code>.',
    },
  ],
  steps: [
    {
      short: 'No leader',
      chapter: 'setup',
      title: 'Clients write directly to all N replicas with no leader',
      body: [
        'Meridian Pay stores fast merchant fraud-risk counters across three replicas (<code>N = 3</code>).',
        'Using Dynamo-style <span class="term">leaderless replication</span>, clients send writes directly to a key’s replicas instead of through a single leader.',
        'Configured with <code>W = 2</code> and <code>R = 2</code>, writes like <code>A1</code> fan out to all three nodes without a leader bottleneck or election stall.',
      ],
      callout: {
        kind: 'tip',
        text: 'Unlike Raft, no primary serializes writes. Any reachable replica accepts updates for Merchant <code>A</code> directly.',
      },
      metrics: { wPlusR: 4, lost: 0, repairs: 0, avail: 100 },
      scene: scene(
        {
          api: api({ sub: 'writes A1 (W=2)' }),
          info: info('Leaderless ring (N = 3)', [
            '+ No leader or election stall',
            '+ Writes fan out to all 3',
            '+ Quorum config: W=2, R=2',
            '# All 3 hold counter A1',
          ]),
          ring: ring(),
          n1: n1({ tags: [tag('has A1', 'green')] }),
          n1Log: n1Log(1, ['A1']),
          n2: n2({ tags: [tag('has A1', 'green')] }),
          n2Log: n2Log(1, ['A1']),
          n3: n3({ tags: [tag('has A1', 'green')] }),
          n3Log: n3Log(1, ['A1']),
          right: rightPanel('No single bottleneck', [
            '> N = 3 home replicas',
            '> W = 2 write acks',
            '> R = 2 read replies',
            '# Any node takes writes',
          ]),
        },
        {
          w1: wToN1({ label: 'write A1', tone: 'orange' }),
          w2: wToN2({ tone: 'orange' }),
          w3: wToN3({ tone: 'orange' }),
        },
        [
          { path: ['w1'], kind: 'sql', keys: ['A'], bounce: true, back: 'ack', rate: 0.9 },
          { path: ['w2'], kind: 'sql', keys: ['A'], bounce: true, back: 'ack', rate: 0.9 },
          { path: ['w3'], kind: 'sql', keys: ['A'], bounce: true, back: 'ack', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Strict quorum',
      chapter: 'technique',
      title: 'Strict quorum overlap W + R > N guarantees fresh reads',
      body: [
        'Payment API writes <code>A2</code> to <code>W = 2</code> replicas (<code>Node 1</code> and <code>Node 2</code>) while slower <code>Node 3</code> still holds <code>A1</code>.',
        'Fraud Reader queries <code>R = 2</code> replicas (<code>Node 2</code> and <code>Node 3</code>) and compares their versions.',
        'Because <code>W + R = 4 &gt; 3</code>, the write and read sets overlap at <code>Node 2</code>, returning newest <code>A2</code>.',
      ],
      callout: {
        kind: 'insight',
        text: 'Pigeonhole math: any 2 write replicas and any 2 read replicas out of 3 share at least <code>4 − 3 = 1</code> overlapping node.',
      },
      changes: [
        '+ Fraud Reader queries R = 2 replicas',
        '+ Quorum intersection panel',
        '− No single bottleneck panel',
        '~ Node 1 and Node 2 append A2 while Node 3 stays at A1',
      ],
      metrics: { wPlusR: 4, lost: 0, repairs: 0, avail: 100 },
      scene: scene(
        {
          api: api({ sub: 'writes A2 (W=2)' }),
          reader: reader({ sub: 'reads R=2 -> A2', tags: [tag('gets A2', 'green')] }),
          info: info('Strict quorum (W+R > N)', [
            '+ Write W=2: N1 & N2 ack A2',
            '! Slow N3 holds A1 only',
            '+ Read R=2: N2 & N3 reply',
            '+ Overlap at N2 returns A2',
          ]),
          ring: ring(),
          n1: n1({ tags: [tag('acked A2', 'green')] }),
          n1Log: n1Log(2, ['A1', 'A2'], { cells: { 1: 'hot' } }),
          n2: n2({ tags: [tag('overlap · A2', 'green')] }),
          n2Log: n2Log(2, ['A1', 'A2'], { cells: { 1: 'hot' } }),
          n3: n3({ tags: [tag('stale · A1', 'amber')] }),
          n3Log: n3Log(1, ['A1']),
          quorumPanel: rightPanel('Quorum intersection', [
            '> N = 3, W = 2, R = 2',
            '+ W + R = 4 > 3',
            '+ Overlap >= 1 replica',
            '# N2 bridges write & read',
          ]),
        },
        {
          w1: wToN1({ label: 'write A2', tone: 'green' }),
          w2: wToN2({ tone: 'green', mid: 0.72 }),
          r2: link('reader', 'n2', { fromSide: 'r', fromShift: -10, toSide: 'l', toShift: 12, mid: 0.40, tone: 'violet' }),
          r3: link('reader', 'n3', { label: 'read R=2', fromSide: 'r', fromShift: 10, toSide: 'l', toShift: 0, mid: 0.48, labelAt: 0.50, tone: 'violet' }),
        },
        [
          { path: ['w1'], kind: 'sql', keys: ['A'], bounce: true, back: 'ack', rate: 0.9 },
          { path: ['w2'], kind: 'sql', keys: ['A'], bounce: true, back: 'ack', rate: 0.9 },
          { path: ['r2'], kind: 'query', bounce: true, back: 'ack', rate: 1.0 },
          { path: ['r3'], kind: 'query', bounce: true, back: 'ack', rate: 1.0 },
        ],
      ),
    },
    {
      short: 'Stale read',
      chapter: 'problem',
      title: 'Lowering W + R <= N causes silent stale reads',
      body: [
        'For maximum speed, Meridian Pay drops settings to <code>W = 1</code> and <code>R = 1</code>, leaving <code>W + R = 2 &lt;= 3</code>.',
        'Payment API writes <code>A3</code> to <code>Node 1</code> alone and returns immediately at <code>100%</code> availability.',
        'Fraud Reader queries <code>R = 1</code> on <code>Node 3</code>, hits zero overlap with the write set, and receives stale <code>A1</code>.',
      ],
      callout: {
        kind: 'warn',
        text: 'Whenever <code>W + R &lt;= N</code>, write and read subsets can be completely disjoint, exposing stale records silently.',
      },
      changes: [
        '+ Zero quorum overlap panel',
        '− Quorum intersection panel',
        '~ Quorum W+R 4 → 2 (W=1, R=1)',
        '~ Node 1 writes A3 alone while Reader hits Node 3',
      ],
      metrics: { wPlusR: { v: 2, tone: 'bad' }, lost: 0, repairs: 0, avail: 100 },
      scene: scene(
        {
          api: api({ sub: 'writes A3 (W=1)' }),
          reader: reader({ sub: 'reads R=1 -> A1!', tags: [tag('stale A1!', 'red')] }),
          info: info('Stale read (W + R <= N)', [
            '! W=1 writes N1 only (A3)',
            '! R=1 reads N3 only (A1)',
            '! W + R = 2 <= 3 (disjoint)',
            '# Fast, yet returns stale A1',
          ]),
          ring: ring(),
          n1: n1({ tags: [tag('has A3', 'green')] }),
          n1Log: n1Log(3, ['A1', 'A2', 'A3'], { cells: { 2: 'hot' } }),
          n2: n2({ tags: [tag('lags at A2', 'amber')] }),
          n2Log: n2Log(2, ['A1', 'A2']),
          n3: n3({ tags: [tag('stale · A1', 'red')] }),
          n3Log: n3Log(1, ['A1'], { cells: { 0: 'hot' } }),
          stalePanel: rightPanel('Zero quorum overlap', [
            '! W = 1 -> {N1}',
            '! R = 1 -> {N3}',
            '! {N1} & {N3}: empty',
            '! Reader misses A2 & A3',
          ]),
        },
        {
          w1: wToN1({ label: 'write A3', tone: 'orange' }),
          r3: link('reader', 'n3', { label: 'stale R=1', fromSide: 'r', toSide: 'l', mid: 0.48, labelAt: 0.35, tone: 'red' }),
        },
        [
          { path: ['w1'], kind: 'sql', keys: ['A'], bounce: true, back: 'ack', rate: 1.0 },
          { path: ['r3'], kind: 'query', bounce: true, back: 'abort', rate: 1.0 },
        ],
      ),
    },
    {
      short: 'Read repair',
      chapter: 'solution',
      title: 'Read repair and Merkle anti-entropy sync stale replicas',
      body: [
        'Meridian Pay restores <code>W = 2</code> and <code>R = 2</code> and uses two convergence paths.',
        'During <span class="term">read repair</span>, a coordinator querying multiple replicas detects stale copies and pushes the newest value back to lagging nodes.',
        'Here the coordinator reads <code>Node 1</code> and <code>Node 3</code>, returns <code>A3</code>, and pushes missing <code>A2</code> and <code>A3</code> to <code>Node 3</code>.',
        'For unread cold keys, background <span class="term">anti-entropy</span> exchanges Merkle hash trees between replicas to locate and sync stale key ranges. That catches <code>Node 2</code> up to <code>A3</code>.',
      ],
      callout: {
        kind: 'tip',
        text: 'Read repair fixes hot keys during normal traffic, while Merkle trees detect cold-key drift with compact branch hashes.',
      },
      changes: [
        '+ Anti-Entropy worker (Merkle tree sync)',
        '+ Merkle tree comparison panel',
        '− Zero quorum overlap panel',
        '~ Quorum W+R 2 → 4 (W=2, R=2)',
        '~ Node 2 and Node 3 catch up to A3',
        '~ Read repairs 0 → 2',
      ],
      metrics: { wPlusR: 4, lost: 0, repairs: 2, avail: 100 },
      scene: scene(
        {
          api: api({ state: 'dim', sub: 'next write: W=2' }),
          reader: reader({ sub: 'coord R=2 -> repair', tags: [tag('repairs N3', 'teal')] }),
          info: info('Two convergence paths', [
            '+ Read repair: hot keys',
            '+ Coord pushes A2,A3 -> N3',
            '+ Anti-entropy: background',
            '+ Merkle trees fix cold keys',
          ]),
          ring: ring(),
          n1: n1({ tags: [tag('has A3', 'green')] }),
          n1Log: n1Log(3, ['A1', 'A2', 'A3']),
          n2: n2({ tags: [tag('Merkle synced', 'teal')] }),
          n2Log: n2Log(3, ['A1', 'A2', 'A3'], { cells: { 2: 'hot' } }),
          n3: n3({ tags: [tag('repaired A3', 'teal')] }),
          n3Log: n3Log(3, ['A1', 'A2', 'A3'], { cells: { '1-2': 'hot' } }),
          merkle: box(708, 174, 'Anti-Entropy', { icon: 'gear', tone: 'teal', w: 160, sub: 'Merkle tree sync' }),
          merklePanel: panel(696, 356, 'Merkle tree comparison', [
            '! Root hash N1 != N2',
            '> Walk tree branches',
            '+ Sync cold keys -> N2',
            '# Runs in background',
          ], { w: 196 }),
        },
        {
          r1: link('reader', 'n1', { label: 'read R=2', fromSide: 'r', fromShift: -10, toSide: 'l', toShift: 8, mid: 0.42, tone: 'violet' }),
          r3: link('reader', 'n3', { label: 'read repair', fromSide: 'r', fromShift: 10, toSide: 'l', toShift: 0, mid: 0.42, tone: 'teal', heads: 'both' }),
          m1: link('n1Log', 'merkle', { label: 'hash', fromSide: 'r', toSide: 'l', toShift: -10, mid: 0.5, labelAt: 0.42, tone: 'teal' }),
          m2: link('merkle', 'n2Log', { label: 'sync', fromSide: 'l', fromShift: 10, toSide: 'r', mid: 0.5, labelAt: 0.58, tone: 'teal', style: 'dashed' }),
        },
        [
          { path: ['r1'], kind: 'query', bounce: true, back: 'ack', rate: 0.9 },
          { path: ['r3'], kind: 'repl', keys: ['A'], rate: 1.0 },
          { path: ['m1', 'm2'], kind: 'repl', keys: ['C'], rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Node outage',
      chapter: 'problem',
      title: 'Strict quorum rejects writes when home nodes go unreachable',
      body: [
        'A zone split isolates <code>Node 2</code> and <code>Node 3</code> from Payment API, leaving only <code>Node 1</code> reachable.',
        'Under strict <code>W = 2</code>, every update must reach two home replicas before returning success.',
        'With only one home replica reachable, writes for this key group fail and write availability drops to <code>0%</code>.',
      ],
      callout: {
        kind: 'warn',
        text: 'Strict quorums choose consistency over uptime: losing two of three home replicas halts writes immediately.',
      },
      changes: [
        '+ Strict quorum (W = 2) panel',
        '− Anti-Entropy worker and Merkle tree comparison panel',
        '~ Node 2 and Node 3 unreachable from Payment API',
        '~ Write availability 100 → 0%',
      ],
      metrics: { wPlusR: 4, lost: 0, repairs: 2, avail: { v: 0, tone: 'bad' } },
      scene: scene(
        {
          api: api({ sub: 'write A4 -> 503!', tags: [tag('0% avail (1<2)', 'red')] }),
          reader: reader({ state: 'dim', sub: 'paused' }),
          info: info('Strict W = 2 fails on split', [
            '+ N1 reachable (1 of 3)',
            '! N2 & N3 unreachable',
            '! Strict W = 2 needs 2 acks',
            '! Write A4 fails (0% avail)',
          ]),
          ring: ring(),
          n1: n1({ tags: [tag('1 of 3 only', 'amber')] }),
          n1Log: n1Log(3, ['A1', 'A2', 'A3']),
          n2: n2({ state: 'down', tone: 'red', sub: 'AZ-b · split', tags: [tag('unreachable', 'red')] }),
          n2Log: n2Log(3, ['A1', 'A2', 'A3'], { state: 'down' }),
          n3: n3({ state: 'down', tone: 'red', sub: 'AZ-c · split', tags: [tag('unreachable', 'red')] }),
          n3Log: n3Log(3, ['A1', 'A2', 'A3'], { state: 'down' }),
          failPanel: rightPanel('Strict quorum (W = 2)', [
            '+ Reachable home: 1 (N1)',
            '! Needed for W = 2: 2',
            '! 1 < 2 -> reject write A4',
            '# Avail drops 100 -> 0%',
          ]),
        },
        {
          w1: wToN1({ label: '1 ack only', tone: 'amber' }),
          w2: wToN2({ label: 'blocked', style: 'fail', mid: 0.44, labelAt: 0.66 }),
          w3: wToN3({ style: 'fail', mid: 0.80 }),
        },
        [
          { path: ['w1'], kind: 'sql', keys: ['A'], bounce: true, back: 'abort', rate: 0.8 },
          { path: ['w2'], kind: 'fail', rate: 0.8 },
          { path: ['w3'], kind: 'fail', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Sloppy quorum',
      chapter: 'tradeoff',
      title: 'Sloppy quorum and hinted handoff preserve write availability',
      body: [
        'To keep writes flowing during outages, Dynamo-style clusters allow a <span class="term">sloppy quorum</span>: accepting <code>W</code> write acknowledgments on reachable stand-in nodes outside the key’s home ring.',
        'With <span class="term">hinted handoff</span>, a stand-in node stores the write with a replay hint and forwards it once the home replica returns. Here <code>Node 4</code> holds <code>A4</code> with a hint targeting <code>Node 2</code>.',
        'Write availability rebounds to <code>100%</code>, though strict <code>W + R &gt; N</code> read freshness is lost while partitioned.',
      ],
      callout: {
        kind: 'warn',
        text: 'A sloppy quorum trades read recency for write uptime: readers querying returning home nodes can miss <code>A4</code> until hints replay.',
      },
      changes: [
        '+ Stand-in zone with Node 4',
        '− Strict quorum (W = 2) panel',
        '~ Node 1 and Stand-in Node 4 accept A4',
        '~ Write availability 0 → 100%',
      ],
      metrics: { wPlusR: { v: 4, tone: 'warn' }, lost: 0, repairs: 2, avail: 100 },
      scene: scene(
        {
          api: api({ sub: 'writes A4 -> OK', tags: [tag('sloppy W=2', 'amber')] }),
          reader: reader({ state: 'dim', sub: 'misses N4!', tags: [tag('stale until sync', 'amber')] }),
          info: info('Sloppy + hinted handoff', [
            '+ N1 + Stand-in N4 -> W=2 ok',
            '+ N4 stores hint -> replay N2',
            '! Home reads may miss A4',
            '# Trades overlap for 100% HA',
          ]),
          ring: ring(),
          n1: n1({ tags: [tag('has A4', 'green')] }),
          n1Log: n1Log(4, ['A1', 'A2', 'A3', 'A4'], { cells: { 3: 'hot' } }),
          n2: n2({ state: 'down', tone: 'red', sub: 'AZ-b · split', tags: [tag('unreachable', 'red')] }),
          n2Log: n2Log(3, ['A1', 'A2', 'A3'], { state: 'down' }),
          n3: n3({ state: 'down', tone: 'red', sub: 'AZ-c · split', tags: [tag('unreachable', 'red')] }),
          n3Log: n3Log(3, ['A1', 'A2', 'A3'], { state: 'down' }),
          z4: zone(708, 212, 176, 212, 'Stand-in', { tone: 'amber', sub: 'sloppy W=2' }),
          n4: box(708, 166, 'Node 4', { icon: 'db', tone: 'violet', w: 148, sub: 'stand-in · hint' }),
          n4Log: log(708, 254, 'hints', {
            slots: 3,
            to: 1,
            keys: ['A4'],
            offsets: false,
            labelAt: 'top',
            tone: 'amber',
            marks: [mark(1, '→ N2', 'amber', 'bottom')],
          }),
        },
        {
          w1: wToN1({ label: 'write A4', tone: 'green' }),
          w4: link('api', 'n4', { label: 'sloppy W=2', fromSide: 'r', fromShift: 10, toSide: 'l', mid: 0.14, labelAt: 0.56, tone: 'amber' }),
          handoff: link('n4Log', 'n2Log', { label: 'handoff', fromSide: 'l', toSide: 'r', style: 'dashed', tone: 'amber' }),
        },
        [
          { path: ['w1'], kind: 'sql', keys: ['A'], bounce: true, back: 'ack', rate: 0.9 },
          { path: ['w4'], kind: 'meta', keys: ['A'], bounce: true, back: 'ack', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Clock skew',
      chapter: 'problem',
      title: 'Clock-skew Last-Write-Wins silently drops newer writes',
      body: [
        'Two app servers update Merchant <code>A</code>’s risk flags concurrently while Cassandra resolves conflicts via Last-Write-Wins (<code>LWW</code>) timestamps.',
        'Server 1 writes flag <code>F1</code> stamped <code>12:00:01.200</code>.',
        'Server 2 writes <code>F2</code> later in real time, yet its NTP clock lags <code>200 ms</code> (illustrative) at <code>12:00:01.050</code>, so replicas discard <code>F2</code> silently.',
      ],
      callout: {
        kind: 'warn',
        text: 'Wall-clock timestamps cannot order concurrent events across servers. Under LWW, lagging NTP clocks silently lose newer writes.',
      },
      changes: [
        '+ Server 2 · Fraud updating Merchant A concurrently',
        '+ LWW clock-skew trap panel',
        '− Fraud Reader, Stand-in zone, Node 4, and hints log',
        '~ Node 2 and Node 3 back online',
        '~ Replicas keep F1 and discard F2',
        '~ Lost updates 0 → 1',
      ],
      metrics: { wPlusR: 4, lost: { v: 1, tone: 'bad' }, repairs: 2, avail: 100 },
      scene: scene(
        {
          api: api({ y: 92, label: 'Server 1 · Pay', sub: 'F1 @ .200 (early)' }),
          api2: api2({ sub: 'F2 @ .050 (-200ms)', tags: [tag('F2 dropped!', 'red')] }),
          info: info('LWW drops newer write', [
            '+ S1 writes F1: 12:00:01.200',
            '! S2 writes F2 later: .050',
            '! .050 < .200 -> F2 dropped',
            '# 1 concurrent update lost!',
          ]),
          ring: ring(),
          n1: n1({ tags: [tag('keeps F1 only', 'red')] }),
          n1Log: n1Log(2, ['F1', 'F2'], { cells: { 1: 'abort' } }),
          n2: n2({ tags: [tag('keeps F1 only', 'red')] }),
          n2Log: n2Log(2, ['F1', 'F2'], { cells: { 1: 'abort' } }),
          n3: n3({ tags: [tag('keeps F1 only', 'red')] }),
          n3Log: n3Log(2, ['F1', 'F2'], { cells: { 1: 'abort' } }),
          lwwPanel: rightPanel('LWW clock-skew trap', [
            '  F1 ts: 12:00:01.200',
            '! F2 ts: 12:00:01.050',
            '! NTP skew: -200 ms',
            '! Winner: F1 (F2 lost!)',
          ]),
        },
        {
          w1: wToN1({ label: 'F1 @ .200', tone: 'orange' }),
          w2: wToN2({ tone: 'orange', mid: 0.72 }),
          s2n2: link('api2', 'n2', { fromSide: 'r', fromShift: -8, toSide: 'l', toShift: 10, mid: 0.42, style: 'dashed', tone: 'red' }),
          s2n3: link('api2', 'n3', { label: 'F2 @ .050', fromSide: 'r', fromShift: 8, toSide: 'l', mid: 0.42, labelAt: 0.52, style: 'dashed', tone: 'red' }),
        },
        [
          { path: ['w1'], kind: 'sql', keys: ['F'], bounce: true, back: 'ack', rate: 0.9 },
          { path: ['s2n2'], kind: 'abort', keys: ['F'], bounce: true, back: 'ack', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Version vec',
      chapter: 'solution',
      title: 'Version vectors keep concurrent updates as mergeable siblings',
      body: [
        'A <span class="term">version vector</span> replaces wall clocks with per-replica logical counters (such as <code>[N1:1, N2:1]</code>) to track causal history and detect concurrent writes.',
        'Because neither <code>F1</code> (<code>[N1:1]</code>) nor <code>F2</code> (<code>[N2:1]</code>) precedes the other, replicas keep both edits as concurrent siblings.',
        'The application merges both flags on read, or uses conflict-free replicated data types (<b>CRDTs</b>) to merge automatically with zero lost updates.',
      ],
      callout: {
        kind: 'insight',
        text: 'Logical causality replaces fragile NTP clocks: concurrent edits stay visible as siblings until merged cleanly.',
      },
      changes: [
        '+ Version vector merge panel',
        '− LWW clock-skew trap panel',
        '~ Replicas retain both F1 [N1:1] and F2 [N2:1] as siblings',
        '~ Lost updates 1 → 0',
      ],
      metrics: { wPlusR: 4, lost: 0, repairs: 2, avail: 100 },
      scene: scene(
        {
          api: api({ y: 92, label: 'Server 1 · Pay', sub: 'F1 -> [N1:1]' }),
          api2: api2({ sub: 'F2 -> [N2:1]', tags: [tag('both kept!', 'green')] }),
          info: info('Version vectors (logical)', [
            '+ F1 carries [N1:1]',
            '+ F2 carries [N2:1]',
            '+ Neither dominates -> siblings',
            '+ App / CRDT merges both',
          ]),
          ring: ring(),
          n1: n1({ tags: [tag('F1 + F2 kept', 'green')] }),
          n1Log: n1Log(2, ['F1', 'F2'], { cells: { 0: 'hot', 1: 'hot' } }),
          n2: n2({ tags: [tag('F1 + F2 kept', 'green')] }),
          n2Log: n2Log(2, ['F1', 'F2'], { cells: { 0: 'hot', 1: 'hot' } }),
          n3: n3({ tags: [tag('F1 + F2 kept', 'green')] }),
          n3Log: n3Log(2, ['F1', 'F2'], { cells: { 0: 'hot', 1: 'hot' } }),
          vvPanel: rightPanel('Version vector merge', [
            '+ F1: [N1:1]  velocity',
            '+ F2: [N2:1]  dev_ban',
            '> Concurrent -> siblings',
            '+ Merge: {vel, dev_ban}',
          ]),
        },
        {
          w1: wToN1({ label: '[N1:1]', tone: 'green' }),
          w2: wToN2({ tone: 'green', mid: 0.72 }),
          s2n2: link('api2', 'n2', { fromSide: 'r', fromShift: -8, toSide: 'l', toShift: 10, mid: 0.42, tone: 'blue' }),
          s2n3: link('api2', 'n3', { label: '[N2:1]', fromSide: 'r', fromShift: 8, toSide: 'l', mid: 0.42, labelAt: 0.52, tone: 'blue' }),
        },
        [
          { path: ['w1'], kind: 'meta', keys: ['F'], bounce: true, back: 'ack', rate: 0.9 },
          { path: ['s2n2'], kind: 'meta', keys: ['F'], bounce: true, back: 'ack', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Linearizable?',
      chapter: 'tradeoff',
      title: 'Even W + R > N quorums do not guarantee linearizability',
      body: [
        'Suppose Payment API starts writing <code>v2</code>: it lands on <code>Node 1</code> while <code>Node 2</code> and <code>Node 3</code> still hold <code>v1</code>.',
        'Reader 1 queries <code>{N1, N2}</code>, sees <code>v2</code>, and returns immediately without synchronous read repair.',
        'Reader 2 starts right afterward, queries <code>{N2, N3}</code>, and gets older <code>v1</code>, breaking real-time linearizability.',
      ],
      callout: {
        kind: 'warn',
        text: 'For linearizable reads, readers must complete synchronous read repair across a quorum before replying; multi-key transactions still require consensus.',
      },
      changes: [
        '+ Reader 1 and Reader 2 query overlapping quorums mid-write',
        '+ Why W+R>N != linear panel',
        '− Server 2 · Fraud and Version vector merge panel',
        '~ Replicas show partial write v2 on Node 1 only',
      ],
      metrics: { wPlusR: 4, lost: 0, repairs: 2, avail: 100 },
      scene: scene(
        {
          api: api({ y: 66, sub: 'writing v2 (in flight)' }),
          reader: reader({ y: 178, label: 'Reader 1', sub: 't1: {N1,N2} -> v2', tags: [tag('sees v2', 'green')] }),
          reader2: reader2({ tags: [tag('sees old v1!', 'red')] }),
          info: info('In-flight write anomaly', [
            '> R1 at t1 sees v2 ({N1,N2})',
            '! R2 at t2 sees v1 ({N2,N3})',
            '# Time went backward: v2 -> v1',
          ], { y: 434 }),
          ring: ring(),
          n1: n1({ tags: [tag('has v2', 'green')] }),
          n1Log: n1Log(2, ['v1', 'v2'], { cells: { 1: 'hot' } }),
          n2: n2({ tags: [tag('still v1', 'amber')] }),
          n2Log: n2Log(1, ['v1']),
          n3: n3({ tags: [tag('still v1', 'amber')] }),
          n3Log: n3Log(1, ['v1']),
          linPanel: rightPanel('Why W+R>N != linear', [
            '! Partial write in flight',
            '! R1 returns v2 pre-repair',
            '! R2 after R1 reads v1',
            '+ Sync repair before reply',
            '# Still no multi-key txns',
          ]),
        },
        {
          w1: link('api', 'n1', { label: 'landed v2', fromSide: 'r', toSide: 'l', toShift: -8, mid: 0.56, labelAt: 0.36, tone: 'green' }),
          r1a: link('reader', 'n1', { label: 't1: {N1,N2}', fromSide: 'r', fromShift: -10, toSide: 'l', toShift: 12, mid: 0.42, labelAt: 0.48, tone: 'green' }),
          r1b: link('reader', 'n2', { fromSide: 'r', fromShift: 10, toSide: 'l', toShift: -10, mid: 0.50, tone: 'green' }),
          r2a: link('reader2', 'n2', { fromSide: 'r', fromShift: -10, toSide: 'l', toShift: 12, mid: 0.66, tone: 'red' }),
          r2b: link('reader2', 'n3', { label: 't2: {N2,N3}', fromSide: 'r', fromShift: 10, toSide: 'l', toShift: 0, mid: 0.66, labelAt: 0.50, tone: 'red' }),
        },
        [
          { path: ['w1'], kind: 'sql', keys: ['A'], rate: 0.6 },
          { path: ['r1a'], kind: 'query', bounce: true, back: 'ack', rate: 0.9 },
          { path: ['r2a'], kind: 'query', bounce: true, back: 'abort', rate: 0.9 },
          { path: ['r2b'], kind: 'query', bounce: true, back: 'abort', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Where it fits',
      chapter: 'technique',
      title: 'Use leaderless quorums for high-uptime state, never money ledgers',
      body: [
        'At Meridian Pay, leaderless quorums power high-availability fraud signals, rate limits, and session caches where CRDT merges work cleanly.',
        'Multi-row double-entry money transfers and strict account balances stay on Raft-backed distributed SQL or single-primary PostgreSQL.',
        'Matching each table to its guarantees keeps checkouts resilient during outages without risking silent overdrafts.',
      ],
      callout: {
        kind: 'insight',
        text: 'Pick leaderless AP rings for single-key uptime and convergent counters; keep double-entry balances on CP consensus.',
      },
      changes: [
        '+ Leaderless Quorum Tier (AP) and Consensus / SQL Tier (CP) zones',
        '+ Where leaderless wins and Where consensus is mandatory panels',
        '− Payment API, Reader 1, Reader 2, and In-flight write anomaly panel',
        '− Home Ring, Node 1, Node 2, Node 3, and kv store logs',
        '− Why W+R>N != linear panel',
      ],
      metrics: { wPlusR: 4, lost: 0, repairs: 2, avail: 100 },
      scene: finalScene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Leaderless replication and quorums: what to remember',
      body: [
        '<ul class="takeaways">' +
          '<li><b>No single leader:</b> clients write directly to all <code>N</code> replicas; strict <code>W + R &gt; N</code> ensures overlapping reads see new data.</li> ' +
          '<li><b>Dual convergence:</b> read repair heals hot keys on read, while anti-entropy Merkle trees fix cold keys in the background.</li> ' +
          '<li><b>Sloppy quorums &amp; hinted handoff:</b> stand-in nodes keep write availability high during partitions while temporarily trading overlap.</li> ' +
          '<li><b>Clocks vs causality:</b> wall-clock LWW drops writes under NTP skew, whereas version vectors and CRDTs keep concurrent edits.</li> ' +
          '<li><b>Consistency limits:</b> even <code>W + R &gt; N</code> needs sync read repair for linearizability, so keep ledgers on consensus.</li>' +
          '</ul>',
      ],
      callout: {
        kind: 'next',
        text: 'Next up: <b>2PC, Distributed SQL &amp; Sagas</b>. Achieving atomic multi-shard and cross-service transactions without losing consistency.',
      },
      metrics: { wPlusR: 4, lost: 0, repairs: 2, avail: 100 },
      scene: finalScene,
    },
  ],
};
