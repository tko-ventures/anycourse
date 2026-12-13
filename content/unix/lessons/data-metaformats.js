import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// The Pressroom cast: a data file on the left, a parser or pipe in the middle,
// Pressroom core on the right, and a live format snippet panel below.
const src = (label, o = {}) => box(100, 175, label, { icon: 'file', tone: 'blue', ...o });
const parser = (label, o = {}) => box(392, 175, label, { icon: 'filter', tone: 'green', ...o });
const dst = (o = {}) => box(690, 175, 'press-core', { icon: 'gear', tone: 'teal', ...o });
const sample = (title, lines, o = {}) => panel(392, 385, title, lines, o);

const inFile = (o = {}) => link('src', 'parser', { label: 'read', ...o });
const toCore = (o = {}) => link('parser', 'dst', { label: 'records', ...o });

// Step 10–11: right-sized format family chooser inside one zone.
const formatsZone = (o = {}) => zone(392, 175, 270, 250, 'Format family', { tone: 'green', sub: 'simplest first', ...o });
const dsvBox = (o = {}) => box(392, 108, 'DSV (6 LOC)', { icon: 'table', tone: 'green', sub: 'flat rows · awk', ...o });
const jarBox = (o = {}) => box(392, 184, 'RFC 822 / Jar', { icon: 'file', tone: 'teal', sub: 'k:v blocks · %%', ...o });
const ndBox = (o = {}) => box(392, 260, 'TOML / NDJSON', { icon: 'layers', tone: 'violet', sub: 'nested · stream', ...o });

const chooserScene = scene(
  {
    src: src('Pressroom data', { icon: 'split', sub: 'by data shape' }),
    formats: formatsZone(),
    dsvBox: dsvBox(),
    jarBox: jarBox(),
    ndBox: ndBox(),
    dst: dst({ sub: 'clean tools' }),
    sample: sample('Format chooser', [
      '+ Flat table    -> DSV (6 LOC)',
      '+ Sparse fields -> Record-Jar',
      '+ Nested config -> TOML / JSON',
      '+ Stream trees  -> NDJSON',
      '! Complex trees -> XML (no grep)',
    ], { y: 402 }),
  },
  {
    toDsv: link('src', 'dsvBox', { label: 'flat', fromSide: 'r', toSide: 'l', fromShift: -12, labelAt: 0.72 }),
    toJar: link('src', 'jarBox', { label: 'blocks', fromSide: 'r', toSide: 'l', labelAt: 0.72 }),
    toNd: link('src', 'ndBox', { label: 'trees', fromSide: 'r', toSide: 'l', fromShift: 12, labelAt: 0.72 }),
    dsvOut: link('dsvBox', 'dst', { fromSide: 'r', toSide: 'l', toShift: -12 }),
    jarOut: link('jarBox', 'dst', { fromSide: 'r', toSide: 'l' }),
    ndOut: link('ndBox', 'dst', { fromSide: 'r', toSide: 'l', toShift: 12 }),
  },
  [
    { paths: [['toDsv', 'dsvOut'], ['toNd', 'ndOut']], kind: 'line', rate: 1.4 },
    { path: ['toJar', 'jarOut'], kind: 'cmd', rate: 0.7 },
  ],
);

