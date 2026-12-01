import { box, log, zone, panel, link, tag, mark, scene } from '../../../engine/kit.js';

// Cells are "A2": the letter is the order (the record key, once things are keyed properly),
// the digit is the event's place in that order's life: 1 placed, 2 paid, 3 shipped or cancelled.
const checkout = (o = {}) => box(80, 215, 'Checkout', { icon: 'cart', tone: 'orange', sub: 'producer', ...o });
const topic = (sub, o = {}) => zone(345, 215, 290, 310, 'orders', { tone: 'blue', sub, ...o });
const Y3 = [120, 215, 310];
const Y4 = [120, 190, 255, 320];
const part = (i, y, keys, o = {}) => log(350, y, `P${i}`, { slots: 6, to: keys.length, keys, ...o });
const status = (o = {}) => box(680, 120, 'Order status', { icon: 'table', tone: 'violet', sub: 'consumer', ...o });
const table = (lines) => panel(668, 442, 'Status table', lines);

// The consumer's worker threads, each with a queue of records handed to it.
const pool = zone(680, 280, 230, 170, 'Worker threads', { tone: 'violet' });
const worker = (i, keys, o = {}) => log(670, 198 + i * 45, `W${i}`, { slots: 3, offsets: false, to: keys.length, keys, ...o });

const produce = (i) => link('checkout', `p${i}`, { mid: 0.35 });
const consume = (i, o = {}) => link(`p${i}`, 'status', { tone: 'violet', ...o });
const handoff = link('status', 'pool', { label: 'hand off', tone: 'violet' });

/** Links between Checkout, n partitions and the consumer. */
const wiring = (n, extra = {}) => {
  const links = {};
  for (let i = 0; i < n; i++) {
    links[`in${i}`] = produce(i);
    links[`out${i}`] = consume(i);
  }
  return { ...links, ...extra };
};
const traffic = (n, extra = []) => [
  { paths: Array.from({ length: n }, (_, i) => [`in${i}`]), keys: ['A', 'B', 'C'], rate: 0.9 },
  ...Array.from({ length: n }, (_, i) => ({ path: [`out${i}`], rate: 0.5 })),
  ...extra,
];

const WRONG_A = '! A  paid       (parcel has left)';
const WRONG_D = '! D  paid       (parcel has left)';

