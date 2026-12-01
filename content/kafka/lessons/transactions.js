import { box, log, zone, panel, link, tag, mark, scene } from '../../../engine/kit.js';

// Billing reads `orders`, writes `payments`, commits its offset on `orders`.
// Both logs keep growing through the lesson, so their contents live here once.
const ORDERS = 'ABDEFGHA';
// payments by offset. '' is a commit marker (the `marker` cell state draws it as C, which is why no customer
// here is called C), '✕' an abort marker.
const PAYMENTS = ['A', 'B', 'D', 'D', 'E', '', 'F', '✕', 'F', '', 'G', '✕', 'G', 'H', 'A', ''];

const orders = (to, o = {}) => log(120, 110, 'orders', { slots: 6, labelAt: 'top', to, keys: ORDERS.slice(o.from ?? 0, to), ...o });
const payments = (to, o = {}) => log(420, 310, 'payments', { slots: 10, to, keys: PAYMENTS.slice(o.from ?? 0, to), ...o });
const billing = (sub, o = {}) => box(335, 110, 'Billing', { icon: 'card', tone: 'green', sub, ...o });
const shipping = (o = {}) => box(720, 270, 'Shipping', { icon: 'truck', tone: 'teal', sub: 'consumer', ...o });
const analytics = (o = {}) => box(720, 385, 'Analytics', { icon: 'chart', tone: 'violet', sub: 'read_uncommitted', ...o });

// The transaction coordinator: a broker, and the log it keeps.
const coord = zone(660, 97, 240, 154, 'Transaction coordinator', { tone: 'amber' });
const txlog = (lines) => panel(660, 110, '__transaction_state', lines, { w: 200 });
const cfg = (title, lines) => panel(390, 438, title, lines);

const committed = (at) => mark(at, 'committed', 'violet', 'bottom');
const pending = (at) => mark(at, 'in txn', 'amber', 'bottom');
const lso = (at) => mark(at, 'LSO', 'amber', 'bottom');
const hw = (at) => mark(at, 'HW', 'slate', 'bottom');
const stable = (at) => mark(at, 'LSO = HW', 'green', 'bottom');

const read = (o = {}) => link('orders', 'billing', { tone: 'green', ...o });
const send = (toCell, o = {}) => link('billing', 'payments', { tone: 'amber', fromSide: 'b', toSide: 't', toCell, mid: 0.6, ...o });
const ctl = (label, o = {}) => link('billing', 'txlog', { label, tone: 'amber', ...o });
const markers = (toCell, label, o = {}) => link('txlog', 'payments', { label, tone: 'violet', fromSide: 'b', toSide: 't', fromShift: -40, toCell, mid: 0.45, ...o });
// With transaction version 2 (the Kafka 4 default) the partition leader, not the client, adds its partition to the transaction.
const join = (fromCell, o = {}) => link('payments', 'txlog', { label: 'add partition', tone: 'amber', fromSide: 't', toSide: 'b', fromCell, toShift: -40, mid: 0.45, ...o });
const toShipping = (o = {}) => link('payments', 'shipping', { tone: 'teal', ...o });
const toAnalytics = (o = {}) => link('payments', 'analytics', { tone: 'violet', ...o });

const reads = (o = {}) => ({ path: ['read'], rate: 0.6, ...o });
const writes = (o = {}) => ({ path: ['send'], kind: 'txn', rate: 0.6, ...o });
const asks = (o = {}) => ({ path: ['ctl'], kind: 'meta', bounce: true, rate: 0.5, ...o });
const offsetCommit = { path: ['-read'], kind: 'commit', rate: 0.4 };

const loop = (now) =>
  cfg(
    'Billing’s loop',
    ['beginTransaction()', 'send(payment)', 'sendOffsetsToTransaction(…)', 'commitTransaction()'].map((l, i) => `${i < now ? '+ ' : i === now ? '> ' : '  '}${l}`),
  );

