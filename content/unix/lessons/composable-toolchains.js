import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// Pressroom shared-world cast: closed IDE monolith in steps 1-2,
// explicit verified make DAG in steps 4-5, and the full composable
// Unix toolchain (editor, VCS, builder, debugger, profiler) in steps 6-10.
const ideZone = (o = {}) => zone(310, 250, 500, 320, 'PressStudio IDE (monolith)', {
  tone: 'slate',
  sub: 'closed project state',
  ...o,
});
const ideEdit = (o = {}) => box(195, 185, 'IDE Editor', { icon: 'layers', tone: 'violet', sub: 'proprietary UI', w: 165, ...o });
const ideBuild = (o = {}) => box(425, 185, 'IDE Builder', { icon: 'gear', tone: 'teal', sub: 'private build db', w: 165, ...o });
const ideVcs = (o = {}) => box(195, 325, 'VCS Panel', { icon: 'merge', tone: 'blue', sub: 'hidden history', w: 165, ...o });
const ideDbg = (o = {}) => box(425, 325, 'IDE Debugger', { icon: 'search', tone: 'pink', sub: 'GUI-bound', w: 165, ...o });

const editor = (x = 115, y = 110, o = {}) => box(x, y, 'Editor (vi / Emacs)', {
  icon: 'layers',
  tone: 'violet',
  sub: 'edits plain files',
  w: 196,
  ...o,
});
const lsp = (o = {}) => box(115, 220, 'LSP server', {
  icon: 'registry',
  tone: 'violet',
  sub: 'JSON-RPC symbols',
  w: 196,
  ...o,
});
const vcs = (o = {}) => box(115, 330, 'diff / patch → git', {
  icon: 'merge',
  tone: 'blue',
  sub: 'diffs & commit DAG',
  w: 196,
  ...o,
});

const srcTree = (x = 415, y = 290, o = {}) => box(x, y, 'Source tree', {
  icon: 'file',
  tone: 'blue',
  sub: 'defs.h · a.c · b.c · main.c',
  w: 218,
  ...o,
});
const builder = (x = 415, y = 160, label = 'make (DAG)', o = {}) => box(x, y, label, {
  icon: 'gear',
  tone: 'teal',
  sub: 'mtime dependency DAG',
  w: 218,
  ...o,
});
const appBin = (x = 685, y = 160, o = {}) => box(x, y, 'app binary', {
  icon: 'disk',
  tone: 'teal',
  sub: 'ELF + debug symbols',
  w: 170,
  ...o,
});
const dbg = (o = {}) => box(685, 48, 'gdb / strace', {
  icon: 'search',
  tone: 'pink',
  sub: 'live debugger',
  w: 170,
  ...o,
});
const prof = (o = {}) => box(685, 295, 'perf profiler', {
  icon: 'chart',
  tone: 'pink',
  sub: 'hot-spot sampling',
  w: 170,
  ...o,
});

// Explicit 4-target verified lab Makefile nodes (Steps 4-5)
const defsH = (o = {}) => box(110, 95, 'defs.h', { icon: 'file', tone: 'blue', sub: 'shared header', w: 142, ...o });
const aC = (o = {}) => box(110, 195, 'a.c', { icon: 'file', tone: 'blue', sub: '#include defs.h', w: 142, ...o });
const bC = (o = {}) => box(110, 295, 'b.c', { icon: 'file', tone: 'blue', sub: 'independent', w: 142, ...o });
const mainC = (o = {}) => box(110, 395, 'main.c', { icon: 'file', tone: 'blue', sub: 'entry point', w: 142, ...o });
const aO = (o = {}) => box(345, 145, 'a.o', { icon: 'disk', tone: 'teal', sub: 'gcc -c a.c', w: 140, ...o });
const bO = (o = {}) => box(345, 295, 'b.o', { icon: 'disk', tone: 'teal', sub: 'gcc -c b.c', w: 140, ...o });
const mainO = (o = {}) => box(345, 395, 'main.o', { icon: 'disk', tone: 'teal', sub: 'gcc -c main.c', w: 140, ...o });
const dagApp = (o = {}) => box(615, 335, 'app', { icon: 'box', tone: 'teal', sub: 'gcc -o app *.o', w: 144, ...o });

