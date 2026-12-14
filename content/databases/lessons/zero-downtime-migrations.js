import { box, log, zone, panel, link, tag, mark, scene } from '../../../engine/kit.js';

// Shared Meridian Pay cast (icons & tones fixed per notes/databases/plan.md).
const payments = (o = {}) =>
  box(96, 112, 'Payment API', { icon: 'card', tone: 'orange', ...o });
const appV2 = (o = {}) =>
  box(96, 256, 'App v2', { icon: 'card', tone: 'orange', ...o });
const migrator = (o = {}) =>
  box(96, 256, 'Migration Job', { icon: 'service', tone: 'blue', ...o });
const reporting = (o = {}) =>
  box(96, 390, 'Reporting BI', { icon: 'chart', tone: 'violet', ...o });

const dbZone = (o = {}) =>
  zone(522, 250, 548, 480, 'PostgreSQL 17.12 Primary', { tone: 'violet', ...o });

const db = (o = {}) =>
  box(354, 112, 'DB Engine', { icon: 'db', tone: 'violet', ...o });
const locks = (o = {}) =>
  box(354, 256, 'Lock Manager', { icon: 'lock', tone: 'amber', ...o });
const stats = (o = {}) =>
  box(354, 408, 'pg_stat_statements', { icon: 'search', tone: 'blue', ...o });

const txTable = (o = {}) =>
  log(652, 104, 'transactions', {
    labelAt: 'top',
    slots: 6,
    to: 6,
    keys: ['A', 'B', 'C', 'D', 'E', 'F'],
    offsets: false,
    tone: 'teal',
    sub: '50M rows · live heap',
    ...o,
  });

const lockQueue = (cells, marks, o = {}) =>
  log(652, 248, 'Lock queue', {
    labelAt: 'top',
    slots: 5,
    to: 5,
    keys: ['AS', 'AE', 'AS', 'RW', 'AS'],
    offsets: false,
    tone: 'amber',
    sub: 'AS=read · RW=write · AE=DDL',
    cells,
    marks,
    ...o,
  });

const newHeap = (o = {}) =>
  log(652, 248, 'Rewritten heap', {
    labelAt: 'top',
    slots: 6,
    to: 4,
    keys: ['A', 'B', 'C', 'D'],
    offsets: false,
    tone: 'red',
    sub: 'copying 50M rows',
    cells: { '0-3': 'hot' },
    ...o,
  });

const stagePanel = (title, lines, o = {}) =>
  panel(652, 248, title, lines, { w: 272, ...o });

const infoPanel = (title, lines, o = {}) =>
  panel(652, 414, title, lines, { w: 272, ...o });

// Common links.
const p2d = (o = {}) =>
  link('payments', 'db', { fromSide: 'r', toSide: 'l', ...o });
const v2d = (o = {}) =>
  link('appV2', 'db', { fromSide: 'r', toSide: 'l', mid: 0.45, labelAt: 0.35, ...o });
const m2l = (o = {}) =>
  link('migrator', 'locks', { fromSide: 'r', toSide: 'l', ...o });
const m2s = (o = {}) =>
  link('migrator', 'stats', { fromSide: 'r', toSide: 'l', ...o });
const s2l = (o = {}) =>
  link('stats', 'locks', { fromSide: 't', toSide: 'b', labelAt: 0.3, ...o });
const r2l = (o = {}) =>
  link('reporting', 'locks', { fromSide: 'r', toSide: 'b', tone: 'violet', labelAt: 0.35, ...o });
const d2l = (o = {}) =>
  link('db', 'locks', { fromSide: 'b', toSide: 't', labelAt: 0.48, ...o });
const l2d = (o = {}) =>
  link('locks', 'db', { fromSide: 't', toSide: 'b', labelAt: 0.48, ...o });
const d2tx = (o = {}) =>
  link('db', 'txTable', { fromSide: 'r', toSide: 'l', ...o });
const l2m = (to, o = {}) =>
  link('locks', to, { fromSide: 'r', toSide: 'l', ...o });
const m2tx = (from, o = {}) =>
  link(from, 'txTable', { fromSide: 't', toSide: 'b', ...o });

// Clean final contracted state (shared between Step 10 and Recap).
const finalScene = scene(
  {
    appV2: appV2({ label: 'App v3', sub: 'merchant_ref only', tags: [tag('0 errors', 'green')] }),
    migrator: migrator({ y: 390, sub: 'DROP COLUMN code', tags: [tag('lock_timeout = 2s', 'green')] }),
    dbZone: dbZone({ sub: 'Phase 4 · Contracted (0 downtime)' }),
    db: db({ sub: 'clean schema', load: 0.3 }),
    locks: locks({ sub: 'brief AE · 0 blocked' }),
    stats: stats({ sub: '0 queries use code', tags: [tag('verified unused', 'green')] }),
    txTable: txTable({ sub: 'merchant_ref NOT NULL', cells: { '0-5': 'hot' } }),
    phasePanel: stagePanel('Phase 4 · Contract Schema', [
      '+ pg_stat_statements: 0 on code',
      '+ SET lock_timeout = \'2s\'',
      '+ DROP COLUMN code (metadata)',
      '+ Zero errors across deploy',
    ]),
    infoPanel: infoPanel('Tradeoff: Safety vs Steps', [
      '+ 0 downtime & safe rollbacks',
      '! Extra deploy hops (v1→v2→v3)',
      '! Temporary dual-column storage',
    ]),
  },
  {
    v2d: v2d({ label: 'merchant_ref', tone: 'green' }),
    d2tx: d2tx({ label: 'OLTP SQL', tone: 'green' }),
    m2s: m2s({ label: '0 refs', tone: 'blue' }),
    s2l: s2l({ label: 'safe drop', tone: 'green' }),
    l2p: l2m('phasePanel', { label: 'DROP COL', tone: 'teal' }),
    p2tx: m2tx('phasePanel', { label: 'clean schema', tone: 'green' }),
  },
  [
    { path: ['v2d', 'd2tx'], kind: 'sql', keys: ['A', 'B', 'C'], bounce: true, back: 'ack', rate: 1.5 },
    { path: ['m2s', 's2l', 'l2p', 'p2tx'], kind: 'meta', rate: 0.6 },
  ],
);

