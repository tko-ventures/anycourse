import { box, log, zone, panel, note, link, tag, mark, scene } from '../../../engine/kit.js';

// Cast: Checkout → Partitioner → orders topic (3 or 4 partitions) → Billing copies.
const ROW3 = [105, 198, 291];
const ROW4 = [100, 170, 240, 310];

const checkout = (o = {}) => box(68, 198, 'Checkout', { icon: 'cart', tone: 'orange', sub: 'producer', ...o });
const partBox = (sub, o = {}) => box(222, 198, 'Partitioner', { icon: 'split', tone: 'orange', sub, w: 132, ...o });
const topic = (n = 3) =>
  zone(468, n === 4 ? 195 : 198, 280, n === 4 ? 312 : 286, 'orders', {
    tone: 'slate',
    sub: `${n} partitions`,
  });

const part = (i, y, from, keys, o = {}) =>
  log(482, y, `P${i}`, { slots: 6, from, to: from + keys.length, keys, ...o });

const billing = (i, y, o = {}) => box(724, y, `Billing ${i + 1}`, { icon: 'card', tone: 'green', ...o });
const billings = (rows, extra = {}) =>
  Object.fromEntries(rows.map((y, i) => [`b${i + 1}`, billing(i, y, extra[i] ?? {})]));

const cp = link('checkout', 'part');
const writeLinks = (n, opts = {}) =>
  Object.fromEntries(Array.from({ length: n }, (_, i) => [`w${i}`, link('part', `p${i}`, { mid: 0.42, ...(opts[i] ?? {}) })]));
const readLinks = (n, opts = {}) =>
  Object.fromEntries(Array.from({ length: n }, (_, i) => [`r${i}`, link(`p${i}`, `b${i + 1}`, { tone: 'green', ...(opts[i] ?? {}) })]));

