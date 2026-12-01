import { box, log, panel, link, tag, scene } from '../../../engine/kit.js';

// One producer, one partition, one broker. The log shows what actually stuck.
const checkout = (o = {}) => box(96, 168, 'Checkout', { icon: 'cart', tone: 'orange', sub: 'producer', w: 148, ...o });
const orders = (to, o = {}) => log(400, 168, 'orders-0', { slots: 6, labelAt: 'top', sub: 'PID 42 · seq', to, ...o });
const broker = (o = {}) => box(688, 168, 'Broker 1', { icon: 'broker', tone: 'slate', sub: 'leader', w: 166, ...o });
const info = (title, lines) => panel(400, 400, title, lines, { w: 480 });

const wire = (o = {}) => ({
  send: link('checkout', 'orders', { label: 'produce', ...o.send }),
  ack: link('orders', 'broker', { tone: 'green', label: 'decide', ...o.ack }),
});

export default {
  id: 'idempotent-producer',
  title: 'Retries & Idempotence',
  summary: 'How a retried produce avoids writing the same record twice, and where that promise stops.',
  minutes: 11,
  level: 'intermediate',
  metrics: [
    { key: 'pid', label: 'Producer id' },
    { key: 'seq', label: 'Next sequence' },
    { key: 'dups', label: 'Duplicates in log', better: 'lower' },
  ],
  legend: ['batch', 'ack', 'dup', 'fail'],
  goals: [
    { text: 'Why a lost ack makes the producer send a record it already wrote', step: 2 },
    { text: 'How a producer id and per-partition sequence drop that retry', step: 4 },
    { text: 'Why five in-flight requests can still keep order', step: 6 },
    { text: 'Why a restarted process is a new producer, and duplicates return', step: 7 },
    { text: 'What a transactional.id adds: fencing the old process', step: 8 },
  ],
  quiz: [
    {
      q: 'A produce request for order 1042 times out. What does Checkout know at that moment?',
      options: ['That the record was not written', 'Nothing: it may be in the log already', 'That the partition leader is down'],
      answer: 1,
      why: 'A timeout only proves Checkout stopped waiting. The write may have landed and the ack been lost, which is exactly why a blind retry can duplicate.',
    },
    {
      q: 'The retry arrives with producer id 42, epoch 0, sequence 0. The broker has already stored that sequence. What does it do?',
      options: ['Acks it again without appending', 'Appends it at the next offset', 'Rejects it with an error for the application'],
      answer: 0,
      why: 'A repeated sequence is answered with the original ack and nothing is written. The application never sees the retry happen.',
    },
    {
      q: 'Checkout crashes after sending order 1042. After the restart its own recovery code sends 1042 again. Idempotence is on. What is in the log?',
      options: ['One copy: the broker recognises the order', 'Two copies: the new process has a new producer id', 'One copy: the producer refuses the second send'],
      answer: 1,
      why: 'The broker compares producer id and sequence, never the contents. A new process is a new producer starting at sequence 0, so the resend looks like a new record.',
    },
    {
      q: 'What does setting a <code>transactional.id</code> add by itself?',
      options: ['The broker remembers which orders were already sent', 'Consumers no longer process the same record twice', 'A restart fences the old process, so a zombie cannot write'],
      answer: 2,
      why: 'The stable id lets the broker bump the epoch and reject late writes from the previous process. It does not dedupe a business action, and it does nothing for a consumer that re-reads.',
    },
  ],
  steps: [
    {
      short: 'One send',
      chapter: 'setup',
      title: 'Each batch carries a producer id and a sequence',
      body: [
        'Idempotence is on by default (<code>enable.idempotence=true</code> since Kafka 3.0). The first time Checkout connects, the broker assigns a <span class="term">producer id</span> and an epoch. Every record sent to a partition then gets the next <span class="term">sequence number</span> for that partition, starting at 0. A batch carries the number of its first record.',
        'Order 1042 goes to <code>orders-0</code> as sequence 0. The broker appends it and remembers: PID 42, epoch 0, last sequence 0. The ack completes the future.',
      ],
      callout: { kind: 'tip', text: 'The sequence is per partition, not per topic. <code>orders-1</code> has its own counter, also starting at 0.' },
      metrics: { pid: 42, seq: 1, dups: 0 },
      scene: scene(
        {
          checkout: checkout({ sub: 'PID 42 · epoch 0' }),
          orders: orders(1, { keys: 'A', cells: { 0: 'hot' } }),
          broker: broker({ tags: [tag('seq 0 stored', 'green')] }),
          info: info('Batch for orders-0', ['> producer id   42', '> epoch         0', '> sequence      0', '+ appended once, ack sent']),
        },
        wire(),
        [{ path: ['send'], kind: 'batch', bounce: true, rate: 0.6 }],
      ),
    },
    {
      short: 'Lost ack',
      chapter: 'problem',
      title: 'The ack dies, and the record is already in the log',
      body: [
        'The broker appended sequence 0 and sent the ack. The ack never reaches Checkout. After <code>request.timeout.ms</code> (30 seconds) with no reply, the producer treats the request as failed. It still holds an unfinished future and a batch that, as far as it knows, never landed.',
        'Retries are effectively unlimited (<code>retries</code> defaults to the maximum integer). The limit that actually fires is <code>delivery.timeout.ms</code>: 2 minutes from <code>send()</code> before the producer gives up. Checkout is about to send sequence 0 again.',
      ],
      callout: { kind: 'warn', text: 'A timeout is not proof the write failed. It is proof Checkout stopped waiting. The log may already hold the record.' },
      changes: ['− Ack for sequence 0 lost on the way back', '~ Checkout still holds an unfinished future', '~ Retry scheduled inside delivery.timeout.ms'],
      metrics: { pid: 42, seq: 1, dups: 0 },
      scene: scene(
        {
          checkout: checkout({ sub: 'PID 42 · waiting', tags: [tag('ack timed out', 'amber')] }),
          orders: orders(1, { keys: 'A', cells: { 0: 'hot' } }),
          broker: broker({ sub: 'already wrote seq 0' }),
          info: info('What each side believes', ['> broker   seq 0 is in the log', '! checkout timeout, future open', '# retries until delivery.timeout.ms']),
        },
        wire({ ack: { style: 'fail', label: 'ack lost' } }),
        [{ path: ['send'], kind: 'batch', rate: 0.5 }, { path: ['-send'], kind: 'fail', rate: 0.5 }],
      ),
    },
    {
      short: 'Double write',
      chapter: 'problem',
      title: 'Without a sequence, the retry is a second order',
      body: [
        'Turn idempotence off and the retried batch is just another append. The log now holds order 1042 twice. Billing, which charges per record, charges the card twice.',
        'Nothing in the record says “this is a retry”. Offsets 0 and 1 are both legitimate records to every consumer. The duplicate is permanent until retention deletes the segment.',
      ],
      callout: { kind: 'warn', text: 'Retrying until one attempt is acked gives <span class="term">at-least-once</span> delivery: nothing is lost, but more than one attempt can land.' },
      changes: ['− Idempotence off for this step', '+ Retry of 1042 appended at offset 1', '~ Billing will charge the card twice'],
      metrics: { pid: { v: 'none', tone: 'bad' }, seq: { v: 'none', tone: 'bad' }, dups: { v: 1, tone: 'bad' } },
      scene: scene(
        {
          checkout: checkout({ sub: 'idempotence off', tags: [tag('retried', 'red')] }),
          orders: orders(2, { keys: 'AA', cells: { 0: 'hot', 1: 'hot' }, sub: 'no sequence' }),
          broker: broker({ tags: [tag('appended both', 'red')] }),
          info: info('orders-0, idempotence off', ['  offset 0   order 1042', '! offset 1   order 1042 again', '# consumers cannot tell them apart']),
        },
        wire(),
        [{ path: ['send'], kind: 'dup', rate: 0.8 }],
      ),
    },
    {
      short: 'Deduped',
      chapter: 'solution',
      title: 'The same sequence is acked and not appended',
      body: [
        'With idempotence on, the retry carries PID 42, epoch 0, sequence 0. The broker still has that sequence stored. It does not append. It sends the original ack again.',
        'Checkout’s future completes. The log still has one copy of order 1042. Billing charges once. The retry was safe because both sides share a counter, not because the record’s bytes were compared.',
      ],
      callout: { kind: 'insight', text: 'The broker dedupes the batch, not the business key. Two deliberate sends of order 1042, if they were given two sequences, are two records.' },
      changes: ['+ Idempotence back on', '~ Retry of sequence 0 acked, not appended', '~ Log stays at one copy of 1042'],
      metrics: { pid: { v: 42, tone: 'good' }, seq: { v: 1, tone: 'good' }, dups: { v: 0, tone: 'good' } },
      scene: scene(
        {
          checkout: checkout({ sub: 'PID 42 · epoch 0', tags: [tag('future done', 'green')] }),
          orders: orders(1, { keys: 'A', cells: { 0: 'hot' } }),
          broker: broker({ tags: [tag('seq 0 duplicate', 'green')] }),
          info: info('Broker check', ['> last sequence for PID 42 is 0', '+ retry sequence 0 → ack, no append', '# offset 1 was never written']),
        },
        wire(),
        [{ path: ['send'], kind: 'dup', bounce: true, back: 'ack', rate: 0.7 }],
      ),
    },
    {
      short: 'Per partition',
      chapter: 'technique',
      title: 'Each partition has its own sequence',
      body: [
        'Checkout now produces to <code>orders-0</code> and <code>orders-1</code>. PID 42 is one id. The sequences are not shared: partition 0 is on sequence 4, partition 1 is on sequence 1.',
        'A retry of partition 0’s batch cannot be confused with partition 1’s. The broker keeps the last sequence beside each partition’s log, for each producer id that has written there recently.',
      ],
      callout: { kind: 'tip', text: 'A gap in the sequence (the broker sees 5 when it expects 4) is rejected with an <code>OUT_OF_ORDER_SEQUENCE_NUMBER</code> error, never silently skipped.' },
      changes: ['+ orders-1 has its own sequence counter', '~ P0 next sequence 4, P1 next sequence 1', '~ A retry on P0 does not touch P1'],
      metrics: { pid: 42, seq: '4 · 1', dups: 0 },
      scene: scene(
        {
          checkout: checkout({ sub: 'PID 42 · epoch 0' }),
          orders: orders(4, { keys: 'ABCA', sub: 'P0 · next seq 4' }),
          p1: log(400, 292, 'orders-1', { slots: 4, labelAt: 'top', sub: 'P1 · next seq 1', to: 1, keys: 'D' }),
          broker: broker({ sub: 'remembers both' }),
          info: info('State on Broker 1', ['> PID 42  orders-0  last seq 3', '> PID 42  orders-1  last seq 0', '# counters never mix']),
        },
        {
          send: link('checkout', 'orders', { label: 'P0' }),
          send1: link('checkout', 'p1', { label: 'P1', mid: 0.35 }),
          ack: link('orders', 'broker', { tone: 'green' }),
        },
        [
          { path: ['send'], kind: 'batch', bounce: true, rate: 0.6 },
          { path: ['send1'], kind: 'batch', bounce: true, rate: 0.4 },
        ],
      ),
    },
    {
      short: 'In flight',
      chapter: 'technique',
      title: 'Five batches in flight, and order still holds',
      body: [
        '<code>max.in.flight.requests.per.connection</code> defaults to 5. Checkout may have five produce requests unanswered. If the third fails and is retried, a broker that ignored sequences could append it after the fourth and fifth, and customer A’s events would swap.',
        'With sequences 4 to 8 in flight and 6 lost, the broker refuses 7 and 8: they come after a sequence it has not seen. The producer resends 6, then 7 and 8, and <code>orders-0</code> stays in send order. Raise the setting above 5 and the producer refuses to start: idempotence and a deeper pipeline are rejected together.',
      ],
      callout: { kind: 'tip', text: 'Before idempotence, the advice was to set in-flight requests to 1 whenever order mattered. With the sequence check, the default of 5 keeps order and keeps the pipeline full.' },
      changes: ['~ Up to 5 produce requests unanswered', '+ A retried earlier sequence is applied first', '~ In-flight above 5 is a config error'],
      metrics: { pid: 42, seq: 9, dups: 0 },
      scene: scene(
        {
          checkout: checkout({ sub: 'PID 42', tags: [tag('5 in flight', 'amber')] }),
          orders: orders(9, { from: 3, keys: 'AABACA', cells: { '6-8': 'dim' }, sub: 'seq 4–8, 6 retried' }),
          broker: broker({ tags: [tag('refuses 7 and 8', 'amber')] }),
          info: info('max.in.flight.requests.per.connection', ['> default 5, and the maximum here', '+ out-of-order sequence is rejected', '# send order of A is the log order']),
        },
        wire(),
        [{ path: ['send'], kind: 'batch', bounce: true, rate: 1.2 }],
      ),
    },
    {
      short: 'New process',
      chapter: 'problem',
      title: 'A restart is a new producer id',
      body: [
        'Checkout’s process restarts and sends order 1042 again, because its own database retry does not know the first send landed. The new process calls <code>InitProducerId</code> and receives PID 43. Sequence 0 from PID 43 is a new producer, so the broker appends it.',
        'Idempotence covered a retry inside one session. It does not cover a new session that repeats a business action. Offset 9 is a second 1042, and Billing will charge again unless Billing itself is idempotent.',
      ],
      callout: { kind: 'warn', text: 'The producer id lives in memory. Nothing writes it down for the next process unless you set a transactional id, next.' },
      changes: ['~ Checkout restarts and is assigned PID 43', '+ Sequence 0 from the new PID is appended', '~ Order 1042 is in the log twice'],
      metrics: { pid: { v: 43, tone: 'warn' }, seq: 1, dups: { v: 1, tone: 'bad' } },
      scene: scene(
        {
          checkout: checkout({ sub: 'PID 43 · epoch 0', tags: [tag('restarted', 'red')] }),
          orders: orders(10, { from: 4, keys: 'ABACAA', cells: { 9: 'hot' }, sub: '1042 at 0 and at 9' }),
          broker: broker({ tags: [tag('new PID, new seq', 'red')] }),
          info: info('After the restart', ['  PID 42   gone with the process', '! PID 43   sequence 0 looks new', '! offset 9  order 1042 again']),
        },
        wire(),
        [{ path: ['send'], kind: 'dup', rate: 0.7 }],
      ),
    },
    {
      short: 'Fence',
      chapter: 'solution',
      title: 'A transactional id fences the previous process',
      body: [
        'Run the same restart with <code>transactional.id=checkout-orders</code> set. The broker ties that stable name to one producer id, so the new process gets PID 42 back, with its <span class="term">producer epoch</span> raised from 0 to 1. The old process, still on epoch 0, is fenced: any later write from it fails with <code>ProducerFencedException</code>.',
        'That stops a zombie Checkout, one that froze in a long garbage-collection pause and then resumed, from appending after its replacement. It does not remember that order 1042 was already sent. Spotting a repeated order is still up to Billing, by its order id.',
      ],
      callout: { kind: 'insight', text: 'Fencing answers “which process is Checkout now?”. It does not answer “have I already charged this order?”. <em>Transactions</em>, later, makes a group of writes all-or-nothing; a repeated order is still recognised by its own id.' },
      changes: ['+ transactional.id = checkout-orders', '~ The new process gets PID 42 back, at epoch 1', '~ A zombie write from epoch 0 is rejected'],
      metrics: { pid: { v: '42 · e1', tone: 'good' }, seq: 0, dups: 1 },
      scene: scene(
        {
          checkout: checkout({ sub: 'checkout-orders', tags: [tag('epoch 1', 'green')] }),
          zombie: box(96, 300, 'Old Checkout', { icon: 'cart', tone: 'orange', sub: 'PID 42 · epoch 0', w: 148, state: 'down' }),
          orders: orders(10, { from: 4, keys: 'ABACAA', sub: 'PID 42 · epoch 1 only' }),
          broker: broker({ tags: [tag('epoch 0 fenced', 'amber')] }),
          info: info('transactional.id = checkout-orders', ['> PID 42, epoch 1 owns the id', '! epoch 0 writes → ProducerFenced', '# spotting a repeated order is yours']),
        },
        {
          send: link('checkout', 'orders', { label: 'epoch 1' }),
          dead: link('zombie', 'orders', { style: 'fail', label: 'fenced' }),
          ack: link('orders', 'broker', { tone: 'green' }),
        },
        [
          { path: ['send'], kind: 'batch', bounce: true, rate: 0.6 },
          { path: ['dead'], kind: 'fail', rate: 0.4 },
        ],
      ),
    },
    {
      short: 'Consumer too',
      chapter: 'tradeoff',
      title: 'A safe producer does not make a safe consumer',
      body: [
        'Billing reads the order at offset 7, charges the card, and crashes before it has saved its position. Whoever takes over reads offset 7 again and charges again. The record is in the log once. It was simply read twice, and no producer sequence can help with that.',
        'Idempotence removes the duplicates that the producer’s own retries would cause. A consumer that re-reads, or an app that repeats a send after a restart, is a separate problem. <em>Offsets & Commits</em> and <em>Transactions</em>, later in the course, deal with those.',
      ],
      callout: { kind: 'warn', text: 'Keep <code>enable.idempotence</code> on. Turning it off does not simplify the consumer. It only puts the producer’s retries back into the log.' },
      changes: ['+ Billing reads orders-0', '~ Billing crashes and re-reads offset 7: a second charge', '~ Offset 7 is still in the log once'],
      metrics: { pid: '42 · e1', seq: 2, dups: 1 },
      scene: scene(
        {
          checkout: checkout({ sub: 'PID 42 · epoch 1' }),
          orders: orders(12, { from: 6, keys: 'ACAABD', cells: { 7: 'hot' } }),
          billing: box(688, 168, 'Billing', { icon: 'card', tone: 'green', sub: 'offset 7 again', w: 150, tags: [tag('charged twice', 'red')] }),
          info: info('Two different duplicates', ['+ producer retry of a sequence: dropped', '! consumer re-read of offset 7: not dropped', '# dedupe the charge by order id']),
        },
        {
          send: link('checkout', 'orders', { label: 'produce' }),
          read: link('orders', 'billing', { tone: 'green', label: 'fetch' }),
        },
        [
          { path: ['send'], kind: 'batch', bounce: true, rate: 0.5 },
          { path: ['read'], kind: 'dup', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap',
      body: [
        `<ul class="takeaways">
          <li>A lost ack makes the producer resend a batch that may already be in the log. Retries run until <code>delivery.timeout.ms</code> (2 minutes), not a small <code>retries</code> count.</li>
          <li>The idempotent producer, <b>on by default</b>, stamps each batch with a producer id, an epoch, and a per-partition sequence. The broker acks a repeated sequence and does not append it.</li>
          <li>Up to <b>5</b> requests may be in flight (<code>max.in.flight.requests.per.connection</code>) without reordering. Higher is rejected.</li>
          <li>A new process gets a new producer id, so a business retry after a restart can still duplicate. <code>transactional.id</code> fences the old process. It does not remember the business key.</li>
          <li>None of this dedupes a consumer that re-reads. Idempotence fixes the producer’s retries only.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Consumer Groups</b>. The record is safely in one partition. Next, several Billing instances share the work of reading it.' },
      changes: ['~ PID 42 at epoch 1 keeps writing; its retries are deduplicated'],
      metrics: { pid: '42 · e1', seq: 3, dups: 1 },
      scene: scene(
        {
          checkout: checkout({ sub: 'PID 42 · epoch 1' }),
          orders: orders(13, { from: 7, keys: 'CAABDE' }),
          broker: broker({ tags: [tag('seq remembered', 'green')] }),
          info: info('Leave the defaults', ['> enable.idempotence = true', '> acks = all', '> in-flight requests ≤ 5', '# transactional.id only if you must fence']),
        },
        wire(),
        [{ path: ['send'], kind: 'batch', bounce: true, rate: 0.7 }],
      ),
    },
  ],
};
