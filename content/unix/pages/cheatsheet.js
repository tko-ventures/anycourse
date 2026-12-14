// The Unix Design & Pattern Playbook: diagnostic cards by design smell,
// metaformat/IPC/interface decision matrices, and verified POSIX/Linux + TAOUP
// references loaded from content/unix/facts/unix-reference.json.
// `npm run facts -- unix` checks every name and lesson link (`factNames` below).

const FACTS = 'content/unix/facts/unix-reference.json';

// A row is [groundTruthKeyOrNull, valueOrTitle, why, expectedScope?].
export const useCases = [
  {
    id: 'composable-pipelines',
    tone: 'green',
    title: 'Pipeline Chokes on Chatter or Format Drift',
    when: 'CLI tools corrupt downstream pipes, swallow errors, or trap data inside opaque structs.',
    goal: 'Make every stage a quiet, fail-fast filter over self-describing text streams.',
    rules: [
      ['Rule of Silence', 'Say nothing when nothing is wrong', 'Write pure output to FD 1 (stdout) and keep banners/progress on FD 2 (stderr) only.', 'taoup-rule'],
      ['Rule of Repair', 'Repair safely or fail noisily fast', 'Never emit truncated guesses with exit 0; abort with clear context and non-zero status.', 'taoup-rule'],
      ['Rule of Composition', 'Connect via plain text streams', 'Strip arbitrary headers/spinners so grep, awk, and sort compose without custom glue.', 'taoup-rule'],
    ],
    mechanisms: [
      ['stdout', 'Data on FD 1, diagnostics on FD 2', 'Separating streams lets pipelines consume stdout cleanly while humans read stderr.', 'unix-fd'],
      ['PIPE_BUF', 'Atomic pipe writes up to 4096 B', 'POSIX guarantees writes <= PIPE_BUF never interleave with other writers on a pipe.', 'posix-limit'],
      ['SIGPIPE', 'Signal 13 stops upstream producers', 'Closing a downstream reader (like head -n 1) cleanly terminates the upstream writer (exit 141).', 'unix-signal'],
    ],
    practice: [
      ['NO_COLOR', 'Disable ANSI color in pipes', 'Respect isatty(1) and NO_COLOR so escape codes never poison downstream parsers.', 'unix-env'],
      ['LC_ALL', 'Use LC_ALL=C for byte-order sort', 'Locale collation rules can slow sort and alter ASCII byte order unexpectedly.', 'unix-env'],
      [null, 'Use --json / NDJSON for nested lines', 'When flat DSV fields break on commas or newlines, emit one JSON object per line.', null],
    ],
    watch: 'Without pipefail, a crashing left-hand filter in cmd1 | cmd2 is masked whenever cmd2 exits 0 on empty input.',
    lessons: ['why-unix', 'silence-repair-surprise', 'text-vs-binary', 'pipes-filters', 'design-modern-cli'],
  },
  {
    id: 'complexity-modularity',
    tone: 'blue',
    title: 'Codebase Growing Bloated or Brittle',
    when: 'Small feature edits break unrelated code, duplicate flags multiply, and modules resist testing.',
    goal: 'Right-size module boundaries, factor orthogonal primitives, and strip accidental complexity.',
    rules: [
      ['Rule of Modularity', 'Simple parts, narrow interfaces', 'Aim for Hatton’s 200–400 logical LOC sweet spot instead of 5,000-LOC monoliths or 20-LOC confetti.', 'taoup-rule'],
      ['SPOT Rule', 'Single Point of Truth', 'Eliminate duplicated tables and schemas so a rule changes in one authoritative place.', 'taoup-rule'],
      ['Rule of Parsimony', 'Write big programs only as last resort', 'Write a big program only when nothing else will do; avoid unstable mid-size compromises.', 'taoup-rule'],
    ],
    mechanisms: [
      ['Rule of Representation', 'Fold logic into data tables', 'Replace nested if/else trees with compact table-driven engines so rules live in inspectable data.', 'taoup-rule'],
      ['Rule of Generation', 'Generate synced parsers & docs', 'Compile parsers, validators, and man/HTML tables from one grammar or schema spec.', 'taoup-rule'],
      ['Rule of Economy', 'Use glue languages + native cores', 'Conserve programmer time with Python/shell orchestration; write C/Rust only for hot loops.', 'taoup-rule'],
    ],
    practice: [
      [null, 'Classify complexity into 3×3 map', 'Separate Essential complexity from Optional features and Accidental non-orthogonal bloat.', null],
      [null, 'Orthogonal flags without side effects', 'Keep every option independent of unrelated state so 3 axes × 3 options yield 9 clean modes.', null],
      ['make', 'Automate builds as timestamp DAGs', 'Rebuild only stale targets from explicit dependency graphs instead of custom build scripts.', 'unix-cli'],
    ],
    watch: 'Every boolean configuration flag doubles the state matrix: 10 independent flags create 1,024 combinations that almost never get tested.',
    lessons: ['modularity-size', 'orthogonality-glue', 'complexity-map', 'five-editors', 'data-driven', 'code-generation', 'polyglot-glue'],
  },
  {
    id: 'transparency-security',
    tone: 'teal',
    title: 'Opaque Hangs & Over-Privileged Daemons',
    when: 'Production services hang without trace output, binaries cannot be diffed, or root parses untrusted input.',
    goal: 'Expose inspectable intermediate state and confine privileges to minimal short-lived stages.',
    rules: [
      ['Rule of Transparency', 'Design for live inspection (-v)', 'Emit step-by-step protocol transcripts and compiler stages so bugs show themselves immediately.', 'taoup-rule'],
      ['Rule of Robustness', 'Born from simplicity + transparency', 'Opaque magic recovery hides root causes; simple visible state is easy to verify and fix.', 'taoup-rule'],
      ['Bernstein Chaining', 'Drop privilege across execve(2)', 'Chain small executables: listener -> fork/setuid drop -> untrusted parser (with TLS in a persistent proxy).', 'taoup-pattern'],
    ],
    mechanisms: [
      ['infocmp', 'Pair binary caches with textualizers', 'Compile fast binary tables (tic) while keeping lossless text round-trips (infocmp) for diffing.', 'unix-cli'],
      ['tic', 'Recompile edited text sources', 'Pair binary runtime formats with an editable source view so operators never patch raw hex.', 'unix-cli'],
      ['setuid(2)', 'Drop UID & groups before parsing', 'Drop root completely (setgroups, setgid, setuid) before parsing untrusted input once ports or keys are loaded.', 'unix-syscall'],
    ],
    practice: [
      ['strace', 'Inspect syscalls without source edits', 'Trace read(2)/write(2)/open(2) calls externally to spot tight loops, missing files, or hangs.', 'unix-cli'],
      ['gcc', 'Expose stages (-E, -S, -v)', 'Follow GCC’s model: allow operators to inspect preprocessed, assembly, and linker steps.', 'unix-cli'],
      [null, 'Avoid multithreaded shared-heap traps', 'Prefer isolated OS processes over shared-memory mutexes unless profiling proves threads necessary.', null],
    ],
    watch: 'Overprotective locking or opaque binary formats block emergency repair during an outage; keep recovery paths human-editable.',
    lessons: ['transparency-discoverability', 'editable-views', 'bernstein-chaining', 'ipc-spectrum', 'processes-vs-threads'],
  },
  {
    id: 'interfaces-config',
    tone: 'amber',
    title: 'GUI Lock-In, Config Chaos & Slow Loops',
    when: 'Automation is impossible because logic lives in GUI callbacks, config overrides surprise users, or tuning misses bottlenecks.',
    goal: 'Separate headless engines from UIs, enforce a clean 5-layer config stack, and profile locality first.',
    rules: [
      ['Rule of Separation', 'Decouple engine from interface', 'Build a scriptable CLI/API core first, then drive it from a TUI, GUI, or Web frontend.', 'taoup-rule'],
      ['Rule of Least Surprise', 'Match standard Unix conventions', 'Honor -n dry-run, -v verbose, -- end-of-options, and - for stdin across tools.', 'taoup-rule'],
      ['Rule of Optimization', 'Prototype before polishing; measure first', 'Get it working, then profile to catch nonlocality (1-byte syscalls, cache misses, chatty RTTs) before tuning.', 'taoup-rule'],
    ],
    mechanisms: [
      ['Separated Engine and Interface', 'CLI engine + swappable UI driver', 'Follow cdrtools/xcdroast and gs/gv so CI scripts and human operators share one tested core.', 'taoup-pattern'],
      ['XDG_CONFIG_HOME', 'Follow the 5-layer config stack', 'Load /etc -> system env -> ~/.config (XDG) -> user env -> CLI flags, most local winning last.', 'unix-env'],
      ['getopt', 'Support -- sentinel for safe paths', 'Use standard option parsers so filenames starting with - cannot masquerade as flags.', 'unix-cli'],
    ],
    practice: [
      ['read(2)', 'Eliminate 1-byte syscall nonlocality', 'Buffer I/O in 4–64 KiB blocks to slash syscall counts by ≈4,000×–44,000× (lab).', 'unix-syscall'],
      ['unshare(2)', 'Isolate per-process namespaces', 'Linux mount/PID namespaces continue Plan 9’s private namespaces; /proc its file-based control.', 'unix-syscall'],
      [null, 'Know where Unix abstractions break', 'Use zero-copy formats (Arrow/FlatBuffers), columnar storage (Parquet), or in-process engines when text streams bottleneck.', null],
    ],
    watch: 'Never pass passwords or API tokens in CLI flags: argv is visible to other local users via process listings (ps). Use 0600 credential files or stdin/env carefully.',
    lessons: ['config-precedence', 'interface-patterns', 'engine-interface', 'measure-locality', 'throughput-latency', 'plan9-namespaces', 'when-not-unix'],
  },
];

