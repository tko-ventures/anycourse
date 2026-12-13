import { box, log, panel, link, tag, scene } from '../../../engine/kit.js';

// Pressroom shared-world cast: source files on the left, press-build engine in the
// center, Disk / Output on the right, strace / perf and Asset server along the top,
// and an empirical measurement / diagnostic panel along the bottom.
const src = (o = {}) => box(95, 215, 'draft.md + assets', { icon: 'file', tone: 'blue', sub: '256 KiB + 400 files', ...o });
const press = (o = {}) => box(395, 215, 'press-build', { icon: 'gear', tone: 'teal', ...o });
const disk = (o = {}) => box(695, 215, 'Disk / Output', { icon: 'disk', tone: 'teal', sub: 'HTML + manifest', ...o });

const profiler = (o = {}) => box(395, 78, 'strace / perf', { icon: 'search', tone: 'pink', sub: 'live profiler', ...o });
const net = (o = {}) => box(695, 78, 'Asset server', { icon: 'service', tone: 'orange', sub: 'remote media store', ...o });

const readBuf = (slots, to, o = {}) => log(145, 78, 'read(2) buffer', {
  slots,
  to,
  offsets: false,
  labelAt: 'top',
  tone: 'green',
  ...o,
});

const memLayout = (keys, o = {}) => log(145, 78, 'asset array', {
  slots: 6,
  to: keys.length,
  keys: keys.split(''),
  offsets: false,
  labelAt: 'top',
  tone: 'green',
  ...o,
});

const inSrc = (o = {}) => link('src', 'press', { label: 'read(2)', ...o });
const outDisk = (o = {}) => link('press', 'disk', { label: 'write(2)', fromSide: 'r', fromShift: 8, toSide: 'l', toShift: 8, ...o });
const toProf = (o = {}) => link('press', 'profiler', { label: 'trace', fromSide: 't', toSide: 'b', labelAt: 0.72, ...o });
const toNet = (o = {}) => link('press', 'net', { label: 'RPC', fromSide: 'r', fromShift: -14, toSide: 'l', mid: 0.55, labelAt: 0.72, ...o });

const finalScene = scene(
  {
    memLayout: memLayout('ABCDEF', { sub: 'contiguous · L1/L2 cache fit' }),
    profiler: profiler({ sub: '300 ms · 40× faster' }),
    net: net({ sub: '1 batch manifest RPC' }),
    src: src({ sub: '1 sequential pack' }),
    press: press({ sub: '64 KiB buf · clean code', load: 0.12, tags: [tag('local + batched', 'green')] }),
    disk: disk({ sub: 'sequential write' }),
    board: panel(400, 405, '64 KiB cap vs over-buffering', [
      '+ 64 KiB read(2): 6 calls (0.13 ms)',
      '+ contiguous + batch RPC: 300 ms',
      '# 64 MiB buffer wastes RAM & stalls',
      '# stop tuning once target is met',
    ], { w: 360 }),
  },
  {
    inSrc: inSrc({ label: '64 KiB pack' }),
    toLayout: link('src', 'memLayout', { label: 'packed', fromSide: 't', toSide: 'b', toShift: -40 }),
    toProf: toProf({ label: 'verified' }),
    toNet: toNet({ label: '1 batch RPC', style: 'dashed' }),
    outDisk: outDisk({ label: '64 KiB seq' }),
  },
  [
    { path: ['inSrc', 'outDisk'], kind: 'line', rate: 1.6 },
    { path: ['toLayout'], kind: 'line', rate: 1.2 },
    { path: ['toProf'], kind: 'diag', rate: 0.5 },
    { path: ['toNet'], kind: 'cmd', bounce: true, back: 'ack', rate: 0.5 },
  ],
);

