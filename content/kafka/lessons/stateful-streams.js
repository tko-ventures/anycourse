import { box, log, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// Shared cast: `orders` and a second input on the left, stream app instances in
// the middle, changelog / outputs on the right.
//
// The six orders, used by every step (customer, amount, event time):
//   0 A 59.90 12:01 · 1 B 12.00 12:02 · 2 A 40.00 12:03 · 3 C 30.00 12:06 · 4 B 8.00 12:07 · 5 A 50.00 12:08
// Offset 6 is the late one (step 7): customer A, event time 12:04, arriving at 12:09.
const KEYS_ORD = 'ABACBA';
const orders = (to, o = {}) =>
  log(135, 155, 'orders', {
    slots: 6,
    labelAt: 'top',
    to,
    keys: KEYS_ORD.slice(0, to),
    ...o,
  });
const LATE = { from: 1, keys: 'BACBAA' };
const TIMES = 'at 12:01 :02 :03 :06 :07 :08';

const secondary = (label, keys, o = {}) =>
  log(135, 295, label, {
    slots: 5,
    labelAt: 'top',
    to: keys.length,
    keys,
    ...o,
  });

const instance = (n, y, o = {}) => zone(405, y, 240, 184, `Instance ${n}`, { tone: 'slate', ...o });
const task = (y, label, o = {}) => box(405, y, label, { icon: 'stream', tone: 'blue', w: 216, ...o });
const rocks = (y, label, o = {}) => box(405, y, label, { icon: 'disk', tone: 'violet', w: 216, ...o });

const spendOut = (to, o = {}) =>
  log(675, 155, 'customer-spend', {
    slots: 4,
    labelAt: 'top',
    to,
    tone: 'green',
    ...o,
  });

// Six updates were written (A B A C B A); compaction has kept the latest per key.
const changelog = (o = {}) =>
  log(675, 240, 'spend-changelog', {
    slots: 4,
    labelAt: 'top',
    from: 3,
    to: 6,
    keys: 'CBA',
    tone: 'teal',
    sub: 'compacted: latest per key',
    ...o,
  });

const shipping = (o = {}) => box(685, 155, 'Shipping', { icon: 'truck', tone: 'teal', sub: 'consumer', ...o });
const fraud = (o = {}) => box(675, 155, 'Fraud Alerts', { icon: 'alert', tone: 'amber', sub: 'velocity check', ...o });

const WARM = 'tail only';

export default {
  id: 'stateful-streams',
  title: 'State, Windows & Joins',
  summary: 'Where a Streams task keeps what it must remember, how that survives a crash, and how windows and joins use it.',
  minutes: 11,
  level: 'advanced',
  metrics: [
    { key: 'store', label: 'Entries in store' },
    { key: 'recovery', label: 'Restore reads', better: 'lower' },
    { key: 'late', label: 'Late, dropped', better: 'lower' },
    { key: 'joins', label: 'Join results' },
  ],
  legend: [
    'record',
    ['query', 'local store access'],
    ['repl', 'changelog'],
    ['fail', 'lost / dropped'],
  ],
  goals: [
    { text: 'Why a task keeps its state in a local RocksDB store', step: 2 },
    { text: 'How a changelog topic and a standby replica bring state back after a crash', step: 5 },
    { text: 'Tumbling, hopping and session windows', step: 6 },
    { text: 'Event time, stream time, and why late records need a grace period', step: 8 },
    { text: 'Stream-table joins and co-partitioning; stream-stream joins in a time window', step: 10 },
  ],
  quiz: [
    {
      q: 'Instance 1 dies and its disk is lost. No standby is configured. How does Instance 2 get the totals for A, B and C?',
      options: ['It replays the compacted changelog topic into a new local store', 'It copies the RocksDB files from Instance 1 over the network', 'It starts every total at zero and counts only new orders'],
      answer: 0,
      why: 'Every update to a store is also written to its changelog topic in Kafka. The local files are a fast copy; the changelog is the one that survives. Compaction keeps it short: one record per customer.',
    },
    {
      q: 'With <code>num.standby.replicas=1</code>, Instance 1 fails. What still takes time before Task 0 runs on Instance 2?',
      options: ['Replaying the whole changelog into the store of Instance 2', 'Noticing the failure, rebalancing, and restoring the last few records', 'Nothing: the standby has been processing orders all along'],
      answer: 1,
      why: 'A standby only copies the changelog into its own store; it processes no orders. It removes the long restore, not the time the group needs to notice a dead member and rebalance.',
    },
    {
      q: 'A 5-minute tumbling window has no grace period. Stream time is 12:08 when an order with event time 12:04 arrives. What happens to the order?',
      options: ['It is counted in 12:05–12:10, the window in which it arrived', 'It reopens the 12:00–12:05 window and is counted there', 'It is dropped: 12:00–12:05 closed when stream time passed 12:05'],
      answer: 2,
      why: 'A record belongs to the window of its event time, never to the one it arrives in. Without grace that window closed as soon as a record with a timestamp of 12:05 or later was seen. A grace period would have kept it open.',
    },
    {
      q: 'In the join of <code>orders</code> with the <code>customers</code> table, customer A changes address. What does Shipping receive?',
      options: ['A corrected copy of every earlier order of A', 'Nothing now: A’s next order carries the new address', 'One record with the new address and no order'],
      answer: 1,
      why: 'In a stream-table join only the stream side triggers output. The new row replaces the old one in the local table and is used from the next order on.',
    },
  ],
  steps: [
    {
      short: 'Aggregate',
      chapter: 'setup',
      title: 'A running total needs memory',
      body: [
        'A filter needs no memory: each order is judged on its own. Now Analytics wants a running total of what each customer has spent, computed from <code>orders</code>.',
        'In Kafka Streams that is <code>groupByKey().aggregate()</code>. To add an order to a customer’s total, the task must look up the total so far, change it and save it again. That saved data is the task’s <span class="term">state</span>. Updated totals are written to <code>customer-spend</code>.',
      ],
      callout: { kind: 'insight', text: '<code>orders</code> is keyed by customer, so all of A’s orders are in one partition and reach one task. Only that task needs A’s total.' },
      metrics: { store: 3, recovery: null, late: 0, joins: null },
      scene: scene(
        {
          orders: orders(6),
          inst1: instance(1, 165),
          task0: task(132, 'Task 0', { sub: 'groupByKey · aggregate' }),
          spend: panel(405, 370, 'Running spend by customer', ['A  149.90  (3 orders)', 'B   20.00  (2 orders)', 'C   30.00  (1 order)'], { w: 232 }),
          out: spendOut(3, { keys: 'ABC' }),
        },
        {
          in: link('orders', 'task0'),
          out: link('task0', 'out', { tone: 'green', label: 'totals' }),
        },
        [
          { path: ['in'], keys: ['A', 'B', 'C'], rate: 1 },
          { path: ['out'], keys: ['A', 'B', 'C'], rate: 0.7 },
        ],
      ),
    },
    {
      short: 'RocksDB',
      chapter: 'technique',
      title: 'Each task keeps its state in a local store',
      body: [
        'The totals could live in a database. Then every order would cost a network round trip, and the database would set the speed of the stream.',
        'Kafka Streams keeps them next to the code instead. Each task has a <span class="term">state store</span> inside the application instance. By default it is <span class="term">RocksDB</span>, an embedded key-value store that writes to the local disk. A lookup is a function call, not a request.',
      ],
      callout: { kind: 'tip', text: 'RocksDB is a library, not a server. It keeps recent writes in memory and the rest in files on disk, so a store can be larger than RAM.' },
      changes: ['+ A RocksDB state store inside Instance 1', '+ Task 0 reads and updates it for every order', '~ No remote database call per order'],
      metrics: { store: 3, recovery: null, late: 0, joins: null },
      scene: scene(
        {
          orders: orders(6),
          inst1: instance(1, 175, { sub: 'local disk', h: 196 }),
          task0: task(132, 'Task 0', { sub: 'aggregate' }),
          rocks1: rocks(240, 'RocksDB · Task 0', { sub: '3 keys on local disk' }),
          cmp: panel(405, 385, 'Where the totals live', ['+ local store   a function call', '! remote DB     a network round trip', '# paid for every single order'], { w: 260 }),
          out: spendOut(3, { keys: 'ABC' }),
        },
        {
          in: link('orders', 'task0'),
          state: link('task0', 'rocks1', { tone: 'violet', heads: 'both', label: 'get/put' }),
          out: link('task0', 'out', { tone: 'green', label: 'totals' }),
        },
        [
          { path: ['in'], keys: ['A', 'B', 'C'], rate: 1 },
          { path: ['state'], kind: 'query', rate: 1.6 },
          { path: ['out'], keys: ['A', 'B', 'C'], rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Crash',
      chapter: 'problem',
      title: 'A crash can take the local state with it',
      body: [
        'Local disk is fast, and it can vanish. Instance 1 crashes, and its container’s disk is gone with it.',
        'The group rebalances and Task 0 moves to Instance 2. The store there is empty: no totals for A, B or C. Rebuilding it means reading all of <code>orders</code> again from offset 0, which is slow on a busy topic. Worse, orders older than the topic’s retention are gone, so the totals would come out too low.',
      ],
      callout: { kind: 'warn', text: 'Never treat RocksDB files on a container’s disk as the only copy of your state.' },
      changes: ['− Instance 1 crashes and its local store is lost', '+ Task 0 moves to Instance 2', '~ The new store is empty: only a full replay of orders could rebuild it'],
      metrics: { store: { v: 0, tone: 'bad' }, recovery: { v: 'all orders', tone: 'bad' }, late: 0, joins: null },
      scene: scene(
        {
          orders: orders(6),
          inst1: instance(1, 130, { state: 'down', sub: 'disk lost' }),
          task0: task(96, 'Task 0', { state: 'down', sub: 'crashed' }),
          rocks1: rocks(172, 'RocksDB · Task 0', { state: 'down', tags: [tag('disk lost', 'red')] }),
          inst2: instance(2, 350, { sub: 'takes over Task 0' }),
          task2: task(316, 'Task 0', { sub: 'new owner' }),
          rocks2: rocks(392, 'RocksDB · Task 0', { tone: 'red', tags: [tag('empty store', 'red')] }),
        },
        {
          in: link('orders', 'task2', { style: 'dashed', label: 'replay from 0?' }),
          state: link('task2', 'rocks2', { style: 'fail' }),
        },
        [{ path: ['in'], kind: 'fail', rate: 0.9 }],
      ),
    },
    {
      short: 'Changelog',
      chapter: 'solution',
      title: 'A changelog topic backs up every store',
      body: [
        'Kafka Streams backs up each state store in a <span class="term">changelog topic</span> in Kafka, here <code>spend-changelog</code>. Every update to the store is also written there: the customer as key, the new total as value.',
        'The changelog is compacted, so Kafka keeps only the latest total per customer. When Task 0 moves, Instance 2 rebuilds the store from that topic: about one record per customer, instead of every order ever placed.',
      ],
      callout: { kind: 'tip', text: 'Streams creates the changelog itself, with <code>cleanup.policy=compact</code>. Its real name is the <code>application.id</code>, the store’s name and <code>-changelog</code>, joined by dashes.' },
      changes: ['+ Compacted topic spend-changelog', '+ Every store update is also written to the changelog', '~ A restore reads the changelog, not orders'],
      metrics: { store: 3, recovery: { v: 'changelog', tone: 'warn' }, late: 0, joins: null },
      scene: scene(
        {
          orders: orders(6),
          inst1: instance(1, 130),
          task0: task(96, 'Task 0', { sub: 'aggregate' }),
          rocks1: rocks(172, 'RocksDB · Task 0', { tags: [tag('3 keys', 'green')] }),
          inst2: instance(2, 350, { sub: 'if Task 0 moves here' }),
          task2: task(316, 'Task 0', { sub: 'restoring', state: 'dim' }),
          rocks2: rocks(392, 'RocksDB · Task 0', { tags: [tag('rebuilt from changelog', 'amber')] }),
          cl: changelog(),
        },
        {
          in: link('orders', 'task0'),
          s1: link('task0', 'rocks1', { tone: 'violet', heads: 'both' }),
          logUp: link('rocks1', 'cl', { fromSide: 'r', toSide: 'l', tone: 'teal', label: 'every update', labelAt: 0.3 }),
          restore: link('cl', 'rocks2', { fromSide: 'b', toSide: 'r', tone: 'teal', label: 'restore' }),
        },
        [
          { path: ['in'], keys: ['A', 'B', 'C'], rate: 0.9 },
          { path: ['logUp'], kind: 'repl', keys: ['A', 'B', 'C'], rate: 0.9 },
          { path: ['restore'], kind: 'repl', keys: ['C', 'B', 'A'], rate: 1.2 },
        ],
      ),
    },
    {
      short: 'Standby',
      chapter: 'technique',
      title: 'A standby replica keeps a second copy warm',
      body: [
        'A large store takes minutes to rebuild, even from a compacted changelog. With <code>num.standby.replicas=1</code> (the default is 0), Streams keeps a second copy of each store on another instance.',
        'Instance 2 runs a <span class="term">standby task</span>: it reads <code>spend-changelog</code> all the time and applies it to its own RocksDB. If Instance 1 fails, the group still has to notice and rebalance. Then Instance 2 takes over Task 0 and restores only the few records it had not copied yet.',
      ],
      callout: { kind: 'tip', text: 'A standby needs a second running instance to live on, and it doubles the local disk used for state.' },
      changes: ['+ num.standby.replicas = 1', '+ Instance 2 follows spend-changelog as a standby', '~ A restore reads only the tail of the changelog'],
      metrics: { store: 3, recovery: { v: WARM, tone: 'good' }, late: 0, joins: null },
      scene: scene(
        {
          orders: orders(6),
          inst1: instance(1, 130),
          task0: task(96, 'Task 0', { sub: 'active' }),
          rocks1: rocks(172, 'RocksDB · active', { tags: [tag('3 keys', 'green')] }),
          inst2: instance(2, 350),
          task2: task(316, 'Standby 0', { tone: 'teal', sub: 'num.standby.replicas=1' }),
          rocks2: rocks(392, 'RocksDB · standby', { tags: [tag('3 keys · warm copy', 'green')] }),
          cl: changelog(),
        },
        {
          in: link('orders', 'task0'),
          s1: link('task0', 'rocks1', { tone: 'violet', heads: 'both' }),
          logUp: link('rocks1', 'cl', { fromSide: 'r', toSide: 'l', tone: 'teal', label: 'every update', labelAt: 0.3 }),
          tail: link('cl', 'rocks2', { fromSide: 'b', toSide: 'r', tone: 'teal', label: 'follow' }),
        },
        [
          { path: ['in'], keys: ['A', 'B', 'C'], rate: 0.9 },
          { path: ['logUp'], kind: 'repl', rate: 0.9 },
          { path: ['tail'], kind: 'repl', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Windows',
      chapter: 'technique',
      title: 'A window counts per key and per slice of time',
      body: [
        'The fraud team asks a different question: how many orders did a customer place in the last few minutes? A total over all time cannot answer that. A <span class="term">windowed aggregation</span> counts per customer and per slice of time.',
        'Three window shapes cover most needs. <span class="term">Tumbling</span> windows are fixed slices that do not overlap. <span class="term">Hopping</span> windows have a fixed size too, but start more often, so they overlap. <span class="term">Session</span> windows have no fixed size: one lasts as long as a customer keeps ordering and ends after a pause.',
      ],
      callout: { kind: 'insight', text: 'The window is part of the key in the store: <code>(customer, window start)</code>. Old windows are deleted after a retention time, so the store stops growing.' },
      changes: ['~ New question: orders per customer per 5 minutes, not a lifetime total', '+ The same six orders in tumbling, hopping and session windows', '+ Fraud Alerts receives the count per window', '~ Entries in store 3 → 5: one per customer and tumbling window'],
      metrics: { store: 5, recovery: WARM, late: 0, joins: null },
      scene: scene(
        {
          orders: orders(6, { sub: TIMES }),
          winTask: task(155, 'Fraud Window', { icon: 'clock', tone: 'amber', sub: 'count per customer + window' }),
          alerts: fraud(),
          tumbling: panel(155, 360, 'Tumbling · 5 min', ['12:00–12:05   A B A', '12:05–12:10   C B A', '# slices do not overlap'], { w: 214 }),
          hopping: panel(400, 360, 'Hopping · 5 min, every 1 min', ['12:00–12:05   A B A', '12:02–12:07   B A C', '# each order is in 5 windows'], { w: 214 }),
          session: panel(645, 360, 'Session · 3 min pause', ['A  12:01–12:03  2 orders', 'A  12:08        1 order', '# per customer, no fixed size'], { w: 214 }),
        },
        {
          in: link('orders', 'winTask'),
          out: link('winTask', 'alerts', { tone: 'amber', label: 'counts' }),
        },
        [
          { path: ['in'], keys: ['A', 'B', 'A', 'C'], rate: 1.2 },
          { path: ['out'], keys: ['A', 'B', 'C'], rate: 0.5 },
        ],
      ),
    },
    {
      short: 'Late events',
      chapter: 'problem',
      title: 'A late order finds its window closed',
      body: [
        'A customer taps Pay on a train at 12:04, loses signal, and the order reaches Kafka at 12:09. Its <span class="term">event time</span>, the timestamp in the record, is 12:04. It belongs in the 12:00–12:05 window, whatever the wall clock says.',
        'Streams does not use the wall clock. It follows <span class="term">stream time</span>: the highest timestamp it has seen so far, here 12:08. That is past 12:05, so a window with no grace is closed. The late order is dropped, and A’s count for that window stays one too low.',
      ],
      callout: { kind: 'warn', text: 'A window built with <code>TimeWindows.ofSizeWithNoGrace</code> drops every record that arrives after stream time has passed the window’s end. Nothing fails and nothing is retried: the count is just wrong.' },
      changes: ['+ Offset 6, customer A: event time 12:04, arrives at 12:09', '~ Stream time is 12:08: the 12:00–12:05 window is closed', '− The late order is dropped'],
      metrics: { store: 5, recovery: WARM, late: { v: 1, tone: 'bad' }, joins: null },
      scene: scene(
        {
          orders: orders(7, { ...LATE, cells: { 6: 'hot' }, sub: 'offset 6: event time 12:04' }),
          winTask: task(155, 'Fraud Window', { icon: 'clock', tone: 'amber', sub: 'stream time 12:08' }),
          w1: box(665, 100, 'Win 12:00–12:05', { icon: 'clock', state: 'down', tags: [tag('closed · A dropped', 'red')] }),
          w2: box(665, 225, 'Win 12:05–12:10', { icon: 'clock', tone: 'blue', tags: [tag('open', 'blue')] }),
          info: panel(400, 380, 'Three clocks', ['event time    12:04  (in the record)', 'arrival       12:09  (wall clock)', 'stream time   12:08  (newest seen)', '! 12:00–12:05 closed: A is dropped'], { w: 290 }),
        },
        {
          in: link('orders', 'winTask'),
          toW1: link('winTask', 'w1', { style: 'fail', label: 'too late' }),
          toW2: link('winTask', 'w2', { tone: 'blue', label: 'on time' }),
        },
        [
          { path: ['in', 'toW1'], kind: 'fail', keys: ['A'], rate: 0.8 },
          { path: ['toW2'], keys: ['C', 'B', 'A'], rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Grace period',
      chapter: 'solution',
      title: 'A grace period keeps the window open for late records',
      body: [
        'Build the window with <code>TimeWindows.ofSizeAndGrace</code>: 5 minutes of size, 10 minutes of <span class="term">grace period</span>. The 12:00–12:05 window now accepts records until stream time passes 12:15.',
        'The order from the train arrives at stream time 12:08 and is counted in its window: A’s count there goes from 2 to 3. Fraud Alerts gets the corrected count as an update. If it wants one final number per window instead, <code>suppress()</code> holds the result back until the window closes.',
      ],
      callout: { kind: 'tip', text: 'Grace is a trade. A longer grace period counts more late records, keeps more old windows on disk, and delays any result that waits for the window to close.' },
      changes: ['+ A grace period of 10 minutes on the 5-minute window', '~ 12:00–12:05 stays open until stream time 12:15', '+ The late order is counted: dropped 1 → 0'],
      metrics: { store: 5, recovery: WARM, late: { v: 0, tone: 'good' }, joins: null },
      scene: scene(
        {
          orders: orders(7, { ...LATE, cells: { 6: 'hot' }, sub: 'offset 6: event time 12:04' }),
          winTask: task(155, 'Fraud Window', { icon: 'clock', tone: 'amber', sub: 'stream time 12:08' }),
          w1: box(665, 100, 'Win 12:00–12:05', { icon: 'clock', tone: 'green', tags: [tag('open until 12:15', 'green')] }),
          w2: box(665, 225, 'Win 12:05–12:10', { icon: 'clock', tone: 'blue', tags: [tag('open', 'blue')] }),
          info: panel(400, 380, 'Window with a grace period', ['ofSizeAndGrace(5 min, 10 min)', '+ window end 12:05 + grace 10 min', '+ open until stream time 12:15', '# A in 12:00–12:05: 2 → 3'], { w: 290 }),
        },
        {
          in: link('orders', 'winTask'),
          toW1: link('winTask', 'w1', { tone: 'green', label: 'counted' }),
          toW2: link('winTask', 'w2', { tone: 'blue', label: 'on time' }),
        },
        [
          { path: ['in', 'toW1'], keys: ['A'], rate: 0.9 },
          { path: ['toW2'], keys: ['C', 'B', 'A'], rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Stream-Table',
      chapter: 'technique',
      title: 'Joining orders with a table of customers',
      body: [
        'An order carries the customer’s key, <code>A</code>, but not the address that Shipping needs. Addresses are in the compacted topic <code>customers</code>. Streams reads it as a <span class="term">KTable</span>: a table of the latest record per key, kept in a local state store.',
        'A <span class="term">stream-table join</span> looks up each arriving order’s key in that store and emits the order with the address. The lookup is local, so the two topics must be <span class="term">co-partitioned</span>: same key, same number of partitions. Then the task that reads A’s orders also holds A’s row.',
      ],
      callout: { kind: 'insight', text: 'Only an order triggers an output. A changed address updates the table and is used from the next order on. For a small table with a different key, a <span class="term">GlobalKTable</span> gives every instance a full copy and needs no co-partitioning.' },
      changes: ['~ New job: Shipping needs every order with the customer’s address', '+ The customers topic, read as a KTable into a local store', '+ All 7 orders joined with their customer’s row'],
      metrics: { store: 3, recovery: WARM, late: 0, joins: 7 },
      scene: scene(
        {
          orders: orders(7, LATE),
          customers: secondary('customers', 'ABC', { tone: 'violet', sub: 'compacted' }),
          inst1: zone(410, 215, 240, 228, 'Instance 1', { tone: 'slate', sub: 'co-partitioned' }),
          joinTask: box(410, 162, 'Enrich Join', { icon: 'merge', tone: 'blue', w: 204, sub: 'KStream × KTable' }),
          ktable: rocks(290, 'customers store', { sub: 'latest row per key' }),
          shipping: shipping(),
          notePanel: panel(410, 412, 'Co-partitioning', ['+ orders and customers: same key', '+ and the same partition count', '# else: a GlobalKTable, a full copy', '#   of the table on every instance'], { w: 280 }),
        },
        {
          inOrd: link('orders', 'joinTask'),
          inCust: link('customers', 'ktable', { tone: 'violet', label: 'upsert' }),
          lookup: link('ktable', 'joinTask', { tone: 'violet', heads: 'both', label: 'lookup' }),
          outShip: link('joinTask', 'shipping', { tone: 'teal', label: '+ address' }),
        },
        [
          { path: ['inOrd'], keys: ['A', 'B', 'C'], rate: 1 },
          { path: ['inCust'], keys: ['A', 'B', 'C'], rate: 0.4 },
          { path: ['lookup'], kind: 'query', rate: 1 },
          { path: ['outShip'], keys: ['A', 'B', 'C'], rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Stream-Stream',
      chapter: 'technique',
      title: 'Joining two streams inside a time window',
      body: [
        'Shipping must also wait for the payment before it packs a parcel. Payments arrive on <code>payments</code>, a stream like <code>orders</code>. There is no “latest row” to look up: either side can arrive first, and neither stream ends.',
        'A <span class="term">stream-stream join</span> matches records with the same key that are close in time: the <span class="term">join window</span>, here 15 minutes. Each side is kept in a windowed store for that long, so whichever arrives second finds the other. Shipping re-keys both streams by order id first, or a customer’s two orders would each match both payments.',
      ],
      callout: { kind: 'tip', text: 'Records older than the join window and its grace period are deleted from both stores, so the state stays bounded. An order whose payment comes later than that is never matched.' },
      changes: ['~ The second input is now the payments stream', '+ Two windowed stores: the last 15 minutes of each side', '+ 5 payments matched with their orders; 2 orders still wait'],
      metrics: { store: 12, recovery: WARM, late: 0, joins: 5 },
      scene: scene(
        {
          orders: orders(7, LATE),
          payments: secondary('payments', 'ABACB', { tone: 'green' }),
          inst1: zone(410, 215, 240, 228, 'Instance 1', { tone: 'slate', sub: 'window 15 min' }),
          joinTask: box(410, 162, 'Window Join', { icon: 'merge', tone: 'green', w: 204, sub: 'orders × payments' }),
          winStores: rocks(290, '2 window stores', { tone: 'teal', sub: '7 orders + 5 payments' }),
          shipping: shipping({ tags: [tag('order + payment', 'green')] }),
          notePanel: panel(410, 412, 'Join window', ['JoinWindows', '  .ofTimeDifferenceWithNoGrace(15 min)', '+ either side may arrive first', '# older records leave both stores'], { w: 280 }),
        },
        {
          inOrd: link('orders', 'joinTask'),
          inPay: link('payments', 'joinTask', { tone: 'green', toShift: 12 }),
          buf: link('joinTask', 'winStores', { tone: 'teal', heads: 'both', label: 'buffer' }),
          outShip: link('joinTask', 'shipping', { tone: 'teal', label: 'matched' }),
        },
        [
          { path: ['inOrd'], keys: ['A', 'B', 'C'], rate: 0.9 },
          { path: ['inPay'], keys: ['A', 'B', 'C'], rate: 0.9 },
          { path: ['buf'], kind: 'query', rate: 1.4 },
          { path: ['outShip'], keys: ['A', 'B', 'C'], rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap',
      body: [
        `<ul class="takeaways">
          <li>Totals, counts and joins need <b>state</b>. Each task keeps it in a local <b>RocksDB</b> store, next to the code.</li>
          <li>A compacted <b>changelog topic</b> backs up every store. A <b>standby replica</b> (<code>num.standby.replicas=1</code>) keeps a second copy warm, so a failover restores only the tail.</li>
          <li><b>Tumbling</b>, <b>hopping</b> and <b>session</b> windows aggregate per key and per slice of time.</li>
          <li>Windows run on <b>event time</b>. A <b>grace period</b> lets late records still count; without one they are dropped.</li>
          <li>A <b>stream-table</b> join looks up the latest row and needs co-partitioning (or a <code>GlobalKTable</code>). A <b>stream-stream</b> join matches records that are close in time.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Sizing a Cluster</b>. How many brokers, partitions and disks all of this needs.' },
      changes: ['~ All of it together: a store, its changelog, a standby, windows and joins'],
      metrics: { store: 12, recovery: WARM, late: 0, joins: 5 },
      scene: scene(
        {
          orders: orders(7, LATE),
          payments: secondary('payments', 'ABACB', { tone: 'green' }),
          inst1: zone(410, 190, 232, 224, 'Instance 1', { tone: 'slate' }),
          joinTask: box(410, 138, 'Window Join', { icon: 'merge', tone: 'green', w: 200, sub: 'orders × payments' }),
          rocks1: rocks(222, 'RocksDB stores', { tags: [tag('standby on Instance 2', 'green')] }),
          cl: log(675, 285, 'changelog topics', { slots: 4, labelAt: 'top', to: 3, tone: 'teal', sub: 'one per store' }),
          shipping: shipping({ y: 130, tags: [tag('5 matched', 'green')] }),
        },
        {
          inOrd: link('orders', 'joinTask'),
          inPay: link('payments', 'joinTask', { tone: 'green', toShift: 12 }),
          st: link('joinTask', 'rocks1', { tone: 'violet', heads: 'both' }),
          clLink: link('rocks1', 'cl', { fromSide: 'b', toSide: 'l', tone: 'teal', label: 'changelog' }),
          outShip: link('joinTask', 'shipping', { tone: 'teal' }),
        },
        [
          { path: ['inOrd'], keys: ['A', 'B', 'C'], rate: 0.9 },
          { path: ['inPay'], keys: ['A', 'B', 'C'], rate: 0.9 },
          { path: ['st'], kind: 'query', rate: 1.2 },
          { path: ['clLink'], kind: 'repl', rate: 0.8 },
          { path: ['outShip'], keys: ['A', 'B', 'C'], rate: 0.9 },
        ],
      ),
    },
  ],
};
