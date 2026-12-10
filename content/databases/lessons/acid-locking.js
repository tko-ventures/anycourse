import { box, log, zone, panel, link, tag, mark, scene } from '../../../engine/kit.js';

// Shared Meridian Pay cast (icons & tones fixed per notes/databases/plan.md).
const payments = (o = {}) => box(84, 112, 'Payment API', { icon: 'card', tone: 'orange', ...o });
const settlement = (o = {}) => box(84, 256, 'Settlement', { icon: 'bank', tone: 'green', ...o });
const migrator = (o = {}) => box(84, 256, 'Migration Job', { icon: 'service', tone: 'blue', ...o });
const reporting = (o = {}) => box(84, 390, 'Reporting BI', { icon: 'chart', tone: 'violet', ...o });

const dbZone = (o = {}) =>
  zone(515, 250, 558, 480, 'PostgreSQL 17.12 Primary', { tone: 'violet', ...o });

const db = (o = {}) => box(330, 112, 'DB Engine', { icon: 'db', tone: 'violet', ...o });
const locks = (o = {}) => box(330, 256, 'Lock Manager', { icon: 'lock', tone: 'amber', ...o });

const accounts = (o = {}) =>
  log(696, 112, 'accounts', {
    slots: 6,
    to: 6,
    keys: ['A', 'B', 'C', 'D', 'E', 'F'],
    offsets: false,
    tone: 'teal',
    sub: 'balance_cents >= 0',
    ...o,
  });

const pgWal = (to, keys, o = {}) =>
  log(681, 256, 'pg_wal', {
    from: 100,
    to,
    slots: 5,
    keys,
    tone: 'orange',
    sub: 'sequential log',
    ...o,
  });

const lockQueue = (to, keys, o = {}) =>
  log(681, 256, 'Lock queue', {
    slots: 5,
    to,
    keys,
    offsets: false,
    tone: 'amber',
    sub: 'FIFO wait line',
    ...o,
  });

const infoPanel = (title, lines, o = {}) => panel(648, 408, title, lines, { w: 266, ...o });

const p2d = (o = {}) => link('payments', 'db', { fromSide: 'r', toSide: 'l', ...o });
const s2l = (o = {}) => link('settlement', 'locks', { fromSide: 'r', toSide: 'l', ...o });
const m2l = (o = {}) => link('migrator', 'locks', { fromSide: 'r', toSide: 'l', ...o });
const r2l = (o = {}) =>
  link('reporting', 'locks', { fromSide: 'r', toSide: 'b', tone: 'violet', labelAt: 0.35, ...o });
const d2l = (o = {}) =>
  link('db', 'locks', { fromSide: 'b', toSide: 't', labelAt: 0.48, ...o });
const d2a = (o = {}) =>
  link('db', 'accounts', { fromSide: 'r', toSide: 'l', labelAt: 0.52, ...o });
const d2w = (o = {}) =>
  link('db', 'pgWal', {
    fromSide: 'r',
    toSide: 'l',
    fromShift: 12,
    mid: 0.25,
    labelAt: 0.68,
    ...o,
  });
const l2a = (o = {}) =>
  link('locks', 'accounts', { fromSide: 'r', toSide: 'b', toCell: 0, labelAt: 0.36, ...o });
const l2q = (o = {}) =>
  link('locks', 'lockQueue', { fromSide: 'r', toSide: 'l', labelAt: 0.48, ...o });
const q2a = (o = {}) =>
  link('lockQueue', 'accounts', { fromSide: 't', toSide: 'b', labelAt: 0.5, ...o });

