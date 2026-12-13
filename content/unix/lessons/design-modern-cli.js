import { box, panel, link, tag, scene } from '../../../engine/kit.js';

// The Pressroom cast for pressctl: callers on the left, CLI & config in the
// center, stdout/stderr/API targets on the right.
const operator = (o = {}) => box(92, 130, 'Operator', { icon: 'user', tone: 'slate', sub: 'human shell', ...o });
const agent = (o = {}) => box(92, 325, 'AI Agent', { icon: 'code', tone: 'violet', sub: 'tool loop · pipe', ...o });
const cli = (o = {}) => box(345, 225, 'pressctl', { icon: 'gear', tone: 'teal', sub: 'CLI frontend', ...o });
const auth = (o = {}) => box(345, 82, 'Config & Auth', { icon: 'lock', tone: 'amber', sub: 'XDG + .netrc 0600', ...o });

const ttyOut = (o = {}) => box(680, 105, 'Terminal TTY', { icon: 'globe', tone: 'slate', sub: 'FD 1 · interactive', ...o });
const pipeOut = (o = {}) => box(680, 105, 'stdout / jq', { icon: 'filter', tone: 'green', sub: 'FD 1 · data stream', ...o });
const errOut = (o = {}) => box(680, 235, 'stderr log', { icon: 'search', tone: 'amber', sub: 'FD 2 · diagnostics', ...o });
const api = (o = {}) => box(680, 365, 'Pressroom API', { icon: 'service', tone: 'orange', sub: 'publish target', ...o });

const opCmd = (o = {}) => link('operator', 'cli', { label: 'argv', fromSide: 'r', toSide: 'l', toShift: -10, ...o });
const agCmd = (o = {}) => link('agent', 'cli', { label: 'argv', fromSide: 'r', toSide: 'l', toShift: 10, labelAt: 0.25, ...o });
const cfgLink = (o = {}) => link('auth', 'cli', { label: '5 layers', fromSide: 'b', toSide: 't', labelAt: 0.30, ...o });

const toOut = (o = {}) => link('cli', 'out', { fromSide: 'r', toSide: 'l', fromShift: -12, mid: 0.55, labelAt: 0.72, ...o });
const toErr = (o = {}) => link('cli', 'errOut', { fromSide: 'r', toSide: 'l', fromShift: 0, mid: 0.55, labelAt: 0.68, ...o });
const toApi = (o = {}) => link('cli', 'api', { fromSide: 'r', toSide: 'l', fromShift: 12, mid: 0.65, labelAt: 0.8, ...o });

const finalScene = scene(
  {
    operator: operator({ tags: [tag('TTY ok', 'green')] }),
    agent: agent({ tags: [tag('safe loop', 'green')] }),
    auth: auth(),
    cli: cli({ tags: [tag('CLI + agent OK', 'green')] }),
    out: pipeOut({ tags: [tag('0 parse errs', 'green')] }),
    errOut: errOut(),
    api: api({ tags: [tag('1x a14 (dedup)', 'green')] }),
    info: panel(345, 415, 'Idempotent retry succeeds', [
      '+ --idempotency-key k-84f',
      '+ retry hits dedup cache -> a14',
      '> {"id":"a14","created":false}',
      '# 0 duplicates, exit 0, 24 ms',
    ]),
  },
  {
    opCmd: opCmd({ label: 'TTY human' }),
    agCmd: agCmd({ label: '--json --key' }),
    cfgLink: cfgLink(),
    toOut: toOut({ label: 'NDJSON' }),
    toErr: toErr({ label: 'FD 2 if TTY', style: 'dashed' }),
    toApi: toApi({ label: 'idempotent POST' }),
  },
  [
    { path: ['opCmd', 'toApi'], kind: 'cmd', rate: 0.6 },
    { path: ['agCmd', 'toApi'], kind: 'cmd', bounce: true, back: 'line', rate: 1.0 },
    { path: ['agCmd', 'toOut'], kind: 'line', rate: 1.0 },
  ],
);

