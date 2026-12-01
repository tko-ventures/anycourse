import { box, log, panel, link, tag, mark, scene } from '../../../engine/kit.js';

// One order followed across three hops: Checkout → orders → Billing → the card.
// Order 1042 belongs to customer C and sits at offset 2 of `orders`.
const checkout = (o = {}) => box(80, 150, 'Checkout', { icon: 'cart', tone: 'orange', sub: 'producer', ...o });
const orders = (keys, o = {}) => log(340, 150, 'orders', { slots: 6, to: keys.length, keys, ...o });
const billing = (o = {}) => box(600, 150, 'Billing', { icon: 'card', tone: 'green', sub: 'consumer', ...o });
// The card statement at the bank: one cell per charge.
const charges = (keys, o = {}) => log(670, 340, 'charges', { sub: 'at the bank', slots: 4, offsets: false, to: keys.length, keys, ...o });
const info = (title, lines, o = {}) => panel(250, 350, title, lines, o);

const committed = (at) => mark(at, 'committed', 'violet', 'bottom');

const send = (o = {}) => link('checkout', 'orders', { label: 'send', ...o });
const read = (o = {}) => link('orders', 'billing', { tone: 'green', ...o });
const charge = (o = {}) => link('billing', 'charges', { label: 'charge', tone: 'violet', fromSide: 'r', toSide: 't', toCell: 3, labelAt: 0.12, ...o });

const sends = (o = {}) => ({ path: ['send'], bounce: true, rate: 0.6, ...o });
const reads = (o = {}) => ({ path: ['read'], rate: 0.6, ...o });
const commits = { path: ['-read'], kind: 'commit', rate: 0.35 };
const pays = (o = {}) => ({ path: ['charge'], kind: 'query', rate: 0.6, ...o });

