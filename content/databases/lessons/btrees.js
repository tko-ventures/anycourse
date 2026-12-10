import { box, log, zone, panel, link, tag, mark, scene } from '../../../engine/kit.js';

// Shared Meridian Pay cast (icons & tones fixed per notes/databases/plan.md).
const checkout = (o = {}) =>
  box(o.x ?? 80, o.y ?? 165, 'Checkout', { icon: 'card', tone: 'orange', sub: 'find merchant D', ...o });
const settlement = (o = {}) =>
  box(o.x ?? 80, o.y ?? 325, 'Settlement', { icon: 'bank', tone: 'green', sub: 'insert new row', ...o });
const db = (o = {}) =>
  box(o.x ?? 272, o.y ?? 245, 'DB Engine', { icon: 'db', tone: 'violet', sub: 'heap storage', ...o });
const catalog = (o = {}) =>
  box(o.x ?? 94, o.y ?? 425, 'Catalog', { icon: 'table', tone: 'slate', sub: 'pg_class · pg_index', ...o });

const heapZone = (o = {}) =>
  zone(602, 245, 356, 420, 'Heap Table · 8 KiB Pages', { tone: 'slate', sub: 'insertion order', ...o });
const heap0 = (keys, o = {}) =>
  log(615, 108, 'Page 0', { slots: 5, to: keys.length, keys, offsets: false, tone: 'orange', sub: '8 KiB', ...o });
const heap1 = (keys, o = {}) =>
  log(615, 188, 'Page 1', { slots: 5, to: keys.length, keys, offsets: false, tone: 'orange', sub: '8 KiB', ...o });
const heap2 = (keys, o = {}) =>
  log(615, 268, 'Page N', { slots: 5, to: keys.length, keys, offsets: false, tone: 'orange', sub: '8 KiB', ...o });

const btreeZone = (o = {}) =>
  zone(500, 185, 584, 336, 'B+Tree Index · 8 KiB Pages', { tone: 'blue', sub: '3 levels · 10M rows', ...o });
const root = (o = {}) =>
  log(500, 82, 'Root page', { slots: 2, to: 2, keys: ['A', 'F'], offsets: false, tone: 'blue', sub: '8 KiB', ...o });
const intL = (keys = ['A', 'C'], o = {}) =>
  log(388, 178, 'Int A–E', { slots: Math.max(2, keys.length), to: keys.length, keys, offsets: false, tone: 'blue', ...o });
const intR = (o = {}) =>
  log(648, 178, 'Int F', { slots: 2, to: 1, keys: ['F'], offsets: false, tone: 'blue', ...o });
const leaf1 = (o = {}) =>
  log(318, 282, 'Leaf 1', { slots: 3, to: 2, keys: ['A', 'B'], offsets: false, tone: 'teal', ...o });
const leaf2 = (o = {}) =>
  log(505, 282, 'Leaf 2', { slots: 3, to: 3, keys: ['C', 'D', 'E'], offsets: false, tone: 'teal', ...o });
const leaf3 = (o = {}) =>
  log(695, 282, 'Leaf 3', { slots: 3, to: 2, keys: ['F', 'F2'], offsets: false, tone: 'teal', ...o });

const heapRow = (o = {}) =>
  log(540, 435, 'Heap pages', {
    slots: 6,
    to: 6,
    keys: ['F', 'B', 'A', 'D', 'E', 'C'],
    offsets: false,
    tone: 'orange',
    sub: '8 KiB unordered rows',
    ...o,
  });

// Links used in Steps 1–3 (heap / sorted file).
const c2db = (o = {}) => link('checkout', 'db', { label: 'find D', fromSide: 'r', toSide: 'l', toShift: -10, ...o });
const s2db = (o = {}) => link('settlement', 'db', { label: 'insert', fromSide: 'r', toSide: 'l', toShift: 10, ...o });
const db2h2 = (o = {}) => link('db', 'heap2', { label: 'append', fromSide: 'r', toSide: 'l', ...o });
const db2hz = (o = {}) => link('db', 'heapZone', { label: 'seq scan', fromSide: 'r', toSide: 'l', ...o });

// Links used in Steps 4–7 (B+Tree navigation).
const c2root = (o = {}) => link('checkout', 'root', { label: 'find D', fromSide: 'r', toSide: 'l', ...o });
const r2intL = (o = {}) => link('root', 'intL', { fromSide: 'b', fromCell: 0, toSide: 't', ...o });
const r2intR = (o = {}) => link('root', 'intR', { fromSide: 'b', fromCell: 1, toSide: 't', ...o });
const iL2l1 = (o = {}) => link('intL', 'leaf1', { fromSide: 'b', fromCell: 0, toSide: 't', ...o });
const iL2l2 = (o = {}) => link('intL', 'leaf2', { fromSide: 'b', fromCell: 1, toSide: 't', ...o });
const iR2l3 = (o = {}) => link('intR', 'leaf3', { fromSide: 'b', fromCell: 0, toSide: 't', ...o });
const l2toHeap = (o = {}) =>
  link('leaf2', 'heap', {
    label: '(page, slot)',
    fromSide: 'b',
    fromCell: 1,
    toSide: 't',
    toCell: 3,
    labelAt: 0.56,
    ...o,
  });

