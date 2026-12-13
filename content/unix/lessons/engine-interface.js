import { box, log, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// The Pressroom cast: callers on the left, engine / adapters in the middle,
// output artifacts on the right. Every step mutates these helpers cleanly.
const author = (x = 92, y = 220, o = {}) => box(x, y, 'Author', { icon: 'user', tone: 'slate', sub: 'desktop click', ...o });
const ci = (x = 92, y = 110, o = {}) => box(x, y, 'CI / Cron', { icon: 'clock', tone: 'slate', sub: 'headless', ...o });
const ssh = (x = 92, y = 220, o = {}) => box(x, y, 'SSH user', { icon: 'user', tone: 'slate', sub: 'remote TTY', ...o });
const pressGui = (x = 92, y = 330, o = {}) => box(x, y, 'press-gui', { icon: 'layers', tone: 'violet', sub: 'thin UI wrapper', ...o });
const pressTui = (x = 96, y = 168, o = {}) => box(x, y, 'press-tui', { icon: 'layers', tone: 'violet', sub: 'SSH terminal UI', ...o });
const browser = (x = 96, y = 372, o = {}) => box(x, y, 'Web browser', { icon: 'globe', tone: 'violet', sub: 'universal UI', w: 146, ...o });

const guiZone = (o = {}) => zone(418, 220, 374, 174, 'press-gui', { tone: 'violet', sub: '1 desktop binary', ...o });
const uiCallbacks = (o = {}) => box(325, 232, 'UI callbacks', { icon: 'layers', tone: 'violet', sub: '6 ops inside UI', w: 144, ...o });
const renderLogic = (o = {}) => box(515, 232, 'Render logic', { icon: 'gear', tone: 'teal', sub: '20% isolated', w: 144, ...o });

const engine = (x = 410, y = 220, o = {}) => box(x, y, 'press-engine', { icon: 'gear', tone: 'teal', sub: 'headless CLI', w: 190, ...o });
const httpd = (o = {}) => box(295, 372, 'press-httpd', { icon: 'service', tone: 'orange', sub: 'localhost HTTP', w: 150, ...o });
const htmlOut = (x = 716, y = 220, o = {}) => box(x, y, 'HTML output', { icon: 'disk', tone: 'teal', sub: 'site disk', w: 136, ...o });

const steadyScene = scene(
  {
    ci: ci(96, 72, { sub: 'direct CLI' }),
    pressTui: pressTui(96, 168, { sub: 'reads --json v1' }),
    pressUi: pressGui(96, 268, { sub: 'reads --json v1' }),
    browser: browser(96, 372, { sub: 'localhost HTTP' }),
    httpd: httpd({ sub: 'reads --json v1' }),
    engine: engine(485, 190, { sub: 'CLI + --json v1', tags: [tag('v1 schema', 'green')], w: 192 }),
    htmlOut: htmlOut(712, 190),
    apiPanel: panel(598, 405, 'Interface contract tradeoff', [
      '+ stdout: {"v":1,"pages":12}',
      '+ stderr: human trace & errors',
      '~ cost: keep v1 fields stable',
    ], { w: 360 }),
  },
  {
    ciCmd: link('ci', 'engine', { label: 'flags', labelAt: 0.22 }),
    tuiCmd: link('pressTui', 'engine', { label: '--json v1', labelAt: 0.25 }),
    guiCmd: link('pressUi', 'engine', { label: '--json v1', labelAt: 0.25 }),
    webHttp: link('browser', 'httpd', { label: 'HTTP' }),
    httpCmd: link('httpd', 'engine', { label: '--json v1', fromSide: 't', toSide: 'b', labelAt: 0.55 }),
    outWrite: link('engine', 'htmlOut', { label: 'writes' }),
  },
  [
    { path: ['ciCmd'], kind: 'cmd', bounce: true, back: 'line', rate: 0.7 },
    { path: ['tuiCmd'], kind: 'cmd', bounce: true, back: 'line', rate: 0.8 },
    { path: ['guiCmd'], kind: 'cmd', bounce: true, back: 'line', rate: 0.7 },
    { path: ['webHttp', 'httpCmd'], kind: 'cmd', bounce: true, back: 'line', rate: 0.8 },
    { path: ['outWrite'], kind: 'line', rate: 1.0 },
  ],
);

export default {
  id: 'engine-interface',
  title: 'Separating Engine from Interface',
  summary: 'Split core logic from its UI so scripts, SSH users, and browsers all drive one testable engine.',
  minutes: 10,
  level: 'intermediate',
  metrics: [
    { key: 'locked', label: 'UI-locked ops', better: 'lower' },
    { key: 'corePct', label: 'Testable core', unit: '%', better: 'higher' },
    { key: 'uis', label: 'Frontends', better: 'higher' },
    { key: 'coupling', label: 'Coupling', better: 'lower' },
  ],
  legend: ['line', 'cmd', 'diag', 'fail'],
  goals: [
    { text: 'Why GUI callbacks lock out CI pipelines and SSH users', step: 2 },
    { text: 'How a separated engine and interface extracts a headless CLI core', step: 3 },
    { text: 'How frontends wrap a CLI engine like xcdroast over cdrtools', step: 4 },
    { text: 'How configurator and actor split setup from headless execution', step: 5 },
    { text: 'How spooler/daemon and driver/engine pairs split queued work', step: 6 },
    { text: 'Why Web-browser frontends and versioned JSON contracts protect the seam', step: 7 },
  ],
  quiz: [
    {
      q: 'Pressroom’s nightly CI script fails because <code>press-gui</code> requires a display server before running its markdown renderer. What architectural split fixes this permanently?',
      options: [
        'Move rendering into a headless CLI engine and keep press-gui as a thin wrapper',
        'Install a virtual framebuffer on every CI worker so GUI callbacks still fire',
        'Duplicate the rendering functions inside a separate cron-only shell binary',
        'Keep rendering inside UI callbacks and emit progress lines to stderr',
      ],
      answer: 0,
      why: 'Separating engine from interface moves core work into a display-free CLI binary. Both CI scripts and the graphical wrapper then drive the exact same tested engine.',
    },
    {
      q: 'In TAOUP’s <code>cdrtools</code> and <code>xcdroast</code> example, how does the graphical frontend drive the burning engine without duplicating core logic?',
      options: [
        'It links internal C structs directly across shared memory segments',
        'It constructs CLI flags, spawns the engine, and parses text output',
        'It compiles user clicks into kernel ioctl calls, bypassing cdrecord',
        'It embeds a full web browser inside the cdrecord command binary',
      ],
      answer: 1,
      why: 'In the <code>cdrtools</code>/<code>xcdroast</code> model, <code>cdrecord</code> stays a pure CLI engine. The GUI acts as a frontend that builds command options and reads text output.',
    },
    {
      q: 'Why does separating <code>fetchmailconf</code> (configurator) from <code>fetchmail</code> (actor) reduce runtime coupling?',
      options: [
        'The configurator must stay running in memory while mail is fetched',
        'The actor opens a GUI window whenever a config syntax warning occurs',
        'The actor runs from its config file and needs no UI at runtime',
        'Both programs share one event loop to synchronize live widget state',
      ],
      answer: 2,
      why: '<code>fetchmailconf</code> writes <code>~/.fetchmailrc</code> (and can also launch <code>fetchmail</code> or call <code>fetchmail --configdump</code>), while the <code>fetchmail</code> actor itself runs from that file with no GUI code.',
    },
    {
      q: 'A 400-page Pressroom book takes two minutes to typeset. Which separation prevents the interactive UI from freezing during builds?',
      options: [
        'Run rendering inside the button callback on a tighter busy loop',
        'Drop the previewer and force authors to read raw PostScript bytes',
        'Merge the preview window and renderer into one threaded binary',
        'Submit jobs to a spool directory served by a background daemon',
      ],
      answer: 3,
      why: 'In TAOUP’s spooler/daemon pair (pp. 312–313), a front-end spooler like <code>lpr</code> drops jobs into a spool area so the UI returns right away, while a background daemon like <code>lpd</code> (or CUPS) feeds an engine like Ghostscript (<code>gs</code>).',
    },
    {
      q: 'After splitting <code>press-engine</code> from its TUI and Web frontends, changing one human status phrase breaks all UI progress bars. What is the clean Unix fix?',
      options: [
        'Merge the TUI and Web server back into press-engine’s memory',
        'Expose a versioned machine format on stdout and keep prose on stderr',
        'Freeze all engine code permanently so status text never changes',
        'Run regexes against stderr trace output instead of parsing stdout',
      ],
      answer: 1,
      why: 'Frontends scraping informal prose break whenever wording shifts. Emitting structured, versioned JSON on <code>stdout</code> gives frontends a stable contract while prose stays on <code>stderr</code>.',
    },
  ],
  steps: [
    {
      short: 'Desktop GUI',
      chapter: 'setup',
      title: 'Pressroom ships a single desktop GUI',
      body: [
        'After splitting <code>press-studio</code> into separate CLI and TUI tools, Pressroom still ships a monolithic desktop app, <code>press-gui</code>. Inside it, button click handlers parse Markdown, lint links, and write HTML directly to disk.',
        'Six core operations sit directly inside widget callbacks, leaving only 20% of helper code isolated. On one workstation with a mouse, 1 frontend feels convenient.',
      ],
      callout: { kind: 'insight', text: 'Binding logic to UI events looks fast early on because 1 binary owns every button, dialog, and file write.' },
      metrics: { locked: 6, corePct: 20, uis: 1, coupling: 8 },
      scene: scene(
        {
          author: author(82, 220),
          gui: guiZone(),
          uiCallbacks: uiCallbacks(),
          renderLogic: renderLogic(),
          htmlOut: htmlOut(),
          note: panel(418, 412, 'Single GUI binary', [
            '+ 1-click local desktop build',
            '  6 core ops bound to UI events',
            '# 8 widget-to-logic callbacks',
          ], { w: 390 }),
        },
        {
          click: link('author', 'uiCallbacks', { label: 'click', fromSide: 'r', toSide: 'l' }),
          direct: link('uiCallbacks', 'renderLogic', { label: 'calls' }),
          write: link('renderLogic', 'htmlOut', { label: 'writes' }),
        },
        [
          { path: ['click', 'direct'], kind: 'cmd', rate: 0.9 },
          { path: ['write'], kind: 'line', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Locked out',
      chapter: 'problem',
      title: 'CI pipelines and SSH users are locked out',
      body: [
        'Pressroom now needs nightly CI builds and remote SSH edits. Because all 6 core operations live inside GUI callbacks, running a build requires an X11 display server.',
        'Cron jobs abort with no display, SSH authors cannot drive modal buttons, and automated tests cover only 20% of the codebase without faking clicks.',
      ],
      callout: { kind: 'warn', text: 'When engine logic lives inside GUI event loops, every non-GUI caller is locked out and automated testing stalls.' },
      changes: [
        '− Single GUI binary panel',
        '+ CI / Cron and SSH user',
        '+ Why the GUI monolith fails panel',
        '~ press-gui requires X11 display',
        '~ HTML output stale in CI',
      ],
      metrics: { locked: { v: 6, tone: 'bad' }, corePct: { v: 20, tone: 'bad' }, uis: 1, coupling: { v: 8, tone: 'bad' } },
      scene: scene(
        {
          author: author(82, 108),
          ci: ci(82, 220, { tags: [tag('no display', 'red')] }),
          ssh: ssh(82, 332, { tags: [tag('blocked', 'red')] }),
          gui: guiZone({ tone: 'red', sub: 'X11 / GUI required' }),
          uiCallbacks: uiCallbacks({ state: 'hot', sub: '6 ops trapped' }),
          renderLogic: renderLogic({ sub: '20% testable' }),
          htmlOut: htmlOut(716, 220, { state: 'dim', sub: 'stale in CI' }),
          failPanel: panel(418, 415, 'Why the GUI monolith fails', [
            '! CI: aborts without display server',
            '! SSH: cannot drive modal widgets',
            '! Tests: 6 ops require fake clicks',
          ], { w: 410 }),
        },
        {
          click: link('author', 'uiCallbacks', { label: 'click', fromSide: 'r', toSide: 'l' }),
          ciFail: link('ci', 'gui', { label: 'no X11', style: 'fail', fromSide: 'r', toSide: 'l' }),
          sshFail: link('ssh', 'gui', { label: 'no GUI', style: 'fail', fromSide: 'r', toSide: 'l' }),
          direct: link('uiCallbacks', 'renderLogic', { label: 'calls' }),
          write: link('renderLogic', 'htmlOut', { label: 'blocked', style: 'dashed' }),
        },
        [
          { path: ['click', 'direct'], kind: 'cmd', rate: 0.6 },
          { path: ['ciFail'], kind: 'fail', rate: 1.0 },
          { path: ['sshFail'], kind: 'fail', rate: 1.0 },
        ],
      ),
    },
    {
      short: 'Split core',
      chapter: 'solution',
      title: 'Extract a headless CLI engine from the UI',
      body: [
        'Applying the Rule of Separation (TAOUP Ch. 1, p. 38), Pressroom adopts the <span class="term">separated engine and interface</span> pattern (Ch. 11, p. 310). It pairs a display-free core engine with a swappable frontend.',
        'All 6 operations move into headless <code>press-engine</code>, leaving <code>press-gui</code> as a thin shell caller. UI-locked ops drop from 6 to 0 and the testable core climbs to 90%.',
      ],
      callout: { kind: 'insight', text: 'Write the engine as a clean CLI library first. Once scripts and tests drive it easily, any visual UI can wrap it.' },
      changes: [
        '− Author, press-gui monolith (UI callbacks, Render logic), Why the GUI monolith fails',
        '+ Headless press-engine, thin press-gui wrapper, Rule of Separation panel',
        '~ UI-locked ops 6 → 0',
        '~ Testable core 20 → 90%',
        '~ Frontends 1 → 2, Coupling 8 → 3',
      ],
      metrics: { locked: { v: 0, tone: 'good' }, corePct: { v: 90, tone: 'good' }, uis: 2, coupling: 3 },
      scene: scene(
        {
          ci: ci(92, 110, { sub: 'headless pipe' }),
          ssh: ssh(92, 220, { sub: 'CLI flags' }),
          pressUi: pressGui(92, 330),
          engine: engine(410, 220, { sub: 'headless CLI · 6 ops', tags: [tag('0 UI callbacks', 'green')] }),
          htmlOut: htmlOut(705, 220),
          sepPanel: panel(410, 412, 'Rule of Separation (Ch. 1, p. 38)', [
            '+ press-engine: 0 UI dependencies',
            '+ 90% core tested without X11',
            '+ 2 frontends: CLI & thin GUI',
          ], { w: 410 }),
        },
        {
          ciIn: link('ci', 'engine', { label: 'CLI flags', labelAt: 0.22 }),
          sshIn: link('ssh', 'engine', { label: 'CLI flags', labelAt: 0.35 }),
          guiIn: link('pressUi', 'engine', { label: 'spawns CLI', labelAt: 0.22 }),
          write: link('engine', 'htmlOut', { label: 'writes' }),
        },
        [
          { path: ['ciIn'], kind: 'cmd', bounce: true, back: 'line', rate: 0.9 },
          { path: ['sshIn'], kind: 'cmd', bounce: true, back: 'line', rate: 0.8 },
          { path: ['guiIn'], kind: 'cmd', bounce: true, back: 'line', rate: 0.8 },
          { path: ['write'], kind: 'line', rate: 1.1 },
        ],
      ),
    },
    {
      short: 'cdrtools',
      chapter: 'technique',
      title: 'Frontends wrap the CLI engine like xcdroast',
      body: [
        'TAOUP Ch. 11 (pp. 313–317) highlights <code>cdrtools</code> and <code>xcdroast</code>. Here <code>cdrecord</code> burns discs and <code>mkisofs</code> builds ISO-9660 disc images, while <code>xcdroast</code> builds options and parses text output.',
        'Pressroom adds <code>press-tui</code> for terminal authors alongside <code>press-gui</code> and CLI scripts. Now 3 frontends spawn one shared <code>press-engine</code> binary.',
      ],
      changes: [
        '+ press-tui and cdrtools / xcdroast pattern panel',
        '− SSH user, Rule of Separation panel',
        '~ Frontends 2 → 3',
      ],
      metrics: { locked: 0, corePct: 90, uis: 3, coupling: 3 },
      scene: scene(
        {
          ci: ci(96, 105, { label: 'CLI / Cron', sub: 'direct scripts' }),
          pressUi: pressGui(96, 215, { sub: 'xcdroast-style' }),
          pressTui: pressTui(96, 325, { sub: 'SSH terminal UI' }),
          engine: engine(410, 215, { sub: 'cdrecord-style CLI', tags: [tag('3 callers', 'green')], w: 196 }),
          htmlOut: htmlOut(705, 215),
          cdrPanel: panel(410, 412, 'cdrtools / xcdroast pattern', [
            '+ xcdroast builds CLI args only',
            '+ cdrecord executes burn engine',
            '+ stdout/stderr drive UI progress',
          ], { w: 410 }),
        },
        {
          ciIn: link('ci', 'engine', { label: 'flags', labelAt: 0.22 }),
          guiIn: link('pressUi', 'engine', { label: 'flags + args', labelAt: 0.35 }),
          tuiIn: link('pressTui', 'engine', { label: 'flags + args', labelAt: 0.22 }),
          write: link('engine', 'htmlOut', { label: 'writes' }),
        },
        [
          { path: ['ciIn'], kind: 'cmd', bounce: true, back: 'line', rate: 0.8 },
          { path: ['guiIn'], kind: 'cmd', bounce: true, back: 'line', rate: 0.9 },
          { path: ['tuiIn'], kind: 'cmd', bounce: true, back: 'line', rate: 0.8 },
          { path: ['write'], kind: 'line', rate: 1.0 },
        ],
      ),
    },
    {
      short: 'Configurator',
      chapter: 'technique',
      title: 'Separate configurator from actor like fetchmail',
      body: [
        'TAOUP Ch. 11 (pp. 311–312) shows <code>fetchmailconf</code> and <code>fetchmail</code>. A <span class="term">configurator</span> is a visual tool that writes a config file, while an <span class="term">actor</span> is the headless engine that runs from it.',
        '<code>press-conf</code> edits <code>press.conf</code> and exits. Unattended <code>press-engine</code> reads that file, cutting runtime coupling to 1 and lifting testable core to 95%.',
      ],
      callout: { kind: 'tip', text: 'When setup and runtime communicate through one human-readable config file, the UI can disappear completely at runtime.' },
      changes: [
        '+ press-conf (configurator), press.conf, Configurator / actor panel',
        '− press-gui, press-tui, cdrtools / xcdroast pattern panel',
        '~ Testable core 90 → 95%',
        '~ Coupling 3 → 1',
      ],
      metrics: { locked: 0, corePct: 95, uis: 3, coupling: { v: 1, tone: 'good' } },
      scene: scene(
        {
          pressConf: box(130, 140, 'press-conf', { icon: 'layers', tone: 'violet', sub: 'configurator UI', w: 168 }),
          confFile: box(410, 140, 'press.conf', { icon: 'file', tone: 'blue', sub: 'declarative text', w: 162 }),
          ci: ci(130, 275, { label: 'CLI / Cron', sub: 'unattended run' }),
          engine: engine(410, 275, { sub: 'actor · headless', tags: [tag('95% core', 'green')], w: 186 }),
          htmlOut: htmlOut(700, 275),
          fetchPanel: panel(410, 412, 'Configurator / actor (fetchmail)', [
            '+ fetchmailconf edits .fetchmailrc',
            '+ fetchmail actor runs headless',
            '# 1 file seam: runtime coupling = 1',
          ], { w: 420 }),
        },
        {
          writeCfg: link('pressConf', 'confFile', { label: 'writes' }),
          readCfg: link('confFile', 'engine', { label: 'reads', fromSide: 'b', toSide: 't', labelAt: 0.72 }),
          trigger: link('ci', 'engine', { label: 'runs' }),
          emit: link('engine', 'htmlOut', { label: 'writes' }),
        },
        [
          { path: ['writeCfg'], kind: 'line', rate: 0.6 },
          { path: ['readCfg'], kind: 'line', rate: 0.7 },
          { path: ['trigger'], kind: 'cmd', rate: 0.8 },
          { path: ['emit'], kind: 'line', rate: 1.0 },
        ],
      ),
    },
    {
      short: 'Spooler',
      chapter: 'technique',
      title: 'Split spooler/daemon and driver/engine roles',
      body: [
        'Heavy book builds take minutes and would freeze an interactive UI. In TAOUP’s spooler/daemon pair (pp. 312–313), a <span class="term">spooler</span> like <code>lpr</code> drops jobs into a spool directory, while a background daemon like <code>lpd</code> (or CUPS) polls that queue.',
        'Separately, a driver like <code>gv</code> front-ends an engine like Ghostscript (<code>gs</code>) (p. 313). Pressroom routes <code>press-gui</code> and CLI jobs through <code>press-spoold</code>, while <code>press-view</code> drives <code>press-render</code>.',
      ],
      changes: [
        '+ press-gui, spool queue, press-spoold',
        '+ press-render, press-view, Spooler/daemon & driver/engine panel',
        '− press-conf, press.conf, press-engine, HTML output',
        '− Configurator / actor panel',
      ],
      metrics: { locked: 0, corePct: 95, uis: 3, coupling: 1 },
      scene: scene(
        {
          ci: ci(92, 122, { label: 'CLI / Cron', sub: 'spooler (lpr-style)' }),
          pressUi: pressGui(92, 260, { sub: 'spooler (lpr-style)' }),
          jobQueue: log(322, 191, 'spool queue', { slots: 4, to: 3, keys: 'ABC', offsets: false, labelAt: 'top', tone: 'orange' }),
          spooler: box(512, 191, 'press-spoold', { icon: 'service', tone: 'orange', sub: 'daemon (lpd-style)', w: 168 }),
          driver: box(712, 118, 'press-render', { icon: 'gear', tone: 'teal', sub: 'engine (gs-style)', w: 164 }),
          viewer: box(712, 266, 'press-view', { icon: 'layers', tone: 'violet', sub: 'driver (gv-style)', w: 164 }),
          spoolPanel: panel(400, 412, 'Spooler/daemon & driver/engine', [
            '+ lpr-style spooler drops jobs',
            '+ lpd-style daemon polls queue',
            '+ gv-style driver calls gs engine',
          ], { w: 410 }),
        },
        {
          cliJob: link('ci', 'jobQueue', { label: 'drop job', fromSide: 'r', toSide: 'l', toShift: -10 }),
          uiJob: link('pressUi', 'jobQueue', { label: 'drop job', fromSide: 'r', toSide: 'l', toShift: 10 }),
          poll: link('jobQueue', 'spooler', { label: 'polls' }),
          dispatch: link('spooler', 'driver', { label: 'dispatch', fromSide: 't', toSide: 'l', labelAt: 0.65 }),
          preview: link('viewer', 'driver', { label: 'drives', fromSide: 't', toSide: 'b', heads: 'both', labelAt: 0.72 }),
        },
        [
          { path: ['cliJob', 'poll', 'dispatch'], kind: 'cmd', rate: 0.8 },
          { path: ['uiJob', 'poll', 'dispatch'], kind: 'cmd', rate: 0.7 },
          { path: ['preview'], kind: 'line', bounce: true, back: 'cmd', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Web UI',
      chapter: 'technique',
      title: 'Use a web browser as a universal frontend',
      body: [
        'Maintaining native desktop GUIs across Linux, macOS, and Windows wastes effort. TAOUP Ch. 11 (pp. 322–325) recommends a <b>Web-browser frontend</b>: a thin localhost HTTP adapter over the headless engine, like CUPS’s web admin.',
        'Adding <code>press-httpd</code> lets any browser preview layouts via the same single engine seam, growing swappable frontends from 3 to 4.',
      ],
      callout: { kind: 'tip', text: 'Local HTTP adapters turn any browser into a portable GUI while keeping the underlying CLI engine 100% scriptable.' },
      changes: [
        '+ press-tui, Web browser, press-httpd',
        '+ press-engine, HTML output, Web-browser frontend panel',
        '− press-spoold, spool queue, press-render, press-view',
        '− Spooler/daemon & driver/engine panel',
        '~ Frontends 3 → 4',
      ],
      metrics: { locked: 0, corePct: 95, uis: { v: 4, tone: 'good' }, coupling: 1 },
      scene: scene(
        {
          ci: ci(96, 72, { label: 'CLI / Cron', sub: 'direct CLI' }),
          pressTui: pressTui(96, 168),
          pressUi: pressGui(96, 268, { sub: 'xcdroast-style' }),
          browser: browser(96, 372),
          httpd: httpd(),
          engine: engine(485, 190, { tags: [tag('4 frontends', 'green')], w: 192 }),
          htmlOut: htmlOut(705, 190),
          webPanel: panel(598, 405, 'Web-browser frontend (pp. 322–325)', [
            '+ 1 HTTP UI works on any OS',
            '+ zero native GUI toolkit lock',
            '# CLI stays first-class for CI',
          ], { w: 360 }),
        },
        {
          ciCmd: link('ci', 'engine', { label: 'flags', labelAt: 0.22 }),
          tuiCmd: link('pressTui', 'engine', { label: 'args', labelAt: 0.25 }),
          guiCmd: link('pressUi', 'engine', { label: 'args', labelAt: 0.25 }),
          webHttp: link('browser', 'httpd', { label: 'HTTP' }),
          httpCmd: link('httpd', 'engine', { label: 'spawns', fromSide: 't', toSide: 'b', labelAt: 0.55 }),
          outWrite: link('engine', 'htmlOut', { label: 'writes' }),
        },
        [
          { path: ['ciCmd'], kind: 'cmd', bounce: true, back: 'line', rate: 0.7 },
          { path: ['tuiCmd'], kind: 'cmd', bounce: true, back: 'line', rate: 0.7 },
          { path: ['guiCmd'], kind: 'cmd', bounce: true, back: 'line', rate: 0.7 },
          { path: ['webHttp', 'httpCmd'], kind: 'cmd', bounce: true, back: 'line', rate: 0.9 },
          { path: ['outWrite'], kind: 'line', rate: 1.0 },
        ],
      ),
    },
    {
      short: 'Text drift',
      chapter: 'problem',
      title: 'Unversioned CLI output breaks frontends',
      body: [
        'Splitting engine and interface introduces a new hazard at the seam. A developer shortens a human status line on <code>stdout</code> from <code>"Built 12 pages"</code> to <code>"Done: 12p"</code>.',
        'Three frontends scraping human text with regexes silently fail to parse progress, jumping broken coupling from 1 to 5 even though HTML files still build.',
      ],
      callout: { kind: 'warn', text: 'Screen-scraping human prose couples every frontend to cosmetic phrasing. Changing one word can break three UIs at once.' },
      changes: [
        '− Web-browser frontend panel',
        '+ Fragile screen-scraping panel',
        '~ press-engine stdout text format changed',
        '~ TUI, GUI, and Web frontends fail parsing',
        '~ Coupling 1 → 5',
      ],
      metrics: { locked: 0, corePct: 95, uis: 4, coupling: { v: 5, tone: 'bad' } },
      scene: scene(
        {
          ci: ci(96, 72, { label: 'CLI / Cron', sub: 'exit code ok' }),
          pressTui: pressTui(96, 168, { tags: [tag('parse fail', 'red')] }),
          pressUi: pressGui(96, 268, { tags: [tag('parse fail', 'red')] }),
          browser: browser(96, 372, { tags: [tag('stale UI', 'red')] }),
          httpd: httpd({ state: 'hot' }),
          engine: engine(485, 190, { tone: 'amber', state: 'hot', sub: 'unversioned text', tags: [tag('stdout changed', 'red')], w: 192 }),
          htmlOut: htmlOut(705, 190, { sub: 'built fine' }),
          driftPanel: panel(598, 405, 'Fragile screen-scraping', [
            '! old: "Built 12 pages"',
            '! new: "Done: 12p"',
            '! 3 UI regexes break silently',
          ], { w: 360 }),
        },
        {
          ciCmd: link('ci', 'engine', { label: 'flags', labelAt: 0.22 }),
          tuiCmd: link('pressTui', 'engine', { label: 'regex fail', style: 'fail', labelAt: 0.25 }),
          guiCmd: link('pressUi', 'engine', { label: 'regex fail', style: 'fail', labelAt: 0.25 }),
          webHttp: link('browser', 'httpd', { label: 'HTTP' }),
          httpCmd: link('httpd', 'engine', { label: 'regex fail', style: 'fail', fromSide: 't', toSide: 'b', labelAt: 0.55 }),
          outWrite: link('engine', 'htmlOut', { label: 'writes' }),
        },
        [
          { path: ['ciCmd'], kind: 'cmd', rate: 0.7 },
          { path: ['tuiCmd'], kind: 'fail', rate: 1.0 },
          { path: ['guiCmd'], kind: 'fail', rate: 1.0 },
          { path: ['webHttp'], kind: 'cmd', rate: 0.7 },
          { path: ['httpCmd'], kind: 'fail', rate: 1.0 },
          { path: ['outWrite'], kind: 'line', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Stable API',
      chapter: 'tradeoff',
      title: 'Versioned JSON contracts tame the seam',
      body: [
        'Pressroom adds <code>--json</code> for a versioned machine stream on <code>stdout</code> while keeping human diagnostics on <code>stderr</code>. Coupling drops from 5 back to 1 shared contract.',
        'The tradeoff is discipline at the boundary. Engine authors can no longer rename output fields casually without preserving <code>v1</code> compatibility.',
      ],
      callout: { kind: 'insight', text: 'Separated interfaces trade the freedom of private memory calls for a stable, inspectable contract between processes.' },
      changes: [
        '− Fragile screen-scraping panel',
        '+ Interface contract tradeoff panel',
        '~ press-engine emits --json v1 on stdout',
        '~ Frontends read v1 schema cleanly',
        '~ Coupling 5 → 1',
      ],
      metrics: { locked: 0, corePct: 95, uis: 4, coupling: { v: 1, tone: 'good' } },
      scene: steadyScene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'What to remember',
      body: [
        `<ul class="takeaways">
          <li><b>Separated engine and interface:</b> put core logic in a headless CLI binary wrapped by thin UIs (Rule of Separation).</li>
          <li><b>Wrapper model:</b> like <code>xcdroast</code> over <code>cdrtools</code>, frontends pass flags and parse text streams.</li>
          <li><b>Configurator and actor:</b> like <code>fetchmailconf</code> and <code>fetchmail</code>, separate setup UIs from daemons via config files.</li>
          <li><b>Spooler/daemon and driver/engine:</b> spoolers (<code>lpr</code>) drop jobs for daemons (<code>lpd</code>), while drivers (<code>gv</code>) front-end engines (<code>gs</code>).</li>
          <li><b>Web frontends and contracts:</b> localhost HTTP gives portable UIs; versioned <code>--json</code> prevents regex drift.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Measure First: Profiling &amp; Locality</b>. Why tuning cold loops wastes effort when 1-byte syscalls and nonlocality hide the real bottleneck.' },
      metrics: { locked: 0, corePct: 95, uis: 4, coupling: { v: 1, tone: 'good' } },
      scene: steadyScene,
    },
  ],
};
