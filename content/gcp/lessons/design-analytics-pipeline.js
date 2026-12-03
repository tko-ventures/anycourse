import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// The cast: Clickstream/Order sources on left, Pub/Sub & Dataflow in center, GCS/BigQuery/Vertex AI/Security on right.
const eventsIn = (x = 92, y = 180, o = {}) => box(x, y, 'Storefront App', { icon: 'cart', tone: 'orange', ...o });
const pubsub = (x = 276, y = 180, o = {}) => box(x, y, 'Pub/Sub Ingestion', { icon: 'layers', tone: 'green', ...o });
const bq = (x = 678, y = 236, o = {}) => box(x, y, 'BigQuery', { icon: 'chart', tone: 'violet', ...o });

const securedScene = () => scene(
  {
    ext: box(86, 180, 'External Token', { icon: 'key', tone: 'red', sub: 'outside' }),
    perim: zone(540, 176, 508, 260, 'VPC-SC Perimeter', { tone: 'amber', sub: 'restricted.googleapis.com' }),
    ps: pubsub(358, 122, { label: 'Pub/Sub', sub: 'stream buffer' }),
    df: box(358, 242, 'Dataflow SE', { icon: 'split', tone: 'teal', sub: 'win + side DLQ' }),
    gcs: box(534, 122, 'GCS Lake', { icon: 'disk', tone: 'teal', sub: '30-90-365 d' }),
    bq: bq(534, 242, { sub: 'part + BQML' }),
    vtx: box(710, 180, 'Vertex AI', { icon: 'zap', tone: 'green', sub: 'Feature Store + EP', tags: [tag('perimeter ok', 'green')] }),
    endPanel: panel(400, 418, 'End-to-end secured analytics pipeline', [
      '+ roles/accesscontextmanager.policyAdmin manages the perimeter',
      '+ restricted.googleapis.com (199.36.153.4/30) blocks non-VPC-SC APIs',
    ], { w: 625 }),
  },
  {
    e2p: link('ext', 'perim', { style: 'fail', label: '403', labelAt: 0.74 }),
    p2d: link('ps', 'df', { fromSide: 'b', toSide: 't', tone: 'green', label: 'stream' }),
    d2g: link('df', 'gcs', { fromSide: 'r', toSide: 'l', mid: 0.45, tone: 'teal', label: 'lake' }),
    d2b: link('df', 'bq', { fromSide: 'r', toSide: 'l', tone: 'violet', label: 'Write' }),
    b2v: link('bq', 'vtx', { fromSide: 'r', toSide: 'l', mid: 0.45, tone: 'green', label: 'ML' }),
  },
  [
    { path: ['e2p'], kind: 'fail', rate: 0.8 },
    { path: ['p2d', 'd2b', 'b2v'], kind: 'ack', rate: 0.9 },
    { path: ['p2d', 'd2g'], kind: 'event', rate: 0.7 },
  ],
);

