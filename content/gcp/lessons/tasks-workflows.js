import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// The cast: Nimbus Shop triggers on the left, GCP messaging/orchestration tools in center, targets on right.
const checkout = (x = 92, y = 184, o = {}) => box(x, y, 'Checkout API', { icon: 'service', tone: 'blue', sub: 'Cloud Run', ...o });
const billing = (x = 668, y = 80, o = {}) => box(x, y, 'Billing', { icon: 'card', tone: 'green', sub: 'charges card', ...o });
const fulfill = (x = 668, y = 184, o = {}) => box(x, y, 'Fulfillment', { icon: 'truck', tone: 'teal', sub: 'packs order', ...o });
const analytics = (x = 668, y = 288, o = {}) => box(x, y, 'Analytics', { icon: 'chart', tone: 'violet', sub: 'tracks BI', ...o });

export default {
  id: 'tasks-workflows',
  title: 'Cloud Tasks, Eventarc & Workflows',
  summary: 'Choose between Pub/Sub fan-out, Cloud Tasks queues, Eventarc triggers, and stateful Cloud Workflows sagas.',
  minutes: 10,
  level: 'intermediate',
  metrics: [
    { key: 'pattern', label: 'Async pattern' },
    { key: 'control', label: 'Dispatch control' },
    { key: 'iam', label: 'IAM role' },
    { key: 'tool', label: 'Tool chosen' },
  ],
  legend: [
    ['event', 'Pub/Sub / CloudEvent'],
    ['http', 'task / HTTP call'],
    ['ack', 'succeeded / ok'],
    ['token', 'OIDC / IAM auth'],
    ['meta', 'workflow state'],
    ['denied', 'rate flood / risk'],
    ['fail', 'failed / rollback'],
  ],
  goals: [
    { text: 'When Cloud Pub/Sub fits many-to-many event broadcasts', step: 1 },
    { text: 'How Cloud Tasks enforces rate limits, delays, and HTTP retries', step: 3 },
    { text: 'How Eventarc routes CloudEvents directly to Cloud Run services', step: 5 },
    { text: 'How Cloud Workflows orchestrates stateful steps with retries', step: 7 },
    { text: 'How saga compensation rolls back partial work on step failure', step: 8 },
    { text: 'How to trade decoupling against control across all four async tools', step: 9 },
  ],
  quiz: [
    {
      q: 'Nimbus Shop sends tracking webhooks to a partner shipping API capped strictly at 20 requests per second, plus a 24-hour delayed review email task. Which tool fits best?',
      options: [
        'Cloud Tasks with max-dispatches-per-second set to 20 and scheduleTime delays',
        'A raw Cloud Pub/Sub topic broadcasting burst events straight to the partner API',
        'Eventarc triggers listening to Cloud Audit Logs whenever shippers connect',
      ],
      answer: 0,
      why: 'Cloud Tasks gives producers explicit point-to-point queue control over dispatch rate, concurrency limits, scheduled future delays, and targeted HTTP retries.',
    },
    {
      q: 'Whenever a merchant uploads a product photo into Cloud Storage, a Cloud Run image resizer must process it automatically without writing cron pollers. Which service wires this up?',
      options: [
        'Cloud Workflows polling Cloud Storage bucket object listings every ten seconds',
        'Eventarc routing Cloud Storage CloudEvents straight to the Cloud Run service',
        'Cloud Tasks enqueuing manual HTTP tasks from the merchant web browser client',
      ],
      answer: 1,
      why: 'Eventarc filters native Google Cloud events like storage object finalization and pushes standardized CloudEvents directly to Cloud Run with roles/eventarc.eventReceiver.',
    },
    {
      q: 'An order flow must reserve stock, charge a card, and book shipping in sequence, releasing the reserved stock if the card declines. Why pick Cloud Workflows over topic chains?',
      options: [
        'Workflows disables all HTTP retries so declined charges fail silently immediately',
        'Pub/Sub topics cannot deliver JSON payloads larger than ten bytes to Cloud Run',
        'Workflows tracks central step state and runs try/except compensation rollbacks',
      ],
      answer: 2,
      why: 'Cloud Workflows keeps execution state, retries, branching, and explicit saga compensation in one declarative orchestrator instead of scattering logic across topics.',
    },
    {
      q: 'Checkout simply announces that an order was placed so Billing, Fulfillment, Analytics, and future services can each react independently. Why keep Pub/Sub instead of Workflows?',
      options: [
        'Pub/Sub lets new subscriber teams attach without editing Checkout or a workflow',
        'Cloud Workflows forbids calling more than one HTTP service inside an execution',
        'Pub/Sub automatically enforces a 20 req/s cap across every downstream subscriber',
      ],
      answer: 0,
      why: 'Pub/Sub keeps publishers completely unaware of downstream consumers, whereas Workflows tightly couples the orchestrator definition to every target step.',
    },
  ],
  steps: [
    {
      short: 'Pub/Sub',
      chapter: 'setup',
      title: 'Pub/Sub fits many-to-many event broadcasts cleanly',
      body: [
        'Cloud Pub/Sub (<code>pubsub.googleapis.com</code>) shines for many-to-many broadcasts: Checkout publishes an order event once, and independent teams pull or receive their own copy.',
        'Checkout stays completely unaware of Billing, Fulfillment, and Analytics, giving maximum decoupling when multiple services react to the same fact.',
      ],
      callout: { kind: 'tip', text: 'Start with Pub/Sub whenever one event needs multiple independent subscribers or high-throughput streaming.' },
      metrics: { pattern: 'many-to-many', control: 'topic fan-out', iam: 'pubsub.publisher', tool: 'Cloud Pub/Sub' },
      scene: scene(
        {
          checkout: checkout(92, 184, { sub: 'publishes once' }),
          topic: box(366, 184, 'orders Topic', { icon: 'layers', tone: 'green', sub: 'pubsub.googleapis.com' }),
          billing: billing(668, 80),
          fulfill: fulfill(668, 184),
          analytics: analytics(668, 288),
          psPanel: panel(400, 424, 'When Cloud Pub/Sub is the right fit', [
            '+ many-to-many broadcast : 1 publisher -> N independent subs',
            '+ Checkout has zero knowledge of who subscribes later',
          ], { w: 540 }),
        },
        {
          c2t: link('checkout', 'topic', { tone: 'green', label: 'publish' }),
          t2b: link('topic', 'billing', { fromSide: 'r', toSide: 'l', fromShift: -12, mid: 0.45, tone: 'green', label: 'copy 1', labelAt: 0.7 }),
          t2f: link('topic', 'fulfill', { fromSide: 'r', toSide: 'l', tone: 'teal', label: 'copy 2', labelAt: 0.65 }),
          t2a: link('topic', 'analytics', { fromSide: 'r', toSide: 'l', fromShift: 12, mid: 0.45, tone: 'violet', label: 'copy 3', labelAt: 0.7 }),
        },
        [
          { path: ['c2t', 't2b'], kind: 'event', rate: 0.8 },
          { path: ['c2t', 't2f'], kind: 'event', rate: 0.8 },
          { path: ['c2t', 't2a'], kind: 'event', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Rate flood',
      chapter: 'problem',
      title: 'Broadcast messaging slams rate-limited partner webhooks',
      body: [
        'Now Checkout must notify an external partner shipping webhook that allows at most 20 requests per second.',
        'During a 500 req/s flash sale, pushing events directly out of an unthrottled broadcast saturates the partner API, triggering HTTP 429 failures and dropped updates.',
      ],
      callout: { kind: 'warn', text: 'Pub/Sub optimizes for fast fan-out, not per-queue dispatch caps or delayed future HTTP execution.' },
      changes: [
        '+ Partner Webhook & Why broadcast floods rate-limited targets',
        '− Billing, Fulfillment, Analytics & When Cloud Pub/Sub is the right fit',
        '~ orders Topic floods Partner Webhook at 500/s',
        '~ Async pattern many-to-many → 1-to-1 burst · Dispatch control topic fan-out → 500/s flood! · IAM role pubsub.publisher → unthrottled · Tool chosen Cloud Pub/Sub → Pub/Sub misfit',
      ],
      metrics: { pattern: '1-to-1 burst', control: { v: '500/s flood!', tone: 'bad' }, iam: 'unthrottled', tool: { v: 'Pub/Sub misfit', tone: 'bad' } },
      scene: scene(
        {
          checkout: checkout(92, 184, { sub: '500 req/s flash sale' }),
          topic: box(366, 184, 'orders Topic', { icon: 'layers', tone: 'red', sub: 'unthrottled push' }),
          partner: box(668, 184, 'Partner Webhook', { icon: 'globe', tone: 'red', state: 'down', sub: 'max 20/s -> 429!' }),
          capPanel: panel(400, 424, 'Why broadcast floods rate-limited targets', [
            '! flash sale pushes 500 req/s straight into 20/s webhook',
            '! needs producer-side rate limits & scheduled future runs',
          ], { w: 545 }),
        },
        {
          c2t: link('checkout', 'topic', { tone: 'amber', label: '500/s burst' }),
          t2p: link('topic', 'partner', { style: 'fail', label: '429 rate hit!' }),
        },
        [
          { path: ['c2t'], kind: 'event', rate: 1.2 },
          { path: ['t2p'], kind: 'fail', rate: 1.5 },
        ],
      ),
    },
    {
      short: 'Cloud Tasks',
      chapter: 'solution',
      title: 'Cloud Tasks adds rate limits, delays, and targeted retries',
      body: [
        'Use <span class="term">Cloud Tasks</span> (<code>cloudtasks.googleapis.com</code>), GCP’s explicit point-to-point <span class="term">task queue</span> where the producer chooses the exact target HTTP endpoint and payload.',
        'Checkout holds <code>roles/cloudtasks.enqueuer</code> to push jobs into <code>partner-queue</code>, capping dispatch at 20 tasks/s. Each task supports <code>scheduleTime</code> delays (+24 h reminders), backoff retries, and OIDC auth tokens.',
      ],
      callout: { kind: 'insight', text: 'Unlike Pub/Sub where subscribers control intake, Cloud Tasks lets the producer control rate limits, concurrency, and timing.' },
      changes: [
        '+ Cloud Tasks Queue & Producer-controlled HTTP task queue',
        '− orders Topic & Why broadcast floods rate-limited targets',
        '~ Partner Webhook recovers smoothly at 20/s',
        '~ Async pattern 1-to-1 burst → 1-to-1 queue · Dispatch control 500/s flood! → 20/s + schedule · IAM role unthrottled → cloudtasks.enqueuer · Tool chosen Pub/Sub misfit → Cloud Tasks',
      ],
      metrics: { pattern: '1-to-1 queue', control: { v: '20/s + schedule', tone: 'good' }, iam: 'cloudtasks.enqueuer', tool: { v: 'Cloud Tasks', tone: 'good' } },
      scene: scene(
        {
          checkout: checkout(86, 184, { sub: 'cloudtasks.enqueuer' }),
          queue: box(382, 184, 'Cloud Tasks Queue', { icon: 'clock', tone: 'green', sub: 'cloudtasks.googleapis.com', tags: [tag('max 20/s · +24h delay', 'green')] }),
          partner: box(686, 184, 'Partner Webhook', { icon: 'globe', tone: 'teal', sub: '200 OK · steady', tags: [tag('0 dropped', 'green')] }),
          taskPanel: panel(400, 424, 'Producer-controlled HTTP task queue', [
            '+ max-dispatches-per-second = 20 smooths flash-sale spikes',
            '+ supports scheduleTime delays, OIDC headers & HTTP retries',
          ], { w: 555 }),
        },
        {
          c2q: link('checkout', 'queue', { tone: 'green', label: 'enqueue' }),
          q2p: link('queue', 'partner', { tone: 'teal', label: '20/s + OIDC' }),
        },
        [
          { path: ['c2q'], kind: 'http', rate: 1.1 },
          { path: ['q2p'], kind: 'http', bounce: true, back: 'ack', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Polling gap',
      chapter: 'problem',
      title: 'Polling buckets or audit logs wastes compute and misses changes',
      body: [
        'Next, Nimbus Shop needs an <code>Image Resizer</code> Cloud Run service to wake up on Cloud Storage photo uploads. It also needs security alerts when Cloud Audit Logs record IAM edits.',
        'Running custom cron pollers against storage APIs and log sinks wastes compute on empty checks and adds detection lag.',
      ],
      callout: { kind: 'warn', text: 'Custom polling glue breaks silently when schemas shift and turns idle intervals into continuous API bills.' },
      changes: [
        '+ Cloud Storage, Cloud Audit Logs, Cron Poller, Image Resizer & Why custom event polling fails',
        '− Checkout API, Cloud Tasks Queue, Partner Webhook & Producer-controlled HTTP task queue',
        '~ Async pattern 1-to-1 queue → GCP state poll · Dispatch control 20/s + schedule → cron poll waste · IAM role cloudtasks.enqueuer → ad-hoc pollers · Tool chosen Cloud Tasks → custom poller',
      ],
      metrics: { pattern: 'GCP state poll', control: { v: 'cron poll waste', tone: 'bad' }, iam: 'ad-hoc pollers', tool: { v: 'custom poller', tone: 'bad' } },
      scene: scene(
        {
          gcs: box(102, 118, 'Cloud Storage', { icon: 'disk', tone: 'teal', sub: 'storage.googleapis.com' }),
          audit: box(102, 248, 'Cloud Audit Logs', { icon: 'bell', tone: 'pink', sub: 'logging.googleapis.com' }),
          poller: box(386, 184, 'Cron Poller', { icon: 'clock', tone: 'red', state: 'hot', sub: 'polls every 60 s', tags: [tag('wasted calls', 'red')] }),
          resizer: box(672, 184, 'Image Resizer', { icon: 'service', tone: 'blue', sub: 'Cloud Run (lags)' }),
          pollPanel: panel(400, 424, 'Why custom event polling fails', [
            '! constant LIST / log queries burn quota during 0 uploads',
            '! custom adapters drift across GCS, Audit Logs & Pub/Sub',
          ], { w: 545 }),
        },
        {
          g2p: link('gcs', 'poller', { fromSide: 'r', toSide: 'l', toShift: -10, style: 'dashed', tone: 'red', label: 'empty LIST' }),
          a2p: link('audit', 'poller', { fromSide: 'r', toSide: 'l', toShift: 10, style: 'dashed', tone: 'red', label: 'lag 60 s' }),
          p2r: link('poller', 'resizer', { tone: 'amber', label: 'delayed run' }),
        },
        [
          { path: ['g2p'], kind: 'denied', rate: 0.9 },
          { path: ['a2p'], kind: 'denied', rate: 0.9 },
          { path: ['p2r'], kind: 'http', rate: 0.5 },
        ],
      ),
    },
    {
      short: 'Eventarc',
      chapter: 'solution',
      title: 'Eventarc routes CloudEvents from GCP services to Cloud Run',
      body: [
        'Replace the poller with <span class="term">Eventarc</span> (<code>eventarc.googleapis.com</code>), GCP’s managed event router that captures native state changes and delivers them as standardized <span class="term">CloudEvents</span>.',
        'A trigger filters upload or Audit Log events and calls <code>Image Resizer</code> on Cloud Run directly. The trigger service account uses <code>roles/eventarc.eventReceiver</code> plus <code>roles/run.invoker</code>.',
      ],
      callout: { kind: 'tip', text: 'Eventarc handles transport and CloudEvents wrapping automatically across GCS, Cloud Audit Logs, and custom sources.' },
      changes: [
        '+ Eventarc Trigger & Standardized CloudEvents routing',
        '− Cron Poller & Why custom event polling fails',
        '~ Image Resizer receives real-time CloudEvents on upload',
        '~ Async pattern GCP state poll → event router · Dispatch control cron poll waste → CloudEvents push · IAM role ad-hoc pollers → eventarc.eventReceiver · Tool chosen custom poller → Eventarc',
      ],
      metrics: { pattern: 'event router', control: { v: 'CloudEvents push', tone: 'good' }, iam: 'eventarc.eventReceiver', tool: { v: 'Eventarc', tone: 'good' } },
      scene: scene(
        {
          gcs: box(102, 118, 'Cloud Storage', { icon: 'disk', tone: 'teal', sub: 'object finalized' }),
          audit: box(102, 248, 'Cloud Audit Logs', { icon: 'bell', tone: 'pink', sub: 'IAM policy change' }),
          eventarc: box(386, 184, 'Eventarc Trigger', { icon: 'split', tone: 'green', sub: 'eventarc.googleapis.com', tags: [tag('eventReceiver', 'amber')] }),
          resizer: box(672, 184, 'Image Resizer', { icon: 'service', tone: 'blue', sub: 'run.googleapis.com', tags: [tag('roles/run.invoker', 'green')] }),
          eaPanel: panel(400, 424, 'Standardized CloudEvents routing', [
            '+ matches event filters -> pushes CloudEvent HTTP POST',
            '+ zero polling loops; Cloud Run scales from 0 on demand',
          ], { w: 545 }),
        },
        {
          g2e: link('gcs', 'eventarc', { fromSide: 'r', toSide: 'l', toShift: -10, tone: 'teal', label: 'object event' }),
          a2e: link('audit', 'eventarc', { fromSide: 'r', toSide: 'l', toShift: 10, tone: 'pink', label: 'audit event' }),
          e2r: link('eventarc', 'resizer', { tone: 'green', label: 'CloudEvent' }),
        },
        [
          { path: ['g2e', 'e2r'], kind: 'event', bounce: true, back: 'ack', rate: 0.9 },
          { path: ['a2e', 'e2r'], kind: 'event', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'Topic chain',
      chapter: 'problem',
      title: 'Chaining multi-step order sagas across topics hides failures',
      body: [
        'Now an international order needs three steps in sequence: reserve stock, charge the card, and book shipping. If charging fails, stock must be released.',
        'Wiring that flow via <span class="term">event choreography</span> across disconnected Pub/Sub topics scatters saga state across services, hiding where an order stalled and complicating rollbacks.',
      ],
      callout: { kind: 'warn', text: 'Choreography works well for independent reactions, yet multi-step transactions with rollback quickly turn brittle.' },
      changes: [
        '+ Checkout API, Reserve Stock, Topic A, Charge Card, Topic B, Book Shipping & Choreography loses central saga state',
        '− Cloud Storage, Cloud Audit Logs, Eventarc Trigger, Image Resizer & Standardized CloudEvents routing',
        '~ Async pattern event router → choreography · Dispatch control CloudEvents push → no central state · IAM role eventarc.eventReceiver → scattered roles · Tool chosen Eventarc → topic chain',
      ],
      metrics: { pattern: 'choreography', control: { v: 'no central state', tone: 'bad' }, iam: 'scattered roles', tool: { v: 'topic chain', tone: 'bad' } },
      scene: scene(
        {
          checkout: checkout(72, 184, { sub: 'starts chain' }),
          reserve: box(254, 108, 'Reserve Stock', { icon: 'box', tone: 'teal', sub: 'step 1 ok' }),
          topA: box(394, 248, 'Topic A', { icon: 'layers', tone: 'red', sub: 'hidden state' }),
          charge: box(534, 108, 'Charge Card', { icon: 'card', tone: 'red', state: 'down', sub: 'card declined!' }),
          topB: box(534, 248, 'Topic B', { icon: 'layers', tone: 'slate', state: 'dim', sub: 'never reached' }),
          ship: box(706, 184, 'Book Shipping', { icon: 'truck', tone: 'slate', state: 'dim', sub: 'blocked' }),
          chorPanel: panel(400, 424, 'Choreography loses central saga state', [
            '! stock stays locked because Charge Card failure has no undo',
            '! debugging order state requires stitching 4 service logs',
          ], { w: 555 }),
        },
        {
          c2r: link('checkout', 'reserve', { fromSide: 't', toSide: 'l', tone: 'teal', label: '1. lock' }),
          r2a: link('reserve', 'topA', { fromSide: 'b', toSide: 'l', tone: 'amber', label: 'emit' }),
          a2c: link('topA', 'charge', { fromSide: 'r', toSide: 'l', style: 'fail', label: '2. fails!' }),
          c2b: link('charge', 'topB', { fromSide: 'b', toSide: 't', style: 'off' }),
          b2s: link('topB', 'ship', { fromSide: 'r', toSide: 'l', style: 'off' }),
        },
        [
          { path: ['c2r', 'r2a'], kind: 'event', rate: 0.7 },
          { path: ['a2c'], kind: 'fail', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Workflows',
      chapter: 'solution',
      title: 'Cloud Workflows orchestrates stateful steps and retries',
      body: [
        'Move the order flow into <span class="term">Cloud Workflows</span> (<code>workflows.googleapis.com</code>), a serverless <span class="term">orchestrator</span> defined in YAML or JSON.',
        'Checkout uses <code>roles/workflows.invoker</code> to launch an execution. Workflows calls Reserve Stock, branches on success to Charge Card with built-in HTTP retries, and books shipping while tracking step state centrally.',
      ],
      callout: { kind: 'insight', text: 'Orchestration puts the entire multi-step sequence, branching rules, and retry policies in one readable definition.' },
      changes: [
        '+ Cloud Workflows & Centralized stateful orchestration',
        '− Topic A, Topic B & Choreography loses central saga state',
        '~ Reserve Stock, Charge Card & Book Shipping run under central state',
        '~ Async pattern choreography → orchestration · Dispatch control no central state → stateful YAML · IAM role scattered roles → workflows.invoker · Tool chosen topic chain → Cloud Workflows',
      ],
      metrics: { pattern: 'orchestration', control: { v: 'stateful YAML', tone: 'good' }, iam: 'workflows.invoker', tool: { v: 'Cloud Workflows', tone: 'good' } },
      scene: scene(
        {
          checkout: checkout(88, 184, { sub: 'workflows.invoker' }),
          wfZone: zone(348, 184, 214, 214, 'workflows.googleapis.com', { tone: 'blue' }),
          wf: box(348, 188, 'Cloud Workflows', { icon: 'controller', tone: 'blue', sub: 'YAML state machine', tags: [tag('tracks each step', 'green')] }),
          reserve: box(672, 82, 'Reserve Stock', { icon: 'box', tone: 'teal', sub: '1. HTTP + retry' }),
          charge: box(672, 184, 'Charge Card', { icon: 'card', tone: 'green', sub: '2. branch on ok' }),
          ship: box(672, 286, 'Book Shipping', { icon: 'truck', tone: 'teal', sub: '3. dispatch' }),
          wfPanel: panel(400, 424, 'Centralized stateful orchestration', [
            '+ step 1 -> step 2 -> step 3 state visible in one execution',
            '+ per-step backoff retries and conditional branching built in',
          ], { w: 555 }),
        },
        {
          c2w: link('checkout', 'wf', { tone: 'blue', label: 'execute' }),
          w2r: link('wf', 'reserve', { fromSide: 'r', toSide: 'l', fromShift: -14, mid: 0.42, tone: 'teal', label: 'step 1', labelAt: 0.72 }),
          w2c: link('wf', 'charge', { fromSide: 'r', toSide: 'l', tone: 'green', label: 'step 2', labelAt: 0.68 }),
          w2s: link('wf', 'ship', { fromSide: 'r', toSide: 'l', fromShift: 14, mid: 0.42, tone: 'teal', label: 'step 3', labelAt: 0.72 }),
        },
        [
          { path: ['c2w'], kind: 'meta', rate: 0.7 },
          { path: ['w2r'], kind: 'http', bounce: true, back: 'ack', rate: 0.8 },
          { path: ['w2c'], kind: 'http', bounce: true, back: 'ack', rate: 0.8 },
          { path: ['w2s'], kind: 'http', bounce: true, back: 'ack', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Compensate',
      chapter: 'technique',
      title: 'Saga compensation rolls back partial work on step failure',
      body: [
        'Now Charge Card fails mid-order. Because Cloud Workflows knows Reserve Stock already ran, its <code>try/except</code> block runs an explicit <span class="term">compensation</span> step.',
        'Workflows calls <code>Release Stock</code> to restore inventory and skips Book Shipping, completing a clean distributed saga without manual cleanup.',
      ],
      callout: { kind: 'tip', text: 'Design every saga step and its compensation endpoint to be idempotent so retries never double-release stock.' },
      changes: [
        '+ Release Stock & Saga compensation on Charge failure',
        '− Book Shipping & Centralized stateful orchestration',
        '~ Charge Card declines and triggers compensation branch',
        '~ Async pattern orchestration → saga rollback · Dispatch control stateful YAML → try/except undo',
      ],
      metrics: { pattern: 'saga rollback', control: { v: 'try/except undo', tone: 'warn' }, iam: 'workflows.invoker', tool: 'Cloud Workflows' },
      scene: scene(
        {
          checkout: checkout(88, 184, { sub: 'order saga' }),
          wfZone: zone(348, 184, 214, 214, 'workflows.googleapis.com', { tone: 'amber' }),
          wf: box(348, 188, 'Cloud Workflows', { icon: 'controller', tone: 'amber', sub: 'try / except branch', tags: [tag('compensating', 'amber')] }),
          reserve: box(672, 82, 'Reserve Stock', { icon: 'box', tone: 'teal', sub: '1. reserved' }),
          charge: box(672, 184, 'Charge Card', { icon: 'card', tone: 'red', state: 'down', sub: '2. declined!' }),
          release: box(672, 286, 'Release Stock', { icon: 'merge', tone: 'amber', sub: '3. undo step 1', tags: [tag('compensated', 'green')] }),
          sagaPanel: panel(400, 424, 'Saga compensation on Charge failure', [
            '! step 2 Charge Card threw error after step 1 locked stock',
            '+ except branch runs Release Stock -> clean saga rollback',
          ], { w: 550 }),
        },
        {
          c2w: link('checkout', 'wf', { tone: 'blue', label: 'execute' }),
          w2r: link('wf', 'reserve', { fromSide: 'r', toSide: 'l', fromShift: -14, mid: 0.42, tone: 'teal', label: '1. ok', labelAt: 0.72 }),
          w2c: link('wf', 'charge', { fromSide: 'r', toSide: 'l', style: 'fail', label: '2. error', labelAt: 0.68 }),
          w2u: link('wf', 'release', { fromSide: 'r', toSide: 'l', fromShift: 14, mid: 0.42, tone: 'amber', label: '3. undo', labelAt: 0.72 }),
        },
        [
          { path: ['c2w'], kind: 'meta', rate: 0.6 },
          { path: ['w2r'], kind: 'ack', rate: 0.7 },
          { path: ['w2c'], kind: 'fail', rate: 0.9 },
          { path: ['w2u'], kind: 'meta', bounce: true, back: 'ack', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Pick tool',
      chapter: 'tradeoff',
      title: 'Match each async tool to coupling, rate control, and state',
      body: [
        'Each async service trades decoupling against explicit control. Workflows gives central saga state, yet couples its definition to every endpoint and bills per step.',
        'Pick Pub/Sub for many-to-many broadcasts, Cloud Tasks for rate-capped or delayed HTTP queues, Eventarc for GCP CloudEvents, and Workflows for stateful multi-step sagas.',
      ],
      callout: { kind: 'insight', text: 'Use the simplest tool that fits: never build a workflow state machine when a single Pub/Sub topic or Cloud Tasks queue suffices.' },
      changes: [
        '+ Order Broadcast, Cloud Pub/Sub, Partner Webhook, Cloud Tasks, GCS / Audit Logs, Eventarc, Order Saga & Async tool comparison trade-offs',
        '− Checkout API, workflows.googleapis.com, Reserve Stock, Charge Card, Release Stock & Saga compensation on Charge failure',
        '~ Cloud Workflows moved into 4-tool comparison layout',
        '~ Async pattern saga rollback → 4-tool matrix · Dispatch control try/except undo → right-sized · IAM role workflows.invoker → scoped per tool · Tool chosen Cloud Workflows → matched fit',
      ],
      metrics: { pattern: '4-tool matrix', control: { v: 'right-sized', tone: 'good' }, iam: 'scoped per tool', tool: { v: 'matched fit', tone: 'good' } },
      scene: scene(
        {
          sPub: box(132, 66, 'Order Broadcast', { icon: 'cart', tone: 'orange', sub: 'many subscribers' }),
          tPub: box(616, 66, 'Cloud Pub/Sub', { icon: 'layers', tone: 'green', sub: 'many-to-many fan-out' }),
          sTask: box(132, 146, 'Partner Webhook', { icon: 'globe', tone: 'teal', sub: 'capped 20/s + delay' }),
          tTask: box(616, 146, 'Cloud Tasks', { icon: 'clock', tone: 'green', sub: 'rate cap · schedule · OIDC' }),
          sEa: box(132, 226, 'GCS / Audit Logs', { icon: 'disk', tone: 'teal', sub: 'GCP service events' }),
          tEa: box(616, 226, 'Eventarc', { icon: 'split', tone: 'green', sub: 'CloudEvents -> Run' }),
          sWf: box(132, 306, 'Order Saga', { icon: 'service', tone: 'blue', sub: 'reserve -> charge -> undo' }),
          wf: box(616, 306, 'Cloud Workflows', { icon: 'controller', tone: 'blue', sub: 'YAML state + compensate' }),
          cmpPanel: panel(400, 426, 'Async tool comparison trade-offs', [
            '+ Pub/Sub / Eventarc : loose decoupling, independent targets',
            '> Tasks / Workflows  : explicit rate cap, delay, retries & undo',
          ], { w: 555 }),
        },
        {
          m1: link('sPub', 'tPub', { tone: 'green', label: 'pubsub.publisher' }),
          m2: link('sTask', 'tTask', { tone: 'teal', label: 'cloudtasks.enqueuer' }),
          m3: link('sEa', 'tEa', { tone: 'green', label: 'eventarc.eventReceiver' }),
          m4: link('sWf', 'wf', { tone: 'blue', label: 'workflows.invoker' }),
        },
        [
          { path: ['m1'], kind: 'event', rate: 0.8 },
          { path: ['m2'], kind: 'http', bounce: true, back: 'ack', rate: 0.8 },
          { path: ['m3'], kind: 'event', rate: 0.8 },
          { path: ['m4'], kind: 'meta', bounce: true, back: 'ack', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap',
      body: [
        `<ul class="takeaways">
          <li>Use <b>Cloud Pub/Sub</b> (<code>pubsub.googleapis.com</code>) for many-to-many event broadcasts where publishers ignore subscribers.</li>
          <li>Use <b>Cloud Tasks</b> (<code>cloudtasks.googleapis.com</code>, <code>roles/cloudtasks.enqueuer</code>) for rate-capped, delayed, point-to-point HTTP queues.</li>
          <li>Use <b>Eventarc</b> (<code>eventarc.googleapis.com</code>, <code>roles/eventarc.eventReceiver</code>) to route GCP CloudEvents directly to Cloud Run.</li>
          <li>Use <b>Cloud Workflows</b> (<code>workflows.googleapis.com</code>, <code>roles/workflows.invoker</code>) for stateful multi-step sagas with retries and branching.</li>
          <li>Prefer loose event tools by default; choose explicit orchestration when <b>compensation</b> rollbacks and central step state matter.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>BigQuery: Storage, Slots & Dremel</b>. Columnar storage, serverless query slots, and streaming ingestion.' },
      metrics: { pattern: '4-tool matrix', control: { v: 'right-sized', tone: 'good' }, iam: 'scoped per tool', tool: { v: 'matched fit', tone: 'good' } },
      scene: scene(
        {
          sPub: box(132, 66, 'Order Broadcast', { icon: 'cart', tone: 'orange', sub: 'many subscribers' }),
          tPub: box(616, 66, 'Cloud Pub/Sub', { icon: 'layers', tone: 'green', sub: 'many-to-many fan-out' }),
          sTask: box(132, 146, 'Partner Webhook', { icon: 'globe', tone: 'teal', sub: 'capped 20/s + delay' }),
          tTask: box(616, 146, 'Cloud Tasks', { icon: 'clock', tone: 'green', sub: 'rate cap · schedule · OIDC' }),
          sEa: box(132, 226, 'GCS / Audit Logs', { icon: 'disk', tone: 'teal', sub: 'GCP service events' }),
          tEa: box(616, 226, 'Eventarc', { icon: 'split', tone: 'green', sub: 'CloudEvents -> Run' }),
          sWf: box(132, 306, 'Order Saga', { icon: 'service', tone: 'blue', sub: 'reserve -> charge -> undo' }),
          wf: box(616, 306, 'Cloud Workflows', { icon: 'controller', tone: 'blue', sub: 'YAML state + compensate' }),
          cmpPanel: panel(400, 426, 'Async tool comparison trade-offs', [
            '+ Pub/Sub / Eventarc : loose decoupling, independent targets',
            '> Tasks / Workflows  : explicit rate cap, delay, retries & undo',
          ], { w: 555 }),
        },
        {
          m1: link('sPub', 'tPub', { tone: 'green', label: 'pubsub.publisher' }),
          m2: link('sTask', 'tTask', { tone: 'teal', label: 'cloudtasks.enqueuer' }),
          m3: link('sEa', 'tEa', { tone: 'green', label: 'eventarc.eventReceiver' }),
          m4: link('sWf', 'wf', { tone: 'blue', label: 'workflows.invoker' }),
        },
        [
          { path: ['m1'], kind: 'event', rate: 0.8 },
          { path: ['m2'], kind: 'http', bounce: true, back: 'ack', rate: 0.8 },
          { path: ['m3'], kind: 'event', rate: 0.8 },
          { path: ['m4'], kind: 'meta', bounce: true, back: 'ack', rate: 0.8 },
        ],
      ),
    },
  ],
};
