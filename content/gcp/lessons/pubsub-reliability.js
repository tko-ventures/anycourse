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
  summary: 'Handle duplicates, retry backoff, Dead-Letter Topics, ordering keys, and Seek replay cleanly.',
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
    ['ack', 'ack / committed'],
    ['dup', 'duplicate delivery'],
    ['denied', 'risk / retry loop'],
    ['fail', 'nack / dead-letter'],
    ['meta', 'seek / ordering'],
  ],
  goals: [
    { text: 'Why at-least-once duplicates require idempotency keys on writes', step: 3 },
    { text: 'How ack leases and exponential backoff stop slow-worker retry storms', step: 5 },
    { text: 'How Dead-Letter Topics capture poison pills after max delivery attempts', step: 7 },
    { text: 'How ordering keys trade per-key sequence for head-of-line blocking', step: 8 },
    { text: 'How Seek replays retained events by timestamp or snapshot', step: 9 },
  ],
  quiz: [
    {
      q: 'Billing charges order #1042 in Cloud SQL, then its network connection drops before <code>ack()</code> reaches Pub/Sub. What happens next without idempotency?',
      options: [
        'Pub/Sub deletes #1042 immediately because the TCP socket closed',
        'Pub/Sub redelivers #1042 and Billing risks charging the card twice',
        'Checkout automatically rolls back the shopper session and refunds',
      ],
      answer: 1,
      why: 'Under at-least-once delivery, an unacknowledged message is redelivered. Without an idempotency key or unique upsert, the consumer executes the charge a second time.',
    },
    {
      q: 'Fulfillment calls a shipping carrier API that takes 25 s to answer, while <code>fulfill-sub</code> keeps the default 10 s ack deadline. How do you stop the retry storm?',
      options: [
        'Extend the ack lease and configure exponential backoff on retries',
        'Set max-delivery-attempts to 1 so slow orders vanish after 10 s',
        'Switch Checkout to synchronous HTTP calls for every fulfillment task',
      ],
      answer: 0,
      why: 'Extending the ack deadline (or letting the SDK auto-extend leases) stops premature redelivery during normal 25 s work, while exponential backoff calms real retries.',
    },
    {
      q: 'A malformed JSON order crashes Fulfillment workers on every attempt. How do you protect healthy orders without losing the broken message?',
      options: [
        'Disable message retention on the subscription so it drops in 10 s',
        'Lower the ack deadline to 1 s so workers fail and cycle faster',
        'Attach a Dead-Letter Topic with max-delivery-attempts set to 5',
      ],
      answer: 2,
      why: 'A Dead-Letter Topic isolates poison pills after max-delivery-attempts (5 by default, up to 100), freeing workers while preserving the payload for inspection.',
    },
    {
      q: 'Billing enables regional ordering keys by <code>orderId</code>. Order A’s creation event hits a transient DB error, while order B’s events arrive behind it. What happens?',
      options: [
        'Later events for order A pause while order B keeps processing',
        'All events for both order A and order B pause across the region',
        'Pub/Sub skips order A’s failed event and delivers its refund first',
      ],
      answer: 0,
      why: 'Ordering keys guarantee sequence per key, causing head-of-line blocking only for subsequent messages sharing key A while unrelated keys like B continue independently.',
    },
  ],
  steps: [
    {
      short: 'Baseline',
      chapter: 'setup',
      title: 'At-least-once delivery protects against lost orders',
      body: [
        'Billing consumes order events from <code>billing-sub</code>, writes the payment row to Cloud SQL, and sends an <code>ack()</code> back to Pub/Sub.',
        'At-least-once delivery ensures no paid order disappears if a worker restarts mid-request, because unacked messages always come back.',
      ],
      callout: { kind: 'tip', text: 'Cloud Pub/Sub keeps messages safe until an explicit ack confirms downstream processing succeeded.' },
      metrics: { redeliv: 0, dlq: 0, blocked: 0, state: 'healthy' },
      scene: scene(
        {
          checkout: checkout(76, 184),
          sub: subBox(284, 184, 'billing-sub', { sub: 'at-least-once' }),
          billing: billing(496, 184),
          ledger: ledger(718, 184),
          info: panel(400, 424, 'Normal acknowledgement flow', [
            '+ 1. billing-sub delivers order #1042 to Billing',
            '+ 2. Billing commits $59.90 in Ledger DB -> sends ack()',
          ], { w: 530 }),
        },
        {
          c2s: link('checkout', 'sub', { tone: 'green', label: '#1042' }),
          s2b: link('sub', 'billing', { tone: 'green', label: 'deliver' }),
          b2l: link('billing', 'ledger', { tone: 'violet', label: 'INSERT' }),
        },
        [
          { path: ['c2s', 's2b'], kind: 'event', rate: 0.8 },
          { path: ['b2l'], kind: 'ack', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Duplicate',
      chapter: 'problem',
      title: 'A dropped ack triggers a duplicate delivery and double charge',
      body: [
        'Billing commits the $59.90 charge for order <code>#1042</code>, then its network drops the <code>ack()</code> packet before Pub/Sub hears it.',
        'Pub/Sub assumes failure and redelivers <code>#1042</code>. Because Billing runs an unguarded insert, the shopper gets charged twice.',
      ],
      callout: { kind: 'warn', text: 'At-least-once delivery means duplicates are normal during network blips or restarts, never a rare edge case.' },
      changes: [
        '+ Double-charge hazard',
        '− Normal acknowledgement flow',
        '~ Billing ack drops and Ledger DB charges #1042 twice',
        '~ Redeliveries 0 → 1 · Delivery state healthy → double charge!',
      ],
      metrics: { redeliv: { v: 1, tone: 'warn' }, dlq: 0, blocked: 0, state: { v: 'double charge!', tone: 'bad' } },
      scene: scene(
        {
          checkout: checkout(76, 184),
          sub: subBox(284, 184, 'billing-sub', { tone: 'amber', sub: 'ack missed!' }),
          billing: billing(496, 184, { sub: 'blind INSERT', tags: [tag('no dedup!', 'red')] }),
          ledger: ledger(718, 184, { state: 'hot', sub: '$119.80 charged!', tags: [tag('2x row!', 'red')] }),
          dupPanel: panel(400, 424, 'Double-charge hazard', [
            '! first attempt charged $59.90, then ack() dropped',
            '! redelivery runs INSERT again -> shopper charged $119.80',
          ], { w: 545 }),
        },
        {
          c2s: link('checkout', 'sub', { tone: 'green', label: '#1042' }),
          s2b: link('sub', 'billing', { fromSide: 'r', toSide: 'l', fromShift: -12, toShift: -12, tone: 'red', label: 'retry' }),
          ackDrop: link('billing', 'sub', { fromSide: 'l', toSide: 'r', fromShift: 12, toShift: 12, style: 'fail', label: 'ack lost' }),
          b2l: link('billing', 'ledger', { tone: 'red', label: '2x write!' }),
        },
        [
          { path: ['c2s'], kind: 'event', rate: 0.6 },
          { path: ['s2b'], kind: 'dup', rate: 1.0 },
          { path: ['ackDrop'], kind: 'fail', rate: 0.7 },
          { path: ['b2l'], kind: 'denied', rate: 1.0 },
        ],
      ),
    },
    {
      short: 'Idempotent',
      chapter: 'solution',
      title: 'Idempotency keys make duplicate deliveries harmless',
      body: [
        'Turn Billing into an <span class="term">idempotent consumer</span>: a handler whose result stays identical whether a message runs once or multiple times.',
        'Billing extracts an <span class="term">idempotency key</span> (<code>orderId: 1042</code>) and writes with a unique database constraint or upsert. When the duplicate arrives, Ledger DB ignores the repeat and Billing acks cleanly.',
      ],
      callout: { kind: 'insight', text: 'Cloud Pub/Sub also offers optional regional exactly-once delivery, yet app-level idempotency keys remain essential for external APIs and databases.' },
      changes: [
        '+ Idempotent consumer writes',
        '− Double-charge hazard',
        '~ Billing deduplicates with orderId upsert on Ledger DB',
        '~ Delivery state double charge! → idempotent ok',
      ],
      metrics: { redeliv: 1, dlq: 0, blocked: 0, state: { v: 'idempotent ok', tone: 'good' } },
      scene: scene(
        {
          checkout: checkout(76, 184),
          sub: subBox(284, 184, 'billing-sub', { sub: 'redelivers #1042' }),
          billing: billing(496, 184, { sub: 'key: orderId 1042', tags: [tag('upsert safe', 'green')] }),
          ledger: ledger(718, 184, { sub: 'UNIQUE(orderId)', tags: [tag('$59.90 once', 'green')] }),
          idemPanel: panel(400, 424, 'Idempotent consumer writes', [
            '+ INSERT ... ON CONFLICT (order_id) DO NOTHING',
            '+ duplicate #1042 returns already-settled -> sends ack()',
          ], { w: 545 }),
        },
        {
          c2s: link('checkout', 'sub', { tone: 'green', label: '#1042' }),
          s2b: link('sub', 'billing', { fromSide: 'r', toSide: 'l', fromShift: -12, toShift: -12, tone: 'green', label: 'dedup' }),
          ackOk: link('billing', 'sub', { fromSide: 'l', toSide: 'r', fromShift: 12, toShift: 12, tone: 'green', label: 'ack ok' }),
          b2l: link('billing', 'ledger', { tone: 'violet', label: 'upsert' }),
        },
        [
          { path: ['c2s'], kind: 'event', rate: 0.6 },
          { path: ['s2b'], kind: 'dup', rate: 0.8 },
          { path: ['ackOk'], kind: 'ack', rate: 0.8 },
          { path: ['b2l'], kind: 'ack', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Ack expiry',
      chapter: 'problem',
      title: 'Slow workers overshoot the 10 s ack deadline and cause storms',
      body: [
        'Fulfillment now calls a partner shipping API that takes 25 s per order, while <code>fulfill-sub</code> keeps the default 10 s ack deadline.',
        'At 10 s, Pub/Sub expires the window and immediately redelivers the active message, piling redundant work into a <span class="term">retry storm</span>.',
      ],
      callout: { kind: 'warn', text: 'Default immediate redelivery with a too-short deadline turns slow external calls into exponential traffic amplification.' },
      changes: [
        '+ fulfill-sub, Fulfillment, Carrier API & Retry storm from 10 s expiry',
        '− billing-sub, Billing, Ledger DB & Idempotent consumer writes',
        '~ Redeliveries 1 → 18 · Delivery state idempotent ok → retry storm!',
      ],
      metrics: { redeliv: { v: 18, tone: 'bad' }, dlq: 0, blocked: 0, state: { v: 'retry storm!', tone: 'bad' } },
      scene: scene(
        {
          checkout: checkout(76, 184),
          sub: subBox(284, 184, 'fulfill-sub', { tone: 'red', sub: 'ack: 10 s', tags: [tag('immediate retry!', 'red')] }),
          fulfill: fulfill(504, 184, { state: 'hot', load: 0.92, sub: '25 s > 10 s', tags: [tag('overloaded', 'red')] }),
          carrier: box(718, 184, 'Carrier API', { icon: 'globe', tone: 'amber', sub: '25 s latency' }),
          stormPanel: panel(400, 424, 'Retry storm from 10 s expiry', [
            '! worker needs 25 s, but ack expires at 10 s default',
            '! immediate redelivery spawns duplicate in-flight work',
          ], { w: 545 }),
        },
        {
          c2s: link('checkout', 'sub', { tone: 'green', label: 'orders' }),
          s2f: link('sub', 'fulfill', { fromSide: 'r', toSide: 'l', fromShift: -12, toShift: -12, tone: 'red', label: 'flood' }),
          exp: link('fulfill', 'sub', { fromSide: 'l', toSide: 'r', fromShift: 12, toShift: 12, style: 'fail', label: '10 s exp' }),
          f2c: link('fulfill', 'carrier', { tone: 'red', label: '25 s' }),
        },
        [
          { path: ['c2s'], kind: 'event', rate: 0.6 },
          { path: ['s2f'], kind: 'denied', rate: 1.6 },
          { path: ['exp'], kind: 'fail', rate: 0.9 },
          { path: ['f2c'], kind: 'denied', rate: 1.5 },
        ],
      ),
    },
    {
      short: 'Backoff',
      chapter: 'solution',
      title: 'Extend ack leases and add exponential backoff on retries',
      body: [
        'Extend the subscription deadline (up to 600 s) or let the Pub/Sub client SDK renew the <span class="term">ack lease</span> automatically while Fulfillment works.',
        'For real failures, configure <span class="term">exponential backoff</span> (<code>min-retry-delay</code> to <code>max-retry-delay</code>, up to 600 s) so failed deliveries space out instead of hammering recovering APIs.',
      ],
      callout: { kind: 'tip', text: 'Default Pub/Sub retry policy redelivers immediately (0 s). Always set min and max backoff delays in production.' },
      changes: [
        '+ Ack leases + exponential backoff',
        '− Retry storm from 10 s expiry',
        '~ fulfill-sub extends ack lease and spaces retries with backoff',
        '~ Redeliveries 18 → 2 · Delivery state retry storm! → backoff + lease',
      ],
      metrics: { redeliv: { v: 2, tone: 'good' }, dlq: 0, blocked: 0, state: { v: 'backoff + lease', tone: 'good' } },
      scene: scene(
        {
          checkout: checkout(76, 184),
          sub: subBox(284, 184, 'fulfill-sub', { tone: 'green', sub: '10 s → 600 s', tags: [tag('lease auto-renew', 'green')] }),
          fulfill: fulfill(504, 184, { load: 0.35, sub: 'finishes in 25 s', tags: [tag('steady load', 'green')] }),
          carrier: box(718, 184, 'Carrier API', { icon: 'globe', tone: 'teal', sub: 'healthy 200 OK' }),
          backPanel: panel(400, 424, 'Ack leases + exponential backoff', [
            '+ lease extension keeps ack alive up to 600 s during work',
            '+ retry backoff spaces real failures: 10 s -> 20 s -> 40 s',
          ], { w: 545 }),
        },
        {
          c2s: link('checkout', 'sub', { tone: 'green', label: 'orders' }),
          s2f: link('sub', 'fulfill', { fromSide: 'r', toSide: 'l', fromShift: -12, toShift: -12, tone: 'green', label: 'backoff' }),
          ackOk: link('fulfill', 'sub', { fromSide: 'l', toSide: 'r', fromShift: 12, toShift: 12, tone: 'green', label: 'ack 25 s' }),
          f2c: link('fulfill', 'carrier', { tone: 'teal', label: 'paced' }),
        },
        [
          { path: ['c2s', 's2f'], kind: 'event', rate: 0.8 },
          { path: ['ackOk'], kind: 'ack', rate: 0.7 },
          { path: ['f2c'], kind: 'ack', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Poison pill',
      chapter: 'problem',
      title: 'A malformed JSON payload loops infinitely and starves workers',
      body: [
        'A bad client release emits order <code>#1049</code> containing broken JSON. Every worker throws a parse exception, nacks, and hands it back.',
        'Without a retry ceiling, this <span class="term">poison pill</span> cycles endlessly between <code>fulfill-sub</code> and workers, wasting compute for days.',
      ],
      callout: { kind: 'warn', text: 'Exponential backoff slows a poison pill down, yet without a max-attempt limit the broken message still loops until retention expires.' },
      changes: [
        '+ Infinite poison-pill loop',
        '− Carrier API & Ack leases + exponential backoff',
        '~ Fulfillment crashes endlessly on malformed payload #1049',
        '~ Redeliveries 2 → 42 · Delivery state backoff + lease → poison loop!',
      ],
      metrics: { redeliv: { v: 42, tone: 'bad' }, dlq: 0, blocked: 0, state: { v: 'poison loop!', tone: 'bad' } },
      scene: scene(
        {
          checkout: checkout(92, 184, { sub: 'sent bad JSON #1049' }),
          sub: subBox(366, 184, 'fulfill-sub', { tone: 'red', sub: 'infinite retries', tags: [tag('42 attempts!', 'red')] }),
          fulfill: fulfill(652, 184, { state: 'down', tone: 'red', sub: 'JSON.parse crash!' }),
          poisonPanel: panel(400, 424, 'Infinite poison-pill loop', [
            '! malformed #1049 crashes every worker that pulls it',
            '! nack() returns #1049 to fulfill-sub again and again',
          ], { w: 545 }),
        },
        {
          c2s: link('checkout', 'sub', { tone: 'amber', label: 'bad #1049' }),
          s2f: link('sub', 'fulfill', { fromSide: 'r', toSide: 'l', fromShift: -12, toShift: -12, tone: 'red', label: 'deliver #42' }),
          nack: link('fulfill', 'sub', { fromSide: 'l', toSide: 'r', fromShift: 12, toShift: 12, style: 'fail', label: 'crash / nack' }),
        },
        [
          { path: ['c2s'], kind: 'event', rate: 0.4 },
          { path: ['s2f'], kind: 'denied', rate: 1.5 },
          { path: ['nack'], kind: 'fail', rate: 1.5 },
        ],
      ),
    },
    {
      short: 'Dead letter',
      chapter: 'solution',
      title: 'A Dead-Letter Topic traps poison pills after 5 attempts',
      body: [
        'Attach a <span class="term">Dead-Letter Topic</span> (<code>orders-dlq</code>) to <code>fulfill-sub</code> with <code>max-delivery-attempts</code> at its default of 5 (configurable up to 100).',
        'After five failed deliveries, Pub/Sub routes <code>#1049</code> to <code>orders-dlq</code> for engineering inspection. Pub/Sub’s service agent needs <code>roles/pubsub.publisher</code> on the DLQ topic and <code>roles/pubsub.subscriber</code> on <code>fulfill-sub</code>.',
      ],
      callout: { kind: 'insight', text: 'Create a dedicated subscription on orders-dlq so dead-lettered payloads stay retained for debugging and replay.' },
      changes: [
        '+ orders-dlq Topic, DLQ Policy (5 attempts) & Dead-Letter Topic isolation',
        '− Infinite poison-pill loop',
        '~ Fulfillment recovers and processes valid orders normally',
        '~ Redeliveries 42 → 5 · Dead-letter msgs 0 → 1 · Delivery state poison loop! → captured in DLQ',
      ],
      metrics: { redeliv: 5, dlq: { v: 1, tone: 'good' }, blocked: 0, state: { v: 'captured in DLQ', tone: 'good' } },
      scene: scene(
        {
          checkout: checkout(92, 160),
          sub: subBox(366, 160, 'fulfill-sub', { tone: 'green', sub: 'max attempts: 5 (→ 100)' }),
          fulfill: fulfill(666, 140, { sub: 'healthy orders flow', tags: [tag('unblocked', 'green')] }),
          dlq: box(666, 268, 'orders-dlq Topic', { icon: 'alert', tone: 'amber', sub: 'holds #1049 for debug', tags: [tag('1 dead-lettered', 'amber')] }),
          dlqPanel: panel(400, 424, 'DLQ Policy (5 attempts) & Dead-Letter Topic isolation', [
            '+ max-delivery-attempts = 5 (default when DLT enabled, max 100)',
            '+ Pub/Sub agent needs publisher on DLQ + subscriber on fulfill-sub',
          ], { w: 560 }),
        },
        {
          c2s: link('checkout', 'sub', { tone: 'green', label: 'orders' }),
          s2f: link('sub', 'fulfill', { fromSide: 'r', toSide: 'l', tone: 'green', label: 'valid ok', mid: 0.45 }),
          s2d: link('sub', 'dlq', { fromSide: 'b', toSide: 'l', style: 'fail', label: 'attempt > 5' }),
        },
        [
          { path: ['c2s', 's2f'], kind: 'event', rate: 0.9 },
          { path: ['s2d'], kind: 'fail', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Ordering',
      chapter: 'tradeoff',
      title: 'Ordering keys preserve sequence with head-of-line blocking',
      body: [
        'To prevent <code>order.refunded</code> from arriving before <code>order.placed</code>, publish to a regional endpoint with an <span class="term">ordering key</span> such as <code>orderId</code> or <code>customerId</code>.',
        'The trade-off is <span class="term">head-of-line blocking</span>: if event <code>A0</code> stalls, Pub/Sub pauses later <code>A</code> events until <code>A0</code> acks or dead-letters, while key <code>B</code> flows normally.',
      ],
      callout: { kind: 'warn', text: 'Ordering works per key within a single region. Always attach a Dead-Letter Topic so one poison pill never blocks a customer forever.' },
      changes: [
        '+ ordered stream, Billing key A, Billing key B & Regional ordering key trade-off',
        '− fulfill-sub, Fulfillment, orders-dlq Topic & DLQ Policy (5 attempts) & Dead-Letter Topic isolation',
        '~ Redeliveries 5 → 2 · Blocked keys 0 → 1 · Delivery state captured in DLQ → key head blocked',
      ],
      metrics: { redeliv: 2, dlq: 1, blocked: { v: 1, tone: 'warn' }, state: { v: 'key head blocked', tone: 'warn' } },
      scene: scene(
        {
          checkout: checkout(86, 176, { sub: 'regional endpoint' }),
          ordLog: log(444, 176, 'ordered stream', {
            slots: 6,
            to: 5,
            keys: ['A', 'B', 'A', 'B', 'A'],
            cells: { 0: 'hot', 1: 'dim' },
            marks: [mark(0, 'A0 retry', 'red'), mark(2, 'B1 ok', 'green', 'bottom')],
            sub: 'keys: A, B',
          }),
          workerA: box(702, 114, 'Billing key A', { icon: 'card', tone: 'red', sub: 'A0 stalls · A2 waits', tags: [tag('head blocked', 'red')] }),
          workerB: box(702, 250, 'Billing key B', { icon: 'card', tone: 'green', sub: 'B1 ok · B3 flows', tags: [tag('unblocked', 'green')] }),
          ordPanel: panel(400, 424, 'Regional ordering key trade-off', [
            '+ same ordering key (orderId A) delivers strictly in order',
            '! head-of-line blocking pauses A2/A4; key B stays unaffected',
          ], { w: 550 }),
        },
        {
          c2o: link('checkout', 'ordLog', { tone: 'amber', label: 'key: A/B' }),
          o2a: link('ordLog', 'workerA', { fromSide: 'r', toSide: 'l', fromShift: -8, style: 'fail', label: 'A paused', labelAt: 0.75 }),
          o2b: link('ordLog', 'workerB', { fromSide: 'r', toSide: 'l', fromShift: 8, tone: 'green', label: 'B flows', labelAt: 0.75 }),
        },
        [
          { path: ['c2o'], kind: 'meta', rate: 0.7 },
          { path: ['o2a'], kind: 'fail', rate: 0.7 },
          { path: ['o2b'], kind: 'event', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Seek replay',
      chapter: 'technique',
      title: 'Seek rewinds a subscription to replay past messages cleanly',
      body: [
        'Suppose Billing deploys a tax bug for two hours, fixes it, and needs to recompute those charges without bothering Checkout.',
        'With message retention enabled, <span class="term">Seek</span> rewinds <code>billing-sub</code> to a past timestamp or saved <span class="term">snapshot</span>, redelivering all retained events from that point.',
      ],
      callout: { kind: 'tip', text: 'Create a snapshot before risky Billing deployments so one Seek command rolls cursor state back in seconds.' },
      changes: [
        '+ Seek Replay, retained stream, Billing v2 & Replaying via Seek timestamp or snapshot',
        '− ordered stream, Billing key A, Billing key B & Regional ordering key trade-off',
        '~ Checkout API dimmed untouched during replay',
        '~ Redeliveries 2 → 0 · Blocked keys 1 → 0 · Delivery state key head blocked → seek replayed',
      ],
      metrics: { redeliv: 0, dlq: 1, blocked: 0, state: { v: 'seek replayed', tone: 'good' } },
      scene: scene(
        {
          seekCtl: box(82, 132, 'Seek Replay', { icon: 'clock', tone: 'amber', sub: 'time / snapshot' }),
          checkout: checkout(82, 256, { state: 'dim', sub: 'untouched' }),
          retLog: log(446, 184, 'retained stream', {
            slots: 7,
            to: 7,
            cells: { '0-1': 'dim', '2-5': 'hot', 6: 'dim' },
            marks: [mark(2, 'snapshot T0', 'amber'), mark(6, 'old cursor', 'slate', 'bottom')],
            sub: 'retained 7 d',
          }),
          billingV2: box(706, 184, 'Billing v2', { icon: 'card', tone: 'green', sub: 'tax fix deployed', tags: [tag('replays 2–5', 'green')] }),
          seekPanel: panel(400, 424, 'Replaying via Seek timestamp or snapshot', [
            '+ Seek rewinds subscription cursor back to snapshot T0',
            '+ Checkout stays untouched; idempotent Billing re-runs 2..5',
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
          <li>Because Pub/Sub uses at-least-once delivery, design every consumer as an <b>idempotent consumer</b> using unique <b>idempotency keys</b>.</li>
          <li>Extend <b>ack leases</b> for slow work and set <b>exponential backoff</b> (<code>min-retry-delay</code> / <code>max-retry-delay</code>) to stop retry storms.</li>
          <li>Route unrecoverable <b>poison pills</b> to a <b>Dead-Letter Topic</b> after <code>max-delivery-attempts</code> (5 default, up to 100).</li>
          <li>Regional <b>ordering keys</b> preserve sequence per key at the cost of <b>head-of-line blocking</b> when one key stalls.</li>
          <li>Use <b>Seek</b> with timestamps or <b>snapshots</b> over retained messages to replay after buggy deploys without touching publishers.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Cloud Tasks, Eventarc & Workflows</b>. Picking queues, event routing, or multi-step orchestrators.' },
      metrics: { redeliv: 0, dlq: 1, blocked: 0, state: { v: 'seek replayed', tone: 'good' } },
      scene: scene(
        {
          seekCtl: box(82, 132, 'Seek Replay', { icon: 'clock', tone: 'amber', sub: 'time / snapshot' }),
          checkout: checkout(82, 256, { state: 'dim', sub: 'untouched' }),
          retLog: log(446, 184, 'retained stream', {
            slots: 7,
            to: 7,
            cells: { '0-1': 'dim', '2-5': 'hot', 6: 'dim' },
            marks: [mark(2, 'snapshot T0', 'amber'), mark(6, 'old cursor', 'slate', 'bottom')],
            sub: 'retained 7 d',
          }),
          billingV2: box(706, 184, 'Billing v2', { icon: 'card', tone: 'green', sub: 'tax fix deployed', tags: [tag('replays 2–5', 'green')] }),
          seekPanel: panel(400, 424, 'Replaying via Seek timestamp or snapshot', [
            '+ Seek rewinds subscription cursor back to snapshot T0',
            '+ Checkout stays untouched; idempotent Billing re-runs 2..5',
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
