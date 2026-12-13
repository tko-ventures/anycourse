import { box, panel, link, tag, scene } from '../../../engine/kit.js';

// The Pressroom cast: press-core on the left, portability/standard layers in the middle,
// target OS hosts on the right, and documentation/reuse boundaries along the bottom.
const core = (o = {}) => box(100, 200, 'press-core', { icon: 'code', tone: 'teal', sub: 'C + shell core', ...o });
const probe = (o = {}) => box(100, 75, 'Feature probe', { icon: 'search', tone: 'pink', sub: 'HAVE_* checks', ...o });
const utf8 = (o = {}) => box(330, 75, 'UTF-8 + LC_ALL', { icon: 'filter', tone: 'green', sub: 'i18n stream', ...o });
const posix = (o = {}) => box(330, 200, 'POSIX + ISO C', { icon: 'table', tone: 'violet', sub: 'IEEE 1003.1', ...o });
const rfc = (o = {}) => box(525, 200, 'IETF RFC spec', { icon: 'file', tone: 'blue', sub: 'DNA · wire spec', ...o });

const linux = (y = 75, o = {}) => box(712, y, 'Linux host', { icon: 'service', tone: 'slate', sub: 'glibc · POSIX.1', ...o });
const mac = (o = {}) => box(712, 200, 'macOS host', { icon: 'service', tone: 'slate', sub: 'Darwin · POSIX.1', ...o });
const bsd = (o = {}) => box(712, 310, 'FreeBSD host', { icon: 'service', tone: 'slate', sub: 'BSD · POSIX.1', ...o });

const docs = (o = {}) => box(100, 405, 'docs.xml', { icon: 'file', tone: 'blue', sub: 'single source', ...o });
const docGen = (o = {}) => box(330, 405, 'Doc generator', { icon: 'gear', tone: 'teal', sub: 'man · HTML · PDF', ...o });

const extLib = (label, o = {}) => box(100, 405, label, { icon: 'box', tone: 'amber', ...o });
const gate = (o = {}) => box(330, 405, 'License gate', { icon: 'shield', tone: 'amber', ...o });

const reuseSteadyScene = scene(
  {
    core: core({ sub: 'MIT/BSD · 0 #ifdefs' }),
    probe: probe(),
    utf8: utf8(),
    posix: posix(),
    rfc: rfc(),
    linux: linux(75, { tags: [tag('0 bugs', 'green')] }),
    mac: mac({ tags: [tag('0 bugs', 'green')] }),
    bsd: bsd({ tags: [tag('0 bugs', 'green')] }),
    extLib: extLib('libpdf (GPL)', { tone: 'teal', sub: 'child process', tags: [tag('isolated', 'green')] }),
    gate: gate({ tone: 'teal', sub: 'pipe / CLI seam', tags: [tag('0 blockers', 'green')] }),
    info: panel(565, 428, 'Clean reuse boundaries', [
      '+ MIT/BSD core embeds cleanly',
      '+ GPL tool runs across a pipe',
      '+ LGPL/MPL isolate at lib seam',
      '+ Process seam avoids linkage',
    ]),
  },
  {
    toProbe: link('core', 'probe', { label: 'build', fromSide: 't', toSide: 'b' }),
    probeUtf: link('probe', 'utf8', { label: 'config.h' }),
    toPosix: link('core', 'posix', { label: 'C API' }),
    utfPosix: link('utf8', 'posix', { label: 'UTF-8', fromSide: 'b', toSide: 't' }),
    toRfc: link('posix', 'rfc', { label: 'wire' }),
    toLinux: link('rfc', 'linux', { label: 'RFC', fromSide: 't', toSide: 'l' }),
    toMac: link('rfc', 'mac', { label: 'RFC', fromSide: 'r', toSide: 'l' }),
    toBsd: link('rfc', 'bsd', { label: 'RFC', fromSide: 'b', toSide: 'l' }),
    libToGate: link('extLib', 'gate', { label: 'pipe' }),
    gateToCore: link('gate', 'core', { label: 'exec', fromSide: 't', toSide: 'b', labelAt: 0.45 }),
  },
  [
    { path: ['toProbe', 'probeUtf'], kind: 'cmd', rate: 0.7 },
    { path: ['toPosix', 'toRfc', 'toLinux'], kind: 'line', rate: 0.8 },
    { path: ['toPosix', 'toRfc', 'toMac'], kind: 'line', rate: 0.8 },
    { path: ['toPosix', 'toRfc', 'toBsd'], kind: 'line', rate: 0.8 },
    { path: ['libToGate', 'gateToCore'], kind: 'line', rate: 0.9 },
  ],
);

