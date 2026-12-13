import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// The Pressroom cast: left-to-right document classification and configuration flow.
const draftSrc = (sub, o = {}) => box(98, 212, 'Draft input', { icon: 'file', tone: 'blue', sub, ...o });
const mimeStage = (sub, o = {}) => box(395, 212, 'press-mime', { icon: 'filter', tone: 'green', sub, ...o });
const engineBox = (label, sub, o = {}) => box(395, 212, label, { icon: 'gear', tone: 'teal', sub, ...o });
const tableBox = (label, sub, o = {}) => box(395, 56, label, { icon: 'table', tone: 'violet', sub, ...o });
const routeOut = (label, sub, o = {}) => box(695, 212, label, { icon: 'box', tone: 'teal', sub, ...o });

const splitScene = scene(
  {
    dataTbl: box(136, 95, 'Facts tables', { icon: 'table', tone: 'violet', sub: '2,580 rows · 3 tables' }),
    tblEng: box(400, 95, 'Table engines', { icon: 'gear', tone: 'teal', sub: '255 LOC · 11 br (illus.)' }),
    dataOut: box(664, 95, 'Classified', { icon: 'filter', tone: 'green', sub: 'MIME · spam · UI' }),
    flowIn: box(136, 232, 'Webhook trigger', { icon: 'service', tone: 'orange', sub: 'auth & retry' }),
    flowCode: box(400, 232, 'Workflow code', { icon: 'code', tone: 'blue', sub: '80 LOC · 8 br (illus.)', tags: [tag('explicit flow', 'green')] }),
    flowOut: box(664, 232, 'Delivered', { icon: 'box', tone: 'teal', sub: 'clear recovery' }),
    guide: panel(400, 392, 'Rule of Representation boundary', [
      '+ MIME, spam, config -> tables (2,580 rows)',
      '+ Table engines      -> 255 LOC, 11 br',
      '+ Complex recovery   -> readable code (80 LOC)',
      '# Illustrative total: 335 LOC · 3 min edit',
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
    { text: 'How introspection and metaclass tricks avoid duplicating schemas', step: 7 },
    { text: 'When flat tables turn into cryptic ad-hoc interpreters', step: 8 },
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
      why: 'Both separate volatile domain facts from invariant code: <code>ascii</code> stores character name strings in a 128-row table while code computes radixes, and spam filters store learned token weights in data.',
    },
    {
      q: 'Why did <code>fetchmailconf</code> use <code>--configdump</code> plus a generic introspective copier instead of a second Python parser?',
      options: [
        'Python lacks string primitives able to split colon-delimited records',
        'The <code>--configdump</code> flag automatically lays out every Tkinter window',
        'Generic copiers compile Python class attributes into static machine code',
        'A second parser would duplicate the grammar and drift out of sync',
      ],
      answer: 3,
      why: 'Reusing <code>fetchmail --configdump</code> honors SPOT by keeping one parser. A generic <code>copy_instance</code> helper then uses introspection on <code>__dict__</code> to populate live objects without rewriting grammar rules.',
    },
    {
      q: 'Pressroom’s webhook retry table packs opaque hex bitmasks and unnamed jump indices with no schema validation. Why does this data-driven design fail?',
      options: [
        'Lookup tables cannot represent integer timeouts or state names',
        'Cryptic unvalidated flags turn the table into an ad-hoc interpreter',
        'Data-driven tables only execute inside interpreted Python scripts',
        'Every extra table row adds duplicate machine instructions to code',
      ],
      answer: 1,
      why: 'Named, validated state tables often beat hand-coded branches (TAOUP p. 250). Trouble hits when tables grow into undocumented ad-hoc interpreters full of magic flags that hide intent.',
    },
  ],
  steps: [
    {
      short: 'Four rules',
      chapter: 'setup',
      title: 'Pressroom starts with four clean MIME checks',
      body: [
        'Pressroom’s <code>press-mime</code> filter inspects incoming draft extensions and routes each file to the right formatter.',
        'At launch it handles four formats (<code>.md</code>, <code>.txt</code>, <code>.png</code>, <code>.svg</code>) in an illustrative 60 LOC. Four simple branches take about 5 min to edit.',
      ],
      callout: { kind: 'insight', text: 'Small conditional chains look harmless at four formats, before rules and edge cases multiply.' },
      metrics: { branches: 4, codeLoc: 60, rows: 0, editMin: 5 },
      scene: scene(
        {
          src: draftSrc('4 file formats'),
          mime: mimeStage('60 LOC · 4 br (illus.)'),
          out: routeOut('Formatter', 'routes 4 types'),
          code: panel(400, 396, 'press-mime (4 formats)', [
            'if (ext == ".md")  return MARKDOWN;',
            'if (ext == ".txt") return PLAIN;',
            'if (ext == ".png") return RASTER;',
            '# illustrative: 4 branches, 60 LOC',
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
        'In this illustrative failure, Logic branches swell to 48, Code size hits 900 LOC, and Change time climbs to 45 min.',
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
          src: draftSrc('40 file formats', { x: 82 }),
          mime: mimeStage('900 LOC · 48 br (illus.)', { x: 295, tone: 'red', state: 'hot', tags: [tag('brittle maze', 'red')] }),
          lint: box(515, 212, 'press-lint', { icon: 'filter', tone: 'red', sub: 'duplicated rules' }),
          out: routeOut('Formatter', 'drift errors', { x: 718, tags: [tag('mismatched', 'red')] }),
          code: panel(400, 396, 'Branching if/else maze (900 LOC)', [
            '! if (ext == ".webp") { ... }',
            '! else if (ext == ".avif") { ... }',
            '! // repeated again in press-lint',
            '! 48 br, 45 min/format (illustrative)',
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
        'Pressroom replaces the 48 branches with a <span class="term">lookup table</span>, a structured table mapping input keys directly to actions. Illustrative Data rows hold 40 formats, Code size shrinks to 60 LOC, Logic branches drop to 3, and Change time falls to 2 min.',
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
          eng: engineBox('press-engine', '60 LOC · 3 br (illus.)'),
          out: routeOut('Formatter', '100% synced'),
          code: panel(400, 396, 'Table-driven engine (60 LOC)', [
            '+ {".md",   "text/markdown", MD  }',
            '+ {".webp", "image/webp",    IMG }',
            '> for (row in mime_tbl) match(ext);',
            '# 1 table serves mime & lint (illus.)',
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
        'TAOUP Ch. 9 (pp. 251–252) highlights Eric Raymond’s <code>ascii</code> utility. Instead of a 128-branch case statement, <code>ascii</code> keeps each character’s names (official, C escape, slang) in one <code>nametable</code>.',
        'Code only navigates those 128 Data rows and computes decimal, hex, and octal conversions on the fly. In this illustrative view, Code size is 120 LOC, Logic branches 4, and Change time 1 min.',
      ],
      callout: { kind: 'insight', text: 'In <code>ascii</code>, <code>nametable</code> separates fast-changing slang aliases from stable code that navigates entries and computes radixes.' },
      changes: [
        '− Draft input',
        '− mime.tbl',
        '− press-engine',
        '− Formatter',
        '+ CLI query',
        '+ nametable (128 rows)',
        '+ ascii (120 LOC illus.)',
        '+ Terminal output',
        '~ Table-driven engine (60 LOC) → ascii nametable (TAOUP Ch. 9)',
        '~ Logic branches 3 → 4',
        '~ Code size 60 → 120 LOC',
        '~ Data rows 40 → 128',
        '~ Change time 2 → 1 min',
      ],
      metrics: { branches: { v: 4, tone: 'good' }, codeLoc: { v: 120, tone: 'good' }, rows: 128, editMin: 1 },
      scene: scene(
        {
          query: box(96, 212, 'CLI query', { icon: 'user', tone: 'slate', sub: 'ascii 0x1b | ESC' }),
          tbl: tableBox('nametable', '128 rows · name strings', { tags: [tag('names only', 'violet')] }),
          eng: engineBox('ascii', '120 LOC · 4 br (illus.)'),
          out: box(695, 212, 'Terminal output', { icon: 'file', tone: 'blue', sub: 'dec · hex · oct · name' }),
          code: panel(400, 396, 'ascii nametable (TAOUP Ch. 9)', [
            '+ "HT",  "\\t", "horizontal tab"',
            '+ "LF",  "\\n", "line feed", "newline"',
            '> idx = lookup(key); fmt_radix(idx);',
            '# 128 name rows; 120 LOC/4 br illus.',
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
        'In this illustrative setup, <code>press-spam</code> scores incoming drafts with 2,500 Data rows of token weights. Code size stays 85 LOC with 3 Logic branches, while retraining takes 1 min.',
      ],
      callout: { kind: 'tip', text: 'When rules must evolve from real traffic, store numeric weights in data so learning updates the table, not your source code.' },
      changes: [
        '− CLI query',
        '− nametable',
        '− ascii',
        '− Terminal output',
        '+ Incoming draft',
        '+ weights.db (2,500 rows)',
        '+ press-spam (85 LOC)',
        '+ Publish queue',
        '~ ascii nametable (TAOUP Ch. 9) → Bayesian token weights (TAOUP Ch. 9)',
        '~ Logic branches 4 → 3',
        '~ Code size 120 → 85 LOC',
        '~ Data rows 128 → 2,500',
      ],
      metrics: { branches: 3, codeLoc: 85, rows: 2500, editMin: 1 },
      scene: scene(
        {
          draft: draftSrc('incoming post', { icon: 'mail', tone: 'orange' }),
          weights: tableBox('weights.db', '2,500 token rows', { icon: 'db', tags: [tag('trained data', 'green')] }),
          spam: engineBox('press-spam', '85 LOC · 3 br (illus.)', { icon: 'filter', tone: 'teal' }),
          queue: routeOut('Publish queue', 'spam < 0.90', { icon: 'box', tone: 'green' }),
          code: panel(400, 396, 'Bayesian token weights (TAOUP Ch. 9)', [
            '+ "diff"     -> 0.04  (ham token)',
            '+ "jackpot"  -> 0.99  (spam token)',
            '> score = combine(weights[tok]);',
            '# illustrative: 85 LOC, 1 min retrain',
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
        'Illustrative Code size balloons to 640 LOC with 42 Logic branches, Data rows stay 40, and Change time hits 35 min.',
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
          ui: box(395, 212, 'press-ui', { icon: 'layers', tone: 'red', state: 'hot', sub: '640 LOC · 42 br (illus.)', tags: [tag('schema drift', 'red')] }),
          core: engineBox('press-core', 'rejects stale key', { x: 695, tone: 'red', tags: [tag('out of sync', 'red')] }),
          code: panel(400, 396, 'Hand-coded UI callbacks (640 LOC)', [
            '! form.addInt("margin", 0, 100);',
            '! form.addBool("draft");',
            '! // forgot new "timeout" field!',
            '! 42 br, 35 min/field (illustrative)',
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
      title: 'Introspection avoids duplicating schemas and UI forms',
      body: [
        'TAOUP Ch. 9 (pp. 253–259) shows how <code>fetchmailconf</code> reused <code>fetchmail --configdump</code> instead of writing a second Python parser. Its 40-line generic <code>copy_instance</code> uses <span class="term">introspection</span>, a program’s ability to inspect its own object types and fields at runtime.',
        'TAOUP calls this <span class="term">metaclass</span> hacking, its loose name for introspective tricks; strictly, a metaclass is the class of a class. Pressroom extends that idea so <code>press-ui</code> inspects the 40 Data rows directly. In this illustrative run, Code size drops to 110 LOC, Logic branches to 5, and Change time to 2 min.',
      ],
      callout: { kind: 'insight', text: '<code>fetchmailconf</code> reused <code>--configdump</code> and <code>copy_instance</code> to avoid a second parser; Pressroom extends that introspection to inspect schema rows for <code>press-ui</code>.' },
      changes: [
        '~ config.tbl inspected directly as SPOT schema',
        '~ press-ui uses runtime introspection (640 → 110 LOC)',
        '~ press-core stays synced',
        '~ Hand-coded UI callbacks (640 LOC) → Introspection (TAOUP Ch. 9 & press-ui)',
        '~ Logic branches 42 → 5',
        '~ Code size 640 → 110 LOC',
        '~ Change time 35 → 2 min',
      ],
      metrics: { branches: 5, codeLoc: 110, rows: 40, editMin: 2 },
      scene: scene(
        {
          user: box(96, 212, 'Operator', { icon: 'user', tone: 'slate', sub: 'edits config' }),
          cfg: tableBox('config.tbl', '40 rows · SPOT schema', { icon: 'registry', tags: [tag('single truth', 'green')] }),
          ui: box(395, 212, 'press-ui', { icon: 'layers', tone: 'violet', sub: '110 LOC · 5 br (illus.)', tags: [tag('introspects schema', 'green')] }),
          core: engineBox('press-core', '100% synced', { x: 695 }),
          code: panel(400, 396, 'Introspection (TAOUP Ch. 9 & press-ui)', [
            '# fetchmailconf: --configdump + copy_instance',
            '+ if k in cls.__dict__: setattr(obj, k, v)',
            '> for name, typ in obj.__dict__.items():',
            '>   ui.add_widget(name, typ)',
            '# press-ui extension · illustrative 110 LOC',
          ]),
        },
        {
          u2ui: link('user', 'ui', { label: 'edit' }),
          c2ui: link('cfg', 'ui', { label: 'inspect', style: 'dashed', fromSide: 'b', toSide: 't', labelAt: 0.65 }),
          ui2c: link('ui', 'core', { label: 'valid cfg' }),
        },
        [
          { path: ['u2ui', 'ui2c'], kind: 'cmd', rate: 1.0 },
          { path: ['c2ui'], kind: 'line', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Table trap',
      chapter: 'tradeoff',
      title: 'Flat tables fail when they become cryptic interpreters',
      body: [
        'TAOUP Ch. 9 (p. 250) notes that named state tables often beat rigid branching code. Trouble starts when a webhook table grows into an undocumented ad-hoc interpreter.',
        'Packing 64 rows of cryptic hex flags without names or validation repeats the accidental-minilanguage trap (Ch. 8, pp. 216, 243). In this illustrative trap, Code size is 95 LOC and Logic branches 2, yet Change time jumps to 28 min.',
      ],
      callout: { kind: 'warn', text: 'A clean named state table beats nested branches, but an undocumented table full of magic flags becomes an unmaintainable interpreter.' },
      changes: [
        '− Operator',
        '− config.tbl',
        '− press-ui',
        '− press-core',
        '+ Webhook event',
        '+ workflow.tbl (64 rows)',
        '+ Table interpreter (95 LOC)',
        '+ Target peer',
        '~ Introspection (TAOUP Ch. 9 & press-ui) → Ad-hoc table interpreter (28 min debug)',
        '~ Logic branches 5 → 2',
        '~ Code size 110 → 95 LOC',
        '~ Data rows 40 → 64',
        '~ Change time 2 → 28 min',
      ],
      metrics: { branches: { v: 2, tone: 'warn' }, codeLoc: { v: 95, tone: 'warn' }, rows: 64, editMin: { v: 28, tone: 'bad' } },
      scene: scene(
        {
          ev: box(96, 212, 'Webhook event', { icon: 'service', tone: 'orange', sub: 'auth + retry' }),
          tbl: tableBox('workflow.tbl', '64 rows · cryptic flags', { tone: 'red', state: 'hot', tags: [tag('no names / checks', 'red')] }),
          eng: engineBox('Table interpreter', '95 LOC · 2 br (illus.)', { tone: 'amber', tags: [tag('opaque flow', 'amber')] }),
          peer: routeOut('Target peer', 'wrong retry path', { tone: 'red', tags: [tag('hard to debug', 'red')] }),
          code: panel(400, 396, 'Ad-hoc table interpreter (28 min debug)', [
            '! S_401 | flg=0x1A | next=7 | fn="ref"',
            '! S_503 | flg=0x0C | next=3 | fn="bck"',
            '! no named states, no schema checks',
            '# trap: cryptic ad-hoc minilanguage',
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
      title: 'Separate readable rule tables from complex recovery code',
      body: [
        'Pressroom pairs its 2,580 Data rows (40 MIME, 2,500 spam, 40 config) with small engines totaling 255 LOC and 11 branches. Webhook recovery adds 80 LOC and 8 branches of explicit code.',
        'Illustrative totals are Code size 335 LOC, Logic branches 19, and Change time 3 min. Data holds the rules and transitions; keep it readable and validated.',
      ],
      callout: { kind: 'insight', text: 'Rule of Representation shifts complexity from code to readable, validated data (including named state tables), while leaving multi-step recovery in clear code.' },
      changes: [
        '− Webhook event',
        '− workflow.tbl',
        '− Table interpreter',
        '− Target peer',
        '+ Facts tables (2,580 rows)',
        '+ Table engines (255 LOC)',
        '+ Classified (MIME, spam & UI)',
        '+ Webhook trigger (auth & retry)',
        '+ Workflow code (80 LOC)',
        '+ Delivered',
        '~ Ad-hoc table interpreter (28 min debug) → Rule of Representation boundary',
        '~ Logic branches 2 → 19',
        '~ Code size 95 → 335 LOC',
        '~ Data rows 64 → 2,580',
        '~ Change time 28 → 3 min',
      ],
      metrics: { branches: { v: 19, tone: 'good' }, codeLoc: { v: 335, tone: 'good' }, rows: 2580, editMin: 3 },
      scene: splitScene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Fold knowledge into data, keep flow in code',
      body: [
        `<ul class="takeaways">
          <li><b>Rule of Representation:</b> use <b>data-driven programming</b> so invariant loops read volatile domain facts from data structures.</li>
          <li><b>Lookup tables:</b> replacing branching chains with a structured table (such as <code>ascii</code>’s 128-row <code>nametable</code>) shrinks code and prevents drift.</li>
          <li><b>Statistical weights:</b> Bayesian spam filters adapt to new attacks by updating numeric token tables rather than rewriting conditionals.</li>
          <li><b>Introspection &amp; “metaclass” tricks:</b> <code>fetchmailconf</code> combined <code>--configdump</code> with <code>copy_instance</code> to avoid a second parser; Pressroom extends that idea to drive UIs.</li>
          <li><b>Know the boundary:</b> data can hold rules and named transitions, provided it stays readable and validated instead of turning into a cryptic ad-hoc interpreter.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Code Generation &amp; Single Source of Truth</b>. Generating parsers, CLI help, validators, and docs from one canonical schema so nothing drifts.' },
      metrics: { branches: { v: 19, tone: 'good' }, codeLoc: { v: 335, tone: 'good' }, rows: 2580, editMin: 3 },
      scene: splitScene,
    },
  ],
};
