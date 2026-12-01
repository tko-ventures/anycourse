import { box, log, zone, panel, link, mark, tag, scene } from '../../../engine/kit.js';

// The cast. Checkout calls send() on its own thread (the left column, top to
// bottom); the sender thread ships batches to the leaders (left to right).
const app = (o = {}) => box(100, 62, 'Checkout', { icon: 'cart', tone: 'orange', sub: 'calls send()', ...o });
const prod = () => zone(319, 298, 610, 336, 'Producer', { tone: 'orange', sub: 'a library inside Checkout' });
const ser = () => box(100, 200, 'Serializer', { icon: 'code', sub: 'object → bytes' });
const part = () => box(100, 335, 'Partitioner', { icon: 'split', sub: 'picks partition' });
const acc = (sub = 'under 1 of 32 MB', tone = 'slate') => zone(345, 322, 280, 200, 'Record accumulator', { tone, sub });
const batch = (p, to, label, o = {}) => log(345, p === 0 ? 285 : 385, label ?? `batch for P${p}`, { offsets: false, slots: 8, labelAt: 'top', to, ...o });
const sender = (o = {}) => box(560, 335, 'Sender', { icon: 'zap', sub: 'I/O thread', ...o });
const full = mark(8, '16 KB', 'slate', 'bottom');

// Two brokers, each leading one partition of `orders`. The logs show their last four records.
const brokers = (end0, end1, b2 = {}) => ({
  br1: zone(719, 250, 154, 100, 'Broker 1', { tone: 'slate', sub: 'leads P0' }),
  p0: log(722, 255, '', { slots: 4, from: Math.max(0, end0 - 4), to: end0 }),
  br2: zone(719, 410, 154, 100, 'Broker 2', { tone: 'slate', sub: 'leads P1', ...b2 }),
  p1: log(722, 415, '', { slots: 4, from: Math.max(0, end1 - 4), to: end1 }),
});

const send = (o = {}) => link('app', 'ser', { label: 'send(record)', labelAt: 0.25, ...o });
const path = {
  sp: link('ser', 'part'),
  pb0: link('part', 'b0'),
  pb1: link('part', 'b1'),
  b0s: link('b0', 'sender', { mid: 0.7, toShift: -8 }),
  b1s: link('b1', 'sender', { mid: 0.7, toShift: 8 }),
  s0: link('sender', 'p0', { fromShift: -8 }),
  s1: link('sender', 'p1', { fromShift: 8 }),
};

// records into the two batches, batches out to the two leaders (and acks back)
const fill = (rate = 3) => ({ paths: [['send', 'sp', 'pb0'], ['send', 'sp', 'pb1']], rate, speed: 230 });
const ship = (r0 = 0.8, r1 = r0) => [
  { path: ['b0s', 's0'], kind: 'batch', bounce: true, rate: r0 },
  { path: ['b1s', 's1'], kind: 'batch', bounce: true, rate: r1 },
];

const full_path = (b0, b1, ends, extra = {}, accArgs = []) => ({
  app: app(),
  prod: prod(),
  ser: ser(),
  part: part(),
  acc: acc(...accArgs),
  b0,
  b1,
  sender: sender(),
  ...brokers(...ends),
  ...extra,
});

const config = (lines) => panel(410, 64, 'Producer config', lines, { w: 262 });