export default {
  id: 'design-modern-cli',
  title: 'Whole System: Designing a Modern Unix & Agent CLI',
  summary: 'Design pressctl for humans, shell pipes, and AI agents using clean streams, JSON, config layers, and safety.',
  minutes: 11,
  level: 'advanced',
  metrics: [
    { key: 'parseErr', label: 'Parse failures', better: 'lower' },
    { key: 'badOps', label: 'Accidental ops', better: 'lower' },
    { key: 'retries', label: 'Agent retries', better: 'lower' },
    { key: 'pipeMs', label: 'Pipe latency', unit: 'ms', better: 'lower' },
  ],
  legend: ['cmd', 'line', 'diag', 'sig', 'fail', 'dup'],
  goals: [
    { text: 'Why TTY detection and NO_COLOR keep stdout clean for pipes and agents', step: 3 },
    { text: 'How --json, NDJSON, and exit codes (0, 1, 2, 75) guide automated loops', step: 5 },
    { text: 'How the 5-layer XDG config stack and .netrc protect secrets', step: 6 },
    { text: 'How -- and --dry-run prevent flag injection and blind mutations', step: 8 },
    { text: 'Why idempotency keys make agent and script retries safe', step: 10 },
  ],
  quiz: [
    {
      q: 'An AI agent runs <code>pressctl status | jq .state</code> and crashes on unexpected escape bytes. What is the clean Unix fix?',
      options: [
        'Keep spinners on stdout and strip escape codes inside jq',
        'Disable all diagnostics permanently even for interactive humans',
        'Check isatty(1) and NO_COLOR, and send progress to stderr',
        'Require every caller to pass --silent before piping stdout',
      ],
      answer: 2,
      why: 'Checking <code>isatty(1)</code> shuts off spinners and escapes automatically in pipes, a non-empty <code>NO_COLOR</code> disables ANSI color, and routing progress to <code>stderr</code> keeps <code>stdout</code> clean.',
    },
    {
      q: 'An AI agent calls <code>pressctl publish --bad-flag</code> and receives exit code <code>2</code> with a usage hint on <code>stderr</code>. What should its tool loop do?',
      options: [
        'Retry the exact same command three times with backoff',
        'Stop retrying unchanged and fix the invalid flag first',
        'Parse stderr as JSON and continue the workflow',
        'Ignore the exit code because stdout was empty',
      ],
      answer: 1,
      why: 'Exit code <code>2</code> (or <code>64</code> <code>EX_USAGE</code>) signals a bad flag that fails every time. Code <code>1</code> is a generic failure; only <code>75</code> (<code>EX_TEMPFAIL</code>) invites a retry, paired with an idempotency key.',
    },
    {
      q: 'A user sets <code>PRESSCTL_API_KEY</code> in their shell and also has an older key in <code>XDG_CONFIG_HOME</code>. Where should the API token come from, and why not pass it as <code>--token</code>?',
      options: [
        'From /etc/pressctl, because system defaults override user settings',
        'From --token in argv, because flags are isolated per process',
        'From XDG_CONFIG_HOME, because files always outrank environment variables',
        'From user env or 0600 .netrc, because argv leaks to process listings',
      ],
      answer: 3,
      why: 'User environment variables override <code>XDG_CONFIG_HOME</code> files in the 5-layer stack, and reading secrets from env or <code>0600</code> <code>.netrc</code> avoids exposing tokens in <code>ps</code>.',
    },
    {
      q: 'An automated script needs to run <code>pressctl publish</code> on a file literally named <code>-notes.md</code> after previewing the plan. Which invocation is safe?',
      options: [
        '<code>pressctl publish --dry-run -- -notes.md</code>',
        '<code>pressctl publish -notes.md --dry-run</code>',
        '<code>pressctl publish --force -notes.md</code>',
        '<code>pressctl publish - -notes.md</code>',
      ],
      answer: 0,
      why: 'The POSIX <code>--</code> end-of-options sentinel stops flag parsing so <code>-notes.md</code> is treated as a filename, and <code>--dry-run</code> previews changes without writing.',
    },
    {
      q: 'A network drop causes <code>pressctl publish</code> to time out after the server already saved the article. How do you prevent duplicates when the agent retries?',
      options: [
        'Return exit code 0 whenever a network timeout happens',
        'Disable retries completely in automated agent loops',
        'Send an idempotency key so repeats return the existing result',
        'Switch stdout output from NDJSON to plain human tables',
      ],
      answer: 2,
      why: 'With an <code>--idempotency-key</code>, the server recognizes a retried write and returns the original outcome instead of creating a second copy.',
    },
  ],
  steps: [
    {
      short: 'Human CLI',
      chapter: 'setup',
      title: 'One CLI for humans, pipes, and agents',
      body: [
        'An <span class="term">agent-friendly CLI</span> stays ergonomic for humans while remaining parseable and safe for pipes and AI agents; Pressroom builds one in <code>pressctl</code>.',
        'An operator runs <code>pressctl status</code> in an interactive terminal. The tool queries the API, draws a colored table with a spinner, and exits <code>0</code> in 45 ms.',
      ],
      callout: { kind: 'insight', text: '<code>pressctl</code> is the CLI mode of a polyvalent design (TAOUP Ch. 11, p. 321): an engine library behind CLI, TUI, and web front-ends.' },
      metrics: { parseErr: 0, badOps: 0, retries: 0, pipeMs: 45 },
      scene: scene(
        {
          operator: operator(),
          cli: cli(),
          out: ttyOut(),
          api: api(),
          info: panel(345, 415, 'Interactive human session', [
            '> pressctl status',
            '+ ⠋ Fetching drafts...',
            '  a12  draft   "Unix Notes"',
            '# exit 0 (45 ms)',
          ]),
        },
        {
          opCmd: opCmd({ label: 'pressctl status' }),
          toApi: toApi({ label: 'GET /status' }),
          toOut: toOut({ label: 'table + color' }),
        },
        [
          { path: ['opCmd', 'toApi'], kind: 'cmd', bounce: true, back: 'line', rate: 0.9 },
          { path: ['toOut'], kind: 'line', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'ANSI choke',
      chapter: 'problem',
      title: 'Spinners and color codes break pipes and agents',
      body: [
        'Now an AI agent loop runs <code>pressctl status | grep draft</code>. A <span class="term">TTY</span> is an interactive terminal device. Because <code>pressctl</code> never checks whether FD <code>1</code> (<code>stdout</code>) is a TTY, it writes ANSI color escapes and spinners into the pipe.',
        'Downstream parsers choke on raw escape bytes, causing 4 parse failures, 3 blind retries, and 420 ms of wasted pipe latency.',
      ],
      callout: { kind: 'warn', text: 'Mixing human decoration into <code>stdout</code> breaks the Rule of Silence and the Rule of Composition.' },
      changes: ['+ AI Agent runs pressctl in a pipe', '~ Output target becomes stdout / jq', '~ ANSI spinners pollute stdout', '~ Parse failures 0 → 4', '~ Agent retries 0 → 3', '~ Pipe latency 45 → 420 ms'],
      metrics: { parseErr: { v: 4, tone: 'bad' }, badOps: 0, retries: { v: 3, tone: 'bad' }, pipeMs: { v: 420, tone: 'bad' } },
      scene: scene(
        {
          operator: operator({ state: 'dim' }),
          agent: agent({ tags: [tag('3 retries', 'red')] }),
          cli: cli({ state: 'hot', tags: [tag('chatty stdout', 'red')] }),
          out: pipeOut({ tags: [tag('4 parse errs', 'red')] }),
          api: api(),
          info: panel(345, 415, 'Polluted stdout (FD 1)', [
            '! \\x1b[32m⠋ Fetching...\\r',
            '! \\x1b[1ma12\\x1b[0m  draft',
            '# grep/agent parser chokes',
            '# 4 parse errors, 420 ms total',
          ]),
        },
        {
          opCmd: opCmd({ style: 'off' }),
          agCmd: agCmd({ label: 'pipe loop', tone: 'red' }),
          toApi: toApi({ label: 'GET /status' }),
          toOut: toOut({ style: 'fail', label: 'ANSI noise' }),
        },
        [
          { path: ['agCmd'], kind: 'cmd', rate: 1.4 },
          { path: ['toApi'], kind: 'cmd', rate: 0.8 },
          { path: ['toOut'], kind: 'fail', rate: 1.4 },
        ],
      ),
    },
    {
      short: 'Stream split',
      chapter: 'solution',
      title: 'Check isatty(1), honor NO_COLOR, split streams',
      body: [
        '<code>pressctl</code> restores the Rule of Silence by probing <code>isatty(1)</code> on <code>stdout</code> and honoring <code>NO_COLOR</code>. When FD <code>1</code> is piped, spinners and escapes shut off; a non-empty <code>NO_COLOR</code> disables ANSI color even on a TTY.',
        'Human progress, warnings, and <code>-v</code> traces move strictly to FD <code>2</code> (<code>stderr</code>), leaving <code>stdout</code> pure data. Parse failures drop from 4 to 1, retries fall to 1, and pipe latency drops to 95 ms.',
      ],
      changes: ['+ isatty(1) + NO_COLOR gate inside pressctl', '+ stderr log receives FD 2 diagnostics', '~ Parse failures 4 → 1', '~ Agent retries 3 → 1', '~ Pipe latency 420 → 95 ms'],
      metrics: { parseErr: 1, badOps: 0, retries: 1, pipeMs: 95 },
      scene: scene(
        {
          operator: operator(),
          agent: agent(),
          cli: cli({ tags: [tag('isatty + NO_COLOR', 'green')] }),
          out: pipeOut({ tags: [tag('1 text err', 'amber')] }),
          errOut: errOut(),
          api: api(),
          info: panel(345, 415, 'FD 1 vs FD 2 contract', [
            '+ FD 1 stdout: pure plain text',
            '> FD 2 stderr: spinners & -v',
            '# !isatty(1) -> no spinner/ANSI',
            '# non-empty NO_COLOR -> no color',
            '# 1 column-split glitch left',
          ]),
        },
        {
          opCmd: opCmd({ style: 'dashed' }),
          agCmd: agCmd({ label: 'pipe loop' }),
          toOut: toOut({ label: 'plain stdout' }),
          toErr: toErr({ label: 'FD 2 diag', tone: 'amber' }),
          toApi: toApi({ label: 'GET /status' }),
        },
        [
          { path: ['agCmd', 'toOut'], kind: 'line', rate: 1.1 },
          { path: ['toErr'], kind: 'diag', rate: 0.7 },
          { path: ['toApi'], kind: 'cmd', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'JSON & NDJSON',
      chapter: 'solution',
      title: 'Structured --json and streaming NDJSON',
      body: [
        'Human tables still break when an article title holds spaces or tabs. Following TAOUP’s textuality rules (Ch. 5), <code>pressctl</code> keeps readable text for a human TTY and adds <code>--json</code> for single objects plus <code>NDJSON</code> (one JSON object per line) for streaming lists.',
        'Downstream <code>jq</code> filters and AI agents read exact fields without regex guessing. Parse failures reach 0, retries hit 0, and streaming cuts pipe latency to 28 ms.',
      ],
      callout: { kind: 'tip', text: 'Keep plain text as the interactive default, and let scripts opt into <code>--json</code> or <code>NDJSON</code> without buffering the whole stream.' },
      changes: ['+ --json and streaming NDJSON modes', '~ Parse failures 1 → 0', '~ Agent retries 1 → 0', '~ Pipe latency 95 → 28 ms'],
      metrics: { parseErr: 0, badOps: 0, retries: 0, pipeMs: 28 },
      scene: scene(
        {
          operator: operator(),
          agent: agent({ tags: [tag('clean parse', 'green')] }),
          cli: cli({ tags: [tag('--json / NDJSON', 'teal')] }),
          out: pipeOut({ tags: [tag('0 parse errs', 'green')] }),
          errOut: errOut(),
          api: api(),
          info: panel(345, 415, 'pressctl status --json (NDJSON)', [
            '+ {"id":"a12","state":"draft"}',
            '+ {"id":"a13","state":"live"}',
            '# line-buffered -> 28 ms pipe',
          ]),
        },
        {
          opCmd: opCmd({ style: 'dashed' }),
          agCmd: agCmd({ label: '--json' }),
          toOut: toOut({ label: 'NDJSON' }),
          toErr: toErr({ label: 'quiet on ok', style: 'off' }),
          toApi: toApi({ label: 'stream rows' }),
        },
        [
          { path: ['agCmd', 'toApi'], kind: 'cmd', rate: 0.9 },
          { path: ['agCmd', 'toOut'], kind: 'line', rate: 1.4 },
        ],
      ),
    },
    {
      short: 'Exit codes',
      chapter: 'technique',
      title: 'Deterministic exit codes guide recovery',
      body: [
        'An agent still loops needlessly if every error returns <code>1</code> or exits <code>0</code> after printing a warning, violating the Rule of Repair.',
        '<code>pressctl</code> assigns clear codes: <code>0</code> ok, <code>1</code> generic failure (do not blindly retry), and <code>2</code> (or <code>64</code> <code>EX_USAGE</code>) bad flags. Transient API errors return <code>75</code> (<code>EX_TEMPFAIL</code>) to invite a retry once calls carry a request key. On a bad flag, exit <code>2</code> plus a <code>stderr</code> hint stops wasted loops.',
      ],
      changes: ['+ Deterministic exit contract (0 / 1 / 2 / 75)', '+ Usage error returns exit 2 to AI Agent', '~ Parse failures stay 0'],
      metrics: { parseErr: 0, badOps: 0, retries: 0, pipeMs: 28 },
      scene: scene(
        {
          operator: operator({ state: 'dim' }),
          agent: agent({ tags: [tag('fix flag, no retry', 'amber')] }),
          cli: cli({ tags: [tag('exit 2', 'amber')] }),
          out: pipeOut({ state: 'dim' }),
          errOut: errOut({ tags: [tag('hint emitted', 'amber')] }),
          api: api({ state: 'dim' }),
          info: panel(345, 415, 'Deterministic exit codes', [
            '+ 0  success (stdout valid)',
            '! 1  generic fail (no blind retry)',
            '! 2  bad usage / 64 EX_USAGE',
            '> 75 EX_TEMPFAIL (retry w/ key)',
            '# agent reads code + stderr hint',
          ]),
        },
        {
          opCmd: opCmd({ style: 'off' }),
          agCmd: agCmd({ label: 'bad flag', heads: 'both', tone: 'amber' }),
          toOut: toOut({ style: 'off' }),
          toErr: toErr({ label: 'usage hint', tone: 'amber' }),
          toApi: toApi({ style: 'off' }),
        },
        [
          { path: ['agCmd'], kind: 'cmd', bounce: true, back: 'sig', rate: 0.9 },
          { path: ['toErr'], kind: 'diag', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Config stack',
      chapter: 'technique',
      title: 'Five-layer XDG config and safe secrets',
      body: [
        'Passing API tokens via <code>--token</code> in <code>argv</code> exposes credentials in <code>ps</code> listings, and ignoring user overrides breaks the Rule of Least Surprise.',
        'Following TAOUP Ch. 10, <code>pressctl</code> resolves config across five layers: <code>/etc/pressctl</code> → system env → <code>XDG_CONFIG_HOME</code> (<code>~/.config/pressctl/config.toml</code>) → user env → CLI flags. Tokens load only from env vars or a <code>0600</code> <code>.netrc</code> file, never <code>argv</code>.',
      ],
      callout: { kind: 'tip', text: 'Reject any <code>.netrc</code> readable by group or world (require mode <code>0600</code> or stricter) before sending credentials.' },
      changes: ['+ Config & Auth node (XDG + 0600 .netrc)', '+ Five-layer precedence stack', '~ Secrets blocked from argv'],
      metrics: { parseErr: 0, badOps: 0, retries: 0, pipeMs: 28 },
      scene: scene(
        {
          operator: operator(),
          agent: agent(),
          auth: auth(),
          cli: cli(),
          out: pipeOut(),
          errOut: errOut({ state: 'dim' }),
          api: api(),
          info: panel(345, 415, 'Precedence (low -> high)', [
            '  1. /etc/pressctl/config.toml',
            '  2. system env   3. XDG file',
            '  4. user env     5. CLI flags',
            '+ auth: 0600 .netrc or env only',
          ]),
        },
        {
          opCmd: opCmd({ label: 'flags' }),
          agCmd: agCmd({ label: 'env + flags' }),
          cfgLink: cfgLink(),
          toOut: toOut({ label: 'NDJSON' }),
          toErr: toErr({ style: 'off' }),
          toApi: toApi({ label: 'Bearer auth' }),
        },
        [
          { path: ['cfgLink'], kind: 'cmd', rate: 0.8 },
          { path: ['agCmd', 'toApi'], kind: 'cmd', rate: 0.9 },
          { path: ['toOut'], kind: 'line', rate: 1.0 },
        ],
      ),
    },
    {
      short: 'Arg hazards',
      chapter: 'problem',
      title: 'Hyphen filenames and blind mutations',
      body: [
        'An AI agent runs <code>pressctl publish -draft.md</code> on a hyphen-prefixed file. Later, it calls <code>pressctl prune --all</code> without inspecting what will be removed.',
        'Without an end-of-options sentinel, <code>getopt</code> reads <code>-draft.md</code> as short flags and stops on the first unknown letter. Meanwhile, <code>prune --all</code> wipes 2 live drafts on the API immediately. Accidental operations jump from 0 to 2.',
      ],
      callout: { kind: 'warn', text: 'Agents generate filenames and batch commands faster than humans. Ambiguous arguments turn small typos into live mutations.' },
      changes: ['~ -draft.md misparsed as flags', '~ prune --all mutates live API', '~ Accidental ops 0 → 2'],
      metrics: { parseErr: 0, badOps: { v: 2, tone: 'bad' }, retries: 0, pipeMs: 28 },
      scene: scene(
        {
          operator: operator({ state: 'dim' }),
          agent: agent({ tags: [tag('unsafe args', 'red')] }),
          auth: auth({ state: 'dim' }),
          cli: cli({ state: 'hot', tags: [tag('2 bad ops', 'red')] }),
          out: pipeOut({ state: 'dim' }),
          errOut: errOut({ tags: [tag('flag clash', 'red')] }),
          api: api({ state: 'hot', tags: [tag('live mutation', 'red')] }),
          info: panel(345, 415, 'Unsafe invocations', [
            '! pressctl publish -draft.md',
            '# getopt reads -d -r -a -f -t -. -m -d',
            '! pressctl prune --all',
            '# deletes 2 drafts unpreviewed',
          ]),
        },
        {
          opCmd: opCmd({ style: 'off' }),
          agCmd: agCmd({ label: '-draft.md', tone: 'red' }),
          cfgLink: cfgLink({ style: 'off' }),
          toOut: toOut({ style: 'off' }),
          toErr: toErr({ label: 'bad flag', tone: 'red' }),
          toApi: toApi({ label: 'DELETE live', tone: 'red' }),
        },
        [
          { path: ['agCmd', 'toApi'], kind: 'fail', rate: 1.2 },
          { path: ['agCmd', 'toErr'], kind: 'sig', rate: 0.9 },
        ],
      ),
    },
    {
      short: '-- & dry-run',
      chapter: 'solution',
      title: 'Use -- for paths and --dry-run to preview',
      body: [
        '<code>pressctl</code> wires POSIX <code>getopt</code> so <code>--</code> (the end-of-options sentinel) stops flag parsing cleanly: <code>pressctl publish -- -draft.md</code> treats <code>-draft.md</code> strictly as a file path.',
        'Destructive commands also support a <span class="term">dry run</span> mode (<code>--dry-run</code> or <code>-n</code>): a simulation pass that prints planned changes without mutating remote state. Accidental ops drop to 0, and local plan checks take 24 ms.',
      ],
      changes: ['+ POSIX -- stops option parsing', '+ --dry-run previews plan without writes', '~ Accidental ops 2 → 0', '~ Pipe latency 28 → 24 ms'],
      metrics: { parseErr: 0, badOps: 0, retries: 0, pipeMs: 24 },
      scene: scene(
        {
          operator: operator(),
          agent: agent({ tags: [tag('previews first', 'green')] }),
          auth: auth(),
          cli: cli({ tags: [tag('-- & --dry-run', 'green')] }),
          out: pipeOut({ tags: [tag('JSON plan', 'green')] }),
          errOut: errOut({ state: 'dim' }),
          api: api({ state: 'dim', tags: [tag('untouched', 'teal')] }),
          info: panel(345, 415, 'Safe path & dry-run plan', [
            '+ pressctl publish -- -draft.md',
            '+ pressctl prune --dry-run --json',
            '> {"plan":"delete","count":2}',
            '# API untouched; exit 0',
          ]),
        },
        {
          opCmd: opCmd({ style: 'dashed' }),
          agCmd: agCmd({ label: '--dry-run --' }),
          cfgLink: cfgLink(),
          toOut: toOut({ label: 'plan JSON' }),
          toErr: toErr({ style: 'off' }),
          toApi: toApi({ style: 'off', label: 'no write' }),
        },
        [
          { path: ['agCmd', 'toOut'], kind: 'line', rate: 1.2 },
          { path: ['cfgLink'], kind: 'cmd', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'Retry dupes',
      chapter: 'problem',
      title: 'Timeouts cause duplicate writes on retry',
      body: [
        'Now the agent runs <code>pressctl publish -- draft.md</code>. The write reaches the Pressroom API, but a network drop kills the HTTP response before it returns. <code>pressctl</code> exits <code>75</code> (<code>EX_TEMPFAIL</code>).',
        'Seeing <code>75</code>, the agent retries as allowed for a transient error. Without a request key, the API executes the publish twice, creating 1 duplicate article and burning 140 ms on the extra round trip.',
      ],
      changes: ['~ Dropped response causes exit 75', '+ Agent retries on EX_TEMPFAIL', '~ Accidental ops 0 → 1', '~ Agent retries 0 → 1', '~ Pipe latency 24 → 140 ms'],
      metrics: { parseErr: 0, badOps: { v: 1, tone: 'bad' }, retries: { v: 1, tone: 'bad' }, pipeMs: { v: 140, tone: 'bad' } },
      scene: scene(
        {
          operator: operator({ state: 'dim' }),
          agent: agent({ tags: [tag('retries exit 75', 'amber')] }),
          auth: auth(),
          cli: cli(),
          out: pipeOut({ state: 'dim' }),
          errOut: errOut({ tags: [tag('timeout exit 75', 'amber')] }),
          api: api({ state: 'hot', tags: [tag('2x created!', 'red')] }),
          info: panel(345, 415, 'Non-idempotent retry', [
            '  try 1: saved a14, reply lost',
            '! pressctl exits 75 (EX_TEMPFAIL)',
            '! try 2: saved a15 (duplicate!)',
            '# 1 accidental duplicate, 140 ms',
          ]),
        },
        {
          opCmd: opCmd({ style: 'off' }),
          agCmd: agCmd({ label: 'retry publish', tone: 'amber' }),
          cfgLink: cfgLink(),
          toOut: toOut({ style: 'off' }),
          toErr: toErr({ label: 'timeout', tone: 'amber' }),
          toApi: toApi({ label: 'POST x2', tone: 'red' }),
        },
        [
          { path: ['agCmd', 'toApi'], kind: 'dup', rate: 1.2 },
          { path: ['toErr'], kind: 'diag', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Idempotency',
      chapter: 'solution',
      title: 'Idempotency keys make retries safe',
      body: [
        '<code>pressctl</code> adds <span class="term">idempotency</span>: the property that repeating an operation with the same key leaves the target in the exact same state without creating duplicates.',
        'Passing <code>--idempotency-key k-84f</code> lets the API recognize the retried publish after exit <code>75</code> and return the original <code>a14</code> record with exit <code>0</code>. Accidental ops and retries drop back to 0, and steady-state latency returns to 24 ms.',
      ],
      callout: { kind: 'insight', text: 'Trade-off: dual plain/JSON formatting and server key storage add modest code, repaid by zero fragile screen scraping or duplicate writes.' },
      changes: ['+ --idempotency-key deduplicates writes', '~ Accidental ops 1 → 0', '~ Agent retries 1 → 0', '~ Pipe latency 140 → 24 ms'],
      metrics: { parseErr: 0, badOps: 0, retries: 0, pipeMs: 24 },
      scene: finalScene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Designing a CLI for humans and agents',
      body: [
        `<ul class="takeaways">
          <li><b>Keep streams clean:</b> check <code>isatty(1)</code> and non-empty <code>NO_COLOR</code>, emit pure data on <code>stdout</code>, and route progress and traces to <code>stderr</code>.</li>
          <li><b>Serve both callers:</b> default to readable tables on a TTY and offer <code>--json</code> or streaming <code>NDJSON</code> for pipelines and agents.</li>
          <li><b>Signal clearly:</b> use clear exit codes (<code>0</code> ok, <code>1</code> failure, <code>2</code>/<code>64</code> usage, <code>75</code> transient retry) so agent loops know when to retry.</li>
          <li><b>Layer config safely:</b> resolve the 5-layer <code>XDG_CONFIG_HOME</code> stack and keep secrets in <code>0600</code> <code>.netrc</code> or env vars, never <code>argv</code>.</li>
          <li><b>Guard mutations:</b> enforce POSIX <code>--</code> before paths, preview writes with <code>--dry-run</code>, and require idempotency keys for safe retries.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>When Not to Follow the Unix Way</b>. Where byte streams, process spawns, and coarse UID permissions break down.' },
      metrics: { parseErr: 0, badOps: 0, retries: 0, pipeMs: 24 },
      scene: finalScene,
    },
  ],
};
