import { box, log, zone, panel, link, tag, mark, scene } from '../../../engine/kit.js';

// Shared Meridian Pay cast (icons & tones fixed per notes/databases/plan.md).
const payments = (o = {}) =>
  box(74, 116, 'Payment API', { icon: 'card', tone: 'orange', sub: 'OLTP writes', ...o });

const primaryZone = (o = {}) =>
  zone(298, 196, 214, 314, 'Primary', { tone: 'violet', sub: 'PG 17.12', ...o });

const primary = (o = {}) =>
  box(298, 116, 'Primary DB', { icon: 'db', tone: 'violet', sub: 'r/w · WAL writer', ...o });

const wal = (from, to, keys, o = {}) =>
  log(298, 266, 'pg_wal', {
    labelAt: 'top',
    slots: 5,
    from,
    to,
    keys,
    tone: 'orange',
    ...o,
  });

const standby1 = (y = 116, o = {}) =>
  box(532, y, 'Standby 1', { icon: 'db', tone: 'violet', sub: 'PG 17.12 · r/o', ...o });

const standby2 = (y = 256, o = {}) =>
  box(532, y, 'Standby 2', { icon: 'db', tone: 'violet', sub: 'PG 17.12 · r/o', ...o });

const pg18 = (y = 212, o = {}) =>
  box(532, y, 'PG 18 Target', { icon: 'db', tone: 'violet', sub: 'major upgrade', ...o });

const analytics = (y = 356, o = {}) =>
  box(532, y, 'Analytics CDC', { icon: 'chart', tone: 'violet', sub: 'payouts → OLAP', ...o });

const reporting = (x = 724, y = 116, o = {}) =>
  box(x, y, 'Reporting BI', { icon: 'chart', tone: 'violet', sub: 'heavy queries', ...o });

// Common links (column-to-column routing without crossing nodes or top labels).
const p2p = (o = {}) =>
  link('payments', 'primary', { label: 'COMMIT', fromSide: 'r', toSide: 'l', ...o });

const r2p = (o = {}) =>
  link('reporting', 'primary', { label: 'SELECT', fromSide: 'r', toSide: 'l', toShift: 14, mid: 0.28, labelAt: 0.45, tone: 'violet', ...o });

const p2w = (o = {}) =>
  link('primary', 'wal', {
    label: 'WAL',
    fromSide: 'b',
    fromShift: 36,
    toSide: 't',
    toShift: 36,
    labelAt: 0.48,
    ...o,
  });

const w2s1 = (o = {}) =>
  link('wal', 'standby1', {
    label: 'WAL',
    fromSide: 'r',
    toSide: 'l',
    toShift: 10,
    mid: 0.66,
    labelAt: 0.65,
    tone: 'orange',
    ...o,
  });

const w2s2 = (o = {}) =>
  link('wal', 'standby2', {
    label: 'WAL',
    fromSide: 'r',
    toSide: 'l',
    fromShift: 8,
    toShift: 18,
    mid: 0.68,
    labelAt: 0.72,
    tone: 'teal',
    ...o,
  });

const w2pg18 = (o = {}) =>
  link('wal', 'pg18', {
    label: 'payouts',
    fromSide: 'r',
    toSide: 'l',
    mid: 0.66,
    labelAt: 0.60,
    tone: 'blue',
    ...o,
  });

const w2cdc = (o = {}) =>
  link('wal', 'analytics', {
    label: 'CDC',
    fromSide: 'r',
    toSide: 'l',
    fromShift: 8,
    mid: 0.62,
    labelAt: 0.66,
    tone: 'blue',
    ...o,
  });

const s12r = (o = {}) =>
  link('standby1', 'reporting', { label: 'SELECT', fromSide: 'r', toSide: 'l', tone: 'violet', ...o });

const recapScene = scene(
  {
    payments: payments({ sub: '8 ms · 0 RPO', tags: [tag('HA protected', 'green')] }),
    primaryZone: primaryZone({ sub: 'wal_level = logical' }),
    primary: primary({ sub: 'ANY 1 (sby1, sby2)', load: 0.36 }),
    wal: wal(108, 113, 'IJKLM', { marks: [mark(113, 'capped', 'green', 'bottom')] }),
    standby1: standby1(92, { sub: 'physical · r/o', tags: [tag('sync HA', 'green')] }),
    reporting: reporting(724, 92, { sub: 'BI offloaded' }),
    pg18: pg18(212, { sub: 'logical · r/w', tags: [tag('zero-downtime', 'blue')] }),
    analytics: analytics(356, { sub: 'CDC healthy', tags: [tag('slot active', 'green')] }),
    summaryPanel: panel(222, 434, 'Healthy hybrid topology', [
      '+ Physical: ANY 1 (sby1, sby2) → 0 RPO',
      '+ Logical: PG 18 upgrade + payouts CDC',
      '+ max_slot_wal_keep_size caps pg_wal',
    ]),
  },
  {
    p2p: p2p({ label: '8 ms' }),
    p2w: p2w(),
    w2s1: w2s1({ label: 'WAL+ACK', tone: 'green', heads: 'both', fromShift: -6 }),
    w2pg18: w2pg18(),
    w2cdc: w2cdc({ label: 'rows' }),
    s12r: s12r(),
  },
  [
    { path: ['p2p', 'p2w', 'w2s1'], kind: 'wal', keys: ['M'], bounce: true, back: 'ack', rate: 1.0 },
    { path: ['w2pg18'], kind: 'record', keys: ['L', 'M'], rate: 0.9 },
    { path: ['w2cdc'], kind: 'record', keys: ['M'], rate: 0.9 },
    { path: ['-s12r'], kind: 'sql', bounce: true, back: 'ack', rate: 0.8 },
  ],
);