// Write-cost scene shared by Step 10 and Step 11 (Recap).
const writeScene = scene(
  {
    checkout: checkout({ x: 92, y: 130, sub: '3 read patterns' }),
    settlement: settlement({ x: 92, y: 345, sub: '1 INSERT / UPDATE', tags: [tag('3× index writes', 'amber')] }),
    db: db({ x: 300, y: 240, sub: 'updates heap + 3 trees', load: 0.72 }),
    heapBox: box(650, 85, 'Heap Table', { icon: 'table', tone: 'orange', sub: 'write row once' }),
    idx1: box(650, 195, 'B+Tree (merchant_id)', { icon: 'search', tone: 'blue', sub: '+4 hops · split risk' }),
    idx2: box(650, 305, 'B+Tree (email)', { icon: 'search', tone: 'blue', sub: '+4 hops · split risk' }),
    idx3: box(650, 415, 'B+Tree (created_at)', { icon: 'search', tone: 'blue', sub: '+4 hops · split risk' }),
  },
  {
    c2db: link('checkout', 'db', { label: 'fast reads', fromSide: 'r', toSide: 'l', toShift: -10, tone: 'blue' }),
    s2db: link('settlement', 'db', { label: '1 write', fromSide: 'r', toSide: 'l', toShift: 10, tone: 'amber' }),
    dbHeap: link('db', 'heapBox', { label: '1. row', fromSide: 'r', fromShift: -15, toSide: 'l', mid: 0.28, labelAt: 0.83 }),
    dbIdx1: link('db', 'idx1', { label: '2. tree 1', fromSide: 'r', fromShift: -5, toSide: 'l', tone: 'amber', mid: 0.28, labelAt: 0.78 }),
    dbIdx2: link('db', 'idx2', { label: '3. tree 2', fromSide: 'r', fromShift: 5, toSide: 'l', tone: 'amber', mid: 0.28, labelAt: 0.78 }),
    dbIdx3: link('db', 'idx3', { label: '4. tree 3', fromSide: 'r', fromShift: 15, toSide: 'l', tone: 'amber', mid: 0.28, labelAt: 0.84 }),
  },
  [
    { path: ['c2db'], kind: 'query', bounce: true, back: 'ack', rate: 1.4 },
    {
      paths: [
        ['s2db', 'dbHeap'],
        ['s2db', 'dbIdx1'],
        ['s2db', 'dbIdx2'],
        ['s2db', 'dbIdx3'],
      ],
      kind: 'record',
      rate: 1.6,
    },
  ],
);

