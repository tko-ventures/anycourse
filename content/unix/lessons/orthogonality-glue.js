import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// The Pressroom cast: draft Markdown on the left, export pipeline in the center,
// rendered outputs on the right. Every step mutates these same core characters.
const draft = (o = {}) => box(78, 195, 'draft.md', { icon: 'file', tone: 'blue', sub: 'Markdown', ...o });
const outputs = (o = {}) => box(705, 195, 'Outputs', { icon: 'layers', tone: 'violet', sub: 'HTML / PDF / EPUB', ...o });

// Steps 1–2: single exporter box.
const exporter = (o = {}) => box(395, 195, 'press-export', { icon: 'gear', tone: 'teal', sub: '3 cmds · fits in head', ...o });

// Step 3: tangled flags leaking through shared global state.
const expZone = (o = {}) => zone(395, 195, 380, 230, 'press-export', { tone: 'amber', sub: 'shared globals', ...o });
const tangledFlags = (o = {}) => box(285, 190, '18 flags', { icon: 'code', tone: 'amber', sub: 'special cases', ...o });
const globalState = (o = {}) => box(495, 190, 'Global state', { icon: 'table', tone: 'red', state: 'hot', tags: [tag('4 leaks', 'red')], ...o });

// Step 4: three orthogonal axes feeding press-export.
const orthoZone = (o = {}) => zone(395, 215, 405, 300, 'press-export', { tone: 'blue', sub: '3 orthogonal axes', ...o });
const axFormat = (o = {}) => box(285, 125, 'Format', { icon: 'filter', tone: 'green', sub: 'html · pdf · epub', ...o });
const axMode = (o = {}) => box(285, 215, 'Mode', { icon: 'filter', tone: 'green', sub: 'draft/review/final', ...o });
const axTarget = (o = {}) => box(285, 305, 'Target', { icon: 'filter', tone: 'green', sub: 'screen/print/book', ...o });
const orthoCore = (o = {}) => box(515, 215, 'press-core', { icon: 'gear', tone: 'teal', sub: '27 valid modes', ...o });

// Step 5: deep 5-level OOP hierarchy.
const oopZone = (o = {}) => zone(385, 195, 390, 230, 'OOP hierarchy (5 levels)', { tone: 'amber', sub: 'deep inheritance', ...o });
const oopBase = (o = {}) => box(270, 190, 'Base → Doc', { icon: 'layers', tone: 'amber', sub: 'levels 1–2', ...o });
const oopLeaf = (o = {}) => box(490, 190, 'Rich → Print', { icon: 'layers', tone: 'red', state: 'hot', sub: 'levels 3–5', tags: [tag('3 leaks', 'red')], ...o });

// Steps 6–10: strong single center + thin glue + isolated plugin seam.
const glue = (o = {}) => box(270, 195, 'thin glue', { icon: 'split', tone: 'blue', sub: '1-layer adapter', ...o });
const core = (o = {}) => box(480, 195, 'press-core', { icon: 'gear', tone: 'teal', sub: 'strong center', ...o });
const flatAxes = (o = {}) => box(480, 65, '3 × 3 × 3 axes', { icon: 'filter', tone: 'green', sub: 'format · mode · target', ...o });

const pluginZone = (o = {}) => zone(515, 375, 440, 155, 'press-plugins', { tone: 'violet', sub: 'GIMP-style seam', ...o });
const pWater = (o = {}) => box(365, 382, 'Watermark', { icon: 'filter', tone: 'green', sub: 'plugin', ...o });
const pChart = (o = {}) => box(515, 382, 'Chart', { icon: 'chart', tone: 'violet', sub: 'plugin', ...o });
const pCode = (o = {}) => box(665, 382, 'Syntax', { icon: 'code', tone: 'teal', sub: 'plugin', ...o });

const centerLinks = (o = {}) => ({
  inGlue: link('draft', 'glue', { label: 'stream', ...o.inGlue }),
  glueCore: link('glue', 'core', { label: 'cmd', ...o.glueCore }),
  axesCore: link('flatAxes', 'core', { label: 'flags', labelAt: 0.28, fromSide: 'b', toSide: 't', ...o.axesCore }),
  outCore: link('core', 'outputs', { label: 'render', ...o.outCore }),
});

const pluginLinks = (o = {}) => ({
  toWater: link('core', 'pWater', { fromSide: 'b', toSide: 't', fromShift: -24, ...o.toWater }),
  toChart: link('core', 'pChart', { fromSide: 'b', toSide: 't', ...o.toChart }),
  toCode: link('core', 'pCode', { fromSide: 'b', toSide: 't', fromShift: 24, ...o.toCode }),
});

