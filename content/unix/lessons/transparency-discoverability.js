import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// The Pressroom cast: Operator invokes press-sync, which talks to Mail server
// over IMAP/SMTP, compiles helpers with gcc, and tracks state on disk.
const operator = (o = {}) => box(80, 155, 'Operator', { icon: 'user', tone: 'slate', sub: 'CLI / admin', ...o });
const ui = (o = {}) => box(90, 345, 'press-ui', { icon: 'globe', tone: 'violet', sub: 'friendly GUI', ...o });
const sync = (o = {}) => box(330, 155, 'press-sync', { icon: 'gear', tone: 'teal', sub: 'fetch & build', ...o });
const mail = (o = {}) => box(685, 155, 'Mail server', { icon: 'mail', tone: 'orange', sub: 'IMAP + SMTP', ...o });
const cc = (o = {}) => box(255, 345, 'gcc', { icon: 'code', tone: 'teal', sub: 'native build', ...o });
const cache = (o = {}) => box(420, 345, 'sync.dat', { icon: 'disk', tone: 'teal', sub: 'binary cache', ...o });
const trace = (o = {}) => box(90, 345, 'Trace log', { icon: 'search', tone: 'pink', sub: 'FD 2 (-v)', ...o });
const guard = (o = {}) => zone(330, 158, 206, 134, 'Safety guard', { tone: 'amber', sub: 'masks errno', ...o });

const opSync = (o = {}) => link('operator', 'sync', { label: 'run', ...o });
const syncMail = (o = {}) => link('sync', 'mail', { label: 'IMAP / SMTP', ...o });
const syncCc = (o = {}) => link('sync', 'cc', { label: 'compile', fromSide: 'b', toSide: 't', fromShift: -20, mid: 0.68, labelAt: 0.72, ...o });
const syncCache = (o = {}) => link('sync', 'cache', { label: 'write', fromSide: 'b', toSide: 't', fromShift: 25, mid: 0.55, labelAt: 0.7, ...o });
const syncTrace = (o = {}) => link('sync', 'trace', { label: 'stderr', tone: 'amber', fromSide: 'b', toSide: 't', fromShift: -48, mid: 0.38, labelAt: 0.45, ...o });

const finalScene = scene(
  {
    operator: operator(),
    sync: sync({ tags: [tag('redact secrets', 'amber')] }),
    mail: mail(),
    trace: trace({ state: 'hot', sub: '640 KiB flood', tags: [tag('PASS redacted', 'green')] }),
    cc: cc({ sub: '-E / -S / -v', tags: [tag('inspectable', 'green')] }),
    cache: cache({ label: 'sync.idx + .pid', icon: 'file', tone: 'blue', sub: 'plain text' }),
    board: panel(645, 345, 'Trace volume & secret guard', [
      '! always-on -v → 640 KiB flood',
      '! raw wire logs leak passwords',
      '+ default quiet, -v opt-in',
      '+ redact: LOGIN user ********',
    ]),
  },
  {
    opSync: opSync({ label: 'press-sync -v' }),
    syncMail: syncMail({ label: 'IMAP / SMTP', tone: 'blue' }),
    syncTrace: syncTrace(),
    syncCc: syncCc({ label: '-E / -S / -v', tone: 'teal' }),
    syncCache: syncCache({ label: 'text lines', tone: 'green' }),
  },
  [
    { path: ['opSync'], kind: 'cmd', rate: 0.7 },
    { path: ['syncMail'], kind: 'cmd', bounce: true, back: 'line', rate: 0.8 },
    { path: ['syncCc'], kind: 'line', rate: 0.6 },
    { path: ['syncCache'], kind: 'line', rate: 0.6 },
    { path: ['syncTrace'], kind: 'diag', rate: 1.9 },
  ],
);

