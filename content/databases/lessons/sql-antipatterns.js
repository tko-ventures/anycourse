import { box, log, zone, panel, link, tag, mark, scene } from '../../../engine/kit.js';

// Shared Meridian Pay cast (icons & tones fixed per notes/databases/plan.md).
const portal = (o = {}) =>
  box(84, 94, 'Merchant Portal', { icon: 'users', tone: 'slate', sub: 'page 1 · 20 rows', ...o });

const api = (o = {}) =>
  box(84, 226, 'Dashboard API', { icon: 'service', tone: 'blue', sub: '1 SQL / view', ...o });

const db = (o = {}) =>
  box(304, 226, 'DB Engine', { icon: 'db', tone: 'violet', sub: 'PostgreSQL 17.12', ...o });

const planCache = (o = {}) =>
  box(304, 94, 'Plan Cache', { icon: 'layers', tone: 'teal', sub: 'plan_cache_mode', ...o });

const sqlPanel = (title, lines, o = {}) =>
  panel(194, 416, title, lines, { w: 344, ...o });

const idxZone = (title, o = {}) =>
  zone(618, 122, 356, 194, title, { tone: 'blue', ...o });

const heapZone = (title, o = {}) =>
  zone(618, 372, 356, 220, title, { tone: 'orange', ...o });

const idxLog = (keys, o = {}) =>
  log(696, 134, 'B+Tree leaf', {
    slots: 5,
    to: 5,
    keys,
    offsets: false,
    tone: 'blue',
    ...o,
  });

const heapLog = (keys, o = {}) =>
  log(696, o.y ?? 374, 'Heap pages', {
    slots: 5,
    to: 5,
    keys,
    offsets: false,
    tone: 'orange',
    ...o,
  });

const p2a = (o = {}) => link('portal', 'api', { label: 'GET /tx', fromSide: 'b', toSide: 't', ...o });
const a2d = (o = {}) => link('api', 'db', { label: '1 SQL', fromSide: 'r', toSide: 'l', ...o });
const d2i = (o = {}) => link('db', 'idxLog', { label: 'seek', fromSide: 'r', toSide: 'l', mid: 0.25, labelAt: 0.72, ...o });
const i2h = (o = {}) => link('idxLog', 'heapLog', { label: '20 rows', fromSide: 'b', fromCell: 1, toSide: 't', toCell: 1, labelAt: 0.41, ...o });
const d2h = (o = {}) => link('db', 'heapLog', { label: 'seq scan', fromSide: 'r', toSide: 'l', mid: 0.25, labelAt: 0.72, ...o });
const d2c = (o = {}) => link('db', 'planCache', { label: 'auto', fromSide: 't', toSide: 'b', labelAt: 0.35, tone: 'teal', ...o });

const TX_IDX_KEYS = ['A', 'A', 'A', 'B', 'C'];
const MERCH_KEYS = ['B', 'C', 'D', 'E', 'F'];
const DEEP_KEYS = ['A', 'A', 'A', 'A', 'A'];
const MIX_IDX_KEYS = ['A', 'A', 'B', 'C', 'D'];
const MIX_HEAP_KEYS = ['B', 'A', 'C', 'E', 'D'];
const A_HEAP_KEYS = ['A', 'C', 'A', 'E', 'A'];

const RECAP_IDX_KEYS = ['A', 'B', 'C', 'D', 'E'];

const recapScene = scene(
  {
    portal: portal({ sub: 'tenant E (50 rows)' }),
    api: api({ sub: 'JOIN · keyset', tags: [tag('batched & sargable', 'green')] }),
    planCache: planCache({ tone: 'teal', sub: 'force_custom_plan' }),
    db: db({ load: 0.09, tags: [tag('3 ms p95', 'green')] }),
    sqlPanel: sqlPanel('Fast SQL Checklist (PG 17.12)', [
      '+ JOIN / ANY($1) stops N+1 loops',
      '+ keyset (ts, tx_id) < ($2, $3)',
      '+ bare column range & no SELECT *',
      '+ force_custom_plan on skewed $1',
    ]),
    idxZone: idxZone('Index · idx_tx_merchant_ts', { sub: '50 rows for E' }),
    idxLog: idxLog(RECAP_IDX_KEYS, { cells: { 4: 'hot' }, sub: 'custom seek' }),
    heapZone: heapZone('Heap · transactions', { sub: '50 rows' }),
    heapLog: heapLog(MIX_HEAP_KEYS, { cells: { 3: 'hot' }, sub: 'no seq scan' }),
  },
  {
    p2a: p2a(),
    a2d: a2d({ label: 'exec $1' }),
    d2c: d2c({ label: 'custom' }),
    d2i: d2i({ label: 'seek E' }),
    i2h: i2h({ label: '50 rows', fromCell: 4, toCell: 3 }),
  },
  [
    { path: ['p2a', 'a2d', 'd2i', 'i2h'], kind: 'sql', keys: ['E'], bounce: true, back: 'ack', rate: 1.2 },
    { path: ['d2c'], kind: 'meta', bounce: true, back: 'meta', rate: 0.7 },
  ],
);

