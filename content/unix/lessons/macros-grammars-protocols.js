import { box, log, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// The Pressroom cast: left-to-right template compilation (Steps 1–5) evolving into
// remote wire-language execution inside a bounded sandbox (Steps 6–10).
const templateSrc = (o = {}) => box(84, 185, 'Template src', { icon: 'file', tone: 'blue', sub: 'author rules', ...o });
const macroPass = (o = {}) => box(395, 185, 'm4 preprocessor', { icon: 'filter', tone: 'green', sub: 'text substitution', ...o });
const renderLocal = (o = {}) => box(695, 185, 'press-render', { icon: 'gear', tone: 'teal', sub: 'layout engine', ...o });
const traceProbe = (sub, o = {}) => box(395, 58, 'Trace / errors', { icon: 'search', tone: 'pink', sub, ...o });

const grammarSpec = (o = {}) => box(395, 56, 'Grammar spec', { icon: 'table', tone: 'violet', sub: 'tokens.l + rules.y', ...o });
const parserEngine = (o = {}) => box(395, 195, 'Parser engine', { icon: 'code', tone: 'teal', sub: 'syntax tree (AST)', ...o });

const frontendZone = (o = {}) => zone(395, 200, 355, 152, 'Frontend build', { tone: 'violet', sub: 'lex + yacc', ...o });
const lexBox = (o = {}) => box(302, 214, 'lex', { icon: 'filter', tone: 'green', sub: 'token scanner', ...o });
const yaccBox = (o = {}) => box(488, 214, 'yacc', { icon: 'code', tone: 'teal', sub: 'AST parser', ...o });

const appClient = (o = {}) => box(88, 185, 'Pressroom app', { icon: 'gear', tone: 'teal', ...o });
const wireQueue = (keys, o = {}) => log(395, 185, 'wire', { slots: 4, to: keys.length, keys, offsets: false, labelAt: 'top', tone: 'blue', ...o });
const printDaemon = (x, o = {}) => box(x, 185, 'Print daemon', { icon: 'service', tone: 'orange', ...o });
const sandboxZone = (o = {}) => zone(590, 185, 370, 158, 'Sandbox', { tone: 'amber', sub: 'no I/O · step cap', ...o });
const verifierBox = (o = {}) => box(484, 198, 'Verifier', { icon: 'shield', tone: 'amber', sub: 'safety check', ...o });

const infoPanel = (title, lines, o = {}) => panel(400, 385, title, lines, o);

const safeScene = scene(
  {
    appClient: appClient({ sub: '1 program · 1 RTT' }),
    wire: wireQueue(['E'], { x: 254, slots: 2, tone: 'green', sub: 'wire program' }),
    sandbox: sandboxZone(),
    verifier: verifierBox(),
    daemon: printDaemon(690, { y: 198, sub: 'VM · 10k steps', tags: [tag('bounded', 'green')] }),
    panel: infoPanel('Bounded wire execution', [
      '+ /box { ... } def   # verified',
      '+ example cap = 10,000 steps',
      '+ file & socket ops disabled',
      '# eBPF verifies; SQL sets timeouts',
    ]),
  },
  {
    toWire: link('appClient', 'wire', { label: 'program' }),
    toVerifier: link('wire', 'verifier', { label: 'verify' }),
    toDaemon: link('verifier', 'daemon', { label: 'run safe' }),
  },
  [
    { path: ['toWire', 'toVerifier', 'toDaemon'], kind: 'cmd', bounce: true, back: 'line', keys: ['E'], rate: 1.1 },
  ],
);

export default {
  id: 'macros-grammars-protocols',
  title: 'Macro Traps, Grammars & Language vs Protocol',
  summary: 'Why textual macros break quoting and scope, how grammars fix them, and when to send code on the wire.',
  minutes: 10,
  level: 'intermediate',
  metrics: [
    { key: 'macroBugs', label: 'Macro bugs', better: 'lower' },
    { key: 'clarity', label: 'Grammar clarity' },
    { key: 'rtts', label: 'Wire RTTs', better: 'lower' },
    { key: 'sandbox', label: 'Sandbox cost' },
  ],
  legend: ['cmd', 'line', 'diag', 'fail'],
  goals: [
    { text: 'Why textual macro expansion corrupts operator precedence', step: 2 },
    { text: 'How quoting leaks and re-expansion break macro hygiene', step: 3 },
    { text: 'How an explicit grammar replaces fragile ad-hoc macro hacks', step: 4 },
    { text: 'How lex and yacc parser generators compile declarative rules', step: 5 },
    { text: 'When to send a compact wire language instead of lockstep RPCs', step: 7 },
    { text: 'Why executable wire languages require a bounded sandbox', step: 9 },
  ],
  quiz: [
    {
      q: 'Pressroom defines <code>define(`SCALE\', `$1 * 10\')</code> in <code>m4</code> and an author writes <code>SCALE(2 + 3)</code>. Why does <code>press-render</code> compute <code>32</code> instead of <code>50</code>?',
      options: [
        'The preprocessor evaluates <code>2 + 3</code> lazily after calling the layout engine',
        'Textual macro expansion splices raw characters (<code>2 + 3 * 10</code>) with no grouping',
        'Macros cast integer expressions into floating-point registers during parsing',
      ],
      answer: 1,
      why: 'Macro processors like <code>m4</code> and the C preprocessor substitute text before parsing. Without syntax trees or parentheses around parameters, <code>*</code> binds tighter than <code>+</code> and turns <code>(2 + 3) * 10</code> into <code>2 + 3 * 10</code>.',
    },
    {
      q: 'Pressroom replaces its ad-hoc <code>m4</code> template shortcuts with <code>lex</code> and <code>yacc</code>. What distinct job does each generated stage handle?',
      options: [
        '<code>lex</code> executes template loops while <code>yacc</code> compresses output bytes',
        '<code>lex</code> enforces sandbox memory limits while <code>yacc</code> opens TCP sockets',
        '<code>lex</code> scans input into tokens while <code>yacc</code> parses rules into an AST',
        '<code>lex</code> strips comments from C code while <code>yacc</code> runs textual macro substitution',
      ],
      answer: 2,
      why: 'Unix splits lexical scanning from syntax analysis. A <code>lex</code> specification maps regexes to tokens, and a <code>yacc</code> specification parses those token streams against formal grammar rules to build a structured tree.',
    },
    {
      q: 'Over a high-latency link, Pressroom’s client currently sends 40 lockstep RPC commands (<code>MOVE</code>, <code>LINE</code>, <code>FILL</code>) to draw one page. Which design follows TAOUP’s advice on avoiding protocol round trips (Ch. 12)?',
      options: [
        'Send one PostScript-style page program so the daemon runs all 40 steps in 1 RTT',
        'Keep all 40 lockstep calls but wrap each command inside a larger XML envelope',
        'Pre-expand the 40 drawing calls with <code>m4</code> before sending each one sequentially',
      ],
      answer: 0,
      why: 'TAOUP Ch. 12 (p. 331) urges avoiding protocol round trips whenever possible, and Ch. 7 (p. 210) notes RPC latency hurts fine-grained loops. Sending a compact domain program (like PostScript or SQL) cuts 40 network round trips down to 1.',
    },
    {
      q: 'Pressroom switches to sending executable page programs over the network to its remote Print daemon. What new architectural cost must the team handle?',
      options: [
        'The client can no longer batch multiple drawing primitives into a single request',
        'Operators can no longer inspect network traffic using text tools like <code>curl</code>',
        'The server must switch from byte streams to kernel-enforced record files',
        'The daemon must sandbox the interpreter to cap steps, memory, and host I/O',
      ],
      answer: 3,
      why: 'Every wire language puts an interpreter on the receiving host. Without a strict sandbox (step caps, memory limits, and disabled filesystem/network ops), untrusted code can hang or compromise the server.',
    },
  ],
  steps: [
    {
      short: 'Macro start',
      chapter: 'setup',
      title: 'Textual macros promise fast template shortcuts',
      body: [
        'Pressroom authors want short layout helpers instead of repeating boilerplate width math and headers.',
        'To skip writing a parser, an engineer puts <code>m4</code> ahead of <code>press-render</code>. This <span class="term">macro expansion</span> performs blind text substitution, rewriting names into replacement strings before the engine sees syntax. In this illustrative pipeline, simple calls like <code>WIDTH(4, 5)</code> render with 0 bugs.',
      ],
      callout: { kind: 'insight', text: 'TAOUP Ch. 8 (<em>Macros — Beware!</em>, pp. 246–247; <code>m4</code>, p. 227) notes why macros tempt teams: they add syntax in a few lines with zero parser setup. All bug counts, line numbers, step caps, and RTT counts here are illustrative.' },
      metrics: { macroBugs: 0, clarity: 'Ad-hoc', rtts: null, sandbox: null },
      scene: scene(
        {
          src: templateSrc(),
          macro: macroPass(),
          engine: renderLocal(),
          panel: infoPanel('Clean m4 macro substitution', [
            '  define(`WIDTH\', `$1 + $2 * 2\')',
            '+ WIDTH(4, 5)  ->  4 + 5 * 2',
            '# looks harmless on simple args',
          ]),
        },
        {
          inLink: link('src', 'macro', { label: 'template' }),
          outLink: link('macro', 'engine', { label: 'expanded' }),
        },
        [{ path: ['inLink', 'outLink'], kind: 'line', rate: 0.9 }],
      ),
    },
    {
      short: 'Precedence',
      chapter: 'problem',
      title: 'Unparenthesized macros corrupt operator precedence',
      body: [
        'An author passes <code>SCALE(2 + 3)</code> to <code>define(`SCALE\', `$1 * 10\')</code> in <code>m4</code>. Because text substitution ignores operator precedence, it emits raw characters: <code>2 + 3 * 10</code>.',
        '<code>press-render</code> multiplies before adding and lays out <code>32</code> pixels instead of <code>50</code>. Illustrative Macro bugs jump to 2 with zero warnings.',
      ],
      callout: { kind: 'warn', text: 'Macros splice characters, not trees. One missing pair of parentheses silently corrupts math across callers.' },
      changes: ['~ Macro bugs 0 → 2', '~ Precedence bug in SCALE(2 + 3)', '~ press-render evaluates 32 instead of 50'],
      metrics: { macroBugs: { v: 2, tone: 'bad' }, clarity: 'Ad-hoc', rtts: null, sandbox: null },
      scene: scene(
        {
          src: templateSrc({ sub: 'SCALE(2 + 3)' }),
          macro: macroPass({ tone: 'red', tags: [tag('no AST', 'red')] }),
          engine: renderLocal({ tags: [tag('32 != 50', 'red')] }),
          panel: infoPanel('Operator precedence corruption', [
            '! define(`SCALE\', `$1 * 10\')',
            '! SCALE(2 + 3) -> 2 + 3 * 10',
            '! result: 32 (expected 50)',
            '# text splice ignores grouping',
          ]),
        },
        {
          inLink: link('src', 'macro', { label: 'SCALE(2 + 3)' }),
          outLink: link('macro', 'engine', { label: '2 + 3 * 10', style: 'fail', tone: 'red' }),
        },
        [
          { path: ['inLink'], kind: 'line', rate: 0.9 },
          { path: ['outLink'], kind: 'fail', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Hygiene',
      chapter: 'problem',
      title: 'Quoting leaks and re-expansion break macro hygiene',
      body: [
        'Nested templates trigger three deeper traps. Unquoted commas in <code>m4</code> split one title into two arguments, while a C preprocessor macro <code>MAX(i++, b)</code> can bump <code>i</code> twice.',
        'Worse, an inner temporary name silently collides with a caller’s variable. Diagnostic errors point at illustrative expanded line 412 instead of source line 9. Macro bugs reach 5, and clarity turns Opaque.',
      ],
      callout: { kind: 'warn', text: 'TAOUP (pp. 246–247) warns that macros cause precedence and double-evaluation surprises, and powerful ones like TeX get worse. Unlike CPP with <code>#line</code> directives, <code>m4</code> reports errors against the expanded text.' },
      changes: ['+ Trace / errors inspection', '~ Macro bugs 2 → 5', '~ Grammar clarity Ad-hoc → Opaque'],
      metrics: { macroBugs: { v: 5, tone: 'bad' }, clarity: { v: 'Opaque', tone: 'bad' }, rtts: null, sandbox: null },
      scene: scene(
        {
          src: templateSrc({ sub: 'nested macros' }),
          macro: macroPass({ tone: 'red', state: 'hot', tags: [tag('hygiene leak', 'red')] }),
          engine: renderLocal({ tags: [tag('bad scope', 'red')] }),
          probe: traceProbe('points at line 412, not 9'),
          panel: infoPanel('Quoting, re-expansion & scope leaks', [
            '! m4: TITLE(News, May) -> 2 args',
            '! CPP: MAX(i++,b) can bump i twice',
            '! m4 error at expanded line 412',
            '# no lexical scope or #line map',
          ]),
        },
        {
          inLink: link('src', 'macro', { label: 'nested input' }),
          outLink: link('macro', 'engine', { label: 'corrupt text', style: 'fail', tone: 'red' }),
          diagLink: link('macro', 'probe', { label: 'trace', style: 'dashed', fromSide: 't', toSide: 'b' }),
        },
        [
          { path: ['inLink'], kind: 'line', rate: 1.0 },
          { path: ['outLink'], kind: 'fail', rate: 1.0 },
          { path: ['diagLink'], kind: 'diag', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Grammar',
      chapter: 'solution',
      title: 'Replace ad-hoc macros with an explicit grammar',
      body: [
        'Pressroom deletes <code>m4</code> and defines an explicit <span class="term">grammar</span>: formal rules stating valid tokens and nested expression structure.',
        'The parser builds a syntax tree (AST) where <code>SCALE(2 + 3)</code> stays <code>Mul(Add(2, 3), 10)</code>. Errors cite exact source lines, Macro bugs drop to 0, and clarity turns Explicit.',
      ],
      callout: { kind: 'tip', text: 'A formal grammar separates syntax from evaluation, preventing precedence bugs and accidental name capture.' },
      changes: ['− m4 preprocessor', '− Trace / errors', '+ Grammar spec', '+ Parser engine', '~ Macro bugs 5 → 0', '~ Grammar clarity Opaque → Explicit'],
      metrics: { macroBugs: 0, clarity: 'Explicit', rtts: null, sandbox: null },
      scene: scene(
        {
          src: templateSrc({ sub: 'layout source', y: 195 }),
          spec: grammarSpec(),
          parser: parserEngine(),
          engine: renderLocal({ y: 195, sub: 'receives AST' }),
          panel: infoPanel('Formal grammar & syntax tree', [
            '+ expr : expr "+" term | term ;',
            '+ SCALE(2 + 3) -> Mul(Add(2,3),10)',
            '+ error cites line 9, col 14',
            '# AST preserves grouping & scope',
          ]),
        },
        {
          inLink: link('src', 'parser', { label: 'source text' }),
          specLink: link('spec', 'parser', { label: 'rules', style: 'dashed', fromSide: 'b', toSide: 't' }),
          outLink: link('parser', 'engine', { label: 'typed AST' }),
        },
        [{ path: ['inLink', 'outLink'], kind: 'line', rate: 1.0 }],
      ),
    },
    {
      short: 'lex & yacc',
      chapter: 'technique',
      title: 'Generate the scanner and parser with lex and yacc',
      body: [
        'Hand-rolling nested state machines takes hundreds of brittle lines. Under the Rule of Generation, Pressroom feeds its spec to a <span class="term">parser generator</span>: a tool compiling declarative rules into lexer or parser code.',
        'Unix pairs <code>lex</code> (scanning regexes in <code>tokens.l</code>) with <code>yacc</code> (parsing <code>rules.y</code>), per TAOUP Ch. 15 (pp. 392–395). In Pressroom’s illustrative build, 120 spec lines generate ~2 kLOC and Clarity reaches Generated.',
      ],
      callout: { kind: 'insight', text: 'Modern <code>flex</code> and <code>bison</code> keep the <code>lex</code>/<code>yacc</code> split; Tree-sitter generates scanner and parser together from one grammar file.' },
      changes: ['+ Frontend build', '+ lex', '+ yacc', '− Parser engine', '~ Grammar clarity Explicit → Generated'],
      metrics: { macroBugs: 0, clarity: 'Generated', rtts: null, sandbox: null },
      scene: scene(
        {
          src: templateSrc({ sub: 'layout source', y: 214 }),
          spec: grammarSpec({ y: 54 }),
          frontend: frontendZone(),
          lex: lexBox(),
          yacc: yaccBox(),
          engine: renderLocal({ y: 214, sub: 'receives AST' }),
          panel: infoPanel('Generated frontend (TAOUP Ch. 15)', [
            '+ tokens.l -> lex  -> scanner.c',
            '+ rules.y  -> yacc -> parser.c',
            '# e.g. 120-line spec -> ~2 kLOC',
            '# clean split: tokens vs syntax',
          ]),
        },
        {
          inLink: link('src', 'lex', { label: 'chars' }),
          lexToYacc: link('lex', 'yacc', { label: 'tokens' }),
          specLink: link('spec', 'frontend', { label: 'generates', style: 'dashed', fromSide: 'b', toSide: 't' }),
          outLink: link('yacc', 'engine', { label: 'AST' }),
        },
        [{ path: ['inLink', 'lexToYacc', 'outLink'], kind: 'line', rate: 1.0 }],
      ),
    },
    {
      short: 'Chatty RPC',
      chapter: 'problem',
      title: 'Lockstep application protocols choke on round trips',
      body: [
        'Next, Pressroom moves rendering to a remote Print daemon over a WAN. A lockstep protocol sends one RPC per primitive: <code>MOVE</code>, <code>LINE</code>, <code>FILL</code>, and <code>TEXT</code>.',
        'Even an illustrative 6-step figure burns 6 round trips while the client stalls between replies. Wire RTTs hit 6.',
      ],
      callout: { kind: 'warn', text: 'TAOUP Ch. 12 (p. 331) urges avoiding protocol round trips whenever possible. Ch. 7 (p. 210) warns that synchronous RPCs pay network latency on every loop turn.' },
      changes: ['− Template src', '− Grammar spec', '− Frontend build', '− lex', '− yacc', '− press-render', '+ Pressroom app', '+ wire', '+ Print daemon', '~ Wire RTTs → 6', '~ Sandbox cost → None'],
      metrics: { macroBugs: 0, clarity: 'Generated', rtts: { v: 6, tone: 'bad' }, sandbox: 'None' },
      scene: scene(
        {
          appClient: appClient({ sub: '6 RPCs queued' }),
          wire: wireQueue(['A', 'B', 'C', 'D'], { tone: 'red', sub: '6 RTTs lockstep' }),
          daemon: printDaemon(685, { sub: 'remote renderer', tags: [tag('6 RTT stalls', 'red')] }),
          panel: infoPanel('Lockstep drawing protocol', [
            '! > MOVE 10 20   -> +OK (RTT 1)',
            '! > LINE 90 20   -> +OK (RTT 2)',
            '! > FILL #222    -> +OK (RTT 3)',
            '! 6 round trips for 1 page box',
          ]),
        },
        {
          toWire: link('appClient', 'wire', { label: '1 cmd/RTT' }),
          toDaemon: link('wire', 'daemon', { label: 'wait reply', style: 'dashed', tone: 'red' }),
        },
        [{ path: ['toWire', 'toDaemon'], kind: 'cmd', bounce: true, back: 'line', rate: 0.6 }],
      ),
    },
    {
      short: 'Wire code',
      chapter: 'solution',
      title: 'Send a compact wire language program in one trip',
      body: [
        'Instead of 6 lockstep calls, Pressroom sends one script in a <span class="term">wire language</span>. This compact domain language crosses the network for local execution at the receiver.',
        '<b>PostScript</b> sends a full drawing program to a printer; <b>SQL</b> sends a declarative query to a database. Illustrative Wire RTTs drop from 6 to 1 (TAOUP Ch. 12, p. 331), while Sandbox cost becomes Needed.',
      ],
      callout: { kind: 'insight', text: 'Sending a small program runs loops and math next to the canvas, avoiding protocol round trips (Ch. 12, p. 331; Ch. 7, p. 210).' },
      changes: ['~ Wire RTTs 6 → 1', '~ Sandbox cost None → Needed', '+ 1 compact wire program replaces 6 RPCs'],
      metrics: { macroBugs: 0, clarity: 'Generated', rtts: 1, sandbox: 'Needed' },
      scene: scene(
        {
          appClient: appClient({ sub: '1 program · 1 RTT' }),
          wire: wireQueue(['E'], { tone: 'green', sub: '1 program · 1 RTT' }),
          daemon: printDaemon(685, { sub: 'PostScript / SQL', tags: [tag('1 RTT', 'green')] }),
          panel: infoPanel('Wire language examples', [
            '+ PostScript: 10 20 moveto 90 20 lineto',
            '+ SQL: SELECT id FROM pages;',
            '+ 6 drawing ops in 1 round trip',
            '# runs loops locally on daemon',
          ]),
        },
        {
          toWire: link('appClient', 'wire', { label: 'program' }),
          toDaemon: link('wire', 'daemon', { label: 'exec 1×' }),
        },
        [{ path: ['toWire', 'toDaemon'], kind: 'cmd', bounce: true, back: 'line', keys: ['E'], rate: 1.1 }],
      ),
    },
    {
      short: 'Exploit',
      chapter: 'problem',
      title: 'Running untrusted code on the server invites exploits',
      body: [
        'Power on the wire carries a sharp hazard. A buggy template or hostile client transmits an infinite loop or a host file read directly to the Print daemon.',
        'Because the daemon executes the incoming program inside its own process with no guardrails, CPU spikes to 100% and host files sit exposed. Sandbox cost becomes Exposed.',
      ],
      callout: { kind: 'warn', text: 'An unsandboxed wire language turns every network endpoint into remote code execution or a one-packet denial of service.' },
      changes: ['~ Malicious loop sent to Print daemon', '~ Sandbox cost Needed → Exposed'],
      metrics: { macroBugs: 0, clarity: 'Generated', rtts: 1, sandbox: { v: 'Exposed', tone: 'bad' } },
      scene: scene(
        {
          appClient: appClient({ sub: 'untrusted input', tags: [tag('loop payload', 'amber')] }),
          wire: wireQueue(['F'], { cells: { 0: 'abort' }, tone: 'red', sub: 'hostile script' }),
          daemon: printDaemon(685, { state: 'hot', tone: 'red', sub: 'CPU 100% · leak', tags: [tag('DoS / RCE', 'red')] }),
          panel: infoPanel('Unsandboxed wire interpreter', [
            '! { } loop                  % hang',
            '! (/etc/passwd) (r) file    % read',
            '! daemon CPU hits 100%, hangs',
            '# raw interpreter trusts caller',
          ]),
        },
        {
          toWire: link('appClient', 'wire', { label: 'loop script' }),
          toDaemon: link('wire', 'daemon', { label: 'unbounded', style: 'fail', tone: 'red' }),
        },
        [{ path: ['toWire', 'toDaemon'], kind: 'fail', rate: 1.1 }],
      ),
    },
    {
      short: 'Sandbox',
      chapter: 'tradeoff',
      title: 'Bound the wire language with a strict sandbox',
      body: [
        'Pressroom locks the Print daemon inside a <b>Sandbox</b> behind a Verifier. It strips file and network primitives, caps memory, and aborts runs past an illustrative 10,000 steps.',
        '<b>eBPF</b> goes further: its static verifier proves termination and memory safety before the kernel loads the bytecode. Maintaining a verifier and bounded runtime is permanent Sandbox cost.',
      ],
      callout: { kind: 'tip', text: 'Keep wire languages as weak as possible. Verified eBPF proves termination before it runs; SQL needs statement timeouts, because recursive CTEs can loop forever.' },
      changes: ['+ Sandbox', '+ Verifier', '~ Print daemon bounded to 10k steps', '~ Sandbox cost Exposed → Bounded'],
      metrics: { macroBugs: 0, clarity: 'Generated', rtts: 1, sandbox: 'Bounded' },
      scene: safeScene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'What to remember',
      body: [
        `<ul class="takeaways">
          <li>Textual <b>macro expansion</b> (<code>m4</code>, C <code>#define</code>) splices raw strings without syntax trees, corrupting precedence, quoting, and scope.</li>
          <li>An explicit <b>grammar</b> captures nested expression structure in an AST so grouping and source line errors stay exact.</li>
          <li><b>Parser generators</b> (<code>lex</code> + <code>yacc</code>) compile concise regex and grammar specs into reliable scanners and parsers.</li>
          <li>When lockstep RPCs stall over WANs, a compact <b>wire language</b> (PostScript, SQL) packs loops and operations into 1 round trip.</li>
          <li>Every wire language carries a <b>sandbox</b> cost: verify code, strip dangerous I/O, and cap memory and execution steps.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Data-Driven Programming (Rule of Representation)</b>. Folding messy conditional branches into declarative tables that simple engines can drive.' },
      metrics: { macroBugs: 0, clarity: 'Generated', rtts: 1, sandbox: 'Bounded' },
      scene: safeScene,
    },
  ],
};
