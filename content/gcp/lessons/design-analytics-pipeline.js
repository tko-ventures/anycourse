import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// The cast: Clickstream/Order sources on left, Pub/Sub & Dataflow in center, GCS/BigQuery/Vertex AI/Security on right.
const eventsIn = (x = 92, y = 180, o = {}) => box(x, y, 'Storefront App', { icon: 'cart', tone: 'orange', ...o });
const pubsub = (x = 276, y = 180, o = {}) => box(x, y, 'Pub/Sub Ingestion', { icon: 'layers', tone: 'green', ...o });
const bq = (x = 678, y = 236, o = {}) => box(x, y, 'BigQuery', { icon: 'chart', tone: 'violet', ...o });

export default {
  id: 'design-analytics-pipeline',
  title: 'Design a Real-Time Analytics Pipeline',
  summary: 'Stream Pub/Sub events through Dataflow into a GCS lake, partitioned BigQuery, Vertex AI, and VPC-SC.',
  minutes: 11,
  level: 'advanced',
  metrics: [
    { key: 'fresh', label: 'Freshness' },
    { key: 'dropped', label: 'Dropped msgs', better: 'lower' },
    { key: 'cost', label: 'Daily $' },
  ],
  legend: [
    ['event', 'click / order event'],
    ['ack', 'clean sink write'],
    ['fetch', 'SQL / feature query'],
    ['token', 'VPC-SC / VIP check'],
    ['denied', 'skew / scan waste'],
    ['fail', 'DLQ / blocked exfil'],
  ],
  goals: [
    { text: 'Why late mobile clicks, bad JSON, and full scans break naive analytics', step: 2 },
    { text: 'How Pub/Sub ingests global streams with ordering keys and retry backoff', step: 3 },
    { text: 'How Dataflow Streaming Engine processes event-time windows with watermarks and lateness', step: 4 },
    { text: 'How side outputs quarantine malformed events into a dead-letter bucket without crashes', step: 5 },
    { text: 'How lifecycle data lakes and partitioned BigQuery tables slash daily scan bills', step: 6 },
    { text: 'How BigQuery ML and Vertex AI Feature Store connect to a VPC-SC perimeter', step: 9 },
  ],
  quiz: [
    {
      q: 'Mobile shoppers tap products in a tunnel at 10:55 and reconnect at 11:08. Which Dataflow configuration keeps hourly revenue metrics accurate?',
      options: [
        'Group by worker processing time and disable window watermarks',
        'Use event-time windows with watermarks and 30-minute allowed lateness',
        'Drop all delayed events silently after 10 seconds in Pub/Sub',
      ],
      answer: 1,
      why: 'Event-time windows group clicks by when the shopper acted, and allowed lateness holds window state open past the watermark so late reconnects update totals.',
    },
    {
      q: 'A pipeline sends raw JSON click logs to Cloud Storage, then transitions 30-day objects to Nearline and 90-day objects to Coldline. What happens if a job deletes files at day 10?',
      options: [
        'Cloud Storage waives storage charges for objects under 30 days',
        'Autoclass blocks all file deletions until day 365 passes',
        'Deleting early in Nearline bills the remaining 20-day minimum',
      ],
      answer: 2,
      why: 'Nearline enforces a 30-day minimum, Coldline a 90-day minimum, and Archive a 365-day minimum. Use Autoclass when retention windows are unpredictable.',
    },
    {
      q: 'A 4 TB BigQuery table is partitioned by <code>DATE(event_ts)</code> with <code>require_partition_filter = true</code> and clustered by <code>country, user_id</code>. What does an unfiltered query do?',
      options: [
        'BigQuery rejects it at validation with zero bytes billed',
        'BigQuery scans the last 7 days by default under On-Demand',
        'Dremel skips clustering metadata and scans every column twice',
      ],
      answer: 0,
      why: 'Setting <code>require_partition_filter = true</code> blocks any query missing a partition filter before execution starts, preventing accidental full-table scan bills.',
    },
    {
      q: 'An attacker steals a valid OAuth token with <code>roles/bigquery.dataViewer</code> and tries exporting PII to an external project. What blocks the copy?',
      options: [
        'A VPC ingress firewall rule blocking TCP port 22 on Dataflow workers',
        'Raising Dataflow Streaming Engine max workers to handle extra traffic',
        'A VPC Service Controls perimeter paired with restricted.googleapis.com',
      ],
      answer: 2,
      why: 'VPC firewalls inspect VM subnets only. A VPC Service Controls perimeter enforces an API boundary around BigQuery and Cloud Storage even against valid stolen tokens.',
    },
  ],
  steps: [
    {
      short: 'Nightly ETL',
      chapter: 'setup',
      title: 'Legacy nightly batch loads lag 24 hours behind shoppers',
      body: [
        'Nimbus Shop starts with nightly batch files landed in Cloud Storage and loaded once daily into an unpartitioned BigQuery table.',
        'Analysts run unrestricted queries across the entire table ($480/day), while fraud and merchandising teams wait 24 hours for fresh counts.',
      ],
      callout: { kind: 'tip', text: 'Batch loads work fine for static nightly reports, yet real-time fraud and live flash-sale dashboards demand streaming ingestion.' },
      metrics: { fresh: '24 h', dropped: 0, cost: '$480' },
      scene: scene(
        {
          src: eventsIn(96, 180, { sub: 'nightly JSON' }),
          lake: box(382, 180, 'GCS Raw Dump', { icon: 'disk', tone: 'teal', sub: '24 h batch files' }),
          bq: bq(678, 180, { sub: 'unpartitioned heap', tags: [tag('$480/day scans', 'amber')] }),
          basePanel: panel(400, 412, 'Legacy nightly batch baseline', [
            '> 24-hour freshness lag behind live storefront purchases',
            '> unpartitioned BigQuery table invites full scans ($480/d)',
          ], { w: 560 }),
        },
        {
          s2l: link('src', 'lake', { tone: 'teal', label: 'nightly upload' }),
          l2b: link('lake', 'bq', { tone: 'violet', label: 'batch load' }),
        },
        [
          { path: ['s2l', 'l2b'], kind: 'fetch', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'Skew & crash',
      chapter: 'problem',
      title: 'Late mobile clicks, malformed JSON, and full scans break naive streams',
      body: [
        'A naive streaming script stalls when a buggy mobile release emits malformed JSON, dropping 14 events in retry loops.',
        'Delayed subway clicks land in wrong hourly buckets, and live dashboards running unpruned queries push daily BigQuery spend to $620.',
      ],
      callout: { kind: 'warn', text: 'Streaming pipelines fail silently from skewed event timestamps and unhandled parse errors unless designed for both.' },
      changes: [
        '+ Naive Stream Job and Why naive streaming pipelines fail panel',
        '− GCS Raw Dump and Legacy nightly batch baseline panel hidden',
        '~ BigQuery sees $620/day unpartitioned scan spikes',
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
          n2b: link('naive', 'bq', { style: 'fail', label: 'stalled / $$' }),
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
      title: 'Pub/Sub buffers global clickstreams with ordering keys and retries',
      body: [
        'Ingest storefront clicks and orders into <span class="term">Pub/Sub</span> (<code>pubsub.googleapis.com</code>), absorbing bursts globally with 7-day unacked retention and exponential backoff.',
        'Attach an <span class="term">ordering key</span> per customer where sequence matters, and configure a dead-letter topic after 5 delivery attempts.',
      ],
      callout: { kind: 'tip', text: 'Default Pub/Sub ack deadlines start at 10 s (up to 600 s); only attach ordering keys where sequence truly matters to avoid key stalls.' },
      changes: [
        '+ Pub/Sub Ingestion, Stream Subscribers and Global Pub/Sub ingestion buffer panel',
        '− Naive Stream Job, BigQuery and Why naive streaming pipelines fail panel hidden',
        '~ Freshness stalled! → ~5 s · Dropped msgs 14 → 0 · Daily $ $620 → $540',
      ],
      metrics: { fresh: '~5 s', dropped: { v: 0, tone: 'good' }, cost: '$540' },
      scene: scene(
        {
          src: eventsIn(92, 180, { sub: 'global click + order' }),
          ps: pubsub(388, 180, { sub: 'pubsub.googleapis.com', tags: [tag('ordering + DLT=5', 'green')] }),
          buf: box(678, 180, 'Stream Subscribers', { icon: 'split', tone: 'teal', sub: '10 s ack · 7 d keep' }),
          psPanel: panel(400, 412, 'Global Pub/Sub ingestion buffer', [
            '+ decouples bursty producers from downstream processing lag',
            '+ ordering_key per customer + exponential backoff + DLT (5 max)',
          ], { w: 590 }),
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
        'Run Apache Beam on Dataflow (<code>dataflow.googleapis.com</code>, <code>roles/dataflow.worker</code>) with <span class="term">Streaming Engine</span> moving window state off worker VMs.',
        'Track progress with a <span class="term">watermark</span> and add 30-minute <span class="term">allowed lateness</span> so delayed subway clicks update sliding and fixed event-time windows accurately.',
      ],
      callout: { kind: 'insight', text: 'Streaming Engine keeps worker VMs stateless so pools autoscale rapidly during flash sales without local shuffle disk bottlenecks.' },
      changes: [
        '+ Dataflow Engine zone, Stateless Workers, Watermark + State, BigQuery and Event-time windowing on Streaming Engine panel',
        '− Stream Subscribers and Global Pub/Sub ingestion buffer panel hidden',
        '~ Freshness ~5 s → ~2 s',
      ],
      metrics: { fresh: { v: '~2 s', tone: 'good' }, dropped: 0, cost: '$540' },
      scene: scene(
        {
          src: eventsIn(78, 180, { label: 'Mobile + Web', sub: 'event_ts' }),
          ps: pubsub(248, 180, { label: 'Pub/Sub', sub: 'stream' }),
          dfZone: zone(484, 180, 260, 240, 'Dataflow Engine', { tone: 'teal', sub: 'dataflow.worker' }),
          workers: box(484, 128, 'Stateless Workers', { icon: 'truck', tone: 'teal', sub: 'fixed + sliding' }),
          state: box(484, 242, 'Watermark + State', { icon: 'clock', tone: 'blue', sub: '+30 m lateness', tags: [tag('offloaded shuffle', 'green')] }),
          bq: bq(718, 180, { sub: 'Storage Write API' }),
          dfPanel: panel(400, 412, 'Event-time windowing on Streaming Engine', [
            '+ fixed (1h) & sliding (5m/1m) windows use shopper event_ts',
            '+ watermark + 30m allowed lateness folds delayed subway clicks',
          ], { w: 590 }),
        },
        {
          s2p: link('src', 'ps', { label: 'raw' }),
          p2w: link('ps', 'workers', { fromSide: 'r', toSide: 'l', tone: 'green', label: 'in' }),
          w2s: link('workers', 'state', { fromSide: 'b', toSide: 't', heads: 'both', tone: 'blue', label: 'state' }),
          w2b: link('workers', 'bq', { fromSide: 'r', toSide: 'l', tone: 'violet', label: 'Write' }),
        },
        [
          { path: ['s2p', 'p2w', 'w2b'], kind: 'event', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Side DLQ',
      chapter: 'technique',
      title: 'Side outputs isolate malformed JSON into a DLQ without crashes',
      body: [
        'Instead of throwing uncaught exceptions inside Beam transforms, wrap JSON parsing and route failures through a tagged <span class="term">side output</span>.',
        'Healthy events continue straight into BigQuery and Cloud Storage while malformed payloads land safely in a dead-letter GCS bucket for replay.',
      ],
      callout: { kind: 'tip', text: 'A tagged side output guarantees zero crash loops and zero silent drops when mobile clients ship an unexpected schema.' },
      changes: [
        '+ Beam ParDo Split, GCS DLQ Bucket and Side-output quarantine & replay panel',
        '− Storefront + Mobile, Dataflow Streaming Engine zone, Stateless Workers, Watermark + State and Event-time windowing on Streaming Engine panel hidden',
      ],
      metrics: { fresh: '~2 s', dropped: { v: 0, tone: 'good' }, cost: '$540' },
      scene: scene(
        {
          ps: pubsub(96, 180, { sub: 'valid + malformed' }),
          pardo: box(382, 180, 'Beam ParDo Split', { icon: 'split', tone: 'teal', sub: 'TupleTag main / DLQ', tags: [tag('0 crash loops', 'green')] }),
          bq: bq(678, 114, { sub: 'valid stream (~2 s)', tags: [tag('Storage Write API', 'green')] }),
          dlq: box(678, 248, 'GCS DLQ Bucket', { icon: 'alert', tone: 'amber', sub: 'malformed JSON archive', tags: [tag('0 dropped', 'green')] }),
          dlqPanel: panel(400, 412, 'Side-output quarantine & replay', [
            '+ main output : valid records flow to BigQuery & GCS lake',
            '+ side output : malformed JSON archived for fix & replay',
          ], { w: 580 }),
        },
        {
          p2d: link('ps', 'pardo', { tone: 'green', label: 'events' }),
          d2b: link('pardo', 'bq', { fromSide: 'r', toSide: 'l', fromShift: -10, mid: 0.45, tone: 'green', label: 'valid' }),
          d2q: link('pardo', 'dlq', { fromSide: 'r', toSide: 'l', fromShift: 10, mid: 0.45, style: 'dashed', tone: 'amber', label: 'bad JSON' }),
        },
        [
          { path: ['p2d', 'd2b'], kind: 'ack', rate: 0.9 },
          { path: ['p2d', 'd2q'], kind: 'fail', rate: 0.5 },
        ],
      ),
    },
    {
      short: 'Dual sinks',
      chapter: 'technique',
      title: 'Lifecycle data lakes and partitioned BigQuery cut daily spend',
      body: [
        'Dataflow lands raw logs in Cloud Storage (<code>storage.googleapis.com</code>) using <span class="term">Autoclass</span> or lifecycle tiers: Nearline has a 30-day minimum. Coldline has a 90-day minimum, and Archive has a 365-day minimum.',
        'In BigQuery (<code>bigquery.googleapis.com</code>), add DATE <span class="term">partition pruning</span>, <code>require_partition_filter</code>, 4-column clustering, and <code>maximum_bytes_billed</code> caps to cut spend to $190.',
      ],
      callout: { kind: 'insight', text: 'Using Autoclass avoids early-deletion penalties when lake access is unpredictable, while BigQuery partition filters stop full-table scans at $0.' },
      changes: [
        '+ Dataflow Beam, GCS Data Lake and Dual-sink storage & cost controls panel',
        '− Pub/Sub Ingestion, Beam ParDo Split, GCS DLQ Bucket and Side-output quarantine & replay panel hidden',
        '~ BigQuery adds DATE partition, clustering and bytes caps',
        '~ Daily $ $540 → $190',
      ],
      metrics: { fresh: '~2 s', dropped: 0, cost: { v: '$190', tone: 'good' } },
      scene: scene(
        {
          df: box(104, 180, 'Dataflow Beam', { icon: 'split', tone: 'teal', sub: 'dual-sink fan-out' }),
          gcs: box(622, 114, 'GCS Data Lake', { icon: 'disk', tone: 'teal', sub: 'Autoclass / 30-90-365 d', tags: [tag('cold raw archive', 'green')] }),
          bq: bq(622, 248, { sub: 'DATE part + 4-col cluster', tags: [tag('max_bytes_billed', 'green')] }),
          sinkPanel: panel(400, 412, 'Dual-sink storage & cost controls', [
            '+ GCS Lake : Nearline 30d / Coldline 90d / Archive 365d mins',
            '+ BigQuery : require_partition_filter + cluster + byte caps',
          ], { w: 590 }),
        },
        {
          d2g: link('df', 'gcs', { fromSide: 'r', toSide: 'l', fromShift: -10, mid: 0.45, tone: 'teal', label: 'raw Parquet' }),
          d2b: link('df', 'bq', { fromSide: 'r', toSide: 'l', fromShift: 10, mid: 0.45, tone: 'violet', label: 'Write API' }),
        },
        [
          { path: ['d2g'], kind: 'event', rate: 0.7 },
          { path: ['d2b'], kind: 'ack', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'ML + Feature',
      chapter: 'solution',
      title: 'BigQuery ML and Vertex AI serve batch and real-time fraud scores',
      body: [
        'Train tabular churn models directly inside BigQuery via <span class="term">BigQuery ML</span> SQL without exporting terabytes.',
        'For Checkout fraud scoring under 30 ms, Dataflow feeds live aggregates into <span class="term">Vertex AI</span> (<code>aiplatform.googleapis.com</code>, <code>roles/aiplatform.user</code>) Feature Store and online Endpoints.',
      ],
      callout: { kind: 'tip', text: 'Sharing one Feature Store definition between BigQuery offline training and online Endpoints eliminates training-serving skew.' },
      changes: [
        '+ BigQuery ML, Vertex Feature Store, Vertex Endpoint and Batch + real-time ML serving panel',
        '− GCS Data Lake and Dual-sink storage & cost controls panel hidden',
      ],
      metrics: { fresh: '~2 s', dropped: 0, cost: '$190' },
      scene: scene(
        {
          df: box(92, 108, 'Dataflow Beam', { icon: 'split', tone: 'teal', sub: 'live feature sync' }),
          bq: bq(92, 254, { sub: 'offline history' }),
          bqml: box(682, 254, 'BigQuery ML', { icon: 'chart', tone: 'violet', sub: 'CREATE MODEL SQL', tags: [tag('batch churn', 'green')] }),
          fs: box(400, 108, 'Vertex Feature Store', { icon: 'layers', tone: 'blue', sub: 'online + offline parity' }),
          ep: box(682, 108, 'Vertex Endpoint', { icon: 'zap', tone: 'green', sub: '< 30 ms fraud score', tags: [tag('aiplatform API', 'green')] }),
          mlPanel: panel(400, 412, 'Batch + real-time ML serving', [
            '+ BigQuery ML     : SQL training in place, zero CSV export',
            '+ Vertex Feature  : aligns offline training & <30 ms online',
          ], { w: 585 }),
        },
        {
          d2f: link('df', 'fs', { tone: 'teal', label: 'stream feat' }),
          b2f: link('bq', 'fs', { fromSide: 'r', toSide: 'b', fromShift: -12, labelAt: 0.85, style: 'dashed', tone: 'violet', label: 'backfill' }),
          b2m: link('bq', 'bqml', { fromSide: 'r', toSide: 'l', fromShift: 12, labelAt: 0.78, tone: 'violet', label: 'SQL train' }),
          f2e: link('fs', 'ep', { tone: 'green', label: 'serve' }),
        },
        [
          { path: ['d2f', 'f2e'], kind: 'ack', rate: 0.9 },
          { path: ['b2m'], kind: 'fetch', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'Exfil test',
      chapter: 'problem',
      title: 'Predict whether IAM stops a stolen token copying BigQuery PII',
      body: [
        'Customer clickstreams, BigQuery PII tables, and GCS archives all sit inside <code>nimbus-analytics-prod</code>. Suppose an attacker steals an analyst OAuth token holding <code>roles/bigquery.dataViewer</code>.',
        'Predict before stepping forward: do VPC firewalls or IAM block the attacker from copying BigQuery tables to <code>attacker-proj</code>?',
      ],
      callout: { kind: 'warn', text: 'Predict first: IAM checks who can read nimbus-analytics-prod, yet what governs outbound copies across projects?' },
      changes: [
        '+ Stolen Token, Public BigQuery API, attacker-proj and Credential exfiltration prediction panel',
        '− Dataflow Beam, BigQuery ML, Vertex Feature Store, Vertex Endpoint and Batch + real-time ML serving panel hidden',
      ],
      metrics: { fresh: '~2 s', dropped: 0, cost: '$190' },
      scene: scene(
        {
          token: box(110, 180, 'Stolen Token', { icon: 'key', tone: 'red', sub: 'bigquery.dataViewer' }),
          api: box(382, 114, 'Public BigQuery API', { icon: 'service', tone: 'red', sub: 'valid IAM token!' }),
          bq: bq(678, 114, { sub: 'customer PII tables' }),
          evil: box(678, 248, 'attacker-proj', { icon: 'box', tone: 'red', sub: 'external copy target?', tags: [tag('predict block!', 'amber')] }),
          exfilPanel: panel(400, 412, 'Credential exfiltration prediction', [
            '! VPC firewalls : inspect VMs only, bypassed by Google APIs',
            '? Cloud IAM     : allows read because token is valid -> blocked?',
          ], { w: 590 }),
        },
        {
          t2a: link('token', 'api', { tone: 'red', label: 'OAuth token' }),
          a2b: link('api', 'bq', { tone: 'amber', label: 'read ok' }),
          a2e: link('api', 'evil', { fromSide: 'b', toSide: 'l', tone: 'red', label: 'bq cp out?' }),
        },
        [
          { path: ['t2a', 'a2e'], kind: 'denied', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'VPC-SC wrap',
      chapter: 'solution',
      title: 'VPC Service Controls wrap BigQuery, GCS, and Vertex AI in a perimeter',
      body: [
        'IAM alone cannot stop cross-project exfiltration. Wrap Pub/Sub, Dataflow, GCS, BigQuery, and Vertex AI in a <span class="term">VPC Service Controls</span> perimeter via <code>accesscontextmanager.googleapis.com</code>.',
        'Pair dry-run validation first with <code>restricted.googleapis.com</code> (<code>199.36.153.4/30</code>) so internal pipelines run privately while external copies fail with 403.',
      ],
      callout: { kind: 'insight', text: 'Always enable VPC Service Controls in dry-run mode first so Cloud Audit Logs reveal valid cross-project rules before enforcement.' },
      changes: [
        '+ External Token, VPC-SC Perimeter zone, Pub/Sub, Dataflow, GCS Lake, Vertex AI and End-to-end secured analytics pipeline panel',
        '− Stolen Token, Public BigQuery API, attacker-proj and Credential exfiltration prediction panel hidden',
      ],
      metrics: { fresh: { v: '~2 s', tone: 'good' }, dropped: { v: 0, tone: 'good' }, cost: { v: '$190', tone: 'good' } },
      scene: scene(
        {
          ext: box(92, 180, 'External Token', { icon: 'key', tone: 'red', sub: 'outside' }),
          perim: zone(518, 176, 532, 260, 'VPC-SC Perimeter', { tone: 'amber', sub: 'restricted.googleapis.com' }),
          ps: pubsub(326, 122, { label: 'Pub/Sub', sub: 'order + DLT' }),
          df: box(326, 242, 'Dataflow SE', { icon: 'split', tone: 'teal', sub: 'win + DLQ' }),
          gcs: box(518, 122, 'GCS Lake', { icon: 'disk', tone: 'teal', sub: '30-90-365 d' }),
          bq: bq(518, 242, { sub: 'part + ML' }),
          vtx: box(698, 180, 'Vertex AI', { icon: 'zap', tone: 'green', sub: 'Endpoint', tags: [tag('perimeter ok', 'green')] }),
          endPanel: panel(400, 418, 'End-to-end secured analytics pipeline', [
            '+ roles/accesscontextmanager.policyAdmin guards perimeter',
            '+ external stolen tokens & cross-project copies -> 403 denied',
          ], { w: 595 }),
        },
        {
          e2p: link('ext', 'perim', { style: 'fail', label: '403 deny' }),
          p2d: link('ps', 'df', { fromSide: 'b', toSide: 't', tone: 'green', label: 'stream' }),
          d2g: link('df', 'gcs', { fromSide: 'r', toSide: 'l', mid: 0.45, tone: 'teal', label: 'lake' }),
          d2b: link('df', 'bq', { fromSide: 'r', toSide: 'l', tone: 'violet', label: 'rows' }),
          b2v: link('bq', 'vtx', { fromSide: 'r', toSide: 'l', mid: 0.45, tone: 'green', label: 'ML' }),
        },
        [
          { path: ['e2p'], kind: 'fail', rate: 0.8 },
          { path: ['p2d', 'd2b', 'b2v'], kind: 'ack', rate: 0.9 },
          { path: ['p2d', 'd2g'], kind: 'event', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap',
      body: [
        `<ul class="takeaways">
          <li>Buffer global streams in <b>Pub/Sub</b> with selective <b>ordering keys</b>, exponential backoff, and dead-letter topics.</li>
          <li>Run Apache Beam on <b>Dataflow Streaming Engine</b> using event-time windows, <b>watermarks</b>, and bounded <b>allowed lateness</b>.</li>
          <li>Route malformed records to a Cloud Storage DLQ via Beam <b>side outputs</b> so healthy traffic never stalls.</li>
          <li>Store raw logs in <b>Cloud Storage</b> (Autoclass or 30/90/365-day tiers) and enforce BigQuery <b>partition pruning</b>, clustering, and byte caps.</li>
          <li>Serve SQL models via <b>BigQuery ML</b>, low-latency features via <b>Vertex AI</b>, and guard PII inside a <b>VPC Service Controls</b> perimeter.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next: Design a Multi-Team Landing Zone — how a growing company isolates teams, networks, and deployments safely.' },
      metrics: { fresh: { v: '~2 s', tone: 'good' }, dropped: { v: 0, tone: 'good' }, cost: { v: '$190', tone: 'good' } },
      scene: scene(
        {
          ext: box(92, 180, 'External Token', { icon: 'key', tone: 'red', sub: 'outside' }),
          perim: zone(518, 176, 532, 260, 'VPC-SC Perimeter', { tone: 'amber', sub: 'restricted.googleapis.com' }),
          ps: pubsub(326, 122, { label: 'Pub/Sub', sub: 'order + DLT' }),
          df: box(326, 242, 'Dataflow SE', { icon: 'split', tone: 'teal', sub: 'win + DLQ' }),
          gcs: box(518, 122, 'GCS Lake', { icon: 'disk', tone: 'teal', sub: '30-90-365 d' }),
          bq: bq(518, 242, { sub: 'part + ML' }),
          vtx: box(698, 180, 'Vertex AI', { icon: 'zap', tone: 'green', sub: 'Endpoint', tags: [tag('perimeter ok', 'green')] }),
          endPanel: panel(400, 418, 'End-to-end secured analytics pipeline', [
            '+ roles/accesscontextmanager.policyAdmin guards perimeter',
            '+ external stolen tokens & cross-project copies -> 403 denied',
          ], { w: 595 }),
        },
        {
          e2p: link('ext', 'perim', { style: 'fail', label: '403 deny' }),
          p2d: link('ps', 'df', { fromSide: 'b', toSide: 't', tone: 'green', label: 'stream' }),
          d2g: link('df', 'gcs', { fromSide: 'r', toSide: 'l', mid: 0.45, tone: 'teal', label: 'lake' }),
          d2b: link('df', 'bq', { fromSide: 'r', toSide: 'l', tone: 'violet', label: 'rows' }),
          b2v: link('bq', 'vtx', { fromSide: 'r', toSide: 'l', mid: 0.45, tone: 'green', label: 'ML' }),
        },
        [
          { path: ['e2p'], kind: 'fail', rate: 0.8 },
          { path: ['p2d', 'd2b', 'b2v'], kind: 'ack', rate: 0.9 },
          { path: ['p2d', 'd2g'], kind: 'event', rate: 0.7 },
        ],
      ),
    },
  ],
};
