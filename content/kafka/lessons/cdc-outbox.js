import { box, log, panel, link, tag, scene } from '../../../engine/kit.js';

// Checkout and Postgres on the left, Debezium in the middle, the orders log
// and Billing on the right. The bug is two writes. The fix is one.
const checkout = (o = {}) => box(96, 118, 'Checkout', { icon: 'cart', tone: 'orange', sub: 'place order', w: 172, ...o });
const db = (o = {}) => box(96, 300, 'Orders DB', { icon: 'db', tone: 'violet', sub: 'Postgres', w: 172, ...o });
const cdc = (o = {}) => box(330, 300, 'Debezium', { icon: 'connector', tone: 'pink', sub: 'source connector', w: 160, ...o });
const orders = (to, o = {}) => log(600, 168, 'orders', { slots: 5, labelAt: 'top', sub: 'OrderPlaced', to, ...o });
const billing = (o = {}) => box(600, 360, 'Billing', { icon: 'card', tone: 'green', sub: 'consumer', w: 146, ...o });
// While Checkout still produces (steps 1–3), the panel sits low, out of the produce link's way.
const info = (title, lines, y = 118) => panel(340, y, title, lines, { w: 250 });

const dual = (o = {}) => ({
  dbw: link('checkout', 'db', { fromSide: 'b', toSide: 't', tone: 'violet', label: 'commit', ...o.dbw }),
  kw: link('checkout', 'orders', { label: 'produce', ...o.kw }),
});