const isolatedPluginScene = scene(
  {
    draft: draft(),
    glue: glue(),
    flatAxes: flatAxes(),
    core: core({ sub: '0 leaks · center' }),
    outputs: outputs(),
    pluginZone: pluginZone({ tone: 'green', dashed: true, sub: 'isolated procs · pipe' }),
    pWater: pWater({ sub: 'proc 1' }),
    pChart: pChart({ sub: 'crash isolated' }),
    pCode: pCode({ sub: 'proc 3' }),
    seamCost: panel(140, 375, 'Thin glue seam cost', [
      '+ serialize args across pipe',
      '+ plugin crash stays in proc',
      '~ small boundary boilerplate',
    ], { w: 220 }),
  },
  { ...centerLinks(), ...pluginLinks() },
  [
    { path: ['inGlue'], kind: 'line', rate: 0.9 },
    { path: ['glueCore', 'outCore'], kind: 'cmd', rate: 0.9 },
    { path: ['axesCore'], kind: 'cmd', rate: 0.6 },
    { path: ['toWater'], kind: 'cmd', bounce: true, back: 'line', rate: 0.7 },
    { path: ['toChart'], kind: 'cmd', bounce: true, back: 'line', rate: 0.7 },
    { path: ['toCode'], kind: 'cmd', bounce: true, back: 'line', rate: 0.7 },
  ],
);

