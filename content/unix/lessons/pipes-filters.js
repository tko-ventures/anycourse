import { box, log, zone, panel, link, tag, mark, scene } from '../../../engine/kit.js';

// The Pressroom cast: source archive at top-left, pipeline stages across the middle,
// output summary at top-right, Terminal (FD 2) and explanation panel along the bottom.
const archive = (o = {}) => box(135, 60, 'archive.txt', { icon: 'file', tone: 'blue', sub: '27 MiB archive', ...o });
const summary = (o = {}) => box(665, 60, 'summary.txt', { icon: 'file', tone: 'blue', sub: 'alpha sum', ...o });

const ingest = (o = {}) => box(400, 215, 'press-ingest', { icon: 'code', tone: 'teal', sub: 'read().splitlines()', ...o });
const grepBox = (o = {}) => box(135, 224, 'grep', { icon: 'filter', tone: 'green', sub: 'filter alpha', ...o });
const awkBox = (o = {}) => box(665, 224, 'awk', { icon: 'filter', tone: 'green', sub: 'sum column 2', ...o });
const headBox = (o = {}) => box(665, 224, 'head -n 1', { icon: 'filter', tone: 'green', sub: 'first match', ...o });

const pipeBuf = (to, o = {}) => log(400, 224, 'pipe ring', {
  slots: 8,
  to,
  offsets: false,
  labelAt: 'top',
  tone: 'green',
  sub: '64 KiB kernel buffer',
  ...o,
});

const shellZone = (o = {}) => zone(400, 222, 720, 162, 'Shell (fork + pipe + dup2 + execve)', { tone: 'blue', ...o });
const term = (o = {}) => box(340, 405, 'Terminal', { icon: 'user', tone: 'slate', sub: 'FD 2 (stderr)', ...o });

const worker1 = (o = {}) => box(120, 115, 'worker-1', { icon: 'filter', tone: 'green', sub: 'write 3072 B (A)', ...o });
const worker2 = (o = {}) => box(120, 265, 'worker-2', { icon: 'filter', tone: 'amber', sub: 'write 5120 B (B)', ...o });

const fmtBox = (o = {}) => box(150, 200, 'press-fmt', { icon: 'filter', tone: 'red', state: 'hot', tags: [tag('blocked write', 'red')], ...o });
const lintBox = (o = {}) => box(650, 200, 'press-lint', { icon: 'filter', tone: 'red', state: 'hot', tags: [tag('blocked write', 'red')], ...o });

const steadyLinks = (o = {}) => ({
  a2g: link('archive', 'grepBox', { label: 'open() → FD 3', fromSide: 'b', toSide: 't', labelAt: 0.25, ...o.a2g }),
  g2p: link('grepBox', 'pipeBuf', { label: 'FD 1', ...o.g2p }),
  p2a: link('pipeBuf', 'awkBox', { label: 'FD 0', ...o.p2a }),
  a2s: link('awkBox', 'summary', { label: 'FD 1', fromSide: 't', toSide: 'b', labelAt: 0.75, ...o.a2s }),
});

const steadyScene = scene(
  {
    archive: archive(),
    grepBox: grepBox(),
    pipeBuf: pipeBuf(2, { sub: '16 KiB / 64 KiB ring' }),
    awkBox: awkBox(),
    summary: summary(),
    board: panel(400, 405, 'Kernel pipe ring buffer', [
      '+ F_GETPIPE_SZ = 65536 B (64 KiB)',
      '+ decouples producer & consumer',
      '+ fixed kernel RAM, never swaps',
      '# 16 KiB queued, 48 KiB free',
    ]),
  },
  steadyLinks(),
  [
    { path: ['a2g', 'g2p'], kind: 'line', rate: 1.2 },
    { path: ['p2a', 'a2s'], kind: 'line', rate: 1.2 },
  ],
);

