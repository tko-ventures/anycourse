import { box, log, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// Shared Meridian Pay cast (icons & tones fixed per notes/databases/plan.md).
const payments = (o = {}) => box(70, 145, 'Payment API', { icon: 'card', tone: 'orange', sub: '50k events/s', ...o });
const readers = (o = {}) => box(70, 340, 'Readers', { icon: 'users', tone: 'slate', sub: 'GET key X', ...o });

const ramZone = (y = 135, h = 158, o = {}) =>
  zone(286, y, 188, h, 'Engine · RAM', { tone: 'blue', sub: 'in-memory', ...o });
const memtable = (o = {}) =>
  box(286, 122, 'Memtable', { icon: 'layers', tone: 'teal', sub: 'sorted (64 MiB)', ...o });
const bloom = (o = {}) =>
  box(286, 236, 'Bloom Filters', { icon: 'filter', tone: 'blue', sub: 'in-RAM bitsets', ...o });

const walZone = (o = {}) =>
  zone(286, 412, 188, 114, 'Disk · WAL', { tone: 'orange', sub: 'append', ...o });
const wal = (to, keys, o = {}) =>
  log(286, 432, 'wal-01', { labelAt: 'top', slots: 5, to, keys, offsets: false, tone: 'orange', ...o });

const diskZone = (o = {}) =>
  zone(602, 250, 384, 428, 'Disk · SSTable Levels', { tone: 'teal', sub: 'immutable files', ...o });

const sst = (idX, y, label, keys, o = {}) =>
  log(idX, y, label, { labelAt: 'top', slots: 4, to: keys.length, keys, offsets: false, tone: 'orange', ...o });

const l0a = (o = {}) => sst(508, 112, 'L0 · SSTable 0', 'ABDF', o);
const l0b = (o = {}) => sst(508, 202, 'L0 · SSTable 1', 'BCEF', { cells: { 0: 'tomb' }, ...o });
const l0c = (o = {}) => sst(508, 292, 'L0 · SSTable 2', 'ACDE', o);
const l0d = (o = {}) => sst(508, 382, 'L0 · SSTable 3', 'BDFG', o);

const l1 = (o = {}) =>
  sst(716, 158, 'L1 · disjoint', 'ACEF', { sub: 'clean · no B∅', tone: 'teal', ...o });
const l2 = (o = {}) =>
  sst(716, 280, 'L2 · cold keys', 'ACDF', { sub: '10× size of L1', tone: 'slate', ...o });
const compact = (o = {}) =>
  box(712, 402, 'Compaction', { icon: 'gear', tone: 'teal', sub: 'merge L0→L1→L2', ...o });

const p2m = (o = {}) => link('payments', 'memtable', { label: '2. RAM', fromSide: 'r', toSide: 'l', fromShift: -8, mid: 0.5, ...o });
const p2w = (o = {}) => link('payments', 'wal', { label: '1. WAL', fromSide: 'r', toSide: 'l', fromShift: 12, mid: 0.22, labelAt: 0.72, ...o });

const steadyScene = scene(
  {
    payments: payments(),
    readers: readers(),
    ramZone: ramZone(175, 266),
    memtable: memtable({ tags: [tag('active: C E', 'teal')] }),
    bloom: bloom({ tags: [tag('skip absent SSTables', 'blue')] }),
    walZone: walZone(),
    wal: wal(5, 'ADBFB', { cells: { 4: 'tomb' } }),
    diskZone: diskZone({ sub: '3 sorted levels' }),
    l0a: l0a({ sub: 'newest flush' }),
    l1: l1(),
    l2: l2(),
    compact: compact({ tags: [tag('disjoint levels', 'teal')] }),
  },
  {
    p2w: p2w(),
    p2m: p2m(),
    r2m: link('readers', 'memtable', { label: '1. mem', fromSide: 'r', toSide: 'l', fromShift: -10, mid: 0.66, labelAt: 0.80 }),
    r2b: link('readers', 'bloom', { label: '2. filter', fromSide: 'r', toSide: 'l', fromShift: 10, mid: 0.62, labelAt: 0.50 }),
    b2l0: link('bloom', 'l0a', { label: 'skip', fromSide: 'r', toSide: 'l', fromShift: -10, mid: 0.58, labelAt: 0.84, style: 'off' }),
    b2l1: link('bloom', 'l1', { label: 'hit', fromSide: 'r', toSide: 'l', fromShift: 0, toShift: 8, mid: 0.22, labelAt: 0.52 }),
    b2l2: link('bloom', 'l2', { label: 'skip', fromSide: 'r', toSide: 'l', fromShift: 10, mid: 0.22, labelAt: 0.52, style: 'off' }),
    l0tol1: link('l0a', 'l1', { label: 'merge', fromSide: 'r', toSide: 'l', toShift: -8, mid: 0.45 }),
    l1tol2: link('l1', 'l2', { label: 'promote', fromSide: 'b', toSide: 't' }),
    c2l2: link('compact', 'l2', { label: 'runs merge', fromSide: 't', toSide: 'b', style: 'dashed', tone: 'teal' }),
  },
  [
    { path: ['p2w'], kind: 'wal', keys: ['C', 'E'], rate: 1.2 },
    { path: ['p2m'], kind: 'record', keys: ['C', 'E'], rate: 1.2 },
    { path: ['r2b', 'b2l1'], kind: 'query', bounce: true, back: 'ack', rate: 1.1 },
    { path: ['l0tol1', 'l1tol2'], kind: 'batch', rate: 0.7 },
  ],
);

export default {
  id: 'lsm-trees',
  title: 'LSM-Trees, Memtables & Compaction',
  summary: 'How LSM-Trees absorb heavy writes in RAM, flush sorted SSTables, skip missing reads, and compact levels.',
  minutes: 11,
  level: 'intermediate',
  metrics: [
    { key: 'writeAmp', label: 'Write amp', unit: '×', better: 'lower' },
    { key: 'readLookups', label: 'Read lookups', better: 'lower' },
    { key: 'levels', label: 'SSTable levels' },
    { key: 'spaceAmp', label: 'Space amp', unit: '×', better: 'lower' },
  ],
  legend: [
    ['record', 'audit write'],
    ['wal', 'WAL append'],
    ['batch', 'flush / compact'],
    ['page', '8 KiB page write'],
    ['query', 'point lookup'],
    ['ack', 'response / hit'],
    ['fail', 'write stall'],
  ],
  goals: [
    { text: 'Why scattered B+Tree page updates create high write amplification on heavy streams', step: 1 },
    { text: 'How an LSM-Tree absorbs writes in an in-memory sorted memtable', step: 2 },
    { text: 'How full memtables flush sequentially as immutable SSTables and record tombstones', step: 3 },
    { text: 'How Bloom filters eliminate unnecessary SSTable disk reads on absent keys', step: 6 },
    { text: 'How background compaction reclaims space amplification and trades off write amplification', step: 8 },
    { text: 'Why leveled vs size-tiered compaction behaves differently and how write stalls happen', step: 9 },
  ],
  quiz: [
    {
      q: 'Meridian Pay switches a 50,000 events/sec audit stream from a B+Tree to an LSM-Tree. Why does sequential SSTable flushing beat in-place B+Tree updates during heavy ingestion?',
      options: [
        'LSM-Trees skip writing a recovery log altogether so incoming inserts touch only RAM',
        'B+Tree leaf pages never use the buffer pool to buffer incoming row updates in RAM',
        'Writes buffer in a RAM memtable and stream sequentially instead of random page edits',
        'SSTables overwrite individual 120-byte slices in place on SSD without buffering pages',
      ],
      answer: 2,
      why: 'An LSM-Tree buffers and sorts incoming writes in a RAM memtable (backed by a sequential recovery log) and flushes full batches sequentially as SSTables, avoiding random 8 KiB page rewrites.',
    },
    {
      q: 'Audit Readers delete Merchant B from an LSM-Tree while key B still exists in L0 · SSTable 0. How does the engine record the delete?',
      options: [
        'It appends a tombstone to the WAL and memtable, then flushes a newer SSTable',
        'It seeks into L0 · SSTable 0 on disk and overwrites key B with zeros in place',
        'Background compaction pauses incoming writes immediately to rewrite every level',
        'Older SSTable files load back into RAM so readers see the removed key at once',
      ],
      answer: 0,
      why: 'SSTables are immutable, so deletes never erase old files in place. Instead, a tombstone marker appends sequentially to the WAL and memtable, shadowing older copies until compaction merges the files.',
    },
    {
      q: 'A Bloom filter for L0 · SSTable 1 returns “maybe present” for key X, yet reading L0 · SSTable 1 finds no match. Is the Bloom filter broken?',
      options: [
        'Yes: a Bloom filter guarantees zero false positives when checking disk files',
        'No: Bloom filters never produce false negatives, but allow rare false positives',
        'Yes: immutable SSTables drop deleted keys from Bloom filters after every lookup',
        'No: SSTables store hashes instead of keys, so readers must retry another level',
      ],
      answer: 1,
      why: 'A Bloom filter has zero false negatives (if it says absent, the key is definitely absent) and a small configurable false-positive rate that occasionally triggers an unnecessary SSTable read.',
    },
    {
      q: 'Meridian Pay runs an SSD-constrained analytics store where disk capacity is tight and point reads dominate. Which compaction trade-off fits best?',
      options: [
        'Size-tiered compaction, because it prevents any overlapping L0 files from forming',
        'Size-tiered compaction, because keeping duplicate tiers cuts disk usage to 1.0×',
        'Disabling compaction altogether, because Bloom filters already shrink file sizes',
        'Leveled compaction, because disjoint levels minimize space amp and read lookups',
      ],
      answer: 3,
      why: 'Leveled compaction (RocksDB default) keeps deeper levels disjoint with a 10× ratio, minimizing space and read amplification at the cost of higher write amplification from cross-level merges.',
    },
    {
      q: 'During a traffic spike, Payment API requests suddenly pause in a write stall. What caused the LSM-Tree to throttle callers?',
      options: [
        'The Bloom filter bitsets overflowed RAM and locked out every point lookup',
        'Foreground L0 flushes outpaced compaction, hitting the L0 file-count threshold',
        'The recovery log grew too small to fit a single 120-byte audit event record',
        'Leveled compaction compressed L2 too tightly for sequential SSD transfers',
      ],
      answer: 1,
      why: 'When foreground memtable flushes create overlapping L0 SSTables faster than background compaction merges them into L1, hitting the L0 stop threshold triggers a write stall until compaction catches up.',
    },
  ],
  steps: [
    {
      short: 'Random I/O',
      chapter: 'setup',
      title: 'B+Tree updates scatter random 8 KiB writes',
      body: [
        'Meridian Pay adds an audit-event stream writing 50,000 events per second (illustrative). Each event is roughly 120 bytes.',
        'A B+Tree keeps rows sorted across 8 KiB disk pages. PostgreSQL <code>block_size</code> defaults to 8192 bytes, and incoming events update scattered leaf pages across SSD.',
        'Updating an 8 KiB page per 120-byte event drives <span class="term">write amplification</span>: the ratio of storage bytes written to application bytes written. That lifts write amp to 25× in this example.',
      ],
      callout: {
        kind: 'insight',
        text: 'Sequential writes stream fast on SSD, whereas random 8 KiB page rewrites burn IOPS and flash endurance.',
      },
      metrics: { writeAmp: { v: 25, tone: 'warn' }, readLookups: 4, levels: null, spaceAmp: 1.4 },
      scene: scene(
        {
          payments: payments({ y: 185 }),
          btree: box(286, 185, 'B+Tree Engine', { icon: 'db', tone: 'violet', sub: 'in-place updates', tags: [tag('4-hop reads', 'blue')] }),
          diskZone: zone(602, 250, 384, 428, 'Disk · B+Tree Pages', { tone: 'teal', sub: 'random 8 KiB I/O' }),
          leafPages: log(602, 140, 'Leaf pages (8 KiB)', { labelAt: 'top', sub: 'scattered updates', slots: 6, to: 6, keys: 'ABCDEF', offsets: false, tone: 'teal', cells: { 1: 'hot', 4: 'hot' } }),
          ssd: box(602, 255, 'NVMe SSD', { icon: 'disk', tone: 'teal', state: 'hot', load: 0.88, sub: '25× write amp (ex.)', tags: [tag('random I/O', 'amber')] }),
          ampPanel: panel(602, 392, 'Random 8 KiB write cost', ['! 120 B event dirties 8 KiB page', '! random leaf rewrites + splits', '# 25× write amp (illustrative)']),
        },
        {
          p2b: link('payments', 'btree', { label: '120 B row' }),
          b2l: link('btree', 'leafPages', { label: 'rewrite 8 KiB', fromSide: 'r', toSide: 'l', mid: 0.45 }),
          l2s: link('leafPages', 'ssd', { label: 'random I/O', fromSide: 'b', toSide: 't' }),
        },
        [
          { path: ['p2b'], kind: 'record', keys: ['B', 'E', 'A', 'D'], rate: 2 },
          { path: ['b2l', 'l2s'], kind: 'page', rate: 2 },
        ],
      ),
    },
    {
      short: 'Memtable',
      chapter: 'solution',
      title: 'An LSM-Tree absorbs writes in a sorted memtable',
      body: [
        'Meridian Pay switches to an <span class="term">LSM-Tree</span> (Log-Structured Merge-Tree), an append-based engine that buffers writes in memory and flushes sorted files sequentially.',
        'Writes append sequentially to an on-disk recovery log and enter a <span class="term">memtable</span>: a sorted in-memory structure that absorbs updates at RAM speed.',
        'Because writes stay out of random 8 KiB disk pages until flush, write amp drops from 25× to 1× (log-only sequential writes).',
      ],
      callout: {
        kind: 'tip',
        text: 'Appending sequentially to the recovery log protects RAM state on crash, while RAM sorting eliminates random disk seeks.',
      },
      changes: [
        '− B+Tree Engine, Disk · B+Tree Pages, Leaf pages (8 KiB), NVMe SSD & Random 8 KiB write cost',
        '+ Engine · RAM (Memtable)',
        '+ Disk · WAL (wal-01)',
        '+ Disk · SSTable Levels',
        '~ Write amp 25 → 1×',
        '~ Read lookups 4 → 1',
        '~ Space amp 1.4 → 1×',
      ],
      metrics: { writeAmp: 1, readLookups: 1, levels: 0, spaceAmp: 1 },
      scene: scene(
        {
          payments: payments(),
          ramZone: ramZone(),
          memtable: memtable({ tags: [tag('sorted: A B D F', 'teal')] }),
          walZone: walZone(),
          wal: wal(3, 'ADB'),
          diskZone: diskZone({ sub: '0 files yet' }),
          diskStatus: panel(602, 240, 'SSTables on disk', ['# 0 SSTable files yet', '# writes stay in Memtable', '+ WAL secures RAM against crash']),
        },
        { p2w: p2w(), p2m: p2m() },
        [
          { path: ['p2w'], kind: 'wal', keys: ['A', 'D', 'B', 'F'], rate: 1.5 },
          { path: ['p2m'], kind: 'record', keys: ['A', 'D', 'B', 'F'], rate: 1.5 },
        ],
      ),
    },
    {
      short: 'SSTable flush',
      chapter: 'technique',
      title: 'Full memtables flush sequentially as L0 SSTables',
      body: [
        'When the active memtable reaches its size limit (64 MiB, illustrative), it freezes and a new memtable accepts incoming writes.',
        'A background worker streams frozen keys sequentially to disk as an immutable sorted file: an <span class="term">SSTable</span> (Sorted String Table) in <code>L0</code>.',
        'Flushing sorted keys in one contiguous sequential pass keeps write amp low (2× here) while retiring the older WAL segment.',
      ],
      callout: {
        kind: 'tip',
        text: 'Every SSTable is immutable and already sorted by key, so the engine never performs random in-place disk edits.',
      },
      changes: [
        '− SSTables on disk panel',
        '+ L0 · SSTable 0 (flushed from Memtable)',
        '~ Write amp 1 → 2×',
        '~ Read lookups 1 → 2',
        '~ SSTable levels 0 → 1',
      ],
      metrics: { writeAmp: 2, readLookups: 2, levels: 1, spaceAmp: 1 },
      scene: scene(
        {
          payments: payments(),
          ramZone: ramZone(),
          memtable: memtable({ tags: [tag('active: C E', 'teal')] }),
          walZone: walZone(),
          wal: wal(4, 'ADBF'),
          diskZone: diskZone({ sub: '1 file in L0' }),
          l0a: l0a({ sub: 'immutable A–F' }),
        },
        {
          p2w: p2w(),
          p2m: p2m(),
          m2l0: link('memtable', 'l0a', { label: 'flush', fromSide: 'r', toSide: 'l', mid: 0.58, labelAt: 0.76 }),
        },
        [
          { path: ['p2w'], kind: 'wal', keys: ['C', 'E'], rate: 1.2 },
          { path: ['p2m'], kind: 'record', keys: ['C', 'E'], rate: 1.2 },
          { path: ['m2l0'], kind: 'batch', keys: ['A', 'B', 'D', 'F'], rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Tombstones',
      chapter: 'technique',
      title: 'Updates and deletes append tombstones, never edit files',
      body: [
        'Because SSTables are immutable, updating or deleting key <code>B</code> never edits <code>L0 · SSTable 0</code> on disk.',
        'Instead, updates insert a newer version into the memtable, and deletes append a <span class="term">tombstone</span>: a marker recording that the key was removed.',
        'Once flushed into <code>L0 · SSTable 1</code>, both stale <code>B</code> and tombstone <code>B∅</code> sit on disk, raising space amp to 1.3×.',
      ],
      callout: {
        kind: 'insight',
        text: 'Deleting a key in an LSM-Tree temporarily <b>adds</b> bytes on disk. Space only returns when files merge later.',
      },
      changes: [
        '+ L0 · SSTable 1 (with B∅ tombstone)',
        '~ B dimmed in L0 · SSTable 0',
        '~ Read lookups 2 → 3',
        '~ Space amp 1 → 1.3×',
      ],
      metrics: { writeAmp: 2, readLookups: 3, levels: 1, spaceAmp: 1.3 },
      scene: scene(
        {
          payments: payments(),
          ramZone: ramZone(),
          memtable: memtable({ tags: [tag('wrote B∅', 'amber')] }),
          walZone: walZone(),
          wal: wal(5, 'ADBFB', { cells: { 4: 'tomb' } }),
          diskZone: diskZone({ sub: '2 files in L0' }),
          l0a: l0a({ sub: 'stale B still here', cells: { 1: 'dim' } }),
          l0b: l0b({ sub: 'newer + B∅' }),
        },
        {
          p2w: p2w(),
          p2m: p2m(),
          m2l0b: link('memtable', 'l0b', { label: 'flush B∅', fromSide: 'r', toSide: 'l', mid: 0.55, labelAt: 0.80 }),
        },
        [
          { path: ['p2w'], kind: 'wal', keys: ['B'], rate: 1 },
          { path: ['p2m'], kind: 'record', keys: ['B'], rate: 1 },
          { path: ['m2l0b'], kind: 'batch', keys: ['B', 'C', 'E', 'F'], rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Read fanout',
      chapter: 'problem',
      title: 'Point lookups must check multiple overlapping L0 files',
      body: [
        'Audit Readers now run point lookups (<code>GET key X</code>). Unlike a single B+Tree descent, key <code>X</code> can live in several places.',
        'Because each <code>L0</code> SSTable covers overlapping key ranges from recent flushes, looking up a missing key checks the memtable plus every <code>L0</code> file.',
        'Reading three overlapping <code>L0</code> SSTables alongside the memtable pushes read lookups to 4.',
      ],
      callout: {
        kind: 'warn',
        text: 'Readers must probe newest to oldest (<code>Memtable → L0 newest → oldest</code>) so newer values and tombstones shadow stale ones.',
      },
      changes: [
        '+ Readers (GET key X)',
        '+ L0 · SSTable 2',
        '~ Read lookups 3 → 4',
        '~ Space amp 1.3 → 1.4×',
      ],
      metrics: { writeAmp: 2, readLookups: { v: 4, tone: 'warn' }, levels: 1, spaceAmp: 1.4 },
      scene: scene(
        {
          payments: payments(),
          readers: readers({ tags: [tag('4 checks per miss', 'amber')] }),
          ramZone: ramZone(),
          memtable: memtable({ tags: [tag('miss → check L0', 'amber')] }),
          walZone: walZone(),
          wal: wal(5, 'ADBFB', { cells: { 4: 'tomb' } }),
          diskZone: diskZone({ sub: '3 overlapping L0 files' }),
          l0a: l0a({ sub: 'overlaps A–F', cells: { 1: 'dim' } }),
          l0b: l0b({ sub: 'overlaps B–F' }),
          l0c: l0c({ sub: 'overlaps A–E' }),
        },
        {
          p2w: p2w(),
          p2m: p2m(),
          r2m: link('readers', 'memtable', { label: 'GET X', fromSide: 'r', toSide: 'l', mid: 0.72, labelAt: 0.80 }),
          m2a: link('memtable', 'l0a', { label: 'miss', fromSide: 'r', toSide: 'l', fromShift: -8, mid: 0.55, labelAt: 0.76, tone: 'amber' }),
          m2b: link('memtable', 'l0b', { label: 'miss', fromSide: 'r', toSide: 'l', fromShift: 0, mid: 0.55, labelAt: 0.82, tone: 'amber' }),
          m2c: link('memtable', 'l0c', { label: 'miss', fromSide: 'r', toSide: 'l', fromShift: 8, mid: 0.55, labelAt: 0.86, tone: 'amber' }),
        },
        [
          { path: ['p2w'], kind: 'wal', rate: 0.8 },
          { path: ['p2m'], kind: 'record', rate: 0.8 },
          { paths: [['r2m', 'm2a'], ['r2m', 'm2b'], ['r2m', 'm2c']], kind: 'query', bounce: true, back: 'ack', rate: 2 },
        ],
      ),
    },
    {
      short: 'Bloom filter',
      chapter: 'solution',
      title: 'In-memory Bloom filters skip absent SSTable reads',
      body: [
        'Each SSTable attaches an in-memory <span class="term">Bloom filter</span>: a compact bitset that tests membership using multiple hash functions.',
        'If the filter answers that key <code>X</code> is absent, <code>X</code> is definitely not in that file, so the engine skips its disk read completely.',
        'Accepting a small false-positive rate occasionally checks an extra file, cutting read lookups from 4 down to 2 here.',
      ],
      callout: {
        kind: 'insight',
        text: 'Bloom filters have <b>zero false negatives</b> for point lookups, though range scans (<code>BETWEEN</code>) still visit overlapping SSTables.',
      },
      changes: [
        '+ Bloom Filters (in-RAM bitsets)',
        '~ L0 · SSTable 0 & 1 disk reads skipped',
        '~ Read lookups 4 → 2',
      ],
      metrics: { writeAmp: 2, readLookups: 2, levels: 1, spaceAmp: 1.4 },
      scene: scene(
        {
          payments: payments(),
          readers: readers({ tags: [tag('skips 2 disk I/Os', 'blue')] }),
          ramZone: ramZone(175, 266),
          memtable: memtable({ tags: [tag('miss → filter', 'teal')] }),
          bloom: bloom({ tags: [tag('0 false negatives', 'blue')] }),
          walZone: walZone(),
          wal: wal(5, 'ADBFB', { cells: { 4: 'tomb' } }),
          diskZone: diskZone({ sub: '3 overlapping L0 files' }),
          l0a: l0a({ state: 'dim', sub: 'skipped by filter', cells: { 1: 'dim' } }),
          l0b: l0b({ state: 'dim', sub: 'skipped by filter' }),
          l0c: l0c({ sub: 'only file checked', cells: { 2: 'hot' } }),
        },
        {
          p2w: p2w(),
          p2m: p2m(),
          r2m: link('readers', 'memtable', { label: '1. mem', fromSide: 'r', toSide: 'l', fromShift: -10, mid: 0.66, labelAt: 0.80 }),
          r2b: link('readers', 'bloom', { label: '2. bits', fromSide: 'r', toSide: 'l', fromShift: 10, mid: 0.62, labelAt: 0.50 }),
          b2a: link('bloom', 'l0a', { label: 'skip', fromSide: 'r', toSide: 'l', fromShift: -10, mid: 0.58, labelAt: 0.84, style: 'off' }),
          b2b: link('bloom', 'l0b', { label: 'skip', fromSide: 'r', toSide: 'l', fromShift: 0, mid: 0.58, labelAt: 0.78, style: 'off' }),
          b2c: link('bloom', 'l0c', { label: 'hit', fromSide: 'r', toSide: 'l', fromShift: 10, mid: 0.58, labelAt: 0.82 }),
        },
        [
          { path: ['p2w'], kind: 'wal', rate: 0.8 },
          { path: ['p2m'], kind: 'record', rate: 0.8 },
          { path: ['r2b', 'b2c'], kind: 'query', bounce: true, back: 'ack', rate: 1.5 },
        ],
      ),
    },
    {
      short: 'L0 pileup',
      chapter: 'problem',
      title: 'Overlapping L0 files pile up and bloat disk space',
      body: [
        'As events keep arriving, overlapping <code>L0</code> SSTables pile up on disk. Range scans cannot use point Bloom filters and must merge all four files.',
        'Meanwhile, overwritten keys and lingering tombstones waste capacity across unmerged files, raising <span class="term">space amplification</span>: the ratio of disk bytes to live logical data.',
        'Here, duplicate records and dead tombstones lift space amp to 1.9× and read lookups to 5.',
      ],
      callout: {
        kind: 'warn',
        text: 'Unbounded L0 growth slows range scans and wastes SSD capacity on stale values that callers already overwrote or deleted.',
      },
      changes: [
        '+ L0 · SSTable 3',
        '+ L0 pileup costs panel',
        '~ Read lookups 2 → 5',
        '~ Space amp 1.4 → 1.9×',
      ],
      metrics: { writeAmp: 2, readLookups: { v: 5, tone: 'bad' }, levels: 1, spaceAmp: { v: 1.9, tone: 'bad' } },
      scene: scene(
        {
          payments: payments(),
          readers: readers({ sub: 'range scan', tags: [tag('scans all 4 L0', 'red')] }),
          ramZone: ramZone(175, 266),
          memtable: memtable({ tags: [tag('keeps flushing', 'amber')] }),
          bloom: bloom({ tags: [tag('bypassed on scan', 'amber')] }),
          walZone: walZone(),
          wal: wal(5, 'ADBFB', { cells: { 4: 'tomb' } }),
          diskZone: diskZone({ sub: '4 overlapping L0 files' }),
          l0a: l0a({ sub: 'stale A, B, D', cells: { 1: 'dim', 2: 'dim' } }),
          l0b: l0b({ sub: 'tombstone B∅' }),
          l0c: l0c({ sub: 'stale C, E', cells: { 1: 'dim' } }),
          l0d: l0d({ sub: 'newest B, D, F, G', cells: { '0-3': 'hot' } }),
          pilePanel: panel(686, 240, 'L0 pileup costs', [
            '! 4 overlapping L0 files',
            '! range scan merges 4',
            '! stale B + B∅ use SSD',
            '# 1.9× space amp (ex.)',
          ]),
        },
        {
          p2w: p2w(),
          p2m: p2m(),
          r2m: link('readers', 'memtable', { label: 'scan', fromSide: 'r', toSide: 'l', fromShift: -10, mid: 0.66, labelAt: 0.80 }),
          r2b: link('readers', 'bloom', { label: 'bypass', fromSide: 'r', toSide: 'l', fromShift: 10, mid: 0.62, labelAt: 0.50, style: 'dashed' }),
          b2a: link('bloom', 'l0a', { fromSide: 'r', toSide: 'l', fromShift: -12, mid: 0.58, tone: 'amber' }),
          b2b: link('bloom', 'l0b', { fromSide: 'r', toSide: 'l', fromShift: -4, mid: 0.58, tone: 'amber' }),
          b2c: link('bloom', 'l0c', { fromSide: 'r', toSide: 'l', fromShift: 4, mid: 0.58, tone: 'amber' }),
          b2d: link('bloom', 'l0d', { label: 'all 4', fromSide: 'r', toSide: 'l', fromShift: 12, mid: 0.58, labelAt: 0.86, tone: 'amber' }),
        },
        [
          { path: ['p2w'], kind: 'wal', rate: 1.2 },
          { path: ['p2m'], kind: 'record', rate: 1.2 },
          { paths: [['r2m'], ['r2b', 'b2a'], ['r2b', 'b2b'], ['r2b', 'b2c'], ['r2b', 'b2d']], kind: 'query', bounce: true, back: 'ack', rate: 2.2 },
        ],
      ),
    },
    {
      short: 'Compaction',
      chapter: 'solution',
      title: 'Background compaction merges levels and drops stale keys',
      body: [
        'Background <span class="term">compaction</span> merge-sorts overlapping SSTables on disk, keeping only the newest version of each key and dropping overwritten records.',
        'Here, draining <code>L0</code> into deeper disjoint levels (<code>L1 → L2</code>) also discards bottom-level tombstones like dead <code>B</code>.',
        'That cuts space amp to 1.1× and read lookups to 3 across 3 levels, at 6× write amp.',
      ],
      callout: {
        kind: 'tip',
        text: 'Tombstones can only vanish at the bottommost level during compaction; dropping them earlier would resurrect older values below.',
      },
      changes: [
        '− L0 · SSTable 1, SSTable 2, SSTable 3 & L0 pileup costs',
        '+ L1 · disjoint, L2 · cold keys & Compaction',
        '~ Write amp 2 → 6×',
        '~ Read lookups 5 → 3',
        '~ SSTable levels 1 → 3',
        '~ Space amp 1.9 → 1.1×',
      ],
      metrics: { writeAmp: 6, readLookups: 3, levels: 3, spaceAmp: 1.1 },
      scene: steadyScene,
    },
    {
      short: 'Trade-offs',
      chapter: 'tradeoff',
      title: 'Leveled vs size-tiered compaction trade-offs',
      body: [
        'Compaction trades write, read, and space amplification against each other. No strategy minimizes all three simultaneously.',
        '<b>Leveled compaction</b> (RocksDB default) keeps <code>L1+</code> ranges disjoint at a 10× ratio. That holds space amp at 1.1× while lifting write amp to 12×.',
        '<b>Size-Tiered compaction</b> (Cassandra STCS default) merges equal-sized tiers less often, lowering write amp to ~4× at higher space amp (up to ~2×).',
      ],
      callout: {
        kind: 'insight',
        text: 'Pick <b>Leveled</b> for read-heavy or disk-tight systems, and <b>Size-Tiered</b> for heavy write streams with spare SSD space.',
      },
      changes: [
        '− Compaction',
        '+ Leveled vs Size-Tiered panel',
        '~ Write amp 6 → 12× (Leveled cost)',
      ],
      metrics: { writeAmp: { v: 12, tone: 'warn' }, readLookups: 3, levels: 3, spaceAmp: 1.1 },
      scene: scene(
        {
          payments: payments(),
          readers: readers(),
          ramZone: ramZone(175, 266),
          memtable: memtable({ tags: [tag('active: C E', 'teal')] }),
          bloom: bloom({ tags: [tag('skip absent SSTables', 'blue')] }),
          walZone: walZone(),
          wal: wal(5, 'ADBFB', { cells: { 4: 'tomb' } }),
          diskZone: diskZone({ sub: 'leveled vs size-tiered' }),
          l0a: l0a({ sub: 'newest flush' }),
          l1: l1({ sub: 'disjoint L1' }),
          l2: l2({ sub: '10× size of L1' }),
          tradePanel: panel(602, 402, 'Leveled vs Size-Tiered', [
            '> Leveled (RocksDB default)',
            '  1.1× space | 12× write amp',
            '# Size-Tiered (Cassandra STCS)',
            '  ~2× space  | ~4× write amp',
          ]),
        },
        {
          p2w: p2w(),
          p2m: p2m(),
          r2b: link('readers', 'bloom', { label: 'lookup', fromSide: 'r', toSide: 'l', mid: 0.62, labelAt: 0.50 }),
          b2l1: link('bloom', 'l1', { label: '1 file/lvl', fromSide: 'r', toSide: 'l', toShift: 8, mid: 0.22, labelAt: 0.52 }),
          l0tol1: link('l0a', 'l1', { label: 'merge', fromSide: 'r', toSide: 'l', toShift: -8, mid: 0.45 }),
          l1tol2: link('l1', 'l2', { label: '10× merge', fromSide: 'b', toSide: 't' }),
        },
        [
          { path: ['p2w'], kind: 'wal', rate: 1.1 },
          { path: ['p2m'], kind: 'record', rate: 1.1 },
          { path: ['r2b', 'b2l1'], kind: 'query', bounce: true, back: 'ack', rate: 1 },
          { path: ['l0tol1', 'l1tol2'], kind: 'batch', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Write stall',
      chapter: 'problem',
      title: 'Write stalls hit when writes outpace compaction',
      body: [
        'During a payment burst, foreground flushes outrun background compaction. Overlapping <code>L0</code> files accumulate faster than workers merge them into <code>L1</code>.',
        'Once <code>L0</code> hits its file-count limit, the engine triggers a <span class="term">write stall</span>: throttling or pausing incoming writes until compaction catches up.',
        'Under stall pressure, write amp spikes to 18×, read lookups climb to 6, and space amp degrades to 1.8× while disk I/O saturates.',
      ],
      callout: {
        kind: 'warn',
        text: 'LSM-Trees move write work to the background, not away. Under-provisioned compaction I/O surfaces as sudden write-stall latency spikes.',
      },
      changes: [
        '− Leveled vs Size-Tiered panel',
        '+ L0 · SSTable 1, 2, 3 & Compaction overloaded',
        '~ Payment API stalled at L0 limit',
        '~ Write amp 12 → 18×',
        '~ Read lookups 3 → 6',
        '~ Space amp 1.1 → 1.8×',
      ],
      metrics: { writeAmp: { v: 18, tone: 'bad' }, readLookups: { v: 6, tone: 'bad' }, levels: 3, spaceAmp: { v: 1.8, tone: 'bad' } },
      scene: scene(
        {
          payments: payments({ sub: 'burst writes', tags: [tag('write stall!', 'red')] }),
          readers: readers({ tags: [tag('6 lookups', 'red')] }),
          ramZone: ramZone(175, 266),
          memtable: memtable({ state: 'hot', tags: [tag('frozen full!', 'red')] }),
          bloom: bloom({ tags: [tag('4 L0s to probe', 'amber')] }),
          walZone: walZone(),
          wal: wal(5, 'ADBFB', { cells: { 4: 'tomb' } }),
          diskZone: diskZone({ sub: 'L0 limit exceeded', state: 'down', tone: 'red' }),
          l0a: l0a({ cells: { '0-3': 'hot' } }),
          l0b: l0b({ cells: { 0: 'tomb', '1-3': 'hot' } }),
          l0c: l0c({ cells: { '0-3': 'hot' } }),
          l0d: l0d({ cells: { '0-3': 'hot' } }),
          l1: l1({ sub: 'waiting on L0' }),
          l2: l2(),
          compact: compact({ tone: 'red', state: 'hot', load: 0.98, sub: 'lagging behind', tags: [tag('I/O saturated', 'red')] }),
        },
        {
          p2w: p2w({ style: 'fail', label: 'stalled' }),
          p2m: p2m({ style: 'fail', label: 'stall!' }),
          r2b: link('readers', 'bloom', { label: 'GET X', fromSide: 'r', toSide: 'l', mid: 0.62, labelAt: 0.50 }),
          b2d: link('bloom', 'l0d', { label: 'all L0s', fromSide: 'r', toSide: 'l', mid: 0.58, labelAt: 0.86, tone: 'red' }),
          l0tol1: link('l0a', 'l1', { label: 'blocked', fromSide: 'r', toSide: 'l', mid: 0.45, tone: 'red', style: 'dashed' }),
          c2l2: link('compact', 'l2', { label: 'lagging', fromSide: 't', toSide: 'b', tone: 'red', style: 'dashed' }),
        },
        [
          { path: ['p2m'], kind: 'fail', rate: 1.8 },
          { path: ['p2w'], kind: 'fail', rate: 1.5 },
          { path: ['r2b', 'b2d'], kind: 'query', bounce: true, back: 'ack', rate: 1.8 },
        ],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'LSM-Trees, Memtables & Compaction summed up',
      body: [
        `<ul class="takeaways">
          <li><b>LSM-Trees</b> turn scattered random updates into sequential writes using a sorted in-memory <b>memtable</b> backed by a recovery log.</li>
          <li>Full memtables flush sequentially as immutable sorted <b>SSTables</b>, while updates and deletes append <b>tombstones</b> instead of editing files.</li>
          <li>In-memory <b>Bloom filters</b> eliminate unnecessary disk reads on absent keys with zero false negatives.</li>
          <li>Background <b>compaction</b> merges levels sequentially, reclaiming <b>space amplification</b> from overwritten keys and bottom-level tombstones.</li>
          <li><b>Leveled</b> vs <b>Size-Tiered</b> compaction trades <b>write amplification</b> against space and read efficiency, and lagging compaction triggers <b>write stalls</b>.</li>
        </ul>`,
      ],
      callout: {
        kind: 'next',
        text: 'Next up: <b>Write-Ahead Logging &amp; Crash Recovery</b>. How databases guarantee committed writes survive power loss without flushing whole pages on every commit.',
      },
      changes: [
        '− L0 · SSTable 1, SSTable 2, SSTable 3 (compacted)',
        '~ Compaction caught up and write stall cleared',
        '~ Write amp 18 → 6×',
        '~ Read lookups 6 → 3',
        '~ Space amp 1.8 → 1.1×',
      ],
      metrics: { writeAmp: 6, readLookups: 3, levels: 3, spaceAmp: 1.1 },
      scene: steadyScene,
    },
  ],
};