export default {
  id: 'replication-internals',
  title: 'Physical & Logical Replication',
  summary: 'Stream WAL bytes to read replicas, trade commit latency for zero RPO, and decode row changes logically.',
  minutes: 10,
  level: 'intermediate',
  metrics: [
    { key: 'writeMs', label: 'Write RTT', unit: 'ms', better: 'lower' },
    { key: 'lagMs', label: 'Replica lag', unit: 'ms', better: 'lower' },
    { key: 'replicas', label: 'Replicas' },
    { key: 'rpo', label: 'RPO', unit: 's', better: 'lower' },
  ],
  legend: [
    ['sql', 'SQL query / write'],
    ['wal', 'WAL bytes'],
    ['record', 'row change (CDC)'],
    ['ack', 'COMMIT / ACK'],
    ['fail', 'lost / blocked'],
  ],
  goals: [
    { text: 'How physical streaming replication offloads reads and tracks lag via pg_stat_replication', step: 2 },
    { text: 'Why async streaming risks losing recent commits when a primary crashes', step: 3 },
    { text: 'How synchronous_commit levels balance commit latency, zero RPO, and read visibility', step: 5 },
    { text: 'Why a single synchronous standby stalls writes unless paired with extra standbys', step: 6 },
    { text: 'When logical replication unlocks major upgrades and per-table CDC pipelines', step: 8 },
    { text: 'How an orphaned replication slot fills pg_wal unless capped by max_slot_wal_keep_size', step: 9 },
  ],
  quiz: [
    {
      q: 'Meridian Pay sets <code>synchronous_standby_names = \'sby1\'</code> and keeps <code>synchronous_commit = on</code> (the default). A payout commits on the primary, yet milliseconds later Reporting BI queries Standby 1 and briefly misses that row. Why?',
      options: [
        'synchronous_commit = on waits for Standby 1 to fsync the WAL record to disk, not replay it into readable pages',
        'synchronous_commit = on ships WAL records asynchronously on a background timer once every few seconds',
        'Standby 1 drops newly committed WAL records whenever Reporting BI holds an active read snapshot',
        'Physical streaming replication copies only index pages and defers heap tuples until the next checkpoint',
      ],
      answer: 0,
      why: 'With <code>synchronous_commit = on</code>, the primary returns <code>COMMIT</code> as soon as Standby 1 flushes WAL bytes to disk (zero RPO), before replay updates heap pages. Only <code>remote_apply</code> waits until Standby 1 finishes replaying WAL into query-visible pages.',
    },
    {
      q: 'Meridian Pay configures one standby with <code>synchronous_standby_names = \'sby1\'</code> and <code>synchronous_commit = on</code>. When <code>sby1</code> loses power, Payment API checkouts freeze even though the primary is healthy. What happened and how do you prevent it?',
      options: [
        'The primary refuses writes because physical standbys automatically lock all tables during recovery; disable hot_standby',
        'The primary waits forever for sby1’s WAL ACK; run two or more standbys with ANY 1 (sby1, sby2) so a survivor can ACK',
        'The primary’s pg_wal directory fills immediately because WAL cannot flush locally without a standby; raise max_wal_senders',
        'The primary automatically switches itself into read-only mode to avoid split-brain; set wal_level = minimal',
      ],
      answer: 1,
      why: 'When <code>synchronous_standby_names</code> lists a single standby, every commit blocks waiting for that one node. Running two or more standbys with <code>ANY 1 (sby1, sby2)</code> or <code>FIRST 1 (sby1, sby2)</code> lets any healthy survivor acknowledge writes.',
    },
    {
      q: 'Meridian Pay wants to upgrade from PostgreSQL 17.12 to PostgreSQL 18 with near-zero downtime and stream only the <code>payouts</code> table to an analytics warehouse. Why must they use logical replication instead of physical streaming?',
      options: [
        'Physical replication supports only asynchronous delivery and cannot achieve zero RPO during an upgrade cutover',
        'Physical replication shuts down reads on the standby whenever a logical table filter is active in config',
        'Physical WAL streams raw page bytes tied to one major version and copies the whole cluster rather than single tables',
        'Logical replication automatically converts every ALTER TABLE DDL migration across versions without extra operator steps',
      ],
      answer: 2,
      why: 'Physical WAL records store raw disk-page offsets, so both nodes must match major versions and replicate every database together. Setting <code>wal_level = logical</code> decodes table-level row changes for cross-version upgrades and selective CDC pipelines.',
    },
    {
      q: 'An Analytics CDC worker consuming <code>pg_logical_slot_get_changes</code> crashes on Friday afternoon. By Sunday morning, the primary database halts all writes with a full disk even though table rows barely grew. Why did this happen, and which setting guards against it?',
      options: [
        'Checkpoints pause whenever max_wal_senders reaches 10; lower max_replication_slots to 1 to force WAL deletion',
        'Logical decoding duplicates every heap table inside pg_wal; set synchronous_commit = local to clear old WAL segments',
        'The standby stopped acknowledging reads and blocked autovacuum; lower hot_standby_feedback to reclaim WAL space',
        'The inactive replication slot pinned pg_wal forever at its last position; set max_slot_wal_keep_size to cap WAL retention',
      ],
      answer: 3,
      why: 'An orphaned row in <code>pg_replication_slots</code> prevents the primary from recycling WAL segments the dead consumer never read. Because <code>max_slot_wal_keep_size</code> defaults to <code>-1</code> (unlimited), setting a finite cap prevents one dead consumer from filling <code>pg_wal</code>.',
    },
    {
      q: 'During a payout spike, an engineer wants to measure exactly how many WAL bytes have been sent by the primary to Standby 1 but not yet replayed into readable pages. Which query on the primary gives that exact byte lag?',
      options: [
        'Compare sent_lsn and replay_lsn in pg_stat_replication using pg_wal_lsn_diff(sent_lsn, replay_lsn)',
        'Query pg_replication_slots on the standby using pg_basebackup to count unapplied 16 MiB checkpoint files',
        'Call pg_logical_slot_get_changes on the primary to count pending raw disk page offsets across all tables',
        'Check max_wal_senders minus max_replication_slots in pg_settings to compute queued bytes in megabytes',
      ],
      answer: 0,
      why: 'On the primary, <code>pg_stat_replication</code> exposes each connected standby’s <code>sent_lsn</code>, <code>write_lsn</code>, <code>flush_lsn</code>, and <code>replay_lsn</code>. Passing two LSNs to <code>pg_wal_lsn_diff</code> gives the exact byte lag between sent and replayed WAL.',
    },
  ],
  steps: [
    {
      short: 'Read load',
      chapter: 'setup',
      title: 'One primary serves checkouts and heavy reporting',
      body: [
        'Meridian Pay runs on a single PostgreSQL 17.12 primary. Every live checkout from Payment API appends to the write-ahead log and updates heap pages.',
        'At the same time, Reporting BI runs large merchant summaries on that same server. In this example, reporting scans saturate CPU and push checkout Write RTT to 18 ms.',
      ],
      callout: {
        kind: 'insight',
        text: 'Adding indexes speeds point lookups, yet one machine still shares CPU, buffer memory, and disk bandwidth across checkouts and scans.',
      },
      metrics: { writeMs: { v: 18, tone: 'bad' }, lagMs: null, replicas: 0, rpo: null },
      scene: scene(
        {
          payments: payments(),
          reporting: reporting(74, 274, { sub: 'heavy BI scans', tags: [tag('CPU hog', 'amber')] }),
          primaryZone: primaryZone({ sub: 'PG 17.12 · 1 node' }),
          primary: primary({ sub: 'CPU 98% · saturated', state: 'hot', load: 0.98 }),
          wal: wal(100, 104, 'ABCD', { marks: [mark(104, 'LSN 104', 'slate', 'bottom')] }),
          loadPanel: panel(400, 434, 'Single-node bottleneck', [
            '> Payment API: 18 ms Write RTT (illustrative)',
            '! Reporting BI: 98% CPU scanning heap pages',
            '# One server shares I/O across OLTP and BI',
          ]),
        },
        { p2p: p2p({ label: '18 ms', tone: 'red' }), r2p: r2p(), p2w: p2w() },
        [
          { path: ['p2p'], kind: 'sql', keys: ['A', 'B', 'C'], bounce: true, back: 'ack', rate: 1.1 },
          { path: ['r2p'], kind: 'sql', bounce: true, back: 'ack', rate: 2.2 },
          { path: ['p2w'], kind: 'wal', keys: ['D'], rate: 1.0 },
        ],
      ),
    },
    {
      short: 'Physical WAL',
      chapter: 'solution',
      title: 'Stream raw WAL bytes to a physical read replica',
      body: [
        'In PostgreSQL, <span class="term">physical replication</span> copies the entire cluster byte-for-byte to standbys using raw WAL blocks. Meridian Pay bootstraps Standby 1 with <code>pg_basebackup -R</code> using default <code>wal_level = replica</code> and <code>max_wal_senders = 10</code>.',
        'With <span class="term">streaming replication</span>, the primary ships continuous <code>pg_wal</code> bytes over the network as records are written. Reporting BI moves to Standby 1, cutting Write RTT to 2 ms with 20 ms lag and 0.02 s RPO (illustrative).',
      ],
      callout: {
        kind: 'tip',
        text: '<code>pg_basebackup -R</code> writes <code>primary_conninfo</code> so Standby 1 connects cleanly. On the primary, query <code>pg_stat_replication</code> with <code>pg_wal_lsn_diff</code> to measure exact byte lag between sent and replayed LSNs.',
      },
      changes: [
        '+ Standby 1 bootstrapped via pg_basebackup -R',
        '+ Physical streaming setup panel',
        '~ Reporting BI offloaded to Standby 1',
        '~ Write RTT 18 → 2 ms',
        '~ Replicas 0 → 1 (20 ms lag, 0.02 s RPO)',
        '− Single-node bottleneck panel',
      ],
      metrics: { writeMs: 2, lagMs: 20, replicas: 1, rpo: 0.02 },
      scene: scene(
        {
          payments: payments({ sub: '2 ms ACK' }),
          primaryZone: primaryZone({ sub: 'wal_level = replica' }),
          primary: primary({ sub: 'CPU 32% · r/w', load: 0.32 }),
          wal: wal(100, 105, 'ABCDE', { marks: [mark(105, 'sent 105', 'orange', 'bottom')] }),
          standby1: standby1(116, { tags: [tag('async stream', 'teal')] }),
          reporting: reporting(724, 116, { sub: 'BI offloaded', tags: [tag('off primary', 'green')] }),
          setupPanel: panel(400, 434, 'Physical streaming setup', [
            '> pg_basebackup -R (init standby)',
            '  wal_level = replica (default)',
            '  max_wal_senders = 10 (default)',
            '+ pg_stat_replication: streaming',
          ]),
        },
        { p2p: p2p({ label: '2 ms' }), p2w: p2w(), w2s1: w2s1({ label: 'stream' }), s12r: s12r() },
        [
          { path: ['p2p'], kind: 'sql', keys: ['A', 'B', 'C'], bounce: true, back: 'ack', rate: 1.4 },
          { path: ['p2w', 'w2s1'], kind: 'wal', keys: ['D', 'E'], rate: 1.2 },
          { path: ['-s12r'], kind: 'sql', bounce: true, back: 'ack', rate: 1.0 },
        ],
      ),
    },
    {
      short: 'Async risk',
      chapter: 'problem',
      title: 'Async streaming drops recent commits when primary dies',
      body: [
        'By default, PostgreSQL runs asynchronous streaming (<code>sync_state = async</code> in <code>pg_stat_replication</code>). Payment API receives <code>COMMIT</code> in 2 ms as soon as primary <code>pg_wal</code> flushes.',
        'During a payout spike, 5 s of WAL sits queued before crossing the network (5,000 ms lag here). If the primary’s disk melts right then, Standby 1 promotes missing those committed payouts (5 s RPO, illustrative).',
      ],
      callout: {
        kind: 'warn',
        text: 'Fast <code>COMMIT</code> replies do not wait for Standby 1 to receive WAL bytes. Async mode favors primary speed over zero data loss.',
      },
      changes: [
        '+ Async window failure panel',
        '~ Primary disk failed during WAL burst',
        '~ Replica lag 20 → 5000 ms (unshipped WAL)',
        '~ RPO 0.02 → 5 s (recent payouts lost)',
        '− Physical streaming setup panel',
      ],
      metrics: { writeMs: 2, lagMs: { v: 5000, tone: 'bad' }, replicas: 1, rpo: { v: 5, tone: 'bad' } },
      scene: scene(
        {
          payments: payments({ sub: 'got 2 ms ACK', tags: [tag('thought safe', 'red')] }),
          primaryZone: primaryZone({ tone: 'red', state: 'down', sub: 'disk failure' }),
          primary: primary({ state: 'down', sub: 'crashed after ACK' }),
          wal: wal(102, 107, 'CDEFG', {
            cells: { 105: 'hot', 106: 'hot' },
            marks: [mark(105, 'at sby1', 'teal', 'bottom'), mark(107, 'lost', 'red', 'bottom')],
          }),
          standby1: standby1(116, { sub: 'at LSN 105', tags: [tag('missing F, G', 'red')] }),
          reporting: reporting(724, 116, { state: 'dim', sub: 'stale snapshot' }),
          lossPanel: panel(400, 434, 'Async window (sync_state = async)', [
            '+ Primary replied COMMIT in 2 ms',
            '! F, G flushed locally, never shipped',
            '! Disk melted → 5 s RPO on failover',
          ]),
        },
        { p2p: p2p({ label: '2 ms ok', style: 'dashed' }), p2w: p2w(), w2s1: w2s1({ label: 'lost', style: 'fail' }), s12r: s12r() },
        [
          { path: ['w2s1'], kind: 'fail', keys: ['F', 'G'], rate: 1.0 },
          { path: ['-s12r'], kind: 'sql', bounce: true, back: 'ack', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'Sync mode',
      chapter: 'solution',
      title: 'Wait for standby WAL confirmation before COMMIT',
      body: [
        'With <span class="term">synchronous replication</span>, the primary waits for a standby to confirm WAL receipt before returning <code>COMMIT</code>. Meridian Pay enables it by adding Standby 1 to <code>synchronous_standby_names</code> (which defaults to empty).',
        'With <code>synchronous_commit</code> at its default <code>on</code>, the primary waits for Standby 1 to flush WAL to disk. Cross-AZ round trips raise Write RTT from 2 to 8 ms (illustrative), cutting RPO to 0 s.',
      ],
      callout: {
        kind: 'insight',
        text: 'In <code>pg_stat_replication</code>, Standby 1 flips from <code>async</code> to <code>sync</code>. Every commit now pays one primary-to-standby network round trip.',
      },
      changes: [
        '+ Synchronous commit config panel',
        '~ Primary recovered with synchronous_standby_names',
        '~ Write RTT 2 → 8 ms (cross-AZ ACK)',
        '~ Replica lag 5000 → 0 ms',
        '~ RPO 5 → 0 s',
        '− Async window failure panel',
      ],
      metrics: { writeMs: 8, lagMs: 0, replicas: 1, rpo: { v: 0, tone: 'good' } },
      scene: scene(
        {
          payments: payments({ sub: 'waits 8 ms', tags: [tag('durable ×2', 'green')] }),
          primaryZone: primaryZone({ sub: 'sync_commit = on' }),
          primary: primary({ sub: 'waits for sby1 ACK', load: 0.35 }),
          wal: wal(103, 108, 'DEFGH', { marks: [mark(108, 'synced ×2', 'green', 'bottom')] }),
          standby1: standby1(116, { sub: 'sby1 · fsynced', tags: [tag('sync · ACK', 'green')] }),
          reporting: reporting(724, 116, { sub: 'BI offloaded' }),
          syncPanel: panel(400, 434, 'Synchronous commit config', [
            "> synchronous_standby_names = 'sby1'",
            '  synchronous_commit = on (default)',
            '+ Primary + sby1 both fsync WAL',
            '+ RPO = 0 s (Write RTT 2 → 8 ms)',
          ]),
        },
        {
          p2p: p2p({ label: '8 ms' }),
          p2w: p2w(),
          w2s1: w2s1({ label: 'WAL+ACK', tone: 'green', heads: 'both' }),
          s12r: s12r(),
        },
        [
          { path: ['p2p', 'p2w', 'w2s1'], kind: 'wal', keys: ['H'], bounce: true, back: 'ack', rate: 1.1 },
          { path: ['-s12r'], kind: 'sql', bounce: true, back: 'ack', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Commit modes',
      chapter: 'technique',
      title: 'Five synchronous_commit levels trade speed for visibility',
      body: [
        'PostgreSQL offers five <code>synchronous_commit</code> levels. Setting <code>off</code> skips local WAL <code>fsync</code>, while <code>local</code> fsyncs only on the primary.',
        '<code>remote_write</code> waits until Standby 1’s OS caches WAL without disk <code>fsync</code>. The default <code>on</code> waits for standby WAL disk <code>fsync</code>, guaranteeing zero RPO.',
        'Setting <code>remote_apply</code> waits until Standby 1 replays WAL into readable heap pages (10 ms here, illustrative).',
      ],
      callout: {
        kind: 'tip',
        text: 'With <code>synchronous_commit = on</code>, WAL is durable on Standby 1’s disk, though queries still lag until replay finishes unless you use <code>remote_apply</code>.',
      },
      changes: [
        '+ Commit modes comparison panel',
        '~ Standby 1 switched to remote_apply',
        '~ Write RTT 8 → 10 ms (waits for replay)',
        '− Synchronous commit config panel',
      ],
      metrics: { writeMs: 10, lagMs: 0, replicas: 1, rpo: { v: 0, tone: 'good' } },
      scene: scene(
        {
          payments: payments({ sub: 'waits 10 ms', tags: [tag('applied sync', 'blue')] }),
          primaryZone: primaryZone({ sub: 'synchronous_commit' }),
          primary: primary({ sub: 'waits for replay', load: 0.36 }),
          wal: wal(104, 109, 'EFGHI', { marks: [mark(109, 'applied', 'green', 'bottom')] }),
          standby1: standby1(116, { sub: 'fsync + replay', tags: [tag('remote_apply', 'blue')] }),
          reporting: reporting(724, 116, { sub: 'sees I at once', tags: [tag('0 ms stale', 'green')] }),
          levelsPanel: panel(400, 434, 'synchronous_commit modes', [
            '  off          no local/remote fsync',
            '  local        primary WAL fsync only',
            '  remote_write standby OS cache only',
            '+ on (default) standby WAL fsync (0 RPO)',
            '> remote_apply replayed to heap pages',
          ]),
        },
        {
          p2p: p2p({ label: '10 ms' }),
          p2w: p2w(),
          w2s1: w2s1({ label: 'applied', tone: 'green', heads: 'both' }),
          s12r: s12r(),
        },
        [
          { path: ['p2p', 'p2w', 'w2s1'], kind: 'wal', keys: ['I'], bounce: true, back: 'ack', rate: 1.0 },
          { path: ['-s12r'], kind: 'sql', bounce: true, back: 'ack', rate: 1.0 },
        ],
      ),
    },
    {
      short: 'Sync stall',
      chapter: 'tradeoff',
      title: 'One synchronous standby turns a replica crash into an outage',
      body: [
        'Meridian Pay sets <code>synchronous_standby_names = \'sby1\'</code> with only one standby. When Standby 1 crashes or loses its network, the primary never receives a WAL ACK.',
        'Every checkout write blocks indefinitely waiting for <code>sby1</code>, halting Payment API while the primary is healthy. Run at least two standbys with <code>FIRST 1 (sby1, sby2)</code> or <code>ANY 1 (sby1, sby2)</code> so one survivor keeps writes moving.',
      ],
      callout: {
        kind: 'warn',
        text: 'One sync standby hurts write availability: a single replica failure freezes all primary writes until the standby returns or config changes.',
      },
      changes: [
        '+ Single-standby stall and HA fix panel',
        '~ Standby 1 crashed (no WAL ACK)',
        '~ Write RTT stalled (writes blocked)',
        '~ Replica lag stalled (standby down)',
        '~ Replicas 1 → 0 healthy',
        '− Commit modes comparison panel',
      ],
      metrics: { writeMs: { v: null, tone: 'bad' }, lagMs: null, replicas: { v: 0, tone: 'bad' }, rpo: { v: 0, tone: 'good' } },
      scene: scene(
        {
          payments: payments({ sub: 'writes hung', tags: [tag('blocked ACK', 'red')] }),
          primaryZone: primaryZone({ tone: 'amber', sub: 'waiting sby1 ACK' }),
          primary: primary({ state: 'hot', sub: 'commits blocked', load: 0.12 }),
          wal: wal(104, 109, 'EFGHI', { marks: [mark(109, 'waiting', 'red', 'bottom')] }),
          standby1: standby1(116, { state: 'down', sub: 'unreachable', tags: [tag('crashed', 'red')] }),
          reporting: reporting(724, 116, { state: 'dim', sub: 'standby down' }),
          stallPanel: panel(400, 434, 'Why 1 sync standby stalls (and fix)', [
            "! synchronous_standby_names = 'sby1'",
            '! sby1 down → COMMIT hangs forever',
            '+ Fix: 2+ standbys with ANY 1 (sby1, sby2)',
            '+ Or FIRST 1 (sby1, sby2) across AZs',
          ]),
        },
        {
          p2p: p2p({ label: 'hung', style: 'fail' }),
          p2w: p2w(),
          w2s1: w2s1({ label: 'no ACK', style: 'fail' }),
          s12r: s12r({ style: 'off' }),
        },
        [
          { path: ['p2p'], kind: 'fail', keys: ['J'], rate: 1.0 },
          { path: ['w2s1'], kind: 'fail', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Physical cap',
      chapter: 'problem',
      title: 'Physical replication cannot cross versions or filter tables',
      body: [
        'Adding Standby 2 with <code>ANY 1 (sby1, sby2)</code> fixes the single-standby stall: writes stay at 8 ms with zero RPO even if one replica drops.',
        'Still, byte-for-byte replication hits hard walls. Standbys must run the exact same major version (17.12) and CPU architecture, and stay read-only via <code>pg_is_in_recovery()</code>. They copy the whole cluster blindly, blocking live PG 18 upgrades or selective analytics feeds.',
      ],
      callout: {
        kind: 'insight',
        text: 'Physical WAL records store raw page offsets, not SQL rows. A newer major version expects different catalog layouts, so byte replay fails.',
      },
      changes: [
        '+ Standby 2 added (ANY 1 HA fixed)',
        '+ Physical replication walls panel',
        '~ Standby 1 recovered',
        '~ Write RTT stalled → 8 ms, Replica lag stalled → 0 ms',
        '~ Replicas 0 → 2',
        '− Single-standby stall and HA fix panel',
      ],
      metrics: { writeMs: 8, lagMs: 0, replicas: 2, rpo: { v: 0, tone: 'good' } },
      scene: scene(
        {
          payments: payments({ sub: '8 ms · HA ok' }),
          primaryZone: primaryZone({ sub: 'PG 17.12 · ANY 1' }),
          primary: primary({ sub: 'ANY 1 (sby1, sby2)', load: 0.34 }),
          wal: wal(105, 110, 'FGHIJ', { marks: [mark(110, 'raw WAL', 'orange', 'bottom')] }),
          standby1: standby1(108, { tags: [tag('PG 17.12 · r/o', 'green')] }),
          standby2: standby2(256, { tags: [tag('PG 17.12 · r/o', 'teal')] }),
          reporting: reporting(724, 108, { sub: 'BI offloaded' }),
          limitsPanel: panel(400, 434, 'Physical replication walls', [
            '! Must match major version & CPU arch',
            '! Whole cluster read-only (no local tables)',
            '! Cannot filter tables or emit row events',
            '+ Fixed HA: ANY 1 (sby1, sby2) stays up',
          ]),
        },
        {
          p2p: p2p({ label: '8 ms' }),
          p2w: p2w(),
          w2s1: w2s1({ label: 'WAL+ACK', tone: 'green', heads: 'both', fromShift: -6 }),
          w2s2: w2s2(),
          s12r: s12r(),
        },
        [
          { path: ['p2p', 'p2w', 'w2s1'], kind: 'wal', keys: ['J'], bounce: true, back: 'ack', rate: 1.0 },
          { path: ['p2w', 'w2s2'], kind: 'wal', keys: ['J'], rate: 1.0 },
          { path: ['-s12r'], kind: 'sql', bounce: true, back: 'ack', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Logical CDC',
      chapter: 'solution',
      title: 'Logical replication decodes WAL into row changes per table',
      body: [
        'With <code>wal_level = logical</code>, <span class="term">logical replication</span> decodes WAL into per-table row changes (<code>INSERT</code>, <code>UPDATE</code>, <code>DELETE</code>) that subscribers apply via SQL. Consumers read streams via <code>pg_logical_slot_get_changes</code> while target tables stay writable.',
        'Meridian Pay streams only <code>payouts</code> to PostgreSQL 18 for zero-downtime major upgrades and feeds analytics pipelines. Note that DDL schema changes are not replicated automatically.',
      ],
      callout: {
        kind: 'tip',
        text: 'Subscribers are normal writable databases: you can replicate selected tables across major versions and maintain extra reporting indexes on the target.',
      },
      changes: [
        '+ PG 18 Target (major upgrade subscriber)',
        '+ Analytics CDC consumer (payouts table)',
        '+ Logical decoding details panel',
        '~ wal_level = logical',
        '~ Replica lag 0 → 4 ms (logical decode)',
        '~ Replicas: Standby 1 + PG 18 Target (plus Analytics CDC)',
        '− Standby 2 and physical walls panel',
      ],
      metrics: { writeMs: 8, lagMs: 4, replicas: 2, rpo: { v: 0, tone: 'good' } },
      scene: scene(
        {
          payments: payments({ sub: '8 ms ACK' }),
          primaryZone: primaryZone({ sub: 'wal_level = logical' }),
          primary: primary({ sub: 'decodes row events', load: 0.38 }),
          wal: wal(106, 111, 'GHIJK', { marks: [mark(111, 'decoded', 'blue', 'bottom')] }),
          standby1: standby1(92, { sub: 'physical · r/o', tags: [tag('sync HA', 'green')] }),
          reporting: reporting(724, 92, { sub: 'BI offloaded' }),
          pg18: pg18(212, { tags: [tag('payouts only', 'blue')] }),
          analytics: analytics(356, { tags: [tag('CDC active', 'blue')] }),
          logicalPanel: panel(222, 434, 'Logical decoding (wal_level = logical)', [
            '> Emits INSERT / UPDATE / DELETE per table',
            '+ Cross-version upgrade (PG 17 → PG 18)',
            '+ pg_logical_slot_get_changes → CDC',
            '! DDL changes do not auto-replicate',
          ]),
        },
        {
          p2p: p2p({ label: '8 ms' }),
          p2w: p2w(),
          w2s1: w2s1({ label: 'WAL+ACK', tone: 'green', heads: 'both', fromShift: -6 }),
          w2pg18: w2pg18(),
          w2cdc: w2cdc(),
          s12r: s12r(),
        },
        [
          { path: ['p2p', 'p2w', 'w2s1'], kind: 'wal', keys: ['K'], bounce: true, back: 'ack', rate: 1.0 },
          { path: ['w2pg18'], kind: 'record', keys: ['J', 'K'], rate: 1.1 },
          { path: ['w2cdc'], kind: 'record', keys: ['K'], rate: 1.1 },
          { path: ['-s12r'], kind: 'sql', bounce: true, back: 'ack', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Orphaned slot',
      chapter: 'problem',
      title: 'An orphaned replication slot retains WAL until disk fills',
      body: [
        'A <span class="term">replication slot</span> is a durable bookmark on the primary tracking how far each standby or logical consumer has read WAL. Tracked in <code>pg_replication_slots</code> (<code>max_replication_slots</code> defaults to <code>10</code>), slots stop the primary from recycling needed WAL.',
        'If Analytics CDC crashes for days, WAL accumulates in <code>pg_wal</code> until the primary disk hits 100% and halts writes. Guard with <code>max_slot_wal_keep_size</code> (defaults to <code>-1</code>, unlimited).',
      ],
      callout: {
        kind: 'warn',
        text: 'Unlike <code>wal_keep_size</code> (a minimum floor defaulting to <code>0</code>), an inactive slot pins WAL without bound. Alert on <code>active = false</code> in <code>pg_replication_slots</code> and set <code>max_slot_wal_keep_size</code>.',
      },
      changes: [
        '+ Guarding pg_wal panel',
        '~ Analytics CDC crashed: slot pinned at 107',
        '~ Primary disk 100% full with retained pg_wal',
        '~ Write RTT halted (writes rejected)',
        '~ Replica lag halted (primary disk full)',
        '− Logical decoding details panel',
      ],
      metrics: { writeMs: { v: null, tone: 'bad' }, lagMs: null, replicas: 2, rpo: { v: 0, tone: 'good' } },
      scene: scene(
        {
          payments: payments({ sub: 'writes blocked', tags: [tag('ENOSPC', 'red')] }),
          primaryZone: primaryZone({ tone: 'red', state: 'down', sub: 'pg_wal 100% full' }),
          primary: primary({ state: 'down', sub: 'disk full · halted', load: 1.0 }),
          wal: wal(107, 112, 'HIJKL', {
            cells: { 107: 'hot', 108: 'hot', 109: 'hot', 110: 'hot', 111: 'hot' },
            marks: [mark(107, 'pinned', 'red', 'bottom'), mark(112, 'full', 'red', 'bottom')],
          }),
          standby1: standby1(92, { sub: 'physical · r/o', tags: [tag('healthy', 'teal')] }),
          reporting: reporting(724, 92, { sub: 'reads still up' }),
          pg18: pg18(212, { sub: 'no new rows' }),
          analytics: analytics(356, { state: 'down', sub: 'crashed 3d ago', tags: [tag('inactive slot', 'red')] }),
          slotPanel: panel(222, 434, 'Guarding pg_wal from dead slots', [
            '> pg_replication_slots: active = false',
            '! max_slot_wal_keep_size = -1 (unlimited)',
            '+ Set cap e.g. 20 GB to drop dead slots',
          ]),
        },
        {
          p2p: p2p({ label: 'halted', style: 'fail' }),
          p2w: p2w({ label: 'full', style: 'fail' }),
          w2s1: w2s1({ label: 'no new WAL', style: 'dashed', tone: 'teal', fromShift: -6 }),
          w2pg18: w2pg18({ style: 'dashed' }),
          w2cdc: w2cdc({ label: 'stalled', style: 'fail' }),
          s12r: s12r(),
        },
        [
          { path: ['p2p'], kind: 'fail', keys: ['L'], rate: 1.0 },
          { path: ['w2cdc'], kind: 'fail', rate: 0.9 },
          { path: ['-s12r'], kind: 'sql', bounce: true, back: 'ack', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Physical and logical replication: what each gives you',
      body: [
        '<ul class="takeaways">' +
          '<li><b>Physical streaming</b> (<code>pg_basebackup</code>, <code>wal_level = replica</code>) ships raw WAL bytes for identical read-only standbys.</li>' +
          '<li><b>Async</b> replies fast with an RPO window; <b>synchronous replication</b> (<code>synchronous_standby_names</code>) gives zero RPO for standby RTT.</li>' +
          '<li><b>synchronous_commit</b> tunes waiting: <code>off</code>, <code>local</code>, <code>remote_write</code>, <code>on</code> (default: standby WAL <code>fsync</code>), and <code>remote_apply</code> (replayed pages).</li>' +
          '<li>One sync standby stalls writes if it crashes; pair 2+ standbys using <code>FIRST 1</code> or <code>ANY 1</code>.</li>' +
          '<li><b>Logical replication</b> (<code>wal_level = logical</code>) streams per-table row changes; cap dead <b>replication slots</b> with <code>max_slot_wal_keep_size</code>.</li>' +
          '</ul>',
      ],
      callout: {
        kind: 'next',
        text: 'Next up: <b>Replication Lag, Consistency &amp; Failover</b>. What breaks when apps read slightly stale replicas and how clusters promote safely without split-brain.',
      },
      changes: [
        '+ Healthy hybrid topology summary panel',
        '~ Analytics CDC recovered and slot capped',
        '~ Primary disk healthy (writes resumed at 8 ms)',
        '~ Replica lag halted → 4 ms',
        '− Guarding pg_wal panel',
      ],
      metrics: { writeMs: 8, lagMs: 4, replicas: 2, rpo: { v: 0, tone: 'good' } },
      scene: recapScene,
    },
  ],
};
