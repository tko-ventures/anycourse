import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// Shared Meridian Pay cast (icons & tones fixed per notes/databases/plan.md).
const api = (o = {}) =>
  box(o.x ?? 80, o.y ?? 82, 'Payment API', { icon: 'card', tone: 'orange', sub: 'inserts rows', ...o });
const reporting = (o = {}) =>
  box(o.x ?? 80, o.y ?? 212, 'Reporting', { icon: 'chart', tone: 'violet', sub: 'SELECT query', ...o });
const retention = (o = {}) =>
  box(o.x ?? 80, o.y ?? 342, 'Retention Job', { icon: 'service', tone: 'blue', sub: '18-mo purge', ...o });

const db = (o = {}) =>
  box(o.x ?? 308, o.y ?? 146, 'DB Engine', { icon: 'db', tone: 'violet', sub: 'PostgreSQL 17.12', ...o });
const ram = (o = {}) =>
  box(o.x ?? 308, o.y ?? 302, 'Buffer Pool', { icon: 'layers', tone: 'teal', sub: '64 GiB RAM pool', ...o });

const storage = (label, o = {}) =>
  zone(622, 189, 340, 346, label, { tone: 'slate', ...o });

const btree = (o = {}) =>
  box(652, 118, 'idx_ledger_tx', { icon: 'search', tone: 'blue', w: 224, sub: '420 GiB B+Tree · cold', ...o });
const heap = (o = {}) =>
  box(652, 238, 'Single Heap (4 TB)', { icon: 'disk', tone: 'teal', w: 224, sub: '18 months mixed', ...o });

const pOld = (o = {}) =>
  box(652, 82, 'ledger_2025_07', { icon: 'table', tone: 'slate', w: 224, sub: '18 GiB idx · oldest month', ...o });
const pPrev = (o = {}) =>
  box(652, 182, 'ledger_2026_11', { icon: 'table', tone: 'blue', w: 224, sub: '18 GiB idx · prior month', ...o });
const pHot = (o = {}) =>
  box(652, 282, 'ledger_2026_12', { icon: 'table', tone: 'teal', w: 224, sub: '18 GiB idx · active month', ...o });

const info = (title, lines, o = {}) =>
  panel(622, 434, title, lines, { w: 340, ...o });

// Common links.
const a2d = (o = {}) =>
  link('api', 'db', { label: 'INSERT', fromSide: 'r', toSide: 'l', toShift: -14, mid: 0.54, labelAt: 0.52, ...o });
const r2d = (o = {}) =>
  link('reporting', 'db', { label: 'SELECT', fromSide: 'r', toSide: 'l', toShift: 2, mid: 0.7, labelAt: 0.56, ...o });
const j2d = (o = {}) =>
  link('retention', 'db', { label: 'DELETE', fromSide: 'r', toSide: 'l', toShift: 18, mid: 0.22, labelAt: 0.34, ...o });
const d2r = (o = {}) =>
  link('db', 'ram', { label: 'buffers', fromSide: 'b', toSide: 't', heads: 'both', tone: 'teal', labelAt: 0.56, ...o });

const d2b = (o = {}) =>
  link('db', 'btree', { label: '420 GiB', fromSide: 'r', fromShift: -10, toSide: 'l', mid: 0.16, labelAt: 0.78, ...o });
const d2h = (o = {}) =>
  link('db', 'heap', { label: '4 TB heap', fromSide: 'r', fromShift: 10, toSide: 'l', mid: 0.16, labelAt: 0.81, ...o });

const d2old = (o = {}) =>
  link('db', 'pOld', { label: 'pruned', fromSide: 'r', fromShift: -14, toSide: 'l', mid: 0.14, labelAt: 0.8, ...o });
const d2prev = (o = {}) =>
  link('db', 'pPrev', { label: 'pruned', fromSide: 'r', fromShift: 0, toSide: 'l', mid: 0.14, labelAt: 0.8, ...o });
const d2hot = (o = {}) =>
  link('db', 'pHot', { label: 'Dec only', fromSide: 'r', fromShift: 14, toSide: 'l', mid: 0.14, labelAt: 0.84, ...o });

