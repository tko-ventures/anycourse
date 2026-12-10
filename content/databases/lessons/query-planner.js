import { box, log, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// Shared Meridian Pay cast (icons & tones fixed per notes/databases/plan.md).
const portal = (o = {}) =>
  box(88, 115, 'Merchant Portal', {
    icon: 'users',
    tone: 'slate',
    sub: 'merchant query',
    ...o,
  });

const settlement = (o = {}) =>
  box(88, 395, 'Settlement', {
    icon: 'bank',
    tone: 'green',
    sub: 'bulk load 500k F',
    ...o,
  });

const analyzeJob = (o = {}) =>
  box(88, 395, 'ANALYZE Job', {
    icon: 'gear',
    tone: 'teal',
    sub: 'samples heap',
    ...o,
  });

const nvmeDisk = (o = {}) =>
  box(88, 395, 'NVMe Storage', {
    icon: 'disk',
    tone: 'teal',
    sub: 'fast random I/O',
    ...o,
  });

const planner = (o = {}) =>
  box(304, 115, 'Query Planner', {
    icon: 'search',
    tone: 'blue',
    sub: 'cost optimizer',
    ...o,
  });

const stats = (o = {}) =>
  box(304, 260, 'pg_stats', {
    icon: 'table',
    tone: 'blue',
    sub: 'MCVs & histograms',
    ...o,
  });

const planZone = (title, o = {}) =>
  zone(622, 160, 340, 280, title, { tone: 'blue', ...o });

const heapZone = (o = {}) =>
  zone(622, 416, 340, 144, 'Heap · transactions', {
    tone: 'orange',
    sub: '8 KiB pages',
    ...o,
  });

const heapLog = (keys, o = {}) =>
  log(622, 428, 'Heap pages', {
    labelAt: 'top',
    slots: 6,
    to: 6,
    keys,
    offsets: false,
    tone: 'orange',
    sub: 'physical page order',
    ...o,
  });

const BASE_KEYS = ['A', 'A', 'B', 'A', 'A', 'A'];
const BULK_KEYS = ['F', 'F', 'F', 'F', 'F', 'F'];
const MIX_KEYS = ['A', 'B', 'C', 'D', 'E', 'F'];

const ssdScene = scene(
  {
    portal: portal({ sub: '3% filter on SSD' }),
    nvmeDisk: nvmeDisk(),
    planner: planner({ sub: 'rand cost = 1.2' }),
    stats: stats({ sub: 'est 18k (3%)', tags: [tag('3% selective', 'green')] }),
    planZone: planZone('NVMe Cost Tuning', {
      tone: 'blue',
      sub: 'HDD vs SSD',
    }),
    ssdBox: box(622, 98, 'Index / Bitmap Plan', {
      icon: 'search',
      tone: 'blue',
      sub: 'unlocked at cost 1.2',
    }),
    costTunePanel: panel(622, 224, 'Planner Cost Knobs (PG 17.12)', [
      '  seq_page_cost = 1 (default)',
      '> random_page_cost: 4 → 1.2',
      '  effective_cache_size = 4 GiB',
      '! too low hurts cold wide scans',
    ]),
    heapZone: heapZone({ tone: 'teal', sub: '1,800 bufs · 14 ms' }),
    heapLog: heapLog(MIX_KEYS, {
      tone: 'teal',
      cells: { 2: 'hot' },
      sub: '6,000 pages total',
    }),
  },
  {
    p2p: link('portal', 'planner', { label: '3% SQL', fromSide: 'r', toSide: 'l' }),
    s2p: link('stats', 'planner', { label: '18k rows', fromSide: 't', toSide: 'b', tone: 'blue' }),
    d2p: link('nvmeDisk', 'stats', { label: 'NVMe hint', fromSide: 'r', toSide: 'l', tone: 'teal' }),
    p2z: link('planner', 'planZone', { label: 'cost 1.2', fromSide: 'r', toSide: 'l', tone: 'blue' }),
    z2h: link('planZone', 'heapZone', { label: '1,800 bufs', fromSide: 'b', toSide: 't', tone: 'teal' }),
  },
  [
    { path: ['p2p', 'p2z', 'z2h'], kind: 'query', keys: ['C'], bounce: true, back: 'ack', rate: 1.4 },
    { path: ['s2p'], kind: 'meta', rate: 0.7 },
  ],
);

export default {
  id: 'query-planner',
  title: 'The Query Planner, Statistics & EXPLAIN',
  summary: 'How PostgreSQL estimates row counts with ANALYZE, compares I/O costs, and reveals bad plans via EXPLAIN.',
  minutes: 11,
  level: 'intermediate',
  metrics: [
    { key: 'estRows', label: 'Est rows' },
    { key: 'actRows', label: 'Actual rows' },
    { key: 'buffers', label: 'Buffers read', better: 'lower' },
    { key: 'execMs', label: 'Execution time', unit: 'ms', better: 'lower' },
  ],
  legend: [
    ['query', 'SQL query'],
    ['page', 'page / I/O read'],
    ['record', 'batch insert'],
    ['meta', 'stats / cost'],
    ['ack', 'result rows'],
    'fail',
  ],
  goals: [
    { text: 'Why sequential scan beats an index on broad matches', step: 2 },
    { text: 'How a bitmap heap scan orders random page hops', step: 3 },
    { text: 'How ANALYZE builds histograms and MCVs to estimate cardinality', step: 4 },
    { text: 'How EXPLAIN ANALYZE catches stale row estimates and buffer reads', step: 6 },
    { text: 'Why extended statistics fix correlated column estimates', step: 9 },
    { text: 'How random_page_cost tuning trades SSD index plans against wide scans', step: 10 },
  ],
  quiz: [
    {
      q: 'Merchant <code>A</code> owns 80% of rows in <code>transactions</code>. Why does PostgreSQL choose a sequential scan over an existing B+Tree index on <code>merchant_id</code>?',
      options: [
        'The B+Tree index stays marked invalid until VACUUM marks every heap page all-visible',
        'Reading heap pages once sequentially costs far less than bouncing randomly between index and heap',
        'PostgreSQL disables B+Tree index lookups whenever the table fits inside effective_cache_size',
        'Sequential scans skip transaction visibility checks on tuples to save buffer pool pins',
      ],
      answer: 1,
      why: 'With 80% of rows matching, an index scan still touches nearly every heap page via expensive random hops (<code>random_page_cost</code> defaults to <code>4</code> vs <code>seq_page_cost = 1</code>). Reading the heap once in order is much cheaper.',
    },
    {
      q: 'Filtering <code>WHERE status = \'pending\'</code> matches around 10% of <code>transactions</code>. How does a <b>bitmap heap scan</b> beat a plain index scan?',
      options: [
        'It collects matching TIDs in a bitmap first, then visits each heap page once in disk order',
        'It rewrites the heap file sorted by status so future queries need only a single page read',
        'It reads only B+Tree leaf entries and never visits heap pages to confirm row visibility',
        'It bypasses pg_stats estimates and scans every table page sequentially across parallel workers',
      ],
      answer: 0,
      why: 'A <b>bitmap heap scan</b> gathers matching <code>(page, slot)</code> TIDs into an in-memory bitmap, sorts by page number, and reads each matching heap page once sequentially instead of repeating random hops.',
    },
    {
      q: 'After loading 500,000 rows for Merchant <code>F</code>, a query jumps from 2 ms to 620 ms. <code>EXPLAIN (ANALYZE, BUFFERS)</code> prints <code>Index Scan ... (cost=... rows=50)</code> beside <code>(actual ... rows=500000)</code>. What happened?',
      options: [
        'Correlated columns broke the index; set enable_seqscan = off to keep the index plan',
        'The B+Tree corrupted during bulk inserts; rebuild the index and raise random_page_cost',
        'Slow shared_buffers eviction occurred; enable track_io_timing = on to speed up disk reads',
        'Stale pg_statistic estimates fooled the planner; run ANALYZE transactions to refresh stats',
      ],
      answer: 3,
      why: 'The huge gap between estimated <code>rows=50</code> and actual <code>rows=500000</code> proves statistics are stale. Running <code>ANALYZE transactions</code> updates <code>pg_statistic</code> so the planner switches away from the slow index loop.',
    },
    {
      q: 'Even right after <code>ANALYZE</code>, <code>WHERE region = \'eu-west\' AND currency = \'EUR\'</code> estimates 4% (<code>0.2 × 0.2</code>) when 20% of rows actually match. What fixes this?',
      options: [
        'Lower default_statistics_target from 100 to 10 so single-column histograms merge automatically',
        'Convert both text columns to integers so B+Tree fanout eliminates multi-column drift',
        'Create extended statistics (dependencies, mcv) on both columns and run ANALYZE',
        'Disable enable_bitmapscan so PostgreSQL stops multiplying column selectivities with AND',
      ],
      answer: 2,
      why: 'Standard per-column statistics assume independence and multiply <code>0.2 × 0.2 = 0.04</code>. Creating <b>extended statistics</b> via <code>CREATE STATISTICS</code> and running <code>ANALYZE</code> stores joint selectivity across correlated columns.',
    },
    {
      q: 'On an NVMe SSD host with warm RAM cache, PostgreSQL still picks sequential scans for 3% filters because <code>random_page_cost</code> defaults to <code>4</code>. What is the safest tuning step?',
      options: [
        'Set random_page_cost = 0 and enable_seqscan = off globally so every query uses indexes',
        'Lower random_page_cost toward 1.1–1.5 and match effective_cache_size to OS plus PG cache',
        'Raise seq_page_cost to 10 so sequential table reads look slower than spinning disk seeks',
        'Disable autovacuum analyze so the planner keeps using earlier selective index plans',
      ],
      answer: 1,
      why: 'Default <code>random_page_cost = 4</code> assumes spinning disks. Lowering it toward <code>1.1–1.5</code> on NVMe SSDs unlocks selective index plans, while tuning too aggressively near <code>1.0</code> risks slow random reads on wide cold scans.',
    },
  ],
  steps: [
    {
      short: 'Planner',
      chapter: 'setup',
      title: 'The planner picks the cheapest path, not always an index',
      body: [
        'Meridian Pay runs SQL queries against an illustrative 100,000-row (1,000-page) <code>transactions</code> table. Before touching disk, the <span class="term">query planner</span> evaluates candidate access paths for a parsed query and picks the lowest estimated I/O and CPU cost.',
        'PostgreSQL 17.12 defaults <code>seq_page_cost</code> to <code>1</code>, <code>random_page_cost</code> to <code>4</code>, and <code>effective_cache_size</code> to <code>4 GiB</code>. Here Merchant <code>B</code> owns only 500 rows, so a B+Tree index scan wins in 12 buffers and 1 ms.',
      ],
      callout: {
        kind: 'insight',
        text: 'An index is one tool, never a rule. The optimizer skips an index whenever scanning the table directly costs less.',
      },
      metrics: { estRows: 500, actRows: 500, buffers: 12, execMs: 1 },
      scene: scene(
        {
          portal: portal({ sub: 'merchant B' }),
          planner: planner(),
          stats: stats({ sub: 'B = 500 rows' }),
          planZone: planZone('Candidate Plans', { sub: 'Index Scan wins' }),
          idxBox: box(622, 98, 'B+Tree Index Scan', {
            icon: 'search',
            tone: 'blue',
            sub: 'selective 0.5% match',
          }),
          costPanel: panel(622, 224, 'Cost Defaults (PG 17.12)', [
            '> seq_page_cost = 1',
            '> random_page_cost = 4',
            '  effective_cache_size = 4 GiB',
            '# picks lowest total cost plan',
          ]),
          heapZone: heapZone({ sub: '1,000 pages · page 2' }),
          heapLog: heapLog(BASE_KEYS, { cells: { 2: 'hot' } }),
        },
        {
          p2p: link('portal', 'planner', { label: 'SQL', fromSide: 'r', toSide: 'l' }),
          s2p: link('stats', 'planner', { label: 'stats', fromSide: 't', toSide: 'b', tone: 'blue' }),
          p2z: link('planner', 'planZone', { label: 'evaluate', fromSide: 'r', toSide: 'l', tone: 'blue' }),
          z2h: link('planZone', 'heapZone', { label: '12 bufs', fromSide: 'b', toSide: 't', tone: 'blue' }),
        },
        [
          { path: ['p2p', 'p2z', 'z2h'], kind: 'query', keys: ['B'], bounce: true, back: 'ack', rate: 1.2 },
          { path: ['s2p'], kind: 'meta', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'Seq scan',
      chapter: 'technique',
      title: 'Sequential scan beats an index on broad matches',
      body: [
        'Next, Merchant <code>A</code> opens the dashboard. Merchant <code>A</code> owns 80% of this illustrative table (80,000 of 100,000 rows), touching almost every 8 KiB heap page.',
        'Walking the B+Tree for 80,000 rows would read index pages plus bounce randomly across heap pages at <code>random_page_cost = 4</code>. Reading all 1,000 pages once sequentially at <code>seq_page_cost = 1</code> wins in 9 ms.',
      ],
      callout: {
        kind: 'tip',
        text: 'Seeing a sequential scan in a plan is healthy when a filter matches a large fraction of the table.',
      },
      changes: [
        '− B+Tree Index Scan & Cost Defaults (PG 17.12)',
        '+ Index Scan Skipped & Why Seq Scan beats Index',
        '~ Merchant Portal queries merchant A (80%)',
        '~ Query Planner skips index → Seq Scan',
        '~ Est rows 500 → 80,000',
        '~ Actual rows 500 → 80,000',
        '~ Buffers read 12 → 1000',
        '~ Execution time 1 → 9 ms',
      ],
      metrics: { estRows: 80000, actRows: 80000, buffers: 1000, execMs: 9 },
      scene: scene(
        {
          portal: portal({ sub: 'merchant A (80%)' }),
          planner: planner({ sub: 'picks Seq Scan' }),
          stats: stats({ sub: 'A = 80k (80%)' }),
          planZone: planZone('Candidate Plans', {
            tone: 'teal',
            sub: 'Seq Scan wins',
          }),
          idxSkipped: box(622, 98, 'Index Scan Skipped', {
            icon: 'search',
            tone: 'slate',
            state: 'dim',
            sub: 'too many random hops',
          }),
          seqPanel: panel(622, 224, 'Why Seq Scan beats Index', [
            '+ Seq Scan: 1,000 pages × 1',
            '! Index: 80k random heap hops',
            '  random_page_cost = 4 vs 1',
            '# 80% match → read heap once',
          ]),
          heapZone: heapZone({ tone: 'teal', sub: '1,000 seq pages' }),
          heapLog: heapLog(BASE_KEYS, {
            tone: 'teal',
            cells: { '0-1': 'hot', '3-5': 'hot' },
          }),
        },
        {
          p2p: link('portal', 'planner', { label: 'SQL', fromSide: 'r', toSide: 'l' }),
          s2p: link('stats', 'planner', { label: '80%', fromSide: 't', toSide: 'b', tone: 'blue' }),
          p2z: link('planner', 'planZone', { label: 'skip', fromSide: 'r', toSide: 'l', style: 'off' }),
          p2h: link('planner', 'heapZone', { label: 'seq scan', fromSide: 'r', fromShift: 14, toSide: 'l', mid: 0.78, labelAt: 0.72, tone: 'teal' }),
        },
        [
          { path: ['p2p', 'p2h'], kind: 'page', keys: ['A'], bounce: true, back: 'ack', rate: 1.4 },
          { path: ['s2p'], kind: 'meta', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'Bitmap scan',
      chapter: 'technique',
      title: 'Bitmap heap scan sorts page hops into disk order',
      body: [
        'What sits between 0.5% and 80%? Filtering <code>WHERE status = \'pending\'</code> matches 10% (10,000 rows), where a plain index scan still bounces randomly across pages.',
        'A <span class="term">bitmap heap scan</span> reads an index into an in-memory page bitmap first, then visits each matching heap page once in physical order.',
        'Collecting <code>(page, slot)</code> tuple IDs (TIDs) upfront drops this illustrative scan to 340 ordered buffer reads in 4 ms.',
      ],
      callout: {
        kind: 'insight',
        text: 'Bitmap heap scan bridges the 5–20% selectivity gap: index precision without repeated random heap page visits.',
      },
      changes: [
        '− Index Scan Skipped & Why Seq Scan beats Index',
        '+ 1. Bitmap Index Scan & 2. In-memory TID Bitmap',
        '~ Merchant Portal filters status = pending (10%)',
        '~ Query Planner chooses Bitmap Heap Scan',
        '~ Est rows 80,000 → 10,000',
        '~ Actual rows 80,000 → 10,000',
        '~ Buffers read 1000 → 340',
        '~ Execution time 9 → 4 ms',
      ],
      metrics: { estRows: 10000, actRows: 10000, buffers: 340, execMs: 4 },
      scene: scene(
        {
          portal: portal({ sub: 'pending (10%)' }),
          planner: planner({ sub: 'picks Bitmap Scan' }),
          stats: stats({ sub: 'pending = 10%' }),
          planZone: planZone('Bitmap Heap Scan', {
            tone: 'teal',
            sub: '2-phase scan',
          }),
          bitmapIdx: box(622, 98, '1. Bitmap Index Scan', {
            icon: 'layers',
            tone: 'teal',
            sub: 'set matching (page, slot) bits',
          }),
          bitmapPanel: panel(622, 224, '2. In-memory TID Bitmap', [
            '> page 0: [slot 4]  → bit 1',
            '  page 1: (none)    → bit 0',
            '> page 2, 4: slots  → bit 1',
            '# visits pages 0, 2, 4 in order',
          ]),
          heapZone: heapZone({ tone: 'teal', sub: '340 ordered pages' }),
          heapLog: heapLog(BASE_KEYS, {
            tone: 'teal',
            cells: { 0: 'hot', 2: 'hot', 4: 'hot' },
          }),
        },
        {
          p2p: link('portal', 'planner', { label: 'SQL', fromSide: 'r', toSide: 'l' }),
          s2p: link('stats', 'planner', { label: '10%', fromSide: 't', toSide: 'b', tone: 'blue' }),
          p2z: link('planner', 'planZone', { label: 'bitmap', fromSide: 'r', toSide: 'l', tone: 'teal' }),
          z2h: link('planZone', 'heapZone', { label: 'ordered 0,2,4', fromSide: 'b', toSide: 't', tone: 'teal' }),
        },
        [
          { path: ['p2p', 'p2z', 'z2h'], kind: 'query', keys: ['A', 'B'], bounce: true, back: 'ack', rate: 1.4 },
          { path: ['s2p'], kind: 'meta', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'Stats & MCVs',
      chapter: 'technique',
      title: 'ANALYZE builds histograms and MCVs to estimate cardinality',
      body: [
        'To pick the cheapest scan upfront, the planner estimates each step’s <span class="term">cardinality</span>: the expected row count returned by a filter or operator.',
        '<span class="term">ANALYZE</span> samples table pages into <code>pg_statistic</code> (exposed through <code>pg_stats</code>) to record Most Common Values, null fractions, and value histograms.',
        'By default, <code>default_statistics_target</code> is <code>100</code>, storing up to 100 MCVs and 100 equal-depth histogram buckets per column.',
      ],
      callout: {
        kind: 'tip',
        text: '<code>ANALYZE</code> only samples a fixed fraction of pages instead of scanning every row, keeping statistics collection fast.',
      },
      changes: [
        '− 1. Bitmap Index Scan & 2. In-memory TID Bitmap',
        '+ ANALYZE Job',
        '+ Most Common Values (MCVs) & Histogram & pg_stats',
        '~ Query Planner estimates cardinality',
        '~ pg_stats target = 100 (default)',
      ],
      metrics: { estRows: 10000, actRows: 10000, buffers: 340, execMs: 4 },
      scene: scene(
        {
          portal: portal({ sub: 'pending (10%)', state: 'dim' }),
          analyzeJob: analyzeJob(),
          planner: planner({ sub: 'est cardinality' }),
          stats: stats({
            sub: 'target = 100',
            tags: [tag('fresh pg_statistic', 'green')],
          }),
          planZone: planZone('pg_statistic', {
            tone: 'blue',
            sub: 'sampled by ANALYZE',
          }),
          mcvBox: box(622, 98, 'Most Common Values (MCVs)', {
            icon: 'table',
            tone: 'blue',
            sub: 'A: 80% · pending: 10% · null: 0%',
          }),
          histPanel: panel(622, 224, 'Histogram & pg_stats', [
            '> MCV: merchant A = 0.80, B = 0.005',
            '> MCV: status pending = 0.10',
            '  histogram: 100 equal-depth bins',
            '# default_statistics_target = 100',
          ]),
          heapZone: heapZone({ sub: 'sampled pages' }),
          heapLog: heapLog(BASE_KEYS, { cells: { 0: 'hot', 2: 'hot', 5: 'hot' } }),
        },
        {
          p2p: link('portal', 'planner', { label: 'SQL', fromSide: 'r', toSide: 'l', style: 'dashed' }),
          a2s: link('analyzeJob', 'stats', { label: 'write stats', fromSide: 'r', toSide: 'l', tone: 'teal' }),
          h2a: link('heapZone', 'analyzeJob', { label: 'sample', fromSide: 'l', toSide: 'r', tone: 'teal' }),
          s2p: link('stats', 'planner', { label: 'cardinality', fromSide: 't', toSide: 'b', tone: 'blue' }),
          p2z: link('planner', 'planZone', { label: 'lookup', fromSide: 'r', toSide: 'l', tone: 'blue' }),
        },
        [
          { path: ['h2a', 'a2s', 's2p'], kind: 'meta', rate: 1.2 },
          { path: ['p2p', 'p2z'], kind: 'query', bounce: true, back: 'ack', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Stale stats',
      chapter: 'problem',
      title: 'Stale statistics send a 500k-row query down an index loop',
      body: [
        'Settlement bulk-inserts 500,000 rows for new Merchant <code>F</code> into <code>transactions</code>, growing the illustrative table to 6,000 pages. Background autovacuum (<code>autovacuum_analyze_threshold = 50</code>, <code>autovacuum_analyze_scale_factor = 0.1</code>, waking each <code>autovacuum_naptime = 60 s</code>) has not analyzed the batch yet.',
        'Merchant Portal queries <code>WHERE merchant_id = 6</code>. Because <code>pg_stats</code> still says Merchant <code>F</code> has 50 rows, the planner picks a random B+Tree index scan that thrashes 48,000 buffers in 620 ms.',
      ],
      callout: {
        kind: 'warn',
        text: 'Bulk loads often need an immediate manual <code>ANALYZE</code> because autovacuum waits for its naptime and row scale factor.',
      },
      changes: [
        '− ANALYZE Job, Most Common Values (MCVs) & Histogram & pg_stats',
        '+ Settlement (bulk-inserts 500k F rows)',
        '+ Index Scan (Wrong Plan) & Why the planner got fooled',
        '~ pg_stats stale (F = 50 rows)',
        '~ Est rows 10,000 → 50',
        '~ Actual rows 10,000 → 500,000',
        '~ Buffers read 340 → 48,000',
        '~ Execution time 4 → 620 ms',
      ],
      metrics: {
        estRows: 50,
        actRows: { v: 500000, tone: 'bad' },
        buffers: { v: 48000, tone: 'bad' },
        execMs: { v: 620, tone: 'bad' },
      },
      scene: scene(
        {
          portal: portal({
            sub: 'merchant F (500k)',
            tags: [tag('620 ms slow', 'red')],
          }),
          settlement: settlement({ sub: 'bulk load 500k F' }),
          planner: planner({
            state: 'hot',
            sub: 'thinks F = 50',
            tags: [tag('wrong plan', 'red')],
          }),
          stats: stats({
            tone: 'red',
            state: 'hot',
            sub: 'stale: F = 50',
            tags: [tag('out of date', 'red')],
          }),
          planZone: planZone('Chosen Plan · Index', {
            tone: 'red',
            sub: 'est=50 vs 500k',
          }),
          badIdxBox: box(622, 98, 'Index Scan (Wrong Plan)', {
            icon: 'search',
            tone: 'red',
            state: 'hot',
            sub: '500,000 random heap hops',
          }),
          cliffPanel: panel(622, 224, 'Why the planner got fooled', [
            '! pg_stats still says F = 50',
            '! picks Index Scan for 50 rows',
            '! hits 500,000 rows randomly',
            '# autovacuum analyze pending',
          ]),
          heapZone: heapZone({ tone: 'red', sub: '6k pgs · 48k bufs' }),
          heapLog: heapLog(BULK_KEYS, {
            tone: 'red',
            cells: { '0-5': 'hot' },
            sub: '500,000 new F rows',
          }),
        },
        {
          p2p: link('portal', 'planner', { label: 'F SQL', fromSide: 'r', toSide: 'l', tone: 'red' }),
          w2h: link('settlement', 'heapZone', { label: '+500k F', fromSide: 'r', toSide: 'l', tone: 'green' }),
          s2p: link('stats', 'planner', { label: 'stale 50', fromSide: 't', toSide: 'b', tone: 'red' }),
          p2z: link('planner', 'planZone', { label: 'loop', fromSide: 'r', toSide: 'l', tone: 'red' }),
          z2h: link('planZone', 'heapZone', { label: '48k random', fromSide: 'b', toSide: 't', tone: 'red' }),
        },
        [
          { path: ['p2p', 'p2z', 'z2h'], kind: 'page', keys: ['F'], bounce: true, back: 'fail', rate: 2.2 },
          { path: ['w2h'], kind: 'record', keys: ['F'], rate: 1.0 },
        ],
      ),
    },
    {
      short: 'EXPLAIN',
      chapter: 'solution',
      title: 'EXPLAIN ANALYZE exposes stale plan lies and buffer reads',
      body: [
        '<span class="term">EXPLAIN ANALYZE</span> actually executes the query and prints estimated rows alongside measured runtime and actual row counts.',
        'Add <code>BUFFERS</code> to inspect <code>Buffers: shared hit=... read=...</code>, and spot <code>rows=50</code> colliding with <code>actual ... rows=500000</code>. Repeated random hops inflate buffer hits alongside disk reads. Turning on <code>track_io_timing</code> (which defaults to <code>off</code>) separates disk wait time from CPU.',
      ],
      callout: {
        kind: 'tip',
        text: 'Plain <code>EXPLAIN</code> never executes the SQL and only shows guesses. Always check <code>EXPLAIN (ANALYZE, BUFFERS)</code> when debugging slow queries.',
      },
      changes: [
        '− Settlement, Index Scan (Wrong Plan) & Why the planner got fooled',
        '+ 10,000× Estimate Error & Plan Output (illustrative)',
        '~ Merchant Portal runs EXPLAIN (ANALYZE, BUFFERS)',
      ],
      metrics: {
        estRows: 50,
        actRows: { v: 500000, tone: 'bad' },
        buffers: { v: 48000, tone: 'bad' },
        execMs: { v: 620, tone: 'bad' },
      },
      scene: scene(
        {
          portal: portal({ sub: 'EXPLAIN ANALYZE' }),
          planner: planner({
            state: 'hot',
            sub: 'est rows = 50',
          }),
          stats: stats({
            tone: 'red',
            sub: 'stale: F = 50',
          }),
          planZone: planZone('EXPLAIN (ANALYZE)', {
            tone: 'amber',
            sub: '10,000× error',
          }),
          alertBox: box(622, 98, '10,000× Estimate Error', {
            icon: 'bell',
            tone: 'pink',
            sub: 'est 50 vs actual 500,000',
          }),
          explainPanel: panel(622, 224, 'Plan Output (illustrative)', [
            '  Index Scan on transactions',
            '! (cost=... rows=50)',
            '! (actual time=... rows=500000)',
            '! Buffers: hit=43200 read=4800',
          ]),
          heapZone: heapZone({ tone: 'red', sub: '43.2k hit + 4.8k read' }),
          heapLog: heapLog(BULK_KEYS, {
            tone: 'red',
            cells: { '0-5': 'hot' },
          }),
        },
        {
          p2p: link('portal', 'planner', { label: 'EXPLAIN', fromSide: 'r', toSide: 'l', tone: 'amber' }),
          s2p: link('stats', 'planner', { label: 'stale 50', fromSide: 't', toSide: 'b', tone: 'red' }),
          p2z: link('planner', 'planZone', { label: 'inspect', fromSide: 'r', toSide: 'l', tone: 'amber' }),
          z2h: link('planZone', 'heapZone', { label: 'measures', fromSide: 'b', toSide: 't', tone: 'red' }),
        },
        [
          { path: ['p2p', 'p2z', 'z2h'], kind: 'query', keys: ['F'], bounce: true, back: 'fail', rate: 1.6 },
        ],
      ),
    },
    {
      short: 'Fresh stats',
      chapter: 'solution',
      title: 'Run ANALYZE and the planner flips to a fast scan',
      body: [
        'Running <code>ANALYZE transactions;</code> refreshes <code>pg_statistic</code> and <code>pg_stats</code> immediately. Now the planner knows Merchant <code>F</code> owns 500,000 of 600,000 rows (83%).',
        'With accurate row counts, it abandons the random index loop and picks a Sequential Scan across all 6,000 contiguous heap pages. Illustrative execution time drops from 620 ms to 48 ms.',
      ],
      callout: {
        kind: 'insight',
        text: 'For fast-growing tables, lower per-table <code>autovacuum_analyze_scale_factor</code> (e.g., to <code>0.01</code>) so stats stay current automatically.',
      },
      changes: [
        '− 10,000× Estimate Error & Plan Output (illustrative)',
        '+ ANALYZE Job',
        '+ Sequential Scan & Updated EXPLAIN Output',
        '~ pg_stats refreshed (F = 500,000 rows)',
        '~ Est rows 50 → 500,000',
        '~ Buffers read 48,000 → 6,000',
        '~ Execution time 620 → 48 ms',
      ],
      metrics: {
        estRows: 500000,
        actRows: 500000,
        buffers: { v: 6000, tone: 'good' },
        execMs: { v: 48, tone: 'good' },
      },
      scene: scene(
        {
          portal: portal({ sub: 'merchant F (500k)' }),
          analyzeJob: analyzeJob({ sub: 'ANALYZE table;' }),
          planner: planner({ sub: 'flips to Seq Scan' }),
          stats: stats({
            sub: 'fresh: F = 500k',
            tags: [tag('accurate', 'green')],
          }),
          planZone: planZone('Seq Scan · Fixed', {
            tone: 'teal',
            sub: 'est=500k · act=500k',
          }),
          seqFixedBox: box(622, 98, 'Sequential Scan', {
            icon: 'table',
            tone: 'teal',
            sub: 'reads 6,000 heap pages once',
          }),
          fixedPanel: panel(622, 224, 'Updated EXPLAIN Output', [
            '+ Seq Scan on transactions',
            '+ (cost=... rows=500000)',
            '+ (actual ... rows=500000)',
            '+ Buffers: hit=600 read=5400',
          ]),
          heapZone: heapZone({ tone: 'teal', sub: '6k pages · 48 ms' }),
          heapLog: heapLog(BULK_KEYS, {
            tone: 'teal',
            cells: { '0-5': 'hot' },
          }),
        },
        {
          p2p: link('portal', 'planner', { label: 'F SQL', fromSide: 'r', toSide: 'l' }),
          a2s: link('analyzeJob', 'stats', { label: 'ANALYZE', fromSide: 'r', toSide: 'l', tone: 'teal' }),
          s2p: link('stats', 'planner', { label: '500k (83%)', fromSide: 't', toSide: 'b', tone: 'blue' }),
          p2z: link('planner', 'planZone', { label: 'seq scan', fromSide: 'r', toSide: 'l', tone: 'teal' }),
          z2h: link('planZone', 'heapZone', { label: '6,000 bufs', fromSide: 'b', toSide: 't', tone: 'teal' }),
        },
        [
          { path: ['p2p', 'p2z', 'z2h'], kind: 'page', keys: ['F'], bounce: true, back: 'ack', rate: 1.5 },
          { path: ['a2s', 's2p'], kind: 'meta', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Correlated',
      chapter: 'problem',
      title: 'Correlated columns break estimates even with fresh stats',
      body: [
        'Fresh single-column stats still fail on correlated columns. Merchant Portal runs <code>WHERE region = \'eu-west\' AND currency = \'EUR\'</code>.',
        'In this illustrative table, 20% of rows are <code>eu-west</code> (120,000 rows) and all of them use <code>EUR</code> (also 20%). Assuming column independence, the planner multiplies <code>0.2 × 0.2 = 0.04</code> (24,000 rows), picking a slow 18,000-buffer index scan in 240 ms.',
      ],
      callout: {
        kind: 'warn',
        text: 'Single-column histograms and MCVs know nothing about how two columns correlate with each other.',
      },
      changes: [
        '− ANALYZE Job, Sequential Scan & Updated EXPLAIN Output',
        '+ eu-west ⇔ EUR Correlated & Independence Assumption Error',
        '~ Merchant Portal filters region AND currency',
        '~ pg_stats single-column only',
        '~ Est rows 500,000 → 24,000',
        '~ Actual rows 500,000 → 120,000',
        '~ Buffers read 6,000 → 18,000',
        '~ Execution time 48 → 240 ms',
      ],
      metrics: {
        estRows: 24000,
        actRows: { v: 120000, tone: 'bad' },
        buffers: { v: 18000, tone: 'bad' },
        execMs: { v: 240, tone: 'bad' },
      },
      scene: scene(
        {
          portal: portal({ sub: 'eu-west + EUR' }),
          planner: planner({
            state: 'hot',
            sub: '0.2 × 0.2 = 4%',
            tags: [tag('5× underestimate', 'red')],
          }),
          stats: stats({
            tone: 'amber',
            sub: '1-col stats only',
          }),
          planZone: planZone('Independence Trap', {
            tone: 'amber',
            sub: 'est=24k vs 120k',
          }),
          corrBox: box(622, 98, 'eu-west ⇔ EUR Correlated', {
            icon: 'shield',
            tone: 'amber',
            sub: 'both match 20% together',
          }),
          corrPanel: panel(622, 224, 'Independence Assumption Error', [
            '  region = eu-west → 20% (120k)',
            '  currency = EUR   → 20% (120k)',
            '! 0.2 × 0.2 = 0.04 (est 24k)',
            '! picks slow random Index Scan',
          ]),
          heapZone: heapZone({ tone: 'red', sub: '18k bufs · 240 ms' }),
          heapLog: heapLog(MIX_KEYS, {
            tone: 'red',
            cells: { 1: 'hot', 4: 'hot' },
          }),
        },
        {
          p2p: link('portal', 'planner', { label: 'AND SQL', fromSide: 'r', toSide: 'l', tone: 'amber' }),
          s2p: link('stats', 'planner', { label: '0.2 × 0.2', fromSide: 't', toSide: 'b', tone: 'amber' }),
          p2z: link('planner', 'planZone', { label: 'est 4%', fromSide: 'r', toSide: 'l', tone: 'amber' }),
          z2h: link('planZone', 'heapZone', { label: '18k bufs', fromSide: 'b', toSide: 't', tone: 'red' }),
        },
        [
          { path: ['p2p', 'p2z', 'z2h'], kind: 'page', keys: ['B'], bounce: true, back: 'fail', rate: 1.8 },
          { path: ['s2p'], kind: 'meta', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Ext stats',
      chapter: 'solution',
      title: 'Extended statistics fix correlated column estimates',
      body: [
        'PostgreSQL <span class="term">extended statistics</span> record multi-column correlations, functional dependencies, and joint MCVs via <code>CREATE STATISTICS</code> so the planner stops assuming column independence.',
        'Run <code>CREATE STATISTICS s_reg_cur (dependencies, mcv) ON region, currency FROM transactions;</code> followed by <code>ANALYZE transactions;</code>.',
        'The planner now estimates 120,000 rows (20%), switching to an ordered Bitmap Heap Scan in 3,200 buffers and 28 ms.',
      ],
      callout: {
        kind: 'tip',
        text: '<code>CREATE STATISTICS</code> defines the metadata only; you must run <code>ANALYZE</code> afterward to populate it.',
      },
      changes: [
        '− eu-west ⇔ EUR Correlated & Independence Assumption Error',
        '+ ANALYZE Job',
        '+ Bitmap Heap Scan & CREATE STATISTICS',
        '~ pg_stats adds joint multi-column MCVs',
        '~ Est rows 24,000 → 120,000',
        '~ Buffers read 18,000 → 3,200',
        '~ Execution time 240 → 28 ms',
      ],
      metrics: {
        estRows: 120000,
        actRows: 120000,
        buffers: { v: 3200, tone: 'good' },
        execMs: { v: 28, tone: 'good' },
      },
      scene: scene(
        {
          portal: portal({ sub: 'eu-west + EUR' }),
          analyzeJob: analyzeJob({ sub: 'fills ext stats' }),
          planner: planner({ sub: 'est 120k (20%)' }),
          stats: stats({
            sub: 'single + joint MCVs',
            tags: [tag('joint selectivity', 'green')],
          }),
          planZone: planZone('Extended Statistics', {
            tone: 'teal',
            sub: 'joint MCVs fixed',
          }),
          extBox: box(622, 98, 'Bitmap Heap Scan', {
            icon: 'layers',
            tone: 'teal',
            sub: 'ordered 3,200 buffer reads',
          }),
          extPanel: panel(622, 224, 'CREATE STATISTICS', [
            '> CREATE STATISTICS s_reg_cur',
            '>   (dependencies, mcv)',
            '>   ON region, currency ...;',
            '+ ANALYZE → est 120k, 28 ms',
          ]),
          heapZone: heapZone({ tone: 'teal', sub: '3,200 bufs · 28 ms' }),
          heapLog: heapLog(MIX_KEYS, {
            tone: 'teal',
            cells: { 1: 'hot', 4: 'hot' },
          }),
        },
        {
          p2p: link('portal', 'planner', { label: 'AND SQL', fromSide: 'r', toSide: 'l' }),
          a2s: link('analyzeJob', 'stats', { label: 'ANALYZE', fromSide: 'r', toSide: 'l', tone: 'teal' }),
          s2p: link('stats', 'planner', { label: 'joint 20%', fromSide: 't', toSide: 'b', tone: 'blue' }),
          p2z: link('planner', 'planZone', { label: 'bitmap', fromSide: 'r', toSide: 'l', tone: 'teal' }),
          z2h: link('planZone', 'heapZone', { label: '3,200 bufs', fromSide: 'b', toSide: 't', tone: 'teal' }),
        },
        [
          { path: ['p2p', 'p2z', 'z2h'], kind: 'query', keys: ['B'], bounce: true, back: 'ack', rate: 1.5 },
          { path: ['a2s', 's2p'], kind: 'meta', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'SSD tuning',
      chapter: 'tradeoff',
      title: 'Tuning random_page_cost for NVMe SSDs vs wide scans',
      body: [
        'Even with perfect stats, PostgreSQL’s default <code>random_page_cost = 4</code> assumes spinning hard disks. On fast NVMe SSDs with warm RAM caches, that 4:1 penalty can over-bias toward sequential scans on selective 3% filters (18,000 rows).',
        'Lowering <code>random_page_cost</code> toward <code>1.1–1.5</code> (and matching <code>effective_cache_size</code> to OS cache plus <code>shared_buffers</code>) unlocks index plans in 1,800 buffers and 14 ms. Pushing it too low risks hurting wide cold scans.',
      ],
      callout: {
        kind: 'warn',
        text: 'Never tune <code>random_page_cost</code> in isolation before fixing stale or correlated stats, and avoid flipping <code>enable_seqscan = off</code> in production.',
      },
      changes: [
        '− ANALYZE Job, Bitmap Heap Scan & CREATE STATISTICS',
        '+ NVMe Storage, Index / Bitmap Plan & Planner Cost Knobs (PG 17.12)',
        '~ Merchant Portal runs 3% filter on SSD',
        '~ Query Planner sets random_page_cost = 1.2',
        '~ Est rows 120,000 → 18,000',
        '~ Actual rows 120,000 → 18,000',
        '~ Buffers read 3,200 → 1,800',
        '~ Execution time 28 → 14 ms',
      ],
      metrics: {
        estRows: 18000,
        actRows: 18000,
        buffers: { v: 1800, tone: 'good' },
        execMs: { v: 14, tone: 'good' },
      },
      scene: ssdScene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Cost-based planning, stats, and EXPLAIN summed up',
      body: [
        `<ul class="takeaways">
          <li>The <b>query planner</b> compares I/O costs: sequential scans win on broad filters, while <b>bitmap heap scans</b> read mid-size matches in disk order.</li>
          <li><b>ANALYZE</b> samples pages into <code>pg_statistic</code> (<code>pg_stats</code>) with MCVs and histograms (<code>default_statistics_target = 100</code>) to estimate <b>cardinality</b>.</li>
          <li>Stale stats fool the planner into bad loops; <b>EXPLAIN ANALYZE</b> with <code>BUFFERS</code> reveals row mismatches and heavy I/O reads immediately.</li>
          <li><b>Extended statistics</b> (<code>CREATE STATISTICS ... (dependencies, mcv)</code> plus <code>ANALYZE</code>) capture correlated multi-column filters accurately.</li>
          <li>On NVMe SSDs, lowering <code>random_page_cost</code> from <code>4</code> toward <code>1.1–1.5</code> unlocks index plans while avoiding over-aggressive wide-scan regressions.</li>
        </ul>`,
      ],
      callout: {
        kind: 'next',
        text: 'Next up: <b>Join Algorithms, Sorting &amp; Parallel Queries</b>. How Nested Loop, Hash, and Merge joins combine tables and what happens when memory spills to disk.',
      },
      metrics: {
        estRows: 18000,
        actRows: 18000,
        buffers: { v: 1800, tone: 'good' },
        execMs: { v: 14, tone: 'good' },
      },
      scene: ssdScene,
    },
  ],
};
