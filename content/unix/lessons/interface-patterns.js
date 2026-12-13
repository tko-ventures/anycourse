import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// The Pressroom cast: callers on the left, interface patterns in the middle,
// artifacts or engines on the right. Every step mutates these helpers cleanly.
const cron = (x = 92, y = 125, o = {}) => box(x, y, 'Cron / CI', { icon: 'clock', tone: 'slate', sub: 'unattended caller', ...o });
const author = (x = 92, y = 265, o = {}) => box(x, y, 'Author', { icon: 'user', tone: 'slate', sub: 'human terminal', ...o });
const studio = (o = {}) => box(395, 195, 'press-studio', { icon: 'layers', tone: 'violet', sub: 'one modal UI', w: 170, ...o });
const docs = (x = 695, y = 125, o = {}) => box(x, y, 'draft.md', { icon: 'file', tone: 'blue', sub: 'source doc', ...o });
const site = (x = 695, y = 265, o = {}) => box(x, y, 'HTML build', { icon: 'disk', tone: 'teal', sub: 'output artifact', ...o });

const steadySuite = scene(
  {
    cron: cron(78, 95, { sub: 'automated pipes' }),
    author: author(78, 238, { sub: 'SSH & browser' }),
    batch: box(378, 95, 'press-lint / build', { icon: 'filter', tone: 'green', sub: 'Filter · Cantrip · Compiler', w: 226 }),
    tui: box(378, 190, 'press-watch', { icon: 'layers', tone: 'violet', sub: 'TUI over SSH', w: 226 }),
    web: box(378, 285, 'press-preview', { icon: 'globe', tone: 'violet', sub: 'Web browser UI', w: 226 }),
    server: box(690, 190, 'press-renderd', { icon: 'service', tone: 'orange', sub: 'text RPC daemon', w: 168 }),
    chooser: panel(400, 418, 'Pattern chooser (TAOUP Ch. 11)', [
      '+ Pipes    -> Source, Filter, Sink',
      '+ Batch    -> Cantrip & Compiler',
      '+ Daemon   -> Client/server (text)',
      '+ SSH/Web  -> Roguelike & Browser',
      '! Simplest pattern that fits',
    ], { w: 420 }),
  },
  {
    ciBatch: link('cron', 'batch', { label: 'pipes' }),
    userTui: link('author', 'tui', { label: 'SSH keys', labelAt: 0.48 }),
    userWeb: link('author', 'web', { label: 'HTTP', labelAt: 0.48 }),
    batchRpc: link('batch', 'server', { label: 'text RPC', labelAt: 0.28 }),
    tuiRpc: link('tui', 'server', { label: 'text RPC', labelAt: 0.45 }),
    webRpc: link('web', 'server', { label: 'text RPC', labelAt: 0.28 }),
  },
  [
    { path: ['ciBatch'], kind: 'line', rate: 1 },
    { path: ['batchRpc'], kind: 'cmd', bounce: true, back: 'line', rate: 0.8 },
    { path: ['userTui', 'tuiRpc'], kind: 'cmd', bounce: true, back: 'line', rate: 0.9 },
    { path: ['userWeb', 'webRpc'], kind: 'cmd', bounce: true, back: 'line', rate: 0.7 },
  ],
);