export default {
  id: 'transparency-discoverability',
  title: 'Transparency vs Discoverability',
  summary: 'Make internal state, wire transcripts, and build stages inspectable without hiding behind opaque guardrails.',
  minutes: 10,
  level: 'intermediate',
  metrics: [
    { key: 'mttrMin', label: 'MTTR', unit: 'min', better: 'lower' },
    { key: 'opaque', label: 'Opaque steps', better: 'lower' },
    { key: 'traceKb', label: 'Trace volume', unit: 'KiB' },
    { key: 'hangs', label: 'Silent hangs', better: 'lower' },
  ],
  legend: ['cmd', 'line', 'diag', 'bin', 'fail'],
  goals: [
    { text: 'Why a silent hang with zero clues stretches diagnosis', step: 2 },
    { text: 'How discoverability differs from transparency', step: 3 },
    { text: 'How verbose tracing exposes live wire transcripts', step: 4 },
    { text: 'Exposing compiler stages with -E, -S, and -v', step: 5 },
    { text: 'Why overprotectiveness hides state and blocks recovery', step: 7 },
    { text: 'Managing trace volume, noise, and secret redaction', step: 9 },
  ],
  quiz: [
    {
      q: 'A GUI sync client has clear buttons and a setup wizard, yet prints only “Sync failed” when an IMAP fetch stalls. How does TAOUP classify this tool?',
      options: [
        'High transparency and high discoverability',
        'High discoverability, low transparency',
        'Low discoverability, high transparency',
        'Low transparency and zero configuration',
      ],
      answer: 1,
      why: 'Discoverability measures how easily newcomers spot UI features, while transparency measures how clearly operators can see live internal state. Unlike TAOUP’s <code>kmail</code>, which echoes SMTP lines in its status bar, a silent GUI hides wire failures.',
    },
    {
      q: 'A C helper compiles without warnings, yet a macro expands wrongly before code generation. Which <code>gcc</code> flag lets you inspect the exact preprocessed source text?',
      options: [
        '<code>gcc -E</code> to stop after preprocessing and emit source text',
        '<code>gcc -S</code> to skip linking and write machine-code objects',
        '<code>gcc -O0</code> to turn off all compiler optimizations',
        '<code>gcc -q</code> to hide driver sub-command invocations',
      ],
      answer: 0,
      why: '<code>gcc -E</code> stops right after the preprocessor and prints expanded C lines to standard output. <code>-S</code> emits assembly text after compilation, and <code>-v</code> prints driver sub-commands.',
    },
    {
      q: 'After a crash, <code>press-sync</code> hangs because a safety wrapper wrote an undocumented binary lockfile in <code>/var/tmp</code> and suppresses the raw <code>EEXIST</code> error. What design trap is this?',
      options: [
        'Rule of Silence: omitting banners from standard output',
        'Data-driven design: moving state out of program code',
        'Overprotectiveness: hiding state and blocking recovery',
        'Rule of Separation: splitting policy from engine',
      ],
      answer: 2,
      why: 'TAOUP calls this overprotectiveness: wrapping state and OS errors in opaque guardrails that stop operators from inspecting or clearing stale locks. A plain-text PID file and real error details allow safe repair.',
    },
    {
      q: 'Turning <code>press-sync -v</code> on by default in cron jobs cuts diagnosis time, but creates two new risks. Which pair of practices prevents both?',
      options: [
        'Write traces to standard output and store lockfiles in binary',
        'Buffer all trace lines in RAM and disable exit codes',
        'Keep <code>-v</code> always enabled and compress logs on failure',
        'Keep normal runs silent, make <code>-v</code> opt-in, and redact credentials',
      ],
      answer: 3,
      why: 'Always-on verbose tracing floods logs and risks writing plaintext passwords into wire transcripts. Making <code>-v</code> opt-in preserves quiet defaults, and redacting credentials protects secrets when tracing is enabled.',
    },
  ],
  steps: [
    {
      short: 'Black boxes',
      chapter: 'setup',
      title: 'Pressroom syncs and builds inside black boxes',
      body: [
        'Pressroom’s nightly <code>press-sync</code> pulls drafts from <code>Mail server</code> over IMAP and SMTP, compiles helpers with <code>gcc</code>, and saves state in binary <code>sync.dat</code>.',
        'All 3 stages run with zero diagnostic output. While everything works, a typical restart takes 2 minutes and nobody notices how blind the pipeline is.',
      ],
      callout: { kind: 'insight', text: 'Healthy runs hide design blind spots. You only learn whether a system is inspectable when a production stage stalls.' },
      metrics: { mttrMin: 2, opaque: 3, traceKb: 0, hangs: 0 },
      scene: scene(
        {
          operator: operator(),
          sync: sync(),
          mail: mail(),
          cc: cc(),
          cache: cache(),
          board: panel(645, 345, 'Healthy run (no traces)', [
            '  press-sync --run',
            '  fetch + gcc + cache: OK',
            '# 0 KiB trace emitted',
            '# 3 stages hidden inside',
          ]),
        },
        {
          opSync: opSync(),
          syncMail: syncMail(),
          syncCc: syncCc(),
          syncCache: syncCache(),
        },
        [
          { path: ['opSync'], kind: 'cmd', rate: 0.7 },
          { path: ['syncMail'], kind: 'cmd', bounce: true, back: 'line', rate: 0.8 },
          { path: ['syncCc'], kind: 'bin', rate: 0.5 },
          { path: ['syncCache'], kind: 'bin', rate: 0.5 },
        ],
      ),
    },
    {
      short: 'Silent hang',
      chapter: 'problem',
      title: 'A silent hang leaves zero clues',
      body: [
        'One night <code>press-sync</code> stalls halfway through a run. The desktop <code>press-ui</code> frontend pops up a tidy “Sync failed” alert, while <code>sync.dat</code> sits unreadable on disk.',
        'With 0 KiB of traces and 3 opaque stages, the operator cannot tell whether IMAP, <code>gcc</code>, or the cache stalled. MTTR climbs to 45 minutes.',
      ],
      callout: { kind: 'warn', text: 'Silent hangs force operators into blind guesswork, multiplying outage time even when the underlying fault is tiny.' },
      changes: [
        '+ press-ui shows generic failure alert',
        '~ Healthy run (no traces) → What the operator sees',
        '~ Mail server stops replying',
        '~ Silent hangs 0 → 1, MTTR 2 → 45 min',
      ],
      metrics: { mttrMin: { v: 45, tone: 'bad' }, opaque: 3, traceKb: 0, hangs: { v: 1, tone: 'bad' } },
      scene: scene(
        {
          operator: operator(),
          ui: ui({ tags: [tag('Sync failed', 'red')] }),
          sync: sync({ state: 'hot', tags: [tag('stalled', 'red')] }),
          mail: mail({ state: 'down', tags: [tag('no reply', 'red')] }),
          cc: cc({ state: 'dim' }),
          cache: cache({ state: 'dim' }),
          board: panel(645, 345, 'What the operator sees', [
            '! Alert: "Sync failed"',
            '# 0 KiB trace logged',
            '# mail, gcc, or cache?',
            '! MTTR climbs to 45 min',
          ]),
        },
        {
          opUi: link('operator', 'ui', { label: 'clicks', fromSide: 'b', toSide: 't' }),
          uiSync: link('ui', 'sync', { label: 'starts', fromSide: 'r', toSide: 'l', mid: 0.22 }),
          syncMail: syncMail({ label: 'IMAP?', style: 'fail', tone: 'red' }),
          syncCc: syncCc({ style: 'off' }),
          syncCache: syncCache({ label: 'binary', style: 'dashed' }),
        },
        [
          { path: ['opUi', 'uiSync'], kind: 'cmd', rate: 0.6 },
          { path: ['syncMail'], kind: 'fail', rate: 0.9 },
          { path: ['syncCache'], kind: 'bin', rate: 0.4 },
        ],
      ),
    },
    {
      short: 'Two axes',
      chapter: 'insight',
      title: 'Discoverability is not transparency',
      body: [
        'TAOUP Ch. 6 separates two distinct traits. <span class="term">Discoverability</span> is how easily a newcomer finds features on first look without reading a manual.',
        '<span class="term">Transparency</span> is how clearly an operator can see live internal state, data structures, and wire behavior while a program runs.',
        'Many GUIs hide errors behind vague alerts. By contrast, TAOUP praises <code>kmail</code> for echoing live SMTP lines in its status bar, much like CLI <code>fetchmail -v</code> prints wire transcripts.',
      ],
      callout: { kind: 'insight', text: 'A polished UI can look inviting and still leave operators blind at 3 a.m. Discoverability and transparency are orthogonal axes.' },
      changes: [
        '~ What the operator sees → Discoverability vs Transparency',
        '~ press-ui tagged discoverable yet opaque',
      ],
      metrics: { mttrMin: { v: 45, tone: 'bad' }, opaque: 3, traceKb: 0, hangs: { v: 1, tone: 'bad' } },
      scene: scene(
        {
          operator: operator(),
          ui: ui({ tags: [tag('discoverable', 'violet'), tag('opaque', 'red')] }),
          sync: sync({ state: 'hot', tags: [tag('stalled', 'red')] }),
          mail: mail({ state: 'down', tags: [tag('no reply', 'red')] }),
          cc: cc({ state: 'dim' }),
          cache: cache({ state: 'dim' }),
          board: panel(645, 345, 'Discoverability vs Transparency', [
            '! typical GUI: hides wire errors',
            '+ kmail: UI + SMTP status bar',
            '+ fetchmail: terse CLI, -v trace',
            '# design for both axes',
          ]),
        },
        {
          opUi: link('operator', 'ui', { label: 'clicks', fromSide: 'b', toSide: 't' }),
          uiSync: link('ui', 'sync', { label: 'starts', fromSide: 'r', toSide: 'l', mid: 0.22 }),
          syncMail: syncMail({ label: 'IMAP?', style: 'fail', tone: 'red' }),
          syncCc: syncCc({ style: 'off' }),
          syncCache: syncCache({ label: 'binary', style: 'dashed' }),
        },
        [
          { path: ['opUi', 'uiSync'], kind: 'cmd', rate: 0.6 },
          { path: ['syncMail'], kind: 'fail', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Wire trace',
      chapter: 'solution',
      title: 'Wire transcripts with verbose tracing',
      body: [
        'Pressroom borrows <code>fetchmail -v</code>’s cure: <span class="term">verbose tracing</span>, an opt-in mode that prints live protocol exchanges and internal steps to <code>stderr</code>.',
        'Running <code>press-sync -v</code> opens a <code>Trace log</code> emitting 18 KiB of IMAP lines. The transcript immediately pinpoints message 412 timing out, ending the silent hang and cutting MTTR to 12 minutes.',
      ],
      callout: { kind: 'tip', text: 'Because text protocols like IMAP and SMTP speak readable lines, echoing wire traffic with <code>-v</code> makes network bugs obvious.' },
      changes: [
        '− press-ui',
        '+ Trace log on stderr (FD 2)',
        '~ Discoverability vs Transparency → fetchmail -v transcript',
        '~ Silent hangs 1 → 0, Opaque steps 3 → 2',
        '~ Trace volume 0 → 18 KiB, MTTR 45 → 12 min',
      ],
      metrics: { mttrMin: 12, opaque: 2, traceKb: 18, hangs: 0 },
      scene: scene(
        {
          operator: operator(),
          sync: sync({ tags: [tag('-v enabled', 'pink')] }),
          mail: mail({ tags: [tag('timeout at 412', 'amber')] }),
          trace: trace({ tags: [tag('18 KiB trace', 'pink')] }),
          cc: cc({ state: 'dim' }),
          cache: cache({ state: 'dim' }),
          board: panel(645, 345, 'fetchmail -v transcript', [
            '> A001 LOGIN press ...',
            '< * OK IMAP ready',
            '> A002 UID FETCH 412',
            '! * BYE Timeout at msg 412',
          ]),
        },
        {
          opSync: opSync({ label: 'press-sync -v' }),
          syncMail: syncMail({ label: 'IMAP trace', tone: 'blue' }),
          syncTrace: syncTrace(),
          syncCc: syncCc({ style: 'off' }),
          syncCache: syncCache({ style: 'off' }),
        },
        [
          { path: ['opSync'], kind: 'cmd', rate: 0.7 },
          { path: ['syncMail'], kind: 'cmd', bounce: true, back: 'line', rate: 0.9 },
          { path: ['syncTrace'], kind: 'diag', rate: 1.2 },
        ],
      ),
    },
    {
      short: 'Stage dumps',
      chapter: 'technique',
      title: 'Compiler stages from -E and -S to -v',
      body: [
        'Wire traces cleared the network blind spot, leaving native compilation and the cache opaque. Pressroom applies <code>gcc</code>’s stage-inspection model verified in our Linux lab.',
        '<code>gcc -E</code> stops after preprocessing (744 lines of expanded C text), and <code>gcc -S</code> emits readable <code>.s</code> assembly. Adding <code>gcc -v</code> prints exact <code>cc1</code> and <code>collect2</code> sub-commands, dropping opaque steps to 1.',
      ],
      callout: { kind: 'tip', text: 'Let operators stop any multi-stage tool between phases and inspect its intermediate output as plain text.' },
      changes: [
        '~ gcc exposes -E, -S, and -v stage outputs',
        '~ fetchmail -v transcript → gcc -E / -S / -v (lab)',
        '~ Opaque steps 2 → 1, Trace volume 18 → 42 KiB',
        '~ MTTR 12 → 8 min',
      ],
      metrics: { mttrMin: 8, opaque: 1, traceKb: 42, hangs: 0 },
      scene: scene(
        {
          operator: operator(),
          sync: sync({ tags: [tag('-v enabled', 'pink')] }),
          mail: mail(),
          trace: trace({ tags: [tag('42 KiB trace', 'pink')] }),
          cc: cc({ sub: '-E / -S / -v', tags: [tag('inspectable', 'green')] }),
          cache: cache({ state: 'dim' }),
          board: panel(645, 345, 'gcc -E / -S / -v (lab)', [
            '+ gcc -E → 744 C lines',
            '+ gcc -S → .s assembly text',
            '+ gcc -v → cc1 & collect2',
            '# inspect every build stage',
          ]),
        },
        {
          opSync: opSync({ label: 'press-sync -v' }),
          syncMail: syncMail({ label: 'IMAP / SMTP', tone: 'blue' }),
          syncTrace: syncTrace(),
          syncCc: syncCc({ label: '-E / -S / -v', tone: 'teal' }),
          syncCache: syncCache({ style: 'off' }),
        },
        [
          { path: ['opSync'], kind: 'cmd', rate: 0.7 },
          { path: ['syncMail'], kind: 'cmd', bounce: true, back: 'line', rate: 0.8 },
          { path: ['syncCc'], kind: 'line', rate: 0.7 },
          { path: ['syncTrace'], kind: 'diag', rate: 1.2 },
        ],
      ),
    },
    {
      short: 'Zen rule',
      chapter: 'insight',
      title: 'The Zen of Transparency builds visibility in',
      body: [
        'TAOUP’s Zen of Transparency (Ch. 6) notes that visibility is not bolted-on debug logging. It follows naturally from clean data structures and plain-text boundaries.',
        'Pressroom replaces binary <code>sync.dat</code> with plain-text <code>sync.idx</code>. Operators can inspect state directly with <code>cat</code>, <code>grep</code>, and <code>diff</code>, dropping opaque steps to 0 and MTTR to 3 minutes.',
      ],
      callout: { kind: 'insight', text: 'Rule of Transparency: design for inspection and visibility from the start rather than patching decoders onto binary blobs later.' },
      changes: [
        '~ sync.dat → sync.idx (plain text)',
        '~ gcc -E / -S / -v (lab) → Zen of Transparency',
        '~ Opaque steps 1 → 0, MTTR 8 → 3 min',
      ],
      metrics: { mttrMin: 3, opaque: 0, traceKb: 42, hangs: 0 },
      scene: scene(
        {
          operator: operator(),
          sync: sync(),
          mail: mail(),
          trace: trace(),
          cc: cc({ sub: '-E / -S / -v', tags: [tag('inspectable', 'green')] }),
          cache: cache({ label: 'sync.idx', icon: 'file', tone: 'blue', sub: 'plain text', tags: [tag('grep & diff', 'green')] }),
          board: panel(645, 345, 'Zen of Transparency', [
            '+ clean data models first',
            '+ plain-text sync.idx state',
            '+ inspect with cat, grep, diff',
            '# visible by design, not patch',
          ]),
        },
        {
          opSync: opSync({ label: 'press-sync -v' }),
          syncMail: syncMail({ label: 'IMAP / SMTP', tone: 'blue' }),
          syncTrace: syncTrace(),
          syncCc: syncCc({ label: '-E / -S / -v', tone: 'teal' }),
          syncCache: syncCache({ label: 'text lines', tone: 'green' }),
        },
        [
          { path: ['opSync'], kind: 'cmd', rate: 0.7 },
          { path: ['syncMail'], kind: 'cmd', bounce: true, back: 'line', rate: 0.8 },
          { path: ['syncCc'], kind: 'line', rate: 0.6 },
          { path: ['syncCache'], kind: 'line', rate: 0.7 },
          { path: ['syncTrace'], kind: 'diag', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Overprotect',
      chapter: 'problem',
      title: 'Overprotectiveness hides state and blocks repair',
      body: [
        'A later update wraps <code>press-sync</code> in <span class="term">overprotectiveness</span>: hiding internal state, raw OS errors, and manual overrides behind guardrails meant to protect users from mistakes.',
        'The wrapper hides a binary <code>.pr_7f.lck</code> file, masks <code>EEXIST</code> as “Access blocked”, and refuses manual flags. A crash leaves a stale lock, causing 1 silent hang, 2 opaque steps, and 35 minutes of MTTR.',
      ],
      callout: { kind: 'warn', text: 'Treating operators like intruders traps them during real incidents. Guardrails should warn clearly, never conceal facts.' },
      changes: [
        '+ Safety guard wraps press-sync',
        '~ sync.idx → .pr_7f.lck (hidden binary lock)',
        '~ Zen of Transparency → Overprotective lockup',
        '~ Silent hangs 0 → 1, Opaque steps 0 → 2',
        '~ Trace volume 42 → 4 KiB, MTTR 3 → 35 min',
      ],
      metrics: { mttrMin: { v: 35, tone: 'bad' }, opaque: 2, traceKb: 4, hangs: { v: 1, tone: 'bad' } },
      scene: scene(
        {
          guard: guard(),
          operator: operator(),
          sync: sync({ state: 'hot', tags: [tag('stale lock', 'red')] }),
          mail: mail({ state: 'dim' }),
          trace: trace({ state: 'dim', sub: 'error masked' }),
          cc: cc({ sub: '-E / -S / -v', state: 'dim' }),
          cache: cache({ label: '.pr_7f.lck', icon: 'lock', tone: 'red', sub: 'hidden binary', tags: [tag('stale lock', 'red')] }),
          board: panel(645, 345, 'Overprotective lockup', [
            '! "Access blocked" (no errno)',
            '! lock in /var/tmp/.pr_7f.lck',
            '! manual unlock disabled',
            '# safety wrapper blocks repair',
          ]),
        },
        {
          opSync: opSync({ label: 'blocked', style: 'fail', tone: 'red' }),
          syncMail: syncMail({ style: 'off' }),
          syncTrace: syncTrace({ label: 'masked', style: 'dashed' }),
          syncCc: syncCc({ style: 'off' }),
          syncCache: syncCache({ label: 'locked', style: 'fail', tone: 'red', labelAt: 0.76 }),
        },
        [
          { path: ['opSync'], kind: 'fail', rate: 0.8 },
          { path: ['syncCache'], kind: 'bin', rate: 0.4 },
        ],
      ),
    },
    {
      short: 'Open lock',
      chapter: 'solution',
      title: 'Readable state and real errors enable recovery',
      body: [
        'Pressroom removes the overprotective wrapper and stores locks in plain-text <code>sync.pid</code> alongside <code>sync.idx</code>. Any operator can read the owning PID with <code>cat</code>.',
        'Instead of hiding OS errors, <code>stderr</code> reports <code>EEXIST: stale PID 4182</code> and offers <code>--force-unlock</code>. Silent hangs return to 0, opaque steps drop to 0, and MTTR drops to 3 minutes.',
      ],
      callout: { kind: 'tip', text: 'Give clear warnings on risky actions, surface real OS diagnostics, and keep a documented escape hatch.' },
      changes: [
        '− Safety guard',
        '~ .pr_7f.lck → sync.idx + .pid (plain text)',
        '~ Overprotective lockup → Transparent recovery',
        '~ Silent hangs 1 → 0, Opaque steps 2 → 0',
        '~ Trace volume 4 → 12 KiB, MTTR 35 → 3 min',
      ],
      metrics: { mttrMin: 3, opaque: 0, traceKb: 12, hangs: 0 },
      scene: scene(
        {
          operator: operator(),
          sync: sync({ tags: [tag('--force-unlock', 'green')] }),
          mail: mail(),
          trace: trace({ tags: [tag('real errno', 'amber')] }),
          cc: cc({ sub: '-E / -S / -v', tags: [tag('inspectable', 'green')] }),
          cache: cache({ label: 'sync.idx + .pid', icon: 'file', tone: 'blue', sub: 'plain text', tags: [tag('PID 4182', 'green')] }),
          board: panel(645, 345, 'Transparent recovery', [
            '+ cat sync.pid → 4182 (dead)',
            '+ stderr: EEXIST lock stale',
            '+ press-sync --force-unlock',
            '# warn clearly, never lock out',
          ]),
        },
        {
          opSync: opSync({ label: '--force-unlock' }),
          syncMail: syncMail({ label: 'IMAP / SMTP', tone: 'blue' }),
          syncTrace: syncTrace(),
          syncCc: syncCc({ label: '-E / -S / -v', tone: 'teal' }),
          syncCache: syncCache({ label: 'text lines', tone: 'green' }),
        },
        [
          { path: ['opSync'], kind: 'cmd', rate: 0.7 },
          { path: ['syncMail'], kind: 'cmd', bounce: true, back: 'line', rate: 0.8 },
          { path: ['syncCc'], kind: 'line', rate: 0.6 },
          { path: ['syncCache'], kind: 'line', rate: 0.7 },
          { path: ['syncTrace'], kind: 'diag', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Trace cost',
      chapter: 'tradeoff',
      title: 'Trace volume, noise, and secret redaction',
      body: [
        'Always-on verbose tracing has two real costs. Leaving <code>-v</code> enabled across routine cron runs floods disks with 640 KiB of trace chatter per sync.',
        'Worse, raw wire transcripts echo plaintext <code>LOGIN</code> passwords and API tokens straight into log files. Follow the Rule of Silence by default, keep <code>-v</code> opt-in, and redact credentials.',
      ],
      callout: { kind: 'warn', text: 'Never log raw secrets in verbose traces. Scrub <code>PASS</code> and token headers before writing a single byte to <code>stderr</code>.' },
      changes: [
        '~ Transparent recovery → Trace volume & secret guard',
        '~ Trace log flags 640 KiB flood and redacts PASS',
        '~ Trace volume 12 → 640 KiB',
      ],
      metrics: { mttrMin: 3, opaque: 0, traceKb: { v: 640, tone: 'warn' }, hangs: 0 },
      scene: finalScene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Transparency vs discoverability',
      body: [
        `<ul class="takeaways">
          <li><b>Discoverability</b> helps newcomers find features on first sight; <b>transparency</b> lets operators inspect live internal state and wire traffic.</li>
          <li>Typical GUIs often hide wire errors, whereas TAOUP’s <code>kmail</code> echoes SMTP status lines unobtrusively and <code>fetchmail -v</code> exposes live protocol transcripts on demand.</li>
          <li>Multi-stage tools stay inspectable when they expose intermediate text forms, like <code>gcc -E</code>, <code>-S</code>, and <code>-v</code>.</li>
          <li><b>Zen of Transparency:</b> design clean, text-inspectable state and seams from the start instead of bolting logs onto tangled blobs.</li>
          <li>Avoid <b>overprotectiveness</b>: surface real OS errors, keep lockfiles readable, and keep <code>-v</code> traces opt-in with credentials redacted.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Editable Views &amp; Lossless Textualizers</b>. How to keep fast binary formats diffable and repairable with lossless compile and decompile tools.' },
      metrics: { mttrMin: 3, opaque: 0, traceKb: { v: 640, tone: 'warn' }, hangs: 0 },
      scene: finalScene,
    },
  ],
};
