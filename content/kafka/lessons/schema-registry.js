import { box, log, zone, panel, link, tag, mark, scene } from '../../../engine/kit.js';

// The cast: Checkout writes orders, Billing reads them, Kafka sits in between and
// (from step 6) a schema registry sits outside the cluster. Panels along the
// bottom show the bytes of one order and the schema that explains them.
const checkout = (o = {}) => box(90, 298, 'Checkout', { icon: 'cart', tone: 'orange', sub: 'producer', ...o });
const billing = (o = {}) => box(712, 298, 'Billing', { icon: 'card', tone: 'green', sub: 'consumer', ...o });
const orders = (to, o = {}) => log(425, 298, 'orders', { slots: 9, to, ...o });
const withId = (to, o = {}) => orders(to, { keys: Array(to).fill('#7'), ...o });

// The cluster grows taller in step 9, when the registry's own topic appears in it.
const kafka = (o = {}) => zone(400, 290, 380, 112, 'Kafka cluster', { sub: 'no schema checks', ...o });
const kafkaTall = (o = {}) => zone(400, 268, 380, 156, 'Kafka cluster', { sub: 'no schema checks', ...o });
const schemasTopic = (to = 1) => log(350, 236, '_schemas', { slots: 4, to, offsets: false, tone: 'teal', sub: 'compacted' });

const registry = (o = {}) => zone(400, 98, 300, 136, 'Schema Registry', { tone: 'teal', sub: 'a separate service', ...o });
const stored = (title, lines) => panel(400, 108, title, lines, { w: 268 });

const leftPanel = (title, lines, o = {}) => panel(215, 426, title, lines, o);
const rightPanel = (title, lines, o = {}) => panel(585, 426, title, lines, o);
const midPanel = (title, lines, o = {}) => panel(400, 428, title, lines, o);

const orderSchema = () => leftPanel('Schema: Order (Avro)', ['id        long', 'customer  string', 'total     double']);
const wireBytes = () =>
  rightPanel('Value at offset 4: 17 bytes', ['> 00               magic byte', '> 00 00 00 07      schema id 7', '  a4 10 02 41 33…  payload, 12 B', '# 5-byte header, then the Avro data']);

const produce = (o = {}) => link('checkout', 'orders', o);
const consume = (o = {}) => link('orders', 'billing', { tone: 'green', ...o });
const toRegistry = (o = {}) => link('checkout', 'registry', { fromSide: 't', toSide: 'l', tone: 'teal', labelAt: 0.76, ...o });
const fromBilling = (o = {}) => link('billing', 'registry', { fromSide: 't', toSide: 'r', tone: 'teal', labelAt: 0.76, ...o });
const persist = link('registry', 'schemas', { fromSide: 'b', toSide: 't', fromShift: -50, tone: 'teal', label: 'stores' });

const writes = (rate = 0.8, o = {}) => ({ path: ['produce'], rate, ...o });
const reads = (rate = 0.8, o = {}) => ({ path: ['consume'], rate, ...o });
const tagged = { keys: ['#7'] };

