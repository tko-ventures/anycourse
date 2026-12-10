import { box, log, zone, panel, link, tag, mark, scene } from '../../../engine/kit.js';

// Shared Meridian Pay cast (icons & tones fixed per notes/databases/plan.md).
const checkout = (o = {}) =>
  box(o.x ?? 82, o.y ?? 120, 'Checkout', { icon: 'card', tone: 'orange', sub: 'merchant_id = 1', ...o });
const settlement = (o = {}) =>
  box(o.x ?? 82, o.y ?? 345, 'Settlement', { icon: 'bank', tone: 'green', sub: 'inserts rows', ...o });
const fraud = (o = {}) =>
  box(o.x ?? 82, o.y ?? 245, 'Fraud', { icon: 'shield', tone: 'amber', sub: 'ranges & names', ...o });
const analytics = (o = {}) =>
  box(o.x ?? 82, o.y ?? 370, 'Analytics', { icon: 'chart', tone: 'violet', sub: 'JSONB & audit', ...o });
const db = (o = {}) =>
  box(o.x ?? 300, o.y ?? 245, 'DB Engine', { icon: 'db', tone: 'violet', sub: 'B+Tree only', ...o });

const bufPool = (o = {}) =>
  box(300, 345, 'shared_buffers', {
    icon: 'layers',
    tone: 'teal',
    sub: '128 MiB default',
    ...o,
  });

const heapZone = (o = {}) =>
  zone(620, 416, 336, 144, 'Heap Table', { tone: 'orange', sub: '8 KiB unordered rows', ...o });
const heapRow = (o = {}) =>
  log(620, 428, 'Heap pages', {
    labelAt: 'top',
    slots: 6,
    to: 6,
    keys: ['F', 'B', 'A', 'D', 'C', 'E'],
    offsets: false,
    tone: 'orange',
    sub: '8 KiB heap storage',
    ...o,
  });

const auditZone = (o = {}) =>
  zone(620, 416, 336, 144, 'Audit Heap · Append-Only', { tone: 'orange', sub: 'time-ordered', ...o });
const auditHeap = (o = {}) =>
  log(620, 428, 'Audit pages', {
    labelAt: 'top',
    slots: 6,
    to: 6,
    keys: ['A', 'B', 'C', 'D', 'E', 'F'],
    offsets: false,
    tone: 'orange',
    sub: 'T1 → T6 physical order',
    ...o,
  });

const brinScene = scene(
  {
    settlement: settlement({ y: 155, sub: 'append T6 row' }),
    analytics: analytics({ y: 345, sub: 'created_at >= T5' }),
    db: db({ y: 155, sub: 'BRIN pruning', load: 0.22 }),
    bufPool: bufPool({
      tone: 'teal',
      load: 0.16,
      sub: '1 MiB BRIN fits',
      tags: [tag('cache healthy', 'green')],
    }),
    brinZone: zone(620, 160, 336, 280, 'BRIN Index · 1 MiB', {
      tone: 'teal',
      sub: 'pages_per_range = 128',
    }),
    brinPanel: panel(620, 114, 'BRIN (min, max) per 128 pages', [
      '  pg 0..127:    T1..T2  → skip',
      '  pg 128..255:  T3..T4  → skip',
      '> pg 256..383:  T5..T6  → scan block',
      '# 18,000 MiB B+Tree → 1 MiB BRIN',
    ]),
    brinGuard: box(620, 242, 'Needs physical order', {
      icon: 'shield',
      tone: 'amber',
      sub: 'unsorted writes break pruning',
    }),
    auditZone: auditZone(),
    auditHeap: auditHeap({
      cells: { '0-3': 'dim', '4-5': 'hot' },
      marks: [mark(4, 'scan range 2', 'teal', 'bottom')],
    }),
  },
  {
    s2db: link('settlement', 'db', { label: 'write', fromSide: 'r', toSide: 'l', tone: 'green' }),
    a2buf: link('analytics', 'bufPool', { label: 'query', fromSide: 'r', toSide: 'l' }),
    db2brin: link('db', 'brinZone', { label: 'range', fromSide: 'r', toSide: 'l', tone: 'teal' }),
    buf2db: link('bufPool', 'db', { label: '1 MiB', fromSide: 't', toSide: 'b', tone: 'teal' }),
    brin2audit: link('brinZone', 'auditZone', { label: '1 range', fromSide: 'b', toSide: 't', tone: 'teal' }),
  },
  [
    { path: ['a2buf', 'buf2db', 'db2brin', 'brin2audit'], kind: 'query', bounce: true, back: 'ack', rate: 1.5 },
    { path: ['s2db', 'db2brin'], kind: 'record', keys: ['F'], rate: 0.9 },
  ],
);

