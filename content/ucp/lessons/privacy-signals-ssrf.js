import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// Cast: Maya (Shopper), Compass (Platform), Hearth & Roam (Business / MoR),
// plus Fetch Guard, Fraud Engine, Attribution/Consent, and Cache/Integrity nodes.
const maya = (o = {}) =>
  box(102, 72, 'Maya', { icon: 'user', tone: 'slate', sub: 'chk_204 shopper', ...o });

const compass = (o = {}) =>
  box(102, 214, 'Compass', { icon: 'globe', tone: 'blue', sub: '1,000s of stores', ...o });

const hearth = (o = {}) =>
  box(690, 214, 'Hearth & Roam', { icon: 'cart', tone: 'orange', sub: 'Business · MoR', ...o });

const vpcZone = (o = {}) =>
  zone(688, 356, 208, 198, 'Private VPC', { tone: 'red', dashed: true, sub: 'RFC 6890', ...o });

const metaIp = (o = {}) =>
  box(688, 316, '169.254.169.254', { icon: 'lock', tone: 'red', sub: 'cloud metadata', ...o });

const vpcHost = (o = {}) =>
  box(688, 404, '10.0.0.5 (VPC)', { icon: 'db', tone: 'red', sub: '127.0.0.1 · internal', ...o });

export default {
  id: 'privacy-signals-ssrf',
  title: 'Signals, Attribution, Privacy & Safe Profile Fetching',
  summary: 'SSRF-safe profile fetching, fraud signals, referral attribution, and actor-scoped data privacy.',
  minutes: 10,
  level: 'intermediate',
  metrics: [
    { key: 'ssrfBlk', label: 'SSRF blocked' },
    { key: 'piiLeak', label: 'PII over-shared', better: 'lower' },
    { key: 'cacheOk', label: 'Cache fresh' },
    { key: 'risk', label: 'Fraud score', better: 'lower' },
  ],
  legend: ['sig', 'ucp', 'profile', 'fail'],
  goals: [
    { text: 'How SSRF and DNS rebinding hijack naive UCP-Agent profile fetchers', step: 2 },
    { text: 'How HTTPS, 3xx blocking, socket IP pinning, and 128 KiB caps stop SSRF', step: 3 },
    { text: 'How fraud signals score risk via observed facts and signed attestations', step: 5 },
    { text: 'How explicit attribution restores campaign credit without negotiation', step: 6 },
    { text: 'How actor isolation, TLS, and buyer_consent cut PII over-sharing to 0', step: 7 },
    { text: 'How HTTP Cache-Control, ETag, and AP2 keep discovery fresh and orders bound', step: 8 },
  ],
  quiz: [
    {
      q: 'An attacker sends <code>UCP-Agent: profile="https://evil.example/ucp"</code>. Hearth &amp; Roam validates HTTPS syntax and resolves DNS once to a public IP, then calls stock <code>fetch()</code>, which hits <code>169.254.169.254</code>. What stops both <code>302</code> bounces and DNS rebinding?',
      options: [
        'Require HTTP Cache-Control: no-store on every profile so stale IPs never stay cached',
        'Reject all 3xx redirects, validate the resolved IP against RFC 6890, and pin that IP on the socket',
        'Allow 3xx redirects only when the redirect target hostname ends in the same top-level domain',
        'Block literal IP hostnames in URLs while letting the OS resolver pick any IP at TCP connect',
      ],
      answer: 1,
      why: 'Pre-flight DNS checks and hostname regexes fail if a short-TTL record rebinds before connect or if a <code>302</code> bounces to <code>169.254.169.254</code>. Conformant fetchers require HTTPS, refuse all <code>3xx</code> redirects, block RFC 6890 special-use IPs, and pin the validated IP onto the socket.',
    },
    {
      q: 'Maya enters a spoofed IP string in Compass’s chat box, and Compass also observes Maya’s real connection IP and holds a signed device attestation. Under UCP <code>signals</code>, what may Compass send on checkout?',
      options: [
        'Both strings merged under buyer.signals, using camelCase keys so custom extensions do not collide',
        'Any value Maya typed, because Businesses validate signals only against shopper-entered fields',
        'Only payment token references, since device IP and user agent belong exclusively inside attribution',
        'Directly observed telemetry and the signed attestation keyed by reverse-domain identifiers',
      ],
      answer: 3,
      why: 'Per <code>signals.json</code>, <code>signals</code> MUST NOT contain buyer-asserted claims: Platforms send direct observations (such as <code>buyer_ip</code> and <code>user_agent</code> under <code>dev.ucp</code>) or verifiable third-party attestations, always keyed by reverse-domain names.',
    },
    {
      q: 'Compass creates a Hearth &amp; Roam checkout with <code>attribution: { campaign_source: "compass", gclid: "cl_99" }</code>, while Hearth &amp; Roam never listed attribution in <code>/.well-known/ucp</code>. What happens through order completion?',
      options: [
        'Negotiation and flow stay unaffected, buyer_consent governs analytics use, and Order keeps a read-only snapshot',
        'Hearth &amp; Roam rejects the checkout with 422 because attribution requires capability intersection',
        'Hearth &amp; Roam strips gclid at checkout and lets Compass mutate attribution later on the Order',
        'Compass must convert numeric campaign_id values to JSON numbers so Order totals match attribution',
      ],
      answer: 0,
      why: '<code>attribution</code> is an informational, URL-style string dictionary sent on catalog, cart, and checkout without negotiation, so its presence or absence never changes protocol flow. Because click IDs can be pseudonymous personal data, <code>buyer_consent</code> governs processing, and <code>dev.ucp.shopping.order</code> stores a read-only snapshot.',
    },
    {
      q: 'Hearth &amp; Roam caches Compass’s profile under a <code>60</code>-second TTL floor and receives a signed checkout request whose <code>kid</code> is missing from the cached <code>keys[]</code>. Meanwhile, Maya picked local pickup and paid via VaultPay. Which behavior is conformant?',
      options: [
        'Force-refresh the profile on every incoming call, echo VaultPay’s token back, and forward Maya’s address to carriers',
        'Wait for max-age to expire without refreshing, persist fraud signals permanently, and log the raw credential',
        'Force-refresh once per TTL floor via ETag, omit VaultPay’s token in responses, and skip carrier address sharing',
        'Serve profiles with Cache-Control: no-store, follow one 302 redirect for key rotation, and drop TLS 1.3',
      ],
      answer: 2,
      why: 'On an unknown <code>kid</code>, fetchers force-refresh once per 60-second TTL floor using validators like <code>ETag</code> (never bypassing cache on every call or sending <code>no-store</code>). Under data minimization, tokens never echo back (<code>ucp_response: "omit"</code>) and shipping addresses are shared with carriers only when shipping is selected.',
    },
  ],
  steps: [
    {
      short: 'Scale edge',
      chapter: 'setup',
      title: 'Compass scales across merchants into Hearth & Roam’s edge',
      body: [
        'Compass scales to thousands of merchants and sends catalog and checkout calls (<code>chk_204</code>) for Maya to Hearth &amp; Roam with <code>UCP-Agent</code> headers.',
        'At production scale, Hearth &amp; Roam’s edge server must fetch caller profiles safely, score automated risk, track campaign provenance, and protect buyer data.',
      ],
      callout: {
        kind: 'insight',
        text: 'Production UCP merges discovery networking, abuse defense, marketing metrics, and privacy compliance on one edge path.',
      },
      metrics: { ssrfBlk: 'pending', piiLeak: 0, cacheOk: 'cold', risk: 20 },
      scene: scene(
        {
          maya: maya(),
          compass: compass(),
          platProf: box(400, 72, 'Platform Profile', { icon: 'file', tone: 'teal', sub: 'UCP-Agent URI' }),
          edgeNode: box(400, 214, 'Edge Gateway', { icon: 'service', tone: 'orange', sub: 'fetch · risk · privacy' }),
          hearth: hearth(),
          setupPanel: panel(400, 418, 'Production edge pipeline', [
            '> 1. Resolve UCP-Agent profile',
            '> 2. Score automated session risk',
            '> 3. Route referral & buyer PII',
            '# All on one HTTPS edge path',
          ]),
        },
        {
          ask: link('maya', 'compass', { label: 'shop', fromSide: 'b', toSide: 't', tone: 'slate' }),
          toEdge: link('compass', 'edgeNode', { label: 'POST /checkout', tone: 'blue' }),
          fetchPlat: link('edgeNode', 'platProf', { label: 'fetch profile', fromSide: 't', toSide: 'b', style: 'dashed', tone: 'teal' }),
          toBiz: link('edgeNode', 'hearth', { label: 'chk_204', tone: 'orange' }),
        },
        [
          { path: ['ask', 'toEdge', 'toBiz'], kind: 'ucp', rate: 0.8 },
          { path: ['fetchPlat'], kind: 'profile', bounce: true, back: 'profile', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'SSRF attack',
      chapter: 'problem',
      title: 'Untrusted UCP-Agent URLs trigger SSRF and DNS rebinding',
      body: [
        'An attacker sends <code>UCP-Agent: profile="https://evil.example/ucp"</code>. Trusting the domain name invites <span class="term">SSRF</span> (Server-Side Request Forgery): tricking a server into probing internal endpoints.',
        'First, <code>evil.example</code> answers with a <code>302</code> redirect to cloud metadata at <code>169.254.169.254</code>.',
        'Second, <span class="term">DNS rebinding</span> swaps the domain’s IP mid-lookup from a public address to <code>127.0.0.1</code> or <code>10.0.0.5</code> inside the VPC.',
      ],
      callout: {
        kind: 'warn',
        text: 'Checking hostname syntax before lookup cannot stop <code>3xx</code> redirects or a short-TTL DNS record rebinding into private VPC subnets.',
      },
      changes: [
        '+ Rogue Caller, Naive Fetcher & Private VPC',
        '+ SSRF & DNS rebinding attack panel',
        '− Platform Profile, Edge Gateway & Production edge pipeline',
        '~ SSRF blocked pending → exposed',
      ],
      metrics: { ssrfBlk: { v: 'exposed', tone: 'bad' }, piiLeak: 0, cacheOk: 'cold', risk: 20 },
      scene: scene(
        {
          maya: maya({ state: 'dim', sub: 'legitimate traffic' }),
          compass: compass({ x: 102, y: 162, state: 'dim', sub: 'normal checkout' }),
          attacker: box(96, 332, 'Rogue Caller', { icon: 'alert', tone: 'red', sub: 'evil.example/ucp' }),
          naiveFetch: box(384, 274, 'Naive Fetcher', {
            icon: 'connector',
            tone: 'red',
            state: 'hot',
            sub: 'follows 3xx · TOCTOU DNS',
            tags: [tag('no IP pin', 'red')],
          }),
          hearth: hearth({ x: 690, y: 162, sub: 'VPC edge host' }),
          vpcZone: vpcZone(),
          metaIp: metaIp(),
          vpcHost: vpcHost(),
          ssrfPanel: panel(384, 424, 'SSRF & DNS rebinding attack', [
            '! UCP-Agent: evil.example/ucp',
            '! 302 -> 169.254.169.254 metadata',
            '! DNS rebinds -> 127.0.0.1 / 10/8',
            '# Hostname check alone fails',
          ]),
        },
        {
          normal: link('compass', 'hearth', { label: 'chk_204', style: 'dashed', tone: 'blue' }),
          atkReq: link('attacker', 'naiveFetch', { label: 'evil URL', tone: 'red' }),
          redirMeta: link('naiveFetch', 'metaIp', { label: '302 redir', fromSide: 'r', toSide: 'l', fromShift: -10, labelAt: 0.24, style: 'fail' }),
          rebindVpc: link('naiveFetch', 'vpcHost', { label: 'DNS rebind', fromSide: 'r', toSide: 'l', fromShift: 14, labelAt: 0.24, style: 'fail' }),
        },
        [
          { path: ['normal'], kind: 'ucp', rate: 0.5 },
          { path: ['atkReq', 'redirMeta'], kind: 'fail', rate: 0.85 },
          { path: ['atkReq', 'rebindVpc'], kind: 'fail', rate: 0.85 },
        ],
      ),
    },
    {
      short: 'Fetch guard',
      chapter: 'solution',
      title: 'HTTPS, no 3xx, socket IP pinning, and 128 KiB caps block SSRF',
      body: [
        'Hearth &amp; Roam adds a hardened Fetch Guard across every <code>UCP-Agent</code>, <code>jwks_uri</code>, and CIMD fetch. It enforces HTTPS, rejects all <code>3xx</code> redirects, sets timeouts, and caps bodies at <code>≥ 128 KiB</code> (profiles stay under <code>5 KiB</code>).',
        'It checks resolved IPs against RFC 6890 loopback, link-local (<code>169.254.169.254</code>), and private ranges right at connection time. Loopback is allowed only on same-host local dev.',
        'Pinning that vetted IP onto the socket stops DNS rebinding, flipping SSRF defense to <code>blocked</code>.',
      ],
      callout: {
        kind: 'tip',
        text: 'For unknown platforms, bound discovery with an LRU cache, global rate limits, backoff, or async <code>503</code> + <code>Retry-After</code>.',
      },
      changes: [
        '+ Fetch Guard',
        '+ Hardened fetch rules panel',
        '− Naive Fetcher & SSRF & DNS rebinding attack panel',
        '~ SSRF blocked exposed → blocked',
      ],
      metrics: { ssrfBlk: { v: 'blocked', tone: 'good' }, piiLeak: 0, cacheOk: 'cold', risk: 20 },
      scene: scene(
        {
          maya: maya(),
          compass: compass({ x: 102, y: 162, sub: 'compass.example' }),
          attacker: box(96, 332, 'Rogue Caller', { icon: 'alert', tone: 'red', sub: '302 / rebind attempt' }),
          fetchGuard: box(384, 274, 'Fetch Guard', {
            icon: 'shield',
            tone: 'amber',
            sub: 'HTTPS · no 3xx · IP pin',
            tags: [tag('timeout · ≥128 KiB', 'amber'), tag('RFC 6890 block', 'green')],
          }),
          hearth: hearth({ x: 690, y: 162, sub: 'safe profile loaded' }),
          vpcZone: vpcZone({ state: 'dim' }),
          metaIp: metaIp({ state: 'down' }),
          vpcHost: vpcHost({ state: 'down' }),
          guardPanel: panel(384, 424, 'Hardened fetch rules', [
            '+ HTTPS only; reject all 3xx',
            '+ Pin vetted IP on socket',
            '! Block RFC 6890 / 169.254.169.254',
            '+ Timeout + body cap >= 128 KiB',
          ]),
        },
        {
          ask: link('maya', 'compass', { label: 'shop', fromSide: 'b', toSide: 't', tone: 'slate' }),
          normal: link('compass', 'hearth', { label: 'UCP-Agent ok', tone: 'blue' }),
          atkReq: link('attacker', 'fetchGuard', { label: 'evil URL', tone: 'red' }),
          blkMeta: link('fetchGuard', 'metaIp', { label: '3xx drop', fromSide: 'r', toSide: 'l', fromShift: -10, labelAt: 0.24, style: 'fail' }),
          blkVpc: link('fetchGuard', 'vpcHost', { label: 'RFC 6890', fromSide: 'r', toSide: 'l', fromShift: 14, labelAt: 0.24, style: 'fail' }),
          safeProf: link('fetchGuard', 'hearth', { label: 'vetted profile', fromSide: 't', toSide: 'b', style: 'dashed', tone: 'teal' }),
        },
        [
          { path: ['ask', 'normal'], kind: 'ucp', rate: 0.7 },
          { path: ['atkReq', 'blkMeta'], kind: 'fail', rate: 0.8 },
          { path: ['atkReq', 'blkVpc'], kind: 'fail', rate: 0.8 },
          { path: ['safeProf'], kind: 'profile', rate: 0.65 },
        ],
      ),
    },
    {
      short: 'Blind & leaky',
      chapter: 'problem',
      title: 'Blind fraud engines block agents while ad-hoc tracking leaks PII',
      body: [
        'With fetching safe, automated Compass sessions hit Hearth &amp; Roam’s fraud pipeline without browser session context. Hearth &amp; Roam flags valid AI checkouts like carding bots, pushing the fraud score to <code>85</code>.',
        'At the same time, marketing teams lose referral credit when browser cookies vanish.',
        'Ad-hoc workarounds dump raw browser cookies, full buyer addresses, and unmasked identifiers into every API call, causing <code>2</code> classes of PII over-sharing.',
      ],
      callout: {
        kind: 'warn',
        text: 'Neither extreme works: zero device context triggers false bot blocks, while dumping raw cookies and PII violates data minimization.',
      },
      changes: [
        '+ Fraud Engine, Ad-Hoc Tracking Blob & Marketing Analytics',
        '+ Blind fraud & over-sharing panel',
        '− Rogue Caller, Fetch Guard, Private VPC, 169.254.169.254, 10.0.0.5 (VPC) & Hardened fetch rules',
        '~ PII over-shared 0 → 2',
        '~ Fraud score 20 → 85',
      ],
      metrics: { ssrfBlk: { v: 'blocked', tone: 'good' }, piiLeak: { v: 2, tone: 'bad' }, cacheOk: 'cold', risk: { v: 85, tone: 'bad' } },
      scene: scene(
        {
          maya: maya({ sub: 'blocked · PII exposed' }),
          compass: compass({ sub: 'no context · dumps PII' }),
          riskBox: box(404, 114, 'Fraud Engine', {
            icon: 'shield',
            tone: 'red',
            state: 'hot',
            sub: 'no session telemetry',
            tags: [tag('risk: 85 · bot block', 'red')],
          }),
          leakBox: box(404, 260, 'Ad-Hoc Tracking Blob', {
            icon: 'alert',
            tone: 'red',
            state: 'hot',
            sub: 'cookies + full buyer PII',
            tags: [tag('piiLeak: 2', 'red')],
          }),
          hearth: hearth({ x: 690, y: 176, tone: 'red', sub: 'blocks · 0 attr credit' }),
          mktBox: box(690, 316, 'Marketing Analytics', {
            icon: 'chart',
            tone: 'red',
            state: 'down',
            sub: '0% referral credit',
          }),
          prob2Panel: panel(400, 424, 'Blind fraud & over-sharing', [
            '! Zero device context -> risk 85',
            '! Cookies dropped -> 0 credit',
            '! Ad-hoc blobs leak PII (2)',
            '> Need signals + scoped data',
          ]),
        },
        {
          ask: link('maya', 'compass', { label: 'buy kettle', fromSide: 'b', toSide: 't', tone: 'slate' }),
          noSig: link('compass', 'riskBox', { label: 'blind call', fromSide: 'r', toSide: 'l', style: 'fail' }),
          botAlert: link('riskBox', 'hearth', { label: 'carding block', fromSide: 'r', toSide: 'l', toShift: -12, style: 'fail' }),
          dumpPii: link('compass', 'leakBox', { label: 'raw PII', fromSide: 'r', toSide: 'l', style: 'fail' }),
          overShare: link('leakBox', 'hearth', { label: 'over-shared', fromSide: 'r', toSide: 'l', toShift: 12, style: 'fail' }),
          lostCredit: link('hearth', 'mktBox', { label: 'credit lost', fromSide: 'b', toSide: 't', style: 'fail' }),
        },
        [
          { path: ['ask', 'noSig', 'botAlert'], kind: 'fail', rate: 0.85 },
          { path: ['dumpPii', 'overShare', 'lostCredit'], kind: 'fail', rate: 0.75 },
        ],
      ),
    },
    {
      short: 'Signals',
      chapter: 'solution',
      title: 'Structured fraud signals score risk via observed facts and attestations',
      body: [
        'Compass replaces ad-hoc tracking with UCP <span class="term">fraud signals</span> (<code>signals</code> under <code>common/types/signals.json</code>) on catalog, cart, and checkout calls. Values MUST be direct observations or verifiable signed attestations, never buyer-asserted claims.',
        'All keys use reverse-domain naming: <code>buyer_ip</code> and <code>user_agent</code> under <code>dev.ucp</code> plus extension attestations carrying <code>provider_jwks</code>, <code>kid</code>, and <code>sig</code>. Fraud score drops to <code>12</code>.',
        'Businesses may emit <code>messages[]</code> with <code>code: "signal"</code> and <code>path</code>: <code>error</code> blocks progress while <code>info</code> advises.',
      ],
      callout: {
        kind: 'tip',
        text: 'Signal fields can hold PII, so include only relevant transaction telemetry and purge it once fraud review ends.',
      },
      changes: [
        '+ signals{} Object & Signals & feedback schema panel',
        '− Ad-Hoc Tracking Blob, Marketing Analytics & Blind fraud & over-sharing panel',
        '~ Fraud Engine clears (risk 85 → 12)',
        '~ PII over-shared 2 → 1',
      ],
      metrics: { ssrfBlk: { v: 'blocked', tone: 'good' }, piiLeak: { v: 1, tone: 'warn' }, cacheOk: 'cold', risk: { v: 12, tone: 'good' } },
      scene: scene(
        {
          maya: maya({ sub: 'verified session' }),
          compass: compass({ sub: 'observes IP + UA' }),
          sigBox: box(400, 114, 'signals{} Object', {
            icon: 'bell',
            tone: 'pink',
            sub: 'observed IP/UA + attestation',
            tags: [tag('reverse-DNS keys', 'teal')],
          }),
          riskBox: box(400, 260, 'Fraud Engine', {
            icon: 'shield',
            tone: 'green',
            sub: 'verifies sig · code: "signal"',
            tags: [tag('risk: 12 · passed', 'green')],
          }),
          hearth: hearth({ sub: 'approves chk_204' }),
          sigPanel: panel(400, 424, 'Signals & feedback schema', [
            '+ dev.ucp: buyer_ip / user_agent',
            '+ Signed attestation (jwks + kid)',
            '! Never buyer-asserted claims',
            '> messages[]: code="signal"',
          ]),
        },
        {
          ask: link('maya', 'compass', { label: 'session', fromSide: 'b', toSide: 't', tone: 'slate' }),
          sendSig: link('compass', 'sigBox', { label: 'observed + sig', fromSide: 'r', toSide: 'l', tone: 'pink' }),
          toRiskBiz: link('sigBox', 'hearth', { label: 'signals[]', fromSide: 'r', toSide: 'l', toShift: -12, tone: 'pink' }),
          evalRisk: link('hearth', 'riskBox', { label: 'risk 12 · ok', fromSide: 'l', toSide: 'r', fromShift: 12, heads: 'both', tone: 'green' }),
          askMore: link('riskBox', 'compass', { label: 'code: "signal"', fromSide: 'l', toSide: 'r', toShift: 14, style: 'dashed', tone: 'amber' }),
        },
        [
          { path: ['ask', 'sendSig', 'toRiskBiz', 'evalRisk'], kind: 'sig', rate: 0.8 },
          { path: ['askMore'], kind: 'ucp', rate: 0.55 },
        ],
      ),
    },
    {
      short: 'Attribution',
      chapter: 'solution',
      title: 'Explicit attribution restores campaign credit without negotiation',
      body: [
        'To credit campaigns without covert tracking cookies, Compass sends <span class="term">attribution</span> (<code>shopping/types/attribution.json</code>) on catalog, cart, and checkout requests.',
        'It is a flat dictionary of URL-style string values (<code>campaign_id</code>, <code>campaign_source</code>, <code>gclid</code>), where numbers or booleans are string-encoded.',
        'Businesses never negotiate it, and its presence never alters responses. On completion, <code>dev.ucp.shopping.order</code> stores a read-only snapshot of the originating checkout’s attribution.',
      ],
      callout: {
        kind: 'insight',
        text: 'Click IDs can act as pseudonymous personal data, so <code>dev.ucp.shopping.buyer_consent</code> lets buyers govern marketing and analytics tracking.',
      },
      changes: [
        '+ attribution{} Payload, Order Snapshot & Marketing Analytics',
        '+ Attribution lifecycle panel',
        '− signals{} Object, Fraud Engine & Signals & feedback schema panel',
      ],
      metrics: { ssrfBlk: { v: 'blocked', tone: 'good' }, piiLeak: { v: 1, tone: 'warn' }, cacheOk: 'cold', risk: { v: 12, tone: 'good' } },
      scene: scene(
        {
          maya: maya({ sub: 'via spring_2026 ad' }),
          compass: compass({ sub: 'sends attribution{}' }),
          attrBox: box(392, 120, 'attribution{} Payload', {
            icon: 'bell',
            tone: 'pink',
            sub: 'campaign_id · gclid · strings',
            tags: [tag('optional · non-negotiated', 'teal')],
          }),
          orderBox: box(392, 264, 'Order Snapshot', {
            icon: 'registry',
            tone: 'orange',
            sub: 'read-only on Order',
            tags: [tag('consent-gated PII', 'amber')],
          }),
          hearth: hearth({ x: 696, y: 170, sub: 'snapshots on order' }),
          mktBox: box(696, 314, 'Marketing Analytics', {
            icon: 'chart',
            tone: 'green',
            sub: 'campaign credit ok',
          }),
          attrPanel: panel(400, 424, 'Attribution lifecycle', [
            '+ Flat map: all string values',
            '+ Sent on catalog, cart, checkout',
            '+ Read-only snapshot on Order',
            '! Never affects negotiation',
          ]),
        },
        {
          ask: link('maya', 'compass', { label: 'ad click', fromSide: 'b', toSide: 't', tone: 'slate' }),
          sendAttr: link('compass', 'attrBox', { label: 'POST /checkout', fromSide: 'r', toSide: 'l', tone: 'blue' }),
          attrBiz: link('attrBox', 'hearth', { label: 'optional', fromSide: 'r', toSide: 'l', toShift: -10, tone: 'pink' }),
          snapOrd: link('hearth', 'orderBox', { label: 'emits snapshot', fromSide: 'l', toSide: 'r', fromShift: 12, tone: 'orange' }),
          toMkt: link('orderBox', 'mktBox', { label: 'if consented', fromSide: 'r', toSide: 'l', style: 'dashed', tone: 'green' }),
        },
        [
          { path: ['ask', 'sendAttr', 'attrBiz'], kind: 'ucp', rate: 0.85 },
          { path: ['snapOrd', 'toMkt'], kind: 'profile', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Data privacy',
      chapter: 'technique',
      title: 'Actor isolation, TLS, and buyer_consent cut PII over-sharing to 0',
      body: [
        'Hearth &amp; Roam drops residual leaks to <code>0</code> by enforcing strict actor boundaries over HTTPS (deployed with TLS 1.3 transport encryption).',
        'Buyer shipping addresses flow only to Hearth &amp; Roam and its carrier when shipping is chosen (never on pickup). Payment credentials stay with VaultPay and ClearSettle with zero response echo (<code>ucp_response: "omit"</code>).',
        'Meanwhile, <code>dev.ucp.shopping.buyer_consent</code> gates marketing and analytics on attribution, and fraud signals expire after order review.',
      ],
      callout: {
        kind: 'tip',
        text: 'UCP mandates HTTPS on all wires and requires PCI-DSS and GDPR-compliant handling of payment credentials and personal identifiers.',
      },
      changes: [
        '+ VaultPay / PSP, Consent Gate, Actor Isolation & Shipping Carrier',
        '+ Actor-scoped data minimization panel',
        '− attribution{} Payload, Order Snapshot, Marketing Analytics & Attribution lifecycle panel',
        '~ PII over-shared 1 → 0',
      ],
      metrics: { ssrfBlk: { v: 'blocked', tone: 'good' }, piiLeak: { v: 0, tone: 'good' }, cacheOk: 'cold', risk: { v: 12, tone: 'good' } },
      scene: scene(
        {
          maya: maya({ sub: 'minimized PII' }),
          compass: compass({ sub: 'TLS 1.3 · scoped data' }),
          vaultpay: box(102, 356, 'VaultPay / PSP', { icon: 'key', tone: 'violet', sub: 'creds · no echo' }),
          consentGate: box(400, 120, 'Consent Gate', {
            icon: 'shield',
            tone: 'amber',
            sub: 'buyer_consent + short TTL',
            tags: [tag('piiLeak: 0', 'green')],
          }),
          actorIso: box(400, 264, 'Actor Isolation', {
            icon: 'lock',
            tone: 'teal',
            sub: 'TLS 1.3 · ucp_response: omit',
            tags: [tag('GDPR + PCI-DSS', 'green')],
          }),
          hearth: hearth({ y: 170, sub: 'MoR · drops signals' }),
          carrier: box(690, 314, 'Shipping Carrier', { icon: 'truck', tone: 'teal', sub: 'addr only if shipping' }),
          privPanel: panel(400, 424, 'Actor-scoped data minimization', [
            '+ Ship addr: Business / carrier',
            '+ Creds: CP / PSP (no echo)',
            '+ Signals: drop post-review',
            '+ Attr: gated by buyer_consent',
          ]),
        },
        {
          ask: link('maya', 'compass', { label: 'consent picks', fromSide: 'b', toSide: 't', tone: 'slate' }),
          tokIn: link('vaultpay', 'compass', { label: 'opaque token', fromSide: 't', toSide: 'b', tone: 'violet' }),
          toCons: link('compass', 'consentGate', { label: 'buyer_consent', fromSide: 'r', toSide: 'l', tone: 'amber' }),
          consBiz: link('consentGate', 'hearth', { label: 'gated attrs', fromSide: 'r', toSide: 'l', toShift: -12, tone: 'amber' }),
          toIso: link('compass', 'actorIso', { label: 'TLS 1.3 + tok', fromSide: 'r', toSide: 'l', tone: 'teal' }),
          isoBiz: link('actorIso', 'hearth', { label: 'no echo', fromSide: 'r', toSide: 'l', toShift: 12, tone: 'orange' }),
          toCarr: link('hearth', 'carrier', { label: 'addr if ship', fromSide: 'b', toSide: 't', style: 'dashed', tone: 'teal' }),
        },
        [
          { path: ['tokIn', 'toIso', 'isoBiz'], kind: 'sig', rate: 0.75 },
          { path: ['ask', 'toCons', 'consBiz'], kind: 'ucp', rate: 0.75 },
          { path: ['toCarr'], kind: 'profile', rate: 0.55 },
        ],
      ),
    },
    {
      short: 'Fresh & bound',
      chapter: 'technique',
      title: 'HTTP Cache-Control, ETag, and AP2 keep discovery fresh and orders bound',
      body: [
        'To keep keys fresh without origin floods, published profiles MUST send <code>Cache-Control: public</code> with <code>max-age</code> ≥ <code>60</code> seconds and forbid <code>private</code>, <code>no-store</code>, or <code>no-cache</code>. Profiles should also include an <code>ETag</code> or <code>Last-Modified</code> validator.',
        'Fetchers enforce a <code>60</code>-second TTL floor, support <code>stale-while-revalidate</code>, and force-refresh once per TTL floor on an unknown <code>kid</code> (<code>cacheOk: "fresh"</code>).',
        'For high-value orders, RFC 9421 signatures and <code>dev.ucp.common.payment.ap2_mandate</code> bind terms and buyer authorization into non-repudiable order records.',
      ],
      callout: {
        kind: 'insight',
        text: '<code>ETag</code> revalidation keeps warm fetches cheap, while the once-per-TTL-floor guard stops attackers from flooding origins with bogus <code>kid</code> headers.',
      },
      changes: [
        '+ Profile Cache, /.well-known/ucp, Integrity Verifier & Order Record',
        '+ Cache freshness & non-repudiation panel',
        '− VaultPay / PSP, Consent Gate, Actor Isolation & Shipping Carrier',
        '~ Cache fresh cold → fresh',
      ],
      metrics: { ssrfBlk: { v: 'blocked', tone: 'good' }, piiLeak: { v: 0, tone: 'good' }, cacheOk: { v: 'fresh', tone: 'good' }, risk: { v: 12, tone: 'good' } },
      scene: scene(
        {
          maya: maya({ sub: 'signs AP2 mandate' }),
          compass: compass({ sub: 'RFC 9421 + AP2 VDC' }),
          profCache: box(400, 108, 'Profile Cache', {
            icon: 'layers',
            tone: 'teal',
            sub: '60s floor · SWR · kid guard',
            tags: [tag('cacheOk: fresh', 'green')],
          }),
          wkBox: box(690, 76, '/.well-known/ucp', {
            icon: 'file',
            tone: 'teal',
            sub: 'public · max-age>=60',
          }),
          integrityBox: box(400, 258, 'Integrity Verifier', {
            icon: 'shield',
            tone: 'amber',
            sub: 'RFC 9421 + AP2 VDC',
            tags: [tag('non-repudiable', 'green')],
          }),
          hearth: hearth({ y: 204, sub: 'verifies sig + ETag' }),
          orderRec: box(690, 332, 'Order Record', {
            icon: 'registry',
            tone: 'orange',
            sub: 'terms + auth + attr snap',
          }),
          cachePanel: panel(400, 424, 'Cache freshness & non-repudiation', [
            '+ Cache-Control: public, >= 60s',
            '+ ETag revalidation + 60s floor',
            '+ Unknown kid -> 1 refresh/floor',
            '+ RFC 9421 + AP2 -> order proof',
          ]),
        },
        {
          ask: link('maya', 'compass', { label: 'AP2 auth', fromSide: 'b', toSide: 't', tone: 'slate' }),
          toCache: link('compass', 'profCache', { label: 'lookup', fromSide: 'r', toSide: 'l', tone: 'teal' }),
          reval: link('profCache', 'wkBox', { label: 'ETag / 304', fromSide: 'r', toSide: 'l', style: 'dashed', heads: 'both', tone: 'teal' }),
          toInt: link('compass', 'integrityBox', { label: 'Sig + AP2', fromSide: 'r', toSide: 'l', tone: 'amber' }),
          intOk: link('integrityBox', 'hearth', { label: 'verified', fromSide: 'r', toSide: 'l', tone: 'green' }),
          toOrd: link('hearth', 'orderRec', { label: 'commits proof', fromSide: 'b', toSide: 't', tone: 'orange' }),
        },
        [
          { path: ['toCache', 'reval'], kind: 'profile', bounce: true, back: 'profile', rate: 0.7 },
          { path: ['ask', 'toInt', 'intOk', 'toOrd'], kind: 'sig', rate: 0.85 },
        ],
      ),
    },
    {
      short: 'Trade-offs',
      chapter: 'tradeoff',
      title: 'Socket IP pinning needs custom hooks and signals trade against privacy',
      body: [
        'Hardening discovery and fraud pipelines adds two concrete engineering trade-offs. Default HTTP clients (like stock <code>fetch()</code>) follow <code>3xx</code> redirects and re-resolve DNS separately, leaving a window for DNS rebinding.',
        'Teams must wire custom HTTP transport hooks: explicit DNS resolution, RFC 6890 CIDR rejection, socket-level IP pinning with TLS SNI intact, and redirect refusal.',
        'On data design, richer <code>signals</code> lower false-positive blocks while expanding PII surface, so teams must keep signal sets minimal and retention short.',
      ],
      callout: {
        kind: 'warn',
        text: 'Never rely on hostname filters or pre-flight DNS lookups alone: unless the socket connects to the pinned IP, a second lookup can rebind.',
      },
      changes: [
        '+ Stock fetch() Trap & Signal vs PII Balance',
        '+ Hardening & minimization trade-offs panel',
        '− Profile Cache, /.well-known/ucp, Integrity Verifier, Order Record & Cache freshness panel',
      ],
      metrics: { ssrfBlk: { v: 'blocked', tone: 'good' }, piiLeak: { v: 0, tone: 'good' }, cacheOk: { v: 'fresh', tone: 'good' }, risk: { v: 12, tone: 'good' } },
      scene: scene(
        {
          maya: maya({ sub: 'minimal PII shared' }),
          compass: compass({ sub: 'balanced signals' }),
          stockTrap: box(400, 114, 'Stock fetch() Trap', {
            icon: 'alert',
            tone: 'red',
            state: 'hot',
            sub: 'follows 3xx · re-resolves DNS',
            tags: [tag('needs transport hook', 'amber')],
          }),
          balanceBox: box(400, 260, 'Signal vs PII Balance', {
            icon: 'filter',
            tone: 'amber',
            sub: 'custom IP pin · lean signals',
            tags: [tag('risk 12 · piiLeak 0', 'green')],
          }),
          hearth: hearth({ y: 204, sub: 'custom TLS/IP hook' }),
          tradePanel: panel(400, 424, 'Hardening & minimization trade-offs', [
            '! Stock fetch(): rebinds + 3xx',
            '+ Fix: socket IP + SNI hook',
            '! Richer signals = more PII',
            '+ Fix: minimal set + short TTL',
          ]),
        },
        {
          ask: link('maya', 'compass', { label: 'lean telemetry', fromSide: 'b', toSide: 't', tone: 'slate' }),
          trapLink: link('hearth', 'stockTrap', { label: 'default client', fromSide: 't', toSide: 'r', style: 'fail' }),
          toBal: link('compass', 'balanceBox', { label: 'minimal signals', fromSide: 'r', toSide: 'l', tone: 'blue' }),
          balBiz: link('balanceBox', 'hearth', { label: 'hooked + lean', fromSide: 'r', toSide: 'l', heads: 'both', tone: 'green' }),
        },
        [
          { path: ['trapLink'], kind: 'fail', rate: 0.7 },
          { path: ['ask', 'toBal', 'balBiz'], kind: 'ucp', bounce: true, back: 'sig', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap: safe fetching, signals, attribution, and buyer privacy',
      body: [
        '<ul class="takeaways">'
          + '<li><b>SSRF &amp; DNS rebinding:</b> Enforce HTTPS, refuse <code>3xx</code> redirects, pin RFC 6890-checked socket IPs (blocking <code>169.254.169.254</code>), and cap bodies at <code>≥ 128 KiB</code>.</li>'
          + '<li><b>Fraud signals:</b> Send reverse-domain observations (<code>buyer_ip</code>, <code>user_agent</code> under <code>dev.ucp</code>) or signed attestations, never buyer claims, using <code>code: "signal"</code> feedback.</li>'
          + '<li><b>Explicit attribution:</b> Pass optional URL-style string campaign and click IDs on catalog, cart, and checkout without negotiation, snapshotted read-only onto <code>dev.ucp.shopping.order</code>.</li>'
          + '<li><b>Data minimization:</b> Keep shipping addresses with Business/carrier, payment tokens echo-free at CP/PSP over TLS 1.3, analytics under <code>buyer_consent</code>, and signals short-lived.</li>'
          + '<li><b>Freshness &amp; integrity:</b> Pair <code>Cache-Control: public</code> (<code>≥ 60</code> s), <code>ETag</code>, and unknown-<code>kid</code> throttling with RFC 9421 signatures and AP2 mandates.</li>'
          + '</ul>',
      ],
      callout: {
        kind: 'next',
        text: 'Next up: <b>Food Checkout: Dish Modifications, Fulfillment &amp; Tips (Draft)</b>. Extending UCP’s shared commerce primitives to prepared food and beverage orders.',
      },
      changes: [
        '+ Hardened UCP Stack & v2026-08-25 hardening summary panel',
        '− Stock fetch() Trap, Signal vs PII Balance & Hardening & minimization trade-offs panel',
      ],
      metrics: { ssrfBlk: { v: 'blocked', tone: 'good' }, piiLeak: { v: 0, tone: 'good' }, cacheOk: { v: 'fresh', tone: 'good' }, risk: { v: 12, tone: 'good' } },
      scene: scene(
        {
          maya: maya({ sub: 'private & protected' }),
          compass: compass({ sub: 'signals + attribution' }),
          secStack: box(398, 214, 'Hardened UCP Stack', {
            icon: 'shield',
            tone: 'green',
            sub: 'IP pin · signals · consent · AP2',
            tags: [tag('SSRF blocked', 'green'), tag('piiLeak: 0 · risk 12', 'green')],
          }),
          hearth: hearth({ sub: 'fresh cache · MoR' }),
          recapPanel: panel(400, 418, 'v2026-08-25 hardening summary', [
            '+ Fetch: HTTPS, no 3xx, IP pin',
            '+ Signals: observed + signed',
            '+ Attr: string map -> Order snap',
            '+ Privacy: scope + consent + AP2',
          ]),
        },
        {
          ask: link('maya', 'compass', { label: 'consented', fromSide: 'b', toSide: 't', tone: 'slate' }),
          toStack: link('compass', 'secStack', { label: 'sig + attr', tone: 'blue' }),
          toHearth: link('secStack', 'hearth', { label: 'verified ok', heads: 'both', tone: 'green' }),
        },
        [
          { path: ['ask', 'toStack', 'toHearth'], kind: 'sig', rate: 0.85 },
          { path: ['toHearth'], kind: 'profile', rate: 0.6 },
        ],
      ),
    },
  ],
};
