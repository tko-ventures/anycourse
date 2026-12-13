import { box, log, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// Pressroom cast for the whole-system refactor from monolith to Unix suite.
const uploader = (o = {}) => box(85, 195, 'Uploader', { icon: 'user', tone: 'slate', sub: 'untrusted input', ...o });
const outDisk = (x = 635, y = 252, o = {}) => box(x, y, 'html/ & spool/', { icon: 'disk', tone: 'teal', sub: 'FD 5 · full host', ...o });
const tlsKey = (o = {}) => box(635, 138, 'tls.key', { icon: 'lock', tone: 'amber', sub: 'FD 3 · 0600 root', ...o });
const monolith = (o = {}) => box(375, 195, 'press-monolith', { icon: 'service', tone: 'orange', sub: '12 kLOC · UI + RPC', ...o });

const parseMod = (x = 310, y = 140, o = {}) => box(x, y, 'press-parse', { icon: 'filter', tone: 'green', sub: '320 LOC · parse', ...o });
const lintMod = (x = 310, y = 252, o = {}) => box(x, y, 'press-lint', { icon: 'filter', tone: 'green', sub: '280 LOC · check', ...o });
const fmtMod = (x = 505, y = 195, o = {}) => box(x, y, 'press-fmt', { icon: 'gear', tone: 'teal', sub: '360 LOC · HTML', ...o });
const traceBox = (x = 402, y = 258, o = {}) => box(x, y, 'stderr / -v trace', { icon: 'search', tone: 'pink', sub: 'FD 2 wire log', ...o });

const steadyScene = scene(
  {
    gate: box(88, 130, 'press-tls', { icon: 'shield', tone: 'amber', sub: '180 LOC · proxy' }),
    cliUi: box(88, 255, 'CLI / Web UI', { icon: 'globe', tone: 'violet', sub: '5-layer + .netrc' }),
    makeDag: box(310, 192, 'make -j4 DAG', { icon: 'split', tone: 'blue', sub: 'incremental' }),
    engine: box(520, 192, 'press-engine', { icon: 'gear', tone: 'teal', sub: '0.5 kLOC · 64 KiB', tags: [tag('28 jobs/s', 'green')] }),
    traceBox: traceBox(520, 78, { sub: 'MTTR 5 min' }),
    outDisk: outDisk(725, 192, { label: 'html/ out', sub: 'cached' }),
    board: panel(400, 405, 'Unix Refactor Scorecard & Tax', [
      '+ TCB: 12,000 -> 180 LOC (98.5% cut)',
      '+ MTTR: 45 -> 5 min via NDJSON + -v',
      '~ execve + JSON seam tax (-12.5%)',
      '# 28 jobs/s (7x original 4 jobs/s)',
    ], { w: 410 }),
  },
  {
    g2m: link('gate', 'makeDag', { label: 'NDJSON', fromSide: 'r', toSide: 'l', toShift: -8, labelAt: 0.45 }),
    c2m: link('cliUi', 'makeDag', { label: '--json', fromSide: 'r', toSide: 'l', toShift: 8, labelAt: 0.45 }),
    m2e: link('makeDag', 'engine', { label: '64 KiB' }),
    e2t: link('engine', 'traceBox', { label: 'FD 2', fromSide: 't', toSide: 'b', style: 'dashed', tone: 'amber', labelAt: 0.28 }),
    e2d: link('engine', 'outDisk', { label: 'writes' }),
  },
  [
    { path: ['g2m', 'm2e', 'e2d'], kind: 'line', rate: 1.5 },
    { path: ['c2m', 'm2e', 'e2d'], kind: 'cmd', rate: 1.0 },
    { path: ['e2t'], kind: 'diag', rate: 0.7 },
  ],
);

export default {
  id: 'design-unix-refactor',
  title: 'Whole System: Refactoring a Monolith the Unix Way',
  summary: 'Refactor a 12,000-line root monolith step by step into composable, observable, privilege-separated parts.',
  minutes: 12,
  level: 'advanced',
  metrics: [
    { key: 'privLoc', label: 'Privileged LOC', unit: 'LOC', better: 'lower' },
    { key: 'kLoc', label: 'Monolith size', unit: 'kLOC', better: 'lower' },
    { key: 'mttrMin', label: 'MTTR', unit: 'min', better: 'lower' },
    { key: 'jobsS', label: 'Batch throughput', unit: 'jobs/s', better: 'higher' },
  ],
  legend: ['bin', 'line', 'diag', 'cmd', 'fail'],
  goals: [
    { text: 'Why slicing into Hatton-sized modules localizes failures', step: 3 },
    { text: 'How data-driven tables fold branching rules into plain data', step: 4 },
    { text: 'How NDJSON streams and -v stderr traces cut MTTR', step: 5 },
    { text: 'How a Bernstein execve(2) chain shrinks privileged root code', step: 6 },
    { text: 'How separating headless engine and frontends unlocks CLI and Web UIs', step: 8 },
    { text: 'How a make incremental DAG and 64 KiB batching lift throughput', step: 9 },
  ],
  quiz: [
    {
      q: 'Pressroom’s <code>press-lint</code> module grows 500 lines of nested <code>if/else</code> rules for Markdown checks. Which refactor applies the Rule of Representation without over-fragmenting?',
      options: [
        'Split every rule into its own 10-line source file on disk',
        'Move rules into a declarative lookup table and keep a small engine',
        'Compile the rules into a binary RPC daemon running as UID 0',
        'Hide the rule checks inside GUI button click callbacks',
      ],
      answer: 1,
      why: 'Folding branching rules into a lookup table keeps the engine under Hatton’s 200–400 logical LOC sweet spot while maintaining a single source of truth (SPOT). Splitting into 50 micro-files explodes interface clutter.',
    },
    {
      q: 'During a broken nightly publish, operators cannot tell why <code>press-fmt</code> stalled without attaching a debugger. What preserves pipeline composability while fixing observability?',
      options: [
        'Emit NDJSON records on stdout and route -v wire traces to stderr',
        'Print human progress banners to stdout ahead of formatted data',
        'Switch from text streams back to fixed-offset C struct blobs',
        'Ignore malformed records and always exit with status code 0',
      ],
      answer: 0,
      why: 'Keeping machine-readable NDJSON on <code>stdout</code> (FD <code>1</code>) lets downstream filters keep running, while <code>-v</code> traces on <code>stderr</code> (FD <code>2</code>) expose live stage state during failures.',
    },
    {
      q: '<code>press-tls</code> loads <code>tls.key</code> on FD <code>3</code>, then forks a plaintext child that drops root and calls <code>execve(2)</code> into <code>press-parse</code>. Why must FD <code>3</code> be closed or marked <code>O_CLOEXEC</code>?',
      options: [
        'execve(2) refuses to launch a binary when more than two FDs exist',
        'setuid(2) resets open file offsets back to zero across processes',
        'Open FDs cross fork and execve, so the child could read tls.key',
        'Closing FD 3 flushes the 64 KiB kernel pipe ring buffer cleanly',
      ],
      answer: 2,
      why: 'Unix checks file permissions during <code>open(2)</code>, not <code>read(2)</code>, and open FDs survive <code>fork(2)</code> and <code>execve(2)</code> unless marked <code>O_CLOEXEC</code> or closed via <code>close(2)</code>. Without that, the plaintext-only <code>press-parse</code> child can read <code>tls.key</code> even as UID <code>1001</code>.',
    },
    {
      q: 'An operator passes <code>--target staging</code> on the command line, sets <code>PRESS_TARGET=prod</code> in the shell, and keeps an API token in <code>~/.netrc</code>. What must the refactored tool do?',
      options: [
        'Pass the token as a CLI flag so ps aux shows every parameter',
        'Let the shell environment variable override the explicit CLI flag',
        'Read ~/.netrc at mode 0644 so any local user can share tokens',
        'Apply the CLI flag last and require 0600 permissions on ~/.netrc',
      ],
      answer: 3,
      why: 'In the 5-layer Unix precedence stack, explicit CLI flags win over user environment variables, and <code>~/.netrc</code> secrets must enforce <code>0600</code> permissions instead of leaking via <code>argv</code>.',
    },
    {
      q: 'After separating <code>press-engine</code>, adding a <code>make</code> DAG, and batching 64 KiB reads, throughput rises from 4 to 32 jobs/s. What new cost must the team now guard?',
      options: [
        'Versioned stdout schemas and per-process execve(2) seam overhead',
        'Shared-memory pointer races between GUI widgets and parsers',
        'Rebuilding every unchanged chapter whenever one typo is fixed',
        'Running 12,000 lines of HTML formatting code inside root UID 0',
      ],
      answer: 0,
      why: 'Every process and interface seam trades in-memory speed for isolation: teams must keep <code>--json</code> contracts versioned and pay modest process spawn and text serialization overhead.',
    },
  ],
  steps: [
    {
      short: 'Monolith',
      chapter: 'setup',
      title: 'Pressroom begins as one 12,000-line root monolith',
      body: [
        'Pressroom starts as <code>press-monolith</code>, an illustrative 12,000-line binary running as <code>root</code> (UID <code>0</code>). It accepts uploads, parses Markdown, formats HTML, renders GUI previews, and reads <code>tls.key</code> inside one address space.',
        'Subsystems exchange undocumented binary RPC structs and read files 1 byte at a time. In this example, baseline MTTR is 45 min and batch throughput tops out at 4 jobs/s.',
      ],
      callout: { kind: 'insight', text: 'Every Unix anti-pattern sits inside one process: 12,000 privileged LOC, opaque binary IPC, tight UI coupling, and unbuffered I/O.' },
      metrics: { privLoc: 12000, kLoc: 12, mttrMin: 45, jobsS: 4 },
      scene: scene(
        {
          uploader: uploader(),
          monoZone: zone(495, 195, 520, 250, 'Host (UID 0 · root)', { tone: 'amber', sub: '1 address space' }),
          monolith: monolith({ tags: [tag('UID 0 · FDs 0–5', 'amber')] }),
          tlsKey: tlsKey(),
          outDisk: outDisk(),
          board: panel(400, 412, 'Baseline monolith audit', [
            '  12,000 LOC in 1 root binary',
            '  opaque binary RPC + GUI loops',
            '  1-byte I/O: 4 jobs/s ceiling',
            '# MTTR 45 min when 1 part breaks',
          ], { w: 380 }),
        },
        {
          u2m: link('uploader', 'monolith', { label: 'bin RPC', labelAt: 0.35 }),
          m2k: link('monolith', 'tlsKey', { label: 'FD 3', fromSide: 'r', toSide: 'l', heads: 'both', style: 'dashed', labelAt: 0.68 }),
          m2d: link('monolith', 'outDisk', { label: 'FD 5', fromSide: 'r', toSide: 'l', labelAt: 0.68 }),
        },
        [
          { path: ['u2m'], kind: 'bin', rate: 0.9 },
          { path: ['m2d'], kind: 'bin', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Collapse',
      chapter: 'problem',
      title: 'Four failure modes compound inside one binary',
      body: [
        'Under real traffic, four weaknesses hit together. A crafted upload exploits the parser inside UID <code>0</code>, while a binary RPC v2 change silently breaks formatting.',
        'With zero runtime trace and UI callbacks locking builds, operators fly blind. In this scenario, MTTR jumps from 45 to 120 min and batch throughput collapses to 1 job/s.',
      ],
      callout: { kind: 'warn', text: 'Monoliths fail multiplicatively: an opaque bug in one subsystem stalls diagnosis, security, and throughput across every other subsystem.' },
      changes: [
        '~ press-monolith compromised and stalled',
        '~ Host (UID 0 · root), tls.key, html/ & spool/ exposed',
        '~ Baseline monolith audit → Why the monolith fails',
        '~ MTTR 45 → 120 min',
        '~ Batch throughput 4 → 1 jobs/s',
      ],
      metrics: { privLoc: { v: 12000, tone: 'bad' }, kLoc: { v: 12, tone: 'bad' }, mttrMin: { v: 120, tone: 'bad' }, jobsS: { v: 1, tone: 'bad' } },
      scene: scene(
        {
          uploader: uploader({ tone: 'red', sub: 'crafted payload' }),
          monoZone: zone(495, 195, 520, 250, 'Host (UID 0 · root)', { tone: 'red', sub: 'blast radius: host' }),
          monolith: monolith({ tone: 'red', state: 'hot', tags: [tag('RCE + stalled', 'red')] }),
          tlsKey: tlsKey({ tone: 'red', tags: [tag('key stolen', 'red')] }),
          outDisk: outDisk(635, 252, { tone: 'red', tags: [tag('corrupted', 'red')] }),
          board: panel(400, 412, 'Why the monolith fails', [
            '! parser RCE owns UID 0 + tls.key',
            '! binary RPC breaks on schema v2',
            '! 0 trace on silent pipeline hang',
            '! 1-byte I/O + UI lockup: 1 job/s',
          ], { w: 390 }),
        },
        {
          u2m: link('uploader', 'monolith', { label: 'exploit', tone: 'red', labelAt: 0.35 }),
          m2k: link('monolith', 'tlsKey', { label: 'FD 3 leak', tone: 'red', fromSide: 'r', toSide: 'l', heads: 'both', labelAt: 0.68 }),
          m2d: link('monolith', 'outDisk', { label: 'corrupt', tone: 'red', fromSide: 'r', toSide: 'l', labelAt: 0.68 }),
        },
        [
          { path: ['u2m'], kind: 'fail', rate: 1.2 },
          { path: ['m2k'], kind: 'fail', rate: 0.9 },
          { path: ['m2d'], kind: 'fail', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Slice parts',
      chapter: 'solution',
      title: 'Slice the monolith into Hatton-sized modules',
      body: [
        'Applying the Rule of Modularity, the team slices parsing, linting, and HTML formatting out of <code>press-monolith</code> without a big-bang rewrite.',
        'Each extracted module sits in Hatton’s 200–400 logical LOC sweet spot (320, 280, and 360 LOC, ~1 kLOC total). Remaining monolith size drops from 12 to 11 kLOC, cutting MTTR from 120 to 70 min and restoring 4 jobs/s.',
      ],
      callout: { kind: 'tip', text: 'Keep modules encapsulated behind narrow interfaces: big enough to hold a real responsibility, small enough to reason about in one sitting.' },
      changes: [
        '− Host (UID 0 · root), press-monolith, tls.key, Why the monolith fails',
        '+ Modularized Pressroom (UID 0), press-parse, press-lint, press-fmt, Hatton sweet spot',
        '~ Monolith size 12 → 11 kLOC',
        '~ MTTR 120 → 70 min',
        '~ Batch throughput 1 → 4 jobs/s',
      ],
      metrics: { privLoc: 12000, kLoc: { v: 11, tone: 'good' }, mttrMin: 70, jobsS: 4 },
      scene: scene(
        {
          uploader: uploader(),
          modZone: zone(410, 195, 385, 255, 'Modularized Pressroom (UID 0)', { tone: 'blue', sub: '200–400 LOC parts' }),
          parseMod: parseMod(),
          lintMod: lintMod(),
          fmtMod: fmtMod(),
          outDisk: outDisk(705, 195, { sub: 'published HTML' }),
          board: panel(400, 412, 'Hatton sweet spot (200–400 LOC)', [
            '+ press-parse: 320 LOC (isolated)',
            '+ press-lint:  280 LOC (isolated)',
            '+ press-fmt:   360 LOC (clean API)',
            '# 11 kLOC left in shared core',
          ], { w: 400 }),
        },
        {
          u2p: link('uploader', 'parseMod', { label: 'input', fromSide: 'r', toSide: 'l' }),
          p2l: link('parseMod', 'lintMod', { label: 'AST', fromSide: 'b', toSide: 't' }),
          l2f: link('lintMod', 'fmtMod', { label: 'ok', fromSide: 'r', toSide: 'l' }),
          f2d: link('fmtMod', 'outDisk', { label: 'writes' }),
        },
        [{ path: ['u2p', 'p2l', 'l2f', 'f2d'], kind: 'bin', rate: 0.9 }],
      ),
    },
    {
      short: 'Data tables',
      chapter: 'technique',
      title: 'Fold branching rules into data-driven tables',
      body: [
        'Next, 2,000 lines of duplicated MIME and lint <code>if/else</code> trees move into declarative tables using the Rule of Representation and SPOT Rule.',
        'One shared <code>mime &amp; rules.tbl</code> drives thin table loops inside <code>press-parse</code> and <code>press-lint</code>. Monolith size shrinks from 11 to 9 kLOC (10,000 privileged LOC left), and MTTR drops from 70 to 45 min.',
      ],
      callout: { kind: 'insight', text: 'Data is easier to inspect, diff, and test than branching code. Add a new MIME rule in one table row instead of touching two parsers.' },
      changes: [
        '+ mime & rules.tbl, Data-driven tables (SPOT Rule)',
        '− press-fmt, Hatton sweet spot',
        '~ press-parse and press-lint read shared table',
        '~ Privileged LOC 12000 → 10000',
        '~ Monolith size 11 → 9 kLOC',
        '~ MTTR 70 → 45 min',
      ],
      metrics: { privLoc: 10000, kLoc: 9, mttrMin: 45, jobsS: 4 },
      scene: scene(
        {
          uploader: uploader(),
          modZone: zone(388, 195, 385, 260, 'Modularized Pressroom (UID 0)', { tone: 'blue', sub: 'table-driven logic' }),
          tables: box(388, 128, 'mime & rules.tbl', { icon: 'table', tone: 'violet', sub: 'SPOT · 1 data file' }),
          parseMod: parseMod(285, 245, { sub: '60 LOC table loop' }),
          lintMod: lintMod(488, 245, { sub: '80 LOC rule loop' }),
          outDisk: outDisk(712, 245, { sub: 'published HTML' }),
          board: panel(400, 412, 'Data-driven tables (SPOT Rule)', [
            '+ mime & rules.tbl holds 1 truth',
            '- 2,000 LOC of nested if/else cut',
            '+ Rule of Representation (Ch. 9)',
            '# edit data rows, not parser code',
          ], { w: 400 }),
        },
        {
          u2p: link('uploader', 'parseMod', { label: 'input', fromSide: 'r', toSide: 'l' }),
          t2p: link('tables', 'parseMod', { label: 'MIME', fromSide: 'l', toSide: 't', style: 'dashed' }),
          t2l: link('tables', 'lintMod', { label: 'rules', fromSide: 'r', toSide: 't', style: 'dashed' }),
          p2l: link('parseMod', 'lintMod', { label: 'AST' }),
          l2d: link('lintMod', 'outDisk', { label: 'writes' }),
        },
        [{ path: ['u2p', 'p2l', 'l2d'], kind: 'bin', rate: 0.9 }],
      ),
    },
    {
      short: 'Text & -v',
      chapter: 'solution',
      title: 'Switch to NDJSON streams and -v stderr traces',
      body: [
        'Opaque binary RPC breaks whenever schemas evolve and hides mid-pipeline stalls. Following the Rules of Clarity and Transparency, stages replace 1,000 LOC of binary RPC boilerplate with NDJSON over <code>stdin</code> and <code>stdout</code>.',
        'Monolith size drops from 9 to 8 kLOC (9,000 privileged LOC). Passing <code>-v</code> writes live stage traces to <code>stderr</code> (FD <code>2</code>), dropping MTTR from 45 to 18 min.',
      ],
      callout: { kind: 'tip', text: 'Keep stdout purely for machine-readable data streams and send human -v diagnostics exclusively to stderr.' },
      changes: [
        '− Modularized Pressroom (UID 0), mime & rules.tbl, Data-driven tables (SPOT Rule)',
        '+ Textual Unix Pipeline, stderr / -v trace, Textuality + Transparency',
        '~ press-parse and press-lint stream NDJSON',
        '~ Privileged LOC 10000 → 9000',
        '~ Monolith size 9 → 8 kLOC',
        '~ MTTR 45 → 18 min',
      ],
      metrics: { privLoc: 9000, kLoc: 8, mttrMin: 18, jobsS: 4 },
      scene: scene(
        {
          uploader: uploader(),
          pipeZone: zone(420, 195, 430, 255, 'Textual Unix Pipeline (FDs 0, 1, 2)', { tone: 'green', sub: 'NDJSON + -v trace' }),
          parseMod: parseMod(295, 142, { sub: 'FD 1 -> NDJSON' }),
          lintMod: lintMod(520, 142, { sub: 'FD 0 -> FD 1' }),
          traceBox: traceBox(408, 258),
          outDisk: outDisk(715, 142, { sub: 'published HTML' }),
          board: panel(400, 412, 'Textuality + Transparency', [
            '+ NDJSON cuts 1,000 LOC binary RPC',
            '+ grep inspects live stdout data',
            '+ -v writes stage trace to FD 2',
            '~ MTTR drops 45 -> 18 min',
          ], { w: 400 }),
        },
        {
          u2p: link('uploader', 'parseMod', { label: 'upload', fromSide: 'r', toSide: 'l' }),
          p2l: link('parseMod', 'lintMod', { label: 'NDJSON' }),
          l2d: link('lintMod', 'outDisk', { label: 'HTML' }),
          p2t: link('parseMod', 'traceBox', { label: 'FD 2', fromSide: 'b', toSide: 'l', style: 'dashed', tone: 'amber', labelAt: 0.30 }),
          l2t: link('lintMod', 'traceBox', { label: '-v', fromSide: 'b', toSide: 'r', style: 'dashed', tone: 'amber', labelAt: 0.30 }),
        },
        [
          { path: ['u2p', 'p2l', 'l2d'], kind: 'line', rate: 1.1 },
          { path: ['p2t'], kind: 'diag', rate: 0.7 },
          { path: ['l2t'], kind: 'diag', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Drop privs',
      chapter: 'solution',
      title: 'Isolate TLS in a proxy and execve(2) into the parser',
      body: [
        'Even clean NDJSON parsers still ran inside UID <code>0</code>. Now Pressroom isolates port <code>443</code> and TLS inside a persistent 180-LOC <code>press-tls</code> proxy.',
        '<code>press-tls</code> opens <code>tls.key</code> on FD <code>3</code> with <code>O_CLOEXEC</code>, loads the key, closes FD <code>3</code>, and forks a plaintext pipe per upload.',
        'The child drops root via <code>setgroups()</code>, <code>setgid()</code>, and <code>setuid(1001)</code>, then calls <code>execve(2)</code> into <code>press-parse</code>. Privileged LOC drops from 9,000 to 180, while the 8 kLOC monolith runs unprivileged.',
      ],
      callout: { kind: 'insight', text: 'Because <code>execve(2)</code> wipes the child’s forked memory before untrusted bytes are parsed, 11,820 lines from the original 12,000 leave the trusted computing base.' },
      changes: [
        '− Uploader, Textual Unix Pipeline, press-lint, stderr / -v trace, html/ & spool/, Textuality + Transparency',
        '+ press-tls, Forked Bernstein execve(2) chain, drop-privs, press-fmt, Zero-trust execve(2) handoff',
        '~ press-parse runs unprivileged (UID 1001)',
        '~ Privileged LOC 9000 → 180',
      ],
      metrics: { privLoc: { v: 180, tone: 'good' }, kLoc: 8, mttrMin: 18, jobsS: 4 },
      scene: scene(
        {
          gate: box(82, 205, 'press-tls', { icon: 'shield', tone: 'amber', sub: '180 LOC · 443', tags: [tag('UID 0 TCB', 'amber')] }),
          chainZone: zone(498, 190, 580, 185, 'Forked Bernstein execve(2) chain (UID 0 → 1001)', { tone: 'amber' }),
          drop: box(298, 205, 'drop-privs', { icon: 'lock', tone: 'amber', sub: 'drop root (1001)' }),
          parseMod: parseMod(505, 205, { sub: '320 LOC · 1001', tags: [tag('unprivileged', 'green')] }),
          fmtMod: fmtMod(705, 205, { sub: '360 LOC · 1001' }),
          board: panel(400, 405, 'Zero-trust execve(2) handoff', [
            '+ press-tls (180 LOC) stays on 443',
            '+ O_CLOEXEC + close(3) seals tls.key',
            '+ setgroups + setgid + setuid(1001): root gone for good',
            '+ execve(2) wipes forked key memory',
          ], { w: 420 }),
        },
        {
          g2d: link('gate', 'drop', { label: 'fork+pipe' }),
          d2p: link('drop', 'parseMod', { label: 'execve' }),
          p2f: link('parseMod', 'fmtMod', { label: 'NDJSON' }),
        },
        [
          { path: ['g2d', 'd2p'], kind: 'cmd', rate: 0.9 },
          { path: ['p2f'], kind: 'line', rate: 1.0 },
        ],
      ),
    },
    {
      short: 'Config stack',
      chapter: 'technique',
      title: 'Enforce the 5-layer config stack and .netrc 0600',
      body: [
        'Ad-hoc flags and hidden environment variables still caused deployment surprises and leaked secrets in <code>ps</code> output. The team standardizes on the 5-layer Unix precedence stack.',
        'System defaults yield to environment variables, <code>XDG_CONFIG_HOME</code> dotfiles, user environment overrides, and finally CLI flags. Remote tokens sit in <code>~/.netrc</code> at mode <code>0600</code>, cutting MTTR to 12 min.',
      ],
      callout: { kind: 'tip', text: 'Never accept passwords or API tokens on the command line: argv is visible to every local user via ps.' },
      changes: [
        '− press-tls, Forked Bernstein execve(2) chain, drop-privs, press-parse, press-fmt, Zero-trust execve(2) handoff',
        '+ 5-Layer Precedence, ~/.netrc (0600), Operator / CLI, press-engine, Config & secret hygiene',
        '~ MTTR 18 → 12 min',
      ],
      metrics: { privLoc: 180, kLoc: 8, mttrMin: 12, jobsS: 4 },
      scene: scene(
        {
          layers: panel(210, 175, '5-Layer Precedence (Ch. 10)', [
            '1. /etc/pressroomrc   (system)',
            '2. system env         (host)',
            '3. $XDG_CONFIG_HOME   (user)',
            '4. user env           (shell)',
            '> 5. CLI flags        (wins)',
          ], { w: 350 }),
          netrc: box(210, 345, '~/.netrc (0600)', { icon: 'lock', tone: 'amber', sub: 'secret tokens · no argv' }),
          cliUser: box(590, 130, 'Operator / CLI', { icon: 'user', tone: 'slate', sub: '--target prod -- -file' }),
          engine: box(590, 275, 'press-engine', { icon: 'gear', tone: 'teal', sub: '8 kLOC · clean config', tags: [tag('0 argv leaks', 'green')] }),
          board: panel(590, 415, 'Config & secret hygiene', [
            '+ CLI overrides env and dotfiles',
            '+ 0600 .netrc hides keys from ps',
            '~ MTTR drops 18 -> 12 min',
          ], { w: 350 }),
        },
        {
          l2e: link('layers', 'engine', { label: 'layers 1–4', fromSide: 'r', toSide: 'l', toShift: -8, labelAt: 0.28 }),
          n2e: link('netrc', 'engine', { label: '0600 auth', fromSide: 'r', toSide: 'l', toShift: 8, labelAt: 0.28 }),
          c2e: link('cliUser', 'engine', { label: 'layer 5', fromSide: 'b', toSide: 't', labelAt: 0.30 }),
        },
        [
          { path: ['l2e'], kind: 'line', rate: 0.7 },
          { path: ['n2e'], kind: 'cmd', rate: 0.7 },
          { path: ['c2e'], kind: 'cmd', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Engine + UI',
      chapter: 'solution',
      title: 'Separate headless press-engine from CLI and Web frontends',
      body: [
        'Remaining preview callbacks still tied builds to a display server. Following the Rule of Separation, 7.5 kLOC of GUI logic move to external frontends, leaving a 0.5 kLOC headless <code>press-engine</code>.',
        'CLI scripts, <code>press-tui</code>, and a browser UI via <code>press-httpd</code> drive one engine over versioned <code>--json v1</code> output. Headless CI doubles throughput to 8 jobs/s and drops MTTR to 8 min.',
      ],
      callout: { kind: 'insight', text: 'Once the engine runs cleanly from cron and scripts, any TUI or localhost Web frontend wraps it with zero duplicated logic.' },
      changes: [
        '− 5-Layer Precedence, ~/.netrc (0600), Operator / CLI, Config & secret hygiene',
        '+ CLI / CI, press-tui, Web browser, press-httpd, html/ output, Separated Engine & Interface',
        '~ press-engine stripped to 0.5 kLOC (--json v1)',
        '~ Monolith size 8 → 0.5 kLOC',
        '~ MTTR 12 → 8 min',
        '~ Batch throughput 4 → 8 jobs/s',
      ],
      metrics: { privLoc: 180, kLoc: { v: 0.5, tone: 'good' }, mttrMin: 8, jobsS: { v: 8, tone: 'good' } },
      scene: scene(
        {
          cli: box(95, 95, 'CLI / CI', { icon: 'user', tone: 'slate', sub: 'headless scripts' }),
          tui: box(95, 200, 'press-tui', { icon: 'layers', tone: 'violet', sub: 'SSH terminal UI' }),
          browser: box(95, 315, 'Web browser', { icon: 'globe', tone: 'violet', sub: 'localhost HTTP' }),
          httpd: box(290, 315, 'press-httpd', { icon: 'service', tone: 'orange', sub: 'thin HTTP shim' }),
          engine: box(495, 195, 'press-engine', { icon: 'gear', tone: 'teal', sub: '0.5 kLOC · --json v1', tags: [tag('0 UI callbacks', 'green')] }),
          outDisk: outDisk(710, 195, { label: 'html/ output', sub: 'published site' }),
          board: panel(545, 415, 'Separated Engine & Interface', [
            '+ 7.5 kLOC UI stripped -> 0.5 kLOC',
            '+ 3 frontends share 1 headless core',
            '+ CI runs headless (4 -> 8 jobs/s)',
            '# versioned --json stdout contract',
          ], { w: 390 }),
        },
        {
          c2e: link('cli', 'engine', { label: 'flags', toShift: -10, labelAt: 0.28 }),
          t2e: link('tui', 'engine', { label: '--json', toShift: 6, labelAt: 0.30 }),
          b2h: link('browser', 'httpd', { label: 'HTTP' }),
          h2e: link('httpd', 'engine', { label: 'spawns', fromSide: 't', toSide: 'b', labelAt: 0.55 }),
          e2d: link('engine', 'outDisk', { label: 'writes' }),
        },
        [
          { path: ['c2e'], kind: 'cmd', bounce: true, back: 'line', rate: 0.9 },
          { path: ['t2e'], kind: 'cmd', bounce: true, back: 'line', rate: 0.8 },
          { path: ['b2h', 'h2e'], kind: 'cmd', bounce: true, back: 'line', rate: 0.8 },
          { path: ['e2d'], kind: 'line', rate: 1.1 },
        ],
      ),
    },
    {
      short: 'DAG & batch',
      chapter: 'technique',
      title: 'Add make incremental DAGs and 64 KiB batched I/O',
      body: [
        'With the modular suite working cleanly, the Rule of Optimization applies: prototype first, then measure. Profiling with <code>strace</code> pinpoints full rebuilds and 1-byte <code>read(2)</code> syscalls.',
        'A <code>make -j4</code> dependency graph skips 99 unchanged chapters while 64 KiB batched reads slash syscall overhead. Batch throughput jumps 4× from 8 to 32 jobs/s and MTTR drops to 5 min.',
      ],
      callout: { kind: 'tip', text: 'Get it working first, then profile: eliminating redundant rebuilds and 1-byte syscalls beats premature micro-tuning every time.' },
      changes: [
        '− CLI / CI, press-tui, Web browser, press-httpd, html/ output, Separated Engine & Interface',
        '+ Draft chapters, make -j4 DAG, 64 KiB batch buffer, html/ cache, Measure-first optimization',
        '~ press-engine reads in 64 KiB batches',
        '~ MTTR 8 → 5 min',
        '~ Batch throughput 8 → 32 jobs/s',
      ],
      metrics: { privLoc: 180, kLoc: 0.5, mttrMin: { v: 5, tone: 'good' }, jobsS: { v: 32, tone: 'good' } },
      scene: scene(
        {
          sources: box(85, 195, 'Draft chapters', { icon: 'file', tone: 'blue', sub: '1 of 100 changed' }),
          makeDag: box(290, 195, 'make -j4 DAG', { icon: 'split', tone: 'blue', sub: 'skips 99% clean' }),
          pipeBuf: log(505, 108, '64 KiB batch buffer', { slots: 5, to: 5, keys: 'ABCDE', offsets: false, labelAt: 'top', tone: 'green' }),
          engine: box(505, 258, 'press-engine', { icon: 'gear', tone: 'teal', sub: '64 KiB read/write', tags: [tag('32 jobs/s', 'green')] }),
          outDisk: outDisk(715, 195, { label: 'html/ cache', sub: 'incremental out' }),
          board: panel(400, 412, 'Measure-first optimization', [
            '+ make skips 99 unchanged targets',
            '+ 64 KiB reads slash read(2) calls',
            '+ 4 parallel workers: 8 -> 32 jobs/s',
            '# prototype first, then profile',
          ], { w: 400 }),
        },
        {
          s2m: link('sources', 'makeDag', { label: 'mtime' }),
          m2b: link('makeDag', 'pipeBuf', { label: 'batched', fromSide: 't', toSide: 'l' }),
          m2e: link('makeDag', 'engine', { label: '-j4', fromSide: 'r', toSide: 'l' }),
          b2e: link('pipeBuf', 'engine', { label: '64 KiB', fromSide: 'b', toSide: 't' }),
          e2d: link('engine', 'outDisk', { label: 'writes' }),
        },
        [
          { path: ['s2m', 'm2b', 'b2e', 'e2d'], kind: 'line', rate: 2.0 },
          { path: ['m2e', 'e2d'], kind: 'cmd', rate: 1.2 },
        ],
      ),
    },
    {
      short: 'Seam tax',
      chapter: 'tradeoff',
      title: 'Process seams and schemas carry a modest tax',
      body: [
        'Composing isolated Unix parts is not free. Spawning per-upload <code>execve(2)</code> chains and serializing NDJSON or <code>--json v1</code> across pipes trims peak throughput by 4 jobs/s, from 32 to 28 jobs/s.',
        'Teams must also guard schema compatibility and <code>make</code> dependency accuracy. Even with that seam tax, 28 jobs/s is 7× the original 4 jobs/s, with 98.5% less privileged code.',
      ],
      callout: { kind: 'warn', text: 'Unix trades raw in-process call speed for fault isolation and inspectability. Keep hot inner loops batched inside one core when latency matters.' },
      changes: [
        '− Draft chapters, 64 KiB batch buffer, html/ cache, Measure-first optimization',
        '+ press-tls, CLI / Web UI, stderr / -v trace, html/ out, Unix Refactor Scorecard & Tax',
        '~ Batch throughput 32 → 28 jobs/s',
      ],
      metrics: { privLoc: 180, kLoc: 0.5, mttrMin: 5, jobsS: 28 },
      scene: steadyScene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'How Unix principles transform a monolith',
      body: [
        `<ul class="takeaways">
          <li><b>Slice and simplify:</b> break monoliths into Hatton-sized modules (200–400 logical LOC) and fold branching trees into SPOT data tables.</li>
          <li><b>Make streams inspectable:</b> replace binary RPC with self-describing NDJSON on <code>stdout</code> and <code>-v</code> traces on <code>stderr</code>.</li>
          <li><b>Shrink the TCB:</b> keep TLS in a tiny persistent proxy (<code>press-tls</code>), drop root via <code>setgroups()</code>/<code>setgid()</code>/<code>setuid(2)</code>, call <code>execve(2)</code> into <code>press-parse</code>, and close secret FDs (<code>O_CLOEXEC</code>).</li>
          <li><b>Standardize config and UIs:</b> enforce the 5-layer precedence stack, guard secrets in <code>~/.netrc</code> (<code>0600</code>), and separate headless engines from frontends.</li>
          <li><b>Optimize by measurement:</b> skip unchanged work with <code>make</code> DAGs, batch 64 KiB I/O, and accept a modest seam tax for clean isolation.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Whole System: Designing a Modern Unix &amp; Agent CLI</b>. How these rules shape <code>pressctl</code> for both shell pipelines and AI coding agents.' },
      metrics: { privLoc: 180, kLoc: 0.5, mttrMin: 5, jobsS: 28 },
      scene: steadyScene,
    },
  ],
};
