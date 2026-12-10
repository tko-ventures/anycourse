import { box, log, zone, panel, link, tag, mark, scene } from '../../../engine/kit.js';

// The cast: helpers for recurring Meridian Pay actors so each step only states what differs.
const users = (o = {}) => box(95, 195, 'Merchants', { icon: 'users', tone: 'slate', sub: 'API callers', ...o });
const api = (o = {}) => box(315, 195, 'Payment API', { icon: 'card', tone: 'orange', sub: 'line parser', ...o });
const w1 = (x = 110, y = 115, o = {}) => box(x, y, 'Worker 1', { icon: 'service', tone: 'blue', sub: 'payout -$100', ...o });
const w2 = (x = 110, y = 265, o = {}) => box(x, y, 'Worker 2', { icon: 'service', tone: 'blue', sub: 'payout -$50', ...o });

const checkout = (o = {}) => box(95, 90, 'Checkout', { icon: 'card', tone: 'orange', sub: 'payments', ...o });
const settlement = (o = {}) => box(95, 245, 'Settlement', { icon: 'bank', tone: 'green', sub: 'payouts', ...o });
const reporting = (o = {}) => box(95, 390, 'Reporting', { icon: 'chart', tone: 'violet', sub: 'daily totals', ...o });

const diskZone = (o = {}) => zone(635, 175, 280, 210, 'Local Disk', { tone: 'teal', sub: 'plain CSV', ...o });
const csv = (o = {}) => log(635, 150, 'balances.csv', { slots: 6, to: 6, keys: 'ABCDEF'.split(''), offsets: false, labelAt: 'top', tone: 'orange', sub: '100 rows · 12 KiB', ...o });

const dbZone = (o = {}) => zone(555, 245, 470, 430, 'Database Engine', { tone: 'violet', sub: 'single SQL boundary', ...o });
const engine = (o = {}) => box(415, 245, 'SQL Engine', { icon: 'db', tone: 'violet', sub: 'one schema & parser', ...o });
const locks = (o = {}) => box(415, 115, 'Row Locks', { icon: 'lock', tone: 'amber', sub: 'serialize A edits', ...o });
const wal = (o = {}) => box(415, 385, 'Recovery Log', { icon: 'file', tone: 'orange', sub: 'sequential append', ...o });
const records = (o = {}) => log(655, 125, 'balances table', { slots: 6, to: 6, keys: 'ABCDEF'.split(''), offsets: false, labelAt: 'top', tone: 'orange', sub: '200,000 rows · 24 MiB', ...o });
const index = (o = {}) => box(655, 245, 'Index (merchant_id)', { icon: 'search', tone: 'blue', sub: 'key → row slot', ...o });

const c2e = (o = {}) => link('checkout', 'engine', { label: 'SQL', fromSide: 'r', toSide: 'l', toShift: -12, mid: 0.45, labelAt: 0.35, ...o });
const s2e = (o = {}) => link('settlement', 'engine', { label: 'SQL', fromSide: 'r', toSide: 'l', toShift: 0, labelAt: 0.35, ...o });
const r2e = (o = {}) => link('reporting', 'engine', { label: 'SQL', fromSide: 'r', toSide: 'l', toShift: 12, mid: 0.45, labelAt: 0.35, ...o });
const e2i = link('engine', 'index', { label: 'find A', fromSide: 'r', toSide: 'l' });
const i2r = link('index', 'records', { label: 'jump to A', fromSide: 't', toSide: 'b', toCell: 0 });
const e2l = link('engine', 'locks', { label: 'lock A', fromSide: 't', toSide: 'b', labelAt: 0.35 });
const e2w = link('engine', 'wal', { label: 'append', fromSide: 'b', toSide: 't', labelAt: 0.35 });

const tradeScene = scene(
  {
    checkout: checkout(),
    settlement: settlement(),
    reporting: reporting(),
    dbZone: dbZone({ sub: 'network server + ops' }),
    locks: locks(),
    engine: engine({ sub: 'atomic commits' }),
    wal: wal(),
    records: records({ cells: { 0: 'hot', '1-5': 'dim' } }),
    index: index(),
    tradePanel: panel(655, 385, 'Server cost vs SQLite', ['! TCP + SQL framing (+1 ms)', '! RAM buffers, schema & backups', '+ Single-process? Embed SQLite']),
  },
  {
    c2e: c2e({ label: 'TCP + SQL', tone: 'amber' }),
    s2e: s2e({ label: 'TCP + SQL', tone: 'amber' }),
    r2e: r2e({ label: 'TCP + SQL', tone: 'amber' }),
    e2l,
    e2w,
    e2i,
    i2r,
  },
  [
    { paths: [['c2e', 'e2i', 'i2r'], ['s2e', 'e2i', 'i2r']], kind: 'sql', bounce: true, back: 'ack', rate: 1.5 },
    { path: ['e2w'], kind: 'wal', rate: 1 },
    { path: ['e2l'], kind: 'lock', bounce: true, back: 'ack', rate: 1 },
  ],
);

