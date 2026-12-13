import { box, log, panel, link, tag, mark, scene } from '../../../engine/kit.js';

// The Pressroom cast: press-index on the left writes the article index on disk in the center;
// press-web and Unix tools read it on the right. Every step mutates these same nodes.
const writer = (o = {}) => box(85, 195, 'press-index', { icon: 'gear', tone: 'teal', sub: 'C indexer', ...o });
const gzipBox = (o = {}) => box(265, 195, 'gzip', { icon: 'merge', tone: 'teal', sub: 'DEFLATE stream', ...o });

const idx = (x, label, o = {}) => log(x, 195, label, {
  slots: 6,
  to: 4,
  keys: 'ABCD',
  offsets: false,
  labelAt: 'top',
  tone: 'teal',
  ...o,
});

const reader = (y, o = {}) => box(705, y, 'press-web', { icon: 'globe', tone: 'violet', sub: 'preview server', ...o });
const sparc = (o = {}) => box(705, 275, 'SPARC reader', { icon: 'service', tone: 'orange', sub: 'big-endian host', ...o });
const tools = (o = {}) => box(705, 275, 'grep · diff · awk', { icon: 'filter', tone: 'green', sub: 'Unix tools', ...o });

const gzipScene = scene(
  {
    writer: writer({ x: 84, sub: 'emits plain text' }),
    gzip: gzipBox({ x: 288 }),
    idx: box(478, 195, 'index.txt.gz', {
      icon: 'disk',
      tone: 'teal',
      sub: '42 KiB on disk',
    }),
    reader: reader(120, { x: 700, tags: [tag('22 ms · 5× smaller', 'green')] }),
    tools: tools({ x: 700, sub: 'zcat | grep', tags: [tag('full inspect', 'green')] }),
    view: panel(395, 405, 'Orthogonal compression (TAOUP)', [
      '+ press-index | gzip > index.txt.gz',
      '+ zcat index.txt.gz | grep 42',
      '# 210 KiB text -> 42 KiB (5x)',
      '# format & compression stay split',
    ]),
  },
  {
    wToGz: link('writer', 'gzip', { label: 'stdout' }),
    gzToIdx: link('gzip', 'idx', { label: 'write' }),
    iToRead: link('idx', 'reader', { label: 'zcat', labelAt: 0.78 }),
    iToTools: link('idx', 'tools', { label: 'zcat |', labelAt: 0.78 }),
  },
  [
    { path: ['wToGz'], kind: 'line', rate: 1.1 },
    { path: ['gzToIdx'], kind: 'bin', rate: 1.1 },
    { path: ['iToRead'], kind: 'line', rate: 1.1 },
    { path: ['iToTools'], kind: 'line', rate: 0.8 },
  ],
);

