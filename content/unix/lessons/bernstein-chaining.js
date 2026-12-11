import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// The Pressroom cast: upload client, privileged gatekeeper, untrusted parser,
// secret key / spool targets, and the ssh-backed co-process pair.
const client = (o = {}) => box(90, 195, 'Upload client', { icon: 'user', tone: 'slate', sub: 'untrusted upload', ...o });
const daemon = (o = {}) => box(365, 195, 'press-uploadd', { icon: 'service', tone: 'orange', sub: '4,800 LOC · UID 0', ...o });
const tlsKey = (o = {}) => box(625, 130, 'tls.key', { icon: 'lock', tone: 'amber', sub: 'FD 3 · 0600 root', ...o });
const hostFs = (o = {}) => box(625, 260, '/etc & spool/', { icon: 'disk', tone: 'teal', sub: 'FD 5 · full host', ...o });
const spool = (o = {}) => box(625, 260, 'spool/', { icon: 'disk', tone: 'teal', sub: 'UID 1001 only', ...o });

const hostZone = (label, o = {}) => zone(495, 195, 510, 260, label, { tone: 'amber', ...o });

const author = (o = {}) => box(90, 225, 'Author', { icon: 'user', tone: 'slate', sub: 'Pressroom CLI', ...o });
const wrapperBox = (o = {}) => box(295, 225, 'press-edit', { icon: 'shield', tone: 'amber', sub: 'wrapper · .bak + umask', ...o });
const tmpfile = (o = {}) => box(505, 105, 'draft.tmp', { icon: 'file', tone: 'blue', sub: '$TMPDIR · 0600', ...o });
const editorBox = (o = {}) => box(655, 225, '$EDITOR (vi)', { icon: 'code', tone: 'teal', sub: 'TTY · random seek', ...o });

const gateBox = (o = {}) => box(365, 195, 'press-gate', { icon: 'shield', tone: 'amber', sub: '180 LOC · setuid(2)', ...o });
const parserBox = (o = {}) => box(365, 195, 'press-parse', { icon: 'filter', tone: 'green', sub: '4,620 LOC · execve(2)', ...o });

const chainZone = (o = {}) => zone(400, 185, 760, 195, 'Single process · sequential execve(2) chain (qmail pattern)', { tone: 'green', ...o });
const stage1 = (o = {}) => box(115, 195, 'tcpserver', { icon: 'split', tone: 'blue', sub: 'port 443', ...o });
const stage2 = (o = {}) => box(295, 195, 'tls-gate', { icon: 'shield', tone: 'amber', sub: 'FD 3 closed', ...o });
const stage3 = (o = {}) => box(485, 195, 'checkauth', { icon: 'shield', tone: 'amber', sub: 'setuid(1001)', ...o });
const stage4 = (o = {}) => box(680, 195, 'press-parse', { icon: 'filter', tone: 'green', sub: 'FDs 0, 1, 2', ...o });

const cliBox = (o = {}) => box(125, 180, 'press-cli', { icon: 'code', tone: 'blue', sub: 'master · 1,000 cmds', ...o });
const sshBox = (o = {}) => box(400, 180, 'ssh tunnel', { icon: 'service', tone: 'orange', sub: 'UID 1001 · 2-way', ...o });
const workerBox = (o = {}) => box(675, 180, 'press-worker', { icon: 'gear', tone: 'teal', sub: 'slave co-process', ...o });

const coprocScene = scene(
  {
    cliBox: cliBox({ tags: [tag('long-lived', 'green')] }),
    sshBox: sshBox(),
    workerBox: workerBox({ tags: [tag('warm state', 'green')] }),
    board: panel(400, 390, 'Chain vs co-process (TAOUP Ch. 7)', [
      '+ 1 spawn serves 1,000 requests',
      '+ 2-way pipe dialogue over ssh',
      '# frame + flush avoids deadlock',
      '# compare: git over ssh helper',
    ]),
  },
  {
    c2sReq: link('cliBox', 'sshBox', { label: 'cmd pipe', fromShift: -12, toShift: -12, labelAt: 0.35 }),
    s2wReq: link('sshBox', 'workerBox', { label: 'FD 0 cmd', fromShift: -12, toShift: -12, labelAt: 0.65 }),
    w2sRep: link('workerBox', 'sshBox', { label: 'FD 1 reply', fromShift: 12, toShift: 12, tone: 'green', labelAt: 0.35 }),
    s2cRep: link('sshBox', 'cliBox', { label: 'reply pipe', fromShift: 12, toShift: 12, tone: 'green', labelAt: 0.65 }),
  },
  [
    { path: ['c2sReq', 's2wReq'], kind: 'cmd', rate: 1.2 },
    { path: ['w2sRep', 's2cRep'], kind: 'line', rate: 1.2 },
  ],
);

