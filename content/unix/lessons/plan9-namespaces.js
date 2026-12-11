import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// The Pressroom cast: author workers on the left inside either one global / namespace
// or isolated per-process mount zones, system interface routers in the center,
// and files, network stacks, displays, and /proc / FUSE targets on the right.
const globalNs = (o = {}) => zone(145, 205, 256, 310, 'Global / namespace', { tone: 'slate', sub: 'shared tree', ...o });
const nsA = (label = 'proc A namespace', o = {}) => zone(145, 112, 256, 144, label, { tone: 'teal', sub: 'private /', ...o });
const nsB = (label = 'proc B namespace', o = {}) => zone(145, 292, 256, 144, label, { tone: 'blue', sub: 'private /', ...o });

const procA = (y = 125, label = 'press-worker A', o = {}) => box(145, y, label, { icon: 'code', tone: 'teal', sub: 'staging job', ...o });
const procB = (y = 285, label = 'press-worker B', o = {}) => box(145, y, label, { icon: 'gear', tone: 'teal', sub: 'prod job', ...o });

const fileApi = (o = {}) => box(405, 75, 'open(2) / read(2)', { icon: 'file', tone: 'blue', sub: 'byte stream', ...o });
const sockApi = (o = {}) => box(405, 195, 'socket(2)', { icon: 'service', tone: 'orange', sub: 'BSD net API', ...o });
const ioctlApi = (label = 'ioctl(2)', o = {}) => box(405, 315, label, { icon: 'gear', tone: 'amber', sub: 'device opcodes', ...o });

const p9Router = (y = 200, label = 'Plan 9 file layer', o = {}) => box(405, y, label, { icon: 'split', tone: 'teal', sub: 'open · read · write', ...o });
const utf8Filter = (o = {}) => box(405, 80, 'UTF-8 stream', { icon: 'filter', tone: 'green', sub: 'Plan 9 · 1992', ...o });

const linuxVfs = (o = {}) => box(405, 140, 'Linux VFS', { icon: 'split', tone: 'blue', sub: '/proc + FUSE', ...o });
const fastApi = (o = {}) => box(405, 305, 'socket / ioctl', { icon: 'gear', tone: 'amber', sub: 'kernel fast path', ...o });

const filesRes = (label = '/var/press', o = {}) => box(675, 75, label, { icon: 'file', tone: 'blue', sub: 'local files', ...o });
const netRes = (label = 'Network peer', o = {}) => box(675, 195, label, { icon: 'service', tone: 'orange', sub: 'TCP stream', ...o });
const uiRes = (label = 'Display & TTY', o = {}) => box(675, 315, label, { icon: 'layers', tone: 'violet', sub: 'terminal / X11', ...o });

const ftpStg = (o = {}) => box(675, 65, 'Staging ftpfs', { icon: 'file', tone: 'blue', sub: '9P file server', ...o });
const ftpProd = (o = {}) => box(675, 155, 'Prod ftpfs', { icon: 'file', tone: 'teal', sub: '9P file server', ...o });
const netP9 = (o = {}) => box(675, 245, '/net/tcp', { icon: 'service', tone: 'orange', sub: '9P file server', ...o });
const uiP9 = (o = {}) => box(675, 335, '/dev/draw', { icon: 'layers', tone: 'violet', sub: '9P file server', ...o });

const fuseRes = (o = {}) => box(675, 75, 'FUSE daemon', { icon: 'file', tone: 'blue', sub: 'user-space tree', ...o });
const procRes = (o = {}) => box(675, 195, '/proc/self/*', { icon: 'search', tone: 'pink', sub: 'kernel state files', ...o });

