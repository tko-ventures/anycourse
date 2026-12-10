import { box, log, zone, panel, link, tag, mark, scene } from '../../../engine/kit.js';

// Shared Meridian Pay cast (icons & tones fixed per notes/databases/plan.md).
const checkout = (o = {}) =>
  box(78, 92, 'Checkout', { icon: 'card', tone: 'orange', sub: 'point ops', ...o });

const analytics = (o = {}) =>
  box(78, 344, 'Reporting BI', { icon: 'chart', tone: 'violet', sub: 'annual SUM', ...o });

const oltp = (o = {}) =>
  box(306, 92, 'PostgreSQL 17', { icon: 'db', tone: 'violet', sub: 'OLTP row store', ...o });

const pool = (o = {}) =>
  box(306, 248, 'shared_buffers', { icon: 'layers', tone: 'teal', sub: '128 MiB default', ...o });

const olap = (o = {}) =>
  box(306, 344, 'Column Engine', { icon: 'db', tone: 'violet', sub: 'Parquet / DuckDB', ...o });

const cdc = (o = {}) =>
  box(306, 218, 'Logical CDC', { icon: 'file', tone: 'orange', sub: 'wal_level = logical', ...o });

const rowZone = (o = {}) =>
  zone(626, 248, 324, 424, '8 KiB Heap Pages', {
    tone: 'slate',
    sub: 'block_size = 8192 B',
    ...o,
  });

const colZone = (title = 'Parquet / Columnar', o = {}) =>
  zone(626, 248, 324, 432, title, {
    tone: 'blue',
    sub: 'Row Group 0',
    ...o,
  });

const rowHeap = (o = {}) =>
  log(626, 138, 'Packed row tuples', {
    labelAt: 'top',
    sub: 'each tuple packs 25 columns',
    slots: 6,
    to: 6,
    keys: 'ABCDEF',
    offsets: false,
    tone: 'teal',
    ...o,
  });

const colAmount = (o = {}) =>
  log(634, 96, 'amount_cents', {
    slots: 4,
    to: 4,
    keys: ['50', '82', '15', '90'],
    offsets: false,
    tone: 'teal',
    badge: { text: 'read', tone: 'green' },
    ...o,
  });

const colCurrency = (o = {}) =>
  log(634, 148, 'currency', {
    slots: 4,
    to: 4,
    keys: ['US', 'US', 'EU', 'US'],
    offsets: false,
    tone: 'blue',
    badge: { text: 'read', tone: 'green' },
    ...o,
  });

const colMerchant = (o = {}) =>
  log(634, 200, 'merchant_id', {
    slots: 4,
    to: 4,
    keys: ['A', 'A', 'B', 'C'],
    offsets: false,
    state: 'dim',
    tone: 'slate',
    badge: { text: 'skip', tone: 'slate' },
    ...o,
  });

const colPayload = (o = {}) =>
  log(634, 252, 'extra (22)', {
    slots: 4,
    to: 4,
    offsets: false,
    state: 'dim',
    tone: 'slate',
    badge: { text: 'skip', tone: 'slate' },
    ...o,
  });

// Common links.
const c2db = (o = {}) =>
  link('checkout', 'oltp', { label: 'SELECT A', fromSide: 'r', toSide: 'l', mid: 0.5, ...o });

const a2db = (o = {}) =>
  link('analytics', 'oltp', {
    label: 'GROUP BY',
    fromSide: 'r',
    toSide: 'l',
    toShift: 14,
    mid: 0.34,
    labelAt: 0.36,
    tone: 'amber',
    ...o,
  });

const db2pool = (o = {}) =>
  link('oltp', 'pool', { label: '99% hit', fromSide: 'b', toSide: 't', heads: 'both', tone: 'teal', ...o });

const pool2row = (o = {}) =>
  link('pool', 'rowZone', { label: '1% miss', fromSide: 'r', toSide: 'l', mid: 0.5, tone: 'slate', ...o });

const a2olap = (o = {}) =>
  link('analytics', 'olap', { label: 'GROUP BY', fromSide: 'r', toSide: 'l', mid: 0.5, tone: 'violet', ...o });

const olap2col = (o = {}) =>
  link('olap', 'colZone', { label: 'scan', fromSide: 'r', toSide: 'l', mid: 0.5, tone: 'blue', ...o });

const db2cdc = (o = {}) =>
  link('oltp', 'cdc', { label: 'pg_wal', fromSide: 'b', toSide: 't', tone: 'orange', ...o });

const cdc2olap = (o = {}) =>
  link('cdc', 'olap', { label: 'batch', fromSide: 'b', toSide: 't', tone: 'blue', ...o });

