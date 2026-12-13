import { box, panel, link, tag, scene } from '../../../engine/kit.js';

// Pressroom shared-world cast: sources on the left, orchestration/core in the center,
// build outputs on the right, and a diagnostic/comparison panel at the bottom.
const sources = (o = {}) => box(85, 120, 'draft.md + JSON', { icon: 'file', tone: 'blue', sub: 'docs & assets', ...o });
const outputs = (o = {}) => box(700, 120, 'Build output', { icon: 'layers', tone: 'violet', sub: 'HTML + thumbs', ...o });

// Steps 1–3: single pure-C binary and profiler.
const pressAll = (o = {}) => box(395, 120, 'press-all (C)', { icon: 'code', tone: 'teal', sub: '900 LOC · 18 ms (illus.)', ...o });
const profiler = (o = {}) => box(395, 265, 'Profiler', { icon: 'search', tone: 'pink', sub: 'CPU & LOC audit', ...o });

// Steps 4–9: Python/shell glue + native core + FFI seam.
const pyGlue = (o = {}) => box(395, 120, 'Python glue', { icon: 'split', tone: 'blue', sub: '420 LOC · CLI & JSON', ...o });
const shHook = (o = {}) => box(78, 265, 'sh hook', { icon: 'filter', tone: 'green', sub: '40 LOC · cron', ...o });
const ffiSeam = (o = {}) => box(290, 265, 'FFI seam', { icon: 'shield', tone: 'amber', sub: '60 LOC · C ABI', ...o });
const nativeCore = (x = 395, o = {}) => box(x, 265, 'C native core', { icon: 'gear', tone: 'teal', sub: '280 LOC · 19 ms (illus.)', ...o });

const inSrc = (o = {}) => link('sources', 'pyGlue', { label: 'docs', ...o });
const outBuild = (o = {}) => link('pyGlue', 'outputs', { label: 'emit', ...o });
const shToGlue = (o = {}) => link('shHook', 'pyGlue', { label: 'trigger', fromSide: 'r', toSide: 'l', toShift: 14, mid: 0.22, labelAt: 0.3, ...o });

const modernScene = scene(
  {
    sources: sources(),
    pyGlue: pyGlue({ sub: '420 LOC · 0 mem bugs' }),
    shHook: shHook(),
    ffiSeam: ffiSeam({ sub: '60 LOC · PyO3' }),
    core: nativeCore(550, { label: 'Rust / Go core', sub: '260 LOC · 17 ms (illus.)', tags: [tag('0 mem bugs', 'green')] }),
    outputs: outputs({ sub: 'safe & fast' }),
    info: panel(420, 415, 'Modern 2026 polyglot trade-off', [
      '+ Rust PyO3: C speed, borrow-checked',
      '+ Go worker: static bin over pipe',
      '~ cost: dual-toolchain CI (illus. 780 LOC)',
    ], { w: 360 }),
  },
  {
    inSrc: inSrc(),
    shToGlue: shToGlue(),
    toFfi: link('pyGlue', 'ffiSeam', { label: 'buffer', fromSide: 'b', toSide: 't', fromShift: -18, ...oLinks() }),
    ffiCore: link('ffiSeam', 'core', { label: 'safe ABI', ...oLinks() }),
    outBuild: outBuild(),
  },
  [
    { path: ['inSrc'], kind: 'line', rate: 0.9 },
    { path: ['shToGlue', 'outBuild'], kind: 'cmd', rate: 0.7 },
    { path: ['toFfi', 'ffiCore'], kind: 'bin', bounce: true, back: 'bin', rate: 1.1 },
  ],
);

function oLinks() {
  return {};
}

