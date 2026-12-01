import { box, log, zone, panel, link, tag, mark, scene } from '../../../engine/kit.js';

// Three rows, left to right: Kafka topics, Connect in the middle, external systems.
// Row 1 is search, row 2 the warehouse, row 3 the catalog (the only one flowing right to left).
const Y1 = 85;
const Y2 = 200;
const Y3 = 321;

// The orders topic: customer keys and totals by offset; order id = 1041 + offset.
const KEYS = 'ABCADBCEAFBEDACBFA';
const TOTALS = ['59.90', '12.00', '30.00', '18.50', '99.00', '24.90', '7.20', '140.00', '33.00', '61.10', '8.80', '45.00', '75.00', '19.90', '52.40', '27.00', '88.00', '45.00'];
const orders = (from, to, o = {}) => log(120, Y1, 'orders', { slots: 6, labelAt: 'top', from, to, keys: KEYS.slice(from, to), ...o });
const products = (o = {}) => log(120, Y3, 'products', { slots: 6, labelAt: 'top', tone: 'violet', to: 3, ...o });

// External systems. The two databases are tables whose rows change.
const row = (i) => `${1041 + i}  ${KEYS[i]}  ${TOTALS[i].padStart(6)}`;
const warehouse = (rows) => panel(680, Y2, 'Warehouse DB · orders', ['# id    cust  total', ...rows], { w: 200 });
const search = (o = {}) => box(680, Y1, 'Search index', { icon: 'search', tone: 'violet', ...o });
const catalog = (hi = false) =>
  panel(680, Y3, 'Catalog DB · products', ['2105  mug     7.50', '2106  lamp   24.00', `${hi ? '> ' : ''}2107  desk  180.00`], { w: 200 });

// Hand-written glue (steps 1 and 2).
const glue = (y, label, o = {}) => box(400, y, label, { icon: 'code', tone: 'slate', sub: 'custom service', ...o });

// Connect: one zone, with either connectors (the short view) or workers and tasks inside.
const connect = (label, sub) => zone(400, 183, 200, 350, label, { tone: 'pink', sub });
const cSearch = (o = {}) => box(400, Y1, 'search-sink', { icon: 'connector', tone: 'amber', sub: 'sink connector', ...o });
const cWh = (o = {}) => box(400, Y2, 'warehouse-sink', { icon: 'connector', tone: 'teal', sub: 'sink connector', ...o });
const cCat = (o = {}) => box(400, Y3, 'catalog-source', { icon: 'connector', tone: 'violet', sub: 'source connector', ...o });
const connectors = (o = {}) => ({ c_se: cSearch(o.se), c_wh: cWh(o.wh), c_cat: cCat(o.cat) });

const WORKER_Y = { 1: 85, 2: 190, 3: 295 };
const worker = (n, o = {}) => zone(400, WORKER_Y[n], 176, 98, `Worker ${n}`, { tone: 'slate', ...o });
const task = (label, tone, w, slot) => box(400, WORKER_Y[w] + (slot ? 26 : -6), label, { tone, w: 156, h: 26 });

// Links of the short view.
const viewLinks = (o = {}) => ({
  o_se: link('orders', 'c_se', { tone: 'amber' }),
  se_s: link('c_se', 'search', { tone: 'amber' }),
  o_wh: link('orders', 'c_wh', { tone: 'teal', ...o.o_wh }),
  wh_w: link('c_wh', 'wh', { tone: 'teal', ...o.wh_w }),
  cat_c: link('catalog', 'c_cat', { tone: 'violet' }),
  c_p: link('c_cat', 'products', { tone: 'violet' }),
});
const toSearch = (rate = 0.6) => ({ path: ['o_se', 'se_s'], keys: ['B', 'D', 'A', 'F'], rate });
const toWarehouse = (rate = 0.8, o = {}) => ({ path: ['o_wh', 'wh_w'], keys: ['A', 'C', 'B', 'E'], rate, ...o });
const fromCatalog = (rate = 0.35) => ({ path: ['cat_c', 'c_p'], kind: 'query', rate });

