import { box, log, zone, panel, link, tag, mark, scene } from '../../../engine/kit.js';

// Shared Meridian Pay cast (icons & tones fixed per notes/databases/plan.md).
const payments = (o = {}) => box(80, 155, 'Payment API', { icon: 'card', tone: 'orange', sub: 'settles A', ...o });
const settlement = (o = {}) => box(80, 285, 'Settlement', { icon: 'bank', tone: 'green', sub: 'settles B', ...o });
const db = (o = {}) => box(284, 220, 'DB Engine', { icon: 'db', tone: 'violet', sub: 'primary node', ...o });

const ramZone = (o = {}) =>
  zone(602, 106, 376, 206, 'RAM · Volatile Memory', { tone: 'blue', sub: 'shared_buffers', ...o });
const frames = (to, keys, o = {}) =>
  log(632, 66, 'Buffer pool', { slots: 4, to, keys, offsets: false, tone: 'teal', sub: '8 KiB frames', ...o });
const walBuf = (o = {}) =>
  box(632, 150, 'WAL + OS Cache', { icon: 'layers', tone: 'amber', sub: 'volatile until fsync', ...o });

// Before Step 4, NVMe SSD only holds data pages (y: 420, h: 152); in Step 4+ it expands to hold pg_wal above Heap + B+Tree.
const diskZone = (o = {}) =>
  zone(602, 374, 376, 244, 'NVMe SSD · Durable Disk', { tone: 'teal', sub: 'durable storage', ...o });
const wal = (from, to, keys, o = {}) =>
  log(632, 324, 'pg_wal', { from, to, slots: 5, keys, tone: 'orange', sub: '16 MiB segs', ...o });
const diskPages = (o = {}) =>
  box(632, 438, 'Heap + B+Tree', { icon: 'disk', tone: 'teal', sub: '8 KiB data pages', ...o });

const p2d = (o = {}) => link('payments', 'db', { label: 'tx A', fromSide: 'r', toSide: 'l', toShift: -10, labelAt: 0.22, ...o });
const s2d = (o = {}) => link('settlement', 'db', { label: 'tx B', fromSide: 'r', toSide: 'l', toShift: 10, labelAt: 0.22, ...o });
const d2f = (o = {}) =>
  link('db', 'frames', { label: 'RAM page', fromSide: 'r', toSide: 'l', fromShift: -12, mid: 0.32, labelAt: 0.72, ...o });
const d2wb = (o = {}) =>
  link('db', 'walBuf', { label: 'write buf', fromSide: 'r', toSide: 'l', fromShift: 0, mid: 0.45, labelAt: 0.74, ...o });
const wb2w = (o = {}) =>
  link('walBuf', 'wal', { label: 'fsync', fromSide: 'b', toSide: 't', tone: 'orange', labelAt: 0.42, ...o });
const d2w = (o = {}) =>
  link('db', 'wal', { label: 'append WAL', fromSide: 'r', toSide: 'l', fromShift: 10, mid: 0.38, labelAt: 0.74, ...o });
const d2p = (o = {}) =>
  link('db', 'diskPages', { label: 'page I/O', fromSide: 'r', toSide: 'l', fromShift: 14, mid: 0.32, labelAt: 0.75, ...o });
const w2p = (o = {}) =>
  link('wal', 'diskPages', { label: 'replay', fromSide: 'b', toSide: 't', tone: 'green', labelAt: 0.72, ...o });

const groupPanel = panel(200, 420, 'Group commit batching', [
  '  tx A + tx B + tx C → WAL buf',
  '> 1 sequential write + 1 fsync',
  '+ 3× commits at same sync cost',
]);