const linuxLabSteadyScene = scene(
  {
    nsA: nsA('unshare --mount A', { sub: 'isolated /' }),
    nsB: nsB('unshare --mount B', { sub: 'host untouched' }),
    procA: procA(120, 'press-worker A', { sub: 'isolated tmpfs' }),
    procB: procB(300, 'press-worker B', { sub: 'host namespace' }),
    vfs: linuxVfs({ sub: 'per-proc mountinfo' }),
    fastApi: fastApi(),
    fuseFs: fuseRes({ label: 'FUSE + tmpfs', sub: '/tmp/ns_mnt', tags: [tag('isolated', 'green')] }),
    procFs: procRes({ sub: '/proc/self/mountinfo', tags: [tag('verified', 'green')] }),
    net: netRes('TCP / TTY', { y: 305, sub: 'socket + ioctl' }),
    board: panel(440, 436, 'Lab: unshare --mount (6.10.14)', [
      '> mount -t tmpfs /tmp/ns_mnt',
      '+ isolated_tmpfs_mounted=yes',
      '+ visible in /proc/self/mountinfo',
      '# OCI containers build on this',
    ]),
  },
  {
    aVfs: link('procA', 'vfs', { label: 'VFS', mid: 0.40, labelAt: 0.35 }),
    bVfs: link('procB', 'vfs', { label: 'VFS', toShift: 12, mid: 0.65, labelAt: 0.48 }),
    bFast: link('procB', 'fastApi', { label: 'syscall' }),
    vfsFuse: link('vfs', 'fuseFs', { label: 'FUSE', labelAt: 0.62 }),
    vfsProc: link('vfs', 'procFs', { label: 'read', labelAt: 0.62 }),
    fastNet: link('fastApi', 'net', { label: 'ioctl/sock' }),
  },
  [
    { path: ['aVfs', 'vfsFuse'], kind: 'diag', rate: 0.9 },
    { path: ['aVfs', 'vfsProc'], kind: 'line', rate: 0.8 },
    { path: ['bVfs', 'vfsProc'], kind: 'line', rate: 0.7 },
    { path: ['bFast', 'fastNet'], kind: 'cmd', rate: 0.8 },
  ],
);