const modernScene = scene(
  {
    editor: editor(115, 110, { sub: 'vi / Emacs + LSP' }),
    lsp: lsp(),
    vcs: vcs(),
    builder: builder(415, 160, 'Ninja / Bazel', {
      sub: 'hash cmds + src',
      tags: [tag('content-hashed DAG', 'green')],
    }),
    srcTree: srcTree(),
    appBin: appBin(685, 160, { tags: [tag('0 stale · cached', 'green')] }),
    dbg: dbg(),
    prof: prof(),
    bridgePanel: panel(415, 420, '2026 Composable Toolchain', [
      '+ hash DAG: cmds + src + tools',
      '+ LSP: editor-neutral symbols',
      '+ 0 stale · 1 s cached rebuild',
    ], { w: 340 }),
  },
  {
    edToLsp: link('editor', 'lsp', { label: 'LSP', heads: 'both', fromSide: 'b', toSide: 't' }),
    srcToLsp: link('srcTree', 'lsp', { label: 'index', fromSide: 'l', toSide: 'r', mid: 0.74, labelAt: 0.50 }),
    edToSrc: link('editor', 'srcTree', { label: 'edits', fromSide: 'r', toSide: 'l', toShift: -12, mid: 0.74, labelAt: 0.22 }),
    vcsToSrc: link('vcs', 'srcTree', { label: 'patch', heads: 'both', fromSide: 'r', toSide: 'l', toShift: 12 }),
    srcToBuild: link('srcTree', 'builder', { label: 'inputs', fromSide: 't', toSide: 'b' }),
    buildToApp: link('builder', 'appBin', { label: '1 s cache', fromSide: 'r', toSide: 'l' }),
    appToDbg: link('appBin', 'dbg', { label: 'symbols', fromSide: 't', toSide: 'b' }),
    appToProf: link('appBin', 'prof', { label: 'samples', fromSide: 'b', toSide: 't', labelAt: 0.68 }),
  },
  [
    { path: ['edToLsp'], kind: 'cmd', bounce: true, back: 'cmd', rate: 0.9 },
    { path: ['edToSrc', 'srcToBuild', 'buildToApp'], kind: 'line', rate: 1.0 },
    { path: ['vcsToSrc'], kind: 'line', rate: 0.6 },
    { path: ['appToDbg'], kind: 'diag', rate: 0.7 },
    { path: ['appToProf'], kind: 'diag', rate: 0.7 },
  ],
);

