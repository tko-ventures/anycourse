import { box, log, zone, panel, link, tag, mark, scene } from '../../../engine/kit.js';

// Shared Meridian Pay cast (icons & tones fixed per notes/databases/plan.md).
const clients = (o = {}) =>
  box(72, 94, 'Merchant App', { icon: 'users', tone: 'slate', w: 140, ...o });

const payments = (o = {}) =>
  box(72, 224, 'Payment API', { icon: 'card', tone: 'orange', w: 140, ...o });

const webhook = (o = {}) =>
  box(72, 360, 'Webhook', { icon: 'service', tone: 'red', w: 140, ...o });

const idemGate = (o = {}) =>
  box(270, 224, 'Idempotency', { icon: 'lock', tone: 'amber', w: 148, ...o });

const pooler = (o = {}) =>
  box(270, 224, 'PgBouncer', { icon: 'controller', tone: 'blue', w: 148, ...o });

const primaryZone = (o = {}) =>
  zone(498, 194, 236, 324, 'PG 17 Primary', { tone: 'violet', ...o });

const primary = (o = {}) =>
  box(492, o.y ?? 102, 'Primary DB', { icon: 'db', tone: 'violet', w: 184, ...o });

const accountsLog = (o = {}) =>
  log(498, 250, 'accounts (mutable)', {
    slots: 5,
    to: 4,
    keys: 'ABCA',
    offsets: false,
    labelAt: 'top',
    tone: 'red',
    ...o,
  });

const ledgerLog = (o = {}) =>
  log(498, o.y ?? 250, 'ledger_entries', {
    slots: 5,
    to: 4,
    keys: 'ABAB',
    offsets: false,
    labelAt: 'top',
    tone: 'green',
    ...o,
  });

const outboxLog = (o = {}) =>
  log(498, o.y ?? 292, 'outbox', {
    slots: 5,
    to: 5,
    keys: 'ABABC',
    offsets: false,
    labelAt: 'top',
    tone: 'orange',
    ...o,
  });

const partLog = (o = {}) =>
  log(498, 250, 'monthly partitions', {
    slots: 5,
    to: 5,
    offsets: false,
    labelAt: 'top',
    tone: 'teal',
    ...o,
  });

const stripeLog = (o = {}) =>
  log(498, 250, 'stripe buckets', {
    slots: 5,
    to: 5,
    keys: 'AAAAA',
    offsets: false,
    labelAt: 'top',
    tone: 'amber',
    ...o,
  });

const standby = (o = {}) =>
  box(o.x ?? 718, 94, o.label ?? 'Sync Standby', { icon: 'db', tone: 'violet', w: 148, ...o });

const kafka = (o = {}) =>
  box(718, o.y ?? 360, 'Kafka Events', { icon: 'stream', tone: 'blue', w: 148, ...o });

const reporting = (o = {}) =>
  box(718, 224, 'History Reads', { icon: 'chart', tone: 'violet', w: 148, ...o });

const recon = (o = {}) =>
  box(718, 224, o.label ?? 'Bank Recon', { icon: 'shield', tone: 'amber', w: 148, ...o });

const bank = (o = {}) =>
  box(718, 360, 'Bank Clearing', { icon: 'bank', tone: 'green', w: 148, ...o });

const shardBox = (o = {}) =>
  box(718, 224, 'EU Home Shard', { icon: 'db', tone: 'teal', w: 156, ...o });

const info = (title, lines, o = {}) =>
  panel(476, 434, title, lines, { w: 300, ...o });

// Common links.
const c2p = (o = {}) =>
  link('clients', 'payments', { fromSide: 'b', toSide: 't', ...o });

const p2db = (o = {}) =>
  link('payments', 'primary', { fromSide: 'r', toSide: 'l', mid: 0.36, labelAt: 0.42, ...o });

const p2mid = (to, o = {}) =>
  link('payments', to, { fromSide: 'r', toSide: 'l', ...o });

const mid2db = (from, o = {}) =>
  link(from, 'primary', { fromSide: 'r', toSide: 'l', mid: 0.34, labelAt: 0.56, ...o });

const db2log = (to, o = {}) =>
  link('primary', to, { fromSide: 'b', fromShift: 66, toSide: 't', toShift: 66, ...o });

const db2out = (o = {}) =>
  link('primary', 'outboxLog', { fromSide: 'r', fromShift: 12, toSide: 'r', mid: -0.7, tone: 'orange', ...o });

const db2sby = (o = {}) =>
  link('primary', 'standby', { fromSide: 'r', toSide: 'l', ...o });

