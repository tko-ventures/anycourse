import { box, log, zone, panel, note, link, tag, mark, scene } from '../../../engine/kit.js';

// The cast: Checkout on the left, the topic `orders` in the middle (one log at first,
// then a zone of partitions in fixed rows), Billing on the right, one copy per row.
// The letter on a record is the customer it belongs to.
const ROW = [95, 165, 235, 305];
const checkout = box(80, 165, 'Checkout', { icon: 'cart', tone: 'orange', sub: 'producer' });
const topic = (n = 3) => zone(390, n === 4 ? 192 : 157, 324, n === 4 ? 312 : 242, 'orders', { tone: 'slate', sub: `topic · ${n} partitions` });

/** Partition `i`, showing the records `keys` from offset `from` on. */
const part = (i, from, keys, o = {}) => log(400, ROW[i], `P${i}`, { slots: 8, from, to: from + keys.length, keys, ...o });
/** The topic while it is still a single log. */
const single = (from, keys, o = {}) => log(400, 165, 'orders', { slots: 8, from, to: from + keys.length, keys, ...o });

const billing = (o = {}) => box(705, 165, 'Billing', { icon: 'card', tone: 'green', sub: 'consumer', ...o });
const copy = (i, o = {}) => box(705, ROW[i], `Billing ${i + 1}`, { icon: 'card', tone: 'green', ...o });
const copies = (n, o = {}) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`b${i + 1}`, copy(i, o)]));
const pos = (at, i) => mark(at, i == null ? 'billing' : `billing ${i + 1}`, 'green');

// Links: w0…w3 into the partitions, r0…r3 out to their readers.
// (P3 starts at offset 0, so it has no “…” in front: `mid` lines its elbow up with the others.)
const write = (n) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`w${i}`, link('checkout', `p${i}`, i === 3 ? { mid: 0.44 } : {})]));
const toOne = (n) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`r${i}`, link(`p${i}`, 'b1', { tone: 'green' })]));
const toEach = (n) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`r${i}`, link(`p${i}`, `b${i + 1}`, { tone: 'green' })]));

// Flows. Records alternate over the write links; when `keys` is as long as a
// multiple of the links, each key keeps arriving at the same partition.
const produce = (n, keys, rate) => ({ paths: Array.from({ length: n }, (_, i) => [`w${i}`]), keys, rate });
const consume = (i, keys, rate = 1.1) => ({ path: [`r${i}`], keys, rate });
const SPREAD = ['B', 'C', 'D', 'E', 'F']; // no key: any customer, any partition
const BY_KEY = ['A', 'C', 'B', 'E', 'D', 'F']; // hash(key) % 3: A, E → P0 · C, D → P1 · B, F → P2
const BY_KEY_4 = ['C', 'E', 'B', 'A', 'F', 'E', 'B', 'D']; // hash(key) % 4: C, F → P0 · E → P1 · B → P2 · A, D → P3
const keyed = [consume(0, ['A', 'E']), consume(1, ['C', 'D']), consume(2, ['B', 'F'])];

