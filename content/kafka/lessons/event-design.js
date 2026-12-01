import { box, log, zone, panel, note, link, tag, scene } from '../../../engine/kit.js';

// The cast: Checkout on the left, the topic(s) in the middle, three services on
// the right. A panel above the topic shows what one record carries; panels below
// compare designs. From step 5 a cell reads "order + event type": Ap = order A placed.
const checkout = (o = {}) => box(90, 215, 'Checkout', { icon: 'cart', tone: 'orange', sub: 'producer', ...o });
const services = (label = 'Consumers') => zone(702, 215, 150, 330, label);
const billing = (o = {}) => box(702, 110, 'Billing', { icon: 'card', tone: 'green', sub: 'consumer', ...o });
const shipping = (o = {}) => box(702, 215, 'Shipping', { icon: 'truck', tone: 'teal', sub: 'consumer', ...o });
const email = (o = {}) => box(702, 320, 'Email', { icon: 'mail', tone: 'pink', sub: 'consumer', ...o });
const cast = (b = {}, s = {}, e = {}, c = {}) => ({ checkout: checkout(c), services: services(), billing: billing(b), shipping: shipping(s), email: email(e) });

const topic = (label, keys, o = {}) => log(390, 215, label, { slots: 8, labelAt: 'top', to: keys.length, keys, ...o });
const small = (y, label, keys, o = {}) => log(390, y, label, { slots: 5, labelAt: 'top', to: keys.length, keys, ...o });

const LIFE = ['Ap', 'Bp', 'A$', 'Cp', 'Ax', 'B$', 'Bs'];
const events = (o = {}) => topic('sales.order.events', LIFE, o);
const codes = () => note(390, 268, 'Ap = A placed · A$ paid · As shipped · Ax cancelled');

// Step 11's answer to erasure, kept in the recap: the compacted topic of customer
// details (A's record gone, its tombstone left) and the per-customer key store.
const erasable = () => ({
  customers: log(280, 336, 'sales.customer.state', { slots: 5, labelAt: 'top', sub: 'compacted · key = customer', to: 4, keys: 'ABCA', cells: { 0: 'gone', 3: 'tomb' } }),
  keys: box(478, 336, 'Key store', { icon: 'key', tone: 'amber', sub: 'one key per customer', tags: [tag('key A: deleted', 'amber')] }),
});

const above = (title, lines) => panel(390, 92, title, lines);
const below = (title, lines, y = 420) => panel(390, y, title, lines);

const produce = link('checkout', 'orders');
const fanOut = (o = {}) => ({
  produce,
  rb: link('orders', 'billing', { tone: 'green', ...o }),
  rs: link('orders', 'shipping', { tone: 'teal', ...o }),
  re: link('orders', 'email', { tone: 'pink', ...o }),
});
const flowAll = (keys = ['A', 'B', 'C'], rate = 0.8) => [
  { path: ['produce'], rate, keys },
  { path: ['rb'], rate, keys },
  { path: ['rs'], rate, keys },
  { path: ['re'], rate, keys },
];

