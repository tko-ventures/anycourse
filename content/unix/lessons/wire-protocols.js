import { box, log, panel, link, tag, scene } from '../../../engine/kit.js';

// The Pressroom cast: press-notify client on the left, the wire queue in the
// middle, the protocol peer on the right, a wire probe above, and transcript below.
const client = (o = {}) => box(76, 165, 'press-notify', { icon: 'gear', tone: 'teal', sub: 'publish client', ...o });
const wire = (keys, o = {}) => log(424, 165, 'wire', { slots: 4, to: 4, keys, offsets: false, tone: 'blue', ...o });
const server = (label, o = {}) => box(705, 165, label, { icon: 'mail', tone: 'orange', ...o });
const probe = (sub, o = {}) => box(424, 56, 'Wire probe', { icon: 'search', tone: 'pink', sub, ...o });
const transcript = (title, lines, o = {}) => panel(400, 375, title, lines, o);

const toWire = (label, o = {}) => link('client', 'wire', { label, ...o });
const toSrv = (label, o = {}) => link('wire', 'server', { label, ...o });
const sniff = link('probe', 'wire', { style: 'dashed', fromSide: 'b', toSide: 't', heads: 'none' });

const hybridScene = scene(
  {
    client: client({ sub: 'HTTP streaming' }),
    wire: wire(['A', 'B', 'C', 'D'], { tone: 'teal', sub: 'text hdr + raw body' }),
    server: server('HTTP API', { icon: 'globe', tone: 'violet', sub: 'zero-copy body' }),
    probe: probe('curl -I · readable headers'),
    transcript: transcript('Text framing + binary body', [
      '> PUT /assets/book.tgz HTTP/1.1',
      '> Content-Type: application/gzip',
      '> Content-Length: 52428800',
      '  <50 MiB raw binary bytes...>',
      '+ 201 Created  # fast + clear',
    ]),
  },
  { toWire: toWire('hdr + body'), toSrv: toSrv('201 Created'), sniff },
  [
    { path: ['toWire', 'toSrv'], kind: 'cmd', rate: 0.7 },
    { path: ['toWire', 'toSrv'], kind: 'bin', rate: 1.0 },
    { path: ['-toSrv', '-toWire'], kind: 'line', rate: 0.7 },
  ],
);

