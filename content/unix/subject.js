// The Art of Unix Programming, from modularity, textuality, transparency and pipes
// to IPC, minilanguages, data-driven design, separated interfaces, Plan 9, modern CLIs,
// and when not to follow the Unix way: 8 modules, 32 lessons (planned).
// Everything about the subject lives in this folder: lessons/<id>.js, pages/*.js,
// facts/*, and lab/*.

export const meta = {
  id: 'unix', // the folder's name and the URL (#/unix); keep it stable once published (it keys saved progress)
  title: 'The Art of Unix Programming',
  level: 'beginner', // where the subject starts: beginner, intermediate or advanced
  tone: 'green', // slate blue green amber red violet teal orange pink
  blurb: 'Modularity, textuality, transparency and pipes; IPC, Bernstein chaining and minilanguages; data-driven design, configuration, separated interfaces, optimization, Plan 9, modern CLIs, and when not to follow the Unix way.',
  logo: `<svg class="logo" width="28" height="28" viewBox="0 0 32 32" aria-hidden="true">
  <rect x="3" y="5" width="26" height="22" rx="3.5" fill="var(--green-f)" stroke="currentColor" stroke-width="1.8"/>
  <path d="M8.5 12.5l4.5 3.5-4.5 3.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M16.5 11v10" stroke="var(--accent)" stroke-width="2" stroke-linecap="round"/>
  <path d="M20.5 19.5h4.5" stroke="var(--green-s)" stroke-width="2" stroke-linecap="round"/>
</svg>`,
};

// Modules, in the order a learner should take them. Lesson, module and page ids are
// unique within this subject (they are URLs: #/unix/<lesson>/<step>, #/unix/<page>).
export const modules = [
  {
    id: 'philosophy',
    title: 'Philosophy & OS Context',
    tone: 'slate',
    blurb: 'Why Unix design rules endure, how byte streams contrast with record-oriented OS worlds, and the habits of silence, fast failure and least surprise.',
    lessons: [
      { id: 'why-unix', title: 'Why the Unix Way Survives', planned: true },
      { id: 'os-contrasts', title: 'OS Styles: Byte Streams vs Record Worlds', planned: true },
      { id: 'silence-repair-surprise', title: 'Silence, Repair & Least Surprise', planned: true },
    ],
  },
  {
    id: 'modularity',
    title: 'Modularity & Complexity',
    tone: 'blue',
    blurb: 'Encapsulation, optimal module size, compactness and orthogonality, mapping complexity, and why mid-sized compromises fail.',
    lessons: [
      { id: 'modularity-size', title: 'Encapsulation, Coupling & Module Size', planned: true },
      { id: 'orthogonality-glue', title: 'Compactness, Orthogonality & Thin Glue', planned: true },
      { id: 'complexity-map', title: 'Essential, Optional & Accidental Complexity', planned: true },
      { id: 'five-editors', title: 'The Right Size of Software: Five Editors', planned: true },
    ],
  },
  {
    id: 'textuality',
    title: 'Textuality, Formats & Protocols',
    tone: 'green',
    blurb: 'When plain text beats binary, choosing textual data metaformats from DSV to trees, and designing inspectable wire protocols.',
    lessons: [
      { id: 'text-vs-binary', title: 'Why Text Beats Binary (Until It Doesn’t)', planned: true },
      { id: 'data-metaformats', title: 'Data File Metaformats: DSV to Trees', planned: true },
      { id: 'wire-protocols', title: 'Textual Application Protocols on the Wire', planned: true },
    ],
  },
  {
    id: 'transparency',
    title: 'Transparency & Observability',
    tone: 'teal',
    blurb: 'Designing systems you can see inside, wire-level tracing, lossless binary textualizers, and fault recovery without lockouts.',
    lessons: [
      { id: 'transparency-discoverability', title: 'Transparency vs Discoverability', planned: true },
      { id: 'editable-views', title: 'Editable Views & Lossless Textualizers', planned: true },
    ],
  },
  {
    id: 'multiprogramming',
    title: 'Multiprogramming & IPC',
    tone: 'orange',
    blurb: 'File descriptors and filter pipes, Bernstein privilege chains, choosing across the IPC spectrum, and why isolated processes often beat shared threads.',
    lessons: [
      { id: 'pipes-filters', title: 'Pipes, File Descriptors & Filter Pipelines', planned: true },
      { id: 'bernstein-chaining', title: 'Wrappers, Co-Processes & Bernstein Chaining', planned: true },
      { id: 'ipc-spectrum', title: 'The IPC Spectrum: Sockets, Signals & Shared Memory', planned: true },
      { id: 'processes-vs-threads', title: 'Processes vs Threads: Complexity Control First', planned: true },
    ],
  },
  {
    id: 'languages',
    title: 'Minilanguages, Representation & Generation',
    tone: 'violet',
    blurb: 'Picking the right language power, dodging macro traps, folding logic into data tables, generating code from one truth, and mixing glue with native cores.',
    lessons: [
      { id: 'minilanguages', title: 'Minilanguages: Choosing the Right Power', planned: true },
      { id: 'macros-grammars-protocols', title: 'Macro Traps, Grammars & Language vs Protocol', planned: true },
      { id: 'data-driven', title: 'Data-Driven Programming (Rule of Representation)', planned: true },
      { id: 'code-generation', title: 'Code Generation & Single Source of Truth', planned: true },
      { id: 'polyglot-glue', title: 'Polyglot Craft: Glue Languages & Native Cores', planned: true },
    ],
  },
  {
    id: 'interfaces',
    title: 'Configuration, Interfaces & Optimization',
    tone: 'amber',
    blurb: 'Configuration precedence stacks, classic Unix interface patterns, separating engines from UIs, profiling locality first, and balancing throughput with latency.',
    lessons: [
      { id: 'config-precedence', title: 'The Configuration Precedence Stack', planned: true },
      { id: 'interface-patterns', title: 'Unix Interface Design Patterns', planned: true },
      { id: 'engine-interface', title: 'Separating Engine from Interface', planned: true },
      { id: 'measure-locality', title: 'Measure First: Profiling & Locality', planned: true },
      { id: 'throughput-latency', title: 'Throughput vs Latency: Batching, Overlap & Caching', planned: true },
    ],
  },
  {
    id: 'systems',
    title: 'Toolchains, Standards, Futures & Whole Systems',
    tone: 'red',
    blurb: 'Composable toolchains, open standards and portability, Plan 9 namespaces, two end-to-end designs, and where classic Unix breaks down.',
    lessons: [
      { id: 'composable-toolchains', title: 'Composable Toolchains & Dependency DAGs', planned: true },
      { id: 'portability-standards', title: 'Portability, Open Standards & Reuse Boundaries', planned: true },
      { id: 'plan9-namespaces', title: 'Plan 9 & Everything Is Truly a File', planned: true },
      { id: 'design-unix-refactor', title: 'Whole System: Refactoring a Monolith the Unix Way', planned: true },
      { id: 'design-modern-cli', title: 'Whole System: Designing a Modern Unix & Agent CLI', planned: true },
      { id: 'when-not-unix', title: 'When Not to Follow the Unix Way', planned: true },
    ],
  },
];

