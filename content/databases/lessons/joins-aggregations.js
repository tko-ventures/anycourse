import { box, log, zone, panel, link, tag, mark, scene } from '../../../engine/kit.js';

// Shared Meridian Pay cast (icons & tones fixed per notes/databases/plan.md).
const settlement = (o = {}) =>
  box(o.x ?? 76, o.y ?? 128, 'Settlement', { icon: 'bank', tone: 'green', sub: 'payout summary', ...o });
const reporting = (o = {}) =>
  box(o.x ?? 88, o.y ?? 120, 'Reporting', { icon: 'chart', tone: 'violet', sub: '5M-row SUM()', ...o });
const checkout = (o = {}) =>
  box(o.x ?? 88, o.y ?? 248, 'Checkout', { icon: 'card', tone: 'orange', sub: 'OLTP burst', ...o });
const db = (o = {}) =>
  box(o.x ?? 292, o.y ?? 128, 'DB Engine', { icon: 'db', tone: 'violet', sub: 'PostgreSQL 17.12', ...o });
const gather = (o = {}) =>
  box(o.x ?? 316, o.y ?? 168, 'Gather', { icon: 'controller', tone: 'blue', sub: 'leader + 2 workers', ...o });

const dataZone = (title, o = {}) =>
  zone(604, 250, 364, 390, title, { tone: 'slate', ...o });
const ioZone = (title, o = {}) =>
  zone(630, 250, 316, 390, title, { tone: 'slate', ...o });
const memZone = (title, o = {}) =>
  zone(326, 266, 224, 120, title, { tone: 'blue', ...o });
const workerZone = (title, o = {}) =>
  zone(624, 250, 336, 390, title, { tone: 'blue', ...o });

const txLog = (o = {}) =>
  log(o.x ?? 674, o.y ?? 148, 'transactions', {
    slots: 5,
    to: 5,
    keys: ['A', 'B', 'A', 'C', 'D'],
    offsets: false,
    tone: 'orange',
    ...o,
  });
const mLog = (o = {}) =>
  log(o.x ?? 674, o.y ?? 336, 'merchants', {
    slots: 5,
    to: 5,
    keys: ['A', 'B', 'C', 'D', 'E'],
    offsets: false,
    tone: 'blue',
    ...o,
  });
const hashBox = (o = {}) =>
  box(326, 276, 'Hash Table', { icon: 'layers', tone: 'teal', ...o });

const parallelScene = scene(
  {
    reporting: reporting({ tags: [tag('3× speed', 'green')] }),
    gather: gather({ load: 0.42, tags: [tag('partial agg', 'green')] }),
    sqlPanel: panel(146, 370, 'Parallel Plan (PG 17.12)', [
      '> max_parallel_workers_per_gather=2',
      '> max_parallel_workers = 8',
      '> max_worker_processes = 8',
      '+ 3 procs × 8 MiB = 24 MiB',
    ]),
    workerZone: workerZone('Parallel Workers · 2 Spawned', { sub: '8 MiB hash each' }),
    w1: box(538, 162, 'Worker 1', { icon: 'service', tone: 'blue', sub: '8 MiB hash', load: 0.48 }),
    w2: box(708, 162, 'Worker 2', { icon: 'service', tone: 'blue', sub: '8 MiB hash', load: 0.48 }),
    blocks: log(688, 354, 'Heap blocks', {
      slots: 5,
      to: 5,
      keys: ['A', 'B', 'C', 'D', 'E'],
      offsets: false,
      tone: 'orange',
      sub: 'disjoint blocks',
      cells: { '0-4': 'hot' },
    }),
  },
  {
    r2g: link('reporting', 'gather', { label: 'SUM()', fromSide: 'r', toSide: 'l' }),
    g2w1: link('gather', 'w1', { label: 'part 1', fromSide: 'r', toSide: 'l', mid: 0.45, labelAt: 0.45, tone: 'blue' }),
    g2w2: link('gather', 'w2', { label: 'part 2', fromSide: 't', toSide: 't', mid: 2.8, labelAt: 0.56, tone: 'blue' }),
    b2w1: link('blocks', 'w1', { label: 'blk 0–2', fromSide: 't', fromCell: 0, toSide: 'b', toShift: 20, labelAt: 0.52, tone: 'orange' }),
    b2w2: link('blocks', 'w2', { label: 'blk 3–4', fromSide: 't', fromCell: 3, toSide: 'b', labelAt: 0.52, tone: 'orange' }),
  },
  [
    { path: ['b2w1', '-g2w1', '-r2g'], kind: 'ack', keys: ['A', 'B', 'C'], rate: 1.4 },
    { path: ['b2w2', '-g2w2', '-r2g'], kind: 'ack', keys: ['D', 'E'], rate: 1.4 },
  ],
);

