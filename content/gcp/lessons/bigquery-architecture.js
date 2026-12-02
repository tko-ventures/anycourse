import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// The cast: Checkout and Analytics on the left, Cloud SQL / BigQuery storage & slots on the right.
const checkout = (x = 110, y = 128, o = {}) => box(x, y, 'Checkout API', { icon: 'service', tone: 'blue', ...o });
const analyst = (x = 110, y = 252, o = {}) => box(x, y, 'Analytics BI', { icon: 'chart', tone: 'violet', ...o });
const cloudSql = (x = 590, y = 190, o = {}) => box(x, y, 'Cloud SQL', { icon: 'db', tone: 'violet', sub: 'orders OLTP', ...o });
const capStore = (x = 684, y = 180, o = {}) => box(x, y, 'Capacitor Storage', { icon: 'disk', tone: 'teal', sub: 'Colossus columnar', ...o });

export default {
  id: 'bigquery-architecture',
  title: 'BigQuery: Storage, Slots & Dremel',
  summary: 'Decouple Capacitor columnar storage from Dremel compute slots, stream with Storage Write API, and scope IAM.',
  minutes: 10,
  level: 'beginner',
  metrics: [
    { key: 'oltpMs', label: 'Checkout p99', unit: 'ms', better: 'lower' },
    { key: 'slots', label: 'Dremel slots' },
    { key: 'ingest', label: 'Ingest path' },
    { key: 'model', label: 'Billing / IAM' },
  ],
  legend: [
    ['http', 'OLTP transaction'],
    ['fetch', 'SQL query / scan'],
    ['event', 'streaming row'],
    ['token', 'IAM check'],
    ['metric', 'bytes billed'],
    ['ack', 'committed / ok'],
    ['denied', 'cost / stall'],
    ['fail', 'quota / rejected'],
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
      q: 'Analytics runs heavy 12-month revenue aggregations on Nimbus Shop’s transactional Cloud SQL database, pushing Checkout p99 latency to 280 ms. Why does moving historical analysis to BigQuery solve this?',
      options: [
        'BigQuery keeps all customer rows uncompressed in Checkout’s Cloud SQL memory buffer',
        'BigQuery decouples Capacitor columnar storage from serverless Dremel slots outside OLTP',
        'BigQuery disables ACID transactions on Cloud SQL whenever analysts run SQL queries',
      ],
      answer: 1,
      why: 'BigQuery runs analytical scans on its own distributed Dremel slots reading columnar Capacitor files on Colossus, leaving Cloud SQL free for transactional Checkout writes.',
    },
    {
      q: 'Checkout needs order events queryable inside BigQuery within seconds of payment without duplicate rows or hitting daily batch load quotas. Which ingestion path fits best?',
      options: [
        'Send one-row CSV load jobs every 10 seconds through the BigQuery batch loader',
        'Call legacy tabledata.insertAll REST inserts without client deduplication keys',
        'Stream committed records with explicit offsets over the gRPC Storage Write API',
      ],
      answer: 2,
      why: 'The Storage Write API uses high-throughput gRPC streams with exactly-once offset semantics and avoids daily per-table batch load limits and legacy insertAll overheads.',
    },
    {
      q: 'Nimbus Shop runs steady daily dashboards across 40 analysts and keeps hitting slot queuing and unpredictable On-Demand scan bills. Which change fixes both problems?',
      options: [
        'Adopt BigQuery Editions with an autoscaling slot reservation capped at max capacity',
        'Switch dashboards to legacy tabledata.insertAll so queries run on REST workers',
        'Grant every analyst project-wide basic Editor access to bypass shared slot quotas',
      ],
      answer: 0,
      why: 'BigQuery Editions charge per slot-hour rather than bytes scanned and scale reservations dynamically in 50-slot increments up to a predictable max slot ceiling.',
    },
    {
      q: 'Security wants data analyst Maya to query curated sales tables in <code>nimbus-analytics</code> without modifying or deleting raw order tables. Which IAM roles should she hold?',
      options: [
        'Bind roles/bigquery.dataEditor at the project level so every dataset is editable',
        'Bind roles/bigquery.jobUser on the project and dataViewer on curated datasets',
        'Bind roles/bigquery.dataViewer on the project without any job execution permissions',
      ],
      answer: 1,
      why: 'BigQuery separates compute from data: <code>roles/bigquery.jobUser</code> lets Maya submit query jobs in the project, while <code>roles/bigquery.dataViewer</code> limits reads strictly to curated datasets.',
    },
  ],
  steps: [
    {
      short: 'OLTP base',
      chapter: 'setup',
      title: 'Checkout writes live orders cleanly to Cloud SQL',
      body: [
        'Nimbus Shop stores live cart payments in Cloud SQL. Single-row inserts hit indexed tables and return in 18 ms.',
        'So far, Analytics only pulls a tiny nightly summary, leaving plenty of database memory and CPU headroom for shoppers.',
      ],
      callout: { kind: 'tip', text: 'Row-oriented OLTP engines excel at fast, indexed writes and point lookups on individual customer orders.' },
      metrics: { oltpMs: 18, slots: '0 (none)', ingest: 'OLTP only', model: 'Cloud SQL VM' },
      scene: scene(
        {
          checkout: checkout(110, 128, { sub: 'live orders' }),
          analyst: analyst(110, 252, { state: 'dim', sub: 'light daily report' }),
          sqlZone: zone(590, 190, 320, 224, 'Cloud SQL Instance', { tone: 'slate', sub: 'row-oriented VM' }),
          sql: cloudSql(590, 190, { sub: '18 ms p99 · row store', tags: [tag('OLTP healthy', 'green')] }),
          info: panel(400, 410, 'Transactional baseline on Cloud SQL', [
            '+ row-oriented storage optimizes single-order inserts',
            '> 18 ms Checkout p99 while BI runs light daily summaries',
          ], { w: 545 }),
        },
        {
          c2s: link('checkout', 'sql', { fromSide: 'r', toSide: 'l', toShift: -12, tone: 'blue', label: 'INSERT order', mid: 0.48 }),
          a2s: link('analyst', 'sql', { fromSide: 'r', toSide: 'l', toShift: 12, style: 'dashed', tone: 'slate', label: 'light report', mid: 0.48 }),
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
        'Analytics begins running 12-month cohort and margin queries across millions of historical order rows inside Cloud SQL.',
        'Because row storage lays every column together on disk, full scans pull wide records into memory. That evicts Checkout’s hot indexes and spikes p99 to 280 ms.',
      ],
      callout: { kind: 'warn', text: 'Never run heavy ad-hoc BI aggregations directly against your primary checkout database.' },
      changes: [
        '+ Why OLTP row stores choke on BI scans',
        '− Transactional baseline on Cloud SQL',
        '~ Cloud SQL hits 96% CPU and Checkout p99 spikes to 280 ms',
        '~ Checkout p99 18 → 280 · Dremel slots 0 (none) → 0 (1 VM) · Ingest path OLTP only → shared OLTP · Billing / IAM Cloud SQL VM → CPU choked!',
      ],
      metrics: { oltpMs: { v: 280, tone: 'bad' }, slots: '0 (1 VM)', ingest: 'shared OLTP', model: { v: 'CPU choked!', tone: 'bad' } },
      scene: scene(
        {
          checkout: checkout(110, 128, { sub: '280 ms stall!' }),
          analyst: analyst(110, 252, { sub: '12-mo full scan' }),
          sqlZone: zone(590, 190, 320, 224, 'Cloud SQL Instance', { tone: 'red', sub: '96% CPU · cache evicted' }),
          sql: cloudSql(590, 190, { tone: 'red', state: 'hot', load: 0.96, sub: 'row scans thrash RAM', tags: [tag('280 ms p99!', 'red')] }),
          clashPanel: panel(400, 410, 'Why OLTP row stores choke on BI scans', [
            '! scanning millions of rows reads every unused column',
            '! analytical pages evict Checkout hot indexes from RAM',
          ], { w: 545 }),
        },
        {
          c2s: link('checkout', 'sql', { fromSide: 'r', toSide: 'l', toShift: -12, tone: 'red', label: 'stalled write', mid: 0.48 }),
          a2s: link('analyst', 'sql', { fromSide: 'r', toSide: 'l', toShift: 12, tone: 'red', label: 'full table scan', mid: 0.48 }),
        },
        [
          { path: ['c2s'], kind: 'denied', rate: 0.8 },
          { path: ['a2s'], kind: 'denied', rate: 1.3 },
        ],
      ),
    },
    {
      short: 'Decoupled',
      chapter: 'solution',
      title: 'BigQuery separates Capacitor storage from Dremel slots',
      body: [
        'Offload analytics to <span class="term">BigQuery</span> (<code>bigquery.googleapis.com</code>), Google Cloud’s serverless analytical warehouse. Checkout drops straight back to 18 ms.',
        'BigQuery decouples <span class="term">Capacitor</span> (compressed columnar storage on Colossus) from <span class="term">Dremel</span> (its distributed SQL execution engine). Dremel runs queries using stateless virtual CPUs called <span class="term">slots</span>.',
      ],
      callout: { kind: 'insight', text: 'Because compute and storage scale independently, you store petabytes without paying for idle query VMs.' },
      changes: [
        '+ BigQuery (bigquery.googleapis.com), Dremel Slots, Capacitor Storage & Decoupled storage and compute in BigQuery',
        '− Cloud SQL Instance & Why OLTP row stores choke on BI scans',
        '~ Checkout API and Cloud SQL isolated at 18 ms p99',
        '~ Checkout p99 280 → 18 · Dremel slots 0 (1 VM) → 64 slots · Ingest path shared OLTP → batch export · Billing / IAM CPU choked! → decoupled',
      ],
      metrics: { oltpMs: { v: 18, tone: 'good' }, slots: { v: '64 slots', tone: 'good' }, ingest: 'batch export', model: 'decoupled' },
      scene: scene(
        {
          checkout: checkout(110, 92, { sub: '18 ms restored' }),
          sql: cloudSql(648, 92, { sub: 'OLTP isolated', tags: [tag('18 ms p99', 'green')] }),
          analyst: analyst(110, 252, { sub: 'SQL analytics' }),
          bqZone: zone(532, 248, 486, 168, 'BigQuery (bigquery.googleapis.com)', { tone: 'violet', sub: 'compute != storage' }),
          dremel: box(394, 252, 'Dremel Slots', { icon: 'layers', tone: 'violet', sub: '64 stateless slots', tags: [tag('serverless SQL', 'green')] }),
          cap: capStore(668, 252, { tags: [tag('columnar blocks', 'teal')] }),
          decouplePanel: panel(400, 418, 'Decoupled storage and compute in BigQuery', [
            '+ Capacitor stores each column compressed on Colossus',
            '+ Dremel spins up stateless slots without touching Cloud SQL',
          ], { w: 560 }),
        },
        {
          c2s: link('checkout', 'sql', { tone: 'blue', label: 'live OLTP' }),
          a2d: link('analyst', 'dremel', { tone: 'violet', label: 'SQL query' }),
          d2c: link('dremel', 'cap', { tone: 'teal', label: 'columns' }),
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
        'When Analytics runs a SQL <code>GROUP BY</code>, Dremel builds an execution tree: a root coordinates leaf slots scanning Capacitor blocks and mixers aggregating rows.',
        'Google’s petabit-scale <span class="term">Jupiter network</span> links storage to compute at local-disk speeds, while an independent <span class="term">shuffle tier</span> exchanges intermediate join keys in RAM.',
      ],
      callout: { kind: 'tip', text: 'In-memory shuffle nodes stay separate from query slots, keeping large distributed joins fast without spilling to worker disks.' },
      changes: [
        '+ BigQuery Execution zone, Dremel Root, Mixers + Shuffle, Leaf Slots, Capacitor & Dremel tree & Jupiter shuffle tier',
        '− Checkout API, Cloud SQL, BigQuery (bigquery.googleapis.com), Dremel Slots, Capacitor Storage & Decoupled storage and compute in BigQuery',
        '~ Dremel slots 64 slots → 200 slots · Billing / IAM decoupled → tree + shuffle',
      ],
      metrics: { oltpMs: 18, slots: '200 slots', ingest: 'batch export', model: 'tree + shuffle' },
      scene: scene(
        {
          analyst: analyst(76, 186, { sub: 'SQL GROUP BY' }),
          bqZone: zone(485, 186, 590, 242, 'BigQuery Execution (bigquery.googleapis.com)', { tone: 'violet', sub: 'Jupiter petabit fabric' }),
          root: box(286, 124, 'Dremel Root', { icon: 'controller', tone: 'violet', sub: 'plans query DAG' }),
          shuffle: box(286, 248, 'Mixers + Shuffle', { icon: 'split', tone: 'blue', sub: 'in-memory shuffle tier', tags: [tag('decoupled RAM', 'blue')] }),
          leaves: box(502, 186, 'Leaf Slots', { icon: 'layers', tone: 'violet', sub: '200 parallel slots' }),
          cap: capStore(696, 186, { label: 'Capacitor', sub: 'Colossus blocks' }),
          treePanel: panel(400, 412, 'Dremel tree & Jupiter shuffle tier', [
            '+ Leaf Slots read Capacitor columns over Jupiter petabit fabric',
            '+ Mixers exchange intermediate keys via decoupled shuffle RAM',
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
      title: 'Tiny CSV loads stall and legacy streaming inserts cost more',
      body: [
        'Analytics now wants fresh orders within seconds of checkout instead of waiting for nightly exports.',
        'Firing micro-batch CSV load jobs every minute hits daily per-table load quotas, while legacy <code>tabledata.insertAll</code> REST inserts incur extra fees and risk duplicates.',
      ],
      callout: { kind: 'warn', text: 'Save batch load jobs for large periodic files from Cloud Storage; avoid trickling thousands of tiny loads per day.' },
      changes: [
        '+ Checkout API, Micro-batch CSV, tabledata.insertAll, Capacitor Storage & Why micro-batch CSVs and legacy streaming hurt',
        '− Analytics BI, BigQuery Execution zone, Dremel Root, Mixers + Shuffle, Leaf Slots, Capacitor & Dremel tree & Jupiter shuffle tier',
        '~ Ingest path batch export → stale / costly · Billing / IAM tree + shuffle → insertAll fees',
      ],
      metrics: { oltpMs: 18, slots: '200 slots', ingest: { v: 'stale / costly', tone: 'warn' }, model: 'insertAll fees' },
      scene: scene(
        {
          checkout: checkout(96, 180, { sub: 'emits live orders' }),
          csvLoad: box(384, 114, 'Micro-batch CSV', { icon: 'file', tone: 'red', state: 'down', sub: 'hits daily load quota', tags: [tag('quota fail!', 'red')] }),
          legacyIns: box(384, 250, 'tabledata.insertAll', { icon: 'split', tone: 'red', sub: 'legacy REST streaming', tags: [tag('higher $ + dups', 'red')] }),
          cap: capStore(684, 180, { sub: 'delayed / duplicate rows' }),
          ingPanel: panel(400, 412, 'Why micro-batch CSVs and legacy streaming hurt', [
            '! tiny load jobs quickly exhaust daily table load limits',
            '! legacy insertAll charges extra and risks duplicate rows',
          ], { w: 560 }),
        },
        {
          c2csv: link('checkout', 'csvLoad', { fromSide: 'r', toSide: 'l', fromShift: -12, style: 'fail', label: '1-min CSV', mid: 0.45 }),
          c2leg: link('checkout', 'legacyIns', { fromSide: 'r', toSide: 'l', fromShift: 12, tone: 'red', label: 'REST rows', mid: 0.45 }),
          csv2cap: link('csvLoad', 'cap', { fromSide: 'r', toSide: 'l', toShift: -12, style: 'off', label: 'stalled', mid: 0.55 }),
          leg2cap: link('legacyIns', 'cap', { fromSide: 'r', toSide: 'l', toShift: 12, tone: 'red', label: 'dup risk', mid: 0.55 }),
        },
        [
          { path: ['c2csv'], kind: 'fail', rate: 0.8 },
          { path: ['c2leg', 'leg2cap'], kind: 'denied', rate: 1.0 },
        ],
      ),
    },
    {
      short: 'Write API',
      chapter: 'solution',
      title: 'The Storage Write API streams rows with exactly-once offsets',
      body: [
        'Switch streaming ingestion to the <span class="term">Storage Write API</span>, BigQuery’s high-throughput gRPC stream interface ($0.025 per GiB after 2 TiB free monthly).',
        'Committed streams track explicit client offsets to deliver <span class="term">exactly-once</span> writes directly into Capacitor-managed storage within roughly 2 seconds.',
      ],
      callout: { kind: 'tip', text: 'Batch loads from Cloud Storage stay free (using shared slots), while the Storage Write API replaces legacy streaming inserts.' },
      changes: [
        '+ Storage Write API & BigQuery Storage Write API (gRPC streaming)',
        '− Micro-batch CSV, tabledata.insertAll & Why micro-batch CSVs and legacy streaming hurt',
        '~ Capacitor Storage receives fresh orders in ~2 s with zero duplicates',
        '~ Ingest path stale / costly → Write API (~2 s) · Billing / IAM insertAll fees → $0.025/GiB',
      ],
      metrics: { oltpMs: 18, slots: '200 slots', ingest: { v: 'Write API (~2 s)', tone: 'good' }, model: '$0.025/GiB' },
      scene: scene(
        {
          checkout: checkout(96, 180, { sub: 'gRPC stream offsets' }),
          writeApi: box(386, 180, 'Storage Write API', { icon: 'split', tone: 'teal', sub: 'gRPC · $0.025/GiB', tags: [tag('2 TiB/mo free', 'green')] }),
          cap: capStore(684, 180, { sub: 'queryable in ~2 s', tags: [tag('exactly-once', 'green')] }),
          writePanel: panel(400, 412, 'BigQuery Storage Write API (gRPC streaming)', [
            '+ stream offsets enforce exactly-once row commits',
            '+ 2 TiB/month free, then $0.025/GiB into Capacitor',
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
      title: 'On-Demand bills $6.25/TiB scanned and shares 2,000 slots',
      body: [
        'BigQuery defaults to <span class="term">On-Demand pricing</span>: $6.25 per TiB scanned (first 1 TiB monthly free). Queries share a project pool of up to 2,000 concurrent slots.',
        'It needs zero capacity setup for irregular queries, yet heavy concurrent dashboards risk slot contention and unpredictable monthly scan bills.',
      ],
      callout: { kind: 'warn', text: 'Under On-Demand pricing, you pay for every byte read from Capacitor storage, even if a query only outputs five summary rows.' },
      changes: [
        '+ Analytics BI, On-Demand Shared Pool zone, Shared Dremel Slots & On-Demand pricing trade-offs',
        '− Checkout API, Storage Write API & BigQuery Storage Write API (gRPC streaming)',
        '~ Dremel slots 200 slots → shared <= 2k · Billing / IAM $0.025/GiB → $6.25/TiB scan',
      ],
      metrics: { oltpMs: 18, slots: { v: 'shared <= 2k', tone: 'warn' }, ingest: 'Write API (~2 s)', model: '$6.25/TiB scan' },
      scene: scene(
        {
          analyst: analyst(96, 180, { sub: 'ad-hoc + BI queries' }),
          odPool: zone(418, 180, 304, 200, 'On-Demand Shared Pool', { tone: 'amber', sub: 'up to 2,000 slots' }),
          slots: box(418, 186, 'Shared Dremel Slots', { icon: 'layers', tone: 'amber', sub: '$6.25/TiB scanned', tags: [tag('1 TiB/mo free', 'green')] }),
          cap: capStore(696, 180, { sub: 'billed per byte read' }),
          odPanel: panel(400, 412, 'On-Demand pricing trade-offs', [
            '+ zero capacity planning: pay $6.25/TiB scanned only',
            '! heavy teams share <= 2,000 slots & risk sudden bills',
          ], { w: 550 }),
        },
        {
          a2s: link('analyst', 'slots', { tone: 'amber', label: 'burst SQL' }),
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
        'For predictable high-concurrency BI, switch to <span class="term">BigQuery Editions</span> (Standard, Enterprise, or Enterprise Plus), billing per slot-hour instead of bytes scanned.',
        'Create an autoscaling <span class="term">slot reservation</span> (such as 0 baseline, 500 max slots): compute scales in 50-slot increments during morning traffic and scales down idle slots.',
      ],
      callout: { kind: 'insight', text: 'Editions let you pick a hard max slot ceiling for cost predictability while avoiding per-terabyte scan charges.' },
      changes: [
        '+ BigQuery Editions zone, Autoscaling Slots & Editions autoscaling slot reservations',
        '− On-Demand Shared Pool zone, Shared Dremel Slots & On-Demand pricing trade-offs',
        '~ Dremel slots shared <= 2k → 0→500 auto · Billing / IAM $6.25/TiB scan → slot-hour cap',
      ],
      metrics: { oltpMs: 18, slots: { v: '0→500 auto', tone: 'good' }, ingest: 'Write API (~2 s)', model: 'slot-hour cap' },
      scene: scene(
        {
          analyst: analyst(96, 180, { sub: 'steady BI load' }),
          edZone: zone(416, 180, 276, 206, 'BigQuery Editions', { tone: 'violet', sub: 'slot-hour billing' }),
          res: box(416, 186, 'Autoscaling Slots', { icon: 'layers', tone: 'violet', sub: '0 → 500 (step: 50)', tags: [tag('predictable cap', 'green')] }),
          cap: capStore(684, 180, { sub: 'no per-TiB scan fee' }),
          edPanel: panel(400, 412, 'Editions autoscaling slot reservations', [
            '+ scales in 50-slot steps up to your max ceiling',
            '+ predictable slot-hour spend without scan bill shock',
          ], { w: 555 }),
        },
        {
          a2r: link('analyst', 'res', { tone: 'violet', label: 'BI queries' }),
          r2c: link('res', 'cap', { tone: 'teal', label: 'slot-hour' }),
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
      title: 'IAM splits compute jobUser from dataset viewer and editor',
      body: [
        'BigQuery separates permission to run query jobs (compute) from permission to read or write tables (data).',
        'Grant analysts <code>roles/bigquery.jobUser</code> on the project plus <code>roles/bigquery.dataViewer</code> on curated datasets. Give the ingest service account <code>roles/bigquery.dataEditor</code> solely on its target raw dataset.',
      ],
      callout: { kind: 'tip', text: 'Putting compute billing in one project while keeping dataViewer scoped per dataset prevents analysts from altering raw tables.' },
      changes: [
        '+ Dataflow / Ingest, IAM Policy Split, Analytics Dataset zone, Query Jobs, Orders Tables & Splitting BigQuery compute and data roles',
        '− BigQuery Editions zone, Autoscaling Slots, Capacitor Storage & Editions autoscaling slot reservations',
        '~ Ingest path Write API (~2 s) → scoped writer · Billing / IAM slot-hour cap → job + viewer',
      ],
      metrics: { oltpMs: 18, slots: '0→500 auto', ingest: 'scoped writer', model: { v: 'job + viewer', tone: 'good' } },
      scene: scene(
        {
          analyst: analyst(98, 114, { sub: 'runs BI queries' }),
          writer: box(98, 250, 'Dataflow / Ingest', { icon: 'split', tone: 'teal', sub: 'Write API SA' }),
          iamGate: box(378, 182, 'IAM Policy Split', { icon: 'shield', tone: 'amber', sub: 'compute vs dataset' }),
          bqProj: zone(654, 182, 244, 250, 'Analytics Dataset', { tone: 'violet', sub: 'scoped IAM' }),
          slotsBox: box(654, 122, 'Query Jobs', { icon: 'layers', tone: 'violet', sub: 'roles/bigquery.jobUser' }),
          dataBox: box(654, 242, 'Orders Tables', { icon: 'disk', tone: 'teal', sub: 'viewer vs editor', tags: [tag('least privilege', 'green')] }),
          iamPanel: panel(400, 416, 'Splitting BigQuery compute and data roles', [
            '+ analysts  : bigquery.jobUser + dataset dataViewer',
            '+ ingest SA : dataset dataEditor on raw tables only',
            '! never grant project-wide dataEditor to BI users',
          ], { w: 560 }),
        },
        {
          a2i: link('analyst', 'iamGate', { fromSide: 'r', toSide: 'l', toShift: -12, tone: 'amber', label: 'job + view', mid: 0.45 }),
          w2i: link('writer', 'iamGate', { fromSide: 'r', toSide: 'l', toShift: 12, tone: 'amber', label: 'write rows', mid: 0.45 }),
          i2j: link('iamGate', 'slotsBox', { fromSide: 'r', toSide: 'l', fromShift: -12, tone: 'violet', label: 'jobUser', mid: 0.45 }),
          i2d: link('iamGate', 'dataBox', { fromSide: 'r', toSide: 'l', fromShift: 12, tone: 'teal', label: 'data role', mid: 0.45 }),
        },
        [
          { path: ['a2i', 'i2j'], kind: 'token', rate: 0.7 },
          { path: ['w2i', 'i2d'], kind: 'event', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap',
      body: [
        `<ul class="takeaways">
          <li><b>BigQuery</b> (<code>bigquery.googleapis.com</code>) isolates heavy BI from Cloud SQL by separating <b>Capacitor</b> columnar storage from <b>Dremel</b> <b>slots</b>.</li>
          <li>Dremel query trees read Colossus columns over the <b>Jupiter network</b> and exchange join keys in an independent <b>shuffle tier</b>.</li>
          <li>Stream fresh events with the gRPC <b>Storage Write API</b> for <b>exactly-once</b> ingestion instead of micro-batch CSV loads or legacy streaming inserts.</li>
          <li>Use <b>On-Demand pricing</b> ($6.25/TiB scanned) for spiky ad-hoc work, or <b>BigQuery Editions</b> autoscaling reservations for predictable high-concurrency spend.</li>
          <li>Split IAM permissions between compute (<code>roles/bigquery.jobUser</code>) and datasets (<code>roles/bigquery.dataViewer</code> vs <code>roles/bigquery.dataEditor</code>).</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Partitioning, Clustering & Cost Control</b>. Pruning scanned terabytes cleanly with partitions, clusters, and query caps.' },
      metrics: { oltpMs: 18, slots: '0→500 auto', ingest: 'scoped writer', model: { v: 'job + viewer', tone: 'good' } },
      scene: scene(
        {
          analyst: analyst(98, 114, { sub: 'runs BI queries' }),
          writer: box(98, 250, 'Dataflow / Ingest', { icon: 'split', tone: 'teal', sub: 'Write API SA' }),
          iamGate: box(378, 182, 'IAM Policy Split', { icon: 'shield', tone: 'amber', sub: 'compute vs dataset' }),
          bqProj: zone(654, 182, 244, 250, 'Analytics Dataset', { tone: 'violet', sub: 'scoped IAM' }),
          slotsBox: box(654, 122, 'Query Jobs', { icon: 'layers', tone: 'violet', sub: 'roles/bigquery.jobUser' }),
          dataBox: box(654, 242, 'Orders Tables', { icon: 'disk', tone: 'teal', sub: 'viewer vs editor', tags: [tag('least privilege', 'green')] }),
          iamPanel: panel(400, 416, 'Splitting BigQuery compute and data roles', [
            '+ analysts  : bigquery.jobUser + dataset dataViewer',
            '+ ingest SA : dataset dataEditor on raw tables only',
            '! never grant project-wide dataEditor to BI users',
          ], { w: 560 }),
        },
        {
          a2i: link('analyst', 'iamGate', { fromSide: 'r', toSide: 'l', toShift: -12, tone: 'amber', label: 'job + view', mid: 0.45 }),
          w2i: link('writer', 'iamGate', { fromSide: 'r', toSide: 'l', toShift: 12, tone: 'amber', label: 'write rows', mid: 0.45 }),
          i2j: link('iamGate', 'slotsBox', { fromSide: 'r', toSide: 'l', fromShift: -12, tone: 'violet', label: 'jobUser', mid: 0.45 }),
          i2d: link('iamGate', 'dataBox', { fromSide: 'r', toSide: 'l', fromShift: 12, tone: 'teal', label: 'data role', mid: 0.45 }),
        },
        [
          { path: ['a2i', 'i2j'], kind: 'token', rate: 0.7 },
          { path: ['w2i', 'i2d'], kind: 'event', rate: 0.8 },
        ],
      ),
    },
  ],
};