export default {
  id: 'partitioning',
  title: 'Table Partitioning & Data Lifecycle',
  summary: 'Split multi-terabyte tables on one node so active B+Trees fit in RAM and old months drop instantly.',
  minutes: 10,
  level: 'intermediate',
  metrics: [
    { key: 'idxGb', label: 'Active index', unit: 'GiB', better: 'lower' },
    { key: 'scanned', label: 'Partitions scanned', better: 'lower' },
    { key: 'purgeMs', label: 'Purge time', unit: 'ms', better: 'lower' },
    { key: 'planMs', label: 'Planner ms', unit: 'ms', better: 'lower' },
  ],
  legend: [
    ['sql', 'INSERT / DDL'],
    ['query', 'SELECT query'],
    ['wal', 'WAL / bloat'],
    ['meta', 'prune / detach'],
    ['lock', 'metadata lock'],
    ['abort', 'slow / unpruned'],
    ['ack', 'result / hit'],
  ],
  goals: [
    { text: 'Why deleting expired months floods WAL, locks rows, and creates table bloat', step: 2 },
    { text: 'How range table partitioning fits hot B+Trees inside RAM on one server', step: 3 },
    { text: 'How partition pruning uses the partition key to skip older months', step: 4 },
    { text: 'Why partition detach and drop expire old data in milliseconds', step: 5 },
    { text: 'Why omitting the partition key forces queries to scan all partitions', step: 7 },
    { text: 'Why global unique constraints and thousands of partitions trade off latency', step: 9 },
  ],
  quiz: [
    {
      q: 'Meridian Pay splits its 4 TB <code>ledger_entries</code> table into 18 monthly range partitions on one server. Why do live inserts and recent reads speed up?',
      options: [
        'PostgreSQL distributes each monthly partition across separate physical servers automatically',
        'Only the active month’s 18 GiB B+Tree index stays hot, fitting comfortably in RAM',
        'Partitioning converts B+Tree indexes into append-only LSM-Trees with zero page splits',
        'Declarative partitioning disables write-ahead logging on all older read-only months',
      ],
      answer: 1,
      why: 'On one machine, partitioning shrinks the active working set. Writes and recent reads touch only the current month’s smaller B+Tree, keeping hot pages resident in <code>shared_buffers</code> instead of thrashing a 420 GiB global index.',
    },
    {
      q: 'Retention Job must expire 18-month-old entries from <code>ledger_entries</code> without slowing live checkouts. Why do <code>DETACH PARTITION ... CONCURRENTLY</code> and <code>DROP TABLE</code> beat <code>DELETE</code>?',
      options: [
        'DROP TABLE moves expired rows into a compressed archive partition without holding any locks',
        'DETACH PARTITION converts row deletions into HOT updates that skip the write-ahead log',
        'PostgreSQL forbids DELETE statements against any declaratively partitioned parent table',
        'They unlink and drop the child table’s files via metadata, avoiding WAL bursts and bloat',
      ],
      answer: 3,
      why: 'A bulk <code>DELETE</code> marks millions of tuples dead, generates huge WAL bursts, and forces autovacuum to fight table bloat. Detaching and dropping a child table removes the whole month in milliseconds with zero dead tuples.',
    },
    {
      q: 'Reporting runs <code>SELECT * FROM ledger_entries WHERE tx_ref = \'TX-900\'</code> on a table partitioned by <code>created_at</code>. With <code>enable_partition_pruning = on</code>, why are all 18 partitions scanned?',
      options: [
        'The query omits created_at, so the planner cannot rule out any month’s child table',
        'Partition pruning only activates for Hash and List partitions, never Range partitions',
        'PostgreSQL disables partition pruning whenever a query uses an equality filter on text',
        'The planner skips pruning unless enable_partitionwise_join is explicitly set to on',
      ],
      answer: 0,
      why: '<b>Partition pruning</b> matches filters against each child table’s partition bounds. Without a predicate on the <b>partition key</b> (<code>created_at</code>), any child table could hold <code>TX-900</code>, forcing all 18 indexes to be probed.',
    },
    {
      q: 'You run <code>ALTER TABLE ledger_entries ADD UNIQUE (tx_ref)</code> on a table partitioned by <code>created_at</code>, and PostgreSQL rejects it. Why must the constraint be <code>UNIQUE (tx_ref, created_at)</code>?',
      options: [
        'PostgreSQL requires every partitioned index to be stored inside the pg_partman catalog',
        'Composite B+Trees cannot index text columns unless paired with a timestamp column',
        'Unique indexes live locally per child, so global uniqueness needs the partition key',
        'Partitioned tables disallow B+Tree indexes unless every column appears in the primary key',
      ],
      answer: 2,
      why: 'PostgreSQL builds indexes locally on each child partition instead of maintaining one global index across all partitions. Including the partition key lets each insert guarantee uniqueness by checking only its target child table.',
    },
    {
      q: 'An engineer splits <code>ledger_entries</code> into 5,000 hourly partitions to keep every index tiny, and OLTP latency jumps even for single-row lookups. What went wrong?',
      options: [
        'Hourly partitions force every SELECT query to run sequential scans across all child heaps',
        'Inspecting thousands of partition descriptors and taking locks bloats planning latency',
        'PostgreSQL refuses to cache any B+Tree page when a parent table exceeds 1,000 children',
        'Autovacuum stops running completely whenever child tables fall below 1 GiB on disk',
      ],
      answer: 1,
      why: 'Before pruning or executing a query, the planner inspects partition metadata and acquires <code>ACCESS SHARE</code> locks across candidate child tables and indexes. At thousands of partitions, planning and lock overhead dwarf actual lookups.',
    },
  ],
  steps: [
    {
      short: '4 TB table',
      chapter: 'setup',
      title: 'One giant ledger outgrows RAM',
      body: [
        'Meridian Pay’s single <code>ledger_entries</code> table now holds 18 months of financial history totaling 4 TB (illustrative).',
        'Measured via <code>pg_relation_size</code>, its main B+Tree index reaches 420 GiB (illustrative). That exceeds the host’s 64 GiB <code>shared_buffers</code> pool (illustrative; PostgreSQL 17.12 defaults <code>shared_buffers</code> to <code>128 MiB</code>).',
        'Hot inserts and recent queries only touch this month’s tail, yet constantly evict cold index pages from RAM.',
      ],
      callout: {
        kind: 'tip',
        text: 'Inspect <code>pg_relation_size</code> on a table or index fork to see when your working B+Tree exceeds <code>shared_buffers</code>.',
      },
      metrics: { idxGb: 420, scanned: null, purgeMs: null, planMs: 1 },
      scene: scene(
        {
          api: api({ sub: 'inserts today' }),
          reporting: reporting({ sub: 'last 30 days' }),
          db: db({ load: 0.48 }),
          ram: ram({ sub: '64 GiB (illus.)', load: 0.92, tags: [tag('420 GiB > 64 GiB', 'amber')] }),
          storage: storage('ledger_entries', { sub: '4 TB · 18 months' }),
          btree: btree(),
          heap: heap(),
          info: info('Single monolithic table', [
            '  Heap size:  4 TB (illus.)',
            '  Index size: 420 GiB (pg_relation_size)',
            '  RAM pool:   64 GiB shared_buffers',
            '! Working B+Tree thrashes disk',
          ]),
        },
        {
          a2d: a2d(),
          r2d: r2d(),
          d2r: d2r({ label: 'evicts cold' }),
          d2b: d2b(),
          d2h: d2h(),
        },
        [
          { path: ['a2d', 'd2b'], kind: 'sql', keys: ['A', 'B'], bounce: true, back: 'ack', rate: 1.0 },
          { path: ['r2d', 'd2h'], kind: 'query', keys: ['C'], bounce: true, back: 'ack', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Slow DELETE',
      chapter: 'problem',
      title: 'Deleting expired months floods WAL and locks',
      body: [
        'Compliance policy expires records after 18 months, so Retention Job runs <code>DELETE FROM ledger_entries WHERE created_at &lt; ...</code>.',
        'Purging millions of rows takes 600,000 ms (10 minutes, illustrative), holds row locks, and floods the write-ahead log.',
        'Deleted rows stay on disk as dead tuples until autovacuum reclaims them, leaving heavy table bloat behind.',
      ],
      callout: {
        kind: 'warn',
        text: 'A massive <code>DELETE</code> rewrites every touched heap and index page in WAL, competing directly with live checkouts.',
      },
      changes: [
        '+ Retention Job runs bulk DELETE',
        '~ Single Heap accumulates dead tuples and table bloat',
        '~ Purge time → 600,000 ms (illustrative)',
      ],
      metrics: { idxGb: 420, scanned: null, purgeMs: { v: 600000, tone: 'bad' }, planMs: 1 },
      scene: scene(
        {
          api: api({ sub: 'inserts contend' }),
          reporting: reporting({ sub: 'reads slowed' }),
          retention: retention({ sub: 'DELETE 18-mo', tags: [tag('600,000 ms job', 'red')] }),
          db: db({ state: 'hot', load: 0.94, tags: [tag('WAL + lock spike', 'red')] }),
          ram: ram({ sub: 'dirty pages', load: 0.96, tags: [tag('eviction storm', 'red')] }),
          storage: storage('ledger_entries', { tone: 'amber', sub: '4 TB · bloated' }),
          btree: btree({ tone: 'red', state: 'hot', sub: '420 GiB · heavy writes' }),
          heap: heap({ tone: 'red', state: 'hot', sub: 'dead tuples · table bloat', tags: [tag('vacuum storm', 'red')] }),
          info: info('Bulk DELETE bottleneck', [
            '! Scans & deletes millions of rows',
            '! Massive WAL burst + row locks',
            '! Leaves heavy table bloat behind',
            '# Purge time: 600,000 ms (illus.)',
          ]),
        },
        {
          a2d: a2d({ label: 'slow write' }),
          r2d: r2d(),
          j2d: j2d({ label: 'DELETE', tone: 'red' }),
          d2r: d2r({ label: 'dirty flush', tone: 'red' }),
          d2b: d2b({ label: 'WAL burst', tone: 'red' }),
          d2h: d2h({ label: 'dead tuples', tone: 'red', labelAt: 0.82 }),
        },
        [
          { path: ['j2d', 'd2h'], kind: 'wal', rate: 1.8 },
          { path: ['j2d', 'd2b'], kind: 'abort', rate: 1.5 },
          { path: ['a2d', 'd2b'], kind: 'sql', keys: ['A'], bounce: true, back: 'abort', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Range split',
      chapter: 'solution',
      title: 'Split into monthly range partitions on one node',
      body: [
        'Splitting one logical table into smaller physical child tables on the same server is <span class="term">table partitioning</span>.',
        'Meridian Pay recreates <code>ledger_entries</code> using <code>PARTITION BY RANGE (created_at)</code> and lets <code>pg_partman</code> roll out 18 monthly child tables.',
        'New inserts route straight into <code>ledger_2026_12</code>, whose active index shrinks to 18 GiB (illustrative) and fits comfortably inside RAM.',
      ],
      callout: {
        kind: 'tip',
        text: '<code>pg_partman</code> automates creating future monthly child tables ahead of rollover so inserts never fail without a destination.',
      },
      changes: [
        '− idx_ledger_tx and Single Heap replaced by child tables',
        '+ ledger_2025_07, ledger_2026_11, and ledger_2026_12 partitions',
        '~ Active index 420 → 18 GiB (fits shared_buffers)',
      ],
      metrics: { idxGb: { v: 18, tone: 'good' }, scanned: null, purgeMs: { v: 600000, tone: 'bad' }, planMs: 1 },
      scene: scene(
        {
          api: api({ sub: 'inserts Dec' }),
          reporting: reporting({ sub: 'ready to prune' }),
          retention: retention({ sub: 'pending fix', state: 'dim' }),
          db: db({ sub: 'routes created_at', load: 0.32, tags: [tag('1 node · 18 parts', 'green')] }),
          ram: ram({ sub: '18 GiB hot idx', load: 0.34, tags: [tag('Dec tree in RAM', 'green')] }),
          storage: storage('ledger_entries', { tone: 'violet', sub: 'RANGE (created_at)' }),
          pOld: pOld({ state: 'dim', sub: '18 GiB idx · cold disk' }),
          pPrev: pPrev({ sub: '18 GiB idx · warm' }),
          pHot: pHot({ tags: [tag('fits in RAM', 'green')] }),
          info: info('Declarative RANGE (PG 17.12)', [
            '+ Virtual parent routes writes',
            '+ 18 monthly child tables',
            '+ Active index: 18 GiB (illus.)',
            '# Fits inside 64 GiB shared_buffers',
          ]),
        },
        {
          a2d: a2d({ tone: 'green' }),
          r2d: r2d({ style: 'dashed' }),
          j2d: j2d({ label: 'old job', style: 'off' }),
          d2r: d2r({ label: 'buffer hit', tone: 'green' }),
          d2old: d2old({ label: 'cold', style: 'off' }),
          d2prev: d2prev({ label: 'warm', style: 'off' }),
          d2hot: d2hot({ label: 'route Dec', tone: 'green' }),
        },
        [
          { path: ['a2d', 'd2hot'], kind: 'sql', keys: ['A', 'B', 'C'], bounce: true, back: 'ack', rate: 1.5 },
        ],
      ),
    },
    {
      short: 'Pruning',
      chapter: 'technique',
      title: 'Partition pruning skips older months',
      body: [
        'A column or expression that determines which child table stores each row is the <span class="term">partition key</span>.',
        'Skipping child tables whose key bounds cannot match a query filter is <span class="term">partition pruning</span>.',
        'When Reporting queries <code>WHERE created_at &gt;= \'2026-12-01\'</code>, PostgreSQL uses <code>enable_partition_pruning</code> (defaults to <code>on</code>) to skip 17 months and read only December.',
      ],
      callout: {
        kind: 'insight',
        text: 'Pruning runs both at plan time for literal constants and at execution time when bind parameters resolve.',
      },
      changes: [
        '~ Reporting filters WHERE created_at >= 2026-12-01',
        '~ Planner prunes 17 older partitions (enable_partition_pruning = on)',
        '~ Partitions scanned → 1',
      ],
      metrics: { idxGb: 18, scanned: { v: 1, tone: 'good' }, purgeMs: { v: 600000, tone: 'bad' }, planMs: 1 },
      scene: scene(
        {
          api: api({ sub: 'inserts Dec' }),
          reporting: reporting({ sub: 'has created_at', tags: [tag('partition key', 'green')] }),
          retention: retention({ sub: 'pending fix', state: 'dim' }),
          db: db({ sub: 'prunes 17 of 18', load: 0.34, tags: [tag('pruning = on', 'green')] }),
          ram: ram({ sub: '18 GiB hot idx', load: 0.34, tags: [tag('Dec tree in RAM', 'green')] }),
          storage: storage('ledger_entries', { tone: 'violet', sub: 'RANGE (created_at)' }),
          pOld: pOld({ state: 'dim', sub: 'pruned (skipped)' }),
          pPrev: pPrev({ state: 'dim', sub: 'pruned (skipped)' }),
          pHot: pHot({ tags: [tag('1 of 18 scanned', 'green')] }),
          info: info('Partition pruning (PG 17.12)', [
            '> enable_partition_pruning = on',
            '+ Key filter skips 17 old months',
            '+ Reads only ledger_2026_12',
            '# Partitions scanned: 1 of 18',
          ]),
        },
        {
          a2d: a2d({ tone: 'green' }),
          r2d: r2d({ label: 'with date', tone: 'green' }),
          j2d: j2d({ label: 'old job', style: 'off' }),
          d2r: d2r({ label: 'buffer hits', tone: 'green' }),
          d2old: d2old({ label: 'pruned', style: 'off' }),
          d2prev: d2prev({ label: 'pruned', style: 'off' }),
          d2hot: d2hot({ label: 'scan Dec', tone: 'green' }),
        },
        [
          { path: ['a2d', 'd2hot'], kind: 'sql', keys: ['A', 'B'], bounce: true, back: 'ack', rate: 1.0 },
          { path: ['r2d', 'd2hot'], kind: 'query', keys: ['C', 'D'], bounce: true, back: 'ack', rate: 1.4 },
        ],
      ),
    },
    {
      short: 'Instant drop',
      chapter: 'solution',
      title: 'Instant retention with detach and drop',
      body: [
        'Unlinking a child table from its parent without scanning or deleting individual rows is a <span class="term">partition detach</span>.',
        'Retention Job runs <code>ALTER TABLE ledger_entries DETACH PARTITION ledger_2025_07 CONCURRENTLY</code> and drops the old month in 12 ms (illustrative).',
        'Metadata updates drop the child files immediately with zero row locks, zero WAL storms, and zero table bloat.',
      ],
      callout: {
        kind: 'tip',
        text: 'Use <code>DETACH PARTITION ... CONCURRENTLY</code> before archiving or dropping so queries on newer partitions are never blocked.',
      },
      changes: [
        '~ Retention Job switches from DELETE to DETACH CONCURRENTLY / DROP',
        '~ ledger_2025_07 unlinked and dropped in milliseconds',
        '~ Purge time 600,000 → 12 ms (illustrative)',
      ],
      metrics: { idxGb: 18, scanned: 1, purgeMs: { v: 12, tone: 'good' }, planMs: 1 },
      scene: scene(
        {
          api: api({ sub: 'inserts Dec' }),
          reporting: reporting({ sub: 'has created_at' }),
          retention: retention({ sub: 'DETACH / DROP', tags: [tag('12 ms · 0 bloat', 'green')] }),
          db: db({ sub: 'unlinks metadata', load: 0.3, tags: [tag('no vacuum storm', 'green')] }),
          ram: ram({ sub: '18 GiB hot idx', load: 0.32 }),
          storage: storage('ledger_entries', { tone: 'violet', sub: 'RANGE (created_at)' }),
          pOld: pOld({ state: 'dim', sub: 'detached · dropped!', tags: [tag('dropped in 12 ms', 'green')] }),
          pPrev: pPrev({ state: 'dim', sub: '18 GiB idx · warm' }),
          pHot: pHot({ tags: [tag('1 of 18 scanned', 'green')] }),
          info: info('Instant lifecycle cleanup', [
            '+ DETACH PARTITION CONCURRENTLY',
            '+ DROP TABLE frees disk at once',
            '+ Zero dead tuples, 0 WAL storm',
            '# Purge time: 12 ms (illus.)',
          ]),
        },
        {
          a2d: a2d({ tone: 'green' }),
          r2d: r2d({ label: 'with date', tone: 'green' }),
          j2d: j2d({ label: 'DETACH', tone: 'teal' }),
          d2r: d2r({ label: 'buffer hits', tone: 'green' }),
          d2old: d2old({ label: 'unlink', style: 'dashed', tone: 'teal' }),
          d2prev: d2prev({ label: 'pruned', style: 'off' }),
          d2hot: d2hot({ label: 'Dec only', tone: 'green' }),
        },
        [
          { path: ['j2d', 'd2old'], kind: 'meta', rate: 1.1 },
          { path: ['a2d', 'd2hot'], kind: 'sql', keys: ['A', 'B'], bounce: true, back: 'ack', rate: 1.1 },
          { path: ['r2d', 'd2hot'], kind: 'query', keys: ['C'], bounce: true, back: 'ack', rate: 1.1 },
        ],
      ),
    },
    {
      short: 'Hash & list',
      chapter: 'technique',
      title: 'List and hash modes fit other access keys',
      body: [
        'PostgreSQL offers three declarative modes: <b>Range</b> for time windows, <b>List</b> for discrete regions (<code>\'us\'</code>, <code>\'eu\'</code>, <code>\'ap\'</code>), and <b>Hash</b>.',
        'Hash partitioning spreads rows across N buckets (such as 16 child tables by <code>merchant_id</code>) when data has no natural expiry window.',
        'Smaller hash buckets keep per-table B+Trees and autovacuum units lean, though hash buckets cannot drop old dates cleanly.',
      ],
      callout: {
        kind: 'insight',
        text: 'Leave <code>enable_partitionwise_join</code> at its default (<code>off</code>) unless matching partition bounds justify extra planning memory on huge joins.',
      },
      changes: [
        '~ Storage shows Range, List, and Hash partitioning strategies',
        '~ DB Engine demonstrates single-bucket Hash routing',
      ],
      metrics: { idxGb: 18, scanned: 1, purgeMs: 12, planMs: 1 },
      scene: scene(
        {
          api: api({ sub: 'writes by key' }),
          reporting: reporting({ sub: 'merchant = A' }),
          retention: retention({ sub: 'Range drops fast', state: 'dim' }),
          db: db({ sub: 'routes by mode', load: 0.32 }),
          ram: ram({ sub: 'smaller trees', load: 0.34 }),
          storage: storage('Partition Modes', { tone: 'blue', sub: '3 modes' }),
          pOld: pOld({ label: 'RANGE (created_at)', tone: 'teal', sub: 'time windows · instant drop' }),
          pPrev: pPrev({ label: 'LIST (region)', tone: 'blue', sub: "'us' | 'eu' | 'ap' isolation" }),
          pHot: pHot({ label: 'HASH (merchant_id)', tone: 'violet', sub: '16 buckets · even B+Trees', tags: [tag('1 bucket hit', 'green')] }),
          info: info('Mode trade-offs (PG 17.12)', [
            '+ RANGE: time rollovers + DROP',
            '+ LIST:  tenant/region groups',
            '+ HASH:  even spread, no DROP',
            '> enable_partitionwise_join: off',
          ]),
        },
        {
          a2d: a2d(),
          r2d: r2d({ label: 'key = A', tone: 'violet' }),
          j2d: j2d({ label: 'Range only', style: 'off' }),
          d2r: d2r({ label: 'bucket hit', tone: 'green' }),
          d2old: d2old({ label: 'time range', style: 'dashed', tone: 'teal' }),
          d2prev: d2prev({ label: 'regions', style: 'dashed', tone: 'blue' }),
          d2hot: d2hot({ label: 'hash(A)', tone: 'violet' }),
        },
        [
          { path: ['r2d', 'd2hot'], kind: 'query', keys: ['A'], bounce: true, back: 'ack', rate: 1.4 },
          { path: ['a2d', 'd2old'], kind: 'sql', keys: ['B'], bounce: true, back: 'ack', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Missing key',
      chapter: 'problem',
      title: 'Queries without the partition key scan all partitions',
      body: [
        'Reporting searches for one payment reference using <code>WHERE tx_ref = \'TX-900\'</code> and omits <code>created_at</code>.',
        'Because <code>tx_ref</code> is not the partition key, partition pruning cannot eliminate any child table before execution.',
        'The executor probes all 18 monthly B+Trees in turn, turning one fast lookup into 18 separate index scans.',
      ],
      callout: {
        kind: 'warn',
        text: 'Always include the partition key in hot OLTP lookups, or derive the timestamp window from time-ordered IDs like UUIDv7.',
      },
      changes: [
        '~ Storage returns to 18 monthly Range partitions',
        '~ Reporting queries WHERE tx_ref = TX-900 without created_at',
        '~ All 18 partitions probed (no pruning possible)',
        '~ Partitions scanned 1 → 18',
      ],
      metrics: { idxGb: 18, scanned: { v: 18, tone: 'bad' }, purgeMs: 12, planMs: 1 },
      scene: scene(
        {
          api: api({ sub: 'inserts Dec' }),
          reporting: reporting({ sub: 'tx_ref = TX-900', tags: [tag('no created_at!', 'red')] }),
          retention: retention({ sub: 'DETACH / DROP', state: 'dim' }),
          db: db({ state: 'hot', sub: 'probes all 18', load: 0.78, tags: [tag('18 index probes!', 'red')] }),
          ram: ram({ sub: 'cold misses', load: 0.65, tags: [tag('17 cold misses', 'amber')] }),
          storage: storage('ledger_entries', { tone: 'amber', sub: '18 months' }),
          pOld: pOld({ tone: 'amber', sub: 'probed (1 of 18)' }),
          pPrev: pPrev({ tone: 'amber', sub: 'probed (17 of 18)' }),
          pHot: pHot({ tone: 'amber', sub: 'probed (18 of 18)', tags: [tag('all 18 scanned!', 'red')] }),
          info: info('Missing partition key', [
            "! WHERE tx_ref = 'TX-900'",
            '! Omits created_at partition key',
            '! Probes all 18 child indexes',
            '# Partitions scanned: 18',
          ]),
        },
        {
          a2d: a2d({ style: 'dashed' }),
          r2d: r2d({ label: 'no date!', tone: 'red' }),
          j2d: j2d({ label: 'idle', style: 'off' }),
          d2r: d2r({ label: 'cold reads', tone: 'amber' }),
          d2old: d2old({ label: 'probe 1', tone: 'red' }),
          d2prev: d2prev({ label: 'probe 17', tone: 'red' }),
          d2hot: d2hot({ label: 'probe 18', tone: 'red' }),
        },
        [
          { path: ['r2d', 'd2old'], kind: 'abort', bounce: true, back: 'abort', rate: 1.2 },
          { path: ['r2d', 'd2prev'], kind: 'abort', bounce: true, back: 'abort', rate: 1.2 },
          { path: ['r2d', 'd2hot'], kind: 'abort', bounce: true, back: 'abort', rate: 1.2 },
        ],
      ),
    },
    {
      short: 'Unique keys',
      chapter: 'tradeoff',
      title: 'Global unique constraints require the partition key',
      body: [
        'PostgreSQL builds indexes and <code>UNIQUE</code> constraints locally inside each child table rather than in one global B+Tree.',
        'Therefore every <code>PRIMARY KEY</code> or <code>UNIQUE</code> constraint on a partitioned table must include the partition key, such as <code>(tx_ref, created_at)</code>.',
        'Global uniqueness on <code>tx_ref</code> alone cannot be enforced across partitions without checking every child table.',
      ],
      callout: {
        kind: 'insight',
        text: 'Per-partition local indexes are why <code>DROP</code> and <code>DETACH</code> stay fast: there is no global index to rewrite.',
      },
      changes: [
        '~ Payment API enforces UNIQUE (tx_ref, created_at)',
        '~ Reporting restores created_at predicate for pruning',
        '~ Partitions scanned 18 → 1',
      ],
      metrics: { idxGb: 18, scanned: 1, purgeMs: 12, planMs: 1 },
      scene: scene(
        {
          api: api({ sub: 'UNIQUE + date', tags: [tag('includes key', 'amber')] }),
          reporting: reporting({ sub: 'has created_at', tags: [tag('pruned to 1', 'green')] }),
          retention: retention({ sub: 'DETACH / DROP', state: 'dim' }),
          db: db({ sub: 'per-child check', load: 0.34, tags: [tag('no global index', 'amber')] }),
          ram: ram({ sub: '18 GiB hot idx', load: 0.32 }),
          storage: storage('ledger_entries', { tone: 'violet', sub: 'local child indexes' }),
          pOld: pOld({ state: 'dim', sub: 'UNIQUE (tx_ref, created_at)' }),
          pPrev: pPrev({ state: 'dim', sub: 'UNIQUE (tx_ref, created_at)' }),
          pHot: pHot({ sub: 'UNIQUE (tx_ref, created_at)', tags: [tag('local B+Tree only', 'teal')] }),
          info: info('Unique constraint rule', [
            '! UNIQUE (tx_ref) -> ERROR',
            '+ UNIQUE (tx_ref, created_at) -> OK',
            '# Each child checks its own index',
            '# Keeps DETACH & DROP instant',
          ]),
        },
        {
          a2d: a2d({ label: 'with key', tone: 'green' }),
          r2d: r2d({ label: 'with date', tone: 'green' }),
          j2d: j2d({ label: 'idle', style: 'off' }),
          d2r: d2r({ label: 'buffer hits', tone: 'green' }),
          d2old: d2old({ label: 'pruned', style: 'off' }),
          d2prev: d2prev({ label: 'pruned', style: 'off' }),
          d2hot: d2hot({ label: 'local idx', tone: 'teal' }),
        },
        [
          { path: ['a2d', 'd2hot'], kind: 'sql', keys: ['A', 'B'], bounce: true, back: 'ack', rate: 1.2 },
          { path: ['r2d', 'd2hot'], kind: 'query', keys: ['C'], bounce: true, back: 'ack', rate: 1.1 },
        ],
      ),
    },
    {
      short: 'Too many',
      chapter: 'tradeoff',
      title: 'Thousands of tiny partitions stall planning and locks',
      body: [
        'Splitting into 5,000 tiny hourly partitions shrinks each index to 0.03 GiB (~30 MiB, illustrative), yet blows up planning time to 35 ms (illustrative).',
        'During planning, PostgreSQL inspects partition descriptors and acquires <code>ACCESS SHARE</code> locks across candidate child tables and indexes.',
        'Keep partition counts practical, from dozens to low hundreds, so metadata caches and lock tables (<code>max_locks_per_transaction</code> defaults to <code>64</code>) stay lean.',
      ],
      callout: {
        kind: 'warn',
        text: 'Spending 35 ms planning a 0.2 ms index lookup makes over-partitioned OLTP queries much slower than a single table.',
      },
      changes: [
        '~ Partition count grows from 18 monthly to 5,000 hourly partitions',
        '~ Active index 18 → 0.03 GiB (tiny hourly indexes)',
        '~ Planner ms 1 → 35 ms (illustrative)',
      ],
      metrics: { idxGb: 0.03, scanned: 1, purgeMs: 12, planMs: { v: 35, tone: 'bad' } },
      scene: scene(
        {
          api: api({ sub: 'waits on plan' }),
          reporting: reporting({ sub: '35 ms to plan!' }),
          retention: retention({ sub: '5,000 tables', state: 'dim' }),
          db: db({ state: 'hot', sub: '5,000 descriptors!', load: 0.96, tags: [tag('35 ms plan · locks!', 'red')] }),
          ram: ram({ state: 'hot', tone: 'amber', sub: 'catalog bloat', load: 0.88, tags: [tag('lock pressure', 'amber')] }),
          storage: storage('ledger_entries', { tone: 'amber', sub: '5,000 hourly' }),
          pOld: pOld({ label: 'ledger_h_0001', tone: 'amber', sub: '0.03 GiB · metadata lock' }),
          pPrev: pPrev({ label: 'ledger_h_2500', tone: 'amber', sub: '0.03 GiB · metadata lock' }),
          pHot: pHot({ label: 'ledger_h_5000', tone: 'red', sub: '0.03 GiB · lock storm', tags: [tag('5,000 child locks', 'red')] }),
          info: info('Over-partitioning cost', [
            '! 5,000 tiny child tables + indexes',
            '! Lock + descriptor overhead spikes',
            '! Planner ms: 1 -> 35 ms (illus.)',
            '+ Sweet spot: dozens to ~200',
          ]),
        },
        {
          a2d: a2d({ label: 'slow plan', tone: 'amber' }),
          r2d: r2d({ label: '35 ms', tone: 'red' }),
          j2d: j2d({ label: 'idle', style: 'off' }),
          d2r: d2r({ label: 'lock table', tone: 'amber' }),
          d2old: d2old({ label: 'lock', tone: 'amber' }),
          d2prev: d2prev({ label: 'lock', tone: 'amber' }),
          d2hot: d2hot({ label: 'lock+read', tone: 'red' }),
        },
        [
          { path: ['r2d', 'd2hot'], kind: 'lock', bounce: true, back: 'abort', rate: 1.5 },
          { path: ['d2old'], kind: 'lock', rate: 0.9 },
          { path: ['d2prev'], kind: 'lock', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Table partitioning and data lifecycle',
      body: [
        `<ul class="takeaways">
          <li><b>Table partitioning</b> splits one logical table into smaller physical child tables on one server so hot B+Tree indexes fit in RAM.</li>
          <li>Filtering the <b>partition key</b> triggers <b>partition pruning</b> (<code>enable_partition_pruning</code> defaults to <code>on</code>), skipping irrelevant months.</li>
          <li><b>Partition detach</b> (<code>DETACH PARTITION ... CONCURRENTLY</code>) and <code>DROP TABLE</code> expire old data in milliseconds with zero bloat.</li>
          <li>Use <b>Range</b> for time windows, <b>List</b> for categories, and <b>Hash</b> for even buckets; missing the partition key scans every partition.</li>
          <li><code>PRIMARY KEY</code> and <code>UNIQUE</code> constraints must include the partition key, and thousands of tiny partitions slow planning and lock tables.</li>
        </ul>`,
      ],
      callout: {
        kind: 'next',
        text: 'Next up: <b>Horizontal Sharding &amp; Cross-Shard Queries</b>. Splitting data across multiple independent primaries when one machine hits its write ceiling.',
      },
      changes: [
        '~ Restored 18 practical monthly partitions',
        '~ Retention Job resumes 12 ms DETACH / DROP',
        '~ Active index 0.03 → 18 GiB (hot month fits RAM)',
        '~ Planner ms 35 → 1 ms',
      ],
      metrics: { idxGb: { v: 18, tone: 'good' }, scanned: 1, purgeMs: 12, planMs: 1 },
      scene: scene(
        {
          api: api({ sub: 'inserts Dec' }),
          reporting: reporting({ sub: 'has created_at', tags: [tag('1 of 18 scanned', 'green')] }),
          retention: retention({ sub: 'DETACH / DROP', tags: [tag('12 ms · 0 bloat', 'green')] }),
          db: db({ sub: 'prunes & routes', load: 0.3, tags: [tag('1 ms plan', 'green')] }),
          ram: ram({ sub: '18 GiB hot idx', load: 0.32, tags: [tag('high buffer hit', 'green')] }),
          storage: storage('ledger_entries', { tone: 'violet', sub: '18 monthly · RANGE' }),
          pOld: pOld({ state: 'dim', sub: 'detached · dropped 12 ms' }),
          pPrev: pPrev({ state: 'dim', sub: '18 GiB idx · pruned' }),
          pHot: pHot({ tags: [tag('hot · fits in RAM', 'green')] }),
          info: info('Healthy partitioning summary', [
            '+ Hot 18 GiB index fits in RAM',
            '+ Pruning reads 1 of 18 months',
            '+ DETACH / DROP in 12 ms (0 bloat)',
            '+ Practical count: dozens to ~200',
          ]),
        },
        {
          a2d: a2d({ tone: 'green' }),
          r2d: r2d({ label: 'with date', tone: 'green' }),
          j2d: j2d({ label: 'DETACH', tone: 'teal' }),
          d2r: d2r({ label: 'buffer hits', tone: 'green' }),
          d2old: d2old({ label: 'unlink', style: 'dashed', tone: 'teal' }),
          d2prev: d2prev({ label: 'pruned', style: 'off' }),
          d2hot: d2hot({ label: 'Dec only', tone: 'green' }),
        },
        [
          { path: ['a2d', 'd2hot'], kind: 'sql', keys: ['A', 'B'], bounce: true, back: 'ack', rate: 1.1 },
          { path: ['r2d', 'd2hot'], kind: 'query', keys: ['C'], bounce: true, back: 'ack', rate: 1.1 },
          { path: ['j2d', 'd2old'], kind: 'meta', rate: 0.7 },
        ],
      ),
    },
  ],
};
