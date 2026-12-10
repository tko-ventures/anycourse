import { box, log, zone, panel, link, tag, mark, scene } from '../../../engine/kit.js';

// Shared Meridian Pay cast (icons & tones fixed per notes/databases/plan.md).
const reader = (o = {}) =>
  box(88, 56, o.label ?? 'Reader', { icon: 'users', tone: 'slate', sub: 'SELECT balance', w: 150, ...o });
const payments = (o = {}) =>
  box(88, 204, 'Payment API', { icon: 'card', tone: 'orange', sub: 'writes ledger', w: 150, ...o });

const z1 = (o = {}) => zone(524, 112, 266, 200, 'Node 1 · AZ-a', { tone: 'violet', ...o });
const n1 = (o = {}) => box(524, 68, 'Node 1', { icon: 'db', tone: 'violet', w: 156, ...o });
const n1Log = (to, keys, o = {}) => log(536, 168, 'WAL', { slots: 5, to, keys, tone: 'orange', ...o });

const z2 = (o = {}) => zone(380, 380, 244, 192, 'Node 2 · AZ-b', { tone: 'violet', ...o });
const n2 = (o = {}) => box(380, 340, 'Node 2', { icon: 'db', tone: 'violet', w: 156, ...o });
const n2Log = (to, keys, o = {}) => log(392, 438, 'WAL', { slots: 5, to, keys, tone: 'orange', ...o });

const z3 = (o = {}) => zone(668, 380, 244, 192, 'Node 3 · AZ-c', { tone: 'violet', ...o });
const n3 = (o = {}) => box(668, 340, 'Node 3', { icon: 'db', tone: 'violet', w: 156, ...o });
const n3Log = (to, keys, o = {}) => log(680, 438, 'WAL', { slots: 5, to, keys, tone: 'orange', ...o });

const majZone = (o = {}) =>
  zone(524, 370, 548, 232, 'Majority Partition · 2 of 3', { tone: 'blue', ...o });

const info = (title, lines, o = {}) => panel(122, 424, title, lines, { w: 222, ...o });

// Common links routed clear of boxes, tags, and WAL logs.
const p2n1 = (o = {}) =>
  link('payments', 'n1', { fromSide: 'r', toSide: 'l', toShift: -12, mid: 0.36, labelAt: 0.74, ...o });
const p2n2 = (o = {}) =>
  link('payments', 'n2', { fromSide: 'r', toSide: 'l', toShift: -12, mid: 0.48, labelAt: 0.20, ...o });
const r2n1 = (o = {}) =>
  link('reader', 'n1', { fromSide: 'r', toSide: 'l', toShift: -12, labelAt: 0.42, ...o });

const l12 = (o = {}) =>
  link('n1', 'n2', { fromSide: 'l', fromShift: 14, toSide: 't', labelAt: 0.73, ...o });
const l13 = (o = {}) =>
  link('n1', 'n3', { fromSide: 'r', fromShift: 14, toSide: 't', labelAt: 0.73, ...o });
const l21 = (o = {}) =>
  link('n2', 'n1', { fromSide: 't', toSide: 'l', toShift: 14, labelAt: 0.27, ...o });
const l23 = (o = {}) =>
  link('n2', 'n3', { fromSide: 'r', toSide: 'l', ...o });

const step10Scene = scene(
  {
    z3n: zone(140, 178, 240, 324, '3 Nodes · Odd (Good)', { tone: 'green', sub: 'quorum 2' }),
    s3log: log(140, 102, '3 voters', {
      slots: 3,
      to: 3,
      keys: ['N1', 'N2', 'N3'],
      cells: { 2: 'abort' },
      offsets: false,
      labelAt: 'top',
      marks: [mark(2, '2 up ≥ 2', 'green')],
    }),
    s3box: box(140, 246, '3 Nodes', {
      icon: 'db',
      tone: 'green',
      w: 172,
      sub: 'floor(3/2) + 1 = 2',
      tags: [tag('1 fault · 2 acks', 'green')],
    }),

    z4n: zone(400, 178, 240, 324, '4 Nodes · Even (Trap)', { tone: 'amber', sub: 'quorum 3' }),
    s4log: log(400, 102, '4 voters', {
      slots: 4,
      to: 4,
      keys: ['N1', 'N2', 'N3', 'N4'],
      cells: { '2-3': 'abort' },
      offsets: false,
      labelAt: 'top',
      marks: [mark(2, '2 up < 3!', 'red')],
    }),
    s4box: box(400, 246, '4 Nodes', {
      icon: 'db',
      tone: 'amber',
      w: 172,
      sub: 'floor(4/2) + 1 = 3',
      tags: [tag('still 1 fault · 3 acks', 'red')],
    }),

    z5n: zone(660, 178, 240, 324, '5 Nodes · Odd (HA)', { tone: 'violet', sub: 'quorum 3' }),
    s5log: log(660, 102, '5 voters', {
      slots: 5,
      to: 5,
      keys: ['N1', 'N2', 'N3', 'N4', 'N5'],
      cells: { '3-4': 'abort' },
      offsets: false,
      labelAt: 'top',
      marks: [mark(3, '3 up ≥ 3', 'green')],
    }),
    s5box: box(660, 246, '5 Nodes', {
      icon: 'db',
      tone: 'violet',
      w: 172,
      sub: 'floor(5/2) + 1 = 3',
      tags: [tag('2 faults · 3 acks', 'green')],
    }),

    sizePanel: panel(208, 424, 'Why 3 or 5 nodes, never 4', [
      '+ 3 nodes: quorum 2 -> 1 failure',
      '! 4 nodes: quorum 3 -> STILL 1!',
      '+ 5 nodes: quorum 3 -> 2 failures',
    ], { w: 376 }),
    wanPanel: panel(596, 424, 'Cross-region WAN quorum cost', [
      '> Every write waits on majority RTT',
      '! Cross-WAN quorum: +40–100 ms/tx',
      '# Keep voters in nearby AZs',
    ], { w: 368 }),
  },
  {
    l3n: link('s3log', 's3box', { label: '2/3 ok', fromSide: 'b', toSide: 't', tone: 'green' }),
    l4n: link('s4log', 's4box', { label: '2 < 3 stall', fromSide: 'b', toSide: 't', style: 'fail' }),
    l5n: link('s5log', 's5box', { label: '3/5 ok', fromSide: 'b', toSide: 't', tone: 'violet' }),
  },
  [
    { path: ['l3n'], kind: 'ack', rate: 1.0 },
    { path: ['l4n'], kind: 'fail', rate: 0.9 },
    { path: ['l5n'], kind: 'ack', rate: 1.0 },
  ],
);

