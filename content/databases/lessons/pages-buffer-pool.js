import { box, log, zone, panel, link, tag, mark, scene } from '../../../engine/kit.js';

// Shared Meridian Pay cast (icons & tones fixed per notes/databases/plan.md).
const checkout = (o = {}) => box(80, 130, 'Checkout', { icon: 'card', tone: 'orange', sub: 'balance lookups', ...o });
const settlement = (o = {}) => box(80, 265, 'Settlement', { icon: 'bank', tone: 'green', sub: 'payout updates', ...o });
const analytics = (o = {}) => box(80, 405, 'Analytics', { icon: 'chart', tone: 'violet', sub: 'full table scan', ...o });
const db = (o = {}) => box(295, 225, 'DB Engine', { icon: 'db', tone: 'violet', sub: 'storage layer', ...o });

const disk = (y = 110, o = {}) => box(615, y, 'NVMe SSD', { icon: 'disk', tone: 'teal', sub: '4–8 KiB hardware I/O', ...o });
const blocks = (o = {}) =>
  log(615, 250, 'Disk blocks', {
    labelAt: 'top',
    sub: '8 KiB transfers (not rows)',
    slots: 6,
    to: 6,
    keys: 'ABCDEF',
    offsets: false,
    tone: 'teal',
    ...o,
  });

const pageZone = (o = {}) =>
  zone(615, 250, 340, 390, 'Page 0 · 8,192 B (8 KiB)', { tone: 'violet', sub: 'slotted page', ...o });
const ptrs = (to, o = {}) =>
  log(615, 150, 'Header + line pointers →', {
    labelAt: 'top',
    sub: '24 B hdr + 4 B ptrs (lower=48)',
    slots: 9,
    to,
    offsets: false,
    ...o,
  });

const pool = (o = {}) =>
  zone(615, 115, 340, 168, 'Buffer Pool · RAM', { tone: 'blue', sub: 'shared_buffers (128 MiB)', ...o });
const frames = (to, keys, o = {}) =>
  log(635, 128, 'frames', {
    slots: 6,
    to,
    keys,
    offsets: false,
    ...o,
  });

const cToDb = (o = {}) => link('checkout', 'db', { label: 'read', toShift: -10, ...o });
const sToDb = (o = {}) => link('settlement', 'db', { label: 'write', toShift: 10, ...o });
const aToDb = (o = {}) => link('analytics', 'db', { label: 'seq scan', fromSide: 'r', toSide: 'b', ...o });
const dbToDisk = (o = {}) => link('db', 'disk', { label: 'block I/O', fromSide: 'r', toSide: 'l', ...o });
const dbToPage = (o = {}) => link('db', 'pageZone', { label: 'page I/O', fromSide: 'r', toSide: 'l', ...o });
const dbToPool = (o = {}) => link('db', 'pool', { label: 'page req', fromSide: 'r', toSide: 'l', ...o });
const poolToDisk = (o = {}) => link('pool', 'disk', { label: 'miss / flush', fromSide: 'b', toSide: 't', ...o });

const crashPanel = panel(615, 430, 'RAM lost before SSD flush', [
  '! 4 dirty RAM pages vanished',
  '! SSD holds stale balances',
  '+ Next: write WAL before heap',
]);

const crashScene = scene(
  {
    checkout: checkout({ sub: 'blocked reads' }),
    settlement: settlement({ sub: 'unflushed payouts' }),
    db: db({ sub: 'power lost', state: 'down', tone: 'red', tags: [tag('power cut', 'red')] }),
    pool: pool({ state: 'down', tone: 'red', sub: 'volatile RAM wiped' }),
    frames: frames(6, 'ABCDEF', {
      state: 'down',
      sub: 'RAM wiped',
      cells: { '0-3': 'open', '4-5': 'dim' },
      marks: [mark(0, '4 dirty lost!', 'red', 'bottom')],
    }),
    disk: disk(282, { sub: '8 KiB heap pages', tags: [tag('stale on disk', 'amber')] }),
    crashPanel,
  },
  {
    cToDb: cToDb({ style: 'fail' }),
    sToDb: sToDb({ style: 'fail' }),
    dbToPool: dbToPool({ style: 'fail', label: 'RAM lost' }),
    poolToDisk: poolToDisk({ style: 'fail', label: 'unflushed' }),
  },
  [
    { path: ['cToDb'], kind: 'fail', rate: 1 },
    { path: ['sToDb'], kind: 'fail', rate: 1 },
    { path: ['poolToDisk'], kind: 'fail', rate: 0.7 },
  ],
);

