import { box, log, zone, panel, link, tag, mark, scene } from '../../../engine/kit.js';

// Shared Meridian Pay cast (icons & tones fixed per notes/databases/plan.md).
const checkout = (o = {}) =>
  box(o.x ?? 92, o.y ?? 112, 'Checkout', { icon: 'card', tone: 'orange', sub: 'writes accounts', ...o });
const settlement = (o = {}) =>
  box(o.x ?? 92, o.y ?? 250, 'Settlement', { icon: 'bank', tone: 'green', sub: 'batch payouts', ...o });
const reporting = (o = {}) =>
  box(o.x ?? 92, o.y ?? 388, 'Reporting', { icon: 'chart', tone: 'violet', sub: 'long BI query', ...o });

const db = (o = {}) =>
  box(o.x ?? 304, o.y ?? 250, 'DB Engine', { icon: 'db', tone: 'violet', sub: 'PostgreSQL 17.12', ...o });
const xact = (o = {}) =>
  box(o.x ?? 304, o.y ?? 84, 'pg_xact', { icon: 'file', tone: 'orange', sub: 'commit bitmap', ...o });
const btree = (o = {}) =>
  box(o.x ?? 304, o.y ?? 84, 'B+Tree Index', { icon: 'search', tone: 'blue', sub: 'account_id → A2', ...o });
const locks = (o = {}) =>
  box(o.x ?? 610, o.y ?? 102, 'Lock Gate', { icon: 'lock', tone: 'amber', ...o });

const heapZone = (o = {}) =>
  zone(610, 250, 340, 420, 'Heap Page 0 · 8 KiB', { tone: 'slate', sub: 'shared_buffers', ...o });

const heapLog = (keys, o = {}) =>
  log(o.x ?? 630, o.y ?? 176, 'slots', {
    slots: 6,
    to: keys.length,
    keys,
    offsets: false,
    tone: 'orange',
    ...o,
  });

const pagePanel = (title, lines, o = {}) =>
  panel(o.x ?? 610, o.y ?? 362, title, lines, { w: 300, ...o });

const snapPanel = (title, lines, o = {}) =>
  panel(o.x ?? 304, o.y ?? 402, title, lines, { w: 188, ...o });

// Common client-to-engine links.
const c2db = (o = {}) => link('checkout', 'db', { label: 'UPDATE A', fromSide: 'r', toSide: 'l', toShift: -14, ...o });
const s2db = (o = {}) => link('settlement', 'db', { label: 'UPDATE B', fromSide: 'r', toSide: 'l', ...o });
const r2db = (o = {}) => link('reporting', 'db', { label: 'SELECT SUM', fromSide: 'r', toSide: 'l', toShift: 14, ...o });

// Recap scene highlights MVCC concurrent reads + appends + HOT update.
const recapScene = scene(
  {
    checkout: checkout({ sub: 'XID 109 · HOT' }),
    reporting: reporting({ sub: 'snapshot 109', tags: [tag('0 waits', 'green')] }),
    db: db({ sub: 'MVCC + HOT active', load: 0.25 }),
    btree: btree({ sub: 'stays on A2', tags: [tag('0 index writes', 'green')] }),
    xact: xact({ y: 402, sub: '105,109 ok · 106 no' }),
    heapZone: heapZone({ sub: 'HOT chain + dead tuples' }),
    heapLog: heapLog(['A0', 'B1', 'A1', 'A2', 'B2', 'A3'], {
      cells: { 0: 'gone', 2: 'gone', 4: 'abort', 5: 'hot' },
      marks: [mark(3, 'A2', 'blue', 'bottom'), mark(5, 'A3 HOT', 'teal', 'top')],
    }),
    info: pagePanel('MVCC summary', [
      '+ Readers: snapshot (no locks)',
      '+ Writers: append new tuple',
      '+ Aborts: 2-bit pg_xact mark',
      '+ HOT: skip index on same page',
    ]),
  },
  {
    c2db: c2db({ label: 'XID 109', tone: 'orange' }),
    r2db: r2db({ label: 'snap 109', tone: 'violet' }),
    db2h: link('db', 'heapLog', { label: 'HOT A3', fromSide: 'r', toSide: 'l', tone: 'teal' }),
    db2x: link('db', 'xact', { label: 'status', fromSide: 'b', toSide: 't', tone: 'orange' }),
    idx2h: link('btree', 'heapLog', { label: 'A2 unchanged', fromSide: 'r', toSide: 't', toCell: 3, tone: 'blue', labelAt: 0.48 }),
  },
  [
    { path: ['c2db', 'db2h'], kind: 'record', keys: ['A'], bounce: true, back: 'ack', rate: 1.4 },
    { path: ['r2db', 'db2h'], kind: 'query', bounce: true, back: 'ack', rate: 1.1 },
  ],
);

