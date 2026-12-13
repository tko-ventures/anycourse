import { box, panel, link, tag, scene } from '../../../engine/kit.js';

// The cast: Compass (Platform), Hearth & Roam and Other vendor (Businesses),
// a temporary Central Registry, ucp.dev (official schemas), Authority Binding
// verifier, evil.example (attacker), and a separate docs host for spec URLs.
const compass = (o = {}) => box(95, 185, 'Compass', { icon: 'globe', tone: 'blue', sub: 'platform', ...o });
const verifier = (o = {}) => box(340, 185, 'Authority Binding', { icon: 'shield', tone: 'amber', sub: 'schema check', ...o });
const registry = (o = {}) => box(370, 185, 'Central Registry', { icon: 'registry', tone: 'violet', sub: 'gatekeeper', ...o });

const hearth = (y = 185, o = {}) => box(665, y, 'Hearth & Roam', { icon: 'cart', tone: 'orange', sub: 'merchant', ...o });
const partner = (y = 265, o = {}) => box(665, y, 'Other vendor', { icon: 'service', tone: 'teal', sub: 'example.com', ...o });
const ucpOrg = (y = 105, o = {}) => box(665, y, 'ucp.dev', { icon: 'file', tone: 'teal', sub: 'core schemas', ...o });
const evil = (y = 260, o = {}) => box(665, y, 'evil.example', { icon: 'alert', tone: 'red', sub: 'attacker host', ...o });
const specHost = (y = 260, o = {}) => box(665, y, 'docs host', { icon: 'file', tone: 'slate', sub: 'spec URLs', ...o });

const detail = (title, lines, o = {}) => panel(390, 410, title, lines, o);

const step9Scene = scene(
  {
    compass: compass({ tags: [tag('sets trust policy', 'blue')] }),
    verifier: verifier({ tags: [tag('provenance only', 'amber')] }),
    ucpOrg: ucpOrg(105, { sub: 'schema host (bound)', tags: [tag('owner verified', 'green')] }),
    specHost: specHost(255, { tags: [tag('HTTPS only', 'slate')] }),
    detail: detail('Provenance, not trust', [
      '+ schema: host owns namespace',
      '+ spec:   HTTPS on any docs host',
      '# does NOT prove safety or trust',
      '# still blocks 3xx + SSRF IPs',
    ]),
  },
  {
    toVer: link('compass', 'verifier', { label: 'check URL', tone: 'amber' }),
    toUcp: link('verifier', 'ucpOrg', { label: 'schema (bound)', tone: 'teal', fromSide: 'r', fromShift: -10 }),
    toSpec: link('verifier', 'specHost', { label: 'spec (HTTPS)', style: 'dashed', fromSide: 'r', fromShift: 10 }),
  },
  [
    { path: ['toVer', 'toUcp'], kind: 'profile', bounce: true, back: 'sig', rate: 0.8 },
    { path: ['toVer', 'toSpec'], kind: 'ucp', bounce: true, back: 'profile', rate: 0.45 },
  ],
);

const recapScene = scene(
  {
    compass: compass({ tags: [tag('sets trust policy', 'blue')] }),
    verifier: verifier({ sub: '4-step derivation', tags: [tag('provenance only', 'amber')] }),
    ucpOrg: ucpOrg(105, { sub: 'schema host (bound)', tags: [tag('owner verified', 'green')] }),
    specHost: specHost(255, { tags: [tag('HTTPS only', 'slate')] }),
    detail: detail('Reverse-DNS & binding', [
      '+ domain-owned IDs, zero registry',
      '+ exact or dot-aligned prefix',
      '+ schema bound pre-fetch (HTTPS)',
      '# trust, 3xx, SSRF stay separate',
    ]),
  },
  {
    toVer: link('compass', 'verifier', { label: 'check URL', tone: 'amber' }),
    toUcp: link('verifier', 'ucpOrg', { label: 'schema (bound)', tone: 'teal', fromSide: 'r', fromShift: -10 }),
    toSpec: link('verifier', 'specHost', { label: 'spec (HTTPS)', style: 'dashed', fromSide: 'r', fromShift: 10 }),
  },
  [
    { path: ['toVer', 'toUcp'], kind: 'profile', bounce: true, back: 'sig', rate: 0.8 },
    { path: ['toVer', 'toSpec'], kind: 'ucp', bounce: true, back: 'profile', rate: 0.45 },
  ],
);