export default {
  id: 'wire-protocols',
  title: 'Textual Application Protocols on the Wire',
  summary: 'How SMTP, POP3, IMAP, and HTTP keep network boundaries inspectable, version-safe, and fast to pipeline.',
  minutes: 11,
  level: 'intermediate',
  metrics: [
    { key: 'rtts', label: 'Round trips', better: 'lower' },
    { key: 'inspect', label: 'Wire inspect' },
    { key: 'inFlight', label: 'Pipelined cmds' },
    { key: 'blocked', label: 'Blocked ops', better: 'lower' },
  ],
  legend: ['cmd', 'line', 'bin', 'fail'],
  goals: [
    { text: 'Why opaque binary RPC fails across versions and wire debugging', step: 2 },
    { text: 'How SMTP pairs readable verbs with 3-digit status codes', step: 3 },
    { text: 'Why lockstep protocols like POP3 stall across WAN links', step: 5 },
    { text: 'How IMAP tagged pipelining enables out-of-order replies', step: 7 },
    { text: 'Why HTTP became the universal metaprotocol and why SOAP bloats it', step: 9 },
    { text: 'How to frame huge binary bodies behind textual headers', step: 10 },
  ],
  quiz: [
    {
      q: 'Pressroom’s notification client packs a C struct straight onto a TCP socket. A server upgrade inserts one new field in the middle of the struct. What happens on the wire?',
      options: [
        'The client reads the new field name from the wire header and skips it',
        'The server reads shifted byte offsets and misparses or rejects calls silently',
        'TCP automatically renegotiates struct field padding during the handshake',
      ],
      answer: 1,
      why: 'Raw binary structs carry no self-describing field names on the wire. Shifting one offset corrupts every field after it, and raw hex dumps give operators no clue which field drifted.',
    },
    {
      q: 'Why do protocols like SMTP and HTTP pair a 3-digit status code (such as <code>250</code> or <code>550</code>) with a short text message on the same reply line?',
      options: [
        'Parsers branch cleanly on the numeric prefix while humans read the explanation in traces',
        'The 3-digit code sets the TCP port number while the text sets the byte encoding',
        'Network proxies drop any reply line that omits a leading three-digit decimal code',
      ],
      answer: 0,
      why: 'Programs branch cleanly on the leading digit (in SMTP, <code>4xx</code> is a transient failure worth retrying and <code>5xx</code> a permanent one; HTTP uses <code>4xx</code> for client errors and <code>5xx</code> for server errors), while trailing text helps humans diagnose traces.',
    },
    {
      q: 'Over a 120 ms WAN link, <code>press-notify</code> needs one 10 MiB attachment and three small headers. In IMAP, why can the three header replies arrive before the large attachment finishes?',
      options: [
        'IMAP opens four separate UDP sockets so small packets overtake each other',
        'IMAP compresses large attachments into one packet before sending headers',
        'Pipelined tagged commands (<code>A001</code> to <code>A004</code>) let replies return out of order',
      ],
      answer: 2,
      why: 'Unique command tags let the client send all four requests in one round trip and match replies by tag. The server may return fast items (<code>A002</code>, <code>A003</code>, <code>A004</code>) before <code>A001</code> finishes.',
    },
    {
      q: 'Pressroom needs to upload a 50 MiB compressed archive while keeping errors easy to inspect with <code>curl -v</code>. Which wire design follows Unix protocol craft best?',
      options: [
        'Base64-encode the 50 MiB archive inside a SOAP XML envelope over POST',
        'Send raw C structs over a custom TCP port so no HTTP headers appear',
        'Encode each byte on its own line inside an SMTP <code>DATA</code> command body',
        'Keep HTTP headers textual (<code>Content-Length</code>) and stream the raw binary body',
      ],
      answer: 3,
      why: 'HTTP works as a universal metaprotocol: control metadata stays inspectable in text headers and status codes, while streaming raw bytes after the blank line avoids both XML bloat and text-parsing overhead.',
    },
  ],
  steps: [
    {
      short: 'Binary RPC',
      chapter: 'setup',
      title: 'Custom binary RPC starts fast over TCP',
      body: [
        'Pressroom’s <code>press-notify</code> daemon delivers 4 build alerts (<code>A</code> to <code>D</code>) to a remote mail gateway. A network <span class="term">application protocol</span> defines the message format and rules two programs follow over a byte stream such as TCP.',
        'To skip writing a parser, the team starts with binary <span class="term">RPC</span> (Remote Procedure Call). This lets <code>press-notify</code> invoke remote routines by packing C structs onto the socket, one call per round trip.',
      ],
      metrics: { rtts: 4, inspect: 'Opaque', inFlight: 1, blocked: 0 },
      scene: scene(
        {
          client: client({ sub: 'RPC v1 client' }),
          wire: wire(['A', 'B', 'C', 'D'], { cells: { 0: 'hot', '1-3': 'dim' }, tone: 'violet', sub: 'C struct v1 (1/RTT)' }),
          server: server('Mail gateway', { sub: 'RPC v1 server' }),
          probe: probe('tcpdump · raw hex', { state: 'dim' }),
          transcript: transcript('On the wire (RPC v1 struct)', [
            '# raw C memory bytes on TCP',
            '00 04 00 2a 41 6c 65 72',
            '74 00 00 00 01 00 00 00',
            '# 1 call/RTT · unreadable hex',
          ]),
        },
        { toWire: toWire('call A'), toSrv: toSrv('struct v1'), sniff },
        [{ path: ['toWire', 'toSrv'], kind: 'bin', bounce: true, back: 'bin', rate: 0.8 }],
      ),
    },
    {
      short: 'RPC break',
      chapter: 'problem',
      title: 'One struct change silently breaks the wire',
      body: [
        'A server upgrade inserts a 4-byte <code>priority</code> field into the v2 struct. The older <code>press-notify</code> client still sends 16-byte v1 structs, so the server reads shifted offsets and rejects all 4 alerts.',
        'Worse, <code>tcpdump</code> shows only unreadable hex. Without self-describing text, operators cannot tell which field drifted or read why the gateway dropped the call.',
      ],
      callout: { kind: 'warn', text: 'Binary RPC couples both peers to identical struct layouts, byte order, and release versions. Debugging forces engineers to decode hex offline.' },
      changes: ['~ Server upgraded to RPC v2 struct', '~ Alerts A–D rejected on wire', '~ Blocked ops 0 → 4'],
      metrics: { rtts: { v: 4, tone: 'bad' }, inspect: { v: 'Opaque', tone: 'bad' }, inFlight: 1, blocked: { v: 4, tone: 'bad' } },
      scene: scene(
        {
          client: client({ sub: 'RPC v1 client', tags: [tag('v1 layout', 'amber')] }),
          wire: wire(['A', 'B', 'C', 'D'], { cells: { '0-3': 'abort' }, tone: 'red', sub: 'offset mismatch' }),
          server: server('Mail gateway', { sub: 'RPC v2 server', tags: [tag('bad struct', 'red')] }),
          probe: probe('tcpdump · cannot decode'),
          transcript: transcript('On the wire (v1 -> v2 mismatch)', [
            '! client sends 16 B v1 struct',
            '! server expects 20 B v2 struct',
            '00 04 00 2a ... -> misparsed',
            '! no readable status or reason',
          ]),
        },
        { toWire: toWire('v1 bytes'), toSrv: toSrv('offset err', { style: 'fail', tone: 'red' }), sniff },
        [{ path: ['toWire', 'toSrv'], kind: 'bin', rate: 1.2 }],
      ),
    },
    {
      short: 'SMTP verbs',
      chapter: 'solution',
      title: 'SMTP trades raw structs for readable verbs',
      body: [
        'Pressroom switches to an <b>SMTP</b>-style textual protocol. The client sends short ASCII verbs such as <code>HELO</code>, <code>MAIL FROM</code>, and <code>DATA</code>. The server answers with 3-digit codes (<code>220</code>, <code>250</code>, <code>550</code>) plus plain text.',
        'Code branches stay clean by checking the leading digit (<code>2xx</code> ok, <code>4xx</code> retry, <code>5xx</code> fail). Meanwhile, humans test sessions live with <code>telnet</code> or <code>nc</code>.',
      ],
      callout: { kind: 'tip', text: 'TAOUP highlights this dual design: numeric codes serve machines cleanly while trailing text serves humans debugging the wire.' },
      changes: ['+ SMTP verbs and 3-digit codes', '~ Wire inspect Opaque → Plain text', '~ Blocked ops 4 → 0'],
      metrics: { rtts: 4, inspect: 'Plain text', inFlight: 1, blocked: 0 },
      scene: scene(
        {
          client: client({ sub: 'SMTP client' }),
          wire: wire(['A', 'B', 'C', 'D'], { cells: { 0: 'hot', '1-3': 'dim' }, tone: 'green', sub: '1 verb per RTT' }),
          server: server('SMTP daemon', { sub: 'port 25 · text' }),
          probe: probe('telnet / nc · readable'),
          transcript: transcript('SMTP session (plain text)', [
            '> HELO press.local',
            '+ 250 press-mail ready',
            '> MAIL FROM:<bot@press.local>',
            '+ 250 2.1.0 Ok',
            '> RCPT TO:<ed@press.local>',
            '+ 250 2.1.5 Ok',
          ]),
        },
        { toWire: toWire('verbs'), toSrv: toSrv('250 OK'), sniff },
        [{ path: ['toWire', 'toSrv'], kind: 'cmd', bounce: true, back: 'line', rate: 1 }],
      ),
    },
    {
      short: 'POP3 fetch',
      chapter: 'technique',
      title: 'POP3 fetches mailbox alerts in lockstep',
      body: [
        'Next, <code>press-notify</code> polls a bounce mailbox to download 4 reports (<code>A</code> to <code>D</code>) over <b>POP3</b>. Commands such as <code>STAT</code> and <code>RETR 1</code> return <code>+OK</code> or <code>-ERR</code>; multi-line replies like <code>RETR 1</code> end with a lone dot.',
        'The client sends one command and waits for the full reply before issuing the next. Running in <span class="term">lockstep</span> enforces sequential one-at-a-time exchanges that keep parsers tiny.',
      ],
      changes: ['~ Server role SMTP → POP3 mailbox', '+ Sequential RETR 1..4 fetch'],
      metrics: { rtts: 4, inspect: 'Plain text', inFlight: 1, blocked: 0 },
      scene: scene(
        {
          client: client({ sub: 'POP3 poller' }),
          wire: wire(['A', 'B', 'C', 'D'], { cells: { 0: 'hot', '1-3': 'dim' }, tone: 'blue', sub: 'lockstep: 1/RTT' }),
          server: server('POP3 server', { sub: 'sequential fetch' }),
          probe: probe('telnet / nc · +OK / -ERR'),
          transcript: transcript('POP3 sequential fetch', [
            '> RETR 1',
            '+ +OK 412 octets',
            '  Subject: Build A failed',
            '  .',
            '> RETR 2   # waits for RETR 1',
          ]),
        },
        { toWire: toWire('RETR 1..4'), toSrv: toSrv('+OK body'), sniff },
        [{ path: ['toWire', 'toSrv'], kind: 'cmd', bounce: true, back: 'line', rate: 0.9 }],
      ),
    },
    {
      short: 'WAN stall',
      chapter: 'problem',
      title: 'Lockstep stalls across a high-latency WAN',
      body: [
        'Pressroom moves the mail server across regions, raising the network round-trip time to 120 ms. Fetching 4 small reports sequentially now burns 4 full round trips (480 ms) just waiting on replies.',
        'Reports <code>B</code>, <code>C</code>, and <code>D</code> sit blocked at the client until each earlier reply finishes. The wire stays idle between every exchange.',
      ],
      callout: { kind: 'warn', text: 'Lockstep serializes every call behind the slowest earlier item, turning WAN latency into idle dead time.' },
      changes: ['+ 120 ms WAN link delay', '~ Reports B–D blocked behind A', '~ Blocked ops 0 → 3'],
      metrics: { rtts: { v: 4, tone: 'bad' }, inspect: 'Plain text', inFlight: 1, blocked: { v: 3, tone: 'bad' } },
      scene: scene(
        {
          client: client({ sub: 'POP3 poller', tags: [tag('waiting 480 ms', 'amber')] }),
          wire: wire(['A', 'B', 'C', 'D'], { cells: { 0: 'hot', '1-3': 'dim' }, tone: 'red', sub: '120 ms RTT · stalled' }),
          server: server('POP3 server', { sub: 'remote region' }),
          probe: probe('WAN monitor · 75% idle'),
          transcript: transcript('Lockstep timing (120 ms RTT)', [
            '  t=  0 ms > RETR 1',
            '! t=120 ms > RETR 2',
            '! t=240 ms > RETR 3',
            '! t=360 ms > RETR 4',
            '# t=480 ms done (4 RTTs)',
          ]),
        },
        { toWire: toWire('lockstep'), toSrv: toSrv('120 ms RTT', { style: 'dashed', tone: 'red' }), sniff },
        [{ path: ['toWire', 'toSrv'], kind: 'cmd', bounce: true, back: 'line', rate: 0.45 }],
      ),
    },
    {
      short: 'Pipelining',
      chapter: 'solution',
      title: 'IMAP pipelines tagged commands in one burst',
      body: [
        '<b>IMAP</b> replaces lockstep with <span class="term">pipelining</span>: sending multiple commands back-to-back over one stream without waiting for each earlier response.',
        '<code>press-notify</code> prefixes each request with a tag (<code>A001</code> to <code>A004</code>) and sends all 4 fetches in 1 round trip. Zero commands sit blocked.',
      ],
      changes: [
        '~ Protocol POP3 → IMAP tagged',
        '+ Tags A001..A004 sent together',
        '~ Round trips 4 → 1',
        '~ Wire inspect Plain text → Tagged',
        '~ Pipelined cmds 1 → 4',
        '~ Blocked ops 3 → 0',
      ],
      metrics: { rtts: 1, inspect: 'Tagged', inFlight: 4, blocked: 0 },
      scene: scene(
        {
          client: client({ sub: 'IMAP client', tags: [tag('4 in flight', 'green')] }),
          wire: wire(['A', 'B', 'C', 'D'], { cells: { '0-3': 'hot' }, tone: 'green', sub: 'pipelined burst' }),
          server: server('IMAP server', { sub: 'tagged pipelining' }),
          probe: probe('tcpdump · 1 RTT burst'),
          transcript: transcript('IMAP pipelined burst (1 RTT)', [
            '> A001 FETCH 1 BODY[]',
            '> A002 FETCH 2 BODY.PEEK[HEADER]',
            '> A003 FETCH 3 BODY.PEEK[HEADER]',
            '> A004 FETCH 4 BODY.PEEK[HEADER]',
            '# all 4 sent without waiting',
          ]),
        },
        { toWire: toWire('A001..A004'), toSrv: toSrv('concurrent'), sniff },
        [{ path: ['toWire', 'toSrv'], kind: 'cmd', keys: ['A', 'B', 'C', 'D'], rate: 2.2 }],
      ),
    },
    {
      short: 'Out of order',
      chapter: 'technique',
      title: 'Tags let IMAP reply out of order',
      body: [
        'Tags let the server finish <code>A002</code> before <code>A001</code>; RFC 3501 allows this, though many servers still answer in order. While <code>A001</code> streams a big body, smaller header fetches can finish first.',
        'Each completion line echoes its tag (<code>A002 OK</code>, <code>A003 OK</code>, <code>A001 OK</code>) alongside untagged <code>*</code> data lines. The client reassembles replies by tag, though both peers now track in-flight state.',
      ],
      callout: { kind: 'insight', text: 'Explicit tags turn one sequential TCP socket into a multiplexed command stream while keeping every line human-readable.' },
      changes: ['+ Out-of-order tagged replies', '~ Slow A001 overtaken by A002–A004'],
      metrics: { rtts: 1, inspect: 'Tagged', inFlight: 4, blocked: 0 },
      scene: scene(
        {
          client: client({ sub: 'IMAP client', tags: [tag('tag table', 'blue')] }),
          wire: wire(['B', 'C', 'D', 'A'], { cells: { 3: 'hot' }, tone: 'teal', sub: 'out-of-order replies' }),
          server: server('IMAP server', { sub: 'tag multiplexer' }),
          probe: probe('tcpdump · A002 before A001'),
          transcript: transcript('IMAP out-of-order replies', [
            '+ * 2 FETCH (BODY[HEADER] {412}',
            '+ A002 OK FETCH completed',
            '+ A003 OK FETCH completed',
            '+ A004 OK FETCH completed',
            '# A001 finishes last, no stalls',
          ]),
        },
        { toWire: toWire('match tag'), toSrv: toSrv('A002, A003...'), sniff },
        [
          { path: ['toWire', 'toSrv'], kind: 'cmd', keys: ['A', 'B', 'C', 'D'], rate: 1.4 },
          { path: ['-toSrv', '-toWire'], kind: 'line', keys: ['B', 'C', 'D', 'A'], rate: 1.8 },
        ],
      ),
    },
    {
      short: 'HTTP meta',
      chapter: 'technique',
      title: 'HTTP generalizes text framing for everything',
      body: [
        'Pressroom also pushes webhooks and fetches build metadata outside email. Rather than inventing a custom TCP protocol per tool, it adopts <b>HTTP</b> as a universal application metaprotocol.',
        'HTTP pairs RFC 822 headers (<code>Content-Type</code>, <code>Content-Length</code>) with standard verbs (<code>GET</code>, <code>POST</code>, <code>PUT</code>). Replies reuse SMTP-style 3-digit status codes (<code>200</code>, <code>404</code>, <code>503</code>), so proxies and <code>curl</code> already understand it.',
      ],
      callout: { kind: 'tip', text: 'HTTP/1.1 keep-alive reuses one connection (in-order replies); HTTP/2 multiplexes streams like IMAP tags. Either way, teams skip custom framing.' },
      changes: ['~ Server role IMAP → HTTP API', '+ RFC 822 headers + 200 OK', '~ Wire inspect Tagged → HTTP text'],
      metrics: { rtts: 1, inspect: 'HTTP text', inFlight: 4, blocked: 0 },
      scene: scene(
        {
          client: client({ sub: 'HTTP client' }),
          wire: wire(['A', 'B', 'C', 'D'], { tone: 'green', sub: 'HTTP/2 · 1.1 conn' }),
          server: server('HTTP API', { icon: 'globe', tone: 'violet', sub: 'universal framing' }),
          probe: probe('curl -v · headers + status'),
          transcript: transcript('HTTP over persistent TCP', [
            '> POST /hooks/build HTTP/1.1',
            '> Content-Type: application/json',
            '> Content-Length: 40',
            '+ HTTP/1.1 200 OK',
            '# 1.1: in-order · HTTP/2: muxed',
          ]),
        },
        { toWire: toWire('GET / POST'), toSrv: toSrv('200 OK'), sniff },
        [{ path: ['toWire', 'toSrv'], kind: 'cmd', bounce: true, back: 'line', keys: ['A', 'B', 'C', 'D'], rate: 1.8 }],
      ),
    },
    {
      short: 'SOAP bloat',
      chapter: 'problem',
      title: 'SOAP envelopes bring back heavy RPC bloat',
      body: [
        'A partner integration wraps Pressroom’s HTTP webhook inside a <b>SOAP</b> envelope. Sending a 40-byte alert balloons into an 800-byte XML payload, a 20× expansion.',
        'The <span class="term">second-system effect</span> (TAOUP page 46) is overloading the successor of a small, successful prototype. TAOUP contrasts XML-RPC with SOAP, noting SOAP “has been plausibly accused of being an overdesigned victim of the second-system effect” (Ch. 5, p. 157).',
        'Every call collapses into a <code>POST</code> to one endpoint, and every error becomes a generic <code>500</code> whose real cause sits inside the XML fault.',
      ],
      callout: { kind: 'warn', text: 'Using HTTP as a dumb tunnel for heavyweight SOAP envelopes trades binary opacity for massive parser bloat, schema coupling, and wasted bandwidth.' },
      changes: ['+ SOAP XML wrapper', '~ Payload 40 B → 800 B (20×)', '~ Wire inspect HTTP text → XML bloat'],
      metrics: { rtts: 1, inspect: { v: 'XML bloat', tone: 'bad' }, inFlight: 4, blocked: 0 },
      scene: scene(
        {
          client: client({ sub: 'SOAP client', tags: [tag('heavy XML lib', 'amber')] }),
          wire: wire(['A', 'B', 'C', 'D'], { cells: { '0-3': 'hot' }, tone: 'red', sub: '20x tag overhead' }),
          server: server('SOAP gateway', { icon: 'service', sub: 'XML DOM parser', tags: [tag('fault in 500', 'red')] }),
          probe: probe('curl -v · 800 B for 40 B'),
          transcript: transcript('SOAP envelope vs plain HTTP', [
            '! <soap:Envelope><soap:Body>',
            '!   <Notify><id>42</id></Notify>',
            '! </soap:Body></soap:Envelope>',
            '! 800 B XML for 40 B payload',
            '# HTTP 500 hides real fault',
          ]),
        },
        { toWire: toWire('POST 800 B'), toSrv: toSrv('XML parse'), sniff },
        [{ path: ['toWire', 'toSrv'], kind: 'bin', bounce: true, back: 'fail', rate: 1.2 }],
      ),
    },
    {
      short: 'Payload tax',
      chapter: 'tradeoff',
      title: 'Keep headers textual, stream big bodies raw',
      body: [
        'Textual protocols have a real ceiling: base64-encoding a 50 MiB archive or parsing millions of ASCII numbers per second burns CPU and bandwidth.',
        'HTTP splits both cleanly: keep control metadata in readable headers (<code>Content-Length: 52428800</code>, <code>Content-Type: application/gzip</code>). Stream the raw binary body right after the blank line, dropping to binary framing only when profiling demands it.',
      ],
      changes: ['− SOAP XML wrapper', '+ Text headers + raw binary body', '~ Wire inspect XML bloat → Hybrid text'],
      metrics: { rtts: 1, inspect: 'Hybrid text', inFlight: 4, blocked: 0 },
      scene: hybridScene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap',
      body: [
        `<ul class="takeaways">
          <li>Opaque binary <b>RPC</b> couples peers to identical memory layouts and hides wire bugs in raw hex.</li>
          <li><b>SMTP</b> and <b>POP3</b> show the classic Internet metaprotocol that Unix adopted: verbs plus numeric or <code>+OK</code>/<code>-ERR</code> replies readable by parsers and humans.</li>
          <li><b>Lockstep</b> request-wait-reply turns WAN latency into dead time and stalls later items behind one slow transfer.</li>
          <li><b>IMAP</b> solves lockstep via tagged <b>pipelining</b> (<code>A001</code>, <code>A002</code>), letting replies return out of order.</li>
          <li><b>HTTP</b> provides universal text framing, while heavyweight <b>SOAP</b> wrappers add bloat; keep headers text and stream huge payloads raw.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Transparency vs Discoverability</b>. How tools expose live state and wire transcripts with <code>-v</code> when pipelines stall.' },
      metrics: { rtts: 1, inspect: 'Hybrid text', inFlight: 4, blocked: 0 },
      scene: hybridScene,
    },
  ],
};