export const MATRICES = {
  metaformats: [
    ['Flat tabular records (passwd, TSV)', 'DSV (Delimiter-Separated)', 'Simplest parser (awk/cut); breaks if fields contain unescaped delimiters or newlines.'],
    ['Email-like key/value + body', 'RFC 822 / Headers', 'Human-readable extensible headers; awkward for deep nested trees.'],
    ['Multi-record heterogeneous blocks', 'Record-Jar (%% separated)', 'Handles variable fields cleanly in shell/awk; lacks standard schema validation.'],
    ['Modern nested configs & pipelines', 'TOML / JSON / NDJSON', 'Explicit types and nesting; NDJSON streams line-by-line cleanly through Unix pipes.'],
    ['Compact fast-lookup blobs (terminfo, PNG)', 'Chunked Binary + Textualizer', 'Self-describing tagged chunks plus lossless compile/decompile text round-trips.'],
  ],
  ipc: [
    ['Privilege drop / zero persistent parent', 'execve(2) Bernstein Chain', 'No runtime copy tax; minimal TCB; one-shot handoff via open file descriptors.'],
    ['Unidirectional streaming transform', 'Anonymous Pipe (pipe(2))', '64 KiB kernel ring buffer gives automatic backpressure and SIGPIPE teardown.'],
    ['Bidirectional local service / FD passing', 'Unix Domain Socket (AF_UNIX)', 'Full duplex, filesystem permissions, zero TCP/network overhead, supports SCM_RIGHTS.'],
    ['Cross-host text protocol', 'TCP Socket (HTTP / SMTP / IMAP)', 'Network transparent and inspectable on the wire; pay serialization & RTT cost.'],
    ['High-bandwidth shared frames', 'Shared Memory (mmap(2))', 'Zero-copy speed; partial crash isolation (shared segment fault zone) and explicit locking/barriers.'],
  ],
  interfaces: [
    ['Filter / Source / Sink', 'Non-interactive streams', 'Highest scriptability; composes cleanly in pipes and cron/agent pipelines.'],
    ['Cantrip / Compiler', 'Zero-stream / file-to-file', 'Clean exit-code semantics; diagnostics strictly on stderr.'],
    ['ed / CLI Server', 'Line REPL or inetd text CLI', 'Scriptable and inspectable over slow/remote text links; CLI servers start fresh per session (use a daemon for warm state).'],
    ['Roguelike (TUI)', 'Full-screen keyboard-driven UI', 'High speed for touch-typists over SSH; steeper mnemonic learning curve.'],
    ['Separated Engine + UI', 'Headless engine + GUI/Web', 'Best of both worlds: automated CI/CLI testing plus rich visual human control.'],
  ],
};

