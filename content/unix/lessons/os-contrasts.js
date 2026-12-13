import { box, log, zone, panel, link, tag, mark, scene } from '../../../engine/kit.js';

// Shared Pressroom cast for OS Styles: Byte Streams vs Record Worlds.
const unixZone = (o = {}) => zone(400, 108, 720, 148, 'Unix Host', { tone: 'green', sub: 'everything is bytes', ...o });
const recZone = (h = 165, y = 315, o = {}) => zone(400, y, 720, h, 'Record-OS Host', { tone: 'violet', sub: 'OS record formats', ...o });

const uExport = (x = 135, y = 122, o = {}) => box(x, y, 'press-export', { icon: 'gear', tone: 'teal', sub: 'writes bytes', ...o });
const uFile = (x = 400, y = 122, o = {}) => log(x, y, 'article.txt', { slots: 5, to: 4, keys: 'ABCD', offsets: false, tone: 'green', labelAt: 'top', sub: 'raw byte array', ...o });
const uSearch = (x = 655, y = 122, o = {}) => box(x, y, 'grep', { icon: 'filter', tone: 'green', sub: 'reads bytes', ...o });

const rExport = (y = 330, o = {}) => box(135, y, 'press-export', { icon: 'gear', tone: 'teal', sub: 'writes schema', ...o });
const rFile = (y = 330, o = {}) => log(400, y, 'ARTICLES.DAT', { slots: 5, to: 4, keys: 'ABCD', offsets: false, tone: 'violet', labelAt: 'top', sub: 'fixed 80B records', ...o });
const rTool = (y = 330, o = {}) => box(655, y, 'press-view', { icon: 'table', tone: 'violet', sub: 'matching schema', ...o });

const bridgedScene = scene(
  {
    imgFile: box(110, 130, 'cover.png', { icon: 'file', tone: 'violet', sub: 'PNG chunks' }),
    src2: box(110, 280, 'article.md', { icon: 'file', tone: 'blue', sub: 'MIME text' }),
    gate: box(350, 205, 'press-pack', { icon: 'shield', tone: 'amber', sub: 'checks headers', tags: [tag('opt-in schema', 'green')] }),
    pkg: log(620, 205, 'bundle.ndjson', {
      slots: 6,
      to: 5,
      keys: 'ABABC',
      labelAt: 'top',
      offsets: false,
      tone: 'green',
      marks: [mark(0, 'header', 'amber'), mark(5, 'valid', 'green')],
    }),
    summaryPanel: panel(400, 395, 'Best of both OS styles', [
      '+ kernel stays simple: byte streams',
      '+ pipes and grep work on raw I/O',
      '+ tools opt into schema checks',
    ]),
  },
  {
    in1: link('imgFile', 'gate', { label: 'PNG', labelAt: 0.25 }),
    in2: link('src2', 'gate', { label: 'text', labelAt: 0.25 }),
    out: link('gate', 'pkg', { label: 'verified stream' }),
  },
  [
    { path: ['in1'], kind: 'bin', rate: 0.7 },
    { path: ['in2'], kind: 'line', rate: 1 },
    { path: ['out'], kind: 'line', rate: 1.2 },
  ],
);

