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

const gateBox = (o = {}) => box(405, 245, 'press-gate', { icon: 'shield', tone: 'amber', sub: 'dup2 + setuidgid + exec', ...o });
const tlsProxy = (o = {}) => box(115, 245, 'press-tls', { icon: 'shield', tone: 'amber', sub: 'persistent TLS · 180 LOC', ...o });
const parserBox = (o = {}) => box(405, 245, 'press-parse', { icon: 'filter', tone: 'green', sub: '4,620 LOC · execve(2)', ...o });

const chainZone = (o = {}) => zone(505, 178, 540, 266, 'exec chain per connection', { tone: 'green', ...o });
const stage1 = (o = {}) => box(105, 118, 'sslserver', { icon: 'split', tone: 'blue', sub: 'port 443 · TLS proxy', ...o });
const stage2 = (o = {}) => box(365, 118, 'checkauth', { icon: 'shield', tone: 'amber', sub: 'verify caller', ...o });
const stage3 = (o = {}) => box(625, 118, 'setuidgid', { icon: 'shield', tone: 'amber', sub: 'setgroups+setgid+setuid(1001)', ...o });
const stage4 = (o = {}) => box(495, 248, 'press-parse', { icon: 'filter', tone: 'green', sub: 'FDs 0, 1, 2', ...o });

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
      '# lockstep: send, flush, read reply',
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
      why: 'Full-screen editors like <code>vi</code> expect a live terminal on <code>stdin</code> and seek freely across the file. A tempfile lets <code>mutt</code> or <code>press-edit</code> pass the tempfile path as the editor’s argument, <code>waitpid(2)</code> for it to exit, then read edits back.',
    },
    {
      q: '<code>press-tls</code> forks a per-connection child (<code>press-gate</code> → <code>execve(2)</code> → <code>press-parse</code>) over a plaintext pipe. Why can a parser exploit not read the forked copy of TLS key buffers in RAM?',
      options: [
        'Bernstein chains isolate each stage in a separate Linux container',
        'execve(2) replaces the child image and wipes prior memory first',
        'setuid(2) encrypts the parent heap while both stages run together',
        'The kernel blocks read(2) on all descriptors after waitpid(2) runs',
      ],
      answer: 1,
      why: 'After <code>fork(2)</code>, the child briefly shares <code>press-tls</code>’s address space via copy-on-write. Calling <code>execve(2)</code> replaces the child’s memory image with <code>press-parse</code>, wiping any forked TLS key buffers before untrusted input is parsed.',
    },
    {
      q: '<code>press-tls</code> opens <code>tls.key</code> on FD <code>3</code> without <code>O_CLOEXEC</code>, forgets <code>close(3)</code>, then forks a plaintext child that drops to UID <code>1001</code> and runs <code>execve(2)</code> into <code>press-parse</code>. What happens if <code>press-parse</code> is compromised?',
      options: [
        'The kernel closes FD 3 automatically when setuid(2) drops root',
        'execve(2) turns FD 3 into a write-only descriptor to /dev/null',
        'The attacker can read() tls.key through the still-open FD 3',
        'setuid(2) delivers SIGPIPE as soon as press-parse calls read(2)',
      ],
      answer: 2,
      why: 'Unix checks file permissions during <code>open(2)</code>, not <code>read(2)</code>, and open FDs survive <code>fork(2)</code> and <code>execve(2)</code> unless marked <code>O_CLOEXEC</code> or closed via <code>close(2)</code>. An unclosed secret FD leaks straight into the plaintext-only child.',
    },
    {
      q: 'A Pressroom client needs to send 1,000 incremental formatting requests to a remote helper over <code>ssh</code>. Why use a slave co-process instead of a one-shot Bernstein chain?',
      options: [
        'A co-process keeps root privileges active across all 1,000 requests',
        'Bernstein chains cannot pass open network descriptors across execve(2)',
        'Co-processes never need a request/reply protocol to avoid deadlocks',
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
        'Unix keeps tools small with a <span class="term">wrapper</span>: a thin outer program that sets <code>umask</code>, saves backups, or drops privileges before running another tool.',
        'To edit metadata, <code>press-edit</code> acts as a wrapper for <code>.bak</code> backups and <code>umask</code>. It writes a draft in <code>TMPDIR</code> and runs <code>EDITOR</code> via <code>fork(2)</code>, <code>execve(2)</code>, and <code>waitpid(2)</code>.',
        '<code>press-edit</code> shells out to <code>EDITOR</code>, the same shellout <code>mutt</code> uses (TAOUP Ch. 7). Interactive editors need the terminal and random seeks, so it passes a tempfile path instead of a pipe.',
      ],
      callout: { kind: 'tip', text: 'Wrappers enforce local policy (like wrapping <code>tar</code> with site flags), while shellouts hand interactive work to external tools via tempfiles.' },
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
            '+ shellout: fork + execve -> $EDITOR',
            '# waitpid(2) reads edits back',
          ]),
        },
        {
          a2w: link('author', 'wrapperBox', { label: 'CLI' }),
          w2t: link('wrapperBox', 'tmpfile', { label: 'write', fromSide: 't', toSide: 'l', labelAt: 0.7 }),
          w2e: link('wrapperBox', 'editorBox', { label: 'shellout', labelAt: 0.48 }),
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
      title: 'Split a persistent TLS proxy from the parser',
      body: [
        'Apply that separation to uploads. Split the 4,800-line monolith into a 180-line <code>press-tls</code> proxy and an unprivileged 4,620-line <code>press-parse</code> filter.',
        '<code>press-tls</code> starts as <code>root</code>, binds port <code>443</code>, opens <code>tls.key</code> on FD <code>3</code> with <code>O_CLOEXEC</code>, loads the key, and closes FD <code>3</code>.',
        'For each upload, <code>press-tls</code> keeps decrypting TLS and calls <code>fork(2)</code>, passing a plaintext pipe on FD <code>4</code> to child <code>press-gate</code>.',
      ],
      callout: { kind: 'tip', text: 'Only 180 lines now hold keys or <code>root</code>. The other 4,620 lines of parsing code sit behind a plaintext pipe and never run as UID <code>0</code>.' },
      changes: ['− Author, press-edit, draft.tmp, $EDITOR (vi), Wrapper + EDITOR tempfile handoff', '+ press-tls, Process PID 412, press-gate, tls.key, spool/, Stage 1: persistent TLS proxy', '~ Privileged LOC 0 → 180', '~ Exposed FDs 3 → 5', '~ Blast radius User draft → Gatekeeper'],
      metrics: { privLoc: 180, procs: 2, fds: 5, blast: { v: 'Gatekeeper', tone: 'warn' } },
      scene: scene(
        {
          tlsProxy: tlsProxy({ tags: [tag('UID 0 · proxy', 'amber')] }),
          tlsKey: tlsKey({ x: 115, y: 115 }),
          hostZone: hostZone('Process PID 412 (UID 0 → 1001)', { x: 520, y: 195, w: 480, h: 260 }),
          gateBox: gateBox({ tags: [tag('FDs 0–4 open', 'amber')] }),
          spool: spool({ x: 660, y: 245 }),
          board: panel(400, 415, 'Stage 1: persistent TLS proxy', [
            '1. press-tls binds 443 (UID 0)',
            '2. load tls.key (FD 3), close(3)',
            '3. keep TLS; fork plaintext FD 4',
            '4. child ready to drop & execve',
          ]),
        },
        {
          t2k: link('tlsProxy', 'tlsKey', { label: 'O_CLOEXEC', fromSide: 't', toSide: 'b', heads: 'both', style: 'dashed', labelAt: 0.26 }),
          t2g: link('tlsProxy', 'gateBox', { label: 'FD 4 plain', labelAt: 0.48 }),
          g2s: link('gateBox', 'spool', { label: 'next stage', fromSide: 'r', toSide: 'l', style: 'dashed', labelAt: 0.48 }),
        },
        [
          { path: ['t2g'], kind: 'cmd', rate: 1 },
          { path: ['t2k'], kind: 'diag', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'Chain exec',
      chapter: 'technique',
      title: 'Bernstein chaining drops privs and wipes RAM via execve(2)',
      body: [
        '<span class="term">Bernstein chaining</span> pastes small programs together in a chain, each of which (often after a <code>fork(2)</code>) wires FDs, drops privileges, and calls <code>execve(2)</code>.',
        'Child <code>press-gate</code> binds plaintext FD <code>4</code> to FD <code>0</code> via <code>dup2(2)</code> and drops root completely via <code>setgroups()</code>, <code>setgid()</code>, and <code>setuid(1001)</code>.',
        'It then calls <code>execve(2)</code> into <code>press-parse</code>, wiping the child’s forked copy of <code>press-tls</code>’s key buffers while keeping FDs <code>0</code>, <code>1</code>, and <code>2</code>.',
      ],
      callout: { kind: 'insight', text: 'Named after Daniel J. Bernstein, who invented it and used it in <code>qmail</code> and <code>ucspi-tcp</code>. Stage 1 vanishes from the child before untrusted bytes are parsed.' },
      changes: ['− press-gate, tls.key, Stage 1: persistent TLS proxy', '+ press-parse, execve(2) handoff (child PID 412)', '~ Process PID 412 drops UID 0 → 1001', '~ Exposed FDs 5 → 3', '~ Blast radius Gatekeeper → Spool only'],
      metrics: { privLoc: 180, procs: 2, fds: { v: 3, tone: 'good' }, blast: { v: 'Spool only', tone: 'good' } },
      scene: scene(
        {
          tlsProxy: tlsProxy({ tags: [tag('stays running', 'blue')] }),
          hostZone: hostZone('Process PID 412 (UID 1001 · unprivileged)', { x: 520, y: 195, w: 480, h: 260, tone: 'green' }),
          parserBox: parserBox({ tags: [tag('FDs 0, 1, 2 only', 'green')] }),
          spool: spool({ x: 660, y: 245 }),
          board: panel(400, 415, 'execve(2) handoff (child PID 412)', [
            '+ dup2(4, 0) wires plaintext pipe',
            '+ setgroups+setgid+setuid(1001)',
            '+ execve(press-parse) wipes RAM',
            '# press-tls stays on 443 for TLS',
          ]),
        },
        {
          t2p: link('tlsProxy', 'parserBox', { label: 'FD 0 plain', labelAt: 0.48 }),
          p2s: link('parserBox', 'spool', { label: 'write spool/', fromSide: 'r', toSide: 'l', labelAt: 0.48 }),
        },
        [
          { path: ['t2p'], kind: 'bin', rate: 1 },
          { path: ['p2s'], kind: 'line', rate: 1 },
        ],
      ),
    },
    {
      short: 'FD leak',
      chapter: 'problem',
      title: 'Forgetting to close FD 3 leaks secrets across execve(2)',
      body: [
        'Open descriptors cross both <code>fork(2)</code> and <code>execve(2)</code>. Suppose <code>press-tls</code> omitted <code>O_CLOEXEC</code> and forgot <code>close(2)</code> on FD <code>3</code> before forking.',
        'Even after dropping to UID <code>1001</code>, the plaintext-only <code>press-parse</code> child inherits open FD <code>3</code>. Unix checks file permissions on <code>open(2)</code>, not <code>read(2)</code>.',
        'A parser exploit cannot write to <code>/etc</code> or open root-only files like <code>tls.key</code>, yet it reads the key straight from FD <code>3</code>.',
      ],
      callout: { kind: 'warn', text: 'Always open secrets with <code>O_CLOEXEC</code> (<code>open(2)</code>) or call <code>close(2)</code> on extra FDs before <code>fork(2)</code> and <code>execve(2)</code>.' },
      changes: ['+ tls.key', '~ Process PID 412 exposed to FD 3', '~ execve(2) handoff → Leaked FD across execve(2)', '~ Exposed FDs 3 → 4', '~ Blast radius Spool only → TLS key'],
      metrics: { privLoc: 180, procs: 2, fds: { v: 4, tone: 'bad' }, blast: { v: 'TLS key', tone: 'bad' } },
      scene: scene(
        {
          tlsProxy: tlsProxy({ tags: [tag('forgot close(3)', 'red')] }),
          tlsKey: tlsKey({ x: 115, y: 115, tone: 'red', sub: 'FD 3 STILL OPEN', tags: [tag('readable!', 'red')] }),
          hostZone: hostZone('Process PID 412 (UID 1001 · FD 3 leaked)', { x: 520, y: 195, w: 480, h: 260, tone: 'red' }),
          parserBox: parserBox({ tone: 'red', state: 'hot', tags: [tag('inherits FD 3!', 'red')] }),
          spool: spool({ x: 660, y: 245 }),
          board: panel(400, 415, 'Leaked FD across execve(2)', [
            '! press-tls opened tls.key on FD 3',
            '! forgot O_CLOEXEC and close(3)',
            '! UID 1001 child calls read(3,...)',
            '# permissions check open, not read',
          ]),
        },
        {
          t2p: link('tlsProxy', 'parserBox', { label: 'exploit', tone: 'red', labelAt: 0.48 }),
          p2k: link('parserBox', 'tlsKey', { label: 'FD 3 leak', tone: 'red', fromSide: 't', toSide: 'r', heads: 'both', labelAt: 0.65 }),
          p2s: link('parserBox', 'spool', { label: 'FD 1', fromSide: 'r', toSide: 'l', style: 'dashed' }),
        },
        [
          { path: ['t2p'], kind: 'fail', rate: 1.1 },
          { path: ['p2k'], kind: 'fail', rate: 1 },
        ],
      ),
    },
    {
      short: 'qmail chain',
      chapter: 'solution',
      title: 'Close extra FDs and chain like qmail',
      body: [
        'Closing FD <code>3</code> (and opening secrets with <code>O_CLOEXEC</code>) seals the leak. Now extend the design to a four-stage <code>qmail</code>-style pipeline: <code>sslserver</code>, <code>checkauth</code>, <code>setuidgid</code>, and <code>press-parse</code>.',
        '<code>sslserver</code> stays on port <code>443</code> as the TLS proxy, forking a plaintext pipe per upload. Inside that child, <code>checkauth</code> checks auth and execs <code>setuidgid</code>.',
        '<code>setuidgid</code> runs <code>setgroups()</code>, <code>setgid()</code>, and <code>setuid(1001)</code>, then calls <code>execve(2)</code> into <code>press-parse</code> with only FDs <code>0</code>, <code>1</code>, and <code>2</code>.',
      ],
      callout: { kind: 'insight', text: 'In <code>qmail</code>, chaining <code>tcpserver</code> → <code>qmail-popup</code> → <code>checkpassword</code> → <code>qmail-pop3d</code> kept each privileged step tiny. Adding TLS uses a persistent proxy like <code>ucspi-ssl</code>.' },
      changes: ['− press-tls, Process PID 412, tls.key, spool/, Leaked FD across execve(2)', '+ sslserver, exec chain per connection, checkauth, setuidgid, qmail-lineage Bernstein chain', '~ Exposed FDs 4 → 3', '~ Blast radius TLS key → Spool only'],
      metrics: { privLoc: 180, procs: 2, fds: { v: 3, tone: 'good' }, blast: { v: 'Spool only', tone: 'good' } },
      scene: scene(
        {
          stage1: stage1({ tags: [tag('180 LOC TCB', 'amber')] }),
          chainZone: chainZone(),
          stage2: stage2(),
          stage3: stage3(),
          stage4: stage4({ tags: [tag('unprivileged', 'green')] }),
          board: panel(400, 405, 'qmail-lineage Bernstein chain', [
            '+ sslserver stays running on 443',
            '+ 1 PID per connection after auth',
            '+ setgroups+setgid+setuid(1001)',
            '# O_CLOEXEC + close(3) seals keys',
          ]),
        },
        {
          s12: link('stage1', 'stage2', { label: 'fork + pipe' }),
          s23: link('stage2', 'stage3', { label: 'execve' }),
          s34: link('stage3', 'stage4', { label: 'execve', fromSide: 'b', fromShift: 75, toSide: 'r', labelAt: 0.72 }),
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
        'Bernstein exec chains have two hard limits. First, handoff is one-way: once <code>execve(2)</code> wipes <code>checkauth</code> and <code>setuidgid</code>, <code>press-parse</code> cannot call back for root work.',
        'Second, while <code>sslserver</code> stays listening on port <code>443</code>, every connection pays fresh <code>fork(2)</code> and <code>execve(2)</code> overhead. That is cheap per upload, yet wasteful for 1,000 tiny requests.',
        'When a caller needs repeated two-way dialogue with a warm worker, a one-shot chain cannot carry the conversation.',
      ],
      callout: { kind: 'warn', text: 'One-shot chains shine at connection boundaries; high-rate request loops need a persistent worker instead.' },
      changes: ['~ sslserver tagged listening (stays active)', '~ checkauth and setuidgid dimmed (wiped from child RAM)', '~ qmail-lineage Bernstein chain → Bernstein chain tradeoffs'],
      metrics: { privLoc: 180, procs: 2, fds: { v: 3, tone: 'good' }, blast: { v: 'Spool only', tone: 'good' } },
      scene: scene(
        {
          stage1: stage1({ tags: [tag('listening', 'blue')] }),
          chainZone: chainZone({ tone: 'amber' }),
          stage2: stage2({ state: 'dim', tags: [tag('wiped', 'slate')] }),
          stage3: stage3({ state: 'dim', tags: [tag('wiped', 'slate')] }),
          stage4: stage4({ tags: [tag('one-way only', 'amber')] }),
          board: panel(400, 405, 'Bernstein chain tradeoffs', [
            '! one-way: no callback to root',
            '! fresh fork + execve per upload',
            '! no warm worker state kept',
            '# fix for loops: slave co-process',
          ]),
        },
        {
          s12: link('stage1', 'stage2', { label: 'plaintext', style: 'dashed', tone: 'blue' }),
          s23: link('stage2', 'stage3', { label: 'done', style: 'off' }),
          s34: link('stage3', 'stage4', { label: 'one-way', style: 'dashed', tone: 'amber', fromSide: 'b', fromShift: 75, toSide: 'r', labelAt: 0.72 }),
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
        'Both processes stay alive together, paying startup once. To avoid pipe deadlock, use a strict request/reply protocol: send one framed message, flush, then read the reply before sending again.',
      ],
      callout: { kind: 'tip', text: 'Two-way pipes deadlock if both sides block in <code>write(2)</code>: use a strict request/reply protocol (or <code>poll(2)</code>/<code>select(2)</code>).' },
      changes: ['− exec chain per connection, sslserver, checkauth, setuidgid, press-parse, Bernstein chain tradeoffs', '+ press-cli, ssh tunnel, press-worker, Chain vs co-process (TAOUP Ch. 7)', '~ Privileged LOC 180 → 0', '~ Blast radius Spool only → Worker user'],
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
          <li><b>Wrappers and tempfiles:</b> wrappers add site defaults (<code>.bak</code>, <code>umask</code>), while shellouts pass <code>TMPDIR</code> files to <code>EDITOR</code> via <code>fork(2)</code>, <code>execve(2)</code>, and <code>waitpid(2)</code>.</li>
          <li><b>Bernstein chaining:</b> <code>press-tls</code> keeps TLS while forking a plaintext pipe; child stages wire FDs (<code>dup2(2)</code>), drop root (<code>setgroups()</code>/<code>setgid()</code>/<code>setuid(2)</code>), and call <code>execve(2)</code>.</li>
          <li><b>Close extra FDs:</b> open descriptors survive <code>fork(2)</code> and <code>execve(2)</code>, so open secrets with <code>O_CLOEXEC</code> or call <code>close(2)</code> before forking.</li>
          <li><b>Slave co-processes:</b> when callers need warm two-way dialogue across many requests, spawn one persistent helper with a strict request/reply protocol (or <code>poll(2)</code>).</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>The IPC Spectrum: Sockets, Signals &amp; Shared Memory</b>. Choosing between pipes, tempfiles, signals, Unix domain sockets, TCP, and shared memory across processes.' },
      metrics: { privLoc: { v: 0, tone: 'good' }, procs: 2, fds: { v: 3, tone: 'good' }, blast: { v: 'Worker user', tone: 'good' } },
      scene: coprocScene,
    },
  ],
};
