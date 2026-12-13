import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// Pressroom shared-world cast: Operator (CLI caller), startup config stack
// (/etc/pressroomrc -> system env -> dotfile -> user env), .netrc gatekeeper,
// ps/local inspector, pressctl engine, and Publish API target.
const op = (x = 135, y = 200, o = {}) => box(x, y, 'Operator', { icon: 'user', tone: 'slate', sub: 'CLI caller', ...o });
const pressctl = (x = 475, y = 205, o = {}) => box(x, y, 'pressctl', { icon: 'gear', tone: 'teal', sub: '2 flags · 4 states', ...o });
const api = (x = 710, y = 205, o = {}) => box(x, y, 'Publish API', { icon: 'service', tone: 'orange', sub: 'pressroom.dev', ...o });

const stackZone = (o = {}) => zone(135, 175, 220, 290, 'Startup stack (1 → 4)', { tone: 'blue', ...o });
const etcRc = (y = 85, o = {}) => box(135, y, '/etc/pressroomrc', { icon: 'file', tone: 'blue', sub: '1. site defaults', h: 42, ...o });
const sysEnv = (y = 152, o = {}) => box(135, y, 'System env', { icon: 'split', tone: 'blue', sub: '2. /etc/environment', h: 42, ...o });
const dotfile = (y = 219, o = {}) => box(135, y, '~/.config/pressroom', { icon: 'file', tone: 'blue', sub: '3. user dotfile / XDG', h: 42, ...o });
const userEnv = (y = 286, o = {}) => box(135, y, 'User env', { icon: 'split', tone: 'blue', sub: '4. shell session', h: 42, ...o });

const psSpy = (o = {}) => box(475, 62, 'ps aux', { icon: 'search', tone: 'pink', sub: 'any local user', ...o });
const netrc = (o = {}) => box(475, 62, '~/.netrc', { icon: 'lock', tone: 'amber', sub: 'mode 0600 · auth', ...o });

const cleanFinalScene = scene(
  {
    stackZone: stackZone(),
    etcRc: etcRc(),
    sysEnv: sysEnv(),
    dotfile: dotfile(),
    userEnv: userEnv(286, { sub: '4. standard env vars' }),
    op: op(135, 390, { sub: '5. -v -- -draft.md' }),
    netrc: netrc({ tags: [tag('0600 verified', 'green')] }),
    pressctl: pressctl(475, 205, { sub: '3 flags · 8 states', tags: [tag('-- safe', 'green')] }),
    api: api(),
    info: panel(585, 395, 'POSIX getopt & -a–-z rules', [
      '> -v / -q     verbose / quiet',
      '> -n / -o     dry-run / output',
      '> -           read stdin / stdout',
      '> --          end of options',
      '# safe for file named -draft.md',
    ], { w: 340 }),
  },
  {
    s12: link('etcRc', 'sysEnv', { fromSide: 'b', toSide: 't' }),
    s23: link('sysEnv', 'dotfile', { fromSide: 'b', toSide: 't' }),
    s34: link('dotfile', 'userEnv', { fromSide: 'b', toSide: 't' }),
    toCtrl: link('userEnv', 'pressctl', { label: 'layers 1–4', fromSide: 'r', toSide: 'l', toShift: -10, mid: 0.3, labelAt: 0.72 }),
    opCtrl: link('op', 'pressctl', { label: '5. overrides', fromSide: 'r', toSide: 'l', toShift: 14, mid: 0.52, labelAt: 0.22 }),
    authCtrl: link('netrc', 'pressctl', { label: 'token', fromSide: 'b', toSide: 't', labelAt: 0.68 }),
    outApi: link('pressctl', 'api', { label: 'publish' }),
  },
  [
    { path: ['toCtrl', 'outApi'], kind: 'line', rate: 0.7 },
    { path: ['opCtrl', 'outApi'], kind: 'cmd', rate: 0.9 },
    { path: ['authCtrl'], kind: 'cmd', rate: 0.5 },
  ],
);