export default {
  id: 'joins-aggregations',
  title: 'Join Algorithms, Sorting & Parallel Queries',
  summary: 'How Nested Loop, Hash, and Merge joins work, why work_mem spills to disk, and how parallel queries scale.',
  minutes: 10,
  level: 'intermediate',
  metrics: [
    { key: 'joinMs', label: 'Join time', unit: 'ms', better: 'lower' },
    { key: 'memMb', label: 'Memory used', unit: 'MiB' },
    { key: 'spillMb', label: 'Temp disk spill', unit: 'MiB', better: 'lower' },
    { key: 'workers', label: 'Workers' },
  ],
  legend: [
    ['query', 'lookup / probe'],
    ['record', 'row stream'],
    ['page', 'temp disk spill'],
    ['ack', 'joined / agg result'],
    ['abort', 'blocked / OOM risk'],
  ],
  goals: [
    { text: 'How a nested loop join probes an index for small outer inputs', step: 2 },
    { text: 'Why nested loop collapses when outer rows explode', step: 3 },
    { text: 'How a hash join scans once and builds an O(1) lookup table', step: 4 },
    { text: 'Why exceeding work_mem forces a slow temp disk spill', step: 5 },
    { text: 'Why tuning work_mem globally multiplies RAM per operator', step: 6 },
    { text: 'How a parallel query splits scans and partial aggregates across workers', step: 8 },
  ],
  quiz: [
    {
      q: 'Settlement joins <code>transactions</code> to <code>merchants</code> on <code>merchant_id</code>, which has a B+Tree primary key. When does a nested loop join beat a hash join, and when does it collapse?',
      options: [
        'It beats hash join when an outer filter leaves ~20 rows, and collapses if 100,000 rows force 100,000 probes',
        'It beats hash join on full 5-million-row scans, and collapses when the outer filter drops to 20 rows',
        'It beats hash join whenever both tables lack indexes, and collapses if work_mem rises above 4 MiB',
        'It beats hash join only inside parallel queries, and collapses once hash_mem_multiplier equals 2',
      ],
      answer: 0,
      why: 'With 20 outer rows and an indexed inner key, a nested loop performs 20 fast B+Tree lookups with almost zero RAM. At 100,000 outer rows (or without an inner index), repeating probes row by row explodes latency.',
    },
    {
      q: 'A nightly hash join builds a 64 MiB hash table under PostgreSQL 17.12 defaults (<code>work_mem = 4 MiB</code>, <code>hash_mem_multiplier = 2</code>), and <code>EXPLAIN ANALYZE</code> reports <code>Batches: 16</code> and slow runtime. Why?',
      options: [
        'The 64 MiB hash table stays in shared_buffers, forcing autovacuum to pause until the join commits',
        'The planner falls back to a nested loop join and re-probes every row of merchants 16 times',
        'The hash table exceeds the 8 MiB hash budget, spilling partitioned batches to temporary disk files',
        'PostgreSQL splits the query across 16 parallel workers, each reading the entire hash table from disk',
      ],
      answer: 2,
      why: 'Under PostgreSQL 17.12 defaults, hash operators get 4 MiB × 2 = 8 MiB. When a 64 MiB hash table exceeds 8 MiB, PostgreSQL partitions the inputs into temporary files on disk, turning RAM probes into disk I/O.',
    },
    {
      q: 'To eliminate a temp disk spill, an engineer sets <code>work_mem = \'256MB\'</code> globally with <code>max_connections = 100</code>. What production failure does this risk under concurrency?',
      options: [
        'PostgreSQL rejects connections beyond 16 clients whenever total work_mem exceeds shared_buffers',
        'Each active sort or hash operator per worker can claim 256 MiB, exhausting OS RAM and triggering OOM',
        'Temporary spill files stay pinned on disk after queries end, filling storage until a server restart',
        'All parallel workers share one global 256 MiB pool, serializing concurrent joins behind one lock',
      ],
      answer: 1,
      why: '<code>work_mem</code> is allocated per sort or hash node per worker, not once per server or per connection. Raising it globally across up to 100 connections multiplies peak RAM and risks OS OOM kills.',
    },
    {
      q: 'Reporting joins two 10-million-row tables on <code>merchant_id</code>, and both inputs already stream in sorted order from composite B+Tree indexes. Why does a merge join win here?',
      options: [
        'It copies both 10-million-row inputs into one 64 MiB hash table before matching equal keys in O(1)',
        'It pauses writes on both tables so B+Tree leaf pages remain locked until every pointer aligns',
        'It builds temporary disk batches first so both tables can be probed in reverse timestamp order',
        'It zips the two pre-sorted streams with two advancing pointers in one pass, using minimal RAM',
      ],
      answer: 3,
      why: 'Because both inputs are already sorted by the join key, a merge join advances two pointers in lockstep without hashing or sorting. Memory stays near 1 MiB with zero disk spills.',
    },
    {
      q: 'On an OLTP primary during checkout bursts, why should you keep <code>max_parallel_workers_per_gather</code> modest (default 2) instead of letting one query grab all <code>max_parallel_workers</code> (8)?',
      options: [
        'Parallel workers cannot read dirty pages from shared_buffers, so checkouts stall on disk checkpoints',
        'Each worker uses its own work_mem plus IPC coordination, starving OLTP traffic of CPU and RAM',
        'A Gather node forces every worker to run a full nested loop join instead of a hash aggregation',
        'Increasing workers above 2 automatically disables B+Tree index scans across all client sessions',
      ],
      answer: 1,
      why: 'Each parallel worker allocates its own <code>work_mem</code> and consumes CPU plus IPC queue coordination in <code>Gather</code>. Saturating all 8 workers starves short Checkout queries.',
    },
  ],
  steps: [
    {
      short: 'Join workload',
      chapter: 'setup',
      title: 'One SQL join can run three very different ways',
      body: [
        'Meridian Pay’s Settlement service builds payout summaries by joining <code>transactions</code> with <code>merchants</code> on <code>merchant_id</code>.',
        'In this illustrative workload, <code>merchants</code> holds 50,000 rows while <code>transactions</code> varies from 20 pending rows to 5 million daily rows.',
        'The query planner chooses a physical join algorithm from filtered row counts, index availability, input sort order, and memory budgets.',
      ],
      callout: {
        kind: 'tip',
        text: 'SQL describes <em>what</em> rows to match, never <em>how</em>. The executor switches physical join strategies as data scale changes.',
      },
      metrics: { joinMs: 2, memMb: 1, spillMb: 0, workers: 1 },
      scene: scene(
        {
          settlement: settlement(),
          db: db({ sub: 'picks physical join' }),
          sqlPanel: panel(186, 362, 'Settlement JOIN SQL', [
            '> SELECT m.name, SUM(t.amount_cents)',
            '  FROM transactions t',
            '  JOIN merchants m USING (merchant_id)',
            '# 50k merchants vs 20..5M txns',
          ]),
          dataZone: dataZone('Tables & Join Inputs', { sub: 'illustrative scale' }),
          txRow: txLog({ sub: '20..5M rows' }),
          mRow: mLog({ sub: '50k rows (PK)' }),
        },
        {
          s2d: link('settlement', 'db', { label: 'JOIN', fromSide: 'r', toSide: 'l' }),
          d2t: link('db', 'txRow', { label: 'outer', fromSide: 'r', fromShift: -8, toSide: 'l', mid: 0.36, labelAt: 0.62, tone: 'orange' }),
          d2m: link('db', 'mRow', { label: 'inner', fromSide: 'r', fromShift: 8, toSide: 'l', mid: 0.36, labelAt: 0.62, tone: 'blue' }),
        },
        [
          { path: ['s2d', 'd2t'], kind: 'query', keys: ['A', 'B'], bounce: true, back: 'ack', rate: 1.0 },
          { path: ['s2d', 'd2m'], kind: 'query', keys: ['A', 'B'], bounce: true, back: 'ack', rate: 1.0 },
        ],
      ),
    },
    {
      short: 'Nested loop',
      chapter: 'technique',
      title: 'Nested loop join probes an index for small outer inputs',
      body: [
        'When a filter narrows <code>transactions</code> to 20 pending rows, the planner picks a nested loop plan.',
        'A <span class="term">nested loop join</span> walks each row of an outer input and probes the inner table or its index once per match.',
        'With a primary key B+Tree on <code>merchants</code>, 20 outer rows trigger 20 fast tree probes using 1 MiB of memory in 2 ms (illustrative).',
      ],
      callout: {
        kind: 'insight',
        text: 'Nested loop wins on tiny outer inputs paired with an indexed inner key: almost no RAM and zero upfront hash build.',
      },
      changes: [
        '~ DB Engine executes Nested Loop Join',
        '~ Outer input filtered to 20 pending rows',
        '+ Direct inner B+Tree probe path (20 lookups)',
      ],
      metrics: { joinMs: 2, memMb: 1, spillMb: 0, workers: 1 },
      scene: scene(
        {
          settlement: settlement({ sub: '20 pending rows' }),
          db: db({ sub: 'Nested Loop Join', load: 0.12, tags: [tag('20 × 1 probe', 'green')] }),
          sqlPanel: panel(186, 362, 'Nested Loop Plan', [
            '+ outer: 20 pending txns',
            '+ inner: B+Tree PK lookup',
            '+ 20 probes · 1 MiB RAM → 2 ms',
          ]),
          dataZone: dataZone('Nested Loop · 20 Rows', { tone: 'blue', sub: '1 probe / row' }),
          txRow: txLog({
            sub: '20 rows (outer)',
            cells: { '0-1': 'hot' },
            marks: [mark(0, 'loop each row', 'orange', 'top')],
          }),
          mRow: mLog({
            sub: 'PK B+Tree (inner)',
            cells: { 0: 'hot', 1: 'hot' },
            marks: [mark(0, '1 index probe', 'blue', 'bottom')],
          }),
        },
        {
          s2d: link('settlement', 'db', { label: 'JOIN', fromSide: 'r', toSide: 'l' }),
          d2t: link('db', 'txRow', { label: '20 outer', fromSide: 'r', toSide: 'l', mid: 0.36, labelAt: 0.56, tone: 'orange' }),
          t2m: link('txRow', 'mRow', { label: '20 index probes', fromSide: 'b', fromCell: 2, toSide: 't', toCell: 2, tone: 'blue' }),
        },
        [{ path: ['s2d', 'd2t', 't2m'], kind: 'query', keys: ['A', 'B'], bounce: true, back: 'ack', rate: 1.2 }],
      ),
    },
    {
      short: 'Loop blowup',
      chapter: 'problem',
      title: 'Nested loop collapses when outer rows explode',
      body: [
        'Next, a batch summary widens the filter to 100,000 rows, or joins without an index on <code>merchants</code>.',
        'The nested loop join still fires one inner lookup per outer row: 100,000 B+Tree walks, or 100,000 full scans if unindexed.',
        'Join time climbs from 2 ms to 1,800 ms (illustrative) as CPU and buffer pins repeat the same inner lookups endlessly.',
      ],
      callout: {
        kind: 'warn',
        text: 'In <code>EXPLAIN ANALYZE</code>, watch for high <code>loops=100000</code> on an inner scan: total work is rows multiplied by loops.',
      },
      changes: [
        '~ Outer input widens 20 → 100,000 rows',
        '~ Inner lookups explode to 100,000 probes',
        '~ Join time 2 → 1,800 ms',
      ],
      metrics: { joinMs: { v: 1800, tone: 'bad' }, memMb: 1, spillMb: 0, workers: 1 },
      scene: scene(
        {
          settlement: settlement({ sub: '100k batch' }),
          db: db({ sub: 'Nested Loop · slow', state: 'hot', load: 0.96, tags: [tag('loops=100,000!', 'red')] }),
          sqlPanel: panel(186, 362, 'Blowup in EXPLAIN ANALYZE', [
            '! outer: 100,000 txns',
            '! inner: loops=100,000 probes',
            '! repeated tree/heap walks',
          ]),
          dataZone: dataZone('Nested Loop · 100k Rows', { tone: 'amber', sub: '100k × inner cost' }),
          txRow: txLog({
            sub: '100k rows (outer)',
            cells: { '0-4': 'hot' },
            marks: [mark(0, '100k outer rows', 'red', 'top')],
          }),
          mRow: mLog({
            sub: 'probed 100k times',
            cells: { '0-4': 'hot' },
            marks: [mark(0, '100k probes!', 'red', 'bottom')],
          }),
        },
        {
          s2d: link('settlement', 'db', { label: 'JOIN', fromSide: 'r', toSide: 'l', tone: 'red' }),
          d2t: link('db', 'txRow', { label: '100k', fromSide: 'r', toSide: 'l', mid: 0.36, labelAt: 0.42, tone: 'red' }),
          t2m: link('txRow', 'mRow', { label: '100k probes!', fromSide: 'b', fromCell: 2, toSide: 't', toCell: 2, tone: 'red' }),
        },
        [{ path: ['s2d', 'd2t', 't2m'], kind: 'query', keys: ['A', 'B', 'C', 'D'], bounce: true, back: 'ack', rate: 3.4 }],
      ),
    },
    {
      short: 'Hash join',
      chapter: 'solution',
      title: 'Hash join scans each table once with an O(1) lookup table',
      body: [
        'To eliminate 100,000 repeated inner probes, the planner switches join algorithms.',
        'A <span class="term">hash join</span> loads the smaller table into an in-memory hash table, then streams the larger table to probe in O(1).',
        'Building a 6 MiB hash table from <code>merchants</code> and streaming <code>transactions</code> once drops join time from 1,800 ms to 45 ms (illustrative).',
      ],
      callout: {
        kind: 'insight',
        text: 'Hash joins need no index on the join key, making them the default workhorse for large unsorted equality joins.',
      },
      changes: [
        '− Nested Loop tables view',
        '+ Hash Table (6 MiB in work_mem)',
        '+ Table Scans (1 pass each)',
        '~ DB Engine switches to Hash Join',
        '~ Join time 1,800 → 45 ms',
        '~ Memory used 1 → 6 MiB',
      ],
      metrics: { joinMs: 45, memMb: 6, spillMb: 0, workers: 1 },
      scene: scene(
        {
          settlement: settlement({ x: 88, y: 96, sub: '100k row batch' }),
          db: db({ x: 326, y: 96, sub: 'Hash Join', load: 0.28, tags: [tag('O(1) probe', 'green')] }),
          sqlPanel: panel(102, 364, 'Hash Join · 2 Phases', [
            '+ 1. build hash (50k)',
            '+ 2. probe O(1) (100k)',
            '+ 6 MiB < 8 MiB limit',
          ]),
          memZone: memZone('work_mem', { sub: '6 MiB RAM' }),
          hashTbl: hashBox({ sub: '6 MiB · merchants' }),
          ioZone: ioZone('Table Scans', { sub: '1 pass each' }),
          mRow: mLog({ x: 694, y: 152, sub: '1. build (50k)' }),
          txRow: txLog({ x: 694, y: 344, sub: '2. probe (100k)' }),
        },
        {
          s2d: link('settlement', 'db', { label: 'JOIN', fromSide: 'r', toSide: 'l' }),
          d2h: link('db', 'hashTbl', { label: 'probe O(1)', fromSide: 'b', fromShift: 32, toSide: 't', toShift: 32, labelAt: 0.36, tone: 'teal' }),
          m2h: link('mRow', 'hashTbl', { label: '1. build', fromSide: 'l', toSide: 'r', toShift: -8, mid: 0.5, labelAt: 0.24, tone: 'blue' }),
          t2h: link('txRow', 'hashTbl', { label: '2. stream', fromSide: 'l', toSide: 'r', toShift: 8, mid: 0.5, labelAt: 0.24, tone: 'orange' }),
        },
        [
          { path: ['m2h'], kind: 'record', keys: ['A', 'B', 'C'], rate: 1.0 },
          { path: ['t2h', '-d2h', '-s2d'], kind: 'ack', keys: ['A', 'B', 'D'], rate: 1.6 },
        ],
      ),
    },
    {
      short: 'work_mem',
      chapter: 'problem',
      title: 'Exceeding work_mem forces a slow temp disk spill',
      body: [
        'Now join two multi-million-row tables, or sort millions of rows: the hash table grows to 64 MiB.',
        'In PostgreSQL 17.12, <code>work_mem</code> defaults to 4 MiB, and hash operators multiply it by <code>hash_mem_multiplier</code> (default 2) for an 8 MiB budget.',
        'A <span class="term">disk spill</span> happens when a sort or hash exceeds its memory budget and writes temporary batches to disk. Partitioning both inputs into 16 batches spills 120 MiB and slows the join to 620 ms (illustrative).',
      ],
      callout: {
        kind: 'warn',
        text: 'Watch for <code>Batches: 16</code> or <code>Sort Method: external merge Disk</code> in <code>EXPLAIN ANALYZE</code>. Enable <code>log_temp_files</code> (<code>-1</code> default) to catch spills.',
      },
      changes: [
        '+ Temp Disk (120 MiB batch files)',
        '~ Hash Table exceeds 8 MiB limit (64 MiB needed)',
        '~ Join time 45 → 620 ms',
        '~ Memory used 6 → 8 MiB',
        '~ Temp disk spill 0 → 120 MiB',
      ],
      metrics: {
        joinMs: { v: 620, tone: 'bad' },
        memMb: { v: 8, tone: 'warn' },
        spillMb: { v: 120, tone: 'bad' },
        workers: 1,
      },
      scene: scene(
        {
          settlement: settlement({ x: 88, y: 96, sub: 'multi-million join' }),
          db: db({ x: 326, y: 96, sub: 'Hash Join · spilling', state: 'hot', load: 0.92, tags: [tag('spills to disk', 'red')] }),
          sqlPanel: panel(102, 364, 'Temp Disk Spill (PG 17)', [
            '> work_mem = 4 MiB',
            '> hash_mem_multiplier=2',
            '! 8 MiB < 64 MiB hash',
            '! 120 MiB batch spill',
          ]),
          memZone: memZone('work_mem', { tone: 'amber', sub: '8 MiB cap' }),
          hashTbl: hashBox({ tone: 'amber', sub: '8 MiB cap · spilling' }),
          tempDisk: box(326, 424, 'Temp Disk', { icon: 'disk', tone: 'red', state: 'hot', sub: '120 MiB batch files' }),
          ioZone: ioZone('Table Scans', { sub: '64 MiB build' }),
          mRow: mLog({ x: 694, y: 152, sub: '1. build (64 MiB)' }),
          txRow: txLog({ x: 694, y: 344, sub: '2. probe (5M rows)' }),
        },
        {
          s2d: link('settlement', 'db', { label: 'JOIN', fromSide: 'r', toSide: 'l', tone: 'red' }),
          d2h: link('db', 'hashTbl', { label: 'Batches: 16', fromSide: 'b', fromShift: 32, toSide: 't', toShift: 32, labelAt: 0.36, tone: 'amber' }),
          h2disk: link('hashTbl', 'tempDisk', { label: '120 MiB spill', fromSide: 'b', toSide: 't', labelAt: 0.56, tone: 'red' }),
          m2h: link('mRow', 'hashTbl', { label: '1. build', fromSide: 'l', toSide: 'r', toShift: -8, mid: 0.5, labelAt: 0.24, tone: 'blue' }),
          t2h: link('txRow', 'hashTbl', { label: '2. stream', fromSide: 'l', toSide: 'r', toShift: 8, mid: 0.5, labelAt: 0.24, tone: 'orange' }),
        },
        [
          { path: ['m2h', 'h2disk'], kind: 'page', bounce: true, back: 'page', rate: 2.2 },
          { path: ['t2h', '-d2h', '-s2d'], kind: 'ack', keys: ['A', 'C'], rate: 0.9 },
        ],
      ),
    },
    {
      short: 'work_mem trap',
      chapter: 'tradeoff',
      title: 'Tuning work_mem fixes spills, but multiplies per operator',
      body: [
        'Setting <code>work_mem</code> to 64 MiB for one session keeps the full hash table in RAM. That clears the spill and cuts join time to 52 ms (illustrative).',
        'The trap: <code>work_mem</code> is allocated per sort or hash operator per worker, never once per server.',
        'With <code>max_connections</code> at 100 (default), 200 concurrent operators at 64 MiB each claim 12,800 MiB and risk OS OOM kills.',
      ],
      callout: {
        kind: 'warn',
        text: 'Keep global <code>work_mem</code> modest and raise it via <code>SET LOCAL work_mem = \'64MB\'</code> on dedicated analytics jobs or roles.',
      },
      changes: [
        '− Temp Disk',
        '+ Global RAM Risk panel (100 max_connections)',
        '~ Session work_mem raised to 64 MiB',
        '~ Join time 620 → 52 ms',
        '~ Memory used 8 → 64 MiB',
        '~ Temp disk spill 120 → 0 MiB',
      ],
      metrics: {
        joinMs: 52,
        memMb: { v: 64, tone: 'warn' },
        spillMb: 0,
        workers: 1,
      },
      scene: scene(
        {
          settlement: settlement({ x: 88, y: 96, sub: 'SET LOCAL work_mem' }),
          db: db({ x: 326, y: 96, sub: 'Hash Join · 64 MiB', load: 0.32, tags: [tag('0 disk spill', 'green')] }),
          sqlPanel: panel(102, 364, 'Safe vs Global Tuning', [
            '+ SET LOCAL work_mem=64MB',
            '! 1 query runs N hashes',
            '! × 100 max_connections',
          ]),
          memZone: memZone('Session RAM', { sub: '64 MiB / op' }),
          hashTbl: hashBox({ sub: '64 MiB in RAM' }),
          oomPanel: panel(326, 424, 'Global RAM Risk', [
            '! per operator × per worker',
            '! 200 × 64 MiB = 12,800 MiB',
            '+ tune per session only',
          ]),
          ioZone: ioZone('Table Scans', { sub: '0 disk spill' }),
          mRow: mLog({ x: 694, y: 152, sub: '1. build (64 MiB)' }),
          txRow: txLog({ x: 694, y: 344, sub: '2. probe (5M rows)' }),
        },
        {
          s2d: link('settlement', 'db', { label: 'JOIN', fromSide: 'r', toSide: 'l' }),
          d2h: link('db', 'hashTbl', { label: 'probe O(1)', fromSide: 'b', fromShift: 32, toSide: 't', toShift: 32, labelAt: 0.36, tone: 'teal' }),
          h2oom: link('hashTbl', 'oomPanel', { label: '× ops × conns', fromSide: 'b', toSide: 't', style: 'dashed', labelAt: 0.54, tone: 'amber' }),
          m2h: link('mRow', 'hashTbl', { label: '1. build', fromSide: 'l', toSide: 'r', toShift: -8, mid: 0.5, labelAt: 0.24, tone: 'blue' }),
          t2h: link('txRow', 'hashTbl', { label: '2. stream', fromSide: 'l', toSide: 'r', toShift: 8, mid: 0.5, labelAt: 0.24, tone: 'orange' }),
        },
        [
          { path: ['t2h', '-d2h', '-s2d'], kind: 'ack', keys: ['A', 'B', 'C'], rate: 1.5 },
          { path: ['h2oom'], kind: 'abort', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Merge join',
      chapter: 'solution',
      title: 'Merge join zips two pre-sorted streams with tiny memory',
      body: [
        'When both <code>transactions</code> and <code>merchants</code> already stream sorted by <code>merchant_id</code>, the planner skips hashing altogether.',
        'A <span class="term">merge join</span> zips two pre-sorted streams together with advancing pointers in a single pass, using almost no working memory.',
        'Reading both tables in B+Tree index order cuts RAM back to 1 MiB with zero spills in 38 ms (illustrative).',
      ],
      callout: {
        kind: 'insight',
        text: 'Merge join uses minimal RAM on sorted streams, though an explicit Sort node on an unsorted input can still spill <code>work_mem</code>.',
      },
      changes: [
        '− Session RAM, Hash Table, Global RAM Risk, Table Scans & unsorted transactions',
        '+ Pointer Zipper (Merge Join · 1 MiB)',
        '+ Pre-Sorted Streams & tx sorted (A..C)',
        '~ Join time 52 → 38 ms',
        '~ Memory used 64 → 1 MiB',
      ],
      metrics: { joinMs: 38, memMb: 1, spillMb: 0, workers: 1 },
      scene: scene(
        {
          settlement: settlement({ x: 88, y: 96, sub: 'sorted output' }),
          db: db({ x: 326, y: 96, sub: 'Merge Join', load: 0.22, tags: [tag('1 MiB RAM', 'green')] }),
          sqlPanel: panel(106, 378, 'Merge Join · Sorted', [
            '+ inputs pre-sorted on key',
            '+ 2 pointers zip in 1 pass',
            '# Sort spills if unsorted',
          ]),
          mergeZone: zone(326, 282, 224, 144, 'Merge Zip', { tone: 'teal', sub: '1 MiB RAM' }),
          mergeBox: box(326, 292, 'Pointer Zipper', { icon: 'merge', tone: 'teal', sub: 'advance smaller key' }),
          ioZone: ioZone('Pre-Sorted Streams', { tone: 'blue', sub: 'B+Tree key order' }),
          mRow: mLog({
            x: 694,
            y: 152,
            sub: 'sorted A..E',
            cells: { 2: 'hot' },
            marks: [mark(2, 'ptr m', 'blue', 'bottom')],
          }),
          txSorted: log(694, 344, 'tx sorted', {
            slots: 5,
            to: 5,
            keys: ['A', 'A', 'B', 'B', 'C'],
            offsets: false,
            tone: 'teal',
            sub: 'sorted A..C',
            cells: { 3: 'hot' },
            marks: [mark(3, 'ptr t', 'teal', 'bottom')],
          }),
        },
        {
          s2d: link('settlement', 'db', { label: 'JOIN', fromSide: 'r', toSide: 'l' }),
          d2z: link('db', 'mergeBox', { label: 'zipped', fromSide: 'b', fromShift: 32, toSide: 't', toShift: 32, labelAt: 0.4, tone: 'teal' }),
          m2z: link('mRow', 'mergeBox', { label: 'stream m', fromSide: 'l', toSide: 'r', toShift: -8, mid: 0.5, labelAt: 0.24, tone: 'blue' }),
          t2z: link('txSorted', 'mergeBox', { label: 'stream t', fromSide: 'l', toSide: 'r', toShift: 8, mid: 0.5, labelAt: 0.24, tone: 'teal' }),
        },
        [
          { path: ['m2z', '-d2z', '-s2d'], kind: 'ack', keys: ['A', 'B', 'C'], rate: 1.2 },
          { path: ['t2z', '-d2z', '-s2d'], kind: 'ack', keys: ['A', 'B', 'C'], rate: 1.2 },
        ],
      ),
    },
    {
      short: 'Parallel',
      chapter: 'technique',
      title: 'Parallel query splits scans and partial aggregates across workers',
      body: [
        'On a 5-million-row daily report, a <span class="term">parallel query</span> splits scans or aggregations across worker processes and merges results in one node.',
        'In PostgreSQL 17.12, <code>max_parallel_workers_per_gather</code> defaults to 2 workers (3 processes with the leader). It is capped by <code>max_parallel_workers = 8</code> and <code>max_worker_processes = 8</code>.',
        'Workers scan disjoint 8 KiB blocks and push partial aggregates to <code>Gather</code>. Query time drops from 480 ms serial to 175 ms (illustrative), using 3 × 8 MiB = 24 MiB.',
      ],
      callout: {
        kind: 'tip',
        text: 'Parallel scans only engage above thresholds like <code>min_parallel_table_scan_size</code> (8 MiB default), skipping tiny tables.',
      },
      changes: [
        '− Settlement, DB Engine, Merge Zip, Pointer Zipper, merchants & tx sorted',
        '+ Reporting (5M-row SUM GROUP BY)',
        '+ Gather coordinator & 2 Parallel Workers',
        '+ Heap blocks (disjoint 8 KiB scans)',
        '~ Join time 38 → 175 ms (5M-row agg)',
        '~ Memory used 1 → 24 MiB',
        '~ Workers 1 → 3',
      ],
      metrics: { joinMs: { v: 175, tone: 'good' }, memMb: 24, spillMb: 0, workers: 3 },
      scene: parallelScene,
    },
    {
      short: 'Parallel cost',
      chapter: 'tradeoff',
      title: 'Parallel workers multiply memory, IPC, and OLTP contention',
      body: [
        'Parallelism adds process startup, shared-memory IPC tuple queues into <code>Gather</code>, and final aggregate merging.',
        'Because each worker allocates its own <code>work_mem</code>, 8 workers with 64 MiB hash tables claim 8 × 64 MiB = 512 MiB.',
        'When analytics claims all <code>max_parallel_workers</code> (8 default), Checkout bursts compete for CPU and RAM. Query time rises to 260 ms (illustrative).',
      ],
      callout: {
        kind: 'warn',
        text: 'Keep <code>max_parallel_workers_per_gather</code> modest (default 2) on OLTP primaries, or route big parallel reports to a read replica.',
      },
      changes: [
        '− Parallel Plan (PG 17.12) panel',
        '+ Checkout (OLTP burst starved)',
        '+ Parallel Guardrails panel',
        '~ Workers 1 & 2 expand to Workers 1–4 & 5–8 (3 → 8)',
        '~ Gather overloaded on IPC queues',
        '~ Join time 175 → 260 ms',
        '~ Memory used 24 → 512 MiB',
      ],
      metrics: {
        joinMs: { v: 260, tone: 'warn' },
        memMb: { v: 512, tone: 'bad' },
        spillMb: 0,
        workers: { v: 8, tone: 'warn' },
      },
      scene: scene(
        {
          reporting: reporting({ x: 88, y: 112, sub: 'claims 8 workers', tags: [tag('512 MiB RAM', 'red')] }),
          checkout: checkout({ tags: [tag('CPU starved', 'red')] }),
          gather: gather({
            x: 316,
            y: 168,
            sub: 'IPC queue load',
            tone: 'amber',
            load: 0.96,
            tags: [tag('pool 8/8 full', 'red')],
          }),
          oltpPanel: panel(186, 412, 'Parallel Guardrails', [
            '! 8 workers × 64 MiB = 512 MiB',
            '! IPC queues & CPU contention',
            '+ cap per_gather=2 or use replica',
          ]),
          workerZone: workerZone('max_parallel_workers = 8', { tone: 'amber', sub: 'pool saturated' }),
          w1: box(538, 162, 'Workers 1–4', { icon: 'service', tone: 'blue', sub: '256 MiB RAM', load: 0.96 }),
          w2: box(708, 162, 'Workers 5–8', { icon: 'service', tone: 'blue', sub: '256 MiB RAM', load: 0.96 }),
          blocks: log(688, 354, 'Heap blocks', {
            slots: 5,
            to: 5,
            keys: ['A', 'B', 'C', 'D', 'E'],
            offsets: false,
            tone: 'orange',
            sub: 'I/O saturated',
            cells: { '0-4': 'hot' },
          }),
        },
        {
          r2g: link('reporting', 'gather', { label: '8 workers', fromSide: 'r', toSide: 'l', toShift: -8, labelAt: 0.45, tone: 'amber' }),
          c2g: link('checkout', 'gather', { label: 'blocked', fromSide: 'r', toSide: 'l', toShift: 10, style: 'fail', labelAt: 0.48, tone: 'red' }),
          g2w1: link('gather', 'w1', { label: 'IPC 1–4', fromSide: 'r', toSide: 'l', mid: 0.45, labelAt: 0.45, tone: 'amber' }),
          g2w2: link('gather', 'w2', { label: 'IPC 5–8', fromSide: 't', toSide: 't', mid: 2.8, labelAt: 0.56, tone: 'amber' }),
          b2w1: link('blocks', 'w1', { label: 'blk 0–2', fromSide: 't', fromCell: 0, toSide: 'b', toShift: 20, labelAt: 0.52, tone: 'orange' }),
          b2w2: link('blocks', 'w2', { label: 'blk 3–4', fromSide: 't', fromCell: 3, toSide: 'b', labelAt: 0.52, tone: 'orange' }),
        },
        [
          { path: ['b2w1', '-g2w1', '-r2g'], kind: 'ack', keys: ['A', 'B'], rate: 2.2 },
          { path: ['b2w2', '-g2w2', '-r2g'], kind: 'ack', keys: ['D', 'E'], rate: 2.2 },
          { path: ['c2g'], kind: 'abort', rate: 1.4 },
        ],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Choosing the right join and memory budget',
      body: [
        `<ul class="takeaways">
          <li><b>Nested loop joins</b> probe an inner index per outer row: fast on tiny inputs, slow when loops explode.</li>
          <li><b>Hash joins</b> load the smaller table into RAM for O(1) probes without needing join indexes.</li>
          <li>Exceeding <code>work_mem</code> (4 MiB, × 2 via <code>hash_mem_multiplier</code>) causes a temp <b>disk spill</b>; global tuning risks OOM.</li>
          <li><b>Merge joins</b> zip two pre-sorted streams with minimal RAM and zero hash build.</li>
          <li><b>Parallel queries</b> scale scans via <code>Gather</code>, multiplying CPU, IPC, and per-worker <code>work_mem</code>.</li>
        </ul>`,
      ],
      callout: {
        kind: 'next',
        text: 'Next up: <b>N+1 Queries, Pagination &amp; Parameterized Plans</b>. Turning planner internals into fast backend code.',
      },
      changes: [
        '− Checkout & Parallel Guardrails panel',
        '+ Parallel Plan (PG 17.12) panel (2 spawned workers + leader)',
        '~ Join time 260 → 175 ms',
        '~ Memory used 512 → 24 MiB',
        '~ Workers 8 → 3',
      ],
      metrics: { joinMs: { v: 175, tone: 'good' }, memMb: 24, spillMb: 0, workers: 3 },
      scene: parallelScene,
    },
  ],
};
