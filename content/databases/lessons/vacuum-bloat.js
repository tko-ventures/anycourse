import { box, log, zone, panel, link, tag, mark, scene } from '../../../engine/kit.js';

// Shared Meridian Pay cast (icons & tones fixed per notes/databases/plan.md).
const settlement = (o = {}) =>
  box(o.x ?? 88, o.y ?? 96, 'Settlement', { icon: 'bank', tone: 'green', sub: 'updates status', ...o });
const reporting = (o = {}) =>
  box(o.x ?? 88, o.y ?? 224, 'Reporting', { icon: 'chart', tone: 'violet', sub: 'index-only scan', ...o });
const devPsql = (o = {}) =>
  box(o.x ?? 88, o.y ?? 386, 'Dev psql', { icon: 'users', tone: 'slate', sub: 'IDLE IN TXN', ...o });
const dbaJob = (o = {}) =>
  box(o.x ?? 88, o.y ?? 386, 'Admin job', { icon: 'service', tone: 'blue', sub: 'VACUUM FULL', ...o });

const db = (o = {}) =>
  box(o.x ?? 330, o.y ?? 200, 'DB Engine', { icon: 'db', tone: 'violet', sub: 'PostgreSQL 17.12', ...o });
const vacuum = (o = {}) =>
  box(o.x ?? 330, o.y ?? 352, 'Autovacuum', { icon: 'gear', tone: 'teal', sub: 'background worker', ...o });
const btree = (o = {}) =>
  box(o.x ?? 630, o.y ?? 64, 'B+Tree Index', { icon: 'search', tone: 'blue', sub: 'idx_status', ...o });

const heapZone = (o = {}) =>
  zone(636, 314, 316, 344, 'Heap Page 0', { tone: 'slate', sub: '8 KiB slotted page', ...o });

const heapLog = (keys, o = {}) =>
  log(o.x ?? 672, o.y ?? 214, 'tuples', {
    slots: 7,
    to: keys.length,
    keys,
    offsets: false,
    tone: 'orange',
    ...o,
  });

const visMap = (o = {}) =>
  log(o.x ?? 672, o.y ?? 310, 'vis_map', {
    slots: 7,
    to: 7,
    offsets: false,
    tone: 'teal',
    ...o,
  });

const infoPanel = (title, lines, o = {}) =>
  panel(o.x ?? 636, o.y ?? 422, title, lines, { w: 300, ...o });

// Common links.
const s2db = (o = {}) =>
  link('settlement', 'db', { label: 'UPDATE', fromSide: 'r', toSide: 'l', toShift: -18, mid: 0.48, labelAt: 0.5, ...o });
const r2db = (o = {}) =>
  link('reporting', 'db', { label: 'SELECT', fromSide: 'r', fromShift: -10, toSide: 'l', toShift: 14, labelAt: 0.5, ...o });
const d2b = (o = {}) =>
  link('db', 'btree', { label: 'index', fromSide: 't', toSide: 'l', tone: 'blue', ...o });
const d2h = (o = {}) =>
  link('db', 'heapLog', { label: 'heap', fromSide: 'r', fromShift: 6, toSide: 'l', toShift: -8, labelAt: 0.34, ...o });
const b2h = (o = {}) =>
  link('btree', 'heapLog', { label: 'lookup', fromSide: 'b', toSide: 't', toCell: 3, tone: 'blue', labelAt: 0.34, ...o });
const v2h = (o = {}) =>
  link('vacuum', 'heapLog', { label: 'clean', fromSide: 'r', fromShift: -12, toSide: 'l', toShift: 10, mid: 0.32, tone: 'teal', labelAt: 0.44, ...o });
const v2vm = (o = {}) =>
  link('vacuum', 'visMap', { label: 'mark VM', fromSide: 'r', fromShift: 10, toSide: 'l', mid: 0.22, tone: 'teal', labelAt: 0.5, ...o });

const recapScene = scene(
  {
    settlement: settlement({ sub: 'reuses FSM slots' }),
    reporting: reporting({ sub: 'index-only scan', tags: [tag('0 heap fetches', 'green')] }),
    db: db({ sub: 'healthy MVCC', load: 0.24 }),
    vacuum: vacuum({ sub: 'per-table tuned', tags: [tag('horizon clear', 'green')] }),
    btree: btree({ sub: 'compact · clean' }),
    heapZone: heapZone({ sub: '4% bloat · all-frozen' }),
    heapLog: heapLog(['A0', 'C0', 'D0', 'E0', 'B1'], {
      cells: { '0-3': 'hot', 4: 'gone' },
      marks: [mark(0, 'frozen', 'teal', 'top'), mark(2, 'live D0, E0', 'green', 'bottom')],
    }),
    visMap: visMap({
      to: 5,
      cells: { '0-4': 'hot' },
      marks: [mark(0, 'all-visible + all-frozen', 'teal', 'bottom')],
    }),
    info: infoPanel('Healthy vacuum summary', [
      '+ Free slots -> pg_freespacemap',
      '+ Timeout stops idle snapshots',
      '+ Freezing stops XID wraparound',
    ]),
  },
  {
    s2db: s2db({ label: 'reuse slots', tone: 'green' }),
    r2db: r2db({ label: 'idx-only', tone: 'violet' }),
    d2b: d2b({ label: '0 heap hops' }),
    d2h: d2h({ label: 'write slot', tone: 'green' }),
    v2h: v2h({ label: 'freeze', style: 'dashed' }),
    v2vm: v2vm({ label: 'VM bits', style: 'dashed' }),
  },
  [
    { path: ['s2db', 'd2h'], kind: 'record', keys: ['A', 'D'], bounce: true, back: 'ack', rate: 1.3 },
    { path: ['r2db', 'd2b'], kind: 'query', bounce: true, back: 'ack', rate: 1.2 },
    { path: ['v2h'], kind: 'meta', rate: 0.5 },
  ],
);

