import { box, log, zone, panel, link, tag, mark, scene } from '../../../engine/kit.js';

// The cast: Shoppers, Product page (app server), Admin (price writer), Cache zone
// (with cached entries log), Database (Postgres + WAL LSN log), CDC / Outbox worker,
// and an info panel. Every step modifies only what changes in the scenario.
const shoppers = (o = {}) => box(62, 100, 'Shoppers', { icon: 'users', tone: 'orange', sub: 'browsers', ...o });
const app = (o = {}) => box(236, 100, 'Product page', { icon: 'service', tone: 'blue', sub: 'app server', ...o });
const admin = (o = {}) => box(236, 265, 'Admin', { icon: 'gear', tone: 'amber', sub: 'price writer', ...o });
const cache = (o = {}) => zone(512, 96, 256, 118, 'Cache', { tone: 'teal', sub: 'Valkey / Memcached', ...o });
const entries = (keys, o = {}) => log(540, 108, 'entries', { slots: 5, to: keys.length, keys: keys.split(''), offsets: false, tone: 'teal', ...o });
const db = (o = {}) => box(502, 224, 'Database', { icon: 'db', tone: 'violet', sub: 'Postgres', w: 152, ...o });
const wal = (to, o = {}) => log(532, 306, 'WAL LSN', { slots: 4, from: 40, to, tone: 'violet', ...o });
const cdc = (o = {}) => box(722, 200, 'CDC / Outbox', { icon: 'stream', tone: 'pink', w: 148, ...o });
const info = (title, lines, o = {}) => panel(576, 424, title, lines, { w: 344, ...o });

// Links: shoppers → app → cache / db; admin → db / cache / app; db → cdc → cache.
const req = link('shoppers', 'app', { label: 'GET' });
const toCache = link('app', 'cache', { label: 'look up', fromSide: 'r', fromShift: -10, toSide: 'l', toShift: -6, labelAt: 0.5 });
const toDb = (o = {}) => link('app', 'db', { label: 'on miss', fromSide: 'r', fromShift: 12, toSide: 'l', toShift: -12, mid: 0.25, labelAt: 0.80, ...o });
const writeDb = (o = {}) => link('admin', 'db', { label: 'UPDATE', fromSide: 'r', fromShift: 0, toSide: 'l', toShift: 14, mid: 0.55, labelAt: 0.24, ...o });
const dualDel = (o = {}) => link('admin', 'cache', { label: 'DEL A', fromSide: 't', fromShift: 36, toSide: 'b', toShift: -74, mid: 0.68, labelAt: 0.74, tone: 'amber', ...o });
const toCdc = (o = {}) => link('db', 'cdc', { label: 'WAL', fromSide: 'r', fromShift: -10, toSide: 'l', toShift: 14, mid: 0.50, labelAt: 0.50, tone: 'pink', ...o });
const cdcInval = (o = {}) => link('cdc', 'cache', { label: 'DEL A', fromSide: 't', toSide: 'r', labelAt: 0.72, tone: 'amber', ...o });
const admRefresh = (o = {}) => link('admin', 'app', { label: 'refresh', fromSide: 't', toSide: 'b', labelAt: 0.50, ...o });

const reads = (missWeight = 0.05, rate = 2.8) => ({
  paths: [
    { path: ['req', 'toCache'], weight: 1 - missWeight },
    { path: ['req', 'toCache', '-toCache', 'toDb'], weight: missWeight },
  ],
  pick: 'weights',
  kind: 'query',
  bounce: true,
  back: 'ack',
  rate,
});