export default {
  id: 'consensus-raft',
  title: 'Leader Election & Consensus with Raft',
  summary: 'How Raft uses terms, randomized elections, and majority quorums to keep replicated logs consistent.',
  minutes: 11,
  level: 'advanced',
  checks: { ignore: ['continuity@step 9'] },
  metrics: [
    { key: 'term', label: 'Term' },
    { key: 'quorum', label: 'Quorum' },
    { key: 'leaders', label: 'Active leaders' },
    { key: 'commitIdx', label: 'Committed index' },
  ],
  legend: [
    ['sql', 'client write'],
    ['query', 'client read'],
    ['wal', 'AppendEntries'],
    ['beat', 'heartbeat'],
    ['meta', 'RequestVote'],
    ['ack', 'ack / vote granted'],
    ['abort', 'rollback / stale'],
    ['fail', 'blocked / dropped'],
  ],
  goals: [
    { text: 'How Raft consensus agrees on one ordered log', step: 1 },
    { text: 'Why leaders commit writes after a majority quorum acknowledges', step: 2 },
    { text: 'How terms and RequestVote protect committed entries', step: 4 },
    { text: 'How randomized timeouts break a split vote', step: 6 },
    { text: 'How ReadIndex prevents stale reads from partitioned old leaders', step: 8 },
    { text: 'Why Raft clusters run 3 or 5 nodes instead of 4', step: 10 },
  ],
  quiz: [
    {
      q: 'During a checkout burst on Meridian Pay’s 3-node Raft cluster, <code>Node 3</code> pauses briefly for garbage collection. Why can Leader <code>Node 1</code> commit write <code>D</code> after only <code>Node 2</code> acknowledges?',
      options: [
        'Raft switches automatically to asynchronous replication whenever any follower takes over 10 ms',
        'Node 1 and Node 2 form a 2-of-3 quorum, guaranteeing every future majority sees D',
        'Leader Node 1 writes D locally first and lets Node 3 verify D asynchronously later',
        'Client writes only need one leader acknowledgment once early heartbeats succeed cleanly',
      ],
      answer: 1,
      why: 'Waiting for a strict majority (<code>2 of 3</code>) lets the cluster commit despite one slow or down replica. Because any two majorities of a 3-node set intersect in at least one node, any future leader election includes a node holding <code>D</code>.',
    },
    {
      q: 'Leader <code>Node 1</code> commits entry <code>D</code> (index 3) on <code>Node 2</code> and crashes before <code>Node 3</code> receives <code>D</code>. What stops <code>Node 3</code> from winning the Term 2 election and losing committed write <code>D</code>?',
      options: [
        'Node 1 wrote a cluster lock file on shared disk naming Node 2 as successor',
        'Raft pauses all elections until Node 1 reboots and transfers leadership manually',
        'Node 3 detects its missing entry automatically and removes itself from the cluster',
        'Node 2 denies its vote because Node 3’s log is less up-to-date than its own',
      ],
      answer: 3,
      why: 'In <code>RequestVote</code>, a voter denies its vote if the candidate’s log has an older last term or shorter index within the same term. Since <code>Node 2</code> holds committed index 3, stale <code>Node 3</code> can never reach a majority.',
    },
    {
      q: 'Two Raft candidates start Term 2 elections at the same instant, vote only for themselves, and stall in a split vote. How does Raft recover without manual operator intervention?',
      options: [
        'Randomized election timeouts let one node wake up sooner in Term 3 and win votes',
        'The node with the lowest IP address automatically promotes itself after two failed ties',
        'Both candidates merge their uncommitted logs together and share leadership in Term 2',
        'A standby client breaks the tie by sending a forced AppendEntries RPC to one node',
      ],
      answer: 0,
      why: 'Raft gives each node a randomized election timeout (commonly 150–300 ms). After a split vote ends Term 2 with no leader, one candidate times out sooner in Term 3 and wins votes before peers start campaigning.',
    },
    {
      q: 'A network cut isolates old Leader <code>Node 1</code> while <code>Node 2</code> and <code>Node 3</code> elect a Term 4 leader and commit balance update <code>E</code>. How does a Raft store serve linearizable reads without returning stale pre-cut balances from <code>Node 1</code>?',
      options: [
        'Allow Node 1 to answer local SELECTs quickly as long as its WAL disk stays healthy',
        'Route reads through any follower directly without checking the leader’s commit index',
        'Require ReadIndex quorum heartbeats or bounded leader leases before answering reads',
        'Pause all client writes across the majority partition whenever a minority node drops',
      ],
      answer: 2,
      why: 'An isolated old leader does not yet know a newer term exists. Calling <code>ReadIndex</code> confirms majority leadership via a heartbeat round (failing on isolated <code>Node 1</code>), and time-bounded leader leases refuse local reads once expired.',
    },
    {
      q: 'Meridian Pay wants to survive two simultaneous node failures instead of one. Why does adding a fourth node to a 3-node Raft cluster fail to improve fault tolerance?',
      options: [
        'Raft requires power-of-two node counts only when running across multiple regions',
        'A 4-node cluster needs a 3-node quorum, so losing 2 nodes leaves only 2 and stalls',
        'Four nodes double election timeout intervals, delaying failover past client limits',
        'The fourth node runs as a passive read-only learner that never votes in elections',
      ],
      answer: 1,
      why: 'Majority quorum for 4 nodes is <code>floor(4 / 2) + 1 = 3</code>. That means a 4-node cluster only tolerates <code>4 - 3 = 1</code> failure, the same as 3 nodes, while forcing every write to wait for 3 nodes instead of 2.',
    },
  ],
  steps: [
    {
      short: '3-node setup',
      chapter: 'setup',
      title: 'Three nodes agree on one ordered log',
      body: [
        'Meridian Pay replicates its ledger across three database nodes (<code>Node 1</code>, <code>Node 2</code>, <code>Node 3</code>). They coordinate through <span class="term">consensus</span>, a protocol where independent nodes agree on one shared log order.',
        'Systems like etcd, CockroachDB, TiKV, and YugabyteDB use <span class="term">Raft</span>, a consensus algorithm that elects a single leader to serialize writes.',
        '<code>Node 1</code> is the sole leader right now, while <code>Node 2</code> and <code>Node 3</code> follow with identical committed logs (<code>A</code>, <code>B</code>, <code>C</code>).',
      ],
      callout: {
        kind: 'tip',
        text: 'Every node appends to its own write-ahead log on disk; consensus guarantees all three logs record entries in the exact same order.',
      },
      metrics: { term: 1, quorum: '2 of 3', leaders: 1, commitIdx: 2 },
      scene: scene(
        {
          payments: payments(),
          z1: z1({ tone: 'blue', sub: 'Leader · T1' }),
          n1: n1({ tone: 'blue', sub: 'Leader · T1', load: 0.35, tags: [tag('Leader · T1', 'blue')] }),
          n1Log: n1Log(3, 'ABC', { marks: [mark(3, 'commit', 'green')] }),
          z2: z2(),
          n2: n2({ sub: 'Follower', load: 0.25, tags: [tag('Follower', 'slate')] }),
          n2Log: n2Log(3, 'ABC', { marks: [mark(3, 'commit', 'green')] }),
          z3: z3(),
          n3: n3({ sub: 'Follower', load: 0.25, tags: [tag('Follower', 'slate')] }),
          n3Log: n3Log(3, 'ABC', { marks: [mark(3, 'commit', 'green')] }),
          info: info('Raft cluster (T1)', [
            '+ 1 leader serializes writes',
            '+ 2 followers replicate WAL',
            '+ Logs match: A, B, C',
            '# Used by etcd, CockroachDB',
          ]),
        },
        {
          p2n1: p2n1({ label: 'writes' }),
          l12: l12({ label: 'heartbeat', tone: 'teal' }),
          l13: l13({ label: 'heartbeat', tone: 'teal' }),
        },
        [
          { path: ['p2n1'], kind: 'sql', keys: ['C'], bounce: true, back: 'ack', rate: 0.7 },
          { path: ['l12'], kind: 'beat', rate: 0.9 },
          { path: ['l13'], kind: 'beat', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'AppendEntries',
      chapter: 'technique',
      title: 'Leaders commit once a majority quorum acknowledges',
      body: [
        'Payment API sends write <code>D</code> only to Leader <code>Node 1</code>. <code>Node 1</code> appends <code>D</code> at index 3 and sends <code>AppendEntries</code> RPCs to both followers.',
        'Rather than waiting for every machine, <code>Node 1</code> waits for a <span class="term">quorum</span>: a strict majority of nodes (<code>2 of 3</code> here).',
        'Once <code>Node 2</code> persists <code>D</code> and acknowledges, <code>Node 1</code> advances its commit index to 3 and replies OK. Slower <code>Node 3</code> catches up asynchronously.',
      ],
      callout: {
        kind: 'insight',
        text: 'Waiting for 2 of 3 nodes tolerates one slow or down replica without stalling writes, while still guaranteeing every future majority overlaps.',
      },
      changes: [
        '~ Payment API writes D to Leader Node 1',
        '~ Node 1 and Node 2 append D (index 3)',
        '~ Quorum 2 of 3 reached; Node 3 lags at C',
        '~ Committed index 2 → 3',
      ],
      metrics: { term: 1, quorum: '2 of 3', leaders: 1, commitIdx: 3 },
      scene: scene(
        {
          payments: payments({ sub: 'writes D -> OK' }),
          z1: z1({ tone: 'blue', sub: 'Leader · T1' }),
          n1: n1({ tone: 'blue', sub: 'Leader · T1', load: 0.45, tags: [tag('2/3 quorum ok!', 'green')] }),
          n1Log: n1Log(4, 'ABCD', { cells: { 3: 'hot' }, marks: [mark(4, 'commit', 'green')] }),
          z2: z2({ sub: 'acked D' }),
          n2: n2({ sub: 'Follower · acks D', load: 0.35, tags: [tag('acked D (2/3)', 'green')] }),
          n2Log: n2Log(4, 'ABCD', { cells: { 3: 'hot' }, marks: [mark(4, 'commit', 'green')] }),
          z3: z3({ sub: 'slow replica' }),
          n3: n3({ sub: 'Follower · slow', load: 0.2, tags: [tag('lags at C', 'amber')] }),
          n3Log: n3Log(3, 'ABC', { marks: [mark(3, 'commit', 'green')] }),
          info: info('AppendEntries quorum', [
            '+ N1 appends D (index 3)',
            '+ N2 persists D & acks',
            '+ 2 of 3 = quorum reached!',
            '# N3 slow -> no commit stall',
          ]),
        },
        {
          p2n1: p2n1({ label: 'write D' }),
          l12: l12({ label: 'AppendEntries D', tone: 'green' }),
          l13: l13({ label: 'slow RPC', style: 'dashed', tone: 'amber' }),
        },
        [
          { path: ['p2n1'], kind: 'sql', keys: ['D'], bounce: true, back: 'ack', rate: 1.0 },
          { path: ['l12'], kind: 'wal', keys: ['D'], bounce: true, back: 'ack', rate: 1.2 },
          { path: ['l13'], kind: 'wal', keys: ['D'], rate: 0.4 },
        ],
      ),
    },
    {
      short: 'Leader crash',
      chapter: 'problem',
      title: 'Leader crash triggers election timeouts',
      body: [
        'Suddenly <code>Node 1</code> crashes offline and stops sending periodic <code>AppendEntries</code> heartbeats to the cluster.',
        'While <code>Node 1</code> is down, no writes can commit, leaving <code>Node 2</code> and <code>Node 3</code> waiting without a leader.',
        'Each follower runs an <code>election timeout</code> timer (commonly 150 to 300 ms, illustrative). When heartbeats stop arriving, <code>Node 2</code>’s timer expires first.',
      ],
      callout: {
        kind: 'warn',
        text: 'Followers never promote themselves immediately on one dropped packet; they wait out their randomized election timeout first.',
      },
      changes: [
        '~ Node 1 crashes offline',
        '~ Heartbeats to Node 2 and Node 3 fail',
        '~ Node 2 election timeout expires first',
        '~ Active leaders 1 → 0',
      ],
      metrics: { term: 1, quorum: '2 of 3', leaders: { v: 0, tone: 'bad' }, commitIdx: 3 },
      scene: scene(
        {
          payments: payments({ sub: 'writes fail!', tags: [tag('0 leaders', 'red')] }),
          z1: z1({ state: 'down', tone: 'red', sub: 'crashed' }),
          n1: n1({ state: 'down', tone: 'red', sub: 'crashed offline', tags: [tag('crashed', 'red')] }),
          n1Log: n1Log(4, 'ABCD', { state: 'down', marks: [mark(4, 'commit', 'green')] }),
          z2: z2({ sub: 'timer fired!' }),
          n2: n2({ sub: 'Follower · idx 3', load: 0.25, tags: [tag('timeout! 165ms', 'amber')] }),
          n2Log: n2Log(4, 'ABCD', { marks: [mark(4, 'commit', 'green')] }),
          z3: z3({ sub: 'timer running' }),
          n3: n3({ sub: 'Follower · idx 2', load: 0.2, tags: [tag('timer 240ms', 'slate')] }),
          n3Log: n3Log(3, 'ABC', { marks: [mark(3, 'commit', 'green')] }),
          info: info('Election timers (illus.)', [
            '! N1 heartbeats stopped',
            '> N2 timer: 165 ms (expires)',
            '  N3 timer: 240 ms (waiting)',
            '# 0 leaders -> writes stall',
          ]),
        },
        {
          p2n1: p2n1({ label: 'writes fail', style: 'fail' }),
          l12: l12({ label: 'missed beat', style: 'fail' }),
          l13: l13({ label: 'missed beat', style: 'fail' }),
        },
        [
          { path: ['p2n1'], kind: 'fail', rate: 1.1 },
          { path: ['l12'], kind: 'fail', rate: 0.6 },
          { path: ['l13'], kind: 'fail', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'RequestVote',
      chapter: 'technique',
      title: 'Terms and log checks protect committed entries',
      body: [
        'Raft splits logical time into monotonically increasing epochs; each numbered election cycle is a <span class="term">term</span> (here advancing from 1 to 2).',
        '<code>Node 2</code> raises the term to 2, becomes Candidate, and votes for itself. It sends <code>RequestVote</code> carrying last index (3) and last entry term (1).',
        'Voters grant a vote only once per election and reject any candidate whose log is less up-to-date than their own.',
      ],
      callout: {
        kind: 'insight',
        text: 'Because <code>Node 3</code> holds only index 2 while <code>Node 2</code> holds index 3, <code>Node 3</code> sees <code>Node 2</code> is ahead and approves.',
      },
      changes: [
        '~ Node 2 becomes Candidate in Term 2',
        '~ Node 2 sends RequestVote to Node 3',
        '~ Term 1 → 2',
      ],
      metrics: { term: 2, quorum: '2 of 3', leaders: { v: 0, tone: 'bad' }, commitIdx: 3 },
      scene: scene(
        {
          payments: payments({ sub: 'waits on vote', tags: [tag('electing...', 'amber')] }),
          z1: z1({ state: 'down', tone: 'red', sub: 'offline' }),
          n1: n1({ state: 'down', tone: 'red', sub: 'crashed offline', tags: [tag('offline', 'red')] }),
          n1Log: n1Log(4, 'ABCD', { state: 'down', marks: [mark(4, 'commit', 'green')] }),
          z2: z2({ tone: 'amber', sub: 'Candidate · T2' }),
          n2: n2({ tone: 'amber', sub: 'Candidate · T2', load: 0.35, tags: [tag('1/3 self-vote', 'amber')] }),
          n2Log: n2Log(4, 'ABCD', { marks: [mark(4, 'commit', 'green')] }),
          z3: z3({ sub: 'checks log' }),
          n3: n3({ sub: 'Follower · idx 2', load: 0.25, tags: [tag('N2 >= N3 ok', 'green')] }),
          n3Log: n3Log(3, 'ABC', { marks: [mark(3, 'commit', 'green')] }),
          info: info('RequestVote log check', [
            '> N2: T2, idx 3 (term 1)',
            '  N3: idx 2 (term 1 · behind)',
            '+ N2 log >= N3 -> vote ok',
            '# Stale node cannot win!',
          ]),
        },
        {
          p2n1: p2n1({ label: 'no leader', style: 'fail' }),
          l23: l23({ label: 'RequestVote(3)', tone: 'amber' }),
        },
        [
          { path: ['l23'], kind: 'meta', rate: 1.1 },
        ],
      ),
    },
    {
      short: 'Election won',
      chapter: 'solution',
      title: 'Majority vote promotes Node 2 as Term 2 leader',
      body: [
        '<code>Node 3</code> grants its vote, giving <code>Node 2</code> two votes out of three: a majority quorum in Term 2.',
        '<code>Node 2</code> immediately becomes Leader, broadcasts <code>AppendEntries</code> heartbeats to suppress new elections, and accepts writes from Payment API.',
        'Its <code>AppendEntries</code> messages also replicate index 3 (<code>D</code>) forward to <code>Node 3</code>, bringing every live node’s log cleanly into sync.',
      ],
      callout: {
        kind: 'tip',
        text: 'In Raft, a new leader commits earlier-term entries indirectly by replicating them with a new entry (or no-op) from its own term.',
      },
      changes: [
        '~ Payment API routes writes to Node 2',
        '~ Node 3 grants vote; Node 2 promoted to Leader',
        '~ Node 3 replicates entry D (index 3)',
        '~ Active leaders 0 → 1',
      ],
      metrics: { term: 2, quorum: '2 of 3', leaders: 1, commitIdx: 3 },
      scene: scene(
        {
          payments: payments({ sub: 'writes -> Node 2' }),
          z1: z1({ state: 'down', tone: 'red', sub: 'offline' }),
          n1: n1({ state: 'down', tone: 'red', sub: 'crashed offline', tags: [tag('offline', 'red')] }),
          n1Log: n1Log(4, 'ABCD', { state: 'down', marks: [mark(4, 'commit', 'green')] }),
          z2: z2({ tone: 'blue', sub: 'Leader · T2' }),
          n2: n2({ tone: 'blue', sub: 'Leader · T2', load: 0.4, tags: [tag('Leader · T2', 'blue'), tag('2/3 votes', 'green')] }),
          n2Log: n2Log(4, 'ABCD', { marks: [mark(4, 'commit', 'green')] }),
          z3: z3({ sub: 'synced D' }),
          n3: n3({ sub: 'Follower · T2', load: 0.3, tags: [tag('voted N2 · synced', 'green')] }),
          n3Log: n3Log(4, 'ABCD', { cells: { 3: 'hot' }, marks: [mark(4, 'commit', 'green')] }),
          info: info('Term 2 leader promoted', [
            '+ N2 gets 2 of 3 votes -> wins',
            '+ Heartbeats stop new votes',
            '+ N3 catches up on entry D',
            '+ Writes resume via Node 2',
          ]),
        },
        {
          p2n2: p2n2({ label: 'writes', tone: 'green' }),
          l23: l23({ label: 'AppendEntries D', tone: 'green' }),
        },
        [
          { path: ['p2n2'], kind: 'sql', keys: ['D'], bounce: true, back: 'ack', rate: 0.9 },
          { path: ['l23'], kind: 'wal', keys: ['D'], bounce: true, back: 'ack', rate: 1.0 },
        ],
      ),
    },
    {
      short: 'Split vote',
      chapter: 'tradeoff',
      title: 'Simultaneous timeouts cause a split vote',
      body: [
        'What if <code>Node 2</code> and <code>Node 3</code> had identical timeouts and became candidates together? Each votes only for itself, leaving 1 vote each.',
        'An election where competing candidates divide votes so nobody reaches majority is a <span class="term">split vote</span>, leaving the cluster leaderless.',
        'Raft breaks ties with randomized timeouts: that election finishes empty, and whichever node picks a shorter timer starts the next cycle alone.',
      ],
      callout: {
        kind: 'insight',
        text: 'Without randomization, symmetric peers could collide in lockstep across dozens of elections without ever electing a leader.',
      },
      changes: [
        '~ Node 2 and Node 3 both run as Candidates',
        '~ Mutual RequestVote fails (1 vs 1 split)',
        '~ Votes split 1/3 each (need 2 of 3 quorum)',
        '~ Active leaders 1 → 0',
        '− Payment API write link paused',
      ],
      metrics: { term: 2, quorum: { v: '1/3 (need 2)', tone: 'bad' }, leaders: { v: 0, tone: 'bad' }, commitIdx: 3 },
      scene: scene(
        {
          payments: payments({ sub: 'stalled by tie', tags: [tag('no leader', 'amber')] }),
          z1: z1({ state: 'down', tone: 'red', sub: 'offline' }),
          n1: n1({ state: 'down', tone: 'red', sub: 'crashed offline', tags: [tag('offline', 'red')] }),
          n1Log: n1Log(4, 'ABCD', { state: 'down', marks: [mark(4, 'commit', 'green')] }),
          z2: z2({ tone: 'amber', sub: 'Candidate · T2' }),
          n2: n2({ tone: 'amber', sub: 'Candidate · 150ms', load: 0.3, tags: [tag('1 vote only', 'amber')] }),
          n2Log: n2Log(4, 'ABCD', { marks: [mark(4, 'commit', 'green')] }),
          z3: z3({ tone: 'amber', sub: 'Candidate · T2' }),
          n3: n3({ tone: 'amber', sub: 'Candidate · 150ms', load: 0.3, tags: [tag('1 vote only', 'amber')] }),
          n3Log: n3Log(4, 'ABCD', { marks: [mark(4, 'commit', 'green')] }),
          info: info('Split vote -> random retry', [
            '! T2: N2 & N3 tie (1 vs 1)',
            '! Neither hits 2 of 3 quorum',
            '> T3: random 150–300 ms timer',
            '+ First to fire wins cleanly',
          ]),
        },
        {
          l23: l23({ label: '1 vs 1 split', heads: 'both', style: 'dashed', tone: 'red' }),
        },
        [
          { path: ['l23'], kind: 'meta', bounce: true, back: 'abort', rate: 1.0 },
        ],
      ),
    },
    {
      short: 'Partition',
      chapter: 'technique',
      title: 'Majority partition keeps committing while minority stalls',
      body: [
        'Now suppose <code>Node 1</code> is alive yet cut off by a network partition, isolating it from <code>Node 2</code> and <code>Node 3</code>.',
        '<code>Node 2</code> and <code>Node 3</code> hold a <code>2 of 3</code> majority. They elect <code>Node 2</code> in Term 4 and commit entry <code>E</code> at index 4.',
        'A stale caller still reaches partitioned <code>Node 1</code>, which appends <code>F</code> at index 4 locally. Without quorum, its commit index stays frozen.',
      ],
      callout: {
        kind: 'warn',
        text: 'Only one side of a network partition can ever hold a strict majority, preventing split-brain dual leaders.',
      },
      changes: [
        '+ Majority Partition · 2 of 3 zone',
        '+ Stale Client writes F to isolated Node 1',
        '~ Node 1 online yet cut off from Node 2 and Node 3',
        '~ Node 2 leads Term 4 and commits E (index 4)',
        '~ Term 2 → 4',
        '~ Majority holds 2 of 3 quorum',
        '~ Active leaders 0 → 1',
        '~ Committed index 3 → 4',
      ],
      metrics: { term: 4, quorum: '2 of 3', leaders: 1, commitIdx: 4 },
      scene: scene(
        {
          reader: reader({ label: 'Stale Client', sub: 'writes F to N1', tags: [tag('minority side', 'amber')] }),
          payments: payments({ sub: 'writes E -> N2' }),
          z1: z1({ tone: 'amber', sub: 'minority · 1 of 3' }),
          n1: n1({ tone: 'amber', sub: 'old Leader · T1', load: 0.2, tags: [tag('no quorum!', 'red')] }),
          n1Log: n1Log(5, 'ABCDF', { cells: { 4: 'open' }, marks: [mark(4, 'commit', 'green')] }),
          majZone: majZone(),
          z2: z2({ tone: 'blue', sub: 'Leader · T4' }),
          n2: n2({ tone: 'blue', sub: 'Leader · T4', load: 0.45, tags: [tag('Leader · T4', 'blue')] }),
          n2Log: n2Log(5, 'ABCDE', { cells: { 4: 'hot' }, marks: [mark(5, 'commit', 'green')] }),
          z3: z3({ sub: 'Follower · T4' }),
          n3: n3({ sub: 'Follower · T4', load: 0.35, tags: [tag('acked E (2/3)', 'green')] }),
          n3Log: n3Log(5, 'ABCDE', { cells: { 4: 'hot' }, marks: [mark(5, 'commit', 'green')] }),
          info: info('Partition asymmetry', [
            '+ Majority (N2,N3): T4, E ok',
            '! Minority (N1): stuck at T1',
            '! F uncommitted (1 < 2 quorum)',
            '# Two majorities impossible',
          ]),
        },
        {
          r2n1: r2n1({ label: 'write F', tone: 'amber' }),
          p2n2: p2n2({ label: 'writes E', tone: 'green' }),
          l12: l12({ label: 'network cut', style: 'fail' }),
          l13: l13({ label: 'network cut', style: 'fail' }),
          l23: l23({ label: 'AppendEntries E', tone: 'green' }),
        },
        [
          { path: ['r2n1'], kind: 'sql', keys: ['F'], bounce: true, back: 'abort', rate: 0.8 },
          { path: ['p2n2'], kind: 'sql', keys: ['E'], bounce: true, back: 'ack', rate: 1.0 },
          { path: ['l23'], kind: 'wal', keys: ['E'], bounce: true, back: 'ack', rate: 1.1 },
          { path: ['l12'], kind: 'fail', rate: 0.5 },
          { path: ['l13'], kind: 'fail', rate: 0.5 },
        ],
      ),
    },
    {
      short: 'Stale read',
      chapter: 'problem',
      title: 'Answering reads locally from a stale leader breaks linearizability',
      body: [
        'A reader queries partitioned <code>Node 1</code> (<code>SELECT balance</code> for <code>E</code>) before <code>Node 1</code> learns that Term 4 exists.',
        'If <code>Node 1</code> answers directly from local state, it misses committed entry <code>E</code>, serving stale data and violating linearizability.',
        'Safe Raft systems use <code>ReadIndex</code> (confirming a majority heartbeat round) or time-bounded leader leases backed by bounded clock skew.',
      ],
      callout: {
        kind: 'warn',
        text: 'Even a leader must confirm it still holds quorum (via ReadIndex or a valid lease) before serving linearizable reads.',
      },
      changes: [
        '~ Stale Client replaced by Reader querying Node 1',
        '~ Node 1 serves stale state missing committed E',
        '+ Linearizable read fixes panel',
      ],
      metrics: { term: 4, quorum: '2 of 3', leaders: 1, commitIdx: 4 },
      scene: scene(
        {
          reader: reader({ label: 'Reader', sub: 'SELECT balance E', tags: [tag('misses E · stale!', 'red')] }),
          payments: payments({ sub: 'writes E -> N2' }),
          z1: z1({ tone: 'red', sub: 'stale old leader' }),
          n1: n1({ tone: 'red', sub: 'stale T1 · local', load: 0.25, tags: [tag('stale read trap!', 'red')] }),
          n1Log: n1Log(5, 'ABCDF', { cells: { 4: 'open' }, marks: [mark(4, 'commit', 'green')] }),
          majZone: majZone(),
          z2: z2({ tone: 'blue', sub: 'Leader · T4' }),
          n2: n2({ tone: 'blue', sub: 'Leader · T4', load: 0.45, tags: [tag('has E committed', 'green')] }),
          n2Log: n2Log(5, 'ABCDE', { marks: [mark(5, 'commit', 'green')] }),
          z3: z3({ sub: 'Follower · T4' }),
          n3: n3({ sub: 'Follower · T4', load: 0.35, tags: [tag('has E committed', 'green')] }),
          n3Log: n3Log(5, 'ABCDE', { marks: [mark(5, 'commit', 'green')] }),
          info: info('Linearizable read fixes', [
            '! Local read: misses E (stale)',
            '+ ReadIndex: check majority',
            '+ Leader lease: bounded clock',
            '# Rejects partitioned reads',
          ]),
        },
        {
          r2n1: r2n1({ label: 'stale read!', tone: 'red' }),
          p2n2: p2n2({ label: 'writes E', tone: 'green' }),
          l12: l12({ label: 'ReadIndex fails', style: 'fail' }),
          l13: l13({ label: 'network cut', style: 'fail' }),
          l23: l23({ label: 'heartbeat', tone: 'teal' }),
        },
        [
          { path: ['r2n1'], kind: 'query', bounce: true, back: 'abort', rate: 1.0 },
          { path: ['p2n2'], kind: 'sql', keys: ['E'], bounce: true, back: 'ack', rate: 0.8 },
          { path: ['l23'], kind: 'beat', rate: 0.9 },
          { path: ['l12'], kind: 'fail', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'Heal & repair',
      chapter: 'technique',
      title: 'When healed, old leaders step down and overwrite uncommitted entries',
      body: [
        'The network cut heals, and <code>Node 2</code> sends <code>AppendEntries</code> carrying Term 4 to <code>Node 1</code>.',
        '<code>Node 1</code> sees Term 4 is higher than its local term, immediately steps down to Follower, and rejects uncommitted <code>F</code>.',
        '<code>Node 1</code> truncates its conflicting index 4 entry and overwrites it with <code>Node 2</code>’s committed <code>E</code>, bringing all three logs into match.',
      ],
      callout: {
        kind: 'insight',
        text: 'Because <code>F</code> never reached a quorum, no client received a commit ack for it. Rolling <code>F</code> back never loses committed data.',
      },
      changes: [
        '− Majority Partition · 2 of 3 zone',
        '− Reader removed',
        '~ Partition healed; Node 1 steps down to Follower',
        '~ Node 1 rolls back uncommitted F and replicates E',
      ],
      metrics: { term: 4, quorum: '2 of 3', leaders: 1, commitIdx: 4 },
      scene: scene(
        {
          payments: payments({ sub: 'writes -> Node 2' }),
          z1: z1({ sub: 'healed · Follower' }),
          n1: n1({ sub: 'Follower · T4', load: 0.3, tags: [tag('stepped down → T4', 'green')] }),
          n1Log: n1Log(5, 'ABCDE', { cells: { 4: 'hot' }, marks: [mark(5, 'commit', 'green')] }),
          z2: z2({ tone: 'blue', sub: 'Leader · T4' }),
          n2: n2({ tone: 'blue', sub: 'Leader · T4', load: 0.4, tags: [tag('Leader · T4', 'blue')] }),
          n2Log: n2Log(5, 'ABCDE', { marks: [mark(5, 'commit', 'green')] }),
          z3: z3({ sub: 'Follower · T4' }),
          n3: n3({ sub: 'Follower · T4', load: 0.3, tags: [tag('caught up', 'green')] }),
          n3Log: n3Log(5, 'ABCDE', { marks: [mark(5, 'commit', 'green')] }),
          info: info('Healing & log repair', [
            '+ T4 > old -> step down',
            '+ Abort uncommitted F (idx 4)',
            '+ Overwrite idx 4 with E',
            '+ All 3 logs match cleanly',
          ]),
        },
        {
          p2n2: p2n2({ label: 'writes', tone: 'green' }),
          l21: l21({ label: 'T4 · overwrite E', tone: 'green' }),
          l23: l23({ label: 'heartbeat', tone: 'teal' }),
        },
        [
          { path: ['p2n2'], kind: 'sql', keys: ['E'], bounce: true, back: 'ack', rate: 0.9 },
          { path: ['l21'], kind: 'wal', keys: ['E'], bounce: true, back: 'ack', rate: 1.0 },
          { path: ['l23'], kind: 'beat', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Odd sizing',
      chapter: 'tradeoff',
      title: 'Run 3 or 5 nodes, never 4, and mind WAN quorum latency',
      body: [
        'A 3-node cluster needs 2 votes and tolerates 1 failure. Adding a fourth node lifts majority to 3, yet still tolerates only 1 failure.',
        'Four nodes pay extra replication work for zero extra fault tolerance. Five nodes survive 2 failures, keeping consensus alive during maintenance.',
        'Watch geography too: if quorum nodes sit across distant regions, every write waits for a cross-WAN round trip.',
      ],
      callout: {
        kind: 'tip',
        text: 'Put voters in three close availability zones for single-digit millisecond commits, or accept WAN RTT on cross-region Raft writes.',
      },
      changes: [
        '+ 3-node, 4-node, and 5-node sizing comparison zones',
        '+ Odd vs even math and cross-region WAN panels',
        '− Payment API, single-cluster node zones, WAL logs, and healing panel',
        '~ Quorum 2 of 3 → 3 of 5',
      ],
      metrics: { term: 4, quorum: '3 of 5', leaders: 1, commitIdx: 4 },
      scene: step10Scene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Consensus and Raft: what to remember',
      body: [
        '<ul class="takeaways">' +
          '<li><b>Single-leader consensus:</b> Raft elects one leader per numbered <b>term</b> so all nodes apply writes in one order.</li>' +
          '<li><b>Majority quorums:</b> Committing after <code>⌊N/2⌋ + 1</code> nodes reply survives minority outages without waiting for slow nodes.</li>' +
          '<li><b>Safe elections &amp; split votes:</b> Voters reject staler candidates in <code>RequestVote</code>, and randomized timeouts break split-vote ties.</li>' +
          '<li><b>Partition safety:</b> Only the majority commits; old leaders step down, overwrite uncommitted logs, and use <code>ReadIndex</code> or leases.</li>' +
          '<li><b>Odd cluster sizing:</b> Run 3 or 5 nodes (never 4, which adds quorum work without extra fault tolerance) near one AZ group.</li>' +
          '</ul>',
      ],
      callout: {
        kind: 'next',
        text: 'Next up: <b>Leaderless Replication, Quorums &amp; Conflict Resolution</b>. How Dynamo-style clusters accept writes anywhere without a single Raft leader.',
      },
      metrics: { term: 4, quorum: '3 of 5', leaders: 1, commitIdx: 4 },
      scene: step10Scene,
    },
  ],
};
