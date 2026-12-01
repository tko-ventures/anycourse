import { box, log, panel, link, tag, scene } from '../../../engine/kit.js';

// orders on the left, a Streams app in the middle, shipments on the right.
// A second instance appears when the work is shared.
const orders = (to, o = {}) => log(140, 150, 'orders', { slots: 5, labelAt: 'top', sub: 'source', to, ...o });
const app = (y, label, o = {}) => box(400, y, label, { icon: 'stream', tone: 'blue', w: 168, ...o });
const ships = (to, o = {}) => log(660, 150, 'shipments', { slots: 4, labelAt: 'top', sub: 'sink', to, ...o });
const info = (title, lines) => panel(400, 400, title, lines, { w: 440 });

// The two logs only ever grow. Paid orders A, C, D and E become shipments;
// C and D are shipped twice (steps 2 and 5), E inside a transaction (step 6).
const ORD6 = { from: 1, keys: 'BCADE' };
const SHIP7 = { from: 3, keys: 'DDEC', cells: { 6: 'marker' } };

export default {
  id: 'kafka-streams',
  title: 'Kafka Streams',
  summary: 'A library in your process: a topology of tasks, one per partition, reading and writing Kafka.',
  minutes: 11,
  level: 'intermediate',
  metrics: [
    { key: 'tasks', label: 'Tasks running' },
    { key: 'dups', label: 'Duplicate ships', better: 'lower' },
    { key: 'commits', label: 'Commit every', unit: 's' },
    { key: 'idle', label: 'Idle instances' },
  ],
  legend: ['record', 'ack', 'dup', 'fail', 'txn'],
  goals: [
    { text: 'What a topology is, and that Streams is a library rather than a cluster', step: 3 },
    { text: 'How application.id and tasks match partitions, like a consumer group', step: 4 },
    { text: 'Why the default guarantee replays work after a crash', step: 5 },
    { text: 'What exactly_once_v2 commits together', step: 6 },
    { text: 'Why changing the key writes a real repartition topic', step: 7 },
  ],
  quiz: [
    {
      q: 'Two instances of <code>shipping</code> run the four tasks. Someone starts a third copy with the same <code>application.id</code>. What happens?',
      options: ['It reads every order again: each copy is a consumer of its own', 'It joins the group shipping and takes over some of the four tasks', 'It stays idle as a spare until one of the others dies'],
      answer: 1,
      why: 'The <code>application.id</code> is the consumer group, so the group rebalances the four tasks over three instances. An instance is idle only when there are more instances than tasks.',
    },
    {
      q: 'With the default <code>processing.guarantee</code>, an instance writes a shipment and crashes 20 seconds after its last commit. What is in <code>shipments</code> once another instance has taken over?',
      options: ['The shipment once: the library dedupes writes to the sink', 'No shipment: writes after the last commit are removed', 'The shipment twice: the new owner replays from the last commit'],
      answer: 2,
      why: 'The default is <code>at_least_once</code>. The offset of that order was not committed yet, so the new owner reads the order again and writes the shipment again. Nothing removes the first one.',
    },
    {
      q: 'What does <code>exactly_once_v2</code> change so that a crash no longer leaves a second shipment?',
      options: ['The shipment and the offset commit are one transaction: both or neither', 'Every shipment is sent with acks=all and retried until it is acked', 'The offset is committed first, and the shipment is written after it'],
      answer: 0,
      why: 'The duplicate came from a write that happened without its offset commit. In one transaction the two cannot be separated: a crash aborts both, and the replay writes the shipment for the first time that counts.',
    },
    {
      q: '<code>orders</code> is keyed by customer. Shipping adds a count of orders per product. Why does Streams create a new topic for that?',
      options: ['To keep the counts safe if an instance loses its disk', 'To bring all orders of one product into one partition, and so into one task', 'To let more instances work than orders has partitions'],
      answer: 1,
      why: 'A task sees one partition. Keyed by customer, the orders of one product are spread over all of them, so Streams writes the records again with the product as the key: the repartition topic.',
    },
  ],
  steps: [
    {
      short: 'By hand',
      chapter: 'setup',
      title: 'Read orders, write a shipment, commit',
      body: [
        'Shipping’s job is small: read <code>orders</code>, keep the ones that are paid, write a record to <code>shipments</code>. A loop can do it. <code>poll()</code>, filter, <code>send()</code>, commit the offset.',
        'It works for a demo with one process. The loop is also now responsible for retries, rebalances, and what “done” means. Most of the code is not the filter.',
      ],
      callout: { kind: 'tip', text: 'This is an ordinary consumer and an ordinary producer. Streams will not add a broker. It replaces this loop with a library inside Shipping’s process.' },
      metrics: { tasks: null, dups: 0, commits: null, idle: 0 },
      scene: scene(
        {
          orders: orders(4, { keys: 'ABCA' }),
          loop: app(170, 'Poll loop', { sub: 'hand written', icon: 'code', tone: 'slate' }),
          ships: ships(2, { keys: 'AC' }),
          info: info('shipping/main', ['> poll orders', '> keep paid', '> send shipments', '> commit offset']),
        },
        {
          in: link('orders', 'loop', { tone: 'green', label: 'poll' }),
          out: link('loop', 'ships', { label: 'send' }),
        },
        [
          { path: ['in'], kind: 'fetch', bounce: true, back: 'record', rate: 0.6 },
          { path: ['out'], bounce: true, rate: 0.5 },
        ],
      ),
    },
    {
      short: 'Late commit',
      chapter: 'problem',
      title: 'The shipment is written, then the process dies',
      body: [
        'Offset 2 is a paid order. The loop writes the shipment and crashes before the commit. The new process starts at the last commit and handles offset 2 again. <code>shipments</code> now holds two records for one order.',
        'The rebalance code, the retry code, and the “did I already send this?” code are the real program. The filter was the easy line. Every new stream you need is another copy of that loop.',
      ],
      callout: { kind: 'warn', text: 'Committing before the send loses the shipment. Sending before the commit duplicates it. The loop has to pick a side unless the two writes are one transaction.' },
      changes: ['− Process died after the send, before the commit', '+ Offset 2 handled again on restart', '~ shipments has two records for one order'],
      metrics: { tasks: null, dups: { v: 1, tone: 'bad' }, commits: null, idle: 0 },
      scene: scene(
        {
          orders: orders(4, { keys: 'ABCA', cells: { 2: 'hot' } }),
          loop: app(170, 'Poll loop', { sub: 'restarted', icon: 'code', tone: 'slate', tags: [tag('replayed 2', 'red')] }),
          ships: ships(3, { keys: 'ACC', cells: { 1: 'dim', 2: 'hot' }, sub: 'order C twice' }),
          info: info('The window', ['+ shipment for C sent', '! crash before commit', '! restart sends C again']),
        },
        {
          in: link('orders', 'loop', { tone: 'green' }),
          out: link('loop', 'ships', { label: 'send again' }),
        },
        [{ path: ['out'], kind: 'dup', rate: 0.55 }],
      ),
    },
    {
      short: 'Topology',
      chapter: 'solution',
      title: 'A topology replaces the loop',
      body: [
        'Kafka Streams is a Java library that ships with Kafka. With it, Shipping describes the job as a <span class="term">topology</span>: a graph of processing steps. Here that is a source on <code>orders</code>, a filter for paid orders, a map to a shipment and a sink on <code>shipments</code>. The library runs it.',
        'There is still no Streams cluster to operate. The process is a consumer and a producer with a framework around the poll loop. <code>application.id</code> names the application, and it is also the name of its consumer group.',
      ],
      callout: { kind: 'insight', text: 'If you can draw the job as “records in, records out”, it is a topology. The group, the commits, and the rebalance stay, and you stop rewriting them.' },
      changes: ['+ Topology: orders → filter paid → map → shipments', '+ application.id = shipping, the consumer group', '− The hand-written poll loop', '~ The library commits offsets: every 30 s by default'],
      metrics: { tasks: null, dups: 1, commits: 30, idle: 0 },
      scene: scene(
        {
          orders: orders(4, { keys: 'ABCA' }),
          app: app(170, 'shipping', { sub: 'filter · map', tags: [tag('one process', 'green')] }),
          ships: ships(3, { keys: 'ACC' }),
          info: info('Topology', ['> source     orders', '> filter     paid', '> map        to shipment', '> sink       shipments']),
        },
        {
          in: link('orders', 'app', { tone: 'green', label: 'source' }),
          out: link('app', 'ships', { label: 'sink' }),
        },
        [
          { path: ['in'], rate: 0.6 },
          { path: ['out'], bounce: true, rate: 0.5 },
        ],
      ),
    },
    {
      short: 'Tasks',
      chapter: 'technique',
      title: 'One task per partition, shared by instances',
      body: [
        'Streams splits the work into <span class="term">tasks</span>. A task is the topology applied to one partition of the input. It reads that partition, processes it and writes the results. <code>orders</code> has four partitions, so there are four tasks.',
        'A second instance of <code>shipping</code> is a second member of the group <code>shipping</code>. The group rebalances, the same way Billing’s group did, and each instance runs two tasks. Inside an instance the tasks run on stream threads: <code>num.stream.threads</code> of them, 1 by default.',
      ],
      callout: { kind: 'tip', text: 'Scale by starting more copies of the same program. They need no load balancer and no queue between them: the group hands out the tasks.' },
      changes: ['+ Four partitions of orders: four tasks', '+ A second instance joins the group shipping', '~ Each instance runs 2 tasks'],
      metrics: { tasks: { v: 4, tone: 'good' }, dups: 1, commits: 30, idle: 0 },
      scene: scene(
        {
          orders: orders(4, { keys: 'ABCA', sub: '4 partitions' }),
          a1: app(130, 'Instance 1', { sub: 'tasks 0, 1' }),
          a2: app(250, 'Instance 2', { sub: 'tasks 2, 3' }),
          ships: ships(3, { keys: 'ACC' }),
          info: info('application.id = shipping', ['> group      shipping', '> tasks      one per partition', '> threads    num.stream.threads = 1', '# 2 instances × 2 tasks']),
        },
        {
          in1: link('orders', 'a1', { tone: 'green', mid: 0.4 }),
          in2: link('orders', 'a2', { tone: 'green', mid: 0.7 }),
          out1: link('a1', 'ships', { mid: 0.4 }),
          out2: link('a2', 'ships', { mid: 0.7 }),
        },
        [
          { paths: [['in1', 'out1'], ['in2', 'out2']], rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Replay',
      chapter: 'problem',
      title: 'At least once: a crash repeats the sink write',
      body: [
        '<code>processing.guarantee</code> defaults to <code>at_least_once</code>. Streams commits offsets every <code>commit.interval.ms</code>: 30 seconds. Instance 1 writes the shipment for order D and dies before the next commit.',
        'Its tasks move to Instance 2, which starts from the last committed offset and writes the shipment again. It is the same gap as in the hand-written loop, and up to 30 seconds of work can sit in it. The library kept the guarantee you already know. What it took over is the rebalance.',
      ],
      callout: { kind: 'warn', text: 'The sink topic can get duplicates whenever an instance crashes. If a duplicate shipment books a second truck, the default is not enough.' },
      changes: ['+ Order D arrives and is shipped', '− Instance 1 dies after that write, before the commit', '~ Its tasks move to Instance 2', '+ Shipment D is written again: duplicates 1 → 2'],
      metrics: { tasks: 4, dups: { v: 2, tone: 'bad' }, commits: 30, idle: 0 },
      scene: scene(
        {
          orders: orders(5, { keys: 'ABCAD', cells: { 4: 'hot' } }),
          a1: app(130, 'Instance 1', { sub: 'dead', state: 'down' }),
          a2: app(250, 'Instance 2', { sub: 'all 4 tasks', tags: [tag('replay', 'red')] }),
          ships: ships(5, { from: 1, keys: 'CCDD', cells: { 4: 'hot' }, sub: 'D written twice' }),
          info: info('processing.guarantee', ['> at_least_once   (default)', '# commit.interval.ms = 30000', '! crash in that window → duplicate sink record']),
        },
        {
          in2: link('orders', 'a2', { tone: 'green' }),
          out2: link('a2', 'ships'),
          dead: link('a1', 'ships', { style: 'off' }),
        },
        [{ path: ['in2', 'out2'], kind: 'dup', rate: 0.55 }],
      ),
    },
    {
      short: 'EOS',
      chapter: 'solution',
      title: 'exactly_once_v2 commits the write and the offset together',
      body: [
        'Set <code>processing.guarantee=exactly_once_v2</code>. Now the write to <code>shipments</code> and the offset commit are one Kafka transaction. A crash aborts it. The next owner of the task starts from the last committed transaction: it never finds a shipment without its offset, or an offset without its shipment.',
        'Streams now commits every 100 ms instead of every 30 s, and each commit is a transaction, so throughput drops. Pay that when a duplicate shipment sends a second truck. Skip it when the sink is a dashboard that can stand a repeated point.',
      ],
      callout: { kind: 'insight', text: 'This is the transaction from <em>Transactions</em>, run by the library. Each stream thread has a transactional producer of its own, and an instance that has dropped out of the group can no longer commit. Readers of <code>shipments</code> still need <code>isolation.level=read_committed</code>.' },
      changes: ['+ processing.guarantee = exactly_once_v2', '+ Instance 1 is back: two tasks each', '+ Shipment E and its offset: one transaction, closed by a commit marker', '~ Commit every 30 s → 0.1 s', '~ A crash no longer adds a duplicate: still 2'],
      metrics: { tasks: 4, dups: 2, commits: { v: 0.1, tone: 'warn' }, idle: 0 },
      scene: scene(
        {
          orders: orders(6, { ...ORD6, cells: { 5: 'hot' } }),
          a1: app(130, 'Instance 1', { sub: 'tasks 0, 1', tags: [tag('txn commit', 'green')] }),
          a2: app(250, 'Instance 2', { sub: 'tasks 2, 3' }),
          ships: ships(7, { ...SHIP7, sub: 'E + commit marker' }),
          info: info('exactly_once_v2', ['> shipment + offset commit = 1 transaction', '# commit.interval.ms: 30000 → 100', '+ a crash aborts it: no second shipment']),
        },
        {
          in1: link('orders', 'a1', { tone: 'green', mid: 0.4 }),
          out1: link('a1', 'ships', { mid: 0.4 }),
        },
        [{ path: ['in1', 'out1'], kind: 'txn', bounce: true, rate: 0.6 }],
      ),
    },
    {
      short: 'Repartition',
      chapter: 'technique',
      title: 'A new key is a topic in the middle',
      body: [
        'Suppose Shipping also had to count orders per product. Records are keyed by customer, so one product’s orders are spread over all partitions. Grouping by product changes the key, and each record must move to the partition of its new key. Streams writes the records to an internal <span class="term">repartition topic</span>, named after the <code>application.id</code>, and reads them back.',
        'That topic is a real Kafka topic, with partitions, replicas and disk. It also cuts the topology into two parts, and each part gets a task per partition: four tasks become eight. Change the key only when an operation needs it.',
      ],
      callout: { kind: 'tip', text: 'Streams creates the topic itself, with as many partitions as the topic it reads from. It sets no retention limit on it. Instead it deletes records once they have been read back and the offsets committed.' },
      changes: ['+ groupBy product: the key changes from customer to product', '+ Internal topic shipping-…-repartition', '~ Two parts of the topology: tasks 4 → 8'],
      metrics: { tasks: 8, dups: 2, commits: 0.1, idle: 0 },
      scene: scene(
        {
          orders: orders(6, { ...ORD6, sub: 'key = customer' }),
          app: app(170, 'shipping', { sub: 'groupBy product' }),
          mid: log(400, 300, 'repartition', { slots: 4, sub: 'key = product', to: 4, cells: { '0-1': 'gone' }, tone: 'teal' }),
          ships: ships(7, SHIP7),
          info: info('Internal topic', ['> shipping-…-repartition', '# real partitions, replicas and disk', '# 2 parts × 4 partitions = 8 tasks', '# read back → deleted by Streams']),
        },
        {
          in: link('orders', 'app', { tone: 'green' }),
          out: link('app', 'ships'),
          re: link('app', 'mid', { fromSide: 'b', toSide: 't', fromShift: -30, toShift: -30, tone: 'teal', label: 're-key' }),
          back: link('mid', 'app', { fromSide: 't', toSide: 'b', fromShift: 30, toShift: 30, tone: 'teal', label: 'read back' }),
        },
        [{ path: ['in', 're'], rate: 0.55 }, { path: ['back'], rate: 0.5 }],
      ),
    },
    {
      short: 'Ceiling',
      chapter: 'tradeoff',
      title: 'A fifth instance has nothing to run',
      body: [
        'Leave the count for the next lesson and go back to the plain topology: four partitions, four tasks. Four instances run one task each. A fifth joins the group and is assigned nothing. It sits idle, which is the consumer-group ceiling again.',
        'More threads hit the same wall: a thread without a task has nothing to do. For more parallelism the input topic needs more partitions, and adding partitions sends keys to different partitions, as <em>Keys & Partitioning</em> showed.',
      ],
      callout: { kind: 'warn', text: 'Internal topics count too. The tasks behind a repartition topic are limited by that topic’s partition count, not by the source’s.' },
      changes: ['− The count per product and its repartition topic: tasks 8 → 4', '+ Instances 3, 4 and 5 join the group', '~ Four instances run one task each; Instance 5 is idle'],
      metrics: { tasks: 4, dups: 2, commits: 0.1, idle: { v: 1, tone: 'warn' } },
      scene: scene(
        {
          orders: orders(6, { ...ORD6, sub: '4 partitions' }),
          a1: app(130, 'Instances 1–4', { sub: 'one task each' }),
          a5: app(250, 'Instance 5', { sub: 'no task', state: 'dim' }),
          ships: ships(7, SHIP7),
          info: info('Parallelism', ['> tasks = input partitions = 4', '! Instance 5 is assigned nothing', '# more threads do not add tasks']),
        },
        {
          in1: link('orders', 'a1', { tone: 'green', mid: 0.4 }),
          idle: link('orders', 'a5', { style: 'off', mid: 0.7 }),
          out1: link('a1', 'ships', { mid: 0.4 }),
        },
        [{ path: ['in1', 'out1'], rate: 0.55 }],
      ),
    },
    {
      short: 'Your ops',
      chapter: 'insight',
      title: 'The library is yours. So are its topics.',
      body: [
        'There is no cluster page for “Streams”. There is a consumer group named <code>shipping</code>, the internal topics the topology needs, and a process that can fall behind. Lag, rebalances and disk matter exactly as they do for Billing.',
        'The shipping topology is <span class="term">stateless</span>: it handles each record on its own. A count, a window or a join has to remember earlier records. That state lives on local disk and in one more internal topic, and it is the subject of the next lesson.',
      ],
      callout: { kind: 'tip', text: 'Watch the group’s lag and the size of the internal topics as you watch <code>orders</code>. Internal topics are named after the <code>application.id</code>. Change the id and you get a new group and new topics, and the old ones stay until you delete them.' },
      changes: ['− The idle fifth instance is stopped', '~ What you operate: a consumer group and its internal topics', '~ State, windows and joins are the next lesson'],
      metrics: { tasks: 4, dups: 2, commits: 0.1, idle: 0 },
      scene: scene(
        {
          orders: orders(6, ORD6),
          app: app(170, 'shipping', { sub: 'stateless topology', tags: [tag('group: shipping', 'green')] }),
          ships: ships(7, SHIP7),
          info: info('What you operate', ['> consumer group   shipping', '> internal topics  shipping-…', '# no separate Streams cluster', '# state is the next lesson']),
        },
        {
          in: link('orders', 'app', { tone: 'green' }),
          out: link('app', 'ships'),
        },
        [
          { path: ['in'], rate: 0.55 },
          { path: ['out'], bounce: true, rate: 0.5 },
        ],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap',
      body: [
        `<ul class="takeaways">
          <li>Kafka Streams is a <b>library</b> in your process, not a cluster. A topology is sources, processing steps and sinks. <code>application.id</code> is the consumer group.</li>
          <li>Work is split into <b>tasks</b>: one per input partition, for each part of the topology. Instances share them like any group, and an instance beyond the task count is idle.</li>
          <li>The default <code>processing.guarantee</code> is <b>at_least_once</b>, committing every 30 seconds. A crash can repeat a sink write.</li>
          <li><code>exactly_once_v2</code> makes the sink write and the offset commit one transaction, and commits far more often.</li>
          <li>Changing the key writes a real <b>repartition topic</b>. It has partitions and disk, and it splits the topology into two sets of tasks.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>State, Windows & Joins</b>. A count has to remember the previous total. Next, where that memory lives, and how a crashed task gets it back.' },
      changes: ['~ The shipping topology with exactly_once_v2: four tasks on two instances'],
      metrics: { tasks: 4, dups: 2, commits: 0.1, idle: 0 },
      scene: scene(
        {
          orders: orders(6, ORD6),
          a1: app(130, 'Instance 1', { sub: 'tasks 0, 1' }),
          a2: app(270, 'Instance 2', { sub: 'tasks 2, 3' }),
          ships: ships(7, SHIP7),
          info: info('shipping', ['> application.id = shipping', '> exactly_once_v2', '# 4 tasks, 0 idle', '# state comes next']),
        },
        {
          in1: link('orders', 'a1', { tone: 'green', mid: 0.4 }),
          out1: link('a1', 'ships', { mid: 0.45 }),
        },
        [{ path: ['in1', 'out1'], kind: 'txn', bounce: true, rate: 0.5 }],
      ),
    },
  ],
};