export default {
  id: 'plan9-namespaces',
  title: 'Plan 9 & Everything Is Truly a File',
  summary: 'Plan 9 unified networks, GUIs, and FTP into 9P file trees and private namespaces that shape Linux today.',
  minutes: 10,
  level: 'intermediate',
  metrics: [
    { key: 'adHoc', label: 'Custom syscalls', better: 'lower' },
    { key: 'conflicts', label: 'Global conflicts', better: 'lower' },
    { key: 'toolsWork', label: 'Tool uniformity' },
    { key: 'isolated', label: 'Mount isolation' },
  ],
  legend: [
    ['cmd', '9P / syscall call'],
    ['line', 'file / UTF-8 stream'],
    ['diag', 'mount / namespace op'],
    ['fail', 'mount clash / error'],
  ],
  goals: [
    { text: 'Why ad-hoc syscalls and one global namespace collide', step: 2 },
    { text: 'How Plan 9 unifies files, networks, and displays into file trees', step: 3 },
    { text: 'How the 9P protocol turns every service into a file server', step: 4 },
    { text: 'How per-process private namespaces prevent mount collisions', step: 5 },
    { text: 'How Linux /proc and FUSE adopted Plan 9 file trees', step: 8 },
    { text: 'How unshare(2) mount namespaces isolate processes today', step: 9 },
  ],
  quiz: [
    {
      q: 'Why can <code>cat</code> and <code>grep</code> inspect an active network connection on Plan 9 while failing on classic Unix sockets?',
      options: [
        'Plan 9 links a built-in TCP parser directly inside every shell binary',
        'Plan 9 exposes /net as readable file trees instead of separate socket(2) APIs',
        'Classic Unix blocks all text utilities from reading file descriptors above 2',
        'Plan 9 translates every terminal pipeline into an ioctl(2) device command',
      ],
      answer: 1,
      why: 'In Plan 9, the network stack runs as a file server mounted at /net, so ordinary file operations work on connections without a separate socket API.',
    },
    {
      q: 'Two Pressroom workers both read <code>/n/ftp/draft.md</code> at the same time, yet worker A hits staging and worker B hits production. What makes this work?',
      options: [
        'The kernel rewrites filenames inside the remote FTP server automatically',
        'Each worker uses a different ioctl(2) opcode to select its destination host',
        'UTF-8 encoding strips the staging prefix before the TCP socket connects',
        'Each process builds its own private namespace mapping /n/ftp to its server',
      ],
      answer: 3,
      why: 'With per-process private namespaces, two processes can mount completely different servers at the exact same path with zero global collision.',
    },
    {
      q: 'Why does a high-frequency preview canvas drawing over <code>/dev/draw</code> face higher overhead than shared-memory rendering?',
      options: [
        'Walking virtual file paths and framing 9P RPCs adds round-trip cost on tiny updates',
        'Private namespaces copy the entire root filesystem on every single write(2)',
        'UTF-8 characters require three bytes per pixel in Plan 9 window buffers',
        'FUSE daemons disable kernel page caching for all open file descriptors',
      ],
      answer: 0,
      why: 'Turning every operation into file-tree traversal and 9P RPC messages buys uniformity, at the cost of extra message framing on tight update loops.',
    },
    {
      q: 'In the Linux lab, a child shell runs <code>unshare --mount</code> and mounts a <code>tmpfs</code> at <code>/tmp/ns_mnt</code>, confirmed in its <code>/proc/self/mountinfo</code>. What does a separate host shell see?',
      options: [
        'The same tmpfs mount, because /proc exposes one global kernel mount table',
        'A read-only FUSE mirror that vanishes as soon as the child closes stdout',
        'No tmpfs at /tmp/ns_mnt, because the mount lives only in the child’s namespace',
        'A kernel EBUSY error until the host unmounts /tmp across every process',
      ],
      answer: 2,
      why: '<code>unshare(2)</code> detaches the child’s mount table from the parent, so mounts inside that namespace stay invisible to the host and other containers.',
    },
  ],
  steps: [
    {
      short: 'Exceptions',
      chapter: 'setup',
      title: 'Unix starts with files, then adds exceptions',
      body: [
        'Unix’s founding metaphor is “everything is a file”: bytes flow through <code>open(2)</code>, <code>read(2)</code>, <code>write(2)</code>, and <code>close(2)</code>. Pressroom reads source drafts cleanly through <code>/var/press</code>.',
        'Yet networking and terminals broke that rule. Pressroom must call <code>socket(2)</code> for TCP peers and <code>ioctl(2)</code> for TTY control, leaving 2 custom syscall families outside the file tree.',
      ],
      callout: { kind: 'insight', text: 'TAOUP Ch. 20 notes that Unix never finished “everything is a file”: sockets and device controls became separate worlds.' },
      metrics: { adHoc: 2, conflicts: 0, toolsWork: 'Files only', isolated: 'Global /' },
      scene: scene(
        {
          globalNs: globalNs(),
          procA: procA(195, 'press-core', { sub: 'author pipeline' }),
          fileApi: fileApi(),
          sockApi: sockApi(),
          ioctlApi: ioctlApi(),
          files: filesRes(),
          net: netRes(),
          ui: uiRes(),
          board: panel(440, 436, 'Unix I/O exceptions', [
            '+ files  → open / read / write',
            '# net    → socket(2) + connect',
            '# tty    → ioctl(2) opcodes',
          ]),
        },
        {
          aFile: link('procA', 'fileApi', { label: 'fd' }),
          fileOut: link('fileApi', 'files', { label: 'bytes' }),
          aSock: link('procA', 'sockApi', { label: 'sock' }),
          sockOut: link('sockApi', 'net', { label: 'TCP' }),
          aIoctl: link('procA', 'ioctlApi', { label: 'ctl' }),
          ioctlOut: link('ioctlApi', 'ui', { label: 'X11/TTY' }),
        },
        [
          { path: ['aFile', 'fileOut'], kind: 'line', rate: 0.9 },
          { path: ['aSock', 'sockOut'], kind: 'cmd', rate: 0.8 },
          { path: ['aIoctl', 'ioctlOut'], kind: 'cmd', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Syscall clash',
      chapter: 'problem',
      title: 'Ad-hoc syscalls and one global namespace collide',
      body: [
        'Pressroom adds a second worker and FTP publishing, plus <code>fcntl(2)</code> file locks. Custom syscalls reach 3: ordinary tools like <code>cat</code> and <code>grep</code> cannot inspect sockets, locks, or displays.',
        'Worse, every process shares one global <code>/</code> filesystem. Worker A mounts staging at <code>/mnt/ftp</code> while worker B mounts production there, triggering 2 global conflicts.',
      ],
      callout: { kind: 'warn', text: 'Unix scattered names across paths, UIDs, ports, and env vars. A single global mount tree forces competing jobs to collide.' },
      changes: [
        '+ press-worker B added to Global / namespace',
        '~ ioctl(2) expands to ioctl(2) / fcntl(2)',
        '~ /var/press becomes contested /mnt/ftp',
        '~ Custom syscalls 2 → 3, Global conflicts 0 → 2',
        '~ Tool uniformity → Fragmented',
      ],
      metrics: { adHoc: { v: 3, tone: 'bad' }, conflicts: { v: 2, tone: 'bad' }, toolsWork: { v: 'Fragmented', tone: 'bad' }, isolated: { v: 'Global /', tone: 'bad' } },
      scene: scene(
        {
          globalNs: globalNs({ tone: 'red', sub: 'mount clash!' }),
          procA: procA(125),
          procB: procB(285, 'press-worker B', { tags: [tag('/mnt/ftp clash', 'red')] }),
          fileApi: fileApi({ sub: 'global /mnt/ftp' }),
          sockApi: sockApi({ sub: 'TCP + FTP ctrl' }),
          ioctlApi: ioctlApi('ioctl(2) / fcntl(2)', { tone: 'red', state: 'hot', sub: '3 custom APIs' }),
          files: filesRes('/mnt/ftp', { tone: 'red', state: 'hot', sub: 'staging vs prod', tags: [tag('2 conflicts', 'red')] }),
          net: netRes(),
          ui: uiRes(),
          board: panel(440, 436, 'Two Unix cracks (Ch. 20)', [
            '! socket + ioctl + fcntl diverge',
            '! global /mnt/ftp breaks 2 jobs',
            '# cat/grep fail on sockets/TTYs',
          ]),
        },
        {
          aFile: link('procA', 'fileApi', { label: 'staging', style: 'fail', mid: 0.50, labelAt: 0.25 }),
          bFile: link('procB', 'fileApi', { label: 'prod', style: 'fail', toShift: 12, mid: 0.55, labelAt: 0.20 }),
          fileOut: link('fileApi', 'files', { label: 'clash', style: 'fail' }),
          aSock: link('procA', 'sockApi', { label: 'sock', mid: 0.38, labelAt: 0.72 }),
          sockOut: link('sockApi', 'net', { label: 'TCP' }),
          bIoctl: link('procB', 'ioctlApi', { label: 'lock/ctl' }),
          ioctlOut: link('ioctlApi', 'ui', { label: 'X11/TTY' }),
        },
        [
          { path: ['aFile', 'fileOut'], kind: 'fail', rate: 1.0 },
          { path: ['bFile', 'fileOut'], kind: 'fail', rate: 1.0 },
          { path: ['aSock', 'sockOut'], kind: 'cmd', rate: 0.7 },
          { path: ['bIoctl', 'ioctlOut'], kind: 'cmd', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Plan 9',
      chapter: 'solution',
      title: 'Plan 9 unifies services into file trees',
      body: [
        'Bell Labs built <span class="term">Plan 9</span> (TAOUP Ch. 20, pp. 507–509) to finish what Unix started. Every OS resource exposes a hierarchical file tree instead of bespoke system calls.',
        'The network stack lives at <code>/net/tcp</code>, the <code>rio</code> window system lives at <code>/dev/draw</code>, and remote FTP becomes <code>ftpfs</code>. Custom syscalls drop to 0, so <code>cat</code> and <code>echo</code> control all three uniformly.',
      ],
      callout: { kind: 'insight', text: 'Plan 9 replaced <code>socket(2)</code>, <code>ioctl(2)</code>, and <code>fcntl(2)</code> with plain ASCII control files like <code>/net/tcp/0/ctl</code>.' },
      changes: [
        '− open(2) / read(2), socket(2), ioctl(2) / fcntl(2)',
        '+ Plan 9 file layer unifies I/O',
        '~ Resources become /n/ftp, /net/tcp, /dev/draw',
        '~ Custom syscalls 3 → 0, Tool uniformity → Uniform',
      ],
      metrics: { adHoc: 0, conflicts: 2, toolsWork: 'Uniform', isolated: 'Global /' },
      scene: scene(
        {
          globalNs: globalNs({ sub: 'still shared /' }),
          procA: procA(125),
          procB: procB(285, 'press-worker B', { tags: [tag('/n/ftp clash', 'amber')] }),
          p9Router: p9Router(),
          files: filesRes('/n/ftp', { sub: 'ftpfs file tree' }),
          net: netRes('/net/tcp', { sub: 'net as files' }),
          ui: uiRes('/dev/draw', { sub: 'rio window files' }),
          board: panel(440, 436, 'Everything is truly a file', [
            '+ cat /net/tcp/0/data works',
            '+ echo connect > /net/tcp/ctl',
            '+ 0 socket/ioctl/fcntl calls',
            '! single global / still clashes',
          ]),
        },
        {
          aP9: link('procA', 'p9Router', { label: 'open/read', mid: 0.42 }),
          bP9: link('procB', 'p9Router', { label: 'open/read', toShift: 10, mid: 0.65 }),
          p9Files: link('p9Router', 'files', { label: '/n/ftp', style: 'dashed', labelAt: 0.68 }),
          p9Net: link('p9Router', 'net', { label: '/net', labelAt: 0.68 }),
          p9Ui: link('p9Router', 'ui', { label: '/dev', labelAt: 0.68 }),
        },
        [
          { path: ['aP9', 'p9Files'], kind: 'line', rate: 0.8 },
          { path: ['bP9', 'p9Net'], kind: 'line', rate: 0.8 },
          { path: ['aP9', 'p9Ui'], kind: 'line', rate: 0.7 },
        ],
      ),
    },
    {
      short: '9P protocol',
      chapter: 'technique',
      title: 'One 9P protocol backs every file server',
      body: [
        'Unrelated programs look like local directories because every service speaks <span class="term">9P</span>: a compact request-response protocol with operations like <code>walk</code>, <code>open</code>, <code>read</code>, <code>write</code>, and <code>clunk</code>.',
        'Pressroom opens <code>/n/ftp/draft.md</code> using ordinary file calls. The <code>ftpfs</code> server translates those <code>9P</code> messages into remote FTP transfers over the wire, making remote files uniform with local ones.',
      ],
      callout: { kind: 'tip', text: 'Because <code>9P</code> works identically over local pipes or TCP links, sharing a device across machines needs no separate RPC stack.' },
      changes: [
        '~ Plan 9 file layer becomes 9P file router',
        '+ 9P protocol panel (walk, open, read, clunk)',
        '~ Tool uniformity → 9P unified',
      ],
      metrics: { adHoc: 0, conflicts: 2, toolsWork: '9P unified', isolated: 'Global /' },
      scene: scene(
        {
          globalNs: globalNs({ sub: 'shared /' }),
          procA: procA(125),
          procB: procB(285),
          p9Router: p9Router(200, '9P file router', { sub: 'walk · open · read' }),
          files: filesRes('/n/ftp', { sub: '9P ftpfs server' }),
          net: netRes('/net/tcp', { sub: '9P net server' }),
          ui: uiRes('/dev/draw', { sub: '9P rio server' }),
          board: panel(440, 436, '9P file-server protocol', [
            '> Twalk /n/ftp/draft.md',
            '> Topen / Tread → bytes',
            '+ Tclunk releases handle',
            '# ftpfs = local directory tree',
          ]),
        },
        {
          aP9: link('procA', 'p9Router', { label: '9P' }),
          bP9: link('procB', 'p9Router', { label: '9P', toShift: 10 }),
          p9Files: link('p9Router', 'files', { label: '9P' }),
          p9Net: link('p9Router', 'net', { label: '9P' }),
          p9Ui: link('p9Router', 'ui', { label: '9P' }),
        },
        [
          { path: ['aP9', 'p9Files'], kind: 'cmd', bounce: true, back: 'line', rate: 0.9 },
          { path: ['bP9', 'p9Net'], kind: 'cmd', bounce: true, back: 'line', rate: 0.8 },
          { path: ['aP9', 'p9Ui'], kind: 'cmd', bounce: true, back: 'line', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Private tree',
      chapter: 'solution',
      title: 'Private namespaces isolate each process’s mounts',
      body: [
        'Uniform file trees still fail if every process shares one global root. Plan 9 solves this with a <span class="term">private namespace</span>: a per-process mount table built with <code>bind</code>, <code>mount</code>, and <code>unmount</code>.',
        'Worker A mounts staging <code>ftpfs</code> at <code>/n/ftp</code> inside its namespace, while worker B mounts production <code>ftpfs</code> at <code>/n/ftp</code> in its own. Global conflicts drop from 2 to 0.',
      ],
      callout: { kind: 'insight', text: 'Each process sees a custom filesystem tailored to its job, instead of fighting over one global host tree.' },
      changes: [
        '− Global / namespace',
        '+ proc A namespace and proc B namespace (private /)',
        '− /n/ftp shared server',
        '+ Staging ftpfs and Prod ftpfs',
        '~ Global conflicts 2 → 0, Mount isolation → Per-proc',
      ],
      metrics: { adHoc: 0, conflicts: 0, toolsWork: '9P unified', isolated: 'Per-proc' },
      scene: scene(
        {
          nsA: nsA(),
          nsB: nsB(),
          procA: procA(120, 'press-worker A', { sub: '/n/ftp → staging' }),
          procB: procB(300, 'press-worker B', { sub: '/n/ftp → prod' }),
          p9Router: p9Router(200, '9P file router', { sub: 'per-proc mount table' }),
          ftpStg: ftpStg(),
          ftpProd: ftpProd(),
          net: netP9(),
          ui: uiP9(),
          board: panel(440, 436, 'Per-process private namespaces', [
            '+ A: mount ftpfs /n/ftp (stg)',
            '+ B: mount ftpfs /n/ftp (prod)',
            '+ 0 shared global collisions',
          ]),
        },
        {
          aP9: link('procA', 'p9Router', { label: '9P' }),
          bP9: link('procB', 'p9Router', { label: '9P', toShift: 10 }),
          toStg: link('p9Router', 'ftpStg', { label: '/n/ftp (A)' }),
          toProd: link('p9Router', 'ftpProd', { label: '/n/ftp (B)' }),
          toNet: link('p9Router', 'net', { label: '/net' }),
          toUi: link('p9Router', 'ui', { label: '/dev' }),
        },
        [
          { path: ['aP9', 'toStg'], kind: 'diag', rate: 0.9 },
          { path: ['bP9', 'toProd'], kind: 'diag', rate: 0.9 },
          { path: ['aP9', 'toNet'], kind: 'cmd', bounce: true, back: 'line', rate: 0.7 },
          { path: ['bP9', 'toUi'], kind: 'cmd', bounce: true, back: 'line', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'UTF-8',
      chapter: 'insight',
      title: 'Plan 9 invented UTF-8 for universal byte streams',
      body: [
        'Passing every resource through byte-stream files created an encoding problem: fixed 16-bit characters broke ASCII tools like <code>grep</code> and <code>sed</code> with embedded zero bytes.',
        'Ken Thompson and Rob Pike invented <b>UTF-8</b> inside Plan 9 in 1992 (TAOUP Ch. 20; Ch. 17). ASCII stays single-byte, multi-byte characters never contain slash or null bytes, and Pressroom ships global text cleanly.',
      ],
      callout: { kind: 'tip', text: 'UTF-8 kept classic Unix byte-stream pipelines alive globally without breaking a single existing ASCII delimiter.' },
      changes: [
        '+ UTF-8 stream encoding layer (Plan 9 · 1992)',
        '~ Tool uniformity → 9P + UTF-8',
      ],
      metrics: { adHoc: 0, conflicts: 0, toolsWork: '9P + UTF-8', isolated: 'Per-proc' },
      scene: scene(
        {
          nsA: nsA(),
          nsB: nsB(),
          procA: procA(120, 'press-worker A', { sub: '/n/ftp → staging' }),
          procB: procB(300, 'press-worker B', { sub: '/n/ftp → prod' }),
          utf8: utf8Filter(),
          p9Router: p9Router(215, '9P file router', { sub: 'UTF-8 byte streams' }),
          ftpStg: ftpStg(),
          ftpProd: ftpProd(),
          net: netP9(),
          ui: uiP9(),
          board: panel(440, 436, 'UTF-8: born in Plan 9 (1992)', [
            '+ ASCII 0x00..0x7F = 1 byte',
            '+ no false / or NUL bytes',
            '+ self-sync multi-byte runes',
          ]),
        },
        {
          aUtf: link('procA', 'utf8', { label: 'UTF-8' }),
          utfP9: link('utf8', 'p9Router', { label: 'bytes', fromSide: 'b', toSide: 't' }),
          bP9: link('procB', 'p9Router', { label: '9P' }),
          toStg: link('p9Router', 'ftpStg', { label: '/n/ftp (A)' }),
          toProd: link('p9Router', 'ftpProd', { label: '/n/ftp (B)' }),
          toNet: link('p9Router', 'net', { label: '/net' }),
          toUi: link('p9Router', 'ui', { label: '/dev' }),
        },
        [
          { path: ['aUtf', 'utfP9', 'toStg'], kind: 'line', rate: 0.9 },
          { path: ['bP9', 'toProd'], kind: 'line', rate: 0.8 },
          { path: ['bP9', 'toNet'], kind: 'cmd', bounce: true, back: 'line', rate: 0.7 },
        ],
      ),
    },
    {
      short: '9P tradeoff',
      chapter: 'tradeoff',
      title: 'File-server RPCs add overhead on tight loops',
      body: [
        'Everything-as-a-file carries a real performance tax (TAOUP Ch. 20, pp. 508, 514–515). Walking nested virtual directories and framing <code>9P</code> RPC messages adds round-trip latency on tiny, frequent updates.',
        'When Pressroom streams rapid live canvas edits to <code>/dev/draw</code>, shared-memory buffers beat chatty file RPCs. Combined with massive POSIX software inertia, Plan 9 remained a niche research OS.',
      ],
      callout: { kind: 'warn', text: 'Uniformity shines for configuration, control, and coarse I/O, yet tight pixel loops pay a steep RPC tax.' },
      changes: [
        '− UTF-8 stream box',
        '~ /dev/draw flagged for high-rate RPC tax',
        '~ Tool uniformity → Chatty RPC',
      ],
      metrics: { adHoc: 0, conflicts: 0, toolsWork: { v: 'Chatty RPC', tone: 'warn' }, isolated: 'Per-proc' },
      scene: scene(
        {
          nsA: nsA(),
          nsB: nsB(),
          procA: procA(120, 'press-worker A', { sub: '/n/ftp → staging' }),
          procB: procB(300, 'press-worker B', { sub: 'live preview loop' }),
          p9Router: p9Router(200, '9P file router', { tone: 'amber', sub: 'RPC path walk tax' }),
          ftpStg: ftpStg(),
          ftpProd: ftpProd(),
          net: netP9(),
          ui: uiP9({ tone: 'amber', tags: [tag('RPC tax', 'amber')] }),
          board: panel(440, 436, 'Why Plan 9 stayed niche (Ch. 20)', [
            '! path walk + RPC on tiny writes',
            '! shared-mem GUI buffers faster',
            '# POSIX codebase inertia won',
          ]),
        },
        {
          aP9: link('procA', 'p9Router', { label: '9P' }),
          bP9: link('procB', 'p9Router', { label: 'burst 9P', tone: 'amber' }),
          toStg: link('p9Router', 'ftpStg', { label: '/n/ftp' }),
          toProd: link('p9Router', 'ftpProd', { label: '/n/ftp' }),
          toNet: link('p9Router', 'net', { label: '/net' }),
          toUi: link('p9Router', 'ui', { label: 'chatty RPC', tone: 'amber' }),
        },
        [
          { path: ['aP9', 'toStg'], kind: 'line', rate: 0.6 },
          { path: ['bP9', 'toUi'], kind: 'cmd', bounce: true, back: 'cmd', rate: 2.6 },
        ],
      ),
    },
    {
      short: '/proc & FUSE',
      chapter: 'technique',
      title: 'Linux borrowed /proc and FUSE from Plan 9',
      body: [
        'Linux never replaced <code>socket(2)</code> or <code>ioctl(2)</code> for high-speed kernel paths (2 custom APIs stay). Instead, it absorbed Plan 9’s file-server model where inspectability matters most.',
        'The <code>/proc</code> tree exposes kernel process and mount tables to plain text tools. And <span class="term">FUSE</span> (Filesystem in Userspace) lets user-space daemons mount remote stores like local directories, though one global root still risks mount clashes.',
      ],
      callout: { kind: 'tip', text: 'Plan 9 lost the OS war, yet its best interfaces moved straight into Linux via <code>/proc</code> and <code>FUSE</code>.' },
      changes: [
        '− proc A namespace, proc B namespace, 9P file router, Staging ftpfs, Prod ftpfs, /net/tcp, /dev/draw',
        '+ Global / namespace restored on Linux host',
        '+ Linux VFS (/proc + FUSE), socket / ioctl, FUSE daemon, /proc/self/*',
        '~ Custom syscalls 0 → 2, Global conflicts 0 → 2',
        '~ Tool uniformity → /proc + FUSE, Mount isolation → Global /',
      ],
      metrics: { adHoc: { v: 2, tone: 'warn' }, conflicts: { v: 2, tone: 'bad' }, toolsWork: '/proc + FUSE', isolated: { v: 'Global /', tone: 'bad' } },
      scene: scene(
        {
          globalNs: globalNs({ tone: 'amber', sub: 'shared Linux /' }),
          procA: procA(125, 'press-worker A', { sub: 'mounts /tmp/ns_mnt' }),
          procB: procB(285, 'press-worker B', { sub: 'reads /tmp/ns_mnt', tags: [tag('shared / clash', 'red')] }),
          vfs: linuxVfs(),
          fastApi: fastApi(),
          fuseFs: fuseRes({ tags: [tag('global clash', 'red')] }),
          procFs: procRes(),
          net: netRes('TCP / TTY', { y: 305, sub: 'socket + ioctl' }),
          board: panel(440, 436, 'Plan 9 ideas inside Linux', [
            '+ /proc exposes PIDs & mountinfo',
            '+ FUSE serves user-space trees',
            '~ socket/ioctl kept for speed',
            '! shared / still collides mounts',
          ]),
        },
        {
          aVfs: link('procA', 'vfs', { label: 'VFS', mid: 0.40, labelAt: 0.35 }),
          bVfs: link('procB', 'vfs', { label: 'VFS', toShift: 12, mid: 0.65, labelAt: 0.48 }),
          bFast: link('procB', 'fastApi', { label: 'syscall' }),
          vfsFuse: link('vfs', 'fuseFs', { label: 'FUSE clash', style: 'fail', labelAt: 0.64 }),
          vfsProc: link('vfs', 'procFs', { label: 'read', labelAt: 0.62 }),
          fastNet: link('fastApi', 'net', { label: 'ioctl/sock' }),
        },
        [
          { path: ['aVfs', 'vfsFuse'], kind: 'fail', rate: 0.9 },
          { path: ['aVfs', 'vfsProc'], kind: 'line', rate: 0.8 },
          { path: ['bFast', 'fastNet'], kind: 'cmd', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'unshare',
      chapter: 'solution',
      title: 'unshare(2) mount namespaces isolate processes like Plan 9',
      body: [
        'Linux completed the Plan 9 lineage with <code>unshare(2)</code> mount namespaces, the isolation primitive behind modern containers.',
        'In our Debian lab (<code>Linux 6.10.14-linuxkit</code>), running <code>unshare --mount</code> and mounting <code>tmpfs</code> at <code>/tmp/ns_mnt</code> reports <code>isolated_tmpfs_mounted=yes</code> inside the child’s <code>/proc/self/mountinfo</code> while the host stays untouched. Global conflicts return to 0.',
      ],
      callout: { kind: 'insight', text: 'Every container image overlay today is a direct descendant of Plan 9’s per-process private mount table.' },
      changes: [
        '− Global / namespace',
        '+ unshare --mount A and unshare --mount B zones',
        '~ FUSE daemon gains tmpfs at /tmp/ns_mnt (isolated)',
        '~ /proc/self/mountinfo verified in lab',
        '~ Global conflicts 2 → 0, Mount isolation → Namespace',
      ],
      metrics: { adHoc: 2, conflicts: 0, toolsWork: '/proc + FUSE', isolated: 'Namespace' },
      scene: linuxLabSteadyScene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Plan 9’s file trees and namespaces live on in Linux',
      body: [
        '<ul class="takeaways"><li>Unix added <code>ioctl(2)</code>, <code>fcntl(2)</code>, and <code>socket(2)</code> outside files, plus one shared root.</li><li><b>Plan 9</b> exposed networks, displays, and FTP as uniform <b>9P</b> file servers.</li><li>Per-process <b>private namespaces</b> bind different targets to the same path safely.</li><li>Plan 9 invented <b>UTF-8</b> so global text flows through byte-stream pipelines.</li><li>Linux adopted Plan 9’s model via <code>/proc</code>, <b>FUSE</b>, and <code>unshare(2)</code> namespaces.</li></ul>',
      ],
      callout: { kind: 'next', text: 'Next up: <b>Whole System: Refactoring a Monolith the Unix Way</b>. Bring modularity, text streams, Bernstein chaining, and separated interfaces together on one legacy system.' },
      metrics: { adHoc: 2, conflicts: 0, toolsWork: '/proc + FUSE', isolated: 'Namespace' },
      scene: linuxLabSteadyScene,
    },
  ],
};
