import { box, log, zone, panel, link, tag, mark, scene } from '../../../engine/kit.js';

// Shared Meridian Pay cast (icons & tones fixed per notes/databases/plan.md).
const payments = (o = {}) => box(70, 76, 'Payment API', { icon: 'card', tone: 'orange', sub: 'payouts', ...o });
const settlement = (o = {}) => box(70, 184, 'Settlement', { icon: 'bank', tone: 'green', sub: 'ledger', ...o });
const admin = (o = {}) => box(70, 292, 'Admin CLI', { icon: 'users', tone: 'slate', sub: 'psql session', ...o });

const primary = (o = {}) => box(240, 184, 'Primary DB', { icon: 'db', tone: 'violet', sub: 'PG 17.12', ...o });

const storageZone = (o = {}) =>
  zone(444, 194, 220, 352, 'Primary Storage', { tone: 'violet', sub: 'RAM + disk', ...o });
const buffers = (o = {}) =>
  box(444, 74, 'shared_buffers', { icon: 'layers', tone: 'teal', sub: 'RAM · 8 KiB frames', ...o });
const pages = (o = {}) =>
  log(444, 210, 'Heap 8 KiB pages', {
    labelAt: 'top',
    slots: 6,
    from: 0,
    to: 6,
    keys: 'ABCDEF',
    offsets: false,
    tone: 'teal',
    ...o,
  });
const wal = (from, to, keys, o = {}) =>
  log(444, 316, 'pg_wal (16 MiB)', {
    labelAt: 'top',
    slots: 5,
    from,
    to,
    keys,
    tone: 'orange',
    ...o,
  });

const dumpBox = (o = {}) =>
  box(696, 210, '02:00 pg_dump', { icon: 'file', tone: 'orange', sub: 'custom archive', ...o });
const baseBackup = (y = 210, o = {}) =>
  box(696, y, 'Base Backup', { icon: 'disk', tone: 'teal', sub: 'pg_basebackup', ...o });
const standby = (o = {}) =>
  box(696, 316, 'Standby Replica', { icon: 'db', tone: 'violet', sub: 'streaming WAL', ...o });
const restoredDump = (o = {}) =>
  box(696, 74, 'Restored DB', { icon: 'db', tone: 'violet', sub: 'from 02:00 dump', ...o });

const archiveZone = (o = {}) =>
  zone(696, 166, 200, 236, 'Object Storage', { tone: 'blue', sub: 'S3 archive', ...o });
const walArchive = (from, to, keys, o = {}) =>
  log(696, 224, 'WAL archive', {
    labelAt: 'top',
    slots: 4,
    from,
    to,
    keys,
    tone: 'orange',
    ...o,
  });

const recoveryDb = (o = {}) =>
  box(444, 440, 'Recovery DB', { icon: 'db', tone: 'violet', sub: '14:11:55 · TLI 2', ...o });

const info = (title, lines, o = {}) => panel(152, 434, title, lines, o);

// Shared links (clean column-to-column routing without crossing intermediate boxes).
const p2d = (o = {}) => link('payments', 'primary', { label: 'tx', fromSide: 'r', toSide: 'l', toShift: -10, ...o });
const s2d = (o = {}) => link('settlement', 'primary', { label: 'tx', fromSide: 'r', toSide: 'l', toShift: 10, ...o });
const a2d = (o = {}) => link('admin', 'primary', { label: 'DELETE', fromSide: 'r', toSide: 'l', fromShift: -4, toShift: 16, mid: 0.45, ...o });

const d2b = (o = {}) => link('primary', 'buffers', { label: 'RAM', fromSide: 'r', toSide: 'l', fromShift: -12, mid: 0.35, labelAt: 0.65, ...o });
const d2w = (o = {}) => link('primary', 'wal', { label: 'WAL', fromSide: 'r', toSide: 'l', fromShift: 12, mid: 0.35, labelAt: 0.65, ...o });
const b2p = (o = {}) => link('buffers', 'pages', { label: 'page I/O', fromSide: 'b', toSide: 't', fromShift: 70, toShift: 70, heads: 'both', ...o });

const p2dump = (o = {}) => link('pages', 'dumpBox', { label: '02:00', fromSide: 'r', toSide: 'l', ...o });
const dump2res = (o = {}) => link('dumpBox', 'restoredDump', { label: 'pg_restore', fromSide: 't', toSide: 'b', labelAt: 0.56, ...o });
const p2base = (o = {}) => link('pages', 'baseBackup', { label: '8 KiB', fromSide: 'r', toSide: 'l', ...o });
const w2base = (o = {}) => link('wal', 'baseBackup', { label: 'LSN', fromSide: 'r', toSide: 'l', toShift: 14, mid: 0.52, labelAt: 0.72, ...o });
const w2s = (o = {}) => link('wal', 'standby', { label: 'stream', fromSide: 'r', toSide: 'l', ...o });
const w2arch = (o = {}) => link('wal', 'walArchive', { label: 'archive', fromSide: 'r', toSide: 'l', mid: 0.5, labelAt: 0.5, ...o });