export default {
  id: 'os-contrasts',
  title: 'OS Styles: Byte Streams vs Record Worlds',
  summary: 'How Unix byte streams and cheap processes contrast with record-oriented and single-user OS styles.',
  minutes: 10,
  level: 'beginner',
  metrics: [
    { key: 'glue', label: 'Glue code', unit: 'LOC', better: 'lower' },
    { key: 'rigid', label: 'Schema rigidity', unit: '%', better: 'lower' },
    { key: 'reuse', label: 'Tool reuse', unit: '×', better: 'higher' },
    { key: 'meta', label: 'Typed metadata' },
  ],
  legend: ['line', 'bin', 'cmd', 'fail'],
  goals: [
    { text: 'Why record-oriented formats foil generic tools', step: 2 },
    { text: 'How uniform byte streams and file descriptors simplify I/O', step: 4 },
    { text: 'How cheap processes compose in shell pipelines', step: 5 },
    { text: 'How process boundaries isolate crashes', step: 6 },
    { text: 'Why untyped byte streams allow silent corruption', step: 8 },
  ],
  quiz: [
    {
      q: 'On a record-oriented OS, why does a generic text search tool fail to read Pressroom’s <code>ARTICLES.DAT</code> file?',
      options: [
        'Generic search tools only run inside a single-user GUI',
        'The OS record format keeps tools from reading it properly',
        'Text files on record systems are encrypted by default',
        'Pipes on record systems cannot transfer more than 80 bytes',
      ],
      answer: 1,
      why: 'In a record-oriented OS, the OS or its service libraries track opaque record formats that generic tools cannot read as the writer intended. On Unix, files are unstructured byte streams, so tools like <code>grep</code> read any file.',
    },
    {
      q: 'Why can <code>press-export</code> write to a disk file, a pipe, or a TCP socket without changing its output loop?',
      options: [
        'Each target exposes the same byte-stream file descriptor API',
        'The shell rewrites the binary machine code before each run',
        'Sockets automatically convert JSON into fixed 80-byte records',
        'Unix disables all permission checks on standard output',
      ],
      answer: 0,
      why: 'Every Unix file, pipe, and stream socket looks like a uniform sequence of bytes behind a file descriptor. Calling <code>write(2)</code> works the same way across all three.',
    },
    {
      q: 'In Step 6, <code>press-lint</code> dereferences a bad pointer and crashes. Why does <code>press-send</code> keep running on Unix?',
      options: [
        'Unix automatically repairs corrupted heaps in the background',
        'The shell catches the C pointer exception inside the pipe buffer',
        'Each stage runs inside its own kernel process and memory wall',
      ],
      answer: 2,
      why: 'Multi-user Unix isolates each process inside its own MMU-protected (memory management unit) address space. A crash kills only that process instead of bringing down every running program.',
    },
    {
      q: 'An author runs <code>cat notes.txt cover.png &gt; merged.out</code> and gets an unreadable PNG with zero warnings. Why did Unix allow it?',
      options: [
        '<code>cat</code> runs with root privileges that bypass file locks',
        'The <code>&gt;</code> operator strips PNG headers when redirecting text',
        'PNG files lack byte offsets on multi-user filesystems',
        'Unix files have no kernel type, so <code>cat</code> copies bytes blindly',
      ],
      answer: 3,
      why: 'Because the kernel treats every file as an untyped bag of bytes, <code>cat</code> prepends the text without checking formats, hiding the PNG magic bytes from viewers.',
    },
  ],
  steps: [
    {
      short: 'Two worlds',
      chapter: 'setup',
      title: 'Two operating systems, two views of a file',
      body: [
        'Pressroom exports author articles on two hosts. On the Unix host, <code>article.txt</code> is an unstructured array of bytes that <code>grep</code> can scan immediately.',
        'A <span class="term">record-oriented</span> OS (like classic VMS or IBM MVS) stores files with OS-managed record structures (fixed or variable-length records). Generic tools often cannot read <code>ARTICLES.DAT</code> as the writer intended.',
      ],
      callout: { kind: 'insight', text: 'A record-oriented OS tracks record formats in the OS or its service libraries. Unix leaves file structure to the programs that read and write the bytes.' },
      metrics: { glue: 20, rigid: 15, reuse: 4, meta: 'None' },
      scene: scene(
        {
          unixZone: unixZone(),
          uExport: uExport(),
          uFile: uFile(),
          uSearch: uSearch(),
          recZone: recZone(),
          rExport: rExport(),
          rFile: rFile(),
          rTool: rTool(),
        },
        {
          uw: link('uExport', 'uFile', { label: 'write' }),
          ur: link('uFile', 'uSearch', { label: 'read' }),
          rw: link('rExport', 'rFile', { label: 'put', labelAt: 0.35 }),
          rr: link('rFile', 'rTool', { label: 'get' }),
        },
        [
          { path: ['uw', 'ur'], kind: 'line', rate: 0.9 },
          { path: ['rw', 'rr'], kind: 'bin', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Schema lock',
      chapter: 'problem',
      title: 'Record formats foil generic tools',
      body: [
        'An editor wants to search exported articles with a standard text finder. On Unix, <code>grep</code> reads the stream unchanged.',
        'On the Record-OS host, the record library hands the search tool fixed 80-byte records it cannot interpret, so matches come back garbled or missing. Writing custom record adapters drives glue code to 140 LOC and cuts tool reuse to 1×.',
      ],
      callout: { kind: 'warn', text: 'When OS libraries track opaque record formats, generic utilities cannot read files reliably without custom glue.' },
      changes: [
        '− press-view',
        '+ text-search (opaque records)',
        '~ Glue code 20 → 140 LOC',
        '~ Schema rigidity 15 → 85%',
        '~ Tool reuse 4 → 1×',
        '~ Typed metadata None → Records',
      ],
      metrics: { glue: 140, rigid: 85, reuse: 1, meta: { v: 'Records', tone: 'warn' } },
      scene: scene(
        {
          unixZone: unixZone(),
          uExport: uExport(),
          uFile: uFile(),
          uSearch: uSearch(),
          recZone: recZone(),
          rExport: rExport(),
          rFile: rFile(),
          rSearch: box(655, 330, 'text-search', {
            icon: 'filter',
            tone: 'red',
            state: 'down',
            sub: 'garbled read',
            tags: [tag('opaque records', 'red')],
          }),
        },
        {
          uw: link('uExport', 'uFile', { label: 'write' }),
          ur: link('uFile', 'uSearch', { label: 'read' }),
          rw: link('rExport', 'rFile', { label: 'put', labelAt: 0.35 }),
          rr: link('rFile', 'rSearch', { label: '80B records', style: 'fail' }),
        },
        [
          { path: ['uw', 'ur'], kind: 'line', rate: 0.9 },
          { path: ['rw'], kind: 'bin', rate: 0.8 },
          { path: ['rr'], kind: 'fail', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Heavy IPC',
      chapter: 'problem',
      title: 'Sharing data needs heavy RPC and locks',
      body: [
        'Next, <code>press-export</code> must feed <code>press-lint</code> directly. Because the Record-OS treats process creation as expensive, teams wire long-lived servers together with binary RPC stubs and a lock manager.',
        'Every field change forces both programs to recompile shared struct definitions. Glue balloons to 260 LOC and rigidity climbs to 90%.',
      ],
      changes: [
        '− ARTICLES.DAT and text-search',
        '+ Binary RPC, press-lint, Lock Manager, and IPC Contract',
        '~ Glue code 140 → 260 LOC',
        '~ Schema rigidity 85 → 90%',
        '~ Typed metadata Records → Locked',
      ],
      metrics: { glue: 260, rigid: 90, reuse: 1, meta: { v: 'Locked', tone: 'bad' } },
      scene: scene(
        {
          unixZone: unixZone(),
          uExport: uExport(),
          uFile: uFile(),
          uSearch: uSearch(),
          recZone: recZone(250, 340),
          rExport: rExport(285),
          rRpc: box(400, 285, 'Binary RPC', { icon: 'service', tone: 'amber', sub: 'IDL stubs' }),
          rLint: box(655, 285, 'press-lint', { icon: 'filter', tone: 'violet', sub: 'stub v2' }),
          rLock: box(245, 405, 'Lock Manager', { icon: 'lock', tone: 'amber', sub: 'record locks' }),
          rSpec: panel(545, 405, 'IPC Contract', [
            '! 260 LOC glue stubs',
            '! fixed binary struct layout',
            '# both sides must recompile',
          ]),
        },
        {
          uw: link('uExport', 'uFile', { label: 'write' }),
          ur: link('uFile', 'uSearch', { label: 'read' }),
          toRpc: link('rExport', 'rRpc', { label: 'struct' }),
          fromRpc: link('rRpc', 'rLint', { label: 'call' }),
          lockLink: link('rLock', 'rRpc', { label: 'lock', fromSide: 't', toSide: 'b' }),
        },
        [
          { path: ['uw', 'ur'], kind: 'line', rate: 0.9 },
          { path: ['toRpc', 'fromRpc'], kind: 'bin', rate: 0.8 },
          { path: ['lockLink'], kind: 'cmd', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'Byte stream',
      chapter: 'solution',
      title: 'Unix unifies everything as a byte stream',
      body: [
        'Unix drops kernel record schemas entirely. Every file, pipe, and stream socket (TCP) is a <span class="term">byte stream</span>: an unstructured sequence of bytes with no kernel-imposed record boundaries.',
        'A <span class="term">file descriptor</span> is an integer handle representing an open file, pipe, or socket for uniform <code>read(2)</code> and <code>write(2)</code> calls. In Unix notation, <code>(2)</code> marks manual section 2, kernel syscalls. Glue drops from 260 to 15 LOC and tool reuse jumps to 8×.',
      ],
      callout: { kind: 'tip', text: 'Because <code>press-export</code> only sees bytes on a file descriptor, the caller chooses whether output goes to disk, a filter, or the network.' },
      changes: [
        '− Record-OS Host, press-export, Binary RPC, press-lint, Lock Manager, IPC Contract',
        '+ pipe, press-net socket, and One byte-stream interface panel',
        '~ Glue code 260 → 15 LOC',
        '~ Schema rigidity 90 → 10%',
        '~ Tool reuse 1 → 8×',
        '~ Typed metadata Locked → In-band',
      ],
      metrics: { glue: 15, rigid: 10, reuse: 8, meta: 'In-band' },
      scene: scene(
        {
          unixZone: zone(400, 250, 740, 420, 'Unix Host: Uniform Byte I/O', { tone: 'green', sub: 'read(2) · write(2)' }),
          uExport: uExport(125, 225),
          uFile: uFile(615, 118, { sub: 'FD 3 · disk file' }),
          pipe1: log(395, 225, 'pipe', { slots: 4, to: 3, keys: 'ABC', offsets: false, tone: 'green', labelAt: 'top', sub: 'FD 1 → FD 0' }),
          uSearch: uSearch(655, 225, { sub: 'filter stage' }),
          sockOut: box(635, 345, 'press-net', { icon: 'service', tone: 'orange', sub: 'FD 4 · socket' }),
          ioPanel: panel(180, 390, 'One byte-stream interface', [
            '+ read(fd, buf, n)',
            '+ write(fd, buf, n)',
            '# files, pipes, sockets match',
          ]),
        },
        {
          toFile: link('uExport', 'uFile', { label: 'FD 3', fromShift: -12, mid: 0.3 }),
          toPipe: link('uExport', 'pipe1', { label: 'FD 1' }),
          fromPipe: link('pipe1', 'uSearch', { label: 'FD 0' }),
          toSock: link('uExport', 'sockOut', { label: 'FD 4', fromSide: 'r', toSide: 'l', fromShift: 12, mid: 0.27 }),
        },
        [
          { path: ['toFile'], kind: 'line', rate: 0.7 },
          { path: ['toPipe', 'fromPipe'], kind: 'line', rate: 1.2 },
          { path: ['toSock'], kind: 'line', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Cheap fork',
      chapter: 'technique',
      title: 'Cheap processes compose in pipelines',
      body: [
        'On Unix, spawning a process with <code>fork(2)</code> and loading a program with <code>execve(2)</code> is fast enough to do for every command. Instead of packing features into one giant binary, the shell launches small stages wired by pipes.',
        'Adding <code>wc</code> to count published lines takes zero code changes in <code>press-export</code> or <code>grep</code>. Glue falls to 12 LOC and reuse hits 12×.',
      ],
      changes: [
        '− Unix Host zone, article.txt, press-net, and One byte-stream interface',
        '+ sh (shell), pipe 2, wc, and Why pipelines beat monoliths',
        '~ Glue code 15 → 12 LOC',
        '~ Tool reuse 8 → 12×',
      ],
      metrics: { glue: 12, rigid: 10, reuse: 12, meta: 'In-band' },
      scene: scene(
        {
          shell: box(400, 95, 'sh (shell)', { icon: 'split', tone: 'blue', sub: 'fork(2) + execve(2)' }),
          uExport: uExport(100, 255, { sub: 'PID 410' }),
          pipe1: log(245, 255, 'pipe 1', { slots: 4, to: 3, keys: 'ABC', offsets: false, tone: 'green', labelAt: 'top' }),
          uSearch: uSearch(395, 255, { sub: 'PID 411' }),
          pipe2: log(535, 255, 'pipe 2', { slots: 3, to: 2, keys: 'AC', offsets: false, tone: 'green', labelAt: 'top' }),
          p3: box(685, 255, 'wc', { icon: 'filter', tone: 'green', sub: 'PID 412' }),
          forkPanel: panel(400, 395, 'Why pipelines beat monoliths', [
            '+ 12 LOC shell wires 3 programs',
            '+ zero IDL or shared memory locks',
            '+ tools stay small and replaceable',
          ]),
        },
        {
          s1: link('shell', 'uExport', { style: 'dashed', fromSide: 'b', toSide: 't', label: 'spawn', labelAt: 0.25 }),
          s2: link('shell', 'uSearch', { style: 'dashed', fromSide: 'b', toSide: 't', label: 'spawn', labelAt: 0.25 }),
          s3: link('shell', 'p3', { style: 'dashed', fromSide: 'b', toSide: 't', label: 'spawn', labelAt: 0.25 }),
          l1: link('uExport', 'pipe1'),
          l2: link('pipe1', 'uSearch'),
          l3: link('uSearch', 'pipe2'),
          l4: link('pipe2', 'p3'),
        },
        [
          { path: ['s1'], kind: 'cmd', rate: 0.4 },
          { path: ['s2'], kind: 'cmd', rate: 0.4 },
          { path: ['s3'], kind: 'cmd', rate: 0.4 },
          { path: ['l1', 'l2', 'l3', 'l4'], kind: 'line', rate: 1.2 },
        ],
      ),
    },
    {
      short: 'Boundaries',
      chapter: 'technique',
      title: 'Multi-user boundaries isolate every crash',
      body: [
        'Unix grew up as a shared multi-user OS, unlike early single-user desktops (such as classic MacOS or MS-DOS). Every process lives inside a <span class="term">process boundary</span>: a kernel-enforced memory and user-ID wall that isolates programs from one another.',
        'If <code>press-lint</code> hits a bad pointer, the kernel kills only that process. <code>press-send</code> keeps running safely in its own space.',
      ],
      callout: { kind: 'insight', text: 'Cheap processes plus hard memory walls let Unix build complex workflows from disposable programs that cannot corrupt each other’s heaps.' },
      changes: [
        '− sh (shell), press-export, pipe 1, grep, pipe 2, wc, and Why pipelines beat monoliths',
        '+ Unix: Isolated Processes vs Single-User Flat Memory',
      ],
      metrics: { glue: 12, rigid: 10, reuse: 12, meta: 'In-band' },
      scene: scene(
        {
          unixIso: zone(210, 250, 340, 400, 'Unix: Isolated Processes', { tone: 'green', sub: 'UID + memory walls' }),
          uidA: zone(210, 175, 290, 130, 'PID 420 · user=alice', { tone: 'blue' }),
          procA: box(210, 185, 'press-lint', {
            icon: 'filter',
            tone: 'red',
            state: 'down',
            sub: 'segfaults',
            tags: [tag('killed safely', 'red')],
          }),
          uidB: zone(210, 345, 290, 130, 'PID 421 · user=carol', { tone: 'teal' }),
          procB: box(210, 355, 'press-send', {
            icon: 'mail',
            tone: 'orange',
            sub: 'unaffected',
            tags: [tag('keeps running', 'green')],
          }),
          deskZone: zone(590, 250, 340, 400, 'Single-User Flat Memory', { tone: 'red', sub: 'no memory walls' }),
          app1: box(590, 150, 'Plugin A', { icon: 'layers', tone: 'red', state: 'down', sub: 'bad pointer' }),
          app2: box(590, 285, 'Pressroom GUI', { icon: 'globe', tone: 'red', state: 'down', sub: 'heap corrupted' }),
          blastPanel: panel(590, 395, 'Crash blast radius', [
            '! 1 bad pointer crashes all apps',
            '+ Unix walls isolate fault to 1 PID',
          ]),
        },
        {
          corrupt: link('app1', 'app2', { style: 'fail', label: 'corrupts heap' }),
        },
        [
          { path: ['corrupt'], kind: 'fail', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'In-band tags',
      chapter: 'tradeoff',
      title: 'No kernel types means in-band headers',
      body: [
        'Dropping kernel file schemas has a real cost. Without OS-tracked record types, Unix programs cannot ask the filesystem what kind of data sits inside a byte stream.',
        'Instead, tools embed clues inside the stream itself: MIME headers, shebang lines (<code>#!</code>), or magic bytes. Parsing those conventions lifts glue from 12 to 30 LOC and nudges reuse down to 10×.',
      ],
      changes: [
        '− Unix: Isolated Processes (user=alice, press-lint, user=carol, press-send), Single-User Flat Memory (Plugin A, Pressroom GUI, Crash blast radius)',
        '+ press-export, stream with in-band headers, press-router, and In-band self-description',
        '~ Glue code 12 → 30 LOC',
        '~ Schema rigidity 10 → 15%',
        '~ Tool reuse 12 → 10×',
        '~ Typed metadata In-band → Header',
      ],
      metrics: { glue: 30, rigid: 15, reuse: 10, meta: 'Header' },
      scene: scene(
        {
          uExport: uExport(110, 185, { sub: 'emits headers' }),
          hdrStream: log(375, 185, 'stream', {
            slots: 6,
            to: 6,
            keys: 'HHABCD',
            offsets: false,
            tone: 'green',
            labelAt: 'top',
            cells: { '0-1': 'hot' },
            marks: [mark(0, 'MIME / #!', 'amber'), mark(2, 'payload', 'green', 'bottom')],
          }),
          router: box(655, 185, 'press-router', { icon: 'split', tone: 'blue', sub: 'sniffs header' }),
          hdrPanel: panel(400, 375, 'In-band self-description', [
            '> Content-Type: text/markdown',
            '> #!/usr/bin/env python3',
            '> \\x89PNG  (magic bytes)',
            '# parser reads bytes, not kernel',
          ]),
        },
        {
          l1: link('uExport', 'hdrStream', { label: 'write' }),
          l2: link('hdrStream', 'router', { label: 'sniff' }),
        },
        [
          { path: ['l1', 'l2'], kind: 'line', rate: 1.1 },
        ],
      ),
    },
    {
      short: 'Blind cat',
      chapter: 'problem',
      title: 'A bag of bytes lets tools corrupt streams',
      body: [
        'Because Unix tools only see bytes, nothing stops a naive command from mixing incompatible formats. Running <code>cat notes.txt cover.png &gt; merged.out</code> silently prepends UTF-8 text before raw PNG image bytes.',
        'The kernel reports no error, yet text in front of the PNG signature hides the magic bytes, so viewers reject it. Tool reuse drops to 8× and metadata turns fragile.',
      ],
      callout: { kind: 'warn', text: 'An untyped byte stream gives tools great reach, but also lets blind commands strip or corrupt structure without warning.' },
      changes: [
        '− press-export, stream, press-router, and In-band self-description',
        '+ notes.txt, cover.png, cat, merged.out, and Why the kernel stayed silent',
        '~ Tool reuse 10 → 8×',
        '~ Typed metadata Header → Fragile',
      ],
      metrics: { glue: 30, rigid: 15, reuse: 8, meta: { v: 'Fragile', tone: 'bad' } },
      scene: scene(
        {
          txtFile: box(115, 130, 'notes.txt', { icon: 'file', tone: 'blue', sub: 'UTF-8 text' }),
          imgFile: box(115, 285, 'cover.png', { icon: 'file', tone: 'violet', sub: 'binary PNG' }),
          catTool: box(330, 205, 'cat', { icon: 'merge', tone: 'green', sub: 'blind byte copy' }),
          badOut: log(635, 205, 'merged.out', {
            slots: 6,
            to: 6,
            keys: 'TTTTPP',
            labelAt: 'top',
            offsets: false,
            tone: 'red',
            cells: { '4-5': 'abort' },
            marks: [mark(4, 'buried PNG', 'red', 'bottom')],
          }),
          catPanel: panel(400, 395, 'Why the kernel stayed silent', [
            '! cat copies bytes, never types',
            '! text hides PNG magic bytes',
            '# viewers reject broken header',
          ]),
        },
        {
          l1: link('txtFile', 'catTool', { label: 'bytes', labelAt: 0.25 }),
          l2: link('imgFile', 'catTool', { label: 'bytes', labelAt: 0.25 }),
          l3: link('catTool', 'badOut', { label: 'no error!', style: 'dashed', tone: 'red', labelAt: 0.25 }),
        },
        [
          { path: ['l1'], kind: 'line', rate: 0.9 },
          { path: ['l2'], kind: 'bin', rate: 0.7 },
          { path: ['l3'], pattern: ['line', 'bin'], rate: 1 },
        ],
      ),
    },
    {
      short: 'Opt-in types',
      chapter: 'insight',
      title: 'Keep raw streams, opt into structure',
      body: [
        'Modern Unix keeps the raw byte stream as its universal floor so filters, shells, and editors always work. When strict typing matters, programs opt into self-describing containers like PNG chunks, MIME headers, or NDJSON records with a version and type field.',
        '<code>press-pack</code> validates those headers before bundling, trimming glue to 25 LOC and lifting safe reuse back to 11×.',
      ],
      callout: { kind: 'tip', text: 'Unix trades kernel-level file schemas for universal tools, then layers opt-in structure on top where safety demands it.' },
      changes: [
        '− notes.txt, cat, merged.out, and Why the kernel stayed silent',
        '+ article.md, press-pack, bundle.ndjson, and Best of both OS styles',
        '~ Glue code 30 → 25 LOC',
        '~ Tool reuse 8 → 11×',
        '~ Typed metadata Fragile → Opt-in',
      ],
      metrics: { glue: 25, rigid: 15, reuse: 11, meta: 'Opt-in' },
      scene: bridgedScene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap: byte streams vs record worlds',
      body: [
        `<ul class="takeaways">
          <li><b>Byte streams beat kernel schemas:</b> files, pipes, and stream sockets share one <code>read(2)</code>/<code>write(2)</code> interface, so generic tools work everywhere.</li>
          <li><b>Cheap processes enable pipelines:</b> fast <code>fork(2)</code> and <code>execve(2)</code> replace heavy binary RPC brokers and lock managers.</li>
          <li><b>Process boundaries contain crashes:</b> multi-user memory walls stop one bad pointer from corrupting unrelated programs.</li>
          <li><b>Untyped bytes trade safety for reach:</b> blind tools like <code>cat</code> can fuse incompatible files without kernel errors.</li>
          <li><b>Opt-in structure bridges both worlds:</b> self-describing headers (MIME, PNG chunks, versioned NDJSON) add typing without sacrificing universal streams.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Silence, Repair &amp; Least Surprise</b>. Why chatty output, swallowed errors, and surprising flags break clean pipelines.' },
      metrics: { glue: 25, rigid: 15, reuse: 11, meta: 'Opt-in' },
      scene: bridgedScene,
    },
  ],
};
