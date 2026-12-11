import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// The Pressroom cast: left-to-right document classification and configuration flow.
const draftSrc = (sub, o = {}) => box(98, 212, 'Draft input', { icon: 'file', tone: 'blue', sub, ...o });
const mimeStage = (sub, o = {}) => box(395, 212, 'press-mime', { icon: 'filter', tone: 'green', sub, ...o });
const engineBox = (label, sub, o = {}) => box(395, 212, label, { icon: 'gear', tone: 'teal', sub, ...o });
const tableBox = (label, sub, o = {}) => box(395, 56, label, { icon: 'table', tone: 'violet', sub, ...o });
const routeOut = (label, sub, o = {}) => box(695, 212, label, { icon: 'box', tone: 'teal', sub, ...o });

const splitScene = scene(
  {
    dataTbl: box(136, 95, 'Facts tables', { icon: 'table', tone: 'violet', sub: '40 rows · weights' }),
    tblEng: box(400, 95, 'Table engine', { icon: 'gear', tone: 'teal', sub: '60 LOC loop' }),
    dataOut: box(664, 95, 'Classified', { icon: 'filter', tone: 'green', sub: 'MIME & spam' }),
    flowIn: box(136, 232, 'Webhook trigger', { icon: 'service', tone: 'orange', sub: 'auth & retry' }),
    flowCode: box(400, 232, 'Workflow code', { icon: 'code', tone: 'blue', sub: '80 LOC · 8 branches', tags: [tag('explicit flow', 'green')] }),
    flowOut: box(664, 232, 'Delivered', { icon: 'box', tone: 'teal', sub: 'clear recovery' }),
    guide: panel(400, 392, 'Rule of Representation boundary', [
      '+ Facts & weights -> tables (40 rows)',
      '+ Schemas & UI    -> introspection',
      '+ Branching flow  -> readable code',
      '# 140 LOC total, 3 min typical edit',
    ]),
  },
  {
    d1: link('dataTbl', 'tblEng', { label: 'drive' }),
    d2: link('tblEng', 'dataOut', { label: 'emit' }),
    f1: link('flowIn', 'flowCode', { label: 'trigger' }),
    f2: link('flowCode', 'flowOut', { label: 'dispatch' }),
  },
  [
    { path: ['d1', 'd2'], kind: 'line', rate: 1.0 },
    { path: ['f1', 'f2'], kind: 'cmd', rate: 0.9 },
  ],
);

