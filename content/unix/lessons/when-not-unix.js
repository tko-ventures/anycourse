import { box, log, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// Pressroom cast for auditing where classic Unix abstractions break down.
const emitter = (o = {}) => box(75, 175, 'press-emit', { icon: 'chart', tone: 'pink', sub: '1k events/s', ...o });
const imgFile = (o = {}) => box(75, 295, 'thumb.png', { icon: 'file', tone: 'blue', sub: 'raw bytes', ...o });
const pipeBuf = (to, keys, o = {}) => log(285, 175, 'pipe(2)', { slots: 5, to, keys, offsets: false, labelAt: 'top', tone: 'green', sub: 'ASCII lines', ...o });
const parser = (o = {}) => box(505, 175, 'press-parse', { icon: 'filter', tone: 'green', sub: 'awk / grep', ...o });
const store = (o = {}) => box(715, 175, 'press-agg', { icon: 'db', tone: 'teal', sub: 'metrics sink', ...o });

const procZone = (o = {}) => zone(395, 175, 390, 175, 'In-process zero-copy engine', { tone: 'teal', sub: '0 µs spawn', ...o });
const arrowMem = (o = {}) => log(290, 185, 'Arrow / Parquet', { slots: 4, to: 4, keys: ['A', 'B', 'C', 'D'], offsets: false, labelAt: 'top', tone: 'violet', sub: 'typed columns', ...o });
const duckEngine = (o = {}) => box(490, 185, 'DuckDB / Protobuf', { icon: 'gear', tone: 'teal', sub: 'zero-copy scan', ...o });

const appZone = (o = {}) => zone(400, 175, 500, 175, 'Integrated GUI process', { tone: 'violet', sub: 'shared scene graph', ...o });
const editorUi = (x = 115, y = 175, o = {}) => box(x, y, 'press-canvas', { icon: 'layers', tone: 'violet', sub: '60 Hz mouse drag', ...o });
const cliBridge = (o = {}) => box(365, 175, 'CLI bridge', { icon: 'split', tone: 'blue', sub: 'fork + text pipe', ...o });
const layoutCore = (x = 635, y = 175, o = {}) => box(x, y, 'press-layout', { icon: 'gear', tone: 'teal', sub: 'stateless CLI', ...o });

const worker = (o = {}) => box(175, 170, 'press-worker', { icon: 'code', tone: 'teal', sub: 'daemon process', ...o });
const unlinkNode = (o = {}) => box(545, 75, 'unlink + static fs', { icon: 'disk', tone: 'red', sub: 'no undo · local path', ...o });
const ioctlNode = (o = {}) => box(545, 170, 'ioctl(2) / fcntl(2)', { icon: 'gear', tone: 'amber', sub: 'ad-hoc opcodes', ...o });
const errnoNode = (o = {}) => box(545, 265, 'errno + job ctrl', { icon: 'alert', tone: 'red', sub: 'global int · SIGSTOP', ...o });

const hostZone = (o = {}) => zone(400, 175, 680, 200, 'Coarse UID / rwx security model', { tone: 'red', sub: 'ambient authority', ...o });
const capZone = (o = {}) => zone(400, 165, 680, 200, 'Capability security boundary', { tone: 'amber', sub: 'least privilege', ...o });
const plugin = (y = 180, o = {}) => box(155, y, 'preview-plugin', { icon: 'layers', tone: 'violet', sub: 'runs as UID 0', ...o });
const gate = (o = {}) => box(400, 180, 'UID 0 / rwx check', { icon: 'lock', tone: 'red', sub: 'all-or-nothing', ...o });
const capGate = (o = {}) => box(400, 170, 'Capability token', { icon: 'shield', tone: 'amber', sub: 'ro:/drafts only', ...o });
const drafts = (o = {}) => box(645, 125, '/drafts dir', { icon: 'file', tone: 'blue', sub: 'read granted', ...o });
const secrets = (y = 180, o = {}) => box(645, y, '/etc & keys', { icon: 'key', tone: 'red', sub: 'exposed to plugin', ...o });

const steadyCapScene = scene(
  {
    capZone: capZone(),
    plugin: plugin(170, { sub: 'unprivileged' }),
    capGate: capGate({ tags: [tag('Scoped caps', 'green')] }),
    drafts: drafts(),
    secrets: secrets(218, { tone: 'slate', state: 'dim', sub: 'access denied' }),
    board: panel(400, 390, 'Scorecard: Unix vs alternatives', [
      '+ Unix   → CLI, pipes, text config',
      '> Binary → Arrow, Parquet, DuckDB',
      '> GUI    → shared 60 Hz UI state',
      '+ Caps   → scoped tokens, seccomp',
    ], { w: 410 }),
  },
  {
    pCap: link('plugin', 'capGate', { label: 'cap token' }),
    cDraft: link('capGate', 'drafts', { label: 'read ok', fromSide: 'r', toSide: 'l', fromShift: -10 }),
    cSec: link('capGate', 'secrets', { label: 'blocked', style: 'off', fromSide: 'r', toSide: 'l', fromShift: 10 }),
  },
  [{ path: ['pCap', 'cDraft'], kind: 'cmd', bounce: true, back: 'bin', rate: 1.1 }],
);

export default {
  id: 'when-not-unix',
  title: 'When Not to Follow the Unix Way',
  summary: 'Where classic Unix files, pipes, text, and root permissions break down, and what fits better.',
  minutes: 10,
  level: 'intermediate',
  metrics: [
    { key: 'serPct', label: 'Serialize tax', unit: '%', better: 'lower' },
    { key: 'spawnUs', label: 'Spawn overhead', unit: 'µs', better: 'lower' },
    { key: 'typed', label: 'Type safety' },
    { key: 'fit', label: 'Capability fit' },
  ],
  legend: [
    ['line', 'ASCII text stream'],
    ['bin', 'typed binary / zero-copy'],
    ['cmd', 'UI / capability call'],
    ['sig', 'errno / signal'],
    ['fail', 'type clash / choke'],
  ],
  goals: [
    { text: 'Why Unix’s untyped bag of bytes files lack kernel schema safety', step: 2 },
    { text: 'When high-rate telemetry needs zero-copy columnar engines instead of pipes', step: 4 },
    { text: 'Why integrated GUIs beat separated CLI pipelines for 60 Hz editing', step: 6 },
    { text: 'Unix’s core warts: unlink permanence, ioctl, errno, and job control', step: 7 },
    { text: 'How capability security scopes authority instead of coarse UID 0', step: 9 },
  ],
  quiz: [
    {
      q: 'Why does concatenating <code>thumb.png</code> and <code>events.csv</code> with <code>cat</code> succeed without a kernel error on Unix?',
      options: [
        'The kernel converts PNG headers into CSV rows on read(2)',
        'Unix files are untyped byte arrays, so the kernel checks no schema',
        'Standard pipes automatically strip binary prefixes before stdout',
        'cat verifies MIME types only when stderr points to a terminal',
      ],
      answer: 1,
      why: 'TAOUP Ch. 20 points out that Unix treats every file as an untyped bag of bytes. Without kernel-enforced types, tools rely on fragile conventions like magic bytes.',
    },
    {
      q: 'Pressroom’s analytics pipeline processes 500,000 events a second and spends 78% of CPU parsing ASCII lines across pipes. What fixes this best?',
      options: [
        'Split the pipeline into smaller sed and awk stages for parallelism',
        'Increase PIPE_BUF by recompiling shell scripts with set -o pipefail',
        'Switch to a typed zero-copy columnar engine like Arrow or DuckDB',
        'Send JSON over HTTP between forked helper processes on every event',
      ],
      answer: 2,
      why: 'Text pipes shine for coarse glue, not tight numeric inner loops. Typed binary or columnar formats (Protobuf, Arrow, Parquet) with in-process engines eliminate parsing and copy overhead.',
    },
    {
      q: 'Why does a 60 Hz interactive layout canvas outgrow the Separated Engine and CLI pattern?',
      options: [
        'Spawning processes and serializing text on every drag breaks the 16 ms frame budget',
        'Unix window servers block all read(2) calls while a mouse button is held',
        'GUI toolkits cannot open standard file descriptors 0, 1, or 2',
        'Separated engines prohibit undo stacks from using local memory',
      ],
      answer: 0,
      why: 'Direct-manipulation GUIs require tight, shared in-memory scene state at frame rates. Forcing every pointer move through serialization and process boundaries adds jitter and fractures UI state.',
    },
    {
      q: 'A preview plugin only needs read access to <code>/drafts</code>, yet running it with <code>UID 0</code> lets a bug read <code>/etc</code> and signing keys. Which design closes this gap?',
      options: [
        'Add an extra ioctl(2) opcode to lock down the terminal session',
        'Switch the plugin from global errno integers to C++ exceptions',
        'Keep UID 0 and check file extensions inside the plugin’s config parser',
        'Use capability security so the plugin receives only a read-only /drafts token',
      ],
      answer: 3,
      why: 'Coarse UID 0 ambient authority grants full access across the host. Capability security binds unforgeable, least-privilege permissions directly to scoped tokens or handles.',
    },
  ],
  steps: [
    {
      short: 'Unix default',
      chapter: 'setup',
      title: 'Classic pipes work well at modest scale',
      body: [
        'Throughout this course, Pressroom gained modularity, text streams, and clean pipelines. Here, <code>press-emit</code> streams 1,000 events a second (illustrative) as ASCII lines through <code>pipe(2)</code> into <code>press-parse</code> and <code>press-agg</code>.',
        'At low volume, Unix tools snap together effortlessly. Serialize tax sits at 12%, spawn overhead is 40 µs, and operators can inspect live records with <code>grep</code>.',
      ],
      callout: { kind: 'insight', text: 'TAOUP Ch. 1 (pp. 27–28) and Ch. 20 (pp. 509–521) stress honest engineering: know both where Unix shines and where its own design breaks down.' },
      metrics: { serPct: 12, spawnUs: 40, typed: 'Text only', fit: 'Coarse UID' },
      scene: scene(
        {
          emitter: emitter(),
          pipeBuf: pipeBuf(3, ['A', 'B', 'C']),
          parser: parser(),
          store: store(),
          board: panel(400, 385, 'Classic Unix pipeline (1k/s)', [
            '+ human-readable ASCII lines',
            '+ grep and awk snap right in',
            '+ 12% serialize, 40 µs spawn',
          ], { w: 360 }),
        },
        {
          ePipe: link('emitter', 'pipeBuf', { label: 'write(2)' }),
          pParse: link('pipeBuf', 'parser', { label: 'read(2)' }),
          pStore: link('parser', 'store', { label: 'lines' }),
        },
        [{ path: ['ePipe', 'pParse', 'pStore'], kind: 'line', keys: ['A', 'B', 'C'], rate: 1 }],
      ),
    },
    {
      short: 'Bag of bytes',
      chapter: 'problem',
      title: 'Untyped bag-of-bytes files hide schema drift',
      body: [
        'TAOUP Ch. 20 (p. 513) calls Unix files an untyped <span class="term">bag of bytes</span>: raw byte arrays with no kernel-enforced format or schema.',
        'When a script accidentally feeds <code>thumb.png</code> into <code>pipe(2)</code> alongside CSV lines, the kernel raises zero error. Downstream <code>press-parse</code> and <code>press-agg</code> silently choke on corrupt rows.',
      ],
      callout: { kind: 'warn', text: 'Without kernel file types, Unix programs rely on extensions and magic bytes. One naive <code>cat</code> or format drift corrupts streams silently.' },
      changes: [
        '+ thumb.png raw bytes added',
        '~ pipe(2) carries mixed untyped stream',
        '~ press-parse and press-agg hit schema drift',
        '~ Type safety → Untyped',
      ],
      metrics: { serPct: 12, spawnUs: 40, typed: { v: 'Untyped', tone: 'bad' }, fit: 'Coarse UID' },
      scene: scene(
        {
          emitter: emitter(),
          imgFile: imgFile(),
          pipeBuf: pipeBuf(4, ['A', 'B', 'C', 'D'], { cells: { 3: 'hot' }, tone: 'red', sub: 'no kernel type' }),
          parser: parser({ tone: 'red', state: 'hot', tags: [tag('corrupt parse', 'red')] }),
          store: store({ tone: 'red', tags: [tag('schema drift', 'red')] }),
          board: panel(400, 385, 'Untyped bag of bytes (Ch. 20)', [
            '! kernel sees raw byte arrays',
            '! cat thumb.png + csv = silent mix',
            '! tools guess types by magic bytes',
          ], { w: 360 }),
        },
        {
          ePipe: link('emitter', 'pipeBuf', { label: 'CSV' }),
          iPipe: link('imgFile', 'pipeBuf', { label: 'cat', style: 'fail', fromSide: 'r', toSide: 'l' }),
          pParse: link('pipeBuf', 'parser', { label: 'mixed', style: 'fail' }),
          pStore: link('parser', 'store', { label: 'bad rows', style: 'fail' }),
        },
        [
          { path: ['ePipe', 'pParse'], kind: 'line', keys: ['A', 'B'], rate: 0.8 },
          { path: ['iPipe', 'pParse', 'pStore'], kind: 'fail', rate: 1.0 },
        ],
      ),
    },
    {
      short: 'Pipe & parse',
      chapter: 'problem',
      title: 'High-rate telemetry chokes on ASCII pipes',
      body: [
        'Now telemetry jumps to 500,000 events a second (illustrative). Textual pipelines pay twice: every process converts numbers to ASCII and back, and <code>pipe(2)</code> copies bytes across the kernel boundary.',
        'Serialize tax climbs from 12% to 78% of CPU time, while spawning batch filter stages adds 450 µs of spawn overhead.',
      ],
      callout: { kind: 'warn', text: 'Rule of Composition assumes the work inside each filter outweighs serialization and process spawn. Tight event loops invert that ratio.' },
      changes: [
        '− thumb.png removed',
        '~ press-emit spikes to 500k events/s',
        '~ Serialize tax 12% → 78%',
        '~ Spawn overhead 40 → 450 µs',
      ],
      metrics: { serPct: { v: 78, tone: 'bad' }, spawnUs: { v: 450, tone: 'bad' }, typed: { v: 'Untyped', tone: 'bad' }, fit: 'Coarse UID' },
      scene: scene(
        {
          emitter: emitter({ sub: '500k events/s', state: 'hot', tags: [tag('500k/s burst', 'red')] }),
          pipeBuf: pipeBuf(5, ['A', 'B', 'C', 'D', 'E'], { cells: { '0-4': 'hot' }, tone: 'red', sub: '64 KiB full' }),
          parser: parser({ tone: 'red', state: 'hot', load: 0.96, tags: [tag('78% serialize', 'red')] }),
          store: store({ tone: 'red', tags: [tag('450 µs spawn', 'red')] }),
          board: panel(400, 385, 'Telemetry chokes on ASCII pipes', [
            '! 78% CPU spent in ASCII parse',
            '! pipe(2) copies user ↔ kernel',
            '! fork/exec adds 450 µs per batch',
          ], { w: 360 }),
        },
        {
          ePipe: link('emitter', 'pipeBuf', { label: 'write(2)', style: 'fail' }),
          pParse: link('pipeBuf', 'parser', { label: 'read(2)', style: 'fail' }),
          pStore: link('parser', 'store', { label: 'parse', style: 'fail' }),
        },
        [{ path: ['ePipe', 'pParse', 'pStore'], kind: 'fail', rate: 2.2 }],
      ),
    },
    {
      short: 'Zero-copy',
      chapter: 'solution',
      title: 'Typed zero-copy engines skip parse and spawn',
      body: [
        'For dense analytics, Pressroom drops shell pipes for a <span class="term">zero-copy</span> design. Readers scan mapped binary buffers directly in memory without cross-process copies or ASCII parsing.',
        'Schemas in Protobuf, Apache Arrow, or Parquet enforce strict types, while embedded engines like DuckDB or SQLite query columns in process. Serialize tax drops to 4% and spawn overhead hits 0 µs.',
      ],
      callout: { kind: 'tip', text: 'Keep text streams at coarse human boundaries; switch to typed binary and columnar layouts when serialization dominates CPU.' },
      changes: [
        '− pipe(2) and press-parse removed',
        '+ In-process zero-copy engine with Arrow / Parquet and DuckDB / Protobuf',
        '~ Serialize tax 78% → 4%',
        '~ Spawn overhead 450 → 0 µs',
        '~ Type safety → Schema',
      ],
      metrics: { serPct: 4, spawnUs: 0, typed: { v: 'Schema', tone: 'good' }, fit: 'Coarse UID' },
      scene: scene(
        {
          emitter: emitter({ sub: '500k events/s' }),
          procZone: procZone(),
          arrowMem: arrowMem(),
          duckEngine: duckEngine({ tags: [tag('4% serialize', 'green')] }),
          store: store({ sub: 'Parquet sink', tags: [tag('Schema', 'green')] }),
          board: panel(400, 385, 'Typed binary beats ASCII pipes', [
            '+ Protobuf & Arrow enforce schemas',
            '+ DuckDB/SQLite scan mmap pages',
            '+ 0 µs spawn, 4% serialize tax',
          ], { w: 360 }),
        },
        {
          eMem: link('emitter', 'arrowMem', { label: 'mmap(2)' }),
          memDuck: link('arrowMem', 'duckEngine', { label: 'ptr' }),
          duckStore: link('duckEngine', 'store', { label: 'cols' }),
        },
        [{ path: ['eMem', 'memDuck', 'duckStore'], kind: 'bin', rate: 1.8 }],
      ),
    },
    {
      short: 'Tight GUI',
      chapter: 'problem',
      title: 'Rich direct-manipulation GUIs fight pipe separation',
      body: [
        'Next, Pressroom audits its interactive page-layout editor, <code>press-canvas</code>. Forcing every 60 Hz mouse drag (a 16 ms budget) through a CLI bridge breaks smoothness. Forking helpers pushes spawn overhead to 320 µs and serialize tax to 35%.',
        'TAOUP Ch. 1 (p. 28) notes that Unix excels at batch and text tools, yet lagged at tightly coupled, direct-manipulation graphical interfaces.',
      ],
      callout: { kind: 'warn', text: 'Separating engine and UI works for batch renders and dashboards, not when pixels, hit-testing, and undo trees share millisecond state.' },
      changes: [
        '− press-emit, In-process zero-copy engine, Arrow / Parquet, DuckDB / Protobuf, press-agg',
        '+ press-canvas, CLI bridge, and press-layout',
        '~ Serialize tax 4% → 35%',
        '~ Spawn overhead 0 → 320 µs',
        '~ Type safety → Text cmds',
      ],
      metrics: { serPct: { v: 35, tone: 'warn' }, spawnUs: { v: 320, tone: 'bad' }, typed: 'Text cmds', fit: 'Coarse UID' },
      scene: scene(
        {
          editorUi: editorUi(),
          cliBridge: cliBridge({ load: 0.9, tags: [tag('320 µs spawn', 'red')] }),
          layoutCore: layoutCore(635, 175, { state: 'hot', tone: 'red', tags: [tag('missed 16 ms', 'red')] }),
          board: panel(400, 385, 'Separated CLI chokes on 60 Hz UI', [
            '! 35% tax serializing canvas JSON',
            '! 320 µs spawn per pointer tick',
            '! undo & selection state fractures',
          ], { w: 360 }),
        },
        {
          uiCli: link('editorUi', 'cliBridge', { label: 'text cmds', style: 'fail' }),
          cliCore: link('cliBridge', 'layoutCore', { label: 'fork/pipe', style: 'fail' }),
        },
        [{ path: ['uiCli', 'cliCore'], kind: 'fail', rate: 2.0 }],
      ),
    },
    {
      short: 'Direct UI',
      chapter: 'solution',
      title: 'Shared state wins for rich graphical editors',
      body: [
        'Moving <code>press-canvas</code> and <code>press-layout</code> into one integrated GUI process cuts spawn overhead to 0 µs and serialize tax to 2%. Pointer events mutate a typed DOM and GPU buffer directly.',
        'TAOUP Ch. 13 (pp. 355–357) observes the same trade-off in Emacs: when rich interactive workflows share deep state, an integrated extensible host beats loose process boundaries.',
      ],
      callout: { kind: 'insight', text: 'Keep headless CLIs for automation, and use an integrated in-memory state tree when human direct manipulation needs 60 Hz feedback.' },
      changes: [
        '− CLI bridge removed',
        '+ Integrated GUI process joins press-canvas and press-layout',
        '~ Serialize tax 35% → 2%',
        '~ Spawn overhead 320 → 0 µs',
        '~ Type safety → Typed DOM',
      ],
      metrics: { serPct: 2, spawnUs: 0, typed: { v: 'Typed DOM', tone: 'good' }, fit: 'Coarse UID' },
      scene: scene(
        {
          appZone: appZone(),
          editorUi: editorUi(265, 185, { sub: '60 Hz direct input', tags: [tag('0 µs spawn', 'green')] }),
          layoutCore: layoutCore(535, 185, { sub: 'shared scene & GPU', tags: [tag('Typed DOM', 'green')] }),
          board: panel(400, 385, 'Integrated state wins rich GUIs', [
            '+ direct manipulation at 60 Hz',
            '+ typed scene graph + undo stack',
            '+ Ch. 13: deep state stays together',
          ], { w: 360 }),
        },
        {
          uiCore: link('editorUi', 'layoutCore', { label: '2% · in-mem ptr', heads: 'both' }),
        },
        [{ path: ['uiCore'], kind: 'cmd', bounce: true, back: 'bin', rate: 1.5 }],
      ),
    },
    {
      short: 'Kernel warts',
      chapter: 'problem',
      title: 'OS warts: unlink, ioctl, errno, and job control',
      body: [
        'TAOUP Ch. 20 (pp. 510–518) catalogs classic Unix OS flaws that still bite <code>press-worker</code> daemons today. File deletion via <code>unlink</code> is permanent with no built-in versioning, while filesystem APIs assume static local disks.',
        'Device control leaked into ad-hoc <code>ioctl(2)</code> and <code>fcntl(2)</code> opcodes, while job control (<code>SIGINT</code>, <code>SIGSTOP</code>) bolted onto terminals. Meanwhile, C’s global <code>errno</code> drops structured context.',
      ],
      callout: { kind: 'warn', text: 'Modern languages replace bare <code>errno</code> with typed errors or exceptions, and cloud storage adds snapshots to soften permanent <code>unlink</code>.' },
      changes: [
        '− Integrated GUI process, press-canvas, and press-layout',
        '+ press-worker, unlink + static fs, ioctl(2) / fcntl(2), and errno + job ctrl',
        '~ Type safety → errno int',
      ],
      metrics: { serPct: 2, spawnUs: 0, typed: { v: 'errno int', tone: 'warn' }, fit: 'Coarse UID' },
      scene: scene(
        {
          worker: worker(),
          unlinkNode: unlinkNode(),
          ioctlNode: ioctlNode(),
          errnoNode: errnoNode(),
          board: panel(400, 395, 'TAOUP Ch. 20 Unix design warts', [
            '! unlink deletes permanently',
            '! ioctl(2)/fcntl(2) break file I/O',
            '! errno drops stack & context',
            '! job ctrl bolts onto TTY signals',
          ], { w: 360 }),
        },
        {
          wUnlink: link('worker', 'unlinkNode', { label: 'rm', style: 'fail', fromSide: 'r', toSide: 'l', fromShift: -12 }),
          wIoctl: link('worker', 'ioctlNode', { label: 'ctl', fromSide: 'r', toSide: 'l' }),
          wErrno: link('worker', 'errnoNode', { label: 'err', style: 'fail', fromSide: 'r', toSide: 'l', fromShift: 12 }),
        },
        [
          { path: ['wUnlink'], kind: 'fail', rate: 0.8 },
          { path: ['wIoctl'], kind: 'cmd', rate: 0.8 },
          { path: ['wErrno'], kind: 'sig', rate: 1.0 },
        ],
      ),
    },
    {
      short: 'UID 0 hazard',
      chapter: 'problem',
      title: 'Coarse UID 0 and rwx permissions leak authority',
      body: [
        'TAOUP Ch. 20 (p. 519) flags another structural flaw: Unix’s coarse user-ID and <code>rwx</code> bitmask security. Authority is ambient, tied to who runs the process rather than what a specific task needs.',
        'Pressroom’s <code>preview-plugin</code> only needs to read draft Markdown. Yet running under <code>UID 0</code> (root) or a broad user account lets any parser bug read <code>/etc</code> and signing keys.',
      ],
      callout: { kind: 'warn', text: 'Ambient authority means every library inside a process inherits the user’s full power. Static <code>rwx</code> bits cannot grant narrow, temporary scope.' },
      changes: [
        '− press-worker, unlink + static fs, ioctl(2) / fcntl(2), and errno + job ctrl',
        '+ Coarse UID / rwx security model with preview-plugin, UID 0 / rwx check, and /etc & keys',
        '~ Type safety → Typed DOM',
        '~ Capability fit → All-or-none',
      ],
      metrics: { serPct: 2, spawnUs: 0, typed: 'Typed DOM', fit: { v: 'All-or-none', tone: 'bad' } },
      scene: scene(
        {
          hostZone: hostZone(),
          plugin: plugin(),
          gate: gate({ tags: [tag('Full host access', 'red')] }),
          secrets: secrets(),
          board: panel(400, 390, 'Ambient authority fails least privilege', [
            '! UID 0 bypasses all rwx checks',
            '! one plugin bug owns whole host',
            '! static user groups cannot scope',
          ], { w: 380 }),
        },
        {
          pGate: link('plugin', 'gate', { label: 'open(2)', style: 'fail' }),
          gSec: link('gate', 'secrets', { label: 'unscoped', style: 'fail' }),
        },
        [{ path: ['pGate', 'gSec'], kind: 'fail', rate: 1.3 }],
      ),
    },
    {
      short: 'Capabilities',
      chapter: 'solution',
      title: 'Capability security scopes authority beyond UID 0',
      body: [
        'Modern systems fix coarse UID permissions with <span class="term">capability security</span>. Access depends on holding an unforgeable token scoped to one exact task, not global identity.',
        'With Linux capabilities, seccomp filters, Capsicum, or scoped OAuth tokens, <code>preview-plugin</code> holds read-only access to <code>/drafts</code> while <code>/etc</code> and keys stay unreachable. Know when Unix fits, and when alternatives win.',
      ],
      callout: { kind: 'insight', text: 'TAOUP’s Rule of Diversity rejects one true way: pair Unix pipes with zero-copy engines, integrated UIs, and capability security where each fits.' },
      changes: [
        '− Coarse UID / rwx security model and UID 0 / rwx check',
        '+ Capability security boundary with Capability token and /drafts dir',
        '~ Type safety → Strict',
        '~ Capability fit → Scoped caps',
      ],
      metrics: { serPct: 2, spawnUs: 0, typed: { v: 'Strict', tone: 'good' }, fit: { v: 'Scoped caps', tone: 'good' } },
      scene: steadyCapScene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Judgment: when Unix wins and when it breaks',
      body: [
        '<ul class="takeaways"><li>Unix files are an untyped <b>bag of bytes</b>: add explicit schemas when format drift is costly.</li><li>High-frequency telemetry chokes on ASCII pipes: use typed <b>zero-copy</b> formats like Arrow, Parquet, or DuckDB.</li><li>Rich 60 Hz direct-manipulation GUIs need integrated shared state rather than forked CLI bridges.</li><li>Watch classic Unix warts: permanent <code>unlink</code>, ad-hoc <code>ioctl(2)</code>/<code>fcntl(2)</code>, TTY job control, and bare <code>errno</code>.</li><li>Replace coarse <code>UID 0</code> and <code>rwx</code> ambient authority with fine-grained <b>capability security</b>.</li></ul>',
      ],
      metrics: { serPct: 2, spawnUs: 0, typed: { v: 'Strict', tone: 'good' }, fit: { v: 'Scoped caps', tone: 'good' } },
      scene: steadyCapScene,
    },
  ],
};