const isolatedScene = scene(
  {
    checkout: checkout({ y: 78, sub: 'sub-ms reads' }),
    oltp: oltp({ y: 78, sub: '99% shared_buffers', load: 0.24 }),
    cdc: cdc({ y: 214 }),
    analytics: analytics({ y: 356, sub: 'billions of rows' }),
    olap: olap({ y: 356, sub: 'DuckDB / ClickHouse', load: 0.28, tags: [tag('45 ms OLAP', 'blue')] }),
    colZone: colZone('Parquet / Columnar', { sub: 'CDC synced' }),
    colAmount: colAmount(),
    colCurrency: colCurrency(),
    colMerchant: colMerchant(),
    colPayload: colPayload(),
    htapPanel: panel(
      626,
      368,
      'Isolated OLTP + OLAP pipeline',
      [
        '+ OLTP: shared_buffers stays at 99%',
        '+ CDC:  wal_level = logical streams',
        '+ OLAP: scans 8 MiB compressed cols',
        '+ Zero scan thrashing on checkout',
      ],
      { w: 296 },
    ),
  },
  {
    c2db: c2db({ label: 'point' }),
    db2cdc: db2cdc(),
    cdc2olap: cdc2olap(),
    a2olap: a2olap({ label: 'OLAP SQL' }),
    olap2col: olap2col({ label: '8 MiB', tone: 'teal' }),
  },
  [
    { path: ['c2db'], kind: 'sql', keys: ['A', 'B'], bounce: true, back: 'ack', rate: 1.5 },
    { path: ['db2cdc', 'cdc2olap'], kind: 'record', keys: ['A', 'B', 'C'], rate: 1.0 },
    { path: ['a2olap', 'olap2col'], kind: 'query', bounce: true, back: 'ack', rate: 1.0 },
  ],
);

