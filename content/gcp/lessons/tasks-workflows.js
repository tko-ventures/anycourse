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
    ['event', 'Pub/Sub message / CloudEvent'],
    ['http', 'task / HTTP call'],
    ['ack', 'succeeded / ok'],
    ['meta', 'start an execution'],
    ['denied', '429 / empty poll'],
    ['fail', 'error returned'],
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
      q: 'A partner API accepts at most 20 requests a second, and Nimbus Shop also wants to send a review request 24 hours after each order. Which design meets both needs?',
      options: [
        'A Pub/Sub push subscription per target, with a 24-hour retry backoff for the email',
        'A Cloud Tasks queue limited to 20 dispatches a second, plus a scheduleTime per task',
        'A Workflows execution per order: call the partner, sleep 24 hours, send the email',
      ],
      answer: 1,
      why: 'A Cloud Tasks queue sends at the rate you set and holds each task until its <code>scheduleTime</code>. A push subscription has no rate setting, and its retry backoff stops at 10 minutes. Separate executions share no rate limit, so a sale would still flood the partner.',
    },
    {
      q: 'The partner queue dispatches 20 tasks a second. A flash sale adds 500 tasks a second for 60 seconds. What does the partner see?',
      options: [
        'About 20 requests a second for 25 minutes, until all 30,000 tasks are sent',
        'About 500 requests a second for one minute: a queue only delays the burst',
        'About 20 requests a second for one minute; the other 28,800 tasks are dropped',
      ],
      answer: 0,
      why: 'The queue stores the 30,000 tasks and releases them at its own rate: 30,000 ÷ 20 = 1,500 seconds, or 25 minutes. Nothing is dropped, but the last update leaves 24 minutes after it was enqueued. That delay is the price of the limit.',
    },
    {
      q: 'A Cloud Run service must resize every product photo as soon as a merchant uploads it to a bucket. Which design does this without code that polls?',
      options: [
        'A Cloud Tasks queue on the bucket that creates one HTTP task per uploaded object',
        'A workflow on a one-minute schedule that lists the bucket and calls the resizer',
        'An Eventarc trigger for object finalized events, with the resizer as destination',
      ],
      answer: 2,
      why: 'Eventarc turns the bucket’s own “object finalized” event into a CloudEvent POST to the service. A queue holds only the tasks some code adds, so a bucket cannot fill one. A scheduled workflow is still a poller: empty runs, and up to a minute of delay.',
    },
    {
      q: 'An order must reserve stock, charge the card, then book shipping, and release the stock if the card is declined. What does Workflows add that a chain of topics lacks?',
      options: [
        'Exactly-once calls, so Reserve Stock and Release Stock no longer need to be idempotent',
        'One execution that records each step’s result, so an except block can release the stock',
        'Automatic rollback: it reverses every completed HTTP call without any code from you',
      ],
      answer: 1,
      why: 'The execution holds the order’s progress in one place, and <code>try/except</code> lets you call the compensation when a step fails. You still write the undo yourself, and calls can be retried, so every step must stay idempotent.',
    },
    {
      q: 'Checkout only announces that an order was placed. Billing, Fulfillment, Analytics and future services each react on their own. Why does Pub/Sub fit better than Workflows?',
      options: [
        'A workflow can only call services one after another, never several in parallel',
        'Pub/Sub delivers each event exactly once and in order to every subscriber by default',
        'A new team adds a subscription; neither Checkout nor any definition has to change',
      ],
      answer: 2,
      why: 'With Pub/Sub the publisher does not know its readers, so a new reader is one new subscription. A workflow names every target, so each new reader means editing and redeploying it. Workflows can run steps in parallel; what it costs here is the coupling.',
    },
  ],
  steps: [
    {
      short: 'Pub/Sub',
      chapter: 'setup',
      title: 'Pub/Sub fits many-to-many event broadcasts cleanly',
      body: [
        'Pub/Sub (<code>pubsub.googleapis.com</code>) is built for broadcasts. Checkout publishes each order once to the <code>orders</code> topic, and every subscription gets its own copy.',
        'Checkout does not know that Billing, Fulfillment and Analytics exist. A fourth team can subscribe without any change to Checkout.',
        'Three new jobs at Nimbus Shop do not fit this model.',
      ],
      callout: { kind: 'tip', text: 'Start with Pub/Sub whenever one event has several independent readers.' },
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
      title: 'A push subscription cannot hold a partner’s 20 requests a second',
      body: [
        'First job: call a partner’s shipping webhook for every order. The partner accepts 20 requests a second and answers the rest with HTTP <code>429</code>.',
        'A flash sale publishes 500 orders a second. A push subscription has no rate setting: bursts above the limit are rejected and sent again later.',
        'Nimbus also wants a review request sent 24 hours after each order. Pub/Sub cannot delay a message.',
      ],
      callout: { kind: 'warn', text: 'Pub/Sub delivers as fast as subscribers accept: no “at most N a second”, no “not before this time”.' },
      changes: [
        '+ Partner Webhook & What a push subscription cannot do',
        '− Billing, Fulfillment, Analytics & When Cloud Pub/Sub is the right fit',
        '~ orders Topic pushes to Partner Webhook; calls above 20/s come back as 429',
        '~ Async pattern many-to-many → 1-to-1 burst · Dispatch control topic fan-out → no rate setting · Tool chosen Cloud Pub/Sub → Pub/Sub misfit',
      ],
      metrics: { pattern: '1-to-1 burst', control: { v: 'no rate setting', tone: 'bad' }, iam: 'pubsub.publisher', tool: { v: 'Pub/Sub misfit', tone: 'bad' } },
      scene: scene(
        {
          checkout: checkout(92, 184, { sub: 'publishes 500/s' }),
          topic: box(366, 184, 'orders Topic', { icon: 'layers', tone: 'green', sub: 'push subscription' }),
          partner: box(668, 184, 'Partner Webhook', { icon: 'globe', tone: 'red', state: 'hot', sub: 'accepts 20/s', tags: [tag('429 above 20/s', 'red')] }),
          capPanel: panel(400, 424, 'What a push subscription cannot do', [
            '! 500 orders/s published, partner accepts 20/s (25x less)',
            '! no rate setting: 429s come back and are retried',
            '! no way to say: deliver this message in 24 hours',
          ], { w: 545 }),
        },
        {
          c2t: link('checkout', 'topic', { tone: 'green', label: '500/s publish' }),
          t2p: link('topic', 'partner', { tone: 'red', label: 'bursts over 20/s' }),
        },
        [
          { path: ['c2t'], kind: 'event', rate: 3 },
          { path: ['t2p'], kind: 'event', bounce: true, back: 'denied', rate: 2.5 },
        ],
      ),
    },
    {
      short: 'Cloud Tasks',
      chapter: 'solution',
      title: 'Cloud Tasks adds rate limits, delays, and targeted retries',
      body: [
        '<span class="term">Cloud Tasks</span> (<code>cloudtasks.googleapis.com</code>) is a managed <span class="term">task queue</span>. Each task is one HTTP request to one URL, retried on failure.',
        'Checkout holds <code>roles/cloudtasks.enqueuer</code> and adds one task per order. The queue sends 20 a second, so a 60-second sale of 30,000 orders drains in 25 minutes: late, not lost.',
        'A task’s <code>scheduleTime</code> can be up to 30 days ahead, which covers the review request.',
      ],
      callout: { kind: 'insight', text: 'With Cloud Tasks the sender picks the target, the pace and the time.' },
      changes: [
        '+ Cloud Tasks Queue & Producer-controlled HTTP task queue',
        '− orders Topic & What a push subscription cannot do',
        '~ Partner Webhook gets a steady 20/s; 28,800 tasks wait in the queue when the sale ends',
        '~ Async pattern 1-to-1 burst → 1-to-1 queue · Dispatch control no rate setting → 20/s + schedule · IAM role pubsub.publisher → cloudtasks.enqueuer · Tool chosen Pub/Sub misfit → Cloud Tasks',
      ],
      metrics: { pattern: '1-to-1 queue', control: { v: '20/s + schedule', tone: 'good' }, iam: 'cloudtasks.enqueuer', tool: { v: 'Cloud Tasks', tone: 'good' } },
      scene: scene(
        {
          checkout: checkout(86, 184, { sub: 'cloudtasks.enqueuer' }),
          queue: box(382, 184, 'Cloud Tasks Queue', { icon: 'clock', tone: 'green', sub: 'partner-queue', tags: [tag('max 20/s', 'green'), tag('28,800 waiting', 'amber')] }),
          partner: box(686, 184, 'Partner Webhook', { icon: 'globe', tone: 'teal', sub: '200 OK · steady 20/s', tags: [tag('0 dropped', 'green')] }),
          taskPanel: panel(400, 424, 'Producer-controlled HTTP task queue', [
            '+ max-dispatches-per-second = 20: no more 429s',
            '> 60 s of 500/s = 30,000 tasks -> 25 min to drain',
            '+ scheduleTime (up to 30 days) · retry with backoff',
          ], { w: 555 }),
        },
        {
          c2q: link('checkout', 'queue', { tone: 'green', label: '500/s enqueue' }),
          q2p: link('queue', 'partner', { tone: 'teal', label: '20/s dispatch' }),
        },
        [
          { path: ['c2q'], kind: 'http', rate: 3 },
          { path: ['q2p'], kind: 'http', bounce: true, back: 'ack', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'Polling gap',
      chapter: 'problem',
      title: 'Polling a bucket and the audit logs wastes calls and reacts late',
      body: [
        'Second job: an <code>Image Resizer</code> on Cloud Run must run when a merchant uploads a photo. An <code>IAM Alerter</code> must run when Cloud Audit Logs, the record of who changed what, show an IAM policy change.',
        'The do-it-yourself answer is a cron job that polls both every 60 seconds. That is 2,880 calls a day, nearly all empty, and each change waits up to 60 seconds.',
      ],
      callout: { kind: 'warn', text: 'A poller is code you must run, pay for and watch.' },
      changes: [
        '+ Cloud Storage, Cloud Audit Logs, Cron Poller, Image Resizer, IAM Alerter & What a custom poller costs',
        '− Checkout API, Cloud Tasks Queue, Partner Webhook & Producer-controlled HTTP task queue',
        '~ Async pattern 1-to-1 queue → polling · Dispatch control 20/s + schedule → every 60 s · IAM role cloudtasks.enqueuer → none (custom code) · Tool chosen Cloud Tasks → custom poller',
      ],
      metrics: { pattern: 'polling', control: { v: 'every 60 s', tone: 'bad' }, iam: null, tool: { v: 'custom poller', tone: 'bad' } },
      scene: scene(
        {
          gcs: box(102, 118, 'Cloud Storage', { icon: 'disk', tone: 'teal', sub: 'photo bucket' }),
          audit: box(102, 248, 'Cloud Audit Logs', { icon: 'bell', tone: 'pink', sub: 'who changed what' }),
          poller: box(386, 184, 'Cron Poller', { icon: 'clock', tone: 'red', state: 'hot', sub: 'polls every 60 s', tags: [tag('2,880 calls a day', 'red')] }),
          resizer: box(672, 118, 'Image Resizer', { icon: 'service', tone: 'blue', sub: 'Cloud Run · runs late' }),
          alerter: box(672, 248, 'IAM Alerter', { icon: 'shield', tone: 'amber', sub: 'Cloud Run · runs late' }),
          pollPanel: panel(400, 424, 'What a custom poller costs', [
            '! 1,440 polls a day per source, almost all find nothing',
            '! an upload or IAM change waits up to 60 s for the next poll',
          ], { w: 545 }),
        },
        {
          p2g: link('poller', 'gcs', { fromSide: 'l', toSide: 'r', fromShift: -10, style: 'dashed', tone: 'red', label: 'list objects' }),
          p2a: link('poller', 'audit', { fromSide: 'l', toSide: 'r', fromShift: 10, style: 'dashed', tone: 'red', label: 'query logs' }),
          p2r: link('poller', 'resizer', { fromSide: 'r', toSide: 'l', fromShift: -10, tone: 'amber', label: 'up to 60 s late' }),
          p2s: link('poller', 'alerter', { fromSide: 'r', toSide: 'l', fromShift: 10, tone: 'amber', label: 'up to 60 s late' }),
        },
        [
          { path: ['p2g'], kind: 'http', bounce: true, back: 'denied', rate: 0.9 },
          { path: ['p2a'], kind: 'http', bounce: true, back: 'denied', rate: 0.9 },
          { path: ['p2r'], kind: 'http', rate: 0.4 },
          { path: ['p2s'], kind: 'http', rate: 0.3 },
        ],
      ),
    },
    {
      short: 'Eventarc',
      chapter: 'solution',
      title: 'Eventarc routes CloudEvents from GCP services to Cloud Run',
      body: [
        'Replace the poller with <span class="term">Eventarc</span> (<code>eventarc.googleapis.com</code>), a managed event router. An Eventarc <span class="term">trigger</span> names one event type and one destination, so Nimbus creates two.',
        'Each event arrives as an HTTP POST in <span class="term">CloudEvents</span> format, a standard envelope with id, source and type. A trigger’s service account needs <code>roles/eventarc.eventReceiver</code>, plus <code>roles/run.invoker</code> on its destination.',
      ],
      callout: { kind: 'tip', text: 'Eventarc delivers over Pub/Sub, so the same event can arrive twice.' },
      changes: [
        '+ Eventarc & Two triggers, one event type each',
        '− Cron Poller & What a custom poller costs',
        '~ Image Resizer and IAM Alerter get a CloudEvent when the change happens',
        '~ Async pattern polling → event router · Dispatch control every 60 s → push on change · IAM role none → eventarc.eventReceiver · Tool chosen custom poller → Eventarc',
      ],
      metrics: { pattern: 'event router', control: { v: 'push on change', tone: 'good' }, iam: 'eventarc.eventReceiver', tool: { v: 'Eventarc', tone: 'good' } },
      scene: scene(
        {
          gcs: box(102, 118, 'Cloud Storage', { icon: 'disk', tone: 'teal', sub: 'object finalized' }),
          audit: box(102, 248, 'Cloud Audit Logs', { icon: 'bell', tone: 'pink', sub: 'IAM policy change' }),
          eventarc: box(386, 184, 'Eventarc', { icon: 'split', tone: 'green', sub: 'eventarc.googleapis.com', tags: [tag('2 triggers', 'green')] }),
          resizer: box(672, 118, 'Image Resizer', { icon: 'service', tone: 'blue', sub: 'Cloud Run · scales from 0' }),
          alerter: box(672, 248, 'IAM Alerter', { icon: 'shield', tone: 'amber', sub: 'Cloud Run · scales from 0' }),
          eaPanel: panel(400, 424, 'Two triggers, one event type each', [
            '+ storage object finalized  -> Image Resizer',
            '+ audit log: SetIamPolicy   -> IAM Alerter',
            '> trigger SA: eventarc.eventReceiver + run.invoker',
          ], { w: 545 }),
        },
        {
          g2e: link('gcs', 'eventarc', { fromSide: 'r', toSide: 'l', toShift: -10, tone: 'teal', label: 'object event' }),
          a2e: link('audit', 'eventarc', { fromSide: 'r', toSide: 'l', toShift: 10, tone: 'pink', label: 'audit event' }),
          e2r: link('eventarc', 'resizer', { fromSide: 'r', toSide: 'l', fromShift: -10, tone: 'teal', label: 'CloudEvent' }),
          e2s: link('eventarc', 'alerter', { fromSide: 'r', toSide: 'l', fromShift: 10, tone: 'pink', label: 'CloudEvent' }),
        },
        [
          { path: ['g2e', 'e2r'], kind: 'event', rate: 0.9 },
          { path: ['a2e', 'e2s'], kind: 'event', rate: 0.5 },
        ],
      ),
    },
    {
      short: 'Topic chain',
      chapter: 'problem',
      title: 'A chain of topics hides where an order got stuck',
      body: [
        'Third job: an order needs three calls in sequence: reserve stock, charge the card, book shipping. If the charge fails, the stock must be released.',
        'Built from topics, each service publishes an event for the next. This is <span class="term">event choreography</span>: no single place holds the order’s progress.',
        'Now a card is declined. Charge Card publishes nothing, so nobody tells Reserve Stock to let go.',
      ],
      callout: { kind: 'warn', text: 'Choreography suits independent reactions. A sequence with undo needs one more topic and subscriber for every way it can fail.' },
      changes: [
        '+ Checkout API, Reserve Stock, Topic A, Charge Card, Topic B, Book Shipping & Choreography: no one holds the whole order',
        '− Cloud Storage, Cloud Audit Logs, Eventarc, Image Resizer, IAM Alerter & Two triggers, one event type each',
        '~ Async pattern event router → choreography · Dispatch control push on change → no central state · IAM role eventarc.eventReceiver → pubsub.publisher · Tool chosen Eventarc → topic chain',
      ],
      metrics: { pattern: 'choreography', control: { v: 'no central state', tone: 'bad' }, iam: 'pubsub.publisher', tool: { v: 'topic chain', tone: 'bad' } },
      scene: scene(
        {
          checkout: checkout(72, 184, { sub: 'starts chain' }),
          reserve: box(244, 108, 'Reserve Stock', { icon: 'box', tone: 'teal', sub: '1. reserved', tags: [tag('stock still held', 'red')] }),
          topA: box(372, 258, 'Topic A', { icon: 'layers', tone: 'green', sub: 'stock reserved' }),
          charge: box(500, 108, 'Charge Card', { icon: 'card', tone: 'red', sub: '2. card declined' }),
          topB: box(626, 258, 'Topic B', { icon: 'layers', tone: 'slate', state: 'dim', sub: 'never written' }),
          ship: box(716, 108, 'Book Shipping', { icon: 'truck', tone: 'slate', state: 'dim', sub: 'never runs' }),
          chorPanel: panel(400, 424, 'Choreography: no one holds the whole order', [
            '! declined card: no event, so the stock is never released',
            '! to find a stuck order, read the logs of 4 services',
          ], { w: 555 }),
        },
        {
          c2r: link('checkout', 'reserve', { fromSide: 't', toSide: 'l', tone: 'teal', label: 'order' }),
          r2a: link('reserve', 'topA', { fromSide: 'r', toSide: 't', tone: 'green', label: 'publish' }),
          a2c: link('topA', 'charge', { fromSide: 'r', toSide: 'b', tone: 'green', label: 'deliver' }),
          c2b: link('charge', 'topB', { fromSide: 'r', toSide: 't', style: 'off', label: 'no event' }),
          b2s: link('topB', 'ship', { fromSide: 'r', toSide: 'b', style: 'off' }),
        },
        [
          { path: ['c2r', 'r2a', 'a2c'], kind: 'event', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Workflows',
      chapter: 'solution',
      title: 'Cloud Workflows runs the steps in order and keeps each result',
      body: [
        'Move the order flow into <span class="term">Cloud Workflows</span> (<code>workflows.googleapis.com</code>), a serverless <span class="term">orchestrator</span>. One YAML or JSON definition lists the steps in order.',
        'Checkout holds <code>roles/workflows.invoker</code> and starts one <span class="term">execution</span> per order: a single run that calls the three services in turn and stores each result. A call is retried only if its step declares a <code>retry</code> policy.',
      ],
      callout: { kind: 'insight', text: 'One definition holds the sequence. One execution shows how far an order got.' },
      changes: [
        '+ Cloud Workflows & One definition, one execution per order',
        '− Topic A, Topic B & Choreography: no one holds the whole order',
        '~ Reserve Stock, Charge Card & Book Shipping are called in order by one execution',
        '~ Async pattern choreography → orchestration · Dispatch control no central state → one definition · IAM role pubsub.publisher → workflows.invoker · Tool chosen topic chain → Cloud Workflows',
      ],
      metrics: { pattern: 'orchestration', control: { v: 'one definition', tone: 'good' }, iam: 'workflows.invoker', tool: { v: 'Cloud Workflows', tone: 'good' } },
      scene: scene(
        {
          checkout: checkout(88, 184, { sub: 'workflows.invoker' }),
          wfZone: zone(348, 184, 214, 214, 'workflows.googleapis.com', { tone: 'blue' }),
          wf: box(348, 188, 'Cloud Workflows', { icon: 'controller', tone: 'blue', sub: '1 execution per order', tags: [tag('stores each result', 'green')] }),
          reserve: box(672, 82, 'Reserve Stock', { icon: 'box', tone: 'teal', sub: '1. reserved' }),
          charge: box(672, 184, 'Charge Card', { icon: 'card', tone: 'green', sub: '2. charged' }),
          ship: box(672, 286, 'Book Shipping', { icon: 'truck', tone: 'teal', sub: '3. booked' }),
          wfPanel: panel(400, 424, 'One definition, one execution per order', [
            '+ the execution holds the results of steps 1, 2 and 3',
            '+ retry policy and switch (branching) declared per step',
            '> workflow SA needs run.invoker on each service',
          ], { w: 555 }),
        },
        {
          c2w: link('checkout', 'wf', { tone: 'blue', label: 'execute', labelAt: 0.38 }),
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
      title: 'A declined card runs the compensation: release the stock',
      body: [
        'Now a card is declined: Charge Card answers HTTP <code>402</code>. Workflows treats any status of 400 or above as an error.',
        'The charge step sits in a <code>try</code> block. Its <code>except</code> block calls <code>Release Stock</code>, the <span class="term">compensation</span> for step 1: a call that undoes a completed step.',
        'This pattern is a <span class="term">saga</span>: each step has an undo you write, since no transaction spans the services.',
      ],
      callout: { kind: 'tip', text: 'Make every step and its compensation idempotent: a retried Release Stock must not release twice.' },
      changes: [
        '+ Release Stock & Saga compensation on Charge failure',
        '− Book Shipping & One definition, one execution per order',
        '~ Charge Card answers HTTP 402; the except block calls Release Stock',
        '~ Async pattern orchestration → saga · Dispatch control one definition → try/except undo',
      ],
      metrics: { pattern: 'saga', control: { v: 'try/except undo', tone: 'warn' }, iam: 'workflows.invoker', tool: 'Cloud Workflows' },
      scene: scene(
        {
          checkout: checkout(88, 184, { sub: 'one order' }),
          wfZone: zone(348, 184, 214, 214, 'workflows.googleapis.com', { tone: 'amber' }),
          wf: box(348, 188, 'Cloud Workflows', { icon: 'controller', tone: 'amber', sub: 'try / except', tags: [tag('compensating', 'amber')] }),
          reserve: box(672, 82, 'Reserve Stock', { icon: 'box', tone: 'teal', sub: '1. reserved' }),
          charge: box(672, 184, 'Charge Card', { icon: 'card', tone: 'red', sub: '2. declined · 402' }),
          release: box(672, 286, 'Release Stock', { icon: 'merge', tone: 'amber', sub: '3. undoes step 1', tags: [tag('stock released', 'green')] }),
          sagaPanel: panel(400, 424, 'Saga compensation on Charge failure', [
            '! step 2 returned 402 after step 1 had reserved stock',
            '+ except block calls Release Stock; shipping never runs',
          ], { w: 550 }),
        },
        {
          c2w: link('checkout', 'wf', { tone: 'blue', label: 'execute', labelAt: 0.38 }),
          w2r: link('wf', 'reserve', { fromSide: 'r', toSide: 'l', fromShift: -14, mid: 0.42, tone: 'teal', label: '1. ok', labelAt: 0.72 }),
          w2c: link('wf', 'charge', { fromSide: 'r', toSide: 'l', tone: 'red', label: '2. HTTP 402', labelAt: 0.68 }),
          w2u: link('wf', 'release', { fromSide: 'r', toSide: 'l', fromShift: 14, mid: 0.42, tone: 'amber', label: '3. undo', labelAt: 0.72 }),
        },
        [
          { path: ['c2w'], kind: 'meta', rate: 0.6 },
          { path: ['w2r'], kind: 'http', bounce: true, back: 'ack', rate: 0.5 },
          { path: ['w2c'], kind: 'http', bounce: true, back: 'fail', rate: 0.8 },
          { path: ['w2u'], kind: 'http', bounce: true, back: 'ack', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Pick tool',
      chapter: 'tradeoff',
      title: 'Match each async tool to coupling, rate control, and state',
      body: [
        'Each tool trades decoupling for control. With Pub/Sub and Eventarc the sender does not know its receivers. Cloud Tasks and Workflows name every target, and Workflows bills per step executed.',
        'Pick by the job: many readers of one fact, Pub/Sub. One target at a set pace or time, Cloud Tasks. A reaction to a Google Cloud change, Eventarc. Ordered steps with undo, Workflows.',
      ],
      callout: { kind: 'insight', text: 'Use the simplest tool that fits. Do not build a workflow where one topic or one queue is enough.' },
      changes: [
        '+ Order Broadcast, Cloud Pub/Sub, Partner Webhook, Cloud Tasks, Bucket / Audit Logs, Eventarc, Order Saga & Async tool comparison trade-offs',
        '− Checkout API, workflows.googleapis.com, Reserve Stock, Charge Card, Release Stock & Saga compensation on Charge failure',
        '~ Cloud Workflows moved into 4-tool comparison layout',
        '~ Async pattern saga → 4-tool matrix · Dispatch control try/except undo → right-sized · IAM role workflows.invoker → scoped per tool · Tool chosen Cloud Workflows → matched fit',
      ],
      metrics: { pattern: '4-tool matrix', control: { v: 'right-sized', tone: 'good' }, iam: 'scoped per tool', tool: { v: 'matched fit', tone: 'good' } },
      scene: scene(
        {
          sPub: box(132, 66, 'Order Broadcast', { icon: 'cart', tone: 'orange', sub: 'many subscribers' }),
          tPub: box(616, 66, 'Cloud Pub/Sub', { icon: 'layers', tone: 'green', sub: 'many-to-many fan-out' }),
          sTask: box(132, 146, 'Partner Webhook', { icon: 'globe', tone: 'teal', sub: 'max 20/s · or run later' }),
          tTask: box(616, 146, 'Cloud Tasks', { icon: 'clock', tone: 'green', sub: 'rate cap · schedule · retry' }),
          sEa: box(132, 226, 'Bucket / Audit Logs', { icon: 'disk', tone: 'teal', sub: 'Google Cloud changes' }),
          tEa: box(616, 226, 'Eventarc', { icon: 'split', tone: 'green', sub: 'CloudEvents -> Run' }),
          sWf: box(132, 306, 'Order Saga', { icon: 'service', tone: 'blue', sub: 'ordered steps with undo' }),
          wf: box(616, 306, 'Cloud Workflows', { icon: 'controller', tone: 'blue', sub: 'one definition · try/except' }),
          cmpPanel: panel(400, 426, 'Async tool comparison trade-offs', [
            '+ Pub/Sub / Eventarc : sender does not know the receivers',
            '> Tasks / Workflows  : sender names each target, pace and order',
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
          <li>Use <b>Pub/Sub</b> (<code>pubsub.googleapis.com</code>) when one event has many independent readers. Push has no rate setting and no delivery time.</li>
          <li>Use <b>Cloud Tasks</b> (<code>cloudtasks.googleapis.com</code>, <code>roles/cloudtasks.enqueuer</code>) to call one HTTP target at a set rate or time. A backlog waits; nothing is dropped.</li>
          <li>Use <b>Eventarc</b> (<code>eventarc.googleapis.com</code>) to turn a Google Cloud change into a CloudEvent for Cloud Run. Its trigger needs <code>roles/eventarc.eventReceiver</code> and <code>roles/run.invoker</code>.</li>
          <li>Use <b>Cloud Workflows</b> (<code>workflows.googleapis.com</code>, <code>roles/workflows.invoker</code>) for ordered steps whose progress must live in one place.</li>
          <li>A <b>saga</b> undoes completed steps with <b>compensation</b> calls you write. Keep every step idempotent.</li>
          <li>Prefer the loosely coupled tools. Choose orchestration when order and undo matter.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>BigQuery: Storage, Slots & Dremel</b>. Columnar storage, serverless query slots, and streaming ingestion.' },
      metrics: { pattern: '4-tool matrix', control: { v: 'right-sized', tone: 'good' }, iam: 'scoped per tool', tool: { v: 'matched fit', tone: 'good' } },
      scene: scene(
        {
          sPub: box(132, 66, 'Order Broadcast', { icon: 'cart', tone: 'orange', sub: 'many subscribers' }),
          tPub: box(616, 66, 'Cloud Pub/Sub', { icon: 'layers', tone: 'green', sub: 'many-to-many fan-out' }),
          sTask: box(132, 146, 'Partner Webhook', { icon: 'globe', tone: 'teal', sub: 'max 20/s · or run later' }),
          tTask: box(616, 146, 'Cloud Tasks', { icon: 'clock', tone: 'green', sub: 'rate cap · schedule · retry' }),
          sEa: box(132, 226, 'Bucket / Audit Logs', { icon: 'disk', tone: 'teal', sub: 'Google Cloud changes' }),
          tEa: box(616, 226, 'Eventarc', { icon: 'split', tone: 'green', sub: 'CloudEvents -> Run' }),
          sWf: box(132, 306, 'Order Saga', { icon: 'service', tone: 'blue', sub: 'ordered steps with undo' }),
          wf: box(616, 306, 'Cloud Workflows', { icon: 'controller', tone: 'blue', sub: 'one definition · try/except' }),
          cmpPanel: panel(400, 426, 'Async tool comparison trade-offs', [
            '+ Pub/Sub / Eventarc : sender does not know the receivers',
            '> Tasks / Workflows  : sender names each target, pace and order',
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