export default {
  id: 'mvcc-snapshots',
  title: 'MVCC: Readers Never Block Writers',
  summary: 'How tuple headers, snapshots, and heap versions let readers and writers run together without blocking.',
  minutes: 11,
  level: 'intermediate',
  metrics: [
    { key: 'versions', label: 'Tuple versions' },
    { key: 'waits', label: 'Reader waits', better: 'lower' },
    { key: 'tps', label: 'Write speed', unit: 'tps', better: 'higher' },
    { key: 'xid', label: 'Snapshot XID' },
  ],
  legend: [
    ['query', 'read / snapshot'],
    ['record', 'tuple write'],
    ['lock', 'lock wait'],
    ['ack', 'result rows'],
    ['abort', 'rollback'],
  ],
  goals: [
    { text: 'Why shared read locks and in-place writes stall each other', step: 2 },
    { text: 'How MVCC stores row versions with xmin and xmax headers', step: 4 },
    { text: 'How transaction snapshots and pg_xact decide row visibility', step: 5 },
    { text: 'Why updates append new tuples and aborts leave dead tuples', step: 8 },
    { text: 'When PostgreSQL HOT updates avoid modifying B+Tree indexes', step: 9 },
    { text: 'How PostgreSQL heap MVCC differs from InnoDB undo logs', step: 10 },
  ],
  quiz: [
    {
      q: 'Reporting runs a 20-second balance scan while Checkout updates Account <code>A</code> from <code>$500</code> to <code>$400</code> under PostgreSQL MVCC. Why does neither session wait on the other?',
      options: [
        'PostgreSQL pauses Checkout writes in memory until Reporting finishes and releases shared locks',
        'Reporting reads uncommitted bytes directly from Checkout’s buffer frame without taking a snapshot',
        'Checkout appends a new tuple version while Reporting reads the prior version matching its snapshot',
        'PostgreSQL automatically routes Reporting queries to an undo segment outside the heap table',
      ],
      answer: 2,
      why: 'MVCC separates concurrent readers and writers onto different physical row versions. Checkout appends a new tuple with <code>xmin = 105</code> while Reporting’s older snapshot keeps reading the committed <code>$500</code> tuple without lock waits.',
    },
    {
      q: 'Reporting takes a snapshot with <code>xmin = 105</code>, <code>xmax = 105</code>, and no active in-flight XIDs. On <code>Heap Page 0</code>, tuple <code>A1</code> has <code>xmin = 101, xmax = 105</code> and tuple <code>A2</code> has <code>xmin = 105, xmax = 0</code> (with XID 105 committed in <code>pg_xact</code>). What does Reporting see?',
      options: [
        'Tuple A1 ($500), because 101 committed before snapshot 105 while XID 105 is >= xmax (105)',
        'Tuple A2 ($400), because pg_xact shows XID 105 already committed before Reporting finished',
        'Neither tuple, because A1 has a non-zero xmax and A2 started after Reporting’s snapshot',
        'Both A1 and A2, summing $900 because PostgreSQL scans every tuple currently on the page',
      ],
      answer: 0,
      why: 'Snapshot visibility freezes at query start. Since <code>101 &lt; xmin (105)</code> committed earlier and <code>105 &gt;= xmax (105)</code> happened at or after the snapshot boundary, Reporting ignores both the deletion (<code>A1.xmax = 105</code>) and the new tuple <code>A2</code>.',
    },
    {
      q: 'Settlement updates Account <code>B</code> (<code>XID 106</code>) and rolls back, and all queries older than Checkout’s committed update (<code>XID 105</code>) have now finished. Why do dead tuples stay on <code>Heap Page 0</code>?',
      options: [
        'PostgreSQL moves all historical tuples into pg_xact automatically when transactions commit',
        'Shared read locks prevent PostgreSQL from reclaiming pages until the server restarts cleanly',
        'Aborted writes wipe their old page slots immediately, leaving only committed rows behind',
        'Commits mark old versions invisible and aborts flip pg_xact bits without rewriting heap bytes',
      ],
      answer: 3,
      why: 'PostgreSQL neither overwrites old versions on commit nor erases aborted writes on rollback. Once no active snapshot can see old <code>A1</code> or aborted <code>B2</code>, both remain as dead tuples until vacuum reclaims them.',
    },
    {
      q: 'Meridian Pay’s <code>accounts</code> table has a B+Tree index on <code>account_id</code>, and Checkout runs <code>UPDATE accounts SET balance = 350 WHERE account_id = \'A\'</code>. When can PostgreSQL perform a HOT update?',
      options: [
        'Whenever the table uses InnoDB’s clustered B+Tree layout instead of a PostgreSQL heap table',
        'When no indexed column changes and the new tuple fits inside the same 8 KiB heap page',
        'Only when autovacuum is disabled so B+Tree leaf pointers can stay frozen indefinitely',
        'Whenever balance is covered by an INCLUDE column inside the primary key B+Tree leaf page',
      ],
      answer: 1,
      why: 'A HOT (Heap-Only Tuple) update avoids adding a new B+Tree entry by chaining the old slot on the same 8 KiB page to the new tuple. Both conditions must hold: no indexed column changed, and free space remains on that same page.',
    },
    {
      q: 'A large payment batch inserts and updates 100,000 rows, then rolls back due to an application error. Why is rolling back far faster in PostgreSQL 17.12 than in MySQL / InnoDB 8.4?',
      options: [
        'PostgreSQL buffers all row edits outside heap pages until commit, so nothing touches disk',
        'InnoDB blocks rollbacks until every active reporting query closes its undo log snapshot',
        'PostgreSQL flips the XID’s status bits in pg_xact, whereas InnoDB replays undo records',
        'PostgreSQL deletes aborted rows with an instant page split before returning to the client',
      ],
      answer: 2,
      why: 'PostgreSQL wrote the aborted tuples onto heap pages already, so rollback just marks the XID aborted in <code>pg_xact</code>. InnoDB updated its clustered B+Tree leaves in place, so rollback must actively walk and apply the undo log to restore prior values.',
    },
  ],
  steps: [
    {
      short: 'Shared locks',
      chapter: 'setup',
      title: 'Before MVCC, readers take shared locks',
      body: [
        'Meridian Pay’s Reporting service runs an analytical query across account balances on <code>Heap Page 0</code>. In this illustrative locking model without multi-versioning, Reporting holds shared read locks on the rows it inspects.',
        'While Reporting reads, Checkout tries to update Account <code>A</code>. Because a shared lock blocks exclusive write locks, Checkout pauses behind Reporting in the lock queue.',
        'Reader waits rise to 1 and write throughput drops to an illustrative 120 transactions per second.',
      ],
      callout: {
        kind: 'tip',
        text: 'Shared locks let multiple readers run together, yet even one slow reader forces live writers to wait.',
      },
      metrics: { versions: 2, waits: 1, tps: 120, xid: null },
      scene: scene(
        {
          checkout: checkout({ sub: 'wants X-lock', tags: [tag('blocked', 'amber')] }),
          reporting: reporting({ sub: 'holds S-lock' }),
          db: db({ sub: 'in-place locking', load: 0.45 }),
          heapZone: heapZone({ sub: 'single version per row' }),
          locks: locks({ sub: 'S-lock blocks X-lock' }),
          heapLog: heapLog(['A0', 'B1'], {
            y: 230,
            slots: 4,
            cells: { 0: 'hot' },
            marks: [mark(0, 'S-lock held', 'violet', 'bottom')],
          }),
          info: pagePanel('In-place page state', [
            '> A0: $600   [S-lock held]',
            '  B1: $200   [idle]',
            '! Checkout waiting on X-lock',
          ]),
        },
        {
          c2db: c2db({ label: 'waits', style: 'dashed', tone: 'amber' }),
          r2db: r2db({ label: 'S-lock', tone: 'violet' }),
          db2l: link('db', 'locks', { label: 'check lock', fromSide: 'r', toSide: 'l' }),
          l2h: link('locks', 'heapLog', { label: 'read A0', fromSide: 'b', toSide: 't', toCell: 0, heads: 'both' }),
        },
        [
          { path: ['r2db', 'db2l', 'l2h'], kind: 'query', bounce: true, back: 'ack', rate: 0.9 },
          { path: ['c2db', 'db2l'], kind: 'lock', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Blocked both',
      chapter: 'problem',
      title: 'Writers also block readers on in-place rows',
      body: [
        'Now Settlement starts a batch payout and updates Account <code>A</code> in place while holding an exclusive write lock until commit.',
        'Because only one physical copy of <code>A</code> exists on the page, Reporting cannot read the uncommitted balance. Both Reporting and Checkout stall behind Settlement’s lock.',
        'Reader waits climb to 2 and write speed stalls to 0 tps. Readers and writers block each other.',
      ],
      callout: {
        kind: 'warn',
        text: 'In-place locking forces a bad trade: either readers see half-written uncommitted edits or queries stall whenever a write is open.',
      },
      changes: [
        '+ Settlement holds exclusive lock on uncommitted A0',
        '~ Reporting and Checkout blocked at Lock Gate',
        '~ Reader waits 1 → 2',
        '~ Write speed 120 → 0 tps',
      ],
      metrics: { versions: 2, waits: { v: 2, tone: 'bad' }, tps: { v: 0, tone: 'bad' }, xid: null },
      scene: scene(
        {
          checkout: checkout({ sub: 'queued on X-lock', tags: [tag('stalled', 'red')] }),
          settlement: settlement({ sub: 'uncommitted txn', tags: [tag('holds X-lock', 'amber')] }),
          reporting: reporting({ sub: 'wants S-lock', tags: [tag('waiting', 'red')] }),
          db: db({ sub: 'two-phase lock stall', state: 'hot', load: 0.92 }),
          heapZone: heapZone({ sub: 'in-place overwrite' }),
          locks: locks({ sub: 'X-lock blocks all', state: 'hot' }),
          heapLog: heapLog(['A0', 'B1'], {
            y: 230,
            slots: 4,
            cells: { 0: 'open' },
            marks: [mark(0, 'uncommitted', 'amber', 'bottom')],
          }),
          info: pagePanel('In-place conflict', [
            '! A0: $600 -> ?  [X-lock]',
            '! Reporting blocked (S-lock)',
            '! Checkout blocked (X-lock)',
          ]),
        },
        {
          c2db: c2db({ label: 'blocked', style: 'fail' }),
          s2db: s2db({ label: 'X-lock', tone: 'green' }),
          r2db: r2db({ label: 'blocked', style: 'fail' }),
          db2l: link('db', 'locks', { label: 'X-lock stall', fromSide: 'r', toSide: 'l', tone: 'red' }),
          l2h: link('locks', 'heapLog', { label: 'in-place', fromSide: 'b', toSide: 't', toCell: 0, tone: 'amber' }),
        },
        [
          { path: ['s2db', 'db2l', 'l2h'], kind: 'record', keys: ['A'], rate: 0.6 },
          { path: ['r2db'], kind: 'lock', rate: 0.9 },
          { path: ['c2db'], kind: 'lock', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'MVCC idea',
      chapter: 'solution',
      title: 'MVCC keeps multiple versions so nobody waits',
      body: [
        '<span class="term">MVCC</span> (Multi-Version Concurrency Control) stores multiple physical versions of a changed row so readers never block writers and writers never block readers.',
        'Instead of overwriting Account <code>A</code> in place under a shared lock, PostgreSQL keeps the older version <code>A0</code> while Checkout writes a newer version <code>A1</code>.',
        'Reporting reads the older committed version with 0 lock waits while Checkout writes at 2,400 tps (illustrative).',
      ],
      callout: {
        kind: 'insight',
        text: 'Storage trades extra row versions for zero read-write lock contention: readers and writers work against different versions of the same logical row.',
      },
      changes: [
        '− Lock Gate and Settlement wait removed',
        '+ Account A keeps both A0 ($600) and A1 ($500)',
        '~ Tuple versions 2 → 3',
        '~ Reader waits 2 → 0',
        '~ Write speed 0 → 2,400 tps',
      ],
      metrics: { versions: 3, waits: 0, tps: 2400, xid: null },
      scene: scene(
        {
          checkout: checkout({ sub: 'writes A1 ($500)', tags: [tag('no read blocks', 'green')] }),
          reporting: reporting({ sub: 'reads A0 ($600)', tags: [tag('0 waits', 'green')] }),
          db: db({ sub: 'MVCC enabled', load: 0.35 }),
          heapZone: heapZone({ sub: 'multiple versions coexist' }),
          heapLog: heapLog(['A0', 'B1', 'A1'], {
            cells: { 0: 'dim', 2: 'hot' },
            marks: [mark(0, 'A0 ($600)', 'violet', 'top'), mark(2, 'A1 ($500)', 'orange', 'bottom')],
          }),
          info: pagePanel('Multi-version Heap Page 0', [
            '+ A0: $600  (Reporting reads)',
            '+ A1: $500  (Checkout writes)',
            '  B1: $200  (live tuple)',
            '# readers & writers run free',
          ]),
        },
        {
          c2db: c2db({ label: 'write A1', tone: 'orange' }),
          r2db: r2db({ label: 'read A0', tone: 'violet' }),
          db2new: link('db', 'heapLog', { label: 'append A1', fromSide: 'r', fromShift: -10, toSide: 'l', tone: 'orange', mid: 0.38 }),
          db2old: link('db', 'heapLog', { label: 'read A0', fromSide: 'r', fromShift: 10, toSide: 'b', toCell: 0, tone: 'violet', mid: 0.25, labelAt: 0.7, heads: 'both' }),
        },
        [
          { path: ['c2db', 'db2new'], kind: 'record', keys: ['A'], bounce: true, back: 'ack', rate: 1.4 },
          { path: ['r2db', 'db2old'], kind: 'query', bounce: true, back: 'ack', rate: 1.1 },
        ],
      ),
    },
    {
      short: 'Tuple headers',
      chapter: 'technique',
      title: 'PostgreSQL stamps every tuple with xmin and xmax',
      body: [
        'In PostgreSQL, each stored row version inside an 8 KiB heap page is a physical <span class="term">tuple</span> carrying hidden header columns.',
        'Every writing transaction receives a unique <span class="term">transaction ID</span> (<code>XID</code>) used to stamp tuple headers. Each tuple stores its creating XID in <code>xmin</code> and any deleting or updating XID in <code>xmax</code> (<code>0</code> while live).',
        'PostgreSQL’s <code>block_size</code> defaults to 8192 bytes (8 KiB), and <code>shared_buffers</code> (128 MiB default) caches pages holding these tuples.',
      ],
      callout: {
        kind: 'tip',
        text: 'An <code>UPDATE</code> in PostgreSQL acts like marking the old tuple expired with <code>xmax</code> and inserting a fresh tuple with a new <code>xmin</code>.',
      },
      changes: [
        '+ Tuple header table on Heap Page 0',
        '~ A0 marked xmax=101; A1 and B1 live (xmax=0)',
      ],
      metrics: { versions: 3, waits: 0, tps: 2400, xid: null },
      scene: scene(
        {
          checkout: checkout({ sub: 'last: XID 101' }),
          reporting: reporting({ sub: 'scans A, B' }),
          db: db({ sub: '8 KiB block_size', load: 0.28 }),
          heapZone: heapZone({ sub: 'header fields: xmin · xmax' }),
          heapLog: heapLog(['A0', 'B1', 'A1'], {
            cells: { 0: 'dim', 1: 'hot', 2: 'hot' },
            marks: [mark(0, 'xmax=101', 'slate', 'top'), mark(2, 'xmin=101', 'green', 'bottom')],
          }),
          info: pagePanel('Tuple headers on Page 0', [
            '  slot  xmin  xmax  bal',
            '  A0    100   101   $600',
            '+ B1    102   0     $200',
            '+ A1    101   0     $500',
            '# xmax = 0 means still live',
          ]),
        },
        {
          c2db: c2db({ label: 'XID 101', tone: 'orange' }),
          r2db: r2db({ label: 'scan page', tone: 'violet' }),
          db2h: link('db', 'heapLog', { label: 'inspect hdrs', fromSide: 'r', toSide: 'l' }),
        },
        [
          { path: ['c2db', 'db2h'], kind: 'record', keys: ['A'], rate: 0.8 },
          { path: ['r2db', 'db2h'], kind: 'query', bounce: true, back: 'ack', rate: 1.0 },
        ],
      ),
    },
    {
      short: 'Snapshots',
      chapter: 'technique',
      title: 'Each query takes a snapshot at its start',
      body: [
        'When a query starts, PostgreSQL takes a <span class="term">snapshot</span> recording <code>xmin</code> (oldest active XID), <code>xmax</code> (first unassigned XID), and active in-flight XIDs.',
        'To test visibility, PostgreSQL compares tuple headers against the snapshot and checks <code>pg_xact</code>, the commit status bitmap tracking committed versus aborted XIDs.',
        'Reporting’s snapshot (<code>105:105:</code>, no active writes) sees committed <code>A1</code> (<code>xmin = 101</code>) and <code>B1</code> (<code>xmin = 102</code>) while skipping <code>A0</code> (<code>xmax = 101</code>).',
      ],
      callout: {
        kind: 'insight',
        text: 'A snapshot is just a small set of transaction numbers, not a full copy of the database.',
      },
      changes: [
        '+ pg_xact commit bitmap and Snapshot 105 bounds',
        '~ Snapshot XID null → 105',
      ],
      metrics: { versions: 3, waits: 0, tps: 2400, xid: 105 },
      scene: scene(
        {
          checkout: checkout({ sub: 'idle before 105' }),
          reporting: reporting({ sub: 'snapshot 105', tags: [tag('snap 105', 'violet')] }),
          db: db({ sub: 'checks visibility', load: 0.3 }),
          xact: xact({ sub: '100–104 = OK' }),
          snap: snapPanel('Snapshot 105', [
            '> xmin: 105  xmax: 105',
            '  active: []',
            '# sees committed < 105',
          ]),
          heapZone: heapZone({ sub: 'visibility check' }),
          heapLog: heapLog(['A0', 'B1', 'A1'], {
            cells: { 0: 'dim', 1: 'hot', 2: 'hot' },
            marks: [mark(0, 'hidden', 'slate', 'top'), mark(1, 'visible', 'green', 'bottom')],
          }),
          info: pagePanel('Snapshot 105 visibility', [
            '  slot  xmin  xmax  see?',
            '! A0    100   101   no (old)',
            '+ B1    102   0     yes ($200)',
            '+ A1    101   0     yes ($500)',
            '# verified in pg_xact',
          ]),
        },
        {
          c2db: c2db({ label: 'idle', style: 'off' }),
          r2db: r2db({ label: 'snap 105', tone: 'violet' }),
          db2x: link('db', 'xact', { label: 'pg_xact', fromSide: 't', toSide: 'b', tone: 'orange' }),
          db2s: link('db', 'snap', { label: 'bounds', fromSide: 'b', toSide: 't', tone: 'violet' }),
          db2h: link('db', 'heapLog', { label: 'read A1,B1', fromSide: 'r', toSide: 'l', tone: 'violet', heads: 'both' }),
        },
        [
          { path: ['r2db', 'db2h'], kind: 'query', bounce: true, back: 'ack', rate: 1.2 },
          { path: ['db2x'], kind: 'query', bounce: true, back: 'ack', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Append update',
      chapter: 'technique',
      title: 'Updates append a new tuple without touching readers',
      body: [
        'Checkout runs as <code>XID 105</code> and updates Account <code>A</code> from <code>$500</code> to <code>$400</code>, then commits in <code>pg_xact</code>.',
        'PostgreSQL marks <code>A1</code> with <code>xmax = 105</code> and appends a brand-new tuple <code>A2</code> (<code>xmin = 105</code>, <code>$400</code>) onto <code>Heap Page 0</code>.',
        'Reporting still holds snapshot 105 (<code>xmax = 105</code>), so it ignores XID 105 and reads <code>$500</code> with 0 waits. Newer snapshots see <code>$400</code>.',
      ],
      callout: {
        kind: 'tip',
        text: 'Because updates append instead of overwriting, old snapshots read consistent balances without locks while writes hit 2,600 tps (illustrative).',
      },
      changes: [
        '+ A2 appended (xmin=105, $400); A1.xmax set to 105',
        '~ Tuple versions 3 → 4',
        '~ Write speed 2,400 → 2,600 tps',
      ],
      metrics: { versions: 4, waits: 0, tps: 2600, xid: 105 },
      scene: scene(
        {
          checkout: checkout({ sub: 'XID 105 commit', tags: [tag('A → $400', 'orange')] }),
          reporting: reporting({ sub: 'on snap 105', tags: [tag('sees $500', 'violet')] }),
          db: db({ sub: 'append-on-update', load: 0.34 }),
          xact: xact({ sub: '105 = COMMIT' }),
          snap: snapPanel('Snapshot 105', [
            '> xmin: 105  xmax: 105',
            '  active: []',
            '# XID 105 >= xmax: skip',
          ]),
          heapZone: heapZone({ sub: 'A1 kept for snap 105' }),
          heapLog: heapLog(['A0', 'B1', 'A1', 'A2'], {
            cells: { 0: 'dim', 2: 'hot', 3: 'hot' },
            marks: [mark(2, 'xmax=105', 'violet', 'top'), mark(3, 'xmin=105', 'orange', 'bottom')],
          }),
          info: pagePanel('Two snapshots compare', [
            '  slot  xmin  xmax  105   106',
            '  A1    101   105   $500  no',
            '+ A2    105   0     no    $400',
            '  B1    102   0     $200  $200',
          ]),
        },
        {
          c2db: c2db({ label: 'XID 105', tone: 'orange' }),
          r2db: r2db({ label: 'snap 105', tone: 'violet' }),
          db2x: link('db', 'xact', { label: 'commit 105', fromSide: 't', toSide: 'b', tone: 'orange' }),
          db2s: link('db', 'snap', { label: 'bounds', fromSide: 'b', toSide: 't', tone: 'violet' }),
          db2h: link('db', 'heapLog', { label: 'append A2', fromSide: 'r', toSide: 'l', tone: 'orange' }),
        },
        [
          { path: ['c2db', 'db2h'], kind: 'record', keys: ['A'], bounce: true, back: 'ack', rate: 1.5 },
          { path: ['r2db', 'db2h'], kind: 'query', bounce: true, back: 'ack', rate: 1.1 },
        ],
      ),
    },
    {
      short: 'Abort cost',
      chapter: 'technique',
      title: 'Aborted updates are hidden via pg_xact in O(1)',
      body: [
        'Settlement starts <code>XID 106</code> to debit Account <code>B</code> from <code>$200</code> to <code>$150</code>. It marks <code>B1.xmax = 106</code> and appends <code>B2</code>, then rolls back (<code>ABORT</code>).',
        'PostgreSQL does not erase <code>B2</code> or restore <code>B1</code> on the heap page immediately. Instead, it flips two status bits for <code>106</code> in <code>pg_xact</code> to aborted.',
        'Snapshot 107 checks <code>pg_xact</code>, ignores <code>B1.xmax = 106</code>, skips <code>B2</code>, and reads <code>B1 = $200</code> while throughput sits at 2,500 tps (illustrative).',
      ],
      callout: {
        kind: 'insight',
        text: 'Rollback is nearly instantaneous in PostgreSQL: marking one XID aborted in <code>pg_xact</code> hides every tuple it wrote, without an undo scan.',
      },
      changes: [
        '+ Settlement (XID 106) writes B2 then aborts',
        '~ pg_xact records XID 106 as ABORTED',
        '~ Tuple versions 4 → 5',
        '~ Write speed 2,600 → 2,500 tps',
        '~ Snapshot XID 105 → 107',
      ],
      metrics: { versions: 5, waits: 0, tps: 2500, xid: 107 },
      scene: scene(
        {
          checkout: checkout({ sub: 'XID 105 ok' }),
          settlement: settlement({ sub: 'XID 106 ABORT', tags: [tag('rolled back', 'red')] }),
          reporting: reporting({ sub: 'snapshot 107', tags: [tag('sees B1 $200', 'green')] }),
          db: db({ sub: 'marks 106 aborted', load: 0.36 }),
          xact: xact({ sub: '106 = ABORTED', tags: [tag('O(1) rollback', 'orange')] }),
          snap: snapPanel('Snapshot 107', [
            '> xmin: 107  xmax: 107',
            '  active: []',
            '! pg_xact[106]: ABORT',
          ]),
          heapZone: heapZone({ sub: 'B2 left on page, ignored' }),
          heapLog: heapLog(['A0', 'B1', 'A1', 'A2', 'B2'], {
            cells: { 0: 'dim', 1: 'hot', 2: 'dim', 3: 'hot', 4: 'abort' },
            marks: [mark(1, 'B1 live', 'green', 'top'), mark(4, '106 abort', 'red', 'bottom')],
          }),
          info: pagePanel('Snapshot 107 reads B', [
            '  slot  xmin  xmax  107 sees',
            '+ B1    102   106!  $200',
            '! B2    106   0     ignored',
            '# pg_xact[106] = ABORTED',
          ]),
        },
        {
          c2db: c2db({ label: 'XID 105', tone: 'orange' }),
          s2db: s2db({ label: 'ABORT', style: 'fail' }),
          r2db: r2db({ label: 'snap 107', tone: 'violet' }),
          db2x: link('db', 'xact', { label: '106 ABORT', fromSide: 't', toSide: 'b', tone: 'red' }),
          db2s: link('db', 'snap', { label: 'bounds', fromSide: 'b', toSide: 't', tone: 'violet' }),
          db2h: link('db', 'heapLog', { label: 'read B1', fromSide: 'r', toSide: 'l', tone: 'green', heads: 'both' }),
        },
        [
          { path: ['s2db'], kind: 'abort', rate: 0.9 },
          { path: ['r2db', 'db2h'], kind: 'query', bounce: true, back: 'ack', rate: 1.2 },
          { path: ['c2db', 'db2h'], kind: 'record', keys: ['A'], rate: 1.0 },
        ],
      ),
    },
    {
      short: 'Dead tuples',
      chapter: 'tradeoff',
      title: 'Old and aborted versions pile up as dead tuples',
      body: [
        'Reporting closes its old query, so the oldest active snapshot moves forward to XID <code>108</code>.',
        'A <span class="term">dead tuple</span> is a superseded or aborted row version that no active snapshot can ever see again.',
        'Here <code>A0</code>, <code>A1</code>, and aborted <code>B2</code> remain on <code>Heap Page 0</code>, slowing scans to 2,200 tps (illustrative) until <code>autovacuum</code> cleans them.',
      ],
      callout: {
        kind: 'warn',
        text: 'Leaving dead tuples uncollected bloats tables and slows queries; keeping <code>autovacuum</code> healthy is the price of append-only MVCC.',
      },
      changes: [
        '− Settlement leaves diagram',
        '~ Oldest active snapshot 107 → 108',
        '~ A0, A1, and aborted B2 marked dead',
        '~ Write speed 2,500 → 2,200 tps (page scan overhead)',
      ],
      metrics: { versions: 5, waits: 0, tps: 2200, xid: 108 },
      scene: scene(
        {
          checkout: checkout({ sub: 'writes around bloat' }),
          reporting: reporting({ sub: 'snapshot 108', tags: [tag('past 105', 'slate')] }),
          db: db({ sub: 'scans skip dead slots', load: 0.48 }),
          xact: xact({ sub: '105 ok · 106 abort' }),
          snap: snapPanel('Snapshot Horizon 108', [
            '> horizon: XID 108',
            '! 3 tuples < 108 dead',
            '# waiting for cleanup',
          ]),
          heapZone: heapZone({ sub: '3 dead tuples · 2 live', tags: [tag('3 dead tuples', 'amber')] }),
          heapLog: heapLog(['A0', 'B1', 'A1', 'A2', 'B2'], {
            cells: { 0: 'gone', 1: 'hot', 2: 'gone', 3: 'hot', 4: 'abort' },
            marks: [mark(0, 'dead', 'amber', 'top'), mark(2, 'dead', 'amber', 'bottom')],
          }),
          info: pagePanel('Dead tuple buildup', [
            '! A0    xmin:100 xmax:101 dead',
            '! A1    xmin:101 xmax:105 dead',
            '! B2    xmin:106 ABORT    dead',
            '+ B1,A2 live · snap min = 108',
          ]),
        },
        {
          c2db: c2db({ label: 'writes', tone: 'orange' }),
          r2db: r2db({ label: 'snap 108', tone: 'violet' }),
          db2x: link('db', 'xact', { label: 'horizon', fromSide: 't', toSide: 'b', tone: 'orange' }),
          db2s: link('db', 'snap', { label: 'XID 108', fromSide: 'b', toSide: 't', tone: 'violet' }),
          db2h: link('db', 'heapLog', { label: 'scan 5 slots', fromSide: 'r', toSide: 'l', tone: 'amber' }),
        },
        [
          { path: ['c2db', 'db2h'], kind: 'record', keys: ['A'], rate: 1.0 },
          { path: ['r2db', 'db2h'], kind: 'query', bounce: true, back: 'ack', rate: 1.1 },
        ],
      ),
    },
    {
      short: 'HOT updates',
      chapter: 'technique',
      title: 'HOT updates skip B+Tree writes on the same page',
      body: [
        'Appending a new tuple at a new slot normally forces updating every B+Tree index entry too, multiplying write work across indexes.',
        'A <span class="term">HOT update</span> (Heap-Only Tuple) skips B+Tree updates when no indexed column changes and the new tuple fits on the same 8 KiB page.',
        'Checkout updates <code>balance</code> (unindexed) from <code>A2</code> to <code>A3</code> (<code>$350</code>), lifting writes to 3,100 tps (illustrative). The B+Tree keeps pointing to <code>A2</code>, chaining inside the page to <code>A3</code>.',
      ],
      callout: {
        kind: 'tip',
        text: 'Leaving modest <code>fillfactor</code> headroom on update-heavy tables gives HOT updates room on the same page and saves index I/O.',
      },
      changes: [
        '− pg_xact and Snapshot Horizon 108 panels removed',
        '+ B+Tree Index stays anchored on slot A2',
        '+ HOT tuple A3 ($350) chained on same 8 KiB page',
        '~ Tuple versions 5 → 6',
        '~ Write speed 2,200 → 3,100 tps',
        '~ Snapshot XID 108 → 109',
      ],
      metrics: { versions: 6, waits: 0, tps: 3100, xid: 109 },
      scene: scene(
        {
          checkout: checkout({ sub: 'SET bal = $350', tags: [tag('XID 109', 'orange')] }),
          reporting: reporting({ sub: 'via B+Tree', tags: [tag('follows HOT', 'teal')] }),
          db: db({ sub: 'HOT update path', load: 0.25 }),
          btree: btree({ sub: 'account_id → A2', tags: [tag('0 index writes', 'green')] }),
          heapZone: heapZone({ sub: 'same-page HOT chain' }),
          heapLog: heapLog(['A0', 'B1', 'A1', 'A2', 'B2', 'A3'], {
            cells: { 0: 'gone', 2: 'gone', 4: 'abort', 5: 'hot' },
            marks: [mark(3, 'A2 root', 'blue', 'bottom'), mark(5, 'A3 HOT', 'teal', 'top')],
          }),
          info: pagePanel('Heap-Only Tuple (HOT)', [
            '+ B+Tree -> A2 slot unchanged',
            '+ A2 chain -> A3 ($350)',
            '# same 8 KiB page, non-indexed',
            '# update skips B+Tree writes',
          ]),
        },
        {
          c2db: c2db({ label: 'SET bal', tone: 'orange' }),
          r2db: r2db({ label: 'find A', tone: 'violet' }),
          db2idx: link('db', 'btree', { label: 'read A2 ptr', fromSide: 't', toSide: 'b', tone: 'blue' }),
          idx2h: link('btree', 'heapLog', { label: 'stays on A2', fromSide: 'r', toSide: 't', toCell: 3, tone: 'blue', labelAt: 0.45 }),
          db2h: link('db', 'heapLog', { label: 'HOT A3', fromSide: 'r', toSide: 'l', tone: 'teal' }),
        },
        [
          { path: ['c2db', 'db2h'], kind: 'record', keys: ['A'], bounce: true, back: 'ack', rate: 1.6 },
          { path: ['r2db', 'db2idx', 'idx2h'], kind: 'query', bounce: true, back: 'ack', rate: 1.0 },
        ],
      ),
    },
    {
      short: 'InnoDB undo',
      chapter: 'technique',
      title: 'PostgreSQL appends tuples; InnoDB overwrites with undo',
      body: [
        'PostgreSQL (8 KiB <code>block_size</code>) appends every updated version onto the heap, keeping rollbacks instant while relying on cleanup for dead tuples.',
        'MySQL / InnoDB 8.4 (where <code>innodb_page_size</code> defaults to 16 KiB) updates the clustered B+Tree leaf in place. It copies old values into a separate undo log.',
        'InnoDB keeps 2 live rows in its clustered leaf at 2,800 tps (illustrative), avoiding heap dead tuples. However, long snapshots walk undo chains and rollbacks must replay undo records.',
      ],
      callout: {
        kind: 'insight',
        text: 'PostgreSQL pays cleanup cost after commits via vacuum; InnoDB pays rollback cost on aborts and undo traversal cost for long readers.',
      },
      changes: [
        '− B+Tree Index and Heap-Only Tuple summary panel',
        '+ InnoDB 8.4 Clustered Leaf + Undo Log comparison zone',
        '~ Heap Page 0 shrinks to top Postgres append view',
        '~ Tuple versions 6 → 2 (clustered leaf; old values in undo)',
        '~ Write speed 3,100 → 2,800 tps',
      ],
      metrics: { versions: 2, waits: 0, tps: 2800, xid: 109 },
      scene: scene(
        {
          checkout: checkout({ sub: 'UPDATE $400→$350' }),
          reporting: reporting({ sub: 'snap reads old' }),
          db: db({ sub: 'two MVCC designs', load: 0.32 }),
          heapZone: zone(610, 122, 340, 164, 'PostgreSQL 17.12 · Append Heap', {
            tone: 'violet',
            sub: '8 KiB page',
          }),
          heapLog: heapLog(['A0', 'B1', 'A1', 'A2', 'B2', 'A3'], {
            y: 130,
            cells: { 0: 'gone', 2: 'gone', 3: 'dim', 4: 'abort', 5: 'hot' },
            marks: [mark(3, 'old $400', 'slate', 'top'), mark(5, 'new $350', 'orange', 'bottom')],
          }),
          innoZone: zone(610, 358, 340, 216, 'InnoDB 8.4 · In-Place + Undo', {
            tone: 'blue',
            sub: '16 KiB page',
          }),
          innoTree: log(638, 315, 'PK leaf', {
            slots: 3,
            to: 2,
            keys: ['A3', 'B1'],
            offsets: false,
            tone: 'blue',
            cells: { 0: 'hot' },
            marks: [mark(0, 'in-place $350', 'blue', 'top')],
          }),
          innoUndo: log(638, 412, 'Undo log', {
            slots: 3,
            to: 2,
            keys: ['A2', 'A1'],
            offsets: false,
            tone: 'orange',
            cells: { '0-1': 'dim' },
            marks: [mark(0, 'undo $400', 'amber', 'bottom')],
          }),
        },
        {
          c2db: c2db({ label: 'write $350', tone: 'orange' }),
          r2db: r2db({ label: 'read old', tone: 'violet' }),
          db2pg: link('db', 'heapLog', { label: 'append A3', fromSide: 'r', fromShift: -10, toSide: 'l', tone: 'orange', mid: 0.3 }),
          db2inno: link('db', 'innoTree', { label: 'in-place', fromSide: 'r', fromShift: 10, toSide: 'l', tone: 'blue', mid: 0.3 }),
          undoPtr: link('innoTree', 'innoUndo', { label: 'roll ptr', fromSide: 'b', fromCell: 0, toSide: 't', toCell: 0, tone: 'amber' }),
        },
        [
          { path: ['c2db', 'db2pg'], kind: 'record', keys: ['A'], rate: 1.1 },
          { path: ['c2db', 'db2inno', 'undoPtr'], kind: 'record', keys: ['A'], rate: 1.1 },
          { path: ['r2db', 'db2pg'], kind: 'query', bounce: true, back: 'ack', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'MVCC snapshots and tuple versions, summed up',
      body: [
        `<ul class="takeaways">
          <li><b>MVCC</b> keeps multiple physical row versions so readers never block writers and writers never block readers.</li>
          <li>PostgreSQL stamps every <b>tuple</b> with <code>xmin</code> and <code>xmax</code> transaction IDs, verified against each query’s <b>snapshot</b> and <code>pg_xact</code>.</li>
          <li>Updates append new tuples and aborts flip two status bits in <code>pg_xact</code>, leaving <b>dead tuples</b> on heap pages for cleanup.</li>
          <li><b>HOT updates</b> avoid touching B+Tree indexes when no indexed column changes and the new tuple fits on the same 8 KiB page.</li>
          <li>Unlike PostgreSQL’s append-in-heap design, <b>InnoDB</b> updates clustered leaves in place and moves older versions to an undo log.</li>
        </ul>`,
      ],
      callout: {
        kind: 'next',
        text: 'Next up: <b>Isolation Levels &amp; Concurrency Anomalies</b>. Why MVCC snapshots still allow subtle bugs like lost updates and write skew unless you choose the right isolation level.',
      },
      changes: [
        '− InnoDB 8.4 PK leaf, Undo log, and comparison zone',
        '+ B+Tree Index, pg_xact, and MVCC summary panel',
        '~ Tuple versions 2 → 6 (full PostgreSQL heap view)',
        '~ Write speed 2,800 → 3,100 tps',
      ],
      metrics: { versions: 6, waits: 0, tps: 3100, xid: 109 },
      scene: recapScene,
    },
  ],
};
