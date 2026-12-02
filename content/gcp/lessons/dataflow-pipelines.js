import { box, log, zone, panel, link, tag, mark, scene } from '../../../engine/kit.js';

// The cast: Sources (GCS/Pub/Sub/Shoppers) on the left, Dataflow/Beam transforms in center, BigQuery/DLQ on the right.
const gcs = (x = 92, y = 180, o = {}) => box(x, y, 'GCS Raw Logs', { icon: 'disk', tone: 'teal', ...o });
const pubsub = (x = 92, y = 180, o = {}) => box(x, y, 'Pub/Sub Events', { icon: 'layers', tone: 'green', ...o });
const bq = (x = 688, y = 180, o = {}) => box(x, y, 'BigQuery', { icon: 'chart', tone: 'violet', ...o });

export default {
  id: 'dataflow-pipelines',
  title: 'Dataflow: Batch & Streaming Pipelines',
  summary: 'Run Apache Beam DAGs on Dataflow with Streaming Engine, event-time windows, watermarks, and DLQ side outputs.',
  minutes: 11,
  level: 'intermediate',
  metrics: [
    { key: 'fresh', label: 'Freshness' },
    { key: 'accuracy', label: 'Time / Window' },
    { key: 'badMsgs', label: 'Skew / Drops', better: 'lower' },
    { key: 'workers', label: 'Worker pool' },
  ],
  legend: [
    ['event', 'click / event'],
    ['fetch', 'batch read'],
    ['ack', 'clean output'],
    ['denied', 'skew / late drop'],
    ['fail', 'OOM / malformed'],
  ],
  goals: [
    { text: 'Why bursts overload fixed self-hosted worker clusters and stall shuffle disks', step: 2 },
    { text: 'How serverless Dataflow runs unified Apache Beam DAGs and autoscales', step: 3 },
    { text: 'How Streaming Engine offloads state and shuffle off worker VMs', step: 4 },
    { text: 'Why processing time misbuckets offline mobile clicks compared to event time', step: 5 },
    { text: 'How fixed, sliding, and session windows align with watermarks and allowed lateness', step: 7 },
    { text: 'How Dead-Letter side outputs isolate malformed JSON without crashing pipelines', step: 8 },
  ],
  quiz: [
    {
      q: 'Mobile shoppers add items to carts in a subway at 10:55, lose signal, and reconnect at 11:08. Grouping by processing time logs those clicks in 11:00. How do you fix hourly metrics?',
      options: [
        'Group by event time using fixed 1-hour windows and add allowed lateness',
        'Disable autoscaling on Dataflow workers so Pub/Sub buffers messages longer',
        'Replace fixed hourly windows with processing-time triggers every 10 seconds',
      ],
      answer: 0,
      why: 'Event-time windowing groups records by when the shopper clicked (10:55), and allowed lateness keeps the 10:00 window state open long enough to emit updated counts at 11:08.',
    },
    {
      q: 'Why does enabling Streaming Engine make Dataflow autoscaling dramatically faster during sudden Pub/Sub traffic spikes?',
      options: [
        'It converts all streaming Pub/Sub inputs into nightly batch Cloud Storage exports',
        'It offloads window state, timers, and shuffle storage off worker VMs to Google',
        'It skips Apache Beam ParDo parsing steps whenever worker CPU reaches 80%',
      ],
      answer: 1,
      why: 'Streaming Engine keeps worker VMs stateless by moving window state and shuffle into a managed backend, letting pools scale up or down without shuffling local disks.',
    },
    {
      q: 'A buggy mobile release publishes malformed JSON payloads onto Pub/Sub. Without protection, what happens inside a Dataflow streaming ParDo, and what is the clean fix?',
      options: [
        'Dataflow skips malformed records silently; switch to Spark for error logs',
        'BigQuery repairs broken JSON automatically inside Capacitor table storage',
        'Exceptions stall retries infinitely; route bad payloads via a side output DLQ',
      ],
      answer: 2,
      why: 'Unhandled exceptions in streaming ParDo transforms trigger continuous retries. Catching parse errors and emitting them to a tagged Dead-Letter side output keeps healthy traffic moving.',
    },
    {
      q: 'Analytics only needs a partner invoice report once every morning at 06:00, yet the team runs the Apache Beam DAG in continuous streaming mode. What should they change?',
      options: [
        'Keep streaming 24/7 with 7-day allowed lateness so state never closes early',
        'Run the same Beam DAG in batch mode on a schedule to cut idle worker spend',
        'Rewrite the entire pipeline in custom Java threads inside Compute Engine VMs',
      ],
      answer: 1,
      why: 'Apache Beam separates pipeline logic from execution mode. Running the same DAG as a scheduled batch job spins up workers only when needed instead of paying 24/7 for streaming.',
    },
  ],
  steps: [
    {
      short: 'Self-hosted',
      chapter: 'setup',
      title: 'Self-hosted Spark clusters run nightly batch transforms',
      body: [
        'Nimbus Shop’s data team runs a self-hosted 6-VM Spark cluster that reads daily click logs from Cloud Storage and writes tables to BigQuery.',
        'The setup works for predictable nightly rollups, leaving data 24 hours behind live shopper activity.',
      ],
      callout: { kind: 'tip', text: 'When daily latency suffices and volume is steady, simple batch ETL covers basic reporting.' },
      metrics: { fresh: '24 h batch', accuracy: 'daily dump', badMsgs: 0, workers: '6 fixed VMs' },
      scene: scene(
        {
          gcs: gcs(92, 180, { sub: 'nightly JSON files' }),
          sparkZone: zone(392, 180, 296, 198, 'Self-Hosted Cluster', { tone: 'slate', sub: 'manual VM sizing' }),
          spark: box(392, 186, 'Spark Workers', { icon: 'truck', tone: 'amber', sub: '6 fixed VMs · local disk', tags: [tag('ops managed by us', 'amber')] }),
          bq: bq(694, 180, { sub: 'daily sales table' }),
          basePanel: panel(400, 412, 'Self-hosted batch ETL baseline', [
            '> 6 fixed VMs run nightly Spark reads over GCS raw files',
            '> insights lag 24 hours behind live storefront traffic',
          ], { w: 545 }),
        },
        {
          g2s: link('gcs', 'spark', { tone: 'teal', label: 'batch read' }),
          s2b: link('spark', 'bq', { tone: 'violet', label: 'daily load' }),
        },
        [
          { path: ['g2s'], kind: 'fetch', rate: 0.5 },
          { path: ['s2b'], kind: 'ack', rate: 0.5 },
        ],
      ),
    },
    {
      short: 'Cluster ops',
      chapter: 'problem',
      title: 'Traffic bursts overload fixed clusters and stall shuffle disks',
      body: [
        'When Nimbus Shop tries streaming flash-sale clicks through Kafka and Spark, a 5× burst saturates fixed worker RAM and fills local shuffle disks.',
        'Shuffle tasks crash with out-of-memory errors while engineers spend nights manually resizing VMs and rebalancing partitions.',
      ],
      callout: { kind: 'warn', text: 'Managing fixed stream clusters forces teams to over-provision for peak traffic or page engineers during spikes.' },
      changes: [
        '+ Pub/Sub Events & Why fixed worker clusters stall on bursts',
        '− GCS Raw Logs & Self-hosted batch ETL baseline',
        '~ Self-Hosted Cluster & Spark Workers saturated with shuffle OOM failures',
        '~ Freshness 24 h batch → stalled! · Time / Window daily dump → ops toil · Worker pool 6 fixed VMs → 6 strained!',
      ],
      metrics: { fresh: { v: 'stalled!', tone: 'bad' }, accuracy: 'ops toil', badMsgs: 0, workers: { v: '6 strained!', tone: 'bad' } },
      scene: scene(
        {
          pubsub: pubsub(92, 180, { sub: '5x flash-sale burst' }),
          sparkZone: zone(392, 180, 308, 198, 'Self-Hosted Cluster', { tone: 'red', sub: 'RAM & shuffle full!' }),
          spark: box(392, 186, 'Spark Workers', { icon: 'truck', tone: 'red', state: 'hot', load: 0.96, sub: 'shuffle disk OOM!', tags: [tag('manual resize!', 'red')] }),
          bq: bq(694, 180, { state: 'dim', sub: 'writes stalled' }),
          opsPanel: panel(400, 412, 'Why fixed worker clusters stall on bursts', [
            '! 5x clickstream spike fills worker RAM & local shuffle disk',
            '! shuffle crashes require manual cluster resizing & restarts',
          ], { w: 550 }),
        },
        {
          p2s: link('pubsub', 'spark', { tone: 'red', label: '5x burst' }),
          s2b: link('spark', 'bq', { style: 'fail', label: 'shuffle OOM' }),
        },
        [
          { path: ['p2s'], kind: 'denied', rate: 1.4 },
          { path: ['s2b'], kind: 'fail', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Dataflow',
      chapter: 'solution',
      title: 'Serverless Dataflow runs unified Apache Beam DAGs',
      body: [
        'Replace self-hosted clusters with <span class="term">Dataflow</span> (<code>dataflow.googleapis.com</code>), Google Cloud’s serverless execution engine for <span class="term">Apache Beam</span>.',
        'You declare one portable <span class="term">DAG</span> (directed acyclic graph of transforms) for both batch and streaming. Dataflow provisions workers under <code>roles/dataflow.worker</code> and autoscales 3 → 16 VMs with backlog.',
      ],
      callout: { kind: 'insight', text: 'Apache Beam separates pipeline logic from the runner, so one codebase handles batch GCS backfills and live Pub/Sub streams.' },
      changes: [
        '+ Dataflow Runner, Beam DAG Workers & Unified Apache Beam DAG on Dataflow',
        '− Self-Hosted Cluster, Spark Workers & Why fixed worker clusters stall on bursts',
        '~ BigQuery receives fresh streaming rows within ~3 s',
        '~ Freshness stalled! → ~3 s stream · Time / Window ops toil → streamed · Worker pool 6 strained! → 3→16 auto',
      ],
      metrics: { fresh: { v: '~3 s stream', tone: 'good' }, accuracy: 'streamed', badMsgs: 0, workers: { v: '3→16 auto', tone: 'good' } },
      scene: scene(
        {
          pubsub: pubsub(92, 180, { sub: 'live shopper clicks' }),
          dfZone: zone(392, 180, 308, 206, 'Dataflow Runner', { tone: 'teal', sub: 'roles/dataflow.worker' }),
          dag: box(392, 186, 'Beam DAG Workers', { icon: 'split', tone: 'teal', sub: 'autoscales 3 -> 16 VMs', tags: [tag('unified batch/stream', 'green')] }),
          bq: bq(694, 180, { sub: 'Storage Write API', tags: [tag('~3 s fresh', 'green')] }),
          dfPanel: panel(400, 412, 'Unified Apache Beam DAG on Dataflow', [
            '+ one Beam DAG runs both batch GCS & streaming Pub/Sub',
            '+ Dataflow autoscales worker VMs automatically with lag',
          ], { w: 550 }),
        },
        {
          p2d: link('pubsub', 'dag', { tone: 'green', label: 'stream' }),
          d2b: link('dag', 'bq', { tone: 'violet', label: 'Write API' }),
        },
        [
          { path: ['p2d'], kind: 'event', rate: 0.9 },
          { path: ['d2b'], kind: 'ack', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Stream Eng',
      chapter: 'technique',
      title: 'Streaming Engine moves shuffle and state off worker VMs',
      body: [
        'Enable <span class="term">Streaming Engine</span> so Dataflow moves window state, timers, and shuffle storage out of worker VM disks into Google’s managed backend.',
        'Worker VMs become lightweight stateless compute (2–8 VMs), scaling far faster during bursts without copying state across disks.',
      ],
      callout: { kind: 'tip', text: 'For batch pipelines, Dataflow Shuffle provides the equivalent managed offload for large joins and group-bys.' },
      changes: [
        '+ Dataflow Streaming Engine, Stateless Workers, Engine State + Shuffle & Streaming Engine offloads worker state',
        '− Dataflow Runner, Beam DAG Workers & Unified Apache Beam DAG on Dataflow',
        '~ Freshness ~3 s stream → ~2 s stream · Time / Window streamed → offloaded · Worker pool 3→16 auto → 2–8 + Engine',
      ],
      metrics: { fresh: '~2 s stream', accuracy: 'offloaded', badMsgs: 0, workers: '2–8 + Engine' },
      scene: scene(
        {
          pubsub: pubsub(92, 182, { sub: 'Pub/Sub stream' }),
          seZone: zone(398, 182, 356, 240, 'Dataflow Streaming Engine', { tone: 'teal', sub: 'decoupled state tier' }),
          workersBox: box(398, 126, 'Stateless Workers', { icon: 'truck', tone: 'teal', sub: '2–8 thin VMs' }),
          stateSvc: box(398, 242, 'Engine State + Shuffle', { icon: 'layers', tone: 'blue', sub: 'managed backend RAM/disk', tags: [tag('fast autoscale', 'green')] }),
          bq: bq(696, 182, { sub: 'Storage Write API' }),
          sePanel: panel(400, 414, 'Streaming Engine offloads worker state', [
            '+ moves window buffers & shuffle off worker VM disks',
            '+ worker pool shrinks and scales cleanly in seconds',
          ], { w: 545 }),
        },
        {
          p2w: link('pubsub', 'workersBox', { tone: 'green', label: 'events' }),
          w2s: link('workersBox', 'stateSvc', { fromSide: 'b', toSide: 't', heads: 'both', tone: 'blue', label: 'shuffle' }),
          w2b: link('workersBox', 'bq', { tone: 'violet', label: 'Write API' }),
        },
        [
          { path: ['p2w'], kind: 'event', rate: 0.9 },
          { path: ['w2b'], kind: 'ack', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Time skew',
      chapter: 'problem',
      title: 'Processing time misbuckets offline mobile clicks into wrong hours',
      body: [
        'Shoppers in a subway tap products at <code>10:55</code>, lose signal, and reconnect at <code>11:08</code> to upload 18 queued clicks.',
        'Grouping by <span class="term">processing time</span> (when the worker receives the message) stamps those <code>10:55</code> events into the <code>11:00</code> bucket instead of <code>10:00</code>.',
      ],
      callout: { kind: 'warn', text: 'Processing time depends on network delays and backlog speed, silently corrupting hourly metrics whenever clients reconnect.' },
      changes: [
        '+ Mobile Shoppers, Dataflow (Proc Time), 10:00 Bucket, 11:00 Bucket & Why processing time distorts hourly buckets',
        '− Pub/Sub Events, Dataflow Streaming Engine, Stateless Workers, Engine State + Shuffle, BigQuery & Streaming Engine offloads worker state',
        '~ Time / Window offloaded → wrong hour! · Skew / Drops 0 → 18',
      ],
      metrics: { fresh: '~2 s stream', accuracy: { v: 'wrong hour!', tone: 'bad' }, badMsgs: { v: 18, tone: 'bad' }, workers: '2–8 + Engine' },
      scene: scene(
        {
          shoppers: box(100, 180, 'Mobile Shoppers', { icon: 'users', tone: 'slate', sub: '10:55 -> 11:08' }),
          worker: box(396, 180, 'Dataflow (Proc Time)', { icon: 'clock', tone: 'red', sub: 'uses worker clock 11:08', tags: [tag('18 skewed clicks', 'red')] }),
          b10: box(686, 114, '10:00 Bucket', { icon: 'chart', tone: 'slate', state: 'dim', sub: 'missing 18 clicks' }),
          b11: box(686, 248, '11:00 Bucket', { icon: 'chart', tone: 'red', sub: '+18 wrong-hour!', tags: [tag('skewed hourly KPI', 'red')] }),
          skewPanel: panel(400, 412, 'Why processing time distorts hourly buckets', [
            '! subway offline delay makes 10:55 clicks arrive at 11:08',
            '! processing-time grouping inflates 11:00 and starves 10:00',
          ], { w: 555 }),
        },
        {
          s2w: link('shoppers', 'worker', { tone: 'amber', label: 'at 11:08' }),
          w2b10: link('worker', 'b10', { fromSide: 'r', toSide: 'l', fromShift: -12, style: 'off', label: '0 added', mid: 0.45 }),
          w2b11: link('worker', 'b11', { fromSide: 'r', toSide: 'l', fromShift: 12, tone: 'red', label: '18 misbucketed', mid: 0.45 }),
        },
        [
          { path: ['s2w', 'w2b11'], kind: 'denied', rate: 1.0 },
        ],
      ),
    },
    {
      short: 'Windows',
      chapter: 'solution',
      title: 'Event-time windows group clicks by when shoppers acted',
      body: [
        'Switch to <span class="term">event time</span>, the timestamp recorded when the shopper clicked. Group events using <span class="term">fixed windows</span> (tumbling hours), <span class="term">sliding windows</span> (rolling slices), or <span class="term">session windows</span> (activity bursts).',
        'Now <code>10:55</code> clicks target the <code>10:00</code> window, though 6 ultra-late events arriving at <code>11:08</code> still drop once the window closes.',
      ],
      callout: { kind: 'insight', text: 'Pick fixed windows for hourly totals, sliding windows for rolling rates, and session windows for per-shopper journeys.' },
      changes: [
        '+ Dataflow (Event Time) & Event-time fixed, sliding & session windows',
        '− Dataflow (Proc Time) & Why processing time distorts hourly buckets',
        '~ 10:00 Bucket receives on-time 10:55 clicks while 6 late arrivals drop',
        '~ Time / Window wrong hour! → event-time · Skew / Drops 18 → 6',
      ],
      metrics: { fresh: '~2 s stream', accuracy: { v: 'event-time', tone: 'good' }, badMsgs: { v: 6, tone: 'warn' }, workers: '2–8 + Engine' },
      scene: scene(
        {
          shoppers: box(100, 180, 'Mobile Shoppers', { icon: 'users', tone: 'slate', sub: 'event_ts = 10:55' }),
          worker: box(396, 180, 'Dataflow (Event Time)', { icon: 'split', tone: 'teal', sub: 'fixed / sliding / session', tags: [tag('routes by event_ts', 'green')] }),
          b10: box(686, 114, '10:00 Bucket', { icon: 'chart', tone: 'violet', sub: '12 events grouped', tags: [tag('correct hour', 'green')] }),
          b11: box(686, 248, 'Late Stragglers', { icon: 'alert', tone: 'red', state: 'down', sub: '6 arrived past close!', tags: [tag('dropped!', 'red')] }),
          winPanel: panel(400, 412, 'Event-time fixed, sliding & session windows', [
            '+ fixed (1h), sliding (5m every 1m), session (10m gap)',
            '! without allowed lateness, 6 stragglers at 11:08 drop',
          ], { w: 550 }),
        },
        {
          s2w: link('shoppers', 'worker', { tone: 'teal', label: 'ts=10:55' }),
          w2b10: link('worker', 'b10', { fromSide: 'r', toSide: 'l', fromShift: -12, tone: 'green', label: '12 ok', mid: 0.45 }),
          w2b11: link('worker', 'b11', { fromSide: 'r', toSide: 'l', fromShift: 12, style: 'fail', label: '6 too late', mid: 0.45 }),
        },
        [
          { path: ['s2w', 'w2b10'], kind: 'event', rate: 0.9 },
          { path: ['w2b11'], kind: 'fail', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Watermark',
      chapter: 'technique',
      title: 'Watermarks and allowed lateness update closed windows cleanly',
      body: [
        'Dataflow tracks progress using a <span class="term">watermark</span>, an event-time estimate of when all records up to timestamp <code>T</code> have arrived from the source.',
        'Add 30 minutes of <span class="term">allowed lateness</span> with accumulating panes. The <code>10:00</code> window emits on time at the watermark, then emits an updated total when stragglers arrive at <code>11:08</code>.',
      ],
      callout: { kind: 'tip', text: 'Choose accumulating panes to re-emit updated full totals, or discarding panes when downstream sinks sum incremental deltas.' },
      changes: [
        '+ 10:00 Window state, BigQuery & Watermark + allowed lateness updates',
        '− 10:00 Bucket, Late Stragglers & Event-time fixed, sliding & session windows',
        '~ Time / Window event-time → late updated · Skew / Drops 6 → 0',
      ],
      metrics: { fresh: '~2 s stream', accuracy: { v: 'late updated', tone: 'good' }, badMsgs: { v: 0, tone: 'good' }, workers: '2–8 + Engine' },
      scene: scene(
        {
          shoppers: box(100, 182, 'Mobile Shoppers', { icon: 'users', tone: 'slate', sub: '6 late at 11:08' }),
          winLog: log(398, 182, '10:00 Window', {
            slots: 6,
            to: 6,
            offsets: false,
            labelAt: 'top',
            cells: { '0-3': 'dim', '4-5': 'hot' },
            marks: [mark(4, 'watermark', 'amber'), mark(6, '+30m late', 'green', 'bottom')],
            sub: 'accumulating panes',
          }),
          bq: bq(692, 182, { sub: 'updated 10:00 total', tags: [tag('0 dropped', 'green')] }),
          wmPanel: panel(400, 412, 'Watermark + allowed lateness updates', [
            '+ watermark triggers normal on-time emission at 11:00',
            '+ 30m allowed lateness keeps state to fold in 11:08 arrivals',
          ], { w: 560 }),
        },
        {
          s2w: link('shoppers', 'winLog', { tone: 'teal', label: '10:55 ts' }),
          w2b: link('winLog', 'bq', { tone: 'green', label: 'pane update' }),
        },
        [
          { path: ['s2w'], kind: 'event', rate: 0.8 },
          { path: ['w2b'], kind: 'ack', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Side DLQ',
      chapter: 'solution',
      title: 'Side outputs quarantine malformed JSON without crashing jobs',
      body: [
        'A broken app release emits malformed JSON records. Throwing an unhandled parse exception inside a streaming transform loops retries endlessly.',
        'Attach a <span class="term">side output</span> (<code>TupleTag</code>) to split good events toward BigQuery while routing malformed or past-lateness records to a <span class="term">Dead-Letter</span> GCS bucket for inspection.',
      ],
      callout: { kind: 'insight', text: 'Side outputs let one ParDo emit main records and multiple tagged error streams without blocking healthy shoppers.' },
      changes: [
        '+ Pub/Sub Events, Beam ParDo Split, GCS / DLQ Sink & Dead-Letter side outputs prevent crash loops',
        '− Mobile Shoppers, 10:00 Window & Watermark + allowed lateness updates',
        '~ Time / Window late updated → clean + DLQ',
      ],
      metrics: { fresh: '~2 s stream', accuracy: 'clean + DLQ', badMsgs: { v: 0, tone: 'good' }, workers: '2–8 + Engine' },
      scene: scene(
        {
          pubsub: pubsub(92, 180, { sub: 'valid + broken JSON' }),
          pardo: box(374, 180, 'Beam ParDo Split', { icon: 'split', tone: 'teal', sub: 'TupleTag main / DLQ', tags: [tag('try / catch safe', 'green')] }),
          bq: bq(688, 114, { sub: 'valid order stream', tags: [tag('healthy flow', 'green')] }),
          dlq: box(688, 248, 'GCS / DLQ Sink', { icon: 'alert', tone: 'amber', sub: 'malformed JSON archive', tags: [tag('0 crashes', 'green')] }),
          dlqPanel: panel(400, 412, 'Dead-Letter side outputs prevent crash loops', [
            '+ main output  -> valid records stream into BigQuery',
            '+ side output  -> malformed JSON saved to GCS / Pub/Sub DLQ',
          ], { w: 560 }),
        },
        {
          p2d: link('pubsub', 'pardo', { tone: 'green', label: 'raw msgs' }),
          d2b: link('pardo', 'bq', { fromSide: 'r', toSide: 'l', fromShift: -12, tone: 'green', label: 'valid rows', mid: 0.45 }),
          d2q: link('pardo', 'dlq', { fromSide: 'r', toSide: 'l', fromShift: 12, style: 'dashed', tone: 'amber', label: 'bad JSON', mid: 0.45 }),
        },
        [
          { path: ['p2d', 'd2b'], kind: 'ack', rate: 0.9 },
          { path: ['p2d', 'd2q'], kind: 'fail', rate: 0.5 },
        ],
      ),
    },
    {
      short: 'Batch / 2s',
      chapter: 'tradeoff',
      title: 'Unified Beam code trades 24/7 streaming cost for freshness',
      body: [
        'Because one Apache Beam DAG runs in both modes, you choose the schedule per business need rather than rewriting code.',
        'Streaming with Streaming Engine keeps workers and state alive 24/7 for ~2 s freshness. Scheduled batch jobs spin up Dataflow Shuffle only when hourly or daily reports suffice.',
      ],
      callout: { kind: 'tip', text: 'Keep allowed lateness as short as business SLAs allow; retaining long open windows increases Streaming Engine state cost.' },
      changes: [
        '+ GCS Raw Logs, Dataflow Batch, Dataflow Stream & Choosing batch vs streaming on one Beam DAG',
        '− Beam ParDo Split, GCS / DLQ Sink & Dead-Letter side outputs prevent crash loops',
        '~ BigQuery positioned as shared sink for both modes',
        '~ Freshness ~2 s stream → batch vs 2 s · Time / Window clean + DLQ → unified DAG · Worker pool 2–8 + Engine → right-sized',
      ],
      metrics: { fresh: 'batch vs 2 s', accuracy: 'unified DAG', badMsgs: 0, workers: 'right-sized' },
      scene: scene(
        {
          gcs: gcs(92, 114, { sub: 'daily/hourly files' }),
          dfBatch: box(382, 114, 'Dataflow Batch', { icon: 'truck', tone: 'blue', sub: 'Dataflow Shuffle · low $', tags: [tag('ephemeral VMs', 'green')] }),
          pubsub: pubsub(92, 248, { sub: 'continuous clicks' }),
          dfStream: box(382, 248, 'Dataflow Stream', { icon: 'split', tone: 'teal', sub: 'Streaming Engine · 24/7', tags: [tag('~2 s fresh', 'amber')] }),
          bq: bq(688, 180, { sub: 'shared warehouse' }),
          modePanel: panel(400, 412, 'Choosing batch vs streaming on one Beam DAG', [
            '+ Batch  : workers spin down between runs (cheapest ETL)',
            '> Stream : 24/7 workers + state cost buys ~2 s freshness',
          ], { w: 555 }),
        },
        {
          g2b: link('gcs', 'dfBatch', { tone: 'teal', label: 'batch' }),
          b2bq: link('dfBatch', 'bq', { fromSide: 'r', toSide: 'l', toShift: -12, tone: 'blue', label: 'load job', mid: 0.45 }),
          p2s: link('pubsub', 'dfStream', { tone: 'green', label: 'stream' }),
          s2bq: link('dfStream', 'bq', { fromSide: 'r', toSide: 'l', toShift: 12, tone: 'teal', label: 'Write API', mid: 0.45 }),
        },
        [
          { path: ['g2b', 'b2bq'], kind: 'fetch', rate: 0.6 },
          { path: ['p2s', 's2bq'], kind: 'event', rate: 1.0 },
        ],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap',
      body: [
        `<ul class="takeaways">
          <li><b>Dataflow</b> (<code>dataflow.googleapis.com</code>, <code>roles/dataflow.worker</code>) runs portable <b>Apache Beam</b> <b>DAGs</b> serverlessly across batch and stream.</li>
          <li><b>Streaming Engine</b> offloads window state and shuffle off worker VMs for rapid burst autoscaling.</li>
          <li>Group mobile and distributed streams by <b>event time</b> with <b>fixed</b>, <b>sliding</b>, or <b>session windows</b> rather than arrival clock time.</li>
          <li>Use <b>watermarks</b> and bounded <b>allowed lateness</b> to fold straggler events into prior windows without dropping data.</li>
          <li>Route malformed JSON via <b>Dead-Letter</b> <b>side outputs</b>, and reserve 24/7 streaming for pipelines that genuinely need second-level freshness.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>BigQuery ML & Vertex AI</b>. Training SQL models in place and serving grounded AI on Vertex AI.' },
      metrics: { fresh: 'batch vs 2 s', accuracy: 'unified DAG', badMsgs: 0, workers: 'right-sized' },
      scene: scene(
        {
          gcs: gcs(92, 114, { sub: 'daily/hourly files' }),
          dfBatch: box(382, 114, 'Dataflow Batch', { icon: 'truck', tone: 'blue', sub: 'Dataflow Shuffle · low $', tags: [tag('ephemeral VMs', 'green')] }),
          pubsub: pubsub(92, 248, { sub: 'continuous clicks' }),
          dfStream: box(382, 248, 'Dataflow Stream', { icon: 'split', tone: 'teal', sub: 'Streaming Engine · 24/7', tags: [tag('~2 s fresh', 'amber')] }),
          bq: bq(688, 180, { sub: 'shared warehouse' }),
          modePanel: panel(400, 412, 'Choosing batch vs streaming on one Beam DAG', [
            '+ Batch  : workers spin down between runs (cheapest ETL)',
            '> Stream : 24/7 workers + state cost buys ~2 s freshness',
          ], { w: 555 }),
        },
        {
          g2b: link('gcs', 'dfBatch', { tone: 'teal', label: 'batch' }),
          b2bq: link('dfBatch', 'bq', { fromSide: 'r', toSide: 'l', toShift: -12, tone: 'blue', label: 'load job', mid: 0.45 }),
          p2s: link('pubsub', 'dfStream', { tone: 'green', label: 'stream' }),
          s2bq: link('dfStream', 'bq', { fromSide: 'r', toSide: 'l', toShift: 12, tone: 'teal', label: 'Write API', mid: 0.45 }),
        },
        [
          { path: ['g2b', 'b2bq'], kind: 'fetch', rate: 0.6 },
          { path: ['p2s', 's2bq'], kind: 'event', rate: 1.0 },
        ],
      ),
    },
  ],
};