const resolvedScene = scene(
  {
    payments: payments({ sub: 'live SELECTs', tags: [tag('AS reads flowing', 'green')] }),
    migrator: migrator({ sub: 'lock_timeout = 2s', tags: [tag('aborted fast', 'amber')] }),
    reporting: reporting({ sub: '12 s SELECT', tags: [tag('finishing safely', 'violet')] }),
    dbZone: dbZone({ sub: 'queue cleared · traffic safe' }),
    db: db({ sub: 'serves SELECTs' }),
    locks: locks({ sub: 'lock_timeout = 2s', tags: [tag('no DDL pileup', 'green')] }),
    accounts: accounts({ cells: { '0-5': 'hot' }, marks: [mark(0, 'AS shared', 'green')] }),
    lockQueue: lockQueue(5, ['AS', 'AE', 'AS', 'AS', 'AS'], {
      tone: 'teal',
      sub: 'ALTER timed out',
      cells: { 0: 'hot', 1: 'abort', '2-4': 'hot' },
      marks: [
        mark(0, 'Report', 'green'),
        mark(1, '2s timeout', 'amber'),
        mark(2, 'SELECTs run', 'green', 'bottom'),
      ],
    }),
    infoPanel: infoPanel('Safe DDL Guardrails', [
      '+ SET lock_timeout = \'2s\' (def 0)',
      '+ ALTER aborts, queue drains',
      '+ Query pg_locks for waits',
      '+ Call pg_blocking_pids(pid)',
    ]),
  },
  {
    p2d: p2d({ label: 'SELECT ok', tone: 'green' }),
    d2a: d2a({ label: 'AS shared', tone: 'green' }),
    m2l: m2l({ label: '2s timeout', style: 'dashed', tone: 'amber' }),
    r2l: r2l({ label: 'holds AS' }),
    l2q: l2q({ label: 'cleared', tone: 'green' }),
    q2a: q2a({ label: 'AS active', tone: 'green', fromCell: 4, toCell: 4 }),
  },
  [
    { path: ['p2d', 'd2a'], kind: 'sql', keys: ['A', 'C', 'D'], bounce: true, back: 'ack', rate: 1.5 },
    { path: ['r2l', 'l2q', 'q2a'], kind: 'sql', rate: 0.6 },
    { path: ['-m2l'], kind: 'abort', rate: 0.5 },
  ],
);