export default {
  id: 'design-analytics-pipeline',
  title: 'Design a Real-Time Analytics Pipeline',
  summary: 'Stream Pub/Sub events via Dataflow into Cloud Storage, partitioned BigQuery, Vertex AI, and VPC-SC.',
  minutes: 11,
  level: 'advanced',
  metrics: [
    { key: 'fresh', label: 'Freshness' },
    { key: 'dropped', label: 'Dropped msgs', better: 'lower' },
    { key: 'cost', label: 'Daily $' },
  ],
  legend: [
    ['event', 'click / event'],
    ['ack', 'sink write'],
    ['fetch', 'SQL / feature'],
    ['token', 'IAM / VIP'],
    ['denied', 'skew / risk'],
    ['fail', 'DLQ / blocked'],
  ],
  goals: [
    { text: 'Why late mobile clicks, bad JSON, and full scans break naive analytics', step: 2 },
    { text: 'How Pub/Sub buffers streams while Dataflow skips subscription DLTs and backoff', step: 3 },
    { text: 'How Dataflow Streaming Engine processes event-time windows with watermarks and lateness', step: 4 },
    { text: 'How side outputs quarantine malformed events into a dead-letter bucket without crashes', step: 5 },
    { text: 'How lifecycle data lakes and partitioned BigQuery tables slash daily scan bills', step: 6 },
    { text: 'How VPC Service Controls wrap BigQuery, GCS, and Vertex AI in a perimeter', step: 9 },
  ],
  quiz: [
    {
      q: 'Mobile shoppers tap products offline at 10:55 and reconnect at 11:08. Which Dataflow setup counts those clicks in the 10:00 hour?',
      options: [
        'Use event-time windows on default Pub/Sub timestamps with 30-minute allowed lateness',
        'Read event timestamps from a message attribute and set 30-minute allowed lateness',
        'Enable Pub/Sub message ordering and group clicks by worker processing time',
      ],
      answer: 1,
      why: 'By default Dataflow uses Pub/Sub publish time (11:08), not when the shopper tapped. Pass the tap time via <code>withTimestampAttribute</code> or <code>timestamp_attribute</code>. Allowed lateness defaults to 0, so set it or those clicks are dropped once the watermark passes the hour.',
    },
    {
      q: 'A buggy app sends malformed JSON into a streaming Dataflow job, causing the parse transform to throw. What stops crash loops without dropping data?',
      options: [
        'Catch parse errors in a Beam ParDo and emit bad records to a tagged side output',
        'Attach a Pub/Sub dead-letter topic with max-delivery-attempts=5 and backoff',
        'Enable Streaming Engine so Dataflow drops any failing bundle after four retries',
      ],
      answer: 0,
      why: 'Streaming Dataflow retries failing bundles indefinitely and does not nack on transform exceptions, so Google advises against Pub/Sub dead-letter topics with Dataflow (and four retries applies only to batch jobs). Route bad JSON via a <b>ParDo</b> side output to a Cloud Storage dead-letter bucket.',
    },
    {
      q: 'Dataflow writes raw JSON logs straight into a Nearline bucket (30-day minimum) instead of Standard, and a cleanup job deletes files at day 10. What happens?',
      options: [
        'Cloud Storage rejects the delete call until the 30-day minimum elapses',
        'Cloud Storage prorates storage and bills only the 10 days stored',
        'Deleting at day 10 incurs an early-deletion charge for 20 remaining days',
      ],
      answer: 2,
      why: 'Nearline enforces a 30-day minimum, Coldline 90 days, and Archive 365 days; deleting early bills the remaining days. Use Standard for short-lived logs, or <b>Autoclass</b> (for objects ≥ 128 KiB) when retention is unpredictable.',
    },
    {
      q: 'A 4,000 GiB BigQuery table is partitioned by <code>DATE(event_ts)</code> with <code>require_partition_filter = true</code> and clustered by <code>country, user_id</code>. What does an unfiltered query do?',
      options: [
        'BigQuery scans all partitions and bills up to maximum_bytes_billed',
        'BigQuery rejects the query at validation with zero bytes billed',
        'BigQuery scans only the newest 30 daily partitions by default',
      ],
      answer: 1,
      why: 'Setting <code>require_partition_filter = true</code> rejects any query lacking a usable filter on the partitioning column before execution starts, billing $0. BigQuery never picks a default date window automatically.',
    },
    {
      q: 'An attacker steals an OAuth token holding <code>roles/bigquery.dataViewer</code> and runs <code>bq cp</code> as a job in an external project, where the attacker granted that identity <code>roles/bigquery.jobUser</code>. What blocks it?',
      options: [
        'VPC ingress firewall rules blocking port 22 on Dataflow worker subnets',
        'Pointing internal VPC Cloud DNS to private.googleapis.com (199.36.153.8/30)',
        'A VPC Service Controls perimeter around the project (paired with restricted VIP)',
      ],
      answer: 2,
      why: 'VPC firewalls inspect VM subnets only, and <code>private.googleapis.com</code> does not stop an external stolen token. A <b>VPC Service Controls</b> perimeter enforces an API boundary that blocks cross-project copies with 403, paired internally with <code>restricted.googleapis.com</code> (<code>199.36.153.4/30</code>).',
    },
  ],
  steps: [
    {
      short: 'Nightly ETL',
      chapter: 'setup',
      title: 'Legacy nightly batch loads lag 24 hours behind shoppers',
      body: [
        'Nimbus Shop lands nightly JSON batches in Cloud Storage and loads them once daily into <code>orders_v1</code>, a 4,000 GiB unpartitioned BigQuery table.',
        'Past the free monthly TiB, On-Demand is $6.25 per TiB in the US. In this example, twenty scans at about $24 each cost roughly $480/day, and teams still wait 24 hours.',
      ],
      callout: { kind: 'tip', text: 'Batch loads fit static nightly reports, yet live fraud checks and flash-sale dashboards demand streaming ingestion.' },
      metrics: { fresh: '24 h', dropped: 0, cost: '$480' },
      scene: scene(
        {
          src: eventsIn(96, 180, { sub: 'nightly JSON' }),
          lake: box(382, 180, 'GCS Raw Dump', { icon: 'disk', tone: 'teal', sub: '24 h batch files' }),
          bq: bq(678, 180, { sub: 'orders_v1 · not partitioned', tags: [tag('$480/day scans', 'amber')] }),
          basePanel: panel(400, 412, 'Legacy nightly batch baseline', [
            '> 24-hour lag behind live storefront clicks and orders',
            '> 20 scans x about $24 (free TiB used) ~ $480/day',
          ], { w: 590 }),
        },
        {
          s2l: link('src', 'lake', { tone: 'teal', label: 'nightly upload' }),
          l2b: link('lake', 'bq', { tone: 'violet', label: 'batch load' }),
        },
        [
          { path: ['s2l'], kind: 'event', rate: 0.6 },
          { path: ['l2b'], kind: 'ack', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'Bad stream',
      chapter: 'problem',
      title: 'Late mobile clicks, malformed JSON, and full scans break naive streams',
      body: [
        'A naive streaming script stalls when a buggy mobile release emits malformed JSON, dropping 14 events in this example.',
        'Grouped by processing time, late subway clicks land in the wrong hour. They are not dropped. Unpruned dashboards cost $620/day in this example.',
      ],
      callout: { kind: 'warn', text: 'Streaming pipelines break silently on skewed timestamps and unhandled parse errors unless designed for both.' },
      changes: [
        '+ Naive Stream Job and Why naive streaming pipelines fail panel',
        '− GCS Raw Dump and Legacy nightly batch baseline panel',
        '~ BigQuery sees $620/day unpartitioned dashboard scan spikes',
        '~ Freshness 24 h → stalled! · Dropped msgs 0 → 14 · Daily $ $480 → $620',
      ],
      metrics: { fresh: { v: 'stalled!', tone: 'bad' }, dropped: { v: 14, tone: 'bad' }, cost: { v: '$620', tone: 'bad' } },
      scene: scene(
        {
          src: eventsIn(92, 180, { sub: 'burst + bad JSON' }),
          naive: box(406, 180, 'Naive Stream Job', { icon: 'truck', tone: 'red', state: 'hot', load: 0.96, sub: 'crash loop · proc time', tags: [tag('14 msgs dropped!', 'red')] }),
          bq: bq(688, 180, { tone: 'red', sub: 'SELECT * dashboards', tags: [tag('$620/day!', 'red')] }),
          failPanel: panel(400, 412, 'Why naive streaming pipelines fail', [
            '! malformed JSON crashes transform -> retry storm + drops',
            '! processing time skews offline mobile clicks; no scan caps',
          ], { w: 580 }),
        },
        {
          s2n: link('src', 'naive', { tone: 'red', label: 'late + bad JSON' }),
          n2b: link('naive', 'bq', { style: 'fail', label: 'crash loop' }),
        },
        [
          { path: ['s2n'], kind: 'denied', rate: 1.4 },
          { path: ['n2b'], kind: 'fail', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Pub/Sub in',
      chapter: 'solution',
      title: 'Pub/Sub buffers streams; Dataflow skips DLTs and backoff',
      body: [
        'Ingest clicks and orders into <b>Pub/Sub</b> (<code>pubsub.googleapis.com</code>). It buffers bursts for the 7-day default unacked retention, and delivery is at-least-once.',
        'Ending crash loops cuts the bill to $540 in this example, but unpartitioned scans remain. Dataflow skips subscription backoff, DLTs, and ordering. Service subscribers can still use those.',
      ],
      callout: { kind: 'tip', text: 'Google warns against Pub/Sub DLTs, backoff, or ordering keys with Dataflow. An ordering key does nothing unless the subscription is created with <code>--enable-message-ordering</code>, and that key stays in one region.' },
      changes: [
        '+ Pub/Sub Ingestion, Stream Subscribers and Global Pub/Sub ingestion buffer panel',
        '− Naive Stream Job, BigQuery and Why naive streaming pipelines fail panel',
        '~ Freshness stalled! → buffered · Dropped msgs 14 → 0 · Daily $ $620 → $540',
      ],
      metrics: { fresh: 'buffered', dropped: { v: 0, tone: 'good' }, cost: '$540' },
      scene: scene(
        {
          src: eventsIn(92, 180, { sub: 'global click + order' }),
          ps: pubsub(388, 180, { sub: 'pubsub.googleapis.com', tags: [tag('7 d retention · decoupled', 'green')] }),
          buf: box(678, 180, 'Stream Subscribers', { icon: 'split', tone: 'teal', sub: 'Dataflow + service subs' }),
          psPanel: panel(400, 418, 'Global Pub/Sub ingestion buffer', [
            '+ 7-day default unacked retention absorbs traffic spikes',
            '+ Dataflow sub : immediate retry (no DLT, backoff, or ordering)',
            '# service subs : DLT after 5 attempts (1 delivery + 4)',
          ], { w: 605 }),
        },
        {
          s2p: link('src', 'ps', { tone: 'green', label: 'publish' }),
          p2b: link('ps', 'buf', { tone: 'teal', label: 'pull stream' }),
        },
        [
          { path: ['s2p', 'p2b'], kind: 'event', rate: 1.0 },
        ],
      ),
    },
    {
      short: 'Dataflow SE',
      chapter: 'solution',
      title: 'Dataflow Streaming Engine groups event-time windows with watermarks',
      body: [
        'Run Apache Beam on Dataflow (<code>dataflow.googleapis.com</code>, worker SA with <code>roles/dataflow.worker</code>). <b>Streaming Engine</b> moves state and shuffle storage into the backend, and it is the default in Python and Go.',
        'Name <code>event_ts</code> with <code>withTimestampAttribute</code> or <code>timestamp_attribute</code>. The default stamp is publish time. <b>Allowed lateness</b> defaults to 0, so set 30 minutes or late clicks are dropped.',
      ],
      callout: { kind: 'insight', text: 'In this example the ~2 s row lag is not the <b>watermark</b> or processing time.' },
      changes: [
        '+ Dataflow Job zone, Beam Workers, Streaming Engine, BigQuery and Event-time windowing on Streaming Engine panel',
        '− Stream Subscribers and Global Pub/Sub ingestion buffer panel',
        '~ Storefront App becomes Mobile + Web · Pub/Sub Ingestion becomes Pub/Sub',
        '~ Freshness buffered → ~2 s',
      ],
      metrics: { fresh: { v: '~2 s', tone: 'good' }, dropped: 0, cost: '$540' },
      scene: scene(
        {
          src: eventsIn(72, 180, { label: 'Mobile + Web', sub: 'event_ts attr' }),
          ps: pubsub(242, 180, { label: 'Pub/Sub', sub: 'stream' }),
          dfZone: zone(472, 180, 270, 240, 'Dataflow Job', { tone: 'teal', sub: 'roles/dataflow.worker' }),
          workers: box(472, 128, 'Beam Workers', { icon: 'truck', tone: 'teal', sub: 'compute · fixed/sliding' }),
          state: box(472, 242, 'Streaming Engine', { icon: 'clock', tone: 'blue', sub: 'state + shuffle · +30 m', tags: [tag('backend offload', 'green')] }),
          bq: bq(716, 180, { sub: 'Storage Write API' }),
          dfPanel: panel(400, 412, 'Event-time windowing on Streaming Engine', [
            '+ event_ts attribute, not the Pub/Sub publish time',
            '+ lateness defaults to 0; set 30m or late clicks drop',
          ], { w: 590 }),
        },
        {
          s2p: link('src', 'ps', { label: 'raw' }),
          p2w: link('ps', 'workers', { fromSide: 'r', toSide: 'l', tone: 'green', label: 'in', mid: 0.35, labelAt: 0.7 }),
          w2s: link('workers', 'state', { fromSide: 'b', toSide: 't', heads: 'both', tone: 'blue', label: 'state' }),
          w2b: link('workers', 'bq', { fromSide: 'r', toSide: 'l', tone: 'violet', label: 'Write', mid: 0.50, labelAt: 0.50 }),
        },
        [
          { path: ['s2p', 'p2w'], kind: 'event', rate: 0.9 },
          { path: ['w2b'], kind: 'ack', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Side DLQ',
      chapter: 'technique',
      title: 'Side outputs isolate malformed JSON into a DLQ without crashes',
      body: [
        'Streaming Dataflow retries failing bundles indefinitely and does not nack to Pub/Sub dead-letter topics on code errors.',
        'Wrap JSON parsing inside a Beam <b>ParDo</b> and route failures through a tagged <b>side output</b> to a Cloud Storage dead-letter bucket.',
      ],
      callout: { kind: 'tip', text: 'Healthy clicks stream straight into BigQuery while malformed payloads wait in Cloud Storage for inspection and replay.' },
      changes: [
        '+ Beam ParDo Split, GCS DLQ Bucket and Side-output quarantine & replay panel',
        '− Mobile + Web, Dataflow Job zone, Beam Workers, Streaming Engine and Event-time windowing on Streaming Engine panel',
        '~ Pub/Sub becomes Pub/Sub Ingestion',
      ],
      metrics: { fresh: '~2 s', dropped: { v: 0, tone: 'good' }, cost: '$540' },
      scene: scene(
        {
          ps: pubsub(96, 180, { sub: 'valid + malformed' }),
          pardo: box(382, 180, 'Beam ParDo Split', { icon: 'split', tone: 'teal', sub: 'TupleTag main / DLQ', tags: [tag('0 crash loops', 'green')] }),
          bq: bq(678, 114, { sub: 'valid stream (~2 s)', tags: [tag('Storage Write API', 'green')] }),
          dlq: box(678, 248, 'GCS DLQ Bucket', { icon: 'alert', tone: 'amber', sub: 'malformed JSON archive', tags: [tag('0 dropped', 'green')] }),
          dlqPanel: panel(400, 412, 'Side-output quarantine & replay', [
            '+ main output : valid records stream to BigQuery',
            '+ side output : malformed JSON saved to Cloud Storage for replay',
          ], { w: 595 }),
        },
        {
          p2d: link('ps', 'pardo', { tone: 'green', label: 'events' }),
          d2b: link('pardo', 'bq', { fromSide: 'r', toSide: 'l', fromShift: -10, mid: 0.35, labelAt: 0.72, tone: 'green', label: 'valid' }),
          d2q: link('pardo', 'dlq', { fromSide: 'r', toSide: 'l', fromShift: 10, mid: 0.35, labelAt: 0.72, style: 'dashed', tone: 'amber', label: 'bad JSON' }),
        },
        [
          { path: ['p2d'], kind: 'event', rate: 0.9 },
          { path: ['d2b'], kind: 'ack', rate: 0.9 },
          { path: ['d2q'], kind: 'fail', rate: 0.5 },
        ],
      ),
    },
    {
      short: 'Dual sinks',
      chapter: 'technique',
      title: 'Lifecycle data lakes and partitioned BigQuery cut daily spend',
      body: [
        'Archive raw logs in Cloud Storage (<code>storage.googleapis.com</code>) via <b>Autoclass</b> (≥ 128 KiB) or tiers. Nearline has a 30-day minimum. Coldline has a 90-day minimum, and Archive has a 365-day minimum.',
        'In BigQuery (<code>bigquery.googleapis.com</code>), use <code>DATE</code> pruning, <code>require_partition_filter</code>, clustering (<code>country, user_id</code>; 4 max), and <code>maximum_bytes_billed</code> caps.',
      ],
      callout: { kind: 'insight', text: 'Autoclass skips early-deletion fees when reads vary. Byte caps reject runaway scans at $0.' },
      changes: [
        '+ Dataflow Beam, GCS Data Lake and Dual-sink storage & cost controls panel',
        '− Pub/Sub Ingestion, Beam ParDo Split, GCS DLQ Bucket and Side-output quarantine & replay panel',
        '~ BigQuery adds DATE partitioning, clustering and maximum_bytes_billed caps',
        '~ Daily $ $540 → $190 in this example',
      ],
      metrics: { fresh: '~2 s', dropped: 0, cost: { v: '$190', tone: 'good' } },
      scene: scene(
        {
          df: box(104, 180, 'Dataflow Beam', { icon: 'split', tone: 'teal', sub: 'dual-sink fan-out' }),
          gcs: box(622, 114, 'GCS Data Lake', { icon: 'disk', tone: 'teal', sub: 'Autoclass / 30-90-365 d', tags: [tag('cold raw archive', 'green')] }),
          bq: bq(622, 248, { sub: 'DATE + cluster (≤4 cols)', tags: [tag('maximum_bytes_billed', 'green')] }),
          sinkPanel: panel(400, 412, 'Dual-sink storage & cost controls', [
            '+ GCS Lake : Autoclass (≥128 KiB) or 30/90/365-day lifecycle',
            '+ BigQuery : require_partition_filter + cluster + byte caps',
          ], { w: 595 }),
        },
        {
          d2g: link('df', 'gcs', { fromSide: 'r', toSide: 'l', fromShift: -10, mid: 0.35, labelAt: 0.72, tone: 'teal', label: 'raw Parquet' }),
          d2b: link('df', 'bq', { fromSide: 'r', toSide: 'l', fromShift: 10, mid: 0.35, labelAt: 0.72, tone: 'violet', label: 'Write API' }),
        },
        [
          { path: ['d2g'], kind: 'event', rate: 0.7 },
          { path: ['d2b'], kind: 'ack', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'ML + Store',
      chapter: 'solution',
      title: 'BigQuery ML and Vertex AI serve batch and real-time fraud scores',
      body: [
        'Train churn models inside BigQuery via <b>BigQuery ML</b> SQL with zero export. For live fraud, about 32 ms total in this example, BigQuery is the offline <b>FeatureGroup</b> and syncs <b>FeatureViews</b> into Bigtable.',
        'Checkout calls <code>FetchFeatureValues</code>, then queries a <b>Vertex AI</b> Endpoint (<code>aiplatform.googleapis.com</code>, <code>roles/aiplatform.user</code>).',
      ],
      callout: { kind: 'tip', text: 'Checkout fetches features, then predicts. Feature Store does not push them to the endpoint.' },
      changes: [
        '+ BigQuery ML, Feature Online Store, Checkout API, Vertex Endpoint and Batch + real-time ML serving panel',
        '− GCS Data Lake and Dual-sink storage & cost controls panel',
        '~ Dataflow Beam streams aggregates to BigQuery offline FeatureGroup',
      ],
      metrics: { fresh: '~2 s', dropped: 0, cost: '$190' },
      scene: scene(
        {
          df: box(114, 104, 'Dataflow Beam', { icon: 'split', tone: 'teal', sub: 'streams aggregates' }),
          bq: bq(408, 104, { sub: 'offline FeatureGroup' }),
          bqml: box(688, 104, 'BigQuery ML', { icon: 'chart', tone: 'violet', sub: 'CREATE MODEL SQL', tags: [tag('batch churn', 'green')] }),
          fs: box(114, 248, 'Feature Online Store', { icon: 'layers', tone: 'blue', sub: 'Bigtable · FeatureView' }),
          chk: box(408, 248, 'Checkout API', { icon: 'service', tone: 'blue', sub: 'fetches + predicts' }),
          ep: box(688, 248, 'Vertex Endpoint', { icon: 'zap', tone: 'green', sub: 'fraud score', tags: [tag('aiplatform API', 'green')] }),
          mlPanel: panel(400, 412, 'Batch + real-time ML serving', [
            '+ BigQuery ML   : SQL training in place, zero export',
            '+ Checkout fetches, then predicts: ~32 ms total here',
          ], { w: 605 }),
        },
        {
          d2b: link('df', 'bq', { fromSide: 'r', toSide: 'l', tone: 'teal', label: 'Write API' }),
          b2m: link('bq', 'bqml', { fromSide: 'r', toSide: 'l', tone: 'violet', label: 'SQL train' }),
          b2f: link('bq', 'fs', { fromSide: 'b', toSide: 't', fromShift: -20, mid: 0.5, style: 'dashed', tone: 'teal', label: 'FeatureView sync', labelAt: 0.45 }),
          c2f: link('chk', 'fs', { fromSide: 'l', toSide: 'r', tone: 'blue', label: 'fetch features' }),
          c2e: link('chk', 'ep', { fromSide: 'r', toSide: 'l', tone: 'green', label: 'predict' }),
        },
        [
          { path: ['d2b'], kind: 'event', rate: 0.8 },
          { path: ['b2m'], kind: 'fetch', rate: 0.5 },
          { path: ['b2f'], kind: 'event', rate: 0.5 },
          { path: ['c2f'], kind: 'fetch', bounce: true, back: 'ack', rate: 0.8 },
          { path: ['c2e'], kind: 'fetch', bounce: true, back: 'ack', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Exfil test',
      chapter: 'problem',
      title: 'Predict whether IAM stops a stolen token copying BigQuery PII',
      body: [
        'Clickstreams, PII tables, and GCS archives live in <code>nimbus-analytics</code>. Suppose an attacker steals an OAuth token holding <code>roles/bigquery.dataViewer</code>.',
        'The attacker owns <code>attacker-proj</code> and grants the stolen identity <code>roles/bigquery.jobUser</code> there. Using a job in <code>attacker-proj</code>, can VPC firewalls or IAM block copying BigQuery tables out via <code>bq cp</code>?',
      ],
      callout: { kind: 'warn', text: 'Predict first: IAM checks read access on nimbus-analytics, yet what stops outbound copies across projects?' },
      changes: [
        '+ Stolen Token, Public BigQuery API, attacker-proj and Credential exfiltration prediction panel',
        '− Dataflow Beam, BigQuery ML, Feature Online Store, Checkout API, Vertex Endpoint and Batch + real-time ML serving panel',
      ],
      metrics: { fresh: '~2 s', dropped: 0, cost: '$190' },
      scene: scene(
        {
          token: box(112, 180, 'Stolen Token', { icon: 'key', tone: 'red', sub: 'roles/bigquery.dataViewer' }),
          api: box(416, 114, 'Public BigQuery API', { icon: 'service', tone: 'red', sub: 'valid IAM token!' }),
          bq: bq(690, 114, { sub: 'customer PII tables' }),
          evil: box(690, 248, 'attacker-proj', { icon: 'box', tone: 'red', sub: 'external copy job', tags: [tag('predict block!', 'amber')] }),
          exfilPanel: panel(400, 412, 'Credential exfiltration prediction', [
            '! bq cp nimbus-analytics:curated.orders attacker-proj:leak.orders',
            '? VPC firewalls inspect VMs only; IAM allows valid read -> blocked?',
          ], { w: 625 }),
        },
        {
          t2a: link('token', 'api', { tone: 'red', label: 'OAuth token' }),
          a2b: link('api', 'bq', { tone: 'amber', label: 'read ok' }),
          a2e: link('api', 'evil', { fromSide: 'b', toSide: 'l', tone: 'red', label: 'copy out?' }),
        },
        [
          { path: ['t2a', 'a2b'], kind: 'token', rate: 0.7 },
          { path: ['t2a', 'a2e'], kind: 'denied', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Perimeter',
      chapter: 'solution',
      title: 'VPC Service Controls wrap BigQuery, GCS, and Vertex AI in a perimeter',
      body: [
        'Wrap Pub/Sub, Dataflow, GCS, BigQuery, and Vertex AI in a <b>VPC Service Controls</b> perimeter via <code>accesscontextmanager.googleapis.com</code>.',
        'Test in dry-run mode first, then pair with <code>restricted.googleapis.com</code> (<code>199.36.153.4/30</code>), blocking non-VPC-SC APIs unlike <code>private.googleapis.com</code>.',
      ],
      callout: { kind: 'insight', text: 'Dry-run mode audits violations without breaking traffic. Once enforced, stolen tokens and cross-project copies fail with 403.' },
      changes: [
        '+ External Token, VPC-SC Perimeter zone, Pub/Sub, Dataflow SE, GCS Lake, Vertex AI and End-to-end secured analytics pipeline panel',
        '− Stolen Token, Public BigQuery API, attacker-proj and Credential exfiltration prediction panel',
      ],
      metrics: { fresh: { v: '~2 s', tone: 'good' }, dropped: { v: 0, tone: 'good' }, cost: { v: '$190', tone: 'good' } },
      scene: securedScene(),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap',
      body: [
        `<ul class="takeaways">
          <li><b>Pub/Sub</b> is at-least-once (7 d retention). Keep backoff, DLTs, and ordering off Dataflow.</li>
          <li>Name <code>event_ts</code> for event time. A <b>watermark</b> is not processing time, and <b>allowed lateness</b> defaults to 0.</li>
          <li>Quarantine bad JSON via Beam <b>ParDo side outputs</b> into Cloud Storage without stalls.</li>
          <li>Use <b>Autoclass</b> (or 30/90/365 d tiers), BigQuery partition filters, clustering, and byte caps.</li>
          <li>Train with <b>BigQuery ML</b>, fetch online features, and guard PII inside <b>VPC-SC</b>.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Design a Multi-Team Landing Zone</b>. How a growing company isolates teams, networks, and deployments safely.' },
      metrics: { fresh: { v: '~2 s', tone: 'good' }, dropped: { v: 0, tone: 'good' }, cost: { v: '$190', tone: 'good' } },
      scene: securedScene(),
    },
  ],
};
