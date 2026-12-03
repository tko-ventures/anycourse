import { box, log, zone, panel, link, tag, mark, scene } from '../../../engine/kit.js';

// The cast: shoppers & Checkout on the left, Pub/Sub in the center, downstream services on the right.
const shoppers = (y = 184, o = {}) => box(76, y, 'Shoppers', { icon: 'users', tone: 'slate', sub: 'place orders', ...o });
const checkout = (x = 248, y = 184, o = {}) => box(x, y, 'Checkout API', { icon: 'service', tone: 'blue', sub: 'Cloud Run', ...o });
const billing = (x = 648, y = 68, o = {}) => box(x, y, 'Billing', { icon: 'card', tone: 'green', sub: '180 ms charge', ...o });
const fulfill = (x = 648, y = 146, o = {}) => box(x, y, 'Fulfillment', { icon: 'truck', tone: 'teal', sub: '420 ms pack', ...o });
const emailSvc = (x = 648, y = 224, o = {}) => box(x, y, 'Email', { icon: 'mail', tone: 'slate', sub: '310 ms receipt', ...o });
const analytics = (x = 648, y = 302, o = {}) => box(x, y, 'Analytics', { icon: 'chart', tone: 'violet', sub: '510 ms track', ...o });

export default {
  id: 'pubsub-basics',
  title: 'Pub/Sub: Topics, Subscriptions & Fan-Out',
  summary: 'Decouple Checkout with Cloud Pub/Sub topics, fan-out subscriptions, pull or push workers, and scoped IAM.',
  minutes: 10,
  level: 'beginner',
  metrics: [
    { key: 'latency', label: 'Checkout time', unit: 'ms', better: 'lower' },
    { key: 'subs', label: 'Subscriptions', better: 'higher' },
    { key: 'delivery', label: 'Delivery mode' },
    { key: 'unacked', label: 'Unacked backlog', better: 'lower' },
  ],
  legend: [
    ['http', 'HTTP / API call'],
    ['event', 'Pub/Sub message'],
    ['ack', 'ack / response'],
    ['fetch', 'pull request'],
    ['dup', 'redelivery'],
    ['denied', 'denied (403)'],
    ['fail', 'failed call'],
  ],
  goals: [
    { text: 'Why synchronous coupling slows Checkout and triggers cascading failures', step: 2 },
    { text: 'How a Pub/Sub topic decouples a publisher from every subscription', step: 3 },
    { text: 'How fan-out sends copies while competing consumers split work', step: 5 },
    { text: 'When to pick pull subscriptions versus push HTTPS endpoints', step: 6 },
    { text: 'How at-least-once ack deadlines and message retention protect events', step: 7 },
    { text: 'How scoped IAM roles separate topic publishers from subscription readers', step: 9 },
  ],
  quiz: [
    {
      q: 'Nimbus Shop adds a new Fraud Scorer service that needs a copy of every order without changing Checkout or starving Billing. What should you create?',
      options: [
        'A second worker sharing Billing’s subscription to read orders fast',
        'A new Fraud subscription attached to the existing orders topic',
        'A direct HTTP call from Checkout after Billing responds cleanly',
      ],
      answer: 1,
      why: 'Independent subscriptions on the same topic each receive their own full copy (fan-out). Adding a worker to Billing’s subscription would split messages between Billing and Fraud instead.',
    },
    {
      q: 'During a flash sale, Fulfillment needs ten Cloud Run containers sharing one backlog, so they do not each pack every order. Which setup works?',
      options: [
        'Create ten separate subscriptions on the orders topic, one per worker',
        'Disable acknowledgements so every container reads every message freely',
        'Point all ten workers at one shared fulfill-sub subscription together',
      ],
      answer: 2,
      why: 'Workers that pull from the same subscription are competing consumers: Pub/Sub gives each delivery to one of them. Ten separate subscriptions would each get every order, so each order would be packed ten times.',
    },
    {
      q: 'An internal GKE worker fleet processes 20,000 orders per minute inside a private VPC with strict backpressure control. Which delivery mode fits best?',
      options: [
        'A pull subscription using StreamingPull so workers control intake pace',
        'A push subscription POSTing each order to an HTTPS endpoint on the fleet',
        'A direct HTTP call from Checkout to each worker, retried until it works',
      ],
      answer: 0,
      why: 'With pull, the workers connect out to Pub/Sub and decide how many messages they hold at once, so they set the pace and need no public endpoint. With push, Pub/Sub sets the pace and must be able to reach an HTTPS endpoint.',
    },
    {
      q: 'A bug causes Analytics workers to crash on startup for two days while Checkout keeps publishing orders. What happens to those events by default?',
      options: [
        'The orders topic deletes new events immediately if no reader pulls live',
        'Checkout blocks all shopper orders until the Analytics service restarts',
        'Pub/Sub buffers unacked events in analytics-sub for up to 7 days',
      ],
      answer: 2,
      why: 'A subscription keeps unacked messages for 7 days by default, so two days of orders wait in <code>analytics-sub</code> and Analytics drains them once fixed. Checkout only talks to the topic, so it never notices.',
    },
    {
      q: 'To save time, someone grants Fulfillment’s service account <code>roles/pubsub.subscriber</code> on the whole project instead of on <code>fulfill-sub</code>. What can go wrong?',
      options: [
        'It can pull from billing-sub and take orders away from Billing',
        'It can publish forged order events to the orders topic itself',
        'It can delete the orders topic and all four subscriptions on it',
      ],
      answer: 0,
      why: 'A role granted on the project applies to every subscription in it, so Fulfillment could pull and ack Billing’s messages, as an unwanted competing consumer. The subscriber role cannot publish (that is <code>roles/pubsub.publisher</code>) or delete topics.',
    },
  ],
  steps: [
    {
      short: 'Sync chain',
      chapter: 'setup',
      title: 'Synchronous calls stack latency across every order',
      body: [
        'When a shopper pays, Nimbus Shop’s Checkout API calls Billing, Fulfillment, Email, and Analytics sequentially over HTTP.',
        'Checkout cannot answer the shopper until all four have answered, which is <span class="term">synchronous coupling</span>. In this example the four calls take 180, 420, 310 and 510 ms, so an order takes 1,420 ms.',
      ],
      callout: { kind: 'tip', text: 'The shopper only needs to hear “order received”. The charge, the shipping label, the receipt and the metrics can all finish a moment later.' },
      metrics: { latency: 1420, subs: 0, delivery: 'sync HTTP', unacked: 0 },
      scene: scene(
        {
          shoppers: shoppers(184, { x: 68 }),
          checkout: checkout(266, 184),
          billing: billing(654, 68),
          fulfill: fulfill(654, 146),
          email: emailSvc(654, 224),
          analytics: analytics(654, 302),
          syncPanel: panel(400, 424, 'Sequential checkout latency (1,420 ms total)', [
            '> 1. Billing     180 ms   3. Email     310 ms',
            '> 2. Fulfillment 420 ms   4. Analytics 510 ms',
            '# Checkout holds open HTTP request until step 4 ends',
          ], { w: 500 }),
        },
        {
          s2c: link('shoppers', 'checkout', { label: 'order' }),
          c2b: link('checkout', 'billing', { fromSide: 'r', toSide: 'l', fromShift: -18, mid: 0.35, label: '1. 180 ms', labelAt: 0.74 }),
          c2f: link('checkout', 'fulfill', { fromSide: 'r', toSide: 'l', fromShift: -6, mid: 0.50, label: '2. 420 ms', labelAt: 0.74 }),
          c2e: link('checkout', 'email', { fromSide: 'r', toSide: 'l', fromShift: 6, mid: 0.50, label: '3. 310 ms', labelAt: 0.74 }),
          c2a: link('checkout', 'analytics', { fromSide: 'r', toSide: 'l', fromShift: 18, mid: 0.35, label: '4. 510 ms', labelAt: 0.74 }),
        },
        [
          { path: ['s2c'], kind: 'http', bounce: true, back: 'ack', rate: 0.8 },
          { path: ['c2b'], kind: 'http', bounce: true, back: 'ack', rate: 0.7 },
          { path: ['c2f'], kind: 'http', bounce: true, back: 'ack', rate: 0.7 },
          { path: ['c2e'], kind: 'http', bounce: true, back: 'ack', rate: 0.7 },
          { path: ['c2a'], kind: 'http', bounce: true, back: 'ack', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Cascade',
      chapter: 'problem',
      title: 'One stalled service causes a cascading failure',
      body: [
        'Now Analytics hangs, and Checkout gives up on each call only after a 5 s timeout. The first three calls still take 910 ms. So every order holds a Checkout request open for 910 + 5,000 = 5,910 ms, then fails with a 504.',
        'Held requests pile up until Checkout has no capacity left for new shoppers. One service’s fault spreading to its callers is a <span class="term">cascading failure</span>.',
      ],
      callout: { kind: 'warn', text: 'A synchronous chain is at best as available as its weakest service: every call has to succeed.' },
      changes: [
        '+ Why synchronous chains cascade',
        '− Sequential checkout latency (1,420 ms total)',
        '~ Analytics hangs and Checkout API runs out of capacity',
        '~ Checkout time 1420 → 5910 ms · Delivery mode sync HTTP → cascade fail',
      ],
      metrics: { latency: { v: 5910, tone: 'bad' }, subs: 0, delivery: { v: 'cascade fail', tone: 'bad' }, unacked: 0 },
      scene: scene(
        {
          shoppers: shoppers(184, { x: 68, tags: [tag('504 errors!', 'red')] }),
          checkout: checkout(266, 184, { state: 'hot', load: 0.94, sub: 'no capacity left', tags: [tag('waits 5 s per order', 'red')] }),
          billing: billing(654, 68),
          fulfill: fulfill(654, 146),
          email: emailSvc(654, 224),
          analytics: analytics(654, 302, { state: 'down', tone: 'red', sub: '5 s timeout!' }),
          failPanel: panel(400, 424, 'Why synchronous chains cascade', [
            '! every order waits 5 s on Analytics, then fails',
            '! Shoppers fail to buy even though Billing is healthy',
          ], { w: 500 }),
        },
        {
          s2c: link('shoppers', 'checkout', { style: 'fail', label: '504!' }),
          c2b: link('checkout', 'billing', { fromSide: 'r', toSide: 'l', fromShift: -18, mid: 0.35, label: 'ok', labelAt: 0.74 }),
          c2f: link('checkout', 'fulfill', { fromSide: 'r', toSide: 'l', fromShift: -6, mid: 0.50, label: 'ok', labelAt: 0.74 }),
          c2e: link('checkout', 'email', { fromSide: 'r', toSide: 'l', fromShift: 6, mid: 0.50, label: 'ok', labelAt: 0.74 }),
          c2a: link('checkout', 'analytics', { style: 'fail', fromSide: 'r', toSide: 'l', fromShift: 18, mid: 0.35, label: 'timeout 5 s', labelAt: 0.74 }),
        },
        [
          { path: ['s2c'], kind: 'fail', rate: 1.0 },
          { path: ['c2b'], kind: 'http', rate: 0.5 },
          { path: ['c2a'], kind: 'fail', rate: 1.2 },
        ],
      ),
    },
    {
      short: 'Topic + Sub',
      chapter: 'solution',
      title: 'Publish once to a Pub/Sub topic and decouple consumers',
      body: [
        'Checkout stops calling the four services. Checkout becomes a <span class="term">publisher</span>: it sends one message per order to Cloud Pub/Sub (<code>pubsub.googleapis.com</code>), a Google Cloud messaging service. The shopper gets an answer in 35 ms in this example.',
        'The message goes to a <span class="term">topic</span>, a named channel, here <code>orders</code>. A <span class="term">subscription</span>, here <code>billing-sub</code>, is one service’s backlog on that topic. Billing <span class="term">acknowledges</span> (acks) a message to tell Pub/Sub it is done, and 2 are still unacked.',
      ],
      callout: { kind: 'tip', text: 'A subscription only gets messages published after it was created. By default a topic without one keeps nothing.' },
      changes: [
        '+ Cloud Pub/Sub (global), orders Topic, billing-sub & Decoupled publish path',
        '− Fulfillment, Email & Why synchronous chains cascade',
        '~ Checkout time 5910 → 35 ms · Subscriptions 0 → 1 · Delivery mode cascade fail → topic + 1 sub · Unacked backlog 0 → 2',
      ],
      metrics: { latency: { v: 35, tone: 'good' }, subs: 1, delivery: 'topic + 1 sub', unacked: 2 },
      scene: scene(
        {
          shoppers: shoppers(184, { x: 64, tags: [tag('35 ms ok', 'green')] }),
          checkout: checkout(250, 184, { sub: 'publisher', tags: [tag('decoupled', 'green')] }),
          psZone: zone(484, 184, 206, 260, 'Cloud Pub/Sub (global)', { tone: 'green' }),
          topic: box(484, 126, 'orders Topic', { icon: 'layers', tone: 'green', sub: 'pubsub.googleapis.com' }),
          billingSub: box(484, 244, 'billing-sub', { icon: 'split', tone: 'green', sub: 'buffered backlog' }),
          billing: billing(714, 146, { sub: 'reads async', tags: [tag('2 unacked', 'amber')] }),
          analytics: analytics(714, 282, { state: 'down', tone: 'red', sub: 'still down', tags: [tag('shop stays up', 'green')] }),
          pubPanel: panel(400, 424, 'Decoupled publish path', [
            '+ Checkout publishes 1 event -> returns 200 in 35 ms',
            '+ Analytics outage no longer blocks shopper orders',
          ], { w: 500 }),
        },
        {
          s2c: link('shoppers', 'checkout', { tone: 'green', label: '35 ms' }),
          c2t: link('checkout', 'topic', { tone: 'green', label: 'publish' }),
          t2b: link('topic', 'billingSub', { fromSide: 'b', toSide: 't', tone: 'green', label: 'route' }),
          b2s: link('billingSub', 'billing', { tone: 'green', label: 'deliver' }),
        },
        [
          { path: ['s2c'], kind: 'http', bounce: true, back: 'ack', rate: 0.9 },
          { path: ['c2t', 't2b', 'b2s'], kind: 'event', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Fan-out',
      chapter: 'technique',
      title: 'Independent subscriptions fan out copies to every team',
      body: [
        'Attach three more subscriptions to <code>orders</code>: <code>fulfill-sub</code>, <code>email-sub</code>, and <code>analytics-sub</code>. Pub/Sub puts a copy of every new message into each subscription, which is <span class="term">fan-out</span>.',
        'Billing, Fulfillment, Email and Analytics each get their own copy and work at their own pace. Analytics just restarted and is slow, so 12 messages already wait in <code>analytics-sub</code>, and that slows nobody else.',
      ],
      callout: { kind: 'insight', text: 'A fifth consumer next quarter, say a fraud team, is one more subscription. Checkout does not change.' },
      changes: [
        '+ fulfill-sub, email-sub, analytics-sub, Fulfillment, Email & One topic, four independent copies',
        '− Shoppers & Decoupled publish path',
        '~ Analytics is back but slow, with 12 waiting in analytics-sub',
        '~ Subscriptions 1 → 4 · Delivery mode topic + 1 sub → fan-out (4 subs) · Unacked backlog 2 → 12',
      ],
      metrics: { latency: 35, subs: { v: 4, tone: 'good' }, delivery: 'fan-out (4 subs)', unacked: 12 },
      scene: scene(
        {
          checkout: checkout(76, 182, { sub: 'publishes once' }),
          psZone: zone(394, 182, 354, 308, 'Cloud Pub/Sub (global)', { tone: 'green', sub: 'fan-out' }),
          topic: box(292, 182, 'orders Topic', { icon: 'layers', tone: 'green', sub: '1 event in' }),
          billingSub: box(484, 82, 'billing-sub', { icon: 'split', tone: 'green' }),
          fulfillSub: box(484, 150, 'fulfill-sub', { icon: 'split', tone: 'green' }),
          emailSub: box(484, 218, 'email-sub', { icon: 'split', tone: 'green' }),
          analyticsSub: box(484, 286, 'analytics-sub', { icon: 'split', tone: 'green' }),
          billing: billing(718, 82, { sub: 'copy 1' }),
          fulfill: fulfill(718, 150, { sub: 'copy 2' }),
          email: emailSvc(718, 218, { sub: 'copy 3' }),
          analytics: analytics(718, 286, { sub: 'catching up', tags: [tag('12 unacked', 'amber')] }),
          fanPanel: panel(400, 426, 'One topic, four independent copies', [
            '+ each subscription has its own backlog and acks',
            '+ slow Analytics does not slow down Billing or Email',
          ], { w: 510 }),
        },
        {
          c2t: link('checkout', 'topic', { tone: 'green', label: '1 event' }),
          t1: link('topic', 'billingSub', { fromSide: 'r', toSide: 'l', fromShift: -15, mid: 0.35, tone: 'green' }),
          t2: link('topic', 'fulfillSub', { fromSide: 'r', toSide: 'l', fromShift: -5, mid: 0.55, tone: 'green' }),
          t3: link('topic', 'emailSub', { fromSide: 'r', toSide: 'l', fromShift: 5, mid: 0.55, tone: 'green' }),
          t4: link('topic', 'analyticsSub', { fromSide: 'r', toSide: 'l', fromShift: 15, mid: 0.35, tone: 'green' }),
          d1: link('billingSub', 'billing', { tone: 'green', label: 'copy' }),
          d2: link('fulfillSub', 'fulfill', { tone: 'teal', label: 'copy' }),
          d3: link('emailSub', 'email', { tone: 'slate', label: 'copy' }),
          d4: link('analyticsSub', 'analytics', { tone: 'violet', label: 'catch up' }),
        },
        [
          { path: ['c2t', 't1', 'd1'], kind: 'event', rate: 0.8 },
          { path: ['c2t', 't2', 'd2'], kind: 'event', rate: 0.8 },
          { path: ['c2t', 't3', 'd3'], kind: 'event', rate: 0.8 },
          { path: ['c2t', 't4', 'd4'], kind: 'event', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'Competing',
      chapter: 'technique',
      title: 'Competing consumers inside one subscription split the work',
      body: [
        'Flash-sale traffic jumps 5× and one Fulfillment worker cannot keep up. Three workers pulling the same <code>fulfill-sub</code> are <span class="term">competing consumers</span>: Pub/Sub gives each delivery to only one of them.',
        'The three split the stream, and <code>fulfill-sub</code> holds 2 unacked. Separate subscriptions would do the opposite: each would get every order.',
      ],
      callout: { kind: 'insight', text: 'Rule of thumb: different services get separate subscriptions (fan-out); replicas of the same service share one subscription.' },
      changes: [
        '+ Worker 1, Worker 2, Worker 3 & Fan-out vs competing consumers',
        '− email-sub, analytics-sub, Fulfillment, Email, Analytics & One topic, four independent copies',
        '~ Delivery mode fan-out (4 subs) → competing pull · Unacked backlog now shows fulfill-sub’s 2',
      ],
      metrics: { latency: 35, subs: 4, delivery: 'competing pull', unacked: { v: 2, tone: 'good' } },
      scene: scene(
        {
          checkout: checkout(76, 182, { sub: 'flash sale 5x' }),
          psZone: zone(394, 182, 354, 290, 'Cloud Pub/Sub (global)', { tone: 'green' }),
          topic: box(292, 182, 'orders Topic', { icon: 'layers', tone: 'green' }),
          billingSub: box(484, 102, 'billing-sub', { icon: 'split', tone: 'green' }),
          fulfillSub: box(484, 240, 'fulfill-sub', { icon: 'split', tone: 'green', sub: '1 shared stream', tags: [tag('2 unacked', 'amber')] }),
          billing: billing(718, 82, { sub: 'full copy' }),
          w1: box(718, 174, 'Worker 1', { icon: 'truck', tone: 'teal', sub: 'gets msg #1' }),
          w2: box(718, 240, 'Worker 2', { icon: 'truck', tone: 'teal', sub: 'gets msg #2' }),
          w3: box(718, 306, 'Worker 3', { icon: 'truck', tone: 'teal', sub: 'gets msg #3' }),
          compPanel: panel(400, 424, 'Fan-out vs competing consumers', [
            '+ separate subs (billing vs fulfill) : each gets a full copy',
            '+ shared sub (Workers 1, 2, 3)       : each msg goes to 1 worker',
          ], { w: 540 }),
        },
        {
          c2t: link('checkout', 'topic', { tone: 'green', label: '5x burst' }),
          t2b: link('topic', 'billingSub', { fromSide: 'r', toSide: 'l', fromShift: -10, mid: 0.4, tone: 'green' }),
          t2f: link('topic', 'fulfillSub', { fromSide: 'r', toSide: 'l', fromShift: 10, mid: 0.4, tone: 'green' }),
          bOut: link('billingSub', 'billing', { tone: 'green', label: 'copy' }),
          f1: link('fulfillSub', 'w1', { fromSide: 'r', toSide: 'l', fromShift: -12, mid: 0.4, tone: 'teal', label: '#1', labelAt: 0.72 }),
          f2: link('fulfillSub', 'w2', { fromSide: 'r', toSide: 'l', mid: 0.55, tone: 'teal', label: '#2', labelAt: 0.72 }),
          f3: link('fulfillSub', 'w3', { fromSide: 'r', toSide: 'l', fromShift: 12, mid: 0.4, tone: 'teal', label: '#3', labelAt: 0.72 }),
        },
        [
          { path: ['c2t', 't2b', 'bOut'], kind: 'event', rate: 0.9 },
          { paths: [['c2t', 't2f', 'f1'], ['c2t', 't2f', 'f2'], ['c2t', 't2f', 'f3']], kind: 'event', rate: 1.8 },
        ],
      ),
    },
    {
      short: 'Pull / Push',
      chapter: 'technique',
      title: 'Pick pull streams for fleets or push webhooks for serverless',
      body: [
        'With a <span class="term">pull subscription</span>, the default, workers connect out to Pub/Sub, usually over a long-lived gRPC <code>StreamingPull</code> stream. They decide how many messages they hold at once and need no public endpoint.',
        'With a <span class="term">push subscription</span>, Pub/Sub sends each message as an HTTPS POST to an endpoint such as a Cloud Run service. It can sign the request with an OIDC token. A success status such as 200 is the ack, and any other status sends the message again. A push also wakes a service that has scaled to zero.',
      ],
      callout: { kind: 'tip', text: 'Cloud Run targets pair cleanly with push subscriptions; high-volume GKE or Compute Engine fleets usually choose pull.' },
      changes: [
        '+ email-sub, Fulfillment Fleet, Email Cloud Run & Pull vs Push delivery modes',
        '− Checkout API, orders Topic, billing-sub, Billing, Worker 1, Worker 2, Worker 3 & Fan-out vs competing consumers',
        '~ Delivery mode competing pull → pull + push',
      ],
      metrics: { latency: 35, subs: 4, delivery: 'pull + push', unacked: 2 },
      scene: scene(
        {
          psZone: zone(184, 184, 240, 260, 'Cloud Pub/Sub (global)', { tone: 'green' }),
          fulfillSub: box(184, 120, 'fulfill-sub', { icon: 'split', tone: 'green', sub: 'mode: Pull' }),
          emailSub: box(184, 248, 'email-sub', { icon: 'split', tone: 'green', sub: 'mode: Push' }),
          fleet: box(616, 120, 'Fulfillment Fleet', { icon: 'truck', tone: 'teal', sub: 'StreamingPull gRPC', tags: [tag('worker controls rate', 'green')] }),
          emailRun: box(616, 248, 'Email Cloud Run', { icon: 'mail', tone: 'slate', sub: 'success status acks', tags: [tag('scales from 0', 'blue')] }),
          modePanel: panel(400, 424, 'Pull vs Push delivery modes', [
            '+ Pull : private VPC, StreamingPull, worker backpressure',
            '+ Push : HTTPS POST, success status is the ack',
          ], { w: 540 }),
        },
        {
          pullReq: link('fleet', 'fulfillSub', { fromSide: 'l', toSide: 'r', tone: 'teal', label: 'StreamingPull' }),
          pushReq: link('emailSub', 'emailRun', { fromSide: 'r', toSide: 'l', tone: 'blue', label: 'HTTPS POST' }),
        },
        [
          { path: ['pullReq'], kind: 'fetch', bounce: true, back: 'event', rate: 0.9 },
          { path: ['pushReq'], kind: 'event', bounce: true, back: 'ack', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Ack window',
      chapter: 'technique',
      title: 'Ack deadlines drive at-least-once delivery',
      body: [
        'Pub/Sub’s default is <span class="term">at-least-once delivery</span>: a live subscriber sees each message once or more, and must ack it or Pub/Sub sends it again.',
        'The <span class="term">ack deadline</span> is how long Pub/Sub waits after a delivery for the ack: 10 s by default and at minimum, 600 s at most. If none arrives in time, Pub/Sub delivers the message again.',
      ],
      callout: { kind: 'warn', text: 'An ack can arrive late or get lost, so a worker must cope with seeing the same message twice.' },
      changes: [
        '+ Ack deadline behavior (10 s default)',
        '− email-sub, Email Cloud Run & Pull vs Push delivery modes',
        '~ A stalled fulfill-sub order is delivered again when the 10 s deadline passes',
        '~ Delivery mode pull + push → at-least-once',
      ],
      metrics: { latency: 35, subs: 4, delivery: 'at-least-once', unacked: 2 },
      scene: scene(
        {
          psZone: zone(184, 184, 240, 220, 'Cloud Pub/Sub (global)', { tone: 'green' }),
          fulfillSub: box(184, 184, 'fulfill-sub', { icon: 'split', tone: 'green', sub: 'ack deadline: 10 s', tags: [tag('max 600 s', 'blue')] }),
          fleet: box(616, 184, 'Fulfillment Fleet', { icon: 'truck', tone: 'teal', sub: 'processes & acks', tags: [tag('2 unacked', 'amber')] }),
          ackPanel: panel(400, 424, 'Ack deadline behavior (10 s default)', [
            '+ ack() within 10 s  : message removed from subscription',
            '! no ack within 10 s : Pub/Sub delivers the message again',
            '# 10 s is the default and the minimum; 600 s is the maximum',
          ], { w: 540 }),
        },
        {
          deliver: link('fulfillSub', 'fleet', { fromSide: 'r', toSide: 'l', fromShift: -12, toShift: -12, tone: 'green', label: 'deliver + timer' }),
          ackBack: link('fleet', 'fulfillSub', { fromSide: 'l', toSide: 'r', fromShift: 12, toShift: 12, style: 'dashed', tone: 'amber', label: 'ack() or 10 s expiry' }),
        },
        [
          { path: ['deliver'], pattern: ['event', 'event', 'dup'], rate: 0.9 },
          { path: ['ackBack'], kind: 'ack', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'Retention',
      chapter: 'tradeoff',
      title: 'Unacked messages stay buffered for 7 days by default',
      body: [
        'Analytics is down for six hours of maintenance. At 40 orders an hour over those six hours, 40 × 6 = 240 messages wait in <code>analytics-sub</code>. <span class="term">Message retention</span> is how long a subscription keeps an unacked message: 7 days by default.',
        'That limit is the cost: a message still unacked when its retention runs out is deleted for good.',
      ],
      callout: { kind: 'insight', text: 'Retention is set per subscription, from 10 minutes to 31 days. Alert on the age of the oldest unacked message.' },
      changes: [
        '+ orders Topic, analytics-sub, Analytics & Subscription retention trade-off',
        '− Cloud Pub/Sub (global), fulfill-sub, Fulfillment Fleet & Ack deadline behavior (10 s default)',
        '~ Delivery mode at-least-once → 7-day backlog · Unacked backlog follows analytics-sub: 240',
      ],
      metrics: { latency: 35, subs: 4, delivery: '7-day backlog', unacked: { v: 240, tone: 'warn' } },
      scene: scene(
        {
          topic: box(76, 184, 'orders Topic', { icon: 'layers', tone: 'green', sub: '40 orders / h' }),
          analyticsSub: log(428, 184, 'analytics-sub', {
            sub: 'retention: 7 days',
            slots: 8,
            to: 8,
            offsets: false,
            cells: { '0-7': 'hot' },
            marks: [mark(8, '240 queued', 'amber', 'bottom')],
          }),
          analytics: analytics(722, 184, { state: 'down', tone: 'red', sub: 'offline 6 h', tags: [tag('safe < 7 days', 'amber')] }),
          retPanel: panel(400, 424, 'Subscription retention trade-off', [
            '+ unacked backlog retained 7 days by default (10 min–31 d)',
            '! offline past retention -> oldest unacked messages expire',
          ], { w: 540 }),
        },
        {
          pubIn: link('topic', 'analyticsSub', { tone: 'green' }),
          bufOut: link('analyticsSub', 'analytics', { style: 'off', label: 'no pulls 6 h' }),
        },
        [{ path: ['pubIn'], kind: 'event', rate: 0.6 }],
      ),
    },
    {
      short: 'Scoped IAM',
      chapter: 'technique',
      title: 'Scope Pub/Sub IAM roles per topic and subscription',
      body: [
        'A role granted on the project covers every topic and subscription in it. A publisher grant lets a service publish fake orders. A subscriber grant lets it take another team’s messages.',
        'Grant on the resource instead: <code>roles/pubsub.publisher</code> to Checkout’s service account on the <code>orders</code> topic, <code>roles/pubsub.subscriber</code> to Billing’s on <code>billing-sub</code> and to Fulfillment’s on <code>fulfill-sub</code>. Fulfillment pulling from <code>billing-sub</code> now gets a 403.',
      ],
      callout: { kind: 'tip', text: 'Per-resource IAM bindings enforce least privilege even inside the same Google Cloud project.' },
      changes: [
        '+ Checkout SA, Billing SA, Fulfill SA, Pub/Sub IAM, billing-sub, fulfill-sub & Least-privilege Pub/Sub IAM',
        '− analytics-sub, Analytics & Subscription retention trade-off',
        '~ Analytics is back and has drained analytics-sub',
        '~ Delivery mode 7-day backlog → IAM scoped · Unacked backlog 240 → 0',
      ],
      metrics: { latency: { v: 35, tone: 'good' }, subs: 4, delivery: { v: 'IAM scoped', tone: 'good' }, unacked: { v: 0, tone: 'good' } },
      scene: scene(
        {
          checkoutSa: box(92, 86, 'Checkout SA', { icon: 'service', tone: 'blue', sub: 'pubsub.publisher' }),
          billingSa: box(92, 184, 'Billing SA', { icon: 'card', tone: 'green', sub: 'pubsub.subscriber' }),
          fulfillSa: box(92, 282, 'Fulfill SA', { icon: 'truck', tone: 'teal', sub: 'pubsub.subscriber' }),
          iamGate: box(366, 184, 'Pub/Sub IAM', { icon: 'shield', tone: 'amber', sub: 'per-resource check' }),
          topic: box(666, 86, 'orders Topic', { icon: 'layers', tone: 'green', sub: 'publisher only', tags: [tag('write scoped', 'green')] }),
          billingSub: box(666, 184, 'billing-sub', { icon: 'split', tone: 'green', sub: 'Billing SA only' }),
          fulfillSub: box(666, 282, 'fulfill-sub', { icon: 'split', tone: 'green', sub: 'Fulfill SA only' }),
          iamPanel: panel(400, 424, 'Least-privilege Pub/Sub IAM', [
            '+ Checkout SA -> roles/pubsub.publisher on Topic orders',
            '+ Billing SA  -> roles/pubsub.subscriber on billing-sub',
            '! cross-sub pull (Fulfill SA -> billing-sub) -> 403 denied',
          ], { w: 550 }),
        },
        {
          pIn: link('checkoutSa', 'iamGate', { fromSide: 'r', toSide: 'l', toShift: -12, tone: 'amber', label: 'publish', labelAt: 0.45 }),
          bIn: link('billingSa', 'iamGate', { fromSide: 'r', toSide: 'l', tone: 'amber', label: 'pull' }),
          fIn: link('fulfillSa', 'iamGate', { fromSide: 'r', toSide: 'l', toShift: 12, tone: 'amber', label: 'pull', labelAt: 0.45 }),
          tOk: link('iamGate', 'topic', { fromSide: 'r', toSide: 'l', fromShift: -14, mid: 0.42, tone: 'green', label: 'allow', labelAt: 0.72 }),
          bOk: link('iamGate', 'billingSub', { fromSide: 'r', toSide: 'l', fromShift: -4, toShift: -8, tone: 'green', label: 'allow', labelAt: 0.75 }),
          fBad: link('iamGate', 'billingSub', { fromSide: 'r', toSide: 'l', fromShift: 10, toShift: 12, mid: 0.32, style: 'fail', label: '403 denied', labelAt: 0.6 }),
          fOk: link('iamGate', 'fulfillSub', { fromSide: 'r', toSide: 'l', fromShift: 18, mid: 0.42, tone: 'teal', label: 'allow', labelAt: 0.72 }),
        },
        [
          { path: ['pIn', 'tOk'], kind: 'event', rate: 0.8 },
          { path: ['bIn', 'bOk'], kind: 'fetch', rate: 0.8 },
          { paths: [{ path: ['fIn', 'fOk'], weight: 0.7 }, { path: ['fIn', 'fBad'], weight: 0.3, kind: 'denied' }], pick: 'weights', kind: 'fetch', rate: 1 },
        ],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap',
      body: [
        `<ul class="takeaways">
          <li>Decoupling Checkout via a Cloud Pub/Sub <b>topic</b> (<code>pubsub.googleapis.com</code>) eliminates synchronous latency and cascading failures.</li>
          <li>Independent <b>subscriptions</b> provide <b>fan-out</b> copies; multiple workers sharing one subscription act as <b>competing consumers</b>.</li>
          <li>Pick <b>pull</b> (<code>StreamingPull</code>) for private VPC backpressure, or <b>push</b> HTTPS for a Cloud Run endpoint that acks with a success status.</li>
          <li><b>At-least-once delivery</b> uses a 10 s default <b>ack deadline</b> (up to 600 s) and a subscription retains unacked messages for 7 days by default.</li>
          <li>Bind <code>roles/pubsub.publisher</code> per topic and <code>roles/pubsub.subscriber</code> per subscription for least privilege.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Ordering, Retries & Dead Letters</b>. Handling duplicates, poison pills, ordering keys, and replay.' },
      metrics: { latency: { v: 35, tone: 'good' }, subs: 4, delivery: { v: 'IAM scoped', tone: 'good' }, unacked: { v: 0, tone: 'good' } },
      scene: scene(
        {
          checkoutSa: box(92, 86, 'Checkout SA', { icon: 'service', tone: 'blue', sub: 'pubsub.publisher' }),
          billingSa: box(92, 184, 'Billing SA', { icon: 'card', tone: 'green', sub: 'pubsub.subscriber' }),
          fulfillSa: box(92, 282, 'Fulfill SA', { icon: 'truck', tone: 'teal', sub: 'pubsub.subscriber' }),
          iamGate: box(366, 184, 'Pub/Sub IAM', { icon: 'shield', tone: 'amber', sub: 'per-resource check' }),
          topic: box(666, 86, 'orders Topic', { icon: 'layers', tone: 'green', sub: 'publisher only', tags: [tag('write scoped', 'green')] }),
          billingSub: box(666, 184, 'billing-sub', { icon: 'split', tone: 'green', sub: 'Billing SA only' }),
          fulfillSub: box(666, 282, 'fulfill-sub', { icon: 'split', tone: 'green', sub: 'Fulfill SA only' }),
          iamPanel: panel(400, 424, 'Least-privilege Pub/Sub IAM', [
            '+ Checkout SA -> roles/pubsub.publisher on Topic orders',
            '+ Billing SA  -> roles/pubsub.subscriber on billing-sub',
            '! cross-sub pull (Fulfill SA -> billing-sub) -> 403 denied',
          ], { w: 550 }),
        },
        {
          pIn: link('checkoutSa', 'iamGate', { fromSide: 'r', toSide: 'l', toShift: -12, tone: 'amber', label: 'publish', labelAt: 0.45 }),
          bIn: link('billingSa', 'iamGate', { fromSide: 'r', toSide: 'l', tone: 'amber', label: 'pull' }),
          fIn: link('fulfillSa', 'iamGate', { fromSide: 'r', toSide: 'l', toShift: 12, tone: 'amber', label: 'pull', labelAt: 0.45 }),
          tOk: link('iamGate', 'topic', { fromSide: 'r', toSide: 'l', fromShift: -14, mid: 0.42, tone: 'green', label: 'allow', labelAt: 0.72 }),
          bOk: link('iamGate', 'billingSub', { fromSide: 'r', toSide: 'l', fromShift: -4, toShift: -8, tone: 'green', label: 'allow', labelAt: 0.75 }),
          fBad: link('iamGate', 'billingSub', { fromSide: 'r', toSide: 'l', fromShift: 10, toShift: 12, mid: 0.32, style: 'fail', label: '403 denied', labelAt: 0.6 }),
          fOk: link('iamGate', 'fulfillSub', { fromSide: 'r', toSide: 'l', fromShift: 18, mid: 0.42, tone: 'teal', label: 'allow', labelAt: 0.72 }),
        },
        [
          { path: ['pIn', 'tOk'], kind: 'event', rate: 0.8 },
          { path: ['bIn', 'bOk'], kind: 'fetch', rate: 0.8 },
          { paths: [{ path: ['fIn', 'fOk'], weight: 0.7 }, { path: ['fIn', 'fBad'], weight: 0.3, kind: 'denied' }], pick: 'weights', kind: 'fetch', rate: 1 },
        ],
      ),
    },
  ],
};