export default {
  id: 'cdc-outbox',
  title: 'CDC & the Outbox Pattern',
  summary: 'One database transaction should be the only write. A connector turns that commit into the Kafka record.',
  minutes: 11,
  level: 'intermediate',
  metrics: [
    { key: 'writes', label: 'Writes per order' },
    { key: 'lost', label: 'Lost events', better: 'lower' },
    { key: 'phantoms', label: 'Phantoms', better: 'lower' },
    { key: 'slot', label: 'WAL retained', unit: 'GB', better: 'lower' },
  ],
  legend: ['record', 'ack', 'fail'],
  goals: [
    { text: 'Why writing to a database and to Kafka can lose one of the two', step: 2 },
    { text: 'How an outbox row in the same transaction removes that window', step: 4 },
    { text: 'How a CDC connector turns the database log into Kafka records', step: 5 },
    { text: 'Why consumers must still be idempotent', step: 7 },
    { text: 'Why a stopped connector can fill the database disk', step: 8 },
  ],
  quiz: [
    {
      q: 'Checkout commits order 1042 to Postgres and crashes before it calls <code>send()</code>. Its producer is idempotent with <code>acks=all</code>. What does Kafka hold?',
      options: ['The record: an idempotent producer retries until the ack', 'Nothing: the produce never started, so nothing is retried', 'A duplicate: the restarted Checkout sends it a second time'],
      answer: 1,
      why: 'Idempotence and <code>acks=all</code> protect a produce that was attempted. Here the process died between two separate writes, and nothing remembers that the second one is still owed.',
    },
    {
      q: 'With the outbox, Checkout’s transaction inserts the order row and the outbox row, and then rolls back. What does Debezium publish?',
      options: ['Nothing: a rolled-back transaction never reaches the connector', 'OrderPlaced, because the insert was already written to the WAL', 'OrderPlaced first, and a correction event after the rollback'],
      answer: 0,
      why: 'Both rows live in one transaction, so they commit or vanish together, and the connector is only handed committed changes. That is what closes the phantom.',
    },
    {
      q: 'Debezium appends <code>OrderPlaced</code> for 1042 and crashes before it saves its position. What makes sure the customer is charged once?',
      options: ['Nothing more is needed: the outbox makes delivery exactly once', 'Compaction on the orders topic removes the repeated record', 'Billing treats a second OrderPlaced for 1042 as already done'],
      answer: 2,
      why: 'After the restart the connector publishes the event again: delivery is at least once. Only an idempotent consumer turns that into one charge. Compaction keeps the latest record per key, and a consumer may read both before it runs.',
    },
    {
      q: 'The Debezium connector has been stopped for a day while orders keep coming in. What is in danger first?',
      options: ['Kafka: the orders topic runs past its retention', 'Postgres: the slot keeps WAL until the disk is full', 'Billing: its consumer group expires while idle'],
      answer: 1,
      why: 'The replication slot makes Postgres keep every WAL file the connector has not read yet. The events are safe in the outbox and the WAL, but the database disk fills, and a full disk stops Checkout.',
    },
  ],
  steps: [
    {
      short: 'Two writes',
      chapter: 'setup',
      title: 'Checkout commits, then publishes',
      body: [
        'The order is real when the row is in Postgres. Shipping and Billing do not read Postgres. They read <code>orders</code>. So Checkout does two things: commit the row, then <code>send()</code> an <code>OrderPlaced</code> record.',
        'On the happy path both happen, a few milliseconds apart. The row and the record describe the same order. Nothing in either system knows about the other write.',
      ],
      callout: { kind: 'insight', text: 'Two successful calls are not one action. Between them the process can die, the network can drop the produce, or the database can roll back.' },
      metrics: { writes: 2, lost: 0, phantoms: 0, slot: null },
      scene: scene(
        {
          checkout: checkout(),
          db: db({ tags: [tag('row 1042', 'green')] }),
          cdc: cdc({ state: 'dim', sub: 'not in this design' }),
          orders: orders(3),
          billing: billing(),
          info: info('Per order', ['1. INSERT INTO orders', '2. producer.send(OrderPlaced)', '# nothing joins the two'], 420),
        },
        {
          ...dual(),
          out: link('orders', 'billing', { tone: 'green', fromSide: 'b', toSide: 't' }),
        },
        [
          { path: ['dbw'], rate: 0.6 },
          { path: ['kw'], bounce: true, rate: 0.6 },
          { path: ['out'], rate: 0.5 },
        ],
      ),
    },
    {
      short: 'Lost event',
      chapter: 'problem',
      title: 'The commit landed and the produce did not',
      body: [
        'Postgres commits order 1042. Then Checkout crashes before the produce, or the produce keeps failing until <code>delivery.timeout.ms</code> runs out. The row is durable. The record does not exist.',
        'Billing never charges, Shipping never ships, and the orders table says the order exists. Retrying the request creates a second row or a confused customer. The two systems have diverged, and neither one can see it.',
      ],
      callout: { kind: 'warn', text: 'An idempotent producer does not help. It dedupes a produce that is retried. Here the produce never started, and the database write already finished.' },
      changes: ['+ Order 1042 committed in Postgres', '− Produce never acknowledged', '~ Billing and Shipping will never see it'],
      metrics: { writes: 2, lost: { v: 1, tone: 'bad' }, phantoms: 0, slot: null },
      scene: scene(
        {
          checkout: checkout({ state: 'down', sub: 'crashed after commit' }),
          db: db({ tags: [tag('row 1042', 'green')] }),
          cdc: cdc({ state: 'dim' }),
          orders: orders(3, { sub: 'no 1042' }),
          billing: billing({ tags: [tag('never told', 'red')] }),
          info: info('After the crash', ['+ orders row 1042 committed', '! Kafka has no OrderPlaced', '# the two stores disagree'], 420),
        },
        dual({ kw: { style: 'fail' } }),
        [{ path: ['kw'], kind: 'fail', rate: 0.5 }],
      ),
    },
    {
      short: 'Phantom',
      chapter: 'problem',
      title: 'The record landed and the transaction rolled back',
      body: [
        'Swap the two writes and the failure flips. Checkout produces <code>OrderPlaced</code> first and gets the ack. Then the database transaction rolls back: a constraint, a deadlock, a cancelled payment.',
        'Kafka now has an order that Postgres refused. Billing charges a card for a row that does not exist. Deleting the record is not possible. You can only append a correction, and every consumer has to understand it.',
      ],
      callout: { kind: 'warn', text: 'Publishing before the commit, after the commit, or “in parallel” are the same design. Two writes, two outcomes.' },
      changes: ['+ OrderPlaced acked in Kafka', '− Database transaction rolled back', '~ Billing will act on an order that does not exist'],
      metrics: { writes: 2, lost: 1, phantoms: { v: 1, tone: 'bad' }, slot: null },
      scene: scene(
        {
          checkout: checkout({ tags: [tag('txn rolled back', 'red')] }),
          db: db({ tags: [tag('no row', 'red')], sub: 'rollback' }),
          cdc: cdc({ state: 'dim' }),
          orders: orders(4, { cells: { 3: 'hot' }, sub: '1042, but no row' }),
          billing: billing({ tags: [tag('will charge', 'red')] }),
          info: info('The other way round', ['+ OrderPlaced is in the log', '! INSERT rolled back', '# you cannot un-append offset 3'], 420),
        },
        {
          ...dual({ dbw: { style: 'fail', label: 'rollback' } }),
          out: link('orders', 'billing', { tone: 'green', fromSide: 'b', toSide: 't' }),
        },
        [
          { path: ['kw'], bounce: true, rate: 0.5 },
          { path: ['out'], rate: 0.5 },
        ],
      ),
    },
    {
      short: 'One txn',
      chapter: 'solution',
      title: 'The outbox row commits with the order',
      body: [
        'Checkout writes two rows in one transaction: the order, and a row in an <span class="term">outbox</span> table. The outbox row holds the event that other services need: type <code>OrderPlaced</code>, key <code>1042</code>, and the payload. Commit saves both, or rollback drops both.',
        'Checkout does not call the producer. There is nothing left to do after the commit that can half-finish. The database is the only write.',
      ],
      callout: { kind: 'insight', text: 'The outbox is not a queue the application sends from. It is a table whose insert is part of the business transaction. Sending comes next, from the database log.' },
      changes: ['+ outbox row inserted in the same transaction as the order', '− Checkout no longer calls the producer', '~ A crash cannot save one and lose the other'],
      metrics: { writes: { v: 1, tone: 'good' }, lost: 1, phantoms: 1, slot: null },
      scene: scene(
        {
          checkout: checkout({ sub: 'one transaction' }),
          db: db({ sub: 'orders + outbox', tags: [tag('one commit', 'green')] }),
          cdc: cdc({ state: 'dim', sub: 'next step' }),
          orders: orders(3, { state: 'dim', sub: 'not written yet' }),
          billing: billing({ state: 'dim' }),
          info: info('BEGIN … COMMIT', ['> INSERT orders 1042', '> INSERT outbox OrderPlaced', '+ both rows, or neither']),
        },
        { dbw: link('checkout', 'db', { fromSide: 'b', toSide: 't', tone: 'violet', label: 'one txn' }) },
        [{ path: ['dbw'], rate: 0.6 }],
      ),
    },
    {
      short: 'Read the WAL',
      chapter: 'technique',
      title: 'Debezium reads the commit from the database log',
      body: [
        'Postgres writes every change to a log of its own before it applies it: the <span class="term">write-ahead log</span> (WAL). Reading that log and publishing each change is <span class="term">change data capture</span> (CDC). Debezium, an open-source source connector for Kafka Connect, does it. It follows the WAL through a <span class="term">replication slot</span>, a bookmark that Postgres keeps for it, and appends each outbox insert to Kafka.',
        'The application has no second write. If Checkout crashes after the commit, the row is in the WAL and the connector still publishes it. A transaction that rolls back is never handed to the connector, so there is no phantom either.',
      ],
      callout: { kind: 'tip', text: 'Capture the outbox table, not every column of every business table. The outbox is the event you meant to publish. The rest of the schema is not a public API.' },
      changes: ['+ Debezium follows the Postgres WAL through a replication slot', '+ Committed outbox rows become orders records', '~ Lost events 1 → 0, phantoms 1 → 0: neither can happen now'],
      metrics: { writes: 1, lost: { v: 0, tone: 'good' }, phantoms: { v: 0, tone: 'good' }, slot: 1 },
      scene: scene(
        {
          checkout: checkout({ sub: 'one transaction' }),
          db: db({ sub: 'orders + outbox', tags: [tag('committed', 'green')] }),
          cdc: cdc({ tags: [tag('reading WAL', 'green')] }),
          orders: orders(4, { cells: { 3: 'hot' } }),
          billing: billing(),
          info: info('Path of order 1042', ['> same txn: order + outbox', '> WAL → Debezium', '+ orders offset 3 OrderPlaced']),
        },
        {
          dbw: link('checkout', 'db', { fromSide: 'b', toSide: 't', tone: 'violet' }),
          wal: link('db', 'cdc', { tone: 'pink', label: 'WAL' }),
          pub: link('cdc', 'orders', { label: 'append' }),
          out: link('orders', 'billing', { tone: 'green', fromSide: 'b', toSide: 't' }),
        },
        [
          { path: ['dbw'], rate: 0.5 },
          { path: ['wal', 'pub'], rate: 0.6 },
          { path: ['out'], rate: 0.5 },
        ],
      ),
    },
    {
      short: 'Router',
      chapter: 'technique',
      title: 'One table becomes many topics',
      body: [
        'The outbox is one table, and its events belong on different topics. Debezium’s <span class="term">outbox event router</span>, a single message transform, sorts them by columns that Checkout wrote in the transaction. <code>aggregatetype</code> picks the topic, <code>aggregateid</code> becomes the record key, and <code>payload</code> becomes the value.',
        'Order 1042 lands on <code>orders</code> with key <code>1042</code>, so every later event for that order goes to the same partition. A customer event in the same table is routed to <code>customers</code>, with no extra code in Checkout.',
      ],
      callout: { kind: 'tip', text: 'The key is the id of the thing whose events must stay in sequence, the rule from <em>Designing Events & Topics</em>. Here that is the order id. Use the customer id only if one customer’s orders must be ordered against each other.' },
      changes: ['+ Router: aggregatetype → topic, aggregateid → key', '~ Order 1042 lands on orders, keyed by 1042', '~ A second event type can route elsewhere from the same table', '− Billing, out of view for this step'],
      metrics: { writes: 1, lost: 0, phantoms: 0, slot: 1 },
      scene: scene(
        {
          checkout: checkout({ sub: 'one transaction' }),
          db: db({ sub: 'one outbox table' }),
          cdc: cdc({ sub: 'event router', tags: [tag('route by type', 'green')] }),
          orders: orders(4, { cells: { 3: 'hot' }, sub: 'key = 1042' }),
          customers: log(600, 268, 'customers', { slots: 4, labelAt: 'top', sub: 'other types', to: 2, keys: 'DE' }),
          info: info('Outbox row → record', ['> aggregatetype  order  → topic', '> aggregateid    1042   → key', '  type           OrderPlaced', '> payload        {…}    → value']),
        },
        {
          dbw: link('checkout', 'db', { fromSide: 'b', toSide: 't', tone: 'violet' }),
          wal: link('db', 'cdc', { tone: 'pink', label: 'WAL' }),
          pub: link('cdc', 'orders'),
          pub2: link('cdc', 'customers', { mid: 0.4 }),
        },
        [
          { path: ['wal', 'pub'], rate: 0.6 },
          { path: ['wal', 'pub2'], keys: ['D'], rate: 0.35 },
        ],
      ),
    },
    {
      short: 'At least once',
      chapter: 'tradeoff',
      title: 'The connector can publish the same commit twice',
      body: [
        'Debezium saves how far it has read, as a source offset, and restarts from there. If it crashes after appending to Kafka and before saving that position, it publishes order 1042 again. The outbox removed the dual write. Delivery is still at least once.',
        'So Billing charges by order id and treats a second <code>OrderPlaced</code> for 1042 as the same charge. That is the idempotent consumer from <em>At Most, At Least, Exactly Once</em>. The outbox does not replace it.',
      ],
      callout: { kind: 'warn', text: 'Assume every outbox event can arrive more than once, even after a newer event for the same order. Dedupe on a unique event id, such as the outbox row’s id, or on the order id. Connect has an exactly-once mode for sources (<code>exactly.once.source.support</code>, off by default). Billing dedupes even then: it can crash after a charge and read 1042 again.' },
      changes: ['~ Debezium restarts and publishes order 1042 again, at offset 4', '+ Billing, back in view, dedupes on order id and charges once', '− Checkout, out of view for this step', '~ Lost events and phantoms stay at 0'],
      metrics: { writes: 1, lost: 0, phantoms: 0, slot: 1 },
      scene: scene(
        {
          db: db({ sub: 'orders + outbox' }),
          cdc: cdc({ tags: [tag('restarted', 'amber')] }),
          orders: orders(5, { cells: { 3: 'dim', 4: 'hot' }, sub: '1042 twice' }),
          billing: billing({ tags: [tag('deduped 1042', 'green')] }),
          info: info('Same commit, two records', ['! offsets 3 and 4 are both 1042', '+ charge keyed by order id once', '# at least once is the contract']),
        },
        {
          wal: link('db', 'cdc', { tone: 'pink' }),
          pub: link('cdc', 'orders'),
          out: link('orders', 'billing', { tone: 'green', fromSide: 'b', toSide: 't' }),
        },
        [
          { path: ['wal', 'pub'], kind: 'dup', rate: 0.6 },
          { path: ['out'], rate: 0.5 },
        ],
      ),
    },
    {
      short: 'Slot disk',
      chapter: 'problem',
      title: 'A stopped connector pins the database log',
      body: [
        'The replication slot records how far Debezium has read. Postgres keeps every WAL file from that point on, because the connector may still need it. Stop the connector for a day, or let it fall behind a busy database, and the WAL directory <code>pg_wal</code> grows until the disk is full.',
        'A full disk stops the database, and that stops Checkout. The pipeline built to protect the order system is now what breaks it. Slot lag is something to page on, not a chart to look at on Mondays.',
      ],
      callout: { kind: 'warn', text: 'Alert on slot lag and on connector task failure. A disk-full Postgres is a worse incident than a Kafka consumer that is an hour behind.' },
      changes: ['− Debezium stopped', '~ WAL retained for the slot: 1 GB → 40 GB', '~ The Postgres disk is filling; once it is full, Checkout stops', '~ In view: Checkout again, Billing not'],
      metrics: { writes: 1, lost: 0, phantoms: 0, slot: { v: 40, tone: 'bad' } },
      scene: scene(
        {
          checkout: checkout({ state: 'hot', tags: [tag('DB disk at risk', 'red')] }),
          db: db({ state: 'hot', sub: 'WAL retained', tags: [tag('disk filling', 'red')] }),
          cdc: cdc({ state: 'down', sub: 'stopped' }),
          orders: orders(5, { state: 'dim' }),
          info: info('Replication slot', ['! connector stopped', '! WAL behind the slot: 40 GB', '# page on slot lag, not next week']),
        },
        {
          dbw: link('checkout', 'db', { fromSide: 'b', toSide: 't', tone: 'violet' }),
          wal: link('db', 'cdc', { tone: 'pink', style: 'fail', label: 'stuck' }),
        },
        [{ path: ['wal'], kind: 'fail', rate: 0.4 }],
      ),
    },
    {
      short: 'No polling',
      chapter: 'tradeoff',
      title: 'A poller can send the outbox too, at a price',
      body: [
        'Debezium is running again and the slot drains. The older way to send an outbox is a <span class="term">poller</span>: every second, select the unsent rows, produce them, then mark them as sent. Marked <em>after</em> the ack, that is at least once too. Marked before, a crash loses the event: the dual write again.',
        'The poller costs a query every interval and an <code>UPDATE</code> per event. Following the WAL needs neither, and no <code>sent</code> flag: the connector’s position says what has been published. Old outbox rows are deleted on a schedule, in the database.',
      ],
      callout: { kind: 'tip', text: 'Keep the outbox small. It is an event log sitting inside the database, and the database was not sized to hold it forever. The Kafka topic is the copy with retention.' },
      changes: ['+ Debezium is running again: WAL retained 40 GB → 1 GB', '+ Billing back in view', '+ Old outbox rows are deleted on a timer in Postgres', '~ No sent flag: the connector’s position is the only cursor'],
      metrics: { writes: 1, lost: 0, phantoms: 0, slot: { v: 1, tone: 'good' } },
      scene: scene(
        {
          checkout: checkout({ sub: 'one transaction' }),
          db: db({ sub: 'outbox, no sent flag', tags: [tag('one commit', 'green')] }),
          cdc: cdc({ tags: [tag('slot healthy', 'green')] }),
          orders: orders(5),
          billing: billing({ tags: [tag('deduped', 'green')] }),
          info: info('Two ways to send the outbox', ['# poller: SELECT unsent → produce', '#         → UPDATE sent = true', '+ CDC: WAL position is the cursor', '+ delete old outbox rows by age']),
        },
        {
          dbw: link('checkout', 'db', { fromSide: 'b', toSide: 't', tone: 'violet' }),
          wal: link('db', 'cdc', { tone: 'pink', label: 'WAL' }),
          pub: link('cdc', 'orders'),
          out: link('orders', 'billing', { tone: 'green', fromSide: 'b', toSide: 't' }),
        },
        [
          { path: ['wal', 'pub'], rate: 0.55 },
          { path: ['out'], rate: 0.45 },
        ],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap',
      body: [
        `<ul class="takeaways">
          <li>A commit to the database and a produce to Kafka are <b>two writes</b>. Either one can succeed alone: a lost event, or a phantom event you cannot delete.</li>
          <li>An <b>outbox</b> row in the same transaction makes the database the only write. Both rows commit, or neither does.</li>
          <li>A <b>CDC</b> connector follows the database log and appends those rows to Kafka. Route by aggregate type and key by the id whose order matters.</li>
          <li>Delivery is <b>at least once</b>. Consumers dedupe by the business key. The outbox does not do that for them.</li>
          <li>A stopped connector <b>pins the WAL</b> and can fill the database disk: alert on slot lag. A poller with a <code>sent</code> flag works too, but costs a query per interval and an update per event.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Kafka Streams</b>. Shipping still runs a hand-written loop: read, filter, write. A library can run that loop for you.' },
      changes: ['~ One transaction, the WAL followed by a connector, an idempotent consumer'],
      metrics: { writes: 1, lost: 0, phantoms: 0, slot: 1 },
      scene: scene(
        {
          checkout: checkout({ sub: 'one transaction' }),
          db: db({ sub: 'orders + outbox', tags: [tag('one commit', 'green')] }),
          cdc: cdc({ tags: [tag('WAL', 'green')] }),
          orders: orders(5),
          billing: billing({ tags: [tag('deduped', 'green')] }),
        },
        {
          dbw: link('checkout', 'db', { fromSide: 'b', toSide: 't', tone: 'violet' }),
          wal: link('db', 'cdc', { tone: 'pink', label: 'WAL' }),
          pub: link('cdc', 'orders'),
          out: link('orders', 'billing', { tone: 'green', fromSide: 'b', toSide: 't' }),
        },
        [
          { path: ['wal', 'pub'], rate: 0.55 },
          { path: ['out'], rate: 0.45 },
        ],
      ),
    },
  ],
};