const base2rec = (o = {}) =>
  link('baseBackup', 'recoveryDb', { label: 'base', fromSide: 'l', toSide: 'r', toShift: -10, mid: 0.48, labelAt: 0.78, ...o });
const arch2rec = (o = {}) =>
  link('walArchive', 'recoveryDb', { label: 'WAL', fromSide: 'b', toSide: 'r', toShift: 10, labelAt: 0.36, ...o });

const pitrScene = scene(
  {
    payments: payments({ state: 'dim' }),
    settlement: settlement({ state: 'dim' }),
    primary: primary({ state: 'dim', sub: '14:12 DELETE' }),
    storageZone: storageZone({ sub: 'frozen 14:12' }),
    buffers: buffers({ state: 'dim' }),
    pages: pages({ state: 'dim', cells: { '0-5': 'gone' } }),
    wal: wal(11, 16, 'BCEFD', {
      cells: { 15: 'hot' },
      marks: [mark(15, '14:12 DEL', 'red', 'bottom')],
    }),
    archiveZone: archiveZone(),
    baseBackup: baseBackup(114, { sub: '02:00 raw 8 KiB', tags: [tag('checksum OK', 'green')] }),
    walArchive: walArchive(11, 15, 'BCEF', {
      cells: { 14: 'dim' },
      marks: [mark(14, '14:11:55', 'green', 'top')],
    }),
    recoveryDb: recoveryDb({
      tags: [tag('promoted · clean A–E', 'green')],
    }),
    infoPanel: info('PG 17.12 PITR config', [
      '> restore_command = cp archive',
      "> recovery_target_time = '14:11:55'",
      "> recovery_target_timeline = 'latest'",
      "> recovery_target_action = 'pause'",
    ]),
  },
  {
    p2d: p2d({ style: 'off' }),
    s2d: s2d({ style: 'off' }),
    d2b: d2b({ style: 'off' }),
    d2w: d2w({ style: 'off' }),
    base2rec: base2rec({ tone: 'teal' }),
    arch2rec: arch2rec({ tone: 'orange' }),
  },
  [
    { path: ['base2rec'], kind: 'batch', rate: 0.8 },
    { path: ['arch2rec'], kind: 'wal', keys: ['B', 'C', 'E'], bounce: true, back: 'ack', rate: 1.2 },
  ],
);