export default {
  id: 'btrees',
  title: 'B+Trees: How Databases Find Rows Fast',
  summary: 'How balanced, high-fanout B+Trees find any key in 3–4 page hops, scan ranges, and handle splits.',
  minutes: 11,
  level: 'beginner',
  metrics: [
    { key: 'rows', label: 'Rows' },
    { key: 'hops', label: 'Pages read', better: 'lower' },
    { key: 'height', label: 'Tree height' },
    { key: 'splits', label: 'Page splits', better: 'lower' },
  ],
  legend: [
    ['query', 'lookup / range'],
    ['record', 'row / key write'],
    ['page', 'page split / I/O'],
    ['ack', 'result'],
  ],
  goals: [
    { text: 'Why unordered heap pages force a full scan and sorted files stall inserts', step: 2 },
    { text: 'How a B+Tree index organizes root, internal, and leaf pages', step: 4 },
    { text: 'Why high fanout fits 100 million keys inside 4 page hops', step: 5 },
    { text: 'How linked sibling leaves make range scans sequential', step: 6 },
    { text: 'What triggers a page split and why random keys thrash memory', step: 7 },
    { text: 'How PostgreSQL heap indexes differ from InnoDB clustered index trees', step: 9 },
  ],
  quiz: [
    {
      q: 'Meridian Pay’s merchants table grows 10× from 10 million to 100 million rows. Why does a B+Tree lookup still take around 4 page hops?',
      options: [
        'PostgreSQL merges all 100 million rows into one oversized root page in shared_buffers',
        'High fanout packs hundreds of separators per page, so one extra level covers huge subtrees',
        'The engine switches to scanning heap pages sequentially once tables pass 10 million rows',
        'PostgreSQL doubles block_size automatically whenever a tree exceeds three levels on disk',
      ],
      answer: 1,
      why: 'Each 8 KiB internal page holds hundreds of separator keys, giving high fanout. Adding a single level multiplies capacity by that fanout, keeping lookups around 3 to 4 page hops even at 100 million rows.',
    },
    {
      q: 'Checkout runs <code>WHERE merchant_id BETWEEN \'B\' AND \'F\'</code> using a B+Tree index. How does the engine scan every matching key?',
      options: [
        'It descends from the root page for B once, then walks horizontal sibling pointers across leaf pages',
        'It restarts at the root page separately for every merchant key between B and F in sorted order',
        'It ignores B+Tree leaf pages and performs a sequential scan across all unordered heap pages',
      ],
      answer: 0,
      why: 'B+Tree leaf pages link horizontally to adjacent sibling leaves. A range query descends to the start key once, then walks sibling leaves sequentially until passing the upper bound.',
    },
    {
      q: 'Settlement switches merchant primary keys from sequential IDs to random UUIDv4 values. What happens to B+Tree inserts as the table grows?',
      options: [
        'New inserts append cleanly to the rightmost leaf page, keeping earlier pages 100% packed in RAM',
        'PostgreSQL drops the B+Tree automatically and falls back to an unsorted heap-only table scan',
        'Random inserts scatter across leaves, triggering frequent page splits, ~50% split fill, and misses',
      ],
      answer: 2,
      why: 'Random keys land across the entire key range instead of the rightmost leaf. That hits cold pages across <code>shared_buffers</code> and triggers frequent page splits, leaving newly split pages roughly half full.',
    },
    {
      q: 'Both PostgreSQL 17.12 and MySQL InnoDB 8.4 run a lookup filtering on a secondary indexed column <code>email</code>. Why can InnoDB walk more tree pages?',
      options: [
        'InnoDB stores no pointers in secondary indexes and scans the entire clustered table instead',
        'PostgreSQL stores full rows inside secondary leaf pages so it never reads the heap table',
        'PostgreSQL uses 16 KiB pages by default, whereas InnoDB shrinks secondary pages to 4 KiB',
        'InnoDB secondary leaves store the primary key, so the engine walks the clustered PK B+Tree next',
      ],
      answer: 3,
      why: 'PostgreSQL secondary B+Trees hold direct <code>(page, slot)</code> heap pointers, requiring one heap fetch after the index. InnoDB secondary leaves hold the primary key, so non-covering lookups walk both the secondary tree and the clustered primary key tree.',
    },
    {
      q: 'Reporting adds two secondary B+Tree indexes alongside <code>merchant_id</code> on Meridian Pay’s ledger table. What trade-off hits Settlement’s writes?',
      options: [
        'Single-row reads slow down proportionally because every query must walk all three index trees on disk',
        'Every INSERT, DELETE, or indexed-column UPDATE must maintain all three B+Tree indexes, adding write cost',
        'Existing merchant rows are copied three times inside the heap table whenever new indexes are built',
      ],
      answer: 1,
      why: 'Each index speeds up reads matching its key order, not writes. Every row insert, delete, or indexed-column update must navigate and modify every B+Tree on the table.',
    },
  ],
  steps: [
    {
      short: 'Heap table',
      chapter: 'setup',
      title: 'Heap pages store rows in insertion order',
      body: [
        'A <span class="term">heap</span> table stores rows inside unordered 8 KiB pages in whichever page has free space, rather than sorting rows by key.',
        'In PostgreSQL 17.12, <code>default_table_access_method</code> defaults to <code>heap</code>. Early Meridian Pay stores 5,000 rows across 50 heap pages.',
        'Inserts stay fast because new merchants append wherever room exists. Yet keys like <code>A</code> through <code>F</code> end up scattered across pages.',
      ],
      callout: { kind: 'tip', text: 'Appending rows into any page with free space makes writes cheap, but gives readers no map of where a key lives.' },
      metrics: { rows: 5000, hops: 50, height: null, splits: null },
      scene: scene(
        {
          checkout: checkout({ x: 84 }),
          settlement: settlement({ x: 84 }),
          db: db({ x: 292 }),
          heapZone: heapZone(),
          heap0: heap0(['F', 'B', 'A', 'E', 'C']),
          heap1: heap1(['A', 'D', 'F', 'B', 'E']),
          heap2: heap2(['C', 'E', 'B']),
          info: panel(602, 385, 'Heap storage (8 KiB)', [
            '> rows appended where free',
            '  no global key order',
            '# 50 pages · 5,000 rows',
          ]),
        },
        { c2db: c2db(), s2db: s2db(), db2h2: db2h2() },
        [
          { path: ['s2db', 'db2h2'], kind: 'record', keys: ['D'], bounce: true, back: 'ack', rate: 0.9 },
          { path: ['c2db'], kind: 'query', bounce: true, back: 'ack', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Full scan',
      chapter: 'problem',
      title: 'Finding one row scans all 100,000 heap pages',
      body: [
        'Meridian Pay grows to an illustrative 10 million merchants across 100,000 unordered 8 KiB heap pages.',
        'Checkout searches for Merchant <code>D</code>. Because rows are not ordered across pages, <code>D</code> could sit on the very last page.',
        'Every lookup triggers a sequential scan across all 100,000 heap pages, saturating storage I/O and CPU.',
      ],
      callout: { kind: 'warn', text: 'Without cross-page order, reading one merchant row can require reading the entire table.' },
      changes: [
        '~ Rows 5,000 → 10M across 100,000 pages',
        '~ Pages read 50 → 100,000 (full scan)',
        '~ DB Engine scans Page 0 through Page N',
      ],
      metrics: { rows: 10000000, hops: { v: 100000, tone: 'bad' }, height: null, splits: null },
      scene: scene(
        {
          checkout: checkout({ x: 84 }),
          settlement: settlement({ x: 84, state: 'dim' }),
          db: db({ x: 292, sub: '100k page scan', state: 'hot', load: 0.95, tags: [tag('100,000 page reads', 'red')] }),
          heapZone: heapZone({ sub: 'must read every page' }),
          heap0: heap0(['F', 'B', 'A', 'E', 'C'], { cells: { '0-4': 'hot' } }),
          heap1: heap1(['A', 'D', 'F', 'B', 'E'], { cells: { '0-4': 'hot' } }),
          heap2: heap2(['C', 'E', 'B', 'F', 'D'], { cells: { '0-4': 'hot' }, marks: [mark(4, 'found D last!', 'red', 'bottom')] }),
          info: panel(602, 385, 'Sequential scan cost', [
            '! reads all 100,000 pages',
            '! D sits on the final page',
            '! 10M rows parsed per read',
          ]),
        },
        { c2db: c2db({ label: 'read D', tone: 'red' }), s2db: s2db({ label: 'write', style: 'off' }), db2hz: db2hz({ label: 'scan', tone: 'red' }) },
        [{ path: ['c2db', 'db2hz'], kind: 'query', keys: ['D'], bounce: true, back: 'ack', rate: 2.2 }],
      ),
    },
    {
      short: 'Sorted file',
      chapter: 'problem',
      title: 'Keeping the heap file itself sorted stalls writes',
      body: [
        'What if Meridian Pay kept the heap table sorted by <code>merchant_id</code> across all 100,000 pages?',
        'Binary search could locate Merchant <code>D</code> in roughly 17 hops. Yet writes break immediately once pages fill up.',
        'Inserting Merchant <code>B</code> into full Page 0 must read, shift, and rewrite up to 100,000 pages, stalling writes.',
      ],
      callout: { kind: 'warn', text: 'A flat sorted array optimizes reads at a severe price: inserting in the middle rewrites every following page.' },
      changes: [
        '~ Heap Table pages sorted A → F',
        '~ Settlement insert stalls on full Page 0',
        '~ DB Engine shifts up to 100,000 pages',
      ],
      metrics: { rows: 10000000, hops: { v: 100000, tone: 'bad' }, height: null, splits: null },
      scene: scene(
        {
          checkout: checkout({ x: 84, state: 'dim' }),
          settlement: settlement({ x: 84, sub: 'insert key B', tags: [tag('write stalled', 'red')] }),
          db: db({ x: 292, sub: 'shifting pages', state: 'hot', load: 0.96 }),
          heapZone: heapZone({ tone: 'amber', sub: 'sorted by merchant_id' }),
          heap0: heap0(['A', 'A', 'B', 'B', 'C'], { cells: { '2-4': 'hot' }, marks: [mark(2, 'insert B here', 'red', 'bottom')] }),
          heap1: heap1(['C', 'D', 'D', 'E', 'E'], { cells: { '0-4': 'open' } }),
          heap2: heap2(['E', 'F', 'F', 'F', 'F'], { cells: { '0-4': 'open' } }),
          info: panel(602, 385, 'Sorted heap stalls writes', [
            '+ binary search: ~17 hops',
            '! insert B: Page 0 is full',
            '! reads & shifts 100k pages',
          ]),
        },
        {
          c2db: c2db({ label: 'read D', style: 'off' }),
          s2db: s2db({ label: 'write', tone: 'red' }),
          db2hz: db2hz({ label: 'shift', tone: 'red' }),
        },
        [{ path: ['s2db', 'db2hz'], kind: 'record', keys: ['B'], rate: 1.6 }],
      ),
    },
    {
      short: 'B+Tree root',
      chapter: 'solution',
      title: 'A separate B+Tree index finds keys in 3 hops',
      body: [
        'Instead of sorting the heap, Meridian Pay builds a separate sorted index tracked in PostgreSQL’s <code>pg_class</code> and <code>pg_index</code> catalogs.',
        'A <span class="term">B+Tree</span> is a balanced tree of sorted pages where internal nodes hold separator keys and leaf pages hold keys with row pointers.',
        'Searching for Merchant <code>D</code> walks root → internal → leaf in 3 index page hops, then follows <code>(page, slot)</code> straight to the heap row.',
      ],
      callout: { kind: 'insight', text: 'Leaving the heap unsorted keeps row inserts fast, while a compact sorted tree guides readers in a handful of hops.' },
      changes: [
        '− Settlement, DB Engine & sorted Heap Table pages',
        '− Sorted heap stalls writes',
        '+ Catalog (pg_class · pg_index)',
        '+ B+Tree Index (root, internal, leaf pages)',
        '+ Heap pages',
        '~ Pages read 100,000 → 3',
        '~ Tree height → 3',
        '~ Page splits → 0',
      ],
      metrics: { rows: 10000000, hops: 3, height: 3, splits: 0 },
      scene: scene(
        {
          checkout: checkout({ x: 94, y: 82 }),
          catalog: catalog(),
          btreeZone: btreeZone(),
          root: root({ cells: { 0: 'hot' } }),
          intL: intL(['A', 'C'], { cells: { 1: 'hot' } }),
          intR: intR({ state: 'dim' }),
          leaf1: leaf1({ state: 'dim' }),
          leaf2: leaf2({ cells: { 1: 'hot' } }),
          leaf3: leaf3({ state: 'dim' }),
          heap: heapRow({ cells: { 3: 'hot' } }),
        },
        {
          c2root: c2root(),
          r2intL: r2intL({ tone: 'blue' }),
          r2intR: r2intR({ style: 'off' }),
          iL2l1: iL2l1({ style: 'off' }),
          iL2l2: iL2l2({ tone: 'teal' }),
          iR2l3: iR2l3({ style: 'off' }),
          l2toHeap: l2toHeap({ tone: 'orange' }),
        },
        [{ path: ['c2root', 'r2intL', 'iL2l2', 'l2toHeap'], kind: 'query', keys: ['D'], bounce: true, back: 'ack', rate: 1.3 }],
      ),
    },
    {
      short: 'High fanout',
      chapter: 'technique',
      title: 'High fanout keeps 100 million keys 4 levels deep',
      body: [
        'A tree’s <span class="term">fanout</span> is the number of child pointers one internal page can hold.',
        'Because keys and 8-byte pointers are tiny, one 8 KiB page packs hundreds of entries, giving an illustrative fanout of 300 to 500.',
        'Even as Meridian Pay grows 10× to 100 million keys, tree height rises only from 3 to 4, taking just 4 index page hops.',
      ],
      callout: { kind: 'tip', text: 'Tree height grows logarithmically: <code>400 × 400 = 160,000</code> third-level subtrees hold tens or hundreds of millions of keys.' },
      changes: [
        '+ 4-level B+Tree math panel',
        '~ Rows 10M → 100M',
        '~ Tree height 3 → 4',
        '~ Pages read 3 → 4',
      ],
      metrics: { rows: 100000000, hops: { v: 4, tone: 'none' }, height: 4, splits: 0 },
      scene: scene(
        {
          checkout: checkout({ x: 94, y: 82 }),
          fanoutPanel: panel(94, 245, '4-level B+Tree math', [
            '> L1 root:    1 page',
            '  L2 int:     ~400',
            '  L3 int:     ~160k',
            '  L4 leaf:    ~100M rows',
          ]),
          catalog: catalog(),
          btreeZone: btreeZone({ sub: '4 levels · ~400× fanout' }),
          root: root({ sub: '~400 keys', cells: { 0: 'hot' } }),
          intL: intL(['A', 'C'], { sub: 'L2→L3', cells: { 1: 'hot' } }),
          intR: intR({ sub: 'L2→L3', state: 'dim' }),
          leaf1: leaf1({ state: 'dim' }),
          leaf2: leaf2({ cells: { 1: 'hot' } }),
          leaf3: leaf3({ state: 'dim' }),
          heap: heapRow({ cells: { 3: 'hot' } }),
        },
        {
          c2root: c2root(),
          r2intL: r2intL({ tone: 'blue' }),
          r2intR: r2intR({ style: 'off' }),
          iL2l1: iL2l1({ style: 'off' }),
          iL2l2: iL2l2({ tone: 'teal' }),
          iR2l3: iR2l3({ style: 'off' }),
          l2toHeap: l2toHeap({ tone: 'orange' }),
        },
        [{ path: ['c2root', 'r2intL', 'iL2l2', 'l2toHeap'], kind: 'query', keys: ['D'], bounce: true, back: 'ack', rate: 1.4 }],
      ),
    },
    {
      short: 'Range scan',
      chapter: 'technique',
      title: 'Sibling leaf links turn range scans sequential',
      body: [
        'Checkout queries a range of merchants: <code>WHERE merchant_id BETWEEN \'B\' AND \'F\'</code>.',
        'B+Tree leaf pages link horizontally to their sibling leaves. The engine descends the 4-level tree once to find <code>B</code> in Leaf 1.',
        'From there, it walks Leaf 1 → Leaf 2 → Leaf 3 sequentially, reading 6 index pages total without returning to the root.',
      ],
      callout: { kind: 'insight', text: 'Horizontal leaf links make <code>ORDER BY</code>, prefix matches, and <code>BETWEEN</code> scans fast without re-walking internal levels.' },
      changes: [
        '− 4-level B+Tree math panel',
        '+ BETWEEN B AND F panel',
        '+ Sibling links across Leaf 1 → Leaf 2 → Leaf 3',
        '~ Pages read 4 → 6',
      ],
      metrics: { rows: 100000000, hops: { v: 6, tone: 'none' }, height: 4, splits: 0 },
      scene: scene(
        {
          checkout: checkout({ x: 94, y: 82, sub: 'BETWEEN B AND F' }),
          rangePanel: panel(94, 245, 'BETWEEN B AND F', [
            '+ 1 descent (4 hops)',
            '+ walks sibling leaves',
            '# skips root for C..F',
          ]),
          catalog: catalog(),
          btreeZone: btreeZone({ sub: '4 levels · sibling links' }),
          root: root({ sub: '~400 keys', cells: { 0: 'hot' } }),
          intL: intL(['A', 'C'], { sub: 'L2→L3', cells: { 0: 'hot' } }),
          intR: intR({ sub: 'L2→L3', state: 'dim' }),
          leaf1: leaf1({ cells: { 1: 'hot' } }),
          leaf2: leaf2({ cells: { '0-2': 'hot' } }),
          leaf3: leaf3({ cells: { 0: 'hot' } }),
          heap: heapRow({ cells: { 0: 'hot', 1: 'hot', 2: 'dim', 3: 'hot', 4: 'hot', 5: 'hot' } }),
        },
        {
          c2root: c2root({ label: 'range B..F' }),
          r2intL: r2intL({ tone: 'blue' }),
          r2intR: r2intR({ style: 'off' }),
          iL2l1: iL2l1({ tone: 'teal' }),
          iL2l2: iL2l2({ style: 'off' }),
          iR2l3: iR2l3({ style: 'off' }),
          l1ToL2: link('leaf1', 'leaf2', { fromSide: 'r', toSide: 'l', heads: 'both', tone: 'green' }),
          l2ToL3: link('leaf2', 'leaf3', { fromSide: 'r', toSide: 'l', heads: 'both', tone: 'green' }),
        },
        [{ path: ['c2root', 'r2intL', 'iL2l1', 'l1ToL2', 'l2ToL3'], kind: 'query', keys: ['B', 'C', 'D', 'E', 'F'], rate: 1.5 }],
      ),
    },
    {
      short: 'Leaf split',
      chapter: 'tradeoff',
      title: 'Full leaves trigger a page split upward',
      body: [
        'Settlement inserts a new merchant <code>D2</code> that belongs in Leaf 2, right between <code>D</code> and <code>E</code>. Leaf 2 is already full.',
        'When a write fills a B+Tree page past capacity, a <span class="term">page split</span> allocates a new page and moves half the keys across both.',
        'The engine splits Leaf 2 into two half-full leaves and pushes separator key <code>D2</code> up to its parent internal page (which can itself split upward).',
      ],
      callout: { kind: 'warn', text: 'PostgreSQL tool <code>pageinspect</code> lets you inspect live B+Tree page splits, fill levels, and sibling pointers per 8 KiB page.' },
      changes: [
        '− Checkout & BETWEEN B AND F panel',
        '− Full Leaf 2',
        '+ Settlement inserts D2',
        '+ Split into L2a & L2b; D2 promoted',
        '~ Pages read 6 → 4',
        '~ Page splits 0 → 1',
      ],
      metrics: { rows: 100000000, hops: 4, height: 4, splits: { v: 1, tone: 'warn' } },
      scene: scene(
        {
          settlement: settlement({ x: 94, y: 178, sub: 'INSERT key D2', tags: [tag('leaf full → split', 'amber')] }),
          catalog: catalog(),
          btreeZone: btreeZone({ sub: '4 levels · leaf split' }),
          root: root({ sub: '~400 keys' }),
          intL: intL(['A', 'C', 'D2'], { cells: { 2: 'hot' }, marks: [mark(2, 'D2 ↑', 'amber', 'top')] }),
          intR: intR({ state: 'dim' }),
          leaf1: log(282, 282, 'L1', { slots: 3, to: 2, keys: ['A', 'B'], offsets: false, tone: 'teal', state: 'dim' }),
          leaf2a: log(432, 282, 'L2a', { slots: 3, to: 2, keys: ['C', 'D'], offsets: false, tone: 'teal' }),
          leaf2b: log(582, 282, 'L2b', { slots: 3, to: 2, keys: ['D2', 'E'], cells: { 0: 'hot' }, offsets: false, tone: 'teal', marks: [mark(0, 'new half', 'amber', 'bottom')] }),
          leaf3: log(730, 282, 'L3', { slots: 3, to: 2, keys: ['F', 'F2'], offsets: false, tone: 'teal', state: 'dim' }),
          heap: heapRow(),
        },
        {
          s2root: link('settlement', 'root', { label: 'insert D2', fromSide: 'r', toSide: 'l', tone: 'green' }),
          r2intL: r2intL({ tone: 'blue' }),
          r2intR: r2intR({ style: 'off' }),
          iL2l1: link('intL', 'leaf1', { fromSide: 'b', fromCell: 0, toSide: 't', style: 'off' }),
          iL2l2a: link('intL', 'leaf2a', { fromSide: 'b', fromCell: 1, toSide: 't', tone: 'teal' }),
          iL2l2b: link('intL', 'leaf2b', { fromSide: 'b', fromCell: 2, toSide: 't', tone: 'amber' }),
          iR2l3: iR2l3({ style: 'off' }),
          l2aToL2b: link('leaf2a', 'leaf2b', { fromSide: 'r', toSide: 'l', heads: 'both', tone: 'amber' }),
        },
        [
          { path: ['s2root', 'r2intL', 'iL2l2b'], kind: 'record', keys: ['D2'], rate: 1.1 },
          { path: ['-iL2l2b'], kind: 'page', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Random keys',
      chapter: 'problem',
      title: 'Random UUIDv4 keys fragment pages and thrash RAM',
      body: [
        'Suppose Meridian Pay generates random UUIDv4 primary keys. Every new insert lands in an unpredictable leaf page across the entire tree.',
        'Repeated random page splits leave freshly split leaves roughly 50% full and force cold pages into <code>shared_buffers</code> (128 MiB default), evicting hot working pages.',
        'Sequential or time-ordered keys append to the rightmost leaf instead, keeping earlier pages densely packed and only one leaf hot in RAM.',
      ],
      callout: { kind: 'warn', text: 'Random UUIDv4 indexes suffer heavy cache churn and up to ~2× larger, fragmented trees compared with time-ordered keys like UUIDv7.' },
      changes: [
        '− Catalog, B+Tree Index, Root page, Int A–E, Int F, L1, L2a, L2b, L3, Heap pages',
        '+ shared_buffers (128 MiB default)',
        '+ Random UUIDv4 Inserts vs Sequential Keys',
        '~ Settlement inserts scattered UUIDv4 keys',
        '~ Page splits 1 → 240',
      ],
      metrics: { rows: 100000000, hops: 4, height: 4, splits: { v: 240, tone: 'bad' } },
      scene: scene(
        {
          settlement: settlement({ x: 88, y: 130, sub: 'UUIDv4 inserts', tags: [tag('random keys', 'red')] }),
          bufPool: box(88, 345, 'shared_buffers', {
            icon: 'layers',
            tone: 'red',
            state: 'hot',
            load: 0.94,
            sub: '128 MiB default',
            tags: [tag('cache thrash', 'red')],
          }),
          randZone: zone(520, 128, 528, 200, 'Random UUIDv4 Inserts · ~50% Full', { tone: 'red', sub: '240 splits · cold I/O' }),
          randRow: log(562, 95, 'Leaf slots', {
            slots: 6,
            to: 6,
            keys: ['A', 'D', 'C', 'E', 'B', 'F'],
            cells: { 1: 'gone', 3: 'gone', 5: 'gone' },
            offsets: false,
            tone: 'red',
            sub: 'half-empty',
          }),
          randNote: panel(520, 178, 'Random UUIDv4 impact', [
            '! writes scatter across all leaves',
            '! pages ~50% full · thrashes RAM',
          ]),
          seqZone: zone(520, 365, 528, 200, 'Sequential / Time-Ordered Keys · Packed', { tone: 'teal', sub: '1 hot leaf in RAM' }),
          seqRow: log(562, 332, 'Leaf slots', {
            slots: 6,
            to: 6,
            keys: ['A', 'B', 'C', 'D', 'E', 'F'],
            cells: { 5: 'hot' },
            offsets: false,
            tone: 'teal',
            sub: 'rightmost append',
          }),
          seqNote: panel(520, 415, 'Time-ordered key benefit', [
            '+ earlier leaves stay densely packed',
            '+ only rightmost leaf stays hot',
          ]),
        },
        {
          s2rand: link('settlement', 'randZone', { label: 'scatter', fromSide: 'r', toSide: 'l', tone: 'red' }),
          buf2rand: link('bufPool', 'randZone', { label: 'evicts', fromSide: 'r', toSide: 'l', toShift: 30, tone: 'red' }),
          buf2seq: link('bufPool', 'seqZone', { label: '1 page', fromSide: 'r', toSide: 'l', tone: 'teal', style: 'dashed', labelAt: 0.6 }),
        },
        [
          { path: ['s2rand'], kind: 'record', keys: ['B', 'F', 'A', 'D'], rate: 2.0 },
          { path: ['buf2rand'], kind: 'page', rate: 1.6 },
        ],
      ),
    },
    {
      short: 'Clustered',
      chapter: 'technique',
      title: 'Heap + B+Tree vs clustered index storage',
      body: [
        'PostgreSQL 17.12 (where <code>block_size</code> defaults to 8192 bytes) pairs an unordered heap table with secondary B+Trees storing <code>(page, slot)</code> pointers.',
        'By contrast, MySQL InnoDB 8.4 (where <code>innodb_page_size</code> defaults to 16 KiB) stores table rows directly inside the primary key tree.',
        'A <span class="term">clustered index</span> stores full table rows inside the primary B+Tree’s leaf pages, sorted by primary key. Secondary InnoDB indexes store that primary key instead, so non-covering lookups walk both trees (8 hops here).',
      ],
      callout: { kind: 'insight', text: 'Clustered indexes speed up primary-key range reads (zero extra heap hop), while secondary lookups pay a second B+Tree walk.' },
      changes: [
        '− Settlement & shared_buffers',
        '− Random UUIDv4 & Sequential Leaf slots & benefit panels',
        '+ Checkout',
        '+ PostgreSQL 17.12 · Heap + B+Tree',
        '+ MySQL / InnoDB 8.4 · Clustered Index',
        '~ Pages read 4 → 8 (InnoDB secondary + PK tree)',
        '~ Page splits 240 → 0',
      ],
      metrics: { rows: 100000000, hops: { v: 8, tone: 'warn' }, height: 4, splits: 0 },
      scene: scene(
        {
          checkout: checkout({ x: 82, y: 250, sub: 'lookup by email' }),
          pgZone: zone(518, 125, 526, 200, 'PostgreSQL 17.12 · Heap + B+Tree', {
            tone: 'blue',
            sub: 'block_size = 8192 B (8 KiB)',
          }),
          pgIdx: box(360, 130, 'Secondary B+Tree', {
            icon: 'search',
            tone: 'blue',
            sub: 'email → (page, slot)',
            tags: [tag('4 tree hops', 'blue')],
          }),
          pgHeap: box(652, 130, 'Heap Table', {
            icon: 'table',
            tone: 'orange',
            sub: 'row at (page, slot)',
            tags: [tag('+1 heap hop = 5', 'green')],
          }),
          innoZone: zone(518, 368, 526, 212, 'MySQL / InnoDB 8.4 · Clustered Index', {
            tone: 'teal',
            sub: 'innodb_page_size = 16 KiB',
          }),
          innoSec: box(360, 372, 'Secondary B+Tree', {
            icon: 'search',
            tone: 'blue',
            sub: 'email → primary_id',
            tags: [tag('4 tree hops', 'blue')],
          }),
          innoPk: box(652, 372, 'Clustered PK B+Tree', {
            icon: 'db',
            tone: 'teal',
            sub: 'leaves hold full rows',
            tags: [tag('+4 PK hops = 8', 'amber')],
          }),
        },
        {
          c2pg: link('checkout', 'pgIdx', { label: 'PG', fromSide: 'r', fromShift: -10, toSide: 'l', labelAt: 0.65 }),
          pgJump: link('pgIdx', 'pgHeap', { label: '1 heap hop', fromSide: 'r', toSide: 'l' }),
          c2inno: link('checkout', 'innoSec', { label: 'InnoDB', fromSide: 'r', fromShift: 10, toSide: 'l', labelAt: 0.65 }),
          innoJump: link('innoSec', 'innoPk', { label: '4 PK hops', fromSide: 'r', toSide: 'l', tone: 'amber' }),
        },
        [
          { path: ['c2pg', 'pgJump'], kind: 'query', bounce: true, back: 'ack', rate: 1.1 },
          { path: ['c2inno', 'innoJump'], kind: 'query', bounce: true, back: 'ack', rate: 1.1 },
        ],
      ),
    },
    {
      short: 'Write cost',
      chapter: 'tradeoff',
      title: 'Every extra B+Tree speeds reads but taxes writes',
      body: [
        'Meridian Pay adds secondary B+Trees on <code>email</code> and <code>created_at</code> alongside <code>merchant_id</code> so every dashboard query runs fast.',
        'Yet reads are not free: every <code>INSERT</code>, <code>UPDATE</code> on indexed columns, or <code>DELETE</code> must navigate and update every B+Tree on the table.',
        'With three 4-level indexes, one row change walks 12 index pages plus the heap and can trigger page splits across all three trees.',
      ],
      callout: { kind: 'warn', text: 'Only keep indexes your workload actually queries. Unused indexes waste RAM in <code>shared_buffers</code> and slow every write.' },
      changes: [
        '− PostgreSQL & InnoDB Secondary & Clustered B+Tree / Heap Table zones',
        '+ Settlement & DB Engine',
        '+ Heap Table & 3 B+Tree indexes',
        '~ Pages read 8 → 12 (3 indexes × 4 hops)',
        '~ Page splits 0 → 3',
      ],
      metrics: { rows: 100000000, hops: { v: 12, tone: 'warn' }, height: 4, splits: { v: 3, tone: 'warn' } },
      scene: writeScene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'B+Trees, summed up',
      body: [
        `<ul class="takeaways">
          <li>Unordered <b>heap</b> tables write fast but require full scans; sorting the heap file itself stalls mid-file inserts.</li>
          <li>A balanced <b>B+Tree</b> index pairs high-<b>fanout</b> internal pages with sorted leaf pages to locate keys in 3–4 page hops.</li>
          <li>Horizontal sibling links across leaf pages make <code>BETWEEN</code> and ordered range scans sequential after one descent.</li>
          <li>Full pages trigger <b>page splits</b> upward; random UUIDv4 keys scatter splits across leaves, while ordered keys append cleanly.</li>
          <li>PostgreSQL stores rows in a heap plus B+Tree indexes, whereas InnoDB uses a <b>clustered index</b>; every extra index speeds reads at write cost.</li>
        </ul>`,
      ],
      callout: {
        kind: 'next',
        text: 'Next up: <b>LSM-Trees, Memtables &amp; Compaction</b>. How write-heavy engines turn random page updates into sequential appends.',
      },
      metrics: { rows: 100000000, hops: { v: 12, tone: 'warn' }, height: 4, splits: { v: 3, tone: 'warn' } },
      scene: writeScene,
    },
  ],
};