export default {
  id: 'olap-columnar',
  title: 'OLTP vs OLAP & Columnar Storage',
  summary: 'Why row-store scans thrash OLTP buffers and how columnar blocks, zone maps, and vector CPUs speed analytics.',
  minutes: 10,
  level: 'intermediate',
  metrics: [
    { key: 'scanMb', label: 'Bytes scanned', unit: 'MiB', better: 'lower' },
    { key: 'ratio', label: 'Compression', unit: '×', better: 'higher' },
    { key: 'queryMs', label: 'Query time', unit: 'ms', better: 'lower' },
    { key: 'oltpHit', label: 'OLTP cache hit', unit: '%', better: 'higher' },
  ],
  legend: [
    ['sql', 'OLTP query / write'],
    ['query', 'analytical scan'],
    ['page', '8 KiB page I/O'],
    ['record', 'CDC row change'],
    ['ack', 'result / hit'],
    ['fail', 'slow / thrashing'],
  ],
  goals: [
    { text: 'Why OLAP scans thrash OLTP buffer pools in row storage', step: 2 },
    { text: 'How columnar storage skips unused columns on disk', step: 3 },
    { text: 'Why identical column types compress with dictionary, RLE, and delta encoding', step: 4 },
    { text: 'How zone maps prune whole row groups before reading bytes', step: 5 },
    { text: 'How vectorized execution speeds CPU cache loops', step: 6 },
    { text: 'How logical CDC isolates live OLTP from analytical scans', step: 9 },
  ],
  quiz: [
    {
      q: 'Reporting runs an annual <code>SUM(amount_cents) GROUP BY currency</code> scan on Meridian Pay’s 25-column PostgreSQL table. Why does live Checkout latency spike at the same time?',
      options: [
        'PostgreSQL converts 8 KiB heap pages into column blocks during GROUP BY',
        'Row storage reads all 25 columns per tuple, saturating I/O and evicting hot OLTP cache',
        'Aggregate queries lock every row in shared_buffers with exclusive write locks',
        'PostgreSQL disables dictionary encoding whenever two columns are summed together',
      ],
      answer: 1,
      why: 'In a row store, all 25 columns of a row live side by side inside each 8 KiB heap page. Reading 2 columns pulls every column off disk, saturating I/O and sweeping hot merchant pages from cache and <code>shared_buffers</code>.',
    },
    {
      q: 'Why do Parquet and DuckDB commonly achieve 5× to 10× higher compression on <code>currency</code> and <code>created_at</code> columns than row-oriented heap pages?',
      options: [
        'Columnar engines pack 64 MiB blocks instead of 8 KiB pages so gzip finds more matches',
        'Row stores refuse to compress pages unless wal_level is set to logical',
        'Contiguous values share one data type, unlocking dictionary, RLE, and delta codes',
        'Columnar files drop duplicate merchant records automatically during ingestion',
      ],
      answer: 2,
      why: 'Bigger blocks alone cannot overcome mixed field boundaries inside row tuples. Grouping identical column types lets encoders apply dictionary codes, run-length encoding on repeats, and small deltas on timestamps.',
    },
    {
      q: 'A Parquet file holds 5 row groups of 1 million transactions sorted by <code>amount_cents</code>. How does a <code>WHERE amount_cents &gt; 500000</code> query avoid reading 4 of those row groups?',
      options: [
        'Each block header stores min and max zone maps, so groups with max below 500,000 skip',
        'The engine builds a secondary B+Tree across every compressed column file at query time',
        'Vectorized CPU loops decompress every row group first and discard rows in L1 cache',
        'Late materialization deletes non-matching row groups from disk before scanning starts',
      ],
      answer: 0,
      why: 'A <b>zone map</b> records minimum and maximum values per column block. Whenever a row group’s maximum falls below 500,000, the engine skips reading or decompressing that group completely.',
    },
    {
      q: 'An engineer proposes moving Meridian Pay’s live Checkout point updates (<code>UPDATE balance WHERE merchant_id = \'A\'</code>) directly onto a Parquet/ClickHouse columnar table. What fails first?',
      options: [
        'Columnar storage cannot evaluate equality filters on single-character keys',
        'Zone maps force point updates to lock every active analytical dashboard query',
        'Vectorized execution only supports SELECT queries and rejects integer arithmetic',
        'A single-row write touches every column block and rewrites compressed row groups',
      ],
      answer: 3,
      why: 'Updating one row in columnar storage scatters I/O across dozens of separate column blocks and forces immutable compressed row groups to be rewritten, destroying point-write throughput.',
    },
    {
      q: 'How should Meridian Pay serve sub-10 ms live checkouts alongside fast multi-billion-row fraud and revenue queries?',
      options: [
        'Keep one shared PostgreSQL primary and raise shared_buffers to cache the entire history',
        'Switch PostgreSQL wal_level from logical to minimal so scans bypass the buffer pool',
        'Stream committed changes via logical CDC from PostgreSQL into an isolated columnar store',
        'Store every table exclusively in Parquet files and run Checkout inside DuckDB',
      ],
      answer: 2,
      why: 'Enabling <code>wal_level = logical</code> (or an outbox CDC stream) pushes committed changes to Parquet, DuckDB, or ClickHouse in seconds. OLTP keeps hot 8 KiB rows in <code>shared_buffers</code> while OLAP scans compressed columns.',
    },
  ],
  steps: [
    {
      short: 'OLTP heap',
      chapter: 'setup',
      title: 'Row-store baseline serves live checkouts from RAM',
      body: [
        'Meridian Pay runs live checkouts and balance reads on PostgreSQL 17.12. <span class="term">OLTP</span> (online transaction processing) handles short, concurrent point reads and writes like live checkouts and balance checks.',
        'PostgreSQL packs all 25 columns of each transaction tuple inside fixed 8 KiB heap pages (<code>block_size</code> defaults to <code>8192</code> bytes).',
        'Hot merchant pages stay pinned in <code>shared_buffers</code> (default <code>128 MiB</code>, scaled up on production hosts), keeping OLTP cache hit at 99%.',
      ],
      callout: {
        kind: 'insight',
        text: 'Row storage shines for OLTP: fetching or updating one merchant row touches a single 8 KiB heap page.',
      },
      metrics: { scanMb: null, ratio: 1, queryMs: null, oltpHit: { v: 99, tone: 'good' } },
      scene: scene(
        {
          checkout: checkout(),
          oltp: oltp(),
          pool: pool({ sub: '99% hot in RAM', load: 0.25, tags: [tag('128 MiB default', 'teal')] }),
          rowZone: rowZone(),
          rowHeap: rowHeap(),
          rowPanel: panel(
            626,
            326,
            'Row layout (25 cols per tuple)',
            [
              '> Tuple A: [id|A|USD|500|...21 cols]',
              '  Tuple B: [id|B|EUR|820|...21 cols]',
              '+ Point lookup reads 1 hot 8 KiB page',
              '+ Hot merchant working set fits in RAM',
            ],
            { w: 296 },
          ),
        },
        {
          c2db: c2db(),
          db2pool: db2pool(),
          pool2row: pool2row(),
        },
        [
          { path: ['c2db', 'db2pool'], kind: 'sql', keys: ['A', 'B'], bounce: true, back: 'ack', rate: 1.5 },
          { path: ['pool2row'], kind: 'page', rate: 0.3 },
        ],
      ),
    },
    {
      short: 'Annual scan',
      chapter: 'problem',
      title: 'Annual OLAP scan thrashes OLTP buffer pool',
      body: [
        '<span class="term">OLAP</span> (online analytical processing) runs wide scans and aggregations across deep history, like Reporting’s annual <code>SELECT currency, SUM(amount_cents) FROM transactions GROUP BY currency</code>.',
        'Because row storage packs all 25 columns together in every 8 KiB page, PostgreSQL reads 4,000 MiB (illustrative) off disk just for two columns.',
        'Heavy scans and wide joins sweep hot merchant pages from the OS page cache and <code>shared_buffers</code>, saturating disk I/O. OLTP cache hit drops to 48% while the query takes 8,400 ms (illustrative).',
      ],
      callout: {
        kind: 'warn',
        text: 'Even when a query only reads 2 of 25 columns, a row store must pull every byte of every tuple off disk.',
      },
      changes: [
        '+ Reporting BI running annual GROUP BY',
        '~ shared_buffers overloaded and evicting hot rows',
        '~ Bytes scanned → 4,000 MiB',
        '~ Query time → 8,400 ms',
        '~ OLTP cache hit 99 → 48%',
      ],
      metrics: {
        scanMb: { v: 4000, tone: 'bad' },
        ratio: 1,
        queryMs: { v: 8400, tone: 'bad' },
        oltpHit: { v: 48, tone: 'bad' },
      },
      scene: scene(
        {
          checkout: checkout({ sub: 'slow reads' }),
          analytics: analytics({ tags: [tag('25-col scan', 'amber')] }),
          oltp: oltp({ sub: 'I/O saturated', state: 'hot', load: 0.94 }),
          pool: pool({
            sub: '48% hit · thrashing!',
            state: 'hot',
            load: 0.98,
            tags: [tag('evicting hot A–F', 'red')],
          }),
          rowZone: rowZone({ sub: '25 cols / tuple' }),
          rowHeap: rowHeap({ cells: { '0-5': 'hot' }, sub: 'reads 25 cols to sum 2' }),
          rowPanel: panel(
            626,
            326,
            'Why row store hurts OLAP (illustrative)',
            [
              '! Query needs currency & amount_cents',
              '! 8 KiB pages carry 23 unused cols',
              '! Reads 4,000 MiB (8,400 ms scan)',
              '! Cold I/O sweeps hot OLTP cache',
            ],
            { w: 296 },
          ),
        },
        {
          c2db: c2db({ label: 'slow', tone: 'red' }),
          a2db: a2db(),
          db2pool: db2pool({ label: '48% hit', tone: 'red' }),
          pool2row: pool2row({ label: '25 cols', tone: 'red' }),
        },
        [
          { path: ['a2db', 'db2pool', 'pool2row'], kind: 'query', bounce: true, back: 'page', rate: 2.2 },
          { path: ['c2db', 'db2pool'], kind: 'fail', keys: ['A'], rate: 1.4 },
        ],
      ),
    },
    {
      short: 'Column layout',
      chapter: 'solution',
      title: 'Columnar storage skips unused columns on disk',
      body: [
        'Analysts export historical snapshots to <span class="term">columnar storage</span> (Parquet, DuckDB, or ClickHouse), storing each column in contiguous blocks across row groups.',
        'Instead of packing 25 fields per row, <code>amount_cents</code>, <code>currency</code>, <code>merchant_id</code>, and 22 other fields live separately.',
        'Reading two columns cuts scan I/O from 4,000 to 320 MiB in 920 ms (illustrative). Because snapshots go stale, live BI still hits PostgreSQL until CDC syncs.',
      ],
      callout: {
        kind: 'tip',
        text: 'Wide analytical tables often have 25 to 200 columns while queries touch 2 to 5. Column pruning alone cuts I/O dramatically.',
      },
      changes: [
        '− shared_buffers',
        '− 8 KiB Heap Pages',
        '− Packed row tuples',
        '− Why row store hurts OLAP (illustrative)',
        '+ Column Engine (Parquet / DuckDB)',
        '+ Parquet / Columnar with amount_cents, currency, merchant_id, extra (22)',
        '~ Reporting BI offloads annual scans (live BI still hits PostgreSQL)',
        '~ Bytes scanned 4,000 → 320 MiB',
        '~ Query time 8,400 → 920 ms',
      ],
      metrics: { scanMb: 320, ratio: 1, queryMs: 920, oltpHit: { v: 48, tone: 'bad' } },
      scene: scene(
        {
          checkout: checkout({ sub: 'shared DB' }),
          oltp: oltp({ sub: 'still hit by BI', tags: [tag('needs CDC sync', 'amber')] }),
          analytics: analytics(),
          olap: olap({ sub: 'Parquet / DuckDB', load: 0.42 }),
          colZone: colZone(),
          colAmount: colAmount(),
          colCurrency: colCurrency(),
          colMerchant: colMerchant(),
          colPayload: colPayload(),
          colPanel: panel(
            626,
            368,
            'Column pruning (2 of 25 cols)',
            [
              '+ Reads currency & amount_cents only',
              '+ Skips 23 unused column blocks',
              '~ Bytes scanned: 4,000 → 320 MiB',
              '# Live BI still waits for CDC sync',
            ],
            { w: 296 },
          ),
        },
        {
          c2db: c2db({ label: '48% hit', style: 'dashed', tone: 'amber' }),
          a2db: a2db({ label: 'live BI', fromShift: -12, mid: 0.36, labelAt: 0.48, style: 'dashed', tone: 'amber' }),
          a2olap: a2olap({ label: 'SUM()' }),
          olap2col: olap2col({ label: '320 MiB' }),
        },
        [
          { path: ['a2olap', 'olap2col'], kind: 'query', bounce: true, back: 'ack', rate: 1.5 },
          { path: ['c2db'], kind: 'sql', keys: ['A'], bounce: true, back: 'ack', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Compression',
      chapter: 'technique',
      title: 'Contiguous identical types compress 8× on disk',
      body: [
        'Adjacent values inside one column share the exact same type and narrow domain, unlocking far higher compression than mixed-type row tuples.',
        'Dictionary encoding maps repeating strings like <code>\'USD\'</code> and <code>\'EUR\'</code> to tiny integer codes, while run-length encoding (RLE) collapses sorted repeats.',
        'Bit-packing shrinks numeric values and delta encoding stores tiny increments for timestamps. Together they hit 8× compression, cutting bytes scanned to 40 MiB in 310 ms (illustrative).',
      ],
      callout: {
        kind: 'insight',
        text: 'Sorting a table by low-cardinality columns such as <code>currency</code> or <code>status</code> turns runs of identical values into tiny RLE pairs.',
      },
      changes: [
        '+ Column codecs achieving 8× compression',
        '~ Column blocks encoded via dict, RLE, bit-pack, and delta',
        '~ Compression 1 → 8×',
        '~ Bytes scanned 320 → 40 MiB',
        '~ Query time 920 → 310 ms',
      ],
      metrics: { scanMb: 40, ratio: { v: 8, tone: 'good' }, queryMs: 310, oltpHit: { v: 48, tone: 'bad' } },
      scene: scene(
        {
          checkout: checkout({ sub: 'shared DB' }),
          oltp: oltp({ sub: 'still hit by BI', tags: [tag('needs CDC sync', 'amber')] }),
          analytics: analytics(),
          olap: olap({ sub: 'decodes 8× blocks', load: 0.34 }),
          colZone: colZone('Columnar · 8× Zip'),
          colAmount: colAmount({ badge: { text: 'bit-pack', tone: 'teal' } }),
          colCurrency: colCurrency({ badge: { text: 'RLE+dict', tone: 'blue' } }),
          colMerchant: colMerchant(),
          colPayload: colPayload(),
          colPanel: panel(
            626,
            368,
            'Column codecs (8× illustrative)',
            [
              '> Dict:  USD/EUR → tiny IDs 0, 1',
              '> RLE:   USD × 40k → (0, 40k)',
              '> Delta: created_at → +4 ms steps',
              '~ Bytes scanned: 320 → 40 MiB',
            ],
            { w: 296 },
          ),
        },
        {
          c2db: c2db({ label: '48% hit', style: 'dashed', tone: 'amber' }),
          a2db: a2db({ label: 'live BI', fromShift: -12, mid: 0.36, labelAt: 0.48, style: 'dashed', tone: 'amber' }),
          a2olap: a2olap({ label: 'SUM()' }),
          olap2col: olap2col({ label: '40 MiB' }),
        },
        [
          { path: ['a2olap', 'olap2col'], kind: 'query', bounce: true, back: 'ack', rate: 1.3 },
          { path: ['c2db'], kind: 'sql', keys: ['A'], bounce: true, back: 'ack', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Zone maps',
      chapter: 'technique',
      title: 'Zone maps prune whole row groups before reading',
      body: [
        'A <span class="term">zone map</span> stores minimum and maximum values per column block inside the row-group header so filters skip non-matching blocks.',
        'When Reporting filters <code>WHERE amount_cents &gt; 500000</code>, the engine inspects those tiny headers first.',
        'Four of five row groups (32 MiB) fall below 500,000 and skip completely, cutting bytes scanned from 40 to 8 MiB in 120 ms (illustrative).',
      ],
      callout: {
        kind: 'tip',
        text: 'Zone maps work best when data arrives clustered or sorted on the filter key; random values widen every min/max range.',
      },
      changes: [
        '− amount_cents, currency, merchant_id, extra (22)',
        '− Column codecs (8× illustrative)',
        '+ Group 0, Groups 1–3, and Group 4 with min/max zone maps',
        '+ Zone map pruning panel',
        '~ Bytes scanned 40 → 8 MiB',
        '~ Query time 310 → 120 ms',
      ],
      metrics: { scanMb: 8, ratio: { v: 8, tone: 'good' }, queryMs: 120, oltpHit: { v: 48, tone: 'bad' } },
      scene: scene(
        {
          checkout: checkout({ sub: 'shared DB' }),
          oltp: oltp({ sub: 'still hit by BI', tags: [tag('needs CDC sync', 'amber')] }),
          analytics: analytics({ sub: 'SUM(> 500k)' }),
          olap: olap({ sub: 'checks zone maps', load: 0.24 }),
          colZone: colZone('Row Groups · Zone Maps', { sub: '5 × 8 MiB' }),
          rg0: box(626, 96, 'Group 0 · min 10 / max 95k', {
            icon: 'layers',
            tone: 'slate',
            state: 'dim',
            w: 296,
            sub: 'max < 500k → pruned (0 B read)',
          }),
          rg1: box(626, 188, 'Groups 1–3 · max 420k', {
            icon: 'layers',
            tone: 'slate',
            state: 'dim',
            w: 296,
            sub: 'max < 500k → pruned (0 B read)',
          }),
          rg2: box(626, 280, 'Group 4 · min 421k / max 980k', {
            icon: 'layers',
            tone: 'teal',
            w: 296,
            sub: '1 of 5 groups → read 8 MiB',
          }),
          zmPanel: panel(
            626,
            396,
            'Zone map pruning (illustrative)',
            [
              '> Filter: amount_cents > 500000',
              '+ Skips Groups 0–3 (32 MiB pruned)',
              '~ Bytes scanned: 40 → 8 MiB',
            ],
            { w: 296 },
          ),
        },
        {
          c2db: c2db({ label: '48% hit', style: 'dashed', tone: 'amber' }),
          a2db: a2db({ label: 'live BI', fromShift: -12, mid: 0.36, labelAt: 0.48, style: 'dashed', tone: 'amber' }),
          a2olap: a2olap({ label: '> 500k' }),
          olap2rg2: link('olap', 'rg2', { label: '8 MiB', fromSide: 'r', toSide: 'l', mid: 0.42, tone: 'teal' }),
        },
        [
          { path: ['a2olap', 'olap2rg2'], kind: 'query', bounce: true, back: 'ack', rate: 1.2 },
          { path: ['c2db'], kind: 'sql', keys: ['A'], bounce: true, back: 'ack', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Vector CPU',
      chapter: 'technique',
      title: 'Vectorized execution loops over arrays in CPU cache',
      body: [
        'Traditional row engines process one tuple at a time through virtual function calls, causing heavy CPU branch mispredictions.',
        'Columnar engines use <span class="term">vectorized execution</span> to run tight SIMD-friendly loops over batches of 1,024 to 4,096 contiguous values inside CPU L1/L2 cache.',
        'Engines often group directly on integer dictionary IDs without decompressing strings until final output, cutting query time from 120 to 45 ms (illustrative).',
      ],
      callout: {
        kind: 'insight',
        text: 'Operating directly on compact integer dictionary codes avoids millions of heap string allocations during <code>GROUP BY</code>.',
      },
      changes: [
        '− Group 0, Groups 1–3, Group 4, and zone map pruning panel',
        '+ CPU vector batch (2,048 dictionary IDs)',
        '+ Row iterator vs Vectorized CPU panel',
        '~ Query time 120 → 45 ms',
      ],
      metrics: { scanMb: 8, ratio: { v: 8, tone: 'good' }, queryMs: 45, oltpHit: { v: 48, tone: 'bad' } },
      scene: scene(
        {
          checkout: checkout({ sub: 'shared DB' }),
          oltp: oltp({ sub: 'still hit by BI', tags: [tag('needs CDC sync', 'amber')] }),
          analytics: analytics({ sub: 'GROUP BY' }),
          olap: olap({ sub: 'SIMD batches', load: 0.2 }),
          colZone: colZone('Vectorized CPU', { sub: '2,048 / batch' }),
          vecBatch: log(626, 132, 'CPU vector (2,048 vals)', {
            labelAt: 'top',
            sub: 'tight SIMD loop in L1/L2 cache',
            slots: 6,
            to: 6,
            keys: ['0', '0', '1', '0', '1', '0'],
            offsets: false,
            tone: 'blue',
            marks: [
              mark(0, 'dict IDs', 'teal', 'bottom'),
              mark(6, 'no string decode', 'violet', 'bottom'),
            ],
          }),
          vecPanel: panel(
            626,
            326,
            'Row iterator vs Vectorized CPU',
            [
              '! Row Volcano: 1 virtual call / tuple',
              '+ Vectorized: 1 call / 2,048 values',
              '+ Aggregates raw dictionary IDs',
              '~ Query time: 120 → 45 ms',
            ],
            { w: 296 },
          ),
        },
        {
          c2db: c2db({ label: '48% hit', style: 'dashed', tone: 'amber' }),
          a2db: a2db({ label: 'live BI', fromShift: -12, mid: 0.36, labelAt: 0.48, style: 'dashed', tone: 'amber' }),
          a2olap: a2olap({ label: 'SUM()' }),
          olap2col: olap2col({ label: '45 ms', tone: 'teal' }),
        },
        [
          { path: ['a2olap', 'olap2col'], kind: 'query', bounce: true, back: 'ack', rate: 1.1 },
          { path: ['c2db'], kind: 'sql', keys: ['A'], bounce: true, back: 'ack', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'OLTP cost',
      chapter: 'tradeoff',
      title: 'Single-row updates stall on columnar storage',
      body: [
        'Columnar layout flips the cost for OLTP. Suppose Checkout tries to update one single Merchant A row directly in columnar storage.',
        'That single-row write must touch all 25 separate column blocks and rewrite immutable compressed row groups on disk.',
        'Rewriting one full 25-column compressed row group (64 MiB, illustrative) takes 420 ms, proving why OLTP stays on row pages.',
      ],
      callout: {
        kind: 'warn',
        text: 'Never run high-frequency single-row updates on Parquet or analytical tables; row stores update one 8 KiB heap page in RAM instead.',
      },
      changes: [
        '− CPU vector (2,048 vals) and Row iterator vs Vectorized CPU',
        '− live BI link (Reporting BI paused)',
        '+ Rewritten blocks: amount_cents, currency, merchant_id, extra (22)',
        '+ Why columnar hurts point writes panel',
        '~ Checkout routed to Column Engine for point write',
        '~ Bytes scanned 8 → 64 MiB',
        '~ Query time 45 → 420 ms',
      ],
      metrics: {
        scanMb: { v: 64, tone: 'bad' },
        ratio: { v: 8, tone: 'good' },
        queryMs: { v: 420, tone: 'bad' },
        oltpHit: { v: 48, tone: 'bad' },
      },
      scene: scene(
        {
          checkout: checkout({ sub: 'UPDATE 1 row', tags: [tag('420 ms write!', 'red')] }),
          oltp: oltp({ state: 'dim', sub: 'bypassed in test' }),
          analytics: analytics({ state: 'dim', sub: 'paused' }),
          olap: olap({ sub: 'rewriting group', state: 'hot', load: 0.96 }),
          colZone: colZone('Columnar Rewrite Penalty', { tone: 'amber', sub: '1 row → 25 cols' }),
          colAmount: colAmount({ cells: { '0-3': 'hot' }, badge: { text: 'rewrite', tone: 'red' } }),
          colCurrency: colCurrency({ cells: { '0-3': 'hot' }, badge: { text: 'rewrite', tone: 'red' } }),
          colMerchant: colMerchant({ state: undefined, tone: 'amber', cells: { '0-3': 'hot' }, badge: { text: 'rewrite', tone: 'red' } }),
          colPayload: colPayload({ state: undefined, tone: 'amber', cells: { '0-3': 'hot' }, badge: { text: 'rewrite', tone: 'red' } }),
          costPanel: panel(
            626,
            368,
            'Why columnar hurts point writes',
            [
              '! 1 row UPDATE hits all 25 col blocks',
              '! Rewrites full 25-col 64 MiB group',
              '! Query time spikes: 45 → 420 ms',
              '+ Keep point writes on row OLTP',
            ],
            { w: 296 },
          ),
        },
        {
          c2olap: link('checkout', 'olap', {
            label: 'UPDATE A',
            fromSide: 'r',
            toSide: 'l',
            mid: 0.65,
            labelAt: 0.5,
            tone: 'red',
          }),
          olap2col: olap2col({ label: '64 MiB', tone: 'red' }),
        },
        [{ path: ['c2olap', 'olap2col'], kind: 'fail', keys: ['A'], rate: 1.5 }],
      ),
    },
    {
      short: 'Late decode',
      chapter: 'technique',
      title: 'Late materialization skips unpacking discarded rows',
      body: [
        'Returning to OLAP scans, suppose Reporting runs <code>SELECT SUM(amount_cents) FROM transactions WHERE status = \'settled\'</code>.',
        'Instead of assembling full row tuples early, the engine evaluates <code>status = \'settled\'</code> first to build a position bitmask.',
        'It then reads and decompresses <code>amount_cents</code> only at matching positions, dropping bytes scanned to 12 MiB and query time to 52 ms (illustrative).',
      ],
      callout: {
        kind: 'tip',
        text: 'Delaying column reads and tuple assembly until filters finish saves huge CPU work on selective queries.',
      },
      changes: [
        '− amount_cents, currency, merchant_id, extra (22)',
        '− Why columnar hurts point writes',
        '+ status bitmask and late amount_cents read',
        '+ Late materialization steps panel',
        '+ live BI link restored to PostgreSQL 17',
        '~ Checkout restored to PostgreSQL 17',
        '~ Bytes scanned 64 → 12 MiB',
        '~ Query time 420 → 52 ms',
      ],
      metrics: { scanMb: 12, ratio: { v: 8, tone: 'good' }, queryMs: 52, oltpHit: { v: 48, tone: 'bad' } },
      scene: scene(
        {
          checkout: checkout({ sub: 'shared DB' }),
          oltp: oltp({ sub: 'still hit by BI', tags: [tag('needs CDC sync', 'amber')] }),
          analytics: analytics({ sub: 'settled SUM' }),
          olap: olap({ sub: 'late decode', load: 0.24 }),
          colZone: colZone('Late Materialization', { sub: 'filter first' }),
          colStatus: log(626, 122, 'status', {
            labelAt: 'top',
            slots: 6,
            to: 6,
            keys: ['S', 'P', 'S', 'F', 'S', 'P'],
            cells: { 0: 'hot', 1: 'dim', 2: 'hot', 3: 'dim', 4: 'hot', 5: 'dim' },
            offsets: false,
            tone: 'amber',
            marks: [
              mark(0, 'hit', 'green', 'bottom'),
              mark(2, 'hit', 'green', 'bottom'),
              mark(4, 'hit', 'green', 'bottom'),
            ],
          }),
          colAmtLate: log(626, 228, 'amount_cents', {
            labelAt: 'top',
            slots: 6,
            to: 6,
            keys: ['50', '82', '15', '90', '44', '71'],
            cells: { 0: 'hot', 1: 'gone', 2: 'hot', 3: 'gone', 4: 'hot', 5: 'gone' },
            offsets: false,
            tone: 'teal',
            marks: [
              mark(1, 'skip', 'slate', 'bottom'),
              mark(3, 'skip', 'slate', 'bottom'),
              mark(5, 'skip', 'slate', 'bottom'),
            ],
          }),
          latePanel: panel(
            626,
            376,
            'Late materialization steps',
            [
              '> 1. Scan status → bitmask 101010',
              '+ 2. Decode amount_cents at 0, 2, 4',
              '+ Never unpacks rows 1, 3, 5',
              '~ Bytes scanned: 64 → 12 MiB',
            ],
            { w: 296 },
          ),
        },
        {
          c2db: c2db({ label: '48% hit', style: 'dashed', tone: 'amber' }),
          a2db: a2db({ label: 'live BI', fromShift: -12, mid: 0.36, labelAt: 0.48, style: 'dashed', tone: 'amber' }),
          a2olap: a2olap({ label: 'settled' }),
          olap2col: olap2col({ label: '12 MiB', tone: 'teal' }),
        },
        [
          { path: ['a2olap', 'olap2col'], kind: 'query', bounce: true, back: 'ack', rate: 1.2 },
          { path: ['c2db'], kind: 'sql', keys: ['A'], bounce: true, back: 'ack', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'CDC isolate',
      chapter: 'solution',
      title: 'Isolate OLTP and OLAP with logical CDC streaming',
      body: [
        'To serve fresh analytics without hurting Checkout, Meridian Pay streams committed changes continuously from PostgreSQL 17.12 into Parquet, DuckDB, or ClickHouse.',
        'Setting <code>wal_level = logical</code> (from default <code>replica</code>) or using an outbox CDC pipeline delivers new rows in seconds.',
        'Moving Reporting BI off PostgreSQL restores OLTP cache hit to 99%. Analysts scan 8 MiB of compressed columns in 45 ms (illustrative).',
      ],
      callout: {
        kind: 'tip',
        text: 'Workload isolation lets each engine play to its strengths: PostgreSQL guards hot row pages, while columnar OLAP chews through billions of rows.',
      },
      changes: [
        '− status bitmask, late amount_cents, and Late materialization steps',
        '− live BI link (moved off PostgreSQL 17)',
        '+ Logical CDC connector (wal_level = logical)',
        '+ Columnar blocks: amount_cents, currency, merchant_id, extra (22)',
        '+ Isolated OLTP + OLAP pipeline panel',
        '~ Bytes scanned 12 → 8 MiB',
        '~ Query time 52 → 45 ms',
        '~ OLTP cache hit 48 → 99%',
      ],
      metrics: {
        scanMb: 8,
        ratio: { v: 8, tone: 'good' },
        queryMs: 45,
        oltpHit: { v: 99, tone: 'good' },
      },
      scene: isolatedScene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'OLTP vs OLAP and columnar storage, summed up',
      body: [
        '<ul class="takeaways">' +
          '<li><b>Row stores</b> pack every column per tuple in 8 KiB pages, ideal for point OLTP, while wide OLAP scans trash <code>shared_buffers</code>.</li>' +
          '<li><b>Columnar storage</b> groups rows into row groups and writes each column separately, skipping unused columns on disk.</li>' +
          '<li>Contiguous same-type values unlock <b>dictionary, RLE, and delta compression</b>, shrinking storage and scan I/O dramatically.</li>' +
          '<li><b>Zone maps</b> prune row groups via min/max headers. <b>Vectorized execution</b> runs cache-friendly batch loops, while <b>late materialization</b> filters before decoding.</li>' +
          '<li>Single-row updates rewrite compressed blocks slowly. Stream changes via <b>logical CDC</b> (<code>wal_level = logical</code>) to keep OLTP and OLAP isolated.</li>' +
          '</ul>',
      ],
      callout: {
        kind: 'next',
        text: 'Next up: <b>Key-Value, Document, Wide-Column, Graph &amp; Vector Stores</b>. Matching specialized NoSQL and vector models to access patterns without unnecessary sprawl.',
      },
      metrics: {
        scanMb: 8,
        ratio: { v: 8, tone: 'good' },
        queryMs: 45,
        oltpHit: { v: 99, tone: 'good' },
      },
      scene: isolatedScene,
    },
  ],
};