const step10Scene = scene(
  {
    clients: clients({ sub: 'LSN token reads' }),
    payments: payments({ sub: 'idempotent POST', tags: [tag('key K1', 'green')] }),
    pooler: pooler({ sub: 'txn pooling · 20', tags: [tag('pool_mode', 'green')] }),
    primaryZone: primaryZone({ sub: 'wal_level=logical' }),
    primary: primary({ y: 98, h: 52, load: 0.34, sub: 'ACID + stripes · 12 ms' }),
    ledgerLog: ledgerLog({
      y: 190,
      to: 5,
      keys: 'ABABC',
      cells: { '0-4': 'hot' },
      sub: 'monthly partitions',
    }),
    outboxLog: outboxLog({
      y: 294,
      sub: 'slot 1 / max 10',
    }),
    standby: standby({ sub: 'RPO 0 s · sync' }),
    recon: recon({ label: 'Bank & Recon', icon: 'bank', tone: 'green', sub: 'daily $0 diff', tags: [tag('expand/contract', 'blue')] }),
    kafka: kafka({ y: 360, sub: 'CDC consumers', tags: [tag('$0 drift', 'green')] }),
    info: info('End-to-End Global Ledger (illus.)', [
      '+ Regional shards: 12 ms finality',
      '+ Striped buckets: 6,400 tps',
      '+ Sync standby: 0 s RPO, fenced',
      '+ Outbox CDC + Recon: $0 drift',
    ]),
  },
  {
    c2p: c2p({ label: 'pay / LSN' }),
    p2pool: p2mid('pooler', { label: 'key K1', tone: 'green' }),
    pool2db: mid2db('pooler', { label: '1 tx', tone: 'green' }),
    db2led: db2log('ledgerLog', { tone: 'green' }),
    db2out: db2out({ toShift: -6 }),
    db2sby: db2sby({ label: 'sync', labelAt: 0.68, heads: 'both', tone: 'green' }),
    sby2rec: link('standby', 'recon', { fromSide: 'b', toSide: 't', label: 'audit sum', labelAt: 0.26, tone: 'green' }),
    out2k: link('outboxLog', 'kafka', { fromSide: 'r', fromShift: 6, toSide: 'l', mid: 0.48, labelAt: 0.65, label: 'CDC', tone: 'blue' }),
  },
  [
    { path: ['c2p', 'p2pool', 'pool2db', 'db2led'], kind: 'commit', keys: ['C'], rate: 1.0 },
    { path: ['db2out', 'out2k'], kind: 'record', keys: ['C'], rate: 1.0 },
    { path: ['db2sby'], kind: 'wal', keys: ['C'], bounce: true, back: 'ack', rate: 0.85, speed: 95 },
    { path: ['sby2rec'], kind: 'sql', bounce: true, back: 'ack', rate: 0.7 },
  ],
);

