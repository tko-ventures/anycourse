import { box, log, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// The cast: Analysts/BI on the left, query guardrails in center, BigQuery storage structures on the right.
const analyst = (x = 98, y = 180, o = {}) => box(x, y, 'Analytics BI', { icon: 'chart', tone: 'violet', ...o });

export default {
  id: 'bigquery-modeling',
  title: 'Partitioning, Clustering & Cost Control',
  summary: 'Cut scanned terabytes with column projection, date partitions, clustering, query caps, and BI Engine.',
  minutes: 10,
  level: 'intermediate',
  metrics: [
    { key: 'scanGb', label: 'GB scanned', unit: 'GB', better: 'lower' },
    { key: 'cols', label: 'Columns read' },
    { key: 'parts', label: 'Partitions' },
    { key: 'guard', label: 'Cost control' },
  ],
  legend: [
    ['fetch', 'SQL query / scan'],
    ['ack', 'pruned / cached'],
    ['metric', 'bytes billed'],
    ['denied', 'full scan cost'],
    ['fail', 'blocked by guard'],
  ],
  goals: [
    { text: 'Why SELECT * with LIMIT still scans entire BigQuery tables', step: 2 },
    { text: 'How column projection skips unused Capacitor columns', step: 3 },
    { text: 'How DATE partitioning and require_partition_filter prune days and block full scans', step: 4 },
    { text: 'How clustering up to 4 columns skips storage blocks inside each partition', step: 6 },
    { text: 'How dry-runs and maximum_bytes_billed cap runaway query spend', step: 7 },
    { text: 'When materialized views and BI Engine accelerate repeated dashboards', step: 8 },
  ],
  quiz: [
    {
      q: 'An analyst runs <code>SELECT * FROM orders_raw LIMIT 10</code> on a 4,000 GB unpartitioned BigQuery table under On-Demand pricing. How much data does BigQuery scan?',
      options: [
        'Only 10 rows (~1 KB) because LIMIT stops the scan immediately',
        'All 4,000 GB across all 40 columns despite the LIMIT clause',
        'Zero bytes because SELECT * reads only cached table metadata',
      ],
      answer: 1,
      why: '<code>LIMIT</code> caps output rows returned to the client, not bytes read from Capacitor storage. Without column selection or partition pruning, all 4,000 GB are scanned and billed.',
    },
    {
      q: 'Nimbus Shop partitions <code>orders</code> by <code>DATE(order_ts)</code> with <code>require_partition_filter = true</code>. A junior engineer runs a query without any date filter. What happens?',
      options: [
        'BigQuery scans the last 30 days automatically to estimate a safe bill',
        'BigQuery delays the job for an hour until shared burst slots are idle',
        'BigQuery rejects the query at validation time with zero bytes scanned',
      ],
      answer: 2,
      why: 'Enabling <code>require_partition_filter</code> enforces a constant partition filter in the <code>WHERE</code> clause, blocking accidental full-table scans before any bytes are read.',
    },
    {
      q: 'Dashboard queries on a daily-partitioned table always filter by <code>country</code> and sometimes by <code>customer_id</code>. Which clustering setup prunes blocks best?',
      options: [
        'Cluster by country first and customer_id second (up to 4 columns)',
        'Partition by customer_id directly and skip DATE partitioning altogether',
        'Cluster on 12 different string columns so every field gets sorted first',
      ],
      answer: 0,
      why: 'BigQuery clustering supports up to 4 columns and sorts blocks in declared column order, so placing the most commonly filtered column (<code>country</code>) first gives the best pruning.',
    },
    {
      q: 'A Looker dashboard runs the exact same 30-day revenue <code>SUM</code> query every 5 minutes for 200 managers. Which pairing cuts repeat cost and latency cleanly?',
      options: [
        'Disable column projection so BigQuery preloads all 40 columns into cache',
        'Create a materialized view paired with BI Engine in-memory acceleration',
        'Export CSV snapshots to Cloud Storage every 5 minutes and query externally',
      ],
      answer: 1,
      why: 'Materialized views precompute repeated aggregations incrementally with automatic query rewrite, while BI Engine caches hot columns in memory for sub-second dashboards.',
    },
  ],
  steps: [
    {
      short: '4 TB table',
      chapter: 'setup',
      title: 'A 40-column, 1,000-day orders table waits in BigQuery',
      body: [
        'Nimbus Shop’s raw order warehouse table <code>orders_raw</code> holds 4,000 GB across 40 columns and 1,000 days of history.',
        'Under On-Demand pricing, every query bill depends directly on how many column and partition bytes Dremel reads from Capacitor storage.',
      ],
      callout: { kind: 'tip', text: 'Storage costs stay flat per GiB per month; query cost depends on how cleanly your SQL prunes bytes.' },
      metrics: { scanGb: 0, cols: '0 / 40', parts: 'unpartitioned', guard: 'none' },
      scene: scene(
        {
          analyst: analyst(98, 180, { state: 'dim', sub: 'Looker + SQL editor' }),
          tblZone: zone(524, 180, 444, 212, 'BigQuery: orders_raw (4,000 GB)', { tone: 'violet', sub: '1,000 days · 40 cols' }),
          colsBox: box(420, 184, '40 Columns', { icon: 'table', tone: 'teal', sub: 'Capacitor files' }),
          daysBox: box(636, 184, '1,000 Days', { icon: 'layers', tone: 'slate', sub: 'unpartitioned heap' }),
          basePanel: panel(400, 410, 'Table layout before modeling', [
            '> orders_raw holds 4,000 GB across 40 columns and 1,000 days',
            '> On-Demand bills $6.25/TiB based purely on bytes read',
          ], { w: 560 }),
        },
        {
          a2t: link('analyst', 'colsBox', { style: 'dashed', tone: 'slate', label: 'ready' }),
        },
        [{ path: ['a2t'], kind: 'fetch', rate: 0.4 }],
      ),
    },
    {
      short: 'SELECT *',
      chapter: 'problem',
      title: 'Running SELECT * scans every column across all 1,000 days',
      body: [
        'To preview a few orders, an analyst runs <code>SELECT * FROM orders_raw LIMIT 10</code>.',
        '<code>LIMIT 10</code> only shrinks output returned, not bytes scanned. BigQuery reads all 40 columns across all 4,000 GB, costing roughly $25 for one preview.',
      ],
      callout: { kind: 'warn', text: 'Never run SELECT * to preview a BigQuery table; use the Console table preview tab or select specific columns.' },
      changes: [
        '+ Full-table scan bill shock',
        '− Table layout before modeling',
        '~ Analytics BI scans all 40 columns across 1,000 days (4,000 GB)',
        '~ GB scanned 0 → 4000 · Columns read 0 / 40 → 40 / 40 · Partitions unpartitioned → 1,000 d read · Cost control none → bill shock!',
      ],
      metrics: { scanGb: { v: 4000, tone: 'bad' }, cols: { v: '40 / 40', tone: 'bad' }, parts: '1,000 d read', guard: { v: 'bill shock!', tone: 'bad' } },
      scene: scene(
        {
          analyst: analyst(104, 180, { sub: 'SELECT * ... LIMIT 10' }),
          tblZone: zone(534, 180, 484, 212, 'BigQuery: orders_raw (4,000 GB)', { tone: 'red', sub: 'full scan · LIMIT != prune' }),
          colsBox: box(400, 184, '40 / 40 Columns', { icon: 'table', tone: 'red', state: 'hot', sub: 'every column read' }),
          daysBox: box(664, 184, 'All 1,000 Days', { icon: 'layers', tone: 'red', state: 'hot', sub: '4,000 GB scanned', tags: [tag('~$25 / query!', 'red')] }),
          shockPanel: panel(400, 410, 'Full-table scan bill shock', [
            '! SELECT * reads all 40 columns even with LIMIT 10',
            '! unpartitioned heap scans all 1,000 days (~4,000 GB)',
          ], { w: 550 }),
        },
        {
          a2t: link('analyst', 'colsBox', { tone: 'red', label: 'SELECT *' }),
          c2d: link('colsBox', 'daysBox', { tone: 'red', label: '4,000 GB' }),
        },
        [
          { path: ['a2t', 'c2d'], kind: 'denied', rate: 1.2 },
          { path: ['c2d'], kind: 'metric', rate: 1.0 },
        ],
      ),
    },
    {
      short: 'Projection',
      chapter: 'solution',
      title: 'Column projection reads only the 2 requested columns',
      body: [
        'Rewrite the query to <code>SELECT order_id, total_usd</code> instead of <code>SELECT *</code>.',
        'Capacitor stores every column separately on disk. Using <span class="term">column projection</span> (reading only requested columns) skips 38 unused columns and cuts scanned data 20× to 200 GB.',
      ],
      callout: { kind: 'insight', text: 'Selecting 2 out of 40 equal-sized columns immediately cuts On-Demand scan cost by 95% before adding any filters.' },
      changes: [
        '+ Column projection cuts scan 20x',
        '− Full-table scan bill shock',
        '~ 40 / 40 Columns narrowed to 2 / 40 Columns (200 GB)',
        '~ GB scanned 4000 → 200 · Columns read 40 / 40 → 2 / 40 · Cost control bill shock! → col pruned',
      ],
      metrics: { scanGb: { v: 200, tone: 'good' }, cols: { v: '2 / 40', tone: 'good' }, parts: '1,000 d read', guard: 'col pruned' },
      scene: scene(
        {
          analyst: analyst(104, 180, { sub: 'SELECT id, total_usd' }),
          tblZone: zone(534, 180, 484, 212, 'BigQuery: orders_raw (4,000 GB)', { tone: 'violet', sub: '38 columns skipped' }),
          colsBox: box(400, 184, '2 / 40 Columns', { icon: 'table', tone: 'teal', sub: '38 cols skipped', tags: [tag('20x smaller', 'green')] }),
          daysBox: box(664, 184, 'All 1,000 Days', { icon: 'layers', tone: 'amber', sub: '200 GB scanned' }),
          projPanel: panel(400, 410, 'Column projection cuts scan 20x', [
            '+ Capacitor reads only order_id & total_usd files',
            '> still touches all 1,000 days -> 4,000 / 20 = 200 GB',
          ], { w: 550 }),
        },
        {
          a2t: link('analyst', 'colsBox', { tone: 'teal', label: '2 columns' }),
          c2d: link('colsBox', 'daysBox', { tone: 'amber', label: '200 GB' }),
        },
        [{ path: ['a2t', 'c2d'], kind: 'fetch', bounce: true, back: 'ack', rate: 0.9 }],
      ),
    },
    {
      short: 'Partition',
      chapter: 'solution',
      title: 'DATE partitioning prunes 970 irrelevant days down to 30',
      body: [
        'Rebuild the table using <span class="term">partitioning</span>, dividing one logical table into smaller storage segments by <code>DATE(order_ts)</code>.',
        'Filtering the last 30 days triggers <span class="term">partition pruning</span>: BigQuery skips the older 970 daily segments and scans just 6 GB.',
      ],
      callout: { kind: 'tip', text: 'Time-unit partitioning works on DATE, TIMESTAMP, or DATETIME columns; integer range partitioning also works for IDs.' },
      changes: [
        '+ DATE partitions & Partition pruning over 30-day window',
        '− All 1,000 Days & Column projection cuts scan 20x',
        '~ GB scanned 200 → 6 · Partitions 1,000 d read → 30 / 1,000 d · Cost control col pruned → date pruned',
      ],
      metrics: { scanGb: { v: 6, tone: 'good' }, cols: '2 / 40', parts: { v: '30 / 1,000 d', tone: 'good' }, guard: 'date pruned' },
      scene: scene(
        {
          analyst: analyst(110, 180, { sub: 'WHERE date >= -30d' }),
          tblZone: zone(534, 180, 484, 212, 'BigQuery: orders_part (Partitioned)', { tone: 'violet', sub: 'PARTITION BY DATE(order_ts)' }),
          colsBox: box(394, 184, '2 / 40 Columns', { icon: 'table', tone: 'teal', sub: 'order_id, total_usd' }),
          partsLog: log(644, 192, 'DATE partitions', {
            slots: 5,
            to: 5,
            offsets: false,
            labelAt: 'top',
            cells: { '0-3': 'dim', 4: 'hot' },
            sub: '30 / 1,000 days',
          }),
          partPanel: panel(400, 410, 'Partition pruning over 30-day window', [
            '+ skips 970 older daily partitions completely',
            '+ 200 GB x (30 / 1,000 days) = 6 GB scanned',
          ], { w: 540 }),
        },
        {
          a2t: link('analyst', 'colsBox', { tone: 'teal', label: '30d WHERE' }),
          c2p: link('colsBox', 'partsLog', { tone: 'green', label: '6 GB' }),
        },
        [{ path: ['a2t', 'c2p'], kind: 'ack', rate: 0.9 }],
      ),
    },
    {
      short: 'Filter lock',
      chapter: 'technique',
      title: 'require_partition_filter blocks accidental full-table scans',
      body: [
        'Without guardrails, one analyst forgetting the date filter silently scans all 1,000 days (200 GB) again.',
        'Enable <code>require_partition_filter = true</code> on the table: BigQuery rejects any query lacking a constant partition filter before reading a single byte.',
      ],
      callout: { kind: 'insight', text: 'Rejecting unfiltered queries at validation time costs $0 and trains dashboards to declare explicit date ranges.' },
      changes: [
        '+ Unfiltered Query, Filtered Query, Partition Filter & require_partition_filter guardrail',
        '− Analytics BI & Partition pruning over 30-day window',
        '~ Partitions 30 / 1,000 d → 30d (req on) · Cost control date pruned → filter locked',
      ],
      metrics: { scanGb: 6, cols: '2 / 40', parts: '30d (req on)', guard: { v: 'filter locked', tone: 'good' } },
      scene: scene(
        {
          badQ: box(96, 114, 'Unfiltered Query', { icon: 'user', tone: 'red', sub: 'no date WHERE' }),
          goodQ: box(96, 248, 'Filtered Query', { icon: 'chart', tone: 'violet', sub: 'date >= -30d' }),
          gate: box(374, 182, 'Partition Filter', { icon: 'shield', tone: 'amber', sub: 'require_partition_filter', tags: [tag('0 B on reject', 'green')] }),
          tblZone: zone(644, 182, 280, 234, 'orders_part (Locked)', { tone: 'violet', sub: 'filter mandatory' }),
          colsBox: box(644, 124, '2 / 40 Columns', { icon: 'table', tone: 'teal', sub: 'order_id, total_usd' }),
          partsLog: log(644, 248, 'DATE partitions', {
            slots: 5,
            to: 5,
            offsets: false,
            labelAt: 'top',
            cells: { '0-3': 'dim', 4: 'hot' },
            sub: '30 days active',
          }),
          lockPanel: panel(400, 412, 'require_partition_filter guardrail', [
            '! Unfiltered Query rejected before execution -> $0 billed',
            '+ Filtered Query passes gate and scans 6 GB cleanly',
          ], { w: 550 }),
        },
        {
          b2g: link('badQ', 'gate', { fromSide: 'r', toSide: 'l', toShift: -12, style: 'fail', label: 'blocked', mid: 0.65, labelAt: 0.35 }),
          g2g: link('goodQ', 'gate', { fromSide: 'r', toSide: 'l', toShift: 12, tone: 'green', label: '30d ok', mid: 0.65, labelAt: 0.35 }),
          g2t: link('gate', 'partsLog', { fromSide: 'r', toSide: 'l', tone: 'green', label: '6 GB', mid: 0.45 }),
        },
        [
          { path: ['b2g'], kind: 'fail', rate: 0.8 },
          { path: ['g2g', 'g2t'], kind: 'ack', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Clustering',
      chapter: 'technique',
      title: 'Clustering sorts up to 4 columns inside each partition',
      body: [
        'Inside each daily partition, queries for German shoppers (<code>country = \'DE\'</code>) still scan every country’s orders.',
        'Add <span class="term">clustering</span> (<code>CLUSTER BY country, customer_id</code>) to sort storage blocks by up to 4 columns per partition. BigQuery skips non-DE blocks, dropping actual scan to ~0.4 GB.',
      ],
      callout: { kind: 'warn', text: 'Unlike partitioning, clustering prunes dynamically at runtime, so dry-run shows the 6 GB partition estimate before block skipping.' },
      changes: [
        '+ Analytics BI, DE Clustered Blocks & Clustering up to 4 sort columns',
        '− Unfiltered Query, Filtered Query, Partition Filter, DATE partitions & require_partition_filter guardrail',
        '~ GB scanned 6 → 0.4 · Partitions 30d (req on) → 30d + cluster · Cost control filter locked → 4 cols max',
      ],
      metrics: { scanGb: { v: 0.4, tone: 'good' }, cols: '2 / 40', parts: '30d + cluster', guard: '4 cols max' },
      scene: scene(
        {
          analyst: analyst(104, 180, { sub: 'WHERE date & country=DE' }),
          tblZone: zone(534, 180, 484, 218, 'BigQuery: orders_clustered', { tone: 'violet', sub: 'CLUSTER BY country, customer_id' }),
          colsBox: box(398, 184, '2 / 40 Columns', { icon: 'table', tone: 'teal', sub: '30 days pruned' }),
          clustBox: box(656, 184, 'DE Clustered Blocks', { icon: 'layers', tone: 'teal', sub: '0.4 GB actual read', tags: [tag('15x block skip', 'green')] }),
          clustPanel: panel(400, 412, 'Clustering up to 4 sort columns', [
            '+ sorts Capacitor blocks inside each day (max 4 columns)',
            '+ skips US/FR/UK blocks -> ~0.4 GB billed at runtime',
          ], { w: 550 }),
        },
        {
          a2c: link('analyst', 'colsBox', { tone: 'teal', label: 'DE + 30d' }),
          c2b: link('colsBox', 'clustBox', { tone: 'green', label: '0.4 GB' }),
        },
        [{ path: ['a2c', 'c2b'], kind: 'ack', rate: 0.9 }],
      ),
    },
    {
      short: 'Safety caps',
      chapter: 'technique',
      title: 'Dry-run estimates and maximum_bytes_billed block bill shock',
      body: [
        'Run a <span class="term">dry-run</span> (<code>--dry_run</code>) in CI or SQL editors to preview scanned bytes at zero cost before running a job.',
        'Set <code>maximum_bytes_billed</code> (such as 10 GB) on ad-hoc client configs: any query estimated above 10 GB fails cleanly before execution with $0 billed.',
      ],
      callout: { kind: 'tip', text: 'Pair <code>maximum_bytes_billed</code> on BI service accounts with project custom quotas on daily TB scanned.' },
      changes: [
        '+ Ad-hoc 50 GB, BI 0.4 GB, Dry-Run + Bytes Cap & Query cost caps before execution',
        '− Analytics BI & Clustering up to 4 sort columns',
        '~ Cost control 4 cols max → cap: 10 GB',
      ],
      metrics: { scanGb: 0.4, cols: '2 / 40', parts: '30d + cluster', guard: { v: 'cap: 10 GB', tone: 'good' } },
      scene: scene(
        {
          bigQ: box(96, 114, 'Ad-hoc 50 GB', { icon: 'user', tone: 'red', sub: '365d wide scan' }),
          okQ: box(96, 248, 'BI 0.4 GB', { icon: 'chart', tone: 'violet', sub: '30d + DE filter' }),
          capGate: box(374, 182, 'Dry-Run + Bytes Cap', { icon: 'shield', tone: 'amber', sub: 'max_bytes_billed = 10 GB', tags: [tag('fails at $0', 'green')] }),
          tblZone: zone(642, 182, 296, 236, 'orders_clustered', { tone: 'violet', sub: 'protected by query cap' }),
          colsBox: box(642, 124, '2 / 40 Columns', { icon: 'table', tone: 'teal', sub: '30 days pruned' }),
          clustBox: box(642, 244, 'DE Clustered Blocks', { icon: 'layers', tone: 'teal', sub: '0.4 GB executed' }),
          capPanel: panel(400, 412, 'Query cost caps before execution', [
            '! 50 GB query exceeds 10 GB cap -> aborted with $0 billed',
            '+ dry-run estimates upper-bound bytes safely in CI checks',
          ], { w: 555 }),
        },
        {
          b2c: link('bigQ', 'capGate', { fromSide: 'r', toSide: 'l', toShift: -12, style: 'fail', label: '50 GB > 10', mid: 0.65, labelAt: 0.35 }),
          o2c: link('okQ', 'capGate', { fromSide: 'r', toSide: 'l', toShift: 12, tone: 'green', label: '0.4 GB ok', mid: 0.65, labelAt: 0.35 }),
          c2t: link('capGate', 'clustBox', { fromSide: 'r', toSide: 'l', tone: 'green', label: 'run', mid: 0.45 }),
        },
        [
          { path: ['b2c'], kind: 'fail', rate: 0.8 },
          { path: ['o2c', 'c2t'], kind: 'ack', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'MVs & BI',
      chapter: 'solution',
      title: 'Materialized views and BI Engine accelerate repeat dashboards',
      body: [
        'Executive Looker dashboards query the same daily revenue totals every 5 minutes.',
        'Add a <span class="term">materialized view</span>, an incremental pre-aggregation that BigQuery rewrites matching queries to use automatically. Pair it with <span class="term">BI Engine</span>, an in-memory cache cutting reads to 0.02 GB.',
      ],
      callout: { kind: 'insight', text: 'BI Engine accelerates Looker Studio and SQL dashboards under one second without exporting data out of BigQuery.' },
      changes: [
        '+ Looker Dashboards, BI Engine RAM, Materialized View & Pre-aggregation & in-memory cache',
        '− Ad-hoc 50 GB, BI 0.4 GB, Dry-Run + Bytes Cap, 2 / 40 Columns & Query cost caps before execution',
        '~ GB scanned 0.4 → 0.02 · Columns read 2 / 40 → pre-agg · Partitions 30d + cluster → cached MVs · Cost control cap: 10 GB → BI Engine',
      ],
      metrics: { scanGb: { v: 0.02, tone: 'good' }, cols: 'pre-agg', parts: 'cached MVs', guard: { v: 'BI Engine', tone: 'good' } },
      scene: scene(
        {
          dash: box(96, 182, 'Looker Dashboards', { icon: 'chart', tone: 'violet', sub: 'every 5 min · < 1 s' }),
          biEng: box(346, 182, 'BI Engine RAM', { icon: 'zap', tone: 'blue', sub: 'in-memory cache', tags: [tag('sub-second hit', 'green')] }),
          tblZone: zone(630, 182, 296, 246, 'orders_part_clust', { tone: 'violet', sub: 'smart MV rewrite' }),
          mvBox: box(630, 120, 'Materialized View', { icon: 'layers', tone: 'teal', sub: 'daily SUM · 0.02 GB' }),
          clustBox: box(630, 256, 'DE Clustered Blocks', { icon: 'disk', tone: 'slate', state: 'dim', sub: 'base table bypassed' }),
          mvPanel: panel(400, 412, 'Pre-aggregation & in-memory cache', [
            '+ Materialized View maintains incremental daily aggregates',
            '+ BI Engine caches hot columns in RAM for < 1 s BI charts',
          ], { w: 555 }),
        },
        {
          d2b: link('dash', 'biEng', { tone: 'blue', label: 'SQL < 1 s' }),
          b2m: link('biEng', 'mvBox', { tone: 'green', label: '0.02 GB' }),
          m2c: link('mvBox', 'clustBox', { fromSide: 'b', toSide: 't', style: 'dashed', tone: 'slate', label: 'inc sync' }),
        },
        [
          { path: ['d2b'], kind: 'fetch', bounce: true, back: 'ack', rate: 1.0 },
          { path: ['b2m'], kind: 'ack', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Trade-offs',
      chapter: 'tradeoff',
      title: 'Balance partition granularity, cluster order, and cache cost',
      body: [
        'Each optimization lever carries a trade-off. Hourly partitioning on smaller tables creates thousands of tiny metadata-heavy partitions; daily partitioning fits most workloads.',
        'Declare clustering columns in filter-frequency order (max 4 columns), and reserve materialized views and BI Engine RAM for repeated dashboards rather than one-off exploration.',
      ],
      callout: { kind: 'tip', text: 'BigQuery automatically re-clusters tables in the background at zero charge when new streaming rows arrive.' },
      changes: [
        '+ Modeling & cost-control trade-offs',
        '− Pre-aggregation & in-memory cache',
        '~ Columns read pre-agg → 2 / 40 · Partitions cached MVs → daily + 4 col · Cost control BI Engine → tuned stack',
      ],
      metrics: { scanGb: 0.02, cols: '2 / 40', parts: 'daily + 4 col', guard: 'tuned stack' },
      scene: scene(
        {
          dash: box(96, 182, 'Looker Dashboards', { icon: 'chart', tone: 'violet', sub: 'every 5 min · < 1 s' }),
          biEng: box(346, 182, 'BI Engine RAM', { icon: 'zap', tone: 'blue', sub: 'in-memory cache', tags: [tag('sub-second hit', 'green')] }),
          tblZone: zone(630, 182, 296, 246, 'orders_part_clust', { tone: 'violet', sub: 'smart MV rewrite' }),
          mvBox: box(630, 120, 'Materialized View', { icon: 'layers', tone: 'teal', sub: 'daily SUM · 0.02 GB' }),
          clustBox: box(630, 256, 'DE Clustered Blocks', { icon: 'disk', tone: 'slate', state: 'dim', sub: 'base table bypassed' }),
          tradePanel: panel(400, 412, 'Modeling & cost-control trade-offs', [
            '+ Daily partitions : avoid tiny hourly partition sprawl',
            '> Cluster order    : put top filter column first (max 4)',
            '! MV + BI Engine   : extra RAM/storage $ if rarely queried',
          ], { w: 560 }),
        },
        {
          d2b: link('dash', 'biEng', { tone: 'blue', label: 'SQL < 1 s' }),
          b2m: link('biEng', 'mvBox', { tone: 'green', label: '0.02 GB' }),
          m2c: link('mvBox', 'clustBox', { fromSide: 'b', toSide: 't', style: 'dashed', tone: 'slate', label: 'inc sync' }),
        },
        [
          { path: ['d2b'], kind: 'fetch', bounce: true, back: 'ack', rate: 1.0 },
          { path: ['b2m'], kind: 'ack', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap',
      body: [
        `<ul class="takeaways">
          <li>Avoid <code>SELECT *</code>; <b>column projection</b> lets Capacitor skip unused columns while <code>LIMIT</code> alone saves nothing.</li>
          <li>Apply DATE/TIMESTAMP <b>partitioning</b> for <b>partition pruning</b>, and set <code>require_partition_filter = true</code> to block unfiltered scans.</li>
          <li><b>Clustering</b> sorts blocks by up to 4 columns inside each partition in most-filtered order.</li>
          <li>Use free <b>dry-runs</b> and <code>maximum_bytes_billed</code> caps to stop runaway queries before they bill.</li>
          <li>Use <b>materialized views</b> and <b>BI Engine</b> when repeated dashboards justify incremental precomputation and RAM caching.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Dataflow: Batch & Streaming Pipelines</b>. Transforming late-arriving streams cleanly with Apache Beam on Dataflow.' },
      metrics: { scanGb: 0.02, cols: '2 / 40', parts: 'daily + 4 col', guard: 'tuned stack' },
      scene: scene(
        {
          dash: box(96, 182, 'Looker Dashboards', { icon: 'chart', tone: 'violet', sub: 'every 5 min · < 1 s' }),
          biEng: box(346, 182, 'BI Engine RAM', { icon: 'zap', tone: 'blue', sub: 'in-memory cache', tags: [tag('sub-second hit', 'green')] }),
          tblZone: zone(630, 182, 296, 246, 'orders_part_clust', { tone: 'violet', sub: 'smart MV rewrite' }),
          mvBox: box(630, 120, 'Materialized View', { icon: 'layers', tone: 'teal', sub: 'daily SUM · 0.02 GB' }),
          clustBox: box(630, 256, 'DE Clustered Blocks', { icon: 'disk', tone: 'slate', state: 'dim', sub: 'base table bypassed' }),
          tradePanel: panel(400, 412, 'Modeling & cost-control trade-offs', [
            '+ Daily partitions : avoid tiny hourly partition sprawl',
            '> Cluster order    : put top filter column first (max 4)',
            '! MV + BI Engine   : extra RAM/storage $ if rarely queried',
          ], { w: 560 }),
        },
        {
          d2b: link('dash', 'biEng', { tone: 'blue', label: 'SQL < 1 s' }),
          b2m: link('biEng', 'mvBox', { tone: 'green', label: '0.02 GB' }),
          m2c: link('mvBox', 'clustBox', { fromSide: 'b', toSide: 't', style: 'dashed', tone: 'slate', label: 'inc sync' }),
        },
        [
          { path: ['d2b'], kind: 'fetch', bounce: true, back: 'ack', rate: 1.0 },
          { path: ['b2m'], kind: 'ack', rate: 0.7 },
        ],
      ),
    },
  ],
};
