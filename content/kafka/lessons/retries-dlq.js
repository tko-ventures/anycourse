import { box, log, panel, link, tag, mark, scene } from '../../../engine/kit.js';

// Top row: orders-0 → Billing → Payment API.
// Middle: retry topic & worker (steps 8–9). Bottom-left: orders.dlq. Bottom: detail panel.
// orders-0 by offset: A B C D E F (step 1), A B (step 3), D E (step 8), B1 B2 (step 9). Offset 2 is the poison pill.
const orders = (keys, o = {}) =>
  log(175, 95, 'orders-0', { slots: 8, labelAt: 'top', sub: 'orders · partition 0', to: (o.from ?? 0) + keys.length, keys, ...o });
const billing = (o = {}) => box(470, 95, 'Billing', { icon: 'card', tone: 'green', sub: 'consumer', w: 136, ...o });
const pay = (o = {}) => box(705, 95, 'Payment API', { icon: 'cloud', tone: 'violet', sub: 'charge service', w: 148, ...o });

const retryTopic = (keys, o = {}) =>
  log(210, 225, 'orders.retry.10s', { slots: 4, sub: 'next: .retry.1m', to: keys.length, keys, ...o });
const retryWorker = (o = {}) => box(555, 225, 'Retry worker', { icon: 'clock', tone: 'amber', sub: 'delayed retry', w: 146, ...o });
const dlq = (keys, o = {}) =>
  log(231, 326, 'orders.dlq', { slots: 4, sub: 'dead letter queue', to: keys.length, keys, ...o });
const info = (title, lines, o = {}) => panel(430, 434, title, lines, o);

const committed = (at) => mark(at, 'committed', 'green', 'bottom');

const read = (o = {}) => link('orders', 'billing', { tone: 'green', ...o });
const charge = (o = {}) => link('billing', 'pay', { tone: 'violet', label: 'charge', ...o });
const toDlq = (o = {}) => link('billing', 'dlq', { fromSide: 'b', toSide: 'r', tone: 'red', label: 'send to DLQ', labelAt: 0.45, ...o });
const toRetry = (o = {}) => link('billing', 'retry', { fromSide: 'b', fromShift: -40, toSide: 't', toCell: 1, tone: 'amber', label: 'to retry topic', labelAt: 0.52, ...o });
const readRetry = (o = {}) => link('retry', 'retryW', { tone: 'amber', label: 'poll after 10 s', ...o });
const retryCharge = (o = {}) => link('retryW', 'pay', { fromSide: 'r', toSide: 'b', tone: 'amber', label: 'retry', labelAt: 0.35, ...o });
const retryToDlq = (o = {}) => link('retryW', 'dlq', { fromSide: 'b', toSide: 'r', tone: 'red', label: 'out of tries → DLQ', labelAt: 0.48, ...o });

