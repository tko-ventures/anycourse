import { box, log, zone, panel, link, tag, mark, scene } from '../../../engine/kit.js';

// Shared Meridian Pay cast (icons & tones fixed per notes/databases/plan.md).
const t1 = (o = {}) => box(104, 116, 'Checkout T1', { icon: 'card', tone: 'orange', ...o });
const t2 = (o = {}) => box(104, 252, 'Settlement T2', { icon: 'bank', tone: 'green', ...o });
const audit = (o = {}) => box(104, 392, 'Fraud Audit', { icon: 'shield', tone: 'amber', ...o });

const dbZone = (o = {}) => zone(528, 250, 532, 480, 'PostgreSQL 17.12 Primary', { tone: 'violet', ...o });
const gate = (o = {}) => box(382, 116, 'Isolation Gate', { icon: 'lock', tone: 'amber', ...o });
const db = (o = {}) => box(382, 252, 'DB Engine', { icon: 'db', tone: 'violet', ...o });
const snap = (title, lines, o = {}) => panel(382, 412, title, lines, { w: 222, ...o });

const accounts = (keys, o = {}) =>
  log(648, 132, 'accounts', {
    slots: 4,
    to: keys.length,
    keys,
    offsets: false,
    labelAt: 'top',
    tone: 'teal',
    ...o,
  });

const info = (title, lines, o = {}) => panel(648, 376, title, lines, { w: 264, ...o });

// Common links: callers talk to DB Engine; DB Engine coordinates Isolation Gate and accounts.
const t1ToDb = (o = {}) => link('t1', 'db', { fromSide: 'r', toSide: 'l', toShift: -14, mid: 0.48, ...o });
const t2ToDb = (o = {}) => link('t2', 'db', { fromSide: 'r', toSide: 'l', ...o });
const auditToDb = (o = {}) => link('audit', 'db', { fromSide: 'r', toSide: 'l', toShift: 14, mid: 0.48, ...o });
const dbToGate = (o = {}) => link('db', 'gate', { fromSide: 't', toSide: 'b', ...o });
const dbToSnap = (o = {}) => link('db', 'snap', { fromSide: 'b', toSide: 't', ...o });
const gateToAcc = (o = {}) => link('gate', 'accounts', { fromSide: 'r', toSide: 'l', ...o });

const matchedScene = scene(
  {
    t1: t1({ sub: 'READ COMMITTED + SQL', tags: [tag('single row', 'orange')] }),
    t2: t2({ sub: 'SERIALIZABLE + retry', tags: [tag('cross-row', 'green')] }),
    audit: audit({ sub: 'REPEATABLE READ', tags: [tag('reports', 'amber')] }),
    dbZone: dbZone({ sub: 'per-transaction isolation level' }),
    gate: gate({ sub: 'enforces txn policy' }),
    db: db({ sub: 'per-txn isolation', load: 0.32 }),
    accounts: accounts(['A', 'B', 'C', 'D'], {
      cells: { '0-3': 'hot' },
      sub: 'all invariants protected',
      marks: [mark(0, 'locked / SSI', 'green')],
    }),
    info: info('Isolation Decision Guide', [
      '+ Single row -> Read Committed',
      '    + atomic SQL / FOR UPDATE',
      '+ Multi-query read -> Repeatable',
      '+ Cross-row rule -> Serializable',
      '    + idempotent 40001 retry loop',
    ]),
  },
  {
    t1ToDb: t1ToDb({ label: 'atomic SQL', tone: 'orange' }),
    t2ToDb: t2ToDb({ label: 'SSI + retry', tone: 'green' }),
    auditToDb: auditToDb({ label: '1 snapshot', tone: 'amber' }),
    dbToGate: dbToGate({ label: 'per txn' }),
    gateToAcc: gateToAcc({ label: 'safe reads', heads: 'both' }),
  },
  [
    { path: ['t1ToDb', 'dbToGate', 'gateToAcc'], kind: 'sql', keys: ['A'], rate: 0.9 },
    { path: ['t2ToDb', 'dbToGate', 'gateToAcc'], kind: 'commit', keys: ['B'], rate: 0.7 },
    { path: ['auditToDb', 'dbToGate', 'gateToAcc'], kind: 'query', bounce: true, back: 'ack', rate: 0.8 },
  ],
);

