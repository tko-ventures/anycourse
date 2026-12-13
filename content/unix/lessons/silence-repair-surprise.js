import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// The cast: draft.md flows through three pipeline stages, with an optional
// Terminal (FD 2 / stderr) and diagnostic panel below.
const draft = (o = {}) => box(70, 175, 'draft.md', { icon: 'file', tone: 'blue', sub: 'source doc', ...o });
const parse = (o = {}) => box(265, 175, 'press-parse', { icon: 'filter', tone: 'green', sub: 'stage 1', ...o });
const lint = (o = {}) => box(480, 175, 'press-lint', { icon: 'filter', tone: 'green', sub: 'stage 2', ...o });
const pub = (o = {}) => box(705, 175, 'press-publish', { icon: 'gear', tone: 'teal', sub: 'stage 3', ...o });
const shell = (o = {}) => zone(488, 172, 596, 152, 'Shell (set -o pipefail)', { tone: 'blue', ...o });
const term = (o = {}) => box(375, 385, 'Terminal', { icon: 'user', tone: 'slate', sub: 'FD 2 (stderr)', ...o });
const op = (o = {}) => box(705, 385, 'Operator', { icon: 'user', tone: 'slate', sub: 'runs -n', ...o });

const d2p = (o = {}) => link('draft', 'parse', { label: 'read', ...o });
const p2l = (o = {}) => link('parse', 'lint', { label: 'FD 1', ...o });
const l2pub = (o = {}) => link('lint', 'pub', { label: 'FD 1', ...o });
const p2err = (o = {}) => link('parse', 'term', { label: 'FD 2', tone: 'amber', fromSide: 'b', toSide: 't', toShift: -18, ...o });
const l2err = (o = {}) => link('lint', 'term', { label: 'FD 2', tone: 'amber', fromSide: 'b', toSide: 't', toShift: 18, ...o });
const op2pub = (o = {}) => link('op', 'pub', { label: '-n (--now!)', tone: 'red', fromSide: 't', toSide: 'b', toShift: -48, labelAt: 0.28, ...o });

const finalScene = scene(
  {
    shell: shell({ tone: 'green', sub: 'exit 0' }),
    draft: draft({ tags: [tag('valid input', 'green')] }),
    parse: parse({ tags: [tag('checks TTY', 'teal')] }),
    lint: lint({ tags: [tag('silent FD 1', 'green')] }),
    pub: pub({ tags: [tag('safe defaults', 'green')] }),
    term: term({ tags: [tag('TTY progress', 'amber')] }),
    board: panel(645, 385, 'Silence vs interactivity', [
      '> TTY on FD 2 → progress',
      '+ pipe on FD 2 → silent',
      '+ -v / --verbose → opt-in',
      '# FD 1 stays pure data',
    ]),
  },
  {
    d2p: d2p(),
    p2l: p2l(),
    l2pub: l2pub(),
    p2err: p2err({ style: 'dashed', label: 'FD 2 if TTY / -v' }),
  },
  [
    { path: ['d2p', 'p2l', 'l2pub'], kind: 'line', rate: 1.1 },
    { path: ['p2err'], kind: 'diag', rate: 0.5 },
  ],
);

