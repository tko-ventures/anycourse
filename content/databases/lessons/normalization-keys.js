import { box, log, zone, panel, link, tag, mark, scene } from '../../../engine/kit.js';

// Shared Meridian Pay cast (icons & tones fixed per notes/databases/plan.md).
const checkout = (o = {}) =>
  box(o.x ?? 88, o.y ?? 145, 'Checkout', { icon: 'card', tone: 'orange', sub: 'writes payments', ...o });
const settlement = (o = {}) =>
  box(o.x ?? 88, o.y ?? 335, 'Settlement', { icon: 'bank', tone: 'green', sub: 'merchant edits', ...o });
const importJob = (o = {}) =>
  box(o.x ?? 88, o.y ?? 392, 'Import job', { icon: 'service', tone: 'blue', sub: 'bad merchant_id', ...o });
const db = (o = {}) =>
  box(o.x ?? 302, o.y ?? 245, 'DB Engine', { icon: 'db', tone: 'violet', sub: 'PostgreSQL 17.12', ...o });
const bufPool = (o = {}) =>
  box(o.x ?? 302, o.y ?? 365, 'shared_buffers', { icon: 'layers', tone: 'teal', sub: '128 MiB default', ...o });
const sqliteBox = (o = {}) =>
  box(o.x ?? 302, o.y ?? 392, 'SQLite 3.51.0', { icon: 'db', tone: 'amber', sub: 'PRAGMA=0 default', ...o });

const merchZone = (o = {}) =>
  zone(620, 126, 340, 204, 'Table: merchants', { tone: 'blue', sub: '1 row per merchant', ...o });
const merchRows = (keys, o = {}) =>
  log(620, 86, 'merchants', { slots: 5, to: keys.length, keys, labelAt: 'top', offsets: false, tone: 'blue', ...o });
const merchCols = (title, lines, o = {}) =>
  panel(620, 184, title, lines, { w: 308, ...o });

const txZone = (o = {}) =>
  zone(620, 374, 340, 204, 'Table: transactions', { tone: 'slate', sub: 'child payment rows', ...o });
const txRows = (keys, o = {}) =>
  log(620, 334, 'transactions', { slots: 5, to: keys.length, keys, labelAt: 'top', offsets: false, tone: 'orange', ...o });
const txCols = (title, lines, o = {}) =>
  panel(620, 432, title, lines, { w: 308, ...o });

const leafZone = (o = {}) =>
  zone(620, 245, 340, 420, 'B+Tree Leaves · UUIDv4', { tone: 'amber', sub: '8 KiB · scattered', ...o });
const leaf = (idY, label, keys, o = {}) =>
  log(636, idY, label, { slots: 4, to: keys.length, keys, offsets: false, tone: 'teal', ...o });

// Common links.
const c2db = (o = {}) => link('checkout', 'db', { label: 'INSERT', fromSide: 'r', toSide: 'l', toShift: -10, ...o });
const s2db = (o = {}) => link('settlement', 'db', { label: 'UPDATE', fromSide: 'r', toSide: 'l', toShift: 10, ...o });
const db2m = (o = {}) => link('db', 'merchZone', { label: 'parent', fromSide: 'r', fromShift: -12, toSide: 'l', mid: 0.45, labelAt: 0.35, ...o });
const db2tx = (o = {}) => link('db', 'txZone', { label: 'child', fromSide: 'r', fromShift: 12, toSide: 'l', mid: 0.45, labelAt: 0.35, ...o });

// Healthy normalized + historical snapshot scene (shared by Steps 9 and 10).
const finalScene = scene(
  {
    checkout: checkout({ sub: 'writes settled txn' }),
    settlement: settlement({ sub: 'fee 250 -> 200' }),
    db: db({ sub: 'FK idx · PRAGMA=1', load: 0.25, tags: [tag('0 gaps', 'green')] }),
    merchZone: merchZone({ sub: 'live reference' }),
    merchRows: merchRows(['A', 'B', 'C', 'D'], { cells: { 0: 'hot' } }),
    merchCols: merchCols('Live merchant rate (mutable)', [
      '> merchant A: fee_bps = 200',
      '# joined for new checkouts only',
    ]),
    txZone: txZone({ sub: 'idx_tx_merchant_id' }),
    txRows: txRows(['A', 'A', 'B', 'A', 'C'], { cells: { 0: 'hot' }, tone: 'teal' }),
    txCols: txCols('Intentional historical copy', [
      '+ snapshot_fee_bps = 250',
      '+ old invoice keeps 250 forever',
    ]),
  },
  {
    c2db: c2db({ label: 'copy fee' }),
    s2db: s2db({ label: '200 bps', tone: 'green' }),
    db2m: db2m({ label: 'live rate', tone: 'blue' }),
    db2tx: db2tx({ label: '92 B idx', tone: 'teal' }),
  },
  [
    { path: ['c2db', 'db2tx'], kind: 'record', keys: ['A', 'B'], bounce: true, back: 'ack', rate: 1.3 },
    { path: ['s2db', 'db2m'], kind: 'record', keys: ['A'], bounce: true, back: 'ack', rate: 0.7 },
  ],
);