export default {
  id: 'composable-toolchains',
  title: 'Composable Toolchains & Dependency DAGs',
  summary: 'Replace closed IDEs with Unix editors, make DAGs, unified diffs, debuggers, and modern build caches.',
  minutes: 10,
  level: 'intermediate',
  metrics: [
    { key: 'rebuildS', label: 'Rebuild time', unit: 's', better: 'lower' },
    { key: 'stale', label: 'Stale targets', better: 'lower' },
    { key: 'lockIn', label: 'Vendor lock', unit: '%', better: 'lower' },
    { key: 'swaps', label: 'Swappable tools', better: 'higher' },
  ],
  legend: [
    ['line', 'source / text diff'],
    ['bin', 'object / binary'],
    ['cmd', 'command / LSP'],
    ['diag', 'trace / profile'],
    ['fail', 'blocked / stale'],
  ],
  goals: [
    { text: 'Why closed IDE plugins create vendor lock and stale builds', step: 2 },
    { text: 'How a composable toolchain wires independent editor, build, and VCS tools', step: 3 },
    { text: 'How make models source and object targets as a dependency graph', step: 4 },
    { text: 'How incremental builds skip unchanged modules after a header edit', step: 5 },
    { text: 'How unified diffs, debuggers, and profilers snap onto shared artifacts', step: 7 },
    { text: 'Why mtime DAGs miss flags and how Bazel, Ninja, and LSP solve it', step: 9 },
  ],
  quiz: [
    {
      q: 'In the verified <code>make</code> DAG (<code>a.o: a.c defs.h</code>, <code>b.o: b.c</code>, <code>main.o: main.c</code>, <code>app: a.o b.o main.o</code>), you run <code>touch defs.h</code> and invoke <code>make</code>. What executes?',
      options: [
        'All three C files recompile from scratch before relinking app',
        'Only a.c recompiles to a.o, then app relinks with existing b.o and main.o',
        'make skips all compiles and relinks app using the previous a.o',
        'Only defs.h is copied into app without calling gcc on any module',
      ],
      answer: 1,
      why: '<code>make</code> walks the dependency graph using timestamps. Only <code>a.o</code> depends on <code>defs.h</code>, and <code>app</code> depends on <code>a.o</code>, so <code>b.o</code> and <code>main.o</code> stay fresh and are skipped.',
    },
    {
      q: 'Why can Pressroom developers switch freely between <code>vi</code> and <code>Emacs</code> while sharing the exact same <code>git</code> and <code>diff</code>/<code>patch</code> workflow?',
      options: [
        'Both editors embed the same proprietary binary workspace database',
        'The kernel translates editor memory buffers automatically on fork(2)',
        'All tools communicate through plain files on disk and unified text diffs',
        'git reads live cursor positions from an editor plugin over shared memory',
      ],
      answer: 2,
      why: 'Under TAOUP Ch. 15, decoupled tools share plain text files and standard text diffs rather than private IDE structs, keeping every stage independently swappable.',
    },
    {
      q: 'You change <code>CFLAGS</code> in a classic <code>Makefile</code> from <code>-O0</code> to <code>-O2</code> without editing any <code>.c</code> or <code>.h</code> file, then run <code>make</code>. What goes wrong?',
      options: [
        'make sees source timestamps older than .o files and skips rebuilding',
        'make automatically hashes compiler flags and triggers a clean build',
        'gcc detects the Makefile change and refuses to link old object files',
        'make recompiles every header file while keeping the old app binary',
      ],
      answer: 0,
      why: 'Classic <code>make</code> tracks file modification times (<code>mtime</code>), not command-line flags. Modern build engines such as <code>Ninja</code> and <code>Bazel</code> hash inputs, flags, and tool versions to avoid stale artifacts.',
    },
    {
      q: 'TAOUP’s “Like an IDE, Only Better” model lets an editor drive external tools without vendor lock-in. How does <code>LSP</code> preserve that model?',
      options: [
        'It forces every editor to link directly against one vendor’s compiler GUI',
        'It replaces Makefiles and git history with a single binary project file',
        'It compiles source files inside the editor process without spawning tools',
        'It exposes symbol indexing over JSON-RPC so any editor stays decoupled',
      ],
      answer: 3,
      why: 'Like <code>Emacs</code> driving <code>make</code> and <code>gdb</code> through open interfaces, <code>LSP</code> keeps language analysis in a separate JSON-RPC server so any editor gains IDE features without merging into a monolith.',
    },
  ],
  steps: [
    {
      short: 'Closed IDE',
      chapter: 'setup',
      title: 'One closed IDE bundles every tool',
      body: [
        'Pressroom’s C rendering core starts inside <b>PressStudio</b>, a single monolithic IDE. Editor, builder, version panel, and debugger live inside one GUI binary.',
        'Every subsystem talks through private in-memory structs and a proprietary project database. In this illustrative workflow, a full build takes 12 s and cannot swap parts.',
      ],
      callout: { kind: 'insight', text: 'An all-in-one IDE feels convenient on day one, because every panel comes pre-wired inside one vendor boundary.' },
      metrics: { rebuildS: 12, stale: 0, lockIn: 100, swaps: 0 },
      scene: scene(
        {
          ideZone: ideZone(),
          ideEdit: ideEdit(),
          ideBuild: ideBuild(),
          ideVcs: ideVcs(),
          ideDbg: ideDbg(),
          appBin: appBin(695, 185, { sub: 'build output', w: 145 }),
        },
        {
          edBuild: link('ideEdit', 'ideBuild', { label: 'AST', fromSide: 'r', toSide: 'l' }),
          edVcs: link('ideEdit', 'ideVcs', { label: 'state', heads: 'both', fromSide: 'b', toSide: 't' }),
          buildDbg: link('ideBuild', 'ideDbg', { label: 'syms', fromSide: 'b', toSide: 't' }),
          buildApp: link('ideBuild', 'appBin', { label: '12 s build', fromSide: 'r', toSide: 'l' }),
        },
        [
          { path: ['edBuild', 'buildApp'], kind: 'bin', rate: 0.7 },
          { path: ['edVcs'], kind: 'bin', rate: 0.5 },
          { path: ['buildDbg'], kind: 'bin', rate: 0.5 },
        ],
      ),
    },
    {
      short: 'IDE friction',
      chapter: 'problem',
      title: 'A closed IDE breaks on custom builds',
      body: [
        'Pressroom adds a generated header (<code>defs.h</code>) and headless CI checks. The IDE plugin cannot express that custom edge and blocks automated CLI runs.',
        'Every edit forces a slow 12 s full rebuild, yet missed dependency edges still leave 2 stale targets on disk. Vendor lock stays at 100%.',
      ],
      callout: { kind: 'warn', text: 'TAOUP Ch. 15 (p. 388) notes IDEs struggle to control an open-ended variety of tools such as code generators and custom configurators.' },
      changes: ['+ CI / Shell runner blocked by GUI', '~ IDE Builder forces 12 s rebuilds', '~ Stale targets 0 → 2'],
      metrics: { rebuildS: 12, stale: { v: 2, tone: 'bad' }, lockIn: 100, swaps: 0 },
      scene: scene(
        {
          ideZone: ideZone({ tone: 'red', sub: 'GUI-locked rules' }),
          ideEdit: ideEdit(),
          ideBuild: ideBuild({ state: 'hot', tags: [tag('12 s full rebuild', 'red')] }),
          ideVcs: ideVcs(),
          ideDbg: ideDbg(),
          appBin: appBin(695, 185, { sub: 'out of sync', w: 145, tags: [tag('2 stale targets', 'red')] }),
          ciBox: box(695, 345, 'CI / Shell', {
            icon: 'user',
            tone: 'slate',
            sub: 'headless runner',
            w: 145,
            tags: [tag('no GUI', 'red')],
          }),
        },
        {
          edBuild: link('ideEdit', 'ideBuild', { label: 'AST', fromSide: 'r', toSide: 'l' }),
          edVcs: link('ideEdit', 'ideVcs', { label: 'state', heads: 'both', fromSide: 'b', toSide: 't' }),
          buildDbg: link('ideBuild', 'ideDbg', { label: 'syms', fromSide: 'b', toSide: 't' }),
          buildApp: link('ideBuild', 'appBin', { label: 'stale', style: 'fail', fromSide: 'r', toSide: 'l' }),
          ciFail: link('ciBox', 'ideZone', { label: 'blocked', style: 'fail', fromSide: 'l', toSide: 'r', toShift: 95 }),
        },
        [
          { path: ['edBuild', 'buildApp'], kind: 'fail', rate: 0.8 },
          { path: ['ciFail'], kind: 'fail', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Open seam',
      chapter: 'solution',
      title: 'Break the IDE into specialist tools',
      body: [
        'Following the Rule of Composition, the team switches to a <span class="term">composable toolchain</span>: small specialist tools wired through plain files and shell commands.',
        'Any editor (<code>vi</code> or <code>Emacs</code> via <code>EDITOR</code>) edits source files, while <code>make</code> and <code>gcc</code> run identically for humans and CI. Vendor lock drops to 0%, and 2 tools are swappable.',
      ],
      changes: [
        '− PressStudio IDE (monolith): IDE Editor, IDE Builder, VCS Panel, IDE Debugger',
        '+ Editor (vi / Emacs), Source tree, and make + gcc',
        '~ CI / Shell unblocked to run Makefile',
        '~ Stale targets 2 → 0',
        '~ Vendor lock 100 → 0%',
        '~ Swappable tools 0 → 2',
      ],
      metrics: { rebuildS: 12, stale: 0, lockIn: 0, swaps: 2 },
      scene: scene(
        {
          editor: editor(112, 165, { w: 194 }),
          ciBox: box(112, 335, 'CI / Shell', { icon: 'user', tone: 'slate', sub: 'runs Makefile', w: 194 }),
          srcTree: srcTree(334, 250, { sub: 'C sources + defs.h', w: 168 }),
          builder: builder(532, 250, 'make + gcc', { sub: 'reads Makefile', w: 138 }),
          appBin: appBin(720, 250, { sub: 'ELF binary', w: 126 }),
        },
        {
          edToSrc: link('editor', 'srcTree', { label: 'edits', fromSide: 'r', toSide: 'l', toShift: -10 }),
          ciToBuild: link('ciBox', 'builder', { label: 'make', fromSide: 'r', toSide: 'b' }),
          srcToBuild: link('srcTree', 'builder', { label: 'reads', fromSide: 'r', toSide: 'l' }),
          buildToApp: link('builder', 'appBin', { label: 'builds', fromSide: 'r', toSide: 'l' }),
        },
        [
          { path: ['edToSrc', 'srcToBuild'], kind: 'line', rate: 0.9 },
          { path: ['ciToBuild'], kind: 'cmd', rate: 0.7 },
          { path: ['srcToBuild', 'buildToApp'], kind: 'bin', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Build DAG',
      chapter: 'technique',
      title: 'make models targets as a dependency graph',
      body: [
        'Instead of recompiling everything blindly, <code>make</code> reads a <code>Makefile</code> declaring a <span class="term">dependency graph</span>: a directed acyclic graph (DAG) mapping each target to its inputs.',
        'In our verified lab build, <code>a.o</code> depends on <code>a.c</code> and <code>defs.h</code>. Meanwhile, <code>b.o</code> depends only on <code>b.c</code>, <code>main.o</code> depends only on <code>main.c</code>, and <code>app</code> links all three objects.',
      ],
      callout: { kind: 'tip', text: 'Because each target lists only its real inputs, independent modules never wait on headers they do not include.' },
      changes: [
        '+ DAG nodes: defs.h, a.c, b.c, main.c → a.o, b.o, main.o → app',
        '+ Verified Makefile DAG panel',
        '− Editor (vi / Emacs), CI / Shell, Source tree, make + gcc, app binary replaced by DAG view',
      ],
      metrics: { rebuildS: 12, stale: 0, lockIn: 0, swaps: 2 },
      scene: scene(
        {
          defsH: defsH(),
          aC: aC(),
          bC: bC(),
          mainC: mainC(),
          aO: aO(),
          bO: bO(),
          mainO: mainO(),
          dagApp: dagApp(),
          dagPanel: panel(615, 115, 'Verified Makefile DAG', [
            '  app: a.o b.o main.o',
            '  a.o: a.c defs.h',
            '  b.o: b.c',
            '  main.o: main.c',
          ], { w: 256 }),
        },
        {
          hToA: link('defsH', 'aO', { fromSide: 'r', toSide: 'l', toShift: -10 }),
          acToA: link('aC', 'aO', { fromSide: 'r', toSide: 'l', toShift: 10 }),
          bcToB: link('bC', 'bO', { fromSide: 'r', toSide: 'l' }),
          mcToMain: link('mainC', 'mainO', { fromSide: 'r', toSide: 'l' }),
          aToApp: link('aO', 'dagApp', { fromSide: 'r', toSide: 'l', toShift: -14 }),
          bToApp: link('bO', 'dagApp', { fromSide: 'r', toSide: 'l' }),
          mToApp: link('mainO', 'dagApp', { fromSide: 'r', toSide: 'l', toShift: 14 }),
        },
        [
          { path: ['hToA', 'aToApp'], kind: 'bin', rate: 0.8 },
          { path: ['acToA', 'aToApp'], kind: 'line', rate: 0.7 },
          { path: ['bcToB', 'bToApp'], kind: 'bin', rate: 0.7 },
          { path: ['mcToMain', 'mToApp'], kind: 'bin', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Incremental',
      chapter: 'solution',
      title: 'Touch one header, skip unaffected modules',
      body: [
        'Running <code>touch defs.h</code> updates that header’s timestamp. <code>make</code> runs an <span class="term">incremental build</span>: it compares timestamps along the DAG and rebuilds only targets whose inputs are newer.',
        'In our verified lab run, <code>make</code> executes <code>gcc -c a.c</code> and <code>gcc -o app a.o b.o main.o</code>, skipping <code>b.o</code> and <code>main.o</code>. In Pressroom’s illustrative 20-module tree, skipping 90% of targets cuts rebuild time from 12 s to 2 s.',
      ],
      changes: ['~ defs.h touched: a.o and app rebuilt', '~ b.o and main.o skipped (fresh)', '~ Rebuild time 12 → 2 s'],
      metrics: { rebuildS: 2, stale: 0, lockIn: 0, swaps: 2 },
      scene: scene(
        {
          defsH: defsH({ tags: [tag('touched', 'amber')] }),
          aC: aC(),
          bC: bC({ state: 'dim' }),
          mainC: mainC({ state: 'dim' }),
          aO: aO({ tags: [tag('rebuilt', 'amber')] }),
          bO: bO({ state: 'dim', tags: [tag('skipped · fresh', 'green')] }),
          mainO: mainO({ state: 'dim', tags: [tag('skipped · fresh', 'green')] }),
          dagApp: dagApp({ tags: [tag('relinked', 'amber')] }),
          dagPanel: panel(615, 115, 'After: touch defs.h', [
            '> gcc -c a.c',
            '# b.o and main.o skipped',
            '> gcc -o app a.o b.o main.o',
            '+ 2 rebuilt · 2 skipped',
          ], { w: 256 }),
        },
        {
          hToA: link('defsH', 'aO', { label: 'newer', fromSide: 'r', toSide: 'l', toShift: -10 }),
          acToA: link('aC', 'aO', { fromSide: 'r', toSide: 'l', toShift: 10 }),
          bcToB: link('bC', 'bO', { style: 'off', fromSide: 'r', toSide: 'l' }),
          mcToMain: link('mainC', 'mainO', { style: 'off', fromSide: 'r', toSide: 'l' }),
          aToApp: link('aO', 'dagApp', { label: 'relink', fromSide: 'r', toSide: 'l', toShift: -14 }),
          bToApp: link('bO', 'dagApp', { style: 'off', fromSide: 'r', toSide: 'l' }),
          mToApp: link('mainO', 'dagApp', { style: 'off', fromSide: 'r', toSide: 'l', toShift: 14 }),
        },
        [
          { path: ['hToA', 'aToApp'], kind: 'bin', rate: 1.2 },
          { path: ['acToA', 'aToApp'], kind: 'line', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Diff & Git',
      chapter: 'technique',
      title: 'Version control composes via unified diffs',
      body: [
        'Instead of a private IDE history tab, Unix composes version control through plain text. <code>diff</code> emits a <span class="term">unified diff</span>: a line-oriented patch using <code>@@</code> hunk headers plus <code>-</code> and <code>+</code> lines with surrounding context.',
        '<code>patch</code> applies diffs across trees. <code>git</code> stores snapshots in a commit DAG but speaks the same unified-diff format (<code>git diff</code>, <code>git apply</code>, <code>git format-patch</code>), so patches flow between tools. Swappable tools grow to 3.',
      ],
      changes: [
        '+ Editor, Source tree, make (DAG), and app binary pipeline view',
        '+ diff / patch → git tracks source history',
        '+ Unified diff: defs.h panel',
        '− DAG nodes (defs.h, a.c, b.c, main.c, a.o, b.o, main.o, app) and After: touch defs.h panel',
        '~ Swappable tools 2 → 3',
      ],
      metrics: { rebuildS: 2, stale: 0, lockIn: 0, swaps: 3 },
      scene: scene(
        {
          editor: editor(),
          vcs: vcs(),
          srcTree: srcTree(),
          builder: builder(),
          appBin: appBin(),
          diffPanel: panel(400, 420, 'Unified diff: defs.h', [
            '--- a/defs.h',
            '+++ b/defs.h',
            '@@ -1 +1 @@',
            '-#define VER 1',
            '+#define VER 2',
          ], { w: 280 }),
        },
        {
          edToSrc: link('editor', 'srcTree', { label: 'edits', fromSide: 'r', toSide: 'l', toShift: -12 }),
          vcsToSrc: link('vcs', 'srcTree', { label: 'diff / patch', heads: 'both', fromSide: 'r', toSide: 'l', toShift: 12 }),
          srcToBuild: link('srcTree', 'builder', { label: 'DAG check', fromSide: 't', toSide: 'b' }),
          buildToApp: link('builder', 'appBin', { label: '2 s build', fromSide: 'r', toSide: 'l' }),
        },
        [
          { path: ['edToSrc', 'srcToBuild', 'buildToApp'], kind: 'line', rate: 0.9 },
          { path: ['vcsToSrc'], kind: 'line', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Debug & Prof',
      chapter: 'technique',
      title: 'Debuggers and profilers attach to the output',
      body: [
        'Runtime tools snap straight onto compiled artifacts without touching the editor. <code>gdb</code> reads DWARF symbols inside <code>app</code> (when built with <code>-g</code>), <code>strace</code> traces syscalls, and <code>perf</code> profiles hot loops.',
        'TAOUP Ch. 15 (p. 413) argues an editor like <code>Emacs</code> that drives <code>make</code>, the debugger, and version control gives IDE capabilities, “only better”. You avoid one vendor’s limits, and 5 specialist tools stay swappable.',
      ],
      callout: { kind: 'insight', text: 'Because every stage reads files or standard streams, you can upgrade your profiler or swap <code>vi</code> for <code>Emacs</code> without rewriting the rest.' },
      changes: ['+ gdb / strace attached to app binary', '+ perf profiler samples hot spots', '− Unified diff: defs.h panel', '~ Swappable tools 3 → 5'],
      metrics: { rebuildS: 2, stale: 0, lockIn: 0, swaps: 5 },
      scene: scene(
        {
          editor: editor(),
          vcs: vcs(),
          srcTree: srcTree(),
          builder: builder(),
          appBin: appBin(),
          dbg: dbg(),
          prof: prof(),
        },
        {
          edToSrc: link('editor', 'srcTree', { label: 'edits', fromSide: 'r', toSide: 'l', toShift: -12 }),
          vcsToSrc: link('vcs', 'srcTree', { label: 'git diff', heads: 'both', fromSide: 'r', toSide: 'l', toShift: 12 }),
          srcToBuild: link('srcTree', 'builder', { label: 'DAG check', fromSide: 't', toSide: 'b' }),
          buildToApp: link('builder', 'appBin', { label: '2 s build', fromSide: 'r', toSide: 'l' }),
          appToDbg: link('appBin', 'dbg', { label: 'symbols', fromSide: 't', toSide: 'b' }),
          appToProf: link('appBin', 'prof', { label: 'samples', fromSide: 'b', toSide: 't' }),
        },
        [
          { path: ['edToSrc', 'srcToBuild', 'buildToApp'], kind: 'line', rate: 0.9 },
          { path: ['vcsToSrc'], kind: 'line', rate: 0.6 },
          { path: ['appToDbg'], kind: 'diag', rate: 0.8 },
          { path: ['appToProf'], kind: 'diag', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'mtime trap',
      chapter: 'tradeoff',
      title: 'Timestamp DAGs miss flags and clock skew',
      body: [
        'Classic <code>make</code> checks only file modification times (<code>mtime</code>). Changing <code>CFLAGS</code> from <code>-O0</code> to <code>-O2</code> touches no source file, so <code>make</code> skips unchanged <code>b.o</code> and <code>main.o</code> and links mismatched objects on the next edit.',
        'Clock skew on shared storage can likewise make <code>defs.h</code> look older than <code>a.o</code>, leaving 2 stale targets. Textual DAGs also leave cross-file symbol navigation to external tools.',
      ],
      callout: { kind: 'warn', text: 'Timestamps approximate “did inputs change?”: they ignore compiler flags, environment variables, and clock drift.' },
      changes: ['+ Where mtime DAGs break panel', '~ make misses CFLAGS and clock skew', '~ Stale targets 0 → 2'],
      metrics: { rebuildS: 2, stale: { v: 2, tone: 'bad' }, lockIn: 0, swaps: 5 },
      scene: scene(
        {
          editor: editor(),
          vcs: vcs(),
          srcTree: srcTree(),
          builder: builder(415, 160, 'make (DAG)', { tags: [tag('mtime blind to flags', 'red')] }),
          appBin: appBin(685, 160, { tags: [tag('2 stale targets', 'red')] }),
          dbg: dbg(),
          prof: prof(),
          trapPanel: panel(415, 420, 'Where mtime DAGs break', [
            '! CFLAGS -O0 → -O2 ignored',
            '! NFS clock skew skips defs.h',
            '! no live symbol index in make',
          ], { w: 340 }),
        },
        {
          edToSrc: link('editor', 'srcTree', { label: 'edits', fromSide: 'r', toSide: 'l', toShift: -12 }),
          vcsToSrc: link('vcs', 'srcTree', { label: 'git diff', heads: 'both', fromSide: 'r', toSide: 'l', toShift: 12 }),
          srcToBuild: link('srcTree', 'builder', { label: 'skewed mtime', style: 'fail', fromSide: 't', toSide: 'b' }),
          buildToApp: link('builder', 'appBin', { label: 'skipped!', style: 'fail', fromSide: 'r', toSide: 'l' }),
          appToDbg: link('appBin', 'dbg', { label: 'symbols', fromSide: 't', toSide: 'b' }),
          appToProf: link('appBin', 'prof', { label: 'samples', fromSide: 'b', toSide: 't', labelAt: 0.68 }),
        },
        [
          { path: ['srcToBuild', 'buildToApp'], kind: 'fail', rate: 0.9 },
          { path: ['edToSrc'], kind: 'line', rate: 0.6 },
        ],
      ),
    },
    {
      short: '2026 bridge',
      chapter: 'insight',
      title: 'Modern caches and LSP keep the DAG idea',
      body: [
        'Modern 2026 build systems carry forward the same dependency graph. <code>Ninja</code> hashes build command lines, while <code>Bazel</code> hashes file bytes, flags, and tool versions to restore 0 stale targets and 1 s cached rebuilds.',
        'For editing, the Language Server Protocol (<code>LSP</code>) serves symbol lookups and diagnostics over JSON-RPC. Any editor like <code>vi</code> or <code>Emacs</code> gains IDE intelligence without lock-in.',
      ],
      changes: ['+ LSP server wires Editor to source symbols', '+ 2026 Composable Toolchain panel', '~ make (DAG) → Ninja / Bazel content-hashed DAG', '− Where mtime DAGs break panel', '~ Rebuild time 2 → 1 s', '~ Stale targets 2 → 0'],
      metrics: { rebuildS: 1, stale: 0, lockIn: 0, swaps: 5 },
      scene: modernScene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Composable tools beat closed IDEs',
      body: [
        '<ul class="takeaways"><li>Closed IDEs lock tools behind private state, blocking CI and custom rules.</li><li>A <b>composable toolchain</b> wires specialist editors, builders, VCS, debuggers, and profilers through files.</li><li><code>make</code> models targets as a <b>dependency graph</b>, skipping <code>b.o</code> and <code>main.o</code> when <code>defs.h</code> changes.</li><li><code>diff</code>, <code>patch</code>, and <code>git</code> share <b>unified diffs</b>, while <code>gdb</code>, <code>strace</code>, and <code>perf</code> inspect binaries directly.</li><li><code>Ninja</code>/<code>Bazel</code> hash caches and <code>LSP</code> preserve Unix composability while fixing <code>mtime</code> gaps.</li></ul>',
      ],
      callout: { kind: 'next', text: 'Next up: <b>Portability, Open Standards &amp; Reuse Boundaries</b>. How open specs, feature probes, and license boundaries keep toolchains portable across OSes.' },
      metrics: { rebuildS: 1, stale: 0, lockIn: 0, swaps: 5 },
      scene: modernScene,
    },
  ],
};
