import { box, log, zone, panel, link, tag, mark, scene } from '../../../engine/kit.js';

// The cast: Checkout, its database and Debezium on the left, sales.order.events in the
// middle, the consumer groups on the right. Two steps zoom in on the three brokers instead.
const checkout = (y = 150, o = {}) => box(80, y, 'Checkout', { icon: 'cart', tone: 'orange', w: 140, ...o });
const ordersDb = (o = {}) => box(80, 344, 'Orders DB', { icon: 'db', tone: 'violet', sub: 'with outbox', w: 140, ...o });
const cdc = (o = {}) => box(265, 344, 'Debezium', { icon: 'connector', tone: 'pink', sub: 'CDC source', w: 120, ...o });

const billing = (o = {}) => box(700, 100, 'Billing', { icon: 'card', tone: 'green', sub: 'group: billing', w: 152, ...o });
const shipping = (o = {}) => box(700, 172, 'Shipping', { icon: 'truck', tone: 'teal', sub: 'group: shipping', w: 152, ...o });
const email = (o = {}) => box(700, 244, 'Email', { icon: 'mail', tone: 'pink', sub: 'group: email', w: 152, ...o });
const jdbc = (o = {}) => box(700, 316, 'JDBC sink', { icon: 'connector', tone: 'violet', sub: 'group: warehouse', w: 152, ...o });
const warehouse = (o = {}) => box(700, 428, 'Warehouse DB', { icon: 'db', tone: 'violet', sub: 'upsert by key', w: 152, ...o });

const consumers = (over = {}) => ({
  services: zone(700, 204, 172, 320, 'Consumer groups', { tone: 'slate' }),
  billing: billing(over.billing),
  shipping: shipping(over.shipping),
  email: email(over.email),
  jdbc: jdbc(over.jdbc),
});

const ordersTopic = (y = 150, to = 6, o = {}) =>
  log(414, y, 'sales.order.events', { slots: 7, labelAt: 'top', sub: 'key = order_id', to, ...o });

// The same topic seen as replicas: three brokers, one per availability zone.
const brokers = (downB = false) => ({
  cluster: zone(384, 190, 380, 250, 'Kafka cluster (KRaft)', { tone: 'slate', sub: '12 partitions · RF 3' }),
  b1: box(384, 130, 'Broker 1', { icon: 'broker', w: 150, sub: 'AZ a · leads P0' }),
  b2: box(290, 250, 'Broker 2', {
    icon: 'broker',
    w: 150,
    ...(downB ? { sub: 'AZ b · no power', state: 'down' } : { sub: 'AZ b · follower', tags: [tag('in sync', 'green')] }),
  }),
  b3: box(478, 250, 'Broker 3', { icon: 'broker', w: 150, sub: 'AZ c · follower', tags: [tag('in sync', 'green')] }),
});

const fanOutLinks = (from = 'orders', mid = 0.5) => ({
  rb: link(from, 'billing', { tone: 'green', mid }),
  rs: link(from, 'shipping', { tone: 'teal', mid }),
  re: link(from, 'email', { tone: 'pink', mid }),
  rj: link(from, 'jdbc', { tone: 'violet', mid }),
});

const fanOutFlows = (keys = ['A', 'B', 'C'], rate = 0.6) => [
  { path: ['rb'], keys, rate },
  { path: ['rs'], keys, rate },
  { path: ['re'], keys, rate },
  { path: ['rj'], keys, rate },
];

// Checkout → Orders DB → Debezium → topic: the write path from step 5 onwards.
const outboxLinks = (labels = false) => ({
  toDb: link('checkout', 'ordersDb', { fromSide: 'b', toSide: 't', tone: 'violet', ...(labels ? { label: '1. one txn' } : {}) }),
  wal: link('ordersDb', 'cdc', { tone: 'pink', ...(labels ? { label: '2. WAL' } : {}) }),
  in: link('cdc', 'orders', { fromSide: 't', toSide: 'l', tone: 'orange', ...(labels ? { label: '3. produce' } : {}) }),
});

const outboxFlows = (rate = 0.6) => [
  { path: ['toDb'], kind: 'query', bounce: true, rate: rate - 0.1 },
  { path: ['wal', 'in'], keys: ['A', 'B', 'C'], rate },
];

