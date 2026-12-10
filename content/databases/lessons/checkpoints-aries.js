import { box, log, zone, panel, link, tag, mark, scene } from '../../../engine/kit.js';

// Shared Meridian Pay cast (icons & tones fixed per notes/databases/plan.md).
const checkout = (o = {}) => box(82, 102, 'Checkout', { icon: 'card', tone: 'orange', sub: 'live payouts', ...o });
const settlement = (o = {}) => box(82, 224, 'Settlement', { icon: 'bank', tone: 'green', sub: 'ledger updates', ...o });

const poolZone = (o = {}) =>
  zone(330, 98, 272, 156, 'Buffer Pool', { tone: 'blue', sub: 'shared_buffers', ...o });
const frames = (to, keys, o = {}) =>
  log(330, 114, 'shared_buffers', {
    labelAt: 'top',
    slots: 6,
    to,
    keys,
    offsets: false,
    tone: 'teal',
    ...o,
  });

const diskZone = (o = {}) =>
  zone(658, 98, 264, 156, 'Data Files', { tone: 'teal', sub: '8 KiB pages', ...o });
const ssd = (o = {}) =>
  box(658, 114, 'Heap Pages', { icon: 'disk', tone: 'teal', sub: 'on NVMe SSD', ...o });

const checkpointer = (o = {}) =>
  box(526, 248, 'Checkpointer', { icon: 'disk', tone: 'teal', sub: 'flush dirty → SSD', ...o });

const walZone = (o = {}) =>
  zone(336, 408, 340, 158, 'Disk · pg_wal', { tone: 'amber', sub: '16 MiB segments', ...o });
const wal = (from, to, keys, o = {}) =>
  log(342, 415, 'pg_wal', {
    labelAt: 'top',
    slots: 9,
    from,
    to,
    keys,
    tone: 'orange',
    ...o,
  });

const c2ram = (o = {}) =>
  link('checkout', 'frames', { label: 'RAM', fromSide: 'r', toSide: 'l', fromShift: -8, toShift: -14, labelAt: 0.22, ...o });
const s2ram = (o = {}) =>
  link('settlement', 'frames', { fromSide: 'r', toSide: 'l', fromShift: -10, toShift: 10, mid: 0.48, ...o });
const c2wal = (o = {}) =>
  link('checkout', 'wal', { label: 'WAL', fromSide: 'r', toSide: 'l', fromShift: 12, toShift: -10, mid: 0.25, labelAt: 0.62, ...o });
const s2wal = (o = {}) =>
  link('settlement', 'wal', { fromSide: 'b', toSide: 'l', toShift: 10, ...o });

const ram2cp = (o = {}) =>
  link('frames', 'checkpointer', { label: 'dirty', fromSide: 'r', toSide: 't', toShift: -18, labelAt: 0.20, ...o });
const cp2ssd = (o = {}) =>
  link('checkpointer', 'ssd', { label: 'flush', fromSide: 'r', toSide: 'b', labelAt: 0.68, ...o });
const cp2wal = (o = {}) =>
  link('checkpointer', 'wal', { label: 'REDO LSN', fromSide: 'b', toSide: 'r', labelAt: 0.62, ...o });

const steadyScene = scene(
  {
    checkout: checkout({ tags: [tag('smooth latency', 'green')] }),
    settlement: settlement(),
    poolZone: poolZone(),
    frames: frames(6, 'ABCDEF', {
      cells: { '4-5': 'open' },
      marks: [mark(4, 'flushed A–D', 'teal', 'bottom')],
    }),
    diskZone: diskZone(),
    ssd: ssd({ load: 0.35, tags: [tag('steady 35% I/O', 'teal')] }),
    checkpointer: checkpointer({
      sub: 'paced over 0.9× interval',
      tags: [tag('pg_stat_checkpointer', 'teal')],
    }),
    walZone: walZone(),
    wal: wal(6, 14, 'BEFABCAA', {
      cells: { 12: 'hot' },
      marks: [mark(7, 'REDO LSN', 'teal'), mark(12, '8 KiB FPW', 'orange', 'bottom')],
    }),
    infoPanel: panel(672, 408, 'PG 17.12 steady durability', [
      '> checkpoint_timeout = 300 s',
      '> completion_target = 0.9',
      '> full_page_writes = on',
      '+ pg_xact tracks XID status',
    ]),
  },
  {
    c2ram: c2ram(),
    s2ram: s2ram(),
    c2wal: c2wal(),
    s2wal: s2wal(),
    ram2cp: ram2cp({ label: 'paced' }),
    cp2ssd: cp2ssd({ label: 'smooth I/O' }),
    cp2wal: cp2wal({ style: 'dashed' }),
  },
  [
    { path: ['c2ram'], kind: 'record', keys: ['E', 'F'], rate: 1.1 },
    { path: ['c2wal'], kind: 'wal', keys: ['E', 'F'], rate: 1.1 },
    { path: ['s2ram'], kind: 'record', keys: ['C', 'D'], rate: 0.7 },
    { path: ['s2wal'], kind: 'wal', keys: ['C', 'D'], rate: 0.7 },
    { path: ['ram2cp', 'cp2ssd'], kind: 'page', rate: 0.6 },
    { path: ['cp2wal'], kind: 'meta', rate: 0.3 },
  ],
);