export default {
  id: 'schema-registry',
  title: 'Serialization & Schema Registry',
  summary: 'Kafka stores bytes and checks nothing. A schema and a registry turn those bytes into a contract.',
  minutes: 12,
  level: 'intermediate',
  metrics: [
    { key: 'size', label: 'Value size', unit: 'B', better: 'lower' },
    { key: 'bad', label: 'Bad records', better: 'lower' },
    { key: 'billing', label: 'Billing' },
    { key: 'calls', label: 'Registry calls' },
  ],
  legend: ['record', ['query', 'registry request'], ['ack', 'registry reply'], ['fail', 'rejected / unreadable']],
  goals: [
    { text: 'Why “just bytes” makes a format change risky', step: 2 },
    { text: 'What a schema format gives you', step: 4 },
    { text: 'How a schema id travels in every record', step: 7 },
    { text: 'How a consumer finds the writer’s schema', step: 8 },
    { text: 'Subjects, and rejecting a breaking change early', step: 10 },
    { text: 'What depending on a registry costs', step: 11 },
  ],
  quiz: [
    {
      q: 'Checkout renames <code>total</code> to <code>amount</code> in its JSON, writes three orders and rolls back within minutes. Why does Billing keep crashing?',
      options: ['The broker still checks new records against the renamed format', 'Billing cached the new format and needs a restart to forget it', 'The three records stay in the log, and every restart reads them again'],
      answer: 2,
      why: 'A rollback changes what is written next, not what is already in the immutable log. The bad records stay until retention removes them, so the check has to happen before the write.',
    },
    {
      q: 'A plain Avro decoder gets the value bytes of an <code>orders</code> record and the correct Order schema, and still fails. What is the likely cause?',
      options: ['The value starts with 5 extra bytes: a magic byte and the schema id', 'The broker compressed the value, so it has to be unpacked first', 'The schema has to come from the broker, not from a local file'],
      answer: 0,
      why: 'The serializer puts a magic byte and a 4-byte schema id in front of the Avro payload. A decoder that does not skip those five bytes reads the header as data.',
    },
    {
      q: 'Billing has been consuming for an hour when the registry goes down. Checkout keeps writing with schema id 7. What happens to Billing?',
      options: ['It stops at once: every record needs a registry lookup', 'It keeps decoding: schema 7 is already in its cache', 'It keeps running, but skips records until the registry is back'],
      answer: 1,
      why: 'Clients ask the registry once per schema, not once per record. A running client rides out the outage. A restarted client with an empty cache, or a record with a new schema id, does not.',
    },
    {
      q: 'A script bypasses the Avro serializer and sends raw JSON to <code>orders</code>. What stops the record?',
      options: ['The broker, which asks the registry before it appends', 'The registry, which rejects values that have no schema id', 'Nothing: the broker stores any bytes; the check is in the serializer'],
      answer: 2,
      why: 'Apache Kafka’s brokers never look inside a record and never talk to the registry. The schema check runs in the producer’s serializer, so a producer that skips the serializer skips the check.',
    },
  ],
  steps: [
    {
      short: 'Just bytes',
      chapter: 'setup',
      title: 'Kafka stores bytes and asks no questions',
      body: [
        'Checkout turns each order into JSON and sends it to <code>orders</code>. Billing reads the bytes and parses them back. Turning an object into bytes is <span class="term">serialization</span>; the reverse is deserialization. Both happen in the clients.',
        'The broker takes no part in it. To Kafka a record’s key and value are byte arrays: it stores them, replicates them and hands them out without ever looking inside.',
      ],
      callout: { kind: 'insight', text: 'The shape of a record is a contract between the producer and every consumer. Right now that contract is written down nowhere: it lives in Checkout’s code and in Billing’s.' },
      metrics: { size: 39, bad: 0, billing: { v: 'ok', tone: 'good' }, calls: null },
      scene: scene(
        {
          kafka: kafka(),
          checkout: checkout({ tags: [tag('writes JSON')] }),
          orders: orders(5, { cells: { 4: 'hot' } }),
          billing: billing({ tags: [tag('parses JSON')] }),
          val: midPanel('Value at offset 4: 39 bytes of JSON', ['{"id":1042,"customer":"A",', ' "total":59.9}', '# the broker never looks inside']),
        },
        { produce: produce(), consume: consume() },
        [writes(), reads()],
      ),
    },
    {
      short: 'Rename',
      chapter: 'problem',
      title: 'One renamed field, and Billing is down',
      body: [
        'A Checkout developer tidies up the order object: <code>total</code> becomes <code>amount</code>. Checkout’s tests pass and the new version goes live.',
        'The broker accepts the new records. They are bytes, like any others. Billing reads offset 5, looks for <code>total</code>, finds nothing and crashes. Three orders are already in the log in the new shape.',
      ],
      callout: { kind: 'warn', text: 'Nothing failed where the mistake was made. The producer got a clean ack for every record; the error showed up later, in another team’s service.' },
      changes: ['~ Checkout v2 writes amount instead of total', '+ Offsets 5–7: accepted by the broker', '− Billing crashes at offset 5'],
      metrics: { size: 39, bad: 3, billing: { v: 'crashed', tone: 'bad' }, calls: null },
      scene: scene(
        {
          kafka: kafka(),
          checkout: checkout({ tags: [tag('v2: total → amount', 'amber')] }),
          orders: orders(8, { cells: { '5-7': 'abort' }, marks: [mark(5, 'billing', 'red', 'bottom')] }),
          billing: billing({ state: 'down', tags: [tag('no field “total”', 'red')] }),
          val: leftPanel('Value at offset 5', ['{"id":1043,"customer":"B",', '!  "amount":9.5}', '# valid bytes: the broker says OK']),
          code: rightPanel('Billing', ['order = parse(value)', 'charge(order.total)', '! offset 5: total is missing']),
        },
        { produce: produce(), consume: consume({ style: 'fail' }) },
        [writes(), reads(0.7)],
      ),
    },
    {
      short: 'Stuck',
      chapter: 'problem',
      title: 'A rollback does not un-write records',
      body: [
        'Checkout rolls back within minutes, and new orders have <code>total</code> again. But offsets 5 to 7 are in the log, and the log is immutable. Nobody can edit them into shape.',
        'Billing restarts, resumes at offset 5 and crashes again: three poison pills in a row. Analytics will meet the same records, and so will anyone who replays this topic for as long as retention keeps them.',
      ],
      callout: { kind: 'insight', text: 'A bad deploy is fixed by a rollback. A bad record stays until retention removes it. So the check has to happen <b>before the write</b>, not after the read.' },
      changes: ['~ Checkout rolled back: offset 8 has total again', '~ Offsets 5–7 stay as they are', '~ Billing loops: restart, offset 5, crash'],
      metrics: { size: 39, bad: 3, billing: { v: 'crash loop', tone: 'bad' }, calls: null },
      scene: scene(
        {
          kafka: kafka(),
          checkout: checkout({ tags: [tag('rolled back', 'green')] }),
          orders: orders(9, { cells: { '5-7': 'abort' }, marks: [mark(5, 'billing', 'red', 'bottom')] }),
          billing: billing({ state: 'hot', tags: [tag('crash loop', 'red')] }),
          val: midPanel('After the rollback', ['+ offset 8 onward: "total" again', '! offsets 5–7: "amount", for good', '! every reader and every replay hits them']),
        },
        { produce: produce(), consume: consume({ style: 'fail' }) },
        [writes(), reads(0.7)],
      ),
    },
    {
      short: 'Schema',
      chapter: 'solution',
      title: 'Step one: write the structure down',
      body: [
        'Rewind to before the rename and start again with a rule: no record without a <span class="term">schema</span>. A schema names every field and its type, in a file both teams can read, review and generate code from. Avro, Protobuf and JSON Schema are the usual formats; this lesson uses Avro.',
        'A schema also makes the bytes smaller. Field names and types are in the schema, so an Avro record carries only the values, one after another: 12 bytes instead of 39.',
      ],
      callout: { kind: 'tip', text: 'Classes generated from the schema catch mistakes earlier: code that reads a field the schema does not have fails to compile, instead of failing in production.' },
      changes: ['~ Rewind: the log as it was before the rename', '+ A schema for Order: id, customer, total', '~ Value: 39 bytes of JSON → 12 bytes of Avro'],
      metrics: { size: 12, bad: 0, billing: { v: 'ok', tone: 'good' }, calls: null },
      scene: scene(
        {
          kafka: kafka(),
          checkout: checkout({ tags: [tag('writes Avro')] }),
          orders: orders(5, { cells: { 4: 'hot' } }),
          billing: billing({ tags: [tag('reads Avro')] }),
          schema: orderSchema(),
          val: rightPanel('Value at offset 4: 12 bytes', ['a4 10            id 1042', '02 41            customer "A"', '33 33 … 4d 40    total 59.9', '# values only: no names, no types']),
        },
        { produce: produce(), consume: consume() },
        [writes(), reads()],
      ),
    },
    {
      short: 'Embedded',
      chapter: 'problem',
      title: 'Twelve bytes that mean nothing alone',
      body: [
        'Those 12 bytes cannot be read without the schema. <code>a4 10</code> is 1042 only if you know the first field is a long. An Avro reader needs the exact schema the record was <em>written</em> with. That will not always be today’s: a year from now the log will hold records from several versions.',
        'The obvious answer is to send the schema with every record. The Order schema is 140 bytes of JSON; the order itself is 12. Every record would be 92% schema.',
      ],
      callout: { kind: 'tip', text: 'Avro files solve this by storing the schema once, at the top of the file. A topic has no top: consumers start reading wherever their offset is.' },
      changes: ['+ The writer’s schema travels inside every record', '~ Value 12 → 152 bytes'],
      metrics: { size: 152, bad: 0, billing: { v: 'ok', tone: 'good' }, calls: null },
      scene: scene(
        {
          kafka: kafka(),
          checkout: checkout({ tags: [tag('writes Avro')] }),
          orders: orders(5, { cells: { 4: 'hot' } }),
          billing: billing({ tags: [tag('needs writer’s schema', 'amber')] }),
          schema: orderSchema(),
          val: rightPanel('Value at offset 4: 152 bytes', ['! schema as JSON    140 bytes', '  payload            12 bytes', '# the same 140 bytes in every record']),
        },
        { produce: produce(), consume: consume() },
        [writes(), reads()],
      ),
    },
    {
      short: 'Registry',
      chapter: 'solution',
      title: 'Step two: store the schema once, send an id',
      body: [
        'A <span class="term">schema registry</span> is a small service that stores schemas and gives each one a numeric id. Before its first send, Checkout’s serializer registers the Order schema and gets back id 7. It remembers the answer.',
        'The registry is not part of Apache Kafka. It is a separate service that you run next to the cluster and that clients talk to over HTTP. Confluent Schema Registry is the best known; Apicurio Registry and others work on the same idea.',
      ],
      callout: { kind: 'tip', text: 'Apache Kafka’s brokers do not talk to the registry and still check nothing. Everything in this lesson happens in the producer’s serializer and the consumer’s deserializer.' },
      changes: ['+ Schema Registry, outside the Kafka cluster', '+ Checkout registers the Order schema → id 7', '~ Registry calls 0 → 1'],
      metrics: { size: 152, bad: 0, billing: { v: 'ok', tone: 'good' }, calls: 1 },
      scene: scene(
        {
          registry: registry(),
          stored: stored('Schemas', ['> id 7   Order {id, customer, total}']),
          kafka: kafka(),
          checkout: checkout({ tags: [tag('cache: Order → 7', 'green')] }),
          orders: orders(5),
          billing: billing({ tags: [tag('reads Avro')] }),
          schema: orderSchema(),
          val: rightPanel('Register, once', ['POST /subjects/orders-value/versions', '  body: the Order schema', '+ 200 OK  {"id": 7}']),
        },
        { produce: produce(), consume: consume(), reg: toRegistry({ label: 'register Order' }) },
        [writes(0.5), reads(0.5), { path: ['reg'], kind: 'query', bounce: true, rate: 0.5 }],
      ),
    },
    {
      short: '5 bytes',
      chapter: 'technique',
      title: 'Five bytes in front of every record',
      body: [
        'From now on a record carries the id, not the schema. The serializer first writes a <span class="term">magic byte</span>: 0, a marker for this layout. Then comes the schema id as a 4-byte integer, then the Avro payload. 5 + 12 = 17 bytes.',
        'Checkout sends thousands of orders and never asks the registry again. The answer is cached in the serializer: one schema, one call.',
      ],
      callout: { kind: 'tip', text: 'This layout is the Confluent wire format, and most tools understand it. If a plain Avro decoder chokes on a Kafka record, the five extra bytes at the front are usually why. Some serializers can carry the id in a record header instead.' },
      changes: ['+ Each value: magic byte, schema id, payload', '+ Cells show the schema id they carry', '~ Value 152 → 17 bytes', '~ Checkout → registry: idle, the id is cached'],
      metrics: { size: 17, bad: 0, billing: { v: 'ok', tone: 'good' }, calls: 1 },
      scene: scene(
        {
          registry: registry(),
          stored: stored('Schemas', ['> id 7   Order {id, customer, total}']),
          kafka: kafka(),
          checkout: checkout({ tags: [tag('cache: Order → 7', 'green')] }),
          orders: withId(8, { cells: { 4: 'hot' } }),
          billing: billing({ tags: [tag('reads Avro')] }),
          schema: orderSchema(),
          val: wireBytes(),
        },
        { produce: produce(), consume: consume(), reg: toRegistry({ style: 'off', label: 'cached' }) },
        [writes(1.4, tagged), reads(1.4, tagged)],
      ),
    },
    {
      short: 'Read path',
      chapter: 'technique',
      title: 'The consumer fetches the schema once',
      body: [
        'Billing’s deserializer reads the first five bytes of a record, finds id 7 and asks the registry for schema 7. It decodes the remaining 12 bytes with exactly the schema they were written with, and caches the schema.',
        'An id never changes its meaning, so the cached entry never goes stale. Billing needs no copy of Checkout’s code and no shared library. A consumer written next year can still decode a record written today.',
      ],
      callout: { kind: 'insight', text: 'Per record, the registry costs 5 bytes and no network call. Calls happen once per schema, per client.' },
      changes: ['+ Billing looks up schema 7 by its id', '+ Billing caches it', '~ Registry calls 1 → 2'],
      metrics: { size: 17, bad: 0, billing: { v: 'ok', tone: 'good' }, calls: 2 },
      scene: scene(
        {
          registry: registry(),
          stored: stored('Schemas', ['> id 7   Order {id, customer, total}']),
          kafka: kafka(),
          checkout: checkout({ tags: [tag('cache: Order → 7', 'green')] }),
          orders: withId(8, { cells: { 4: 'hot' } }),
          billing: billing({ tags: [tag('cache: 7 → Order', 'green')] }),
          steps: leftPanel('Billing’s deserializer', ['1  byte 0: magic byte, 0', '2  bytes 1–4: schema id 7', '3  schema 7: cache, else registry', '4  decode the other 12 bytes']),
          val: wireBytes(),
        },
        { produce: produce(), consume: consume(), reg: toRegistry({ style: 'off', label: 'cached' }), lookup: fromBilling({ label: 'GET /schemas/ids/7' }) },
        [writes(1, tagged), reads(1, tagged), { path: ['lookup'], kind: 'query', bounce: true, rate: 0.5 }],
      ),
    },
    {
      short: 'Subjects',
      chapter: 'technique',
      title: 'Subjects, versions and where it is all kept',
      body: [
        'Schemas are filed under <span class="term">subjects</span>. A subject is the version history of one contract: version 1, then 2, and so on. By default it is named after the topic: <code>orders-value</code> for the values of <code>orders</code>, <code>orders-key</code> for its keys.',
        'The registry needs somewhere durable to keep all this, and it uses the cluster it serves. Confluent’s registry writes every schema to a compacted topic, <code>_schemas</code>, and rebuilds its in-memory view from that topic when it starts.',
      ],
      callout: { kind: 'tip', text: 'Ids are unique across the whole registry; version numbers count within one subject. Records carry the id.' },
      changes: ['+ Subject orders-value: version 1 is schema id 7', '+ _schemas: a compacted topic holding the registry’s data', '~ Both clients: idle towards the registry'],
      metrics: { size: 17, bad: 0, billing: { v: 'ok', tone: 'good' }, calls: 2 },
      scene: scene(
        {
          registry: registry(),
          stored: stored('Subjects', ['> orders-value    v1 → id 7', '# orders-key: if keys have a schema']),
          kafka: kafkaTall(),
          schemas: schemasTopic(1),
          checkout: checkout({ tags: [tag('cache: Order → 7', 'green')] }),
          orders: withId(9),
          billing: billing({ tags: [tag('cache: 7 → Order', 'green')] }),
          naming: leftPanel('Default subject names', ['<topic>-value    orders-value', '<topic>-key      orders-key', '# one version history per subject']),
          store: rightPanel('Topic _schemas', ['cleanup.policy = compact', 'key    subject + version', 'value  the schema and its id', '# replayed when the registry starts']),
        },
        { produce: produce(), consume: consume(), reg: toRegistry({ style: 'off', label: 'cached' }), lookup: fromBilling({ style: 'off', label: 'cached' }), persist },
        [writes(1, tagged), reads(1, tagged)],
      ),
    },
    {
      short: 'Rejected',
      chapter: 'solution',
      title: 'The same rename, stopped at the door',
      body: [
        'The developer makes the same change again: <code>total</code> becomes <code>amount</code>. This time the new schema has to be registered under <code>orders-value</code> before a single record can be written with it.',
        'Every subject has a <span class="term">compatibility rule</span>. In Confluent’s registry the default is <code>BACKWARD</code>. It asks: could a reader using the new schema still read the records written with version 1? No: those records have no <code>amount</code>. The registry answers 409 Conflict, the serializer throws, and nothing reaches the log.',
      ],
      callout: { kind: 'tip', text: 'In production, set <code>auto.register.schemas=false</code> in the serializer and register schemas from the build pipeline. The breaking change then fails in CI, long before a deploy.' },
      changes: ['+ Checkout v2 tries to register Order with amount', '− Rejected: 409, incompatible with version 1', '~ Bad records in the log: still 0', '~ Registry calls 2 → 3'],
      metrics: { size: 17, bad: { v: 0, tone: 'good' }, billing: { v: 'ok', tone: 'good' }, calls: 3 },
      scene: scene(
        {
          registry: registry(),
          stored: stored('Subject: orders-value', ['  v1 → id 7   id, customer, total', '! v2?  amount for total: rejected']),
          kafka: kafkaTall(),
          schemas: schemasTopic(1),
          checkout: checkout({ tags: [tag('v2 build: rejected', 'red')] }),
          orders: withId(9),
          billing: billing({ tags: [tag('cache: 7 → Order', 'green')] }),
          check: midPanel('Compatibility check: BACKWARD', ['can the new schema read old records?', '  old   id, customer, total', '  new   id, customer, amount', '! amount: not in the old records,', '!         and no default → 409']),
        },
        { produce: produce(), consume: consume(), reg: toRegistry({ label: 'register v2 → 409' }), lookup: fromBilling({ style: 'off', label: 'cached' }), persist },
        [writes(1, tagged), reads(1, tagged), { path: ['reg'], kind: 'query', bounce: true, back: 'fail', rate: 0.5 }],
      ),
    },
    {
      short: 'Outage',
      chapter: 'tradeoff',
      title: 'One more service that has to stay up',
      body: [
        'Every producer and consumer now depends on the registry. Suppose it goes down. Checkout keeps producing, because id 7 is in its cache. Billing was restarted a minute ago: its cache is empty, and it cannot decode a single record until the registry is back.',
        'So run more than one registry instance and monitor them as you monitor brokers. And remember what has not changed: the broker still accepts any bytes. A producer that skips the serializer skips the check.',
      ],
      callout: { kind: 'warn', text: 'Caching softens an outage, it does not remove it. Anything new needs the registry: a restarted client, a new consumer, a new schema version.' },
      changes: ['− Schema Registry is down', '~ Checkout unaffected: id 7 is cached', '− Billing, restarted with an empty cache, cannot decode'],
      metrics: { size: 17, bad: 0, billing: { v: 'stalled', tone: 'bad' }, calls: { v: 'failing', tone: 'bad' } },
      scene: scene(
        {
          registry: registry({ state: 'down' }),
          stored: stored('Subject: orders-value', ['  v1 → id 7   id, customer, total']),
          kafka: kafkaTall(),
          schemas: schemasTopic(1),
          checkout: checkout({ tags: [tag('cache: Order → 7', 'green')] }),
          orders: withId(9, { marks: [mark(6, 'billing', 'red', 'bottom')] }),
          billing: billing({ state: 'hot', tags: [tag('restarted: no cache', 'red')] }),
          outage: midPanel('While the registry is down', ['+ running clients: schemas are cached', '! restarted client: cannot decode', '! new schema version: cannot register', '# so: two or more registry instances']),
        },
        { produce: produce(), consume: consume({ style: 'dashed' }), reg: toRegistry({ style: 'off', label: 'cached' }), lookup: fromBilling({ style: 'fail', label: 'GET /schemas/ids/7' }), persist: { ...persist, style: 'off' } },
        [writes(1, tagged), reads(0.4, tagged), { path: ['lookup'], kind: 'query', rate: 0.8 }],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap',
      body: [
        `<ul class="takeaways">
          <li>Kafka stores <b>bytes</b> and checks nothing. What a record means is a contract between its producer and its consumers.</li>
          <li>A <b>schema</b> (Avro, Protobuf, JSON Schema) writes that contract down and gives a compact encoding.</li>
          <li>A <b>schema registry</b> is a separate service that stores schemas. Each record carries a magic byte and a 4-byte <b>schema id</b>.</li>
          <li>Serializers and deserializers <b>cache</b>: one registry call per schema, not per record.</li>
          <li>Schemas are versioned in <b>subjects</b> (<code>orders-value</code>). A compatibility rule rejects a breaking schema <b>before</b> any record is written.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Schema Evolution</b>. The registry said no to a rename. Which changes does it say yes to, and in what order do you deploy them?' },
      metrics: { size: 17, bad: 0, billing: { v: 'ok', tone: 'good' }, calls: 3 },
      scene: scene(
        {
          registry: registry(),
          stored: stored('Subject: orders-value', ['  v1 → id 7   id, customer, total']),
          kafka: kafkaTall(),
          schemas: schemasTopic(1),
          checkout: checkout({ tags: [tag('cache: Order → 7', 'green')] }),
          orders: withId(9),
          billing: billing({ tags: [tag('cache: 7 → Order', 'green')] }),
        },
        { produce: produce(), consume: consume(), reg: toRegistry({ style: 'off', label: 'cached' }), lookup: fromBilling({ style: 'off', label: 'cached' }), persist },
        [writes(1, tagged), reads(1, tagged)],
      ),
    },
  ],
};