const settledScene = scene(
  {
    shoppers: shoppers(),
    app: app(),
    admin: admin({ tags: [tag('session v43', 'green')] }),
    cache: cache(),
    entries: entries('ABCDE', { marks: [mark(0, 'v43', 'green')] }),
    db: db({ sub: 'Postgres · WAL', load: 0.08 }),
    wal: wal(44, { keys: ['B', 'C', 'A', 'A'], marks: [mark(44, 'caught up', 'green')] }),
    cdc: cdc({ sub: 'Debezium · 80 ms' }),
    info: info('Session version bypass', [
      '  Admin cookie: min_ver = 43',
      '  Cache holds v42 → 42 < 43 (skip)',
      '+ Read DB → 17.90 (v43), warm cache',
      '# other shoppers still hit cache',
    ]),
  },
  {
    req,
    toCache,
    toDb: toDb(),
    writeDb: writeDb(),
    toCdc: toCdc({ label: 'LSN' }),
    cdcInval: cdcInval({ label: 'guard v43' }),
    admRefresh: admRefresh({ label: 'min v43', tone: 'green' }),
  },
  [
    reads(),
    { path: ['writeDb'], kind: 'record', rate: 0.5 },
    { path: ['toCdc'], kind: 'cdc', rate: 0.5 },
    { path: ['cdcInval'], kind: 'inval', rate: 0.5 },
    { path: ['admRefresh', 'toDb'], kind: 'query', bounce: true, back: 'ack', rate: 0.8 },
  ],
);

