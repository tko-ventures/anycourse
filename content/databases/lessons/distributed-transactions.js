import { box, log, zone, panel, link, tag, mark, scene } from '../../../engine/kit.js';

// Shared Meridian Pay cast (icons & tones fixed per notes/databases/plan.md).
const payments = (o = {}) =>
  box(74, o.y ?? 134, 'Payment API', { icon: 'card', tone: 'orange', w: 140, sub: 'A → F ($100)', ...o });

const coord = (o = {}) =>
  box(266, o.y ?? 134, 'Coordinator', { icon: 'controller', tone: 'blue', w: 146, sub: '2PC manager', ...o });

const txnZone = (o = {}) =>
  zone(266, 136, 168, 224, 'Txn Raft', { tone: 'blue', sub: '3 nodes', ...o });

const txnLog = (to, keys, o = {}) =>
  log(266, 204, 'raft log', { slots: 4, to, keys, labelAt: 'top', offsets: false, tone: 'blue', ...o });

const z1 = (o = {}) =>
  zone(616, 124, 364, 204, o.label ?? 'Shard 1 · Merchant A', { tone: 'violet', sub: 'PostgreSQL 17.12', ...o });

const s1 = (o = {}) =>
  box(520, 124, o.label ?? 'Shard 1', { icon: 'db', tone: 'violet', w: 156, sub: 'A = $500', ...o });

const wal1 = (to, keys, o = {}) =>
  log(708, 124, o.label ?? 'WAL', { slots: 4, to, keys, labelAt: 'top', tone: 'orange', ...o });

const z2 = (o = {}) =>
  zone(616, 366, 364, 204, o.label ?? 'Shard 2 · Merchant F', { tone: 'violet', sub: 'PostgreSQL 17.12', ...o });

const s2 = (o = {}) =>
  box(520, 356, o.label ?? 'Shard 2', { icon: 'db', tone: 'violet', w: 156, sub: 'F = $500', ...o });

const wal2 = (to, keys, o = {}) =>
  log(708, 356, o.label ?? 'WAL', { slots: 4, to, keys, labelAt: 'top', tone: 'orange', ...o });

const info = (title, lines, o = {}) =>
  panel(174, o.y ?? 384, title, lines, { w: 324, ...o });

// Saga & Outbox cast (Steps 8-11).
const orch = (o = {}) =>
  box(278, 174, 'Orchestrator', { icon: 'controller', tone: 'blue', w: 154, sub: 'Saga T1→T2→C1', ...o });

const ledgerZone = (o = {}) =>
  zone(612, 124, 372, 204, 'Postgres Ledger · Shard 1', { tone: 'violet', sub: 'ACID local', ...o });

const ledgerDb = (o = {}) =>
  box(512, 114, 'Ledger DB', { icon: 'db', tone: 'violet', w: 154, sub: 'A = $500', ...o });

const ledgerLog = (to, keys, o = {}) =>
  log(708, 114, 'tx log', { slots: 4, to, keys, labelAt: 'top', tone: 'green', ...o });

const outboxLog = (to, keys, o = {}) =>
  log(708, 114, 'outbox', { slots: 4, to, keys, labelAt: 'top', tone: 'orange', ...o });

const fraud = (o = {}) =>
  box(o.x ?? 612, o.y ?? 304, 'Fraud API', { icon: 'shield', tone: 'amber', w: 172, sub: 'external API', ...o });

const reader = (o = {}) =>
  box(80, 66, 'Merchant A', { icon: 'users', tone: 'slate', w: 148, sub: 'reads balance', ...o });

const relay = (o = {}) =>
  box(456, 314, 'Outbox Relay', { icon: 'service', tone: 'blue', w: 154, sub: 'logical CDC', ...o });

// Common links.
const p2c = (o = {}) =>
  link('payments', 'coord', { label: 'tx', fromSide: 'r', toSide: 'l', ...o });

const c2s1 = (o = {}) =>
  link('coord', 's1', { fromSide: 'r', fromShift: o.fromShift ?? -10, toSide: 'l', mid: 0.5, labelAt: 0.5, ...o });

const c2s2 = (o = {}) =>
  link('coord', 's2', { fromSide: 'r', fromShift: o.fromShift ?? 12, toSide: 'l', mid: 0.5, labelAt: 0.62, ...o });

const s1w = (o = {}) =>
  link('s1', 'wal1', { fromSide: 'r', toSide: 'l', label: 'WAL', tone: 'orange', ...o });

const s2w = (o = {}) =>
  link('s2', 'wal2', { fromSide: 'r', toSide: 'l', label: 'WAL', tone: 'orange', ...o });

