import { box, log, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// The Pressroom cast: four collaborating processes inside Host A (plus Host B for TCP).
const hostA = (o = {}) => zone(400, 195, 740, 330, 'Host A (local kernel)', { tone: 'slate', ...o });
const hostASplit = (o = {}) => zone(290, 195, 550, 330, 'Host A (local kernel)', { tone: 'slate', ...o });
const hostB = (o = {}) => zone(695, 195, 170, 330, 'Host B (10.0.1.8)', { tone: 'violet', ...o });

const ctl = (o = {}) => box(125, 130, 'press-ctl', { icon: 'split', tone: 'blue', sub: 'dispatcher', ...o });
const lint = (o = {}) => box(125, 265, 'press-lint', { icon: 'filter', tone: 'green', sub: 'validator', ...o });
const render = (o = {}) => box(665, 130, 'press-render', { icon: 'gear', tone: 'teal', sub: 'render daemon', ...o });
const pub = (o = {}) => box(665, 265, 'press-pub', { icon: 'service', tone: 'orange', sub: 'publish peer', ...o });

// Split-host coordinates when Host B appears on the right.
const ctlSplit = (o = {}) => box(95, 130, 'press-ctl', { icon: 'split', tone: 'blue', sub: 'dispatcher', ...o });
const lintSplit = (o = {}) => box(95, 265, 'press-lint', { icon: 'filter', tone: 'green', sub: 'validator', ...o });
const sockSplit = (o = {}) => box(295, 245, '/run/press.sock', { icon: 'stream', tone: 'green', sub: 'AF_UNIX · duplex', ...o });
const renderSplit = (o = {}) => box(480, 130, 'press-render', { icon: 'gear', tone: 'teal', sub: 'render daemon', ...o });
const pubRemote = (o = {}) => box(695, 245, 'press-pub', { icon: 'service', tone: 'orange', sub: '10.0.1.8:8080', ...o });

// Middle IPC mechanisms inside single-host Host A.
const jobfile = (o = {}) => box(395, 130, '/tmp/job.txt', { icon: 'file', tone: 'blue', sub: 'tempfile batch', ...o });
const lockf = (o = {}) => box(395, 265, '/tmp/job.lock', { icon: 'lock', tone: 'red', sub: 'stale lockfile', ...o });
const pipeBuf = (to, o = {}) => log(395, 200, 'pipe ring', {
  slots: 6,
  to,
  offsets: false,
  labelAt: 'top',
  tone: 'green',
  sub: '64 KiB · one-way',
  ...o,
});
const sock = (o = {}) => box(395, 198, '/run/press.sock', { icon: 'stream', tone: 'green', sub: 'AF_UNIX · duplex', ...o });
const shm = (to, o = {}) => log(395, 200, 'shared pages', {
  slots: 6,
  to,
  offsets: false,
  labelAt: 'top',
  tone: 'teal',
  sub: 'mmap(2) · 0 copies',
  ...o,
});

const recapScene = scene(
  {
    hostA: hostASplit(),
    hostB: hostB(),
    ctl: ctlSplit(),
    lint: lintSplit(),
    sock: sockSplit(),
    render: renderSplit(),
    pub: pubRemote(),
    board: panel(400, 430, 'Pressroom IPC map', [
      '+ SIGHUP/SIGTERM: async control',
      '+ AF_UNIX: local duplex + FD pass',
      '+ AF_INET TCP: cross-host text',
      '# mmap(2) shm: only after profiling',
    ]),
  },
  {
    sigReload: link('ctl', 'render', { label: 'SIGHUP', style: 'dashed', tone: 'amber', fromShift: -12, toShift: -12 }),
    c2s: link('ctl', 'sock', { label: 'cmd', fromSide: 'r', fromShift: 12, toSide: 't', labelAt: 0.72 }),
    l2s: link('lint', 'sock', { label: 'line', fromSide: 'r', toSide: 'l' }),
    s2r: link('sock', 'render', { label: 'AF_UNIX', fromSide: 'r', toSide: 'b', labelAt: 0.65 }),
    r2p: link('render', 'pub', { label: 'AF_INET TCP', fromSide: 'r', toSide: 't', labelAt: 0.42 }),
  },
  [
    { path: ['sigReload'], kind: 'sig', rate: 0.4 },
    { path: ['c2s', 's2r'], kind: 'cmd', bounce: true, back: 'ack', rate: 0.9 },
    { path: ['l2s', 's2r'], kind: 'line', rate: 0.9 },
    { path: ['r2p'], kind: 'cmd', bounce: true, back: 'ack', rate: 0.8 },
  ],
);

export default {
  id: 'ipc-spectrum',
  title: 'The IPC Spectrum: Sockets, Signals & Shared Memory',
  summary: 'Pick the right Unix IPC rung: tempfiles, signals, pipes, AF_UNIX/TCP sockets, and mmap shared memory.',
  minutes: 10,
  level: 'intermediate',
  metrics: [
    { key: 'latUs', label: 'Msg latency', unit: 'µs', better: 'lower' },
    { key: 'copies', label: 'Copy ops', better: 'lower' },
    { key: 'isolated', label: 'Crash isolation' },
    { key: 'remote', label: 'Network ready' },
  ],
  legend: ['line', 'cmd', 'sig', 'bin', ['ack', 'reply'], 'fail'],
  goals: [
    { text: 'Why tempfiles and lockfiles suffer from races and stale locks', step: 2 },
    { text: 'Why signals carry no payloads and need sigaction() over old signal()', step: 3 },
    { text: 'How Unix domain sockets match pipes while adding paths and FD passing', step: 5 },
    { text: 'How TCP extends the same socket API across hosts', step: 7 },
    { text: 'Why shared memory weakens crash isolation and needs locks', step: 9 },
  ],
  quiz: [
    {
      q: 'After a crash kills <code>press-lint</code> with <code>SIGKILL</code>, <code>/tmp/job.lock</code> stays on disk and blocks new runs. Why could <code>press-lint</code> not delete it?',
      options: [
        'Kernel locks placed by O_CREAT | O_EXCL survive process crashes',
        'SIGKILL cannot be caught, so cleanup handlers never run',
        'Unlinking /tmp/job.lock fails while press-render watches it',
      ],
      answer: 1,
      why: '<code>SIGKILL</code> (signal 9) terminates a process immediately without running user-space cleanup handlers. Stale locks are a key reason daemons prefer sockets or advisory locks.',
    },
    {
      q: 'Why does Pressroom send <code>SIGHUP</code> to reload config, and why did old System III <code>signal()</code> fail under rapid signals?',
      options: [
        'Signals carry config text, and old signal() dropped bytes on overflow',
        'SIGHUP pauses sockets, and old signal() blocked handlers during I/O',
        'Signals carry no payload, and old signal() reset handlers to SIG_DFL',
      ],
      answer: 2,
      why: 'Standard signals carry only their signal number with no byte payload, and repeated signals can coalesce, so <code>press-render</code> re-reads its config file on <code>SIGHUP</code>. Old System III <code>signal()</code> reset handlers to <code>SIG_DFL</code>, creating a fatal race window fixed by POSIX <code>sigaction()</code>.',
    },
    {
      q: 'Pressroom moves local commands from an anonymous pipe to a Unix domain socket speaking plain text instead of binary RPC. What do both choices gain?',
      options: [
        'Path-based duplex connections, FD passing, and inspectable wire text',
        'Kernel-enforced message framing, zero copies, and automatic versioning',
        'Network reach across Host B, TCP retries, and typed C struct layouts',
      ],
      answer: 0,
      why: 'An <code>AF_UNIX</code> socket gives unrelated processes a named, full-duplex endpoint with filesystem permissions and <code>SCM_RIGHTS</code> FD passing, while plain text keeps schema changes and faults inspectable unlike opaque binary RPC.',
    },
    {
      q: 'Mapping a 40 MiB frame via <code>mmap(2)</code> drops copy count to zero and latency to 1 µs. Which new failure mode appears?',
      options: [
        'The kernel caps mmap(2) regions at the 64 KiB pipe ring capacity',
        'Shared memory automatically wraps packets in TCP headers locally',
        'A stray write or mid-update crash corrupts data for attached peers',
      ],
      answer: 2,
      why: 'Shared memory weakens the isolation boundary between processes. Without explicit locks and barriers, one buggy writer can corrupt shared pages for every attached peer.',
    },
  ],
  steps: [
    {
      short: 'Tempfile',
      chapter: 'setup',
      title: 'Four processes coordinate through a tempfile',
      body: [
        'Pressroom splits work across four isolated processes on Host A: <code>press-ctl</code>, <code>press-lint</code>, <code>press-render</code>, and <code>press-pub</code>.',
        '<span class="term">IPC</span> is inter-process communication: how separate OS processes exchange data or events across isolated address spaces.',
        'At first, <code>press-ctl</code> drops batch jobs in <code>/tmp/job.txt</code>. Files are durable and readable with <code>cat</code>, though this disk handoff takes roughly 4,500 µs and 2 buffer copies (illustrative).',
      ],
      callout: { kind: 'insight', text: 'Simple tempfiles work well for coarse one-shot batches, like handing a draft to <code>EDITOR</code>, because normal Unix file tools inspect them.' },
      metrics: { latUs: 4500, copies: 2, isolated: 'Yes', remote: 'No' },
      scene: scene(
        {
          hostA: hostA(),
          ctl: ctl(),
          lint: lint({ state: 'dim' }),
          jobfile: jobfile(),
          render: render(),
          pub: pub({ state: 'dim' }),
          board: panel(400, 430, 'Rung 1: tempfiles on disk', [
            '+ inspectable with ls and cat',
            '+ survives process restarts',
            '~ slow disk/page-cache round trip',
            '# 2 copies: writer -> kernel -> reader',
          ]),
        },
        {
          c2j: link('ctl', 'jobfile', { label: 'write(2)' }),
          j2r: link('jobfile', 'render', { label: 'read(2)' }),
        },
        [{ path: ['c2j', 'j2r'], kind: 'line', rate: 0.7 }],
      ),
    },
    {
      short: 'Lock race',
      chapter: 'problem',
      title: 'Tempfiles and lockfiles race and go stale',
      body: [
        'Now <code>press-ctl</code> and <code>press-lint</code> both write jobs, so the team guards <code>/tmp/job.txt</code> with a <span class="term">lockfile</span>: a sentinel file marking a resource busy.',
        'A naive check-then-create races when both processes see no lock and overwrite <code>/tmp/job.txt</code> together. Atomic creation needs <code>open(2)</code> with <code>O_CREAT | O_EXCL</code>.',
        'Better, <code>fcntl(2)</code> or <code>flock(2)</code> locks are dropped by the kernel when the holder dies, so they never go stale.',
        'Without them, if <code>press-lint</code> crashes under <code>SIGKILL</code>, <code>/tmp/job.lock</code> stays behind on disk and stalls <code>press-render</code> indefinitely.',
      ],
      callout: { kind: 'warn', text: 'Lockfiles fail on crash cleanup. Even with PIDs written inside, operators or wrappers must detect and clear stale locks safely.' },
      changes: ['+ /tmp/job.lock', '+ Lockfile hazards', '~ press-lint active and racing', '~ Msg latency flagged bad at 4500 µs'],
      metrics: { latUs: { v: 4500, tone: 'bad' }, copies: 2, isolated: 'Yes', remote: 'No' },
      scene: scene(
        {
          hostA: hostA(),
          ctl: ctl(),
          lint: lint({ tags: [tag('SIGKILL crash', 'red')] }),
          jobfile: jobfile({ tone: 'amber', tags: [tag('corrupt overwrite', 'red')] }),
          lockf: lockf({ tags: [tag('stale lock', 'red')] }),
          render: render({ state: 'dim', tags: [tag('blocked', 'red')] }),
          pub: pub({ state: 'dim' }),
          board: panel(400, 430, 'Lockfile hazards', [
            '! check-then-create races writers',
            '! SIGKILL leaves stale lockfile',
            '+ atomic create: O_CREAT | O_EXCL',
            '# better for daemons: sockets/locks',
          ]),
        },
        {
          c2j: link('ctl', 'jobfile', { label: 'race', style: 'fail' }),
          c2l: link('ctl', 'lockf', { label: 'check', style: 'fail', fromSide: 'r', fromShift: 14, toSide: 'l', toShift: -10, mid: 0.45, labelAt: 0.3 }),
          l2lock: link('lint', 'lockf', { label: 'stale', style: 'fail', toShift: 10 }),
          j2r: link('jobfile', 'render', { label: 'stalled', style: 'off' }),
        },
        [
          { path: ['c2j'], kind: 'fail', rate: 0.9 },
          { path: ['c2l'], kind: 'fail', rate: 0.7 },
          { path: ['l2lock'], kind: 'sig', rate: 0.5 },
        ],
      ),
    },
    {
      short: 'Signals',
      chapter: 'technique',
      title: 'Signals deliver async nudges, not payloads',
      body: [
        'For pure control events like “reload config” or “shut down”, files are overkill. <code>press-ctl</code> sends <code>SIGHUP</code> (signal 1) and <code>SIGTERM</code> (signal 15) in about 2 µs with 0 data copies (illustrative).',
        'Standard signals carry only their number, and repeats of the same signal can merge into one delivery. That forces <code>press-render</code> to read configuration changes from disk upon catching <code>SIGHUP</code>.',
        'Beware legacy Unix history: old System III <code>signal()</code> reset handlers to <code>SIG_DFL</code> on fire, so a second signal killed the process. POSIX <code>sigaction()</code> stays armed.',
      ],
      callout: { kind: 'tip', text: 'Reserve <code>SIGKILL</code> (signal 9) for emergencies: it cannot be caught, so the target never flushes buffers or deletes tempfiles.' },
      changes: ['− /tmp/job.txt, /tmp/job.lock, Lockfile hazards', '+ Signal rules & System III trap', '~ press-render active', '~ Msg latency 4500 → 2 µs, Copy ops 2 → 0'],
      metrics: { latUs: 2, copies: 0, isolated: 'Yes', remote: 'No' },
      scene: scene(
        {
          hostA: hostA(),
          ctl: ctl(),
          lint: lint({ sub: 'SIGTERM target' }),
          render: render({ sub: 'sigaction(SIGHUP)' }),
          pub: pub(),
          board: panel(400, 430, 'Signal rules & System III trap', [
            '+ SIGHUP(1): async config reload',
            '+ SIGTERM(15): polite cleanup exit',
            '! old signal(): resets to SIG_DFL',
            '+ POSIX sigaction(): stays armed',
          ]),
        },
        {
          sRender: link('ctl', 'render', { label: 'SIGHUP (1)', tone: 'amber', labelAt: 0.72 }),
          sLint: link('ctl', 'lint', { label: 'SIGTERM (15)', tone: 'amber', fromSide: 'b', toSide: 't', labelAt: 0.75 }),
          sPub: link('ctl', 'pub', { label: 'SIGKILL (9)', style: 'dashed', tone: 'red', fromSide: 'r', fromShift: 14, toSide: 'l', mid: 0.42, labelAt: 0.75 }),
        },
        [
          { path: ['sRender'], kind: 'sig', rate: 0.9 },
          { path: ['sLint'], kind: 'sig', rate: 0.6 },
          { path: ['sPub'], kind: 'sig', rate: 0.4 },
        ],
      ),
    },
    {
      short: 'Pipes limit',
      chapter: 'tradeoff',
      title: 'Anonymous pipes stream well, one way only',
      body: [
        'Signals cannot move article text, so <code>press-ctl</code> spawns <code>press-lint</code> and <code>press-render</code> across a 64 KiB anonymous <code>pipe(2)</code> buffer.',
        'Streaming lines takes roughly 5 µs per message and 2 kernel copies (writer → kernel ring → reader, illustrative), while keeping full crash isolation.',
        'Yet anonymous pipes have two structural limits: data flows strictly one way, and only child processes sharing a common <code>fork(2)</code> ancestor can inherit the FDs.',
      ],
      callout: { kind: 'insight', text: 'An independent daemon like <code>press-pub</code> cannot walk up later and open an anonymous pipe by pathname.' },
      changes: ['− Signal rules & System III trap', '+ pipe ring', '+ Anonymous pipe limits', '~ Msg latency 2 → 5 µs, Copy ops 0 → 2'],
      metrics: { latUs: 5, copies: 2, isolated: 'Yes', remote: 'No' },
      scene: scene(
        {
          hostA: hostA(),
          ctl: ctl({ sub: 'parent fork(2)' }),
          lint: lint(),
          pipeBuf: pipeBuf(3),
          render: render(),
          pub: pub({ tags: [tag('cannot attach', 'amber')] }),
          board: panel(400, 430, 'Anonymous pipe limits', [
            '+ fast 64 KiB stream, 2 copies',
            '! unidirectional: one-way only',
            '! needs shared fork(2) parent',
            '# unrelated daemons need a path',
          ]),
        },
        {
          c2l: link('ctl', 'lint', { label: 'fork + pipe(2)', style: 'dashed', fromSide: 'b', toSide: 't' }),
          l2p: link('lint', 'pipeBuf', { label: 'FD 1 write', fromSide: 'r', toSide: 'l' }),
          p2r: link('pipeBuf', 'render', { label: 'FD 0 read', fromSide: 'r', toSide: 'l' }),
          pubFail: link('pub', 'pipeBuf', { label: 'no path', style: 'fail', fromSide: 'l', toSide: 'b', labelAt: 0.22 }),
        },
        [
          { path: ['l2p', 'p2r'], kind: 'line', rate: 1.2 },
          { path: ['pubFail'], kind: 'fail', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'Unix socket',
      chapter: 'solution',
      title: 'Unix domain sockets add two-way paths and FD passing',
      body: [
        'Pressroom adopts a <span class="term">Unix domain socket</span>: a local bidirectional IPC endpoint created with <code>socket(2)</code> (<code>AF_UNIX</code>) and bound to a path with <code>bind(2)</code>.',
        'Any authorized process can <code>connect(2)</code> to <code>/run/press.sock</code> and hold a full-duplex conversation with <code>press-render</code> and <code>press-pub</code>.',
        'Local messages take about 6 µs (2 copies, illustrative), about as fast as a pipe. What <code>AF_UNIX</code> adds is a path, duplex, and <code>SCM_RIGHTS</code> FD passing.',
      ],
      callout: { kind: 'tip', text: 'For bidirectional local parent-child IPC without a filesystem path, <code>socketpair(2)</code> creates an unnamed full-duplex socket pair directly.' },
      changes: ['− pipe ring, Anonymous pipe limits', '+ /run/press.sock', '+ AF_UNIX socket(2)', '~ press-pub connected locally', '~ Msg latency 5 → 6 µs'],
      metrics: { latUs: 6, copies: 2, isolated: 'Yes', remote: 'No' },
      scene: scene(
        {
          hostA: hostA(),
          ctl: ctl(),
          lint: lint(),
          sock: sock(),
          render: render(),
          pub: pub(),
          board: panel(400, 430, 'AF_UNIX socket(2)', [
            '+ full-duplex + filesystem perms',
            '+ zero TCP headers or checksums',
            '+ passes open FDs (SCM_RIGHTS)',
            '# unrelated processes reconnect',
          ]),
        },
        {
          c2s: link('ctl', 'sock', { label: 'cmd', fromSide: 'r', toSide: 'l', toShift: -8 }),
          l2s: link('lint', 'sock', { label: 'line', fromSide: 'r', toSide: 'l', toShift: 8 }),
          s2r: link('sock', 'render', { label: 'duplex', fromSide: 'r', fromShift: -8, toSide: 'l' }),
          s2p: link('sock', 'pub', { label: 'duplex', fromSide: 'r', fromShift: 8, toSide: 'l' }),
        },
        [
          { path: ['c2s', 's2r'], kind: 'cmd', bounce: true, back: 'ack', rate: 1 },
          { path: ['l2s', 's2p'], kind: 'line', bounce: true, back: 'ack', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Binary RPC',
      chapter: 'problem',
      title: 'Why opaque binary RPC backfires',
      body: [
        'Tempted to hide IPC behind function calls, a developer swaps text commands on <code>/run/press.sock</code> for generated binary RPC stubs.',
        'Tanenbaum and van Renesse’s RPC critique shows the local-call illusion breaking on pointers, parameters, and partial failures.',
        'TAOUP adds that binary RPC hides version skew and resists monitoring. Extra marshalling pushes copies to 3 and latency to 60 µs (illustrative).',
      ],
      callout: { kind: 'warn', text: 'Prefer explicit textual commands over <code>AF_UNIX</code> or TCP sockets: boundaries stay visible, debuggable, and resilient to version skew.' },
      changes: ['− AF_UNIX socket(2)', '+ Tanenbaum / van Renesse critique', '~ /run/press.sock carries binary RPC', '~ Msg latency 6 → 60 µs, Copy ops 2 → 3'],
      metrics: { latUs: { v: 60, tone: 'bad' }, copies: { v: 3, tone: 'bad' }, isolated: 'Yes', remote: 'No' },
      scene: scene(
        {
          hostA: hostA(),
          ctl: ctl(),
          lint: lint(),
          sock: sock({ tone: 'red', sub: 'binary RPC stubs' }),
          render: render({ tags: [tag('struct v2 mismatch', 'red')] }),
          pub: pub({ state: 'dim' }),
          board: panel(400, 430, 'Tanenbaum / van Renesse critique', [
            '! pointers fail across processes',
            '! partial failures break call myth',
            '! binary stubs hide schema drift',
            '+ keep text commands on sockets',
          ]),
        },
        {
          c2s: link('ctl', 'sock', { label: 'stub()', style: 'fail', fromSide: 'r', toSide: 'l', toShift: -8 }),
          l2s: link('lint', 'sock', { label: 'struct', style: 'fail', fromSide: 'r', toSide: 'l', toShift: 8 }),
          s2r: link('sock', 'render', { label: 'v1 != v2', style: 'fail', fromSide: 'r', fromShift: -8, toSide: 'l' }),
          s2p: link('sock', 'pub', { label: 'timeout', style: 'off', fromSide: 'r', fromShift: 8, toSide: 'l' }),
        },
        [
          { path: ['c2s', 's2r'], kind: 'bin', rate: 0.9 },
          { path: ['l2s'], kind: 'fail', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'TCP sockets',
      chapter: 'technique',
      title: 'TCP sockets extend the same API across hosts',
      body: [
        'Pressroom moves <code>press-pub</code> onto a second machine, Host B, to serve public traffic. Back on text commands, <code>press-render</code> switches that leg from <code>AF_UNIX</code> to <code>AF_INET</code> TCP.',
        'Because both address families share <code>socket(2)</code>, <code>read(2)</code>, and <code>write(2)</code>, worker code barely changes while gaining cross-host reach.',
        'Crossing the TCP/IP stack and network adds headers, checksums, ACKs, and wire RTT: about 4 kernel copies and 650 µs latency (illustrative LAN).',
      ],
      callout: { kind: 'insight', text: 'Keep local legs on <code>AF_UNIX</code> and remote legs on TCP: one uniform descriptor model covers both local and networked IPC.' },
      changes: ['− Tanenbaum / van Renesse critique', '+ Host B (10.0.1.8)', '+ AF_UNIX vs AF_INET', '~ Msg latency 60 → 650 µs, Copy ops 3 → 4', '~ Network ready No → Yes'],
      metrics: { latUs: 650, copies: 4, isolated: 'Yes', remote: 'Yes' },
      scene: scene(
        {
          hostA: hostASplit(),
          hostB: hostB(),
          ctl: ctlSplit(),
          lint: lintSplit(),
          sock: sockSplit(),
          render: renderSplit(),
          pub: pubRemote(),
          board: panel(400, 430, 'AF_UNIX vs AF_INET', [
            '+ same socket(2), read(2), write(2)',
            '+ AF_INET crosses hosts (10.0.1.8)',
            '~ adds TCP headers, ACKs, LAN RTT',
            '# keep text protocol inspectable',
          ]),
        },
        {
          c2s: link('ctl', 'sock', { label: 'cmd', fromSide: 'r', toSide: 't', labelAt: 0.4 }),
          l2s: link('lint', 'sock', { label: 'line', fromSide: 'r', toSide: 'l' }),
          s2r: link('sock', 'render', { label: 'AF_UNIX', fromSide: 'r', toSide: 'b', labelAt: 0.65 }),
          r2p: link('render', 'pub', { label: 'AF_INET TCP', fromSide: 'r', toSide: 't', labelAt: 0.42 }),
        },
        [
          { path: ['c2s', 's2r'], kind: 'cmd', bounce: true, back: 'ack', rate: 0.9 },
          { path: ['l2s', 's2r'], kind: 'line', rate: 0.9 },
          { path: ['r2p'], kind: 'cmd', bounce: true, back: 'ack', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Shared mem',
      chapter: 'solution',
      title: 'Shared memory cuts copies to zero',
      body: [
        'On Host A, profiling shows <code>press-lint</code> and <code>press-render</code> copying 40 MiB page bitmaps 60 times a second over sockets.',
        'To eliminate copies, both processes map one RAM region with <code>mmap(2)</code>. <span class="term">Shared memory</span> lets multiple processes read and write the exact same physical pages directly.',
        'Writes become visible in about 1 µs (illustrative) with 0 kernel copy operations, though shared RAM stays strictly local to Host A.',
      ],
      callout: { kind: 'insight', text: 'TAOUP treats shared memory as a last-resort optimization after profiling proves socket copies are the true bottleneck.' },
      changes: ['− Host B (10.0.1.8), /run/press.sock, AF_UNIX vs AF_INET', '+ shared pages', '+ mmap(2) zero-copy path', '~ Msg latency 650 → 1 µs, Copy ops 4 → 0', '~ Network ready Yes → No'],
      metrics: { latUs: 1, copies: 0, isolated: 'Yes', remote: 'No' },
      scene: scene(
        {
          hostA: hostA(),
          ctl: ctl(),
          lint: lint({ sub: 'mmap(PROT_WRITE)' }),
          shm: shm(5),
          render: render({ sub: 'mmap(PROT_READ)' }),
          pub: pub({ state: 'dim', tags: [tag('no remote RAM', 'slate')] }),
          board: panel(400, 430, 'mmap(2) zero-copy path', [
            '+ 0 kernel copy ops between peers',
            '+ ~1 us pointer read/write speed',
            '~ requires explicit ready signal',
            '! local kernel RAM only',
          ]),
        },
        {
          c2r: link('ctl', 'render', { label: 'cmd: frame ready', style: 'dashed' }),
          l2m: link('lint', 'shm', { label: 'write ptr', fromSide: 'r', toSide: 'l' }),
          m2r: link('shm', 'render', { label: 'read ptr', fromSide: 'r', toSide: 'l' }),
          r2p: link('render', 'pub', { label: 'cannot mmap', style: 'off' }),
        },
        [
          { path: ['c2r'], kind: 'cmd', rate: 0.7 },
          { path: ['l2m', 'm2r'], kind: 'bin', rate: 1.5 },
        ],
      ),
    },
    {
      short: 'Shm hazard',
      chapter: 'tradeoff',
      title: 'Shared memory weakens crash isolation and needs locks',
      body: [
        'Bypassing the kernel boundary carries a steep price. When <code>press-lint</code> suffers a buffer bug or crashes mid-frame, it leaves half-written bytes inside <code>shared pages</code>.',
        'Crash isolation becomes partial: <code>press-lint</code>’s crash cannot kill <code>press-render</code>, yet torn bytes in the shared pages can crash it. You must also manage mutexes or atomic barriers by hand.',
        'Unless profiling proves socket copies hurt, Unix favors pipes and sockets that keep bugs contained inside one process.',
      ],
      callout: { kind: 'warn', text: 'Zero-copy shared memory reintroduces the exact shared-state coupling that separate processes were meant to eliminate.' },
      changes: ['− mmap(2) zero-copy path', '+ Shared memory hazards', '~ shared pages corrupted mid-write', '~ Crash isolation Yes → Partial'],
      metrics: { latUs: 1, copies: 0, isolated: { v: 'Partial', tone: 'warn' }, remote: 'No' },
      scene: scene(
        {
          hostA: hostA({ tone: 'red' }),
          ctl: ctl(),
          lint: lint({ tone: 'red', state: 'down', tags: [tag('mid-write crash', 'red')] }),
          shm: shm(5, { tone: 'red', cells: { 2: 'hot', 3: 'tomb' }, sub: 'mmap(2) · torn write' }),
          render: render({ tone: 'red', state: 'hot', tags: [tag('corrupt read', 'red')] }),
          pub: pub({ state: 'dim' }),
          board: panel(400, 430, 'Shared memory hazards', [
            '! shared segment is a shared fault zone',
            '! needs manual mutex / barriers',
            '! deadlocks & torn-frame bugs',
            '+ profile before leaving sockets',
          ]),
        },
        {
          c2r: link('ctl', 'render', { label: 'frame ready', style: 'dashed' }),
          l2m: link('lint', 'shm', { label: 'torn write', style: 'fail', fromSide: 'r', toSide: 'l' }),
          m2r: link('shm', 'render', { label: 'garbage ptr', style: 'fail', fromSide: 'r', toSide: 'l' }),
          r2p: link('render', 'pub', { label: 'halted', style: 'off' }),
        },
        [
          { path: ['l2m'], kind: 'fail', rate: 0.9 },
          { path: ['m2r'], kind: 'fail', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Choosing the right rung on the IPC ladder',
      body: [
        `<ul class="takeaways">
          <li><b>Tempfiles &amp; lockfiles:</b> simple and inspectable for batches, yet prone to races (fix: <code>O_CREAT | O_EXCL</code>) and stale locks after <code>SIGKILL</code> (fix: kernel-released <code>fcntl(2)</code> locks).</li>
          <li><b>Signals:</b> fast payload-free notifications (<code>SIGHUP</code>, <code>SIGTERM</code>); use <code>sigaction()</code> to dodge System III reset races.</li>
          <li><b>Pipes vs Unix domain sockets:</b> pipes stream one-way across related children; <code>AF_UNIX</code> adds named duplex channels and <code>SCM_RIGHTS</code> FD passing.</li>
          <li><b>TCP &amp; explicit protocols:</b> <code>AF_INET</code> extends <code>socket(2)</code> across hosts, while visible text beats opaque binary RPC.</li>
          <li><b>Shared memory (<code>mmap(2)</code>):</b> delivers 0 copies at ~1 µs (illustrative), trading away full crash isolation and forcing manual locking.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Processes vs Threads: Complexity Control First</b>. Why isolated processes over clean IPC usually beat shared-heap multithreading.' },
      changes: ['− shared pages, Shared memory hazards', '+ Host B (10.0.1.8), /run/press.sock, Pressroom IPC map', '~ Msg latency 1 → 6 µs, Copy ops 0 → 2', '~ Crash isolation Partial → Yes, Network ready No → Yes'],
      metrics: { latUs: { v: 6, tone: 'good' }, copies: { v: 2, tone: 'good' }, isolated: { v: 'Yes', tone: 'good' }, remote: { v: 'Yes', tone: 'good' } },
      scene: recapScene,
    },
  ],
};
