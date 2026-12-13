import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// The Pressroom cast: an author on the left runs three editing jobs against
// release.md and external Unix tools on the right, testing five editors in the center.
const author = (o = {}) => box(68, 182, 'Author', { icon: 'user', tone: 'slate', sub: 'Pressroom', ...o });
const release = (o = {}) => box(728, 128, 'release.md', { icon: 'file', tone: 'blue', sub: 'target file', ...o });
const tools = (o = {}) => box(728, 242, 'Shell tools', { icon: 'filter', tone: 'green', sub: 'grep · make', ...o });

// Step 1: benchmark task list.
const benchZone = (o = {}) => zone(396, 182, 340, 224, 'Five-editor benchmark', { tone: 'slate', sub: 'TAOUP Ch. 13', dashed: true, ...o });
const job1 = (o = {}) => box(396, 128, '1. CI batch patch', { icon: 'code', tone: 'teal', sub: 'scripted pipe', w: 220, h: 44, ...o });
const job2 = (o = {}) => box(396, 190, '2. SSH prose edit', { icon: 'file', tone: 'blue', sub: 'fast keystrokes', w: 220, h: 44, ...o });
const job3 = (o = {}) => box(396, 252, '3. Multi-file build', { icon: 'layers', tone: 'violet', sub: 'grep + make', w: 220, h: 44, ...o });

// Step 2: ed.
const edZone = (o = {}) => zone(396, 182, 430, 196, 'ed (line editor)', { tone: 'teal', sub: '2 pp · 2 kLOC (illus.)', ...o });
const edCore = (o = {}) => box(284, 186, 'Line regex', { icon: 'code', tone: 'teal', sub: 'command REPL', w: 162, ...o });
const edIo = (o = {}) => box(508, 186, 'stdin / stdout', { icon: 'stream', tone: 'green', sub: 'no screen UI', w: 162, ...o });

// Step 3: vi.
const viZone = (o = {}) => zone(396, 182, 430, 214, 'vi (modal editor)', { tone: 'amber', sub: '24 pp · 18 kLOC (illus.)', ...o });
const viMode = (o = {}) => box(284, 148, 'Cmd / insert', { icon: 'split', tone: 'blue', sub: 'home-row verbs', w: 162, ...o });
const viUi = (o = {}) => box(508, 148, 'Screen UI', { icon: 'layers', tone: 'violet', sub: 'visual TTY', w: 162, ...o });
const viC = (o = {}) => box(396, 234, 'Ad-hoc C features', { icon: 'gear', tone: 'amber', sub: 'bolted onto core', w: 248, tags: [tag('adhocity trap', 'amber')], ...o });

// Step 4: Sam.
const samZone = (o = {}) => zone(396, 182, 430, 196, 'Sam (Plan 9 split)', { tone: 'teal', sub: '8 pp · 9 kLOC (illus.)', ...o });
const samUi = (o = {}) => box(284, 186, 'Display UI', { icon: 'layers', tone: 'violet', sub: 'thin mouse UI', w: 162, ...o });
const samEng = (o = {}) => box(508, 186, 'File engine', { icon: 'code', tone: 'teal', sub: 'struct regex', w: 162, ...o });

// Step 5: Wily.
const wilyZone = (o = {}) => zone(396, 182, 430, 196, 'Wily (acme clone)', { tone: 'teal', sub: '6 pp · 7 kLOC (illus.)', ...o });
const wilyUi = (o = {}) => box(284, 186, 'Chorded UI', { icon: 'layers', tone: 'violet', sub: 'mouse host', w: 162, ...o });
const wilyRpc = (o = {}) => box(508, 186, 'Command seam', { icon: 'connector', tone: 'blue', sub: 'exec · symbiont RPC', w: 170, ...o });

// Steps 6–7: Pressroom mushy-middle compromise GUI.
const midZone = (o = {}) => zone(396, 182, 430, 214, 'press-edit (compromise GUI)', { tone: 'red', sub: '85 pp · 65 kLOC (illus.)', ...o });
const midGui = (o = {}) => box(284, 148, '40 GUI panes', { icon: 'layers', tone: 'amber', sub: 'hardwired UI', w: 162, ...o });
const midCore = (o = {}) => box(508, 148, 'C monolith', { icon: 'gear', tone: 'red', state: 'hot', sub: 'no script VM', w: 162, ...o });
const midWall = (o = {}) => box(396, 234, 'No extension seam', { icon: 'lock', tone: 'red', w: 248, tags: [tag('mushy middle', 'red')], ...o });