export default {
  id: 'transactions',
  title: 'Transactions',
  summary: 'Write the result and commit the offset as one atomic step, and what that takes inside Kafka.',
  minutes: 14,
  level: 'advanced',
  metrics: [
    { key: 'txn', label: 'Transaction' },
    { key: 'committed', label: 'Orders committed' },
    { key: 'lso', label: 'payments LSO' },
    { key: 'dups', label: 'Duplicate payments', better: 'lower' },
  ],
  legend: ['record', ['txn', 'transactional record'], ['meta', 'coordinator request / marker'], ['commit', 'offset commit'], 'ack', 'dup', 'fail'],
  goals: [
    { text: 'Why read, write and commit have to succeed or fail together', step: 2 },
    { text: 'The transactional producer API, call by call', step: 4 },
    { text: 'What the coordinator, its log and the markers do on commit and abort', step: 6 },
    { text: 'read_committed, read_uncommitted and the last stable offset', step: 8 },
    { text: 'How a stale instance is fenced off by its epoch', step: 9 },
    { text: 'What transactions cost, and what they do not cover', step: 11 },
  ],
  quiz: [
    {
      q: 'Billing sends payment F inside a transaction and crashes before <code>commitTransaction()</code>. What do Shipping (<code>read_committed</code>) and Billing see after the restart?',
      options: ['Shipping gets F once now; Billing skips order F', 'Shipping never gets that F; Billing reads order F again', 'Shipping gets F twice, once for each attempt'],
      answer: 1,
      why: 'The new instance’s <code>initTransactions()</code> aborts the open transaction: the payment is voided by an abort marker and the pending offset is dropped. The committed offset has not moved, so the order is processed again, once.',
    },
    {
      q: 'The coordinator has replicated <em>PrepareCommit</em> for a transaction and dies before any commit marker is written. What is the outcome?',
      options: ['Committed: its successor reads the log and writes the markers', 'Aborted: no marker ever reached the partitions', 'Undecided until Billing calls commitTransaction() again'],
      answer: 0,
      why: 'The one append to <code>__transaction_state</code> is the decision. Markers only spread it, and whichever broker takes over that partition finishes the job.',
    },
    {
      q: 'Shipping’s lag on <code>payments</code> keeps growing, yet Shipping is healthy and Analytics, on the default isolation level, is up to date. What is the likely cause?',
      options: ['Shipping’s epoch is old, so the brokers have fenced it', 'Commit markers are using up the offsets Shipping wants', 'A transaction is still open and Shipping waits at the LSO'],
      answer: 2,
      why: 'A <code>read_committed</code> consumer is not given anything past the first open transaction in the partition. Fencing concerns producers, and markers are skipped at no cost.',
    },
    {
      q: 'By mistake two Billing instances run with <code>transactional.id=billing-1</code>. What happens?',
      options: ['The one that initialised last has the newer epoch; the other is fenced', 'Both write, and read_committed readers drop the duplicates', 'The coordinator refuses the second initTransactions() call'],
      answer: 0,
      why: 'Each <code>initTransactions()</code> raises the epoch, and brokers accept only the newest. That stops zombies, and it is why every instance needs a stable id of its own.',
    },
  ],
  steps: [
    {
      short: 'The loop',
      chapter: 'setup',
      title: 'Read, write, commit',
      body: [
        'Billing no longer calls a bank. For every order it reads from <code>orders</code> it writes a payment record to <code>payments</code>, then commits its offset on <code>orders</code>. Shipping reads <code>payments</code> and sends the parcel.',
        'This shape is called <span class="term">consume–transform–produce</span>. Each turn of the loop makes two writes in two different logs. The payment goes to <code>payments</code>. The offset goes to <code>__consumer_offsets</code>, drawn here as the <em>committed</em> mark under <code>orders</code>.',
      ],
      callout: { kind: 'insight', text: 'Two writes, one fact: “order B has been paid”. Nothing ties them together yet.' },
      metrics: { txn: null, committed: 2, lso: null, dups: 0 },
      scene: scene(
        { orders: orders(2, { marks: [committed(2)] }), billing: billing('consume → produce'), payments: payments(2), shipping: shipping() },
        { read: read(), send: send(1, { label: 'send' }), ship: toShipping() },
        [reads(), offsetCommit, { path: ['send'], rate: 0.6 }, { path: ['ship'], rate: 0.6 }],
      ),
    },
    {
      short: 'Crash between',
      chapter: 'problem',
      title: 'A crash between the two writes',
      body: [
        'Order D arrives. Billing writes payment D at offset 2 of <code>payments</code> and crashes before it commits.',
        'On restart the committed offset is still 2, so Billing reads order D again and writes a second payment at offset 3. Shipping sends two parcels. The idempotent producer does not help here: the restarted Billing is a new producer making a new send, not a retry.',
        'Commit first instead, and the same crash loses the payment.',
      ],
      callout: { kind: 'warn', text: 'Whichever write goes first, a crash between them leaves the two logs telling different stories.' },
      changes: ['+ Order D at offset 2', '− Billing crashes after the write, before the commit', '+ After the restart: a second payment for D', '~ Duplicate payments 0 → 1'],
      metrics: { txn: null, committed: 2, lso: null, dups: 1 },
      scene: scene(
        {
          orders: orders(3, { cells: { 2: 'hot' }, marks: [committed(2)] }),
          billing: billing('restarted at 2'),
          payments: payments(4, { cells: { '2-3': 'hot' } }),
          shipping: shipping({ tags: [tag('two parcels for D', 'red')] }),
        },
        { read: read(), send: send(3, { label: 'send' }), ship: toShipping() },
        [reads({ pattern: ['record', 'dup'] }), { path: ['send'], pattern: ['record', 'dup'], rate: 0.6 }, { path: ['ship'], pattern: ['record', 'dup'], rate: 0.6 }],
      ),
    },
    {
      short: 'Txn producer',
      chapter: 'solution',
      title: 'A transactional producer',
      body: [
        'The two writes have to become one. Start by giving Billing’s producer a <code>transactional.id</code>: a name that stays the same across restarts. With it, Kafka recognises each new instance as the same producer.',
        'At startup Billing calls <code>initTransactions()</code>. It finds its <span class="term">transaction coordinator</span>: the broker that keeps the state of Billing’s transactions in an internal topic, <code>__transaction_state</code>. The coordinator registers <code>billing-1</code> and hands back a producer id and an <span class="term">epoch</span>: a counter that tells one instance of <code>billing-1</code> from the next.',
      ],
      callout: { kind: 'tip', text: 'Which broker? The leader of the <code>__transaction_state</code> partition that the transactional.id hashes to. The group coordinator is found the same way through <code>__consumer_offsets</code>.' },
      changes: ['+ transactional.id = billing-1', '+ The transaction coordinator and its log', '+ initTransactions(): producer id 7, epoch 0', '~ Orders committed 2 → 3; the duplicate stays in the log', '~ Shipping is set aside until step 8'],
      metrics: { txn: 'none yet', committed: 3, lso: null, dups: 1 },
      scene: scene(
        {
          orders: orders(3, { marks: [committed(3)] }),
          billing: billing('billing-1 · epoch 0'),
          payments: payments(4),
          shipping: shipping({ state: 'dim' }),
          coord,
          txlog: txlog(['billing-1', 'pid 7 · epoch 0', '> Empty']),
          cfg: cfg('Producer config: billing', ['> transactional.id = billing-1', '# turns on idempotence, acks=all', '# consumer: enable.auto.commit=false']),
        },
        { read: read({ style: 'off' }), ctl: ctl('initTransactions()'), ship: toShipping({ style: 'off' }) },
        [asks()],
      ),
    },
    {
      short: 'Begin, send',
      chapter: 'technique',
      title: 'Begin, then send: records land at once',
      body: [
        '<code>beginTransaction()</code> only flips a flag in the client. The work starts with <code>send()</code>.',
        'Order E arrives. Payment E goes to the partition leader straight away, in a batch flagged as transactional, with Billing’s producer id and epoch. <code>payments-0</code> is new to this transaction, so the leader first registers it with the coordinator, which logs the state <em>Ongoing</em>. Then payment E is appended at offset 4, like any record.',
        'The record is in the log, replicated, and still undecided.',
      ],
      callout: { kind: 'insight', text: 'Kafka does not hold a transaction back and copy it in on commit. Records are written in place. What comes later is only the verdict.' },
      changes: ['+ Order E at offset 3', '+ The leader of payments-0 registers it with the coordinator', '+ Payment E at offset 4: open (dashed)', '+ Coordinator log: Ongoing, payments-0'],
      metrics: { txn: 'ongoing', committed: 3, lso: null, dups: 1 },
      scene: scene(
        {
          orders: orders(4, { cells: { 3: 'hot' }, marks: [committed(3)] }),
          billing: billing('billing-1 · epoch 0'),
          payments: payments(5, { cells: { 4: 'open' } }),
          shipping: shipping({ state: 'dim' }),
          coord,
          txlog: txlog(['billing-1 · epoch 0', '> Ongoing', '  + payments-0']),
          cfg: loop(1),
        },
        { read: read(), send: send(4, { label: 'send' }), join: join(6), ship: toShipping({ style: 'off' }) },
        [reads(), writes(), { path: ['join'], kind: 'meta', bounce: true, rate: 0.5 }],
      ),
    },
    {
      short: 'Offsets too',
      chapter: 'technique',
      title: 'The offset commit joins the transaction',
      body: [
        'Billing must not call <code>consumer.commitSync()</code> now: that would be a separate write again. It hands the offsets to the producer instead, with <code>sendOffsetsToTransaction(offsets, consumer.groupMetadata())</code>.',
        'The producer sends them to the group coordinator. It adds the group’s <code>__consumer_offsets</code> partition to the transaction and stores “orders → 4” there as <em>pending</em>. Until the transaction commits, the group’s committed offset is still 3.',
      ],
      callout: { kind: 'tip', text: 'The group metadata lets the broker turn away offsets from a consumer that has lost its partitions in a rebalance. Auto-commit must be off.' },
      changes: ['+ sendOffsetsToTransaction(): offset 4 is pending', '+ Coordinator log: __consumer_offsets joins', '~ Committed offset still 3'],
      metrics: { txn: 'ongoing', committed: '3 (4 pending)', lso: null, dups: 1 },
      scene: scene(
        {
          orders: orders(4, { marks: [committed(3), pending(4)] }),
          billing: billing('billing-1 · epoch 0'),
          payments: payments(5, { cells: { 4: 'open' } }),
          shipping: shipping({ state: 'dim' }),
          coord,
          txlog: txlog(['billing-1 · epoch 0', '> Ongoing', '  + payments-0', '> + __consumer_offsets']),
          cfg: loop(2),
        },
        { read: read(), send: send(4, { style: 'dashed' }), ship: toShipping({ style: 'off' }) },
        [{ path: ['-read'], kind: 'commit', rate: 0.7 }],
      ),
    },
    {
      short: 'Commit',
      chapter: 'technique',
      title: 'Commit: one decision, then markers',
      body: [
        '<code>commitTransaction()</code> asks the coordinator to finish. It does so in two phases.',
        'First it appends <em>PrepareCommit</em> to <code>__transaction_state</code>. That append is the decision: once it is replicated, the transaction is committed even if the coordinator dies the next instant. Then it writes a <span class="term">commit marker</span> (C), a small control record, into every partition involved: offset 5 of <code>payments</code>, and the group’s <code>__consumer_offsets</code> partition. Last, it logs <em>CompleteCommit</em>.',
        'A marker takes an offset, but no consumer is ever handed one.',
      ],
      callout: { kind: 'insight', text: 'Atomic across partitions and brokers by a simple trick: a single append to a single log decides everything. The markers only spread the news.' },
      changes: ['+ Coordinator log: PrepareCommit, then CompleteCommit', '+ Commit marker at offset 5 of payments', '~ Payment E is final', '~ Orders committed 3 → 4'],
      metrics: { txn: 'committed', committed: 4, lso: null, dups: 1 },
      scene: scene(
        {
          orders: orders(4, { marks: [committed(4)] }),
          billing: billing('billing-1 · epoch 0'),
          payments: payments(6, { cells: { 5: 'marker' } }),
          shipping: shipping({ state: 'dim' }),
          coord,
          txlog: txlog(['billing-1 · epoch 0', '  Ongoing', '> PrepareCommit', '+ CompleteCommit']),
          cfg: loop(3),
        },
        { read: read(), send: send(4, { style: 'dashed' }), ctl: ctl('commit'), markers: markers(5, 'commit marker'), ship: toShipping({ style: 'off' }) },
        [asks(), { path: ['markers'], kind: 'meta', rate: 0.6 }],
      ),
    },
    {
      short: 'Abort',
      chapter: 'solution',
      title: 'The crash from step 2 again: now it ends in an abort',
      body: [
        'Repeat the crash from step 2. Order F arrives, Billing writes payment F to offset 6 and dies before <code>commitTransaction()</code>.',
        'The new instance calls <code>initTransactions()</code> with the same id. The coordinator finds the unfinished transaction and aborts it. An <span class="term">abort marker</span> (✕) at offset 7 voids payment F at offset 6, and the pending offset is dropped.',
        'The committed offset is still 4, so Billing reads order F again and this time finishes: payment at 8, commit marker at 9. One payment for F counts, and there is no new duplicate.',
      ],
      callout: { kind: 'tip', text: 'If processing throws and the process survives, call <code>abortTransaction()</code> yourself: same abort marker. Then seek the consumer back to the committed offset, because its position has already moved past the aborted orders.' },
      changes: ['+ Order F at offset 4', '− Billing crashes with payment F open', '+ Abort marker at 7: offset 6 is void', '+ Second attempt: payment at 8, commit marker at 9', '~ Orders committed 4 → 5'],
      metrics: { txn: 'aborted, redone', committed: 5, lso: null, dups: 1 },
      scene: scene(
        {
          orders: orders(5, { cells: { 4: 'hot' }, marks: [committed(5)] }),
          billing: billing('billing-1 · epoch 1'),
          payments: payments(10, { cells: { 5: 'marker', 6: 'abort', 9: 'marker' } }),
          shipping: shipping({ state: 'dim' }),
          coord,
          txlog: txlog(['billing-1 · epoch 1', '! CompleteAbort  (try 1)', '+ CompleteCommit (try 2)']),
          cfg: cfg('When a transaction cannot finish', ['> exception → abortTransaction()', '> crash → the next initTransactions()', '# or the timeout: coordinator aborts']),
        },
        { read: read(), send: send(6, { label: 'send' }), ctl: ctl('init · commit'), markers: markers(7, 'abort marker'), ship: toShipping({ style: 'off' }) },
        [reads({ pattern: ['record', 'dup'] }), writes(), asks(), { path: ['markers'], kind: 'meta', rate: 0.5 }],
      ),
    },
    {
      short: 'Isolation',
      chapter: 'problem',
      title: 'Aborted records are still in the log',
      body: [
        'An abort deletes nothing. The voided F is still at offset 6, and a new payment G sits open at offset 10. What a consumer is given depends on its <code>isolation.level</code>.',
        '<code>read_uncommitted</code>, the default, gives it everything up to the high watermark. Analytics got the aborted F, the real F, and G before anyone had decided on it.',
        '<code>read_committed</code> stops at the <span class="term">last stable offset</span> (LSO): the first offset that belongs to a transaction still open. Below it, the consumer drops aborted records. Shipping saw F once and waits at 10.',
      ],
      callout: { kind: 'warn', text: 'A transactional producer protects nobody whose consumer runs on the default. Set <code>isolation.level=read_committed</code> on every reader that must not see undone work.' },
      changes: ['+ Order G: payment at offset 10, open', '+ LSO at 10, high watermark at 11', '+ Shipping reads with read_committed', '+ Analytics reads with the default'],
      metrics: { txn: 'ongoing', committed: '5 (6 pending)', lso: 10, dups: { v: '1 (+1 for Analytics)', tone: 'warn' } },
      scene: scene(
        {
          orders: orders(6, { marks: [committed(5), pending(6)] }),
          billing: billing('billing-1 · epoch 1'),
          payments: payments(11, { from: 2, cells: { 5: 'marker', 6: 'abort', 9: 'marker', 10: 'open' }, marks: [lso(10), hw(11)] }),
          shipping: shipping({ sub: 'read_committed', tags: [tag('F once · waits at 10', 'green')] }),
          analytics: analytics({ tags: [tag('F twice · G early', 'red')] }),
          coord,
          txlog: txlog(['billing-1 · epoch 1', '> Ongoing', '  + payments-0', '  + __consumer_offsets']),
          cfg: cfg('Consumer config: shipping', ['> isolation.level = read_committed', '# the default is read_uncommitted']),
        },
        { read: read(), send: send(10, { label: 'send' }), ship: toShipping(), ana: toAnalytics() },
        [reads(), writes(), { path: ['ship'], rate: 0.5 }, { path: ['ana'], pattern: ['record', 'dup', 'txn'], rate: 0.9 }],
      ),
    },
    {
      short: 'Zombie',
      chapter: 'technique',
      title: 'Zombie fencing: the newest epoch wins',
      body: [
        'Billing did not crash this time. It froze in a long pause with G’s transaction open, and Kubernetes started a replacement with the same <code>transactional.id</code>.',
        'The replacement’s <code>initTransactions()</code> aborts the open transaction and raises the epoch to 2. The old process wakes and tries to commit with epoch 1. The coordinator refuses: <code>ProducerFencedException</code>. A late <code>send()</code> is turned away too, by the partition leader. The <span class="term">zombie</span>, an old instance that still thinks it is in charge, can no longer write.',
        '<small>Kafka 4 also raises the epoch at every commit and abort, so real epochs climb faster than drawn here.</small>',
      ],
      callout: { kind: 'insight', text: 'This is why each instance needs its own stable transactional.id. Two live producers sharing one id means one of them gets fenced, by design.' },
      changes: ['+ A replacement Billing: epoch 1 → 2', '+ G’s open transaction is aborted: ✕ at 11', '− The old instance is fenced: its writes are refused', '~ LSO 10 → 12'],
      metrics: { txn: 'aborted (fenced)', committed: 5, lso: 12, dups: 1 },
      scene: scene(
        {
          orders: orders(6, { cells: { 5: 'hot' }, marks: [committed(5)] }),
          billing: billing('billing-1 · epoch 2'),
          zombie: box(95, 425, 'Old Billing', { icon: 'card', tone: 'slate', sub: 'epoch 1 · woke up', tags: [tag('ProducerFencedException', 'red')] }),
          payments: payments(12, { from: 2, cells: { 5: 'marker', 6: 'abort', 9: 'marker', 10: 'abort' }, marks: [stable(12)] }),
          shipping: shipping({ sub: 'read_committed', tags: [tag('skips G at 10', 'green')] }),
          analytics: analytics(),
          coord,
          txlog: txlog(['billing-1', '! epoch 1   fenced', '> epoch 2   current', '  CompleteAbort']),
        },
        {
          read: read(),
          ctl: ctl('initTransactions()'),
          markers: markers(11, 'abort marker'),
          stale: link('zombie', 'payments', { style: 'fail', label: 'epoch 1' }),
          ship: toShipping(),
          ana: toAnalytics(),
        },
        [asks(), { path: ['markers'], kind: 'meta', rate: 0.5 }, { path: ['stale'], kind: 'txn', rate: 0.7 }, { path: ['ship'], rate: 0.4 }, { path: ['ana'], rate: 0.4 }],
      ),
    },
    {
      short: 'Costs',
      chapter: 'tradeoff',
      title: 'What it costs',
      body: [
        'A commit is extra round trips to the coordinator and a marker in every partition. Pay that per batch, not per record: one transaction around everything a <code>poll()</code> returned.',
        'Readers pay too. A <code>read_committed</code> consumer waits at the LSO, so its latency is at least the length of your transaction. And a transaction that hangs holds back <em>everything</em> behind it in the partition, from any producer. That lasts until <code>transaction.timeout.ms</code> runs out (1 minute by default) and the coordinator aborts it.',
      ],
      callout: { kind: 'warn', text: 'Keep transactions short. A stuck LSO looks like consumer lag, but the consumer is healthy: it is being held at the door.' },
      changes: ['+ One transaction around three orders: offsets 12–14 open', '~ Billing stalls before the commit', '~ LSO stays at 12 while the log end moves to 15', '~ Shipping waits'],
      metrics: { txn: 'open for 40 s', committed: '5 (8 pending)', lso: { v: 12, tone: 'warn' }, dups: 1 },
      scene: scene(
        {
          orders: orders(8, { from: 2, marks: [committed(5), pending(8)] }),
          billing: billing('billing-1 · epoch 2', { state: 'hot' }),
          payments: payments(15, { from: 6, cells: { 6: 'abort', 9: 'marker', 10: 'abort', '12-14': 'open' }, marks: [lso(12), hw(15)] }),
          shipping: shipping({ sub: 'read_committed', tags: [tag('held at 12 · 3 behind', 'amber')] }),
          analytics: analytics(),
          coord,
          txlog: txlog(['billing-1 · epoch 2', '> Ongoing   40 s', '  + payments-0', '  + __consumer_offsets']),
          cfg: cfg('Producer config: billing', ['> transaction.timeout.ms = 60000', '# open for 1 min → coordinator aborts', '# keep transactions short']),
        },
        { read: read(), send: send(13, { label: 'send' }), ctl: ctl('commit?', { style: 'dashed' }), ship: toShipping({ style: 'dashed' }), ana: toAnalytics() },
        [reads({ rate: 0.4 }), { path: ['ana'], kind: 'txn', rate: 0.7 }],
      ),
    },
    {
      short: 'Kafka only',
      chapter: 'tradeoff',
      title: 'The limit: it only covers Kafka',
      body: [
        'The batch commits. But Billing also emails a receipt inside the loop, and a mail server takes no part in a Kafka transaction.',
        'When G’s first attempt was aborted in step 9, its email had already gone out, and the second attempt sent another. An abort cannot unsend an email, undo a card charge or roll back a row in another database.',
        'Make such effects idempotent, as in the last lesson, or move them to a <code>read_committed</code> consumer of <code>payments</code>, which never sees an aborted attempt. For a database write, see the later lesson <em>CDC & the Outbox Pattern</em>.',
      ],
      callout: { kind: 'tip', text: 'Kafka Streams runs this whole loop for you with <code>processing.guarantee=exactly_once_v2</code>.' },
      changes: ['~ The batch commits: marker at offset 15', '~ Orders committed 5 → 8', '+ Billing emails a receipt inside the loop', '− Customer G got two receipts: the abort could not take one back'],
      metrics: { txn: 'committed', committed: 8, lso: 16, dups: { v: '1 (+1 email)', tone: 'warn' } },
      scene: scene(
        {
          orders: orders(8, { from: 2, marks: [committed(8)] }),
          billing: billing('billing-1 · epoch 2'),
          email: box(100, 228, 'Email', { icon: 'mail', tone: 'pink', sub: 'receipts', tags: [tag('2 receipts for G', 'red')] }),
          payments: payments(16, { from: 6, cells: { 6: 'abort', 9: 'marker', 10: 'abort', 15: 'marker' }, marks: [stable(16)] }),
          shipping: shipping({ sub: 'read_committed', tags: [tag('caught up', 'green')] }),
          analytics: analytics(),
          coord,
          txlog: txlog(['billing-1 · epoch 2', '  Ongoing', '+ CompleteCommit']),
          cfg: cfg('Inside the transaction?', ['+ records written to payments', '+ offsets consumed from orders', '! the email: sent, cannot be undone']),
        },
        {
          read: read(),
          send: send(13, { style: 'dashed' }),
          mail: link('billing', 'email', { tone: 'pink', fromSide: 'b', toSide: 'r', fromShift: -40 }),
          ctl: ctl('commit'),
          markers: markers(15, 'commit marker'),
          ship: toShipping(),
          ana: toAnalytics(),
        },
        [reads(), { path: ['mail'], pattern: ['record', 'dup'], rate: 0.7 }, { path: ['markers'], kind: 'meta', rate: 0.5 }, { path: ['ship'], rate: 0.8 }, { path: ['ana'], rate: 0.5 }],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap',
      body: [
        `<ul class="takeaways">
          <li>Consume–transform–produce makes two writes: the output and the offset commit. A crash between them duplicates or loses.</li>
          <li>A producer with a <code>transactional.id</code> makes them atomic: <code>beginTransaction()</code>, <code>send()</code>, <code>sendOffsetsToTransaction()</code>, <code>commitTransaction()</code>.</li>
          <li>The <b>transaction coordinator</b> decides with one append to <code>__transaction_state</code>, then writes commit or abort <b>markers</b> into the partitions.</li>
          <li><code>initTransactions()</code> bumps the epoch, which <b>fences</b> any older instance with the same id.</li>
          <li>Readers need <code>isolation.level=read_committed</code>: they stop at the <b>LSO</b> and skip aborted records.</li>
          <li>It covers Kafka only, and an open transaction holds readers back until <code>transaction.timeout.ms</code>.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Ordering Guarantees</b>. Exactly once is little use if the events are applied in the wrong order.' },
      metrics: { txn: 'committed', committed: 8, lso: 16, dups: 1 },
      scene: scene(
        {
          orders: orders(8, { from: 2, marks: [committed(8)] }),
          billing: billing('billing-1 · epoch 2'),
          payments: payments(16, { from: 6, cells: { 6: 'abort', 9: 'marker', 10: 'abort', 15: 'marker' }, marks: [stable(16)] }),
          shipping: shipping({ sub: 'read_committed', tags: [tag('caught up', 'green')] }),
          analytics: analytics(),
          coord,
          txlog: txlog(['billing-1 · epoch 2', '+ CompleteCommit']),
        },
        { read: read(), send: send(13), ctl: ctl('commit'), ship: toShipping(), ana: toAnalytics() },
        [reads(), writes(), asks(), { path: ['ship'], rate: 0.6 }, { path: ['ana'], rate: 0.6 }],
      ),
    },
  ],
};