export default {
  id: 'specialized-indexes',
  title: 'Hash, GIN, GiST, BRIN & Full-Text Indexes',
  summary: 'Match Hash, GIN, trigram, full-text, GiST, and BRIN indexes to JSONB, search, ranges, and append logs.',
  minutes: 11,
  level: 'intermediate',
  metrics: [
    { key: 'idxMb', label: 'Index size', unit: 'MiB', better: 'lower' },
    { key: 'rows', label: 'Rows scanned', better: 'lower' },
    { key: 'queryMs', label: 'Query time', unit: 'ms', better: 'lower' },
    { key: 'maint', label: 'Write cost' },
  ],
  legend: [
    ['query', 'lookup / filter'],
    ['record', 'row / key write'],
    ['page', 'heap / block scan'],
    ['ack', 'match'],
    'fail',
  ],
  goals: [
    { text: 'Why nested JSONB containment forces sequential scans under a B+Tree', step: 2 },
    { text: 'How a hash index probes exact equality keys in constant time', step: 3 },
    { text: 'How GIN posting lists and gin_pending_list_limit batch JSONB writes', step: 4 },
    { text: 'How pg_trgm trigrams speed up wildcard ILIKE substring searches', step: 6 },
    { text: 'How full-text indexes stem words into tsvector lexemes', step: 7 },
    { text: 'How GiST handles overlapping ranges and BRIN compresses append logs', step: 8 },
  ],
  quiz: [
    {
      q: 'Meridian Pay builds a hash index on 64-byte API tokens. Later, Checkout runs <code>ORDER BY token LIMIT 20</code> and range checks. Why does Postgres ignore the hash index?',
      options: [
        'Hash indexes skip WAL logging, so the planner refuses to read them during sorted queries',
        'Hash buckets overflow once tokens exceed 32 bytes, forcing Postgres back to sequential scans',
        'Hash buckets map keys via a hash code, supporting only equality (=) and never sort order or ranges',
        'PostgreSQL reserves hash indexes strictly for JSONB columns and rejects text token keys',
      ],
      answer: 2,
      why: 'A <b>hash index</b> scatters keys across buckets by hash code. That makes exact <code>=</code> lookups fast, but destroys key ordering needed for <code>&lt;</code>, <code>&gt;</code>, and <code>ORDER BY</code>.',
    },
    {
      q: 'Settlement inserts 15-key JSONB webhooks into a GIN-indexed table. Most writes finish under 1 ms, then one insert spikes to 45 ms. What triggered the spike?',
      options: [
        'The pending list hit gin_pending_list_limit (4 MiB default) and flushed its batch into the main posting trees',
        'GIN rebuilt every posting list across the entire table from scratch because fastupdate was disabled',
        'A B+Tree page split cascaded to the root because JSONB keys exceeded PostgreSQL block_size',
        'PostgreSQL locked all rows in the heap table while sorting JSONB keys alphabetically inside each page',
      ],
      answer: 0,
      why: 'With <code>fastupdate = on</code>, GIN buffers new entries in a pending list up to <code>gin_pending_list_limit</code> (4 MiB default) to batch random posting-tree updates. The insert that fills the list pays the merge cost.',
    },
    {
      q: 'Fraud runs <code>WHERE merchant_name ILIKE \'%acme%\'</code> on 10 million merchants, and a B+Tree on <code>merchant_name</code> falls back to a full scan. Which index fixes this?',
      options: [
        'A GIN full-text index with to_tsvector, which matches arbitrary substrings inside words',
        'A hash index on lower(merchant_name) so substring lookups probe a single bucket',
        'A B+Tree with INCLUDE (merchant_id) so an index-only scan skips the heap table',
        'A GIN or GiST index using pg_trgm so 3-character trigram slices match inside strings',
      ],
      answer: 3,
      why: 'B+Trees only accelerate left-anchored patterns like <code>\'acme%\'</code>, and <code>to_tsvector</code> indexes whole stemmed words rather than substrings. Installing <code>pg_trgm</code> breaks strings into 3-character <b>trigrams</b> so GIN or GiST indexes match arbitrary substrings.',
    },
    {
      q: 'Settlement must guarantee no merchant gets two overlapping payout windows (<code>tsrange</code>) in time. Which index supports overlap predicates and an <code>EXCLUDE</code> constraint?',
      options: [
        'A BRIN index storing min and max timestamps across each 128-page heap range',
        'A GiST index whose balanced bounding tree handles range overlap (&&) predicates',
        'A hash index mapping each tsrange value into an exact 32-bit equality bucket',
        'A standard B+Tree sorting start times, which rejects overlapping ranges automatically',
      ],
      answer: 1,
      why: '<b>GiST</b> stores enclosing bounding boxes or intervals in internal pages, letting searches follow overlapping subtrees for <code>&amp;&amp;</code> queries and enforcing <code>EXCLUDE USING gist</code> rules (unlike B+Tree <code>UNIQUE</code> constraints, which only catch identical values).',
    },
    {
      q: 'Analytics creates a BRIN index on <code>created_at</code> for a 500 GiB table where rows are randomly updated and backfilled across old pages. Why does BRIN stop pruning blocks?',
      options: [
        'BRIN entries overflow shared_buffers (128 MiB default), forcing Postgres to drop the index',
        'BRIN only tracks the newest 128 heap pages and ignores older pages after VACUUM runs',
        'Scattered timestamps widen each range’s (min, max) bounds so almost every block matches queries',
        'Random heap updates convert a BRIN index automatically into a bloated B+Tree on disk',
      ],
      answer: 2,
      why: '<b>BRIN</b> only stores <code>(min, max)</code> per 128-page block range. Once physical row order on disk no longer correlates with <code>created_at</code>, every block range spans old and new times, defeating pruning.',
    },
  ],
  steps: [
    {
      short: 'B+Tree limit',
      chapter: 'setup',
      title: 'One B+Tree works cleanly until queries branch out',
      body: [
        'Meridian Pay relies on B+Tree indexes for primary lookups like <code>WHERE merchant_id = 1</code>. Each lookup descends a sorted tree in 1 ms and scans 1 row.',
        'New product features add flexible JSONB webhooks, substring name filters, full-text dispute notes, overlapping fraud windows, and billions of append-only audit rows.',
        'Assuming one B+Tree handles every data shape sets up slow scans and bloated memory.',
      ],
      callout: {
        kind: 'tip',
        text: 'Check <code>pg_relation_size</code> and <code>pg_stat_user_indexes</code> in PostgreSQL 17.12 to measure each index’s footprint and scan count.',
      },
      metrics: { idxMb: 64, rows: 1, queryMs: 1, maint: 'Low' },
      scene: scene(
        {
          checkout: checkout(),
          fraud: fraud(),
          analytics: analytics(),
          db: db(),
          idxZone: zone(620, 160, 336, 280, 'B+Tree · merchant_id', {
            tone: 'blue',
            sub: '64 MiB · 1D sorted keys',
          }),
          btreeLeaf: log(620, 98, 'Leaf keys', {
            labelAt: 'top',
            slots: 6,
            to: 6,
            keys: ['A', 'B', 'C', 'D', 'E', 'F'],
            offsets: false,
            tone: 'blue',
            sub: 'merchant_id order',
          }),
          workPanel: panel(620, 224, 'New Meridian Pay queries', [
            '+ WHERE merchant_id = 1 (fast)',
            '? payload @> \'{"channel":"card"}\'',
            '? name ILIKE \'%acme%\' · tsvector',
            '? tsrange && · 1B+ audit_logs',
          ]),
          heapZone: heapZone(),
          heapRow: heapRow({ cells: { 2: 'hot' } }),
        },
        {
          c2db: link('checkout', 'db', { label: 'id = 1', fromSide: 'r', toSide: 'l', toShift: -12 }),
          f2db: link('fraud', 'db', { label: 'ranges', fromSide: 'r', toSide: 'l', style: 'dashed' }),
          a2db: link('analytics', 'db', { label: 'JSONB', fromSide: 'r', toSide: 'l', toShift: 12, style: 'dashed' }),
          db2idx: link('db', 'idxZone', { label: 'B+Tree', fromSide: 'r', toSide: 'l' }),
          idx2heap: link('idxZone', 'heapZone', { label: 'TID', fromSide: 'b', toSide: 't' }),
        },
        [{ path: ['c2db', 'db2idx', 'idx2heap'], kind: 'query', keys: ['A'], bounce: true, back: 'ack', rate: 1.2 }],
      ),
    },
    {
      short: 'JSONB miss',
      chapter: 'problem',
      title: 'JSONB containment forces a full sequential scan',
      body: [
        'Checkout queries webhook logs for card events: <code>WHERE payload @> \'{"channel": "card"}\'</code>.',
        'Even with a B+Tree on <code>payload</code>, B+Trees sort whole JSON documents lexicographically from the outermost key. They cannot jump straight to nested keys inside a document.',
        'Postgres skips the B+Tree and runs a sequential scan across all 1,000,000 illustrative rows, spiking query latency to 850 ms.',
      ],
      callout: {
        kind: 'warn',
        text: 'A B+Tree can answer exact equality on an entire JSONB value, never nested containment like <code>@&gt;</code> or array membership.',
      },
      changes: [
        '− New Meridian Pay queries',
        '+ Why B+Tree skips JSONB @>',
        '~ Checkout filters payload @> card',
        '~ DB Engine falls back to full scan',
        '~ Rows scanned 1 → 1,000,000',
        '~ Query time 1 → 850 ms',
      ],
      metrics: { idxMb: 64, rows: { v: 1000000, tone: 'bad' }, queryMs: { v: 850, tone: 'bad' }, maint: 'Low' },
      scene: scene(
        {
          checkout: checkout({ sub: 'payload @> card', tags: [tag('B+Tree skipped', 'red')] }),
          fraud: fraud({ state: 'dim' }),
          analytics: analytics({ state: 'dim' }),
          db: db({ sub: 'seq scan fallback', state: 'hot', load: 0.92, tags: [tag('1M rows scanned', 'red')] }),
          idxZone: zone(620, 160, 336, 280, 'B+Tree · payload', {
            tone: 'slate',
            state: 'dim',
            sub: 'cannot read nested keys',
          }),
          btreeLeaf: log(620, 98, 'Leaf keys', {
            labelAt: 'top',
            slots: 6,
            to: 6,
            keys: ['A', 'B', 'C', 'D', 'E', 'F'],
            offsets: false,
            tone: 'slate',
            state: 'dim',
            sub: 'sorts whole JSON blobs only',
          }),
          missPanel: panel(620, 224, 'Why B+Tree skips JSONB @>', [
            '! sorts whole document top-down',
            '! nested "channel" sits anywhere',
            '! forced 1,000,000-row seq scan',
          ]),
          heapZone: heapZone({ tone: 'red', sub: 'reading all 8 KiB pages' }),
          heapRow: heapRow({ cells: { '0-5': 'hot' }, sub: '1,000,000 rows scanned' }),
        },
        {
          c2db: link('checkout', 'db', { label: '@> card', fromSide: 'r', toSide: 'l', tone: 'red' }),
          db2idx: link('db', 'idxZone', { label: 'skip', fromSide: 'r', fromShift: -10, toSide: 'l', style: 'off' }),
          db2heap: link('db', 'heapZone', { label: 'seq scan', fromSide: 'r', fromShift: 14, toSide: 'l', mid: 0.28, labelAt: 0.68, tone: 'red' }),
        },
        [{ path: ['c2db', 'db2heap'], kind: 'page', bounce: true, back: 'fail', rate: 2.0 }],
      ),
    },
    {
      short: 'Hash index',
      chapter: 'solution',
      title: 'Hash indexes probe exact keys in constant time',
      body: [
        'First, look at pure equality checks like <code>WHERE token = $1</code> on 64-byte API keys where sorting is never needed.',
        'A <span class="term">hash index</span> maps each key through a hash function straight to buckets for constant O(1) equality probes.',
        'It stores only a 32-bit hash instead of 64-byte tokens (an illustrative 38 MiB here) and is WAL-logged since PostgreSQL 10. Yet it supports only <code>=</code>, never <code>&lt;</code>, <code>&gt;</code>, or <code>ORDER BY</code>.',
      ],
      callout: {
        kind: 'insight',
        text: 'Use hash indexes when keys are wide, only <code>=</code> queries run, and saving memory matters more than range sorting.',
      },
      changes: [
        '− Fraud & Analytics',
        '− B+Tree · payload, Leaf keys & Why B+Tree skips JSONB @>',
        '+ Hash Index · O(1), Hash buckets & rules',
        '~ Index size 64 → 38 MiB',
        '~ Rows scanned 1,000,000 → 1',
        '~ Query time 850 → 1 ms',
      ],
      metrics: { idxMb: 38, rows: 1, queryMs: 1, maint: 'Low' },
      scene: scene(
        {
          checkout: checkout({ y: 245, sub: 'WHERE token = $1' }),
          db: db({ sub: 'hash mod B', load: 0.16 }),
          hashZone: zone(620, 160, 336, 280, 'Hash Index · O(1)', {
            tone: 'blue',
            sub: '32-bit hash · WAL-logged',
          }),
          hashBuckets: log(620, 98, 'Hash buckets', {
            labelAt: 'top',
            slots: 6,
            to: 6,
            keys: ['A', 'B', 'C', 'D', 'E', 'F'],
            cells: { 2: 'hot' },
            offsets: false,
            tone: 'blue',
            sub: 'O(1) direct bucket jump',
            marks: [mark(2, 'h(token)', 'blue', 'bottom')],
          }),
          hashPanel: panel(620, 226, 'Hash index rules', [
            '+ O(1) equality (=) probes',
            '+ smaller on wide UUIDs / tokens',
            '! no <, >, BETWEEN, or ORDER BY',
          ]),
          heapZone: heapZone({ sub: 'recheck collision on heap' }),
          heapRow: heapRow({ cells: { 4: 'hot' }, sub: '1 row fetched via TID' }),
        },
        {
          c2db: link('checkout', 'db', { label: '= token', fromSide: 'r', toSide: 'l' }),
          db2hash: link('db', 'hashZone', { label: 'hash', fromSide: 'r', toSide: 'l', tone: 'blue' }),
          hash2heap: link('hashZone', 'heapZone', { label: 'TID', fromSide: 'b', toSide: 't', tone: 'teal' }),
        },
        [{ path: ['c2db', 'db2hash', 'hash2heap'], kind: 'query', keys: ['C'], bounce: true, back: 'ack', rate: 1.4 }],
      ),
    },
    {
      short: 'GIN inverted',
      chapter: 'solution',
      title: 'GIN splits composite values into posting lists',
      body: [
        'A <span class="term">GIN</span> (Generalized Inverted Index) unpacks composite values like JSONB objects, arrays, or text into individual indexed keys.',
        'Each key points to a sorted <span class="term">posting list</span> of matching heap page locations where that key appears.',
        'For Checkout’s <code>payload @&gt; \'{"channel": "card"}\'</code> filter, Postgres jumps straight to <code>"card"</code>, reading 120 rows in 3 ms.',
      ],
      callout: {
        kind: 'tip',
        text: 'When a single token matches thousands of rows, GIN upgrades its posting list into an internal posting B+Tree.',
      },
      changes: [
        '− Hash Index · O(1), Hash buckets & rules',
        '+ GIN · Inverted Index, Key: "card", Posting list & lookup panel',
        '~ Index size 38 → 140 MiB',
        '~ Rows scanned 1 → 120',
        '~ Query time 1 → 3 ms',
        '~ Write cost Low → Med',
      ],
      metrics: {
        idxMb: { v: 140, tone: 'none' },
        rows: { v: 120, tone: 'good' },
        queryMs: { v: 3, tone: 'good' },
        maint: 'Med',
      },
      scene: scene(
        {
          checkout: checkout({ y: 245, sub: 'payload @> card' }),
          db: db({ sub: 'GIN key lookup', load: 0.2 }),
          ginZone: zone(620, 160, 336, 280, 'GIN · Inverted Index', {
            tone: 'blue',
            sub: 'keys → posting lists',
          }),
          ginEntry: box(522, 114, 'Key: "card"', {
            icon: 'search',
            tone: 'blue',
            sub: 'entry tree',
          }),
          postingList: log(708, 118, 'Posting list', {
            labelAt: 'top',
            slots: 4,
            to: 4,
            keys: ['A', 'C', 'D', 'F'],
            offsets: false,
            tone: 'teal',
            sub: 'sorted (page, slot)',
          }),
          ginPanel: panel(620, 226, 'GIN @> index lookup', [
            '+ indexes every JSONB key / array',
            '+ intersects posting lists fast',
            '+ 120 rows read vs 1M full scan',
          ]),
          heapZone: heapZone({ sub: 'fetch 120 matching TIDs' }),
          heapRow: heapRow({ cells: { 0: 'hot', 2: 'hot', 3: 'hot', 4: 'hot' }, sub: '120 matching rows' }),
        },
        {
          c2db: link('checkout', 'db', { label: '@> card', fromSide: 'r', toSide: 'l' }),
          db2gin: link('db', 'ginZone', { label: 'GIN', fromSide: 'r', toSide: 'l', tone: 'blue' }),
          entry2post: link('ginEntry', 'postingList', { label: 'TIDs', fromSide: 'r', toSide: 'l', tone: 'teal' }),
          gin2heap: link('ginZone', 'heapZone', { label: '120 TIDs', fromSide: 'b', toSide: 't', tone: 'teal' }),
        },
        [{ path: ['c2db', 'db2gin', 'gin2heap'], kind: 'query', keys: ['A', 'C'], bounce: true, back: 'ack', rate: 1.4 }],
      ),
    },
    {
      short: 'GIN pending',
      chapter: 'tradeoff',
      title: 'GIN batches writes in a pending list',
      body: [
        'Settlement inserts a webhook with 20 JSONB keys. Updating 20 posting lists synchronously per insert causes heavy random I/O.',
        'By default (<code>fastupdate = on</code>), Postgres buffers writes in a pending list up to <code>gin_pending_list_limit</code> (defaults to <code>4 MiB</code> / <code>4096 KiB</code>).',
        'Once that 4 MiB list fills, one unlucky writer batch-merges it into the posting trees, causing 45 ms latency spikes.',
      ],
      callout: {
        kind: 'warn',
        text: 'Readers scan both tree and pending list; disabling <code>fastupdate</code> avoids spikes at higher insert cost.',
      },
      changes: [
        '− Key: "card" & GIN @> index lookup',
        '+ Settlement, Pending list & batch trade-off panel',
        '~ Query time 3 → 45 ms (flush spike)',
        '~ Write cost Med → Batched',
      ],
      metrics: { idxMb: 140, rows: 120, queryMs: { v: 45, tone: 'warn' }, maint: 'Batched' },
      scene: scene(
        {
          checkout: checkout({ y: 155, sub: 'tree + pending' }),
          settlement: settlement({
            y: 345,
            sub: 'INSERT 20 keys',
            tags: [tag('4 MiB flush', 'amber')],
          }),
          db: db({ sub: 'fastupdate = on', load: 0.72 }),
          ginZone: zone(620, 160, 336, 280, 'GIN · Pending Flush', {
            tone: 'amber',
            sub: 'pending limit = 4 MiB',
          }),
          pendingList: log(526, 118, 'Pending list', {
            labelAt: 'top',
            slots: 4,
            to: 4,
            keys: ['A', 'B', 'C', 'D'],
            cells: { '0-3': 'hot' },
            offsets: false,
            tone: 'amber',
            sub: '4 MiB buffer',
          }),
          postingList: log(708, 118, 'Posting list', {
            labelAt: 'top',
            slots: 4,
            to: 4,
            keys: ['A', 'C', 'D', 'F'],
            offsets: false,
            tone: 'teal',
            sub: 'batch-merged',
          }),
          batchPanel: panel(620, 226, 'GIN pending list trade-off', [
            '> 20 JSONB keys buffered per row',
            '! gin_pending_list_limit = 4 MiB',
            '! full buffer triggers flush spike',
          ]),
          heapZone: heapZone({ sub: 'heap row + pending buffer' }),
          heapRow: heapRow({ cells: { 0: 'hot', 2: 'hot', 3: 'hot', 4: 'hot' }, sub: '120 matching rows' }),
        },
        {
          c2db: link('checkout', 'db', { label: 'read', fromSide: 'r', toSide: 'l', toShift: -10 }),
          s2db: link('settlement', 'db', { label: '20 keys', fromSide: 'r', toSide: 'l', toShift: 10, tone: 'amber' }),
          db2gin: link('db', 'ginZone', { label: 'batch', fromSide: 'r', toSide: 'l', tone: 'amber' }),
          pend2post: link('pendingList', 'postingList', { label: 'flush', fromSide: 'r', toSide: 'l', tone: 'amber' }),
          gin2heap: link('ginZone', 'heapZone', { label: '120 TIDs', fromSide: 'b', toSide: 't', tone: 'teal' }),
        },
        [
          { path: ['s2db', 'db2gin'], kind: 'record', keys: ['B', 'D'], rate: 1.6 },
          { path: ['c2db', 'db2gin', 'gin2heap'], kind: 'query', bounce: true, back: 'ack', rate: 1.0 },
        ],
      ),
    },
    {
      short: 'Trigrams',
      chapter: 'technique',
      title: 'Trigrams index substring ILIKE patterns',
      body: [
        'Fraud searches merchant names using leading wildcards: <code>WHERE name ILIKE \'%acme%\'</code>. A B+Tree only helps left-anchored prefixes like <code>\'acme%\'</code>.',
        'A <span class="term">trigram</span> is a 3-character slice extracted from text so an index can match substrings anywhere inside a string.',
        'Installing <code>pg_trgm</code> indexes slices (for <code>"acme"</code>: <code>"  a"</code>, <code>" ac"</code>, <code>"acm"</code>, <code>"cme"</code>, <code>"me "</code>) in GIN or GiST, returning 35 candidates in 4 ms.',
      ],
      callout: {
        kind: 'insight',
        text: 'Pick GIN with <code>gin_trgm_ops</code> for faster reads, or GiST with <code>gist_trgm_ops</code> for smaller size and fast nearest-similarity sorting.',
      },
      changes: [
        '− Checkout, Settlement, Pending list, Posting list & pending list trade-off',
        '+ Fraud, pg_trgm · GIN / GiST, Trigrams & Candidate TIDs',
        '~ Index size 140 → 95 MiB',
        '~ Rows scanned 120 → 35',
        '~ Query time 45 → 4 ms',
        '~ Write cost Batched → Med',
      ],
      metrics: { idxMb: 95, rows: 35, queryMs: 4, maint: 'Med' },
      scene: scene(
        {
          fraud: fraud({ y: 245, sub: "ILIKE '%acme%'" }),
          db: db({ sub: 'pg_trgm lookup', load: 0.18 }),
          trgmZone: zone(620, 160, 336, 280, 'pg_trgm · GIN / GiST', {
            tone: 'blue',
            sub: '3-char slices',
          }),
          trgmSlices: panel(620, 108, 'Trigrams for "acme"', [
            '> "  a", " ac", "acm", "cme", "me "',
            '+ matched via GIN or GiST index',
            '# B+Tree fails leading % wildcard',
          ]),
          trgmPost: log(620, 240, 'Candidate TIDs', {
            labelAt: 'top',
            slots: 5,
            to: 3,
            keys: ['A', 'C', 'E'],
            offsets: false,
            tone: 'teal',
            sub: '35 candidates → recheck',
          }),
          heapZone: heapZone({ sub: 'recheck ILIKE on heap' }),
          heapRow: heapRow({ cells: { 2: 'hot', 4: 'hot', 5: 'hot' }, sub: '35 candidate rows' }),
        },
        {
          f2db: link('fraud', 'db', { label: '%acme%', fromSide: 'r', toSide: 'l' }),
          db2trgm: link('db', 'trgmZone', { label: 'trgm', fromSide: 'r', toSide: 'l', tone: 'blue' }),
          trgm2heap: link('trgmZone', 'heapZone', { label: '35 TIDs', fromSide: 'b', toSide: 't', tone: 'teal' }),
        },
        [{ path: ['f2db', 'db2trgm', 'trgm2heap'], kind: 'query', keys: ['A', 'C', 'E'], bounce: true, back: 'ack', rate: 1.4 }],
      ),
    },
    {
      short: 'Full-text',
      chapter: 'technique',
      title: 'Full-text indexes stem words into tsvector lexemes',
      body: [
        'Analytics searches dispute notes with <code>note_tsv @@ to_tsquery(\'english\', \'refund\')</code>. Trigram matching checks raw characters and misses word variants like <code>"refunded"</code>.',
        'A <span class="term">full-text index</span> builds a GIN index over a <code>tsvector</code> column, indexing normalized word stems called lexemes for <code>@@</code> searches.',
        'Running <code>to_tsvector(\'english\', note)</code> drops stop words like <code>"the"</code> and stems <code>"refunded"</code> to <code>\'refund\'</code>, matching 42 notes in 3 ms.',
      ],
      callout: {
        kind: 'tip',
        text: '<code>default_text_search_config</code> defaults to <code>pg_catalog.simple</code> (no stemming), so pass <code>\'english\'</code> or configure your language explicitly.',
      },
      changes: [
        '− Fraud, pg_trgm · GIN / GiST, Trigrams & Candidate TIDs',
        '+ Analytics, Full-Text · GIN (tsvector), to_tsvector panel & Lexeme TIDs',
        '~ Index size 95 → 110 MiB',
        '~ Rows scanned 35 → 42',
        '~ Query time 4 → 3 ms',
      ],
      metrics: { idxMb: { v: 110, tone: 'none' }, rows: { v: 42, tone: 'none' }, queryMs: 3, maint: 'Med' },
      scene: scene(
        {
          analytics: analytics({ y: 245, sub: "@@ 'refund'" }),
          db: db({ sub: 'tsvector GIN', load: 0.18 }),
          ftsZone: zone(620, 160, 336, 280, 'Full-Text · GIN (tsvector)', {
            tone: 'blue',
            sub: 'lexemes via @@',
          }),
          ftsPanel: panel(620, 108, "to_tsvector('english', note)", [
            "'Merchant refunded the chargeback'",
            "+ 'merchant' 'refund' 'chargeback'",
            "# stop word 'the' dropped",
          ]),
          ftsPost: log(620, 240, 'Lexeme TIDs', {
            labelAt: 'top',
            slots: 5,
            to: 3,
            keys: ['B', 'D', 'F'],
            offsets: false,
            tone: 'teal',
            sub: '42 matching notes',
          }),
          heapZone: heapZone({ sub: 'fetch 42 matching notes' }),
          heapRow: heapRow({ cells: { 0: 'hot', 1: 'hot', 3: 'hot' }, sub: '42 dispute rows' }),
        },
        {
          a2db: link('analytics', 'db', { label: '@@ refund', fromSide: 'r', toSide: 'l' }),
          db2fts: link('db', 'ftsZone', { label: 'tsvector', fromSide: 'r', toSide: 'l', tone: 'blue' }),
          fts2heap: link('ftsZone', 'heapZone', { label: '42 TIDs', fromSide: 'b', toSide: 't', tone: 'teal' }),
        },
        [{ path: ['a2db', 'db2fts', 'fts2heap'], kind: 'query', keys: ['B', 'D', 'F'], bounce: true, back: 'ack', rate: 1.4 }],
      ),
    },
    {
      short: 'GiST ranges',
      chapter: 'solution',
      title: 'GiST trees index overlapping ranges and exclusions',
      body: [
        'Fraud checks overlapping payout windows (<code>tsrange &amp;&amp;</code>), IP subnets, and spatial boxes that lack a single 1D sort order.',
        '<span class="term">GiST</span> (Generalized Search Tree) builds a balanced tree whose internal nodes store enclosing bounding ranges that can overlap.',
        'Searching <code>[11..13]</code> visits overlapping subtrees in 2 ms and powers <code>EXCLUDE USING gist</code> constraints against overlapping windows.',
      ],
      callout: {
        kind: 'tip',
        text: 'Because GiST subtrees can overlap, one query may descend several branches unlike a B+Tree.',
      },
      changes: [
        '− Analytics, Full-Text · GIN (tsvector), to_tsvector panel & Lexeme TIDs',
        '+ Fraud, GiST · Bounding Tree (Root, Left, Right)',
        '~ Fraud queries window && tsrange',
        '~ Index size 110 → 85 MiB',
        '~ Rows scanned 42 → 18',
        '~ Query time 3 → 2 ms',
      ],
      metrics: { idxMb: 85, rows: 18, queryMs: 2, maint: 'Med' },
      scene: scene(
        {
          fraud: fraud({ y: 245, sub: 'window && 11..13' }),
          db: db({ sub: 'GiST bounding', load: 0.16 }),
          gistZone: zone(620, 160, 336, 280, 'GiST · Bounding Tree', {
            tone: 'blue',
            sub: 'overlapping subtrees',
          }),
          gistRoot: box(620, 92, 'Root [00:00..24:00]', {
            icon: 'split',
            tone: 'blue',
            sub: 'enclosing interval',
          }),
          gistL: box(532, 220, 'Left [00..14]', {
            icon: 'search',
            tone: 'teal',
            sub: 'hits [11..13]',
          }),
          gistR: box(708, 220, 'Right [10..24]', {
            icon: 'search',
            tone: 'teal',
            sub: 'hits [11..13]',
          }),
          heapZone: heapZone({ sub: 'EXCLUDE USING gist safe' }),
          heapRow: heapRow({ cells: { 1: 'hot', 3: 'hot' }, sub: '18 overlapping rows' }),
        },
        {
          f2db: link('fraud', 'db', { label: '&&', fromSide: 'r', toSide: 'l' }),
          db2gist: link('db', 'gistZone', { label: 'GiST', fromSide: 'r', toSide: 'l', tone: 'blue' }),
          r2l: link('gistRoot', 'gistL', { fromSide: 'b', fromShift: -20, toSide: 't', tone: 'teal' }),
          r2r: link('gistRoot', 'gistR', { fromSide: 'b', fromShift: 20, toSide: 't', tone: 'teal' }),
          gist2heap: link('gistZone', 'heapZone', { label: '18 TIDs', fromSide: 'b', toSide: 't', tone: 'teal' }),
        },
        [{ path: ['f2db', 'db2gist', 'gist2heap'], kind: 'query', keys: ['B', 'D'], bounce: true, back: 'ack', rate: 1.4 }],
      ),
    },
    {
      short: 'Audit bloat',
      chapter: 'problem',
      title: 'A B+Tree on billions of audit rows bloats RAM',
      body: [
        'Meridian Pay’s append-only audit log grows to billions of time-ordered rows. A standard B+Tree on <code>created_at</code> stores one entry per row.',
        'At billions of rows, that B+Tree balloons to an illustrative 18,000 MiB, dwarfing <code>shared_buffers</code> (128 MiB default).',
        'Every time-range filter and insert thrashes memory pages, hurting query time (38 ms) and raising write cost to High.',
      ],
      callout: {
        kind: 'warn',
        text: 'Indexing every single row of an append-only multi-billion-row table creates an index larger than RAM itself.',
      },
      changes: [
        '− Fraud, GiST · Bounding Tree, Root, Left, Right, Heap Table & Heap pages',
        '+ Settlement, Analytics, shared_buffers, bloated B+Tree & Audit Heap',
        '~ Index size 85 → 18,000 MiB',
        '~ Rows scanned 18 → 500',
        '~ Query time 2 → 38 ms',
        '~ Write cost Med → High',
      ],
      metrics: { idxMb: { v: 18000, tone: 'bad' }, rows: 500, queryMs: { v: 38, tone: 'warn' }, maint: 'High' },
      scene: scene(
        {
          settlement: settlement({ y: 155, sub: 'append time ↑' }),
          analytics: analytics({ y: 345, sub: 'created_at >= T5' }),
          db: db({ y: 155, sub: '18k MiB B+Tree', state: 'hot', load: 0.94 }),
          bufPool: bufPool({
            tone: 'red',
            state: 'hot',
            load: 0.96,
            sub: '128 MiB default',
            tags: [tag('cache thrash', 'red')],
          }),
          bigZone: zone(620, 160, 336, 280, 'B+Tree · 18,000 MiB', {
            tone: 'red',
            sub: '1 entry per row',
          }),
          bigBtree: box(620, 100, 'Billions of leaf keys', {
            icon: 'search',
            tone: 'red',
            state: 'hot',
            sub: 'exceeds shared_buffers',
          }),
          bigPanel: panel(620, 224, 'B+Tree cost on append logs', [
            '! stores 1 TID per audit row',
            '! 18,000 MiB thrashes 128 MiB RAM',
            '! every insert dirties tree pages',
          ]),
          auditZone: auditZone(),
          auditHeap: auditHeap({ cells: { 4: 'hot', 5: 'hot' } }),
        },
        {
          s2db: link('settlement', 'db', { label: 'write', fromSide: 'r', toSide: 'l', tone: 'red' }),
          a2buf: link('analytics', 'bufPool', { label: 'query', fromSide: 'r', toSide: 'l', tone: 'red' }),
          db2big: link('db', 'bigZone', { label: 'I/O', fromSide: 'r', toSide: 'l', tone: 'red' }),
          buf2db: link('bufPool', 'db', { label: 'evict', fromSide: 't', toSide: 'b', tone: 'red' }),
          big2audit: link('bigZone', 'auditZone', { label: '500 TIDs', fromSide: 'b', toSide: 't', tone: 'amber' }),
        },
        [
          { path: ['s2db', 'db2big'], kind: 'record', keys: ['F'], rate: 1.8 },
          { path: ['a2buf', 'buf2db', 'db2big', 'big2audit'], kind: 'page', bounce: true, back: 'ack', rate: 1.3 },
        ],
      ),
    },
    {
      short: 'BRIN blocks',
      chapter: 'solution',
      title: 'BRIN stores min and max per 128-page block range',
      body: [
        'A <span class="term">BRIN</span> (Block Range Index) stores only <code>(min, max)</code> summaries per contiguous range of heap pages rather than every individual row.',
        'With <code>pages_per_range</code> defaulting to 128 pages (1 MiB of heap per entry), index size shrinks from 18,000 MiB to 1 MiB.',
        'BRIN skips unrelated ranges in 5 ms, scanning ~1,024 rows in the matched block. Unsorted writes break pruning by widening every range.',
      ],
      callout: {
        kind: 'insight',
        text: 'BRIN trades single-row precision for tiny RAM usage. It works only when physical page order on disk correlates with the indexed column.',
      },
      changes: [
        '− B+Tree · 18,000 MiB, Billions of leaf keys & cost panel',
        '+ BRIN Index · 1 MiB, (min, max) table & Needs physical order',
        '~ shared_buffers healthy again',
        '~ Index size 18,000 → 1 MiB',
        '~ Rows scanned 500 → 1,024 (whole block range)',
        '~ Query time 38 → 5 ms',
        '~ Write cost High → Tiny',
      ],
      metrics: { idxMb: { v: 1, tone: 'good' }, rows: { v: 1024, tone: 'none' }, queryMs: { v: 5, tone: 'good' }, maint: 'Tiny' },
      scene: brinScene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Choosing the right PostgreSQL index',
      body: [
        `<ul class="takeaways">
          <li>A <b>hash index</b> speeds exact (<code>=</code>) lookups on wide keys, without ranges or <code>ORDER BY</code>.</li>
          <li><b>GIN</b> maps composite keys to <b>posting lists</b>, batching writes via <code>gin_pending_list_limit</code> (4 MiB).</li>
          <li><code>pg_trgm</code> matches 3-char <b>trigrams</b> for <code>ILIKE '%...%'</code>; <b>full-text indexes</b> stem <code>tsvector</code> lexemes for <code>@@</code> search.</li>
          <li><b>GiST</b> builds balanced bounding trees for range overlaps (<code>&amp;&amp;</code>) and <code>EXCLUDE</code> rules.</li>
          <li><b>BRIN</b> tracks <code>(min, max)</code> per 128-page range in tiny RAM when rows stay ordered.</li>
        </ul>`,
      ],
      callout: {
        kind: 'next',
        text: 'Next up: <b>The Query Planner, Statistics &amp; EXPLAIN</b>. How the cost-based optimizer picks scans and why stale stats fool it.',
      },
      metrics: { idxMb: { v: 1, tone: 'good' }, rows: { v: 1024, tone: 'none' }, queryMs: { v: 5, tone: 'good' }, maint: 'Tiny' },
      scene: brinScene,
    },
  ],
};
