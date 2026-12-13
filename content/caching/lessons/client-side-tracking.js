import { box, log, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// Shared world: Shoppers, Admin price editor, two of the shop's 20 app servers
// (App 1 & App 2 zones holding Product page + in-process L1 rows), Valkey / Redis L2
// tier on the right, and a top-right diagnostic panel.
const shoppers = (o = {}) => box(76, 175, 'Shoppers', { icon: 'users', tone: 'orange', sub: 'browsers', ...o });
const admin = (o = {}) => box(76, 442, 'Admin', { icon: 'gear', tone: 'amber', sub: 'price editor', ...o });

const app1Zone = (o = {}) => zone(270, 108, 198, 174, 'App 1', { tone: 'blue', sub: 'in-process L1', ...o });
const app1 = (o = {}) => box(270, 82, 'Product page', { icon: 'service', tone: 'blue', sub: 'App 1 · RESP2', ...o });
const l1_1 = (keys, o = {}) => log(288, 166, 'L1', { slots: 3, to: keys.length, keys, offsets: false, tone: 'blue', ...o });

const app2Zone = (o = {}) => zone(270, 298, 198, 174, 'App 2', { tone: 'blue', sub: 'in-process L1', ...o });
const app2 = (o = {}) => box(270, 272, 'Product page', { icon: 'service', tone: 'blue', sub: 'App 2 · RESP2', ...o });
const l1_2 = (keys, o = {}) => log(288, 356, 'L1', { slots: 3, to: keys.length, keys, offsets: false, tone: 'blue', ...o });

const l2Zone = (o = {}) => zone(626, 320, 314, 270, 'Valkey / Redis L2', { tone: 'teal', sub: 'shared cache', ...o });
const l2 = (o = {}) => box(626, 248, 'Cache engine', { icon: 'broker', tone: 'teal', sub: 'Valkey 9 / Redis 8', ...o });
const track = (keys, o = {}) => log(640, 366, 'tracking', { slots: 4, to: keys.length, keys, offsets: false, tone: 'teal', sub: 'key → clients', ...o });

const info = (title, lines, o = {}) => panel(626, 94, title, lines, { w: 314, ...o });

const world = ({ a1 = {}, a2 = {}, l11 = ['A', 'B'], l11o = {}, l12 = ['A'], l12o = {}, l2o = {}, tr, panelTitle, panelLines, extra = {} } = {}) => ({
  shoppers: shoppers(),
  admin: admin(),
  app1Zone: app1Zone(),
  app1: app1(a1),
  l1_1: l1_1(l11, l11o),
  app2Zone: app2Zone(),
  app2: app2(a2),
  l1_2: l1_2(l12, l12o),
  l2Zone: l2Zone(),
  l2: l2(l2o),
  ...(tr ? { track: track(tr.keys, tr.o) } : {}),
  info: info(panelTitle, panelLines),
  ...extra,
});

// Links: shoppers → apps, apps ↔ L2 (c1/c2 command sockets, optional ps1/ps2 Pub/Sub), admin → L2.
const links = ({ c1 = {}, c2 = {}, adm = {}, ps1, ps2 } = {}) => ({
  r1: link('shoppers', 'app1', { fromSide: 'r', fromShift: -12, toSide: 'l', mid: 0.35, label: 'GET', labelAt: 0.76 }),
  r2: link('shoppers', 'app2', { fromSide: 'r', fromShift: 12, toSide: 'l', toShift: -12, mid: 0.35 }),
  c1: link('app1', 'l2', { fromSide: 'r', fromShift: -10, toSide: 'l', toShift: -16, mid: 0.22, label: 'RESP2', labelAt: 0.65, ...c1 }),
  c2: link('app2', 'l2', { fromSide: 'r', fromShift: -8, toSide: 'l', toShift: -2, mid: 0.75, label: 'RESP2', labelAt: 0.34, ...c2 }),
  adm: link('admin', 'l2', { fromSide: 'r', toSide: 'l', toShift: 18, mid: 0.69, label: 'SET product:A', labelAt: 0.28, ...adm }),
  ...(ps1 ? { ps1: link('l2', 'app1', { fromSide: 'l', fromShift: -22, toSide: 'r', toShift: 14, mid: 0.56, style: 'dashed', tone: 'amber', label: 'Pub/Sub', labelAt: 0.72, ...ps1 }) } : {}),
  ...(ps2 ? { ps2: link('l2', 'app2', { fromSide: 'l', fromShift: 12, toSide: 'r', toShift: 14, mid: 0.52, style: 'dashed', tone: 'amber', label: 'Pub/Sub', labelAt: 0.78, ...ps2 }) } : {}),
});

const l1Reads = (rate = 2) => [
  { path: ['r1'], kind: 'query', bounce: true, back: 'ack', rate },
  { path: ['r2'], kind: 'query', bounce: true, back: 'ack', rate },
];

const settledScene = scene(
  world({
    a1: { sub: 'App 1 · RESP3', tags: [tag('NOLOOP: skips self', 'green')] },
    a2: { sub: 'App 2 · RESP3', tags: [tag('flushed L1 on reconnect', 'green')] },
    l12o: { cells: { 0: 'gone' } },
    l2o: { sub: 'BCAST + NOLOOP · 0 keys', tags: [tag('PREFIX product:', 'green')] },
    panelTitle: 'Reconnect + NOLOOP rules',
    panelLines: [
      '+ Reconnect: re-track, flush L1',
      '+ ["invalidate", null]: flush L1',
      '+ CLIENT TRACKING ... NOLOOP',
      '+ App 1 skips echo (180 → 140/s)',
    ],
  }),
  links({
    c1: { heads: 'both', label: 'NOLOOP', tone: 'teal' },
    c2: { heads: 'both', label: 'reconnected', tone: 'teal' },
    adm: { label: '140/s external' },
  }),
  [
    ...l1Reads(1.8),
    { path: ['c1'], kind: 'record', bounce: true, back: 'ack', rate: 0.8 },
    { path: ['-c1'], kind: 'inval', keys: ['Z'], rate: 0.6 },
    { path: ['-c2'], kind: 'inval', keys: ['A', 'Z'], rate: 1.5 },
    { path: ['adm'], kind: 'record', rate: 0.8 },
  ],
);

export default {
  id: 'client-side-tracking',
  title: 'RESP3 Client-Side Caching (CLIENT TRACKING & BCAST)',
  summary: 'Keep L1 caches fresh with RESP3 CLIENT TRACKING, prefix BCAST, NOLOOP, and reconnect-safe flushes.',
  minutes: 10,
  level: 'intermediate',
  metrics: [
    { key: 'srvTrackMem', label: 'Server track RAM', unit: 'MiB', better: 'lower' },
    { key: 'invalMsgs', label: 'Inval pushes', unit: '/s', better: 'lower' },
    { key: 'staleMs', label: 'Max stale age', unit: 'ms', better: 'lower' },
    { key: 'l1Hit', label: 'L1 hit rate', unit: '%', better: 'higher' },
  ],
  legend: [
    ['query', 'request'],
    ['ack', 'response'],
    ['record', 'write'],
    'inval',
    ['fail', 'dropped push'],
  ],
  goals: [
    { text: 'Why RESP2 Pub/Sub needs an extra socket and still misses writers', step: 2 },
    { text: 'How RESP3 push frames deliver invalidations on one command socket', step: 3 },
    { text: 'How the default tracking table tracks read keys per client', step: 4 },
    { text: 'How BCAST prefix mode eliminates server tracking memory', step: 6 },
    { text: 'Why reconnects must flush L1 and how NOLOOP stops self-echoes', step: 9 },
  ],
  quiz: [
    {
      q: 'App 1 opens a RESP2 connection, runs CLIENT TRACKING ON (without REDIRECT), reads product:A, and Admin updates product:A. What happens to App 1’s L1 copy?',
      options: [
        'Valkey pushes an invalidation frame onto the RESP2 socket immediately',
        'Valkey returns OK to tracking, sends no push, and L1 stays stale',
        'Valkey switches the connection to RESP3 before pushing the key',
        'CLIENT TRACKING ON fails with a syntax error unless BCAST is set',
      ],
      answer: 1,
      why: 'RESP2 cannot interleave out-of-band push frames on a command socket. Without <code>REDIRECT</code> to a separate Pub/Sub socket, Valkey and Redis return <code>OK</code> yet deliver no invalidations, so clients must upgrade with <code>HELLO 3</code> first.',
    },
    {
      q: 'Under default CLIENT TRACKING ON, 20 app servers read 1.2 million distinct keys, hitting tracking-table-max-keys (1,000,000). What happens next?',
      options: [
        'Valkey stops caching new product keys in L2 until memory is freed',
        'App servers stop receiving pushes for newly read keys silently',
        'The server automatically promotes all clients into BCAST prefix mode',
        'Valkey evicts random tracked entries and sends invalidations for them',
      ],
      answer: 3,
      why: 'Once <code>tracking_total_keys</code> hits <code>tracking-table-max-keys</code>, Valkey and Redis evict random entries from the tracking table and push immediate invalidations for those keys so clients do not keep untracked copies.',
    },
    {
      q: 'You switch from default tracking to CLIENT TRACKING ON BCAST PREFIX product: and tracking_total_keys drops to 0. What tradeoff appears as catalog writes scale?',
      options: [
        'Every app gets invalidations for all product: writes, even uncached keys',
        'Each app must re-run GET on a key after every invalidation to stay subscribed',
        'The server stops sending pushes when keys expire by TTL or are deleted',
        'Invalidations arrive over a separate Pub/Sub port instead of RESP3',
      ],
      answer: 0,
      why: 'In <code>BCAST</code> mode, the server tracks prefixes instead of keys, using zero per-key tracking RAM. The cost is broadcast fan-out: any write matching <code>product:</code> pushes an invalidation to every subscribed app, even for keys it never cached.',
    },
    {
      q: 'App 2’s RESP3 socket drops for 3 seconds while Admin updates product:A, then reconnects and re-runs CLIENT TRACKING ON BCAST PREFIX product: NOLOOP. Why is App 2’s L1 still wrong?',
      options: [
        'NOLOOP tells the server to discard invalidations from Admin connections',
        'BCAST prefix subscriptions only apply to keys inserted after reconnect',
        'Valkey does not replay missed pushes, and App 2 did not clear its L1',
        'HELLO 3 resets L1 caches on the server only when FLUSHDB runs',
      ],
      answer: 2,
      why: 'Neither Valkey nor Redis buffers or replays invalidation pushes lost while a socket was offline. Clients must flush their entire L1 cache upon reconnecting (and on <code>["invalidate", null]</code>) before serving L1 again. <code>NOLOOP</code> only skips echoes of a socket’s own writes.',
    },
  ],
  steps: [
    {
      short: 'Blind TTL',
      chapter: 'setup',
      title: 'In-process L1 caches rely on a blind 5 s TTL',
      body: [
        'Each of the shop’s 20 app servers (App 1 and App 2 shown) keeps hot products in an in-process L1 cache. That absorbs 94% of reads without calling shared Valkey / Redis L2.',
        'Today each L1 sets a blind 5 s TTL. When Admin drops <code>product:A</code> from 24.90 to 19.90 in L2, both L1 caches keep serving 24.90 for up to 5,000 ms.',
        'Cutting the TTL to 100 ms would force constant reloads across all 20 servers, crushing L1 hit rate.',
      ],
      callout: { kind: 'warn', text: 'Traffic rates and server RAM sizes here are illustrative. Protocol behavior and defaults are verified on live Valkey 9.2.2 and Redis 8.12.2.' },
      metrics: { srvTrackMem: 0, invalMsgs: 0, staleMs: { v: 5000, tone: 'bad' }, l1Hit: 94 },
      scene: scene(
        world({
          a1: { tags: [tag('5 s TTL · stale A', 'amber')] },
          a2: { tags: [tag('5 s TTL · stale A', 'amber')] },
          l11o: { cells: { 0: 'hot' } },
          l12o: { cells: { 0: 'hot' } },
          panelTitle: 'Price of product A',
          panelLines: [
            '  Valkey / Redis L2  19.90',
            '! App 1 L1 (5 s TTL) 24.90',
            '! App 2 L1 (5 s TTL) 24.90',
            '# L2 never notifies L1',
          ],
        }),
        links(),
        [
          ...l1Reads(2.2),
          { path: ['r1', 'c1'], kind: 'query', bounce: true, back: 'ack', rate: 0.4 },
          { path: ['adm'], kind: 'record', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'RESP2 Pub/Sub',
      chapter: 'problem',
      title: 'Manual RESP2 Pub/Sub needs an extra socket and misses writers',
      body: [
        'To clear stale copies faster, the team tries manual Pub/Sub. Under RESP2, a subscribed socket enters Pub/Sub mode and cannot run <code>GET</code> or <code>SET</code>, so every app opens a second connection just to listen.',
        'Even worse, Pub/Sub only fires when an app remembers to call <code>PUBLISH</code>. When Admin updates <code>product:A</code> directly in L2 from a script, no publish arrives and L1 still stays stale for 5,000 ms.',
      ],
      callout: { kind: 'insight', text: 'App-level Pub/Sub tracks writers, not keys: any script, cron job, or second service writing L2 without publishing breaks coherence.' },
      changes: ['+ Dashed Pub/Sub sockets to App 1 & App 2', '~ Inval pushes 0 → 10 /s (app writes only)', '~ Admin direct write still leaves L1 stale'],
      metrics: { srvTrackMem: 0, invalMsgs: 10, staleMs: { v: 5000, tone: 'bad' }, l1Hit: 94 },
      scene: scene(
        world({
          a1: { tags: [tag('2nd Pub/Sub sock', 'amber')] },
          a2: { tags: [tag('2nd Pub/Sub sock', 'amber')] },
          l11o: { cells: { 0: 'hot' } },
          l12o: { cells: { 0: 'hot' } },
          panelTitle: 'Manual RESP2 Pub/Sub',
          panelLines: [
            '+ app writes → PUBLISH (10/s)',
            '! extra socket per app server',
            '! Admin script skips PUBLISH',
            '! A stays 24.90 for 5,000 ms',
          ],
        }),
        links({
          ps1: {},
          ps2: {},
        }),
        [
          ...l1Reads(1.8),
          { path: ['ps1'], kind: 'inval', rate: 0.7 },
          { path: ['ps2'], kind: 'inval', rate: 0.7 },
          { path: ['adm'], kind: 'record', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'HELLO 3',
      chapter: 'solution',
      title: 'RESP3 multiplexes invalidation pushes onto one socket',
      body: [
        'Upgrading the command socket with <code>HELLO 3</code> switches the wire protocol to <span class="term">RESP3</span> (REdis Serialization Protocol 3, <code>proto=3</code>). Unlike RESP2, RESP3 allows out-of-band <span class="term">push frame</span> messages alongside normal command replies.',
        'With <code>CLIENT TRACKING ON</code>, L2 pushes <code>["invalidate", ["product:A"]]</code> (<code>&gt;2</code> on the wire) whenever any writer updates A. Stale age drops from 5,000 ms to 1 ms, and a 60 s safety TTL lifts L1 hit rate to 96%.',
      ],
      callout: { kind: 'tip', text: 'In RESP2, running <code>CLIENT TRACKING ON</code> without <code>REDIRECT</code> still returns <code>OK</code>, yet silently drops invalidations. Always check <code>HELLO 3</code> returns <code>proto=3</code>.' },
      changes: ['− Extra Pub/Sub sockets removed', '~ Command sockets upgraded to RESP3 (proto=3)', '~ Server track RAM 0 → 4 MiB, Inval pushes 10 → 12 /s', '~ Max stale age 5,000 → 1 ms, L1 hit rate 94 → 96%'],
      metrics: { srvTrackMem: 4, invalMsgs: 12, staleMs: { v: 1, tone: 'good' }, l1Hit: 96 },
      scene: scene(
        world({
          a1: { sub: 'App 1 · RESP3', tags: [tag('proto=3 · 1 socket', 'green')] },
          a2: { sub: 'App 2 · RESP3', tags: [tag('proto=3 · 1 socket', 'green')] },
          l11o: { cells: { 0: 'gone' } },
          l12o: { cells: { 0: 'gone' } },
          l2o: { sub: 'HELLO 3 · TRACKING ON' },
          panelTitle: 'RESP3 wire push (same socket)',
          panelLines: [
            '> HELLO 3  →  proto=3',
            '> CLIENT TRACKING ON  →  OK',
            '+ >2 invalidate ["product:A"]',
            '+ stale A dropped in 1 ms',
          ],
        }),
        links({
          c1: { heads: 'both', label: 'RESP3 · 1 sock', tone: 'teal' },
          c2: { heads: 'both', label: 'RESP3 · 1 sock', tone: 'teal' },
        }),
        [
          ...l1Reads(1.8),
          { path: ['c1'], kind: 'query', bounce: true, back: 'ack', rate: 0.7 },
          { path: ['-c1'], kind: 'inval', keys: ['A'], rate: 1.0 },
          { path: ['-c2'], kind: 'inval', keys: ['A'], rate: 1.0 },
          { path: ['adm'], kind: 'record', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'Default table',
      chapter: 'technique',
      title: 'Default tracking records read keys in a tracking table',
      body: [
        'Under default <code>CLIENT TRACKING ON</code>, L2 keeps a per-key <span class="term">tracking table</span> in memory (counted by <code>tracking_total_keys</code>). Whenever App 1 runs <code>GET product:B</code>, L2 records that client ID in B’s slot.',
        'App 2 never read <code>product:B</code>. When Admin modifies B, L2 pushes <code>["invalidate", ["product:B"]]</code> only to App 1, then removes B from the tracking table until App 1 reads it again.',
      ],
      callout: { kind: 'insight', text: 'Default mode tracks reads, including misses on nonexistent keys. Once a key is invalidated, the client receives no further pushes for it until it runs <code>GET</code> again.' },
      changes: ['+ Tracking table shown in L2 (A → 1,2; B → 1)', '~ Admin updates product:B', '~ Invalidation sent only to App 1'],
      metrics: { srvTrackMem: 4, invalMsgs: 12, staleMs: 1, l1Hit: 96 },
      scene: scene(
        world({
          a1: { sub: 'App 1 · RESP3', tags: [tag('cached A, B', 'blue')] },
          a2: { sub: 'App 2 · RESP3', tags: [tag('cached A only', 'blue')] },
          l11o: { cells: { 1: 'gone' } },
          l2o: { sub: 'tracking_total_keys: 2' },
          tr: { keys: ['A', 'B'], o: { cells: { 1: 'gone' }, sub: 'key → clients' } },
          panelTitle: 'Default tracking table',
          panelLines: [
            '  product:A → app 1, app 2',
            '  product:B → app 1 only',
            '> ["invalidate", ["product:B"]]',
            '# cleared once pushed',
          ],
        }),
        links({
          c1: { heads: 'both', label: 'RESP3 · B push', tone: 'teal' },
          c2: { heads: 'both', label: 'RESP3 · quiet', tone: 'teal' },
          adm: { label: 'SET product:B' },
        }),
        [
          ...l1Reads(1.8),
          { path: ['-c1'], kind: 'inval', keys: ['B'], rate: 1.3 },
          { path: ['adm'], kind: 'record', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Max keys cap',
      chapter: 'tradeoff',
      title: 'The tracking table cap triggers random evictions',
      body: [
        'As shoppers browse 1.2 million distinct products across 20 app servers, the server tracking table grows. At roughly 160 bytes per tracked key, hitting the default <code>tracking-table-max-keys</code> limit of <code>1000000</code> burns about 153 MiB of L2 RAM.',
        'Once <code>tracking_total_keys</code> reaches <code>1000000</code>, Valkey and Redis evict random entries (such as A, K3, and K4) and immediately push invalidations for those evicted keys. Apps drop perfectly warm L1 items, pushing L1 hit rate down to 88%.',
      ],
      callout: { kind: 'warn', text: 'Raising <code>tracking-table-max-keys</code> avoids early evictions at the cost of L2 RAM. On huge keyspaces with many app nodes, per-key tracking does not scale cheaply.' },
      changes: ['~ Tracking table hits 1,000,000 cap (4 → 153 MiB)', '~ Random entries evicted + pushed (12 → 95 /s)', '~ Warm L1 entries dropped (L1 hit 96 → 88%)'],
      metrics: { srvTrackMem: { v: 153, tone: 'bad' }, invalMsgs: { v: 95, tone: 'bad' }, staleMs: 1, l1Hit: { v: 88, tone: 'warn' } },
      scene: scene(
        world({
          a1: { sub: 'App 1 · RESP3', tags: [tag('false invalidations', 'amber')] },
          a2: { sub: 'App 2 · RESP3', tags: [tag('false invalidations', 'amber')] },
          l11o: { cells: { 0: 'gone' } },
          l12o: { cells: { 0: 'gone' } },
          l2o: { state: 'hot', load: 0.8, sub: '153 MiB table', tags: [tag('cap 1,000,000 hit', 'red')] },
          tr: { keys: ['A', 'B', 'K3', 'K4'], o: { cells: { 0: 'gone', 2: 'gone', 3: 'gone' }, badge: { text: '1M cap', tone: 'red' }, sub: '1,000,000 keys' } },
          panelTitle: 'tracking-table-max-keys = 1000000',
          panelLines: [
            '! 1.2M read keys > 1,000,000 cap',
            '! random evictions (A, K3, K4)',
            '! server pushes evictions to L1',
            '# L1 hit rate falls 96% → 88%',
          ],
        }),
        links({
          c1: { heads: 'both', label: 'evict push', tone: 'red' },
          c2: { heads: 'both', label: 'evict push', tone: 'red' },
          adm: { label: '12 writes/s' },
        }),
        [
          ...l1Reads(1.6),
          { path: ['-c1'], kind: 'inval', keys: ['A', 'K3'], rate: 2.4 },
          { path: ['-c2'], kind: 'inval', keys: ['A', 'K4'], rate: 2.0 },
          { path: ['c1'], kind: 'query', bounce: true, back: 'ack', rate: 1.0 },
        ],
      ),
    },
    {
      short: 'BCAST prefix',
      chapter: 'solution',
      title: 'BCAST prefix mode uses zero per-key server memory',
      body: [
        'For large keyspaces, Valkey 9.2.2 and Redis 8.12.2 offer <span class="term">broadcast mode</span>, where L2 tracks key prefixes instead of individual read keys. Enable it with <code>CLIENT TRACKING ON BCAST PREFIX product:</code>.',
        '<code>tracking_total_keys</code> stays at <code>0</code> (0 MiB server tracking RAM). Random tracking-table evictions stop completely, and L1 hit rate recovers to 96%.',
      ],
      callout: { kind: 'tip', text: 'Register multiple <code>PREFIX</code> clauses to limit noise. Note: Dragonfly v2.2.0 pushes default and <code>OPTIN</code> invalidations yet rejects <code>BCAST</code> (<code>ERR syntax error</code>).' },
      changes: ['− Per-key tracking table removed from L2', '~ Switched L2 to BCAST PREFIX product:', '~ Server track RAM 153 → 0 MiB', '~ Inval pushes 95 → 12 /s', '~ L1 hit rate 88 → 96%'],
      metrics: { srvTrackMem: { v: 0, tone: 'good' }, invalMsgs: 12, staleMs: 1, l1Hit: 96 },
      scene: scene(
        world({
          a1: { sub: 'App 1 · RESP3', tags: [tag('BCAST PREFIX product:', 'green')] },
          a2: { sub: 'App 2 · RESP3', tags: [tag('BCAST PREFIX product:', 'green')] },
          l2o: { sub: 'tracking_total_keys: 0', tags: [tag('1 prefix · 0 MiB', 'green')] },
          panelTitle: 'Broadcast mode (BCAST)',
          panelLines: [
            '> CLIENT TRACKING ON BCAST',
            '>   PREFIX product:',
            '+ tracking_total_keys = 0',
            '+ 0 MiB server tracking RAM',
          ],
        }),
        links({
          c1: { heads: 'both', label: 'RESP3 · BCAST', tone: 'teal' },
          c2: { heads: 'both', label: 'RESP3 · BCAST', tone: 'teal' },
          adm: { label: '12 writes/s' },
        }),
        [
          ...l1Reads(2.0),
          { path: ['-c1'], kind: 'inval', keys: ['A'], rate: 0.7 },
          { path: ['-c2'], kind: 'inval', keys: ['A'], rate: 0.7 },
          { path: ['adm'], kind: 'record', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'BCAST noise',
      chapter: 'tradeoff',
      title: 'BCAST pushes invalidations for uncached keys',
      body: [
        'Zero server tracking memory has a bandwidth price. Under <code>BCAST</code>, L2 checks only prefixes on writes, not which clients cached each key.',
        'Catalog edits run at 180 writes/s: 12 hot keys, 40 self-writes from App 1, and 128 uncached keys like <code>product:Z</code>. All 180 invalidations/s flood every subscribed app server.',
      ],
      callout: { kind: 'insight', text: 'Split noisy keys into distinct prefixes (such as <code>price:</code> vs <code>stock:</code>) so <code>BCAST PREFIX price:</code> ignores high-churn inventory updates.' },
      changes: ['~ Catalog writes jump to 180 /s (including uncached Z)', '~ Apps drop/ignore uncached prefix pushes', '~ Inval pushes 12 → 180 /s'],
      metrics: { srvTrackMem: 0, invalMsgs: { v: 180, tone: 'warn' }, staleMs: 1, l1Hit: 96 },
      scene: scene(
        world({
          a1: { sub: 'App 1 · RESP3', tags: [tag('168/s uncached+self', 'amber')] },
          a2: { sub: 'App 2 · RESP3', tags: [tag('128/s uncached + peer', 'amber')] },
          l2o: { sub: 'BCAST · 180 writes/s' },
          panelTitle: 'Prefix broadcast fan-out',
          panelLines: [
            '  12/s hot + 40/s App 1 writes',
            '! 128/s uncached (product:Z, H)',
            '! all 180/s pushed to every app',
            '# trade server RAM for client parse',
          ],
        }),
        links({
          c1: { heads: 'both', label: '180/s BCAST', tone: 'amber' },
          c2: { heads: 'both', label: '180/s BCAST', tone: 'amber' },
          adm: { label: '140/s + Z, H' },
        }),
        [
          ...l1Reads(1.8),
          { path: ['c1'], kind: 'record', rate: 0.9 },
          { path: ['-c1'], kind: 'inval', keys: ['Z', 'H', 'A'], rate: 3.0 },
          { path: ['-c2'], kind: 'inval', keys: ['Z', 'H', 'A'], rate: 3.0 },
          { path: ['adm'], kind: 'record', rate: 2.0 },
        ],
      ),
    },
    {
      short: 'Drop hazard',
      chapter: 'problem',
      title: 'A silent socket drop loses invalidation pushes',
      body: [
        'Push frames travel over a live TCP stream. Suppose App 2’s connection drops for 3 seconds while Admin changes <code>product:A</code> to 17.90 in L2.',
        'Valkey and Redis do not buffer or replay invalidations for disconnected sockets. When App 2 reconnects and re-enables tracking, it receives zero backlog and keeps serving stale 19.90 for 3,000 ms or more.',
      ],
      callout: { kind: 'warn', text: 'If L2 runs <code>FLUSHDB</code> or <code>FLUSHALL</code>, it sends <code>["invalidate", null]</code> instead of key names. Your client must treat <code>null</code> as a full L1 clear.' },
      changes: ['~ App 2 socket dropped for 3 s', '~ Missed invalidation of product:A', '~ App 2 serves stale A (Max stale age 1 → 3,000 ms)'],
      metrics: { srvTrackMem: 0, invalMsgs: 180, staleMs: { v: 3000, tone: 'bad' }, l1Hit: 96 },
      scene: scene(
        world({
          a1: { sub: 'App 1 · RESP3', tags: [tag('received A inval', 'green')] },
          a2: { sub: 'App 2 · dropped 3 s', tags: [tag('missed push · stale A', 'red')] },
          l11o: { cells: { 0: 'gone' } },
          l12o: { cells: { 0: 'hot' } },
          l2o: { sub: 'no push replay buffer' },
          panelTitle: 'Silent disconnect hazard',
          panelLines: [
            '! App 2 socket offline for 3 s',
            '! Admin writes product:A = 17.90',
            '! L2 does not replay missed push',
            '! App 2 reconnects with stale A',
          ],
        }),
        links({
          c1: { heads: 'both', label: '180/s push', tone: 'teal' },
          c2: { style: 'fail', label: 'dropped 3 s', labelAt: 0.34, tone: 'red' },
          adm: { label: 'SET A = 17.90' },
        }),
        [
          ...l1Reads(1.8),
          { path: ['-c1'], kind: 'inval', keys: ['A', 'Z'], rate: 2.0 },
          { path: ['-c2'], kind: 'fail', rate: 1.6 },
          { path: ['adm'], kind: 'record', rate: 1.5 },
        ],
      ),
    },
    {
      short: 'Flush+NOLOOP',
      chapter: 'solution',
      title: 'Flush L1 on reconnect and enable NOLOOP',
      body: [
        'Two rules make client-side tracking safe in production. When a RESP3 socket reconnects, re-enable tracking and flush the entire L1 map before serving from it again. Also flush L1 if L2 sends <code>["invalidate", null]</code>.',
        'Second, add the <span class="term">NOLOOP</span> flag so L2 skips echoing a socket’s own writes back to it (<code>CLIENT TRACKING ON BCAST PREFIX product: NOLOOP</code>). When App 1 updates L2 and its own L1, pushes to App 1 drop from 180 to 140 /s.',
      ],
      callout: { kind: 'tip', text: 'Under default tracking, a self-write with <code>NOLOOP</code> removes that key from the tracking table until the next <code>GET</code>. Under <code>BCAST</code>, prefix matching stays active.' },
      changes: ['+ App 2 re-tracks and flushes L1 on reconnect', '+ NOLOOP skips App 1 self-echoes', '~ Max stale age 3,000 → 1 ms', '~ Inval pushes to App 1 180 → 140 /s'],
      metrics: { srvTrackMem: 0, invalMsgs: 140, staleMs: { v: 1, tone: 'good' }, l1Hit: 96 },
      scene: settledScene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Server-assisted invalidation without extra sockets',
      body: [
        '<ul class="takeaways"><li>Blind L1 TTLs trade freshness for hit rate, while manual RESP2 Pub/Sub needs an extra socket and misses external writers.</li><li><code>HELLO 3</code> enables RESP3 push frames (<code>["invalidate", [key]]</code>) on the command socket itself.</li><li>Default <code>CLIENT TRACKING ON</code> keeps per-key client maps capped by <code>tracking-table-max-keys</code> (1,000,000), which evicts random keys and pushes them.</li><li><code>BCAST PREFIX</code> cuts server tracking memory to 0 MiB at the cost of sending pushes for uncached keys in that prefix.</li><li>Always re-track and flush L1 on socket reconnect (and flush on <code>["invalidate", null]</code>), and use <code>NOLOOP</code> to skip self-write echoes.</li></ul>',
      ],
      callout: { kind: 'next', text: 'Next up: <b>Event-Driven Invalidation with CDC, Outbox &amp; Leases</b>. How database WAL streams and monotonic versions close dual-write crashes and slow-reader races.' },
      metrics: { srvTrackMem: 0, invalMsgs: 140, staleMs: { v: 1, tone: 'good' }, l1Hit: 96 },
      scene: settledScene,
    },
  ],
};