export default {
  id: 'pipes-filters',
  title: 'Pipes, File Descriptors & Filter Pipelines',
  summary: 'How Unix wires processes via file descriptors, 64 KiB ring buffers, backpressure, PIPE_BUF, and SIGPIPE.',
  minutes: 11,
  level: 'beginner',
  metrics: [
    { key: 'ramMb', label: 'Peak RAM', unit: 'MiB', better: 'lower' },
    { key: 'pipeKb', label: 'Pipe fill', unit: 'KiB' },
    { key: 'writer', label: 'Writer state' },
    { key: 'exit', label: 'Exit status' },
  ],
  legend: ['line', 'bin', 'diag', 'sig', 'fail'],
  goals: [
    { text: 'Why loading whole files into memory crashes memory-capped workers', step: 2 },
    { text: 'How pipe(2) and dup2(2) connect standard FDs into streaming filters', step: 4 },
    { text: 'How a 64 KiB kernel ring buffer applies automatic backpressure', step: 6 },
    { text: 'Why writes within PIPE_BUF (4096 bytes) stay atomic across writers', step: 7 },
    { text: 'How SIGPIPE stops upstream writers with exit status 141', step: 8 },
    { text: 'Why bidirectional pipe cycles deadlock without lockstep or poll(2)', step: 10 },
  ],
  quiz: [
    {
      q: 'Switching Pressroom from Python <code>read().splitlines()</code> to <code>grep -F alpha | awk</code> on a 27 MiB file drops peak RAM from 155 MiB to 2.9 MiB. Why?',
      options: [
        'grep and awk share one memory-mapped copy of archive.txt',
        'Each filter processes small chunks and discards lines as it streams',
        'awk pauses until grep finishes scanning and closes stdout',
      ],
      answer: 1,
      why: 'Streaming filters hold only the current chunk or line in RAM instead of allocating in-memory lists for the entire 27 MiB file at once.',
    },
    {
      q: 'While wiring <code>grep | awk</code> with <code>pipe(2)</code> and <code>dup2(2)</code>, the shell forgets to close its own copy of the write FD. What happens when <code>grep</code> finishes?',
      options: [
        'awk hangs waiting for EOF because an open write FD still exists',
        'The kernel discards unread bytes and sends SIGPIPE to awk',
        'dup2 automatically closes every copy of the write FD on execve',
      ],
      answer: 0,
      why: 'A pipe delivers EOF to readers only when <b>every</b> copy of its write file descriptor closes. An unclosed write FD in the parent stalls downstream readers.',
    },
    {
      q: 'In <code>grep | awk</code>, <code>awk</code> pauses for ten seconds while flushing a slow disk write. What happens to <code>grep</code> once the 64 KiB pipe buffer fills?',
      options: [
        'grep keeps running and buffers unwritten lines in its own heap',
        'grep spins in a non-blocking write(2) retry loop until space opens',
        'The kernel blocks grep inside write(2) until awk drains space',
      ],
      answer: 2,
      why: 'Finite pipe capacity creates automatic <b>backpressure</b>. Once all 64 KiB fill, the kernel puts the writer to sleep inside <code>write(2)</code> with zero busy-waiting.',
    },
    {
      q: 'Two Pressroom workers share one pipe’s write FD. Worker A writes 2,048-byte records and Worker B writes 6,144-byte records. Which worker’s writes can split mid-record?',
      options: [
        'Worker A, because writes under 4096 bytes are never buffered',
        'Neither worker, because the kernel locks the pipe per write call',
        'Both workers equally, since Linux only locks single-byte writes',
        'Worker B, because 6,144 bytes exceeds the 4096-byte PIPE_BUF limit',
      ],
      answer: 3,
      why: 'On Linux, <code>PIPE_BUF</code> is <code>4096</code> bytes. Any single <code>write(2)</code> up to <code>PIPE_BUF</code> stays atomic; larger writes can interleave with other writers.',
    },
    {
      q: 'In bash with <code>set -o pipefail</code>, <code>grep alpha archive.txt | head -n 1</code> prints the first match and exits <code>141</code>. Why did it report 141?',
      options: [
        'head -n 1 exited 141 because archive.txt held too many lines',
        'grep received SIGPIPE (signal 13) after head closed its read FD',
        'The 64 KiB pipe ring buffer deadlocked between grep and head',
      ],
      answer: 1,
      why: 'Once <code>head -n 1</code> reads one line and exits, zero readers remain on the pipe. The next write triggers <code>SIGPIPE</code> (signal <code>13</code>), which shells report as <code>128 + 13 = 141</code>.',
    },
  ],
  steps: [
    {
      short: 'Load-all',
      chapter: 'setup',
      title: 'Loading a small input into a list',
      body: [
        'Pressroom’s nightly job runs <code>press-ingest</code>. It calls <code>read().splitlines()</code> to load every line into RAM before summing column 2.',
        'In this example, a 1 MiB daily export uses 18 MiB peak RAM. It fits inside the 128 MiB limit and exits <code>0</code>, though every line stays pinned in memory.',
      ],
      callout: { kind: 'insight', text: 'Batch scripts that materialize whole files in memory look fine on small test inputs.' },
      metrics: { ramMb: 18, pipeKb: null, writer: 'Running', exit: '0' },
      scene: scene(
        {
          archive: archive({ sub: '1 MiB daily' }),
          ingest: ingest({ load: 0.14 }),
          summary: summary(),
          board: panel(400, 405, 'Load-all in RAM (1 MiB input)', [
            '  data = open(f).read().splitlines()',
            '+ fits in 128 MiB cap (18 MiB)',
            '# fast on tiny daily drafts',
          ]),
        },
        {
          a2i: link('archive', 'ingest', { label: 'read all', fromSide: 'b', toSide: 'l' }),
          i2s: link('ingest', 'summary', { label: 'write', fromSide: 'r', toSide: 'b' }),
        },
        [
          { path: ['a2i'], kind: 'bin', rate: 0.9 },
          { path: ['i2s'], kind: 'line', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'OOM crash',
      chapter: 'problem',
      title: 'Loading whole files crashes capped workers',
      body: [
        'At month-end, a 27 MiB archive arrives. Materializing every line as an in-memory object multiplies footprint several times over.',
        'In our Linux lab measurement on a 27 MiB text input, Python <code>read().splitlines()</code> hits <code>158,572 KiB</code> RSS (about 155 MiB). Inside a 128 MiB worker container, the kernel sends <code>SIGKILL</code> for OOM.',
      ],
      callout: { kind: 'warn', text: 'Holding all input in RAM couples memory usage to file size, even when the job only computes one running sum.' },
      changes: ['~ archive.txt grows 1 MiB → 27 MiB', '~ press-ingest OOM killed by SIGKILL', '+ Memory limit exceeded panel', '~ Peak RAM 18 → 155 MiB', '~ Writer state Running → Killed', '~ Exit status 0 → OOM'],
      metrics: { ramMb: { v: 155, tone: 'bad' }, pipeKb: null, writer: { v: 'Killed', tone: 'bad' }, exit: { v: 'OOM', tone: 'bad' } },
      scene: scene(
        {
          archive: archive(),
          ingest: ingest({ tone: 'red', state: 'down', load: 1, sub: '155 MiB RSS!', tags: [tag('OOM killed', 'red')] }),
          summary: summary({ state: 'dim', tags: [tag('no output', 'red')] }),
          board: panel(400, 405, 'Memory limit exceeded', [
            '! 27 MiB file -> 155 MiB RSS',
            '! 158,572 KiB RSS in Linux lab',
            '! exceeds 128 MiB worker cap',
            '! kernel sends SIGKILL (OOM)',
          ]),
        },
        {
          a2i: link('archive', 'ingest', { label: 'read all', tone: 'red', fromSide: 'b', toSide: 'l' }),
          i2s: link('ingest', 'summary', { label: 'write', style: 'off', fromSide: 'r', toSide: 'b' }),
        },
        [{ path: ['a2i'], kind: 'bin', rate: 1.5 }],
      ),
    },
    {
      short: 'Stream pipe',
      chapter: 'solution',
      title: 'Connect streaming filters with a kernel pipe',
      body: [
        'Replace the load-all script with two composable filters: <code>grep -F alpha archive.txt | awk \'{s+=$2} END{print s}\'</code>. This applies the Rule of Composition.',
        'A <span class="term">pipe</span> is a unidirectional byte channel managed by the kernel that feeds one process’s <code>stdout</code> directly into the next process’s <code>stdin</code>.',
        'On the exact same 27 MiB input in our Linux lab, streaming <code>grep | awk</code> holds just 2.9 MiB RSS (<code>2,984 KiB</code>). Peak RAM stays flat from start to finish.',
      ],
      callout: { kind: 'insight', text: 'Streaming turns memory from <code>O(file size)</code> into <code>O(1)</code>: 155 MiB drops to 2.9 MiB on the same 27 MiB file.' },
      changes: ['− press-ingest & Memory limit exceeded', '+ grep, pipe ring, awk', '+ Lab RSS comparison', '~ Peak RAM 155 → 2.9 MiB', '~ Pipe fill 8 KiB', '~ Writer state Killed → Streaming', '~ Exit status OOM → 0'],
      metrics: { ramMb: { v: 2.9, tone: 'good' }, pipeKb: 8, writer: 'Streaming', exit: '0' },
      scene: scene(
        {
          archive: archive(),
          grepBox: grepBox(),
          pipeBuf: pipeBuf(1, { sub: '8 KiB / 64 KiB ring' }),
          awkBox: awkBox(),
          summary: summary(),
          board: panel(400, 405, 'Lab RSS comparison (27 MiB file)', [
            '! load-all:  158,572 KiB (~155 MiB)',
            '+ grep|awk:    2,984 KiB (~2.9 MiB)',
            '+ 53x lower peak memory footprint',
            '# lines stream chunk by chunk',
          ]),
        },
        steadyLinks(),
        [
          { path: ['a2g', 'g2p'], kind: 'line', rate: 1.2 },
          { path: ['p2a', 'a2s'], kind: 'line', rate: 1.2 },
        ],
      ),
    },
    {
      short: 'FD wiring',
      chapter: 'technique',
      title: 'How pipe(2), dup2(2), and execve(2) wire FDs',
      body: [
        'Before starting the filters, the shell calls <code>pipe(2)</code> to get a <code>[read_fd, write_fd]</code> pair, then calls <code>fork(2)</code> twice.',
        'Inside <code>grep</code>, <code>dup2(2)</code> binds <code>write_fd</code> onto FD <code>1</code> (<code>stdout</code>). Inside <code>awk</code>, <code>dup2(2)</code> binds <code>read_fd</code> onto FD <code>0</code> (<code>stdin</code>).',
        'Both keep FD <code>2</code> (<code>stderr</code>) on the Terminal and close unused pipe ends. The parent shell closes both of its copies too; otherwise <code>awk</code> never sees EOF.',
        'Each child then calls <code>execve(2)</code>, which preserves open FDs. Because <code>grep</code> received a filename argument, it opens <code>archive.txt</code> on FD <code>3</code>.',
      ],
      callout: { kind: 'tip', text: 'Closing unused pipe FDs is mandatory: a reader only sees EOF after <b>every</b> copy of the write FD closes.' },
      changes: ['+ Shell (fork + pipe + dup2 + execve) zone', '+ Terminal (FD 2 / stderr)', '~ Lab RSS comparison → Syscall wiring sequence', '~ Writer state Streaming → FD 1 → pipe'],
      metrics: { ramMb: { v: 2.9, tone: 'good' }, pipeKb: 8, writer: 'FD 1 → pipe', exit: '0' },
      scene: scene(
        {
          shell: shellZone(),
          archive: archive(),
          grepBox: grepBox({ sub: 'FD 1 = pipe[1]' }),
          pipeBuf: pipeBuf(1, { sub: 'read_fd ↔ write_fd' }),
          awkBox: awkBox({ sub: 'FD 0 = pipe[0]' }),
          summary: summary(),
          term: term(),
          board: panel(620, 405, 'Syscall wiring sequence', [
            '1. pipe(fds) -> [r, w]',
            '2. grep: dup2(w, 1), close(r, w)',
            '3. awk:  dup2(r, 0), close(r, w)',
            '4. execve() keeps FDs 0, 1, 2',
            '5. shell: close(r, w)',
          ]),
        },
        {
          ...steadyLinks(),
          g2e: link('grepBox', 'term', { label: 'FD 2', tone: 'amber', fromSide: 'b', toSide: 't', toShift: -16, mid: 0.35, labelAt: 0.45 }),
          a2e: link('awkBox', 'term', { label: 'FD 2', tone: 'amber', style: 'dashed', fromSide: 'b', toSide: 't', toShift: 16, mid: 0.22, labelAt: 0.3 }),
        },
        [
          { path: ['a2g', 'g2p', 'p2a', 'a2s'], kind: 'line', rate: 1.1 },
          { path: ['g2e'], kind: 'diag', rate: 0.45 },
        ],
      ),
    },
    {
      short: 'Ring buffer',
      chapter: 'technique',
      title: 'Inside the 64 KiB kernel ring buffer',
      body: [
        'Neither <code>grep</code> nor <code>awk</code> touches disk between stages. On Linux, the default pipe ring buffer holds <code>64 KiB</code> (<code>65,536</code> bytes, checked via <code>fcntl(2)</code> <code>F_GETPIPE_SZ</code>) in kernel RAM.',
        'At steady pace, maybe <code>16 KiB</code> sits queued inside that <code>64 KiB</code> ring while <code>48 KiB</code> stays free. Small bursts in <code>grep</code> drain smoothly without growing process memory.',
      ],
      callout: { kind: 'tip', text: 'Because the buffer lives inside the kernel and stays capped at <code>64 KiB</code>, pipeline memory never balloons with input size.' },
      changes: ['− Shell zone, Terminal, Syscall wiring sequence', '+ Kernel pipe ring buffer', '~ Pipe fill 8 → 16 KiB', '~ Writer state FD 1 → pipe → Streaming'],
      metrics: { ramMb: { v: 2.9, tone: 'good' }, pipeKb: 16, writer: 'Streaming', exit: '0' },
      scene: steadyScene,
    },
    {
      short: 'Backpressure',
      chapter: 'technique',
      title: 'A full ring buffer applies backpressure',
      body: [
        'Suppose <code>awk</code> slows down while flushing output to a busy disk. Unread bytes pile up until the pipe ring buffer hits all 64 KiB.',
        '<span class="term">Backpressure</span> is flow control where a full downstream buffer stalls the upstream writer until space opens.',
        'With 0 bytes free, the kernel puts <code>grep</code> to sleep inside <code>write(2)</code> at zero CPU spin. As soon as <code>awk</code> reads a chunk, <code>grep</code> wakes and resumes.',
      ],
      callout: { kind: 'insight', text: 'Pipes enforce bounded queues automatically: a fast producer cannot outrun a slow consumer and exhaust RAM.' },
      changes: ['~ Pipe ring hits 64 KiB full', '~ grep blocked inside write(2)', '~ awk slowed downstream', '~ Pipe fill 16 → 64 KiB', '~ Writer state Streaming → Blocked'],
      metrics: { ramMb: { v: 2.9, tone: 'good' }, pipeKb: { v: 64, tone: 'warn' }, writer: { v: 'Blocked', tone: 'warn' }, exit: '0' },
      scene: scene(
        {
          archive: archive(),
          grepBox: grepBox({ tone: 'amber', sub: 'sleeping in write(2)', tags: [tag('blocked', 'amber')] }),
          pipeBuf: pipeBuf(8, { tone: 'amber', cells: { '0-7': 'hot' }, sub: '64 KiB / 64 KiB · FULL' }),
          awkBox: awkBox({ tone: 'amber', sub: 'slow drain', tags: [tag('slow reader', 'amber')] }),
          summary: summary(),
          board: panel(400, 405, 'Automatic backpressure', [
            '! ring buffer full (64 / 64 KiB)',
            '> kernel sleeps grep in write(2)',
            '+ 0% CPU spin, Peak RAM still 2.9 MiB',
            '+ wakes grep when awk calls read(2)',
          ]),
        },
        steadyLinks({
          g2p: { tone: 'amber', label: 'blocked' },
          p2a: { tone: 'amber', label: 'slow read' },
        }),
        [
          { path: ['g2p'], kind: 'diag', rate: 0.45 },
          { path: ['p2a', 'a2s'], kind: 'line', rate: 0.45 },
        ],
      ),
    },
    {
      short: 'PIPE_BUF',
      chapter: 'technique',
      title: 'Atomic writes up to PIPE_BUF',
      body: [
        'Now two workers share one pipe write FD. <span class="term">PIPE_BUF</span> is the POSIX limit up to which a single <code>write(2)</code> to a pipe will never interleave with another writer’s bytes.',
        'On Linux, <code>PIPE_BUF</code> is <code>4096</code> bytes (4 KiB; POSIX guarantees at least 512 bytes).',
        'Worker 1’s 3,072-byte record (<code>A</code>) stays intact. Worker 2’s 5,120-byte write exceeds 4096 bytes, so the kernel may split it around <code>A</code>.',
        'On Linux, that interleaving typically happens when the writer must wait for buffer space.',
      ],
      callout: { kind: 'tip', text: 'Keep shared-pipe log lines or framed messages at or under <code>4096</code> bytes so concurrent writers never tear records in half.' },
      changes: ['− archive.txt, grep, Automatic backpressure', '+ worker-1, worker-2, Atomicity limit', '~ Pipe fill 64 → 8 KiB', '~ Writer state Blocked → 2 writers'],
      metrics: { ramMb: { v: 2.9, tone: 'good' }, pipeKb: 8, writer: '2 writers', exit: '0' },
      scene: scene(
        {
          worker1: worker1(),
          worker2: worker2(),
          pipeBuf: pipeBuf(8, {
            x: 410,
            y: 190,
            keys: 'BBAAABBB',
            cells: { '0-1': 'hot', '5-7': 'hot' },
            sub: 'A (3 KiB) intact · B (5 KiB) split',
          }),
          awkBox: awkBox({ x: 665, y: 190, sub: 'reads stream' }),
          summary: summary({ y: 68 }),
          board: panel(400, 405, 'Atomicity limit: PIPE_BUF', [
            '+ <= 4096 B (PIPE_BUF): atomic',
            '+ POSIX minimum guarantee: 512 B',
            '! > 4096 B: writes can interleave',
            '# 3 KiB A intact; 5 KiB B split',
          ]),
        },
        {
          w1p: link('worker1', 'pipeBuf', { label: '<= 4096 B', fromSide: 'r', toSide: 'l', toShift: -10, labelAt: 0.6 }),
          w2p: link('worker2', 'pipeBuf', { label: '> 4096 B', tone: 'amber', fromSide: 'r', toSide: 'l', toShift: 10, labelAt: 0.6 }),
          p2a: link('pipeBuf', 'awkBox', { label: 'FD 0' }),
          a2s: link('awkBox', 'summary', { label: 'FD 1', fromSide: 't', toSide: 'b', labelAt: 0.55 }),
        },
        [
          { path: ['w1p'], kind: 'line', keys: ['A'], rate: 1 },
          { path: ['w2p'], kind: 'diag', keys: ['B'], rate: 1 },
          { path: ['p2a', 'a2s'], kind: 'line', keys: ['B', 'A', 'B'], rate: 1.2 },
        ],
      ),
    },
    {
      short: 'SIGPIPE',
      chapter: 'insight',
      title: 'Closing early triggers SIGPIPE',
      body: [
        'Suppose an operator swaps <code>awk</code> for <code>head -n 1</code> to grab only the first matching line. Once <code>head</code> reads line 1, it closes FD <code>0</code> and exits <code>0</code>.',
        '<span class="term">SIGPIPE</span> is signal <code>13</code>, sent by the kernel when a process writes to a pipe with zero remaining readers.',
        'Instead of scanning all 27 MiB, <code>grep</code> stops on <code>SIGPIPE</code> with an exit status of <code>141</code> (<code>128 + 13</code>). In a default shell, <code>${PIPESTATUS[0]}</code> is <code>141</code> while <code>$?</code> returns <code>head</code>’s <code>0</code>.',
      ],
      callout: { kind: 'insight', text: '<code>SIGPIPE</code> is why <code>yes | head -n 1</code> finishes in milliseconds: the kernel kills the infinite writer as soon as the reader leaves.' },
      changes: ['− worker-1, worker-2, awk, Atomicity limit', '+ archive.txt, grep, head -n 1, SIGPIPE early stop', '~ Pipe fill 8 → 0 KiB', '~ Writer state 2 writers → SIGPIPE', '~ Exit status 0 → 0 (grep 141)'],
      metrics: { ramMb: { v: 2.9, tone: 'good' }, pipeKb: 0, writer: { v: 'SIGPIPE', tone: 'warn' }, exit: '0 (grep 141)' },
      scene: scene(
        {
          archive: archive(),
          grepBox: grepBox({ tone: 'red', state: 'down', sub: 'killed on write(2)', tags: [tag('SIGPIPE (13)', 'red')] }),
          pipeBuf: pipeBuf(8, { tone: 'red', state: 'down', cells: { '0-7': 'gone' }, sub: '0 readers left' }),
          headBox: headBox({ tags: [tag('closed FD 0', 'amber')] }),
          summary: summary({ sub: '1st line only' }),
          board: panel(400, 405, 'SIGPIPE early stop', [
            '+ head -n 1 reads 1 line, exits 0',
            '! pipe has 0 open read FDs',
            '! grep write(2) gets SIGPIPE (13)',
            '# PIPESTATUS=[141, 0], $? is 0',
          ]),
        },
        {
          a2g: link('archive', 'grepBox', { label: 'open() → FD 3', style: 'off', fromSide: 'b', toSide: 't', labelAt: 0.25 }),
          g2p: link('grepBox', 'pipeBuf', { label: 'SIGPIPE', style: 'fail' }),
          p2h: link('pipeBuf', 'headBox', { label: 'closed', style: 'off' }),
          h2s: link('headBox', 'summary', { label: '1 line', fromSide: 't', toSide: 'b', labelAt: 0.75 }),
        },
        [{ path: ['g2p'], kind: 'sig', rate: 1 }],
      ),
    },
    {
      short: 'Exit 141',
      chapter: 'tradeoff',
      title: 'Why exit 141 trips pipefail scripts',
      body: [
        'Under <code>set -o pipefail</code>, bash surfaces any non-zero stage instead of masking it behind <code>head</code>. Then <code>SIGPIPE</code> makes the pipeline return exit code <code>141</code> (<code>128 + 13</code>).',
        'A writer only sees <code>EPIPE</code> if it ignores <code>SIGPIPE</code>, and most tools then exit non-zero (<code>grep</code> exits <code>2</code>). For stock tools, check <code>PIPESTATUS</code> and allow <code>141</code> only upstream of <code>head</code>.',
      ],
      callout: { kind: 'warn', text: 'Do not disable <code>pipefail</code> or trap <code>SIGPIPE</code>. Check <code>PIPESTATUS</code> to allow <code>141</code> before <code>head</code> while real errors still fail.' },
      changes: ['+ Shell (set -o pipefail) zone', '− SIGPIPE early stop', '+ Handling exit 141 in scripts', '~ Writer state SIGPIPE → 141 allowed', '~ Exit status 0 (grep 141) → 141'],
      metrics: { ramMb: { v: 2.9, tone: 'good' }, pipeKb: 0, writer: { v: '141 allowed', tone: 'good' }, exit: { v: '141', tone: 'warn' } },
      scene: scene(
        {
          shell: shellZone({ label: 'Shell (set -o pipefail)', tone: 'amber', sub: 'PIPESTATUS: [141, 0]' }),
          archive: archive(),
          grepBox: grepBox({ tone: 'amber', sub: 'exit 141 allowed', tags: [tag('SIGPIPE (13)', 'amber')] }),
          pipeBuf: pipeBuf(8, { tone: 'slate', state: 'dim', cells: { '0-7': 'gone' }, sub: '0 readers left' }),
          headBox: headBox({ tags: [tag('exit 0', 'green')] }),
          summary: summary({ sub: '1st line only' }),
          board: panel(400, 405, 'Handling exit 141 in scripts', [
            '! set -o pipefail returns 141',
            '! ignore SIGPIPE: EPIPE exits 2',
            '+ check PIPESTATUS, allow 141',
            '# real errors (exit 2) still fail',
          ]),
        },
        {
          a2g: link('archive', 'grepBox', { label: 'open() → FD 3', style: 'dashed', fromSide: 'b', toSide: 't', labelAt: 0.25 }),
          g2p: link('grepBox', 'pipeBuf', { label: 'SIGPIPE', tone: 'amber', style: 'dashed' }),
          p2h: link('pipeBuf', 'headBox', { label: 'closed', style: 'off' }),
          h2s: link('headBox', 'summary', { label: '1 line', fromSide: 't', toSide: 'b', labelAt: 0.75 }),
        },
        [{ path: ['g2p'], kind: 'sig', rate: 0.7 }],
      ),
    },
    {
      short: 'Deadlock',
      chapter: 'tradeoff',
      title: 'Bidirectional pipe cycles deadlock',
      body: [
        'Pipelines work cleanly because they form one-way directed acyclic graphs. Wiring two processes together with two pipes in a loop can hang forever.',
        'Suppose <code>press-fmt</code> and <code>press-lint</code> both write over 64 KiB before calling <code>read(2)</code>. Both pipes fill, and both writers block in <code>write(2)</code> waiting for the other to drain.',
      ],
      callout: { kind: 'warn', text: 'Two-way pipes need a lockstep request/reply protocol, event-driven multiplexing with <code>poll(2)</code> or <code>select(2)</code>, or a one-way chain.' },
      changes: ['− Shell zone, archive.txt, grep, pipe ring, head -n 1, summary.txt, Handling exit 141 in scripts', '+ press-fmt, press-lint, pipe A→B, pipe B→A, Bidirectional pipe deadlock', '~ Pipe fill 0 → 64 KiB', '~ Writer state 141 allowed → Deadlocked', '~ Exit status 141 → Hung'],
      metrics: { ramMb: { v: 2.9, tone: 'good' }, pipeKb: { v: 64, tone: 'bad' }, writer: { v: 'Deadlocked', tone: 'bad' }, exit: { v: 'Hung', tone: 'bad' } },
      scene: scene(
        {
          fmtBox: fmtBox(),
          pipeFwd: log(400, 105, 'pipe A→B', { slots: 8, to: 8, offsets: false, labelAt: 'top', cells: { '0-7': 'hot' }, tone: 'red', sub: '64 KiB FULL' }),
          pipeRev: log(400, 275, 'pipe B→A', { slots: 8, to: 8, offsets: false, labelAt: 'top', cells: { '0-7': 'hot' }, tone: 'red', sub: '64 KiB FULL' }),
          lintBox: lintBox(),
          board: panel(400, 415, 'Bidirectional pipe deadlock', [
            '! both pipes hit 64 KiB capacity',
            '! both block in write(2) first',
            '! neither calls read(2) to drain',
            '# fix: lockstep, poll(2), or DAG',
          ]),
        },
        {
          f2p: link('fmtBox', 'pipeFwd', { label: 'write blocked', style: 'fail', fromSide: 't', toSide: 'l' }),
          p2l: link('pipeFwd', 'lintBox', { label: 'unread', style: 'off', fromSide: 'r', toSide: 't' }),
          l2p: link('lintBox', 'pipeRev', { label: 'write blocked', style: 'fail', fromSide: 'b', toSide: 'r' }),
          p2f: link('pipeRev', 'fmtBox', { label: 'unread', style: 'off', fromSide: 'l', toSide: 'b' }),
        },
        [
          { path: ['f2p'], kind: 'fail', rate: 0.8 },
          { path: ['l2p'], kind: 'fail', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Pipes, FDs and filter pipelines',
      body: [
        `<ul class="takeaways">
          <li><b>Streaming saves RAM:</b> chaining filters dropped 27 MiB processing from 155 MiB load-all RSS to 2.9 MiB.</li>
          <li><b>FD plumbing:</b> shells call <code>pipe(2)</code>, <code>dup2(2)</code>, and <code>execve(2)</code> across FDs <code>0</code>, <code>1</code>, and <code>2</code>, closing all unused ends (including the parent’s) for EOF.</li>
          <li><b>Bounded backpressure:</b> the 64 KiB kernel ring buffer automatically blocks fast writers in <code>write(2)</code> when readers slow.</li>
          <li><b>Atomic writes:</b> single pipe writes up to <code>PIPE_BUF</code> (4096 bytes on Linux; 512 bytes POSIX min) never interleave.</li>
          <li><b>One-way lifecycle:</b> closing read ends raises <code>SIGPIPE</code> (signal 13, exit status 141), and cyclic blocking pipes deadlock without lockstep or <code>poll(2)</code>.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Wrappers, Co-Processes &amp; Bernstein Chaining</b>. How short-lived privilege wrappers hand open FDs across <code>execve(2)</code> to isolate untrusted parsers.' },
      changes: ['− press-fmt, press-lint, pipe A→B, pipe B→A, Bidirectional pipe deadlock', '+ archive.txt, grep, pipe ring, awk, summary.txt, Kernel pipe ring buffer', '~ Pipe fill 64 → 16 KiB', '~ Writer state Deadlocked → Streaming', '~ Exit status Hung → 0'],
      metrics: { ramMb: { v: 2.9, tone: 'good' }, pipeKb: 16, writer: 'Streaming', exit: '0' },
      scene: steadyScene,
    },
  ],
};