export default {
  id: 'isolation-levels',
  title: 'Isolation Levels & Concurrency Anomalies',
  summary: 'Why MVCC snapshots alone cannot stop concurrency bugs, and how SQL isolation levels close each anomaly.',
  minutes: 11,
  level: 'intermediate',
  metrics: [
    { key: 'drift', label: 'Ledger drift', unit: '$', better: 'lower' },
    { key: 'retries', label: 'Retries' },
    { key: 'aborts', label: 'Aborts' },
    { key: 'level', label: 'Isolation' },
  ],
  legend: [
    ['query', 'SELECT read'],
    ['sql', 'UPDATE write'],
    ['lock', 'lock / SIREAD'],
    ['commit', 'COMMIT'],
    ['abort', 'rollback / 40001'],
    ['ack', 'row result'],
  ],
  goals: [
    { text: 'Why PostgreSQL maps READ UNCOMMITTED to Read Committed to block dirty reads', step: 2 },
    { text: 'How Read Committed snapshots cause nonrepeatable and phantom reads', step: 3 },
    { text: 'How atomic SQL and row locks prevent read-modify-write lost updates', step: 5 },
    { text: 'How Repeatable Read freezes one snapshot and aborts same-row conflicts', step: 6 },
    { text: 'Why disjoint updates cause write skew and how Serializable SSI catches cycles', step: 8 },
  ],
  quiz: [
    {
      q: 'A developer runs <code>SET TRANSACTION ISOLATION LEVEL READ UNCOMMITTED</code> in PostgreSQL 17.12 while Fraud Audit checks Account <code>A</code> during an uncommitted payout. What happens?',
      options: [
        'Fraud Audit reads the uncommitted balance immediately and reverses it if the payout rolls back',
        'PostgreSQL blocks Fraud Audit with a shared table lock until the payout finishes committing',
        'PostgreSQL maps READ UNCOMMITTED to Read Committed, so Fraud Audit sees only the prior committed row',
        'PostgreSQL aborts Fraud Audit with SQLSTATE 40001 because dirty reads violate MVCC headers',
      ],
      answer: 2,
      why: 'PostgreSQL 17.12 promotes <code>READ UNCOMMITTED</code> internally to <code>READ COMMITTED</code>. Because MVCC snapshots skip uncommitted tuples, dirty reads never occur in PostgreSQL.',
    },
    {
      q: 'Under PostgreSQL’s default <code>READ COMMITTED</code>, Checkout T1 and Settlement T2 both run <code>SELECT balance FROM accounts WHERE id = \'A\'</code> ($500), subtract $100 in application memory, and run <code>UPDATE accounts SET balance = 400</code>. Why is $100 lost?',
      options: [
        'Read Committed disables row locks during updates, so both transactions overwrite the same heap slot',
        'Both computed 400 from valid snapshots, so T2 waits for T1’s lock and blindly sets balance to 400',
        'PostgreSQL’s query planner caches the first SELECT result and replays 400 for Settlement T2',
        'T2 should have set READ UNCOMMITTED so it could subtract $100 from T1’s uncommitted write',
      ],
      answer: 1,
      why: 'Read Committed takes a fresh snapshot per statement and locks rows on <code>UPDATE</code>, not on plain <code>SELECT</code>. T2 waits for T1 to commit, then executes <code>SET balance = 400</code> literally; atomic <code>balance = balance - 100</code> or <code>SELECT ... FOR UPDATE</code> prevents the overwrite.',
    },
    {
      q: 'Fraud Audit upgrades to <code>REPEATABLE READ</code> in PostgreSQL 17.12 while Checkout T1 updates Account <code>A</code> and Settlement T2 also tries to update <code>A</code>. What does PostgreSQL guarantee?',
      options: [
        'Fraud Audit ignores concurrent inserts without gap locks, and PostgreSQL aborts T2 with SQLSTATE 40001',
        'Fraud Audit sees newly committed rows on its second query, while T2 waits and updates A to a new total',
        'PostgreSQL takes MySQL-style next-key gap locks across index ranges so neither T1 nor Audit can proceed',
        'PostgreSQL switches Fraud Audit silently back to Read Committed whenever T1 modifies Account A',
      ],
      answer: 0,
      why: 'PostgreSQL’s <code>REPEATABLE READ</code> uses Snapshot Isolation: Audit keeps one transaction-wide snapshot (blocking both nonrepeatable and phantom reads), and concurrent updates to the same row abort the second writer with <code>40001</code>. InnoDB uses next-key gap locks instead.',
    },
    {
      q: 'Meridian Pay requires <code>A + B &gt;= $100</code>. Starting from <code>A = $100</code> and <code>B = $100</code> under <code>REPEATABLE READ</code>, T1 deducts $100 from <code>A</code> while T2 simultaneously deducts $100 from <code>B</code>. Both commit and leave $0 total. Which anomaly occurred?',
      options: [
        'A dirty read, because T2 read T1’s uncommitted withdrawal from Account A before committing',
        'A phantom read, because a new row matching the WHERE clause appeared between queries',
        'A deadlock, because T1 and T2 acquired exclusive row locks in opposite account order',
        'Write skew, because both read the same snapshot and updated disjoint rows without lock conflict',
      ],
      answer: 3,
      why: 'Snapshot isolation detects concurrent writes only on the <b>same</b> row. Because T1 modified <code>A</code> and T2 modified <code>B</code>, neither row write conflicted, breaking the cross-row invariant via <b>write skew</b>.',
    },
    {
      q: 'Meridian Pay enables <code>SERIALIZABLE</code> (SSI) on reserve transfers. When T1 and T2 create an <code>rw</code>-conflict cycle across <code>A</code> and <code>B</code>, PostgreSQL aborts T2 with SQLSTATE <code>40001</code>. How should the application handle this?',
      options: [
        'Downgrade the session to READ UNCOMMITTED so PostgreSQL merges both writes cleanly',
        'Retry only the failed UPDATE statement inside the same open transaction without re-reading',
        'Roll back, wrap the full transaction from BEGIN in an idempotent retry loop, and re-run',
        'Increase deadlock_timeout so SSI waits longer before throwing serialization errors',
      ],
      answer: 2,
      why: 'A <code>40001</code> serialization failure means the transaction’s snapshot is stale relative to concurrent writes. Clients must roll back and re-execute the whole transaction from <code>BEGIN</code> with idempotent logic so it reads fresh balances.',
    },
  ],
  steps: [
    {
      short: 'Why isolate?',
      chapter: 'setup',
      title: 'MVCC alone does not stop every concurrency bug',
      body: [
        'Meridian Pay runs concurrent transfers, payouts, and fraud audits against one database. Developers often assume MVCC alone stops every concurrency race.',
        'PostgreSQL 17.12 defaults <code>default_transaction_isolation</code> to <span class="term">read committed</span>, an isolation level where each SQL statement sees only rows committed before it starts.',
        'MVCC keeps readers and writers from blocking each other, yet subtle race bugs still corrupt balances unless transactions isolate stronger invariants.',
      ],
      callout: {
        kind: 'tip',
        text: 'Non-blocking snapshots solve lock contention, not multi-statement logic races between concurrent transactions.',
      },
      metrics: { drift: 0, retries: 0, aborts: 0, level: 'read committed' },
      scene: scene(
        {
          t1: t1({ sub: 'transfers A → B' }),
          t2: t2({ sub: 'batch payouts' }),
          audit: audit({ sub: 'balance checks' }),
          dbZone: dbZone({ sub: 'default_transaction_isolation = read committed' }),
          gate: gate({ sub: 'read committed' }),
          db: db({ sub: 'MVCC snapshots', load: 0.35 }),
          accounts: accounts(['A', 'B'], {
            sub: 'A=$500 · B=$200',
            marks: [mark(0, '$500', 'teal'), mark(1, '$200', 'teal', 'bottom')],
          }),
          info: info('PostgreSQL 17.12 Default', [
            '> default: read committed',
            '+ MVCC stops reader-writer blocks',
            '# what races still slip through?',
            '# stale reads, lost updates, skew',
          ]),
        },
        {
          t1ToDb: t1ToDb({ label: 'UPDATE A', tone: 'orange' }),
          t2ToDb: t2ToDb({ label: 'payout A', tone: 'green' }),
          auditToDb: auditToDb({ label: 'SELECT A', tone: 'amber' }),
          dbToGate: dbToGate({ label: 'check rule' }),
          gateToAcc: gateToAcc({ label: 'committed', heads: 'both' }),
        },
        [
          { path: ['t1ToDb', 'dbToGate', 'gateToAcc'], kind: 'sql', keys: ['A'], rate: 0.8 },
          { path: ['t2ToDb', 'dbToGate', 'gateToAcc'], kind: 'sql', keys: ['B'], rate: 0.6 },
          { path: ['auditToDb', 'dbToGate', 'gateToAcc'], kind: 'query', bounce: true, back: 'ack', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Dirty read',
      chapter: 'problem',
      title: 'Dirty reads expose uncommitted rollbacks',
      body: [
        'A <span class="term">dirty read</span> occurs when one transaction reads uncommitted changes written by another transaction that later rolls back.',
        'Under SQL standard <code>READ UNCOMMITTED</code>, Settlement T2 updates Account <code>A</code> ($500 → $300) and aborts. Fraud Audit already read $300, creating $200 of ledger drift.',
        'PostgreSQL 17.12 promotes <code>READ UNCOMMITTED</code> internally to Read Committed, so dirty reads never happen in Postgres.',
      ],
      callout: {
        kind: 'insight',
        text: 'Even if your app asks for <code>READ UNCOMMITTED</code>, PostgreSQL MVCC snapshots still filter out uncommitted tuple versions.',
      },
      changes: [
        '− Checkout T1',
        '~ Isolation read committed → read uncommitted',
        '+ Settlement T2 writes uncommitted A=$300 then aborts',
        '+ Fraud Audit reads rolled-back $300',
        '~ Ledger drift 0 → $200',
        '~ Aborts 0 → 1',
      ],
      metrics: { drift: { v: 200, tone: 'bad' }, retries: 0, aborts: 1, level: 'read uncommitted' },
      scene: scene(
        {
          t2: t2({ sub: 'A=$300 → ABORT', tags: [tag('rolled back', 'red')] }),
          audit: audit({ sub: 'reads dirty $300', tags: [tag('dirty read', 'red')] }),
          dbZone: dbZone({ sub: 'SQL READ UNCOMMITTED* (PG blocks this)' }),
          gate: gate({ tone: 'red', state: 'hot', sub: 'uncommitted leak*' }),
          db: db({ sub: 'exposes open write*', load: 0.45 }),
          accounts: accounts(['A', 'B'], {
            cells: { 0: 'abort' },
            sub: 'T2 rolled back to $500',
            marks: [mark(0, 'T2: $300 ABORT', 'red')],
          }),
          info: info('Dirty Read vs PostgreSQL', [
            '! 1. T2 writes A=$300 (open)',
            '! 2. Audit reads $300 (dirty)',
            '! 3. T2 ABORTs -> A stays $500',
            '+ PG maps READ UNCOMMITTED',
            '+   internally to read committed',
          ]),
        },
        {
          t2ToDb: t2ToDb({ label: 'ROLLBACK', style: 'fail' }),
          auditToDb: auditToDb({ label: 'reads $300', tone: 'red' }),
          dbToGate: dbToGate({ label: 'unfiltered', tone: 'red' }),
          gateToAcc: gateToAcc({ label: 'open row', tone: 'red', heads: 'both' }),
        },
        [
          { path: ['t2ToDb'], kind: 'abort', rate: 0.7 },
          { path: ['auditToDb', 'dbToGate', 'gateToAcc'], kind: 'query', bounce: true, back: 'ack', rate: 1.0 },
        ],
      ),
    },
    {
      short: 'Stale reads',
      chapter: 'problem',
      title: 'Fresh snapshots cause nonrepeatable and phantom reads',
      body: [
        'Under Read Committed, each SQL statement takes a fresh snapshot. Fraud Audit reads Account <code>A</code> and sees $500.',
        'Before Audit finishes, Settlement T2 commits a $200 payout on <code>A</code> and inserts new account <code>C</code>. Fraud Audit repeats both queries and sees <code>A = $300</code> plus new row <code>C</code>.',
        'A <span class="term">nonrepeatable read</span> occurs when re-reading the same row within one transaction returns a different committed value. A <span class="term">phantom read</span> occurs when repeating a range query in one transaction returns newly committed rows matching the same <code>WHERE</code> clause.',
      ],
      callout: {
        kind: 'warn',
        text: 'Read Committed guarantees clean per-statement snapshots, not consistency across multiple statements inside the same transaction.',
      },
      changes: [
        '~ Isolation read uncommitted → read committed',
        '+ Audit Statements snapshot timeline',
        '+ Account C inserted mid-transaction',
        '~ Account A changes $500 → $300 between SELECTs',
        '~ Ledger drift 200 → $0',
        '~ Aborts 1 → 0',
      ],
      metrics: { drift: 0, retries: 0, aborts: 0, level: 'read committed' },
      scene: scene(
        {
          t2: t2({ sub: 'commits A -$200, +C', tags: [tag('committed', 'green')] }),
          audit: audit({ sub: '2 SELECTs, 1 txn', tags: [tag('saw $500 then $300', 'amber')] }),
          dbZone: dbZone({ sub: 'fresh snapshot per statement' }),
          gate: gate({ sub: 'read committed' }),
          db: db({ sub: 'new snap per SQL', load: 0.4 }),
          snap: snap('Audit Statements', [
            '> S1: SELECT A -> $500',
            '> S2: SELECT A -> $300',
            '! S2: +phantom row C',
          ]),
          accounts: accounts(['A', 'B', 'C'], {
            cells: { 0: 'hot', 2: 'hot' },
            sub: 'A=$300 · C inserted',
            marks: [mark(0, 'A: $500→$300', 'amber'), mark(2, 'phantom C', 'amber', 'bottom')],
          }),
          info: info('Statement Snapshots', [
            '+ S1: SELECT A -> $500',
            '+ T2: COMMIT (-$200 A, +C)',
            '! S2: SELECT A -> $300 (changed)',
            '! S2: WHERE bal>0 -> sees new C',
          ]),
        },
        {
          t2ToDb: t2ToDb({ label: 'COMMIT', tone: 'green' }),
          auditToDb: auditToDb({ label: 'S1 & S2', tone: 'amber' }),
          dbToGate: dbToGate({ label: '2 snaps' }),
          dbToSnap: dbToSnap({ label: 'track' }),
          gateToAcc: gateToAcc({ label: 'A, C', heads: 'both' }),
        },
        [
          { path: ['t2ToDb', 'dbToGate', 'gateToAcc'], kind: 'commit', keys: ['C'], rate: 0.7 },
          { path: ['auditToDb', 'dbToGate', 'gateToAcc'], kind: 'query', bounce: true, back: 'ack', rate: 1.0 },
        ],
      ),
    },
    {
      short: 'Lost update',
      chapter: 'problem',
      title: 'App-side read-modify-write loses an update',
      body: [
        'Read Committed also allows a read-modify-write lost update when application servers compute balances outside SQL.',
        'Checkout T1 and Settlement T2 both run <code>SELECT balance</code> on Account <code>A</code> ($500) and compute <code>500 - 100 = 400</code> in app memory.',
        'T1 updates <code>A</code> to $400 and commits. T2’s <code>UPDATE accounts SET balance = 400</code> then overwrites T1 without error, leaving $100 of ledger drift.',
      ],
      callout: {
        kind: 'warn',
        text: 'Row locks on <code>UPDATE</code> do not remember what value your earlier <code>SELECT</code> saw in application memory.',
      },
      changes: [
        '− Fraud Audit and Audit Statements',
        '+ Checkout T1 concurrent writer',
        '~ Isolation Gate permits blind overwrite',
        '~ Ledger drift 0 → $100',
      ],
      metrics: { drift: { v: 100, tone: 'bad' }, retries: 0, aborts: 0, level: 'read committed' },
      scene: scene(
        {
          t1: t1({ sub: 'reads $500 → $400', tags: [tag('500-100=400', 'orange')] }),
          t2: t2({ sub: 'reads $500 → $400', tags: [tag('overwrites T1', 'red')] }),
          dbZone: dbZone({ sub: 'read-modify-write race' }),
          gate: gate({ tone: 'red', state: 'hot', sub: 'no read-to-write lock' }),
          db: db({ sub: 'blind SET = 400', load: 0.55 }),
          accounts: accounts(['A', 'B', 'C'], {
            cells: { 0: 'abort' },
            sub: 'A=$400 (expected $300)',
            marks: [mark(0, '$400 · -$100 lost', 'red')],
          }),
          info: info('Lost Update Timeline', [
            '  T1: SELECT A -> $500',
            '  T2: SELECT A -> $500',
            '+ T1: SET bal=400; COMMIT',
            '! T2: SET bal=400 (wipes T1!)',
            '! Expected $300 · $100 lost',
          ]),
        },
        {
          t1ToDb: t1ToDb({ label: 'SET = 400', tone: 'orange' }),
          t2ToDb: t2ToDb({ label: 'SET = 400', tone: 'red' }),
          dbToGate: dbToGate({ label: 'no conflict', tone: 'red' }),
          gateToAcc: gateToAcc({ label: 'clobber A', tone: 'red' }),
        },
        [
          { path: ['t1ToDb', 'dbToGate', 'gateToAcc'], kind: 'sql', keys: ['A'], rate: 0.9 },
          { path: ['t2ToDb', 'dbToGate', 'gateToAcc'], kind: 'sql', keys: ['A'], rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Atomic SQL',
      chapter: 'solution',
      title: 'Atomic SQL and row locks stop lost updates',
      body: [
        'Push single-row math into one atomic statement: <code>UPDATE accounts SET balance = balance - 100 WHERE id = \'A\' AND balance &gt;= 100</code>.',
        'T1 locks row <code>A</code> and writes $400. T2 waits behind the row lock, re-evaluates the latest committed row ($400) under Read Committed, and writes $300.',
        'When app code must inspect rows before writing, lock them first with <code>SELECT ... FOR UPDATE</code> so concurrent writers wait until commit.',
      ],
      callout: {
        kind: 'tip',
        text: 'Read Committed re-checks the <code>WHERE</code> clause on the newly committed tuple after waiting for a row lock, stopping single-row lost updates.',
      },
      changes: [
        '~ Checkout T1 and Settlement T2 use atomic UPDATE',
        '~ Isolation Gate serializes row lock on A',
        '~ Account A updates cleanly to $300',
        '~ Ledger drift 100 → $0',
      ],
      metrics: { drift: 0, retries: 0, aborts: 0, level: 'read committed' },
      scene: scene(
        {
          t1: t1({ sub: 'SET bal = bal - 100', tags: [tag('A → $400', 'green')] }),
          t2: t2({ sub: 'waits, sees $400', tags: [tag('A → $300', 'green')] }),
          dbZone: dbZone({ sub: 'row lock + re-evaluation' }),
          gate: gate({ sub: 'row lock on A', tags: [tag('serialized A', 'green')] }),
          db: db({ sub: 're-evaluates A', load: 0.42 }),
          accounts: accounts(['A', 'B', 'C'], {
            cells: { 0: 'hot' },
            sub: 'A=$300 · exact balance',
            marks: [mark(0, 'locked → $300', 'green')],
          }),
          info: info('Atomic SQL & FOR UPDATE', [
            '+ SET bal = bal - 100',
            '+ T1 locks A, commits $400',
            '+ T2 waits, re-reads $400',
            '+ T2 writes $300 (drift $0)',
            '# or SELECT ... FOR UPDATE',
          ]),
        },
        {
          t1ToDb: t1ToDb({ label: 'bal - 100', tone: 'green' }),
          t2ToDb: t2ToDb({ label: 'waits lock', style: 'dashed', tone: 'amber' }),
          dbToGate: dbToGate({ label: 'X-lock A', tone: 'amber', labelAt: 0.36 }),
          gateToAcc: gateToAcc({ label: 'update A', tone: 'green' }),
        },
        [
          { path: ['t1ToDb', 'dbToGate', 'gateToAcc'], kind: 'sql', keys: ['A'], rate: 0.9 },
          { path: ['t2ToDb', 'dbToGate'], kind: 'lock', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Repeat. Read',
      chapter: 'solution',
      title: 'Repeatable Read freezes one snapshot per transaction',
      body: [
        '<span class="term">Repeatable read</span> freezes a transaction’s snapshot at its first query, so every statement inside it sees the exact same committed state.',
        'Fraud Audit sees $500 on every query and ignores newly committed <code>D</code>, blocking both nonrepeatable and phantom reads in PostgreSQL 17.12. If T1 and T2 both update <code>A</code>, PostgreSQL aborts T2 with SQLSTATE <code>40001</code>.',
        'By contrast, MySQL / InnoDB 8.4 defaults to <code>REPEATABLE READ</code> and prevents phantoms in locking reads using next-key gap locks.',
      ],
      callout: {
        kind: 'insight',
        text: 'PostgreSQL’s Snapshot Isolation prevents phantoms and single-row lost updates too, trading waits on conflicting writes for <code>40001</code> aborts.',
      },
      changes: [
        '+ Fraud Audit multi-query report',
        '+ Account D inserted concurrently (hidden)',
        '~ Isolation read committed → repeatable read',
        '~ Settlement T2 aborted on row conflict (40001)',
        '~ Aborts 0 → 1',
      ],
      metrics: { drift: 0, retries: 0, aborts: 1, level: 'repeatable read' },
      scene: scene(
        {
          t1: t1({ sub: 'updates A → commits', tags: [tag('committed', 'green')] }),
          t2: t2({ sub: 'concurrent write A', tags: [tag('40001 abort', 'red')] }),
          audit: audit({ sub: 'frozen snapshot', tags: [tag('always $500', 'green')] }),
          dbZone: dbZone({ sub: 'repeatable read (Snapshot Isolation)' }),
          gate: gate({ sub: 'first-committer wins' }),
          db: db({ sub: '1 snap per txn', load: 0.4 }),
          accounts: accounts(['A', 'B', 'C', 'D'], {
            cells: { 0: 'hot', 3: 'dim' },
            sub: 'D hidden from Audit',
            marks: [mark(0, 'T1 ok · T2 40001', 'amber'), mark(3, 'hidden D', 'violet', 'bottom')],
          }),
          info: info('Postgres vs InnoDB 8.4', [
            '+ PG: 1 snapshot -> no phantoms',
            '+ PG: concurrent write A -> 40001',
            '+ Audit: always reads $500',
            '# InnoDB default: REPEATABLE READ',
            '#   uses next-key gap locks',
          ]),
        },
        {
          t1ToDb: t1ToDb({ label: 'COMMIT A', tone: 'green' }),
          t2ToDb: t2ToDb({ label: '40001 abort', style: 'fail' }),
          auditToDb: auditToDb({ label: '1 snapshot', tone: 'amber' }),
          dbToGate: dbToGate({ label: 'snapshot' }),
          gateToAcc: gateToAcc({ label: 'A, D', heads: 'both' }),
        },
        [
          { path: ['t1ToDb', 'dbToGate', 'gateToAcc'], kind: 'commit', keys: ['A'], rate: 0.8 },
          { path: ['-t2ToDb'], kind: 'abort', rate: 0.6 },
          { path: ['auditToDb', 'dbToGate', 'gateToAcc'], kind: 'query', bounce: true, back: 'ack', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Write skew',
      chapter: 'problem',
      title: 'Disjoint updates trigger write skew under snapshot isolation',
      body: [
        'Repeatable Read still breaks cross-row invariants. Meridian Pay requires linked accounts <code>A</code> and <code>B</code> to maintain a combined reserve of at least $100.',
        'Starting from <code>A = $100</code> and <code>B = $100</code>, T1 and T2 read the same frozen snapshot (<code>$200</code> total). T1 withdraws $100 from <code>A</code> while T2 withdraws $100 from <code>B</code>.',
        'Because T1 and T2 update disjoint rows, neither write conflicts and both commit, leaving $0 total. <span class="term">Write skew</span> is an anomaly where concurrent transactions read overlapping data under snapshot isolation and update disjoint rows to break an invariant.',
      ],
      callout: {
        kind: 'warn',
        text: 'Snapshot isolation checks write-write collisions on the same row, never read-write conflicts across separate rows.',
      },
      changes: [
        '− Fraud Audit',
        '+ Shared Snapshot bounds panel',
        '~ Checkout T1 withdraws $100 from A',
        '~ Settlement T2 withdraws $100 from B',
        '~ Ledger drift 0 → $100',
        '~ Aborts 1 → 0',
      ],
      metrics: { drift: { v: 100, tone: 'bad' }, retries: 0, aborts: 0, level: 'repeatable read' },
      scene: scene(
        {
          t1: t1({ sub: 'reads A,B · A → $0', tags: [tag('committed', 'orange')] }),
          t2: t2({ sub: 'reads A,B · B → $0', tags: [tag('committed', 'green')] }),
          dbZone: dbZone({ sub: 'invariant: A + B >= $100 broken' }),
          gate: gate({ tone: 'red', state: 'hot', sub: 'disjoint writes ok?' }),
          db: db({ sub: 'A=$100, B=$100 snap', load: 0.52 }),
          snap: snap('Shared Snapshot', [
            '> T1 & T2 see A=$100',
            '> T1 & T2 see B=$100',
            '! disjoint rows pass!',
          ]),
          accounts: accounts(['A', 'B', 'C', 'D'], {
            cells: { 0: 'abort', 1: 'abort' },
            sub: 'A + B = $0 (min $100!)',
            marks: [mark(0, 'T1: A→$0', 'red'), mark(1, 'T2: B→$0', 'red', 'bottom')],
          }),
          info: info('Write Skew on A + B >= $100', [
            '  Start: A=$100, B=$100 ($200)',
            '+ T1 reads (100,100), writes A=0',
            '+ T2 reads (100,100), writes B=0',
            '! Disjoint rows -> both commit!',
            '! Reserve = $0 ($100 deficit)',
          ]),
        },
        {
          t1ToDb: t1ToDb({ label: 'UPDATE A', tone: 'orange' }),
          t2ToDb: t2ToDb({ label: 'UPDATE B', tone: 'green' }),
          dbToGate: dbToGate({ label: 'no row clash', tone: 'red' }),
          dbToSnap: dbToSnap({ label: 'same snap' }),
          gateToAcc: gateToAcc({ label: 'A=$0, B=$0', tone: 'red' }),
        },
        [
          { path: ['t1ToDb', 'dbToGate', 'gateToAcc'], kind: 'sql', keys: ['A'], rate: 0.9 },
          { path: ['t2ToDb', 'dbToGate', 'gateToAcc'], kind: 'sql', keys: ['B'], rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Serializable',
      chapter: 'solution',
      title: 'Serializable SSI detects cycles and aborts conflicts',
      body: [
        '<span class="term">Serializable</span> is the strictest SQL isolation level, guaranteeing concurrent transactions commit only if their result matches some serial one-by-one execution order.',
        'PostgreSQL uses Serializable Snapshot Isolation (SSI) without blocking readers. Predicate locks (<code>SIReadLock</code> in <code>pg_locks</code>) track what each transaction read across <code>A</code> and <code>B</code>.',
        'SSI spots the mutual read-write cycle, commits T1 (<code>A = $0</code>), and aborts T2 with SQLSTATE <code>40001</code>. Reserve stays at $100 with $0 drift.',
      ],
      callout: {
        kind: 'insight',
        text: '<code>SIReadLock</code> never blocks queries: it records read predicates so PostgreSQL detects dangerous dependency cycles before committing.',
      },
      changes: [
        '~ Shared Snapshot → pg_locks (SSI)',
        '~ Isolation repeatable read → serializable',
        '~ Isolation Gate tracks SIReadLock predicates',
        '~ Ledger drift 100 → $0',
        '~ Aborts 0 → 1',
      ],
      metrics: { drift: 0, retries: 0, aborts: 1, level: 'serializable' },
      scene: scene(
        {
          t1: t1({ sub: 'reads A,B · A → $0', tags: [tag('committed', 'green')] }),
          t2: t2({ sub: 'rw-cycle detected', tags: [tag('40001 abort', 'red')] }),
          dbZone: dbZone({ sub: 'Serializable Snapshot Isolation (SSI)' }),
          gate: gate({ sub: 'SIReadLock tracking', tags: [tag('cycle caught', 'green')] }),
          db: db({ sub: 'SSI rw-conflict', load: 0.45 }),
          snap: snap('pg_locks (SSI)', [
            '+ SIReadLock on A',
            '+ SIReadLock on B',
            '! T1 <-> T2 rw-cycle',
          ]),
          accounts: accounts(['A', 'B', 'C', 'D'], {
            cells: { 0: 'hot', 1: 'hot' },
            sub: 'A=$0, B=$100 (total $100)',
            marks: [mark(0, 'SIREAD · $0', 'green'), mark(1, 'SIREAD · $100', 'amber', 'bottom')],
          }),
          info: info('SSI Stops Write Skew', [
            '+ T1 & T2 take SIReadLock A,B',
            '+ T1 commits A=$0',
            '! T2 commit completes rw-cycle',
            '+ PG aborts T2 (SQLSTATE 40001)',
            '+ Reserve stays $100 (drift $0)',
          ]),
        },
        {
          t1ToDb: t1ToDb({ label: 'COMMIT A', tone: 'green' }),
          t2ToDb: t2ToDb({ label: '40001 abort', style: 'fail' }),
          dbToGate: dbToGate({ label: 'SIReadLock', tone: 'amber', labelAt: 0.36 }),
          dbToSnap: dbToSnap({ label: 'pg_locks' }),
          gateToAcc: gateToAcc({ label: 'predicate', tone: 'amber', heads: 'both' }),
        },
        [
          { path: ['t1ToDb', 'dbToGate', 'gateToAcc'], kind: 'commit', keys: ['A'], rate: 0.8 },
          { path: ['-t2ToDb'], kind: 'abort', rate: 0.7 },
          { path: ['dbToGate'], kind: 'lock', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Retry loop',
      chapter: 'tradeoff',
      title: 'Higher isolation requires idempotent 40001 retry loops',
      body: [
        'Repeatable Read and Serializable shift waiting into optimistic aborts. When T2 conflicts with T1, PostgreSQL rolls T2 back with SQLSTATE <code>40001</code> instead of stalling writes.',
        'Applications using these levels must catch <code>40001</code> errors and retry the entire transaction from <code>BEGIN</code> inside an idempotent loop.',
        'T2 retries on a fresh snapshot, sees <code>A = $0</code> and <code>B = $100</code>, and declines the withdrawal safely.',
      ],
      callout: {
        kind: 'warn',
        text: 'Never retry only the single failing SQL statement inside an aborted transaction: the old snapshot is gone, so retry from <code>BEGIN</code>.',
      },
      changes: [
        '~ pg_locks (SSI) → App Retry Loop',
        '~ Settlement T2 catches 40001 and retries from BEGIN',
        '~ Retries 0 → 1',
      ],
      metrics: { drift: 0, retries: 1, aborts: 1, level: 'serializable' },
      scene: scene(
        {
          t1: t1({ sub: 'A=$0 committed', tags: [tag('done', 'green')] }),
          t2: t2({ sub: '40001 → retries', tags: [tag('retry #1 ok', 'teal')] }),
          dbZone: dbZone({ sub: 'idempotent retry on fresh snapshot' }),
          gate: gate({ sub: 'new snapshot for T2' }),
          db: db({ sub: 'T2: A=$0, B=$100', load: 0.35 }),
          snap: snap('App Retry Loop', [
            '1. catch SQLSTATE 40001',
            '2. ROLLBACK & retry BEGIN',
            '+ 3. see A=$0, B=$100 -> stop',
          ]),
          accounts: accounts(['A', 'B', 'C', 'D'], {
            cells: { 0: 'dim', 1: 'hot' },
            sub: 'reserve A+B = $100 held',
            marks: [mark(0, 'A=$0', 'slate'), mark(1, 'B=$100 kept', 'green', 'bottom')],
          }),
          info: info('Client Retry Trade-off', [
            '+ T2 catches 40001 conflict',
            '+ Re-runs entire txn from BEGIN',
            '+ Sees A=$0, B=$100 ($100 left)',
            '+ Declines payout cleanly',
            '# Higher isolation = more retries',
          ]),
        },
        {
          t1ToDb: t1ToDb({ label: 'idle', style: 'off' }),
          t2ToDb: t2ToDb({ label: 'retry BEGIN', tone: 'teal' }),
          dbToGate: dbToGate({ label: 'fresh snap' }),
          dbToSnap: dbToSnap({ label: '40001 loop' }),
          gateToAcc: gateToAcc({ label: 'check A,B', heads: 'both' }),
        },
        [
          { path: ['t2ToDb', 'dbToGate', 'gateToAcc'], kind: 'query', bounce: true, back: 'ack', rate: 1.0 },
          { path: ['-t2ToDb'], kind: 'abort', rate: 0.4 },
        ],
      ),
    },
    {
      short: 'Pick a level',
      chapter: 'technique',
      title: 'Match the isolation level to each workload invariant',
      body: [
        'Choose the cheapest isolation tool that enforces each transaction’s real invariant rather than raising every query globally.',
        'Keep Read Committed with atomic <code>UPDATE</code> or <code>SELECT ... FOR UPDATE</code> for single-row balance updates and ordered row locks.',
        'Use Repeatable Read for consistent multi-query reports like Fraud Audit, and reserve Serializable with <code>40001</code> retry loops for cross-row rules.',
      ],
      callout: {
        kind: 'tip',
        text: 'An alternative for known pairs like <code>A</code> and <code>B</code> is locking both rows upfront in canonical order under Read Committed.',
      },
      changes: [
        '+ Fraud Audit reporting session',
        '− App Retry Loop',
        '~ Isolation Decision Guide compares workloads',
        '~ Isolation serializable → matched',
      ],
      metrics: { drift: 0, retries: 1, aborts: 1, level: 'matched' },
      scene: matchedScene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'What to remember',
      body: [
        '<ul class="takeaways"><li><b>Read Committed</b> (PostgreSQL’s <code>default_transaction_isolation</code>) takes a per-statement snapshot and promotes <code>READ UNCOMMITTED</code> so <b>dirty reads</b> never happen.</li><li>Per-statement snapshots still allow <b>nonrepeatable reads</b>, <b>phantom reads</b>, and app-side lost updates without atomic SQL or <code>SELECT ... FOR UPDATE</code>.</li><li><b>Repeatable Read</b> freezes one snapshot per transaction, blocking nonrepeatable reads, same-row overwrites (<code>40001</code>), and Postgres phantoms (InnoDB uses gap locks).</li><li>Snapshot isolation still allows <b>write skew</b> when transactions read overlapping rows and update disjoint rows.</li><li><b>Serializable</b> (SSI via <code>SIReadLock</code> in <code>pg_locks</code>) catches <code>rw</code>-cycles and raises <code>40001</code>, requiring full retries from <code>BEGIN</code>.</li></ul>',
      ],
      callout: {
        kind: 'next',
        text: 'Next up: <b>Vacuum, Bloat &amp; Transaction ID Wraparound</b>. Why MVCC dead tuples pile up and how long idle transactions trigger bloat and wraparound emergencies.',
      },
      metrics: { drift: 0, retries: 1, aborts: 1, level: 'matched' },
      scene: matchedScene,
    },
  ],
};