export default {
  id: 'polyglot-glue',
  title: 'Polyglot Craft: Glue Languages & Native Cores',
  summary: 'Why writing everything in C stalls on glue, and how high-level glue plus small native cores win.',
  minutes: 10,
  level: 'intermediate',
  metrics: [
    { key: 'devDays', label: 'Dev time', unit: 'days', better: 'lower' },
    { key: 'loc', label: 'Total LOC', unit: 'LOC', better: 'lower' },
    { key: 'memBugs', label: 'Memory bugs', better: 'lower' },
    { key: 'hotMs', label: 'Hot-path time', unit: 'ms', better: 'lower' },
  ],
  legend: ['line', 'cmd', 'bin', 'diag', 'fail'],
  goals: [
    { text: 'Why string parsing and JSON stall a pure-C codebase', step: 2 },
    { text: 'How the Rule of Economy trades CPU cycles to save programmer time', step: 3 },
    { text: 'How a mixed strategy pairs glue code with a tiny native core', step: 5 },
    { text: 'How FFI crosses the boundary via a C ABI or narrow pipe', step: 7 },
    { text: 'Why modern Rust and Go cores pair cleanly with thin glue', step: 9 },
  ],
  quiz: [
    {
      q: 'Pressroom’s pure-C prototype hits 2,800 lines and 7 memory bugs, while its image loop takes only 18 ms. What should the team do next?',
      options: [
        'Rewrite the image loop in hand-tuned assembly to push 18 ms down to 12 ms',
        'Move JSON and glue into scripting while keeping only the hot loop native',
        'Add more custom string allocators in C until pointer bugs stop appearing',
      ],
      answer: 1,
      why: 'Under the Rule of Economy, programmer time is scarcer than CPU time. Moving string and JSON plumbing to a glue language eliminates memory bugs while preserving fast native loops.',
    },
    {
      q: 'In pure Python, Pressroom shrinks to 420 lines and 0 memory bugs, but hot-path image work jumps to 420 ms. Why keep Python at all?',
      options: [
        'Python compiles straight to machine code once the first batch finishes running',
        'Interpreted languages cannot invoke compiled libraries over a pipe or FFI',
        'Keep the CLI, JSON, and I/O in safe glue and compile only the measured hot loop',
      ],
      answer: 2,
      why: 'TAOUP’s mixed strategy avoids all-or-nothing choices. Keeping high-level glue for CLI, JSON, and I/O lets a tiny compiled core handle the measured bottleneck.',
    },
    {
      q: 'Calling a C image kernel via FFI skips spawning a child process, yet step 8 still triggers a crash. Why?',
      options: [
        'FFI shares host memory, so freed buffers or ABI skew crash the process',
        'Shell hooks cannot trigger Python scripts when a compiled library is loaded',
        'C functions cannot accept byte buffers unless serialized to JSON over stdin',
      ],
      answer: 0,
      why: 'In-process FFI shares the interpreter’s address space with raw native pointers. A lifetime bug or mismatched argument type crashes the entire process.',
    },
    {
      q: 'Why do modern teams often choose Rust (via PyO3) or Go for the native core behind Python or shell glue?',
      options: [
        'They eliminate the need to profile before writing native extensions',
        'Rust checks memory safety at compile time, and Go ships static workers',
        'They remove dual-toolchain build steps from continuous integration',
      ],
      answer: 1,
      why: 'Rust removes use-after-free and buffer-overflow bugs at the ABI boundary, while Go builds standalone workers easily driven over pipes. You still pay for maintaining two toolchains.',
    },
  ],
  steps: [
    {
      short: 'All in C',
      chapter: 'setup',
      title: 'Pressroom begins as one pure-C binary',
      body: [
        'Pressroom starts as <code>press-all</code>, an illustrative 900-line C program built in 12 days. It reads Markdown, resizes thumbnails, hashes outputs, and writes HTML in one binary.',
        'At this small size, C feels tidy: 0 memory bugs so far, and the pixel-resizing loop finishes in 18 ms.',
      ],
      metrics: { devDays: 12, loc: 900, memBugs: 0, hotMs: 18 },
      scene: scene(
        {
          sources: sources(),
          pressAll: pressAll(),
          outputs: outputs(),
          info: panel(395, 415, 'Pure-C prototype (illustrative)', [
            '+ 900 LOC total in 12 dev days',
            '+ 0 memory bugs on happy path',
            '+ 18 ms image and hash loop',
          ], { w: 340 }),
        },
        {
          inC: link('sources', 'pressAll', { label: 'docs' }),
          outC: link('pressAll', 'outputs', { label: 'emit' }),
        },
        [
          { path: ['inC'], kind: 'line', rate: 0.9 },
          { path: ['outC'], kind: 'bin', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'String trap',
      chapter: 'problem',
      title: 'String parsing and JSON stall the C rewrite',
      body: [
        'Real publishing needs arrive: nested JSON manifests, UTF-8 slugs, CLI flags, and file globs. In this illustrative C build, manual string buffers and <code>malloc</code> logic swell the codebase to 2,800 lines over 34 days.',
        'Off-by-one slices and dangling pointers introduce 7 Memory bugs (TAOUP Ch. 14, pp. 360–364). Even though the hot loop stays 18 ms, the team spends weeks chasing crashes.',
      ],
      callout: { kind: 'warn', text: 'In C, manual storage management and weak string primitives turn routine text plumbing into segfaults and buffer leaks.' },
      changes: [
        '~ Total LOC 900 → 2,800',
        '~ Dev time 12 → 34 days',
        '~ Memory bugs 0 → 7',
        '~ press-all (C) overloaded with string bugs',
        '~ Pure-C prototype (illustrative) → Where C time goes (illustrative)',
      ],
      metrics: { devDays: { v: 34, tone: 'bad' }, loc: { v: 2800, tone: 'bad' }, memBugs: { v: 7, tone: 'bad' }, hotMs: 18 },
      scene: scene(
        {
          sources: sources(),
          pressAll: pressAll({ state: 'hot', load: 0.9, sub: '2,800 LOC · stalls', tags: [tag('7 mem bugs', 'red')] }),
          outputs: outputs({ state: 'down', sub: 'JSON crash' }),
          info: panel(395, 415, 'Where C time goes (illustrative)', [
            '! 1,900 LOC in JSON & string glue',
            '! 7 buffer / leak / UAF bugs',
            '# hot loop stays at 18 ms',
          ], { w: 350 }),
        },
        {
          inC: link('sources', 'pressAll', { label: 'JSON + md' }),
          outC: link('pressAll', 'outputs', { style: 'fail' }),
        },
        [
          { path: ['inC'], kind: 'diag', rate: 1.1 },
          { path: ['outC'], kind: 'fail', rate: 1.1 },
        ],
      ),
    },
    {
      short: 'Economy',
      chapter: 'insight',
      title: 'Rule of Economy: save programmer time over CPU',
      body: [
        'Profiling <code>press-all</code> exposes the mismatch. In this illustrative breakdown, the 280-line image loop takes 94% of CPU time (18 ms). Meanwhile, 1,900 of the 2,800 lines (68%) are fragile string and JSON glue.',
        'TAOUP Ch. 1 (p. 45) states the key principle. Under the <span class="term">Rule of Economy</span>, programmer time is expensive, so conserve it in preference to machine time.',
      ],
      callout: { kind: 'insight', text: 'Do not pay C’s complexity tax on the plumbing that only walks directories, parses flags, and reads JSON.' },
      changes: [
        '+ Profiler audits press-all',
        '~ Where C time goes (illustrative) → Profiler audit (illustrative)',
      ],
      metrics: { devDays: { v: 34, tone: 'bad' }, loc: { v: 2800, tone: 'bad' }, memBugs: { v: 7, tone: 'bad' }, hotMs: 18 },
      scene: scene(
        {
          sources: sources(),
          pressAll: pressAll({ state: 'hot', load: 0.9, sub: '2,800 LOC · 68% glue', tags: [tag('7 mem bugs', 'red')] }),
          profiler: profiler(),
          outputs: outputs({ state: 'down', sub: 'blocked by bugs' }),
          info: panel(395, 415, 'Profiler audit (illustrative)', [
            '+ 94% CPU in 280-LOC image loop',
            '! 68% code is string & JSON glue',
            '# Rule of Economy: save dev time',
          ], { w: 350 }),
        },
        {
          inC: link('sources', 'pressAll', { label: 'JSON + md' }),
          profLink: link('profiler', 'pressAll', { label: 'samples', fromSide: 't', toSide: 'b' }),
          outC: link('pressAll', 'outputs', { style: 'fail' }),
        },
        [
          { path: ['inC'], kind: 'line', rate: 0.9 },
          { path: ['profLink'], kind: 'diag', bounce: true, back: 'diag', rate: 1 },
          { path: ['outC'], kind: 'fail', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Glue first',
      chapter: 'solution',
      title: 'Rewrite the plumbing in a glue language',
      body: [
        'The team switches orchestration to a <span class="term">glue language</span>, a high-level scripting language such as Python or shell built to wire tools and handle text.',
        'TAOUP Ch. 14 (pp. 363–364, 376–379) favors scripting for plumbing. In this illustrative rewrite, Python shrinks CLI, JSON, and file walking to 420 lines in 6 days with 0 Memory bugs. Pure-Python pixel loops slow Hot-path time to 420 ms.',
      ],
      callout: { kind: 'tip', text: 'Write in a high-level language first. You gain rapid tests and memory safety immediately, then profile before optimizing.' },
      changes: [
        '− press-all (C) and Profiler',
        '+ Python glue (420 LOC)',
        '~ Profiler audit (illustrative) → Pure Python trade-off (illustrative)',
        '~ Total LOC 2,800 → 420',
        '~ Dev time 34 → 6 days',
        '~ Memory bugs 7 → 0',
        '~ Hot-path time 18 → 420 ms',
      ],
      metrics: { devDays: 6, loc: 420, memBugs: 0, hotMs: { v: 420, tone: 'bad' } },
      scene: scene(
        {
          sources: sources(),
          pyGlue: pyGlue({ state: 'hot', sub: '420 LOC · slow pixels', tags: [tag('420 ms loop', 'amber')] }),
          outputs: outputs({ sub: 'correct · slow' }),
          info: panel(395, 415, 'Pure Python trade-off (illustrative)', [
            '+ 420 LOC, 6 dev days, 0 mem bugs',
            '! pure-Python pixels: 420 ms',
            '# fast to write, slow inner loop',
          ], { w: 350 }),
        },
        {
          inSrc: inSrc(),
          outBuild: outBuild({ tone: 'amber' }),
        },
        [
          { path: ['inSrc'], kind: 'line', rate: 0.9 },
          { path: ['outBuild'], kind: 'cmd', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Mixed core',
      chapter: 'solution',
      title: 'Mixed strategy: glue plus a tiny native core',
      body: [
        'TAOUP Ch. 14 (pp. 363–364) recommends a hybrid approach. Pressroom adopts a <span class="term">mixed strategy</span>: keep high-level glue for orchestration and push only measured CPU bottlenecks into a small compiled core.',
        'In this illustrative split, the 420-line Python CLI calls a 280-line C core solely for resizing and hashing (700 LOC total, 9 dev days). Hot-path time drops from 420 ms back to 19 ms with 0 Memory bugs.',
      ],
      callout: { kind: 'insight', text: 'Keep most of the program in readable glue; compile only the part profiling proves hot (here an illustrative 280 of 700 LOC).' },
      changes: [
        '+ C native core (280 LOC)',
        '~ Pure Python trade-off (illustrative) → Mixed strategy split (illustrative)',
        '~ Total LOC 420 → 700',
        '~ Dev time 6 → 9 days',
        '~ Hot-path time 420 → 19 ms',
      ],
      metrics: { devDays: { v: 9, tone: 'warn' }, loc: { v: 700, tone: 'warn' }, memBugs: 0, hotMs: 19 },
      scene: scene(
        {
          sources: sources(),
          pyGlue: pyGlue({ sub: '420 LOC · 0 mem bugs' }),
          core: nativeCore(395),
          outputs: outputs({ sub: 'HTML + fast thumbs' }),
          info: panel(395, 415, 'Mixed strategy split (illustrative)', [
            '+ Python: 420 LOC (CLI, JSON, I/O)',
            '+ C core: 280 LOC (pixels, hash)',
            '# 700 LOC total, 19 ms hot path',
          ], { w: 350 }),
        },
        {
          inSrc: inSrc(),
          toCore: link('pyGlue', 'core', { label: 'pixels', fromSide: 'b', toSide: 't', labelAt: 0.35 }),
          outBuild: outBuild(),
        },
        [
          { path: ['inSrc'], kind: 'line', rate: 0.9 },
          { path: ['toCore'], kind: 'bin', bounce: true, back: 'bin', rate: 1.1 },
          { path: ['outBuild'], kind: 'cmd', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Pick the glue',
      chapter: 'technique',
      title: 'Match each language to the job across TAOUP',
      body: [
        'Under the Rule of Diversity, TAOUP Ch. 14 (pp. 364–385) picks languages by workload. Shell fits small scripts and wrappers, while Python scales cleanly as modular glue.',
        'Perl shines at dense regex reports, Tcl embeds into C, and Emacs Lisp powers programmable hosts. Java scales to big projects but sits awkwardly with Unix (no signals, poll, or select in stock Java). Pressroom adds an illustrative 40-line shell cron hook (740 lines total).',
      ],
      changes: [
        '+ sh hook (40 LOC cron trigger)',
        '~ Mixed strategy split (illustrative) → TAOUP Ch. 14 language fit',
        '~ Total LOC 700 → 740',
      ],
      metrics: { devDays: 9, loc: { v: 740, tone: 'warn' }, memBugs: 0, hotMs: 19 },
      scene: scene(
        {
          sources: sources(),
          pyGlue: pyGlue({ sub: '420 LOC · modular glue' }),
          shHook: shHook(),
          core: nativeCore(395),
          outputs: outputs({ sub: 'HTML + fast thumbs' }),
          info: panel(420, 415, 'TAOUP Ch. 14 language fit', [
            '+ sh     small scripts & wrappers',
            '+ Python readable glue & modules',
            '+ Perl   dense regex text reports',
            '+ Tcl/El embedded extension hosts',
            '# C/C++  kernels & tight hot loops',
          ], { w: 360 }),
        },
        {
          inSrc: inSrc(),
          shToGlue: shToGlue(),
          toCore: link('pyGlue', 'core', { label: 'pixels', fromSide: 'b', toSide: 't', labelAt: 0.35 }),
          outBuild: outBuild(),
        },
        [
          { path: ['inSrc'], kind: 'line', rate: 0.9 },
          { path: ['shToGlue', 'outBuild'], kind: 'cmd', rate: 0.7 },
          { path: ['toCore'], kind: 'bin', bounce: true, back: 'bin', rate: 1.1 },
        ],
      ),
    },
    {
      short: 'FFI seam',
      chapter: 'technique',
      title: 'Cross the boundary via FFI or a narrow pipe',
      body: [
        'Glue code reaches C through two seams (TAOUP Ch. 7, p. 199; Ch. 8, pp. 244–245). You can spawn a filter over a pipe, or use <span class="term">FFI</span> (Foreign Function Interface) to invoke compiled C ABI functions directly in-process.',
        'Illustrative FFI bindings (<code>ctypes</code> or <code>cffi</code>) add 60 lines, bringing Total LOC to 800 in 10 days. Passing pixel buffers in memory skips process-spawn cost and keeps Hot-path time at 19 ms.',
      ],
      callout: { kind: 'tip', text: 'Use pipes when process crash isolation matters more than per-call latency; use in-process FFI for high-frequency calls.' },
      changes: [
        '+ FFI seam (60 LOC C ABI)',
        '~ C native core shifts right',
        '~ TAOUP Ch. 14 language fit → Two ways across the seam',
        '~ Total LOC 740 → 800',
        '~ Dev time 9 → 10 days',
      ],
      metrics: { devDays: { v: 10, tone: 'warn' }, loc: { v: 800, tone: 'warn' }, memBugs: 0, hotMs: 19 },
      scene: scene(
        {
          sources: sources(),
          pyGlue: pyGlue({ sub: '420 LOC · modular glue' }),
          shHook: shHook(),
          ffiSeam: ffiSeam(),
          core: nativeCore(550),
          outputs: outputs({ sub: 'HTML + fast thumbs' }),
          info: panel(420, 415, 'Two ways across the seam', [
            '+ Pipe: crash-isolated, text stream',
            '+ FFI:  zero-spawn C ABI call',
            '# 60 LOC binding, 19 ms (illus.)',
          ], { w: 360 }),
        },
        {
          inSrc: inSrc(),
          shToGlue: shToGlue(),
          toFfi: link('pyGlue', 'ffiSeam', { label: 'buffer', fromSide: 'b', toSide: 't', fromShift: -18 }),
          ffiCore: link('ffiSeam', 'core', { label: 'C ABI' }),
          outBuild: outBuild(),
        },
        [
          { path: ['inSrc'], kind: 'line', rate: 0.9 },
          { path: ['shToGlue', 'outBuild'], kind: 'cmd', rate: 0.7 },
          { path: ['toFfi', 'ffiCore'], kind: 'bin', bounce: true, back: 'bin', rate: 1.1 },
        ],
      ),
    },
    {
      short: 'ABI crash',
      chapter: 'problem',
      title: 'Unchecked FFI crossings reintroduce C memory bugs',
      body: [
        'In-process FFI shares one address space with native code, bypassing Python’s safety net. Passing a buffer whose Python reference is garbage-collected, or mixing up 32-bit <code>int</code> and 64-bit <code>size_t</code> across the C ABI, crashes the entire interpreter.',
        'In this illustrative failure, 2 boundary Memory bugs reach production, and debugging cross-OS C compiler builds pushes Dev time to 13 days.',
      ],
      callout: { kind: 'warn', text: 'Mixed-language FFI removes spawn overhead, but one bad pointer or type width across the boundary kills the whole host process.' },
      changes: [
        '~ FFI seam fails on ABI mismatch',
        '~ Outputs crash on segfault',
        '~ Two ways across the seam → FFI boundary hazards',
        '~ Memory bugs 0 → 2',
        '~ Dev time 10 → 13 days',
      ],
      metrics: { devDays: { v: 13, tone: 'bad' }, loc: 800, memBugs: { v: 2, tone: 'bad' }, hotMs: 19 },
      scene: scene(
        {
          sources: sources(),
          pyGlue: pyGlue({ state: 'hot', sub: 'host crashes on FFI' }),
          shHook: shHook(),
          ffiSeam: ffiSeam({ tone: 'red', state: 'hot', tags: [tag('ABI mismatch', 'red')] }),
          core: nativeCore(550, { state: 'hot', tags: [tag('2 mem bugs', 'red')] }),
          outputs: outputs({ state: 'down', sub: 'host segfault' }),
          info: panel(420, 415, 'FFI boundary hazards', [
            '! freed Python buffer in C',
            '! int vs size_t ABI width skew',
            '! C wheel build drifts across OSes',
          ], { w: 360 }),
        },
        {
          inSrc: inSrc(),
          shToGlue: shToGlue(),
          toFfi: link('pyGlue', 'ffiSeam', { label: 'dangling', fromSide: 'b', toSide: 't', fromShift: -18, tone: 'red' }),
          ffiCore: link('ffiSeam', 'core', { style: 'fail' }),
          outBuild: outBuild({ style: 'fail' }),
        },
        [
          { path: ['inSrc'], kind: 'line', rate: 0.7 },
          { path: ['toFfi'], kind: 'diag', rate: 1 },
          { path: ['ffiCore'], kind: 'fail', rate: 1.1 },
          { path: ['outBuild'], kind: 'fail', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Rust & Go',
      chapter: 'tradeoff',
      title: 'Modern 2026 cores: Rust and Go behind thin glue',
      body: [
        'In 2026, mixed-strategy teams keep shell and Python glue, but swap raw C kernels for memory-safe native cores. <b>Rust</b> compiles via <code>PyO3</code> with borrow-checked lifetimes, eliminating both Memory bugs in an illustrative 260 lines (780 Total LOC, 17 ms loop).',
        'Alternatively, <b>Go</b> ships standalone static worker binaries driven over pipes when crash isolation matters. The remaining cost is maintaining two toolchains in CI (Dev time 11 days, illustrative).',
      ],
      callout: { kind: 'insight', text: 'Polyglot craft endures: pair safe, fast-to-change glue on top with a narrow Rust or Go core only where profiling demands speed.' },
      changes: [
        '~ C native core → Rust / Go core (260 LOC)',
        '~ FFI seam secured (PyO3 / pipe)',
        '~ Outputs restored',
        '~ FFI boundary hazards → Modern 2026 polyglot trade-off',
        '~ Memory bugs 2 → 0',
        '~ Dev time 13 → 11 days',
        '~ Total LOC 800 → 780',
        '~ Hot-path time 19 → 17 ms',
      ],
      metrics: { devDays: 11, loc: 780, memBugs: 0, hotMs: 17 },
      scene: modernScene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Polyglot craft: glue logic, native speed',
      body: [
        `<ul class="takeaways">
          <li>The <b>Rule of Economy</b> values developer time over CPU cycles: skip C for string and JSON plumbing.</li>
          <li>Start in a <b>glue language</b> (shell or Python) for memory safety and rapid iteration.</li>
          <li>Use a <b>mixed strategy</b>: keep most code in readable glue and compile only profiled hot loops.</li>
          <li>Pipes isolate crashes, while in-process <b>FFI</b> avoids spawn cost at the risk of ABI bugs.</li>
          <li><b>Rust</b> (<code>PyO3</code>) and <b>Go</b> deliver native speed without C memory bugs, trading dual-toolchain builds.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>The Configuration Precedence Stack</b>. How Unix resolves system files, environment variables, and CLI flags without surprises.' },
      metrics: { devDays: 11, loc: 780, memBugs: 0, hotMs: 17 },
      scene: modernScene,
    },
  ],
};