// Verified names and defaults from unix-reference.json: [key, scope, description].
export const reference = [
  {
    title: 'POSIX File Descriptors, Limits & Signals',
    rows: [
      ['stdin', 'unix-fd', 'Standard input stream opened at process start.'],
      ['stdout', 'unix-fd', 'Standard output data stream (keep clean of chatter).'],
      ['stderr', 'unix-fd', 'Standard error stream for diagnostics, traces (-v), and errors.'],
      ['PIPE_BUF', 'posix-limit', 'Maximum contiguous write guaranteed atomic across concurrent pipe writers.'],
      ['F_GETPIPE_SZ', 'linux-fcntl', 'Linux fcntl(2) command inspecting default pipe ring buffer capacity.'],
      ['SIGPIPE', 'unix-signal', 'Sent when writing to a pipe whose read end closed; upstream stage exits 141 (visible with pipefail/PIPESTATUS).'],
      ['SIGTERM', 'unix-signal', 'Catchable polite shutdown signal allowing clean flush and unlink.'],
      ['SIGHUP', 'unix-signal', 'Terminal hangup; conventional daemon trigger to reload configuration.'],
      ['SIGINT', 'unix-signal', 'Keyboard interrupt (Ctrl-C) cancelling foreground process groups.'],
      ['SIGKILL', 'unix-signal', 'Uncatchable kernel-enforced immediate termination (last resort).'],
    ],
  },
  {
    title: 'Standard Unix Environment & Syscalls',
    rows: [
      ['PATH', 'unix-env', 'Executable search path checked left-to-right by execvp/shells.'],
      ['HOME', 'unix-env', 'User home directory anchoring legacy dotfiles and fallback paths.'],
      ['XDG_CONFIG_HOME', 'unix-env', 'Modern per-user configuration directory separating config from cache/data.'],
      ['EDITOR', 'unix-env', 'Invoked by external tools (mutt, git, crontab) via tempfiles.'],
      ['TERM', 'unix-env', 'Terminal type key resolved against compiled terminfo entries.'],
      ['LC_ALL', 'unix-env', 'Overrides locale collation and formatting (C for predictable byte sorting).'],
      ['NO_COLOR', 'unix-env', 'Disables ANSI escape color output so logs and pipes stay clean.'],
      ['fork(2)', 'unix-syscall', 'Clones process with isolated virtual address space (copy-on-write).'],
      ['execve(2)', 'unix-syscall', 'Replaces current process image while preserving non-CLOEXEC file descriptors.'],
      ['dup2(2)', 'unix-syscall', 'Rebinds FD 0/1/2 onto pipes or files between fork(2) and execve(2).'],
    ],
  },
];

