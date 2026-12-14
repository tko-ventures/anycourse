import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// Shared Meridian Pay cast (icons & tones fixed per notes/databases/plan.md).
const payments = (o = {}) =>
  box(76, o.y ?? 155, 'Payment API', { icon: 'card', tone: 'orange', sub: '160k TPS', ...o });

const fraud = (o = {}) =>
  box(76, o.y ?? 315, 'Fraud API', { icon: 'shield', tone: 'amber', sub: 'WHERE tx_ref', ...o });

const reporting = (o = {}) =>
  box(76, o.y ?? 315, 'Reporting', { icon: 'chart', tone: 'violet', sub: 'offloaded', ...o });

const router = (o = {}) =>
  box(266, o.y ?? 232, 'Shard Router', { icon: 'split', tone: 'blue', sub: 'hash(id) % 4', ...o });

const directory = (o = {}) =>
  box(266, o.y ?? 394, 'Directory Map', { icon: 'table', tone: 'blue', sub: 'A→S1 · B..F', ...o });

const cluster = (o = {}) =>
  zone(500, 248, 170, 464, o.label ?? 'Shards 1–4', { tone: 'violet', sub: '4 nodes', ...o });

const newCluster = (o = {}) =>
  zone(712, 248, 166, 464, 'Shards 5–8', { tone: 'blue', sub: 'target', ...o });

const shard = (y, label, o = {}) =>
  box(o.x ?? 500, y, label, { icon: 'db', tone: 'violet', ...o });

const infoPanel = (title, lines, o = {}) =>
  panel(o.x ?? 696, o.y ?? 248, title, lines, o);

// Common links (spaced cleanly to avoid crossing nodes or label overlaps).
const p2r = (o = {}) =>
  link('payments', 'router', { label: 'SQL', fromSide: 'r', toSide: 'l', ...o });

const f2r = (o = {}) =>
  link('fraud', 'router', { label: 'tx_ref', fromSide: 'r', toSide: 'l', toShift: 12, tone: 'amber', ...o });

const rep2r = (o = {}) =>
  link('reporting', 'router', { label: 'JOIN', fromSide: 'r', toSide: 'l', toShift: 12, tone: 'violet', ...o });

const r2d = (o = {}) =>
  link('router', 'directory', {
    label: 'lookup',
    fromSide: 'b',
    toSide: 't',
    heads: 'both',
    style: 'dashed',
    tone: 'blue',
    labelAt: 0.65,
    ...o,
  });

const r2s = (to, shift, labelAt, o = {}) =>
  link('router', to, {
    fromSide: 'r',
    fromShift: shift,
    toSide: 'l',
    mid: 0.16,
    labelAt,
    ...o,
  });

const backfillLink = (from, to, o = {}) =>
  link(from, to, { label: 'logical', fromSide: 'r', toSide: 'l', tone: 'teal', ...o });

const fourShards = (s1Opts = {}, s2Opts = {}, s3Opts = {}, s4Opts = {}) => ({
  s1: shard(84, 'Shard 1', s1Opts),
  s2: shard(190, 'Shard 2', s2Opts),
  s3: shard(296, 'Shard 3', s3Opts),
  s4: shard(402, 'Shard 4', s4Opts),
});

const step10Scene = scene(
  {
    payments: payments({ y: 232, sub: '290k TPS ok' }),
    router: router({ sub: '8 shards · map' }),
    cluster: cluster({ label: '8 Shards', sub: 'balanced' }),
    ...fourShards(
      { label: 'Shards 1 & 5', sub: '13% each · ~38k', load: 0.13 },
      { label: 'Shards 2 & 6', sub: '13% each · ~38k', load: 0.13 },
      { label: 'Shards 3 & 7', sub: '12% each · ~35k', load: 0.12 },
      { label: 'Shards 4 & 8', sub: '12% each · ~35k', load: 0.12 },
    ),
    ladderPanel: infoPanel('Scale in order (ops tax)', [
      '1. Indexes & tuning',
      '2. Bigger CPU / NVMe',
      '3. Cache + replicas',
      '4. Table partitioning',
      '> 5. Shard last (8× ops)',
    ]),
  },
  {
    p2r: p2r({ label: 'writes' }),
    r2s1: r2s('s1', -15, 0.76, { label: '13% ea' }),
    r2s2: r2s('s2', -5, 0.61, { label: '13% ea' }),
    r2s3: r2s('s3', 5, 0.66, { label: '12% ea' }),
    r2s4: r2s('s4', 15, 0.78, { label: '12% ea' }),
  },
  [
    { path: ['p2r', 'r2s1'], kind: 'sql', keys: ['A'], bounce: true, back: 'ack', rate: 0.9 },
    { path: ['p2r', 'r2s2'], kind: 'sql', keys: ['B'], bounce: true, back: 'ack', rate: 0.9 },
    { path: ['p2r', 'r2s3'], kind: 'sql', keys: ['C'], bounce: true, back: 'ack', rate: 0.9 },
    { path: ['p2r', 'r2s4'], kind: 'sql', keys: ['D'], bounce: true, back: 'ack', rate: 0.9 },
  ],
);

