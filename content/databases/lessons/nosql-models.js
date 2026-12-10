import { box, log, zone, panel, link, tag, mark, scene } from '../../../engine/kit.js';

// Shared Meridian Pay cast (icons & tones fixed per notes/databases/plan.md).
const checkout = (o = {}) =>
  box(o.x ?? 86, o.y ?? 92, 'Checkout', { icon: 'card', tone: 'orange', sub: o.sub ?? 'sessions · 1 key', ...o });
const onboarding = (o = {}) =>
  box(o.x ?? 86, o.y ?? 198, 'Onboarding', { icon: 'bank', tone: 'green', sub: o.sub ?? 'nested KYC tree', ...o });
const telemetry = (o = {}) =>
  box(o.x ?? 86, o.y ?? 304, 'Telemetry', { icon: 'chart', tone: 'violet', sub: o.sub ?? 'device events', ...o });
const fraud = (o = {}) =>
  box(o.x ?? 86, o.y ?? 410, 'Fraud', { icon: 'shield', tone: 'amber', sub: o.sub ?? 'rings & vectors', ...o });

const pg = (o = {}) =>
  box(o.x ?? 292, o.y ?? 250, o.label ?? 'PostgreSQL', {
    icon: 'db',
    tone: 'violet',
    sub: o.sub ?? '17.12 · 1 engine',
    ...o,
  });

const polyglotScene = scene(
  {
    sprawlZone: zone(260, 245, 460, 430, '5-Engine Polyglot Sprawl', {
      tone: 'red',
      sub: '5 backups · 5 topologies · dual-writes',
    }),
    pg: pg({ x: 146, y: 118, w: 174, sub: 'ledger + PITR #1' }),
    kv: box(384, 118, 'Key-Value', { icon: 'layers', tone: 'blue', w: 174, sub: 'sessions + sync #2' }),
    docDb: box(146, 232, 'Document', { icon: 'file', tone: 'teal', w: 174, sub: 'KYC + sync #3' }),
    wcDb: box(384, 232, 'Wide-Column', { icon: 'table', tone: 'orange', w: 174, sub: 'events + sync #4' }),
    graphDb: box(146, 348, 'Graph DB', { icon: 'split', tone: 'blue', w: 174, sub: 'rings + sync #5' }),
    opsAlert: box(384, 348, 'On-Call Alerts', {
      icon: 'bell',
      tone: 'red',
      state: 'hot',
      w: 174,
      sub: 'dual-write drift!',
      tags: [tag('5× failure modes', 'red')],
    }),
    taxPanel: panel(
      648,
      245,
      'Polyglot tax vs 1–2 core',
      [
        '! 5 backup & PITR pipelines',
        '! 5 failover & upgrade runbooks',
        '! dual-write & CDC sync drift',
        '+ start: Postgres + extensions',
        '+ add KV/OLAP only if measured',
      ],
      { w: 256 },
    ),
  },
  {
    sync1: link('pg', 'kv', { label: 'sync', fromSide: 'r', toSide: 'l', style: 'dashed', tone: 'red' }),
    sync2: link('pg', 'docDb', { label: 'CDC', fromSide: 'b', toSide: 't', style: 'dashed', tone: 'amber' }),
    sync3: link('docDb', 'wcDb', { label: 'ETL', fromSide: 'r', toSide: 'l', style: 'dashed', tone: 'amber' }),
    sync4: link('docDb', 'graphDb', { label: 'edges', fromSide: 'b', toSide: 't', style: 'dashed', tone: 'amber' }),
    sync5: link('wcDb', 'opsAlert', { label: 'lag!', fromSide: 'b', toSide: 't', style: 'fail', tone: 'red' }),
  },
  [
    { path: ['sync1'], kind: 'record', rate: 0.9 },
    { path: ['sync2', 'sync3', 'sync5'], kind: 'fail', rate: 1.2 },
  ],
);