const LAB = [
  ['Start the private Debian Bookworm Unix lab container', 'docker compose -f content/unix/lab/docker-compose.yml up -d --build --wait'],
  ['Run all 9 live POSIX/Linux verification experiments', 'docker cp content/unix/lab/run-experiments.sh anycourse-unix-lab:/tmp/run-experiments.sh && docker exec anycourse-unix-lab bash /tmp/run-experiments.sh'],
  ['Rebuild ground-truth JSON from the live container', 'node content/unix/facts/dump-facts.mjs && npm run facts -- unix'],
  ['Tear down the local lab container', 'docker compose -f content/unix/lab/docker-compose.yml down -v'],
];

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

function settingRow(names, [key, value, why]) {
  if (!key) return `<li class="set set--advice"><div class="set__head"><b>${esc(value)}</b></div><p>${esc(why)}</p></li>`;
  const entry = names?.[key];
  const badge = entry?.default ? `<span class="set__def" title="Verified reference">${esc(entry.default)}</span>` : '';
  return `<li class="set"><div class="set__head"><code>${esc(key)}</code><span class="set__eq">→</span><b>${esc(value)}</b>${badge}</div><p>${esc(why)}</p></li>`;
}

const column = (names, title, rows) =>
  `<section class="uc__col"><h3>${esc(title)}</h3><ul>${rows.map((r) => settingRow(names, r)).join('')}</ul></section>`;

