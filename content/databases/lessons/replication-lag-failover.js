import { box, panel, link, tag, scene } from '../../../engine/kit.js';

// Shared Meridian Pay cast (icons & tones fixed per notes/databases/plan.md).
const api = (o = {}) =>
  box(o.x ?? 80, o.y ?? 74, 'Payment API', { icon: 'card', tone: 'orange', sub: 'writes payouts', ...o });
const isolated = (o = {}) =>
  box(o.x ?? 80, o.y ?? 74, 'Isolated App', { icon: 'users', tone: 'slate', sub: 'cached old DNS', ...o });
const reporting = (o = {}) =>
  box(o.x ?? 80, o.y ?? 256, 'Reporting', { icon: 'chart', tone: 'violet', sub: '5-min SELECT', ...o });
const merchant = (o = {}) =>
  box(o.x ?? 80, o.y ?? 348, 'Merchant A', { icon: 'users', tone: 'slate', sub: 'reads dashboard', ...o });

const fence = (o = {}) =>
  box(o.x ?? 290, o.y ?? 74, 'Fence / Lease', { icon: 'lock', tone: 'amber', sub: 'blocks old t1', ...o });
const vacuum = (o = {}) =>
  box(o.x ?? 290, o.y ?? 168, 'Vacuum', { icon: 'gear', tone: 'teal', sub: 'removes dead A0', ...o });
const orchestrator = (o = {}) =>
  box(o.x ?? 290, o.y ?? 168, 'Failover Mgr', { icon: 'controller', tone: 'blue', sub: 'heartbeat check', ...o });
const router = (o = {}) =>
  box(o.x ?? 290, o.y ?? 348, 'Read Router', { icon: 'split', tone: 'blue', sub: 'pools SELECTs', ...o });

const primary = (o = {}) =>
  box(o.x ?? 496, o.y ?? 74, 'Primary', { icon: 'db', tone: 'violet', sub: 'in_recovery = f', ...o });
const standby1 = (o = {}) =>
  box(o.x ?? 496, o.y ?? 256, 'Standby 1', { icon: 'db', tone: 'violet', sub: 'in_recovery = t', ...o });
const standby2 = (o = {}) =>
  box(o.x ?? 708, o.y ?? 256, 'Standby 2', { icon: 'db', tone: 'violet', sub: 'in_recovery = t', ...o });

const infoPanel = (title, lines, o = {}) =>
  panel(o.x ?? 664, o.y ?? 432, title, lines, { w: 252, ...o });

// Common links.
const a2p = (o = {}) =>
  link('api', 'primary', { label: 'INSERT / UPDATE', fromSide: 'r', toSide: 'l', labelAt: 0.25, ...o });
const a2s1 = (o = {}) =>
  link('api', 'standby1', { label: 'writes', fromSide: 'r', toSide: 'l', ...o });
const i2p = (o = {}) =>
  link('isolated', 'primary', { label: 'writes t1 (C)', fromSide: 'r', toSide: 'l', ...o });
const i2f = (o = {}) =>
  link('isolated', 'fence', { label: 'blocked', fromSide: 'r', toSide: 'l', style: 'fail', ...o });
const f2p = (o = {}) =>
  link('fence', 'primary', { label: 'fenced', fromSide: 'r', toSide: 'l', style: 'dashed', tone: 'amber', ...o });
const v2p = (o = {}) =>
  link('vacuum', 'primary', { label: 'VACUUM A0', fromSide: 't', toSide: 'l', toShift: 12, labelAt: 0.65, tone: 'teal', ...o });
const o2s1 = (o = {}) =>
  link('orchestrator', 'standby1', { label: 'pg_promote()', fromSide: 'b', toSide: 'l', toShift: -12, labelAt: 0.65, tone: 'blue', ...o });
const m2r = (o = {}) =>
  link('merchant', 'router', { label: 'SELECT', fromSide: 'r', toSide: 'l', ...o });
const rep2s1 = (o = {}) =>
  link('reporting', 'standby1', { label: '5-min snapshot', fromSide: 'r', toSide: 'l', tone: 'amber', ...o });
const p2s1 = (o = {}) =>
  link('primary', 'standby1', { label: 'WAL stream', fromSide: 'b', toSide: 't', labelAt: 0.72, tone: 'teal', ...o });
const s12p = (o = {}) =>
  link('standby1', 'primary', { fromSide: 't', toSide: 'b', ...o });
const p2s2 = (o = {}) =>
  link('primary', 'standby2', { label: 'WAL stream', fromSide: 'r', toSide: 't', labelAt: 0.42, tone: 'teal', ...o });
const s12s2 = (o = {}) =>
  link('standby1', 'standby2', { label: 't2 WAL', fromSide: 'r', fromShift: -12, toSide: 'l', toShift: -12, tone: 'teal', ...o });
const r2p = (o = {}) =>
  link('router', 'primary', { label: 'post-write read', fromSide: 't', fromShift: -28, toSide: 'l', toShift: 12, labelAt: 0.35, tone: 'green', ...o });
const r2s1 = (o = {}) =>
  link('router', 'standby1', { label: '50% reads', fromSide: 't', fromShift: 22, toSide: 'l', labelAt: 0.65, ...o });
const r2s2 = (o = {}) =>
  link('router', 'standby2', { label: '50% reads', fromSide: 'r', fromShift: 10, toSide: 'l', mid: 0.85, labelAt: 0.35, ...o });

