import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// The cast: shoppers/fleet on the left, Firestore / Memorystore / Bigtable stores on the right.
const shopper = (y = 180, o = {}) => box(96, y, 'Shoppers', { icon: 'users', tone: 'slate', sub: 'web + mobile app', ...o });
const store = (y = 180, o = {}) => box(96, y, 'Storefront Fleet', { icon: 'cart', tone: 'orange', ...o });
const iot = (y = 180, o = {}) => box(96, y, 'Warehouse Telemetry', { icon: 'truck', tone: 'teal', ...o });

// The Bigtable cluster of steps 6 to 8: three nodes in front of Colossus. Each step says what differs.
const btNode = (n, y, o = {}) => box(420, y, `Node ${n}`, { icon: 'broker', tone: 'teal', ...o });
const colossus = (o = {}) => box(668, 182, 'Colossus', { icon: 'disk', tone: 'teal', sub: 'tablet files', ...o });
const btLinks = (o1 = {}, o2 = {}, o3 = {}) => ({
  w1: link('iot', 'n1', { fromSide: 'r', toSide: 'l', fromShift: -14, tone: 'teal', label: '10k/s', mid: 0.55, labelAt: 0.72, ...o1 }),
  w2: link('iot', 'n2', { fromSide: 'r', toSide: 'l', fromShift: 0, tone: 'teal', label: '10k/s', mid: 0.55, labelAt: 0.72, ...o2 }),
  w3: link('iot', 'n3', { fromSide: 'r', toSide: 'l', fromShift: 14, tone: 'teal', label: '10k/s', mid: 0.55, labelAt: 0.72, ...o3 }),
  c1: link('n1', 'colossus', { fromSide: 'r', toSide: 'l', toShift: -14, tone: 'teal', mid: 0.5, ...(o1.style === 'off' ? { style: 'off' } : {}) }),
  c2: link('n2', 'colossus', { fromSide: 'r', toSide: 'l', toShift: 0, tone: 'teal', mid: 0.5, ...(o2.style === 'off' ? { style: 'off' } : {}) }),
  c3: link('n3', 'colossus', { fromSide: 'r', toSide: 'l', toShift: 14, tone: 'teal', mid: 0.5 }),
});
const spreadWrites = [
  { path: ['w1', 'c1'], kind: 'http', rate: 0.9 },
  { path: ['w2', 'c2'], kind: 'http', rate: 0.9 },
  { path: ['w3', 'c3'], kind: 'http', rate: 0.9 },
];

// Steps 9 and 10 (the recap) show the same picture: which data goes to which store.
const mapScene = () => scene(
  {
    c1: box(134, 72, 'Carts & Orders', { icon: 'phone', tone: 'slate', sub: 'apps stay in sync' }),
    d1: box(612, 72, 'Firestore', { icon: 'db', tone: 'violet', sub: 'firestore.googleapis.com', tags: [tag('documents + listeners', 'green')] }),
    c2: box(134, 174, 'Sessions & Promos', { icon: 'cart', tone: 'orange', sub: 'hot reads' }),
    d2: box(612, 174, 'Memorystore Redis', { icon: 'zap', tone: 'violet', sub: 'redis.googleapis.com', tags: [tag('RAM, under 1 ms', 'green')] }),
    c3: box(134, 276, 'Warehouse Sensors', { icon: 'truck', tone: 'teal', sub: '30k writes/s · 10 TB' }),
    d3: box(612, 276, 'Bigtable', { icon: 'layers', tone: 'violet', sub: 'roles/bigtable.user', tags: [tag('rows sorted by key', 'green')] }),
    info: panel(400, 418, 'Which store for which data', [
      '+ Firestore   : documents, live listeners, offline apps',
      '+ Memorystore : copies of hot keys in RAM, may evict',
      '+ Bigtable    : heavy writes, scans by row key prefix',
      '# none of them is a relational database',
    ], { w: 560 }),
  },
  {
    m1: link('c1', 'd1', { tone: 'violet', label: 'documents' }),
    m2: link('c2', 'd2', { tone: 'orange', label: 'GET by key' }),
    m3: link('c3', 'd3', { tone: 'teal', label: 'sensor-first key' }),
  },
  [
    { path: ['m1'], kind: 'http', bounce: true, back: 'event', rate: 0.7 },
    { path: ['m2'], kind: 'fetch', bounce: true, back: 'ack', rate: 0.9 },
    { path: ['m3'], kind: 'http', rate: 1.0 },
  ],
);

