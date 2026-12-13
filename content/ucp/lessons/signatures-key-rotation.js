import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// Cast helpers: fixed icons and tones across the UCP course (notes/ucp/plan.md).
const compass = (y = 210, o = {}) =>
  box(104, y, 'Compass', { icon: 'globe', tone: 'blue', sub: 'compass.example', ...o });

const pProfile = (y = 80, o = {}) =>
  box(104, y, 'Platform Profile', { icon: 'file', tone: 'teal', sub: '/agent.json · keys[]', ...o });

const hearth = (y = 210, o = {}) =>
  box(696, y, 'Hearth & Roam', { icon: 'cart', tone: 'orange', sub: 'hearthandroam.example', ...o });

const wellKnown = (y = 80, o = {}) =>
  box(696, y, '/.well-known/ucp', { icon: 'file', tone: 'teal', sub: 'Business Profile', ...o });

export default {
  id: 'signatures-key-rotation',
  title: 'HTTP Message Signatures (RFC 9421) & Key Rotation',
  summary: 'Permissionless cryptographic authentication with RFC 9421, Content-Digest, JWK rotation, and WBA interop.',
  minutes: 11,
  level: 'intermediate',
  metrics: [
    { key: 'secrets', label: 'Pre-shared secrets', better: 'lower', constant: true },
    { key: 'caught', label: 'Tamper caught' },
    { key: 'kids', label: 'Active JWKs' },
    { key: 'verifyMs', label: 'Verify ms', better: 'lower' },
  ],
  legend: ['sig', 'profile', 'ucp', 'fail'],
  goals: [
    { text: 'How HTTP Message Signatures onboard platforms with zero pre-shared secrets', step: 1 },
    { text: 'How Content-Digest and RFC 9421 signatures lock raw body bytes and headers', step: 3 },
    { text: 'How identity resolution fetches the caller profile and matches kid', step: 4 },
    { text: 'The five deterministic UCP signature error codes across REST and MCP', step: 6 },
    { text: 'How staged key rotation overlaps JWKs across cache TTLs without downtime', step: 8 },
    { text: 'How Signature-Agent and Ed25519 enable one-way Web Bot Auth interop', step: 9 },
  ],
  quiz: [
    {
      q: 'Compass signs <code>POST /checkout-sessions</code> with valid <code>ES256</code> headers for Maya’s cart. An API gateway parses the JSON and re-serializes it with sorted keys before forwarding to Hearth &amp; Roam. What happens?',
      options: [
        'Hearth &amp; Roam accepts the call after running RFC 8785 JCS canonicalization on the re-serialized JSON',
        'Hearth &amp; Roam rejects the call with HTTP 400 digest_mismatch because raw body bytes changed',
        'Hearth &amp; Roam rejects the call with HTTP 401 signature_invalid because sorted keys altered UCP-Agent',
        'Hearth &amp; Roam caches the updated JSON digest and triggers a force-refresh of Compass’s profile',
      ],
      answer: 1,
      why: 'UCP’s RFC 9530 <code>Content-Digest</code> hashes exact raw HTTP body bytes without JSON canonicalization. Any proxy or gateway that re-serializes JSON alters byte order or spacing, triggering HTTP <code>400 digest_mismatch</code> (MCP <code>-32600</code>).',
    },
    {
      q: 'Compass adds an experimental post-quantum key alongside <code>compass-es256-2026-08</code> in its Platform Profile <code>keys[]</code>, then sends a request signed with <code>keyid="compass-es256-2026-08"</code> (omitting <code>alg</code> from <code>Signature-Input</code>). How does Hearth &amp; Roam respond?',
      options: [
        'Rejects the whole Platform Profile with 422 profile_malformed because keys[] contains an unknown key type',
        'Rejects the call with 400 algorithm_unsupported because Signature-Input omitted the alg parameter',
        'Falls back to X-API-Key authentication because mixed algorithm families cannot coexist in keys[]',
        'Ignores the unsupported key, derives ES256 from the matched P-256 JWK, and verifies the request',
      ],
      answer: 3,
      why: 'UCP’s <code>keys[]</code> vocabulary is open: verifiers skip keys they cannot use without rejecting the profile, and derive the algorithm from the matched JWK’s <code>kty</code>/<code>crv</code> rather than a header <code>alg</code> parameter. <code>algorithm_unsupported</code> fires only if no candidate signature uses a supported key.',
    },
    {
      q: 'Compass wants to retire <code>compass-es256-2026-08</code> for <code>compass-ed25519-2026-09</code> while Hearth &amp; Roam caches Compass’s profile under <code>Cache-Control: public, max-age=3600</code>. Which rotation sequence prevents <code>401 key_not_found</code> outages?',
      options: [
        'Publish both JWKs in keys[], switch signing to the new kid, keep the old JWK past max-age and grace, then remove it',
        'Replace the old JWK immediately in keys[] and expect Hearth &amp; Roam to disable HTTP caching via Cache-Control: no-store',
        'Keep only the new key in keys[] and embed the private Ed25519 seed inside Signature-Input for one cache interval',
        'Remove the old JWK first so Hearth &amp; Roam triggers an unlimited per-request profile refresh until it learns the new kid',
      ],
      answer: 0,
      why: 'Staged key rotation publishes both old and new JWKs in <code>keys[]</code> before switching signers, keeping the retired key through cache expiry (and UCP’s minimum 7-day grace window). Verifiers also cap <code>kid</code>-miss force-refreshes at once per 60-second TTL floor per origin, and <code>no-store</code> is forbidden.',
    },
    {
      q: 'A Web Bot Auth crawler sends a minimal WBA request with <code>Signature-Agent</code>, <code>tag="web-bot-auth"</code>, and <code>Signature-Input</code> covering only <code>@authority</code> and <code>signature-agent</code> on a JSON <code>POST /checkout-sessions</code> call. What happens at Hearth &amp; Roam?',
      options: [
        'Hearth &amp; Roam accepts the request automatically because <code>tag="web-bot-auth"</code> exempts bodies from digest checks',
        'Hearth &amp; Roam downgrades the session to X-API-Key mode because UCP-Agent and Signature-Agent cannot coexist',
        'Hearth &amp; Roam rejects the request because UCP always enforces method, path, body digest, and UCP-Agent coverage',
        'Hearth &amp; Roam verifies only @authority and computes Content-Digest locally without checking Signature-Input',
      ],
      answer: 2,
      why: 'WBA interop in UCP is one-way: dual-audience UCP signatures satisfy WBA gateways, but UCP verifiers enforce required coverage (<code>@method</code>, <code>@authority</code>, <code>@path</code>, <code>content-digest</code>, <code>content-type</code>, and present <code>ucp-agent</code>/<code>signature-agent</code>/<code>idempotency-key</code>) regardless of <code>tag</code>.',
    },
  ],
  steps: [
    {
      short: 'No secrets',
      chapter: 'setup',
      title: 'Permissionless onboarding with zero pre-shared secrets',
      body: [
        'Compass wants to place checkout calls with Hearth &amp; Roam without trading API keys (<code>X-API-Key</code>) or registering OAuth client secrets first.',
        'Instead, Compass publishes an <code>ES256</code> public key (<code>compass-es256-2026-08</code>) in its Platform Profile <code>keys[]</code> array. That lets Hearth &amp; Roam authenticate <span class="term">HTTP Message Signatures</span>: an RFC 9421 standard attaching asymmetric cryptographic proofs directly to HTTP messages.',
        'In our local Node lab, Compass signs requests with <code>0</code> pre-shared secrets, while Hearth &amp; Roam has not enabled verification enforcement yet.',
      ],
      callout: {
        kind: 'insight',
        text: 'Unlike API keys or mTLS, HTTP Message Signatures let any Platform with an HTTPS profile onboard permissionlessly.',
      },
      metrics: { secrets: 0, caught: 'not checked', kids: 1, verifyMs: 0 },
      scene: scene(
        {
          pProfile: pProfile(80, { sub: 'keys[]: 1 ES256 JWK' }),
          compass: compass(210, { sub: '0 API keys · ES256', tags: [tag('kid: compass-es256', 'amber')] }),
          sigNode: box(400, 210, 'RFC 9421 Request', {
            icon: 'key',
            tone: 'amber',
            sub: 'UCP-Agent + ES256 sig',
          }),
          hearth: hearth(210, { sub: 'verify middleware off', tags: [tag('no X-API-Key', 'blue')] }),
          setupPanel: panel(400, 412, 'Permissionless onboarding setup', [
            '+ Pre-shared secrets: 0 (no API key)',
            '+ UCP-Agent: .../agent.json',
            '+ keys[0]: compass-es256-2026-08',
            '# Hearth & Roam check not active yet',
          ]),
        },
        {
          pub: link('compass', 'pProfile', { label: 'hosts JWK', fromSide: 't', toSide: 'b', style: 'dashed', tone: 'teal' }),
          req1: link('compass', 'sigNode', { label: 'POST /checkout', tone: 'blue' }),
          req2: link('sigNode', 'hearth', { label: 'ES256 + agent', tone: 'amber' }),
        },
        [
          { path: ['req1', 'req2'], kind: 'sig', rate: 0.8 },
          { path: ['pub'], kind: 'profile', rate: 0.4 },
        ],
      ),
    },
    {
      short: 'Spoof/tamper',
      chapter: 'problem',
      title: 'Spoofed UCP-Agent headers and middlebox tampering pass undetected',
      body: [
        'Without message-level verification, two attacks bypass plain HTTPS. First, an attacker forges <code>UCP-Agent: profile="https://compass.example"</code> to impersonate Compass on checkout calls.',
        'Second, if TLS terminates at a CDN or upstream proxy, a compromised middlebox rewrites Compass’s JSON body in flight. Changing <code>ROAST10</code> to <code>FREE100</code> wipes out Maya’s total before Hearth &amp; Roam parses it.',
        'With verification off, both impersonation and body tampering succeed (<code>0 / 2</code> caught), costing real revenue.',
      ],
      callout: {
        kind: 'warn',
        text: 'Transport TLS protects bytes only between adjacent hops: once a proxy terminates TLS, headers and JSON bodies are mutable.',
      },
      changes: [
        '+ Rogue Caller, Tamper Proxy & Spoof & tampering risks',
        '− Platform Profile, RFC 9421 Request & Permissionless onboarding setup',
        '~ Tamper caught not checked → 0 / 2 missed',
      ],
      metrics: { secrets: 0, caught: { v: '0 / 2 missed', tone: 'bad' }, kids: 1, verifyMs: 0 },
      scene: scene(
        {
          rogue: box(104, 80, 'Rogue Caller', { icon: 'alert', tone: 'red', state: 'hot', sub: 'spoofs UCP-Agent' }),
          compass: compass(224, { sub: 'sends ROAST10 JSON' }),
          proxy: box(400, 150, 'Tamper Proxy', {
            icon: 'alert',
            tone: 'red',
            state: 'hot',
            sub: 'terminates TLS · mutates',
            tags: [tag('ROAST10 → FREE100', 'red')],
          }),
          hearth: hearth(150, {
            tone: 'red',
            state: 'hot',
            sub: 'trusts raw headers!',
            tags: [tag('0 / 2 caught', 'red')],
          }),
          probPanel: panel(400, 412, 'Spoof & tampering risks', [
            '! Spoofed UCP-Agent passes unchecked',
            '! Proxy swaps ROAST10 -> FREE100',
            '! TLS ends at CDN/proxy boundary',
            '! Zero proof of sender or body bytes',
          ]),
        },
        {
          atk: link('rogue', 'proxy', { label: 'fake UCP-Agent', fromSide: 'r', toSide: 'l', toShift: -12, tone: 'red', style: 'dashed' }),
          legit: link('compass', 'proxy', { label: 'ROAST10 JSON', fromSide: 'r', toSide: 'l', toShift: 12, tone: 'blue' }),
          mut: link('proxy', 'hearth', { label: 'FREE100 spoof', tone: 'red' }),
        },
        [
          { path: ['atk', 'mut'], kind: 'fail', rate: 0.8 },
          { path: ['legit', 'mut'], kind: 'ucp', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Digest & sig',
      chapter: 'solution',
      title: 'Content-Digest (RFC 9530) and RFC 9421 signatures lock bytes and headers',
      body: [
        'Compass locks body bytes first using <span class="term">Content-Digest</span> (RFC 9530): a SHA-256 hash over raw wire bytes formatted as <code>sha-256=:...:</code>. No fragile JSON canonicalization is required.',
        'Next, Compass builds an RFC 9421 signature base over <code>@method</code>, <code>@path</code>, <code>content-digest</code>, and <code>@signature-params</code>. Production REST calls also bind <code>@authority</code>, <code>ucp-agent</code>, <code>content-type</code>, and <code>idempotency-key</code>.',
        'It signs with <code>ES256</code> (universal baseline, fixed 64-byte <code>r||s</code>; <code>ES384</code> and <code>EdDSA</code> are optional), sending <code>Signature-Input</code> and <code>Signature</code>. When the proxy swaps <code>FREE100</code>, <code>Content-Digest</code> mismatches and Hearth &amp; Roam returns HTTP <code>400</code>!',
      ],
      callout: {
        kind: 'tip',
        text: 'ECDSA signatures in RFC 9421 MUST use raw fixed-width <code>r||s</code> bytes (64 bytes for P-256), never ASN.1 DER encoding.',
      },
      changes: [
        '+ Digest & Sig Builder, Tamper Probe & RFC 9530 + RFC 9421 signing',
        '− Rogue Caller, Tamper Proxy & Spoof & tampering risks',
        '~ Tamper caught 0 / 2 missed → 400 blocked',
        '~ Verify ms 0 → 1',
      ],
      metrics: { secrets: 0, caught: { v: '400 blocked', tone: 'good' }, kids: 1, verifyMs: 1 },
      scene: scene(
        {
          compass: compass(210, { sub: 'signs raw body + hdrs' }),
          sigBuilder: box(400, 126, 'Digest & Sig Builder', {
            icon: 'lock',
            tone: 'amber',
            sub: 'RFC 9530 + RFC 9421',
            tags: [tag('ES256 r||s (64B)', 'amber')],
          }),
          tamperTest: box(400, 268, 'Tamper Probe', {
            icon: 'alert',
            tone: 'red',
            sub: 'FREE100 body altered',
            tags: [tag('400 digest_mismatch', 'red')],
          }),
          hearth: hearth(210, { sub: 'hashes raw wire bytes', tags: [tag('400 blocked', 'green')] }),
          wirePanel: panel(400, 412, 'RFC 9530 + RFC 9421 signing', [
            '+ Content-Digest: sha-256=:...:',
            '+ Signature-Input: sig1=(...);keyid',
            '+ Signature: sig1=:base64(r||s):',
            '! Tampered FREE100 -> 400 mismatch',
          ]),
        },
        {
          cToB: link('compass', 'sigBuilder', { label: 'raw bytes + hdrs', fromSide: 'r', toSide: 'l', tone: 'blue' }),
          bToH: link('sigBuilder', 'hearth', { label: 'digest + sig1', fromSide: 'r', toSide: 'l', tone: 'amber' }),
          tToH: link('tamperTest', 'hearth', { label: '400 blocked', fromSide: 'r', toSide: 'l', style: 'fail', labelAt: 0.25 }),
        },
        [
          { path: ['cToB', 'bToH'], kind: 'sig', rate: 0.85 },
          { path: ['tToH'], kind: 'fail', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Key lookup',
      chapter: 'technique',
      title: 'Identity resolution fetches the caller profile and matches kid',
      body: [
        'How does Hearth &amp; Roam know which public key verifies Compass’s request? It runs UCP’s Identity Resolution Algorithm without any pre-shared database row.',
        'First, Hearth &amp; Roam extracts the profile URL from <code>UCP-Agent</code>, fetches and caches Compass’s HTTPS profile (never following 3xx redirects), and reads <code>keys[]</code>.',
        'It filters signature-capable keys (skipping <code>use: "enc"</code>) and matches <code>Signature-Input</code> <code>keyid</code> to <code>keys[].kid</code>. Next, it derives <code>ES256</code> from JWK <code>kty</code>/<code>crv</code>, checks covered components, and verifies the signature (<code>verified</code>).',
      ],
      callout: {
        kind: 'insight',
        text: '<code>alg</code> is omitted from <code>Signature-Input</code> parameters: verifiers derive the algorithm from the resolved JWK’s <code>kty</code> and <code>crv</code> fields.',
      },
      changes: [
        '+ Platform Profile, Identity Resolver & Identity Resolution Algorithm',
        '− Digest & Sig Builder, Tamper Probe & RFC 9530 + RFC 9421 signing',
        '~ Tamper caught 400 blocked → verified',
        '~ Verify ms 1 → 2',
      ],
      metrics: { secrets: 0, caught: { v: 'verified', tone: 'good' }, kids: 1, verifyMs: 2 },
      scene: scene(
        {
          pProfile: pProfile(80, { sub: 'keys[0]: compass-es256', tags: [tag('EC P-256 · ES256', 'teal')] }),
          compass: compass(220, { sub: 'sends sig1 + agent' }),
          verifier: box(400, 220, 'Identity Resolver', {
            icon: 'shield',
            tone: 'amber',
            sub: 'cached JWK + sig1',
            tags: [tag('verified', 'green')],
          }),
          hearth: hearth(220, { sub: 'accepts chk_1', tags: [tag('identity bound', 'green')] }),
          iraPanel: panel(400, 412, 'Identity Resolution Algorithm', [
            '1. Parse UCP-Agent profile URL',
            '2. Fetch & cache profile (min 60s)',
            '3. Match keyid -> keys[].kid (sig)',
            '4. Verify digest, components & sig',
          ]),
        },
        {
          req: link('compass', 'verifier', { label: 'POST + sig1', tone: 'blue' }),
          fetchProf: link('verifier', 'pProfile', {
            label: 'cache/fetch keys[]',
            fromSide: 't',
            toSide: 'r',
            style: 'dashed',
            tone: 'teal',
            heads: 'both',
          }),
          okBiz: link('verifier', 'hearth', { label: 'verified', tone: 'green' }),
        },
        [
          { path: ['req', 'okBiz'], kind: 'sig', rate: 0.85 },
          { path: ['fetchProf'], kind: 'profile', bounce: true, back: 'sig', rate: 0.65 },
        ],
      ),
    },
    {
      short: 'Resp & hooks',
      chapter: 'technique',
      title: 'Symmetric signing covers REST responses, webhooks, and MCP',
      body: [
        'Signatures work symmetrically in both directions. Hearth &amp; Roam signs REST responses (especially checkout completion and payment responses) using <code>@status</code> instead of <code>@method</code>, plus <code>content-digest</code> and <code>content-type</code>.',
        'Outbound <code>order</code> webhooks MUST be signed with <code>UCP-Agent</code> pointing to Hearth &amp; Roam’s <code>/.well-known/ucp</code> so Compass verifies push authenticity and body integrity.',
        'Streamable HTTP MCP calls (<code>POST /mcp</code>) carry the exact same <code>Content-Digest</code>, <code>Signature-Input</code>, and <code>Signature</code> headers over JSON-RPC.',
      ],
      callout: {
        kind: 'tip',
        text: 'Compass caches Hearth &amp; Roam’s <code>/.well-known/ucp</code> <code>keys[]</code> once, verifying both REST <code>@status</code> responses and async <code>order</code> webhooks.',
      },
      changes: [
        '+ /.well-known/ucp, 2-Way Sig Verifier & Symmetric signing across transports',
        '− Platform Profile, Identity Resolver & Identity Resolution Algorithm',
        '~ Tamper caught verified → 2-way verified',
      ],
      metrics: { secrets: 0, caught: { v: '2-way verified', tone: 'good' }, kids: 1, verifyMs: 2 },
      scene: scene(
        {
          compass: compass(220, { sub: 'verifies @status', tags: [tag('2-way verified', 'green')] }),
          verifier2: box(400, 220, '2-Way Sig Verifier', {
            icon: 'shield',
            tone: 'amber',
            sub: 'REST resp · hook · MCP',
          }),
          wellKnown: wellKnown(80, { sub: 'keys[]: hr-es256', tags: [tag('signed responses', 'teal')] }),
          hearth: hearth(220, { sub: 'signs resp & hooks' }),
          symPanel: panel(400, 412, 'Symmetric signing across transports', [
            '+ REST resp: @status + digest + type',
            '+ Webhooks: MUST sign + UCP-Agent',
            '+ MCP POST /mcp: identical headers',
            '+ Cache /.well-known/ucp keys[]',
          ]),
        },
        {
          bizPush: link('hearth', 'verifier2', { label: 'resp / webhook', tone: 'orange' }),
          getBizKey: link('verifier2', 'wellKnown', {
            label: 'GET /.well-known/ucp',
            fromSide: 't',
            toSide: 'l',
            style: 'dashed',
            tone: 'teal',
            heads: 'both',
          }),
          toPlat: link('verifier2', 'compass', { label: '2-way ok', tone: 'green' }),
        },
        [
          { path: ['bizPush', 'toPlat'], kind: 'sig', rate: 0.85 },
          { path: ['getBizKey'], kind: 'profile', bounce: true, back: 'sig', rate: 0.65 },
        ],
      ),
    },
    {
      short: '5 error codes',
      chapter: 'technique',
      title: 'Five deterministic UCP signature error codes across REST and MCP',
      body: [
        'UCP separates authentication, integrity, and algorithm failures cleanly. Missing headers return <code>signature_missing</code>, failed verification returns <code>signature_invalid</code>, and an unknown <code>kid</code> returns <code>key_not_found</code>. All three map to HTTP <code>401</code> (MCP <code>-32000</code>).',
        'Raw body mismatches return <code>digest_mismatch</code>, and unsupported JWK curves or algorithms return <code>algorithm_unsupported</code> (both HTTP <code>400</code> / MCP <code>-32600</code>).',
        'Replay protection lives at the business layer via signed <code>Idempotency-Key</code> headers (HTTP <code>409</code> on payload conflict), keeping signatures stateless.',
      ],
      callout: {
        kind: 'insight',
        text: 'An unsupported key in <code>keys[]</code> never invalidates a profile: it only yields <code>algorithm_unsupported</code> if a signature explicitly picks that <code>kid</code>.',
      },
      changes: [
        '+ Error Classifier & UCP signature errors (REST / MCP)',
        '− /.well-known/ucp, 2-Way Sig Verifier & Symmetric signing across transports',
        '~ Tamper caught 2-way verified → 5 err codes',
      ],
      metrics: { secrets: 0, caught: { v: '5 err codes', tone: 'warn' }, kids: 1, verifyMs: 2 },
      scene: scene(
        {
          compass: compass(190, { sub: 'sends signed call' }),
          errGate: box(400, 145, 'Error Classifier', {
            icon: 'filter',
            tone: 'amber',
            sub: 'REST HTTP · MCP JSON-RPC',
            tags: [tag('401 / -32000', 'red'), tag('400 / -32600', 'amber')],
          }),
          hearth: hearth(190, { sub: 'rejects bad sigs', tags: [tag('Idempotency-Key -> 409', 'teal')] }),
          errPanel: panel(400, 388, 'UCP signature errors (REST / MCP)', [
            '! 401 / -32000  signature_missing',
            '! 401 / -32000  signature_invalid',
            '! 401 / -32000  key_not_found',
            '! 400 / -32600  digest_mismatch',
            '! 400 / -32600  algorithm_unsupported',
          ]),
        },
        {
          callIn: link('compass', 'errGate', { label: 'signed req', tone: 'blue' }),
          failOut: link('errGate', 'hearth', { label: '400 / 401', style: 'fail', labelAt: 0.72 }),
        },
        [
          { path: ['callIn'], kind: 'sig', rate: 0.7 },
          { path: ['failOut'], kind: 'fail', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Abrupt swap',
      chapter: 'problem',
      title: 'Abrupt key replacement breaks cached verifiers with 401 key_not_found',
      body: [
        'Compass decides to upgrade from <code>compass-es256-2026-08</code> (<code>ES256</code>) to <code>compass-ed25519-2026-09</code> (<code>EdDSA</code>). It swaps the single entry in its Platform Profile <code>keys[]</code> immediately.',
        'Meanwhile, Hearth &amp; Roam’s cache (or a shared CDN edge) still holds the prior profile under <code>Cache-Control: public, max-age=3600</code>, which lists only <code>compass-es256-2026-08</code>.',
        'Every new request signed with <code>keyid="compass-ed25519-2026-09"</code> misses the cached <code>keys[]</code> set. Production checkout calls fail with HTTP <code>401 key_not_found</code>!',
      ],
      callout: {
        kind: 'warn',
        text: 'Never overwrite a single live JWK in place: cached verifiers without force-refresh (or inside a cooldown window) reject requests until <code>max-age</code> clears.',
      },
      changes: [
        '+ Platform Profile, Business Cache & Abrupt swap outage',
        '− Error Classifier & UCP signature errors (REST / MCP)',
        '~ Tamper caught 5 err codes → 401 key_not_found',
      ],
      metrics: { secrets: 0, caught: { v: '401 key_not_found', tone: 'bad' }, kids: 1, verifyMs: 2 },
      scene: scene(
        {
          pProfile: pProfile(74, { sub: 'only compass-ed25519', tags: [tag('1 JWK (swapped!)', 'amber')] }),
          compass: compass(238, { sub: 'signs compass-ed25519' }),
          bCache: box(400, 128, 'Business Cache', {
            icon: 'layers',
            tone: 'red',
            state: 'hot',
            sub: 'stale max-age=3600',
            tags: [tag('has es256 only', 'red')],
          }),
          hearth: hearth(238, { tone: 'red', state: 'down', sub: '401 key_not_found', tags: [tag('outage!', 'red')] }),
          outagePanel: panel(400, 412, 'Abrupt swap outage', [
            '! Profile swapped to ed25519 only',
            '! Cache still holds compass-es256',
            '! keyid="compass-ed25519" missing',
            '! Checkout fails: 401 key_not_found',
          ]),
        },
        {
          stale: link('pProfile', 'bCache', { label: 'stale TTL 3600s', fromSide: 'r', toSide: 't', style: 'dashed', tone: 'amber' }),
          reqNew: link('compass', 'hearth', { label: 'kid: compass-ed25519', style: 'fail', fromSide: 'r', toSide: 'l', labelAt: 0.25 }),
          miss: link('hearth', 'bCache', { label: 'kid miss!', fromSide: 't', toSide: 'r', style: 'fail', labelAt: 0.76 }),
        },
        [
          { path: ['reqNew'], kind: 'fail', rate: 0.9 },
          { path: ['miss'], kind: 'fail', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Key overlap',
      chapter: 'solution',
      title: 'Zero-downtime key rotation overlaps both JWKs across cache TTLs',
      body: [
        'Compass avoids outages with staged <span class="term">key rotation</span>: replacing active keys gradually by overlapping old and new public keys before retiring the old key.',
        'Compass publishes BOTH <code>compass-es256-2026-08</code> and <code>compass-ed25519-2026-09</code> in <code>keys[]</code> (<code>2</code> active JWKs), then switches signing to the new <code>kid</code>.',
        'UCP recommends a <code>90</code>-day rotation cadence and at least a <code>7</code>-day grace period exceeding cache <code>max-age</code>. On an unknown <code>kid</code>, verifiers force-refresh once per <code>60</code>-second TTL floor per origin, preventing outages and discovery floods.',
      ],
      callout: {
        kind: 'tip',
        text: 'If a key is compromised, invert the flow: delete the compromised <code>kid</code> from <code>keys[]</code> immediately, add a new key, and reject compromised signatures.',
      },
      changes: [
        '+ keys[] Overlap Set & Staged rotation + kid-miss refresh',
        '− Platform Profile, Business Cache & Abrupt swap outage',
        '~ Tamper caught 401 key_not_found → 0 dropped',
        '~ Active JWKs 1 → 2',
      ],
      metrics: { secrets: 0, caught: { v: '0 dropped', tone: 'good' }, kids: 2, verifyMs: 2 },
      scene: scene(
        {
          compass: compass(220, { sub: 'signs with new kid' }),
          rotZone: zone(400, 142, 310, 198, 'keys[] Overlap Set (max-age + 7d)', {
            tone: 'teal',
            sub: '2 JWKs',
          }),
          keyOld: box(400, 106, 'compass-es256-2026-08', {
            icon: 'key',
            tone: 'teal',
            sub: 'EC P-256 · grace window',
          }),
          keyNew: box(400, 194, 'compass-ed25519-2026-09', {
            icon: 'key',
            tone: 'green',
            sub: 'OKP Ed25519 · active signer',
          }),
          hearth: hearth(220, { sub: '0 dropped · 60s cap', tags: [tag('kid-miss 1/60s', 'amber')] }),
          rotPanel: panel(400, 404, 'Staged rotation + kid-miss refresh', [
            '1. Publish old + new JWKs (kids: 2)',
            '2. Sign requests with new kid',
            '3. Keep old key >= 7d (> max-age)',
            '4. Unknown kid: refresh 1x / 60s min',
          ]),
        },
        {
          signNew: link('compass', 'keyNew', { label: 'new kid', fromSide: 'r', toSide: 'l', tone: 'blue' }),
          verifyNew: link('keyNew', 'hearth', { label: '0 dropped', fromSide: 'r', toSide: 'l', tone: 'green' }),
          refresh: link('hearth', 'keyOld', {
            label: 'overlap / 60s cap',
            fromSide: 't',
            toSide: 'r',
            style: 'dashed',
            tone: 'teal',
            heads: 'both',
          }),
        },
        [
          { path: ['signNew', 'verifyNew'], kind: 'sig', rate: 0.9 },
          { path: ['refresh'], kind: 'profile', bounce: true, back: 'sig', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'WBA interop',
      chapter: 'technique',
      title: 'Web Bot Auth interop via Ed25519 and Signature-Agent',
      body: [
        'To let Web Bot Auth (WBA) gateways verify the same request, Compass emits a dual-audience <code>EdDSA</code> (<code>OKP</code> / <code>Ed25519</code>) signature. Compass adds <span class="term">Signature-Agent</span>: an optional WBA key-directory header sent alongside <code>UCP-Agent</code>.',
        'With <code>type=jwks_uri</code>, <code>Signature-Agent</code> reuses Compass’s profile <code>keys[]</code> (or resolves via <code>cimd</code> or <code>directory</code>). Compass signs <code>signature-agent;key="sig1"</code> and sets <code>keyid</code> and <code>kid</code> to the RFC 7638 thumbprint. It also adds <code>created</code>, <code>expires</code>, <code>tag="web-bot-auth"</code>, and an anti-replay <code>nonce</code>.',
        'Interop is one-way: WBA verifiers accept UCP’s full component set, and WBA origins may reject missing or replayed <code>nonce</code> values with HTTP <code>429</code>. However, minimal WBA signatures covering only <code>@authority</code> fail UCP’s stricter coverage check.',
      ],
      callout: {
        kind: 'insight',
        text: 'One key, one signature on the wire: UCP verifiers resolve via <code>UCP-Agent</code>, while WBA gateways resolve via <code>Signature-Agent</code>.',
      },
      changes: [
        '+ WBA Dual-Audience Gate & WBA dual-audience signature shape',
        '− keys[] Overlap Set, compass-es256-2026-08, compass-ed25519-2026-09 & Staged rotation + kid-miss refresh',
        '~ Tamper caught 0 dropped → WBA + UCP ok',
      ],
      metrics: { secrets: 0, caught: { v: 'WBA + UCP ok', tone: 'good' }, kids: 2, verifyMs: 2 },
      scene: scene(
        {
          compass: compass(200, { sub: '1 sig · UCP + WBA', tags: [tag('Ed25519 thumbprint', 'violet')] }),
          wbaGate: box(400, 145, 'WBA Dual-Audience Gate', {
            icon: 'shield',
            tone: 'amber',
            sub: 'Sig-Agent + UCP-Agent',
            tags: [tag('tag="web-bot-auth"', 'teal')],
          }),
          hearth: hearth(200, { sub: 'WBA + UCP verified', tags: [tag('WBA + UCP ok', 'green')] }),
          wbaPanel: panel(400, 386, 'WBA dual-audience signature shape', [
            '+ UCP-Agent + Signature-Agent',
            '+ type=jwks_uri | cimd | directory',
            '+ kid = keyid = RFC 7638 hash',
            '+ created, expires, nonce, tag',
            '! Minimal WBA fails UCP gate',
          ]),
        },
        {
          sendDual: link('compass', 'wbaGate', { label: 'EdDSA + WBA', tone: 'blue' }),
          passDual: link('wbaGate', 'hearth', { label: '1 sig · 2 ok', tone: 'green' }),
        },
        [{ path: ['sendDual', 'passDual'], kind: 'sig', rate: 0.9 }],
      ),
    },
    {
      short: 'Trade-offs',
      chapter: 'tradeoff',
      title: 'Crypto verification latency and strict raw-byte preservation',
      body: [
        'Permissionless signing eliminates shared-secret setup, yet adds small runtime costs. In our local Node HTTP lab, digest and <code>ES256</code> or <code>Ed25519</code> checks add ~<code>2</code> ms end-to-end with cached keys. Pure crypto verification takes under a millisecond.',
        'The sharper operational trap sits in proxies and API gateways. Any intermediary that parses and re-serializes JSON changes whitespace or key order, breaking <code>Content-Digest</code> and yielding <code>400 digest_mismatch</code>.',
        'Teams also must run reliable HTTPS profile hosting with <code>Cache-Control</code> and treat key compromise as urgent, deleting compromised <code>kid</code>s immediately.',
      ],
      callout: {
        kind: 'warn',
        text: 'Proxies, WAFs, and gateways MUST forward exact raw HTTP body bytes untouched; re-serializing JSON breaks RFC 9530 digests.',
      },
      changes: [
        '+ Raw-Byte Pipeline, JSON Re-serializer & Signing costs & byte-fidelity traps',
        '− WBA Dual-Audience Gate & WBA dual-audience signature shape',
        '~ Tamper caught WBA + UCP ok → verified',
        '~ Verify ms 2 → 2 (warn)',
      ],
      metrics: { secrets: 0, caught: { v: 'verified', tone: 'good' }, kids: 2, verifyMs: { v: 2, tone: 'warn' } },
      scene: scene(
        {
          compass: compass(190, { sub: 'sends exact JSON bytes' }),
          rawPipe: box(400, 110, 'Raw-Byte Pipeline', {
            icon: 'shield',
            tone: 'amber',
            sub: 'no re-parse · ~2 ms verify',
            tags: [tag('verifyMs: 2 ms', 'amber')],
          }),
          badProxy: box(400, 242, 'JSON Re-serializer', {
            icon: 'alert',
            tone: 'red',
            state: 'hot',
            sub: 'sorts keys / trims spaces',
            tags: [tag('breaks Content-Digest', 'red')],
          }),
          hearth: hearth(190, { sub: 'verifies exact bytes' }),
          tradePanel: panel(400, 404, 'Signing costs & byte-fidelity traps', [
            '+ ~2 ms lab verify (warm JWK cache)',
            '! Proxies MUST NOT re-serialize JSON',
            '! Cache TTL delays key revocation',
            '+ Compromise: drop kid immediately',
          ]),
        },
        {
          okIn: link('compass', 'rawPipe', { label: 'raw bytes', fromSide: 'r', toSide: 'l', tone: 'blue' }),
          okOut: link('rawPipe', 'hearth', { label: '2 ms · valid', fromSide: 'r', toSide: 'l', tone: 'green' }),
          badIn: link('compass', 'badProxy', { label: 're-parsed', fromSide: 'r', toSide: 'l', style: 'dashed', tone: 'red' }),
          badOut: link('badProxy', 'hearth', { label: '400 err', fromSide: 'r', toSide: 'l', style: 'fail', labelAt: 0.25 }),
        },
        [
          { path: ['okIn', 'okOut'], kind: 'sig', rate: 0.85 },
          { path: ['badIn', 'badOut'], kind: 'fail', rate: 0.65 },
        ],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap: permissionless RFC 9421 signing and zero-downtime key rotation',
      body: [
        '<ul class="takeaways">'
          + '<li><b>Permissionless identity:</b> <b>HTTP Message Signatures</b> (RFC 9421) verify requests, <code>@status</code> responses, MCP calls, and <code>order</code> webhooks with zero API keys or client secrets.</li>'
          + '<li><b>Body &amp; header binding:</b> <b>Content-Digest</b> (RFC 9530 <code>sha-256=:...:</code>) hashes raw body bytes. Signers cover <code>@method</code>, <code>@authority</code>, <code>@path</code>, and <code>ucp-agent</code> via <code>ES256</code> or <code>EdDSA</code>.</li>'
          + '<li><b>Discovery &amp; errors:</b> Verifiers check <code>UCP-Agent</code> <code>keys[]</code> by <code>kid</code>, returning <code>401</code> (<code>signature_missing</code>, <code>signature_invalid</code>, <code>key_not_found</code>) or <code>400</code> (<code>digest_mismatch</code>, <code>algorithm_unsupported</code>).</li>'
          + '<li><b>Zero-downtime key rotation:</b> Overlap old and new JWKs in <code>keys[]</code> ≥ 7 days, capping <code>kid</code>-miss refreshes at 1 per <code>60</code> s.</li>'
          + '<li><b>WBA &amp; raw bytes:</b> Add <b>Signature-Agent</b>, RFC 7638 thumbprints, and <code>tag="web-bot-auth"</code> for WBA interop without re-serializing proxy JSON.</li>'
          + '</ul>',
      ],
      callout: {
        kind: 'next',
        text: 'Next up: <b>Signals, Attribution, Privacy &amp; Safe Profile Fetching</b>. Minimizing PII leaks, conveying buyer signals/attribution safely, and stopping SSRF on discovery fetches.',
      },
      changes: [
        '+ Platform Profile, /.well-known/ucp, RFC 9421 Trust Hub & v2026-08-25 signing summary',
        '− Raw-Byte Pipeline, JSON Re-serializer & Signing costs & byte-fidelity traps',
        '~ Verify ms 2 (warn) → 2',
      ],
      metrics: { secrets: 0, caught: { v: 'verified', tone: 'good' }, kids: 2, verifyMs: 2 },
      scene: scene(
        {
          pProfile: pProfile(80, { sub: '2 JWKs: ES256/EdDSA', tags: [tag('2 active JWKs', 'teal')] }),
          compass: compass(220, { sub: 'UCP + Sig-Agent' }),
          hub: box(400, 220, 'RFC 9421 Trust Hub', {
            icon: 'shield',
            tone: 'amber',
            sub: 'digest · kid · WBA',
            tags: [tag('0 shared secrets', 'green')],
          }),
          wellKnown: wellKnown(80, { sub: 'keys[] · 90d rotation' }),
          hearth: hearth(220, { sub: 'raw bytes · 2-way' }),
          recapPanel: panel(400, 404, 'v2026-08-25 signing summary', [
            '+ RFC 9530 raw-byte Content-Digest',
            '+ RFC 9421 ES256 baseline + EdDSA',
            '+ Overlap keys[] >= 7d + 60s refresh',
            '+ Signature-Agent for WBA interop',
          ]),
        },
        {
          pKeys: link('pProfile', 'hub', {
            label: 'caller keys[]',
            fromSide: 'r',
            toSide: 't',
            toShift: -24,
            style: 'dashed',
            tone: 'teal',
          }),
          bKeys: link('wellKnown', 'hub', {
            label: 'merchant keys[]',
            fromSide: 'l',
            toSide: 't',
            toShift: 24,
            style: 'dashed',
            tone: 'teal',
          }),
          cToH: link('compass', 'hub', { label: 'signed req', tone: 'blue', heads: 'both' }),
          hToB: link('hub', 'hearth', { label: '2-way ok', tone: 'green', heads: 'both' }),
        },
        [
          { path: ['cToH', 'hToB'], kind: 'sig', rate: 0.9 },
          { path: ['pKeys'], kind: 'profile', rate: 0.45 },
          { path: ['bKeys'], kind: 'profile', rate: 0.45 },
        ],
      ),
    },
  ],
};