const step10Scene = scene(
  {
    payments: payments({ y: 114, sub: 'POST /tx' }),
    ledgerZone: ledgerZone(),
    ledgerDb: ledgerDb({ sub: 'writes A + outbox', tags: [tag('1 local ACID tx', 'green')] }),
    outbox: outboxLog(3, 'ABC', { marks: [mark(3, 'CDC LSN', 'teal')] }),
    relay: relay({ tags: [tag('pg_replication_slots', 'teal')] }),
    fraud: fraud({ x: 704, y: 314, sub: 'idempotent API', tags: [tag('dedupes key', 'green')] }),
    info: info('Why Outbox beats dual-write', [
      '! DB commit + HTTP = crash split',
      '+ Write ledger + outbox in 1 tx',
      '+ Relay via wal_level = logical',
      '# Consumer uses idempotency key',
    ], { y: 396 }),
  },
  {
    p2l: link('payments', 'ledgerDb', { label: '1 ACID tx', fromSide: 'r', toSide: 'l' }),
    l2o: link('ledgerDb', 'outbox', { label: '1 tx', fromSide: 'r', toSide: 'l', tone: 'orange' }),
    o2r: link('outbox', 'relay', { label: 'CDC stream', fromSide: 'b', toSide: 't', mid: 0.72, labelAt: 0.55, tone: 'teal' }),
    r2f: link('relay', 'fraud', { label: 'deliver', fromSide: 'r', toSide: 'l', tone: 'blue' }),
  },
  [
    { path: ['p2l'], kind: 'sql', keys: ['C'], bounce: true, back: 'ack', rate: 0.9 },
    { path: ['l2o'], kind: 'wal', keys: ['C'], rate: 0.9 },
    { path: ['o2r', 'r2f'], kind: 'repl', keys: ['C'], bounce: true, back: 'ack', rate: 0.9 },
  ],
);