export default {
  id: 'measure-locality',
  title: 'Measure First: Profiling & Locality',
  summary: 'Measure bottlenecks with profiling before tuning, then fix nonlocality in syscalls, cache, disk, and RPCs.',
  minutes: 10,
  level: 'intermediate',
  metrics: [
    { key: 'syscalls', label: 'Syscalls', better: 'lower' },
    { key: 'timeMs', label: 'Runtime', unit: 'ms', better: 'lower' },
    { key: 'cplx', label: 'Code complexity', better: 'lower' },
    { key: 'speedup', label: 'Speedup', unit: '×', better: 'higher' },
  ],
  legend: ['line', 'cmd', 'diag', 'bin', 'fail'],
  goals: [
    { text: 'Why blind micro-tuning on a cold loop wastes effort', step: 2 },
    { text: 'How profiling with strace and perf exposes real bottlenecks', step: 3 },
    { text: 'Why nonlocality across syscalls, cache, disk, and RPCs slows programs', step: 4 },
    { text: 'How 4 KiB and 64 KiB buffering cuts syscall overhead sharply', step: 5 },
    { text: 'How spatial cache locality and batched RPCs unlock a 40× speedup', step: 9 },
  ],
  quiz: [
    {
      q: 'Pressroom’s <code>press-build</code> takes 12,000 ms. An engineer spends a week rewriting a cold string loop for a 1% gain, raising bug risk. Which rule did they break?',
      options: [
        'Rule of Composition: split every formatter into a separate shell binary first',
        'Rule of Optimization: measure before tuning instead of guessing hot spots',
        'Rule of Representation: move all string escaping into a binary lookup table',
      ],
      answer: 1,
      why: 'Under TAOUP’s Rule of Optimization, prototype cleanly first and measure where runtime actually goes before optimizing. Optimizing cold code adds complexity without real speedups.',
    },
    {
      q: 'On a 256 KiB file, <code>block_size=1</code> issues 262,146 <code>read(2)</code> calls while <code>block_size=65536</code> issues 6. What makes <code>block_size=1</code> so much slower?',
      options: [
        'Paying a user→kernel→user crossing for every single byte',
        'The C compiler failed to unroll the inner loop at -O2 optimization',
        'The disk hardware had to spin down between every single byte read',
      ],
      answer: 0,
      why: 'Each <code>read(2)</code> crosses from user space into the kernel and back (a mode switch). Calling it 262,146 times pays massive <b>syscall overhead</b> even untraced (~0.12 s vs microseconds at 64 KiB), and <code>strace</code> inflates each call’s cost further.',
    },
    {
      q: 'After buffering I/O to 64 KiB chunks, <code>press-build</code> still spends 2,300 ms jumping across pointer-chased structs and 400 scattered asset files. What is the remaining bottleneck?',
      options: [
        'Text streams are too verbose for buffered read(2) calls to help',
        'CPU cache misses and random disk seeks caused by spatial nonlocality',
        'The 64 KiB buffer is too small and should grow to 64 MiB immediately',
      ],
      answer: 1,
      why: 'Once syscalls shrink, <code>perf</code> reveals memory and disk <b>nonlocality</b>: scattered pointers miss L1/L2 caches and tiny ungrouped files force random seeks. Packing arrays and sequential streams fixes both.',
    },
    {
      q: 'Why does the team stop at 64 KiB I/O buffers instead of pre-allocating a 64 MiB buffer for every Pressroom filter?',
      options: [
        'Linux read(2) rejects any buffer size larger than 65,536 bytes',
        'Larger buffers always trigger more read(2) calls per megabyte',
        'Beyond the kernel’s knee, huge buffers waste RAM and stall downstream pipes',
      ],
      answer: 2,
      why: 'Going from 4 KiB to 64 KiB already cuts 256 KiB <code>read(2)</code> calls from 66 to 6 (0.13 ms traced). Oversized buffers bloat memory and delay downstream stages without meaningful gains.',
    },
  ],
  steps: [
    {
      short: 'Baseline',
      chapter: 'setup',
      title: 'Pressroom builds take 12 seconds without measuring',
      body: [
        'Pressroom’s <code>press-build</code> compiles <code>draft.md</code>, a 256 KiB template index, and 400 asset files into HTML previews.',
        'In this illustrative baseline, the build works cleanly with Low code complexity, yet takes 12,000 ms (12 s) across 524,292 syscalls.',
        'TAOUP Ch. 1 (p. 46) states the <span class="term">Rule of Optimization</span>: “Prototype before polishing. Get it working before you optimize it.”',
      ],
      callout: { kind: 'insight', text: 'Clean, working code is the right starting point. Guesswork tuning before you measure is where trouble starts.' },
      metrics: { syscalls: 524292, timeMs: 12000, cplx: 'Low', speedup: 1 },
      scene: scene(
        {
          src: src(),
          press: press({ sub: 'clean code · 12 s', load: 0.75 }),
          disk: disk(),
          board: panel(400, 405, 'Baseline build (unmeasured)', [
            '  status: builds valid HTML',
            '  code complexity: Low (readable)',
            '! total runtime: 12,000 ms (12 s)',
            '# cause unknown: no trace yet',
          ], { w: 350 }),
        },
        {
          inSrc: inSrc({ label: 'reads' }),
          outDisk: outDisk({ label: 'writes' }),
        },
        [
          { path: ['inSrc', 'outDisk'], kind: 'line', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Micro-tune',
      chapter: 'problem',
      title: 'Blind micro-tuning speeds a cold loop by 1%',
      body: [
        'Assuming string escaping is slow, an engineer spends a week replacing clear code in <code>press-build</code> with bitmasks, pointer tricks, and manual loop unrolling.',
        'Because that arithmetic loop only took 2% of runtime, the build drops by 120 ms to 11,880 ms (1.01× speedup).',
        'Meanwhile, Code complexity jumps to High, violating clarity for almost zero gain (TAOUP Ch. 12, p. 327).',
      ],
      callout: { kind: 'warn', text: 'Optimizing code you have not measured trades simplicity and maintainability for phantom speedups on cold paths.' },
      changes: ['~ press-build micro-tuned (cold loop)', '~ Runtime 12,000 → 11,880 ms', '~ Code complexity Low → High', '~ Speedup 1 → 1.01×'],
      metrics: { syscalls: 524292, timeMs: 11880, cplx: { v: 'High', tone: 'bad' }, speedup: 1.01 },
      scene: scene(
        {
          src: src(),
          press: press({ sub: 'bit-twiddled · 11.88 s', state: 'hot', load: 0.74, tags: [tag('1% gain · brittle', 'red')] }),
          disk: disk(),
          board: panel(400, 405, 'Premature micro-optimization', [
            '! 1 week spent on string escaper',
            '! cold path was only 2% of time',
            '~ runtime: 12,000 -> 11,880 ms',
            '! code complexity: Low -> High',
          ], { w: 350 }),
        },
        {
          inSrc: inSrc({ label: 'reads' }),
          outDisk: outDisk({ label: 'writes' }),
        },
        [
          { path: ['inSrc', 'outDisk'], kind: 'line', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Measure first',
      chapter: 'solution',
      title: 'Profiling exposes where time actually goes',
      body: [
        'The team reverts the bit-twiddling back to Low complexity (12,000 ms). Next, they run <span class="term">profiling</span> to measure where CPU time, kernel calls, and cache stalls actually go.',
        'TAOUP (Ch. 12, p. 328; Ch. 15, p. 410, naming <code>gprof</code>) says to profile first; modern Linux equivalents include <code>strace -c</code> and <code>perf</code>.',
        'The trace flips their assumptions: 98% of runtime sits in I/O, seeks, and network calls, not arithmetic.',
      ],
      callout: { kind: 'tip', text: 'TAOUP Ch. 12 (p. 328): intuition is a poor guide to bottlenecks, even in code you know intimately; use a profiler.' },
      changes: ['+ strace / perf profiler attached', '~ press-build reverted to clean code', '~ Runtime 11,880 → 12,000 ms', '~ Code complexity High → Low', '~ Speedup 1.01 → 1×'],
      metrics: { syscalls: 524292, timeMs: 12000, cplx: { v: 'Low', tone: 'good' }, speedup: 1 },
      scene: scene(
        {
          profiler: profiler({ sub: 'strace -c + perf' }),
          src: src(),
          press: press({ sub: 'clean code · measured', load: 0.75 }),
          disk: disk(),
          board: panel(400, 405, 'perf + strace breakdown', [
            '! 62% kernel syscall wait',
            '! 28% disk seeks & cache misses',
            '! ~8% remote asset RPC waits',
            '#  2% string-escape arithmetic',
          ], { w: 350 }),
        },
        {
          inSrc: inSrc({ label: 'reads' }),
          toProf: toProf({ label: 'samples' }),
          outDisk: outDisk({ label: 'writes' }),
        },
        [
          { path: ['inSrc', 'outDisk'], kind: 'line', rate: 0.7 },
          { path: ['toProf'], kind: 'diag', rate: 1.4 },
        ],
      ),
    },
    {
      short: 'Nonlocality',
      chapter: 'problem',
      title: 'The real culprit is nonlocality across four boundaries',
      body: [
        'TAOUP Ch. 12 (pp. 330–331) warns against <span class="term">nonlocality</span>: placing related data far apart across the memory hierarchy (CPU cache, RAM, disk). The same penalty extends to kernel crossings and network round trips (p. 331).',
        'Profiling reveals four nonlocality traps in <code>press-build</code>: 1-byte syscalls, CPU cache misses, random disk seeks across 400 files, and chatty per-asset RPCs.',
        'In our lab container, reading a 256 KiB file 1 byte at a time forces 262,146 <code>read(2)</code> calls. That loop takes about 0.12 s untraced (roughly 1,000× the 64 KiB case), and 3.30 s reported under <code>strace -e trace=read -c</code>.',
      ],
      changes: ['+ Asset server (400 chatty RPCs)', '~ Runtime 12,000 ms marked bottlenecked'],
      metrics: { syscalls: { v: 524292, tone: 'bad' }, timeMs: { v: 12000, tone: 'bad' }, cplx: 'Low', speedup: 1 },
      scene: scene(
        {
          profiler: profiler({ sub: '4 nonlocality traps' }),
          net: net({ sub: '400 tiny RPCs · 900 ms', state: 'hot' }),
          src: src({ sub: '1 B reads + 400 files' }),
          press: press({ sub: '1 B I/O + ptr chase', state: 'hot', load: 0.92, tags: [tag('nonlocal', 'red')] }),
          disk: disk({ sub: 'random seeks' }),
          board: panel(400, 405, 'Four layers of nonlocality', [
            '! 1. Kernel: 262,146x 1 B read(2)',
            '! 2. Cache: scattered struct ptrs',
            '! 3. Disk: 400 tiny ungrouped seeks',
            '! 4. Net: 400 serial asset RPCs',
          ], { w: 360 }),
        },
        {
          inSrc: inSrc({ label: '1 B read(2)', tone: 'red' }),
          toProf: toProf({ label: 'trace' }),
          toNet: toNet({ label: '400 RPCs', tone: 'red' }),
          outDisk: outDisk({ label: '1 B write(2)', tone: 'red' }),
        },
        [
          { path: ['inSrc', 'outDisk'], kind: 'line', rate: 3.2 },
          { path: ['toProf'], kind: 'diag', rate: 1.5 },
          { path: ['toNet'], kind: 'cmd', bounce: true, back: 'ack', rate: 2.2 },
        ],
      ),
    },
    {
      short: '4 KiB buffer',
      chapter: 'solution',
      title: 'Page-sized 4 KiB buffering cuts syscall overhead',
      body: [
        'Each kernel crossing pays <span class="term">syscall overhead</span>: saving user registers, switching into kernel mode, copying bytes, and returning.',
        'On the lab’s 256 KiB (262,144-byte) file, switching <code>read(2)</code> to a 4,096-byte page buffer transforms the trace. Calls drop from 262,146 (3.30 s traced) to 66 calls (0.000878 s).',
        'Buffering both reads and writes in <code>press-build</code> cuts total syscalls to 4,200 and drops runtime to 4,000 ms (3× speedup).',
      ],
      callout: { kind: 'insight', text: 'Batching 4,096 bytes per syscall matches the OS memory page size and eliminates 99.97% of kernel crossings on that file.' },
      changes: ['+ read(2) buffer (4,096 B page)', '~ Syscalls 524,292 → 4,200', '~ Runtime 12,000 → 4,000 ms', '~ Speedup 1 → 3×'],
      metrics: { syscalls: 4200, timeMs: 4000, cplx: 'Low', speedup: 3 },
      scene: scene(
        {
          readBuf: readBuf(6, 4, { sub: 'block_size=4096 · 66 reads' }),
          profiler: profiler({ sub: 'strace: 0.88 ms' }),
          net: net({ sub: '400 tiny RPCs · 900 ms' }),
          src: src(),
          press: press({ sub: '4 KiB buffered I/O', load: 0.55 }),
          disk: disk({ sub: '4 KiB writes' }),
          board: panel(400, 405, 'strace -e trace=read -c (256 KiB)', [
            '! bs=1:     262,146 calls (3.30 s)',
            '+ bs=4096:       66 calls (0.88 ms)',
            '# 64 page reads + startup + EOF',
          ], { w: 360 }),
        },
        {
          inSrc: inSrc({ label: '4 KiB read(2)' }),
          toBuf: link('src', 'readBuf', { label: 'fill 4 KiB', fromSide: 't', toSide: 'b', toShift: -40 }),
          toProf: toProf({ label: 'strace -c' }),
          toNet: toNet({ label: '400 RPCs' }),
          outDisk: outDisk({ label: '4 KiB write(2)' }),
        },
        [
          { path: ['inSrc', 'outDisk'], kind: 'line', rate: 1.4 },
          { path: ['toBuf'], kind: 'line', rate: 1.0 },
          { path: ['toProf'], kind: 'diag', rate: 0.8 },
          { path: ['toNet'], kind: 'cmd', bounce: true, back: 'ack', rate: 1.6 },
        ],
      ),
    },
    {
      short: '64 KiB chunk',
      chapter: 'technique',
      title: '64 KiB chunks cut read(2) calls to six',
      body: [
        'Raising the read buffer from 4,096 B to 65,536 B (64 KiB) matches Linux’s default 64 KiB pipe capacity (readahead defaults to 128 KiB).',
        'Under <code>strace -e trace=read -c</code> on 256 KiB, <code>read(2)</code> drops to 6 calls in 0.000134 s. That is 262,146 / 6 = 43,691× fewer reads than 1-byte I/O.',
        'Total syscalls in <code>press-build</code> drop to 2,800 and runtime improves to 3,200 ms (3.75× speedup).',
      ],
      changes: ['~ read(2) buffer 4 KiB → 64 KiB (6 calls)', '~ Syscalls 4,200 → 2,800', '~ Runtime 4,000 → 3,200 ms', '~ Speedup 3 → 3.75×'],
      metrics: { syscalls: 2800, timeMs: 3200, cplx: 'Low', speedup: 3.75 },
      scene: scene(
        {
          readBuf: readBuf(6, 6, { sub: 'block_size=65536 · 6 reads' }),
          profiler: profiler({ sub: 'strace: 0.13 ms' }),
          net: net({ sub: '400 tiny RPCs · 900 ms' }),
          src: src(),
          press: press({ sub: '64 KiB chunks', load: 0.44 }),
          disk: disk({ sub: '64 KiB writes' }),
          board: panel(400, 405, 'strace -e trace=read -c (256 KiB)', [
            '! bs=1:     262,146 calls (3.30 s)',
            '  bs=4096:       66 calls (0.88 ms)',
            '+ bs=65536:       6 calls (0.13 ms)',
          ], { w: 360 }),
        },
        {
          inSrc: inSrc({ label: '64 KiB read(2)' }),
          toBuf: link('src', 'readBuf', { label: 'fill 64 KiB', fromSide: 't', toSide: 'b', toShift: -40 }),
          toProf: toProf({ label: 'strace -c' }),
          toNet: toNet({ label: '400 RPCs' }),
          outDisk: outDisk({ label: '64 KiB write(2)' }),
        },
        [
          { path: ['inSrc', 'outDisk'], kind: 'line', rate: 1.0 },
          { path: ['toBuf'], kind: 'line', rate: 0.7 },
          { path: ['toProf'], kind: 'diag', rate: 0.6 },
          { path: ['toNet'], kind: 'cmd', bounce: true, back: 'ack', rate: 1.6 },
        ],
      ),
    },
    {
      short: 'Cache & disk',
      chapter: 'problem',
      title: 'Re-profiling reveals CPU cache and disk seeks',
      body: [
        'With syscalls tamed, why does <code>press-build</code> still take 3,200 ms instead of 300 ms? The team runs <code>perf</code> and <code>strace -T</code> instead of guessing.',
        'The second profile finds two spatial nonlocality traps. Scattered linked-list records trigger CPU cache misses, while opening 400 tiny files forces random disk seeks.',
        'Every time you fix the top bottleneck, the next layer of the memory hierarchy becomes visible.',
      ],
      callout: { kind: 'insight', text: 'Optimization is iterative: measure, fix the top hotspot, then measure again because the bottleneck just moved.' },
      changes: ['− read(2) buffer view', '+ asset array (scattered pointers)', '~ Disk seeks & cache misses flagged'],
      metrics: { syscalls: 2800, timeMs: { v: 3200, tone: 'warn' }, cplx: 'Low', speedup: 3.75 },
      scene: scene(
        {
          memLayout: memLayout('ABC', { tone: 'red', cells: { 1: 'gone', 3: 'gone', 5: 'gone' }, sub: 'heap-scattered · cache miss' }),
          profiler: profiler({ sub: 'off-CPU + perf: 72% stall' }),
          net: net({ sub: '400 tiny RPCs · 900 ms' }),
          src: src({ sub: '400 scattered files' }),
          press: press({ sub: 'pointer-chasing structs', state: 'hot', load: 0.44, tags: [tag('L2 miss + seeks', 'amber')] }),
          disk: disk({ sub: '400 random opens' }),
          board: panel(400, 405, 'off-CPU + perf profile', [
            '! 40% random disk seeks (strace -T)',
            '! 32% cache misses (perf stat)',
            '  28% 400 asset RPCs (strace -T)',
            '#  0% read(2) syscall overhead',
          ], { w: 360 }),
        },
        {
          inSrc: inSrc({ label: '400 opens', tone: 'red' }),
          toLayout: link('src', 'memLayout', { label: 'scattered', fromSide: 't', toSide: 'b', toShift: -40, style: 'dashed', tone: 'red' }),
          toProf: toProf({ label: 'perf + strace' }),
          toNet: toNet({ label: '400 RPCs' }),
          outDisk: outDisk({ label: '64 KiB write(2)' }),
        },
        [
          { path: ['inSrc', 'outDisk'], kind: 'bin', rate: 1.3 },
          { path: ['toLayout'], kind: 'fail', rate: 1.1 },
          { path: ['toProf'], kind: 'diag', rate: 1.1 },
          { path: ['toNet'], kind: 'cmd', bounce: true, back: 'ack', rate: 1.5 },
        ],
      ),
    },
    {
      short: 'Sequential',
      chapter: 'solution',
      title: 'Contiguous memory and sequential reads restore locality',
      body: [
        'To restore spatial locality, Pressroom packs asset metadata into one contiguous flat array so CPU hardware prefetchers hit L1/L2 cache lines in order.',
        'On disk, it groups the 400 small assets into one sequential archive pack, replacing 400 random <code>open(2)</code> and seek cycles with a single streaming scan.',
        'Syscalls drop from 2,800 to 480 and runtime falls from 3,200 ms to 1,200 ms (10× speedup).',
      ],
      changes: ['~ asset array packed contiguously', '~ draft.md + assets packed sequentially', '~ Syscalls 2,800 → 480', '~ Runtime 3,200 → 1,200 ms', '~ Speedup 3.75 → 10×'],
      metrics: { syscalls: 480, timeMs: 1200, cplx: 'Low', speedup: 10 },
      scene: scene(
        {
          memLayout: memLayout('ABCDEF', { sub: 'contiguous · L1/L2 cache fit' }),
          profiler: profiler({ sub: 'off-CPU + perf: local fixed' }),
          net: net({ sub: '400 tiny RPCs · 900 ms', state: 'hot' }),
          src: src({ sub: '1 sequential pack' }),
          press: press({ sub: 'linear array + stream', load: 0.24, tags: [tag('local cache + disk', 'green')] }),
          disk: disk({ sub: 'sequential write' }),
          board: panel(400, 405, 'off-CPU + perf (after locality fix)', [
            '+ cache misses (perf stat): < 2%',
            '+ disk seeks: 400 -> 1 stream',
            '! 75% time in 400 RPCs (strace -T)',
            '# 400 x 2.25 ms = 900 ms on wire',
          ], { w: 360 }),
        },
        {
          inSrc: inSrc({ label: '64 KiB pack' }),
          toLayout: link('src', 'memLayout', { label: 'packed', fromSide: 't', toSide: 'b', toShift: -40 }),
          toProf: toProf({ label: 'perf + strace' }),
          toNet: toNet({ label: '400 RPCs', tone: 'red' }),
          outDisk: outDisk({ label: '64 KiB seq' }),
        },
        [
          { path: ['inSrc', 'outDisk'], kind: 'line', rate: 1.4 },
          { path: ['toLayout'], kind: 'line', rate: 1.2 },
          { path: ['toProf'], kind: 'diag', rate: 0.7 },
          { path: ['toNet'], kind: 'cmd', bounce: true, back: 'ack', rate: 2.0 },
        ],
      ),
    },
    {
      short: 'Batch & cost',
      chapter: 'tradeoff',
      title: 'Batch the chatty RPCs, then know when to stop',
      body: [
        'One last nonlocality remains: 400 separate network RPCs to the Asset server at 2.25 ms each (400 × 2.25 = 900 ms).',
        'Collapsing them into 1 batched manifest request cuts syscalls to 84 and runtime to 300 ms. That is 40× faster (12,000 / 300 = 40) with Low complexity.',
        'Why stop at 64 KiB buffers? Pushing to 64 MiB wastes RAM and stalls downstream pipes for tiny extra gains.',
      ],
      callout: { kind: 'tip', text: 'Stop tuning once your measured target is met. Every extra layer of buffering or caching trades memory and latency for diminishing returns.' },
      changes: ['~ Asset server 400 RPCs → 1 batch manifest', '~ Syscalls 480 → 84', '~ Runtime 1,200 → 300 ms', '~ Speedup 10 → 40×'],
      metrics: { syscalls: 84, timeMs: 300, cplx: 'Low', speedup: 40 },
      scene: finalScene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Measure first, then fix nonlocality',
      body: [
        `<ul class="takeaways">
          <li><b>Rule of Optimization:</b> build clean working code first, and never tune blind guesses on cold loops.</li>
          <li><b>Profile before editing:</b> <code>strace -c</code> and <code>perf</code> reveal whether time sits in CPU, syscalls, cache, disk, or RPCs.</li>
          <li><b>Cut syscall overhead:</b> 256 KiB drops from 262,146 <code>read(2)</code> calls (~0.12 s untraced, 3.30 s traced) to 66 (4 KiB) and 6 (64 KiB).</li>
          <li><b>Restore spatial locality:</b> contiguous arrays fit CPU cache lines, sequential packs avoid random disk seeks, and batched manifests kill chatty RPCs.</li>
          <li><b>Respect the knee:</b> stop once your target is met; oversized buffers waste RAM and add latency.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Throughput vs Latency: Batching, Overlap &amp; Caching</b>. How batching, overlap, and caching cut latency and raise throughput, and where each one bites.' },
      metrics: { syscalls: 84, timeMs: 300, cplx: 'Low', speedup: 40 },
      scene: finalScene,
    },
  ],
};