export async function render(host, ctx) {
  const findLesson = (id) => ctx.lessons.find((l) => l.id === id);
  host.innerHTML = '<section class="hero"><div class="eyebrow">Cheatsheet</div><h1>Unix Design &amp; Pattern Playbook</h1><p>Loading verified POSIX and TAOUP reference data…</p></section>';
  let names = null;
  let version = 'Debian Linux & TAOUP (2003)';
  try {
    const data = await (await (ctx.fetch ?? fetch)(FACTS)).json();
    names = data.names;
    version = data.version ?? version;
  } catch {}

  const lessonPill = (id) => {
    const l = findLesson(id);
    if (!l) return '';
    return l.planned
      ? `<span class="tag" title="Planned lesson">${esc(l.title)} · soon</span>`
      : `<a href="#/unix/${esc(id)}/1">${esc(l.title)}</a>`;
  };

  host.innerHTML = `
    <section class="hero cheat__hero">
      <div class="eyebrow">Cheatsheet</div>
      <h1>Unix Design &amp; Pattern Playbook</h1>
      <p>Pick the design smell matching your problem. Each card pairs TAOUP design rules with verified POSIX mechanics and practical defaults (${esc(version)}).</p>
      <nav class="cheat__toc">${useCases.map((u) => `<a class="chapter tone-${u.tone}" href="#/unix/cheatsheet/${u.id}">${esc(u.title)}</a>`).join('')}<button class="tool cheat__print" type="button" onclick="print()">Print</button></nav>
      ${names ? '' : '<p class="cheat__warn">The ground-truth JSON could not be loaded, so verified badges are hidden.</p>'}
    </section>

    ${useCases
      .map(
        (u) => `
      <article class="card uc" id="cheatsheet-${u.id}">
        <header class="uc__head">
          <span class="uc__mark tone-${u.tone}"></span>
          <div><h2>${esc(u.title)}</h2><p class="uc__when">${esc(u.when)}</p></div>
        </header>
        <p class="uc__goal"><b>Goal.</b> ${esc(u.goal)}</p>
        <div class="uc__cols">
          ${column(names, 'TAOUP Design Rules', u.rules)}
          ${column(names, 'Unix Mechanisms', u.mechanisms)}
          ${column(names, 'Practical Craft', u.practice)}
        </div>
        <p class="uc__watch"><b>Watch out.</b> ${esc(u.watch)}</p>
        <p class="uc__lessons"><span class="eyebrow">Lessons</span>${u.lessons.map(lessonPill).join('')}</p>
      </article>`,
      )
      .join('')}

    <section class="cheat__section">
      <h2>Decision matrices</h2>
      <p class="cheat__lead">Quick reference for choosing data metaformats, IPC boundaries, and Unix interface patterns.</p>
      <div class="card cheat__table" style="margin-bottom: 14px;">
        <figcaption>Data file metaformat picker</figcaption>
        <table>
          <thead><tr><th>Data shape</th><th>Format choice</th><th>Trade-off</th></tr></thead>
          <tbody>${MATRICES.metaformats.map(([a, b, c]) => `<tr><td>${esc(a)}</td><td><b>${esc(b)}</b></td><td>${esc(c)}</td></tr>`).join('')}</tbody>
        </table>
      </div>
      <div class="cheat__grid2">
        <figure class="card cheat__table">
          <figcaption>IPC spectrum chooser</figcaption>
          <table>
            <thead><tr><th>Need</th><th>Mechanism</th><th>Trade-off</th></tr></thead>
            <tbody>${MATRICES.ipc.map(([a, b, c]) => `<tr><td>${esc(a)}</td><td><b>${esc(b)}</b></td><td>${esc(c)}</td></tr>`).join('')}</tbody>
          </table>
        </figure>
        <figure class="card cheat__table">
          <figcaption>Unix interface pattern picker</figcaption>
          <table>
            <thead><tr><th>Pattern</th><th>Shape</th><th>Best fit</th></tr></thead>
            <tbody>${MATRICES.interfaces.map(([a, b, c]) => `<tr><td><b>${esc(a)}</b></td><td>${esc(b)}</td><td>${esc(c)}</td></tr>`).join('')}</tbody>
          </table>
        </figure>
      </div>
    </section>

    <section class="cheat__section">
      <h2>Verified POSIX &amp; Linux reference</h2>
      <p class="cheat__lead">${esc(version)}. Every limit, signal, environment variable, and syscall below is checked against <code>content/unix/facts/unix-reference.json</code>.</p>
      <div class="cheat__grid2">
        ${reference
          .map(
            (group) => `<div class="card cheat__table cheat__ref"><table>
              <thead><tr><th>${esc(group.title)}</th><th>Verified value / meaning</th><th>Role</th></tr></thead>
              <tbody>${group.rows.map(([name, , what]) => `<tr><td><code>${esc(name)}</code></td><td class="cheat__def">${esc(names?.[name]?.default ?? 'verified')}</td><td>${esc(what)}</td></tr>`).join('')}</tbody>
            </table></div>`,
          )
          .join('')}
      </div>
    </section>

    <section class="cheat__section">
      <h2>Try it locally</h2>
      <p class="cheat__lead">Verify pipe capacities, <code>SIGPIPE</code>, streaming memory, syscall batching, <code>infocmp</code>/<code>tic</code>, and <code>make</code> DAGs in the private container lab (<code>content/unix/lab/</code>).</p>
      <div class="card cheat__lab">${LAB.map(([what, cmd]) => `<div><span>${esc(what)}</span><pre>${esc(cmd)}</pre></div>`).join('')}</div>
    </section>`;
}

