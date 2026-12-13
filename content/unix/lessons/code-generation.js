import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// The Pressroom cast: Maintainer or canonical spec on the left, generator/make
// in the middle, four target artifacts on the right, and an audit panel below.
const author = (o = {}) => box(82, 175, 'Maintainer', { icon: 'user', tone: 'slate', ...o });
const spec = (o = {}) => box(82, 185, 'schema.spec', { icon: 'table', tone: 'violet', ...o });
const gen = (o = {}) => box(295, 185, 'gen-press', { icon: 'gear', tone: 'teal', ...o });
const makeBox = (o = {}) => box(295, 66, 'make', { icon: 'split', tone: 'blue', sub: 'build DAG', ...o });

const genZone = (o = {}) => zone(665, 244, 236, 444, 'Generated', {
  tone: 'teal',
  sub: 'read-only',
  ...o,
});

const cParse = (o = {}) => box(670, 92, 'parser.c', { icon: 'code', tone: 'teal', ...o });
const pyVal = (o = {}) => box(670, 192, 'valid.py', { icon: 'filter', tone: 'green', ...o });
const cliHelp = (o = {}) => box(670, 292, 'help.txt', { icon: 'file', tone: 'blue', ...o });
const htmlDoc = (o = {}) => box(670, 392, 'docs.html', { icon: 'globe', tone: 'violet', ...o });

const targetNodes = (o = {}) => ({
  cParse: cParse(o.cParse),
  pyVal: pyVal(o.pyVal),
  cliHelp: cliHelp(o.cliHelp),
  htmlDoc: htmlDoc(o.htmlDoc),
});

const genLinks = (o = {}) => ({
  lSpec: link('spec', 'gen', { label: 'read', ...o.lSpec }),
  lC: link('gen', 'cParse', { mid: 0.56, ...o.lC }),
  lPy: link('gen', 'pyVal', { mid: 0.56, ...o.lPy }),
  lHelp: link('gen', 'cliHelp', { mid: 0.56, ...o.lHelp }),
  lHtml: link('gen', 'htmlDoc', { mid: 0.56, ...o.lHtml }),
});

const steadyScene = scene(
  {
    make: makeBox({ sub: 'CI + build DAG' }),
    spec: spec({ y: 205, sub: '18 LOC · SPOT' }),
    gen: gen({ y: 205, sub: '58 LOC · simple', tags: [tag('readable', 'green')] }),
    genZone: genZone(),
    ...targetNodes({
      cParse: { sub: 'generated · C' },
      pyVal: { sub: 'generated · Py' },
      cliHelp: { sub: 'generated · CLI' },
      htmlDoc: { sub: 'generated · HTML' },
    }),
    audit: panel(255, 385, 'Clean generation checklist', [
      '+ 18 LOC spec + 58 LOC generator',
      '+ CI blocks manual output edits',
      '+ generator stays simple to read',
      '# 210 ms full · 95 ms make (illus.)',
    ]),
  },
  {
    lMake: link('make', 'gen', { label: 'run', fromSide: 'b', toSide: 't' }),
    ...genLinks(),
  },
  [
    { path: ['lMake'], kind: 'cmd', rate: 0.6 },
    { path: ['lSpec', 'lC'], kind: 'line', rate: 0.9 },
    { path: ['lSpec', 'lPy'], kind: 'line', rate: 0.9 },
    { path: ['lSpec', 'lHelp'], kind: 'line', rate: 0.9 },
    { path: ['lSpec', 'lHtml'], kind: 'line', rate: 0.9 },
  ],
);