export default {
  id: 'why-databases',
  title: 'Why Databases Exist',
  summary: 'Why flat files break under load, and how database indexes, locks, and logs keep reads fast and writes safe.',
  minutes: 10,
  level: 'beginner',
  metrics: [
    { key: 'readMs', label: 'Read time', unit: 'ms', better: 'lower' },
    { key: 'races', label: 'Concurrent bugs', better: 'lower' },
    { key: 'corrupt', label: 'Corrupt writes', better: 'lower' },
    { key: 'sizeKb', label: 'File size', unit: 'KiB' },
  ],
  legend: [
    ['fetch', 'read request'],
    ['record', 'file write'],
    ['ack', 'response'],
    ['fail', 'lost / failed'],
    ['sql', 'SQL query'],
    ['wal', 'recovery log'],
    ['lock', 'lock check'],
  ],
  goals: [
    { text: 'Why sequential scans of a flat file slow down as data grows', step: 2 },
    { text: 'How concurrent writes without locks cause a lost update', step: 3 },
    { text: 'Why a crash mid-write leaves a flat file half-written and corrupt', step: 4 },
    { text: 'How a database engine and an index replace full-file scans', step: 7 },
    { text: 'How transactions and a recovery log keep concurrent updates safe', step: 8 },
  ],
  quiz: [
    {
      q: 'Meridian Pay grows from 100 to 200,000 merchants in <code>balances.csv</code>. Why do single-merchant balance checks jump from 2 ms to 180 ms?',
      options: [
        'The API only reads Merchant A’s line, while opening a 24 MiB file takes 180 ms',
        'Without an index, every lookup reads and parses the entire file from line one',
        'CSV files allocate per-row locks above 10,000 merchants, slowing reads down',
      ],
      answer: 1,
      why: 'A flat file has no lookup index. Reading line by line means a sequential scan whose work grows directly with file size, whereas an index jumps straight to the target record.',
    },
    {
      q: 'Merchant A has $500. Worker 1 subtracts $100 and Worker 2 subtracts $50 at the same time against a flat file. Why does the file end up with $450?',
      options: [
        'Worker 1 failed a checksum check and rolled back its subtraction after writing',
        'The file lock merged the two edits and kept only the smaller subtraction amount',
        'Both workers read $500 before either saved, so Worker 2’s write overwrote Worker 1’s',
      ],
      answer: 2,
      why: 'Without transactions or row locks, two read-modify-write workers both compute from stale copies of $500. The last writer wins and silently drops the earlier update.',
    },
    {
      q: 'Power cuts while a script is rewriting <code>balances.csv</code> directly in place. What does the database’s recovery log prevent that the raw script could not?',
      options: [
        'Booting with a half-flushed, truncated file that parsers cannot read or safely recover',
        'Losing a confirmed payout when two workers overwrite the same merchant row at once',
        'Scanning all 200,000 rows from top to bottom during a single merchant balance lookup',
      ],
      answer: 0,
      why: 'Rewriting a raw file in place leaves truncated bytes if power drops halfway. A database records changes sequentially in a recovery log before modifying main data pages, so startup finishes or undoes incomplete work cleanly.',
    },
    {
      q: 'Checkout, Settlement, and Reporting each parse <code>balances.csv</code> in their own code. Putting a database engine in front fixes the duplicate-script bugs, but what cost does a database server add?',
      options: [
        'Callers must copy file-locking logic into each service before opening a connection',
        'Indexes stop working once three separate services query the same shared table',
        'Every write must rewrite the entire 24 MiB table file in place to stay atomic',
        'Extra RAM, schema rules, and a network hop per query, unlike embedded SQLite',
      ],
      answer: 3,
      why: 'A database server centralizes storage and rules behind one boundary, adding TCP serialization, RAM buffers, schema management, and operational care. Tiny single-process apps that do not need a network server can embed SQLite 3.51.0 instead.',
    },
  ],
  steps: [
    {
      short: 'Flat file',
      chapter: 'setup',
      title: 'Meridian Pay starts with one CSV file',
      body: [
        'Meridian Pay is a young payments platform storing 100 merchant balances in one plain text file, <code>balances.csv</code> (around 12 KiB in this example).',
        'When the Payment API checks Merchant A’s balance, it reads and scans the file line by line. With only 100 merchants, parsing all 12 KiB takes about 2 ms and works cleanly.',
      ],
      callout: {
        kind: 'tip',
        text: 'For tiny datasets that rarely change, a plain file on disk feels deceptively simple: zero setup and human-readable lines.',
      },
      metrics: { readMs: 2, races: 0, corrupt: 0, sizeKb: 12 },
      scene: scene(
        {
          users: users(),
          api: api(),
          diskZone: diskZone(),
          csv: csv(),
          info: panel(635, 395, 'balances.csv (12 KiB)', ['  merchant,balance', '> A,500', '  B,1240', '# 100 lines → 2 ms read']),
        },
        {
          u2a: link('users', 'api', { label: 'GET A' }),
          a2csv: link('api', 'csv', { label: 'scan lines', labelAt: 0.45 }),
        },
        [{ path: ['u2a', 'a2csv'], kind: 'fetch', bounce: true, back: 'ack', rate: 1 }],
      ),
    },
    {
      short: 'Growth scan',
      chapter: 'problem',
      title: 'Full scans slow down as data grows',
      body: [
        'Meridian Pay grows to 200,000 merchants, pushing <code>balances.csv</code> to 24,576 KiB (24 MiB, illustrative).',
        'Every balance check now triggers a <span class="term">sequential scan</span>: reading every line or row from start to finish to find a match.',
        'Even to read Merchant A on line one, the parser walks the whole 24 MiB file, climbing to 180 ms per request and saturating CPU.',
      ],
      callout: {
        kind: 'warn',
        text: 'Sequential scans scale linearly with data size: 2,000× more merchants means roughly 2,000× more text to parse on every single lookup.',
      },
      changes: [
        '~ File size 12 → 24,576 KiB (200,000 rows)',
        '~ Read time 2 → 180 ms',
        '~ Payment API CPU saturated',
        '~ Status panel: sequential scan cost',
      ],
      metrics: { readMs: { v: 180, tone: 'bad' }, races: 0, corrupt: 0, sizeKb: 24576 },
      scene: scene(
        {
          users: users(),
          api: api({ state: 'hot', load: 0.9, tags: [tag('CPU saturated', 'red')] }),
          diskZone: diskZone(),
          csv: csv({
            sub: '200,000 rows · 24 MiB',
            cells: { '0-5': 'hot' },
            marks: [mark(0, 'scan start', 'red', 'bottom'), mark(6, 'end', 'red', 'bottom')],
          }),
          info: panel(635, 395, 'Sequential scan cost', ['! scans all 24,576 KiB per lookup', '! parses 200,000 CSV rows', '! 180 ms latency (was 2 ms)']),
        },
        {
          u2a: link('users', 'api', { label: 'GET A' }),
          a2csv: link('api', 'csv', { label: 'scan 24 MiB', tone: 'red', labelAt: 0.45 }),
        },
        [{ path: ['u2a', 'a2csv'], kind: 'fetch', bounce: true, back: 'ack', rate: 2.5 }],
      ),
    },
    {
      short: 'Lost update',
      chapter: 'problem',
      title: 'Concurrent workers overwrite each other',
      body: [
        'Next, Meridian Pay runs two payout workers concurrently. Both read Merchant A’s $500 balance before either saves its update back to <code>balances.csv</code>.',
        'Worker 1 subtracts $100 and writes $400. Worker 2 still holds $500, subtracts $50, and writes $450.',
        'Because nothing coordinates concurrent read-modify-write edits, the second write blindly overwrites the first: a <span class="term">lost update</span>.',
      ],
      callout: {
        kind: 'warn',
        text: 'Merchant A received $150 in payouts, yet the balance only dropped by $50. Plain files have no built-in coordination.',
      },
      changes: ['− Merchants & Payment API', '+ Worker 1 & Worker 2 racing on A', '~ Concurrent bugs 0 → 1', '~ Status panel: lost update timeline'],
      metrics: { readMs: 180, races: { v: 1, tone: 'bad' }, corrupt: 0, sizeKb: 24576 },
      scene: scene(
        {
          w1: w1(),
          w2: w2(110, 265, { tags: [tag('overwrites W1', 'red')] }),
          diskZone: diskZone({ sub: 'no row locks' }),
          csv: csv({
            sub: '200,000 rows · 24 MiB',
            cells: { 0: 'hot' },
            marks: [mark(0, 'A = $450 (!)', 'red', 'bottom')],
          }),
          info: panel(635, 395, 'Lost update interleaving', ['  1. W1 & W2 both read A = $500', '  2. W1 writes A = $400', '! 3. W2 writes $450 (lost $100)']),
        },
        {
          w1c: link('w1', 'csv', { label: '1. write $400', fromSide: 'r', toSide: 'l', toShift: -7, mid: 0.48, labelAt: 0.35 }),
          w2c: link('w2', 'csv', { label: '2. overwrite $450', fromSide: 'r', toSide: 'l', toShift: 7, mid: 0.58, labelAt: 0.35, tone: 'red' }),
        },
        [
          { path: ['w1c'], kind: 'record', rate: 0.8 },
          { path: ['w2c'], kind: 'fail', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Power cut',
      chapter: 'problem',
      title: 'A crash mid-write leaves a broken file',
      body: [
        'To update one merchant in a CSV file, Worker 1 must rewrite the file on disk. Halfway through flushing 24 MiB, the server loses power.',
        'Only the first 12,288 KiB reach storage before the OS halts. The file ends mid-line in truncated text that crashes every startup parser.',
        'Without atomic writes, any power cut or killed process can turn live data into unparseable garbage.',
      ],
      callout: {
        kind: 'warn',
        text: 'Rewriting a file in place mixes old bytes with partial new bytes. On reboot, there is no built-in way to roll back or finish.',
      },
      changes: ['− Worker 2', '~ Worker 1 crashes mid-write', '~ File size 24,576 → 12,288 KiB (truncated)', '~ Corrupt writes 0 → 1'],
      metrics: { readMs: 180, races: 1, corrupt: { v: 1, tone: 'bad' }, sizeKb: 12288 },
      scene: scene(
        {
          w1: w1(110, 175, { tone: 'red', state: 'down', sub: 'crashed mid-write', tags: [tag('power cut', 'red')] }),
          diskZone: diskZone({ sub: 'unrecoverable state' }),
          csv: csv({
            sub: '12,288 KiB flushed',
            cells: { '3-5': 'gone' },
            marks: [mark(3, 'EOF cut', 'red', 'bottom')],
          }),
          info: panel(635, 395, 'balances.csv after reboot', ['  A,400', '  B,1240', '! C,89        ← truncated line!', '# startup parser fails to load']),
        },
        {
          w1c: link('w1', 'csv', { label: 'half flush', style: 'fail', tone: 'red' }),
        },
        [{ path: ['w1c'], kind: 'fail', rate: 1 }],
      ),
    },
    {
      short: 'Ad-hoc code',
      chapter: 'problem',
      title: 'Every service writes its own fragile parser',
      body: [
        'Meridian Pay recovers the file from backup, but growth brings more callers. Checkout, Settlement, and Reporting all open <code>balances.csv</code> directly.',
        'Each team writes its own parser, rounding rules, and homegrown file locks. One script forgets a lock, while another splits commas inside merchant names.',
        'Instead of building products, engineers debug three incompatible copies of storage code.',
      ],
      callout: {
        kind: 'insight',
        text: 'When storage has no shared gatekeeper, every new service multiplies your concurrency bugs and schema drift.',
      },
      changes: [
        '− Worker 1',
        '+ Checkout, Settlement & Reporting access file',
        '~ File size restored to 24,576 KiB',
        '~ Concurrent bugs 1 → 3',
      ],
      metrics: { readMs: 180, races: { v: 3, tone: 'bad' }, corrupt: 1, sizeKb: 24576 },
      scene: scene(
        {
          checkout: checkout({ tags: [tag('parser v1', 'amber')] }),
          settlement: settlement({ tags: [tag('parser v2', 'red')] }),
          reporting: reporting({ tags: [tag('custom lock', 'amber')] }),
          diskZone: diskZone({ sub: '3 direct writers' }),
          csv: csv({ sub: '200,000 rows · 24 MiB' }),
          info: panel(635, 395, 'Duplicated storage code', ['! 3 parsers, 3 rounding rules', '! ad-hoc lock files skipped by v2', '! comma escaping breaks Reporting']),
        },
        {
          c2csv: link('checkout', 'csv', { label: 'parse v1', fromSide: 'r', toSide: 'l', toShift: -8, mid: 0.44, labelAt: 0.22 }),
          s2csv: link('settlement', 'csv', { label: 'parse v2', fromSide: 'r', toSide: 'l', toShift: 0, mid: 0.35, labelAt: 0.2, tone: 'red' }),
          r2csv: link('reporting', 'csv', { label: 'lock + scan', fromSide: 'r', toSide: 'l', toShift: 8, mid: 0.26, labelAt: 0.16 }),
        },
        [
          { path: ['c2csv'], kind: 'record', rate: 0.7 },
          { path: ['s2csv'], kind: 'fail', rate: 0.9 },
          { path: ['r2csv'], kind: 'fetch', bounce: true, back: 'ack', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'Engine',
      chapter: 'solution',
      title: 'One database engine owns the files',
      body: [
        'Meridian Pay puts a <span class="term">database</span> in front of disk: software that owns the storage files and answers queries over one boundary.',
        'Checkout, Settlement, and Reporting stop touching files directly. They send SQL requests to one server that enforces a single schema and data format.',
        'Homegrown parser and lock-file bugs vanish, dropping concurrent bugs from 3 to 1. Lookups still scan every row, and writes still lack crash protection.',
      ],
      callout: {
        kind: 'tip',
        text: 'This course grounds database internals in <b>PostgreSQL 17.12</b> and embedded <b>SQLite 3.51.0</b>. Both wrap raw files behind one structured engine.',
      },
      changes: [
        '− Local Disk, balances.csv & duplicated storage panel',
        '+ Database Engine, SQL Engine & balances table',
        '+ One SQL boundary panel',
        '~ Concurrent bugs 3 → 1',
      ],
      metrics: { readMs: 180, races: 1, corrupt: 1, sizeKb: 24576 },
      scene: scene(
        {
          checkout: checkout(),
          settlement: settlement(),
          reporting: reporting(),
          dbZone: dbZone(),
          engine: engine(),
          records: records(),
          dbPanel: panel(655, 385, 'One SQL boundary', ['+ single schema & query parser', '! no index yet: still 180 ms scan', '! needs locks & recovery log']),
        },
        {
          c2e: c2e(),
          s2e: s2e(),
          r2e: r2e(),
          e2r: link('engine', 'records', { label: 'full scan', fromSide: 'r', toSide: 'l', mid: 0.45 }),
        },
        [{ paths: [['c2e', 'e2r'], ['s2e', 'e2r'], ['r2e', 'e2r']], kind: 'sql', bounce: true, back: 'ack', rate: 1.5 }],
      ),
    },
    {
      short: 'Index lookup',
      chapter: 'technique',
      title: 'An index skips the full-table scan',
      body: [
        'To stop scanning 24 MiB on every lookup, the engine builds an <span class="term">index</span>: a lookup structure mapping keys like <code>merchant_id</code> straight to a row’s location.',
        'Instead of reading 200,000 rows, a balance query checks the index and jumps straight to Merchant A in 1 ms.',
        'That speed trades a little extra disk space: about 5,120 KiB (5 MiB) in this example, bringing total size to 29,696 KiB.',
      ],
      callout: {
        kind: 'insight',
        text: 'Indexes trade extra disk space and slightly slower writes for huge read speedups. Later in Module 01, <b>B+Trees: How Databases Find Rows Fast</b> shows how trees achieve this in 3–4 hops.',
      },
      changes: [
        '+ Index (merchant_id)',
        '− One SQL boundary panel',
        '+ Index lookup panel',
        '~ Read time 180 → 1 ms',
        '~ File size 24,576 → 29,696 KiB',
      ],
      metrics: { readMs: 1, races: 1, corrupt: 1, sizeKb: 29696 },
      scene: scene(
        {
          checkout: checkout(),
          settlement: settlement(),
          reporting: reporting(),
          dbZone: dbZone(),
          engine: engine(),
          records: records({ cells: { 0: 'hot', '1-5': 'dim' } }),
          index: index(),
          idxPanel: panel(655, 385, 'Index lookup', ['+ jumps straight to A (1 ms)', '+ skips 199,999 other rows', '# +5,120 KiB index → 29,696 KiB']),
        },
        {
          c2e: c2e(),
          s2e: s2e(),
          r2e: r2e(),
          e2i,
          i2r,
        },
        [{ paths: [['c2e', 'e2i', 'i2r'], ['s2e', 'e2i', 'i2r'], ['r2e', 'e2i', 'i2r']], kind: 'sql', bounce: true, back: 'ack', rate: 1.8 }],
      ),
    },
    {
      short: 'Transactions',
      chapter: 'technique',
      title: 'Transactions end lost updates and corruption',
      body: [
        'Next, payouts run inside a <span class="term">transaction</span>: an all-or-nothing unit of work that isolates concurrent changes and records them safely before confirming.',
        'Locks serialize concurrent edits to Merchant A so the second payout waits for the first and sees $400 instead of stale $500.',
        'Before updating main storage, the engine appends changes sequentially to a recovery log. On power loss, startup cleanly finishes or undoes incomplete work.',
      ],
      callout: {
        kind: 'tip',
        text: 'Transactions eliminate both concurrent lost updates and torn half-written files. Later modules unpack locking, MVCC snapshots, and write-ahead recovery.',
      },
      changes: [
        '+ Row Locks & Recovery log',
        '− Index lookup panel',
        '+ Atomic transaction panel',
        '~ Concurrent bugs 1 → 0',
        '~ Corrupt writes 1 → 0',
      ],
      metrics: { readMs: 1, races: 0, corrupt: 0, sizeKb: 29696 },
      scene: scene(
        {
          checkout: checkout(),
          settlement: settlement(),
          reporting: reporting(),
          dbZone: dbZone(),
          locks: locks(),
          engine: engine({ sub: 'atomic commits' }),
          wal: wal(),
          records: records({ cells: { 0: 'hot', '1-5': 'dim' } }),
          index: index(),
          txnPanel: panel(655, 385, 'Atomic transaction', ['+ locks serialize concurrent A', '+ log records edits before flush', '+ crash replays or rolls back']),
        },
        {
          c2e: c2e(),
          s2e: s2e(),
          r2e: r2e(),
          e2l,
          e2w,
          e2i,
          i2r,
        },
        [
          { paths: [['c2e', 'e2i', 'i2r'], ['s2e', 'e2i', 'i2r']], kind: 'sql', bounce: true, back: 'ack', rate: 1.5 },
          { path: ['e2w'], kind: 'wal', rate: 1 },
          { path: ['e2l'], kind: 'lock', bounce: true, back: 'ack', rate: 1 },
        ],
      ),
    },
    {
      short: 'Trade-offs',
      chapter: 'tradeoff',
      title: 'What a database server costs',
      body: [
        'A database is not free. Running a server like PostgreSQL 17.12 adds TCP network hops, query serialization, RAM buffers, schema discipline, and operational care.',
        'In this example, sending SQL over the network adds ~1 ms over an in-process indexed read, raising end-to-end read time to 2 ms.',
        'Tiny single-process scripts rarely need a network server. Embedded SQLite 3.51.0 runs inside your app on one local file with indexes and transactions.',
      ],
      callout: {
        kind: 'insight',
        text: 'Reach for a database server when multiple services, strict concurrency, or growing data outgrow a local process. Use embedded SQLite for compact single-node tools.',
      },
      changes: [
        '− Atomic transaction panel',
        '+ Server cost vs SQLite panel',
        '~ Callers send TCP + SQL over network',
        '~ Read time 1 → 2 ms (network hop)',
      ],
      metrics: { readMs: { v: 2, tone: 'warn' }, races: 0, corrupt: 0, sizeKb: 29696 },
      scene: tradeScene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'What databases solve, and what they cost',
      body: [
        `<ul class="takeaways">
          <li><b>Sequential scans</b> read every byte from start to finish, making flat files slow as data grows.</li>
          <li>Unsynchronized read-modify-write workers cause silent <b>lost updates</b> when concurrent writes collide.</li>
          <li>In-place file rewrites risk partial corruption whenever power cuts mid-write.</li>
          <li>A <b>database</b> puts one schema, fast <b>indexes</b>, locks, and recovery logging in front of storage.</li>
          <li>Server engines add network hops, RAM, and ops; compact single-process tools can embed SQLite.</li>
        </ul>`,
      ],
      callout: {
        kind: 'next',
        text: 'Next up: <b>Pages, Slotted Storage &amp; the Buffer Pool</b>. How databases organize rows into fixed disk blocks and cache hot pages in RAM.',
      },
      metrics: { readMs: { v: 2, tone: 'warn' }, races: 0, corrupt: 0, sizeKb: 29696 },
      scene: tradeScene,
    },
  ],
};