export default {
  id: 'sharding',
  title: 'Horizontal Sharding & Cross-Shard Queries',
  summary: 'Split writes across independent primaries, pick a shard key, and handle skew, fan-outs, and resharding.',
  minutes: 11,
  level: 'advanced',
  metrics: [
    { key: 'shards', label: 'Shard count' },
    { key: 'tps', label: 'Cluster TPS', unit: 'tps', better: 'higher' },
    { key: 'hotPct', label: 'Max shard load', unit: '%', better: 'lower' },
    { key: 'hops', label: 'Cross-shard hops', better: 'lower' },
  ],
  legend: [
    ['sql', 'SQL write'],
    ['query', 'read / join'],
    ['wal', 'WAL stream'],
    ['meta', 'directory lookup'],
    ['repl', 'logical backfill'],
    ['ack', 'response'],
  ],
  goals: [
    { text: 'Why one primary hits a write wall even with replicas and partitions', step: 1 },
    { text: 'How hash sharding splits writes horizontally across independent primaries', step: 2 },
    { text: 'How to pick a high-cardinality shard key aligned with transactions', step: 3 },
    { text: 'Why timestamp traps and celebrity merchants overload a hot shard', step: 4 },
    { text: 'Why queries missing the key trigger scatter-gather fan-outs and cross-shard joins', step: 6 },
    { text: 'How directory routing and online resharding work, and when to shard last', step: 9 },
  ],
  quiz: [
    {
      q: 'Meridian Pay partitions <code>transactions</code> by month and adds three streaming read replicas, yet checkout writes still stall at 45,000 TPS. Why does horizontal sharding break through where those two stop?',
      options: [
        'Partitions eliminate row locks across tables, whereas sharding disables write-ahead logging to commit faster',
        'Sharding distributes writes across separate primary nodes, each with its own CPU, NVMe disk, and WAL',
        'Read replicas accept local INSERT traffic automatically once table partitioning splits the heap into months',
        'Sharding converts B+Tree indexes into in-memory hash tables so the single primary skips disk checkpoints',
      ],
      answer: 1,
      why: 'Table partitions still share one server’s CPU, memory, and WAL, and physical replicas remain read-only. Sharding places each slice on an independent primary so write hardware scales out.',
    },
    {
      q: 'When splitting <code>accounts</code>, <code>transactions</code>, and <code>ledger_entries</code> across four shards, which choice keeps normal checkouts fast and single-shard ACID?',
      options: [
        'Shard each table by created_at day so queries prune older historical shards automatically',
        'Shard accounts by country, transactions by created_at, and ledger_entries by random UUID',
        'Shard all three tables by merchant_id so one merchant’s rows live together on one node',
        'Shard by payment status so pending checkouts stay isolated from settled rows on Shard 4',
      ],
      answer: 2,
      why: 'Using high-cardinality <code>merchant_id</code> across all three tables co-locates one merchant’s rows on a single shard, avoiding cross-shard locks and joins. Timestamp or mismatched keys create hotspots or slow distributed joins.',
    },
    {
      q: 'Meridian Pay hashes <code>merchant_id % 4</code>, yet on Black Friday Shard 2 hits 98% CPU while Shards 1, 3, and 4 sit at 10% because Merchant <code>A</code> drives 70% of traffic. What fixes this celebrity hot shard cleanly?',
      options: [
        'Switch the router to a lookup directory and move Merchant A onto its own dedicated shard',
        'Raise max_wal_senders on Shard 2 so its streaming read replicas absorb excess checkout writes',
        'Change the routing formula from hash(merchant_id) % 4 to hash(merchant_id) % 8 on the proxy',
        'Increase shared_buffers on Shard 2 to 100% of host RAM so writes bypass the write-ahead log',
      ],
      answer: 0,
      why: 'Hashing maps every row for Merchant <code>A</code> to the same bucket regardless of modulo count, and read replicas cannot accept writes. A lookup directory lets the router isolate whale Merchant <code>A</code> onto dedicated hardware.',
    },
    {
      q: 'Fraud API queries <code>SELECT * FROM transactions WHERE tx_ref = \'TX-9\'</code> without passing <code>merchant_id</code>. Why does this query get much slower on a sharded cluster?',
      options: [
        'The router forces every shard to run a sequential scan because secondary indexes break when sharded',
        'PostgreSQL blocks queries missing the shard key until logical replication finishes syncing all slots',
        'Sharding disables buffer pools on non-key lookups so every read fetches cold pages straight from disk',
        'The router must scatter-gather across every shard and wait for the slowest shard’s tail latency',
      ],
      answer: 3,
      why: 'Without the shard key, the router cannot tell which shard holds <code>TX-9</code>, so it queries all shards in parallel. Response time is bounded by the slowest shard, and cluster read work multiplies by the shard count.',
    },
    {
      q: 'A 4-shard cluster fills disk and needs to scale out with zero downtime. Why do teams route via virtual buckets and logical-replication backfill instead of changing <code>hash(k) % N</code> in place?',
      options: [
        'PostgreSQL forbids modulo arithmetic in routing proxies once a cluster exceeds four active primaries',
        'Changing % N breaks unmigrated reads mid-copy and remaps most keys; buckets backfill cleanly online',
        'Virtual buckets compress historical WAL records so Shard 1 through 4 never need extra NVMe disks',
        'In-place modulo changes duplicate every primary key automatically until vacuum freezes the new shards',
      ],
      answer: 1,
      why: 'Changing <code>hash(k) % N</code> immediately routes queries to nodes that do not hold the rows yet (and remaps 80% of keys when growing from 4 to 5 shards). Mapping keys to fixed virtual buckets lets the cluster stream migrated buckets via logical replication and swap the directory atomically.',
    },
  ],
  steps: [
    {
      short: 'Write wall',
      chapter: 'setup',
      title: 'One primary hits a write wall even with replicas and partitions',
      body: [
        'Meridian Pay processes 45,000 TPS (illustrative) on one PostgreSQL 17.12 primary. The <code>transactions</code> table uses table partitioning by month, while Reporting reads from a streaming physical replica.',
        'Yet checkout latency climbs as write volume grows. Partitions still share one server’s CPU and disk, and replicas stay read-only, so every write competes for one write-ahead log.',
      ],
      callout: {
        kind: 'insight',
        text: 'Read replicas offload reads and table partitioning speeds lifecycle purges, yet neither adds write capacity past one primary.',
      },
      metrics: { shards: 1, tps: 45000, hotPct: { v: 100, tone: 'bad' }, hops: 1 },
      scene: scene(
        {
          payments: payments({ y: 155, sub: '45k TPS writes' }),
          reporting: reporting({ y: 325, sub: 'offloaded reads' }),
          primary: shard(155, 'Primary DB', {
            x: 350,
            sub: 'CPU + WAL 100%',
            state: 'hot',
            load: 0.99,
          }),
          replica: shard(325, 'Read Replica', {
            x: 350,
            sub: 'r/o · WAL follower',
          }),
          wallPanel: infoPanel('Single-primary ceiling', [
            '! 45,000 TPS (illustrative)',
            '! 1 CPU, 1 NVMe, 1 WAL',
            '# Partitions share host',
            '# Replicas are read-only',
          ], { x: 642, y: 240 }),
        },
        {
          p2p: link('payments', 'primary', { label: 'writes', fromSide: 'r', toSide: 'l', tone: 'red' }),
          r2rep: link('reporting', 'replica', { label: 'SELECT', fromSide: 'r', toSide: 'l', tone: 'violet' }),
          p2rep: link('primary', 'replica', { label: 'WAL', fromSide: 'b', toSide: 't', tone: 'orange' }),
        },
        [
          { path: ['p2p'], kind: 'sql', keys: ['A', 'B', 'C'], bounce: true, back: 'ack', rate: 2.2 },
          { path: ['r2rep'], kind: 'query', bounce: true, back: 'ack', rate: 1.0 },
          { path: ['p2rep'], kind: 'wal', rate: 1.4 },
        ],
      ),
    },
    {
      short: 'Hash shards',
      chapter: 'solution',
      title: 'Split writes horizontally across four independent primaries',
      body: [
        'Splitting a table’s rows horizontally across multiple independent database primaries is <span class="term">sharding</span>.',
        'Each shard runs its own CPU, buffer pool, and WAL. Routing <code>hash(merchant_id) % 4</code> across four shards lifts throughput to 160,000 TPS (illustrative).',
        '<b>Vitess</b> (<code>VTGate</code>, <code>VTTablet</code>, <code>VSchema</code> on MySQL) and <b>Neki</b> (router and sidecar on PostgreSQL) route key ranges instead of modulo math.',
      ],
      callout: {
        kind: 'tip',
        text: 'Unlike partitions inside one server, each shard is an independent primary. Four nodes multiply CPU cores, memory, and WAL throughput.',
      },
      changes: [
        '+ Shard Router (hash(id) % 4)',
        '+ Shards 1–4 cluster',
        '+ Hash routing layout panel',
        '~ Shard count 1 → 4',
        '~ Cluster TPS 45,000 → 160,000',
        '~ Max shard load 100 → 26%',
        '− Primary DB, Read Replica, Reporting, Single-primary ceiling',
      ],
      metrics: { shards: 4, tps: { v: 160000, tone: 'good' }, hotPct: { v: 26, tone: 'good' }, hops: 1 },
      scene: scene(
        {
          payments: payments({ y: 232 }),
          router: router(),
          cluster: cluster(),
          ...fourShards(
            { sub: '25% · keys A, E', load: 0.25 },
            { sub: '26% · keys B, F', load: 0.26 },
            { sub: '25% · key C', load: 0.25 },
            { sub: '24% · key D', load: 0.24 },
          ),
          hashPanel: infoPanel('Hash routing (modulo 4)', [
            '> hash(merchant_id) % 4',
            '+ 4 separate WAL streams',
            '+ ~25% write load each',
            '+ 160k TPS (illustrative)',
          ]),
        },
        {
          p2r: p2r({ label: 'writes' }),
          r2s1: r2s('s1', -15, 0.76, { label: '25%' }),
          r2s2: r2s('s2', -5, 0.61, { label: '26%' }),
          r2s3: r2s('s3', 5, 0.66, { label: '25%' }),
          r2s4: r2s('s4', 15, 0.78, { label: '24%' }),
        },
        [
          { path: ['p2r', 'r2s1'], kind: 'sql', keys: ['A', 'E'], bounce: true, back: 'ack', rate: 1.0 },
          { path: ['p2r', 'r2s2'], kind: 'sql', keys: ['B', 'F'], bounce: true, back: 'ack', rate: 1.0 },
          { path: ['p2r', 'r2s3'], kind: 'sql', keys: ['C'], bounce: true, back: 'ack', rate: 1.0 },
          { path: ['p2r', 'r2s4'], kind: 'sql', keys: ['D'], bounce: true, back: 'ack', rate: 1.0 },
        ],
      ),
    },
    {
      short: 'Shard key',
      chapter: 'technique',
      title: 'Pick a high-cardinality shard key aligned with transactions',
      body: [
        'Every row’s home node is set by its <span class="term">shard key</span>, the column or expression the router uses to select a shard.',
        'Using high-cardinality <code>merchant_id</code> co-locates all of Merchant <code>A</code>’s <code>accounts</code>, <code>transactions</code>, and <code>ledger_entries</code> on Shard 1. Checkouts finish inside one primary as local ACID transactions.',
      ],
      callout: {
        kind: 'tip',
        text: 'Aligning every child table on <code>merchant_id</code> keeps foreign keys, row locks, and checkout joins inside one PostgreSQL instance.',
      },
      changes: [
        '+ Merchant A on Shard 1 panel',
        '~ Shard 1 tagged co-located ACID',
        '− Hash routing (modulo 4) panel',
      ],
      metrics: { shards: 4, tps: { v: 160000, tone: 'good' }, hotPct: { v: 26, tone: 'good' }, hops: 1 },
      scene: scene(
        {
          payments: payments({ y: 232 }),
          router: router({ sub: 'by merchant_id' }),
          cluster: cluster(),
          ...fourShards(
            { sub: 'A, E · local ACID', load: 0.25, tags: [tag('co-located', 'green')] },
            { sub: 'B, F · local ACID', load: 0.26 },
            { sub: 'C · local ACID', load: 0.25 },
            { sub: 'D · local ACID', load: 0.24 },
          ),
          colocPanel: infoPanel('Merchant A on Shard 1', [
            '+ accounts (id = A)',
            '+ transactions (id = A)',
            '+ ledger_entries (id = A)',
            '+ 1 node → local ACID',
          ]),
        },
        {
          p2r: p2r({ label: 'writes' }),
          r2s1: r2s('s1', -15, 0.76, { label: 'key A', tone: 'green' }),
          r2s2: r2s('s2', -5, 0.61, { label: 'key B' }),
          r2s3: r2s('s3', 5, 0.66, { label: 'key C' }),
          r2s4: r2s('s4', 15, 0.78, { label: 'key D' }),
        },
        [
          { path: ['p2r', 'r2s1'], kind: 'sql', keys: ['A'], bounce: true, back: 'ack', rate: 1.4 },
          { path: ['p2r', 'r2s2'], kind: 'sql', keys: ['B'], bounce: true, back: 'ack', rate: 0.9 },
          { path: ['p2r', 'r2s3'], kind: 'sql', keys: ['C'], bounce: true, back: 'ack', rate: 0.9 },
          { path: ['p2r', 'r2s4'], kind: 'sql', keys: ['D'], bounce: true, back: 'ack', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Date trap',
      chapter: 'problem',
      title: 'Sharding by timestamp creates a single-node write hotspot',
      body: [
        'Suppose Meridian Pay switches to range sharding by <code>created_at</code> month, mapping Q1 to Shard 1 through Q4 to Shard 4.',
        'A single overloaded node that absorbs disproportionate traffic while sibling nodes sit nearly idle is a <span class="term">hot shard</span>. Here, Shard 4 absorbs 95% of writes while Shards 1 to 3 sit nearly empty.',
      ],
      callout: {
        kind: 'warn',
        text: 'Monotonic keys like <code>created_at</code> or sequential IDs funnel every new insert onto the latest range, collapsing four nodes to one.',
      },
      changes: [
        '+ Why created_at fails panel',
        '~ Router switched to created_at ranges',
        '~ Shards 1–3 idle; Shard 4 saturated',
        '~ Cluster TPS 160,000 → 46,000',
        '~ Max shard load 26 → 95%',
        '− Merchant A on Shard 1 panel',
      ],
      metrics: { shards: 4, tps: { v: 46000, tone: 'bad' }, hotPct: { v: 95, tone: 'bad' }, hops: 1 },
      scene: scene(
        {
          payments: payments({ y: 232, sub: '46k TPS · hot' }),
          router: router({ sub: 'range(created_at)' }),
          cluster: cluster({ sub: '1 hot' }),
          ...fourShards(
            { sub: 'Q1 · 1% idle', state: 'dim', load: 0.01 },
            { sub: 'Q2 · 2% idle', state: 'dim', load: 0.02 },
            { sub: 'Q3 · 2% idle', state: 'dim', load: 0.02 },
            { sub: 'Q4 (today) · 95%', state: 'hot', load: 0.95, tags: [tag('hot shard', 'red')] },
          ),
          trapPanel: infoPanel('Why created_at fails', [
            '# Q1–Q3 old history: 1–2%',
            '! Q4 (today): 95% writes',
            '! Shard 4 CPU & WAL maxed',
            '# 3 primaries sit unused',
          ]),
        },
        {
          p2r: p2r({ label: 'today' }),
          r2s1: r2s('s1', -15, 0.76, { label: '1%', style: 'off' }),
          r2s2: r2s('s2', -5, 0.61, { label: '2%', style: 'off' }),
          r2s3: r2s('s3', 5, 0.66, { label: '2%', style: 'off' }),
          r2s4: r2s('s4', 15, 0.78, { label: '95%', tone: 'red' }),
        },
        [
          { path: ['p2r', 'r2s4'], kind: 'sql', keys: ['A', 'B', 'C', 'D'], bounce: true, back: 'ack', rate: 2.8 },
        ],
      ),
    },
    {
      short: 'Whale skew',
      chapter: 'problem',
      title: 'One celebrity merchant overloads one shard even with hashing',
      body: [
        'Meridian Pay switches back to hashing <code>merchant_id</code>, yet real-world traffic is skewed. On Black Friday, giant Merchant <code>A</code> sends 70% of all global checkouts.',
        'Every row for <code>A</code> hashes to Shard 2, turning it into a celebrity hot shard at 70% load. Meanwhile, Shards 1, 3, and 4 run lightly at 10% each.',
      ],
      callout: {
        kind: 'tip',
        text: 'Hash functions cannot split one key across nodes. Teams isolate whale tenants onto dedicated shards with a lookup directory.',
      },
      changes: [
        '+ Skew under hash(id) panel',
        '~ Router back on hash(id) % 4',
        '~ Shard 2 saturated by Merchant A (70%)',
        '~ Shards 1, 3, 4 recover to 10%',
        '~ Cluster TPS 46,000 → 64,000',
        '~ Max shard load 95 → 70%',
        '− Why created_at fails panel',
      ],
      metrics: { shards: 4, tps: { v: 64000, tone: 'warn' }, hotPct: { v: 70, tone: 'bad' }, hops: 1 },
      scene: scene(
        {
          payments: payments({ y: 232, sub: '70% from A' }),
          router: router({ sub: 'hash(id) % 4' }),
          cluster: cluster({ sub: 'skewed' }),
          ...fourShards(
            { sub: '10% · key B', load: 0.1 },
            { sub: '70% · whale A', state: 'hot', load: 0.7, tags: [tag('whale A · 70%', 'red')] },
            { sub: '10% · key C', load: 0.1 },
            { sub: '10% · key D', load: 0.1 },
          ),
          skewPanel: infoPanel('Skew under hash(id)', [
            '! Merchant A = 70% load',
            '! All A rows hit Shard 2',
            '# Shards 1,3,4 loaf at 10%',
            '+ Fix: isolate A via map',
          ]),
        },
        {
          p2r: p2r({ label: 'writes' }),
          r2s1: r2s('s1', -15, 0.76, { label: '10%' }),
          r2s2: r2s('s2', -5, 0.61, { label: '70%', tone: 'red' }),
          r2s3: r2s('s3', 5, 0.66, { label: '10%' }),
          r2s4: r2s('s4', 15, 0.78, { label: '10%' }),
        },
        [
          {
            paths: [
              { path: ['p2r', 'r2s2'], weight: 0.7, keys: ['A'] },
              { path: ['p2r', 'r2s1'], weight: 0.1, keys: ['B'] },
              { path: ['p2r', 'r2s3'], weight: 0.1, keys: ['C'] },
              { path: ['p2r', 'r2s4'], weight: 0.1, keys: ['D'] },
            ],
            pick: 'weights',
            kind: 'sql',
            bounce: true,
            back: 'ack',
            rate: 3.0,
          },
        ],
      ),
    },
    {
      short: 'Scatter',
      chapter: 'problem',
      title: 'Queries without the shard key fan out to every shard',
      body: [
        'Fraud API investigates a chargeback with <code>SELECT * FROM transactions WHERE tx_ref = \'TX-9\'</code> without passing <code>merchant_id</code>. Without that key, the router does not know which node owns <code>TX-9</code>.',
        'Broadcasting a query without a shard key to every shard and merging their replies is <span class="term">scatter-gather</span>. Every lookup without the key hits all four shards and waits on the slowest shard’s tail latency.',
      ],
      callout: {
        kind: 'warn',
        text: 'One slow shard stalls the entire response. Maintain global secondary lookup tables or stream CDC feeds to a search store to avoid fan-outs.',
      },
      changes: [
        '+ Fraud API querying by tx_ref',
        '+ Scatter-gather penalty panel',
        '~ Shard 2 cools; Shard 3 hits tail stall',
        '~ Cluster TPS 64,000 → 95,000',
        '~ Max shard load 70 → 35%',
        '~ Cross-shard hops 1 → 4',
        '− Skew under hash(id) panel',
      ],
      metrics: { shards: 4, tps: 95000, hotPct: 35, hops: { v: 4, tone: 'bad' } },
      scene: scene(
        {
          payments: payments({ y: 150, sub: 'normal writes' }),
          fraud: fraud({ y: 315 }),
          router: router({ sub: 'no shard key!' }),
          cluster: cluster({ sub: 'fan-out' }),
          ...fourShards(
            { sub: '20% · 4 ms', load: 0.2 },
            { sub: '25% · 5 ms', load: 0.25 },
            { sub: '35% · 90ms tail', load: 0.35, tags: [tag('slow tail', 'amber')] },
            { sub: '20% · 4 ms', load: 0.2 },
          ),
          scatterPanel: infoPanel('Scatter-gather penalty', [
            "! WHERE tx_ref = 'TX-9'",
            '! Hits all 4 of 4 shards',
            '! Bound by 90 ms tail',
            '# Add shard key or index',
          ]),
        },
        {
          p2r: p2r({ label: 'writes', toShift: -8 }),
          f2r: f2r(),
          r2s1: r2s('s1', -15, 0.72, { label: 'fan-out', tone: 'amber' }),
          r2s2: r2s('s2', -5, 0.56, { label: 'fan-out', tone: 'amber' }),
          r2s3: r2s('s3', 5, 0.64, { label: 'tail', tone: 'red' }),
          r2s4: r2s('s4', 15, 0.74, { label: 'fan-out', tone: 'amber' }),
        },
        [
          { path: ['f2r', 'r2s1'], kind: 'query', bounce: true, back: 'ack', rate: 1.0 },
          { path: ['f2r', 'r2s2'], kind: 'query', bounce: true, back: 'ack', rate: 1.0 },
          { path: ['f2r', 'r2s3'], kind: 'query', bounce: true, back: 'ack', rate: 0.5 },
          { path: ['f2r', 'r2s4'], kind: 'query', bounce: true, back: 'ack', rate: 1.0 },
          { path: ['p2r', 'r2s2'], kind: 'sql', keys: ['B'], bounce: true, back: 'ack', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Cross joins',
      chapter: 'problem',
      title: 'Cross-shard joins and global constraints defeat local ACID',
      body: [
        'Reporting joins <code>transactions</code> (sharded by <code>merchant_id</code>) with <code>customers</code> (sharded by <code>customer_id</code>), or enforces a global <code>UNIQUE (email)</code> constraint across shards. Matching rows live on different machines.',
        'The router must shuffle rows across nodes and coordinate distributed checks (8 cross-shard hops here). That sacrifices single-node ACID speed and exposes queries to partial network failures.',
      ],
      callout: {
        kind: 'insight',
        text: 'Replicate small reference tables (currencies, fee rules) to every shard, and scope idempotency keys by <code>merchant_id</code> to keep uniqueness local.',
      },
      changes: [
        '+ Reporting joining mismatched keys',
        '+ Cross-shard SQL limits panel',
        '~ Router shuffling rows across shards',
        '~ Cluster TPS 95,000 → 58,000',
        '~ Cross-shard hops 4 → 8',
        '− Fraud API, Scatter-gather penalty panel',
      ],
      metrics: { shards: 4, tps: { v: 58000, tone: 'bad' }, hotPct: 35, hops: { v: 8, tone: 'bad' } },
      scene: scene(
        {
          payments: payments({ y: 150, sub: 'contended' }),
          reporting: reporting({ y: 315, sub: 'JOIN + UNIQUE' }),
          router: router({ sub: 'shuffle + merge', tags: [tag('no local ACID', 'red')] }),
          cluster: cluster({ sub: '8 hops' }),
          ...fourShards(
            { sub: 'txns A · 35%', load: 0.35 },
            { sub: 'cust X · 30%', load: 0.3 },
            { sub: 'txns C · 20%', load: 0.2 },
            { sub: 'cust Y · 15%', load: 0.15 },
          ),
          joinPanel: infoPanel('Cross-shard SQL limits', [
            '! JOIN on different keys',
            '! Global UNIQUE hits 4',
            '! 8 network hops total',
            '# Replicate ref tables',
          ]),
        },
        {
          p2r: p2r({ label: 'writes', toShift: -8 }),
          rep2r: rep2r(),
          r2s1: r2s('s1', -15, 0.76, { label: 'shuffle', heads: 'both', tone: 'amber' }),
          r2s2: r2s('s2', -5, 0.61, { label: 'shuffle', heads: 'both', tone: 'amber' }),
          r2s3: r2s('s3', 5, 0.66, { label: 'shuffle', heads: 'both', tone: 'amber' }),
          r2s4: r2s('s4', 15, 0.78, { label: 'shuffle', heads: 'both', tone: 'amber' }),
        },
        [
          { path: ['rep2r', 'r2s1'], kind: 'query', bounce: true, back: 'ack', rate: 1.1 },
          { path: ['rep2r', 'r2s2'], kind: 'query', bounce: true, back: 'ack', rate: 1.1 },
          { path: ['rep2r', 'r2s3'], kind: 'query', bounce: true, back: 'ack', rate: 1.1 },
          { path: ['rep2r', 'r2s4'], kind: 'query', bounce: true, back: 'ack', rate: 1.1 },
        ],
      ),
    },
    {
      short: 'Directory',
      chapter: 'technique',
      title: 'A lookup directory isolates whale tenants onto dedicated shards',
      body: [
        'Hash routing computes shard placement in memory with zero lookup hops, yet cannot move one hot merchant alone. A lookup directory stores an explicit <code>merchant_id → shard_id</code> map instead.',
        'Meridian Pay moves whale Merchant <code>A</code> onto dedicated Shard 1 while <code>B–F</code> share Shards 2 to 4. The router caches the map in RAM, trading directory availability and cache invalidation for surgical placement.',
      ],
      callout: {
        kind: 'tip',
        text: 'Teams hash keys into virtual buckets (or Vitess keyspace ranges) so maps fit in RAM. Lookup Vindexes also route secondary keys like <code>tx_ref</code> without scatter-gather.',
      },
      changes: [
        '+ Directory Map (merchant → shard)',
        '+ Hash vs directory panel',
        '~ Router reads cached directory',
        '~ Shard 1 isolated for whale A (30%)',
        '~ Cluster TPS 58,000 → 145,000',
        '~ Max shard load 35 → 30%',
        '~ Cross-shard hops 8 → 1',
        '− Reporting, Cross-shard SQL limits panel',
      ],
      metrics: { shards: 4, tps: { v: 145000, tone: 'good' }, hotPct: { v: 30, tone: 'good' }, hops: { v: 1, tone: 'good' } },
      scene: scene(
        {
          payments: payments({ y: 232, sub: '145k TPS' }),
          router: router({ sub: 'cached map' }),
          directory: directory(),
          cluster: cluster({ sub: 'isolated' }),
          ...fourShards(
            { sub: 'whale A only · 30%', load: 0.3, tags: [tag('isolated A', 'green')] },
            { sub: 'B, E · 24%', load: 0.24 },
            { sub: 'C · 23%', load: 0.23 },
            { sub: 'D, F · 23%', load: 0.23 },
          ),
          dirPanel: infoPanel('Hash vs directory', [
            '+ Hash: 0 lookup hops',
            '+ Map: isolate whale A',
            '! Directory needs HA',
            '! Invalidate stale cache',
          ]),
        },
        {
          p2r: p2r({ label: 'writes' }),
          r2d: r2d(),
          r2s1: r2s('s1', -15, 0.76, { label: 'A → S1', tone: 'green' }),
          r2s2: r2s('s2', -5, 0.61, { label: 'B, E' }),
          r2s3: r2s('s3', 5, 0.66, { label: 'C' }),
          r2s4: r2s('s4', 15, 0.78, { label: 'D, F' }),
        },
        [
          { path: ['p2r', 'r2s1'], kind: 'sql', keys: ['A'], bounce: true, back: 'ack', rate: 1.5 },
          { path: ['p2r', 'r2s2'], kind: 'sql', keys: ['B'], bounce: true, back: 'ack', rate: 0.8 },
          { path: ['p2r', 'r2s3'], kind: 'sql', keys: ['C'], bounce: true, back: 'ack', rate: 0.8 },
          { path: ['p2r', 'r2s4'], kind: 'sql', keys: ['D'], bounce: true, back: 'ack', rate: 0.8 },
          { path: ['r2d'], kind: 'meta', bounce: true, back: 'ack', rate: 0.5 },
        ],
      ),
    },
    {
      short: 'Resharding',
      chapter: 'tradeoff',
      title: 'Resharding moves virtual buckets online via logical replication',
      body: [
        'Growing a cluster with static <code>hash(k) % N</code> remaps most keys on uneven steps (80% on 4 → 5) and cannot cut over gradually. Moving key ranges or virtual buckets across nodes to rebalance storage and writes is <span class="term">resharding</span>.',
        'Online resharding splits virtual buckets toward Shards 5 to 8 using <code>wal_level = logical</code>. Once <code>pg_stat_replication</code> shows zero byte lag, the router swaps its directory atomically.',
        'Vitess automates this over MySQL binlogs via <code>VReplication</code> (<code>MoveTables</code> and <code>Reshard</code>), while Neki’s <code>Replicator</code> runs the same online cutover over PostgreSQL logical replication.',
      ],
      callout: {
        kind: 'warn',
        text: 'Virtual buckets let you add any shard count (not just powers of two) and backfill one bucket at a time online via logical replication.',
      },
      changes: [
        '+ Shards 5–8 (logical backfill targets)',
        '~ Directory Map updates buckets 0–1023',
        '~ Shard count 4 → 8',
        '~ Cluster TPS 145,000 → 290,000',
        '~ Max shard load 30 → 15%',
        '− Hash vs directory panel',
      ],
      metrics: { shards: 8, tps: { v: 290000, tone: 'good' }, hotPct: { v: 15, tone: 'good' }, hops: 1 },
      scene: scene(
        {
          payments: payments({ y: 232, sub: '290k TPS live' }),
          router: router({ sub: 'atomic swap' }),
          directory: directory({ sub: '0–1023 → 1..8' }),
          cluster: cluster({ label: 'Shards 1–4', sub: 'logical' }),
          ...fourShards(
            { sub: '0–127 · 15%', load: 0.15 },
            { sub: '256–383 · 13%', load: 0.13 },
            { sub: '512–639 · 12%', load: 0.12 },
            { sub: '768–895 · 12%', load: 0.12 },
          ),
          newCluster: newCluster(),
          s5: shard(84, 'Shard 5', { x: 712, sub: '128–255 · 12%', load: 0.12 }),
          s6: shard(190, 'Shard 6', { x: 712, sub: '384–511 · 12%', load: 0.12 }),
          s7: shard(296, 'Shard 7', { x: 712, sub: '640–767 · 12%', load: 0.12 }),
          s8: shard(402, 'Shard 8', { x: 712, sub: '896–1023 · 12%', load: 0.12 }),
        },
        {
          p2r: p2r({ label: 'writes' }),
          r2d: r2d({ label: 'swap' }),
          r2s1: r2s('s1', -15, 0.76, { label: '27%' }),
          r2s2: r2s('s2', -5, 0.61, { label: '25%' }),
          r2s3: r2s('s3', 5, 0.66, { label: '24%' }),
          r2s4: r2s('s4', 15, 0.82, { label: '24%', mid: 0.32 }),
          b1: backfillLink('s1', 's5'),
          b2: backfillLink('s2', 's6'),
          b3: backfillLink('s3', 's7'),
          b4: backfillLink('s4', 's8'),
        },
        [
          { path: ['p2r', 'r2s1'], kind: 'sql', keys: ['A'], bounce: true, back: 'ack', rate: 1.0 },
          { path: ['p2r', 'r2s2'], kind: 'sql', keys: ['B'], bounce: true, back: 'ack', rate: 0.9 },
          { path: ['b1'], kind: 'repl', keys: ['E'], rate: 1.2 },
          { path: ['b2'], kind: 'repl', keys: ['F'], rate: 1.2 },
          { path: ['b3'], kind: 'repl', keys: ['C'], rate: 1.2 },
          { path: ['b4'], kind: 'repl', keys: ['D'], rate: 1.2 },
          { path: ['r2d'], kind: 'meta', bounce: true, back: 'ack', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'When to shard',
      chapter: 'tradeoff',
      title: 'Exhaust vertical scaling, replicas, caching, and partitioning first',
      body: [
        'Sharding multiplies operational overhead across eight primaries: cross-shard transactions, PITR backups, connection pools, and schema migrations must now coordinate across independent hosts.',
        'Exhaust simpler levers on one primary before splitting horizontally: tune indexes, scale CPU and NVMe vertically, and add caching. Read replicas and table partitioning carry most teams far further than premature sharding.',
        'Even platforms built for online resharding like Neki let you start on one unsharded primary and split ranges only when metrics demand it.',
      ],
      callout: {
        kind: 'insight',
        text: 'One well-tuned NVMe primary serves tens of thousands of TPS. Shard only when single-node <b>write throughput</b> or <b>storage capacity</b> hits a hard physical wall.',
      },
      changes: [
        '+ Scale in order panel',
        '~ 8 Shards balanced after cutover',
        '~ Max shard load 15 → 13%',
        '− Directory Map, Shards 5–8',
      ],
      metrics: { shards: 8, tps: { v: 290000, tone: 'good' }, hotPct: { v: 13, tone: 'good' }, hops: 1 },
      scene: step10Scene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Horizontal sharding: what it buys and what it costs',
      body: [
        '<ul class="takeaways">' +
          '<li><b>Sharding scales writes:</b> independent primaries multiply CPU, RAM, and WAL bandwidth past one host.</li>' +
          '<li><b>Pick the shard key wisely:</b> <code>merchant_id</code> preserves local ACID; timestamps create hot shards.</li>' +
          '<li><b>Handle skew and fan-outs:</b> directory maps isolate whales, while missing keys trigger scatter-gather latency.</li>' +
          '<li><b>Keep SQL shard-local:</b> cross-shard joins and global constraints add hops and break single-node ACID.</li>' +
          '<li><b>Reshard online, shard late:</b> Vitess (<code>VReplication</code>) and Neki (<code>Replicator</code>) split buckets or ranges online via binlog or logical replication after exhausting simpler scaling.</li>' +
          '</ul>',
      ],
      callout: {
        kind: 'next',
        text: 'Next up: <b>CAP, PACELC &amp; Consistency Models</b>. What happens to distributed databases when the network splits two data centers apart.',
      },
      metrics: { shards: 8, tps: { v: 290000, tone: 'good' }, hotPct: { v: 13, tone: 'good' }, hops: 1 },
      scene: step10Scene,
    },
  ],
};