export default {
  id: 'portability-standards',
  title: 'Portability, Open Standards & Reuse Boundaries',
  summary: 'Why feature probing, open standards, single-source docs, and clean license boundaries let code travel.',
  minutes: 10,
  level: 'intermediate',
  metrics: [
    { key: 'portBugs', label: 'Platform bugs', better: 'lower' },
    { key: 'ifdefs', label: '#ifdef blocks', better: 'lower' },
    { key: 'conform', label: 'Standard fit' },
    { key: 'blockers', label: 'Reuse blockers', better: 'lower' },
  ],
  legend: [
    ['line', 'source / UTF-8 stream'],
    ['cmd', 'probe / RFC wire'],
    ['diag', 'docs / warning'],
    ['fail', 'port / license fail'],
  ],
  goals: [
    { text: 'Why OS-version #ifdef blocks rot across Unix hosts', step: 2 },
    { text: 'How POSIX and ISO C unify system APIs across vendors', step: 3 },
    { text: 'Why feature probing beats branching on OS names', step: 4 },
    { text: 'How UTF-8 and open standards keep streams and wire protocols interoperable', step: 6 },
    { text: 'How single-source documentation prevents manual drift', step: 7 },
    { text: 'How permissive licenses and copyleft set reuse boundaries', step: 9 },
  ],
  quiz: [
    {
      q: 'macOS 10.12 added <code>clock_gettime(2)</code>, yet <code>press-core</code> still compiles its <code>gettimeofday</code> fallback. Why?',
      options: [
        'The code tested <code>#ifdef __APPLE__</code> instead of <code>HAVE_CLOCK_GETTIME</code>',
        'macOS disables <code>clock_gettime(2)</code> whenever <code>LC_ALL</code> uses UTF-8',
        '<code>POSIX</code> mandates <code>gettimeofday</code> on Darwin kernels until BSD updates',
        'The DocBook build omitted the macOS feature header from <code>man</code>',
      ],
      answer: 0,
      why: 'Branching on OS names like <code>#ifdef __APPLE__</code> freezes old platform assumptions into the code. Probing <code>HAVE_CLOCK_GETTIME</code> at configure time picks up newly added OS features automatically.',
    },
    {
      q: 'Why does TAOUP call open standards (IETF RFCs, ANSI C) “Specifications as DNA, Code as RNA”?',
      options: [
        'Every vendor must compile one shared binary from the same C source',
        'Open specs persist so teams can scrap, rewrite, and interoperate',
        'Standard documents generate executable machine code without compiling',
        'Network daemons must be licensed under GPL to implement open specs',
      ],
      answer: 1,
      why: 'An open standard is the lasting blueprint (DNA), whereas codebases (RNA) are disposable. Programmers can scrap and rewrite implementations freely while keeping interoperability intact.',
    },
    {
      q: 'Pressroom’s <code>man</code> page lists <code>--format</code> while its HTML manual still documents <code>--fmt</code> after a release. How do you stop this drift?',
      options: [
        'Add an extra <code>#ifdef</code> block for each documentation target',
        'Ship only a PDF file and drop Unix <code>man</code> pages completely',
        'Generate man, HTML, and PDF from one canonical source file',
        'Convert every manual into Latin-1 bytes before running <code>tic</code>',
      ],
      answer: 2,
      why: 'Following the SPOT Rule and TAOUP Ch. 18, single-source documentation compiles all output formats from one canonical file so they never fall out of sync.',
    },
    {
      q: 'An MIT-licensed Pressroom plugin needs output from a GPL-licensed PDF converter without re-licensing the whole suite under GPL. What Unix boundary solves this?',
      options: [
        'Strip the GPL copyright header before linking statically',
        'Switch the project’s text encoding from UTF-8 back to Latin-1',
        'Wrap the static link inside an <code>#ifdef __linux__</code> block',
        'Invoke the GPL converter as a separate process over a pipe',
      ],
      answer: 3,
      why: 'Running the GPL program in its own process over stdin/stdout keeps both codebases independent across an execution boundary rather than forming one linked derivative work.',
    },
  ],
  steps: [
    {
      short: 'Local build',
      chapter: 'setup',
      title: 'Pressroom ships on one Linux host',
      body: [
        'Pressroom’s <code>press-core</code> runs smoothly on the team’s Linux server. It reads a hardcoded <code>/var/mail</code> path, calls Linux-specific <code>epoll(2)</code>, parses flags with GNU <code>getopt_long</code>, and treats filenames as 8-bit Latin-1 bytes.',
        'While everything stays on one machine, none of those assumptions fail. Platform bugs stand at 0, and no conditional workarounds exist yet.',
      ],
      callout: { kind: 'insight', text: 'Code tested on only one OS hides its platform assumptions behind working local builds.' },
      metrics: { portBugs: 0, ifdefs: 0, conform: 'Linux only', blockers: 0 },
      scene: scene(
        {
          core: core(),
          linux: linux(200, { sub: 'glibc · epoll' }),
          info: panel(395, 385, 'Linux-only assumptions', [
            '  /var/mail hardcoded path',
            '  epoll(2) + GNU getopt_long',
            '  Latin-1 8-bit filenames',
          ]),
        },
        { toLinux: link('core', 'linux', { label: 'build & run' }) },
        [{ path: ['toLinux'], kind: 'line', rate: 1 }],
      ),
    },
    {
      short: '#ifdef rot',
      chapter: 'problem',
      title: 'Porting exposes #ifdef rot across Unix hosts',
      body: [
        'Authors try Pressroom on macOS and FreeBSD. Both break immediately: <code>epoll(2)</code> does not exist, paths differ, and flag parsing diverges.',
        'Echoing the old Unix Wars between System V and BSD, developers patch every mismatch with OS-name branches like <code>#ifdef __linux__</code> and <code>#ifdef __APPLE__</code>. Fourteen <code>#ifdef</code> blocks tangle the source, leaving 6 platform bugs.',
      ],
      callout: { kind: 'warn', text: 'Branching on OS names or version numbers ages badly: the next OS release breaks your <code>#ifdef</code> guesses.' },
      changes: ['+ macOS host and FreeBSD host added', '~ #ifdef blocks 0 → 14', '~ Platform bugs 0 → 6', '~ Standard fit → Fragmented'],
      metrics: { portBugs: { v: 6, tone: 'bad' }, ifdefs: { v: 14, tone: 'bad' }, conform: { v: 'Fragmented', tone: 'bad' }, blockers: 0 },
      scene: scene(
        {
          core: core({ sub: '14 #ifdefs', state: 'hot' }),
          linux: linux(75, { sub: 'glibc · epoll' }),
          mac: mac({ tone: 'red', state: 'down', sub: 'no epoll(2)', tags: [tag('build fail', 'red')] }),
          bsd: bsd({ tone: 'red', state: 'down', sub: 'path drift', tags: [tag('3 crashes', 'red')] }),
          info: panel(385, 415, '#ifdef OS-version tangle', [
            '! #ifdef __linux__   (epoll)',
            '! #ifdef __APPLE__   (flags)',
            '! #ifdef __FreeBSD__ (paths)',
            '# rots on every OS upgrade',
          ]),
        },
        {
          toLinux: link('core', 'linux', { label: 'ok' }),
          toMac: link('core', 'mac', { label: 'no epoll', style: 'fail' }),
          toBsd: link('core', 'bsd', { label: 'path err', style: 'fail' }),
        },
        [
          { path: ['toLinux'], kind: 'line', rate: 0.8 },
          { path: ['toMac'], kind: 'fail', rate: 0.9 },
          { path: ['toBsd'], kind: 'fail', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'POSIX core',
      chapter: 'solution',
      title: 'Anchor to POSIX and ISO C instead of OS brands',
      body: [
        'To end Unix Wars fragmentation, vendors converged on <span class="term">POSIX</span> (IEEE 1003.1, paired with ISO C). It defines one shared interface for system calls, standard headers, and shell tools.',
        'Pressroom swaps Linux-only <code>epoll(2)</code> for standard <code>poll(2)</code>, uses <code>TMPDIR</code> and <code>getopt</code>, and drops 10 OS-specific blocks. Only 4 <code>#ifdef</code> blocks and 3 platform bugs remain.',
      ],
      callout: { kind: 'tip', text: 'Write to the standard interface first. Save platform extensions for the rare edge that genuinely needs them.' },
      changes: ['+ POSIX + ISO C contract layer', '~ macOS host and FreeBSD host recover', '~ #ifdef blocks 14 → 4', '~ Platform bugs 6 → 3', '~ Standard fit → POSIX base'],
      metrics: { portBugs: 3, ifdefs: 4, conform: 'POSIX base', blockers: 0 },
      scene: scene(
        {
          core: core({ sub: '4 #ifdefs' }),
          posix: posix(),
          linux: linux(75),
          mac: mac({ tags: [tag('2 quirks', 'amber')] }),
          bsd: bsd({ tags: [tag('1 quirk', 'amber')] }),
          info: panel(385, 415, 'Shared POSIX + ISO C base', [
            '+ poll(2) replaces epoll(2)',
            '+ standard getopt + TMPDIR',
            '~ 4 #ifdefs left outside core',
          ]),
        },
        {
          toPosix: link('core', 'posix', { label: 'POSIX C' }),
          toLinux: link('posix', 'linux', { label: 'run' }),
          toMac: link('posix', 'mac', { label: 'run' }),
          toBsd: link('posix', 'bsd', { label: 'run' }),
        },
        [
          { path: ['toPosix', 'toLinux'], kind: 'line', rate: 0.8 },
          { path: ['toPosix', 'toMac'], kind: 'line', rate: 0.8 },
          { path: ['toPosix', 'toBsd'], kind: 'line', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Feature probe',
      chapter: 'technique',
      title: 'Replace OS-name #ifdefs with feature probing',
      body: [
        'Four optional capabilities remain outside the baseline, such as high-resolution timers and <code>kqueue</code> vs <code>epoll(2)</code>. Instead of guessing from OS names, the build runs <span class="term">feature probing</span>.',
        'Feature probing compiles small tests at configure time to verify whether each header or function exists (<code>HAVE_POLL</code>, <code>HAVE_KQUEUE</code>). OS-brand <code>#ifdef</code> blocks drop to 0, leaving only 1 encoding bug.',
      ],
      callout: { kind: 'insight', text: 'Ask the compiler “does this function exist here?”, never “what OS version am I running on?”' },
      changes: ['+ Feature probe (HAVE_* checks)', '~ #ifdef blocks 4 → 0', '~ Platform bugs 3 → 1', '~ Standard fit → POSIX + probe'],
      metrics: { portBugs: 1, ifdefs: 0, conform: 'POSIX + probe', blockers: 0 },
      scene: scene(
        {
          core: core({ sub: '0 #ifdefs' }),
          probe: probe(),
          posix: posix({ sub: 'POSIX.1 + config.h' }),
          linux: linux(75),
          mac: mac({ tags: [tag('1 UTF-8 bug', 'amber')] }),
          bsd: bsd(),
          info: panel(385, 415, 'Probe capabilities, not OS', [
            '+ HAVE_KQUEUE / HAVE_POLL',
            '+ HAVE_CLOCK_GETTIME',
            '! 1 Latin-1 filename bug left',
          ]),
        },
        {
          toProbe: link('core', 'probe', { label: 'probe', fromSide: 't', toSide: 'b' }),
          probePosix: link('probe', 'posix', { label: 'config.h', fromSide: 'r', toSide: 't' }),
          toPosix: link('core', 'posix', { label: 'POSIX C' }),
          toLinux: link('posix', 'linux', { label: 'run' }),
          toMac: link('posix', 'mac', { label: 'run' }),
          toBsd: link('posix', 'bsd', { label: 'run' }),
        },
        [
          { path: ['toProbe', 'probePosix'], kind: 'cmd', rate: 0.8 },
          { path: ['toPosix', 'toLinux'], kind: 'line', rate: 0.8 },
          { path: ['toPosix', 'toMac'], kind: 'line', rate: 0.8 },
          { path: ['toPosix', 'toBsd'], kind: 'line', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'UTF-8 & i18n',
      chapter: 'technique',
      title: 'Speak UTF-8 across every locale boundary',
      body: [
        'An author submits a draft with accents and Japanese kana. Because <code>press-core</code> assumed 8-bit Latin-1 text, column counts and filename lookups break on macOS.',
        'Following TAOUP Ch. 17, Pressroom standardizes on UTF-8 and honors <code>LC_ALL</code> locale boundaries. Plain ASCII bytes stay single-byte, multi-byte characters stay self-synchronizing, and platform bugs drop to 0.',
      ],
      callout: { kind: 'tip', text: 'UTF-8 keeps ASCII byte tools working unchanged while carrying every human script cleanly.' },
      changes: ['+ UTF-8 + LC_ALL i18n stream filter', '~ Platform bugs 1 → 0', '~ Standard fit → POSIX + UTF-8'],
      metrics: { portBugs: 0, ifdefs: 0, conform: 'POSIX + UTF-8', blockers: 0 },
      scene: scene(
        {
          core: core({ sub: '0 #ifdefs' }),
          probe: probe(),
          utf8: utf8(),
          posix: posix(),
          linux: linux(75, { tags: [tag('0 bugs', 'green')] }),
          mac: mac({ tags: [tag('0 bugs', 'green')] }),
          bsd: bsd({ tags: [tag('0 bugs', 'green')] }),
          info: panel(385, 415, 'UTF-8 & locale boundaries', [
            '+ ASCII 0x00..0x7F unchanged',
            '+ self-sync multi-byte chars',
            '+ honors LANG and LC_ALL',
          ]),
        },
        {
          toProbe: link('core', 'probe', { label: 'probe', fromSide: 't', toSide: 'b' }),
          probeUtf: link('probe', 'utf8', { label: 'config.h' }),
          toPosix: link('core', 'posix', { label: 'POSIX C' }),
          utfPosix: link('utf8', 'posix', { label: 'UTF-8', fromSide: 'b', toSide: 't' }),
          toLinux: link('posix', 'linux', { label: 'run' }),
          toMac: link('posix', 'mac', { label: 'run' }),
          toBsd: link('posix', 'bsd', { label: 'run' }),
        },
        [
          { path: ['toProbe', 'probeUtf'], kind: 'cmd', rate: 0.7 },
          { path: ['toPosix', 'toLinux'], kind: 'line', rate: 0.8 },
          { path: ['toPosix', 'toMac'], kind: 'line', rate: 0.8 },
          { path: ['toPosix', 'toBsd'], kind: 'line', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Open RFCs',
      chapter: 'insight',
      title: 'Specifications as DNA, code as RNA',
      body: [
        'Pressroom now needs to exchange mail and feed payloads across hosts running different implementations. Rather than shipping one vendor’s binary parser, it relies on an <span class="term">open standard</span>: a public, vendor-neutral specification such as an IETF RFC.',
        'TAOUP Ch. 17 (p. 446) calls open specifications “DNA” and codebases “RNA”. Unix programmers scrap and rewrite code freely while standards like ANSI C, POSIX, and IETF RFCs carry continuity.',
      ],
      callout: { kind: 'insight', text: 'TAOUP’s standards-as-DNA attitude (Ch. 17, pp. 446–448): open, documented wire standards let strangers replace any stage without breaking peers.' },
      changes: ['+ IETF RFC spec contract', '~ Standard fit → POSIX + RFC'],
      metrics: { portBugs: 0, ifdefs: 0, conform: 'POSIX + RFC', blockers: 0 },
      scene: scene(
        {
          core: core({ sub: '0 #ifdefs' }),
          probe: probe(),
          utf8: utf8(),
          posix: posix(),
          rfc: rfc(),
          linux: linux(75, { tags: [tag('0 bugs', 'green')] }),
          mac: mac({ tags: [tag('0 bugs', 'green')] }),
          bsd: bsd({ tags: [tag('0 bugs', 'green')] }),
          info: panel(385, 415, 'Specifications as DNA', [
            '+ public, vendor-free RFC spec',
            '+ 3 independent host peers',
            '# standards-as-DNA (Ch. 17)',
          ]),
        },
        {
          toProbe: link('core', 'probe', { label: 'probe', fromSide: 't', toSide: 'b' }),
          probeUtf: link('probe', 'utf8', { label: 'config.h' }),
          toPosix: link('core', 'posix', { label: 'POSIX C' }),
          utfPosix: link('utf8', 'posix', { label: 'UTF-8', fromSide: 'b', toSide: 't' }),
          toRfc: link('posix', 'rfc', { label: 'wire' }),
          toLinux: link('rfc', 'linux', { label: 'RFC', fromSide: 't', toSide: 'l' }),
          toMac: link('rfc', 'mac', { label: 'RFC', fromSide: 'r', toSide: 'l' }),
          toBsd: link('rfc', 'bsd', { label: 'RFC', fromSide: 'b', toSide: 'l' }),
        },
        [
          { path: ['toProbe', 'probeUtf'], kind: 'cmd', rate: 0.7 },
          { path: ['toPosix', 'toRfc', 'toLinux'], kind: 'cmd', rate: 0.9 },
          { path: ['toPosix', 'toRfc', 'toMac'], kind: 'cmd', rate: 0.9 },
          { path: ['toPosix', 'toRfc', 'toBsd'], kind: 'cmd', rate: 0.9 },
        ],
      ),
    },
    {
      short: '1-source docs',
      chapter: 'technique',
      title: 'Compile every manual from one doc source',
      body: [
        'Portable code still confuses users when <code>man</code> pages, HTML guides, and PDF manuals drift apart across releases.',
        'Applying the SPOT Rule (TAOUP Ch. 4) as Ch. 18’s DocBook toolchain does, Pressroom maintains one canonical <code>docs.xml</code>. From that single master, it builds matching <code>man</code>, HTML, and PDF docs for every host.',
      ],
      callout: { kind: 'tip', text: 'Never hand-edit two copies of the same reference. Generate every presentation format from one master.' },
      changes: ['+ docs.xml single source', '+ Doc generator for man, HTML, and PDF', '~ Standard fit → RFC + 1-doc'],
      metrics: { portBugs: 0, ifdefs: 0, conform: 'RFC + 1-doc', blockers: 0 },
      scene: scene(
        {
          core: core({ sub: '0 #ifdefs' }),
          probe: probe(),
          utf8: utf8(),
          posix: posix(),
          rfc: rfc(),
          linux: linux(75, { tags: [tag('0 bugs', 'green')] }),
          mac: mac({ tags: [tag('0 bugs', 'green')] }),
          bsd: bsd({ tags: [tag('0 bugs', 'green')] }),
          docs: docs(),
          docGen: docGen(),
          info: panel(565, 428, 'Single-source docs (Ch. 18)', [
            '+ 1 canonical docs.xml master',
            '+ generates man + HTML + PDF',
            '+ zero flag drift across OSes',
          ]),
        },
        {
          toProbe: link('core', 'probe', { label: 'probe', fromSide: 't', toSide: 'b' }),
          probeUtf: link('probe', 'utf8', { label: 'config.h' }),
          toPosix: link('core', 'posix', { label: 'POSIX C' }),
          utfPosix: link('utf8', 'posix', { label: 'UTF-8', fromSide: 'b', toSide: 't' }),
          toRfc: link('posix', 'rfc', { label: 'wire' }),
          toLinux: link('rfc', 'linux', { label: 'RFC', fromSide: 't', toSide: 'l' }),
          toMac: link('rfc', 'mac', { label: 'RFC', fromSide: 'r', toSide: 'l' }),
          toBsd: link('rfc', 'bsd', { label: 'RFC', fromSide: 'b', toSide: 'l' }),
          toDocGen: link('docs', 'docGen', { label: 'XML' }),
          genToInfo: link('docGen', 'info', { label: 'emit' }),
        },
        [
          { path: ['toPosix', 'toRfc', 'toLinux'], kind: 'cmd', rate: 0.7 },
          { path: ['toPosix', 'toRfc', 'toMac'], kind: 'cmd', rate: 0.7 },
          { path: ['toDocGen', 'genToInfo'], kind: 'diag', rate: 1.0 },
        ],
      ),
    },
    {
      short: 'License clash',
      chapter: 'problem',
      title: 'Direct linking hits a license reuse wall',
      body: [
        'Portability alone does not guarantee code reuse. Pressroom tries to statically link a GPL-licensed PDF library into its MIT-licensed core, while a partner wants to embed <code>press-core</code> inside a proprietary workflow.',
        'That tight coupling creates 3 reuse blockers: incompatible license linkage, hidden ABI structs, and unclear redistribution terms.',
      ],
      callout: { kind: 'warn', text: 'Code reuse fails when callers cannot tell what license boundary they cross by linking your module.' },
      changes: ['+ libpdf (GPL) direct link attempt', '+ License gate blocks linking', '− docs.xml and Doc generator', '~ Reuse blockers 0 → 3'],
      metrics: { portBugs: 0, ifdefs: 0, conform: 'RFC + 1-doc', blockers: { v: 3, tone: 'bad' } },
      scene: scene(
        {
          core: core({ sub: 'MIT/BSD · 0 #ifdefs' }),
          probe: probe(),
          utf8: utf8(),
          posix: posix(),
          rfc: rfc(),
          linux: linux(75, { tags: [tag('0 bugs', 'green')] }),
          mac: mac({ tags: [tag('0 bugs', 'green')] }),
          bsd: bsd({ tags: [tag('0 bugs', 'green')] }),
          extLib: extLib('libpdf (GPL)', { tone: 'red', state: 'down', sub: 'static link', tags: [tag('GPL clash', 'red')] }),
          gate: gate({ tone: 'red', sub: '3 blockers', tags: [tag('blocked', 'red')] }),
          info: panel(565, 428, 'Reuse blockers (Ch. 16 & 19)', [
            '! GPL static link requires GPL',
            '! hidden C struct ABI leaks',
            '! missing NOTICE / license map',
          ]),
        },
        {
          toProbe: link('core', 'probe', { label: 'probe', fromSide: 't', toSide: 'b' }),
          probeUtf: link('probe', 'utf8', { label: 'config.h' }),
          toPosix: link('core', 'posix', { label: 'POSIX C' }),
          utfPosix: link('utf8', 'posix', { label: 'UTF-8', fromSide: 'b', toSide: 't' }),
          toRfc: link('posix', 'rfc', { label: 'wire' }),
          toLinux: link('rfc', 'linux', { label: 'RFC', fromSide: 't', toSide: 'l' }),
          toMac: link('rfc', 'mac', { label: 'RFC', fromSide: 'r', toSide: 'l' }),
          toBsd: link('rfc', 'bsd', { label: 'RFC', fromSide: 'b', toSide: 'l' }),
          libToGate: link('extLib', 'gate', { label: 'static link', style: 'fail' }),
          gateToCore: link('gate', 'core', { label: 'blocked', style: 'fail', fromSide: 't', toSide: 'b', labelAt: 0.45 }),
        },
        [
          { path: ['toPosix', 'toRfc', 'toLinux'], kind: 'cmd', rate: 0.7 },
          { path: ['libToGate'], kind: 'fail', rate: 1.0 },
        ],
      ),
    },
    {
      short: 'Reuse seams',
      chapter: 'solution',
      title: 'Set clear permissive and copyleft boundaries',
      body: [
        'Licenses govern reuse boundaries. Permissive terms like MIT and BSD allow embedding almost anywhere with attribution. Under <span class="term">copyleft</span> (such as GPL), linked derived works must share the same license, while LGPL and MPL stay file- or library-scoped.',
        'Pressroom keeps its core MIT-licensed and runs the GPL converter as a separate child process over a pipe. All 3 reuse blockers drop to 0.',
      ],
      callout: { kind: 'insight', text: 'A process boundary is generally believed not to create a derivative work (TAOUP p. 429). That assumes the programs exchange ordinary data rather than intimate internal structures.' },
      changes: ['~ libpdf (GPL) isolated behind pipe / CLI exec', '~ License gate enforces process seam', '~ Reuse blockers 3 → 0', '~ Standard fit → POSIX + RFC'],
      metrics: { portBugs: 0, ifdefs: 0, conform: 'POSIX + RFC', blockers: 0 },
      scene: reuseSteadyScene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'How portable Unix systems cross OS and reuse boundaries',
      body: [
        '<ul class="takeaways"><li>Anchor core code to <b>POSIX</b> and ISO C instead of vendor-specific extensions.</li><li>Use <b>feature probing</b> (<code>HAVE_*</code>) rather than brittle OS-name <code>#ifdef</code> branches.</li><li>Normalize streams on <b>UTF-8</b> and honor <code>LC_ALL</code> across text tools.</li><li>Treat an <b>open standard</b> like an IETF RFC as DNA so independent codebases interoperate.</li><li>Generate <code>man</code>, HTML, and PDF manuals from one source, and separate permissive from <b>copyleft</b> code at clear process or LGPL/MPL seams.</li></ul>',
      ],
      callout: { kind: 'next', text: 'Next up: <b>Plan 9 &amp; Everything Is Truly a File</b>. How Bell Labs unified sockets, GUIs, and remote services into per-process namespaces.' },
      metrics: { portBugs: 0, ifdefs: 0, conform: 'POSIX + RFC', blockers: 0 },
      scene: reuseSteadyScene,
    },
  ],
};