// Links of the workers-and-tasks view; `wh1` says where warehouse-sink-1 enters the warehouse panel.
const taskLinks = (wh1Shift) => ({
  o_se: link('orders', 'se0', { tone: 'amber', toShift: 6 }),
  se_s: link('se0', 'search', { tone: 'amber', fromShift: 6 }),
  o_wh0: link('orders', 'wh0', { tone: 'teal' }),
  wh0_w: link('wh0', 'wh', { tone: 'teal', toShift: -34 }),
  o_wh1: link('orders', 'wh1', { tone: 'teal' }),
  wh1_w: link('wh1', 'wh', { tone: 'teal', toShift: wh1Shift }),
  cat_c: link('catalog', 'ca0', { tone: 'violet' }),
  c_p: link('ca0', 'products', { tone: 'violet' }),
});
const taskFlows = (wh1Rate = 0.6) => [
  { path: ['o_se', 'se_s'], keys: ['B', 'D', 'A', 'F'], rate: 0.6 },
  { path: ['o_wh0', 'wh0_w'], keys: ['A', 'C', 'E'], rate: 0.6 },
  { path: ['o_wh1', 'wh1_w'], keys: ['B', 'D', 'F'], rate: wh1Rate },
  { path: ['cat_c', 'c_p'], kind: 'query', rate: 0.35 },
];

const status = (lines) => panel(400, 436, 'GET /connectors/warehouse-sink/status', lines);