export default {
  id: 'bernstein-chaining',
  title: 'Wrappers, Co-Processes & Bernstein Chaining',
  summary: 'Isolate untrusted parsers with wrappers, Bernstein execve(2) chains, and long-lived slave co-processes.',
  minutes: 10,
  level: 'intermediate',
  metrics: [
    { key: 'privLoc', label: 'Privileged LOC', unit: 'LOC', better: 'lower' },
    { key: 'procs', label: 'Active procs' },
    { key: 'fds', label: 'Exposed FDs', better: 'lower' },
    { key: 'blast', label: 'Blast radius' },
  ],
  legend: ['cmd', 'line', 'bin', 'diag', 'fail'],
  goals: [
    { text: 'Why monolithic root daemons inflate the trusted computing base', step: 2 },
    { text: 'When wrappers hand work to EDITOR via tempfiles instead of pipes', step: 3 },
    { text: 'How Bernstein chaining drops privileges and hands FDs across execve(2)', step: 5 },
    { text: 'Why unclosed file descriptors leak secrets across execve(2)', step: 6 },
    { text: 'When a long-lived co-process beats a one-shot execve(2) chain', step: 9 },
  ],
  quiz: [
    {
      q: 'Why does <code>press-edit</code> write a draft to a <code>TMPDIR</code> file and spawn <code>EDITOR</code> instead of piping the draft over <code>stdin</code>?',
      options: [
        'Interactive editors need a controlling terminal and random-access seeks',
        'Pipes cannot transfer text files larger than 64 KiB across processes',
        'The execve(2) syscall strips environment variables if pipes exist',
        'Tempfiles drop root privileges before launching the terminal editor',
      ],
      answer: 0,
      why: 'Full-screen editors like <code>vi</code> expect a live terminal on <code>stdin</code> and seek freely across the file. A tempfile lets <code>mutt</code> or <code>press-edit</code> hand off the path via <code>waitpid(2)</code> and read edits back on exit.',
    },
    {
      q: 'In a Bernstein chain (<code>press-gate</code> → <code>execve(2)</code> → <code>press-parse</code>), why can a parser exploit no longer read <code>press-gate</code>’s TLS key buffers in RAM?',
      options: [
        'Bernstein chains isolate each stage in a separate Linux container',
        'execve(2) replaces the process image and wipes prior memory first',
        'setuid(2) encrypts the parent heap while both stages run together',
        'The kernel blocks read(2) on all descriptors after waitpid(2) runs',
      ],
      answer: 1,
      why: '<code>execve(2)</code> replaces the running program inside the same process before any untrusted input is parsed. Unlike a concurrent pipeline, stage 1 is gone from memory when stage 2 begins.',
    },
    {
      q: '<code>press-gate</code> opens <code>tls.key</code> on FD <code>3</code>, drops to UID <code>1001</code> via <code>setuid(2)</code>, and calls <code>execve(2)</code> into <code>press-parse</code> without closing FD <code>3</code>. What happens if <code>press-parse</code> is compromised?',
      options: [
        'The kernel closes FD 3 automatically when setuid(2) drops root',
        'execve(2) turns FD 3 into a write-only descriptor to /dev/null',
        'The attacker reads tls.key because permissions check open(2), not read(2)',
        'setuid(2) delivers SIGPIPE as soon as press-parse calls read(2)',
      ],
      answer: 2,
      why: 'Unix checks file permissions during <code>open(2)</code>, and open file descriptors survive <code>execve(2)</code> unless marked <code>FD_CLOEXEC</code> or closed with <code>close(2)</code>. An unclosed secret FD leaks straight into the unprivileged stage.',
    },
    {
      q: 'A Pressroom client needs to send 1,000 incremental formatting requests to a remote helper over <code>ssh</code>. Why use a slave co-process instead of a one-shot Bernstein chain?',
      options: [
        'A co-process keeps root privileges active across all 1,000 requests',
        'Bernstein chains cannot pass open network descriptors across execve(2)',
        'Co-processes automatically avoid pipe framing and buffer flush rules',
        'A co-process stays alive for two-way dialogue and pays startup once',
      ],
      answer: 3,
      why: 'One-shot Bernstein chains replace themselves and exit after one task. A slave co-process stays running behind bidirectional pipes (like <code>git</code> over <code>ssh</code>), amortizing startup across many requests.',
    },
  ],
  steps: [
    {
      short: 'Monolith',
      chapter: 'setup',
      title: 'One root daemon handles uploads and parsing',
      body: [
        'Pressroom accepts contributor archives over HTTPS with <code>press-uploadd</code>. To bind port <code>443</code> and read <code>tls.key</code>, the daemon starts as <code>root</code>.',
        'In this example, one 4,800-line binary accepts the socket, decrypts TLS, parses untrusted archives, and writes output to <code>spool/</code>. All privileged keys and parsing share one address space.',
      ],
      callout: { kind: 'insight', text: 'Putting network listeners, secret keys, and input parsing in one binary looks tidy until hostile bytes arrive.' },
      metrics: { privLoc: 4800, procs: 1, fds: 6, blast: 'Host root' },
      scene: scene(
        {
          client: client(),
          hostZone: hostZone('Host (UID 0 · root)'),
          daemon: daemon({ tags: [tag('FDs 0–5 open', 'amber')] }),
          tlsKey: tlsKey(),
          hostFs: hostFs(),
        },
        {
          c2d: link('client', 'daemon', { label: 'port 443', labelAt: 0.35 }),
          d2k: link('daemon', 'tlsKey', { label: 'FD 3', fromSide: 'r', toSide: 'l', heads: 'both', style: 'dashed', labelAt: 0.72 }),
          d2f: link('daemon', 'hostFs', { label: 'FD 5', fromSide: 'r', toSide: 'l', labelAt: 0.72 }),
        },
        [
          { path: ['c2d'], kind: 'cmd', rate: 1 },
          { path: ['d2f'], kind: 'line', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'RCE breach',
      chapter: 'problem',
      title: 'One parser bug hands an attacker root',
      body: [
        'A crafted archive triggers a memory bug inside the parser. Because parsing runs in the same <code>root</code> process, the attacker inherits UID <code>0</code> and all six open file descriptors.',
        'The <span class="term">trusted computing base</span> is the set of code whose bugs can break security. Here, all 4,800 lines sit inside it.',
      ],
      callout: { kind: 'warn', text: 'When an untrusted parser shares an address space with privileged keys, one parser bug turns into full host takeover.' },
      changes: ['~ press-uploadd compromised via malformed upload', '+ Monolith TCB problem panel', '~ Blast radius Host root → Full host (RCE)'],
      metrics: { privLoc: { v: 4800, tone: 'bad' }, procs: 1, fds: { v: 6, tone: 'bad' }, blast: { v: 'Full host (RCE)', tone: 'bad' } },
      scene: scene(
        {
          client: client({ tone: 'red', sub: 'crafted payload' }),
          hostZone: hostZone('Host (UID 0 · root)', { tone: 'red' }),
          daemon: daemon({ tone: 'red', state: 'hot', tags: [tag('RCE as root', 'red')] }),
          tlsKey: tlsKey({ tone: 'red', tags: [tag('key stolen', 'red')] }),
          hostFs: hostFs({ tone: 'red', tags: [tag('host owned', 'red')] }),
          board: panel(400, 415, 'Monolith TCB problem', [
            '! 4,800 LOC all run as UID 0',
            '! parser shares RAM with tls.key',
            '! FDs 0..5 stay open on exploit',
            '# fix: shrink privileged code',
          ]),
        },
        {
          c2d: link('client', 'daemon', { label: 'exploit', tone: 'red', labelAt: 0.35 }),
          d2k: link('daemon', 'tlsKey', { label: 'read FD 3', tone: 'red', fromSide: 'r', toSide: 'l', heads: 'both', labelAt: 0.72 }),
          d2f: link('daemon', 'hostFs', { label: 'write /etc', tone: 'red', fromSide: 'r', toSide: 'l', labelAt: 0.72 }),
        },
        [
          { path: ['c2d'], kind: 'fail', rate: 1.2 },
          { path: ['d2k'], kind: 'fail', rate: 0.9 },
          { path: ['d2f'], kind: 'fail', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Wrappers',
      chapter: 'solution',
      title: 'Wrap tools locally and hand off via tempfiles',
      body: [
        'Unix keeps tools small with a <span class="term">wrapper</span>: a thin outer program that sets defaults, saves backups, or drops privileges before launching another tool.',
        'To edit metadata, Pressroom’s <code>press-edit</code> wrapper writes a backup, creates a draft in <code>TMPDIR</code>, and runs <code>EDITOR</code> via <code>execve(2)</code> and <code>waitpid(2)</code>.',
        'Like <code>mutt</code> invoking <code>vi</code>, interactive editors need the terminal and random seeks, so the wrapper hands off a tempfile path instead of a pipe.',
      ],
      callout: { kind: 'tip', text: 'Specialization wrappers enforce local policy without modifying the general editor or compiler underneath.' },
      changes: ['− Upload client, Host (UID 0 · root), press-uploadd, tls.key, /etc & spool/, Monolith TCB problem', '+ Author, press-edit, draft.tmp, $EDITOR (vi), Wrapper + EDITOR tempfile handoff', '~ Privileged LOC 4800 → 0', '~ Active procs 1 → 2', '~ Exposed FDs 6 → 3', '~ Blast radius Full host (RCE) → User draft'],
      metrics: { privLoc: { v: 0, tone: 'good' }, procs: 2, fds: { v: 3, tone: 'good' }, blast: { v: 'User draft', tone: 'good' } },
      scene: scene(
        {
          author: author(),
          wrapperBox: wrapperBox(),
          tmpfile: tmpfile(),
          editorBox: editorBox({ tags: [tag('waitpid(2)', 'teal')] }),
          board: panel(400, 415, 'Wrapper + EDITOR tempfile handoff', [
            '+ save .bak and enforce umask',
            '+ write draft in $TMPDIR (0600)',
            '+ fork(2) + execve(2) -> $EDITOR',
            '# parent reads draft after exit',
          ]),
        },
        {
          a2w: link('author', 'wrapperBox', { label: 'CLI' }),
          w2t: link('wrapperBox', 'tmpfile', { label: 'write', fromSide: 't', toSide: 'l', labelAt: 0.7 }),
          w2e: link('wrapperBox', 'editorBox', { label: 'exec + wait', labelAt: 0.48 }),
          t2e: link('tmpfile', 'editorBox', { label: 'edit path', fromSide: 'r', toSide: 't', heads: 'both', labelAt: 0.28 }),
        },
        [
          { path: ['a2w', 'w2t'], kind: 'line', rate: 0.9 },
          { path: ['w2e'], kind: 'cmd', rate: 0.7 },
          { path: ['t2e'], kind: 'line', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Drop privs',
      chapter: 'technique',
      title: 'Split the gatekeeper from the parser',
      body: [
        'Apply that wrapper idea to the upload server. Split the 4,800-line monolith into a 180-line <code>press-gate</code> wrapper and an unprivileged <code>press-parse</code> filter.',
        'First, <code>press-gate</code> starts as <code>root</code>, binds port <code>443</code>, reads <code>tls.key</code> on FD <code>3</code>, and accepts the client stream on FD <code>4</code>.',
        'Before any archive bytes are parsed, <code>press-gate</code> prepares to drop UID <code>0</code> via <code>setuid(2)</code>.',
      ],
      callout: { kind: 'tip', text: 'Only 180 lines now touch <code>root</code>. The other 4,620 lines of parsing code never run with UID <code>0</code>.' },
      changes: ['− Author, press-edit, draft.tmp, $EDITOR (vi), Wrapper + EDITOR tempfile handoff', '+ Upload client, Process PID 412, press-gate, tls.key, spool/, Stage 1: privileged gatekeeper', '~ Privileged LOC 0 → 180', '~ Active procs 2 → 1', '~ Exposed FDs 3 → 5', '~ Blast radius User draft → Gatekeeper'],
      metrics: { privLoc: 180, procs: 1, fds: 5, blast: { v: 'Gatekeeper', tone: 'warn' } },
      scene: scene(
        {
          client: client({ sub: 'HTTPS stream' }),
          hostZone: hostZone('Process PID 412 (UID 0 → 1001)'),
          gateBox: gateBox({ tags: [tag('FDs 0–4 open', 'amber')] }),
          tlsKey: tlsKey(),
          spool: spool(),
          board: panel(400, 415, 'Stage 1: privileged gatekeeper', [
            '1. bind port 443 as UID 0',
            '2. open tls.key (FD 3), client (4)',
            '3. decrypt TLS in 180 LOC',
            '4. ready to close FD 3 & drop UID',
          ]),
        },
        {
          c2g: link('client', 'gateBox', { label: 'FD 4', labelAt: 0.35 }),
          g2k: link('gateBox', 'tlsKey', { label: 'FD 3', fromSide: 'r', toSide: 'l', heads: 'both', style: 'dashed', labelAt: 0.72 }),
          g2s: link('gateBox', 'spool', { label: 'next stage', fromSide: 'r', toSide: 'l', style: 'dashed', labelAt: 0.72 }),
        },
        [
          { path: ['c2g'], kind: 'cmd', rate: 1 },
          { path: ['g2k'], kind: 'diag', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'Chain exec',
      chapter: 'technique',
      title: 'Bernstein chaining replaces the process via execve(2)',
      body: [
        '<span class="term">Bernstein chaining</span> runs a sequence of small programs in one process: each stage wires FDs, drops privileges, and calls <code>execve(2)</code> to become the next stage.',
        '<code>press-gate</code> binds the client stream to FD <code>0</code> with <code>dup2(2)</code> and calls <code>close(2)</code> on <code>tls.key</code> (FD <code>3</code>). It then drops UID via <code>setuid(2)</code> and execs <code>press-parse</code>.',
        '<code>execve(2)</code> wipes <code>press-gate</code> and its key buffers from RAM while preserving FDs <code>0</code>, <code>1</code>, and <code>2</code>. Only one process runs.',
      ],
      callout: { kind: 'insight', text: 'Named after Daniel J. Bernstein’s <code>qmail</code> and <code>tcpserver</code> architecture: stage 1 vanishes before untrusted bytes are parsed.' },
      changes: ['− press-gate, tls.key, Stage 1: privileged gatekeeper', '+ press-parse, execve(2) handoff (same PID 412)', '~ Process PID 412 drops UID 0 → 1001', '~ Exposed FDs 5 → 3', '~ Blast radius Gatekeeper → Spool only'],
      metrics: { privLoc: 180, procs: 1, fds: { v: 3, tone: 'good' }, blast: { v: 'Spool only', tone: 'good' } },
      scene: scene(
        {
          client: client({ sub: 'FD 0 stream' }),
          hostZone: hostZone('Process PID 412 (UID 1001 · unprivileged)', { tone: 'green' }),
          parserBox: parserBox({ tags: [tag('FDs 0, 1, 2 only', 'green')] }),
          spool: spool(),
          board: panel(400, 415, 'execve(2) handoff (same PID 412)', [
            '+ dup2(4, 0) attaches client stream',
            '+ close(3) drops tls.key before exec',
            '+ setuid(1001) drops root forever',
            '+ execve(press-parse) wipes old RAM',
          ]),
        },
        {
          c2p: link('client', 'parserBox', { label: 'FD 0', labelAt: 0.35 }),
          p2s: link('parserBox', 'spool', { label: 'write spool/', fromSide: 'r', toSide: 'l', labelAt: 0.72 }),
        },
        [
          { path: ['c2p'], kind: 'bin', rate: 1 },
          { path: ['p2s'], kind: 'line', rate: 1 },
        ],
      ),
    },
    {
      short: 'FD leak',
      chapter: 'problem',
      title: 'Forgetting to close FD 3 leaks secrets across execve(2)',
      body: [
        'Because <code>execve(2)</code> preserves open file descriptors, FD hygiene is mandatory. Suppose <code>press-gate</code> calls <code>setuid(2)</code> but forgets <code>close(2)</code> on FD <code>3</code>.',
        'Even as UID <code>1001</code>, <code>press-parse</code> inherits the open descriptor to <code>tls.key</code>. Unix checks file permissions on <code>open(2)</code>, not <code>read(2)</code>.',
        'A parser exploit cannot open <code>/etc</code>, yet it can read the server’s private key straight from FD <code>3</code>.',
      ],
      callout: { kind: 'warn', text: 'Always open secrets with <code>FD_CLOEXEC</code> via <code>fcntl(2)</code> or explicitly call <code>close(2)</code> on extra FDs before <code>execve(2)</code>.' },
      changes: ['+ tls.key (FD 3 leaked)', '~ Process PID 412 exposed to FD 3', '~ execve(2) handoff → Leaked FD across execve(2)', '~ Exposed FDs 3 → 4', '~ Blast radius Spool only → TLS key'],
      metrics: { privLoc: 180, procs: 1, fds: { v: 4, tone: 'bad' }, blast: { v: 'TLS key', tone: 'bad' } },
      scene: scene(
        {
          client: client({ tone: 'red', sub: 'crafted payload' }),
          hostZone: hostZone('Process PID 412 (UID 1001 · FD 3 leaked)', { tone: 'red' }),
          parserBox: parserBox({ tone: 'red', state: 'hot', tags: [tag('inherits FD 3!', 'red')] }),
          tlsKey: tlsKey({ tone: 'red', sub: 'FD 3 STILL OPEN', tags: [tag('readable!', 'red')] }),
          spool: spool(),
          board: panel(400, 415, 'Leaked FD across execve(2)', [
            '! open(tls.key) returned FD 3',
            '! forgot close(3) and FD_CLOEXEC',
            '! UID 1001 calls read(3, buf, ...)',
            '# permissions check open, not read',
          ]),
        },
        {
          c2p: link('client', 'parserBox', { label: 'exploit', tone: 'red', labelAt: 0.35 }),
          p2k: link('parserBox', 'tlsKey', { label: 'FD 3 leak', tone: 'red', fromSide: 'r', toSide: 'l', heads: 'both', labelAt: 0.72 }),
          p2s: link('parserBox', 'spool', { label: 'FD 1', fromSide: 'r', toSide: 'l', style: 'dashed' }),
        },
        [
          { path: ['c2p'], kind: 'fail', rate: 1.1 },
          { path: ['p2k'], kind: 'fail', rate: 1 },
        ],
      ),
    },
    {
      short: 'qmail chain',
      chapter: 'solution',
      title: 'Close extra FDs and chain like qmail',
      body: [
        'Closing FD <code>3</code> seals the leak. Now extend the design to a four-stage <code>qmail</code>-style chain: socket listener, TLS wrapper, auth check, and <code>press-parse</code>.',
        'Each small binary does one job, narrows permissions or closes unneeded descriptors, and calls <code>execve(2)</code> to pass standard FDs to its successor.',
        'At the end, the untrusted parser sees only FDs <code>0</code>, <code>1</code>, and <code>2</code> inside an unprivileged spool account.',
      ],
      callout: { kind: 'insight', text: 'In <code>qmail</code>, chaining <code>tcpserver</code> → <code>qmail-popup</code> → <code>checkpassword</code> → <code>qmail-pop3d</code> kept every privileged step tiny and auditable.' },
      changes: ['− Upload client, Process PID 412, press-parse, tls.key, spool/, Leaked FD across execve(2)', '+ Single process chain zone, tcpserver, tls-gate, checkauth, press-parse, qmail-lineage panel', '~ Exposed FDs 4 → 3', '~ Blast radius TLS key → Spool only'],
      metrics: { privLoc: 180, procs: 1, fds: { v: 3, tone: 'good' }, blast: { v: 'Spool only', tone: 'good' } },
      scene: scene(
        {
          chainZone: chainZone(),
          stage1: stage1(),
          stage2: stage2({ tags: [tag('180 LOC TCB', 'amber')] }),
          stage3: stage3(),
          stage4: stage4({ tags: [tag('unprivileged', 'green')] }),
          board: panel(400, 390, 'qmail-lineage Bernstein chain', [
            '+ 4 small binaries, 1 active PID',
            '+ each stage wipes prior state',
            '+ FD_CLOEXEC + close(3) seals keys',
            '# Rule of Modularity + Separation',
          ]),
        },
        {
          s12: link('stage1', 'stage2', { label: 'execve' }),
          s23: link('stage2', 'stage3', { label: 'execve' }),
          s34: link('stage3', 'stage4', { label: 'execve' }),
        },
        [
          { path: ['s12', 's23', 's34'], kind: 'cmd', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Chain limits',
      chapter: 'tradeoff',
      title: 'Bernstein chains are one-way and pay exec cost',
      body: [
        'Bernstein chaining has two hard limits. First, handoff is strictly one-way: once <code>execve(2)</code> wipes <code>tls-gate</code>, <code>press-parse</code> can never call back for privileged work.',
        'Second, every invocation pays fresh process startup and <code>execve(2)</code> overhead. That is trivial per HTTPS upload, yet wasteful for 1,000 tiny requests.',
        'When a caller needs repeated two-way dialogue with a warm worker, a one-shot chain cannot carry the conversation.',
      ],
      callout: { kind: 'warn', text: 'One-shot chains shine at connection boundaries; high-rate request loops need a persistent worker instead.' },
      changes: ['~ Prior stages dimmed (wiped from RAM)', '+ Bernstein chain tradeoffs panel'],
      metrics: { privLoc: 180, procs: 1, fds: { v: 3, tone: 'good' }, blast: { v: 'Spool only', tone: 'good' } },
      scene: scene(
        {
          chainZone: chainZone({ tone: 'amber' }),
          stage1: stage1({ state: 'dim', tags: [tag('gone', 'slate')] }),
          stage2: stage2({ state: 'dim', tags: [tag('wiped', 'slate')] }),
          stage3: stage3({ state: 'dim', tags: [tag('wiped', 'slate')] }),
          stage4: stage4({ tags: [tag('one-way only', 'amber')] }),
          board: panel(400, 390, 'Bernstein chain tradeoffs', [
            '! one-way: no callback to root',
            '! fresh execve(2) per request',
            '! no warm in-memory state kept',
            '# fix for loops: slave co-process',
          ]),
        },
        {
          s12: link('stage1', 'stage2', { label: 'done', style: 'off' }),
          s23: link('stage2', 'stage3', { label: 'done', style: 'off' }),
          s34: link('stage3', 'stage4', { label: 'one-way', style: 'dashed', tone: 'amber' }),
        },
        [{ path: ['s34'], kind: 'diag', rate: 0.7 }],
      ),
    },
    {
      short: 'Co-process',
      chapter: 'solution',
      title: 'Slave co-processes handle repeated dialogue',
      body: [
        'For repeated two-way work, Unix uses a <span class="term">co-process</span>: a long-lived child slave driven over paired pipes or <code>ssh</code>, like <code>git</code> helpers.',
        'Pressroom’s <code>press-cli</code> spawns one unprivileged <code>press-worker</code> over <code>ssh</code>. It sends 1,000 commands down one pipe and reads replies back on the second.',
        'Both processes stay alive together, paying startup once while using explicit framing and flushes so neither blocks waiting to read.',
      ],
      callout: { kind: 'tip', text: 'Co-processes trade one-way simplicity for a warm two-way protocol: explicit framing and flushing prevent pipe deadlocks.' },
      changes: ['− Single process chain zone, tcpserver, tls-gate, checkauth, press-parse, Bernstein chain tradeoffs', '+ press-cli, ssh tunnel, press-worker, Chain vs co-process panel', '~ Privileged LOC 180 → 0', '~ Active procs 1 → 2', '~ Blast radius Spool only → Worker user'],
      metrics: { privLoc: { v: 0, tone: 'good' }, procs: 2, fds: { v: 3, tone: 'good' }, blast: { v: 'Worker user', tone: 'good' } },
      scene: coprocScene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Wrappers, co-processes, and Bernstein chains',
      body: [
        `<ul class="takeaways">
          <li><b>Shrink the TCB:</b> keep privileged keys and listeners out of large untrusted parsers so parser bugs cannot yield <code>root</code>.</li>
          <li><b>Wrappers and tempfiles:</b> thin wrappers add site defaults, and <code>EDITOR</code> handoffs use <code>TMPDIR</code> files because interactive editors need a TTY and seeks.</li>
          <li><b>Bernstein chaining:</b> stages wire FDs with <code>dup2(2)</code>, drop privileges via <code>setuid(2)</code>, and replace themselves in place via <code>execve(2)</code>.</li>
          <li><b>Close extra FDs:</b> open descriptors survive <code>execve(2)</code>, so call <code>close(2)</code> or set <code>FD_CLOEXEC</code> on secrets like <code>tls.key</code>.</li>
          <li><b>Slave co-processes:</b> when callers need warm two-way dialogue across many requests, spawn one persistent helper (like <code>git</code> over <code>ssh</code>).</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>The IPC Spectrum: Sockets, Signals &amp; Shared Memory</b>. Choosing between pipes, tempfiles, signals, Unix domain sockets, TCP, and shared memory across processes.' },
      metrics: { privLoc: { v: 0, tone: 'good' }, procs: 2, fds: { v: 3, tone: 'good' }, blast: { v: 'Worker user', tone: 'good' } },
      scene: coprocScene,
    },
  ],
};
