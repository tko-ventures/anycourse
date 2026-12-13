import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// The Pressroom cast: Operator on the left, config/spec and press-layout engine
// in the middle, press-web output on the right, and code/audit panels below.
const operator = (o = {}) => box(84, 145, 'Operator', { icon: 'user', tone: 'slate', sub: 'layout rules', ...o });
const specBox = (label, o = {}) => box(282, 145, label, { icon: 'file', tone: 'blue', ...o });
const engineBox = (o = {}) => box(498, 145, 'press-layout', { icon: 'gear', tone: 'teal', ...o });
const webBox = (o = {}) => box(712, 145, 'press-web', { icon: 'globe', tone: 'violet', sub: 'page output', ...o });

const tieredScene = scene(
  {
    op: box(88, 195, 'Operator', { icon: 'user', tone: 'slate', sub: '30 LOC total' }),
    spec1: box(288, 95, 'style.spec', { icon: 'file', tone: 'green', sub: '14 LOC data' }),
    spec2: box(288, 195, 'rewrite.re', { icon: 'filter', tone: 'teal', sub: '6 LOC regex' }),
    spec3: box(288, 295, 'num.dsl', { icon: 'code', tone: 'blue', sub: '10 LOC DSL' }),
    eng: box(508, 195, 'press-layout', {
      icon: 'gear',
      tone: 'teal',
      sub: '700 LOC · bounded',
      tags: [tag('hazard: 1', 'green')],
    }),
    web: box(714, 195, 'press-web', { icon: 'globe', tone: 'violet', sub: 'safe output' }),
    audit: panel(400, 418, 'Right-sized tiered design (30 LOC config)', [
      '+ 14 LOC data, 6 regex, 10 narrow DSL',
      '+ 700 LOC engine: static check + bounded',
      '# optional plugins run out-of-proc via pipe',
    ]),
  },
  {
    o1: link('op', 'spec1', { label: 'edit', fromSide: 't', toSide: 'l', labelAt: 0.45 }),
    o2: link('op', 'spec2', { label: 'edit', fromSide: 'r', toSide: 'l', labelAt: 0.5 }),
    o3: link('op', 'spec3', { label: 'edit', fromSide: 'b', toSide: 'l', labelAt: 0.45 }),
    s1e: link('spec1', 'eng', { label: 'data', fromSide: 'r', toSide: 't', labelAt: 0.5 }),
    s2e: link('spec2', 'eng', { label: 'regex', fromSide: 'r', toSide: 'l', labelAt: 0.5 }),
    s3e: link('spec3', 'eng', { label: 'DSL', fromSide: 'r', toSide: 'l', toShift: 12, mid: 0.62, labelAt: 0.35 }),
    ew: link('eng', 'web', { label: 'render' }),
  },
  [
    { path: ['o1', 's1e', 'ew'], kind: 'line', rate: 0.9 },
    { path: ['o2', 's2e', 'ew'], kind: 'cmd', rate: 0.8 },
    { path: ['o3', 's3e', 'ew'], kind: 'cmd', rate: 0.7 },
  ],
);