export default {
  id: 'silence-repair-surprise',
  title: 'Silence, Repair & Least Surprise',
  summary: 'Why silent success, fast noisy failure, and predictable flags keep Unix pipelines composable and safe.',
  minutes: 10,
  level: 'beginner',
  metrics: [
    { key: 'corrupt', label: 'Corrupt lines', better: 'lower' },
    { key: 'silent', label: 'Silent drops', better: 'lower' },
    { key: 'detectMs', label: 'Detect time', unit: 'ms', better: 'lower' },
    { key: 'exitOk', label: 'Exit status' },
  ],
  legend: ['line', 'diag', 'sig', 'fail'],
  goals: [
    { text: 'Why banners on stdout corrupt downstream pipe streams', step: 2 },
    { text: 'Why swallowed errors and exit code 0 cause silent data loss', step: 3 },
    { text: 'Separating data on stdout from diagnostics on stderr', step: 5 },
    { text: 'When to repair safely versus fail noisily and fast', step: 6 },
    { text: 'How pipefail propagates failure across a pipeline', step: 7 },
  ],
  quiz: [
    {
      q: 'In <code>press-parse draft.md | press-lint | press-publish</code>, someone prints a progress spinner on FD <code>1</code>. What happens?',
      options: [
        'The shell strips terminal escape codes before piping',
        'press-lint routes progress lines to stderr automatically',
        'press-lint reads the spinner bytes as document text',
      ],
      answer: 2,
      why: 'FD <code>1</code> (<code>stdout</code>) is the pipe channel itself. Downstream stages cannot tell progress chatter apart from real input lines.',
    },
    {
      q: '<code>press-parse</code> hits a corrupt table, prints a warning, skips the rows, and exits <code>0</code>. What happens in CI?',
      options: [
        'The job stays green and ships truncated pages silently',
        'The shell sees the warning text and aborts the build',
        'press-publish detects the skipped rows and exits 2',
      ],
      answer: 0,
      why: 'Automation checks the numeric exit code, not diagnostic text. Exiting <code>0</code> tells the caller everything succeeded, turning a parse failure into silent data loss.',
    },
    {
      q: 'In <code>bash</code> with default settings, <code>press-parse</code> exits <code>2</code> and <code>press-publish</code> exits <code>0</code> on empty input. How do you make the shell report <code>2</code>?',
      options: [
        'Redirect press-parse stderr into stdout before the pipe',
        'Enable set -o pipefail so any non-zero stage fails the pipe',
        'Replace the pipe with a semicolon between the stages',
      ],
      answer: 1,
      why: 'By default a shell returns only the rightmost command’s exit code. Enabling <code>pipefail</code> returns the rightmost non-zero status so upstream failures propagate.',
    },
    {
      q: 'You want <code>press-lint</code> to show a live progress bar for humans without breaking shell pipelines. Which check solves this?',
      options: [
        'Print the progress bar to stdout only on slow inputs',
        'Sleep briefly between lines so terminals can keep up',
        'Require every caller to pass --quiet inside scripts',
        'Emit progress to stderr only when isatty() on FD 2 is true',
      ],
      answer: 3,
      why: 'Checking <code>isatty()</code> on FD <code>2</code> keeps scripted runs silent by default while giving interactive terminal users live feedback on <code>stderr</code>.',
    },
  ],
  steps: [
    {
      short: 'Nightly pipe',
      chapter: 'setup',
      title: 'A quiet pipeline turns drafts into pages',
      body: [
        'Pressroom publishes docs every night with one shell pipeline: <code>press-parse draft.md | press-lint | press-publish</code>.',
        'Each stage reads standard input and writes clean output to <span class="term">stdout</span>, standard output on file descriptor <code>1</code>.',
        'When every stage sticks to plain data on FD <code>1</code>, the build finishes cleanly with status <code>0</code>.',
      ],
      callout: { kind: 'insight', text: 'Unix pipelines chain programs by passing raw text streams from one stage’s <code>stdout</code> into the next stage’s input.' },
      metrics: { corrupt: 0, silent: 0, detectMs: 50, exitOk: '0' },
      scene: scene(
        {
          draft: draft(),
          parse: parse(),
          lint: lint(),
          pub: pub(),
          board: panel(400, 385, 'Nightly pipeline', [
            '  press-parse draft.md',
            '  | press-lint',
            '  | press-publish',
            '+ status 0 · 0 corrupt lines',
          ]),
        },
        { d2p: d2p(), p2l: p2l(), l2pub: l2pub() },
        [{ path: ['d2p', 'p2l', 'l2pub'], kind: 'line', rate: 1 }],
      ),
    },
    {
      short: 'Chatty pipe',
      chapter: 'problem',
      title: 'Banners on stdout corrupt the stream',
      body: [
        'A developer adds a startup banner and progress spinner to <code>press-parse</code>, printed straight to <code>stdout</code>.',
        '<code>press-lint</code> and <code>press-publish</code> cannot tell chatter apart from article text. Three lines of the published page become garbage.',
        'Because <code>press-publish</code> still finishes its loop, the build reports status <code>0</code> even though the output is ruined.',
      ],
      callout: { kind: 'warn', text: 'Any decoration printed to <code>stdout</code> is indistinguishable from data to the next program in a pipe.' },
      changes: ['+ press-parse prints banner on FD 1', '~ Corrupt lines 0 → 3', '~ Stream preview shows polluted lines'],
      metrics: { corrupt: { v: 3, tone: 'bad' }, silent: 0, detectMs: 50, exitOk: '0' },
      scene: scene(
        {
          draft: draft(),
          parse: parse({ state: 'hot', tags: [tag('chatty stdout', 'red')] }),
          lint: lint(),
          pub: pub({ tags: [tag('3 corrupt', 'red')] }),
          board: panel(400, 385, 'Stream reaching press-publish', [
            '! Pressroom v2.1 starting...',
            '! [=====>    ] 50%',
            '  # Heading',
            '! Done in 0.04s',
          ]),
        },
        {
          d2p: d2p(),
          p2l: p2l({ label: 'noise', tone: 'red' }),
          l2pub: l2pub({ label: 'noise', tone: 'red' }),
        },
        [
          { path: ['d2p'], kind: 'line', rate: 1 },
          { path: ['p2l', 'l2pub'], pattern: ['line', 'fail'], rate: 1.4 },
        ],
      ),
    },
    {
      short: 'Silent drop',
      chapter: 'problem',
      title: 'Swallowed errors hide silent data loss',
      body: [
        'Next, <code>draft.md</code> arrives with a broken table. Instead of failing, <code>press-parse</code> guesses a fallback and skips two sections.',
        'Worse, it returns a zero <span class="term">exit code</span>: the numeric status a process hands its parent, where <code>0</code> means success.',
        'The nightly build looks green. Readers only spot the missing sections 9,000 ms later when post-build checks inspect the published page.',
      ],
      callout: { kind: 'warn', text: 'Returning exit code <code>0</code> after dropping data turns a clear parse bug into silent corruption.' },
      changes: ['~ press-parse drops 2 sections, exits 0', '~ Silent drops 0 → 2', '~ Detect time 50 → 9000 ms'],
      metrics: { corrupt: { v: 3, tone: 'bad' }, silent: { v: 2, tone: 'bad' }, detectMs: { v: 9000, tone: 'bad' }, exitOk: '0' },
      scene: scene(
        {
          draft: draft({ tags: [tag('bad table', 'red')] }),
          parse: parse({ tags: [tag('exits 0 anyway', 'red')] }),
          lint: lint(),
          pub: pub({ tags: [tag('2 drops', 'red')] }),
          board: panel(400, 385, 'press-parse error handling', [
            '! warn: bad table, skipping',
            '> guess fallback & continue',
            '! exit 0   # caller thinks OK',
            '# 2 sections lost silently',
          ]),
        },
        {
          d2p: d2p({ tone: 'red' }),
          p2l: p2l({ label: 'drops', tone: 'red' }),
          l2pub: l2pub({ label: 'drops', tone: 'red' }),
        },
        [
          { path: ['d2p'], pattern: ['line', 'fail'], rate: 1 },
          { path: ['p2l', 'l2pub'], pattern: ['line', 'fail'], rate: 1.2 },
        ],
      ),
    },
    {
      short: 'Wild flags',
      chapter: 'problem',
      title: 'Surprising flags break operator expectations',
      body: [
        'An operator runs <code>press-publish -n</code> expecting a dry run, the Unix convention used by <code>make</code> and <code>rsync</code>.',
        'Here <code>-n</code> means <code>--now</code> without confirmation. It overwrites live configs and mangles three more output lines.',
        '<span class="term">Least surprise</span> means interfaces should match what Unix users already expect, so existing habits and muscle memory stay safe.',
      ],
      callout: { kind: 'warn', text: '<b>Rule of Least Surprise:</b> reuse familiar flag meanings like <code>-n</code> (dry run) instead of flipping a safe preview flag into an unconfirmed live write.' },
      changes: ['+ Operator passes -n', '~ Corrupt lines 3 → 6', '~ press-publish overwrites target'],
      metrics: { corrupt: { v: 6, tone: 'bad' }, silent: { v: 2, tone: 'bad' }, detectMs: { v: 9000, tone: 'bad' }, exitOk: '0' },
      scene: scene(
        {
          draft: draft({ tags: [tag('bad table', 'red')] }),
          parse: parse({ tags: [tag('exits 0 anyway', 'red')] }),
          lint: lint(),
          pub: pub({ state: 'hot', tags: [tag('6 corrupt', 'red')] }),
          op: op({ x: 595, tags: [tag('expected dry run', 'amber')] }),
          board: panel(260, 385, 'Unexpected flag behavior', [
            '! press-publish -n',
            '! -n ran --now, not dry run',
            '! overwrote live output',
            '# 6 total corrupt lines',
          ]),
        },
        {
          d2p: d2p({ tone: 'red' }),
          p2l: p2l({ label: 'drops', tone: 'red' }),
          l2pub: l2pub({ label: 'drops', tone: 'red' }),
          op2pub: op2pub(),
        },
        [
          { path: ['d2p', 'p2l', 'l2pub'], pattern: ['line', 'fail'], rate: 1.2 },
          { path: ['op2pub'], kind: 'fail', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Silence',
      chapter: 'solution',
      title: 'Keep stdout for data, stderr for talk',
      body: [
        'To stop corrupting pipes, apply the <b>Rule of Silence</b>: when a program has nothing surprising to say, it says nothing on <code>stdout</code>.',
        'Progress and warnings move to <span class="term">stderr</span>, standard error on file descriptor <code>2</code>, which the shell keeps separate from the pipe.',
        'Now <code>press-publish</code> receives pure article lines, so corrupt lines drop to <code>0</code>. Warnings on <code>stderr</code> trim detection from <code>9,000 ms</code> to <code>4,000 ms</code>, though silent drops remain.',
      ],
      callout: { kind: 'tip', text: 'POSIX reserves three standard file descriptors: <code>0</code> for <code>stdin</code>, <code>1</code> for <code>stdout</code>, and <code>2</code> for <code>stderr</code>.' },
      changes: ['− Operator -n call', '+ Terminal (FD 2 / stderr)', '~ Corrupt lines 6 → 0', '~ Detect time 9000 → 4000 ms'],
      metrics: { corrupt: 0, silent: { v: 2, tone: 'bad' }, detectMs: { v: 4000, tone: 'warn' }, exitOk: '0' },
      scene: scene(
        {
          draft: draft({ tags: [tag('bad table', 'red')] }),
          parse: parse({ tags: [tag('silent FD 1', 'green')] }),
          lint: lint({ tags: [tag('silent FD 1', 'green')] }),
          pub: pub({ tags: [tag('clean input', 'green')] }),
          term: term({ tags: [tag('warnings here', 'amber')] }),
          board: panel(645, 385, 'FD channel split', [
            '+ FD 1 (stdout) → pipe data',
            '> FD 2 (stderr) → terminal',
            '! still skips bad table',
            '# 2 silent drops remain',
          ]),
        },
        {
          d2p: d2p({ tone: 'red' }),
          p2l: p2l(),
          l2pub: l2pub(),
          p2err: p2err(),
          l2err: l2err({ style: 'dashed' }),
        },
        [
          { path: ['d2p', 'p2l', 'l2pub'], kind: 'line', rate: 1 },
          { path: ['p2err'], kind: 'diag', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Repair',
      chapter: 'solution',
      title: 'Repair safely, or fail noisily and fast',
      body: [
        'The <b>Rule of Repair</b> sets a clear line. Fix harmless noise like trailing spaces, but never guess past broken structure.',
        'When <code>press-parse</code> hits that broken table, it aborts at once, prints line <code>14</code> to <code>stderr</code>, and returns exit code <code>2</code>.',
        'Detect time drops from <code>4,000 ms</code> to <code>12 ms</code>, and silent drops fall to <code>0</code>.',
      ],
      callout: { kind: 'insight', text: '<b>Fail noisily and fast:</b> a loud non-zero exit saves hours of hunting silent downstream corruption.' },
      changes: ['~ press-parse exits 2, pipeline still reports 0', '~ Silent drops 2 → 0', '~ Detect time 4000 → 12 ms'],
      metrics: { corrupt: 0, silent: 0, detectMs: { v: 12, tone: 'good' }, exitOk: { v: '0', tone: 'warn' } },
      scene: scene(
        {
          draft: draft({ tags: [tag('bad line 14', 'red')] }),
          parse: parse({ state: 'down', tags: [tag('aborts · exit 2', 'red')] }),
          lint: lint({ state: 'dim' }),
          pub: pub({ state: 'dim' }),
          term: term({ tags: [tag('line 14 error', 'amber')] }),
          board: panel(645, 385, 'Rule of Repair', [
            '+ trim spaces / UTF-8 BOM',
            '! line 14: broken table',
            '! abort → exit 2',
            '+ stderr shows exact line',
          ]),
        },
        {
          d2p: d2p({ tone: 'red' }),
          p2l: p2l({ style: 'off' }),
          l2pub: l2pub({ style: 'off' }),
          p2err: p2err({ label: 'line 14 · exit 2' }),
        },
        [
          { path: ['d2p'], kind: 'fail', rate: 0.9 },
          { path: ['p2err'], pattern: ['diag', 'sig'], rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Pipefail',
      chapter: 'technique',
      title: 'Propagate failure across the whole pipe',
      body: [
        'A shell pipeline still hides a trap. By default, <code>bash</code> reports only the last stage’s exit code.',
        'Even when <code>press-parse</code> exits <code>2</code>, <code>press-publish</code> hits empty input and exits <code>0</code>, masking the failure.',
        'Enabling <span class="term">pipefail</span> (<code>set -o pipefail</code>) makes the shell return the rightmost non-zero exit code of a pipeline.',
      ],
      callout: { kind: 'tip', text: 'Pair <code>set -euo pipefail</code> in build scripts so an upstream stage cannot fail silently behind a green downstream exit.' },
      changes: ['+ Shell (set -o pipefail) zone', '~ Downstream exit 0 no longer masks exit 2', '~ Exit status 0 → 2'],
      metrics: { corrupt: 0, silent: 0, detectMs: { v: 12, tone: 'good' }, exitOk: { v: '2', tone: 'good' } },
      scene: scene(
        {
          shell: shell({ sub: 'exit 2 propagates' }),
          draft: draft({ tags: [tag('bad line 14', 'red')] }),
          parse: parse({ state: 'down', tags: [tag('exit 2', 'red')] }),
          lint: lint({ state: 'dim' }),
          pub: pub({ state: 'dim', tags: [tag('EOF → 0', 'slate')] }),
          term: term({ tags: [tag('line 14 error', 'amber')] }),
          board: panel(645, 385, 'Shell exit status', [
            '! default: last stage (0)',
            '> set -o pipefail',
            '+ non-zero stage wins (2)',
            '# upstream failure caught',
          ]),
        },
        {
          d2p: d2p({ tone: 'red' }),
          p2l: p2l({ style: 'off' }),
          l2pub: l2pub({ style: 'off' }),
          p2err: p2err({ label: 'line 14 · exit 2' }),
        },
        [
          { path: ['d2p'], kind: 'fail', rate: 0.9 },
          { path: ['p2err'], pattern: ['diag', 'sig'], rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Conventions',
      chapter: 'technique',
      title: 'Predictable flags and safe defaults',
      body: [
        'Next, fix the interface traps across all three Pressroom tools so every command follows the <b>Rule of Least Surprise</b>.',
        'Short flags adopt standard Unix meanings: <code>-f</code> selects a file, <code>-n</code> runs a dry run, and <code>--</code> ends options before weird filenames.',
        'Destructive overwrites require an explicit <code>--force</code> flag, and valid input runs cleanly with exit code <code>0</code>.',
      ],
      callout: { kind: 'tip', text: 'POSIX <code>getopt</code> uses <code>--</code> as the end-of-options marker so a file named <code>-draft.md</code> is not parsed as flags.' },
      changes: ['~ Valid draft.md enters silent pipeline', '~ Predictable CLI flags panel replaces exit status', '~ Exit status 2 → 0'],
      metrics: { corrupt: 0, silent: 0, detectMs: { v: 12, tone: 'good' }, exitOk: { v: '0', tone: 'good' } },
      scene: scene(
        {
          shell: shell({ tone: 'green', sub: 'exit 0' }),
          draft: draft({ tags: [tag('valid input', 'green')] }),
          parse: parse({ tags: [tag('silent FD 1', 'green')] }),
          lint: lint({ tags: [tag('silent FD 1', 'green')] }),
          pub: pub({ tags: [tag('safe defaults', 'green')] }),
          term: term({ tags: [tag('quiet on success', 'green')] }),
          board: panel(645, 385, 'Predictable CLI flags', [
            '+ -f PATH   input file',
            '+ -n        dry run',
            '+ --force   overwrite',
            '+ --        end of options',
          ]),
        },
        {
          d2p: d2p(),
          p2l: p2l(),
          l2pub: l2pub(),
          p2err: p2err({ style: 'off', label: 'FD 2 (quiet)', labelAt: 0.7 }),
        },
        [{ path: ['d2p', 'p2l', 'l2pub'], kind: 'line', rate: 1.1 }],
      ),
    },
    {
      short: 'Human TTY',
      chapter: 'tradeoff',
      title: 'When silence feels broken to humans',
      body: [
        'Total silence has one real cost: a human staring at a slow terminal job for thirty seconds wonders if it hung.',
        'Keep <code>stdout</code> silent and clean, and emit progress on <code>stderr</code> only when FD <code>2</code> is an interactive terminal (<code>isatty()</code>) or <code>-v</code> is passed.',
        'Pipes and CI scripts stay uncluttered, while interactive operators still see live progress.',
      ],
      callout: { kind: 'insight', text: 'Tools like <code>git</code> check <code>isatty()</code> on FD <code>2</code>: progress for humans on a TTY, silence in a pipe. (<code>curl</code> is a counter-example: it prints its meter in pipes unless you pass <code>-s</code>.)' },
      changes: ['~ stderr adapts via isatty() and -v', '~ Terminal receives optional progress'],
      metrics: { corrupt: 0, silent: 0, detectMs: { v: 12, tone: 'good' }, exitOk: { v: '0', tone: 'good' } },
      scene: finalScene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Silence, repair and least surprise',
      body: [
        `<ul class="takeaways">
          <li><b>Rule of Silence:</b> write only data to <code>stdout</code> (FD <code>1</code>); send chatter and errors to <code>stderr</code> (FD <code>2</code>).</li>
          <li><b>Rule of Repair:</b> fix harmless noise safely, or abort fast with context and a non-zero exit code.</li>
          <li>Enable <code>pipefail</code> so an upstream error cannot hide behind a downstream <code>0</code>.</li>
          <li><b>Rule of Least Surprise:</b> reuse standard flags like <code>-n</code> and <code>--</code>, and require explicit flags for destructive edits.</li>
          <li>Check <code>isatty()</code> on FD <code>2</code> or offer <code>-v</code> so humans get feedback without polluting pipes.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Encapsulation, Coupling &amp; Module Size</b>. How to split big programs into modules of the right size without multiplying glue.' },
      metrics: { corrupt: 0, silent: 0, detectMs: { v: 12, tone: 'good' }, exitOk: { v: '0', tone: 'good' } },
      scene: finalScene,
    },
  ],
};
