import { box, log, panel, link, tag, mark, scene } from '../../../engine/kit.js';

// The Pressroom cast: Operator on the left, storage artifacts and textualizers in the center,
// and Pressroom runtime consumers (press-tui, press-web, press-audio) on the right.
const operator = (o = {}) => box(88, 182, 'Operator', { icon: 'user', tone: 'slate', sub: 'vi · diff · grep', ...o });
const tui = (o = {}) => box(702, 182, 'press-tui', { icon: 'gear', tone: 'teal', sub: 'terminal UI', ...o });
const web = (o = {}) => box(702, 182, 'press-web', { icon: 'globe', tone: 'violet', sub: 'web preview', ...o });
const audio = (o = {}) => box(702, 182, 'press-audio', { icon: 'gear', tone: 'teal', sub: 'audio engine', ...o });

const termBlob = (o = {}) => box(500, 182, 'terminfo', { icon: 'disk', tone: 'teal', sub: 'xterm-256color', ...o });
const infocmpBox = (o = {}) => box(294, 108, 'infocmp', { icon: 'code', tone: 'teal', sub: 'binary → text', ...o });
const ticBox = (o = {}) => box(294, 256, 'tic', { icon: 'gear', tone: 'teal', sub: 'text → binary', ...o });

const blocks = (o = {}) => log(395, 238, '.au blocks', {
  slots: 6,
  to: 6,
  keys: 'ABCDEF',
  offsets: false,
  labelAt: 'top',
  tone: 'teal',
  sub: 'small 1 MiB binary chunks',
  ...o,
});

const guardedScene = scene(
  {
    op: operator({ sub: 'edits xterm.src', tags: [tag('30 s guarded', 'amber')] }),
    guard: box(288, 182, 'tic -c', {
      icon: 'shield',
      tone: 'amber',
      sub: 'syntax guard',
      tags: [tag('blocks typos', 'amber')],
    }),
    store: termBlob({ tags: [tag('live cache safe', 'green')] }),
    reader: tui({ tags: [tag('12 µs read', 'green')] }),
    info: panel(395, 405, 'Staged compile guard', [
      '! typo in x.src -> tic -c aborts',
      '+ live terminfo untouched (0 B)',
      '+ valid -> tic -x -o /tmp/ti',
      '# atomic mv replaces live cache',
    ]),
  },
  {
    opToGuard: link('op', 'guard', { label: 'edit' }),
    guardToStore: link('guard', 'store', { label: 'swap', style: 'dashed' }),
    storeToRead: link('store', 'reader', { label: 'read' }),
  },
  [
    { path: ['opToGuard'], kind: 'diag', rate: 0.9 },
    { path: ['guardToStore'], kind: 'cmd', rate: 0.6 },
    { path: ['storeToRead'], kind: 'bin', rate: 1.1 },
  ],
);