export default {
  id: 'acid-locking',
  title: 'ACID, Locks & Deadlocks',
  summary: 'How ACID guarantees, row locks, cycle detection, and DDL lock queues protect data or freeze traffic.',
  minutes: 10,
  level: 'beginner',
  metrics: [
    { key: 'txns', label: 'Active txns' },
    { key: 'blocked', label: 'Blocked queries', better: 'lower' },
    { key: 'deadlocks', label: 'Deadlocks', better: 'lower' },
    { key: 'waitMs', label: 'Wait time', unit: 'ms', better: 'lower' },
  ],
  legend: [
    ['sql', 'SQL statement'],
    ['wal', 'WAL record'],
    ['lock', 'lock hold / wait'],
    ['commit', 'COMMIT'],
    ['ack', 'response'],
    ['abort', 'rollback / timeout'],
  ],
  goals: [
    { text: 'What the four ACID guarantees protect in every transfer', step: 2 },
    { text: 'How row locks serialize one account without blocking others', step: 3 },
    { text: 'Why opposite lock orders form a deadlock cycle', step: 4 },
    { text: 'How canonical lock ordering prevents deadlocks', step: 6 },
    { text: 'Why waiting DDL stalls reads in a lock queue', step: 8 },
    { text: 'How lock_timeout and pg_locks prevent DDL lock pileups', step: 9 },
  ],
  quiz: [
    {
      q: 'Meridian Pay debits Account <code>A</code> ($100) and credits <code>B</code> ($100) in one transaction. Power drops right after <code>A</code> updates in RAM, before <code>COMMIT</code>. What happens on recovery?',
      options: [
        'Account A stays debited by $100 while B remains unchanged until an operator fixes it',
        'Atomicity rolls back A to its prior balance because no COMMIT record was synced',
        'The CHECK (balance_cents >= 0) constraint blocks A from dropping until B catches up',
        'Recovery completes the credit to B automatically using the uncommitted UPDATE statement',
      ],
      answer: 1,
      why: 'Under ACID <b>atomicity</b>, a transaction is all-or-nothing. Without a synced commit record in <code>pg_wal</code>, crash recovery rolls back the partial debit to <code>A</code> so $100 never disappears. A <code>CHECK</code> constraint enforces valid values (<b>consistency</b>), not crash undo.',
    },
    {
      q: 'Payment API starts an <code>UPDATE</code> on Account <code>A</code> and has not committed yet. At the same instant, Settlement updates <code>A</code> while a third worker updates <code>D</code>. What does PostgreSQL do?',
      options: [
        'It pauses both Settlement and the worker on D until Payment API commits or rolls back',
        'It lets Settlement overwrite A immediately and rolls back Payment API at COMMIT time',
        'It pauses Settlement on A’s exclusive row lock while the worker on D finishes freely',
        'It upgrades A’s row lock into a table-wide exclusive lock so D blocks behind A too',
      ],
      answer: 2,
      why: 'PostgreSQL takes an exclusive <b>row lock</b> on the specific row being updated. Settlement waits on <code>A</code> until Tx 1 commits or rolls back, preventing a lost update, while unrelated account <code>D</code> runs without waiting.',
    },
    {
      q: 'Tx 1 holds a row lock on <code>A</code> and requests <code>B</code>; Tx 2 holds <code>B</code> and requests <code>A</code>. Why does PostgreSQL wait <code>1 s</code> before resolving the deadlock?',
      options: [
        'Scanning the wait-for graph on every lock wait is costly, and most waits end quickly',
        'PostgreSQL always waits 1 s for every row lock and rolls back after lock_timeout',
        'Wait-for cycle detection only runs inside autovacuum workers every 1,000 ms',
        'A 1 s delay gives InnoDB-style gap locks time to flush uncommitted rows to pg_wal',
      ],
      answer: 0,
      why: 'Running full cycle detection on every lock wait wastes CPU when most row locks clear in microseconds. Waiting <code>deadlock_timeout</code> (default <code>1 s</code>) runs the cycle check only on longer stalls, then aborts one victim with SQLSTATE <code>40P01</code>.',
    },
    {
      q: 'Two Meridian Pay services both transfer money between pairs of accounts and keep hitting <code>40P01</code> deadlocks under peak load. Which change prevents those deadlocks at the source?',
      options: [
        'Increase deadlock_timeout from 1 s to 10 s so slow transactions finish before aborting',
        'Lock accounts in ascending key order using SELECT ... ORDER BY account_id FOR UPDATE',
        'Split each transfer into two separate single-statement auto-commit transactions',
        'Set lock_timeout = 0 so PostgreSQL lets both waiting transactions hold locks longer',
      ],
      answer: 1,
      why: 'Sorting lock targets into one canonical order (<code>SELECT ... ORDER BY account_id FOR UPDATE</code> locks <code>A</code> before <code>B</code> across all code paths) breaks the circular-wait condition so deadlocks cannot form. Raising <code>deadlock_timeout</code> only delays detection, and splitting a transfer breaks atomicity.',
    },
    {
      q: 'A 12-second report holds <code>ACCESS SHARE</code> on <code>accounts</code> while an <code>ALTER TABLE</code> waits for <code>ACCESS EXCLUSIVE</code>. Why do brand-new checkout <code>SELECT</code> queries freeze, and what prevents the outage?',
      options: [
        'Plain SELECTs require ROW EXCLUSIVE locks that conflict with the slow reporting query',
        'Reports always block new SELECTs; raise deadlock_timeout so the engine aborts the report',
        'PostgreSQL disables lock queues during DDL, forcing every query onto a sequential scan',
        'New SELECTs queue behind the waiting ALTER TABLE; a short lock_timeout aborts DDL fast',
      ],
      answer: 3,
      why: 'Because PostgreSQL queues locks FIFO, incoming <code>ACCESS SHARE</code> reads conflict with the waiting <code>ACCESS EXCLUSIVE</code> request and pile up behind it. Setting a short <code>lock_timeout</code> (overriding default <code>0</code>) aborts the stalled DDL fast instead of freezing traffic.',
    },
  ],
  steps: [
    {
      short: 'Transfer',
      chapter: 'setup',
      title: 'One transfer updates two accounts',
      body: [
        'Meridian Pay transfers $100 from Account <code>A</code> ($500) to Account <code>B</code> ($200).',
        'The Payment API wraps both <code>UPDATE</code> statements inside one transaction using <code>BEGIN</code> and <code>COMMIT</code>.',
        'Both updates change <code>A</code> ($400) and <code>B</code> ($300) in the buffer pool and write <code>pg_wal</code> records, awaiting <code>COMMIT</code>.',
      ],
      callout: {
        kind: 'tip',
        text: 'Grouping two updates in one <code>BEGIN ... COMMIT</code> block tells the database they belong to a single logical action.',
      },
      metrics: { txns: 1, blocked: 0, deadlocks: 0, waitMs: 0 },
      scene: scene(
        {
          payments: payments({ sub: 'BEGIN → COMMIT' }),
          dbZone: dbZone({ sub: '1 active txn' }),
          db: db({ sub: 'executes Tx 1' }),
          accounts: accounts({ cells: { 0: 'open', 1: 'open' }, marks: [mark(0, 'uncommitted', 'amber')] }),
          pgWal: pgWal(102, ['A', 'B'], {
            cells: { 0: 'open', 1: 'open' },
            marks: [mark(102, 'pending', 'amber')],
          }),
          infoPanel: infoPanel('SQL Transfer (Tx 1)', [
            '  BEGIN;',
            '> UPDATE A = $400 (-$100)',
            '> UPDATE B = $300 (+$100)',
            '# COMMIT awaiting WAL sync',
          ]),
        },
        {
          p2d: p2d({ label: 'BEGIN + SQL' }),
          d2a: d2a({ label: 'A, B dirty', fromShift: -10 }),
          d2w: d2w({ label: 'append WAL', tone: 'orange' }),
        },
        [
          { path: ['p2d', 'd2a'], kind: 'sql', keys: ['A', 'B'], rate: 1 },
          { path: ['d2w'], kind: 'wal', keys: ['A', 'B'], rate: 0.9 },
        ],
      ),
    },
    {
      short: 'ACID',
      chapter: 'technique',
      title: 'Four ACID guarantees protect every transfer',
      body: [
        '<span class="term">ACID</span> stands for four transaction guarantees: atomicity (all-or-nothing), consistency (valid constraints), isolation (hidden mid-flight writes), and durability (crash-safe commits).',
        'If power fails before <code>COMMIT</code>, atomicity rolls back <code>A</code> so $100 never vanishes.',
        'If <code>A</code> lacks funds, <code>CHECK (balance_cents &gt;= 0)</code> rejects the debit, while durability syncs the commit record to <code>pg_wal</code>.',
      ],
      callout: {
        kind: 'insight',
        text: 'Only the durability commit record (<code>C</code>) in <code>pg_wal</code> seals the transfer. Until that <code>fsync</code> finishes, recovery undoes uncommitted legs.',
      },
      changes: [
        '~ Accounts A and B committed',
        '+ Commit marker C synced in pg_wal',
        '~ Panel lists all four ACID rules',
      ],
      metrics: { txns: 1, blocked: 0, deadlocks: 0, waitMs: 0 },
      scene: scene(
        {
          payments: payments({ sub: 'COMMIT ok', tags: [tag('ACID safe', 'green')] }),
          dbZone: dbZone({ sub: 'committed Tx 1' }),
          db: db({ sub: 'COMMIT synced' }),
          accounts: accounts({ cells: { 0: 'hot', 1: 'hot' }, marks: [mark(0, 'committed', 'green')] }),
          pgWal: pgWal(103, ['A', 'B', 'C'], {
            cells: { 2: 'marker' },
            marks: [mark(103, 'fsync', 'green')],
            sub: 'durable commit log',
          }),
          infoPanel: infoPanel('ACID Guarantees', [
            '+ Atomicity: all or rollback',
            '+ Consistency: CHECK >= 0',
            '+ Isolation: hides mid-flight',
            '+ Durability: WAL fsync',
          ]),
        },
        {
          p2d: p2d({ label: 'COMMIT ok', tone: 'green' }),
          d2a: d2a({ label: 'A, B saved', fromShift: -10, tone: 'green' }),
          d2w: d2w({ label: 'WAL + fsync', tone: 'orange' }),
        },
        [
          { path: ['p2d', 'd2a'], kind: 'commit', bounce: true, back: 'ack', rate: 0.9 },
          { path: ['d2w'], kind: 'wal', keys: ['A', 'B', 'C'], rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Row locks',
      chapter: 'technique',
      title: 'Row locks serialize one account at a time',
      body: [
        'Now Settlement updates Account <code>A</code> at the same time as Payment API.',
        'To stop lost updates, the database grants an exclusive <span class="term">row lock</span> that guards one row until commit or rollback.',
        'Tx 2 pauses cleanly for 45 ms (illustrative) while accounts <code>C</code> through <code>F</code> keep running with zero waiting.',
      ],
      callout: {
        kind: 'tip',
        text: 'Row locks live only until <code>COMMIT</code> or <code>ROLLBACK</code>. Contention stays scoped to row <code>A</code>, leaving unrelated accounts free.',
      },
      changes: [
        '+ Settlement (Tx 2) updates A',
        '+ Lock Manager',
        '− pg_wal',
        '~ Active txns 1 → 2',
        '~ Blocked queries 0 → 1',
        '~ Wait time 0 → 45 ms',
      ],
      metrics: { txns: 2, blocked: { v: 1, tone: 'warn' }, deadlocks: 0, waitMs: { v: 45, tone: 'warn' } },
      scene: scene(
        {
          payments: payments({ sub: 'Tx 1 · UPDATE A' }),
          settlement: settlement({ sub: 'Tx 2 · UPDATE A', tags: [tag('waiting on A', 'amber')] }),
          dbZone: dbZone({ sub: '2 active txns' }),
          db: db({ sub: 'runs Tx 1 on A' }),
          locks: locks({ sub: 'holds lock(A) → Tx 1', tags: [tag('Tx 2 queued', 'amber')] }),
          accounts: accounts({
            cells: { 0: 'hot' },
            marks: [mark(0, 'Tx1 lock', 'amber'), mark(2, 'C–F free', 'green', 'bottom')],
          }),
          infoPanel: infoPanel('Row Lock Isolation', [
            '+ Tx 1 holds exclusive lock(A)',
            '! Tx 2 waits on lock(A) (45 ms)',
            '+ Rows C, D, E, F run unblocked',
            '# Held until COMMIT / ROLLBACK',
          ]),
        },
        {
          p2d: p2d({ label: 'Tx 1: A' }),
          s2l: s2l({ label: 'wants A', tone: 'amber' }),
          d2l: d2l({ label: 'lock(A)' }),
          d2a: d2a({ label: 'writes A' }),
          l2a: l2a({ label: 'guards A', tone: 'amber' }),
        },
        [
          { path: ['p2d', 'd2a'], kind: 'sql', keys: ['A'], bounce: true, back: 'ack', rate: 1.1 },
          { path: ['s2l'], kind: 'lock', rate: 0.7 },
          { path: ['d2l', 'l2a'], kind: 'lock', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Deadlock',
      chapter: 'problem',
      title: 'Opposite lock orders form a deadlock cycle',
      body: [
        'Two transfers touch the same pair in reverse order: Tx 1 locks <code>A</code> first, while Tx 2 locks <code>B</code> first.',
        'Next, Tx 1 requests <code>B</code> while Tx 2 requests <code>A</code>, creating a <span class="term">deadlock</span> where two transactions wait on each other’s locks forever.',
        'Both queries stall (500 ms elapsed, illustrative) until the database breaks the cycle.',
      ],
      callout: {
        kind: 'warn',
        text: 'Neither side can ever reach <code>COMMIT</code> to free its lock, so without cycle detection both transactions would wait forever.',
      },
      changes: [
        '~ Tx 1 holds A, waits on B',
        '~ Tx 2 holds B, waits on A',
        '~ Blocked queries 1 → 2',
        '~ Deadlocks 0 → 1',
        '~ Wait time 45 → 500 ms',
      ],
      metrics: {
        txns: 2,
        blocked: { v: 2, tone: 'bad' },
        deadlocks: { v: 1, tone: 'bad' },
        waitMs: { v: 500, tone: 'bad' },
      },
      scene: scene(
        {
          payments: payments({ sub: 'Tx 1 · A → B', tags: [tag('holds A, waits B', 'red')] }),
          settlement: settlement({ sub: 'Tx 2 · B → A', tags: [tag('holds B, waits A', 'red')] }),
          dbZone: dbZone({ sub: 'deadlock cycle!' }),
          db: db({ sub: 'Tx 1 blocked on B', tags: [tag('stalled', 'red')] }),
          locks: locks({
            tone: 'red',
            state: 'hot',
            sub: 'Tx 1 ↔ Tx 2 cycle',
            tags: [tag('deadlock', 'red')],
          }),
          accounts: accounts({
            cells: { 0: 'hot', 1: 'hot' },
            marks: [mark(0, 'Tx1 holds', 'amber'), mark(1, 'Tx2 holds', 'violet')],
          }),
          infoPanel: infoPanel('Wait-For Deadlock Cycle', [
            '! Tx 1 holds lock(A), waits B',
            '! Tx 2 holds lock(B), waits A',
            '! Cycle: Tx 1 → Tx 2 → Tx 1',
            '# Neither can commit or unlock',
          ]),
        },
        {
          p2d: p2d({ label: 'Tx 1 stuck', tone: 'red' }),
          s2l: s2l({ label: 'Tx 2 stuck', tone: 'red' }),
          d2l: d2l({ label: 'wait cycle', heads: 'both', style: 'fail' }),
          d2a: d2a({ label: 'A locked', tone: 'amber' }),
          l2a: l2a({ label: 'B ↔ A blocked', toCell: 1, style: 'fail' }),
        },
        [
          { path: ['d2l'], kind: 'abort', rate: 0.8 },
          { path: ['l2a'], kind: 'abort', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Detect cycle',
      chapter: 'solution',
      title: 'Wait deadlock_timeout, then abort one victim',
      body: [
        'Checking the full wait-for graph on every single lock wait is expensive when most locks clear in microseconds.',
        'So PostgreSQL 17.12 pauses for <code>deadlock_timeout</code>, which defaults to <code>1 s</code> (InnoDB 8.4 uses <code>innodb_deadlock_detect</code> and <code>innodb_lock_wait_timeout</code> at 50 s).',
        'After 1 s, PostgreSQL scans for cycles and aborts one victim (<code>40P01</code>) so the survivor commits.',
      ],
      callout: {
        kind: 'tip',
        text: 'Your application must catch SQLSTATE <code>40P01</code> (<code>deadlock_detected</code>) and retry the aborted transaction from <code>BEGIN</code>.',
      },
      changes: [
        '~ Tx 2 rolled back (SQLSTATE 40P01)',
        '~ Tx 1 commits A → B',
        '~ Active txns 2 → 1',
        '~ Blocked queries 2 → 0',
        '~ Wait time 500 → 1000 ms',
      ],
      metrics: {
        txns: 1,
        blocked: 0,
        deadlocks: { v: 1, tone: 'warn' },
        waitMs: { v: 1000, tone: 'warn' },
      },
      scene: scene(
        {
          payments: payments({ sub: 'Tx 1 · commits', tags: [tag('committed A → B', 'green')] }),
          settlement: settlement({
            tone: 'red',
            sub: 'Tx 2 · 40P01',
            tags: [tag('victim aborted', 'red')],
          }),
          dbZone: dbZone({ sub: 'cycle broken at 1 s' }),
          db: db({ sub: 'commits Tx 1' }),
          locks: locks({ sub: 'cycle check @ 1 s', tags: [tag('aborts Tx 2', 'amber')] }),
          accounts: accounts({ cells: { 0: 'hot', 1: 'hot' }, marks: [mark(0, 'Tx1 ok', 'green')] }),
          infoPanel: infoPanel('Deadlock Detection (PG 17.12)', [
            '  deadlock_timeout = 1 s (def)',
            '+ Cycle found → abort Tx 2',
            '+ Tx 1 unblocks and commits',
            '# App retries SQLSTATE 40P01',
          ]),
        },
        {
          p2d: p2d({ label: 'Tx 1 ok', tone: 'green' }),
          s2l: s2l({ label: '40P01 abort', style: 'fail' }),
          d2l: d2l({ label: 'scan @ 1 s' }),
          d2a: d2a({ label: 'commit A, B', tone: 'green' }),
          l2a: l2a({ label: 'release B', toCell: 1, style: 'dashed' }),
        },
        [
          { path: ['p2d', 'd2a'], kind: 'commit', bounce: true, back: 'ack', rate: 1 },
          { path: ['-s2l'], kind: 'abort', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Lock order',
      chapter: 'solution',
      title: 'Canonical lock ordering prevents deadlocks',
      body: [
        'Detecting deadlocks recovers after a 1 s stall, but canonical lock ordering prevents them completely.',
        'Every service locks rows in ascending key order (<code>SELECT ... ORDER BY account_id FOR UPDATE</code>), so both transactions always request <code>A</code> before <code>B</code>.',
        'Tx 2 briefly waits on <code>A</code> (12 ms, illustrative), never holds <code>B</code> out of order, and both transfers finish cleanly with zero deadlocks.',
      ],
      callout: {
        kind: 'insight',
        text: 'Locking rows in a single global order breaks the circular-wait condition mathematically: a cycle can never form.',
      },
      changes: [
        '~ Both callers lock A before B',
        '~ Active txns 1 → 2',
        '~ Deadlocks 1 → 0',
        '~ Wait time 1000 → 12 ms',
      ],
      metrics: { txns: 2, blocked: 0, deadlocks: 0, waitMs: 12 },
      scene: scene(
        {
          payments: payments({ sub: 'Tx 1 · A → B', tags: [tag('A first, then B', 'green')] }),
          settlement: settlement({ sub: 'Tx 2 · A → B', tags: [tag('A first, then B', 'green')] }),
          dbZone: dbZone({ sub: '0 deadlocks · ordered A → B' }),
          db: db({ sub: 'serializes A → B' }),
          locks: locks({ sub: 'order: id ASC', tags: [tag('no cycle possible', 'green')] }),
          accounts: accounts({
            cells: { 0: 'hot', 1: 'hot' },
            marks: [mark(0, '1st: A', 'green'), mark(1, '2nd: B', 'blue')],
          }),
          infoPanel: infoPanel('Canonical Lock Order', [
            '+ SELECT ... ORDER BY id FOR UPDATE',
            '+ Tx 1 locks A → B → commits',
            '+ Tx 2 locks A → B → commits',
            '+ Cycle impossible: 0 deadlocks',
          ]),
        },
        {
          p2d: p2d({ label: 'Tx 1: A→B', tone: 'green' }),
          s2l: s2l({ label: 'Tx 2: A→B', tone: 'green' }),
          d2l: d2l({ label: 'lock A → B' }),
          d2a: d2a({ label: 'A then B', tone: 'green' }),
          l2a: l2a({ label: 'order A→B', tone: 'green' }),
        },
        [
          { path: ['p2d', 'd2a'], kind: 'sql', keys: ['A', 'B'], bounce: true, back: 'ack', rate: 1.2 },
          { path: ['s2l', 'l2a'], kind: 'lock', keys: ['A', 'B'], rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Table lock',
      chapter: 'problem',
      title: 'DDL requests an exclusive table lock',
      body: [
        'Row locks only protect individual rows, whereas schema changes acquire a <span class="term">table lock</span> across the entire table.',
        'Reporting BI holds a weak <code>ACCESS SHARE</code> lock on <code>accounts</code> during a 12-second scan, while live Payment API reads share it cleanly.',
        'Then Migration Job runs <code>ALTER TABLE accounts</code>, requesting <code>ACCESS EXCLUSIVE</code>, which blocks behind Reporting BI (already waiting 3,500 ms, illustrative).',
      ],
      callout: {
        kind: 'warn',
        text: 'Unlike row-level locks, <code>ACCESS EXCLUSIVE</code> conflicts even with plain <code>SELECT</code> queries (<code>ACCESS SHARE</code>).',
      },
      changes: [
        '− Settlement',
        '+ Migration Job (ALTER TABLE)',
        '+ Reporting BI (long SELECT)',
        '+ Lock queue',
        '~ Active txns 2 → 3',
        '~ Blocked queries 0 → 1',
        '~ Wait time 12 → 3500 ms',
      ],
      metrics: { txns: 3, blocked: { v: 1, tone: 'warn' }, deadlocks: 0, waitMs: { v: 3500, tone: 'warn' } },
      scene: scene(
        {
          payments: payments({ sub: 'live SELECTs', tags: [tag('ACCESS SHARE ok', 'green')] }),
          migrator: migrator({ sub: 'ALTER TABLE', tags: [tag('wants ACCESS EXCL', 'amber')] }),
          reporting: reporting({ sub: '12 s SELECT', tags: [tag('holds ACCESS SHARE', 'violet')] }),
          dbZone: dbZone({ sub: 'DDL waiting on report' }),
          db: db({ sub: 'runs SELECTs' }),
          locks: locks({ sub: 'ALTER queued' }),
          accounts: accounts({ cells: { '0-5': 'hot' }, marks: [mark(0, 'relation lock', 'amber')] }),
          lockQueue: lockQueue(2, ['AS', 'AE'], {
            sub: 'AS=SHARE · AE=EXCL',
            cells: { 0: 'hot', 1: 'open' },
            marks: [mark(0, 'Report', 'green', 'bottom'), mark(1, 'ALTER waits', 'amber', 'bottom')],
          }),
          infoPanel: infoPanel('Table Lock Modes (pg_locks)', [
            '+ SELECT        → ACCESS SHARE',
            '+ UPDATE/INSERT → ROW EXCL',
            '! ALTER TABLE   → ACCESS EXCL',
            '# AE blocks AS and everything',
          ]),
        },
        {
          p2d: p2d({ label: 'SELECT', tone: 'green' }),
          d2a: d2a({ label: 'SELECT ok', tone: 'green' }),
          m2l: m2l({ label: 'ALTER (AE)', tone: 'amber' }),
          r2l: r2l({ label: 'long SELECT' }),
          l2q: l2q({ label: 'waits R', tone: 'amber' }),
          q2a: q2a({ label: 'holds AS', tone: 'amber', fromCell: 0, toCell: 0 }),
        },
        [
          { path: ['p2d', 'd2a'], kind: 'sql', keys: ['A', 'C'], bounce: true, back: 'ack', rate: 1.2 },
          { path: ['r2l', 'l2q', 'q2a'], kind: 'sql', rate: 0.6 },
          { path: ['m2l'], kind: 'lock', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'Lock queue',
      chapter: 'problem',
      title: 'Waiting DDL stalls reads in a lock queue',
      body: [
        'Because PostgreSQL grants locks in FIFO order, the waiting <code>ALTER TABLE</code> forms a <span class="term">lock queue</span> where incoming incompatible requests wait in line.',
        'Every brand-new Payment API <code>SELECT</code> asks for <code>ACCESS SHARE</code>, conflicts with the queued <code>ACCESS EXCLUSIVE</code> request, and blocks behind it.',
        'Even though <code>ALTER TABLE</code> has not started yet, checkout reads freeze behind the 12-second report (12,000 ms wait).',
      ],
      callout: {
        kind: 'warn',
        text: 'One slow report plus one waiting DDL statement freezes an entire high-traffic table.',
      },
      changes: [
        '+ Checkout SELECTs pile up behind ALTER',
        '~ Payment API frozen',
        '~ Active txns 3 → 5',
        '~ Blocked queries 1 → 4',
        '~ Wait time 3500 → 12000 ms',
      ],
      metrics: {
        txns: 5,
        blocked: { v: 4, tone: 'bad' },
        deadlocks: 0,
        waitMs: { v: 12000, tone: 'bad' },
      },
      scene: scene(
        {
          payments: payments({ sub: 'SELECTs frozen', tags: [tag('piled behind ALTER', 'red')] }),
          migrator: migrator({ sub: 'ALTER TABLE', tags: [tag('blocking queue', 'red')] }),
          reporting: reporting({ sub: '12 s SELECT', tags: [tag('holds ACCESS SHARE', 'violet')] }),
          dbZone: dbZone({ sub: 'checkout traffic frozen' }),
          db: db({ state: 'hot', sub: 'requests backed up', tags: [tag('queued ×3', 'red')] }),
          locks: locks({ tone: 'red', state: 'hot', sub: 'FIFO wait queue' }),
          accounts: accounts({ cells: { '0-5': 'open' }, marks: [mark(0, 'frozen behind AE', 'red')] }),
          lockQueue: lockQueue(5, ['AS', 'AE', 'AS', 'AS', 'AS'], {
            cells: { 0: 'hot', 1: 'abort', '2-4': 'open' },
            marks: [
              mark(0, 'Report', 'green'),
              mark(1, 'ALTER', 'red'),
              mark(2, '3× SELECT blocked', 'red', 'bottom'),
            ],
          }),
          infoPanel: infoPanel('Why Checkout Freezes', [
            '+ 1. Report holds ACCESS SHARE',
            '! 2. ALTER waits ACCESS EXCL',
            '! 3. New SELECTs queue behind AE',
            '# FIFO fairness blocks readers',
          ]),
        },
        {
          p2d: p2d({ label: 'SELECTs wait', style: 'fail' }),
          d2l: d2l({ label: 'queued', style: 'fail' }),
          m2l: m2l({ label: 'ALTER waits', tone: 'red' }),
          r2l: r2l({ label: 'holds AS' }),
          l2q: l2q({ label: 'FIFO', style: 'fail' }),
          q2a: q2a({ label: 'table stalled', style: 'fail', fromCell: 4, toCell: 4 }),
        },
        [
          { path: ['p2d', 'd2l'], kind: 'abort', rate: 1.5 },
          { path: ['r2l', 'l2q'], kind: 'sql', rate: 0.5 },
        ],
      ),
    },
    {
      short: 'Lock timeout',
      chapter: 'solution',
      title: 'Set lock_timeout and inspect pg_locks before DDL',
      body: [
        'By default, PostgreSQL sets <code>lock_timeout</code> to <code>0</code> (no limit), letting a migration wait forever while traffic piles behind it.',
        'Setting <code>SET lock_timeout = \'2s\'</code> aborts the stalled <code>ALTER TABLE</code> after 2 s, clearing the lock queue so checkout reads resume immediately.',
        'To inspect who is holding up a migration, query <code>pg_locks</code> alongside <code>pg_blocking_pids()</code> before retrying DDL.',
      ],
      callout: {
        kind: 'tip',
        text: 'Always wrap production migrations in a short <code>lock_timeout</code> and retry loop so a single slow report never causes an outage.',
      },
      changes: [
        '~ ALTER aborted by lock_timeout (2s)',
        '~ Checkout SELECTs unblocked',
        '~ Active txns 5 → 4',
        '~ Blocked queries 4 → 0',
        '~ Wait time 12000 → 0 ms',
      ],
      metrics: { txns: 4, blocked: 0, deadlocks: 0, waitMs: 0 },
      scene: resolvedScene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'What to remember',
      body: [
        '<ul class="takeaways"><li><b>ACID</b> pairs all-or-nothing atomicity, <code>CHECK</code> invariants, concurrent isolation, and WAL durability.</li><li>Exclusive <b>row locks</b> serialize concurrent writers on one row until commit while leaving unrelated rows free.</li><li>Opposite lock orders cause a <b>deadlock</b>; PostgreSQL checks cycles after <code>deadlock_timeout</code> (<code>1 s</code>) and aborts one victim (<code>40P01</code>).</li><li>Acquiring locks in canonical order (such as <code>SELECT ... ORDER BY account_id FOR UPDATE</code>) prevents deadlocks before they form.</li><li>Set <code>lock_timeout</code> before DDL and inspect <code>pg_locks</code> / <code>pg_blocking_pids()</code> so waiting <code>ACCESS EXCLUSIVE</code> locks never freeze reads in a <b>lock queue</b>.</li></ul>',
      ],
      callout: {
        kind: 'next',
        text: 'Next up: <b>MVCC: Readers Never Block Writers</b>. How snapshots let long analytics reports and high-speed writes run side by side without locks.',
      },
      metrics: { txns: 4, blocked: 0, deadlocks: 0, waitMs: 0 },
      scene: resolvedScene,
    },
  ],
};