export default {
  id: 'topics-partitions',
  title: 'Topics & Partitions',
  summary: 'A topic is split into partitions. That is how Kafka scales, and why ordering is per key.',
  minutes: 10,
  level: 'beginner',
  metrics: [
    { key: 'parts', label: 'Partitions' },
    { key: 'in', label: 'Orders in', unit: '/s' },
    { key: 'out', label: 'Billing handles', unit: '/s', better: 'higher' },
    { key: 'lag', label: 'Billing lag', better: 'lower' },
    { key: 'order', label: 'Order per customer' },
  ],
  legend: ['record'],
  goals: [
    { text: 'What a topic is, and why one log is not enough', step: 2 },
    { text: 'Partitions: separate logs, each with its own offsets', step: 3 },
    { text: 'Why the partition is the unit of parallelism', step: 4 },
    { text: 'How a record’s key chooses its partition', step: 6 },
    { text: 'Why ordering holds inside a partition only', step: 7 },
    { text: 'What changing the partition count does to keys', step: 8 },
  ],
  quiz: [
    {
      q: '<code>orders</code> has 3 partitions and three Billing copies, and lag is growing. The shop starts a fourth and a fifth copy. What changes?',
      options: ['Nothing: three partitions keep at most three copies busy', 'Billing now handles 5,000 orders a second', 'Two partitions are each shared by two copies'],
      answer: 0,
      why: 'A partition is read by one copy at a time, so the extra copies get nothing to read. To go faster, the topic needs more partitions.',
    },
    {
      q: 'Customer A’s events “placed” and “cancelled” must be processed in that order. What makes sure of it?',
      options: ['Having a single Billing copy read all partitions', 'Sending the two records at least a second apart', 'Giving both records the same key: the customer id'],
      answer: 2,
      why: 'The same key always goes to the same partition, and a partition is read in order. A single reader does not help: records in different partitions reach it in no fixed order.',
    },
    {
      q: 'Analytics reads all three partitions. Customer B ordered a moment before customer A, and their records are in different partitions. Which does Analytics see first?',
      options: ['B: Kafka merges partitions by timestamp', 'Either: order holds only inside a partition', 'A or B, whichever has the lower partition number'],
      answer: 1,
      why: 'Each partition arrives in its own order, but how partitions interleave is not fixed. An order over the whole topic needs a topic with one partition.',
    },
    {
      q: '<code>orders</code> grows from 3 to 4 partitions. What happens to the records of customer A?',
      options: ['Kafka moves the old ones so that A is in one partition again', 'The old ones stay put; new ones may land in another partition', 'Nothing: a key keeps its partition for the life of the topic'],
      answer: 1,
      why: 'Kafka never moves existing records. But <code>hash(key) % 4</code> gives most keys a different partition than <code>% 3</code> did, so A’s history is split in two.',
    },
  ],
  steps: [
    {
      short: 'Topic',
      chapter: 'setup',
      title: 'A topic is a named log',
      body: [
        'The shop’s log of orders has a name: <code>orders</code>. In Kafka a named log is a <span class="term">topic</span>. Producers write to a topic by name and consumers read from it by name. Kafka holds as many topics as you like: <code>orders</code>, <code>payments</code>, <code>clicks</code>.',
        'Each record here is one order event. The letter is the customer it belongs to.',
      ],
      callout: { kind: 'tip', text: 'Topics are how data is organised in Kafka: usually one topic per kind of event.' },
      metrics: { parts: 1, in: 300, out: 300, lag: 0, order: null },
      scene: scene(
        { checkout, p0: single(0, 'BCEDCF', { marks: [pos(6)] }), b1: billing() },
        { ...write(1), ...toOne(1) },
        [produce(1, SPREAD, 0.8), consume(0, SPREAD, 0.8)],
      ),
    },
    {
      short: 'One log',
      chapter: 'problem',
      title: 'One log has a ceiling',
      body: [
        'Sale day: 3,000 orders a second. Billing can charge 1,000 a second, and one log is read in order by one Billing. Its <span class="term">lag</span>, the distance from its position to the end of the log, keeps growing.',
        'A second Billing on the same log would not help. It would read the same records and charge every card twice.',
        'And the log is a file on one machine: it cannot outgrow that machine’s disk or its write speed.',
      ],
      callout: { kind: 'warn', text: 'One log means one machine and one reader in order. Both are hard limits.' },
      changes: ['~ Orders in 300 → 3000 /s', '~ Billing is 2000 /s short: lag grows', '+ The whole log sits on one machine'],
      metrics: { parts: 1, in: 3000, out: { v: 1000, tone: 'bad' }, lag: { v: 'growing', tone: 'bad' }, order: null },
      scene: scene(
        {
          checkout,
          p0: single(14, 'CFBEDCBF', { marks: [pos(15)] }),
          b1: billing({ state: 'hot', load: 1, tags: [tag('max 1000 /s', 'red')] }),
          machine: box(400, 275, 'One machine', { icon: 'disk', tone: 'amber', sub: 'holds the whole log' }),
        },
        { ...write(1), ...toOne(1) },
        [produce(1, SPREAD, 3.4), consume(0, SPREAD, 1.1)],
      ),
    },
    {
      short: 'Partitions',
      chapter: 'solution',
      title: 'Split the topic into partitions',
      body: [
        'Kafka’s answer: a topic is not one log but several. Each is a <span class="term">partition</span>: a log of its own, with its own offsets starting at 0. <code>orders</code> now has three: <code>orders-0</code>, <code>orders-1</code>, <code>orders-2</code>.',
        'Checkout’s records have no key yet, so the producer spreads them over the partitions. A record’s address is now topic, partition <em>and</em> offset.',
        'One Billing still reads all three, at 1,000 a second.',
      ],
      callout: { kind: 'tip', text: 'Partitions are separate logs, so they can be written at the same time and kept on different machines. That is the next lesson.' },
      changes: ['+ orders is now 3 partitions: P0, P1, P2', '~ Each has its own offsets, from 0', '~ One Billing reads all three: still slow'],
      metrics: { parts: 3, in: 3000, out: 1000, lag: { v: 'growing', tone: 'bad' }, order: null },
      scene: scene(
        {
          checkout,
          topic: topic(),
          p0: part(0, 0, 'CEBD', { marks: [pos(1)] }),
          p1: part(1, 0, 'BDC', { marks: [pos(0)] }),
          p2: part(2, 0, 'ECFB', { marks: [pos(1)] }),
          b1: billing({ state: 'hot', load: 1, tags: [tag('still 1000 /s', 'red')] }),
        },
        { ...write(3), ...toOne(3) },
        [produce(3, SPREAD, 3.4), { paths: [['r0'], ['r1'], ['r2']], keys: SPREAD, rate: 1.1 }],
      ),
    },
    {
      short: 'Parallel',
      chapter: 'solution',
      title: 'One reader per partition',
      body: [
        'Now the work can be shared. Run three copies of Billing and give each one partition. Every record is still read by exactly one of them, and together they handle 3,000 a second. The lag is gone.',
        'That makes the partition the <span class="term">unit of parallelism</span>: three partitions, at most three Billing copies working at once. A fourth would have nothing to read.',
      ],
      callout: { kind: 'tip', text: 'Kafka hands the partitions out to the copies for you. How it does that is a later lesson: <em>Consumer Groups</em>.' },
      changes: ['+ Billing 2 and Billing 3', '~ One partition each: 3 × 1000 /s', '~ Lag → 0'],
      metrics: { parts: 3, in: 3000, out: { v: 3000, tone: 'good' }, lag: { v: 0, tone: 'good' }, order: null },
      scene: scene(
        {
          checkout,
          topic: topic(),
          p0: part(0, 0, 'CEBD', { marks: [pos(4, 0)] }),
          p1: part(1, 0, 'BDC', { marks: [pos(3, 1)] }),
          p2: part(2, 0, 'ECFB', { marks: [pos(4, 2)] }),
          ...copies(3),
        },
        { ...write(3), ...toEach(3) },
        [produce(3, SPREAD, 3.4), consume(0, SPREAD), consume(1, SPREAD), consume(2, SPREAD)],
      ),
    },
    {
      short: 'Scattered',
      chapter: 'problem',
      title: 'Customer A’s events are scattered',
      body: [
        'Customer A places an order, pays, then cancels. Three records, and with no key they landed in three partitions.',
        'Each Billing reads at its own speed. Billing 2 is already past <em>cancelled</em>. Billing 3 is about to read <em>paid</em>. Billing 1 has not reached <em>placed</em>. The cancellation was processed before the order existed.',
      ],
      callout: { kind: 'warn', text: 'Each partition is in order. Between partitions Kafka promises nothing about order.' },
      changes: ['+ A’s three events: P0@4, P2@4, P1@3', '~ Billing 2 has read “cancelled” first'],
      metrics: { parts: 3, in: 3000, out: 3000, lag: 4, order: { v: 'broken', tone: 'bad' } },
      scene: scene(
        {
          checkout,
          topic: topic(),
          p0: part(0, 0, 'CEBDAF', { cells: { 4: 'hot' }, marks: [pos(3, 0)] }),
          p1: part(1, 0, 'BDCAEC', { cells: { 3: 'hot' }, marks: [pos(6, 1)] }),
          p2: part(2, 0, 'ECFBA', { cells: { 4: 'hot' }, marks: [pos(4, 2)] }),
          ...copies(3),
          story: panel(390, 400, 'Customer A, in the order it happened', ['placed     → P0 @ 4', 'paid       → P2 @ 4', 'cancelled  → P1 @ 3', '! Billing 2 reads “cancelled” first']),
        },
        { ...write(3), ...toEach(3) },
        [produce(3, ['A', 'C', 'E', 'B', 'A', 'D', 'F'], 2.4), consume(0, ['D', 'A', 'F'], 0.6), consume(1, ['A', 'E', 'C']), consume(2, ['B', 'A'])],
      ),
    },
    {
      short: 'Keys',
      chapter: 'solution',
      title: 'The key picks the partition',
      body: [
        'Checkout now sets each record’s <span class="term">key</span> to the customer id. The producer hashes the key and takes the remainder: <code>hash(key) % 3</code>. The same key always gives the same partition.',
        'Every event of customer A now lands in P0, in the order it was written, and one Billing reads them in that order.',
      ],
      callout: { kind: 'tip', text: 'Pick as key the thing whose events must stay in order: a customer, an order, an account. What to do when one key has far more traffic than the rest comes later, in <em>Keys & Partitioning</em>.' },
      changes: ['+ Record key = customer id', '~ A, E → P0 · C, D → P1 · B, F → P2', '~ A’s events: one partition, in order'],
      metrics: { parts: 3, in: 3000, out: 3000, lag: 0, order: { v: 'kept', tone: 'good' } },
      scene: scene(
        {
          checkout,
          topic: topic(),
          p0: part(0, 6, 'AEAA', { cells: { 6: 'hot', 8: 'hot', 9: 'hot' }, marks: [pos(10, 0)] }),
          p1: part(1, 6, 'CDC', { marks: [pos(9, 1)] }),
          p2: part(2, 5, 'BFBB', { marks: [pos(9, 2)] }),
          ...copies(3),
          rule: panel(390, 400, 'Producer: which partition?', ['> partition = hash(key) % 3', 'A, E  →  P0', 'C, D  →  P1', 'B, F  →  P2']),
        },
        { ...write(3), ...toEach(3) },
        [produce(3, BY_KEY, 2.4), ...keyed],
      ),
    },
    {
      short: 'Order',
      chapter: 'tradeoff',
      title: 'Ordered per partition, not per topic',
      body: [
        'Analytics wants every order, so it reads all three partitions. Records arrive a few from one partition, then a few from another.',
        'Within a partition the order holds: A’s events still come in sequence. How the partitions interleave is not fixed. B may have ordered before A and still show up after.',
      ],
      callout: { kind: 'insight', text: 'Kafka’s ordering guarantee is per partition. A total order over a whole topic needs a topic with one partition, and that partition’s limits.' },
      changes: ['+ Analytics reads P0, P1 and P2', '+ The sequence in which it received them'],
      metrics: { parts: 3, in: 3000, out: 3000, lag: 0, order: 'kept' },
      scene: scene(
        {
          checkout,
          topic: topic(),
          p0: part(0, 6, 'AEAAE', { marks: [pos(11, 0)] }),
          p1: part(1, 6, 'CDCD', { marks: [pos(10, 1)] }),
          p2: part(2, 5, 'BFBBF', { marks: [pos(10, 2)] }),
          ...copies(3),
          read: log(447, 420, 'Analytics reads', { offsets: false, slots: 10, to: 10, keys: 'AECDBFBAAC' }),
          analytics: box(705, 420, 'Analytics', { icon: 'chart', tone: 'violet', sub: 'consumer' }),
          rule: note(447, 462, 'each partition in order · no order between partitions'),
        },
        { ...write(3), ...toEach(3), ta: link('topic', 'read', { tone: 'violet', fromShift: 57, label: 'all three' }), ra: link('read', 'analytics', { tone: 'violet' }) },
        [produce(3, BY_KEY, 2.4), ...keyed, { path: ['ta', 'ra'], keys: ['A', 'E', 'C', 'D', 'B', 'F', 'B', 'A', 'A', 'C'], rate: 1.4 }],
      ),
    },
    {
      short: 'Resize',
      chapter: 'problem',
      title: 'Adding a partition moves the keys',
      body: [
        'The next sale needs a fourth Billing, so the shop raises <code>orders</code> to four partitions. Existing records stay where they are. But the formula is now <code>hash(key) % 4</code>, and most keys get a different answer.',
        'Customer A’s old events are in P0. The new ones go to P3, which another Billing reads. Until the old ones are all processed, A’s events can be handled out of order again.',
      ],
      callout: { kind: 'warn', text: 'The count can go up, never down. To get fewer partitions you create a new topic and copy the data over.' },
      changes: ['+ P3 and Billing 4, for 4000 orders /s', '~ hash(key) % 3 → % 4: A now maps to P3', '~ A’s history is split over P0 and P3'],
      metrics: { parts: 4, in: 4000, out: 4000, lag: 0, order: { v: 'broken', tone: 'bad' } },
      scene: scene(
        {
          checkout,
          topic: topic(4),
          p0: part(0, 7, 'EAAECF', { cells: { 8: 'hot', 9: 'hot' }, marks: [pos(13, 0)] }),
          p1: part(1, 6, 'CDCDE', { marks: [pos(11, 1)] }),
          p2: part(2, 6, 'FBBFB', { marks: [pos(11, 2)] }),
          p3: part(3, 0, 'ADA', { cells: { 0: 'hot', 2: 'hot' }, marks: [pos(3, 3)] }),
          ...copies(4),
          remap: panel(390, 432, 'Where each key goes', ['# key   % 3      % 4', '! A     P0   →   P3', 'B     P2   →   P2', 'C     P1   →   P0', 'E     P0   →   P1']),
        },
        { ...write(4), ...toEach(4) },
        [produce(4, BY_KEY_4, 3), consume(0, ['C', 'F']), consume(1, ['E']), consume(2, ['B']), consume(3, ['A', 'D'])],
      ),
    },
    {
      short: 'How many',
      chapter: 'technique',
      title: 'Choose the count up front',
      body: [
        'So choose the count before the topic holds data. Take the peak you expect in a year or two, divide by what one consumer handles, and add room. For 6,000 a second at 1,000 each that is 6, and the shop creates its next topic with 12.',
        'More is not free. Every partition means more files and more bookkeeping for Kafka, so thousands of nearly empty ones cost you too.',
      ],
      callout: { kind: 'tip', text: 'Unless told otherwise, Kafka creates a topic with one partition (<code>num.partitions</code> = 1). Set the count yourself for every topic that matters.' },
      changes: ['~ A’s new events now all land in P3', '+ A sizing rule for the next topic'],
      metrics: { parts: 4, in: 4000, out: 4000, lag: 0, order: { v: 'kept', tone: 'good' } },
      scene: scene(
        {
          checkout,
          topic: topic(4),
          p0: part(0, 9, 'AECFCF', { marks: [pos(15, 0)] }),
          p1: part(1, 7, 'DCDEE', { marks: [pos(12, 1)] }),
          p2: part(2, 7, 'BBFBB', { marks: [pos(12, 2)] }),
          p3: part(3, 0, 'ADAAD', { marks: [pos(5, 3)] }),
          ...copies(4),
          sizing: panel(390, 425, 'Sizing the next topic', ['peak expected    6000 /s', 'one consumer     1000 /s', '> partitions needed    6', '+ create it with      12']),
        },
        { ...write(4), ...toEach(4) },
        [produce(4, BY_KEY_4, 3), consume(0, ['C', 'F']), consume(1, ['E']), consume(2, ['B']), consume(3, ['A', 'D'])],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap',
      body: [
        `<ul class="takeaways">
          <li>A <b>topic</b> is a named log, split into <b>partitions</b>: separate logs, each with its own offsets.</li>
          <li>The partition is the <b>unit of parallelism</b>: one reader per partition, and partitions can sit on different machines.</li>
          <li>The record <b>key</b> picks the partition: <code>hash(key) % partitions</code>. Same key, same partition.</li>
          <li>Order is guaranteed <b>within a partition</b>, never across a topic.</li>
          <li>The count can only <b>grow</b>, and growing it remaps keys. Choose it with room to spare.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Brokers & Clusters</b>. Where partitions actually live, and what happens when a machine dies.' },
      metrics: { parts: 4, in: 4000, out: 4000, lag: 0, order: 'kept' },
      scene: scene(
        {
          checkout,
          topic: topic(4),
          p0: part(0, 10, 'ECFCFC', { marks: [pos(16, 0)] }),
          p1: part(1, 8, 'CDEEE', { marks: [pos(13, 1)] }),
          p2: part(2, 8, 'BFBBB', { marks: [pos(13, 2)] }),
          p3: part(3, 0, 'ADAADA', { marks: [pos(6, 3)] }),
          ...copies(4),
        },
        { ...write(4), ...toEach(4) },
        [produce(4, BY_KEY_4, 3), consume(0, ['C', 'F']), consume(1, ['E']), consume(2, ['B']), consume(3, ['A', 'D'])],
      ),
    },
  ],
};
