import { box, panel, link, tag, scene } from '../../../engine/kit.js';

// Cast: Compass (Platform), Hearth & Roam (Business), their two symmetric profiles,
// local caches, and Hearth & Roam's SSRF-hardened Fetch Guard.
const compass = (o = {}) => box(125, 205, 'Compass', { icon: 'globe', tone: 'blue', sub: 'compass.example', ...o });
const hearth = (o = {}) => box(675, 205, 'Hearth & Roam', { icon: 'cart', tone: 'orange', sub: 'hearthandroam.example', ...o });
const wellKnown = (o = {}) => box(675, 80, '/.well-known/ucp', { icon: 'file', tone: 'teal', sub: 'Business Profile', ...o });
const pProfile = (y = 315, o = {}) => box(125, y, 'Platform Profile', { icon: 'file', tone: 'teal', sub: '/agent.json', ...o });
const cCache = (o = {}) => box(385, 80, 'Compass cache', { icon: 'layers', tone: 'teal', sub: 'LRU · ≥ 60s TTL', ...o });
const bCache = (y = 315, o = {}) => box(400, y, 'Business cache', { icon: 'layers', tone: 'teal', sub: 'LRU · ≥ 60s TTL', ...o });
const guard = (o = {}) =>
  box(400, 435, 'Fetch Guard', {
    icon: 'shield',
    tone: 'amber',
    sub: 'HTTPS · no 3xx · IP check',
    tags: [tag('timeout · cap ≥ 128 KiB', 'amber')],
    ...o,
  });

const getBiz = (o = {}) => link('compass', 'wellKnown', { label: 'GET /.well-known/ucp', fromSide: 't', toSide: 'l', tone: 'teal', ...o });
const getPlat = (o = {}) => link('hearth', 'pProfile', { label: 'GET Platform Profile', fromSide: 'b', toSide: 'r', tone: 'teal', labelAt: 0.62, ...o });
const callLink = (o = {}) => link('compass', 'hearth', { label: 'UCP-Agent: profile=...', tone: 'blue', ...o });

const warmLinks = {
  cToCache: link('compass', 'cCache', { label: '98% hit', fromSide: 't', toSide: 'l', tone: 'teal' }),
  cacheToBiz: link('cCache', 'wellKnown', { label: '2% miss / ETag', style: 'dashed', tone: 'slate' }),
  call: callLink(),
  hToCache: link('hearth', 'bCache', { label: '98% hit', fromSide: 'b', toSide: 'r', tone: 'teal' }),
  cacheToPlat: link('bCache', 'pProfile', { label: '2% miss / ETag', style: 'dashed', tone: 'slate' }),
};

const warmFlows = [
  { paths: [{ path: ['cToCache'], weight: 0.98 }, { path: ['cToCache', 'cacheToBiz'], weight: 0.02 }], pick: 'weights', kind: 'profile', bounce: true, back: 'profile', rate: 1.4 },
  { path: ['call'], kind: 'ucp', rate: 1.0 },
  { paths: [{ path: ['hToCache'], weight: 0.98 }, { path: ['hToCache', 'cacheToPlat'], weight: 0.02 }], pick: 'weights', kind: 'profile', bounce: true, back: 'sig', rate: 1.4 },
];