export default {
  id: 'data-driven',
  title: 'Data-Driven Programming (Rule of Representation)',
  summary: 'Fold domain knowledge into tables and weights so program logic stays small, clear, and easy to change.',
  minutes: 10,
  level: 'beginner',
  metrics: [
    { key: 'branches', label: 'Logic branches', better: 'lower' },
    { key: 'codeLoc', label: 'Code size', unit: 'LOC', better: 'lower' },
    { key: 'rows', label: 'Data rows' },
    { key: 'editMin', label: 'Change time', unit: 'min', better: 'lower' },
  ],
  legend: ['line', 'cmd', 'diag', 'fail'],
  goals: [
    { text: 'Why large branching chains become a brittle maze', step: 2 },
    { text: 'How data-driven programming folds knowledge into a lookup table', step: 3 },
    { text: 'How ascii replaces conditional checks with a 128-row table', step: 4 },
    { text: 'How statistical token weights adapt spam filters in data', step: 5 },
    { text: 'How metaclass introspection builds UIs from one schema', step: 7 },
    { text: 'When complex branching control flow fails in flat tables', step: 8 },
  ],
  quiz: [
    {
      q: 'Pressroom’s <code>press-mime</code> classifier has 40 <code>if/else</code> branches mapping extensions to handlers. Under the Rule of Representation, how should you refactor it?',
      options: [
        'Inline every MIME handler directly into one giant <code>switch</code> statement',
        'Split each extension check into its own separate compiled C binary',
        'Store the 40 extension mappings in a lookup table read by a small loop',
        'Embed a full JavaScript interpreter just to parse file extensions',
      ],
      answer: 2,
      why: 'The Rule of Representation folds static domain facts into data structures. A 40-row table driven by one short loop keeps the code small and lets you add formats without touching control logic.',
    },
    {
      q: 'How do Eric Raymond’s <code>ascii</code> utility and a Bayesian spam filter apply the same design principle?',
      options: [
        'Both store domain facts or token weights in data so a fixed engine stays simple',
        'Both avoid data tables and encode all rules as nested conditional statements',
        'Both require recompiling the C binary whenever a single word weight changes',
        'Both use runtime metaclass introspection to generate graphical dialog boxes',
      ],
      answer: 0,
      why: 'Both separate volatile domain facts from invariant code: <code>ascii</code> keeps 128 character rows in a table, and spam filters store learned token weights in data rather than hardcoded rules.',
    },
    {
      q: 'Why does <code>fetchmailconf</code> use runtime introspection and a metaclass descriptor instead of hand-coding UI widgets for every option?',
      options: [
        'Introspection strips comments from shell pipelines so <code>grep</code> runs faster',
        'Metaclasses compile Python UI callbacks into static machine instructions',
        'Hand-coded widgets cannot display integer or boolean fields in a window',
        'Deriving widgets from one config schema prevents UI and engine drift',
      ],
      answer: 3,
      why: 'When UI forms duplicate config fields by hand, every new option drifts out of sync. Inspecting one schema descriptor with introspection keeps the UI and core options aligned automatically.',
    },
    {
      q: 'Pressroom’s webhook delivery needs exponential backoff, conditional auth refresh, and error recovery. Why is a flat lookup table a poor fit here?',
      options: [
        'Lookup tables cannot store numeric retry counts or timeout values cleanly',
        'Packing stateful branching flow into cryptic table flags hides intent',
        'Data-driven tables only work in interpreted languages like Python or Lisp',
        'Adding more rows to a table always increases compiled binary code size',
      ],
      answer: 1,
      why: 'Tables excel at uniform facts, weights, and field schemas. Encoding nested branches and multi-step recovery in cryptic table flags builds a fragile mini-interpreter that is harder to read than code.',
    },
  ],
  steps: [
    {
      short: 'Four rules',
      chapter: 'setup',
      title: 'Pressroom starts with four clean MIME checks',
      body: [
        'Pressroom’s <code>press-mime</code> filter inspects incoming draft extensions and routes each file to the right formatter.',
        'At launch it handles four formats (<code>.md</code>, <code>.txt</code>, <code>.png</code>, <code>.svg</code>) in 60 LOC. Four simple branches take about 5 min to edit.',
      ],
      callout: { kind: 'insight', text: 'Small conditional chains look harmless at four formats, before rules and edge cases multiply.' },
      metrics: { branches: 4, codeLoc: 60, rows: 0, editMin: 5 },
      scene: scene(
        {
          src: draftSrc('4 file formats'),
          mime: mimeStage('60 LOC · 4 branches'),
          out: routeOut('Formatter', 'routes 4 types'),
          code: panel(400, 396, 'press-mime (4 formats)', [
            'if (ext == ".md")  return MARKDOWN;',
            'if (ext == ".txt") return PLAIN;',
            'if (ext == ".png") return RASTER;',
            '# 4 branches, 60 LOC, easy to read',
          ]),
        },
        {
          s2m: link('src', 'mime', { label: 'file' }),
          m2o: link('mime', 'out', { label: 'type' }),
        },
        [{ path: ['s2m', 'm2o'], kind: 'line', rate: 1.0 }],
      ),
    },
    {
      short: 'Branch maze',
      chapter: 'problem',
      title: 'Forty formats turn press-mime into a branching maze',
      body: [
        'Over two years, Pressroom adds 40 file formats, archive checks, and lint exceptions. Developers keep appending nested <code>if/else</code> blocks straight into C.',
        'Logic branches swell to 48, Code size hits 900 LOC, and Change time climbs to 45 min because every new format duplicates rules across parsers.',
      ],
      callout: { kind: 'warn', text: 'Mixing domain facts directly into control flow turns every small data update into a risky code edit and recompile.' },
      changes: [
        '~ press-mime bloats to 48 branches (900 LOC)',
        '+ press-lint duplicates format branches',
        '~ press-mime (4 formats) → Branching if/else maze',
        '~ Logic branches 4 → 48',
        '~ Code size 60 → 900 LOC',
        '~ Change time 5 → 45 min',
      ],
      metrics: { branches: { v: 48, tone: 'bad' }, codeLoc: { v: 900, tone: 'bad' }, rows: 0, editMin: { v: 45, tone: 'bad' } },
      scene: scene(
        {
          src: draftSrc('40 file formats'),
          mime: mimeStage('900 LOC · 48 br', { x: 302, tone: 'red', state: 'hot', tags: [tag('brittle maze', 'red')] }),
          lint: box(515, 212, 'press-lint', { icon: 'filter', tone: 'red', sub: 'duplicated rules' }),
          out: routeOut('Formatter', 'drift errors', { x: 710, tags: [tag('mismatched', 'red')] }),
          code: panel(400, 396, 'Branching if/else maze (900 LOC)', [
            '! if (ext == ".webp") { ... }',
            '! else if (ext == ".avif") { ... }',
            '! // repeated again in press-lint',
            '! 48 branches, 45 min per format',
          ]),
        },
        {
          s2m: link('src', 'mime', { label: 'file' }),
          m2l: link('mime', 'lint', { label: 'check', tone: 'red' }),
          l2o: link('lint', 'out', { label: 'drift', style: 'fail', tone: 'red' }),
        },
        [
          { path: ['s2m', 'm2l'], kind: 'line', rate: 1.0 },
          { path: ['l2o'], kind: 'fail', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Lookup table',
      chapter: 'solution',
      title: 'Fold knowledge into a lookup table',
      body: [
        'TAOUP Ch. 1 (p. 42) states the Rule of Representation: fold knowledge into data so program logic can be stupid and robust. This style is <span class="term">data-driven programming</span>, where invariant code reads domain rules from declarative structures.',
        'Pressroom replaces the 48 branches with a <span class="term">lookup table</span>, a structured table mapping input keys directly to actions. Data rows hold all 40 formats, Code size shrinks to 60 LOC, Logic branches drop to 3, and Change time falls to 2 min.',
      ],
      callout: { kind: 'tip', text: 'Rule of Representation: humans spot patterns in a clean 40-row table far faster than across 900 lines of nested conditionals.' },
      changes: [
        '− press-mime',
        '− press-lint',
        '+ mime.tbl (40 rows)',
        '+ press-engine (60 LOC)',
        '~ Branching if/else maze → Table-driven engine (60 LOC)',
        '~ Logic branches 48 → 3',
        '~ Code size 900 → 60 LOC',
        '~ Data rows 0 → 40',
        '~ Change time 45 → 2 min',
      ],
      metrics: { branches: 3, codeLoc: 60, rows: 40, editMin: 2 },
      scene: scene(
        {
          src: draftSrc('40 file formats'),
          tbl: tableBox('mime.tbl', '40 rows · SPOT data', { tags: [tag('data holds rules', 'green')] }),
          eng: engineBox('press-engine', '60 LOC · 3 branches'),
          out: routeOut('Formatter', '100% synced'),
          code: panel(400, 396, 'Table-driven engine (60 LOC)', [
            '+ {".md",   "text/markdown", MD  }',
            '+ {".webp", "image/webp",    IMG }',
            '> for (row in mime_tbl) match(ext);',
            '# 1 table serves mime & lint (SPOT)',
          ]),
        },
        {
          s2e: link('src', 'eng', { label: 'file' }),
          t2e: link('tbl', 'eng', { label: 'rules', style: 'dashed', fromSide: 'b', toSide: 't', labelAt: 0.65 }),
          e2o: link('eng', 'out', { label: 'route' }),
        },
        [
          { path: ['s2e', 'e2o'], kind: 'line', rate: 1.1 },
          { path: ['t2e'], kind: 'cmd', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'ascii tool',
      chapter: 'technique',
      title: 'Case study: ascii replaces checks with a 128-row table',
      body: [
        'TAOUP Ch. 9 (pp. 251–252) highlights Eric Raymond’s <code>ascii</code> utility. Instead of coding branches for decimal, hex, octal, and control aliases, it keeps all 128 characters in one table.',
        'A tiny engine of 120 LOC and 4 branches searches and formats those 128 Data rows. Adding an alias means adding one string in data, taking 1 min.',
      ],
      callout: { kind: 'insight', text: 'In <code>ascii</code>, the table IS the specification. The small loop simply matches input keys and prints matching fields.' },
      changes: [
        '− Draft input',
        '− mime.tbl',
        '− press-engine',
        '− Formatter',
        '+ CLI query',
        '+ ascii.tbl (128 rows)',
        '+ ascii (120 LOC)',
        '+ Terminal output',
        '~ Table-driven engine (60 LOC) → ascii character table (TAOUP Ch. 9)',
        '~ Logic branches 3 → 4',
        '~ Code size 60 → 120 LOC',
        '~ Data rows 40 → 128',
        '~ Change time 2 → 1 min',
      ],
      metrics: { branches: { v: 4, tone: 'good' }, codeLoc: { v: 120, tone: 'good' }, rows: 128, editMin: 1 },
      scene: scene(
        {
          query: box(96, 212, 'CLI query', { icon: 'user', tone: 'slate', sub: 'ascii 0x1b | ESC' }),
          tbl: tableBox('ascii.tbl', '128 rows · aliases', { tags: [tag('pure data', 'violet')] }),
          eng: engineBox('ascii', '120 LOC · 4 branches'),
          out: box(695, 212, 'Terminal output', { icon: 'file', tone: 'blue', sub: 'dec · hex · oct · name' }),
          code: panel(400, 396, 'ascii character table (TAOUP Ch. 9)', [
            '+ 0x0A  10  012  LF   "line feed"',
            '+ 0x1B  27  033  ESC  "escape"',
            '> print_entry(table[code]);',
            '# 128 entries, 1 min alias edit',
          ]),
        },
        {
          q2e: link('query', 'eng', { label: 'key' }),
          t2e: link('tbl', 'eng', { label: '128 rows', style: 'dashed', fromSide: 'b', toSide: 't', labelAt: 0.65 }),
          e2o: link('eng', 'out', { label: 'format' }),
        },
        [
          { path: ['q2e', 'e2o'], kind: 'line', rate: 1.0 },
          { path: ['t2e'], kind: 'cmd', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Spam score',
      chapter: 'technique',
      title: 'Statistical token weights adapt spam filters in data',
      body: [
        'TAOUP Ch. 9 (pp. 252–253) extends this idea to Bayesian spam filtering. Hardcoding keyword rules fails as attackers constantly invent new phrasing.',
        'Pressroom’s <code>press-spam</code> scores incoming drafts using 2,500 Data rows of learned token weights. Code size stays 85 LOC with 3 branches, while retraining weights takes 1 min.',
      ],
      callout: { kind: 'tip', text: 'When rules must evolve from real traffic, store numeric weights in data so learning updates the table, not your source code.' },
      changes: [
        '− CLI query',
        '− ascii.tbl',
        '− ascii',
        '− Terminal output',
        '+ Incoming draft',
        '+ weights.db (2,500 rows)',
        '+ press-spam (85 LOC)',
        '+ Publish queue',
        '~ ascii character table (TAOUP Ch. 9) → Bayesian token weights (TAOUP Ch. 9)',
        '~ Logic branches 4 → 3',
        '~ Code size 120 → 85 LOC',
        '~ Data rows 128 → 2,500',
      ],
      metrics: { branches: 3, codeLoc: 85, rows: 2500, editMin: 1 },
      scene: scene(
        {
          draft: draftSrc('incoming post', { icon: 'mail', tone: 'orange' }),
          weights: tableBox('weights.db', '2,500 token rows', { icon: 'db', tags: [tag('trained data', 'green')] }),
          spam: engineBox('press-spam', '85 LOC · 3 branches', { icon: 'filter', tone: 'teal' }),
          queue: routeOut('Publish queue', 'spam < 0.90', { icon: 'box', tone: 'green' }),
          code: panel(400, 396, 'Bayesian token weights (TAOUP Ch. 9)', [
            '+ "diff"     -> 0.04  (ham token)',
            '+ "jackpot"  -> 0.99  (spam token)',
            '> score = combine(weights[tok]);',
            '# retrain table in 1 min, 0 code edits',
          ]),
        },
        {
          d2s: link('draft', 'spam', { label: 'tokens' }),
          w2s: link('weights', 'spam', { label: 'weights', style: 'dashed', fromSide: 'b', toSide: 't', labelAt: 0.65 }),
          s2q: link('spam', 'queue', { label: 'score' }),
        },
        [
          { path: ['d2s', 's2q'], kind: 'line', rate: 1.1 },
          { path: ['w2s'], kind: 'cmd', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'UI drift',
      chapter: 'problem',
      title: 'Hand-coded UI forms drift from the core schema',
      body: [
        'Now Pressroom needs a visual configurator (<code>press-ui</code>) for its 40 core settings. An engineer writes separate widget callbacks and validators for every field by hand.',
        'Code size balloons to 640 LOC with 42 branches, while Data rows sit at 40. Adding a new core setting forces hunting through UI forms, pushing Change time to 35 min.',
      ],
      callout: { kind: 'warn', text: 'Duplicating schema knowledge inside GUI callbacks breaks SPOT: adding one field breaks validation or hides options.' },
      changes: [
        '− Incoming draft',
        '− weights.db',
        '− press-spam',
        '− Publish queue',
        '+ Operator',
        '+ config.tbl (40 rows)',
        '+ press-ui (640 LOC)',
        '+ press-core',
        '~ Bayesian token weights (TAOUP Ch. 9) → Hand-coded UI callbacks (640 LOC)',
        '~ Logic branches 3 → 42',
        '~ Code size 85 → 640 LOC',
        '~ Data rows 2,500 → 40',
        '~ Change time 1 → 35 min',
      ],
      metrics: { branches: { v: 42, tone: 'bad' }, codeLoc: { v: 640, tone: 'bad' }, rows: 40, editMin: { v: 35, tone: 'bad' } },
      scene: scene(
        {
          user: box(96, 212, 'Operator', { icon: 'user', tone: 'slate', sub: 'edits config' }),
          cfg: tableBox('config.tbl', '40 schema rows', { sub: '40 rows · core' }),
          ui: box(395, 212, 'press-ui', { icon: 'layers', tone: 'red', state: 'hot', sub: '640 LOC · 42 branches', tags: [tag('schema drift', 'red')] }),
          core: engineBox('press-core', 'rejects stale key', { x: 695, tone: 'red', tags: [tag('out of sync', 'red')] }),
          code: panel(400, 396, 'Hand-coded UI callbacks (640 LOC)', [
            '! form.addInt("margin", 0, 100);',
            '! form.addBool("draft");',
            '! // forgot new "timeout" field!',
            '! 42 branches, 35 min per field',
          ]),
        },
        {
          u2ui: link('user', 'ui', { label: 'edit' }),
          c2ui: link('cfg', 'ui', { label: 'ignored', style: 'fail', tone: 'red', fromSide: 'b', toSide: 't' }),
          ui2c: link('ui', 'core', { label: 'bad keys', style: 'fail', tone: 'red' }),
        },
        [
          { path: ['u2ui'], kind: 'cmd', rate: 0.9 },
          { path: ['ui2c'], kind: 'fail', rate: 1.0 },
        ],
      ),
    },
    {
      short: 'Introspect',
      chapter: 'solution',
      title: 'Metaclass introspection builds UIs from one schema',
      body: [
        'TAOUP Ch. 9 (pp. 253–259) shows how <code>fetchmailconf</code> solved this in Python. It uses <span class="term">introspection</span>, a program’s ability to inspect its own object types and fields at runtime.',
        'It defines fields via a <span class="term">metaclass</span>, a descriptor template controlling how config objects expose their schema. Now <code>press-ui</code> builds widgets from the 40 Data rows, shrinking Code size to 110 LOC, Logic branches to 5, and Change time to 2 min.',
      ],
      callout: { kind: 'insight', text: 'In <code>fetchmailconf</code>, adding a field to the schema descriptor creates its widget, help text, and serializer in one shot.' },
      changes: [
        '− config.tbl',
        '+ Schema metaclass (40 rows)',
        '~ press-ui uses runtime introspection (640 → 110 LOC)',
        '~ press-core stays synced',
        '~ Hand-coded UI callbacks (640 LOC) → fetchmailconf pattern (TAOUP Ch. 9)',
        '~ Logic branches 42 → 5',
        '~ Code size 640 → 110 LOC',
        '~ Change time 35 → 2 min',
      ],
      metrics: { branches: 5, codeLoc: 110, rows: 40, editMin: 2 },
      scene: scene(
        {
          user: box(96, 212, 'Operator', { icon: 'user', tone: 'slate', sub: 'edits config' }),
          meta: tableBox('Schema metaclass', '40 rows · field types', { icon: 'registry', tags: [tag('SPOT schema', 'green')] }),
          ui: box(395, 212, 'press-ui', { icon: 'layers', tone: 'violet', sub: '110 LOC · 5 branches', tags: [tag('auto-built UI', 'green')] }),
          core: engineBox('press-core', '100% synced', { x: 695 }),
          code: panel(400, 396, 'fetchmailconf pattern (TAOUP Ch. 9)', [
            '+ map = (("margin", Int), ("draft", Bool))',
            '> for name, typ in obj.__dict__:',
            '>   ui.add_widget(name, typ);',
            '# 110 LOC total, 2 min schema edit',
          ]),
        },
        {
          u2ui: link('user', 'ui', { label: 'edit' }),
          m2ui: link('meta', 'ui', { label: 'inspect', style: 'dashed', fromSide: 'b', toSide: 't', labelAt: 0.65 }),
          ui2c: link('ui', 'core', { label: 'valid cfg' }),
        },
        [
          { path: ['u2ui', 'ui2c'], kind: 'cmd', rate: 1.0 },
          { path: ['m2ui'], kind: 'line', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Table trap',
      chapter: 'tradeoff',
      title: 'Complex branching control flow fails in flat tables',
      body: [
        'Encouraged by earlier wins, an engineer forces webhook retries, token refresh, and fallback logic into a 64-row flat table. Each row packs numeric flags and callback strings.',
        'Code size reads 95 LOC and Logic branches read 2, yet Change time jumps to 28 min. Every step now hides state transitions behind opaque flag combinations.',
      ],
      callout: { kind: 'warn', text: 'Data-driven design fails when a table pretends to be a programming language: cryptic flags bury control flow instead of clarifying it.' },
      changes: [
        '− Operator',
        '− Schema metaclass',
        '− press-ui',
        '− press-core',
        '+ Webhook event',
        '+ workflow.tbl (64 rows)',
        '+ Table interpreter (95 LOC)',
        '+ Target peer',
        '~ fetchmailconf pattern (TAOUP Ch. 9) → Over-tabled workflow (28 min debug)',
        '~ Logic branches 5 → 2',
        '~ Code size 110 → 95 LOC',
        '~ Data rows 40 → 64',
        '~ Change time 2 → 28 min',
      ],
      metrics: { branches: { v: 2, tone: 'warn' }, codeLoc: { v: 95, tone: 'warn' }, rows: 64, editMin: { v: 28, tone: 'bad' } },
      scene: scene(
        {
          ev: box(96, 212, 'Webhook event', { icon: 'service', tone: 'orange', sub: 'auth + retry' }),
          tbl: tableBox('workflow.tbl', '64 rows · cryptic flags', { tone: 'red', state: 'hot', tags: [tag('hidden logic', 'red')] }),
          eng: engineBox('Table interpreter', '95 LOC · 2 branches', { tone: 'amber', tags: [tag('opaque flow', 'amber')] }),
          peer: routeOut('Target peer', 'wrong retry path', { tone: 'red', tags: [tag('hard to debug', 'red')] }),
          code: panel(400, 396, 'Over-tabled workflow (28 min debug)', [
            '! S_401 | flg=0x1A | next=7 | fn="ref"',
            '! S_503 | flg=0x0C | next=3 | fn="bck"',
            '! control flow buried in bitmasks',
            '# flat tables choke on complex state',
          ]),
        },
        {
          e2i: link('ev', 'eng', { label: 'event' }),
          t2i: link('tbl', 'eng', { label: 'flags', tone: 'red', style: 'dashed', fromSide: 'b', toSide: 't', labelAt: 0.65 }),
          i2p: link('eng', 'peer', { label: 'misroute', style: 'fail', tone: 'red' }),
        },
        [
          { path: ['e2i'], kind: 'cmd', rate: 0.9 },
          { path: ['t2i'], kind: 'diag', rate: 0.9 },
          { path: ['i2p'], kind: 'fail', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Right split',
      chapter: 'insight',
      title: 'Keep facts in tables and branching flow in code',
      body: [
        'Pressroom splits the boundary cleanly. MIME mappings, token weights, and config schemas stay in 40 Data rows, while webhook auth and retry logic live in 80 LOC of explicit code.',
        'Total Code size is 140 LOC across 8 readable Logic branches, and Change time settles at 3 min. Data holds the facts; code holds the control flow.',
      ],
      callout: { kind: 'insight', text: 'Rule of Representation is not “put everything in tables.” Put uniform facts in data so genuine control flow stays short and clear.' },
      changes: [
        '− Webhook event',
        '− workflow.tbl',
        '− Table interpreter',
        '− Target peer',
        '+ Facts tables (40 rows)',
        '+ Table engine (60 LOC)',
        '+ Classified',
        '+ Webhook trigger (auth & retry)',
        '+ Workflow code (80 LOC)',
        '+ Delivered',
        '~ Over-tabled workflow (28 min debug) → Rule of Representation boundary',
        '~ Logic branches 2 → 8',
        '~ Code size 95 → 140 LOC',
        '~ Data rows 64 → 40',
        '~ Change time 28 → 3 min',
      ],
      metrics: { branches: { v: 8, tone: 'good' }, codeLoc: { v: 140, tone: 'good' }, rows: 40, editMin: 3 },
      scene: splitScene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Fold knowledge into data, keep flow in code',
      body: [
        `<ul class="takeaways">
          <li><b>Rule of Representation:</b> use <b>data-driven programming</b> so invariant loops read volatile domain facts from data structures.</li>
          <li><b>Lookup tables:</b> replacing 48 <code>if/else</code> branches with a table like <code>ascii</code>’s 128-row spec shrinks code and prevents drift.</li>
          <li><b>Statistical weights:</b> Bayesian spam filters adapt to new attacks by updating numeric token tables rather than rewriting conditionals.</li>
          <li><b>Metaclass introspection:</b> tools like <code>fetchmailconf</code> inspect one schema descriptor to build UIs without manual duplication.</li>
          <li><b>Know the boundary:</b> keep uniform facts in tables, and leave complex branching workflows in clear, explicit code.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Code Generation &amp; Single Source of Truth</b>. Generating parsers, CLI help, validators, and docs from one canonical schema so nothing drifts.' },
      metrics: { branches: { v: 8, tone: 'good' }, codeLoc: { v: 140, tone: 'good' }, rows: 40, editMin: 3 },
      scene: splitScene,
    },
  ],
};