/** Entries for the search box: the page, and one per diagnostic card. */
export function search() {
  return [
    { title: 'Cheatsheet: Unix Design & Pattern Playbook', text: 'unix taoup cheatsheet modularity textuality transparency pipes bernstein ipc minilanguages config separation optimization plan9' },
    ...useCases.map((u) => ({
      title: u.title,
      text: `${u.title} ${u.when} ${[...u.rules, ...u.mechanisms, ...u.practice].map((r) => `${r[0] ?? ''} ${r[1]}`).join(' ')}`,
      anchor: u.id,
    })),
  ];
}

/**
 * Names this page shows, for `npm run facts -- unix`. Every rule, mechanism and utility
 * must exist in `content/unix/facts/unix-reference.json`, and every lesson link must name a lesson.
 */
export function factNames({ truth, lessons }) {
  const out = [];
  const check = (name, expectedScope, where) => {
    const entry = truth[name];
    if (!entry) out.push([name, where]);
    else if (expectedScope && entry.scope !== expectedScope) out.push([`${name} (expected ${expectedScope}, got ${entry.scope})`, where]);
    else out.push([name, where]);
  };
  for (const u of useCases) {
    for (const col of ['rules', 'mechanisms', 'practice']) {
      for (const [name, , , scope] of u[col]) if (name) check(name, scope ?? null, u.id);
    }
    for (const id of u.lessons) if (!lessons.some((l) => l.id === id)) out.push([`lesson ${id}`, u.id]);
  }
  for (const group of reference) for (const [name, scope] of group.rows) check(name, scope, 'reference');
  return out;
}