// Step 8: Emacs extensible host.
const emacsZone = (o = {}) => zone(396, 182, 430, 214, 'Emacs (extensible host)', { tone: 'green', sub: '180 pp · 140 kLOC (illus.)', ...o });
const elisp = (o = {}) => box(284, 148, 'Lisp runtime', { icon: 'code', tone: 'teal', sub: 'dynamic VM', w: 162, ...o });
const eCore = (o = {}) => box(508, 148, 'C core', { icon: 'gear', tone: 'teal', sub: 'buffers + I/O', w: 162, ...o });
const eMode = (o = {}) => box(396, 234, 'press-lint.el', { icon: 'file', tone: 'green', sub: '20-line Lisp mode', w: 248, tags: [tag('2 steps', 'green')], ...o });

// Steps 9–10: Two-pole synthesis.
const smallPole = (o = {}) => box(396, 118, 'Small pole: ed · Sam', { icon: 'filter', tone: 'green', sub: '2–9 kLOC · file editing', w: 270, ...o });
const emacsPole = (o = {}) => box(396, 232, 'Context pole: Emacs · Wily', { icon: 'code', tone: 'teal', sub: 'Lisp host or outboard helpers', w: 270, tags: [tag('Emacs: heavy boot', 'amber')], ...o });

const twoPoleScene = scene(
  {
    author: author(),
    smallPole: smallPole(),
    emacsPole: emacsPole(),
    release: release(),
    tools: tools(),
    info: panel(396, 405, 'TAOUP Ch. 13: Rule of Minimality', [
      '+ Small (ed, Sam): just the file',
      '+ Shared context: Emacs or Wily',
      '! Mid-size compromise: lose both',
    ]),
  },
  {
    toSmall: link('author', 'smallPole', { label: 'CI / SSH', labelAt: 0.45 }),
    toHost: link('author', 'emacsPole', { label: 'IDE work', labelAt: 0.45 }),
    smallOut: link('smallPole', 'release', { label: 'patch' }),
    hostTools: link('emacsPole', 'tools', { label: 'M-x / exec' }),
  },
  [
    { path: ['toSmall', 'smallOut'], kind: 'line', rate: 1.1 },
    { path: ['toHost', 'hostTools'], kind: 'cmd', rate: 0.8 },
  ],
);