export default {
  id: 'code-generation',
  title: 'Code Generation & Single Source of Truth',
  summary: 'Generate repetitive code, tables, and docs from one canonical spec instead of syncing copies by hand.',
  minutes: 10,
  level: 'intermediate',
  metrics: [
    { key: 'drift', label: 'Drift bugs', better: 'lower' },
    { key: 'handLoc', label: 'Hand-written', unit: 'LOC', better: 'lower' },
    { key: 'sources', label: 'Truth files', better: 'lower' },
    { key: 'buildMs', label: 'Build time', unit: 'ms' },
  ],
  legend: ['line', 'cmd', 'diag', 'fail'],
  goals: [
    { text: 'Why schema edits across copies cause drift bugs', step: 2 },
    { text: 'How a canonical spec and code generator enforce SPOT', step: 3 },
    { text: 'How ascii generates C headers from plain data files with sed', step: 4 },
    { text: 'How table generation compiles compact data into HTML', step: 5 },
    { text: 'How Glade, lex, and yacc fit into Unix build generation', step: 6 },
    { text: 'Why generated code stays unedited and generators stay readable', step: 9 },
  ],
  quiz: [
    {
      q: 'Pressroom tracks article fields in <code>parser.c</code>, <code>valid.py</code>, <code>help.txt</code>, and <code>docs.html</code>. A maintainer adds a field in C and Python but forgets the docs. What root principle did this setup violate?',
      options: [
        'Rule of Optimization: generated tables run slower than hand-coded structs',
        'Single Point of Truth (SPOT): the same facts lived in four files',
        'Rule of Silence: the build script printed warnings to stderr',
        'Bernstein chaining: the generator should have dropped privileges first',
      ],
      answer: 1,
      why: 'Duplicating the same schema across four files forces humans to keep every copy synchronized. Putting field facts into one canonical spec enforces SPOT.',
    },
    {
      q: 'In TAOUP Ch. 9, how does Eric Raymond’s <code>ascii</code> utility generate C for its <code>nametable</code> and formatted <code>splashscreen</code>?',
      options: [
        'It parses its compiled binary at runtime to extract flag help and character names',
        'It embeds a Python GUI builder that prompts operators whenever a row is edited',
        'It keeps each as a plain data file and generates C from them with <code>sed</code> at build time',
        'It edits C string escapes by hand across four headers checked by shell scripts',
      ],
      answer: 2,
      why: '<code>ascii</code> stores <code>splashscreen</code> verbatim as displayed and <code>nametable</code> as plain names. Two one-line <code>sed</code> rules in the <code>Makefile</code> compile them into <code>splashscreen.h</code> (<code>puts(...)</code> calls) and <code>nametable.h</code> at build time.',
    },
    {
      q: 'Why does TAOUP Ch. 15 praise tools like <code>Glade</code>, <code>lex</code>, and <code>yacc</code> inside a Unix toolchain?',
      options: [
        'They replace build tools like <code>make</code> with manual copy-paste steps',
        'They force engineers to hand-edit generated C files after every build',
        'They eliminate all build time by running unparsed XML in production',
        'They compile concise declarative specs into repetitive C or UI code',
      ],
      answer: 3,
      why: '<code>lex</code>/<code>yacc</code> compile token and grammar specs into C parsers, and <code>Glade</code> turns XML interface specs into GTK boilerplate, keeping specs concise.',
    },
    {
      q: 'An engineer hotfixes a bug directly inside generated <code>parser.c</code> and later rewrites the generator using clever nested string escapes that emit unreadable C. Which rule restores sanity?',
      options: [
        'Keep generated outputs read-only and keep the generator small and clear',
        'Commit generated C files as the primary source and delete the spec file',
        'Move every generated header into manual edit lists so <code>make</code> skips them',
        'Switch from plain-text templates to binary blobs so nobody edits them',
      ],
      answer: 0,
      why: 'Manual edits to generated files cause drift and vanish on the next regeneration. Simple template-style generators produce inspectable output without clever escaping bugs.',
    },
  ],
  steps: [
    {
      short: 'Four copies',
      chapter: 'setup',
      title: 'Four artifacts share one schema by hand',
      body: [
        'Pressroom tracks four article fields (<code>title</code>, <code>author</code>, <code>slug</code>, <code>date</code>) across four hand-maintained files. In this illustrative baseline, <code>parser.c</code> (120 LOC), <code>valid.py</code> (90 LOC), <code>help.txt</code> (45 LOC), and <code>docs.html</code> (105 LOC) total 360 Hand-written LOC.',
        'Right now every copy agrees across 4 Truth files, so Drift bugs stand at 0 and compiling takes an illustrative 120 ms.',
      ],
      callout: { kind: 'tip', text: 'Copying one small field list across languages looks harmless until requirements start changing.' },
      metrics: { drift: 0, handLoc: 360, sources: 4, buildMs: 120 },
      scene: scene(
        {
          author: author({ sub: 'edits 4 files' }),
          ...targetNodes({
            cParse: { sub: '120 LOC · C' },
            pyVal: { sub: '90 LOC · Py' },
            cliHelp: { sub: '45 LOC · CLI' },
            htmlDoc: { sub: '105 LOC · HTML' },
          }),
          audit: panel(255, 385, 'Four manual copies (360 LOC, illus.)', [
            '  parser.c   120 LOC (C parser)',
            '  valid.py    90 LOC (validator)',
            '  help.txt    45 LOC (CLI help)',
            '  docs.html  105 LOC (HTML docs)',
          ]),
        },
        {
          e1: link('author', 'cParse', { label: 'edit', mid: 0.70, labelAt: 0.86 }),
          e2: link('author', 'pyVal', { label: 'edit', mid: 0.73, labelAt: 0.86 }),
          e3: link('author', 'cliHelp', { label: 'edit', mid: 0.76, labelAt: 0.86 }),
          e4: link('author', 'htmlDoc', { label: 'edit', mid: 0.79, labelAt: 0.86 }),
        },
        [
          { path: ['e1'], kind: 'cmd', rate: 0.5 },
          { path: ['e2'], kind: 'cmd', rate: 0.5 },
          { path: ['e3'], kind: 'cmd', rate: 0.5 },
          { path: ['e4'], kind: 'cmd', rate: 0.5 },
        ],
      ),
    },
    {
      short: 'Schema drift',
      chapter: 'problem',
      title: 'One schema edit leaves three drift bugs behind',
      body: [
        'Pressroom adds a <code>license</code> field and renames <code>date</code> to <code>pub_date</code>. In this illustrative edit, the maintainer updates <code>parser.c</code> (130 LOC) and <code>valid.py</code> (100 LOC), pushing Hand-written to 380 LOC.',
        'Nobody edits <code>help.txt</code> or <code>docs.html</code>. Users see outdated field names, CLI help hides <code>license</code>, and Drift bugs jump to 3 across 4 Truth files.',
      ],
      callout: { kind: 'warn', text: 'Every duplicate copy of a fact is a future bug: sooner or later someone updates one file and misses another.' },
      changes: [
        '~ parser.c and valid.py updated (+20 LOC)',
        '~ help.txt and docs.html drift out of sync',
        '~ Four manual copies (360 LOC, illus.) → Drift audit (3 bugs)',
        '~ Drift bugs 0 → 3',
        '~ Hand-written 360 → 380 LOC',
      ],
      metrics: { drift: { v: 3, tone: 'bad' }, handLoc: 380, sources: 4, buildMs: 120 },
      scene: scene(
        {
          author: author({ sub: 'missed 2 files' }),
          ...targetNodes({
            cParse: { sub: '130 LOC · updated', tags: [tag('pub_date', 'green')] },
            pyVal: { sub: '100 LOC · updated', tags: [tag('+license', 'green')] },
            cliHelp: { tone: 'red', sub: '45 LOC · old', tags: [tag('missing license', 'red')] },
            htmlDoc: { tone: 'red', sub: '105 LOC · stale', tags: [tag('old date + gap', 'red')] },
          }),
          audit: panel(255, 385, 'Drift audit (3 bugs)', [
            '+ parser.c   pub_date + license',
            '+ valid.py   pub_date + license',
            '! help.txt   missing license',
            '! docs.html  stale date, no license',
          ]),
        },
        {
          e1: link('author', 'cParse', { label: 'edit', mid: 0.70, labelAt: 0.86 }),
          e2: link('author', 'pyVal', { label: 'edit', mid: 0.73, labelAt: 0.86 }),
          e3: link('author', 'cliHelp', { label: 'missed', style: 'fail', mid: 0.76, labelAt: 0.86 }),
          e4: link('author', 'htmlDoc', { label: 'missed', style: 'fail', mid: 0.79, labelAt: 0.86 }),
        },
        [
          { path: ['e1'], kind: 'cmd', rate: 0.6 },
          { path: ['e2'], kind: 'cmd', rate: 0.6 },
          { path: ['e3'], kind: 'fail', rate: 0.9 },
          { path: ['e4'], kind: 'fail', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'One truth',
      chapter: 'solution',
      title: 'One canonical spec feeds a small code generator',
      body: [
        'Following the SPOT Rule, Pressroom puts all field definitions into one <span class="term">canonical spec</span>: a single authoritative file that owns those facts for every consumer.',
        'This applies the Rule of Generation (TAOUP Ch. 1, p. 45): let programs write repetitive code. Here a small <span class="term">code generator</span>, an illustrative 76 LOC emitter, reads the 24 LOC <code>schema.spec</code> and produces all four outputs. Drift bugs drop to 0, Hand-written falls to 100 LOC (24 + 76 = 100), Truth files become 1, and Build time is 180 ms.',
      ],
      callout: { kind: 'insight', text: 'Rule of Generation: avoid hand-hacking repetitive code when you can write a small program to emit it reliably.' },
      changes: [
        '− Maintainer, Drift audit (3 bugs)',
        '+ schema.spec (24 LOC · SPOT)',
        '+ gen-press (76 LOC)',
        '+ Generated zone (read-only)',
        '+ Rule of Generation (SPOT) panel',
        '~ Drift bugs 3 → 0',
        '~ Hand-written 380 → 100 LOC',
        '~ Truth files 4 → 1',
        '~ Build time 120 → 180 ms',
      ],
      metrics: { drift: { v: 0, tone: 'good' }, handLoc: 100, sources: 1, buildMs: 180 },
      scene: scene(
        {
          spec: spec({ sub: '24 LOC · SPOT' }),
          gen: gen({ sub: '76 LOC · gen (illus.)' }),
          genZone: genZone(),
          ...targetNodes({
            cParse: { sub: 'generated · C' },
            pyVal: { sub: 'generated · Py' },
            cliHelp: { sub: 'generated · CLI' },
            htmlDoc: { sub: 'generated · HTML' },
          }),
          audit: panel(255, 385, 'Rule of Generation (SPOT)', [
            '+ 24 LOC schema.spec (1 truth)',
            '+ 76 LOC gen-press emitter',
            '+ 4 synced outputs, 0 drift',
            '# +60 ms gen step (illustrative)',
          ]),
        },
        genLinks(),
        [
          { path: ['lSpec', 'lC'], kind: 'line', rate: 0.9 },
          { path: ['lSpec', 'lPy'], kind: 'line', rate: 0.9 },
          { path: ['lSpec', 'lHelp'], kind: 'line', rate: 0.9 },
          { path: ['lSpec', 'lHtml'], kind: 'line', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'ascii files',
      chapter: 'technique',
      title: 'Case study: ascii generates C headers from plain data files',
      body: [
        'TAOUP Ch. 9 (pp. 259–262) highlights the <code>ascii</code> utility. It keeps its usage screen (<code>splashscreen</code>) laid out verbatim as displayed and its character names in <code>nametable</code>.',
        'A one-line <code>sed</code> rule in the <code>Makefile</code> turns <code>splashscreen</code> into <code>puts()</code> calls in <code>splashscreen.h</code>. A second <code>sed</code> rule turns <code>nametable</code> into <code>nametable.h</code>, much as Pressroom compiles plain specs into C and help.',
      ],
      callout: { kind: 'tip', text: 'Keeping <code>splashscreen</code> and <code>nametable</code> as plain files lets you edit display layouts directly while <code>sed</code> emits the C escaping.' },
      changes: [
        '~ parser.c and help.txt spotlighted alongside ascii sed pattern',
        '~ Rule of Generation (SPOT) → ascii sed rules (TAOUP Ch. 9)',
      ],
      metrics: { drift: 0, handLoc: 100, sources: 1, buildMs: 180 },
      scene: scene(
        {
          spec: spec({ sub: '24 LOC · SPOT' }),
          gen: gen({ sub: '76 LOC · C + CLI' }),
          genZone: genZone(),
          ...targetNodes({
            cParse: { sub: 'C struct array', tags: [tag('like nametable.h', 'teal')] },
            pyVal: { state: 'dim', sub: 'generated · Py' },
            cliHelp: { sub: 'aligned columns', tags: [tag('like splashscreen.h', 'blue')] },
            htmlDoc: { state: 'dim', sub: 'generated · HTML' },
          }),
          audit: panel(255, 385, 'ascii sed rules (TAOUP Ch. 9)', [
            '> Makefile runs two sed rules:',
            '+   nametable    -> nametable.h',
            '+   splashscreen -> splashscreen.h',
            '# plain layouts -> C init & puts()',
          ]),
        },
        genLinks({ lPy: { style: 'off' }, lHtml: { style: 'off' } }),
        [
          { path: ['lSpec', 'lC'], kind: 'line', rate: 1.1 },
          { path: ['lSpec', 'lHelp'], kind: 'line', rate: 1.1 },
        ],
      ),
    },
    {
      short: 'HTML tables',
      chapter: 'technique',
      title: 'Table generation compiles compact DSV into HTML',
      body: [
        'Writing HTML tables by hand buries field names under repetitive <code>&lt;tr&gt;</code> and <code>&lt;td&gt;</code> tags. TAOUP Ch. 9 (pp. 262–264) highlights this pattern. With <span class="term">table generation</span>, a compact script compiles concise tabular text rows into verbose markup or code.',
        'In this illustrative step, Pressroom compacts <code>schema.spec</code> into an 18 LOC colon-delimited table that generates 105 lines of <code>docs.html</code>. Hand-written drops to 94 LOC (18 + 76 = 94).',
      ],
      callout: { kind: 'insight', text: 'Compact plain-text tables are easy to grep, diff, and review; verbose HTML markup belongs in generated build output.' },
      changes: [
        '~ schema.spec compacts to 18 LOC DSV table',
        '~ docs.html rendered from compact table',
        '~ ascii sed rules (TAOUP Ch. 9) → HTML table generation',
        '~ Hand-written 100 → 94 LOC',
      ],
      metrics: { drift: 0, handLoc: 94, sources: 1, buildMs: 180 },
      scene: scene(
        {
          spec: spec({ sub: '18 LOC · DSV' }),
          gen: gen({ sub: '76 LOC · DSV → HTML' }),
          genZone: genZone(),
          ...targetNodes({
            cParse: { state: 'dim', sub: 'generated · C' },
            pyVal: { state: 'dim', sub: 'generated · Py' },
            cliHelp: { state: 'dim', sub: 'generated · CLI' },
            htmlDoc: { sub: '105 LOC <table>', tags: [tag('from 18 LOC DSV', 'violet')] },
          }),
          audit: panel(255, 385, 'HTML table generation (Ch. 9)', [
            '> spec: pub_date:date:ISO-8601',
            '+ docs.html: <tr><td>pub_date...',
            '+ 18 LOC -> 105 LOC HTML (illus.)',
            '# human edits compact DSV only',
          ]),
        },
        genLinks({ lC: { style: 'off' }, lPy: { style: 'off' }, lHelp: { style: 'off' } }),
        [{ path: ['lSpec', 'lHtml'], kind: 'line', rate: 1.2 }],
      ),
    },
    {
      short: 'Glade/yacc',
      chapter: 'technique',
      title: 'Unix generators: Glade UI specs, lex, and yacc',
      body: [
        'Generation scales past tables. TAOUP Ch. 15 (pp. 392–396) shows <code>lex</code> and <code>yacc</code> compiling grammar rules into C parsers, while <code>Glade</code> compiles XML interface specs into GTK widget code.',
        'Pressroom adopts <code>lex</code> and <code>yacc</code> for <code>parser.c</code>, emitting their <code>.l</code>/<code>.y</code> specs from <code>schema.spec</code> so <code>gen-press</code> drops to 58 LOC. Illustrative Hand-written totals 76 LOC (18 + 58) and Build time rises to 210 ms.',
      ],
      callout: { kind: 'tip', text: 'Standard Unix generators like <code>lex</code>, <code>yacc</code>, and <code>Glade</code> turn declarative specs into boilerplate C without custom emitter code.' },
      changes: [
        '+ lex / yacc generator node',
        '~ gen-press trims parser emitter (76 → 58 LOC)',
        '~ HTML table generation (Ch. 9) → Standard Unix generators (Ch. 15)',
        '~ Hand-written 94 → 76 LOC',
        '~ Build time 180 → 210 ms',
      ],
      metrics: { drift: 0, handLoc: 76, sources: 1, buildMs: 210 },
      scene: scene(
        {
          spec: spec({ y: 205, sub: '18 LOC · SPOT' }),
          lexYacc: box(295, 78, 'lex / yacc', { icon: 'code', tone: 'teal', sub: 'emitted .l/.y' }),
          gen: gen({ y: 222, sub: '58 LOC · emitter' }),
          genZone: genZone(),
          ...targetNodes({
            cParse: { sub: 'generated C parser', tags: [tag('lex / yacc', 'teal')] },
            pyVal: { sub: 'generated · Py' },
            cliHelp: { sub: 'generated · CLI' },
            htmlDoc: { sub: 'generated · HTML' },
          }),
          audit: panel(255, 385, 'Standard Unix generators (Ch. 15)', [
            '+ lex/yacc  -> .l/.y to parser.c',
            '+ Glade     -> TAOUP GTK XML example',
            '+ gen-press -> .l/.y, valid, help, HTML',
            '# 18 + 58 = 76 LOC · 210 ms (illus.)',
          ]),
        },
        {
          lSpec: link('spec', 'gen', { label: 'read', fromSide: 'r', toSide: 'l' }),
          lGenYg: link('gen', 'lexYacc', { label: '.l/.y', fromSide: 't', toSide: 'b' }),
          lYgC: link('lexYacc', 'cParse', { mid: 0.56 }),
          lPy: link('gen', 'pyVal', { mid: 0.56 }),
          lHelp: link('gen', 'cliHelp', { mid: 0.56 }),
          lHtml: link('gen', 'htmlDoc', { mid: 0.56 }),
        },
        [
          { path: ['lSpec', 'lGenYg', 'lYgC'], kind: 'cmd', rate: 0.9 },
          { path: ['lSpec', 'lPy'], kind: 'line', rate: 0.9 },
          { path: ['lSpec', 'lHelp'], kind: 'line', rate: 0.9 },
          { path: ['lSpec', 'lHtml'], kind: 'line', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'make DAG',
      chapter: 'solution',
      title: 'Wire generation into make and lock outputs',
      body: [
        'Generated files must stay out of manual edits. Pressroom stamps <code>@generated</code> read-only headers on all four outputs and wires <code>gen-press</code> into <code>make</code>.',
        'Changing <code>schema.spec</code> rebuilds all targets automatically, while routine C edits skip untouched generation and finish in an illustrative Build time of 95 ms.',
      ],
      callout: { kind: 'tip', text: 'Treat generated source files like compiled object files: rebuild them from the spec instead of patching them in place.' },
      changes: [
        '− lex / yacc',
        '+ make build DAG',
        '~ Standard Unix generators (Ch. 15) → make build integration',
        '~ Build time 210 → 95 ms',
      ],
      metrics: { drift: 0, handLoc: 76, sources: 1, buildMs: 95 },
      scene: scene(
        {
          make: makeBox(),
          spec: spec({ y: 205, sub: '18 LOC · SPOT' }),
          gen: gen({ y: 205, sub: '58 LOC · emitter' }),
          genZone: genZone({ sub: '@generated' }),
          ...targetNodes({
            cParse: { sub: '@generated · C', tags: [tag('read-only', 'green')] },
            pyVal: { sub: '@generated · Py' },
            cliHelp: { sub: '@generated · CLI' },
            htmlDoc: { sub: '@generated · HTML' },
          }),
          audit: panel(255, 385, 'make build integration', [
            '+ make checks schema.spec mtime',
            '+ stamps @generated + chmod 444',
            '+ skips gen on unrelated edits',
            '# 95 ms incremental rebuild (illus.)',
          ]),
        },
        {
          lMake: link('make', 'gen', { label: 'run', fromSide: 'b', toSide: 't' }),
          ...genLinks(),
        },
        [
          { path: ['lMake'], kind: 'cmd', rate: 0.7 },
          { path: ['lSpec', 'lC'], kind: 'line', rate: 0.9 },
          { path: ['lSpec', 'lPy'], kind: 'line', rate: 0.9 },
          { path: ['lSpec', 'lHelp'], kind: 'line', rate: 0.9 },
          { path: ['lSpec', 'lHtml'], kind: 'line', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Two traps',
      chapter: 'problem',
      title: 'Manual output edits and clever generators fail',
      body: [
        'Two habits break generation. First, an engineer hotfixes generated <code>parser.c</code> directly, adding 1 Drift bug. The patch survives <code>make</code> (now newer than the spec) and silently vanishes on the next spec edit or clean build.',
        'Second, a teammate rewrites <code>gen-press</code> into an illustrative 420 LOC of nested string escapes (438 Hand-written LOC total). It emits unreadable C spaghetti and slows Build time to 390 ms.',
      ],
      callout: { kind: 'warn', text: 'If generated code looks like obfuscated spaghetti or gets edited by hand, debugging becomes harder than hand-coding.' },
      changes: [
        '− make',
        '+ Maintainer hotfixes parser.c directly',
        '~ gen-press bloats into opaque meta-generator (58 → 420 LOC)',
        '~ make build integration → Two generation anti-patterns',
        '~ Drift bugs 0 → 1',
        '~ Hand-written 76 → 438 LOC',
        '~ Build time 95 → 390 ms',
      ],
      metrics: { drift: { v: 1, tone: 'bad' }, handLoc: { v: 438, tone: 'bad' }, sources: 1, buildMs: { v: 390, tone: 'warn' } },
      scene: scene(
        {
          author: author({ y: 78, sub: 'edits output' }),
          spec: spec({ y: 205, sub: '18 LOC · SPOT' }),
          gen: gen({ y: 205, tone: 'red', state: 'hot', sub: '420 LOC · opaque', tags: [tag('spaghetti C', 'red')] }),
          genZone: genZone({ tone: 'red', sub: 'drifted' }),
          ...targetNodes({
            cParse: { tone: 'red', sub: 'manual hotfix', tags: [tag('lost on next regen', 'red')] },
            pyVal: { sub: 'generated · Py' },
            cliHelp: { sub: 'generated · CLI' },
            htmlDoc: { sub: 'generated · HTML' },
          }),
          audit: panel(255, 385, 'Two generation anti-patterns', [
            '! patch parser.c -> lost on next regen',
            '! 420 LOC macro/escape tangle',
            '! emitted C impossible to debug',
            '! never treat output as source',
          ]),
        },
        {
          lHotfix: link('author', 'cParse', { label: 'manual edit', style: 'fail', fromSide: 'r', toSide: 'l', toShift: -10 }),
          ...genLinks({ lC: { tone: 'red', toShift: 10 } }),
        },
        [
          { path: ['lHotfix'], kind: 'fail', rate: 1.0 },
          { path: ['lSpec', 'lC'], kind: 'diag', rate: 1.0 },
          { path: ['lSpec', 'lPy'], kind: 'line', rate: 0.7 },
          { path: ['lSpec', 'lHelp'], kind: 'line', rate: 0.7 },
          { path: ['lSpec', 'lHtml'], kind: 'line', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Clean gen',
      chapter: 'tradeoff',
      title: 'Keep generated code unedited and generators readable',
      body: [
        'Pressroom deletes the clever generator and restores an illustrative 58 LOC template emitter (76 Hand-written LOC total). Anyone can read the template and trace emitted C line by line.',
        'CI rejects commits to <code>@generated</code> outputs, keeping Drift bugs at 0. Full spec rebuilds cost an illustrative 210 ms, while incremental <code>make</code> runs take 95 ms.',
      ],
      callout: { kind: 'insight', text: 'Keep generators smaller and clearer than the code they emit, and enforce read-only outputs in CI.' },
      changes: [
        '− Maintainer',
        '+ make build DAG + CI guard',
        '~ gen-press restored to 58 LOC readable templates',
        '~ Two generation anti-patterns → Clean generation checklist',
        '~ Drift bugs 1 → 0',
        '~ Hand-written 438 → 76 LOC',
        '~ Build time 390 → 95 ms',
      ],
      metrics: { drift: { v: 0, tone: 'good' }, handLoc: 76, sources: 1, buildMs: 95 },
      scene: steadyScene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'One source of truth, small readable generators',
      body: [
        `<ul class="takeaways">
          <li><b>Canonical spec (SPOT):</b> store shared schema facts in one authoritative file so copies never drift.</li>
          <li><b>Rule of Generation:</b> emit C structs, validators, help, and docs from that spec with a small code generator.</li>
          <li><b>Table generation &amp; <code>ascii</code>:</b> turn plain data files like <code>nametable</code> and <code>splashscreen</code> into C headers via <code>sed</code>, or compile compact DSV into HTML tables.</li>
          <li><b>Standard tools:</b> wire <code>lex</code>, <code>yacc</code>, and <code>Glade</code>-style generators into <code>make</code> instead of writing boilerplate.</li>
          <li><b>Protect the seam:</b> keep generated files read-only and keep generators small and easy to read.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Polyglot Craft: Glue Languages &amp; Native Cores</b>. Combine high-level scripting glue with small native cores instead of writing everything in C.' },
      metrics: { drift: { v: 0, tone: 'good' }, handLoc: 76, sources: 1, buildMs: 95 },
      scene: steadyScene,
    },
  ],
};