export default {
  id: 'data-metaformats',
  title: 'Data File Metaformats: DSV to Trees',
  summary: 'Match each data shape to the simplest text metaformat, from flat DSV lines to record-jar, TOML, and NDJSON.',
  minutes: 11,
  level: 'intermediate',
  metrics: [
    { key: 'parserLoc', label: 'Parser code', unit: 'LOC', better: 'lower' },
    { key: 'escapeBugs', label: 'Escaping bugs', better: 'lower' },
    { key: 'depth', label: 'Nesting depth' },
    { key: 'fit', label: 'Tooling fit' },
  ],
  legend: ['line', 'cmd', 'diag', 'fail'],
  goals: [
    { text: 'Why flat DSV works on simple tables and breaks on colons or newlines', step: 2 },
    { text: 'How RFC 822 headers protect colons and folded lines', step: 3 },
    { text: 'How record-jar stacks variable records with %% separators', step: 4 },
    { text: 'Why nested trees bloat XML parsers and escaping', step: 6 },
    { text: 'Why NDJSON restores line-oriented Unix streaming', step: 9 },
    { text: 'How to match data shape to the simplest metaformat', step: 10 },
  ],
  quiz: [
    {
      q: 'Pressroom stores author IDs and names in a colon-delimited DSV file parsed by <code>awk -F:</code>. A writer enters a bio containing <code>Part 1: Pipes</code>. What happens?',
      options: [
        'awk splits the extra colon into an unintended extra column',
        'awk automatically quotes any field containing a second colon',
        'The kernel rejects the write because DSV files lock schemas',
      ],
      answer: 0,
      why: 'DSV filters split strictly on the delimiter character. A raw colon inside a field shifts every later column unless you add escaping or move to a richer format.',
    },
    {
      q: 'Pressroom needs one catalog file holding hundreds of records, where most entries omit optional fields and some bios span several lines. Which metaformat fits best with a tiny parser?',
      options: [
        'Colon-separated DSV with trailing empty delimiters',
        'Record-jar header blocks separated by %% lines',
        'Full XML DOM trees with custom entity escapes',
      ],
      answer: 1,
      why: 'A <b>record-jar</b> stacks header-style blocks separated by <code>%%</code>. Optional fields drop out cleanly, and folded lines hold multi-line text without padding empty colons.',
    },
    {
      q: 'An operator runs <code>tail -f events.json | jq \'select(.level=="warn")\'</code> while Pressroom appends to a multi-line JSON array. Why does the pipe fail?',
      options: [
        'JSON cannot represent nested arrays or boolean flags',
        'Unix pipes require closing brackets before reading line one',
        'jq cannot emit a value until the array’s closing ] arrives',
      ],
      answer: 2,
      why: 'A whole-file JSON array is incomplete until its closing <code>]</code> arrives, so <code>jq</code> stalls. Switching to <b>NDJSON</b> places one complete object on each line so <code>grep</code>, <code>tail -f</code>, and <code>jq</code> stream cleanly.',
    },
    {
      q: 'Pressroom’s theme engine reads a flat table of 12 color names and hex codes, never nested and free of colons or newlines. Which format follows Unix’s Rule of Simplicity?',
      options: [
        'An XML document with explicit opening and closing tags',
        'A multi-line JSON document wrapped in one root array',
        'An INI file repeating one section per hex color code',
        'A plain DSV or TSV file read directly by awk or cut',
      ],
      answer: 3,
      why: 'Pick the simplest metaformat that fits the data shape. Flat, delimiter-free tables need only DSV or TSV, avoiding XML parser bloat or JSON array overhead.',
    },
  ],
  steps: [
    {
      short: 'DSV',
      chapter: 'setup',
      title: 'Flat tables start with colon-separated lines',
      body: [
        'Pressroom needs an author table mapping handle, full name, role, and directory, modeled on Unix <code>/etc/passwd</code>. Instead of inventing custom binary offsets, it picks a <span class="term">metaformat</span>: a reusable text syntax convention for structuring data files.',
        'It starts with <span class="term">DSV</span> (Delimiter-Separated Values), where each line is one record and colons split fields. A 6-line <code>awk</code> script parses every row.',
      ],
      callout: { kind: 'tip', text: 'TAOUP lists <code>/etc/passwd</code>, <code>/etc/group</code>, and <code>/etc/inittab</code> as classic DSV files that work well with <code>cut</code> and <code>awk -F:</code>.' },
      metrics: { parserLoc: 6, escapeBugs: 0, depth: 1, fit: 'High' },
      scene: scene(
        {
          src: src('authors.dsv', { sub: 'colon-delimited' }),
          parser: parser('awk -F:', { sub: '6 LOC script' }),
          dst: dst({ sub: 'author index' }),
          sample: sample('authors.dsv (DSV)', [
            'ada:Ada Lovelace:editor:/ed',
            'ken:Ken Thompson:writer:/wr',
            '# 1 line = 1 flat record',
          ]),
        },
        { inFile: inFile(), toCore: toCore() },
        [{ path: ['inFile', 'toCore'], kind: 'line', rate: 1 }],
      ),
    },
    {
      short: 'Delimiter',
      chapter: 'problem',
      title: 'Colons and newlines break flat DSV fields',
      body: [
        'Writers soon ask to store a short bio inside <code>authors.dsv</code>. One bio includes <code>Pipes: Part 1</code>, and another author pastes a two-line note.',
        '<code>awk -F:</code> splits the extra colon into a phantom extra column, and the newline cuts one author across two broken lines.',
        'TAOUP’s answer is a backslash escape (<code>\\:</code>): one special case for the parser, unlike CSV’s quoting rules. Yet plain <code>cut -d:</code> and <code>awk -F:</code> ignore escapes.',
      ],
      callout: { kind: 'warn', text: 'Fields that regularly hold colons or multi-line text outgrow plain <code>cut</code> and <code>awk -F:</code> pipelines and need a richer format.' },
      changes: ['~ authors.dsv gains colons and newlines', '~ awk -F: misparses shifted columns', '~ Escaping bugs 0 → 2', '~ Tooling fit High → Broken'],
      metrics: { parserLoc: 6, escapeBugs: { v: 2, tone: 'bad' }, depth: 1, fit: { v: 'Broken', tone: 'bad' } },
      scene: scene(
        {
          src: src('authors.dsv', { sub: 'colons + newlines', tags: [tag('unescaped :', 'amber')] }),
          parser: parser('awk -F:', { tone: 'red', state: 'hot', sub: 'column shift', tags: [tag('split error', 'red')] }),
          dst: dst({ state: 'down', sub: 'corrupt rows', tags: [tag('2 bugs', 'red')] }),
          sample: sample('Broken DSV parse', [
            '! ada:Ada L:editor:/ed:Pipes: Part 1',
            '!   -> 6 cols, expected 5!',
            '! ken:Line 1         -> cut off!',
            '! plain cut/awk ignore \\: escapes',
          ]),
        },
        { inFile: inFile(), toCore: toCore({ style: 'fail', label: 'corrupt' }) },
        [
          { path: ['inFile', 'toCore'], kind: 'fail', rate: 1.1 },
          { path: ['inFile'], kind: 'diag', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'RFC 822',
      chapter: 'solution',
      title: 'RFC 822 headers protect colons and folded lines',
      body: [
        'For single-article metadata (<code>article.hdr</code>), Pressroom switches to <span class="term">RFC 822</span> format: the Internet mail and HTTP convention of <code>Key: Value</code> header lines.',
        'Only the first colon separates key from value, so colons inside titles stay intact. Long fields wrap onto indented continuation lines, and a single blank line separates headers from unstructured body text.',
      ],
      callout: { kind: 'tip', text: 'Debian <code>control</code> files, HTTP, and email share RFC 822 structure: flat named fields, easy for humans to edit and short parsers to read.' },
      changes: ['~ authors.dsv → article.hdr (RFC 822)', '~ awk -F: → hdr-parse (18 LOC)', '~ press-core recovered', '~ Escaping bugs 2 → 0', '~ Tooling fit Broken → Good'],
      metrics: { parserLoc: 18, escapeBugs: 0, depth: 1, fit: 'Good' },
      scene: scene(
        {
          src: src('article.hdr', { sub: 'RFC 822 headers' }),
          parser: parser('hdr-parse', { sub: '18 LOC · folded' }),
          dst: dst({ sub: 'article meta' }),
          sample: sample('article.hdr (RFC 822)', [
            'Title: Pipes: Part 2',
            'Summary: Folded bio line',
            '  continues with leading space',
            '# blank line starts body',
          ]),
        },
        { inFile: inFile({ label: 'headers' }), toCore: toCore({ label: 'k:v + body' }) },
        [{ path: ['inFile', 'toCore'], kind: 'cmd', rate: 1 }],
      ),
    },
    {
      short: 'Record-Jar',
      chapter: 'technique',
      title: 'Record-jar stacks variable records with %% separators',
      body: [
        'RFC 822 handles one document per file, yet Pressroom needs a multi-author catalog where some entries omit optional keys or add custom fields.',
        'Pressroom adopts what TAOUP calls <span class="term">record-jar</span>: RFC 822-style records separated by <code>%%</code> lines, the separator borrowed from the cookie-jar files of <code>fortune</code>.',
      ],
      callout: { kind: 'insight', text: 'Unlike DSV, where missing fields still need empty delimiters, a record-jar simply omits absent keys and parses cleanly in 24 lines of <code>awk</code>.' },
      changes: ['~ article.hdr → catalog.jar (%%)', '~ hdr-parse → jar-parse (24 LOC)', '~ Parser code 18 → 24 LOC'],
      metrics: { parserLoc: 24, escapeBugs: 0, depth: 1, fit: 'Good' },
      scene: scene(
        {
          src: src('catalog.jar', { sub: '%% separated' }),
          parser: parser('jar-parse', { sub: '24 LOC · %% split' }),
          dst: dst({ sub: 'catalog records' }),
          sample: sample('catalog.jar (Record-Jar)', [
            'Author: Ada',
            'Bio: Pipes: Part 1',
            '%%',
            'Author: Ken',
            '# missing Role needs no colons',
          ]),
        },
        { inFile: inFile({ label: '%% jar' }), toCore: toCore() },
        [{ path: ['inFile', 'toCore'], kind: 'line', rate: 1.1 }],
      ),
    },
    {
      short: 'INI',
      chapter: 'tradeoff',
      title: 'INI groups settings, yet stops at two levels',
      body: [
        'Next, Pressroom’s publisher needs grouped output settings in <code>press.ini</code>. The INI style organizes <code>key = value</code> pairs under bracketed <code>[section]</code> headings, keeping two-level configs tidy in 28 lines of parser code.',
        'That two-level layout cannot cleanly express deeper nested theme rules or arrays without ugly numbered keys like <code>rule1.font</code>.',
      ],
      callout: { kind: 'tip', text: 'Git config and systemd units use INI-like sections because flat grouped settings stay readable without deeper nesting.' },
      changes: ['~ catalog.jar → press.ini', '~ jar-parse → ini-parse (28 LOC)', '+ press-core notes depth limit', '~ Parser code 24 → 28 LOC', '~ Nesting depth 1 → 2', '~ Tooling fit Good → Tight'],
      metrics: { parserLoc: 28, escapeBugs: 0, depth: 2, fit: 'Tight' },
      scene: scene(
        {
          src: src('press.ini', { sub: '[section] config' }),
          parser: parser('ini-parse', { sub: '28 LOC · depth 2' }),
          dst: dst({ sub: 'settings table', tags: [tag('no nested lists', 'amber')] }),
          sample: sample('press.ini (INI sections)', [
            '[pdf]',
            'margin = 12mm',
            '! rule1.font = Serif  # flat hack',
            '! rule2.font = Mono   # no arrays',
          ]),
        },
        { inFile: inFile({ label: 'sections' }), toCore: toCore({ label: 'flat map' }) },
        [
          { path: ['inFile', 'toCore'], kind: 'cmd', rate: 0.9 },
          { path: ['toCore'], kind: 'diag', rate: 0.4 },
        ],
      ),
    },
    {
      short: 'XML',
      chapter: 'problem',
      title: 'Nested trees bloat XML parsers and escaping',
      body: [
        'Pressroom adds page layouts 4 levels deep: pages hold columns, widgets, and nested font lists. Reaching for XML, an engineer creates <code>layout.xml</code>.',
        'XML expresses deep trees, yet pulls in 420 lines of DOM walking and verbose closing tags. Entity escaping bugs (<code>&amp;amp;</code>, <code>&amp;lt;</code>) strike when code sits inside attributes. Line tools like <code>grep</code> and <code>awk</code> stop working.',
      ],
      callout: { kind: 'warn', text: 'TAOUP calls XML well suited to complex nested data but overkill for simple formats, and warns it does not play well with <code>grep</code> and <code>awk</code>.' },
      changes: ['~ press.ini → layout.xml (depth 4)', '~ ini-parse → xml-dom (420 LOC)', '~ Parser code 28 → 420 LOC', '~ Escaping bugs 0 → 3', '~ Nesting depth 2 → 4', '~ Tooling fit Tight → Heavy'],
      metrics: { parserLoc: { v: 420, tone: 'bad' }, escapeBugs: { v: 3, tone: 'bad' }, depth: 4, fit: { v: 'Heavy', tone: 'bad' } },
      scene: scene(
        {
          src: src('layout.xml', { sub: '4-level tree' }),
          parser: parser('xml-dom', { icon: 'code', tone: 'red', state: 'hot', load: 0.9, sub: '420 LOC · DOM', tags: [tag('entity traps', 'red')] }),
          dst: dst({ sub: 'layout tree' }),
          sample: sample('layout.xml (verbose + <)', [
            '<layout><col w="50">',
            '  <box title="A & B"/>  <!-- err -->',
            '</col></layout>',
            '! grep/awk cannot parse trees',
          ]),
        },
        { inFile: inFile({ label: 'XML' }), toCore: toCore({ style: 'fail', label: 'unescaped &' }) },
        [
          { path: ['inFile'], kind: 'cmd', rate: 1.1 },
          { path: ['inFile', 'toCore'], kind: 'fail', rate: 0.8 },
          { path: ['inFile'], kind: 'diag', rate: 0.5 },
        ],
      ),
    },
    {
      short: 'TOML/JSON',
      chapter: 'solution',
      title: 'Modern TOML and JSON tame nested trees',
      body: [
        'In modern workflows, Pressroom swaps <code>layout.xml</code> for <code>layout.toml</code> (human-edited config) and JSON (program interchange). Both give native arrays, booleans, numbers, and 4-level nesting without closing-tag clutter.',
        'Like XML, both have standard parsers, but loading a typed tree takes 12 lines instead of walking a DOM. Strict string quoting also clears the escaping bugs.',
      ],
      callout: { kind: 'tip', text: 'Prefer TOML when humans hand-edit configs with comments; prefer JSON when programs exchange typed data trees.' },
      changes: ['~ layout.xml → layout.toml / JSON', '~ xml-dom → toml/json load (12 LOC)', '~ Parser code 420 → 12 LOC', '~ Escaping bugs 3 → 0', '~ Tooling fit Heavy → Good'],
      metrics: { parserLoc: 12, escapeBugs: 0, depth: 4, fit: 'Good' },
      scene: scene(
        {
          src: src('layout.toml', { sub: 'TOML / JSON tree' }),
          parser: parser('toml/json load', { icon: 'gear', tone: 'teal', sub: '12 LOC · stdlib' }),
          dst: dst({ sub: 'typed tree', tags: [tag('4 levels', 'green')] }),
          sample: sample('layout.toml (typed tree)', [
            '[[col]]',
            'width = 50',
            'title = "A & B"',
            '+ native arrays, bools, comments',
          ]),
        },
        { inFile: inFile({ label: 'tree' }), toCore: toCore({ label: 'typed AST' }) },
        [{ path: ['inFile', 'toCore'], kind: 'cmd', rate: 1.1 }],
      ),
    },
    {
      short: 'JSON array',
      chapter: 'problem',
      title: 'One giant JSON array breaks streaming pipes',
      body: [
        'Liking JSON’s clean types, Pressroom logs 500,000 build events as one giant multi-line array <code>[ {...}, {...} ]</code> in <code>events.json</code>.',
        'Immediately, <code>jq</code> and other JSON parsers stall, and <code>grep</code> sees only fragments of records. A standard JSON parser must scan from <code>[</code> to the closing <code>]</code> before returning event 1, and a crash omitting <code>]</code> breaks the whole file.',
      ],
      callout: { kind: 'warn', text: 'Multi-line pretty-printed JSON destroys Unix line boundaries: one logical record spans many lines, so line tools see fragments.' },
      changes: ['~ layout.toml → events.json (1 array)', '~ toml/json load → stream-pipe (stalled)', '~ Nesting depth 4 → 2', '~ Tooling fit Good → Broken'],
      metrics: { parserLoc: 12, escapeBugs: 0, depth: 2, fit: { v: 'Broken', tone: 'bad' } },
      scene: scene(
        {
          src: src('events.json', { sub: 'single [ ... ] array' }),
          parser: parser('stream-pipe', { tone: 'red', state: 'hot', sub: 'tail -f | jq', tags: [tag('needs EOF ]', 'red')] }),
          dst: dst({ state: 'down', sub: 'blocked stream' }),
          sample: sample('events.json (whole-file trap)', [
            '[',
            '  {"id": 1, "ok": true},',
            '  {"id": 2, "ok": false}',
            '! crash before ] -> file invalid',
          ]),
        },
        { inFile: inFile({ label: 'multi-line' }), toCore: toCore({ style: 'fail', label: 'waits EOF' }) },
        [
          { path: ['inFile', 'toCore'], kind: 'fail', rate: 1 },
          { path: ['inFile'], kind: 'diag', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'NDJSON',
      chapter: 'solution',
      title: 'NDJSON restores line-oriented Unix streaming',
      body: [
        'Pressroom switches <code>events.json</code> to <span class="term">NDJSON</span> (Newline-Delimited JSON): one complete, compact JSON object per line, separated by <code>\\n</code>.',
        'Now each line is a self-contained nested record. <code>grep</code>, <code>head</code>, <code>tail -f</code>, and <code>jq</code> stream millions of records in constant memory, and a partial last line never ruins earlier rows.',
      ],
      callout: { kind: 'insight', text: 'NDJSON fuses Unix’s classic one-record-per-line discipline with JSON’s nested types: ideal for structured logs and agent streams.' },
      changes: ['~ events.json → events.ndjson', '~ stream-pipe recovered (O(1) RAM)', '~ press-core streaming again', '~ Tooling fit Broken → High'],
      metrics: { parserLoc: 12, escapeBugs: 0, depth: 2, fit: 'High' },
      scene: scene(
        {
          src: src('events.ndjson', { sub: '1 object per line' }),
          parser: parser('stream-pipe', { sub: 'grep | jq -c', tags: [tag('O(1) RAM', 'green')] }),
          dst: dst({ sub: 'streaming events' }),
          sample: sample('events.ndjson (streamable)', [
            '{"id":1,"tags":["v1","ok"]}',
            '{"id":2,"tags":["v2","warn"]}',
            '+ 1 line = 1 complete JSON',
          ]),
        },
        { inFile: inFile({ label: '1/line' }), toCore: toCore({ label: 'stream' }) },
        [{ path: ['inFile', 'toCore'], kind: 'line', rate: 1.4 }],
      ),
    },
    {
      short: 'Chooser',
      chapter: 'insight',
      title: 'Match data shape to the simplest metaformat',
      body: [
        'Pressroom no longer forces one format onto every file. Delimiter-free tables stay in 6-LOC DSV; single docs use RFC 822; variable blocks use record-jar; nested configs use TOML; streaming event logs use NDJSON.',
        'Following the Rule of Simplicity keeps parsers tiny, escaping bugs at zero, and standard Unix tools working without glue.',
      ],
      callout: { kind: 'insight', text: 'Never drag a 420-LOC XML parser into a 6-LOC tabular job, and never cram multi-line trees into flat colon-separated fields.' },
      changes: ['− stream-pipe', '+ Format family chooser', '~ Parser code 12 → 6 LOC', '~ Nesting depth 2 → 1', '~ Tooling fit High → Exact'],
      metrics: { parserLoc: 6, escapeBugs: 0, depth: 1, fit: 'Exact' },
      scene: chooserScene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Choosing the right text metaformat',
      body: [
        `<ul class="takeaways">
          <li><b>DSV</b> is unbeatable for flat, delimiter-free tables (<code>/etc/passwd</code>, <code>awk</code>), yet breaks when fields hold delimiters or newlines.</li>
          <li><b>RFC 822</b> headers (<code>Key: Value</code>) handle colons and folded lines cleanly; <b>record-jar</b> stacks variable blocks with <code>%%</code>.</li>
          <li><b>INI</b> groups flat <code>[section]</code> configs well, while deep trees need <b>TOML</b> or <b>JSON</b> (or <b>XML</b>, which TAOUP suits to complex nested data).</li>
          <li><b>NDJSON</b> puts one compact JSON object per line so <code>grep</code>, <code>tail -f</code>, and streaming Unix pipes keep working.</li>
          <li>Match the data’s real shape to the <b>simplest</b> metaformat that avoids escaping hacks and parser bloat.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Textual Application Protocols on the Wire</b>. How text commands, status codes, and tagged pipelining shape SMTP, POP3, IMAP, and HTTP.' },
      metrics: { parserLoc: 6, escapeBugs: 0, depth: 1, fit: 'Exact' },
      scene: chooserScene,
    },
  ],
};