export default {
  id: 'text-vs-binary',
  title: 'Why Text Beats Binary (Until It Doesn’t)',
  summary: 'Why plain text outlasts raw binary structs, and when self-describing binary or gzip wins.',
  minutes: 10,
  level: 'beginner',
  metrics: [
    { key: 'inspect', label: 'Readability' },
    { key: 'breaks', label: 'Schema breakages', better: 'lower' },
    { key: 'parseMs', label: 'Parse time', unit: 'ms', better: 'lower' },
    { key: 'sizeKb', label: 'File size', unit: 'KiB' },
  ],
  legend: ['bin', 'line', 'diag', 'fail'],
  goals: [
    { text: 'Why compiler padding and schema updates break raw binary structs', step: 2 },
    { text: 'How CPU endianness scrambles multi-byte binary numbers', step: 3 },
    { text: 'Why plain text formats like passwd compose with Unix tools', step: 4 },
    { text: 'Where flat text hits parsing and size limits like .newsrc', step: 6 },
    { text: 'How self-describing PNG chunks evolve binary formats safely', step: 8 },
    { text: 'Why file compression with gzip stays separate from format parsing', step: 9 },
  ],
  quiz: [
    {
      q: 'Pressroom adds one 2-byte <code>flags</code> field to its C index struct and recompiles <code>press-index</code>, while <code>press-web</code> stays on the older binary. What goes wrong?',
      options: [
        'The kernel stops <code>press-web</code> from opening the file with a permission error',
        'Compiler alignment padding and shifted offsets make <code>press-web</code> read garbage fields',
        'The older binary automatically strips unknown fields using ASCII delimiters',
        '<code>gzip</code> blocks the read because the CRC checksum no longer matches',
      ],
      answer: 1,
      why: 'Raw C structs have no field names or boundaries on disk. Adding a field or changing padding shifts every later byte offset, so older readers silently decode the wrong bytes.',
    },
    {
      q: 'Why does a plain text file like <code>/etc/passwd</code> survive CPU changes and minor edits better than a raw binary struct dump?',
      options: [
        'Text stores characters in one universal byte sequence and isolates records with newlines',
        'Text is encrypted per architecture so big-endian hosts swap digits automatically',
        'Text eliminates all parsing work because CPUs execute ASCII digits directly',
        'Text shrinks files to one-fifth of their binary size without running compression',
      ],
      answer: 0,
      why: 'ASCII digits like <code>42</code> have the exact same bytes on every CPU, avoiding endianness and padding bugs. Newlines also stop a single bad record from scrambling later lines.',
    },
    {
      q: 'An older image decoder opens a newer PNG file and encounters an unfamiliar <code>prVt</code> chunk. How does PNG’s chunk design let it continue safely?',
      options: [
        'It runs the file through <code>grep</code> to filter out unfamiliar metadata bytes',
        'It guesses the payload size by reading pixel widths stored inside <code>IHDR</code>',
        'Its lowercase <code>p</code> marks it ancillary, so the decoder skips its declared length',
        'It treats every unknown chunk as fatal and aborts the render immediately',
      ],
      answer: 2,
      why: 'PNG chunks are self-describing: each carries a 4-byte length, a 4-letter ASCII tag, and a CRC. A lowercase first letter marks an ancillary chunk that older readers can skip safely.',
    },
    {
      q: 'Pressroom’s plain text article index grows to 21,000 KiB on disk, and the team wants smaller files without losing <code>grep</code> and <code>diff</code> inspectability. What is the Unix approach?',
      options: [
        'Rewrite the index as a raw C struct dump with custom bit-packing',
        'Embed DEFLATE blocks inside every second column of the text table',
        'Switch to fixed-width binary offsets and drop all newline delimiters',
        'Keep the parser plain text and layer <code>gzip</code> outside via pipes',
      ],
      answer: 3,
      why: 'TAOUP advises keeping compression orthogonal to file format parsing. Layering <code>gzip</code> outside shrinks text dramatically while preserving tool reuse through <code>zcat | grep</code>.',
    },
  ],
  steps: [
    {
      short: 'Binary struct',
      chapter: 'setup',
      title: 'Dumping C structs straight to disk',
      body: [
        'Pressroom’s <code>press-index</code> scans 5,000 Markdown articles and writes an index file, <code>index.bin</code>, for <code>press-web</code>.',
        '<span class="term">Serialization</span> converts in-memory objects into a portable byte sequence. To skip writing it, Pressroom dumps raw C <code>struct</code> memory straight to disk with <code>fwrite</code>.',
        'On the same machine and build, <code>press-web</code> loads those 120 KiB in 4 ms with zero parsing.',
      ],
      callout: { kind: 'tip', text: 'Raw binary structs look free at first: one <code>fwrite</code> writes them and one <code>fread</code> loads them.' },
      metrics: { inspect: 'Opaque', breaks: 0, parseMs: 4, sizeKb: 120 },
      scene: scene(
        {
          writer: writer(),
          idx: idx(395, 'index.bin', { sub: 'C struct v1 · 120 KiB' }),
          reader: reader(195),
          view: panel(395, 405, 'index.bin (raw v1 bytes)', [
            '  0000: 2a 00 00 00  f4 01 00 00',
            '# id=42, words=500, no delimiter',
            '# fast on 1 host, opaque to grep',
          ]),
        },
        {
          wToIdx: link('writer', 'idx', { label: 'fwrite' }),
          iToRead: link('idx', 'reader', { label: 'fread' }),
        },
        [{ path: ['wToIdx', 'iToRead'], kind: 'bin', rate: 1.1 }],
      ),
    },
    {
      short: 'Padding + v2',
      chapter: 'problem',
      title: 'Compiler padding and v2 fields break readers',
      body: [
        'Pressroom adds a 2-byte <code>flags</code> field (<code>v2</code>) and recompiles <code>press-index</code>. Alignment rules insert 2 hidden padding bytes inside the struct, growing the file to 140 KiB.',
        'An older <code>press-web</code> build still reads <code>v1</code> byte offsets. Every field after <code>flags</code> shifts, turning word counts into garbage and causing 1 schema breakage.',
        'Worse, <code>grep</code> and <code>diff</code> cannot inspect <code>index.bin</code> to show which bytes shifted.',
      ],
      callout: { kind: 'warn', text: 'In-memory struct layout belongs to the compiler, not a stable file contract.' },
      changes: [
        '~ index.bin shifted to v2 struct + padding',
        '~ press-web reads misaligned offsets',
        '~ Schema breakages 0 → 1',
        '~ File size 120 → 140 KiB',
      ],
      metrics: { inspect: 'Opaque', breaks: { v: 1, tone: 'bad' }, parseMs: 4, sizeKb: 140 },
      scene: scene(
        {
          writer: writer({ sub: 'v2 · padded struct' }),
          idx: idx(395, 'index.bin', {
            sub: 'v2 + 2B pad · 140 KiB',
            to: 5,
            keys: 'ABCDE',
            cells: { 1: 'hot', 2: 'abort', 3: 'abort', 4: 'abort' },
            marks: [mark(1, '+pad', 'amber', 'bottom')],
          }),
          reader: reader(195, { tags: [tag('offset shift', 'red')] }),
          view: panel(395, 405, 'v2 layout mismatch', [
            '+ writer: id(4) flag(2) pad(2) w(4)',
            '! reader: id(4) w(4) -> shifted!',
            '! grep / diff: binary unreadable',
          ]),
        },
        {
          wToIdx: link('writer', 'idx', { label: 'fwrite v2' }),
          iToRead: link('idx', 'reader', { label: 'misread', style: 'fail' }),
        },
        [
          { path: ['wToIdx'], kind: 'bin', rate: 1.1 },
          { path: ['iToRead'], kind: 'fail', rate: 1.1 },
        ],
      ),
    },
    {
      short: 'Endianness',
      chapter: 'problem',
      title: 'Moving across CPUs flips the bytes',
      body: [
        'Pressroom copies <code>index.bin</code> from an x86 build host to a big-endian SPARC preview node. Multi-byte integers arrive backwards.',
        '<span class="term">Endianness</span> is the byte order a CPU uses in memory: little-endian stores the lowest byte first, while big-endian stores the highest byte first.',
        'Article <code>id</code> <code>42</code> (<code>0x0000002a</code>) reads as <code>704,643,072</code>, raising breakages to 2. One lost or inserted byte also shifts every record behind it.',
      ],
      callout: { kind: 'warn', text: 'Raw binary structs leak CPU architecture, compiler flags, and alignment rules straight onto disk.' },
      changes: [
        '+ SPARC reader on big-endian host',
        '~ Byte order flipped on copied file',
        '~ Schema breakages 1 → 2',
      ],
      metrics: { inspect: 'Opaque', breaks: { v: 2, tone: 'bad' }, parseMs: 4, sizeKb: 140 },
      scene: scene(
        {
          writer: writer({ sub: 'x86 little-endian' }),
          idx: idx(395, 'index.bin', {
            sub: 'v2 + 2B pad · 140 KiB',
            to: 5,
            keys: 'ABCDE',
            cells: { 0: 'hot', 1: 'abort', 2: 'abort', 3: 'abort', 4: 'abort' },
            marks: [mark(0, 'LE->BE', 'red', 'bottom')],
          }),
          reader: reader(120, { sub: 'x86 little-endian' }),
          sparc: sparc({ tags: [tag('byte flip', 'red')] }),
          view: panel(395, 405, 'Byte order & 1-byte corruption', [
            '  x86 (LE):  2a 00 00 00 -> id 42',
            '! SPARC(BE): 2a 00 00 00 -> 704M!',
            '! 1 lost byte shifts later recs',
          ]),
        },
        {
          wToIdx: link('writer', 'idx', { label: 'fwrite' }),
          iToRead: link('idx', 'reader', { label: 'x86 ok', labelAt: 0.78 }),
          iToSparc: link('idx', 'sparc', { label: 'flipped', style: 'fail', labelAt: 0.78 }),
        },
        [
          { path: ['wToIdx'], kind: 'bin', rate: 1.1 },
          { path: ['iToRead'], kind: 'bin', rate: 0.9 },
          { path: ['iToSparc'], kind: 'fail', rate: 1.1 },
        ],
      ),
    },
    {
      short: 'Plain text',
      chapter: 'solution',
      title: 'Switch to /etc/passwd-style plain text',
      body: [
        'Applying the Rule of Transparency, Pressroom switches to <code>index.txt</code>: colon-delimited text lines modeled on <code>/etc/passwd</code> (TAOUP Ch. 5, pp. 133–134).',
        'ASCII digits like <code>42</code> (bytes <code>0x34 0x32</code>) have no padding and no CPU endianness. Appending a column at the end leaves old readers intact, cutting schema breakages to 0.',
        'Parsing 5,000 text lines raises parse time from 4 to 18 ms and size to 210 KiB.',
      ],
      callout: { kind: 'insight', text: 'Plain text trades a few milliseconds and extra bytes for portability across compilers, CPUs, and schema changes.' },
      changes: [
        '− SPARC reader endian mismatch',
        '~ index.bin → index.txt (colon text)',
        '+ grep · diff · awk (Unix tools)',
        '~ Readability Opaque → Plain',
        '~ Schema breakages 2 → 0',
        '~ Parse time 4 → 18 ms',
        '~ File size 140 → 210 KiB',
      ],
      metrics: { inspect: 'Plain', breaks: 0, parseMs: 18, sizeKb: 210 },
      scene: scene(
        {
          writer: writer({ sub: 'writes DSV lines' }),
          idx: idx(395, 'index.txt', {
            sub: 'colon text · 210 KiB',
            tone: 'green',
            to: 5,
            keys: 'ABCDE',
          }),
          reader: reader(120, { sub: 'parses lines', tags: [tag('18 ms · 0 breaks', 'green')] }),
          tools: tools(),
          view: panel(395, 405, 'index.txt (passwd-style DSV)', [
            '+ 42:draft:500:tech:unix-intro',
            '+ 43:live:1240:ops:pipe-guide',
            '# /etc/passwd: name:x:uid:gid:...',
          ]),
        },
        {
          wToIdx: link('writer', 'idx', { label: 'write lines' }),
          iToRead: link('idx', 'reader', { label: 'parse', labelAt: 0.78 }),
          iToTools: link('idx', 'tools', { label: 'stdin', labelAt: 0.78 }),
        },
        [
          { path: ['wToIdx'], kind: 'line', rate: 1.1 },
          { path: ['iToRead'], kind: 'line', rate: 1.0 },
          { path: ['iToTools'], kind: 'line', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Inspect & fix',
      chapter: 'technique',
      title: 'Every Unix tool works on the file for free',
      body: [
        'Because <code>index.txt</code> is line-oriented text, operators inspect live state with <code>grep</code>, <code>awk</code>, and <code>diff</code> without building a custom dump tool.',
        'When a bad write truncates line 3, the newline boundary isolates the fault. The other 4,999 lines stay readable, and <code>vi</code> repairs line 3 in seconds.',
        'This exact resilience kept <code>/etc/passwd</code> editable across five decades of Unix.',
      ],
      callout: { kind: 'tip', text: 'Newlines act as natural error fences: one damaged line does not corrupt records after it.' },
      changes: [
        '~ Line 3 truncated and isolated',
        '~ grep · diff · awk inspect and repair line 3',
      ],
      metrics: { inspect: 'Plain', breaks: 0, parseMs: 18, sizeKb: 210 },
      scene: scene(
        {
          writer: writer({ sub: 'writes DSV lines' }),
          idx: idx(395, 'index.txt', {
            sub: 'colon text · 210 KiB',
            tone: 'green',
            to: 5,
            keys: 'ABCDE',
            cells: { 2: 'hot' },
            marks: [mark(2, 'line 3 fix', 'amber', 'bottom')],
          }),
          reader: reader(120, { sub: 'skips bad line' }),
          tools: tools({ tags: [tag('diff + vi', 'green')] }),
          view: panel(395, 405, 'Isolating & fixing line 3', [
            '  41:live:890:tech:make-dag',
            '! 42:live:500:   <- bad line 3',
            '+ 43:live:1240:ops:pipe-guide',
          ]),
        },
        {
          wToIdx: link('writer', 'idx', { label: 'write lines' }),
          iToRead: link('idx', 'reader', { label: 'parse', labelAt: 0.78 }),
          iToTools: link('idx', 'tools', { label: 'diff | vi', labelAt: 0.78 }),
        },
        [
          { path: ['wToIdx'], kind: 'line', rate: 1.0 },
          { path: ['iToRead'], kind: 'line', rate: 0.9 },
          { path: ['iToTools'], kind: 'line', rate: 1.2 },
          { path: ['iToRead'], kind: 'diag', rate: 0.4 },
        ],
      ),
    },
    {
      short: 'Scale wall',
      chapter: 'problem',
      title: 'Where naive text hits a scaling wall',
      body: [
        'Pressroom’s archive grows 100× to 500,000 articles (<code>21,000</code> KiB of plain text). Re-scanning lines and parsing decimal integers from byte 0 climbs to 1,800 ms.',
        'TAOUP’s <code>.newsrc</code> case (Ch. 5, pp. 135–136) shows the tradeoff: large files add startup lag, so Pan used a private binary format. Even so, TAOUP still judges text the better default.',
        'Unix solves this ceiling with indexed caches (like BSD’s <code>pwd.db</code>, built by <code>pwd_mkdb</code>) or structured binary formats.',
      ],
      callout: { kind: 'warn', text: 'Plain text wins until file size or parse CPU dominates runtime. Measure before switching.' },
      changes: [
        '~ Archive grows 100× (500,000 lines)',
        '~ Parse time 18 → 1,800 ms',
        '~ File size 210 → 21,000 KiB',
      ],
      metrics: { inspect: 'Plain', breaks: 0, parseMs: { v: 1800, tone: 'bad' }, sizeKb: 21000 },
      scene: scene(
        {
          writer: writer({ sub: '500k articles' }),
          idx: idx(395, 'index.txt', {
            sub: '21,000 KiB · slow scan',
            tone: 'amber',
            to: 6,
            keys: 'ABCDEF',
            cells: { '0-5': 'hot' },
            marks: [mark(6, '21 MiB', 'red')],
          }),
          reader: reader(120, {
            load: 0.95,
            state: 'hot',
            tags: [tag('1,800 ms parse', 'red')],
          }),
          tools: tools(),
          view: panel(395, 405, 'The .newsrc scaling ceiling', [
            '! 500,000 ASCII lines to scan',
            '! parseMs: 1,800 ms per reload',
            '# Pan: binary .newsrc cache',
          ]),
        },
        {
          wToIdx: link('writer', 'idx', { label: 'write 21 MiB' }),
          iToRead: link('idx', 'reader', { label: 'slow scan', tone: 'amber', labelAt: 0.78 }),
          iToTools: link('idx', 'tools', { label: 'stdin', labelAt: 0.78 }),
        },
        [
          { path: ['wToIdx'], kind: 'line', rate: 2.2 },
          { path: ['iToRead'], kind: 'line', rate: 2.2 },
          { path: ['iToTools'], kind: 'line', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Asset bloat',
      chapter: 'problem',
      title: 'Images and arrays cannot live as ASCII pixels',
      body: [
        'Pressroom also stores hero cover images. Writing raw RGB matrices as decimal text swells a 900 KiB image to 4,200 KiB and pushes parse time to 2,400 ms.',
        'At that scale, plain text wastes both disk space and CPU. Yet returning to a raw C struct dump reintroduces padding, byte-order bugs, and brittle schemas.',
        'How can binary stay compact without turning opaque and unversionable?',
      ],
      callout: { kind: 'insight', text: 'The real choice is not raw C structs versus ASCII text. Structured binary formats bridge both.' },
      changes: [
        '~ index.txt → hero.txt (ASCII pixels)',
        '~ Readability Plain → Heavy',
        '~ Parse time 1,800 → 2,400 ms',
        '~ File size 21,000 → 4,200 KiB',
      ],
      metrics: { inspect: 'Heavy', breaks: 0, parseMs: { v: 2400, tone: 'bad' }, sizeKb: 4200 },
      scene: scene(
        {
          writer: writer({ sub: 'image writer' }),
          idx: idx(395, 'hero.txt', {
            sub: 'ASCII pixels · 4,200 KiB',
            tone: 'amber',
            to: 6,
            keys: 'ABCDEF',
            cells: { '0-5': 'hot' },
          }),
          reader: reader(120, {
            load: 1,
            state: 'hot',
            tags: [tag('2,400 ms', 'red')],
          }),
          tools: tools({ state: 'dim', tags: [tag('4.2 MiB text', 'amber')] }),
          view: panel(395, 405, 'ASCII pixels vs binary need', [
            '! ASCII RGB: "255 128 064 "',
            '! 4,200 KiB · 2,400 ms parse',
            '# need: compact + safe evolution',
          ]),
        },
        {
          wToIdx: link('writer', 'idx', { label: 'write RGB' }),
          iToRead: link('idx', 'reader', { label: 'parse RGB', tone: 'amber', labelAt: 0.78 }),
          iToTools: link('idx', 'tools', { label: 'bloated', style: 'dashed', labelAt: 0.78 }),
        },
        [
          { path: ['wToIdx'], kind: 'line', rate: 2.0 },
          { path: ['iToRead'], kind: 'line', rate: 2.0 },
        ],
      ),
    },
    {
      short: 'PNG chunks',
      chapter: 'solution',
      title: 'Self-describing binary: PNG’s chunk design',
      body: [
        'PNG avoids struct fragility by being <span class="term">self-describing</span>: the stream embeds explicit magic headers, lengths, tags, and checksums instead of assuming an external layout.',
        'Each chunk packs a 4-byte big-endian length, 4 ASCII letters, data, and a CRC-32 checksum. File size drops to 900 KiB and decode time drops to 12 ms.',
        'An uppercase first letter (<code>IHDR</code>, <code>IDAT</code>) marks a critical chunk, while lowercase (<code>tEXt</code>) lets older decoders skip unknown metadata.',
      ],
      callout: { kind: 'insight', text: 'PNG’s capitalization rule (TAOUP Ch. 5, pp. 136–137) lets new binary features ship without breaking old readers.' },
      changes: [
        '~ hero.txt → hero.png (PNG chunks)',
        '~ Readability Heavy → Chunked',
        '~ Parse time 2,400 → 12 ms',
        '~ File size 4,200 → 900 KiB',
      ],
      metrics: { inspect: 'Chunked', breaks: 0, parseMs: 12, sizeKb: 900 },
      scene: scene(
        {
          writer: writer({ sub: 'PNG encoder' }),
          idx: idx(395, 'hero.png', {
            sub: 'self-describing · 900 KiB',
            tone: 'violet',
            to: 6,
            keys: 'ABCDEF',
            marks: [
              mark(0, '8B magic', 'blue'),
              mark(3, 'skip tEXt', 'teal', 'bottom'),
            ],
          }),
          reader: reader(120, { sub: 'PNG decoder', tags: [tag('12 ms · CRC ok', 'green')] }),
          tools: tools({ state: 'dim', sub: 'needs pngcheck', tags: [tag('ASCII tags ok', 'teal')] }),
          view: panel(395, 405, 'PNG chunk layout (big-endian)', [
            '> [IHDR] crit  len+data+CRC32',
            '> [IDAT] crit  compressed pixels',
            '+ [tEXt] ancil lower -> skip ok',
            '# 89 50 4E 47 0D 0A 1A 0A (8B)',
          ]),
        },
        {
          wToIdx: link('writer', 'idx', { label: 'write chunks' }),
          iToRead: link('idx', 'reader', { label: 'decode', labelAt: 0.78 }),
          iToTools: link('idx', 'tools', { label: 'pngcheck', style: 'dashed', labelAt: 0.78 }),
        },
        [
          { path: ['wToIdx', 'iToRead'], kind: 'bin', rate: 1.2 },
          { path: ['iToTools'], kind: 'diag', rate: 0.5 },
        ],
      ),
    },
    {
      short: 'Compression',
      chapter: 'tradeoff',
      title: 'Keep compression orthogonal to the format',
      body: [
        'For Pressroom’s plain-text index, keep <span class="term">file compression</span>, encoding a byte stream to shrink storage or transfer size, outside the parser with <code>gzip</code>.',
        'Repeated words and delimiters compress cleanly: the 210 KiB text index shrinks to 42 KiB (<code>5×</code> smaller) and parses in 22 ms.',
        'Because <code>gzip</code> wraps the stream externally (TAOUP Ch. 5, pp. 147–148), <code>zcat | grep</code> inspects every line with zero custom tools.',
      ],
      callout: { kind: 'tip', text: 'Do not bake compression into your record format. Pipe text through <code>gzip</code> so readers and debuggers stay simple.' },
      changes: [
        '+ gzip compression stage outside parser',
        '~ hero.png → index.txt.gz (text + gzip)',
        '~ Readability Chunked → Pipe+gz',
        '~ Parse time 12 → 22 ms',
        '~ File size 900 → 42 KiB',
      ],
      metrics: { inspect: 'Pipe+gz', breaks: 0, parseMs: 22, sizeKb: 42 },
      scene: gzipScene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Text by default, structured binary when earned',
      body: [
        `<ul class="takeaways">
          <li><b>Raw C structs break:</b> compiler padding, schema changes, and CPU endianness silently corrupt binary dumps.</li>
          <li><b>Plain text is durable:</b> formats like <code>/etc/passwd</code> stay portable across CPUs and compose with <code>grep</code>, <code>diff</code>, and <code>vi</code>.</li>
          <li><b>Newlines isolate damage:</b> one truncated line leaves neighboring records readable instead of scrambling offsets.</li>
          <li><b>Use self-describing binary when scale demands it:</b> PNG fixes endianness, embeds magic headers, and marks critical vs ancillary chunks by case.</li>
          <li><b>Keep compression orthogonal:</b> pipe text through <code>gzip</code> outside the parser so files shrink without losing transparency.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Data File Metaformats: DSV to Trees</b>. Choosing the simplest text format from colon lines to JSON and XML.' },
      metrics: { inspect: 'Pipe+gz', breaks: 0, parseMs: 22, sizeKb: 42 },
      scene: gzipScene,
    },
  ],
};