export default {
  id: 'profiles-discovery',
  title: 'Discovery Profiles (/.well-known/ucp & UCP-Agent)',
  summary: 'Discovering capabilities and keys via /.well-known/ucp and UCP-Agent, with HTTP caching and safe fetching.',
  minutes: 10,
  level: 'beginner',
  metrics: [
    { key: 'rtts', label: 'Discovery RTTs', better: 'lower' },
    { key: 'cachePct', label: 'Cache hit', unit: '%', better: 'higher' },
    { key: 'keys', label: 'Keys resolved' },
    { key: 'state', label: 'Discovery state' },
  ],
  legend: ['profile', 'sig', 'ucp', 'fail'],
  goals: [
    { text: 'How /.well-known/ucp exposes a Business Profile', step: 2 },
    { text: 'How top-level keys[] publishes signing keys in one manifest', step: 3 },
    { text: 'How a Platform Profile is advertised via UCP-Agent or MCP meta', step: 5 },
    { text: 'Discovery error codes (400, 424, 422) when a profile fails to load', step: 6 },
    { text: 'How HTTP Cache-Control cuts warm discovery RTTs to zero', step: 8 },
    { text: 'How fetchers stop SSRF, redirects, and DNS rebinding on untrusted URLs', step: 9 },
  ],
  quiz: [
    {
      q: 'Compass fetches <code>/.well-known/ucp</code> from <code>hearthandroam.example</code>, reads its capabilities and <code>keys[]</code>, then sends <code>POST /checkout-sessions</code> without a <code>UCP-Agent</code> header. What happens?',
      options: [
        'Hearth & Roam proceeds using its own /.well-known/ucp defaults and skips negotiation',
        'Hearth & Roam rejects the call with 400 invalid_profile_url because it lacks Compass’s profile URI',
        'Hearth & Roam returns 424 profile_unreachable because the Business cannot reach Compass',
        'Hearth & Roam accepts the call and looks up Compass at compass.example/.well-known/ucp instead',
      ],
      answer: 1,
      why: 'A Business cannot guess a caller’s profile URL or negotiate capabilities one-sidedly. Under REST, Platforms must send <code>UCP-Agent: profile="https://..."</code> on every request; omitting it triggers HTTP 400 <code>invalid_profile_url</code>.',
    },
    {
      q: 'Compass advertises <code>UCP-Agent: profile="https://compass.example/agent.json"</code>. Hearth & Roam fetches that HTTPS URL, gets HTTP 200, and finds JSON missing the required <code>ucp</code> member. Which error does Hearth & Roam return?',
      options: [
        'HTTP 400 invalid_profile_url because the profile cannot be used for negotiation',
        'HTTP 424 profile_unreachable because the profile failed to load valid capabilities',
        'HTTP 422 profile_malformed because the fetched JSON violates the UCP profile schema',
        'HTTP 200 capabilities_incompatible because zero capabilities were negotiated',
      ],
      answer: 2,
      why: 'UCP separates transport errors cleanly: <code>400 invalid_profile_url</code> means the URL itself is missing or invalid, <code>424 profile_unreachable</code> means the fetch failed or returned non-2xx, and <code>422 profile_malformed</code> means valid HTTP 200 bytes failed JSON or schema validation.',
    },
    {
      q: 'Hearth & Roam serves <code>Cache-Control: public, max-age=3600</code> on <code>/.well-known/ucp</code>. Compass caches it and cuts warm discovery RTTs to 0, then receives a signed response with an unknown <code>kid</code>. What should Compass do?',
      options: [
        'Force-refresh /.well-known/ucp once, capped at once per 60-second TTL floor per origin',
        'Wait out the full 3600-second max-age and fail every checkout until the cache expires',
        'Ignore the unknown kid and trust the signature using the previous cached key',
        'Ask Hearth & Roam to serve Cache-Control: no-store so keys are fetched on every call',
      ],
      answer: 0,
      why: 'On an unknown <code>kid</code>, conformant verifiers force-refresh the cached profile once, capped at once per 60-second TTL floor per origin so an attacker cannot trigger a discovery flood. Serving <code>no-store</code> is forbidden by UCP hosting rules.',
    },
    {
      q: 'A request arrives at Hearth & Roam with <code>UCP-Agent: profile="https://agent.evil.example/p.json"</code>. The hostname looks valid, but DNS resolves to <code>169.254.169.254</code>. What stops the SSRF attack?',
      options: [
        'Validating HTTPS syntax on the hostname before DNS lookup, since the domain looks valid',
        'Following a 302 redirect only if the redirect target uses HTTPS on port 443',
        'Allowing RFC 6890 link-local addresses only when Cache-Control sets a 60-second max-age',
        'Checking the resolved IP address after DNS lookup and rejecting special-use RFC 6890 ranges',
      ],
      answer: 3,
      why: 'Hostname syntax checks cannot stop DNS rebinding or hostile A records pointing to cloud-metadata IP <code>169.254.169.254</code>. Fetchers must inspect the resolved IP against RFC 6890 special-use ranges and also refuse all <code>3xx</code> redirects.',
    },
  ],
  steps: [
    {
      short: 'Domain only',
      chapter: 'setup',
      title: 'Compass starts with only a domain name',
      body: [
        'Maya asks her AI shopping assistant Compass to buy a kettle from Hearth & Roam. All Compass starts with is the merchant’s domain: <code>hearthandroam.example</code>.',
        'No custom integration or hardcoded API URL exists. Before Compass can browse or check out, it needs Hearth & Roam’s endpoints, capabilities, and public keys.',
      ],
      callout: { kind: 'insight', text: 'Permissionless UCP starts from a bare domain name, with zero prior merchant registration.' },
      metrics: { rtts: 0, cachePct: 0, keys: 0, state: 'domain only' },
      scene: scene(
        {
          compass: compass(),
          hearth: hearth(),
          known: panel(400, 365, 'What Compass knows', ['  domain        hearthandroam.example', '# endpoints     unknown', '# capabilities  unknown', '# public keys   unknown']),
        },
        { probe: link('compass', 'hearth', { label: 'where is UCP?', style: 'dashed', tone: 'slate' }) },
        [{ path: ['probe'], kind: 'ucp', rate: 0.6 }],
      ),
    },
    {
      short: 'Well-known',
      chapter: 'technique',
      title: 'Compass fetches /.well-known/ucp',
      body: [
        'Compass starts by fetching Hearth & Roam’s <span class="term">well-known URI</span> at <code>/.well-known/ucp</code>, a standard HTTPS path where any UCP Business publishes its entry point.',
        'That JSON response is the merchant’s <span class="term">Business Profile</span>, a discovery manifest listing <code>version</code>, <code>services</code>, <code>capabilities</code>, and <code>payment_handlers</code> (with <code>services</code> and <code>payment_handlers</code> required even if empty).',
      ],
      callout: { kind: 'tip', text: 'Businesses keeping older UCP releases online add <code>supported_versions</code> mapping each date to its own leaf profile URI.' },
      changes: ['+ /.well-known/ucp (Business Profile)', '+ Business Profile (ucp)', '~ Discovery RTTs 0 → 1', '~ Discovery state → business ok', '− What Compass knows'],
      metrics: { rtts: 1, cachePct: 0, keys: 0, state: 'business ok' },
      scene: scene(
        {
          compass: compass(),
          wellKnown: wellKnown(),
          hearth: hearth(),
          bProf: panel(400, 390, 'Business Profile (ucp)', [
            '> version           2026-08-25',
            '+ services          dev.ucp.shopping',
            '+ capabilities      checkout, cart',
            '+ payment_handlers  { ... }',
            '# supported_versions (optional)',
          ]),
        },
        { getBiz: getBiz() },
        [{ path: ['getBiz'], kind: 'profile', bounce: true, back: 'profile', rate: 0.9 }],
      ),
    },
    {
      short: 'Public keys',
      chapter: 'technique',
      title: 'One manifest also carries public signing keys',
      body: [
        'Beside <code>ucp</code>, the Business Profile publishes Hearth & Roam’s public JSON Web Keys in a top-level <code>keys[]</code> array (an RFC 7517 JWK Set).',
        'Hearth & Roam lists an <code>Ed25519</code> key and an <code>EC</code> P-256 key, each labeled by <code>kid</code>. Private key fields like <code>d</code> are strictly forbidden.',
        'One HTTPS fetch gives Compass both capability discovery and keys for HTTP Message Signatures (RFC 9421).',
      ],
      callout: { kind: 'tip', text: '<code>keys[]</code> uses an open vocabulary: verifiers select keys by <code>kid</code> and skip unrecognized algorithms without rejecting the profile.' },
      changes: ['+ keys[] (RFC 7517 JWK Set)', '~ Keys resolved 0 → 2', '~ Discovery state → keys loaded'],
      metrics: { rtts: 1, cachePct: 0, keys: 2, state: 'keys loaded' },
      scene: scene(
        {
          compass: compass(),
          wellKnown: wellKnown({ tags: [tag('ucp + 2 JWKs', 'amber')] }),
          hearth: hearth(),
          bProf: panel(245, 390, 'Business Profile (ucp)', [
            '> version           2026-08-25',
            '+ services          dev.ucp.shopping',
            '+ capabilities      checkout, cart',
            '+ payment_handlers  { ... }',
            '# supported_versions (optional)',
          ]),
          keysPanel: panel(555, 390, 'keys[] (RFC 7517 JWK Set)', [
            '+ kid: "hr-ed25519"  alg: EdDSA',
            '+ kid: "hr-p256"     alg: ES256',
            '  use: "sig"  kty: OKP / EC',
            '! no private fields (d, p, q)',
          ]),
        },
        { getBiz: getBiz() },
        [{ path: ['getBiz'], pattern: ['profile', 'sig'], bounce: true, back: 'sig', rate: 1.0 }],
      ),
    },
    {
      short: 'Missing agent',
      chapter: 'problem',
      title: 'One-way discovery fails at checkout',
      body: [
        'Compass now knows Hearth & Roam’s REST endpoint and public keys, so it sends <code>POST /checkout-sessions</code> directly.',
        'Hearth & Roam rejects the call with HTTP 400 <code>invalid_profile_url</code>. Without a caller profile URI, the Business knows nothing about Compass’s capabilities, webhooks, or signing keys.',
        'Capability negotiation and cryptographic verification both require symmetric, two-way discovery.',
      ],
      callout: { kind: 'warn', text: 'Discovery cannot be one-sided: the Business must also fetch the Platform’s profile before negotiating a session.' },
      changes: ['+ POST /checkout-sessions (rejected)', '+ HTTP 400 · invalid_profile_url', '~ Discovery state → 400 no agent', '− Business Profile (ucp)', '− keys[] (RFC 7517 JWK Set)'],
      metrics: { rtts: 1, cachePct: 0, keys: 2, state: { v: '400 no agent', tone: 'bad' } },
      scene: scene(
        {
          compass: compass(),
          wellKnown: wellKnown({ state: 'dim' }),
          hearth: hearth({ tags: [tag('400 invalid_profile_url', 'red')] }),
          errPanel: panel(400, 390, 'HTTP 400 · invalid_profile_url', [
            '! code: "invalid_profile_url"',
            '! caller profile URI missing',
            '# optional continue_url fallback',
          ]),
        },
        {
          getBiz: getBiz({ style: 'off' }),
          call: link('compass', 'hearth', { label: 'POST /checkout-sessions', style: 'fail', tone: 'red', labelAt: 0.32 }),
        },
        [{ path: ['call'], kind: 'fail', rate: 1.2 }],
      ),
    },
    {
      short: 'UCP-Agent',
      chapter: 'solution',
      title: 'Symmetry: Platform Profile and UCP-Agent',
      body: [
        'Compass publishes a symmetric <span class="term">Platform Profile</span> at a URL it hosts, using the same JSON structure to declare its supported capabilities, webhooks, and keys.',
        'On every REST call, Compass advertises that URL in the <span class="term">UCP-Agent</span> header, an RFC 8941 structured field carrying <code>profile="https://..."</code>. Over MCP, it sends the URI inside <code>params.arguments.meta</code> under <code>"ucp-agent"</code>, costing Hearth & Roam 1 discovery RTT.',
      ],
      callout: { kind: 'insight', text: 'Profiles are symmetric: both Business and Platform expose <code>ucp</code> metadata and <code>keys[]</code> under the same <code>profile.json</code> schema.' },
      changes: ['+ Platform Profile (/agent.json)', '+ Platform advertisement (REST / MCP)', '~ Discovery RTTs 1 → 2', '~ Keys resolved 2 → 3', '~ Discovery state → mutual ok', '− HTTP 400 · invalid_profile_url'],
      metrics: { rtts: 2, cachePct: 0, keys: 3, state: 'mutual ok' },
      scene: scene(
        {
          compass: compass(),
          pProfile: pProfile(315, { tags: [tag('1 JWK', 'amber')] }),
          wellKnown: wellKnown({ tags: [tag('2 JWKs', 'amber')] }),
          hearth: hearth(),
          advPanel: panel(465, 430, 'Platform advertisement', [
            '> REST  UCP-Agent: profile="..."',
            '> MCP   arguments.meta.ucp-agent',
            '# sent on every UCP request',
          ]),
        },
        {
          getBiz: getBiz(),
          call: callLink(),
          getPlat: getPlat(),
        },
        [
          { path: ['getBiz'], kind: 'profile', bounce: true, back: 'profile', rate: 0.7 },
          { path: ['call'], kind: 'ucp', rate: 0.8 },
          { path: ['getPlat'], kind: 'profile', bounce: true, back: 'sig', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Fetch errors',
      chapter: 'problem',
      title: 'When the caller’s profile fails to load',
      body: [
        'If Hearth & Roam cannot resolve or validate the advertised Platform Profile, it rejects the request before touching checkout state.',
        'UCP defines three discovery error codes. A missing or invalid URL returns <code>invalid_profile_url</code> (HTTP 400). Timeouts or non-2xx fetches return <code>profile_unreachable</code> (424), and bad JSON or schema violations return <code>profile_malformed</code> (422).',
        'Over MCP, all three map to JSON-RPC <code>-32001</code>, and responses can include <code>continue_url</code>.',
      ],
      callout: { kind: 'tip', text: 'Including <code>continue_url</code> lets Compass fall back to Hearth & Roam’s standard web checkout when discovery fails.' },
      changes: ['+ Discovery error codes (REST / MCP)', '~ Platform Profile fetch fails', '~ Discovery state → 400 / 424 / 422', '− Platform advertisement'],
      metrics: { rtts: 2, cachePct: 0, keys: 3, state: { v: '400 / 424 / 422', tone: 'bad' } },
      scene: scene(
        {
          compass: compass(),
          pProfile: pProfile(315, { state: 'down', tags: [tag('broken / unreachable', 'red')] }),
          wellKnown: wellKnown({ state: 'dim' }),
          hearth: hearth({ tags: [tag('400 / 424 / 422', 'red')] }),
          errTable: panel(470, 432, 'Discovery error codes (REST / MCP)', [
            '! 400 invalid_profile_url   -32001',
            '! 424 profile_unreachable   -32001',
            '! 422 profile_malformed     -32001',
            '# optional continue_url fallback',
          ]),
        },
        {
          getBiz: getBiz({ style: 'off' }),
          call: callLink({ style: 'dashed' }),
          getPlat: getPlat({ label: 'fetch failed', style: 'fail', tone: 'red', labelAt: 0.35 }),
        },
        [
          { path: ['call'], kind: 'ucp', rate: 0.7 },
          { path: ['getPlat'], kind: 'fail', rate: 1.0 },
        ],
      ),
    },
    {
      short: 'Cold fetches',
      chapter: 'problem',
      title: 'Without caching, every call pays discovery RTTs',
      body: [
        'Compass fixes its Platform Profile, yet without caching, neither side reuses fetched manifests. Compass fetches <code>/.well-known/ucp</code> before every checkout, and Hearth & Roam re-fetches Compass on every API call.',
        'Every request pays 2 extra network round trips, slowing checkout and hammering both origin profile servers during traffic spikes.',
      ],
      callout: { kind: 'warn', text: 'Discovery traffic multiplies with every request unless both parties cache validated profiles.' },
      changes: ['+ Cold discovery overhead', '~ Platform Profile online, uncached', '~ Discovery state → 2 RTTs/req', '− Discovery error codes (REST / MCP)'],
      metrics: { rtts: 2, cachePct: 0, keys: 3, state: { v: '2 RTTs/req', tone: 'warn' } },
      scene: scene(
        {
          compass: compass({ load: 0.65 }),
          pProfile: pProfile(315, { state: 'hot', load: 0.9, tags: [tag('uncached · 1 RTT/call', 'amber')] }),
          wellKnown: wellKnown({ state: 'hot', load: 0.9, tags: [tag('uncached · 1 RTT/call', 'amber')] }),
          hearth: hearth({ load: 0.65 }),
          coldPanel: panel(465, 430, 'Cold discovery overhead', [
            '! Cache-Control  missing / ignored',
            '! 2 RTTs added per checkout call',
            '# high origin load & tail latency',
          ]),
        },
        {
          getBiz: getBiz(),
          call: callLink(),
          getPlat: getPlat(),
        },
        [
          { path: ['getBiz'], kind: 'profile', bounce: true, back: 'profile', rate: 2.2 },
          { path: ['call'], kind: 'ucp', rate: 1.6 },
          { path: ['getPlat'], kind: 'profile', bounce: true, back: 'sig', rate: 2.2 },
        ],
      ),
    },
    {
      short: 'HTTP caching',
      chapter: 'solution',
      title: 'HTTP Cache-Control cuts warm RTTs to zero',
      body: [
        'UCP profiles are stable manifests, not per-session data. Servers must return <code>Cache-Control: public</code> with <code>max-age</code> of at least 60 seconds (never <code>private</code>, <code>no-store</code>, or <code>no-cache</code>), and should include an <code>ETag</code> or <code>Last-Modified</code> validator.',
        'Fetchers enforce a 60-second minimum TTL floor in a bounded LRU cache. In this illustrative deployment, warm cache hits reach 98% and warm discovery RTTs drop to 0.',
      ],
      callout: { kind: 'tip', text: 'On a signature check with an unknown <code>kid</code>, force-refresh the cached profile once, at most once per 60-second TTL floor per origin.' },
      changes: ['+ Compass cache & Business cache', '+ Hosting & caching rules', '~ Discovery RTTs 2 → 0', '~ Cache hit 0% → 98%', '~ Discovery state → warm cache', '− Cold discovery overhead'],
      metrics: { rtts: 0, cachePct: 98, keys: 3, state: { v: 'warm cache', tone: 'good' } },
      scene: scene(
        {
          compass: compass(),
          cCache: cCache(),
          wellKnown: wellKnown({ load: 0.05, tags: [tag('max-age=3600', 'green')] }),
          hearth: hearth(),
          bCache: bCache(315),
          pProfile: pProfile(315, { load: 0.05, tags: [tag('max-age=3600', 'green')] }),
          cachePanel: panel(445, 432, 'Hosting & caching rules', [
            '+ Cache-Control: public, ≥ 60s',
            '+ ETag / Last-Modified revalidate',
            '! forbid private / no-store',
          ]),
        },
        warmLinks,
        warmFlows,
      ),
    },
    {
      short: 'Fetch safety',
      chapter: 'tradeoff',
      title: 'Guarding fetchers against SSRF and abuse',
      body: [
        'Because <code>UCP-Agent</code> comes from untrusted callers, a naive fetcher invites server-side request forgery (SSRF). An attacker could pass <code>http://169.254.169.254</code>, point DNS at it, or stream 100 MB.',
        'Hardened fetchers require HTTPS, refuse <code>3xx</code> redirects, and check DNS-resolved IPs against RFC 6890 private/metadata ranges to stop DNS rebinding. They also enforce timeouts and bound response bodies (at least a 128 KiB limit).',
      ],
      callout: { kind: 'warn', text: 'For unknown platforms, bound discovery load with global rate limits, backoff, or async <code>503</code> + <code>Retry-After</code>.' },
      changes: ['+ Rogue caller & Metadata IP (blocked)', '+ Fetch Guard', '~ Discovery state → SSRF blocked', '− Hosting & caching rules'],
      metrics: { rtts: 0, cachePct: 98, keys: 3, state: { v: 'SSRF blocked', tone: 'good' } },
      scene: scene(
        {
          compass: compass(),
          cCache: cCache(),
          wellKnown: wellKnown({ load: 0.05, tags: [tag('max-age=3600', 'green')] }),
          hearth: hearth(),
          bCache: bCache(315),
          pProfile: pProfile(315, { load: 0.05, tags: [tag('max-age=3600', 'green')] }),
          attacker: box(85, 435, 'Rogue caller', { icon: 'alert', tone: 'red', sub: 'spoofed URL' }),
          guard: guard(),
          metaSvc: box(720, 435, 'Metadata IP', { icon: 'lock', tone: 'red', state: 'down', sub: '169.254.169.254' }),
        },
        {
          ...warmLinks,
          atkReq: link('attacker', 'guard', { label: 'bad UCP-Agent', tone: 'red' }),
          blkLink: link('guard', 'metaSvc', { label: 'SSRF drop', style: 'fail', tone: 'red', labelAt: 0.76 }),
        },
        [
          ...warmFlows,
          { path: ['atkReq', 'blkLink'], kind: 'fail', rate: 1.0 },
        ],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap: symmetric, cached, hardened discovery',
      body: [
        `<ul class="takeaways">
          <li>Businesses publish a <b>Business Profile</b> at <code>/.well-known/ucp</code> with <code>version</code>, <code>services</code>, <code>capabilities</code>, and <code>payment_handlers</code>.</li>
          <li>Top-level <code>keys[]</code> carries public JWKs (never private keys) for capability discovery and signature verification in one file.</li>
          <li>Platforms publish a symmetric <b>Platform Profile</b> and send its URI via <code>UCP-Agent</code> (REST) or <code>meta</code> (MCP).</li>
          <li>Broken profiles return <code>400 invalid_profile_url</code>, <code>424 profile_unreachable</code>, or <code>422 profile_malformed</code> plus optional <code>continue_url</code>.</li>
          <li><code>Cache-Control: public</code> (≥ 60 s) removes warm RTTs, while fetchers block non-HTTPS, <code>3xx</code> redirects, RFC 6890 IPs, and huge bodies.</li>
        </ul>`,
      ],
      callout: {
        kind: 'next',
        text: 'Next up: <b>Capability Intersection &amp; Orphan Pruning</b>. How Business and Platform compute their active capability set and drop orphaned extensions.',
      },
      changes: ['− Rogue caller & Metadata IP', '~ Discovery state → ready'],
      metrics: { rtts: 0, cachePct: 98, keys: 3, state: { v: 'ready', tone: 'good' } },
      scene: scene(
        {
          compass: compass(),
          cCache: cCache(),
          wellKnown: wellKnown({ load: 0.05, tags: [tag('max-age=3600', 'green')] }),
          hearth: hearth(),
          bCache: bCache(315),
          pProfile: pProfile(315, { load: 0.05, tags: [tag('max-age=3600', 'green')] }),
          guard: guard(),
        },
        {
          ...warmLinks,
          missGuard: link('bCache', 'guard', { label: 'miss guard', fromSide: 'b', toSide: 't', style: 'dashed', tone: 'amber' }),
        },
        warmFlows,
      ),
    },
  ],
};
