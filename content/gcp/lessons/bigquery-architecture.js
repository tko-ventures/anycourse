import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// The cast: Checkout and Analytics on the left, Cloud SQL / BigQuery storage & slots on the right.
const checkout = (x = 110, y = 128, o = {}) => box(x, y, 'Checkout API', { icon: 'service', tone: 'blue', ...o });
const analyst = (x = 110, y = 252, o = {}) => box(x, y, 'Analytics BI', { icon: 'chart', tone: 'violet', ...o });
const cloudSql = (x = 590, y = 190, o = {}) => box(x, y, 'Cloud SQL', { icon: 'db', tone: 'violet', sub: 'orders OLTP', ...o });
const capStore = (x = 684, y = 180, o = {}) => box(x, y, 'Capacitor Storage', { icon: 'disk', tone: 'teal', sub: 'Colossus columnar', ...o });

// Steps 9 and 10: one project, the job role on the project, a data role on each dataset.
const iamScene = () => scene(
  {
    analyst: analyst(98, 114, { sub: 'runs BI queries' }),
    checkout: checkout(98, 258, { sub: 'service account' }),
    iamGate: box(366, 186, 'IAM Check', { icon: 'shield', tone: 'amber', sub: 'job role + data role' }),
    bqProj: zone(654, 186, 244, 292, 'nimbus-analytics', { tone: 'violet', sub: 'project' }),
    jobsBox: box(654, 104, 'Query Jobs', { icon: 'layers', tone: 'violet', sub: 'roles/bigquery.jobUser' }),
    curated: box(654, 190, 'Dataset curated', { icon: 'table', tone: 'teal', sub: 'dataViewer: analysts' }),
    raw: box(654, 276, 'Dataset raw', { icon: 'disk', tone: 'teal', sub: 'dataEditor: Checkout SA' }),
    iamPanel: panel(400, 420, 'Splitting BigQuery compute and data roles', [
      '+ analysts    : jobUser on project + dataViewer on curated',
      '+ Checkout SA : dataEditor on raw only, no job role',
      '! never grant BI users dataEditor on the whole project',
    ], { w: 560 }),
  },
  {
    a2i: link('analyst', 'iamGate', { fromSide: 'r', toSide: 'l', toShift: -12, tone: 'amber', label: 'query', mid: 0.45 }),
    w2i: link('checkout', 'iamGate', { fromSide: 'r', toSide: 'l', toShift: 12, tone: 'amber', label: 'stream rows', mid: 0.45 }),
    i2j: link('iamGate', 'jobsBox', { fromSide: 'r', toSide: 'l', fromShift: -14, tone: 'violet', label: 'run job', mid: 0.4 }),
    i2c: link('iamGate', 'curated', { fromSide: 'r', toSide: 'l', tone: 'teal', label: 'read' }),
    i2r: link('iamGate', 'raw', { fromSide: 'r', toSide: 'l', fromShift: 14, tone: 'teal', label: 'write', mid: 0.4 }),
  },
  [
    { path: ['a2i', 'i2j'], kind: 'token', rate: 0.6 },
    { path: ['a2i', 'i2c'], kind: 'fetch', rate: 0.6 },
    { path: ['w2i', 'i2r'], kind: 'event', rate: 0.8 },
  ],
);

