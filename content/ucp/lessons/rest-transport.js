import { box, log, zone, panel, link, tag, mark, scene } from '../../../engine/kit.js';

// Cast: Compass (Platform acting for Maya), Hearth & Roam (Business / Merchant of Record),
// plus REST transport components along Maya's kettle checkout over HTTPS.
const compass = (o = {}) => box(95, 175, 'Compass', { icon: 'globe', tone: 'blue', sub: 'Maya · Platform', ...o });
const hearth = (o = {}) => box(695, 175, 'Hearth & Roam', { icon: 'cart', tone: 'orange', sub: 'Business · MoR', ...o });

export default {
  id: 'rest-transport',
  title: 'REST Binding: Semantics, Headers & Idempotency',
  summary: 'Binding UCP shopping calls to HTTPS, OpenAPI routes, normative headers, idempotency, and error envelopes.',
  minutes: 10,
  level: 'beginner',
  metrics: [
    { key: 'dups', label: 'Duplicate orders', better: 'lower' },
    { key: 'rtts', label: 'HTTP round trips' },
    { key: 'errCode', label: 'Status / Code' },
    { key: 'safe', label: 'Retry safe' },
  ],
  legend: ['ucp', 'sig', 'profile', 'fail'],
  goals: [
    { text: 'How Compass resolves the REST endpoint over TLS 1.3', step: 1 },
    { text: 'How OpenAPI binds shopping actions to HTTP routes', step: 2 },
    { text: 'How Idempotency-Key and Request-Id make retries safe', step: 4 },
    { text: 'Why reusing an Idempotency-Key with a changed body returns 409', step: 5 },
    { text: 'Which normative REST headers and authentication options secure calls', step: 6 },
    { text: 'How ucp.status separates business outcomes from HTTP errors', step: 7 },
  ],
  quiz: [
    {
      q: 'Compass sends <code>POST /checkout-sessions/chk_42/complete</code> with <code>Idempotency-Key: k1</code> and <code>Request-Id: r1</code>. Hearth &amp; Roam charges Maya and creates <code>ord_1</code>, then Maya’s phone drops the <code>200 OK</code> response. What should Compass send on retry?',
      options: [
        'A fresh Idempotency-Key k2 and the same Request-Id r1 so server logs group the retry',
        'The same Idempotency-Key k1 and a fresh Request-Id r2 with the exact same JSON body',
        'No Idempotency-Key on retry because POST /complete is already naturally idempotent',
        'GET /checkout-sessions/chk_42 with Idempotency-Key k1 to finish the placement',
      ],
      answer: 1,
      why: 'Keeping the same <code>Idempotency-Key</code> (<code>k1</code>) with the identical body bytes tells Hearth &amp; Roam to replay the cached <code>200 OK</code> response without creating a second order, while a fresh <code>Request-Id</code> (<code>r2</code>) traces the new HTTP attempt across network hops.',
    },
    {
      q: 'Maya switches her order from one kettle to a kettle plus coffee beans after a timed-out attempt. Compass retries <code>PUT /checkout-sessions/chk_42</code> with the updated JSON body but reuses the old <code>Idempotency-Key</code>. What does Hearth &amp; Roam return?',
      options: [
        'HTTP 200 OK replaying the original kettle-only checkout response from cache',
        'HTTP 400 digest_mismatch because the JSON body changed after header creation',
        'HTTP 409 Conflict because the reused key has a different SHA-256 payload digest',
        'HTTP 422 profile_malformed because the checkout payload failed schema validation',
      ],
      answer: 2,
      why: 'Businesses persist the SHA-256 digest of the raw request body alongside each <code>Idempotency-Key</code> for at least 24 hours. Reusing a key with a modified payload triggers <code>409 Conflict</code> without executing the mutation; Compass must mint a new UUID whenever the body changes.',
    },
    {
      q: 'Compass sends a valid <code>POST /checkout-sessions</code> with <code>UCP-Agent</code>, <code>Request-Id</code>, and <code>Idempotency-Key</code>, but Compass and Hearth &amp; Roam share zero capabilities in their intersection. What does Hearth &amp; Roam return?',
      options: [
        'HTTP 200 OK with ucp.status: "error", messages[] coding capabilities_incompatible, and optional continue_url',
        'HTTP 422 version_unsupported because capability intersection failed during request routing',
        'HTTP 424 profile_unreachable because Hearth &amp; Roam could not load Compass’s capabilities',
        'HTTP 400 invalid_profile_url because the negotiated capability list ended up empty',
      ],
      answer: 0,
      why: 'Profile fetching and validation succeeded, so the UCP handler executed and returned a negotiation outcome rather than a transport failure. UCP returns <code>HTTP 200</code> with <code>ucp.status: "error"</code> and <code>capabilities_incompatible</code>, whereas <code>400</code>, <code>422</code>, and <code>424</code> signal discovery or schema failures.',
    },
    {
      q: 'During a busy morning sale, Hearth &amp; Roam’s idempotency database becomes unreachable just as Compass sends <code>POST /checkout-sessions/chk_42/complete</code>. What must Hearth &amp; Roam do?',
      options: [
        'Execute the order without checking the key and backfill the idempotency table later',
        'Return HTTP 200 with ucp.status: "success" and ask Compass to deduplicate client-side',
        'Process the request only if Compass swaps Idempotency-Key for an X-API-Key header',
        'Fail closed with HTTP 503 Service Unavailable (and Retry-After) instead of risking a duplicate charge',
      ],
      answer: 3,
      why: 'UCP requires idempotency storage failures to fail closed: Hearth &amp; Roam returns <code>503 Service Unavailable</code> (ideally with <code>Retry-After</code>) rather than bypassing duplicate protection and risking a double order on retry.',
    },
  ],
  steps: [
    {
      short: 'Endpoint',
      chapter: 'setup',
      title: 'Compass resolves the REST endpoint over TLS 1.3',
      body: [
        'Maya asks Compass to buy a $65 pour-over kettle from Hearth &amp; Roam. Compass starts by fetching <code>/.well-known/ucp</code> in 1 HTTP round trip.',
        'Inside <code>services["dev.ucp.shopping"]</code>, Compass picks the <code>transport: "rest"</code> entry and reads its base <code>endpoint</code> URL instead of hardcoding paths.',
        'UCP requires HTTPS with minimum TLS 1.3 over HTTP/1.1 or newer. Every request and response body must use <code>application/json</code> per RFC 8259.',
      ],
      callout: {
        kind: 'insight',
        text: 'All OpenAPI shopping paths attach relative to the discovered <code>rest.endpoint</code> base URL, never a hardcoded root domain.',
      },
      metrics: { dups: 0, rtts: 1, errCode: 'TLS 1.3', safe: 'read-only' },
      scene: scene(
        {
          compass: compass({ y: 205 }),
          wellKnown: box(400, 80, '/.well-known/ucp', { icon: 'file', tone: 'teal', sub: 'dev.ucp.shopping' }),
          restBind: box(400, 205, 'REST Endpoint', { icon: 'connector', tone: 'teal', sub: 'HTTPS · TLS 1.3 min' }),
          hearth: hearth({ y: 205, sub: 'hearthandroam.example' }),
          bindPanel: panel(400, 385, 'Resolved REST binding', [
            '> services["dev.ucp.shopping"]',
            '  transport: "rest"',
            '+ endpoint:  .../ucp/v1',
            '+ TLS >= 1.3 · HTTP/1.1+',
            '+ application/json (RFC 8259)',
          ]),
        },
        {
          disc: link('compass', 'wellKnown', { label: 'GET profile', fromSide: 't', toSide: 'l', tone: 'teal' }),
          bind: link('wellKnown', 'restBind', { label: 'rest.endpoint', fromSide: 'b', toSide: 't', style: 'dashed', tone: 'teal' }),
          tls: link('compass', 'restBind', { label: 'TLS 1.3 JSON', tone: 'blue' }),
          toBiz: link('restBind', 'hearth', { label: 'HTTPS base URL', tone: 'orange' }),
        },
        [
          { path: ['disc'], kind: 'profile', bounce: true, back: 'profile', rate: 0.7 },
          { path: ['tls', 'toBiz'], kind: 'ucp', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Routes',
      chapter: 'technique',
      title: 'OpenAPI binds shopping actions to HTTP routes',
      body: [
        'Hearth &amp; Roam’s REST binding follows <code>rest.openapi.json</code>, mapping UCP shopping operations to standard HTTP verbs and resource URLs.',
        'Compass opens a session with <code>POST /checkout-sessions</code> (<code>201 Created</code>) and edits it via <code>GET</code> or <code>PUT /checkout-sessions/{id}</code>. It finishes with <code>POST .../complete</code> or <code>/cancel</code>.',
        'The same spec exposes <code>/carts</code>, <code>GET /orders/{id}</code>, and <code>POST /catalog/*</code> (<code>search</code>, <code>lookup</code>, <code>product</code>) for read-only catalog queries with rich filter bodies.',
      ],
      callout: {
        kind: 'tip',
        text: '<code>GET</code> and <code>PUT</code> have natural HTTP repeat semantics, whereas <code>POST /checkout-sessions/{id}/complete</code> does not.',
      },
      changes: [
        '+ UCP Shopping OpenAPI routes panel',
        '− /.well-known/ucp & Resolved REST binding panel',
        '~ REST Endpoint → rest.openapi.json',
        '~ HTTP round trips 1 → 3',
        '~ Status / Code TLS 1.3 → 201 / 200',
        '~ Retry safe read-only → GET only',
      ],
      metrics: { dups: 0, rtts: 3, errCode: '201 / 200', safe: 'GET only' },
      scene: scene(
        {
          compass: compass({ y: 185, sub: 'HTTP verbs' }),
          restBind: box(400, 185, 'REST Endpoint', { icon: 'split', tone: 'teal', sub: 'rest.openapi.json' }),
          hearth: hearth({ y: 185, sub: 'checkout chk_42' }),
          routesPanel: panel(400, 378, 'UCP Shopping OpenAPI routes', [
            '+ POST /checkout-sessions  -> 201',
            '  GET|PUT /checkout-sessions/{id}',
            '  POST /.../complete & /cancel',
            '  /carts & /carts/{id}/cancel',
            '  GET /orders/{id} · /catalog/*',
          ]),
        },
        {
          cToR: link('compass', 'restBind', { label: 'POST / PUT / GET', tone: 'blue' }),
          rToH: link('restBind', 'hearth', { label: '201 / 200 JSON', tone: 'orange', heads: 'both' }),
        },
        [{ path: ['cToR', 'rToH'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.9 }],
      ),
    },
    {
      short: 'Lost ACK',
      chapter: 'problem',
      title: 'A dropped HTTP 200 triggers a blind retry and double order',
      body: [
        'Maya taps Pay, so Compass sends <code>POST /checkout-sessions/chk_42/complete</code>. Hearth &amp; Roam charges Maya $65, creates order <code>ord_1</code>, and emits <code>200 OK</code>.',
        'A subway dead zone drops that response before it reaches Compass. Compass cannot tell whether the request never arrived or only the reply vanished.',
        'Compass retries the bare <code>POST</code> blindly. Without a deduplication key, Hearth &amp; Roam runs completion again and creates 2 duplicate kettle orders.',
      ],
      callout: {
        kind: 'warn',
        text: 'Retrying a bare <code>POST</code> after a lost response is unsafe: the server cannot distinguish a retry from a brand-new purchase.',
      },
      changes: [
        '+ Mobile Network, Bad Orders log & Blind POST retry panel',
        '− REST Endpoint & UCP Shopping OpenAPI routes panel',
        '~ Duplicate orders 0 → 2',
        '~ HTTP round trips 3 → 5',
        '~ Status / Code 201 / 200 → ACK lost',
        '~ Retry safe GET only → no (2x)',
      ],
      metrics: { dups: { v: 2, tone: 'bad' }, rtts: 5, errCode: { v: 'ACK lost', tone: 'bad' }, safe: { v: 'no (2x)', tone: 'bad' } },
      scene: scene(
        {
          compass: compass({ y: 135, sub: 'blind POST retry', tags: [tag('timeout -> retry', 'red')] }),
          mobileNet: box(395, 135, 'Mobile Network', { icon: 'zap', tone: 'red', state: 'hot', sub: 'drops 200 OK ACK' }),
          hearth: hearth({ y: 135, sub: 'runs POST twice' }),
          badOrders: log(420, 285, 'Bad Orders', {
            from: 0,
            to: 2,
            slots: 4,
            keys: ['K1', 'K2'],
            cells: { 0: 'hot', 1: 'hot' },
            offsets: false,
            sub: 'ord_1 & ord_2 (2x $65)',
          }),
          probPanel: panel(400, 418, 'Blind POST retry (no key)', [
            '> 1. POST /.../complete -> ord_1',
            '!    200 OK dropped on mobile',
            '! 2. retry POST /complete -> ord_2',
            '! dups: 2 (Maya charged twice)',
          ]),
        },
        {
          post1: link('compass', 'mobileNet', { label: 'POST /complete x2', fromShift: -10, toShift: -10, tone: 'blue' }),
          post2: link('mobileNet', 'hearth', { label: '2x reach server', fromShift: -10, toShift: -10, tone: 'red' }),
          ackLost: link('hearth', 'mobileNet', { label: '200 OK lost', fromShift: 12, toShift: 12, style: 'fail', labelAt: 0.48 }),
          writeOrd: link('hearth', 'badOrders', { label: 'writes 2 orders', fromSide: 'b', toSide: 't', toCell: 1, tone: 'red', labelAt: 0.5 }),
        },
        [
          { path: ['post1', 'post2'], kind: 'ucp', rate: 1.0 },
          { path: ['ackLost'], kind: 'fail', rate: 0.9 },
          { path: ['writeOrd'], kind: 'fail', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Retry key',
      chapter: 'solution',
      title: 'Idempotency-Key and Request-Id make retries safe',
      body: [
        'To stop double charges, Compass attaches an <span class="term">Idempotency-Key</span>, a 128-bit UUID header required on state-changing cart and checkout writes so retries never execute twice.',
        'Compass reuses that key across retries. Each attempt also carries a fresh <span class="term">Request-Id</span>, a UUID header required on every call to trace each HTTP hop.',
        'Hearth &amp; Roam persists the key, the raw body SHA-256 digest, and the <code>200 OK</code> response for at least 24 hours. Retries replay <code>ord_1</code> safely.',
      ],
      callout: {
        kind: 'tip',
        text: 'Use at least 128 bits of entropy (UUID v4) for <code>Idempotency-Key</code>, unique per client and operation.',
      },
      changes: [
        '+ Hearth & Roam Backend zone, Idempotency Store, Safe Orders log & Idempotent retry headers panel',
        '− Bad Orders log & Blind POST retry panel',
        '~ Duplicate orders 2 → 0',
        '~ Status / Code ACK lost → 200 cached',
        '~ Retry safe no (2x) → yes',
      ],
      metrics: { dups: { v: 0, tone: 'good' }, rtts: 5, errCode: { v: '200 cached', tone: 'good' }, safe: { v: 'yes', tone: 'good' } },
      scene: scene(
        {
          compass: compass({ x: 90, y: 132, sub: 'reuses UUID', tags: [tag('safe replay', 'green')] }),
          mobileNet: box(365, 132, 'Mobile Network', { icon: 'zap', tone: 'amber', sub: 'drops 1st ACK' }),
          bizZone: zone(660, 188, 246, 235, 'Hearth & Roam Backend', { tone: 'orange' }),
          hearth: hearth({ x: 660, y: 132, sub: 'caches 200 >= 24h' }),
          idemStore: box(660, 258, 'Idempotency Store', { icon: 'db', tone: 'violet', sub: 'key + body SHA-256' }),
          safeOrders: log(265, 272, 'Safe Orders', {
            from: 0,
            to: 1,
            slots: 3,
            keys: ['K1'],
            cells: { 0: 'marker' },
            marks: [mark(1, 'ord_1 once', 'green', 'top')],
            offsets: false,
            sub: '1 order · $65 once',
          }),
          solPanel: panel(400, 418, 'Idempotent retry headers', [
            '+ Idempotency-Key: 550e8400... (same)',
            '+ Request-Id:      9a1f... (new hop)',
            '+ retry hits cache -> 200 OK',
            '+ dups: 0 (no second order)',
          ]),
        },
        {
          post1: link('compass', 'mobileNet', { label: 'same UUID', fromShift: -10, toShift: -10, tone: 'blue' }),
          post2: link('mobileNet', 'hearth', { label: 'retry hits', fromShift: -10, toShift: -10, tone: 'teal' }),
          ack1: link('hearth', 'mobileNet', { label: '200 cache', fromShift: 12, toShift: 12, tone: 'green' }),
          ack2: link('mobileNet', 'compass', { label: '200 (ord_1)', fromShift: 12, toShift: 12, tone: 'green' }),
          lookup: link('hearth', 'idemStore', { label: 'lookup key', fromSide: 'b', toSide: 't', heads: 'both', tone: 'violet' }),
          writeOne: link('idemStore', 'safeOrders', { label: '1st call only', fromSide: 'l', toSide: 'r', style: 'dashed', tone: 'teal' }),
        },
        [
          { path: ['post1', 'post2'], kind: 'ucp', rate: 0.8 },
          { path: ['ack1', 'ack2'], kind: 'profile', rate: 0.8 },
        ],
      ),
    },
    {
      short: '409 Conflict',
      chapter: 'problem',
      title: 'Reusing an Idempotency-Key with a changed body returns 409',
      body: [
        'Suppose Maya adds $18 of coffee beans, raising her total from $65 to $83. On retry, Compass bugs out and reuses the previous <code>Idempotency-Key</code>.',
        'Hearth &amp; Roam hashes the incoming raw body bytes with SHA-256 and checks the stored digest for that key.',
        'Because the payload changed, Hearth &amp; Roam raises an <span class="term">idempotency conflict</span>, rejecting a reused key paired with a different body via HTTP <code>409 Conflict</code>.',
      ],
      callout: {
        kind: 'warn',
        text: 'Whenever Compass alters line items, shipping, or payment instruments, it must generate a brand-new <code>Idempotency-Key</code>.',
      },
      changes: [
        '+ SHA-256 Digest gate & HTTP 409 Conflict panel',
        '− Mobile Network, Safe Orders log & Idempotent retry headers panel',
        '~ HTTP round trips 5 → 6',
        '~ Status / Code 200 cached → 409 conflict',
        '~ Retry safe yes → blocked',
      ],
      metrics: { dups: 0, rtts: 6, errCode: { v: '409 conflict', tone: 'bad' }, safe: { v: 'blocked', tone: 'warn' } },
      scene: scene(
        {
          compass: compass({ x: 90, y: 132, sub: 'edited, old key', tags: [tag('reused UUID', 'red')] }),
          digestCheck: box(370, 132, 'SHA-256 Digest', { icon: 'shield', tone: 'red', state: 'hot', sub: 'hash mismatch' }),
          bizZone: zone(660, 188, 246, 235, 'Hearth & Roam Backend', { tone: 'orange' }),
          hearth: hearth({ x: 660, y: 132, sub: 'rejects 409 Conflict' }),
          idemStore: box(660, 258, 'Idempotency Store', { icon: 'db', tone: 'violet', sub: 'key -> old SHA-256' }),
          conflictPanel: panel(270, 395, 'HTTP 409 Conflict (payload mismatch)', [
            '! stored: key=550e... ($65 kettle)',
            '! incoming: same key ($83 + beans)',
            '! HTTP 409 Conflict',
            '+ fix: mint new UUID on body edit',
          ]),
        },
        {
          reqEdit: link('compass', 'digestCheck', { label: 'edited + old', fromShift: -10, toShift: -10, tone: 'blue' }),
          toHearth: link('digestCheck', 'hearth', { label: 'hash != old', fromShift: -10, toShift: -10, style: 'fail' }),
          err1: link('hearth', 'digestCheck', { label: '409 Conflict', fromShift: 12, toShift: 12, style: 'fail' }),
          err2: link('digestCheck', 'compass', { label: '409 error', fromShift: 12, toShift: 12, style: 'fail' }),
          compareHash: link('hearth', 'idemStore', { label: 'compare SHA-256', fromSide: 'b', toSide: 't', heads: 'both', tone: 'violet' }),
        },
        [
          { path: ['reqEdit', 'toHearth'], kind: 'ucp', rate: 0.7 },
          { path: ['err1', 'err2'], kind: 'fail', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Headers',
      chapter: 'technique',
      title: 'Normative REST headers and optional authentication',
      body: [
        'Compass mints a fresh <code>Idempotency-Key</code> and sends the full REST header contract defined in <code>rest.openapi.json</code>.',
        'Every call requires <code>UCP-Agent</code> (<code>profile="..."</code>) and <code>Request-Id</code>. Mutating cart and checkout calls also require <code>Idempotency-Key</code>, omitted on <code>GET</code> and <code>/catalog/*</code> reads.',
        'Authentication stays optional per route: Merchants allow open catalog calls or require <code>Authorization: Bearer</code>, <code>X-API-Key</code>, mTLS, or RFC 9421 signing (<code>Signature-Input</code>, <code>Signature</code>, <code>Content-Digest</code>).',
      ],
      callout: {
        kind: 'insight',
        text: 'When signing a POST or PUT body with RFC 9421, <code>Content-Digest</code> binds the raw payload bytes to the signature.',
      },
      changes: [
        '+ Header & Auth Gate, Required per REST call & Auth choices panels',
        '− SHA-256 Digest, Hearth & Roam Backend zone, Idempotency Store & HTTP 409 Conflict panel',
        '~ Status / Code 409 conflict → 200 / 401',
        '~ Retry safe blocked → yes',
      ],
      metrics: { dups: 0, rtts: 6, errCode: '200 / 401', safe: { v: 'yes', tone: 'good' } },
      scene: scene(
        {
          compass: compass({ y: 165, sub: 'fresh UUIDs + auth' }),
          hdrGate: box(395, 165, 'Header & Auth Gate', { icon: 'shield', tone: 'amber', sub: 'required + auth check' }),
          hearth: hearth({ y: 165, sub: 'verified REST call', tags: [tag('200 OK · traced', 'green')] }),
          reqPanel: panel(215, 375, 'Required per REST call', [
            '+ UCP-Agent: profile="https://..."',
            '+ Request-Id: <uuid> (all routes)',
            '+ Idempotency-Key: <uuid> (writes)',
            '# omitted on GET & /catalog/*',
          ]),
          authPanel: panel(585, 375, 'Auth choices (optional/per-op)', [
            '  open | mTLS | X-API-Key',
            '  Authorization: Bearer <token>',
            '+ Signature-Input & Signature',
            '+ Content-Digest: sha-256=:...:',
            '# RFC 9421 + RFC 9530 body hash',
          ]),
        },
        {
          sendHdr: link('compass', 'hdrGate', { label: 'UCP-Agent + IDs', tone: 'blue' }),
          authOk: link('hdrGate', 'hearth', { label: 'sig / auth valid', tone: 'amber' }),
        },
        [{ path: ['sendHdr', 'authOk'], pattern: ['sig', 'ucp'], rate: 0.9 }],
      ),
    },
    {
      short: 'ucp.status',
      chapter: 'technique',
      title: 'ucp.status separates business outcomes from HTTP errors',
      body: [
        'Even when transport, headers, and discovery succeed with <code>HTTP 200</code>, a UCP operation can still fail at the business or negotiation layer.',
        'UCP encodes that outcome in <span class="term">ucp.status</span>, a field inside the <code>ucp</code> envelope set to <code>"success"</code> (default) or <code>"error"</code>.',
        'When intersection fails (<code>capabilities_incompatible</code>) or items sell out (<code>item_unavailable</code>), Hearth &amp; Roam returns <code>HTTP 200</code> with <code>ucp.status: "error"</code>, <code>messages[]</code>, and optional <code>continue_url</code>.',
      ],
      callout: {
        kind: 'tip',
        text: 'Partial issues like <code>quantity_adjusted</code> still return <code>ucp.status: "success"</code> alongside a warning in <code>messages[]</code>.',
      },
      changes: [
        '+ UCP Response Gate & two ucp.status outcome panels',
        '− Header & Auth Gate, Required per REST call & Auth choices panels',
        '~ Status / Code 200 / 401 → 200 error',
      ],
      metrics: { dups: 0, rtts: 6, errCode: { v: '200 error', tone: 'warn' }, safe: 'yes' },
      scene: scene(
        {
          compass: compass({ y: 175, sub: 'parses envelope' }),
          envGate: box(395, 175, 'UCP Response Gate', { icon: 'merge', tone: 'teal', sub: 'HTTP 200 · JSON body' }),
          hearth: hearth({ y: 175, sub: 'handler executed' }),
          okPanel: panel(215, 375, 'ucp.status: "success" (200/201)', [
            '+ HTTP 200 OK / 201 Created',
            '+ ucp.status: "success" (default)',
            '  carries checkout / order JSON',
            '  + optional warning messages[]',
          ]),
          errPanel: panel(585, 375, 'ucp.status: "error" (HTTP 200)', [
            '! HTTP 200 OK (transport ok)',
            '! ucp.status: "error"',
            '! e.g. capabilities_incompatible',
            '! or item_unavailable + messages',
            '# optional continue_url handoff',
          ]),
        },
        {
          reqCall: link('compass', 'envGate', { label: 'valid UCP request', fromShift: -10, toShift: -10, tone: 'blue' }),
          bizExec: link('envGate', 'hearth', { label: 'runs handler', fromShift: -10, toShift: -10, tone: 'orange' }),
          respBack: link('hearth', 'envGate', { label: '200 + ucp.status', fromShift: 12, toShift: 12, tone: 'teal' }),
          toPlat: link('envGate', 'compass', { label: 'success | error', fromShift: 12, toShift: 12, tone: 'teal' }),
        },
        [
          { path: ['reqCall', 'bizExec'], kind: 'ucp', rate: 0.7 },
          { path: ['respBack', 'toPlat'], pattern: ['ucp', 'profile'], rate: 0.8 },
        ],
      ),
    },
    {
      short: 'HTTP errors',
      chapter: 'technique',
      title: 'Transport and protocol failures use standard HTTP status codes',
      body: [
        'When discovery, signatures, auth, or capacity fail before business logic runs, Hearth &amp; Roam returns standard non-2xx HTTP status codes.',
        'Discovery and signing map cleanly: <code>400</code> (<code>invalid_profile_url</code>, <code>digest_mismatch</code>), <code>401</code> + <code>WWW-Authenticate</code> (<code>signature_invalid</code>, <code>key_not_found</code>), <code>422</code> (<code>profile_malformed</code>, <code>version_unsupported</code>), and <code>424</code> (<code>profile_unreachable</code>).',
        'Rate limits and temporary outages return <code>429 Too Many Requests</code> or <code>503 Service Unavailable</code> with a <code>Retry-After</code> header telling Compass when to retry.',
      ],
      callout: {
        kind: 'insight',
        text: 'Discovery and protocol error bodies use <code>{ code, content }</code> (plus optional <code>continue_url</code>), while <code>401</code>, <code>429</code>, and <code>503</code> rely on standard headers.',
      },
      changes: [
        '+ HTTP Status Gate & two HTTP error panels',
        '− UCP Response Gate & two ucp.status outcome panels',
        '~ Status / Code 200 error → 4xx / 503',
        '~ Retry safe yes → backoff',
      ],
      metrics: { dups: 0, rtts: 6, errCode: { v: '4xx / 503', tone: 'warn' }, safe: 'backoff' },
      scene: scene(
        {
          compass: compass({ y: 165, sub: 'handles 4xx / 503' }),
          httpGate: box(395, 165, 'HTTP Status Gate', { icon: 'shield', tone: 'red', sub: 'pre-handler reject' }),
          hearth: hearth({ y: 165, sub: 'HTTP 4xx / 503' }),
          discPanel: panel(215, 375, 'Discovery & Auth HTTP errors', [
            '! 400 invalid_profile_url / digest',
            '! 401 + WWW-Authenticate / sig',
            '! 422 malformed / ver_unsupported',
            '! 424 profile_unreachable',
            '# JSON { code, content, continue }',
          ]),
          protoPanel: panel(585, 375, 'Protocol & Load HTTP errors', [
            '! 403 insufficient permissions',
            '! 409 idempotency payload conflict',
            '! 429 + Retry-After (rate limit)',
            '! 503 + Retry-After (unavailable)',
            '# body optional on 401/429/503',
          ]),
        },
        {
          reqIn: link('compass', 'httpGate', { label: 'REST request', fromShift: -10, toShift: -10, tone: 'blue' }),
          toSrv: link('httpGate', 'hearth', { label: 'preflight check', fromShift: -10, toShift: -10, style: 'dashed', tone: 'slate' }),
          failOut: link('httpGate', 'compass', { label: '4xx / 503 + header', fromShift: 12, toShift: 12, style: 'fail' }),
        },
        [
          { path: ['reqIn'], kind: 'ucp', rate: 0.7 },
          { path: ['failOut'], kind: 'fail', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Trade-offs',
      chapter: 'tradeoff',
      title: 'Idempotency stores and byte-exact checks add operational cost',
      body: [
        'Safe REST retries add server state. Hearth &amp; Roam must store keys per client and operation for 24 to 48 hours, failing closed with <code>503</code> during outages.',
        'Payload matching hashes raw body bytes with SHA-256 (matching <code>Content-Digest</code>). Any proxy that reformats whitespace or JSON key order breaks replay and triggers errors.',
        'Across multi-step REST checkouts, Compass must also track pending <code>Idempotency-Key</code> values per mutation and pair retries with fresh <code>Request-Id</code> correlation IDs.',
      ],
      callout: {
        kind: 'warn',
        text: 'Never fail open when the idempotency store is unavailable: returning <code>503</code> prevents silent duplicate charges.',
      },
      changes: [
        '+ Intermediary / Edge, Hearth & Roam Backend zone, Idempotency Store & trade-offs panel',
        '− HTTP Status Gate & two HTTP error panels',
        '~ Status / Code 4xx / 503 → 503 fail-closed',
        '~ Retry safe backoff → stateful',
      ],
      metrics: { dups: 0, rtts: 6, errCode: '503 fail-closed', safe: { v: 'stateful', tone: 'warn' } },
      scene: scene(
        {
          compass: compass({ x: 90, y: 132, sub: 'key + Req-Id' }),
          proxy: box(370, 132, 'Intermediary / Edge', { icon: 'connector', tone: 'amber', sub: 'keeps raw bytes' }),
          bizZone: zone(660, 188, 246, 235, 'Hearth & Roam Backend', { tone: 'orange' }),
          hearth: hearth({ x: 660, y: 132, sub: '503 fail-closed' }),
          idemStore: box(660, 258, 'Idempotency Store', { icon: 'db', tone: 'violet', state: 'hot', sub: '24-48h TTL · raw SHA-256' }),
          tradePanel: panel(255, 385, 'REST binding engineering trade-offs', [
            '! store down -> fail closed 503',
            '! 24-48h TTL state per client/op',
            '! raw SHA-256 breaks on rewrites',
            '! new Idempotency-Key per edit',
            '+ Request-Id traces every hop',
          ]),
        },
        {
          cToP: link('compass', 'proxy', { label: 'key + Req-Id', tone: 'blue' }),
          pToH: link('proxy', 'hearth', { label: 'raw JSON', tone: 'amber' }),
          hToDb: link('hearth', 'idemStore', { label: '24-48h TTL', fromSide: 'b', toSide: 't', heads: 'both', tone: 'violet' }),
        },
        [{ path: ['cToP', 'pToH'], pattern: ['ucp', 'sig'], rate: 0.8 }],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap: reliable, typed shopping over HTTP and REST',
      body: [
        `<ul class="takeaways">
          <li><b>Discovery &amp; TLS:</b> Resolve <code>endpoint</code> under <code>services["dev.ucp.shopping"]</code> (<code>transport: "rest"</code>) from <code>/.well-known/ucp</code>, serving RFC 8259 JSON over TLS 1.3+.</li>
          <li><b>OpenAPI routes:</b> Bind actions to <code>/checkout-sessions</code>, <code>/checkout-sessions/{id}</code>, <code>/complete</code>, <code>/cancel</code>, <code>/carts</code>, <code>/orders/{id}</code>, and read-only <code>POST /catalog/*</code>.</li>
          <li><b>Safe retries:</b> Send a UUID <code>Idempotency-Key</code> (≥ 24 h store) on writes and <code>Request-Id</code> on every call. Mint a fresh key after body edits to avoid <code>409</code>.</li>
          <li><b>Headers &amp; auth:</b> Include <code>UCP-Agent</code> on all calls, adding <code>Authorization</code>, <code>X-API-Key</code>, mTLS, or RFC 9421 signatures as required.</li>
          <li><b>Envelopes vs transport errors:</b> Use <code>ucp.status</code> (<code>"success" | "error"</code>) for business outcomes on <code>HTTP 200</code>, and standard <code>4xx</code>/<code>503</code> codes for protocol failures.</li>
        </ul>`,
      ],
      callout: {
        kind: 'next',
        text: 'Next up: <b>AI-Native Transports: MCP &amp; A2A Bindings</b>. How the exact same negotiated UCP operations run over Model Context Protocol tools and Agent2Agent messages.',
      },
      changes: [
        '+ UCP REST Binding hub & REST transport contract checklist',
        '− Intermediary / Edge, Hearth & Roam Backend zone, Idempotency Store & trade-offs panel',
        '~ Status / Code 503 fail-closed → 200 OK',
        '~ Retry safe stateful → yes',
      ],
      metrics: { dups: { v: 0, tone: 'good' }, rtts: 6, errCode: { v: '200 OK', tone: 'good' }, safe: { v: 'yes', tone: 'good' } },
      scene: scene(
        {
          compass: compass({ y: 175, sub: 'UCP-Agent + UUIDs', tags: [tag('retry safe', 'green')] }),
          restCore: box(395, 175, 'UCP REST Binding', {
            icon: 'connector',
            tone: 'teal',
            sub: 'TLS 1.3 · OpenAPI 3.1',
            tags: [tag('v2026-08-25', 'green')],
          }),
          hearth: hearth({ y: 175, sub: '24h idem · 200/4xx', tags: [tag('0 duplicate orders', 'green')] }),
          recapPanel: panel(400, 385, 'REST transport contract checklist', [
            '+ TLS >= 1.3 & application/json',
            '+ UCP-Agent + Request-Id (all)',
            '+ Idempotency-Key (writes, >=24h)',
            '+ ucp.status: business outcome',
            '+ 400/401/409/422/424/429/503',
          ]),
        },
        {
          r1: link('compass', 'restCore', { label: 'headers + JSON', tone: 'blue' }),
          r2: link('restCore', 'hearth', { label: '200 / 201 / 4xx', tone: 'orange', heads: 'both' }),
        },
        [{ path: ['r1', 'r2'], pattern: ['sig', 'ucp'], bounce: true, back: 'ucp', rate: 0.9 }],
      ),
    },
  ],
};
