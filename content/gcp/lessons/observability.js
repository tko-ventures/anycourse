import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// The cast: Shoppers/Checkout on the left, Logging/Monitoring/Trace in the center/right.
const shoppers = (x = 84, y = 180, o = {}) => box(x, y, 'Shoppers', { icon: 'users', tone: 'slate', sub: 'checkout flow', ...o });
const checkout = (x = 344, y = 180, o = {}) => box(x, y, 'Checkout API', { icon: 'service', tone: 'blue', sub: 'Cloud Run', ...o });
const sql = (x = 678, y = 180, o = {}) => box(x, y, 'Cloud SQL', { icon: 'db', tone: 'violet', sub: 'orders table', ...o });

export default {
  id: 'observability',
  title: 'Cloud Logging, Monitoring & Trace',
  summary: 'Correlate structured JSON logs, trim ingestion bills with sinks, alert on SLO burn, and trace slow SQL spans.',
  minutes: 10,
  level: 'beginner',
  metrics: [
    { key: 'p99', label: 'Checkout p99', unit: 'ms', better: 'lower' },
    { key: 'budget', label: 'Error budget', unit: '%', better: 'higher' },
    { key: 'logGb', label: 'Log ingest', unit: 'GB/d', better: 'lower' },
    { key: 'view', label: 'Visibility' },
  ],
  legend: [
    ['http', 'checkout request'],
    ['metric', 'logs / metrics / trace'],
    ['ack', 'healthy / routed'],
    ['denied', 'debug flood / SLO burn'],
    ['fail', 'p99 spike / excluded'],
  ],
  goals: [
    { text: 'Why unstructured stderr prints hinder observability across distributed hops', step: 1 },
    { text: 'How Cloud Logging correlates structured JSON logs with trace IDs', step: 2 },
    { text: 'How exclusion filters and Log Router sinks cut logging cost', step: 4 },
    { text: 'How Cloud Monitoring tracks four golden signals and SLO burn alerts', step: 6 },
    { text: 'How Cloud Trace span waterfalls pinpoint slow SQL queries', step: 8 },
  ],
  quiz: [
    {
      q: 'Checkout logs errors across multiple Cloud Run containers, yet engineers cannot tell which shopper order triggered a slow Cloud SQL lock. What fixes this?',
      options: [
        'Write larger multi-line ASCII stack traces straight to stderr',
        'Increase Cloud Run max instances so containers restart less often',
        'Emit structured JSON logs sharing a Cloud Trace correlation ID',
      ],
      answer: 2,
      why: 'Structured JSON logs carrying the request trace ID let Cloud Logging group every container log line and link straight into Cloud Trace spans.',
    },
    {
      q: 'A team accidentally leaves verbose <code>DEBUG</code> logs enabled in production, blowing up Cloud Logging ingestion to 420 GB/day. How do you stop the bill fast without losing errors?',
      options: [
        'Delete old log rows manually after Cloud Logging finishes indexing them',
        'Add a Log Router exclusion filter dropping severity DEBUG before ingest',
        'Disable Cloud Logging API so Checkout stops emitting stdout entirely',
      ],
      answer: 1,
      why: 'Exclusion filters evaluate before Cloud Logging charges for ingestion, dropping noisy debug traffic while keeping INFO and ERROR entries intact.',
    },
    {
      q: 'Why does Nimbus Shop page on-call engineers on a 99.9% SLO error-budget burn rate instead of paging whenever CPU briefly crosses 80%?',
      options: [
        'Burn-rate alerts fire only when shopper latency or errors threaten SLOs',
        'Cloud Monitoring cannot collect CPU utilization metrics on Cloud Run',
        'SLO alerts automatically fix unindexed SQL queries without human action',
      ],
      answer: 0,
      why: 'High CPU during normal autoscaling is harmless if requests stay fast. Burn-rate alerts focus paging strictly on user-facing SLO erosion.',
    },
    {
      q: 'Compliance requires keeping raw Checkout security logs for 7 years at minimal cost without paying for daily full-text log search. Which sink fits best?',
      options: [
        'Keep every raw byte inside the default 30-day Cloud Logging bucket',
        'Stream every log entry into Cloud Trace as a custom span attribute',
        'Configure a Log Router sink exporting logs to Cloud Storage Archive',
      ],
      answer: 2,
      why: 'A Log Router sink exports matching logs directly to Cloud Storage without Cloud Logging ingestion or indexing charges, ideal for multi-year retention.',
    },
  ],
  steps: [
    {
      short: 'Blind logs',
      chapter: 'problem',
      title: 'Unstructured stderr prints hinder distributed observability',
      body: [
        'Shoppers complain Checkout feels sluggish (<code>p99</code> hits 1,850 ms), slowly draining the monthly error budget.',
        'Checkout prints plain-text lines to <code>stderr</code> across replicas without request IDs. That lack of <span class="term">observability</span> hides whether Cloud Run or Cloud SQL stalled.',
      ],
      callout: { kind: 'warn', text: 'Interleaved plain text across ephemeral containers cannot stitch one shopper request to its database query.' },
      metrics: { p99: { v: 1850, tone: 'bad' }, budget: { v: 62, tone: 'warn' }, logGb: 40, view: { v: 'blind text', tone: 'bad' } },
      scene: scene(
        {
          shoppers: shoppers(84, 180, { tags: [tag('1,850 ms p99!', 'red')] }),
          checkout: checkout(360, 180, { sub: 'plain stderr prints', tags: [tag('no request ID', 'amber')] }),
          sql: sql(678, 180, { sub: 'slow query?' }),
          blindPanel: panel(400, 412, 'Unstructured stderr output', [
            '! [stderr] Payment started',
            '! [stderr] Query took a while',
            '# cannot tell which container served which shopper',
          ], { w: 500 }),
        },
        {
          s2c: link('shoppers', 'checkout', { tone: 'red', label: '1,850 ms' }),
          c2q: link('checkout', 'sql', { style: 'dashed', label: 'blind SQL' }),
        },
        [
          { path: ['s2c', 'c2q'], kind: 'http', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'JSON logs',
      chapter: 'solution',
      title: 'Cloud Logging correlates structured JSON logs with trace IDs',
      body: [
        'Checkout switches to <span class="term">structured JSON logs</span> on stdout, ingested by <span class="term">Cloud Logging</span> (<code>logging.googleapis.com</code>) via <code>roles/logging.logWriter</code>.',
        'Including a shared <code>trace</code> field binds every log message from a request together so engineers filter one order cleanly.',
      ],
      callout: { kind: 'tip', text: 'Cloud Run and GKE parse one-line JSON written to stdout automatically into severity, payload, and trace fields.' },
      changes: [
        '+ Cloud Logging and Structured JSON log format panel',
        '− Shoppers, Cloud SQL and Unstructured stderr output panel hidden',
        '~ Visibility blind text → JSON + trace',
      ],
      metrics: { p99: 1850, budget: 62, logGb: 40, view: 'JSON + trace' },
      scene: scene(
        {
          checkout: checkout(140, 180, { sub: 'roles/logging.logWriter' }),
          logging: box(566, 180, 'Cloud Logging', { icon: 'bell', tone: 'pink', sub: 'logging.googleapis.com', tags: [tag('trace indexed', 'green')] }),
          jsonPanel: panel(400, 412, 'Structured JSON log format', [
            '+ {"severity":"INFO","orderId":"ord-91","ms":1840,',
            '+  "trace":"projects/nimbus-prod/traces/8b41"}',
            '# filter all hops for trace=8b41 in Logs Explorer',
          ], { w: 530 }),
        },
        {
          c2l: link('checkout', 'logging', { tone: 'pink', label: 'JSON stdout' }),
        },
        [
          { path: ['c2l'], kind: 'metric', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Log flood',
      chapter: 'problem',
      title: 'Verbose debug logs spike daily Cloud Logging ingestion bills',
      body: [
        'To hunt the slowdown, an engineer enables <code>DEBUG</code> logging in production, dumping full headers and payloads at 420 GB per day.',
        'That <span class="term">log flood</span> buries real errors under noise and drives up Cloud Logging ingestion charges quickly.',
      ],
      callout: { kind: 'warn', text: 'Cloud Logging bills per gigabyte ingested above the free allotment, so unthrottled debug logs burn cash fast.' },
      changes: [
        '+ Production log flood breakdown panel',
        '− Structured JSON log format panel hidden',
        '~ Checkout API floods 420 GB/d DEBUG logs into Cloud Logging',
        '~ Log ingest 40 → 420 GB/d · Visibility JSON + trace → log flood!',
      ],
      metrics: { p99: 1850, budget: 62, logGb: { v: 420, tone: 'bad' }, view: { v: 'log flood!', tone: 'bad' } },
      scene: scene(
        {
          checkout: checkout(140, 180, { state: 'hot', load: 0.9, sub: 'DEBUG enabled', tags: [tag('420 GB/day!', 'red')] }),
          logging: box(566, 180, 'Cloud Logging', { icon: 'bell', tone: 'red', sub: 'ingestion bill spike', tags: [tag('bill surge', 'red')] }),
          floodPanel: panel(400, 412, 'Production log flood breakdown', [
            '! 92% DEBUG payloads + health-check noise (388 GB/d)',
            '+  8% INFO + ERROR entries needed for ops (32 GB/d)',
          ], { w: 520 }),
        },
        {
          c2l: link('checkout', 'logging', { tone: 'red', label: '420 GB/d flood' }),
        },
        [
          { path: ['c2l'], kind: 'denied', rate: 2.2 },
        ],
      ),
    },
    {
      short: 'Exclusions',
      chapter: 'solution',
      title: 'Exclusion filters drop noisy debug logs before billing',
      body: [
        'Add an <span class="term">exclusion filter</span> on the Log Router <code>_Default</code> sink matching <code>severity="DEBUG"</code> and load-balancer health probes.',
        'Exclusion filters discard matching entries before Cloud Logging stores or bills them, cutting daily ingestion back to 32 GB while keeping every error.',
      ],
      callout: { kind: 'insight', text: 'Filtering at the Log Router avoids paying ingestion fees for noise you never intend to search.' },
      changes: [
        '+ Log Router, Dropped Noise, _Default Bucket and Pre-ingest exclusion filter panel',
        '− Cloud Logging and Production log flood breakdown panel hidden',
        '~ Log ingest 420 → 32 GB/d · Visibility log flood! → filtered',
      ],
      metrics: { p99: 1850, budget: 62, logGb: { v: 32, tone: 'good' }, view: 'filtered' },
      scene: scene(
        {
          checkout: checkout(104, 180, { sub: '420 GB/d raw' }),
          router: box(374, 180, 'Log Router', { icon: 'filter', tone: 'pink', sub: 'exclusion filter' }),
          drop: box(678, 114, 'Dropped Noise', { icon: 'alert', tone: 'slate', state: 'dim', sub: 'severity=DEBUG', tags: [tag('0 $ billed', 'green')] }),
          bucket: box(678, 246, '_Default Bucket', { icon: 'disk', tone: 'teal', sub: '32 GB/d INFO+ERR', tags: [tag('30 d hot', 'green')] }),
          exPanel: panel(400, 412, 'Pre-ingest exclusion filter', [
            '! excluded : severity="DEBUG" OR resource="/healthz"',
            '+ kept     : INFO / WARN / ERROR -> 32 GB/d stored',
          ], { w: 520 }),
        },
        {
          c2r: link('checkout', 'router', { tone: 'pink', label: '420 GB/d' }),
          r2d: link('router', 'drop', { fromSide: 'r', toSide: 'l', fromShift: -12, mid: 0.4, style: 'fail', label: '92% drop' }),
          r2b: link('router', 'bucket', { fromSide: 'r', toSide: 'l', fromShift: 12, mid: 0.4, tone: 'teal', label: '32 GB/d' }),
        },
        [
          { path: ['c2r', 'r2d'], kind: 'fail', rate: 1.0 },
          { path: ['c2r', 'r2b'], kind: 'ack', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Log sinks',
      chapter: 'technique',
      title: 'Log Router sinks route cold archives to GCS and SQL to BigQuery',
      body: [
        'Attach a <span class="term">Log Router sink</span> to send streams outside Cloud Logging’s 30-day default retention without duplicate indexing.',
        'Route compliance records to Cloud Storage for long-term cold archiving and export structured order events to BigQuery for SQL trend analysis.',
      ],
      callout: { kind: 'tip', text: 'Cloud Storage sinks let you archive raw JSON logs for years at object-storage prices without full-text indexing fees.' },
      changes: [
        '+ GCS Archive Sink, BigQuery Sink and Multi-destination Log Router sinks panel',
        '− Checkout API, Dropped Noise and Pre-ingest exclusion filter panel hidden',
        '~ Visibility filtered → routed sinks',
      ],
      metrics: { p99: 1850, budget: 62, logGb: 32, view: 'routed sinks' },
      scene: scene(
        {
          router: box(144, 180, 'Log Router', { icon: 'filter', tone: 'pink', sub: '32 GB/d matched' }),
          bucket: box(642, 84, '_Default Bucket', { icon: 'disk', tone: 'blue', sub: '30 d live search' }),
          gcsSink: box(642, 180, 'GCS Archive Sink', { icon: 'disk', tone: 'teal', sub: '7-yr cold compliance' }),
          bqSink: box(642, 276, 'BigQuery Sink', { icon: 'chart', tone: 'violet', sub: 'SQL trend queries' }),
          sinkPanel: panel(400, 412, 'Multi-destination Log Router sinks', [
            '+ _Default : 30-day operational debugging in Console',
            '+ GCS Sink : cheap Archive class compliance retention',
            '+ BQ Sink  : ad-hoc SQL over latency & error trends',
          ], { w: 540 }),
        },
        {
          r2def: link('router', 'bucket', { fromSide: 'r', toSide: 'l', fromShift: -12, mid: 0.35, tone: 'blue', label: '30 d ops', labelAt: 0.72 }),
          r2gcs: link('router', 'gcsSink', { fromSide: 'r', toSide: 'l', tone: 'teal', label: 'cold sink' }),
          r2bq: link('router', 'bqSink', { fromSide: 'r', toSide: 'l', fromShift: 12, mid: 0.35, tone: 'violet', label: 'SQL sink', labelAt: 0.72 }),
        },
        [
          { path: ['r2def'], kind: 'metric', rate: 0.7 },
          { path: ['r2gcs'], kind: 'ack', rate: 0.7 },
          { path: ['r2bq'], kind: 'ack', rate: 0.7 },
        ],
      ),
    },
    {
      short: '4 signals',
      chapter: 'technique',
      title: 'Cloud Monitoring tracks the four golden signals',
      body: [
        'Logs show single events, whereas <span class="term">Cloud Monitoring</span> (<code>monitoring.googleapis.com</code>) collects numeric time series emitted via <code>roles/monitoring.metricWriter</code>.',
        'Monitor the <span class="term">four golden signals</span>: latency (1,850 ms p99), traffic rate (1,200 req/s), error ratio (1.4%), and CPU or pool saturation.',
      ],
      callout: { kind: 'insight', text: 'Metrics stay tiny and constant in storage regardless of traffic volume, making 28-day trends fast to query.' },
      changes: [
        '+ Checkout API, Cloud Monitoring and Four golden signals panel',
        '− Log Router, _Default Bucket, GCS Archive Sink, BigQuery Sink and Multi-destination Log Router sinks panel hidden',
        '~ Visibility routed sinks → 4 signals',
      ],
      metrics: { p99: 1850, budget: 62, logGb: 32, view: '4 signals' },
      scene: scene(
        {
          checkout: checkout(140, 180, { sub: 'roles/monitoring.metricWriter' }),
          mon: box(566, 180, 'Cloud Monitoring', { icon: 'bell', tone: 'pink', sub: 'monitoring.googleapis.com', tags: [tag('time-series', 'green')] }),
          sigPanel: panel(400, 412, 'Four golden signals', [
            '! Latency    : 1,850 ms p99   (SLO target < 500 ms)',
            '> Traffic    : 1,200 req/s    Errors: 1.4%',
            '> Saturation : DB pool 88% full',
          ], { w: 540 }),
        },
        {
          c2m: link('checkout', 'mon', { tone: 'pink', label: 'metric samples' }),
        },
        [
          { path: ['c2m'], kind: 'metric', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'SLO burn',
      chapter: 'solution',
      title: 'Alert on SLO burn rate instead of noisy CPU spikes',
      body: [
        'Define a <span class="term">Service Level Objective</span> (SLO): 99.9% of Checkout requests must finish under 500 ms over a 28-day window.',
        'Rather than paging on brief CPU blips, configure a <span class="term">burn-rate alert</span> that pages on-call only when Checkout drains its error budget fast.',
      ],
      callout: { kind: 'tip', text: 'A 2% failure rate drains the 28-day 99.9% SLO allowance 20 times faster than steady state, catching real shopper pain immediately.' },
      changes: [
        '+ On-Call Alert and SLO error-budget burn alert panel',
        '− Four golden signals panel hidden',
        '~ Error budget enters rapid burn alert · Visibility 4 signals → SLO burn!',
      ],
      metrics: { p99: { v: 1850, tone: 'bad' }, budget: { v: 62, tone: 'bad' }, logGb: 32, view: { v: 'SLO burn!', tone: 'bad' } },
      scene: scene(
        {
          checkout: checkout(104, 180, { state: 'hot', sub: '1,850 ms p99' }),
          mon: box(382, 180, 'Cloud Monitoring', { icon: 'bell', tone: 'red', sub: 'SLO 99.9% < 500 ms', tags: [tag('20x burn rate!', 'red')] }),
          pager: box(678, 180, 'On-Call Alert', { icon: 'mail', tone: 'pink', sub: 'PagerDuty / Slack', tags: [tag('actionable page', 'amber')] }),
          sloPanel: panel(400, 412, 'SLO error-budget burn alert', [
            '> target    : 99.9% under 500 ms (28-day window)',
            '! burn alert: 62% budget remaining -> page on-call',
          ], { w: 530 }),
        },
        {
          c2m: link('checkout', 'mon', { tone: 'red', label: 'p99 breach' }),
          m2p: link('mon', 'pager', { tone: 'pink', label: 'burn page' }),
        },
        [
          { path: ['c2m', 'm2p'], kind: 'denied', rate: 1.0 },
        ],
      ),
    },
    {
      short: 'Cloud Trace',
      chapter: 'solution',
      title: 'Cloud Trace waterfalls pinpoint slow SQL spans',
      body: [
        'Now open <span class="term">Cloud Trace</span> (<code>cloudtrace.googleapis.com</code>), where Checkout records timed <span class="term">spans</span> via <code>roles/cloudtrace.agent</code> using the exact trace ID from JSON logs.',
        'The trace waterfall exposes an unindexed <code>SELECT</code> in Cloud SQL consuming 1,710 ms out of the 1,850 ms total.',
      ],
      callout: { kind: 'insight', text: 'Cloud Trace connects directly to Cloud Logging trace IDs so you jump from a slow request log straight to the offending span.' },
      changes: [
        '+ Cloud Trace, Cloud SQL and Trace waterfall (trace 8b41) panel',
        '− Cloud Monitoring, On-Call Alert and SLO error-budget burn alert panel hidden',
        '~ Visibility SLO burn! → trace span',
      ],
      metrics: { p99: { v: 1850, tone: 'bad' }, budget: 62, logGb: 32, view: 'trace span' },
      scene: scene(
        {
          checkout: checkout(104, 224, { sub: 'app logic: 80 ms' }),
          trace: box(382, 88, 'Cloud Trace', { icon: 'search', tone: 'pink', sub: 'cloudtrace.googleapis.com', tags: [tag('trace 8b41', 'amber')] }),
          sql: sql(678, 224, { state: 'hot', load: 0.94, sub: 'SQL scan: 1,710 ms!', tags: [tag('missing index!', 'red')] }),
          trPanel: panel(400, 412, 'Trace waterfall (trace 8b41)', [
            '> Checkout GET /order  [==== 1,850 ms ====]',
            '>   |- Auth verify     [= 30 ms]',
            '!   |- Cloud SQL query [========== 1,710 ms!]',
          ], { w: 500 }),
        },
        {
          c2t: link('checkout', 'trace', { fromSide: 't', toSide: 'l', tone: 'pink', label: 'spans', labelAt: 0.72 }),
          c2q: link('checkout', 'sql', { tone: 'red', label: '1,710 ms' }),
          q2t: link('sql', 'trace', { fromSide: 't', toSide: 'r', tone: 'pink', label: 'SQL span', labelAt: 0.72 }),
        },
        [
          { path: ['c2q'], kind: 'fail', rate: 0.9 },
          { path: ['c2t'], kind: 'metric', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Fixed p99',
      chapter: 'solution',
      title: 'Adding the SQL index cuts p99 latency and restores the budget',
      body: [
        'Engineers add the composite index on <code>orders</code> in Cloud SQL. The SQL span shrinks from 1,710 ms to 18 ms, bringing Checkout p99 down to 140 ms.',
        'As the bad incident ages out of the 28-day window, error budget headroom recovers to 98%. Metrics alert, traces isolate, and logs explain.',
      ],
      callout: { kind: 'tip', text: 'Keep all three pillars linked by trace ID: Monitoring alerts on SLOs, Trace isolates slow spans, and Logging gives detail.' },
      changes: [
        '+ Cloud Logging, Cloud Monitoring and Unified GCP observability trio panel',
        '− Trace waterfall (trace 8b41) panel hidden',
        '~ Cloud SQL index shrinks span to 18 ms · Checkout p99 1850 → 140 ms · Error budget 62 → 98% · Visibility trace span → correlated',
      ],
      metrics: { p99: { v: 140, tone: 'good' }, budget: { v: 98, tone: 'good' }, logGb: { v: 32, tone: 'good' }, view: { v: 'correlated', tone: 'good' } },
      scene: scene(
        {
          checkout: checkout(104, 180, { sub: '140 ms p99 ok', tags: [tag('healthy', 'green')] }),
          sql: sql(340, 260, { sub: '18 ms indexed', tags: [tag('indexed', 'green')] }),
          logging: box(666, 86, 'Cloud Logging', { icon: 'bell', tone: 'pink', sub: '32 GB/d · trace ID' }),
          mon: box(666, 180, 'Cloud Monitoring', { icon: 'chart', tone: 'pink', sub: '98% budget · 4 signals' }),
          trace: box(666, 274, 'Cloud Trace', { icon: 'search', tone: 'pink', sub: '140 ms waterfall' }),
          triPanel: panel(400, 412, 'Unified GCP observability trio', [
            '+ Cloud Logging    : structured JSON + exclusion filters + sinks',
            '+ Cloud Monitoring : 4 golden signals + SLO burn-rate alerts',
            '+ Cloud Trace      : distributed spans pinned to trace ID',
          ], { w: 580 }),
        },
        {
          c2q: link('checkout', 'sql', { fromSide: 'b', toSide: 'l', tone: 'green', label: '18 ms' }),
          c2l: link('checkout', 'logging', { fromSide: 'r', toSide: 'l', fromShift: -12, mid: 0.4, tone: 'pink', label: 'JSON', labelAt: 0.72 }),
          c2m: link('checkout', 'mon', { fromSide: 'r', toSide: 'l', tone: 'pink', label: 'SLOs' }),
          q2t: link('sql', 'trace', { fromSide: 'r', toSide: 'l', tone: 'pink', label: 'spans' }),
        },
        [
          { path: ['c2q'], kind: 'ack', rate: 0.8 },
          { path: ['c2l'], kind: 'metric', rate: 0.7 },
          { path: ['c2m'], kind: 'metric', rate: 0.7 },
          { path: ['q2t'], kind: 'metric', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap',
      body: [
        `<ul class="takeaways">
          <li>Write <b>structured JSON logs</b> with a shared <code>trace</code> ID so <b>Cloud Logging</b> (<code>logging.googleapis.com</code>) correlates distributed hops.</li>
          <li>Drop verbose <code>DEBUG</code> noise using pre-ingestion <b>exclusion filters</b> and route archives to GCS or BigQuery via <b>Log Router sinks</b>.</li>
          <li>Use <b>Cloud Monitoring</b> (<code>monitoring.googleapis.com</code>) to track the <b>four golden signals</b> and page on <b>SLO burn rate</b>.</li>
          <li>Inspect <b>Cloud Trace</b> (<code>cloudtrace.googleapis.com</code>) span waterfalls to isolate slow SQL queries or downstream RPCs.</li>
          <li>Scope emitters cleanly with <code>roles/logging.logWriter</code>, <code>roles/monitoring.metricWriter</code>, and <code>roles/cloudtrace.agent</code>.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Audit Logs, Cloud Armor & VPC Service Controls</b>. Auditing every API call and stopping credential exfiltration.' },
      metrics: { p99: { v: 140, tone: 'good' }, budget: { v: 98, tone: 'good' }, logGb: { v: 32, tone: 'good' }, view: { v: 'correlated', tone: 'good' } },
      scene: scene(
        {
          checkout: checkout(104, 180, { sub: '140 ms p99 ok', tags: [tag('healthy', 'green')] }),
          sql: sql(340, 260, { sub: '18 ms indexed', tags: [tag('indexed', 'green')] }),
          logging: box(666, 86, 'Cloud Logging', { icon: 'bell', tone: 'pink', sub: '32 GB/d · trace ID' }),
          mon: box(666, 180, 'Cloud Monitoring', { icon: 'chart', tone: 'pink', sub: '98% budget · 4 signals' }),
          trace: box(666, 274, 'Cloud Trace', { icon: 'search', tone: 'pink', sub: '140 ms waterfall' }),
          triPanel: panel(400, 412, 'Unified GCP observability trio', [
            '+ Cloud Logging    : structured JSON + exclusion filters + sinks',
            '+ Cloud Monitoring : 4 golden signals + SLO burn-rate alerts',
            '+ Cloud Trace      : distributed spans pinned to trace ID',
          ], { w: 580 }),
        },
        {
          c2q: link('checkout', 'sql', { fromSide: 'b', toSide: 'l', tone: 'green', label: '18 ms' }),
          c2l: link('checkout', 'logging', { fromSide: 'r', toSide: 'l', fromShift: -12, mid: 0.4, tone: 'pink', label: 'JSON', labelAt: 0.72 }),
          c2m: link('checkout', 'mon', { fromSide: 'r', toSide: 'l', tone: 'pink', label: 'SLOs' }),
          q2t: link('sql', 'trace', { fromSide: 'r', toSide: 'l', tone: 'pink', label: 'spans' }),
        },
        [
          { path: ['c2q'], kind: 'ack', rate: 0.8 },
          { path: ['c2l'], kind: 'metric', rate: 0.7 },
          { path: ['c2m'], kind: 'metric', rate: 0.7 },
          { path: ['q2t'], kind: 'metric', rate: 0.7 },
        ],
      ),
    },
  ],
};