export default {
  id: 'zero-downtime-migrations',
  title: 'Zero-Downtime Schema Migrations',
  summary: 'Run live DDL safely with lock timeouts, concurrent indexes, not-valid constraints, and expand-and-contract.',
  minutes: 11,
  level: 'intermediate',
  metrics: [
    { key: 'blocked', label: 'Blocked requests', better: 'lower' },
    { key: 'lockMs', label: 'Lock wait', unit: 'ms', better: 'lower' },
    { key: 'phase', label: 'Rollout phase' },
    { key: 'errors', label: 'Failed writes', better: 'lower' },
  ],
  legend: [
    ['sql', 'SQL query / write'],
    ['lock', 'lock request / wait'],
    ['page', 'rewritten heap page'],
    ['meta', 'DDL / metadata change'],
    ['batch', 'backfill batch'],
    ['ack', 'response'],
    ['abort', 'timeout / failure'],
  ],
  goals: [
    { text: 'Why waiting DDL stalls live reads and writes in a lock queue', step: 2 },
    { text: 'Which ALTER TABLE changes trigger a full table rewrite', step: 3 },
    { text: 'How lock_timeout stops DDL from blocking live traffic', step: 4 },
    { text: 'How a concurrent index build avoids write locks and invalid leftovers', step: 5 },
    { text: 'How a not-valid constraint validates old rows in two steps', step: 6 },
    { text: 'How expand and contract dual-writes safely across rolling deploys', step: 8 },
  ],
  quiz: [
    {
      q: 'Reporting BI is running a 20-second query on <code>transactions</code> when Migration Job runs <code>ALTER TABLE</code> without setting <code>lock_timeout</code>. Seconds later, live checkout <code>SELECT</code> and <code>INSERT</code> latency spikes. Why?',
      options: [
        'PostgreSQL upgrades Reporting BI’s ACCESS SHARE lock to ACCESS EXCLUSIVE until the scan ends',
        'Waiting DDL holds its place in the FIFO lock queue, blocking newer reads and writes behind it',
        'ALTER TABLE starts rewriting heap pages immediately while Reporting BI holds an older snapshot',
        'Default statement_timeout cancels checkout queries after 1 s while letting DDL wait indefinitely',
      ],
      answer: 1,
      why: 'Because PostgreSQL grants conflicting locks in FIFO order, a queued <code>ACCESS EXCLUSIVE</code> request blocks every incoming <code>SELECT</code> (<code>ACCESS SHARE</code>) and <code>INSERT</code> (<code>ROW EXCLUSIVE</code>) behind it. With <code>lock_timeout</code> defaulting to <code>0 ms</code>, DDL waits forever; setting <code>SET lock_timeout = \'2s\'</code> aborts the DDL early so live traffic resumes.',
    },
    {
      q: 'An engineer runs <code>CREATE UNIQUE INDEX CONCURRENTLY</code> on <code>transactions(merchant_ref)</code>, and the build fails on pass 2 due to a concurrent duplicate insert. What state is the database in?',
      options: [
        'PostgreSQL rolls back the catalog cleanly, leaving zero index metadata or write overhead',
        'The partial index serves reads immediately for unique rows until REINDEX finishes it',
        'Writes remain blocked under a lingering SHARE lock until an operator clears pg_locks',
        'An invalid index remains in pg_index, ignored by reads yet still slowing every write',
      ],
      answer: 3,
      why: '<code>CREATE UNIQUE INDEX CONCURRENTLY</code> acquires <code>SHARE UPDATE EXCLUSIVE</code> so live writes continue during the two-pass build. When pass 2 fails, it leaves an invalid entry (<code>pg_index.indisvalid = false</code>) that the query planner ignores yet writes still maintain, so drop or rebuild it.',
    },
    {
      q: 'Meridian Pay needs <code>CHECK (amount_cents &gt; 0)</code> on 50M rows without stalling live checkouts. How do <code>NOT VALID</code> and <code>VALIDATE CONSTRAINT</code> avoid downtime?',
      options: [
        'NOT VALID skips scanning old rows while guarding new writes; VALIDATE scans under SHARE UPDATE EXCLUSIVE',
        'NOT VALID checks existing rows asynchronously in autovacuum while letting invalid new rows commit',
        'VALIDATE CONSTRAINT skips reading historical heap pages completely by trusting table statistics',
        'NOT VALID holds SHARE lock across the whole 50M-row scan so concurrent writes pause safely until done',
      ],
      answer: 0,
      why: 'Adding a constraint directly scans all 50M rows under an exclusive lock. Splitting it with <code>NOT VALID</code> enforces the rule on new writes after a tiny metadata lock, and <code>VALIDATE CONSTRAINT</code> verifies older rows under <code>SHARE UPDATE EXCLUSIVE</code> without blocking reads or writes.',
    },
    {
      q: 'On PostgreSQL 17.12, which migration triggers a full 50M-row table rewrite under an <code>ACCESS EXCLUSIVE</code> lock?',
      options: [
        'Adding a nullable merchant_ref VARCHAR column with no default value',
        'Adding a currency column with a constant DEFAULT \'USD\' expression',
        'Widening an existing amount_cents column from INT to BIGINT in place',
        'Dropping the obsolete code column after checking pg_stat_statements',
      ],
      answer: 2,
      why: 'Since PostgreSQL 11+, adding a column with no default or a non-volatile constant default updates metadata only, and dropping a column marks metadata hidden. Changing <code>INT</code> to <code>BIGINT</code> alters on-disk tuple layout, forcing a full table rewrite.',
    },
    {
      q: 'Why does Meridian Pay use expand and contract instead of running <code>ALTER TABLE transactions RENAME COLUMN code TO merchant_ref</code> during a rolling app deploy?',
      options: [
        'Renaming a column in PostgreSQL forces a multi-minute table rewrite under ACCESS EXCLUSIVE',
        'Old app containers still query code while new ones expect merchant_ref, causing SQL errors',
        'PostgreSQL disables all B+Tree indexes permanently whenever an existing column is renamed',
        'Dual-writing via COALESCE automatically converts VARCHAR columns to BIGINT without downtime',
      ],
      answer: 1,
      why: 'Renaming a column is fast metadata in PostgreSQL, yet during a rolling deploy old <code>App v1</code> containers and new containers overlap. Keeping both columns via <b>expand and contract</b> lets both versions succeed until old pods drain and <code>pg_stat_statements</code> shows zero queries using <code>code</code>.',
    },
  ],
  steps: [
    {
      short: 'Live schema',
      chapter: 'setup',
      title: 'Changing a live 50M-row table without downtime',
      body: [
        'Meridian Pay’s <code>transactions</code> table holds 50 million live rows while Payment API writes checkouts and Reporting BI runs analytics queries.',
        'Product needs four schema updates: rename <code>code</code> to <code>merchant_ref</code>, widen <code>INT</code> to <code>BIGINT</code>, add a <code>CHECK</code> constraint, and add an index.',
        'Running naive <code>ALTER TABLE</code> statements directly on production risks stalling traffic or breaking rolling app deploys.',
      ],
      callout: {
        kind: 'insight',
        text: 'Zero-downtime migrations break schema changes into small, non-blocking database and application steps.',
      },
      metrics: { blocked: 0, lockMs: 0, phase: 'Planned', errors: 0 },
      scene: scene(
        {
          payments: payments({ sub: 'live OLTP traffic', tags: [tag('steady OLTP', 'green')] }),
          migrator: migrator({ sub: '4 pending updates', state: 'dim' }),
          reporting: reporting({ sub: 'live analytics' }),
          dbZone: dbZone({ sub: '0 blocked · live OLTP' }),
          db: db({ sub: 'transactions · 50M', load: 0.35 }),
          locks: locks({ sub: 'no contention' }),
          txTable: txTable(),
          stagePanel: stagePanel('4 Pending Schema Changes', [
            '1. Rename code → merchant_ref',
            '2. Widen INT → BIGINT column',
            '3. Add CHECK (amount_cents > 0)',
            '4. Index merchant_ref lookups',
          ]),
          infoPanel: infoPanel('Production Goals', [
            '+ Keep SELECT & INSERT running',
            '+ Avoid long exclusive locks',
            '+ Survive rolling app deploys',
            '# 0 blocked requests today',
          ]),
        },
        {
          p2d: p2d({ label: 'OLTP SQL', tone: 'green' }),
          d2tx: d2tx({ label: 'AS / RW', tone: 'green' }),
          m2l: m2l({ label: 'planned DDL', style: 'dashed' }),
          r2l: r2l({ label: 'SELECT' }),
          l2d: l2d({ label: 'AS ok', tone: 'green' }),
        },
        [
          { path: ['p2d', 'd2tx'], kind: 'sql', keys: ['A', 'B', 'C'], bounce: true, back: 'ack', rate: 1.4 },
          { path: ['r2l', 'l2d', 'd2tx'], kind: 'sql', keys: ['D', 'E'], bounce: true, back: 'ack', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'Lock queue',
      chapter: 'problem',
      title: 'Waiting DDL stalls traffic in a lock queue',
      body: [
        'Reporting BI begins a 12-second scan holding <code>ACCESS SHARE</code> (<code>AS</code>) on <code>transactions</code>.',
        'Migration Job then issues <code>ALTER TABLE</code>, requesting <code>ACCESS EXCLUSIVE</code> (<code>AE</code>), and waits behind Reporting BI in the lock queue.',
        'Because locks grant in FIFO order, 48 incoming reads and writes (illustrative) pile behind the waiting DDL (12,000 ms wait).',
      ],
      callout: {
        kind: 'warn',
        text: 'Inspect stalled locks in <code>pg_locks</code> and identify the blocking query with <code>pg_blocking_pids(pid)</code>.',
      },
      changes: [
        '− 4 Pending Schema Changes',
        '+ Lock queue',
        '~ Blocked requests 0 → 48',
        '~ Lock wait 0 → 12000 ms',
        '~ Rollout phase Planned → Stalled',
      ],
      metrics: { blocked: { v: 48, tone: 'bad' }, lockMs: { v: 12000, tone: 'bad' }, phase: 'Stalled', errors: 0 },
      scene: scene(
        {
          payments: payments({ sub: 'traffic stalled', tags: [tag('queued on AE', 'red')] }),
          migrator: migrator({ sub: 'ALTER waiting', tags: [tag('wants AE lock', 'red')] }),
          reporting: reporting({ sub: '12 s scan (AS)', tags: [tag('holds AS lock', 'violet')] }),
          dbZone: dbZone({ sub: 'FIFO lock queue stall' }),
          db: db({ state: 'hot', sub: 'requests backed up', tags: [tag('48 queued', 'red')] }),
          locks: locks({ tone: 'red', state: 'hot', sub: 'FIFO wait line' }),
          txTable: txTable({ cells: { '0-5': 'open' }, marks: [mark(2, 'blocked by AE', 'red', 'bottom')] }),
          lockQueue: lockQueue(
            { 0: 'hot', '1-4': 'open' },
            [mark(0, 'Report', 'green', 'bottom'), mark(2, '48 stalled', 'red', 'bottom')],
          ),
          infoPanel: infoPanel('Diagnostics (pg_locks)', [
            '+ 1. Report holds ACCESS SHARE',
            '! 2. ALTER waits ACCESS EXCL',
            '! 3. New AS/RW queue behind AE',
            '# pg_blocking_pids(ddl) → Report',
          ]),
        },
        {
          p2d: p2d({ label: 'queued', style: 'fail' }),
          d2l: d2l({ label: 'waits AE', style: 'fail' }),
          m2l: m2l({ label: 'ALTER (AE)', tone: 'red' }),
          r2l: r2l({ label: 'holds AS' }),
          l2q: l2m('lockQueue', { label: 'FIFO', style: 'fail' }),
          q2tx: m2tx('lockQueue', { fromCell: 0, toCell: 0, label: 'AS active', tone: 'green', labelAt: 0.48 }),
        },
        [
          { path: ['p2d', 'd2l'], kind: 'abort', rate: 1.5 },
          { path: ['m2l'], kind: 'lock', rate: 0.6 },
          { path: ['r2l', 'l2q', 'q2tx'], kind: 'sql', keys: ['D'], rate: 0.6 },
        ],
      ),
    },
    {
      short: 'Table rewrite',
      chapter: 'problem',
      title: 'Type changes trigger a full table rewrite',
      body: [
        'Since PostgreSQL 11+, <code>ADD COLUMN</code> with a non-volatile <code>DEFAULT</code> updates catalog metadata instantly without copying rows.',
        'A <span class="term">table rewrite</span> copies every existing row into a new heap file under <code>ACCESS EXCLUSIVE</code>, which widening <code>INT</code> to <code>BIGINT</code> triggers.',
        'Volatile defaults like <code>random()</code> force the same slow rewrite, blocking 120 requests and timing out 35 writes (180,000 ms, illustrative).',
      ],
      callout: {
        kind: 'warn',
        text: 'Avoid in-place type alters and volatile column defaults on live tables; expand with a new column instead.',
      },
      changes: [
        '− Lock queue',
        '+ Rewritten heap',
        '~ Blocked requests 48 → 120',
        '~ Lock wait 12000 → 180000 ms',
        '~ Rollout phase Stalled → Rewrite',
        '~ Failed writes 0 → 35',
      ],
      metrics: {
        blocked: { v: 120, tone: 'bad' },
        lockMs: { v: 180000, tone: 'bad' },
        phase: 'Rewrite',
        errors: { v: 35, tone: 'bad' },
      },
      scene: scene(
        {
          payments: payments({ sub: 'writes timing out', tags: [tag('35 failed writes', 'red')] }),
          migrator: migrator({ sub: 'TYPE BIGINT active', tags: [tag('holds AE lock', 'red')] }),
          reporting: reporting({ sub: 'reads blocked too', tags: [tag('waiting on AE', 'red')] }),
          dbZone: dbZone({ sub: 'rewriting 50M rows (AE)' }),
          db: db({ state: 'hot', load: 0.95, sub: 'copying all pages', tags: [tag('120 blocked', 'red')] }),
          locks: locks({ tone: 'red', state: 'hot', sub: 'AE held for minutes' }),
          txTable: txTable({ sub: 'old heap · locked (AE)', cells: { '0-5': 'dim' } }),
          newHeap: newHeap(),
          infoPanel: infoPanel('Metadata-Only vs Rewrite', [
            '+ ADD col DEFAULT \'USD\' → fast',
            '! INT → BIGINT → full rewrite',
            '! DEFAULT random() → rewrite',
            '# Rewrite holds AE for minutes',
          ]),
        },
        {
          p2d: p2d({ label: 'timeouts', style: 'fail' }),
          m2l: m2l({ label: 'holds AE', tone: 'red' }),
          r2l: r2l({ label: 'blocked', style: 'fail' }),
          l2new: l2m('newHeap', { label: 'AE lock', tone: 'red' }),
          tx2new: link('txTable', 'newHeap', {
            fromSide: 'b',
            toSide: 't',
            fromCell: 3,
            toCell: 3,
            label: 'copy pages',
            labelAt: 0.32,
            tone: 'amber',
          }),
        },
        [
          { path: ['p2d'], kind: 'abort', rate: 1.5 },
          { path: ['tx2new'], kind: 'page', rate: 1.2 },
        ],
      ),
    },
    {
      short: 'Lock timeout',
      chapter: 'solution',
      title: 'Guard DDL with lock_timeout before blocking traffic',
      body: [
        'PostgreSQL 17.12 defaults both <code>lock_timeout</code> and <code>statement_timeout</code> to <code>0 ms</code> (unlimited), letting stalled DDL block traffic indefinitely.',
        'Running <code>SET lock_timeout = \'2s\'</code> aborts the migration after 2,000 ms if Reporting BI holds a conflicting lock.',
        'Live traffic resumes with zero blocked requests and zero failed writes while the migration job retries cleanly with backoff.',
      ],
      callout: {
        kind: 'tip',
        text: 'Always wrap production DDL in a short <code>lock_timeout</code> plus retry loop so one slow report never causes an outage.',
      },
      changes: [
        '− Rewritten heap',
        '+ Lock queue',
        '~ Blocked requests 120 → 0',
        '~ Lock wait 180000 → 2000 ms',
        '~ Rollout phase Rewrite → Guarded',
        '~ Failed writes 35 → 0',
      ],
      metrics: { blocked: 0, lockMs: 2000, phase: 'Guarded', errors: 0 },
      scene: scene(
        {
          payments: payments({ sub: 'traffic flowing', tags: [tag('0 blocked', 'green')] }),
          migrator: migrator({ sub: 'lock_timeout = 2s', tags: [tag('aborts & retries', 'amber')] }),
          reporting: reporting({ sub: '12 s scan (AS)', tags: [tag('finishes safely', 'violet')] }),
          dbZone: dbZone({ sub: 'DDL guarded · traffic safe' }),
          db: db({ sub: 'serves live OLTP', load: 0.35 }),
          locks: locks({ sub: '2s timeout · cleared' }),
          txTable: txTable({ cells: { '0-5': 'hot' } }),
          lockQueue: lockQueue(
            { 0: 'hot', 1: 'abort', '2-4': 'hot' },
            [mark(1, '2s timeout', 'amber', 'bottom'), mark(3, 'traffic ok', 'green', 'bottom')],
            { tone: 'teal', sub: 'AE aborted @ 2s' },
          ),
          infoPanel: infoPanel('Session Guardrails (PG 17)', [
            '+ lock_timeout def: 0 ms → 2s',
            '+ statement_timeout def: 0 ms',
            '+ Aborts AE before pileup',
            '+ Retry DDL with backoff',
          ]),
        },
        {
          p2d: p2d({ label: 'OLTP SQL', tone: 'green' }),
          d2tx: d2tx({ label: 'AS / RW', tone: 'green' }),
          m2l: m2l({ label: '2s abort', style: 'dashed', tone: 'amber' }),
          r2l: r2l({ label: 'holds AS' }),
          l2q: l2m('lockQueue', { label: 'cleared', tone: 'green' }),
          q2tx: m2tx('lockQueue', { fromCell: 4, toCell: 5, label: 'runs ok', tone: 'green' }),
        },
        [
          { path: ['p2d', 'd2tx'], kind: 'sql', keys: ['A', 'B', 'C'], bounce: true, back: 'ack', rate: 1.5 },
          { path: ['r2l', 'l2q', 'q2tx'], kind: 'sql', keys: ['D'], rate: 0.6 },
          { path: ['-m2l'], kind: 'abort', rate: 0.5 },
        ],
      ),
    },
    {
      short: 'Online index',
      chapter: 'solution',
      title: 'Concurrent index builds avoid write locks',
      body: [
        'Plain <code>CREATE INDEX</code> takes a <code>SHARE</code> lock, blocking every <code>INSERT</code>, <code>UPDATE</code>, and <code>DELETE</code> until the B+Tree finishes.',
        'A <span class="term">concurrent index build</span> (<code>CREATE INDEX CONCURRENTLY</code>) scans the table twice under <code>SHARE UPDATE EXCLUSIVE</code> so live writes continue.',
        'If pass 2 aborts, an invalid index (<code>pg_index.indisvalid = false</code>) remains, ignored by reads yet still maintained by writes.',
        'Drop or rebuild that invalid index with <code>CONCURRENTLY</code>.',
      ],
      callout: {
        kind: 'warn',
        text: '<code>CREATE INDEX CONCURRENTLY</code> cannot run inside a <code>BEGIN ... COMMIT</code> transaction block.',
      },
      changes: [
        '− Lock queue',
        '+ idx_tx_ref',
        '~ Lock wait 2000 → 0 ms',
        '~ Rollout phase Guarded → Idx build',
      ],
      metrics: { blocked: 0, lockMs: 0, phase: 'Idx build', errors: 0 },
      scene: scene(
        {
          payments: payments({ sub: 'INSERTs running', tags: [tag('writes ok', 'green')] }),
          migrator: migrator({ sub: 'CONCURRENTLY', tags: [tag('2-pass scan', 'blue')] }),
          reporting: reporting({ sub: 'SELECTs running', tags: [tag('reads ok', 'green')] }),
          dbZone: dbZone({ sub: 'SHARE UPDATE EXCL · online' }),
          db: db({ sub: 'live writes + reads', load: 0.45 }),
          locks: locks({ sub: 'SUE · writes allowed' }),
          txTable: txTable({ cells: { '0-5': 'hot' } }),
          idxNode: box(652, 248, 'idx_tx_ref', {
            icon: 'table',
            tone: 'blue',
            sub: 'B+Tree · 2 online passes',
            tags: [tag('indisvalid = true', 'green')],
          }),
          infoPanel: infoPanel('Concurrent Index Rules', [
            '+ Lock: SHARE UPDATE EXCLUSIVE',
            '+ Allows SELECT & INSERT/UPDATE',
            '! No BEGIN..COMMIT wrapper',
            '! Fail → pg_index.indisvalid=f',
          ]),
        },
        {
          p2d: p2d({ label: 'OLTP SQL', tone: 'green' }),
          d2tx: d2tx({ label: 'RW + AS', tone: 'green' }),
          m2l: m2l({ label: 'SUE pass', tone: 'blue' }),
          r2l: r2l({ label: 'SELECT ok', tone: 'green' }),
          l2d: l2d({ label: 'AS ok', tone: 'green' }),
          l2i: l2m('idxNode', { label: 'SUE ok', tone: 'blue' }),
          i2tx: m2tx('idxNode', { label: '2 online scans', tone: 'blue' }),
        },
        [
          { path: ['p2d', 'd2tx'], kind: 'sql', keys: ['A', 'B', 'C'], bounce: true, back: 'ack', rate: 1.5 },
          { path: ['m2l', 'l2i', 'i2tx'], kind: 'meta', rate: 0.8 },
          { path: ['r2l', 'l2d', 'd2tx'], kind: 'sql', keys: ['D'], bounce: true, back: 'ack', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'Not-valid',
      chapter: 'solution',
      title: 'Validate a not-valid constraint in two steps',
      body: [
        'Adding <code>CHECK (amount_cents &gt; 0)</code> directly scans all 50M rows under <code>ACCESS EXCLUSIVE</code> (or <code>SHARE ROW EXCLUSIVE</code> for foreign keys).',
        'A <span class="term">not-valid constraint</span> (<code>NOT VALID</code>) skips scanning existing rows and enforces the rule on new writes after a brief metadata lock.',
        'Adding <code>chk_amt</code> guards new writes immediately in 4 ms (illustrative), then <code>VALIDATE CONSTRAINT</code> scans old rows under <code>SHARE UPDATE EXCLUSIVE</code>.',
      ],
      callout: {
        kind: 'tip',
        text: 'In PostgreSQL 17, a validated <code>CHECK (col IS NOT NULL)</code> constraint lets <code>SET NOT NULL</code> skip the full table scan.',
      },
      changes: [
        '− idx_tx_ref',
        '+ chk_amt (NOT VALID)',
        '~ Lock wait 0 → 4 ms',
        '~ Rollout phase Idx build → Constraint',
      ],
      metrics: { blocked: 0, lockMs: { v: 4, tone: 'good' }, phase: 'Constraint', errors: 0 },
      scene: scene(
        {
          payments: payments({ sub: 'new rows checked', tags: [tag('writes ok', 'green')] }),
          migrator: migrator({ sub: '2. VALIDATE', tags: [tag('SUE scan', 'green')] }),
          reporting: reporting({ sub: 'SELECTs running', tags: [tag('reads ok', 'green')] }),
          dbZone: dbZone({ sub: '2-phase constraint validation' }),
          db: db({ sub: 'guards new rows', load: 0.4 }),
          locks: locks({ sub: '4 ms meta → SUE ok' }),
          txTable: txTable({
            cells: { '0-5': 'hot' },
            marks: [mark(0, 'old rows checked online', 'blue', 'bottom')],
          }),
          chkGate: box(652, 248, 'chk_amt (NOT VALID)', {
            icon: 'shield',
            tone: 'amber',
            sub: 'guards new writes now',
            tags: [tag('VALIDATE: SUE', 'green')],
          }),
          infoPanel: infoPanel('Two-Step Constraint DDL', [
            '+ 1. ADD CHECK (...) NOT VALID',
            '#    Brief lock; guards new rows',
            '+ 2. VALIDATE CONSTRAINT chk_amt',
            '#    SUE lock; 0 blocked writes',
          ]),
        },
        {
          p2d: p2d({ label: 'OLTP SQL', tone: 'green' }),
          d2tx: d2tx({ label: 'new checked', tone: 'green' }),
          m2l: m2l({ label: 'VALIDATE', tone: 'blue' }),
          r2l: r2l({ label: 'SELECT ok', tone: 'green' }),
          l2d: l2d({ label: 'AS ok', tone: 'green' }),
          l2c: l2m('chkGate', { label: 'SUE scan', tone: 'blue' }),
          c2tx: m2tx('chkGate', { label: 'verify old rows', tone: 'amber' }),
        },
        [
          { path: ['p2d', 'd2tx'], kind: 'sql', keys: ['A', 'B', 'C'], bounce: true, back: 'ack', rate: 1.5 },
          { path: ['m2l', 'l2c', 'c2tx'], kind: 'meta', rate: 0.8 },
          { path: ['r2l', 'l2d', 'd2tx'], kind: 'sql', keys: ['D'], bounce: true, back: 'ack', rate: 0.5 },
        ],
      ),
    },
    {
      short: 'Batch fill',
      chapter: 'technique',
      title: 'Backfill millions of rows in bounded keyset batches',
      body: [
        'One giant <code>UPDATE</code> across 50M rows holds locks for minutes, floods WAL, and traps 50M dead tuples until commit.',
        'Instead, Backfill Worker updates bounded 2,000-row keyset chunks (<code>WHERE id IN (SELECT id ... LIMIT 2000)</code>), committing quickly with short pauses.',
        'Tiny transactions keep lock waits minimal (2 ms, illustrative) and avoid pinning the vacuum horizon across 50M dead tuples.',
      ],
      callout: {
        kind: 'tip',
        text: 'Keep batch sizes around 1,000–5,000 rows and pause briefly so replica lag and disk I/O stay flat.',
      },
      changes: [
        '− chk_amt (NOT VALID)',
        '+ Autovacuum',
        '~ Migration Job → Backfill Worker',
        '~ Lock wait 4 → 2 ms',
        '~ Rollout phase Constraint → Backfill',
      ],
      metrics: { blocked: 0, lockMs: 2, phase: 'Backfill', errors: 0 },
      scene: scene(
        {
          payments: payments({ sub: 'OLTP unblocked', tags: [tag('0 blocked', 'green')] }),
          migrator: migrator({ label: 'Backfill Worker', sub: '2k rows / batch', tags: [tag('50 ms pause', 'teal')] }),
          reporting: reporting({ sub: 'reads keep going', tags: [tag('AS ok', 'green')] }),
          dbZone: dbZone({ sub: 'bounded keyset chunks' }),
          db: db({ sub: 'small commits', load: 0.45 }),
          locks: locks({ sub: '2 ms row lock holds' }),
          txTable: txTable({
            cells: { '0-2': 'hot', '3-5': 'dim' },
            marks: [mark(3, 'cursor id', 'blue', 'bottom')],
          }),
          vacuum: box(652, 248, 'Autovacuum', {
            icon: 'gear',
            tone: 'teal',
            sub: 'horizon stays unpinned',
            tags: [tag('no bloat cliff', 'green')],
          }),
          infoPanel: infoPanel('Keyset Backfill Loop', [
            '! Avoid 1 UPDATE on 50M rows',
            '+ WHERE id IN (SELECT ... 2000)',
            '+ Commit fast; sleep 50 ms',
            '+ Vacuum horizon stays unpinned',
          ]),
        },
        {
          p2d: p2d({ label: 'live SQL', tone: 'green' }),
          d2tx: d2tx({ label: 'OLTP + batch', tone: 'green' }),
          m2l: m2l({ label: '2k batch', tone: 'blue' }),
          r2l: r2l({ label: 'SELECT ok', tone: 'green' }),
          l2d: l2d({ label: 'tiny locks', tone: 'green' }),
          l2v: l2m('vacuum', { label: 'commit', tone: 'teal' }),
          v2tx: m2tx('vacuum', { toCell: 5, label: 'reclaim dead', tone: 'teal' }),
        },
        [
          { path: ['p2d', 'd2tx'], kind: 'sql', keys: ['A', 'B'], bounce: true, back: 'ack', rate: 1.4 },
          { path: ['m2l', 'l2d', 'd2tx'], kind: 'batch', keys: ['E', 'F'], rate: 0.9 },
          { path: ['l2v', 'v2tx'], kind: 'meta', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'Expand',
      chapter: 'solution',
      title: 'Expand and dual-write safely before switching reads',
      body: [
        'Renaming <code>code</code> to <code>merchant_ref</code> directly breaks lingering <code>App v1</code> containers during a rolling deploy with missing-column SQL errors.',
        'The <span class="term">expand and contract</span> pattern splits a breaking schema change into additive expansion, dual-writing across deploys, and final cleanup once old callers drain.',
        'Add nullable <code>merchant_ref</code> alongside <code>code</code> (2 ms lock, illustrative), then deploy <code>App v2</code> to dual-write both and read <code>COALESCE(merchant_ref, code)</code>.',
      ],
      callout: {
        kind: 'insight',
        text: 'Keeping both columns alive simultaneously removes deploy-ordering races between schema changes and app containers.',
      },
      changes: [
        '− Autovacuum',
        '− Reporting BI',
        '+ App v2 (dual-write)',
        '+ Phase 1 · Expand Schema',
        '~ Payment API → App v1',
        '~ Backfill Worker → Migration Job',
        '~ Rollout phase Backfill → Expand',
      ],
      metrics: { blocked: 0, lockMs: 2, phase: 'Expand', errors: 0 },
      scene: scene(
        {
          payments: payments({ label: 'App v1', sub: 'writes code only', tags: [tag('still valid', 'green')] }),
          appV2: appV2({ sub: 'dual-writes both', tags: [tag('COALESCE read', 'green')] }),
          migrator: migrator({ y: 390, sub: 'ADD merchant_ref', tags: [tag('lock_timeout = 2s', 'green')] }),
          dbZone: dbZone({ sub: 'Phase 1 · Expand (0 errors)' }),
          db: db({ sub: 'both columns live', load: 0.45 }),
          locks: locks({ sub: 'instant · no rewrite' }),
          txTable: txTable({ sub: 'code + merchant_ref', cells: { '0-5': 'hot' } }),
          phasePanel: stagePanel('Phase 1 · Expand Schema', [
            '! Naive RENAME → App v1 errors',
            '+ ADD merchant_ref VARCHAR',
            '+ App v2 writes both columns',
            '+ Reads COALESCE(ref, code)',
          ]),
          infoPanel: infoPanel('Rolling Deploy Safety', [
            '+ App v1 & App v2 coexist',
            '+ Zero column-missing errors',
            '# Next: backfill old NULL rows',
          ]),
        },
        {
          p2d: p2d({ label: 'writes code', tone: 'green' }),
          v2d: v2d({ toShift: 14, label: 'dual-write', tone: 'orange' }),
          m2l: link('migrator', 'locks', { fromSide: 'r', toSide: 'b', label: 'ADD COL', tone: 'blue', labelAt: 0.35 }),
          d2tx: d2tx({ label: 'both cols ok', tone: 'green' }),
          l2p: l2m('phasePanel', { label: 'metadata', tone: 'blue' }),
          p2tx: m2tx('phasePanel', { label: 'nullable ref', tone: 'teal' }),
        },
        [
          { path: ['p2d', 'd2tx'], kind: 'sql', keys: ['A', 'C'], bounce: true, back: 'ack', rate: 1.0 },
          { path: ['v2d', 'd2tx'], kind: 'sql', keys: ['B', 'D'], bounce: true, back: 'ack', rate: 1.2 },
          { path: ['m2l', 'l2p', 'p2tx'], kind: 'meta', rate: 0.5 },
        ],
      ),
    },
    {
      short: 'Switch',
      chapter: 'technique',
      title: 'Backfill history, validate NOT NULL, and switch reads',
      body: [
        'Once <code>App v1</code> containers are drained, backfill remaining <code>NULL</code> values in <code>merchant_ref</code> using bounded keyset batches.',
        'Add <code>CHECK (merchant_ref IS NOT NULL) NOT VALID</code>, validate it online, and apply <code>SET NOT NULL</code> without a full scan (2 ms, illustrative).',
        'Deploy <code>App v3</code> to read and write strictly <code>merchant_ref</code> while keeping <code>code</code> ready for a safe rollback window.',
      ],
      callout: {
        kind: 'tip',
        text: 'Hold off dropping the old column until <code>App v3</code> proves stable in production so a rollback stays zero-error.',
      },
      changes: [
        '− App v1',
        '~ App v2 → App v3',
        '~ Phase 1 · Expand Schema → Phase 2–3 · Backfill & Switch',
        '~ Rollout phase Expand → Switch',
      ],
      metrics: { blocked: 0, lockMs: 2, phase: 'Switch', errors: 0 },
      scene: scene(
        {
          appV2: appV2({ label: 'App v3', sub: 'merchant_ref only', tags: [tag('0 errors', 'green')] }),
          migrator: migrator({ y: 390, sub: 'backfill + VALID', tags: [tag('NOT NULL safe', 'green')] }),
          dbZone: dbZone({ sub: 'Phase 2–3 · Backfill & Switch' }),
          db: db({ sub: 'App v3 uses ref', load: 0.4 }),
          locks: locks({ sub: 'SUE · scan skipped' }),
          txTable: txTable({ sub: '100% merchant_ref filled', cells: { '0-5': 'hot' } }),
          phasePanel: stagePanel('Phase 2–3 · Backfill & Switch', [
            '+ 1. Batch backfill old NULLs',
            '+ 2. CHECK NOT NULL (NOT VALID)',
            '+ 3. VALIDATE + SET NOT NULL',
            '+ 4. App v3 uses merchant_ref',
          ]),
          infoPanel: infoPanel('Rollback Safety Window', [
            '+ code still present on table',
            '+ Rollback to App v2 stays safe',
            '# Wait until old pods drain',
          ]),
        },
        {
          v2d: v2d({ label: 'merchant_ref', tone: 'green' }),
          m2l: link('migrator', 'locks', { fromSide: 'r', toSide: 'b', label: 'backfill/SUE', tone: 'blue', labelAt: 0.35 }),
          d2tx: d2tx({ label: 'OLTP SQL', tone: 'green' }),
          l2p: l2m('phasePanel', { label: 'validate', tone: 'blue' }),
          p2tx: m2tx('phasePanel', { label: '100% filled', tone: 'green' }),
        },
        [
          { path: ['v2d', 'd2tx'], kind: 'sql', keys: ['A', 'B', 'C'], bounce: true, back: 'ack', rate: 1.5 },
          { path: ['m2l', 'l2p', 'p2tx'], kind: 'batch', keys: ['E', 'F'], rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Contract',
      chapter: 'tradeoff',
      title: 'Verify zero usage before dropping the old column',
      body: [
        'Before contracting, inspect <code>pg_stat_statements</code> to verify zero live queries or background jobs still read or write <code>code</code>.',
        'Then run <code>SET lock_timeout = \'2s\'</code> and <code>DROP COLUMN code</code>, marking it dropped in catalog metadata (2 ms, illustrative) without rewriting the table.',
        'The tradeoff is extra deploy hops and temporary duplicate columns for zero downtime and safe rollbacks. Across shards, Vitess (<code>VReplication</code>) and Neki (<code>Replicator</code>) automate shadow-table copies via binlog or logical replication before swapping atomically.',
      ],
      callout: {
        kind: 'insight',
        text: '<code>DROP COLUMN</code> still takes a brief <code>ACCESS EXCLUSIVE</code> lock, so keep it guarded by <code>lock_timeout</code>.',
      },
      changes: [
        '+ pg_stat_statements',
        '~ Phase 2–3 · Backfill & Switch → Phase 4 · Contract Schema',
        '~ Rollout phase Switch → Contracted',
      ],
      metrics: { blocked: 0, lockMs: 2, phase: 'Contracted', errors: 0 },
      scene: finalScene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap',
      body: [
        `<ul class="takeaways">
          <li>Waiting DDL blocks new traffic in a lock queue; set <code>lock_timeout</code> (default <code>0 ms</code>) and inspect <code>pg_locks</code> and <code>pg_blocking_pids()</code>.</li>
          <li>Non-volatile <code>ADD COLUMN ... DEFAULT</code> is metadata-only in PostgreSQL 11+, while widening <code>INT</code> to <code>BIGINT</code> or volatile defaults force a full <b>table rewrite</b>.</li>
          <li>Use a <b>concurrent index build</b> (<code>CREATE INDEX CONCURRENTLY</code>) to avoid write locks, and drop/rebuild any <code>pg_index.indisvalid = false</code> leftover.</li>
          <li>Add a <b>not-valid constraint</b> (<code>NOT VALID</code>) to guard new writes immediately, then run <code>VALIDATE CONSTRAINT</code> under <code>SHARE UPDATE EXCLUSIVE</code>.</li>
          <li>Backfill in small keyset batches, use <b>expand and contract</b> before checking <code>pg_stat_statements</code> and dropping columns, or automate shadow-table cutovers across shards with Vitess or Neki.</li>
        </ul>`,
      ],
      callout: {
        kind: 'next',
        text: 'Next up: <b>Physical &amp; Logical Replication</b>. How WAL leaves a single machine to build streaming standbys and change-data-capture pipelines.',
      },
      metrics: { blocked: 0, lockMs: 2, phase: 'Contracted', errors: 0 },
      scene: finalScene,
    },
  ],
};