export default {
  id: 'interface-patterns',
  title: 'Unix Interface Design Patterns',
  summary: 'Match Unix interface patterns across concision, expressiveness, ease, transparency, and scriptability.',
  minutes: 10,
  level: 'intermediate',
  metrics: [
    { key: 'script', label: 'Scriptability' },
    { key: 'tui', label: 'Interactive flow' },
    { key: 'mem', label: 'Mnemonic load', better: 'lower' },
    { key: 'steps', label: 'Shell steps' },
  ],
  legend: ['line', 'cmd', 'diag', 'sig', 'fail'],
  goals: [
    { text: 'Why one modal interface breaks cron, SSH, and scripts', step: 2 },
    { text: 'How Source, Filter, and Sink split stream tasks', step: 3 },
    { text: 'How Cantrip and Compiler patterns handle zero-stream jobs', step: 4 },
    { text: 'Why the roguelike pattern trades scriptability for fast screen flow', step: 6 },
    { text: 'How a client/server daemon speaks a CLI server protocol', step: 7 },
    { text: 'How a polyvalent program wraps one library API in thin UIs', step: 8 },
  ],
  quiz: [
    {
      q: 'Pressroom needs a nightly cron tool that deletes stale build files, configured only by its arguments. Which interface pattern fits best?',
      options: [
        'A Filter, because shell jobs always read stdin and write stdout',
        'A Cantrip, because it takes no streams and signals via exit code',
        'An ed line REPL, because scripts can feed commands over a heredoc',
        'A Roguelike TUI, because single-key commands run fastest over SSH',
      ],
      answer: 1,
      why: 'A cantrip (like <code>touch</code> or <code>mkdir</code>) reads no stream and writes no data on stdout, reporting success strictly via its exit status.',
    },
    {
      q: 'Why does a full-screen roguelike TUI break automated shell pipelines even though it excels for interactive daily triage?',
      options: [
        'Full-screen TUIs cannot read files unless invoked with root permissions',
        'A roguelike TUI always starts an HTTP daemon on localhost first',
        'Terminal control sequences and key bindings resist non-TTY automation',
        'Full-screen TUIs require a separate compiler step before every keystroke',
      ],
      answer: 2,
      why: 'The roguelike pattern optimizes for low-latency human keystrokes over a terminal, emitting screen-positioning escape codes that break downstream text pipes.',
    },
    {
      q: 'Pressroom’s page renderer takes 800 ms to warm up its fonts and templates. Both CI scripts and a live preview tool need fast incremental renders. Which pattern solves this cleanly?',
      options: [
        'Embed the full renderer inside every editor and shell script separately',
        'Force every CI script to drive a modal screen session through expect',
        'Turn the renderer into a Sink or inetd CLI server started per request',
        'Run a persistent render daemon that speaks text commands over a socket',
      ],
      answer: 3,
      why: 'A persistent client/server pair (TAOUP p. 317) keeps the warm renderer resident so the 800 ms startup runs once, while speaking plain-text CLI-server commands (p. 318) keeps automation simple. A fresh per-session CLI server or Sink would repay the 800 ms startup every time.',
    },
    {
      q: 'When should a Unix tool adopt a polyvalent program design rather than staying a focused single-pattern command?',
      options: [
        'When one engine must serve batch CLI, GUI, and scripting callers through a library API',
        'For every small utility in a suite, so every command launches a local browser server',
        'Whenever a simple filter only needs one flag like -dump to run non-interactively',
        'To combine unrelated daemons into one binary without publishing an internal API',
      ],
      answer: 0,
      why: 'A polyvalent program (TAOUP p. 321) puts domain logic in a library with a documented API and layers thin batch CLI, GUI/browser, scripting, and optional curses UIs over it. Flag-switched tools like <code>lynx -dump</code> are dual-mode programs (p. 320), not full polyvalence.',
    },
    {
      q: 'Which statement captures TAOUP’s trade-off between the ed line REPL and a full-screen roguelike TUI?',
      options: [
        'Roguelike TUIs have zero mnemonic load, while ed requires 22 bindings',
        'The ed REPL stays scriptable via stdin, while roguelike TUIs gain screen speed',
        'The ed REPL requires a browser frontend, while roguelike TUIs run without TTYs',
        'Both patterns reject stdin and communicate solely through binary RPC files',
      ],
      answer: 1,
      why: 'Line-oriented <code>ed</code>-style tools can be driven from stdin (blind heredocs are easy, though reacting to output requires a calling protocol and state machine), whereas roguelike TUIs trade pipe scriptability for single-keystroke visual speed.',
    },
  ],
  steps: [
    {
      short: 'One UI',
      chapter: 'setup',
      title: 'Pressroom forces one modal UI on every job',
      body: [
        'Pressroom ships <code>press-studio</code>, one full-screen interactive program for linting drafts, building HTML, and checking layout diffs.',
        'TAOUP Ch. 11 rates interfaces on five metrics: <b>concision</b>, <b>expressiveness</b>, <b>ease</b> (low mnemonic load), <b>transparency</b> (shows state and feedback), and <b>scriptability</b>. It excludes “discoverability” (Ch. 11 means UI help popups and greetings, narrower than Ch. 6’s model-building sense) as a metric.',
        'At first glance, putting every feature inside one rich screen looks unified and convenient.',
      ],
      metrics: { script: 'Low', tui: 'Modal', mem: 18, steps: 4 },
      scene: scene(
        {
          cron: cron(92, 125),
          author: author(92, 265),
          studio: studio(),
          docs: docs(695, 125),
          site: site(695, 265),
          axes: panel(400, 404, 'TAOUP Ch. 11: Five metrics', [
            '  Concision       fewest keystrokes',
            '  Expressiveness  range of actions',
            '  Ease            low mnemonic load',
            '  Transparency    shows state & logs',
            '  Scriptability   shell & pipes',
            '# Excludes UI discoverability',
          ], { w: 410 }),
        },
        {
          ciIn: link('cron', 'studio', { label: 'batch job' }),
          userIn: link('author', 'studio', { label: 'keys' }),
          toDocs: link('studio', 'docs', { label: 'reads' }),
          toSite: link('studio', 'site', { label: 'writes' }),
        },
        [
          { path: ['userIn', 'toDocs'], kind: 'cmd', rate: 0.8 },
          { path: ['ciIn', 'toSite'], kind: 'line', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'Wrong fit',
      chapter: 'problem',
      title: 'One modal interface breaks cron, SSH, and scripts',
      body: [
        'Three callers immediately collide with <code>press-studio</code>. Nightly cron pipes <code>draft.md</code> in, and the UI hangs waiting for a terminal keyboard.',
        'An occasional author over slow SSH faces 18 modal keystrokes with no obvious menu, violating the Rule of Least Surprise.',
        'Shell scripts cannot tell pass from fail cleanly because results appear on a drawn screen instead of exit codes and streams.',
      ],
      callout: { kind: 'warn', text: 'Forcing every caller through one UI breaks scriptability for machines while adding friction for infrequent human users.' },
      changes: ['~ Cron blocked waiting for TTY', '~ press-studio overloaded across 3 callers', '~ Scriptability Low → None', '~ Shell steps 4 → 6'],
      metrics: { script: { v: 'None', tone: 'bad' }, tui: 'Modal', mem: 18, steps: { v: 6, tone: 'bad' } },
      scene: scene(
        {
          cron: cron(92, 125, { tags: [tag('blocks on TTY', 'red')] }),
          author: author(92, 265),
          studio: studio({ state: 'hot', tags: [tag('no pipe · opaque', 'red')] }),
          docs: docs(695, 125),
          site: site(695, 265),
          axes: panel(400, 412, 'Three caller failures', [
            '! Cron: hangs reading terminal input',
            '! SSH: 18 keys, hard to learn',
            '! Scripts: exit status buried in UI',
          ], { w: 410 }),
        },
        {
          ciIn: link('cron', 'studio', { label: 'hangs', style: 'fail' }),
          userIn: link('author', 'studio', { label: '18 keystrokes', style: 'dashed', labelAt: 0.32 }),
          toDocs: link('studio', 'docs', { label: 'reads' }),
          toSite: link('studio', 'site', { label: 'blocked', style: 'fail' }),
        },
        [
          { path: ['ciIn'], kind: 'sig', rate: 0.9 },
          { path: ['userIn'], kind: 'cmd', rate: 0.5 },
          { path: ['toSite'], kind: 'fail', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Stream triad',
      chapter: 'solution',
      title: 'Split stream tasks into Source, Filter, and Sink',
      body: [
        'TAOUP Ch. 11 separates stream work into three non-interactive building blocks: <b>Source</b>, <b>Filter</b>, and <b>Sink</b>.',
        '<code>press-index</code> (Source) emits article metadata onto stdout. <code>press-lint</code> (Filter, like <code>grep</code>) transforms stdin to stdout. <code>press-deploy</code> (Sink) consumes stdin and publishes it.',
        'With zero terminal prompts, cron composes all three in one shell pipeline.',
      ],
      changes: ['+ Stream triad: press-index, press-lint, press-deploy', '− Monolithic press-studio, Author, and draft.md', '− Three caller failures panel', '~ Scriptability None → Full', '~ Interactive flow Modal → None', '~ Mnemonic load 18 → 3', '~ Shell steps 6 → 1'],
      metrics: { script: { v: 'Full', tone: 'good' }, tui: 'None', mem: 3, steps: 1 },
      scene: scene(
        {
          cron: cron(72, 195, { sub: 'shell pipe', w: 118 }),
          triad: zone(408, 195, 494, 160, 'Stream triad (stdin / stdout)', { tone: 'green', sub: 'Ch. 11 pp. 302–305' }),
          source: box(242, 205, 'press-index', { icon: 'producer', tone: 'green', sub: 'Source', w: 134 }),
          filter: box(408, 205, 'press-lint', { icon: 'filter', tone: 'green', sub: 'Filter', w: 126 }),
          sink: box(574, 205, 'press-deploy', { icon: 'consumer', tone: 'green', sub: 'Sink', w: 140 }),
          site: site(730, 195, { label: 'Published', sub: 'site disk', w: 118 }),
          notes: panel(408, 395, 'Stream triad rules', [
            '+ Source: args -> stdout (no stdin)',
            '+ Filter: stdin -> stdout transform',
            '+ Sink:   stdin -> side effect',
            '# Zero TTY prompts; pure pipes',
          ], { w: 400 }),
        },
        {
          run: link('cron', 'source', { fromSide: 'r', toSide: 'l' }),
          p1: link('source', 'filter'),
          p2: link('filter', 'sink'),
          out: link('sink', 'site', { fromSide: 'r', toSide: 'l' }),
        },
        [{ path: ['run', 'p1', 'p2', 'out'], kind: 'line', rate: 1.2 }],
      ),
    },
    {
      short: 'Cantrip',
      chapter: 'technique',
      title: 'Cantrip and Compiler patterns handle zero-stream jobs',
      body: [
        'Not every unattended tool reads stdin or streams stdout. A <span class="term">cantrip</span> takes no stream input and writes no stdout, reporting success or failure strictly through its exit code.',
        '<code>press-clean</code> works like <code>touch</code> or <code>mkdir</code>: it clears stale cache files and exits <code>0</code>.',
        'For heavy file-to-file builds, <code>press-build</code> uses the <b>Compiler</b> pattern (like <code>gcc</code> or <code>tic</code>), transforming named files quietly with diagnostics on stderr.',
      ],
      callout: { kind: 'tip', text: 'Cantrips keep options tiny and predictable. Compilers reserve stdout and send warnings or errors strictly to stderr.' },
      changes: ['+ press-clean (Cantrip) and Build cache', '+ draft.md and press-build (Compiler)', '− Stream triad: press-index, press-lint, press-deploy', '~ Mnemonic load 3 → 2', '~ Shell steps 1 → 2'],
      metrics: { script: 'Full', tui: 'None', mem: 2, steps: 2 },
      scene: scene(
        {
          cron: cron(96, 185, { sub: 'build script' }),
          cantrip: box(380, 105, 'press-clean', { icon: 'zap', tone: 'amber', sub: 'Cantrip · exit 0/1', tags: [tag('0 streams', 'slate')], w: 162 }),
          cache: box(685, 105, 'Build cache', { icon: 'disk', tone: 'teal', sub: 'cleared cleanly', w: 146 }),
          docs: docs(298, 258, { sub: 'named file arg' }),
          compiler: box(500, 258, 'press-build', { icon: 'gear', tone: 'teal', sub: 'Compiler · batch', w: 156 }),
          site: site(706, 258, { sub: 'HTML artifact' }),
          notes: panel(420, 412, 'Zero-stream patterns (Ch. 11)', [
            '+ Cantrip: no stdin/stdout, exit code',
            '+ Compiler: file -> file, stderr logs',
            '# Examples: touch, mkdir, gcc, tic',
          ], { w: 420 }),
        },
        {
          toCantrip: link('cron', 'cantrip', { label: 'run', fromSide: 'r', toSide: 'l' }),
          cleanCache: link('cantrip', 'cache', { label: 'unlink' }),
          toDocs: link('cron', 'docs', { label: 'arg', fromSide: 'r', toSide: 'l', labelAt: 0.55 }),
          compileIn: link('docs', 'compiler', { label: 'reads' }),
          compileOut: link('compiler', 'site', { label: 'writes' }),
        },
        [
          { path: ['toCantrip', 'cleanCache'], kind: 'cmd', rate: 0.9 },
          { path: ['toDocs', 'compileIn', 'compileOut'], kind: 'diag', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'ed / REPL',
      chapter: 'technique',
      title: 'The ed pattern adds an interactive line REPL',
      body: [
        'When an author needs interactive search-and-fix steps while keeping high scriptability, Pressroom offers <code>press-repl</code> using the <b>ed pattern</b> (TAOUP Ch. 11, pp. 306–307).',
        'Like <code>ed</code> itself, it reads terse line commands on stdin and writes plain text replies to stdout.',
        'Humans type on a line terminal, while CI feeds commands blind through a heredoc. Reacting to replies needs a calling protocol and state machine.',
      ],
      changes: ['+ Author and press-repl (ed line REPL)', '− press-clean, Build cache, press-build, HTML build', '− Zero-stream patterns panel', '~ Scriptability Full → High', '~ Interactive flow None → Line', '~ Mnemonic load 2 → 6'],
      metrics: { script: 'High', tui: 'Line', mem: 6, steps: 2 },
      scene: scene(
        {
          author: author(92, 125, { sub: 'line terminal' }),
          cron: cron(92, 265, { sub: 'heredoc <<EOF' }),
          repl: box(395, 195, 'press-repl', { icon: 'code', tone: 'teal', sub: 'ed pattern · line REPL', w: 184 }),
          docs: docs(695, 195, { sub: 'edited in place' }),
          transcript: panel(400, 405, 'ed-style line REPL transcript', [
            '> /broken-link/',
            '  line 42: #intro-v1',
            '> s/intro-v1/intro/p',
            '  line 42: #intro',
            '> w',
            '# Same stdin: human or script',
          ], { w: 400 }),
        },
        {
          humanIn: link('author', 'repl', { label: 'line cmds', labelAt: 0.34 }),
          scriptIn: link('cron', 'repl', { label: 'stdin', labelAt: 0.34 }),
          editDoc: link('repl', 'docs', { label: 'patch', heads: 'both' }),
        },
        [
          { path: ['humanIn'], kind: 'cmd', bounce: true, back: 'line', rate: 0.8 },
          { path: ['scriptIn', 'editDoc'], kind: 'line', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Roguelike',
      chapter: 'tradeoff',
      title: 'The roguelike pattern trades scriptability for fast screen flow',
      body: [
        'Scanning 200 layout diffs line-by-line in <code>press-repl</code> is tedious. For rapid human triage, Pressroom builds <code>press-watch</code> using the <span class="term">roguelike pattern</span>.',
        'Like <code>vi</code> or <code>rogue</code>, a full-screen character-cell interface maps single keystrokes to immediate screen updates over SSH.',
        'Concision and speed soar for daily users, at a cost: 22 key bindings lower ease, and terminal escape codes cannot be piped.',
      ],
      callout: { kind: 'insight', text: 'Roguelike TUIs shine when experts edit at high speed over SSH, not when cron needs an unattended pipe.' },
      changes: ['+ press-watch (Roguelike TUI) and 200 diffs', '− press-repl and draft.md replaced', '~ Scriptability High → None', '~ Interactive flow Line → Full-screen', '~ Mnemonic load 6 → 22', '~ Shell steps 2 → 1'],
      metrics: { script: { v: 'None', tone: 'bad' }, tui: { v: 'Full-screen', tone: 'good' }, mem: { v: 22, tone: 'warn' }, steps: 1 },
      scene: scene(
        {
          author: author(92, 125, { sub: 'SSH expert' }),
          cron: cron(92, 265, { state: 'dim', sub: 'pipe caller', tags: [tag('cannot pipe', 'red')] }),
          tui: box(395, 195, 'press-watch', { icon: 'layers', tone: 'violet', sub: 'full-screen TUI', w: 184 }),
          diffs: box(695, 195, '200 diffs', { icon: 'file', tone: 'blue', sub: 'live viewport', w: 142 }),
          notes: panel(400, 405, 'Full-screen TUI trade-offs', [
            '+ 1-keystroke concision (j / k / a)',
            '+ Low bandwidth over SSH',
            '! 22 bindings: steeper to learn',
            '! Screen escape codes break pipes',
          ], { w: 400 }),
        },
        {
          humanKey: link('author', 'tui', { label: 'single keys', toShift: -10, labelAt: 0.34 }),
          ciFail: link('cron', 'tui', { label: 'blocked', style: 'fail', toShift: 10, labelAt: 0.2 }),
          viewDiffs: link('tui', 'diffs', { label: 'ANSI redraw', heads: 'both' }),
        },
        [
          { path: ['humanKey', 'viewDiffs'], kind: 'cmd', rate: 1.3 },
          { path: ['ciFail'], kind: 'sig', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Client/server',
      chapter: 'solution',
      title: 'A client/server daemon speaks a CLI server protocol',
      body: [
        'Pressroom’s template renderer takes 800 ms to load fonts on startup. A <span class="term">client/server pair</span> (TAOUP p. 317) avoids paying that startup cost on every call with a persistent background daemon.',
        '<code>press-renderd</code> stays resident in memory as that daemon. Like a TAOUP <span class="term">CLI server</span> (p. 318), it speaks a plain-text stdin/stdout protocol, which <code>inetd</code> normally starts fresh per session.',
        'Scripts and UI frontends send <code>RENDER</code> commands over a socket or pipe, while operators can test the same text protocol by hand.',
      ],
      changes: ['+ TUI / editor UI, press-renderd, Rendered pages', '+ Client/server text protocol panel', '− Author, press-watch, 200 diffs, Full-screen TUI trade-offs', '~ Scriptability None → Full', '~ Interactive flow Full-screen → Split', '~ Mnemonic load 22 → 5', '~ Shell steps 1 → 2'],
      metrics: { script: { v: 'Full', tone: 'good' }, tui: 'Split', mem: 5, steps: 2 },
      scene: scene(
        {
          cron: cron(92, 125, { sub: 'batch script' }),
          client: box(92, 265, 'TUI / editor UI', { icon: 'layers', tone: 'violet', sub: 'frontend caller', w: 164 }),
          server: box(395, 195, 'press-renderd', { icon: 'service', tone: 'orange', sub: 'text RPC daemon', w: 184 }),
          site: site(695, 195, { label: 'Rendered pages', sub: 'warm cache', w: 158 }),
          proto: panel(400, 405, 'Client/server text protocol', [
            '> RENDER draft.md html',
            '+ OK 18ms out/draft.html',
            '> STATUS',
            '+ READY cache=42',
          ], { w: 410 }),
        },
        {
          ciRpc: link('cron', 'server', { label: 'text cmd', labelAt: 0.34 }),
          uiRpc: link('client', 'server', { label: 'text cmd', labelAt: 0.34 }),
          emitPage: link('server', 'site', { label: 'writes' }),
        },
        [
          { path: ['ciRpc'], kind: 'cmd', bounce: true, back: 'line', rate: 0.9 },
          { path: ['uiRpc'], kind: 'cmd', bounce: true, back: 'line', rate: 0.9 },
          { path: ['emitPage'], kind: 'line', rate: 1.0 },
        ],
      ),
    },
    {
      short: 'Polyvalent',
      chapter: 'technique',
      title: 'A polyvalent program wraps one library API in thin UIs',
      body: [
        'A <span class="term">polyvalent program</span> (TAOUP p. 321) keeps domain logic in a library with a documented API, then puts several thin UIs over it.',
        'Those UIs include a batch CLI, a GUI or <b>Web-browser frontend</b> (pp. 322–325), a scripting binding, and optionally a curses TUI.',
        'A simpler cousin is the dual-mode tool like <code>lynx -dump</code> (p. 320), which switches patterns via flags when no true GUI is needed.',
      ],
      callout: { kind: 'tip', text: 'Web-browser frontends give high ease for layout and graphics without trapping batch work inside a desktop GUI.' },
      changes: ['+ Author, libpress API, and Thin UI frontends (Batch CLI, Curses TUI, Browser)', '+ Polyvalent vs dual-mode panel', '− TUI / editor UI, press-renderd, Rendered pages, Client/server text protocol panel', '~ Interactive flow Split → Adaptive', '~ Mnemonic load 5 → 8', '~ Shell steps 2 → 1'],
      metrics: { script: 'Full', tui: { v: 'Adaptive', tone: 'good' }, mem: 8, steps: 1 },
      scene: scene(
        {
          cron: cron(86, 125, { sub: 'CLI & scripts' }),
          author: author(86, 265, { sub: 'TUI & browser' }),
          modes: zone(360, 195, 256, 268, 'Thin UI frontends', { tone: 'amber', sub: 'call shared API' }),
          mCli: box(360, 122, 'Batch CLI / script', { icon: 'code', tone: 'green', sub: 'flags & scripting API', w: 186, h: 46 }),
          mTui: box(360, 198, 'Curses TUI', { icon: 'layers', tone: 'violet', sub: 'optional terminal UI', w: 186, h: 46 }),
          mWeb: box(360, 274, 'Browser / GUI', { icon: 'globe', tone: 'violet', sub: 'Web-browser frontend', w: 186, h: 46 }),
          poly: box(700, 198, 'libpress', { icon: 'gear', tone: 'blue', sub: 'documented API', w: 158 }),
          notes: panel(400, 415, 'Polyvalent vs dual-mode (Ch. 11)', [
            '+ Polyvalent: library API + thin UIs',
            '+ UIs: CLI, GUI/Web, script, curses',
            '+ Dual-mode: lynx -dump flag switch',
            '# Dual-mode skips true GUI demands',
          ], { w: 420 }),
        },
        {
          pipeIn: link('cron', 'mCli', { label: 'args / scripts', fromSide: 'r', toSide: 'l' }),
          userTui: link('author', 'mTui', { label: 'keys', fromSide: 'r', toSide: 'l', fromShift: -8 }),
          userWeb: link('author', 'mWeb', { label: 'HTTP', fromSide: 'r', toSide: 'l', fromShift: 8 }),
          cliApi: link('mCli', 'poly', { label: 'API call', fromSide: 'r', toSide: 'l', toShift: -12, mid: 0.64, labelAt: 0.34 }),
          tuiApi: link('mTui', 'poly', { label: 'API call', fromSide: 'r', toSide: 'l', labelAt: 0.45 }),
          webApi: link('mWeb', 'poly', { label: 'API call', fromSide: 'r', toSide: 'l', toShift: 12, mid: 0.64, labelAt: 0.34 }),
        },
        [
          { path: ['pipeIn', 'cliApi'], kind: 'line', rate: 1.0 },
          { path: ['userTui', 'tuiApi'], kind: 'cmd', rate: 0.7 },
          { path: ['userWeb', 'webApi'], kind: 'cmd', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'Pattern map',
      chapter: 'tradeoff',
      title: 'Match each Pressroom task to its simplest pattern',
      body: [
        'Making every tool polyvalent adds wrapper complexity. Following TAOUP (Ch. 11, p. 320) to choose the simplest interface pattern possible, Pressroom reserves polyvalence for tools needing several UIs.',
        'Batch checks stay sharp Filters, Cantrips, and Compilers. Fast SSH triage stays a TUI, rich page layout uses a browser frontend, and all callers share one resident <code>press-renderd</code> server.',
        'Every caller now gets its own balance of speed, clarity, and automation.',
      ],
      changes: ['+ press-lint / build, press-watch, press-preview, press-renderd', '+ Pattern chooser panel', '− libpress API, Thin UI frontends (Batch CLI, Curses TUI, Browser)', '− Polyvalent vs dual-mode panel', '~ Interactive flow Adaptive → Matched', '~ Mnemonic load 8 → 4'],
      metrics: { script: { v: 'Full', tone: 'good' }, tui: { v: 'Matched', tone: 'good' }, mem: { v: 4, tone: 'good' }, steps: 1 },
      scene: steadySuite,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'What to remember',
      body: [
        `<ul class="takeaways">
          <li>Rate UIs on five metrics: <b>concision</b>, <b>expressiveness</b>, <b>ease</b>, <b>transparency</b>, and <b>scriptability</b> (excluding UI discoverability).</li>
          <li>Use <b>Source</b>, <b>Filter</b>, and <b>Sink</b> for pipelines; use <b>Cantrip</b> and <b>Compiler</b> when no streams flow.</li>
          <li>The <b>ed</b> line REPL keeps high stdin scriptability (heredocs work blind), while <b>roguelike</b> TUIs trade pipes for speed.</li>
          <li>A persistent <b>client/server pair</b> skips warm-up costs, while a <b>CLI server</b> speaks plain text lines on stdin/stdout.</li>
          <li>A <b>polyvalent program</b> wraps one library API in thin UIs; pick the simplest pattern that fits (Ch. 11, p. 320).</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Separating Engine from Interface</b>. How to split a monolith’s core logic from its CLI, TUI, and Web frontends cleanly.' },
      metrics: { script: { v: 'Full', tone: 'good' }, tui: { v: 'Matched', tone: 'good' }, mem: { v: 4, tone: 'good' }, steps: 1 },
      scene: steadySuite,
    },
  ],
};