export default {
  id: 'event-design',
  title: 'Designing Events & Topics',
  summary: 'What goes into an event, which key and topic it gets, and the choices that are hard to change later.',
  minutes: 12,
  level: 'intermediate',
  metrics: [
    { key: 'knows', label: 'Checkout knows', unit: 'services', better: 'lower' },
    { key: 'topics', label: 'Topics' },
    { key: 'calls', label: 'Callbacks / order', better: 'lower' },
    { key: 'size', label: 'Event size' },
  ],
  legend: ['record', ['query', 'API call'], ['ack', 'API response'], ['batch', 'blob (the PDF)']],
  goals: [
    { text: 'Events, commands and state: what each is for', step: 2 },
    { text: 'Thin events versus events that carry state', step: 4 },
    { text: 'Choosing the key, and one topic or several', step: 6 },
    { text: 'Topic names and a standard envelope', step: 8 },
    { text: 'Large payloads: the claim check', step: 9 },
    { text: 'Personal data in an immutable log', step: 11 },
  ],
  quiz: [
    {
      q: 'A new Fraud team wants to react to every order. Checkout publishes <code>OrderPlaced</code> events. What has to change in Checkout?',
      options: ['It needs a new FraudCheck command and a topic for it', 'Nothing: Fraud subscribes to the topic that already exists', 'It has to add Fraud to the list of services it notifies'],
      answer: 1,
      why: 'An event is addressed to nobody, so the producer does not know or care who reads it. Only commands force the sender to change for every new receiver.',
    },
    {
      q: 'Analytics replays last month’s <code>OrderPlaced</code> events, which carry only an order id. What goes wrong?',
      options: ['Every event triggers a call to Checkout, which returns the order as it is today', 'Thin events are dropped after their first read, so the replay finds nothing', 'Nothing: the id is enough to rebuild exactly what happened last month'],
      answer: 0,
      why: 'A thin event sends every consumer back to the source, and the source only knows the current state. An event that carries its state shows the order as it was, with no callback.',
    },
    {
      q: 'Order A is placed and later cancelled. <code>OrderPlaced</code> and <code>OrderCancelled</code> live in two topics, both keyed by order id. What can Shipping see?',
      options: ['Placed first, always: Kafka delivers records in timestamp order', 'Placed first, always: the same key keeps the two events in sequence', 'The cancellation first: order is kept only within one partition of one topic'],
      answer: 2,
      why: 'A key decides the partition inside one topic. Across topics Kafka promises nothing, so event types whose relative order matters belong in one topic, keyed by the entity’s id.',
    },
    {
      q: 'Customer A asks to be forgotten. Their address sits in a compacted topic keyed by customer id. How is it removed?',
      options: ['Overwrite A’s record in place on every replica', 'Write a tombstone for key A and let compaction run', 'Shorten retention until A’s record has aged out'],
      answer: 1,
      why: 'Records cannot be edited, and a compacted topic keeps the latest value per key however old it is. A tombstone for A makes compaction drop A’s earlier records, and tells consumers to delete their own copies.',
    },
  ],
  steps: [
    {
      short: 'Commands',
      chapter: 'problem',
      title: 'Checkout tells every service what to do',
      body: [
        'An order is placed. Checkout knows that Billing must charge the card and Shipping must send the parcel. So it writes two <span class="term">commands</span>, records that tell one service what to do: <code>ChargeCard</code> to Billing’s topic and <code>ShipOrder</code> to Shipping’s.',
        'Then Email wants to send confirmations. That means a third command, a third topic and another change to Checkout. Checkout has become the place that knows what every other team does with an order.',
      ],
      callout: { kind: 'warn', text: 'A command is addressed to one receiver and tells it what to do. A producer that only sends commands has to know every receiver, and has to change for every new one.' },
      metrics: { knows: 3, topics: 3, calls: 0, size: null },
      scene: scene(
        {
          ...cast({}, {}, { tags: [tag('Checkout change #3', 'amber')] }),
          services: services('Services'),
          cmd1: small(110, 'charge-card', 'ABC'),
          cmd2: small(215, 'ship-order', 'ABC'),
          cmd3: small(320, 'send-email', 'C', { cells: { 0: 'hot' } }),
          know: below('What Checkout has to know', ['ChargeCard  → Billing', 'ShipOrder   → Shipping', '> SendEmail   → Email', '# next consumer: change Checkout again'], 434),
        },
        {
          c1: link('checkout', 'cmd1'),
          c2: link('checkout', 'cmd2'),
          c3: link('checkout', 'cmd3'),
          d1: link('cmd1', 'billing', { tone: 'green' }),
          d2: link('cmd2', 'shipping', { tone: 'teal' }),
          d3: link('cmd3', 'email', { tone: 'pink' }),
        },
        [
          { paths: [['c1', 'd1'], ['c2', 'd2'], ['c3', 'd3']], rate: 2.4 },
        ],
      ),
    },
    {
      short: 'Events',
      chapter: 'solution',
      title: 'Say what happened, not what to do',
      body: [
        'Checkout stops giving instructions and states a fact: <code>OrderPlaced</code>. An <span class="term">event</span> is something that has happened, named in the past tense and addressed to nobody. Billing, Shipping and Email each read it and decide for themselves what follows. A fourth consumer needs no change to Checkout.',
        'Two other kinds of record remain useful. A <b>command</b> fits when exactly one service must act and may refuse. A <b>state</b> record carries the latest value of something, such as a customer’s current address, and suits a compacted topic.',
      ],
      callout: { kind: 'insight', text: 'An event cannot be rejected: it has already happened. That is what lets the producer stop caring who is listening.' },
      changes: ['− Three command topics', '+ One topic of OrderPlaced events', '~ Checkout knows 3 services → 0'],
      metrics: { knows: 0, topics: 1, calls: 0, size: null },
      scene: scene(
        {
          ...cast(),
          orders: topic('orders', 'ABCA'),
          kinds: below('Three kinds of record', ['> event    OrderPlaced   a fact', 'command  ChargeCard    a request', 'state    customer A    latest value']),
        },
        fanOut(),
        flowAll(),
      ),
    },
    {
      short: 'Thin event',
      chapter: 'problem',
      title: 'A thin event makes everyone call back',
      body: [
        'What goes inside the event? The smallest answer is an id: <code>OrderPlaced {order_id: 1042}</code>. This is a <span class="term">notification event</span>: it says that something happened and where to ask for the rest.',
        'So every consumer asks. Each order now costs three HTTP calls to Checkout, and Checkout is back in the middle. When it is slow or down, Billing, Shipping and Email stop too. A consumer that is lagging or replaying also gets the order as it is <em>now</em>, not as it was when the event was written.',
      ],
      callout: { kind: 'warn', text: 'Replay a day of thin events and you replay a day of API calls, as fast as the consumer can read.' },
      changes: ['~ OrderPlaced carries only the order id', '+ Every consumer calls Checkout for the details', '~ Callbacks per order 0 → 3'],
      metrics: { knows: 0, topics: 1, calls: 3, size: '≈ 20 B' },
      scene: scene(
        {
          ...cast({}, {}, {}, { state: 'hot', load: 0.95, sub: 'producer + API' }),
          orders: topic('orders', 'ABCAB'),
          value: above('Value: OrderPlaced, thin', ['order_id   1042', '# everything else: ask Checkout']),
          cost: below('Per order', ['1 event of about 20 bytes', '! 3 calls back to Checkout', '! Checkout down: all three stall'], 320),
        },
        { ...fanOut(), callback: link('services', 'checkout', { fromSide: 'b', toSide: 'b', mid: -0.365, tone: 'violet', label: 'GET /orders/1042, once per consumer' }) },
        [...flowAll(), { path: ['callback'], kind: 'query', bounce: true, rate: 2.4 }],
      ),
    },
    {
      short: 'Fat event',
      chapter: 'solution',
      title: 'Carry the state consumers need',
      body: [
        'The alternative is <span class="term">event-carried state transfer</span>: the event carries the data its consumers need. Customer, items, total, shipping address. Billing can charge and Shipping can pack without asking anyone, even while Checkout is down.',
        'The event also records the order as it was at that moment, which is exactly what a replay should see.',
      ],
      callout: { kind: 'tip', text: 'The cost is a bigger record and a wider contract: every field you publish is a field somebody will depend on. Publish what consumers need, not your whole database row.' },
      changes: ['~ OrderPlaced carries customer, items, total, address', '− No calls back to Checkout', '~ Event size ≈ 20 B → ≈ 300 B'],
      metrics: { knows: 0, topics: 1, calls: 0, size: '≈ 300 B' },
      scene: scene(
        {
          ...cast(),
          orders: topic('orders', 'ABCABC'),
          value: above('Value: OrderPlaced, with state', ['order_id   1042', 'customer   A (Ada Kowalska)', 'items      2 × {sku, qty, price}', 'total      59.90 EUR', 'ship_to    4 Mill Lane, Leeds']),
          cost: below('What it buys, what it costs', ['+ no callbacks, no shared outage', '+ a replay sees the order as it was', '# cost: bigger record, wider contract']),
        },
        fanOut(),
        flowAll(),
      ),
    },
    {
      short: 'Split up',
      chapter: 'problem',
      title: 'One topic per event type loses the sequence',
      body: [
        'An order has a life: <code>OrderPlaced</code>, <code>OrderPaid</code>, <code>OrderShipped</code>, sometimes <code>OrderCancelled</code>. A tidy-looking design gives each type its own topic. Every topic has one schema, and a consumer subscribes only to what it wants.',
        'But Kafka orders records within one partition of one topic and promises nothing across topics. Shipping reads all three. Its fetches from <code>order-paid</code> and <code>order-cancelled</code> happen to arrive first, and it sees order A paid and cancelled before it has seen it placed.',
      ],
      callout: { kind: 'warn', text: 'If consumers must combine several event types to follow one entity, splitting those types across topics hands the reordering problem to every consumer.' },
      changes: ['+ More event types: paid, cancelled', '~ One topic per type: 1 → 3 topics', '− Shipping sees A’s events out of order'],
      metrics: { knows: 0, topics: 3, calls: 0, size: '≈ 300 B' },
      scene: scene(
        {
          ...cast({ state: 'dim' }, { tags: [tag('A: cancelled first', 'red')] }, { state: 'dim' }),
          placed: small(110, 'order-placed', ['Ap', 'Bp', 'Cp']),
          paid: small(215, 'order-paid', ['A$', 'B$']),
          cancelled: small(320, 'order-cancelled', ['Ax']),
          codes: note(390, 366, 'Ap = order A placed · A$ paid · Ax cancelled'),
          seen: below('Shipping receives', ['A$   paid', 'Ax   cancelled', '! Ap   placed, after its own cancel'], 434),
        },
        {
          p1: link('checkout', 'placed'),
          p2: link('checkout', 'paid'),
          p3: link('checkout', 'cancelled'),
          s1: link('placed', 'shipping', { tone: 'teal', toShift: -14, style: 'dashed' }),
          s2: link('paid', 'shipping', { tone: 'teal' }),
          s3: link('cancelled', 'shipping', { tone: 'teal', toShift: 14 }),
        },
        [
          { paths: [['p1'], ['p2'], ['p3']], rate: 2 },
          { path: ['s2'], rate: 1, keys: ['A$'] },
          { path: ['s3'], rate: 1, keys: ['Ax'] },
          { path: ['s1'], rate: 0.4, keys: ['Ap'] },
        ],
      ),
    },
    {
      short: 'One topic',
      chapter: 'solution',
      title: 'One topic per entity, keyed by its id',
      body: [
        'Put all events of one entity in one topic, and use the entity’s id as the key. All events of order A then land in the same partition, in the order they happened, and every consumer reads them that way.',
        'That is the rule for both choices. The <b>key</b> is the id of the thing whose events must stay in sequence. Here that is the order id. It would be the customer id if all of one customer’s orders had to stay in order. And event types whose relative order matters <b>share a topic</b>; unrelated streams such as <code>clicks</code> stay separate.',
      ],
      callout: { kind: 'tip', text: 'In a schema registry, one topic is by default one subject with one schema history. A topic with several event types needs a subject naming strategy that allows them, such as <code>TopicRecordNameStrategy</code>, or one schema that is a union of the types.' },
      changes: ['~ Three topics → one: orders, several event types', '+ Key = order id: one order, one partition', '~ Shipping reads A’s events in order'],
      metrics: { knows: 0, topics: 1, calls: 0, size: '≈ 300 B' },
      scene: scene(
        {
          ...cast({}, { tags: [tag('A: in order', 'green')] }),
          orders: topic('orders', LIFE, { cells: { 0: 'hot', 2: 'hot', 4: 'hot' } }),
          codes: codes(),
          value: above('A record in orders', ['> key     order id', 'value   OrderPlaced | OrderPaid |', '        OrderShipped | OrderCancelled', '# same key → same partition → in order']),
          seen: below('Shipping receives, order A', ['+ Ap   placed', '+ A$   paid', '+ Ax   cancelled: do not ship']),
        },
        fanOut(),
        flowAll(LIFE),
      ),
    },
    {
      short: 'Naming',
      chapter: 'technique',
      title: 'Name topics as if you could never rename them',
      body: [
        'You cannot: Kafka has no rename. A topic name outlives the project and often the team that chose it, and every producer, consumer, access rule and dashboard refers to it. So fix a pattern once, for example <code>&lt;domain&gt;.&lt;entity&gt;.&lt;event&gt;</code>, with a generic last part when a topic holds several event types.',
        'Then enforce it. Brokers create a topic on first use by default (<code>auto.create.topics.enable</code>), so one typo in a producer makes a new topic. Turn that off and create topics from reviewed configuration.',
      ],
      callout: { kind: 'tip', text: 'Use lower case and one separator. <code>.</code> and <code>_</code> collide in metric names, so Kafka refuses to create <code>sales_order</code> next to <code>sales.order</code>.' },
      changes: ['~ orders → sales.order.events', '+ One naming pattern for every topic', '+ auto.create.topics.enable = false'],
      metrics: { knows: 0, topics: 1, calls: 0, size: '≈ 300 B' },
      scene: scene(
        {
          ...cast(),
          orders: events(),
          codes: codes(),
          value: above('Broker config', ['> auto.create.topics.enable = false', '# default true: a typo makes a topic']),
          before: panel(225, 434, 'Before: no rule', ['orders', 'Order_Events_NEW', 'billing-team-topic', '! oders   ← a typo, auto-created']),
          after: panel(495, 434, 'After: <domain>.<entity>.<event>', ['+ sales.order.events', '+ billing.payment.events', '+ shipping.parcel.dispatched', '# several event types: “events”']),
        },
        fanOut(),
        flowAll(LIFE),
      ),
    },
    {
      short: 'Envelope',
      chapter: 'technique',
      title: 'An envelope: the same facts about every event',
      body: [
        'Some facts are needed about every event, whatever its type. A unique <b>event id</b>, so a consumer that gets the same event twice can tell. The <b>time it happened</b>, which can be earlier than the record’s own timestamp. The <b>source</b> service, a <b>trace id</b> to follow one request across services, and the event <b>type and schema version</b>.',
        'Put them in the same place in every topic: record <span class="term">headers</span>, or an envelope around the payload. Headers have one advantage: routers and tracing tools can read them without deserializing the value.',
      ],
      callout: { kind: 'tip', text: 'CloudEvents is a ready-made standard for these attributes. Its Kafka binding maps them to headers such as <code>ce_id</code>, <code>ce_type</code> and <code>ce_source</code>.' },
      changes: ['+ Headers: event-id, event-type, event-time, source, trace-id', '~ Billing drops duplicates by event-id', '~ Event size ≈ 300 B → ≈ 400 B'],
      metrics: { knows: 0, topics: 1, calls: 0, size: '≈ 400 B' },
      scene: scene(
        {
          ...cast({ tags: [tag('dedup by event-id', 'green')] }),
          orders: events({ cells: { 2: 'hot' } }),
          codes: codes(),
          value: above('Headers of the record at offset 2', ['> event-id    7f3a9c1e-…', 'event-type  OrderPaid, v2', 'event-time  12:04:07.311', 'source      checkout', 'trace-id    4bf92f35…']),
          rest: below('The rest of the record', ['key     order-1042', 'time    12:04:07.398  (when sent)', 'value   OrderPaid {…}']),
        },
        fanOut(),
        flowAll(LIFE),
      ),
    },
    {
      short: 'Claim check',
      chapter: 'technique',
      title: 'Too big for a record: send a claim check',
      body: [
        'Checkout wants to attach the invoice PDF to <code>OrderPlaced</code>: 3 MB. The send fails with <code>RecordTooLargeException</code> before it leaves Checkout: the producer refuses a record above <code>max.request.size</code>, 1 MB by default. The broker has a matching limit, <code>message.max.bytes</code>. Both can be raised, but every replica, every fetch and every replay then carries the weight.',
        'The <span class="term">claim check</span> pattern keeps the log light. Store the blob somewhere built for blobs and put a reference to it in the event. Email fetches the PDF when it needs it; Billing and Shipping never pay for it.',
      ],
      callout: { kind: 'warn', text: 'The blob now has a lifetime of its own. Keep it at least as long as the topic’s retention, or a replay will find references to nothing.' },
      changes: ['− 3 MB inside the event: the producer refuses to send it', '+ An object store holds the PDF', '+ The event carries invoice_ref', '~ Only Email fetches the blob'],
      metrics: { knows: 0, topics: 1, calls: 0, size: { v: '≈ 450 B', tone: 'good' } },
      scene: scene(
        {
          ...cast(),
          orders: events(),
          codes: codes(),
          value: above('Value: OrderPlaced', ['order_id     1042', '# customer, items, total, ship_to', '! invoice      3 MB of PDF: too large', '+ invoice_ref  s3://invoices/1042.pdf']),
          limits: below('Size limits, by default', ['> max.request.size      1 MB  (producer)', 'message.max.bytes   ≈ 1 MB  (broker)', '# the producer’s limit is hit first'], 338),
          store: box(390, 424, 'Object store', { icon: 'cloud', tone: 'violet', sub: 'invoices/1042.pdf · 3 MB' }),
        },
        {
          ...fanOut(),
          put: link('checkout', 'store', { fromSide: 'b', toSide: 'l', tone: 'violet', label: 'PUT the PDF', labelAt: 0.72 }),
          get: link('email', 'store', { fromSide: 'b', toSide: 'r', tone: 'violet', label: 'GET, if needed', labelAt: 0.62 }),
        },
        [...flowAll(LIFE), { path: ['put'], kind: 'batch', rate: 0.5 }, { path: ['get'], kind: 'query', bounce: true, back: 'batch', rate: 0.4 }],
      ),
    },
    {
      short: 'Erasure',
      chapter: 'problem',
      title: 'Personal data in a log that cannot forget',
      body: [
        'Customer A asks for their data to be deleted. The name and address are inside order events, and the log is immutable. You cannot remove or blank one record in the middle of a partition. The same bytes sit on every replica and in whatever each consumer built from them.',
        'Retention will delete the records eventually, if the topic has a time limit. A topic that keeps events for years, or for ever, never will.',
      ],
      callout: { kind: 'warn', text: 'This has to be designed in before the first event. Removing personal data from a topic that already holds it means rewriting the topic.' },
      changes: ['+ Erasure request for customer A', '− Offsets 0, 2 and 4 hold A’s name and address', '− They cannot be edited or removed one by one'],
      metrics: { knows: 0, topics: 1, calls: 0, size: '≈ 450 B' },
      scene: scene(
        {
          ...cast(),
          orders: events({ cells: { 0: 'hot', 2: 'hot', 4: 'hot' } }),
          codes: codes(),
          value: above('Value at offset 0: OrderPlaced', ['order_id   1042', '! customer   A (Ada Kowalska)', '! ship_to    4 Mill Lane, Leeds', 'total      59.90 EUR']),
          ask: below('Erasure request: customer A', ['! offsets 0, 2, 4: cannot be edited', '! the same bytes on every replica', '! and in each consumer’s own store', '# retention removes them, in time']),
        },
        fanOut(),
        flowAll(LIFE),
      ),
    },
    {
      short: 'Deletable',
      chapter: 'solution',
      title: 'Keep it out, or make it deletable',
      body: [
        'Three designs work, often together. <b>Keep it out</b>: the event carries a customer id, and the details live in one place that can delete them. <b>Make it deletable</b>: publish the details to a compacted topic keyed by customer. A tombstone (key A, no value) removes A’s record once compaction has run, and tells every consumer to drop its copy.',
        '<b>Encrypt per customer</b>: when personal fields must travel in the event, encrypt them with a key that belongs to that customer. Delete the key and every copy of those fields, in every replica and backup, becomes unreadable.',
      ],
      callout: { kind: 'tip', text: 'Kafka holds only one of the copies. Consumers that wrote the data into their own databases have to delete it there too, which is one more reason to send a tombstone they can react to.' },
      changes: ['~ OrderPlaced: a customer id, and an encrypted address', '+ sales.customer.state: compacted, tombstone for A', '+ Key store: A’s key deleted'],
      metrics: { knows: 0, topics: 2, calls: 0, size: '≈ 450 B' },
      scene: scene(
        {
          ...cast(),
          orders: events(),
          codes: codes(),
          value: above('Value: OrderPlaced, redesigned', ['order_id   1042', '+ customer   A              (id only)', '+ ship_to    enc(key A): 9f3c…', 'total      59.90 EUR']),
          ...erasable(),
          ways: below('Three ways out', ['1  keep it out: send an id', '2  compacted topic + tombstone', '3  encrypt per customer, delete the key'], 448),
        },
        fanOut(),
        flowAll(LIFE),
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap',
      body: [
        `<ul class="takeaways">
          <li>Publish <b>events</b>: facts in the past tense, addressed to nobody. Keep commands for requests to one service.</li>
          <li>Let an event <b>carry the state</b> its consumers need. Thin events bring back callbacks and coupling.</li>
          <li><b>Key</b> by the entity whose events must stay ordered, and keep event types whose order matters in <b>one topic</b>.</li>
          <li>Fix a <b>naming pattern</b> and a standard <b>envelope</b> (event id, time, source, trace id, type), and enforce both.</li>
          <li>Keep <b>blobs</b> out with a claim check, and keep <b>personal data</b> out or deletable: tombstones, or a key per customer.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Kafka Connect</b>. Most data starts in a database or ends in one. Connect moves it in and out of Kafka without code.' },
      metrics: { knows: 0, topics: 2, calls: 0, size: '≈ 450 B' },
      scene: scene(
        {
          ...cast(),
          orders: events(),
          codes: codes(),
          value: above('An event worth keeping', ['key      the order id', 'headers  event-id, type, time, source', 'value    what consumers need, no blobs', '# personal data: out, or deletable']),
          ...erasable(),
        },
        fanOut(),
        flowAll(LIFE),
      ),
    },
  ],
};
