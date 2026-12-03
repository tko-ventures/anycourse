import { box, log, zone, panel, link, tag, mark, scene } from '../../../engine/kit.js';

// The cast: Checkout on the left, Pub/Sub topic/subscription in center, Billing/Fulfillment + DB/DLQ on the right.
const checkout = (x = 84, y = 184, o = {}) => box(x, y, 'Checkout API', { icon: 'service', tone: 'blue', sub: 'publishes orders', ...o });
const subBox = (x = 340, y = 184, label = 'billing-sub', o = {}) => box(x, y, label, { icon: 'split', tone: 'green', ...o });
const billing = (x = 534, y = 184, o = {}) => box(x, y, 'Billing', { icon: 'card', tone: 'green', sub: 'charges card', ...o });
const ledger = (x = 716, y = 184, o = {}) => box(x, y, 'Ledger DB', { icon: 'db', tone: 'violet', sub: 'Cloud SQL', ...o });
const fulfill = (x = 534, y = 184, o = {}) => box(x, y, 'Fulfillment', { icon: 'truck', tone: 'teal', sub: 'calls carrier API', ...o });

export default {
  id: 'pubsub-reliability',
  title: 'Ordering, Retries & Dead Letters',
  summary: 'Handle duplicates, retry backoff, dead-letter topics, ordering keys, and Seek replay.',
  minutes: 10,
  level: 'intermediate',
  metrics: [
    { key: 'redeliv', label: 'Redeliveries', better: 'lower' },
    { key: 'dlq', label: 'Dead-letter msgs', better: 'lower' },
    { key: 'blocked', label: 'Blocked keys', better: 'lower' },
    { key: 'state', label: 'Delivery state' },
  ],
  legend: [
    ['event', 'order event'],
    ['ack', 'ack'],
    ['query', 'database / API call'],
    ['dup', 'redelivery (duplicate)'],
    ['fail', 'lost ack / nack / dead letter'],
    ['meta', 'seek command'],
  ],
  goals: [
    { text: 'Why at-least-once duplicates require idempotency keys on writes', step: 3 },
    { text: 'How an ack lease stops a slow-worker retry storm, and what exponential backoff adds', step: 5 },
    { text: 'How a dead-letter topic takes a poison pill out after max delivery attempts', step: 7 },
    { text: 'How ordering keys trade per-key sequence for head-of-line blocking', step: 8 },
    { text: 'How Seek replays retained events by timestamp or snapshot', step: 9 },
  ],
  quiz: [
    {
      q: 'Billing writes the charge for order #1042 to Ledger DB with a plain <code>INSERT</code>. Its ack is then lost on the way to Pub/Sub. What happens next?',
      options: [
        'Nothing more: #1042 was delivered, so Pub/Sub will not send it again',
        'Pub/Sub delivers #1042 again and Billing charges the card a second time',
        'Pub/Sub sees the committed row in Ledger DB and counts #1042 as acked',
      ],
      answer: 1,
      why: 'Pub/Sub knows only acks. It cannot see the database, and it cannot tell a lost ack from a dead worker, so after the ack deadline it delivers #1042 again. A plain <code>INSERT</code> then writes a second charge; a unique <code>order_id</code> would have made the repeat harmless.',
    },
    {
      q: 'Fulfillment needs 25 s per order, its pull loop never extends a deadline, and <code>fulfill-sub</code> has the default 10 s ack deadline. Which change stops the redeliveries?',
      options: [
        'Raise the ack deadline above 25 s, or let the client library extend it',
        'Start more Fulfillment workers, so that the backlog is cleared sooner',
        'Attach a dead-letter topic, so slow orders leave after five attempts',
      ],
      answer: 0,
      why: 'The orders are healthy; they only need more than 10 s. More workers do not make one order faster, so each still misses the deadline. A dead-letter topic would move good orders out of <code>fulfill-sub</code> unprocessed.',
    },
    {
      q: 'Order #1049 holds broken JSON and fails in every Fulfillment worker. How do you free the workers for healthy orders without losing the broken message?',
      options: [
        'Set the retry policy’s maximum delay to 600 s so it returns less often',
        'Have the worker ack any message it cannot parse and move on to the next',
        'Give fulfill-sub a dead-letter topic that has a subscription of its own',
      ],
      answer: 2,
      why: 'After <code>max-delivery-attempts</code> (5 by default) Pub/Sub moves the message to the dead-letter topic, whose subscription keeps it for inspection. Backoff only slows the loop until retention ends. Acking the message frees the workers but throws the order away.',
    },
    {
      q: 'Checkout publishes with the order ID as ordering key, and Billing’s subscription has message ordering on. The first event of order A keeps failing. Order B’s events were published after it. What happens?',
      options: [
        'The events of both orders wait until order A’s first event is acked',
        'Later events of order A wait; order B’s events are still delivered',
        'Pub/Sub skips the failing event and delivers order A’s next event',
      ],
      answer: 1,
      why: 'Order is kept per key. Skipping the failing event would break exactly the sequence the key promises, so later events of order A wait behind it: head-of-line blocking. Order B has a different key, so its events keep flowing.',
    },
    {
      q: 'Billing acked two hours of orders while it had a tax bug. <code>billing-sub</code> has default settings, the topic has no retention set, and nobody took a snapshot. Can Seek bring those orders back?',
      options: [
        'Yes: every subscription keeps its acked messages for 7 days by default',
        'Yes: Seek asks the orders topic to publish the two hours once more',
        'No: acked messages are kept only if that was configured beforehand',
      ],
      answer: 2,
      why: 'The 7-day default covers unacked messages only. Seek to a time can redeliver acked messages if the subscription was set to retain them (<code>--retain-acked-messages</code>) or the topic has message retention; a snapshot taken before the deploy would also do. None of these existed here.',
    },
  ],
  steps: [
    {
      short: 'Baseline',
      chapter: 'setup',
      title: 'At-least-once delivery protects against lost orders',
      body: [
        'Billing pulls order events from <code>billing-sub</code>. For each one it writes the payment row to Ledger DB, a Cloud SQL database, and then sends an ack to Pub/Sub.',
        'This is the at-least-once delivery of the previous lesson: a message stays in the subscription until it is acked. If a Billing worker dies halfway through order <code>#1042</code>, Pub/Sub delivers <code>#1042</code> again, so no paid order is lost.',
      ],
      callout: { kind: 'tip', text: 'The order of the two actions matters: write first, ack second. A worker that acked first and then crashed before the write would lose the order for good.' },
      metrics: { redeliv: 0, dlq: 0, blocked: 0, state: 'healthy' },
      scene: scene(
        {
          checkout: checkout(76, 184),
          sub: subBox(284, 184, 'billing-sub', { sub: 'at-least-once' }),
          billing: billing(496, 184),
          ledger: ledger(718, 184),
          info: panel(400, 424, 'Normal acknowledgement flow', [
            '+ 1. billing-sub delivers order #1042 to Billing',
            '+ 2. Billing commits $59.90 in Ledger DB, then acks',
            '+ 3. Pub/Sub removes #1042 from billing-sub',
          ], { w: 530 }),
        },
        {
          c2s: link('checkout', 'sub', { tone: 'green', label: '#1042' }),
          s2b: link('sub', 'billing', { fromSide: 'r', toSide: 'l', fromShift: -12, toShift: -12, tone: 'green', label: 'deliver' }),
          ackOk: link('billing', 'sub', { fromSide: 'l', toSide: 'r', fromShift: 12, toShift: 12, tone: 'green', label: 'ack' }),
          b2l: link('billing', 'ledger', { tone: 'violet', label: 'INSERT' }),
        },
        [
          { path: ['c2s', 's2b'], kind: 'event', rate: 0.8 },
          { path: ['b2l'], kind: 'query', rate: 0.8 },
          { path: ['ackOk'], kind: 'ack', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Duplicate',
      chapter: 'problem',
      title: 'A dropped ack triggers a duplicate delivery and double charge',
      body: [
        'Billing commits the $59.90 charge for order <code>#1042</code>. Then a network fault loses its ack on the way to Pub/Sub.',
        'Pub/Sub cannot tell a lost ack from a dead worker. When the 10 s ack deadline passes, it delivers <code>#1042</code> again. Billing runs the same plain <code>INSERT</code> a second time, and the shopper is charged 2 × $59.90 = $119.80.',
      ],
      callout: { kind: 'warn', text: 'Duplicates are a normal part of at-least-once delivery, not a rare accident: a lost ack, a slow handler or a worker restart each cause one.' },
      changes: [
        '+ Double-charge hazard',
        '− Normal acknowledgement flow',
        '~ Billing’s ack is lost, so billing-sub redelivers and Ledger DB charges #1042 twice',
        '~ Redeliveries 0 → 1 · Delivery state healthy → double charge!',
      ],
      metrics: { redeliv: { v: 1, tone: 'warn' }, dlq: 0, blocked: 0, state: { v: 'double charge!', tone: 'bad' } },
      scene: scene(
        {
          checkout: checkout(76, 184),
          sub: subBox(284, 184, 'billing-sub', { tone: 'amber', sub: 'no ack in 10 s' }),
          billing: billing(496, 184, { sub: 'plain INSERT', tags: [tag('no dedup!', 'red')] }),
          ledger: ledger(718, 184, { state: 'hot', sub: '$119.80 charged!', tags: [tag('2 rows for #1042', 'red')] }),
          dupPanel: panel(400, 424, 'Double-charge hazard', [
            '! delivery 1: INSERT $59.90, then the ack is lost',
            '! delivery 2: INSERT again → shopper charged $119.80',
          ], { w: 545 }),
        },
        {
          c2s: link('checkout', 'sub', { tone: 'green', label: '#1042' }),
          s2b: link('sub', 'billing', { fromSide: 'r', toSide: 'l', fromShift: -12, toShift: -12, tone: 'pink', label: 'redeliver' }),
          ackDrop: link('billing', 'sub', { fromSide: 'l', toSide: 'r', fromShift: 12, toShift: 12, style: 'fail', label: 'ack lost' }),
          b2l: link('billing', 'ledger', { tone: 'red', label: '2nd INSERT' }),
        },
        [
          { path: ['c2s'], kind: 'event', rate: 0.6 },
          { path: ['s2b'], kind: 'dup', rate: 1.0 },
          { path: ['ackDrop'], kind: 'fail', rate: 0.7 },
          { path: ['b2l'], kind: 'dup', rate: 1.0 },
        ],
      ),
    },
    {
      short: 'Idempotent',
      chapter: 'solution',
      title: 'Idempotency keys make duplicate deliveries harmless',
      body: [
        'Turn Billing into an <span class="term">idempotent consumer</span>: a handler that leaves the same result whether it runs a message once or five times.',
        'Billing uses the order number as its <span class="term">idempotency key</span>, a value that is the same on every delivery of one piece of work. Ledger DB gets a unique constraint on <code>order_id</code>, so the second <code>INSERT</code> for <code>#1042</code> adds no row. Billing acks, and the shopper has paid $59.90 once.',
      ],
      callout: { kind: 'insight', text: 'Exactly-once delivery is an optional pull-subscription setting, off by default. After a successful ack, that message is not sent again. A lost ack still is, and a second publish is a different message. Keep the key.' },
      changes: [
        '+ Idempotent consumer writes',
        '− Double-charge hazard',
        '~ Ledger DB has a unique order_id, so the repeated INSERT adds no row',
        '~ Delivery state double charge! → idempotent ok',
      ],
      metrics: { redeliv: 1, dlq: 0, blocked: 0, state: { v: 'idempotent ok', tone: 'good' } },
      scene: scene(
        {
          checkout: checkout(76, 184),
          sub: subBox(284, 184, 'billing-sub', { sub: 'redelivers #1042' }),
          billing: billing(496, 184, { sub: 'key: order_id', tags: [tag('safe to repeat', 'green')] }),
          ledger: ledger(718, 184, { sub: 'UNIQUE (order_id)', tags: [tag('$59.90 once', 'green')] }),
          idemPanel: panel(400, 424, 'Idempotent consumer writes', [
            '+ INSERT ... ON CONFLICT (order_id) DO NOTHING',
            '+ duplicate #1042 inserts 0 rows → Billing acks',
          ], { w: 545 }),
        },
        {
          c2s: link('checkout', 'sub', { tone: 'green', label: '#1042' }),
          s2b: link('sub', 'billing', { fromSide: 'r', toSide: 'l', fromShift: -12, toShift: -12, tone: 'pink', label: 'redeliver' }),
          ackOk: link('billing', 'sub', { fromSide: 'l', toSide: 'r', fromShift: 12, toShift: 12, tone: 'green', label: 'ack' }),
          b2l: link('billing', 'ledger', { tone: 'violet', label: 'INSERT' }),
        },
        [
          { path: ['c2s'], kind: 'event', rate: 0.6 },
          { path: ['s2b'], kind: 'dup', rate: 0.8 },
          { path: ['ackOk'], kind: 'ack', rate: 0.8 },
          { path: ['b2l'], kind: 'query', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Ack expiry',
      chapter: 'problem',
      title: 'A 25 s job outlives the 10 s ack deadline and starts a retry storm',
      body: [
        'Fulfillment starts booking each parcel through a carrier’s API, which takes 25 s to answer. Its pull loop is hand-written and never extends a deadline, and <code>fulfill-sub</code> still has the default 10 s ack deadline.',
        'So Pub/Sub delivers every order again at 10 s and at 20 s, while the first attempt is still running. In this example 9 orders are in flight: 9 × 2 = 18 redeliveries. Retries that pile more work onto an already slow service are a <span class="term">retry storm</span>.',
      ],
      callout: { kind: 'warn', text: 'Each redelivery calls the carrier again. One slow dependency now gets three times the traffic, and a parcel is booked three times unless Fulfillment is idempotent too.' },
      changes: [
        '+ fulfill-sub, Fulfillment, Carrier API & Retry storm from 10 s expiry',
        '− billing-sub, Billing, Ledger DB & Idempotent consumer writes',
        '~ Redeliveries 1 → 18 · Delivery state idempotent ok → retry storm!',
      ],
      metrics: { redeliv: { v: 18, tone: 'bad' }, dlq: 0, blocked: 0, state: { v: 'retry storm!', tone: 'bad' } },
      scene: scene(
        {
          checkout: checkout(76, 184),
          sub: subBox(284, 184, 'fulfill-sub', { tone: 'red', sub: 'deadline: 10 s', tags: [tag('redelivers at 10 s', 'red')] }),
          fulfill: fulfill(504, 184, { state: 'hot', load: 0.92, sub: '25 s > 10 s', tags: [tag('3 attempts per order', 'red')] }),
          carrier: box(718, 184, 'Carrier API', { icon: 'globe', tone: 'amber', sub: '25 s latency' }),
          stormPanel: panel(400, 424, 'Retry storm from 10 s expiry', [
            '! one order: delivered at 0 s, again at 10 s and 20 s',
            '! 9 orders in flight × 2 extra = 18 redeliveries',
          ], { w: 545 }),
        },
        {
          c2s: link('checkout', 'sub', { tone: 'green', label: 'orders' }),
          s2f: link('sub', 'fulfill', { fromSide: 'r', toSide: 'l', fromShift: -12, toShift: -12, tone: 'pink', label: 'redeliver' }),
          exp: link('fulfill', 'sub', { fromSide: 'l', toSide: 'r', fromShift: 12, toShift: 12, style: 'fail', label: 'no ack' }),
          f2c: link('fulfill', 'carrier', { tone: 'amber', label: '3 × 25 s' }),
        },
        [
          { path: ['c2s'], kind: 'event', rate: 0.6 },
          { path: ['s2f'], kind: 'dup', rate: 1.6 },
          { path: ['exp'], kind: 'fail', rate: 0.9 },
          { path: ['f2c'], kind: 'query', rate: 1.5 },
        ],
      ),
    },
    {
      short: 'Backoff',
      chapter: 'solution',
      title: 'Give the work a long enough ack lease, and back off on real failures',
      body: [
        'First give the work enough time. Raise the ack deadline of <code>fulfill-sub</code> from 10 s to 60 s (600 s is the limit). Or use the Pub/Sub client library, which keeps extending the deadline while the handler runs. That hold on a message is its <span class="term">ack lease</span>.',
        'Some deliveries will still fail, for instance when the carrier is down. A retry policy with <span class="term">exponential backoff</span> makes Pub/Sub wait before it redelivers a message. The wait starts at <code>--min-retry-delay</code> and grows with each further failure, up to <code>--max-retry-delay</code> (600 s at most).',
      ],
      callout: { kind: 'tip', text: 'Without a retry policy Pub/Sub redelivers at once. A long ack deadline has a price too: a crashed worker’s messages can wait out the whole deadline before another worker gets them.' },
      changes: [
        '+ Ack leases + exponential backoff',
        '− Retry storm from 10 s expiry',
        '~ fulfill-sub: ack deadline 10 s → 60 s, retry policy with backoff',
        '~ Fulfillment handles each order once; Carrier API is back to normal load',
        '~ Redeliveries 18 → 0 · Delivery state retry storm! → backoff + lease',
      ],
      metrics: { redeliv: { v: 0, tone: 'good' }, dlq: 0, blocked: 0, state: { v: 'backoff + lease', tone: 'good' } },
      scene: scene(
        {
          checkout: checkout(76, 184),
          sub: subBox(284, 184, 'fulfill-sub', { tone: 'green', sub: 'deadline: 60 s', tags: [tag('backoff 10–600 s', 'green')] }),
          fulfill: fulfill(504, 184, { load: 0.35, sub: 'finishes in 25 s', tags: [tag('1 attempt per order', 'green')] }),
          carrier: box(718, 184, 'Carrier API', { icon: 'globe', tone: 'teal', sub: 'healthy 200 OK' }),
          backPanel: panel(400, 424, 'Ack leases + exponential backoff', [
            '+ --ack-deadline=60 : 25 s of work fits, no expiry',
            '+ --min-retry-delay=10s --max-retry-delay=600s',
            '# a failed message waits 10 s, then longer, at most 600 s',
          ], { w: 545 }),
        },
        {
          c2s: link('checkout', 'sub', { tone: 'green', label: 'orders' }),
          s2f: link('sub', 'fulfill', { fromSide: 'r', toSide: 'l', fromShift: -12, toShift: -12, tone: 'green', label: 'deliver' }),
          ackOk: link('fulfill', 'sub', { fromSide: 'l', toSide: 'r', fromShift: 12, toShift: 12, tone: 'green', label: 'ack' }),
          f2c: link('fulfill', 'carrier', { tone: 'teal', label: '1 × 25 s' }),
        },
        [
          { path: ['c2s', 's2f'], kind: 'event', rate: 0.8 },
          { path: ['ackOk'], kind: 'ack', rate: 0.7 },
          { path: ['f2c'], kind: 'query', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Poison pill',
      chapter: 'problem',
      title: 'One malformed order is redelivered for days',
      body: [
        'A bad Checkout release publishes order <code>#1049</code> with broken JSON. The worker cannot parse it, so it sends a <span class="term">nack</span>: a negative acknowledgement that tells Pub/Sub “not processed, deliver it again”.',
        'No worker will ever parse it. A message that fails every time is a <span class="term">poison pill</span>. Pub/Sub sets no limit on retries by default, so <code>#1049</code> keeps coming back, 42 times so far, until its 7-day retention ends. Every attempt takes a worker away from healthy orders.',
      ],
      callout: { kind: 'warn', text: 'Backoff only makes the loop slower. Nothing stops it before the message’s retention ends, and then the order is deleted without anyone having looked at it.' },
      changes: [
        '+ Poison-pill loop',
        '− Carrier API & Ack leases + exponential backoff',
        '~ Fulfillment nacks malformed order #1049 again and again',
        '~ Redeliveries 0 → 42 · Delivery state backoff + lease → poison loop!',
      ],
      metrics: { redeliv: { v: 42, tone: 'bad' }, dlq: 0, blocked: 0, state: { v: 'poison loop!', tone: 'bad' } },
      scene: scene(
        {
          checkout: checkout(92, 184, { sub: 'sent bad JSON #1049' }),
          sub: subBox(366, 184, 'fulfill-sub', { tone: 'red', sub: 'no retry limit', tags: [tag('42 redeliveries', 'red')] }),
          fulfill: fulfill(652, 184, { state: 'hot', tone: 'red', sub: 'cannot parse #1049' }),
          poisonPanel: panel(400, 424, 'Poison-pill loop', [
            '! #1049 fails in every worker that pulls it',
            '! each nack sends it back to fulfill-sub; no limit',
          ], { w: 545 }),
        },
        {
          c2s: link('checkout', 'sub', { tone: 'amber', label: 'bad #1049' }),
          s2f: link('sub', 'fulfill', { fromSide: 'r', toSide: 'l', fromShift: -12, toShift: -12, tone: 'pink', label: 'redeliver #1049' }),
          nack: link('fulfill', 'sub', { fromSide: 'l', toSide: 'r', fromShift: 12, toShift: 12, style: 'dashed', tone: 'red', label: 'nack' }),
        },
        [
          { path: ['c2s'], kind: 'event', rate: 0.4 },
          { path: ['s2f'], kind: 'dup', rate: 1.5 },
          { path: ['nack'], kind: 'fail', rate: 1.5 },
        ],
      ),
    },
    {
      short: 'Dead letter',
      chapter: 'solution',
      title: 'A dead-letter topic takes the poison pill out after 5 attempts',
      body: [
        'Give <code>fulfill-sub</code> a <span class="term">dead-letter topic</span>: a second topic, here <code>orders-dlq</code>, to which Pub/Sub moves a message it could not deliver. <code>max-delivery-attempts</code> sets the limit, from 5 to 100, and 5 is the default. Other systems call this a dead-letter queue, hence “DLQ”.',
        'After five failed attempts, one delivery and four redeliveries, Pub/Sub publishes <code>#1049</code> to <code>orders-dlq</code> and removes it from <code>fulfill-sub</code>. A topic stores nothing by itself, so <code>orders-dlq</code> has its own subscription, <code>orders-dlq-sub</code>. It keeps the message for an engineer to inspect.',
      ],
      callout: { kind: 'warn', text: 'Pub/Sub forwards as its own Google-managed service account, its service agent. It needs <code>roles/pubsub.publisher</code> on <code>orders-dlq</code> and <code>roles/pubsub.subscriber</code> on <code>fulfill-sub</code>, or nothing is forwarded.' },
      changes: [
        '+ orders-dlq Topic, orders-dlq-sub & Dead-letter policy on fulfill-sub',
        '− Poison-pill loop',
        '~ Fulfillment is back to healthy orders',
        '~ Redeliveries 42 → 4 · Dead-letter msgs 0 → 1 · Delivery state poison loop! → captured in DLQ',
      ],
      metrics: { redeliv: { v: 4, tone: 'good' }, dlq: { v: 1, tone: 'warn' }, blocked: 0, state: { v: 'captured in DLQ', tone: 'good' } },
      scene: scene(
        {
          checkout: checkout(92, 150),
          sub: subBox(366, 150, 'fulfill-sub', { tone: 'green', sub: 'max-delivery-attempts: 5' }),
          fulfill: fulfill(666, 150, { sub: 'healthy orders flow', tags: [tag('unblocked', 'green')] }),
          dlq: box(366, 290, 'orders-dlq Topic', { icon: 'alert', tone: 'amber', sub: 'dead-letter topic' }),
          dlqSub: box(666, 290, 'orders-dlq-sub', { icon: 'split', tone: 'amber', sub: 'keeps #1049 to inspect', tags: [tag('1 dead-lettered', 'amber')] }),
          dlqPanel: panel(400, 432, 'Dead-letter policy on fulfill-sub', [
            '+ --dead-letter-topic=orders-dlq --max-delivery-attempts=5',
            '# service agent: publisher on orders-dlq, subscriber on fulfill-sub',
            '# the limit is approximate: forwarding is best effort',
          ], { w: 560 }),
        },
        {
          c2s: link('checkout', 'sub', { tone: 'green', label: 'orders' }),
          s2f: link('sub', 'fulfill', { fromSide: 'r', toSide: 'l', tone: 'green', label: 'valid ok' }),
          s2d: link('sub', 'dlq', { fromSide: 'b', toSide: 't', style: 'dashed', tone: 'amber', label: 'after 5 attempts' }),
          d2s: link('dlq', 'dlqSub', { fromSide: 'r', toSide: 'l', tone: 'amber', label: '#1049' }),
        },
        [
          { path: ['c2s', 's2f'], kind: 'event', rate: 0.9 },
          { path: ['s2d', 'd2s'], kind: 'fail', rate: 0.5 },
        ],
      ),
    },
    {
      short: 'Ordering',
      chapter: 'tradeoff',
      title: 'Ordering keys keep each order’s events in sequence, at a price',
      body: [
        'By default Pub/Sub may deliver <code>order.refunded</code> before <code>order.placed</code>. To prevent that, Checkout gives both messages the same <span class="term">ordering key</span>, here the order’s ID, and Billing reads from a subscription created with <code>--enable-message-ordering</code>. Messages that share a key then arrive in the order Pub/Sub received them.',
        'The price is <span class="term">head-of-line blocking</span>. While event <code>A0</code> of order A keeps failing, <code>A2</code> and <code>A4</code> wait behind it, until <code>A0</code> is acked or moved to a dead-letter topic. Order B has another key, so its events keep flowing.',
      ],
      callout: { kind: 'warn', text: 'All messages of one key must be published in the same region, so Checkout uses a locational endpoint, which is tied to one region. And message ordering is fixed when a subscription is created: an existing one cannot be switched.' },
      changes: [
        '+ ordered stream, Billing key A, Billing key B & Ordering key trade-off',
        '− fulfill-sub, Fulfillment, orders-dlq Topic, orders-dlq-sub & Dead-letter policy on fulfill-sub',
        '~ Checkout API publishes with an ordering key, always in the same region',
        '~ Redeliveries 4 → 2 · Blocked keys 0 → 1 · Delivery state captured in DLQ → key head blocked',
      ],
      metrics: { redeliv: { v: 2, tone: 'warn' }, dlq: 1, blocked: { v: 1, tone: 'warn' }, state: { v: 'key head blocked', tone: 'warn' } },
      scene: scene(
        {
          checkout: checkout(86, 176, { sub: 'one region' }),
          ordLog: log(444, 176, 'ordered stream', {
            slots: 6,
            to: 5,
            keys: ['A', 'B', 'A', 'B', 'A'],
            cells: { 0: 'hot', 1: 'dim' },
            marks: [mark(0, 'A0: 2 redeliveries', 'red'), mark(2, 'B1 acked', 'green', 'bottom')],
            sub: 'keys: A, B',
          }),
          workerA: box(702, 114, 'Billing key A', { icon: 'card', tone: 'red', sub: 'A0 fails · A2 waits', tags: [tag('head blocked', 'red')] }),
          workerB: box(702, 250, 'Billing key B', { icon: 'card', tone: 'green', sub: 'B1 ok · B3 flows', tags: [tag('unblocked', 'green')] }),
          ordPanel: panel(400, 424, 'Ordering key trade-off', [
            '+ same key (order A): delivered in the order published',
            '! A0 fails → A2 and A4 wait; order B keeps flowing',
            '# when A0 is redelivered, later A events are sent again too',
          ], { w: 550 }),
        },
        {
          c2o: link('checkout', 'ordLog', { tone: 'amber', label: 'key: A/B' }),
          o2a: link('ordLog', 'workerA', { fromSide: 'r', toSide: 'l', fromShift: -8, tone: 'pink', label: 'A0 again', labelAt: 0.55 }),
          o2b: link('ordLog', 'workerB', { fromSide: 'r', toSide: 'l', fromShift: 8, tone: 'green', label: 'B flows', labelAt: 0.75 }),
        },
        [
          { path: ['c2o'], kind: 'event', keys: ['A', 'B'], rate: 0.7 },
          { path: ['o2a'], kind: 'dup', rate: 0.7 },
          { path: ['o2b'], kind: 'event', keys: ['B'], rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Seek replay',
      chapter: 'technique',
      title: 'Seek rewinds a subscription to replay messages it already acked',
      body: [
        'Billing ran with a tax bug for two hours. The bug is fixed, but Billing acked those orders, and an acked message is normally gone from its subscription.',
        'Nimbus had prepared: <code>billing-sub</code> already had <code>--retain-acked-messages</code> set, so acked messages stay for its 7-day retention too. <span class="term">Seek</span> moves the subscription back to a time: every message published after it counts as unacked again and is redelivered. Seek can also return to a <span class="term">snapshot</span>, a saved record of what a subscription had not yet acked.',
      ],
      callout: { kind: 'tip', text: 'A replay is redelivery on purpose. Billing v2 must overwrite each order’s row with the corrected tax: the “do nothing” insert of step 3 would skip every replayed order.' },
      changes: [
        '+ Seek Replay, retained stream, Billing v2 & Replaying via Seek timestamp or snapshot',
        '− ordered stream, Billing key A, Billing key B & Ordering key trade-off',
        '~ Checkout API dimmed: it publishes nothing again during the replay',
        '~ Redeliveries 2 → 4 · Blocked keys 1 → 0 · Delivery state key head blocked → seek replayed',
      ],
      metrics: { redeliv: { v: 4, tone: 'good' }, dlq: 1, blocked: 0, state: { v: 'seek replayed', tone: 'good' } },
      scene: scene(
        {
          seekCtl: box(82, 132, 'Seek Replay', { icon: 'clock', tone: 'amber', sub: 'to time T0' }),
          checkout: checkout(82, 256, { state: 'dim', sub: 'untouched' }),
          retLog: log(446, 184, 'retained stream', {
            slots: 7,
            to: 7,
            cells: { '0-1': 'dim', '2-5': 'hot' },
            marks: [mark(2, 'seek to T0', 'amber'), mark(6, 'acked up to here', 'slate', 'bottom')],
            sub: 'acked kept 7 d',
          }),
          billingV2: box(706, 184, 'Billing v2', { icon: 'card', tone: 'green', sub: 'tax fix deployed', tags: [tag('replays 2–5', 'green')] }),
          seekPanel: panel(400, 424, 'Replaying via Seek timestamp or snapshot', [
            '+ gcloud pubsub subscriptions seek billing-sub --time=T0',
            '+ messages 2..5 count as unacked again → 4 redeliveries',
            '# nothing retained? only a snapshot taken before the',
            '#   deploy can go back (a snapshot lasts at most 7 days)',
          ], { w: 545 }),
        },
        {
          sk2r: link('seekCtl', 'retLog', { fromSide: 'r', toSide: 'l', tone: 'amber', label: 'seek T0', labelAt: 0.25 }),
          r2b: link('retLog', 'billingV2', { fromSide: 'r', toSide: 'l', tone: 'green', label: 'replay' }),
        },
        [
          { path: ['sk2r'], kind: 'meta', rate: 0.7 },
          { path: ['r2b'], kind: 'event', rate: 1.0 },
        ],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap',
      body: [
        `<ul class="takeaways">
          <li>Pub/Sub delivers at least once. Make every handler an <b>idempotent consumer</b> that writes under an <b>idempotency key</b> taken from the order.</li>
          <li>Give slow work a long enough ack deadline or an auto-extended <b>ack lease</b>. Add <b>exponential backoff</b> (<code>--min-retry-delay</code>, <code>--max-retry-delay</code>) for real failures.</li>
          <li>A <b>dead-letter topic</b> takes a <b>poison pill</b> out after <code>max-delivery-attempts</code> (5 by default). It needs its own subscription and two IAM grants.</li>
          <li><b>Ordering keys</b>, with message ordering on the subscription, keep one key’s messages in sequence. The cost is <b>head-of-line blocking</b> for that key.</li>
          <li><b>Seek</b> replays by time only what was retained (<code>--retain-acked-messages</code>), or returns to a <b>snapshot</b>. The handler must cope with the repeats.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Cloud Tasks, Eventarc & Workflows</b>. Picking queues, event routing, or multi-step orchestrators.' },
      metrics: { redeliv: { v: 4, tone: 'good' }, dlq: 1, blocked: 0, state: { v: 'seek replayed', tone: 'good' } },
      scene: scene(
        {
          seekCtl: box(82, 132, 'Seek Replay', { icon: 'clock', tone: 'amber', sub: 'to time T0' }),
          checkout: checkout(82, 256, { state: 'dim', sub: 'untouched' }),
          retLog: log(446, 184, 'retained stream', {
            slots: 7,
            to: 7,
            cells: { '0-1': 'dim', '2-5': 'hot' },
            marks: [mark(2, 'seek to T0', 'amber'), mark(6, 'acked up to here', 'slate', 'bottom')],
            sub: 'acked kept 7 d',
          }),
          billingV2: box(706, 184, 'Billing v2', { icon: 'card', tone: 'green', sub: 'tax fix deployed', tags: [tag('replays 2–5', 'green')] }),
          seekPanel: panel(400, 424, 'Replaying via Seek timestamp or snapshot', [
            '+ gcloud pubsub subscriptions seek billing-sub --time=T0',
            '+ messages 2..5 count as unacked again → 4 redeliveries',
            '# nothing retained? only a snapshot taken before the',
            '#   deploy can go back (a snapshot lasts at most 7 days)',
          ], { w: 545 }),
        },
        {
          sk2r: link('seekCtl', 'retLog', { fromSide: 'r', toSide: 'l', tone: 'amber', label: 'seek T0', labelAt: 0.25 }),
          r2b: link('retLog', 'billingV2', { fromSide: 'r', toSide: 'l', tone: 'green', label: 'replay' }),
        },
        [
          { path: ['sk2r'], kind: 'meta', rate: 0.7 },
          { path: ['r2b'], kind: 'event', rate: 1.0 },
        ],
      ),
    },
  ],
};