export default {
  id: 'five-editors',
  title: 'The Right Size of Software: Five Editors',
  summary: 'Why mid-size software compromises fail, and when small Unix tools or an extensible Lisp host win.',
  minutes: 10,
  level: 'intermediate',
  metrics: [
    { key: 'pages', label: 'Manual size', unit: 'pp' },
    { key: 'kLoc', label: 'Codebase', unit: 'kLOC' },
    { key: 'steps', label: 'Task steps', better: 'lower' },
    { key: 'fit', label: 'Fit score' },
  ],
  legend: ['line', 'cmd', 'bin', 'fail'],
  goals: [
    { text: 'Why minimalist line editors like ed win small scripted tasks', step: 2 },
    { text: 'What a modal editor trades for touch-typing speed', step: 3 },
    { text: 'How Sam and Wily stay lean by separating engines and Unix tools', step: 4 },
    { text: 'Why mid-size compromises collapse into the mushy middle', step: 6 },
    { text: 'When Emacs earns its size as an extensible host', step: 8 },
  ],
  quiz: [
    {
      q: 'Pressroom’s nightly CI script needs to insert a release date header into <code>release.md</code> inside a headless container pipe. Which editor fits best, and why?',
      options: [
        'A mid-size GUI editor, because toolbar buttons prevent regex mistakes',
        'ed, because it reads scripted line commands from stdin with no screen UI',
        'Wily, because mouse chording replaces shell redirection in headless CI',
        'vi, because insert mode automatically formats Markdown tables in pipes',
      ],
      answer: 1,
      why: '<code>ed</code> carries no screen UI or startup bloat. With <code>-s</code> to suppress byte counts, it reads line commands straight from standard input in CI pipes.',
    },
    {
      q: 'An engineer proposes adding 40 hardcoded toolbar buttons and dialog panes to <code>press-edit</code> without an embedded scripting language. According to TAOUP Ch. 13, what trap does this hit?',
      options: [
        'The minimal pole: users must memorize cryptic regex line numbers',
        'The extensible-host trap: Lisp packages slow down every shell pipe',
        'The adhocity trap: hardwired C features pile up without scripting',
        'The separation trap: splitting UI from engine breaks local undo',
      ],
      answer: 2,
      why: 'TAOUP Ch. 13 calls this the <b>adhocity trap</b> (pp. 351, 353): adding hardwired features without an extension language lands in the unstable middle ground (what this lesson calls the mushy middle).',
    },
    {
      q: 'How do <code>Sam</code> and <code>Wily</code> avoid piling hundreds of special-purpose C features into their editor binaries?',
      options: [
        'They separate the UI from a clean engine or delegate work to Unix tools',
        'They embed a full Lisp virtual machine inside every terminal buffer',
        'They restrict all editing to non-visual single-line commands over stdin',
        'They compile each user keystroke directly into static native C plugins',
      ],
      answer: 0,
      why: '<code>Sam</code> isolates a lean back-end engine from its display front-end, while <code>Wily</code> runs external Unix commands via middle-click execution and exposes a tiny RPC seam for symbiont helpers.',
    },
    {
      q: 'Why does <code>Emacs</code> avoid the mushy middle despite having a much larger codebase and manual than <code>ed</code> or <code>Sam</code>?',
      options: [
        'It removes all keybindings and relies exclusively on mouse chording',
        'It compiles every user workflow into a frozen C menu before shipping',
        'It hides all internal state so users never inspect or change commands',
        'It runs an extensible host driving subprocesses in one shared context',
      ],
      answer: 3,
      why: 'TAOUP Ch. 13 notes Emacs Lisp itself is replaceable; <code>Emacs</code> succeeds because it controls subprocesses and shares one context (buffers, compile output, version control) across tools, so its optional complexity buys something.',
    },
  ],
  steps: [
    {
      short: '3 jobs',
      chapter: 'setup',
      title: 'Three editing jobs test software size',
      body: [
        'Pressroom authors face three recurring jobs: scripted CI patches, fast SSH prose edits, and multi-file builds with <code>grep</code> and <code>make</code>.',
        'TAOUP Ch. 13 (pp. 343–358) benchmarks five classic editors (<code>ed</code>, <code>vi</code>, <code>Sam</code>, <code>Emacs</code>, and <code>Wily</code>) to find what software size works best.',
      ],
      callout: { kind: 'insight', text: 'To keep comparisons honest, codebase sizes and step counts in this Pressroom benchmark are illustrative scenario figures.' },
      metrics: { pages: null, kLoc: null, steps: null, fit: 'Testing' },
      scene: scene(
        {
          author: author(),
          benchZone: benchZone(),
          job1: job1(),
          job2: job2(),
          job3: job3(),
          release: release(),
          tools: tools(),
          info: panel(396, 405, 'The sizing question', [
            '  small tools: fast, composable',
            '  big hosts: programmable, heavy',
            '# what happens in the middle?',
          ]),
        },
        {
          in1: link('author', 'job1', { fromSide: 'r', toSide: 'l', style: 'dashed' }),
          in2: link('author', 'job2', { fromSide: 'r', toSide: 'l', style: 'dashed' }),
          in3: link('author', 'job3', { fromSide: 'r', toSide: 'l', style: 'dashed' }),
          out1: link('job1', 'release', { fromSide: 'r', toSide: 'l', style: 'dashed' }),
          out3: link('job3', 'tools', { fromSide: 'r', toSide: 'l', style: 'dashed' }),
        },
        [
          { path: ['in1', 'out1'], kind: 'cmd', rate: 0.7 },
          { path: ['in3', 'out3'], kind: 'line', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'ed',
      chapter: 'technique',
      title: 'ed: minimalist, terse, and scriptable',
      body: [
        '<code>ed</code> is Unix’s original line editor: a terse command loop reading regex line addresses from <code>stdin</code> with no screen UI.',
        'In Pressroom’s illustrative benchmark, <code>ed</code> sits at 2 manual pages and 2 kLOC. A scripted CI patch finishes in 4 task steps cleanly.',
      ],
      callout: { kind: 'tip', text: 'With <code>-s</code>, <code>ed</code> prints nothing but errors, so CI scripts can pipe commands straight into <code>ed -s release.md</code>.' },
      changes: [
        '− Five-editor benchmark (1. CI batch patch, 2. SSH prose edit, 3. Multi-file build)',
        '+ ed (line editor)',
        '~ Manual size 2 pp, Codebase 2 kLOC, Task steps 4, Fit score Sharp',
      ],
      metrics: { pages: 2, kLoc: 2, steps: 4, fit: 'Sharp' },
      scene: scene(
        {
          author: author({ sub: 'CI script' }),
          edZone: edZone(),
          edCore: edCore(),
          edIo: edIo(),
          release: release(),
          tools: tools({ state: 'dim' }),
          info: panel(396, 405, 'Benchmark: ed (illustrative)', [
            '+ 1. CI patch: 4 steps (wins)',
            '  2. SSH edit: blind line numbers',
            '  3. Multi-file: manual scripts',
          ]),
        },
        {
          toEd: link('author', 'edCore', { label: 'stdin' }),
          edPipe: link('edCore', 'edIo'),
          edOut: link('edIo', 'release', { label: 'write' }),
          edTools: link('edIo', 'tools', { style: 'off' }),
        },
        [{ path: ['toEd', 'edPipe', 'edOut'], kind: 'line', rate: 1.1 }],
      ),
    },
    {
      short: 'vi',
      chapter: 'tradeoff',
      title: 'vi: modal speed with ad-hoc baggage',
      body: [
        '<code>vi</code> layers a screen buffer over <code>ed</code> as a <span class="term">modal editor</span>. It separates command keys from insert keys so plain letters act as fast verbs.',
        'Touch-typists edit SSH prose in 3 task steps. Yet TAOUP warns <code>vi</code> grew via ad-hoc C features, reaching an illustrative 24 manual pages and 18 kLOC.',
      ],
      callout: { kind: 'warn', text: 'Without a real extension language, adding new interactive features to <code>vi</code> meant bolting special-purpose C code onto the core.' },
      changes: [
        '− ed (line editor) (Line regex, stdin / stdout)',
        '+ vi (modal editor)',
        '~ Manual size 2 → 24 pp, Codebase 2 → 18 kLOC, Task steps 4 → 3, Fit score Ad hoc',
      ],
      metrics: { pages: 24, kLoc: 18, steps: 3, fit: 'Ad hoc' },
      scene: scene(
        {
          author: author({ sub: 'SSH typist' }),
          viZone: viZone(),
          viMode: viMode(),
          viUi: viUi(),
          viC: viC(),
          release: release(),
          tools: tools({ state: 'dim' }),
          info: panel(396, 405, 'Benchmark: vi (illustrative)', [
            '+ 2. SSH edit: 3 steps (fast)',
            '~ 1. CI patch: clumsy vs ed',
            '! growth: ad-hoc C flags pile up',
          ]),
        },
        {
          toVi: link('author', 'viMode', { label: 'keys' }),
          viBuf: link('viMode', 'viUi'),
          viAdd: link('viMode', 'viC', { fromSide: 'b', toSide: 't', toShift: -80 }),
          viOut: link('viUi', 'release', { label: 'save' }),
          viTools: link('viUi', 'tools', { style: 'off' }),
        },
        [
          { path: ['toVi', 'viBuf', 'viOut'], kind: 'cmd', rate: 1.2 },
          { path: ['viAdd'], kind: 'bin', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Sam',
      chapter: 'technique',
      title: 'Sam separates its engine from its UI',
      body: [
        'Rob Pike’s <code>Sam</code> (Plan 9) avoids hardwired sprawl through the Rule of Separation. A thin display front-end talks to a small structural-regex file engine.',
        'Keeping all text logic in one clean engine holds illustrative size to 8 manual pages and 9 kLOC. Multi-file edits finish in 5 task steps.',
      ],
      callout: { kind: 'insight', text: '<code>Sam</code> proves visual editing does not require a huge core: separate the thin screen client from the regex command engine.' },
      changes: [
        '− vi (modal editor) (Cmd / insert, Screen UI, Ad-hoc C features)',
        '+ Sam (Plan 9 split)',
        '~ Manual size 24 → 8 pp, Codebase 18 → 9 kLOC, Task steps 3 → 5, Fit score Clean',
      ],
      metrics: { pages: 8, kLoc: 9, steps: 5, fit: 'Clean' },
      scene: scene(
        {
          author: author(),
          samZone: samZone(),
          samUi: samUi(),
          samEng: samEng(),
          release: release(),
          tools: tools(),
          info: panel(396, 405, 'Benchmark: Sam (illustrative)', [
            '+ Rule of Separation in action',
            '+ 3. Multi-file: 5 steps cleanly',
            '# thin seam links UI & engine',
          ]),
        },
        {
          toSam: link('author', 'samUi', { label: 'cmd' }),
          samProto: link('samUi', 'samEng', { label: 'proto' }),
          samOut: link('samEng', 'release', { label: 'regex' }),
          samPipe: link('samEng', 'tools', { label: 'pipe', labelAt: 0.72 }),
        },
        [
          { path: ['toSam', 'samProto', 'samOut'], kind: 'cmd', rate: 1 },
          { path: ['samPipe'], kind: 'line', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Wily',
      chapter: 'technique',
      title: 'Wily delegates heavy work to Unix tools',
      body: [
        'Modeled on Plan 9’s <code>acme</code>, <code>Wily</code> strips internal features even further. Middle-clicking text runs it as a command, so <code>grep</code> and <code>make</code> do the heavy work outside the editor.',
        'Richer helpers (“symbionts”) talk to <code>Wily</code> over a tiny RPC interface. Illustrative footprint drops to 6 manual pages and 7 kLOC, with 5 task steps.',
      ],
      callout: { kind: 'tip', text: '<code>Wily</code> keeps its core tiny via composition, though heavy mouse chording limits pure keyboard or headless work.' },
      changes: [
        '− Sam (Plan 9 split) (Display UI, File engine)',
        '+ Wily (acme clone)',
        '~ Manual size 8 → 6 pp, Codebase 9 → 7 kLOC, Fit score Clean',
      ],
      metrics: { pages: 6, kLoc: 7, steps: 5, fit: 'Clean' },
      scene: scene(
        {
          author: author(),
          wilyZone: wilyZone(),
          wilyUi: wilyUi(),
          wilyRpc: wilyRpc(),
          release: release(),
          tools: tools(),
          info: panel(396, 405, 'Benchmark: Wily (illustrative)', [
            '+ 3. Multi-file: 5 steps via tools',
            '+ zero duplicate grep/make code',
            '~ relies on mouse chording',
          ]),
        },
        {
          toWily: link('author', 'wilyUi', { label: 'chord' }),
          wilyBus: link('wilyUi', 'wilyRpc', { label: 'msg' }),
          wilyOut: link('wilyRpc', 'release', { label: 'text', labelAt: 0.72 }),
          wilyTools: link('wilyRpc', 'tools', { label: 'exec' }),
        },
        [
          { path: ['toWily', 'wilyBus', 'wilyTools'], kind: 'cmd', rate: 1.1 },
          { path: ['wilyOut'], kind: 'line', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Mushy middle',
      chapter: 'problem',
      title: 'Mid-size compromises fall into the mushy middle',
      body: [
        'Ignoring TAOUP’s rule that “compromise doesn’t work”, Pressroom builds <code>press-edit</code>: a mid-weight GUI with 40 hardwired dialog panes and no scriptable runtime.',
        'It hits TAOUP’s adhocity trap in what we’ll call the <span class="term">mushy middle</span>: software too complex to stay simple, yet too rigid to program.',
        'TAOUP p. 354 warns “the middle ground is unstable.” Illustrative size balloons to 85 manual pages, 65 kLOC, and 11 clicks.',
      ],
      callout: { kind: 'warn', text: 'TAOUP Ch. 13 warns that mid-size compromises deliver neither Unix composability nor full programmability.' },
      changes: [
        '− Wily (acme clone) (Chorded UI, Command seam)',
        '+ press-edit (compromise GUI)',
        '~ Manual size 6 → 85 pp, Codebase 7 → 65 kLOC, Task steps 5 → 11, Fit score Mushy',
      ],
      metrics: { pages: 85, kLoc: 65, steps: 11, fit: { v: 'Mushy', tone: 'bad' } },
      scene: scene(
        {
          author: author(),
          midZone: midZone(),
          midGui: midGui(),
          midCore: midCore(),
          midWall: midWall(),
          release: release(),
          tools: tools({ state: 'dim' }),
          info: panel(396, 412, 'Benchmark: press-edit (illus.)', [
            '! 3. Multi-file: 11 manual clicks',
            '! too big to stay simple',
            '! too rigid to automate',
          ]),
        },
        {
          toMid: link('author', 'midGui', { label: '11 clicks' }),
          midGlue: link('midGui', 'midCore', { label: 'tight' }),
          midBlock: link('midCore', 'midWall', { fromSide: 'b', toSide: 't', toShift: 80 }),
          midOut: link('midCore', 'release', { label: 'save' }),
          midTools: link('midCore', 'tools', { style: 'fail', label: 'no pipe' }),
        },
        [
          { path: ['toMid', 'midGlue', 'midOut'], kind: 'bin', rate: 1.1 },
          { path: ['midTools'], kind: 'fail', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Locked in',
      chapter: 'problem',
      title: 'Why compromise breaks down under real work',
      body: [
        'Next, Pressroom needs a custom Markdown link check before every release. Because <code>press-edit</code> has no extension language, authors cannot script or compose it with <code>make</code>.',
        'Every new workflow forces another ad-hoc C menu patch. Illustrative manual size hits 95 pages, codebase reaches 72 kLOC, and manual steps climb to 14.',
      ],
      callout: { kind: 'warn', text: 'Hardwired mid-size editors force every user need through the core maintainers, turning small wishes into permanent UI bloat.' },
      changes: [
        '~ 40 GUI panes → 48 GUI panes',
        '~ Manual size 85 → 95 pp, Codebase 65 → 72 kLOC, Task steps 11 → 14, Fit score Stuck',
      ],
      metrics: { pages: 95, kLoc: 72, steps: { v: 14, tone: 'bad' }, fit: { v: 'Stuck', tone: 'bad' } },
      scene: scene(
        {
          author: author({ tags: [tag('14 manual steps', 'red')] }),
          midZone: midZone({ sub: '95 pp · 72 kLOC (illus.)' }),
          midGui: midGui({ label: '48 GUI panes', tone: 'red' }),
          midCore: midCore({ state: 'down', sub: 'frozen menus' }),
          midWall: midWall({ tags: [tag('no script VM', 'red')] }),
          release: release({ state: 'dim' }),
          tools: tools({ state: 'dim' }),
          info: panel(396, 412, 'Why compromise breaks down', [
            '! custom linter needs C patch',
            '! 14 manual steps per release',
            '! complexity tax with zero power',
          ]),
        },
        {
          toMid: link('author', 'midGui', { label: '14 clicks', labelAt: 0.35 }),
          midGlue: link('midGui', 'midCore', { style: 'fail' }),
          midBlock: link('midCore', 'midWall', { fromSide: 'b', toSide: 't', toShift: 80, style: 'fail' }),
          midOut: link('midCore', 'release', { style: 'off' }),
          midTools: link('midCore', 'tools', { style: 'fail', label: 'blocked' }),
        },
        [
          { path: ['toMid'], kind: 'bin', rate: 1 },
          { path: ['midGlue'], kind: 'fail', rate: 1.1 },
          { path: ['midTools'], kind: 'fail', rate: 1 },
        ],
      ),
    },
    {
      short: 'Emacs host',
      chapter: 'solution',
      title: 'Emacs earns its size as an extensible host',
      body: [
        '<code>Emacs</code> looks huge at an illustrative 180 manual pages and 140 kLOC, yet TAOUP Ch. 13 shows why it succeeds instead of collapsing.',
        '<code>Emacs</code> acts as an <span class="term">extensible host</span>: a C core (buffers, display, I/O) running a full Lisp runtime where users script new workflows. A 20-line <code>press-lint.el</code> mode drops release work to 2 steps.',
      ],
      callout: { kind: 'insight', text: '<code>Emacs</code> earns its size by binding events to commands, driving subprocesses, and sharing one context across buffers, builds, and tools.' },
      changes: [
        '− press-edit (compromise GUI) (48 GUI panes, C monolith, No extension seam)',
        '+ Emacs (extensible host)',
        '~ Manual size 95 → 180 pp, Codebase 72 → 140 kLOC, Task steps 14 → 2, Fit score Hosted',
      ],
      metrics: { pages: 180, kLoc: 140, steps: 2, fit: { v: 'Hosted', tone: 'good' } },
      scene: scene(
        {
          author: author(),
          emacsZone: emacsZone(),
          elisp: elisp(),
          eCore: eCore(),
          eMode: eMode(),
          release: release(),
          tools: tools(),
          info: panel(396, 412, 'Benchmark: Emacs (illustrative)', [
            '+ 3. Multi-file: 2 steps via hooks',
            '+ press-lint.el drives grep & make',
            '+ shared context across all tools',
          ]),
        },
        {
          toEmacs: link('author', 'elisp', { label: 'Lisp' }),
          lispToCore: link('elisp', 'eCore'),
          lispToMode: link('elisp', 'eMode', { fromSide: 'b', toSide: 't', toShift: -80 }),
          eOut: link('eCore', 'release', { label: 'buffer' }),
          eTools: link('eCore', 'tools', { label: 'compile', labelAt: 0.68 }),
        },
        [
          { path: ['toEmacs', 'lispToCore', 'eOut'], kind: 'line', rate: 1 },
          { path: ['toEmacs', 'lispToMode'], kind: 'cmd', rate: 0.9 },
          { path: ['eTools'], kind: 'cmd', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Two poles',
      chapter: 'tradeoff',
      title: 'Pick a pole: tiny tool or extensible host',
      body: [
        'Even an extensible host has real weight. Booting a 140 kLOC runtime for a one-line CI pipe patch takes 6 setup steps and warm-up overhead compared to <code>ed</code>.',
        'TAOUP’s verdict: compromise doesn’t work. Choose the shared context you need (Rule of Minimality): small tools (<code>ed</code>, <code>Sam</code>) when editing just the file. Pick a framework (<code>Emacs</code>, or <code>Wily</code>’s outboard helpers) when editing must share context with builds, mail, and debuggers.',
      ],
      callout: { kind: 'tip', text: 'Use minimal Unix tools for quick scripts and single-purpose jobs, and reserve shared-context hosts for deep integrated work.' },
      changes: [
        '− Emacs (extensible host) (Lisp runtime, C core, press-lint.el)',
        '+ Small pole: ed · Sam, Context pole: Emacs · Wily',
        '~ Task steps 2 → 6, Fit score Two poles',
      ],
      metrics: { pages: 180, kLoc: 140, steps: 6, fit: 'Two poles' },
      scene: twoPoleScene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'What the five editors teach about size',
      body: [
        `<ul class="takeaways">
          <li><b><code>ed</code> wins minimalism:</b> a terse line REPL over standard input (with <code>-s</code> to quiet byte counts) beats visual tools in scripts.</li>
          <li><b><code>vi</code> shows ad-hoc drag:</b> a modal editor gives touch-typing speed, yet hardwired C features add weight without programmability.</li>
          <li><b><code>Sam</code> and <code>Wily</code> stay lean:</b> separating the UI from a clean engine or running external Unix tools avoids bloat.</li>
          <li><b>Avoid the mushy middle:</b> mid-size compromises hit the adhocity trap with high complexity and no extension language.</li>
          <li><b>Choose your shared context:</b> pick small tools (<code>ed</code>, <code>Sam</code>) for files alone, or <code>Emacs</code> / <code>Wily</code> helpers for shared workflows.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Why Text Beats Binary (Until It Doesn’t)</b>. Why plain text files outlive brittle binary structs, and when binary wins back.' },
      metrics: { pages: 180, kLoc: 140, steps: 6, fit: 'Two poles' },
      scene: twoPoleScene,
    },
  ],
};