const steadyScene = scene(
  {
    payments: payments({ sub: 'tx 1 (A)' }),
    settlement: settlement({ sub: 'tx 2 (B)' }),
    db: db({ sub: 'batches WAL sync', load: 0.45, tags: [tag('1 fsync for 3 txns', 'green')] }),
    ramZone: ramZone({ sub: '3 dirty frames in RAM' }),
    frames: frames(3, 'ABC', { cells: { 0: 'open', 1: 'open', 2: 'open' }, marks: [mark(0, 'dirty ×3', 'orange')] }),
    walBuf: walBuf({ sub: 'batches A + B + C', tags: [tag('synchronous_commit = on', 'green')] }),
    diskZone: diskZone({ sub: '1 sequential fsync' }),
    wal: wal(103, 108, 'ABCAB', { marks: [mark(108, 'synced 108', 'green')] }),
    diskPages: diskPages({ tags: [tag('lazy bg flush', 'teal')] }),
    groupPanel,
  },
  {
    p2d: p2d({ label: 'tx A' }),
    s2d: s2d({ label: 'tx B' }),
    d2f: d2f({ label: '1. RAM dirty' }),
    d2wb: d2wb({ label: '2. batch WAL' }),
    wb2w: wb2w({ label: '3. fsync' }),
    d2p: d2p({ style: 'off', label: 'later flush' }),
  },
  [
    { path: ['p2d', 'd2f'], kind: 'record', keys: ['A'], rate: 1.0 },
    { path: ['s2d', 'd2f'], kind: 'record', keys: ['B'], rate: 1.0 },
    { path: ['d2wb'], kind: 'wal', keys: ['A', 'B', 'C'], rate: 1.4 },
    { path: ['wb2w'], kind: 'batch', bounce: true, back: 'ack', rate: 0.9 },
  ],
);