export default {
  id: 'keys-partitioning',
  title: 'Keys & Partitioning',
  summary: 'How the partitioner picks a partition: sticky batches, murmur2 hashing, hot keys, and resizing.',
  minutes: 10,
  level: 'beginner',
  metrics: [
    { key: 'parts', label: 'Partitions' },
    { key: 'batch', label: 'Avg batch', unit: 'msgs', better: 'higher' },
    { key: 'order', label: 'Per-key order' },
    { key: 'busiest', label: 'Busiest part.', unit: '%', better: 'lower' },
  ],
  legend: ['record', ['batch', 'batch of records'], 'ack'],
  goals: [
    { text: 'How the sticky partitioner batches keyless records', step: 1 },
    { text: 'Why keyless writes scatter one customer’s events', step: 2 },
    { text: 'How murmur2(key) % partitions keeps a key in one partition', step: 3 },
    { text: 'What causes hot-key skew, and three ways to deal with it', step: 5 },
    { text: 'Why growing partitions remaps existing keys', step: 8 },
  ],
  quiz: [
    {
      q: 'Sale day: Checkout sends thousands of 2 KB orders a second with no key, to a topic with three partitions. How are they spread?',
      options: ['Round robin: one each to P0, P1, P2, P0… in turn', 'In runs of full batches, one partition at a time', 'Each to the partition that holds the fewest records'],
      answer: 1,
      why: 'The sticky partitioner keeps writing to one partition until at least one <code>batch.size</code> has gone there, then switches. Batches leave full, and the load evens out over time.',
    },
    {
      q: 'Two Checkout instances both send events of customer A with <code>key = customerId</code>. Why do all of A’s events end up in one partition?',
      options: ['Each instance computes the same hash of the key', 'The instances ask the broker where A was written last', 'The broker moves records with the same key together'],
      answer: 0,
      why: 'The partition is <code>murmur2(key) % partitions</code>, computed inside each producer. Same bytes, same number, same partition, with no coordination. Brokers never move a record to another partition.',
    },
    {
      q: 'Customer A places 75% of all orders and P0 is overloaded. Someone proposes going from 3 to 12 partitions, still keyed by customer. What happens to A’s load?',
      options: ['It spreads over four of the twelve partitions', 'It shrinks, because every partition now holds fewer keys', 'It stays on one partition: one key maps to one partition'],
      answer: 2,
      why: 'Hashing spreads <em>keys</em>, not traffic. All records with key A still give the same number. Only a different key (order id, a salted key) or a custom partitioner changes where A’s load goes.',
    },
    {
      q: '<code>orders</code> is keyed by customer and grows from 3 to 4 partitions. What happens to customer A’s records?',
      options: ['Kafka moves A’s old records next to the new ones', 'Old ones stay put; new ones may land in another partition', 'Nothing: a key keeps its partition while the topic exists'],
      answer: 1,
      why: 'The formula becomes <code>% 4</code>, which gives most keys a new result. Records already written never move, so for a while A’s history sits in two partitions and its order is not guaranteed.',
    },
  ],
  steps: [
    {
      short: 'Sticky',
      chapter: 'setup',
      title: 'Without a key, the producer sticks to one partition',
      body: [
        'In <em>The Producer Path</em> the partitioner picked a partition without saying how. Start with the simple case: Checkout sends orders with no key (<code>key = null</code>).',
        'Dealing them out one record at a time would keep a batch open for every partition, and each would leave half empty. So the producer uses a <span class="term">sticky partitioner</span>: every keyless record goes to the same partition until at least one <code>batch.size</code> (16 KB) has gone there. Then it moves on to another partition.',
        'At sale-day traffic the batches leave full, eight 2 KB orders each, and over time each of the three partitions gets about a third.',
      ],
      callout: { kind: 'tip', text: 'Keyless writes suit events that do not depend on each other, such as clicks or sensor readings. Nothing has to stay in order, so efficient batching can win.' },
      metrics: { parts: 3, batch: 8, order: 'none', busiest: 34 },
      scene: scene(
        {
          checkout: checkout({ sub: 'key = null' }),
          part: partBox('sticky'),
          topic: topic(3),
          p0: part(0, ROW3[0], 0, '····', { tone: 'blue' }),
          p1: part(1, ROW3[1], 0, '····', { tone: 'blue' }),
          p2: part(2, ROW3[2], 0, '····', { tone: 'blue' }),
          ...billings(ROW3),
          info: panel(468, 424, 'Sticky partitioner (key = null)', ['> 16 KB or more to P0, then switch', '  16 KB or more to P1, then switch…', '# full batches, about a third each']),
        },
        { cp, ...writeLinks(3), ...readLinks(3) },
        [
          { path: ['cp'], rate: 2 },
          { paths: [['w0'], ['w1'], ['w2']], kind: 'batch', bounce: true, rate: 0.9 },
          { paths: [['r0'], ['r1'], ['r2']], rate: 1.5 },
        ],
      ),
    },
    {
      short: 'Out of order',
      chapter: 'problem',
      title: 'Keyless batches break customer order',
      body: [
        'Now follow customer A: she places an order (<code>A1</code>), pays (<code>A2</code>) and cancels (<code>A3</code>). The key is still <code>null</code>, so each event goes to whichever partition the sticky partitioner is filling at that moment.',
        '<code>A1</code> lands in P0, <code>A2</code> in P1 and <code>A3</code> in P2. Each partition is read by its own Billing instance, at its own pace. Billing 3 reads “cancelled” before Billing 1 has even seen “placed”.',
      ],
      callout: { kind: 'warn', text: 'Without a key, Kafka promises nothing about the order of one customer’s events. Order exists only inside a partition.' },
      changes: ['+ Customer A events A1, A2, A3 land in P0, P1, P2', '~ Billing 3 reads A3 before Billing 1 reads A1'],
      metrics: { parts: 3, batch: 8, order: { v: 'broken', tone: 'bad' }, busiest: 34 },
      scene: scene(
        {
          checkout: checkout({ sub: 'key = null' }),
          part: partBox('sticky'),
          topic: topic(3),
          p0: part(0, ROW3[0], 4, ['C', 'B', 'A1', 'D'], { cells: { 6: 'hot' }, marks: [mark(5, 'b1', 'green', 'bottom')] }),
          p1: part(1, ROW3[1], 4, ['D', 'A2', 'C', 'E'], { cells: { 5: 'hot' }, marks: [mark(7, 'b2', 'green', 'bottom')] }),
          p2: part(2, ROW3[2], 4, ['E', 'A3', 'B'], { cells: { 5: 'hot' }, marks: [mark(7, 'b3', 'green', 'bottom')] }),
          ...billings(ROW3, { 2: { tags: [tag('read A3 first!', 'red')] } }),
          info: panel(468, 424, 'Customer A with key = null', ['  A1 placed     → P0 @ 6', '  A2 paid       → P1 @ 5', '! A3 cancelled  → P2 @ 5 (read first)']),
        },
        { cp, ...writeLinks(3), ...readLinks(3) },
        [
          { path: ['cp'], keys: ['A', 'B', 'C'], rate: 1.6 },
          { paths: [['w0'], ['w1'], ['w2']], keys: ['A', 'C', 'B'], bounce: true, rate: 1.2 },
          { paths: [['r0'], ['r1'], ['r2']], keys: ['A', 'C', 'B'], rate: 1.2 },
        ],
      ),
    },
    {
      short: 'murmur2',
      chapter: 'solution',
      title: 'A key always hashes to the same partition',
      body: [
        'Checkout sets <code>key = customerId</code>. A record with a key is not sticky. The default partitioner runs the key’s bytes through <code>murmur2</code>, a <span class="term">hash</span> function that turns any bytes into a number, and takes <code>number % partitions</code>.',
        'The same bytes always give the same number. So A always lands in P0, C in P1 and B in P2, and all of A’s events sit in one partition in the order they were sent.',
      ],
      callout: { kind: 'insight', text: 'Two Checkout instances agree on A’s partition without talking to each other. One catch: clients not built on the Java library may use another hash by default (librdkafka uses CRC32). Producers in different languages must be configured to agree.' },
      changes: ['+ key = customerId (A…F)', '~ Partitioner computes murmur2(key) % 3', '~ A’s events A1, A2, A3 all land in P0 in order', '~ Avg batch 8 → 6: records now go to three open batches at once'],
      metrics: { parts: 3, batch: 6, order: { v: 'kept', tone: 'good' }, busiest: 35 },
      scene: scene(
        {
          checkout: checkout({ sub: 'key = A…F' }),
          part: partBox('murmur2 % 3'),
          topic: topic(3),
          p0: part(0, ROW3[0], 8, ['A1', 'E', 'A2', 'A3'], { cells: { 8: 'hot', 10: 'hot', 11: 'hot' } }),
          p1: part(1, ROW3[1], 8, ['C', 'D', 'C', 'D']),
          p2: part(2, ROW3[2], 7, ['B', 'F', 'B']),
          ...billings(ROW3),
          info: panel(468, 424, 'Default partitioner formula', ['> p = positive(murmur2(key)) % 3', '  A, E  →  P0', '  C, D  →  P1', '  B, F  →  P2']),
        },
        { cp, ...writeLinks(3), ...readLinks(3) },
        [
          { path: ['cp'], keys: ['A', 'C', 'B', 'E', 'D', 'F'], rate: 1.8 },
          { path: ['w0'], keys: ['A', 'E'], bounce: true, rate: 0.7 },
          { path: ['w1'], keys: ['C', 'D'], bounce: true, rate: 0.7 },
          { path: ['w2'], keys: ['B', 'F'], bounce: true, rate: 0.7 },
          { path: ['r0'], keys: ['A', 'E'], rate: 0.7 },
          { path: ['r1'], keys: ['C', 'D'], rate: 0.7 },
          { path: ['r2'], keys: ['B', 'F'], rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Hot key',
      chapter: 'problem',
      title: 'A hot key causes partition skew',
      body: [
        'One corporate account, customer A, now places 75% of the shop’s orders. Every record with <code>key = A</code> hashes to P0, so P0 takes three quarters of the traffic while P1 and P2 are nearly idle.',
        'A is a <span class="term">hot key</span>: one key with far more traffic than the rest. The uneven load it causes is called <span class="term">partition skew</span>. Billing 1 runs at 96% and will soon fall behind. More partitions would not help: one key always maps to one partition.',
      ],
      callout: { kind: 'warn', text: 'Hashing spreads keys evenly, not traffic. One dominant key undoes the parallelism that partitions were meant to give.' },
      changes: ['~ Customer A surges to 75% of all orders', '~ P0 takes 75% of traffic; P1 and P2 sit near 12%', '~ Billing 1 saturates at 96% load'],
      metrics: { parts: 3, batch: 7, order: 'kept', busiest: { v: 75, tone: 'bad' } },
      scene: scene(
        {
          checkout: checkout({ sub: '75% key = A' }),
          part: partBox('murmur2 % 3'),
          topic: topic(3),
          p0: part(0, ROW3[0], 20, ['A', 'A', 'A', 'A', 'A', 'A'], { cells: { '20-25': 'hot' } }),
          p1: part(1, ROW3[1], 12, ['C', 'D']),
          p2: part(2, ROW3[2], 11, ['B', 'F']),
          ...billings(ROW3, {
            0: { state: 'hot', load: 0.96, tags: [tag('96% busy', 'red')] },
            1: { load: 0.16, tags: [tag('16% busy', 'slate')] },
            2: { load: 0.16, tags: [tag('16% busy', 'slate')] },
          }),
          info: panel(468, 424, 'Why adding partitions will not fix A', ['! murmur2(A) % 3    →  P0, every time', '! murmur2(A) % 100  →  still one partition']),
        },
        { cp, ...writeLinks(3), ...readLinks(3) },
        [
          { path: ['cp'], keys: ['A', 'A', 'A', 'C', 'A', 'B'], rate: 2.6 },
          { path: ['w0'], keys: ['A'], bounce: true, rate: 2.0 },
          { path: ['w1'], keys: ['C', 'D'], bounce: true, rate: 0.35 },
          { path: ['w2'], keys: ['B', 'F'], bounce: true, rate: 0.35 },
          { path: ['r0'], keys: ['A'], rate: 1.5 },
          { path: ['r1'], keys: ['C', 'D'], rate: 0.35 },
          { path: ['r2'], keys: ['B', 'F'], rate: 0.35 },
        ],
      ),
    },
    {
      short: 'Finer key',
      chapter: 'solution',
      title: 'Fix 1: a finer key, such as the order id',
      body: [
        'First ask what really has to stay in order. A’s order 1042 does not depend on A’s order 1043. Only the events of <em>one order</em> (placed, paid, shipped) must keep their sequence.',
        'So key by <code>orderId</code>, not <code>customerId</code>. A’s thousands of orders (<code>A1</code>, <code>A2</code>, <code>A3</code>…) are now thousands of different keys and spread over all three partitions. The events of each single order still share one partition.',
      ],
      callout: { kind: 'insight', text: 'Key by the smallest thing whose events must stay in order. What you give up: two different orders of the same customer are no longer ordered relative to each other.' },
      changes: ['~ Key changed: customerId → orderId (A1, A2, A3…)', '~ Busiest partition 75% → 34%', '~ Billing 1 load 96% → 43%'],
      metrics: { parts: 3, batch: 6, order: 'per order', busiest: { v: 34, tone: 'good' } },
      scene: scene(
        {
          checkout: checkout({ sub: 'key = orderId' }),
          part: partBox('murmur2 % 3'),
          topic: topic(3),
          p0: part(0, ROW3[0], 26, ['A1', 'E1', 'A4', 'A1']),
          p1: part(1, ROW3[1], 14, ['A2', 'C1', 'A2', 'D1']),
          p2: part(2, ROW3[2], 13, ['A3', 'B1', 'A3', 'F1']),
          ...billings(ROW3, { 0: { load: 0.43 }, 1: { load: 0.42 }, 2: { load: 0.42 } }),
          info: panel(468, 424, 'Order id distributes customer A', ['+ A1 (order 1042) → P0  (in order)', '+ A2 (order 1043) → P1  (in order)', '+ A3 (order 1044) → P2  (in order)']),
        },
        { cp, ...writeLinks(3), ...readLinks(3) },
        [
          { path: ['cp'], keys: ['A1', 'A2', 'A3', 'C1', 'B1'], rate: 2.2 },
          { path: ['w0'], keys: ['A1', 'E1'], bounce: true, rate: 0.8 },
          { path: ['w1'], keys: ['A2', 'C1'], bounce: true, rate: 0.8 },
          { path: ['w2'], keys: ['A3', 'B1'], bounce: true, rate: 0.8 },
          { path: ['r0'], keys: ['A1', 'E1'], rate: 0.8 },
          { path: ['r1'], keys: ['A2', 'C1'], rate: 0.8 },
          { path: ['r2'], keys: ['A3', 'B1'], rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Key salting',
      chapter: 'technique',
      title: 'Fix 2: salt the hot key',
      body: [
        'Sometimes the key has to stay the customer, for example because Billing keeps a running total per customer. Then use <span class="term">key salting</span>: add a small suffix from a fixed range to the hot key, so A is written as <code>A-0</code>, <code>A-1</code> or <code>A-2</code>. Those are three different keys with three different hashes.',
        'The skew is gone, at a price. A’s events are no longer in one partition, so they are no longer in order. And whoever reads them has to add the partial totals of A back together.',
      ],
      callout: { kind: 'tip', text: 'Hashing does not promise that three salts reach three partitions: with three of each, two salts share a partition 7 times in 9. Check where yours land. Salt only known hot keys, and keep the range small.' },
      changes: ['~ Hot key A is written as A-0, A-1 or A-2', '~ A’s traffic spreads over P0, P1 and P2', '~ A’s events are no longer in one ordered partition'],
      metrics: { parts: 3, batch: 6, order: { v: 'not for A', tone: 'warn' }, busiest: 34 },
      scene: scene(
        {
          checkout: checkout({ sub: 'key = A-0..2' }),
          part: partBox('murmur2 % 3'),
          topic: topic(3),
          p0: part(0, ROW3[0], 30, ['A0', 'E', 'A0', 'A0']),
          p1: part(1, ROW3[1], 18, ['A1', 'C', 'A1', 'D']),
          p2: part(2, ROW3[2], 17, ['A2', 'B', 'A2', 'F']),
          ...billings(ROW3),
          info: panel(468, 424, 'Key salting trade-off', ['+ A-0 → P0 · A-1 → P1 · A-2 → P2', '# consumer strips "-N" to merge A', '! A’s events are no longer in order']),
        },
        { cp, ...writeLinks(3), ...readLinks(3) },
        [
          { path: ['cp'], keys: ['A0', 'A1', 'A2', 'C'], rate: 2.0 },
          { path: ['w0'], keys: ['A0', 'E'], bounce: true, rate: 0.7 },
          { path: ['w1'], keys: ['A1', 'C'], bounce: true, rate: 0.7 },
          { path: ['w2'], keys: ['A2', 'B'], bounce: true, rate: 0.7 },
          { path: ['r0'], keys: ['A0', 'E'], rate: 0.7 },
          { path: ['r1'], keys: ['A1', 'C'], rate: 0.7 },
          { path: ['r2'], keys: ['A2', 'B'], rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Own partition',
      chapter: 'technique',
      title: 'Fix 3: give the hot key its own partition',
      body: [
        'The third option keeps A in one partition, in order, and moves everyone else out of the way. A <span class="term">custom partitioner</span> is a class of your own, named in <code>partitioner.class</code>, that replaces the default rule. This one sends A to P0 and hashes all other customers onto P1 and P2.',
        'It does not shrink A’s load: P0 still carries 75% of the traffic. But no other customer waits behind A, and Billing 1 can be sized for A alone. Every producer that writes to <code>orders</code> must use the same class, or one key ends up in two partitions.',
      ],
      callout: { kind: 'warn', text: 'A custom partitioner is code that every writer has to share and upgrade together. Reach for it last.' },
      changes: ['+ partitioner.class: A → P0, everyone else → P1 or P2', '~ A is in one partition again, in order', '~ P0 still carries A’s 75%, but nobody else waits behind it'],
      metrics: { parts: 3, batch: 7, order: { v: 'kept', tone: 'good' }, busiest: { v: 75, tone: 'warn' } },
      scene: scene(
        {
          checkout: checkout({ sub: 'key = A…F' }),
          part: partBox('custom class'),
          topic: topic(3),
          p0: part(0, ROW3[0], 34, ['A', 'A', 'A', 'A'], { sub: 'VIP' }),
          p1: part(1, ROW3[1], 22, ['C', 'D', 'C', 'E']),
          p2: part(2, ROW3[2], 21, ['B', 'F', 'B', 'F']),
          ...billings(ROW3, { 0: { load: 0.9, tags: [tag('A only', 'amber')] } }),
          info: panel(468, 424, 'Custom partitioner.class', ['> if (key == "A") return 0;', '> else return 1 + murmur2(key) % 2;', '! every producer must use this class']),
        },
        { cp, ...writeLinks(3), ...readLinks(3) },
        [
          { path: ['cp'], keys: ['A', 'C', 'B', 'E', 'D'], rate: 2.0 },
          { path: ['w0'], keys: ['A'], bounce: true, rate: 0.8 },
          { path: ['w1'], keys: ['C', 'D', 'E'], bounce: true, rate: 0.8 },
          { path: ['w2'], keys: ['B', 'F'], bounce: true, rate: 0.8 },
          { path: ['r0'], keys: ['A'], rate: 0.8 },
          { path: ['r1'], keys: ['C', 'D', 'E'], rate: 0.8 },
          { path: ['r2'], keys: ['B', 'F'], rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Resize trap',
      chapter: 'problem',
      title: 'Adding a partition moves keys',
      body: [
        'Back to the default partitioner, and to ordinary traffic with no hot key. The shop grows <code>orders</code> from 3 to 4 partitions. Records already written stay where they are: Kafka never moves a record to another partition.',
        'But the formula is now <code>murmur2(key) % 4</code>, and for about three keys in four that gives a different result. Customer A moves from P0 to P3. A’s old events sit in P0 and the new ones in P3, read by two different Billing instances. Until the old ones are processed, A’s order is not guaranteed.',
      ],
      callout: { kind: 'warn', text: 'You can add partitions to a topic but never take them away. And each time you add one, most keys go to a different partition from then on.' },
      changes: ['+ P3 and Billing 4 added (3 → 4 partitions)', '~ A: hash % 3 = 0  →  hash % 4 = 3', '~ A’s old records are in P0, its new ones in P3'],
      metrics: { parts: 4, batch: 5, order: { v: 'broken', tone: 'bad' }, busiest: 30 },
      scene: scene(
        {
          checkout: checkout({ sub: 'key = A…F' }),
          part: partBox('murmur2 % 4'),
          topic: topic(4),
          p0: part(0, ROW4[0], 38, ['A', 'E', 'C', 'F'], { cells: { 38: 'hot' } }),
          p1: part(1, ROW4[1], 26, ['D', 'E', 'E']),
          p2: part(2, ROW4[2], 25, ['B', 'B', 'B']),
          p3: part(3, ROW4[3], 0, ['A', 'D', 'A'], { cells: { 0: 'hot', 2: 'hot' } }),
          ...billings(ROW4),
          info: panel(468, 426, 'Hash shift: % 3  →  % 4', ['! A   P0  →  P3   (split!)', '  C   P1  →  P0', '  E   P0  →  P1']),
        },
        { cp, ...writeLinks(4, { 3: { mid: 0.48 } }), ...readLinks(4) },
        [
          { path: ['cp'], keys: ['C', 'E', 'B', 'A', 'F', 'D'], rate: 2.2 },
          { path: ['w0'], keys: ['C', 'F'], bounce: true, rate: 0.6 },
          { path: ['w1'], keys: ['E'], bounce: true, rate: 0.6 },
          { path: ['w2'], keys: ['B'], bounce: true, rate: 0.6 },
          { path: ['w3'], keys: ['A', 'D'], bounce: true, rate: 0.8 },
          { path: ['r0'], keys: ['C', 'F'], rate: 0.6 },
          { path: ['r1'], keys: ['E'], rate: 0.6 },
          { path: ['r2'], keys: ['B'], rate: 0.6 },
          { path: ['r3'], keys: ['A', 'D'], rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Plan count',
      chapter: 'tradeoff',
      title: 'Choose the partition count early, or migrate',
      body: [
        'For a keyed topic where order matters, pick a partition count that covers the growth you can foresee, a couple of years’ worth. Then you never have to resize it in place.',
        'If you outgrow it anyway, create a new topic (<code>orders-v2</code>) with more partitions and switch the producers to it. Consumers finish the old topic first, then start on the new one. Do not overshoot either: every partition costs the brokers open files and memory, and adds work when a broker fails.',
      ],
      callout: { kind: 'tip', text: 'Rule of thumb: size the partition count for the number of consumers you will need at peak, plus headroom. Not thousands just in case.' },
      changes: ['~ A’s old records in P0 have been read: A is in order again, in P3', '+ The safer way to grow next time: a new topic, orders-v2'],
      metrics: { parts: 4, batch: 5, order: { v: 'kept', tone: 'good' }, busiest: 28 },
      scene: scene(
        {
          checkout: checkout({ sub: 'key = A…F' }),
          part: partBox('murmur2 % 4'),
          topic: topic(4),
          p0: part(0, ROW4[0], 40, ['C', 'F', 'C', 'F']),
          p1: part(1, ROW4[1], 29, ['E', 'E', 'E']),
          p2: part(2, ROW4[2], 28, ['B', 'B', 'B']),
          p3: part(3, ROW4[3], 2, ['A', 'D', 'A', 'A']),
          ...billings(ROW4),
          info: panel(468, 426, 'Sizing keyed topics', ['+ pick the count for peak load, early', '+ or migrate to orders-v2', '# every partition costs files and memory']),
        },
        { cp, ...writeLinks(4, { 3: { mid: 0.48 } }), ...readLinks(4) },
        [
          { path: ['cp'], keys: ['C', 'E', 'B', 'A', 'F', 'D'], rate: 2.0 },
          { path: ['w0'], keys: ['C', 'F'], bounce: true, rate: 0.6 },
          { path: ['w1'], keys: ['E'], bounce: true, rate: 0.6 },
          { path: ['w2'], keys: ['B'], bounce: true, rate: 0.6 },
          { path: ['w3'], keys: ['A', 'D'], bounce: true, rate: 0.6 },
          { path: ['r0'], keys: ['C', 'F'], rate: 0.6 },
          { path: ['r1'], keys: ['E'], rate: 0.6 },
          { path: ['r2'], keys: ['B'], rate: 0.6 },
          { path: ['r3'], keys: ['A', 'D'], rate: 0.6 },
        ],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap',
      body: [
        `<ul class="takeaways">
          <li>With <code>key = null</code> the <b>sticky partitioner</b> sends at least one <code>batch.size</code> to a partition, then switches: full batches, even load, no order per customer.</li>
          <li>With a key, <code>murmur2(key) % partitions</code> sends equal keys to the same partition, so order holds per key.</li>
          <li>A <b>hot key</b> overloads one partition. Spread it with a finer key (<code>orderId</code>) or <b>key salting</b>, or isolate it with a <b>custom partitioner</b>.</li>
          <li>Adding partitions changes the formula’s result for most keys. Old records do not move, so a key’s history is split.</li>
          <li>Give a keyed topic room to grow from the start, or migrate to a new topic.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Acks & Durability</b>. Knowing which partition gets a record is half the story. The other half: how many copies must exist before Kafka answers “saved”.' },
      metrics: { parts: 4, batch: 5, order: 'kept', busiest: 28 },
      scene: scene(
        {
          checkout: checkout({ sub: 'key = A…F' }),
          part: partBox('murmur2 % 4'),
          topic: topic(4),
          p0: part(0, ROW4[0], 45, ['C', 'F', 'C', 'F']),
          p1: part(1, ROW4[1], 32, ['E', 'E', 'E']),
          p2: part(2, ROW4[2], 31, ['B', 'B', 'B']),
          p3: part(3, ROW4[3], 6, ['A', 'D', 'A', 'A']),
          ...billings(ROW4),
        },
        { cp, ...writeLinks(4, { 3: { mid: 0.48 } }), ...readLinks(4) },
        [
          { path: ['cp'], keys: ['C', 'E', 'B', 'A', 'F', 'D'], rate: 1.8 },
          { path: ['w0'], keys: ['C', 'F'], bounce: true, rate: 0.6 },
          { path: ['w1'], keys: ['E'], bounce: true, rate: 0.6 },
          { path: ['w2'], keys: ['B'], bounce: true, rate: 0.6 },
          { path: ['w3'], keys: ['A', 'D'], bounce: true, rate: 0.6 },
          { path: ['r0'], keys: ['C', 'F'], rate: 0.6 },
          { path: ['r1'], keys: ['E'], rate: 0.6 },
          { path: ['r2'], keys: ['B'], rate: 0.6 },
          { path: ['r3'], keys: ['A', 'D'], rate: 0.6 },
        ],
      ),
    },
  ],
};
