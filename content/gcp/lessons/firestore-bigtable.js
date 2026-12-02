import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// The cast: shoppers/fleet on the left, Firestore / Memorystore / Bigtable stores on the right.
const shopper = (y = 180, o = {}) => box(96, y, 'Shoppers', { icon: 'users', tone: 'slate', sub: 'web + mobile app', ...o });
const store = (y = 180, o = {}) => box(96, y, 'Storefront Fleet', { icon: 'cart', tone: 'orange', ...o });
const iot = (y = 180, o = {}) => box(96, y, 'Warehouse Telemetry', { icon: 'truck', tone: 'teal', ...o });

export default {
  id: 'firestore-bigtable',
  title: 'Firestore, Memorystore & Bigtable',
  summary: 'Serve serverless Firestore docs, cache hot reads in Memorystore, and avoid Bigtable row-key hot-spots.',
  minutes: 11,
  level: 'intermediate',
  metrics: [
    { key: 'latency', label: 'p99 latency', unit: 'ms', better: 'lower' },
    { key: 'ops', label: 'Write ops/s', better: 'higher' },
    { key: 'hot', label: 'Hot nodes' },
    { key: 'engine', label: 'Data store' },
  ],
  legend: [
    ['http', 'doc / table write'],
    ['fetch', 'cache / DB read'],
    ['event', 'real-time sync'],
    ['ack', 'hit / balanced'],
    ['denied', 'hot-spot / contention'],
    ['fail', 'RAM limit / OOM'],
  ],
  goals: [
    { text: 'How Cloud Firestore Native mode stores serverless documents and streams real-time listeners', step: 1 },
    { text: 'Why hot shared reads and single-document contention outgrow Firestore and SQL', step: 3 },
    { text: 'How Memorystore for Redis cuts VPC read latency and why RAM capacity stays bounded', step: 4 },
    { text: 'How monotonic timestamp row keys trigger single-node hot-spotting in Cloud Bigtable', step: 7 },
    { text: 'How composite row keys with entity or salted prefixes spread Bigtable writes evenly', step: 8 },
  ],
  quiz: [
    {
      q: 'Nimbus Shop’s mobile app needs shopping carts synced live across phones and browsers while tolerating offline subway drops. Which database fits best?',
      options: [
        'Memorystore for Redis exposed directly over public internet endpoints',
        'Cloud Bigtable queried straight from browsers with monotonic row keys',
        'Cloud Firestore in Native mode using documents and real-time listeners',
      ],
      answer: 2,
      why: 'Cloud Firestore Native mode is built for serverless web/mobile apps, combining offline caching with automatic real-time listener synchronization.',
    },
    {
      q: 'Storefront instances make 50,000 identical session and promo lookups per second, pushing database p99 latency to 45 ms. What lowers latency fastest?',
      options: [
        'Place Memorystore for Redis inside the VPC as a sub-millisecond cache',
        'Disable VPC peering so every container queries Cloud SQL via public NAT',
        'Move every active session token into Archive Cloud Storage buckets',
      ],
      answer: 0,
      why: 'Memorystore for Redis runs in-memory inside your VPC and serves hot sessions, catalog items, and rate counters in under 1 ms.',
    },
    {
      q: 'A 3-node Bigtable cluster hits 100% CPU on Node 3 while Nodes 1 and 2 sit nearly idle. The row key is <code>YYYYMMDDHHMM#device_id</code>. Why did this happen?',
      options: [
        'Bigtable requires running separate Cloud SQL Auth Proxies per tablet',
        'Lexicographic sort sends every newest timestamp write to the tail tablet',
        'Colossus storage stops distributing tablets above 10,000 writes/s',
      ],
      answer: 1,
      why: 'Because Bigtable sorts rows lexicographically, leading with an increasing timestamp pins every incoming write onto the tail tablet and creates a hot-spot.',
    },
    {
      q: 'How should an engineer redesign <code>YYYYMMDDHHMM#sensor_id</code> to scale Bigtable ingestion across all nodes while keeping newest rows first per sensor?',
      options: [
        'Keep timestamp first and add a date string inside the value column',
        'Prefix keys with <code>sensor_id</code> followed by a reversed epoch timestamp',
        'Switch to <code>roles/datastore.user</code> on one shared Firestore counter doc',
      ],
      answer: 1,
      why: 'Putting a high-cardinality prefix like <code>sensor_id</code> first spreads concurrent writes across tablets, while reversed timestamps order each sensor’s newest rows first.',
    },
  ],
  steps: [
    {
      short: 'Firestore',
      chapter: 'setup',
      title: 'Sync shopper carts serverlessly with Cloud Firestore Native mode',
      body: [
        'Nimbus Shop stores web and mobile shopping carts in <span class="term">Cloud Firestore</span> (<code>firestore.googleapis.com</code>), a serverless NoSQL database that scales automatically without capacity planning.',
        'In Native mode, apps store JSON-like <span class="term">documents</span> inside collections via <code>roles/datastore.user</code> or security rules, while built-in offline support keeps mobile carts working through signal drops.',
      ],
      callout: { kind: 'tip', text: 'Cloud Firestore Native mode includes mobile/web SDK caching and offline write queueing out of the box.' },
      metrics: { latency: 12, ops: 1200, hot: '0 (serverless)', engine: 'Firestore' },
      scene: scene(
        {
          shopper: shopper(180),
          fsZone: zone(555, 180, 380, 224, 'Cloud Firestore (Native)', { tone: 'violet', sub: 'firestore.googleapis.com' }),
          fs: box(555, 184, 'Firestore Database', { icon: 'db', tone: 'violet', sub: 'roles/datastore.user', tags: [tag('serverless scale', 'green')] }),
          docPanel: panel(400, 405, 'Serverless document model (carts/user_42)', [
            '+ collection("carts").doc("user_42")',
            '+ fields : { items: [...], currency: "EUR" }',
            '# auto-indexed JSON docs + zero nodes to manage',
          ], { w: 545 }),
        },
        {
          docRw: link('shopper', 'fs', { tone: 'blue', label: 'doc R/W' }),
        },
        [{ path: ['docRw'], kind: 'http', bounce: true, back: 'ack', rate: 0.8 }],
      ),
    },
    {
      short: 'Listeners',
      chapter: 'technique',
      title: 'Real-time listeners push order and cart updates automatically',
      body: [
        'Instead of polling REST endpoints every few seconds, client apps attach a <span class="term">real-time listener</span> that streams live document snapshots whenever fields change.',
        'When Fulfillment marks an order shipped in Firestore, both the shopper’s phone and web browser refresh within milliseconds with zero custom WebSocket servers.',
      ],
      callout: { kind: 'insight', text: 'Real-time listeners keep mobile and desktop views synchronized automatically without managing sticky WebSocket fleets.' },
      changes: [
        '+ Fulfillment, Phone App, Storefront Web & Real-time snapshot listeners panel',
        '− Shoppers, Cloud Firestore (Native) zone & Serverless document model panel removed',
        '~ p99 latency 12 → 10 · Write ops/s 1200 → 1500',
      ],
      metrics: { latency: 10, ops: 1500, hot: '0 (serverless)', engine: 'Firestore' },
      scene: scene(
        {
          fulfill: box(96, 180, 'Fulfillment', { icon: 'truck', tone: 'teal', sub: 'updates order doc' }),
          fs: box(350, 180, 'Firestore Database', { icon: 'db', tone: 'violet', sub: 'snapshot stream', tags: [tag('no custom WS', 'green')] }),
          phone: box(636, 114, 'Phone App', { icon: 'phone', tone: 'slate', sub: 'real-time listener' }),
          web: box(636, 246, 'Storefront Web', { icon: 'cart', tone: 'orange', sub: 'real-time listener' }),
          lstPanel: panel(400, 405, 'Real-time snapshot listeners', [
            '+ Fulfillment sets status = "shipped"',
            '+ Firestore pushes delta to Phone & Web in ~10 ms',
            '# eliminates client polling & sticky WS servers',
          ], { w: 545 }),
        },
        {
          upd: link('fulfill', 'fs', { tone: 'teal', label: 'set status' }),
          push1: link('fs', 'phone', { fromSide: 'r', toSide: 'l', fromShift: -10, tone: 'green', label: 'push delta', mid: 0.45 }),
          push2: link('fs', 'web', { fromSide: 'r', toSide: 'l', fromShift: 10, tone: 'green', label: 'push delta', mid: 0.45 }),
        },
        [
          { path: ['upd', 'push1'], kind: 'event', rate: 0.8 },
          { path: ['upd', 'push2'], kind: 'event', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Hot burst',
      chapter: 'problem',
      title: 'Hot shared catalog reads and single-doc contention spike latency',
      body: [
        'During a flash sale, thousands of Storefront containers read identical session tokens and trending product pages at once while incrementing one shared promo-counter document.',
        'Repeated reads saturate persistent stores at 45 ms p99 latency, and high write contention on one shared document stalls concurrent checkout requests.',
      ],
      callout: { kind: 'warn', text: 'Use distributed counters or an in-memory cache instead of hammering one single document or disk DB during flash sales.' },
      changes: [
        '+ Storefront Fleet, Firestore / SQL & Shared hot reads panel',
        '− Fulfillment, Firestore Database, Phone App, Storefront Web & Real-time snapshot listeners panel removed',
        '~ p99 latency 10 → 45 · Write ops/s 1500 → 4000 · Hot nodes 0 (serverless) → contention! · Data store Firestore → DB bottleneck',
      ],
      metrics: { latency: { v: 45, tone: 'bad' }, ops: 4000, hot: { v: 'contention!', tone: 'bad' }, engine: { v: 'DB bottleneck', tone: 'bad' } },
      scene: scene(
        {
          store: store(180, { sub: '50k hot reads/s' }),
          fs: box(555, 180, 'Firestore / SQL', { icon: 'db', tone: 'red', state: 'hot', load: 0.94, sub: 'hot doc + CPU hit', tags: [tag('45 ms p99!', 'red')] }),
          hotPanel: panel(400, 405, 'Shared hot reads & single-document contention', [
            '! 50k reads/s hit identical session & catalog keys',
            '! concurrent updates collide on one promo document',
          ], { w: 550 }),
        },
        {
          burst: link('store', 'fs', { tone: 'red', label: 'hot read/write' }),
        },
        [{ path: ['burst'], kind: 'denied', rate: 1.3 }],
      ),
    },
    {
      short: 'Memorystore',
      chapter: 'solution',
      title: 'Serve hot reads in sub-millisecond VPC Memorystore for Redis',
      body: [
        'Place <span class="term">Memorystore for Redis</span> (<code>redis.googleapis.com</code>) inside your VPC for sub-millisecond caching, session storage, and atomic flash-sale counters.',
        'Storefront checks Redis first at 0.8 ms p99 latency over Private IP, falling back to Firestore or relational SQL only on rare cache misses.',
      ],
      callout: { kind: 'tip', text: 'Memorystore sits exclusively inside your VPC with no public endpoint; workloads connect cleanly via Private Service Access.' },
      changes: [
        '+ Private VPC + Service Networking zone, Memorystore Redis & Memorystore for Redis panel',
        '− Shared hot reads & single-document contention panel removed',
        '~ Firestore / SQL demoted to cold miss fallback',
        '~ p99 latency 45 → 0.8 · Write ops/s 4000 → 25000 · Hot nodes contention! → 0 (cached) · Data store DB bottleneck → Memorystore',
      ],
      metrics: { latency: { v: 0.8, tone: 'good' }, ops: 25000, hot: { v: '0 (cached)', tone: 'good' }, engine: 'Memorystore' },
      scene: scene(
        {
          vpcZone: zone(400, 180, 720, 240, 'Private VPC + Service Networking', { tone: 'blue', sub: 'redis.googleapis.com' }),
          store: store(184, { x: 134, sub: 'checks cache first' }),
          redis: box(400, 184, 'Memorystore Redis', { icon: 'db', tone: 'violet', sub: 'in-VPC RAM cache', tags: [tag('0.8 ms p99', 'green')] }),
          fs: box(656, 184, 'Firestore / SQL', { icon: 'db', tone: 'slate', state: 'dim', sub: 'cold miss fallback' }),
          memPanel: panel(400, 405, 'Memorystore for Redis inside your VPC', [
            '+ serves sessions, catalog & counters at 0.8 ms p99',
            '+ private VPC only: zero public internet exposure',
            '# cache misses fall back cleanly to durable DB',
          ], { w: 550 }),
        },
        {
          hit: link('store', 'redis', { tone: 'green', label: 'GET / INCR' }),
          miss: link('redis', 'fs', { style: 'dashed', tone: 'slate', label: 'rare miss' }),
        },
        [
          { path: ['hit'], kind: 'fetch', bounce: true, back: 'ack', rate: 1.2 },
          { path: ['miss'], kind: 'fetch', rate: 0.3 },
        ],
      ),
    },
    {
      short: 'RAM cap',
      chapter: 'tradeoff',
      title: 'In-memory caches stay bounded by volatile VPC RAM cost',
      body: [
        'Memorystore keeps shopper sessions blazingly fast, yet storing everything in RAM stays expensive per gigabyte and evicts cold keys under memory pressure.',
        'Now Warehouse Telemetry begins emitting 180,000 sensor and clickstream events per second across 50 TB of history. Trying to hold petabyte streams inside Redis RAM fails quickly.',
      ],
      callout: { kind: 'warn', text: 'Keep Memorystore scoped to hot working sets; never use an in-memory cache as your durable multi-terabyte telemetry archive.' },
      changes: [
        '+ Storefront Cache, Warehouse Telemetry & Why RAM caches panel',
        '− Private VPC + Service Networking zone, Storefront Fleet, Firestore / SQL & Memorystore for Redis panel removed',
        '~ Memorystore Redis saturated by 50 TB telemetry stream',
        '~ Hot nodes 0 (cached) → RAM cap!',
      ],
      metrics: { latency: 0.8, ops: { v: 25000, tone: 'warn' }, hot: { v: 'RAM cap!', tone: 'warn' }, engine: 'Memorystore' },
      scene: scene(
        {
          store: box(114, 114, 'Storefront Cache', { icon: 'cart', tone: 'orange', sub: 'warm sessions ok' }),
          iot: iot(246, { x: 114, sub: '180k ops/s · 50 TB' }),
          redis: box(570, 180, 'Memorystore Redis', { icon: 'db', tone: 'red', load: 0.96, sub: 'RAM limit + LRU evict', tags: [tag('cannot fit 50 TB!', 'red')] }),
          capPanel: panel(400, 405, 'Why RAM caches cannot hold petabyte streams', [
            '+ warm sessions : fit cleanly inside bounded GB RAM',
            '! 50 TB sensors : exhausts memory & evicts hot sessions',
          ], { w: 560 }),
        },
        {
          ok: link('store', 'redis', { fromSide: 'r', toSide: 'l', toShift: -12, tone: 'green', label: 'sessions ok', mid: 0.45 }),
          oom: link('iot', 'redis', { fromSide: 'r', toSide: 'l', toShift: 12, style: 'fail', label: '50 TB OOM', mid: 0.45 }),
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
      title: 'Ingest 100k+ writes/s in Cloud Bigtable wide-column tables',
      body: [
        'Deploy <span class="term">Cloud Bigtable</span> (<code>bigtableadmin.googleapis.com</code>, accessed via <code>roles/bigtable.user</code>), Google Cloud’s petabyte-scale NoSQL <span class="term">wide-column store</span> engineered for low-latency throughput.',
        'Bigtable separates stateless compute nodes from shared Colossus storage and splits lexicographically sorted rows into <span class="term">tablets</span> across nodes, scaling linearly past 180,000 ops/s.',
      ],
      callout: { kind: 'insight', text: 'Cloud Bigtable powers workloads needing high write throughput and predictable single-digit millisecond reads by row key.' },
      changes: [
        '+ Cloud Bigtable Cluster zone, Node 1 [a–h], Node 2 [i–p], Node 3 [q–z], Colossus Storage & Cloud Bigtable panel',
        '− Storefront Cache, Memorystore Redis & Why RAM caches panel removed',
        '~ p99 latency 0.8 → 5 · Write ops/s 25000 → 180000 · Hot nodes RAM cap! → 0 (3 nodes) · Data store Memorystore → Bigtable',
      ],
      metrics: { latency: { v: 5, tone: 'good' }, ops: { v: 180000, tone: 'good' }, hot: '0 (3 nodes)', engine: 'Bigtable' },
      scene: scene(
        {
          iot: iot(184, { x: 114, sub: '180k writes/s' }),
          btZone: zone(550, 184, 444, 272, 'Cloud Bigtable Cluster', { tone: 'violet', sub: 'bigtableadmin.googleapis.com' }),
          n1: box(420, 108, 'Node 1 [a–h]', { icon: 'broker', tone: 'teal', sub: '60k ops/s', load: 0.45 }),
          n2: box(420, 182, 'Node 2 [i–p]', { icon: 'broker', tone: 'teal', sub: '60k ops/s', load: 0.45 }),
          n3: box(420, 256, 'Node 3 [q–z]', { icon: 'broker', tone: 'teal', sub: '60k ops/s', load: 0.45 }),
          colossus: box(668, 182, 'Colossus Storage', { icon: 'disk', tone: 'teal', sub: 'shared tablets', tags: [tag('linear scale', 'green')] }),
          btPanel: panel(400, 416, 'Cloud Bigtable wide-column architecture', [
            '+ stateless nodes process keys; Colossus stores tablets',
            '+ lexicographical sort enables fast key-range scans',
            '+ roles/bigtable.user grants table R/W without admin',
          ], { w: 555 }),
        },
        {
          w1: link('iot', 'n1', { fromSide: 'r', toSide: 'l', fromShift: -14, tone: 'teal', label: 'a–h', mid: 0.55, labelAt: 0.72 }),
          w2: link('iot', 'n2', { fromSide: 'r', toSide: 'l', fromShift: 0, tone: 'teal', label: 'i–p', mid: 0.55, labelAt: 0.72 }),
          w3: link('iot', 'n3', { fromSide: 'r', toSide: 'l', fromShift: 14, tone: 'teal', label: 'q–z', mid: 0.55, labelAt: 0.72 }),
          c1: link('n1', 'colossus', { fromSide: 'r', toSide: 'l', toShift: -14, tone: 'teal', mid: 0.5 }),
          c2: link('n2', 'colossus', { fromSide: 'r', toSide: 'l', toShift: 0, tone: 'teal', mid: 0.5 }),
          c3: link('n3', 'colossus', { fromSide: 'r', toSide: 'l', toShift: 14, tone: 'teal', mid: 0.5 }),
        },
        [
          { path: ['w1', 'c1'], kind: 'http', rate: 0.9 },
          { path: ['w2', 'c2'], kind: 'http', rate: 0.9 },
          { path: ['w3', 'c3'], kind: 'http', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Hot-spot',
      chapter: 'problem',
      title: 'Monotonic timestamp row keys pin all writes onto one tablet',
      body: [
        'An engineer starts Bigtable row keys with the current timestamp (<code>202612021852#sensor_04</code>). Because Bigtable sorts rows lexicographically, every newest event lands in the final range.',
        'This causes <span class="term">row-key hot-spotting</span>: Node 3 hits 100% CPU at 140 ms latency while Nodes 1 and 2 sit 2% idle. Adding nodes helps nothing.',
      ],
      callout: { kind: 'warn', text: 'Never prefix Bigtable row keys with monotonically increasing timestamps, sequential IDs, or constant prefixes.' },
      changes: [
        '+ Monotonic timestamp hot-spot panel',
        '− Cloud Bigtable wide-column architecture panel removed',
        '~ Node 3 saturated at 100% CPU while Nodes 1–2 sit idle',
        '~ p99 latency 5 → 140 · Write ops/s 180000 → 28000 · Hot nodes 0 (3 nodes) → 1 node 100%!',
      ],
      metrics: { latency: { v: 140, tone: 'bad' }, ops: { v: 28000, tone: 'bad' }, hot: { v: '1 node 100%!', tone: 'bad' }, engine: 'Bigtable' },
      scene: scene(
        {
          iot: iot(184, { x: 114, sub: 'key: 20261202#*' }),
          btZone: zone(550, 184, 444, 272, 'Cloud Bigtable Cluster', { tone: 'red', sub: 'tail tablet overloaded!' }),
          n1: box(420, 108, 'Node 1 [a–h]', { icon: 'broker', tone: 'slate', state: 'dim', sub: '2% CPU idle', load: 0.02 }),
          n2: box(420, 182, 'Node 2 [i–p]', { icon: 'broker', tone: 'slate', state: 'dim', sub: '2% CPU idle', load: 0.02 }),
          n3: box(420, 256, 'Node 3 [q–z]', { icon: 'broker', tone: 'red', state: 'hot', sub: '100% CPU hot!', load: 0.98, tags: [tag('all writes pinned!', 'red')] }),
          colossus: box(668, 182, 'Colossus Storage', { icon: 'disk', tone: 'teal', sub: 'tail split hot' }),
          hotBtPanel: panel(400, 416, 'Why monotonic timestamps hot-spot Bigtable', [
            '! key "202612021852#sensor_04" increases every second',
            '! 100% of writes hit one tail tablet on Node 3',
            '# scaling cluster to 20 nodes still leaves 19 idle',
          ], { w: 555 }),
        },
        {
          w1: link('iot', 'n1', { fromSide: 'r', toSide: 'l', fromShift: -14, style: 'off', label: '0 ops', mid: 0.55, labelAt: 0.72 }),
          w2: link('iot', 'n2', { fromSide: 'r', toSide: 'l', fromShift: 0, style: 'off', label: '0 ops', mid: 0.55, labelAt: 0.72 }),
          w3: link('iot', 'n3', { fromSide: 'r', toSide: 'l', fromShift: 14, tone: 'red', label: 'all ts*', mid: 0.55, labelAt: 0.72 }),
          c3: link('n3', 'colossus', { fromSide: 'r', toSide: 'l', toShift: 14, tone: 'red', mid: 0.5 }),
        },
        [{ path: ['w3', 'c3'], kind: 'denied', rate: 1.5 }],
      ),
    },
    {
      short: 'Salted keys',
      chapter: 'solution',
      title: 'Lead composite row keys with entity IDs or reverse timestamps',
      body: [
        'Build a <span class="term">composite row key</span> starting with a high-cardinality value or hash salt, such as <code>sensor_04#9999999999999-ts</code> (entity ID plus reverse timestamp).',
        'Now writes scatter evenly across all three Bigtable nodes at 5 ms p99 latency and 180,000 ops/s while each sensor’s newest readings still scan first.',
      ],
      callout: { kind: 'insight', text: 'Reversing the timestamp inside <code>sensor_id#rev_ts</code> avoids tail hot-spots and lets range scans fetch latest events first.' },
      changes: [
        '+ Composite & salted Bigtable row keys panel',
        '− Monotonic timestamp hot-spot panel removed',
        '~ Nodes 1, 2 & 3 balanced evenly at 60k ops/s each',
        '~ p99 latency 140 → 5 · Write ops/s 28000 → 180000 · Hot nodes 1 node 100%! → 3 balanced',
      ],
      metrics: { latency: { v: 5, tone: 'good' }, ops: { v: 180000, tone: 'good' }, hot: { v: '3 balanced', tone: 'good' }, engine: 'Bigtable' },
      scene: scene(
        {
          iot: iot(184, { x: 114, sub: 'sensor_id#rev_ts' }),
          btZone: zone(550, 184, 444, 272, 'Cloud Bigtable Cluster', { tone: 'violet', sub: 'spread across tablets' }),
          n1: box(420, 108, 'Node 1 [a–h]', { icon: 'broker', tone: 'teal', sub: '60k ops/s', load: 0.48 }),
          n2: box(420, 182, 'Node 2 [i–p]', { icon: 'broker', tone: 'teal', sub: '60k ops/s', load: 0.48 }),
          n3: box(420, 256, 'Node 3 [q–z]', { icon: 'broker', tone: 'teal', sub: '60k ops/s', load: 0.48 }),
          colossus: box(668, 182, 'Colossus Storage', { icon: 'disk', tone: 'teal', sub: 'even splits', tags: [tag('3x balanced', 'green')] }),
          saltPanel: panel(400, 416, 'Composite & salted Bigtable row keys', [
            '! bad  : 202612021852#sensor_04 (tail hot-spot)',
            '+ good : sensor_04#9999999999999-ts (even spread)',
            '+ alt  : salt_hash#domain#timestamp for mega tenants',
          ], { w: 560 }),
        },
        {
          w1: link('iot', 'n1', { fromSide: 'r', toSide: 'l', fromShift: -14, tone: 'green', label: 'a–h*', mid: 0.55, labelAt: 0.72 }),
          w2: link('iot', 'n2', { fromSide: 'r', toSide: 'l', fromShift: 0, tone: 'green', label: 'i–p*', mid: 0.55, labelAt: 0.72 }),
          w3: link('iot', 'n3', { fromSide: 'r', toSide: 'l', fromShift: 14, tone: 'green', label: 'q–z*', mid: 0.55, labelAt: 0.72 }),
          c1: link('n1', 'colossus', { fromSide: 'r', toSide: 'l', toShift: -14, tone: 'teal', mid: 0.5 }),
          c2: link('n2', 'colossus', { fromSide: 'r', toSide: 'l', toShift: 0, tone: 'teal', mid: 0.5 }),
          c3: link('n3', 'colossus', { fromSide: 'r', toSide: 'l', toShift: 14, tone: 'teal', mid: 0.5 }),
        },
        [
          { path: ['w1', 'c1'], kind: 'ack', rate: 0.9 },
          { path: ['w2', 'c2'], kind: 'ack', rate: 0.9 },
          { path: ['w3', 'c3'], kind: 'ack', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'NoSQL map',
      chapter: 'insight',
      title: 'Choose Firestore, Memorystore, or Bigtable by data shape',
      body: [
        'Nimbus Shop pairs all three specialized stores cleanly. Firestore syncs carts, Memorystore caches sub-millisecond reads in the VPC, and Bigtable ingests 180,000 sensor writes/s.',
        'Each trades away multi-table relational SQL joins in exchange for serverless ease, RAM speed, or horizontal key-value scale.',
      ],
      callout: { kind: 'tip', text: 'When an application actually needs global multi-table ACID transactions and SQL joins across continents, step up to a distributed relational engine.' },
      changes: [
        '+ Carts & Mobile, Cloud Firestore, Sessions & Catalog, Memorystore Redis, Warehouse Sensors, Cloud Bigtable & NoSQL & cache decision guide panel',
        '− Warehouse Telemetry, Cloud Bigtable Cluster zone, Nodes 1–3, Colossus Storage & Composite row keys panel removed',
        '~ p99 latency 5 → 4 · Hot nodes 3 balanced → balanced · Data store Bigtable → 3-store fit',
      ],
      metrics: { latency: { v: 4, tone: 'good' }, ops: { v: 180000, tone: 'good' }, hot: { v: 'balanced', tone: 'good' }, engine: { v: '3-store fit', tone: 'good' } },
      scene: scene(
        {
          c1: box(134, 72, 'Carts & Mobile', { icon: 'phone', tone: 'slate', sub: 'real-time sync' }),
          d1: box(612, 72, 'Cloud Firestore', { icon: 'db', tone: 'violet', sub: 'roles/datastore.user', tags: [tag('docs + listeners', 'green')] }),
          c2: box(134, 174, 'Sessions & Catalog', { icon: 'cart', tone: 'orange', sub: 'sub-ms hot reads' }),
          d2: box(612, 174, 'Memorystore Redis', { icon: 'zap', tone: 'violet', sub: 'redis.googleapis.com', tags: [tag('0.8 ms VPC cache', 'green')] }),
          c3: box(134, 276, 'Warehouse Sensors', { icon: 'truck', tone: 'teal', sub: '180k ops/s · 50 TB' }),
          d3: box(612, 276, 'Cloud Bigtable', { icon: 'layers', tone: 'violet', sub: 'roles/bigtable.user', tags: [tag('wide-column scale', 'green')] }),
          pickPanel: panel(400, 418, 'NoSQL & cache decision guide', [
            '+ Firestore   : serverless docs, offline + real-time sync',
            '+ Memorystore : volatile < 1 ms VPC cache & counters',
            '+ Bigtable    : 100k+ ops/s telemetry with spread keys',
          ], { w: 560 }),
        },
        {
          m1: link('c1', 'd1', { tone: 'violet', label: 'doc + sync' }),
          m2: link('c2', 'd2', { tone: 'orange', label: '0.8 ms cache' }),
          m3: link('c3', 'd3', { tone: 'teal', label: 'salted row key' }),
        },
        [
          { path: ['m1'], kind: 'event', rate: 0.7 },
          { path: ['m2'], kind: 'fetch', bounce: true, back: 'ack', rate: 0.9 },
          { path: ['m3'], kind: 'http', bounce: true, back: 'ack', rate: 1.0 },
        ],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap',
      body: [
        `<ul class="takeaways">
          <li><b>Cloud Firestore</b> (<code>firestore.googleapis.com</code>) syncs serverless docs and real-time listeners cleanly.</li>
          <li><b>Memorystore for Redis</b> (<code>redis.googleapis.com</code>) caches VPC sessions and counters under 1 ms.</li>
          <li>Keep Redis focused on hot working sets; RAM caches cannot hold petabyte telemetry.</li>
          <li><b>Cloud Bigtable</b> (<code>bigtableadmin.googleapis.com</code>) scales wide-column writes past 100k+ ops/s.</li>
          <li>Prefix <b>composite row keys</b> with entity IDs or salts so timestamps never hot-spot one node.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Cloud Spanner: Global ACID</b>. Globally distributed relational tables powered by TrueTime and Paxos.' },
      metrics: { latency: { v: 4, tone: 'good' }, ops: { v: 180000, tone: 'good' }, hot: { v: 'balanced', tone: 'good' }, engine: { v: '3-store fit', tone: 'good' } },
      scene: scene(
        {
          c1: box(134, 72, 'Carts & Mobile', { icon: 'phone', tone: 'slate', sub: 'real-time sync' }),
          d1: box(612, 72, 'Cloud Firestore', { icon: 'db', tone: 'violet', sub: 'roles/datastore.user', tags: [tag('docs + listeners', 'green')] }),
          c2: box(134, 174, 'Sessions & Catalog', { icon: 'cart', tone: 'orange', sub: 'sub-ms hot reads' }),
          d2: box(612, 174, 'Memorystore Redis', { icon: 'zap', tone: 'violet', sub: 'redis.googleapis.com', tags: [tag('0.8 ms VPC cache', 'green')] }),
          c3: box(134, 276, 'Warehouse Sensors', { icon: 'truck', tone: 'teal', sub: '180k ops/s · 50 TB' }),
          d3: box(612, 276, 'Cloud Bigtable', { icon: 'layers', tone: 'violet', sub: 'roles/bigtable.user', tags: [tag('wide-column scale', 'green')] }),
          pickPanel: panel(400, 418, 'NoSQL & cache decision guide', [
            '+ Firestore   : serverless docs, offline + real-time sync',
            '+ Memorystore : volatile < 1 ms VPC cache & counters',
            '+ Bigtable    : 100k+ ops/s telemetry with spread keys',
          ], { w: 560 }),
        },
        {
          m1: link('c1', 'd1', { tone: 'violet', label: 'doc + sync' }),
          m2: link('c2', 'd2', { tone: 'orange', label: '0.8 ms cache' }),
          m3: link('c3', 'd3', { tone: 'teal', label: 'salted row key' }),
        },
        [
          { path: ['m1'], kind: 'event', rate: 0.7 },
          { path: ['m2'], kind: 'fetch', bounce: true, back: 'ack', rate: 0.9 },
          { path: ['m3'], kind: 'http', bounce: true, back: 'ack', rate: 1.0 },
        ],
      ),
    },
  ],
};