export default {
  id: 'kafka-connect',
  title: 'Kafka Connect',
  summary: 'Copying data between Kafka and other systems with configuration instead of hand-written consumers.',
  minutes: 12,
  level: 'intermediate',
  metrics: [
    { key: 'custom', label: 'Custom services', better: 'lower' },
    { key: 'connectors', label: 'Connectors' },
    { key: 'tasks', label: 'Tasks running', better: 'higher' },
    { key: 'lag', label: 'Warehouse lag', unit: 'msgs', better: 'lower' },
    { key: 'dlq', label: 'In DLQ' },
  ],
  legend: ['record', ['query', 'row read from a database'], ['meta', 'config'], ['fetch', 'schema lookup'], ['ack', 'schema response'], ['commit', 'source offset'], ['fail', 'failed record'], 'dup'],
  goals: [
    { text: 'What source and sink connectors are, and what the framework does for them', step: 3 },
    { text: 'How a connector is created: config over REST, stored in Kafka topics', step: 4 },
    { text: 'Workers, tasks and tasks.max, and what happens when a worker dies', step: 6 },
    { text: 'What converters and single message transforms are for', step: 7 },
    { text: 'How sinks and sources remember their position', step: 8 },
    { text: 'Error tolerance, dead letter queues and why sinks should upsert', step: 11 },
  ],
  quiz: [
    {
      q: '<code>orders</code> has 4 partitions and warehouse-sink is too slow with <code>tasks.max=2</code>. You set <code>tasks.max=8</code>. How many tasks copy data?',
      options: ['8: every task opens its own connection to the warehouse', '4: sink tasks are consumers in one group, one per partition at most', '2: the tasks that already run keep their partitions'],
      answer: 1,
      why: 'The tasks of a sink connector are consumers in one group, and a partition is read by one member. Four partitions keep four tasks busy; the other four sit idle.',
    },
    {
      q: 'Both warehouse-sink tasks are <code>FAILED</code> on the order whose time cannot be parsed. Someone restarts them over REST and changes nothing else. What happens?',
      options: ['They skip the record: a restart moves past a failure', 'They run, and Connect parks the record in a dead letter queue', 'They fail again: the committed offset still points at that record'],
      answer: 2,
      why: 'A restart resumes at the last committed offset, and the bad record is still the next one. Something has to change: fix the data or the transform, or set <code>errors.tolerance=all</code> with a dead letter queue.',
    },
    {
      q: 'The worker that runs catalog-source crashes. How does the restarted task know which product rows it has already copied?',
      options: ['It reads the source offset that the framework saved in the offsets topic', 'It reads the committed offset of a consumer group named connect-catalog-source', 'It cannot know: a source connector copies the whole table again'],
      answer: 0,
      why: 'A source reads a database, so it has no Kafka offset to commit. It describes its position in its own terms (the last row id) and Connect stores that in <code>offset.storage.topic</code>. Consumer groups belong to sinks.',
    },
    {
      q: 'A warehouse-sink task writes order 1058, and its worker dies before the offset is committed. The sink runs with <code>insert.mode=upsert</code>. What is in the warehouse after the task restarts?',
      options: ['Two rows for 1058, because Connect delivers at least once', 'One row: the repeat overwrites the row with the same key', 'No row: the write without a commit is rolled back'],
      answer: 1,
      why: 'The record is delivered twice, which is what at least once means. The upsert writes by primary key, so the second delivery replaces the first with the same values.',
    },
  ],
  steps: [
    {
      short: 'By hand',
      chapter: 'setup',
      title: 'One pipeline, written by hand',
      body: [
        'The warehouse runs on its own database. To pack a parcel it needs every order, so someone writes a small service: read <code>orders</code>, insert a row, commit the offset.',
        'It is forty lines of consumer code and it works. It is also one more service: something to deploy, to monitor, and to fix when the database is down and the inserts fail.',
      ],
      callout: { kind: 'tip', text: 'Nothing in this service is new. It is the poll loop, the offset commit and the retry from the consuming lessons, pointed at a database.' },
      metrics: { custom: 1, connectors: 0, tasks: 0, lag: 0, dlq: null },
      scene: scene(
        {
          orders: orders(0, 3),
          g_wh: glue(Y2, 'orders-to-warehouse'),
          wh: warehouse([row(0), row(1), row(2)]),
          loop: panel(400, 372, 'orders-to-warehouse: the loop', ['poll orders', 'INSERT each one into the warehouse', 'commit the offsets', '# and: retry when the DB is down,', '# park bad records, scale, alert']),
        },
        { o_g: link('orders', 'g_wh', { label: 'poll' }), g_w: link('g_wh', 'wh', { label: 'INSERT' }) },
        [{ path: ['o_g', 'g_w'], keys: ['A', 'B', 'C'], rate: 0.8 }],
      ),
    },
    {
      short: 'Glue again',
      chapter: 'problem',
      title: 'The same glue, written again',
      body: [
        'The catalog team keeps products in a database of their own, and other services want them in Kafka. A second service: query the table for new rows, produce them to <code>products</code>, remember the last row copied.',
        'Then the search team asks for orders in their index. That is a third service made of the same parts: position tracking, retries, error handling, scaling, a dashboard. None of that code is about warehouses, catalogs or search.',
      ],
      callout: { kind: 'warn', text: 'Each copy gets the hard parts wrong in its own way: one loses records in a crash, another writes them twice, a third stops for good on a record it cannot parse.' },
      changes: ['+ catalog-to-kafka: a second hand-written service', '+ Search wants orders too: a third would follow', '~ Custom services 1 → 2'],
      metrics: { custom: { v: 2, tone: 'warn' }, connectors: 0, tasks: 0, lag: 0, dlq: null },
      scene: scene(
        {
          orders: orders(0, 4),
          products: products(),
          g_wh: glue(Y2, 'orders-to-warehouse', { tags: [tag('offsets · retries · scaling', 'amber')] }),
          g_cat: glue(Y3, 'catalog-to-kafka', { tags: [tag('offsets · retries · scaling', 'amber')] }),
          wh: warehouse([row(1), row(2), row(3)]),
          search: search({ tags: [tag('wants orders too', 'amber')] }),
          catalog: catalog(),
        },
        {
          o_g: link('orders', 'g_wh', { label: 'poll' }),
          g_w: link('g_wh', 'wh', { label: 'INSERT' }),
          o_s: link('orders', 'search', { style: 'off', label: 'a third service?' }),
          cat_g: link('catalog', 'g_cat', { label: 'SELECT' }),
          g_p: link('g_cat', 'products'),
        },
        [
          { path: ['o_g', 'g_w'], keys: ['A', 'B', 'C'], rate: 0.8 },
          { path: ['cat_g', 'g_p'], kind: 'query', rate: 0.35 },
        ],
      ),
    },
    {
      short: 'Connect',
      chapter: 'solution',
      title: 'Kafka Connect runs connectors',
      body: [
        '<span class="term">Kafka Connect</span> is a framework, shipped with Kafka, for exactly this copying. You run a <span class="term">worker</span>, a JVM process, and give it <span class="term">connectors</span>.',
        'A <span class="term">sink connector</span> copies a topic into an external system. A <span class="term">source connector</span> copies an external system into a topic. The connector plugin knows how to talk to the database. The framework does the rest: positions, retries, scaling, status.',
      ],
      callout: { kind: 'tip', text: 'Kafka itself ships only a handful of connectors. Plugins for JDBC databases, Elasticsearch, S3 and hundreds of other systems come from vendors and the community, and are installed on the workers.' },
      changes: ['− Both hand-written services', '+ A Connect worker', '+ warehouse-sink and catalog-source', '~ Custom services 2 → 0'],
      metrics: { custom: 0, connectors: 2, tasks: 2, lag: 0, dlq: null },
      scene: scene(
        {
          orders: orders(0, 5),
          products: products(),
          connect: connect('Connect worker'),
          c_wh: cWh(),
          c_cat: cCat(),
          wh: warehouse([row(2), row(3), row(4)]),
          search: search({ tags: [tag('wants orders too', 'amber')] }),
          catalog: catalog(),
        },
        {
          o_wh: link('orders', 'c_wh', { tone: 'teal' }),
          wh_w: link('c_wh', 'wh', { tone: 'teal' }),
          cat_c: link('catalog', 'c_cat', { tone: 'violet' }),
          c_p: link('c_cat', 'products', { tone: 'violet' }),
        },
        [toWarehouse(), fromCatalog()],
      ),
    },
    {
      short: 'REST config',
      chapter: 'technique',
      title: 'A connector is configuration',
      body: [
        'Nobody writes code for the search team. They send a few lines of configuration to the worker’s REST API (port 8083 by default): which plugin, which topic, where the index lives. Seconds later <code>search-sink</code> is running.',
        'This worker runs in <span class="term">distributed mode</span>, the usual way to run Connect, so it keeps nothing in local files. It writes the config to a compacted Kafka topic. Two more topics hold the positions of source connectors and the status of every connector and task.',
      ],
      callout: { kind: 'tip', text: 'The worker settings <code>config.storage.topic</code>, <code>offset.storage.topic</code> and <code>status.storage.topic</code> name the three topics. Changing a connector later is a <code>PUT</code> to the same API, and Connect restarts its tasks with the new config.' },
      changes: ['+ search-sink, created by one REST call', '+ Its config is stored in a Kafka topic', '~ Connectors 2 → 3'],
      metrics: { custom: 0, connectors: 3, tasks: 3, lag: 0, dlq: null },
      scene: scene(
        {
          orders: orders(0, 6),
          products: products(),
          connect: connect('Connect worker'),
          ...connectors(),
          wh: warehouse([row(3), row(4), row(5)]),
          search: search(),
          catalog: catalog(),
          post: panel(430, 438, 'POST :8083/connectors', ['> name            = search-sink', 'connector.class = ElasticsearchSink…', 'topics          = orders', 'tasks.max       = 1'], { w: 262 }),
          topics: panel(140, 440, 'Kafka: Connect’s own topics', ['connect-configs  what to run', 'connect-offsets  source positions', 'connect-status   who runs what']),
        },
        {
          ...viewLinks(),
          post_c: link('post', 'connect', { fromSide: 't', toSide: 'b', toShift: 30, tone: 'amber' }),
          store: link('connect', 'topics', { fromSide: 'l', fromShift: 160, toSide: 't', toShift: 100, label: 'stored', style: 'dashed' }),
        },
        [toSearch(), toWarehouse(), fromCatalog(), { path: ['post_c'], kind: 'meta', rate: 0.5 }, { path: ['store'], kind: 'meta', rate: 0.5 }],
      ),
    },
    {
      short: 'Workers',
      chapter: 'technique',
      title: 'Workers share the tasks',
      body: [
        'One worker is one point of failure. Start more workers with the same <code>group.id</code> and they find each other and form a Connect cluster. Any of them takes REST calls.',
        'A connector does not copy data itself. It splits the work into <span class="term">tasks</span>, at most <code>tasks.max</code> (default 1), and the cluster spreads the tasks over the workers. With <code>tasks.max=2</code>, warehouse-sink runs two tasks. They are two consumers in one group, so they divide the partitions of <code>orders</code> between them.',
      ],
      callout: { kind: 'tip', text: 'For a sink, more tasks than partitions buys nothing: the extra tasks sit idle, like extra consumers in a group. Many source connectors can only ever use one task.' },
      changes: ['+ Two more workers: a Connect cluster', '~ warehouse-sink: tasks.max 1 → 2', '~ Four tasks spread over three workers'],
      metrics: { custom: 0, connectors: 3, tasks: 4, lag: 0, dlq: null },
      scene: scene(
        {
          orders: orders(2, 8),
          products: products(),
          connect: connect('Connect cluster', '3 workers'),
          w1: worker(1),
          w2: worker(2),
          w3: worker(3),
          se0: task('search-sink-0', 'amber', 1, 0),
          wh0: task('warehouse-sink-0', 'teal', 1, 1),
          wh1: task('warehouse-sink-1', 'teal', 2, 0),
          ca0: task('catalog-source-0', 'violet', 3, 1),
          wh: warehouse([row(5), row(6), row(7)]),
          search: search(),
          catalog: catalog(),
          status: status(['connector  RUNNING  worker-1', 'task 0     RUNNING  worker-1', 'task 1     RUNNING  worker-2']),
        },
        taskLinks(-16),
        taskFlows(),
      ),
    },
    {
      short: 'Worker dies',
      chapter: 'technique',
      title: 'A worker dies, its task waits',
      body: [
        'Worker 2 loses power, and <code>warehouse-sink-1</code> with it. After 10 seconds without heartbeats (the worker’s <code>session.timeout.ms</code>), the group coordinator drops worker 2 and the Connect cluster rebalances.',
        'Connect does not move the task at once. It waits <code>scheduled.rebalance.max.delay.ms</code>, five minutes by default, in case the worker is only restarting. The data does not wait: after 45 seconds the dead task’s consumer is out of its group, and <code>warehouse-sink-0</code> takes over its partitions.',
      ],
      callout: { kind: 'warn', text: 'If worker 2 is not back within five minutes, the task starts on worker 3 and the partitions are split again. Until then the status API still says the task is <code>RUNNING</code> on worker 2: a dead worker cannot update it.' },
      changes: ['− Worker 2 is down, warehouse-sink-1 with it', '~ warehouse-sink-0 reads every partition', '~ Tasks running 4 → 3', '~ Warehouse lag 0 → 35 while it catches up'],
      metrics: { custom: 0, connectors: 3, tasks: 3, lag: { v: 35, tone: 'warn' }, dlq: null },
      scene: scene(
        {
          orders: orders(4, 10),
          products: products(),
          connect: connect('Connect cluster', '2 workers'),
          w1: worker(1),
          w2: worker(2, { state: 'down' }),
          w3: worker(3),
          se0: task('search-sink-0', 'amber', 1, 0),
          wh0: task('warehouse-sink-0', 'teal', 1, 1),
          wh1: { ...task('warehouse-sink-1', 'teal', 2, 0), state: 'down' },
          ca0: task('catalog-source-0', 'violet', 3, 1),
          wh: warehouse([row(6), row(7), row(8)]),
          search: search(),
          catalog: catalog(),
          status: status(['connector  RUNNING  worker-1', 'task 0     RUNNING  worker-1', '! task 1     RUNNING  worker-2', '# stale: worker-2 is down']),
        },
        {
          ...taskLinks(-16),
          o_wh1: link('orders', 'wh1', { style: 'off' }),
          wh1_w: link('wh1', 'wh', { style: 'off', toShift: -16 }),
        },
        [
          { path: ['o_se', 'se_s'], keys: ['B', 'D', 'A', 'F'], rate: 0.6 },
          { path: ['o_wh0', 'wh0_w'], keys: ['A', 'B', 'C', 'D', 'E', 'F'], rate: 1.6 },
          { path: ['cat_c', 'c_p'], kind: 'query', rate: 0.35 },
        ],
      ),
    },
    {
      short: 'Converters',
      chapter: 'technique',
      title: 'Converters and transforms',
      body: [
        'In the topic an order is bytes: Avro, written with the schema registry. The warehouse wants columns. In between sits a <span class="term">converter</span>. For a sink it turns bytes into a record with a schema; for a source it does the reverse. <code>value.converter</code> picks it: Avro, JSON, Protobuf, plain strings.',
        'After the converter, a chain of <span class="term">single message transforms</span> (SMTs) can change each record a little. A transform can rename or drop a field, mask a value, or route the record to another topic. This one parses the order time from text into a real timestamp.',
      ],
      callout: { kind: 'warn', text: 'A transform sees one record at a time and remembers nothing. Joining, counting or anything that needs history is stream processing, not a transform. Kafka ships the JSON and string converters; the Avro and Protobuf ones come with the schema registry.' },
      changes: ['+ Worker 2 is back; the short view again', '+ Inside warehouse-sink: converter, then transform', '+ The converter looks up schema 7 in the registry'],
      metrics: { custom: 0, connectors: 3, tasks: 4, lag: 0, dlq: null },
      scene: scene(
        {
          orders: orders(5, 11),
          products: products(),
          connect: connect('Connect cluster', '3 workers'),
          ...connectors(),
          wh: warehouse([row(8), row(9), row(10)]),
          search: search(),
          catalog: catalog(),
          rec: panel(215, 430, 'One record through warehouse-sink', ['bytes in topic   00 00 00 00 07 0a…', '> value.converter  AvroConverter', '  → {id: 1051, placed: "2026-11-30…"}', '> transforms       TimestampConverter', '  → {id: 1051, placed: TIMESTAMP}'], { w: 300 }),
          registry: box(605, 430, 'Schema Registry', { icon: 'registry', tone: 'teal', sub: 'schema id 7' }),
        },
        { ...viewLinks(), reg: link('rec', 'registry', { label: 'schema 7?' }) },
        [toSearch(), toWarehouse(), fromCatalog(), { path: ['reg'], kind: 'fetch', bounce: true, back: 'ack', rate: 0.5 }],
      ),
    },
    {
      short: 'Positions',
      chapter: 'technique',
      title: 'Who remembers the position?',
      body: [
        'A sink task is a Kafka consumer. Each sink connector gets a consumer group of its own, named <code>connect-</code> plus the connector’s name, and its position is an ordinary committed offset. Lag monitoring works on it like on any group.',
        'A source has no Kafka offset to commit: it reads a database. So the connector describes its position in its own terms, here the id of the last row copied. The framework saves that <span class="term">source offset</span> in the offsets topic. After a restart the task asks for it and continues from there.',
      ],
      callout: { kind: 'tip', text: 'catalog-source finds new rows by querying the table. That misses deletes, and any change that is overwritten between two queries. The next lesson reads the database’s transaction log instead.' },
      changes: ['+ Committed offsets of the two sink groups', '+ catalog-source saves a source offset: row 2107', '~ warehouse-sink is one record behind'],
      metrics: { custom: 0, connectors: 3, tasks: 4, lag: 1, dlq: null },
      scene: scene(
        {
          orders: orders(6, 12, { marks: [mark(12, 'search-sink', 'amber'), mark(11, 'warehouse-sink', 'teal', 'bottom')] }),
          products: products(),
          connect: connect('Connect cluster', '3 workers'),
          ...connectors(),
          wh: warehouse([row(8), row(9), row(10)]),
          search: search(),
          catalog: catalog(true),
          groups: panel(140, 438, 'Consumer groups (sinks)', ['connect-search-sink     at 12', 'connect-warehouse-sink  at 11', '# kept in __consumer_offsets']),
          offs: panel(400, 438, 'Topic connect-offsets', ['key    catalog-source, products', '> value  last id copied = 2107', '# flushed every 60 s by default']),
        },
        { ...viewLinks(), soff: link('c_cat', 'offs', { fromSide: 'b', toSide: 't', tone: 'violet' }) },
        [toSearch(), toWarehouse(), fromCatalog(), { path: ['soff'], kind: 'commit', rate: 0.5 }],
      ),
    },
    {
      short: 'Bad record',
      chapter: 'problem',
      title: 'One bad record stops a connector',
      body: [
        'An order arrives whose time field says <em>12 March</em> instead of a timestamp. The transform cannot parse it and throws.',
        'By default (<code>errors.tolerance=none</code>) the task fails on the spot. Its partition passes to the connector’s other task, which reads the same record and fails too. Connect moves tasks off dead workers. It does not restart a task that failed by itself: that task stays <code>FAILED</code> until someone restarts it over REST.',
        'Restarting does not help either. The same record is still next.',
      ],
      callout: { kind: 'warn', text: 'search-sink has no such transform and reads straight past the same record. A poison pill is poison for one consumer’s logic, not for the topic.' },
      changes: ['+ Offset 12: an order with an unparseable time', '− Both warehouse-sink tasks FAILED', '~ The warehouse stops receiving orders'],
      metrics: { custom: 0, connectors: 3, tasks: { v: 2, tone: 'bad' }, lag: { v: 2, tone: 'bad' }, dlq: null },
      scene: scene(
        {
          orders: orders(8, 14, { cells: { 12: 'hot' }, marks: [mark(14, 'search-sink', 'amber'), mark(12, 'warehouse-sink', 'red', 'bottom')] }),
          products: products(),
          connect: connect('Connect cluster', '3 workers'),
          ...connectors({ wh: { state: 'down', tags: [tag('2 tasks FAILED', 'red')] } }),
          wh: warehouse([row(9), row(10), row(11)]),
          search: search(),
          catalog: catalog(),
          status: status(['connector  RUNNING', '! task 0     FAILED', '! task 1     FAILED', '# trace: Tolerance exceeded in error…']),
        },
        viewLinks({ o_wh: { style: 'fail', toShift: -10 }, wh_w: { style: 'off' } }),
        [toSearch(), { path: ['o_wh'], keys: ['D'], rate: 0.6 }, fromCatalog()],
      ),
    },
    {
      short: 'DLQ',
      chapter: 'solution',
      title: 'Tolerate the error, keep the record',
      body: [
        'With <code>errors.tolerance=all</code>, a record that fails in the converter or in a transform is skipped instead of killing the task. Skipping silently would lose it, so a sink connector can name a <span class="term">dead letter queue</span>: a topic that receives the original record, untouched.',
        'The third line of the config switches on context headers. Every record in <code>orders-dlq</code> then says why it is there: its topic and offset, the connector, the stage that failed, the exception. The new config restarts the failed tasks and the warehouse catches up. One order waits for a human.',
      ],
      callout: { kind: 'tip', text: 'The dead letter queue exists for sink connectors only, and it covers conversion and transforms. Whether a record that the <em>database</em> rejects can go there depends on the connector. Alert on anything that lands in a DLQ.' },
      changes: ['+ errors.tolerance = all', '+ orders-dlq receives the bad record', '~ Tasks restarted: 2 → 4 running', '~ Warehouse lag 2 → 0', '~ In DLQ: 1'],
      metrics: { custom: 0, connectors: 3, tasks: 4, lag: 0, dlq: { v: 1, tone: 'warn' } },
      scene: scene(
        {
          orders: orders(10, 16, { cells: { 12: 'dim' }, marks: [mark(16, 'warehouse-sink', 'teal', 'bottom')] }),
          dlq: log(120, 212, 'orders-dlq', { slots: 6, labelAt: 'top', to: 1, keys: ['D'] }),
          products: products(),
          connect: connect('Connect cluster', '3 workers'),
          ...connectors(),
          wh: warehouse([row(13), row(14), row(15)]),
          search: search(),
          catalog: catalog(),
          cfg: panel(400, 438, 'warehouse-sink: config', ['> errors.tolerance = all', '> errors.deadletterqueue.topic.name = orders-dlq', '> errors.deadletterqueue.context.headers.enable = true', '# header __connect.errors.stage: TRANSFORMATION']),
        },
        { ...viewLinks({ o_wh: { toShift: -10 } }), to_dlq: link('c_wh', 'dlq', { fromShift: 12, tone: 'red', label: 'bad record' }) },
        [toSearch(), toWarehouse(), fromCatalog(), { path: ['o_wh', 'to_dlq'], kind: 'fail', rate: 0.25 }],
      ),
    },
    {
      short: 'Upsert',
      chapter: 'tradeoff',
      title: 'At least once, so write idempotently',
      body: [
        'A warehouse-sink task inserts order 1058, and its worker dies before the offset is committed. The task restarts elsewhere, reads the same record and writes it again. Connect delivers <b>at least once</b>, like any consumer that commits after processing.',
        'So the sink has to make a repeat harmless. warehouse-sink uses a JDBC sink plugin, and with <code>insert.mode=upsert</code> it writes by primary key: the second write of order 1058 overwrites the first with the same values. One row, however often it is delivered.',
      ],
      callout: { kind: 'insight', text: 'Write your own consumer when the job is more than copying: business decisions, calls to other services, several steps that belong together. Connect moves data between systems. It is not the place for logic.' },
      changes: ['~ Order 1058 is delivered twice', '+ insert.mode = upsert: still one row', '~ Duplicates in the warehouse: none'],
      metrics: { custom: 0, connectors: 3, tasks: 4, lag: 0, dlq: 1 },
      scene: scene(
        {
          orders: orders(12, 18, { cells: { 17: 'hot' }, marks: [mark(18, 'warehouse-sink', 'teal', 'bottom')] }),
          dlq: log(120, 212, 'orders-dlq', { slots: 6, labelAt: 'top', to: 1, keys: ['D'] }),
          products: products(),
          connect: connect('Connect cluster', '3 workers'),
          ...connectors(),
          wh: warehouse([row(15), row(16), `+ ${row(17)}  ×2`]),
          search: search(),
          catalog: catalog(),
          cfg: panel(400, 438, 'warehouse-sink: config', ['> insert.mode = upsert', '> pk.mode     = record_value', '> pk.fields   = id', '# a repeat overwrites its own row']),
        },
        { ...viewLinks({ o_wh: { toShift: -10 } }), to_dlq: link('c_wh', 'dlq', { fromShift: 12, style: 'off' }) },
        [toSearch(), toWarehouse(0.9, { keys: null, pattern: ['record', 'record', 'dup'] }), fromCatalog()],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap',
      body: [
        `<ul class="takeaways">
          <li><b>Kafka Connect</b> is a framework for copying data: source connectors bring it into Kafka, sink connectors take it out.</li>
          <li>A connector is <b>configuration</b> sent to a REST API. Workers keep configs, source positions and status in Kafka topics.</li>
          <li>A connector is split into <b>tasks</b> (<code>tasks.max</code>). The workers of a cluster share them, and take over the tasks of a worker that dies.</li>
          <li><b>Converters</b> translate between bytes and records; <b>single message transforms</b> make small per-record changes.</li>
          <li>Sinks are consumer groups; sources save their own <b>source offsets</b>.</li>
          <li>Delivery is at least once: let sinks <b>upsert</b>, and give them a <b>dead letter queue</b>.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>CDC &amp; the Outbox Pattern</b>. A service that writes to its database and to Kafka can lose one of the two writes. A source connector on the database’s log fixes that.' },
      metrics: { custom: 0, connectors: 3, tasks: 4, lag: 0, dlq: 1 },
      scene: scene(
        {
          orders: orders(12, 18),
          dlq: log(120, 212, 'orders-dlq', { slots: 6, labelAt: 'top', to: 1, keys: ['D'] }),
          products: products(),
          connect: connect('Connect cluster', '3 workers'),
          ...connectors(),
          wh: warehouse([row(15), row(16), row(17)]),
          search: search(),
          catalog: catalog(),
        },
        { ...viewLinks({ o_wh: { toShift: -10 } }), to_dlq: link('c_wh', 'dlq', { fromShift: 12, style: 'off' }) },
        [toSearch(), toWarehouse(), fromCatalog()],
      ),
    },
  ],
};