/** Extra pages of this subject, in the top bar and on its map: #/unix/<id>. */
export const pages = [
  {
    id: 'cheatsheet',
    title: 'Cheatsheet',
    icon: 'table',
    blurb: 'Design-smell playbook, the 17 Unix rules, format/IPC/interface pickers, and verified POSIX/Linux defaults.',
    nav: true,
    card: true,
    load: () => import('./pages/cheatsheet.js'),
  },
  { builtin: 'glossary' },
];

/** Packet kinds this subject adds to (or relabels in) engine/kinds.js. */
export const kinds = {
  line: { shape: 'sq', tone: 'green', label: 'text line / stream' },
  bin: { shape: 'big', tone: 'violet', label: 'binary blob' },
  diag: { shape: 'dot', tone: 'amber', label: 'stderr / trace' },
  sig: { shape: 'diamond', tone: 'red', label: 'signal / exit' },
  cmd: { shape: 'ring', tone: 'blue', label: 'protocol / command' },
};

/**
 * Ground truth for `npm run facts` and `npm run content`: live Debian Bookworm
 * Linux container measurements plus verified POSIX syscalls, signals, env vars,
 * and TAOUP canonical rules and interface patterns (content/unix/facts/dump-facts.mjs).
 */
export const facts = {
  source: 'facts/unix-reference.json',
  pattern: 'SIG(?:HUP|INT|QUIT|KILL|PIPE|TERM|CHLD|STOP|CONT|USR1|USR2)|PIPE_BUF|F_GETPIPE_SZ|XDG_CONFIG_HOME|NO_COLOR|LC_ALL|TMPDIR|VISUAL|EDITOR|PAGER|(?:fork|execve|pipe|dup2|open|read|write|close|waitpid|select|poll|epoll|socket|socketpair|mmap|ioctl|fcntl|setuid|unshare)\\(2\\)|Rule of (?:Modularity|Clarity|Composition|Separation|Simplicity|Parsimony|Transparency|Robustness|Representation|Least Surprise|Silence|Repair|Economy|Generation|Optimization|Diversity|Extensibility)|SPOT Rule',
  allow: [],
  ignore: '',
};

/** Canonical claims across lessons so verified figures cannot drift apart (npm run content). */
export const claims = [
  { id: 'pipe-buf', pattern: 'PIPE_BUF[^.\\n]{0,35}?(?:is|to|at|of|=)\\s+(\\d+)\\s*bytes', value: '4096' },
  { id: 'pipe-cap', pattern: 'pipe\\s+(?:ring\\s+)?buffer[^.\\n]{0,40}?(?:is|holds|defaults? to)\\s+(\\d+\\s*KiB)\\b', value: '64 KiB' },
  { id: 'sigpipe-exit', pattern: 'SIGPIPE[^.\\n]{0,45}?exit(?:\\s+code|\\s+status)?\\s+(?:of\\s+)?(\\d+)\\b', value: '141' },
];
