import { box, panel, link, tag, scene } from '../../../engine/kit.js';

// The cast: Shoppers/Checkout on the left, Logging/Monitoring/Trace in the center/right.
const shoppers = (x = 84, y = 180, o = {}) => box(x, y, 'Shoppers', { icon: 'users', tone: 'slate', sub: 'checkout flow', ...o });
const checkout = (x = 344, y = 180, o = {}) => box(x, y, 'Checkout API', { icon: 'service', tone: 'blue', sub: 'Cloud Run', ...o });
const sql = (x = 678, y = 180, o = {}) => box(x, y, 'Cloud SQL', { icon: 'db', tone: 'violet', sub: 'orders table', ...o });

export default {
  id: 'observability',
  title: 'Cloud Logging, Monitoring & Trace',
  summary: 'Logs joined by a trace ID, exclusion filters and sinks, SLO burn-rate alerts, and the trace of a slow query.',
  minutes: 10,
  level: 'beginner',
  metrics: [
    { key: 'p99', label: 'Checkout p99', unit: 'ms', better: 'lower' },
    { key: 'budget', label: 'Error budget', unit: '%', better: 'higher' },
    { key: 'logGb', label: 'Log ingest', unit: 'GB/d', better: 'lower' },
    { key: 'view', label: 'Visibility' },
  ],
  legend: [
    ['http', 'checkout / SQL request'],
    ['metric', 'log / metric / span / alert'],
    ['ack', 'kept / routed / fast'],
  ],
  goals: [
    { text: 'Why plain-text logs cannot say which request was slow', step: 1 },
    { text: 'How structured JSON logs and a trace ID tie one request’s lines together', step: 2 },
    { text: 'How exclusion filters and Log Router sinks cut logging cost', step: 4 },
    { text: 'How Cloud Monitoring tracks four golden signals and SLO burn alerts', step: 6 },
    { text: 'How a Cloud Trace waterfall pinpoints a slow SQL span', step: 8 },
  ],
  quiz: [
    {
      q: 'Checkout runs on several Cloud Run instances and logs every error, yet engineers cannot tell which log lines belong to the one slow order. What fixes this?',
      options: [
        'Print the same plain-text lines to stdout instead of stderr',
        'Turn on DEBUG logging so that every line carries more detail',
        'Write JSON log lines that all carry the request’s trace ID',
      ],
      answer: 2,
      why: 'A shared trace ID in <code>logging.googleapis.com/trace</code> lets one filter show every line of one request. Plain text is collected from stdout and stderr alike, and more detail without an ID is only more noise.',
    },
    {
      q: '<code>DEBUG</code> logging is left on in production and Cloud Logging now stores 420 GB a day. What stops the bill fastest without losing INFO and ERROR entries?',
      options: [
        'Shorten the _Default bucket’s retention from 30 days to 7 days',
        'Add an exclusion filter for severity=DEBUG to the _Default sink',
        'Add a sink that copies DEBUG entries to a Cloud Storage bucket',
      ],
      answer: 1,
      why: 'Excluded entries are not stored, so they are not billed, and other severities are untouched. Shorter retention does not help, because the charge is for taking entries in. A second sink only adds a copy.',
    },
    {
      q: 'Why does Nimbus Shop page on-call on the burn rate of its 99.9% SLO instead of whenever CPU crosses 80%?',
      options: [
        'Burn rate rises only when requests miss the latency target in the SLO',
        'Cloud Monitoring has no CPU metric for Cloud Run services to alert on',
        'A burn-rate alert fires before any request has actually been slow',
      ],
      answer: 0,
      why: 'High CPU while Cloud Run scales out is harmless if requests stay fast. Burn rate counts requests that missed the target, so it pages for real user pain, and only after some has happened. Cloud Run does report CPU.',
    },
    {
      q: 'Auditors want Checkout’s payment and sign-in log entries kept for 7 years, cheaply. Nobody will search them day to day. What fits?',
      options: [
        'Leave them in the _Default log bucket with its 30-day retention',
        'Attach each entry to its Cloud Trace span as a custom attribute',
        'Add a sink that routes them to an Archive-class Cloud Storage bucket',
      ],
      answer: 2,
      why: 'A sink copies matching entries to a Cloud Storage bucket, and the Archive class is the cheapest place for data that is rarely read. The <code>_Default</code> bucket deletes entries after 30 days, and Cloud Trace is not an archive.',
    },
    {
      q: 'Checkout logs carry trace <code>8b41</code>, and Cloud Trace shows the outer Cloud Run span, yet the SQL query inside it never appears as a child span. What is missing?',
      options: [
        'Grant Cloud SQL roles/cloudtrace.agent so the database exports spans',
        'Instrument Checkout to propagate context and export child SQL spans',
        'Route Cloud Logging entries into Cloud Trace via a Log Router sink',
      ],
      answer: 1,
      why: 'Cloud Run records the outer HTTP span automatically, while your instrumented app exports child spans using <code>roles/cloudtrace.agent</code> and <code>traceparent</code>. Cloud SQL does not emit Cloud Trace spans itself, and logs never turn into spans via a sink.',
    },
  ],
  steps: [
    {
      short: 'Blind logs',
      chapter: 'problem',
      title: 'Plain-text stderr logs hide which request was slow',
      body: [
        'In this example, shoppers see Checkout’s 99th-percentile latency (<code>p99</code>) hit 1,850 ms, eating into the monthly reliability allowance.',
        '<span class="term">Observability</span> is how well you can infer a system’s internal state from its logs, metrics, and request traces. Checkout prints plain-text lines to <code>stderr</code> across Cloud Run instances with no request ID, hiding whether app code or Cloud SQL stalled.',
      ],
      callout: { kind: 'warn', text: 'Plain-text lines have no request ID, so Cloud Logging cannot group one slow order’s stderr prints.' },
      metrics: { p99: { v: 1850, tone: 'bad' }, budget: { v: 62, tone: 'warn' }, logGb: 40, view: { v: 'blind text', tone: 'bad' } },
      scene: scene(
        {
          shoppers: shoppers(84, 180, { tags: [tag('1,850 ms p99', 'amber')] }),
          checkout: checkout(360, 180, { sub: 'plain stderr prints', tags: [tag('no request ID', 'amber')] }),
          sql: sql(678, 180, { sub: 'slow query?' }),
          info: panel(400, 412, 'Unstructured stderr output', [
            '> [stderr] Payment started',
            '> [stderr] Query took a while',
            '# plain text, no request ID, so one order will not group',
          ], { w: 500 }),
        },
        {
          s2c: link('shoppers', 'checkout', { tone: 'amber', label: '1,850 ms' }),
          c2q: link('checkout', 'sql', { style: 'dashed', label: 'blind SQL' }),
        },
        [
          { path: ['s2c', 'c2q'], kind: 'http', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'JSON',
      chapter: 'solution',
      title: 'Structured JSON logs and a trace ID join one request’s lines',
      body: [
        'A <span class="term">Cloud Logging</span> (<code>logging.googleapis.com</code>) entry has a log name, a resource, and a payload.',
        'Checkout writes <span class="term">structured JSON logs</span>: one JSON object per line on stdout or stderr, which Cloud Logging parses into that payload.',
        'The field <code>logging.googleapis.com/trace</code> ties one order’s lines together. Services that call the Logging API directly need <code>roles/logging.logWriter</code>.',
      ],
      callout: { kind: 'tip', text: 'Cloud Run and GKE parse one-line JSON, lifting severity and logging.googleapis.com/trace onto the LogEntry. message stays the display text.' },
      changes: [
        '+ Cloud Logging',
        '− Shoppers and Cloud SQL',
        '~ Visibility blind text → JSON + trace',
      ],
      metrics: { p99: 1850, budget: 62, logGb: 40, view: 'JSON + trace' },
      scene: scene(
        {
          checkout: checkout(140, 180, { sub: 'structured JSON stdout' }),
          logging: box(566, 180, 'Cloud Logging', { icon: 'bell', tone: 'pink', sub: 'logging.googleapis.com', tags: [tag('trace indexed', 'green')] }),
          info: panel(400, 412, 'Structured JSON log entry', [
            '+ {"severity":"INFO","orderId":"ord-91","ms":1840,',
            '+  "logging.googleapis.com/trace":',
            '+    "projects/nimbus-prod/traces/4bf9...8b41"}',
            '# single-line JSON on stdout/stderr; trace links hops',
          ], { w: 540 }),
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
        'To hunt the slowdown, an engineer enables <code>DEBUG</code> logging in production, dumping full headers and payloads at 420 GB per day here.',
        'That <span class="term">log flood</span> is a surge of low-value lines that buries real errors and drives up ingestion charges.',
      ],
      callout: { kind: 'warn', text: 'Each project gets 50 GiB free per month, then Cloud Logging charges $0.50 per GiB ingested into log buckets.' },
      changes: [
        '~ Checkout API enables DEBUG (420 GB/d)',
        '~ Log ingest 40 → 420 GB/d · Visibility JSON + trace → log flood!',
      ],
      metrics: { p99: 1850, budget: 62, logGb: { v: 420, tone: 'bad' }, view: { v: 'log flood!', tone: 'bad' } },
      scene: scene(
        {
          checkout: checkout(140, 180, { state: 'hot', load: 0.9, sub: 'DEBUG enabled', tags: [tag('420 GB/d!', 'amber')] }),
          logging: box(566, 180, 'Cloud Logging', { icon: 'bell', tone: 'pink', sub: 'logging.googleapis.com', tags: [tag('bill surge', 'amber')] }),
          info: panel(400, 412, 'Production log flood breakdown (example)', [
            '! 92% DEBUG payloads + /healthz noise (388 GB/d)',
            '+  8% INFO / WARN / ERROR ops logs (32 GB/d)',
          ], { w: 520 }),
        },
        {
          c2l: link('checkout', 'logging', { tone: 'amber', label: '420 GB/d flood' }),
        },
        [
          { path: ['c2l'], kind: 'metric', rate: 3.2 },
        ],
      ),
    },
    {
      short: 'Exclude',
      chapter: 'solution',
      title: 'Exclusion filters drop noisy debug logs before billing',
      body: [
        'An <span class="term">exclusion filter</span> on the <code>_Default</code> sink drops matching entries, here <code>severity=DEBUG</code> or health-probe URLs, before they are stored or billed.',
        'That cut leaves 32 GB a day in this example and keeps every INFO, WARN, and ERROR line.',
      ],
      callout: { kind: 'insight', text: 'The _Required bucket stores Admin Activity and System Event audit logs for 400 days, free, and allows no exclusions. The _Default bucket keeps other logs 30 days by default, and its sink drops exclusions before the ingestion charge.' },
      changes: [
        '+ Log Router, Dropped Noise, and _Default Bucket',
        '− Cloud Logging',
        '~ Log ingest 420 → 32 GB/d · Visibility log flood! → filtered',
      ],
      metrics: { p99: 1850, budget: 62, logGb: { v: 32, tone: 'good' }, view: 'filtered' },
      scene: scene(
        {
          checkout: checkout(104, 180, { sub: '420 GB/d raw' }),
          router: box(374, 180, 'Log Router', { icon: 'filter', tone: 'pink', sub: '_Default exclusion' }),
          drop: box(678, 114, 'Dropped Noise', { icon: 'alert', tone: 'slate', state: 'dim', sub: 'DEBUG + /healthz', tags: [tag('$0 billed', 'green')] }),
          bucket: box(678, 246, '_Default Bucket', { icon: 'disk', tone: 'pink', sub: '32 GB/d INFO+ERR', tags: [tag('30 d retention', 'green')] }),
          info: panel(400, 412, 'Pre-ingest exclusion on _Default sink', [
            '! excluded : severity=DEBUG OR httpRequest.requestUrl:"/healthz"',
            '+ kept     : INFO / WARN / ERROR -> 32 GB/d stored',
          ], { w: 560 }),
        },
        {
          c2r: link('checkout', 'router', { tone: 'pink', label: '420 GB/d' }),
          r2d: link('router', 'drop', { fromSide: 'r', toSide: 'l', fromShift: -12, mid: 0.4, style: 'dashed', tone: 'slate', label: '388 GB/d drop' }),
          r2b: link('router', 'bucket', { fromSide: 'r', toSide: 'l', fromShift: 12, mid: 0.4, tone: 'teal', label: '32 GB/d' }),
        },
        [
          { path: ['c2r', 'r2d'], kind: 'metric', rate: 1.0 },
          { path: ['c2r', 'r2b'], kind: 'ack', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Log sinks',
      chapter: 'technique',
      title: 'Log Router sinks route logs to Cloud Storage and BigQuery',
      body: [
        'A <span class="term">Log Router sink</span> copies matching entries to another destination, such as Cloud Storage or BigQuery.',
        'Route compliance records to Cloud Storage Archive for 7-year retention, and export order events to BigQuery for SQL analysis. Sinks evaluate in parallel, so exclude entries from <code>_Default</code> if you want no Logging copy.',
      ],
      callout: { kind: 'tip', text: 'Cloud Logging charges no ingestion fee for logs routed straight to Cloud Storage or BigQuery; only destination storage or query fees apply.' },
      changes: [
        '+ GCS Archive Sink and BigQuery Sink',
        '− Checkout API and Dropped Noise',
        '~ Visibility filtered → routed sinks',
      ],
      metrics: { p99: 1850, budget: 62, logGb: 32, view: 'routed sinks' },
      scene: scene(
        {
          router: box(144, 180, 'Log Router', { icon: 'filter', tone: 'pink', sub: 'parallel sinks' }),
          bucket: box(642, 84, '_Default Bucket', { icon: 'disk', tone: 'pink', sub: '30 d live search' }),
          gcsSink: box(642, 180, 'GCS Archive Sink', { icon: 'disk', tone: 'teal', sub: 'Archive (365-d min)' }),
          bqSink: box(642, 276, 'BigQuery Sink', { icon: 'chart', tone: 'violet', sub: 'SQL trend queries' }),
          info: panel(400, 412, 'Parallel Log Router sinks', [
            '+ _Default : 30-day operational search in Cloud Logging',
            '+ GCS Sink : Archive class for 7-yr compliance (no Logging fee)',
            '+ BQ Sink  : date-sharded tables for SQL trends',
          ], { w: 590 }),
        },
        {
          r2def: link('router', 'bucket', { fromSide: 'r', toSide: 'l', fromShift: -12, mid: 0.35, tone: 'pink', label: '30 d ops', labelAt: 0.72 }),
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
        'Logs capture individual events, whereas <span class="term">Cloud Monitoring</span> (<code>monitoring.googleapis.com</code>) collects numeric time series. Cloud Run reports built-in HTTP and CPU metrics automatically, while apps emit custom metrics via <code>roles/monitoring.metricWriter</code>.',
        'In this example, track the <span class="term">four golden signals</span>: latency (1,850 ms p99), traffic (1,200 req/s), errors (0.04% 5xx), and saturation (DB pool 88% full).',
      ],
      callout: { kind: 'insight', text: 'Time-series metrics aggregate counts and percentiles into compact numeric points, making 28-day trends fast to query even at high traffic.' },
      changes: [
        '+ Checkout API and Cloud Monitoring',
        '− Log Router, _Default Bucket, GCS Archive Sink, and BigQuery Sink',
        '~ Visibility routed sinks → 4 signals',
      ],
      metrics: { p99: 1850, budget: 62, logGb: 32, view: '4 signals' },
      scene: scene(
        {
          checkout: checkout(140, 180, { sub: 'built-in HTTP + CPU' }),
          mon: box(566, 180, 'Cloud Monitoring', { icon: 'bell', tone: 'pink', sub: 'monitoring.googleapis.com', tags: [tag('time-series', 'green')] }),
          info: panel(400, 412, 'Four golden signals (example)', [
            '! Latency    : 1,850 ms p99   (2.0% > 500 ms)',
            '> Traffic    : 1,200 req/s    Errors (5xx): 0.04%',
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
        'Pick a <span class="term">Service Level Indicator</span> (SLI): the share of Checkout requests finishing under 500 ms. Set a 99.9% <span class="term">Service Level Objective</span> (SLO) over 28 days, in this example, leaving a 0.1% <span class="term">error budget</span>.',
        'The meter still shows 62% of that budget left. A <span class="term">burn-rate alert</span> is a policy condition that pages a notification channel when the budget is spent much faster than the SLO allows.',
        'In this example the lookbacks are 1 hour and 5 minutes, not a CPU spike.',
      ],
      callout: { kind: 'tip', text: 'In this example, 2.0% slow against a 0.1% budget is a 20× burn, past a 13.44× page line.' },
      changes: [
        '+ On-Call Alert',
        '~ Checkout API breaches 500 ms target (20× burn)',
        '~ Visibility 4 signals → SLO burn!',
      ],
      metrics: { p99: { v: 1850, tone: 'bad' }, budget: { v: 62, tone: 'warn' }, logGb: 32, view: { v: 'SLO burn!', tone: 'bad' } },
      scene: scene(
        {
          checkout: checkout(104, 180, { state: 'hot', sub: '2.0% > 500 ms' }),
          mon: box(382, 180, 'Cloud Monitoring', { icon: 'bell', tone: 'pink', sub: 'SLO 99.9% < 500 ms', tags: [tag('20x burn rate!', 'red')] }),
          pager: box(678, 180, 'On-Call Alert', { icon: 'mail', tone: 'pink', sub: 'PagerDuty / Slack', tags: [tag('actionable page', 'amber')] }),
          info: panel(400, 412, 'SLO burn-rate alert (example)', [
            '> SLI / SLO  : 99.9% under 500 ms (28 d · 0.1% budget)',
            '! 1h + 5m    : 2.0% slow = 20x burn (> 13.44x) -> page!',
            '# 13.44x page line: 2% of a 28 d budget in 1 h',
          ], { w: 560 }),
        },
        {
          c2m: link('checkout', 'mon', { tone: 'amber', label: '20x burn' }),
          m2p: link('mon', 'pager', { tone: 'pink', label: 'burn page' }),
        },
        [
          { path: ['c2m'], kind: 'metric', rate: 1.0 },
          { path: ['m2p'], kind: 'metric', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Trace',
      chapter: 'solution',
      title: 'Cloud Trace waterfalls pinpoint slow SQL spans',
      body: [
        '<span class="term">Cloud Trace</span> (<code>cloudtrace.googleapis.com</code>) stores one request’s spans together as a trace. Checkout exports timed child <span class="term">spans</span>, each measuring one operation’s start and duration, with <code>roles/cloudtrace.agent</code>.',
        'Cloud Run copies <code>traceparent</code>, or the legacy <code>X-Cloud-Trace-Context</code> header, onto that same trace. In this example the unindexed <code>SELECT</code> takes 1,728 ms of the 1,850 ms total.',
      ],
      callout: { kind: 'insight', text: 'Cloud Run samples automatic traces at most 0.1 requests per second on each instance. Child spans keep the sampled flag when the app forwards traceparent.' },
      changes: [
        '+ Cloud Trace and Cloud SQL',
        '− Cloud Monitoring and On-Call Alert',
        '~ Visibility SLO burn! → trace span',
      ],
      metrics: { p99: { v: 1850, tone: 'bad' }, budget: 62, logGb: 32, view: 'trace span' },
      scene: scene(
        {
          checkout: checkout(104, 214, { sub: 'app + auth: 122 ms' }),
          trace: box(390, 82, 'Cloud Trace', { icon: 'search', tone: 'pink', sub: 'cloudtrace.googleapis.com', tags: [tag('trace 8b41', 'amber')] }),
          sql: sql(678, 214, { state: 'hot', load: 0.94, sub: 'SQL scan: 1,728 ms!', tags: [tag('missing index!', 'amber')] }),
          info: panel(400, 412, 'Trace waterfall (trace 8b41 · example)', [
            '> Checkout GET /order   [==== 1,850 ms ====]',
            '>   |- Auth + handler   [== 122 ms]',
            '!   |- Cloud SQL SELECT [========== 1,728 ms!]',
          ], { w: 520 }),
        },
        {
          c2t: link('checkout', 'trace', { fromSide: 't', toSide: 'l', tone: 'pink', label: 'req + SQL spans', labelAt: 0.72 }),
          c2q: link('checkout', 'sql', { tone: 'amber', label: '1,728 ms' }),
        },
        [
          { path: ['c2q'], kind: 'http', rate: 0.8 },
          { path: ['c2t'], kind: 'metric', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Fixed p99',
      chapter: 'solution',
      title: 'Adding the SQL index cuts p99 latency and restores the budget',
      body: [
        'Engineers add the composite index on <code>orders</code> in Cloud SQL. The SQL span drops from 1,728 ms to 18 ms, bringing Checkout p99 down to 140 ms.',
        'As the bad incident ages out of the 28-day window, error budget headroom recovers to 98%. Metrics alert, traces isolate, and logs explain.',
      ],
      callout: { kind: 'tip', text: 'Keep all three pillars linked by trace ID: Monitoring alerts on SLOs, Trace isolates slow spans, and Logging gives detail.' },
      changes: [
        '+ Cloud Logging and Cloud Monitoring',
        '~ Cloud SQL index shrinks query to 18 ms',
        '~ Checkout p99 1850 → 140 ms · Error budget 62 → 98% · Visibility trace span → correlated',
      ],
      metrics: { p99: { v: 140, tone: 'good' }, budget: { v: 98, tone: 'good' }, logGb: { v: 32, tone: 'good' }, view: { v: 'correlated', tone: 'good' } },
      scene: scene(
        {
          checkout: checkout(104, 176, { sub: '140 ms p99 ok', tags: [tag('healthy', 'green')] }),
          sql: sql(356, 274, { sub: '18 ms indexed', tags: [tag('indexed', 'green')] }),
          logging: box(666, 76, 'Cloud Logging', { icon: 'bell', tone: 'pink', sub: '32 GB/d · trace ID' }),
          mon: box(666, 176, 'Cloud Monitoring', { icon: 'chart', tone: 'pink', sub: '98% budget · 4 signals' }),
          trace: box(666, 274, 'Cloud Trace', { icon: 'search', tone: 'pink', sub: '140 ms waterfall' }),
          info: panel(400, 416, 'Unified GCP observability trio', [
            '+ Cloud Logging    : structured JSON + exclusion filters + sinks',
            '+ Cloud Monitoring : 4 golden signals + SLO burn-rate alerts',
            '+ Cloud Trace      : traceparent spans pinned to trace ID',
          ], { w: 590 }),
        },
        {
          c2q: link('checkout', 'sql', { fromSide: 'r', toSide: 'l', fromShift: 14, mid: 0.42, tone: 'green', label: '18 ms', labelAt: 0.72 }),
          c2l: link('checkout', 'logging', { fromSide: 'r', toSide: 'l', fromShift: -14, mid: 0.62, tone: 'pink', label: 'JSON', labelAt: 0.80 }),
          c2m: link('checkout', 'mon', { fromSide: 'r', toSide: 'l', fromShift: -4, mid: 0.70, tone: 'pink', label: 'SLOs', labelAt: 0.82 }),
          c2t: link('checkout', 'trace', { fromSide: 'r', toSide: 'l', fromShift: 5, mid: 0.72, tone: 'pink', label: 'spans', labelAt: 0.84 }),
        },
        [
          { path: ['c2q'], kind: 'ack', rate: 0.8 },
          { path: ['c2l'], kind: 'metric', rate: 0.7 },
          { path: ['c2m'], kind: 'metric', rate: 0.7 },
          { path: ['c2t'], kind: 'metric', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap',
      body: [
        `<ul class="takeaways">
          <li>Write JSON logs with <code>logging.googleapis.com/trace</code> so <b>Cloud Logging</b> groups each request.</li>
          <li>Drop noise before billing with <b>exclusion filters</b> on <code>_Default</code>; route archives via parallel <b>sinks</b>.</li>
          <li>Track the <b>four golden signals</b> in <b>Cloud Monitoring</b> and page on multi-window <b>SLO burn rate</b>.</li>
          <li>Propagate <code>traceparent</code> into <b>Cloud Trace</b> to isolate slow SQL spans in a waterfall.</li>
          <li>Grant direct emitters <code>roles/logging.logWriter</code>, <code>roles/monitoring.metricWriter</code>, and <code>roles/cloudtrace.agent</code>.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Audit Logs, Cloud Armor & VPC Service Controls</b>. Auditing every API call and stopping credential exfiltration.' },
      metrics: { p99: { v: 140, tone: 'good' }, budget: { v: 98, tone: 'good' }, logGb: { v: 32, tone: 'good' }, view: { v: 'correlated', tone: 'good' } },
      scene: scene(
        {
          checkout: checkout(104, 176, { sub: '140 ms p99 ok', tags: [tag('healthy', 'green')] }),
          sql: sql(356, 274, { sub: '18 ms indexed', tags: [tag('indexed', 'green')] }),
          logging: box(666, 76, 'Cloud Logging', { icon: 'bell', tone: 'pink', sub: '32 GB/d · trace ID' }),
          mon: box(666, 176, 'Cloud Monitoring', { icon: 'chart', tone: 'pink', sub: '98% budget · 4 signals' }),
          trace: box(666, 274, 'Cloud Trace', { icon: 'search', tone: 'pink', sub: '140 ms waterfall' }),
          info: panel(400, 416, 'Unified GCP observability trio', [
            '+ Cloud Logging    : structured JSON + exclusion filters + sinks',
            '+ Cloud Monitoring : 4 golden signals + SLO burn-rate alerts',
            '+ Cloud Trace      : traceparent spans pinned to trace ID',
          ], { w: 590 }),
        },
        {
          c2q: link('checkout', 'sql', { fromSide: 'r', toSide: 'l', fromShift: 14, mid: 0.42, tone: 'green', label: '18 ms', labelAt: 0.72 }),
          c2l: link('checkout', 'logging', { fromSide: 'r', toSide: 'l', fromShift: -14, mid: 0.62, tone: 'pink', label: 'JSON', labelAt: 0.80 }),
          c2m: link('checkout', 'mon', { fromSide: 'r', toSide: 'l', fromShift: -4, mid: 0.70, tone: 'pink', label: 'SLOs', labelAt: 0.82 }),
          c2t: link('checkout', 'trace', { fromSide: 'r', toSide: 'l', fromShift: 5, mid: 0.72, tone: 'pink', label: 'spans', labelAt: 0.84 }),
        },
        [
          { path: ['c2q'], kind: 'ack', rate: 0.8 },
          { path: ['c2l'], kind: 'metric', rate: 0.7 },
          { path: ['c2m'], kind: 'metric', rate: 0.7 },
          { path: ['c2t'], kind: 'metric', rate: 0.7 },
        ],
      ),
    },
  ],
};