export default {
  id: 'cdc-invalidation',
  title: 'Event-Driven Invalidation with CDC, Outbox & Leases',
  summary: 'Fix dual-write crashes with Outbox and WAL CDC, then block slow-reader races with versions and leases.',
  minutes: 10,
  level: 'intermediate',
  metrics: [
    { key: 'lostInvals', label: 'Lost invalidations', better: 'lower' },
    { key: 'staleCopy', label: 'Stale entries', better: 'lower' },
    { key: 'invalLag', label: 'Invalidation lag', unit: 'ms', better: 'lower' },
    { key: 'dbLoad', label: 'Database load', unit: 'q/s', better: 'lower' },
  ],
  legend: [
    ['query', 'read request'],
    ['ack', 'response'],
    ['record', 'DB write'],
    ['cdc', 'CDC / outbox event'],
    ['inval', 'invalidation'],
    ['fail', 'lost / rejected'],
  ],
  goals: [
    { text: 'Why a dual write fails if a crash lands between DB commit and DEL', step: 2 },
    { text: 'Transactional outbox: committing changes and invalidations together', step: 3 },
    { text: 'Change data capture (CDC) from the Postgres WAL LSN stream', step: 4 },
    { text: 'Blocking slow-reader SETs with monotonic version checks', step: 6 },
    { text: 'How cache leases invalidate stale miss tokens inside the cache', step: 7 },
    { text: 'Closing async CDC lag with session version tokens', step: 9 },
  ],
  quiz: [
    {
      q: 'The team replaces direct dual-write <code>DEL</code> calls with a Postgres transactional outbox and Debezium <code>pgoutput</code> CDC. An Admin pod crashes 5 ms after SQL <code>COMMIT</code>. What happens to product A’s cache entry?',
      options: [
        'It stays stale until the 60 s TTL runs out because the worker died',
        'Debezium still reads the committed WAL LSN and deletes product A',
        'Postgres rolls back the price change when the cache delete fails',
        'The outbox polling query stalls until a new Admin pod starts up',
      ],
      answer: 1,
      why: 'Because the price update and outbox or WAL record committed atomically in Postgres, the committed LSN is durable on disk. Debezium streams it independently of the crashed Admin pod.',
    },
    {
      q: 'CDC streams every price edit reliably, yet product A occasionally reverts to an old price for up to 60 s. What causes this, and how does a monotonic version guard stop it?',
      options: [
        'Debezium replays old WAL segments on restart; raise the cache TTL',
        'Dual writes fire out of order; switch from DEL to blind SET',
        'Logical decoding drops deletes under load; poll the outbox table',
        'A slow reader writes v41 after CDC invalidates at v42; reject v41 < 42',
      ],
      answer: 3,
      why: 'A reader that fetched v41 before the write can pause and run a late <code>SET</code> after CDC invalidates A at LSN 42. Rejecting writes older than the monotonic <code>min_ver = 42</code> floor blocks <code>v41</code> while allowing fresh <code>v42</code> reads.',
    },
    {
      q: 'With Facebook-style Memcache leases, Product page gets lease token <code>881</code> on a miss for A. Before it finishes querying Postgres, CDC deletes A. What happens when Product page sends <code>SET</code> with token <code>881</code>?',
      options: [
        'The cache invalidated token 881 on delete and rejects the stale SET',
        'The cache accepts the SET and asks Debezium to replay the WAL LSN',
        'Product page holds a 10 s write lock, so CDC’s delete is blocked',
        'Memcache converts the stale SET into an atomic DELEX IFEQ command',
      ],
      answer: 0,
      why: 'When a delete arrives, the cache marks active miss lease tokens for that key invalid. Any slow reader returning later with token <code>881</code> has its stale <code>SET</code> rejected.',
    },
    {
      q: 'Async WAL CDC normally invalidates Valkey within 80 ms, yet Admin sees the old price immediately after saving an edit. What fixes read-your-own-write without blocking every update on cache acks?',
      options: [
        'Set cache TTL to 0 s globally whenever any admin edits a price',
        'Wait for every replica and cache shard ack before SQL COMMIT',
        'Attach the commit version to Admin’s session to bypass older copies',
        'Disable Debezium logical decoding and run synchronous dual writes',
      ],
      answer: 2,
      why: 'Returning the commit version (or LSN) in Admin’s session lets Product page spot when the cached copy is older (e.g., <code>42 &lt; 43</code>) and bypass the cache only for that writer’s request.',
    },
  ],
  steps: [
    {
      short: 'Two writes',
      chapter: 'setup',
      title: 'Two writes per price change',
      body: [
        'Shoppers browse the catalog via cache-aside reads against Valkey (60 s TTL). In this example, 600 req/s at a 95% hit rate send 30 miss q/s to Postgres. Periodic 60 s TTL reloads add ~3 q/s for 33 q/s total.',
        'When Admin lowers product A from 24.90 to 19.90, it updates Postgres first and then sends <code>DEL product:A</code> to the cache. When both networks stay healthy, the delete lands in 2 ms.',
      ],
      metrics: { lostInvals: 0, staleCopy: 0, invalLag: 2, dbLoad: 33 },
      scene: scene(
        {
          shoppers: shoppers(),
          app: app(),
          admin: admin(),
          cache: cache(),
          entries: entries('ABCDE', { cells: { 0: 'gone' } }),
          db: db({ load: 0.08 }),
          info: info('Healthy update path', [
            '  1. Admin: UPDATE A = 19.90',
            '  2. Admin: DEL product:A',
            '+ both succeed in ~2 ms',
            '# next read reloads 19.90',
          ]),
        },
        { req, toCache, toDb: toDb(), writeDb: writeDb(), dualDel: dualDel() },
        [reads(), { path: ['writeDb'], kind: 'record', rate: 0.5 }, { path: ['dualDel'], kind: 'inval', rate: 0.5 }],
      ),
    },
    {
      short: 'Crash gap',
      chapter: 'problem',
      title: 'A crash between two writes loses the delete',
      body: [
        'Updating Postgres and then calling <code>DEL</code> on a separate cache is a <span class="term">dual write</span>. No shared transaction ties the two networks together.',
        'Admin commits <code>19.90</code> in Postgres, then crashes or hits a timeout before sending <code>DEL product:A</code>. Valkey never hears about the edit, so shoppers see stale <code>24.90</code> for the full 60 s TTL (60,000 ms).',
      ],
      callout: { kind: 'warn', text: 'In-memory retries cannot help once the writer process dies right after SQL commit.' },
      changes: [
        '~ Admin crashes after SQL commit',
        '~ DEL product:A fails in flight',
        '~ Product A stays stale (24.90) in cache',
        '~ Lost invalidations 0 → 1',
        '~ Stale entries 0 → 1',
        '~ Invalidation lag 2 → 60,000 ms',
      ],
      metrics: { lostInvals: { v: 1, tone: 'bad' }, staleCopy: { v: 1, tone: 'bad' }, invalLag: { v: 60000, tone: 'bad' }, dbLoad: 33 },
      scene: scene(
        {
          shoppers: shoppers(),
          app: app(),
          admin: admin({ state: 'down', tags: [tag('crashed after COMMIT', 'red')] }),
          cache: cache(),
          entries: entries('ABCDE', { cells: { 0: 'hot' } }),
          db: db({ load: 0.08 }),
          info: info('Dual-write failure', [
            '  1. Admin: UPDATE A = 19.90 ✓',
            '! 2. Admin process crashes ✕',
            '! 3. DEL product:A never sent',
            '! cache serves 24.90 for 60 s',
          ]),
        },
        { req, toCache, toDb: toDb(), writeDb: writeDb(), dualDel: dualDel({ style: 'fail', label: 'DEL lost' }) },
        [reads(), { path: ['writeDb'], kind: 'record', rate: 0.4 }, { path: ['dualDel'], kind: 'fail', rate: 0.6 }],
      ),
    },
    {
      short: 'Outbox',
      chapter: 'solution',
      title: 'Transactional outbox: one atomic commit',
      body: [
        'Do not call the cache from the price writer. Use a <span class="term">transactional outbox</span>: update <code>products</code> and insert an invalidation event into an <code>outbox</code> table in one ACID transaction.',
        'If the writer crashes right after <code>COMMIT</code>, the outbox row is durable on disk. An async relay polls committed outbox rows and sends <code>DEL product:A</code> within about 120 ms.',
      ],
      changes: [
        '+ CDC / Outbox relay worker',
        '− Direct Admin → Cache DEL link',
        '~ Admin recovers and writes outbox',
        '~ Lost invalidations 1 → 0, stale entries 1 → 0',
        '~ Invalidation lag 60,000 → 120 ms',
      ],
      metrics: { lostInvals: 0, staleCopy: 0, invalLag: 120, dbLoad: 33 },
      scene: scene(
        {
          shoppers: shoppers(),
          app: app(),
          admin: admin(),
          cache: cache(),
          entries: entries('ABCDE', { cells: { 0: 'gone' } }),
          db: db({ sub: 'Postgres + outbox', load: 0.08 }),
          cdc: cdc({ sub: 'outbox relay' }),
          info: info('Transactional Outbox SQL', [
            '  BEGIN;',
            '  UPDATE products SET price=19.90;',
            '+ INSERT INTO outbox(key, ver);',
            '  COMMIT;  -- both or neither',
          ]),
        },
        { req, toCache, toDb: toDb(), writeDb: writeDb(), toCdc: toCdc({ label: 'outbox' }), cdcInval: cdcInval() },
        [reads(), { path: ['writeDb'], kind: 'record', rate: 0.5 }, { path: ['toCdc'], kind: 'cdc', rate: 0.5 }, { path: ['cdcInval'], kind: 'inval', rate: 0.5 }],
      ),
    },
    {
      short: 'WAL CDC',
      chapter: 'technique',
      title: 'Postgres WAL change data capture (CDC)',
      body: [
        'Polling an outbox table adds query overhead under heavy writes. Instead, <span class="term">change data capture</span> (CDC) tails Postgres’s append-only <span class="term">WAL</span> (Write-Ahead Log) directly.',
        'With <code>wal_level = logical</code> and the built-in <code>pgoutput</code> plugin, Debezium streams every committed change in strict <span class="term">LSN</span> (Log Sequence Number) order. Invalidation lag drops to 80 ms.',
      ],
      callout: { kind: 'tip', text: 'A logical replication slot tracks the last confirmed LSN, so CDC resumes from the exact byte after a restart without losing deletes.' },
      changes: [
        '+ WAL LSN stream (offsets 40–42)',
        '~ CDC / Outbox switched to Debezium pgoutput',
        '~ Invalidation lag 120 → 80 ms',
      ],
      metrics: { lostInvals: 0, staleCopy: 0, invalLag: 80, dbLoad: 33 },
      scene: scene(
        {
          shoppers: shoppers(),
          app: app(),
          admin: admin(),
          cache: cache(),
          entries: entries('ABCDE', { cells: { 0: 'gone' } }),
          db: db({ sub: 'Postgres · WAL', load: 0.08 }),
          wal: wal(43, { keys: ['B', 'C', 'A'], cells: { 42: 'hot' }, marks: [mark(42, 'LSN 42', 'pink')] }),
          cdc: cdc({ sub: 'Debezium CDC' }),
          info: info('Logical WAL decoding', [
            '  wal_level = logical (pgoutput)',
            '> LSN 42: products.A → 19.90',
            '+ Debezium emits DEL product:A',
            '# zero outbox polling queries',
          ]),
        },
        { req, toCache, toDb: toDb(), writeDb: writeDb(), toCdc: toCdc({ label: 'LSN' }), cdcInval: cdcInval() },
        [reads(), { path: ['writeDb'], kind: 'record', rate: 0.5 }, { path: ['toCdc'], kind: 'cdc', rate: 0.5 }, { path: ['cdcInval'], kind: 'inval', rate: 0.5 }],
      ),
    },
    {
      short: 'Slow race',
      chapter: 'problem',
      title: 'A slow reader can still restore stale data',
      body: [
        'Reliable CDC deletes fix lost invalidations, not concurrent reads. A slow reader misses on product A, fetches old <code>24.90</code> from Postgres, and pauses during a GC stall.',
        'Meanwhile, Admin commits <code>19.90</code> at LSN 42 and CDC deletes A from Valkey. The reader then wakes up and runs a blind <code>SET product:A 24.90</code>, putting stale data back for up to 60 s.',
      ],
      changes: [
        '+ Slow reader pauses with old 24.90',
        '~ Product A poisoned back to 24.90',
        '~ Stale entries 0 → 1',
        '~ Invalidation lag 80 → 60,000 ms',
      ],
      metrics: { lostInvals: 0, staleCopy: { v: 1, tone: 'bad' }, invalLag: { v: 60000, tone: 'bad' }, dbLoad: 33 },
      scene: scene(
        {
          shoppers: shoppers(),
          app: app({ tags: [tag('slow reader (24.90)', 'red')] }),
          admin: admin(),
          cache: cache(),
          entries: entries('ABCDE', { cells: { 0: 'hot' } }),
          db: db({ sub: 'Postgres · WAL', load: 0.08 }),
          wal: wal(43, { keys: ['B', 'C', 'A'], cells: { 42: 'hot' }, marks: [mark(42, 'LSN 42', 'pink')] }),
          cdc: cdc({ sub: 'Debezium CDC' }),
          info: info('Slow-reader race (still open)', [
            '  1  Reader: miss A, reads 24.90',
            '  2  Admin:  commits 19.90 (LSN 42)',
            '  3  CDC:    DEL product:A',
            '! 4  Reader: blind SET 24.90 back',
          ]),
        },
        { req, toCache, toDb: toDb(), writeDb: writeDb(), toCdc: toCdc({ label: 'LSN' }), cdcInval: cdcInval() },
        [reads(0.15, 2.5), { path: ['writeDb'], kind: 'record', rate: 0.4 }, { path: ['toCdc'], kind: 'cdc', rate: 0.4 }, { path: ['cdcInval'], kind: 'inval', rate: 0.4 }],
      ),
    },
    {
      short: 'Versions',
      chapter: 'solution',
      title: 'Monotonic versions reject stale writes',
      body: [
        'Attach a <span class="term">monotonic version</span> (a strictly increasing row counter or WAL LSN) to every read and invalidation. Here the slow reader fetched version 41 while CDC saw version 42.',
        'You can put the version in the key (<code>product:A:v42</code>). Or run an atomic Lua guard on <code>SET</code> that keeps a <code>min_ver = 42</code> floor and rejects older writes (<code>41 &lt; 42</code>).',
      ],
      callout: { kind: 'tip', text: 'For conditional deletes without Lua, Valkey 9.2+ and Redis 8.4+ add <code>DELEX key IFEQ &lt;val&gt;</code>. Use it to release lock tokens or delete only a superseded value.' },
      changes: [
        '~ Product page carries slow reader v41',
        '~ Cache enforces monotonic min_ver=42 Lua guard',
        '~ Stale 24.90 (v41) SET rejected',
        '~ Stale entries 1 → 0',
        '~ Invalidation lag 60,000 → 80 ms',
      ],
      metrics: { lostInvals: 0, staleCopy: 0, invalLag: 80, dbLoad: 33 },
      scene: scene(
        {
          shoppers: shoppers(),
          app: app({ tags: [tag('SET v41 rejected', 'green')] }),
          admin: admin(),
          cache: cache(),
          entries: entries('ABCDE', { cells: { 0: 'gone' }, marks: [mark(0, 'min v42', 'teal')] }),
          db: db({ sub: 'Postgres · WAL', load: 0.08 }),
          wal: wal(43, { keys: ['B', 'C', 'A'], cells: { 42: 'hot' }, marks: [mark(42, 'LSN 42', 'pink')] }),
          cdc: cdc({ sub: 'Debezium CDC', tags: [tag('guard v42', 'teal')] }),
          info: info('Lua monotonic version guard', [
            '  cached floor: min_ver = 42',
            '! slow reader tries SET (v41)',
            '+ 41 < 42 → write rejected',
            '# fresh miss (v42 >= 42) fills A',
          ]),
        },
        { req, toCache, toDb: toDb(), writeDb: writeDb(), toCdc: toCdc({ label: 'LSN' }), cdcInval: cdcInval({ label: 'guard v42' }) },
        [reads(), { path: ['writeDb'], kind: 'record', rate: 0.5 }, { path: ['toCdc'], kind: 'cdc', rate: 0.5 }, { path: ['cdcInval'], kind: 'inval', rate: 0.5 }],
      ),
    },
    {
      short: 'Leases',
      chapter: 'technique',
      title: 'Cache leases drop stale tokens automatically',
      body: [
        'A cache <span class="term">lease</span> issues a 64-bit token on a miss that authorizes the reader’s <code>SET</code> until a delete invalidates it. This prevents stale writes without versioned keys or Lua scripts.',
        'If a CDC delete arrives before that reader returns, the cache invalidates its <span class="term">lease token</span> and rejects the delayed <code>SET</code> cleanly.',
      ],
      callout: { kind: 'insight', text: 'Facebook’s Memcache (Nishtala et al., NSDI 2013) issues one lease per key every 10 s. That single token blocks stale <code>SET</code>s and cuts herd rebuilds at once.' },
      changes: [
        '~ Product page holds lease tok=881',
        '~ CDC invalidates tok=881 on delete',
        '~ Cache rejects stale SET (tok=881)',
      ],
      metrics: { lostInvals: 0, staleCopy: 0, invalLag: 80, dbLoad: 33 },
      scene: scene(
        {
          shoppers: shoppers(),
          app: app({ tags: [tag('lease tok=881', 'amber')] }),
          admin: admin(),
          cache: cache(),
          entries: entries('ABCDE', { cells: { 0: 'gone' }, marks: [mark(0, 'tok 881 ✕', 'amber')] }),
          db: db({ sub: 'Postgres · WAL', load: 0.08 }),
          wal: wal(43, { keys: ['B', 'C', 'A'], cells: { 42: 'hot' }, marks: [mark(42, 'LSN 42', 'pink')] }),
          cdc: cdc({ sub: 'Debezium CDC', tags: [tag('invalidated tok', 'pink')] }),
          info: info('Memcache Lease handshake', [
            '  1. Miss → cache issues tok=881',
            '  2. CDC DEL invalidates tok=881',
            '! 3. Slow SET(tok=881) → rejected',
            '# Nishtala et al., NSDI 2013',
          ]),
        },
        { req, toCache, toDb: toDb(), writeDb: writeDb(), toCdc: toCdc({ label: 'LSN' }), cdcInval: cdcInval({ label: 'DEL A' }) },
        [reads(), { path: ['writeDb'], kind: 'record', rate: 0.5 }, { path: ['toCdc'], kind: 'cdc', rate: 0.5 }, { path: ['cdcInval'], kind: 'inval', rate: 0.5 }],
      ),
    },
    {
      short: 'CDC lag',
      chapter: 'tradeoff',
      title: 'Async CDC lag breaks read-your-own-write',
      body: [
        'Async pipelines keep writes fast, but create <span class="term">invalidation lag</span>: the delay between a database commit and the cache delete. Under a write burst here, CDC trails Postgres by 150 ms.',
        'Admin lowers A to 17.90 (LSN 43) and reloads right away, expecting <span class="term">read-your-own-write</span> (seeing your own committed update immediately). Because the CDC delete is still in flight, Valkey still returns 19.90.',
      ],
      callout: { kind: 'warn', text: 'Most shoppers tolerate 150 ms of lag, but the editor who just clicked Save expects to see 17.90 at once.' },
      changes: [
        '+ Admin refreshes Product page after save',
        '+ LSN 43 committed, CDC lags by 150 ms',
        '− Product page and CDC tags',
        '~ Product A cached at 19.90 during lag',
        '~ Stale entries 0 → 1',
        '~ Invalidation lag 80 → 150 ms',
      ],
      metrics: { lostInvals: 0, staleCopy: { v: 1, tone: 'warn' }, invalLag: { v: 150, tone: 'warn' }, dbLoad: 33 },
      scene: scene(
        {
          shoppers: shoppers(),
          app: app(),
          admin: admin({ tags: [tag('sees old 19.90!', 'amber')] }),
          cache: cache(),
          entries: entries('ABCDE', { cells: { 0: 'hot' } }),
          db: db({ sub: 'Postgres · WAL', load: 0.08 }),
          wal: wal(44, { keys: ['B', 'C', 'A', 'A'], cells: { 43: 'hot' }, marks: [mark(43, 'LSN 43', 'pink')] }),
          cdc: cdc({ sub: 'lagging 150 ms' }),
          info: info('Read-your-own-write gap', [
            '  t=0 ms    Admin saves 17.90 (v43)',
            '! t=20 ms   Admin GET hits v42 (19.90)',
            '  t=150 ms  CDC DEL arrives (too late)',
            '# async WAL replay takes 50–200 ms',
          ]),
        },
        { req, toCache, toDb: toDb(), writeDb: writeDb(), toCdc: toCdc({ label: 'LSN' }), cdcInval: cdcInval({ style: 'dashed' }), admRefresh: admRefresh() },
        [
          reads(),
          { path: ['writeDb'], kind: 'record', rate: 0.5 },
          { path: ['toCdc'], kind: 'cdc', rate: 0.4 },
          { path: ['cdcInval'], kind: 'inval', rate: 0.3 },
          { path: ['admRefresh', 'toCache'], kind: 'query', bounce: true, back: 'ack', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Session LSN',
      chapter: 'solution',
      title: 'Session version tokens close the lag gap',
      body: [
        'You do not need synchronous writes for everyone to fix Admin’s refresh. When Postgres commits an edit, it returns the commit LSN (or version 43) in Admin’s session cookie or token.',
        'On Admin’s reload, Product page checks the cached entry’s version. Because cached version 42 is older than session 43, it bypasses the cache once, loads 17.90, and adds only 1 q/s.',
      ],
      changes: [
        '~ Admin sends session token minVer=43',
        '~ Product page bypasses stale v42 → DB',
        '~ Product A fresh at 17.90 (v43)',
        '~ Stale entries 1 → 0, invalidation lag 150 → 80 ms',
        '~ Database load 33 → 34 q/s (editor bypass)',
      ],
      metrics: { lostInvals: 0, staleCopy: 0, invalLag: 80, dbLoad: { v: 34, tone: 'none' } },
      scene: settledScene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Reliable invalidation from commit to cache',
      body: [
        '<ul class="takeaways"><li><b>Dual writes lose deletes:</b> a crash or timeout between SQL commit and cache <code>DEL</code> leaves stale copies until TTL.</li><li><b>Transactional outbox &amp; WAL CDC:</b> Postgres <code>pgoutput</code> + Debezium stream committed LSNs reliably with zero polling.</li><li><b>Slow-reader races remain:</b> a delayed reader can still write an old value back after CDC deletes the key.</li><li><b>Guard stale writes:</b> use versioned keys, monotonic Lua guards, or Memcache leases; use <code>DELEX</code> for conditional deletes.</li><li><b>Close async lag:</b> pass a session version token so writers bypass older cache entries and read their own edits.</li></ul>',
      ],
      callout: { kind: 'next', text: 'Next up: <b>HTTP Caching (RFC 9111): Freshness, Validation &amp; Vary</b>. Move caching onto the wire with standard browser and CDN headers.' },
      metrics: { lostInvals: 0, staleCopy: 0, invalLag: 80, dbLoad: { v: 34, tone: 'none' } },
      scene: settledScene,
    },
  ],
};