export default {
  id: 'normalization-keys',
  title: 'Normalization, Keys & Referential Integrity',
  summary: 'Split redundant tables into 3NF schemas, pick cache-friendly keys, and enforce indexed foreign keys.',
  minutes: 10,
  level: 'beginner',
  metrics: [
    { key: 'anomalies', label: 'Update anomalies', better: 'lower' },
    { key: 'splits', label: 'Leaf splits', better: 'lower' },
    { key: 'rowBytes', label: 'Row width', unit: 'B', better: 'lower' },
    { key: 'gaps', label: 'Integrity gaps', better: 'lower' },
  ],
  legend: [
    ['record', 'row write'],
    ['query', 'read / scan'],
    ['page', 'page split / I/O'],
    ['lock', 'FK check / lock'],
    ['abort', 'blocked / error'],
    ['ack', 'ok'],
  ],
  goals: [
    { text: 'Why flat tables cause update, deletion, and insertion anomalies', step: 2 },
    { text: 'How normalization organizes tables through 1NF, 2NF, and 3NF', step: 3 },
    { text: 'Why compact surrogate keys beat mutable fields as primary keys', step: 4 },
    { text: 'Why random UUIDv4 triggers B+Tree leaf splits and cache thrash', step: 5 },
    { text: 'How foreign keys enforce referential integrity and why missing child indexes hurt', step: 7 },
    { text: 'When controlled denormalization preserves historical facts cleanly', step: 9 },
  ],
  quiz: [
    {
      q: 'Before normalizing, Meridian Pay stores <code>merchant_name</code> and <code>tier</code> on every <code>transactions</code> row. Merchant B upgrades from Free to Gold, while Merchant D signs up with zero transactions yet. What breaks?',
      options: [
        'PostgreSQL rejects any UPDATE unless transactions joins to a parent merchants table',
        'B+Tree indexes shrink transactions rows automatically by deduplicating repeated strings',
        'Partial edits leave conflicting tiers for B, and D cannot exist without a transaction row',
        'Autovacuum deletes Merchant D immediately because empty tier fields count as dead tuples',
      ],
      answer: 2,
      why: 'Wide flat tables tie merchant facts to payment rows. Updating 50,000 rows partially creates conflicting tiers (update anomaly), deleting the sole row loses a merchant (deletion anomaly), and D cannot exist before its first payment (insertion anomaly).',
    },
    {
      q: 'Meridian Pay switches the <code>transactions</code> primary key from <code>BIGINT</code> to random <code>UUIDv4</code> during an insert surge. Why do leaf splits spike and <code>shared_buffers</code> hit rates drop?',
      options: [
        'Random 128-bit keys scatter writes across B+Tree leaves, splitting pages and thrashing RAM',
        'PostgreSQL forces tables with UUIDv4 primary keys to run full sequential scans on every insert',
        'UUIDv4 automatically doubles block_size from 8192 bytes to 16 KiB inside shared_buffers',
        'Random suffix bits pack every new UUIDv4 record into the leftmost leaf page until it overflows',
      ],
      answer: 0,
      why: 'Random <code>UUIDv4</code> values land uniformly across the whole key range instead of appending to the rightmost leaf. Every leaf becomes a hot target, triggering frequent page splits and thrashing <code>shared_buffers</code> (<code>128 MiB</code> default). Time-ordered <code>UUIDv7</code> or <code>BIGINT</code> restores rightmost append locality.',
    },
    {
      q: 'Deleting one inactive test merchant in PostgreSQL 17.12 stalls queries across the 5-million-row <code>transactions</code> table. Why did the same parent <code>DELETE</code> stay fast on MySQL InnoDB?',
      options: [
        'PostgreSQL disables referential checks during DELETE unless autovacuum cleans dead tuples first',
        'InnoDB stores child foreign key rows directly inside the parent table without checking children',
        'PostgreSQL increases block_size to 16 KiB during parent deletes to buffer child rows',
        'InnoDB auto-indexes child foreign key columns, whereas PostgreSQL runs a full child scan',
      ],
      answer: 3,
      why: 'Before deleting a parent merchant, the database checks whether any child <code>transactions</code> rows still reference it. InnoDB creates a child index automatically, while PostgreSQL does not. Without a manual index on <code>transactions (merchant_id)</code>, PostgreSQL scans all 5M child rows.',
    },
    {
      q: 'An engineer tests Meridian Pay’s normalized schema in SQLite 3.51.0 and inserts a transaction with non-existent <code>merchant_id = 999</code> with zero errors. Why did SQLite allow the orphan row?',
      options: [
        'SQLite only validates foreign keys on BIGINT primary keys, never on UUIDv7 columns',
        'PRAGMA foreign_keys defaults to 0 (OFF) per connection unless enabled explicitly',
        'SQLite defers all referential integrity checks until the transaction commits and fsyncs',
        'Transactions must declare UNIQUE on merchant_id before SQLite enforces foreign keys',
      ],
      answer: 1,
      why: 'In SQLite 3.51.0, <code>PRAGMA foreign_keys</code> defaults to <code>0</code> (<code>OFF</code>) on every connection for backwards compatibility. Execute <code>PRAGMA foreign_keys = 1;</code> on each connection so SQLite rejects orphan child rows.',
    },
    {
      q: 'Merchant A’s negotiated fee drops from 250 bps to 200 bps on Tuesday, yet Monday’s settled invoices must always display 250 bps. How should the schema model this?',
      options: [
        'Store fee_bps only in merchants and rely on a live foreign key join for Monday’s invoices',
        'Copy every merchant column back onto transactions and drop the merchants table',
        'Keep merchants.fee_bps for live rates and copy snapshot_fee_bps onto each settled row',
        'Replace the foreign key with a partial index so Monday rows keep reading the old fee',
      ],
      answer: 2,
      why: 'Joining to <code>merchants.fee_bps</code> reads the current rate, which would silently alter Monday’s settled invoices. Storing <code>snapshot_fee_bps</code> on <code>transactions</code> is intentional denormalization for historical facts while live merchant fields stay normalized.',
    },
  ],
  steps: [
    {
      short: 'Flat table',
      chapter: 'setup',
      title: 'Early Meridian Pay puts every field in one flat table',
      body: [
        'Early Meridian Pay puts payments in one wide <code>transactions</code> table. Every row duplicates <code>merchant_code</code>, <code>merchant_name</code>, and <code>tier</code> beside <code>amount_cents</code>.',
        'At small scale inserts skip joins, yet repeated strings bloat each row to an illustrative <code>240 B</code>. Missing an immutable row ID, parent link check, and positive-amount rule leaves <code>3</code> integrity gaps.',
      ],
      callout: {
        kind: 'tip',
        text: 'Repeating merchant fields on every payment works briefly, until merchants rename, upgrade, or join before their first sale.',
      },
      metrics: { anomalies: 0, splits: 2, rowBytes: 240, gaps: 3 },
      scene: scene(
        {
          checkout: checkout({ sub: 'inserts txns' }),
          settlement: settlement({ sub: 'reads payouts' }),
          db: db({ sub: '1 wide flat table', load: 0.25 }),
          txZone: zone(620, 245, 340, 420, 'Table: transactions', { tone: 'slate', sub: '240 B / row (illustrative)' }),
          txRows: log(620, 118, 'transactions', { slots: 5, to: 5, keys: ['A', 'A', 'B', 'A', 'C'], labelAt: 'top', offsets: false, tone: 'orange' }),
          txCols: panel(620, 232, 'Duplicated columns per row', [
            '> 101 | A | Acme | Gold | $49',
            '> 102 | A | Acme | Gold | $82',
            '> 103 | B | Bean | Free | $15',
          ], { w: 308 }),
          txPanel: panel(620, 380, 'Wide row breakdown', [
            '  payment columns:     96 B',
            '  merchant repeats:  +144 B',
            '# total row width:    240 B',
          ], { w: 308 }),
        },
        {
          c2db: c2db({ label: 'INSERT' }),
          s2db: s2db({ label: 'SELECT' }),
          db2tx: db2tx({ label: '240 B', labelAt: 0.5 }),
        },
        [
          { path: ['c2db', 'db2tx'], kind: 'record', keys: ['A', 'B'], bounce: true, back: 'ack', rate: 1.2 },
          { path: ['s2db', 'db2tx'], kind: 'query', bounce: true, back: 'ack', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Anomalies',
      chapter: 'problem',
      title: 'Why flat tables trigger update, deletion, and insertion anomalies',
      body: [
        'Merchant <code>A</code> upgrades across an illustrative <code>50,000</code> rows. A partial update leaves both <code>Gold</code> and <code>Free</code> for <code>A</code> (an update anomaly).',
        'Deleting Merchant <code>C</code>’s sole payment erases <code>C</code> altogether (a deletion anomaly). New Merchant <code>D</code> cannot register without a payment (an insertion anomaly), leaving <code>3</code> anomalies.',
      ],
      callout: {
        kind: 'warn',
        text: 'Mixing two entities (merchants and payments) in one table makes edits, deletes, and inserts collide.',
      },
      changes: [
        '~ Checkout blocked onboarding D; Settlement hits partial edit on A',
        '~ Update anomalies 0 → 3',
      ],
      metrics: { anomalies: { v: 3, tone: 'bad' }, splits: 2, rowBytes: 240, gaps: 3 },
      scene: scene(
        {
          checkout: checkout({ sub: 'onboard D', tags: [tag('insert D fails', 'red')] }),
          settlement: settlement({ sub: 'edit A · del C', tags: [tag('50k row edit', 'red')] }),
          db: db({ sub: '3 anomaly traps', load: 0.88, state: 'hot', tags: [tag('corrupt state', 'red')] }),
          txZone: zone(620, 245, 340, 420, 'Table: transactions', { tone: 'amber', sub: 'conflicting facts' }),
          txRows: log(620, 114, 'transactions', {
            slots: 5,
            to: 5,
            keys: ['A', 'A', 'B', 'A', 'C'],
            cells: { 0: 'hot', 1: 'abort', 4: 'gone' },
            marks: [mark(0, 'Gold', 'green', 'bottom'), mark(1, 'Free!', 'red', 'bottom'), mark(4, 'C gone', 'red', 'bottom')],
            labelAt: 'top',
            offsets: false,
            tone: 'orange',
          }),
          txCols: panel(620, 246, 'Conflicting rows for A & C', [
            '! 101 | A | Acme | Gold | $49',
            '! 102 | A | Acme | Free | $82',
            '! 105 | C | erased on delete',
          ], { w: 308 }),
          txPanel: panel(620, 388, 'Three anomaly traps', [
            '! Update: A has Gold & Free',
            '! Delete: removing txn drops C',
            '! Insert: cannot add D early',
          ], { w: 308 }),
        },
        {
          c2db: c2db({ label: 'add D', style: 'fail' }),
          s2db: s2db({ label: 'edit 50k', tone: 'red' }),
          db2tx: db2tx({ label: '3 traps', tone: 'red', labelAt: 0.5 }),
        },
        [
          { path: ['c2db'], kind: 'abort', rate: 0.9 },
          { path: ['s2db', 'db2tx'], kind: 'record', keys: ['A'], rate: 1.5 },
        ],
      ),
    },
    {
      short: '1NF–3NF',
      chapter: 'solution',
      title: 'Normalization splits repeating fields into 1NF–3NF tables',
      body: [
        'Splitting duplicated attributes across focused tables so each fact lives in one place is called <span class="term">normalization</span>.',
        '1NF keeps values atomic, 2NF removes partial-key dependencies, and 3NF ties non-key columns solely to the key. Splitting <code>merchants</code> from <code>transactions</code> drops anomalies to <code>0</code> and row width to <code>96 B</code>.',
      ],
      callout: {
        kind: 'insight',
        text: 'Remember 3NF as “the key, the whole key, and nothing but the key”: store each merchant fact once on <code>merchants</code>.',
      },
      changes: [
        '+ Table: merchants',
        '− Three anomaly traps',
        '+ 3NF transaction columns',
        '~ Update anomalies 3 → 0',
        '~ Row width 240 → 96 B',
      ],
      metrics: { anomalies: 0, splits: 2, rowBytes: 96, gaps: 3 },
      scene: scene(
        {
          checkout: checkout({ sub: 'txn + code' }),
          settlement: settlement({ sub: 'edit A · add D' }),
          db: db({ sub: '2 clean 3NF tables', load: 0.25 }),
          merchZone: merchZone(),
          merchRows: merchRows(['A', 'B', 'C', 'D']),
          merchCols: merchCols('3NF merchant columns', [
            '+ merchant_code | name | tier',
            '# 1NF atomic · 2NF/3NF key-only',
          ]),
          txZone: txZone({ sub: '96 B / row (illustrative)' }),
          txRows: txRows(['A', 'A', 'B', 'A', 'C']),
          txCols: txCols('3NF transaction columns', [
            '+ txn_id | merchant_code | amount',
            '# row width drops 240 -> 96 B',
          ]),
        },
        {
          c2db: c2db({ label: 'INSERT' }),
          s2db: s2db({ label: 'edit A', tone: 'green' }),
          db2m: db2m({ label: '1 row', tone: 'blue' }),
          db2tx: db2tx({ label: '96 B row', tone: 'teal' }),
        },
        [
          { path: ['c2db', 'db2tx'], kind: 'record', keys: ['A', 'B'], bounce: true, back: 'ack', rate: 1.2 },
          { path: ['s2db', 'db2m'], kind: 'record', keys: ['D', 'A'], bounce: true, back: 'ack', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Surrogate PK',
      chapter: 'technique',
      title: 'Stable surrogate keys beat mutable fields as primary keys',
      body: [
        'A <span class="term">primary key</span> uniquely identifies every row in a table and cannot be null or duplicated. Mutable business keys like <code>email</code> or <code>merchant_code</code> force cascading updates when renamed.',
        'A <span class="term">surrogate key</span> is a compact, database-generated identifier with no business meaning, so it never changes when codes do. Using an 8-byte <code>BIGINT</code> shrinks rows to <code>80 B</code> and closes the row-ID gap (<code>2</code> gaps left).',
      ],
      callout: {
        kind: 'tip',
        text: 'Use an immutable 8-byte <code>BIGINT</code> (<code>GENERATED ALWAYS AS IDENTITY</code>) as the primary key and keep <code>merchant_code</code> in a unique column.',
      },
      changes: [
        '~ Switch merchants to 8-byte BIGINT surrogate key',
        '~ Row width 96 → 80 B',
        '~ Integrity gaps 3 → 2',
      ],
      metrics: { anomalies: 0, splits: 2, rowBytes: 80, gaps: 2 },
      scene: scene(
        {
          checkout: checkout({ sub: 'stores 8 B id' }),
          settlement: settlement({ sub: 'rebrands A code' }),
          db: db({ sub: '8 B BIGINT identity', load: 0.22 }),
          merchZone: merchZone({ sub: 'immutable PK' }),
          merchRows: merchRows(['A', 'B', 'C', 'D'], {
            marks: [mark(0, 'id=1..4 (8 B)', 'blue', 'bottom')],
          }),
          merchCols: merchCols('Natural vs surrogate key', [
            '+ merchant_id BIGINT PRIMARY KEY',
            '# code renames stay 1-row updates',
          ]),
          txZone: txZone({ sub: '80 B / row (illustrative)' }),
          txRows: txRows(['A', 'A', 'B', 'A', 'C']),
          txCols: txCols('Compact child reference', [
            '+ txn_id | merchant_id | amount',
            '# saves 16 B vs string code',
          ]),
        },
        {
          c2db: c2db({ label: 'use id' }),
          s2db: s2db({ label: 'rename', tone: 'green' }),
          db2m: db2m({ label: '1 row', tone: 'blue' }),
          db2tx: db2tx({ label: '80 B row', tone: 'teal' }),
        },
        [
          { path: ['c2db', 'db2tx'], kind: 'record', keys: ['A', 'B'], bounce: true, back: 'ack', rate: 1.2 },
          { path: ['s2db', 'db2m'], kind: 'record', keys: ['A'], bounce: true, back: 'ack', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'UUIDv4 splits',
      chapter: 'problem',
      title: 'Random UUIDv4 keys trigger B+Tree leaf splits and cache thrash',
      body: [
        'Switching <code>txn_id</code> to random 16-byte <code>UUIDv4</code> widens child rows to <code>88 B</code> and scatters inserts uniformly across every <code>8192 bytes</code> (default <code>block_size</code>) B+Tree leaf.',
        'Mid-page inserts split leaves half-empty (<code>48</code> splits, illustrative) and thrash hot frames out of <code>shared_buffers</code> (<code>128 MiB</code> default).',
      ],
      callout: {
        kind: 'warn',
        text: 'Random <code>UUIDv4</code> keys destroy insert locality: once the B+Tree outgrows <code>shared_buffers</code>, writes trigger cold reads and splits.',
      },
      changes: [
        '− Table: merchants & Table: transactions (surrogate key and child reference panels)',
        '+ shared_buffers & B+Tree Leaves · UUIDv4',
        '~ Leaf splits 2 → 48',
        '~ Row width 80 → 88 B',
      ],
      metrics: { anomalies: 0, splits: { v: 48, tone: 'bad' }, rowBytes: 88, gaps: 2 },
      scene: scene(
        {
          checkout: checkout({ y: 120, sub: 'random UUIDv4' }),
          settlement: settlement({ y: 260, sub: 'new merchants v4' }),
          db: db({ x: 302, y: 185, state: 'hot', load: 0.92, sub: 'random leaf writes', tags: [tag('48 splits', 'red')] }),
          bufPool: bufPool({ tone: 'red', state: 'hot', sub: '128 MiB · thrash' }),
          leafZone: leafZone(),
          leaf0: leaf(118, 'Leaf 0', ['F', 'B', 'D', 'A'], { cells: { 1: 'hot', 3: 'abort' }, tone: 'red', sub: 'split · 50%' }),
          leaf1: leaf(210, 'Leaf 1', ['C', 'F', 'B', 'E'], { cells: { 0: 'hot', 2: 'abort' }, tone: 'red', sub: 'split · 50%' }),
          leaf2: leaf(302, 'Leaf 2', ['E', 'A', 'F', 'C'], { cells: { 1: 'hot', 3: 'abort' }, tone: 'red', sub: 'split · 50%' }),
          leafInfo: panel(620, 396, 'Random 16 B key impact', [
            '! writes scatter across all leaves',
            '! pages ~50% full · RAM misses',
          ], { w: 308 }),
        },
        {
          c2db: c2db({ label: 'v4', tone: 'red' }),
          s2db: s2db({ label: 'v4', tone: 'red' }),
          db2buf: link('db', 'bufPool', { label: 'evicts', fromSide: 'b', toSide: 't', tone: 'red' }),
          db2l0: link('db', 'leaf0', { label: 'hit 0', fromSide: 'r', fromShift: -12, toSide: 'l', mid: 0.34, labelAt: 0.72, tone: 'red' }),
          db2l1: link('db', 'leaf1', { label: 'hit 1', fromSide: 'r', toSide: 'l', mid: 0.34, labelAt: 0.72, tone: 'red' }),
          db2l2: link('db', 'leaf2', { label: 'hit 2', fromSide: 'r', fromShift: 12, toSide: 'l', mid: 0.34, labelAt: 0.72, tone: 'red' }),
        },
        [
          { paths: [['c2db', 'db2l0'], ['s2db', 'db2l1'], ['c2db', 'db2l2']], kind: 'page', keys: ['F', 'C', 'A'], rate: 2.2 },
          { path: ['db2buf'], kind: 'page', rate: 1.5 },
        ],
      ),
    },
    {
      short: 'UUIDv7 order',
      chapter: 'solution',
      title: 'Time-ordered UUIDv7 and BIGINT restore sequential leaf locality',
      body: [
        'Using <code>UUIDv7</code> (a 48-bit millisecond timestamp prefix plus random suffix bits, via app or extension) keeps opaque 16-byte global IDs.',
        'Monotonic timestamps append new rows to the rightmost B+Tree leaf, keeping earlier leaves packed, hot tail cached in <code>shared_buffers</code>, and leaf splits down to <code>2</code>.',
      ],
      callout: {
        kind: 'tip',
        text: 'Pick <code>BIGINT</code> (8 B) for compact internal keys, or time-ordered <code>UUIDv7</code> (16 B) for unguessable client IDs without B+Tree thrash.',
      },
      changes: [
        '~ Switch to time-ordered UUIDv7; new rows append to Leaf 2',
        '~ Leaf splits 48 → 2',
      ],
      metrics: { anomalies: 0, splits: 2, rowBytes: 88, gaps: 2 },
      scene: scene(
        {
          checkout: checkout({ y: 120, sub: 'ordered UUIDv7' }),
          settlement: settlement({ y: 260, sub: 'monotonic keys' }),
          db: db({ x: 302, y: 185, load: 0.26, sub: 'rightmost append', tags: [tag('2 splits', 'green')] }),
          bufPool: bufPool({ sub: '1 hot tail pinned' }),
          leafZone: leafZone({ tone: 'blue', label: 'B+Tree Leaves · UUIDv7', sub: '8 KiB · packed' }),
          leaf0: leaf(118, 'Leaf 0', ['A', 'B', 'C', 'D'], { cells: { '0-3': 'dim' }, sub: 'packed · cold' }),
          leaf1: leaf(210, 'Leaf 1', ['E', 'F', 'A', 'B'], { cells: { '0-3': 'dim' }, sub: 'packed · cold' }),
          leaf2: leaf(302, 'Leaf 2', ['C', 'D', 'E'], { cells: { 2: 'hot' }, sub: 'rightmost tail' }),
          leafInfo: panel(620, 396, 'UUIDv7 (48-bit time + random)', [
            '+ inserts append cleanly to Leaf 2',
            '+ earlier pages stay ~100% full',
          ], { w: 308 }),
        },
        {
          c2db: c2db({ label: 'v7' }),
          s2db: s2db({ label: 'v7', tone: 'green' }),
          db2buf: link('db', 'bufPool', { label: 'tail hit', fromSide: 'b', toSide: 't', tone: 'teal' }),
          db2l2: link('db', 'leaf2', { label: 'append right', fromSide: 'r', toSide: 'l', mid: 0.35, labelAt: 0.68, tone: 'teal' }),
        },
        [
          { path: ['c2db', 'db2l2'], kind: 'record', keys: ['C', 'D', 'E'], bounce: true, back: 'ack', rate: 1.4 },
          { path: ['s2db', 'db2buf'], kind: 'query', bounce: true, back: 'ack', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Foreign keys',
      chapter: 'solution',
      title: 'Foreign keys and constraints enforce referential integrity in the engine',
      body: [
        'A <span class="term">foreign key</span> constrains non-null values in a child column to exist in a parent table’s primary or unique key.',
        'Adding <code>merchant_id REFERENCES merchants</code>, <code>UNIQUE (merchant_code)</code>, and <code>CHECK (amount_cents &gt; 0)</code> closes gaps (<code>0</code>). Enforcing <span class="term">referential integrity</span> guarantees every non-null child reference points to an existing parent row.',
      ],
      callout: {
        kind: 'insight',
        text: 'Application code has bugs and backfill scripts; database constraints protect every caller identically.',
      },
      changes: [
        '− shared_buffers, Leaf 0–2 & B+Tree Leaves · UUIDv7',
        '+ Import job blocked by constraints',
        '+ Table: merchants & Table: transactions with FK + CHECK',
        '~ Integrity gaps 2 → 0',
      ],
      metrics: { anomalies: 0, splits: 2, rowBytes: 88, gaps: 0 },
      scene: scene(
        {
          checkout: checkout({ y: 105, sub: 'valid merchant_id' }),
          settlement: settlement({ y: 245, sub: 'checks UNIQUE' }),
          importJob: importJob({ tags: [tag('FK rejected!', 'amber')] }),
          db: db({ sub: 'enforces FK + CHECK', load: 0.25, tags: [tag('0 gaps', 'green')] }),
          merchZone: merchZone(),
          merchRows: merchRows(['A', 'B', 'C', 'D']),
          merchCols: merchCols('Parent constraints', [
            '+ PRIMARY KEY (merchant_id)',
            '+ UNIQUE (merchant_code)',
          ]),
          txZone: txZone({ sub: 'FK + CHECK active' }),
          txRows: txRows(['A', 'A', 'B', 'A', 'C']),
          txCols: txCols('Child constraints', [
            '+ FK -> merchants(merchant_id)',
            '+ CHECK (amount_cents > 0)',
          ]),
        },
        {
          c2db: c2db({ label: 'valid' }),
          s2db: s2db({ label: 'check' }),
          i2db: link('importJob', 'db', { label: 'id=999', fromSide: 'r', toSide: 'l', toShift: 22, style: 'fail' }),
          db2m: db2m({ label: 'verify PK', tone: 'blue' }),
          db2tx: db2tx({ label: 'FK + CHECK', tone: 'teal' }),
        },
        [
          { path: ['c2db', 'db2tx'], kind: 'record', keys: ['A', 'D'], bounce: true, back: 'ack', rate: 1.3 },
          { path: ['i2db'], kind: 'abort', rate: 1.0 },
        ],
      ),
    },
    {
      short: 'FK index trap',
      chapter: 'problem',
      title: 'Missing child foreign key indexes and SQLite’s default off switch',
      body: [
        'Deleting test merchant <code>D</code> holds its parent row lock while running a sequential scan across <code>5M</code> child rows. Unlike MySQL InnoDB, PostgreSQL does not auto-index child foreign keys, so index <code>transactions (merchant_id)</code> yourself.',
        'In SQLite 3.51.0, <code>PRAGMA foreign_keys</code> defaults to <code>0</code> (<code>OFF</code>), leaving <code>1</code> integrity gap per connection unless enabled.',
      ],
      callout: {
        kind: 'warn',
        text: 'Index child foreign keys in PostgreSQL to stop multi-million-row delete scans, and run <code>PRAGMA foreign_keys = 1;</code> per SQLite connection.',
      },
      changes: [
        '− Import job, Table: merchants & parent/child constraint panels',
        '+ Why parent DELETE stalls PG and SQLite 3.51.0 FK caveat',
        '~ Integrity gaps 0 → 1',
      ],
      metrics: { anomalies: 0, splits: 2, rowBytes: 88, gaps: { v: 1, tone: 'warn' } },
      scene: scene(
        {
          checkout: checkout({ y: 115, state: 'dim', sub: 'waits on lock' }),
          settlement: settlement({ y: 275, sub: 'DELETE merchant D', tags: [tag('slow DELETE', 'red')] }),
          db: db({ y: 195, state: 'hot', load: 0.94, sub: 'PG: no auto FK idx', tags: [tag('5M seq scan', 'red')] }),
          sqliteBox: sqliteBox(),
          txZone: txZone({ y: 158, h: 242, tone: 'amber', label: 'PG 17.12 · transactions', sub: '5M rows · no FK idx' }),
          txRows: txRows(['A', 'A', 'B', 'A', 'C'], { y: 112, cells: { '0-4': 'hot' }, tone: 'red' }),
          txTrap: panel(620, 218, 'Why parent DELETE stalls PG', [
            '! PG lacks auto child FK index',
            '+ InnoDB auto-indexes child FKs',
          ], { w: 308 }),
          sqlitePanel: panel(620, 392, 'SQLite 3.51.0 FK caveat', [
            '! PRAGMA foreign_keys = 0 (default)',
            '> set = 1 on every new connection',
            '# else orphan child rows insert',
          ], { w: 340 }),
        },
        {
          c2db: c2db({ label: 'blocked', style: 'fail' }),
          s2db: s2db({ label: 'DEL D', tone: 'red' }),
          db2tx: link('db', 'txZone', { label: '5M scan', fromSide: 'r', toSide: 'l', tone: 'red', labelAt: 0.5 }),
          sql2p: link('sqliteBox', 'sqlitePanel', { label: 'OFF', fromSide: 'r', toSide: 'l', style: 'dashed', tone: 'amber' }),
        },
        [
          { path: ['s2db', 'db2tx'], kind: 'lock', rate: 1.5 },
          { path: ['c2db'], kind: 'abort', rate: 0.8 },
          { path: ['sql2p'], kind: 'abort', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Fee snapshot',
      chapter: 'tradeoff',
      title: 'Controlled denormalization preserves immutable historical facts',
      body: [
        'Adding the child index and enabling <code>PRAGMA foreign_keys = 1</code> closes the final gap (<code>1 → 0</code>).',
        'When Merchant <code>A</code> drops from <code>250</code> to <code>200</code> bps, joining old invoices to <code>merchants.fee_bps</code> would alter history. Copying <code>snapshot_fee_bps</code> onto settled rows (<code>88 → 92 B</code>, illustrative) keeps past invoices frozen.',
      ],
      callout: {
        kind: 'insight',
        text: 'Denormalize deliberately for immutable point-in-time facts (invoiced fees, shipping addresses), never out of laziness.',
      },
      changes: [
        '− SQLite 3.51.0, SQLite FK caveat & parent DELETE stall panels',
        '+ Table: merchants & Intentional historical copy',
        '~ Child FK indexed & PRAGMA foreign_keys = 1 enabled',
        '~ Row width 88 → 92 B',
        '~ Integrity gaps 1 → 0',
      ],
      metrics: { anomalies: 0, splits: 2, rowBytes: { v: 92, tone: 'none' }, gaps: 0 },
      scene: finalScene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Normalization, keys, and referential integrity, summed up',
      body: [
        `<ul class="takeaways">
          <li><b>Normalization</b> (1NF–3NF) separates independent entities so updates touch one row and anomalies vanish.</li>
          <li>Immutable <b>surrogate keys</b> (<code>BIGINT</code> or <code>UUIDv7</code>) beat mutable business fields as primary keys.</li>
          <li>Random <code>UUIDv4</code> splits B+Tree leaves and thrashes <code>shared_buffers</code> (<code>128 MiB</code> default).</li>
          <li>Enforce <b>referential integrity</b> with <b>foreign keys</b>, <code>UNIQUE</code>, and <code>CHECK</code>; index PG child FKs and set SQLite <code>PRAGMA foreign_keys = 1</code>.</li>
          <li>Use controlled denormalization only to freeze historical facts like <code>snapshot_fee_bps</code>.</li>
        </ul>`,
      ],
      callout: {
        kind: 'next',
        text: 'Next up: <b>Semi-Structured Data, Enums &amp; Append-Only Ledgers</b>. Mixing relational columns with JSONB, TOAST storage, double-entry ledgers, and soft-delete traps.',
      },
      metrics: { anomalies: 0, splits: 2, rowBytes: { v: 92, tone: 'none' }, gaps: 0 },
      scene: finalScene,
    },
  ],
};