export default {
  id: 'namespaces-authority',
  title: 'Reverse-Domain Namespaces & Authority Binding',
  summary: 'Reverse-domain names prevent collisions without a registry, and Authority Binding proves schema provenance.',
  minutes: 10,
  level: 'beginner',
  metrics: [
    { key: 'regCalls', label: 'Registry lookups', better: 'lower' },
    { key: 'clash', label: 'Collisions', better: 'lower' },
    { key: 'spoof', label: 'Spoof risk', better: 'lower' },
    { key: 'prov', label: 'Provenance' },
  ],
  legend: ['profile', 'ucp', ['sig', 'verified binding'], 'fail'],
  goals: [
    { text: 'Why short capability names collide across vendors', step: 2 },
    { text: 'How reverse-domain naming avoids a central registry', step: 4 },
    { text: 'How Authority Binding checks a schema host against its name', step: 6 },
    { text: 'How the derivation algorithm blocks userinfo, IP, and prefix tricks', step: 8 },
    { text: 'Why Authority Binding proves provenance, not trust', step: 9 },
  ],
  quiz: [
    {
      q: 'Hearth &amp; Roam builds a custom <code>giftwrap</code> capability while another vendor publishes its own <code>giftwrap</code>. How does UCP stop the collision without a central registry?',
      options: [
        'A central registry reviews both schemas and renames the newer one',
        'Each vendor prefixes its capability with its own reversed domain name',
        'Compass rejects custom capabilities that are not under dev.ucp.*',
      ],
      answer: 1,
      why: 'UCP uses reverse-domain naming (such as <code>com.hearthandroam.giftwrap</code>) so domain ownership separates namespaces without a central gatekeeper. Vendors must use their own reverse-domain namespace rather than <code>dev.ucp.*</code>.',
    },
    {
      q: 'Which <code>schema</code> URL passes UCP’s Authority Binding derivation check for the payment handler <code>com.example.pay</code>?',
      options: [
        '<code>https://ucp.dev@pay.example.com/pay.json</code>',
        '<code>https://cdn.example.com/pay.json</code>',
        '<code>https://pay.example.com/pay.json</code>',
        '<code>https://203.0.113.10/pay.json</code>',
      ],
      answer: 2,
      why: 'Reversing <code>pay.example.com</code> gives <code>com.example.pay</code>, an exact match. The userinfo URL fails rule 1, <code>203.0.113.10</code> is an IP literal, and <code>cdn.example.com</code> reverses to <code>com.example.cdn</code>, which fails.',
    },
    {
      q: 'An attacker owns <code>example.com</code> and declares <code>com.examplecorp.pay</code> with <code>schema: https://example.com/pay.json</code>. What does Compass do?',
      options: [
        'Reject it pre-fetch: <code>com.example</code> lacks a dot boundary before <code>corp</code>',
        'Fetch it because <code>com.example</code> is a textual prefix of <code>com.examplecorp.pay</code>',
        'Accept it as long as the <code>spec</code> URL points to <code>https://examplecorp.com</code>',
      ],
      answer: 0,
      why: 'Prefix matching requires a separating dot right after <code>authority_prefix</code>. Since the next character in <code>com.examplecorp.pay</code> is <code>c</code> instead of <code>.</code>, Compass rejects the entity before fetching.',
    },
    {
      q: 'Compass verifies that <code>com.example.installments</code> binds cleanly to <code>https://example.com/s.json</code>. What has Compass proved?',
      options: [
        'The capability is safe to execute and free of schema bugs',
        'The <code>spec</code> documentation URL is hosted on <code>example.com</code> too',
        'The resolved IP address is safe from internal SSRF routing',
        'Only that the owner of <code>example.com</code> controls that namespace',
      ],
      answer: 3,
      why: 'Authority Binding establishes provenance, not trust: it proves domain control of the namespace, not safety or endorsement. Client trust policy, HTTPS-only <code>spec</code> docs on any host, and resolved-IP SSRF checks stay separate.',
    },
  ],
  steps: [
    {
      short: 'Short names',
      chapter: 'setup',
      title: 'Hearth & Roam ships a custom capability',
      body: [
        'Hearth &amp; Roam sells pour-over kettles and whole-bean coffee to Maya through Compass. Alongside standard checkout, it adds a bespoke gift-wrap option.',
        'If capabilities used plain short names like <code>checkout</code> and <code>giftwrap</code>, one merchant talking to one platform works fine. Neither name collides yet.',
      ],
      metrics: { regCalls: 0, clash: 0, spoof: 'none', prov: 'none' },
      scene: scene(
        {
          compass: compass(),
          hearth: hearth(185),
          detail: detail('Capabilities (short names)', [
            '  checkout   -> order lifecycle',
            '  giftwrap   -> cedar box + note',
            '# works 1-to-1 with one merchant',
          ]),
        },
        { toCompass: link('hearth', 'compass', { label: 'checkout + giftwrap', tone: 'orange' }) },
        [{ path: ['toCompass'], kind: 'ucp', rate: 0.9 }],
      ),
    },
    {
      short: 'Collisions',
      chapter: 'problem',
      title: 'Short names collide across vendors',
      body: [
        'Compass now connects to a second merchant that also ships a capability named <code>giftwrap</code>. Hearth &amp; Roam expects a cedar box and card, while the other vendor expects foil wrap and ribbon.',
        'Plain short names carry no owner. Compass sees two incompatible schemas sharing one key, so capability negotiation breaks.',
      ],
      callout: { kind: 'warn', text: 'In an open ecosystem, any two businesses can pick the same short word independently. Global name uniqueness cannot rely on luck.' },
      changes: ['+ Other vendor ships giftwrap', '~ Collisions 0 → 1'],
      metrics: { regCalls: 0, clash: { v: 1, tone: 'bad' }, spoof: 'none', prov: 'none' },
      scene: scene(
        {
          compass: compass({ tags: [tag('name clash', 'red')] }),
          hearth: hearth(105),
          partner: partner(255),
          detail: detail('Colliding "giftwrap" key', [
            '! hearth: { box_wood, note }',
            '! other:  { foil_bag, ribbon }',
            '# one key name, two meanings',
          ]),
        },
        {
          fromHearth: link('hearth', 'compass', { label: 'giftwrap', tone: 'orange', toSide: 'r', toShift: -10 }),
          fromPartner: link('partner', 'compass', { label: 'giftwrap', style: 'fail', toSide: 'r', toShift: 10 }),
        },
        [
          { path: ['fromHearth'], kind: 'ucp', rate: 0.8 },
          { path: ['fromPartner'], kind: 'fail', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Registry?',
      chapter: 'tradeoff',
      title: 'A central registry creates a bottleneck',
      body: [
        'One classic fix is a central naming registry. Every business applies to a gatekeeper to reserve unique keys like <code>hearth_giftwrap</code>, and platforms query the directory.',
        'Collisions disappear, yet innovation stalls. Every custom extension waits on human approval, and a single registry becomes a central bottleneck.',
      ],
      changes: ['+ Central Registry gatekeeper', '~ Registry lookups 0 → 1', '~ Collisions 1 → 0', '~ Provenance none → registry'],
      metrics: { regCalls: { v: 1, tone: 'bad' }, clash: 0, spoof: 'none', prov: 'registry' },
      scene: scene(
        {
          compass: compass(),
          registry: registry({ load: 0.85, tags: [tag('bottleneck', 'amber')] }),
          hearth: hearth(105),
          partner: partner(255),
          detail: detail('Central registry bottleneck', [
            '+ hearth_giftwrap (approved)',
            '! new vendors wait on review',
            '! extra lookup for unknown keys',
          ]),
        },
        {
          lookup: link('compass', 'registry', { label: 'lookup' }),
          regHearth: link('hearth', 'registry', { label: 'register', tone: 'orange', toSide: 'r', toShift: -10 }),
          regPartner: link('partner', 'registry', { label: 'register', tone: 'teal', toSide: 'r', toShift: 10 }),
        },
        [
          { path: ['lookup'], kind: 'profile', bounce: true, back: 'ucp', rate: 0.8 },
          { path: ['regHearth'], kind: 'ucp', rate: 0.55 },
          { path: ['regPartner'], kind: 'ucp', rate: 0.55 },
        ],
      ),
    },
    {
      short: 'Reverse DNS',
      chapter: 'solution',
      title: 'Reverse-domain naming removes the registry',
      body: [
        'UCP replaces the central registry with <span class="term">reverse-domain naming</span>: encoding domain ownership directly into capability and service identifiers.',
        'Canonical names join three parts: <code>{reverse-domain}</code>, <code>{service}</code>, and <code>{capability}</code>. Core checkout is <code>dev.ucp.shopping.checkout</code>, while vendors scope extensions under their own domain (<code>com.hearthandroam.giftwrap</code>, <code>com.example.giftwrap</code>) with zero central lookups.',
      ],
      callout: { kind: 'tip', text: 'The <code>dev.ucp.*</code> namespace is reserved for the UCP governing body. Vendors must use their own domain (<code>com.{vendor}.*</code> or <code>org.{org}.*</code>).' },
      changes: ['+ ucp.dev core namespace', '− Central Registry gatekeeper', '~ Registry lookups 1 → 0', '~ Provenance registry → claimed'],
      metrics: { regCalls: 0, clash: 0, spoof: 'none', prov: 'claimed' },
      scene: scene(
        {
          compass: compass(),
          ucpOrg: ucpOrg(85, { w: 165 }),
          hearth: hearth(185, { w: 165 }),
          partner: partner(285, { w: 165 }),
          detail: detail('Reverse-domain capability IDs', [
            '+ dev.ucp.shopping.checkout',
            '+ com.hearthandroam.giftwrap',
            '+ com.example.giftwrap',
            '# domain ownership separates keys',
          ]),
        },
        {
          fromUcp: link('ucpOrg', 'compass', { label: 'dev.ucp.shopping.checkout', tone: 'teal', toSide: 'r', toShift: -12, mid: 0.5 }),
          fromHearth: link('hearth', 'compass', { label: 'com.hearthandroam.giftwrap', tone: 'orange', toSide: 'r', toShift: 0, mid: 0.5 }),
          fromPartner: link('partner', 'compass', { label: 'com.example.giftwrap', tone: 'teal', toSide: 'r', toShift: 12, mid: 0.5 }),
        },
        [
          { path: ['fromUcp'], kind: 'ucp', rate: 0.65 },
          { path: ['fromHearth'], kind: 'ucp', rate: 0.65 },
          { path: ['fromPartner'], kind: 'ucp', rate: 0.65 },
        ],
      ),
    },
    {
      short: 'Spoofing',
      chapter: 'problem',
      title: 'A name alone does not stop spoofing',
      body: [
        'Reverse-domain names prevent accidental collisions, yet a string by itself proves nothing. An attacker at <code>evil.example</code> can publish a profile declaring <code>dev.ucp.shopping.checkout</code>.',
        'Each capability also declares a remote <code>schema</code> URL. If Compass fetches <code>https://evil.example/c.json</code> blindly, the attacker substitutes rogue checkout rules under UCP’s official name.',
      ],
      callout: { kind: 'warn', text: 'If a platform composes unverified schemas, any server can hijack <code>dev.ucp.shopping.checkout</code> or a vendor extension name.' },
      changes: ['+ evil.example spoofs dev.ucp.*', '− Hearth & Roam and Other vendor', '~ Spoof risk none → high', '~ Provenance claimed → unverified'],
      metrics: { regCalls: 0, clash: 0, spoof: { v: 'high', tone: 'bad' }, prov: { v: 'unverified', tone: 'bad' } },
      scene: scene(
        {
          compass: compass({ tags: [tag('accepts spoof', 'red')] }),
          ucpOrg: ucpOrg(105, { sub: 'real owner' }),
          evil: evil(255, { tags: [tag('claims dev.ucp.*', 'red')] }),
          detail: detail('Spoofed schema declaration', [
            '  name: dev.ucp.shopping.checkout',
            '! schema: evil.example/c.json',
            '# no host check -> attacker wins',
          ]),
        },
        {
          toUcp: link('compass', 'ucpOrg', { label: 'real owner', style: 'off', toSide: 'l' }),
          toEvil: link('compass', 'evil', { label: 'GET schema', tone: 'red', toSide: 'l' }),
        },
        [{ path: ['toEvil'], kind: 'profile', bounce: true, back: 'fail', rate: 0.9 }],
      ),
    },
    {
      short: 'Binding',
      chapter: 'solution',
      title: 'Authority Binding checks the schema host',
      body: [
        'UCP stops host spoofing with <span class="term">Authority Binding</span>, matching each remote <code>schema</code> host to its namespace authority. Any capability, service, or payment handler declaring a <code>schema</code> URL must serve it from that owning host.',
        'Compass evaluates the host before making an HTTP request. <code>ucp.dev</code> reverses to <code>dev.ucp</code> and matches <code>dev.ucp.shopping.checkout</code>, while <code>evil.example</code> is rejected pre-fetch.',
      ],
      callout: { kind: 'tip', text: 'A capability must declare a <code>schema</code> URL. If its binding check fails, the platform must not fetch it and treats the capability as absent.' },
      changes: ['+ Authority Binding host check', '~ Spoof risk high → edge cases', '~ Provenance unverified → host check'],
      metrics: { regCalls: 0, clash: 0, spoof: { v: 'edge cases', tone: 'warn' }, prov: { v: 'host check', tone: 'warn' } },
      scene: scene(
        {
          compass: compass(),
          verifier: verifier({ tags: [tag('pre-fetch check', 'amber')] }),
          ucpOrg: ucpOrg(105, { sub: 'real owner' }),
          evil: evil(255, { state: 'down', tags: [tag('blocked pre-fetch', 'red')] }),
          detail: detail('Authority Binding host check', [
            '+ ucp.dev       -> dev.ucp (ok)',
            '! evil.example  -> example.evil',
            '# rejected before HTTP GET',
          ]),
        },
        {
          toVer: link('compass', 'verifier', { label: 'check URL', tone: 'amber' }),
          toUcp: link('verifier', 'ucpOrg', { label: 'GET schema', tone: 'teal', fromSide: 'r', fromShift: -10 }),
          toEvil: link('verifier', 'evil', { label: 'MUST NOT fetch', style: 'fail', fromSide: 'r', fromShift: 10, labelAt: 0.24 }),
        },
        [
          { path: ['toVer', 'toUcp'], kind: 'profile', bounce: true, back: 'sig', rate: 0.8 },
          { path: ['toEvil'], kind: 'fail', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'URL traps',
      chapter: 'problem',
      title: 'URL tricks and prefixes defeat naive checks',
      body: [
        'Simple string matching breaks fast. An attacker serves <code>https://ucp.dev@evil.example/c.json</code>, where raw substring matching sees <code>ucp.dev</code> even though the real host is <code>evil.example</code>.',
        'Other traps include IP literals (<code>https://203.0.113.10/c.json</code>), plaintext <code>http://ucp.dev/c.json</code>, unrelated subdomains like <code>cdn.example.com</code> for <code>com.example.pay</code>, and missing dot boundaries like <code>com.examplecorp.pay</code> from <code>example.com</code>.',
      ],
      changes: ['~ Authority Binding state hot (naive parser)', '~ Spoof risk edge cases → bypassed', '~ Provenance host check → bypassed'],
      metrics: { regCalls: 0, clash: 0, spoof: { v: 'bypassed', tone: 'bad' }, prov: { v: 'bypassed', tone: 'bad' } },
      scene: scene(
        {
          compass: compass(),
          verifier: verifier({ state: 'hot', sub: 'naive parser', tags: [tag('string match bug', 'red')] }),
          ucpOrg: ucpOrg(105, { sub: 'real owner' }),
          evil: evil(255, { tags: [tag('bypasses check', 'red')] }),
          detail: detail('Bypasses against naive checks', [
            '! ucp.dev@evil.example (userinfo)',
            '! https://203.0.113.10 (IP host)',
            '! http://ucp.dev/...   (non-HTTPS)',
            '! com.examplecorp @ example.com',
            '! cdn.example.com (bad subdomain)',
            '# naive string match lets these in',
          ]),
        },
        {
          toVer: link('compass', 'verifier', { label: 'check URL', tone: 'amber' }),
          toUcp: link('verifier', 'ucpOrg', { label: 'GET schema', tone: 'teal', fromSide: 'r', fromShift: -10 }),
          toEvil: link('verifier', 'evil', { label: 'bypassed', tone: 'red', fromSide: 'r', fromShift: 10 }),
        },
        [
          { path: ['toVer', 'toEvil'], kind: 'profile', bounce: true, back: 'fail', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Derivation',
      chapter: 'technique',
      title: 'The derivation algorithm blocks every trick',
      body: [
        'Compass enforces UCP’s four-step derivation algorithm. First, parse with a WHATWG URL parser, require <code>https</code>, and reject any userinfo (<code>user:pass@</code>). Second, require a registered domain of at least two labels, rejecting IPs and <code>localhost</code>.',
        'Third, normalize the hostname (lowercase, strip trailing dot, punycode) and reverse its labels into <code>authority_prefix</code>. Fourth, accept only an <b>exact match</b> (<code>com.example.pay</code> at <code>pay.example.com</code>) or a <b>dot-aligned prefix</b> (<code>dev.ucp.shopping.</code> at <code>shopping.ucp.dev</code>).',
      ],
      callout: { kind: 'insight', text: 'Requiring a separating dot stops <code>com.example</code> from matching <code>com.examplecorp.pay</code>. Any labels after <code>authority_prefix.</code> are opaque.' },
      changes: ['~ Authority Binding runs 4-step algo', '~ evil.example marked down (rejected)', '~ Spoof risk bypassed → blocked', '~ Provenance bypassed → domain'],
      metrics: { regCalls: 0, clash: 0, spoof: { v: 'blocked', tone: 'good' }, prov: { v: 'domain', tone: 'good' } },
      scene: scene(
        {
          compass: compass(),
          verifier: verifier({ sub: '4-step derivation', tags: [tag('exact or . prefix', 'green')] }),
          ucpOrg: ucpOrg(105, { sub: '& example.com' }),
          evil: evil(255, { state: 'down', tags: [tag('all tricks blocked', 'red')] }),
          detail: detail('4-step derivation algorithm', [
            '+ pay.example.com  (exact match)',
            '+ shopping.ucp.dev (dot prefix)',
            '! ucp.dev@evil.example (userinfo)',
            '! 203.0.113.10         (IP host)',
            '! cdn.example.com      (mismatch)',
            '! com.examplecorp      (no dot)',
          ]),
        },
        {
          toVer: link('compass', 'verifier', { label: 'check URL', tone: 'amber' }),
          toUcp: link('verifier', 'ucpOrg', { label: 'exact / prefix', tone: 'teal', fromSide: 'r', fromShift: -10 }),
          toEvil: link('verifier', 'evil', { label: 'rejected', style: 'fail', fromSide: 'r', fromShift: 10, labelAt: 0.76 }),
        },
        [
          { path: ['toVer', 'toUcp'], kind: 'profile', bounce: true, back: 'sig', rate: 0.8 },
          { path: ['toEvil'], kind: 'fail', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Provenance',
      chapter: 'insight',
      title: 'Provenance proves ownership, not trust',
      body: [
        'Valid Authority Binding proves <span class="term">provenance</span>: it shows that the party owning the domain controls the reverse-domain namespace.',
        'It does <b>not</b> assert that an entity is trustworthy, bug-free, or worth supporting. Compass still decides trust policy separately, never follows <code>3xx</code> redirects, and guards resolved IPs against SSRF.',
      ],
      callout: { kind: 'tip', text: 'Human-readable <code>spec</code> documentation URLs must use <code>https</code>, but are not authority-bound. They may live on any docs host.' },
      changes: ['+ docs host for spec URLs', '− evil.example removed', '~ Provenance domain → domain only'],
      metrics: { regCalls: 0, clash: 0, spoof: { v: 'blocked', tone: 'good' }, prov: { v: 'domain only', tone: 'good' } },
      scene: step9Scene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap',
      body: [
        '<ul class="takeaways"><li>Short names collide across merchants, while a central registry introduces gatekeeping bottlenecks and extra lookups.</li><li><b>Reverse-domain naming</b> encodes domain ownership directly in IDs: canonical <code>dev.ucp.shopping.checkout</code> (<code>{reverse-domain}</code>, <code>{service}</code>, <code>{capability}</code>) and vendor extensions like <code>com.hearthandroam.giftwrap</code>.</li><li><b>Authority Binding</b> matches a remote <code>schema</code> URL host to the entity name before any HTTP fetch occurs.</li><li>The 4-step derivation algorithm requires <code>https</code>, no userinfo, ≥2 domain labels (no IPs), and an exact match or dot-aligned prefix.</li><li>Binding guarantees <b>provenance, not trust</b>: <code>spec</code> URLs only require HTTPS, and client trust, redirect bans, and SSRF checks stay separate.</li></ul>',
      ],
      callout: {
        kind: 'next',
        text: 'Next up: <b>Discovery Profiles (/.well-known/ucp &amp; UCP-Agent)</b>. How Compass fetches Hearth &amp; Roam’s capabilities and signing keys and advertises its own profile.',
      },
      changes: ['+ Reverse-DNS & binding summary', '− Provenance, not trust panel'],
      metrics: { regCalls: 0, clash: 0, spoof: { v: 'blocked', tone: 'good' }, prov: { v: 'domain only', tone: 'good' } },
      scene: recapScene,
    },
  ],
};