export default {
  id: 'distributed-transactions',
  title: '2PC, Distributed SQL & Sagas',
  summary: 'Coordinate multi-shard commits via 2PC and distributed SQL, and align independent services with outbox sagas.',
  minutes: 11,
  level: 'advanced',
  metrics: [
    { key: 'rtt', label: 'Commit RTT', unit: 'ms', better: 'lower' },
    { key: 'uncertain', label: 'Uncertain txns', better: 'lower' },
    { key: 'shards', label: 'Active shards' },
    { key: 'balanced', label: 'Ledger balanced' },
  ],
  legend: [
    ['sql', 'transfer / write'],
    ['txn', 'prepare / pending'],
    ['commit', 'commit / finalize'],
    ['ack', 'vote YES / ack'],
    ['repl', 'Raft / CDC relay'],
    ['wal', 'WAL / outbox flush'],
    ['query', 'MVCC read'],
    ['abort', 'compensate / abort'],
    ['fail', 'crash / stall'],
  ],
  goals: [
    { text: 'How two-phase commit prepares both shards before committing', step: 2 },
    { text: 'Why a coordinator crash leaves prepared shards blocked in doubt', step: 4 },
    { text: 'How distributed SQL avoids 2PC stalls using Raft consensus groups', step: 5 },
    { text: 'How TrueTime and hybrid logical clocks order distributed MVCC snapshots', step: 6 },
    { text: 'How compensating sagas coordinate independent services without distributed locks', step: 8 },
    { text: 'How the outbox pattern prevents dual-write drift between database and broker', step: 10 },
  ],
  quiz: [
    {
      q: 'Meridian Pay sets <code>max_prepared_transactions = 64</code>. Both shards write <code>PREPARE TRANSACTION</code> and vote <code>YES</code>, then the coordinator crashes before sending <code>COMMIT PREPARED</code>. Why are rows on both shards stuck locked?',
      options: [
        'Each shard automatically rolls back any prepared transaction after deadlock_timeout expires',
        'PostgreSQL drops prepared transaction state on reboot because PREPARE skips the WAL',
        'Neither shard knows whether the other voted YES, so row locks stay held in doubt',
        'Shard 1 commits locally while Shard 2 aborts, leaving the transfer half-applied',
      ],
      answer: 2,
      why: 'Once a shard votes <code>YES</code>, it promises to honor either commit or abort. Without the coordinator’s decision, neither shard can safely decide alone, so locks stay held.',
    },
    {
      q: 'A distributed SQL coordinator crashes right after both shards vote <code>YES</code> on a $100 transfer. Why do writes recover cleanly without manual operator intervention?',
      options: [
        'The transaction record lives in a Raft group, so another node takes over and finishes Phase 2',
        'Distributed SQL converts every cross-shard write into an asynchronous background batch',
        'Every shard keeps a copy of all client code and reruns the SQL without a coordinator',
        'Prepared locks automatically expire after 50 ms so competing transfers can proceed',
      ],
      answer: 0,
      why: 'Putting the transaction state inside a Raft consensus group removes the single coordinator failure point. A surviving Raft leader reads the committed record and drives Phase 2 forward.',
    },
    {
      q: 'How do CockroachDB and YugabyteDB order cross-node MVCC snapshots using a hybrid logical clock without Google Spanner’s GPS and atomic clocks?',
      options: [
        'They disable MVCC snapshots across shards and fall back to global table locks',
        'They route every SQL read and write through one central timestamp server',
        'They assume NTP clocks never drift and trust raw wall-clock timestamps',
        'They combine NTP time with a logical counter and restart reads across clock skew',
      ],
      answer: 3,
      why: 'An HLC pairs NTP physical time with a Lamport counter to preserve causal order. When a key’s timestamp falls inside the uncertainty window, the reader restarts cleanly at a higher timestamp.',
    },
    {
      q: 'Payment API runs a saga: it commits a $100 hold in Postgres first, then calls the external Fraud API, which declines two seconds later. What can a concurrent balance check see mid-flight?',
      options: [
        'Reads block behind a distributed 2PC lock until the Fraud API answers',
        'Merchant A briefly sees the debit before the compensating refund transaction posts',
        'Postgres automatically rolls back the committed hold without a compensating step',
        'The Fraud API writes directly into the Postgres WAL to erase the hold record',
      ],
      answer: 1,
      why: 'Sagas commit each local step immediately without cross-service isolation. Concurrent readers observe intermediate state until a compensating transaction posts the refund.',
    },
    {
      q: 'Why does Meridian Pay insert saga events into a local <code>outbox</code> table inside the ledger transaction instead of committing Postgres first and publishing to Kafka afterward?',
      options: [
        'Because Postgres cannot send network packets after a transaction commits',
        'Because inserting into an outbox table avoids needing idempotency keys downstream',
        'Because a crash between commit and publish leaves the ledger updated with no event sent',
        'Because writing to two tables automatically runs two-phase commit across Kafka',
      ],
      answer: 2,
      why: 'Separate database and broker writes cannot share one atomic commit. Writing both rows into Postgres first lets a relay publish reliably with at-least-once delivery.',
    },
  ],
  steps: [
    {
      short: 'Two calls',
      chapter: 'setup',
      title: 'A naive cross-shard transfer breaks halfway',
      body: [
        'Meridian Pay transfers $100 from Merchant <code>A</code> on Shard 1 to Merchant <code>F</code> on Shard 2. Each shard is an independent PostgreSQL primary.',
        'Payment API runs two separate local transactions. Shard 1 debits <code>A</code> to $400 and commits first, then Shard 2 rejects or crashes mid-call.',
        'Merchant <code>A</code> lost $100 while Merchant <code>F</code> never received it. Separate commits give zero cross-shard atomicity.',
      ],
      callout: {
        kind: 'warn',
        text: 'Local ACID stops at one shard’s boundary: two separate commits can leave money debited on Shard 1 and missing on Shard 2.',
      },
      metrics: { rtt: 20, uncertain: 0, shards: 2, balanced: { v: 'No', tone: 'bad' } },
      scene: scene(
        {
          payments: payments({ sub: '2 separate txns' }),
          z1: z1(),
          s1: s1({ sub: 'A = $400 · ok', tags: [tag('committed -$100', 'green')] }),
          wal1: wal1(1, 'A', { marks: [mark(1, 'committed', 'green')] }),
          z2: z2({ tone: 'red', sub: 'rejected!' }),
          s2: s2({ state: 'down', tone: 'red', sub: 'F = $500 · down', tags: [tag('missed +$100!', 'red')] }),
          wal2: wal2(0, '', { state: 'down' }),
          info: info('Naive 2-call bug (illus. 20 ms)', [
            '+ Shard 1: A $500 -> $400 (ok)',
            '! Shard 2: F crashed before tx',
            '! $100 vanished across shards',
            '# Need atomic all-or-nothing',
          ]),
        },
        {
          p2s1: link('payments', 's1', { label: '1. debit ok', fromSide: 'r', fromShift: -8, toSide: 'l', mid: 0.72, labelAt: 0.4, tone: 'green' }),
          p2s2: link('payments', 's2', { label: '2. fails!', fromSide: 'r', fromShift: 8, toSide: 'l', mid: 0.8, labelAt: 0.68, style: 'fail' }),
          s1w: s1w(),
        },
        [
          { path: ['p2s1'], kind: 'sql', keys: ['A'], bounce: true, back: 'ack', rate: 0.9 },
          { path: ['s1w'], kind: 'wal', keys: ['A'], rate: 0.9 },
          { path: ['p2s2'], kind: 'fail', keys: ['F'], rate: 0.8 },
        ],
      ),
    },
    {
      short: '2PC Prepare',
      chapter: 'solution',
      title: 'Two-phase commit prepares and locks both shards before committing',
      body: [
        'Meridian Pay uses <span class="term">two-phase commit</span> (2PC), a protocol that splits commits into a durable voting phase and a final commit phase.',
        'A Coordinator sends Phase 1 <code>PREPARE</code> to both shards. Each shard flushes <code>PREPARE TRANSACTION</code> to its write-ahead log, holds row locks, and votes <code>YES</code>.',
        'In PostgreSQL 17.12, <code>max_prepared_transactions</code> defaults to <code>0</code> (disabled); operators must raise it above zero to enable prepared transactions.',
      ],
      callout: {
        kind: 'tip',
        text: 'Voting <code>YES</code> means a shard promises durability: its prepared changes survive a crash and wait for the Coordinator’s decision.',
      },
      changes: [
        '+ Coordinator manages 2PC phases',
        '~ Shard 1 and Shard 2 flush PREPARED to WAL and lock rows',
        '~ Uncertain txns 0 → 1',
        '~ Ledger balanced No → Locked',
      ],
      metrics: { rtt: 20, uncertain: 1, shards: 2, balanced: { v: 'Locked', tone: 'warn' } },
      scene: scene(
        {
          payments: payments({ sub: 'waits on 2PC' }),
          coord: coord({ sub: 'Phase 1: PREP', tags: [tag('waiting votes', 'amber')] }),
          z1: z1(),
          s1: s1({ sub: 'A locked · YES', tags: [tag('prepared · YES', 'amber')] }),
          wal1: wal1(1, 'A', { cells: { 0: 'open' }, marks: [mark(1, 'prepared', 'amber')] }),
          z2: z2(),
          s2: s2({ sub: 'F locked · YES', tags: [tag('prepared · YES', 'amber')] }),
          wal2: wal2(1, 'F', { cells: { 0: 'open' }, marks: [mark(1, 'prepared', 'amber')] }),
          info: info('PostgreSQL 2PC Phase 1', [
            "> PREPARE TRANSACTION 'tx_a2f';",
            '# max_prepared_transactions = 0',
            '# PG 17.12 default is 0 (off)',
            '+ Both shards flush WAL & lock',
          ]),
        },
        {
          p2c: p2c(),
          c2s1: c2s1({ label: 'PREPARE', tone: 'amber' }),
          c2s2: c2s2({ label: 'PREPARE', tone: 'amber' }),
          s1w: s1w({ tone: 'amber' }),
          s2w: s2w({ tone: 'amber' }),
        },
        [
          { path: ['p2c'], kind: 'sql', keys: ['A'], rate: 0.7 },
          { path: ['c2s1'], kind: 'txn', keys: ['A'], bounce: true, back: 'ack', rate: 0.9 },
          { path: ['c2s2'], kind: 'txn', keys: ['F'], bounce: true, back: 'ack', rate: 0.9 },
          { path: ['s1w'], kind: 'wal', keys: ['A'], rate: 0.8 },
          { path: ['s2w'], kind: 'wal', keys: ['F'], rate: 0.8 },
        ],
      ),
    },
    {
      short: '2PC Commit',
      chapter: 'technique',
      title: 'Phase 2 commits both shards together after all YES votes',
      body: [
        'Once every participant votes <code>YES</code>, the Coordinator writes <code>COMMIT</code> to its own WAL. That local flush is the irreversible point of decision.',
        'The Coordinator then sends Phase 2 <code>COMMIT PREPARED</code> to both shards. Each shard logs the commit, makes updated balances visible, and releases its row locks.',
        'Atomicity holds cleanly, at the cost of extra WAL flushes. Two sequential round trips also double commit latency from 20 ms to 40 ms (illustrative).',
      ],
      callout: {
        kind: 'insight',
        text: 'If any shard had voted <code>NO</code> in Phase 1, the Coordinator would send <code>ROLLBACK PREPARED</code> to abort both shards together.',
      },
      changes: [
        '~ Coordinator flushes COMMIT and sends COMMIT PREPARED',
        '~ Shard 1 commits A = $400; Shard 2 commits F = $600',
        '~ Commit RTT 20 → 40 ms',
        '~ Uncertain txns 1 → 0',
        '~ Ledger balanced Locked → Yes',
      ],
      metrics: { rtt: 40, uncertain: 0, shards: 2, balanced: 'Yes' },
      scene: scene(
        {
          payments: payments({ sub: 'tx ok ($100)' }),
          coord: coord({ sub: 'Phase 2: COMMIT', tags: [tag('logged COMMIT', 'green')] }),
          z1: z1(),
          s1: s1({ sub: 'A = $400 · ok', tags: [tag('locks released', 'green')] }),
          wal1: wal1(2, 'AC', { cells: { 1: 'marker' }, marks: [mark(2, 'committed', 'green')] }),
          z2: z2(),
          s2: s2({ sub: 'F = $600 · ok', tags: [tag('locks released', 'green')] }),
          wal2: wal2(2, 'FC', { cells: { 1: 'marker' }, marks: [mark(2, 'committed', 'green')] }),
          info: info('2PC Phase 2 latency (illus.)', [
            "> COMMIT PREPARED 'tx_a2f';",
            '+ RTT 1: PREPARE + WAL fsync',
            '+ RTT 2: COMMIT + WAL fsync',
            '# Commit RTT doubles: 20 -> 40 ms',
          ]),
        },
        {
          p2c: p2c(),
          c2s1: c2s1({ label: 'COMMIT', tone: 'green' }),
          c2s2: c2s2({ label: 'COMMIT', tone: 'green' }),
          s1w: s1w({ tone: 'green' }),
          s2w: s2w({ tone: 'green' }),
        },
        [
          { path: ['p2c'], kind: 'sql', keys: ['A'], bounce: true, back: 'ack', rate: 0.7 },
          { path: ['c2s1'], kind: 'commit', bounce: true, back: 'ack', rate: 0.9 },
          { path: ['c2s2'], kind: 'commit', bounce: true, back: 'ack', rate: 0.9 },
          { path: ['s1w'], kind: 'wal', keys: ['C'], rate: 0.8 },
          { path: ['s2w'], kind: 'wal', keys: ['C'], rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Coord crash',
      chapter: 'problem',
      title: 'A coordinator crash leaves prepared shards blocked in doubt',
      body: [
        'Now suppose a transfer from <code>B</code> to <code>E</code> finishes Phase 1: both shards flush <code>PREPARED</code> and vote <code>YES</code>. Then the Coordinator crashes before sending Phase 2.',
        'Both shards sit in an in-doubt state holding exclusive row locks. Neither shard knows whether its peer voted <code>YES</code> or whether the Coordinator logged commit or abort.',
        'Shards cannot unilaterally commit or roll back without risking split outcomes, so traffic on locked accounts stalls until the Coordinator returns.',
      ],
      callout: {
        kind: 'warn',
        text: 'Single-node 2PC is a <b>blocking protocol</b>: a coordinator outage after <code>PREPARE</code> freezes locks across every participant.',
      },
      changes: [
        '~ Coordinator crashes before Phase 2 COMMIT',
        '~ Shards prepare next tx (B → E) and lock rows in doubt',
        '~ Commit RTT stalled waiting for Phase 2',
        '~ Uncertain txns 0 → 1',
        '~ Ledger balanced Yes → Blocked',
      ],
      metrics: { rtt: null, uncertain: { v: 1, tone: 'bad' }, shards: 2, balanced: { v: 'Blocked', tone: 'bad' } },
      scene: scene(
        {
          payments: payments({ sub: 'locks blocked!', tags: [tag('waiting Phase 2', 'red')] }),
          coord: coord({ state: 'down', tone: 'red', sub: 'crashed!', tags: [tag('offline!', 'red')] }),
          z1: z1({ tone: 'amber', sub: 'in-doubt lock' }),
          s1: s1({ tone: 'amber', sub: 'B · in doubt', tags: [tag('in-doubt · blocked', 'red')] }),
          wal1: wal1(3, 'ACB', { cells: { 1: 'marker', 2: 'open' }, marks: [mark(3, 'in-doubt', 'red')] }),
          z2: z2({ tone: 'amber', sub: 'in-doubt lock' }),
          s2: s2({ tone: 'amber', sub: 'E · in doubt', tags: [tag('in-doubt · blocked', 'red')] }),
          wal2: wal2(3, 'FCE', { cells: { 1: 'marker', 2: 'open' }, marks: [mark(3, 'in-doubt', 'red')] }),
          info: info('Why single-node 2PC blocks', [
            '! Shard 1 & 2 already voted YES',
            '! Coordinator dead before Phase 2',
            '! Unsafe to abort or commit alone',
            '# Exclusive locks stall B & E!',
          ]),
        },
        {
          p2c: p2c({ style: 'fail' }),
          c2s1: c2s1({ label: 'stalled', style: 'fail' }),
          c2s2: c2s2({ label: 'stalled', style: 'fail' }),
          s1w: s1w(),
          s2w: s2w(),
        },
        [
          { path: ['p2c'], kind: 'fail', rate: 0.7 },
          { path: ['c2s1'], kind: 'fail', rate: 0.6 },
          { path: ['c2s2'], kind: 'fail', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'Raft-backed',
      chapter: 'solution',
      title: 'Distributed SQL puts shards and transaction records inside Raft groups',
      body: [
        'A <span class="term">distributed SQL</span> database replicates shards and transaction records inside consensus groups so surviving nodes finish commits if a coordinator crashes.',
        'CockroachDB, TiDB, and YugabyteDB use Raft groups across nodes, while Google Spanner uses Paxos.',
        'When one coordinator node fails, its Raft group elects a replacement leader that reads the durable decision and completes Phase 2 (<code>uncertain: 0</code>).',
      ],
      callout: {
        kind: 'insight',
        text: 'Replication turns blocking 2PC into non-blocking distributed transactions: a single crashed node never traps locks in doubt.',
      },
      changes: [
        '+ Txn Raft group and raft log replace single Coordinator',
        '~ Shard 1 and Shard 2 run inside 3-node Raft groups',
        '~ Stuck tx B → E finishes Phase 2 commit',
        '~ Commit RTT 48 ms (illus.)',
        '~ Uncertain txns 1 → 0',
        '~ Ledger balanced Blocked → Yes',
      ],
      metrics: { rtt: 48, uncertain: 0, shards: 2, balanced: 'Yes' },
      scene: scene(
        {
          payments: payments({ y: 104, sub: '48 ms (illus.)' }),
          txnZone: txnZone(),
          coord: coord({ y: 104, label: 'Raft Coord', sub: 'leader failover', tags: [tag('3-node Raft', 'green')] }),
          txnLog: txnLog(2, 'PC', { cells: { 1: 'marker' }, marks: [mark(2, 'commit', 'green', 'bottom')] }),
          z1: z1({ label: 'Shard 1 · Raft Group', sub: 'quorum 2/3' }),
          s1: s1({ label: 'Shard 1 Leader', sub: 'B committed', tags: [tag('Raft 2/3 ok', 'green')] }),
          wal1: wal1(4, 'ACBC', { label: 'raft log', cells: { 1: 'marker', 3: 'marker' }, marks: [mark(4, 'committed', 'green')] }),
          z2: z2({ label: 'Shard 2 · Raft Group', sub: 'quorum 2/3' }),
          s2: s2({ label: 'Shard 2 Leader', sub: 'E committed', tags: [tag('Raft 2/3 ok', 'green')] }),
          wal2: wal2(4, 'FCEC', { label: 'raft log', cells: { 1: 'marker', 3: 'marker' }, marks: [mark(4, 'committed', 'green')] }),
          info: info('How NewSQL fixes 2PC blocking', [
            '+ CRDB, TiDB, YB (Raft), Spanner',
            '+ Txn record lives in Raft group',
            '+ Node crash -> Raft failover',
            '+ Phase 2 finishes automatically!',
          ]),
        },
        {
          p2c: p2c({ label: 'tx' }),
          c2s1: c2s1({ fromShift: 20, label: 'Phase 2', tone: 'green' }),
          c2s2: c2s2({ fromShift: 24, label: 'Phase 2', tone: 'green' }),
          s1w: s1w({ label: 'Raft', tone: 'teal' }),
          s2w: s2w({ label: 'Raft', tone: 'teal' }),
        },
        [
          { path: ['p2c'], kind: 'sql', keys: ['B'], bounce: true, back: 'ack', rate: 0.8 },
          { path: ['c2s1'], kind: 'commit', bounce: true, back: 'ack', rate: 0.9 },
          { path: ['c2s2'], kind: 'commit', bounce: true, back: 'ack', rate: 0.9 },
          { path: ['s1w'], kind: 'repl', keys: ['C'], rate: 1.0 },
          { path: ['s2w'], kind: 'repl', keys: ['C'], rate: 1.0 },
        ],
      ),
    },
    {
      short: 'Clocks & HLC',
      chapter: 'technique',
      title: 'TrueTime and hybrid logical clocks order distributed MVCC snapshots',
      body: [
        'Distributed MVCC needs globally ordered timestamps across shards without funneling every query through one central clock server.',
        'Google Spanner uses <b>TrueTime</b> (GPS receivers plus atomic clocks) and pays a brief commit-wait to bound clock uncertainty before replying.',
        'CockroachDB and YugabyteDB order snapshots using a <span class="term">hybrid logical clock</span> (HLC), pairing NTP wall time with a logical counter to track causality.',
      ],
      callout: {
        kind: 'tip',
        text: 'On commodity servers without GPS clocks, an HLC triggers a quick read restart whenever a key’s timestamp sits inside the NTP skew window.',
      },
      changes: [
        '~ Shard 1 and Shard 2 tag MVCC versions with HLC timestamps (1042.1 / 1042.2)',
        '~ Payment API reads consistent snapshot @ 1042.2 across both shards',
        '~ Info panel compares Spanner TrueTime vs HLC',
        '~ Commit RTT 48 → 54 ms (TrueTime commit-wait, illus.)',
      ],
      metrics: { rtt: 54, uncertain: 0, shards: 2, balanced: 'Yes' },
      scene: scene(
        {
          payments: payments({ y: 104, sub: 'read @ 1042.2' }),
          txnZone: txnZone(),
          coord: coord({ y: 104, label: 'Raft Coord', sub: 'ts = 1042.2', tags: [tag('HLC causal max', 'blue')] }),
          txnLog: txnLog(2, 'PC', { cells: { 1: 'marker' }, marks: [mark(2, 'ts 1042.2', 'blue', 'bottom')] }),
          z1: z1({ label: 'Shard 1 · Raft Group', sub: 'HLC 1042.1' }),
          s1: s1({ label: 'Shard 1 Leader', sub: 'MVCC @ 1042.1', tags: [tag('HLC 1042.1', 'blue')] }),
          wal1: wal1(4, 'ACBC', { label: 'raft log', cells: { 1: 'marker', 3: 'marker' }, marks: [mark(4, '1042.1', 'blue')] }),
          z2: z2({ label: 'Shard 2 · Raft Group', sub: 'HLC 1042.2' }),
          s2: s2({ label: 'Shard 2 Leader', sub: 'MVCC @ 1042.2', tags: [tag('HLC 1042.2', 'teal')] }),
          wal2: wal2(4, 'FCEC', { label: 'raft log', cells: { 1: 'marker', 3: 'marker' }, marks: [mark(4, '1042.2', 'teal')] }),
          info: info('TrueTime vs HLC clocks (illus.)', [
            '> TrueTime: GPS/atomic + commit-wait',
            '> HLC: NTP wall time + counter',
            '+ Read @ 1042.2 sees 1042.1 & .2',
            '! NTP skew window -> read restart',
          ]),
        },
        {
          p2c: p2c({ label: 'read', tone: 'violet' }),
          c2s1: c2s1({ fromShift: 20, label: 'read @ 1042.2', tone: 'blue' }),
          c2s2: c2s2({ fromShift: 24, label: 'read @ 1042.2', tone: 'teal' }),
          s1w: s1w({ label: 'Raft', tone: 'teal' }),
          s2w: s2w({ label: 'Raft', tone: 'teal' }),
        },
        [
          { path: ['p2c'], kind: 'query', bounce: true, back: 'ack', rate: 0.8 },
          { path: ['c2s1'], kind: 'query', bounce: true, back: 'ack', rate: 0.8 },
          { path: ['c2s2'], kind: 'query', bounce: true, back: 'ack', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'WAN latency',
      chapter: 'tradeoff',
      title: 'Cross-region Raft and 2PC still pay speed-of-light latency',
      body: [
        'Distributed SQL prevents blocking stalls, yet it cannot outrun physics. Cross-region transactions wait for wide-area Raft quorums plus two-phase coordination rounds.',
        'With Shard 1 in US-East and Shard 2 in EU-West, commits climb to 85 ms (illustrative), and hot keys trigger repeated HLC read restarts.',
        'Co-locating one merchant’s data inside one region or shard avoids cross-WAN coordination on normal checkouts.',
      ],
      callout: {
        kind: 'warn',
        text: 'Even the best distributed SQL engine pays WAN round trips on cross-region writes; reserve multi-region commits for truly global invariants.',
      },
      changes: [
        '~ Shard 1 placed in US-East and Shard 2 in EU-West',
        '~ Links carry cross-WAN quorum + 2PC latency',
        '~ Hot key contention triggers HLC read restarts',
        '~ Commit RTT 54 → 85 ms (illus.)',
      ],
      metrics: { rtt: { v: 85, tone: 'warn' }, uncertain: 0, shards: 2, balanced: 'Yes' },
      scene: scene(
        {
          payments: payments({ y: 104, sub: '85 ms WAN' }),
          txnZone: txnZone({ tone: 'amber', sub: 'WAN 2PC' }),
          coord: coord({ y: 104, label: 'Raft Coord', sub: 'WAN quorum', tags: [tag('85 ms (illus.)', 'amber')] }),
          txnLog: txnLog(2, 'PC', { cells: { 1: 'marker' }, marks: [mark(2, 'WAN wait', 'amber', 'bottom')] }),
          z1: z1({ label: 'Shard 1 · US-East', tone: 'amber', sub: 'Raft WAN quorum' }),
          s1: s1({ label: 'Shard 1 · US', state: 'hot', sub: 'hot · restarts', tags: [tag('read restart!', 'amber')] }),
          wal1: wal1(4, 'ACBC', { label: 'raft log', cells: { 1: 'marker', 3: 'marker' }, marks: [mark(4, 'WAN ack', 'amber')] }),
          z2: z2({ label: 'Shard 2 · EU-West', tone: 'amber', sub: 'Raft WAN quorum' }),
          s2: s2({ label: 'Shard 2 · EU', sub: 'cross-WAN RTT', tags: [tag('+70 ms WAN', 'amber')] }),
          wal2: wal2(4, 'FCEC', { label: 'raft log', cells: { 1: 'marker', 3: 'marker' }, marks: [mark(4, 'WAN ack', 'amber')] }),
          info: info('Cross-WAN cost (illustrative)', [
            '> Raft WAN majority + 2PC RTT',
            '! Cross-region commit: ~85 ms',
            '! Hot keys -> HLC read restarts',
            '# Keep hot tenants co-located',
          ]),
        },
        {
          p2c: p2c({ label: 'slow', tone: 'amber' }),
          c2s1: c2s1({ fromShift: 20, label: 'WAN 2PC', style: 'dashed', tone: 'amber' }),
          c2s2: c2s2({ fromShift: 24, label: 'WAN 2PC', style: 'dashed', tone: 'amber' }),
          s1w: s1w({ label: 'WAN', tone: 'amber' }),
          s2w: s2w({ label: 'WAN', tone: 'amber' }),
        },
        [
          { path: ['p2c'], kind: 'sql', keys: ['A'], bounce: true, back: 'ack', rate: 0.6 },
          { path: ['c2s1'], kind: 'txn', bounce: true, back: 'ack', rate: 0.6 },
          { path: ['c2s2'], kind: 'txn', bounce: true, back: 'ack', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'Sagas',
      chapter: 'solution',
      title: 'Microservice sagas trade distributed locks for compensating actions',
      body: [
        'External APIs cannot join internal 2PC. Sharded engines like <b>Vitess</b> and <b>Neki</b> skip cross-shard 2PC too: Neki’s <code>__neki.tx_mode = \'single\'</code> even rejects multi-shard writes (<code>NK313</code>).',
        'Without distributed locks, teams use a <span class="term">saga</span>: sequential local transactions paired with compensating actions that undo earlier work on failure.',
        'Here Step <code>T1</code> commits a $100 hold locally. When Step <code>T2</code> declines at Fraud API, compensating step <code>C1</code> posts <code>refund_hold</code> in reverse.',
      ],
      callout: {
        kind: 'tip',
        text: 'Compensating actions are domain operations like <code>refund_hold</code>, not database rollbacks: both the hold and its refund stay recorded in the ledger.',
      },
      changes: [
        '+ Orchestrator, Postgres Ledger DB, tx log, and Fraud API',
        '− Txn Raft group, Raft shards, and cross-WAN shard links',
        '~ Commit RTT 85 → 35 ms',
        '~ Active shards 2 → 1',
      ],
      metrics: { rtt: 35, uncertain: 0, shards: 1, balanced: 'Yes' },
      scene: scene(
        {
          payments: payments({ y: 174, sub: 'POST /tx' }),
          orch: orch(),
          ledgerZone: ledgerZone(),
          ledgerDb: ledgerDb({ sub: 'T1 hold · C1 undo', tags: [tag('C1 refund_hold ok', 'green')] }),
          ledgerLog: ledgerLog(2, 'AA', { cells: { 0: 'dim', 1: 'marker' }, marks: [mark(1, 'T1 hold', 'amber'), mark(2, 'C1 refund', 'green')] }),
          fraud: fraud({ sub: 'T2 · declined!', tags: [tag('declined!', 'red')] }),
          info: info('Saga forward + compensate', [
            '1. T1: Ledger commits $100 hold',
            '! 2. T2: Fraud API rejects check',
            '+ 3. C1: Ledger runs refund_hold',
            '# No locks held across HTTP calls',
          ], { y: 408 }),
        },
        {
          p2o: link('payments', 'orch', { label: 'start', fromSide: 'r', toSide: 'l' }),
          o2l: link('orch', 'ledgerDb', { label: 'T1 / C1', fromSide: 'r', toSide: 'l', mid: 0.48, tone: 'green' }),
          o2f: link('orch', 'fraud', { label: 'T2 check', fromSide: 'b', toSide: 'l', labelAt: 0.72, style: 'fail' }),
          l2w: link('ledgerDb', 'ledgerLog', { label: 'ACID', fromSide: 'r', toSide: 'l', tone: 'green' }),
        },
        [
          { path: ['p2o'], kind: 'sql', keys: ['A'], rate: 0.8 },
          { path: ['o2l'], kind: 'abort', keys: ['A'], bounce: true, back: 'ack', rate: 0.8 },
          { path: ['o2f'], kind: 'fail', keys: ['A'], rate: 0.7 },
          { path: ['l2w'], kind: 'wal', keys: ['A'], rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Mid-flight',
      chapter: 'tradeoff',
      title: 'Sagas expose intermediate state while transactions are in flight',
      body: [
        'Unlike 2PC or distributed SQL, a saga gives up cross-service isolation while steps run. Step <code>T1</code> commits immediately so locks never span external HTTP calls.',
        'If Merchant <code>A</code> checks their balance before Fraud rejects and <code>C1</code> posts <code>refund_hold</code>, they briefly see a pending $100 debit.',
        'Production sagas therefore need explicit pending states, idempotency keys on retries, and durable recovery state machines.',
      ],
      callout: {
        kind: 'warn',
        text: 'A saga guarantees eventual balance convergence, not snapshot isolation: design APIs and UI around explicit <code>pending</code> and <code>reversed</code> states.',
      },
      changes: [
        '+ Merchant A reads balance mid-flight',
        '~ tx log records pending debit A before T2 completes',
        '~ Uncertain txns 0 → 1',
        '~ Ledger balanced Yes → Eventual',
      ],
      metrics: { rtt: 35, uncertain: 1, shards: 1, balanced: { v: 'Eventual', tone: 'warn' } },
      scene: scene(
        {
          reader: reader({ tags: [tag('sees -$100!', 'amber')] }),
          payments: payments({ y: 174, sub: 'tx in flight' }),
          orch: orch({ sub: 'awaits Fraud T2' }),
          ledgerZone: ledgerZone({ tone: 'amber', sub: 'intermediate state' }),
          ledgerDb: ledgerDb({ sub: 'A = $400 · pend', tags: [tag('T1 committed', 'amber')] }),
          ledgerLog: ledgerLog(3, 'AAA', { cells: { 0: 'dim', 1: 'marker', 2: 'open' }, marks: [mark(3, 'pending!', 'amber')] }),
          fraud: fraud({ sub: 'T2 · 2 s slow', tags: [tag('slow HTTP...', 'amber')] }),
          info: info('Mid-flight saga visibility', [
            '! T1 committed -> T2 still running',
            '! Merchant A sees -$100 briefly',
            '> Use explicit pending statuses',
            '+ Require idempotency keys on retry',
          ], { y: 408 }),
        },
        {
          r2l: link('reader', 'ledgerDb', { label: 'sees -$100', fromSide: 'r', toSide: 'l', toShift: -12, mid: 0.65, labelAt: 0.42, tone: 'amber' }),
          p2o: link('payments', 'orch', { label: 'start', fromSide: 'r', toSide: 'l' }),
          o2l: link('orch', 'ledgerDb', { label: 'T1 done', fromSide: 'r', toSide: 'l', toShift: 12, mid: 0.5, tone: 'amber' }),
          o2f: link('orch', 'fraud', { label: 'T2 pending', fromSide: 'b', toSide: 'l', labelAt: 0.72, style: 'dashed', tone: 'amber' }),
          l2w: link('ledgerDb', 'ledgerLog', { label: 'ACID', fromSide: 'r', toSide: 'l', tone: 'amber' }),
        },
        [
          { path: ['r2l'], kind: 'query', bounce: true, back: 'txn', rate: 0.9 },
          { path: ['p2o'], kind: 'sql', keys: ['A'], rate: 0.7 },
          { path: ['o2f'], kind: 'txn', keys: ['A'], rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Outbox',
      chapter: 'technique',
      title: 'The outbox pattern makes local writes and events atomic',
      body: [
        'Never update PostgreSQL and call Kafka or Fraud HTTP in two separate steps: a crash in between causes a dual-write split with missing events.',
        'The <span class="term">outbox pattern</span> avoids dual-write drift by inserting each event row into a local database table inside the business transaction before relaying it asynchronously.',
        'An Outbox Relay then streams committed rows using logical replication (<code>wal_level = logical</code>, via <code>pg_replication_slots</code>), delivering at-least-once to idempotent consumers.',
      ],
      callout: {
        kind: 'tip',
        text: 'PostgreSQL 17.12 defaults <code>wal_level</code> to <code>replica</code>; set <code>wal_level = logical</code> to stream <code>outbox</code> commits cleanly without polling.',
      },
      changes: [
        '+ outbox table inside Postgres Ledger and Outbox Relay worker',
        '− Merchant A, Orchestrator, and tx log',
        '~ Payment API writes ledger + outbox in one local ACID tx',
        '~ Commit RTT 35 → 12 ms (illus.)',
        '~ Uncertain txns 1 → 0',
        '~ Ledger balanced Eventual → Yes',
      ],
      metrics: { rtt: 12, uncertain: 0, shards: 1, balanced: 'Yes' },
      scene: step10Scene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: '2PC, distributed SQL, and sagas: what to remember',
      body: [
        '<ul class="takeaways">' +
          '<li><b>Two-phase commit (2PC):</b> <code>PREPARE TRANSACTION</code> and <code>COMMIT PREPARED</code> give cross-shard atomicity, doubling RTT and risking lock blocks if the coordinator crashes.</li>' +
          '<li><b>Distributed SQL:</b> Spanner, CockroachDB, TiDB, and YugabyteDB replicate both shards and transaction records in Raft groups so surviving nodes finish Phase 2.</li>' +
          '<li><b>Distributed clocks:</b> TrueTime pays bounded commit-wait with atomic clocks; HLCs pair NTP with logical counters and restart reads on skew.</li>' +
          '<li><b>Microservice sagas:</b> coordinate external services or sharded engines without 2PC (Vitess, Neki) via local commits plus compensating actions like <code>refund_hold</code>, exposing pending state.</li>' +
          '<li><b>Outbox pattern:</b> write the ledger row and <code>outbox</code> event inside one local ACID transaction, then relay via logical replication.</li>' +
          '</ul>',
      ],
      callout: {
        kind: 'next',
        text: 'Next up: <b>OLTP vs OLAP &amp; Columnar Storage</b>. Why analytical scans trash row-store caches and how columnar layouts compress and scan billions of rows.',
      },
      metrics: { rtt: 12, uncertain: 0, shards: 1, balanced: 'Yes' },
      scene: step10Scene,
    },
  ],
};