export default {
  id: 'replication-lag-failover',
  title: 'Replication Lag, Consistency & Failover',
  summary: 'Why read replicas serve stale data, cancel long queries, fail over automatically, and risk split-brain.',
  minutes: 11,
  level: 'intermediate',
  metrics: [
    { key: 'stale', label: 'Stale reads', better: 'lower' },
    { key: 'conflicts', label: 'Replay conflicts', better: 'lower' },
    { key: 'rtoS', label: 'Failover time', unit: 's', better: 'lower' },
    { key: 'primaries', label: 'Active primaries' },
  ],
  legend: [
    ['sql', 'SQL write'],
    ['query', 'read query'],
    ['wal', 'WAL stream'],
    ['repl', 'pg_rewind blocks'],
    ['lock', 'snapshot / fence'],
    ['meta', 'vacuum / promote'],
    ['ack', 'response / ack'],
    ['abort', 'cancel / conflict'],
    ['fail', 'failed / blocked'],
  ],
  goals: [
    { text: 'How replication lag breaks read-your-own-writes', step: 2 },
    { text: 'Why bouncing across replicas causes monotonic jumps backward', step: 3 },
    { text: 'How routing and LSN waits restore read consistency', step: 4 },
    { text: 'Why hot standby conflicts trade query cancels for primary bloat', step: 6 },
    { text: 'How automated failover promotes a standby cleanly', step: 8 },
    { text: 'Why split-brain occurs without fencing and how pg_rewind repairs it', step: 10 },
  ],
  quiz: [
    {
      q: 'Merchant A creates a payout on the primary and immediately reloads the dashboard, but sees no payout. Which fix prevents this read-your-own-writes miss without slowing every write cluster-wide?',
      options: [
        'Lower max_standby_streaming_delay to 0 ms so standbys replay every record immediately',
        'Route a user’s post-write reads to the primary or wait for replay LSN catch-up',
        'Enable hot_standby_feedback = on so the primary waits for standbys before committing',
        'Set hot_standby = off on both replicas so reads fall back to pg_stat_replication',
      ],
      answer: 1,
      why: 'Asynchronous standbys lag behind the primary. Routing a user’s reads to the primary briefly after a write, or waiting until the replica reaches <code>pg_current_wal_lsn</code> via <code>pg_wal_lsn_diff</code>, restores <b>read-your-own-writes</b> without global commit latency.',
    },
    {
      q: 'Merchant A sees a newly settled payout on one dashboard refresh, then sees it disappear on the next refresh two seconds later. What causes time to appear to move backward?',
      options: [
        'Autovacuum froze the payout tuple on the primary before it finished replicating',
        'Standby 2 ran pg_rewind mid-query and rolled back its local timeline to zero',
        'The load balancer switched from a caught-up standby to a slower standby behind it',
        'Read Committed isolation hides committed WAL records on odd-numbered transactions',
      ],
      answer: 2,
      why: 'Independent standbys experience different amounts of <b>replication lag</b>. Bouncing across replicas can send the first read to an up-to-date node and the next to a slower node; pinning session affinity to one replica prevents backward jumps.',
    },
    {
      q: 'Meridian Pay enables <code>hot_standby_feedback = on</code> to stop long Reporting queries on Standby 1 from canceling after <code>30 s</code>. What new risk does this setting introduce?',
      options: [
        'Standby 1 stops streaming WAL permanently whenever Reporting opens a cursor',
        'Primary writes must wait for Reporting queries to finish before committing WAL',
        'Reporting reads uncommitted tuples directly from the primary’s dirty buffer pool',
        'The primary cannot vacuum dead tuples still visible to Standby 1, causing bloat',
      ],
      answer: 3,
      why: 'With <code>hot_standby_feedback = on</code>, the standby sends its oldest active snapshot back to the primary so vacuum keeps those tuples intact. Long standby queries then pin the primary’s cleanup horizon and create primary table bloat.',
    },
    {
      q: 'During a network partition, Standby 1 stops receiving heartbeats and promotes via <code>pg_promote</code> while the isolated primary stays reachable to some app servers. What happens?',
      options: [
        'Split-brain: both nodes accept conflicting writes on two timelines, diverging data',
        'Standby 1 automatically blocks writes until the old primary acknowledges timeline 2',
        'PostgreSQL merges both timelines cleanly as soon as network packets resume flowing',
        'Read Router detects pg_is_in_recovery() = false twice and rolls back timeline 2',
      ],
      answer: 0,
      why: 'Promoting without fencing leaves an isolated primary able to accept writes from clients that still reach it. Two active primaries create a <b>split-brain</b> where divergent data cannot be reconciled without manual repair or data loss.',
    },
    {
      q: 'After fencing off a former primary that accepted a few divergent transactions on timeline 1, how does Meridian Pay bring it back as a standby of the 4 TB cluster without copying the whole database?',
      options: [
        'Run pg_basebackup with wal_level set to minimal so only recent indexes transfer',
        'Toggle hot_standby = on and let streaming replication overwrite timeline 1',
        'Run pg_rewind to overwrite only blocks changed after the timelines diverged',
        'Execute pg_promote on the former primary to merge its WAL segments into timeline 2',
      ],
      answer: 2,
      why: '<code>pg_rewind</code> finds the point where the timelines branched and copies only blocks modified since that divergence (requiring <code>wal_log_hints</code> or <code>data_checksums</code>), avoiding a multi-terabyte <code>pg_basebackup</code>.',
    },
  ],
  steps: [
    {
      short: 'Read pool',
      chapter: 'setup',
      title: 'Scaling reads across hot standby replicas',
      body: [
        'Meridian Pay sends all <code>INSERT</code> and <code>UPDATE</code> writes to one writable primary, while <code>SELECT</code> reads balance across two replicas.',
        'In PostgreSQL 17.12, <code>hot_standby</code> defaults to <code>on</code>, allowing read-only queries while WAL streams in.',
        'Callers check <code>pg_is_in_recovery()</code> to route traffic: it returns <code>false</code> on the primary and <code>true</code> on each standby.',
      ],
      callout: {
        kind: 'tip',
        text: 'Inspect connected replicas and their WAL positions on the primary with <code>pg_stat_replication</code>.',
      },
      metrics: { stale: 0, conflicts: 0, rtoS: null, primaries: 1 },
      scene: scene(
        {
          api: api(),
          merchant: merchant(),
          router: router(),
          primary: primary({ load: 0.35 }),
          standby1: standby1({ tags: [tag('hot_standby = on', 'green')], load: 0.25 }),
          standby2: standby2({ tags: [tag('hot_standby = on', 'green')], load: 0.25 }),
          info: infoPanel('Read-scaling pool', [
            '  hot_standby = on (default)',
            '  Primary: pg_is_in_recovery() f',
            '  Standby: pg_is_in_recovery() t',
            '+ SELECTs spread across 2 replicas',
          ]),
        },
        {
          a2p: a2p(),
          m2r: m2r(),
          p2s1: p2s1(),
          p2s2: p2s2(),
          r2s1: r2s1(),
          r2s2: r2s2(),
        },
        [
          { path: ['a2p'], kind: 'sql', keys: ['A', 'B'], bounce: true, back: 'ack', rate: 1.0 },
          { path: ['p2s1'], kind: 'wal', keys: ['A', 'B'], rate: 0.9 },
          { path: ['p2s2'], kind: 'wal', keys: ['A', 'B'], rate: 0.9 },
          { paths: [['m2r', 'r2s1'], ['m2r', 'r2s2']], kind: 'query', bounce: true, back: 'ack', rate: 1.6 },
        ],
      ),
    },
    {
      short: 'Stale read',
      chapter: 'problem',
      title: 'Read-after-write miss on a lagging standby',
      body: [
        'Merchant A submits a new payout on the primary at <code>LSN 104</code>, then immediately reloads the dashboard.',
        'Read Router sends that <code>SELECT</code> to Standby 1, still replaying <code>LSN 101</code> (200 ms behind, illustrative), returning an empty list.',
        'The delay between committing on a primary and applying WAL on a standby is <span class="term">replication lag</span>. The guarantee that users immediately see updates they just committed is <span class="term">read-your-own-writes</span>, which asynchronous replication lag breaks.',
      ],
      callout: {
        kind: 'warn',
        text: 'Asynchronous streaming returns commit success before standbys replay the WAL, leaving fresh reads vulnerable to stale results.',
      },
      changes: [
        '~ Payment API writes payout A at LSN 104',
        '~ Standby 1 lags at LSN 101 and misses payout A',
        '~ Merchant A sees an empty list',
        '~ Stale reads 0 → 1',
      ],
      metrics: { stale: { v: 1, tone: 'bad' }, conflicts: 0, rtoS: null, primaries: 1 },
      scene: scene(
        {
          api: api({ sub: 'POST payout A' }),
          merchant: merchant({ sub: 'reloads fast', tags: [tag('sees empty list!', 'red')] }),
          router: router({ sub: 'picks Standby 1' }),
          primary: primary({ sub: 'LSN 104 · has A', load: 0.4 }),
          standby1: standby1({ sub: 'LSN 101 · no A', tags: [tag('stale · lags 200ms', 'red')], load: 0.3 }),
          standby2: standby2({ sub: 'LSN 103 · no A', tags: [tag('lags 50ms', 'amber')], load: 0.2 }),
          info: infoPanel('Read-after-write miss', [
            '  t0: Primary writes A (LSN 104)',
            '! t1: Standby 1 at LSN 101',
            '! SELECT returns 0 rows to A',
            '# Breaks read-your-own-writes',
          ]),
        },
        {
          a2p: a2p({ label: 'INSERT A (104)' }),
          m2r: m2r(),
          p2s1: p2s1({ label: 'WAL delayed', style: 'dashed', tone: 'amber' }),
          p2s2: p2s2({ label: 'WAL in flight', style: 'dashed', tone: 'amber' }),
          r2s1: r2s1({ label: 'no A -> []', tone: 'red' }),
          r2s2: r2s2({ label: 'idle', style: 'off' }),
        },
        [
          { path: ['a2p'], kind: 'sql', keys: ['A'], bounce: true, back: 'ack', rate: 1.0 },
          { path: ['p2s1'], kind: 'wal', keys: ['A'], rate: 0.35 },
          { path: ['m2r', 'r2s1'], kind: 'query', bounce: true, back: 'abort', rate: 1.4 },
        ],
      ),
    },
    {
      short: 'Time jump',
      chapter: 'problem',
      title: 'Monotonic jump backward between two replicas',
      body: [
        'Merchant A hits refresh again. Read Router picks Standby 2, already at <code>LSN 104</code>, and the new payout appears.',
        'A second later, another refresh lands on slower Standby 1 at <code>LSN 101</code>, and the payout vanishes.',
        'Because independent replicas lag by different amounts, round-robin reads make database time appear to jump backward.',
      ],
      callout: {
        kind: 'insight',
        text: 'Seeing a write and then losing it on the next read breaks <b>monotonic reads</b> for that user.',
      },
      changes: [
        '~ Standby 2 reaches LSN 104 and shows payout A',
        '~ Second refresh hits lagging Standby 1 and A disappears',
        '~ Stale reads 1 → 2',
      ],
      metrics: { stale: { v: 2, tone: 'bad' }, conflicts: 0, rtoS: null, primaries: 1 },
      scene: scene(
        {
          api: api({ sub: 'POST payout A' }),
          merchant: merchant({ sub: 'refreshes twice', tags: [tag('time goes backward!', 'red')] }),
          router: router({ sub: 'hits S2 then S1' }),
          primary: primary({ sub: 'LSN 104 · has A', load: 0.4 }),
          standby1: standby1({ sub: 'LSN 101 · stale', tags: [tag('behind S2!', 'red')], load: 0.3 }),
          standby2: standby2({ sub: 'LSN 104 · has A', tags: [tag('caught up', 'green')], load: 0.3 }),
          info: infoPanel('Non-monotonic reads', [
            '+ Refresh 1 -> Standby 2 (sees A)',
            '! Refresh 2 -> Standby 1 (no A!)',
            '! Replicas lag unevenly',
            '# Breaks monotonic-read order',
          ]),
        },
        {
          a2p: a2p({ label: 'INSERT A (104)' }),
          m2r: m2r(),
          p2s1: p2s1({ label: 'still behind', style: 'dashed', tone: 'amber' }),
          p2s2: p2s2({ label: 'A arrived' }),
          r2s1: r2s1({ label: '2nd: A gone!', tone: 'red' }),
          r2s2: r2s2({ label: '1st: sees A', tone: 'green' }),
        },
        [
          { path: ['p2s2'], kind: 'wal', keys: ['A'], rate: 1.1 },
          { path: ['p2s1'], kind: 'wal', keys: ['A'], rate: 0.3 },
          { path: ['m2r', 'r2s2'], kind: 'query', bounce: true, back: 'ack', rate: 1.0 },
          { path: ['m2r', 'r2s1'], kind: 'query', bounce: true, back: 'abort', rate: 1.0 },
        ],
      ),
    },
    {
      short: 'LSN & sticky',
      chapter: 'solution',
      title: 'Routing, session affinity, and LSN waits',
      body: [
        'Meridian Pay can stop stale and backward reads in three ways, depending on query latency budgets.',
        'Route a user’s post-write reads to the primary briefly, or pin session affinity to one replica to keep time monotonic.',
        'Alternatively, pass the write’s <code>pg_current_wal_lsn</code> token and wait until <code>pg_wal_lsn_diff</code> reaches zero, or set <code>synchronous_commit = remote_apply</code>.',
      ],
      callout: {
        kind: 'tip',
        text: 'Use <code>synchronous_commit = remote_apply</code> (default is <code>on</code>) only when cross-node apply latency is acceptable on writes.',
      },
      changes: [
        '+ Read Router adds post-write primary route',
        '~ Standby 1 catches up to LSN 104 via LSN check',
        '~ Session affinity pins reads to one replica',
        '~ Stale reads 2 → 0',
      ],
      metrics: { stale: 0, conflicts: 0, rtoS: null, primaries: 1 },
      scene: scene(
        {
          api: api({ sub: 'returns LSN 104' }),
          merchant: merchant({ sub: 'reads are safe', tags: [tag('sees payout A', 'green')] }),
          router: router({ sub: 'sticky + LSN' }),
          primary: primary({ sub: 'LSN 104 · has A', load: 0.42 }),
          standby1: standby1({ sub: 'LSN 104 · ready', tags: [tag('LSN >= 104 ok', 'green')], load: 0.3 }),
          standby2: standby2({ sub: 'LSN 104 · sticky', tags: [tag('session sticky', 'green')], load: 0.3 }),
          info: infoPanel('Consistency fixes', [
            '+ Post-write reads -> Primary',
            '+ Pin session to 1 replica',
            '+ Wait: pg_wal_lsn_diff <= 0',
            '+ Or remote_apply on commit',
          ]),
        },
        {
          a2p: a2p({ label: 'INSERT A', fromShift: -12, toShift: -12 }),
          m2r: m2r(),
          r2p: r2p(),
          p2s1: p2s1({ label: 'LSN 104 synced' }),
          p2s2: p2s2({ label: 'LSN 104 synced' }),
          r2s1: r2s1({ label: 'LSN wait', tone: 'green' }),
          r2s2: r2s2({ label: 'sticky read', tone: 'green' }),
        },
        [
          { path: ['a2p'], kind: 'sql', keys: ['A'], bounce: true, back: 'ack', rate: 0.9 },
          { path: ['p2s1'], kind: 'wal', keys: ['A'], rate: 1.0 },
          { path: ['p2s2'], kind: 'wal', keys: ['A'], rate: 1.0 },
          { paths: [['m2r', 'r2p'], ['m2r', 'r2s1'], ['m2r', 'r2s2']], kind: 'query', bounce: true, back: 'ack', rate: 1.5 },
        ],
      ),
    },
    {
      short: 'Conflict',
      chapter: 'problem',
      title: 'Hot standby conflict pauses WAL replay',
      body: [
        'Reporting launches a five-minute analytical <code>SELECT</code> on Standby 1 with an active MVCC snapshot.',
        'Meanwhile, vacuum on the primary removes dead tuple <code>A0</code> and streams that cleanup record down to Standby 1.',
        'When WAL replay tries to remove tuples still visible to an active standby query, PostgreSQL hits a <span class="term">hot standby conflict</span>. WAL replay pauses on Standby 1, raising replication lag for every other reader.',
      ],
      callout: {
        kind: 'warn',
        text: 'While replay pauses, lag rises on Standby 1; a conflict is counted once the delay expires and cancels the query.',
      },
      changes: [
        '+ Reporting runs 5-min SELECT on Standby 1',
        '+ Vacuum removes dead tuple A0 on Primary',
        '~ WAL replay pauses on Standby 1 due to snapshot conflict',
        '~ Read Router routes Merchant A to Standby 2',
        '~ Stale reads 0 → 1',
      ],
      metrics: { stale: { v: 1, tone: 'warn' }, conflicts: 0, rtoS: null, primaries: 1 },
      scene: scene(
        {
          api: api({ sub: 'steady writes' }),
          reporting: reporting({ tags: [tag('snapshot pins A0', 'amber')] }),
          merchant: merchant({ sub: 'reads Standby 2' }),
          vacuum: vacuum(),
          router: router({ sub: 'avoids S1 lag' }),
          primary: primary({ sub: 'vacuums dead A0', load: 0.4 }),
          standby1: standby1({ sub: 'WAL paused!', tags: [tag('hot standby conflict', 'amber')], load: 0.55 }),
          standby2: standby2({ sub: 'caught up', tags: [tag('LSN 108 ok', 'green')], load: 0.3 }),
          info: infoPanel('Hot standby conflict', [
            '  Primary: VACUUM frees dead A0',
            '  WAL ships cleanup to Standby 1',
            '! Reporting still reads A0 snapshot',
            '! WAL replay pauses (lag climbs)',
          ]),
        },
        {
          a2p: a2p({ fromShift: -12, toShift: -12 }),
          v2p: v2p(),
          rep2s1: rep2s1(),
          m2r: m2r(),
          p2s1: p2s1({ label: 'cleanup paused', style: 'dashed', tone: 'amber' }),
          p2s2: p2s2({ label: 'WAL steady' }),
          r2s2: r2s2({ label: 'healthy reads', tone: 'green' }),
        },
        [
          { path: ['a2p'], kind: 'sql', keys: ['B'], bounce: true, back: 'ack', rate: 0.8 },
          { path: ['v2p'], kind: 'meta', rate: 0.9 },
          { path: ['p2s1'], kind: 'wal', rate: 0.45 },
          { path: ['rep2s1'], kind: 'lock', rate: 0.7 },
          { path: ['p2s2'], kind: 'wal', keys: ['B'], rate: 0.9 },
          { path: ['m2r', 'r2s2'], kind: 'query', bounce: true, back: 'ack', rate: 1.0 },
        ],
      ),
    },
    {
      short: 'Delay vs fb',
      chapter: 'tradeoff',
      title: 'Max standby delay vs hot standby feedback',
      body: [
        'By default, PostgreSQL pauses WAL replay up to <code>max_standby_streaming_delay</code> (<code>30 s</code> or <code>30000 ms</code>), then cancels the Reporting query.',
        'Turning on <code>hot_standby_feedback</code> (which defaults to <code>off</code>) sends Standby 1’s oldest snapshot back to the primary.',
        'That feedback stops query cancels, at the cost of pinning primary vacuum and causing primary table bloat.',
      ],
      callout: {
        kind: 'insight',
        text: 'Choose your failure mode: higher lag and canceled standby queries, or primary bloat from pinned cleanup.',
      },
      changes: [
        '+ Standby 1 → Primary feedback path (if hot_standby_feedback = on)',
        '~ Reporting canceled after 30 s max_standby_streaming_delay',
        '~ Stale reads 1 → 0',
        '~ Replay conflicts 0 → 1',
      ],
      metrics: { stale: 0, conflicts: { v: 1, tone: 'bad' }, rtoS: null, primaries: 1 },
      scene: scene(
        {
          api: api({ sub: 'steady writes' }),
          reporting: reporting({ sub: 'ERROR: canceled', tags: [tag('conflict abort', 'red')] }),
          merchant: merchant({ sub: 'reads Standby 2' }),
          vacuum: vacuum({ sub: 'pinned if fb=on', tags: [tag('bloat risk', 'amber')] }),
          router: router(),
          primary: primary({ sub: 'bloats if fb = on', tags: [tag('fb = on bloat risk', 'amber')], load: 0.45 }),
          standby1: standby1({ sub: '30 s delay hit', tags: [tag('cancels Reporting', 'red')], load: 0.45 }),
          standby2: standby2({ sub: 'caught up', tags: [tag('LSN 112 ok', 'green')], load: 0.3 }),
          info: infoPanel('Delay vs Feedback (PG 17.12)', [
            '> max_standby_streaming_delay: 30 s',
            '! off: cancels query after 30 s',
            '> hot_standby_feedback: off (def)',
            '! on: no cancel, bloats Primary',
          ]),
        },
        {
          a2p: a2p({ fromShift: -12, toShift: -12 }),
          v2p: v2p({ label: 'pinned if fb=on' }),
          rep2s1: rep2s1({ label: 'canceled @ 30 s', style: 'fail' }),
          m2r: m2r(),
          p2s1: p2s1({ label: 'WAL resumes', fromShift: -32, toShift: -32, labelAt: 0.32 }),
          s12p: s12p({ label: 'feedback xmin', fromShift: 36, toShift: 36, labelAt: 0.32, style: 'dashed', tone: 'amber' }),
          p2s2: p2s2({ label: 'WAL steady' }),
          r2s2: r2s2({ label: 'healthy reads', tone: 'green' }),
        },
        [
          { path: ['p2s1'], kind: 'wal', keys: ['B'], rate: 0.9 },
          { path: ['rep2s1'], kind: 'abort', rate: 1.0 },
          { path: ['s12p'], kind: 'lock', rate: 0.6 },
          { path: ['v2p'], kind: 'meta', rate: 0.5 },
          { path: ['p2s2'], kind: 'wal', keys: ['B'], rate: 0.9 },
          { path: ['m2r', 'r2s2'], kind: 'query', bounce: true, back: 'ack', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Primary down',
      chapter: 'problem',
      title: 'Primary crash halts writes until takeover',
      body: [
        'The primary host loses power abruptly, dropping every active connection from Payment API.',
        'Both standbys still answer read queries, yet reject writes because <code>pg_is_in_recovery()</code> remains <code>true</code>.',
        'Waiting for an operator to verify health, promote a replica, and update DNS leaves writes stalled for 180 s (illustrative).',
      ],
      callout: {
        kind: 'warn',
        text: 'Standbys never promote themselves automatically in core PostgreSQL; an external coordinator or operator must decide.',
      },
      changes: [
        '− Vacuum removed',
        '− Reporting removed',
        '~ Primary crashes offline (writes fail)',
        '~ Read Router splits reads across Standby 1 and Standby 2',
        '~ Replay conflicts 1 → 0',
        '~ Failover time → 180 s (illustrative manual)',
        '~ Active primaries 1 → 0',
      ],
      metrics: { stale: 0, conflicts: 0, rtoS: { v: 180, tone: 'bad' }, primaries: { v: 0, tone: 'bad' } },
      scene: scene(
        {
          api: api({ sub: 'writes failing!', tags: [tag('0 writable DBs', 'red')] }),
          merchant: merchant({ sub: 'reads stay up' }),
          router: router({ sub: 'reads only' }),
          primary: primary({ sub: 'crashed offline', state: 'down', tone: 'red' }),
          standby1: standby1({ sub: 'in_recovery = t', tags: [tag('read-only', 'amber')], load: 0.25 }),
          standby2: standby2({ sub: 'in_recovery = t', tags: [tag('read-only', 'amber')], load: 0.25 }),
          info: infoPanel('Manual recovery scramble', [
            '! Primary lost power abruptly',
            '! Payment API writes fail (0 up)',
            '! Standbys reject all writes',
            '# Manual scramble: ~180 s (illus.)',
          ]),
        },
        {
          a2p: a2p({ label: 'writes fail', style: 'fail' }),
          m2r: m2r(),
          p2s1: p2s1({ label: 'stream lost', style: 'fail' }),
          p2s2: p2s2({ label: 'stream lost', style: 'fail' }),
          r2s1: r2s1({ label: '50% reads' }),
          r2s2: r2s2({ label: '50% reads' }),
        },
        [
          { path: ['a2p'], kind: 'fail', rate: 1.4 },
          { paths: [['m2r', 'r2s1'], ['m2r', 'r2s2']], kind: 'query', bounce: true, back: 'ack', rate: 1.2 },
        ],
      ),
    },
    {
      short: 'Failover',
      chapter: 'solution',
      title: 'Clean failover promotes a standby to primary',
      body: [
        'A coordinator detects missed heartbeats and runs an automated <span class="term">failover</span>, promoting a healthy standby into the writable primary role.',
        'Failover Mgr promotes Standby 1 with <code>pg_promote()</code>, flipping <code>pg_is_in_recovery()</code> to <code>false</code> and starting timeline 2.',
        'Routing updates point Payment API to the new primary while Standby 2 follows timeline 2, cutting downtime to 15 s (illustrative).',
      ],
      callout: {
        kind: 'tip',
        text: 'Standbys track history using timeline IDs so WAL from a newly promoted primary stays distinct from the old one.',
      },
      changes: [
        '+ Failover Mgr runs pg_promote() on Standby 1',
        '~ Standby 1 promoted to New Primary (timeline 2)',
        '~ Standby 2 streams timeline 2 WAL from New Primary',
        '~ Payment API writes rerouted to New Primary',
        '~ Failover time 180 → 15 s (illustrative)',
        '~ Active primaries 0 → 1',
      ],
      metrics: { stale: 0, conflicts: 0, rtoS: { v: 15, tone: 'good' }, primaries: 1 },
      scene: scene(
        {
          api: api({ sub: 'writes -> t2' }),
          orchestrator: orchestrator({ sub: 'runs pg_promote' }),
          merchant: merchant({ sub: 'reads Standby 2' }),
          router: router({ sub: 'new DNS / VIP' }),
          primary: primary({ sub: 'still offline', state: 'down', tone: 'red' }),
          standby1: standby1({ label: 'New Primary', sub: 't2 · primary', tags: [tag('promoted!', 'green')], load: 0.4 }),
          standby2: standby2({ sub: 'follows t2', tags: [tag('streaming t2', 'green')], load: 0.3 }),
          info: infoPanel('Automated failover', [
            '+ Failover Mgr runs pg_promote()',
            '+ pg_is_in_recovery() flips false',
            '+ DNS/VIP routes writes to t2',
            '# RTO: ~15 s (illustrative)',
          ]),
        },
        {
          o2s1: o2s1(),
          a2s1: a2s1({ label: 'writes resumed', fromSide: 'b', toShift: 12, labelAt: 0.45, tone: 'green' }),
          m2r: m2r(),
          s12s2: s12s2(),
          r2s2: r2s2({ label: 'read traffic', toShift: 12, tone: 'green' }),
        },
        [
          { path: ['o2s1'], kind: 'meta', rate: 0.7 },
          { path: ['a2s1'], kind: 'sql', keys: ['A', 'B'], bounce: true, back: 'ack', rate: 1.2 },
          { path: ['s12s2'], kind: 'wal', keys: ['A', 'B'], rate: 1.0 },
          { path: ['m2r', 'r2s2'], kind: 'query', bounce: true, back: 'ack', rate: 1.2 },
        ],
      ),
    },
    {
      short: 'Split-brain',
      chapter: 'problem',
      title: 'Split-brain creates two writable timelines',
      body: [
        'Suppose the primary never crashed; its network cable unplugged and cut off Standby 1 and Failover Mgr.',
        'Failover Mgr promotes Standby 1 on timeline 2, while an isolated caller with cached DNS still writes to the old primary.',
        'Having two writable primaries accepting conflicting writes on separate timelines is <span class="term">split-brain</span>, leaving divergent data behind.',
      ],
      callout: {
        kind: 'warn',
        text: 'Once two primaries commit different transactions independently, you cannot automatically merge both histories without losing writes.',
      },
      changes: [
        '+ Isolated App keeps writing timeline 1 to Old Primary',
        '~ Payment API writes timeline 2 (D) to New Primary',
        '~ Old Primary stays alive and writable on isolated side',
        '~ Active primaries 1 → 2',
      ],
      metrics: { stale: 0, conflicts: 0, rtoS: 15, primaries: { v: 2, tone: 'bad' } },
      scene: scene(
        {
          isolated: isolated({ tags: [tag('writes C to t1!', 'red')] }),
          api: api({ y: 256, sub: 'writes D to t2' }),
          orchestrator: orchestrator({ sub: 'promoted S1' }),
          merchant: merchant(),
          router: router({ sub: 'routes to S2' }),
          primary: primary({ label: 'Old Primary', sub: 't1 · WRITABLE!', state: 'hot', tone: 'red', load: 0.55 }),
          standby1: standby1({ label: 'New Primary', sub: 't2 · WRITABLE!', tags: [tag('2 primaries!', 'red')], load: 0.5 }),
          standby2: standby2({ sub: 'follows t2', load: 0.3 }),
          info: infoPanel('Split-brain divergence', [
            '! Old Primary reachable on t1',
            '! New Primary takes writes on t2',
            '! Divergent transactions C vs D',
            '# Silent corruption risk!',
          ]),
        },
        {
          i2p: i2p({ tone: 'red' }),
          o2s1: o2s1({ label: 'promoted t2' }),
          a2s1: a2s1({ label: 'writes t2 (D)', fromShift: 12, toShift: 12, tone: 'orange' }),
          p2s1: p2s1({ label: 'network cut', style: 'fail' }),
          m2r: m2r(),
          s12s2: s12s2(),
          r2s2: r2s2({ label: 'reads t2', toShift: 12 }),
        },
        [
          { path: ['i2p'], kind: 'abort', keys: ['C'], rate: 1.1 },
          { path: ['a2s1'], kind: 'sql', keys: ['D'], bounce: true, back: 'ack', rate: 1.1 },
          { path: ['p2s1'], kind: 'fail', rate: 0.6 },
          { path: ['s12s2'], kind: 'wal', keys: ['D'], rate: 1.0 },
          { path: ['m2r', 'r2s2'], kind: 'query', bounce: true, back: 'ack', rate: 1.0 },
        ],
      ),
    },
    {
      short: 'Fence/rewind',
      chapter: 'solution',
      title: 'Fencing and pg_rewind prevent split-brain',
      body: [
        'Prevent split-brain with <b>fencing</b>: revoke the old primary’s network access, VIP, or power via STONITH before promoting a standby.',
        'After fencing stops timeline 1 writes, rejoin the former primary using <code>pg_rewind</code> instead of a multi-terabyte <code>pg_basebackup</code>.',
        '<code>pg_rewind</code> overwrites only blocks modified since the timeline branch, requiring <code>wal_log_hints</code> or <code>data_checksums</code> enabled (both default to <code>off</code>).',
      ],
      callout: {
        kind: 'insight',
        text: 'A consensus leader lease plus hard fencing guarantees at most one writable primary ever exists at once.',
      },
      changes: [
        '+ Fence / Lease blocks stale writes to Old Primary',
        '+ pg_rewind copies only diverged blocks back to Old Primary',
        '~ Isolated App blocked by Fence / Lease',
        '~ Active primaries 2 → 1',
      ],
      metrics: { stale: 0, conflicts: 0, rtoS: 15, primaries: 1 },
      scene: scene(
        {
          isolated: isolated({ sub: 'old DNS blocked', state: 'dim' }),
          fence: fence(),
          api: api({ y: 256, sub: 'writes safely' }),
          orchestrator: orchestrator({ sub: 'holds lease' }),
          merchant: merchant(),
          router: router({ sub: 'routes to S2' }),
          primary: primary({ label: 'Old Primary', sub: 'fenced · rewind', tone: 'amber', load: 0.2 }),
          standby1: standby1({ label: 'New Primary', sub: 't2 · 1 primary', tags: [tag('1 primary only', 'green')], load: 0.4 }),
          standby2: standby2({ sub: 'follows t2', tags: [tag('streaming t2', 'green')], load: 0.3 }),
          info: infoPanel('Fence + pg_rewind (PG 17.12)', [
            '+ Fence (lease/STONITH) stops t1',
            '+ pg_rewind syncs diverged blocks',
            '> Needs wal_log_hints / checksums',
            '# Beats multi-TB pg_basebackup',
          ]),
        },
        {
          i2f: i2f(),
          f2p: f2p(),
          o2s1: o2s1({ label: 'leader lease' }),
          a2s1: a2s1({ label: 'writes t2 (D, E)', fromShift: 12, toShift: 12, tone: 'green' }),
          s12p: s12p({ label: 'pg_rewind blocks', labelAt: 0.35, tone: 'teal' }),
          m2r: m2r(),
          s12s2: s12s2(),
          r2s2: r2s2({ label: 'reads t2', toShift: 12, tone: 'green' }),
        },
        [
          { path: ['i2f'], kind: 'fail', rate: 0.9 },
          { path: ['f2p'], kind: 'lock', rate: 0.6 },
          { path: ['s12p'], kind: 'repl', rate: 1.0 },
          { path: ['a2s1'], kind: 'sql', keys: ['D', 'E'], bounce: true, back: 'ack', rate: 1.1 },
          { path: ['s12s2'], kind: 'wal', keys: ['D', 'E'], rate: 1.0 },
          { path: ['m2r', 'r2s2'], kind: 'query', bounce: true, back: 'ack', rate: 1.0 },
        ],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Replication lag, consistency, and failover',
      body: [
        `<ul class="takeaways">
          <li>Asynchronous <b>replication lag</b> breaks <b>read-your-own-writes</b> and causes backward jumps across standbys.</li>
          <li>Fix read consistency with brief primary routing, sticky sessions, LSN waits (<code>pg_current_wal_lsn</code>), or <code>synchronous_commit = remote_apply</code>.</li>
          <li>A <b>hot standby conflict</b> pauses replay up to <code>max_standby_streaming_delay</code> (<code>30 s</code>) before canceling. Setting <code>hot_standby_feedback = on</code> avoids cancels but bloats the primary.</li>
          <li>Automated <b>failover</b> cuts RTO via <code>pg_promote()</code>, while hard fencing prevents two primaries causing <b>split-brain</b>.</li>
          <li>Use <code>pg_rewind</code> (with <code>wal_log_hints</code> or <code>data_checksums</code>) to resync diverged former primaries without a full <code>pg_basebackup</code>.</li>
        </ul>`,
      ],
      callout: {
        kind: 'next',
        text: 'Next up: <b>Table Partitioning &amp; Data Lifecycle</b>. Splitting multi-terabyte tables on one server so indexes stay in RAM and old data drops in milliseconds.',
      },
      changes: [
        '− Isolated App removed',
        '− Fence / Lease removed (lease held by Failover Mgr)',
        '~ Old Primary rejoined timeline 2 as Rewound Standby',
        '~ Read Router balances SELECTs across both standbys',
      ],
      metrics: { stale: 0, conflicts: 0, rtoS: 15, primaries: 1 },
      scene: scene(
        {
          api: api({ y: 256, sub: 'writes safely' }),
          orchestrator: orchestrator({ sub: 'lease active' }),
          merchant: merchant(),
          router: router({ sub: 'sticky + LSN' }),
          primary: primary({ label: 'Rewound Standby', sub: 'in_recovery = t', tags: [tag('rejoined via rewind', 'green')], load: 0.25 }),
          standby1: standby1({ label: 'New Primary', sub: 'in_recovery = f', tags: [tag('sole writable primary', 'green')], load: 0.4 }),
          standby2: standby2({ sub: 't2 · standby', tags: [tag('caught up', 'green')], load: 0.25 }),
          info: infoPanel('Healthy replicated cluster', [
            '+ 1 writable primary (sole leader)',
            '+ 2 caught-up standbys on t2',
            '+ Sticky / LSN-safe read routing',
            '+ Hard fencing prevents split-brain',
          ]),
        },
        {
          o2s1: o2s1({ label: 'leader lease' }),
          a2s1: a2s1({ label: 'writes t2', fromShift: 12, toShift: 12, tone: 'green' }),
          s12p: s12p({ label: 't2 WAL', tone: 'teal' }),
          m2r: m2r(),
          s12s2: s12s2(),
          r2p: r2p({ label: '50% reads', fromSide: 'r', fromShift: -12, mid: 0.74, labelAt: 0.60, tone: 'green' }),
          r2s2: r2s2({ label: '50% reads', toShift: 12, tone: 'green' }),
        },
        [
          { path: ['a2s1'], kind: 'sql', keys: ['D', 'E'], bounce: true, back: 'ack', rate: 1.1 },
          { path: ['s12p'], kind: 'wal', keys: ['D', 'E'], rate: 1.0 },
          { path: ['s12s2'], kind: 'wal', keys: ['D', 'E'], rate: 1.0 },
          { paths: [['m2r', 'r2p'], ['m2r', 'r2s2']], kind: 'query', bounce: true, back: 'ack', rate: 1.4 },
        ],
      ),
    },
  ],
};
