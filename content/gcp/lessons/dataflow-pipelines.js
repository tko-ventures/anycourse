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
    { key: 'accuracy', label: 'Grouped by' },
    { key: 'badMsgs', label: 'Misplaced / lost', better: 'lower' },
    { key: 'workers', label: 'Worker pool' },
  ],
  legend: [
    ['event', 'click / event'],
    ['fetch', 'batch read'],
    ['ack', 'rows written'],
    ['denied', 'wrong hour / dropped late'],
    ['fail', 'crash / malformed'],
  ],
  goals: [
    { text: 'Why a traffic burst fills the memory and shuffle disks of a fixed self-hosted cluster', step: 2 },
    { text: 'How Dataflow runs one Apache Beam pipeline as batch or streaming and autoscales', step: 3 },
    { text: 'How Streaming Engine moves state and shuffle data off worker VMs', step: 4 },
    { text: 'Why processing time puts offline mobile clicks into the wrong hour', step: 5 },
    { text: 'How the watermark, the trigger and allowed lateness decide whether a late click is dropped or emitted', step: 7 },
    { text: 'How a dead-letter side output keeps malformed JSON from stalling a streaming job', step: 8 },
  ],
  quiz: [
    {
      q: 'Shoppers tap “add to cart” in a subway at 10:55, and their phones upload the clicks at 11:08. The hourly report counts them in the 11:00 hour. Which change puts them into the 10:00 total?',
      options: [
        'Keep grouping by arrival time, and allow 30 minutes of lateness on each window',
        'Window by the tap time sent with each click, and allow 30 minutes of lateness',
        'Window by the tap time sent with each click, and keep the default lateness of 0',
      ],
      answer: 1,
      why: 'The clicks belong to 10:00 only if windows use event time. They also arrive after the watermark has passed 11:00, so the window must accept late data: with lateness 0 they are dropped. Lateness on arrival-time windows changes nothing, because by arrival time the clicks are not late.',
    },
    {
      q: 'A flash sale triples the click rate. Why can a job on Streaming Engine add and remove workers faster than a job that keeps state on its workers?',
      options: [
        'Its workers have larger local SSDs, so shuffle data never needs to move',
        'Its workers stay pre-warmed in every zone, so none of them has to boot',
        'Its workers hold no state or shuffle data that would have to move',
      ],
      answer: 2,
      why: 'Streaming Engine keeps state and shuffle data in the Dataflow service backend, so a worker VM is only compute and adding or removing one moves no data. Without it, that data sits on worker disks and has to follow the workers whenever the pool changes.',
    },
    {
      q: 'A buggy app release publishes malformed JSON to Pub/Sub. The parse step of the streaming job throws on every bad message. What happens, and what fixes it?',
      options: [
        'Dataflow retries the bundle without limit and the job stalls; catch the error and emit the message to a side output',
        'Dataflow fails the whole job after four tries; raise the retry limit so that one bad message cannot stop the job',
        'Pub/Sub moves the message to its dead-letter topic after five tries; attach a subscription to that topic to read it',
      ],
      answer: 0,
      why: 'A streaming job retries a failing bundle indefinitely, so one bad message can stall the pipeline; four tries is the rule for batch jobs. Dataflow does not nack a message when your code throws, so a Pub/Sub dead-letter policy never sees the failure. Catch the exception and send the message to a dead-letter side output.',
    },
    {
      q: 'Finance needs one partner invoice report every morning at 06:00. The team runs the Beam pipeline as a streaming job all day. What should they change?',
      options: [
        'Keep the streaming job and cap it at one worker, so that it costs almost nothing',
        'Run the same transforms as a batch job on a schedule, shortly before 06:00',
        'Keep the streaming job and raise allowed lateness to 24 h, so one result is emitted',
      ],
      answer: 1,
      why: 'The report is read once a day, so second-level freshness buys nothing. A batch job starts workers, reads the day’s files, writes the result and stops, with the same Beam transforms. A streaming job runs and is billed around the clock, even with one worker.',
    },
    {
      q: 'The 10:00 window allows 30 minutes of lateness. A click stamped 10:55 reaches Dataflow when the watermark stands at 11:40. What happens to it?',
      options: [
        'It is dropped: the window’s state was discarded when the watermark passed 11:30',
        'It is counted in 10:00: its timestamp of 10:55 lies inside that window’s hour',
        'It is counted in 11:00: that is the window which is open when the click arrives',
      ],
      answer: 0,
      why: 'Allowed lateness is a bound, not a promise. Once the watermark passes the end of the window plus the lateness (11:00 + 30 min), Dataflow discards the window’s state and drops whatever still arrives for it. A longer bound catches more stragglers, but the job holds more state for longer.',
    },
  ],
  steps: [
    {
      short: 'Self-hosted',
      chapter: 'setup',
      title: 'Self-hosted Spark clusters run nightly batch transforms',
      body: [
        'Nimbus Shop’s data team runs its own cluster of 6 VMs with Apache Spark, an open-source data processing engine. Every night it reads the day’s click logs from Cloud Storage and writes tables to BigQuery.',
        'That works for predictable nightly rollups. The price is that reports are up to 24 hours behind what shoppers are doing.',
      ],
      callout: { kind: 'tip', text: 'When daily latency suffices and volume is steady, simple batch ETL covers basic reporting.' },
      metrics: { fresh: '24 h batch', accuracy: 'file date', badMsgs: 0, workers: '6 fixed VMs' },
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
      title: 'A traffic burst fills the memory and shuffle disks of a fixed cluster',
      body: [
        'Nimbus Shop wants live numbers, so the team points the same Spark cluster at a Pub/Sub subscription of shopper clicks. Then a flash sale sends 5× the usual traffic.',
        'Six fixed VMs cannot absorb it. Worker memory fills, and so do the local disks used for the <span class="term">shuffle</span>: regrouping records by key across workers. Tasks crash, and engineers resize VMs by hand at night.',
      ],
      callout: { kind: 'warn', text: 'A fixed cluster leaves two choices: pay for peak capacity all year, or page engineers at every spike.' },
      changes: [
        '+ Pub/Sub Events & Why fixed worker clusters stall on bursts',
        '− GCS Raw Logs & Self-hosted batch ETL baseline',
        '~ Self-Hosted Cluster & Spark Workers: memory and shuffle disks full, tasks crash',
        '~ Freshness 24 h batch → stalled! · Grouped by file date → arrival time · Worker pool 6 fixed VMs → 6 strained!',
      ],
      metrics: { fresh: { v: 'stalled!', tone: 'bad' }, accuracy: 'arrival time', badMsgs: 0, workers: { v: '6 strained!', tone: 'bad' } },
      scene: scene(
        {
          pubsub: pubsub(92, 180, { sub: '5x flash-sale burst' }),
          sparkZone: zone(392, 180, 308, 198, 'Self-Hosted Cluster', { tone: 'red', sub: 'RAM & shuffle full!' }),
          spark: box(392, 186, 'Spark Workers', { icon: 'truck', tone: 'red', state: 'hot', load: 0.96, sub: 'RAM full · disks full', tags: [tag('manual resize!', 'red')] }),
          bq: bq(694, 180, { state: 'dim', sub: 'writes stalled' }),
          opsPanel: panel(400, 412, 'Why fixed worker clusters stall on bursts', [
            '! 5x clickstream spike fills worker RAM & local shuffle disk',
            '! shuffle crashes require manual cluster resizing & restarts',
          ], { w: 550 }),
        },
        {
          p2s: link('pubsub', 'spark', { tone: 'amber', label: '5x burst' }),
          s2b: link('spark', 'bq', { style: 'fail', label: 'tasks crash' }),
        },
        [
          { path: ['p2s'], kind: 'event', rate: 3 },
          { path: ['s2b'], kind: 'fail', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Dataflow',
      chapter: 'solution',
      title: 'Dataflow runs Apache Beam pipelines with no cluster to manage',
      body: [
        'Replace the cluster with <span class="term">Dataflow</span> (<code>dataflow.googleapis.com</code>), Google Cloud’s managed service for running data pipelines. There is no cluster to size.',
        '<span class="term">Apache Beam</span> is the SDK that describes the work as transforms. A <span class="term">runner</span> is the system that executes a Beam pipeline. You arrange the transforms in a <span class="term">DAG</span>: a directed acyclic graph. The same transforms run as a batch job over files or as a streaming job over Pub/Sub.',
        'Dataflow starts the worker VMs. In this example autoscaling is on, so the pool grows from 3 to 16. The workers run as a service account that holds <code>roles/dataflow.worker</code>.',
      ],
      callout: { kind: 'insight', text: 'Dataflow is one runner. The same Beam code can also run on Spark or Flink.' },
      changes: [
        '+ Dataflow Runner, Beam DAG Workers & Unified Apache Beam DAG on Dataflow',
        '− Self-Hosted Cluster, Spark Workers & Why fixed worker clusters stall on bursts',
        '~ BigQuery receives rows about 2 s after the click (example)',
        '~ Freshness stalled! → ~2 s stream · Worker pool 6 strained! → 3→16 auto',
      ],
      metrics: { fresh: { v: '~2 s stream', tone: 'good' }, accuracy: 'arrival time', badMsgs: 0, workers: { v: '3→16 auto', tone: 'good' } },
      scene: scene(
        {
          pubsub: pubsub(92, 180, { sub: 'live shopper clicks' }),
          dfZone: zone(392, 180, 308, 206, 'Dataflow Runner', { tone: 'teal', sub: 'roles/dataflow.worker' }),
          dag: box(392, 186, 'Beam DAG Workers', { icon: 'split', tone: 'teal', sub: 'autoscales 3 -> 16 VMs', tags: [tag('unified batch/stream', 'green')] }),
          bq: bq(694, 180, { sub: 'Storage Write API', tags: [tag('~2 s fresh', 'green')] }),
          dfPanel: panel(400, 412, 'Unified Apache Beam DAG on Dataflow', [
            '+ one Beam DAG runs both batch GCS & streaming Pub/Sub',
            '+ Dataflow starts worker VMs and adds more as load grows',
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
        'Each worker keeps shuffle data and pipeline state on its own disks. <span class="term">State</span> is every result still being collected, such as an hour’s running count. Adding or removing a worker means moving that data.',
        '<span class="term">Streaming Engine</span> moves shuffle data and pipeline state off the worker VMs and into the Dataflow service backend. Workers no longer hold that data. They need less CPU, memory and disk (2–8 smaller VMs in this example), and autoscaling reacts faster to a burst.',
        'It is on by default in the Python and Go SDKs. In Java you pass <code>--enableStreamingEngine</code>. With it on, streaming autoscaling is the default. Without it, you turn autoscaling on yourself.',
      ],
      callout: { kind: 'tip', text: 'Batch jobs get the same from <b>Dataflow Shuffle</b>, on by default: shuffle data lives in the service, not on worker disks.' },
      changes: [
        '+ Dataflow Streaming Job, Stateless Workers, Engine State + Shuffle & Streaming Engine offloads worker state',
        '− Dataflow Runner, Beam DAG Workers & Unified Apache Beam DAG on Dataflow',
        '~ Worker pool 3→16 auto → 2–8 + Engine',
      ],
      metrics: { fresh: '~2 s stream', accuracy: 'arrival time', badMsgs: 0, workers: '2–8 + Engine' },
      scene: scene(
        {
          pubsub: pubsub(92, 182, { sub: 'Pub/Sub stream' }),
          seZone: zone(398, 182, 356, 240, 'Dataflow Streaming Job', { tone: 'teal', sub: 'Streaming Engine on' }),
          workersBox: box(398, 126, 'Stateless Workers', { icon: 'truck', tone: 'teal', sub: '2–8 small VMs' }),
          stateSvc: box(398, 242, 'Engine State + Shuffle', { icon: 'layers', tone: 'blue', sub: 'Dataflow service backend', tags: [tag('faster autoscaling', 'green')] }),
          bq: bq(696, 182, { sub: 'Storage Write API' }),
          sePanel: panel(400, 414, 'Streaming Engine offloads worker state', [
            '+ state and shuffle data leave the worker VM disks',
            '+ adding or removing a worker moves no data',
          ], { w: 545 }),
        },
        {
          p2w: link('pubsub', 'workersBox', { tone: 'green', label: 'events' }),
          w2s: link('workersBox', 'stateSvc', { fromSide: 'b', toSide: 't', heads: 'both', tone: 'blue', label: 'state' }),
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
      title: 'Processing time puts offline mobile clicks into the wrong hour',
      body: [
        'Shoppers tap products in a subway at <code>10:55</code>, with no signal. Their phones queue 18 clicks and upload them after the hour has turned: 12 at <code>11:01</code> and 6 at <code>11:08</code>.',
        'The pipeline groups by <span class="term">processing time</span>: the moment a message arrives and a worker handles it. All 18 clicks are counted in the <code>11:00</code> hour, and the <code>10:00</code> hour never gets them.',
      ],
      callout: { kind: 'warn', text: 'Processing time depends on network delays and backlog. Hourly numbers go wrong whenever a client reconnects late, and nothing fails or is logged.' },
      changes: [
        '+ Mobile Shoppers, Dataflow (Proc Time), 10:00 Bucket, 11:00 Bucket & Why processing time distorts hourly buckets',
        '− Pub/Sub Events, Dataflow Streaming Job, Stateless Workers, Engine State + Shuffle, BigQuery & Streaming Engine offloads worker state',
        '~ Misplaced / lost 0 → 18: all 18 clicks counted in the wrong hour',
        '~ Freshness ~2 s stream → hourly',
      ],
      metrics: { fresh: 'hourly', accuracy: { v: 'arrival time', tone: 'bad' }, badMsgs: { v: 18, tone: 'bad' }, workers: '2–8 + Engine' },
      scene: scene(
        {
          shoppers: box(100, 180, 'Mobile Shoppers', { icon: 'users', tone: 'slate', sub: 'tap 10:55 · send 11:01+' }),
          worker: box(396, 180, 'Dataflow (Proc Time)', { icon: 'clock', tone: 'red', sub: 'uses the arrival time', tags: [tag('18 clicks misplaced', 'red')] }),
          b10: box(686, 114, '10:00 Bucket', { icon: 'chart', tone: 'slate', state: 'dim', sub: 'missing 18 clicks' }),
          b11: box(686, 248, '11:00 Bucket', { icon: 'chart', tone: 'red', sub: '+18 wrong-hour!', tags: [tag('hourly total wrong', 'red')] }),
          skewPanel: panel(400, 412, 'Why processing time distorts hourly buckets', [
            '! 18 clicks tapped at 10:55 arrive at 11:01 and 11:08',
            '! processing-time grouping inflates 11:00 and starves 10:00',
          ], { w: 555 }),
        },
        {
          s2w: link('shoppers', 'worker', { tone: 'amber', label: 'after 11:00' }),
          w2b10: link('worker', 'b10', { fromSide: 'r', toSide: 'l', fromShift: -12, style: 'off', label: '0 added', mid: 0.45 }),
          w2b11: link('worker', 'b11', { fromSide: 'r', toSide: 'l', fromShift: 12, tone: 'red', label: '18 wrong hour', mid: 0.45 }),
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
        'Group by <span class="term">event time</span> instead: the moment the shopper tapped, which the app sends with every click. Dataflow assigns each click to a <span class="term">window</span>, a slice of event time.',
        '<span class="term">Fixed windows</span> are equal slices that do not overlap, such as each hour. <span class="term">Sliding windows</span> overlap: the last 5 minutes, every minute. <span class="term">Session windows</span> follow one shopper and close after a gap, such as 10 quiet minutes.',
        'All 18 clicks now aim at the <code>10:00</code> window. The 12 sent at <code>11:01</code> get in before Dataflow closes it. The 6 sent at <code>11:08</code> come too late and are dropped.',
      ],
      callout: { kind: 'tip', text: 'A Pub/Sub read stamps each message with its publish time unless told otherwise. Send the tap time as a message attribute and name it in the read: <code>withTimestampAttribute</code> in Java, <code>timestamp_attribute</code> in Python.' },
      changes: [
        '+ Dataflow (Event Time) & Event-time fixed, sliding & session windows',
        '− Dataflow (Proc Time) & Why processing time distorts hourly buckets',
        '~ 10:00 Bucket gets the 12 clicks sent at 11:01 · 11:00 Bucket becomes Late Stragglers: the 6 sent at 11:08 are dropped',
        '~ Grouped by arrival time → event time · Misplaced / lost 18 → 6',
      ],
      metrics: { fresh: 'hourly', accuracy: { v: 'event time', tone: 'good' }, badMsgs: { v: 6, tone: 'warn' }, workers: '2–8 + Engine' },
      scene: scene(
        {
          shoppers: box(100, 180, 'Mobile Shoppers', { icon: 'users', tone: 'slate', sub: 'event_ts = 10:55' }),
          worker: box(396, 180, 'Dataflow (Event Time)', { icon: 'split', tone: 'teal', sub: 'fixed / sliding / session', tags: [tag('routes by event_ts', 'green')] }),
          b10: box(686, 114, '10:00 Bucket', { icon: 'chart', tone: 'violet', sub: '12 clicks counted', tags: [tag('correct hour', 'green')] }),
          b11: box(686, 248, 'Late Stragglers', { icon: 'alert', tone: 'red', state: 'down', sub: '6 arrived after close', tags: [tag('dropped!', 'red')] }),
          winPanel: panel(400, 412, 'Event-time fixed, sliding & session windows', [
            '+ fixed (1h), sliding (5m every 1m), session (10m gap)',
            '! window already closed: the 6 sent at 11:08 are dropped',
          ], { w: 550 }),
        },
        {
          s2w: link('shoppers', 'worker', { tone: 'teal', label: 'ts=10:55' }),
          w2b10: link('worker', 'b10', { fromSide: 'r', toSide: 'l', fromShift: -12, tone: 'green', label: '12 ok', mid: 0.45 }),
          w2b11: link('worker', 'b11', { fromSide: 'r', toSide: 'l', fromShift: 12, style: 'fail', label: '6 too late', mid: 0.45 }),
        },
        [
          { path: ['s2w', 'w2b10'], kind: 'event', rate: 0.9 },
          { path: ['w2b11'], kind: 'denied', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Watermark',
      chapter: 'technique',
      title: 'The watermark closes a window; allowed lateness lets stragglers in',
      body: [
        'A <span class="term">watermark</span> is a running estimate of the event time up to which all data has arrived. Here it passes <code>11:00</code> at about 11:02. A <span class="term">trigger</span> is the rule for when a window emits, and the default one then outputs the count of 12.',
        'A record that arrives after the watermark passed the window end is <span class="term">late data</span>. <span class="term">Allowed lateness</span> is how long past the window end late data is still kept, and the default is 0, so late data is dropped. With 30 minutes, state stays until the watermark reaches <code>11:30</code>, and the trigger emits the 6 on arrival. Each emitted result is a <span class="term">pane</span>.',
      ],
      callout: { kind: 'tip', text: 'The default pane discards what already fired, so this one is the 6 new clicks, and a sink that adds them reaches 18. Accumulating panes repeat the full 18, so the sink must overwrite the first result.' },
      changes: [
        '+ 10:00 Window, BigQuery & Watermark + allowed lateness updates',
        '− Dataflow (Event Time), 10:00 Bucket, Late Stragglers & Event-time fixed, sliding & session windows',
        '~ Grouped by event time → event +30 m (30 minutes of allowed lateness) · Misplaced / lost 6 → 0',
      ],
      metrics: { fresh: 'hourly', accuracy: { v: 'event +30 m', tone: 'good' }, badMsgs: { v: 0, tone: 'good' }, workers: '2–8 + Engine' },
      scene: scene(
        {
          shoppers: box(100, 182, 'Mobile Shoppers', { icon: 'users', tone: 'slate', sub: 'last 6 sent at 11:08' }),
          winLog: log(398, 182, '10:00 Window', {
            slots: 6,
            to: 6,
            offsets: false,
            labelAt: 'top',
            cells: { '0-3': 'dim', '4-5': 'hot' },
            marks: [mark(4, 'watermark at 11:00', 'amber'), mark(6, 'state kept to 11:30', 'green', 'bottom')],
            sub: '1 cell = 3 clicks',
          }),
          bq: bq(692, 182, { sub: 'panes 12, then 6', tags: [tag('0 dropped', 'green')] }),
          wmPanel: panel(400, 412, 'Watermark + allowed lateness updates', [
            '+ watermark passes 11:00 -> first pane 12',
            '+ default late pane is 6; sink adds to 18',
          ], { w: 560 }),
        },
        {
          s2w: link('shoppers', 'winLog', { tone: 'teal', label: '10:55 ts' }),
          w2b: link('winLog', 'bq', { tone: 'green', label: '12, then 6' }),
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
      title: 'A side output sets malformed JSON aside so the job keeps running',
      body: [
        'A broken app release starts sending malformed JSON, and the parse step throws. A streaming job retries failed work without limit, so one bad message can stall the whole pipeline.',
        'Catch the error instead. A <span class="term">ParDo</span> is the Beam transform that runs your code on each element. A <span class="term">side output</span> is a tagged output besides a ParDo’s main output, a <code>TupleTag</code> in Java.',
        'Valid clicks go on to BigQuery. A <span class="term">dead-letter</span> bucket keeps malformed records in Cloud Storage so someone can inspect and replay them.',
      ],
      callout: { kind: 'warn', text: 'A Pub/Sub dead-letter topic does not help here. Dataflow does not nack a message when your code throws, and Google advises against combining the two. Dead-letter inside the pipeline instead.' },
      changes: [
        '+ Pub/Sub Events, Beam ParDo Split, Dead-Letter Bucket & Dead-letter side output stops the retry loop',
        '− Mobile Shoppers, 10:00 Window & Watermark + allowed lateness updates',
        '~ BigQuery now receives only the clicks that parse',
      ],
      metrics: { fresh: 'hourly', accuracy: 'event +30 m', badMsgs: 0, workers: '2–8 + Engine' },
      scene: scene(
        {
          pubsub: pubsub(92, 180, { sub: 'valid + broken JSON' }),
          pardo: box(374, 180, 'Beam ParDo Split', { icon: 'split', tone: 'teal', sub: 'main + side output', tags: [tag('try / catch', 'green')] }),
          bq: bq(688, 114, { sub: 'valid clicks', tags: [tag('healthy flow', 'green')] }),
          dlq: box(688, 248, 'Dead-Letter Bucket', { icon: 'alert', tone: 'amber', sub: 'malformed JSON, kept', tags: [tag('job keeps running', 'green')] }),
          dlqPanel: panel(400, 412, 'Dead-letter side output stops the retry loop', [
            '+ main output  -> valid clicks stream into BigQuery',
            '+ side output  -> malformed JSON saved to Cloud Storage',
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
      title: 'Streaming buys freshness at a 24/7 cost; batch runs only when needed',
      body: [
        'The Beam transforms are the same in both modes, so choosing between them is a question of cost and freshness, not of code.',
        'A streaming job keeps workers and state alive around the clock. Here that freshness is ~2 s. A batch job starts workers, reads the files, writes the result and stops. Where an hourly or daily report is enough, batch costs far less.',
      ],
      callout: { kind: 'tip', text: 'Keep allowed lateness as short as the business allows: every window still open is state the streaming job has to hold and pay for.' },
      changes: [
        '+ GCS Raw Logs, Dataflow Batch, Dataflow Stream & Choosing batch vs streaming on one Beam DAG',
        '− Beam ParDo Split, Dead-Letter Bucket & Dead-letter side output stops the retry loop',
        '~ BigQuery is the sink for both modes',
        '~ Freshness hourly → batch vs 2 s · Worker pool 2–8 + Engine → run vs 24/7',
      ],
      metrics: { fresh: 'batch vs 2 s', accuracy: 'event +30 m', badMsgs: 0, workers: 'run vs 24/7' },
      scene: scene(
        {
          gcs: gcs(92, 114, { sub: 'daily/hourly files' }),
          dfBatch: box(382, 114, 'Dataflow Batch', { icon: 'truck', tone: 'blue', sub: 'starts, runs, stops', tags: [tag('workers per run', 'green')] }),
          pubsub: pubsub(92, 248, { sub: 'continuous clicks' }),
          dfStream: box(382, 248, 'Dataflow Stream', { icon: 'split', tone: 'teal', sub: 'Streaming Engine · 24/7', tags: [tag('~2 s fresh', 'amber')] }),
          bq: bq(688, 180, { sub: 'shared warehouse' }),
          modePanel: panel(400, 412, 'Choosing batch vs streaming on one Beam DAG', [
            '+ Batch  : workers exist only while a run lasts',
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
          <li><b>Dataflow</b> (<code>dataflow.googleapis.com</code>) runs <b>Apache Beam</b> pipelines as batch or streaming jobs on worker VMs it starts and scales; their service account needs <code>roles/dataflow.worker</code>.</li>
          <li><b>Streaming Engine</b> keeps state and shuffle data in the service backend, so workers are compute only and autoscaling reacts faster.</li>
          <li>Group by <b>event time</b>, sent by the client and named in the Pub/Sub read, in <b>fixed</b>, <b>sliding</b> or <b>session windows</b>. Processing time puts late uploads into the wrong hour.</li>
          <li>The <b>watermark</b> passes the window end and the default <b>trigger</b> emits. <b>Allowed lateness</b>, 0 by default, lets a later pane carry stragglers.</li>
          <li>Catch bad records and send them to a <b>dead-letter</b> <b>side output</b>. Stream only what needs second-level freshness; run the rest as batch.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>BigQuery ML & Vertex AI</b>. Training SQL models in place and serving grounded AI on Vertex AI.' },
      metrics: { fresh: 'batch vs 2 s', accuracy: 'event +30 m', badMsgs: 0, workers: 'run vs 24/7' },
      scene: scene(
        {
          gcs: gcs(92, 114, { sub: 'daily/hourly files' }),
          dfBatch: box(382, 114, 'Dataflow Batch', { icon: 'truck', tone: 'blue', sub: 'starts, runs, stops', tags: [tag('workers per run', 'green')] }),
          pubsub: pubsub(92, 248, { sub: 'continuous clicks' }),
          dfStream: box(382, 248, 'Dataflow Stream', { icon: 'split', tone: 'teal', sub: 'Streaming Engine · 24/7', tags: [tag('~2 s fresh', 'amber')] }),
          bq: bq(688, 180, { sub: 'shared warehouse' }),
          modePanel: panel(400, 412, 'Choosing batch vs streaming on one Beam DAG', [
            '+ Batch  : workers exist only while a run lasts',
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