export default {
  id: 'minilanguages',
  title: 'Minilanguages: Choosing the Right Power',
  summary: 'Place configuration and task languages on TAOUP’s taxonomy without creating Turing-complete traps.',
  minutes: 10,
  level: 'intermediate',
  metrics: [
    { key: 'cfgLoc', label: 'Config size', unit: 'LOC', better: 'lower' },
    { key: 'engLoc', label: 'Engine size', unit: 'LOC' },
    { key: 'power', label: 'Expressiveness' },
    { key: 'hazard', label: 'Hazard risk', better: 'lower' },
  ],
  legend: ['cmd', 'line', 'diag', 'fail'],
  goals: [
    { text: 'Why swinging from hardcoded C to embedded scripting creates security traps', step: 2 },
    { text: 'How TAOUP Fig. 8.1 orders minilanguages by minimum power', step: 3 },
    { text: 'Why declarative specs describe what without control-flow hazards', step: 4 },
    { text: 'When specialized imperative DSLs add bounded domain flow', step: 6 },
    { text: 'When general programmability and embedded scripting are earned', step: 8 },
  ],
  quiz: [
    {
      q: 'Pressroom only needs authors to set page margins, fonts, and two-column headers. An engineer proposes embedding a full JavaScript runtime in <code>press-layout</code>. What is the main flaw with this choice?',
      options: [
        'JavaScript engines cannot parse key-value margin settings from text files',
        'A static spec would force <code>press-layout</code> to recompile C on every tweak',
        'Adds Turing-complete loops and host risks where static data suffices',
        'Declarative specs automatically require a 3,800 LOC bytecode interpreter',
      ],
      answer: 2,
      why: 'TAOUP Ch. 8 urges choosing the minimum language power needed. A static data format expresses layout choices with zero loop or code-execution hazards.',
    },
    {
      q: 'Looking at TAOUP Fig. 8.1, which pairing correctly matches Unix notations to their power tiers?',
      options: [
        '<code>make</code> and <code>yacc</code> are declarative; <code>awk</code> and <code>fetchmail</code> are imperative',
        '<code>sng</code> and <code>Glade</code> are declarative; <code>bc</code> is an imperative minilanguage',
        '<code>fetchmail</code> and <code>Glade</code> are interpreters; <code>m4</code> is a structured format',
        '<code>yacc</code> and <code>bc</code> are flat data; <code>sng</code> requires imperative control flow',
      ],
      answer: 0,
      why: 'TAOUP Fig. 8.1 places <code>sng</code> among structured data formats, <code>Glade</code> beside regexps at the data/minilanguage border, <code>make</code> and <code>yacc</code> among declarative minilanguages, <code>awk</code> and <code>fetchmail</code> among imperative minilanguages, and <code>bc</code>/<code>dc</code> at the border with interpreters.',
    },
    {
      q: 'Pressroom’s <code>fetchmailrc</code>-style layout DSL accumulates user-defined functions, hash maps, and shell-escape hooks inside a custom parser. Why does TAOUP warn against this?',
      options: [
        'Domain-specific DSLs cannot support line numbers or conditional rules',
        'Adding functions shrinks the parser engine below 200 lines of C',
        'Regular expressions automatically absorb arbitrary user-defined hooks',
        'It builds an ad-hoc VM with scripting hazards and fragile semantics',
      ],
      answer: 3,
      why: 'Letting a small DSL creep into Turing completeness produces the worst of both worlds: all the security and halting hazards of general code without a proven language’s design or tooling.',
    },
    {
      q: 'Why does <code>Emacs</code> use an embedded Lisp interpreter while a mail fetcher like <code>fetchmail</code> stops at a custom DSL?',
      options: [
        'Mail polling requires unrestricted recursion and macros on each cycle',
        'Text editing is open-ended automation, whereas polling stays bounded',
        'Emacs Lisp blocks user scripts from reading buffers or editor state',
        '<code>fetchmailrc</code> compiles directly into native machine code on startup',
      ],
      answer: 1,
      why: 'Text editing is open-ended programmable automation, whereas <code>fetchmailrc</code> only sequences bounded polling behavior (TAOUP p. 235). TAOUP p. 242 notes a minilanguage fits when domain primitives are simple and only their combinations vary.',
    },
  ],
  steps: [
    {
      short: 'Hardcoded',
      chapter: 'setup',
      title: 'Layout rules begin hardcoded inside C',
      body: [
        'Pressroom’s formatter <code>press-layout</code> starts with margins, column counts, and header rules compiled straight into C conditionals. The engine spans an illustrative 420 LOC.',
        'With no config file (0 LOC), Expressiveness stays Rigid and illustrative Hazard risk (0–9 scale) is 0. Yet changing a blog margin forces editing C and recompiling.',
      ],
      callout: { kind: 'tip', text: 'Hardcoding policy inside compiled code gives zero runtime flexibility: every tweak demands a new build. All LOC and 0–9 hazard figures here are illustrative.' },
      metrics: { cfgLoc: 0, engLoc: 420, power: 'Rigid', hazard: 0 },
      scene: scene(
        {
          op: operator({ sub: 'wants new margin' }),
          eng: engineBox({ x: 400, sub: '420 LOC C · rigid', tags: [tag('recompile to edit', 'amber')] }),
          web: webBox(),
          snippet: panel(225, 370, 'Hardcoded C rules (420 LOC)', [
            'if (doc_kind == BLOG) {',
            '  margin = 16; cols = 1;',
            '}',
            '# zero config flexibility',
          ]),
          audit: panel(580, 370, 'Power & risk check', [
            '+ 0 LOC config to validate',
            '+ 0 untrusted input hazards',
            '! every tweak rebuilds C',
          ]),
        },
        {
          o2e: link('op', 'eng', { label: 'edit C + build', style: 'dashed' }),
          e2w: link('eng', 'web', { label: 'render' }),
        },
        [
          { path: ['o2e'], kind: 'diag', rate: 0.4 },
          { path: ['e2w'], kind: 'line', rate: 1.0 },
        ],
      ),
    },
    {
      short: 'Full script',
      chapter: 'problem',
      title: 'Swinging to full embedded scripting creates traps',
      body: [
        'Tired of recompiling, an engineer adds <span class="term">embedded scripting</span>: hosting a general-purpose language runtime inside the app so config files execute arbitrary code. That runtime is Turing-complete (able to express any computation: conditionals plus loops or recursion; TAOUP p. 219).',
        'In our illustrative numbers, <code>press-layout</code> embeds a 3,800 LOC VM running 45 LOC <code>layout.js</code> scripts. An untrusted draft triggers an infinite loop and file reads, spiking Hazard risk to 9.',
      ],
      callout: { kind: 'warn', text: 'Turning a config file into a Turing-complete script destroys static validation and opens code-execution hazards.' },
      changes: [
        '+ layout.js script (45 LOC)',
        '~ press-layout embeds 3,800 LOC VM',
        '~ Hardcoded C rules → layout.js (Turing-complete)',
        '~ Power & risk check → Overpowered config trap',
        '~ Config size 0 → 45 LOC',
        '~ Engine size 420 → 3,800 LOC',
        '~ Expressiveness Rigid → Turing',
        '~ Hazard risk 0 → 9',
      ],
      metrics: { cfgLoc: 45, engLoc: 3800, power: { v: 'Turing', tone: 'warn' }, hazard: { v: 9, tone: 'bad' } },
      scene: scene(
        {
          op: operator({ sub: 'untrusted draft' }),
          spec: specBox('layout.js', { sub: '45 LOC · Turing', tags: [tag('arbitrary code', 'red')] }),
          eng: engineBox({ state: 'hot', sub: '3,800 LOC VM', tags: [tag('infinite loop!', 'red')] }),
          web: webBox({ state: 'down', sub: 'stalled' }),
          snippet: panel(225, 370, 'layout.js (Turing-complete)', [
            '! while (true) { /* hangs */ }',
            '! readFile("/etc/passwd")',
            '! exec("curl ...")',
            '# impossible to check statically',
          ]),
          audit: panel(580, 370, 'Overpowered config trap', [
            '! 3,800 LOC VM attack surface',
            '! halts only if timeout kills',
            '! leaks host files & shell',
          ]),
        },
        {
          o2s: link('op', 'spec', { label: 'write' }),
          s2e: link('spec', 'eng', { label: 'eval()', tone: 'red' }),
          e2w: link('eng', 'web', { label: 'blocked', style: 'fail' }),
        },
        [
          { path: ['o2s'], kind: 'cmd', rate: 0.7 },
          { path: ['s2e'], kind: 'fail', rate: 1.4 },
          { path: ['e2w'], kind: 'fail', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Taxonomy',
      chapter: 'insight',
      title: 'TAOUP’s language taxonomy: choose minimum power',
      body: [
        'TAOUP Ch. 8 (pp. 232–233, Fig. 8.1) ranks notations along a spectrum from data files to full interpreters. A <span class="term">minilanguage</span> is a small language tailored to one domain’s vocabulary.',
        'Left to right, Fig. 8.1 starts with data formats (<code>/etc/passwd</code>, <code>sng</code>) and borderline specs (regexps, <code>Glade</code>). Next come <span class="term">declarative</span> minilanguages (notations stating <em>what</em> outcome is wanted, like <code>make</code>, <code>yacc</code>, <code>m4</code>, and <code>pic</code>). Further right sit imperative minilanguages (<code>fetchmail</code>, <code>awk</code>, <code>troff</code>, <code>PostScript</code>) → borderline (<code>bc</code>/<code>dc</code>) → interpreters (Emacs Lisp, JavaScript, <code>sh</code>, Tcl, Perl, Python).',
      ],
      callout: { kind: 'insight', text: 'TAOUP Ch. 8 (p. 242): keep your design as far toward the left-hand edge as possible. Every jump right adds parser bugs and security surface.' },
      changes: [
        '− Operator, layout.js, press-layout, press-web, layout.js (Turing-complete), Overpowered config trap',
        '+ TAOUP Fig. 8.1 taxonomy zone (6 spectrum tiers + p. 242 power rule)',
      ],
      metrics: { cfgLoc: 45, engLoc: 3800, power: { v: 'Turing', tone: 'warn' }, hazard: { v: 9, tone: 'bad' } },
      scene: scene(
        {
          taxZone: zone(400, 248, 740, 444, 'TAOUP Fig. 8.1 · Taxonomy of Languages (Ch. 8, pp. 232–233)', {
            tone: 'violet',
            sub: 'keep toward left edge',
          }),
          t1: box(160, 104, '1. Data formats', { icon: 'table', tone: 'green', sub: 'passwd · sng', tags: [tag('0 loops', 'green')] }),
          t2: box(400, 104, '2. Data / DSL border', { icon: 'filter', tone: 'teal', sub: 'regexps · Glade', tags: [tag('borderline', 'teal')] }),
          t3: box(640, 104, '3. Declarative DSL', { icon: 'code', tone: 'blue', sub: 'make · yacc · m4', tags: [tag('rules / what', 'blue')] }),
          t4: box(160, 228, '4. Imperative DSL', { icon: 'code', tone: 'blue', sub: 'fetchmail · awk · troff', tags: [tag('domain flow', 'blue')] }),
          t5: box(400, 228, '5. DSL / VM border', { icon: 'layers', tone: 'amber', sub: 'bc · dc', tags: [tag('calculators', 'amber')] }),
          t6: box(640, 228, '6. Interpreters', { icon: 'gear', tone: 'amber', sub: 'Lisp · JS · sh · Py', tags: [tag('Turing VM', 'amber')] }),
          rule: panel(400, 384, 'TAOUP Fig. 8.1 power rule (p. 242)', [
            '+ Stay left: data & borderline (sng, Glade)',
            '+ Declarative DSL: make, yacc, m4, pic',
            '+ Imperative DSL: fetchmail, awk, troff',
            '! Borderline (bc/dc) & interpreters if earned',
          ]),
        },
        {
          l12: link('t1', 't2'),
          l23: link('t2', 't3'),
          l34: link('t3', 't4', { fromSide: 'b', toSide: 't', mid: 0.5 }),
          l45: link('t4', 't5'),
          l56: link('t5', 't6', { tone: 'amber' }),
        },
        [
          { path: ['l12', 'l23', 'l34', 'l45'], kind: 'line', rate: 1.0 },
          { path: ['l56'], kind: 'diag', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Declarative',
      chapter: 'solution',
      title: 'Declarative specs describe what, not how',
      body: [
        'Layout margins and fonts need no loops. They fit the far-left data tier, stating static choices without control flow or execution steps.',
        'TAOUP Ch. 8 (pp. 219–220, 225–226) cites structured data like <code>sng</code> (PNG chunks) and borderline specs like <code>Glade</code> (XML UIs). In Pressroom, an illustrative 14 LOC spec with a 160 LOC loader drops Hazard risk to 0.',
      ],
      callout: { kind: 'tip', text: 'A flat data spec like this one has no loops, so loading it always terminates. Note that ‘declarative’ alone is no guarantee: <code>m4</code> and <code>XSLT</code> are declarative and Turing-complete.' },
      changes: [
        '− TAOUP Fig. 8.1 zone, 1. Data formats, 2. Data / DSL border, 3. Declarative DSL, 4. Imperative DSL, 5. DSL / VM border, 6. Interpreters, TAOUP Fig. 8.1 power rule (p. 242)',
        '+ Operator, style.spec (14 LOC), press-layout (160 LOC), press-web, style.spec (static data), Declarative payoff (Ch. 8)',
        '~ Config size 45 → 14 LOC',
        '~ Engine size 3,800 → 160 LOC',
        '~ Expressiveness Turing → Declarative',
        '~ Hazard risk 9 → 0',
      ],
      metrics: { cfgLoc: 14, engLoc: 160, power: { v: 'Declarative', tone: 'good' }, hazard: { v: 0, tone: 'good' } },
      scene: scene(
        {
          op: operator({ sub: 'edits spec' }),
          spec: specBox('style.spec', { tone: 'green', sub: '14 LOC · data spec', tags: [tag('0 loops', 'green')] }),
          eng: engineBox({ sub: '160 LOC loader', tags: [tag('safe schema', 'green')] }),
          web: webBox(),
          snippet: panel(225, 370, 'style.spec (static data)', [
            '+ blog {',
            '+   margin: 16px; cols: 1;',
            '+   header: "Pressroom";',
            '+ }',
          ]),
          audit: panel(580, 370, 'Declarative payoff (Ch. 8)', [
            '+ sng (data) & Glade (borderline)',
            '+ 160 LOC loader, no eval()',
            '+ no loops: always terminates',
          ]),
        },
        {
          o2s: link('op', 'spec', { label: 'edit' }),
          s2e: link('spec', 'eng', { label: 'load' }),
          e2w: link('eng', 'web', { label: 'render' }),
        },
        [{ path: ['o2s', 's2e', 'e2w'], kind: 'line', rate: 1.2 }],
      ),
    },
    {
      short: 'Regex match',
      chapter: 'technique',
      title: 'Regular expressions add bounded pattern power',
      body: [
        'Next, Pressroom must normalize heading tags and rewrite legacy links across drafts. Static key-value specs cannot match arbitrary text patterns, yet general scripts remain overkill.',
        'TAOUP Ch. 8 (pp. 220–225, Fig. 8.1) puts regular expressions (<code>grep</code>, <code>sed</code>) at the data/minilanguage border. Adding 6 illustrative regex lines brings Config size to 20 LOC and Engine size to 290 LOC (Hazard risk 1).',
      ],
      callout: { kind: 'insight', text: 'Regular expressions express rich string patterns in one line, though pathological backtracking patterns still need input bounds.' },
      changes: [
        '~ style.spec → rules.re (20 LOC)',
        '~ press-layout adds regex engine (160 → 290 LOC)',
        '~ style.spec (static data) → rules.re (6 regex rewrites)',
        '~ Declarative payoff (Ch. 8) → Regex tier trade-off',
        '~ Config size 14 → 20 LOC',
        '~ Engine size 160 → 290 LOC',
        '~ Expressiveness Declarative → Regex',
        '~ Hazard risk 0 → 1',
      ],
      metrics: { cfgLoc: { v: 20, tone: 'warn' }, engLoc: 290, power: 'Regex', hazard: { v: 1, tone: 'warn' } },
      scene: scene(
        {
          op: operator({ sub: 'adds patterns' }),
          spec: specBox('rules.re', { tone: 'teal', sub: '20 LOC · sed/grep', tags: [tag('patterns', 'teal')] }),
          eng: engineBox({ sub: '290 LOC + regex', tags: [tag('bounded', 'teal')] }),
          web: webBox(),
          snippet: panel(225, 370, 'rules.re (6 regex rewrites)', [
            '> s/^### \\(.*\\)$/<h4>\\1<\\/h4>/',
            '> s/http:\\/\\/old\\//https:\\/\\/new\\//',
            '# grep/sed pattern tier',
            '# no general loops or host I/O',
          ]),
          audit: panel(580, 370, 'Regex tier trade-off', [
            '+ matches text patterns cleanly',
            '+ 290 LOC engine total',
            '# guard catastrophic backtrack',
          ]),
        },
        {
          o2s: link('op', 'spec', { label: 'edit' }),
          s2e: link('spec', 'eng', { label: 'match' }),
          e2w: link('eng', 'web', { label: 'render' }),
        },
        [
          { path: ['o2s', 's2e'], kind: 'cmd', rate: 1.0 },
          { path: ['e2w'], kind: 'line', rate: 1.2 },
        ],
      ),
    },
    {
      short: 'Domain DSL',
      chapter: 'technique',
      title: 'Specialized imperative DSLs add domain flow',
      body: [
        'Some tasks genuinely need variables, state, or sequencing: numbering chapters, formatting blocks, or polling feeds. Here TAOUP Ch. 8 (pp. 234–239) uses an <span class="term">imperative DSL</span>: a language with domain-bound control flow.',
        'Book examples include <code>fetchmailrc</code>, <code>troff</code>, and calculators <code>bc</code>/<code>dc</code>; TAOUP (p. 236) adds <code>awk</code> as a cautionary tale at a bad spot on the complexity-vs.-power curve. Real <code>awk</code> (<code>system()</code>, file I/O) and GNU <code>dc</code> (<code>!</code>) can reach the host. Pressroom’s illustrative 24 LOC <code>awk</code>-style DSL strips host calls inside a 620 LOC sandbox (Hazard risk 2).',
      ],
      callout: { kind: 'tip', text: 'Pattern-action rules skip file-open boilerplate, and <code>bc</code> handles arbitrary-precision math. Copy the narrow domain fit, not real <code>awk</code>’s file and <code>system()</code> access.' },
      changes: [
        '~ rules.re → layout.dsl (24 LOC)',
        '~ press-layout runs restricted DSL (290 → 620 LOC)',
        '~ rules.re (6 regex rewrites) → layout.dsl (restricted awk style)',
        '~ Regex tier trade-off → Restricted imperative DSL',
        '~ Config size 20 → 24 LOC',
        '~ Engine size 290 → 620 LOC',
        '~ Expressiveness Regex → DSL',
        '~ Hazard risk 1 → 2',
      ],
      metrics: { cfgLoc: { v: 24, tone: 'warn' }, engLoc: 620, power: 'DSL', hazard: { v: 2, tone: 'warn' } },
      scene: scene(
        {
          op: operator({ sub: 'writes DSL' }),
          spec: specBox('layout.dsl', { tone: 'blue', sub: '24 LOC · bounded DSL', tags: [tag('domain flow', 'blue')] }),
          eng: engineBox({ sub: '620 LOC parser', tags: [tag('sandboxed', 'green')] }),
          web: webBox(),
          snippet: panel(225, 370, 'layout.dsl (restricted awk style)', [
            '> /^# /  { chap++; sec = 0 }',
            '> /^## / { sec++; print chap"."sec }',
            '# fetchmailrc/troff: narrow domain',
            '# real awk system() & I/O stripped',
          ]),
          audit: panel(580, 370, 'Restricted imperative DSL', [
            '+ stateful chapter numbering',
            '+ 620 LOC parser, no system()',
            '# awk/dc host access stripped out',
          ]),
        },
        {
          o2s: link('op', 'spec', { label: 'edit' }),
          s2e: link('spec', 'eng', { label: 'run DSL' }),
          e2w: link('eng', 'web', { label: 'render' }),
        },
        [
          { path: ['o2s', 's2e'], kind: 'cmd', rate: 1.1 },
          { path: ['e2w'], kind: 'line', rate: 1.1 },
        ],
      ),
    },
    {
      short: 'DSL creep',
      chapter: 'problem',
      title: 'Scope creep turns clean DSLs into accidental VMs',
      body: [
        'Over months, teams bolt user-defined functions, hash maps, and <code>system()</code> hooks onto Pressroom’s custom DSL. Illustrative Engine size swells to 2,100 LOC, Config size hits 52 LOC, and Hazard risk rises to 7.',
        'As TAOUP Ch. 8 warns (pp. 216, 243), growing a language by patches yields weak, ad-hoc control structures and poor procedure facilities. TAOUP cites <code>sendmail.cf</code> as the classic nightmare.',
      ],
      callout: { kind: 'warn', text: 'Never let a domain DSL grow incrementally into an undocumented general programming language.' },
      changes: [
        '~ layout.dsl bloats with functions & shell hooks (24 → 52 LOC)',
        '~ press-layout mutates into ad-hoc VM (620 → 2,100 LOC)',
        '~ layout.dsl (restricted awk style) → Bloated DSL (52 LOC)',
        '~ Restricted imperative DSL → Accidental VM failure',
        '~ Config size 24 → 52 LOC',
        '~ Engine size 620 → 2,100 LOC',
        '~ Expressiveness DSL → Ad-hoc VM',
        '~ Hazard risk 2 → 7',
      ],
      metrics: { cfgLoc: 52, engLoc: 2100, power: { v: 'Ad-hoc VM', tone: 'bad' }, hazard: { v: 7, tone: 'bad' } },
      scene: scene(
        {
          op: operator({ sub: 'bolts on hooks' }),
          spec: specBox('layout.dsl (v4)', { tone: 'red', sub: '52 LOC · fns + I/O', tags: [tag('Turing creep', 'red')] }),
          eng: engineBox({ tone: 'red', state: 'hot', sub: '2,100 LOC VM', tags: [tag('fragile scope', 'red')] }),
          web: webBox({ tags: [tag('unpredictable', 'amber')] }),
          snippet: panel(225, 370, 'Bloated DSL (52 LOC)', [
            '! fn run_hook(cmd) {',
            '!   if (env["PROD"]) system(cmd);',
            '! }',
            '# ad-hoc scoping & quoting bugs',
          ]),
          audit: panel(580, 370, 'Accidental VM failure', [
            '! 2,100 LOC custom VM bugs',
            '! Turing-complete, non-standard',
            '! shell & env hazards return',
          ]),
        },
        {
          o2s: link('op', 'spec', { label: 'patch' }),
          s2e: link('spec', 'eng', { label: 'eval', tone: 'red' }),
          e2w: link('eng', 'web', { label: 'leaks', tone: 'amber' }),
        },
        [
          { path: ['o2s'], kind: 'cmd', rate: 0.9 },
          { path: ['s2e'], kind: 'fail', rate: 1.3 },
          { path: ['e2w'], kind: 'diag', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Real host',
      chapter: 'tradeoff',
      title: 'When general programmability is truly earned',
      body: [
        'Some domains genuinely require arbitrary extension: programmable editors like <code>Emacs</code> (Emacs Lisp, pp. 240–241), browsers (JavaScript, p. 241), or printers (<code>PostScript</code>, pp. 237–238).',
        'TAOUP Ch. 8 (pp. 244–245) advises building imperative extensions on an existing language (Tcl, Python, or the Lisp dialect Guile) instead of an ad-hoc VM. Pressroom picks an illustrative sandboxed Lua host: 38 LOC config and 3,200 LOC engine (Hazard risk 4).',
      ],
      callout: { kind: 'insight', text: 'TAOUP p. 242: a minilanguage fits when primitives are simple and stereotyped, while combinations vary. Editing like Emacs goes further into open-ended automation.' },
      changes: [
        '~ layout.dsl (v4) → plugin.lua (38 LOC)',
        '~ press-layout replaces ad-hoc VM with Lua host (2,100 → 3,200 LOC)',
        '~ Bloated DSL (52 LOC) → Sandboxed Lua host (38 LOC)',
        '~ Accidental VM failure → Cost of a real runtime',
        '~ Config size 52 → 38 LOC',
        '~ Engine size 2,100 → 3,200 LOC',
        '~ Expressiveness Ad-hoc VM → Embedded',
        '~ Hazard risk 7 → 4',
      ],
      metrics: { cfgLoc: 38, engLoc: 3200, power: { v: 'Embedded', tone: 'warn' }, hazard: { v: 4, tone: 'warn' } },
      scene: scene(
        {
          op: operator({ sub: 'writes plugin' }),
          spec: specBox('plugin.lua', { tone: 'amber', sub: '38 LOC · Lua', tags: [tag('explicit host', 'amber')] }),
          eng: engineBox({ tone: 'amber', sub: '3,200 LOC sandbox', tags: [tag('capped VM', 'amber')] }),
          web: webBox(),
          snippet: panel(225, 370, 'Sandboxed Lua host (38 LOC)', [
            '> function render_toc(nodes)',
            '>   return filter(nodes, is_h2)',
            '> end',
            '# clean scope, real debugger',
          ]),
          audit: panel(580, 370, 'Cost of a real runtime', [
            '+ clean scope (Tcl/Py/Guile/Lua)',
            '! 3,200 LOC runtime dependency',
            '! still needs sandbox & timeouts',
          ]),
        },
        {
          o2s: link('op', 'spec', { label: 'extend' }),
          s2e: link('spec', 'eng', { label: 'sandbox', tone: 'amber' }),
          e2w: link('eng', 'web', { label: 'render' }),
        },
        [
          { path: ['o2s', 's2e'], kind: 'cmd', rate: 1.0 },
          { path: ['e2w'], kind: 'line', rate: 1.1 },
        ],
      ),
    },
    {
      short: 'Right-sized',
      chapter: 'solution',
      title: 'Right-size Pressroom: declarative core plus narrow DSL',
      body: [
        'Applying the Rule of Economy (saving human coding and debugging time) and Rule of Simplicity, Pressroom splits rules across minimal tiers. Margins move back into 14 LOC data and rewrites into 6 LOC regexes. That trims the restricted <code>awk</code>-style DSL to a 10 LOC numbering script (<code>num.dsl</code>) at Hazard risk 1.',
        'In these illustrative figures, Config size totals 30 LOC (14 + 6 + 10) and Engine size settles at 700 LOC across all three loaders. Expressiveness becomes Tiered without embedding a full VM.',
      ],
      callout: { kind: 'tip', text: 'Push logic toward the left of TAOUP Fig. 8.1: keep most rules in static data, and use regexes or tiny DSLs at the edges. Isolate rare scripts in separate processes.' },
      changes: [
        '− plugin.lua, Sandboxed Lua host (38 LOC), Cost of a real runtime',
        '+ style.spec (14 LOC), rewrite.re (6 LOC), num.dsl (10 LOC), Right-sized tiered design',
        '~ press-layout replaces Lua host with tiered loaders (3,200 → 700 LOC)',
        '~ Config size 38 → 30 LOC',
        '~ Engine size 3,200 → 700 LOC',
        '~ Expressiveness Embedded → Tiered',
        '~ Hazard risk 4 → 1',
      ],
      metrics: { cfgLoc: 30, engLoc: 700, power: { v: 'Tiered', tone: 'good' }, hazard: { v: 1, tone: 'good' } },
      scene: tieredScene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Choose the weakest language that fits',
      body: [
        `<ul class="takeaways">
          <li><b>Stay left on TAOUP Fig. 8.1:</b> start with data formats and regexes, add declarative or imperative DSLs only when needed, and embed interpreters last.</li>
          <li><b>Data specs first:</b> static formats like <code>sng</code> and borderline specs like <code>Glade</code> state <em>what</em> without loops, staying easy to audit.</li>
          <li><b>Imperative DSLs:</b> <code>fetchmailrc</code>, <code>troff</code>, and <code>bc</code>/<code>dc</code> add domain flow; <code>awk</code> shows the trap of a noncompact language in a narrow frame.</li>
          <li><b>Avoid accidental VMs:</b> bolting user functions and shell hooks onto a DSL breeds ad-hoc scoping and security bugs.</li>
          <li><b>Embed real languages rarely:</b> open-ended hosts like <code>Emacs</code> earn Lisp; TAOUP suggests Tcl, Python, or Guile (Pressroom uses sandboxed Lua) over ad-hoc VMs.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Macro Traps, Grammars &amp; Language vs Protocol</b>. Why textual macros corrupt quoting and scope, how formal grammars fix them, and when sending a program beats chatty RPC.' },
      metrics: { cfgLoc: 30, engLoc: 700, power: { v: 'Tiered', tone: 'good' }, hazard: { v: 1, tone: 'good' } },
      scene: tieredScene,
    },
  ],
};