export default {
  id: 'vacuum-bloat',
  title: 'Vacuum, Bloat & Transaction ID Wraparound',
  summary: 'How dead tuples bloat tables, why idle snapshots block autovacuum, and how tuple freezing stops wraparound.',
  minutes: 10,
  level: 'intermediate',
  checks: { ignore: ['continuity@step 8'] },
  metrics: [
    { key: 'dead', label: 'Dead tuples', better: 'lower' },
    { key: 'bloat', label: 'Bloat', unit: '%', better: 'lower' },
    { key: 'xidAge', label: 'Oldest XID age', unit: 'M', better: 'lower' },
    { key: 'scans', label: 'Heap pages/scan', better: 'lower' },
  ],
  legend: [
    ['record', 'tuple update'],
    ['query', 'scan / read'],
    ['meta', 'vacuum / freeze'],
    ['lock', 'horizon / lock hold'],
    ['abort', 'wraparound / kill'],
    ['ack', 'result / reuse'],
  ],
  goals: [
    { text: 'Why non-HOT updates accumulate dead tuples and cause table bloat', step: 2 },
    { text: 'How vacuum and autovacuum reclaim dead slots without blocking traffic', step: 3 },
    { text: 'How an idle transaction pins the vacuum horizon and stalls cleanup', step: 4 },
    { text: 'Why 32-bit transaction ID wraparound hides old live rows', step: 6 },
    { text: 'How tuple freeze and autovacuum_freeze_max_age prevent wraparound', step: 7 },
    { text: 'Why VACUUM FULL takes an exclusive table lock while pg_repack stays online', step: 8 },
  ],
  quiz: [
    {
      q: 'Meridian Pay updates 500,000 rows per hour on <code>settlements</code>. After a surge leaves 65% bloat, a regular <code>VACUUM</code> finishes. What changes on disk?',
      options: [
        'The operating system file shrinks immediately down to the byte size of live rows',
        'Dead slots are freed in the free space map (pg_freespacemap) without compacting internal pages',
        'All live rows are rewritten into brand-new 8 KiB pages under an exclusive table lock',
        'Old dead tuples remain uncollectable until pg_repack restarts the PostgreSQL server',
      ],
      answer: 1,
      why: 'Regular <code>VACUUM</code> clears dead heap slots and records reusable space in the free space map (inspectable with <code>pg_freespacemap</code>) without compacting internal pages or holding a table lock (it can only truncate trailing all-empty pages).',
    },
    {
      q: 'Even though <code>autovacuum</code> runs continuously on <code>settlements</code>, dead tuples climb past 2 million and bloat keeps worsening. Which culprit explains why cleanup skips newer dead rows?',
      options: [
        'Setting autovacuum_vacuum_cost_delay to 2 ms permanently disables index pointer removal',
        'Running index-only scans on Reporting clears pg_freespacemap slots before vacuum reads them',
        'An open IDLE IN TRANSACTION session holds an old snapshot that pins the vacuum horizon',
        'HOT updates on unindexed columns bypass MVCC visibility rules and keep dead rows forever',
      ],
      answer: 2,
      why: 'A session sitting <code>IDLE IN TRANSACTION</code> keeps an active snapshot (<code>backend_xmin</code>) that pins the vacuum horizon, forcing cleanup to skip any tuple deleted after that snapshot started.',
    },
    {
      q: 'A quiet ledger table receives almost no updates, yet PostgreSQL forces an anti-wraparound vacuum once its oldest XID age hits <code>autovacuum_freeze_max_age</code> (<code>200000000</code>). Why is this freeze needed?',
      options: [
        'Modulo-2³² XID comparison would eventually treat old unfrozen rows as future transactions',
        'PostgreSQL stores 32-bit tuple offsets in B+Tree leaves that overflow after 200M writes',
        'Unfrozen tuples occupy double space in pg_freespacemap until an exclusive freeze lock runs',
        'Idle sessions automatically rewrite old XIDs into pg_stat_activity unless frozen at 200M',
      ],
      answer: 0,
      why: 'PostgreSQL compares 32-bit unsigned transaction IDs circularly (~2.14B past vs ~2.14B future). Without tuple freezing, crossing 2³¹ transactions makes ancient live rows appear from the future and vanish.',
    },
    {
      q: 'After killing a stuck idle session and running regular <code>VACUUM</code>, <code>settlements</code> still holds 50 GiB of empty space on disk. Why should Meridian Pay avoid <code>VACUUM FULL</code> during checkout hours?',
      options: [
        'VACUUM FULL refuses to free space unless autovacuum is disabled cluster-wide first',
        'VACUUM FULL skips B+Tree indexes, leaving stale pointers that corrupt index-only scans',
        'VACUUM FULL raises oldest XID age above 200000000 and forces a server shutdown',
        'VACUUM FULL takes an ACCESS EXCLUSIVE lock that blocks all reads and writes; use pg_repack',
      ],
      answer: 3,
      why: '<code>VACUUM FULL</code> compacts the table into a brand-new file but holds an <code>ACCESS EXCLUSIVE</code> lock until finished, halting reads and writes. Use <code>pg_repack</code> to compact bloated tables online.',
    },
    {
      q: 'Meridian Pay’s <code>settlements</code> table reaches 100,000,000 rows under default <code>autovacuum</code> settings. Why does bloat keep building before cleanup even starts?',
      options: [
        'Default autovacuum_vacuum_threshold = 50 blocks cleanup when tables exceed 50 million rows',
        'Default autovacuum_vacuum_scale_factor = 0.2 waits for ~20 million dead tuples first',
        'Default maintenance_work_mem = 64 MiB prevents autovacuum from scanning tables over 10M',
        'Default idle_in_transaction_session_timeout = 0 ms throttles autovacuum I/O by 80%',
      ],
      answer: 1,
      why: 'With default <code>autovacuum_vacuum_scale_factor</code> (<code>0.2</code>), a 100M-row table waits for 20,000,050 dead tuples before triggering. Lowering the table’s scale factor (for example to <code>0.01</code>) triggers frequent, smaller cleanups.',
    },
  ],
  steps: [
    {
      short: 'Update storm',
      chapter: 'setup',
      title: 'Every non-HOT status update leaves a dead tuple behind',
      body: [
        'Meridian Pay’s Settlement service updates 500,000 indexed <code>status</code> rows per hour on <code>settlements</code>.',
        'Because <code>status</code> is indexed in <code>idx_status</code>, each change misses a HOT update. PostgreSQL appends a new tuple, inserts a new B+Tree pointer, and marks the prior row version as a dead tuple.',
        'In this illustrative workload, <code>pg_stat_user_tables</code> reports <code>500,000</code> dead tuples after one hour, with <code>120</code> heap pages scanned per read.',
      ],
      callout: {
        kind: 'tip',
        text: 'Inspect <code>n_dead_tup</code> in <code>pg_stat_user_tables</code> to see how many dead row versions are waiting on each table.',
      },
      metrics: { dead: 500000, bloat: 18, xidAge: 12, scans: 120 },
      scene: scene(
        {
          settlement: settlement({ sub: '500k updates/hr' }),
          reporting: reporting({ sub: 'reads settlements' }),
          db: db({ sub: 'appends new tuples', load: 0.36 }),
          btree: btree({ sub: 'new ptr per update' }),
          heapZone: heapZone({ sub: 'non-HOT' }),
          heapLog: heapLog(['A0', 'A1', 'B0', 'A2'], {
            cells: { 0: 'dim', 1: 'dim', 2: 'hot', 3: 'hot' },
            marks: [mark(0, 'dead A0–A1', 'amber', 'top'), mark(2, 'live B0, A2', 'green', 'bottom')],
          }),
          info: infoPanel('pg_stat_user_tables (1h)', [
            '  n_live_tup: 1,000,000',
            '! n_dead_tup:   500,000',
            '# non-HOT adds B+Tree ptrs',
            '# old tuples stay on disk',
          ], { y: 416 }),
        },
        {
          s2db: s2db({ label: 'SET status', tone: 'green' }),
          r2db: r2db({ label: 'read', tone: 'violet' }),
          d2b: d2b({ label: 'add ptr' }),
          d2h: d2h({ label: 'append A2', tone: 'orange' }),
          b2h: b2h({ label: 'to A2' }),
        },
        [
          { path: ['s2db', 'd2h'], kind: 'record', keys: ['A'], bounce: true, back: 'ack', rate: 1.5 },
          { path: ['s2db', 'd2b', 'b2h'], kind: 'record', keys: ['A'], rate: 1.0 },
          { path: ['r2db', 'd2b', 'b2h'], kind: 'query', bounce: true, back: 'ack', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Bloat buildup',
      chapter: 'problem',
      title: 'Uncollected dead tuples cause severe table bloat',
      body: [
        'Without cleanup, dead tuples and stale pointers pile up across 8 KiB heap pages and <code>B+Tree Index</code> leaves without reuse.',
        'Accumulated dead tuples and wasted slack expand files on disk, creating <span class="term">table bloat</span> that wastes cache and slows scans.',
        'In this example, dead tuples climb to 1,800,000 and bloat reaches 65%. Reporting scans now touch 420 heap pages because cleared visibility bits force index-only scans back onto sparse heap pages.',
      ],
      callout: {
        kind: 'warn',
        text: 'Bloated tables and indexes push hot live tuples out of <code>shared_buffers</code> and ruin index-only scan speed.',
      },
      changes: [
        '+ New tuples A3 and B1; B0 and A2 turn dead',
        '~ Dead tuples 500,000 → 1,800,000',
        '~ Bloat 18% → 65%',
        '~ Oldest XID age 12 → 25 M',
        '~ Heap pages/scan 120 → 420',
      ],
      metrics: {
        dead: { v: 1800000, tone: 'bad' },
        bloat: { v: 65, tone: 'bad' },
        xidAge: 25,
        scans: { v: 420, tone: 'bad' },
      },
      scene: scene(
        {
          settlement: settlement({ sub: 'writes new pages' }),
          reporting: reporting({ sub: 'hits heap pages', tags: [tag('3.5x slower', 'red')] }),
          db: db({ sub: 'scans sparse pages', load: 0.78, state: 'hot', tags: [tag('65% bloat', 'red')] }),
          btree: btree({ sub: 'dead leaf ptrs', tags: [tag('index bloat', 'amber')] }),
          heapZone: heapZone({ sub: '65% bloat' }),
          heapLog: heapLog(['A0', 'A1', 'B0', 'A2', 'A3', 'B1'], {
            cells: { '0-3': 'dim', '4-5': 'hot' },
            marks: [mark(0, '4 dead slots', 'red', 'top'), mark(4, 'live A3, B1', 'green', 'bottom')],
          }),
          info: infoPanel('Bloat impact', [
            '! n_dead_tup: 1,800,000',
            '! Bloat: 65% wasted space',
            '! VM bits cleared -> heap I/O',
            '! B+Tree scans dead pointers',
          ], { y: 416 }),
        },
        {
          s2db: s2db({ label: 'new pages', tone: 'orange' }),
          r2db: r2db({ label: 'slow scan', tone: 'red' }),
          d2b: d2b({ label: 'dead ptrs', tone: 'amber' }),
          d2h: d2h({ label: '420 pages', tone: 'red' }),
          b2h: b2h({ label: 'heap hop', tone: 'red' }),
        },
        [
          { path: ['s2db', 'd2h'], kind: 'record', keys: ['A', 'B'], rate: 1.5 },
          { path: ['r2db', 'd2b', 'b2h'], kind: 'query', bounce: true, back: 'ack', rate: 1.4 },
        ],
      ),
    },
    {
      short: 'VACUUM',
      chapter: 'solution',
      title: 'VACUUM and autovacuum reclaim slots without blocking',
      body: [
        'PostgreSQL reclaims dead slots with <span class="term">vacuum</span>, a background cleanup pass that clears dead index pointers and marks free heap space reusable.',
        'PostgreSQL’s built-in <span class="term">autovacuum</span> daemon launches background workers automatically when dead tuples pass a table’s threshold. By default, <code>autovacuum</code> is <code>on</code> and triggers at <code>autovacuum_vacuum_threshold</code> (<code>50</code>) plus <code>autovacuum_vacuum_scale_factor</code> (<code>0.2</code>) times table rows.',
        'Cleanup records reusable slots in the free space map (inspectable via <code>pg_freespacemap</code>) and sets visibility-map bits, tracked in <code>pg_stat_progress_vacuum</code>, without blocking reads or writes.',
      ],
      callout: {
        kind: 'insight',
        text: 'Regular <code>VACUUM</code> never blocks normal <code>SELECT</code>, <code>INSERT</code>, <code>UPDATE</code>, or <code>DELETE</code> traffic.',
      },
      changes: [
        '+ Autovacuum worker and vis_map added',
        '~ Dead slots 0–3 marked free (pg_freespacemap)',
        '~ Dead tuples 1,800,000 → 0',
        '~ Bloat 65% → 55% (reused internally)',
        '~ Oldest XID age 25 → 26 M',
        '~ Heap pages/scan 420 → 145',
      ],
      metrics: { dead: 0, bloat: 55, xidAge: 26, scans: 145 },
      scene: scene(
        {
          settlement: settlement({ sub: 'reuses free slots' }),
          reporting: reporting({ sub: 'index-only ok', tags: [tag('VM skips heap', 'green')] }),
          db: db({ sub: 'reads & writes ok', load: 0.34 }),
          vacuum: vacuum({ sub: 'non-blocking pass', tags: [tag('0 locks taken', 'teal')] }),
          btree: btree({ sub: 'dead ptrs removed' }),
          heapZone: heapZone({ sub: 'FSM reuse + VM bits set' }),
          heapLog: heapLog(['A0', 'A1', 'B0', 'A2', 'A3', 'B1'], {
            cells: { '0-3': 'gone', '4-5': 'hot' },
            marks: [mark(0, 'free in FSM', 'teal', 'top'), mark(4, 'live', 'green', 'bottom')],
          }),
          visMap: visMap({
            cells: { '0-6': 'hot' },
            marks: [mark(0, 'all-visible = 1', 'teal', 'bottom')],
          }),
          info: infoPanel('pg_stat_progress_vacuum', [
            '+ phase: vacuuming heap',
            '+ pg_freespacemap: 4 slots free',
            '+ reads & writes never blocked',
          ]),
        },
        {
          s2db: s2db({ label: 'reuse FSM', tone: 'green' }),
          r2db: r2db({ label: 'idx-only', tone: 'violet' }),
          d2b: d2b({ label: '0 heap hops' }),
          d2h: d2h({ label: 'write', tone: 'green' }),
          v2h: v2h({ label: 'reclaim' }),
          v2vm: v2vm({ label: 'set VM' }),
        },
        [
          { path: ['s2db', 'd2h'], kind: 'record', keys: ['A'], bounce: true, back: 'ack', rate: 1.2 },
          { path: ['r2db', 'd2b'], kind: 'query', bounce: true, back: 'ack', rate: 1.1 },
          { path: ['v2h'], kind: 'meta', rate: 0.9 },
          { path: ['v2vm'], kind: 'meta', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Idle txn pin',
      chapter: 'problem',
      title: 'An idle transaction pins the vacuum horizon',
      body: [
        'A developer opens a <code>psql</code> session, starts a transaction with an open snapshot, and leaves it sitting <code>IDLE IN TRANSACTION</code>. An orphaned replication slot causes the same hold.',
        'PostgreSQL tracks a <span class="term">vacuum horizon</span>, the oldest active snapshot transaction ID beyond which newer dead tuples cannot yet be removed.',
        'Because that forgotten snapshot holds an old <code>backend_xmin</code>, <code>autovacuum</code> must leave newer dead tuples untouched. Dead tuples surge to 2,400,000, bloat reaches 72%, and scans climb to 510 pages.',
      ],
      callout: {
        kind: 'warn',
        text: 'Even a completely idle session with an open snapshot blocks cleanup across every table in the cluster.',
      },
      changes: [
        '− B+Tree Index focus removed for horizon view',
        '+ Dev psql session stuck IDLE IN TRANSACTION',
        '+ Live tuple C0 appended; slots 4–5 dead but pinned',
        '~ Autovacuum blocked by pinned vacuum horizon',
        '~ Dead tuples 0 → 2,400,000',
        '~ Bloat 55% → 72%',
        '~ Oldest XID age 26 → 140 M',
        '~ Heap pages/scan 145 → 510',
      ],
      metrics: {
        dead: { v: 2400000, tone: 'bad' },
        bloat: { v: 72, tone: 'bad' },
        xidAge: { v: 140, tone: 'warn' },
        scans: { v: 510, tone: 'bad' },
      },
      scene: scene(
        {
          settlement: settlement({ sub: 'churns dead rows' }),
          reporting: reporting({ sub: 'scans dead bloat', tags: [tag('510 pages', 'red')] }),
          devPsql: devPsql({ tags: [tag('pins XID 101', 'red')] }),
          db: db({ sub: 'horizon = XID 101', load: 0.84, state: 'hot' }),
          vacuum: vacuum({ sub: 'skips > 101 dead', state: 'dim', tags: [tag('horizon blocked', 'amber')] }),
          heapZone: heapZone({ sub: 'horizon = 101 · bloat 72%' }),
          heapLog: heapLog(['A0', 'A1', 'B0', 'A2', 'A3', 'B1', 'C0'], {
            cells: { '0-3': 'gone', '4-5': 'dim', 6: 'hot' },
            marks: [mark(4, 'pinned > 101', 'red', 'top'), mark(6, 'live C0', 'green', 'bottom')],
          }),
          visMap: visMap({
            cells: { '0-3': 'hot', '4-6': 'dim' },
            marks: [mark(4, 'VM cleared', 'amber', 'bottom')],
          }),
          info: infoPanel('Pinned vacuum horizon', [
            '! Dev psql: IDLE IN TRANSACTION',
            '! backend_xmin = 101 (old snap)',
            '! Autovacuum skips newer dead',
          ]),
        },
        {
          s2db: s2db({ label: 'UPDATE', tone: 'orange' }),
          r2db: r2db({ label: 'slow scan', tone: 'red' }),
          dev2db: link('devPsql', 'db', { label: 'pins 101', fromSide: 'r', toSide: 'l', toShift: 23, mid: 0.46, labelAt: 0.48, tone: 'red' }),
          v2db: link('vacuum', 'db', { label: 'horizon?', fromSide: 't', toSide: 'b', style: 'dashed', tone: 'amber' }),
          d2h: d2h({ label: 'append C0', tone: 'red' }),
          v2h: v2h({ label: 'skipped', style: 'fail' }),
        },
        [
          { path: ['s2db', 'd2h'], kind: 'record', keys: ['A', 'C'], rate: 1.4 },
          { path: ['r2db', 'd2h'], kind: 'query', bounce: true, back: 'ack', rate: 1.0 },
          { path: ['dev2db'], kind: 'lock', rate: 0.7 },
          { path: ['v2h'], kind: 'meta', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'Kill idle',
      chapter: 'solution',
      title: 'Terminate stuck sessions and enforce idle timeouts',
      body: [
        'Find the stalled session in <code>pg_stat_activity</code> and terminate it with <code>pg_terminate_backend</code> so its transaction rolls back and releases the vacuum horizon.',
        'To stop repeats, set <code>idle_in_transaction_session_timeout</code> above zero, since PostgreSQL defaults it to <code>0 ms</code> (disabled). Forgotten open transactions then abort automatically.',
        'With the horizon clear, <code>autovacuum</code> sweeps pending dead tuples to <code>0</code>. Index-only scans recover to <code>160</code> pages, while bloat stays at <code>68%</code> until slots are overwritten.',
      ],
      callout: {
        kind: 'tip',
        text: 'Monitor both <code>state = \'idle in transaction\'</code> in <code>pg_stat_activity</code> and inactive replication slots so neither pins your horizon silently.',
      },
      changes: [
        '~ Dev psql session terminated (pg_terminate_backend)',
        '~ Vacuum horizon advances and unblocks Autovacuum',
        '~ Dead tuples 2,400,000 → 0',
        '~ Bloat 72% → 68% (file size unchanged)',
        '~ Oldest XID age 140 → 141 M',
        '~ Heap pages/scan 510 → 160',
      ],
      metrics: { dead: 0, bloat: 68, xidAge: 141, scans: 160 },
      scene: scene(
        {
          settlement: settlement({ sub: 'reuses free space' }),
          reporting: reporting({ sub: 'VM restored' }),
          devPsql: devPsql({ sub: 'SIGTERM killed', state: 'down', tags: [tag('aborted', 'red')] }),
          db: db({ sub: 'horizon released', load: 0.35 }),
          vacuum: vacuum({ sub: 'sweeps backlog', tags: [tag('active', 'teal')] }),
          heapZone: heapZone({ sub: 'slots freed · file still big' }),
          heapLog: heapLog(['A0', 'A1', 'B0', 'A2', 'A3', 'B1', 'C0'], {
            cells: { '0-5': 'gone', 6: 'hot' },
            marks: [mark(0, 'FSM freed', 'teal', 'top'), mark(6, 'live C0', 'green', 'bottom')],
          }),
          visMap: visMap({
            cells: { '0-6': 'hot' },
            marks: [mark(0, 'VM restored', 'teal', 'bottom')],
          }),
          info: infoPanel('pg_stat_activity + timeout', [
            '+ pg_terminate_backend(pid)',
            '+ idle_in_transaction_session_timeout',
            '# > 0 ms stops repeats (def 0 ms)',
          ]),
        },
        {
          s2db: s2db({ label: 'reuse FSM', tone: 'green' }),
          r2db: r2db({ label: 'read', tone: 'violet' }),
          dev2db: link('devPsql', 'db', { label: 'killed', fromSide: 'r', toSide: 'l', toShift: 23, mid: 0.46, labelAt: 0.48, style: 'fail' }),
          d2h: d2h({ label: 'write', tone: 'green' }),
          v2h: v2h({ label: 'reclaim 4–5' }),
          v2vm: v2vm({ label: 'set VM' }),
        },
        [
          { path: ['s2db', 'd2h'], kind: 'record', keys: ['C'], bounce: true, back: 'ack', rate: 1.2 },
          { path: ['r2db', 'd2h'], kind: 'query', bounce: true, back: 'ack', rate: 1.0 },
          { path: ['dev2db'], kind: 'abort', rate: 0.7 },
          { path: ['v2h'], kind: 'meta', rate: 1.0 },
          { path: ['v2vm'], kind: 'meta', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Wraparound',
      chapter: 'problem',
      title: '32-bit transaction ID wraparound makes old rows disappear',
      body: [
        'PostgreSQL stamps tuple headers with 32-bit unsigned transaction IDs (~4.29 billion values), splitting the ring into ~2.15 billion past and ~2.15 billion future IDs.',
        'Because 32-bit transaction IDs wrap modulo 2³², old unfrozen tuples can eventually look like future writes, called <span class="term">transaction ID wraparound</span>.',
        'On an un-vacuumed archive table here, oldest XID age climbs to 1,950 million. Crossing 2³¹ flips old live tuple <code>A0</code> into the “future”, making it vanish from snapshots.',
      ],
      callout: {
        kind: 'warn',
        text: 'Unlike bloat, wraparound threatens silent data visibility loss if old committed tuples are never frozen in time.',
      },
      changes: [
        '− Terminated Dev psql session removed',
        '+ Old live tuple A0 (xmin=100) in archive view',
        '~ Oldest XID age 141 → 1,950 M (nearing 2³¹)',
        '~ Dead tuples 0 → 120,000',
        '~ Bloat 68% → 55%',
        '~ Heap pages/scan 160 → 180',
      ],
      metrics: {
        dead: 120000,
        bloat: 55,
        xidAge: { v: 1950, tone: 'bad' },
        scans: 180,
      },
      scene: scene(
        {
          settlement: settlement({ sub: 'burns XIDs fast' }),
          reporting: reporting({ sub: 'misses old A0!', tags: [tag('A0 invisible?', 'red')] }),
          db: db({ sub: 'XID ring near 2^31', load: 0.75, state: 'hot', tags: [tag('age 1,950M', 'red')] }),
          vacuum: vacuum({ sub: 'never froze A0', state: 'dim' }),
          heapZone: heapZone({ sub: '32-bit XID wraparound danger' }),
          heapLog: heapLog(['A0', 'A1', 'B0', 'A2', 'A3', 'B1', 'C0'], {
            cells: { 0: 'open', '1-4': 'gone', 5: 'dim', 6: 'hot' },
            marks: [mark(0, 'xmin=100 (future?)', 'red', 'top'), mark(6, 'now 2.15B', 'slate', 'bottom')],
          }),
          visMap: visMap({
            cells: { 0: 'open', '1-6': 'dim' },
            marks: [mark(0, 'all-frozen = 0', 'red', 'bottom')],
          }),
          info: infoPanel('Modulo 2^32 XID clock', [
            '! 2^32 = 4.29B (~2.15B past/future)',
            '! now 2.15B: xmin 100 wraps!',
            '! A0 looks future -> hidden!',
          ]),
        },
        {
          s2db: s2db({ label: 'new XID', tone: 'orange' }),
          r2db: r2db({ label: 'SELECT A0', tone: 'red' }),
          d2h: d2h({ label: 'A0 hidden', style: 'fail' }),
          v2h: v2h({ label: 'overdue', style: 'dashed', tone: 'amber' }),
        },
        [
          { path: ['s2db'], kind: 'record', keys: ['C'], rate: 1.3 },
          { path: ['r2db', 'd2h'], kind: 'abort', rate: 1.0 },
        ],
      ),
    },
    {
      short: 'Tuple freeze',
      chapter: 'solution',
      title: 'Tuple freeze marks old rows permanent before wraparound',
      body: [
        'PostgreSQL prevents wraparound through <span class="term">tuple freeze</span>, marking old committed tuples permanently visible to every future snapshot regardless of XID.',
        '<code>VACUUM</code> sets the frozen flag in tuple headers and marks pages all-frozen in the visibility map. Once table age reaches <code>autovacuum_freeze_max_age</code> (defaults to <code>200000000</code> in PostgreSQL 17.12), an aggressive anti-wraparound pass runs even if <code>autovacuum</code> is disabled.',
        'If neglected just before the 2³¹ limit, PostgreSQL refuses new write commands to protect data. Here freezing drops oldest XID age to <code>50</code> million.',
      ],
      callout: {
        kind: 'insight',
        text: 'An anti-wraparound vacuum cannot be disabled and will restart if interrupted, keeping tables safely below the 2³¹ shutdown cliff.',
      },
      changes: [
        '~ Anti-wraparound Autovacuum freezes slot A0',
        '~ Visibility map marks page all-frozen',
        '~ Dead tuples 120,000 → 0',
        '~ Oldest XID age 1,950 → 50 M',
        '~ Heap pages/scan 180 → 130',
      ],
      metrics: { dead: 0, bloat: 55, xidAge: 50, scans: 130 },
      scene: scene(
        {
          settlement: settlement({ sub: 'writes safe again' }),
          reporting: reporting({ sub: 'sees frozen A0', tags: [tag('safe', 'green')] }),
          db: db({ sub: 'wraparound safe', load: 0.32 }),
          vacuum: vacuum({ sub: 'anti-wraparound', tags: [tag('freeze 200M', 'teal')] }),
          heapZone: heapZone({ sub: 'tuple freeze + all-frozen VM' }),
          heapLog: heapLog(['A0', 'A1', 'B0', 'A2', 'A3', 'B1', 'C0'], {
            cells: { 0: 'hot', '1-5': 'gone', 6: 'hot' },
            marks: [mark(0, 'FROZEN', 'teal', 'top'), mark(6, 'live C0', 'green', 'bottom')],
          }),
          visMap: visMap({
            cells: { '0-6': 'hot' },
            marks: [mark(0, 'all-frozen = 1', 'teal', 'bottom')],
          }),
          info: infoPanel('Freeze thresholds (PG 17.12)', [
            '+ A0 tuple frozen: always visible',
            '> autovacuum_freeze_max_age: 200M',
            '! near 2^31: refuses new writes',
          ]),
        },
        {
          s2db: s2db({ label: 'UPDATE', tone: 'green' }),
          r2db: r2db({ label: 'read A0', tone: 'violet' }),
          d2h: d2h({ label: 'A0 visible', tone: 'teal' }),
          v2h: v2h({ label: 'freeze' }),
          v2vm: v2vm({ label: 'frozen VM' }),
        },
        [
          { path: ['s2db', 'd2h'], kind: 'record', keys: ['C'], bounce: true, back: 'ack', rate: 1.1 },
          { path: ['r2db', 'd2h'], kind: 'query', bounce: true, back: 'ack', rate: 1.0 },
          { path: ['v2h'], kind: 'meta', rate: 1.0 },
          { path: ['v2vm'], kind: 'meta', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'VACUUM FULL',
      chapter: 'tradeoff',
      title: 'VACUUM FULL takes an exclusive lock; pg_repack stays online',
      body: [
        'Regular <code>VACUUM</code> only marks free space inside the existing file and rarely shrinks OS disk usage. Bloat remains at 55% from earlier storms.',
        '<code>VACUUM FULL</code> rewrites the table and indexes into compact new files, dropping bloat to <code>4%</code>. However, it holds an <code>ACCESS EXCLUSIVE</code> table lock that blocks every read and write.',
        'To shrink bloated production tables without downtime, Meridian Pay uses <code>pg_repack</code>, which builds a compact shadow copy online and swaps pointers briefly.',
      ],
      callout: {
        kind: 'warn',
        text: 'Never run <code>VACUUM FULL</code> on an active OLTP table during business hours; it freezes checkout traffic just like heavy DDL.',
      },
      changes: [
        '+ Admin job and B+Tree Index compaction view',
        '~ VACUUM FULL lock trap contrasted with pg_repack',
        '~ Bloat 55% → 4%',
        '~ Heap pages/scan 130 → 60',
      ],
      metrics: { dead: 0, bloat: 4, xidAge: 50, scans: 60 },
      scene: scene(
        {
          settlement: settlement({ sub: 'blocked by FULL', tags: [tag('repack stays up', 'green')] }),
          reporting: reporting({ sub: 'blocked by FULL', tags: [tag('repack stays up', 'green')] }),
          dbaJob: dbaJob({ sub: 'FULL vs pg_repack' }),
          db: db({ sub: 'exclusive lock', load: 0.9, state: 'hot', tags: [tag('ACCESS EXCLUSIVE', 'red')] }),
          vacuum: vacuum({ sub: 'regular != shrink', state: 'dim' }),
          btree: btree({ sub: 'rebuilt compactly' }),
          heapZone: heapZone({ sub: 'compacted to 4% bloat' }),
          heapLog: heapLog(['A0', 'C0'], {
            cells: { '0-1': 'hot' },
            marks: [mark(0, 'compacted', 'teal', 'top'), mark(1, '4% bloat', 'green', 'bottom')],
          }),
          visMap: visMap({
            to: 2,
            cells: { '0-1': 'hot' },
            marks: [mark(0, 'compact + frozen', 'teal', 'bottom')],
          }),
          info: infoPanel('Shrink table safely', [
            '! VACUUM FULL: ACCESS EXCLUSIVE',
            '! blocks SELECT, INSERT, UPDATE',
            '+ pg_repack: online shadow swap',
          ]),
        },
        {
          s2db: s2db({ label: 'FULL halts', style: 'fail' }),
          r2db: r2db({ label: 'FULL halts', style: 'fail' }),
          dba2db: link('dbaJob', 'db', { label: 'VACUUM FULL', fromSide: 'r', toSide: 'l', toShift: 23, mid: 0.46, labelAt: 0.48, tone: 'amber' }),
          d2b: d2b({ label: 'rebuild', tone: 'amber' }),
          d2h: d2h({ label: 'rewrite', tone: 'teal' }),
        },
        [
          { path: ['s2db'], kind: 'lock', rate: 0.9 },
          { path: ['r2db'], kind: 'lock', rate: 0.8 },
          { path: ['dba2db', 'd2h'], kind: 'meta', rate: 1.1 },
          { path: ['dba2db', 'd2b'], kind: 'meta', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Cost limits',
      chapter: 'technique',
      title: 'Tune per-table scale factor and cost limits on giant tables',
      body: [
        'As <code>settlements</code> reaches 100,000,000 rows, default <code>autovacuum</code> settings wait far too long. With scale factor <code>0.2</code> and threshold <code>50</code>, cleanup waits for 50 + 0.2 × 100,000,000 = 20,000,050 dead tuples.',
        'Default throttling via <code>autovacuum_vacuum_cost_limit</code> (<code>-1</code>, inheriting <code>200</code>) and <code>maintenance_work_mem</code> (defaults to <code>64 MiB</code>) also slows large cleanup passes.',
        'Lower per-table <code>autovacuum_vacuum_scale_factor</code> to <code>0.01</code> and raise cost limits and memory so cleanup keeps dead tuples near <code>25,000</code> and bloat at <code>6%</code>.',
      ],
      callout: {
        kind: 'tip',
        text: 'Large busy tables need aggressive per-table <code>autovacuum_vacuum_scale_factor</code> settings (such as <code>0.01</code> or <code>0.02</code>) so vacuum runs often in small batches.',
      },
      changes: [
        '− Admin job removed; traffic unblocked',
        '+ New tuples D0, E0, and dead B1 added',
        '~ Autovacuum per-table scale factor 0.2 → 0.01',
        '~ Dead tuples 0 → 25,000',
        '~ Bloat 4% → 6%',
        '~ Oldest XID age 50 → 40 M',
        '~ Heap pages/scan 60 → 58',
      ],
      metrics: { dead: 25000, bloat: 6, xidAge: 40, scans: 58 },
      scene: scene(
        {
          settlement: settlement({ sub: '100M-row table' }),
          reporting: reporting({ sub: 'fast index-only', tags: [tag('58 pages', 'green')] }),
          db: db({ sub: 'steady throughput', load: 0.28 }),
          vacuum: vacuum({ sub: 'tuned scale=0.01', tags: [tag('keeps pace', 'green')] }),
          btree: btree({ sub: 'small & fast' }),
          heapZone: heapZone({ sub: '100M rows · 6% steady bloat' }),
          heapLog: heapLog(['A0', 'C0', 'D0', 'E0', 'B1'], {
            cells: { '0-3': 'hot', 4: 'dim' },
            marks: [mark(0, 'frozen', 'teal', 'top'), mark(4, '25k dead', 'slate', 'bottom')],
          }),
          visMap: visMap({
            to: 5,
            cells: { '0-3': 'hot', 4: 'dim' },
            marks: [mark(0, 'VM stays high', 'teal', 'bottom')],
          }),
          info: infoPanel('Per-table tuning (100M rows)', [
            '> scale_factor = 0.01 (def 0.2)',
            '# maintenance_work_mem: 64 MiB def',
            '# cost_limit: -1 (200) -> raise',
          ]),
        },
        {
          s2db: s2db({ label: 'steady write', tone: 'green' }),
          r2db: r2db({ label: 'idx-only', tone: 'violet' }),
          d2b: d2b({ label: 'fast lookup' }),
          d2h: d2h({ label: 'reuse FSM', tone: 'green' }),
          v2h: v2h({ label: 'frequent' }),
          v2vm: v2vm({ label: 'keep VM' }),
        },
        [
          { path: ['s2db', 'd2h'], kind: 'record', keys: ['A', 'C'], bounce: true, back: 'ack', rate: 1.4 },
          { path: ['r2db', 'd2b'], kind: 'query', bounce: true, back: 'ack', rate: 1.2 },
          { path: ['v2h'], kind: 'meta', rate: 1.0 },
          { path: ['v2vm'], kind: 'meta', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Vacuum, bloat, and XID wraparound, summed up',
      body: [
        `<ul class="takeaways">
          <li>Non-HOT updates leave <b>dead tuples</b> in heap pages and B+Tree leaves, causing <b>table bloat</b> that wastes cache and breaks index-only scans.</li>
          <li><b>Vacuum</b> and <b>autovacuum</b> reclaim dead slots into the free space map (<code>pg_freespacemap</code>) and restore visibility-map bits without blocking normal reads or writes.</li>
          <li>An open <code>IDLE IN TRANSACTION</code> session or stale replication slot pins the <b>vacuum horizon</b>; enforce <code>idle_in_transaction_session_timeout</code> and clean up with <code>pg_terminate_backend</code>.</li>
          <li>PostgreSQL freezes old tuples before 32-bit <b>transaction ID wraparound</b> can hide them, forcing an anti-wraparound pass at <code>autovacuum_freeze_max_age</code> (<code>200000000</code>).</li>
          <li>Regular <code>VACUUM</code> reuses internal space; use <code>pg_repack</code> instead of <code>VACUUM FULL</code> to shrink files online, and tune <code>autovacuum_vacuum_scale_factor</code> on large tables.</li>
        </ul>`,
      ],
      callout: {
        kind: 'next',
        text: 'Next up: <b>Normalization, Keys &amp; Referential Integrity</b>. Designing relational tables, keys, and constraints that store data cleanly without update anomalies.',
      },
      changes: [
        '~ All dead tuples swept in recap view',
        '~ Dead tuples 25,000 → 0',
        '~ Bloat 6% → 4%',
      ],
      metrics: { dead: 0, bloat: 4, xidAge: 40, scans: 58 },
      scene: recapScene,
    },
  ],
};