export default {
  id: 'config-precedence',
  title: 'The Configuration Precedence Stack',
  summary: 'How Unix layers system defaults, environment variables, dotfiles, and CLI flags without leaking secrets.',
  minutes: 10,
  level: 'beginner',
  metrics: [
    { key: 'states', label: 'Test states', better: 'lower' },
    { key: 'leaks', label: 'Secret leaks', better: 'lower' },
    { key: 'layer', label: 'Active layer' },
    { key: 'surprises', label: 'Config surprises', better: 'lower' },
  ],
  legend: ['cmd', 'line', 'diag', 'fail'],
  goals: [
    { text: 'Why redundant boolean flags explode the test matrix', step: 2 },
    { text: 'How the 5-layer startup precedence stack resolves settings', step: 5 },
    { text: 'Why secrets belong in 0600 files like .netrc, never argv', step: 7 },
    { text: 'Which standard environment variables tools should honor', step: 8 },
    { text: 'Why standard -a–-z flags, --, and - prevent surprises', step: 9 },
  ],
  quiz: [
    {
      q: 'Pressroom adds 10 independent boolean options to please every team. Why does Steve Johnson warn against this in TAOUP?',
      options: [
        'Shell scripts cannot parse more than 8 single-letter flags reliably',
        '10 booleans create 1,024 combinations, leaving interactions untested',
        'Each boolean flag forces an extra kernel open(2) call at startup',
      ],
      answer: 1,
      why: 'Every independent boolean doubles the configuration matrix (2^10 = 1,024 states). Most combinations never run in tests, so bugs hide between interacting flags.',
    },
    {
      q: 'A script runs `PRESS_TARGET=staging pressctl --target prod` on a correctly layered Unix tool. Which target wins?',
      options: [
        'staging, because user environment variables override command-line flags',
        'Both fail with a conflict error until PRESS_TARGET is unset',
        'prod, because command-line flags sit at layer 5 and override earlier layers',
      ],
      answer: 2,
      why: 'In the 5-layer Unix precedence stack, settings move from broadest to narrowest: /etc files, system env, user dotfile, user env, and CLI flags last.',
    },
    {
      q: 'Why should `pressctl` refuse to read an API token from `~/.netrc` when its file mode is `0644`?',
      options: [
        'Mode 0644 lets other local users read the file directly',
        'Mode 0644 marks the file executable so the shell tries to run it',
        'POSIX open(2) blocks reading dotfiles unless group bits are set',
      ],
      answer: 0,
      why: 'Mode 0644 lets group and other users read the file. Careful clients (BSD <code>ftp</code>, Python’s <code>netrc</code> module) refuse a password-bearing <code>.netrc</code> unless group and other bits are clear. <code>curl</code> does not check, which is why <code>pressctl</code> must.',
    },
    {
      q: 'An author creates a file literally named `-draft.md`. How does an operator pass it safely to `pressctl`?',
      options: [
        'Pass `-` alone, which tells getopt to read the next filename verbatim',
        'Place `--` before `-draft.md` so getopt stops parsing flags',
        'Export `LC_ALL=C` so hyphens sort after alphabetic option names',
      ],
      answer: 1,
      why: 'The `--` end-of-options sentinel tells `getopt` that every remaining argument is an operand, not a flag. A bare `-` means stdin or stdout instead.',
    },
  ],
  steps: [
    {
      short: 'Defaults',
      chapter: 'setup',
      title: 'Pressroom starts with sensible defaults',
      body: [
        'Pressroom ships <code>pressctl</code> to publish validated articles to the site API. With smart defaults and 2 boolean flags (<code>-q</code> quiet, <code>-n</code> dry-run), tests cover all 4 combinations (2 × 2 = 4).',
        'At this stage, there are 0 secret leaks, the active layer is Defaults, and configuration surprises stay at 0.',
      ],
      metrics: { states: 4, leaks: 0, layer: 'Defaults', surprises: 0 },
      scene: scene(
        {
          op: op(120, 190),
          pressctl: pressctl(415, 190),
          api: api(700, 190),
          info: panel(415, 385, 'Built-in defaults', [
            '+ quiet = false, dry_run = false',
            '+ 2 boolean flags → 4 test states',
            '# zero config files needed yet',
          ], { w: 330 }),
        },
        {
          opCtrl: link('op', 'pressctl', { label: 'pressctl -n' }),
          outApi: link('pressctl', 'api', { label: 'publish' }),
        },
        [
          { path: ['opCtrl'], kind: 'cmd', rate: 0.8 },
          { path: ['outApi'], kind: 'line', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Knob bloat',
      chapter: 'problem',
      title: 'Twelve boolean flags explode the test matrix',
      body: [
        'Instead of fixing edge cases, engineers keep adding flags: <code>--fast-mode</code>, <code>--no-wrap</code>, <code>--skip-cache</code>, until <code>pressctl</code> carries 12 boolean options.',
        'In TAOUP Ch. 10 (p. 267), Steve Johnson warns that 10 independent options create 1,024 combinations. Twelve flags produce 4,096 states (4 × 1,024 = 4,096), leaving most untested and driving config surprises to 3.',
      ],
      callout: { kind: 'warn', text: 'Every boolean flag doubles your test matrix. Before adding a knob, ask whether the program should simply make one smart choice.' },
      changes: ['~ pressctl grows 12 boolean flags', '~ Test states 4 → 4,096', '~ Active layer Defaults → CLI flags', '~ Config surprises 0 → 3'],
      metrics: { states: { v: 4096, tone: 'bad' }, leaks: 0, layer: 'CLI flags', surprises: { v: 3, tone: 'bad' } },
      scene: scene(
        {
          op: op(120, 190, { sub: '12 flags passed' }),
          pressctl: pressctl(415, 190, { state: 'hot', load: 0.92, sub: '12 flags · 4,096 states', tags: [tag('4,096 states', 'red')] }),
          api: api(700, 190, { sub: 'broken edge case' }),
          info: panel(415, 385, 'Flag explosion (12 booleans)', [
            '! 10 flags = 1,024 combinations',
            '! 12 flags = 4,096 states (untested)',
            '# Rule of Simplicity violated',
          ], { w: 340 }),
        },
        {
          opCtrl: link('op', 'pressctl', { label: '12 flags' }),
          outApi: link('pressctl', 'api', { label: 'misconfigured', tone: 'red' }),
        },
        [
          { path: ['opCtrl'], kind: 'cmd', rate: 1.1 },
          { path: ['outApi'], kind: 'diag', rate: 1.1 },
        ],
      ),
    },
    {
      short: 'Hidden env',
      chapter: 'problem',
      title: 'Hidden environment variables override explicit flags',
      body: [
        'To save typing, <code>pressctl</code> adds two external sources. First, a <span class="term">run-control file</span>, a startup configuration file read automatically at launch (<code>/etc/pressroomrc</code>), sets site-wide defaults. Second, an <span class="term">environment variable</span>, a named string inherited by a process from its shell (<code>PRESS_TARGET</code>), sets a session target.',
        'Bug: <code>pressctl</code> evaluates <code>PRESS_TARGET=staging</code> after CLI flags, so <code>--target prod</code> silently ships to staging and surprises jump to 6.',
      ],
      callout: { kind: 'warn', text: 'Letting a lingering shell environment variable beat an explicit command-line flag violates the Rule of Least Surprise.' },
      changes: ['+ /etc/pressroomrc', '+ User env (PRESS_TARGET)', '~ Publish API hits wrong target', '~ Active layer CLI flags → Env (bug)', '~ Config surprises 3 → 6'],
      metrics: { states: { v: 4096, tone: 'bad' }, leaks: 0, layer: 'Env (bug)', surprises: { v: 6, tone: 'bad' } },
      scene: scene(
        {
          etcRc: etcRc(95, { sub: 'target = prod' }),
          userEnv: userEnv(195, { sub: 'PRESS_TARGET=staging', tone: 'amber' }),
          op: op(135, 315, { sub: '--target prod' }),
          pressctl: pressctl(455, 195, { state: 'hot', sub: 'bad merge order', tags: [tag('env wins!', 'red')] }),
          api: api(705, 195, { state: 'down', sub: 'hit staging!', tags: [tag('wrong target', 'red')] }),
          info: panel(490, 395, 'Broken precedence order', [
            '  1. /etc/pressroomrc → prod',
            '  2. CLI --target     → prod',
            '! 3. PRESS_TARGET     → staging',
          ], { w: 330 }),
        },
        {
          rcCtrl: link('etcRc', 'pressctl', { label: 'prod', fromSide: 'r', toSide: 'l', toShift: -12, labelAt: 0.25 }),
          envCtrl: link('userEnv', 'pressctl', { label: 'staging', tone: 'red', fromSide: 'r', toSide: 'l' }),
          opCtrl: link('op', 'pressctl', { label: '--target prod', fromSide: 'r', toSide: 'l', toShift: 12, labelAt: 0.22 }),
          outApi: link('pressctl', 'api', { style: 'fail' }),
        },
        [
          { path: ['rcCtrl'], kind: 'line', rate: 0.5 },
          { path: ['opCtrl'], kind: 'cmd', rate: 0.7 },
          { path: ['envCtrl'], kind: 'diag', rate: 1.1 },
          { path: ['outApi'], kind: 'fail', rate: 1 },
        ],
      ),
    },
    {
      short: 'argv leak',
      chapter: 'problem',
      title: 'Passing API tokens on the command line leaks secrets',
      body: [
        'Distrusting the config files, an operator passes the deploy key straight on the command line: <code>pressctl --token sk_live_94f2</code>.',
        'Command-line arguments are public: any local user can read them with <code>ps</code> (Linux exposes them in <code>/proc/&lt;pid&gt;/cmdline</code>). Reading the secret from <code>argv</code> creates 1 secret leak and pushes surprises to 7.',
      ],
      callout: { kind: 'warn', text: 'Never pass passwords or API tokens in CLI flags: every local user can inspect <code>argv</code> via <code>ps</code>.' },
      changes: ['+ ps aux process inspector', '~ CLI --token exposed in argv', '~ Secret leaks 0 → 1', '~ Active layer Env (bug) → CLI flags', '~ Config surprises 6 → 7'],
      metrics: { states: { v: 4096, tone: 'bad' }, leaks: { v: 1, tone: 'bad' }, layer: 'CLI flags', surprises: { v: 7, tone: 'bad' } },
      scene: scene(
        {
          etcRc: etcRc(95, { sub: 'target = prod' }),
          userEnv: userEnv(195, { sub: 'PRESS_TARGET=staging' }),
          op: op(135, 315, { sub: '--token sk_live_94f2' }),
          psSpy: psSpy({ tags: [tag('reads argv!', 'red')] }),
          pressctl: pressctl(475, 205, { state: 'hot', sub: 'token in argv', tags: [tag('secret leaked', 'red')] }),
          api: api(710, 205, { sub: 'authenticated' }),
          info: panel(540, 395, 'Process table (ps aux)', [
            '! UID  PID CMD',
            '! ci  4182 pressctl --token sk_live...',
            '# argv is visible to local users',
          ], { w: 360 }),
        },
        {
          rcCtrl: link('etcRc', 'pressctl', { fromSide: 'r', toSide: 'l', toShift: -12 }),
          envCtrl: link('userEnv', 'pressctl', { fromSide: 'r', toSide: 'l' }),
          opCtrl: link('op', 'pressctl', { label: '--token', tone: 'red', fromSide: 'r', toSide: 'l', toShift: 12, labelAt: 0.25 }),
          spyLink: link('pressctl', 'psSpy', { label: 'argv', tone: 'red', fromSide: 't', toSide: 'b', labelAt: 0.32 }),
          outApi: link('pressctl', 'api', { label: 'publish' }),
        },
        [
          { path: ['opCtrl'], kind: 'cmd', rate: 0.9 },
          { path: ['spyLink'], kind: 'diag', rate: 1.2 },
          { path: ['outApi'], kind: 'line', rate: 0.7 },
        ],
      ),
    },
    {
      short: '5-layer stack',
      chapter: 'solution',
      title: 'Enforce Unix’s five-layer startup precedence stack',
      body: [
        'Pressroom prunes redundant flags down to 3 orthogonal booleans (2 × 4 = 8 test states), drops <code>--token</code> from <code>argv</code>, and adopts TAOUP Ch. 10’s 5 configuration layers (pp. 267–268).',
        'A <span class="term">dotfile</span> is a hidden per-user config file whose name starts with a dot (or sits in <code>$XDG_CONFIG_HOME</code>). Layers load in order: <code>/etc/pressroomrc</code> → system env → dotfile → user env → CLI flags. Surprises drop to 0.',
      ],
      callout: { kind: 'insight', text: 'Each layer overrides the one before it. Explicit CLI flags at layer 5 always win, so one-off runs never require editing files.' },
      changes: ['+ Startup stack (1 → 4) with System env and ~/.config/pressroom', '− ps aux', '~ Test states 4,096 → 8', '~ Secret leaks 1 → 0', '~ Active layer CLI flags → 5: CLI flags', '~ Config surprises 7 → 0'],
      metrics: { states: 8, leaks: 0, layer: '5: CLI flags', surprises: 0 },
      scene: scene(
        {
          stackZone: stackZone(),
          etcRc: etcRc(),
          sysEnv: sysEnv(),
          dotfile: dotfile(),
          userEnv: userEnv(),
          op: op(135, 390, { sub: '5. --target prod' }),
          pressctl: pressctl(475, 205, { sub: '3 flags · 8 states', tags: [tag('CLI wins', 'green')] }),
          api: api(),
          info: panel(585, 395, '5-layer precedence (1 → 5)', [
            '  1. /etc/pressroomrc    site',
            '  2. System environment  host',
            '  3. Dotfile / XDG       user',
            '  4. User environment    shell',
            '> 5. CLI flags           command',
          ], { w: 340 }),
        },
        {
          s12: link('etcRc', 'sysEnv', { fromSide: 'b', toSide: 't' }),
          s23: link('sysEnv', 'dotfile', { fromSide: 'b', toSide: 't' }),
          s34: link('dotfile', 'userEnv', { fromSide: 'b', toSide: 't' }),
          toCtrl: link('userEnv', 'pressctl', { label: 'layers 1–4', fromSide: 'r', toSide: 'l', toShift: -10, mid: 0.3, labelAt: 0.72 }),
          opCtrl: link('op', 'pressctl', { label: '5. overrides', fromSide: 'r', toSide: 'l', toShift: 14, mid: 0.52, labelAt: 0.22 }),
          outApi: link('pressctl', 'api', { label: 'publish' }),
        },
        [
          { path: ['toCtrl', 'outApi'], kind: 'line', rate: 0.7 },
          { path: ['opCtrl', 'outApi'], kind: 'cmd', rate: 0.9 },
        ],
      ),
    },
    {
      short: '0644 leak',
      chapter: 'problem',
      title: 'Shared dotfiles and env still expose tokens',
      body: [
        'With <code>--token</code> gone from <code>argv</code>, an operator pastes the API key into their personal dotfile <code>~/.pressroomrc</code>. Unfortunately, their default <code>umask</code> created the file with mode <code>0644</code> (readable by every local user).',
        'Meanwhile, environment variables pass down to child tools and crash dumps. A local reader inspects <code>~/.pressroomrc</code>, bringing secret leaks back to 1 and config surprises to 2.',
      ],
      callout: { kind: 'warn', text: 'Global <code>/etc</code> files are meant to be world-readable, and ordinary dotfiles often default to <code>0644</code>. Secrets need strict owner-only checks.' },
      changes: ['+ Local reader inspects ~/.pressroomrc', '~ ~/.pressroomrc mode 0644 exposes token', '~ Secret leaks 0 → 1', '~ Active layer 5: CLI flags → 3: User dotfile', '~ Config surprises 0 → 2'],
      metrics: { states: 8, leaks: { v: 1, tone: 'bad' }, layer: '3: User dotfile', surprises: { v: 2, tone: 'bad' } },
      scene: scene(
        {
          stackZone: stackZone(),
          etcRc: etcRc(),
          sysEnv: sysEnv(),
          dotfile: dotfile(219, { label: '~/.pressroomrc', state: 'hot', sub: '3. user dotfile (0644)' }),
          userEnv: userEnv(),
          op: op(135, 390, { sub: '5. pressctl publish' }),
          psSpy: psSpy({ label: 'Local reader', sub: 'cat ~/.pressroomrc', tags: [tag('0644 leak!', 'red')] }),
          pressctl: pressctl(475, 205, { sub: '3 flags · 8 states' }),
          api: api(),
          info: panel(585, 395, 'Permission gap on 0644 file', [
            '! -rw-r--r-- (0644) ~/.pressroomrc',
            '! group & world can read token',
            '# env vars also leak to children',
          ], { w: 340 }),
        },
        {
          s12: link('etcRc', 'sysEnv', { fromSide: 'b', toSide: 't' }),
          s23: link('sysEnv', 'dotfile', { fromSide: 'b', toSide: 't' }),
          s34: link('dotfile', 'userEnv', { fromSide: 'b', toSide: 't' }),
          leakLink: link('dotfile', 'psSpy', { label: '0644 read', tone: 'red', fromSide: 'r', toSide: 'l', mid: 0.52, labelAt: 0.72 }),
          toCtrl: link('userEnv', 'pressctl', { label: 'layers 1–4', fromSide: 'r', toSide: 'l', toShift: -10, mid: 0.3, labelAt: 0.72 }),
          opCtrl: link('op', 'pressctl', { label: '5. overrides', fromSide: 'r', toSide: 'l', toShift: 14, mid: 0.52, labelAt: 0.22 }),
          outApi: link('pressctl', 'api', { label: 'publish' }),
        },
        [
          { path: ['leakLink'], kind: 'diag', rate: 1.1 },
          { path: ['toCtrl', 'outApi'], kind: 'line', rate: 0.7 },
          { path: ['opCtrl', 'outApi'], kind: 'cmd', rate: 0.9 },
        ],
      ),
    },
    {
      short: '.netrc 0600',
      chapter: 'solution',
      title: 'Lock credentials in a 0600 .netrc file',
      body: [
        'Pressroom separates non-secret preferences from authentication, adopting TAOUP Ch. 10’s <code>.netrc</code> convention (pp. 270–272; read by <code>ftp</code> and <code>fetchmail</code>).',
        'As Pressroom’s own policy, <code>pressctl</code> checks <code>~/.netrc</code> permissions and refuses credentials unless the mode is <code>0600</code> (owner read/write only). Secret leaks return to 0 and surprises drop to 0.',
      ],
      callout: { kind: 'tip', text: 'Careful tools like BSD <code>ftp</code>, Python’s <code>netrc</code> module, and <code>ssh</code> reject secret files readable by group or other users so accidental <code>0644</code> permissions fail safely.' },
      changes: ['+ ~/.netrc (mode 0600)', '− Local reader blocked', '~ Secret leaks 1 → 0', '~ Active layer 3: User dotfile → Auth: .netrc', '~ Config surprises 2 → 0'],
      metrics: { states: 8, leaks: 0, layer: 'Auth: .netrc', surprises: 0 },
      scene: scene(
        {
          stackZone: stackZone(),
          etcRc: etcRc(),
          sysEnv: sysEnv(),
          dotfile: dotfile(),
          userEnv: userEnv(),
          op: op(135, 390, { sub: '5. pressctl publish' }),
          netrc: netrc({ tags: [tag('0600 verified', 'green')] }),
          pressctl: pressctl(475, 205, { sub: '3 flags · 8 states' }),
          api: api(),
          info: panel(585, 395, '~/.netrc credential guard', [
            '+ -rw------- (0600) ~/.netrc',
            '+ machine pressroom.dev',
            '+ login builder password ••••••',
            '! refuse if group/world bit set',
          ], { w: 340 }),
        },
        {
          s12: link('etcRc', 'sysEnv', { fromSide: 'b', toSide: 't' }),
          s23: link('sysEnv', 'dotfile', { fromSide: 'b', toSide: 't' }),
          s34: link('dotfile', 'userEnv', { fromSide: 'b', toSide: 't' }),
          toCtrl: link('userEnv', 'pressctl', { label: 'layers 1–4', fromSide: 'r', toSide: 'l', toShift: -10, mid: 0.3, labelAt: 0.72 }),
          opCtrl: link('op', 'pressctl', { label: '5. overrides', fromSide: 'r', toSide: 'l', toShift: 14, mid: 0.52, labelAt: 0.22 }),
          authCtrl: link('netrc', 'pressctl', { label: 'token', fromSide: 'b', toSide: 't', labelAt: 0.68 }),
          outApi: link('pressctl', 'api', { label: 'publish' }),
        },
        [
          { path: ['toCtrl', 'outApi'], kind: 'line', rate: 0.7 },
          { path: ['opCtrl', 'outApi'], kind: 'cmd', rate: 0.9 },
          { path: ['authCtrl'], kind: 'cmd', rate: 0.5 },
        ],
      ),
    },
    {
      short: 'Standard env',
      chapter: 'technique',
      title: 'Honor standard Unix environment variables',
      body: [
        'Instead of inventing custom variables for everything, Unix tools honor shared conventions (TAOUP Ch. 10, pp. 272–275). At Layer 4, <code>pressctl</code> checks <code>VISUAL</code> before <code>EDITOR</code> for edits, plus <code>PAGER</code> for previews. From the system layer, it already trusts <code>HOME</code> and <code>TERM</code>.',
        'It also respects POSIX variables <code>TMPDIR</code> and <code>LC_ALL</code>, plus modern conventions <code>XDG_CONFIG_HOME</code> for config roots and <code>NO_COLOR</code> to turn off ANSI color.',
      ],
      callout: { kind: 'insight', text: 'Reusing standard environment variables lets users configure dozens of tools once in their shell profile.' },
      changes: ['~ User env honors standard POSIX & XDG keys', '~ Active layer Auth: .netrc → 4: User env'],
      metrics: { states: 8, leaks: 0, layer: '4: User env', surprises: 0 },
      scene: scene(
        {
          stackZone: stackZone(),
          etcRc: etcRc(),
          sysEnv: sysEnv(),
          dotfile: dotfile(),
          userEnv: userEnv(286, { sub: '4. standard env vars' }),
          op: op(135, 390, { sub: '5. pressctl publish' }),
          netrc: netrc({ tags: [tag('0600 verified', 'green')] }),
          pressctl: pressctl(475, 205, { sub: '3 flags · 8 states' }),
          api: api(),
          info: panel(585, 395, 'Standard Unix env vars', [
            '> VISUAL / EDITOR  text editor',
            '> PAGER / TMPDIR   pager & tmp',
            '> TERM / LC_ALL    tty & locale',
            '> XDG_CONFIG_HOME  config root',
            '> NO_COLOR         no ANSI color',
          ], { w: 340 }),
        },
        {
          s12: link('etcRc', 'sysEnv', { fromSide: 'b', toSide: 't' }),
          s23: link('sysEnv', 'dotfile', { fromSide: 'b', toSide: 't' }),
          s34: link('dotfile', 'userEnv', { fromSide: 'b', toSide: 't' }),
          toCtrl: link('userEnv', 'pressctl', { label: 'layers 1–4', fromSide: 'r', toSide: 'l', toShift: -10, mid: 0.3, labelAt: 0.72 }),
          opCtrl: link('op', 'pressctl', { label: '5. overrides', fromSide: 'r', toSide: 'l', toShift: 14, mid: 0.52, labelAt: 0.22 }),
          authCtrl: link('netrc', 'pressctl', { label: 'token', fromSide: 'b', toSide: 't', labelAt: 0.68 }),
          outApi: link('pressctl', 'api', { label: 'publish' }),
        },
        [
          { path: ['toCtrl', 'outApi'], kind: 'line', rate: 0.8 },
          { path: ['opCtrl', 'outApi'], kind: 'cmd', rate: 0.8 },
          { path: ['authCtrl'], kind: 'cmd', rate: 0.5 },
        ],
      ),
    },
    {
      short: 'CLI & --',
      chapter: 'technique',
      title: 'Follow -a–-z conventions, --, and - for stdin',
      body: [
        'At Layer 5, <code>pressctl</code> uses <code>getopt</code> with TAOUP’s <code>-a</code> to <code>-z</code> conventions (pp. 277–283): <code>-v</code> verbose, <code>-q</code> quiet, <code>-n</code> dry-run, and <code>-o</code> output. A bare <code>-</code> reads from <code>stdin</code> or writes to <code>stdout</code>.',
        'To pass filenames starting with a hyphen like <code>-draft.md</code>, use <code>--</code>, the <span class="term">end-of-options sentinel</span>. This double-dash argument tells <code>getopt</code> that remaining arguments are literal operands, never flags.',
      ],
      callout: { kind: 'warn', text: 'Layered config trades explicitness for convenience: two hosts can act differently on the same command unless <code>-v</code> prints which layer won.' },
      changes: ['~ Operator passes -v -- -draft.md', '~ pressctl adds -- safe getopt parsing', '~ Active layer 4: User env → 5: CLI flags'],
      metrics: { states: 8, leaks: 0, layer: '5: CLI flags', surprises: 0 },
      scene: cleanFinalScene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Five layers, no leaks, zero surprises',
      body: [
        `<ul class="takeaways">
          <li>Keep options minimal and orthogonal: 10 booleans create 1,024 combinations (and 12 reach 4,096).</li>
          <li>Resolve the 5-layer stack from broadest to narrowest: <code>/etc</code> run-control file → system env → user dotfile (<code>XDG_CONFIG_HOME</code>) → user env → CLI flags.</li>
          <li>Never put secrets in <code>argv</code> (visible via <code>ps</code>) or world-readable files: verify mode <code>0600</code> on files like <code>~/.netrc</code>.</li>
          <li>Honor standard Unix environment variables (<code>HOME</code>, <code>TERM</code>, <code>VISUAL</code>/<code>EDITOR</code>, <code>PAGER</code>, <code>TMPDIR</code>, <code>LC_ALL</code>, <code>XDG_CONFIG_HOME</code>, <code>NO_COLOR</code>).</li>
          <li>Use standard <code>-a</code>–<code>-z</code> flags, <code>-</code> for <code>stdin</code>/<code>stdout</code>, and the <code>--</code> end-of-options sentinel before arbitrary filenames.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Unix Interface Design Patterns</b>. Matching each workflow to filters, cantrips, TUIs, or separated frontends.' },
      metrics: { states: 8, leaks: 0, layer: '5: CLI flags', surprises: 0 },
      scene: cleanFinalScene,
    },
  ],
};