export default {
  id: 'retries-dlq',
  title: 'Poison Pills, Retries & DLQs',
  summary: 'How to handle records that fail without stalling healthy orders or dropping data.',
  minutes: 11,
  level: 'intermediate',
  metrics: [
    { key: 'lag', label: 'Billing lag', unit: 'msgs', better: 'lower' },
    { key: 'crashes', label: 'Crash loops', better: 'lower' },
    { key: 'dlq', label: 'DLQ to handle' },
    { key: 'order', label: 'Per-key order' },
  ],
  legend: ['record', ['query', 'payment API call'], ['ack', 'charge ok'], ['dup', 'retry / replay'], ['fail', 'failed / poison pill']],
  goals: [
    { text: 'What a poison pill is and why it blocks a partition', step: 2 },
    { text: 'Telling permanent errors from transient ones', step: 4 },
    { text: 'Why waiting inside the poll loop gets a consumer thrown out', step: 5 },
    { text: 'Parking a bad record in a dead letter queue, with headers that explain it', step: 6 },
    { text: 'Retry topics, and what they do to per-key order', step: 9 },
    { text: 'Running a DLQ: alert, fix, replay', step: 10 },
  ],
  quiz: [
    {
      q: 'Billing crashes on the record at offset 2 and is restarted. Why does the restart not help?',
      options: ['The broker resends the record until it is acknowledged', 'The committed offset is still 2, so it reads the same record', 'A restart resets the offset to the start of the log'],
      answer: 1,
      why: 'A consumer resumes at its committed offset, and nothing moved it past the bad record. Kafka does not push records or skip them: the consumer’s code has to decide what happens to offset 2.',
    },
    {
      q: 'Which of these failures should go to the dead letter queue without a single retry?',
      options: ['The value of the record cannot be parsed', 'The Payment API answers 503', 'The database call times out'],
      answer: 0,
      why: 'A record that cannot be parsed will be just as broken on the next attempt: a permanent error. A 503 or a timeout is transient, and waiting usually cures it.',
    },
    {
      q: 'The Payment API is down. Billing sleeps and retries inside its poll loop for six minutes, with default settings. What happens?',
      options: ['Nothing: its heartbeats keep it in the group while it waits', 'Heartbeats stop, and after the session timeout Kafka skips the record', 'It leaves the group, and the next owner starts on the same record'],
      answer: 2,
      why: 'Heartbeats come from a background thread, so sleeping does not stop them. The other timer does run out: <code>max.poll.interval.ms</code>, 5 minutes without a <code>poll()</code>. The offset was never committed, so the new owner meets the same failure.',
    },
    {
      q: 'B1 fails with a 503 and goes to <code>orders.retry.10s</code>. Two seconds later B2 arrives on <code>orders-0</code>. What is the risk?',
      options: ['B2 is handled before B1, so customer B’s events swap', 'B1 is lost, because retry topics are not replicated', 'B2 waits behind B1, so the partition stalls again'],
      answer: 0,
      why: 'Billing committed past B1 and carries on, which is the point of a retry topic. The price is that later events of the same key overtake the one that waits. A retry topic is an ordinary, replicated topic.',
    },
  ],
  steps: [
    {
      short: 'In sequence',
      chapter: 'setup',
      title: 'One record after another',
      body: [
        'Billing reads <code>orders-0</code> one record at a time: charge the card through the Payment API, commit the offset, take the next record. Working in sequence is what keeps the partition’s order, as the last lesson showed.',
        'Customers A and B have been charged, and the committed offset is 2. Four more orders wait at offsets 2 to 5.',
      ],
      callout: { kind: 'tip', text: 'Handling records in sequence keeps their order. It also means that one stuck record holds up every record behind it.' },
      metrics: { lag: 4, crashes: 0, dlq: 0, order: 'kept' },
      scene: scene(
        {
          orders: orders(['A', 'B', 'C', 'D', 'E', 'F'], { cells: { '0-1': 'dim' }, marks: [committed(2)] }),
          billing: billing(),
          pay: pay(),
        },
        { read: read(), charge: charge() },
        [{ path: ['read'], keys: ['A', 'B'], rate: 0.8 }, { path: ['charge'], kind: 'query', bounce: true, rate: 0.8 }],
      ),
    },
    {
      short: 'Poison pill',
      chapter: 'problem',
      title: 'One bad record stops the whole partition',
      body: [
        'Billing reads offset 2, an order from customer C. Its value is broken: <code>"total": "free"</code> where a number should be. Parsing throws an exception that nothing catches, and Billing crashes. The committed offset is still 2.',
        'The healthy orders at offsets 3 to 5 sit behind it in the same partition, untouched.',
      ],
      callout: { kind: 'warn', text: 'A record that fails every time it is read is called a <b>poison pill</b>.' },
      changes: ['~ Offset 2 holds a broken value ("total": "free")', '− Billing crashes; the committed offset stays at 2', '− Offsets 3–5 wait behind offset 2'],
      metrics: { lag: 4, crashes: { v: 1, tone: 'bad' }, dlq: 0, order: 'kept' },
      scene: scene(
        {
          orders: orders(['A', 'B', 'C', 'D', 'E', 'F'], { cells: { '0-1': 'dim', 2: 'abort' }, marks: [mark(2, 'stuck', 'red', 'bottom')] }),
          billing: billing({ state: 'down', tags: [tag('NumberFormatException', 'red')] }),
          pay: pay({ state: 'dim' }),
          info: info('Record at offset 2', ['key    C', '! value  {"id": 1044, "total": "free"}', '! error  cannot parse "free" as number', '# offsets 3–5 wait behind offset 2']),
        },
        { read: read({ style: 'fail' }), charge: charge({ style: 'off' }) },
        [{ path: ['read'], kind: 'fail', rate: 0.7 }],
      ),
    },
    {
      short: 'Crash loop',
      chapter: 'problem',
      title: 'Restarting only hits the same offset again',
      body: [
        'Kubernetes restarts Billing. It rejoins its group and asks where to resume. The committed offset is still 2, so it fetches offset 2 and crashes again.',
        'Every restart ends the same way. Meanwhile Checkout keeps writing: two more orders arrive, and lag grows from 4 to 6. Restarting cannot help, because the record will be just as broken next time.',
      ],
      callout: { kind: 'insight', text: 'Kafka never deletes or skips a bad record for you. The consumer’s code has to decide what happens to it.' },
      changes: ['~ Billing restarts and resumes at offset 2, again and again', '+ Two more orders: offsets 6 and 7', '~ Crash loops 1 → 4', '~ Lag 4 → 6'],
      metrics: { lag: { v: 6, tone: 'bad' }, crashes: { v: 4, tone: 'bad' }, dlq: 0, order: 'kept' },
      scene: scene(
        {
          orders: orders(['A', 'B', 'C', 'D', 'E', 'F', 'A', 'B'], { cells: { '0-1': 'dim', 2: 'abort' }, marks: [mark(2, 'crash loop', 'red', 'bottom')] }),
          billing: billing({ state: 'hot', load: 0.95, tags: [tag('restarting ×4', 'red')] }),
          pay: pay({ state: 'dim' }),
          info: info('Crash loop on orders-0', ['1  start → fetch offset 2', '2  parse fails → uncaught exception', '3  exit → restart → fetch offset 2', '! 5 healthy orders waiting']),
        },
        { read: read({ style: 'fail' }), charge: charge({ style: 'off' }) },
        [{ path: ['read'], kind: 'fail', rate: 1.4 }],
      ),
    },
    {
      short: 'Two errors',
      chapter: 'insight',
      title: 'Separate permanent errors from transient ones',
      body: [
        'Not every failure deserves a retry. A <span class="term">permanent error</span> comes from the record or the code: a broken value, a missing field, a bug. It fails on attempt 100 just as it did on attempt 1.',
        'A <span class="term">transient error</span> comes from outside: the Payment API answers <code>503</code>, a call times out, a database deadlocks. Wait a little and the same record goes through.',
        'Retry a permanent error and you get a crash loop. Give up on a transient one and you drop a good order.',
      ],
      callout: { kind: 'tip', text: 'The exception usually tells you which kind it is. Parsing and validation errors are permanent. Timeouts and 5xx responses are transient.' },
      changes: ['+ Two kinds of failure, and a different answer for each'],
      metrics: { lag: 6, crashes: 4, dlq: 0, order: 'kept' },
      scene: scene(
        {
          orders: orders(['A', 'B', 'C', 'D', 'E', 'F', 'A', 'B'], { cells: { '0-1': 'dim', 2: 'abort' } }),
          billing: billing({ tags: [tag('which kind of error?', 'amber')] }),
          pay: pay({ tags: [tag('503 = transient', 'amber')] }),
          info: info('Permanent or transient?', ['! Permanent   bad value, missing field, bug', '#   → a retry never helps: park the record', '+ Transient   503, timeout, deadlock', '#   → wait, then try again'], { w: 306 }),
        },
        { read: read(), charge: charge({ style: 'dashed' }) },
        [{ path: ['read'], kind: 'fail', rate: 0.5 }, { path: ['charge'], kind: 'fail', rate: 0.5 }],
      ),
    },
    {
      short: 'Poll timeout',
      chapter: 'problem',
      title: 'Waiting in the poll loop gets Billing thrown out',
      body: [
        'Suppose the record at offset 2 is fine, and it is the Payment API that answers <code>503</code>. Billing tries the obvious fix: sleep 90 seconds and try again, inside its poll loop.',
        'After four tries, 360 seconds have passed without a <code>poll()</code>. That is more than <code>max.poll.interval.ms</code> (5 minutes by default), so Billing counts as failed and leaves the group, as in <em>Rebalancing</em>. Another instance takes over <code>orders-0</code>, starts at offset 2, meets the same 503 and stalls too.',
      ],
      callout: { kind: 'warn', text: 'Waiting inside the poll loop holds up every healthy order behind the failing one, and each timeout costs the group a rebalance.' },
      changes: ['~ What if: offset 2 is valid and the Payment API answers 503', '~ Billing sleeps 4 × 90 s inside its poll loop', '− max.poll.interval.ms (300 s) passes: Billing leaves the group', '− The next owner of orders-0 stalls on the same record'],
      metrics: { lag: { v: 6, tone: 'bad' }, crashes: 0, dlq: 0, order: 'kept' },
      scene: scene(
        {
          orders: orders(['A', 'B', 'C', 'D', 'E', 'F', 'A', 'B'], { cells: { '0-1': 'dim', 2: 'hot' }, marks: [mark(2, 'stuck', 'red', 'bottom')] }),
          billing: billing({ state: 'hot', load: 1, tags: [tag('out of the group', 'red')] }),
          pay: pay({ state: 'down', tags: [tag('503 unavailable', 'red')] }),
          info: info('Why sleeping in the loop fails', ['! max.poll.interval.ms = 300000 (5 m)', '! sleep(90 s) × 4 = 360 s > limit', '! Billing leaves the group → rebalance', '# offsets 3–7 still wait behind C']),
        },
        { read: read(), charge: charge({ style: 'fail' }) },
        [{ path: ['read'], keys: ['C'], rate: 0.4 }, { path: ['charge'], kind: 'fail', rate: 0.7 }],
      ),
    },
    {
      short: 'DLQ',
      chapter: 'solution',
      title: 'Park permanent failures in a dead letter queue',
      body: [
        'Back to the broken record at offset 2. This time Billing catches the parse error. It writes the record to a separate topic, <code>orders.dlq</code>, and then commits past offset 2.',
        'Such a topic is a <span class="term">dead letter queue</span> (DLQ): an ordinary topic for records that could not be processed. Billing moves straight on to offsets 3 to 7. Lag drops to zero, and the poison pill is kept for someone to look at.',
      ],
      callout: { kind: 'tip', text: 'Commit the source offset only <em>after</em> the write to the DLQ is acknowledged. A crash in between then repeats the record instead of losing it.' },
      changes: ['+ A new topic: orders.dlq', '~ The broken record from offset 2 is copied to orders.dlq', '~ Billing commits past offset 2 and works through 3–7', '~ Lag 6 → 0, and no more crashes'],
      metrics: { lag: { v: 0, tone: 'good' }, crashes: { v: 0, tone: 'good' }, dlq: { v: 1, tone: 'warn' }, order: 'kept' },
      scene: scene(
        {
          orders: orders(['A', 'B', 'C', 'D', 'E', 'F', 'A', 'B'], { cells: { '0-1': 'dim', 2: 'abort', '3-7': 'dim' }, marks: [committed(8)] }),
          billing: billing({ tags: [tag('caught up', 'green')] }),
          pay: pay(),
          dlq: dlq(['C'], { cells: { 0: 'abort' }, badge: { text: '1 to inspect', tone: 'amber' } }),
        },
        { read: read(), charge: charge(), toDlq: toDlq() },
        [{ path: ['read'], keys: ['D', 'E', 'F'], rate: 0.9 }, { path: ['charge'], kind: 'query', bounce: true, rate: 0.9 }, { path: ['toDlq'], kind: 'fail', rate: 0.35 }],
      ),
    },
    {
      short: 'DLQ headers',
      chapter: 'technique',
      title: 'Headers say where a DLQ record came from, and why',
      body: [
        'A bare payload in <code>orders.dlq</code> leaves whoever opens it guessing: where did this come from, and what went wrong? Billing answers both in the record’s headers, and leaves the original key and value bytes exactly as they were.',
        'The Kafka clients set no standard names. A common set is <code>original-topic</code>, <code>original-partition</code>, <code>original-offset</code>, <code>exception</code> and the time of the failure. That is enough to find the cause, and to send the record back later.',
      ],
      callout: { kind: 'tip', text: 'Kafka Connect and Kafka Streams, later in the course, have a DLQ built in. A Connect sink stops at a bad record unless <code>errors.tolerance</code> is <code>all</code>. Then <code>errors.deadletterqueue.topic.name</code> names its DLQ; headers like these are off by default. Kafka Streams also stops by default, and can send bad records to <code>errors.dead.letter.queue.topic.name</code>.' },
      changes: ['+ Headers on the DLQ record: where it came from and why it failed'],
      metrics: { lag: 0, crashes: 0, dlq: 1, order: 'kept' },
      scene: scene(
        {
          orders: orders(['A', 'B', 'C', 'D', 'E', 'F', 'A', 'B'], { cells: { '0-7': 'dim' }, marks: [committed(8)] }),
          billing: billing(),
          pay: pay(),
          dlq: dlq(['C'], { cells: { 0: 'abort' } }),
          info: info('Record in orders.dlq', ['key      C (original bytes kept)', '> header   original-topic  = orders', '> header   original-offset = 2', '! header   exception = NumberFormat…']),
        },
        { read: read(), charge: charge(), toDlq: toDlq({ style: 'dashed' }) },
        [{ path: ['read'], keys: ['A', 'B'], rate: 0.6 }, { path: ['charge'], kind: 'query', bounce: true, rate: 0.6 }],
      ),
    },
    {
      short: 'Retry topics',
      chapter: 'solution',
      title: 'Retry topics: try again later, without blocking',
      body: [
        'Now a transient error. A new order from customer D arrives at offset 8, and the Payment API answers <code>503</code>. Billing does not wait. It writes the record to a <span class="term">retry topic</span>, <code>orders.retry.10s</code>, commits past offset 8 and carries on with offset 9.',
        'A separate retry worker reads that topic and tries each record again once it is 10 seconds old. If the charge fails again, the record moves on to <code>orders.retry.1m</code>, and after the last attempt to <code>orders.dlq</code>.',
      ],
      callout: { kind: 'tip', text: 'The worker must not sleep either. It calls <code>pause()</code> on its partition and keeps calling <code>poll()</code>, which returns nothing from it until <code>resume()</code>. <code>max.poll.interval.ms</code> never runs out, so the worker stays in its group.' },
      changes: ['+ Two more orders: offsets 8 and 9', '+ A retry topic, orders.retry.10s, and a retry worker', '~ The order that got a 503 waits in the retry topic; orders-0 moves on'],
      metrics: { lag: 0, crashes: 0, dlq: 1, order: 'kept' },
      scene: scene(
        {
          orders: orders(['C', 'D', 'E', 'F', 'A', 'B', 'D', 'E'], { from: 2, cells: { '2-7': 'dim', 8: 'hot', 9: 'dim' }, marks: [committed(10)] }),
          billing: billing({ tags: [tag('does not wait', 'green')] }),
          pay: pay({ tags: [tag('brief 503 on D', 'amber')] }),
          retry: retryTopic(['D'], { cells: { 0: 'hot' } }),
          retryW: retryWorker(),
          dlq: dlq(['C'], { cells: { 0: 'abort' } }),
        },
        { read: read(), charge: charge(), toRetry: toRetry({ toCell: 0 }), readRetry: readRetry(), retryCharge: retryCharge(), retryToDlq: retryToDlq() },
        [
          { path: ['read'], keys: ['D', 'E'], rate: 0.8 },
          { path: ['charge'], kind: 'query', bounce: true, rate: 0.7 },
          { path: ['toRetry'], kind: 'dup', rate: 0.5 },
          { path: ['readRetry', 'retryCharge'], kind: 'dup', rate: 0.5 },
        ],
      ),
    },
    {
      short: 'Order lost',
      chapter: 'tradeoff',
      title: 'The trade-off: retry topics break per-key order',
      body: [
        'The retry topic buys progress and pays for it in order. Customer B places an order: <code>B1</code>, at offset 10. The Payment API answers 503, and B1 goes to <code>orders.retry.10s</code>.',
        'Two seconds later B cancels: <code>B2</code>, at offset 11. That call succeeds, so Billing handles the cancellation at once and finds nothing to refund. Eight seconds later B1 is 10 seconds old, and the retry worker charges it. The customer has paid for a cancelled order.',
      ],
      callout: { kind: 'warn', text: 'When a key’s events must stay in order, either block the partition until the retry succeeds, or make the handler ignore stale events by version, as in <em>Ordering Guarantees</em>.' },
      changes: ['+ B1 at offset 10: 503, moved to orders.retry.10s', '+ B2 at offset 11: handled first', '~ Per-key order: kept → broken for customer B'],
      metrics: { lag: 0, crashes: 0, dlq: 1, order: { v: 'broken (B)', tone: 'bad' } },
      scene: scene(
        {
          orders: orders(['E', 'F', 'A', 'B', 'D', 'E', 'B1', 'B2'], { from: 4, cells: { '4-9': 'dim', 10: 'hot', 11: 'hot' }, marks: [committed(12)] }),
          billing: billing({ tags: [tag('handled B2 first', 'amber')] }),
          pay: pay({ tags: [tag('B2 before B1', 'red')] }),
          retry: retryTopic(['D', 'B1'], { cells: { 0: 'dim', 1: 'hot' } }),
          retryW: retryWorker(),
          dlq: dlq(['C'], { cells: { 0: 'abort' } }),
          info: info('Customer B, out of order', ['1  B1 placed    → 503 → retry.10s', '2  B2 cancelled → nothing to refund', '!  B1 charged 10 s later']),
        },
        { read: read(), charge: charge(), toRetry: toRetry(), readRetry: readRetry({ label: 'B1 waits 10 s' }), retryCharge: retryCharge({ style: 'dashed' }), retryToDlq: retryToDlq({ style: 'off' }) },
        [
          { path: ['read'], keys: ['B2'], rate: 0.9 },
          { path: ['charge'], keys: ['B2'], rate: 0.9 },
          { path: ['toRetry'], keys: ['B1'], rate: 0.45 },
          { path: ['readRetry'], keys: ['B1'], rate: 0.45 },
        ],
      ),
    },
    {
      short: 'DLQ ops',
      chapter: 'technique',
      title: 'A DLQ is an inbox: alert, fix, replay',
      body: [
        'A DLQ is an inbox, not a bin. Alert as soon as a record lands in <code>orders.dlq</code>: each one is a customer whose order did not go through.',
        'Someone reads the headers, finds the cause and ships a fix. Then a small tool reads the DLQ and sends each record through the handler again. Make that replay idempotent by event id, as in <em>At Most, At Least, Exactly Once</em>. An order that did go through the first time is then not charged twice.',
      ],
      callout: { kind: 'tip', text: 'Count the attempts in a header such as <code>retry-count</code> and stop at a limit. Otherwise a record that still fails goes round for ever.' },
      changes: ['+ An alert on orders.dlq', '+ A replay tool reads orders.dlq once the fix is deployed', '~ The charge for C is idempotent by event id', '~ DLQ to handle 1 → 0 (the record stays in the log)', '− The retry topic is still there, but not drawn in this step'],
      metrics: { lag: 0, crashes: 0, dlq: { v: 0, tone: 'good' }, order: { v: 'broken (B)', tone: 'bad' } },
      scene: scene(
        {
          orders: orders(['E', 'F', 'A', 'B', 'D', 'E', 'B1', 'B2'], { from: 4, cells: { '4-11': 'dim' }, marks: [committed(12)] }),
          billing: billing({ tags: [tag('fix deployed', 'green')] }),
          pay: pay({ tags: [tag('idempotent by id', 'green')] }),
          dlq: dlq(['C'], { cells: { 0: 'dim' } }),
          replay: box(470, 326, 'DLQ replay', { icon: 'service', tone: 'teal', sub: 'after the fix', w: 136 }),
          info: info('Running a DLQ', ['1  alert when a record arrives', '2  read the headers, fix the cause', '3  replay through the handler', '#  cap the attempts, dedup by event id']),
        },
        {
          read: read(),
          charge: charge(),
          fromDlq: link('dlq', 'replay', { tone: 'teal', label: 'replay' }),
          reCharge: link('replay', 'pay', { fromSide: 'r', toSide: 'b', tone: 'teal', label: 'idempotent charge', labelAt: 0.42 }),
        },
        [
          { path: ['read'], keys: ['A', 'B'], rate: 0.6 },
          { path: ['charge'], kind: 'query', bounce: true, rate: 0.6 },
          { path: ['fromDlq', 'reCharge'], kind: 'dup', rate: 0.55 },
        ],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap',
      body: [
        `<ul class="takeaways">
          <li>A <b>poison pill</b> fails every time it is read. Restarts hit the same offset, and the partition behind it stops.</li>
          <li>Tell <b>permanent</b> errors (bad data, a bug) from <b>transient</b> ones (a 503, a timeout). Only the second kind is worth a retry.</li>
          <li>Do not wait inside the poll loop: past <code>max.poll.interval.ms</code> (5 minutes) the consumer leaves the group.</li>
          <li>Park what cannot be processed in a <b>dead letter queue</b>, with headers that say where it came from and why. Then alert, fix and replay.</li>
          <li><b>Retry topics</b> try again later without blocking, and give up per-key order for the records they move.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Serialization & Schema Registry</b>. Many poison pills begin when producer and consumer disagree about the shape of a record. A schema registry catches such records before they are written.' },
      changes: ['+ Two more orders go straight through', '~ The retry topic takes the 503s, the DLQ takes the poison pills', '~ Per-key order is no longer guaranteed for records that are retried'],
      metrics: { lag: 0, crashes: 0, dlq: 0, order: { v: 'not guaranteed', tone: 'warn' } },
      scene: scene(
        {
          orders: orders(['A', 'B', 'D', 'E', 'B1', 'B2', 'C', 'F'], { from: 6, cells: { '6-11': 'dim' }, marks: [committed(14)] }),
          billing: billing({ tags: [tag('does not wait', 'green')] }),
          pay: pay(),
          retry: retryTopic(['D', 'B1'], { cells: { '0-1': 'dim' }, sub: 'for transient errors' }),
          retryW: retryWorker(),
          dlq: dlq(['C'], { cells: { 0: 'dim' }, sub: 'alert, fix, replay' }),
        },
        { read: read(), charge: charge(), toRetry: toRetry({ style: 'dashed' }), readRetry: readRetry({ style: 'dashed' }), retryCharge: retryCharge({ style: 'dashed' }), retryToDlq: retryToDlq({ style: 'dashed' }) },
        [{ path: ['read'], keys: ['C', 'F'], rate: 0.8 }, { path: ['charge'], kind: 'query', bounce: true, rate: 0.8 }],
      ),
    },
  ],
};