export default {
  id: 'ordering',
  title: 'Ordering Guarantees',
  summary: 'Kafka keeps order inside one partition and nowhere else. How to use that, and how it gets broken.',
  minutes: 12,
  level: 'intermediate',
  metrics: [
    { key: 'parts', label: 'Partitions' },
    { key: 'workers', label: 'Parallel workers' },
    { key: 'ooo', label: 'Out of order', better: 'lower' },
    { key: 'table', label: 'Status table' },
  ],
  legend: ['record', 'dup'],
  goals: [
    { text: 'What Kafka’s ordering guarantee covers, and what it leaves out', step: 2 },
    { text: 'Choosing a key so that related events stay in order', step: 3 },
    { text: 'How retries, new partitions, replays and thread pools break order', step: 5 },
    { text: 'A handler that ignores stale events by version', step: 7 },
    { text: 'Keeping per-key order inside a parallel consumer', step: 9 },
    { text: 'What a total order costs, and why timestamps do not give you one', step: 10 },
  ],
  quiz: [
    {
      q: 'The events of one order must be applied in the order they happened, and <code>orders</code> has three partitions. What gives you that?',
      options: ['One consumer that reads all three partitions', 'The order id as the key of every one of its events', 'Sorting by record timestamp in the consumer'],
      answer: 1,
      why: 'Kafka keeps order inside a partition only, and one key always goes to one partition. A single consumer still reads three unrelated logs, and timestamps come from clocks that disagree.',
    },
    {
      q: '<code>orders</code> is keyed by order id and is raised from 3 to 4 partitions while the consumer has a backlog. What can go wrong?',
      options: ['A key’s new events land in another partition and are read before its old ones', 'Kafka moves the old records to their new partitions and their offsets change', 'Nothing: the same key always hashes to the same partition'],
      answer: 0,
      why: 'The partition is <code>hash(key) % partitions</code>, so a new count sends most keys elsewhere. Existing records stay where they are, and nothing orders the old partition against the new one.',
    },
    {
      q: 'After a rebalance the new owner of P1 reads B2 (<em>paid</em>) again, after B3 (<em>cancelled</em>) was applied. What keeps the status table right?',
      options: ['enable.idempotence=true on the producer', 'Committing after every record, so nothing is read twice', 'Applying an event only if its version is newer than the row’s'],
      answer: 2,
      why: 'Replays come with at-least-once delivery, so the handler has to recognise a stale event. Producer idempotence only stops duplicate appends, and frequent commits narrow the window without closing it.',
    },
    {
      q: 'One poll loop is too slow, so the team adds worker threads. How do they keep each order’s events in order?',
      options: ['Hand each record to whichever thread is free', 'Send each record to a worker chosen by the hash of its key', 'Raise max.poll.records so that batches are larger'],
      answer: 1,
      why: 'With one queue per worker and routing by key, an order’s events wait behind one another while other orders run in parallel. A free-for-all pool lets a later event finish first.',
    },
  ],
  steps: [
    {
      short: 'One partition',
      chapter: 'setup',
      title: 'One partition, one order of events',
      body: [
        'Each step in an order’s life is an event in <code>orders</code>: <em>placed</em>, <em>paid</em>, <em>shipped</em>, sometimes <em>cancelled</em>. In the diagram the letter is the order and the digit is the step: A1, A2, A3.',
        'The Order status service reads the events and keeps a table of where each order stands. That only works if it applies them in the order they happened.',
        'With one partition it does. Kafka’s promise: <b>records in one partition are read in the order they were written</b>.',
      ],
      callout: { kind: 'tip', text: 'That sentence is the whole guarantee. Offsets give a total order inside a partition. Nothing else in Kafka adds to it.' },
      metrics: { parts: 1, workers: 1, ooo: 0, table: 'correct' },
      scene: scene(
        {
          checkout: checkout(),
          topic: topic('1 partition'),
          p0: part(0, 215, ['A1', 'B1', 'A2', 'A3', 'B2']),
          status: status(),
          table: table(['+ A  shipped', '  B  paid']),
        },
        wiring(1),
        traffic(1),
      ),
    },
    {
      short: 'Scattered',
      chapter: 'problem',
      title: 'Across partitions there is no order',
      body: [
        'One partition is one consumer’s worth of throughput, so <code>orders</code> gets three. And the producers do not agree on a key: <em>placed</em> is keyed by customer, <em>paid</em> by payment id, <em>shipped</em> by parcel number. Order A’s events land in three partitions.',
        'Each partition is still in order. Between partitions Kafka promises <b>nothing</b>: what arrives first depends on lag, fetch timing and which consumer owns what. Here A3 is applied before A2, and the table ends on <em>paid</em> for a parcel that has left.',
      ],
      callout: { kind: 'warn', text: 'No key at all gives the same result: the producer then spreads its batches over all partitions.' },
      changes: ['~ Partitions 1 → 3', '~ Order A’s events spread over P0, P1 and P2', '− A3 is applied before A2', '~ Order A shows paid, not shipped'],
      metrics: { parts: 3, workers: 1, ooo: { v: 1, tone: 'bad' }, table: { v: 'A wrong', tone: 'bad' } },
      scene: scene(
        {
          checkout: checkout(),
          topic: topic('3 partitions'),
          p0: part(0, Y3[0], ['B1', 'A1'], { cells: { 1: 'hot' } }),
          p1: part(1, Y3[1], ['B2', 'A3'], { cells: { 1: 'hot' } }),
          p2: part(2, Y3[2], ['A2'], { cells: { 0: 'hot' } }),
          status: status({ tags: [tag('applied A1 · A3 · A2', 'red')] }),
          table: table([WRONG_A, '  B  paid']),
        },
        wiring(3),
        traffic(3),
      ),
    },
    {
      short: 'Key by order',
      chapter: 'solution',
      title: 'Key by the thing that needs order',
      body: [
        'Give every event of an order the same key: the order id. The partitioner hashes the key, so one key always lands in one partition, and inside a partition order is kept.',
        'Order A now lives entirely in partition 0, order B in partition 1, order C in partition 2. A’s events are still not ordered relative to B’s, and they do not need to be.',
      ],
      callout: { kind: 'insight', text: 'Ask what must be in order relative to what. The answer is your key: the order, the account, the device. Kafka gives you order <b>per key</b>, and that is nearly always enough.' },
      changes: ['~ Every event is keyed by its order id', '~ Order A → P0, order B → P1, order C → P2', '~ Applied out of order 1 → 0'],
      metrics: { parts: 3, workers: 1, ooo: { v: 0, tone: 'good' }, table: { v: 'correct', tone: 'good' } },
      scene: scene(
        {
          checkout: checkout({ tags: [tag('key = order id', 'green')] }),
          topic: topic('3 partitions'),
          p0: part(0, Y3[0], ['A1', 'A2', 'A3']),
          p1: part(1, Y3[1], ['B1', 'B2']),
          p2: part(2, Y3[2], ['C1']),
          status: status({ tags: [tag('each order in order', 'green')] }),
          table: table(['+ A  shipped', '  B  paid', '  C  placed']),
        },
        wiring(3),
        traffic(3),
      ),
    },
    {
      short: 'Retry swap',
      chapter: 'problem',
      title: 'What if: a retry swaps two records',
      body: [
        'One reminder from <em>Retries & Idempotence</em>. Switch <code>enable.idempotence</code> off. The producer may still have several requests in flight at once: <code>max.in.flight.requests.per.connection</code>, 5 by default. The batch holding A2 fails while the batch holding A3 succeeds, so the retry of A2 is appended behind A3.',
        'The partition now reads A1, A3, A2, and every consumer will see it that way for ever.',
        'The default producer is idempotent and keeps order across retries with up to 5 requests in flight. Leave it on.',
      ],
      changes: ['~ What if: idempotence switched off', '− The retry of A2 lands behind A3', '~ Order A shows paid, not shipped'],
      metrics: { parts: 3, workers: 1, ooo: { v: 1, tone: 'bad' }, table: { v: 'A wrong', tone: 'bad' } },
      scene: scene(
        {
          checkout: checkout({ tags: [tag('retrying A2', 'amber')] }),
          topic: topic('3 partitions'),
          p0: part(0, Y3[0], ['A1', 'A3', 'A2'], { cells: { '1-2': 'hot' } }),
          p1: part(1, Y3[1], ['B1', 'B2']),
          p2: part(2, Y3[2], ['C1']),
          status: status(),
          table: table([WRONG_A, '  B  paid', '  C  placed']),
          cfg: panel(345, 442, 'Producer config: checkout', ['! enable.idempotence = false', '  max.in.flight.requests.per.connection = 5', '# a retry can land behind a later batch'], { w: 306 }),
        },
        wiring(3),
        [{ path: ['in0'], pattern: ['record', 'dup'], rate: 0.9 }, { path: ['out0'], rate: 0.6 }, { path: ['out1'], rate: 0.3 }],
      ),
    },
    {
      short: 'New partition',
      chapter: 'problem',
      title: 'Adding partitions moves keys',
      body: [
        'Idempotence is back on. Traffic grows, and someone raises <code>orders</code> from 3 partitions to 4. The partitioner computes <code>hash(key) % partitions</code>, and with a new divisor most keys map somewhere else.',
        'Order D’s first two events sit in partition 0, where the consumer has a backlog. Its third event now goes to the empty partition 3 and is read at once: D3 before D2. Existing records are never moved, so a key’s old and new home are two unrelated logs.',
      ],
      callout: { kind: 'warn', text: 'Pick a partition count with room to grow. To add partitions to a keyed topic safely, stop the producers until the consumers have emptied the old partitions. Otherwise move to a new topic.' },
      changes: ['~ Partitions 3 → 4', '+ Order D: D1 and D2 in P0, not read yet', '~ Order D now hashes to P3 (B and C happen to stay)', '− D3 is read from P3 while D1 and D2 wait in P0'],
      metrics: { parts: 4, workers: 1, ooo: { v: 1, tone: 'bad' }, table: { v: 'D wrong', tone: 'bad' } },
      scene: scene(
        {
          checkout: checkout(),
          topic: topic('4 partitions'),
          p0: part(0, Y4[0], ['A1', 'A2', 'A3', 'D1', 'D2'], { cells: { '0-2': 'dim' }, marks: [mark(3, 'read up to here', 'violet')] }),
          p1: part(1, Y4[1], ['B1', 'B2']),
          p2: part(2, Y4[2], ['C1']),
          p3: part(3, Y4[3], ['D3'], { cells: { 0: 'hot' }, badge: { text: 'new', tone: 'amber' } }),
          status: status({ tags: [tag('D3 before D2', 'red')] }),
          table: table(['  A  shipped', '  B  paid', '! D  shipped; D2 will undo it']),
        },
        wiring(4),
        [{ path: ['in3'], keys: ['D'], rate: 0.6 }, { path: ['out3'], keys: ['D'], rate: 0.8 }, { path: ['out0'], rate: 0.3 }],
      ),
    },
    {
      short: 'Replay',
      chapter: 'problem',
      title: 'After a rebalance, old events come back',
      body: [
        'Order B was placed, paid, then cancelled. The consumer applied all three but had committed only up to offset 1 when a rebalance took the partition away.',
        'The new owner starts at the committed offset and applies B2 again. The table flips from <em>cancelled</em> back to <em>paid</em>, and anyone reading it now may ship a cancelled order. If the old owner is still finishing its batch, the two write over each other and the last one wins.',
      ],
      callout: { kind: 'insight', text: 'At-least-once delivery means repeats, and a repeat of an old event is an event out of order. You cannot configure this away.' },
      changes: ['+ B3: order B is cancelled', '~ Rebalance: a new owner resumes at offset 1 of P1', '− B2 is applied after B3', '~ D1 and D2 have been read: D shows paid', '~ Out of order 1 → 2: D2 from the last step, and now B2'],
      metrics: { parts: 4, workers: 1, ooo: { v: 2, tone: 'bad' }, table: { v: 'B, D wrong', tone: 'bad' } },
      scene: scene(
        {
          checkout: checkout(),
          topic: topic('4 partitions'),
          p0: part(0, Y4[0], ['A1', 'A2', 'A3', 'D1', 'D2'], { cells: { '0-4': 'dim' } }),
          p1: part(1, Y4[1], ['B1', 'B2', 'B3'], { cells: { '1-2': 'hot' }, marks: [mark(1, 'committed', 'violet')] }),
          p2: part(2, Y4[2], ['C1'], { cells: { 0: 'dim' } }),
          p3: part(3, Y4[3], ['D3'], { cells: { 0: 'dim' } }),
          status: status({ sub: 'new owner of P1', tags: [tag('replays B2, B3', 'amber')] }),
          table: table(['  A  shipped', '! B  cancelled → paid', WRONG_D]),
        },
        wiring(4),
        [{ path: ['out1'], pattern: ['dup', 'dup', 'record'], rate: 0.9 }, { path: ['in1'], keys: ['B'], rate: 0.3 }],
      ),
    },
    {
      short: 'Versions',
      chapter: 'solution',
      title: 'A handler that ignores stale events',
      body: [
        'You cannot rule out every replay, duplicate and late arrival, so make the handler safe against them. Each event carries a <span class="term">version</span>: here the digit, in practice a sequence number set by the service that owns the order.',
        'The table stores the version it applied last, and an event is applied only if its version is higher: a conditional update. The replayed B2 has version 2, the row is at 3, so it is skipped. So is the late D2 from two steps ago.',
      ],
      callout: { kind: 'warn', text: 'Skipping is safe only when a newer event makes the older one irrelevant, as with a status. If every event carries a change you need, a late one has to be applied or parked, not dropped.' },
      changes: ['+ The table keeps the last applied version per order', '~ Events with an older version are skipped', '~ B stays cancelled, D stays shipped'],
      metrics: { parts: 4, workers: 1, ooo: { v: '2 ignored', tone: 'good' }, table: { v: 'correct', tone: 'good' } },
      scene: scene(
        {
          checkout: checkout(),
          topic: topic('4 partitions'),
          p0: part(0, Y4[0], ['A1', 'A2', 'A3', 'D1', 'D2'], { cells: { '0-3': 'dim', 4: 'hot' } }),
          p1: part(1, Y4[1], ['B1', 'B2', 'B3'], { cells: { 1: 'hot' }, marks: [mark(1, 'committed', 'violet')] }),
          p2: part(2, Y4[2], ['C1'], { cells: { 0: 'dim' } }),
          p3: part(3, Y4[3], ['D3'], { cells: { 0: 'dim' } }),
          status: status({ tags: [tag('apply only if newer', 'green')] }),
          table: table(['  B  v3  cancelled', '  D  v3  shipped', '> B2 again: 2 ≤ 3 → skip', '> D2 late:  2 ≤ 3 → skip']),
        },
        wiring(4),
        [{ path: ['out1'], pattern: ['dup', 'record'], rate: 0.7 }, { path: ['out0'], kind: 'dup', rate: 0.4 }, { path: ['in1'], keys: ['B'], rate: 0.3 }],
      ),
    },
    {
      short: 'Thread pool',
      chapter: 'problem',
      title: 'A thread pool reorders what Kafka kept in order',
      body: [
        'Applying an event takes 50 ms, and the consumer falls behind. The team hands every record from <code>poll()</code> to a pool of three threads.',
        'Order E’s events arrive in order. E2 goes to worker 1, whose database call stalls. E3 goes to worker 2 and finishes first. When E2 completes it is stale and gets skipped, and the payment details it carried are never stored. Kafka delivered in order; the handoff threw the order away.',
      ],
      callout: { kind: 'warn', text: 'Offsets suffer as well. If the loop commits while E2 is still running and the process dies, E2 is gone for good.' },
      changes: ['+ Three worker threads behind the poll loop', '+ Order E: placed, paid, shipped', '− E3 finishes before E2', '~ Parallel workers 1 → 3'],
      metrics: { parts: 4, workers: 3, ooo: { v: 1, tone: 'bad' }, table: { v: 'E incomplete', tone: 'bad' } },
      scene: scene(
        {
          checkout: checkout(),
          topic: topic('4 partitions'),
          p0: part(0, Y4[0], ['A1', 'A2', 'A3', 'D1', 'D2'], { cells: { '0-4': 'dim' } }),
          p1: part(1, Y4[1], ['B1', 'B2', 'B3'], { cells: { '0-2': 'dim' } }),
          p2: part(2, Y4[2], ['C1', 'E1', 'E2', 'E3'], { cells: { '0-1': 'dim', '2-3': 'hot' } }),
          p3: part(3, Y4[3], ['D3', 'F1'], { cells: { 0: 'dim' } }),
          status: status({ sub: 'poll loop' }),
          pool,
          w1: worker(1, ['E2'], { cells: { 0: 'hot' }, badge: { text: 'stalled', tone: 'amber' } }),
          w2: worker(2, ['E3'], { cells: { 0: 'dim' }, badge: { text: 'done', tone: 'green' } }),
          w3: worker(3, ['F1'], { cells: { 0: 'dim' }, badge: { text: 'done', tone: 'green' } }),
          table: table(['! E  v3  shipped, payment: ?', '  F  v1  placed']),
        },
        wiring(4, { hand: handoff }),
        [{ path: ['in2'], keys: ['E'], rate: 0.5 }, { path: ['out2', 'hand'], keys: ['E'], rate: 0.9 }, { path: ['out3', 'hand'], keys: ['F'], rate: 0.4 }],
      ),
    },
    {
      short: 'Per-key queue',
      chapter: 'solution',
      title: 'Parallel across keys, serial within a key',
      body: [
        'Keep the threads and change the handoff. Give each worker its own queue and route every record by <code>hash(key) % workers</code>, the same idea the partitioner uses.',
        'All of order E’s events now queue up behind one another on worker 1, while worker 2 handles order F at the same time. Different orders run in parallel. One order never overtakes itself.',
      ],
      callout: { kind: 'tip', text: 'Commit only up to the lowest offset that is still unfinished, and <code>pause()</code> the partition when the queues fill up. That bookkeeping is the price of parallelism inside a consumer.' },
      changes: ['~ Records are routed to a worker by key', '~ E2 and E3 wait in the same queue, in order', '~ Applied out of order 1 → 0'],
      metrics: { parts: 4, workers: 3, ooo: { v: 0, tone: 'good' }, table: { v: 'correct', tone: 'good' } },
      scene: scene(
        {
          checkout: checkout(),
          topic: topic('4 partitions'),
          p0: part(0, Y4[0], ['A1', 'A2', 'A3', 'D1', 'D2'], { cells: { '0-4': 'dim' } }),
          p1: part(1, Y4[1], ['B1', 'B2', 'B3'], { cells: { '0-2': 'dim' } }),
          p2: part(2, Y4[2], ['C1', 'E1', 'E2', 'E3'], { cells: { '0-1': 'dim' } }),
          p3: part(3, Y4[3], ['D3', 'F1', 'F2'], { cells: { 0: 'dim' } }),
          status: status({ sub: 'poll loop' }),
          pool,
          w1: worker(1, ['E2', 'E3'], { cells: { 0: 'hot' }, badge: { text: 'order E', tone: 'pink' } }),
          w2: worker(2, ['F1', 'F2'], { cells: { 0: 'hot' }, badge: { text: 'order F', tone: 'teal' } }),
          w3: worker(3, [], { badge: { text: 'idle', tone: 'slate' } }),
          table: table(['+ E  v2  paid (E3 queued)', '  F  v1  placed']),
        },
        wiring(4, { hand: handoff }),
        [{ paths: [['in2'], ['in3']], keys: ['E', 'F'], rate: 0.7 }, { path: ['out2', 'hand'], keys: ['E'], rate: 0.7 }, { path: ['out3', 'hand'], keys: ['F'], rate: 0.7 }],
      ),
    },
    {
      short: 'Total order',
      chapter: 'tradeoff',
      title: 'A total order costs all parallelism',
      body: [
        'Sometimes per-key order is not enough. The audit team wants a ledger in which every event has one fixed position relative to every other. Kafka can give a <span class="term">total order</span> in exactly one way: a topic with <b>one partition</b>.',
        'That caps the topic at what one partition on one broker can take, and at one consumer per group: a second instance is assigned nothing. No thread pool either, unless you give the order up again.',
      ],
      callout: { kind: 'tip', text: 'Before paying this, check whether you need a global order or only order within an account, an order or a tenant. It is almost always the second.' },
      changes: ['+ A separate ledger topic with 1 partition', '− Worker threads', '+ A second consumer, with nothing to read', '~ Parallel workers 3 → 1'],
      metrics: { parts: 1, workers: { v: 1, tone: 'warn' }, ooo: 0, table: 'correct' },
      scene: scene(
        {
          checkout: checkout(),
          topic: zone(345, 215, 290, 310, 'orders-ledger', { tone: 'blue', sub: '1 partition' }),
          p0: part(0, 215, ['A1', 'B1', 'A2', 'C1', 'B2', 'A3']),
          status: status({ sub: 'the only reader', load: 0.95, state: 'hot' }),
          status2: box(680, 290, 'Order status 2', { icon: 'table', tone: 'violet', sub: 'nothing assigned', state: 'dim' }),
          table: table(['  A  v3  shipped', '  B  v2  paid', '  C  v1  placed']),
        },
        { in0: produce(0), out0: consume(0), idle: link('p0', 'status2', { style: 'off' }) },
        [{ path: ['in0'], keys: ['A', 'B', 'C'], rate: 2.2 }, { path: ['out0'], rate: 1 }],
      ),
    },
    {
      short: 'Timestamps',
      chapter: 'insight',
      title: 'Timestamps are not order',
      body: [
        'Every record carries a timestamp, and it is tempting to sort by it. By default it is <code>CreateTime</code>: the producer’s clock at <code>send()</code>. Two producers have two clocks, and batching and retries delay records by different amounts.',
        'Here offset 4 carries an earlier time than offset 3. The log is still in order, because order <em>is</em> the offset. With <code>message.timestamp.type=LogAppendTime</code> the broker stamps its own clock instead: that loses the time the event happened, and still says nothing across partitions.',
      ],
      callout: { kind: 'insight', text: 'Use the offset for order within a partition, a version in the event for order within an entity, and the timestamp for what it is: a hint about when.' },
      changes: ['+ The timestamps of offsets 3–5', '~ Offset 4 is “earlier” than offset 3', '~ The order of the log has not changed'],
      metrics: { parts: 1, workers: 1, ooo: 0, table: 'correct' },
      scene: scene(
        {
          checkout: checkout(),
          topic: zone(345, 215, 290, 310, 'orders-ledger', { tone: 'blue', sub: '1 partition' }),
          p0: part(0, 215, ['A1', 'B1', 'A2', 'C1', 'B2', 'A3'], { cells: { '3-4': 'hot' } }),
          status: status({ sub: 'the only reader' }),
          table: table(['  A  v3  shipped', '  B  v2  paid', '  C  v1  placed']),
          times: panel(345, 442, 'P0: offset and timestamp', ['  offset 3  C1  12:04:09.120', '! offset 4  B2  12:04:08.940', '  offset 5  A3  12:04:09.455', '# CreateTime: the producer’s clock']),
        },
        { in0: produce(0), out0: consume(0) },
        [{ path: ['in0'], keys: ['A', 'B', 'C'], rate: 1 }, { path: ['out0'], rate: 1 }],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap',
      body: [
        `<ul class="takeaways">
          <li>Kafka keeps order <b>within one partition</b>, by offset. Across partitions it promises nothing.</li>
          <li>Give every event of an entity the <b>same key</b> and you get order per key.</li>
          <li>Order still breaks around the log: a non-idempotent retry, added partitions, replays after a rebalance, a thread pool in the consumer.</li>
          <li>Make handlers <b>ignore stale versions</b>, and when you parallelise a consumer, keep <b>one queue per key</b>.</li>
          <li>A total order means one partition and one consumer. A timestamp is not an order.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Poison Pills, Retries & DLQs</b>. Order is kept by handling one record after another. What if one of them cannot be handled?' },
      metrics: { parts: 3, workers: 1, ooo: 0, table: 'correct' },
      scene: scene(
        {
          checkout: checkout({ tags: [tag('key = order id', 'green')] }),
          topic: topic('3 partitions'),
          p0: part(0, Y3[0], ['A1', 'A2', 'A3']),
          p1: part(1, Y3[1], ['B1', 'B2', 'B3']),
          p2: part(2, Y3[2], ['C1', 'C2']),
          status: status({ tags: [tag('apply only if newer', 'green')] }),
          table: table(['  A  v3  shipped', '  B  v3  cancelled', '  C  v2  paid']),
        },
        wiring(3),
        traffic(3),
      ),
    },
  ],
};