export default {
  id: 'checkpoints-aries',
  title: 'Checkpoints, Undo/Redo & ARIES Recovery',
  summary: 'How fuzzy checkpoints, full-page writes, and ARIES recovery bound crash restart time and stop torn pages.',
  minutes: 11,
  level: 'intermediate',
  metrics: [
    { key: 'recoveryS', label: 'Recovery time', unit: 's', better: 'lower' },
    { key: 'walMb', label: 'WAL retained', unit: 'MiB', better: 'lower' },
    { key: 'torn', label: 'Torn pages', better: 'lower' },
    { key: 'undone', label: 'Uncommitted undone' },
  ],
  legend: [
    ['record', 'RAM page edit'],
    ['wal', 'WAL append / replay'],
    ['page', '8 KiB page flush'],
    ['meta', 'checkpoint / REDO LSN'],
    ['abort', 'undo / CLR'],
    ['fail', 'crash / torn I/O'],
  ],
  goals: [
    { text: 'Why unbounded WAL growth stretches crash recovery to minutes', step: 2 },
    { text: 'How a checkpoint flushes dirty pages and bounds WAL retention', step: 3 },
    { text: 'Why fuzzy checkpoints pace writes across checkpoint_completion_target', step: 5 },
    { text: 'How full-page writes protect 8 KiB pages against torn-page crashes', step: 7 },
    { text: 'How ARIES runs Analysis, Redo, and Undo under steal/no-force', step: 9 },
    { text: 'How checkpoint frequency trades restart speed against WAL volume', step: 10 },
  ],
  quiz: [
    {
      q: 'Meridian Pay sets <code>checkpoint_completion_target = 0.9</code> on a 300 s interval. If power fails halfway through a fuzzy checkpoint while Checkout keeps updating hot pages, where must WAL replay begin?',
      options: [
        'At the latest transaction commit LSN written just before power dropped',
        'At the LSN of the last dirty page flushed just before power cut',
        'At the REDO LSN recorded when the fuzzy checkpoint began flushing',
        'At LSN 0 because uncommitted dirty pages remain inside shared_buffers',
      ],
      answer: 2,
      why: 'A fuzzy checkpoint logs its REDO LSN before pacing writes over 270 s. Replay starts from that earlier REDO pointer so edits made while pages were flushing are never missed.',
    },
    {
      q: 'Power cuts while PostgreSQL flushes an 8 KiB heap page over 4 KiB disk sectors, leaving half new bytes and half old bytes. Why can normal incremental WAL delta records not fix this page?',
      options: [
        'Deltas assume an intact page image, whereas full_page_writes restores the whole 8 KiB page',
        'Incremental WAL deltas only protect index pages and never log changes made to heap tuples',
        'Torn pages trigger immediate page splits that rewrite every line pointer on reboot',
        'PostgreSQL skips fsync during checkpoints unless full_page_writes is turned off',
      ],
      answer: 0,
      why: 'Applying an incremental delta onto a half-updated page corrupts headers and tuple pointers. With <code>full_page_writes = on</code>, the first WAL edit after a checkpoint stores the full 8 KiB image to overwrite torn bytes cleanly.',
    },
    {
      q: 'During ARIES recovery after a crash, why does the Redo phase replay logged edits from uncommitted Settlement transaction <code>T2</code> before the Undo phase rolls <code>T2</code> back?',
      options: [
        'Redo permanently commits T2 balances unless Undo finds a matching savepoint',
        'PostgreSQL has no pg_xact bitmap and relies on Redo to delete dead tuples',
        'Skipping T2 during Redo would force the buffer pool to pin every frame indefinitely',
        'Repeating history restores exact page LSNs so Undo rolls back T2 cleanly',
      ],
      answer: 3,
      why: 'ARIES repeats history so every disk page reaches the exact state and page LSN from before the crash. Only then can Undo cleanly revert uncommitted changes using Compensation Log Records.',
    },
    {
      q: 'After repeating history in WAL recovery, how does PostgreSQL handle an open uncommitted transaction differently from classic ARIES engines like InnoDB?',
      options: [
        'It rewrites all heap pages backward via physical undo records before opening ports',
        'It leaves the XID uncommitted in pg_xact bitmaps and lets vacuum clean dead tuples',
        'It deletes the uncommitted transaction’s WAL segment from pg_wal during Analysis',
        'It blocks all Checkout reads until a new fuzzy checkpoint removes the dead rows',
      ],
      answer: 1,
      why: 'Because PostgreSQL stores multiple tuple versions (MVCC) and tracks commit status in <code>pg_xact</code>, rows from an uncommitted XID stay invisible to readers until vacuum removes them, avoiding physical Undo logs.',
    },
    {
      q: 'To cut crash recovery from 45 s to 10 s, an engineer lowers <code>checkpoint_timeout</code> from 300 s to 30 s on a write-heavy Meridian Pay cluster. What unintended problem appears?',
      options: [
        'Torn pages double because 30 s intervals disable full_page_writes automatically',
        'Buffer pool hits drop to 0% because every checkpoint clears shared_buffers',
        'Frequent checkpoints reset FPW tracking, bloating pg_wal with repeated 8 KiB images',
        'Read queries wait 30 s on every select while pg_stat_checkpointer locks heap pages',
      ],
      answer: 2,
      why: 'Each checkpoint starts a fresh cycle where the first change to any page logs a full 8 KiB image. Shortening checkpoints causes hot pages to emit full-page writes far more often, inflating WAL churn and disk I/O.',
    },
  ],
  steps: [
    {
      short: 'Unbounded WAL',
      chapter: 'setup',
      title: 'Writes append to pg_wal while dirty pages stay in RAM',
      body: [
        'Meridian Pay processes live payouts from Checkout and batch updates from Settlement. Each change updates a page in <code>shared_buffers</code> (128 MiB default) and appends a record to <code>pg_wal</code>.',
        'Because <code>pg_wal</code> writes sequentially while heap pages update lazily in RAM, commits stay fast. Dirty pages accumulate in memory while 16 MiB WAL segments keep growing in <code>pg_wal</code>.',
      ],
      callout: {
        kind: 'insight',
        text: 'Appending to the WAL secures commits without immediate heap flushes, but leaving old WAL segments forever creates a ticking startup problem.',
      },
      metrics: { recoveryS: 60, walMb: 512, torn: 0, undone: 0 },
      scene: scene(
        {
          checkout: checkout(),
          settlement: settlement(),
          poolZone: poolZone(),
          frames: frames(4, 'ABCD', {
            cells: { '0-3': 'open' },
            marks: [mark(0, '4 dirty', 'orange', 'bottom')],
          }),
          diskZone: diskZone(),
          ssd: ssd({ sub: 'stale on SSD', tags: [tag('not flushed yet', 'slate')] }),
          walZone: walZone(),
          wal: wal(0, 6, 'ABACAD', {
            marks: [mark(0, 'LSN 0', 'slate'), mark(6, 'write LSN', 'orange')],
          }),
          infoPanel: panel(672, 408, 'Unbounded growth', [
            '+ pg_wal appends every commit',
            '  dirty A–D stay in RAM',
            '# old WAL segments never drop',
            '# 16 MiB files keep piling up',
          ]),
        },
        {
          c2ram: c2ram(),
          s2ram: s2ram(),
          c2wal: c2wal(),
          s2wal: s2wal(),
          ram2ssd: link('frames', 'ssd', { label: 'no flush', fromSide: 'r', toSide: 'l', style: 'off' }),
        },
        [
          { path: ['c2ram'], kind: 'record', keys: ['A', 'C'], rate: 1.1 },
          { path: ['c2wal'], kind: 'wal', keys: ['A', 'C'], rate: 1.1 },
          { path: ['s2ram'], kind: 'record', keys: ['B', 'D'], rate: 0.7 },
          { path: ['s2wal'], kind: 'wal', keys: ['B', 'D'], rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Slow restart',
      chapter: 'problem',
      title: 'Without bounds, crash recovery replays the entire WAL',
      body: [
        'Hours of payouts leave dirty pages in RAM while <code>pg_wal</code> swells to 10,240 MiB (illustrative). Then power drops.',
        'Volatile RAM wipes instantly, leaving stale data files on SSD. On reboot, the engine must replay all 10 GiB of WAL from LSN 0, stretching recovery time to 420 s.',
      ],
      callout: {
        kind: 'warn',
        text: 'Replaying an unbounded WAL from the dawn of time turns routine restarts into long outages.',
      },
      changes: [
        '~ Checkout & Settlement blocked on restart',
        '~ Buffer Pool wiped on crash',
        '+ pg_wal swelled to 10,240 MiB (replay all)',
        '~ Recovery time 60 → 420 s',
        '~ WAL retained 512 → 10240 MiB',
      ],
      metrics: { recoveryS: { v: 420, tone: 'bad' }, walMb: { v: 10240, tone: 'bad' }, torn: 0, undone: 0 },
      scene: scene(
        {
          checkout: checkout({ sub: 'blocked on boot', tags: [tag('waiting 420 s', 'red')] }),
          settlement: settlement({ sub: 'blocked on boot' }),
          poolZone: poolZone({ state: 'down', tone: 'red', sub: 'RAM wiped on crash' }),
          frames: frames(4, 'ABCD', {
            state: 'down',
            cells: { '0-3': 'gone' },
            marks: [mark(0, 'RAM lost', 'red', 'bottom')],
          }),
          diskZone: diskZone(),
          ssd: ssd({ state: 'hot', load: 0.9, tags: [tag('replaying 10 GiB', 'red')] }),
          walZone: walZone({ tone: 'red', sub: '10,240 MiB (ex.)' }),
          wal: wal(0, 9, 'ABACADBEF', {
            cells: { '0-8': 'hot' },
            marks: [mark(0, 'from LSN 0!', 'red'), mark(9, 'end', 'red')],
          }),
          infoPanel: panel(672, 408, 'Crash replay without bound', [
            '! 10,240 MiB pg_wal (ex.)',
            '! must replay LSN 0 → end',
            '! 420 s outage (illustrative)',
          ]),
        },
        {
          c2ram: c2ram({ style: 'fail', label: 'cut', labelAt: 0.28 }),
          s2wal: s2wal({ style: 'fail' }),
          wal2ssd: link('wal', 'ssd', { label: 'replay all', fromSide: 't', fromShift: 95, toSide: 'b', mid: 0.45, labelAt: 0.35, tone: 'red' }),
        },
        [
          { path: ['c2ram'], kind: 'fail', rate: 0.8 },
          { path: ['wal2ssd'], kind: 'wal', rate: 2.5 },
        ],
      ),
    },
    {
      short: 'Checkpoint',
      chapter: 'solution',
      title: 'A checkpoint flushes dirty pages and bounds WAL',
      body: [
        'A <span class="term">checkpoint</span> is a durability milestone that flushes dirty pages up to a recorded LSN so older WAL segments can be recycled.',
        'Once every dirty page prior to the checkpoint LSN reaches SSD, crash recovery never needs earlier WAL records. Old segments before that boundary are recycled or archived.',
        'In PostgreSQL 17.12, <code>checkpoint_timeout</code> defaults to 300 s, <code>max_wal_size</code> defaults to 1024 MiB, and <code>min_wal_size</code> defaults to 80 MiB. Recovery time drops to 25 s.',
      ],
      callout: {
        kind: 'tip',
        text: 'Checkpoints trigger whenever <code>checkpoint_timeout</code> elapses or WAL volume approaches <code>max_wal_size</code>.',
      },
      changes: [
        '+ Checkpointer (LSN 5 synced)',
        '~ Buffer Pool restored (A–D flushed)',
        '~ pg_wal entries 0–4 recycled past REDO',
        '~ Recovery time 420 → 25 s',
        '~ WAL retained 10240 → 512 MiB',
      ],
      metrics: { recoveryS: 25, walMb: 512, torn: 0, undone: 0 },
      scene: scene(
        {
          checkout: checkout(),
          settlement: settlement(),
          poolZone: poolZone(),
          frames: frames(6, 'ABCDEF', {
            cells: { '4-5': 'open' },
            marks: [mark(4, 'flushed A–D', 'teal', 'bottom')],
          }),
          diskZone: diskZone(),
          ssd: ssd({ load: 0.4, tags: [tag('A–D synced', 'teal')] }),
          checkpointer: checkpointer({ tags: [tag('LSN 5 synced', 'teal')] }),
          walZone: walZone(),
          wal: wal(1, 10, 'BACADBEFA', {
            cells: { '1-4': 'gone' },
            marks: [mark(5, 'REDO LSN', 'teal')],
          }),
          infoPanel: panel(672, 408, 'PG 17.12 checkpoint defaults', [
            '> checkpoint_timeout = 300 s',
            '> max_wal_size = 1024 MiB',
            '  min_wal_size = 80 MiB',
            '+ 0–4 recycled past REDO',
          ]),
        },
        {
          c2ram: c2ram(),
          s2ram: s2ram(),
          c2wal: c2wal(),
          s2wal: s2wal(),
          ram2cp: ram2cp(),
          cp2ssd: cp2ssd(),
          cp2wal: cp2wal({ style: 'dashed' }),
        },
        [
          { path: ['c2ram'], kind: 'record', keys: ['E', 'F'], rate: 1 },
          { path: ['c2wal'], kind: 'wal', keys: ['E', 'F'], rate: 1 },
          { path: ['ram2cp', 'cp2ssd'], kind: 'page', rate: 0.8 },
          { path: ['cp2wal'], kind: 'meta', rate: 0.4 },
        ],
      ),
    },
    {
      short: 'I/O spike',
      chapter: 'problem',
      title: 'Flushing all dirty pages at once saturates disk I/O',
      body: [
        'Suppose the Checkpointer dumps thousands of dirty pages from <code>shared_buffers</code> to SSD in one burst. Disk write queues fill and NVMe bandwidth saturates immediately.',
        'Live Checkout commits queue behind the flush storm waiting on <code>fsync</code>, causing sudden latency spikes. Restarting right after a burst finishes slightly faster (20 s), yet normal traffic pays the stall.',
      ],
      callout: {
        kind: 'warn',
        text: 'Unthrottled checkpoints turn periodic durability maintenance into recurring tail-latency outages.',
      },
      changes: [
        '~ Checkpointer flushing all dirty pages in a burst',
        '~ Heap Pages saturated (96% load)',
        '~ Checkout writes stalled behind I/O',
        '~ Recovery time 25 → 20 s',
      ],
      metrics: { recoveryS: 20, walMb: 512, torn: 0, undone: 0 },
      scene: scene(
        {
          checkout: checkout({ tags: [tag('writes stalled!', 'amber')] }),
          settlement: settlement(),
          poolZone: poolZone(),
          frames: frames(6, 'ABCDEF', {
            cells: { '0-5': 'open' },
            marks: [mark(0, 'all 6 dirty', 'amber', 'bottom')],
          }),
          diskZone: diskZone(),
          ssd: ssd({ state: 'hot', load: 0.96, sub: 'I/O queue full', tags: [tag('96% saturated', 'amber')] }),
          checkpointer: checkpointer({
            state: 'hot',
            sub: 'burst flush (100% I/O)',
            tags: [tag('I/O spike', 'amber')],
          }),
          walZone: walZone(),
          wal: wal(3, 10, 'CADBEFA', {
            marks: [mark(5, 'REDO LSN', 'teal')],
          }),
          infoPanel: panel(672, 408, 'Burst checkpoint cost', [
            '! all dirty pages dumped fast',
            '! SSD write queue saturated',
            '! live Checkout fsync stalls',
          ]),
        },
        {
          c2ram: c2ram({ style: 'dashed', tone: 'amber' }),
          s2ram: s2ram({ style: 'dashed', tone: 'amber' }),
          c2wal: c2wal({ style: 'dashed', tone: 'amber', label: 'stalled' }),
          s2wal: s2wal({ style: 'dashed', tone: 'amber' }),
          ram2cp: ram2cp({ tone: 'amber', label: 'burst' }),
          cp2ssd: cp2ssd({ tone: 'amber', label: 'flood I/O' }),
          cp2wal: cp2wal({ style: 'dashed' }),
        },
        [
          { path: ['c2wal'], kind: 'wal', rate: 0.3 },
          { path: ['ram2cp', 'cp2ssd'], kind: 'page', rate: 3.4 },
        ],
      ),
    },
    {
      short: 'Fuzzy ckpt',
      chapter: 'technique',
      title: 'Fuzzy checkpoints pace dirty writes smoothly over time',
      body: [
        'A <span class="term">fuzzy checkpoint</span> spreads dirty-page writes across the interval while recording a REDO LSN upfront so live traffic avoids I/O stalls.',
        'Because pages keep changing during the slow flush, the engine logs the REDO position before writing dirty pages. Recovery replays forward from that earlier REDO point.',
        'In PostgreSQL 17.12, <code>checkpoint_completion_target</code> defaults to 0.9, pacing writes across 270 s of a 300 s window. Keeping that earlier REDO LSN holds 640 MiB in <code>pg_wal</code> (25 s recovery here), monitored via <code>pg_stat_checkpointer</code>.',
      ],
      callout: {
        kind: 'insight',
        text: 'Recording the REDO LSN before flushing lets normal transactions modify RAM freely while checkpoints trickle to disk.',
      },
      changes: [
        '~ Checkpointer pacing writes over 0.9× interval',
        '~ Heap Pages steady (35% load)',
        '~ Checkout latency restored',
        '~ pg_wal advances with REDO LSN logged upfront',
        '~ Recovery time 20 → 25 s',
        '~ WAL retained 512 → 640 MiB',
      ],
      metrics: { recoveryS: { v: 25, tone: 'none' }, walMb: { v: 640, tone: 'warn' }, torn: 0, undone: 0 },
      scene: scene(
        {
          checkout: checkout({ tags: [tag('no stall', 'green')] }),
          settlement: settlement(),
          poolZone: poolZone(),
          frames: frames(6, 'ABCDEF', {
            cells: { '4-5': 'open' },
            marks: [mark(4, 'paced flush', 'teal', 'bottom')],
          }),
          diskZone: diskZone(),
          ssd: ssd({ load: 0.35, tags: [tag('steady 35% I/O', 'teal')] }),
          checkpointer: checkpointer({
            sub: 'paced over 0.9× interval',
            tags: [tag('pg_stat_checkpointer', 'teal')],
          }),
          walZone: walZone(),
          wal: wal(5, 12, 'DBEFABC', {
            marks: [mark(7, 'REDO LSN', 'teal'), mark(12, 'ckpt end', 'blue', 'bottom')],
          }),
          infoPanel: panel(672, 408, 'Fuzzy checkpoint (PG 17.12)', [
            '> completion_target = 0.9',
            '> 0.9 × 300 s = 270 s pace',
            '+ REDO LSN logged upfront',
            '+ view: pg_stat_checkpointer',
          ]),
        },
        {
          c2ram: c2ram(),
          s2ram: s2ram(),
          c2wal: c2wal(),
          s2wal: s2wal(),
          ram2cp: ram2cp({ label: 'paced' }),
          cp2ssd: cp2ssd({ label: 'smooth I/O' }),
          cp2wal: cp2wal({ style: 'dashed' }),
        },
        [
          { path: ['c2ram'], kind: 'record', keys: ['A', 'B'], rate: 1.2 },
          { path: ['c2wal'], kind: 'wal', keys: ['A', 'B'], rate: 1.2 },
          { path: ['s2ram'], kind: 'record', keys: ['C'], rate: 0.8 },
          { path: ['s2wal'], kind: 'wal', keys: ['C'], rate: 0.8 },
          { path: ['ram2cp', 'cp2ssd'], kind: 'page', rate: 0.6 },
          { path: ['cp2wal'], kind: 'meta', rate: 0.3 },
        ],
      ),
    },
    {
      short: 'Torn page',
      chapter: 'problem',
      title: 'Power loss mid-flush tears an 8 KiB page across 4 KiB blocks',
      body: [
        'PostgreSQL <code>block_size</code> defaults to 8192 bytes (8 KiB), whereas OS filesystems and SSD hardware often transfer 4 KiB blocks.',
        'A <span class="term">torn page</span> occurs when power fails mid-flush and only part of a multi-sector page reaches disk, leaving mixed old and new bytes. Incremental WAL deltas cannot repair a half-written page.',
      ],
      callout: {
        kind: 'warn',
        text: 'Redo deltas assume the underlying page starts intact, which a half-written page breaks.',
      },
      changes: [
        '− Heap Pages',
        '+ Page A (8 KiB) torn across 4 KiB blocks',
        '~ Checkpointer & Buffer Pool down on power cut',
        '~ Recovery time 25 → —',
        '~ Torn pages 0 → 1',
      ],
      metrics: { recoveryS: null, walMb: 640, torn: { v: 1, tone: 'bad' }, undone: 0 },
      scene: scene(
        {
          checkout: checkout({ sub: 'offline', tags: [tag('corrupt Page A', 'red')] }),
          settlement: settlement({ sub: 'offline' }),
          poolZone: poolZone({ state: 'down', tone: 'red', sub: 'RAM wiped on crash' }),
          frames: frames(6, 'ABCDEF', {
            state: 'down',
            cells: { 0: 'hot', '1-5': 'dim' },
            marks: [mark(0, 'flushing A', 'red', 'bottom')],
          }),
          diskZone: diskZone({ tone: 'red', sub: 'mid-flush cut' }),
          tornBlocks: log(658, 114, 'Page A (8 KiB)', {
            labelAt: 'top',
            sub: '2 × 4 KiB OS blocks',
            slots: 2,
            to: 2,
            keys: ['A1', 'A2'],
            offsets: false,
            cells: { 0: 'hot', 1: 'abort' },
            marks: [mark(1, 'power cut!', 'red', 'bottom')],
          }),
          checkpointer: checkpointer({
            state: 'down',
            tone: 'red',
            sub: 'killed mid-write',
            tags: [tag('mid-flush crash', 'red')],
          }),
          walZone: walZone({ sub: 'deltas only' }),
          wal: wal(5, 12, 'DBEFABC', {
            cells: { '7-11': 'open' },
            marks: [mark(7, 'delta only!', 'red')],
          }),
          infoPanel: panel(672, 408, 'Torn 8 KiB page on crash', [
            '! block_size = 8192 B (8 KiB)',
            '! OS writes 4 KiB sectors',
            '! half new A1 + half old A2',
            '! WAL delta cannot fix torn A',
          ]),
        },
        {
          c2wal: c2wal({ style: 'fail', label: 'offline' }),
          ram2cp: ram2cp({ style: 'fail', label: 'crashed' }),
          cp2torn: link('checkpointer', 'tornBlocks', { label: 'half written', fromSide: 't', fromShift: 18, toSide: 'l', style: 'fail' }),
        },
        [
          { path: ['cp2torn'], kind: 'fail', rate: 1 },
        ],
      ),
    },
    {
      short: 'Full-page img',
      chapter: 'solution',
      title: 'Full-page writes protect torn pages at extra WAL cost',
      body: [
        'A <span class="term">full-page write</span> (FPW) logs an entire page image into the WAL on its first edit after a checkpoint to overwrite any torn page.',
        'PostgreSQL <code>full_page_writes</code> defaults to <code>on</code>, so recovery restores Page A’s complete 8 KiB image from <code>pg_wal</code> before applying smaller deltas.',
        'Once Page A has one post-checkpoint image in WAL, subsequent edits log compact deltas again. WAL retained rises from 640 to 896 MiB.',
      ],
      callout: {
        kind: 'tip',
        text: 'MySQL InnoDB avoids bloating its redo log by writing pages first to a dedicated doublewrite buffer before updating data files.',
      },
      changes: [
        '~ Buffer Pool & Checkpointer online',
        '+ 8 KiB FPW logged in pg_wal',
        '~ Page A (8 KiB) repaired cleanly',
        '~ Recovery time — → 25 s',
        '~ WAL retained 640 → 896 MiB',
        '~ Torn pages 1 → 0',
      ],
      metrics: { recoveryS: 25, walMb: { v: 896, tone: 'warn' }, torn: 0, undone: 0 },
      scene: scene(
        {
          checkout: checkout({ tags: [tag('safe recovery', 'green')] }),
          settlement: settlement(),
          poolZone: poolZone(),
          frames: frames(6, 'ABCDEF', {
            cells: { 0: 'hot' },
            marks: [mark(0, '1st edit FPW', 'orange', 'bottom')],
          }),
          diskZone: diskZone({ sub: 'repaired via FPW' }),
          tornBlocks: log(658, 114, 'Page A (8 KiB)', {
            labelAt: 'top',
            sub: 'both 4 KiB blocks match',
            slots: 2,
            to: 2,
            keys: ['A', 'A'],
            offsets: false,
            cells: { '0-1': 'hot' },
            marks: [mark(0, 'restored!', 'teal', 'bottom')],
          }),
          checkpointer: checkpointer({
            sub: 'paced over 0.9× interval',
            tags: [tag('FPW active', 'teal')],
          }),
          walZone: walZone({ sub: 'bigger WAL with FPW' }),
          wal: wal(6, 14, 'BEFABCAA', {
            cells: { 12: 'hot' },
            marks: [mark(7, 'REDO LSN', 'teal'), mark(12, '8 KiB FPW', 'orange', 'bottom')],
          }),
          infoPanel: panel(672, 408, 'full_page_writes = on', [
            '> full_page_writes = on (PG 17)',
            '+ 1st post-ckpt edit logs 8 KiB',
            '+ overwrites torn half-pages',
            '! trade-off: larger pg_wal',
          ]),
        },
        {
          c2ram: c2ram(),
          s2ram: s2ram(),
          c2wal: c2wal({ label: 'FPW + delta' }),
          s2wal: s2wal(),
          ram2cp: ram2cp({ label: 'paced' }),
          cp2torn: link('checkpointer', 'tornBlocks', { label: 'intact 8 KiB', fromSide: 't', fromShift: 18, toSide: 'l' }),
          wal2torn: link('wal', 'tornBlocks', { label: 'restore FPW', fromSide: 't', fromShift: 95, toSide: 'b', mid: 0.28, labelAt: 0.62, style: 'dashed', tone: 'teal' }),
        },
        [
          { path: ['c2ram'], kind: 'record', keys: ['A'], rate: 1 },
          { path: ['c2wal'], kind: 'wal', keys: ['A'], rate: 1 },
          { path: ['wal2torn'], kind: 'page', keys: ['A'], rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Steal/NoForce',
      chapter: 'technique',
      title: 'Steal and no-force policies demand both Redo and Undo',
      body: [
        'Under <b>steal</b> buffer management, RAM pressure can flush an uncommitted dirty page (Settlement’s <code>T2</code> on Page B) to disk early.',
        'Under <b>no-force</b>, committed <code>T1</code> (Page A) replies after its WAL commit record fsyncs without flushing the 8 KiB page to SSD.',
        'If power cuts now, SSD holds uncommitted <code>T2</code> data and lacks committed <code>T1</code> data. Recovery must both redo <code>T1</code> and undo <code>T2</code>.',
      ],
      callout: {
        kind: 'insight',
        text: 'Steal/no-force maximizes runtime speed (small WAL commits, flexible RAM eviction) by pushing cleanup work to crash recovery.',
      },
      changes: [
        '− Page A (8 KiB) & Checkpointer',
        '+ Heap Pages (stale A + stolen T2 B)',
        '~ Checkout T1 committed in RAM only (no-force)',
        '~ Settlement T2 uncommitted on SSD (steal)',
        '~ Buffer Pool wiped on crash',
      ],
      metrics: { recoveryS: 25, walMb: 896, torn: 0, undone: 0 },
      scene: scene(
        {
          checkout: checkout({ sub: 'T1 committed ✓', tags: [tag('T1 no-force', 'green')] }),
          settlement: settlement({ sub: 'T2 uncommitted', tags: [tag('T2 stolen!', 'amber')] }),
          poolZone: poolZone({ state: 'down', tone: 'red', sub: 'RAM wiped on crash' }),
          frames: frames(6, 'ABCDEF', {
            state: 'down',
            cells: { 0: 'hot', 1: 'open', '2-5': 'dim' },
            marks: [mark(0, 'T1 RAM', 'green', 'top'), mark(1, 'T2 stolen', 'amber', 'bottom')],
          }),
          diskZone: diskZone({ sub: 'dirty T2 · old A' }),
          ssd: ssd({
            sub: 'stale A + dirty T2 B',
            tags: [tag('T2 B on SSD!', 'amber')],
          }),
          walZone: walZone({ sub: 'records for T1 & T2' }),
          wal: wal(14, 20, 'KABCBB', {
            cells: { 14: 'marker', 15: 'hot', 16: 'open', 17: 'marker', 18: 'open', 19: 'open' },
            marks: [mark(14, 'ckpt', 'teal'), mark(17, 'T1 commit', 'green', 'bottom'), mark(20, 'crash!', 'red')],
          }),
          infoPanel: panel(672, 408, 'Steal & No-Force dilemma', [
            '+ Steal: T2 dirty B hit SSD',
            '+ No-Force: T1 A stayed in RAM',
            '! Crash needs Redo (T1) +',
            '  Undo (roll back T2)',
          ]),
        },
        {
          c2ram: c2ram({ label: 'T1 A', style: 'dashed', tone: 'green' }),
          s2ram: s2ram({ label: 'T2 B', labelAt: 0.65, style: 'dashed', tone: 'amber' }),
          ram2ssd: link('frames', 'ssd', { label: 'T2 stolen', fromSide: 'r', toSide: 'l', tone: 'amber' }),
          c2wal: c2wal({ label: 'T1 + commit', labelAt: 0.62, tone: 'green' }),
          s2wal: s2wal({ label: 'T2 edits', labelAt: 0.55, tone: 'amber' }),
        },
        [
          { path: ['c2wal'], kind: 'wal', keys: ['A'], rate: 0.7 },
          { path: ['ram2ssd'], kind: 'page', keys: ['B'], rate: 0.7 },
        ],
      ),
    },
    {
      short: 'ARIES passes',
      chapter: 'technique',
      title: 'ARIES recovers in three passes: Analysis, Redo, Undo',
      body: [
        '<span class="term">ARIES</span> is a three-phase crash recovery algorithm (Analysis, Redo, Undo) that repeats history from the oldest dirty-page LSN before undoing uncommitted changes.',
        '<b>Analysis</b> scans forward from the last checkpoint to find active transactions (<code>T2</code>) and dirty pages. <b>Redo</b> replays all edits forward from the smallest <code>recLSN</code>, including <code>T2</code>.',
        '<b>Undo</b> rolls back <code>T2</code> backward using Compensation Log Records (CLRs) so crashes mid-recovery stay idempotent. Classic engines like InnoDB use Undo logs; PostgreSQL MVCC leaves <code>T2</code> uncommitted in <code>pg_xact</code> bitmaps so readers ignore it until vacuum.',
      ],
      callout: {
        kind: 'tip',
        text: 'Repeating history during Redo brings pages to the exact crash state, letting physical or logical Undo run cleanly.',
      },
      changes: [
        '+ ARIES Recovery (Analysis → Redo → Undo)',
        '+ CLR undo record appended to pg_wal',
        '~ Buffer Pool restored (T1 redone, T2 rolled back)',
        '~ Heap Pages consistent',
        '~ Uncommitted undone 0 → 1',
      ],
      metrics: { recoveryS: 25, walMb: 896, torn: 0, undone: 1 },
      scene: scene(
        {
          checkout: checkout({ sub: 'T1 redone ✓', tags: [tag('T1 durable', 'green')] }),
          settlement: settlement({ sub: 'T2 rolled back', tags: [tag('T2 undone', 'amber')] }),
          poolZone: poolZone({ sub: 'recovery replay' }),
          frames: frames(6, 'ABCDEF', {
            cells: { 0: 'hot', 1: 'abort', '2-5': 'dim' },
            marks: [mark(0, 'T1 redone', 'green', 'top'), mark(1, 'T2 undone', 'amber', 'bottom')],
          }),
          diskZone: diskZone({ sub: 'consistent' }),
          ssd: ssd({
            sub: 'T1 applied · T2 clean',
            tags: [tag('consistent SSD', 'green')],
          }),
          ariesBox: box(526, 248, 'ARIES Recovery', {
            icon: 'controller',
            tone: 'blue',
            sub: 'Analysis → Redo → Undo',
            tags: [tag('PG uses pg_xact', 'teal')],
          }),
          walZone: walZone({ sub: '3 recovery passes' }),
          wal: wal(14, 21, 'KABCBBX', {
            cells: { 14: 'marker', 15: 'hot', 16: 'abort', 17: 'marker', 18: 'abort', 19: 'abort', 20: 'tomb' },
            marks: [
              mark(14, '1. Analysis', 'blue', 'top'),
              mark(15, '2. Redo (recLSN)', 'orange', 'bottom'),
              mark(20, '3. Undo + CLR', 'amber', 'top'),
            ],
          }),
          infoPanel: panel(672, 408, 'ARIES vs Postgres MVCC', [
            '1. Analysis: find dirty & T2',
            '2. Redo: replay from recLSN',
            '3. Undo: revert T2 via CLRs',
            '# PG: no undo; uses pg_xact',
          ]),
        },
        {
          wal2aries: link('wal', 'ariesBox', { label: 'scan + CLR', fromSide: 'r', toSide: 'b', labelAt: 0.36, heads: 'both' }),
          aries2ram: link('ariesBox', 'frames', { label: '2. Redo', fromSide: 't', fromShift: -18, toSide: 'r', labelAt: 0.78 }),
          aries2ssd: link('ariesBox', 'ssd', { label: 'write SSD', fromSide: 'r', toSide: 'b', labelAt: 0.72 }),
        },
        [
          { path: ['wal2aries'], kind: 'wal', bounce: true, back: 'abort', rate: 1 },
          { path: ['aries2ram'], kind: 'record', keys: ['A', 'B'], rate: 1 },
          { path: ['aries2ssd'], kind: 'page', keys: ['A'], rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Tuning ckpts',
      chapter: 'tradeoff',
      title: 'Checkpoint frequency trades restart speed against WAL volume',
      body: [
        'Shortening <code>checkpoint_timeout</code> (e.g., 60 s, illustrative) cuts WAL retained to 192 MiB and recovery time to 8 s. Yet every reset forces hot pages to log repeated 8 KiB images in <code>pg_wal</code>.',
        'Longer intervals (300 s default or 900 s with higher <code>max_wal_size</code>) let hot buffer pages absorb many edits per single full-page image.',
      ],
      callout: {
        kind: 'insight',
        text: 'Raise <code>max_wal_size</code> and <code>checkpoint_timeout</code> for write-heavy workloads to cut WAL write amplification.',
      },
      changes: [
        '− ARIES Recovery',
        '+ Checkpointer (short 60 s cycle)',
        '~ pg_wal shows repeated 8 KiB FPWs on hot A & B',
        '~ Recovery time 25 → 8 s',
        '~ WAL retained 896 → 192 MiB',
      ],
      metrics: { recoveryS: { v: 8, tone: 'good' }, walMb: { v: 192, tone: 'good' }, torn: 0, undone: 1 },
      scene: scene(
        {
          checkout: checkout({ sub: 'hot updates A, B' }),
          settlement: settlement(),
          poolZone: poolZone(),
          frames: frames(6, 'ABCDEF', {
            cells: { '0-1': 'open' },
            marks: [mark(0, 'hot A, B', 'orange', 'bottom')],
          }),
          diskZone: diskZone(),
          ssd: ssd({ state: 'hot', load: 0.78, sub: 'frequent flushes', tags: [tag('high FPW churn', 'amber')] }),
          checkpointer: checkpointer({
            sub: '60 s cycle (illustrative)',
            tags: [tag('frequent resets', 'amber')],
          }),
          walZone: walZone({ sub: 'repeated 8 KiB FPWs' }),
          wal: wal(21, 28, 'AABBAAB', {
            cells: { 21: 'hot', 23: 'hot', 25: 'hot', 27: 'hot' },
            marks: [mark(21, 'ckpt 1', 'teal', 'top'), mark(25, 'ckpt 2', 'teal', 'top'), mark(23, '8 KiB FPW', 'orange', 'bottom')],
          }),
          infoPanel: panel(672, 408, 'Checkpoint interval trade-off', [
            '! 60 s: 8 s restart, high FPW',
            '> 300 s: balanced (PG default)',
            '+ 900 s: low FPW, slower redo',
            '# hot pages amortize FPWs',
          ]),
        },
        {
          c2ram: c2ram(),
          s2ram: s2ram(),
          c2wal: c2wal({ label: 'repeat FPW', tone: 'amber' }),
          s2wal: s2wal(),
          ram2cp: ram2cp(),
          cp2ssd: cp2ssd({ tone: 'amber', label: 'frequent' }),
          cp2wal: cp2wal({ style: 'dashed' }),
        },
        [
          { path: ['c2ram'], kind: 'record', keys: ['A', 'B'], rate: 1.5 },
          { path: ['c2wal'], kind: 'wal', keys: ['A', 'B'], rate: 1.8 },
          { path: ['ram2cp', 'cp2ssd'], kind: 'page', rate: 1.4 },
          { path: ['cp2wal'], kind: 'meta', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Checkpoints, full-page writes, and ARIES summed up',
      body: [
        `<ul class="takeaways">
          <li>A <b>checkpoint</b> flushes dirty pages up to a recorded LSN so older WAL segments recycle, bounding restart time.</li>
          <li><b>Fuzzy checkpoints</b> pace writes over <code>checkpoint_completion_target</code> (0.9 default) from an upfront REDO pointer.</li>
          <li><b>Full-page writes</b> (<code>full_page_writes = on</code>) log full 8 KiB images post-checkpoint to repair <b>torn pages</b> cleanly.</li>
          <li>Under <b>steal/no-force</b>, <b>ARIES</b> runs Analysis, Redo from smallest <code>recLSN</code>, and Undo via CLRs (while PostgreSQL uses <code>pg_xact</code>).</li>
          <li>Short checkpoints speed restarts; longer intervals amortize repeated full-page images on hot pages.</li>
        </ul>`,
      ],
      callout: {
        kind: 'next',
        text: 'Next up: <b>Checksums, Backups &amp; Point-in-Time Recovery</b>. How databases survive silent disk corruption and human mistakes like accidental deletes.',
      },
      changes: [
        '~ Checkpointer back to 300 s fuzzy pacing',
        '~ Recovery time 8 → 25 s',
        '~ WAL retained 192 → 896 MiB',
      ],
      metrics: { recoveryS: { v: 25, tone: 'none' }, walMb: { v: 896, tone: 'warn' }, torn: 0, undone: 1 },
      scene: steadyScene,
    },
  ],
};