export default {
  id: 'design-payments-ledger',
  title: 'Design a Global Double-Entry Payments Ledger',
  summary: 'Combine idempotency, double-entry rows, sync replication, outbox CDC, and partitioning into one safe ledger.',
  minutes: 11,
  level: 'advanced',
  metrics: [
    { key: 'drift', label: 'Ledger drift', unit: '$', better: 'lower' },
    { key: 'rttMs', label: 'Settlement RTT', unit: 'ms', better: 'lower' },
    { key: 'rpo', label: 'RPO', unit: 's', better: 'lower' },
    { key: 'tps', label: 'Throughput', unit: 'tps', better: 'higher' },
  ],
  legend: [
    ['sql', 'SQL / query'],
    ['dup', 'client retry'],
    ['commit', 'ACID commit'],
    ['lock', 'lock / fence'],
    ['wal', 'WAL sync'],
    ['record', 'outbox CDC'],
    ['ack', 'ACK / reply'],
    ['fail', 'lost / drift'],
  ],
  goals: [
    { text: 'Why UNIQUE idempotency keys stop duplicate client retries', step: 2 },
    { text: 'How append-only double-entry rows preserve balanced ledger invariants', step: 3 },
    { text: 'How canonical lock ordering and PgBouncer pooling protect hot accounts', step: 4 },
    { text: 'How sync replication and outbox logical CDC end crash loss and drift', step: 6 },
    { text: 'How cross-region settlement finality trades off with regional sharding and striping', step: 9 },
  ],
  quiz: [
    {
      q: 'Payment API wraps a transfer inside a single PostgreSQL transaction: insert into <code>idempotency_keys</code>, append balanced <code>ledger_entries</code> rows, and insert into <code>outbox</code>. Why put all three in one commit instead of checking Redis first and calling Kafka afterward?',
      options: [
        'Checking Redis first adds one round trip, whereas PostgreSQL caches keys in shared_buffers',
        'Publishing to Kafka after COMMIT only fails if the database disables wal_level = logical',
        'One atomic commit stops check-then-insert races and crash splits between DB and Kafka',
        'Inserting into three tables automatically turns read committed into serializable mode',
      ],
      answer: 2,
      why: 'Checking an external cache before opening a transaction leaves a race window for duplicate charges, and publishing to Kafka after commit risks losing events if the worker crashes. Putting all three writes in one ACID commit makes deduplication, ledger balance, and event capture all-or-nothing.',
    },
    {
      q: 'Two concurrent payouts transfer between Merchants <code>A</code> and <code>B</code> in opposite orders while 400 serverless workers connect via PgBouncer. Which setup prevents deadlocks and connection exhaustion?',
      options: [
        'Lock rows via ORDER BY account_id FOR UPDATE behind PgBouncer pool_mode = transaction',
        'Raise deadlock_timeout above 1 s and keep PgBouncer in default session pooling mode',
        'Disable row locks in read committed and inspect pg_locks only after payouts fail',
        'Open 400 direct backend processes on PostgreSQL so every worker avoids pooler waits',
      ],
      answer: 0,
      why: 'Locking accounts in canonical <code>account_id</code> order eliminates lock-cycle deadlocks, rather than letting <code>deadlock_timeout</code> (1 s default) abort transactions after waiting. Switching PgBouncer from <code>session</code> to <code>transaction</code> pooling multiplexes 400 bursty workers over small server pools like <code>default_pool_size = 20</code>.',
    },
    {
      q: 'Meridian Pay configures <code>synchronous_commit = on</code> to a fenced standby and raises <code>wal_level</code> from <code>replica</code> to <code>logical</code> for its outbox slot. If the Kafka relay dies for 6 hours while checkouts continue, what happens?',
      options: [
        'PostgreSQL recycles unconsumed logical slot WAL at the next checkpoint to free disk',
        'The synchronous standby promotes itself because the logical slot paused replication',
        'Checkouts stall immediately until the Kafka relay reconnects and drains the slot',
        'Primary retains unconsumed WAL for the logical slot until the relay resumes or disk fills',
      ],
      answer: 3,
      why: 'Asynchronous outbox relay crashes do not block synchronous standby commits, so checkouts keep succeeding with 0 s RPO. However, an unconsumed logical slot in <code>pg_replication_slots</code> pins WAL segments on the primary until the relay resumes or a slot size cap stops retention.',
    },
    {
      q: 'Merchant <code>A</code> sends $500 and refreshes their balance immediately, while finance runs a 6-month ledger report. How should Meridian Pay route both queries and confirm zero external drift?',
      options: [
        'Send both queries to any async replica and update accounts.balance during nightly vacuum',
        'Route fresh balance checks by commit LSN, run reports on partitioned replicas, and reconcile',
        'Run 6-month scans on the primary under SERIALIZABLE so reports see the latest commit',
        'Route both queries to an async replica and confirm external settlement via SUM(delta_cents) = 0',
      ],
      answer: 1,
      why: 'Comparing the write’s <code>pg_current_wal_lsn()</code> token ensures read-your-own-writes freshness, while monthly range partitions and read replicas offload heavy history queries from the primary. Daily reconciliation against bank settlement files proves zero external drift.',
    },
    {
      q: 'Meridian Pay adds European merchants while one flagship US merchant saturates single-row <code>FOR UPDATE</code> lock throughput. Cross-Atlantic synchronous writes jump to 78 ms (illustrative). What scales both latency and TPS?',
      options: [
        'Put all US and EU primaries behind one global coordinator using two-phase commit',
        'Switch synchronous_commit off globally so cross-ocean commits return before disk flush',
        'Shard merchants by home region for local finality and stripe hot accounts into N buckets',
        'Keep one US primary with async standbys and rely on PgBouncer to parallelize row A locks',
      ],
      answer: 2,
      why: 'Co-locating each merchant on a home regional shard keeps synchronous replication local for low settlement finality RTT. Striping hot flagship clearing accounts across <code>N</code> sub-buckets spreads row locks across <code>N</code> concurrent writers.',
    },
  ],
  steps: [
    {
      short: 'Naive v1',
      chapter: 'problem',
      title: 'A naive mutable ledger drifts by $4,200 across four failures',
      body: [
        'Meridian Pay v1 updates <code>accounts.balance</code> in place and calls webhooks right after committing. Under load, four failures compound into $4,200 of ledger drift (illustrative).',
        'Retries double-charge $900, and racing payouts overwrite $1,100. An async standby crash loses $800, while crashed dual-writes miss $1,400 in events.',
      ],
      callout: {
        kind: 'warn',
        text: 'Overwriting one balance counter erases audit history and hides whether drift came from retries, race conditions, crashes, or missed events.',
      },
      metrics: { drift: { v: 4200, tone: 'bad' }, rttMs: 8, rpo: { v: 12, tone: 'bad' }, tps: 800 },
      scene: scene(
        {
          clients: clients({ sub: 'retry ×2 -$900' }),
          payments: payments({ sub: 'UPDATE + HTTP' }),
          webhook: webhook({ sub: 'missed -$1,400', tags: [tag('split crash', 'red')] }),
          primaryZone: primaryZone({ tone: 'red', sub: 'read committed' }),
          primary: primary({ state: 'hot', load: 0.72, sub: 'race loss -$1,100' }),
          accountsLog: accountsLog({
            cells: { 0: 'hot', 3: 'abort' },
            marks: [mark(0, 'overwritten', 'red', 'bottom')],
            sub: 'in-place updates',
          }),
          standby: standby({ label: 'Async Standby', state: 'down', tone: 'red', sub: 'lag 12 s · -$800', tags: [tag('lost on crash', 'red')] }),
          info: info('Why Naive v1 Leaks $4,200 (illus.)', [
            '! Client retries:          -$900',
            '! Mutable balance race:  -$1,100',
            '! Async crash RPO 12 s:    -$800',
            '! Dual-write HTTP split: -$1,400',
          ]),
        },
        {
          c2p: c2p({ label: 'retry ×2', tone: 'red' }),
          p2db: p2db({ label: '1. UPDATE', tone: 'orange' }),
          p2w: link('payments', 'webhook', { fromSide: 'b', toSide: 't', label: '2. HTTP', style: 'fail' }),
          db2acc: db2log('accountsLog', { label: 'overwrite', tone: 'red' }),
          db2sby: db2sby({ label: 'async', style: 'fail' }),
        },
        [
          { path: ['c2p', 'p2db', 'db2acc'], kind: 'dup', keys: ['A'], rate: 1.2 },
          { path: ['p2w'], kind: 'fail', keys: ['A'], rate: 0.9 },
          { path: ['db2sby'], kind: 'fail', keys: ['B'], rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Idempotency',
      chapter: 'solution',
      title: 'Enforce UNIQUE idempotency keys at the database boundary',
      body: [
        'Mobile timeouts cause Merchant App to retry the same $900 payout. Meridian Pay inserts client keys into <code>idempotency_keys</code> guarded by <code>UNIQUE (merchant_id, idempotency_key)</code>.',
        'Sharing the transfer transaction means duplicate retries hit unique error <code>23505</code> (or <code>ON CONFLICT</code>), abort cleanly, and replay the stored receipt. Ledger drift drops from $4,200 to $3,300 (illustrative).',
      ],
      callout: {
        kind: 'tip',
        text: 'Never check an external cache for duplicates before opening a transaction: a race window between check and insert still allows double charges.',
      },
      changes: [
        '+ Idempotency boundary',
        '~ Merchant App retry K1 replays stored result',
        '~ Ledger drift 4200 → 3300',
        '~ Settlement RTT 8 → 9 ms',
        '~ Throughput 800 → 780 tps',
      ],
      metrics: { drift: { v: 3300, tone: 'warn' }, rttMs: 9, rpo: { v: 12, tone: 'bad' }, tps: 780 },
      scene: scene(
        {
          clients: clients({ sub: 'retry key K1' }),
          payments: payments({ sub: 'BEGIN + key K1' }),
          webhook: webhook({ sub: 'missed -$1,400', tags: [tag('split crash', 'red')] }),
          idemGate: idemGate({ sub: 'UNIQUE (m, key)', tags: [tag('23505 dedupe', 'green')] }),
          primaryZone: primaryZone({ tone: 'amber', sub: 'retry safe' }),
          primary: primary({ load: 0.62, sub: 'still races -$1,100' }),
          accountsLog: accountsLog({
            cells: { 0: 'hot', 3: 'abort' },
            marks: [mark(0, 'overwritten', 'red', 'bottom')],
            sub: 'still mutable',
          }),
          standby: standby({ label: 'Async Standby', state: 'down', tone: 'red', sub: 'lag 12 s · -$800', tags: [tag('lost on crash', 'red')] }),
          info: info('Same-Txn Idempotency Guard', [
            '+ UNIQUE (merchant_id, key)',
            '+ Retry hits 23505 unique error',
            '+ Replays stored receipt (-$900)',
            '! Still $3,300 drift remaining',
          ]),
        },
        {
          c2p: c2p({ label: 'retry K1', tone: 'amber' }),
          p2id: p2mid('idemGate', { label: 'key K1', tone: 'amber' }),
          id2db: mid2db('idemGate', { label: '1× write', tone: 'orange' }),
          p2w: link('payments', 'webhook', { fromSide: 'b', toSide: 't', label: '2. HTTP', style: 'fail' }),
          db2acc: db2log('accountsLog', { label: 'overwrite', tone: 'red' }),
          db2sby: db2sby({ label: 'async', style: 'fail' }),
        },
        [
          { path: ['c2p', 'p2id'], kind: 'dup', bounce: true, back: 'ack', rate: 1.3 },
          { path: ['id2db', 'db2acc'], kind: 'sql', keys: ['A'], rate: 0.8 },
          { path: ['p2w'], kind: 'fail', keys: ['A'], rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Double-entry',
      chapter: 'solution',
      title: 'Append immutable double-entry rows instead of mutating balances',
      body: [
        'Meridian Pay replaces mutable <code>balance</code> overwrites with append-only <code>transfers</code> (<code>CHECK (amount_cents &gt; 0)</code>) and <code>ledger_entries</code> tables. One ACID commit writes paired debit and credit rows.',
        'Signed entries sum to zero per transfer (<code>SUM(delta_cents) = 0</code>), ending the $1,100 lost-update bug and lowering drift to $2,200 (illustrative).',
      ],
      callout: {
        kind: 'insight',
        text: 'To refund or correct a posted entry, append an inverse transfer rather than editing history: the ledger remains an immutable financial log.',
      },
      changes: [
        '− accounts (mutable)',
        '+ ledger_entries (double-entry)',
        '~ Primary DB appends paired zero-sum rows',
        '~ Ledger drift 3300 → 2200',
        '~ Settlement RTT 9 → 11 ms',
        '~ Throughput 780 → 720 tps',
      ],
      metrics: { drift: { v: 2200, tone: 'warn' }, rttMs: 11, rpo: { v: 12, tone: 'bad' }, tps: 720 },
      scene: scene(
        {
          clients: clients({ sub: 'transfer A → B' }),
          payments: payments({ sub: '1 ACID tx' }),
          webhook: webhook({ sub: 'missed -$1,400', tags: [tag('split crash', 'red')] }),
          idemGate: idemGate({ sub: 'UNIQUE (m, key)', tags: [tag('retry safe', 'green')] }),
          primaryZone: primaryZone({ tone: 'violet', sub: 'append-only' }),
          primary: primary({ load: 0.44, sub: 'transfers + entries' }),
          ledgerLog: ledgerLog({
            cells: { '0-1': 'hot', '2-3': 'hot' },
            marks: [mark(0, 'A -100', 'orange', 'bottom'), mark(2, 'B +100', 'green', 'bottom')],
            sub: 'SUM(delta_cents) = 0',
          }),
          standby: standby({ label: 'Async Standby', state: 'down', tone: 'red', sub: 'lag 12 s · -$800', tags: [tag('lost on crash', 'red')] }),
          info: info('Double-Entry Schema Invariant', [
            '+ transfers (amount_cents > 0)',
            '+ ledger_entries (debit + credit)',
            '+ SUM(delta_cents) = 0 per tx',
            '! Async + dual-write: $2,200 left',
          ]),
        },
        {
          c2p: c2p({ label: 'transfer' }),
          p2id: p2mid('idemGate', { label: 'key K1', tone: 'green' }),
          id2db: mid2db('idemGate', { label: 'INSERT', tone: 'green' }),
          p2w: link('payments', 'webhook', { fromSide: 'b', toSide: 't', label: '2. HTTP', style: 'fail' }),
          db2led: db2log('ledgerLog', { label: 'zero-sum', tone: 'green' }),
          db2sby: db2sby({ label: 'async', style: 'fail' }),
        },
        [
          { path: ['c2p', 'p2id', 'id2db', 'db2led'], kind: 'commit', keys: ['A', 'B'], rate: 1.0 },
          { path: ['p2w'], kind: 'fail', keys: ['A'], rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Locks & pool',
      chapter: 'technique',
      title: 'Canonical lock ordering and PgBouncer pooling protect hot accounts',
      body: [
        'PostgreSQL 17.12 defaults <code>default_transaction_isolation</code> to <code>read committed</code> and <code>deadlock_timeout</code> to <code>1 s</code>. To prevent overdrafts, lock both accounts via <code>ORDER BY account_id FOR UPDATE</code>, or retry <code>SERIALIZABLE</code> write skew.',
        'PgBouncer changes <code>pool_mode</code> from <code>session</code> default to <code>transaction</code> (<code>default_pool_size = 20</code>), lifting throughput to 1,450 tps (illustrative).',
      ],
      callout: {
        kind: 'tip',
        text: 'Transaction pooling returns a backend right after <code>COMMIT</code>, so avoid session-scoped temporary tables or untracked prepared statements.',
      },
      changes: [
        '− Idempotency (kept inside DB tx)',
        '+ PgBouncer',
        '~ ledger_entries enforces canonical lock order',
        '~ Settlement RTT 11 → 10 ms',
        '~ Throughput 720 → 1450 tps',
      ],
      metrics: { drift: { v: 2200, tone: 'warn' }, rttMs: 10, rpo: { v: 12, tone: 'bad' }, tps: 1450 },
      scene: scene(
        {
          clients: clients({ sub: '400 workers' }),
          payments: payments({ sub: 'ordered locks' }),
          webhook: webhook({ sub: 'missed -$1,400', tags: [tag('split crash', 'red')] }),
          pooler: pooler({ sub: 'txn pooling · 20', tags: [tag('pool_mode', 'green')] }),
          primaryZone: primaryZone({ tone: 'violet', sub: 'deadlock 1 s' }),
          primary: primary({ load: 0.48, sub: 'FOR UPDATE ordered' }),
          ledgerLog: ledgerLog({
            to: 5,
            keys: 'ABABC',
            cells: { '3-4': 'hot' },
            marks: [mark(3, 'A then B', 'amber', 'bottom')],
            sub: 'or SERIALIZABLE',
          }),
          standby: standby({ label: 'Async Standby', state: 'down', tone: 'red', sub: 'lag 12 s · -$800', tags: [tag('lost on crash', 'red')] }),
          info: info('Hot-Account Lock & Pool Rules', [
            '+ ORDER BY account_id FOR UPDATE',
            '+ Or SERIALIZABLE + retry loop',
            '+ pool_mode = transaction',
            '# default_pool_size = 20 vs session',
          ]),
        },
        {
          c2p: c2p({ label: '400 burst' }),
          p2pool: p2mid('pooler', { label: 'pool', tone: 'blue' }),
          pool2db: mid2db('pooler', { label: '20 slots', tone: 'blue' }),
          p2w: link('payments', 'webhook', { fromSide: 'b', toSide: 't', label: '2. HTTP', style: 'fail' }),
          db2led: db2log('ledgerLog', { label: 'ordered', labelAt: 0.76, tone: 'amber' }),
          db2sby: db2sby({ label: 'async', style: 'fail' }),
        },
        [
          { path: ['c2p', 'p2pool', 'pool2db'], kind: 'lock', keys: ['A', 'B', 'C'], rate: 1.5 },
          { path: ['db2led'], kind: 'commit', keys: ['C'], rate: 1.1 },
          { path: ['p2w'], kind: 'fail', keys: ['A'], rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Sync & fence',
      chapter: 'solution',
      title: 'Synchronous replication and fenced failover achieve zero RPO',
      body: [
        'With <code>synchronous_standby_names</code> listing a standby, <code>synchronous_commit = on</code> (default) waits for standby WAL flush before committing. RPO drops to 0 s and drift falls to $1,400 at 14 ms RTT (illustrative).',
        'Use <code>remote_apply</code> when standbys must serve immediate reads. Raft or lease fencing isolates crashed primaries against split-brain.',
      ],
      callout: {
        kind: 'insight',
        text: 'Fencing ensures a network-partitioned former primary cannot keep accepting writes after the synchronous standby promotes.',
      },
      changes: [
        '~ Async Standby → Sync Standby (synchronous_commit = on)',
        '~ Ledger drift 2200 → 1400',
        '~ Settlement RTT 10 → 14 ms',
        '~ RPO 12 → 0 s',
        '~ Throughput 1450 → 1200 tps',
      ],
      metrics: { drift: { v: 1400, tone: 'warn' }, rttMs: 14, rpo: 0, tps: 1200 },
      scene: scene(
        {
          clients: clients({ sub: '400 workers' }),
          payments: payments({ sub: 'ordered locks' }),
          webhook: webhook({ sub: 'missed -$1,400', tags: [tag('split crash', 'red')] }),
          pooler: pooler({ sub: 'txn pooling · 20', tags: [tag('pool_mode', 'green')] }),
          primaryZone: primaryZone({ tone: 'violet', sub: 'sync fenced' }),
          primary: primary({ load: 0.42, sub: 'sync WAL + Raft fence' }),
          ledgerLog: ledgerLog({
            to: 5,
            keys: 'ABABC',
            cells: { '3-4': 'hot' },
            marks: [mark(4, 'sync flushed', 'green', 'bottom')],
            sub: 'or remote_apply',
          }),
          standby: standby({ sub: 'sync · fenced', tags: [tag('RPO = 0 s', 'green')] }),
          info: info('Sync Replication & Fencing', [
            '+ synchronous_commit = on (0 RPO)',
            '+ remote_apply = replay visible',
            '+ Raft/lease fences old primary',
            '! Dual-write HTTP still -$1,400',
          ]),
        },
        {
          c2p: c2p({ label: 'transfer' }),
          p2pool: p2mid('pooler', { label: 'pool', tone: 'blue' }),
          pool2db: mid2db('pooler', { label: '1 tx', tone: 'green' }),
          p2w: link('payments', 'webhook', { fromSide: 'b', toSide: 't', label: '2. HTTP', style: 'fail' }),
          db2led: db2log('ledgerLog', { label: 'ACID', tone: 'green' }),
          db2sby: db2sby({ label: 'sync', heads: 'both', tone: 'green' }),
        },
        [
          { path: ['c2p', 'p2pool', 'pool2db', 'db2sby'], kind: 'wal', keys: ['C'], bounce: true, back: 'ack', rate: 1.0 },
          { path: ['p2w'], kind: 'fail', keys: ['A'], rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Outbox CDC',
      chapter: 'solution',
      title: 'Transactional outbox and logical replication end dual-write drift',
      body: [
        'Direct HTTP calls after commit still leak $1,400 on crash. Payment API now inserts into <code>outbox</code> in the same ACID transaction as <code>ledger_entries</code>, boosting throughput to 1,600 tps.',
        'Setting <code>wal_level = logical</code> (overriding <code>replica</code> default) lets a relay read a slot (<code>max_replication_slots = 10</code> default), reaching $0 drift.',
      ],
      callout: {
        kind: 'warn',
        text: 'Monitor <code>pg_replication_slots</code> and cap WAL retention: an offline relay keeps a logical slot pinned and can fill <code>pg_wal</code> on disk.',
      },
      changes: [
        '− Webhook',
        '+ outbox',
        '+ Kafka Events',
        '~ PG 17 Primary sets wal_level = logical',
        '~ Ledger drift 1400 → 0',
        '~ Settlement RTT 14 → 15 ms',
        '~ Throughput 1200 → 1600 tps',
      ],
      metrics: { drift: 0, rttMs: 15, rpo: 0, tps: 1600 },
      scene: scene(
        {
          clients: clients({ sub: '400 workers' }),
          payments: payments({ sub: 'ledger + outbox' }),
          pooler: pooler({ sub: 'txn pooling · 20', tags: [tag('pool_mode', 'green')] }),
          primaryZone: primaryZone({ sub: 'wal_level=logical' }),
          primary: primary({ y: 98, h: 52, load: 0.44, sub: '1 commit · 0 split' }),
          ledgerLog: ledgerLog({
            y: 190,
            to: 5,
            keys: 'ABABC',
            cells: { '3-4': 'hot' },
            sub: 'zero-sum rows',
          }),
          outboxLog: outboxLog({
            y: 294,
            cells: { '3-4': 'hot' },
            sub: 'slot 1 / max 10',
          }),
          standby: standby({ sub: 'sync commit = on', tags: [tag('RPO = 0 s', 'green')] }),
          kafka: kafka({ y: 360, sub: 'idempotent relay', tags: [tag('$0 drift', 'green')] }),
          info: info('Transactional Outbox via CDC', [
            '+ Insert ledger + outbox in 1 tx',
            '+ wal_level = logical (vs replica)',
            '+ max_replication_slots = 10 def.',
            '+ Relay at-least-once → $0 drift',
          ]),
        },
        {
          c2p: c2p({ label: 'transfer' }),
          p2pool: p2mid('pooler', { label: 'key K1', tone: 'green' }),
          pool2db: mid2db('pooler', { label: '1 tx', tone: 'green' }),
          db2led: db2log('ledgerLog', { tone: 'green' }),
          db2out: db2out({ toShift: -6 }),
          db2sby: db2sby({ label: 'sync', labelAt: 0.68, heads: 'both', tone: 'green' }),
          out2k: link('outboxLog', 'kafka', { fromSide: 'r', fromShift: 6, toSide: 'l', mid: 0.48, labelAt: 0.65, label: 'CDC', tone: 'blue' }),
        },
        [
          { path: ['c2p', 'p2pool', 'pool2db', 'db2led'], kind: 'commit', keys: ['C'], rate: 1.0 },
          { path: ['db2out', 'out2k'], kind: 'record', keys: ['C'], rate: 1.0 },
          { path: ['db2sby'], kind: 'wal', keys: ['C'], bounce: true, back: 'ack', rate: 0.85, speed: 95 },
        ],
      ),
    },
    {
      short: 'Scale & parts',
      chapter: 'technique',
      title: 'LSN read tokens, replicas, and monthly partitions scale history',
      body: [
        'Writes return <code>pg_current_wal_lsn()</code> so balance checks wait for standby replay (or hit primary) for read-your-own-writes. Read replicas offload heavy multi-month statements.',
        'Monthly range partitions on <code>ledger_entries</code> keep hot indexes in RAM via partition pruning. Detaching old months archives history cleanly, lifting throughput to 2,400 tps (12 ms RTT).',
      ],
      callout: {
        kind: 'tip',
        text: 'PostgreSQL 17.12 defaults <code>block_size</code> to 8192 bytes; keeping only the active month’s B+Tree leaves in <code>shared_buffers</code> avoids cold disk reads.',
      },
      changes: [
        '− outbox (off-canvas)',
        '− Kafka Events (off-canvas)',
        '− ledger_entries (now partitioned)',
        '+ monthly partitions',
        '+ History Reads',
        '~ Sync Standby serves LSN-checked & historical reads',
        '~ Settlement RTT 15 → 12 ms',
        '~ Throughput 1600 → 2400 tps',
      ],
      metrics: { drift: 0, rttMs: 12, rpo: 0, tps: 2400 },
      scene: scene(
        {
          clients: clients({ sub: 'LSN >= 0/1A40' }),
          payments: payments({ sub: 'returns LSN' }),
          pooler: pooler({ sub: 'txn pooling · 20', tags: [tag('pool_mode', 'green')] }),
          primaryZone: primaryZone({ sub: 'range partitions' }),
          primary: primary({ load: 0.36, sub: 'writes + LSN token' }),
          partLog: partLog({
            cells: { '0-1': 'dim', '2-3': 'dim', 4: 'hot' },
            marks: [mark(0, 'DETACH', 'slate', 'bottom'), mark(4, 'hot pruned', 'green', 'bottom')],
            sub: 'ledger · monthly',
          }),
          standby: standby({ sub: 'offloads · LSN' }),
          reporting: reporting({ sub: '6-mo statements', tags: [tag('pruned scan', 'blue')] }),
          info: info('LSN Routing & Monthly Partitions', [
            '+ Fresh check: LSN >= commit pos',
            '+ History scans → read replica',
            '+ Partition pruning: hot B+Tree',
            '+ DETACH PARTITION archives fast',
          ]),
        },
        {
          c2p: c2p({ label: 'LSN read' }),
          p2pool: p2mid('pooler', { label: 'key K1', tone: 'green' }),
          pool2db: mid2db('pooler', { label: '1 tx', tone: 'green' }),
          db2part: db2log('partLog', { label: 'current', labelAt: 0.28, tone: 'teal' }),
          db2sby: db2sby({ label: 'sync', labelAt: 0.68, heads: 'both', tone: 'green' }),
          sby2rep: link('standby', 'reporting', { fromSide: 'b', toSide: 't', label: 'statements', labelAt: 0.76, heads: 'both', tone: 'violet' }),
        },
        [
          { path: ['c2p', 'p2pool', 'pool2db'], kind: 'sql', bounce: true, back: 'ack', rate: 1.0 },
          { path: ['db2part'], kind: 'commit', rate: 0.9 },
          { path: ['db2sby'], kind: 'wal', bounce: true, back: 'ack', rate: 0.85, speed: 95 },
          { path: ['sby2rep'], kind: 'sql', bounce: true, back: 'ack', rate: 1.1 },
        ],
      ),
    },
    {
      short: 'Recon & DDL',
      chapter: 'technique',
      title: 'Automated reconciliation and expand-and-contract guard invariants',
      body: [
        '<span class="term">Reconciliation</span> is the automated process that compares internal ledger sums against external bank settlement files to detect any mismatch. The recon worker reads the standby to confirm $0 drift.',
        'Schema changes use expand and contract: add nullable columns, backfill, add <code>NOT VALID</code> constraints plus <code>VALIDATE CONSTRAINT</code>, and swap readers.',
      ],
      callout: {
        kind: 'insight',
        text: 'Checking <code>SUM(delta_cents) = 0</code> inside PostgreSQL proves internal math, whereas daily bank reconciliation proves external money moved identically.',
      },
      changes: [
        '− History Reads',
        '+ Bank Recon',
        '+ Bank Clearing',
        '~ monthly partitions run expand-and-contract DDL',
      ],
      metrics: { drift: 0, rttMs: 12, rpo: 0, tps: 2400 },
      scene: scene(
        {
          clients: clients({ sub: 'LSN >= 0/1A40' }),
          payments: payments({ sub: 'dual-writes col' }),
          pooler: pooler({ sub: 'txn pooling · 20', tags: [tag('pool_mode', 'green')] }),
          primaryZone: primaryZone({ sub: 'expand/contract' }),
          primary: primary({ load: 0.34, sub: 'NOT VALID + VALIDATE' }),
          partLog: partLog({
            cells: { '0-1': 'dim', '2-3': 'dim', 4: 'hot' },
            marks: [mark(4, 'dual-write', 'blue', 'bottom')],
            sub: 'backfill + swap',
          }),
          standby: standby({ sub: 'recon reads here' }),
          recon: recon({ sub: 'ledger vs bank' }),
          bank: bank({ sub: 'clearing file', tags: [tag('$0 drift verified', 'green')] }),
          info: info('Continuous Recon & Safe DDL', [
            '+ Recon: ledger sum vs bank file',
            '+ Expand: ADD nullable + dual-write',
            '+ NOT VALID + VALIDATE CONSTRAINT',
            '+ Contract: drop old col cleanly',
          ]),
        },
        {
          c2p: c2p({ label: 'traffic' }),
          p2pool: p2mid('pooler', { label: 'key K1', tone: 'green' }),
          pool2db: mid2db('pooler', { label: 'no lock', tone: 'green' }),
          db2part: db2log('partLog', { label: 'backfill', tone: 'blue' }),
          db2sby: db2sby({ label: 'sync', heads: 'both', tone: 'green' }),
          sby2rec: link('standby', 'recon', { fromSide: 'b', toSide: 't', label: 'sum', tone: 'amber' }),
          rec2bank: link('recon', 'bank', { fromSide: 'b', toSide: 't', label: 'diff = $0', labelAt: 0.76, heads: 'both', tone: 'green' }),
        },
        [
          { path: ['c2p', 'p2pool', 'pool2db', 'db2part'], kind: 'commit', rate: 1.0 },
          { path: ['db2sby', 'sby2rec'], kind: 'sql', rate: 0.9 },
          { path: ['rec2bank'], kind: 'ack', bounce: true, back: 'ack', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Global vs hot',
      chapter: 'tradeoff',
      title: 'Cross-region finality latency vs regional sharding and sub-account striping',
      body: [
        '<span class="term">Settlement finality</span> is the point when a recorded transfer becomes irrevocable and guaranteed to survive failures. Cross-ocean synchronous replication lifts illustrative RTT from 12 ms to 78 ms.',
        'One hot merchant row also caps throughput at 650 tps (illustrative). Regional sharding restores local finality while sub-account striping spreads hot rows across N buckets.',
      ],
      callout: {
        kind: 'warn',
        text: 'Only route transactions across regions when debit and credit accounts live in different continents; keep domestic payments inside one regional shard.',
      },
      changes: [
        '− monthly partitions',
        '− Bank Recon',
        '− Bank Clearing',
        '+ stripe buckets',
        '+ EU Home Shard',
        '~ WAN Standby in EU-West (+66 ms WAN)',
        '~ Settlement RTT 12 → 78 ms',
        '~ Throughput 2400 → 650 tps',
      ],
      metrics: { drift: 0, rttMs: { v: 78, tone: 'bad' }, rpo: 0, tps: { v: 650, tone: 'warn' } },
      scene: scene(
        {
          clients: clients({ sub: 'hot A · US + EU' }),
          payments: payments({ sub: '1,200 req/s A' }),
          pooler: pooler({ sub: 'queues on A lock', tags: [tag('lock queue!', 'amber')] }),
          primaryZone: primaryZone({ tone: 'amber', sub: 'US-East · hot A' }),
          primary: primary({ state: 'hot', load: 0.92, sub: 'FOR UPDATE serial A' }),
          stripeLog: stripeLog({
            cells: { 0: 'hot', '1-4': 'open' },
            marks: [mark(0, 'hot A', 'red', 'bottom'), mark(4, 'stripe A_0..4', 'green', 'bottom')],
            sub: 'A_0..A_N buckets',
          }),
          standby: standby({ label: 'WAN Standby', x: 722, tone: 'amber', sub: 'EU-West (+66 ms)', tags: [tag('78 ms finality', 'amber')] }),
          shardBox: shardBox({ sub: 'EU primary + sync', tags: [tag('12 ms local', 'green')] }),
          info: info('WAN Finality vs Hot-Row Limit', [
            '! Cross-ocean sync: 78 ms RTT',
            '! 1 hot row lock caps at 650 tps',
            '+ Regional shard → 12 ms local',
            '+ Stripe A → A_0..A_N buckets',
          ]),
        },
        {
          c2p: c2p({ label: 'burst A', tone: 'amber' }),
          p2pool: p2mid('pooler', { label: 'queue', tone: 'amber' }),
          pool2db: mid2db('pooler', { label: 'wait', tone: 'amber' }),
          db2str: db2log('stripeLog', { label: 'stripe N', labelAt: 0.76, tone: 'teal' }),
          db2sby: db2sby({ label: '78 ms', labelAt: 0.68, heads: 'both', style: 'dashed', tone: 'amber' }),
        },
        [
          { path: ['c2p', 'p2pool', 'pool2db'], kind: 'lock', keys: ['A'], rate: 1.5 },
          { path: ['db2sby'], kind: 'wal', keys: ['A'], bounce: true, back: 'ack', rate: 0.75, speed: 95 },
          { path: ['db2str'], kind: 'commit', keys: ['A'], rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Full design',
      chapter: 'insight',
      title: 'Meridian Pay’s global double-entry ledger end to end',
      body: [
        'Regional shards give local 12 ms settlement finality and 0 s RPO via synchronous standbys. PgBouncer pooling, idempotency keys, lock ordering, and striped buckets reach 6,400 tps (illustrative).',
        'Monthly partitioned double-entry tables pair with outbox logical replication to Kafka, while replicas power LSN-checked statements and daily bank reconciliation verifies $0 drift.',
      ],
      callout: {
        kind: 'tip',
        text: 'Every piece closes one failure mode: idempotency stops retries, double-entry stops overwrites, sync standby stops crash loss, and outbox stops dual-write splits.',
      },
      changes: [
        '− stripe buckets',
        '− EU Home Shard',
        '+ ledger_entries',
        '+ outbox',
        '+ Bank & Recon',
        '+ Kafka Events',
        '~ WAN Standby returns to local Sync Standby (12 ms)',
        '~ Settlement RTT 78 → 12 ms',
        '~ Throughput 650 → 6400 tps',
      ],
      metrics: { drift: 0, rttMs: 12, rpo: 0, tps: 6400 },
      scene: step10Scene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Designing a global payments ledger: what to remember',
      body: [
        '<ul class="takeaways">' +
          '<li><b>Idempotency + double-entry:</b> enforce <code>UNIQUE (merchant_id, idempotency_key)</code> and append zero-sum debit/credit rows inside one ACID commit instead of mutating balances.</li>' +
          '<li><b>Concurrency + pooling:</b> order locked rows canonically (or retry <code>SERIALIZABLE</code>) behind PgBouncer <code>pool_mode = transaction</code> to avoid deadlocks and backend bloat.</li>' +
          '<li><b>Durability + outbox CDC:</b> pair <code>synchronous_commit = on</code> (<code>RPO = 0 s</code>) with fenced failover and a transactional <code>outbox</code> streamed via <code>wal_level = logical</code>.</li>' +
          '<li><b>Read scale + invariants:</b> route fresh reads by LSN, offload history to monthly partitioned replicas, evolve schemas via expand-and-contract, and run daily bank reconciliation.</li>' +
          '<li><b>Global trade-offs:</b> co-locate merchants on regional shards for low settlement finality RTT and stripe hot clearing accounts across sub-buckets.</li>' +
          '</ul>',
      ],
      callout: {
        kind: 'next',
        text: 'Next up: <b>Design a High-Scale Operational &amp; Analytics Platform</b>. Pair sub-10 ms OLTP checkouts with CDC-fed columnar analytics and vector fraud scoring.',
      },
      metrics: { drift: 0, rttMs: 12, rpo: 0, tps: 6400 },
      scene: step10Scene,
    },
  ],
};