export default {
  id: 'wal-crash-recovery',
  title: 'Write-Ahead Logging & Crash Recovery',
  summary: 'Why databases append compact records to a sequential write-ahead log before modifying data pages on disk.',
  minutes: 10,
  level: 'beginner',
  metrics: [
    { key: 'commitMs', label: 'Commit latency', unit: 'ms', better: 'lower' },
    { key: 'dirty', label: 'Dirty RAM pages', better: 'lower' },
    { key: 'lost', label: 'Data lost', better: 'lower' },
    { key: 'lsn', label: 'WAL LSN' },
  ],
  legend: [
    ['record', 'row update'],
    ['wal', 'WAL record'],
    ['batch', 'group fsync'],
    ['page', '8 KiB page I/O'],
    ['ack', 'COMMIT ok'],
    'fail',
  ],
  goals: [
    { text: 'Why dirty RAM pages are lost on power loss', step: 2 },
    { text: 'Why flushing every random page forces slow disk I/O', step: 3 },
    { text: 'How a write-ahead log records changes sequentially before data pages', step: 4 },
    { text: 'How LSN ordering and fsync guarantee durable crash replay', step: 6 },
    { text: 'How group commit amortizes fsync and what async commits trade off', step: 8 },
  ],
  quiz: [
    {
      q: 'Why does appending a record to the write-ahead log on commit beat flushing dirty 8 KiB heap and B+Tree pages immediately to NVMe SSD?',
      options: [
        'WAL records are tiny enough to bypass fsync altogether and still survive crashes',
        'Heap pages bypass the OS page cache while WAL writes stay permanently in volatile RAM',
        'Appending compact deltas to pg_wal is sequential I/O instead of scattered random page rewrites',
        'Flushing dirty data pages on commit requires locking the entire database file first',
      ],
      answer: 2,
      why: 'Modifying a single row can dirty a heap page and several B+Tree pages scattered across disk. Appending a small change description sequentially to <code>pg_wal</code> avoids slow random 8 KiB page flushes on every commit.',
    },
    {
      q: 'Buffer pool frame B holds a modified balance with <code>page_lsn = 101</code>, while WAL records up to LSN 100 are synced on disk. When may the background writer flush frame B to disk?',
      options: [
        'Only after WAL record 101 is written and synced to disk, preserving the WAL rule',
        'Immediately, because frame B already lives inside the database buffer pool in RAM',
        'Before WAL record 101 lands on disk, so crash replay sees the newest heap page first',
        'Only after deleting WAL record 100 from pg_wal to keep segment files bounded',
      ],
      answer: 0,
      why: 'The write-ahead log rule requires WAL records up to <code>page_lsn</code> to reach disk before the dirty page itself is flushed. Otherwise a crash after flushing B could leave unlogged changes or break recovery ordering.',
    },
    {
      q: 'Meridian Pay writes a WAL record for Merchant A using a standard OS write call, then power cuts before <code>fsync</code> runs. What happens on reboot?',
      options: [
        'The database replays Merchant A from the kernel page cache automatically on boot',
        'The SSD controller recovers the record from un-flushed NVMe host memory buffers',
        'The record already reached pg_wal because file writes always bypass the kernel cache',
        'That commit may be lost because the record stayed only in the volatile OS page cache',
      ],
      answer: 3,
      why: 'Standard file writes sit in the OS kernel’s volatile page cache until <code>fsync</code> (such as PostgreSQL’s default <code>fdatasync</code>) forces them onto durable storage hardware.',
    },
    {
      q: 'Under heavy checkout traffic, 12 transactions reach <code>COMMIT</code> within the same millisecond. How does group commit avoid 12 separate disk sync stalls?',
      options: [
        'It skips fsync for 11 of the transactions and marks them async automatically',
        'It packs their WAL records together and performs one sequential write and fsync for all 12',
        'It flushes 12 separate 8 KiB heap pages in parallel so WAL ordering is unnecessary',
        'It holds all 12 dirty pages only in RAM until a scheduled nightly checkpoint runs',
      ],
      answer: 1,
      why: 'Group commit batches concurrent commits waiting in the WAL buffer into a single sequential write and <code>fsync</code> call, preserving durability while multiplying commit throughput.',
    },
    {
      q: 'To cut commit latency on non-critical telemetry, an engineer sets <code>synchronous_commit = off</code> in PostgreSQL. What happens if the OS crashes suddenly?',
      options: [
        'All previously flushed heap tables and B+Tree indexes become structurally corrupted',
        'The database disables WAL replay completely and boots back into an empty state',
        'A small tail of recently acknowledged commits may be lost, without corrupting data pages',
        'Every transaction from the last checkpoint onward rolls back, even synced ones',
      ],
      answer: 2,
      why: 'With <code>synchronous_commit = off</code>, PostgreSQL still writes WAL before data pages, so database pages remain consistent. However, replies sent before background WAL <code>fsync</code> can be lost in a sudden crash.',
    },
  ],
  steps: [
    {
      short: 'Dirty buffer',
      chapter: 'setup',
      title: 'Committed updates sit as dirty pages in RAM',
      body: [
        'Meridian Pay settles Merchant A’s payout, subtracting $100 in the buffer pool. Updating the 8 KiB frame in RAM takes about 1 ms in this example and returns success to Payment API.',
        'That modified frame is now a dirty page waiting for a later background flush. Meanwhile, the data pages on NVMe SSD still hold Merchant A’s old balance.',
      ],
      metrics: { commitMs: 1, dirty: 1, lost: 0, lsn: null },
      scene: scene(
        {
          payments: payments(),
          db: db(),
          ramZone: ramZone({ sub: 'dirty page in RAM' }),
          frames: frames(1, 'A', { cells: { 0: 'open' }, marks: [mark(0, 'dirty', 'orange')] }),
          diskZone: diskZone({ y: 420, h: 152, sub: 'still holds old balance' }),
          diskPages: diskPages({ tags: [tag('A = old balance', 'amber')] }),
        },
        {
          p2d: p2d(),
          d2f: d2f({ label: 'update RAM' }),
          d2p: d2p({ style: 'off', label: 'unflushed' }),
        },
        [
          { path: ['p2d'], kind: 'record', keys: ['A'], bounce: true, back: 'ack', rate: 1.0 },
          { path: ['d2f'], kind: 'record', keys: ['A'], rate: 1.0 },
        ],
      ),
    },
    {
      short: 'Power loss',
      chapter: 'problem',
      title: 'Power loss wipes dirty RAM pages before flush',
      body: [
        'Power drops before the background writer flushes Merchant A’s dirty page to NVMe SSD. Everything inside volatile memory disappears instantly, including the buffer pool.',
        'When the server boots back up, disk pages still hold the pre-payout balance. Payment API already got a receipt, yet Merchant A’s payout vanished (Data lost: 1).',
      ],
      callout: { kind: 'warn', text: 'Replying before changes reach durable storage leaves confirmed payouts vulnerable to a sudden crash.' },
      changes: [
        '+ Volatile RAM vanished panel',
        '~ DB Engine & Buffer Pool down on power cut',
        '~ Commit latency 1 → offline',
        '~ Dirty RAM pages 1 → 0',
        '~ Data lost 0 → 1',
      ],
      metrics: { commitMs: null, dirty: 0, lost: { v: 1, tone: 'bad' }, lsn: null },
      scene: scene(
        {
          payments: payments({ sub: 'got receipt', tags: [tag('thinks A saved', 'amber')] }),
          db: db({ state: 'down', tone: 'red', sub: 'power lost', tags: [tag('crashed', 'red')] }),
          ramZone: ramZone({ state: 'down', tone: 'red', sub: 'RAM wiped!' }),
          frames: frames(1, 'A', { state: 'down', cells: { 0: 'gone' }, marks: [mark(0, 'A lost!', 'red')] }),
          crashPanel: panel(602, 272, 'Volatile RAM vanished', [
            '! Dirty page A never reached SSD',
            '! Confirmed payout disappeared',
          ]),
          diskZone: diskZone({ y: 420, h: 152, sub: 'stale on disk' }),
          diskPages: diskPages({ tags: [tag('A still old balance', 'amber')] }),
        },
        {
          p2d: p2d({ style: 'fail', label: 'crashed' }),
          d2f: d2f({ style: 'fail', label: 'RAM lost' }),
          d2p: d2p({ style: 'off', label: 'never flushed' }),
        },
        [
          { path: ['p2d'], kind: 'fail', rate: 0.9 },
          { path: ['d2f'], kind: 'fail', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Flush pages',
      chapter: 'problem',
      title: 'Flushing every page forces slow random SSD I/O',
      body: [
        'To prevent data loss, imagine forcing the database to flush every dirty 8 KiB heap and B+Tree page to NVMe SSD before replying to <code>COMMIT</code>. Nothing stays only in RAM (Dirty RAM pages: 0, Data lost: 0).',
        'In this illustrative workload, writing scattered 8 KiB pages across the table and indexes causes slow random SSD I/O. Commit latency climbs to 12 ms and stalls concurrent payouts behind random writes.',
      ],
      callout: { kind: 'warn', text: 'Updating one 120-byte merchant row can dirty a heap page plus several B+Tree pages, multiplying random writes on every commit.' },
      changes: [
        '− Volatile RAM vanished panel',
        '+ Random page flush cost panel',
        '~ DB Engine & Buffer Pool restarted',
        '~ Commit latency → 12 ms',
        '~ Data lost 1 → 0',
      ],
      metrics: { commitMs: { v: 12, tone: 'bad' }, dirty: 0, lost: 0, lsn: null },
      scene: scene(
        {
          payments: payments({ sub: 'waits 12 ms', tags: [tag('stalled', 'amber')] }),
          db: db({ state: 'hot', load: 0.9, sub: 'blocking on SSD', tags: [tag('random I/O', 'red')] }),
          ramZone: ramZone({ sub: 'forced flush on commit' }),
          frames: frames(1, 'A', { cells: { 0: 'dim' }, marks: [mark(0, 'flushed', 'teal')] }),
          ioPanel: panel(602, 272, 'Random page flush cost', [
            '! Rewrites full 8 KiB pages',
            '! Heap + B+Tree = random I/O',
          ]),
          diskZone: diskZone({ y: 420, h: 152, sub: 'random 8 KiB writes' }),
          diskPages: diskPages({ state: 'hot', load: 0.92, tags: [tag('heap + index seek', 'red')] }),
        },
        {
          p2d: p2d({ tone: 'amber' }),
          d2f: d2f({ label: 'update RAM' }),
          d2p: d2p({ tone: 'red', label: 'random 8 KiB flush' }),
        },
        [
          { path: ['p2d', 'd2p'], kind: 'page', keys: ['A'], bounce: true, back: 'ack', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'WAL rule',
      chapter: 'solution',
      title: 'Append to a write-ahead log before changing data pages',
      body: [
        'A <span class="term">write-ahead log</span> (WAL) is an append-only sequential log where every modification is recorded before its dirty data pages reach disk. PostgreSQL stores these records in <code>pg_wal</code> as sequential 16 MiB segment files (<code>wal_segment_size</code>).',
        'Before any dirty page changes disk, the engine appends a compact delta record sequentially to the WAL. Sequential appends take 2 ms here while the dirty page stays in RAM (Dirty RAM pages: 1).',
      ],
      callout: { kind: 'insight', text: 'The WAL rule trades slow random 8 KiB page flushes on commit for fast sequential appends, deferring heap writes safely.' },
      changes: [
        '− Random page flush cost panel',
        '+ pg_wal (sequential 16 MiB segments)',
        '~ NVMe SSD · Durable Disk expands to hold pg_wal',
        '~ Commit latency 12 → 2 ms',
        '~ Dirty RAM pages 0 → 1',
        '+ WAL LSN → 101',
      ],
      metrics: { commitMs: 2, dirty: { v: 1, tone: 'none' }, lost: 0, lsn: 101 },
      scene: scene(
        {
          payments: payments(),
          db: db({ sub: 'WAL-first writes', load: 0.25 }),
          ramZone: ramZone({ sub: 'dirty pages wait safely' }),
          frames: frames(1, 'A', { cells: { 0: 'open' }, marks: [mark(0, 'dirty', 'orange')] }),
          diskZone: diskZone({ sub: 'sequential WAL + lazy heap' }),
          wal: wal(100, 101, 'A', { marks: [mark(101, 'end 101', 'orange')] }),
          diskPages: diskPages({ tags: [tag('updated lazily', 'teal')] }),
        },
        {
          p2d: p2d(),
          d2f: d2f({ label: '1. RAM dirty' }),
          d2w: d2w({ label: '2. append WAL', tone: 'orange' }),
          d2p: d2p({ style: 'off', label: 'later flush' }),
        },
        [
          { path: ['p2d'], kind: 'record', keys: ['A'], bounce: true, back: 'ack', rate: 1.0 },
          { path: ['d2f'], kind: 'record', keys: ['A'], rate: 1.0 },
          { path: ['d2w'], kind: 'wal', keys: ['A'], bounce: true, back: 'ack', rate: 1.0 },
        ],
      ),
    },
    {
      short: 'LSN ordering',
      chapter: 'technique',
      title: 'Every WAL record and data page tracks an LSN',
      body: [
        'An <span class="term">LSN</span> (Log Sequence Number) is a monotonically increasing byte position assigned to every record appended to the write-ahead log. PostgreSQL exposes the primary’s current position via <code>pg_current_wal_lsn</code>, and each data page records its latest modifying LSN as <code>page_lsn</code>.',
        'Here Settlement writes Merchant B, advancing WAL LSN from 101 to 102. A dirty frame cannot flush to disk until WAL records up to its <code>page_lsn</code> are already on disk.',
      ],
      callout: { kind: 'tip', text: 'Comparing a page’s <code>page_lsn</code> against the WAL tells crash recovery which logged changes already reached that page.' },
      changes: [
        '+ Settlement writes B',
        '+ WAL ordering rule panel',
        '~ Buffer pool adds dirty B (page_lsn 101)',
        '~ Dirty RAM pages 1 → 2',
        '~ WAL LSN 101 → 102',
      ],
      metrics: { commitMs: 2, dirty: { v: 2, tone: 'none' }, lost: 0, lsn: 102 },
      scene: scene(
        {
          payments: payments(),
          settlement: settlement(),
          db: db({ sub: 'orders LSNs', load: 0.3 }),
          ramZone: ramZone({ sub: '2 dirty pages with page_lsn' }),
          frames: frames(2, 'AB', {
            cells: { 0: 'open', 1: 'open' },
            marks: [mark(0, 'p_lsn 100', 'orange'), mark(1, 'p_lsn 101', 'blue', 'bottom')],
          }),
          diskZone: diskZone({ sub: 'WAL leads data pages' }),
          wal: wal(100, 102, 'AB', { marks: [mark(102, 'lsn 102', 'orange')] }),
          diskPages: diskPages({ tags: [tag('page_lsn < 100', 'teal')] }),
          lsnPanel: panel(200, 420, 'WAL ordering rule', [
            '  WAL record B  → LSN 101',
            '  RAM frame B   → page_lsn 101',
            '> Flush B only after WAL ≥ 101',
          ]),
        },
        {
          p2d: p2d(),
          s2d: s2d(),
          d2f: d2f({ label: '1. RAM dirty' }),
          d2w: d2w({ label: '2. append LSN', tone: 'orange' }),
          d2p: d2p({ style: 'off', label: 'later flush' }),
        },
        [
          { path: ['p2d', 'd2w'], kind: 'wal', keys: ['A'], bounce: true, back: 'ack', rate: 0.9 },
          { path: ['s2d', 'd2w'], kind: 'wal', keys: ['B'], bounce: true, back: 'ack', rate: 0.9 },
          { path: ['d2f'], kind: 'record', keys: ['A', 'B'], rate: 1.0 },
        ],
      ),
    },
    {
      short: 'fsync gate',
      chapter: 'technique',
      title: 'fsync pushes WAL buffers past the OS page cache',
      body: [
        'To call <span class="term">fsync</span> means instructing the operating system to flush buffered file writes out of volatile kernel RAM onto durable storage hardware. Normal writes land only in the OS page cache first.',
        'On <code>COMMIT</code>, PostgreSQL (<code>wal_sync_method</code> defaults to <code>fdatasync</code>, <code>synchronous_commit</code> defaults to <code>on</code>) and InnoDB (<code>innodb_flush_log_at_trx_commit</code> defaults to <code>1</code>) sync WAL buffers before replying OK. Here A updates again (<code>page_lsn</code> 102) and LSN advances to 103.',
      ],
      callout: { kind: 'tip', text: 'PostgreSQL keeps <code>fsync</code> <code>on</code> by default. Disabling it skips kernel syncs and risks silent corruption after an OS crash.' },
      changes: [
        '− WAL ordering rule panel',
        '+ WAL + OS Cache inside RAM',
        '+ Durable defaults panel',
        '~ DB Engine flushes WAL via OS Cache → fsync → pg_wal',
        '~ Buffer pool frame A updated to page_lsn 102',
        '~ WAL LSN 102 → 103',
      ],
      metrics: { commitMs: 2, dirty: 2, lost: 0, lsn: 103 },
      scene: scene(
        {
          payments: payments(),
          settlement: settlement(),
          db: db({ sub: 'syncs WAL on COMMIT', load: 0.35 }),
          ramZone: ramZone({ sub: 'volatile RAM + OS cache' }),
          frames: frames(2, 'AB', {
            cells: { 0: 'open', 1: 'open' },
            marks: [mark(0, 'p_lsn 102', 'orange'), mark(1, 'p_lsn 101', 'blue', 'bottom')],
          }),
          walBuf: walBuf(),
          diskZone: diskZone({ sub: 'durable after fsync' }),
          wal: wal(100, 103, 'ABA', { marks: [mark(103, 'synced 103', 'green')] }),
          diskPages: diskPages({ tags: [tag('page_lsn < 100', 'teal')] }),
          syncPanel: panel(200, 420, 'Durable defaults', [
            '> synchronous_commit = on',
            '> wal_sync_method = fdatasync',
            '> innodb_flush_log_at_trx_commit = 1',
          ]),
        },
        {
          p2d: p2d(),
          s2d: s2d(),
          d2f: d2f({ label: '1. RAM dirty' }),
          d2wb: d2wb({ label: '2. OS cache' }),
          wb2w: wb2w({ label: '3. fsync' }),
          d2p: d2p({ style: 'off', label: 'later flush' }),
        },
        [
          { path: ['p2d', 'd2wb', 'wb2w'], kind: 'commit', keys: ['A'], bounce: true, back: 'ack', rate: 0.9 },
          { path: ['s2d', 'd2wb', 'wb2w'], kind: 'commit', keys: ['B'], bounce: true, back: 'ack', rate: 0.9 },
          { path: ['d2f'], kind: 'record', keys: ['A', 'B'], rate: 1.0 },
        ],
      ),
    },
    {
      short: 'WAL replay',
      chapter: 'solution',
      title: 'Restarting after a crash replays the WAL from disk',
      body: [
        'Power cuts again while dirty pages A and B sit only in RAM (Dirty RAM pages drops from 2 to 0). Both the Buffer Pool and the volatile OS cache disappear.',
        'On restart, the engine scans <code>pg_wal</code> from disk, checks each data page’s <code>page_lsn</code>, and replays records 100 to 102 onto Heap + B+Tree. Merchants A and B are restored with Data lost: 0.',
      ],
      callout: { kind: 'insight', text: 'Replay skips any WAL record whose LSN is already at or below a page’s <code>page_lsn</code>, making crash recovery safe to re-run.' },
      changes: [
        '− Durable defaults panel',
        '+ Crash recovery replay panel',
        '~ Power cut wipes Buffer Pool & WAL + OS Cache',
        '~ pg_wal replays LSN 100–102 onto Heap + B+Tree',
        '~ Commit latency 2 → recovering',
        '~ Dirty RAM pages 2 → 0',
      ],
      metrics: { commitMs: null, dirty: 0, lost: 0, lsn: 103 },
      scene: scene(
        {
          payments: payments({ tags: [tag('A safe!', 'green')] }),
          settlement: settlement({ tags: [tag('B safe!', 'green')] }),
          db: db({ sub: 'WAL recovery mode', tags: [tag('replaying WAL', 'amber')] }),
          ramZone: ramZone({ state: 'dim', sub: 'RAM wiped, rebuilding' }),
          frames: frames(2, 'AB', {
            state: 'dim',
            cells: { 0: 'gone', 1: 'gone' },
            marks: [mark(0, 'wiped by crash', 'red')],
          }),
          walBuf: walBuf({ state: 'dim', sub: 'already fsynced before crash' }),
          diskZone: diskZone({ sub: 'replaying onto heap' }),
          wal: wal(100, 103, 'ABA', {
            cells: { '100-102': 'hot' },
            marks: [mark(103, 'synced 103', 'green')],
          }),
          diskPages: diskPages({ sub: 'restored via WAL', tags: [tag('page_lsn = 102', 'green')] }),
          replayPanel: panel(200, 420, 'Crash recovery replay', [
            '! RAM wiped on power cut',
            '+ Read pg_wal LSN 100..102',
            '+ Apply to pages (< LSN)',
            '+ Confirmed commits lost: 0',
          ]),
        },
        {
          p2d: p2d({ style: 'dashed', label: 'retry' }),
          s2d: s2d({ style: 'dashed', label: 'retry' }),
          d2w: d2w({ style: 'dashed', label: 'scan WAL' }),
          w2p: w2p({ label: 'replay' }),
        },
        [
          { path: ['w2p'], kind: 'wal', keys: ['A', 'B', 'A'], rate: 1.3 },
        ],
      ),
    },
    {
      short: 'Group commit',
      chapter: 'technique',
      title: 'Group commit shares one fsync across concurrent commits',
      body: [
        'Running one <code>fsync</code> per transaction limits throughput to disk sync speed: a 2 ms sync caps single-stream commits near 500 transactions a second.',
        'With <span class="term">group commit</span>, a database bundles concurrent transactions waiting to commit into one sequential WAL write and <code>fsync</code> call. Data lost stays 0, tuned optionally via <code>commit_delay</code> (default 0) and <code>commit_siblings</code> (default 5), lifting WAL LSN to 108.',
      ],
      callout: { kind: 'insight', text: 'Whether 1 commit or 20 commits wait together in <code>wal_buffers</code>, NVMe SSD still performs one sequential write and one <code>fsync</code>.' },
      changes: [
        '− Crash recovery replay panel',
        '+ Group commit batching panel',
        '~ DB Engine & Buffer Pool back online',
        '~ Commit latency → 2 ms (shared)',
        '~ Dirty RAM pages 0 → 3',
        '~ WAL LSN 103 → 108',
      ],
      metrics: { commitMs: 2, dirty: { v: 3, tone: 'none' }, lost: 0, lsn: 108 },
      scene: steadyScene,
    },
    {
      short: 'Async trade',
      chapter: 'tradeoff',
      title: 'Skipping fsync cuts latency but risks recent commits',
      body: [
        'Workloads that favor speed can set <code>synchronous_commit</code> to <code>off</code> in PostgreSQL. Commits reply as soon as records hit the OS page cache, dropping commit latency here to 0.3 ms.',
        'SQLite offers a similar knob via <code>PRAGMA journal_mode</code> (defaults to <code>delete</code>) and <code>PRAGMA synchronous</code> (defaults to 2, FULL). In WAL mode, setting synchronous to 1 (NORMAL) skips per-commit <code>fsync</code> while keeping pages intact.',
        'On a sudden OS crash, Meridian Pay risks losing a small tail window of recent commits (here Data lost: 2) without corrupting existing data pages.',
      ],
      callout: { kind: 'warn', text: 'Async commits never corrupt data pages because WAL still precedes page flushes, yet un-synced commits can vanish on power loss.' },
      changes: [
        '− Group commit batching panel',
        '+ Async commit trade-off panel',
        '~ WAL + OS Cache replies before fsync',
        '~ Commit latency 2 → 0.3 ms',
        '~ Data lost 0 → 2 (crash tail)',
      ],
      metrics: { commitMs: 0.3, dirty: 3, lost: { v: 2, tone: 'bad' }, lsn: 108 },
      scene: scene(
        {
          payments: payments({ sub: '0.3 ms ack!' }),
          settlement: settlement({ sub: 'un-synced tail' }),
          db: db({ sub: 'async reply', load: 0.2 }),
          ramZone: ramZone({ sub: 'un-fsynced commits in RAM' }),
          frames: frames(3, 'ABC', { cells: { 0: 'open', 1: 'open', 2: 'open' }, marks: [mark(0, 'dirty ×3', 'orange')] }),
          walBuf: walBuf({
            tone: 'red',
            sub: 'replied before fsync!',
            tags: [tag('synchronous_commit = off', 'red')],
          }),
          diskZone: diskZone({ sub: 'OS crash loses 106–107' }),
          wal: wal(103, 108, 'ABCAB', {
            cells: { '106-107': 'open' },
            marks: [mark(106, 'on disk', 'green'), mark(108, 'un-synced', 'amber', 'bottom')],
          }),
          diskPages: diskPages({ tags: [tag('pages stay intact', 'teal')] }),
          asyncPanel: panel(200, 420, 'Async commit trade-off', [
            '> synchronous_commit = off',
            '> PRAGMA journal_mode = WAL',
            '> PRAGMA synchronous = 1',
            '! OS crash loses tail (Data lost: 2)',
          ]),
        },
        {
          p2d: p2d({ label: '0.3 ms' }),
          s2d: s2d({ label: '0.3 ms' }),
          d2f: d2f({ label: '1. RAM dirty' }),
          d2wb: d2wb({ label: '2. ack early!', tone: 'amber' }),
          wb2w: wb2w({ style: 'dashed', label: 'bg fsync' }),
          d2p: d2p({ style: 'off', label: 'later flush' }),
        },
        [
          { path: ['p2d', 'd2wb'], kind: 'wal', keys: ['A'], bounce: true, back: 'ack', rate: 1.6 },
          { path: ['s2d', 'd2wb'], kind: 'wal', keys: ['B'], bounce: true, back: 'ack', rate: 1.6 },
          { path: ['wb2w'], kind: 'commit', rate: 0.4 },
        ],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Write-Ahead Logging & Crash Recovery, summed up',
      body: [
        `<ul class="takeaways">
          <li>A <b>write-ahead log</b> appends changes sequentially before dirty pages reach disk.</li>
          <li>Every WAL record gets a monotonic <b>LSN</b>, and pages track <code>page_lsn</code> for safe flush order.</li>
          <li>Calling <b>fsync</b> pushes WAL buffers past the OS cache before acknowledging <code>COMMIT</code>.</li>
          <li>Crash recovery scans synced WAL records and replays updates above each page’s <code>page_lsn</code>.</li>
          <li><b>Group commit</b> shares one <code>fsync</code> across callers; async commits trade tail durability for speed.</li>
        </ul>`,
      ],
      callout: {
        kind: 'next',
        text: 'Next up: <b>Checkpoints, Undo/Redo &amp; ARIES Recovery</b>. How databases bound WAL replay time and protect against half-written pages.',
      },
      changes: [
        '− Async commit trade-off panel',
        '+ Group commit batching panel',
        '~ WAL + OS Cache restored to synchronous fsync',
        '~ Commit latency 0.3 → 2 ms',
        '~ Data lost 2 → 0',
      ],
      metrics: { commitMs: { v: 2, tone: 'none' }, dirty: 3, lost: 0, lsn: 108 },
      scene: steadyScene,
    },
  ],
};