export default {
  id: 'firestore-bigtable',
  title: 'Firestore, Memorystore & Bigtable',
  summary: 'Documents that sync in Firestore, hot reads from Memorystore, and Bigtable row keys that spread writes.',
  minutes: 10,
  level: 'intermediate',
  metrics: [
    { key: 'latency', label: 'p99 latency', unit: 'ms', better: 'lower' },
    { key: 'ops', label: 'Load' },
    { key: 'hot', label: 'Bottleneck' },
    { key: 'engine', label: 'Data store' },
  ],
  legend: [
    ['http', 'write'],
    ['fetch', 'read'],
    ['event', 'pushed change'],
    ['ack', 'reply'],
    ['fail', 'failed write'],
  ],
  goals: [
    { text: 'How Firestore keeps documents and pushes every change to a real-time listener', step: 2 },
    { text: 'Why a few hot documents and one shared counter slow Firestore in a flash sale', step: 3 },
    { text: 'How Memorystore serves hot reads from RAM, and why a cache holds only what fits in RAM', step: 4 },
    { text: 'How a row key that starts with a timestamp sends every Bigtable write to one node', step: 7 },
    { text: 'How leading the row key with the sensor ID spreads writes across all nodes', step: 8 },
  ],
  quiz: [
    {
      q: 'A shopper has cart <code>carts/user_42</code> open on a phone and on a laptop. The phone adds an item. In this lesson’s design, how does the laptop find out?',
      options: [
        'It asks the Firestore REST API for the document every few seconds',
        'Its listener on the document is sent a new snapshot by Firestore',
        'Memorystore publishes the changed key to every connected browser',
      ],
      answer: 1,
      why: 'A real-time listener stays attached to the document, and Firestore pushes a new snapshot when it changes. Polling is what listeners replace. Memorystore has only a private IP address, so no browser can reach it.',
    },
    {
      q: 'During the sale, checkouts fail with <code>ABORTED: Too much contention on these documents</code>, while reads of other documents stay fast. What is the cause?',
      options: [
        'Every checkout updates the same counter document in a transaction',
        'The database has used up the write capacity that was provisioned',
        'The Storefront fleet has opened more listeners than Firestore allows',
      ],
      answer: 0,
      why: 'Firestore has no capacity to provision: it spreads load across documents. On Standard edition, the default, the fleet’s transactions wait for each other and then retry until some abort. Enterprise edition retries without waiting. A distributed counter, or counting in Redis, removes the single hot document.',
    },
    {
      q: 'A teammate wants to keep the 10 TB of sensor history in the Redis instance too, because Redis answers in under a millisecond. What is the strongest objection?',
      options: [
        'Redis has only a public endpoint, so sensors would write over the internet',
        'Redis serves only reads from memory, so 30,000 writes/s would stall it',
        'It all has to fit in RAM: 300 GB per instance, and a full one evicts keys',
      ],
      answer: 2,
      why: 'Everything in Redis sits in RAM. One Memorystore for Redis instance holds at most 300 GB, and when memory fills it evicts keys. Redis writes are served from memory as well, and the instance has only a private IP address.',
    },
    {
      q: 'A 3-node Bigtable cluster shows Node 3 at 100% CPU while Nodes 1 and 2 are nearly idle. The row key is <code>YYYYMMDDHHMM#sensor_id</code>. Why would a fourth node not help?',
      options: [
        'Bigtable rebalances tablets only when a cluster is first created',
        'New keys always sort last, so one tablet on one node takes them all',
        'Colossus accepts writes from only one node of a cluster at a time',
      ],
      answer: 1,
      why: 'Rows are sorted by key and each tablet is served by one node. A key that starts with the time puts every new row at the end of the table, however many nodes there are. Bigtable does rebalance all the time, but it cannot spread rows that all belong in the last tablet.',
    },
    {
      q: 'Which row key spreads the writes of 1,000 sensors across the nodes and still returns one sensor’s newest readings first?',
      options: [
        '<code>sensor_id#reversed_timestamp</code>',
        '<code>reversed_timestamp#sensor_id</code>',
        '<code>hash(timestamp)#sensor_id</code>',
      ],
      answer: 0,
      why: 'Sensor first spreads the writes, because 1,000 sensors write at once all over the key space; the reversed timestamp then sorts each sensor’s newest row first. A reversed timestamp in front still moves in one direction, so one tablet takes every write. A hash spreads writes but destroys the order a scan needs.',
    },
  ],
  steps: [
    {
      short: 'Firestore',
      chapter: 'setup',
      title: 'Carts live in Firestore documents',
      body: [
        'Nimbus Shop keeps each cart in <span class="term">Firestore</span> (<code>firestore.googleapis.com</code>), a serverless document database: you size no servers and pay per use.',
        'A <span class="term">document</span> is a small JSON-like record, such as <code>carts/user_42</code>, kept in a <span class="term">collection</span>. It runs in <span class="term">Native mode</span>, where phones and browsers talk to Firestore directly.',
        'In this example 99 of 100 requests finish within 12 ms: the <span class="term">p99 latency</span>.',
      ],
      callout: { kind: 'tip', text: 'Phones get no IAM role: <b>Firestore Security Rules</b> decide what a signed-in shopper may read. Server code uses IAM (<code>roles/datastore.user</code>).' },
      metrics: { latency: 12, ops: '1,200 ops/s', hot: 'none', engine: 'Firestore' },
      scene: scene(
        {
          shopper: shopper(180),
          fsZone: zone(555, 180, 380, 224, 'Firestore', { tone: 'violet', sub: 'firestore.googleapis.com' }),
          fs: box(555, 184, 'Firestore Database', { icon: 'db', tone: 'violet', sub: 'Native mode', tags: [tag('serverless', 'green'), tag('Security Rules', 'amber')] }),
          info: panel(400, 405, 'One document: carts/user_42', [
            '> collection carts → document user_42',
            '  items: [{ sku: "mug-01", qty: 2 }]',
            '  currency: "EUR"',
            '# Standard edition: pay per read, write and GB stored',
            '# in this example: 1,200 requests a second',
          ], { w: 545 }),
        },
        {
          docRw: link('shopper', 'fs', { tone: 'blue', label: 'cart read / write' }),
        },
        [{ path: ['docRw'], kind: 'http', bounce: true, back: 'ack', rate: 0.8 }],
      ),
    },
    {
      short: 'Listeners',
      chapter: 'technique',
      title: 'A listener gets every change pushed',
      body: [
        'An order’s status should show on the phone and in the browser the moment it changes, without either one asking Firestore again and again.',
        'Each attaches a <span class="term">real-time listener</span> to the order document. Firestore sends the document once, then pushes a fresh copy, a snapshot, whenever it changes.',
        'Fulfillment sets <code>status: "shipped"</code>. Both screens update, and Nimbus Shop runs no WebSocket servers for it.',
      ],
      callout: { kind: 'insight', text: 'Listeners survive bad signal: the SDK answers from a local cache and syncs queued writes later. That cache is on by default on Android and Apple, opt-in on the web.' },
      changes: [
        '+ Fulfillment, Phone App and Storefront Web, each linked to the Firestore Database',
        '− Shoppers and the Firestore zone',
      ],
      metrics: { latency: 12, ops: '1,200 ops/s', hot: 'none', engine: 'Firestore' },
      scene: scene(
        {
          fulfill: box(104, 180, 'Fulfillment', { icon: 'truck', tone: 'teal', sub: 'roles/datastore.user' }),
          fs: box(390, 180, 'Firestore Database', { icon: 'db', tone: 'violet', sub: 'orders/8841', tags: [tag('pushes each change', 'green')] }),
          phone: box(676, 114, 'Phone App', { icon: 'phone', tone: 'slate', sub: 'listener' }),
          web: box(676, 246, 'Storefront Web', { icon: 'cart', tone: 'orange', sub: 'listener in the browser' }),
          info: panel(400, 405, 'Real-time listener on orders/8841', [
            '+ 1. phone and browser attach a listener',
            '+ 2. Fulfillment sets status = "shipped"',
            '+ 3. Firestore pushes the new snapshot to both',
            '# no polling, no WebSocket servers to run',
          ], { w: 545 }),
        },
        {
          upd: link('fulfill', 'fs', { tone: 'teal', label: 'set status' }),
          push1: link('fs', 'phone', { fromSide: 'r', toSide: 'l', fromShift: -10, tone: 'green', label: 'snapshot', mid: 0.45 }),
          push2: link('fs', 'web', { fromSide: 'r', toSide: 'l', fromShift: 10, tone: 'green', label: 'snapshot', mid: 0.45 }),
        },
        [
          { path: ['upd'], kind: 'http', rate: 0.6 },
          { path: ['push1'], kind: 'event', rate: 0.6 },
          { path: ['push2'], kind: 'event', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'Hot burst',
      chapter: 'problem',
      title: 'A flash sale hits a few hot documents',
      body: [
        'A flash sale starts. The Storefront fleet reads the same few promo and session documents 50,000 times a second, and every checkout adds 1 to one counter document.',
        'Firestore spreads load across documents, not within one. On Standard edition, the default, the fleet waits, then retries. Enterprise edition retries without waiting. Some abort on contention.',
        'In this example p99 latency climbs to 45 ms. Standard edition bills each read.',
      ],
      callout: { kind: 'warn', text: 'A <b>distributed counter</b>, several shard documents that are summed, fixes the counter. It does nothing for 50,000 identical reads a second.' },
      changes: [
        '+ Storefront Fleet: 50,000 reads a second, and one counter update per checkout',
        '− Fulfillment, Phone App and Storefront Web',
        '~ Firestore Database: transactions on promos/flash-sale abort',
        '~ p99 latency 12 → 45 · Load 1,200 ops/s → 50k reads/s · Bottleneck none → one document',
      ],
      metrics: { latency: { v: 45, tone: 'bad' }, ops: { v: '50k reads/s', tone: 'warn' }, hot: { v: 'one document', tone: 'bad' }, engine: 'Firestore' },
      scene: scene(
        {
          store: store(180, { sub: '50k reads/s' }),
          fs: box(555, 180, 'Firestore Database', { icon: 'db', tone: 'red', state: 'hot', sub: 'promos/flash-sale', tags: [tag('45 ms p99', 'red')] }),
          info: panel(400, 405, 'Why the sale hurts', [
            '! 50,000 reads/s of the same few documents, each billed',
            '! every checkout updates promos/flash-sale',
            '! ABORTED: Too much contention on these documents',
            '# Firestore scales across documents, not within one',
          ], { w: 550 }),
        },
        {
          reads: link('store', 'fs', { tone: 'amber', label: 'same few documents', fromShift: -12, toShift: -12, labelAt: 0.4 }),
          incr: link('store', 'fs', { tone: 'red', label: 'counter + 1', fromShift: 12, toShift: 12, labelAt: 0.62 }),
        },
        [
          { path: ['reads'], kind: 'fetch', bounce: true, back: 'ack', rate: 2 },
          { path: ['incr'], pattern: ['http', 'fail', 'fail'], rate: 1.2 },
        ],
      ),
    },
    {
      short: 'Memorystore',
      chapter: 'solution',
      title: 'Memorystore: hot reads from RAM',
      body: [
        '<span class="term">Memorystore for Redis</span> (<code>redis.googleapis.com</code>) is Redis run by Google: a key-value store that keeps its data in memory. Here it caches copies of the hot documents.',
        'Storefront asks Redis first. On a miss it reads Firestore and saves the answer in Redis with an expiry time (TTL). It counts sales with <code>INCR</code>, which is atomic, and writes the total back to Firestore.',
        'In this example 99% of reads are hits, so only 500 a second still reach Firestore, and p99 falls to 0.8 ms.',
      ],
      callout: { kind: 'tip', text: 'An instance has only a private IP address, reachable from the VPC network you name. Google runs it in its own network, peered with yours, as it does for Cloud SQL.' },
      changes: [
        '+ Memorystore Redis, drawn inside the VPC: nimbus-vpc zone',
        '~ Storefront Fleet asks Redis first; 1% of reads still go to the Firestore Database',
        '~ p99 latency 45 → 0.8 · Bottleneck one document → none · Data store Firestore → Memorystore',
      ],
      metrics: { latency: { v: 0.8, tone: 'good' }, ops: '50k reads/s', hot: { v: 'none', tone: 'good' }, engine: 'Memorystore' },
      scene: scene(
        {
          vpcZone: zone(292, 180, 504, 240, 'VPC: nimbus-vpc', { tone: 'blue', sub: 'private IPs only' }),
          store: store(190, { x: 134, sub: 'asks Redis first' }),
          redis: box(420, 140, 'Memorystore Redis', { icon: 'zap', tone: 'violet', sub: 'copies in RAM', tags: [tag('0.8 ms p99', 'green')] }),
          fs: box(682, 250, 'Firestore Database', { icon: 'db', tone: 'violet', sub: 'source of truth' }),
          info: panel(400, 405, 'Read path with a cache', [
            '+ 1. GET promo:flash-sale from Redis: 99% are hits',
            '+ 2. miss: read Firestore, SET the key with a TTL',
            '+ sales counter: INCR promo:sold, total written back',
            '# 1% of 50,000 = 500 reads/s still reach Firestore',
          ], { w: 550 }),
        },
        {
          hit: link('store', 'redis', { fromSide: 'r', toSide: 'l', fromShift: -10, tone: 'green', label: 'GET / INCR' }),
          miss: link('store', 'fs', { fromSide: 'r', toSide: 'l', fromShift: 10, style: 'dashed', tone: 'slate', label: '1% miss · 500/s', mid: 0.25, labelAt: 0.7 }),
        },
        [
          { path: ['hit'], kind: 'fetch', bounce: true, back: 'ack', rate: 2 },
          { path: ['miss'], kind: 'fetch', bounce: true, back: 'ack', rate: 0.3 },
        ],
      ),
    },
    {
      short: 'RAM cap',
      chapter: 'tradeoff',
      title: 'A cache holds only what fits in RAM',
      body: [
        'The speed has a price: every byte sits in RAM. One Memorystore for Redis instance holds at most 300 GB. When memory fills, it evicts keys, by default the least recently used ones that have a TTL.',
        'Now the warehouse needs a home for its sensor readings: 30,000 writes a second and 10 TB of history that grows daily. That is 10,000 GB / 300 GB = 33.3 times one instance.',
        'Readings are written once and rarely read. RAM is the most expensive place to keep them.',
      ],
      callout: { kind: 'warn', text: 'Keep copies and short-lived values in a cache, never the only copy of data you must keep. A full Redis starts evicting.' },
      changes: [
        '+ Warehouse Telemetry: 30,000 writes a second and 10 TB of history',
        '− VPC: nimbus-vpc zone and Firestore Database',
        '~ Memorystore Redis: 10 TB does not fit in 300 GB',
        '~ Bottleneck none → RAM',
      ],
      metrics: { latency: 0.8, ops: '50k reads/s', hot: { v: 'RAM', tone: 'warn' }, engine: 'Memorystore' },
      scene: scene(
        {
          store: store(114, { x: 114, sub: 'sessions and promos' }),
          iot: iot(246, { x: 114, sub: '30k writes/s · 10 TB' }),
          redis: box(570, 180, 'Memorystore Redis', { icon: 'zap', tone: 'amber', load: 0.96, sub: 'all data in RAM', tags: [tag('300 GB at most', 'amber')] }),
          info: panel(400, 405, 'What fits in one 300 GB instance', [
            '+ sessions and promo keys: a few GB, each with a TTL',
            '! sensor history: 10,000 GB / 300 GB = 33.3',
            '# full memory: least recently used keys with a TTL go',
          ], { w: 560 }),
        },
        {
          ok: link('store', 'redis', { fromSide: 'r', toSide: 'l', toShift: -12, tone: 'green', label: 'hot reads fit', mid: 0.45 }),
          oom: link('iot', 'redis', { fromSide: 'r', toSide: 'l', toShift: 12, style: 'fail', label: '10 TB: no room', mid: 0.45 }),
        },
        [
          { path: ['ok'], kind: 'fetch', bounce: true, back: 'ack', rate: 0.7 },
          { path: ['oom'], kind: 'fail', rate: 1.0 },
        ],
      ),
    },
    {
      short: 'Bigtable',
      chapter: 'solution',
      title: 'Bigtable: one table, many nodes',
      body: [
        '<span class="term">Bigtable</span> is built for heavy writes: one huge table, a sorted key-value map, ordered by a single <span class="term">row key</span>. People call a many-column row a <span class="term">wide-column store</span>.',
        'The table is cut into <span class="term">tablets</span>, runs of neighbouring rows. One node, a server of the cluster, serves each tablet. A node serves many tablets. The data sits in <span class="term">Colossus</span>, Google’s distributed file system.',
        'In a load test with random row keys, three SSD nodes take 30,000 writes/s: 10,000 each, at 5 ms p99.',
      ],
      callout: { kind: 'insight', text: 'Google’s planning figure is up to 14,000 writes/s for 1 KB rows, and 5 TB per SSD node. More nodes give more throughput, but only while writes spread across the key space.' },
      changes: [
        '+ Bigtable cluster: Node 1, Node 2, Node 3 and Colossus',
        '− Storefront Fleet and Memorystore Redis',
        '~ Warehouse Telemetry runs a load test with random row keys',
        '~ p99 latency 0.8 → 5 · Load 50k reads/s → 30k writes/s · Bottleneck RAM → none · Data store Memorystore → Bigtable',
      ],
      metrics: { latency: { v: 5, tone: 'good' }, ops: { v: '30k writes/s', tone: 'good' }, hot: { v: 'none', tone: 'good' }, engine: 'Bigtable' },
      scene: scene(
        {
          iot: iot(184, { x: 114, sub: 'load test: random keys' }),
          btZone: zone(550, 184, 444, 272, 'Bigtable cluster', { tone: 'violet', sub: '3 SSD nodes' }),
          n1: btNode(1, 108, { sub: 'low keys', load: 0.71 }),
          n2: btNode(2, 182, { sub: 'middle keys', load: 0.71 }),
          n3: btNode(3, 256, { sub: 'high keys', load: 0.71 }),
          colossus: colossus({ tags: [tag('room for 15 TB', 'green')] }),
          info: panel(400, 416, 'How Bigtable spreads a table', [
            '+ rows sorted by row key, cut into tablets',
            '+ tablets move to balance load; key ranges are a picture',
            '+ 3 SSD nodes: up to 42,000 writes/s at 1 KB, 15 TB',
            '# set up through bigtableadmin.googleapis.com',
            '# the writer needs roles/bigtable.user',
          ], { w: 555 }),
        },
        btLinks(),
        spreadWrites,
      ),
    },
    {
      short: 'Hot-spot',
      chapter: 'problem',
      title: 'A timestamp-first key hits one node',
      body: [
        'In production the row key starts with the time: <code>202612021852#sensor_042</code>. Rows are sorted by key, so every new reading lands after all earlier ones, in the last tablet.',
        'One node serves that tablet. This is a <span class="term">hot-spot</span>: Node 3 runs at 100% CPU while Nodes 1 and 2 sit near 2%.',
        'In this example only 12,000 of 30,000 writes/s get through and p99 reaches 140 ms. More nodes would not help.',
      ],
      callout: { kind: 'warn', text: 'Never start a row key with a timestamp or a sequential ID. Bigtable splits a busy tablet, but the newest keys all land in the last piece again.' },
      changes: [
        '~ Warehouse Telemetry: the row key now starts with the timestamp',
        '~ Node 3 at 100% CPU; Nodes 1 and 2 get no writes',
        '~ p99 latency 5 → 140 · Load 30k writes/s → 12k of 30k · Bottleneck none → Node 3',
      ],
      metrics: { latency: { v: 140, tone: 'bad' }, ops: { v: '12k of 30k', tone: 'bad' }, hot: { v: 'Node 3', tone: 'bad' }, engine: 'Bigtable' },
      scene: scene(
        {
          iot: iot(184, { x: 114, sub: 'key: time#sensor' }),
          btZone: zone(550, 184, 444, 272, 'Bigtable cluster', { tone: 'red', sub: 'one tablet takes it all' }),
          n1: btNode(1, 108, { tone: 'slate', state: 'dim', sub: '2% CPU', load: 0.02 }),
          n2: btNode(2, 182, { tone: 'slate', state: 'dim', sub: '2% CPU', load: 0.02 }),
          n3: btNode(3, 256, { tone: 'red', state: 'hot', sub: '100% CPU', load: 1, tags: [tag('last tablet', 'red')] }),
          colossus: colossus(),
          info: panel(400, 416, 'Row key = timestamp#sensor', [
            '  202612021851#sensor_017',
            '! 202612021852#sensor_042   newest key, sorts last',
            '! every write goes to the last tablet, on Node 3',
            '# more nodes: still one busy node',
          ], { w: 555 }),
        },
        btLinks({ style: 'off', label: '0/s' }, { style: 'off', label: '0/s' }, { tone: 'red', label: 'all 30k/s' }),
        [
          { path: ['w3', 'c3'], kind: 'http', rate: 1.2 },
          { path: ['w3'], kind: 'fail', rate: 1.8 },
        ],
      ),
    },
    {
      short: 'Key design',
      chapter: 'solution',
      title: 'Lead the row key with the sensor ID',
      body: [
        'The fix is a key that starts with a value that differs between writers: <code>sensor_042#8203762479999</code>. A thousand sensors write at once, so new rows land all over the key space.',
        'The number is a <span class="term">reversed timestamp</span>, simplified here: a large constant minus the time in milliseconds, not microseconds from the maximum long. Newer readings get smaller numbers, so each sensor’s latest rows sort first.',
        'All three nodes share the work again: 30,000 writes/s at 5 ms p99.',
      ],
      callout: { kind: 'insight', text: 'The cost: “all sensors at 18:52” is no longer one run of rows. A table has one sort order, so choose the key for your most frequent query.' },
      changes: [
        '~ Warehouse Telemetry: the row key now starts with the sensor ID',
        '~ Nodes 1, 2 and 3 take 10,000 writes a second each',
        '~ p99 latency 140 → 5 · Load 12k of 30k → 30k writes/s · Bottleneck Node 3 → none',
      ],
      metrics: { latency: { v: 5, tone: 'good' }, ops: { v: '30k writes/s', tone: 'good' }, hot: { v: 'none', tone: 'good' }, engine: 'Bigtable' },
      scene: scene(
        {
          iot: iot(184, { x: 114, sub: 'key: sensor#rev_time' }),
          btZone: zone(550, 184, 444, 272, 'Bigtable cluster', { tone: 'violet', sub: 'writes spread again' }),
          n1: btNode(1, 108, { sub: 'sensor_000–333', load: 0.71 }),
          n2: btNode(2, 182, { sub: 'sensor_334–666', load: 0.71 }),
          n3: btNode(3, 256, { sub: 'sensor_667–999', load: 0.71 }),
          colossus: colossus({ tags: [tag('3 nodes share', 'green')] }),
          info: panel(400, 416, 'Row key design', [
            '! 202612021852#sensor_042    time first: hot-spot',
            '+ sensor_042#8203762479999   sensor first: spread',
            '# simplified: 9999999999999 − 1796237520000 = 8203762479999',
            '# no hashed keys: a hash destroys the sort order',
            '# node ranges are a picture, not a fixed split',
          ], { w: 560 }),
        },
        btLinks({ tone: 'green' }, { tone: 'green' }, { tone: 'green' }),
        spreadWrites,
      ),
    },
    {
      short: 'Which store',
      chapter: 'insight',
      title: 'Three stores, three shapes of data',
      body: [
        'Nimbus Shop now runs all three. Firestore holds carts and orders and pushes changes to the apps. Memorystore answers hot reads from RAM in under a millisecond. Bigtable takes 30,000 sensor writes a second, sorted by row key.',
        'Each is fast because it does one simple thing. None is a relational database with a fixed schema and foreign keys.',
      ],
      callout: { kind: 'tip', text: 'Choose by the question you ask most. One document by ID, with live updates? One hot key in under a millisecond? Or a run of rows that share a key prefix?' },
      changes: [
        '+ Carts & Orders → Firestore, Sessions & Promos → Memorystore Redis, Warehouse Sensors → Bigtable',
        '− Warehouse Telemetry, the Bigtable cluster zone, Nodes 1–3 and Colossus',
        '~ p99 latency and Load: no single number fits three stores · Data store Bigtable → all three',
      ],
      metrics: { latency: null, ops: null, hot: { v: 'none', tone: 'good' }, engine: { v: 'all three', tone: 'good' } },
      scene: mapScene(),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap',
      body: [
        `<ul class="takeaways">
          <li><b>Firestore</b> keeps documents in collections and pushes each change to <b>real-time listeners</b>.</li>
          <li>One document takes only so many writes: split a hot counter into shards, or count in Redis.</li>
          <li><b>Memorystore for Redis</b> serves copies of hot keys from RAM: private IP, 300 GB for one instance.</li>
          <li><b>Bigtable</b> sorts rows by <b>row key</b>; each tablet has one node, and nodes add throughput.</li>
          <li>Never start a row key with a timestamp. Lead with an ID, then a reversed timestamp.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Cloud Spanner: Global ACID</b>. A relational database that keeps transactions consistent across regions.' },
      metrics: { latency: null, ops: null, hot: { v: 'none', tone: 'good' }, engine: { v: 'all three', tone: 'good' } },
      scene: mapScene(),
    },
  ],
};