export default {
  id: 'producer-path',
  title: 'The Producer Path',
  summary: 'What happens between send() and the broker: batches, a background thread, and a buffer that can fill.',
  minutes: 12,
  level: 'beginner',
  metrics: [
    { key: 'rate', label: 'Orders / s', better: 'higher' },
    { key: 'reqs', label: 'Requests / s', better: 'lower' },
    { key: 'wire', label: 'On the network', unit: 'MB/s' },
    { key: 'ack', label: 'send() → ack', unit: 'ms', better: 'lower' },
    { key: 'buf', label: 'Buffer used' },
  ],
  legend: ['record', ['batch', 'batch of records'], ['ack', 'ack from the leader']],
  goals: [
    { text: 'Why send() returns before anything has been sent', step: 3 },
    { text: 'The stations on the way: serializer, partitioner, accumulator, sender', step: 5 },
    { text: 'How batch.size and linger.ms decide when a batch leaves', step: 7 },
    { text: 'What compression does, and why it works on whole batches', step: 8 },
    { text: 'The trade between throughput and latency', step: 9 },
    { text: 'Why send() can block: buffer.memory and max.block.ms', step: 11 },
  ],
  quiz: [
    {
      q: 'Checkout calls <code>send(record)</code> and the call returns at once. Where is the order at that moment?',
      options: ['In the leader’s log, with the ack on its way back', 'In a batch in the producer’s memory, waiting for the sender', 'On the network, in a request of its own to the leader'],
      answer: 1,
      why: '<code>send()</code> only serializes the record, picks a partition and appends it to a batch in memory. The sender thread ships it later; the future or the callback tells you how that went.',
    },
    {
      q: 'Evening traffic, default settings. The open batch for P0 holds three 2 KB orders and its first record has waited 5 ms. What does the sender do?',
      options: ['Keeps it until eight orders have filled its 16 KB', 'Tops it up with orders that were meant for P1', 'Sends it now with three orders: its linger.ms is up'],
      answer: 2,
      why: 'A batch leaves when it is full <em>or</em> when it has waited <code>linger.ms</code>, whichever comes first. A batch never mixes partitions: it is written into one partition’s log in one piece.',
    },
    {
      q: 'A producer that feeds a nightly report makes thousands of tiny requests a second. Which change helps, and what does it cost?',
      options: ['Raise linger.ms and batch.size: fuller batches, later acks', 'Set linger.ms to 0: batches leave sooner, so fewer pile up', 'Raise buffer.memory: more memory makes every batch bigger'],
      answer: 0,
      why: 'Waiting longer lets more records share one request, at the price of a later ack. <code>buffer.memory</code> only bounds how much may wait in total; it does not change when a batch leaves.',
    },
    {
      q: 'Broker 2 is slow. After a while <code>send()</code> blocks even for orders headed to P0 on the healthy Broker 1. Why?',
      options: ['The sender serves one broker at a time, so Broker 1 has to wait', 'All partitions share buffer.memory, and P1’s waiting batches filled it', 'max.block.ms pauses the whole producer after one slow answer'],
      answer: 1,
      why: 'The 32 MB of <code>buffer.memory</code> are one pool for every partition. Once the batches queued for the slow broker have used it up, no record gets in, wherever it is going.',
    },
  ],
  steps: [
    {
      short: 'send()',
      chapter: 'setup',
      title: 'One order, one request',
      body: [
        'Checkout has an order to publish. It builds a record and calls <code>producer.send(record)</code>. The record has to end up in one partition of <code>orders</code>, on the broker that leads that partition.',
        'The simplest way to picture it: one network request per order. Checkout sends, waits for the leader’s answer (the <span class="term">ack</span>, short for acknowledgement), and takes the next order. Writing <code>send(record).get()</code> does exactly that.',
        'On a normal day it just about works: 400 orders a second, 2 ms per round trip.',
      ],
      callout: { kind: 'tip', text: 'The producer learned from the cluster’s metadata which broker leads which partition (see <em>Brokers & Clusters</em>). It always sends straight to the leader.' },
      metrics: { rate: 400, reqs: 400, wire: 0.8, ack: 2, buf: null },
      scene: scene(
        {
          app: app(),
          ...brokers(3, 2),
          code: panel(300, 330, 'Checkout, for every order', ['> producer.send(record).get();', '# record: the order, 2 KB of JSON', '# .get() waits for the answer']),
        },
        { d0: link('app', 'p0', { mid: 0.85 }), d1: link('app', 'p1', { mid: 0.85 }) },
        [
          { path: ['d0'], bounce: true, rate: 0.5, speed: 300 },
          { path: ['d1'], bounce: true, rate: 0.5, speed: 300 },
        ],
      ),
    },
    {
      short: 'One by one',
      chapter: 'problem',
      title: 'The sale starts, and Checkout cannot keep up',
      body: [
        'Sale day. Orders arrive at 4,000 a second.',
        'A round trip takes 2 ms, so a thread that waits for every answer finishes 500 orders a second and no more. The rest queue up inside Checkout while customers watch a spinner.',
        'It is wasteful as well as slow. Every 2 KB order pays for its own request: its own headers, its own trip across the network, its own turn on a broker thread, its own small write.',
      ],
      callout: { kind: 'warn', text: 'More threads would hide the problem, not solve it. The cost per order stays the same, and the brokers now handle thousands of tiny requests.' },
      changes: ['~ Demand 400 → 4,000 orders/s', '~ Checkout delivers 500: one round trip at a time', '+ 3,500 orders/s pile up'],
      metrics: { rate: { v: 500, tone: 'bad' }, reqs: 500, wire: 1, ack: 2, buf: null },
      scene: scene(
        {
          app: app({ state: 'hot', tags: [tag('3,500 orders/s waiting', 'red')] }),
          ...brokers(4, 3),
          code: panel(300, 330, 'One order, one round trip', ['  send → wait for the ack   2 ms', '  send → wait for the ack   2 ms', '! at most 500 orders a second', '! 4,000 a second are arriving']),
        },
        { d0: link('app', 'p0', { mid: 0.85 }), d1: link('app', 'p1', { mid: 0.85 }) },
        [
          { path: ['d0'], bounce: true, rate: 0.6, speed: 300 },
          { path: ['d1'], bounce: true, rate: 0.6, speed: 300 },
        ],
      ),
    },
    {
      short: 'Don’t wait',
      chapter: 'solution',
      title: 'send() returns at once',
      body: [
        'Kafka’s producer splits the work in two. <code>send()</code> only puts the record into a buffer in the producer’s memory, and returns. A background thread, the <span class="term">sender</span>, takes records out of the buffer and does all the talking to brokers.',
        '<code>send()</code> hands back a <code>Future</code>: a placeholder that is filled in later. You can also pass a callback: it runs when the leader’s ack arrives, with the record’s partition and offset, or with the error.',
        'Checkout no longer waits for the network. 4,000 calls a second is easy.',
      ],
      callout: { kind: 'tip', text: 'Callbacks run on the sender thread. Keep them short: a slow callback holds up every batch behind it.' },
      changes: ['+ A buffer in the producer’s memory', '+ The sender: a background thread that owns the network', '~ Checkout accepts 4,000 orders/s again'],
      metrics: { rate: 4000, reqs: null, wire: null, ack: null, buf: null },
      scene: scene(
        {
          app: app(),
          prod: prod(),
          b0: log(345, 335, 'buffer (in memory)', { offsets: false, slots: 8, labelAt: 'top', to: 5 }),
          sender: sender(),
          ...brokers(12, 11),
          code: panel(410, 64, 'Checkout, for every order', ['> producer.send(record, callback);', '# returns at once, nothing sent yet', '# later: callback(offset or error)'], { w: 262 }),
        },
        {
          send: link('app', 'b0', { fromSide: 'b', toSide: 'l', label: 'send(record)', labelAt: 0.055 }),
          b0s: link('b0', 'sender'),
          s0: path.s0,
          s1: path.s1,
        },
        [
          { path: ['send'], rate: 3, speed: 230 },
          { path: ['b0s', 's0'], kind: 'batch', bounce: true, rate: 0.7 },
          { path: ['b0s', 's1'], kind: 'batch', bounce: true, rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Bytes, route',
      chapter: 'technique',
      title: 'First bytes, then a partition',
      body: [
        'Before a record reaches the buffer, two things happen inside <code>send()</code>, still on Checkout’s own thread.',
        'The <span class="term">serializer</span> turns the key and the value into bytes. You choose it with <code>key.serializer</code> and <code>value.serializer</code>. Here an order object becomes about 2 KB of JSON.',
        'The <span class="term">partitioner</span> then picks the partition: P0 or P1. How it chooses is the next lesson. For now, half the orders go each way.',
      ],
      callout: { kind: 'insight', text: 'Brokers never see your objects, only bytes. Producer and consumer have to agree on the format between themselves (see <em>Serialization & Schema Registry</em>).' },
      changes: ['+ Serializer: order object → 2 KB of bytes', '+ Partitioner: P0 or P1', '~ 4,000 × 2 KB = 8 MB/s to move'],
      metrics: { rate: 4000, reqs: null, wire: 8, ack: null, buf: null },
      scene: scene(
        {
          app: app(),
          prod: prod(),
          ser: ser(),
          part: part(),
          b0: log(345, 335, 'buffer (in memory)', { offsets: false, slots: 8, labelAt: 'top', to: 6 }),
          sender: sender(),
          ...brokers(16, 15),
        },
        { send: send(), sp: path.sp, pb0: path.pb0, b0s: link('b0', 'sender'), s0: path.s0, s1: path.s1 },
        [
          { path: ['send', 'sp', 'pb0'], rate: 3, speed: 230 },
          { path: ['b0s', 's0'], kind: 'batch', bounce: true, rate: 0.7 },
          { path: ['b0s', 's1'], kind: 'batch', bounce: true, rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Accumulator',
      chapter: 'technique',
      title: 'One open batch per partition',
      body: [
        'The buffer is not one big queue. It is the <span class="term">record accumulator</span>: for every partition it keeps an open <span class="term">batch</span>, and each record is appended to the batch of the partition it was given.',
        'Per partition, because a batch is written into one partition’s log in one piece. Everything in it has to be going to the same place.',
        'All batches draw on one pool of memory, <code>buffer.memory</code>: 32 MB by default.',
      ],
      callout: { kind: 'tip', text: 'A batch is also what the broker stores and what consumers fetch. Records travel in batches from the producer’s memory all the way to the reader.' },
      changes: ['~ The buffer becomes two batches: one for P0, one for P1', '+ A shared 32 MB of memory for all of them'],
      metrics: { rate: 4000, reqs: null, wire: 8, ack: null, buf: '< 1 MB' },
      scene: scene(full_path(batch(0, 5), batch(1, 3), [20, 19]), { send: send(), ...path }, [fill(), ...ship()]),
    },
    {
      short: 'batch.size',
      chapter: 'technique',
      title: 'A full batch leaves as one request',
      body: [
        'A batch has a size limit: <code>batch.size</code>, 16,384 bytes (16 KB) by default. Eight 2 KB orders fill it.',
        'A full batch is closed and the sender ships it: one request to the leader, which appends all eight records in a single write. The one ack that comes back completes eight futures.',
        'At 4,000 orders a second a batch fills in 4 ms. That makes 500 requests a second where one-by-one needed 4,000.',
      ],
      callout: { kind: 'tip', text: '<code>batch.size</code> is an upper bound, not a target the producer insists on. And requests go per broker: if one broker leads several of your partitions, their ready batches share a request.' },
      changes: ['~ The batch for P0 is full: 8 records, 16 KB', '+ Broker 1 appends all 8 at once', '~ 500 requests/s carry 4,000 orders/s'],
      metrics: { rate: 4000, reqs: 500, wire: 8, ack: 6, buf: '< 1 MB' },
      scene: scene(
        full_path(batch(0, 8, 'batch for P0 · full', { cells: { '0-7': 'hot' }, marks: [full] }), batch(1, 5, null, { marks: [full] }), [28, 27], {
          cfg: config(['> batch.size = 16384', '# 16 KB: eight 2 KB orders']),
        }),
        { send: send(), ...path },
        [fill(), ...ship(1)],
      ),
    },
    {
      short: 'linger.ms',
      chapter: 'technique',
      title: 'linger.ms: how long to wait for more',
      body: [
        'Evening. Traffic is down to 1,600 orders a second, and a batch now needs 10 ms to fill. Should the sender hold it that long?',
        '<code>linger.ms</code> sets the limit: the longest a batch may wait for more records before it is sent anyway. The default is 5 ms since Kafka 4.0 (it was 0 before). After 5 ms the batch leaves with the four orders it has.',
        'So a batch goes when it is full <em>or</em> when it has lingered long enough, whichever comes first.',
      ],
      callout: { kind: 'tip', text: 'With <code>linger.ms=0</code> the sender never waits on purpose. Under load you still get batches, because records pile up while the previous request is on its way.' },
      changes: ['~ Traffic 4,000 → 1,600 orders/s', '~ Batches leave half full after 5 ms: 4 records', '~ Acks take up to 5 ms of waiting + 2 ms of network'],
      metrics: { rate: 1600, reqs: 400, wire: 3.2, ack: 7, buf: '< 1 MB' },
      scene: scene(
        full_path(batch(0, 4, 'batch for P0 · 8 KB', { marks: [mark(4, '5 ms: sent', 'amber', 'bottom'), full] }), batch(1, 2, null, { marks: [full] }), [32, 30], {
          cfg: config(['  batch.size = 16384', '> linger.ms = 5', '# full or 5 ms old: send it']),
        }),
        { send: send(), ...path },
        [fill(1.6), ...ship(0.8)],
      ),
    },
    {
      short: 'Compression',
      chapter: 'technique',
      title: 'Compress the batch, not the record',
      body: [
        '<code>compression.type</code> makes the producer compress every batch before it leaves. The default is <code>none</code>; the choices are <code>lz4</code>, <code>zstd</code>, <code>snappy</code> and <code>gzip</code>.',
        'It works on the whole batch. Orders repeat the same field names and many of the same values, so together they shrink far better than one at a time. Here 8 KB of JSON becomes about 2.7 KB.',
        'The broker stores the batch as it arrived and consumers decompress it. Less network, less disk, some CPU at both ends.',
      ],
      callout: { kind: 'tip', text: 'Fuller batches compress better: one more reason to let them fill. <code>lz4</code> and <code>snappy</code> are light on CPU; <code>zstd</code> and <code>gzip</code> squeeze harder and cost more.' },
      changes: ['+ compression.type = lz4', '~ A batch of 4 orders: 8 KB → about 2.7 KB', '~ Network 3.2 → 1.1 MB/s'],
      metrics: { rate: 1600, reqs: 400, wire: 1.1, ack: 7, buf: '< 1 MB' },
      scene: scene(
        full_path(batch(0, 4, 'batch for P0 · 8 KB → 2.7 KB', { marks: [mark(4, '5 ms: sent', 'amber', 'bottom'), full] }), batch(1, 3, 'batch for P1 · lz4', { marks: [full] }), [36, 34], {
          cfg: config(['  batch.size = 16384', '  linger.ms = 5', '> compression.type = lz4', '+ 8 KB batch → about 2.7 KB sent']),
        }),
        { send: send(), ...path },
        [fill(1.6), ...ship(0.8)],
      ),
    },
    {
      short: 'Trade-off',
      chapter: 'tradeoff',
      title: 'Throughput or latency: pick one to favour',
      body: [
        'Every setting so far trades waiting for efficiency. The same 1,600 orders a second, three ways:',
        '<table><tr><th>linger.ms</th> <th>records / request</th> <th>requests / s</th> <th>ack within</th></tr> <tr><td>0</td> <td>1–2</td> <td>up to 1,600</td> <td>2 ms</td></tr> <tr><td>5</td> <td>4</td> <td>400</td> <td>7 ms</td></tr> <tr><td>10</td> <td>8</td> <td>200</td> <td>12 ms</td></tr></table>',
        'A pipeline that feeds a dashboard can wait longer still: raise <code>linger.ms</code> and <code>batch.size</code> together and requests get rarer. A service that answers a customer wants its ack now.',
      ],
      callout: { kind: 'insight', text: 'Decide what this producer is for, then set <code>linger.ms</code> and <code>batch.size</code> to match. Kafka 4.0 raised the default linger from 0 to 5 ms because fuller batches usually make up for the wait.' },
      changes: ['~ linger.ms 5 → 10', '~ Batches leave with 8 records instead of 4', '~ Requests 400 → 200 per second; acks up to 12 ms'],
      metrics: { rate: 1600, reqs: 200, wire: 1, ack: 12, buf: '< 1 MB' },
      scene: scene(
        full_path(batch(0, 8, 'batch for P0 · 16 KB → 5 KB', { marks: [mark(8, '10 ms', 'amber', 'bottom')] }), batch(1, 6, 'batch for P1 · lz4', { marks: [full] }), [44, 42], {
          cfg: config(['  batch.size = 16384', '> linger.ms = 10', '  compression.type = lz4', '# fewer, fuller, later']),
        }),
        { send: send(), ...path },
        [fill(1.6), ...ship(0.5)],
      ),
    },
    {
      short: 'Slow broker',
      chapter: 'problem',
      title: 'A broker slows down and the buffer fills',
      body: [
        'The sale peaks again at 4,000 orders a second. Then Broker 2’s disk starts to struggle, and its answers take 200 ms where they took 2.',
        'Checkout does not notice. <code>send()</code> still returns at once, and batches for P1 pile up in the accumulator faster than the sender can get them out. Memory in use climbs to 31 of the 32 MB.',
        'A buffer with no limit would end with Checkout running out of memory.',
      ],
      callout: { kind: 'warn', text: 'The futures of all those queued orders are still pending. Nothing has been lost, and nothing has been confirmed.' },
      changes: ['~ Traffic back to 4,000 orders/s, linger.ms back to 5', '~ Broker 2 answers in 200 ms, not 2', '~ Batches for P1 queue up: 31 of 32 MB used'],
      metrics: { rate: 4000, reqs: 275, wire: 1.4, ack: { v: 'seconds', tone: 'bad' }, buf: { v: '31 MB', tone: 'warn' } },
      scene: scene(
        full_path(
          batch(0, 5, null, { marks: [full] }),
          batch(1, 8, 'batches for P1 · queue growing', { cells: { '0-7': 'hot' }, marks: [full] }),
          [52, 44, { tone: 'amber', sub: 'slow disk' }],
          {},
          ['31 of 32 MB', 'amber'],
        ),
        { send: send(), ...path, s1: link('sender', 'p1', { fromShift: 8, style: 'dashed', tone: 'amber' }) },
        [fill(3), { path: ['b0s', 's0'], kind: 'batch', bounce: true, rate: 1 }, { path: ['b1s', 's1'], kind: 'batch', bounce: true, rate: 0.3, speed: 60 }],
      ),
    },
    {
      short: 'Back-pressure',
      chapter: 'solution',
      title: 'A full buffer makes send() wait',
      body: [
        'When the 32 MB are used up, <code>send()</code> stops returning at once. It blocks until the sender has freed some space, for at most <code>max.block.ms</code>: 60 seconds by default. If there is still no room, it gives up on that record: its future fails with a <code>TimeoutException</code>, and so does its callback.',
        'This is <span class="term">back-pressure</span>: the slowdown is handed back to the caller where it can be seen, not hidden in memory. Checkout now produces only as fast as the brokers take the data.',
      ],
      callout: { kind: 'warn', text: 'The memory is shared by all partitions. One slow broker can block <code>send()</code> for records that are headed to healthy brokers too.' },
      changes: ['~ Buffer 31 → 32 MB: full', '~ send() blocks, for up to 60 s', '~ Checkout drops to the pace Broker 2 allows'],
      metrics: { rate: { v: 400, tone: 'bad' }, reqs: 225, wire: 0.3, ack: { v: 'seconds', tone: 'bad' }, buf: { v: '32 MB', tone: 'bad' } },
      scene: scene(
        {
          ...full_path(
            batch(0, 1, null, { marks: [full] }),
            batch(1, 8, 'batches for P1 · queue full', { cells: { '0-7': 'hot' }, marks: [full] }),
            [54, 45, { tone: 'amber', sub: 'slow disk' }],
            {
              cfg: panel(410, 64, 'When the buffer is full', ['> buffer.memory = 33554432', '# 32 MB, for all partitions', '> max.block.ms = 60000', '! after 60 s: TimeoutException'], { w: 262 }),
            },
            ['32 of 32 MB', 'red'],
          ),
          app: app({ state: 'hot', sub: 'send() blocked' }),
        },
        { send: send({ style: 'dashed', tone: 'red', label: 'waiting' }), ...path, s1: link('sender', 'p1', { fromShift: 8, style: 'dashed', tone: 'amber' }) },
        [fill(0.4), { path: ['b0s', 's0'], kind: 'batch', bounce: true, rate: 0.3 }, { path: ['b1s', 's1'], kind: 'batch', bounce: true, rate: 0.3, speed: 60 }],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap',
      body: [
        `<ul class="takeaways">
          <li><code>send()</code> is asynchronous: it serializes the record, picks a partition, appends the record to a batch in memory and returns a future.</li>
          <li>The <b>record accumulator</b> keeps one open batch per partition. A background <b>sender</b> thread ships ready batches to each partition’s leader.</li>
          <li>A batch leaves when it is full (<code>batch.size</code>, 16 KB) or has waited <code>linger.ms</code> (5 ms), whichever comes first.</li>
          <li><code>compression.type</code> compresses whole batches: fewer bytes on the network and on disk, for some CPU.</li>
          <li>Fuller batches and a longer linger buy throughput and cost latency.</li>
          <li><code>buffer.memory</code> (32 MB) bounds what may wait. When it is full, <code>send()</code> blocks for up to <code>max.block.ms</code> (60 s), then fails the record with a <code>TimeoutException</code>.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Keys & Partitioning</b>. The partitioner picked P0 or P1 without saying how. The record’s key decides.' },
      metrics: { rate: 4000, reqs: 500, wire: 2.5, ack: 6, buf: '< 1 MB' },
      scene: scene(
        full_path(batch(0, 6, null, { marks: [full] }), batch(1, 4, null, { marks: [full] }), [62, 53], {
          cfg: config(['  batch.size = 16384', '  linger.ms = 5', '  compression.type = lz4', '  buffer.memory = 33554432']),
        }),
        { send: send(), ...path },
        [fill(), ...ship(1)],
      ),
    },
  ],
};