export default {
  id: 'orthogonality-glue',
  title: 'Compactness, Orthogonality & Thin Glue',
  summary: 'Why compact, orthogonal tools wired with thin glue and plugins outlast tangled flags and deep OOP.',
  minutes: 10,
  level: 'intermediate',
  metrics: [
    { key: 'cmds', label: 'Commands', better: 'lower' },
    { key: 'caps', label: 'Capabilities', better: 'higher' },
    { key: 'leaks', label: 'Side-effect bugs', better: 'lower' },
    { key: 'layers', label: 'Glue depth', better: 'lower' },
  ],
  legend: ['line', 'cmd', 'diag', 'fail'],
  goals: [
    { text: 'Why compactness means fitting in one’s head, not merely small code', step: 1 },
    { text: 'How orthogonal primitives multiply power without side-effect bugs', step: 4 },
    { text: 'Why thin glue and a strong single center beat deep OOP trees', step: 6 },
    { text: 'How isolated GIMP-style plugins extend a core at a modest seam cost', step: 9 },
  ],
  quiz: [
    {
      q: '<code>press-export</code> grows to 18 special flags like <code>--pdf-draft-fast</code>, yet the binary stays small. Why has it lost compactness?',
      options: [
        'Authors can no longer hold all special cases in working memory without a manual',
        'Compiled binaries over 100 KB violate the Rule of Modularity on Unix systems',
        'Compactness requires every command-line flag to use a single letter like -p',
      ],
      answer: 0,
      why: 'TAOUP defines compactness as fitting inside a human head without constant manual lookup. Small code packed with arbitrary special cases is small, not compact.',
    },
    {
      q: 'Passing <code>--html-dark-safe</code> silently changes the global DPI used by the next PDF export. What design rule did this violate?',
      options: [
        'Rule of Parsimony: never write more than one command-line exporter binary',
        'Orthogonality: changing one operation secretly alters an unrelated setting',
        'SPOT Rule: HTML and PDF formats should share one compiled binary layout',
      ],
      answer: 1,
      why: 'Orthogonal operations act independently with zero hidden side effects. When one flag mutates shared global state, unrelated commands break.',
    },
    {
      q: 'Adding one output filter forces edits across five inherited classes in <code>press-export</code>. How does Unix solve this?',
      options: [
        'Add a sixth abstract base class to isolate formatting flags from target state',
        'Merge all filters directly into one global loop inside the document parser',
        'Build one formal model (strong single center) wired through thin glue',
      ],
      answer: 2,
      why: 'Too many OO layers destroy transparency and spread changes across subclasses. Grounding <code>press-core</code> in one formal document model (a strong single center, p. 116) wired via thin glue keeps changes local.',
    },
    {
      q: 'An isolated <code>press-plugins</code> boundary runs plugins over a pipe instead of sharing core structs in RAM. What do you pay for that safety?',
      options: [
        'Plugins can no longer read any document text unless linked into the core binary',
        'You lose orthogonality between format, mode, and target flags on the CLI',
        'The strong single center must convert into a five-level class hierarchy',
        'Every call pays modest serialization and boundary boilerplate at the seam',
      ],
      answer: 3,
      why: 'Process-isolated plugins keep crashes out of the core, like in GIMP. The trade-off is explicit message marshaling and small contract boilerplate at the glue seam.',
    },
  ],
  steps: [
    {
      short: 'Clean start',
      chapter: 'setup',
      title: 'One small exporter fits in your head',
      body: [
        'Pressroom launches <code>press-export</code> to turn <code>draft.md</code> into HTML or PDF. With 3 clear commands, any author holds the whole tool in working memory without checking a manual.',
        'That quality is <span class="term">compactness</span> (TAOUP Ch. 4, pp. 111–113): a design fits inside one’s head without constant lookup. Those 3 commands produce 4 clean outputs with 0 side-effect bugs and 1 thin layer.',
      ],
      metrics: { cmds: 3, caps: 4, leaks: 0, layers: 1 },
      scene: scene(
        {
          draft: draft(),
          exporter: exporter(),
          outputs: outputs({ sub: 'HTML / PDF' }),
          info: panel(395, 360, 'press-export v1 commands', [
            '+ --to    html | pdf',
            '+ --mode  draft | final',
            '+ --out   path',
            '# 3 cmds -> 4 outputs, fits in head',
          ], { w: 340 }),
        },
        {
          inExp: link('draft', 'exporter', { label: 'stdin' }),
          outExp: link('exporter', 'outputs', { label: 'render' }),
        },
        [{ path: ['inExp', 'outExp'], kind: 'line', rate: 1 }],
      ),
    },
    {
      short: 'Flag sprawl',
      chapter: 'problem',
      title: 'Eighteen special flags break compactness',
      body: [
        'Six months later, each feature request adds a bespoke compound flag: <code>--pdf-draft-fast</code>, <code>--html-dark-safe</code>, <code>--pdf-print-bleed</code>, and 15 others. Commands jump from 3 to 18, yet they only yield 18 fixed modes.',
        'Nobody remembers which flag drops images or alters margins, so engineers keep the manual open constantly. Even though the binary is still small, compactness is gone.',
      ],
      callout: { kind: 'warn', text: 'Small code is not the same as compact design. A tool with 18 arbitrary special cases exceeds working memory.' },
      changes: ['+ 15 compound flags added', '~ Commands 3 → 18', '~ Capabilities 4 → 18'],
      metrics: { cmds: { v: 18, tone: 'bad' }, caps: 18, leaks: 0, layers: 1 },
      scene: scene(
        {
          draft: draft(),
          exporter: exporter({ state: 'hot', load: 0.78, sub: 'manual required', tags: [tag('18 flags', 'amber')] }),
          outputs: outputs({ sub: '18 rigid modes' }),
          info: panel(395, 365, 'Tangled compound flags', [
            '! --pdf-draft-fast',
            '! --html-dark-safe',
            '! --pdf-print-bleed',
            '# + 15 more one-off flags',
          ], { w: 340 }),
        },
        {
          inExp: link('draft', 'exporter', { label: 'stdin' }),
          outExp: link('exporter', 'outputs', { label: '18 modes', tone: 'amber' }),
        },
        [{ path: ['inExp', 'outExp'], kind: 'cmd', rate: 1.2 }],
      ),
    },
    {
      short: 'Side effects',
      chapter: 'problem',
      title: 'Hidden global state leaks between flags',
      body: [
        'Worse, those flags are not independent. Passing <code>--html-dark-safe</code> flips a shared global DPI variable to 72, breaking the next PDF export in the batch. Passing <code>--pdf-draft-fast</code> leaves color profiles off.',
        'Overlapping options and shared globals cause 4 side-effect bugs. Changing one setting silently corrupts unrelated output rules.',
      ],
      callout: { kind: 'warn', text: 'When one operation secretly alters an unrelated setting, every flag combination becomes a hidden trap.' },
      changes: ['− Single press-export box', '+ Shared global state inside press-export', '~ Side-effect bugs 0 → 4', '~ Output stream corrupted'],
      metrics: { cmds: { v: 18, tone: 'bad' }, caps: 18, leaks: { v: 4, tone: 'bad' }, layers: 1 },
      scene: scene(
        {
          draft: draft(),
          expZone: expZone(),
          tangledFlags: tangledFlags(),
          globalState: globalState(),
          outputs: outputs({ state: 'down', sub: 'bad DPI/color' }),
          info: panel(395, 385, 'Hidden flag side effects', [
            '! --html-dark-safe -> global dpi=72',
            '! --pdf-draft-fast -> icc=off',
            '# 4 cross-flag state leaks',
          ], { w: 350 }),
        },
        {
          inExp: link('draft', 'tangledFlags', { label: 'stdin' }),
          flagGlobal: link('tangledFlags', 'globalState', { label: 'mutates', tone: 'red' }),
          outExp: link('globalState', 'outputs', { style: 'fail' }),
        },
        [
          { path: ['inExp', 'flagGlobal'], kind: 'diag', rate: 1.1 },
          { path: ['outExp'], kind: 'fail', rate: 1.1 },
        ],
      ),
    },
    {
      short: 'Orthogonal',
      chapter: 'solution',
      title: 'Factor into three orthogonal axes',
      body: [
        'Pressroom replaces the 18 tangled flags with <span class="term">orthogonality</span> (TAOUP Ch. 4, pp. 113–115): each operation does one job with zero hidden side effects on the others.',
        'We factor <code>press-export</code> into 3 independent axes with 3 values each: format, mode, and target. Nine primitives (<code>3 + 3 + 3</code>) yield <code>27</code> capabilities (<code>3 × 3 × 3</code>), with 0 side-effect bugs.',
      ],
      callout: { kind: 'insight', text: 'Orthogonal primitives multiply power cleanly: 9 independent choices yield 27 valid modes (3 × 3 × 3) without special cases.' },
      changes: ['− Shared global state and 18 flags in press-export', '+ 3 orthogonal axes (press-export: Format × Mode × Target)', '~ Commands 18 → 9', '~ Capabilities 18 → 27', '~ Side-effect bugs 4 → 0'],
      metrics: { cmds: 9, caps: 27, leaks: 0, layers: 1 },
      scene: scene(
        {
          draft: draft({ y: 215 }),
          orthoZone: orthoZone(),
          axFormat: axFormat(),
          axMode: axMode(),
          axTarget: axTarget(),
          orthoCore: orthoCore(),
          outputs: outputs({ y: 215, sub: '27 clean modes' }),
          info: panel(395, 430, 'Orthogonal math', [
            '+ 3 formats × 3 modes × 3 targets',
            '+ 9 primitives -> 27 capabilities',
            '# zero shared globals',
          ], { w: 340 }),
        },
        {
          toFmt: link('draft', 'axFormat', { fromSide: 'r', toSide: 'l' }),
          toMod: link('draft', 'axMode', { fromSide: 'r', toSide: 'l' }),
          toTgt: link('draft', 'axTarget', { fromSide: 'r', toSide: 'l' }),
          fmtCore: link('axFormat', 'orthoCore', { fromSide: 'r', toSide: 'l', toShift: -12 }),
          modCore: link('axMode', 'orthoCore', { fromSide: 'r', toSide: 'l' }),
          tgtCore: link('axTarget', 'orthoCore', { fromSide: 'r', toSide: 'l', toShift: 12 }),
          outCore: link('orthoCore', 'outputs', { label: 'render' }),
        },
        [
          { path: ['toFmt', 'fmtCore', 'outCore'], kind: 'cmd', rate: 0.8 },
          { path: ['toMod', 'modCore', 'outCore'], kind: 'line', rate: 0.8 },
          { path: ['toTgt', 'tgtCore', 'outCore'], kind: 'cmd', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Deep OOP',
      chapter: 'problem',
      title: 'A 5-level OOP hierarchy recreates thick glue',
      body: [
        'Partners soon ask for custom watermarks and charts. A team reaches for object-oriented inheritance: <code>BaseNode → DocNode → RichDoc → StyledDoc → PrintDoc</code>.',
        'Adding one filter forces edits across 5 coupled layers. Subclasses reach into parent internals, bringing 3 side-effect bugs back and burying the exporter under thick abstraction.',
      ],
      callout: { kind: 'warn', text: 'TAOUP Ch. 4 (pp. 126–128) warns that OO makes thick glue too easy. Too many layers destroy transparency, and a pile of abstract subclasses signals thick glue.' },
      changes: ['− Orthogonal press-export (Format, Mode, Target, press-core)', '+ 5-level OOP hierarchy added', '~ Glue depth 1 → 5 layers', '~ Side-effect bugs 0 → 3'],
      metrics: { cmds: 9, caps: 27, leaks: { v: 3, tone: 'bad' }, layers: { v: 5, tone: 'bad' } },
      scene: scene(
        {
          draft: draft(),
          oopZone: oopZone(),
          oopBase: oopBase(),
          oopLeaf: oopLeaf(),
          outputs: outputs({ state: 'down', sub: 'brittle code' }),
          info: panel(395, 385, '5-level inheritance stack', [
            '  L1 BaseNode -> L2 DocNode',
            '  L3 RichDoc  -> L4 StyledDoc',
            '! L5 PrintDoc (3 parent state leaks)',
          ], { w: 360 }),
        },
        {
          inOop: link('draft', 'oopBase', { label: 'inherit' }),
          midOop: link('oopBase', 'oopLeaf', { label: '5 layers', tone: 'amber' }),
          outOop: link('oopLeaf', 'outputs', { style: 'fail' }),
        },
        [
          { path: ['inOop', 'midOop'], kind: 'diag', rate: 1 },
          { path: ['outOop'], kind: 'fail', rate: 1 },
        ],
      ),
    },
    {
      short: 'Single center',
      chapter: 'solution',
      title: 'Build a strong single center with thin glue',
      body: [
        'Pressroom replaces the 5-level tree with a thin <span class="term">glue layer</span> (TAOUP Ch. 4, pp. 121–124): a minimal adapter wiring independent modules without thick wrappers.',
        '<code>press-core</code> is built around one formal model (the document tree), so it avoids special cases. That matches TAOUP’s “strong single center” (p. 116, like <code>diff</code>’s sequence-comparison algorithm). Thin glue wires it to the 3 axes, dropping glue depth to 1 and side-effect bugs to 0.',
      ],
      callout: { kind: 'insight', text: 'TAOUP p. 116 defines a <b>strong single center</b> as one core algorithm built on a clear formal model, paired here with thin, transparent glue.' },
      changes: ['− 5-level OOP hierarchy (Base → Doc, Rich → Print)', '+ Strong single center (press-core) + 3 × 3 × 3 axes', '+ 1-layer thin glue seam', '~ Glue depth 5 → 1', '~ Side-effect bugs 3 → 0'],
      metrics: { cmds: 9, caps: 27, leaks: 0, layers: 1 },
      scene: scene(
        {
          draft: draft(),
          glue: glue(),
          flatAxes: flatAxes(),
          core: core({ tags: [tag('0 leaks', 'green')] }),
          outputs: outputs(),
          info: panel(480, 365, 'Strong center + thin glue', [
            '+ 1 formal document tree model',
            '+ 1 thin glue adapter (shell / C)',
            '+ 0 deep subclass trees',
          ], { w: 340 }),
        },
        centerLinks(),
        [
          { path: ['inGlue'], kind: 'line', rate: 0.9 },
          { path: ['glueCore', 'outCore'], kind: 'cmd', rate: 0.9 },
          { path: ['axesCore'], kind: 'cmd', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Plugin seam',
      chapter: 'technique',
      title: 'Add a GIMP-style plugin boundary',
      body: [
        'To add watermarks, charts, and syntax rules without bloating <code>press-core</code>, Pressroom exposes a <span class="term">plugin</span> seam: an independent extension attached to a narrow core contract.',
        'Like GIMP’s plugin architecture (TAOUP Ch. 4, pp. 125–126), 3 plugins speak a stable boundary contract instead of inheriting core classes. TAOUP’s point: GIMP’s core is a documented library (<code>libgimp</code>) that plugins call back into. Capabilities rise from 27 to 36 at glue depth 2.',
      ],
      callout: { kind: 'tip', text: 'GIMP stays compact by exposing its core as a documented library (<code>libgimp</code>) while hundreds of effects live outside behind a stable plugin interface.' },
      changes: ['− Strong center summary panel', '+ press-plugins seam attached to press-core', '+ 3 plugins (Watermark, Chart, Syntax)', '~ Capabilities 27 → 36', '~ Glue depth 1 → 2'],
      metrics: { cmds: 9, caps: 36, leaks: 0, layers: 2 },
      scene: scene(
        {
          draft: draft(),
          glue: glue(),
          flatAxes: flatAxes(),
          core: core(),
          outputs: outputs(),
          pluginZone: pluginZone(),
          pWater: pWater(),
          pChart: pChart(),
          pCode: pCode(),
        },
        { ...centerLinks(), ...pluginLinks() },
        [
          { path: ['inGlue'], kind: 'line', rate: 0.9 },
          { path: ['glueCore', 'outCore'], kind: 'cmd', rate: 0.9 },
          { path: ['axesCore'], kind: 'cmd', rate: 0.6 },
          { path: ['toWater'], kind: 'cmd', bounce: true, back: 'line', rate: 0.6 },
          { path: ['toChart'], kind: 'cmd', bounce: true, back: 'line', rate: 0.6 },
          { path: ['toCode'], kind: 'cmd', bounce: true, back: 'line', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'Plugin leak',
      chapter: 'problem',
      title: 'When plugins share core memory, crashes spread',
      body: [
        'The first loader runs plugins inside <code>press-core</code>’s own address space with direct struct pointers. A buffer bug in the chart plugin overwrites the core document tree, bringing back 2 side-effect bugs.',
        'Even behind a plugin seam, shared mutable memory breaks orthogonality: one broken extension still corrupts the center and every output.',
      ],
      callout: { kind: 'warn', text: 'A plugin boundary is only as safe as its isolation. Shared mutable pointers turn extension bugs into core crashes.' },
      changes: ['~ Chart plugin writes into shared core RAM', '~ Side-effect bugs 0 → 2', '~ Outputs fail on corrupted tree'],
      metrics: { cmds: 9, caps: 36, leaks: { v: 2, tone: 'bad' }, layers: 2 },
      scene: scene(
        {
          draft: draft(),
          glue: glue(),
          flatAxes: flatAxes(),
          core: core({ state: 'hot', sub: 'shared RAM hit' }),
          outputs: outputs({ state: 'down', sub: 'tree corrupted' }),
          pluginZone: pluginZone({ tone: 'amber', sub: 'in-process · shared RAM' }),
          pWater: pWater(),
          pChart: pChart({ tone: 'red', state: 'hot', tags: [tag('buffer bug', 'red')] }),
          pCode: pCode(),
        },
        {
          ...centerLinks({ outCore: { style: 'fail' } }),
          ...pluginLinks({ toChart: { style: 'fail', label: 'overwrites', labelAt: 0.32 } }),
        },
        [
          { path: ['inGlue'], kind: 'line', rate: 0.8 },
          { path: ['glueCore'], kind: 'cmd', rate: 0.8 },
          { path: ['-toChart'], kind: 'fail', rate: 1.2 },
          { path: ['outCore'], kind: 'fail', rate: 1 },
        ],
      ),
    },
    {
      short: 'Thin wire',
      chapter: 'tradeoff',
      title: 'Isolate plugins behind a thin wire, at a cost',
      body: [
        'Moving plugins into separate processes over pipes restores 0 side-effect bugs, matching real-world GIMP. A crashing chart plugin dies alone without touching <code>press-core</code>. Note that TAOUP’s 2003 text describes dynamically loaded plugins, while real GIMP isolates each plugin as a separate process.',
        'The trade-off is real: every thin glue seam requires explicit serialization and boundary boilerplate instead of raw pointers. Pressroom pays a modest marshaling tax at the edge to keep the center clean.',
      ],
      callout: { kind: 'insight', text: 'Thin glue trades shared-memory shortcuts for crisp, testable contracts. Pay small serialization cost at the edge to protect the center.' },
      changes: ['+ Process boundary isolates press-plugins', '+ Seam contract panel added', '~ Outputs restored over isolated plugin pipes', '~ Side-effect bugs 2 → 0'],
      metrics: { cmds: 9, caps: 36, leaks: 0, layers: 2 },
      scene: isolatedPluginScene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Compactness, orthogonality, and thin glue',
      body: [
        `<ul class="takeaways">
          <li><b>Compactness</b> means a design fits inside one’s head without constant manual lookup, not merely fewer lines of code.</li>
          <li><b>Orthogonality</b> keeps operations independent with zero hidden side effects, letting 9 primitives multiply into 27 combinations.</li>
          <li>A <b>strong single center</b> grounds the core in one formal model without special cases, wired by a <b>thin glue layer</b> instead of deep abstraction stacks.</li>
          <li><b>GIMP-style plugins</b> extend capabilities cleanly across a narrow, process-isolated contract rather than 5-level OOP inheritance.</li>
          <li>Thin glue carries a modest cost: explicit data serialization and boundary boilerplate replace fragile shared memory.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Essential, Optional &amp; Accidental Complexity</b>. How to tell unavoidable domain difficulty apart from self-inflicted bloat.' },
      metrics: { cmds: 9, caps: 36, leaks: 0, layers: 2 },
      scene: isolatedPluginScene,
    },
  ],
};