export default {
  id: 'editable-views',
  title: 'Editable Views & Lossless Textualizers',
  summary: 'Keep fast binary formats transparent with lossless textualizers, small block files, and editable views.',
  minutes: 10,
  level: 'intermediate',
  metrics: [
    { key: 'readUs', label: 'Lookup speed', unit: 'µs', better: 'lower' },
    { key: 'diffOk', label: 'Diffable' },
    { key: 'loss', label: 'Round-trip loss', unit: 'B', better: 'lower' },
    { key: 'repairS', label: 'Repair time', unit: 's', better: 'lower' },
  ],
  legend: ['bin', 'line', 'cmd', 'diag', 'fail'],
  goals: [
    { text: 'How a wrong escape byte turns an opaque entry into a 900 s hex hunt', step: 2 },
    { text: 'How a lossless textualizer pairs binary speed with editable text', step: 3 },
    { text: 'How terminfo (tic/infocmp) and SNG round-trip binary files cleanly', step: 5 },
    { text: 'How small block files and editable project text isolate faults', step: 7 },
    { text: 'Why recompiling edited views needs syntax guards before overwrite', step: 9 },
  ],
  quiz: [
    {
      q: 'Pressroom stores terminal capabilities in compiled <code>terminfo</code> blobs for 12 µs startup, but a broken escape code corrupts status bars. How does Unix preserve both speed and editability?',
      options: [
        'Decompile with <code>infocmp</code>, edit text, and recompile with <code>tic</code>',
        'Replace compiled <code>terminfo</code> with a 200 KiB flat <code>termcap</code> text scan',
        'Patch raw machine offsets inside the binary blob using a hex calculator',
        'Hardcode terminal escape sequences directly inside <code>press-tui</code> C code',
      ],
      answer: 0,
      why: 'A lossless <b>textualizer</b> pair like <code>infocmp</code> and <code>tic</code> gives operators editable, diffable plain text while keeping the runtime cache compiled for microsecond lookups.',
    },
    {
      q: 'An operator runs <code>sng</code> on two PNG hero cover images, edits an author <code>tEXt</code> line in one script, and compiles it back. What guarantees the image and other chunks come back unchanged in content?',
      options: [
        'PNG decoders ignore checksums whenever text headers change',
        '<code>sng</code> only extracts text tags and leaves pixel bytes uncompiled',
        'A lossless <b>round-trip</b> preserves every chunk’s content and regenerates valid CRCs',
        '<code>gzip</code> wraps the PNG automatically so old chunks are skipped',
      ],
      answer: 2,
      why: 'A true lossless textualizer performs a full <b>round-trip</b>: it represents every PNG chunk in text, preserves pixel and metadata content, and recomputes valid CRCs on recompile.',
    },
    {
      q: 'Pressroom’s 400 MiB podcast project crashes mid-save. Why does splitting audio into small <code>.au</code> block files with an editable XML manifest prevent total loss?',
      options: [
        'XML files compress raw audio waveforms to zero bytes on disk',
        'Each small block isolates damage while the readable manifest stays editable',
        'The kernel locks the entire 400 MiB directory until <code>vi</code> repairs it',
        '<code>infocmp</code> automatically reconstructs missing audio samples from headers',
      ],
      answer: 1,
      why: 'Separating bulk binary waveforms into small independent <b>block files</b> (classic Audacity’s on-disk layout) limits crash damage to one chunk while keeping timeline structure inspectable in plain XML.',
    },
    {
      q: 'An operator edits an exported capability text file by hand and makes a syntax typo before running <code>tic</code>. How should the workflow protect live <code>press-tui</code> users?',
      options: [
        'Overwrite the live binary cache first and warn only if <code>press-tui</code> crashes',
        'Disable manual text editing completely and return to raw binary structs',
        'Strip unrecognized lines silently during compilation without an exit code',
        'Syntax-check into a temp target first and swap atomically only on success',
      ],
      answer: 3,
      why: 'Editable views invite human typos. Checking syntax with <code>tic -c</code> and compiling into a staging directory (<code>tic -x -o /tmp/ti</code>) before an atomic swap keeps broken edits out of production.',
    },
  ],
  steps: [
    {
      short: 'Binary cache',
      chapter: 'setup',
      title: 'Fast binary caches start with terminfo',
      body: [
        'Pressroom’s <code>press-tui</code> reads escape codes from <span class="term">terminfo</span>, Unix’s compiled binary database of terminal capabilities keyed by <code>TERM</code> (such as <code>xterm-256color</code>).',
        'Rather than scanning a 200 KiB flat <code>termcap</code> file at startup, <code>press-tui</code> reads one 3 KiB compiled entry in 12 µs.',
      ],
      callout: { kind: 'tip', text: 'Binary lookup caches like <code>terminfo</code> earn their binary format through microsecond startup speed.' },
      metrics: { readUs: 12, diffOk: 'No', loss: null, repairS: null },
      scene: scene(
        {
          op: operator({ state: 'dim' }),
          store: termBlob({ x: 395 }),
          reader: tui({ tags: [tag('12 µs lookup', 'green')] }),
          info: panel(395, 405, 'terminfo vs legacy termcap', [
            '+ terminfo: /x/xterm-256color',
            '+ 3 KiB binary -> 12 us open',
            '# termcap: linear 200 KiB scan',
          ]),
        },
        {
          opToStore: link('op', 'store', { label: 'binary', style: 'off' }),
          storeToRead: link('store', 'reader', { label: 'open' }),
        },
        [{ path: ['storeToRead'], kind: 'bin', rate: 1.2 }],
      ),
    },
    {
      short: 'Opaque fail',
      chapter: 'problem',
      title: 'One wrong escape byte breaks terminal output',
      body: [
        'A custom terminal profile in Pressroom ships a corrupted reset sequence, scrambling status-bar colors inside <code>press-tui</code>.',
        'The operator runs <code>diff</code> and <code>grep</code> against the compiled blob, only to see “Binary files differ”. Hunting the bad escape byte with a hex dump stretches repair time to 900 s.',
      ],
      callout: { kind: 'warn', text: 'A fast binary cache turns opaque the moment an operator must inspect or patch a live entry.' },
      changes: [
        '~ terminfo blob corrupted (bad sgr0 sequence)',
        '~ Operator tries diff on binary (blocked)',
        '~ Repair time → 900 s',
      ],
      metrics: { readUs: 12, diffOk: { v: 'No', tone: 'bad' }, loss: null, repairS: { v: 900, tone: 'bad' } },
      scene: scene(
        {
          op: operator({ tags: [tag('diff blocked', 'red')] }),
          store: termBlob({ x: 395, state: 'hot', tags: [tag('bad sgr0 byte', 'red')] }),
          reader: tui({ tags: [tag('garbled UI', 'red')] }),
          info: panel(395, 405, 'Opaque binary failure', [
            '! diff old.ti new.ti -> binary!',
            '! 0040: 1b 5b 30 6d  00 1b 28 42',
            '! grep / vi: unreadable bytes',
            '# 900 s lost decoding offsets',
          ]),
        },
        {
          opToStore: link('op', 'store', { label: 'diff / grep', style: 'fail' }),
          storeToRead: link('store', 'reader', { label: 'bad escape', tone: 'red' }),
        },
        [
          { path: ['opToStore'], kind: 'fail', rate: 1.0 },
          { path: ['storeToRead'], kind: 'fail', rate: 1.1 },
        ],
      ),
    },
    {
      short: 'Textualizer',
      chapter: 'solution',
      title: 'Pair the binary cache with a lossless textualizer',
      body: [
        'Applying the Rule of Transparency (TAOUP Ch. 6, pp. 174–176, 183–184), Unix pairs opaque caches with a <span class="term">textualizer</span>: a compiler-and-decompiler pair converting binary to editable text and back.',
        '<code>infocmp -x</code> decompiles <code>xterm-256color</code> into readable capability lines. The operator fixes <code>sgr0</code> in <code>vi</code> in 15 s and recompiles with <code>tic -x</code>, keeping 12 µs lookups and 0 B lost.',
      ],
      callout: { kind: 'insight', text: 'Do not pick between fast binary and editable text. Keep binary for programs and generate text views on demand.' },
      changes: [
        '+ infocmp decompiler (binary → text)',
        '+ tic compiler (text → binary)',
        '~ Diffable No → Yes',
        '~ Round-trip loss → 0 B',
        '~ Repair time 900 → 15 s',
      ],
      metrics: { readUs: 12, diffOk: { v: 'Yes', tone: 'good' }, loss: 0, repairS: 15 },
      scene: scene(
        {
          op: operator({ tags: [tag('15 s fix', 'green')] }),
          infocmp: infocmpBox(),
          tic: ticBox(),
          store: termBlob({ tags: [tag('fixed · 12 µs', 'green')] }),
          reader: tui({ tags: [tag('colors ok', 'green')] }),
          info: panel(395, 405, 'infocmp + tic pair (lab verified)', [
            '> infocmp -x xterm-256color > x.src',
            '+ edit sgr0=\\E(B\\E[m in vi',
            '> tic -x -o /tmp/ti x.src',
            '# 1 compiled entry, 12 us read',
          ]),
        },
        {
          storeToInf: link('store', 'infocmp', { label: 'bin', fromSide: 't', toSide: 'r' }),
          infToOp: link('infocmp', 'op', { label: 'text', fromSide: 'l', toSide: 't' }),
          opToTic: link('op', 'tic', { label: 'edit', fromSide: 'b', toSide: 'l' }),
          ticToStore: link('tic', 'store', { label: 'compile', fromSide: 'r', toSide: 'b' }),
          storeToRead: link('store', 'reader', { label: 'read' }),
        },
        [
          { path: ['storeToInf'], kind: 'bin', rate: 0.9 },
          { path: ['infToOp', 'opToTic'], kind: 'line', rate: 0.9 },
          { path: ['ticToStore', 'storeToRead'], kind: 'bin', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Round-trip',
      chapter: 'technique',
      title: 'Verify zero-loss round-trip with infocmp and tic',
      body: [
        'A textualizer fails if exporting to text silently drops flags or comments. A lossless <span class="term">round-trip</span> means decompiling a binary to text and compiling it back preserves every field with 0 B lost.',
        'Running <code>infocmp -x xterm-256color</code> exports every boolean, numeric, and string capability to <code>xterm.src</code>. Without <code>-x</code>, extended capabilities are silently dropped. Then <code>tic -x</code> compiles that exact source into 1 binary entry with 0 B loss.',
      ],
      callout: { kind: 'tip', text: 'Test every textualizer with a round-trip diff: <code>decompile → compile → decompile</code> must converge identically.' },
      changes: [
        '+ xterm.src intermediate text file',
        '~ infocmp -x + tic -x verified 0 B loss',
      ],
      metrics: { readUs: 12, diffOk: 'Yes', loss: { v: 0, tone: 'good' }, repairS: 15 },
      scene: scene(
        {
          op: box(88, 182, 'xterm.src', { icon: 'file', tone: 'blue', sub: 'text view' }),
          infocmp: infocmpBox(),
          tic: ticBox(),
          store: termBlob({ tags: [tag('0 B lost', 'green')] }),
          reader: tui({ tags: [tag('byte-exact', 'green')] }),
          info: panel(395, 405, 'Lossless round-trip check', [
            '+ infocmp -x xterm-256color > x.src',
            '+ tic -x -o /tmp/ti x.src',
            '+ diff <(infocmp -x a) <(infocmp -x b)',
            '# 0 B lost across all fields',
          ]),
        },
        {
          storeToInf: link('store', 'infocmp', { label: 'bin', fromSide: 't', toSide: 'r' }),
          infToSrc: link('infocmp', 'op', { label: 'export', fromSide: 'l', toSide: 't' }),
          srcToTic: link('op', 'tic', { label: 'src', fromSide: 'b', toSide: 'l' }),
          ticToStore: link('tic', 'store', { label: '0 B diff', fromSide: 'r', toSide: 'b' }),
          storeToRead: link('store', 'reader', { label: 'open' }),
        },
        [
          { path: ['storeToInf'], kind: 'bin', rate: 0.9 },
          { path: ['infToSrc', 'srcToTic'], kind: 'line', rate: 0.9 },
          { path: ['ticToStore', 'storeToRead'], kind: 'bin', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'SNG for PNG',
      chapter: 'technique',
      title: 'SNG turns binary PNG hero cover images into editable scripts',
      body: [
        'Pressroom also serves 900 KiB PNG hero cover images to <code>press-web</code> (45 µs header read). Because PNG compresses binary pixels, <code>diff</code> fails directly on <code>.png</code> files.',
        'TAOUP’s <code>SNG</code> (Scriptable Network Graphics, Ch. 6, pp. 171–173) turns any PNG into an editable script of <code>IHDR</code>, <code>tEXt</code>, and pixel chunks. Edits take 20 s and recompile with 0 B lost.',
      ],
      callout: { kind: 'insight', text: 'SNG proves even compressed image formats can offer 100% lossless text views for <code>diff</code>, <code>sed</code>, and <code>git</code>.' },
      changes: [
        '− infocmp / tic / xterm.src',
        '+ sng PNG textualizer',
        '~ terminfo → cover.png (900 KiB)',
        '~ press-tui → press-web',
        '~ Lookup speed 12 → 45 µs',
        '~ Repair time 15 → 20 s',
      ],
      metrics: { readUs: 45, diffOk: 'Yes', loss: 0, repairS: 20 },
      scene: scene(
        {
          op: operator({ sub: 'diff SNG' }),
          sng: box(288, 182, 'sng', { icon: 'code', tone: 'teal', sub: 'PNG <-> SNG' }),
          store: box(500, 182, 'cover.png', { icon: 'disk', tone: 'teal', sub: '900 KiB PNG', tags: [tag('0 B lost', 'green')] }),
          reader: web({ sub: '45 µs read' }),
          info: panel(395, 405, 'SNG script (TAOUP Ch. 6)', [
            '#SNG: from cover.png',
            'IHDR: { width: 800; height: 400; }',
            '+ tEXt: { keyword: "Author"; ... }',
            '# recomputes CRCs, same content',
          ]),
        },
        {
          sngToOp: link('sng', 'op', { label: 'SNG', fromShift: -12, toShift: -12 }),
          opToSng: link('op', 'sng', { label: 'edit', fromShift: 12, toShift: 12 }),
          pngToSng: link('store', 'sng', { label: 'text', fromShift: -12, toShift: -12 }),
          sngToPng: link('sng', 'store', { label: 'PNG', fromShift: 12, toShift: 12 }),
          pngToWeb: link('store', 'reader', { label: 'read' }),
        },
        [
          { path: ['pngToSng'], kind: 'bin', rate: 0.8 },
          { path: ['sngToOp', 'opToSng'], kind: 'line', rate: 0.9 },
          { path: ['sngToPng', 'pngToWeb'], kind: 'bin', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Blob risk',
      chapter: 'problem',
      title: 'Single-blob binaries still fail catastrophically',
      body: [
        'Pressroom launches podcast previews backed by a 400 MiB audio project. Dumping 400 MiB of raw PCM samples into text overwhelms editors and disk.',
        'Packing everything into one binary blob also destroys fault isolation. One mid-save crash corrupts the header, locking out <code>press-audio</code> (850 µs probe) and forcing a 1,800 s recovery.',
      ],
      callout: { kind: 'warn', text: 'Monolithic binary blobs couple bulk data to project structure, so one bad write destroys everything.' },
      changes: [
        '− sng textualizer',
        '~ cover.png → episode.blob (400 MiB)',
        '~ press-web → press-audio (blocked)',
        '~ Diffable Yes → No',
        '~ Lookup speed 45 → 850 µs',
        '~ Round-trip loss 0 → n/a',
        '~ Repair time 20 → 1,800 s',
      ],
      metrics: { readUs: { v: 850, tone: 'bad' }, diffOk: { v: 'No', tone: 'bad' }, loss: null, repairS: { v: 1800, tone: 'bad' } },
      scene: scene(
        {
          op: operator({ state: 'dim', tags: [tag('400 MiB opaque', 'red')] }),
          store: box(395, 182, 'episode.blob', {
            icon: 'disk',
            tone: 'red',
            state: 'hot',
            sub: '1 giant file · 400 MiB',
            tags: [tag('mid-write crash', 'red')],
          }),
          reader: audio({ state: 'down', sub: 'bad header' }),
          info: panel(395, 405, 'Single-blob failure mode', [
            '! 400 MiB monolithic binary',
            '! crash -> whole project corrupt',
            '! textualize 400 MiB -> disk full',
            '# giant blob lacks fault isolation',
          ]),
        },
        {
          opToBlob: link('op', 'store', { label: 'diff / inspect', style: 'fail' }),
          blobToAudio: link('store', 'reader', { label: 'corrupt read', style: 'fail' }),
        },
        [
          { path: ['opToBlob'], kind: 'fail', rate: 0.9 },
          { path: ['blobToAudio'], kind: 'fail', rate: 1.0 },
        ],
      ),
    },
    {
      short: 'Block files',
      chapter: 'solution',
      title: 'Split bulk media into small block files plus XML',
      body: [
        'Combining TAOUP’s directory fault isolation (Ch. 6, pp. 175–185) with classic (pre-3.0) Audacity’s on-disk format splits bulk bytes from structure. Waveforms live in small <span class="term">block file</span> chunks (<code>.au</code> clips around 1 MiB, read in 60 µs).',
        'Track offsets and block names live in an editable XML manifest (<code>episode.aup</code>). Operators inspect and patch the timeline with <code>diff</code> and <code>vi</code> in 15 s with 0 B lost.',
      ],
      callout: { kind: 'insight', text: 'Keep bulky media in small immutable blocks and store the index and wiring in readable text.' },
      changes: [
        '− episode.blob (400 MiB monolith)',
        '+ episode.aup (editable XML manifest)',
        '+ .au block files (A–F)',
        '~ Diffable No → Yes',
        '~ Lookup speed 850 → 60 µs',
        '~ Round-trip loss → 0 B',
        '~ Repair time 1,800 → 15 s',
      ],
      metrics: { readUs: 60, diffOk: 'Yes', loss: 0, repairS: 15 },
      scene: scene(
        {
          op: operator({ tags: [tag('edits XML', 'green')] }),
          aup: box(395, 92, 'episode.aup', { icon: 'file', tone: 'blue', sub: 'editable XML manifest' }),
          blocks: blocks(),
          reader: audio({ sub: '60 µs block seek', tags: [tag('blocks isolated', 'green')] }),
          info: panel(395, 405, 'Block files + XML (Audacity style)', [
            '+ <wavetrack name="host">',
            '+   <simpleblockfile filename="A"/>',
            '+ </wavetrack>',
            '# binary in .au, wiring in XML',
          ]),
        },
        {
          opToAup: link('op', 'aup', { label: 'vi / diff', fromSide: 't', toSide: 'l' }),
          aupToBlocks: link('aup', 'blocks', { label: 'refs A–F', fromSide: 'b', toSide: 't', labelAt: 0.34 }),
          aupToAudio: link('aup', 'reader', { label: 'timeline', fromSide: 'r', toSide: 't' }),
          blocksToAudio: link('blocks', 'reader', { label: 'read .au', fromSide: 'r', toSide: 'l', labelAt: 0.72 }),
        },
        [
          { path: ['opToAup', 'aupToAudio'], kind: 'line', rate: 0.9 },
          { path: ['aupToBlocks'], kind: 'cmd', rate: 0.7 },
          { path: ['blocksToAudio'], kind: 'bin', rate: 1.2 },
        ],
      ),
    },
    {
      short: 'Tables & fix',
      chapter: 'technique',
      title: 'Editable rule tables and isolated fault recovery',
      body: [
        'Textual views also separate rules from code and simplify crash recovery (TAOUP Ch. 6, pp. 176–179, 185–186). Like <code>Freeciv</code>’s read-only <code>.ruleset</code> tables edited by maintainers, Pressroom stores mix rules in plain text (25 µs parse).',
        'If block <code>E</code> fails mid-write, 5 of 6 chunks stay intact. The operator drops or swaps block <code>E</code> in <code>episode.aup</code> in 25 s with 0 B lost elsewhere.',
      ],
      callout: { kind: 'tip', text: 'Small blocks plus text manifests turn catastrophic file corruption into a one-line edit.' },
      changes: [
        '+ Freeciv-style ruleset.tab alongside XML',
        '~ Block E marked damaged (isolated)',
        '~ Lookup speed 60 → 25 µs',
        '~ Repair time 15 → 25 s',
      ],
      metrics: { readUs: 25, diffOk: 'Yes', loss: 0, repairS: 25 },
      scene: scene(
        {
          op: operator({ tags: [tag('25 s patch', 'green')] }),
          aup: box(395, 92, 'episode.aup + .tab', { icon: 'table', tone: 'violet', sub: 'XML + Freeciv-style table' }),
          blocks: blocks({
            cells: { 4: 'abort' },
            marks: [mark(4, '1 bad block', 'red', 'bottom')],
          }),
          reader: audio({ sub: 'skips E · live', tags: [tag('5/6 blocks ok', 'green')] }),
          info: panel(395, 405, 'Fault isolation & plain tables', [
            '+ Freeciv: read-only .ruleset',
            '! block E damaged -> 5/6 intact',
            '+ vi episode.aup -> drop block E',
            '# isolated fault, 25 s recovery',
          ]),
        },
        {
          opToAup: link('op', 'aup', { label: 'patch', fromSide: 't', toSide: 'l' }),
          aupToBlocks: link('aup', 'blocks', { label: 'skip E', fromSide: 'b', toSide: 't', labelAt: 0.34 }),
          aupToAudio: link('aup', 'reader', { label: 'rules + map', fromSide: 'r', toSide: 't' }),
          blocksToAudio: link('blocks', 'reader', { label: 'read A–D, F', fromSide: 'r', toSide: 'l', labelAt: 0.72 }),
        },
        [
          { path: ['opToAup', 'aupToAudio'], kind: 'line', rate: 0.9 },
          { path: ['aupToBlocks'], kind: 'cmd', rate: 0.7 },
          { path: ['blocksToAudio'], kind: 'bin', rate: 1.1 },
        ],
      ),
    },
    {
      short: 'Syntax guard',
      chapter: 'tradeoff',
      title: 'Manual edits need syntax guards before overwrite',
      body: [
        'Editable views add a human risk: a typo or missing comma in <code>xterm.src</code> or <code>cover.sng</code> could corrupt the live binary cache on recompile.',
        'Check syntax with <code>tic -c</code>, compile into staging with <code>tic -x -o /tmp/ti</code>, then swap atomically. Bad input aborts safely, leaving the 12 µs binary untouched (0 B lost); valid edits finish in 30 s.',
      ],
      callout: { kind: 'warn', text: 'Never compile human-edited text directly over a live binary cache. Validate into a staging file first.' },
      changes: [
        '− episode.aup + .au block files',
        '+ tic -c check + staged compile guard',
        '~ press-audio → press-tui',
        '~ Live terminfo protected on typo',
        '~ Lookup speed 25 → 12 µs',
        '~ Repair time 25 → 30 s',
      ],
      metrics: { readUs: 12, diffOk: 'Yes', loss: 0, repairS: 30 },
      scene: guardedScene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Keep binary fast, keep the human view editable',
      body: [
        `<ul class="takeaways">
          <li><b>Pair binary caches with textualizers:</b> <code>infocmp</code>/<code>tic</code> and <code>sng</code> keep microsecond reads while unlocking <code>diff</code> and <code>vi</code>.</li>
          <li><b>Demand lossless round-trips:</b> Text export and recompile must preserve every flag and chunk with <code>0 B</code> loss.</li>
          <li><b>Split huge blobs into block files + XML:</b> Like classic (pre-3.0) Audacity (<code>.au</code> + <code>.aup</code>), small chunks isolate faults while text holds structure.</li>
          <li><b>Put rules in plain tables:</b> Like <code>Freeciv</code>’s <code>.ruleset</code> files, rules live in read-only text tables that maintainers edit and no program rewrites.</li>
          <li><b>Guard manual recompiles:</b> Check syntax (<code>tic -c</code>), compile into staging (<code>tic -x -o</code>), and swap atomically on success.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Pipes, File Descriptors &amp; Filter Pipelines</b>. How Unix wires independent programs together using descriptors 0, 1, and 2 and bounded kernel pipes.' },
      metrics: { readUs: 12, diffOk: 'Yes', loss: 0, repairS: 30 },
      scene: guardedScene,
    },
  ],
};