export default {
  id: 'design-order-pipeline',
  title: 'Design an Order Pipeline',
  summary: 'Design the shop’s order pipeline end to end: no lost orders, events in sequence, and a zone can fail.',
  minutes: 11,
  level: 'advanced',
  metrics: [
    { key: 'partitions', label: 'Partitions' },
    { key: 'isr', label: 'ISR / RF' },
    { key: 'lost', label: 'Lost orders', better: 'lower' },
    { key: 'lag', label: 'Max group lag', unit: 'msgs', better: 'lower' },
  ],
  legend: [
    'record',
    ['ack', 'ack / response'],
    ['fetch', 'schema / metrics'],
    'repl',
    ['query', 'database write'],
    ['txn', 'OrderPaid'],
    ['dup', 'retry'],
    ['fail', 'lost / DLQ / down'],
  ],
  goals: [
    { text: 'One topic per entity, keyed by order_id, with a schema contract', step: 2 },
    { text: 'Sizing partitions, replicas and min.insync.replicas across three zones', step: 3 },
    { text: 'Replacing a dual write with an outbox relayed by Debezium', step: 5 },
    { text: 'Charging once under at-least-once delivery, and where failed records go', step: 6 },
    { text: 'What a zone outage and a slow consumer do to the design', step: 9 },
  ],
  quiz: [
    {
      q: 'A teammate wants to drop the outbox. Checkout would commit the order, then call <code>producer.send()</code> with <code>acks=all</code> and unlimited retries. What still goes wrong?',
      options: [
        'Nothing: acks=all with retries cannot lose a record',
        'A crash between commit and send leaves an order Kafka never sees',
        'The retries would write the same order to Kafka twice',
      ],
      answer: 1,
      why: 'Producer settings protect a record once <code>send()</code> has been called. They cannot tie the send to the database commit. Only one transaction holding both the order row and the outbox row does that.',
    },
    {
      q: 'Debezium restarts and publishes <code>OrderPlaced</code> for order 1042 a second time. What stops a second charge?',
      options: [
        'The idempotent producer: the broker drops the duplicate',
        'min.insync.replicas=2: the duplicate is never acknowledged',
        'Billing: it charges with order_id as the idempotency key',
      ],
      answer: 2,
      why: 'The connector’s repeat is a new record at a new offset. Producer idempotence only removes repeats of one <code>send()</code>. The consumer has to make the charge safe to repeat.',
    },
    {
      q: 'Zone b is still down when Broker 3 crashes too. The topic has 3 replicas and <code>min.insync.replicas=2</code>. What happens to new orders?',
      options: [
        'Writes are refused until a second replica is back: by design',
        'Writes continue on Broker 1 alone, and remain safe',
        'Kafka lowers min.insync.replicas to 1 for the outage',
      ],
      answer: 0,
      why: 'One in-sync replica is below the minimum, so <code>acks=all</code> writes fail and Debezium keeps retrying. The orders wait in the outbox. Taking them on a single disk is what the setting exists to prevent.',
    },
    {
      q: 'Shipping must handle <code>OrderPaid</code> before <code>OrderShipped</code> for each order. <code>OrderPaid</code> hits a temporary error. Should Shipping park it in a retry topic, as Billing does?',
      options: [
        'Yes: a retry topic never changes the order of records',
        'No: a later event of that order could then be handled first',
        'Yes, if the retry topic also has 12 partitions',
      ],
      answer: 1,
      why: 'A record parked in a retry topic is overtaken by later records with its key. Billing can afford that because it acts on one event per order. A reader that needs the sequence must wait, or ignore stale events.',
    },
  ],
  steps: [
    {
      short: 'Requirements',
      chapter: 'setup',
      title: '5,000 orders a second, none lost',
      body: [
        'At peak the shop takes <b>5,000 orders a second</b>, about 2 MB/s. Four teams need every one of them. Billing charges the card, Shipping books the parcel, Email sends the receipt, and a sink copies orders to the warehouse.',
        'This is money, so the design has four jobs. Never lose an order. Keep each order’s events in sequence. Let every team read and replay on its own. Keep working when a whole availability zone (AZ) goes dark.',
      ],
      callout: {
        kind: 'tip',
        text: 'Design from the failures backwards. Each of the next steps exists because of one thing that can go wrong.',
      },
      metrics: { partitions: null, isr: null, lost: 0, lag: null },
      scene: scene(
        {
          checkout: checkout(204, { sub: '5,000 orders/s' }),
          cluster: zone(396, 204, 224, 210, 'Kafka cluster', { tone: 'slate', sub: 'to be designed' }),
          pipe: box(396, 204, 'Order pipeline', { icon: 'layers', tone: 'blue', sub: 'durable · ordered', w: 168 }),
          ...consumers(),
          reqs: panel(396, 424, 'What the pipeline must do', [
            '> peak        5,000 orders/s',
            '+ durability  0 lost orders',
            '+ ordering    per order_id',
            '+ resilience  survive 1 AZ down',
          ], { w: 300 }),
        },
        {
          in: link('checkout', 'pipe'),
          ...fanOutLinks('pipe'),
        },
        [{ path: ['in'], rate: 1.2 }, ...fanOutFlows(['A', 'B', 'C'], 0.7)],
      ),
    },
    {
      short: 'Topic & key',
      chapter: 'technique',
      title: 'One topic, keyed by order_id',
      body: [
        'Start with where the events go. An order has a life: <code>OrderPlaced</code>, <code>OrderPaid</code>, <code>OrderShipped</code>. All three go to one topic, <code>sales.order.events</code>, keyed by <code>order_id</code>.',
        'One key always lands in one partition, so every consumer reads an order’s events in the order they happened. That is the rule from <em>Designing Events & Topics</em>.',
        'Values are Avro, checked by Schema Registry. Every record also carries the same five headers, such as an event id and a trace id.',
      ],
      callout: {
        kind: 'tip',
        text: 'Set <code>auto.create.topics.enable=false</code> on the brokers. A typo in a service’s config then fails loudly instead of creating a stray topic.',
      },
      changes: [
        '+ Topic sales.order.events, keyed by order_id',
        '+ Schema Registry checks every Avro schema',
        '+ The same five headers on every record',
      ],
      metrics: { partitions: null, isr: null, lost: 0, lag: null },
      scene: scene(
        {
          checkout: checkout(204, { sub: 'Avro + headers' }),
          registry: box(414, 82, 'Schema Registry', { icon: 'registry', tone: 'teal', sub: 'BACKWARD', w: 168 }),
          orders: ordersTopic(204, 6, {
            keys: ['Ap', 'Bp', 'A$', 'Cp', 'As', 'B$'],
            cells: { 0: 'hot', 2: 'hot', 4: 'hot' },
          }),
          ...consumers(),
          rec: panel(232, 424, 'One record', [
            '> key     order_id',
            'value   Avro, one schema per type',
            'headers event-id, event-type,',
            '        event-time, source, trace-id',
          ], { w: 288 }),
          why: panel(518, 424, 'Topic rules', [
            '+ BACKWARD: upgrade readers first',
            '+ TopicRecordNameStrategy',
            '+ auto.create.topics.enable=false',
            '# Ap placed · A$ paid · As shipped',
          ], { w: 256 }),
        },
        {
          reg: link('checkout', 'registry', { fromSide: 't', toSide: 'l', label: 'schema' }),
          in: link('checkout', 'orders'),
          ...fanOutLinks('orders'),
        },
        [
          { path: ['reg'], kind: 'fetch', bounce: true, rate: 0.4 },
          { path: ['in'], keys: ['A', 'B', 'C'], rate: 0.9 },
          ...fanOutFlows(['A', 'B', 'C'], 0.6),
        ],
      ),
    },
    {
      short: 'Size it',
      chapter: 'technique',
      title: '12 partitions, 3 replicas, 3 zones',
      body: [
        'Now size the topic. <b>12 partitions</b> put about 417 orders a second on each and split evenly over 3 brokers. A consumer group can grow to 12 instances.',
        'Billing is the slowest reader. A charge waits about 200 ms for the payment gateway, so one at a time an instance manages 5 a second, not 417. Each instance runs many charges at once, one queue per order (<em>Ordering Guarantees</em>).',
        'Every partition has <b>3 replicas</b>, one per zone, and <code>min.insync.replicas=2</code>. An <code>acks=all</code> write is acknowledged when every in-sync replica has it, and never with fewer than two.',
      ],
      callout: {
        kind: 'insight',
        text: 'Three copies with a minimum of two is the usual pair. One zone can fail and writes continue, yet no write is ever acknowledged on a single copy.',
      },
      changes: [
        '~ View: inside the cluster, one partition of twelve',
        '+ 12 partitions over 3 brokers in 3 zones',
        '+ 3 replicas each, min.insync.replicas=2',
      ],
      metrics: { partitions: 12, isr: '3 / 3', lost: 0, lag: null },
      scene: scene(
        {
          checkout: checkout(130, { sub: 'acks=all' }),
          ...brokers(false),
          cfg: panel(692, 190, 'sales.order.events', [
            '> partitions = 12',
            '> replication.factor = 3',
            '> min.insync.replicas = 2',
            '# broker.rack: 1 replica/AZ',
            '# retention.ms: 7 days',
          ], { w: 200 }),
        },
        {
          in: link('checkout', 'b1', { label: 'produce' }),
          rep_b: link('b1', 'b2', { fromSide: 'b', fromShift: -30, toSide: 't', tone: 'teal', label: 'replicate' }),
          rep_c: link('b1', 'b3', { fromSide: 'b', fromShift: 30, toSide: 't', tone: 'teal', label: 'replicate' }),
        },
        [
          { path: ['in'], bounce: true, rate: 0.9 },
          { path: ['rep_b'], kind: 'repl', rate: 0.9 },
          { path: ['rep_c'], kind: 'repl', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Dual write',
      chapter: 'problem',
      title: 'Postgres and Kafka can disagree',
      body: [
        'The topic is safe. The way into it is not. Checkout commits the order row to Postgres, then calls <code>producer.send()</code>. Those are two systems with no shared transaction.',
        'If Checkout crashes between the two, order 1042 is in the database and never reaches Kafka. Billing never charges it and Shipping never packs it.',
        'Sending first only flips the bug: Kafka gets an order that Postgres then rolls back.',
      ],
      callout: {
        kind: 'warn',
        text: '<code>acks=all</code> and retries protect a record once it has been sent. They cannot make a database commit and a send happen together.',
      },
      changes: [
        '~ View: back to the topic and its readers',
        '+ Checkout writes to Orders DB, then to Kafka',
        '− A crash between the two drops order 1042',
        '~ Lost orders 0 → 1',
      ],
      metrics: { partitions: 12, isr: '3 / 3', lost: { v: 1, tone: 'bad' }, lag: 0 },
      scene: scene(
        {
          checkout: checkout(150, { sub: 'writes twice', tags: [tag('crashes between', 'red')] }),
          ordersDb: ordersDb({ sub: 'Postgres', tags: [tag('1042 committed', 'green')] }),
          orders: ordersTopic(150, 4, { sub: '12 partitions · RF 3', keys: 'ABCA' }),
          ...consumers(),
          prob: panel(436, 424, 'Why a dual write breaks', [
            '1. COMMIT order 1042 in Postgres',
            '2. Checkout crashes before send()',
            '! the DB has 1042, the log does not',
            '! Billing and Shipping never hear',
          ], { w: 300 }),
        },
        {
          toDb: link('checkout', 'ordersDb', { fromSide: 'b', toSide: 't', label: '1. COMMIT', tone: 'violet' }),
          in: link('checkout', 'orders', { style: 'fail', label: '2. send() lost' }),
          ...fanOutLinks('orders'),
        },
        [
          { path: ['toDb'], kind: 'query', bounce: true, rate: 0.6 },
          { path: ['in'], kind: 'fail', rate: 0.7 },
          ...fanOutFlows(['A', 'B', 'C'], 0.4),
        ],
      ),
    },
    {
      short: 'Outbox + CDC',
      chapter: 'solution',
      title: 'An outbox row, relayed by Debezium',
      body: [
        'Checkout stops calling Kafka. In <b>one database transaction</b> it inserts the order row and a row in an <span class="term">outbox</span> table. Both commit or neither does.',
        '<b>Debezium</b>, a Connect source connector, reads the Postgres write-ahead log (WAL) and publishes each outbox row to <code>sales.order.events</code>. A committed order can no longer be missing from Kafka.',
        'Delivery is <b>at least once</b>. Connect retries with <code>acks=all</code> until a write is acknowledged, and after a crash Debezium may publish a row twice.',
      ],
      callout: {
        kind: 'insight',
        text: 'The outbox removes the lost order, not the duplicate. This is <em>CDC & the Outbox Pattern</em> in one picture. The next step deals with the repeats.',
      },
      changes: [
        '− Checkout no longer calls send()',
        '+ Outbox row in the same transaction as the order',
        '+ Debezium reads the WAL and produces',
        '~ Lost orders 1 → 0',
      ],
      metrics: { partitions: 12, isr: '3 / 3', lost: { v: 0, tone: 'good' }, lag: 0 },
      scene: scene(
        {
          checkout: checkout(150, { sub: 'one DB txn' }),
          ordersDb: ordersDb({ tags: [tag('order + outbox', 'green')] }),
          cdc: cdc({ tags: [tag('at least once', 'amber')] }),
          orders: ordersTopic(150, 5, { sub: '12 partitions · RF 3', keys: 'ABCAB', cells: { 4: 'hot' } }),
          ...consumers(),
          sol: panel(470, 428, 'Outbox + Connect producer', [
            '+ 1 DB txn: order + outbox row',
            '+ Debezium tails the Postgres WAL',
            '> acks=all, retries until acked',
            '! a restart can publish a row twice',
          ], { w: 280 }),
        },
        {
          ...outboxLinks(true),
          ...fanOutLinks('orders'),
        },
        [
          { path: ['toDb'], kind: 'query', bounce: true, rate: 0.7 },
          { path: ['wal'], kind: 'query', rate: 0.7 },
          { path: ['in'], keys: ['A', 'B', 'C'], bounce: true, rate: 0.7 },
          ...fanOutFlows(['A', 'B', 'C'], 0.6),
        ],
      ),
    },
    {
      short: 'Charge once',
      chapter: 'technique',
      title: 'Charge once, then publish OrderPaid',
      body: [
        'Billing can now receive the same <code>OrderPlaced</code> twice: after a Debezium restart, or after its own crash before an offset commit.',
        'It must not charge twice, so the charge is made <b>idempotent</b>. Billing sends the <code>order_id</code> to the payment gateway as the idempotency key. A repeat does not charge again.',
        'After the charge, Billing produces <code>OrderPaid</code> to the same topic with the same key. It lands behind <code>OrderPlaced</code> in the same partition.',
      ],
      callout: {
        kind: 'tip',
        text: 'Commit the offset last: charge, publish <code>OrderPaid</code>, then commit. After a crash Billing repeats all three. The key makes the second charge a no-op, but <code>OrderPaid</code> may appear twice, so its readers must expect that.',
      },
      changes: [
        '+ Billing charges with order_id as the idempotency key',
        '+ Billing publishes OrderPaid, keyed by order_id',
        '~ A$, B$, C$ follow Ap, Bp, Cp in the log',
      ],
      metrics: { partitions: 12, isr: '3 / 3', lost: 0, lag: 0 },
      scene: scene(
        {
          checkout: checkout(150, { sub: 'one DB txn' }),
          ordersDb: ordersDb(),
          cdc: cdc(),
          orders: ordersTopic(150, 6, {
            keys: ['Ap', 'Bp', 'Cp', 'A$', 'B$', 'C$'],
            cells: { 3: 'hot', 4: 'hot', 5: 'hot' },
            marks: [mark(6, 'billing', 'green')],
          }),
          ...consumers({ billing: { sub: 'charges once' } }),
          pay: panel(470, 428, 'Billing: charge once', [
            '> idempotency key = order_id',
            '+ repeat → no second charge',
            '+ OrderPaid, key = order_id',
            '> charge → publish → commit',
          ], { w: 280 }),
        },
        {
          ...outboxLinks(),
          rb: link('orders', 'billing', { tone: 'green', fromShift: 8, toShift: 12, mid: 0.65 }),
          paid: link('billing', 'orders', { fromSide: 'l', fromShift: -12, toSide: 'r', toShift: -10, mid: 0.35, tone: 'amber', label: 'OrderPaid' }),
          rs: link('orders', 'shipping', { tone: 'teal' }),
          re: link('orders', 'email', { tone: 'pink' }),
          rj: link('orders', 'jdbc', { tone: 'violet' }),
        },
        [
          ...outboxFlows(0.6),
          { path: ['rb'], keys: ['A', 'B', 'C'], rate: 0.7 },
          { path: ['paid'], kind: 'txn', rate: 0.6 },
          { path: ['rs'], keys: ['A', 'B', 'C'], rate: 0.5 },
          { path: ['re'], keys: ['A', 'B', 'C'], rate: 0.5 },
        ],
      ),
    },
    {
      short: 'Retry & DLQ',
      chapter: 'technique',
      title: 'Retry topics and a dead letter queue',
      body: [
        'Some charges fail. If Billing retried in place, every order behind the failing one in that partition would wait.',
        'A record that can never succeed, such as a malformed payload, goes straight to <code>sales.order.dlq</code>. A gateway timeout goes to <code>sales.order.retry.5s</code>, then <code>retry.1m</code>, then to the DLQ. Billing commits and moves on.',
        'Retry topics break per-key order (<em>Poison Pills, Retries & DLQs</em>). Billing can accept that: it acts only on <code>OrderPlaced</code>, so nothing it reads can overtake a delayed charge.',
      ],
      callout: {
        kind: 'warn',
        text: 'Alert on every record that lands in <code>sales.order.dlq</code>, and keep a runbook for fixing and replaying them. An unread DLQ is a lost order.',
      },
      changes: [
        '+ Timeouts go to retry topics: 5 s, then 1 min',
        '+ Malformed records go straight to sales.order.dlq',
        '+ Three failed tries end in the DLQ too',
      ],
      metrics: { partitions: 12, isr: '3 / 3', lost: 0, lag: 0 },
      scene: scene(
        {
          checkout: checkout(100, { sub: 'one DB txn' }),
          ordersDb: ordersDb(),
          cdc: cdc(),
          orders: ordersTopic(100, 6, { sub: 'main flow keeps moving', keys: 'ABCABC' }),
          retry: log(414, 214, 'sales.order.retry.5s', {
            slots: 5,
            labelAt: 'top',
            sub: 'then retry.1m',
            to: 2,
            keys: 'DF',
            tone: 'amber',
          }),
          dlq: log(414, 322, 'sales.order.dlq', {
            slots: 5,
            labelAt: 'top',
            sub: 'parked for a human',
            to: 1,
            keys: 'E',
            cells: { 0: 'hot' },
            tone: 'red',
          }),
          ...consumers(),
          dlqNote: panel(474, 432, 'Billing: where failures go', [
            '! retry in place: partition waits',
            '+ timeout → retry.5s → retry.1m',
            '+ malformed → sales.order.dlq',
            '+ 3 failed tries → sales.order.dlq',
          ], { w: 300 }),
        },
        {
          ...outboxLinks(),
          ...fanOutLinks('orders', 0.84),
          toRetry: link('billing', 'retry', { fromSide: 'l', fromShift: 18, toSide: 'r', mid: 0.55, tone: 'amber', label: 'timeout', labelAt: 0.87 }),
          bad: link('billing', 'dlq', { fromSide: 'l', fromShift: 18, toSide: 'r', mid: 0.3, tone: 'red', label: 'malformed', labelAt: 0.86 }),
          toDlq: link('retry', 'dlq', { fromSide: 'b', toSide: 't', fromShift: 45, toShift: 45, tone: 'red', label: 'after 3×' }),
        },
        [
          ...outboxFlows(0.6),
          ...fanOutFlows(['A', 'B', 'C'], 0.5),
          { path: ['toRetry'], kind: 'dup', rate: 0.5 },
          { path: ['bad'], kind: 'fail', rate: 0.3 },
        ],
      ),
    },
    {
      short: 'Fan-out',
      chapter: 'technique',
      title: 'A group per team, and a sink that upserts',
      body: [
        'Every reader is its own consumer group with its own offsets. Shipping, Email and the warehouse sink read at their own pace, and none can slow Billing down.',
        'A new <b>Fraud check</b> service joins the same way: a new <code>group.id</code>, and no change to anyone else.',
        'The warehouse copy is a Connect <b>JDBC sink</b>. It is at least once too, so it upserts by <code>order_id</code>: a repeat overwrites the same row instead of adding one.',
      ],
      callout: {
        kind: 'tip',
        text: 'A new group chooses where to start with <code>auto.offset.reset</code>: <code>earliest</code> for the seven days still in the topic, <code>latest</code> for new orders only.',
      },
      changes: [
        '− Retry topics and DLQ not shown (still there)',
        '+ Fraud check: a fifth group, nothing else changes',
        '+ JDBC sink upserts by order_id into the Warehouse DB',
      ],
      metrics: { partitions: 12, isr: '3 / 3', lost: 0, lag: 0 },
      scene: scene(
        {
          checkout: checkout(150, { sub: 'one DB txn' }),
          ordersDb: ordersDb(),
          cdc: cdc(),
          orders: ordersTopic(150, 7, {
            sub: '12 partitions · 5 groups',
            keys: ['Ap', 'Bp', 'A$', 'Cp', 'B$', 'As', 'Bs'],
          }),
          fraud: box(414, 262, 'Fraud check', { icon: 'shield', tone: 'blue', sub: 'group: fraud', w: 148, tags: [tag('new · caught up', 'green')] }),
          ...consumers(),
          warehouse: warehouse(),
          whNote: panel(470, 432, 'JDBC sink connector', [
            '> insert.mode = upsert',
            '> pk.mode = record_key',
            '> pk.fields = order_id',
            '# repeat → same row, no duplicate',
          ], { w: 260 }),
        },
        {
          ...outboxLinks(),
          ...fanOutLinks('orders'),
          rf: link('orders', 'fraud', { fromSide: 'b', toSide: 't', tone: 'blue' }),
          toWh: link('jdbc', 'warehouse', { fromSide: 'b', toSide: 't', tone: 'violet' }),
        },
        [
          ...outboxFlows(0.7),
          ...fanOutFlows(['A', 'B', 'C'], 0.6),
          { path: ['rf'], keys: ['A', 'B', 'C'], rate: 0.6 },
          { path: ['toWh'], kind: 'query', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'Failure drill',
      chapter: 'tradeoff',
      title: 'Drill: a zone goes dark and Email slows down',
      body: [
        'Now break it. Zone b loses power and takes Broker 2 with it. At the same moment Email’s mail provider stalls.',
        'Every partition still has replicas in zones a and c. The ISR shrinks from 3 to 2, which still meets <code>min.insync.replicas=2</code>: writes continue and nothing acknowledged is lost. Partitions Broker 2 led get a new leader within seconds.',
        'Email falls 1,850 records behind. That lag is Email’s alone: every other group stays at 0, and Email catches up from the log later.',
      ],
      callout: {
        kind: 'insight',
        text: 'There is no slack left. One more broker down and <code>acks=all</code> writes stop: the design refuses an order it cannot keep on two disks.',
      },
      changes: [
        '~ View: inside the cluster again',
        '− Zone b and Broker 2 are down: ISR 3 → 2',
        '~ Email lags 1,850 records; the other groups stay at 0',
        '~ Lost orders stays 0',
      ],
      metrics: {
        partitions: 12,
        isr: { v: '2 / 3', tone: 'warn' },
        lost: { v: 0, tone: 'good' },
        lag: { v: 1850, tone: 'warn' },
      },
      scene: scene(
        {
          cdc: box(80, 130, 'Debezium', { icon: 'connector', tone: 'pink', sub: 'acks=all', w: 140 }),
          ...brokers(true),
          ...consumers({
            billing: { sub: 'lag 0' },
            shipping: { sub: 'lag 0' },
            email: { sub: 'lag 1,850', state: 'hot', load: 0.92 },
            jdbc: { sub: 'lag 0' },
          }),
          drill: panel(396, 424, 'Drill: AZ b down, Email slow', [
            '+ ISR 2 ≥ min.insync.replicas 2',
            '+ acks=all still acked, 0 lost',
            '! one more broker down: no writes',
            '# Email lag 1,850; other groups 0',
          ], { w: 300 }),
        },
        {
          in: link('cdc', 'b1', { label: 'produce' }),
          rep_b: link('b1', 'b2', { fromSide: 'b', fromShift: -30, toSide: 't', style: 'fail', label: 'offline' }),
          rep_c: link('b1', 'b3', { fromSide: 'b', fromShift: 30, toSide: 't', tone: 'teal', label: 'replicate' }),
          rb: link('b1', 'billing', { tone: 'green', mid: 0.8 }),
          rs: link('b1', 'shipping', { tone: 'teal', mid: 0.8 }),
          re: link('b1', 'email', { tone: 'pink', mid: 0.8, style: 'dashed' }),
          rj: link('b1', 'jdbc', { tone: 'violet', mid: 0.8 }),
        },
        [
          { path: ['in'], bounce: true, rate: 0.9 },
          { path: ['rep_c'], kind: 'repl', rate: 0.9 },
          { path: ['rep_b'], kind: 'fail', rate: 0.4 },
          { path: ['rb'], keys: ['A', 'B', 'C'], rate: 0.7 },
          { path: ['rs'], keys: ['A', 'B', 'C'], rate: 0.7 },
          { path: ['re'], keys: ['A'], rate: 0.25, speed: 90 },
          { path: ['rj'], keys: ['A', 'B', 'C'], rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Lock & watch',
      chapter: 'technique',
      title: 'Before launch: lock it down and watch it',
      body: [
        'Two checks remain before real orders flow. First, who may do what. All traffic uses <b>TLS</b>, every service authenticates, and <b>ACLs</b> grant the minimum. Only Debezium, Billing and Shipping may write order events. Each team reads with its own group.',
        'Second, what wakes someone up. The panel lists five alerts, one per failure this design can hit: a partition without a leader, a broker down, a parked order, a stuck reader, a failed send.',
      ],
      callout: {
        kind: 'tip',
        text: '<code>OfflinePartitionsCount</code> above 0 means some partition has no leader, so its orders are not flowing. Page at once.',
      },
      changes: [
        '~ Zone b is back: ISR 3 / 3, Email lag 0',
        '+ TLS, authentication and one ACL set per service',
        '+ Five alerts, each tied to a failure seen earlier',
      ],
      metrics: { partitions: 12, isr: '3 / 3', lost: 0, lag: 0 },
      scene: scene(
        {
          cdc: box(80, 140, 'Debezium', { icon: 'connector', tone: 'pink', sub: 'may write', w: 140 }),
          billing: box(80, 268, 'Billing', { icon: 'card', tone: 'green', sub: 'read + write', w: 140 }),
          sec: box(374, 80, 'TLS + auth + ACLs', { icon: 'lock', tone: 'teal', sub: 'mTLS or SASL/SCRAM', w: 196 }),
          orders: ordersTopic(204, 7, { sub: 'encrypted · ACL-protected', keys: 'ABCABCA' }),
          ops: panel(666, 190, 'Alerts that page', [
            '! OfflinePartitionsCount > 0',
            '! UnderReplicatedPartitions > 0',
            '! records in sales.order.dlq',
            '> consumer lag above its limit',
            '> producer record-error-rate > 0',
          ], { w: 244 }),
          acl: panel(374, 404, 'ACLs: the minimum each needs', [
            '+ Debezium  WRITE order events',
            '+ Billing   READ + WRITE, group',
            '+ Shipping  READ + WRITE, group',
            '+ Email     READ, group email',
          ], { w: 304 }),
        },
        {
          d_in: link('cdc', 'orders', { label: 'TLS', labelAt: 0.2, tone: 'teal', toShift: -5, mid: 0.6 }),
          b_in: link('billing', 'orders', { label: 'TLS', labelAt: 0.2, tone: 'teal', toShift: 5, mid: 0.6 }),
          mon: link('orders', 'ops', { tone: 'amber', style: 'dashed' }),
        },
        [
          { path: ['d_in'], keys: ['A', 'B'], rate: 0.7 },
          { path: ['b_in'], kind: 'txn', rate: 0.5 },
          { path: ['mon'], kind: 'fetch', bounce: true, rate: 0.6 },
        ],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap',
      body: [
        `<ul class="takeaways">
          <li>One topic per entity: <code>sales.order.events</code>, keyed by <code>order_id</code>, keeps each order’s events in sequence.</li>
          <li><b>12 partitions</b>, <b>3 replicas</b> in 3 zones and <code>min.insync.replicas=2</code>: a zone can fail, and no write is acknowledged on one copy.</li>
          <li>An <b>outbox</b> row relayed by Debezium replaces the dual write. Delivery is at least once.</li>
          <li>So consumers are idempotent: Billing charges with <code>order_id</code> as the idempotency key, and the warehouse sink <b>upserts</b>.</li>
          <li>Failed records leave the main flow through <b>retry topics and a DLQ</b>. Before launch come ACLs and five alerts.</li>
        </ul>`,
      ],
      callout: {
        kind: 'next',
        text: 'Next up: <b>Design Clickstream Analytics</b>. At 500,000 events a second the priorities flip from zero loss to throughput and cost.',
      },
      changes: ['~ The whole pipeline in one picture'],
      metrics: { partitions: 12, isr: '3 / 3', lost: 0, lag: 0 },
      scene: scene(
        {
          checkout: checkout(150, { sub: 'one DB txn' }),
          ordersDb: ordersDb(),
          cdc: cdc(),
          orders: ordersTopic(150, 7, { sub: '12 partitions · RF 3 · 7 days', keys: 'ABCABCA' }),
          dlq: log(414, 290, 'sales.order.dlq', { slots: 4, labelAt: 'top', sub: 'after the retry topics', to: 1, keys: 'E', tone: 'red' }),
          ...consumers(),
          warehouse: warehouse(),
        },
        {
          ...outboxLinks(),
          ...fanOutLinks('orders'),
          toDlq: link('billing', 'dlq', { fromSide: 'l', fromShift: 18, toSide: 'r', mid: 0.35, tone: 'red', style: 'dashed' }),
          toWh: link('jdbc', 'warehouse', { fromSide: 'b', toSide: 't', tone: 'violet' }),
        },
        [
          ...outboxFlows(0.7),
          ...fanOutFlows(['A', 'B', 'C'], 0.6),
          { path: ['toWh'], kind: 'query', rate: 0.6 },
        ],
      ),
    },
  ],
};