export default {
  id: 'pages-buffer-pool',
  title: 'Pages, Slotted Storage & the Buffer Pool',
  summary: 'Why databases pack rows into fixed 8 KiB slotted pages and cache hot frames in an in-memory buffer pool.',
  minutes: 10,
  level: 'beginner',
  metrics: [
    { key: 'pageKb', label: 'Page size', unit: 'KiB' },
    { key: 'hit', label: 'Buffer hit', unit: '%', better: 'higher' },
    { key: 'reads', label: 'Disk reads', better: 'lower' },
    { key: 'dirty', label: 'Dirty pages', better: 'lower' },
  ],
  legend: [
    ['query', 'lookup / scan'],
    ['record', 'row update'],
    ['page', '8 KiB page I/O'],
    ['ack', 'response'],
    'fail',
  ],
  goals: [
    { text: 'Why disks transfer fixed blocks instead of single rows', step: 1 },
    { text: 'How a slotted page arranges line pointers, free space, and tuples', step: 3 },
    { text: 'How updates and deletes avoid shifting bytes inside a page', step: 4 },
    { text: 'How a buffer pool turns cold disk reads into RAM buffer hits', step: 6 },
    { text: 'How pinning active frames and dirty pages defer random disk writes', step: 7 },
    { text: 'How clock sweep eviction works and why table scans thrash the buffer pool', step: 8 },
  ],
  quiz: [
    {
      q: 'Settlement deletes Merchant E and grows Merchant B’s row inside Page 0. Why can existing indexes still locate Merchant B without rewriting every index entry?',
      options: [
        'The database shifts all other rows down immediately and updates every index in lockstep',
        'Indexes store a page number plus slot index, so only B’s 4-byte line pointer inside Page 0 changes',
        'Deleted rows are moved to an overflow file while active indexes bypass Page 0 completely',
      ],
      answer: 1,
      why: 'A slotted page decouples external <code>(page, slot)</code> addresses from exact byte offsets. Moving <code>B</code> inside free space or marking <code>E</code> dead updates only the line pointer array on Page 0.',
    },
    {
      q: 'Checkout is mid-read on frame A while Settlement modifies Merchant B in RAM and returns OK. Which statement describes both frames accurately?',
      options: [
        'Frame A is pinned so eviction skips it; frame B is dirty and waits in RAM for a background flush',
        'Frame A is marked dirty for safety; frame B is immediately fsynced to SSD before returning',
        'Both frames stay unpinned once read starts, and the clock sweep flushes A before B can commit',
      ],
      answer: 0,
      why: 'Pinning protects an actively read frame from replacement mid-access. Writes mutate RAM and mark the frame dirty to avoid blocking on slow random 8 KiB heap writes.',
    },
    {
      q: 'Analytics runs a full sequential scan of a 200 GiB table on Meridian Pay’s primary database. Why does Checkout’s p99 read latency jump sharply?',
      options: [
        'The scan pins every page in shared_buffers forever, blocking Checkout from running SQL queries',
        'Cold scan pages cycle through the buffer pool and evict hot merchant frames out of RAM',
        'Sequential scans bypass slotted pages and rewrite line pointers across the entire table',
      ],
      answer: 1,
      why: 'Without scan-buffer isolation (such as a small ring buffer), loading gigabytes of cold pages pushes hot working-set pages out of RAM, collapsing the buffer hit rate.',
    },
    {
      q: 'Four dirty pages hold confirmed Meridian Pay payouts in the buffer pool when power drops before background flushing completes. What happens?',
      options: [
        'The SSD controller replays RAM frames automatically from hardware blocks on the next boot',
        'Line pointers recover the modified balances from free space inside the 8 KiB heap pages',
        'Those RAM-only page changes vanish unless a sequential log recorded them on disk first',
      ],
      answer: 2,
      why: 'Buffer pool frames live in volatile memory. Unless a sequential write-ahead log recorded the changes on disk first, unflushed dirty heap pages are lost on power cut.',
    },
  ],
  steps: [
    {
      short: 'Disk blocks',
      chapter: 'setup',
      title: 'Disks transfer fixed blocks, not single rows',
      body: [
        'Meridian Pay stores merchant rows that are often only 120 bytes wide. Storage hardware and OS kernels never read or write 120 bytes on their own.',
        'Every NVMe SSD transfer moves a fixed hardware block, typically 4 to 8 KiB. Even asking for Merchant A pulls an entire block across the bus.',
      ],
      callout: { kind: 'insight', text: 'Storage speaks in fixed-size blocks. Everything a database builds on disk starts by fitting variable rows neatly into those blocks.' },
      metrics: { pageKb: null, hit: null, reads: 1, dirty: null },
      scene: scene(
        {
          checkout: checkout(),
          settlement: settlement(),
          db: db(),
          disk: disk(110),
          blocks: blocks(),
        },
        { cToDb: cToDb(), sToDb: sToDb(), dbToDisk: dbToDisk() },
        [
          { path: ['cToDb', 'dbToDisk'], kind: 'query', bounce: true, back: 'ack', rate: 0.8 },
          { path: ['sToDb', 'dbToDisk'], kind: 'record', bounce: true, back: 'ack', rate: 0.5 },
        ],
      ),
    },
    {
      short: 'Row hunt',
      chapter: 'problem',
      title: 'Fetching single rows wastes whole block reads',
      body: [
        'Suppose the engine did not group rows into pages and instead hunted individual 120-byte records directly on SSD. Each lookup still pays for a full 8 KiB block transfer.',
        'In this example, 1,000 balance lookups trigger 1,000 tiny random disk reads. Over 98% of every 8 KiB block transferred is thrown away.',
      ],
      callout: { kind: 'warn', text: 'Random unbatched disk reads waste both IOPS and bandwidth because storage hardware cannot transfer less than one block.' },
      changes: ['+ Tiny random row reads panel', '~ SSD overloaded with random I/Os', '~ Disk reads 1 → 1000'],
      metrics: { pageKb: null, hit: null, reads: { v: 1000, tone: 'bad' }, dirty: null },
      scene: scene(
        {
          checkout: checkout(),
          settlement: settlement(),
          db: db({ load: 0.8 }),
          disk: disk(110, { state: 'hot', load: 0.95, tags: [tag('1,000 random I/Os', 'red')] }),
          blocks: blocks({ cells: { '0-5': 'hot' } }),
          ioCost: panel(615, 385, 'Tiny random row reads', [
            '! 1,000 lookups → 1,000 I/Os',
            '! pulls 8 KiB for 120 B row',
            '# 98.5% of transfer discarded',
          ]),
        },
        { cToDb: cToDb(), sToDb: sToDb(), dbToDisk: dbToDisk({ tone: 'red' }) },
        [
          { path: ['cToDb', 'dbToDisk'], kind: 'query', bounce: true, back: 'ack', rate: 2.5 },
          { path: ['sToDb', 'dbToDisk'], kind: 'record', bounce: true, back: 'ack', rate: 1.2 },
        ],
      ),
    },
    {
      short: 'Slotted page',
      chapter: 'solution',
      title: 'Pack rows inside an 8 KiB slotted page',
      body: [
        'A <span class="term">page</span> is the fixed-size block of bytes (8 KiB in PostgreSQL) that a database reads and writes as one unit. PostgreSQL <code>block_size</code> defaults to 8192 bytes, SQLite <code>PRAGMA page_size</code> defaults to 4096 bytes, and InnoDB <code>innodb_page_size</code> defaults to 16 KiB.',
        'A <span class="term">slotted page</span> stores line pointers at the front, free space in the middle, and variable-length rows growing backward from the end.',
        'Lab <code>pageinspect</code> output on Page 0 shows a 24-byte header and six 4-byte pointers (<code>lower = 48</code>). Rows grow backward from byte 8,192 (<code>upper = 7808</code>). Packing many rows per page drops our example’s disk reads from 1,000 down to 120.',
      ],
      callout: { kind: 'tip', text: 'PostgreSQL fixes <code>block_size</code> at compile time (8 KiB default), while SQLite picks <code>PRAGMA page_size</code> (4 KiB default) when creating a file.' },
      changes: [
        '− NVMe SSD',
        '− Disk blocks',
        '− Tiny random row reads',
        '+ Page 0 · 8,192 B (8 KiB)',
        '+ Page size → 8 KiB',
        '~ Disk reads 1000 → 120',
      ],
      metrics: { pageKb: 8, hit: null, reads: 120, dirty: null },
      scene: scene(
        {
          checkout: checkout(),
          settlement: settlement(),
          db: db({ sub: 'slotted storage' }),
          pageZone: pageZone(),
          ptrs: ptrs(7, {
            keys: 'HABCDEF',
            marks: [mark(7, 'lower=48', 'blue', 'bottom')],
          }),
          byteMap: panel(615, 325, '8 KiB page map (pageinspect)', [
            '# 0..23      Header (24 B)',
            '> 24..47     6 ptrs (lower = 48)',
            '  48..7807   Free space (7,760 B)',
            '+ 7808..8191 Tuples (upper = 7808)',
            '# special = 8192 (heap end)',
          ]),
        },
        { cToDb: cToDb(), sToDb: sToDb(), dbToPage: dbToPage() },
        [
          { path: ['cToDb', 'dbToPage'], kind: 'page', keys: ['A', 'B', 'C'], bounce: true, back: 'ack', rate: 1.2 },
          { path: ['sToDb', 'dbToPage'], kind: 'record', bounce: true, back: 'ack', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'Update shift',
      chapter: 'technique',
      title: 'Updates and deletes avoid shifting bytes inside a page',
      body: [
        'Suppose Settlement deletes Merchant E and updates Merchant B to a longer row, while Merchant G arrives. Shifting tuples A through F on disk for every edit would stall writes.',
        'Instead, deleting E simply marks E’s 4-byte line pointer dead (∅) without moving neighboring rows. Updated B and new G append into the free space between <code>lower</code> and <code>upper</code>.',
        'External indexes address <code>(page, slot)</code>, not raw byte offsets, so moving B inside the page never breaks index pointers. Engines track remaining room per page via structures like <code>pg_freespacemap</code>.',
      ],
      callout: { kind: 'insight', text: 'Line pointers give every row a stable slot ID inside the page while letting the database repack or reclaim dead bytes later.' },
      changes: [
        '+ Pointer G added (lower=52)',
        '~ Pointer E marked dead (∅)',
        '~ B updated in middle free space',
      ],
      metrics: { pageKb: 8, hit: null, reads: 120, dirty: null },
      scene: scene(
        {
          checkout: checkout(),
          settlement: settlement(),
          db: db({ sub: 'slotted storage' }),
          pageZone: pageZone({ sub: 'in-page updates' }),
          ptrs: ptrs(8, {
            sub: '24 B hdr + 7 ptrs (lower=52)',
            keys: 'HABCDEFG',
            cells: { 5: 'tomb', 2: 'hot' },
            marks: [mark(8, 'lower=52', 'blue', 'bottom')],
          }),
          byteMap: panel(615, 325, 'After delete E + update B + G', [
            '# ptr E → dead ∅ (no byte shift)',
            '> 24..51     ptr G added (lower=52)',
            '  52..7687   Free space (7,636 B)',
            '! 7688..8191 B, G + dead E',
            '# page free space updated',
          ]),
        },
        { cToDb: cToDb(), sToDb: sToDb(), dbToPage: dbToPage() },
        [
          { path: ['cToDb', 'dbToPage'], kind: 'query', bounce: true, back: 'ack', rate: 0.9 },
          { path: ['sToDb', 'dbToPage'], kind: 'record', keys: ['B', 'E', 'G'], bounce: true, back: 'ack', rate: 1.1 },
        ],
      ),
    },
    {
      short: 'Cold disk',
      chapter: 'problem',
      title: 'Reading even 8 KiB from SSD is still slow',
      body: [
        'Slotted pages stop byte waste, yet reading an 8 KiB page from NVMe SSD still takes roughly 100 µs. Reading RAM takes ~100 ns, about 1,000× faster.',
        'At Meridian Pay, hot merchants like A and B receive most balance lookups. Without an in-memory cache, every single query misses RAM and hits SSD repeatedly.',
        'For 1,000 lookups in this scenario, cold disk reads climb back to 1,000 I/Os and saturate storage latency.',
      ],
      callout: { kind: 'warn', text: 'Fast NVMe hardware does not fix uncached hot pages: RAM is still orders of magnitude faster per read than SSD.' },
      changes: [
        '− Page 0 · 8,192 B (8 KiB)',
        '− Header + line pointers →',
        '− After delete E + update B + G',
        '+ NVMe SSD (cold reads)',
        '+ NVMe SSD vs RAM latency',
        '~ Disk reads 120 → 1000',
      ],
      metrics: { pageKb: 8, hit: 0, reads: { v: 1000, tone: 'bad' }, dirty: null },
      scene: scene(
        {
          checkout: checkout(),
          settlement: settlement(),
          db: db({ sub: 'no RAM buffer', load: 0.85 }),
          disk: disk(195, {
            sub: '8 KiB heap pages',
            state: 'hot',
            load: 0.92,
            tags: [tag('1,000 cold reads', 'red')],
          }),
          latencyPanel: panel(615, 360, 'NVMe SSD vs RAM latency', [
            '  RAM access   ~100 ns',
            '! NVMe page    ~100 µs (1,000×)',
            '! 1,000 reads  → ~100 ms total',
          ]),
        },
        { cToDb: cToDb(), sToDb: sToDb(), dbToDisk: dbToDisk({ label: 'cold read', tone: 'red' }) },
        [
          { path: ['cToDb', 'dbToDisk'], kind: 'page', keys: ['A', 'B', 'A'], bounce: true, back: 'ack', rate: 2.6 },
          { path: ['sToDb', 'dbToDisk'], kind: 'record', bounce: true, back: 'ack', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Buffer pool',
      chapter: 'solution',
      title: 'The buffer pool turns disk reads into buffer hits',
      body: [
        'A <span class="term">buffer pool</span> is a fixed-size region of RAM divided into page-sized frames for caching disk pages. PostgreSQL <code>shared_buffers</code> defaults to 128 MiB (16,384 × 8 KiB pages), InnoDB <code>innodb_buffer_pool_size</code> defaults to 128 MiB, and SQLite <code>PRAGMA cache_size</code> defaults to 2000 pages.',
        'A <span class="term">buffer hit</span> happens when the engine finds a requested page already resident in RAM and skips disk I/O.',
        'Here, keeping hot pages A through D in RAM lifts buffer hits to 98% and leaves only 2% (20 of 1,000 lookups) hitting NVMe SSD.',
      ],
      callout: { kind: 'tip', text: 'Engines manage their own buffer pool instead of relying only on the OS cache. That gives exact control over pinning, dirty flushing, and eviction.' },
      changes: [
        '+ Buffer Pool · RAM (shared_buffers)',
        '− NVMe SSD vs RAM latency',
        '~ Buffer hit 0 → 98%',
        '~ Disk reads 1000 → 20',
      ],
      metrics: { pageKb: 8, hit: 98, reads: 20, dirty: 0 },
      scene: scene(
        {
          checkout: checkout(),
          settlement: settlement(),
          db: db({ sub: 'buffer manager', load: 0.2 }),
          pool: pool(),
          frames: frames(4, 'ABCD'),
          disk: disk(282, { sub: '8 KiB heap pages' }),
        },
        { cToDb: cToDb(), sToDb: sToDb(), dbToPool: dbToPool(), poolToDisk: poolToDisk() },
        [
          {
            paths: [
              { path: ['cToDb', 'dbToPool'], weight: 0.98 },
              { path: ['cToDb', 'dbToPool', 'poolToDisk'], weight: 0.02 },
            ],
            pick: 'weights',
            kind: 'query',
            bounce: true,
            back: 'ack',
            rate: 2.5,
          },
        ],
      ),
    },
    {
      short: 'Pin & dirty',
      chapter: 'technique',
      title: 'Pin active frames and defer writes with dirty pages',
      body: [
        'To <span class="term">pin</span> a frame means incrementing its active reference count so no worker can evict that page while a query uses it. Checkout pins frame A while reading its tuples.',
        'A <span class="term">dirty page</span> is a RAM frame whose contents were modified in memory and have not yet been written back to disk.',
        'When Settlement updates B, C, and D in RAM, the engine marks those 3 frames dirty and replies right away. Slow random 8 KiB SSD writes wait for background flushing.',
      ],
      callout: { kind: 'tip', text: 'Use <code>pg_buffercache</code> to inspect <code>shared_buffers</code> frames, usage counts, and dirty flags live; <code>bgwriter_delay</code> defaults to 200 ms for background flushing.' },
      changes: [
        '+ Frame E loaded into pool',
        '+ Frame A pinned during read',
        '+ B, C, D marked dirty in RAM',
        '~ Dirty pages 0 → 3',
      ],
      metrics: { pageKb: 8, hit: 98, reads: 20, dirty: 3 },
      scene: scene(
        {
          checkout: checkout(),
          settlement: settlement(),
          db: db({ sub: 'buffer manager', load: 0.2 }),
          pool: pool(),
          frames: frames(5, 'ABCDE', {
            cells: { 0: 'hot', 1: 'open', 2: 'open', 3: 'open' },
            marks: [mark(0, 'pin', 'amber', 'top'), mark(1, 'dirty ×3', 'orange', 'bottom')],
          }),
          disk: disk(282, { sub: '8 KiB heap pages' }),
        },
        { cToDb: cToDb(), sToDb: sToDb(), dbToPool: dbToPool(), poolToDisk: poolToDisk() },
        [
          { path: ['cToDb', 'dbToPool'], kind: 'query', keys: ['A'], bounce: true, back: 'ack', rate: 1.6 },
          { path: ['sToDb', 'dbToPool'], kind: 'record', keys: ['B', 'C', 'D'], bounce: true, back: 'ack', rate: 1.2 },
          { path: ['poolToDisk'], kind: 'page', rate: 0.3 },
        ],
      ),
    },
    {
      short: 'Eviction',
      chapter: 'tradeoff',
      title: 'Clock sweep eviction and scan thrashing',
      body: [
        'A <span class="term">clock sweep</span> scans buffer frames in a circle, decrementing usage counts until it finds an unpinned frame with zero recent hits to evict. Dirty victims flush to SSD before reuse.',
        'Now Analytics runs a full table scan, loading cold pages into every frame. Here, unguarded cold reads evict hot A and E, flush dirty B and C, and drop buffer hits to 24%. Disk reads spike to 760.',
        'Engines protect hot pages from scan thrashing by confining large sequential scans to a tiny ring buffer of reusable frames.',
      ],
      callout: { kind: 'warn', text: 'One unindexed scan over a multi-terabyte table can flush an entire OLTP working set out of RAM if scan buffers are not bounded.' },
      changes: [
        '+ Analytics',
        '+ Why a scan thrashes RAM',
        '+ Frame F loaded by scan',
        '~ Clock sweep evicts A, E and flushes B, C',
        '~ Buffer hit 98 → 24%',
        '~ Disk reads 20 → 760',
        '~ Dirty pages 3 → 1',
      ],
      metrics: { pageKb: 8, hit: { v: 24, tone: 'bad' }, reads: { v: 760, tone: 'bad' }, dirty: 1 },
      scene: scene(
        {
          checkout: checkout(),
          settlement: settlement(),
          analytics: analytics(),
          db: db({ sub: 'scan thrashing', load: 0.78 }),
          pool: pool({ sub: 'clock sweep evicting' }),
          frames: frames(6, 'ABCDEF', {
            cells: { 0: 'gone', 1: 'dim', 2: 'dim', 3: 'open', 4: 'gone', 5: 'hot' },
            marks: [mark(4, 'clock hand', 'amber', 'top'), mark(3, 'dirty', 'orange', 'bottom')],
          }),
          disk: disk(282, { sub: 'heavy scan + flush', state: 'hot', load: 0.86, tags: [tag('scan + flush I/O', 'amber')] }),
          scanPanel: panel(615, 430, 'Why a scan thrashes RAM', [
            '! Cold scan evicts hot A, E',
            '# Clock sweep drops usage → 0',
            '+ Fix: small scan ring buffer',
          ]),
        },
        { cToDb: cToDb(), sToDb: sToDb(), aToDb: aToDb(), dbToPool: dbToPool(), poolToDisk: poolToDisk({ tone: 'amber' }) },
        [
          { path: ['aToDb', 'dbToPool', 'poolToDisk'], kind: 'page', bounce: true, back: 'page', rate: 2.2 },
          {
            paths: [
              { path: ['cToDb', 'dbToPool'], weight: 0.24 },
              { path: ['cToDb', 'dbToPool', 'poolToDisk'], weight: 0.76 },
            ],
            pick: 'weights',
            kind: 'query',
            bounce: true,
            back: 'ack',
            rate: 1.6,
          },
        ],
      ),
    },
    {
      short: 'Memory loss',
      chapter: 'problem',
      title: 'Dirty RAM pages vanish on a power cut',
      body: [
        'Steady traffic resumes and updates A through D in RAM, leaving 4 dirty pages. Even though the background writer can flush up to <code>bgwriter_lru_maxpages</code> (default 100) per sweep, dirty RAM pages always lag slightly behind commits.',
        'Suddenly, power drops. Everything inside volatile RAM disappears before reaching NVMe SSD, leaving stale balances on disk and dropping cold buffer hits to 0%.',
        'Flushing entire random 8 KiB heap pages on every commit would destroy throughput. Databases solve this gap by appending sequential log records before changing heap pages.',
      ],
      callout: { kind: 'warn', text: 'Buffer pools solve speed, not durability: dirty RAM frames must be protected by a sequential write-ahead log on disk.' },
      changes: [
        '− Analytics',
        '− Why a scan thrashes RAM',
        '+ RAM lost before SSD flush',
        '~ Power cut: DB Engine & Buffer Pool down',
        '~ Buffer hit 24 → 0%',
        '~ Disk reads 760 → 1000',
        '~ Dirty pages 1 → 4',
      ],
      metrics: { pageKb: 8, hit: { v: 0, tone: 'bad' }, reads: { v: 1000, tone: 'bad' }, dirty: { v: 4, tone: 'bad' } },
      scene: crashScene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Pages and the buffer pool, summed up',
      body: [
        `<ul class="takeaways">
          <li>Storage moves fixed blocks (typically 4–8 KiB), so engines pack rows into fixed <b>slotted pages</b> (8 KiB default in PostgreSQL).</li>
          <li>Forward-growing 4-byte line pointers let updates and deletes skip shifting bytes across the page.</li>
          <li>The <b>buffer pool</b> caches hot 8 KiB pages in RAM, turning ~100 µs disk reads into ~100 ns buffer hits.</li>
          <li>Active reads <b>pin</b> frames against eviction, while writes modify RAM and mark frames <b>dirty</b>.</li>
          <li>A <b>clock sweep</b> evicts cold pages (flushing dirty ones first), and scan ring buffers prevent table scans from thrashing RAM.</li>
          <li>Dirty RAM frames vanish on power loss, which is why durable commits need a sequential log before heap writes.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>B+Trees: How Databases Find Rows Fast</b>. How balanced trees across 8 KiB pages locate any merchant in 3–4 hops.' },
      metrics: { pageKb: 8, hit: { v: 0, tone: 'bad' }, reads: { v: 1000, tone: 'bad' }, dirty: { v: 4, tone: 'bad' } },
      scene: crashScene,
    },
  ],
};
