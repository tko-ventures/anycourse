import { box, log, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// The cast: Analysts/BI on the left, query guardrails in center, BigQuery storage structures on the right.
const analyst = (x = 98, y = 180, o = {}) => box(x, y, 'Analytics BI', { icon: 'chart', tone: 'violet', ...o });

// The dashboard scene of the last steps: the view inside the dataset, BI Engine in front of it from step 9.
const dashNodes = () => ({
  dash: box(100, 182, 'Looker Dashboard', { icon: 'chart', tone: 'violet', sub: 'DE revenue, every 5 min' }),
  tblZone: zone(630, 182, 296, 246, 'BigQuery: orders + view', { tone: 'violet', sub: 'query rewritten' }),
  mvBox: box(630, 120, 'Materialized View', { icon: 'layers', tone: 'teal', sub: 'revenue per day, country' }),
  clustBox: box(630, 256, 'orders (base table)', { icon: 'disk', tone: 'slate', state: 'dim', sub: 'read only for new rows' }),
});
const newRows = () => link('clustBox', 'mvBox', { fromSide: 't', toSide: 'b', style: 'dashed', tone: 'slate', label: 'new rows' });
const biScene = (panelId, p) => scene(
  {
    ...dashNodes(),
    biEng: box(360, 182, 'BI Engine', { icon: 'zap', tone: 'blue', sub: 'reserved memory', tags: [tag('0 bytes billed', 'green')] }),
    [panelId]: p,
  },
  {
    d2b: link('dash', 'biEng', { tone: 'blue', label: 'SQL' }),
    b2m: link('biEng', 'mvBox', { tone: 'green', label: 'cached', mid: 0.25 }),
    c2m: newRows(),
  },
  [
    { path: ['d2b'], kind: 'fetch', bounce: true, back: 'ack', rate: 1.0 },
    { path: ['b2m'], kind: 'fetch', rate: 0.3 },
  ],
);
const tradePanel = () => panel(400, 412, 'Modeling & cost-control trade-offs', [
  '> partitions : at most 10,000 a table, about 10 GB+ in each',
  '> clustering : most-filtered column first, 4 columns at most',
  '> view + BI Engine : storage, refresh and memory cost all day',
], { w: 560 });

export default {
  id: 'bigquery-modeling',
  title: 'Partitioning, Clustering & Cost Control',
  summary: 'Cut scanned terabytes with column projection, date partitions, clustering, query caps, and BI Engine.',
  minutes: 11,
  level: 'intermediate',
  metrics: [
    { key: 'scanGb', label: 'GiB scanned', unit: 'GiB', better: 'lower' },
    { key: 'cols', label: 'Columns read' },
    { key: 'parts', label: 'Days read' },
    { key: 'guard', label: 'Cost control' },
  ],
  legend: [
    ['fetch', 'SQL query'],
    ['ack', 'result'],
    ['metric', 'bytes billed'],
    ['fail', 'refused, not billed'],
  ],
  goals: [
    { text: 'Why SELECT * with LIMIT still scans entire BigQuery tables', step: 2 },
    { text: 'How column projection skips unused Capacitor columns', step: 3 },
    { text: 'How DATE partitioning and require_partition_filter prune days and block full scans', step: 4 },
    { text: 'How clustering up to 4 columns skips storage blocks inside each partition', step: 6 },
    { text: 'How dry runs and maximum_bytes_billed cap runaway query spend', step: 7 },
    { text: 'When materialized views and BI Engine accelerate repeated dashboards', step: 8 },
  ],
  quiz: [
    {
      q: 'An analyst runs <code>SELECT * FROM orders_v1 LIMIT 10</code> on the 4,000 GiB table, which is neither partitioned nor clustered. How much data does On-Demand pricing bill?',
      options: [
        'About 10 rows’ worth, because LIMIT stops the scan after ten rows',
        'All 4,000 GiB, because LIMIT trims the result and not the scan',
        'About 4 GiB, because a preview reads only the newest day of orders',
      ],
      answer: 1,
      why: '<code>LIMIT</code> caps the rows returned, not the bytes read. With no column list and no partitions to prune, all 40 columns of all 1,000 days are scanned and billed. The newest day cannot be read alone: the table has no partitions.',
    },
    {
      q: 'Nimbus Shop partitions <code>orders</code> by day of <code>order_ts</code> with <code>require_partition_filter = true</code>. A junior engineer runs a query with no filter on <code>order_ts</code>. What happens?',
      options: [
        'BigQuery runs it over the newest 30 daily partitions as a safe default',
        'BigQuery runs it over all 1,000 days and adds a warning to the job',
        'BigQuery rejects it before reading any data, so nothing is billed',
      ],
      answer: 2,
      why: 'With <code>require_partition_filter</code> on, a query must filter on the partitioning column in a way BigQuery can use to skip partitions. Otherwise it fails at validation. BigQuery never picks a date range for you.',
    },
    {
      q: 'Dashboard queries on the daily-partitioned <code>orders</code> table always filter by <code>country</code> and sometimes also by <code>customer_id</code>. Which clustering prunes blocks for all of them?',
      options: [
        'CLUSTER BY country, customer_id: the column every query filters comes first',
        'CLUSTER BY customer_id, country: the column with more distinct values comes first',
        'Partition by customer_id instead of by day, and cluster by country alone',
      ],
      answer: 0,
      why: 'Blocks are sorted by the clustering columns in the declared order, so a query has to filter the first column to skip many blocks. With <code>customer_id</code> first, the queries that filter <code>country</code> alone would read nearly every block of the 30 days.',
    },
    {
      q: 'An ad-hoc query on <code>orders</code> has a dry-run estimate of 73 GiB. It is submitted with <code>maximum_bytes_billed</code> set to 10 GiB. What happens?',
      options: [
        'The job fails before it runs and nothing is billed',
        'The job runs, stops at 10 GiB and returns partial rows',
        'The job runs in full but only 10 GiB appear on the bill',
      ],
      answer: 0,
      why: 'BigQuery compares the estimate with the limit before execution and refuses the job when it is higher. A query never returns partial results because of the cap, and a job that does run is billed for what it read.',
    },
    {
      q: 'A Looker dashboard sends the same 30-day revenue <code>SUM</code> query every 5 minutes while new orders keep streaming into <code>orders</code>. What cuts the cost of each run?',
      options: [
        'Setting maximum_bytes_billed on the dashboard’s jobs, so each run reads less',
        'A materialized view of the daily sums, which BigQuery reads instead of orders',
        'Hourly instead of daily partitions, so each run prunes more of the 30 days',
      ],
      answer: 1,
      why: 'The view stores the sums and is updated as rows arrive, so each run reads a tiny table. A byte cap only refuses jobs, it does not shrink them. Hourly partitions change nothing for a query that needs all 30 days.',
    },
  ],
  steps: [
    {
      short: '4,000 GiB',
      chapter: 'setup',
      title: 'A 40-column, 1,000-day orders table waits in BigQuery',
      body: [
        'Nimbus Shop’s <code>orders_v1</code> table, in <code>nimbus-analytics</code> dataset <code>curated</code>, holds 4,000 GiB: 40 columns and 1,000 days of orders. To keep the sums easy, this lesson gives every column and every day the same size.',
        'A query’s bill is the bytes it reads, at the previous lesson’s On-Demand rate of $6.25 per TiB in the US. The first 1 TiB each month is free, so prices below assume that free TiB is already used.',
      ],
      callout: { kind: 'tip', text: 'Queries that run on an Editions reservation pay for slot time, not bytes. Everything here still helps them: a query that reads fewer bytes needs fewer slot-seconds.' },
      metrics: { scanGb: 0, cols: '0 / 40', parts: '0 / 1,000', guard: 'none' },
      scene: scene(
        {
          analyst: analyst(98, 180, { state: 'dim', sub: 'dashboards + SQL editor' }),
          tblZone: zone(524, 180, 444, 212, 'BigQuery: orders_v1 (4,000 GiB)', { tone: 'violet', sub: '1,000 days · 40 cols' }),
          colsBox: box(420, 184, '40 Columns', { icon: 'table', tone: 'teal', sub: '100 GiB each' }),
          daysBox: box(636, 184, '1,000 Days', { icon: 'layers', tone: 'slate', sub: 'not partitioned' }),
          basePanel: panel(400, 410, 'Table layout before modeling', [
            '> orders_v1: 4,000 GiB = 40 columns x 100 GiB, 1,000 days',
            '> On-Demand bills $6.25 per TiB of bytes read',
          ], { w: 560 }),
        },
        {
          a2t: link('analyst', 'colsBox', { style: 'dashed', tone: 'slate', label: 'no query yet' }),
        },
        [],
      ),
    },
    {
      short: 'SELECT *',
      chapter: 'problem',
      title: 'Running SELECT * scans every column across all 1,000 days',
      body: [
        'To preview a few orders, an analyst runs <code>SELECT * FROM orders_v1 LIMIT 10</code>.',
        '<code>LIMIT 10</code> trims the rows returned, not the bytes scanned. BigQuery reads all 40 columns of all 1,000 days: 4,000 GiB, which is about 3.91 TiB. This one preview costs about $24.',
      ],
      callout: { kind: 'warn', text: 'To look at a few rows, open the table’s Preview tab in the console or run <code>bq head</code>. Both are free.' },
      changes: [
        '+ Full-table scan bill shock',
        '− Table layout before modeling',
        '~ Analytics BI scans all 40 columns across 1,000 days (4,000 GiB)',
        '~ GiB scanned 0 → 4000 · Columns read 0 / 40 → 40 / 40 · Days read 0 / 1,000 → 1,000 / 1,000',
      ],
      metrics: { scanGb: { v: 4000, tone: 'warn' }, cols: { v: '40 / 40', tone: 'warn' }, parts: { v: '1,000 / 1,000', tone: 'warn' }, guard: { v: 'none', tone: 'warn' } },
      scene: scene(
        {
          analyst: analyst(104, 180, { sub: 'SELECT * ... LIMIT 10' }),
          tblZone: zone(534, 180, 484, 212, 'BigQuery: orders_v1 (4,000 GiB)', { tone: 'amber', sub: 'full scan despite LIMIT' }),
          colsBox: box(400, 184, '40 / 40 Columns', { icon: 'table', tone: 'amber', sub: 'every column read' }),
          daysBox: box(664, 184, 'All 1,000 Days', { icon: 'layers', tone: 'amber', sub: '4,000 GiB scanned', tags: [tag('about $24 a query', 'amber')] }),
          shockPanel: panel(400, 410, 'Full-table scan bill shock', [
            '> SELECT * reads all 40 columns even with LIMIT 10',
            '> no partitions: all 1,000 days are read (4,000 GiB)',
            '> 4,000 GiB = 3.91 TiB, at $6.25 each: about $24',
          ], { w: 550 }),
        },
        {
          a2t: link('analyst', 'colsBox', { tone: 'amber', label: 'SELECT *' }),
          c2d: link('colsBox', 'daysBox', { tone: 'amber', label: '4,000 GiB' }),
        },
        [
          { path: ['a2t', 'c2d'], kind: 'fetch', bounce: true, back: 'ack', rate: 1.2 },
          { path: ['c2d'], kind: 'metric', rate: 1.0 },
        ],
      ),
    },
    {
      short: 'Projection',
      chapter: 'solution',
      title: 'Column projection reads only the 2 requested columns',
      body: [
        'The analyst only needs revenue per country. Name the two columns instead of <code>*</code>: <code>SELECT country, SUM(total_usd) FROM orders_v1 GROUP BY country</code>.',
        'Capacitor stores every column separately. Reading only the columns a query names is <span class="term">column projection</span>. It skips the other 38 columns and cuts the scan 20× to 200 GiB, about $1.22.',
      ],
      callout: { kind: 'insight', text: 'Naming 2 of 40 equal-sized columns cuts the On-Demand bill by 95% before any filter is added. Nothing enforces it, though: the next <code>SELECT *</code> costs $24 again.' },
      changes: [
        '+ Column projection cuts scan 20x',
        '− Full-table scan bill shock',
        '~ 40 / 40 Columns narrowed to 2 / 40 Columns (200 GiB)',
        '~ GiB scanned 4000 → 200 · Columns read 40 / 40 → 2 / 40',
      ],
      metrics: { scanGb: { v: 200, tone: 'good' }, cols: { v: '2 / 40', tone: 'good' }, parts: '1,000 / 1,000', guard: 'none' },
      scene: scene(
        {
          analyst: analyst(104, 180, { sub: 'country, SUM(total_usd)' }),
          tblZone: zone(534, 180, 484, 212, 'BigQuery: orders_v1 (4,000 GiB)', { tone: 'violet', sub: '38 columns skipped' }),
          colsBox: box(400, 184, '2 / 40 Columns', { icon: 'table', tone: 'teal', sub: '38 cols skipped', tags: [tag('20x smaller', 'green')] }),
          daysBox: box(664, 184, 'All 1,000 Days', { icon: 'layers', tone: 'amber', sub: '200 GiB scanned' }),
          projPanel: panel(400, 410, 'Column projection cuts scan 20x', [
            '+ only the country and total_usd columns are read',
            '> still all 1,000 days: 4,000 / 20 = 200 GiB',
          ], { w: 550 }),
        },
        {
          a2t: link('analyst', 'colsBox', { tone: 'teal', label: '2 columns' }),
          c2d: link('colsBox', 'daysBox', { tone: 'amber', label: '200 GiB' }),
        },
        [{ path: ['a2t', 'c2d'], kind: 'fetch', bounce: true, back: 'ack', rate: 0.9 }],
      ),
    },
    {
      short: 'Partition',
      chapter: 'solution',
      title: 'Daily partitions let a 30-day query skip the other 970 days',
      body: [
        'Most queries want recent orders, yet each one still reads all 1,000 days. <span class="term">Partitioning</span> divides a table into segments by ingestion time or by one date or integer column. A table cannot be converted in place, so Nimbus Shop builds <code>orders</code> from <code>orders_v1</code>, one partition per day of <code>order_ts</code>.',
        'A constant filter on the partition column triggers <span class="term">partition pruning</span>, and BigQuery skips the other segments. The last 30 days leave 6 GiB, so 970 days are not read.',
      ],
      callout: { kind: 'tip', text: 'Pruning needs a filter that compares <code>order_ts</code> with a constant, such as a date or <code>CURRENT_TIMESTAMP()</code>. Compared with a subquery or another column, every partition is scanned.' },
      changes: [
        '+ Daily partitions & Partition pruning over 30-day window',
        '− All 1,000 Days & Column projection cuts scan 20x',
        '~ orders_v1 rebuilt as orders, partitioned by day',
        '~ GiB scanned 200 → 6 · Days read 1,000 / 1,000 → 30 / 1,000',
      ],
      metrics: { scanGb: { v: 6, tone: 'good' }, cols: '2 / 40', parts: { v: '30 / 1,000', tone: 'good' }, guard: 'none' },
      scene: scene(
        {
          analyst: analyst(110, 180, { sub: 'order_ts: last 30 days' }),
          tblZone: zone(534, 180, 484, 212, 'BigQuery: orders (partitioned)', { tone: 'violet', sub: 'PARTITION BY DATE(order_ts)' }),
          colsBox: box(394, 184, '2 / 40 Columns', { icon: 'table', tone: 'teal', sub: 'country, total_usd' }),
          partsLog: log(644, 192, 'Daily partitions', {
            slots: 5,
            to: 5,
            offsets: false,
            labelAt: 'top',
            cells: { '0-3': 'dim', 4: 'hot' },
            sub: '30 of 1,000 read',
          }),
          partPanel: panel(400, 410, 'Partition pruning over 30-day window', [
            '+ skips the 970 older daily partitions completely',
            '+ 200 GiB x (30 / 1,000 days) = 6 GiB scanned',
            '# partition by a DATE, TIMESTAMP, DATETIME or integer column',
            '# simplified: bytes of order_ts read by the filter are left out',
          ], { w: 560 }),
        },
        {
          a2t: link('analyst', 'colsBox', { tone: 'teal', label: 'last 30 d' }),
          c2p: link('colsBox', 'partsLog', { tone: 'green', label: '6 GiB' }),
        },
        [{ path: ['a2t', 'c2p'], kind: 'fetch', bounce: true, back: 'ack', rate: 0.9 }],
      ),
    },
    {
      short: 'Filter lock',
      chapter: 'technique',
      title: 'require_partition_filter blocks accidental full-table scans',
      body: [
        'Nothing forces that filter yet. One analyst who forgets it scans all 1,000 days again: 200 GiB for the two columns.',
        'Set <code>require_partition_filter = true</code> on the table. BigQuery then rejects any query that has no filter on <code>order_ts</code> it can use to skip partitions, before it reads a byte.',
      ],
      callout: { kind: 'insight', text: 'A rejected query is not billed. Its error says the table cannot be queried “without a filter that can be used for partition elimination”.' },
      changes: [
        '+ Unfiltered Query, Filtered Query, Partition Filter & require_partition_filter guardrail',
        '− Analytics BI & Partition pruning over 30-day window',
        '~ orders now requires a partition filter',
        '~ Cost control none → filter required',
      ],
      metrics: { scanGb: 6, cols: '2 / 40', parts: '30 / 1,000', guard: { v: 'filter required', tone: 'good' } },
      scene: scene(
        {
          badQ: box(96, 114, 'Unfiltered Query', { icon: 'user', tone: 'red', sub: 'no order_ts filter' }),
          goodQ: box(96, 248, 'Filtered Query', { icon: 'chart', tone: 'violet', sub: 'last 30 days' }),
          gate: box(374, 182, 'Partition Filter', { icon: 'shield', tone: 'amber', sub: 'require_partition_filter', tags: [tag('0 B on reject', 'green')] }),
          tblZone: zone(644, 182, 280, 234, 'orders (filter required)', { tone: 'violet', sub: 'by day' }),
          colsBox: box(644, 124, '2 / 40 Columns', { icon: 'table', tone: 'teal', sub: 'country, total_usd' }),
          partsLog: log(644, 248, 'Daily partitions', {
            slots: 5,
            to: 5,
            offsets: false,
            labelAt: 'top',
            cells: { '0-3': 'dim', 4: 'hot' },
            sub: '30 of 1,000 read',
          }),
          lockPanel: panel(400, 412, 'require_partition_filter guardrail', [
            '! Unfiltered Query: rejected at validation, $0 billed',
            '+ Filtered Query: passes the check and scans 6 GiB',
          ], { w: 550 }),
        },
        {
          b2g: link('badQ', 'gate', { fromSide: 'r', toSide: 'l', toShift: -12, style: 'fail', label: 'rejected', mid: 0.65, labelAt: 0.35 }),
          g2g: link('goodQ', 'gate', { fromSide: 'r', toSide: 'l', toShift: 12, tone: 'green', label: '30 d ok', mid: 0.65, labelAt: 0.35 }),
          g2t: link('gate', 'partsLog', { fromSide: 'r', toSide: 'l', tone: 'green', label: '6 GiB', mid: 0.2, labelAt: 0.8 }),
        },
        [
          { path: ['b2g'], kind: 'fail', rate: 0.8 },
          { path: ['g2g', 'g2t'], kind: 'fetch', bounce: true, back: 'ack', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Clustering',
      chapter: 'technique',
      title: 'Clustering sorts each partition by up to 4 columns',
      body: [
        'A sales dashboard for Germany adds <code>country = \'DE\'</code> to the 30-day query. Inside each daily partition, BigQuery still reads every country’s orders: 6 GiB.',
        'Add <span class="term">clustering</span>: <code>CLUSTER BY country, customer_id</code> keeps the storage blocks of each partition sorted by those columns (four at most). BigQuery then skips blocks that hold no DE rows. One order in 15 is German here, so the query reads about 0.4 GiB.',
      ],
      callout: { kind: 'warn', text: 'BigQuery knows which partitions a query needs before it runs, but not which blocks. The estimate it shows before this query runs is still 6 GiB: on a clustered table it is an upper bound.' },
      changes: [
        '+ Analytics BI, DE Clustered Blocks & Clustering up to 4 sort columns',
        '− Unfiltered Query, Filtered Query, Partition Filter, Daily partitions & require_partition_filter guardrail',
        '~ orders is now clustered by country, customer_id',
        '~ GiB scanned 6 → 0.4',
      ],
      metrics: { scanGb: { v: 0.4, tone: 'good' }, cols: '2 / 40', parts: '30 / 1,000', guard: 'filter required' },
      scene: scene(
        {
          analyst: analyst(104, 180, { sub: 'last 30 days, DE only' }),
          tblZone: zone(534, 180, 484, 218, 'BigQuery: orders', { tone: 'violet', sub: 'CLUSTER BY country, customer_id' }),
          colsBox: box(398, 184, '2 / 40 Columns', { icon: 'table', tone: 'teal', sub: '30 of 1,000 days' }),
          clustBox: box(656, 184, 'DE Clustered Blocks', { icon: 'layers', tone: 'teal', sub: '0.4 GiB read', tags: [tag('14 of 15 blocks skipped', 'green')] }),
          clustPanel: panel(400, 412, 'Clustering up to 4 sort columns', [
            '+ blocks inside each day are sorted by country, customer_id',
            '+ blocks without DE rows are skipped: 6 GiB / 15 = 0.4 GiB',
          ], { w: 560 }),
        },
        {
          a2c: link('analyst', 'colsBox', { tone: 'teal', label: 'DE + 30 d' }),
          c2b: link('colsBox', 'clustBox', { tone: 'green', label: '0.4 GiB' }),
        },
        [{ path: ['a2c', 'c2b'], kind: 'fetch', bounce: true, back: 'ack', rate: 0.9 }],
      ),
    },
    {
      short: 'Byte cap',
      chapter: 'technique',
      title: 'A dry run and a byte cap stop the too-wide query',
      body: [
        'A date filter can still be far too wide. An ad-hoc query over 365 days with no country filter passes the filter check and would scan 73 GiB.',
        'A <span class="term">dry run</span> (<code>bq query --dry_run</code>) estimates the bytes a query would process, without running it and at no cost. Put <code>maximum_bytes_billed</code> on a query job, here 10 GiB written in bytes, and BigQuery refuses the job, unbilled, when that estimate is higher.',
      ],
      callout: { kind: 'tip', text: 'The cap is set per job, so a client can leave it out. A custom quota on query usage per day, for the project or per user, cannot be skipped. The project default is 200 TiB a day.' },
      changes: [
        '+ Ad-hoc Query, Dashboard Query, Dry Run + Bytes Cap & Query cost caps before execution',
        '− Analytics BI & Clustering up to 4 sort columns',
        '~ Cost control filter required → filter + 10 GiB cap',
      ],
      metrics: { scanGb: 0.4, cols: '2 / 40', parts: '30 / 1,000', guard: { v: 'filter + 10 GiB cap', tone: 'good' } },
      scene: scene(
        {
          bigQ: box(96, 114, 'Ad-hoc Query', { icon: 'user', tone: 'red', sub: '365 d: est. 73 GiB' }),
          okQ: box(96, 248, 'Dashboard Query', { icon: 'chart', tone: 'violet', sub: '30 d, DE: est. 6 GiB' }),
          capGate: box(374, 182, 'Dry Run + Bytes Cap', { icon: 'shield', tone: 'amber', sub: 'maximum_bytes_billed', tags: [tag('10 GiB', 'amber'), tag('refusal is free', 'green')] }),
          tblZone: zone(642, 182, 296, 236, 'BigQuery: orders', { tone: 'violet', sub: 'day + cluster' }),
          colsBox: box(642, 124, '2 / 40 Columns', { icon: 'table', tone: 'teal', sub: '30 of 1,000 days' }),
          clustBox: box(642, 244, 'DE Clustered Blocks', { icon: 'layers', tone: 'teal', sub: '0.4 GiB billed' }),
          capPanel: panel(400, 412, 'Query cost caps before execution', [
            '! ad-hoc: estimate 73 GiB > 10 GiB cap, refused, $0 billed',
            '+ dashboard: estimate 6 GiB passes, then bills only 0.4 GiB',
            '# the cap is compared with the estimate, an upper bound',
          ], { w: 560 }),
        },
        {
          b2c: link('bigQ', 'capGate', { fromSide: 'r', toSide: 'l', toShift: -12, style: 'fail', label: '73 GiB > 10', mid: 0.65, labelAt: 0.35 }),
          o2c: link('okQ', 'capGate', { fromSide: 'r', toSide: 'l', toShift: 12, tone: 'green', label: '6 GiB ok', mid: 0.65, labelAt: 0.35 }),
          c2t: link('capGate', 'clustBox', { fromSide: 'r', toSide: 'l', tone: 'green', label: 'run', mid: 0.72, labelAt: 0.6 }),
        },
        [
          { path: ['b2c'], kind: 'fail', rate: 0.8 },
          { path: ['o2c', 'c2t'], kind: 'fetch', bounce: true, back: 'ack', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Mat. view',
      chapter: 'solution',
      title: 'A materialized view answers the dashboard’s repeated query',
      body: [
        'The German sales dashboard runs in Looker, Google’s BI tool, and reruns its query every 5 minutes. That is 288 runs a day, each summing the same 30 days again.',
        'Create a <span class="term">materialized view</span>: a stored query result, here revenue per day and country, that BigQuery keeps up to date in the background. Queries on <code>orders</code> that the view can answer are rewritten to read it. The view is tiny, but new rows are still read from <code>orders</code>. On-Demand bills at least 10 MB for each table, about 0.02 GiB here.',
      ],
      callout: { kind: 'insight', text: 'BigQuery also returns the cached result of an identical query for about 24 hours at no charge. A table that keeps receiving orders invalidates that cache; the view keeps working.' },
      changes: [
        '+ Looker Dashboard, Materialized View & Materialized view of the daily sums',
        '− Ad-hoc Query, Dashboard Query, Dry Run + Bytes Cap, 2 / 40 Columns & Query cost caps before execution',
        '~ DE Clustered Blocks shown as orders (base table), read only for new rows',
        '~ GiB scanned 0.4 → 0.02 · Columns read 2 / 40 → from view · Days read 30 / 1,000 → from view',
      ],
      metrics: { scanGb: { v: 0.02, tone: 'good' }, cols: 'from view', parts: 'from view', guard: 'filter + 10 GiB cap' },
      scene: scene(
        {
          ...dashNodes(),
          mvPanel: panel(400, 412, 'Materialized view of the daily sums', [
            '+ stores SUM(total_usd) per day and country',
            '+ matching queries on orders are rewritten to read the view',
            '> rows newer than the last refresh still come from orders',
          ], { w: 560 }),
        },
        {
          d2m: link('dash', 'mvBox', { tone: 'green', label: '0.02 GiB' }),
          c2m: newRows(),
        },
        [{ path: ['d2m'], kind: 'fetch', bounce: true, back: 'ack', rate: 1.0 }],
      ),
    },
    {
      short: 'BI Engine',
      chapter: 'technique',
      title: 'BI Engine answers dashboard queries from reserved memory',
      body: [
        'At 9:00, two hundred managers open the dashboard and every chart sends its own query. Each is cheap now, but each still runs on shared slots.',
        'Reserve <span class="term">BI Engine</span> capacity: an in-memory analysis service, bought as GiB of memory for one project and region. BigQuery keeps the columns that queries use in that memory and answers from there. What it cannot accelerate falls back to slots.',
        'On-Demand bills no scanned bytes for the parts BI Engine handles. You pay per GiB of reserved memory per hour instead, used or not.',
      ],
      callout: { kind: 'tip', text: 'BI Engine works for any client that sends SQL to BigQuery: Looker, Data Studio (called Looker Studio until April 2026), Tableau or Power BI. Standard edition has no BI Engine; On-Demand, Enterprise and Enterprise Plus do.' },
      changes: [
        '+ BI Engine & BI Engine reservation',
        '− Materialized view of the daily sums',
        '~ GiB scanned 0.02 → 0',
      ],
      metrics: { scanGb: { v: 0, tone: 'good' }, cols: 'from view', parts: 'from view', guard: 'filter + 10 GiB cap' },
      scene: biScene('biPanel', panel(400, 412, 'BI Engine reservation', [
        '+ answers from memory: those stages bill 0 scanned bytes',
        '> billed per GiB of reserved memory per hour, used or not',
        '> 1 to 250 GiB per project and region',
      ], { w: 560 })),
    },
    {
      short: 'Trade-offs',
      chapter: 'tradeoff',
      title: 'Balance partition size, cluster order, and standing costs',
      body: [
        'Each lever has a limit. Partitions add metadata: a table holds at most 10,000, and Google treats a partition under about 10 GB as small. Hourly partitions would need 24,000 here, and even the 4 GiB days are on the small side.',
        'Clustering mostly helps queries that filter the first clustering column, so put the most filtered column first. A materialized view and BI Engine memory cost money all day, so keep them for queries that repeat.',
      ],
      callout: { kind: 'tip', text: 'BigQuery re-sorts a clustered table in the background as new rows arrive, at no charge. Rows that were in a table before clustering was added stay unsorted until they are rewritten.' },
      changes: [
        '+ Modeling & cost-control trade-offs',
        '− BI Engine reservation',
      ],
      metrics: { scanGb: 0, cols: 'from view', parts: 'from view', guard: 'filter + 10 GiB cap' },
      scene: biScene('tradePanel', tradePanel()),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap',
      body: [
        `<ul class="takeaways">
          <li>Name columns instead of <code>SELECT *</code>: <b>column projection</b> reads only those. On a table that is not clustered, <code>LIMIT</code> saves nothing.</li>
          <li><b>Partitioning</b> by day lets a constant date filter trigger <b>partition pruning</b>; <code>require_partition_filter = true</code> rejects queries without such a filter.</li>
          <li><b>Clustering</b> sorts the blocks inside each partition by up to 4 columns, most filtered first. How many bytes it saves is known only after the query runs.</li>
          <li>A <b>dry run</b> estimates a query for free, and <code>maximum_bytes_billed</code> refuses a job whose estimate is higher, before anything is billed.</li>
          <li>For queries that repeat, a <b>materialized view</b> stores the sums and <b>BI Engine</b> answers from reserved memory. Both cost money while idle.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Dataflow: Batch & Streaming Pipelines</b>. Transforming late-arriving streams cleanly with Apache Beam on Dataflow.' },
      metrics: { scanGb: 0, cols: 'from view', parts: 'from view', guard: 'filter + 10 GiB cap' },
      scene: biScene('tradePanel', tradePanel()),
    },
  ],
};