export default {
  id: 'bigquery-architecture',
  title: 'BigQuery: Storage, Slots & Dremel',
  summary: 'Why analytics leaves Cloud SQL: columnar storage, query slots, streaming ingest, two price models, IAM.',
  minutes: 10,
  level: 'beginner',
  metrics: [
    { key: 'oltpMs', label: 'Checkout p99', unit: 'ms', better: 'lower' },
    { key: 'slots', label: 'Query slots' },
    { key: 'ingest', label: 'Ingest path' },
    { key: 'model', label: 'Billing / IAM' },
  ],
  legend: [
    ['http', 'order insert'],
    ['fetch', 'SQL query / scan'],
    ['event', 'order rows'],
    ['dup', 'duplicate row'],
    ['token', 'IAM check'],
    ['metric', 'bytes billed'],
    ['ack', 'committed / ok'],
    ['fail', 'over quota / refused'],
  ],
  goals: [
    { text: 'Why analytical table scans choke row-oriented Cloud SQL databases', step: 2 },
    { text: 'How BigQuery decouples Capacitor columnar storage from Dremel query slots', step: 3 },
    { text: 'How Dremel trees use the Jupiter network and shuffle tier for parallel SQL', step: 4 },
    { text: 'Why the Storage Write API replaces micro-batch CSV loads and legacy streaming inserts', step: 6 },
    { text: 'When to trade On-Demand scanning for BigQuery Editions autoscaling slots', step: 8 },
    { text: 'How BigQuery IAM separates compute jobUser from dataset viewer and editor roles', step: 9 },
  ],
  quiz: [
    {
      q: 'Analytics’ 12-month aggregations on Cloud SQL pushed Checkout p99 to 280 ms. Why did moving them to BigQuery bring it back to 18 ms?',
      options: [
        'The scans now run on BigQuery slots over its own copy of the orders, not on Cloud SQL',
        'BigQuery adds column indexes to the Cloud SQL tables, so the same scans finish sooner',
        'BigQuery caches each result for a day, so Cloud SQL is scanned once instead of hourly',
      ],
      answer: 0,
      why: 'The orders are exported to BigQuery and queried there, on slots that are separate from Cloud SQL, so Checkout no longer shares memory and CPU with the scans. BigQuery does not change or speed up Cloud SQL itself.',
    },
    {
      q: 'Checkout sends a batch at offset 120 on its committed stream. The acknowledgement is lost, so Checkout sends the same batch again with offset 120. What is in the table?',
      options: [
        'The batch twice: BigQuery cannot tell a retried batch from a batch of new rows',
        'The batch once: 120 is no longer the next offset, so the retry is not appended',
        'Nothing yet: rows on a committed stream become visible only at the next load job',
      ],
      answer: 1,
      why: 'BigQuery appends a batch only when its offset is the next position in the stream. The first send moved that position past 120, so the retry is rejected as already written. On the default stream, which has no offsets, the retry could have been stored twice.',
    },
    {
      q: 'Dashboards for 40 analysts run all day under On-Demand, and the scan bill swings from month to month. Finance wants a ceiling on what those queries can cost per hour. Which change gives one?',
      options: [
        'Stay On-Demand and add a Cloud Billing budget with alerts at the monthly target',
        'Stay On-Demand and ask Google to raise the project above 2,000 concurrent slots',
        'Assign the project to an Editions reservation that autoscales to a maximum of slots',
      ],
      answer: 2,
      why: 'An Editions reservation bills slot-hours, and autoscaling never passes the maximum you set, so the hourly cost has a ceiling; at the maximum, queries wait. A budget only notifies, and more slots do not change a bill that is based on bytes scanned.',
    },
    {
      q: 'Analyst Maya must query the <code>curated</code> dataset in <code>nimbus-analytics</code> and must not be able to change tables in <code>raw</code>. Which grant does that?',
      options: [
        'roles/bigquery.dataEditor on the project, so that every dataset in it is readable',
        'roles/bigquery.jobUser on the project and roles/bigquery.dataViewer on curated',
        'roles/bigquery.dataViewer on the project only, since she reads and never writes',
      ],
      answer: 1,
      why: 'Running a query needs <code>roles/bigquery.jobUser</code> on a project; reading needs <code>roles/bigquery.dataViewer</code>, here on <code>curated</code> only. dataViewer alone cannot start a query job, and project-wide dataEditor would let her change <code>raw</code>.',
    },
  ],
  steps: [
    {
      short: 'OLTP base',
      chapter: 'setup',
      title: 'Checkout writes live orders to Cloud SQL',
      body: [
        'Nimbus Shop stores every order in Cloud SQL. Checkout inserts one row at a time: this is <span class="term">OLTP</span> (online transaction processing), many small reads and writes of single rows. In this example its p99 latency is 18 ms.',
        'Analytics only pulls a small nightly summary from the same database, which leaves plenty of memory and CPU for shoppers.',
      ],
      callout: { kind: 'tip', text: 'A row store keeps all columns of a row together on disk. That is ideal for writing or fetching one whole order.' },
      metrics: { oltpMs: 18, slots: null, ingest: 'none', model: 'Cloud SQL instance' },
      scene: scene(
        {
          checkout: checkout(110, 128, { sub: 'live orders' }),
          analyst: analyst(110, 252, { state: 'dim', sub: 'nightly summary' }),
          sqlZone: zone(590, 190, 320, 224, 'Cloud SQL Instance', { tone: 'slate', sub: 'row store' }),
          sql: cloudSql(590, 190, { sub: 'orders · 18 ms p99', tags: [tag('OLTP healthy', 'green')] }),
          info: panel(400, 410, 'Transactional baseline on Cloud SQL', [
            '+ a row store writes one whole order in one place',
            '> 18 ms Checkout p99 while BI runs one nightly summary',
          ], { w: 545 }),
        },
        {
          c2s: link('checkout', 'sql', { fromSide: 'r', toSide: 'l', toShift: -12, tone: 'blue', label: 'INSERT order', mid: 0.48 }),
          a2s: link('analyst', 'sql', { fromSide: 'r', toSide: 'l', toShift: 12, style: 'dashed', tone: 'slate', label: 'nightly report', mid: 0.48 }),
        },
        [
          { path: ['c2s'], kind: 'http', bounce: true, back: 'ack', rate: 0.9 },
          { path: ['a2s'], kind: 'fetch', rate: 0.4 },
        ],
      ),
    },
    {
      short: 'Scan clash',
      chapter: 'problem',
      title: 'Analytical table scans choke transactional Cloud SQL',
      body: [
        'Analytics starts running 12-month cohort and margin queries over millions of order rows, straight on Cloud SQL.',
        'A row store keeps all columns of a row together, so a query that needs two columns still reads every whole row. Those pages fill the instance’s memory and push out the indexes Checkout needs. Its p99 climbs from 18 ms to 280 ms.',
      ],
      callout: { kind: 'warn', text: 'Never run heavy ad-hoc BI aggregations directly against your primary checkout database.' },
      changes: [
        '+ Why OLTP row stores choke on BI scans',
        '− Transactional baseline on Cloud SQL',
        '~ Cloud SQL at 96% CPU, its memory full of scanned rows',
        '~ Checkout p99 18 → 280',
      ],
      metrics: { oltpMs: { v: 280, tone: 'bad' }, slots: null, ingest: 'none', model: 'Cloud SQL instance' },
      scene: scene(
        {
          checkout: checkout(110, 128, { sub: '280 ms p99' }),
          analyst: analyst(110, 252, { sub: '12-mo full scan' }),
          sqlZone: zone(590, 190, 320, 224, 'Cloud SQL Instance', { tone: 'red', sub: '96% CPU · cache evicted' }),
          sql: cloudSql(590, 190, { tone: 'red', state: 'hot', load: 0.96, sub: 'row scans thrash RAM', tags: [tag('280 ms p99!', 'red')] }),
          clashPanel: panel(400, 410, 'Why OLTP row stores choke on BI scans', [
            '! a scan for two columns still reads every whole row',
            '! scanned pages push Checkout’s indexes out of memory',
          ], { w: 545 }),
        },
        {
          c2s: link('checkout', 'sql', { fromSide: 'r', toSide: 'l', toShift: -12, tone: 'red', label: 'slow write', mid: 0.48 }),
          a2s: link('analyst', 'sql', { fromSide: 'r', toSide: 'l', toShift: 12, tone: 'red', label: 'full table scan', mid: 0.48 }),
        },
        [
          { path: ['c2s'], kind: 'http', bounce: true, back: 'ack', rate: 0.5, speed: 70 },
          { path: ['a2s'], kind: 'fetch', rate: 2.5 },
        ],
      ),
    },
    {
      short: 'Decoupled',
      chapter: 'solution',
      title: 'BigQuery separates Capacitor storage from Dremel slots',
      body: [
        'Move the analytics to <span class="term">BigQuery</span> (<code>bigquery.googleapis.com</code>), Google Cloud’s serverless data warehouse: a database built for analysis, not transactions. A nightly export copies the orders into it. Analytics stops querying Cloud SQL, and Checkout is back at 18 ms.',
        'BigQuery keeps storage and compute apart. <span class="term">Capacitor</span> is its storage format: each column in its own compressed files on Colossus, Google’s distributed file system. <span class="term">Dremel</span> is the query engine. It runs each query on <span class="term">slots</span>, units of CPU and memory that hold no table data. In this example the query gets 64.',
      ],
      callout: { kind: 'insight', text: 'Storage and compute grow separately: you can keep years of orders and use slots only while a query runs.' },
      changes: [
        '+ BigQuery (bigquery.googleapis.com), Dremel Slots, Capacitor Storage & Decoupled storage and compute in BigQuery',
        '− Cloud SQL Instance & Why OLTP row stores choke on BI scans',
        '~ Checkout API and Cloud SQL back at 18 ms p99; a nightly export feeds BigQuery',
        '~ Checkout p99 280 → 18 · Query slots — → 64 slots · Ingest path none → nightly export · Billing / IAM Cloud SQL instance → storage + queries',
      ],
      metrics: { oltpMs: { v: 18, tone: 'good' }, slots: '64 slots', ingest: 'nightly export', model: 'storage + queries' },
      scene: scene(
        {
          checkout: checkout(110, 92, { sub: '18 ms restored' }),
          sql: cloudSql(648, 92, { sub: 'OLTP only · 18 ms p99' }),
          analyst: analyst(110, 266, { sub: 'SQL analytics' }),
          bqZone: zone(532, 262, 486, 168, 'BigQuery (bigquery.googleapis.com)', { tone: 'violet' }),
          dremel: box(394, 266, 'Dremel Slots', { icon: 'layers', tone: 'violet', sub: '64 slots, no data', tags: [tag('serverless SQL', 'green')] }),
          cap: capStore(668, 266, { tags: [tag('column files', 'teal')] }),
          decouplePanel: panel(400, 426, 'Decoupled storage and compute in BigQuery', [
            '+ Capacitor stores each column compressed on Colossus',
            '+ Dremel runs the query on slots; Cloud SQL is not touched',
          ], { w: 560 }),
        },
        {
          c2s: link('checkout', 'sql', { tone: 'blue', label: 'live OLTP' }),
          a2d: link('analyst', 'dremel', { tone: 'violet', label: 'SQL query' }),
          d2c: link('dremel', 'cap', { tone: 'teal', label: 'columns' }),
          exp: link('sql', 'cap', { fromSide: 'b', toSide: 't', fromShift: 30, toShift: 10, style: 'dashed', tone: 'slate', label: 'nightly export', labelAt: 0.3 }),
        },
        [
          { path: ['c2s'], kind: 'http', bounce: true, back: 'ack', rate: 0.9 },
          { path: ['a2d'], kind: 'fetch', rate: 0.7 },
          { path: ['d2c'], kind: 'fetch', bounce: true, back: 'ack', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Jupiter',
      chapter: 'technique',
      title: 'Dremel trees use Jupiter’s network and shuffle tier',
      body: [
        'Analytics runs a 12-month <code>GROUP BY</code>. Dremel turns it into an execution tree. Leaf slots read only the needed columns from Capacitor files, mixers combine partial results, and the root returns the answer. In this example that query gets 200 slots.',
        'Between stages, rows are regrouped by key in the <span class="term">shuffle tier</span>, memory outside the slots. It all travels over the <span class="term">Jupiter network</span>, Google’s petabit-scale data-centre network.',
      ],
      callout: { kind: 'tip', text: 'Shuffle memory is separate from the slots, so a large join does not depend on the memory or disk of any one worker.' },
      changes: [
        '+ BigQuery Execution zone, Dremel Root, Mixers + Shuffle, Leaf Slots, Capacitor & Dremel tree & Jupiter shuffle tier',
        '− Checkout API, Cloud SQL, BigQuery (bigquery.googleapis.com), Dremel Slots, Capacitor Storage & Decoupled storage and compute in BigQuery',
        '~ Query slots 64 slots → 200 slots',
      ],
      metrics: { oltpMs: 18, slots: '200 slots', ingest: 'nightly export', model: 'storage + queries' },
      scene: scene(
        {
          analyst: analyst(76, 186, { sub: 'SQL GROUP BY' }),
          bqZone: zone(485, 186, 590, 242, 'BigQuery Execution (bigquery.googleapis.com)', { tone: 'violet', sub: 'Jupiter network' }),
          root: box(286, 124, 'Dremel Root', { icon: 'controller', tone: 'violet', sub: 'plans, returns result' }),
          shuffle: box(286, 248, 'Mixers + Shuffle', { icon: 'split', tone: 'blue', sub: 'in-memory shuffle tier', tags: [tag('memory outside slots', 'blue')] }),
          leaves: box(502, 186, 'Leaf Slots', { icon: 'layers', tone: 'violet', sub: '200 parallel slots' }),
          cap: capStore(696, 186, { label: 'Capacitor', sub: 'Colossus blocks' }),
          treePanel: panel(400, 412, 'Dremel tree & Jupiter shuffle tier', [
            '+ Leaf slots read only the needed Capacitor columns',
            '+ Shuffle regroups rows by key in memory outside the slots',
          ], { w: 565 }),
        },
        {
          a2r: link('analyst', 'root', { fromSide: 'r', toSide: 'l', tone: 'violet', label: 'SQL', mid: 0.42 }),
          r2l: link('root', 'leaves', { fromSide: 'r', toSide: 'l', toShift: -12, tone: 'violet', label: 'plan', mid: 0.45 }),
          c2l: link('cap', 'leaves', { fromSide: 'l', toSide: 'r', tone: 'teal', label: 'cols' }),
          l2s: link('leaves', 'shuffle', { fromSide: 'l', toSide: 'r', fromShift: 12, tone: 'blue', label: 'rows', mid: 0.5 }),
          s2r: link('shuffle', 'root', { fromSide: 't', toSide: 'b', tone: 'violet', label: 'agg' }),
        },
        [
          { path: ['a2r'], kind: 'fetch', rate: 0.7 },
          { path: ['c2l'], kind: 'fetch', rate: 0.9 },
          { path: ['l2s', 's2r'], kind: 'ack', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Ingest trap',
      chapter: 'problem',
      title: 'Tiny loads hit a daily quota and legacy streaming can duplicate rows',
      body: [
        'Analytics now wants each order in BigQuery seconds after payment, not after the nightly export.',
        'First try: a <span class="term">load job</span> (a batch job that copies a file into a table) with one small CSV every 10 seconds. That is 8,640 jobs a day. A table allows only 1,500 load jobs a day, and BigQuery paces that allowance, so these loads are refused.',
        'Second try: REST streaming with the old <code>tabledata.insertAll</code> method. The US price is $0.01 per 200 MiB. Its duplicate removal is best effort, so a retry can store a row twice.',
      ],
      callout: { kind: 'warn', text: 'Load jobs on the shared slot pool are free, and they suit large files a few times a day. They are the wrong tool for a trickle of tiny files. A reservation assignment drops the free pool.' },
      changes: [
        '+ Checkout API, CSV Load Jobs, tabledata.insertAll, Capacitor Storage & Why tiny loads and legacy streaming hurt',
        '− Analytics BI, BigQuery Execution zone, Dremel Root, Mixers + Shuffle, Leaf Slots, Capacitor & Dremel tree & Jupiter shuffle tier',
        '~ Ingest path nightly export → stale / costly · Billing / IAM storage + queries → insertAll fees',
      ],
      metrics: { oltpMs: 18, slots: '200 slots', ingest: { v: 'stale / costly', tone: 'warn' }, model: 'insertAll fees' },
      scene: scene(
        {
          checkout: checkout(96, 180, { sub: 'emits live orders' }),
          csvLoad: box(384, 114, 'CSV Load Jobs', { icon: 'file', tone: 'amber', sub: 'every 10 s = 8,640 a day', tags: [tag('limit: 1,500 a day', 'red')] }),
          legacyIns: box(384, 250, 'tabledata.insertAll', { icon: 'split', tone: 'amber', sub: 'legacy REST streaming', tags: [tag('$0.01 / 200 MiB + dups', 'amber')] }),
          cap: capStore(684, 180, { sub: 'late or duplicate rows' }),
          ingPanel: panel(400, 412, 'Why tiny loads and legacy streaming hurt', [
            '! 8,640 loads a day > 1,500 load jobs per table per day',
            '! insertAll: $0.01 per 200 MiB, best-effort dedup only',
          ], { w: 560 }),
        },
        {
          c2csv: link('checkout', 'csvLoad', { fromSide: 'r', toSide: 'l', fromShift: -12, tone: 'slate', label: 'CSV files', mid: 0.45 }),
          c2leg: link('checkout', 'legacyIns', { fromSide: 'r', toSide: 'l', fromShift: 12, tone: 'amber', label: 'REST rows', mid: 0.45 }),
          csv2cap: link('csvLoad', 'cap', { fromSide: 'r', toSide: 'l', toShift: -12, style: 'fail', label: 'over quota', mid: 0.55 }),
          leg2cap: link('legacyIns', 'cap', { fromSide: 'r', toSide: 'l', toShift: 12, tone: 'amber', label: 'dup risk', mid: 0.55 }),
        },
        [
          { path: ['c2csv'], kind: 'event', rate: 0.8 },
          { path: ['csv2cap'], kind: 'fail', rate: 0.8 },
          { path: ['c2leg', 'leg2cap'], pattern: ['event', 'event', 'dup'], rate: 1.0 },
        ],
      ),
    },
    {
      short: 'Write API',
      chapter: 'solution',
      title: 'The Storage Write API streams rows with exactly-once offsets',
      body: [
        'Switch to the <span class="term">Storage Write API</span> (gRPC), which streams rows in without a load job. The US price is $0.025 per GiB after the first 2 TiB each month on the billing account, about half the REST price.',
        'Checkout opens a committed stream and sends each batch with an offset, its position in the stream. BigQuery appends a batch only if its offset is the next one expected, so a retried batch is never stored twice: <span class="term">exactly-once</span> delivery. Rows can be queried once the write is acknowledged, here about 2 seconds after payment.',
      ],
      callout: { kind: 'tip', text: 'The API’s default stream needs no setup, but it is at-least-once: a retry can duplicate rows. Exactly-once needs a stream you create and offsets you send.' },
      changes: [
        '+ Storage Write API & BigQuery Storage Write API (gRPC streaming)',
        '− CSV Load Jobs, tabledata.insertAll & Why tiny loads and legacy streaming hurt',
        '~ Capacitor Storage receives fresh orders in ~2 s with zero duplicates',
        '~ Ingest path stale / costly → Write API ~2 s · Billing / IAM insertAll fees → ingest $0.025/GiB',
      ],
      metrics: { oltpMs: 18, slots: '200 slots', ingest: { v: 'Write API ~2 s', tone: 'good' }, model: 'ingest $0.025/GiB' },
      scene: scene(
        {
          checkout: checkout(96, 180, { sub: 'batches with offsets' }),
          writeApi: box(386, 180, 'Storage Write API', { icon: 'split', tone: 'teal', sub: 'gRPC · $0.025/GiB', tags: [tag('2 TiB/account free', 'green')] }),
          cap: capStore(684, 180, { sub: 'queryable in ~2 s', tags: [tag('exactly-once', 'green')] }),
          writePanel: panel(400, 412, 'BigQuery Storage Write API (gRPC streaming)', [
            '+ a batch is appended only at the next expected offset',
            '+ no daily job limit; $0.025 per GiB after 2 TiB a month',
          ], { w: 550 }),
        },
        {
          c2w: link('checkout', 'writeApi', { tone: 'teal', label: 'gRPC + offset' }),
          w2c: link('writeApi', 'cap', { tone: 'green', label: 'commit (~2 s)' }),
        },
        [
          { path: ['c2w'], kind: 'event', rate: 0.9 },
          { path: ['w2c'], kind: 'ack', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'On-Demand',
      chapter: 'tradeoff',
      title: 'On-Demand bills $6.25 per TiB scanned and shares up to 2,000 slots',
      body: [
        'Nobody picked a price plan, so this project uses <span class="term">On-Demand pricing</span>: you pay for the bytes each query reads. The US price is $6.25 per TiB. The first 1 TiB each month is free for the billing account. Queries in the project share up to 2,000 slots.',
        'There is nothing to size, which suits irregular queries. Past that free TiB, a query that reads 400 GiB costs about $2.44, and busy dashboards compete for the same slots.',
      ],
      callout: { kind: 'warn', text: 'On-Demand bills the bytes of every column a query reads, even when the result is five summary rows.' },
      changes: [
        '+ Analytics BI, On-Demand Shared Pool zone, Shared Dremel Slots & On-Demand pricing trade-offs',
        '− Checkout API, Storage Write API & BigQuery Storage Write API (gRPC streaming)',
        '~ Query slots 200 slots → shared ≤ 2,000 · Billing / IAM ingest $0.025/GiB → $6.25/TiB',
      ],
      metrics: { oltpMs: 18, slots: { v: 'shared ≤ 2,000', tone: 'warn' }, ingest: 'Write API ~2 s', model: '$6.25/TiB' },
      scene: scene(
        {
          analyst: analyst(96, 180, { sub: 'ad-hoc + BI queries' }),
          odPool: zone(418, 180, 304, 200, 'On-Demand Shared Pool', { tone: 'amber', sub: 'up to 2,000 slots' }),
          slots: box(418, 186, 'Shared Dremel Slots', { icon: 'layers', tone: 'amber', sub: '$6.25/TiB scanned', tags: [tag('1 TiB/account free', 'green')] }),
          cap: capStore(696, 180, { sub: 'billed per byte read' }),
          odPanel: panel(400, 412, 'On-Demand pricing trade-offs', [
            '+ nothing to size: pay $6.25 per TiB scanned',
            '! all queries share ≤ 2,000 slots; the bill follows scans',
          ], { w: 550 }),
        },
        {
          a2s: link('analyst', 'slots', { tone: 'amber', label: 'ad-hoc SQL' }),
          s2c: link('slots', 'cap', { tone: 'amber', label: '$6.25/TiB' }),
        },
        [
          { path: ['a2s'], kind: 'fetch', rate: 0.9 },
          { path: ['s2c'], kind: 'metric', bounce: true, back: 'ack', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Editions',
      chapter: 'technique',
      title: 'BigQuery Editions autoscale slot reservations in 50-slot steps',
      body: [
        'For steady dashboards, pay for compute instead of scans. <span class="term">BigQuery Editions</span> (Standard, Enterprise or Enterprise Plus) bill per slot-hour, whatever the queries read.',
        'A <span class="term">slot reservation</span> sets slots aside for the projects you assign to it. With autoscaling from 0 to a maximum of 500, BigQuery adds slots in multiples of 50 as load arrives. It removes them when that load drops. Projects you leave out stay On-Demand.',
      ],
      callout: { kind: 'insight', text: 'The maximum caps the bill. The price: when all 500 slots are busy, queries wait instead of costing more. Size it from the slot usage you measured.' },
      changes: [
        '+ BigQuery Editions zone, Autoscaling Slots & Editions autoscaling slot reservations',
        '− On-Demand Shared Pool zone, Shared Dremel Slots & On-Demand pricing trade-offs',
        '~ Query slots shared ≤ 2,000 → 0→500 auto · Billing / IAM $6.25/TiB → slot-hours',
      ],
      metrics: { oltpMs: 18, slots: { v: '0→500 auto', tone: 'good' }, ingest: 'Write API ~2 s', model: 'slot-hours' },
      scene: scene(
        {
          analyst: analyst(96, 180, { sub: 'steady BI load' }),
          edZone: zone(416, 180, 276, 206, 'BigQuery Editions', { tone: 'violet', sub: 'slot-hour billing' }),
          res: box(416, 186, 'Autoscaling Slots', { icon: 'layers', tone: 'violet', sub: '0 → 500 (step: 50)', tags: [tag('predictable cap', 'green')] }),
          cap: capStore(684, 180, { sub: 'no per-TiB scan fee' }),
          edPanel: panel(400, 412, 'Editions autoscaling slot reservations', [
            '+ scales in multiples of 50 slots up to the max of 500',
            '> at the max, queries wait and the bill stops growing',
          ], { w: 555 }),
        },
        {
          a2r: link('analyst', 'res', { tone: 'violet', label: 'BI queries' }),
          r2c: link('res', 'cap', { tone: 'teal', label: 'columns' }),
        },
        [
          { path: ['a2r'], kind: 'fetch', rate: 0.9 },
          { path: ['r2c'], kind: 'fetch', bounce: true, back: 'ack', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'IAM split',
      chapter: 'technique',
      title: 'IAM grants running queries and reading tables separately',
      body: [
        'BigQuery checks two things for each query. May this principal run a job in this project? May it read every table the query names?',
        'Tables live in a <span class="term">dataset</span>, a named group of tables in a project. Analysts get <code>roles/bigquery.jobUser</code> on project <code>nimbus-analytics</code>, plus <code>roles/bigquery.dataViewer</code> on dataset <code>curated</code>. Checkout’s service account gets <code>roles/bigquery.dataEditor</code> on dataset <code>raw</code> only: streaming needs no job role.',
      ],
      callout: { kind: 'tip', text: 'The project where an analyst holds jobUser pays for the query. The tables may live in another project: the data roles alone decide what the query can read.' },
      changes: [
        '+ Checkout API, IAM Check, nimbus-analytics zone, Query Jobs, Dataset curated, Dataset raw & Splitting BigQuery compute and data roles',
        '− BigQuery Editions zone, Autoscaling Slots, Capacitor Storage & Editions autoscaling slot reservations',
        '~ Billing / IAM slot-hours → job + viewer',
      ],
      metrics: { oltpMs: 18, slots: '0→500 auto', ingest: 'Write API ~2 s', model: { v: 'job + viewer', tone: 'good' } },
      scene: iamScene(),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap',
      body: [
        `<ul class="takeaways">
          <li><b>BigQuery</b> (<code>bigquery.googleapis.com</code>) takes analytical scans off Cloud SQL. Its <b>Capacitor</b> columnar storage and its <b>Dremel</b> <b>slots</b> are separate and grow separately.</li>
          <li>A Dremel query is a tree: leaf slots read columns and mixers combine results. A <b>shuffle tier</b> regroups rows in memory, over the <b>Jupiter network</b>.</li>
          <li>Stream fresh rows with the gRPC <b>Storage Write API</b>: a committed stream with offsets gives <b>exactly-once</b> delivery. Keep free shared-pool load jobs for large files.</li>
          <li><b>On-Demand pricing</b> bills $6.25 per TiB scanned and shares up to 2,000 slots. <b>BigQuery Editions</b> bill the slot-hours of an autoscaling reservation, up to a maximum you set.</li>
          <li>Running a query needs <code>roles/bigquery.jobUser</code> on a project. Reading or writing tables needs <code>roles/bigquery.dataViewer</code> or <code>roles/bigquery.dataEditor</code> on a dataset.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Partitioning, Clustering & Cost Control</b>. How to make a query read fewer bytes: fewer columns, partitions, clustering and query caps.' },
      metrics: { oltpMs: 18, slots: '0→500 auto', ingest: 'Write API ~2 s', model: { v: 'job + viewer', tone: 'good' } },
      scene: iamScene(),
    },
  ],
};