export default {
  id: 'nosql-models',
  title: 'Key-Value, Document, Wide-Column, Graph & Vector Stores',
  summary: 'Pick Key-Value, Document, Wide-Column, Graph, or Vector models by access pattern, not database hype.',
  minutes: 10,
  level: 'intermediate',
  metrics: [
    { key: 'hops', label: 'Lookup hops', better: 'lower' },
    { key: 'recall', label: 'Recall', unit: '%', better: 'higher' },
    { key: 'queryMs', label: 'Query time', unit: 'ms', better: 'lower' },
    { key: 'engines', label: 'Engines', better: 'lower' },
  ],
  legend: [
    ['query', 'lookup / search'],
    ['sql', 'SQL query'],
    ['record', 'write / sync'],
    ['page', 'full scan'],
    ['ack', 'result'],
    ['fail', 'failure / drift'],
  ],
  goals: [
    { text: 'Why opaque single-key reads favor a key-value store', step: 2 },
    { text: 'Why a document store fits self-contained trees but strains on many-to-many links', step: 3 },
    { text: 'How a wide-column store sorts partition streams by clustering key', step: 4 },
    { text: 'How index-free adjacency lets a graph database walk multi-hop rings', step: 5 },
    { text: 'How HNSW and IVFFlat vector indexes trade memory for recall and speed', step: 7 },
    { text: 'How pgvector combines HNSW search and MVCC filters inside PostgreSQL', step: 8 },
  ],
  quiz: [
    {
      q: 'Meridian Pay’s merchant onboarding profile is read as one tree, while its invoice system connects merchants, orders, disputes, and payouts in a dense many-to-many graph. Which choice fits best?',
      options: [
        'Keep both in a key-value store so every service uses one opaque blob lookup',
        'Use a document store or JSONB for profiles, and keep normalized SQL tables for invoices',
        'Put invoices in a document store and duplicate every payout update across all copies',
        'Move both workloads to wide-column partitions sorted strictly by invoice timestamp',
      ],
      answer: 1,
      why: 'Document stores (and PostgreSQL <code>JSONB</code>) shine for self-contained 1:N trees fetched as a unit. Dense many-to-many relationships cause update anomalies or awkward app-side joins when duplicated across documents, so normalized relational tables handle invoices better.',
    },
    {
      q: 'Telemetry stores device events in a wide-column store keyed by <code>(device_id, event_ts)</code>. Fraud then runs an ad-hoc filter by <code>WHERE ip_address = $1</code> without <code>device_id</code>. What happens?',
      options: [
        'The wide-column engine jumps straight to the IP using its global SSTable clustering order',
        'The query planner rewrites the SSTable layout into a B+Tree automatically on first read',
        'Because rows cluster under device_id, the engine must scan across partitions to find matches',
        'Clustering keys speed up every secondary attribute equally once compaction finishes merging',
      ],
      answer: 2,
      why: 'A wide-column store groups and sorts data strictly by <code>(partition_key, clustering_key)</code>. Without the partition key (<code>device_id</code>), queries cannot prune partitions and degrade into cross-partition scans unless you maintain another denormalized table.',
    },
    {
      q: 'Fraud traces 5-hop rings across 50 million edges (merchant → card → device → IP → shell → merchant). Why does a graph database answer in 12 ms while a relational join spikes to 850 ms?',
      options: [
        'Graph vertices store index-free adjacency pointers, walking neighbors without global index lookups',
        'Graph engines skip crash recovery logs completely so traversal reads stay purely in RAM',
        'Relational databases refuse recursive queries above three hops unless every column uses GIN',
        'Graph engines compress all 50 million edges into one single 8 KiB slotted heap page on disk',
      ],
      answer: 0,
      why: 'A <b>graph database</b> stores direct pointers from each vertex to its neighboring edges, so each hop costs constant pointer work regardless of total graph size. Recursive SQL joins repeatedly probe global indexes across growing intermediate sets.',
    },
    {
      q: 'Fraud builds an HNSW vector index on 10M 768-dimensional embeddings using PostgreSQL defaults, and index creation runs very slowly while spilling work. Which trade-off explains this?',
      options: [
        'HNSW runs a full sequential scan during reads to guarantee 100% exact recall at all times',
        'IVFFlat uses more RAM than HNSW because Voronoi clusters duplicate every raw vector',
        'Vector indexes only index the first 64 dimensions unless you raise work_mem to 4 GiB',
        'HNSW trades RAM for millisecond search at high recall, outgrowing 64 MiB maintenance_work_mem',
      ],
      answer: 3,
      why: '<b>HNSW</b> builds a multi-layer proximity graph in memory for fast searches with high recall (such as 97% here), whereas IVFFlat uses less RAM at lower recall unless probing more lists. Raising <code>maintenance_work_mem</code> above its <code>64 MiB</code> default keeps HNSW builds in memory.',
    },
    {
      q: 'Meridian Pay stores 5 million transaction embeddings and needs cosine similarity filtered by <code>WHERE merchant_id = $1 AND status = \'settled\'</code>. Why start with PostgreSQL <code>pgvector</code> instead of a separate vector store?',
      options: [
        'A separate vector store requires running Raft consensus on every single client read query',
        'pgvector filters by MVCC metadata inside one transaction, avoiding dual-write drift and extra ops',
        'pgvector guarantees 100% exact brute-force recall on HNSW indexes with zero extra RAM overhead',
        'PostgreSQL forbids network clients from connecting to more than one database server at once',
      ],
      answer: 1,
      why: 'With <code>pgvector</code>, embeddings live alongside relational columns under one MVCC snapshot and one backup/PITR pipeline. You avoid dual-write sync bugs and a second database to operate until measured scale truly outgrows PostgreSQL.',
    },
  ],
  steps: [
    {
      short: 'Access rules',
      chapter: 'setup',
      title: 'Choose a data model by access pattern, not hype',
      body: [
        'Meridian Pay runs its core financial ledger on PostgreSQL 17.12, keeping one database engine to back up and operate.',
        'New features introduce wildly different workloads: 1 ms session lookups, nested merchant profiles, device telemetry streams, 5-hop fraud rings, and 768-dimensional similarity checks.',
        'Instead of chasing trends, the team maps each workload to its exact read and write access pattern before adding another engine.',
      ],
      callout: {
        kind: 'tip',
        text: 'Every data model makes some queries effortless and others painful. Start from the queries your code actually runs.',
      },
      metrics: { hops: 3, recall: null, queryMs: 2, engines: 1 },
      scene: scene(
        {
          checkout: checkout(),
          onboarding: onboarding(),
          telemetry: telemetry(),
          fraud: fraud(),
          pg: pg(),
          pgZone: zone(608, 250, 356, 430, 'PostgreSQL Storage & Evaluation', {
            tone: 'violet',
            sub: 'B+Tree baseline',
          }),
          ledger: log(608, 130, 'ledger_db', {
            labelAt: 'top',
            slots: 6,
            to: 6,
            keys: ['A', 'B', 'C', 'D', 'E', 'F'],
            offsets: false,
            tone: 'violet',
            sub: 'B+Tree · 3 hops · 2 ms',
          }),
          accessPanel: panel(
            608,
            320,
            'Access pattern map',
            [
              '1. Key-Value: 1 opaque key',
              '2. Document: whole nested tree',
              '3. Wide-Column: key + time range',
              '4. Graph: multi-hop edges',
              '5. Vector: nearest neighbors',
            ],
            { w: 320 },
          ),
        },
        {
          c2pg: link('checkout', 'pg', { fromSide: 'r', toSide: 'l', toShift: -15, mid: 0.35, label: 'key', labelAt: 0.35 }),
          o2pg: link('onboarding', 'pg', { fromSide: 'r', toSide: 'l', toShift: -5, mid: 0.45, label: 'JSON', labelAt: 0.35 }),
          t2pg: link('telemetry', 'pg', { fromSide: 'r', toSide: 'l', toShift: 5, mid: 0.45, label: 'stream', labelAt: 0.35, style: 'dashed' }),
          f2pg: link('fraud', 'pg', { fromSide: 'r', toSide: 'l', toShift: 15, mid: 0.35, label: 'rings', labelAt: 0.35, style: 'dashed' }),
          pg2l: link('pg', 'ledger', { fromSide: 'r', toSide: 'l', label: 'B+Tree', labelAt: 0.48 }),
        },
        [{ paths: [['c2pg', 'pg2l'], ['o2pg', 'pg2l']], kind: 'sql', keys: ['A', 'B'], bounce: true, back: 'ack', rate: 1.4 }],
      ),
    },
    {
      short: 'Key-Value',
      chapter: 'technique',
      title: 'Key-value stores serve one opaque key in one hop',
      body: [
        'Checkout reads and expires ephemeral payment sessions, rate limits, and idempotency records strictly by one unique ID like <code>sess:A</code>.',
        'A <span class="term">key-value store</span> maps each opaque key straight to a value blob without schemas, joins, or query planning.',
        'Engines like Redis or DynamoDB’s get-put API resolve a lookup in 1 hop and 1 ms (illustrative), raising Meridian Pay’s engine count to 2.',
      ],
      callout: {
        kind: 'insight',
        text: 'You get predictable single-hop latency and built-in TTL expiry, but lose ad-hoc <code>WHERE</code> filters across non-key fields.',
      },
      changes: [
        '− Onboarding, Telemetry, Fraud, PostgreSQL Storage & Evaluation, ledger_db & Access pattern map',
        '+ Key-Value Store (key_buckets & strengths panel)',
        '~ PostgreSQL dimmed (core ledger remains)',
        '~ Lookup hops 3 → 1',
        '~ Query time 2 → 1 ms',
        '~ Engines 1 → 2',
      ],
      metrics: { hops: 1, recall: null, queryMs: 1, engines: { v: 2, tone: 'none' } },
      scene: scene(
        {
          checkout: checkout({ y: 160, sub: 'GET sess:A', tags: [tag('1 hop · 1 ms', 'green')] }),
          kv: box(294, 160, 'Key-Value Store', { icon: 'layers', tone: 'blue', sub: 'Redis / DynamoDB' }),
          kvZone: zone(612, 170, 352, 270, 'Key-Value Store', { tone: 'blue', sub: 'opaque key → blob' }),
          kvLog: log(612, 108, 'key_buckets', {
            labelAt: 'top',
            slots: 6,
            to: 6,
            keys: ['A', 'B', 'C', 'D', 'E', 'F'],
            cells: { 0: 'hot' },
            offsets: false,
            tone: 'blue',
            sub: 'hash / partition key → 1 hop',
          }),
          kvPanel: panel(
            612,
            224,
            'Key-Value strengths & limit',
            [
              '+ GET / PUT / TTL in 1 hop',
              '+ bypasses SQL planner & joins',
              '! no secondary WHERE or range scan',
            ],
            { w: 320 },
          ),
          pg: pg({ x: 294, y: 385, sub: 'ledger stays in PG', state: 'dim' }),
        },
        {
          c2kv: link('checkout', 'kv', { fromSide: 'r', toSide: 'l', label: 'GET A' }),
          kv2log: link('kv', 'kvLog', { fromSide: 'r', toSide: 'l', label: 'hash(key)', tone: 'blue' }),
        },
        [{ path: ['c2kv', 'kv2log'], kind: 'query', keys: ['A'], bounce: true, back: 'ack', rate: 1.8 }],
      ),
    },
    {
      short: 'Document',
      chapter: 'technique',
      title: 'Document stores keep self-contained trees together',
      body: [
        'Onboarding stores merchant KYC profiles with nested owners, bank details, and variable fields that load and save as one complete tree.',
        'A <span class="term">document store</span> groups a self-contained record and its nested sub-items into one JSON or BSON object fetched by document ID without joins.',
        'MongoDB or PostgreSQL <code>JSONB</code> reads a profile in 1 hop (3 ms, illustrative), yet many-to-many cross-document links quickly multiply sync pain.',
      ],
      callout: {
        kind: 'warn',
        text: 'When multiple documents embed copies of shared entities, every update must chase duplicates or fall back to slow app-side joins.',
      },
      changes: [
        '− Checkout, Key-Value Store, key_buckets & strengths panel',
        '+ Onboarding & Document Store (merchant_docs & fit panel)',
        '~ Query time 1 → 3 ms',
      ],
      metrics: { hops: 1, recall: null, queryMs: { v: 3, tone: 'none' }, engines: { v: 2, tone: 'none' } },
      scene: scene(
        {
          onboarding: onboarding({ y: 160, sub: 'GET doc:B', tags: [tag('1:N tree read', 'green')] }),
          docDb: box(294, 160, 'Document Store', { icon: 'file', tone: 'teal', sub: 'MongoDB / JSONB' }),
          docZone: zone(612, 175, 352, 280, 'Document Store', { tone: 'slate', sub: 'whole aggregate by ID' }),
          docLog: log(612, 108, 'merchant_docs', {
            labelAt: 'top',
            slots: 5,
            to: 5,
            keys: ['A', 'B', 'C', 'D', 'E'],
            cells: { 1: 'hot' },
            offsets: false,
            tone: 'teal',
            sub: '1 doc = merchant + owners',
          }),
          docPanel: panel(
            612,
            232,
            'Document fit vs M:N limit',
            [
              '+ 1:N nested trees in 1 read',
              '+ flexible per-merchant schema',
              '! M:N cross-doc links hurt sync',
              '# Postgres JSONB+GIN fits here too',
            ],
            { w: 320 },
          ),
          pg: pg({ x: 294, y: 385, sub: 'JSONB+GIN option', state: 'dim' }),
        },
        {
          o2doc: link('onboarding', 'docDb', { fromSide: 'r', toSide: 'l', label: 'doc B' }),
          doc2log: link('docDb', 'docLog', { fromSide: 'r', toSide: 'l', label: 'doc tree', tone: 'teal' }),
        },
        [{ path: ['o2doc', 'doc2log'], kind: 'query', keys: ['B'], bounce: true, back: 'ack', rate: 1.5 }],
      ),
    },
    {
      short: 'Wide-column',
      chapter: 'technique',
      title: 'Wide-column stores cluster streams by partition key',
      body: [
        'Telemetry records billions of device events queried strictly by device ID and timestamp range.',
        'A <span class="term">wide-column store</span> such as Cassandra or Bigtable stores rows on LSM-Tree SSTables grouped by <code>partition_key</code> and sorted inside by <code>clustering_key</code>.',
        'Known partition-plus-range scans read sequentially in 1 hop (4 ms, illustrative). Ad-hoc secondary queries scan across partitions, and skewed keys create a hot shard.',
      ],
      callout: {
        kind: 'warn',
        text: 'Wide-column schemas are designed backward from known queries. New filter patterns often force writing another denormalized table.',
      },
      changes: [
        '− Onboarding, Document Store, merchant_docs & fit panel',
        '+ Telemetry & Wide-Column (SSTable partition & rules panel)',
        '~ Query time 3 → 4 ms',
      ],
      metrics: { hops: 1, recall: null, queryMs: { v: 4, tone: 'none' }, engines: { v: 2, tone: 'none' } },
      scene: scene(
        {
          telemetry: telemetry({ x: 78, y: 160, sub: 'dev=A & ts>', tags: [tag('known key only', 'amber')] }),
          wcDb: box(294, 160, 'Wide-Column', { icon: 'table', tone: 'orange', sub: 'Cassandra / LSM' }),
          wcZone: zone(612, 175, 352, 280, 'Wide-Column · SSTable', {
            tone: 'amber',
            sub: 'partition + clustering',
          }),
          wcLog: log(612, 108, 'partition dev:A', {
            labelAt: 'top',
            slots: 6,
            to: 6,
            keys: ['A', 'A', 'A', 'A', 'A', 'A'],
            cells: { '3-5': 'hot' },
            offsets: false,
            tone: 'orange',
            sub: 'sorted by event_ts (t1..t6)',
          }),
          wcPanel: panel(
            612,
            232,
            'Partition + clustering rules',
            [
              '+ sequential SSTable range read',
              '+ high-write LSM append speed',
              '! ad-hoc WHERE col=X needs scan',
              '! skewed partition_key = hot shard',
            ],
            { w: 320 },
          ),
          pg: pg({ x: 294, y: 385, sub: 'ledger stays in PG', state: 'dim' }),
        },
        {
          t2wc: link('telemetry', 'wcDb', { fromSide: 'r', toSide: 'l', label: 'dev A' }),
          wc2log: link('wcDb', 'wcLog', { fromSide: 'r', toSide: 'l', label: 'range scan', tone: 'amber' }),
        },
        [{ path: ['t2wc', 'wc2log'], kind: 'query', keys: ['A'], bounce: true, back: 'ack', rate: 1.5 }],
      ),
    },
    {
      short: 'Graph rings',
      chapter: 'solution',
      title: 'Graph databases walk multi-hop rings without global scans',
      body: [
        'Fraud traces 5-hop shared-card rings (<code>merchant → card → device → IP → shell → merchant</code>) across millions of edges.',
        'Multi-hop recursive SQL joins explode intermediate candidate sets and spike to 850 ms (illustrative).',
        'A <span class="term">graph database</span> uses index-free adjacency pointers between vertices, walking all 5 hops in 12 ms (illustrative) without global index scans.',
      ],
      callout: {
        kind: 'tip',
        text: 'When traversals stay at 1 or 2 hops, indexed relational join tables remain simple and fast without another engine.',
      },
      changes: [
        '− Telemetry, Wide-Column, partition dev:A & rules panel',
        '+ Fraud, Graph DB, Index-Free Adjacency ring & traversal panel',
        '~ Lookup hops 1 → 5',
        '~ Query time 4 → 12 ms (vs 850 ms SQL)',
      ],
      metrics: { hops: { v: 5, tone: 'none' }, recall: null, queryMs: { v: 12, tone: 'good' }, engines: { v: 2, tone: 'none' } },
      scene: scene(
        {
          fraud: fraud({ x: 76, y: 160, sub: '5-hop trace', tags: [tag('12 ms vs SQL', 'green')] }),
          graphDb: box(276, 160, 'Graph DB', { icon: 'split', tone: 'blue', sub: 'adjacency ptrs' }),
          graphZone: zone(594, 168, 392, 270, 'Graph · Index-Free Adjacency', {
            tone: 'blue',
            sub: '5-hop fraud ring',
          }),
          vMerch1: box(456, 112, 'Merch A', { icon: 'bank', tone: 'green', w: 106, h: 44 }),
          vCard: box(594, 112, 'Card C1', { icon: 'card', tone: 'orange', w: 106, h: 44 }),
          vDevice: box(732, 112, 'Device D', { icon: 'phone', tone: 'amber', w: 110, h: 44 }),
          vIp: box(728, 224, 'IP 198.51', { icon: 'globe', tone: 'amber', w: 118, h: 44 }),
          vMerch2: box(456, 224, 'Shell F', { icon: 'bank', tone: 'red', state: 'hot', w: 106, h: 44 }),
          graphPanel: panel(
            594,
            404,
            '5-hop traversal comparison',
            [
              '! SQL recursive JOIN: ~850 ms (ill.)',
              '+ Graph pointer walk: ~12 ms (ill.)',
              '# cost stays proportional to ring',
            ],
            { w: 384 },
          ),
          pg: pg({ x: 276, y: 404, sub: 'ledger stays in PG', state: 'dim' }),
        },
        {
          f2g: link('fraud', 'graphDb', { fromSide: 'r', toSide: 'l', label: '5 hops' }),
          g2m1: link('graphDb', 'vMerch1', { fromSide: 'r', toSide: 'l', label: 'start', tone: 'blue', labelAt: 0.42 }),
          m1c: link('vMerch1', 'vCard', { fromSide: 'r', toSide: 'l', label: '1', tone: 'blue' }),
          c2d: link('vCard', 'vDevice', { fromSide: 'r', toSide: 'l', label: '2', tone: 'blue' }),
          d2ip: link('vDevice', 'vIp', { fromSide: 'b', toSide: 't', label: '3', tone: 'amber' }),
          ip2m2: link('vIp', 'vMerch2', { fromSide: 'l', toSide: 'r', label: '4', tone: 'red' }),
          m2m1: link('vMerch2', 'vMerch1', { fromSide: 't', toSide: 'b', label: '5 (ring)', tone: 'red' }),
        },
        [{ path: ['f2g', 'g2m1', 'm1c', 'c2d', 'd2ip', 'ip2m2', 'm2m1'], kind: 'query', keys: ['A'], bounce: true, back: 'ack', rate: 1.3 }],
      ),
    },
    {
      short: 'Vector scan',
      chapter: 'problem',
      title: 'Exact similarity search hits a full sequential scan',
      body: [
        'Fraud embeds payment behavior into 768-dimensional vectors to find the 10 nearest suspicious patterns by cosine distance.',
        'A B+Tree sorts one dimension at a time and cannot prune 768 dimensions together.',
        'Comparing against 10 million stored vectors forces a full sequential scan across ~29 GiB of embeddings, hitting 1,400 ms (illustrative) at 100% exact recall.',
      ],
      callout: {
        kind: 'warn',
        text: 'Exact nearest-neighbor search guarantees 100% recall, yet linear scan cost breaks real-time fraud scoring above a few thousand rows.',
      },
      changes: [
        '− Graph DB, Index-Free Adjacency (Merch A, Card C1, Device D, IP 198.51, Shell F) & traversal panel',
        '+ Heap · 10M × 768-d Vectors (embeddings, exact search panel & B+Tree skipped)',
        '~ PostgreSQL active & CPU saturated on seq scan',
        '~ Lookup hops 5 → none (full scan)',
        '+ Recall: 100%',
        '~ Query time 12 → 1,400 ms',
        '~ Engines 2 → 1',
      ],
      metrics: { hops: null, recall: 100, queryMs: { v: 1400, tone: 'bad' }, engines: 1 },
      scene: scene(
        {
          fraud: fraud({ x: 76, y: 205, sub: 'top-10 vec', tags: [tag('1,400 ms timeout', 'red')] }),
          pg: pg({
            x: 294,
            y: 205,
            sub: 'no vector index',
            state: 'hot',
            load: 0.92,
            tags: [tag('CPU saturated', 'red')],
          }),
          vecZone: zone(612, 172, 352, 274, 'Heap · 10M × 768-d Vectors', {
            tone: 'red',
            sub: 'exact cosine scan',
          }),
          vecLog: log(612, 108, 'embeddings', {
            labelAt: 'top',
            slots: 6,
            to: 6,
            keys: ['A', 'B', 'C', 'D', 'E', 'F'],
            cells: { '0-5': 'hot' },
            offsets: false,
            tone: 'orange',
            sub: '10M × 3 KiB ≈ 29 GiB',
            marks: [mark(0, 'scan start', 'red', 'bottom'), mark(6, '10M', 'red', 'bottom')],
          }),
          vecPanel: panel(
            612,
            232,
            'Why exact search stalls',
            [
              '+ 100% exact recall (brute force)',
              '! B+Tree cannot order 768 dims',
              '! scans all 10M vectors (~1,400 ms)',
            ],
            { w: 320 },
          ),
          btreeNote: box(294, 392, 'B+Tree Index', { icon: 'search', tone: 'slate', state: 'dim', sub: '1D only · skipped' }),
        },
        {
          f2pg: link('fraud', 'pg', { fromSide: 'r', toSide: 'l', label: '768-d', tone: 'red' }),
          pg2vec: link('pg', 'vecZone', { fromSide: 'r', toSide: 'l', label: 'seq scan', tone: 'red' }),
        },
        [{ path: ['f2pg', 'pg2vec'], kind: 'page', bounce: true, back: 'fail', rate: 2.2 }],
      ),
    },
    {
      short: 'HNSW index',
      chapter: 'solution',
      title: 'HNSW and IVFFlat indexes trade exactness for speed',
      body: [
        'A <span class="term">vector index</span> organizes embeddings into clusters or graphs so similarity queries inspect nearby neighborhoods instead of scanning every vector.',
        '<b>IVFFlat</b> groups vectors into Voronoi cluster lists using less RAM, but risks lower recall unless probing many lists.',
        '<span class="term">HNSW</span> (Hierarchical Navigable Small World) builds a multi-layer proximity graph for fast similarity search at high recall, trading extra index RAM for speed. Fraud searches 4 graph layers in 8 ms at 97% recall (illustrative).',
      ],
      callout: {
        kind: 'tip',
        text: 'Tune HNSW query breadth (<code>ef_search</code>) at runtime to shift along the recall-versus-latency curve without rebuilding.',
      },
      changes: [
        '− Heap · 10M × 768-d Vectors, embeddings, Why exact search stalls & B+Tree Index',
        '+ Vector Engine, Vector Index · HNSW Graph & IVFFlat vs HNSW panel',
        '~ PostgreSQL dimmed (if using separate vector store)',
        '+ Lookup hops: 4',
        '~ Recall 100 → 97%',
        '~ Query time 1,400 → 8 ms',
        '~ Engines 1 → 2',
      ],
      metrics: { hops: { v: 4, tone: 'none' }, recall: { v: 97, tone: 'none' }, queryMs: { v: 8, tone: 'good' }, engines: { v: 2, tone: 'none' } },
      scene: scene(
        {
          fraud: fraud({ x: 76, y: 195, sub: 'top-10 vec', tags: [tag('97% · 8 ms', 'green')] }),
          vecDb: box(276, 195, 'Vector Engine', { icon: 'db', tone: 'violet', sub: 'ANN store' }),
          annZone: zone(604, 175, 368, 280, 'Vector Index · HNSW Graph', {
            tone: 'blue',
            sub: '4 hops · ~8 ms (ill.)',
          }),
          layerTop: box(604, 96, 'Layer 2 · Coarse', { icon: 'split', tone: 'blue', sub: 'long skip links', w: 196 }),
          layerMid: box(498, 212, 'Layer 1', { icon: 'search', tone: 'teal', sub: 'refine path', w: 136 }),
          layerBot: box(698, 212, 'Layer 0 · Dense', { icon: 'layers', tone: 'teal', sub: 'close neighbors', w: 162 }),
          comparePanel: panel(
            604,
            405,
            'IVFFlat vs HNSW trade-off',
            [
              '  IVFFlat: Voronoi lists, less RAM',
              '> HNSW: multi-layer graph, 97% recall',
              '! HNSW builds need extra graph RAM',
            ],
            { w: 356 },
          ),
          pg: pg({ x: 276, y: 395, sub: 'separate OLTP DB', state: 'dim' }),
        },
        {
          f2v: link('fraud', 'vecDb', { fromSide: 'r', toSide: 'l', label: 'ANN' }),
          v2ann: link('vecDb', 'annZone', { fromSide: 'r', toSide: 'l', label: '4 hops', tone: 'blue' }),
          l2to1: link('layerTop', 'layerMid', { fromSide: 'b', fromShift: -30, toSide: 't', label: 'zoom', tone: 'blue', labelAt: 0.45 }),
          l1to0: link('layerMid', 'layerBot', { fromSide: 'r', toSide: 'l', label: 'top-k', tone: 'teal' }),
        },
        [
          { path: ['f2v', 'v2ann'], kind: 'query', keys: ['A'], bounce: true, back: 'ack', rate: 1.6 },
          { path: ['l2to1', 'l1to0'], kind: 'query', keys: ['A'], rate: 1.2 },
        ],
      ),
    },
    {
      short: 'pgvector',
      chapter: 'technique',
      title: 'pgvector runs HNSW beside transactional MVCC filters',
      body: [
        'Spinning up a standalone vector database creates dual-write bugs where payment status updates before the external embedding reflects them.',
        'PostgreSQL’s <code>pgvector</code> extension adds a native <code>vector</code> type with <code>HNSW</code> and <code>IVFFlat</code> indexes right inside the primary database.',
        'Fraud combines vector distance with <code>WHERE merchant_id = $1</code> under one MVCC snapshot in 9 ms (illustrative), keeping 1 engine. Raise <code>maintenance_work_mem</code> (defaults to <code>64 MiB</code> in PostgreSQL 17.12) when building HNSW indexes so the graph stays in RAM.',
      ],
      callout: {
        kind: 'insight',
        text: 'Filtered vector queries inside one ACID database prevent stale results and eliminate an entire synchronization pipeline.',
      },
      changes: [
        '− Vector Engine, Vector Index · HNSW Graph (Layer 2, Layer 1, Layer 0) & IVFFlat vs HNSW panel',
        '+ Checkout, PostgreSQL + pgvector (payments + vec & query panel) & maintenance_work_mem',
        '~ PostgreSQL active with pgvector (1 engine)',
        '~ Query time 8 → 9 ms',
        '~ Engines 2 → 1',
      ],
      metrics: { hops: { v: 4, tone: 'none' }, recall: { v: 97, tone: 'none' }, queryMs: { v: 9, tone: 'good' }, engines: { v: 1, tone: 'good' } },
      scene: scene(
        {
          fraud: fraud({ x: 86, y: 115, sub: 'HNSW + SQL', tags: [tag('1 engine · ACID', 'green')] }),
          checkout: checkout({ x: 86, y: 245, sub: 'row + vector' }),
          pg: pg({
            x: 284,
            y: 175,
            sub: '17.12 + pgvector',
            tags: [tag('no dual-write', 'green')],
          }),
          pgvZone: zone(612, 175, 356, 286, 'PostgreSQL + pgvector', {
            tone: 'violet',
            sub: 'MVCC + HNSW together',
          }),
          vecCol: log(612, 114, 'payments + vec', {
            labelAt: 'top',
            slots: 6,
            to: 6,
            keys: ['A', 'B', 'C', 'D', 'E', 'F'],
            cells: { 0: 'hot', 2: 'hot' },
            offsets: false,
            tone: 'teal',
            sub: 'one heap tuple, one snapshot',
          }),
          pgvPanel: panel(
            612,
            236,
            'Single-engine pgvector query',
            [
              '+ WHERE merchant_id = $1 (B+Tree)',
              '+ ORDER BY emb <=> $2 (HNSW)',
              '+ 0 dual-write lag · 1 backup/PITR',
            ],
            { w: 332 },
          ),
          memBox: box(612, 405, 'maintenance_work_mem', {
            icon: 'layers',
            tone: 'teal',
            sub: '64 MiB default · tune for build',
            w: 260,
          }),
        },
        {
          f2pg: link('fraud', 'pg', { fromSide: 'r', toSide: 'l', toShift: -10, label: 'ANN+SQL' }),
          c2pg: link('checkout', 'pg', { fromSide: 'r', toSide: 'l', toShift: 10, label: '1 txn', tone: 'orange' }),
          pg2v: link('pg', 'pgvZone', { fromSide: 'r', toSide: 'l', label: 'HNSW', tone: 'violet' }),
          pg2mem: link('pg', 'memBox', { fromSide: 'b', toSide: 'l', label: 'build RAM', style: 'dashed', tone: 'teal' }),
        },
        [
          { path: ['f2pg', 'pg2v'], kind: 'query', keys: ['A'], bounce: true, back: 'ack', rate: 1.3 },
          { path: ['c2pg', 'pg2v'], kind: 'record', keys: ['C'], rate: 1.0 },
        ],
      ),
    },
    {
      short: 'Polyglot tax',
      chapter: 'tradeoff',
      title: 'Every extra database engine multiplies operational tax',
      body: [
        'Running five specialized engines simultaneously buys local speedups, yet explodes Meridian Pay’s operational surface.',
        'Each extra engine demands its own backup and point-in-time recovery pipeline, replication topology, schema contract, and on-call failure mode.',
        'Dual-write drift and cross-engine synchronization fail silently during traffic spikes. Only split out a specialized engine when measured scale breaks PostgreSQL plus extensions.',
      ],
      callout: {
        kind: 'warn',
        text: 'Most teams thrive on 1–2 core engines: PostgreSQL with extensions (<code>JSONB</code>, <code>GIN</code>, <code>pgvector</code>), plus a key-value cache only when needed.',
      },
      changes: [
        '− Fraud, Checkout, PostgreSQL + pgvector, payments + vec & maintenance_work_mem',
        '+ 5-Engine Polyglot Sprawl (Key-Value, Document, Wide-Column, Graph DB, On-Call Alerts) & Polyglot tax panel',
        '~ Engines 1 → 5 (operational sprawl)',
      ],
      metrics: { hops: { v: 4, tone: 'none' }, recall: { v: 97, tone: 'none' }, queryMs: { v: 9, tone: 'none' }, engines: { v: 5, tone: 'bad' } },
      scene: polyglotScene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Choose models by access pattern, not hype',
      body: [
        '<ul class="takeaways"><li><b>Key-value stores</b> look up opaque keys in 1 hop with TTLs, without secondary queries.</li><li><b>Document stores</b> (or <code>JSONB</code>) fit 1:N nested trees; many-to-many links favor SQL tables.</li><li><b>Wide-column stores</b> cluster <code>(partition_key, clustering_key)</code> streams, risking hot shards on skew.</li><li><b>Graph databases</b> walk multi-hop rings via adjacency pointers instead of deep SQL joins.</li><li><b>Vector indexes</b> (<b>HNSW</b>, <b>IVFFlat</b>) trade RAM for speed; <code>pgvector</code> keeps SQL and embeddings in one DB.</li></ul>',
      ],
      callout: {
        kind: 'next',
        text: 'Next up: <b>Connections, Memory &amp; Poolers (PgBouncer)</b>. Why opening thousands of direct app connections crashes database servers and how transaction pooling fixes it.',
      },
      metrics: { hops: { v: 4, tone: 'none' }, recall: { v: 97, tone: 'none' }, queryMs: { v: 9, tone: 'none' }, engines: { v: 5, tone: 'bad' } },
      scene: polyglotScene,
    },
  ],
};