export default {
  id: 'delivery-semantics',
  title: 'At Most, At Least, Exactly Once',
  summary: 'Follow one order to one card charge, and see where it can be lost or repeated on the way.',
  minutes: 12,
  level: 'intermediate',
  metrics: [
    { key: 'copies', label: 'Copies in the log' },
    { key: 'deliveries', label: 'Deliveries', unit: '×' },
    { key: 'effect', label: 'Effect applied', unit: '×' },
    { key: 'sem', label: 'Guarantee' },
  ],
  legend: ['record', 'ack', ['commit', 'offset commit'], ['query', 'charge request'], ['txn', 'transactional write'], 'dup', 'fail'],
  goals: [
    { text: 'Where loss and duplicates can enter between a producer and a side effect', step: 2 },
    { text: 'Why commit-then-process loses and process-then-commit repeats', step: 6 },
    { text: 'Why no system can deliver a message exactly once', step: 7 },
    { text: 'How an idempotent consumer makes repeats harmless', step: 8 },
    { text: 'When Kafka transactions can do the job instead', step: 10 },
    { text: 'The three guarantees and the settings behind each', step: 11 },
  ],
  quiz: [
    {
      q: 'Billing’s loop is poll, charge the card, commit. It crashes right after a charge and restarts. What happens to that order?',
      options: ['It is charged again: its offset was never committed', 'It is skipped: the charge already moved the offset on', 'Nothing: Kafka knows the record was delivered once'],
      answer: 0,
      why: 'The committed offset is the only thing Billing gets back after a restart, and it still points at the order. Process-then-commit repeats; commit-then-process would have lost it.',
    },
    {
      q: 'Checkout uses the default, idempotent producer. Which repeat of order 1042 does that <b>not</b> stop?',
      options: ['The ack is lost and the producer retries the batch', 'A request times out and the same batch is sent again', 'Checkout crashes, restarts and sends the order again'],
      answer: 2,
      why: 'The broker drops a batch whose sequence number it has already stored for this producer. A restarted Checkout is a new producer making a new send, so Kafka sees a new record. That is what the event id is for.',
    },
    {
      q: 'Billing asks the bank to charge order 1042 and the reply never arrives. What gets the customer charged exactly once?',
      options: ['Give up: a second request could charge the card twice', 'Retry with the same event id; the bank skips an id it has seen', 'Commit the offset first, then send the request again'],
      answer: 1,
      why: 'Billing cannot tell a lost request from a lost reply, so it has to retry. The idempotency key makes the repeat harmless: delivered twice, charged once. Giving up may leave the order unpaid.',
    },
    {
      q: 'Which of these jobs can a Kafka transaction make exactly-once on its own?',
      options: ['Read orders, call the bank, commit the offset', 'Read orders, update a row in a database, commit the offset', 'Read orders, write to payments, commit the offset'],
      answer: 2,
      why: 'A transaction ties together writes to Kafka: the output record and the offset commit. A bank call or a database row is outside it and needs an idempotent write instead.',
    },
  ],
  steps: [
    {
      short: 'One order',
      chapter: 'setup',
      title: 'One order, one charge',
      body: [
        'A customer pays for order 1042. Checkout writes it to <code>orders</code>, where it lands at offset 2. Billing reads it, charges the card 59.90 and commits offset 3.',
        'Three hops: Checkout to the log, the log to Billing, Billing to the bank. The customer cares about one thing at the end of them, the <b>effect</b>: exactly one charge. Follow this one record and watch where that can go wrong.',
      ],
      callout: { kind: 'insight', text: 'Every hop crosses a network, and every process can crash between any two lines of code. A delivery guarantee says what is still true when that happens.' },
      metrics: { copies: 1, deliveries: 1, effect: 1, sem: null },
      scene: scene(
        {
          checkout: checkout(),
          orders: orders('ABC', { cells: { 2: 'hot' }, marks: [committed(3)] }),
          billing: billing(),
          charges: charges('ABC'),
          info: info('Record at offset 2', ['key    C (the customer)', 'value  order 1042 · 59.90', 'id     evt-1042', '# should become exactly one charge']),
        },
        { send: send(), read: read(), charge: charge() },
        [sends(), reads(), commits, pays()],
      ),
    },
    {
      short: 'Lost: acks=0',
      chapter: 'problem',
      title: 'Lost on the way in',
      body: [
        'Checkout is tuned for speed with <code>acks=0</code>: it writes the record to the socket and moves on without waiting for the broker to answer.',
        'This time the connection drops mid-request. The broker never gets order 1042, and Checkout never finds out, because it never asked. The customer sees “thank you”. Nothing downstream will ever hear of the order.',
        'A record sent this way arrives zero times or one time. That is <span class="term">at-most-once</span> delivery.',
      ],
      callout: { kind: 'warn', text: 'With <code>acks=0</code> there is no response, so there is nothing to trigger a retry. The loss is silent: no error, no log line.' },
      changes: ['~ Checkout sends with acks=0', '− Order 1042 never reaches the log', '~ Effect 1× → 0×: the card is never charged'],
      metrics: { copies: { v: 0, tone: 'bad' }, deliveries: 0, effect: { v: 0, tone: 'bad' }, sem: 'at most once' },
      scene: scene(
        {
          checkout: checkout({ tags: [tag('believes it sent', 'amber')] }),
          orders: orders('AB', { marks: [committed(2)] }),
          billing: billing({ tags: [tag('nothing to read', 'slate')] }),
          charges: charges('AB'),
          info: info('Producer config: checkout', ['! acks = 0', '# fire and forget: no response,', '# no error, nothing to retry']),
        },
        { send: send({ style: 'fail' }), read: read({ style: 'off' }), charge: charge({ style: 'off' }) },
        [{ path: ['send'], rate: 0.7 }],
      ),
    },
    {
      short: 'Twice in log',
      chapter: 'problem',
      title: 'Written twice by a retry',
      body: [
        'So Checkout asks for confirmation, <code>acks=all</code>, and retries until it gets one. Now the opposite accident: the broker appends order 1042 at offset 2, and the <em>acknowledgement</em> is lost on the way back.',
        'Checkout cannot tell “not written” from “written, answer lost”, so it sends again. With idempotence switched off, the broker appends again: offset 3 is a second copy, and Billing charges for both.',
        'One time or more: <span class="term">at-least-once</span> delivery.',
      ],
      callout: { kind: 'insight', text: 'Retrying is the only way not to lose data over a network. Duplicates are what retries cost.' },
      changes: ['~ acks=0 → acks=all, with retries', '− The ack for offset 2 is lost', '+ The retry is appended again, at offset 3', '~ Effect 0× → 2×'],
      metrics: { copies: { v: 2, tone: 'bad' }, deliveries: 2, effect: { v: 2, tone: 'bad' }, sem: 'at least once' },
      scene: scene(
        {
          checkout: checkout({ tags: [tag('no ack → retry', 'amber')] }),
          orders: orders('ABCC', { cells: { '2-3': 'hot' }, marks: [committed(4)] }),
          billing: billing(),
          charges: charges('ABCC', { cells: { '2-3': 'hot' }, badge: { text: 'twice', tone: 'red' } }),
          info: info('Producer config: checkout', ['> acks = all', '> retries = 2147483647', '! enable.idempotence = false']),
        },
        {
          send: send({ fromShift: -10, toShift: -10 }),
          ack: link('orders', 'checkout', { style: 'fail', fromShift: 10, toShift: 10 }),
          read: read(),
          charge: charge(),
        },
        [{ path: ['send'], pattern: ['record', 'dup'], rate: 0.7 }, { path: ['ack'], kind: 'ack', rate: 0.7 }, reads({ pattern: ['record', 'dup'] }), commits, pays({ pattern: ['query', 'dup'] })],
      ),
    },
    {
      short: 'Idempotent',
      chapter: 'solution',
      title: 'The idempotent producer: one copy in the log',
      body: [
        'You met the fix in <em>Retries & Idempotence</em>, and it is on by default: <code>enable.idempotence=true</code>. Every batch carries the producer’s id and a sequence number.',
        'The retry of order 1042 arrives with a sequence number the broker has already stored for this producer. The broker answers “got it” and appends nothing. One copy in the log, however many times the request was sent.',
      ],
      callout: { kind: 'tip', text: 'This covers retries made by <em>one producer instance</em>. If Checkout itself crashes and the order is submitted again, Kafka sees a new record. Give every event a unique id so that later stages can still spot the repeat.' },
      changes: ['~ enable.idempotence=true (the default)', '~ The retry is recognised and not appended', '~ Copies in the log 2 → 1', '~ Effect 2× → 1×'],
      metrics: { copies: { v: 1, tone: 'good' }, deliveries: 1, effect: { v: 1, tone: 'good' }, sem: 'once into the log' },
      scene: scene(
        {
          checkout: checkout({ tags: [tag('retry: same sequence', 'green')] }),
          orders: orders('ABC', { cells: { 2: 'hot' }, marks: [committed(3)] }),
          billing: billing(),
          charges: charges('ABC'),
          info: info('Producer config: checkout', ['+ enable.idempotence = true', '+ acks = all', '# both are the defaults', '# seen this sequence → no append']),
        },
        { send: send(), read: read(), charge: charge() },
        [sends({ pattern: ['record', 'dup'], rate: 0.8 }), reads(), commits, pays()],
      ),
    },
    {
      short: 'Lost: commit',
      chapter: 'problem',
      title: 'Lost after the log: commit first',
      body: [
        'The record is safely in the log. Now the second hop. Billing’s loop polls, <b>commits the offset, then charges the card</b>.',
        'It reads offset 2, commits 3, and crashes before the charge goes out. On restart it resumes from the committed offset: 3. Offset 2 is behind it for good, and order 1042 is never charged.',
        'At-most-once again, this time on the consuming side.',
      ],
      callout: { kind: 'warn', text: 'Auto-commit can do this quietly. If you hand records to another thread and go back to <code>poll()</code>, their offsets can be committed while the work is still queued.' },
      changes: ['~ Billing commits before it processes', '− Billing crashes between the two', '+ Committed offset is 3, the charge was never made', '~ Effect 1× → 0×'],
      metrics: { copies: 1, deliveries: 1, effect: { v: 0, tone: 'bad' }, sem: 'at most once' },
      scene: scene(
        {
          checkout: checkout(),
          orders: orders('ABC', { cells: { 2: 'hot' }, marks: [committed(3)] }),
          billing: billing({ state: 'down', tags: [tag('crashed before charging', 'red')] }),
          charges: charges('AB'),
          info: info('Billing’s loop', ['records = poll()', '> commitSync()       // first', '! charge(records)    // never ran']),
        },
        { send: send(), read: read({ style: 'dashed' }), charge: charge({ style: 'fail' }) },
        [sends({ rate: 0.4 }), pays({ rate: 0.5 })],
      ),
    },
    {
      short: 'Charged twice',
      chapter: 'problem',
      title: 'Charged twice: process first',
      body: [
        'Swap the two lines: <b>charge, then commit</b>. Billing reads offset 2, charges the card, and crashes before the commit.',
        'On restart the committed offset is still 2, so Billing reads order 1042 a second time and charges the card a second time. A rebalance that moves the partition before the commit lands does the same without any crash.',
        'Nothing is lost, something is repeated: at-least-once on the consuming side.',
      ],
      callout: { kind: 'insight', text: 'Between “do the work” and “record that it is done” there is always a gap. The order of the two decides whether a crash in the gap loses or repeats.' },
      changes: ['~ Billing processes before it commits', '~ The committed offset stays at 2 through the crash', '+ Offset 2 is delivered again', '~ Effect 0× → 2×'],
      metrics: { copies: 1, deliveries: 2, effect: { v: 2, tone: 'bad' }, sem: 'at least once' },
      scene: scene(
        {
          checkout: checkout(),
          orders: orders('ABC', { cells: { 2: 'hot' }, marks: [committed(2)] }),
          billing: billing({ tags: [tag('restarted at offset 2', 'amber')] }),
          charges: charges('ABCC', { cells: { '2-3': 'hot' }, badge: { text: 'twice', tone: 'red' } }),
          info: info('Billing’s loop', ['records = poll()', '> charge(records)    // first', '! commitSync()       // never ran']),
        },
        { send: send(), read: read(), charge: charge() },
        [sends({ rate: 0.4 }), reads({ pattern: ['record', 'dup'] }), pays({ pattern: ['query', 'dup'] })],
      ),
    },
    {
      short: 'No such thing',
      chapter: 'insight',
      title: 'Nobody can deliver exactly once',
      body: [
        'Why not close the gap? Look at a single charge. Billing calls the bank, the bank charges the card, and the reply never arrives.',
        'To Billing, “request lost” and “reply lost” look the same: silence. Retry, and the card may be charged twice. Give up, and it may not be charged at all. Whoever sends the last message cannot know that it arrived, and no protocol changes that.',
        'So a message is delivered at most once or at least once. On a network there is no third choice.',
      ],
      callout: { kind: 'insight', text: '“Exactly once” is not something delivery can promise. It is a property of the <b>effect</b>: deliver at least once, and make the repeats harmless.' },
      changes: ['+ The bank’s reply is lost', '~ Billing cannot tell whether the charge happened', '~ The card was charged once, and Billing does not know it'],
      metrics: { copies: 1, deliveries: 1, effect: { v: '1× or 0×?', tone: 'warn' }, sem: 'retry or give up?' },
      scene: scene(
        {
          checkout: checkout(),
          orders: orders('ABC', { cells: { 2: 'hot' }, marks: [committed(2)] }),
          billing: billing({ tags: [tag('charged, or not?', 'amber')] }),
          charges: charges('ABC', { cells: { 2: 'hot' } }),
          info: info('What Billing can observe', ['charge(evt-1042) → … timeout', '# request lost?  card not charged', '# reply lost?    card charged', '! the two look identical']),
        },
        {
          send: send(),
          read: read(),
          charge: charge({ fromShift: -12 }),
          reply: link('charges', 'billing', { style: 'fail', label: 'reply', fromSide: 't', toSide: 'r', fromCell: 2, toShift: 12, labelAt: 0.3 }),
        },
        [sends({ rate: 0.4 }), reads({ rate: 0.4 }), pays(), { path: ['reply'], kind: 'ack', rate: 0.6 }],
      ),
    },
    {
      short: 'Dedup table',
      chapter: 'solution',
      title: 'An idempotent consumer remembers what it has done',
      body: [
        'Billing retries, always: at-least-once. To make the repeat harmless, every event carries a unique id, and the charge request carries it along as an <span class="term">idempotency key</span>.',
        'The bank keeps a table of the keys it has processed. First request for <code>evt-1042</code>: charge the card and store the key, in one database transaction. Second request: the key is already there, so answer as before and do nothing.',
        'Delivered twice, charged once.',
      ],
      callout: { kind: 'tip', text: 'When the effect lands in your own database, keep this table yourself: insert the event id and make the business change in the <b>same transaction</b>. A unique-key violation means “already done”.' },
      changes: ['+ Every charge request carries the event id', '+ The bank remembers the ids it has processed', '~ The repeat of evt-1042 is recognised and skipped', '~ Deliveries 2×, effect 1×'],
      metrics: { copies: 1, deliveries: 2, effect: { v: 1, tone: 'good' }, sem: 'effectively once' },
      scene: scene(
        {
          checkout: checkout(),
          orders: orders('ABC', { cells: { 2: 'hot' }, marks: [committed(3)] }),
          billing: billing({ tags: [tag('retries until answered', 'green')] }),
          charges: charges('ABC', { cells: { 2: 'hot' } }),
          info: info('Bank: keys already processed', ['evt-1040   A   charged', 'evt-1041   B   charged', '> evt-1042   C   charged', '+ evt-1042 again → skip, same reply']),
        },
        { send: send(), read: read(), charge: charge() },
        [sends({ rate: 0.4 }), reads({ pattern: ['record', 'dup'] }), commits, pays({ pattern: ['query', 'dup'], bounce: true })],
      ),
    },
    {
      short: 'By design',
      chapter: 'technique',
      title: 'Some writes are idempotent by design',
      body: [
        'A dedup table is one way. Often the write itself can be shaped so that doing it twice changes nothing.',
        '<b>Upsert by a business key</b>: “set the payment for order 1042 to <em>paid</em>” leaves the same row however often it runs. “Subtract 59.90 from the balance” does not. <b>Conditional update</b>: “mark as paid <em>where the status is still placed</em>”. The second run matches nothing.',
        'Here a rebalance replays offsets 2 and 3. Billing applies both again, and nothing changes.',
      ],
      callout: { kind: 'warn', text: 'Idempotence has to cover every side effect in the handler. A receipt emailed on each delivery is still emailed twice.' },
      changes: ['+ A new order at offset 3', '~ A rebalance replays offsets 2–3', '~ Both are applied again, with no effect', '+ Two more ways to be idempotent'],
      metrics: { copies: 1, deliveries: 3, effect: { v: 1, tone: 'good' }, sem: 'effectively once' },
      scene: scene(
        {
          checkout: checkout(),
          orders: orders('ABCD', { cells: { '2-3': 'hot' }, marks: [committed(2)] }),
          billing: billing({ tags: [tag('replaying 2–3', 'amber')] }),
          charges: charges('ABCD'),
          info: info('Idempotent writes', ['# upsert by business key', '+ UPSERT payment(order 1042) = paid', '# conditional update', '+ UPDATE … WHERE status = placed', '! balance = balance − 59.90']),
        },
        { send: send(), read: read(), charge: charge() },
        [sends({ rate: 0.4 }), reads({ pattern: ['dup', 'dup', 'record'], rate: 0.9 }), pays({ pattern: ['dup', 'dup', 'query'], rate: 0.9, bounce: true })],
      ),
    },
    {
      short: 'Output: Kafka',
      chapter: 'technique',
      title: 'When the result goes back into Kafka',
      body: [
        'Change the scenario for a moment. Billing does not call a bank. Its result is a <em>payment</em> record in a second topic, <code>payments</code>, followed by its offset commit on <code>orders</code>.',
        'Both are writes to Kafka, and Kafka can make them one atomic unit: a <span class="term">transaction</span>. The payment and the offset commit both happen or neither does, so a crash cannot leave one without the other.',
        'Kafka calls this <b>exactly-once semantics</b>. Underneath, it is still at-least-once delivery with an effect that happens once.',
      ],
      callout: { kind: 'tip', text: 'This works only while the input and the output are both in Kafka. The next lesson shows how it works and what it costs.' },
      changes: ['− The bank', '+ Billing writes its result to payments', '+ The payment and the offset commit form one transaction'],
      metrics: { copies: 1, deliveries: 2, effect: { v: 1, tone: 'good' }, sem: 'exactly once (Kafka)' },
      scene: scene(
        {
          checkout: checkout(),
          orders: orders('ABCD', { cells: { 3: 'hot' }, marks: [committed(4)] }),
          billing: billing({ sub: 'consumer + producer' }),
          payments: log(670, 340, 'payments', { slots: 4, to: 4, keys: 'ABCD', cells: { 3: 'hot' } }),
          info: info('One transaction', ['+ payments: append the payment for D', '+ orders:   commit offset 4', '# both, or neither']),
        },
        { send: send(), read: read(), produce: link('billing', 'payments', { label: 'produce', tone: 'amber', fromSide: 'r', toSide: 't', toCell: 3 }) },
        [sends({ rate: 0.4 }), reads(), { path: ['-read'], kind: 'commit', rate: 0.6 }, { path: ['produce'], kind: 'txn', rate: 0.6 }],
      ),
    },
    {
      short: 'Side by side',
      chapter: 'insight',
      title: 'Three guarantees, side by side',
      body: [
        `<table>
          <tr><th></th><th>How you get it</th><th>A crash can</th></tr>
          <tr><td><b>At most once</b></td><td><code>acks=0</code>, or commit before processing</td><td>lose</td></tr>
          <tr><td><b>At least once</b></td><td><code>acks=all</code> with retries, and commit after processing</td><td>repeat</td></tr>
          <tr><td><b>Exactly once</b> (the effect)</td><td>at least once, plus an idempotent consumer or a Kafka transaction</td><td>neither</td></tr>
        </table>`,
        'At-least-once is the practical default: the default producer and a process-then-commit loop give you exactly that. Add idempotence where a repeat would hurt. Keep at-most-once for data you can afford to drop.',
      ],
      callout: { kind: 'warn', text: 'A pipeline is as strong as its weakest hop. One <code>acks=0</code> producer or one commit-first consumer makes the whole path at-most-once.' },
      changes: ['− payments (the next lesson picks it up)', '+ Back to the card, each hop labelled with its setting', '~ Lost 0, repeated deliveries harmless'],
      metrics: { copies: 1, deliveries: 2, effect: { v: 1, tone: 'good' }, sem: 'effectively once' },
      scene: scene(
        {
          checkout: checkout({ tags: [tag('acks=all', 'green'), tag('idempotent', 'green')] }),
          orders: orders('ABCD', { marks: [committed(4)] }),
          billing: billing({ tags: [tag('process → commit', 'green')] }),
          charges: charges('ABCD'),
          info: info('Hop by hop', ['produce   acks=all + idempotence', 'consume   process, then commit', 'effect    idempotent by event id', '+ lost 0 · charged once per order']),
        },
        { send: send(), read: read(), charge: charge() },
        [sends(), reads({ pattern: ['record', 'record', 'dup'] }), commits, pays({ pattern: ['query', 'query', 'dup'], bounce: true })],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap',
      body: [
        `<ul class="takeaways">
          <li>Loss and repeats can enter at every hop: producing, consuming, and the side effect at the end.</li>
          <li><b>At most once</b>: <code>acks=0</code>, or commit before processing. Can lose, never repeats.</li>
          <li><b>At least once</b>: <code>acks=all</code> with retries, and commit after processing. Never loses, may repeat. This is the practical default.</li>
          <li>No network can <em>deliver</em> exactly once. What you can have is an <b>effect</b> that happens once.</li>
          <li>Get it with an <b>idempotent consumer</b> (dedup by event id, upsert, conditional update), or with a <b>Kafka transaction</b> when the output is Kafka itself.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Transactions</b>. How Kafka turns “write the result and commit the offset” into one atomic step.' },
      changes: ['+ The next order, E, at offset 4', '~ Committed offset 4 → 5', '+ One charge for E: nothing lost, nothing repeated'],
      metrics: { copies: 1, deliveries: 2, effect: { v: 1, tone: 'good' }, sem: 'effectively once' },
      scene: scene(
        {
          checkout: checkout({ tags: [tag('acks=all', 'green'), tag('idempotent', 'green')] }),
          orders: orders('ABCDE', { cells: { 4: 'hot' }, marks: [committed(5)] }),
          billing: billing({ tags: [tag('process → commit', 'green')] }),
          charges: charges('BCDE', { from: 1, to: 5, cells: { 4: 'hot' } }),
          info: info('Hop by hop', ['produce   acks=all + idempotence', 'consume   process, then commit', 'effect    idempotent by event id', '+ lost 0 · charged once per order']),
        },
        { send: send(), read: read(), charge: charge({ toCell: 4 }) },
        [sends(), reads(), commits, pays({ bounce: true })],
      ),
    },
  ],
};