export default {
  id: 'checksums-backups-pitr',
  title: 'Checksums, Backups & Point-in-Time Recovery',
  summary: 'How page checksums catch silent bitrot and base backups plus WAL archives restore to any exact second.',
  minutes: 10,
  level: 'intermediate',
  metrics: [
    { key: 'rpo', label: 'RPO', unit: 's', better: 'lower' },
    { key: 'rto', label: 'RTO', unit: 'min', better: 'lower' },
    { key: 'caught', label: 'Bitrot caught', better: 'higher' },
    { key: 'target', label: 'Restore point' },
  ],
  legend: [
    ['record', 'row write'],
    'wal',
    'page',
    'sql',
    ['batch', 'backup snapshot'],
    ['ack', 'verified / target'],
    'fail',
  ],
  goals: [
    { text: 'How page checksums catch silent disk corruption on read', step: 3 },
    { text: 'Why a standby replica still replays an accidental DELETE', step: 4 },
    { text: 'How logical dumps leave wide RPO and slow RTO', step: 5 },
    { text: 'Why physical base backups restore raw 8 KiB pages faster', step: 6 },
    { text: 'How WAL archiving and point-in-time recovery stop before 14:12', step: 8 },
    { text: 'Why untested backup archives fail until verified by restore drills', step: 9 },
  ],
  quiz: [
    {
      q: 'An engineer accidentally runs <code>DELETE FROM ledger_entries;</code> without a <code>WHERE</code> clause on Meridian Pay’s primary database. Why does the streaming standby replica fail to protect that data?',
      options: [
        'The standby stops accepting WAL records whenever a delete touches more than one table page',
        'Logical replication filters out destructive statements while physical replicas hold old snapshots forever',
        'Physical replication streams every committed WAL record immediately, so the standby deletes those rows too',
        'Standby replicas only store indexes and read all heap tuples back from the primary disk',
      ],
      answer: 2,
      why: 'Physical streaming replication keeps the standby byte-identical to the primary. A valid committed <code>DELETE</code> is written to <code>pg_wal</code> and replayed on the standby within milliseconds, so you need backups and PITR for human mistakes.',
    },
    {
      q: 'A failing NVMe controller silently flips bits inside a cold heap page on disk. How does enabling <code>data_checksums</code> protect Meridian Pay compared to leaving it off?',
      options: [
        'PostgreSQL verifies each page’s checksum on read into shared_buffers and catches corruption before spreading it',
        'PostgreSQL automatically repairs corrupted tuple values using parity blocks stored inside pg_stat_database',
        'Checksum verification forces every read query to bypass shared_buffers and stream from a standby replica',
        'Turning on data_checksums prevents storage hardware from flipping bits in cold data files on disk',
      ],
      answer: 0,
      why: 'Checksums cannot prevent hardware bit flips, nor do they auto-repair pages. Instead, verifying the 16-bit header hash on disk read catches silent corruption immediately rather than serving bad balances or copying poisoned pages into backups.',
    },
    {
      q: 'Meridian Pay’s nightly <code>pg_dump</code> runs at 02:00, and restoring the 500 GiB database takes hours while indexes rebuild. Switching to <code>pg_basebackup</code> plus continuous WAL archiving changes recovery in which way?',
      options: [
        'Both RPO and RTO worsen because streaming raw 8 KiB blocks bypasses table compression and constraints',
        'RPO drops to seconds while RTO still waits for pg_restore to reload rows and rebuild indexes',
        'RTO shrinks by skipping WAL replay completely, while RPO remains fixed at 24 hours between dumps',
        'RTO drops because raw data files copy directly, and archived WAL shrinks RPO from hours to seconds',
      ],
      answer: 3,
      why: '<code>pg_basebackup</code> copies raw heap and B+Tree files at block speed instead of reloading rows and rebuilding indexes (cutting RTO), while continuous WAL archiving captures changes between base backups (cutting RPO to seconds).',
    },
    {
      q: 'During a point-in-time recovery drill after a bad <code>DELETE</code> at 14:12:00, Meridian Pay restores the 02:00 base backup and sets <code>recovery_target_time = \'14:11:55\'</code>. What happens if <code>recovery_target_time</code> is accidentally omitted?',
      options: [
        'PostgreSQL stops immediately after restoring the 02:00 base backup without reading any archived WAL',
        'PostgreSQL replays the entire WAL archive past 14:12:00 and reproduces the accidental DELETE again',
        'PostgreSQL prompts the client to choose a target LSN interactively inside pg_stat_archiver',
        'PostgreSQL replays only uncommitted transactions and leaves the heap table empty after recovery',
      ],
      answer: 1,
      why: 'Without a recovery target, PostgreSQL replays every available WAL segment up to the end of the archive, which brings back the very 14:12:00 <code>DELETE</code> you are trying to undo.',
    },
    {
      q: 'Why can a cluster with green <code>pg_basebackup</code> runs and <code>archive_mode = on</code> still fail to recover during a real outage?',
      options: [
        'PostgreSQL deletes archived WAL segments from object storage automatically every time a checkpoint completes',
        'Base backups taken with pg_basebackup cannot be restored on a different server timeline after promotion',
        'A silent archive_command bug or missing WAL segment breaks the replay chain unless restore drills test it',
        'Running automated restore drills locks primary tables in ACCESS EXCLUSIVE mode during normal traffic',
      ],
      answer: 2,
      why: 'Base backups only prove valid when paired with an unbroken sequence of archived WAL segments. Unless automated drills restore, verify checksums, and query the result, a silent <code>archive_command</code> failure or missing WAL file stays hidden until an emergency.',
    },
  ],
  steps: [
    {
      short: 'Nightly dump',
      chapter: 'setup',
      title: 'Nightly dumps and a standby look safe',
      body: [
        'Meridian Pay runs its primary PostgreSQL 17.12 database alongside a streaming standby replica and a nightly <code>pg_dump</code> export at 02:00.',
        'Every table row lands on 8 KiB pages (<code>block_size</code> defaults to 8192 bytes) and appends sequentially to 16 MiB <code>pg_wal</code> segments (<code>wal_segment_size</code>).',
        'With backups on disk and a replica in sync, the team assumes customer balances are safe.',
      ],
      metrics: { rpo: null, rto: null, caught: 0, target: '02:00 dump' },
      scene: scene(
        {
          payments: payments(),
          settlement: settlement(),
          primary: primary(),
          storageZone: storageZone(),
          buffers: buffers(),
          pages: pages(),
          wal: wal(11, 16, 'BCEFD'),
          dumpBox: dumpBox({ tags: [tag('nightly 02:00', 'teal')] }),
          standby: standby({ tags: [tag('in sync', 'green')] }),
          infoPanel: info('02:00 protection plan', [
            '+ Standby: streaming WAL',
            '+ pg_dump: nightly 02:00 (-Fc)',
            '# data_checksums = off (default)',
          ]),
        },
        {
          p2d: p2d(),
          s2d: s2d(),
          d2b: d2b(),
          d2w: d2w(),
          b2p: b2p({ style: 'dashed' }),
          p2dump: p2dump({ style: 'dashed' }),
          w2s: w2s(),
        },
        [
          { path: ['p2d', 'd2b'], kind: 'record', keys: ['A', 'B'], rate: 1.0 },
          { path: ['s2d', 'd2w', 'w2s'], kind: 'wal', keys: ['E', 'F'], rate: 1.0 },
          { path: ['b2p', 'p2dump'], kind: 'batch', rate: 0.45 },
        ],
      ),
    },
    {
      short: 'Silent bitrot',
      chapter: 'problem',
      title: 'Silent bitrot corrupts a cold page unseen',
      body: [
        'A failing storage controller flips a few bits inside cold heap page D on disk.',
        'Because <code>data_checksums</code> defaults to <code>off</code> in PostgreSQL 17.12, reading page D into <code>shared_buffers</code> performs no integrity check.',
        'Queries return corrupted balances without raising an error, and the nightly dump quietly copies the damaged data.',
      ],
      callout: {
        kind: 'warn',
        text: 'Silent storage corruption can sit undetected in cold pages for weeks, poisoning every backup taken after the flip.',
      },
      changes: [
        '~ Heap page D suffers silent bitrot on disk',
        '~ shared_buffers reads damaged bytes without error',
        '~ 02:00 pg_dump copies corrupted page D',
        '~ Restore point 02:00 dump → corrupt risk',
      ],
      metrics: { rpo: null, rto: null, caught: { v: 0, tone: 'bad' }, target: 'corrupt risk' },
      scene: scene(
        {
          payments: payments(),
          settlement: settlement(),
          primary: primary({ tags: [tag('serves bad D', 'red')] }),
          storageZone: storageZone(),
          buffers: buffers({
            tone: 'red',
            sub: 'no header check',
            tags: [tag('data_checksums = off', 'red')],
          }),
          pages: pages({
            cells: { 3: 'abort' },
            marks: [mark(3, 'bitrot!', 'red', 'bottom')],
          }),
          wal: wal(11, 16, 'BCEFD'),
          dumpBox: dumpBox({ tone: 'red', tags: [tag('copies bad D!', 'red')] }),
          standby: standby({ tags: [tag('disk independent', 'slate')] }),
          infoPanel: info('Silent bitrot path', [
            '! disk controller flips bits in D',
            '! data_checksums = off (default)',
            '! pg_dump archives corrupt rows',
          ]),
        },
        {
          p2d: p2d(),
          s2d: s2d(),
          d2b: d2b({ tone: 'red' }),
          d2w: d2w(),
          b2p: b2p({ tone: 'red' }),
          p2dump: p2dump({ tone: 'red' }),
          w2s: w2s(),
        },
        [
          { path: ['p2dump'], kind: 'fail', rate: 1.0 },
          { path: ['-b2p', '-d2b'], kind: 'fail', rate: 0.75 },
          { path: ['s2d', 'd2w', 'w2s'], kind: 'wal', keys: ['E', 'F'], rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Checksums',
      chapter: 'solution',
      title: 'Verify every 8 KiB page on read with page checksums',
      body: [
        'A <span class="term">page checksum</span> is a compact hash stored in each page’s header and verified whenever that page is read back from disk.',
        'Enable cluster checksums at initialization with <code>initdb --data-checksums</code>, or offline using <code>pg_checksums</code> while the server is stopped cleanly.',
        'On read into <code>shared_buffers</code>, PostgreSQL catches the mismatch and aborts the query. It records the failure in <code>pg_stat_database</code> before backups copy bad bytes.',
      ],
      callout: {
        kind: 'tip',
        text: 'Run <code>pg_checksums --check</code> offline, or let <code>pg_basebackup</code> verify page checksums online during each base backup.',
      },
      changes: [
        '+ Page checksum verification enabled',
        '~ shared_buffers rejects corrupt page D on read',
        '~ Bitrot caught 0 → 1',
        '~ Restore point corrupt risk → 02:00 dump',
      ],
      metrics: { rpo: null, rto: null, caught: { v: 1, tone: 'good' }, target: '02:00 dump' },
      scene: scene(
        {
          payments: payments(),
          settlement: settlement(),
          primary: primary({ tags: [tag('read aborted', 'amber')] }),
          storageZone: storageZone(),
          buffers: buffers({
            sub: 'verifies 16-bit hash',
            tags: [tag('checksum mismatch!', 'green')],
          }),
          pages: pages({
            cells: { 3: 'abort' },
            marks: [mark(3, 'caught D', 'green', 'bottom')],
          }),
          wal: wal(11, 16, 'BCEFD'),
          dumpBox: dumpBox({ tags: [tag('clean 02:00', 'green')] }),
          standby: standby({ tags: [tag('in sync', 'green')] }),
          infoPanel: info('Checksum defense', [
            '+ initdb --data-checksums',
            '+ pg_checksums (offline toggle)',
            '+ pg_stat_database logs mismatch',
          ]),
        },
        {
          p2d: p2d(),
          s2d: s2d(),
          d2b: d2b({ tone: 'amber' }),
          d2w: d2w(),
          b2p: b2p({ style: 'fail', label: 'bad hash' }),
          p2dump: p2dump({ style: 'dashed' }),
          w2s: w2s(),
        },
        [
          { path: ['-b2p'], kind: 'fail', rate: 0.9 },
          { path: ['p2d', 'd2b'], kind: 'page', bounce: true, back: 'ack', rate: 0.9 },
          { path: ['s2d', 'd2w', 'w2s'], kind: 'wal', keys: ['E', 'F'], rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Bad DELETE',
      chapter: 'problem',
      title: 'Replicas faithfully replay an accidental DELETE',
      body: [
        'At 14:12, an engineer runs <code>DELETE FROM ledger_entries;</code> without a <code>WHERE</code> clause on the primary database.',
        'PostgreSQL records every deleted row in <code>pg_wal</code> and streams those WAL records straight to the standby replica within milliseconds.',
        'Within seconds, both the primary heap pages and the standby hold zero ledger rows. High-availability replication protects against hardware failure, never against valid committed SQL mistakes.',
      ],
      callout: {
        kind: 'warn',
        text: 'A standby replica is not a backup. Any committed <code>DELETE</code>, <code>UPDATE</code>, or <code>DROP TABLE</code> reaches replicas almost immediately.',
      },
      changes: [
        '+ Admin CLI executes DELETE without WHERE',
        '~ Heap pages A–F wiped on primary',
        '~ Standby Replica replays delete in ms',
        '~ Restore point 02:00 dump → standby wiped',
      ],
      metrics: { rpo: null, rto: null, caught: 1, target: 'standby wiped' },
      scene: scene(
        {
          payments: payments({ state: 'dim' }),
          settlement: settlement({ state: 'dim' }),
          admin: admin({ tags: [tag('no WHERE clause!', 'red')] }),
          primary: primary({ tone: 'red', sub: '14:12 DELETE' }),
          storageZone: storageZone({ sub: 'rows wiped' }),
          buffers: buffers({ tone: 'red', sub: 'dirties A–F' }),
          pages: pages({
            cells: { '0-5': 'gone' },
            marks: [mark(3, 'rows wiped!', 'red', 'bottom')],
          }),
          wal: wal(11, 16, 'BCEFD', {
            cells: { 15: 'hot' },
            marks: [mark(15, '14:12 DEL', 'red', 'bottom')],
          }),
          dumpBox: dumpBox({ tags: [tag('last good: 02:00', 'amber')] }),
          standby: standby({ tone: 'red', sub: 'replays DELETE!', tags: [tag('rows deleted!', 'red')] }),
          infoPanel: info('14:12 human mistake', [
            '! DELETE FROM ledger_entries;',
            '! WAL streams delete in ms',
            '! standby deletes A–F too',
          ]),
        },
        {
          p2d: p2d({ style: 'off' }),
          s2d: s2d({ style: 'off' }),
          a2d: a2d({ tone: 'red' }),
          d2b: d2b({ tone: 'red' }),
          d2w: d2w({ tone: 'red' }),
          b2p: b2p({ tone: 'red' }),
          w2s: w2s({ tone: 'red', label: 'replays!' }),
        },
        [
          { path: ['a2d', 'd2b', 'b2p'], kind: 'sql', rate: 1.2 },
          { path: ['a2d', 'd2w', 'w2s'], kind: 'wal', rate: 1.4 },
        ],
      ),
    },
    {
      short: 'Dump gap',
      chapter: 'problem',
      title: 'Nightly logical dumps leave huge RPO and slow RTO',
      body: [
        'A <span class="term">logical backup</span> exports schema definitions and table rows as SQL or structured records rather than copying raw disk files.',
        '<span class="term">RPO</span> (Recovery Point Objective) is the maximum duration of recent data a system can afford to lose after an incident. <span class="term">RTO</span> (Recovery Time Objective) is the maximum elapsed time allowed to restore a database and resume normal service.',
        'Restoring the 02:00 <code>pg_dump</code> archive via <code>pg_restore</code> loses 12 h 12 m of payouts (RPO = 43,920 s). Rebuilding every table and index takes 180 min (illustrative).',
      ],
      changes: [
        '− Admin CLI',
        '+ Restored DB from 02:00 pg_dump',
        '~ RPO 43,920 s (12 h 12 m payouts lost)',
        '~ RTO 180 min (rows + index rebuild)',
        '~ Restore point standby wiped → 02:00 dump',
      ],
      metrics: {
        rpo: { v: 43920, tone: 'bad' },
        rto: { v: 180, tone: 'bad' },
        caught: 1,
        target: '02:00 dump',
      },
      scene: scene(
        {
          payments: payments({ state: 'dim' }),
          settlement: settlement({ state: 'dim' }),
          primary: primary({ state: 'dim', sub: '14:12 wiped' }),
          storageZone: storageZone({ sub: 'C–F lost' }),
          buffers: buffers({ state: 'dim' }),
          pages: pages({
            cells: { '0-1': 'hot', '2-5': 'gone' },
            marks: [mark(4, '12 h 12 m lost', 'red', 'bottom')],
          }),
          wal: wal(11, 16, 'BCEFD', { state: 'dim' }),
          restoredDump: restoredDump({ tags: [tag('180 min index rebuild', 'red')] }),
          dumpBox: dumpBox({ sub: '02:00 archive only' }),
          standby: standby({ state: 'dim', tags: [tag('also wiped', 'red')] }),
          infoPanel: info('Logical dump limits', [
            '! RPO: 43,920 s (02:00 → 14:12)',
            '! RTO: 180 min (rows + indexes)',
            '# pg_restore reloads dump + DDL',
          ]),
        },
        {
          p2d: p2d({ style: 'off' }),
          s2d: s2d({ style: 'off' }),
          d2b: d2b({ style: 'off' }),
          d2w: d2w({ style: 'off' }),
          dump2res: dump2res({ tone: 'amber' }),
          w2s: w2s({ style: 'off' }),
        },
        [
          { path: ['dump2res'], kind: 'record', keys: ['A', 'B'], rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Physical base',
      chapter: 'solution',
      title: 'Copy raw 8 KiB files with a physical backup',
      body: [
        'A <span class="term">physical backup</span> copies a cluster’s raw data directories and 8 KiB page files directly at the file level.',
        'Running <code>pg_basebackup</code> streams raw data files plus the starting checkpoint LSN, skipping SQL reloads and index rebuilds.',
        'Because disk pages and B+Tree structures copy as raw blocks, RTO drops from 180 min to 25 min in this example. Without archived WAL, RPO stays at 43,920 s.',
      ],
      changes: [
        '− 02:00 pg_dump',
        '− Restored DB',
        '+ Base Backup (pg_basebackup raw 8 KiB files)',
        '~ Primary DB & Standby Replica back at 02:00 baseline',
        '~ RTO 180 → 25 min',
        '~ Restore point 02:00 dump → 02:00 base',
      ],
      metrics: {
        rpo: { v: 43920, tone: 'bad' },
        rto: { v: 25, tone: 'good' },
        caught: 1,
        target: '02:00 base',
      },
      scene: scene(
        {
          payments: payments(),
          settlement: settlement(),
          primary: primary(),
          storageZone: storageZone(),
          buffers: buffers(),
          pages: pages(),
          wal: wal(11, 16, 'BCEFD', {
            marks: [mark(11, 'backup LSN', 'teal', 'bottom')],
          }),
          baseBackup: baseBackup(210, { tags: [tag('25 min block copy', 'green')] }),
          standby: standby({ tags: [tag('in sync', 'green')] }),
          infoPanel: info('Physical base backup', [
            '+ pg_basebackup copies 8 KiB pages',
            '+ B+Trees included (no rebuild)',
            '! still lacks post-02:00 WAL',
          ]),
        },
        {
          p2d: p2d(),
          s2d: s2d(),
          d2b: d2b(),
          d2w: d2w(),
          b2p: b2p({ style: 'dashed' }),
          p2base: p2base({ tone: 'teal' }),
          w2base: w2base({ style: 'dashed' }),
          w2s: w2s(),
        },
        [
          { path: ['p2d', 'd2b'], kind: 'record', keys: ['A', 'B'], rate: 1.0 },
          { path: ['s2d', 'd2w', 'w2s'], kind: 'wal', keys: ['E', 'F'], rate: 1.0 },
          { path: ['p2base'], kind: 'page', rate: 1.2 },
        ],
      ),
    },
    {
      short: 'WAL archive',
      chapter: 'technique',
      title: 'Continuous WAL archiving shrinks RPO to seconds',
      body: [
        'With <code>wal_level</code> set to <code>replica</code>, turn <code>archive_mode</code> on and use <code>archive_command</code> to copy completed 16 MiB <code>pg_wal</code> segments to object storage.',
        'Monitor archive successes and errors in <code>pg_stat_archiver</code>, and set <code>archive_timeout</code> (e.g., 30 s, illustrative) so low-write databases still ship active segments promptly.',
        'Continuous archiving shrinks RPO from 43,920 s down to 30 s while keeping RTO at 25 min.',
      ],
      changes: [
        '− Standby Replica',
        '+ Object Storage zone with WAL archive',
        '~ Base Backup moved into Object Storage',
        '~ pg_wal continuously ships 16 MiB segments',
        '~ RPO 43,920 → 30 s',
        '~ Restore point 02:00 base → continuous WAL',
      ],
      metrics: {
        rpo: { v: 30, tone: 'good' },
        rto: 25,
        caught: 1,
        target: 'continuous WAL',
      },
      scene: scene(
        {
          payments: payments(),
          settlement: settlement(),
          primary: primary(),
          storageZone: storageZone(),
          buffers: buffers(),
          pages: pages(),
          wal: wal(11, 16, 'BCEFD', {
            marks: [mark(15, 'archived', 'green', 'bottom')],
          }),
          archiveZone: archiveZone(),
          baseBackup: baseBackup(114, { sub: '02:00 raw 8 KiB', tags: [tag('checksum OK', 'green')] }),
          walArchive: walArchive(11, 15, 'BCEF', {
            marks: [mark(15, '30 s RPO', 'green', 'bottom')],
          }),
          infoPanel: info('PG 17.12 WAL archiving', [
            '> wal_level = replica (default)',
            '> archive_mode = on',
            '> archive_timeout = 30 s (example)',
            '+ pg_stat_archiver tracks status',
          ]),
        },
        {
          p2d: p2d(),
          s2d: s2d(),
          d2b: d2b(),
          d2w: d2w(),
          b2p: b2p({ style: 'dashed' }),
          w2arch: w2arch({ tone: 'orange' }),
        },
        [
          { path: ['p2d', 'd2b'], kind: 'record', keys: ['A', 'B'], rate: 1.0 },
          { path: ['s2d', 'd2w', 'w2arch'], kind: 'wal', keys: ['A', 'B', 'C', 'E', 'F'], rate: 1.2 },
        ],
      ),
    },
    {
      short: 'PITR',
      chapter: 'solution',
      title: 'Point-in-time recovery stops just before 14:12',
      body: [
        'With <span class="term">point-in-time recovery</span> (PITR), the engine restores a base backup and replays archived WAL records up to a chosen timestamp, LSN, or transaction.',
        'On a new instance, set <code>restore_command</code> to fetch archived segments, <code>recovery_target_time</code> to <code>14:11:55</code>, and <code>recovery_target_timeline</code> to <code>latest</code>.',
        'PostgreSQL replays WAL up to five seconds before the delete, then pauses via <code>recovery_target_action</code> (defaults to <code>pause</code>) for inspection.',
        'Once balances look clean, resuming replay promotes the instance onto a fresh timeline.',
      ],
      callout: {
        kind: 'tip',
        text: 'Replaying over 12 hours of archived WAL adds a few minutes (RTO 28 min here, illustrative) and gives exact recovery to 14:11:55.',
      },
      changes: [
        '+ Recovery DB restoring Base Backup + WAL archive',
        '~ Replays WAL to target 14:11:55 on new timeline',
        '~ RTO 25 → 28 min (WAL replay)',
        '~ Restore point continuous WAL → 14:11:55',
      ],
      metrics: {
        rpo: { v: 30, tone: 'good' },
        rto: { v: 28, tone: 'good' },
        caught: 1,
        target: '14:11:55',
      },
      scene: pitrScene,
    },
    {
      short: 'Untested',
      chapter: 'tradeoff',
      title: 'Untested backups and broken archives fail during drills',
      body: [
        'Backups that are never restored in drills fail silently when you need them most.',
        'A misconfigured <code>archive_command</code> can drop a WAL segment and halt PITR. Falling back to an old dump pushes RPO to 43,920 s and RTO to 180 min (illustrative).',
        'Verify checksums with <code>pg_checksums</code>, alert on <code>pg_stat_archiver</code> failures, and run automated restore drills that rebuild and query real tables.',
      ],
      callout: {
        kind: 'warn',
        text: 'Forgetting parallel <code>pg_restore</code> jobs or leaving indexes unverified turns an emergency restore into a multi-hour outage.',
      },
      changes: [
        '~ WAL archive loses segment 12 (archive_command failure)',
        '~ Recovery DB halted at WAL gap',
        '~ RPO 30 → 43,920 s',
        '~ RTO 28 → 180 min',
        '~ Restore point 14:11:55 → WAL gap',
      ],
      metrics: {
        rpo: { v: 43920, tone: 'bad' },
        rto: { v: 180, tone: 'bad' },
        caught: 1,
        target: 'WAL gap',
      },
      scene: scene(
        {
          payments: payments({ state: 'dim' }),
          settlement: settlement({ state: 'dim' }),
          primary: primary({ state: 'dim', sub: '14:12 DELETE' }),
          storageZone: storageZone({ sub: 'frozen 14:12' }),
          buffers: buffers({ state: 'dim' }),
          pages: pages({ state: 'dim', cells: { '0-5': 'gone' } }),
          wal: wal(11, 16, 'BCEFD', {
            cells: { 15: 'hot' },
            marks: [mark(15, '14:12 DEL', 'red', 'bottom')],
          }),
          archiveZone: archiveZone({ sub: 'WAL gap!' }),
          baseBackup: baseBackup(114, { sub: '02:00 raw 8 KiB' }),
          walArchive: walArchive(11, 15, 'BCEF', {
            cells: { 12: 'gone' },
            marks: [mark(12, 'missing!', 'red', 'top')],
          }),
          recoveryDb: recoveryDb({
            tone: 'red',
            sub: 'stalled at gap',
            tags: [tag('WAL gap at 12!', 'red')],
          }),
          infoPanel: info('Why untested backups fail', [
            '! broken archive_command drops WAL',
            '! pg_stat_archiver error ignored',
            '+ fix: automated restore drills',
          ]),
        },
        {
          p2d: p2d({ style: 'off' }),
          s2d: s2d({ style: 'off' }),
          d2b: d2b({ style: 'off' }),
          d2w: d2w({ style: 'off' }),
          base2rec: base2rec({ tone: 'teal' }),
          arch2rec: arch2rec({ style: 'fail', label: 'gap!' }),
        },
        [
          { path: ['base2rec'], kind: 'batch', rate: 0.5 },
          { path: ['arch2rec'], kind: 'fail', rate: 1.0 },
        ],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Checksums, backups, and PITR summed up',
      body: [
        `<ul class="takeaways">
          <li>Enable <b>page checksums</b> (<code>initdb --data-checksums</code> or <code>pg_checksums</code>) so <code>shared_buffers</code> catches bitrot early.</li>
          <li>Streaming replicas faithfully replay accidental <code>DELETE</code> statements; replication is not a backup.</li>
          <li><b>Logical backups</b> (<code>pg_dump</code>) leave wide <b>RPO</b> gaps and slow index-rebuild <b>RTO</b>.</li>
          <li><b>Physical backups</b> (<code>pg_basebackup</code>) plus continuous <b>WAL archiving</b> shrink RPO to seconds.</li>
          <li><b>Point-in-time recovery</b> stops WAL at <code>recovery_target_time</code>; schedule automated restore drills to verify archives.</li>
        </ul>`,
      ],
      callout: {
        kind: 'next',
        text: 'Next up: <b>Composite, Covering &amp; Partial Indexes</b>. How to design multi-column B+Trees that answer dashboards without hitting the heap.',
      },
      changes: [
        '~ Automated restore drill verifies complete WAL archive',
        '~ Recovery DB promotes cleanly at 14:11:55',
        '~ RPO 43,920 → 30 s',
        '~ RTO 180 → 28 min',
        '~ Restore point WAL gap → 14:11:55',
      ],
      metrics: {
        rpo: { v: 30, tone: 'good' },
        rto: { v: 28, tone: 'good' },
        caught: 1,
        target: '14:11:55',
      },
      scene: pitrScene,
    },
  ],
};