export default {
  id: 'sql-antipatterns',
  title: 'N+1 Queries, Pagination & Parameterized Plans',
  summary: 'Why N+1 loops, deep OFFSET scans, non-sargable filters, SELECT *, and naive plan caching slow queries.',
  minutes: 10,
  level: 'beginner',
  metrics: [
    { key: 'trips', label: 'Round trips', better: 'lower' },
    { key: 'skipped', label: 'Rows skipped', better: 'lower' },
    { key: 'p95Ms', label: 'P95 latency', unit: 'ms', better: 'lower' },
    { key: 'cpu', label: 'CPU load', unit: '%', better: 'lower' },
  ],
  legend: [
    ['query', 'SQL query'],
    ['batch', 'batched query'],
    ['sql', 'prepared SQL ($1)'],
    ['meta', 'plan cache'],
    ['ack', 'result rows'],
  ],
  goals: [
    { text: 'Why an N+1 query loop multiplies SQL round trips and latency', step: 2 },
    { text: 'Why deep OFFSET scans discard thousands of rows per page', step: 4 },
    { text: 'How keyset pagination seeks directly to the next page', step: 5 },
    { text: 'Why non-sargable expressions force a full sequential scan', step: 6 },
    { text: 'Why sargable ranges and explicit columns avoid SELECT * and pg_toast', step: 7 },
    { text: 'How prepared statements reuse a plan cache and where skew breaks it', step: 8 },
  ],
  quiz: [
    {
      q: 'In <code>pg_stat_statements</code>, a payout endpoint shows 1 settlement query per page load and 50 calls to <code>SELECT * FROM merchants WHERE merchant_id = $1</code>. What fixes the bottleneck?',
      options: [
        'Raise shared_buffers so all 50 individual merchant lookups stay cached in RAM cleanly',
        'Set plan_cache_mode = force_generic_plan so the 50 loop queries skip syntax parsing',
        'Replace the loop with one JOIN or WHERE merchant_id = ANY($1) to cut round trips to 1',
        'Route the 50-query merchant loop to a read replica to keep primary CPU load near zero',
      ],
      answer: 2,
      why: 'The bottleneck is 51 sequential network round trips (an <b>N+1 query</b>). Batching all 50 IDs into one <code>JOIN</code> or <code>ANY($1)</code> collapses 51 trips into 1; caching RAM pages or routing to replicas still pays 51 round trips.',
    },
    {
      q: 'Page 1 of Meridian Pay’s history runs in 4 ms, yet page 5,001 (<code>OFFSET 100000 LIMIT 20</code>) jumps to 340 ms despite a composite index. Why does keyset pagination stay fast?',
      options: [
        'A filter like (created_at, tx_id) &lt; ($2, $3) seeks straight to the anchor key with 0 skipped rows',
        'Keyset queries jump by row count stored inside internal B+Tree nodes instead of walking leaf pages',
        'A keyset filter disables MVCC tuple visibility checks so the index skips checking heap pages',
        'Keyset queries cache each 20-row page in the plan cache so repeat page requests skip B+Tree scans',
      ],
      answer: 0,
      why: '<code>OFFSET 100000</code> must still walk and count 100,000 matching rows before returning row 100,001. <b>Keyset pagination</b> uses the last seen sort keys to seek straight to the anchor tuple.',
    },
    {
      q: 'The table has an index on <code>(created_at)</code>, yet <code>WHERE EXTRACT(YEAR FROM created_at) = 2026</code> triggers a full sequential scan. Why?',
      options: [
        'PostgreSQL B+Trees cannot evaluate range bounds on timestamp columns without an expression index',
        'EXTRACT() returns a mutable value per row, so the planner avoids reusing the cached index plan',
        'Date functions force PostgreSQL to check heap tuple visibility before walking B+Tree leaf pages',
        'Wrapping created_at in EXTRACT() makes the filter non-sargable, hiding raw B+Tree key bounds',
      ],
      answer: 3,
      why: 'A B+Tree stores raw <code>created_at</code> values, not <code>EXTRACT(YEAR FROM ...)</code> outputs. Rewriting as <code>created_at &gt;= \'2026-01-01\' AND created_at &lt; \'2027-01-01\'</code> keeps the predicate <b>sargable</b>.',
    },
    {
      q: 'Merchant Portal only displays three columns, yet its query still uses <code>SELECT *</code> against a table with large JSONB payloads. Why does listing only those three columns cut I/O?',
      options: [
        'PostgreSQL compresses SELECT * rows on the fly using CPU before sending them over TCP',
        'Omitting wide columns avoids out-of-line pg_toast reads and enables index-only scans',
        'Listing three columns lets OFFSET skip visibility checks on the visibility map pages',
        'SELECT * forces every query to bypass the buffer pool and read directly from NVMe storage',
      ],
      answer: 1,
      why: 'Values wider than ~2 KiB live out-of-line in <code>pg_toast</code>, so <code>SELECT *</code> pulls extra heap and TOAST pages. Fetching only needed columns unlocks covering index-only scans.',
    },
    {
      q: 'A prepared query <code>WHERE merchant_id = $1</code> runs fast for huge Merchant <code>A</code> (95% of rows), then stalls at 1,150 ms for tiny Merchant <code>E</code> (50 rows). Which setting fixes this?',
      options: [
        'Raise default_statistics_target to 1000 so the generic plan ignores tenant skew completely',
        'Set plan_cache_mode = force_generic_plan so PostgreSQL skips the first 5 custom plans',
        'Set plan_cache_mode = force_custom_plan so the planner inspects each $1 value before running',
        'Disable pg_stat_statements so normalized SQL templates stop sharing cached query plans',
      ],
      answer: 2,
      why: 'Under default <code>plan_cache_mode = auto</code>, PostgreSQL may cache one generic sequential scan after five runs. Setting <code>force_custom_plan</code> replans using each concrete <code>$1</code> value.',
    },
  ],
  steps: [
    {
      short: 'Clean start',
      chapter: 'setup',
      title: 'One indexed query loads page 1 in 4 ms',
      body: [
        'Meridian Pay’s Merchant Portal loads page 1 of Merchant <code>A</code>’s history: 20 recent rows.',
        'Dashboard API sends one SQL query to PostgreSQL 17.12. A composite B+Tree index on <code>(merchant_id, created_at DESC)</code> seeks straight to Merchant <code>A</code> and stops after 20 rows.',
        'In this illustrative 5-million-row table, page 1 finishes in 1 round trip, 0 skipped rows, 4 ms P95 latency, and 12% DB CPU load.',
      ],
      callout: {
        kind: 'insight',
        text: 'Healthy database latency starts with fast index seeks and minimal network chatter between app code and storage.',
      },
      metrics: { trips: 1, skipped: 0, p95Ms: 4, cpu: 12 },
      scene: scene(
        {
          portal: portal(),
          api: api(),
          db: db({ load: 0.12, tags: [tag('4 ms p95', 'green')] }),
          sqlPanel: sqlPanel('Page 1 Query (LIMIT 20)', [
            '> SELECT tx_id, amount_cents, created_at',
            '  FROM transactions',
            '  WHERE merchant_id = $1',
            '  ORDER BY created_at DESC LIMIT 20',
          ]),
          idxZone: idxZone('Index · idx_tx_merchant', { sub: 'B+Tree seek' }),
          idxLog: idxLog(TX_IDX_KEYS, { cells: { '0-2': 'hot' }, sub: 'merchant, time DESC' }),
          heapZone: heapZone('Heap · transactions', { sub: '5M rows' }),
          heapLog: heapLog(A_HEAP_KEYS, { cells: { 0: 'hot', 2: 'hot', 4: 'hot' }, sub: '20 matching rows' }),
        },
        { p2a: p2a(), a2d: a2d(), d2i: d2i(), i2h: i2h({ fromCell: 2, toCell: 2 }) },
        [{ path: ['p2a', 'a2d', 'd2i', 'i2h'], kind: 'query', keys: ['A'], bounce: true, back: 'ack', rate: 1.0 }],
      ),
    },
    {
      short: 'N+1 loop',
      chapter: 'problem',
      title: 'An N+1 query loop turns one page into 51 round trips',
      body: [
        'An <span class="term">N+1 query</span> occurs when code runs 1 query for N rows and then loops to run N separate lookups for related details.',
        'A new ORM payout template fetches 50 settlements, then calls <code>SELECT * FROM merchants WHERE merchant_id = $1</code> 50 times in a loop.',
        'Each single lookup looks fast, yet 51 network round trips stack up to 185 ms P95 latency and push CPU load to 78%.',
      ],
      callout: {
        kind: 'warn',
        text: 'N+1 loops often pass local tests with 3 rows and collapse in production when pages grow to 50 or 500 items.',
      },
      changes: [
        '~ Dashboard API runs 50-item ORM loop',
        '~ B+Tree & heap switch to 50 merchant lookups',
        '~ Round trips 1 → 51',
        '~ P95 latency 4 → 185 ms',
        '~ CPU load 12 → 78%',
      ],
      metrics: {
        trips: { v: 51, tone: 'bad' },
        skipped: 0,
        p95Ms: { v: 185, tone: 'bad' },
        cpu: { v: 78, tone: 'bad' },
      },
      scene: scene(
        {
          portal: portal({ sub: 'payouts (50 rows)' }),
          api: api({ sub: 'ORM loop (1 + 50)', state: 'hot', tags: [tag('51 round trips', 'red')] }),
          db: db({ sub: '51 parse+exec/view', load: 0.78, state: 'hot', tags: [tag('185 ms p95', 'red')] }),
          sqlPanel: sqlPanel('ORM Loop (51 Queries!)', [
            '> 1x SELECT * FROM settlements LIMIT 50',
            '! 50x loop: SELECT * FROM merchants',
            '!     WHERE merchant_id = $1',
            '# 51 network trips per page load',
          ]),
          idxZone: idxZone('Index · merchants_pkey', { tone: 'amber', sub: '50x root→leaf' }),
          idxLog: idxLog(MERCH_KEYS, { cells: { '0-4': 'hot' }, sub: 're-walked 50 times' }),
          heapZone: heapZone('Heap · merchants', { sub: '50 fetches' }),
          heapLog: heapLog(MERCH_KEYS, { cells: { '0-4': 'hot' }, sub: '1 row per round trip' }),
        },
        {
          p2a: p2a({ label: 'GET /pay' }),
          a2d: a2d({ label: '51 SQL', tone: 'red' }),
          d2i: d2i({ label: '50x seek', tone: 'amber' }),
          i2h: i2h({ label: '1 row x50', tone: 'amber' }),
        },
        [{ path: ['p2a', 'a2d', 'd2i', 'i2h'], kind: 'query', keys: ['B', 'C', 'D', 'E', 'F'], bounce: true, back: 'ack', rate: 3.8 }],
      ),
    },
    {
      short: 'Batching',
      chapter: 'solution',
      title: 'Batching with JOIN or ANY($1) collapses 51 queries to one',
      body: [
        'Fix N+1 loops by asking the database for all 50 merchants in one set-based query.',
        'Either <code>JOIN merchants</code> directly in SQL or collect the 50 IDs and run one batched query with <code>WHERE merchant_id = ANY($1)</code>.',
        'PostgreSQL resolves all 50 keys in a single round trip, dropping P95 latency from 185 ms to 5 ms and CPU load to 15%.',
      ],
      callout: {
        kind: 'tip',
        text: 'Watch <code>pg_stat_statements</code> for queries whose call count is 50× higher than the parent endpoint’s request rate.',
      },
      changes: [
        '~ Dashboard API batches via JOIN / ANY($1)',
        '~ Round trips 51 → 1',
        '~ P95 latency 185 → 5 ms',
        '~ CPU load 78 → 15%',
      ],
      metrics: { trips: 1, skipped: 0, p95Ms: 5, cpu: 15 },
      scene: scene(
        {
          portal: portal({ sub: 'payouts (50 rows)' }),
          api: api({ sub: 'JOIN or ANY($1)', tags: [tag('1 round trip', 'green')] }),
          db: db({ sub: 'join 50 keys once', load: 0.15, tags: [tag('5 ms p95', 'green')] }),
          sqlPanel: sqlPanel('Set-Based Batch Query', [
            '+ SELECT s.id, s.amount, m.name',
            '+ FROM settlements s',
            '+ JOIN merchants m USING (merchant_id)',
            '# or: WHERE merchant_id = ANY($1)',
          ]),
          idxZone: idxZone('Index · merchants_pkey', { sub: '1 batched lookup' }),
          idxLog: idxLog(MERCH_KEYS, { cells: { '0-4': 'hot' }, sub: '50 keys in one plan' }),
          heapZone: heapZone('Heap · merchants', { sub: '50 rows' }),
          heapLog: heapLog(MERCH_KEYS, { cells: { '0-4': 'hot' }, sub: 'single reply batch' }),
        },
        {
          p2a: p2a({ label: 'GET /pay' }),
          a2d: a2d({ label: '1 batch', tone: 'blue' }),
          d2i: d2i({ label: 'batch seek' }),
          i2h: i2h({ label: '50 rows' }),
        },
        [{ path: ['p2a', 'a2d', 'd2i', 'i2h'], kind: 'batch', keys: ['B', 'C', 'D', 'E', 'F'], bounce: true, back: 'ack', rate: 1.1 }],
      ),
    },
    {
      short: 'OFFSET trap',
      chapter: 'problem',
      title: 'Deep OFFSET scans and discards 100,000 rows per page',
      body: [
        'Back on the transaction view, Merchant <code>A</code> jumps to page 5,001 using <code>OFFSET 100000 LIMIT 20</code>.',
        'Even with a composite B+Tree index, PostgreSQL cannot jump straight to slot 100,001 because visibility and filters still decide which tuples count.',
        'The engine must walk, check, and discard the first 100,000 rows just to return 20. P95 latency spikes to 340 ms and CPU hits 86%.',
      ],
      callout: {
        kind: 'warn',
        text: 'OFFSET pagination also drifts under live writes: new inserts shift page boundaries and cause duplicate or skipped items.',
      },
      changes: [
        '~ Portal requests page 5,001 (OFFSET 100000)',
        '~ B+Tree & heap return to transactions',
        '~ Rows skipped 0 → 100,000',
        '~ P95 latency 5 → 340 ms',
        '~ CPU load 15 → 86%',
      ],
      metrics: {
        trips: 1,
        skipped: { v: 100000, tone: 'bad' },
        p95Ms: { v: 340, tone: 'bad' },
        cpu: { v: 86, tone: 'bad' },
      },
      scene: scene(
        {
          portal: portal({ sub: 'page 5,001 · deep' }),
          api: api({ sub: 'OFFSET 100000' }),
          db: db({ sub: 'counts & discards', load: 0.86, state: 'hot', tags: [tag('100k skipped', 'red')] }),
          sqlPanel: sqlPanel('Deep OFFSET Query', [
            '  WHERE merchant_id = $1',
            '  ORDER BY created_at DESC',
            '! OFFSET 100000 LIMIT 20',
            '# walks 100,020, throws away 100k',
          ]),
          idxZone: idxZone('Index · idx_tx_merchant', { tone: 'amber', sub: 'walks 100,020 keys' }),
          idxLog: idxLog(DEEP_KEYS, {
            cells: { '0-3': 'dim', 4: 'hot' },
            marks: [mark(0, 'skip 100k', 'amber', 'top'), mark(4, 'keep 20', 'green', 'bottom')],
            sub: 'counts from top',
          }),
          heapZone: heapZone('Heap · transactions', { sub: '100k checks' }),
          heapLog: heapLog(A_HEAP_KEYS, { cells: { '0-3': 'dim', 4: 'hot' }, sub: 'wasted I/O & CPU' }),
        },
        {
          p2a: p2a(),
          a2d: a2d(),
          d2i: d2i({ label: 'walk 100k', tone: 'amber' }),
          i2h: i2h({ label: 'discard', fromCell: 0, toCell: 0, tone: 'amber' }),
        },
        [{ path: ['p2a', 'a2d', 'd2i', 'i2h'], kind: 'query', keys: ['A'], bounce: true, back: 'ack', rate: 1.5 }],
      ),
    },
    {
      short: 'Keyset seek',
      chapter: 'solution',
      title: 'Keyset pagination seeks directly to the next page',
      body: [
        'Instead of counting offsets, <span class="term">keyset pagination</span> filters on the last seen sort keys so an index seeks directly to the next page.',
        'Pass the previous page’s anchor <code>(created_at, tx_id)</code> into <code>WHERE (created_at, tx_id) &lt; ($2, $3)</code> and include unique <code>tx_id</code> as a tie-breaker.',
        'The composite index <code>(merchant_id, created_at DESC, tx_id DESC)</code> jumps straight to row 100,001 with 0 skipped rows in 3 ms.',
      ],
      callout: {
        kind: 'tip',
        text: 'Always include a unique tie-breaker like <code>tx_id</code> in the keyset tuple. Otherwise, rows sharing one timestamp get skipped across pages.',
      },
      changes: [
        '~ Dashboard API switches to keyset seek',
        '~ DB Engine seeks directly to anchor',
        '~ Rows skipped 100,000 → 0',
        '~ P95 latency 340 → 3 ms',
        '~ CPU load 86 → 10%',
      ],
      metrics: { trips: 1, skipped: 0, p95Ms: 3, cpu: 10 },
      scene: scene(
        {
          portal: portal({ sub: 'next after anchor' }),
          api: api({ sub: 'keyset seek', tags: [tag('O(log N) jump', 'green')] }),
          db: db({ sub: '0 skipped rows', load: 0.1, tags: [tag('3 ms p95', 'green')] }),
          sqlPanel: sqlPanel('Keyset (Seek) Pagination', [
            '+ WHERE merchant_id = $1',
            '+   AND (created_at, tx_id) < ($2,$3)',
            '  ORDER BY created_at DESC, tx_id DESC',
            '  LIMIT 20',
          ]),
          idxZone: idxZone('Index · idx_tx_seek', { sub: 'jumps to anchor' }),
          idxLog: idxLog(DEEP_KEYS, {
            cells: { '0-3': 'dim', 4: 'hot' },
            marks: [mark(4, 'seek anchor', 'green', 'top')],
            sub: 'starts at ($2,$3)',
          }),
          heapZone: heapZone('Heap · transactions', { sub: '20 rows' }),
          heapLog: heapLog(A_HEAP_KEYS, { cells: { 4: 'hot' }, sub: 'constant depth' }),
        },
        {
          p2a: p2a(),
          a2d: a2d(),
          d2i: d2i({ label: 'seek ($2,$3)' }),
          i2h: i2h({ label: '20 rows', fromCell: 4, toCell: 4 }),
        },
        [{ path: ['p2a', 'a2d', 'd2i', 'i2h'], kind: 'query', keys: ['A'], bounce: true, back: 'ack', rate: 1.2 }],
      ),
    },
    {
      short: 'Non-sargable',
      chapter: 'problem',
      title: 'Non-sargable expressions force a full sequential scan',
      body: [
        'A predicate is <span class="term">sargable</span> when the planner can compare a bare indexed column against constants instead of evaluating an expression per row.',
        'A 2026 tax report runs <code>SELECT * FROM transactions WHERE EXTRACT(YEAR FROM created_at) = 2026</code>. Wrapping <code>created_at</code>, using <code>LOWER(code)</code>, or mismatched casts hide B+Tree key bounds.',
        'The planner falls back to a sequential scan of all 5 million rows, skipping 4,950,000 non-matching rows in 1,420 ms at 94% CPU.',
      ],
      callout: {
        kind: 'warn',
        text: 'Even a single function call or implicit type cast around an indexed column turns an O(log N) seek into an O(N) table scan.',
      },
      changes: [
        '~ Filter wraps created_at in EXTRACT()',
        '~ B+Tree index bypassed',
        '+ DB Engine runs full sequential scan',
        '~ Rows skipped 0 → 4,950,000',
        '~ P95 latency 3 → 1,420 ms',
        '~ CPU load 10 → 94%',
      ],
      metrics: {
        trips: 1,
        skipped: { v: 4950000, tone: 'bad' },
        p95Ms: { v: 1420, tone: 'bad' },
        cpu: { v: 94, tone: 'bad' },
      },
      scene: scene(
        {
          portal: portal({ sub: '2026 tax report' }),
          api: api({ sub: 'EXTRACT(YEAR ...)' }),
          db: db({ sub: 'seq scan 5M rows', load: 0.94, state: 'hot', tags: [tag('1,420 ms stall', 'red')] }),
          sqlPanel: sqlPanel('Non-Sargable Predicate', [
            '  SELECT * FROM transactions',
            '! WHERE EXTRACT(YEAR FROM',
            '!   created_at) = 2026',
            '# hides B+Tree key boundaries',
          ]),
          idxZone: idxZone('Index · idx_tx_created', { tone: 'slate', state: 'dim', sub: 'unusable by planner' }),
          idxLog: idxLog(MIX_IDX_KEYS, { state: 'dim', cells: { '0-4': 'dim' }, sub: 'skipped by planner' }),
          heapZone: heapZone('Heap · Full Sequential Scan', { tone: 'amber', sub: 'reads all 5M rows' }),
          heapLog: heapLog(MIX_HEAP_KEYS, { cells: { '0-4': 'hot' }, sub: '4.95M rows discarded' }),
        },
        {
          p2a: p2a(),
          a2d: a2d(),
          d2i: d2i({ style: 'off', label: 'bypassed' }),
          d2h: d2h({ label: 'seq scan', labelAt: 0.78, tone: 'red' }),
        },
        [{ path: ['p2a', 'a2d', 'd2h'], kind: 'query', keys: ['A', 'B', 'C', 'D', 'E'], bounce: true, back: 'ack', rate: 1.8 }],
      ),
    },
    {
      short: 'Sargable',
      chapter: 'solution',
      title: 'Sargable ranges and explicit columns avoid SELECT * and pg_toast',
      body: [
        'Rewrite the filter on the bare column as a half-open range: <code>created_at &gt;= \'2026-01-01\' AND created_at &lt; \'2027-01-01\'</code>. Now the B+Tree index seek works again.',
        'Also drop <code>SELECT *</code> and request only needed columns. Oversized JSONB payloads (over ~2 KiB) live out-of-line in <code>pg_toast</code> and force extra reads.',
        'On all-visible pages, explicit columns unlock an index-only scan, skipping both heap and <code>pg_toast</code> in 4 ms.',
      ],
      callout: {
        kind: 'tip',
        text: 'If case-insensitive lookup like <code>LOWER(email)</code> is truly needed, build a matching expression index on <code>(LOWER(email))</code> so the query stays indexed.',
      },
      changes: [
        '~ Query uses bare-column range & explicit columns',
        '~ B+Tree seek restored (index-only scan)',
        '+ pg_toast skipped',
        '~ Rows skipped 4,950,000 → 0',
        '~ P95 latency 1,420 → 4 ms',
        '~ CPU load 94 → 14%',
      ],
      metrics: { trips: 1, skipped: 0, p95Ms: 4, cpu: 14 },
      scene: scene(
        {
          portal: portal({ sub: '2026 tax report' }),
          api: api({ sub: 'range + 3 cols', tags: [tag('index-only scan', 'green')] }),
          db: db({ sub: '0 heap / TOAST I/O', load: 0.14, tags: [tag('4 ms p95', 'green')] }),
          sqlPanel: sqlPanel('Sargable Range + Narrow SELECT', [
            '+ SELECT tx_id, amount_cents, created_at',
            '+ WHERE created_at >= \'2026-01-01\'',
            '+   AND created_at < \'2027-01-01\'',
            '# skips heap & pg_toast payloads',
          ]),
          idxZone: idxZone('Covering · idx_tx_created', { y: 116, h: 184, sub: 'INCLUDE + all-visible' }),
          idxLog: idxLog(MIX_IDX_KEYS, { y: 130, cells: { '0-1': 'hot' }, sub: 'returns 3 cols' }),
          heapZone: heapZone('Heap & Out-of-Line', { y: 376, h: 216, sub: 'skipped' }),
          heapLog: heapLog(MIX_HEAP_KEYS, { y: 332, state: 'dim', cells: { '0-4': 'dim' }, sub: '0 heap fetches' }),
          toastBox: box(618, 418, 'pg_toast', {
            icon: 'file',
            tone: 'orange',
            sub: '> 2 KiB JSONB blobs',
            state: 'dim',
            tags: [tag('TOAST skipped', 'green')],
          }),
        },
        {
          p2a: p2a(),
          a2d: a2d(),
          d2i: d2i({ label: 'idx-only' }),
          i2h: i2h({ style: 'off', label: '0 fetches', labelAt: 0.48 }),
        },
        [{ path: ['p2a', 'a2d', 'd2i'], kind: 'query', keys: ['A'], bounce: true, back: 'ack', rate: 1.2 }],
      ),
    },
    {
      short: 'Plan cache',
      chapter: 'technique',
      title: 'Prepared statements reuse a plan cache to cut parse CPU',
      body: [
        'A <span class="term">prepared statement</span> parses SQL once using bind parameters like <code>$1</code>, preventing SQL injection and skipping repeated syntax parsing.',
        'A <span class="term">plan cache</span> stores a prepared statement’s compiled query plan in session memory so repeated executions skip parsing and optimizer work.',
        'PostgreSQL 17.12 defaults <code>plan_cache_mode</code> to <code>auto</code>: it builds 5 custom plans, then switches to a generic plan when cheaper, cutting CPU to 8%.',
      ],
      callout: {
        kind: 'insight',
        text: 'Bind parameters also protect Meridian Pay from SQL injection because user inputs never alter the parsed query tree.',
      },
      changes: [
        '+ Plan Cache (plan_cache_mode = auto)',
        '− pg_toast',
        '~ Heap pages read normally via index',
        '~ P95 latency 4 → 3 ms',
        '~ CPU load 14 → 8%',
      ],
      metrics: { trips: 1, skipped: 0, p95Ms: 3, cpu: 8 },
      scene: scene(
        {
          portal: portal({ sub: 'hot OLTP traffic' }),
          api: api({ sub: 'PREPARE ($1)' }),
          planCache: planCache({ sub: 'auto: 5 custom' }),
          db: db({ sub: 'reuses plan', load: 0.08, tags: [tag('8% CPU · 3 ms', 'green')] }),
          sqlPanel: sqlPanel('Plan Cache (PG 17.12)', [
            '+ PREPARE dash_q (int) AS',
            '  SELECT ... WHERE merchant_id = $1',
            '> plan_cache_mode = auto (default)',
            '# 1-5 custom, 6+ generic if cheaper',
          ]),
          idxZone: idxZone('Index · idx_tx_merchant', { sub: 'cached index seek' }),
          idxLog: idxLog(MIX_IDX_KEYS, { cells: { '0-1': 'hot' }, sub: 'cached B+Tree' }),
          heapZone: heapZone('Heap · transactions', { sub: '20 rows' }),
          heapLog: heapLog(MIX_HEAP_KEYS, { cells: { 1: 'hot' }, sub: 'fast OLTP read' }),
        },
        {
          p2a: p2a(),
          a2d: a2d({ label: 'exec $1', tone: 'blue' }),
          d2c: d2c({ label: 'auto' }),
          d2i: d2i({ label: 'cached' }),
          i2h: i2h({ label: '20 rows' }),
        },
        [
          { path: ['p2a', 'a2d', 'd2i', 'i2h'], kind: 'sql', keys: ['A'], bounce: true, back: 'ack', rate: 1.4 },
          { path: ['d2c'], kind: 'meta', bounce: true, back: 'meta', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Generic trap',
      chapter: 'tradeoff',
      title: 'Cached generic plans backfire when tenant data is skewed',
      body: [
        'A generic plan assumes average selectivity across all tenants. Here Merchant <code>A</code> owns 95% of rows while Merchant <code>E</code> owns 50.',
        'If the plan cache locks onto a generic sequential scan, tiny Merchant <code>E</code> scans all 5 million rows in 1,150 ms.',
        'High execution variance in <code>pg_stat_statements</code> exposes this trap. Set <code>plan_cache_mode = force_custom_plan</code> so the planner checks each tenant’s bind parameter.',
      ],
      callout: {
        kind: 'warn',
        text: 'PgBouncer transaction pooling drops session-level prepared statements across backend swaps unless protocol-level statement caching is explicitly configured.',
      },
      changes: [
        '~ Portal queries skewed tenant E (50 rows)',
        '~ Plan Cache locks wrong generic Seq Scan',
        '~ B+Tree bypassed; heap scanned in full',
        '~ Rows skipped 0 → 4,999,950',
        '~ P95 latency 3 → 1,150 ms',
        '~ CPU load 8 → 72%',
      ],
      metrics: {
        trips: 1,
        skipped: { v: 4999950, tone: 'bad' },
        p95Ms: { v: 1150, tone: 'bad' },
        cpu: { v: 72, tone: 'bad' },
      },
      scene: scene(
        {
          portal: portal({ sub: 'tenant E (50 rows)' }),
          api: api({ sub: 'reuses dash_q' }),
          planCache: planCache({ tone: 'amber', sub: 'cached: Seq Scan' }),
          db: db({ sub: 'generic plan trap', load: 0.72, state: 'hot', tags: [tag('1,150 ms for E', 'red')] }),
          sqlPanel: sqlPanel('Skewed Bind Parameter ($1)', [
            '  A: 95% rows  -> Seq Scan ok',
            '! E: 50 rows   -> Seq Scan slow!',
            '# generic ignores $1 skew',
            '+ fix: set force_custom_plan',
          ]),
          idxZone: idxZone('Index · idx_tx_merchant', { tone: 'slate', state: 'dim', sub: 'ignored by generic' }),
          idxLog: idxLog(MIX_IDX_KEYS, { state: 'dim', cells: { '0-4': 'dim' }, sub: 'ignored by plan' }),
          heapZone: heapZone('Heap · Full Seq Scan', { tone: 'amber', sub: 'reads 5M rows' }),
          heapLog: heapLog(MIX_HEAP_KEYS, { cells: { '0-4': 'hot' }, sub: '~5M rows skipped' }),
        },
        {
          p2a: p2a(),
          a2d: a2d({ label: 'exec E', tone: 'amber' }),
          d2c: d2c({ label: 'stale', tone: 'amber' }),
          d2i: d2i({ style: 'off', label: 'skipped' }),
          d2h: d2h({ label: 'seq scan', labelAt: 0.78, tone: 'red' }),
        },
        [
          { path: ['p2a', 'a2d', 'd2h'], kind: 'query', keys: ['E'], bounce: true, back: 'ack', rate: 1.5 },
          { path: ['d2c'], kind: 'meta', bounce: true, back: 'meta', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Fast SQL matches how the engine works',
      body: [
        '<ul class="takeaways"><li>Batch <b>N+1 queries</b> into one <code>JOIN</code> or <code>ANY($1)</code> to cut round trips.</li><li>Use <b>keyset pagination</b> (<code>(created_at, tx_id) &lt; ($2, $3)</code>) instead of deep <code>OFFSET</code> scans.</li><li>Keep filters <b>sargable</b> on bare columns so B+Tree range seeks stay active.</li><li>Drop <code>SELECT *</code> to avoid <code>pg_toast</code> reads and unlock index-only scans.</li><li>Use <b>prepared statements</b> (<code>plan_cache_mode = auto</code>) and <code>force_custom_plan</code> on skewed data.</li></ul>',
      ],
      callout: {
        kind: 'next',
        text: 'Next up: <b>ACID, Locks &amp; Deadlocks</b>. How concurrent transactions coordinate safely without stalling or deadlocking.',
      },
      changes: [
        '~ plan_cache_mode = force_custom_plan',
        '~ Fast SQL Checklist summarizes fixes',
        '~ B+Tree index seeks Merchant E (50 rows)',
        '~ Rows skipped 4,999,950 → 0',
        '~ P95 latency 1,150 → 3 ms',
        '~ CPU load 72 → 9%',
      ],
      metrics: { trips: 1, skipped: 0, p95Ms: 3, cpu: 9 },
      scene: recapScene,
    },
  ],
};
